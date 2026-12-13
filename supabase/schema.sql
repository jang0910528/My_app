-- ============================================================
-- 해군 OCS 동문수첩 - Supabase DB 스키마
-- 사용법: Supabase 대시보드 → SQL Editor → 이 파일 전체를 붙여넣고 Run
-- 처음 가입한 뒤, 맨 아래 "관리자 지정" 쿼리로 본인을 관리자로 만드세요.
-- ============================================================

-- ---------- 회원 프로필 ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null default '',
  cohort int,                       -- 기수
  branch text default '',           -- 병과
  region text default '',           -- 지역
  company text default '',          -- 직장
  job_title text default '',        -- 직책
  phone text default '',
  email text default '',
  bio text default '',
  show_phone boolean not null default true,
  show_email boolean not null default true,
  show_company boolean not null default true,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  role text not null default 'member' check (role in ('member', 'admin')),
  created_at timestamptz not null default now()
);

-- ---------- 권한 확인 함수 ----------
create or replace function public.is_approved() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and status = 'approved');
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and status = 'approved' and role = 'admin');
$$;

-- ---------- 가입 시 프로필 자동 생성 ----------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, name, email, cohort, phone)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'name', new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(new.email, ''),
    nullif(new.raw_user_meta_data ->> 'cohort', '')::int,
    coalesce(new.raw_user_meta_data ->> 'phone', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users for each row execute function public.handle_new_user();

-- 일반 회원이 스스로 status/role 을 바꾸지 못하게 막기
create or replace function public.protect_profile_fields() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- 앱(로그인 사용자)에서 온 요청만 검사합니다. SQL Editor 등 관리 도구에서는 auth.uid() 가 비어 있어 통과합니다.
  if auth.uid() is not null and not public.is_admin() then
    new.status := old.status;
    new.role := old.role;
  end if;
  return new;
end;
$$;

drop trigger if exists protect_profile_fields on public.profiles;
create trigger protect_profile_fields
  before update on public.profiles for each row execute function public.protect_profile_fields();

alter table public.profiles enable row level security;

drop policy if exists "본인 또는 관리자 조회" on public.profiles;
create policy "본인 또는 관리자 조회" on public.profiles
  for select using (id = auth.uid() or public.is_admin());

drop policy if exists "본인 수정" on public.profiles;
create policy "본인 수정" on public.profiles
  for update using (id = auth.uid() or public.is_admin());

drop policy if exists "관리자 삭제" on public.profiles;
create policy "관리자 삭제" on public.profiles
  for delete using (public.is_admin());

-- ---------- 동문 명부 (공개 설정에 따라 연락처를 가린 보기) ----------
-- 승인된 회원만 조회할 수 있고, 본인이 비공개로 한 항목은 빈 값으로 보입니다.
create or replace view public.directory as
  select
    p.id, p.name, p.cohort, p.branch, p.region, p.job_title, p.bio, p.role,
    case when p.show_company or p.id = auth.uid() or public.is_admin() then p.company else '' end as company,
    case when p.show_phone   or p.id = auth.uid() or public.is_admin() then p.phone   else '' end as phone,
    case when p.show_email   or p.id = auth.uid() or public.is_admin() then p.email   else '' end as email
  from public.profiles p
  where p.status = 'approved' and public.is_approved();

revoke all on public.directory from anon;
grant select on public.directory to authenticated;

-- ---------- 게시판 (공지 / 경조사) ----------
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('notice', 'family')),
  title text not null,
  body text not null default '',
  pinned boolean not null default false,
  author_id uuid references public.profiles (id) on delete set null,
  author_name text not null default '',
  created_at timestamptz not null default now()
);

alter table public.posts enable row level security;

drop policy if exists "회원 조회" on public.posts;
create policy "회원 조회" on public.posts for select using (public.is_approved());

-- 공지는 관리자만, 경조사는 승인 회원 누구나 작성
drop policy if exists "작성" on public.posts;
create policy "작성" on public.posts for insert with check (
  public.is_approved() and author_id = auth.uid()
  and (category = 'family' or public.is_admin())
);

