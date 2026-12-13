-- ============================================================
-- 7차 수정: 운영자(승인 권한자) 역할
-- 운영자 = 가입 신청 승인/반려, 동문 비즈니스 승인/반려만 가능 (회원 정보·권한 변경 불가)
-- 관리자가 지정합니다.
-- ============================================================

alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('member', 'operator', 'admin'));

-- 승인 권한자: 관리자 또는 운영자
create or replace function public.is_approver() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and status = 'approved' and role in ('admin', 'operator'));
$$;

-- 가입 신청자 조회·승인
drop policy if exists "운영자 가입신청 조회" on public.profiles;
create policy "운영자 가입신청 조회" on public.profiles for select
  using (status = 'pending' and public.is_approver());
drop policy if exists "운영자 가입 승인" on public.profiles;
create policy "운영자 가입 승인" on public.profiles for update
  using (status = 'pending' and public.is_approver())
  with check (public.is_approver());

create or replace function public.protect_profile_fields() returns trigger
language plpgsql security definer set search_path = public as $$
declare st text;
begin
  if auth.uid() is null or public.is_admin() then
    return new;
  end if;
  if new.id <> auth.uid() then
    -- 운영자가 다른 회원을 수정: 대기 중인 가입의 승인/반려만 허용, 나머지는 그대로
    st := new.status;
    new := old;
    if public.is_approver() and old.status = 'pending' and st in ('approved', 'rejected') then
      new.status := st;
    end if;
    return new;
  end if;
  new.status := old.status;
  new.role := old.role;
  new.exec_order := old.exec_order;
  return new;
end;
$$;

-- 비즈니스 심사
drop policy if exists "조회" on public.businesses;
create policy "조회" on public.businesses for select
  using ((status = 'approved' and public.is_approved()) or owner_id = auth.uid() or public.is_approver());
drop policy if exists "본인 또는 관리자 수정" on public.businesses;
create policy "본인 또는 관리자 수정" on public.businesses for update
  using (owner_id = auth.uid() or public.is_approver());

create or replace function public.protect_business() returns trigger
language plpgsql security definer set search_path = public as $$
declare st text; rr text;
begin
  new.updated_at := now();
  if auth.uid() is null or public.is_admin() then
    return new;
  end if;
  if tg_op = 'UPDATE' and old.owner_id <> auth.uid() and public.is_approver() then
    -- 운영자 심사: 상태·반려 사유만 변경
    st := new.status; rr := new.reject_reason;
    new := old;
    new.status := st; new.reject_reason := rr; new.updated_at := now();
    return new;
  end if;
  if tg_op = 'UPDATE' then new.owner_id := old.owner_id; end if;
  new.status := 'pending';
  new.reject_reason := '';
  return new;
end;
$$;

-- 심사 요청 알림을 운영자에게도
create or replace function public.notify_admins(t text, ttl text, bd text, lnk text) returns void
language sql security definer set search_path = public as $$
  insert into notifications (user_id, type, title, body, link)
  select id, t, ttl, coalesce(bd, ''), coalesce(lnk, '') from profiles
  where status = 'approved' and role in ('admin', 'operator');
$$;

-- 가입 승인/반려는 함수로 처리 (운영자는 대기 중인 신청만)
drop policy if exists "운영자 가입 승인" on public.profiles;
create or replace function public.set_member_status(p_id uuid, p_status text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_status not in ('pending', 'approved', 'rejected') then raise exception '잘못된 상태입니다.'; end if;
  if public.is_admin() then
    update profiles set status = p_status where id = p_id;
  elsif public.is_approver() then
    if p_status = 'pending' then raise exception '운영자는 승인 또는 반려만 할 수 있습니다.'; end if;
    update profiles set status = p_status where id = p_id and status = 'pending';
    if not found then raise exception '대기 중인 가입 신청만 처리할 수 있습니다.'; end if;
  else
    raise exception '승인 권한이 없습니다.';
  end if;
end;
$$;
revoke all on function public.set_member_status(uuid, text) from public, anon;
grant execute on function public.set_member_status(uuid, text) to authenticated;
