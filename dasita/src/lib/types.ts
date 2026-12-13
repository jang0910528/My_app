// 다시타 표준 데이터 모델
// 공급업체마다 다른 차량·계약 정보를 이 형식 하나로 맞춰 저장합니다.

export type IntegrationTier = 'api' | 'excel' | 'manual'
export type FeeType = 'rate' | 'fixed'
export type Fuel = '가솔린' | '디젤' | '하이브리드' | '전기' | 'LPG'
export type BodyType = '경차' | '세단' | 'SUV' | 'RV' | '수입'

/** 공급업체 */
export interface Supplier {
  id: string
  name: string
  tier: IntegrationTier
  /** 고객 렌트료에 더하는 기본 마진 */
  marginType: FeeType
  marginValue: number // rate면 % (예: 5), fixed면 원
  /** 계약 1건당 업체가 다시타에 주는 수수료 */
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

/** 공급업체가 낸 계약 조건 */
export interface Offer {
  id: string
  vehicleId: string
  supplierId: string
  supplierRef: string // 공급업체 쪽 매물 번호
  supplyPrice: number // 차량 공급가격
  vatIncluded: boolean
  prices: PriceCell[]
  depositRates: number[] // 선택 가능한 보증금 비율 % (차량가 대비)
  prepayRates: number[] // 선택 가능한 선납금 비율 %
  excessPerKm: number // 초과 주행 요금 원/km
  insurance: string
  maintenance: string
  maintenanceIncluded: boolean
  penaltyRate: number // 중도해지 위약금: 남은 기간 렌트료 합계의 %
  buyoutAvailable: boolean
  buyoutPrice?: number // 36개월 기준 만기 인수금
  deliveryFee: number
  availableFrom: string // 출고 가능일
  status: 'available' | 'reserved' | 'sold' | 'hidden'
  tags: ('특가' | '즉시출고' | '추천')[]
  marginOverride?: { type: FeeType; value: number }
  createdAt: string
  updatedAt: string
}

export interface Promotion {
  id: string
  title: string
  discount: number // 월 할인액 (원)
  offerIds: string[] // 비어 있으면 전체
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
  depositRate: number
  prepayRate: number
}

export interface Quote extends QuoteInput {
  offerId: string
  deposit: number
  prepay: number
  supplyRent: number // 조건 반영 공급 월 렌트료
  margin: number
  discount: number
  monthly: number // 고객 월 렌트료
  totalCost: number // 계약기간 총 비용 (보증금 제외)
  expectedProfit: number // 다시타 예상 수익
}

export type ApplicationStatus =
  | '신청'
  | '서류대기'
  | '심사중'
  | '승인'
  | '부결'
  | '계약완료'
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
  documents: { name: string; uploadedAt: string }[]
  staffId?: string
  memo?: string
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

export interface Settlement {
  id: string
  applicationId: string
  supplierId: string
  monthlyMargin: number
  term: number
  commission: number
  total: number
  status: '정산대기' | '정산완료'
  settledAt?: string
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
  defaultMargin: { type: FeeType; value: number }
}

/** 고객 화면에 보여줄 매물 한 건 (차량 + 조건 + 최저가) */
export interface Listing {
  offer: Offer
  vehicle: Vehicle
  supplier: Supplier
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
  sort?: 'recent' | 'priceAsc' | 'priceDesc' | 'mileageAsc' | 'yearDesc'
}
