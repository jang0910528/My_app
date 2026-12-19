import { useMemo, useState } from 'react'
import { Avatar, Badge, Button, Card, dropLoadCache, Empty, ErrorText, Field, Input, Loading, Page, Select, Textarea, Toggle, useLoad } from '../components/ui'
import { api } from '../lib/api'
import { formatPhone, isValidPhone, PHONE_ERROR } from '../lib/phone'
import { useMe } from '../lib/auth'
import { useViewStats, viewText } from '../lib/views'
import { downloadCsv } from '../lib/csv'
import { formatDate, formatSeen, seenTime, won } from '../lib/format'
import { chatTitle, DUES_PERIOD_LABEL, yearlyDues, isPendingSignup, isUnfinishedSignup, EXEC_TITLES, ROLE_LABEL, type Business, type ChatInput, type ChatKind, type ChatRoom, type Dues, type DuesMember, type DuesMonth, type Profile } from '../lib/types'
import { Logo, STATUS_LABEL } from './Business'
import { BroadcastForm } from './Notifications'
import { Link } from 'react-router-dom'
import { MENU_LIST, menuOn } from '../lib/menus'
import { ago } from './News'
import type { Menus } from '../lib/types'

type Tab = 'approve' | 'members' | 'execs' | 'business' | 'reports' | 'menus' | 'notify' | 'dues' | 'chats' | 'settings'
const TABS: { value: Tab; label: string }[] = [
  { value: 'approve', label: '가입 승인' },
  { value: 'members', label: '회원 관리' },
  { value: 'execs', label: '집행부' },
  { value: 'business', label: '비즈니스 승인' },
  { value: 'reports', label: '신고' },
  { value: 'menus', label: '메뉴 설정' },
  { value: 'notify', label: '알림 보내기' },
  { value: 'dues', label: '회비 관리' },
  { value: 'chats', label: '단톡방' },
  { value: 'settings', label: '설정' },
]

export default function Admin() {
  const me = useMe()
  const operator = me.role === 'operator'
  const tabs = operator ? TABS.filter((t) => t.value === 'approve' || t.value === 'business' || t.value === 'dues') : TABS
  const [tab, setTab] = useState<Tab>('approve')
  const { data: profiles, error, reload } = useLoad(() => api.listAllProfiles())
  const pending = (profiles ?? []).filter(isPendingSignup)
  const unfinished = (profiles ?? []).filter(isUnfinishedSignup).length

  return (
    <Page title={operator ? '승인·회비 관리' : '관리자'} back>
      {operator && <p className="px-1 text-xs text-slate-500">운영자는 가입 신청·동문 비즈니스 승인과 회비 입금 확인을 할 수 있어요.</p>}
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none]">
        {tabs.map((t) => (
          <button
            key={t.value}
            onClick={() => setTab(t.value)}
            className={`shrink-0 rounded-full border px-4 py-2 text-sm font-semibold ${tab === t.value ? 'border-navy-900 bg-navy-900 text-white' : 'border-slate-300 bg-white text-slate-600'}`}
          >
            {t.label}
            {t.value === 'approve' && pending.length > 0 && <span className="ml-1.5 rounded-full bg-red-500 px-1.5 text-xs text-white">{pending.length}</span>}
          </button>
        ))}
      </div>
      <ErrorText>{error}</ErrorText>
      {!profiles && !error && <Loading />}
      {profiles && tab === 'approve' && <Approve pending={pending} unfinished={unfinished} onChange={reload} />}
      {profiles && tab === 'members' && <Members profiles={profiles} onChange={reload} />}
      {tab === 'dues' && <DuesTab />}
      {profiles && tab === 'chats' && <ChatsAdmin profiles={profiles} />}
      {profiles && tab === 'execs' && <ExecsAdmin profiles={profiles} onChange={reload} />}
      {tab === 'business' && <BusinessApprove />}
      {tab === 'notify' && <BroadcastForm />}
      {tab === 'reports' && <ReportsAdmin profiles={profiles ?? []} />}
      {tab === 'menus' && <MenusAdmin />}
      {tab === 'settings' && <SettingsAdmin />}
    </Page>
  )
}

export function Approve({ pending, unfinished = 0, onChange }: { pending: Profile[]; unfinished?: number; onChange: () => void }) {
  const note = unfinished > 0 && (
    <p className="px-1 text-xs text-slate-400">카카오로 들어온 뒤 기수·연락처를 아직 입력하지 않은 분이 {unfinished}명 있어요. 입력을 마치면 여기에 나타나요.</p>
  )
  if (pending.length === 0) return <><Empty>대기 중인 가입 신청이 없습니다.</Empty>{note}</>
  return (
    <>
      <p className="px-1 text-xs text-slate-500">기수·이름·연락처로 동문 여부를 확인한 뒤 승인해 주세요.</p>
      {pending.map((p) => (
        <Card key={p.id} className="space-y-3">
          <div className="flex items-center gap-3">
            <Avatar name={p.name} src={p.avatar} />
            <div className="flex-1">
              <p className="font-bold">{p.name} <span className="font-normal text-slate-500">· {p.cohort ?? '?'}기</span></p>
              <p className="text-sm text-slate-500">{p.phone || '연락처 없음'} · {p.email}</p>
              <p className="text-xs text-slate-400">신청일 {formatDate(p.created_at)}</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Button onClick={async () => { await api.setMemberStatus(p.id, 'approved'); onChange() }}>승인</Button>
            <Button variant="danger" onClick={async () => { if (confirm(`${p.name} 님의 가입을 거절할까요?`)) { await api.setMemberStatus(p.id, 'rejected'); onChange() } }}>거절</Button>
          </div>
        </Card>
      ))}
      {note}
    </>
  )
}

