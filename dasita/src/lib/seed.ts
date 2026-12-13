// 체험 모드용 샘플 데이터
// 공급사는 현재 제휴 중인 리본카·BNK중고렌트입니다.
// ⚠ 두 업체의 조건 정책·엑셀 양식·수수료는 화면 시연용 예시 값입니다.
//   실제 계약서·조건표를 받아 관리자 > 공급업체에서 고치고 "확인 완료"로 바꿔야 합니다.
//   차량·가격·고객 데이터도 모두 가상입니다.

import type { Application, ApplicationStatus, BodyType, DB, Fuel, HistoryItem, Offer, PriceCell, StatEvent, Supplier, Vehicle } from './types'
import { calcQuote, originOf, defaultInputFor, policyOf } from './pricing'

export const DB_VERSION = 7

/** 리본카 예시 조건 */
export const REBORN_EXAMPLE: Supplier = {
  id: 'sup-reborn',
  name: '리본카',
  tier: 'excel',
  policyVerified: false,
  policy: {
    terms: [12, 24, 36],
    mileages: [10000, 20000, 30000],
    // 리본카는 계약기간·약정거리·보증금 유무별 고정 렌트료를 줍니다.
    // 보증금은 월 렌트료(정액)의 국산차 2개월분, 수입차 4개월분. 리본카가 기준을 바꾸면 관리자에서 숫자만 고칩니다.
    deposits: [
      { code: '무보증', label: '보증금 없음', amount: 0 },
      { code: '보증금', label: '보증금 있음', months: { domestic: 2, imported: 4 } },
    ],
    vatIncluded: true,
    insurance: '대인 무한, 대물 1억, 자기신체 1억, 자차 포함(면책금 50만 원)',
    minAge: 21,
    driverScope: '계약자 본인 + 가족',
    minLicenseYears: 1,
    maintenanceIncluded: false,
    maintenance: '정비 미포함 (고객 직접 정비, 소모품 비용 고객 부담)',
    excessPerKm: 120,
    penalty: { kind: 'remainRate', rate: 30 },
    buyout: 'fixed',
    buyoutNote: '만기 시 계약서에 적힌 인수금으로 인수',
    deliveryFee: 0,
    deliveryNote: '전국 무료 탁송',
    screening: '무심사',
    screeningNote: '앱 소개 기준. 실제 심사 여부는 확인 필요',
    requiredDocs: ['운전면허증'],
    contractMethod: '리본카 앱 또는 문자로 받은 전자계약서에 고객이 직접 서명',
    returnNote: '반납 시 외관 점검 후 손상 부위 실비 정산',
  },
  columnMap: {
    공급사매물번호: '매물코드', 차대번호: '차대번호', 차량번호: '차량번호', 제조사: '브랜드', 모델: '모델명', 트림: '등급', 차종: '차종',
    최초등록: '최초등록', 주행거리: '주행(km)', 연료: '연료', 색상: '색상', 옵션: '옵션', 차량가격: '차량가', 인수금: '인수가',
    보증금개월: '보증금개월', 출고가능일: '출고가능일', 상태: '판매상태', 원본링크: '상세URL',
  },
  priceColumnPattern: '{term}개월_{man}만km_{dep}',
  amountUnit: '원',
  markupType: 'fixed',
  markupValue: 0,
  commissionType: 'rate',
  commissionValue: 2,
  photoRightsConfirmed: false,
  contractUntil: '2027-12-31',
  active: true,
  contactName: '제휴 담당자',
}

