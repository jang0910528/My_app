// 체험 모드 저장소: 브라우저 localStorage에 저장합니다.
// 실제 운영에서는 같은 함수들을 API 서버(supabase/schema.sql 구조)가 처리합니다.

import { useSyncExternalStore } from 'react'
import { buildSeed, DB_VERSION } from './seed'
import { calcQuote, defaultInputFor, eligible, policyOf } from './pricing'
import type {
  Application, ApplicationStatus, BodyType, DB, Fuel, Listing, Offer, PriceCell, QuoteInput, SearchFilter, StatEvent, StdField, Supplier, SyncLog, User, Vehicle,
} from './types'

const KEY = 'dasita-db'
const SESSION_KEY = 'dasita-session'
const COMPARE_KEY = 'dasita-compare'

let db: DB = load()
let session: string | null = localStorage.getItem(SESSION_KEY)
let compare: string[] = JSON.parse(localStorage.getItem(COMPARE_KEY) ?? '[]')
let version = 0
const listeners = new Set<() => void>()

function load(): DB {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as DB
      if (parsed.version === DB_VERSION) return parsed
    }
  } catch {
    /* 손상된 데이터는 새로 만듭니다 */
  }
  return buildSeed()
}

function commit() {
  localStorage.setItem(KEY, JSON.stringify(db))
  version++
  listeners.forEach((l) => l())
}

// 다른 탭(예: 관리자 사이트)에서 바뀐 내용을 바로 반영합니다
window.addEventListener('storage', (e) => {
  if (e.key === KEY || e.key === null) db = load()
  if (e.key === SESSION_KEY || e.key === null) session = localStorage.getItem(SESSION_KEY)
  if (e.key === COMPARE_KEY || e.key === null) compare = JSON.parse(localStorage.getItem(COMPARE_KEY) ?? '[]')
  version++
  listeners.forEach((l) => l())
})

export function subscribe(l: () => void) {
  listeners.add(l)
  return () => listeners.delete(l)
}

/** 화면이 저장소 변경을 따라가게 하는 훅 */
export function useStore<T>(select: (d: DB) => T): T {
  useSyncExternalStore(subscribe, () => version)
  return select(db)
}
export function useSession() {
  useSyncExternalStore(subscribe, () => version)
  return session ? db.users.find((u) => u.id === session) ?? null : null
}
export function useCompare() {
  useSyncExternalStore(subscribe, () => version)
  return compare
}

export function getDB() {
  return db
}

export function resetDemo() {
  db = buildSeed()
  session = null
  compare = []
  localStorage.removeItem(SESSION_KEY)
  localStorage.removeItem(COMPARE_KEY)
  commit()
}

const uid = (p: string) => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
const nowIso = () => new Date().toISOString()

export function track(kind: StatEvent['kind']) {
  db.stats.push({ kind, at: nowIso() })
  // 통계는 화면을 다시 그릴 필요가 없어 저장만 합니다
  localStorage.setItem(KEY, JSON.stringify(db))
}

// ───────────────────────── 매물 ─────────────────────────

const supplierOf = (o: Offer) => db.suppliers.find((s) => s.id === o.supplierId)!
const vehicleOf = (o: Offer) => db.vehicles.find((v) => v.id === o.vehicleId)!

function toListing(o: Offer): Listing {
  const supplier = supplierOf(o)
  const policy = policyOf(o, supplier)
  const baseQuote = calcQuote(o, supplier, db.promotions, defaultInputFor(o, policy))
  return { offer: o, vehicle: vehicleOf(o), supplier, policy, fromMonthly: baseQuote.monthly, baseQuote }
}

