import { useMemo, useState } from 'react'
import { Badge, Button, Card, Empty, ErrorText, Field, Input, Select, Textarea, Toggle } from '../components/ui'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { useViewStats, viewText } from '../lib/views'
import { downloadCsv } from '../lib/csv'
import { TempPasswordBox } from '../pages/Password'
import { formatDate, formatSeen, seenTime, serviceLabel } from '../lib/format'
import { EXEC_TITLES, RANKS, type Profile, type Role, type ServiceStatus, type Status } from '../lib/types'

const STATUS_LABEL: Record<Status, string> = { approved: '승인', pending: '대기', rejected: '정지/거절' }

export default function MembersAdmin({ profiles, onChange }: { profiles: Profile[]; onChange: () => void }) {
  const [q, setQ] = useState('')
  const [status, setStatus] = useState<'all' | Status>('approved')
  const [cohort, setCohort] = useState('')
  const [editing, setEditing] = useState<Profile | null>(null)
  const [sort, setSort] = useState<'cohort' | 'seen' | 'views'>('cohort')
  const { isAdmin, stats } = useViewStats('member')

  const cohorts = useMemo(
    () => [...new Set(profiles.map((p) => p.cohort).filter((c): c is number => !!c))].sort((a, b) => a - b),
    [profiles],
  )
  const list = profiles
    .filter((p) => status === 'all' || p.status === status)
    .filter((p) => !cohort || String(p.cohort) === cohort)
    .filter((p) => {
      const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean)
      const hay = `${p.name} ${p.cohort ?? ''} ${p.email} ${p.phone} ${p.company} ${p.region} ${p.branch}`.toLowerCase()
      return words.every((w) => hay.includes(w))
    })
    .sort((a, b) =>
      sort === 'seen' ? seenTime(b.last_seen_at) - seenTime(a.last_seen_at)
      : sort === 'views' ? (stats[b.id]?.viewers ?? 0) - (stats[a.id]?.viewers ?? 0) || (stats[b.id]?.views ?? 0) - (stats[a.id]?.views ?? 0)
      : (a.cohort ?? 0) - (b.cohort ?? 0) || a.name.localeCompare(b.name, 'ko'))

  function exportCsv() {
    downloadCsv(
      `동문명부_${new Date().toISOString().slice(0, 10)}.csv`,
      ['이름', '기수', '집행부 직책', '담당 역할', '복무', '계급', '전역연도', '병과', '지역', '직장', '직책', '휴대폰', '이메일', '상태', '권한', '가입일', '최근 접속', '상세조회(명)', '상세조회(회)'],
      list.map((p) => [p.name, p.cohort, p.exec_title, p.exec_duty, p.service_status === 'active' ? '현역' : '예비역', p.rank, p.discharge_year ?? '', p.branch, p.region, p.company, p.job_title, p.phone, p.email, STATUS_LABEL[p.status], p.role === 'admin' ? '관리자' : p.role === 'operator' ? '운영자' : '회원', formatDate(p.created_at), p.last_seen_at ? new Date(p.last_seen_at).toLocaleString('ko-KR') : '', stats[p.id]?.viewers ?? 0, stats[p.id]?.views ?? 0]),
    )
  }

  return (
    <div className="space-y-3">
      <Card className="flex flex-wrap items-end gap-2">
        <div className="min-w-48 flex-1">
          <Field label="검색"><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="이름, 기수, 연락처, 직장, 지역" /></Field>
        </div>
        <div className="w-32">
          <Field label="상태">
            <Select value={status} onChange={(v) => setStatus(v as typeof status)}>
              <option value="all">전체</option>
              <option value="approved">승인</option>
              <option value="pending">대기</option>
              <option value="rejected">정지/거절</option>
            </Select>
          </Field>
        </div>
        <div className="w-32">
          <Field label="기수">
            <Select value={cohort} onChange={setCohort}>
              <option value="">전체</option>
              {cohorts.map((c) => <option key={c} value={c}>{c}기</option>)}
            </Select>
          </Field>
        </div>
        <div className="w-36">
          <Field label="정렬">
            <Select value={sort} onChange={(v) => setSort(v as typeof sort)}>
              <option value="cohort">기수순</option>
              <option value="seen">최근 접속순</option>
              {isAdmin && <option value="views">상세조회순</option>}
            </Select>
          </Field>
        </div>
        <Button variant="secondary" onClick={exportCsv} disabled={list.length === 0}>엑셀(CSV) 내려받기</Button>
      </Card>

      <p className="px-1 text-sm text-slate-500">{list.length}명 · 이름을 누르면 정보를 수정할 수 있어요</p>
      {list.length === 0 && <Empty>조건에 맞는 회원이 없습니다.</Empty>}

      {/* PC 표 */}
      {list.length > 0 && (
        <Card className="hidden overflow-x-auto p-0 md:block">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500">
              <tr>
                {['이름', '기수', '집행부', '복무', '병과', '지역', '직장 / 직책', '휴대폰', '이메일', '상태', '가입일', '최근 접속', ...(isAdmin ? ['상세조회'] : [])].map((h) => (
                  <th key={h} className="px-3 py-2.5 font-semibold whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {list.map((p) => (
                <tr key={p.id} onClick={() => setEditing(p)} className="cursor-pointer hover:bg-navy-50/60">
                  <td className="px-3 py-2.5 font-semibold whitespace-nowrap">
                    {p.name} {p.role !== 'member' && <Badge tone="gold">{p.role === 'admin' ? '관리자' : '운영자'}</Badge>}
                  </td>
                  <td className="px-3 py-2.5">{p.cohort}</td>
                  <td className="px-3 py-2.5 whitespace-nowrap">{p.exec_title}</td>
                  <td className="px-3 py-2.5 whitespace-nowrap">{serviceLabel(p)}</td>
                  <td className="px-3 py-2.5">{p.branch}</td>
                  <td className="px-3 py-2.5">{p.region}</td>
                  <td className="px-3 py-2.5">{[p.company, p.job_title].filter(Boolean).join(' / ')}</td>
                  <td className="px-3 py-2.5 whitespace-nowrap">{p.phone}</td>
                  <td className="px-3 py-2.5">{p.email}</td>
                  <td className="px-3 py-2.5"><StatusBadge s={p.status} /></td>
                  <td className="px-3 py-2.5 whitespace-nowrap text-slate-500">{formatDate(p.created_at)}</td>
                  <td className="px-3 py-2.5 whitespace-nowrap text-slate-500">{formatSeen(p.last_seen_at)}</td>
                  {isAdmin && <td className="px-3 py-2.5 whitespace-nowrap text-slate-500">{stats[p.id] ? `${stats[p.id].viewers}명 · ${stats[p.id].views}회` : '0명'}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {/* 휴대폰 목록 */}
      {list.length > 0 && (
        <Card className="divide-y divide-slate-100 p-0 md:hidden">
          {list.map((p) => (
            <button key={p.id} onClick={() => setEditing(p)} className="block w-full px-4 py-3 text-left">
              <p className="flex items-center gap-1.5 font-semibold">
                {p.name} <span className="text-sm font-normal text-slate-500">{p.cohort}기</span>
                {p.role !== 'member' && <Badge tone="gold">{p.role === 'admin' ? '관리자' : '운영자'}</Badge>}
                <span className="ml-auto"><StatusBadge s={p.status} /></span>
              </p>
              <p className="truncate text-xs text-slate-500">{[p.phone, p.company, p.region].filter(Boolean).join(' · ')}</p>
              <p className="truncate text-xs text-slate-400">최근 접속 {formatSeen(p.last_seen_at)}</p>
              {isAdmin && <p className="truncate text-xs text-slate-400">{viewText(stats[p.id])}</p>}
            </button>
          ))}
        </Card>
      )}

      {editing && (
        <EditMember
          member={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            onChange()
          }}
        />
      )}
    </div>
  )
}

function StatusBadge({ s }: { s: Status }) {
  return <Badge tone={s === 'approved' ? 'green' : s === 'pending' ? 'gold' : 'red'}>{STATUS_LABEL[s]}</Badge>
}

function EditMember({ member, onClose, onSaved }: { member: Profile; onClose: () => void; onSaved: () => void }) {
  const { profile: me, refresh } = useAuth()
  const [f, setF] = useState(member)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => setF((x) => ({ ...x, [k]: v }))
  const isMe = me?.id === member.id

  async function save() {
    setBusy(true)
    setError('')
    try {
      const { id, created_at, status, role, last_seen_at, ...rest } = f
      void created_at
      void last_seen_at
      await api.updateMember(id, rest)
      if (!isMe && status !== member.status) await api.setMemberStatus(id, status)
      if (!isMe && role !== member.role) await api.setMemberRole(id, role)
      if (isMe) await refresh()
      onSaved()
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-30 flex justify-end bg-black/40" onClick={onClose}>
      <div className="h-full w-full max-w-md overflow-y-auto bg-white p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold">회원 정보 수정</h2>
          <button onClick={onClose} className="rounded-full px-3 py-1 text-2xl leading-none text-slate-400 hover:bg-slate-100" aria-label="닫기">×</button>
        </div>
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-2">
            <div className="col-span-2"><Field label="이름"><Input value={f.name} onChange={(e) => set('name', e.target.value)} /></Field></div>
            <Field label="기수"><Input value={f.cohort ?? ''} inputMode="numeric" onChange={(e) => set('cohort', e.target.value ? Number(e.target.value.replace(/\D/g, '')) : null)} /></Field>
          </div>
          <div className="space-y-2 rounded-xl bg-sea-50 p-3">
            <p className="text-xs font-bold text-sea-700">집행부 (일반 회원은 비워 두세요)</p>
            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-2">
                <Field label="직책">
                  <Input list="exec-titles" value={f.exec_title ?? ''} onChange={(e) => set('exec_title', e.target.value)} placeholder="예) 회장" />
                  <datalist id="exec-titles">{EXEC_TITLES.map((t) => <option key={t} value={t} />)}</datalist>
                </Field>
              </div>
              <Field label="표시 순서" hint="작을수록 위">
                <Input value={f.exec_order ?? 100} inputMode="numeric" onChange={(e) => set('exec_order', Number(e.target.value.replace(/\D/g, '') || 100))} />
              </Field>
            </div>
            <Field label="담당 역할"><Input value={f.exec_duty ?? ''} onChange={(e) => set('exec_duty', e.target.value)} placeholder="예) 회비 관리 · 결산 보고" /></Field>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <Field label="복무">
              <Select value={f.service_status ?? 'reserve'} onChange={(v) => set('service_status', v as ServiceStatus)}>
                <option value="reserve">예비역</option>
                <option value="active">현역</option>
              </Select>
            </Field>
            <Field label="계급">
              <Select value={f.rank ?? ''} onChange={(v) => set('rank', v)}>
                <option value="">-</option>
                {RANKS.map((r) => <option key={r}>{r}</option>)}
              </Select>
            </Field>
            {f.service_status !== 'active' && (
              <Field label="전역 연도"><Input value={f.discharge_year ?? ''} inputMode="numeric" onChange={(e) => { const v = e.target.value.replace(/\D/g, '').slice(0, 4); set('discharge_year', v ? Number(v) : null) }} /></Field>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Field label="병과"><Input value={f.branch} onChange={(e) => set('branch', e.target.value)} /></Field>
            <Field label="지역"><Input value={f.region} onChange={(e) => set('region', e.target.value)} /></Field>
          </div>
          {f.service_status === 'active' ? (
            <p className="rounded-xl bg-sky-50 px-3 py-2 text-xs text-sky-800">현역은 보안상 근무부대·직책을 저장하지 않아요 (근무 지역만).</p>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <Field label="직장"><Input value={f.company} onChange={(e) => set('company', e.target.value)} /></Field>
              <Field label="직책"><Input value={f.job_title} onChange={(e) => set('job_title', e.target.value)} /></Field>
            </div>
          )}
          <Field label="휴대폰"><Input value={f.phone} onChange={(e) => set('phone', e.target.value)} /></Field>
          <Field label="연락용 이메일"><Input value={f.email} onChange={(e) => set('email', e.target.value)} /></Field>
          <Field label="소개"><Textarea value={f.bio} onChange={(e) => set('bio', e.target.value)} rows={2} className="min-h-16" /></Field>
          <div className="rounded-xl bg-slate-50 px-3 py-1">
            <Toggle checked={f.show_phone} onChange={(v) => set('show_phone', v)} label="휴대폰 공개" />
            <Toggle checked={f.show_email} onChange={(v) => set('show_email', v)} label="이메일 공개" />
            <Toggle checked={f.show_company} onChange={(v) => set('show_company', v)} label="직장 공개" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Field label="상태" hint={isMe ? '본인은 바꿀 수 없어요' : undefined}>
              <Select value={f.status} onChange={(v) => set('status', v as Status)} className={isMe ? 'pointer-events-none opacity-60' : ''}>
                <option value="approved">승인</option>
                <option value="pending">대기</option>
                <option value="rejected">정지/거절</option>
              </Select>
            </Field>
            <Field label="권한" hint={isMe ? '본인은 바꿀 수 없어요' : undefined}>
              <Select value={f.role} onChange={(v) => set('role', v as Role)} className={isMe ? 'pointer-events-none opacity-60' : ''}>
                <option value="member">일반 회원</option>
                <option value="operator">운영자 (가입·비즈니스 승인)</option>
                <option value="admin">관리자</option>
              </Select>
            </Field>
          </div>
          <p className="text-xs text-slate-400">가입일 {formatDate(member.created_at)}</p>
          {!isMe && member.role !== 'admin' && api.mode === 'supabase' && <TempPasswordBox memberId={member.id} name={member.name} />}
          <ErrorText>{error}</ErrorText>
          <div className="grid grid-cols-2 gap-2 pt-1">
            <Button variant="ghost" onClick={onClose}>취소</Button>
            <Button onClick={save} disabled={busy}>저장</Button>
          </div>
        </div>
      </div>
    </div>
  )
}
