import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Badge, Button, Field, Input, Select, Textarea } from '../components/ui'
import { date, dateTime, kmShort, manwon, won } from '../lib/format'
import { adminAssign, adminMemo, adminSetStatus, adminUpdateConsultation, useStore } from '../lib/store'
import type { ApplicationStatus } from '../lib/types'
import { canSee, Modal, PageHead, Table, Td, useStaff } from './shared'

const ALL: ApplicationStatus[] = ['신청접수', '공급사전달', '공급사심사', '승인', '부결', '공급사계약', '계약완료', '출고준비', '배송중', '출고완료', '취소']
/**
 * 지금 상태에서 갈 수 있는 다음 상태.
 * 다시타는 계약 당사자가 아니므로 승인·부결·계약완료는 "공급사 회신을 반영"하는 것입니다.
 */
const NEXT: Partial<Record<ApplicationStatus, ApplicationStatus[]>> = {
  신청접수: ['공급사전달', '취소'],
  공급사전달: ['공급사심사', '취소'],
  공급사심사: ['승인', '부결'],
  승인: ['공급사계약', '취소'],
  부결: ['공급사심사'],
  공급사계약: ['계약완료', '취소'],
  계약완료: ['출고준비'],
  출고준비: ['배송중'],
  배송중: ['출고완료'],
}
const tone = (s: ApplicationStatus) => (s === '부결' || s === '취소' ? 'red' : s === '출고완료' ? 'green' : s === '승인' || s === '공급사계약' || s === '계약완료' ? 'brand' : 'amber') as 'red'