/** 고객에게 보이는 매물: 판매중·계약대기 + 공급업체 활성 */
export function listings(f: SearchFilter = {}): Listing[] {
  let list = db.offers
    .filter((o) => (o.status === 'available' || o.status === 'reserved') && supplierOf(o)?.active)
    .map(toListing)
  if (f.q) {
    const q = f.q.replace(/\s/g, '').toLowerCase()
    list = list.filter((l) => `${l.vehicle.maker}${l.vehicle.model}${l.vehicle.trim}`.replace(/\s/g, '').toLowerCase().includes(q))
  }
  if (f.maker) list = list.filter((l) => l.vehicle.maker === f.maker)
  if (f.body) list = list.filter((l) => l.vehicle.body === f.body)
  if (f.fuel) list = list.filter((l) => l.vehicle.fuel === f.fuel)
  if (f.yearMin) list = list.filter((l) => l.vehicle.year >= f.yearMin!)
  if (f.mileageMax) list = list.filter((l) => l.vehicle.mileage <= f.mileageMax!)
  if (f.monthlyMax) list = list.filter((l) => l.fromMonthly <= f.monthlyMax!)
  if (f.tag) list = list.filter((l) => l.offer.tags.includes(f.tag!))
  if (f.supplierId) list = list.filter((l) => l.supplier.id === f.supplierId)
  if (f.screening) list = list.filter((l) => l.policy.screening === f.screening)
  if (f.zeroDeposit) list = list.filter((l) => l.policy.deposit.options.includes(0))
  if (f.age) list = list.filter((l) => eligible(l.policy, f.age!).length === 0)
  if (f.buyout) list = list.filter((l) => l.policy.buyout !== 'none')
  if (f.maintenance) list = list.filter((l) => l.policy.maintenanceIncluded)
  const sorters: Record<NonNullable<SearchFilter['sort']>, (a: Listing, b: Listing) => number> = {
    recent: (a, b) => b.offer.createdAt.localeCompare(a.offer.createdAt),
    priceAsc: (a, b) => a.fromMonthly - b.fromMonthly,
    priceDesc: (a, b) => b.fromMonthly - a.fromMonthly,
    mileageAsc: (a, b) => a.vehicle.mileage - b.vehicle.mileage,
    yearDesc: (a, b) => b.vehicle.year - a.vehicle.year,
  }
  return list.sort(sorters[f.sort ?? 'recent'])
}

export function listing(offerId: string): Listing | undefined {
  const o = db.offers.find((x) => x.id === offerId)
  return o ? toListing(o) : undefined
}

export function quote(offerId: string, input: QuoteInput) {
  const o = db.offers.find((x) => x.id === offerId)!
  return calcQuote(o, supplierOf(o), db.promotions, input)
}

export function makers() {
  return [...new Set(db.vehicles.map((v) => v.maker))]
}

// ───────────────────────── 회원 ─────────────────────────

export function login(provider: User['provider'], name: string, phone: string) {
  let u = db.users.find((x) => x.phone === phone)
  if (!u) {
    u = { id: uid('u-'), name, phone, provider, createdAt: nowIso(), marketing: false }
    db.users.push(u)
    db.stats.push({ kind: 'signup', at: nowIso() })
  }
  session = u.id
  localStorage.setItem(SESSION_KEY, u.id)
  commit()
  return u
}

export function logout() {
  session = null
  localStorage.removeItem(SESSION_KEY)
  commit()
}

export function toggleFavorite(offerId: string) {
  if (!session) return false
  const list = db.favorites[session] ?? []
  db.favorites[session] = list.includes(offerId) ? list.filter((x) => x !== offerId) : [...list, offerId]
  commit()
  return true
}

export function toggleCompare(offerId: string) {
  if (compare.includes(offerId)) compare = compare.filter((x) => x !== offerId)
  else if (compare.length < 3) compare = [...compare, offerId]
  else return false
  localStorage.setItem(COMPARE_KEY, JSON.stringify(compare))
  version++
  listeners.forEach((l) => l())
  return true
}

function notify(userId: string, title: string, body: string, link?: string) {
  db.notifications.unshift({ id: uid('nt-'), userId, title, body, link, read: false, createdAt: nowIso() })
}

export function markNotificationsRead() {
  db.notifications.forEach((n) => {
    if (n.userId === session) n.read = true
  })
  commit()
}

// ───────────────────────── 상담·신청 ─────────────────────────

export function createConsultation(input: { name: string; phone: string; offerId?: string; message: string; channel: '전화' | '카카오톡' }) {
  db.consultations.unshift({ id: uid('c-'), userId: session ?? undefined, status: '접수', createdAt: nowIso(), ...input })
  db.stats.push({ kind: 'consult', at: nowIso() })
  commit()
}

