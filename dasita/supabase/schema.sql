-- 다시타 중고차 장기렌트 플랫폼 · 운영 DB 스키마 (PostgreSQL / Supabase)
-- src/lib/types.ts 의 표준 데이터 모델과 같은 구조입니다.
-- 개인정보(이름·연락처·차량번호·서류)는 pgcrypto로 암호화하고, 고객 화면용 조회는 공개 뷰로만 엽니다.

create extension if not exists pgcrypto;

-- ───────── 직원·권한 ─────────
create type staff_role as enum ('최고관리자', '운영관리자', '영업직원');
create table staff (
  id uuid primary key references auth.users on delete cascade,
  name text not null,
  role staff_role not null default '영업직원',
  created_at timestamptz not null default now()
);
create or replace function is_staff(roles staff_role[] default null) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from staff where id = auth.uid() and (roles is null or role = any(roles)))
$$;

-- ───────── 공급사 (제휴 렌터카사: 리본카, BNK중고렌트 …) ─────────
-- 다시타는 통신판매중개자입니다. 계약 당사자는 공급사이며, 다시타 수익은 공급사의 중개 수수료입니다.
create type integration_tier as enum ('excel', 'manual');      -- 공급사 API 연동은 받지 않음
create type fee_type as enum ('rate', 'fixed');
create table suppliers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  tier integration_tier not null default 'excel',
  -- 공급사 조건 정책 (types.ts SupplierPolicy): 계약기간·약정거리·보증금 선택지(code·이름·금액/차량가 비율/월 렌트료 개월분)·심사·연령·
  -- 정비·위약금 규칙·인수·배송·필요 서류·계약 방법. 매물은 이 정책을 물려받고 예외만 덮어씁니다.
  policy jsonb not null,
  policy_verified boolean not null default false,   -- 계약서·조건표로 확인했는지
  policy_checked_at date,
  change_log jsonb not null default '[]',          -- 보증금 기준 등 조건 변경 기록
  -- 업체 엑셀 양식: 표준 항목 → 업체 머리글, 렌트료 열 이름 규칙, 금액 단위
  column_map jsonb not null default '{}',
  price_column_pattern text not null default '{term}개월_{k}K_{dep}',
  amount_unit text not null default '원' check (amount_unit in ('원', '천원', '만원')),
  markup_type fee_type not null default 'fixed',
  markup_value numeric not null default 0,          -- 고객 렌트료 가산액 (기본 0 = 공급사 금액 그대로)
  commission_type fee_type not null default 'fixed',
  commission_value numeric not null default 0,      -- 중개 수수료. rate: 계약 총액 %, fixed: 원/건
  photo_rights_confirmed boolean not null default false,
  contract_until date,
  active boolean not null default true,
  contact_name text,
  contact_phone text,
  api_config jsonb,                                  -- 엔드포인트 등 (API 키는 Vault에 저장)
  last_sync_at timestamptz,
  created_at timestamptz not null default now()
);

