-- 009: 지역모임·별도모임 = 모임방(날짜 없음), 방 안의 일정 = parent_id 로 연결된 하위 행
alter table public.events alter column starts_at drop not null;
alter table public.events add column if not exists parent_id uuid references public.events (id) on delete cascade;
create index if not exists events_parent_idx on public.events (parent_id);

create or replace function public.events_shape() returns trigger
language plpgsql security definer set search_path = public as $$
declare p public.events;
begin
  if tg_op = 'UPDATE' then
    new.parent_id := old.parent_id;
    new.created_by := old.created_by;
    new.creator_name := old.creator_name;
    if old.parent_id is null then new.kind := old.kind; end if;
  end if;
  if new.parent_id is not null then
    select * into p from public.events where id = new.parent_id;
    if p.id is null or p.parent_id is not null or p.kind = 'official' then
      raise exception '일정은 지역모임·별도모임 방 안에서만 만들 수 있습니다.';
    end if;
    new.kind := p.kind;
    new.leader := '';
    new.secretary := '';
    if new.starts_at is null then raise exception '일정 날짜를 입력해 주세요.'; end if;
  elsif new.kind = 'official' then
    if new.starts_at is null then raise exception '행사 날짜를 입력해 주세요.'; end if;
  else
    -- 모임방 자체는 날짜·장소 없음
    new.starts_at := null;
    new.location := '';
  end if;
  return new;
end $$;

drop trigger if exists events_shape on public.events;
create trigger events_shape before insert or update on public.events
  for each row execute function public.events_shape();
