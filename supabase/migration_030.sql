-- 프로필 사진을 회원 정보(글자 데이터) 안이 아니라 사진 저장소에 따로 보관
-- → 회원 목록·관리자 화면을 열 때 사진 데이터를 통째로 받지 않아 훨씬 빨라짐
insert into storage.buckets (id, name, public) values ('avatars', 'avatars', true) on conflict (id) do nothing;
drop policy if exists "프로필사진 업로드" on storage.objects;
create policy "프로필사진 업로드" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "프로필사진 삭제" on storage.objects;
create policy "프로필사진 삭제" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and ((storage.foldername(name))[1] = auth.uid()::text or is_admin()));
drop policy if exists "프로필사진 조회" on storage.objects;
create policy "프로필사진 조회" on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and ((storage.foldername(name))[1] = auth.uid()::text or is_admin()));

-- 옮기기 전 사진 데이터 보관 (문제가 생기면 되돌릴 수 있게)
create table if not exists public.avatar_backup (
  id uuid primary key,
  avatar text not null,
  saved_at timestamptz not null default now()
);
alter table public.avatar_backup enable row level security; -- 정책 없음: 앱에서는 읽을 수 없음
insert into public.avatar_backup (id, avatar)
  select id, avatar from profiles where avatar like 'data:%'
  on conflict (id) do nothing;