/**
 * 고객 신청 접수. 다시타는 계약 권한이 없으므로 여기서는 "신청 접수"까지만 하고,
 * 고객 정보·서류는 동의를 받은 공급사에만 전달합니다. 심사·계약은 공급사가 합니다.
 */
export function createApplication(
  offerId: string,
  input: QuoteInput,
  info: { age: number; licenseYears: number; documents: string[] },
) {
  if (!session) throw new Error('로그인이 필요합니다')
  const o = db.offers.find((x) => x.id === offerId)!
  const sup = supplierOf(o)
  const problems = eligible(policyOf(o, sup), info.age, info.licenseYears)
  if (problems.length) throw new Error(problems.join('\n'))
  const q = quote(offerId, input)
  const at = nowIso()
  const a: Application = {
    id: uid('a'),
    userId: session,
    offerId,
    quote: q,
    status: '신청접수',
    identityVerified: true,
    eligibility: { age: info.age, licenseYears: info.licenseYears },
    consent: { supplierName: sup.name, at },
    documents: info.documents.map((name) => ({ name, uploadedAt: at })),
    history: [{ status: '신청접수', at, note: `${sup.name} 정보 제공 동의` }],
    createdAt: at,
  }
  db.applications.unshift(a)
  db.stats.push({ kind: 'apply', at })
  notify(a.userId, '신청이 접수되었어요', `${vehicleOf(o).model} 신청을 확인한 뒤 ${sup.name}에 전달해 드릴게요.`, `/contracts/${a.id}`)
  commit()
  return a
}

export function cancelApplication(appId: string) {
  const a = db.applications.find((x) => x.id === appId)!
  pushStatus(a, '취소', '고객 취소')
  commit()
}

function pushStatus(a: Application, status: ApplicationStatus, note?: string) {
  a.status = status
  a.history.push({ status, at: nowIso(), note })
}

const STATUS_MESSAGE: Partial<Record<ApplicationStatus, (sup: Supplier) => string>> = {
  공급사전달: (s) => `신청 내용을 ${s.name}에 전달했어요. 심사는 ${s.name}가 진행합니다.`,
  공급사심사: (s) => `${s.name}가 심사하고 있어요. ${s.policy.screeningNote}`,
  승인: (s) => `${s.name} 심사가 승인되었어요. 계약은 ${s.name}와 직접 진행합니다.`,
  부결: (s) => `아쉽게도 ${s.name} 심사가 승인되지 않았어요. 다른 렌터카사 매물을 안내해 드릴게요.`,
  공급사계약: (s) => `${s.name} 계약 절차가 시작되었어요. ${s.policy.contractMethod}.`,
  계약완료: (s) => `${s.name}와 계약이 체결되었어요. 출고 일정을 안내해 드릴게요.`,
  출고준비: (s) => `${s.name}가 차량 출고를 준비하고 있어요.`,
  배송중: () => '차량이 출발했어요.',
  출고완료: () => '차량 인도가 완료되었어요. 내 차량에 등록되었습니다.',
}

/**
 * 관리자: 공급사에서 받은 진행 상태를 반영합니다.
 * (운영에서는 공급사 API·웹훅 또는 담당자가 공급사 회신을 보고 입력)
 */
export function adminSetStatus(appId: string, status: ApplicationStatus, note?: string, extra?: { supplierRef?: string; contractNo?: string }) {
  const a = db.applications.find((x) => x.id === appId)!
  const o = db.offers.find((x) => x.id === a.offerId)!
  const sup = supplierOf(o)
  pushStatus(a, status, note)
  if (extra?.supplierRef) a.supplierRef = extra.supplierRef
  if (status === '승인') o.status = 'reserved'
  if (status === '부결' || status === '취소') {
    const holding = db.applications.some((x) => x.offerId === o.id && x.id !== a.id && ['승인', '공급사계약', '계약완료'].includes(x.status))
    if (o.status === 'reserved' && !holding) o.status = 'available'
  }
  if (status === '계약완료') {
    a.contractNo = extra?.contractNo || a.contractNo || `${sup.name}-${a.id.slice(-5).toUpperCase()}`
    o.status = 'sold' // 계약된 차량은 자동 비노출
    const markupTotal = a.quote.markup * a.quote.term
    db.settlements.unshift({
      id: uid('set-'), applicationId: a.id, supplierId: sup.id, commission: a.quote.commission, markupTotal, term: a.quote.term,
      total: a.quote.commission + markupTotal, status: '청구대기',
    })
    db.stats.push({ kind: 'contract', at: nowIso() })
  }
  if (status === '출고완료') a.contractStartsAt = nowIso().slice(0, 10)
  const msg = STATUS_MESSAGE[status]
  if (msg) notify(a.userId, `진행 상황: ${status}`, msg(sup), `/contracts/${a.id}`)
  commit()
}

