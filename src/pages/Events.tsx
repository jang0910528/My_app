import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Badge, Button, Card, Empty, ErrorText, Field, Icon, Input, Loading, Page, Textarea, useLoad } from '../components/ui'
import { api } from '../lib/api'
import { useMe } from '../lib/auth'
import { isDated, isRoom, startOfToday, upcomingDated, type DatedEvent } from '../lib/events'
import { dday, formatDateTime } from '../lib/format'
import type { EventItem, EventKind, PhotoSummary, Profile } from '../lib/types'

export const KIND_LABEL: Record<EventKind, string> = { official: '공식 행사', branch: '지역모임', group: '별도모임' }
type Filter = 'all' | EventKind

const RECENT_DAYS = 7
const ROOM_PREVIEW = 3
const WEEK = ['일', '월', '화', '수', '목', '금', '토']
const shortDate = (iso: string) => { const d = new Date(iso); return `${d.getMonth() + 1}.${d.getDate()}(${WEEK[d.getDay()]})` }

const canEditOf = (me: Profile, e: EventItem) => me.role === 'admin' || e.created_by === me.id

/* ───────────── 모임 목록 ───────────── */

export default function Events() {
  const me = useMe()
  const [filter, setFilter] = useState<Filter>('all')
  const [showForm, setShowForm] = useState(false)
  const [showPast, setShowPast] = useState(false)
  const [showAllRooms, setShowAllRooms] = useState(false)
  const { data, error, reload } = useLoad(() => api.listEvents(), [], 'events')
  const { data: photos } = useLoad(() => api.eventPhotoSummary().catch(() => ({}) as PhotoSummary), [], 'photo-summary')

  const all = data ?? []
  const today = startOfToday()
  const officials = all.filter((e) => e.kind === 'official').filter(isDated)
  const upcomingOfficial = officials.filter((e) => new Date(e.starts_at) >= today).sort((a, b) => a.starts_at.localeCompare(b.starts_at))
  const pastOfficial = officials.filter((e) => new Date(e.starts_at) < today).sort((a, b) => b.starts_at.localeCompare(a.starts_at))
  // 끝난 지 7일이 안 된 공식 행사는 대표 사진과 함께 따로 보여 줘요.
  const recentOfficial = pastOfficial.filter((e) => today.getTime() - new Date(e.starts_at).getTime() < RECENT_DAYS * 864e5)
  const rooms = all.filter(isRoom).filter((r) => filter === 'all' || r.kind === filter)
  const showOfficial = filter === 'all' || filter === 'official'

  return (
    <Page
      title="모임·행사"
      action={
        <button onClick={() => setShowForm((v) => !v)} className="flex items-center gap-1 rounded-full bg-gold-400 px-3 py-1.5 text-sm font-bold text-navy-900">
          <Icon name="plus" size={16} /> 모임 만들기
        </button>
      }
    >
      {showForm && <NewForm isAdmin={me.role === 'admin'} onDone={() => { setShowForm(false); reload() }} onCancel={() => setShowForm(false)} />}
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none]">
        {(['all', 'official', 'branch', 'group'] as Filter[]).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`shrink-0 rounded-full border px-4 py-2 text-sm font-semibold ${filter === f ? 'border-navy-900 bg-navy-900 text-white' : 'border-slate-300 bg-white text-slate-600'}`}
          >
            {f === 'all' ? '전체' : KIND_LABEL[f]}
          </button>
        ))}
      </div>
      <ErrorText>{error}</ErrorText>
      {!data && !error && <Loading />}

      {data && showOfficial && (
        <>
          <SectionHead
            title="공식 행사"
            more={pastOfficial.length > 0 ? (showPast ? '지난 행사 접기' : '지난 행사 전체보기') : undefined}
            onMore={() => setShowPast((v) => !v)}
          />
          {upcomingOfficial.length === 0 && (
            <Card className="flex items-center gap-3 !py-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-500"><Icon name="calendar" size={20} /></span>
              <span className="border-l border-slate-200 pl-3 text-sm text-slate-500">예정된 공식 행사가 없습니다</span>
            </Card>
          )}
          {upcomingOfficial.map((e) => <ScheduleCard key={e.id} event={e} onChanged={reload} photos={photos?.[e.id]} />)}
          {recentOfficial.length > 0 && (
            <>
              <SectionHead title="최근 종료된 행사" />
              {recentOfficial.map((e) => <RecentCard key={e.id} event={e} photos={photos?.[e.id]} />)}
            </>
          )}
          {showPast && (
            <>
              <SectionHead title="지난 행사" />
              {pastOfficial.map((e) => <ScheduleCard key={e.id} event={e} onChanged={reload} photos={photos?.[e.id]} past />)}
            </>
          )}
        </>
      )}

      {data && filter !== 'official' && (
        <>
          <SectionHead
            title={filter === 'all' ? '지역모임 · 별도모임' : KIND_LABEL[filter]}
            more={filter === 'all' && rooms.length > ROOM_PREVIEW ? (showAllRooms ? '접기' : '전체보기') : undefined}
            onMore={() => setShowAllRooms((v) => !v)}
          />
          {rooms.length === 0 && <Empty>아직 모임방이 없습니다. 첫 모임을 만들어 보세요!</Empty>}
          {(filter === 'all' && !showAllRooms ? rooms.slice(0, ROOM_PREVIEW) : rooms).map((r) => (
            <RoomCard key={r.id} room={r} schedules={all.filter((e) => e.parent_id === r.id)} />
          ))}
        </>
      )}
    </Page>
  )
}

