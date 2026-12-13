import { useState } from 'react'
import { Badge, Button, Field, Input, Select, Textarea } from '../components/ui'
import { manwon, regLabel, won } from '../lib/format'
import { calcQuote, defaultInputFor } from '../lib/pricing'
import { deleteOffer, newIds, saveVehicleOffer, setOfferStatus, useStore } from '../lib/store'
import type { BodyType, Fuel, Offer, PriceCell, Vehicle } from '../lib/types'
import { canSee, Modal, PageHead, Table, Td, useStaff } from './shared'

const STATUS_LABEL: Record<Offer['status'], string> = { available: '판매중', reserved: '계약대기', sold: '판매완료', hidden: '숨김' }
const STATUS_TONE: Record<Offer['status'], 'green' | 'amber' | 'slate' | 'red'> = { available: 'green', reserved: 'amber', sold: 'slate', hidden: 'red' }

export default function Vehicles() {
  const staff = useStaff()
  const showCost = canSee(staff.role, 'cost')
  const d = useStore((x) => x)
  const [q, setQ] = useState('')
  const [sup, setSup] = useState('')
  const [status, setStatus] = useState<'' | Offer['status']>('')
  const [editing, setEditing] = useState<{ v: Vehicle; o: Offer } | null>(null)

  const rows = d.offers
    .map((o) => ({ o, v: d.vehicles.find((x) => x.id === o.vehicleId)!, s: d.suppliers.find((x) => x.id === o.supplierId)! }))
    .filter(({ o, v }) => (!sup || o.supplierId === sup) && (!status || o.status === status) && (!q || `${v.maker}${v.model}${v.plate}${o.supplierRef}`.includes(q.replace(/\s/g, ''))))

  const createNew = () => {
    const { vehicleId, offerId } = newIds()
    const now = new Date().toISOString()
    const prices: PriceCell[] = []
    for (const term of [12, 24, 36, 48]) for (const mileage of [10000, 20000, 30000, 40000]) prices.push({ term, mileage, supplyRent: 0 })
    setEditing({
      v: { id: vehicleId, plate: '', maker: '현대', model: '', trim: '', body: '세단', firstRegistered: `${new Date().getFullYear() - 2}-01`, year: new Date().getFullYear() - 2, mileage: 0, fuel: '가솔린', color: '흰색', colorHex: '#f1f5f9', options: [], photoCount: 6, history: [] },
      o: { id: offerId, vehicleId, supplierId: d.suppliers[0].id, supplierRef: '', supplyPrice: 0, vatIncluded: true, prices, depositRates: [0, 10, 20, 30], prepayRates: [0, 10, 20, 30], excessPerKm: 150, insurance: '대인 무한, 대물 2억, 자기신체 1.5억, 자차 포함(면책금 30만 원), 만 26세 이상', maintenance: '정비 미포함 (고객 직접 정비)', maintenanceIncluded: false, penaltyRate: 30, buyoutAvailable: true, deliveryFee: 0, availableFrom: now.slice(0, 10), status: 'available', tags: [], createdAt: now, updatedAt: now },
    })
  }

  return (
    <>
      <PageHead
        title="차량 관리"
        desc={`전체 ${d.offers.length}대 · 판매중 ${d.offers.filter((o) => o.status === 'available').length}대`}
        actions={<Button onClick={createNew}>+ 차량 직접 등록</Button>}
      />
      <div className="mb-3 flex flex-wrap gap-2">
        <Input placeholder="모델·차량번호·매물번호" value={q} onChange={(e) => setQ(e.target.value)} className="max-w-xs" />
        <Select value={sup} onChange={(e) => setSup(e.target.value)} className="max-w-[180px]">
          <option value="">전체 공급업체</option>
          {d.suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </Select>
        <Select value={status} onChange={(e) => setStatus(e.target.value as Offer['status'])} className="max-w-[150px]">
          <option value="">전체 상태</option>
          {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </Select>
      </div>
      <Table head={['차량', '공급업체', '등록', '주행', ...(showCost ? ['공급 렌트료', '마진'] : []), '고객 렌트료', '태그', '상태', '수정일', '']} empty={rows.length === 0}>
        {rows.map(({ o, v, s }) => {
          const qt = calcQuote(o, s, d, defaultInputFor(o))
          return (
            <tr key={o.id} className="hover:bg-slate-50">
              <Td><p className="font-semibold">{v.maker} {v.model}</p><p className="text-xs text-slate-500">{v.plate} · {o.supplierRef}</p></Td>
              <Td>{s.name}</Td>
              <Td>{regLabel(v.firstRegistered)}</Td>
              <Td className="tabular">{v.mileage.toLocaleString()}km</Td>
              {showCost && <Td className="tabular">{won(qt.supplyRent)}</Td>}
              {showCost && <Td className="tabular text-emerald-700">+{won(qt.monthly - qt.supplyRent)}</Td>}
              <Td className="tabular font-semibold">{won(qt.monthly)}{qt.discount > 0 && <span className="ml-1 text-xs text-orange-600">할인</span>}</Td>
              <Td>{o.tags.join(', ')}</Td>
              <Td>
                <select value={o.status} onChange={(e) => setOfferStatus(o.id, e.target.value as Offer['status'])} className="rounded-lg border border-slate-200 px-1.5 py-1 text-xs">
                  {Object.entries(STATUS_LABEL).map(([k, lbl]) => <option key={k} value={k}>{lbl}</option>)}
                </select>
                <span className="ml-1.5"><Badge tone={STATUS_TONE[o.status]}>{STATUS_LABEL[o.status]}</Badge></span>
              </Td>
              <Td className="text-xs text-slate-500">{o.updatedAt.slice(0, 10)}</Td>
              <Td><Button size="sm" variant="outline" onClick={() => setEditing({ v: structuredClone(v), o: structuredClone(o) })}>수정</Button></Td>
            </tr>
          )
        })}
      </Table>
      {editing && <Editor key={editing.o.id} initial={editing} onClose={() => setEditing(null)} />}
    </>
  )
}

function Editor({ initial, onClose }: { initial: { v: Vehicle; o: Offer }; onClose: () => void }) {
  const d = useStore((x) => x)
  const staff = useStaff()
  const [v, setV] = useState(initial.v)
  const [o, setO] = useState(initial.o)
  const isNew = !d.offers.some((x) => x.id === o.id)
  const terms = [...new Set(o.prices.map((p) => p.term))].sort((a, b) => a - b)
  const kms = [...new Set(o.prices.map((p) => p.mileage))].sort((a, b) => a - b)
  const sup = d.suppliers.find((s) => s.id === o.supplierId)!
  const filled = o.prices.filter((p) => p.supplyRent > 0)
  const preview = filled.length ? calcQuote({ ...o, prices: filled }, sup, d, defaultInputFor({ ...o, prices: filled })) : null

  const setCell = (term: number, mileage: number, val: number) => setO({ ...o, prices: o.prices.map((p) => (p.term === term && p.mileage === mileage ? { ...p, supplyRent: val } : p)) })
  const fillFrom20k = () => {
    const f: Record<number, number> = { 10000: 0.96, 20000: 1, 30000: 1.06, 40000: 1.12 }
    setO({ ...o, prices: o.prices.map((p) => { const base = o.prices.find((x) => x.term === p.term && x.mileage === 20000)?.supplyRent ?? 0; return { ...p, supplyRent: Math.round((base * (f[p.mileage] ?? 1)) / 100) * 100 } }) })
  }
  const save = () => {
    if (!v.model || !v.plate) return alert('모델과 차량번호를 입력하세요')
    if (!filled.length) return alert('공급 렌트료를 한 칸 이상 입력하세요')
    saveVehicleOffer({ ...v, year: Number(v.firstRegistered.slice(0, 4)) }, { ...o, prices: filled, maintenanceIncluded: !o.maintenance.includes('미포함') })
    onClose()
  }

  return (
    <Modal open onClose={onClose} title={isNew ? '차량 직접 등록' : `${v.maker} ${v.model} 수정`} wide>
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="space-y-3">
          <h3 className="font-semibold">차량 정보</h3>
          <div className="grid grid-cols-2 gap-3">
            <Field label="제조사"><Input value={v.maker} onChange={(e) => setV({ ...v, maker: e.target.value })} /></Field>
            <Field label="모델"><Input value={v.model} onChange={(e) => setV({ ...v, model: e.target.value })} /></Field>
            <Field label="세부 트림"><Input value={v.trim} onChange={(e) => setV({ ...v, trim: e.target.value })} /></Field>
            <Field label="차종"><Select value={v.body} onChange={(e) => setV({ ...v, body: e.target.value as BodyType })}>{['경차', '세단', 'SUV', 'RV', '수입'].map((b) => <option key={b}>{b}</option>)}</Select></Field>
            <Field label="차량번호"><Input value={v.plate} onChange={(e) => setV({ ...v, plate: e.target.value })} /></Field>
            <Field label="차대번호(VIN)"><Input value={v.vin ?? ''} onChange={(e) => setV({ ...v, vin: e.target.value || undefined })} /></Field>
            <Field label="최초 등록 (YYYY-MM)"><Input value={v.firstRegistered} onChange={(e) => setV({ ...v, firstRegistered: e.target.value })} /></Field>
            <Field label="주행거리 (km)"><Input type="number" value={v.mileage} onChange={(e) => setV({ ...v, mileage: Number(e.target.value) })} /></Field>
            <Field label="연료"><Select value={v.fuel} onChange={(e) => setV({ ...v, fuel: e.target.value as Fuel })}>{['가솔린', '디젤', '하이브리드', '전기', 'LPG'].map((b) => <option key={b}>{b}</option>)}</Select></Field>
            <Field group label="색상"><div className="flex gap-2"><Input value={v.color} onChange={(e) => setV({ ...v, color: e.target.value })} /><input type="color" value={v.colorHex} onChange={(e) => setV({ ...v, colorHex: e.target.value })} className="h-11 w-12 rounded-lg border border-slate-300" /></div></Field>
          </div>
          <Field label="옵션 (쉼표로 구분)"><Input value={v.options.join(', ')} onChange={(e) => setV({ ...v, options: e.target.value.split(',').map((s) => s.trim()).filter(Boolean) })} /></Field>
          <Field label="사고·정비 이력 (한 줄에 하나: 구분|날짜|내용)">
            <Textarea rows={3} value={v.history.map((h) => `${h.kind}|${h.date}|${h.description}`).join('\n')} onChange={(e) => setV({ ...v, history: e.target.value.split('\n').filter(Boolean).map((line) => { const [kind, date, description] = line.split('|'); return { kind: (kind === '사고' ? '사고' : kind === '소유변경' ? '소유변경' : '정비') as '사고', date: date ?? '', description: description ?? '' } }) })} />
          </Field>
          <Field label="사진" hint="실제 운영에서는 여기서 차량 사진을 올리고 순서를 정합니다. 체험 모드는 예시 그림을 씁니다."><Input type="file" multiple accept="image/*" onChange={(e) => setV({ ...v, photoCount: Math.max(1, e.target.files?.length ?? 6) })} /></Field>
        </section>

        <section className="space-y-3">
          <h3 className="font-semibold">공급 조건</h3>
          <div className="grid grid-cols-2 gap-3">
            <Field label="공급업체"><Select value={o.supplierId} onChange={(e) => setO({ ...o, supplierId: e.target.value })}>{d.suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>
            <Field label="공급사 매물번호"><Input value={o.supplierRef} onChange={(e) => setO({ ...o, supplierRef: e.target.value })} /></Field>
            <Field label="차량 공급가격 (원)"><Input type="number" value={o.supplyPrice} onChange={(e) => setO({ ...o, supplyPrice: Number(e.target.value) })} /></Field>
            <Field label="출고 가능일"><Input type="date" value={o.availableFrom} onChange={(e) => setO({ ...o, availableFrom: e.target.value })} /></Field>
            <Field label="배송비 (원)"><Input type="number" value={o.deliveryFee} onChange={(e) => setO({ ...o, deliveryFee: Number(e.target.value) })} /></Field>
            <Field label="초과 주행 요금 (원/km)"><Input type="number" value={o.excessPerKm} onChange={(e) => setO({ ...o, excessPerKm: Number(e.target.value) })} /></Field>
            <Field label="중도해지 위약금 (%)"><Input type="number" value={o.penaltyRate} onChange={(e) => setO({ ...o, penaltyRate: Number(e.target.value) })} /></Field>
            <Field label="만기 인수금 (원, 0=불가)"><Input type="number" value={o.buyoutAvailable ? o.buyoutPrice ?? 0 : 0} onChange={(e) => setO({ ...o, buyoutPrice: Number(e.target.value) || undefined, buyoutAvailable: Number(e.target.value) > 0 })} /></Field>
          </div>
          <Field label="보험 조건"><Input value={o.insurance} onChange={(e) => setO({ ...o, insurance: e.target.value })} /></Field>
          <Field label="정비 조건"><Input value={o.maintenance} onChange={(e) => setO({ ...o, maintenance: e.target.value })} /></Field>
          <Field group label="태그">
            <div className="flex gap-3 text-sm">
              {(['특가', '즉시출고', '추천'] as const).map((t) => (
                <label key={t} className="flex items-center gap-1"><input type="checkbox" checked={o.tags.includes(t)} onChange={(e) => setO({ ...o, tags: e.target.checked ? [...o.tags, t] : o.tags.filter((x) => x !== t) })} className="accent-brand-600" />{t}</label>
              ))}
            </div>
          </Field>

          {canSee(staff.role, 'cost') && (
            <>
              <div className="flex items-center justify-between pt-1">
                <h4 className="text-sm font-semibold">조건별 공급 월 렌트료 (VAT 포함, 원)</h4>
                <button onClick={fillFrom20k} className="text-xs text-brand-700 underline">연 2만km 기준으로 나머지 채우기</button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead><tr><th className="p-1 text-left text-slate-500">기간＼연 주행</th>{kms.map((k) => <th key={k} className="p-1 text-slate-500">{k / 10000}만km</th>)}</tr></thead>
                  <tbody>
                    {terms.map((t) => (
                      <tr key={t}>
                        <td className="p-1 font-medium">{t}개월</td>
                        {kms.map((k) => <td key={k} className="p-1"><input type="number" value={o.prices.find((p) => p.term === t && p.mileage === k)?.supplyRent ?? 0} onChange={(e) => setCell(t, k, Number(e.target.value))} className="w-full rounded-md border border-slate-200 px-1.5 py-1 text-right tabular" /></td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field group label="차량별 마진 (비우면 업체 설정)">
                  <div className="flex gap-2">
                    <Select value={o.marginOverride?.type ?? ''} onChange={(e) => setO({ ...o, marginOverride: e.target.value ? { type: e.target.value as 'rate', value: o.marginOverride?.value ?? 0 } : undefined })} className="max-w-[110px]">
                      <option value="">업체 설정</option><option value="rate">정률 %</option><option value="fixed">정액 원</option>
                    </Select>
                    {o.marginOverride && <Input type="number" value={o.marginOverride.value} onChange={(e) => setO({ ...o, marginOverride: { ...o.marginOverride!, value: Number(e.target.value) } })} />}
                  </div>
                </Field>
                {preview && (
                  <div className="rounded-xl bg-brand-50 p-3 text-sm">
                    <p className="text-xs text-slate-500">기본 조건 ({preview.term}개월·연 {preview.mileage / 10000}만km)</p>
                    <p>공급 {won(preview.supplyRent)} → <b>고객 {won(preview.monthly)}</b></p>
                    <p className="text-xs text-emerald-700">예상 수익 {manwon(preview.expectedProfit)} (계약 1건)</p>
                  </div>
                )}
              </div>
            </>
          )}
        </section>
      </div>
      <div className="mt-6 flex justify-between border-t border-slate-100 pt-4">
        {!isNew ? <Button variant="danger" onClick={() => { if (confirm('이 매물을 삭제할까요? 판매 완료 차량은 삭제 대신 상태를 바꾸세요.')) { deleteOffer(o.id); onClose() } }}>삭제</Button> : <span />}
        <div className="flex gap-2"><Button variant="outline" onClick={onClose}>취소</Button><Button onClick={save}>저장</Button></div>
      </div>
    </Modal>
  )
}
