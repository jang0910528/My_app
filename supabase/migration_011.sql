-- 011: 단톡방 = 중앙회·기수·기타 방 (제목 직접 입력), 중앙회 기사 분류
-- (예전 cohort_chats / chat_requests / chat_rooms 는 더 이상 쓰지 않음 — 비어 있음)
create table if not exists public.chat_links (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'cohort' check (kind in ('org', 'cohort', 'other')),
  cohort int,
  title text not null default '',
  url text not null,
  owner_id uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now(),
  check (kind <> 'cohort' or cohort is not null),
  check (kind = 'cohort' or title <> '')
);
create unique index if not exists chat_links_cohort_uq on public.chat_links (cohort) where kind = 'cohort';
alter table public.chat_links enable row level security;
drop policy if exists "회원 조회" on public.chat_links;
create policy "회원 조회" on public.chat_links for select using (public.is_approved());
drop policy if exists "관리자 관리" on public.chat_links;
create policy "관리자 관리" on public.chat_links for all using (public.is_admin()) with check (public.is_admin());
grant select, insert, update, delete on public.chat_links to authenticated;

create or replace view public.chat_room_list as
  select l.id, l.kind, l.cohort, l.title, l.url, l.owner_id, coalesce(o.name, '') as owner_name
  from public.chat_links l left join public.profiles o on o.id = l.owner_id
  where public.is_approved();
grant select on public.chat_room_list to authenticated;

-- 뉴스: 중앙회 기사 분류 + 관리자 직접 등록
alter table public.news_articles drop constraint if exists news_articles_category_check;
alter table public.news_articles add constraint news_articles_category_check check (category in ('military', 'ocs', 'org'));
drop policy if exists "관리자 관리" on public.news_articles;
create policy "관리자 관리" on public.news_articles for all using (public.is_admin()) with check (public.is_admin());
grant insert, update, delete on public.news_articles to authenticated;
