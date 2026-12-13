-- ============================================================
-- 14차 수정: 월 소식지 링크(URL) 등록 + 썸네일
--   link_url : 링크로 등록한 소식지 주소 (파일이면 '')
--   thumb    : 썸네일. 'http..' 이면 외부 이미지 주소, 아니면 newsletters 보관함 안의 경로
-- ============================================================
alter table public.newsletters add column if not exists link_url text not null default '';
alter table public.newsletters add column if not exists thumb text not null default '';
