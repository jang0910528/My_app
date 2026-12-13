// 가격 엔진 — 중개 플랫폼 기준
//
// 다시타는 렌트료를 정하지 않습니다. 공급사가 준 가격표를 공급사 조건 정책대로 계산해 그대로 보여줍니다.
//  - 공급사 월 렌트료 = 가격표(기간·약정거리) − 선납금 ÷ 기간 − 보증금 × 공급사 보증금 이율 ÷ 12
//    (끝자리는 공급사 정책의 단위로 올림. 보증금 이율이 0인 공급사는 보증금을 내도 렌트료가 같습니다)
//  - 고객 월 렌트료 = 공급사 월 렌트료 + 다시타 가산액(기본 0) − 공급사 프로모션 할인
//  - 다시타 수익 = 공급사 중개 수수료 (+ 가산액을 쓰는 경우 가산액 × 기간)

import type { FeeType, Offer, PenaltyRule, Promotion, Quote, QuoteInput, Supplier, SupplierPolicy } from './types'

export const DEFAULT_INPUT = { term: 36, mileage: 20000 }

export function feeAmount(type: FeeType, value: number, base: number) {
  return type === 'rate' ? (base * value) / 100 : value
}

/** 공급사 정책 + 차량별 예외 = 이 매물의 실제 조건 */
export function policyOf(offer: Offer, supplier: Supplier): SupplierPolicy {
  return { ...supplier.policy, ...(offer.policyOverride ?? {}) }
}

/** 가격표에 실제로 있는 기간·거리 중 정책이 허용하는 것만 */
export function termsOf(offer: Offer, policy?: SupplierPolicy) {
  const t = [...new Set(offer.prices.map((p) => p.term))].sort((a, b) => a - b)
  return policy ? t.filter((x) => policy.terms.includes(x)) : t
}
export function mileagesOf(offer: Offer, policy?: SupplierPolicy) {
  const m = [...new Set(offer.prices.map((p) => p.mileage))].sort((a, b) => a - b)
  return policy ? m.filter((x) => policy.mileages.includes(x)) : m
}

export function activePromotions(offer: Offer, promotions: Promotion[], now = new Date()) {
  const today = now.toISOString().slice(0, 10)
  return promotions.filter(
    (p) =>
      p.active &&
      p.supplierId === offer.supplierId &&
      p.startsAt <= today &&
      today <= p.endsAt &&
      (p.offerIds.length === 0 || p.offerIds.includes(offer.id)),
  )
}

/** 보증금 금액 (원) */
export function depositAmount(policy: SupplierPolicy, supplyPrice: number, option: number) {
  return policy.deposit.mode === 'rate' ? Math.round((supplyPrice * option) / 100 / 1000) * 1000 : option
}

/** 기본 조건: 36개월·연 2만km에 가장 가까운 조건, 보증금·선납금 최소 */
export function defaultInputFor(offer: Offer, policy: SupplierPolicy): QuoteInput {
  const near = (list: number[], want: number) => list.reduce((a, b) => (Math.abs(b - want) < Math.abs(a - want) ? b : a), list[0])
  const terms = termsOf(offer, policy)
  const kms = mileagesOf(offer, policy)
  return {
    term: near(terms.length ? terms : termsOf(offer), DEFAULT_INPUT.term),
    mileage: near(kms.length ? kms : mileagesOf(offer), DEFAULT_INPUT.mileage),
    depositOption: Math.min(...policy.deposit.options),
    prepayRate: policy.prepayRates.length ? Math.min(...policy.prepayRates) : 0,
  }
}

const ceilTo = (n: number, unit: number) => Math.ceil(n / unit) * unit