-- ───────── 차량 (MOBIRO 등과 공유 가능한 부분) ─────────
create type body_type as enum ('경차', '세단', 'SUV', 'RV', '수입');
create type fuel_type as enum ('가솔린', '디젤', '하이브리드', '전기', 'LPG');
create table vehicles (
  id uuid primary key default gen_random_uuid(),
  vin text unique,                                   -- 차대번호: 중복 식별 1순위
  plate_enc bytea,                                   -- 차량번호(암호화)
  plate_hash text unique,                            -- 차량번호 중복 식별용 해시
  maker text not null,
  model text not null,                               -- 표준 모델명
  trim text,
  body body_type not null,
  origin text check (origin in ('국산','수입')),   -- 비우면 제조사로 판단 (보증금 기준용)
  first_registered date not null,
  model_year int not null,
  mileage int not null,
  fuel fuel_type not null,
  color text,
  options text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table vehicle_photos (
  id uuid primary key default gen_random_uuid(),
  vehicle_id uuid not null references vehicles on delete cascade,
  url text not null,
  sort int not null default 0,
  source_supplier_id uuid references suppliers,
  rights_confirmed boolean not null default false
);
create type history_kind as enum ('사고', '정비', '소유변경');
create table vehicle_history (
  id uuid primary key default gen_random_uuid(),
  vehicle_id uuid not null references vehicles on delete cascade,
  kind history_kind not null,
  occurred_on date,
  description text not null,
  amount int,
  source text                                        -- 성능점검부, 보험이력 등
);

-- ───────── 공급사 매물 ─────────
create type offer_status as enum ('available', 'reserved', 'sold', 'hidden');
create table offers (
  id uuid primary key default gen_random_uuid(),
  vehicle_id uuid not null references vehicles on delete cascade,
  supplier_id uuid not null references suppliers,
  supplier_ref text,                                 -- 공급사 쪽 매물 번호
  source_url text,                                   -- 공급사 원본 매물 링크
  supply_price int,                                  -- 차량가격 (안내용)
  deposit_months int,                                -- 이 차량만 보증금 개월 수가 다를 때 (비우면 공급사 국산/수입 기준)
  policy_override jsonb,                             -- 이 차량만 공급사 정책과 다른 조건
  buyout_price int,                                  -- 확정 인수금 방식일 때 (36개월 기준)
  available_from date,
  status offer_status not null default 'available',
  tags text[] not null default '{}',                 -- 특가, 즉시출고, 추천
  markup_override_type fee_type,
  markup_override_value numeric,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (supplier_id, supplier_ref)
);
create index on offers (status);
-- 공급사가 정한 고정 렌트료표. 다시타는 금리·이율을 넣어 계산하지 않고 이 금액을 그대로 씁니다.
create table offer_prices (
  offer_id uuid not null references offers on delete cascade,
  term int not null,                                 -- 개월
  mileage int not null,                              -- 연 약정 km
  deposit_code text not null,                        -- 보증금 선택지 code (예: 무보증, 보증금)
  supply_rent int not null,                          -- 공급사 월 렌트료 (업체 금액 그대로, 원 단위로 환산)
  primary key (offer_id, term, mileage, deposit_code)
);
create table offer_price_history (
  id bigserial primary key,
  offer_id uuid not null references offers on delete cascade,
  changed_at timestamptz not null default now(),
  before jsonb, after jsonb
);

create table promotions (                           -- 공급사가 부담하는 할인
  id uuid primary key default gen_random_uuid(),
  supplier_id uuid not null references suppliers,
  title text not null,
  discount int not null,                             -- 월 할인액
  offer_ids uuid[] not null default '{}',            -- 비어 있으면 해당 공급사 전체
  starts_at date not null,
  ends_at date not null,
  active boolean not null default true
);
create table settings (key text primary key, value jsonb not null);

-- ───────── 회원·상담·계약 ─────────
create table profiles (
  id uuid primary key references auth.users on delete cascade,
  name_enc bytea not null,
  phone_enc bytea not null,
  phone_hash text unique,
  provider text,
  marketing boolean not null default false,
  created_at timestamptz not null default now()
);
create table favorites (user_id uuid references profiles on delete cascade, offer_id uuid references offers on delete cascade, created_at timestamptz default now(), primary key (user_id, offer_id));

create table consultations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles,
  name_enc bytea not null, phone_enc bytea not null,
  offer_id uuid references offers,
  message text, channel text,
  status text not null default '접수',
  staff_id uuid references staff,
  created_at timestamptz not null default now()
);

-- 심사·계약은 공급사가 합니다. 다시타는 신청을 받아 전달하고 공급사 회신으로 상태를 갱신합니다.
create type application_status as enum ('신청접수', '공급사전달', '공급사심사', '승인', '부결', '공급사계약', '계약완료', '출고준비', '배송중', '출고완료', '취소');
create table applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles,
  offer_id uuid not null references offers,
  quote jsonb not null,                              -- 신청 시점 견적(조건·금액) 고정 저장
  status application_status not null default '신청접수',
  identity_verified_at timestamptz,
  eligibility jsonb not null,                        -- 나이·면허 경력 (공급사 자격 확인)
  third_party_consent_supplier uuid not null references suppliers, -- 제3자 제공 동의 대상 공급사
  third_party_consent_at timestamptz not null,
  staff_id uuid references staff,
  memo text,
  supplier_application_ref text,                     -- 공급사 접수번호
  contract_no text,                                  -- 공급사 계약번호 (계약 당사자는 공급사)
  contract_starts_at date,
  created_at timestamptz not null default now()
);
create table application_events (
  id bigserial primary key,
  application_id uuid not null references applications on delete cascade,
  status application_status not null,
  note text,
  actor uuid,
  at timestamptz not null default now()
);
create table application_documents (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references applications on delete cascade,
  name text not null,
  storage_path text not null,                        -- 비공개 버킷, 서버에서 암호화
  uploaded_at timestamptz not null default now(),
  delete_after date                                  -- 보관 기한 지나면 자동 삭제
);
create table settlements (                          -- 공급사에 청구할 중개 수수료
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null unique references applications,
  supplier_id uuid not null references suppliers,
  commission int not null,
  markup_total int not null default 0,
  term int not null,
  total int not null,
  status text not null default '청구대기' check (status in ('청구대기', '청구완료', '입금완료')),
  billed_at date,
  paid_at date
);

