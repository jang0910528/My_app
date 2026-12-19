-- 회비 납부 방식: 월 납부(month) / 연 납부(year). 기존 회원은 연 납부로 둡니다.
alter table public.profiles add column if not exists dues_period text not null default 'year';
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_dues_period_check') then
    alter table public.profiles add constraint profiles_dues_period_check check (dues_period in ('month', 'year'));
  end if;
end $$;

drop function if exists public.dues_roster();
create function public.dues_roster()
returns table (id uuid, name text, cohort integer, dues_opt_in boolean, dues_amount integer, dues_period text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_approver() then raise exception '관리자·운영자만 볼 수 있습니다.'; end if;
  return query select p.id, p.name, p.cohort, p.dues_opt_in, p.dues_amount, p.dues_period
    from profiles p where p.status = 'approved' order by p.cohort, p.name;
end;
$$;
revoke all on function public.dues_roster() from public, anon;
grant execute on function public.dues_roster() to authenticated;
