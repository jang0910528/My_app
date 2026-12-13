import { useState, type ReactNode } from 'react'
import { Badge, Button, Field, Input, Segmented, Select, Textarea } from '../components/ui'
import { dateTime, won } from '../lib/format'
import { penaltyText } from '../lib/pricing'
import { BNK_EXAMPLE } from '../lib/seed'
import { priceHeader, saveSupplier, simulateApiSync, templateHeaders, useStore } from '../lib/store'
import { STD_FIELDS, type PenaltyRule, type Supplier, type SupplierPolicy } from '../lib/types'
import { Modal, PageHead, Table, Td } from './shared'

const TIER: Record<Supplier['tier'], { label: string; desc: string }> = {
  api: { label: 'A · API 자동', desc: '제휴 API로 신규·가격·재고를 주기적으로 자동 수집' },
  excel: { label: 'B · 엑셀', desc: '업체가 보낸 파일을 업체 양식 그대로 일괄 등록' },
  manual: { label: 'C · 수동', desc: '견적서를 보고 차량 관리에서 직접 입력' },
}

const fee = (t: Supplier['commissionType'], v: number, unit = '') => (t === 'rate' ? `${v}%${unit}` : won(v))
const list = (s: string) => s.split(/[,\s/]+/).map((x) => Number(x.replace(/[^0-9.]/g, ''))).filter((x) => !Number.isNaN(x) && x >= 0)

/** 새 공급사는 빈 정책 대신 무난한 예시에서 시작합니다 */
const blankSupplier = (): Supplier => ({
  ...structuredClone(BNK_EXAMPLE),
  id: '',
  name: '',
  policyVerified: false,
  columnMap: {},
  priceColumnPattern: '{term}개월_{k}K',
  amountUnit: '원',
  commissionValue: 0,
  contractUntil: '',
  contactName: '',
  contactPhone: '',
  lastSyncAt: undefined,
})

