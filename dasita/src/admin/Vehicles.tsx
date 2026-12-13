import { useState } from 'react'
import { Badge, Button, Field, Input, Select, Textarea } from '../components/ui'
import { manwon, regLabel, won } from '../lib/format'
import { calcQuote, defaultInputFor, depositMonthsFor, originOf, policyOf } from '../lib/pricing'
import { deleteOffer, newIds, saveVehicleOffer, setOfferStatus, useStore } from '../lib/store'
import type { BodyType, Fuel, Offer, Origin, PriceCell, Supplier, SupplierPolicy, Vehicle } from '../lib/types'
import { canSee, Modal, PageHead, Table, Td, useStaff } from './shared'

const STATUS_LABEL: Record<Offer['status'], string> = { available: '판매중', reserved: '계약대기', sold: '판매완료', hidden: '숨김' }
/** 공급사 정책의 기간 × 약정거리로 가격표 칸을 만들고, 이미 있는 금액은 유지 */
const gridFor = (s: Supplier, prev: PriceCell[] = []): PriceCell[] =>
  s.policy.terms.flatMap((term) =>
    s.policy.mileages.flatMap((mileage) =>
      s.policy.deposits.map((d) => ({ term, mileage, deposit: d.code, supplyRent: prev.find((p) => p.term === term && p.mileage === mileage && p.deposit === d.code)?.supplyRent ?? 0 })),
    ),
  )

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
    const prices = gridFor(d.suppliers[0])
    setEditing({
      v: { id: vehicleId, plate: '', maker: '현대', model: '', trim: '', body: '세단', firstRegistered: `${new Date().getFullYear() - 2}-01`, year: new Date().getFullYear() - 2, mileage: 0, fuel: '가솔린', color: '흰색', colorHex: '#f1f5f9', options: [], photoCount: 6, history: [] },
      o: { id: offerId, vehicleId, supplierId: d.suppliers[0].id, supplierRef: '', supplyPrice: 0, prices, availableFrom: now.slice(0, 10), status: 'available', tags: [], createdAt: now, updatedAt: now },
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
          <option value="">전체 공급사</option>
          {d.suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </Select>
        <Select value={status} onChange={(e) => setStatus(e.target.value as Offer['status'])} className="max-w-[150px]">
          <option value="">전체 상태</option>
          {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </Select>
      </div>
      <Table head={['차량', '공급사', '등록', '주행', '고객 렌트료', ...(showCost ? ['중개 수수료'] : []), '예외 조건', '태그', '상태', '수정일', '']} empty={rows.length === 0}>
        {rows.map(({ o, v, s }) => {
          const qt = calcQuote(o, s, d.promotions, defaultInputFor(o, policyOf(o, s)), undefined, v ? originOf(v) : undefined)
          return (
            <tr key={o.id} className="hover:bg-slate-50">
              <Td><p className="font-semibold">{v.maker} {v.model}</p><p className="text-xs text-slate-500">{v.plate} · {o.supplierRef}</p></Td>
              <Td>{s.name}</Td>
              <Td>{regLabel(v.firstRegistered)}</Td>
              <Td className="tabular">{v.mileage.toLocaleString()}km</Td>
              <Td className="tabular font-semibold">{won(qt.monthly)}{qt.discount > 0 && <span className="ml-1 text-xs text-orange-600">공급사 할인</span>}{qt.markup > 0 && <span className="ml-1 text-xs text-slate-500">가산 {won(qt.markup)}</span>}</Td>
              {showCost && <Td className="tabular text-emerald-700">{won(qt.commission)}</Td>}
              <Td className="text-xs text-slate-500">{o.policyOverride ? Object.keys(o.policyOverride).length + '개' : '-'}</Td>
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
  const sup = d.suppliers.find((s) => s.id === o.supplierId)!
  const grid = gridFor(sup, o.prices)
  const terms = sup.policy.terms
  const kms = sup.policy.mileages
  const filled = grid.filter((p) => p.supplyRent > 0)
  const pol = policyOf(o, sup)
  const preview = filled.length ? calcQuote({ ...o, prices: filled }, sup, d.promotions, defaultInputFor({ ...o, prices: filled }, pol), undefined, originOf(v)) : null
  const ov = o.policyOverride ?? {}
  const setOv = <K extends keyof SupplierPolicy>(k: K, val: SupplierPolicy[K] | undefined) => {
    const next: Partial<SupplierPolicy> = { ...ov }
    if (val === undefined || val === '') delete next[k]
    else next[k] = val
    setO({ ...o, policyOverride: Object.keys(next).length ? next : undefined })
  }
  const numOv = (k: 'minAge' | 'excessPerKm' | 'deliveryFee') => (e: React.ChangeEvent<HTMLInputElement>) => setOv(k, e.target.value === '' ? undefined : Number(e.target.value))

  const setCell = (term: number, mileage: number, dep: string, val: number) =>
    setO({ ...o, prices: grid.map((p) => (p.term === term && p.mileage === mileage && p.deposit === dep ? { ...p, supplyRent: val } : p)) })
  const save = () => {
    if (!v.model || !v.plate) return alert('모델과 차량번호를 입력하세요')
    if (!filled.length) return alert('공급사 렌트료를 한 칸 이상 입력하세요')
    saveVehicleOffer({ ...v, year: Number(v.firstRegistered.slice(0, 4)) }, { ...o, prices: filled })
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
            <Field label="국산/수입" hint="보증금 기준이 다를 때 씀">
              <Select value={v.origin ?? ''} onChange={(e) => setV({ ...v, origin: (e.target.value || undefined) as Origin | undefined })}>
                <option value="">제조사로 자동 ({originOf({ ...v, origin: undefined })})</option><option>국산</option><option>수입</option>
              </Select>
            </Field>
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
          <h3 className="font-semibold">공급사 매물</h3>
          <div className="grid grid-cols-2 gap-3">
            <Field label="공급사" hint="바꾸면 그 공급사 조건·가격표 모양으로 바뀝니다"><Select value={o.supplierId} onChange={(e) => setO({ ...o, supplierId: e.target.value })}>{d.suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>
            <Field label="공급사 매물번호"><Input value={o.supplierRef} onChange={(e) => setO({ ...o, supplierRef: e.target.value })} /></Field>
            {sup.policy.deposits.some((d) => d.months) ? (
              <Field label="보증금 개월 수 (예외)" hint={`비우면 ${sup.name} 기준: ${originOf(v)}차 ${depositMonthsFor(sup.policy.deposits.find((d) => d.months)!, { ...o, depositMonths: undefined }, originOf(v))}개월`}>
                <Input type="number" value={o.depositMonths ?? ''} placeholder="기준 따름" onChange={(e) => setO({ ...o, depositMonths: Number(e.target.value) || undefined })} />
              </Field>
            ) : <span />}
            <Field label="차량가격 (원)" hint="보증금 비율 계산 기준"><Input type="number" value={o.supplyPrice} onChange={(e) => setO({ ...o, supplyPrice: Number(e.target.value) })} /></Field>
            <Field label="출고 가능일"><Input type="date" value={o.availableFrom} onChange={(e) => setO({ ...o, availableFrom: e.target.value })} /></Field>
            <Field label="공급사 원본 링크"><Input value={o.sourceUrl ?? ''} onChange={(e) => setO({ ...o, sourceUrl: e.target.value || undefined })} placeholder="https://" /></Field>
            {pol.buyout === 'fixed' && <Field label="만기 인수금 (36개월 기준, 원)"><Input type="number" value={o.buyoutPrice ?? 0} onChange={(e) => setO({ ...o, buyoutPrice: Number(e.target.value) || undefined })} /></Field>}
          </div>

          <div className="rounded-xl bg-slate-50 p-3">
            <p className="text-sm font-semibold">차량별 예외 조건 <span className="font-normal text-slate-500">— 비우면 {sup.name} 정책 그대로</span></p>
            <div className="mt-2 grid grid-cols-2 gap-3">
              <Field label="최저 연령"><Input type="number" value={ov.minAge ?? ''} placeholder={`정책: 만 ${sup.policy.minAge}세`} onChange={numOv('minAge')} /></Field>
              <Field label="초과 주행 (원/km)"><Input type="number" value={ov.excessPerKm ?? ''} placeholder={`정책: ${sup.policy.excessPerKm}`} onChange={numOv('excessPerKm')} /></Field>
              <Field label="배송비 (원)"><Input type="number" value={ov.deliveryFee ?? ''} placeholder={`정책: ${sup.policy.deliveryFee}`} onChange={numOv('deliveryFee')} /></Field>
              <Field label="만기 인수">
                <Select value={ov.buyout ?? ''} onChange={(e) => setOv('buyout', (e.target.value || undefined) as SupplierPolicy['buyout'] | undefined)}>
                  <option value="">정책 ({{ none: '불가', fixed: '확정', negotiable: '협의' }[sup.policy.buyout]})</option>
                  <option value="fixed">확정 인수금</option><option value="negotiable">협의</option><option value="none">불가</option>
                </Select>
              </Field>
              <Field label="정비 포함">
                <Select value={ov.maintenanceIncluded === undefined ? '' : ov.maintenanceIncluded ? 'y' : 'n'} onChange={(e) => setOv('maintenanceIncluded', e.target.value === '' ? undefined : e.target.value === 'y')}>
                  <option value="">정책 ({sup.policy.maintenanceIncluded ? '포함' : '미포함'})</option><option value="y">포함</option><option value="n">미포함</option>
                </Select>
              </Field>
              <Field label="정비 내용"><Input value={ov.maintenance ?? ''} placeholder={sup.policy.maintenance} onChange={(e) => setOv('maintenance', e.target.value || undefined)} /></Field>
            </div>
            <Field label="보험"><Input value={ov.insurance ?? ''} placeholder={sup.policy.insurance} onChange={(e) => setOv('insurance', e.target.value || undefined)} /></Field>
          </div>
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
                <h4 className="text-sm font-semibold">{sup.name} 월 렌트료표 (VAT {sup.policy.vatIncluded ? '포함' : '별도'}, 원)</h4>
                <span className="text-xs text-slate-500">빈 칸(0)은 그 조건 없음</span>
              </div>
              {sup.policy.deposits.map((dep) => (
                <div key={dep.code} className="overflow-x-auto">
                  <p className="mb-1 text-xs font-semibold text-slate-600">{dep.label}</p>
                  <table className="w-full text-xs">
                    <thead><tr><th className="p-1 text-left text-slate-500">기간＼연 주행</th>{kms.map((k) => <th key={k} className="p-1 text-slate-500">{k / 10000}만km</th>)}</tr></thead>
                    <tbody>
                      {terms.map((t) => (
                        <tr key={t}>
                          <td className="p-1 font-medium">{t}개월</td>
                          {kms.map((k) => <td key={k} className="p-1"><input type="number" aria-label={`${t}개월 ${k}km ${dep.label}`} value={grid.find((p) => p.term === t && p.mileage === k && p.deposit === dep.code)?.supplyRent ?? 0} onChange={(e) => setCell(t, k, dep.code, Number(e.target.value))} className="w-full rounded-md border border-slate-200 px-1.5 py-1 text-right tabular" /></td>)}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ))}
              <div className="grid grid-cols-2 gap-3">
                <Field group label="차량별 가산액 (보통 비움 = 공급사 금액 그대로)">
                  <div className="flex gap-2">
                    <Select value={o.markupOverride?.type ?? ''} onChange={(e) => setO({ ...o, markupOverride: e.target.value ? { type: e.target.value as 'rate', value: o.markupOverride?.value ?? 0 } : undefined })} className="max-w-[110px]">
                      <option value="">공급사 설정</option><option value="fixed">정액 원</option><option value="rate">정률 %</option>
                    </Select>
                    {o.markupOverride && <Input type="number" value={o.markupOverride.value} onChange={(e) => setO({ ...o, markupOverride: { ...o.markupOverride!, value: Number(e.target.value) } })} />}
                  </div>
                </Field>
                {preview && (
                  <div className="rounded-xl bg-brand-50 p-3 text-sm">
                    <p className="text-xs text-slate-500">기본 조건 ({preview.term}개월·연 {preview.mileage / 10000}만km·{preview.depositLabel})</p>
                    <p>{sup.name} {won(preview.supplyRent)} → <b>고객 {won(preview.monthly)}</b></p>
                    <p className="text-xs text-emerald-700">중개 수수료 {manwon(preview.commission)}{preview.markup > 0 && ` + 가산 ${manwon(preview.markup * preview.term)}`} (계약 1건)</p>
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
