-- 게시판 글 조회수 (관리자만 조회)
alter table public.page_views drop constraint if exists page_views_kind_check;
alter table public.page_views add constraint page_views_kind_check check (kind in ('member', 'business', 'post'));

create or replace function public.record_view(p_kind text, p_target uuid) returns void
language plpgsql volatile security definer set search_path = public as $$
begin
  if auth.uid() is null or p_target is null or p_kind not in ('member', 'business', 'post') then return; end if;
  if is_approver() then return; end if;
  if not exists (select 1 from profiles where id = auth.uid() and status = 'approved') then return; end if;
  if p_kind = 'member' and (p_target = auth.uid() or not has_basic_info()) then return; end if;
  if p_kind = 'business' and exists (select 1 from businesses where id = p_target and owner_id = auth.uid()) then return; end if;
  if p_kind = 'post' and not exists (select 1 from posts where id = p_target and author_id is distinct from auth.uid()) then return; end if;
  insert into page_views (kind, target_id, viewer_id) values (p_kind, p_target, auth.uid())
  on conflict (kind, target_id, viewer_id) do update
    set views = page_views.views + 1, last_at = now()
    where page_views.last_at < now() - interval '30 minutes';
end $$;
