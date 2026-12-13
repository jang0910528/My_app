-- ============================================================
-- 5차 수정: 회비 입금 계좌, 집행부(직책·담당 역할)
-- migration_004.sql 다음에 실행합니다. (여러 번 실행해도 안전)
-- ============================================================

insert into public.settings (key, value) values
  ('dues_account', '하나은행 779-910016-13104'),
  ('dues_holder', '해군사관후보생장교중앙회')
on conflict (key) do update set value = excluded.value;

-- 집행부: 관리자가 지정 (본인이 스스로 집행부로 바꿀 수 없음)
alter table public.profiles add column if not exists exec_title text not null default '';
alter table public.profiles add column if not exists exec_duty text not null default '';
alter table public.profiles add column if not exists exec_order int not null default 100;

create or replace function public.protect_profile_fields() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- 앱(로그인 사용자)에서 온 요청만 검사합니다. SQL Editor 등 관리 도구에서는 auth.uid() 가 비어 있어 통과합니다.
  if auth.uid() is not null and not public.is_admin() then
    new.status := old.status;
    new.role := old.role;
    new.exec_title := old.exec_title;
    new.exec_duty := old.exec_duty;
    new.exec_order := old.exec_order;
  end if;
  return new;
end;
$$;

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
    p.service_status, p.rank, p.discharge_year,
    p.exec_title, p.exec_duty, p.exec_order
  from public.profiles p
  where p.status = 'approved' and public.is_approved();
