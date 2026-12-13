import { useState } from 'react'
import { Badge, Button, Field, Input, Select } from '../components/ui'
import { won } from '../lib/format'
import { DEPOSIT_YIELD } from '../lib/pricing'
import { deletePromotion, savePromotion, setDefaultMargin, useStore } from '../lib/store'
import type { Promotion } from '../lib/types'
import { Modal, PageHead, Table, Td } from './shared'

export default function Pricing() {
  const d = useStore((x) => x)
  const [promo, setPromo] = useState<Promotion | null>(null)
  const [sample, setSample] = useState(500000)
  const today = new Date().toISOString().slice(0, 10)
  const m = d.defaultMargin
  const marginAmt = m.type === 'rate' ? (sample * m.value) / 100 : m.value

  return (
    <>
      <PageHead title="가격 · 프로모션" desc="공급 렌트료와 고객 노출 렌트료를 따로 관리합니다." />
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl bg-white p-5 ring-1 ring-slate-200/70">
          <h2 className="font-semibold">계산 방식</h2>
          <p className="mt-2 rounded-xl bg-slate-50 p-3 font-mono text-xs leading-6 text-slate-700">
            고객 월 렌트료 = 1,000원 단위 올림(<br />
            &nbsp;&nbsp;공급 렌트료(기간·약정거리)<br />
            &nbsp;&nbsp;− 선납금 ÷ 기간 − 보증금 × {DEPOSIT_YIELD * 100}% ÷ 12<br />
            &nbsp;&nbsp;+ 마진 − 프로모션 할인 )
          </p>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-600">
            <li>마진 적용 순서: 차량별 설정 → 공급업체 설정 → 기본값</li>
            <li>할인 후 금액이 공급 렌트료보다 낮으면 공급 렌트료로 막습니다 (역마진 방지)</li>
            <li>예상 수익 = (고객 − 공급 렌트료) × 계약기간 + 공급업체 계약 수수료</li>
          </ul>
        </div>
        <div className="rounded-2xl bg-white p-5 ring-1 ring-slate-200/70">
          <h2 className="font-semibold">기본 마진</h2>
          <p className="text-sm text-slate-500">공급업체·차량에 마진 설정이 없을 때 씁니다.</p>
          <div className="mt-3 flex gap-2">
            <Select value={m.type} onChange={(e) => setDefaultMargin({ ...m, type: e.target.value as 'rate' })} className="max-w-[140px]"><option value="rate">정률 (%)</option><option value="fixed">정액 (원)</option></Select>
            <Input type="number" value={m.value} onChange={(e) => setDefaultMargin({ ...m, value: Number(e.target.value) })} className="max-w-[160px]" />
          </div>
          <div className="mt-4 rounded-xl bg-brand-50 p-3 text-sm">
            <div className="flex items-center gap-2">공급 렌트료 <Input type="number" value={sample} onChange={(e) => setSample(Number(e.target.value))} className="max-w-[140px] py-1.5" /> 원이면</div>
            <p className="mt-1">마진 {won(marginAmt)} → 고객 렌트료 <b>{won(Math.ceil((sample + marginAmt) / 1000) * 1000)}</b></p>
          </div>
        </div>
      </div>

      <div className="mb-2 mt-8 flex items-center justify-between">
        <h2 className="text-lg font-bold">프로모션</h2>
        <Button onClick={() => setPromo({ id: '', title: '', discount: 10000, offerIds: [], startsAt: today, endsAt: today, active: true })}>+ 프로모션 추가</Button>
      </div>
      <Table head={['이름', '월 할인', '대상', '기간', '상태', '']} empty={d.promotions.length === 0}>
        {d.promotions.map((p) => {
          const live = p.active && p.startsAt <= today && today <= p.endsAt
          return (
            <tr key={p.id}>
              <Td className="font-semibold">{p.title}</Td>
              <Td>{won(p.discount)}</Td>
              <Td>{p.offerIds.length ? `${p.offerIds.length}대` : '전체 차량'}</Td>
              <Td className="text-xs">{p.startsAt} ~ {p.endsAt}</Td>
              <Td>{live ? <Badge tone="green">진행 중</Badge> : <Badge>대기·종료</Badge>}</Td>
              <Td><div className="flex gap-1.5"><Button size="sm" variant="outline" onClick={() => setPromo({ ...p })}>수정</Button><Button size="sm" variant="danger" onClick={() => deletePromotion(p.id)}>삭제</Button></div></Td>
            </tr>
          )
        })}
      </Table>

      {promo && (
        <Modal open onClose={() => setPromo(null)} title={promo.id ? '프로모션 수정' : '프로모션 추가'}>
          <div className="space-y-3">
            <Field label="이름"><Input value={promo.title} onChange={(e) => setPromo({ ...promo, title: e.target.value })} /></Field>
            <Field label="월 할인액 (원)"><Input type="number" value={promo.discount} onChange={(e) => setPromo({ ...promo, discount: Number(e.target.value) })} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="시작일"><Input type="date" value={promo.startsAt} onChange={(e) => setPromo({ ...promo, startsAt: e.target.value })} /></Field>
              <Field label="종료일"><Input type="date" value={promo.endsAt} onChange={(e) => setPromo({ ...promo, endsAt: e.target.value })} /></Field>
            </div>
            <Field group label="대상 차량" hint="아무것도 고르지 않으면 전체 차량에 적용됩니다.">
              <div className="max-h-48 space-y-1 overflow-y-auto rounded-xl border border-slate-200 p-2 text-sm">
                {d.offers.filter((o) => o.status === 'available').map((o) => {
                  const v = d.vehicles.find((x) => x.id === o.vehicleId)!
                  return (
                    <label key={o.id} className="flex items-center gap-2">
                      <input type="checkbox" checked={promo.offerIds.includes(o.id)} onChange={(e) => setPromo({ ...promo, offerIds: e.target.checked ? [...promo.offerIds, o.id] : promo.offerIds.filter((x) => x !== o.id) })} className="accent-brand-600" />
                      {v.maker} {v.model} · {v.plate}
                    </label>
                  )
                })}
              </div>
            </Field>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={promo.active} onChange={(e) => setPromo({ ...promo, active: e.target.checked })} className="accent-brand-600" />사용</label>
            <div className="flex justify-end gap-2"><Button variant="outline" onClick={() => setPromo(null)}>취소</Button><Button onClick={() => { if (!promo.title) return; savePromotion(promo); setPromo(null) }}>저장</Button></div>
          </div>
        </Modal>
      )}
    </>
  )
}
