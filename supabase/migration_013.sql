-- ============================================================
-- 13차 수정: 운영자도 월 소식지 삭제 가능
-- ============================================================
drop policy if exists "소식지 삭제" on storage.objects;
create policy "소식지 삭제" on storage.objects for delete to authenticated
  using (bucket_id = 'newsletters' and public.is_approver());

drop policy if exists "운영자 소식지 삭제" on public.newsletters;
create policy "운영자 소식지 삭제" on public.newsletters for delete
  using (public.is_approver());
