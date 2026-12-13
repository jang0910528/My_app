// 다시타 표준 데이터 모델
// 공급업체마다 다른 차량·계약 정보를 이 형식 하나로 맞춰 저장합니다.

export type IntegrationTier = 'api' | 'excel' | 'manual'
export type FeeType = 'rate' | 'fixed'
export type Fuel = '가솔린' | '디젤' | '하이브리드' | '전기' | 'LPG'
export type BodyType = '경차' | '세단' | 'SUV' | 'RV' | '수입'

/** 중도해지 위약금 규칙 — 공급사마다 계산 방식이 다릅니다 */
export type PenaltyRule =
  | { kind: 'remainRate'; rate: number } // 남은 기간 렌트료 합계의 rate%
  | { kind: 'tiered'; tiers: { untilMonth: number; rate: number }[] } // 이용 개월 구간별 잔여 렌트료 %
  | { kind: 'months'; months: number } // 월 렌트료 n개월분

/**
 * 공급사 조건 정책
 * 같은 공급사 매물은 이 조건을 그대로 물려받고, 차량별로 다른 부분만 매물에서 덮어씁니다.
 */
export interface SupplierPolicy {
  terms: number[] // 계약기간 (개월)
  mileages: number[] // 연 약정 주행거리 (km)
  /** 보증금: rate면 차량가 대비 %, amount면 금액(원) */
  deposit: { mode: 'rate' | 'amount'; options: number[] }
  /** 보증금이 월 렌트료를 줄이는 연 이율 (%). 0이면 보증금을 내도 렌트료가 같습니다 */
  depositYield: number
  /** 선납금: 차량가 대비 %. 비어 있으면 선납 불가 */
  prepayRates: number[]
  /** 월 렌트료 끝자리 처리 단위 (원) */
  roundUnit: 10 | 100 | 1000
  vatIncluded: boolean
  insurance: string
  minAge: number
  driverScope: string // 운전자 범위
  minLicenseYears: number
  maintenanceIncluded: boolean
  maintenance: string
  excessPerKm: number
  penalty: PenaltyRule
  buyout: 'none' | 'fixed' | 'negotiable'
  buyoutNote: string
  deliveryFee: number
  deliveryNote: string
  screening: '신용심사' | '간편심사' | '무심사'
  screeningNote: string
  requiredDocs: string[]
  /** 계약은 공급사가 직접 체결합니다 */
  contractMethod: string
  contractUrl?: string
  returnNote: string
}

/** 업체 엑셀 머리글 → 다시타 표준 항목 매칭 */
export type ColumnMap = Partial<Record<StdField, string>>

export const STD_FIELDS = [
  '공급사매물번호', '차대번호', '차량번호', '제조사', '모델', '트림', '차종', '최초등록', '주행거리', '연료', '색상', '옵션',
  '차량가격', '인수금', '출고가능일', '상태', '원본링크',
] as const
export type StdField = (typeof STD_FIELDS)[number]

/** 공급업체 (제휴 렌터카사) */
export interface Supplier {
  id: string
  name: string
  tier: IntegrationTier
  policy: SupplierPolicy
  /** 정책을 공급사 계약서·조건표로 확인했는지. false면 예시 값입니다 */
  policyVerified: boolean
  policyCheckedAt?: string
  /** 엑셀 열 매칭 (업체 양식 그대로 올리기) */
  columnMap: ColumnMap
  /** 렌트료 열 머리글. {term}, {km}이 계약기간·약정거리로 바뀝니다 */
  priceColumnPattern: string
  /** 업체 자료의 금액 단위 */
  amountUnit: '원' | '천원' | '만원'
  /** 고객 렌트료에 더하는 중개 가산액 (기본 0 = 공급사 금액 그대로) */
  markupType: FeeType
  markupValue: number
  /** 계약 1건당 공급사가 다시타에 주는 중개 수수료 */
  commissionType: FeeType
  commissionValue: number // rate면 계약 총액 대비 %, fixed면 원
  photoRightsConfirmed: boolean
  contractUntil: string // YYYY-MM-DD
  active: boolean
  contactName?: string
  contactPhone?: string
  lastSyncAt?: string
}

export interface HistoryItem {
  kind: '사고' | '정비' | '소유변경'
  date: string
  description: string
  amount?: number
}

/** 차량 자체 정보 (MOBIRO 등과 공유 가능한 부분) */
export interface Vehicle {
  id: string
  vin?: string
  plate: string
  maker: string
  model: string
  trim: string
  body: BodyType
  firstRegistered: string // YYYY-MM
  year: number
  mileage: number // km
  fuel: Fuel
  color: string
  colorHex: string
  options: string[]
  photoCount: number
  history: HistoryItem[]
}

/** 조건별 공급 렌트료 (공급업체가 주는 표) */
export interface PriceCell {
  term: number // 개월
  mileage: number // 연 약정 주행거리 km
  supplyRent: number // 공급 월 렌트료 (VAT 포함)
}

/** 공급사 매물 — 가격표와 차량별 예외 조건 */
export interface Offer {
  id: string
  vehicleId: string
  supplierId: string
  supplierRef: string // 공급업체 쪽 매물 번호
  sourceUrl?: string // 공급사 원본 매물 링크
  supplyPrice: number // 차량가격 (보증금·선납금 계산 기준)
  prices: PriceCell[]
  /** 이 차량만 공급사 정책과 다른 조건 */
  policyOverride?: Partial<SupplierPolicy>
  buyoutPrice?: number // 36개월 기준 만기 인수금 (정책이 fixed일 때)
  availableFrom: string // 출고 가능일
  status: 'available' | 'reserved' | 'sold' | 'hidden'
  tags: ('특가' | '즉시출고' | '추천')[]
  markupOverride?: { type: FeeType; value: number }
  createdAt: string
  updatedAt: string
}

