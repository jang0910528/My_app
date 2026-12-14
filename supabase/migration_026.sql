-- 모임·행사별 사진 갤러리
create table if not exists public.event_photos (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  url text not null,
  thumb_url text not null default '',
  path text not null default '',
  thumb_path text not null default '',
  uploader_id uuid references public.profiles(id) on delete set null default auth.uid(),
  uploader_name text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists event_photos_event on public.event_photos(event_id, created_at);
alter table public.event_photos enable row level security;
drop policy if exists "회원 조회" on public.event_photos;
create policy "회원 조회" on public.event_photos for select using (is_approved());
drop policy if exists "회원 올리기" on public.event_photos;
create policy "회원 올리기" on public.event_photos for insert with check (is_approved() and uploader_id = auth.uid());
-- 올린 사람, 관리자, 그 행사(모임방)를 만든 사람은 지울 수 있음
drop policy if exists "삭제" on public.event_photos;
create policy "삭제" on public.event_photos for delete using (
  uploader_id = auth.uid() or is_admin()
  or exists (select 1 from events e where e.id = event_id and (e.created_by = auth.uid()
    or exists (select 1 from events r where r.id = e.parent_id and r.created_by = auth.uid())))
);
grant select, insert, delete on public.event_photos to authenticated;

create or replace function public.event_photo_fill() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  select name into new.uploader_name from profiles where id = new.uploader_id;
  new.created_at := now();
  return new;
end $$;
drop trigger if exists event_photo_fill on public.event_photos;
create trigger event_photo_fill before insert on public.event_photos for each row execute function public.event_photo_fill();

-- 행사별 사진 수·미리보기 4장 (목록 화면용, 한 번에)
create or replace function public.event_photo_summary()
returns table (event_id uuid, n int, thumbs text[])
language sql stable security definer set search_path = public as $$
  select p.event_id, count(*)::int,
    (array_agg(coalesce(nullif(p.thumb_url, ''), p.url) order by p.created_at desc))[1:4]
  from event_photos p where is_approved()
  group by p.event_id
$$;
grant execute on function public.event_photo_summary() to authenticated;

-- 사진 저장 공간 (공개 주소, 본인 폴더에만 올림)
insert into storage.buckets (id, name, public) values ('gallery', 'gallery', true) on conflict (id) do nothing;
drop policy if exists "갤러리 업로드" on storage.objects;
create policy "갤러리 업로드" on storage.objects for insert to authenticated
  with check (bucket_id = 'gallery' and is_approved() and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "갤러리 삭제" on storage.objects;
create policy "갤러리 삭제" on storage.objects for delete to authenticated
  using (bucket_id = 'gallery' and ((storage.foldername(name))[1] = auth.uid()::text or is_admin()));

-- 파일 삭제에는 조회 권한도 필요 (본인 폴더 또는 관리자)
drop policy if exists "갤러리 조회" on storage.objects;
create policy "갤러리 조회" on storage.objects for select to authenticated
  using (bucket_id = 'gallery' and ((storage.foldername(name))[1] = auth.uid()::text or is_admin()));
