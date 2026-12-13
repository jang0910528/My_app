import { useState } from 'react'
import { Badge, Button, Card, Empty, ErrorText, Field, Icon, Input, Loading, Page, Textarea, useLoad } from '../components/ui'
import { api } from '../lib/api'
import { useMe } from '../lib/auth'
import { dday, formatDateTime } from '../lib/format'
import type { EventItem, EventKind } from '../lib/types'

export const KIND_LABEL: Record<EventKind, string> = { official: '공식 행사', branch: '지역모임', group: '별도모임' }
type Filter = 'all' | EventKind

export default function Events() {
  const [filter, setFilter] = useState<Filter>('all')
  const [showForm, setShowForm] = useState(false)
  const [showPast, setShowPast] = useState(false)
  const { data, error, reload } = useLoad(() => api.listEvents())

  const today = new Date(new Date().toDateString())
  const shown = (data ?? []).filter((e) => filter === 'all' || e.kind === filter)
  const upcoming = shown.filter((e) => new Date(e.starts_at) >= today)
  const past = shown.filter((e) => new Date(e.starts_at) < today).reverse()

  return (
    <Page
      title="모임·행사"
      action={
        <button onClick={() => setShowForm((v) => !v)} className="flex items-center gap-1 rounded-full bg-gold-400 px-3 py-1.5 text-sm font-bold text-navy-900">
          <Icon name="plus" size={16} /> 모임 만들기
        </button>
      }
    >
      {showForm && <EventForm onDone={() => { setShowForm(false); reload() }} />}
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4">
        {(['all', 'official', 'branch', 'group'] as Filter[]).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold ${filter === f ? 'bg-navy-900 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200'}`}
          >
            {f === 'all' ? '전체' : KIND_LABEL[f]}
          </button>
        ))}
      </div>
      <p className="px-1 text-xs text-slate-500">지역모임·별도모임은 누구나 만들고 자유롭게 참여 신청할 수 있어요.</p>
      <ErrorText>{error}</ErrorText>
      {!data && !error && <Loading />}
      {data && upcoming.length === 0 && <Empty>예정된 모임이 없습니다. 첫 모임을 만들어 보세요!</Empty>}
      {upcoming.map((e) => <EventCard key={e.id} event={e} onDeleted={reload} />)}
      {past.length > 0 && (
        <button onClick={() => setShowPast((v) => !v)} className="w-full py-2 text-sm font-semibold text-slate-500">
          {showPast ? '지난 모임 접기' : `지난 모임 ${past.length}개 보기`}
        </button>
      )}
      {showPast && past.map((e) => <EventCard key={e.id} event={e} onDeleted={reload} past />)}
    </Page>
  )
}

function EventCard({ event: e, onDeleted, past }: { event: EventItem; onDeleted: () => void; past?: boolean }) {
  const me = useMe()
  const [open, setOpen] = useState(false)
  const { data: rsvps, reload } = useLoad(() => api.listRsvps(e.id), [e.id])
  const mine = rsvps?.find((r) => r.member_id === me.id)
  const yes = (rsvps ?? []).filter((r) => r.attending)
  const no = (rsvps ?? []).filter((r) => !r.attending)
  const canEdit = me.role === 'admin' || e.created_by === me.id

  async function answer(attending: boolean) {
    await api.setRsvp(e.id, attending)
    reload()
  }

  return (
    <Card className={`space-y-3 ${past ? 'opacity-70' : ''}`}>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="mb-0.5 flex items-center gap-1.5 text-xs font-bold">
            <span className={e.kind === 'official' ? 'text-navy-600' : e.kind === 'branch' ? 'text-emerald-700' : 'text-amber-700'}>{KIND_LABEL[e.kind]}</span>
            {e.kind !== 'official' && e.creator_name && <span className="font-normal text-slate-400">· {e.creator_name} 님이 만듦</span>}
          </p>
          <h3 className="text-lg font-bold">{e.title}</h3>
          <p className="mt-0.5 text-sm text-slate-600">🗓 {formatDateTime(e.starts_at)}</p>
          {e.location && <p className="text-sm text-slate-600">📍 {e.location}</p>}
        </div>
        <Badge tone={past ? 'gray' : 'navy'}>{dday(e.starts_at)}</Badge>
      </div>
      {e.kind !== 'official' && (e.leader || e.secretary || canEdit) && (
        <StaffBox event={e} canEdit={canEdit} onSaved={onDeleted} />
      )}
      {e.description && <p className="text-sm whitespace-pre-line text-slate-700">{e.description}</p>}

      {!past && (
        <div className="grid grid-cols-2 gap-2">
          <Button variant={mine?.attending === true ? 'primary' : 'secondary'} onClick={() => answer(true)}>
            {mine?.attending === true ? '✓ 참여 신청함' : '참여 신청'}
          </Button>
          <Button variant={mine?.attending === false ? 'primary' : 'secondary'} onClick={() => answer(false)}>
            {mine?.attending === false ? '✓ ' : ''}불참
          </Button>
        </div>
      )}

      <button onClick={() => setOpen((v) => !v)} className="flex w-full items-center justify-between text-sm text-slate-600">
        <span>참여 <b className="text-navy-700">{yes.length}</b>명 · 불참 {no.length}명</span>
        <span className="text-xs font-semibold">{open ? '접기' : '명단 보기'}</span>
      </button>
      {open && (
        <div className="space-y-1 rounded-xl bg-slate-50 p-3 text-sm">
          <p><b>참여:</b> {yes.map((r) => r.member_name).join(', ') || '없음'}</p>
          <p className="text-slate-500"><b>불참:</b> {no.map((r) => r.member_name).join(', ') || '없음'}</p>
        </div>
      )}
      {canEdit && (
        <button
          onClick={async () => {
            if (!confirm('이 모임을 삭제할까요?')) return
            await api.deleteEvent(e.id)
            onDeleted()
          }}
          className="text-xs font-semibold text-red-600"
        >
          모임 삭제
        </button>
      )}
    </Card>
  )
}

function EventForm({ onDone }: { onDone: () => void }) {
  const me = useMe()
  const [kind, setKind] = useState<EventKind>('branch')
  const [title, setTitle] = useState('')
  const [date, setDate] = useState('')
  const [time, setTime] = useState('18:00')
  const [location, setLocation] = useState('')
  const [description, setDescription] = useState('')
  const [leader, setLeader] = useState('')
  const [secretary, setSecretary] = useState('')
  const [error, setError] = useState('')

  async function submit() {
    if (!title.trim() || !date) return setError('모임 이름과 날짜를 입력해 주세요.')
    try {
      await api.createEvent({
        kind,
        title: title.trim(),
        location: location.trim(),
        description: description.trim(),
        leader: kind !== 'official' ? leader.trim() : '',
        secretary: kind !== 'official' ? secretary.trim() : '',
        starts_at: new Date(`${date}T${time || '00:00'}`).toISOString(),
      })
      onDone()
    } catch (e) {
      setError((e as Error).message)
    }
  }

  return (
    <Card className="space-y-3 ring-2 ring-gold-400">
      <h3 className="font-bold">모임 만들기</h3>
      <div className="flex gap-2">
        {(['branch', 'group', ...(me.role === 'admin' ? ['official'] : [])] as EventKind[]).map((k) => (
          <button key={k} onClick={() => setKind(k)} className={`flex-1 rounded-xl py-2 text-sm font-semibold ring-1 ${kind === k ? 'bg-navy-900 text-white ring-navy-900' : 'bg-white text-slate-600 ring-slate-200'}`}>
            {KIND_LABEL[k]}
          </button>
        ))}
      </div>
      <Field label="모임 이름"><Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={kind === 'branch' ? '부산 지역 정기모임' : kind === 'group' ? '골프 모임 / 등산 모임' : '정기총회'} /></Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label="날짜"><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label="시간"><Input type="time" value={time} onChange={(e) => setTime(e.target.value)} /></Field>
      </div>
      <Field label="장소"><Input value={location} onChange={(e) => setLocation(e.target.value)} /></Field>
      {kind !== 'official' && (
        <div className="grid grid-cols-2 gap-2">
          <Field label="모임장(회장)"><Input value={leader} onChange={(e) => setLeader(e.target.value)} placeholder="홍길동 (98기)" /></Field>
          <Field label="총무"><Input value={secretary} onChange={(e) => setSecretary(e.target.value)} placeholder="김바다 (110기)" /></Field>
        </div>
      )}
      <Field label="내용"><Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} className="min-h-20" /></Field>
      <ErrorText>{error}</ErrorText>
      <Button onClick={submit} className="w-full">만들기</Button>
    </Card>
  )
}

function StaffBox({ event: e, canEdit, onSaved }: { event: EventItem; canEdit: boolean; onSaved: () => void }) {
  const [editing, setEditing] = useState(false)
  const [leader, setLeader] = useState(e.leader ?? '')
  const [secretary, setSecretary] = useState(e.secretary ?? '')
  const [error, setError] = useState('')

  async function save() {
    try {
      await api.updateEventStaff(e.id, leader.trim(), secretary.trim())
      setEditing(false)
      onSaved()
    } catch (err) {
      setError((err as Error).message)
    }
  }

  if (editing)
    return (
      <div className="space-y-2 rounded-xl bg-emerald-50 p-3">
        <div className="grid grid-cols-2 gap-2">
          <Field label="모임장(회장)"><Input value={leader} onChange={(ev) => setLeader(ev.target.value)} placeholder="홍길동 (98기)" /></Field>
          <Field label="총무"><Input value={secretary} onChange={(ev) => setSecretary(ev.target.value)} placeholder="김바다 (110기)" /></Field>
        </div>
        <ErrorText>{error}</ErrorText>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" onClick={() => setEditing(false)}>취소</Button>
          <Button onClick={save}>저장</Button>
        </div>
      </div>
    )

  return (
    <div className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-sm">
      <div className="min-w-0 flex-1 space-y-0.5">
        <p><span className="font-semibold text-emerald-800">모임장</span> <span className="text-slate-700">{e.leader || '미정'}</span></p>
        <p><span className="font-semibold text-emerald-800">총무</span> <span className="text-slate-700">{e.secretary || '미정'}</span></p>
      </div>
      {canEdit && <button onClick={() => setEditing(true)} className="shrink-0 text-xs font-semibold text-emerald-700">수정</button>}
    </div>
  )
}
