import { useMemo, useState } from 'react'
import { Avatar, Badge, Button, Card, Empty, ErrorText, Field, Input, Loading, Page, Select, useLoad } from '../components/ui'
import { api } from '../lib/api'
import { useMe } from '../lib/auth'
import { formatDate, won } from '../lib/format'
import type { Dues, Profile } from '../lib/types'

type Tab = 'approve' | 'members' | 'dues' | 'chats' | 'settings'
const TABS: { value: Tab; label: string }[] = [
  { value: 'approve', label: '가입 승인' },
  { value: 'members', label: '회원 관리' },
  { value: 'dues', label: '회비 관리' },
  { value: 'chats', label: '단톡방' },
  { value: 'settings', label: '설정' },
]

export default function Admin() {
  const [tab, setTab] = useState<Tab>('approve')
  const { data: profiles, error, reload } = useLoad(() => api.listAllProfiles())
  const pending = (profiles ?? []).filter((p) => p.status === 'pending')

  return (
    <Page title="관리자" back>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {TABS.map((t) => (
          <button
            key={t.value}
            onClick={() => setTab(t.value)}
            className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold ${tab === t.value ? 'bg-navy-900 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200'}`}
          >
            {t.label}
            {t.value === 'approve' && pending.length > 0 && <span className="ml-1.5 rounded-full bg-red-500 px-1.5 text-xs text-white">{pending.length}</span>}
          </button>
        ))}
      </div>
      <ErrorText>{error}</ErrorText>
      {!profiles && !error && <Loading />}
      {profiles && tab === 'approve' && <Approve pending={pending} onChange={reload} />}
      {profiles && tab === 'members' && <Members profiles={profiles} onChange={reload} />}
      {profiles && tab === 'dues' && <DuesAdmin profiles={profiles.filter((p) => p.status === 'approved')} />}
      {tab === 'chats' && <ChatsAdmin />}
      {tab === 'settings' && <SettingsAdmin />}
    </Page>
  )
}

export function Approve({ pending, onChange }: { pending: Profile[]; onChange: () => void }) {
  if (pending.length === 0) return <Empty>대기 중인 가입 신청이 없습니다.</Empty>
  return (
    <>
      <p className="px-1 text-xs text-slate-500">기수·이름·연락처로 동문 여부를 확인한 뒤 승인해 주세요.</p>
      {pending.map((p) => (
        <Card key={p.id} className="space-y-3">
          <div className="flex items-center gap-3">
            <Avatar name={p.name} />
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
    </>
  )
}

export function Members({ profiles, onChange }: { profiles: Profile[]; onChange: () => void }) {
  const me = useMe()
  const [q, setQ] = useState('')
  const list = profiles
    .filter((p) => p.status !== 'pending')
    .filter((p) => `${p.name} ${p.cohort} ${p.email}`.includes(q.trim()))
    .sort((a, b) => (a.cohort ?? 0) - (b.cohort ?? 0))

  return (
    <>
      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="이름, 기수, 이메일 검색" />
      <p className="px-1 text-xs text-slate-500">
        승인 {profiles.filter((p) => p.status === 'approved').length}명 · 거절 {profiles.filter((p) => p.status === 'rejected').length}명
      </p>
      <Card className="divide-y divide-slate-100 p-0">
        {list.map((p) => (
          <div key={p.id} className="flex items-center gap-3 px-4 py-3">
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1.5 font-semibold">
                {p.name} <span className="text-sm font-normal text-slate-500">{p.cohort}기</span>
                {p.role === 'admin' && <Badge tone="gold">관리자</Badge>}
                {p.status === 'rejected' && <Badge tone="red">거절됨</Badge>}
              </p>
              <p className="truncate text-xs text-slate-500">{p.email}</p>
            </div>
            {p.id !== me.id && (
              <Select
                value=""
                className="w-28 py-1.5 text-xs"
                onChange={async (v) => {
                  if (v === 'admin' || v === 'member') await api.setMemberRole(p.id, v)
                  if (v === 'approved' || v === 'rejected') await api.setMemberStatus(p.id, v)
                  onChange()
                }}
              >
                <option value="">관리 ▾</option>
                {p.role === 'member' ? <option value="admin">관리자 지정</option> : <option value="member">관리자 해제</option>}
                {p.status === 'approved' ? <option value="rejected">이용 정지</option> : <option value="approved">승인으로 변경</option>}
              </Select>
            )}
          </div>
        ))}
      </Card>
    </>
  )
}

export function DuesAdmin({ profiles }: { profiles: Profile[] }) {
  const [year, setYear] = useState(new Date().getFullYear())
  const [filter, setFilter] = useState<'all' | 'paid' | 'unpaid'>('all')
  const { data: settings } = useLoad(() => api.getSettings())
  const { data: dues, reload } = useLoad(() => api.listDuesByYear(year), [year])
  const byMember = useMemo(() => new Map((dues ?? []).map((d) => [d.member_id, d])), [dues])

  const paid = profiles.filter((p) => byMember.get(p.id)?.paid_at)
  const total = (dues ?? []).filter((d) => d.paid_at).reduce((s, d) => s + d.amount, 0)
  const list = profiles
    .filter((p) => (filter === 'all' ? true : filter === 'paid' ? byMember.get(p.id)?.paid_at : !byMember.get(p.id)?.paid_at))
    .sort((a, b) => (a.cohort ?? 0) - (b.cohort ?? 0))

  async function toggle(p: Profile) {
    const cur = byMember.get(p.id)
    const d: Dues = cur?.paid_at
      ? { ...cur, paid_at: null }
      : { member_id: p.id, year, amount: cur?.amount || settings?.annual_dues || 0, paid_at: new Date().toISOString().slice(0, 10), note: cur?.note ?? '' }
    await api.setDues(d)
    reload()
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
        <Select value={filter} onChange={(v) => setFilter(v as typeof filter)} className="flex-1">
          <option value="all">전체</option>
          <option value="paid">납부</option>
          <option value="unpaid">미납</option>
        </Select>
      </div>
      <Card className="grid grid-cols-3 text-center">
        <div><p className="text-xs text-slate-500">납부율</p><p className="text-xl font-extrabold">{profiles.length ? Math.round((paid.length / profiles.length) * 100) : 0}%</p></div>
        <div><p className="text-xs text-slate-500">납부/전체</p><p className="text-xl font-extrabold">{paid.length}/{profiles.length}</p></div>
        <div><p className="text-xs text-slate-500">모인 회비</p><p className="text-lg font-extrabold">{won(total)}</p></div>
      </Card>
      <Card className="divide-y divide-slate-100 p-0">
        {list.map((p) => {
          const d = byMember.get(p.id)
          return (
            <div key={p.id} className="flex items-center gap-3 px-4 py-3">
              <div className="flex-1">
                <p className="font-semibold">{p.name} <span className="text-sm font-normal text-slate-500">{p.cohort}기</span></p>
                <p className="text-xs text-slate-500">{d?.paid_at ? `${won(d.amount)} · ${formatDate(d.paid_at)}` : '미납'}</p>
              </div>
              <Button variant={d?.paid_at ? 'secondary' : 'primary'} className="px-3 py-1.5 text-xs" onClick={() => toggle(p)}>
                {d?.paid_at ? '납부 취소' : '납부 처리'}
              </Button>
            </div>
          )
        })}
      </Card>
    </>
  )
}

export function ChatsAdmin() {
  const { data, reload } = useLoad(() => api.listCohortChats())
  const [cohort, setCohort] = useState('')
  const [url, setUrl] = useState('')
  const [error, setError] = useState('')

  async function add() {
    setError('')
    if (!cohort || !/^https?:\/\//.test(url)) return setError('기수와 https:// 로 시작하는 링크를 입력해 주세요.')
    await api.upsertCohortChat({ cohort: Number(cohort), url: url.trim() })
    setCohort('')
    setUrl('')
    reload()
  }

  return (
    <>
      <Card className="space-y-3">
        <h3 className="font-bold">단톡방 링크 등록·변경</h3>
        <div className="grid grid-cols-4 gap-2">
          <Field label="기수"><Input value={cohort} inputMode="numeric" onChange={(e) => setCohort(e.target.value.replace(/\D/g, ''))} /></Field>
          <div className="col-span-3"><Field label="오픈채팅 링크"><Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://open.kakao.com/o/..." /></Field></div>
        </div>
        <ErrorText>{error}</ErrorText>
        <Button onClick={add} className="w-full">저장</Button>
      </Card>
      <Card className="divide-y divide-slate-100 p-0">
        {(data ?? []).map((c) => (
          <div key={c.cohort} className="flex items-center gap-3 px-4 py-3">
            <span className="w-14 font-bold">{c.cohort}기</span>
            <span className="flex-1 truncate text-sm text-slate-500">{c.url}</span>
            <button onClick={async () => { if (confirm(`${c.cohort}기 링크를 삭제할까요?`)) { await api.deleteCohortChat(c.cohort); reload() } }} className="text-xs font-semibold text-red-600">삭제</button>
          </div>
        ))}
        {data && data.length === 0 && <Empty>등록된 링크가 없습니다.</Empty>}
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
      <Field label="연회비 (원)">
        <Input value={data.annual_dues} inputMode="numeric" onChange={(e) => setData({ ...data, annual_dues: Number(e.target.value.replace(/\D/g, '')) || 0 })} />
      </Field>
      <Field label="입금 계좌" hint="회원의 회비 화면에 표시됩니다.">
        <Input value={data.dues_account} onChange={(e) => setData({ ...data, dues_account: e.target.value })} placeholder="○○은행 000-000-000000 (예금주)" />
      </Field>
      {msg && <p className="text-sm font-semibold text-emerald-700">{msg}</p>}
      <Button className="w-full" onClick={async () => { await api.updateSettings(data); setMsg('저장했습니다.') }}>저장</Button>
    </Card>
  )
}
