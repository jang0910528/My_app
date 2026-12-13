import { useState } from 'react'
import { Badge, Button, Field, Input, Select } from '../components/ui'
import { won } from '../lib/format'
import { deletePromotion, savePromotion, useStore } from '../lib/store'
import type { Promotion } from '../lib/types'
import { Modal, PageHead, Table, Td } from './shared'

export default function Pricing() {
  const d = useStore((x) => x)
  const [promo, setPromo] = useState<Promotion | null>(null)
  const today = new Date().toISOString().slice(0, 10)
  const sup = (id: string) => d.suppliers.find((s) => s.id === id)

  return (
    <>
      <PageHead title="가격 · 프로모션" desc="다시타는 렌트료를 정하지 않습니다. 공급사 가격표와 조건 정책대로 계산해 그대로 보여줍니다." />
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl bg-white p-5 ring-1 ring-slate-200/70">
          <h2 className="font-semibold">계산 방식</h2>
          <p className="mt-2 rounded-xl bg-slate-50 p-3 font-mono text-xs leading-6 text-slate-700">
            공급사 월 렌트료 = 공급사 단위 올림(<br />
            &nbsp;&nbsp;가격표(기간·약정거리)<br />
            &nbsp;&nbsp;− 선납금 ÷ 기간 − 보증금 × 공급사 반영 이율 ÷ 12 )<br />
            고객 월 렌트료 = 공급사 월 렌트료 + 가산액(기본 0) − 공급사 할인<br />
            다시타 수익 = 공급사 중개 수수료 (+ 가산액 × 기간)
          </p>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-600">
            <li>보증금 방식(% 또는 금액)·반영 이율·선납 허용·끝자리 단위는 공급사 정책을 따릅니다</li>
            <li>가산액은 공급사 설정 → 차량별 설정 순으로 덮어씁니다. 공급사와 합의한 경우에만 쓰세요</li>
            <li>프로모션은 공급사가 부담하는 할인을 그대로 보여주는 용도입니다</li>
          </ul>
        </div>
        <div className="rounded-2xl bg-white p-5 ring-1 ring-slate-200/70">
          <h2 className="font-semibold">공급사별 가격 규칙</h2>
          <table className="mt-3 w-full text-sm">
            <thead className="text-left text-xs text-slate-500"><tr><th className="py-1">공급사</th><th>보증금</th><th>반영 이율</th><th>선납</th><th>단위</th><th>가산</th><th>수수료</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {d.suppliers.map((s) => (
                <tr key={s.id}>
                  <td className="py-1.5 font-semibold">{s.name}{!s.policyVerified && <span className="ml-1 text-[11px] font-normal text-amber-600">예시</span>}</td>
                  <td>{s.policy.deposit.mode === 'rate' ? '차량가 %' : '금액'}</td>
                  <td>{s.policy.depositYield}%</td>
                  <td>{s.policy.prepayRates.length ? '가능' : '불가'}</td>
                  <td>{won(s.policy.roundUnit)}</td>
                  <td>{s.markupValue ? (s.markupType === 'rate' ? `${s.markupValue}%` : won(s.markupValue)) : '없음'}</td>
                  <td className="text-emerald-700">{s.commissionType === 'rate' ? `${s.commissionValue}%` : won(s.commissionValue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-xs text-slate-500">수정은 공급사 · 조건 정책 화면에서 합니다.</p>
        </div>
      </div>

      <div className="mb-2 mt-8 flex items-center justify-between">
        <h2 className="text-lg font-bold">공급사 프로모션</h2>
        <Button onClick={() => setPromo({ id: '', supplierId: d.suppliers[0].id, title: '', discount: 10000, offerIds: [], startsAt: today, endsAt: today, active: true })}>+ 프로모션 추가</Button>
      </div>
      <Table head={['공급사', '이름', '월 할인', '대상', '기간', '상태', '']} empty={d.promotions.length === 0}>
        {d.promotions.map((p) => {
          const live = p.active && p.startsAt <= today && today <= p.endsAt
          return (
            <tr key={p.id}>
              <Td>{sup(p.supplierId)?.name}</Td>
              <Td className="font-semibold">{p.title}</Td>
              <Td>{won(p.discount)}</Td>
              <Td>{p.offerIds.length ? `${p.offerIds.length}대` : `${sup(p.supplierId)?.name} 전체`}</Td>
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
            <Field label="공급사 (할인 부담)"><Select value={promo.supplierId} onChange={(e) => setPromo({ ...promo, supplierId: e.target.value, offerIds: [] })}>{d.suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>
            <Field label="이름"><Input value={promo.title} onChange={(e) => setPromo({ ...promo, title: e.target.value })} /></Field>
            <Field label="월 할인액 (원)"><Input type="number" value={promo.discount} onChange={(e) => setPromo({ ...promo, discount: Number(e.target.value) })} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="시작일"><Input type="date" value={promo.startsAt} onChange={(e) => setPromo({ ...promo, startsAt: e.target.value })} /></Field>
              <Field label="종료일"><Input type="date" value={promo.endsAt} onChange={(e) => setPromo({ ...promo, endsAt: e.target.value })} /></Field>
            </div>
            <Field group label="대상 차량" hint="아무것도 고르지 않으면 이 공급사 전체 차량에 적용됩니다.">
              <div className="max-h-48 space-y-1 overflow-y-auto rounded-xl border border-slate-200 p-2 text-sm">
                {d.offers.filter((o) => o.status === 'available' && o.supplierId === promo.supplierId).map((o) => {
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