/** BNK중고렌트 예시 조건 */
export const BNK_EXAMPLE: Supplier = {
  id: 'sup-bnk',
  name: 'BNK중고렌트',
  tier: 'excel',
  policyVerified: false,
  policy: {
    terms: [24, 36, 48, 60],
    mileages: [15000, 20000, 30000, 40000],
    // 보증금은 차량가의 일정 비율 (선택지 비율은 예시, 확인 필요)
    deposits: [
      { code: '0', label: '보증금 0%', rate: 0 },
      { code: '10', label: '보증금 10%', rate: 10 },
      { code: '20', label: '보증금 20%', rate: 20 },
    ],
    vatIncluded: true,
    insurance: '대인 무한, 대물 2억, 자기신체 1.5억, 자차 포함(면책금 30만 원)',
    minAge: 26,
    driverScope: '계약자 본인 (임직원 특약 선택 가능)',
    minLicenseYears: 1,
    maintenanceIncluded: true,
    maintenance: '엔진오일·소모품 정기 교환, 순회 정비 연 2회 포함',
    excessPerKm: 150,
    penalty: { kind: 'tiered', tiers: [{ untilMonth: 12, rate: 40 }, { untilMonth: 24, rate: 30 }, { untilMonth: 999, rate: 20 }] },
    buyout: 'negotiable',
    buyoutNote: '만기 3개월 전 잔존가치 기준으로 인수가 협의',
    deliveryFee: 150000,
    deliveryNote: '수도권 무료, 그 외 지역 15만 원',
    screening: '신용심사',
    screeningNote: '신용 조회 후 1~2영업일 안에 결과 안내',
    requiredDocs: ['운전면허증', '소득 증빙 (재직·소득금액증명 중 1)', '주민등록등본'],
    contractMethod: 'BNK 담당자가 전자계약 링크를 보내고 고객이 서명 (방문 계약 선택 가능)',
    returnNote: '만기 반납 시 지정 센터 입고, 초과 주행·손상 정산',
  },
  columnMap: {
    공급사매물번호: '상품번호', 차대번호: 'VIN', 차량번호: '차량번호', 제조사: '제조사', 모델: '차명', 트림: '세부등급', 차종: '차종',
    최초등록: '최초등록일', 주행거리: '주행거리', 연료: '유종', 색상: '외장색', 옵션: '주요옵션', 차량가격: '차량가(천원)', 인수금: '잔존가(천원)',
    출고가능일: '출고가능일', 상태: '상태',
  },
  priceColumnPattern: '월대여료_{term}M_{k}K_{dep}',
  amountUnit: '천원',
  markupType: 'fixed',
  markupValue: 0,
  commissionType: 'fixed',
  commissionValue: 300000,
  photoRightsConfirmed: false,
  contractUntil: '2027-06-30',
  active: true,
  contactName: '제휴 담당자',
}

// 같은 결과가 나오는 난수 (매번 같은 샘플)
function rng(seed: number) {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}

const MODELS: { maker: string; model: string; trims: string[]; body: BodyType; fuel: Fuel; newPrice: number }[] = [
  { maker: '현대', model: '캐스퍼', trims: ['인스퍼레이션', '모던'], body: '경차', fuel: '가솔린', newPrice: 1700 },
  { maker: '기아', model: '레이', trims: ['시그니처', '프레스티지'], body: '경차', fuel: '가솔린', newPrice: 1600 },
  { maker: '현대', model: '아반떼', trims: ['인스퍼레이션', '모던'], body: '세단', fuel: '가솔린', newPrice: 2400 },
  { maker: '현대', model: '아반떼 하이브리드', trims: ['인스퍼레이션'], body: '세단', fuel: '하이브리드', newPrice: 2900 },
  { maker: '현대', model: '쏘나타', trims: ['프리미엄', '익스클루시브'], body: '세단', fuel: '가솔린', newPrice: 3000 },
  { maker: '기아', model: 'K5', trims: ['노블레스', '시그니처'], body: '세단', fuel: '가솔린', newPrice: 3000 },
  { maker: '현대', model: '그랜저', trims: ['프리미엄', '캘리그래피'], body: '세단', fuel: '하이브리드', newPrice: 4500 },
  { maker: '기아', model: 'K8', trims: ['노블레스', '시그니처'], body: '세단', fuel: '가솔린', newPrice: 4100 },
  { maker: '현대', model: '투싼', trims: ['프리미엄', '인스퍼레이션'], body: 'SUV', fuel: '가솔린', newPrice: 3200 },
  { maker: '기아', model: '스포티지', trims: ['프레스티지', '시그니처'], body: 'SUV', fuel: '하이브리드', newPrice: 3600 },
  { maker: '기아', model: '쏘렌토', trims: ['노블레스', '시그니처'], body: 'SUV', fuel: '디젤', newPrice: 4000 },
  { maker: '현대', model: '싼타페', trims: ['프레스티지', '캘리그래피'], body: 'SUV', fuel: '하이브리드', newPrice: 4500 },
  { maker: '기아', model: '카니발', trims: ['노블레스 9인승', '시그니처 7인승'], body: 'RV', fuel: '디젤', newPrice: 4300 },
  { maker: '현대', model: '아이오닉 5', trims: ['롱레인지 익스클루시브'], body: 'SUV', fuel: '전기', newPrice: 5300 },
  { maker: '기아', model: 'EV6', trims: ['롱레인지 어스'], body: 'SUV', fuel: '전기', newPrice: 5500 },
  { maker: '제네시스', model: 'G80', trims: ['2.5T AWD'], body: '세단', fuel: '가솔린', newPrice: 6300 },
  { maker: '제네시스', model: 'GV70', trims: ['2.5T AWD'], body: 'SUV', fuel: '가솔린', newPrice: 6000 },
  { maker: 'KG모빌리티', model: '토레스', trims: ['T7'], body: 'SUV', fuel: '가솔린', newPrice: 3100 },
  { maker: '르노코리아', model: 'QM6', trims: ['LE', 'RE'], body: 'SUV', fuel: 'LPG', newPrice: 3000 },
  { maker: '쉐보레', model: '트레일블레이저', trims: ['RS', '프리미어'], body: 'SUV', fuel: '가솔린', newPrice: 2700 },
  { maker: 'BMW', model: '520i', trims: ['M 스포츠'], body: '수입', fuel: '가솔린', newPrice: 7000 },
  { maker: '벤츠', model: 'E250', trims: ['아방가르드'], body: '수입', fuel: '가솔린', newPrice: 7600 },
]