export function calcQuote(offer: Offer, supplier: Supplier, promotions: Promotion[], input: QuoteInput, now = new Date()): Quote {
  const policy = policyOf(offer, supplier)
  const cell =
    offer.prices.find((p) => p.term === input.term && p.mileage === input.mileage) ??
    [...offer.prices].sort(
      (a, b) =>
        Math.abs(a.term - input.term) + Math.abs(a.mileage - input.mileage) / 1000 - (Math.abs(b.term - input.term) + Math.abs(b.mileage - input.mileage) / 1000),
    )[0]
  const term = cell.term
  // 정책에 없는 선택값은 받지 않습니다
  const depositOption = policy.deposit.options.includes(input.depositOption) ? input.depositOption : Math.min(...policy.deposit.options)
  const prepayRate = policy.prepayRates.includes(input.prepayRate) ? input.prepayRate : 0
  const deposit = depositAmount(policy, offer.supplyPrice, depositOption)
  const prepay = Math.round((offer.supplyPrice * prepayRate) / 100 / 1000) * 1000
  const supplyRent = Math.max(0, ceilTo(cell.supplyRent - prepay / term - (deposit * policy.depositYield) / 100 / 12, policy.roundUnit))

  const mk = offer.markupOverride ?? { type: supplier.markupType, value: supplier.markupValue }
  const markup = ceilTo(feeAmount(mk.type, mk.value, supplyRent), policy.roundUnit)
  const discount = activePromotions(offer, promotions, now).reduce((s, p) => s + p.discount, 0)
  const monthly = Math.max(0, supplyRent + markup - discount)
  const commission = Math.round(feeAmount(supplier.commissionType, supplier.commissionValue, monthly * term))

  return {
    offerId: offer.id,
    supplierId: supplier.id,
    term,
    mileage: cell.mileage,
    depositOption,
    prepayRate,
    deposit,
    prepay,
    supplyRent,
    markup,
    discount,
    monthly,
    totalCost: monthly * term + prepay,
    commission,
    expectedProfit: commission + markup * term,
  }
}

/** 위약금 규칙 설명 */
export function penaltyText(rule: PenaltyRule) {
  if (rule.kind === 'remainRate') return `남은 기간 렌트료 합계의 ${rule.rate}%`
  if (rule.kind === 'months') return `월 렌트료 ${rule.months}개월분`
  return rule.tiers
    .map((t, i) => `${i === 0 ? '' : `${rule.tiers[i - 1].untilMonth + 1}~`}${t.untilMonth >= 999 ? '만기' : `${t.untilMonth}개월`}${i === 0 ? ' 이내' : ''}: 잔여 렌트료의 ${t.rate}%`)
    .join(' · ')
}

/** 중도해지 위약금 예시: n개월 이용 후 해지할 때 */
export function penaltyAt(quote: Quote, rule: PenaltyRule, usedMonths: number) {
  const remain = Math.max(0, quote.term - usedMonths)
  if (rule.kind === 'months') return quote.monthly * rule.months
  const rate = rule.kind === 'remainRate' ? rule.rate : (rule.tiers.find((t) => usedMonths <= t.untilMonth) ?? rule.tiers.at(-1)!).rate
  return Math.round((quote.monthly * remain * rate) / 100)
}

/** 만기 인수금 (가격표가 36개월 기준이면 기간에 따라 비례 조정). 협의 방식이면 undefined */
export function buyoutFor(offer: Offer, policy: SupplierPolicy, term: number) {
  if (policy.buyout !== 'fixed' || !offer.buyoutPrice) return undefined
  const yearlyDrop = offer.supplyPrice * 0.08
  return Math.max(0, Math.round((offer.buyoutPrice - ((term - 36) / 12) * yearlyDrop) / 100000) * 100000)
}

export function buyoutLabel(offer: Offer, policy: SupplierPolicy, term: number, fmt: (n: number) => string) {
  if (policy.buyout === 'none') return '인수 불가'
  if (policy.buyout === 'negotiable') return '만기 시 협의'
  const b = buyoutFor(offer, policy, term)
  return b ? fmt(b) : '만기 시 협의'
}

/** 고객이 이 매물 조건(나이)을 충족하는지 */
export function eligible(policy: SupplierPolicy, age: number, licenseYears?: number) {
  const reasons: string[] = []
  if (age < policy.minAge) reasons.push(`만 ${policy.minAge}세 이상만 계약할 수 있어요`)
  if (licenseYears !== undefined && licenseYears < policy.minLicenseYears) reasons.push(`운전면허 취득 ${policy.minLicenseYears}년 이상이 필요해요`)
  return reasons
}
