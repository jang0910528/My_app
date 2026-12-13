import { useState } from 'react'
import { Badge, Button, Field, Input, Select } from '../components/ui'
import { dateTime, won } from '../lib/format'
import { saveSupplier, simulateApiSync, useStore } from '../lib/store'
import type { Supplier } from '../lib/types'
import { Modal, PageHead, Table, Td } from './shared'

const TIER: Record<Supplier['tier'], { label: string; desc: string }> = {
  api: { label: 'A · API 자동', desc: '제휴 API로 신규·가격·재고·사진을 주기적으로 자동 수집' },
  excel: { label: 'B · 엑셀', desc: '정기적으로 받은 파일을 일괄 등록 화면에서 반영' },
  manual: { label: 'C · 수동', desc: '견적서를 보고 차량 관리에서 직접 입력' },
}

export default function Suppliers() {
  const d = useStore((x) => x)
  const [edit, setEdit] = useState<Supplier | null>(null)
  const [msg, setMsg] = useState('')
  const fee = (t: Supplier['marginType'], v: number) => (t === 'rate' ? `${v}%` : won(v))

  return (
    <>
      <PageHead
        title="공급업체 · 매물 연동"
        desc="업체별 연동 방식, 마진, 수수료, 사진 사용 권한을 관리합니다."
        actions={<Button onClick={() => setEdit({ id: '', name: '', tier: 'excel', marginType: 'rate', marginValue: 5, commissionType: 'fixed', commissionValue: 200000, photoRightsConfirmed: false, contractUntil: '', active: true })}>+ 공급업체 추가</Button>}
      />
      {msg && <div className="mb-3 rounded-2xl bg-emerald-50 p-3 text-sm ring-1 ring-emerald-200">{msg}</div>}
      <Table head={['업체', '연동 방식', '매물(판매중/전체)', '고객 마진', '계약 수수료', '사진 권한', '계약 만료', '마지막 수집', '']}>
        {d.suppliers.map((s) => {
          const own = d.offers.filter((o) => o.supplierId === s.id)
          return (
            <tr key={s.id}>
              <Td><p className="font-semibold">{s.name}</p>{!s.active && <Badge tone="red">중지</Badge>}<p className="text-xs text-slate-500">{s.contactName} {s.contactPhone}</p></Td>
              <Td><Badge tone={s.tier === 'api' ? 'brand' : s.tier === 'excel' ? 'blue' : 'slate'}>{TIER[s.tier].label}</Badge></Td>
              <Td className="tabular">{own.filter((o) => o.status === 'available').length} / {own.length}</Td>
              <Td>{fee(s.marginType, s.marginValue)}</Td>
              <Td>{fee(s.commissionType, s.commissionValue)}</Td>
              <Td>{s.photoRightsConfirmed ? <Badge tone="green">확인</Badge> : <Badge tone="amber">미확인</Badge>}</Td>
              <Td>{s.contractUntil || '-'}</Td>
              <Td className="text-xs text-slate-500">{s.lastSyncAt ? dateTime(s.lastSyncAt) : '-'}</Td>
              <Td>
                <div className="flex gap-1.5">
                  {s.tier === 'api' && <Button size="sm" variant="secondary" onClick={() => { const r = simulateApiSync(s.id); setMsg(`${s.name} 자동 수집 완료: 신규 ${r.log.created}, 변경 ${r.log.updated}, 비노출 ${r.log.hidden}, 중복 ${r.log.duplicates}`) }}>지금 수집</Button>}
                  <Button size="sm" variant="outline" onClick={() => setEdit({ ...s })}>설정</Button>
                </div>
              </Td>
            </tr>
          )
        })}
      </Table>
      <p className="mt-2 text-xs text-slate-500">사진 권한이 '미확인'인 업체의 사진은 계약서로 사용 권한을 확인하기 전까지 고객 화면에 쓰지 않는 것을 원칙으로 합니다.</p>

      <h2 className="mb-2 mt-8 text-lg font-bold">연동 기록</h2>
      <Table head={['시각', '업체', '방식', '신규', '변경', '비노출', '중복', '오류']} empty={d.syncLogs.length === 0}>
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

      {edit && (
        <Modal open onClose={() => setEdit(null)} title={edit.id ? `${edit.name} 설정` : '공급업체 추가'}>
          <div className="space-y-3">
            <Field label="업체명"><Input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
            <Field label="연동 방식" hint={TIER[edit.tier].desc}>
              <Select value={edit.tier} onChange={(e) => setEdit({ ...edit, tier: e.target.value as Supplier['tier'] })}>{Object.entries(TIER).map(([k, t]) => <option key={k} value={k}>{t.label}</option>)}</Select>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="고객 마진 방식"><Select value={edit.marginType} onChange={(e) => setEdit({ ...edit, marginType: e.target.value as 'rate' })}><option value="rate">정률 (%)</option><option value="fixed">정액 (원/월)</option></Select></Field>
              <Field label="마진 값"><Input type="number" value={edit.marginValue} onChange={(e) => setEdit({ ...edit, marginValue: Number(e.target.value) })} /></Field>
              <Field label="계약 수수료 방식"><Select value={edit.commissionType} onChange={(e) => setEdit({ ...edit, commissionType: e.target.value as 'rate' })}><option value="rate">정률 (계약 총액 %)</option><option value="fixed">정액 (원/건)</option></Select></Field>
              <Field label="수수료 값"><Input type="number" value={edit.commissionValue} onChange={(e) => setEdit({ ...edit, commissionValue: Number(e.target.value) })} /></Field>
              <Field label="담당자"><Input value={edit.contactName ?? ''} onChange={(e) => setEdit({ ...edit, contactName: e.target.value })} /></Field>
              <Field label="연락처"><Input value={edit.contactPhone ?? ''} onChange={(e) => setEdit({ ...edit, contactPhone: e.target.value })} /></Field>
              <Field label="제휴 계약 만료일"><Input type="date" value={edit.contractUntil} onChange={(e) => setEdit({ ...edit, contractUntil: e.target.value })} /></Field>
            </div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={edit.photoRightsConfirmed} onChange={(e) => setEdit({ ...edit, photoRightsConfirmed: e.target.checked })} className="accent-brand-600" />차량 정보·사진 사용 권한을 계약서로 확인함</label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={edit.active} onChange={(e) => setEdit({ ...edit, active: e.target.checked })} className="accent-brand-600" />활성 (끄면 이 업체 매물 전체 비노출)</label>
            <div className="flex justify-end gap-2 pt-2"><Button variant="outline" onClick={() => setEdit(null)}>취소</Button><Button onClick={() => { if (!edit.name) return; saveSupplier(edit); setEdit(null) }}>저장</Button></div>
          </div>
        </Modal>
      )}
    </>
  )
}