-- ───────── 콘텐츠·알림·통계·연동 ─────────
create table notices (id uuid primary key default gen_random_uuid(), title text not null, body text, created_at timestamptz default now());
create table banners (id uuid primary key default gen_random_uuid(), title text, subtitle text, link text, active boolean default true, sort int default 0);
create table inquiries (id uuid primary key default gen_random_uuid(), user_id uuid references profiles, title text, body text, answer text, created_at timestamptz default now());
create table notifications (id uuid primary key default gen_random_uuid(), user_id uuid references profiles on delete cascade, title text, body text, link text, read boolean default false, created_at timestamptz default now());
create table push_tokens (user_id uuid references profiles on delete cascade, token text primary key, platform text, created_at timestamptz default now());
create table stat_events (id bigserial primary key, kind text not null, user_id uuid, offer_id uuid, at timestamptz not null default now());
create table sync_logs (
  id uuid primary key default gen_random_uuid(),
  supplier_id uuid references suppliers,
  source text not null,                              -- API, 엑셀, 수동
  raw_payload_path text,                             -- 원본 보관 위치(재처리용)
  created int default 0, updated int default 0, hidden int default 0, duplicates int default 0,
  errors text[] default '{}',
  at timestamptz not null default now()
);

-- ───────── 고객 화면용 공개 뷰 (수수료·개인정보 제외) ─────────
create view public_listings as
select o.id as offer_id, s.id as supplier_id, s.name as supplier_name,
       s.policy || coalesce(o.policy_override, '{}') as policy,   -- 실제 적용 조건
       v.maker, v.model, v.trim, v.body, v.first_registered, v.model_year, v.mileage, v.fuel, v.color, v.options,
       o.supplier_ref, o.deposit_months, o.buyout_price, o.available_from, o.status, o.tags, o.updated_at
from offers o join vehicles v on v.id = o.vehicle_id join suppliers s on s.id = o.supplier_id
where o.status in ('available', 'reserved') and s.active;
-- 고객 월 렌트료 = offer_prices의 고정 금액 + 가산액(기본 0) − 공급사 할인.

-- ───────── 행 단위 보안(RLS) ─────────
alter table suppliers enable row level security;
alter table vehicles enable row level security;
alter table offers enable row level security;
alter table offer_prices enable row level security;
alter table profiles enable row level security;
alter table favorites enable row level security;
alter table consultations enable row level security;
alter table applications enable row level security;
alter table application_events enable row level security;
alter table application_documents enable row level security;
alter table settlements enable row level security;
alter table notifications enable row level security;
alter table inquiries enable row level security;

create policy staff_all_suppliers on suppliers for all using (is_staff(array['최고관리자','운영관리자']::staff_role[]));
create policy staff_all_vehicles on vehicles for all using (is_staff());
create policy staff_all_offers on offers for all using (is_staff());
create policy cost_staff_prices on offer_prices for all using (is_staff(array['최고관리자','운영관리자']::staff_role[]));
create policy own_profile on profiles for all using (id = auth.uid() or is_staff());
create policy own_favorites on favorites for all using (user_id = auth.uid());
create policy own_or_staff_consult on consultations for select using (user_id = auth.uid() or is_staff());
create policy own_or_staff_apps on applications for select using (user_id = auth.uid() or is_staff());
create policy staff_update_apps on applications for update using (is_staff());
create policy own_or_staff_events on application_events for select using (exists (select 1 from applications a where a.id = application_id and (a.user_id = auth.uid() or is_staff())));
create policy own_or_staff_docs on application_documents for select using (exists (select 1 from applications a where a.id = application_id and (a.user_id = auth.uid() or is_staff())));
create policy top_settlements on settlements for all using (is_staff(array['최고관리자']::staff_role[]));
create policy own_notifications on notifications for all using (user_id = auth.uid());
create policy own_or_staff_inquiries on inquiries for all using (user_id = auth.uid() or is_staff());
