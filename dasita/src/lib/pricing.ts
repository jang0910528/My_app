// 가격 엔진 — 중개 플랫폼 기준
//
// 다시타는 렌트료를 계산하지 않습니다 (금리·이율 반영 불가).
// 공급사가 계약기간 × 약정거리 × 보증금 선택지별로 정한 고정 렌트료를 그대로 보여줍니다.
//  - 고객 월 렌트료 = 공급사 고정 렌트료 + 다시타 가산액(기본 0) − 공급사 프로모션 할인
//  - 다시타 수익 = 공급사 중개 수수료 (+ 가산액을 쓰는 경우 가산액 × 기간)

import { won } from './format'
import type { DepositOption, FeeType, Offer, Origin, PenaltyRule, Promotion, Quote, QuoteInput, Supplier, SupplierPolicy, Vehicle } from './types'

export const DEFAULT_INPUT = { term: 36, mileage: 20000 }

export function feeAmount(type: FeeType, value: number, base: number) {
  return type === 'rate' ? (base * value) / 100 : value
}

/** 공급사 정책 + 차량별 예외 = 이 매물의 실제 조건 */
export function policyOf(offer: Offer, supplier: Supplier): SupplierPolicy {
  return { ...supplier.policy, ...(offer.policyOverride ?? {}) }
}

const uniq = (a: number[]) => [...new Set(a)].sort((x, y) => x - y)

/** 가격표에 실제로 금액이 있는 기간·거리·보증금만 고를 수 있습니다 */
export function termsOf(offer: Offer) {
  return uniq(offer.prices.map((p) => p.term))
}
export function mileagesOf(offer: Offer, term?: number) {
  return uniq(offer.prices.filter((p) => term === undefined || p.term === term).map((p) => p.mileage))
}
export function depositsOf(offer: Offer, policy: SupplierPolicy, term?: number, mileage?: number): DepositOption[] {
  const codes = new Set(offer.prices.filter((p) => (term === undefined || p.term === term) && (mileage === undefined || p.mileage === mileage)).map((p) => p.deposit))
  return policy.deposits.filter((d) => codes.has(d.code))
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

/**
 * 보증금 안내 (렌트료에는 영향 없음)
 *  - 고정 금액 / 차량가 × 비율(대부분의 렌터카사) / 월 렌트료 × n개월(리본카 국산 2·수입 4개월, 관리자에서 변경)
 *  rent: 이 조건의 월 렌트료 (개월 수 방식 계산용)
 */
export function depositInfo(opt: DepositOption, offer: Offer, rent: number, origin?: Origin): { amount: number; text: string } {
  if (opt.months) {
    const m = depositMonthsFor(opt, offer, origin)
    if (m) {
      const why = offer.depositMonths ? '이 차량 기준' : `${origin}차 기준`
      return { amount: rent * m, text: `월 렌트료 ${m}개월분 ${won(rent * m)} (${why})` }
    }
    return { amount: rent * opt.months.domestic, text: depositRuleText(opt) }
  }
  if (opt.rate !== undefined) {
    const amount = Math.round((offer.supplyPrice * opt.rate) / 100 / 10000) * 10000
    return { amount, text: opt.rate === 0 ? '0원' : `차량가의 ${opt.rate}% ${won(amount)}` }
  }
  const amount = opt.amount ?? 0
  return { amount, text: amount ? won(amount) : '0원' }
}

/** 수입차 제조사 (vehicle.origin을 비웠을 때 판단용) */
export const IMPORT_MAKERS = ['BMW', '벤츠', '아우디', '폭스바겐', '볼보', '테슬라', '렉서스', '토요타', '혼다', '포르쉐', '미니', '랜드로버', '재규어', '지프', '포드', '링컨', '캐딜락', '푸조', '폴스타', '마세라티']

export function originOf(v: Pick<Vehicle, 'maker' | 'body' | 'origin'>): Origin {
  return v.origin ?? (v.body === '수입' || IMPORT_MAKERS.includes(v.maker) ? '수입' : '국산')
}

/** 이 차량의 보증금 개월 수: 차량별 예외 → 공급사의 국산/수입 기준 */
export function depositMonthsFor(opt: DepositOption, offer: Offer, origin?: Origin): number | undefined {
  if (!opt.months) return undefined
  if (offer.depositMonths) return offer.depositMonths
  if (!origin) return undefined
  return origin === '수입' ? opt.months.imported : opt.months.domestic
}

/** "국산차 2개월 · 수입차 4개월분" */
export function depositRuleText(opt: DepositOption) {
  if (!opt.months) return ''
  const { domestic, imported } = opt.months
  return domestic === imported ? `월 렌트료 ${domestic}개월분` : `월 렌트료 국산차 ${domestic}개월 · 수입차 ${imported}개월분`
}

/** 기본 조건: 36개월·연 2만km에 가장 가까운 조건, 보증금은 정책의 첫 선택지(보통 무보증) */
export function defaultInputFor(offer: Offer, policy: SupplierPolicy): QuoteInput {
  const near = (list: number[], want: number) => list.reduce((a, b) => (Math.abs(b - want) < Math.abs(a - want) ? b : a), list[0])
  const term = near(termsOf(offer), DEFAULT_INPUT.term)
  const mileage = near(mileagesOf(offer, term), DEFAULT_INPUT.mileage)
  return { term, mileage, depositOption: depositsOf(offer, policy, term, mileage)[0]?.code ?? offer.prices[0]?.deposit ?? '' }
}

export function calcQuote(offer: Offer, supplier: Supplier, promotions: Promotion[], input: QuoteInput, now = new Date(), origin?: Origin): Quote {
  const policy = policyOf(offer, supplier)
  // 고른 조합이 가격표에 없으면 기간 → 거리 → 보증금 순으로 가장 가까운 칸
  const score = (p: Offer['prices'][number]) =>
    (p.term === input.term ? 0 : 1000 + Math.abs(p.term - input.term)) + (p.mileage === input.mileage ? 0 : 10 + Math.abs(p.mileage - input.mileage) / 10000) + (p.deposit === input.depositOption ? 0 : 1)
  const cell = [...offer.prices].sort((a, b) => score(a) - score(b))[0]
  const opt = policy.deposits.find((d) => d.code === cell.deposit) ?? { code: cell.deposit, label: cell.deposit }
  const supplyRent = cell.supplyRent
  const dep = depositInfo(opt, offer, supplyRent, origin)

  const mk = offer.markupOverride ?? { type: supplier.markupType, value: supplier.markupValue }
  const markup = Math.round(feeAmount(mk.type, mk.value, supplyRent))
  const discount = activePromotions(offer, promotions, now).reduce((s, p) => s + p.discount, 0)
  const monthly = Math.max(0, supplyRent + markup - discount)
  const commission = Math.round(feeAmount(supplier.commissionType, supplier.commissionValue, monthly * cell.term))

  return {
    offerId: offer.id,
    supplierId: supplier.id,
    term: cell.term,
    mileage: cell.mileage,
    depositOption: cell.deposit,
    deposit: dep.amount,
    depositLabel: opt.label,
    depositText: dep.text,
    supplyRent,
    markup,
    discount,
    monthly,
    totalCost: monthly * cell.term,
    commission,
    expectedProfit: commission + markup * cell.term,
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
