-- 운영진(operator)도 공지사항 작성 가능 (본인이 쓴 공지 수정·삭제, 필독 고정 포함)
drop policy if exists "작성" on posts;
create policy "작성" on posts for insert with check (
  is_approved() and author_id = auth.uid()
  and (category = any (array['family','alumni','job']) or is_admin() or (category = 'notice' and is_approver()))
);
drop policy if exists "작성자 또는 관리자 수정" on posts;
create policy "작성자 또는 관리자 수정" on posts for update
  using (author_id = auth.uid() or is_admin())
  with check (
    is_admin()
    or (author_id = auth.uid() and category = any (array['family','alumni','job']) and pinned = false)
    or (author_id = auth.uid() and category = 'notice' and is_approver())
  );
