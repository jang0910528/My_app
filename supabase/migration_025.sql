-- 동문동정·구인구직 (기존 게시판에 카테고리 추가), 댓글·축하하기·신고, 메뉴 켜기/끄기

-- 1) 게시판 카테고리 확장 + 사진·세부 분류·추가 항목
alter table public.posts drop constraint if exists posts_category_check;
alter table public.posts add constraint posts_category_check check (category in ('notice', 'family', 'alumni', 'job'));
alter table public.posts add column if not exists sub text not null default '';
alter table public.posts add column if not exists images text[] not null default '{}';
alter table public.posts add column if not exists meta jsonb not null default '{}';
alter table public.posts add column if not exists deadline date;
alter table public.posts add column if not exists author_cohort int;
alter table public.posts add column if not exists updated_at timestamptz;

-- 작성자 이름·기수는 프로필에서 자동으로
create or replace function public.post_fill_author() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    select coalesce(nullif(name, ''), new.author_name), cohort into new.author_name, new.author_cohort
    from profiles where id = new.author_id;
  else
    new.author_id := old.author_id;
    new.author_name := old.author_name;
    new.author_cohort := old.author_cohort;
    new.created_at := old.created_at;
    new.updated_at := now();
  end if;
  return new;
end $$;
drop trigger if exists post_fill_author on public.posts;
create trigger post_fill_author before insert or update on public.posts
  for each row execute function public.post_fill_author();

update public.posts p set author_cohort = pr.cohort from public.profiles pr where pr.id = p.author_id and p.author_cohort is null;

drop policy if exists "작성" on public.posts;
create policy "작성" on public.posts for insert
  with check (is_approved() and author_id = auth.uid() and (category in ('family', 'alumni', 'job') or is_admin()));
drop policy if exists "작성자 또는 관리자 수정" on public.posts;
create policy "작성자 또는 관리자 수정" on public.posts for update
  using (author_id = auth.uid() or is_admin())
  with check (is_admin() or (author_id = auth.uid() and category in ('family', 'alumni', 'job') and pinned = false));

-- 2) 댓글
create table if not exists public.post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  author_id uuid references public.profiles(id) on delete set null,
  author_name text not null default '',
  author_cohort int,
  body text not null check (length(trim(body)) > 0 and length(body) <= 1000),
  created_at timestamptz not null default now()
);
create index if not exists post_comments_post on public.post_comments(post_id, created_at);
alter table public.post_comments enable row level security;
drop policy if exists "회원 조회" on public.post_comments;
create policy "회원 조회" on public.post_comments for select using (is_approved());
drop policy if exists "본인 작성" on public.post_comments;
create policy "본인 작성" on public.post_comments for insert with check (is_approved() and author_id = auth.uid());
drop policy if exists "본인 또는 관리자 삭제" on public.post_comments;
create policy "본인 또는 관리자 삭제" on public.post_comments for delete using (author_id = auth.uid() or is_admin());
grant select, insert, delete on public.post_comments to authenticated;

create or replace function public.comment_fill() returns trigger
language plpgsql security definer set search_path = public as $$
declare p record;
begin
  select name, cohort into new.author_name, new.author_cohort from profiles where id = new.author_id;
  new.created_at := now();
  select author_id, title into p from posts where id = new.post_id;
  if p.author_id is not null and p.author_id <> new.author_id then
    perform notify_user(p.author_id, 'comment', '[댓글] ' || p.title, coalesce(new.author_name, '') || ': ' || left(new.body, 60), '/board/' || new.post_id);
  end if;
  return new;
end $$;
drop trigger if exists comment_fill on public.post_comments;
create trigger comment_fill before insert on public.post_comments for each row execute function public.comment_fill();

-- 3) 축하하기
create table if not exists public.post_cheers (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade default auth.uid(),
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
alter table public.post_cheers enable row level security;
drop policy if exists "회원 조회" on public.post_cheers;
create policy "회원 조회" on public.post_cheers for select using (is_approved());
drop policy if exists "본인 축하" on public.post_cheers;
create policy "본인 축하" on public.post_cheers for insert with check (is_approved() and user_id = auth.uid());
drop policy if exists "본인 취소" on public.post_cheers;
create policy "본인 취소" on public.post_cheers for delete using (user_id = auth.uid());
grant select, insert, delete on public.post_cheers to authenticated;

-- 4) 신고 (관리자만 열람, 신고 시 관리자에게 알림)
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('post', 'comment')),
  target_id uuid not null,
  post_id uuid references public.posts(id) on delete cascade,
  reporter_id uuid not null references public.profiles(id) on delete cascade default auth.uid(),
  reason text not null default '',
  created_at timestamptz not null default now(),
  unique (kind, target_id, reporter_id)
);
alter table public.reports enable row level security;
drop policy if exists "본인 신고" on public.reports;
create policy "본인 신고" on public.reports for insert with check (is_approved() and reporter_id = auth.uid());
drop policy if exists "관리자 조회" on public.reports;
create policy "관리자 조회" on public.reports for select using (is_admin());
drop policy if exists "관리자 삭제" on public.reports;
create policy "관리자 삭제" on public.reports for delete using (is_admin());
grant select, insert, delete on public.reports to authenticated;

create or replace function public.on_report() returns trigger
language plpgsql security definer set search_path = public as $$
declare t text;
begin
  select title into t from posts where id = new.post_id;
  perform notify_admins('report', '[신고] ' || coalesce(t, '게시물'), left(coalesce(nullif(new.reason, ''), '사유 없음'), 80), '/board/' || new.post_id);
  return new;
end $$;
drop trigger if exists on_report on public.reports;
create trigger on_report after insert on public.reports for each row execute function public.on_report();

-- 5) 메뉴 켜기/끄기 (설정 표에 JSON으로)
insert into public.settings (key, value) values ('menus', '{}') on conflict (key) do nothing;
