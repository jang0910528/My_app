-- 기본정보 필수 항목에 지역 추가 (이름·기수·병과·지역·현역/예비역)
create or replace function public.has_basic_info() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((
    select coalesce(name, '') <> '' and cohort is not null and coalesce(branch, '') <> ''
       and coalesce(region, '') <> '' and service_status in ('active', 'reserve')
    from profiles where id = auth.uid()
  ), false) or is_approver()
$$;
