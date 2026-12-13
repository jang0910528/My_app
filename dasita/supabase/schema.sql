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

-- ───────── 공급업체 ─────────
create type integration_tier as enum ('api', 'excel', 'manual');
create type fee_type as enum ('rate', 'fixed');
create table suppliers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  tier integration_tier not null default 'excel',
  margin_type fee_type not null default 'rate',
  margin_value numeric not null default 5,          -- rate: %, fixed: 원/월
  commission_type fee_type not null default 'fixed',
  commission_value numeric not null default 0,      -- rate: 계약 총액 %, fixed: 원/건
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

-- ───────── 공급 조건 ─────────
create type offer_status as enum ('available', 'reserved', 'sold', 'hidden');
create table offers (
  id uuid primary key default gen_random_uuid(),
  vehicle_id uuid not null references vehicles on delete cascade,
  supplier_id uuid not null references suppliers,
  supplier_ref text,                                 -- 공급업체 쪽 매물 번호
  supply_price int not null,                         -- 차량 공급가격
  vat_included boolean not null default true,
  deposit_rates int[] not null default '{0,10,20,30}',
  prepay_rates int[] not null default '{0,10,20,30}',
  excess_per_km int not null default 150,
  insurance text,
  maintenance text,
  maintenance_included boolean not null default false,
  penalty_rate numeric not null default 30,          -- 남은 기간 렌트료 합계의 %
  buyout_available boolean not null default false,
  buyout_price int,
  delivery_fee int not null default 0,
  available_from date,
  status offer_status not null default 'available',
  tags text[] not null default '{}',                 -- 특가, 즉시출고, 추천
  margin_override_type fee_type,
  margin_override_value numeric,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (supplier_id, supplier_ref)
);
create index on offers (status);
create table offer_prices (
  offer_id uuid not null references offers on delete cascade,
  term int not null,                                 -- 개월
  mileage int not null,                              -- 연 약정 km
  supply_rent int not null,                          -- 공급 월 렌트료
  primary key (offer_id, term, mileage)
);
create table offer_price_history (
  id bigserial primary key,
  offer_id uuid not null references offers on delete cascade,
  changed_at timestamptz not null default now(),
  before jsonb, after jsonb
);

create table promotions (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  discount int not null,                             -- 월 할인액
  offer_ids uuid[] not null default '{}',            -- 비어 있으면 전체
  starts_at date not null,
  ends_at date not null,
  active boolean not null default true
);
create table settings (key text primary key, value jsonb not null);
insert into settings values ('default_margin', '{"type":"rate","value":5}') on conflict do nothing;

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

create type application_status as enum ('신청', '서류대기', '심사중', '승인', '부결', '계약완료', '출고준비', '배송중', '출고완료', '취소');
create table applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles,
  offer_id uuid not null references offers,
  quote jsonb not null,                              -- 신청 시점 견적(조건·금액) 고정 저장
  status application_status not null default '신청',
  identity_verified_at timestamptz,
  staff_id uuid references staff,
  memo text,
  contract_no text unique,
  esign_document_id text,                            -- 전자계약 업체 문서 ID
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
create table settlements (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null unique references applications,
  supplier_id uuid not null references suppliers,
  monthly_margin int not null,
  term int not null,
  commission int not null,
  total int not null,
  status text not null default '정산대기',
  settled_at date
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

-- ───────── 고객 화면용 공개 뷰 (원가·마진·개인정보 제외) ─────────
create view public_listings as
select o.id as offer_id, v.maker, v.model, v.trim, v.body, v.first_registered, v.model_year, v.mileage, v.fuel, v.color, v.options,
       o.deposit_rates, o.prepay_rates, o.excess_per_km, o.insurance, o.maintenance, o.penalty_rate,
       o.buyout_available, o.delivery_fee, o.available_from, o.status, o.tags, o.updated_at
from offers o join vehicles v on v.id = o.vehicle_id join suppliers s on s.id = o.supplier_id
where o.status in ('available', 'reserved') and s.active;
-- 고객 월 렌트료는 공급 렌트료를 노출하지 않도록 서버 함수(가격 엔진)에서 계산해 돌려줍니다.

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
