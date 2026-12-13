-- ============================================================
-- 12차 수정: 운영자도 월 소식지 업로드 가능 (삭제는 관리자만)
-- ============================================================
drop policy if exists "소식지 업로드" on storage.objects;
create policy "소식지 업로드" on storage.objects for insert to authenticated
  with check (bucket_id = 'newsletters' and public.is_approver());

drop policy if exists "운영자 소식지 등록" on public.newsletters;
create policy "운영자 소식지 등록" on public.newsletters for insert
  with check (public.is_approver());