function SectionHead({ title, more, onMore }: { title: string; more?: string; onMore?: () => void }) {
  return (
    <div className="flex items-center justify-between px-1 pt-2">
      <h2 className="text-lg font-bold text-navy-900">{title}</h2>
      {more && (
        <button onClick={onMore} className="flex items-center text-sm text-slate-500">
          {more} <Icon name="chevron" size={16} />
        </button>
      )}
    </div>
  )
}

/** 최근 종료된 공식 행사: 대표 사진 + 사진·후기 바로가기 */
function RecentCard({ event: e, photos }: { event: DatedEvent; photos?: PhotoSummary[string] }) {
  const cover = photos?.thumbs[0]
  return (
    <>
      <Link to={`/events/${e.id}/photos`} className="block">
        <Card className="flex items-center gap-3 !p-2.5 active:bg-slate-50">
          <div className="aspect-[16/10] w-[36%] shrink-0 overflow-hidden rounded-lg bg-navy-900">
            {cover ? (
              <img src={cover} alt="" loading="lazy" className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full w-full items-center justify-center"><img src="./logo.png" alt="" className="h-10 w-10 rounded-full bg-white p-0.5" /></div>
            )}
          </div>
          <div className="min-w-0 flex-1 space-y-0.5">
            <Badge tone="gray">행사 종료</Badge>
            <h3 className="line-clamp-2 text-[15px] leading-snug font-bold break-keep">{e.title}</h3>
            <p className="truncate text-xs text-slate-500">{shortDate(e.starts_at)}{e.location && <> · {e.location}</>}</p>
          </div>
        </Card>
      </Link>
      <Link to={`/events/${e.id}/photos`} className="flex items-center justify-center gap-0.5 py-1 text-sm font-bold text-sea-600">
        행사 사진·후기 보기 <Icon name="chevron" size={16} />
      </Link>
    </>
  )
}

