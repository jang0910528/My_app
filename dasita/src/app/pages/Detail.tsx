import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { CarImage } from '../../components/CarImage'
import { Badge, Button, Card, Empty, Field, Input, Row, Segmented, Select, Sheet, Tag, Textarea } from '../../components/ui'
import { km, kmShort, manwon, regLabel, won } from '../../lib/format'
import { buyoutLabel, defaultInputFor, depositAmount, mileagesOf, penaltyAt, penaltyText, termsOf } from '../../lib/pricing'
import { createConsultation, listing, quote, toggleCompare, track, useCompare, useSession, useStore } from '../../lib/store'
import type { QuoteInput } from '../../lib/types'
import { BrokerNotice, FavButton, Header, SupplierBadge, useLogin } from '../shared'

export default function Detail() {
  const { id = '' } = useParams()
  const nav = useNavigate()
  const user = useSession()
  const openLogin = useLogin()
  const compareList = useCompare()
  const l = useStore(() => listing(id))
  const [input, setInput] = useState<QuoteInput | null>(null)
  const [photo, setPhoto] = useState(0)
  const [consultOpen, setConsultOpen] = useState(false)

  useEffect(() => {
    if (l) {
      setInput(defaultInputFor(l.offer, l.policy))
      track('view')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  const q = useMemo(() => (l && input ? quote(l.offer.id, input) : null), [l, input])
  if (!l) return (<><Header back title="차량 상세" /><Empty title="판매가 끝났거나 없는 차량이에요" /></>)
  if (!input || !q) return null

  const { offer: o, vehicle: v, policy: pol, supplier: sup } = l
  const change = (patch: Partial<QuoteInput>) => {
    setInput({ ...input, ...patch })
    track('quote')
  }
  const sold = o.status === 'sold' || o.status === 'hidden'
  const accidents = v.history.filter((h) => h.kind === '사고')
  const inCompare = compareList.includes(o.id)

  const apply = () => {
    if (!user) return openLogin('렌트 신청은 로그인 후 진행할 수 있어요')
    const p = new URLSearchParams({ term: String(q.term), mileage: String(q.mileage), dep: String(q.depositOption), pre: String(q.prepayRate) })
    nav(`/apply/${o.id}?${p}`)
  }

  return (
    <>
      <Header back title={`${v.maker} ${v.model}`} right={<FavButton offerId={o.id} />} />
      <div className="mx-auto max-w-2xl pb-36">
        {/* 사진 */}
        <div className="relative">
          <div className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto" onScroll={(e) => setPhoto(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>
            {Array.from({ length: v.photoCount }, (_, i) => <CarImage key={i} body={v.body} color={v.colorHex} view={i} className="h-60 w-full shrink-0 snap-center sm:h-72" />)}
          </div>
          <span className="absolute bottom-2 left-3 rounded-full bg-black/50 px-2 py-0.5 text-xs text-white">{photo + 1} / {v.photoCount}</span>
        </div>

        <div className="space-y-3 px-4 pt-4">
          <div>
            <div className="mb-1 flex flex-wrap gap-1">
              <SupplierBadge supplier={sup} />
              {o.status === 'reserved' && <Badge tone="amber">계약 진행 중</Badge>}
              {sold && <Badge tone="red">판매 완료</Badge>}
              {o.tags.map((t) => <Tag key={t}>{t}</Tag>)}
            </div>
            <h1 className="text-xl font-bold">{v.maker} {v.model} <span className="font-medium text-slate-500">{v.trim}</span></h1>
            <p className="mt-0.5 text-sm text-slate-500">{regLabel(v.firstRegistered)} 등록 · {km(v.mileage)} · {v.fuel} · {v.color} · {v.plate}</p>
          </div>

          {/* 견적 계산 */}
          <Card className="p-4">
            <div className="flex items-end justify-between">
              <div>
                <p className="text-sm text-slate-500">월 렌트료 (VAT 포함)</p>
                <p className="tabular text-3xl font-extrabold text-brand-700">{won(q.monthly)}</p>
              </div>
              {q.discount > 0 && <Badge tone="amber">프로모션 월 {won(q.discount)} 할인 적용</Badge>}
            </div>
            <div className="mt-4 space-y-3.5">
              <Field group label="계약기간"><Segmented value={q.term} options={termsOf(o, pol)} onChange={(t) => change({ term: t })} format={(t) => `${t}개월`} /></Field>
              <Field group label="연간 약정 주행거리"><Segmented value={q.mileage} options={mileagesOf(o, pol)} onChange={(m) => change({ mileage: m })} format={kmShort} /></Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="보증금">
                  <Select value={q.depositOption} onChange={(e) => change({ depositOption: Number(e.target.value) })}>
                    {pol.deposit.options.map((r) => {
                      const amt = depositAmount(pol, o.supplyPrice, r)
                      return <option key={r} value={r}>{amt === 0 ? '0원' : pol.deposit.mode === 'rate' ? `${r}% (${manwon(amt)})` : manwon(amt)}</option>
                    })}
                  </Select>
                </Field>
                <Field label="선납금">
                  {pol.prepayRates.length ? (
                    <Select value={q.prepayRate} onChange={(e) => change({ prepayRate: Number(e.target.value) })}>
                      {pol.prepayRates.map((r) => <option key={r} value={r}>{r === 0 ? '0원' : `${r}% (${manwon((o.supplyPrice * r) / 100)})`}</option>)}
                    </Select>
                  ) : (
                    <p className="rounded-xl bg-slate-50 px-3 py-2.5 text-sm text-slate-500">{sup.name}는 선납 없음</p>
                  )}
                </Field>
              </div>
            </div>
            <div className="mt-4 rounded-xl bg-slate-50 px-3 py-2">
              <Row k="보증금 (만기 시 돌려받음)" v={won(q.deposit)} />
              <Row k="선납금" v={won(q.prepay)} />
              <Row k="배송" v={pol.deliveryNote || (pol.deliveryFee ? won(pol.deliveryFee) : '무료')} />
              <Row k={`${q.term}개월 총 이용료`} v={won(q.totalCost)} strong />
            </div>
            <p className="mt-2 text-xs text-slate-500">
              {sup.name}가 정한 금액 그대로입니다.{pol.depositYield > 0 ? ' 보증금' : ''}{pol.depositYield > 0 && pol.prepayRates.length ? '·' : ''}{pol.prepayRates.length ? '선납금' : ''}
              {pol.depositYield > 0 || pol.prepayRates.length ? '을 높이면 월 렌트료가 내려갑니다. ' : ' 보증금을 내도 월 렌트료는 같습니다. '}
              최종 금액은 {sup.name} 심사·계약에서 확정됩니다.
            </p>
          </Card>

          <Card className="p-4">
            <h2 className="mb-2 font-bold">차량 정보</h2>
            <Row k="최초 등록" v={regLabel(v.firstRegistered)} />
            <Row k="연식" v={`${v.year}년식`} />
            <Row k="주행거리" v={km(v.mileage)} />
            <Row k="연료" v={v.fuel} />
            <Row k="색상" v={v.color} />
            <Row k="차량번호" v={v.plate} />
            <Row k="출고 가능일" v={o.availableFrom} />
            <h3 className="mb-2 mt-4 text-sm font-semibold">옵션</h3>
            <div className="flex flex-wrap gap-1.5">
              {v.options.length ? v.options.map((x) => <span key={x} className="rounded-lg bg-slate-100 px-2 py-1 text-xs text-slate-700">{x}</span>) : <span className="text-sm text-slate-500">기본 옵션</span>}
            </div>
          </Card>

          <Card className="p-4">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="font-bold">사고·정비 이력</h2>
              {accidents.length === 0 ? <Badge tone="green">무사고</Badge> : <Badge tone="amber">사고 {accidents.length}건</Badge>}
            </div>
            <ul className="space-y-2">
              {v.history.map((h, i) => (
                <li key={i} className="flex gap-3 text-sm">
                  <span className={`mt-0.5 shrink-0 rounded px-1.5 py-0.5 text-[11px] font-semibold ${h.kind === '사고' ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-600'}`}>{h.kind}</span>
                  <span className="flex-1">{h.description}{h.amount ? ` (수리비 ${manwon(h.amount)})` : ''}</span>
                  <span className="shrink-0 text-xs text-slate-400">{h.date}</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-slate-500">성능·상태 점검 기록부와 보험 이력을 기준으로 표시합니다.</p>
          </Card>

          {/* 공급사마다 다른 조건 */}
          <Card className="p-4">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="font-bold">{sup.name} 계약 조건</h2>
              <Badge tone={pol.screening === '신용심사' ? 'slate' : 'green'}>{pol.screening}</Badge>
            </div>
            <Row k="심사" v={`${pol.screening} · ${pol.screeningNote}`} />
            <Row k="계약 가능 연령" v={`만 ${pol.minAge}세 이상`} />
            <Row k="운전면허" v={`취득 ${pol.minLicenseYears}년 이상`} />
            <Row k="운전자 범위" v={pol.driverScope} />
            <Row k="보험" v={pol.insurance} />
            <Row k="정비" v={pol.maintenance} />
            <Row k="초과 주행 요금" v={`${won(pol.excessPerKm)}/km`} />
            <Row k="필요 서류" v={pol.requiredDocs.join(', ')} />
            <Row k="계약 방법" v={pol.contractMethod} />
          </Card>

          <Card className="p-4">
            <h2 className="mb-2 font-bold">중도해지 위약금</h2>
            <p className="mb-2 text-sm text-slate-600">{penaltyText(pol.penalty)}</p>
            {[6, 12, 24, 36].filter((m) => m < q.term).map((m) => <Row key={m} k={`${m}개월 이용 후 해지`} v={won(penaltyAt(q, pol.penalty, m))} />)}
          </Card>

          <Card className="p-4">
            <h2 className="mb-2 font-bold">계약 만기 후</h2>
            <Row k="반납" v={pol.returnNote} />
            <Row k="인수" v={buyoutLabel(o, pol, q.term, (n) => `가능 · 인수금 ${won(n)}`)} />
            {pol.buyout !== 'none' && <Row k="인수 조건" v={pol.buyoutNote} />}
          </Card>

          <div className="flex gap-2">
            <Button variant="outline" className="flex-1" onClick={() => { if (!toggleCompare(o.id)) alert('비교는 최대 3대까지 담을 수 있어요') }}>
              {inCompare ? '비교함에서 빼기' : '비교함에 담기'}
            </Button>
            {compareList.length > 0 && <Button variant="secondary" onClick={() => nav('/compare')}>비교하기 ({compareList.length})</Button>}
          </div>
          <BrokerNotice supplierName={sup.name} offerRef={o.supplierRef} />
        </div>
      </div>

      {/* 하단 고정 버튼 */}
      <div className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-2xl items-center gap-2 px-4 py-3">
          <div className="mr-auto">
            <p className="text-[11px] text-slate-500">{q.term}개월 · {kmShort(q.mileage)}/년</p>
            <p className="tabular text-lg font-extrabold text-brand-700">월 {manwon(q.monthly)}</p>
          </div>
          <Button variant="secondary" size="lg" onClick={() => setConsultOpen(true)}>상담 신청</Button>
          <Button size="lg" disabled={sold} onClick={apply}>렌트 신청</Button>
        </div>
      </div>

      <ConsultSheet open={consultOpen} onClose={() => setConsultOpen(false)} offerId={o.id} title={`${v.model} · 월 ${manwon(q.monthly)} (${q.term}개월)`} />
    </>
  )
}

export function ConsultSheet({ open, onClose, offerId, title }: { open: boolean; onClose: () => void; offerId?: string; title?: string }) {
  const user = useSession()
  const [done, setDone] = useState(false)
  const [form, setForm] = useState({ name: user?.name ?? '', phone: user?.phone ?? '', message: '', channel: '전화' as '전화' | '카카오톡' })
  return (
    <Sheet open={open} onClose={() => { onClose(); setDone(false) }} title="상담 신청">
      {done ? (
        <div className="py-6 text-center">
          <p className="text-lg font-bold">상담 신청이 접수되었어요</p>
          <p className="mt-1 text-sm text-slate-500">영업시간 기준 30분 안에 연락드릴게요.</p>
          <Button className="mt-5 w-full" onClick={() => { onClose(); setDone(false) }}>확인</Button>
        </div>
      ) : (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault()
            createConsultation({ ...form, offerId, message: form.message || '상담 요청' })
            setDone(true)
          }}
        >
          {title && <p className="rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-700">{title}</p>}
          <Field label="이름"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></Field>
          <Field label="연락처"><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} inputMode="tel" placeholder="010-0000-0000" required /></Field>
          <Field group label="상담 방법"><Segmented value={form.channel} options={['전화', '카카오톡'] as const as unknown as ('전화' | '카카오톡')[]} onChange={(c) => setForm({ ...form, channel: c })} /></Field>
          <Field label="문의 내용 (선택)"><Textarea rows={3} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} placeholder="예: 보증금 없이 가능한가요?" /></Field>
          <p className="text-xs text-slate-500">상담을 위해 이름·연락처를 수집하며, 상담 완료 후 1년간 보관합니다.</p>
          <Button className="w-full" size="lg">상담 신청하기</Button>
        </form>
      )}
    </Sheet>
  )
}