export function Members({ profiles, onChange }: { profiles: Profile[]; onChange: () => void }) {
  const me = useMe()
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<'cohort' | 'seen' | 'views'>('cohort')
  const { isAdmin, stats } = useViewStats('member')
  const [temp, setTemp] = useState<{ name: string; password: string } | null>(null)
  const [tempError, setTempError] = useState('')
  const [editing, setEditing] = useState<Profile | null>(null)
  const list = profiles
    .filter((p) => p.status !== 'pending')
    .filter((p) => `${p.name} ${p.cohort} ${p.email}`.includes(q.trim()))
    .sort((a, b) =>
      sort === 'seen' ? seenTime(b.last_seen_at) - seenTime(a.last_seen_at)
      : sort === 'views' ? (stats[b.id]?.viewers ?? 0) - (stats[a.id]?.viewers ?? 0) || (stats[b.id]?.views ?? 0) - (stats[a.id]?.views ?? 0)
      : (a.cohort ?? 0) - (b.cohort ?? 0))

  return (
    <>
      {temp && (
        <Card className="space-y-2 ring-2 ring-gold-400">
          <p className="text-sm"><b>{temp.name}</b> 님 임시 비밀번호</p>
          <p className="rounded-xl bg-slate-50 py-3 text-center font-mono text-2xl font-bold tracking-widest text-navy-900 select-all">{temp.password}</p>
          <p className="text-xs leading-relaxed text-slate-500">
            본인에게 전화나 문자로 직접 알려 주세요. 이 화면을 닫으면 다시 볼 수 없어요. 회원이 이 비밀번호로 로그인하면 바로 새 비밀번호를 정하는 화면이 나와요.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" onClick={() => navigator.clipboard?.writeText(temp.password)}>복사</Button>
            <Button variant="ghost" onClick={() => setTemp(null)}>닫기</Button>
          </div>
        </Card>
      )}
      {editing && (
        <EditMemberCard
          key={editing.id}
          p={editing}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); onChange() }}
        />
      )}
      <ErrorText>{tempError}</ErrorText>
      <div className="flex gap-2">
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="이름, 기수, 이메일 검색" />
        <Select value={sort} onChange={(v) => setSort(v as typeof sort)} className="w-32 shrink-0 text-sm">
          <option value="cohort">기수순</option>
          <option value="seen">최근 접속순</option>
          {isAdmin && <option value="views">상세조회순</option>}
        </Select>
      </div>
      <p className="px-1 text-xs text-slate-500"><b>운영자</b>는 가입 신청·비즈니스 등록 승인만 할 수 있고, <b>관리자</b>는 모든 관리 기능을 쓸 수 있어요. 오른쪽 "관리 ▾"에서 지정하세요.</p>
      <p className="px-1 text-xs text-slate-500">
        승인 {profiles.filter((p) => p.status === 'approved').length}명 · 거절 {profiles.filter((p) => p.status === 'rejected').length}명
      </p>
      <Card className="divide-y divide-slate-100 p-0">
        {list.map((p) => (
          <div key={p.id} className="flex items-center gap-3 px-4 py-3">
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1.5 font-semibold">
                {p.name} <span className="text-sm font-normal text-slate-500">{p.cohort}기</span>
                {p.role !== 'member' && <Badge tone="gold">{ROLE_LABEL[p.role]}</Badge>}
                {p.status === 'rejected' && <Badge tone="red">거절됨</Badge>}
              </p>
              <p className="truncate text-xs text-slate-500">{[p.phone, p.email].filter(Boolean).join(' · ')}</p>
              <p className="truncate text-xs text-slate-400">최근 접속 {formatSeen(p.last_seen_at)}</p>
              {isAdmin && <p className="truncate text-xs text-slate-400">{viewText(stats[p.id])}</p>}
            </div>
            {p.id !== me.id && (
              <Select
                value=""
                className="w-28 py-1.5 text-xs"
                onChange={async (v) => {
                  if (v === 'edit') {
                    setEditing(p)
                    window.scrollTo({ top: 0, behavior: 'smooth' })
                    return
                  }
                  if (v === 'temp-password') {
                    setTempError('')
                    if (!confirm(`${p.name} 님의 비밀번호를 임시 비밀번호로 바꿀까요?\n지금 비밀번호는 더 이상 쓸 수 없게 돼요.`)) return
                    try {
                      setTemp({ name: p.name, password: await api.adminResetPassword(p.id) })
                      window.scrollTo({ top: 0, behavior: 'smooth' })
                    } catch (e) {
                      setTempError((e as Error).message)
                    }
                    return
                  }
                  if (v === 'admin' || v === 'member' || v === 'operator') await api.setMemberRole(p.id, v)
                  if (v === 'approved' || v === 'rejected') await api.setMemberStatus(p.id, v)
                  onChange()
                }}
              >
                <option value="">관리 ▾</option>
                <option value="edit">회원정보 수정</option>
                {p.role !== 'operator' && <option value="operator">운영자(승인권한) 지정</option>}
                {p.role !== 'admin' && <option value="admin">관리자 지정</option>}
                {p.role !== 'member' && <option value="member">일반 회원으로</option>}
                {p.status === 'approved' ? <option value="rejected">이용 정지</option> : <option value="approved">승인으로 변경</option>}
                {p.role !== 'admin' && api.mode === 'supabase' && <option value="temp-password">임시 비밀번호 발급</option>}
              </Select>
            )}
          </div>
        ))}
      </Card>
    </>
  )
}