export default function Suppliers() {
  const d = useStore((x) => x)
  const [edit, setEdit] = useState<Supplier | null>(null)
  const [msg, setMsg] = useState('')
  const unverified = d.suppliers.filter((s) => !s.policyVerified)

  return (
    <>
      <PageHead
        title="공급사 · 조건 정책"
        desc="렌터카사마다 다른 계약 조건·엑셀 양식·중개 수수료를 관리합니다. 매물은 공급사 조건을 그대로 물려받습니다."
        actions={<Button onClick={() => setEdit(blankSupplier())}>+ 공급사 추가</Button>}
      />
      {unverified.length > 0 && (
        <div className="mb-3 rounded-2xl bg-amber-50 p-3 text-sm text-amber-900 ring-1 ring-amber-300">
          <b>실제 조건 확인 필요:</b> {unverified.map((s) => s.name).join(', ')}의 조건 정책은 화면 시연용 예시 값입니다.
          제휴 계약서·조건표를 받아 고친 뒤 "조건 확인 완료"를 켜 주세요. 확인 전 조건이 고객에게 그대로 보입니다.
        </div>
      )}
      {msg && <div className="mb-3 rounded-2xl bg-emerald-50 p-3 text-sm ring-1 ring-emerald-200">{msg}</div>}

      <div className="mb-6 grid gap-3 lg:grid-cols-2">
        {d.suppliers.map((s) => {
          const own = d.offers.filter((o) => o.supplierId === s.id)
          const p = s.policy
          return (
            <div key={s.id} className="rounded-2xl bg-white p-4 ring-1 ring-slate-200/70">
              <div className="mb-2 flex flex-wrap items-center gap-1.5">
                <p className="mr-1 text-lg font-bold">{s.name}</p>
                <Badge tone={s.tier === 'api' ? 'brand' : s.tier === 'excel' ? 'blue' : 'slate'}>{TIER[s.tier].label}</Badge>
                {s.policyVerified ? <Badge tone="green">조건 확인 {s.policyCheckedAt}</Badge> : <Badge tone="amber">예시 값 · 확인 필요</Badge>}
                {!s.active && <Badge tone="red">중지</Badge>}
              </div>
              <dl className="grid grid-cols-[110px_1fr] gap-x-3 gap-y-1 text-sm">
                <Dt>계약기간</Dt><dd>{p.terms.join(' / ')}개월</dd>
                <Dt>약정거리</Dt><dd>{p.mileages.map((k) => `${k / 10000}만`).join(' / ')} km</dd>
                <Dt>보증금</Dt><dd>{p.deposit.mode === 'rate' ? `차량가 ${p.deposit.options.join('/')}%` : p.deposit.options.map((x) => `${x / 10000}만`).join('/')} · 렌트료 반영 {p.depositYield}%</dd>
                <Dt>선납금</Dt><dd>{p.prepayRates.length ? `${p.prepayRates.join('/')}%` : '불가'}</dd>
                <Dt>심사</Dt><dd>{p.screening} · 서류 {p.requiredDocs.length}종</dd>
                <Dt>자격</Dt><dd>만 {p.minAge}세 · 면허 {p.minLicenseYears}년 이상</dd>
                <Dt>정비</Dt><dd>{p.maintenanceIncluded ? '포함' : '미포함'} · 초과 {won(p.excessPerKm)}/km</dd>
                <Dt>위약금</Dt><dd>{penaltyText(p.penalty)}</dd>
                <Dt>만기 인수</Dt><dd>{{ none: '불가', fixed: '확정 인수금', negotiable: '협의' }[p.buyout]}</dd>
                <Dt>계약</Dt><dd>{p.contractMethod}</dd>
                <Dt>중개 수수료</Dt><dd className="font-semibold text-emerald-700">{fee(s.commissionType, s.commissionValue, ' (계약 총액)')}{s.markupValue ? ` + 가산 ${fee(s.markupType, s.markupValue)}` : ''}</dd>
                <Dt>엑셀 양식</Dt><dd>열 {Object.keys(s.columnMap).length}개 매칭 · 금액 {s.amountUnit} · <code className="text-xs">{s.priceColumnPattern}</code></dd>
                <Dt>매물</Dt><dd>판매중 {own.filter((o) => o.status === 'available').length} / 전체 {own.length} · 수집 {s.lastSyncAt ? dateTime(s.lastSyncAt) : '-'}</dd>
              </dl>
              <div className="mt-3 flex gap-1.5">
                <Button size="sm" variant="outline" onClick={() => setEdit(structuredClone(s))}>조건·양식 수정</Button>
                {s.tier === 'api' && (
                  <Button size="sm" variant="secondary" onClick={() => { const r = simulateApiSync(s.id); setMsg(`${s.name} 자동 수집 완료: 신규 ${r.log.created}, 변경 ${r.log.updated}, 비노출 ${r.log.hidden}, 중복 ${r.log.duplicates}`) }}>지금 수집</Button>
                )}
              </div>
            </div>
          )
        })}
      </div>

      <h2 className="mb-2 text-lg font-bold">연동 기록</h2>
      <Table head={['시각', '공급사', '방식', '신규', '변경', '비노출', '중복', '오류']} empty={d.syncLogs.length === 0}>
        {d.syncLogs.slice(0, 30).map((l) => (
          <tr key={l.id} className={l.errors.length ? 'bg-amber-50/50' : ''}>
            <Td className="text-xs">{dateTime(l.at)}</Td>
            <Td>{d.suppliers.find((s) => s.id === l.supplierId)?.name}</Td>
            <Td>{l.source}</Td>
            <Td>{l.created}</Td><Td>{l.updated}</Td><Td>{l.hidden}</Td><Td>{l.duplicates}</Td>
            <Td className="max-w-md whitespace-normal text-xs text-red-700">{l.errors.join(' / ')}</Td>
          </tr>
        ))}
      </Table>

      {edit && <SupplierEditor s={edit} onChange={setEdit} onClose={() => setEdit(null)} />}
    </>
  )
}

const Dt = ({ children }: { children: ReactNode }) => <dt className="text-slate-500">{children}</dt>