function RoomCard({ room: r, schedules }: { room: EventItem; schedules: EventItem[] }) {
  const next = upcomingDated(schedules)[0]
  return (
    <Link to={`/events/${r.id}`} className="block">
      <Card className="flex items-center gap-2 !py-3 active:bg-slate-50">
        <div className="min-w-0 flex-1 space-y-0.5">
          <span className={`inline-block rounded-md px-1.5 py-0.5 text-xs font-bold ${r.kind === 'branch' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>{KIND_LABEL[r.kind]}</span>
          <h3 className="truncate text-base font-bold">{r.title}</h3>
          {(r.leader || r.secretary) && (
            <p className="truncate text-sm text-slate-600">
              {r.leader && <>모임장 {r.leader}</>}
              {r.leader && r.secretary && ' · '}
              {r.secretary && <>총무 {r.secretary}</>}
            </p>
          )}
          <p className="flex items-center gap-1.5 text-sm text-slate-500">
            <span className="shrink-0"><Icon name="calendar" size={15} /></span>
            {next ? (
              <span className="min-w-0 truncate"><b className="text-navy-700">{dday(next.starts_at)}</b> · {next.title} · {shortDate(next.starts_at)}</span>
            ) : (
              <span>예정된 일정 없음</span>
            )}
          </p>
        </div>
        <span className="shrink-0 text-slate-300"><Icon name="chevron" size={20} /></span>
      </Card>
    </Link>
  )
}

/* ───────────── 모임방 화면 ───────────── */

export function EventRoom() {
  const { id } = useParams()
  const me = useMe()
  const { data, error, reload } = useLoad(() => api.listEvents(), [id], 'events')
  const { data: photos } = useLoad(() => api.eventPhotoSummary().catch(() => ({}) as PhotoSummary), [id], 'photo-summary')
  const [editing, setEditing] = useState(false)
  const [adding, setAdding] = useState(false)
  const [showPast, setShowPast] = useState(false)

  const room = data?.find((e) => e.id === id)
  if (!data) return <Page title="모임방" back>{error ? <ErrorText>{error}</ErrorText> : <Loading />}</Page>
  if (!room || !isRoom(room)) return <Page title="모임방" back><Empty>모임방을 찾을 수 없습니다. 삭제되었을 수 있어요.</Empty></Page>

  const canEdit = canEditOf(me, room)
  const today = startOfToday()
  const schedules = data.filter((e) => e.parent_id === room.id).filter(isDated)
  const upcoming = schedules.filter((e) => new Date(e.starts_at) >= today).sort((a, b) => a.starts_at.localeCompare(b.starts_at))
  const past = schedules.filter((e) => new Date(e.starts_at) < today).sort((a, b) => b.starts_at.localeCompare(a.starts_at))

  return (
    <Page
      title={room.title}
      back
      action={
        <button onClick={() => setAdding((v) => !v)} className="flex shrink-0 items-center gap-1 rounded-full bg-gold-400 px-3 py-1.5 text-sm font-bold text-navy-900">
          <Icon name="plus" size={16} /> 일정 만들기
        </button>
      }
    >
      {editing ? (
        <RoomForm room={room} onDone={() => { setEditing(false); reload() }} onCancel={() => setEditing(false)} />
      ) : (
        <Card className="space-y-3">
          <div>
            <p className={`text-xs font-bold ${room.kind === 'branch' ? 'text-emerald-700' : 'text-amber-700'}`}>
              {KIND_LABEL[room.kind]} <span className="font-normal text-slate-400">· {room.creator_name} 님이 만듦</span>
            </p>
            <h2 className="text-xl font-bold">{room.title}</h2>
          </div>
          <div className="space-y-0.5 rounded-xl bg-emerald-50 px-3 py-2 text-sm">
            <p><span className="font-semibold text-emerald-800">모임장</span> <span className="text-slate-700">{room.leader || '미정'}</span></p>
            <p><span className="font-semibold text-emerald-800">총무</span> <span className="text-slate-700">{room.secretary || '미정'}</span></p>
          </div>
          {room.description && <p className="text-sm whitespace-pre-line text-slate-700">{room.description}</p>}
          {canEdit && <OwnerActions what="모임방" onEdit={() => setEditing(true)} onDelete={async () => { await api.deleteEvent(room.id); history.back() }} confirmText="모임방과 그 안의 일정이 모두 삭제됩니다. 삭제할까요?" />}
        </Card>
      )}

      {adding && <ScheduleForm parentId={room.id} onDone={() => { setAdding(false); reload() }} onCancel={() => setAdding(false)} />}

      <h3 className="px-1 pt-1 text-sm font-bold text-slate-500">일정</h3>
      {upcoming.length === 0 && <Empty>예정된 일정이 없습니다. ‘일정 만들기’로 모임 날짜를 올려 보세요.</Empty>}
      {upcoming.map((e) => <ScheduleCard key={e.id} event={e} onChanged={reload} photos={photos?.[e.id]} />)}
      {past.length > 0 && (
        <button onClick={() => setShowPast((v) => !v)} className="w-full py-1 text-sm font-semibold text-slate-500">
          {showPast ? '지난 일정 접기' : `지난 일정 ${past.length}개 보기`}
        </button>
      )}
      {showPast && past.map((e) => <ScheduleCard key={e.id} event={e} onChanged={reload} photos={photos?.[e.id]} past />)}
    </Page>
  )
}

/* ───────────── 일정(공식 행사 포함) 카드 ───────────── */

function ScheduleCard({ event: e, onChanged, past, photos }: { event: DatedEvent; onChanged: () => void; past?: boolean; photos?: PhotoSummary[string] }) {
  const me = useMe()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(false)
  const { data: rsvps, reload } = useLoad(() => api.listRsvps(e.id), [e.id], `rsvps-${e.id}`)
  const mine = rsvps?.find((r) => r.member_id === me.id)
  const yes = (rsvps ?? []).filter((r) => r.attending)
  const no = (rsvps ?? []).filter((r) => !r.attending)

  if (editing) return <ScheduleForm event={e} official={e.kind === 'official'} onDone={() => { setEditing(false); onChanged() }} onCancel={() => setEditing(false)} />

  async function answer(attending: boolean) {
    await api.setRsvp(e.id, attending)
    reload()
  }

  return (
    <Card className={`space-y-3 ${past ? 'opacity-70' : ''}`}>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          {e.parent_id ? (
            <p className="mb-0.5 text-xs text-slate-400">{e.creator_name} 님이 올림</p>
          ) : (
            <p className="mb-0.5 text-xs font-bold text-navy-600">{KIND_LABEL[e.kind]}</p>
          )}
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
            {mine?.attending === true ? '✓ 참여 신청함' : '참여 신청'}
          </Button>
          <Button variant={mine?.attending === false ? 'primary' : 'secondary'} onClick={() => answer(false)}>
            {mine?.attending === false ? '✓ ' : ''}불참
          </Button>
        </div>
      )}

      <button onClick={() => setOpen((v) => !v)} className="flex w-full items-center justify-between text-sm text-slate-600">
        <span>참여 <b className="text-navy-700">{rsvps ? yes.length : '–'}</b>명 · 불참 {rsvps ? no.length : '–'}명</span>
        <span className="text-xs font-semibold">{open ? '접기' : '명단 보기'}</span>
      </button>
      {open && (
        <div className="space-y-1 rounded-xl bg-slate-50 p-3 text-sm">
          <p><b>참여:</b> {yes.map((r) => r.member_name).join(', ') || '없음'}</p>
          <p className="text-slate-500"><b>불참:</b> {no.map((r) => r.member_name).join(', ') || '없음'}</p>
        </div>
      )}
      <GalleryRow eventId={e.id} photos={photos} past={past} />
      {canEditOf(me, e) && (
        <OwnerActions what={e.parent_id ? '일정' : '행사'} onEdit={() => setEditing(true)} onDelete={async () => { await api.deleteEvent(e.id); onChanged() }} />
      )}
    </Card>
  )
}

function OwnerActions({ what, onEdit, onDelete, confirmText }: { what: string; onEdit: () => void; onDelete: () => Promise<void>; confirmText?: string }) {
  return (
    <div className="flex gap-4 border-t border-slate-100 pt-2 text-xs font-semibold">
      <button onClick={onEdit} className="text-navy-600">{what} 수정</button>
      <button
        onClick={async () => {
          if (!confirm(confirmText ?? `이 ${what}을 삭제할까요?`)) return
          await onDelete()
        }}
        className="text-red-600"
      >
        {what} 삭제
      </button>
    </div>
  )
}

/* ───────────── 입력 폼 ───────────── */

/** 모임 만들기: 지역모임·별도모임 방(날짜 없음) 또는 공식 행사(관리자) */
function NewForm({ isAdmin, onDone, onCancel }: { isAdmin: boolean; onDone: () => void; onCancel: () => void }) {
  const [kind, setKind] = useState<EventKind>('branch')
  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        {(['branch', 'group', ...(isAdmin ? ['official'] : [])] as EventKind[]).map((k) => (
          <button key={k} onClick={() => setKind(k)} className={`flex-1 rounded-xl py-2 text-sm font-semibold ring-1 ${kind === k ? 'bg-navy-900 text-white ring-navy-900' : 'bg-white text-slate-600 ring-slate-200'}`}>
            {KIND_LABEL[k]}
          </button>
        ))}
      </div>
      {kind === 'official' ? <ScheduleForm official onDone={onDone} onCancel={onCancel} /> : <RoomForm kind={kind} onDone={onDone} onCancel={onCancel} />}
    </div>
  )
}

function RoomForm({ room, kind, onDone, onCancel }: { room?: EventItem; kind?: EventKind; onDone: () => void; onCancel: () => void }) {
  const k = room?.kind ?? kind ?? 'branch'
  const [title, setTitle] = useState(room?.title ?? '')
  const [leader, setLeader] = useState(room?.leader ?? '')
  const [secretary, setSecretary] = useState(room?.secretary ?? '')
  const [description, setDescription] = useState(room?.description ?? '')
  const [error, setError] = useState('')

  async function submit() {
    if (!title.trim()) return setError('모임 이름을 입력해 주세요.')
    const v = { title: title.trim(), leader: leader.trim(), secretary: secretary.trim(), description: description.trim(), location: '', starts_at: null }
    try {
      if (room) await api.updateEvent(room.id, v)
      else await api.createEvent({ ...v, kind: k })
      onDone()
    } catch (e) {
      setError((e as Error).message)
    }
  }

  return (
    <Card className="space-y-3 ring-2 ring-gold-400">
      <h3 className="font-bold">{room ? '모임방 수정' : `${KIND_LABEL[k]} 만들기`}</h3>
      <Field label="모임 이름"><Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={k === 'branch' ? '부산·경남 지역모임' : '골프 모임 / 등산 모임'} /></Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label="모임장(회장)"><Input value={leader} onChange={(e) => setLeader(e.target.value)} placeholder="홍길동 (98기)" /></Field>
        <Field label="총무"><Input value={secretary} onChange={(e) => setSecretary(e.target.value)} placeholder="김바다 (110기)" /></Field>
      </div>
      <Field label="모임 소개"><Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} className="min-h-20" /></Field>
      {!room && <p className="text-xs text-slate-500">날짜·장소는 방을 만든 뒤 ‘일정 만들기’로 올려요.</p>}
      <ErrorText>{error}</ErrorText>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="secondary" onClick={onCancel}>취소</Button>
        <Button onClick={submit}>{room ? '저장' : '만들기'}</Button>
      </div>
    </Card>
  )
}

const pad = (n: number) => String(n).padStart(2, '0')
function splitDate(iso?: string | null) {
  if (!iso) return { date: '', time: '18:00' }
  const d = new Date(iso)
  return { date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, time: `${pad(d.getHours())}:${pad(d.getMinutes())}` }
}

/** 일정(방 안) 또는 공식 행사 만들기·수정 */
function ScheduleForm({ event, parentId, official, onDone, onCancel }: { event?: EventItem; parentId?: string; official?: boolean; onDone: () => void; onCancel: () => void }) {
  const init = splitDate(event?.starts_at)
  const [title, setTitle] = useState(event?.title ?? '')
  const [date, setDate] = useState(init.date)
  const [time, setTime] = useState(init.time)
  const [location, setLocation] = useState(event?.location ?? '')
  const [description, setDescription] = useState(event?.description ?? '')
  const [error, setError] = useState('')
  const what = official ? '행사' : '일정'

  async function submit() {
    if (!title.trim() || !date) return setError(`${what} 이름과 날짜를 입력해 주세요.`)
    const v = { title: title.trim(), location: location.trim(), description: description.trim(), starts_at: new Date(`${date}T${time || '00:00'}`).toISOString(), leader: '', secretary: '' }
    try {
      if (event) await api.updateEvent(event.id, v)
      else await api.createEvent({ ...v, kind: official ? 'official' : 'branch', parent_id: parentId ?? null })
      onDone()
    } catch (e) {
      setError((e as Error).message)
    }
  }

  return (
    <Card className="space-y-3 ring-2 ring-gold-400">
      <h3 className="font-bold">{event ? `${what} 수정` : `${what} 만들기`}</h3>
      <Field label={`${what} 이름`}><Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={official ? '정기총회' : '12월 정기모임'} /></Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label="날짜"><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label="시간"><Input type="time" value={time} onChange={(e) => setTime(e.target.value)} /></Field>
      </div>
      <Field label="장소"><Input value={location} onChange={(e) => setLocation(e.target.value)} /></Field>
      <Field label="내용"><Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} className="min-h-20" /></Field>
      <ErrorText>{error}</ErrorText>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="secondary" onClick={onCancel}>취소</Button>
        <Button onClick={submit}>{event ? '저장' : '만들기'}</Button>
      </div>
    </Card>
  )
}

/** 행사 카드 안의 갤러리 줄: 미리보기 사진 + 갤러리로 가기 */
function GalleryRow({ eventId, photos, past }: { eventId: string; photos?: PhotoSummary[string]; past?: boolean }) {
  if (!photos?.n)
    return (
      <Link to={`/events/${eventId}/photos`} className="flex items-center gap-2 rounded-xl bg-sky-50 px-3 py-2.5 text-sm font-semibold text-navy-700">
        <Icon name="image" size={18} />
        <span className="flex-1">{past ? '행사 사진 올리기' : '갤러리'}</span>
        <span className="text-xs font-normal text-slate-500">사진 공유하기 ›</span>
      </Link>
    )
  return (
    <Link to={`/events/${eventId}/photos`} className="block rounded-xl bg-sky-50 p-2">
      <div className="grid grid-cols-4 gap-1.5">
        {photos.thumbs.slice(0, 4).map((src, i) => (
          <div key={src} className="relative aspect-square overflow-hidden rounded-lg bg-slate-200">
            <img src={src} alt="" loading="lazy" className="h-full w-full object-cover" />
            {i === 3 && photos.n > 4 && <span className="absolute inset-0 flex items-center justify-center bg-black/45 text-sm font-bold text-white">+{photos.n - 4}</span>}
          </div>
        ))}
      </div>
      <p className="mt-1.5 flex items-center justify-between px-1 text-sm font-semibold text-navy-700">
        <span>📷 갤러리 · 사진 {photos.n}장</span>
        <span className="text-xs font-normal text-slate-500">전체 보기 ›</span>
      </p>
    </Link>
  )
}