/** 공급사가 진행하는 할인 (다시타는 그대로 전달만 합니다) */
export interface Promotion {
  id: string
  supplierId: string
  title: string
  discount: number // 월 할인액 (원)
  offerIds: string[] // 비어 있으면 해당 공급사 전체 매물
  startsAt: string
  endsAt: string
  active: boolean
}

export interface User {
  id: string
  name: string
  phone: string
  provider: '카카오' | '네이버' | 'Apple' | '휴대폰'
  createdAt: string
  marketing: boolean
}

export interface QuoteInput {
  term: number
  mileage: number
  /** 보증금 선택값: 정책이 rate면 %, amount면 원 */
  depositOption: number
  prepayRate: number
}

export interface Quote extends QuoteInput {
  offerId: string
  supplierId: string
  deposit: number
  prepay: number
  supplyRent: number // 공급사 월 렌트료 (조건 반영)
  markup: number // 다시타 가산액 (기본 0)
  discount: number // 공급사 프로모션 할인
  monthly: number // 고객 월 렌트료
  totalCost: number // 계약기간 총 비용 (보증금 제외)
  commission: number // 공급사가 주는 중개 수수료
  expectedProfit: number // 다시타 예상 수익 = 수수료 + 가산액 합계
}

/** 다시타는 중개만 합니다. 심사·계약은 공급사가 하고, 다시타는 진행 상태를 전달받아 보여줍니다. */
export type ApplicationStatus =
  | '신청접수' // 고객이 다시타에 신청
  | '공급사전달' // 다시타가 공급사에 고객 정보·서류 전달
  | '공급사심사' // 공급사 심사 중
  | '승인'
  | '부결'
  | '공급사계약' // 공급사와 고객이 계약 진행 중
  | '계약완료' // 공급사가 계약 체결을 알려옴
  | '출고준비'
  | '배송중'
  | '출고완료'
  | '취소'

export interface Application {
  id: string
  userId: string
  offerId: string
  quote: Quote
  status: ApplicationStatus
  identityVerified: boolean
  /** 자격 확인 (고객 입력) */
  eligibility: { age: number; licenseYears: number }
  /** 공급사 제3자 제공 동의 */
  consent: { supplierName: string; at: string }
  documents: { name: string; uploadedAt: string }[]
  staffId?: string
  memo?: string
  /** 공급사 쪽 신청·계약 번호 */
  supplierRef?: string
  contractNo?: string
  contractStartsAt?: string
  history: { status: ApplicationStatus; at: string; note?: string }[]
  createdAt: string
}

export interface Consultation {
  id: string
  userId?: string
  name: string
  phone: string
  offerId?: string
  message: string
  channel: '전화' | '카카오톡'
  status: '접수' | '상담중' | '완료'
  staffId?: string
  createdAt: string
}

export interface Inquiry {
  id: string
  userId: string
  title: string
  body: string
  answer?: string
  createdAt: string
}

export interface Notice {
  id: string
  title: string
  body: string
  createdAt: string
}

export interface Banner {
  id: string
  title: string
  subtitle: string
  link: string
  active: boolean
}

export interface AppNotification {
  id: string
  userId: string
  title: string
  body: string
  link?: string
  read: boolean
  createdAt: string
}

export interface Staff {
  id: string
  name: string
  role: '최고관리자' | '운영관리자' | '영업직원'
}

export interface SyncLog {
  id: string
  supplierId: string
  at: string
  source: 'API' | '엑셀' | '수동'
  created: number
  updated: number
  hidden: number
  duplicates: number
  errors: string[]
}

/** 공급사에 청구할 중개 수수료 */
export interface Settlement {
  id: string
  applicationId: string
  supplierId: string
  commission: number
  markupTotal: number // 가산액 × 기간 (가산액을 쓰는 경우)
  term: number
  total: number
  status: '청구대기' | '청구완료' | '입금완료'
  billedAt?: string
  paidAt?: string
}

/** 사용 통계 이벤트 (전환율 계산용) */
export interface StatEvent {
  kind: 'signup' | 'view' | 'quote' | 'consult' | 'apply' | 'contract'
  at: string
}

export interface DB {
  version: number
  suppliers: Supplier[]
  vehicles: Vehicle[]
  offers: Offer[]
  promotions: Promotion[]
  users: User[]
  applications: Application[]
  consultations: Consultation[]
  inquiries: Inquiry[]
  notices: Notice[]
  banners: Banner[]
  notifications: AppNotification[]
  staff: Staff[]
  syncLogs: SyncLog[]
  settlements: Settlement[]
  stats: StatEvent[]
  favorites: Record<string, string[]> // userId -> offerIds
}

/** 고객 화면에 보여줄 매물 한 건 (차량 + 조건 + 최저가) */
export interface Listing {
  offer: Offer
  vehicle: Vehicle
  supplier: Supplier
  policy: SupplierPolicy // 공급사 정책 + 차량별 예외를 합친 실제 조건
  fromMonthly: number // 기본 조건 고객 월 렌트료
  baseQuote: Quote
}

export interface SearchFilter {
  q?: string
  maker?: string
  body?: BodyType
  fuel?: Fuel
  yearMin?: number
  mileageMax?: number
  monthlyMax?: number
  tag?: '특가' | '즉시출고' | '추천'
  supplierId?: string
  screening?: SupplierPolicy['screening']
  zeroDeposit?: boolean
  age?: number // 이 나이로 계약 가능한 매물만
  buyout?: boolean
  maintenance?: boolean
  sort?: 'recent' | 'priceAsc' | 'priceDesc' | 'mileageAsc' | 'yearDesc'
}
