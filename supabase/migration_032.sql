-- 월 납부 회원의 월별 입금 확인 기록
create table if not exists public.dues_months (
  member_id uuid not null references public.profiles(id) on delete cascade,
  year integer not null,
  month smallint not null check (month between 1 and 12),
  amount integer not null default 0,
  paid_at date,
  primary key (member_id, year, month)
);
alter table public.dues_months enable row level security;

drop policy if exists "월회비 조회" on public.dues_months;
create policy "월회비 조회" on public.dues_months for select using (member_id = auth.uid() or public.is_approver());
drop policy if exists "월회비 입금 확인" on public.dues_months;
create policy "월회비 입금 확인" on public.dues_months for insert with check (public.is_approver());
drop policy if exists "월회비 입금 수정" on public.dues_months;
create policy "월회비 입금 수정" on public.dues_months for update using (public.is_approver()) with check (public.is_approver());
drop policy if exists "월회비 기록 삭제" on public.dues_months;
create policy "월회비 기록 삭제" on public.dues_months for delete using (public.is_approver());

-- 이미 월 납부로 바뀐 회원의 연 단위 납부 기록은 입금한 달의 월 기록으로 옮깁니다.
insert into public.dues_months (member_id, year, month, amount, paid_at)
select d.member_id, d.year, extract(month from d.paid_at)::smallint, d.amount, d.paid_at
from public.dues d join public.profiles p on p.id = d.member_id
where p.dues_period = 'month' and d.paid_at is not null and extract(year from d.paid_at) = d.year
on conflict do nothing;
delete from public.dues d using public.profiles p
where p.id = d.member_id and p.dues_period = 'month'
  and exists (select 1 from public.dues_months m where m.member_id = d.member_id and m.year = d.year and m.paid_at = d.paid_at);
