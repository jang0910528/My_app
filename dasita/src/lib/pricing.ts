// 가격 엔진: 공급 렌트료 → 고객 노출 렌트료
//
// 고객 월 렌트료 = 1,000원 단위 올림( 조건 반영 공급 렌트료 + 마진 − 프로모션 할인 )
//  - 조건 반영 공급 렌트료 = 공급표 금액(기간·약정거리) − 선납금 ÷ 기간 − 보증금 × 연 운용이율 ÷ 12
//  - 마진: 차량별 설정 > 공급업체 설정 > 기본값 (정률 % 또는 정액 원)
//  - 할인 후 금액이 공급 렌트료보다 낮아지면 공급 렌트료로 막습니다 (역마진 방지).

import type { DB, FeeType, Offer, Promotion, Quote, QuoteInput, Supplier } from './types'

/** 보증금 1원이 월 렌트료를 줄이는 정도 (연 운용이율) */
export const DEPOSIT_YIELD = 0.05

export const DEFAULT_INPUT: QuoteInput = { term: 36, mileage: 20000, depositRate: 0, prepayRate: 0 }

const ceil1000 = (n: number) => Math.ceil(n / 1000) * 1000
const round100 = (n: number) => Math.round(n / 100) * 100

export function feeAmount(type: FeeType, value: number, base: number) {
  return type === 'rate' ? (base * value) / 100 : value
}

export function marginOf(offer: Offer, supplier: Supplier, db: Pick<DB, 'defaultMargin'>) {
  if (offer.marginOverride) return offer.marginOverride
  if (supplier) return { type: supplier.marginType, value: supplier.marginValue }
  return db.defaultMargin
}

export function activePromotions(offer: Offer, promotions: Promotion[], now = new Date()) {
  const today = now.toISOString().slice(0, 10)
  return promotions.filter(
    (p) => p.active && p.startsAt <= today && today <= p.endsAt && (p.offerIds.length === 0 || p.offerIds.includes(offer.id)),
  )
}

/** 선택 가능한 계약기간·약정거리 목록 */
export function termsOf(offer: Offer) {
  return [...new Set(offer.prices.map((p) => p.term))].sort((a, b) => a - b)
}
export function mileagesOf(offer: Offer) {
  return [...new Set(offer.prices.map((p) => p.mileage))].sort((a, b) => a - b)
}

/** 기본 조건: 36개월(없으면 가장 가까운 기간), 연 2만km(없으면 가장 가까운 거리), 보증금·선납금 최소 */
export function defaultInputFor(offer: Offer): QuoteInput {
  const near = (list: number[], want: number) => list.reduce((a, b) => (Math.abs(b - want) < Math.abs(a - want) ? b : a), list[0])
  return {
    term: near(termsOf(offer), DEFAULT_INPUT.term),
    mileage: near(mileagesOf(offer), DEFAULT_INPUT.mileage),
    depositRate: Math.min(...offer.depositRates),
    prepayRate: Math.min(...offer.prepayRates),
  }
}

export function calcQuote(
  offer: Offer,
  supplier: Supplier,
  db: Pick<DB, 'defaultMargin' | 'promotions'>,
  input: QuoteInput,
  now = new Date(),
): Quote {
  const cell =
    offer.prices.find((p) => p.term === input.term && p.mileage === input.mileage) ??
    [...offer.prices].sort(
      (a, b) => Math.abs(a.term - input.term) + Math.abs(a.mileage - input.mileage) / 1000 - (Math.abs(b.term - input.term) + Math.abs(b.mileage - input.mileage) / 1000),
    )[0]
  const term = cell.term
  const deposit = round100((offer.supplyPrice * input.depositRate) / 100)
  const prepay = round100((offer.supplyPrice * input.prepayRate) / 100)
  const supplyRent = Math.max(0, round100(cell.supplyRent - prepay / term - (deposit * DEPOSIT_YIELD) / 12))

  const m = marginOf(offer, supplier, db)
  const margin = round100(feeAmount(m.type, m.value, supplyRent))
  const discount = activePromotions(offer, db.promotions, now).reduce((s, p) => s + p.discount, 0)
  const monthly = Math.max(ceil1000(supplyRent), ceil1000(supplyRent + margin - discount))

  const commission = supplier ? feeAmount(supplier.commissionType, supplier.commissionValue, supplyRent * term) : 0
  return {
    offerId: offer.id,
    term,
    mileage: cell.mileage,
    depositRate: input.depositRate,
    prepayRate: input.prepayRate,
    deposit,
    prepay,
    supplyRent,
    margin,
    discount,
    monthly,
    totalCost: monthly * term + prepay,
    expectedProfit: Math.round((monthly - supplyRent) * term + commission),
  }
}

/** 중도해지 위약금 예시: n개월 이용 후 해지할 때 */
export function penaltyAt(quote: Quote, offer: Offer, usedMonths: number) {
  const remain = Math.max(0, quote.term - usedMonths)
  return Math.round((quote.monthly * remain * offer.penaltyRate) / 100)
}

/** 만기 인수금 (공급표가 36개월 기준이면 기간에 따라 비례 조정) */
export function buyoutFor(offer: Offer, term: number) {
  if (!offer.buyoutAvailable || !offer.buyoutPrice) return undefined
  const yearlyDrop = offer.supplyPrice * 0.08
  return Math.max(0, round100(offer.buyoutPrice - ((term - 36) / 12) * yearlyDrop))
}
