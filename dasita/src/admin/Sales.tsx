import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Badge, Button, Field, Select, Textarea } from '../components/ui'
import { date, dateTime, kmShort, manwon, won } from '../lib/format'
import { adminAssign, adminMemo, adminSetStatus, adminUpdateConsultation, useStore } from '../lib/store'
import type { ApplicationStatus } from '../lib/types'
import { canSee, Modal, PageHead, Table, Td, useStaff } from './shared'

const ALL: ApplicationStatus[] = ['신청', '서류대기', '심사중', '승인', '부결', '계약완료', '출고준비', '배송중', '출고완료', '취소']
/** 지금 상태에서 갈 수 있는 다음 상태 */
const NEXT: Partial<Record<ApplicationStatus, ApplicationStatus[]>> = {
  신청: ['서류대기', '취소'],
  서류대기: ['심사중', '취소'],
  심사중: ['승인', '부결'],
  승인: ['계약완료', '취소'],
  부결: ['심사중'],
  계약완료: ['출고준비'],
  출고준비: ['배송중'],
  배송중: ['출고완료'],
}
const tone = (s: ApplicationStatus) => (s === '부결' || s === '취소' ? 'red' : s === '출고완료' ? 'green' : s === '승인' || s === '계약완료' ? 'brand' : 'amber') as 'red'

