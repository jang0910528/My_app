-- 동문수첩 운영 정책: 기본정보(이름·기수·병과·현역/예비역)를 등록한 회원만 다른 동문의 상세정보를 볼 수 있음
-- 미등록 회원에게는 동문 목록의 이름·기수(와 중앙회 집행부 직책)만 내려감. 본인·관리자·운영자는 항상 전체.

create or replace function public.has_basic_info() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((
    select coalesce(name, '') <> '' and cohort is not null and coalesce(branch, '') <> '' and service_status in ('active', 'reserve')
    from profiles where id = auth.uid()
  ), false) or is_approver()
$$;
grant execute on function public.has_basic_info() to authenticated;

create or replace view public.directory as
with v as (select public.has_basic_info() as full)
select
  p.id,
  p.name,
  p.cohort,
  case when v.full or p.id = auth.uid() then p.branch else '' end as branch,
  case when v.full or p.id = auth.uid() then p.region else '' end as region,
  case when not (v.full or p.id = auth.uid()) then ''
       when p.service_status = 'active' then '' else p.job_title end as job_title,
  case when v.full or p.id = auth.uid() then p.bio else '' end as bio,
  p.role,
  case when not (v.full or p.id = auth.uid()) then ''
       when p.service_status = 'active' then ''
       when p.show_company or p.id = auth.uid() or is_admin() then p.company else '' end as company,
  case when not (v.full or p.id = auth.uid()) then ''
       when p.show_phone or p.id = auth.uid() or is_admin() then p.phone else '' end as phone,
  case when not (v.full or p.id = auth.uid()) then ''
       when p.show_email or p.id = auth.uid() or is_admin() then p.email else '' end as email,
  case when v.full or p.id = auth.uid() then p.avatar else '' end as avatar,
  case when v.full or p.id = auth.uid() then p.service_status else 'reserve' end as service_status,
  case when v.full or p.id = auth.uid() then p.rank else '' end as rank,
  case when v.full or p.id = auth.uid() then p.discharge_year else null end as discharge_year,
  p.exec_title,
  p.exec_duty,
  p.exec_order
from profiles p, v
where p.status = 'approved' and is_approved();
