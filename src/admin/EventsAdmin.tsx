import { useState } from 'react'
import { Badge, Button, Card, Empty, ErrorText, Field, Input, Textarea, useLoad } from '../components/ui'
import { api } from '../lib/api'
import { downloadCsv } from '../lib/csv'
import { dday, formatDateTime } from '../lib/format'
import type { EventItem, EventKind } from '../lib/types'
import { KIND_LABEL } from '../pages/Events'

export default function EventsAdmin() {
  const { data, reload } = useLoad(() => api.listEvents())
  const sorted = [...(data ?? [])].sort((a, b) => b.starts_at.localeCompare(a.starts_at))

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
      <div className="space-y-3">
        {data && sorted.length === 0 && <Empty>등록된 행사가 없습니다.</Empty>}
        {sorted.map((e) => <EventRow key={e.id} event={e} onDeleted={reload} />)}
      </div>
      <NewEvent onDone={reload} />
    </div>
  )
}

function EventRow({ event: e, onDeleted }: { event: EventItem; onDeleted: () => void }) {
  const { data: rsvps } = useLoad(() => api.listRsvps(e.id), [e.id])
  const [confirming, setConfirming] = useState(false)
  const yes = (rsvps ?? []).filter((r) => r.attending)
  const no = (rsvps ?? []).filter((r) => !r.attending)
  const past = new Date(e.starts_at) < new Date(new Date().toDateString())

  return (
    <Card className={`space-y-2 ${past ? 'opacity-70' : ''}`}>
      <div className="flex items-start gap-2">
        <div className="flex-1">
          <p className="text-xs font-bold text-navy-600">{KIND_LABEL[e.kind]}{e.kind !== 'official' && e.creator_name && <span className="font-normal text-slate-400"> · {e.creator_name}</span>}</p>
          <h3 className="font-bold">{e.title}</h3>
          <p className="text-sm text-slate-600">{formatDateTime(e.starts_at)}{e.location && ` · ${e.location}`}</p>
        </div>
        <Badge tone={past ? 'gray' : 'navy'}>{dday(e.starts_at)}</Badge>
      </div>
      {e.description && <p className="text-sm whitespace-pre-line text-slate-700">{e.description}</p>}
      <div className="rounded-xl bg-slate-50 p-3 text-sm">
        <p><b>참석 {yes.length}명:</b> {yes.map((r) => r.member_name).join(', ') || '-'}</p>
        <p className="text-slate-500"><b>불참 {no.length}명:</b> {no.map((r) => r.member_name).join(', ') || '-'}</p>
      </div>
      <div className="flex flex-wrap gap-3 text-xs font-semibold">
        <button
          className="text-navy-600"
          onClick={() => downloadCsv(`${e.title}_참석명단.csv`, ['이름', '응답'], (rsvps ?? []).map((r) => [r.member_name, r.attending ? '참석' : '불참']))}
        >
          참석 명단 내려받기
        </button>
        {confirming ? (
          <>
            <span className="text-slate-600">행사를 삭제할까요?</span>
            <button className="text-red-600" onClick={async () => { await api.deleteEvent(e.id); onDeleted() }}>삭제</button>
            <button className="text-slate-500" onClick={() => setConfirming(false)}>취소</button>
          </>
        ) : (
          <button className="text-red-600" onClick={() => setConfirming(true)}>삭제</button>
        )}
      </div>
    </Card>
  )
}

function NewEvent({ onDone }: { onDone: () => void }) {
  const [kind, setKind] = useState<EventKind>('official')
  const [title, setTitle] = useState('')
  const [date, setDate] = useState('')
  const [time, setTime] = useState('18:00')
  const [location, setLocation] = useState('')
  const [description, setDescription] = useState('')
  const [error, setError] = useState('')
  const [msg, setMsg] = useState('')

  async function submit() {
    setError('')
    setMsg('')
    if (!title.trim() || !date) return setError('행사명과 날짜를 입력해 주세요.')
    try {
      await api.createEvent({ kind, title: title.trim(), location: location.trim(), description: description.trim(), starts_at: new Date(`${date}T${time || '00:00'}`).toISOString() })
      setTitle('')
      setDate('')
      setLocation('')
      setDescription('')
      setMsg('등록했습니다.')
      onDone()
    } catch (e) {
      setError((e as Error).message)
    }
  }

  return (
    <Card className="h-fit space-y-3">
      <h2 className="font-bold">새 행사·모임 등록</h2>
      <div className="flex gap-2">
        {(['official', 'branch', 'group'] as EventKind[]).map((k) => (
          <button key={k} onClick={() => setKind(k)} className={`flex-1 rounded-xl py-2 text-xs font-semibold ring-1 ${kind === k ? 'bg-navy-900 text-white ring-navy-900' : 'bg-white text-slate-600 ring-slate-200'}`}>{KIND_LABEL[k]}</button>
        ))}
      </div>
      <Field label="행사명"><Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="정기총회" /></Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label="날짜"><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label="시간"><Input type="time" value={time} onChange={(e) => setTime(e.target.value)} /></Field>
      </div>
      <Field label="장소"><Input value={location} onChange={(e) => setLocation(e.target.value)} /></Field>
      <Field label="내용"><Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={4} className="min-h-24" /></Field>
      <ErrorText>{error}</ErrorText>
      {msg && <p className="text-sm font-semibold text-emerald-700">{msg}</p>}
      <Button onClick={submit} className="w-full">등록</Button>
    </Card>
  )
}
