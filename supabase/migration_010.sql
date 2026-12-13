-- 010: 개인정보 수집·이용 동의 기록, 회원 탈퇴, 개인정보 보호책임자 설정, 명칭 변경
alter table public.profiles add column if not exists privacy_agreed_at timestamptz;
alter table public.profiles add column if not exists privacy_optional boolean not null default false;

-- 가입 시 동의 내용 저장
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, name, email, cohort, phone, privacy_agreed_at, privacy_optional)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'name', new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(new.email, ''),
    nullif(new.raw_user_meta_data ->> 'cohort', '')::int,
    coalesce(new.raw_user_meta_data ->> 'phone', ''),
    case when new.raw_user_meta_data ->> 'privacy_agreed' = 'true' then now() end,
    coalesce((new.raw_user_meta_data ->> 'privacy_optional')::boolean, false)
  )
  on conflict (id) do nothing;
  return new;
end $$;

-- 본인 수정 시: 동의 시각은 처음 동의할 때 서버 시각으로만 기록(임의 변경 불가)
create or replace function public.protect_profile_fields() returns trigger
language plpgsql security definer set search_path = public as $$
declare st text;
begin
  if auth.uid() is null or public.is_admin() then
    return new;
  end if;
  if new.id <> auth.uid() then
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
  if old.privacy_agreed_at is null and new.privacy_agreed_at is not null then
    new.privacy_agreed_at := now();
  else
    new.privacy_agreed_at := old.privacy_agreed_at;
  end if;
  return new;
end $$;

-- 회원 탈퇴: 본인 계정과 개인정보 삭제 (관리자는 다른 관리자가 권한을 바꾼 뒤 탈퇴)
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  if auth.uid() is null then raise exception '로그인이 필요합니다.'; end if;
  if exists (select 1 from public.profiles where id = auth.uid() and role = 'admin') then
    raise exception '관리자는 탈퇴 전에 다른 관리자에게 권한을 넘겨 주세요.';
  end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

insert into public.settings (key, value) values ('privacy_officer', '(사)해군OCS장교중앙회 사무국')
on conflict (key) do nothing;

create or replace function public.on_profile_status() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status is distinct from old.status then
    if new.status = 'approved' and old.status = 'pending' then
      perform public.notify_user(new.id, 'signup', '가입이 승인되었습니다', '(사)해군OCS장교중앙회 동문수첩에 오신 것을 환영합니다.', '/');
    elsif new.status = 'rejected' and old.status = 'pending' then
      perform public.notify_user(new.id, 'signup', '가입이 반려되었습니다', '중앙회 사무국에 문의해 주세요.', '/');
    end if;
  end if;
  return new;
end $$;