export function Applications() {
  const staff = useStaff()
  const d = useStore((x) => x)
  const [params, setParams] = useSearchParams()
  const [filter, setFilter] = useState<'' | ApplicationStatus>('')
  const [note, setNote] = useState('')
  const openId = params.get('open')
  const mine = staff.role === '영업직원'
  const list = d.applications.filter((a) => (!filter || a.status === filter) && (!mine || a.staffId === staff.id || !a.staffId))
  const a = d.applications.find((x) => x.id === openId)
  const info = (id: string) => {
    const app = d.applications.find((x) => x.id === id)!
    const o = d.offers.find((x) => x.id === app.offerId)!
    return { o, v: d.vehicles.find((x) => x.id === o.vehicleId)!, u: d.users.find((x) => x.id === app.userId), s: d.suppliers.find((x) => x.id === o.supplierId)! }
  }

  return (
    <>
      <PageHead title="계약 신청 · 심사" desc={mine ? '내 담당 건과 미배정 건만 보입니다.' : '심사 → 승인/부결 → 계약 → 출고까지 상태를 관리합니다. 상태를 바꾸면 고객에게 알림이 갑니다.'} />
      <div className="mb-3 flex flex-wrap gap-1.5">
        <button onClick={() => setFilter('')} className={`rounded-full px-3 py-1 text-sm ${!filter ? 'bg-slate-900 text-white' : 'bg-white ring-1 ring-slate-200'}`}>전체 {d.applications.length}</button>
        {ALL.map((s) => {
          const n = d.applications.filter((x) => x.status === s).length
          return n ? <button key={s} onClick={() => setFilter(s)} className={`rounded-full px-3 py-1 text-sm ${filter === s ? 'bg-slate-900 text-white' : 'bg-white ring-1 ring-slate-200'}`}>{s} {n}</button> : null
        })}
      </div>
      <Table head={['신청일', '고객', '차량', '조건', '월 렌트료', ...(canSee(staff.role, 'cost') ? ['예상 수익'] : []), '담당', '상태', '']} empty={list.length === 0}>
        {list.map((x) => {
          const { v, u } = info(x.id)
          return (
            <tr key={x.id} className="hover:bg-slate-50">
              <Td className="text-xs">{date(x.createdAt)}</Td>
              <Td>{u?.name}<p className="text-xs text-slate-500">{u?.phone}</p></Td>
              <Td>{v.maker} {v.model}<p className="text-xs text-slate-500">{v.plate}</p></Td>
              <Td className="text-xs">{x.quote.term}개월 · {kmShort(x.quote.mileage)} · 보증금 {manwon(x.quote.deposit)}</Td>
              <Td className="tabular font-semibold">{won(x.quote.monthly)}</Td>
              {canSee(staff.role, 'cost') && <Td className="tabular text-emerald-700">{manwon(x.quote.expectedProfit)}</Td>}
              <Td>{d.staff.find((s) => s.id === x.staffId)?.name ?? <span className="text-slate-400">미배정</span>}</Td>
              <Td><Badge tone={tone(x.status)}>{x.status}</Badge></Td>
              <Td><Button size="sm" variant="outline" onClick={() => setParams({ open: x.id })}>처리</Button></Td>
            </tr>
          )
        })}
      </Table>

      {a && (() => {
        const { v, u, s, o } = info(a.id)
        return (
          <Modal open onClose={() => setParams({})} title={`신청 ${a.id.toUpperCase()}`} wide>
            <div className="grid gap-5 lg:grid-cols-2">
              <div className="space-y-3 text-sm">
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="font-semibold">{u?.name} · {u?.phone}</p>
                  <p className="text-slate-500">본인인증 {a.identityVerified ? '완료' : '미완료'} · 가입 {u ? date(u.createdAt) : '-'}</p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="font-semibold">{v.maker} {v.model} {v.trim} ({v.plate})</p>
                  <p className="text-slate-500">공급: {s.name} · {o.supplierRef}</p>
                  <p className="mt-1">{a.quote.term}개월 · 연 {kmShort(a.quote.mileage)} · 보증금 {won(a.quote.deposit)} · 선납 {won(a.quote.prepay)}</p>
                  <p>고객 월 {won(a.quote.monthly)}{canSee(staff.role, 'cost') && <> · 공급 월 {won(a.quote.supplyRent)} · 예상 수익 <b className="text-emerald-700">{won(a.quote.expectedProfit)}</b></>}</p>
                  {a.contractNo && <p>계약번호 {a.contractNo}</p>}
                </div>
                <div>
                  <p className="mb-1 font-semibold">제출 서류</p>
                  {a.documents.length ? a.documents.map((doc, i) => <p key={i} className="text-slate-600">· {doc.name} <span className="text-xs text-slate-400">{date(doc.uploadedAt)}</span></p>) : <p className="text-slate-400">아직 없음</p>}
                </div>
                <Field label="담당자">
                  <Select value={a.staffId ?? ''} onChange={(e) => adminAssign(a.id, e.target.value)}>
                    <option value="">미배정</option>
                    {d.staff.filter((x) => x.role === '영업직원').map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                  </Select>
                </Field>
                <Field label="내부 메모"><Textarea rows={2} defaultValue={a.memo} onBlur={(e) => adminMemo(a.id, e.target.value)} /></Field>
              </div>
              <div>
                <p className="mb-2 font-semibold">현재 상태: <Badge tone={tone(a.status)}>{a.status}</Badge></p>
                <Field label="상태 변경 메모 (고객에게는 안 보임)"><Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="예: 신용 등급 확인 완료" /></Field>
                <div className="mt-2 flex flex-wrap gap-2">
                  {(NEXT[a.status] ?? []).map((n) => (
                    <Button key={n} variant={n === '부결' || n === '취소' ? 'danger' : 'primary'} onClick={() => { adminSetStatus(a.id, n, note || undefined); setNote('') }}>{n}(으)로 변경</Button>
                  ))}
                  {!(NEXT[a.status] ?? []).length && <p className="text-sm text-slate-500">더 진행할 단계가 없습니다.</p>}
                </div>
                <p className="mt-2 text-xs text-slate-500">승인 시 차량은 '계약대기', 계약완료 시 '판매완료'로 바뀌어 고객 화면에서 자동으로 빠지고 정산 대기 건이 생깁니다.</p>
                <p className="mb-2 mt-5 font-semibold">처리 이력</p>
                <ol className="space-y-1.5 border-l border-slate-200 pl-3 text-sm">
                  {[...a.history].reverse().map((h, i) => <li key={i}><b>{h.status}</b> <span className="text-xs text-slate-500">{dateTime(h.at)}</span>{h.note && <span className="text-slate-600"> · {h.note}</span>}</li>)}
                </ol>
              </div>
            </div>
          </Modal>
        )
      })()}
    </>
  )
}

export function Consultations() {
  const staff = useStaff()
  const d = useStore((x) => x)
  const list = d.consultations.filter((c) => staff.role !== '영업직원' || !c.staffId || c.staffId === staff.id)
  return (
    <>
      <PageHead title="상담 신청" desc="앱·웹에서 들어온 상담 요청입니다." />
      <Table head={['접수', '이름', '연락처', '방법', '관심 차량', '내용', '담당', '상태']} empty={list.length === 0}>
        {list.map((c) => {
          const o = d.offers.find((x) => x.id === c.offerId)
          const v = o && d.vehicles.find((x) => x.id === o.vehicleId)
          return (
            <tr key={c.id}>
              <Td className="text-xs">{dateTime(c.createdAt)}</Td>
              <Td>{c.name}</Td>
              <Td>{c.phone}</Td>
              <Td>{c.channel}</Td>
              <Td>{v ? `${v.model} (${v.plate})` : '-'}</Td>
              <Td className="max-w-xs whitespace-normal">{c.message}</Td>
              <Td>
                <select value={c.staffId ?? ''} onChange={(e) => adminUpdateConsultation(c.id, { staffId: e.target.value || undefined })} className="rounded-lg border border-slate-200 px-1.5 py-1 text-xs">
                  <option value="">미배정</option>
                  {d.staff.filter((x) => x.role === '영업직원').map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                </select>
              </Td>
              <Td>
                <select value={c.status} onChange={(e) => adminUpdateConsultation(c.id, { status: e.target.value as '접수' })} className="rounded-lg border border-slate-200 px-1.5 py-1 text-xs">
                  {['접수', '상담중', '완료'].map((s) => <option key={s}>{s}</option>)}
                </select>
              </Td>
            </tr>
          )
        })}
      </Table>
    </>
  )
}
