-- ============================================================
-- 4차 수정: 현역/예비역 구분, 계급(현재 또는 전역 시), 현역 근무부대 비공개
-- migration_003.sql 다음에 실행합니다. (여러 번 실행해도 안전)
-- ============================================================

alter table public.profiles add column if not exists service_status text not null default 'reserve'
  check (service_status in ('active', 'reserve'));
alter table public.profiles add column if not exists rank text not null default '';
alter table public.profiles add column if not exists discharge_year int;

-- 현역은 보안상 근무부대(직장)·직책을 저장하지 않음 (근무 지역만)
create or replace function public.protect_active_duty() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.service_status = 'active' then
    new.company := '';
    new.job_title := '';
    new.discharge_year := null;
  end if;
  return new;
end;
$$;
drop trigger if exists protect_active_duty on public.profiles;
create trigger protect_active_duty before insert or update on public.profiles
  for each row execute function public.protect_active_duty();

create or replace view public.directory as
  select
    p.id, p.name, p.cohort, p.branch, p.region,
    case when p.service_status = 'active' then '' else p.job_title end as job_title,
    p.bio, p.role,
    case when p.service_status = 'active' then ''
         when p.show_company or p.id = auth.uid() or public.is_admin() then p.company else '' end as company,
    case when p.show_phone or p.id = auth.uid() or public.is_admin() then p.phone else '' end as phone,
    case when p.show_email or p.id = auth.uid() or public.is_admin() then p.email else '' end as email,
    p.avatar,
    p.service_status, p.rank, p.discharge_year
  from public.profiles p
  where p.status = 'approved' and public.is_approved();

-- 가입 승인 알림 문구 (새 이름)
create or replace function public.on_profile_status() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status is distinct from old.status then
    if new.status = 'approved' and old.status = 'pending' then
      perform public.notify_user(new.id, 'signup', '가입이 승인되었습니다', '해군OCS장교중앙회(사) 동문수첩에 오신 것을 환영합니다.', '/');
    elsif new.status = 'rejected' and old.status = 'pending' then
      perform public.notify_user(new.id, 'signup', '가입이 반려되었습니다', '중앙회 사무국에 문의해 주세요.', '/');
    end if;
  end if;
  return new;
end;
$$;
