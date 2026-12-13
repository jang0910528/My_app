-- 008: 지역모임 모임장(회장)·총무
alter table public.events add column if not exists leader text not null default '';
alter table public.events add column if not exists secretary text not null default '';