const COLORS: [string, string][] = [
  ['흰색', '#f1f5f9'],
  ['검정', '#1f2937'],
  ['회색', '#6b7280'],
  ['은색', '#cbd5e1'],
  ['파랑', '#1d4ed8'],
  ['빨강', '#b91c1c'],
  ['남색', '#1e3a5f'],
]

const OPTIONS = [
  '내비게이션', '후방카메라', '360도 카메라', '열선시트', '통풍시트', '스마트키', '전동시트', '하이패스',
  '선루프', '스마트 크루즈 컨트롤', '차로 유지 보조', '헤드업 디스플레이', '애플 카플레이', '무선충전', '전동 트렁크',
]

const day = (d: Date) => d.toISOString().slice(0, 10)
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 864e5)

export function buildSeed(now = new Date()): DB {
  const r = rng(20261213)
  const pick = <T,>(list: T[]) => list[Math.floor(r() * list.length)]

  const suppliers: DB['suppliers'] = [
    { ...structuredClone(REBORN_EXAMPLE), lastSyncAt: addDays(now, -0.1).toISOString() },
    { ...structuredClone(BNK_EXAMPLE), lastSyncAt: addDays(now, -1).toISOString() },
  ]

  const vehicles: Vehicle[] = []
  const offers: Offer[] = []
  const thisYear = now.getFullYear()

  for (let i = 0; i < 34; i++) {
    const m = MODELS[i % MODELS.length]
    const age = 1 + Math.floor(r() * 5) // 1~5년
    const year = thisYear - age
    const month = 1 + Math.floor(r() * 12)
    const mileage = Math.round((age * (9000 + r() * 12000)) / 100) * 100
    const [color, colorHex] = pick(COLORS)
    const options = OPTIONS.filter(() => r() < 0.45)
    const history: HistoryItem[] = []
    const services = 1 + Math.floor(r() * 3)
    for (let s = 0; s < services; s++) {
      history.push({ kind: '정비', date: `${year + Math.min(age - 1, s)}-${String(1 + Math.floor(r() * 12)).padStart(2, '0')}-15`, description: pick(['엔진오일·필터 교환', '타이어 4본 교환', '브레이크 패드 교환', '정기점검', '배터리 교환']) })
    }
    if (r() < 0.25) history.push({ kind: '사고', date: `${year + Math.floor(age / 2)}-06-10`, description: pick(['앞범퍼 단순 교환', '뒷도어 판금', '사이드미러 교환']), amount: Math.round((30 + r() * 150)) * 10000 })
    history.sort((a, b) => a.date.localeCompare(b.date))

    const vid = `v${String(i + 1).padStart(3, '0')}`
    const plateNo = `${10 + Math.floor(r() * 290)}${pick(['하', '허', '호'])} ${1000 + Math.floor(r() * 8999)}`
    vehicles.push({
      id: vid,
      vin: `KMH${Math.floor(r() * 1e14).toString().padStart(14, '0')}`,
      plate: plateNo,
      maker: m.maker,
      model: m.model,
      trim: pick(m.trims),
      body: m.body,
      firstRegistered: `${year}-${String(month).padStart(2, '0')}`,
      year,
      mileage,
      fuel: m.fuel,
      color,
      colorHex,
      options,
      photoCount: 6,
      history,
    })

    // 차량 공급가격: 신차가 × 감가 × 주행거리 보정
    const value = m.newPrice * 10000 * Math.pow(0.86, age) * (1 - Math.min(0.12, mileage / 1_000_000))
    const supplyPrice = Math.round(value / 100000) * 100000
    const supplier = suppliers[i % 2]
    const termFactor: Record<number, number> = { 12: 1.24, 24: 1.09, 36: 1, 48: 0.95, 60: 0.91 }
    const mileageFactor: Record<number, number> = { 10000: 0.96, 15000: 0.98, 20000: 1, 30000: 1.06, 40000: 1.12 }
    // 오래된 차량은 장기 계약을 받지 않는 경우가 많아 가격표에서 뺍니다
    const terms = supplier.policy.terms.filter((t) => age < 4 || t <= 36)
    const isBnk = supplier.id === 'sup-bnk'
    // BNK는 정비 포함이라 기본 렌트료가 조금 높습니다 (예시)
    const base = supplyPrice * (0.0195 + r() * 0.004) + (isBnk ? 85000 : 55000)
    const prices: PriceCell[] = []
    // 샘플 가격표: 보증금을 내는 선택지는 렌트료가 조금 낮게 (실제로는 공급사가 정한 금액 그대로 받음)
    for (const t of terms) for (const km of supplier.policy.mileages) supplier.policy.deposits.forEach((dep, di) => {
      const raw = base * termFactor[t] * mileageFactor[km] * (1 - di * (isBnk ? 0.05 : 0.08))
      prices.push({ term: t, mileage: km, deposit: dep.code, supplyRent: isBnk ? Math.round(raw / 1000) * 1000 : Math.round(raw / 100) * 100 })
    })
    const tags: Offer['tags'] = []
    if (r() < 0.22) tags.push('특가')
    if (r() < 0.35) tags.push('즉시출고')
    if (r() < 0.2) tags.push('추천')
    const created = addDays(now, -Math.floor(r() * 40))
    offers.push({
      id: `o${String(i + 1).padStart(3, '0')}`,
      vehicleId: vid,
      supplierId: supplier.id,
      supplierRef: isBnk ? `BNK${240000 + i * 37}` : `RB-${10000 + i * 37}`,
      supplyPrice,
      prices,
      // 수입차는 초과 주행 요금·연령 조건이 다른 경우 (차량별 예외 예시)
      policyOverride: m.body === '수입' ? { excessPerKm: 250, minAge: 26 } : undefined,
      buyoutPrice: isBnk ? undefined : Math.round((supplyPrice * 0.62) / 100000) * 100000,
      availableFrom: day(addDays(now, tags.includes('즉시출고') ? 1 : 5 + Math.floor(r() * 10))),
      status: i === 7 ? 'reserved' : 'available',
      tags,
      createdAt: created.toISOString(),
      updatedAt: created.toISOString(),
    })
  }

  const users: DB['users'] = [
    { id: 'u-demo', name: '김다시', phone: '010-1234-5678', provider: '카카오', createdAt: addDays(now, -20).toISOString(), marketing: true },
    { id: 'u-2', name: '이렌트', phone: '010-2222-3333', provider: '네이버', createdAt: addDays(now, -15).toISOString(), marketing: false },
    { id: 'u-3', name: '박중고', phone: '010-4444-5555', provider: '휴대폰', createdAt: addDays(now, -6).toISOString(), marketing: true },
    { id: 'u-4', name: '최장기', phone: '010-6666-7777', provider: 'Apple', createdAt: addDays(now, -3).toISOString(), marketing: false },
  ]

  const promotions: DB['promotions'] = [
    { id: 'promo-1', supplierId: 'sup-reborn', title: '리본카 연말 특가 월 2만 원 할인', discount: 20000, offerIds: offers.filter((o) => o.supplierId === 'sup-reborn' && o.tags.includes('특가')).map((o) => o.id), startsAt: day(addDays(now, -10)), endsAt: day(addDays(now, 30)), active: true },
  ]

  const mkApp = (id: string, userId: string, offerIdx: number, status: ApplicationStatus, daysAgo: number, staffId?: string): Application => {
    const o = offers[offerIdx]
    const sup = suppliers.find((s) => s.id === o.supplierId)!
    const q = calcQuote(o, sup, promotions, defaultInputFor(o, policyOf(o, sup)), now, originOf(vehicles.find((v) => v.id === o.vehicleId)!))
    const order: ApplicationStatus[] = ['신청접수', '공급사전달', '공급사심사', '승인', '공급사계약', '계약완료', '출고준비', '배송중', '출고완료']
    const upto = status === '부결' ? 3 : order.indexOf(status) + 1
    const history = order.slice(0, Math.max(1, upto)).map((s, k) => ({ status: s, at: addDays(now, -daysAgo + k).toISOString() }))
    if (status === '부결') history.push({ status: '부결', at: addDays(now, -daysAgo + 3).toISOString(), note: `${sup.name} 심사 기준 미달` } as never)
    const createdAt = history[0].at
    return {
      id, userId, offerId: o.id, quote: q, status,
      identityVerified: true,
      eligibility: { age: 34, licenseYears: 8 },
      consent: { supplierName: sup.name, at: createdAt },
      documents: sup.policy.requiredDocs.map((name) => ({ name, uploadedAt: createdAt })),
      staffId,
      supplierRef: upto >= 2 ? `${sup.id === 'sup-bnk' ? 'BNK-AP' : 'RB-AP'}-${id.slice(1)}` : undefined,
      contractNo: order.indexOf(status) >= 5 ? `${sup.id === 'sup-bnk' ? 'BNK-C' : 'RB-C'}-${id.slice(1)}` : undefined,
      contractStartsAt: order.indexOf(status) >= 8 ? day(addDays(now, -daysAgo + 8)) : undefined,
      history,
      createdAt,
    }
  }

  const applications = [
    mkApp('a1001', 'u-demo', 5, '공급사심사', 3, 'st-2'),
    mkApp('a1002', 'u-demo', 12, '출고완료', 40, 'st-2'),
    mkApp('a1003', 'u-2', 9, '승인', 5, 'st-3'),
    mkApp('a1004', 'u-3', 2, '신청접수', 1),
    mkApp('a1005', 'u-4', 15, '부결', 6, 'st-3'),
    mkApp('a1006', 'u-2', 20, '배송중', 12, 'st-2'),
  ]

  const settlements: DB['settlements'] = applications
    .filter((a) => ['계약완료', '출고준비', '배송중', '출고완료'].includes(a.status))
    .map((a, k) => {
      const markupTotal = a.quote.markup * a.quote.term
      const paid = a.status === '출고완료'
      return {
        id: `set-${k + 1}`, applicationId: a.id, supplierId: a.quote.supplierId, commission: a.quote.commission, markupTotal, term: a.quote.term,
        total: a.quote.commission + markupTotal, status: paid ? '입금완료' : '청구완료', billedAt: day(addDays(now, -25)), paidAt: paid ? day(addDays(now, -20)) : undefined,
      }
    })

  const stats: StatEvent[] = []
  for (let d = 29; d >= 0; d--) {
    const at = addDays(now, -d).toISOString()
    const views = 60 + Math.floor(r() * 80)
    const add = (kind: StatEvent['kind'], n: number) => { for (let k = 0; k < n; k++) stats.push({ kind, at }) }
    add('view', views)
    add('quote', Math.round(views * (0.25 + r() * 0.1)))
    add('consult', Math.round(views * (0.02 + r() * 0.02)))
    add('apply', r() < 0.6 ? 1 : 0)
    add('contract', r() < 0.25 ? 1 : 0)
  }

  return {
    version: DB_VERSION,
    suppliers,
    vehicles,
    offers,
    promotions,
    users,
    applications,
    consultations: [
      { id: 'c1', userId: 'u-3', name: '박중고', phone: '010-4444-5555', offerId: offers[2].id, message: '보증금 없이 가능한지 궁금합니다.', channel: '전화', status: '접수', createdAt: addDays(now, -0.3).toISOString() },
      { id: 'c2', name: '정상담', phone: '010-8888-9999', offerId: offers[10].id, message: '개인사업자도 비용처리 되나요?', channel: '카카오톡', status: '상담중', staffId: 'st-3', createdAt: addDays(now, -1).toISOString() },
      { id: 'c3', userId: 'u-2', name: '이렌트', phone: '010-2222-3333', message: '48개월 계약 가능한 SUV 추천 부탁드립니다.', channel: '전화', status: '완료', staffId: 'st-2', createdAt: addDays(now, -4).toISOString() },
    ],
    inquiries: [
      { id: 'i1', userId: 'u-demo', title: '심사 기간이 얼마나 걸리나요?', body: '서류 제출했는데 결과는 언제 나오나요?', answer: '심사는 렌터카사가 진행합니다. BNK중고렌트는 보통 1~2영업일, 리본카는 당일 안내가 많습니다. 결과가 오면 바로 알림으로 알려드릴게요.', createdAt: addDays(now, -2).toISOString() },
    ],
    notices: [
      { id: 'n1', title: '다시타 앱 오픈 안내', body: '리본카·BNK중고렌트의 중고차 장기렌트 매물을 한곳에서 비교하고 신청하세요. 다시타는 중개 플랫폼이며 계약은 각 렌터카사와 체결합니다.', createdAt: addDays(now, -7).toISOString() },
      { id: 'n2', title: '리본카 연말 특가', body: '리본카 특가 표시 차량은 리본카가 월 렌트료에서 2만 원을 할인합니다.', createdAt: addDays(now, -10).toISOString() },
    ],
    banners: [
      { id: 'b0', badge: '전기차 특집', title: '전기차,\n타이밍은 지금', subtitle: '아이오닉 5 · EV6 · 니로 EV 중고 장기렌트', link: '/search?fuel=전기', active: true, theme: 'navy', visual: 'ev' },
      { id: 'b1', badge: '다시타라서 가능한', title: '렌터카사 조건,\n한 화면에서 비교', subtitle: '보증금 · 심사 · 정비 포함까지 한눈에', link: '/search', active: true, theme: 'blue', visual: 'compare' },
      { id: 'b2', badge: '리본카 제공', title: '연말 특가\n월 2만 원 할인', subtitle: '특가 표시 차량 한정 · 12월 31일까지', link: '/search?tag=특가', active: true, theme: 'violet', visual: 'sale' },
      { id: 'b3', badge: '즉시출고', title: '오늘 신청하고\n내일 바로 타요', subtitle: '바로 출고 가능한 차량만 모았어요', link: '/search?tag=즉시출고', active: true, theme: 'teal', visual: 'fast' },
    ],
    notifications: [
      { id: 'nt1', userId: 'u-demo', title: '렌터카사 심사가 시작되었어요', body: `${vehicles[5].model} 신청 내용을 렌터카사가 심사하고 있습니다.`, link: '/contracts', read: false, createdAt: addDays(now, -1).toISOString() },
      { id: 'nt2', userId: 'u-demo', title: '정기점검 시기예요', body: `내 차량 ${vehicles[12].model}의 엔진오일 교환 시기가 다가왔습니다.`, link: '/contracts', read: true, createdAt: addDays(now, -5).toISOString() },
    ],
    staff: [
      { id: 'st-1', name: '관리자', role: '최고관리자' },
      { id: 'st-2', name: '한영업', role: '영업직원' },
      { id: 'st-3', name: '오상담', role: '영업직원' },
      { id: 'st-4', name: '윤운영', role: '운영관리자' },
    ],
    syncLogs: [
      { id: 'sl1', supplierId: 'sup-reborn', at: addDays(now, -0.1).toISOString(), source: '엑셀', created: 2, updated: 9, hidden: 1, duplicates: 0, errors: [] },
      { id: 'sl2', supplierId: 'sup-reborn', at: addDays(now, -0.35).toISOString(), source: '엑셀', created: 0, updated: 0, hidden: 0, duplicates: 0, errors: ['3행: 월 렌트료 없음 (예: "12개월_1만km_무보증" 열)'] },
      { id: 'sl3', supplierId: 'sup-bnk', at: addDays(now, -1).toISOString(), source: '엑셀', created: 3, updated: 8, hidden: 2, duplicates: 1, errors: ['12행: 모델명 "쏘렌토 MQ4 HEV"를 표준 모델에 매핑하지 못함'] },
    ],
    settlements,
    stats,
    favorites: { 'u-demo': [offers[3].id, offers[9].id, offers[16].id] },
  }
}
