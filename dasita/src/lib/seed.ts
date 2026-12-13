// 체험 모드용 샘플 데이터
// 공급업체 이름은 모두 가상입니다. 실제 제휴 업체가 정해지면 관리자에서 등록합니다.

import type { Application, ApplicationStatus, BodyType, DB, Fuel, HistoryItem, Offer, PriceCell, StatEvent, Vehicle } from './types'
import { calcQuote, defaultInputFor } from './pricing'

export const DB_VERSION = 4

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
    { id: 'sup-hanbit', name: '한빛렌터카', tier: 'api', marginType: 'rate', marginValue: 4, commissionType: 'fixed', commissionValue: 300000, photoRightsConfirmed: true, contractUntil: '2027-12-31', active: true, contactName: '김영업', contactPhone: '02-000-1111', lastSyncAt: addDays(now, -0.1).toISOString() },
    { id: 'sup-nuri', name: '누리모빌리티', tier: 'excel', marginType: 'fixed', marginValue: 20000, commissionType: 'rate', commissionValue: 2, photoRightsConfirmed: true, contractUntil: '2027-06-30', active: true, contactName: '이담당', contactPhone: '031-000-2222', lastSyncAt: addDays(now, -1).toISOString() },
    { id: 'sup-daon', name: '다온오토렌탈', tier: 'manual', marginType: 'rate', marginValue: 5, commissionType: 'fixed', commissionValue: 200000, photoRightsConfirmed: false, contractUntil: '2027-03-31', active: true, contactName: '박과장', contactPhone: '051-000-3333' },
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
    const supplier = suppliers[i % 3]
    const termFactor: Record<number, number> = { 12: 1.24, 24: 1.09, 36: 1, 48: 0.95 }
    const mileageFactor: Record<number, number> = { 10000: 0.96, 20000: 1, 30000: 1.06, 40000: 1.12 }
    const terms = age >= 4 ? [12, 24, 36] : [12, 24, 36, 48]
    const base = supplyPrice * (0.0195 + r() * 0.004) + 60000 // 보험·정비·세금 포함
    const prices: PriceCell[] = []
    for (const t of terms) for (const km of [10000, 20000, 30000, 40000]) {
      prices.push({ term: t, mileage: km, supplyRent: Math.round((base * termFactor[t] * mileageFactor[km]) / 100) * 100 })
    }
    const tags: Offer['tags'] = []
    if (r() < 0.22) tags.push('특가')
    if (r() < 0.35) tags.push('즉시출고')
    if (r() < 0.2) tags.push('추천')
    const created = addDays(now, -Math.floor(r() * 40))
    offers.push({
      id: `o${String(i + 1).padStart(3, '0')}`,
      vehicleId: vid,
      supplierId: supplier.id,
      supplierRef: `${supplier.id.slice(4, 7).toUpperCase()}-${10000 + i * 37}`,
      supplyPrice,
      vatIncluded: true,
      prices,
      depositRates: [0, 10, 20, 30],
      prepayRates: [0, 10, 20, 30],
      excessPerKm: m.body === '수입' ? 250 : 150,
      insurance: '대인 무한, 대물 2억, 자기신체 1.5억, 자차 포함(면책금 30만 원), 만 26세 이상',
      maintenance: r() < 0.5 ? '엔진오일·소모품 정기 교환, 순회 정비 연 2회' : '정비 미포함 (고객 직접 정비)',
      maintenanceIncluded: false,
      penaltyRate: supplier.id === 'sup-nuri' ? 25 : 30,
      buyoutAvailable: r() < 0.75,
      buyoutPrice: Math.round((supplyPrice * 0.62) / 100000) * 100000,
      deliveryFee: r() < 0.5 ? 0 : 150000,
      availableFrom: day(addDays(now, tags.includes('즉시출고') ? 1 : 5 + Math.floor(r() * 10))),
      status: i === 7 ? 'reserved' : 'available',
      tags,
      createdAt: created.toISOString(),
      updatedAt: created.toISOString(),
    })
    offers.at(-1)!.maintenanceIncluded = offers.at(-1)!.maintenance.startsWith('엔진')
  }

  const users: DB['users'] = [
    { id: 'u-demo', name: '김다시', phone: '010-1234-5678', provider: '카카오', createdAt: addDays(now, -20).toISOString(), marketing: true },
    { id: 'u-2', name: '이렌트', phone: '010-2222-3333', provider: '네이버', createdAt: addDays(now, -15).toISOString(), marketing: false },
    { id: 'u-3', name: '박중고', phone: '010-4444-5555', provider: '휴대폰', createdAt: addDays(now, -6).toISOString(), marketing: true },
    { id: 'u-4', name: '최장기', phone: '010-6666-7777', provider: 'Apple', createdAt: addDays(now, -3).toISOString(), marketing: false },
  ]

  const base: Pick<DB, 'defaultMargin' | 'promotions'> = {
    defaultMargin: { type: 'rate', value: 5 },
    promotions: [
      { id: 'promo-1', title: '연말 특가 월 2만 원 할인', discount: 20000, offerIds: offers.filter((o) => o.tags.includes('특가')).map((o) => o.id), startsAt: day(addDays(now, -10)), endsAt: day(addDays(now, 30)), active: true },
    ],
  }

  const mkApp = (id: string, userId: string, offerIdx: number, status: ApplicationStatus, daysAgo: number, staffId?: string): Application => {
    const o = offers[offerIdx]
    const sup = suppliers.find((s) => s.id === o.supplierId)!
    const q = calcQuote(o, sup, base, defaultInputFor(o), now)
    const order: ApplicationStatus[] = ['신청', '서류대기', '심사중', '승인', '계약완료', '출고준비', '배송중', '출고완료']
    const upto = status === '부결' ? 3 : order.indexOf(status) + 1
    const history = order.slice(0, Math.max(1, upto)).map((s, k) => ({ status: s, at: addDays(now, -daysAgo + k).toISOString() }))
    if (status === '부결') history.push({ status: '부결', at: addDays(now, -daysAgo + 3).toISOString(), note: '신용 심사 기준 미달' } as never)
    return {
      id, userId, offerId: o.id, quote: q, status,
      identityVerified: true,
      documents: upto >= 3 ? [{ name: '운전면허증.jpg', uploadedAt: history[1]?.at ?? history[0].at }, { name: '재직증명서.pdf', uploadedAt: history[1]?.at ?? history[0].at }] : [],
      staffId,
      contractNo: order.indexOf(status) >= 4 ? `DST-${id.toUpperCase()}` : undefined,
      contractStartsAt: order.indexOf(status) >= 7 ? day(addDays(now, -daysAgo + 7)) : undefined,
      history,
      createdAt: history[0].at,
    }
  }

  const applications = [
    mkApp('a1001', 'u-demo', 4, '심사중', 3, 'st-2'),
    mkApp('a1002', 'u-demo', 12, '출고완료', 40, 'st-2'),
    mkApp('a1003', 'u-2', 9, '승인', 5, 'st-3'),
    mkApp('a1004', 'u-3', 2, '신청', 1),
    mkApp('a1005', 'u-4', 15, '부결', 6, 'st-3'),
    mkApp('a1006', 'u-2', 20, '배송중', 12, 'st-2'),
  ]

  const settlements: DB['settlements'] = applications
    .filter((a) => ['계약완료', '출고준비', '배송중', '출고완료'].includes(a.status))
    .map((a, k) => {
      const o = offers.find((x) => x.id === a.offerId)!
      const sup = suppliers.find((s) => s.id === o.supplierId)!
      const monthlyMargin = a.quote.monthly - a.quote.supplyRent
      const commission = Math.round(sup.commissionType === 'rate' ? (a.quote.supplyRent * a.quote.term * sup.commissionValue) / 100 : sup.commissionValue)
      return { id: `set-${k + 1}`, applicationId: a.id, supplierId: sup.id, monthlyMargin, term: a.quote.term, commission, total: monthlyMargin * a.quote.term + commission, status: a.status === '출고완료' ? '정산완료' : '정산대기', settledAt: a.status === '출고완료' ? day(addDays(now, -20)) : undefined }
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
    promotions: base.promotions,
    users,
    applications,
    consultations: [
      { id: 'c1', userId: 'u-3', name: '박중고', phone: '010-4444-5555', offerId: offers[2].id, message: '보증금 없이 가능한지 궁금합니다.', channel: '전화', status: '접수', createdAt: addDays(now, -0.3).toISOString() },
      { id: 'c2', name: '정상담', phone: '010-8888-9999', offerId: offers[10].id, message: '개인사업자도 비용처리 되나요?', channel: '카카오톡', status: '상담중', staffId: 'st-3', createdAt: addDays(now, -1).toISOString() },
      { id: 'c3', userId: 'u-2', name: '이렌트', phone: '010-2222-3333', message: '48개월 계약 가능한 SUV 추천 부탁드립니다.', channel: '전화', status: '완료', staffId: 'st-2', createdAt: addDays(now, -4).toISOString() },
    ],
    inquiries: [
      { id: 'i1', userId: 'u-demo', title: '심사 기간이 얼마나 걸리나요?', body: '서류 제출했는데 결과는 언제 나오나요?', answer: '영업일 기준 1~2일 안에 결과를 알려드립니다.', createdAt: addDays(now, -2).toISOString() },
    ],
    notices: [
      { id: 'n1', title: '다시타 앱 오픈 안내', body: '중고차 장기렌트 매물을 앱에서 바로 비교하고 신청하세요.', createdAt: addDays(now, -7).toISOString() },
      { id: 'n2', title: '연말 특가 프로모션', body: '특가 표시 차량은 월 렌트료에서 2만 원을 할인해 드립니다.', createdAt: addDays(now, -10).toISOString() },
    ],
    banners: [
      { id: 'b1', title: '보증금 0원부터', subtitle: '조건 바꿔가며 월 렌트료를 바로 확인하세요', link: '/search', active: true },
      { id: 'b2', title: '연말 특가 월 2만 원 할인', subtitle: '특가 차량 한정, 이달 말까지', link: '/search?tag=특가', active: true },
      { id: 'b3', title: '내일 바로 출고', subtitle: '즉시출고 차량만 모아보기', link: '/search?tag=즉시출고', active: true },
    ],
    notifications: [
      { id: 'nt1', userId: 'u-demo', title: '심사가 시작되었어요', body: `${vehicles[4].model} 계약 신청 서류를 확인하고 있습니다.`, link: '/contracts', read: false, createdAt: addDays(now, -1).toISOString() },
      { id: 'nt2', userId: 'u-demo', title: '정기점검 시기예요', body: `내 차량 ${vehicles[12].model}의 엔진오일 교환 시기가 다가왔습니다.`, link: '/contracts', read: true, createdAt: addDays(now, -5).toISOString() },
    ],
    staff: [
      { id: 'st-1', name: '관리자', role: '최고관리자' },
      { id: 'st-2', name: '한영업', role: '영업직원' },
      { id: 'st-3', name: '오상담', role: '영업직원' },
      { id: 'st-4', name: '윤운영', role: '운영관리자' },
    ],
    syncLogs: [
      { id: 'sl1', supplierId: 'sup-hanbit', at: addDays(now, -0.1).toISOString(), source: 'API', created: 2, updated: 9, hidden: 1, duplicates: 0, errors: [] },
      { id: 'sl2', supplierId: 'sup-hanbit', at: addDays(now, -0.35).toISOString(), source: 'API', created: 0, updated: 0, hidden: 0, duplicates: 0, errors: ['응답 시간 초과 (30초) — 다음 주기에 다시 시도'] },
      { id: 'sl3', supplierId: 'sup-nuri', at: addDays(now, -1).toISOString(), source: '엑셀', created: 3, updated: 8, hidden: 2, duplicates: 1, errors: ['12행: 모델명 "쏘렌토 MQ4 HEV"를 표준 모델에 매핑하지 못함'] },
    ],
    settlements,
    stats,
    favorites: { 'u-demo': [offers[3].id, offers[9].id, offers[16].id] },
    defaultMargin: base.defaultMargin,
  }
}