drop policy if exists "작성자 또는 관리자 수정" on public.posts;
create policy "작성자 또는 관리자 수정" on public.posts
  for update using (author_id = auth.uid() or public.is_admin());

drop policy if exists "작성자 또는 관리자 삭제" on public.posts;
create policy "작성자 또는 관리자 삭제" on public.posts
  for delete using (author_id = auth.uid() or public.is_admin());

-- ---------- 행사 일정 + 참석 여부 ----------
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  location text not null default '',
  starts_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table if not exists public.event_rsvps (
  event_id uuid references public.events (id) on delete cascade,
  member_id uuid references public.profiles (id) on delete cascade,
  member_name text not null default '',
  attending boolean not null,
  updated_at timestamptz not null default now(),
  primary key (event_id, member_id)
);

alter table public.events enable row level security;
alter table public.event_rsvps enable row level security;

drop policy if exists "회원 조회" on public.events;
create policy "회원 조회" on public.events for select using (public.is_approved());
drop policy if exists "관리자 관리" on public.events;
create policy "관리자 관리" on public.events for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "회원 조회" on public.event_rsvps;
create policy "회원 조회" on public.event_rsvps for select using (public.is_approved());
drop policy if exists "본인 응답" on public.event_rsvps;
create policy "본인 응답" on public.event_rsvps for all
  using (member_id = auth.uid()) with check (member_id = auth.uid() and public.is_approved());

-- ---------- 기수별 단톡방 링크 ----------
create table if not exists public.cohort_chats (
  cohort int primary key,
  url text not null,
  updated_at timestamptz not null default now()
);

alter table public.cohort_chats enable row level security;

drop policy if exists "회원 조회" on public.cohort_chats;
create policy "회원 조회" on public.cohort_chats for select using (public.is_approved());
drop policy if exists "관리자 관리" on public.cohort_chats;
create policy "관리자 관리" on public.cohort_chats for all using (public.is_admin()) with check (public.is_admin());

-- ---------- 회비 ----------
create table if not exists public.dues (
  member_id uuid references public.profiles (id) on delete cascade,
  year int not null,
  amount int not null default 0,
  paid_at date,
  note text not null default '',
  primary key (member_id, year)
);

create table if not exists public.settings (
  key text primary key,
  value text not null
);
insert into public.settings (key, value) values
  ('annual_dues', '50000'),
  ('dues_account', '')
on conflict (key) do nothing;

alter table public.dues enable row level security;
alter table public.settings enable row level security;

drop policy if exists "본인 또는 관리자 조회" on public.dues;
create policy "본인 또는 관리자 조회" on public.dues
  for select using (member_id = auth.uid() or public.is_admin());
drop policy if exists "관리자 관리" on public.dues;
create policy "관리자 관리" on public.dues for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "회원 조회" on public.settings;
create policy "회원 조회" on public.settings for select using (public.is_approved());
drop policy if exists "관리자 관리" on public.settings;
create policy "관리자 관리" on public.settings for all using (public.is_admin()) with check (public.is_admin());

-- ---------- API 접근 권한 ----------
-- 새 프로젝트에서 "Grant API access to new tables automatically" 를 끈 경우에도 동작하도록
-- 로그인한 사용자에게 테이블 권한을 명시적으로 줍니다. (실제 허용 범위는 위의 RLS 정책이 결정)
grant usage on schema public to anon, authenticated;
grant select, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.posts, public.events, public.event_rsvps,
  public.cohort_chats, public.dues, public.settings to authenticated;
grant execute on function public.is_approved(), public.is_admin() to authenticated;

-- ============================================================
-- 관리자 지정 (앱에서 처음 가입한 뒤, 본인 이메일로 바꿔서 한 번 실행)
-- update public.profiles set status = 'approved', role = 'admin'
--   where email = 'you@example.com';
-- ============================================================