export function adminAssign(appId: string, staffId: string) {
  const a = db.applications.find((x) => x.id === appId)!
  a.staffId = staffId || undefined
  commit()
}

export function adminMemo(appId: string, memo: string) {
  db.applications.find((x) => x.id === appId)!.memo = memo
  commit()
}

export function adminUpdateConsultation(id: string, patch: Partial<DB['consultations'][number]>) {
  Object.assign(db.consultations.find((c) => c.id === id)!, patch)
  commit()
}

/** 중개 수수료: 공급사에 청구 → 입금 확인 */
export function billSettlement(id: string) {
  const s = db.settlements.find((x) => x.id === id)!
  s.status = '청구완료'
  s.billedAt = nowIso().slice(0, 10)
  commit()
}
export function markSettlementPaid(id: string) {
  const s = db.settlements.find((x) => x.id === id)!
  s.status = '입금완료'
  s.paidAt = nowIso().slice(0, 10)
  commit()
}

// ───────────────────────── 문의·콘텐츠 ─────────────────────────

export function createInquiry(title: string, body: string) {
  if (!session) return
  db.inquiries.unshift({ id: uid('i-'), userId: session, title, body, createdAt: nowIso() })
  commit()
}
export function answerInquiry(id: string, answer: string) {
  const i = db.inquiries.find((x) => x.id === id)!
  i.answer = answer
  notify(i.userId, '문의에 답변이 등록되었어요', i.title, '/my/inquiries')
  commit()
}

export function sendPush(title: string, body: string, target: 'all' | 'marketing') {
  const users = db.users.filter((u) => target === 'all' || u.marketing)
  users.forEach((u) => notify(u.id, title, body))
  commit()
  return users.length
}

export function saveNotice(n: { id?: string; title: string; body: string }) {
  if (n.id) Object.assign(db.notices.find((x) => x.id === n.id)!, n)
  else db.notices.unshift({ id: uid('n-'), title: n.title, body: n.body, createdAt: nowIso() })
  commit()
}
export function deleteNotice(id: string) {
  db.notices = db.notices.filter((n) => n.id !== id)
  commit()
}
export function saveBanner(b: DB['banners'][number]) {
  const i = db.banners.findIndex((x) => x.id === b.id)
  if (i >= 0) db.banners[i] = b
  else db.banners.push({ ...b, id: uid('b-') })
  commit()
}
export function deleteBanner(id: string) {
  db.banners = db.banners.filter((b) => b.id !== id)
  commit()
}

// ───────────────────────── 차량·공급업체·가격 관리 ─────────────────────────

export function saveVehicleOffer(v: Vehicle, o: Offer) {
  const vi = db.vehicles.findIndex((x) => x.id === v.id)
  if (vi >= 0) db.vehicles[vi] = v
  else db.vehicles.push(v)
  o.updatedAt = nowIso()
  const oi = db.offers.findIndex((x) => x.id === o.id)
  if (oi >= 0) db.offers[oi] = o
  else db.offers.unshift(o)
  commit()
}

export function newIds() {
  return { vehicleId: uid('v-'), offerId: uid('o-') }
}

export function setOfferStatus(offerId: string, status: Offer['status']) {
  const o = db.offers.find((x) => x.id === offerId)!
  o.status = status
  o.updatedAt = nowIso()
  commit()
}