function SupplierEditor({ s, onChange, onClose }: { s: Supplier; onChange: (s: Supplier) => void; onClose: () => void }) {
  const [tab, setTab] = useState<'기본·수수료' | '계약 조건' | '엑셀 양식'>('계약 조건')
  const p = s.policy
  const setP = (patch: Partial<SupplierPolicy>) => onChange({ ...s, policy: { ...p, ...patch } })

  return (
    <Modal open wide onClose={onClose} title={s.id ? `${s.name} 조건·양식` : '공급사 추가'}>
      <div className="mb-4"><Segmented value={tab} options={['기본·수수료', '계약 조건', '엑셀 양식'] as const as unknown as ('기본·수수료' | '계약 조건' | '엑셀 양식')[]} onChange={setTab} /></div>

      {tab === '기본·수수료' && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="업체명"><Input value={s.name} onChange={(e) => onChange({ ...s, name: e.target.value })} /></Field>
          <Field label="연동 방식" hint={TIER[s.tier].desc}>
            <Select value={s.tier} onChange={(e) => onChange({ ...s, tier: e.target.value as Supplier['tier'] })}>{Object.entries(TIER).map(([k, t]) => <option key={k} value={k}>{t.label}</option>)}</Select>
          </Field>
          <Field label="중개 수수료 방식"><Select value={s.commissionType} onChange={(e) => onChange({ ...s, commissionType: e.target.value as 'rate' })}><option value="rate">정률 (계약 총액 %)</option><option value="fixed">정액 (원/건)</option></Select></Field>
          <Field label="수수료 값"><Input type="number" value={s.commissionValue} onChange={(e) => onChange({ ...s, commissionValue: Number(e.target.value) })} /></Field>
          <Field label="고객 가산 방식" hint="다시타가 렌트료에 더하는 금액. 보통 0 (공급사 금액 그대로)"><Select value={s.markupType} onChange={(e) => onChange({ ...s, markupType: e.target.value as 'rate' })}><option value="fixed">정액 (원/월)</option><option value="rate">정률 (%)</option></Select></Field>
          <Field label="가산 값"><Input type="number" value={s.markupValue} onChange={(e) => onChange({ ...s, markupValue: Number(e.target.value) })} /></Field>
          <Field label="담당자"><Input value={s.contactName ?? ''} onChange={(e) => onChange({ ...s, contactName: e.target.value })} /></Field>
          <Field label="연락처"><Input value={s.contactPhone ?? ''} onChange={(e) => onChange({ ...s, contactPhone: e.target.value })} /></Field>
          <Field label="제휴 계약 만료일"><Input type="date" value={s.contractUntil} onChange={(e) => onChange({ ...s, contractUntil: e.target.value })} /></Field>
          <div className="space-y-2 pt-6 text-sm">
            <label className="flex items-center gap-2"><input type="checkbox" checked={s.photoRightsConfirmed} onChange={(e) => onChange({ ...s, photoRightsConfirmed: e.target.checked })} className="accent-brand-600" />차량 정보·사진 사용 권한을 계약서로 확인함</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={s.active} onChange={(e) => onChange({ ...s, active: e.target.checked })} className="accent-brand-600" />활성 (끄면 이 업체 매물 전체 비노출)</label>
          </div>
        </div>
      )}

      {tab === '계약 조건' && (
        <div className="space-y-4">
          <p className="rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600">이 조건이 이 공급사 모든 매물의 상세 화면·견적·신청 자격·필요 서류에 그대로 쓰입니다. 특정 차량만 다르면 차량 관리에서 "차량별 예외"로 덮어쓰세요.</p>
          <Group title="가격 계산">
            <Field label="계약기간 (개월, 쉼표 구분)"><Input defaultValue={p.terms.join(', ')} onBlur={(e) => setP({ terms: list(e.target.value) })} /></Field>
            <Field label="약정거리 (km, 쉼표 구분)"><Input defaultValue={p.mileages.join(', ')} onBlur={(e) => setP({ mileages: list(e.target.value) })} /></Field>
            <Field label="보증금 방식"><Select value={p.deposit.mode} onChange={(e) => setP({ deposit: { ...p.deposit, mode: e.target.value as 'rate' } })}><option value="rate">차량가 대비 %</option><option value="amount">금액 (원)</option></Select></Field>
            <Field label={`보증금 선택지 (${p.deposit.mode === 'rate' ? '%' : '원'})`}><Input key={p.deposit.mode} defaultValue={p.deposit.options.join(', ')} onBlur={(e) => setP({ deposit: { ...p.deposit, options: list(e.target.value) } })} /></Field>
            <Field label="보증금 렌트료 반영 이율 (연 %)" hint="0이면 보증금을 내도 렌트료가 같습니다"><Input type="number" step="0.1" value={p.depositYield} onChange={(e) => setP({ depositYield: Number(e.target.value) })} /></Field>
            <Field label="선납금 선택지 (%)" hint="비우면 선납 불가"><Input defaultValue={p.prepayRates.join(', ')} onBlur={(e) => setP({ prepayRates: list(e.target.value) })} /></Field>
            <Field label="렌트료 끝자리 단위"><Select value={p.roundUnit} onChange={(e) => setP({ roundUnit: Number(e.target.value) as 100 })}><option value={10}>10원</option><option value={100}>100원</option><option value={1000}>1,000원</option></Select></Field>
            <Field label="가격 VAT"><Select value={p.vatIncluded ? 'y' : 'n'} onChange={(e) => setP({ vatIncluded: e.target.value === 'y' })}><option value="y">포함</option><option value="n">별도</option></Select></Field>
          </Group>
          <Group title="심사·자격">
            <Field label="심사 방식"><Select value={p.screening} onChange={(e) => setP({ screening: e.target.value as SupplierPolicy['screening'] })}><option>신용심사</option><option>간편심사</option><option>무심사</option></Select></Field>
            <Field label="심사 안내"><Input value={p.screeningNote} onChange={(e) => setP({ screeningNote: e.target.value })} /></Field>
            <Field label="최저 연령 (만)"><Input type="number" value={p.minAge} onChange={(e) => setP({ minAge: Number(e.target.value) })} /></Field>
            <Field label="면허 취득 (년 이상)"><Input type="number" value={p.minLicenseYears} onChange={(e) => setP({ minLicenseYears: Number(e.target.value) })} /></Field>
            <Field label="운전자 범위"><Input value={p.driverScope} onChange={(e) => setP({ driverScope: e.target.value })} /></Field>
            <Field label="필요 서류 (한 줄에 하나)"><Textarea rows={3} defaultValue={p.requiredDocs.join('\n')} onBlur={(e) => setP({ requiredDocs: e.target.value.split('\n').map((x) => x.trim()).filter(Boolean) })} /></Field>
          </Group>
          <Group title="보험·정비·위약금">
            <Field label="보험"><Input value={p.insurance} onChange={(e) => setP({ insurance: e.target.value })} /></Field>
            <Field label="정비 내용"><Input value={p.maintenance} onChange={(e) => setP({ maintenance: e.target.value })} /></Field>
            <Field label="정비 포함 여부"><Select value={p.maintenanceIncluded ? 'y' : 'n'} onChange={(e) => setP({ maintenanceIncluded: e.target.value === 'y' })}><option value="y">포함</option><option value="n">미포함</option></Select></Field>
            <Field label="초과 주행 요금 (원/km)"><Input type="number" value={p.excessPerKm} onChange={(e) => setP({ excessPerKm: Number(e.target.value) })} /></Field>
            <PenaltyEditor rule={p.penalty} onChange={(penalty) => setP({ penalty })} />
          </Group>
          <Group title="계약·출고·만기">
            <Field label="계약 방법 (공급사가 체결)"><Input value={p.contractMethod} onChange={(e) => setP({ contractMethod: e.target.value })} /></Field>
            <Field label="공급사 계약 페이지 주소 (선택)"><Input value={p.contractUrl ?? ''} onChange={(e) => setP({ contractUrl: e.target.value || undefined })} placeholder="https://" /></Field>
            <Field label="배송비 (원)"><Input type="number" value={p.deliveryFee} onChange={(e) => setP({ deliveryFee: Number(e.target.value) })} /></Field>
            <Field label="배송 안내"><Input value={p.deliveryNote} onChange={(e) => setP({ deliveryNote: e.target.value })} /></Field>
            <Field label="만기 인수"><Select value={p.buyout} onChange={(e) => setP({ buyout: e.target.value as SupplierPolicy['buyout'] })}><option value="fixed">확정 인수금 (매물별 금액)</option><option value="negotiable">만기 시 협의</option><option value="none">인수 불가</option></Select></Field>
            <Field label="인수 안내"><Input value={p.buyoutNote} onChange={(e) => setP({ buyoutNote: e.target.value })} /></Field>
            <Field label="반납 안내"><Input value={p.returnNote} onChange={(e) => setP({ returnNote: e.target.value })} /></Field>
          </Group>
          <label className={`flex items-start gap-2 rounded-xl p-3 text-sm ring-1 ${s.policyVerified ? 'bg-emerald-50 ring-emerald-200' : 'bg-amber-50 ring-amber-300'}`}>
            <input type="checkbox" checked={s.policyVerified} onChange={(e) => onChange({ ...s, policyVerified: e.target.checked, policyCheckedAt: e.target.checked ? new Date().toISOString().slice(0, 10) : undefined })} className="mt-0.5 accent-brand-600" />
            <span><b>조건 확인 완료</b> — 위 조건을 {s.name || '공급사'}의 제휴 계약서·최신 조건표와 대조했습니다.</span>
          </label>
        </div>
      )}

      {tab === '엑셀 양식' && <ColumnMapEditor s={s} onChange={onChange} />}

      <div className="mt-5 flex justify-end gap-2 border-t border-slate-100 pt-4">
        <Button variant="outline" onClick={onClose}>취소</Button>
        <Button onClick={() => { if (!s.name) return alert('업체명을 입력하세요'); if (!s.policy.terms.length || !s.policy.mileages.length || !s.policy.deposit.options.length) return alert('계약기간·약정거리·보증금 선택지를 하나 이상 넣으세요'); saveSupplier(s); onClose() }}>저장</Button>
      </div>
    </Modal>
  )
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-bold">{title}</legend>
      <div className="grid gap-3 sm:grid-cols-2">{children}</div>
    </fieldset>
  )
}

