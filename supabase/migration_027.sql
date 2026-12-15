-- 카카오 간편 가입·로그인
-- 1) 카카오로 처음 들어오면 계정이 먼저 생기므로, 가입 정보(기수·연락처)를 다 넣었을 때만 관리자에게 '새 가입 신청' 알림
create or replace function public.on_profile_created() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'pending' and new.cohort is not null and coalesce(new.phone, '') <> '' then
    insert into notifications (user_id, type, title, body, link)
    select id, 'admin', '새 가입 신청', new.name || ' (' || new.cohort::text || '기)', '/admin'
    from profiles where status = 'approved' and role in ('admin', 'operator');
  end if;
  return new;
end $$;

create or replace function public.on_profile_completed() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'pending'
     and (old.cohort is null or coalesce(old.phone, '') = '')
     and new.cohort is not null and coalesce(new.phone, '') <> '' then
    insert into notifications (user_id, type, title, body, link)
    select id, 'admin', '새 가입 신청 (카카오)', new.name || ' (' || new.cohort::text || '기)', '/admin'
    from profiles where status = 'approved' and role in ('admin', 'operator');
  end if;
  return new;
end $$;
drop trigger if exists on_profile_completed on public.profiles;
create trigger on_profile_completed after update of cohort, phone on public.profiles
  for each row execute function public.on_profile_completed();

-- 2) 카카오로 처음 온 사람이 입력한 휴대폰 번호로 이미 가입된 계정이 있으면, 그 계정 이메일을 가려서 알려 줌
--    (예: na***@naver.com) → "기존 계정으로 로그인해서 카카오를 연결하세요" 안내용
create or replace function public.existing_account_hint(p_phone text) returns text
language plpgsql stable security definer set search_path = public as $$
declare digits text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'); e text;
begin
  if auth.uid() is null or length(digits) < 10 then return null; end if;
  -- 가입을 마치지 않은 본인만 물어볼 수 있음
  if not exists (select 1 from profiles where id = auth.uid() and status = 'pending' and (cohort is null or coalesce(phone, '') = '')) then return null; end if;
  select email into e from profiles
   where id <> auth.uid() and regexp_replace(phone, '\D', '', 'g') = digits and coalesce(email, '') <> ''
   order by created_at limit 1;
  if e is null then return null; end if;
  return left(split_part(e, '@', 1), 2) || repeat('*', greatest(length(split_part(e, '@', 1)) - 2, 2)) || '@' || split_part(e, '@', 2);
end $$;
revoke all on function public.existing_account_hint(text) from public, anon;
grant execute on function public.existing_account_hint(text) to authenticated;