export function deleteOffer(offerId: string) {
  const o = db.offers.find((x) => x.id === offerId)
  if (!o) return
  db.offers = db.offers.filter((x) => x.id !== offerId)
  if (!db.offers.some((x) => x.vehicleId === o.vehicleId)) db.vehicles = db.vehicles.filter((v) => v.id !== o.vehicleId)
  commit()
}

export function saveSupplier(s: Supplier) {
  const i = db.suppliers.findIndex((x) => x.id === s.id)
  if (i >= 0) db.suppliers[i] = s
  else db.suppliers.push({ ...s, id: uid('sup-') })
  commit()
}

export function savePromotion(p: DB['promotions'][number]) {
  const i = db.promotions.findIndex((x) => x.id === p.id)
  if (i >= 0) db.promotions[i] = p
  else db.promotions.unshift({ ...p, id: uid('promo-') })
  commit()
}
export function deletePromotion(id: string) {
  db.promotions = db.promotions.filter((p) => p.id !== id)
  commit()
}

// ───────────────────────── 엑셀·API 일괄 등록 ─────────────────────────
//
// 공급사마다 엑셀 양식(열 이름·금액 단위·가격표 모양)이 다릅니다.
// 공급사별로 저장한 "열 매칭"으로 업체 파일을 그대로 받아 다시타 표준 형식으로 바꿉니다.

/** 업체 파일의 한 행 (머리글 → 값) */
export type ImportRow = Record<string, string | undefined>

const UNIT: Record<Supplier['amountUnit'], number> = { 원: 1, 천원: 1000, 만원: 10000 }
const COLOR_HEX: Record<string, string> = { 흰색: '#f1f5f9', 검정: '#1f2937', 회색: '#6b7280', 은색: '#cbd5e1', 파랑: '#1d4ed8', 빨강: '#b91c1c', 남색: '#1e3a5f' }
const BODIES: BodyType[] = ['경차', '세단', 'SUV', 'RV', '수입']
const FUELS: Fuel[] = ['가솔린', '디젤', '하이브리드', '전기', 'LPG']
const KNOWN_MAKERS = ['현대', '기아', '제네시스', 'KG모빌리티', '르노코리아', '쉐보레', 'BMW', '벤츠', '아우디', '볼보', '테슬라']

/** 렌트료 열 머리글: {term}=개월, {km}=km, {k}=천km, {man}=만km */
export function priceHeader(s: Pick<Supplier, 'priceColumnPattern'>, term: number, km: number) {
  return s.priceColumnPattern
    .replace('{term}', String(term))
    .replace('{km}', String(km))
    .replace('{k}', String(km / 1000))
    .replace('{man}', String(km / 10000))
}

/** 이 공급사 양식의 머리글 (빈 양식 내려받기·자료 검증용) */
export function templateHeaders(s: Supplier) {
  const base = STD_FIELDS_ORDER.map((f) => s.columnMap[f]).filter((h): h is string => !!h)
  const prices = s.policy.terms.flatMap((t) => s.policy.mileages.map((k) => priceHeader(s, t, k)))
  return [...base, ...prices]
}
const STD_FIELDS_ORDER: StdField[] = [
  '공급사매물번호', '차대번호', '차량번호', '제조사', '모델', '트림', '차종', '최초등록', '주행거리', '연료', '색상', '옵션', '차량가격', '인수금', '출고가능일', '상태', '원본링크',
]

