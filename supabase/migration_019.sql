-- ============================================================
-- 19차 수정: 운영자도 회비 납부 현황 확인·입금 확인 가능
--   운영자는 회원 전체 정보 대신 회비 관리에 필요한 항목(이름·기수·참여·금액)만 봄
-- ============================================================
create or replace function public.dues_roster()
returns table (id uuid, name text, cohort integer, dues_opt_in boolean, dues_amount integer)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_approver() then raise exception '관리자·운영자만 볼 수 있습니다.'; end if;
  return query select p.id, p.name, p.cohort, p.dues_opt_in, p.dues_amount
    from profiles p where p.status = 'approved' order by p.cohort, p.name;
end;
$$;
revoke all on function public.dues_roster() from public, anon;
grant execute on function public.dues_roster() to authenticated;

drop policy if exists "운영자 회비 조회" on public.dues;
create policy "운영자 회비 조회" on public.dues for select using (public.is_approver());
drop policy if exists "운영자 입금 확인" on public.dues;
create policy "운영자 입금 확인" on public.dues for insert with check (public.is_approver());
drop policy if exists "운영자 입금 수정" on public.dues;
create policy "운영자 입금 수정" on public.dues for update using (public.is_approver()) with check (public.is_approver());