function PenaltyEditor({ rule, onChange }: { rule: PenaltyRule; onChange: (r: PenaltyRule) => void }) {
  return (
    <Field group label="중도해지 위약금" hint={penaltyText(rule)}>
      <div className="flex gap-2">
        <Select
          value={rule.kind}
          onChange={(e) => {
            const k = e.target.value as PenaltyRule['kind']
            onChange(k === 'remainRate' ? { kind: k, rate: 30 } : k === 'months' ? { kind: k, months: 3 } : { kind: k, tiers: [{ untilMonth: 12, rate: 40 }, { untilMonth: 999, rate: 20 }] })
          }}
          className="max-w-[160px]"
        >
          <option value="remainRate">잔여 렌트료 %</option>
          <option value="tiered">이용 기간별 %</option>
          <option value="months">월 렌트료 n개월분</option>
        </Select>
        {rule.kind === 'remainRate' && <Input type="number" value={rule.rate} onChange={(e) => onChange({ ...rule, rate: Number(e.target.value) })} />}
        {rule.kind === 'months' && <Input type="number" value={rule.months} onChange={(e) => onChange({ ...rule, months: Number(e.target.value) })} />}
        {rule.kind === 'tiered' && (
          <Input
            defaultValue={rule.tiers.map((t) => `${t.untilMonth >= 999 ? '만기' : t.untilMonth}:${t.rate}`).join(', ')}
            onBlur={(e) =>
              onChange({
                kind: 'tiered',
                tiers: e.target.value.split(',').map((x) => { const [m, r] = x.split(':'); return { untilMonth: m.trim() === '만기' ? 999 : Number(m), rate: Number(r) } }).filter((t) => t.rate >= 0 && t.untilMonth > 0),
              })
            }
            placeholder="12:40, 24:30, 만기:20"
          />
        )}
      </div>
    </Field>
  )
}

