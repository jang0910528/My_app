import { useState, type ReactNode } from 'react'
import { Badge, Button, Field, Input, Segmented, Select, Textarea } from '../components/ui'
import { dateTime, won } from '../lib/format'
import { depositRuleText, penaltyText } from '../lib/pricing'
import { BNK_EXAMPLE } from '../lib/seed'
import { priceHeader, saveSupplier, templateHeaders, useStore } from '../lib/store'
import { STD_FIELDS, type DepositOption, type PenaltyRule, type Supplier, type SupplierPolicy } from '../lib/types'
import { Modal, PageHead, Table, Td } from './shared'

const TIER: Record<Supplier['tier'], { label: string; desc: string }> = {
  excel: { label: '엑셀', desc: '업체가 보낸 파일을 업체 양식 그대로 일괄 등록 (API 연동은 받지 않음)' },
  manual: { label: '수동', desc: '견적서를 보고 차량 관리에서 직접 입력' },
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
  priceColumnPattern: '{term}개월_{k}K_{dep}',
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

      <div className="mb-6 grid gap-3 lg:grid-cols-2">
        {d.suppliers.map((s) => {
          const own = d.offers.filter((o) => o.supplierId === s.id)
          const p = s.policy
          return (
            <div key={s.id} className="rounded-2xl bg-white p-4 ring-1 ring-slate-200/70">
              <div className="mb-2 flex flex-wrap items-center gap-1.5">
                <p className="mr-1 text-lg font-bold">{s.name}</p>
                <Badge tone={s.tier === 'excel' ? 'blue' : 'slate'}>{TIER[s.tier].label}</Badge>
                {s.policyVerified ? <Badge tone="green">조건 확인 {s.policyCheckedAt}</Badge> : <Badge tone="amber">예시 값 · 확인 필요</Badge>}
                {!s.active && <Badge tone="red">중지</Badge>}
              </div>
              <dl className="grid grid-cols-[110px_1fr] gap-x-3 gap-y-1 text-sm">
                <Dt>계약기간</Dt><dd>{p.terms.join(' / ')}개월</dd>
                <Dt>약정거리</Dt><dd>{p.mileages.map((k) => `${k / 10000}만`).join(' / ')} km</dd>
                <Dt>보증금</Dt><dd>{p.deposits.map((x) => (x.months ? `${x.label} (${depositRuleText(x)})` : x.rate !== undefined ? `${x.label}` : x.label)).join(' / ')}</dd>
                <Dt>렌트료표</Dt><dd>{p.terms.length} × {p.mileages.length} × {p.deposits.length} = {p.terms.length * p.mileages.length * p.deposits.length}칸 고정 금액</dd>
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
              {p.deposits.some((x) => x.months) && <DepositQuickEdit supplier={s} />}
              {!!s.changeLog?.length && (
                <details className="mt-3 text-sm">
                  <summary className="cursor-pointer text-slate-600">조건 변경 기록 {s.changeLog.length}건</summary>
                  <ul className="mt-1 space-y-0.5 text-xs text-slate-600">
                    {s.changeLog.slice(0, 10).map((l, k) => <li key={k}><span className="text-slate-400">{dateTime(l.at)}</span> · {l.text}</li>)}
                  </ul>
                </details>
              )}
              <div className="mt-3 flex gap-1.5">
                <Button size="sm" variant="outline" onClick={() => setEdit(structuredClone(s))}>조건·양식 수정</Button>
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
          <Group title="렌트료표 기준 (공급사가 칸마다 고정 금액을 줌)">
            <Field label="계약기간 (개월, 쉼표 구분)"><Input defaultValue={p.terms.join(', ')} onBlur={(e) => setP({ terms: list(e.target.value) })} /></Field>
            <Field label="약정거리 (km, 쉼표 구분)"><Input defaultValue={p.mileages.join(', ')} onBlur={(e) => setP({ mileages: list(e.target.value) })} /></Field>
            <DepositEditor options={p.deposits} onChange={(deposits) => setP({ deposits })} />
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
        <Button onClick={() => { if (!s.name) return alert('업체명을 입력하세요'); if (!s.policy.terms.length || !s.policy.mileages.length || !s.policy.deposits.length) return alert('계약기간·약정거리·보증금 선택지를 하나 이상 넣으세요'); saveSupplier(s); onClose() }}>저장</Button>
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

/** 보증금 선택지: 한 줄에 "code | 이름 | 금액(원, 선택)" */
function DepositEditor({ options, onChange }: { options: DepositOption[]; onChange: (o: DepositOption[]) => void }) {
  const val = (d: DepositOption) => (d.months ? `국산 ${d.months.domestic} / 수입 ${d.months.imported}개월` : d.rate !== undefined ? `${d.rate}%` : String(d.amount ?? 0))
  const text = options.map((d) => [d.code, d.label, val(d)].join(' | ')).join('\n')
  const parse = (code: string, label: string, v = ''): DepositOption => {
    const base = { code, label: label || code }
    const byOrigin = v.match(/국산\D*(\d+)\D+수입\D*(\d+)/)
    if (byOrigin) return { ...base, months: { domestic: Number(byOrigin[1]), imported: Number(byOrigin[2]) } }
    const one = v.match(/^(\d+)\s*개월/)
    if (one) return { ...base, months: { domestic: Number(one[1]), imported: Number(one[1]) } }
    if (v.includes('%')) return { ...base, rate: Number(v.replace(/[^0-9.]/g, '')) }
    return { ...base, amount: Number(v.replace(/[^0-9]/g, '')) || 0 }
  }
  return (
    <Field label="보증금 선택지 (한 줄에: 열 이름 code | 고객에게 보일 이름 | 보증금 기준)" hint="기준: 금액(예: 0) · 차량가 비율(예: 20%) · 월 렌트료 개월분(예: 국산 2 / 수입 4개월, 차량별 예외는 '보증금개월' 열). 렌트료는 선택지마다 공급사 금액 그대로.">
      <Textarea
        key={text}
        rows={3}
        defaultValue={text}
        onBlur={(e) =>
          onChange(
            e.target.value.split('\n').map((line) => line.split('|').map((x) => x.trim())).filter(([c]) => c).map(([code, label, v]) => parse(code, label, v)),
          )
        }
      />
    </Field>
  )
}

/** 보증금 개월 수 바로 고치기 — 렌터카사가 기준을 바꾸면 여기서 숫자만 바꾸면 모든 매물에 즉시 반영 */
function DepositQuickEdit({ supplier }: { supplier: Supplier }) {
  const opt = supplier.policy.deposits.find((x) => x.months)!
  const [m, setM] = useState(opt.months!)
  const changed = m.domestic !== opt.months!.domestic || m.imported !== opt.months!.imported
  const apply = () =>
    saveSupplier({ ...supplier, policy: { ...supplier.policy, deposits: supplier.policy.deposits.map((x) => (x.code === opt.code ? { ...x, months: m } : x)) } })
  const num = (k: 'domestic' | 'imported') => (
    <input type="number" min={0} max={24} value={m[k]} onChange={(e) => setM({ ...m, [k]: Math.max(0, Number(e.target.value)) })} className="w-14 rounded-lg border border-slate-300 px-2 py-1 text-center text-sm" />
  )
  return (
    <div className="mt-3 rounded-xl bg-brand-50 px-3 py-2.5">
      <p className="text-xs font-semibold text-brand-700">보증금 기준 (월 렌트료 × 개월) — 바꾸면 이 공급사 모든 매물에 바로 반영</p>
      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-sm">
        국산차 {num('domestic')} 개월 · 수입차 {num('imported')} 개월
        <Button size="sm" disabled={!changed} onClick={apply}>적용</Button>
      </div>
      <p className="mt-1 text-[11px] text-slate-500">특정 차량만 다르면 차량 관리 → 해당 차량의 "보증금 개월 수(예외)"에 입력하세요.</p>
    </div>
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
  const d0 = s.policy.deposits[0]?.code ?? ''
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
        <Field label="렌트료 열 이름 규칙" hint={`{term}=개월, {km}=km, {k}=천km, {man}=만km, {dep}=보증금 code → 예: "${priceHeader(s, t0, k0, d0)}"`}>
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
