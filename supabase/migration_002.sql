-- ============================================================
-- 2차 수정: 프로필 사진, 회비 선택 납부, 단톡방 방장 승인, 회원 모임, 월 소식지
-- schema.sql 을 실행한 뒤 이어서 실행합니다. (여러 번 실행해도 안전)
-- ============================================================

-- ---------- 프로필 사진 / 회비 선택 ----------
alter table public.profiles add column if not exists avatar text not null default '';       -- 작은 사진(이미지 데이터)
alter table public.profiles add column if not exists dues_opt_in boolean not null default false; -- 회비 납부 참여 여부
alter table public.profiles add column if not exists dues_amount int not null default 0;          -- 본인이 정한 회비 금액

-- 명부 보기에 사진 추가 (기존 열 순서는 유지하고 끝에 추가)
create or replace view public.directory as
  select
    p.id, p.name, p.cohort, p.branch, p.region, p.job_title, p.bio, p.role,
    case when p.show_company or p.id = auth.uid() or public.is_admin() then p.company else '' end as company,
    case when p.show_phone   or p.id = auth.uid() or public.is_admin() then p.phone   else '' end as phone,
    case when p.show_email   or p.id = auth.uid() or public.is_admin() then p.email   else '' end as email,
    p.avatar
  from public.profiles p
  where p.status = 'approved' and public.is_approved();

-- ---------- 기수별 단톡방: 방장 승인 후 입장 ----------
alter table public.cohort_chats add column if not exists owner_id uuid references public.profiles (id) on delete set null;

create table if not exists public.chat_requests (
  cohort int references public.cohort_chats (cohort) on delete cascade,
  member_id uuid references public.profiles (id) on delete cascade,
  member_name text not null default '',
  member_cohort int,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  primary key (cohort, member_id)
);

create or replace function public.is_chat_owner(c int) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from cohort_chats where cohort = c and owner_id = auth.uid());
$$;

create or replace function public.can_enter_chat(c int) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_admin() or public.is_chat_owner(c)
    or exists (select 1 from chat_requests where cohort = c and member_id = auth.uid() and status = 'approved');
$$;

-- 단톡방 원본 표는 관리자·방장·승인된 회원만 링크를 볼 수 있음
drop policy if exists "회원 조회" on public.cohort_chats;
drop policy if exists "링크 조회" on public.cohort_chats;
create policy "링크 조회" on public.cohort_chats for select using (public.can_enter_chat(cohort));

-- 목록용 보기: 모든 승인 회원이 방 목록을 보되, 링크는 입장 승인된 경우에만
create or replace view public.chat_rooms as
  select
    c.cohort,
    c.owner_id,
    coalesce(o.name, '') as owner_name,
    case when public.can_enter_chat(c.cohort) then c.url else '' end as url,
    coalesce((select r.status from public.chat_requests r where r.cohort = c.cohort and r.member_id = auth.uid()), '') as my_status,
    (select count(*) from public.chat_requests r where r.cohort = c.cohort and r.status = 'pending')::int as pending_count
  from public.cohort_chats c
  left join public.profiles o on o.id = c.owner_id
  where public.is_approved();

revoke all on public.chat_rooms from anon;
grant select on public.chat_rooms to authenticated;

alter table public.chat_requests enable row level security;

drop policy if exists "조회" on public.chat_requests;
create policy "조회" on public.chat_requests for select
  using (member_id = auth.uid() or public.is_chat_owner(cohort) or public.is_admin());

drop policy if exists "본인 신청" on public.chat_requests;
create policy "본인 신청" on public.chat_requests for insert
  with check (member_id = auth.uid() and status = 'pending' and public.is_approved());

drop policy if exists "방장 승인" on public.chat_requests;
create policy "방장 승인" on public.chat_requests for update
  using (public.is_chat_owner(cohort) or public.is_admin());

drop policy if exists "본인 취소 또는 관리" on public.chat_requests;
create policy "본인 취소 또는 관리" on public.chat_requests for delete
  using (member_id = auth.uid() or public.is_chat_owner(cohort) or public.is_admin());

grant select, insert, update, delete on public.chat_requests to authenticated;

-- ---------- 모임: 공식 행사(관리자) + 지부모임·별도모임(회원 누구나) ----------
alter table public.events add column if not exists kind text not null default 'official';
alter table public.events add column if not exists created_by uuid references public.profiles (id) on delete set null;
alter table public.events add column if not exists creator_name text not null default '';
alter table public.events drop constraint if exists events_kind_check;
alter table public.events add constraint events_kind_check check (kind in ('official', 'branch', 'group'));

drop policy if exists "관리자 관리" on public.events;
drop policy if exists "모임 만들기" on public.events;
drop policy if exists "만든 사람 또는 관리자 수정" on public.events;
drop policy if exists "만든 사람 또는 관리자 삭제" on public.events;
create policy "모임 만들기" on public.events for insert with check (
  public.is_admin() or (public.is_approved() and kind <> 'official' and created_by = auth.uid())
);
create policy "만든 사람 또는 관리자 수정" on public.events for update
  using (public.is_admin() or created_by = auth.uid());
create policy "만든 사람 또는 관리자 삭제" on public.events for delete
  using (public.is_admin() or created_by = auth.uid());

-- ---------- 월 소식지 ----------
create table if not exists public.newsletters (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  issue text not null default '',        -- 예: 2027-01
  file_path text not null,
  file_name text not null default '',
  mime text not null default '',
  size int not null default 0,
  created_at timestamptz not null default now()
);

alter table public.newsletters enable row level security;
drop policy if exists "회원 조회" on public.newsletters;
create policy "회원 조회" on public.newsletters for select using (public.is_approved());
drop policy if exists "관리자 관리" on public.newsletters;
create policy "관리자 관리" on public.newsletters for all using (public.is_admin()) with check (public.is_admin());
grant select, insert, update, delete on public.newsletters to authenticated;

-- 소식지 파일 보관함 (비공개: 승인 회원만 열람, 관리자만 업로드)
insert into storage.buckets (id, name, public, file_size_limit)
values ('newsletters', 'newsletters', false, 52428800)
on conflict (id) do nothing;

drop policy if exists "소식지 열람" on storage.objects;
create policy "소식지 열람" on storage.objects for select to authenticated
  using (bucket_id = 'newsletters' and public.is_approved());
drop policy if exists "소식지 업로드" on storage.objects;
create policy "소식지 업로드" on storage.objects for insert to authenticated
  with check (bucket_id = 'newsletters' and public.is_admin());
drop policy if exists "소식지 삭제" on storage.objects;
create policy "소식지 삭제" on storage.objects for delete to authenticated
  using (bucket_id = 'newsletters' and public.is_admin());