function ColumnMapEditor({ s, onChange }: { s: Supplier; onChange: (s: Supplier) => void }) {
  const t0 = s.policy.terms[0]
  const k0 = s.policy.mileages[0]
  return (
    <div className="space-y-4">
      <p className="rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600">
        {s.name || '공급사'}가 보내는 엑셀의 머리글을 그대로 적어 주세요. 파일을 고치지 않고 그대로 올릴 수 있습니다. 비워 두면 다시타 표준 이름으로 찾습니다.
      </p>
      <div className="grid gap-x-4 gap-y-2 sm:grid-cols-3">
        {STD_FIELDS.map((f) => (
          <label key={f} className="flex items-center gap-2 text-sm">
            <span className="w-24 shrink-0 text-slate-500">{f}</span>
            <Input value={s.columnMap[f] ?? ''} onChange={(e) => onChange({ ...s, columnMap: { ...s.columnMap, [f]: e.target.value || undefined } })} placeholder={f} className="h-9" />
          </label>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="렌트료 열 이름 규칙" hint={`{term}=개월, {km}=km, {k}=천km, {man}=만km → 예: "${priceHeader(s, t0, k0)}"`}>
          <Input value={s.priceColumnPattern} onChange={(e) => onChange({ ...s, priceColumnPattern: e.target.value })} />
        </Field>
        <Field label="업체 자료 금액 단위" hint="차량가·인수금·렌트료에 적용">
          <Select value={s.amountUnit} onChange={(e) => onChange({ ...s, amountUnit: e.target.value as Supplier['amountUnit'] })}><option>원</option><option>천원</option><option>만원</option></Select>
        </Field>
      </div>
      <div>
        <p className="mb-1 text-sm font-semibold">이 업체 양식 머리글 ({templateHeaders(s).length}열)</p>
        <p className="rounded-xl bg-slate-50 p-3 font-mono text-[11px] leading-relaxed text-slate-600">{templateHeaders(s).join(' | ')}</p>
      </div>
    </div>
  )
}