/** 관리자: 회원 이름·기수·연락처 수정 */
function EditMemberCard({ p, onClose, onSaved }: { p: Profile; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(p.name)
  const [cohort, setCohort] = useState(p.cohort ? String(p.cohort) : '')
  const [phone, setPhone] = useState(p.phone ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function save() {
    setError('')
    if (!name.trim()) return setError('이름을 넣어 주세요.')
    if (phone.trim() !== (p.phone ?? '') && !isValidPhone(phone)) return setError(PHONE_ERROR)
    setBusy(true)
    try {
      await api.updateMember(p.id, { name: name.trim(), cohort: cohort ? Number(cohort) : null, phone: phone.trim() })
      onSaved()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="space-y-3 ring-2 ring-gold-400">
      <p className="font-bold">회원정보 수정 <span className="text-sm font-normal text-slate-500">· {p.email}</span></p>
      <Field label="이름"><Input value={name} onChange={(e) => setName(e.target.value)} /></Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label="기수"><Input value={cohort} inputMode="numeric" onChange={(e) => setCohort(e.target.value.replace(/\D/g, ''))} /></Field>
        <Field label="연락처"><Input type="tel" value={phone} onChange={(e) => setPhone(formatPhone(e.target.value))} placeholder="010-0000-0000" /></Field>
      </div>
      <p className="text-xs text-slate-500">로그인 이메일은 여기서 바꿀 수 없어요.</p>
      <ErrorText>{error}</ErrorText>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="ghost" onClick={onClose}>취소</Button>
        <Button onClick={save} disabled={busy}>{busy ? '저장 중…' : '저장'}</Button>
      </div>
    </Card>
  )
}

/** 회비 탭: 관리자·운영자 공통 (운영자는 회비 관리에 필요한 항목만 받아 옴) */
function DuesTab() {
  const { data, error } = useLoad(() => api.duesRoster())
  if (error) return <ErrorText>{error}</ErrorText>
  if (!data) return <Loading />
  return <DuesAdmin profiles={data} />
}

export function DuesAdmin({ profiles }: { profiles: DuesMember[] }) {
  const [year, setYear] = useState(new Date().getFullYear())
  const [group, setGroup] = useState<'in' | 'out'>('in')
  const [filter, setFilter] = useState<'all' | 'paid' | 'unpaid'>('all')
  const [month, setMonth] = useState(0) // 0 = 전체(연간)
  const [showUnpaid, setShowUnpaid] = useState(false)
  const [busy, setBusy] = useState('')
  const { data, reload } = useLoad(async () => {
    const [dues, months] = await Promise.all([api.listDuesByYear(year), api.listDuesMonthsByYear(year)])
    return { dues, months }
  }, [year])
  const dues = data?.dues
  const byMember = useMemo(() => new Map((dues ?? []).map((d) => [d.member_id, d])), [dues])
  const monthsOf = useMemo(() => {
    const m = new Map<string, Map<number, DuesMonth>>()
    for (const d of data?.months ?? []) if (d.paid_at) (m.get(d.member_id) ?? m.set(d.member_id, new Map()).get(d.member_id)!).set(d.month, d)
    return m
  }, [data?.months])
  // 올해는 이번 달까지, 지난해는 12개월을 내야 할 달로 봐요.
  const now = new Date()
  const dueMonths = year < now.getFullYear() ? 12 : year > now.getFullYear() ? 0 : now.getMonth() + 1
  const isMonthly = (p: DuesMember) => p.dues_period === 'month'
  const paidMonths = (p: DuesMember) => monthsOf.get(p.id)?.size ?? 0
  const isPaid = (p: DuesMember) => (isMonthly(p) ? dueMonths > 0 && paidMonths(p) >= dueMonths : !!byMember.get(p.id)?.paid_at)

  const joined = profiles.filter((p) => p.dues_opt_in)
  const notJoined = profiles.filter((p) => !p.dues_opt_in)
  const paid = joined.filter(isPaid)
  const expected = joined.reduce((s, p) => s + yearlyDues(p), 0)
  const collected =
    (dues ?? []).filter((d) => d.paid_at).reduce((s, d) => s + d.amount, 0) +
    (data?.months ?? []).filter((d) => d.paid_at).reduce((s, d) => s + d.amount, 0)

  // 월별 보기: 월 납부 회원만, 그 달 납부 여부로 봐요.
  const monthlyJoined = joined.filter(isMonthly)
  const paidIn = (p: DuesMember) => !!monthsOf.get(p.id)?.has(month)
  const monthPaid = monthlyJoined.filter(paidIn)
  const monthExpected = monthlyJoined.reduce((s, p) => s + (p.dues_amount || 0), 0)
  // 그 달에 낸 사람: 월 납부(그 달분) + 연 납부(입금일이 그 달)
  const inMonth = (iso: string | null) => !!iso && Number(iso.slice(5, 7)) === month && Number(iso.slice(0, 4)) === year
  const nameOf = new Map(profiles.map((p) => [p.id, p]))
  const monthPayers = [
    ...(data?.months ?? []).filter((d) => d.paid_at && d.month === month).map((d) => ({ p: nameOf.get(d.member_id), amount: d.amount, paid_at: d.paid_at!, kind: 'month' as const })),
    ...(dues ?? []).filter((d) => inMonth(d.paid_at)).map((d) => ({ p: nameOf.get(d.member_id), amount: d.amount, paid_at: d.paid_at!, kind: 'year' as const })),
  ].filter((x): x is { p: DuesMember; amount: number; paid_at: string; kind: 'month' | 'year' } => !!x.p).sort((a, b) => (a.p.cohort ?? 0) - (b.p.cohort ?? 0))
  const monthCollected = monthPayers.reduce((s, x) => s + x.amount, 0)
  const monthUnpaid = monthlyJoined.filter((p) => !paidIn(p))

  const base = month ? monthlyJoined : group === 'in' ? joined : notJoined
  const list = base
    .filter((p) => (month ? (filter === 'all' ? true : filter === 'paid' ? paidIn(p) : !paidIn(p)) : group === 'out' || filter === 'all' ? true : filter === 'paid' ? isPaid(p) : !isPaid(p)))
    .sort((a, b) => (a.cohort ?? 0) - (b.cohort ?? 0))

  async function toggle(p: DuesMember) {
    const cur = byMember.get(p.id)
    const d: Dues = cur?.paid_at
      ? { ...cur, paid_at: null }
      : { member_id: p.id, year, amount: p.dues_amount || cur?.amount || 0, paid_at: new Date().toISOString().slice(0, 10), note: cur?.note ?? '' }
    await api.setDues(d)
    reload()
  }

  async function toggleMonth(p: DuesMember, month: number) {
    const key = `${p.id}-${month}`
    if (busy) return
    const cur = monthsOf.get(p.id)?.get(month)
    if (cur && !confirm(`${p.name} 님의 ${month}월 납부 확인을 취소할까요?`)) return
    setBusy(key)
    try {
      await api.setDuesMonth({ member_id: p.id, year, month, amount: cur ? cur.amount : p.dues_amount, paid_at: cur ? null : new Date().toISOString().slice(0, 10) })
      await reload()
    } finally {
      setBusy('')
    }
  }

  function exportCsv() {
    downloadCsv(
      `회비_${year}.csv`,
      ['이름', '기수', '참여', '납부 방식', '약정 금액', '연 환산', '납부 금액', '납부일', ...Array.from({ length: 12 }, (_, i) => `${i + 1}월`)],
      [...joined, ...notJoined].map((p) => {
        const d = byMember.get(p.id)
        const ms = monthsOf.get(p.id)
        const monthPaid = [...(ms?.values() ?? [])].reduce((s, x) => s + x.amount, 0)
        return [
          p.name, p.cohort, p.dues_opt_in ? '참여' : '미참여',
          p.dues_opt_in ? DUES_PERIOD_LABEL[p.dues_period ?? 'year'] : '', p.dues_opt_in ? p.dues_amount : '', p.dues_opt_in ? yearlyDues(p) : '',
          (d?.paid_at ? d.amount : 0) + monthPaid || '', d?.paid_at ?? '',
          ...Array.from({ length: 12 }, (_, i) => ms?.get(i + 1)?.paid_at ?? ''),
        ]
      }),
    )
  }

  return (
    <>
      <div className="flex items-center gap-2">
        <Select value={String(year)} onChange={(v) => setYear(Number(v))} className="w-32">
          {[0, 1, 2, 3].map((i) => {
            const y = new Date().getFullYear() - i
            return <option key={y} value={y}>{y}년</option>
          })}
        </Select>
        <Select value={String(month)} onChange={(v) => { setMonth(Number(v)); setShowUnpaid(false) }} className="w-28">
          <option value="0">전체</option>
          {Array.from({ length: 12 }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}월</option>)}
        </Select>
        <Button variant="secondary" className="ml-auto" onClick={exportCsv}>엑셀(CSV)</Button>
      </div>
      {month ? (
        <Card className="grid grid-cols-2 text-center">
          <div><p className="text-xs text-slate-500">{month}월 납부 인원</p><p className="text-xl font-extrabold">{monthPayers.length}명</p></div>
          <div><p className="text-xs text-slate-500">{month}월 모인 회비</p><p className="text-lg font-extrabold text-navy-700">{won(monthCollected)}</p></div>
        </Card>
      ) : (
      <Card className="grid grid-cols-2 gap-y-3 text-center sm:grid-cols-4">
          <div><p className="text-xs text-slate-500">납부 참여</p><p className="text-xl font-extrabold">{joined.length}명</p></div>
          <div><p className="text-xs text-slate-500">납부 완료</p><p className="text-xl font-extrabold">{paid.length}/{joined.length}</p></div>
          <div><p className="text-xs text-slate-500">약정 합계(연)</p><p className="text-lg font-extrabold">{won(expected)}</p></div>
          <div><p className="text-xs text-slate-500">모인 회비</p><p className="text-lg font-extrabold text-navy-700">{won(collected)}</p></div>
        </Card>
      )}
      {month > 0 && (
        <>
          {monthPayers.length === 0 && <Empty>{month}월에 납부한 회원이 없습니다.</Empty>}
          {monthPayers.length > 0 && (
            <Card className="divide-y divide-slate-100 p-0">
              {monthPayers.map((x) => (
                <div key={`${x.kind}-${x.p.id}`} className="flex items-center gap-3 px-4 py-3">
                  <div className="flex-1">
                    <p className="font-semibold">{x.p.name} <span className="text-sm font-normal text-slate-500">{x.p.cohort}기</span></p>
                    <p className="text-xs text-slate-500">{x.kind === 'month' ? `월 납부 · ${month}월분` : '연 납부'} · {won(x.amount)} · {formatDate(x.paid_at)} 확인</p>
                  </div>
                  {x.kind === 'month' && (
                    <button disabled={busy === `${x.p.id}-${month}`} onClick={() => toggleMonth(x.p, month)} className="text-xs font-semibold text-slate-400">취소</button>
                  )}
                </div>
              ))}
            </Card>
          )}
          {monthUnpaid.length > 0 && (
            <>
              <button onClick={() => setShowUnpaid((v) => !v)} className="w-full py-1 text-sm font-semibold text-slate-500">
                {showUnpaid ? '접기' : `${month}월분 입금 확인 전 월 납부 회원 ${monthUnpaid.length}명 보기`}
              </button>
              {showUnpaid && (
                <Card className="divide-y divide-slate-100 p-0">
                  {monthUnpaid.map((p) => (
                    <div key={p.id} className="flex items-center gap-3 px-4 py-3">
                      <div className="flex-1">
                        <p className="font-semibold">{p.name} <span className="text-sm font-normal text-slate-500">{p.cohort}기</span></p>
                        <p className="text-xs text-slate-500">월 {won(p.dues_amount)} · {month}월분 입금 확인 전</p>
                      </div>
                      <Button disabled={busy === `${p.id}-${month}`} className="px-3 py-1.5 text-xs" onClick={() => toggleMonth(p, month)}>납부 확인</Button>
                    </div>
                  ))}
                </Card>
              )}
            </>
          )}
        </>
      )}
      {!month && <div className="flex gap-1 rounded-xl bg-slate-200/70 p-1">
        {([['in', `납부 참여 ${joined.length}`], ['out', `미참여·미선택 ${notJoined.length}`]] as const).map(([v, l]) => (
          <button key={v} onClick={() => setGroup(v)} className={`flex-1 rounded-lg py-2 text-sm font-semibold ${group === v ? 'bg-white text-navy-900 shadow-sm' : 'text-slate-600'}`}>{l}</button>
        ))}
      </div>}
      {!month && group === 'in' && (
        <>
          <Select value={filter} onChange={(v) => setFilter(v as typeof filter)}>
            <option value="all">납부 상태: 모두</option>
            <option value="paid">납부 완료</option>
            <option value="unpaid">{month ? `${month}월 입금 확인 전` : '입금 확인 전 · 밀린 달 있음'}</option>
          </Select>
          {month > 0 && <p className="px-1 text-xs text-slate-500">월 납부 회원만 보여요. 연 납부 회원은 ‘전체’에서 확인해 주세요.</p>}
          {!month && joined.some(isMonthly) && <p className="px-1 text-xs text-slate-500">월 납부 회원의 지난달 입금은 위에서 해당 월을 골라 확인해 주세요.</p>}
        </>
      )}
      {!month && list.length === 0 && <Empty>{month ? '해당하는 월 납부 회원이 없습니다.' : group === 'in' ? '해당하는 회원이 없습니다.' : '미참여 회원이 없습니다.'}</Empty>}
      {!month && list.length > 0 && (
        <Card className="divide-y divide-slate-100 p-0">
          {list.map((p) => {
            const d = byMember.get(p.id)
            const ms = monthsOf.get(p.id)
            if (month) {
              const cur = ms?.get(month)
              return (
                <div key={p.id} className="flex items-center gap-3 px-4 py-3">
                  <div className="flex-1">
                    <p className="font-semibold">{p.name} <span className="text-sm font-normal text-slate-500">{p.cohort}기</span></p>
                    <p className="text-xs text-slate-500">
                      월 {won(p.dues_amount)} · {cur ? `${month}월분 ${won(cur.amount)} 납부 (${formatDate(cur.paid_at!)})` : <span className={month <= dueMonths ? 'font-semibold text-amber-700' : ''}>{month}월분 입금 확인 전</span>}
                    </p>
                  </div>
                  <Button variant={cur ? 'secondary' : 'primary'} disabled={busy === `${p.id}-${month}`} className="px-3 py-1.5 text-xs" onClick={() => toggleMonth(p, month)}>
                    {cur ? '납부 취소' : '납부 확인'}
                  </Button>
                </div>
              )
            }
            if (group === 'in' && isMonthly(p)) {
              const n = paidMonths(p)
              const behind = Math.max(0, dueMonths - n)
              const nowM = dueMonths >= 1 && dueMonths <= 12 && year === now.getFullYear() ? dueMonths : 0
              const curDone = nowM > 0 && !!ms?.has(nowM)
              return (
                <div key={p.id} className="flex items-center gap-3 px-4 py-3">
                  <div className="flex-1">
                    <p className="font-semibold">{p.name} <span className="text-sm font-normal text-slate-500">{p.cohort}기</span></p>
                    <p className="text-xs text-slate-500">
                      월 {won(p.dues_amount)} · {n}개월 납부{n > 0 && ` (${[...(ms?.keys() ?? [])].sort((x, y) => x - y).join('·')}월)`}
                      {behind > 0 && <span className="font-semibold text-amber-700"> · {behind}개월 확인 전</span>}
                    </p>
                  </div>
                  {nowM > 0 && (
                    <Button variant={curDone ? 'secondary' : 'primary'} disabled={busy === `${p.id}-${nowM}`} className="px-3 py-1.5 text-xs" onClick={() => toggleMonth(p, nowM)}>
                      {curDone ? `${nowM}월 취소` : `${nowM}월 확인`}
                    </Button>
                  )}
                </div>
              )
            }
            return (
              <div key={p.id} className="flex items-center gap-3 px-4 py-3">
                <div className="flex-1">
                  <p className="font-semibold">{p.name} <span className="text-sm font-normal text-slate-500">{p.cohort}기</span></p>
                  <p className="text-xs text-slate-500">
                    {group === 'in'
                      ? `연 ${won(p.dues_amount)} · ${d?.paid_at ? `${won(d.amount)} 납부 (${formatDate(d.paid_at)})` : '입금 확인 전'}`
                      : d?.paid_at || ms?.size ? '납부 기록 있음' : '회비 납부 미참여'}
                  </p>
                </div>
                {group === 'in' && (
                  <Button variant={d?.paid_at ? 'secondary' : 'primary'} className="px-3 py-1.5 text-xs" onClick={() => toggle(p)}>
                    {d?.paid_at ? '납부 취소' : '납부 확인'}
                  </Button>
                )}
              </div>
            )
          })}
        </Card>
      )}
    </>
  )
}

export function ChatsAdmin({ profiles }: { profiles: Profile[] }) {
  const { data, reload } = useLoad(() => api.listChatRooms())
  const approved = profiles.filter((p) => p.status === 'approved').sort((a, b) => (a.cohort ?? 0) - (b.cohort ?? 0))
  const empty: ChatInput = { kind: 'cohort', cohort: null, title: '', url: '', owner_id: null }
  const [f, setF] = useState<ChatInput>(empty)
  const [editId, setEditId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [confirming, setConfirming] = useState<string | null>(null)
  const set = <K extends keyof ChatInput>(k: K, v: ChatInput[K]) => setF((x) => ({ ...x, [k]: v }))

  async function save() {
    setError('')
    if (f.kind === 'cohort' && !f.cohort) return setError('기수를 입력해 주세요.')
    if (f.kind !== 'cohort' && !f.title.trim()) return setError('방 이름을 입력해 주세요.')
    if (!/^https?:\/\//.test(f.url.trim())) return setError('https:// 로 시작하는 오픈채팅 링크를 입력해 주세요.')
    try {
      await api.saveChatRoom({ ...f, title: f.title.trim(), url: f.url.trim() }, editId ?? undefined)
      setF(empty)
      setEditId(null)
      reload()
    } catch (e) {
      setError((e as Error).message)
    }
  }

  function edit(r: ChatRoom) {
    setF({ kind: r.kind, cohort: r.cohort, title: r.title, url: r.url, owner_id: r.owner_id })
    setEditId(r.id)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <>
      <Card className="space-y-3">
        <h3 className="font-bold">{editId ? '단톡방 수정' : '단톡방 등록'}</h3>
        <Field label="종류">
          <div className="grid grid-cols-3 gap-2">
            {(['org', 'cohort', 'other'] as ChatKind[]).map((k) => (
              <button key={k} type="button" onClick={() => set('kind', k)}
                className={`rounded-xl py-2 text-sm font-bold ring-1 ${f.kind === k ? 'bg-sea-600 text-white ring-sea-600' : 'bg-white text-slate-600 ring-slate-200'}`}>
                {k === 'org' ? '중앙회' : k === 'cohort' ? '기수' : '기타'}
              </button>
            ))}
          </div>
        </Field>
        <div className="grid grid-cols-4 gap-2">
          {f.kind === 'cohort' && (
            <Field label="기수"><Input value={f.cohort ?? ''} inputMode="numeric" onChange={(e) => { const v = e.target.value.replace(/\D/g, ''); set('cohort', v ? Number(v) : null) }} /></Field>
          )}
          <div className={f.kind === 'cohort' ? 'col-span-3' : 'col-span-4'}>
            <Field label={f.kind === 'cohort' ? '방 이름 (선택)' : '방 이름'}>
              <Input value={f.title} onChange={(e) => set('title', e.target.value)}
                placeholder={f.kind === 'cohort' ? `비우면 ‘${f.cohort ?? 'N'}기 단톡방’` : f.kind === 'org' ? '예) OCS중앙회 전체 공지방' : '예) OCS 골프 동호회'} />
            </Field>
          </div>
        </div>
        <Field label="오픈채팅 링크" hint="카카오톡 오픈채팅방 › 메뉴 › 공유 › 링크 복사 후 붙여넣기">
          <Input value={f.url} onChange={(e) => set('url', e.target.value)} placeholder="https://open.kakao.com/o/..." />
        </Field>
        <Field label="방장" hint="입장 승인은 카카오톡 오픈채팅 설정(참여 코드·방장 승인)에서 관리합니다.">
          <Select value={f.owner_id ?? ''} onChange={(v) => set('owner_id', v || null)}>
            <option value="">지정 안 함</option>
            {approved.map((p) => <option key={p.id} value={p.id}>{p.cohort}기 {p.name}</option>)}
          </Select>
        </Field>
        <ErrorText>{error}</ErrorText>
        <div className="flex gap-2">
          {editId && <Button variant="secondary" onClick={() => { setF(empty); setEditId(null); setError('') }} className="flex-1">취소</Button>}
          <Button onClick={save} className="flex-1">저장</Button>
        </div>
      </Card>
      <Card className="divide-y divide-slate-100 p-0">
        {(data ?? []).map((r) => (
          <div key={r.id} className="flex items-center gap-3 px-4 py-3">
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{chatTitle(r)}</p>
              <p className="text-xs text-slate-500">{r.kind === 'org' ? '중앙회' : r.kind === 'cohort' ? `${r.cohort}기` : '기타'} · 방장 {r.owner_name || '없음'}</p>
            </div>
            <button onClick={() => edit(r)} className="text-xs font-semibold text-navy-600">수정</button>
            {confirming === r.id ? (
              <button onClick={async () => { await api.deleteChatRoom(r.id); setConfirming(null); reload() }} className="text-xs font-bold text-red-600">정말 삭제</button>
            ) : (
              <button onClick={() => setConfirming(r.id)} className="text-xs font-semibold text-red-600">삭제</button>
            )}
          </div>
        ))}
        {data && data.length === 0 && <Empty>등록된 단톡방이 없습니다.</Empty>}
      </Card>
    </>
  )
}

export function SettingsAdmin() {
  const { data, setData } = useLoad(() => api.getSettings())
  const [msg, setMsg] = useState('')
  if (!data) return <Loading />
  return (
    <Card className="space-y-3">
      <h3 className="font-bold">회비 설정</h3>
      <p className="text-xs text-slate-500">회비는 회원이 참여 여부와 금액을 직접 정합니다.</p>
      <Field label="입금 계좌" hint="회원의 회비 화면에 표시됩니다.">
        <Input value={data.dues_account} onChange={(e) => setData({ ...data, dues_account: e.target.value })} placeholder="○○은행 000-000-000000" />
      </Field>
      <Field label="예금주">
        <Input value={data.dues_holder ?? ''} onChange={(e) => setData({ ...data, dues_holder: e.target.value })} />
      </Field>
      <h3 className="pt-2 font-bold">개인정보 보호책임자</h3>
      <Field label="이름·직책·연락처" hint="개인정보 처리방침에 표시됩니다. 예) 사무총장 홍길동 / 010-0000-0000 / ocs@example.com">
        <Textarea value={data.privacy_officer ?? ''} onChange={(e) => setData({ ...data, privacy_officer: e.target.value })} rows={2} className="min-h-16" />
      </Field>
      {msg && <p className="text-sm font-semibold text-emerald-700">{msg}</p>}
      <Button className="w-full" onClick={async () => { await api.updateSettings(data); setMsg('저장했습니다.') }}>저장</Button>
    </Card>
  )
}

/** 동문 비즈니스 등록 승인/반려 (앱 관리자 화면·관리자 사이트 공용) */
export function BusinessApprove({ linkBase = '#/business/' }: { linkBase?: string }) {
  const { data, error, reload } = useLoad(() => api.listAllBusinesses())
  const { isAdmin, stats } = useViewStats('business')
  const [filter, setFilter] = useState<Business['status']>('pending')
  const list = (data ?? []).filter((b) => b.status === filter)
  const count = (s: Business['status']) => (data ?? []).filter((b) => b.status === s).length

  async function decide(b: Business, status: 'approved' | 'rejected') {
    let reason = ''
    if (status === 'rejected') {
      const r = prompt(`'${b.name}' 반려 사유를 입력해 주세요 (회원에게 알림으로 전달돼요)`, '')
      if (r === null) return
      reason = r.trim()
    }
    await api.decideBusiness(b.id, status, reason)
    reload()
  }

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        {(['pending', 'approved', 'rejected'] as const).map((s) => (
          <button key={s} onClick={() => setFilter(s)} className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold ${filter === s ? 'border-navy-900 bg-navy-900 text-white' : 'border-slate-300 bg-white text-slate-600'}`}>
            {STATUS_LABEL[s]} {count(s)}
          </button>
        ))}
      </div>
      <ErrorText>{error}</ErrorText>
      {!data && !error && <Loading />}
      {data && list.length === 0 && <Empty>{filter === 'pending' ? '심사할 업체가 없습니다.' : '해당하는 업체가 없습니다.'}</Empty>}
      {list.map((b) => (
        <Card key={b.id} className="space-y-3">
          <div className="flex items-start gap-3">
            <Logo b={b} size={52} />
            <div className="min-w-0 flex-1">
              <p className="font-bold">{b.name} <span className="text-sm font-normal text-slate-500">· {b.category}</span></p>
              <p className="text-sm text-slate-500">신청 {b.owner_cohort ?? '?'}기 {b.owner_name} · 대표 {b.ceo || '-'} · {formatDate(b.updated_at)}</p>
              <p className="mt-1 line-clamp-3 text-sm whitespace-pre-wrap text-slate-700">{b.intro}</p>
              {b.benefit && <p className="mt-1 text-sm font-semibold text-amber-700">🎁 {b.benefit}</p>}
              <p className="mt-1 text-xs text-slate-500">{[b.address, b.phone, b.website].filter(Boolean).join(' · ')}</p>
              {b.reject_reason && <p className="mt-1 text-xs text-red-600">반려 사유: {b.reject_reason}</p>}
              {isAdmin && b.status === 'approved' && <p className="mt-1 text-xs font-semibold text-slate-500">{viewText(stats[b.id])}</p>}
            </div>
          </div>
          {b.images.length > 0 && (
            <div className="flex gap-2 overflow-x-auto">{b.images.map((src) => <img key={src} src={src} alt="" className="h-20 w-20 shrink-0 rounded-lg object-cover" />)}</div>
          )}
          <div className="flex gap-2">
            {linkBase.startsWith('#') ? (
              <Link to={`/business/${b.id}`} className="rounded-xl bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-700">자세히</Link>
            ) : (
              <a href={linkBase + b.id} target="_blank" rel="noreferrer" className="rounded-xl bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-700">앱에서 보기</a>
            )}
            <span className="flex-1" />
            {b.status !== 'approved' && <Button className="px-4 py-2 text-sm" onClick={() => decide(b, 'approved')}>승인</Button>}
            {b.status !== 'rejected' && <Button variant="danger" className="px-4 py-2 text-sm" onClick={() => decide(b, 'rejected')}>반려</Button>}
          </div>
        </Card>
      ))}
    </div>
  )
}

/** 집행부 지정 (직책·담당 역할·표시 순서) */
export function ExecsAdmin({ profiles, onChange }: { profiles: Profile[]; onChange: () => void }) {
  const approved = profiles.filter((p) => p.status === 'approved').sort((a, b) => (a.cohort ?? 0) - (b.cohort ?? 0) || a.name.localeCompare(b.name, 'ko'))
  const execs = approved.filter((p) => p.exec_title).sort((a, b) => a.exec_order - b.exec_order)
  const [id, setId] = useState('')
  const [title, setTitle] = useState('')
  const [duty, setDuty] = useState('')
  const [order, setOrder] = useState('')
  const [error, setError] = useState('')

  function pick(pid: string) {
    const p = profiles.find((x) => x.id === pid)
    setId(pid)
    setTitle(p?.exec_title ?? '')
    setDuty(p?.exec_duty ?? '')
    setOrder(p?.exec_title ? String(p.exec_order) : String((execs.at(-1)?.exec_order ?? 0) + 1))
  }
  async function save(pid: string, exec_title: string, exec_duty: string, exec_order: number) {
    setError('')
    try {
      await api.updateMember(pid, { exec_title, exec_duty, exec_order })
      setId('')
      onChange()
    } catch (e) {
      setError((e as Error).message)
    }
  }

  return (
    <>
      <Card className="space-y-3">
        <h3 className="font-bold">집행부 지정 · 수정</h3>
        <p className="text-xs text-slate-500">회원이 내 정보에서 직접 등록해요. 여기서는 순서 조정·수정·해제를 할 수 있어요.</p>
        <Field label="회원">
          <Select value={id} onChange={pick}>
            <option value="">선택</option>
            {approved.map((p) => <option key={p.id} value={p.id}>{p.cohort}기 {p.name}{p.exec_title ? ` (${p.exec_title})` : ''}</option>)}
          </Select>
        </Field>
        {id && (
          <>
            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-2">
                <Field label="직책">
                  <Input list="exec-titles-app" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="예) 회장" />
                  <datalist id="exec-titles-app">{EXEC_TITLES.map((t) => <option key={t} value={t} />)}</datalist>
                </Field>
              </div>
              <Field label="순서"><Input value={order} inputMode="numeric" onChange={(e) => setOrder(e.target.value.replace(/\D/g, ''))} /></Field>
            </div>
            <Field label="담당 역할"><Input value={duty} onChange={(e) => setDuty(e.target.value)} placeholder="예) 회비 관리 · 결산 보고" /></Field>
            <ErrorText>{error}</ErrorText>
            <Button className="w-full" onClick={() => (title.trim() ? save(id, title.trim(), duty.trim(), Number(order || 100)) : setError('직책을 입력해 주세요.'))}>저장</Button>
          </>
        )}
      </Card>
      <Card className="divide-y divide-slate-100 p-0">
        {execs.map((p) => (
          <div key={p.id} className="flex items-center gap-3 px-4 py-3">
            <span className="w-7 text-center text-xs text-slate-400">{p.exec_order}</span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold"><span className="text-sea-600">{p.exec_title}</span> {p.name} <span className="text-sm font-normal text-slate-500">{p.cohort}기</span></p>
              {p.exec_duty && <p className="truncate text-xs text-slate-500">{p.exec_duty}</p>}
            </div>
            <button onClick={() => pick(p.id)} className="text-xs font-semibold text-navy-600">수정</button>
            <button onClick={() => { if (confirm(`${p.name} 님을 집행부에서 해제할까요?`)) save(p.id, '', '', 100) }} className="text-xs font-semibold text-red-600">해제</button>
          </div>
        ))}
        {execs.length === 0 && <Empty>지정된 집행부가 없습니다.</Empty>}
      </Card>
    </>
  )
}

/** 홈 바로가기·게시판 메뉴 켜기/끄기 (다른 단체에서도 필요한 메뉴만 골라 쓸 수 있게) */
export function MenusAdmin() {
  const { data, setData } = useLoad(() => api.getMenus())
  const [msg, setMsg] = useState('')
  if (!data) return <Loading />
  const set = (m: Menus) => {
    setData(m)
    setMsg('')
  }
  return (
    <Card className="space-y-3">
      <h3 className="font-bold">홈 바로가기 메뉴</h3>
      <p className="text-xs leading-relaxed break-keep text-slate-500">끈 메뉴는 홈 바로가기와 관련 목록(게시판 탭·홈 영역)에서 숨겨져요. 기존 글과 데이터는 그대로 남아 있어 다시 켜면 그대로 보여요.</p>
      <div className="divide-y divide-slate-100">
        {MENU_LIST.map((m) => (
          <div key={m.key} className="py-2">
            <Toggle checked={menuOn(data, m.key)} onChange={(v) => set({ ...data, [m.key]: v })} label={m.label} />
          </div>
        ))}
      </div>
      {msg && <p className="text-sm font-semibold text-emerald-700">{msg}</p>}
      <Button
        className="w-full"
        onClick={async () => {
          await api.saveMenus(data)
          dropLoadCache('menus')
          setMsg('저장했습니다. 회원 화면에는 앱을 다시 열면 반영돼요.')
        }}
      >
        저장
      </Button>
    </Card>
  )
}

/** 게시글·댓글 신고 목록 (관리자만) */
export function ReportsAdmin({ profiles }: { profiles: Profile[] }) {
  const { data, error, reload } = useLoad(() => api.listReports())
  const name = (id: string) => {
    const p = profiles.find((x) => x.id === id)
    return p ? `${p.cohort ?? '?'}기 ${p.name}` : '알 수 없음'
  }
  return (
    <div className="space-y-3">
      <p className="px-1 text-xs leading-relaxed break-keep text-slate-500">회원이 신고한 글·댓글이에요. 글을 열어 확인한 뒤 필요하면 삭제하고, [처리 완료]를 눌러 목록에서 지워 주세요.</p>
      <ErrorText>{error}</ErrorText>
      {!data && !error && <Loading />}
      {data && data.length === 0 && <Empty>접수된 신고가 없습니다.</Empty>}
      {(data ?? []).map((r) => (
        <Card key={r.id} className="space-y-2">
          <p className="flex items-center gap-2 text-sm">
            <Badge tone="red">{r.kind === 'post' ? '글 신고' : '댓글 신고'}</Badge>
            <span className="text-xs text-slate-500">{name(r.reporter_id)} · {ago(r.created_at)}</span>
          </p>
          <p className="text-[15px] whitespace-pre-line">{r.reason || '(사유 없음)'}</p>
          <div className="flex gap-2">
            {r.post_id ? (
              <Link to={`/board/${r.post_id}`} className="rounded-xl bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-700">글 보기</Link>
            ) : (
              <span className="rounded-xl bg-slate-100 px-3 py-2 text-sm text-slate-400">삭제된 글</span>
            )}
            <span className="flex-1" />
            <Button className="px-4 py-2 text-sm" onClick={async () => { await api.deleteReport(r.id); reload() }}>처리 완료</Button>
          </div>
        </Card>
      ))}
    </div>
  )
}