/** 업체마다 다른 모델명을 표준 모델명으로 맞춥니다 */
export function normalizeModel(raw: string) {
  return raw
    .replace(/^(더\s*뉴|디\s*올\s*뉴|올\s*뉴|신형)\s*/g, '')
    .replace(/\b(CN7|DN8|GN7|NX4|NQ5|MQ4|MX5|KA4|DL3|GL3|JK1|NE1|CV)\b/gi, '')
    .replace(/\(.*?\)/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

const num = (s?: string) => Number((s ?? '').replace(/[^0-9.]/g, '')) || 0

export interface ImportResult {
  log: SyncLog
  preview: { row: number; action: '신규' | '수정' | '중복' | '숨김' | '오류'; label: string; note?: string }[]
  /** 매칭된 머리글 중 파일에 없는 것 / 파일에 있지만 쓰지 않는 열 */
  columns: { missing: string[]; unused: string[] }
}

/**
 * 열 매칭 → 단위 환산 → 표준화 → 중복 식별(차대번호 > 차량번호, 다른 공급사 포함) → 변경 비교 → 판매완료 비노출.
 * fullSync가 켜져 있으면 이번 자료에 없는 해당 업체 매물을 판매완료로 숨깁니다.
 */
export function importRows(supplierId: string, rows: ImportRow[], opts: { source: SyncLog['source']; fullSync: boolean; dryRun?: boolean }): ImportResult {
  const work: DB = opts.dryRun ? structuredClone(db) : db
  const sup = work.suppliers.find((s) => s.id === supplierId)!
  const unit = UNIT[sup.amountUnit]
  const get = (r: ImportRow, f: StdField) => (r[sup.columnMap[f] ?? f] ?? '').trim()
  const preview: ImportResult['preview'] = []
  const log: SyncLog = { id: uid('sl-'), supplierId, at: nowIso(), source: opts.source, created: 0, updated: 0, hidden: 0, duplicates: 0, errors: [] }
  const seen = new Set<string>()
  const knownMakers = new Set([...work.vehicles.map((v) => v.maker), ...KNOWN_MAKERS])

  const expected = templateHeaders(sup)
  const present = new Set(rows.flatMap((r) => Object.keys(r)))
  const columns = { missing: expected.filter((h) => !present.has(h)), unused: [...present].filter((h) => !expected.includes(h)) }

  rows.forEach((r, idx) => {
    const line = idx + 2 // 머리글 다음 줄부터
    const maker = get(r, '제조사')
    const model = normalizeModel(get(r, '모델'))
    const plate = get(r, '차량번호')
    const vin = get(r, '차대번호') || undefined
    const label = `${maker} ${model} ${plate}`.trim()
    const errs: string[] = []
    if (!maker || !model) errs.push('제조사·모델 없음')
    else if (!knownMakers.has(maker)) errs.push(`제조사 "${maker}"를 표준 제조사에 매핑하지 못함`)
    if (!plate && !vin) errs.push('차량번호·차대번호 없음')
    const prices: PriceCell[] = []
    for (const term of sup.policy.terms)
      for (const km of sup.policy.mileages) {
        const v = num(r[priceHeader(sup, term, km)]) * unit
        if (v) prices.push({ term, mileage: km, supplyRent: v })
      }
    if (!prices.length) errs.push(`월 렌트료 없음 (예: "${priceHeader(sup, sup.policy.terms[0], sup.policy.mileages[0])}" 열)`)
    if (errs.length) {
      log.errors.push(`${line}행: ${errs.join(', ')}`)
      preview.push({ row: line, action: '오류', label: label || '(빈 행)', note: errs.join(', ') })
      return
    }

    const key = vin ?? plate
    if (seen.has(key)) {
      log.duplicates++
      preview.push({ row: line, action: '중복', label, note: '같은 파일 안에서 중복' })
      return
    }
    seen.add(key)

    const existingVehicle = work.vehicles.find((v) => (vin && v.vin === vin) || (plate && v.plate === plate))
    const existingOffer = existingVehicle && work.offers.find((o) => o.vehicleId === existingVehicle.id)
    // 다른 공급사가 이미 올린 같은 차량 → 중복으로 보고 건너뜀
    if (existingOffer && existingOffer.supplierId !== supplierId) {
      log.duplicates++
      preview.push({ row: line, action: '중복', label, note: `다른 공급사(${work.suppliers.find((s) => s.id === existingOffer.supplierId)?.name}) 매물과 같은 차량` })
      return
    }

    const statusText = get(r, '상태')
    const sold = /완료|계약|판매중지/.test(statusText) && !statusText.includes('가능')
    const firstReg = get(r, '최초등록').replace(/[./]/g, '-').slice(0, 7) || `${new Date().getFullYear() - 2}-01`
    const color = get(r, '색상') || '흰색'
    const bodyRaw = get(r, '차종')
    const fuelRaw = get(r, '연료').replace('휘발유', '가솔린').replace('경유', '디젤')
    const vehicle: Vehicle = {
      id: existingVehicle?.id ?? uid('v-'),
      vin,
      plate,
      maker,
      model,
      trim: get(r, '트림'),
      body: (BODIES.includes(bodyRaw as BodyType) ? bodyRaw : '세단') as BodyType,
      firstRegistered: firstReg,
      year: Number(firstReg.slice(0, 4)),
      mileage: num(get(r, '주행거리')),
      fuel: (FUELS.includes(fuelRaw as Fuel) ? fuelRaw : '가솔린') as Fuel,
      color,
      colorHex: COLOR_HEX[color] ?? '#94a3b8',
      options: get(r, '옵션').split(/[;,/]/).map((s) => s.trim()).filter(Boolean),
      photoCount: existingVehicle?.photoCount ?? 6,
      history: existingVehicle?.history ?? [],
    }
    const offer: Offer = {
      tags: [],
      createdAt: nowIso(),
      ...(existingOffer ?? {}),
      id: existingOffer?.id ?? uid('o-'),
      vehicleId: vehicle.id,
      supplierId,
      supplierRef: get(r, '공급사매물번호') || existingOffer?.supplierRef || '',
      sourceUrl: get(r, '원본링크') || existingOffer?.sourceUrl,
      supplyPrice: num(get(r, '차량가격')) * unit || existingOffer?.supplyPrice || 0,
      prices,
      buyoutPrice: num(get(r, '인수금')) * unit || undefined,
      availableFrom: get(r, '출고가능일') || nowIso().slice(0, 10),
      status: sold ? 'sold' : existingOffer?.status === 'reserved' ? 'reserved' : 'available',
      updatedAt: nowIso(),
    }

    if (existingOffer) {
      const changed = JSON.stringify(existingOffer.prices) !== JSON.stringify(offer.prices) || existingOffer.status !== offer.status || existingVehicle!.mileage !== vehicle.mileage
      Object.assign(existingVehicle!, vehicle)
      Object.assign(existingOffer, offer)
      if (sold) {
        log.hidden++
        preview.push({ row: line, action: '숨김', label, note: '판매완료로 비노출' })
      } else if (changed) {
        log.updated++
        preview.push({ row: line, action: '수정', label, note: '가격·상태·주행거리 변경' })
      } else preview.push({ row: line, action: '수정', label, note: '변경 없음' })
    } else {
      work.vehicles.push(vehicle)
      work.offers.unshift(offer)
      if (sold) {
        log.hidden++
        preview.push({ row: line, action: '숨김', label, note: '판매완료 상태로 등록' })
      } else {
        log.created++
        preview.push({ row: line, action: '신규', label })
      }
    }
  })

  if (opts.fullSync) {
    work.offers
      .filter((o) => o.supplierId === supplierId && o.status === 'available')
      .forEach((o) => {
        const v = work.vehicles.find((x) => x.id === o.vehicleId)!
        if (!seen.has(v.vin ?? v.plate) && !seen.has(v.plate)) {
          o.status = 'sold'
          log.hidden++
          preview.push({ row: 0, action: '숨김', label: `${v.maker} ${v.model} ${v.plate}`, note: '이번 자료에 없음 → 판매완료로 비노출' })
        }
      })
  }

  if (!opts.dryRun) {
    sup.lastSyncAt = log.at
    db.syncLogs.unshift(log)
    commit()
  }
  return { log, preview, columns }
}

/** 공급사 양식 그대로 행 만들기 (체험용 샘플·API 시뮬레이션에 사용) */
export function rowsInSupplierFormat(s: Supplier, list: { v: Vehicle; o: Offer; sold?: boolean; priceFactor?: number; mileageAdd?: number }[]): ImportRow[] {
  const unit = UNIT[s.amountUnit]
  return list.map(({ v, o, sold, priceFactor = 1, mileageAdd = 0 }) => {
    const std: Partial<Record<StdField, string>> = {
      공급사매물번호: o.supplierRef, 차대번호: v.vin, 차량번호: v.plate, 제조사: v.maker, 모델: v.model, 트림: v.trim, 차종: v.body,
      최초등록: v.firstRegistered, 주행거리: String(v.mileage + mileageAdd), 연료: v.fuel, 색상: v.color, 옵션: v.options.join(';'),
      차량가격: String(Math.round(o.supplyPrice / unit)), 인수금: o.buyoutPrice ? String(Math.round(o.buyoutPrice / unit)) : '',
      출고가능일: o.availableFrom, 상태: sold ? '판매완료' : '판매중', 원본링크: o.sourceUrl ?? '',
    }
    const row: ImportRow = {}
    for (const f of STD_FIELDS_ORDER) if (s.columnMap[f]) row[s.columnMap[f]!] = std[f] ?? ''
    for (const p of o.prices) {
      if (!s.policy.terms.includes(p.term) || !s.policy.mileages.includes(p.mileage)) continue
      const step = s.policy.roundUnit
      row[priceHeader(s, p.term, p.mileage)] = String(Math.round((Math.round((p.supplyRent * priceFactor) / step) * step) / unit))
    }
    return row
  })
}

/** 체험용: API 연동 공급사의 자동 수집 1회 실행 (가격 변동·판매완료·신규 차량) */
export function simulateApiSync(supplierId: string) {
  const s = db.suppliers.find((x) => x.id === supplierId)!
  const own = db.offers.filter((o) => o.supplierId === supplierId && o.status !== 'sold')
  const rows = rowsInSupplierFormat(
    s,
    own.map((o, i) => ({ o, v: vehicleOf(o), sold: i === own.length - 1, priceFactor: i % 4 === 0 ? 0.97 : 1, mileageAdd: (i % 3) * 300 })),
  )
  const ts = Date.now()
  const newV: Vehicle = {
    id: 'tmp', vin: `KNANEW${ts}`, plate: `${100 + Math.floor(Math.random() * 199)}허 ${1000 + Math.floor(Math.random() * 8999)}`, maker: '기아', model: '더 뉴 셀토스', trim: '시그니처',
    body: 'SUV', firstRegistered: `${new Date().getFullYear() - 2}-04`, year: new Date().getFullYear() - 2, mileage: 28400, fuel: '가솔린', color: '회색', colorHex: '', options: ['내비게이션', '후방카메라', '열선시트'], photoCount: 6, history: [],
  }
  const base = 452000
  const factor: Record<number, number> = { 12: 1.24, 24: 1.09, 36: 1, 48: 0.95, 60: 0.91, 10000: 0.96, 15000: 0.98, 20000: 1, 30000: 1.06, 40000: 1.12 }
  const newO: Offer = {
    id: 'tmp', vehicleId: 'tmp', supplierId, supplierRef: `API-${ts.toString().slice(-5)}`, supplyPrice: 19800000, buyoutPrice: 12500000, availableFrom: nowIso().slice(0, 10),
    prices: s.policy.terms.flatMap((t) => s.policy.mileages.map((k) => ({ term: t, mileage: k, supplyRent: Math.round((base * factor[t] * factor[k]) / 1000) * 1000 }))),
    status: 'available', tags: [], createdAt: nowIso(), updatedAt: nowIso(),
  }
  rows.push(...rowsInSupplierFormat(s, [{ v: newV, o: newO }]))
  return importRows(supplierId, rows, { source: 'API', fullSync: true })
}

// ───────────────────────── 통계 ─────────────────────────

export function statsSummary(days = 30) {
  const since = new Date(Date.now() - days * 864e5).toISOString()
  const ev = db.stats.filter((s) => s.at >= since)
  const count = (k: StatEvent['kind']) => ev.filter((e) => e.kind === k).length
  const daily: { date: string; view: number; quote: number; consult: number }[] = []
  for (let d = days - 1; d >= 0; d--) {
    const date = new Date(Date.now() - d * 864e5).toISOString().slice(0, 10)
    const day = ev.filter((e) => e.at.startsWith(date))
    daily.push({ date, view: day.filter((e) => e.kind === 'view').length, quote: day.filter((e) => e.kind === 'quote').length, consult: day.filter((e) => e.kind === 'consult').length })
  }
  // 가입 수는 실제 회원 데이터에서 셉니다
  const signup = db.users.filter((u) => u.createdAt >= since).length
  return { view: count('view'), quote: count('quote'), signup, consult: count('consult'), apply: count('apply'), contract: count('contract'), daily }
}
