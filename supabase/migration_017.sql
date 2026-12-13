-- ============================================================
-- 17차 수정: 운영자도 월 소식지 수정 가능 (관리자는 기존 정책으로 가능)
-- ============================================================
drop policy if exists "운영자 소식지 수정" on public.newsletters;
create policy "운영자 소식지 수정" on public.newsletters for update
  using (public.is_approver()) with check (public.is_approver());
