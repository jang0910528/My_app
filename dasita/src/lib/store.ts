// 체험 모드 저장소: 브라우저 localStorage에 저장합니다.
// 실제 운영에서는 같은 함수들을 API 서버(supabase/schema.sql 구조)가 처리합니다.

import { useSyncExternalStore } from 'react'
import { buildSeed, DB_VERSION } from './seed'
import { calcQuote, defaultInputFor } from './pricing'
import type {
  Application, ApplicationStatus, BodyType, DB, Fuel, Listing, Offer, PriceCell, QuoteInput, SearchFilter, StatEvent, Supplier, SyncLog, User, Vehicle,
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
  const baseQuote = calcQuote(o, supplier, db, defaultInputFor(o))
  return { offer: o, vehicle: vehicleOf(o), supplier, fromMonthly: baseQuote.monthly, baseQuote }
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
  return calcQuote(o, supplierOf(o), db, input)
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

export function createApplication(offerId: string, input: QuoteInput) {
  if (!session) throw new Error('로그인이 필요합니다')
  const q = quote(offerId, input)
  const a: Application = {
    id: uid('a'),
    userId: session,
    offerId,
    quote: q,
    status: '신청',
    identityVerified: false,
    documents: [],
    history: [{ status: '신청', at: nowIso() }],
    createdAt: nowIso(),
  }
  db.applications.unshift(a)
  db.stats.push({ kind: 'apply', at: nowIso() })
  commit()
  return a
}

export function verifyIdentity(appId: string) {
  const a = db.applications.find((x) => x.id === appId)!
  a.identityVerified = true
  pushStatus(a, '서류대기', '본인인증 완료')
  commit()
}

export function submitDocuments(appId: string, names: string[]) {
  const a = db.applications.find((x) => x.id === appId)!
  a.documents.push(...names.map((name) => ({ name, uploadedAt: nowIso() })))
  if (a.status === '서류대기' || a.status === '신청') pushStatus(a, '심사중', '서류 제출 완료')
  notify(a.userId, '심사가 시작되었어요', `${vehicleOf(db.offers.find((o) => o.id === a.offerId)!).model} 신청 서류를 확인하고 있습니다.`, `/contracts/${a.id}`)
  commit()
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

const STATUS_MESSAGE: Partial<Record<ApplicationStatus, string>> = {
  심사중: '신청 서류를 확인하고 있습니다.',
  승인: '심사가 승인되었어요. 전자계약을 진행해 주세요.',
  부결: '아쉽게도 심사가 승인되지 않았어요. 상담사가 다른 조건을 안내해 드릴게요.',
  계약완료: '계약이 완료되었어요. 출고 일정을 안내해 드릴게요.',
  출고준비: '차량 출고를 준비하고 있어요.',
  배송중: '차량이 출발했어요.',
  출고완료: '차량 인도가 완료되었어요. 내 차량에 등록되었습니다.',
}

/** 관리자: 상태 변경 (계약·정산·재고 처리 포함) */
export function adminSetStatus(appId: string, status: ApplicationStatus, note?: string) {
  const a = db.applications.find((x) => x.id === appId)!
  const o = db.offers.find((x) => x.id === a.offerId)!
  pushStatus(a, status, note)
  if (status === '승인') o.status = 'reserved'
  if (status === '부결' || status === '취소') {
    if (o.status === 'reserved' && !db.applications.some((x) => x.offerId === o.id && x.id !== a.id && ['승인', '계약완료'].includes(x.status))) o.status = 'available'
  }
  if (status === '계약완료') {
    a.contractNo = `DST-${new Date().getFullYear()}-${a.id.slice(-5).toUpperCase()}`
    o.status = 'sold' // 계약 완료 차량은 자동 비노출
    const sup = supplierOf(o)
    const monthlyMargin = a.quote.monthly - a.quote.supplyRent
    const commission = Math.round(sup.commissionType === 'rate' ? (a.quote.supplyRent * a.quote.term * sup.commissionValue) / 100 : sup.commissionValue)
    db.settlements.unshift({ id: uid('set-'), applicationId: a.id, supplierId: sup.id, monthlyMargin, term: a.quote.term, commission, total: monthlyMargin * a.quote.term + commission, status: '정산대기' })
    db.stats.push({ kind: 'contract', at: nowIso() })
  }
  if (status === '출고완료') a.contractStartsAt = nowIso().slice(0, 10)
  const msg = STATUS_MESSAGE[status]
  if (msg) notify(a.userId, `계약 진행: ${status}`, msg, `/contracts/${a.id}`)
  commit()
}

/** 고객 전자서명 완료 (실제로는 전자계약 업체의 완료 알림을 받아 처리) */
export function signContract(appId: string) {
  adminSetStatus(appId, '계약완료', '고객 전자서명 완료')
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

export function settle(id: string) {
  const s = db.settlements.find((x) => x.id === id)!
  s.status = '정산완료'
  s.settledAt = nowIso().slice(0, 10)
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

export function setDefaultMargin(m: DB['defaultMargin']) {
  db.defaultMargin = m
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

/** 엑셀(CSV) 양식 머리글. 렌트료는 연 2만km 기준이며 다른 거리는 비율로 계산합니다. */
export const IMPORT_HEADERS = [
  '공급사매물번호', '차대번호', '차량번호', '제조사', '모델', '트림', '차종', '최초등록', '주행거리', '연료', '색상', '옵션',
  '차량가격', '월렌트료_12', '월렌트료_24', '월렌트료_36', '월렌트료_48', '보험', '정비', '위약금율', '인수가능', '인수금', '배송비', '출고가능일', '상태',
] as const

export type ImportRow = Partial<Record<(typeof IMPORT_HEADERS)[number], string>>

const MILEAGE_FACTOR: Record<number, number> = { 10000: 0.96, 20000: 1, 30000: 1.06, 40000: 1.12 }
const COLOR_HEX: Record<string, string> = { 흰색: '#f1f5f9', 검정: '#1f2937', 회색: '#6b7280', 은색: '#cbd5e1', 파랑: '#1d4ed8', 빨강: '#b91c1c', 남색: '#1e3a5f' }
const BODIES: BodyType[] = ['경차', '세단', 'SUV', 'RV', '수입']
const FUELS: Fuel[] = ['가솔린', '디젤', '하이브리드', '전기', 'LPG']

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
}

/**
 * 표준화 → 중복 식별(차대번호 > 차량번호) → 변경 비교 → 판매완료 비노출.
 * fullSync가 켜져 있으면 이번 파일에 없는 해당 업체 매물을 판매완료로 숨깁니다.
 */
export function importRows(supplierId: string, rows: ImportRow[], opts: { source: SyncLog['source']; fullSync: boolean; dryRun?: boolean }): ImportResult {
  const work: DB = opts.dryRun ? structuredClone(db) : db
  const preview: ImportResult['preview'] = []
  const log: SyncLog = { id: uid('sl-'), supplierId, at: nowIso(), source: opts.source, created: 0, updated: 0, hidden: 0, duplicates: 0, errors: [] }
  const seen = new Set<string>()
  const knownMakers = new Set(work.vehicles.map((v) => v.maker))

  rows.forEach((r, idx) => {
    const line = idx + 2 // 머리글 다음 줄부터
    const maker = (r.제조사 ?? '').trim()
    const model = normalizeModel(r.모델 ?? '')
    const plate = (r.차량번호 ?? '').trim()
    const vin = (r.차대번호 ?? '').trim() || undefined
    const label = `${maker} ${model} ${plate}`.trim()
    const errs: string[] = []
    if (!maker || !model) errs.push('제조사·모델 없음')
    else if (!knownMakers.has(maker) && !['현대', '기아', '제네시스', 'KG모빌리티', '르노코리아', '쉐보레', 'BMW', '벤츠', '아우디', '볼보', '테슬라'].includes(maker)) errs.push(`제조사 "${maker}"를 표준 제조사에 매핑하지 못함`)
    if (!plate && !vin) errs.push('차량번호·차대번호 없음')
    const rent36 = num(r.월렌트료_36)
    if (!rent36 && !num(r.월렌트료_24) && !num(r.월렌트료_12)) errs.push('월 렌트료 없음')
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
    // 다른 업체가 이미 올린 같은 차량 → 중복으로 보고 건너뜀
    if (existingOffer && existingOffer.supplierId !== supplierId) {
      log.duplicates++
      preview.push({ row: line, action: '중복', label, note: `다른 공급업체(${work.suppliers.find((s) => s.id === existingOffer.supplierId)?.name}) 매물과 같은 차량` })
      return
    }

    const sold = (r.상태 ?? '').includes('완료')
    const firstReg = (r.최초등록 ?? '').slice(0, 7) || `${new Date().getFullYear() - 2}-01`
    const color = (r.색상 ?? '흰색').trim()
    const body = (BODIES.includes(r.차종 as BodyType) ? r.차종 : '세단') as BodyType
    const fuel = (FUELS.includes(r.연료 as Fuel) ? r.연료 : '가솔린') as Fuel
    const vehicle: Vehicle = {
      id: existingVehicle?.id ?? uid('v-'),
      vin,
      plate,
      maker,
      model,
      trim: (r.트림 ?? '').trim(),
      body,
      firstRegistered: firstReg,
      year: Number(firstReg.slice(0, 4)),
      mileage: num(r.주행거리),
      fuel,
      color,
      colorHex: COLOR_HEX[color] ?? '#94a3b8',
      options: (r.옵션 ?? '').split(/[;,]/).map((s) => s.trim()).filter(Boolean),
      photoCount: existingVehicle?.photoCount ?? 6,
      history: existingVehicle?.history ?? [],
    }
    const prices: PriceCell[] = []
    for (const term of [12, 24, 36, 48]) {
      const v = num(r[`월렌트료_${term}` as keyof ImportRow])
      if (!v) continue
      for (const km of [10000, 20000, 30000, 40000]) prices.push({ term, mileage: km, supplyRent: Math.round((v * MILEAGE_FACTOR[km]) / 100) * 100 })
    }
    const offer: Offer = {
      ...(existingOffer ?? {
        depositRates: [0, 10, 20, 30],
        prepayRates: [0, 10, 20, 30],
        excessPerKm: 150,
        maintenanceIncluded: false,
        tags: [],
        createdAt: nowIso(),
      }),
      id: existingOffer?.id ?? uid('o-'),
      vehicleId: vehicle.id,
      supplierId,
      supplierRef: r.공급사매물번호 ?? existingOffer?.supplierRef ?? '',
      supplyPrice: num(r.차량가격) || existingOffer?.supplyPrice || 0,
      vatIncluded: true,
      prices,
      insurance: r.보험 || existingOffer?.insurance || '대인 무한, 대물 2억, 자차 포함',
      maintenance: r.정비 || existingOffer?.maintenance || '정비 미포함',
      penaltyRate: num(r.위약금율) || existingOffer?.penaltyRate || 30,
      buyoutAvailable: (r.인수가능 ?? 'Y').toUpperCase().startsWith('Y'),
      buyoutPrice: num(r.인수금) || undefined,
      deliveryFee: num(r.배송비),
      availableFrom: r.출고가능일 || nowIso().slice(0, 10),
      status: sold ? 'sold' : existingOffer?.status === 'reserved' ? 'reserved' : 'available',
      updatedAt: nowIso(),
    } as Offer
    offer.maintenanceIncluded = !offer.maintenance.includes('미포함')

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
    const s = db.suppliers.find((x) => x.id === supplierId)
    if (s) s.lastSyncAt = log.at
    db.syncLogs.unshift(log)
    commit()
  }
  return { log, preview }
}

/** 체험용: API 연동 업체의 자동 수집 1회 실행 (가격 변동·판매완료·신규 차량) */
export function simulateApiSync(supplierId: string) {
  const own = db.offers.filter((o) => o.supplierId === supplierId && o.status !== 'sold')
  const rows: ImportRow[] = own.map((o, i) => {
    const v = db.vehicles.find((x) => x.id === o.vehicleId)!
    const at = (t: number) => o.prices.find((p) => p.term === t && p.mileage === 20000)?.supplyRent
    const bump = i % 4 === 0 ? 0.97 : 1 // 일부 차량 가격 인하
    return {
      공급사매물번호: o.supplierRef, 차대번호: v.vin, 차량번호: v.plate, 제조사: v.maker, 모델: v.model, 트림: v.trim, 차종: v.body,
      최초등록: v.firstRegistered, 주행거리: String(v.mileage + (i % 3) * 300), 연료: v.fuel, 색상: v.color, 옵션: v.options.join(';'), 차량가격: String(o.supplyPrice),
      월렌트료_12: String(Math.round((at(12) ?? 0) * bump)), 월렌트료_24: String(Math.round((at(24) ?? 0) * bump)), 월렌트료_36: String(Math.round((at(36) ?? 0) * bump)), 월렌트료_48: at(48) ? String(Math.round(at(48)! * bump)) : '',
      보험: o.insurance, 정비: o.maintenance, 위약금율: String(o.penaltyRate), 인수가능: o.buyoutAvailable ? 'Y' : 'N', 인수금: String(o.buyoutPrice ?? ''), 배송비: String(o.deliveryFee), 출고가능일: o.availableFrom,
      상태: i === own.length - 1 ? '판매완료' : '판매중',
    }
  })
  rows.push({
    공급사매물번호: `API-${Date.now().toString().slice(-5)}`, 차대번호: `KMHNEW${Date.now()}`, 차량번호: `${100 + Math.floor(Math.random() * 199)}허 ${1000 + Math.floor(Math.random() * 8999)}`,
    제조사: '기아', 모델: '더 뉴 셀토스', 트림: '시그니처', 차종: 'SUV', 최초등록: `${new Date().getFullYear() - 2}-04`, 주행거리: '28400', 연료: '가솔린', 색상: '회색', 옵션: '내비게이션;후방카메라;열선시트',
    차량가격: '19800000', 월렌트료_12: '560000', 월렌트료_24: '495000', 월렌트료_36: '452000', 월렌트료_48: '431000', 보험: '대인 무한, 대물 2억, 자차 포함(면책금 30만 원)', 정비: '정비 미포함', 위약금율: '30', 인수가능: 'Y', 인수금: '12500000', 배송비: '0', 출고가능일: nowIso().slice(0, 10), 상태: '판매중',
  })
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
