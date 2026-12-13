// 다시타 표준 데이터 모델
// 공급업체마다 다른 차량·계약 정보를 이 형식 하나로 맞춰 저장합니다.

/** 공급사 매물 받는 방식 (API 연동은 받지 못함) */
export type IntegrationTier = 'excel' | 'manual'
export type FeeType = 'rate' | 'fixed'
export type Fuel = '가솔린' | '디젤' | '하이브리드' | '전기' | 'LPG'
export type BodyType = '경차' | '세단' | 'SUV' | 'RV' | '수입'
/** 국산차 / 수입차 — 리본카처럼 보증금 기준이 다른 경우에 씀 */
export type Origin = '국산' | '수입'

/** 중도해지 위약금 규칙 — 공급사마다 계산 방식이 다릅니다 */
export type PenaltyRule =
  | { kind: 'remainRate'; rate: number } // 남은 기간 렌트료 합계의 rate%
  | { kind: 'tiered'; tiers: { untilMonth: number; rate: number }[] } // 이용 개월 구간별 잔여 렌트료 %
  | { kind: 'months'; months: number } // 월 렌트료 n개월분

/**
 * 보증금 선택지. 렌트료는 공급사가 선택지별로 정한 고정 금액이며 다시타는 계산하지 않습니다.
 * code는 가격표·엑셀 열 이름에 쓰는 짧은 이름입니다 (예: 무보증, 보증금).
 */
export interface DepositOption {
  code: string
  label: string
  /** 보증금 정하는 방식 (금액 안내용, 렌트료에는 영향 없음) — 셋 중 하나 */
  amount?: number // 고정 금액 (원). 0이면 무보증
  rate?: number // 차량가 대비 % (BNK 등 대부분의 렌터카사)
  /**
   * 월 렌트료 n개월분 (리본카: 국산차 2개월, 수입차 4개월).
   * 렌터카사가 기준을 자주 바꾸므로 관리자 화면에서 숫자만 고치면 모든 매물에 바로 반영됩니다.
   * 특정 차량만 다르면 매물의 depositMonths로 덮어씁니다.
   */
  months?: { domestic: number; imported: number }
}

/**
 * 공급사 조건 정책
 * 같은 공급사 매물은 이 조건을 그대로 물려받고, 차량별로 다른 부분만 매물에서 덮어씁니다.
 */
export interface SupplierPolicy {
  terms: number[] // 계약기간 (개월)
  mileages: number[] // 연 약정 주행거리 (km)
  /** 보증금 선택지 (렌트료표의 세 번째 기준) */
  deposits: DepositOption[]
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
  '차량가격', '보증금개월', '인수금', '출고가능일', '상태', '원본링크',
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
  /** 조건 변경 기록 (보증금 기준 등). 최신이 앞 */
  changeLog?: { at: string; text: string }[]
  /** 엑셀 열 매칭 (업체 양식 그대로 올리기) */
  columnMap: ColumnMap
  /** 렌트료 열 머리글. {term} 개월, {km}/{k}/{man} 약정거리, {dep} 보증금 code */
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
  /** 국산/수입. 비우면 제조사로 판단 (BMW·벤츠 등은 수입) */
  origin?: Origin
}

/** 공급사가 정한 고정 렌트료 한 칸: 계약기간 × 약정거리 × 보증금 */
export interface PriceCell {
  term: number // 개월
  mileage: number // 연 약정 주행거리 km
  deposit: string // DepositOption.code
  supplyRent: number // 공급사 월 렌트료 (그대로 사용)
}

/** 공급사 매물 — 가격표와 차량별 예외 조건 */
export interface Offer {
  id: string
  vehicleId: string
  supplierId: string
  supplierRef: string // 공급업체 쪽 매물 번호
  sourceUrl?: string // 공급사 원본 매물 링크
  supplyPrice: number // 차량가격 (안내용)
  depositMonths?: number // 이 차량만 보증금 개월 수가 다를 때 (비우면 공급사의 국산/수입 기준)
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
  depositOption: string // DepositOption.code
}

export interface Quote extends QuoteInput {
  offerId: string
  supplierId: string
  deposit: number // 보증금 금액 (범위로만 알 때는 최소 금액)
  depositLabel: string
  depositText: string // 고객 안내 문구 (예: 월 렌트료 3개월분 1,452,600원)
  supplyRent: number // 공급사 고정 월 렌트료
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
  /** 배너 이미지 (주소 또는 올린 파일). 있으면 디자인 대신 이미지를 그대로 씀 */
  image?: string
  /** 기본 디자인 설정 */
  badge?: string
  theme?: BannerTheme
  visual?: BannerVisual
}
export type BannerTheme = 'navy' | 'blue' | 'violet' | 'teal'
export type BannerVisual = 'ev' | 'compare' | 'sale' | 'fast' | 'car'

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
  source: '엑셀' | '수동'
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
