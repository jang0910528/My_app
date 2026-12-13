import { useState } from 'react'
import { Badge, Button, Card, Empty, ErrorText, Field, Icon, Input, Loading, Page, Textarea, useLoad } from '../components/ui'
import { api } from '../lib/api'
import { useMe } from '../lib/auth'
import { dday, formatDateTime } from '../lib/format'
import type { EventItem } from '../lib/types'

export default function Events() {
  const me = useMe()
  const isAdmin = me.role === 'admin'
  const [showForm, setShowForm] = useState(false)
  const [showPast, setShowPast] = useState(false)
  const { data, error, reload } = useLoad(() => api.listEvents())

  const today = new Date(new Date().toDateString())
  const upcoming = (data ?? []).filter((e) => new Date(e.starts_at) >= today)
  const past = (data ?? []).filter((e) => new Date(e.starts_at) < today).reverse()

  return (
    <Page
      title="행사 일정"
      action={
        isAdmin && (
          <button onClick={() => setShowForm((v) => !v)} className="flex items-center gap-1 rounded-full bg-gold-400 px-3 py-1.5 text-sm font-bold text-navy-900">
            <Icon name="plus" size={16} /> 행사 등록
          </button>
        )
      }
    >
      {showForm && <EventForm onDone={() => { setShowForm(false); reload() }} />}
      <ErrorText>{error}</ErrorText>
      {!data && !error && <Loading />}
      {data && upcoming.length === 0 && <Empty>예정된 행사가 없습니다.</Empty>}
      {upcoming.map((e) => <EventCard key={e.id} event={e} onDeleted={reload} />)}
      {past.length > 0 && (
        <button onClick={() => setShowPast((v) => !v)} className="w-full py-2 text-sm font-semibold text-slate-500">
          {showPast ? '지난 행사 접기' : `지난 행사 ${past.length}개 보기`}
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

  async function answer(attending: boolean) {
    await api.setRsvp(e.id, attending)
    reload()
  }

  return (
    <Card className={`space-y-3 ${past ? 'opacity-70' : ''}`}>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="text-lg font-bold">{e.title}</h3>
          <p className="mt-0.5 text-sm text-slate-600">🗓 {formatDateTime(e.starts_at)}</p>
          {e.location && <p className="text-sm text-slate-600">📍 {e.location}</p>}
        </div>
        <Badge tone={past ? 'gray' : 'navy'}>{dday(e.starts_at)}</Badge>
      </div>
      {e.description && <p className="text-sm whitespace-pre-line text-slate-700">{e.description}</p>}

      {!past && (
        <div className="grid grid-cols-2 gap-2">
          <Button variant={mine?.attending === true ? 'primary' : 'secondary'} onClick={() => answer(true)}>
            {mine?.attending === true ? '✓ ' : ''}참석
          </Button>
          <Button variant={mine?.attending === false ? 'primary' : 'secondary'} onClick={() => answer(false)}>
            {mine?.attending === false ? '✓ ' : ''}불참
          </Button>
        </div>
      )}

      <button onClick={() => setOpen((v) => !v)} className="flex w-full items-center justify-between text-sm text-slate-600">
        <span>참석 <b className="text-navy-700">{yes.length}</b>명 · 불참 {no.length}명</span>
        <span className="text-xs font-semibold">{open ? '접기' : '명단 보기'}</span>
      </button>
      {open && (
        <div className="space-y-1 rounded-xl bg-slate-50 p-3 text-sm">
          <p><b>참석:</b> {yes.map((r) => r.member_name).join(', ') || '없음'}</p>
          <p className="text-slate-500"><b>불참:</b> {no.map((r) => r.member_name).join(', ') || '없음'}</p>
        </div>
      )}
      {me.role === 'admin' && (
        <button
          onClick={async () => {
            if (!confirm('이 행사를 삭제할까요?')) return
            await api.deleteEvent(e.id)
            onDeleted()
          }}
          className="text-xs font-semibold text-red-600"
        >
          행사 삭제
        </button>
      )}
    </Card>
  )
}

function EventForm({ onDone }: { onDone: () => void }) {
  const [title, setTitle] = useState('')
  const [date, setDate] = useState('')
  const [time, setTime] = useState('18:00')
  const [location, setLocation] = useState('')
  const [description, setDescription] = useState('')
  const [error, setError] = useState('')

  async function submit() {
    if (!title.trim() || !date) return setError('행사명과 날짜를 입력해 주세요.')
    try {
      await api.createEvent({
        title: title.trim(),
        location: location.trim(),
        description: description.trim(),
        starts_at: new Date(`${date}T${time || '00:00'}`).toISOString(),
      })
      onDone()
    } catch (e) {
      setError((e as Error).message)
    }
  }

  return (
    <Card className="space-y-3 ring-2 ring-gold-400">
      <h3 className="font-bold">새 행사 등록</h3>
      <Field label="행사명"><Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="정기총회" /></Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label="날짜"><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label="시간"><Input type="time" value={time} onChange={(e) => setTime(e.target.value)} /></Field>
      </div>
      <Field label="장소"><Input value={location} onChange={(e) => setLocation(e.target.value)} /></Field>
      <Field label="내용"><Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} className="min-h-20" /></Field>
      <ErrorText>{error}</ErrorText>
      <Button onClick={submit} className="w-full">등록</Button>
    </Card>
  )
}