export function Applications() {
  const staff = useStaff()
  const d = useStore((x) => x)
  const [params, setParams] = useSearchParams()
  const [filter, setFilter] = useState<'' | ApplicationStatus>('')
  const [note, setNote] = useState('')
  const [ref, setRef] = useState('')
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
      <PageHead title="렌트 신청 · 공급사 진행" desc={mine ? '내 담당 건과 미배정 건만 보입니다.' : '다시타는 신청을 받아 공급사에 전달하고, 공급사의 심사·계약 결과를 받아 반영합니다. 상태를 바꾸면 고객에게 알림이 갑니다.'} />
      <div className="mb-3 flex flex-wrap gap-1.5">
        <button onClick={() => setFilter('')} className={`rounded-full px-3 py-1 text-sm ${!filter ? 'bg-slate-900 text-white' : 'bg-white ring-1 ring-slate-200'}`}>전체 {d.applications.length}</button>
        {ALL.map((s) => {
          const n = d.applications.filter((x) => x.status === s).length
          return n ? <button key={s} onClick={() => setFilter(s)} className={`rounded-full px-3 py-1 text-sm ${filter === s ? 'bg-slate-900 text-white' : 'bg-white ring-1 ring-slate-200'}`}>{s} {n}</button> : null
        })}
      </div>
      <Table head={['신청일', '고객', '공급사', '차량', '조건', '월 렌트료', ...(canSee(staff.role, 'cost') ? ['중개 수수료'] : []), '담당', '상태', '']} empty={list.length === 0}>
        {list.map((x) => {
          const { v, u, s } = info(x.id)
          return (
            <tr key={x.id} className="hover:bg-slate-50">
              <Td className="text-xs">{date(x.createdAt)}</Td>
              <Td>{u?.name}<p className="text-xs text-slate-500">{u?.phone}</p></Td>
              <Td>{s.name}{x.supplierRef && <p className="text-xs text-slate-500">{x.supplierRef}</p>}</Td>
              <Td>{v.maker} {v.model}<p className="text-xs text-slate-500">{v.plate}</p></Td>
              <Td className="text-xs">{x.quote.term}개월 · {kmShort(x.quote.mileage)} · {x.quote.depositLabel}</Td>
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
                  <p className="text-slate-500">본인인증 {a.identityVerified ? '완료' : '미완료'} · 만 {a.eligibility.age}세 · 면허 {a.eligibility.licenseYears}년 · 가입 {u ? date(u.createdAt) : '-'}</p>
                  <p className="text-xs text-slate-500">정보 제공 동의: {a.consent.supplierName} ({dateTime(a.consent.at)})</p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="font-semibold">{v.maker} {v.model} {v.trim} ({v.plate})</p>
                  <p className="text-slate-500">공급사: <b>{s.name}</b> · 매물 {o.supplierRef} · {s.policy.screening}</p>
                  <p className="mt-1">{a.quote.term}개월 · 연 {kmShort(a.quote.mileage)} · {a.quote.depositLabel}{a.quote.deposit ? ` ${won(a.quote.deposit)}` : ''}</p>
                  <p>고객 월 {won(a.quote.monthly)}{canSee(staff.role, 'cost') && <> · 중개 수수료 <b className="text-emerald-700">{won(a.quote.commission)}</b>{a.quote.markup > 0 && ` + 가산 ${won(a.quote.markup * a.quote.term)}`}</>}</p>
                  {a.supplierRef && <p>{s.name} 접수번호 {a.supplierRef}</p>}
                  {a.contractNo && <p>{s.name} 계약번호 {a.contractNo}</p>}
                </div>
                <div>
                  <p className="mb-1 font-semibold">제출 서류 <span className="font-normal text-slate-500">({s.name} 요구: {s.policy.requiredDocs.join(', ')})</span></p>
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
                {a.status === '신청접수' && (
                  <div className="mb-3 rounded-xl bg-sky-50 p-3 text-xs text-slate-700 ring-1 ring-sky-200">
                    <p className="mb-1 font-semibold">{s.name}에 보낼 내용</p>
                    <p>고객 {u?.name} / {u?.phone} / 만 {a.eligibility.age}세 / 면허 {a.eligibility.licenseYears}년</p>
                    <p>매물 {o.supplierRef} ({v.model} {v.plate}) / {a.quote.term}개월 · 연 {kmShort(a.quote.mileage)} · 보증금 {won(a.quote.deposit)} · 월 {won(a.quote.monthly)}</p>
                    <p>서류 {a.documents.length}건 · 제3자 제공 동의 {date(a.consent.at)}</p>
                    <p className="mt-1 text-slate-500">운영에서는 공급사 담당자 메일·포털 등 합의한 방법으로 전달합니다.</p>
                  </div>
                )}
                {(a.status === '신청접수' || a.status === '공급사계약') && (
                  <Field label={a.status === '신청접수' ? `${s.name} 접수번호 (선택)` : `${s.name} 계약번호`}>
                    <Input value={ref} onChange={(e) => setRef(e.target.value)} placeholder={a.status === '신청접수' ? '공급사가 알려준 신청 번호' : '공급사 계약서의 계약번호'} />
                  </Field>
                )}
                <Field label="상태 변경 메모 (고객에게는 안 보임)"><Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder={`예: ${s.name} 담당자 회신 확인`} /></Field>
                <div className="mt-2 flex flex-wrap gap-2">
                  {(NEXT[a.status] ?? []).map((n) => (
                    <Button
                      key={n}
                      variant={n === '부결' || n === '취소' ? 'danger' : 'primary'}
                      onClick={() => {
                        adminSetStatus(a.id, n, note || undefined, n === '공급사전달' ? { supplierRef: ref || undefined } : n === '계약완료' ? { contractNo: ref || undefined } : undefined)
                        setNote('')
                        setRef('')
                      }}
                    >
                      {BUTTON[n] ?? `${n}(으)로 변경`}
                    </Button>
                  ))}
                  {!(NEXT[a.status] ?? []).length && <p className="text-sm text-slate-500">더 진행할 단계가 없습니다.</p>}
                </div>
                <p className="mt-2 text-xs text-slate-500">승인·부결·계약완료는 {s.name}의 회신을 받아 누릅니다. 승인 시 차량은 '계약대기', 계약완료 시 '판매완료'로 바뀌어 고객 화면에서 빠지고 {s.name}에 청구할 중개 수수료가 생깁니다.</p>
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

const BUTTON: Partial<Record<ApplicationStatus, string>> = {
  공급사전달: '공급사에 전달함',
  공급사심사: '공급사 심사 시작',
  승인: '공급사 승인 반영',
  부결: '공급사 부결 반영',
  공급사계약: '공급사 계약 진행 중',
  계약완료: '공급사 계약 체결 반영',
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
