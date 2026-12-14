-- 상세보기 조회수 (동문 상세정보·동문 비즈니스). 관리자만 조회 가능
create table if not exists public.page_views (
  kind text not null check (kind in ('member', 'business')),
  target_id uuid not null,
  viewer_id uuid not null references public.profiles(id) on delete cascade,
  views int not null default 1,
  first_at timestamptz not null default now(),
  last_at timestamptz not null default now(),
  primary key (kind, target_id, viewer_id)
);
alter table public.page_views enable row level security;
-- 정책 없음: 아래 함수로만 기록·조회

-- 상세보기 기록. 본인 정보·본인 업체, 관리자·운영자의 조회는 세지 않음. 같은 사람은 30분에 한 번만 추가로 셈
create or replace function public.record_view(p_kind text, p_target uuid) returns void
language plpgsql volatile security definer set search_path = public as $$
begin
  if auth.uid() is null or p_target is null or p_kind not in ('member', 'business') then return; end if;
  if is_approver() then return; end if;
  if not exists (select 1 from profiles where id = auth.uid() and status = 'approved') then return; end if;
  if p_kind = 'member' and (p_target = auth.uid() or not has_basic_info()) then return; end if;
  if p_kind = 'business' and exists (select 1 from businesses where id = p_target and owner_id = auth.uid()) then return; end if;
  insert into page_views (kind, target_id, viewer_id) values (p_kind, p_target, auth.uid())
  on conflict (kind, target_id, viewer_id) do update
    set views = page_views.views + 1, last_at = now()
    where page_views.last_at < now() - interval '30 minutes';
end $$;
revoke all on function public.record_view(text, uuid) from public, anon;
grant execute on function public.record_view(text, uuid) to authenticated;

-- 관리자 전용: 대상별 조회한 사람 수·총 조회수
create or replace function public.view_stats(p_kind text)
returns table (target_id uuid, viewers int, views int)
language sql stable security definer set search_path = public as $$
  select v.target_id, count(*)::int, sum(v.views)::int
  from page_views v where v.kind = p_kind and is_admin()
  group by v.target_id
$$;
revoke all on function public.view_stats(text) from public, anon;
grant execute on function public.view_stats(text) to authenticated;
