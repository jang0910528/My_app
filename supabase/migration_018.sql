-- ============================================================
-- 18차 수정: 썸네일 없는 기사 보충 시도 기록 (같은 기사를 계속 다시 시도하지 않도록)
-- ============================================================
alter table public.news_articles add column if not exists image_tried boolean not null default false;
