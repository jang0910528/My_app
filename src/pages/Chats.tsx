import { useState } from 'react'
import { Badge, Button, Card, Empty, ErrorText, Icon, Loading, Page, useLoad } from '../components/ui'
import { api } from '../lib/api'
import { useMe } from '../lib/auth'
import { formatDate } from '../lib/format'
import type { ChatRoom } from '../lib/types'

export default function Chats() {
  const me = useMe()
  const { data, error, reload } = useLoad(() => api.listChatRooms())
  const rooms = [...(data ?? [])].sort((a, b) => Number(b.cohort === me.cohort) - Number(a.cohort === me.cohort) || a.cohort - b.cohort)
  const managed = rooms.filter((r) => r.owner_id === me.id || (me.role === 'admin' && !r.owner_id) || (me.role === 'admin' && r.pending_count > 0))

  return (
    <Page title="기수별 단톡방" back>
      <p className="px-1 text-sm text-slate-500">입장 신청을 하면 그 기수 단톡방 방장이 확인 후 승인해요. 승인되면 카카오톡 오픈채팅 입장 버튼이 열립니다.</p>
      <ErrorText>{error}</ErrorText>
      {!data && !error && <Loading />}
      {data && rooms.length === 0 && <Empty>등록된 단톡방이 없습니다.</Empty>}

      {managed.length > 0 && (
        <section className="space-y-2">
          <h2 className="px-1 text-sm font-bold text-slate-500">내가 관리하는 방 · 입장 신청</h2>
          {managed.map((r) => <ManageRoom key={r.cohort} room={r} onChange={reload} />)}
        </section>
      )}

      {rooms.length > 0 && (
        <section className="space-y-2">
          <h2 className="px-1 text-sm font-bold text-slate-500">전체 단톡방</h2>
          <Card className="divide-y divide-slate-100 p-0">
            {rooms.map((r) => <RoomRow key={r.cohort} room={r} onChange={reload} />)}
          </Card>
        </section>
      )}
    </Page>
  )
}

function RoomRow({ room: r, onChange }: { room: ChatRoom; onChange: () => void }) {
  const me = useMe()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const run = async (fn: () => Promise<void>) => {
    setBusy(true)
    setError('')
    try {
      await fn()
      onChange()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  let action
  if (r.url) {
    action = (
      <a href={r.url} target="_blank" rel="noreferrer" className="rounded-xl bg-[#FEE500] px-3 py-2 text-xs font-bold text-[#191919]">
        입장하기
      </a>
    )
  } else if (r.my_status === 'pending') {
    action = (
      <div className="flex items-center gap-2">
        <Badge tone="gold">승인 대기</Badge>
        <button disabled={busy} onClick={() => run(() => api.cancelChatRequest(r.cohort))} className="text-xs text-slate-500">취소</button>
      </div>
    )
  } else if (r.my_status === 'rejected') {
    action = (
      <div className="flex items-center gap-2">
        <Badge tone="red">거절됨</Badge>
        <button disabled={busy} onClick={() => run(() => api.requestChat(r.cohort))} className="text-xs font-semibold text-navy-600">다시 신청</button>
      </div>
    )
  } else {
    action = (
      <Button variant="secondary" disabled={busy} className="px-3 py-2 text-xs" onClick={() => run(() => api.requestChat(r.cohort))}>
        입장 신청
      </Button>
    )
  }

  return (
    <div className="px-4 py-3">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FEE500] text-[#191919]"><Icon name="chat" size={20} /></span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">
            {r.cohort}기 단톡방
            {r.cohort === me.cohort && <span className="ml-1.5 text-xs font-bold text-navy-600">내 기수</span>}
          </p>
          <p className="text-xs text-slate-500">방장 {r.owner_name || '운영진'}</p>
        </div>
        {action}
      </div>
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  )
}

function ManageRoom({ room, onChange }: { room: ChatRoom; onChange: () => void }) {
  const { data, reload } = useLoad(() => api.listChatRequests(room.cohort), [room.cohort, room.pending_count])
  const [showDone, setShowDone] = useState(false)
  const pending = (data ?? []).filter((r) => r.status === 'pending')
  const done = (data ?? []).filter((r) => r.status !== 'pending')

  async function decide(memberId: string, status: 'approved' | 'rejected') {
    await api.decideChatRequest(room.cohort, memberId, status)
    reload()
    onChange()
  }

  return (
    <Card className="space-y-2">
      <div className="flex items-center justify-between">
        <h3 className="font-bold">{room.cohort}기 단톡방</h3>
        {pending.length > 0 ? <Badge tone="red">신청 {pending.length}</Badge> : <span className="text-xs text-slate-400">대기 없음</span>}
      </div>
      {pending.map((r) => (
        <div key={r.member_id} className="flex items-center gap-2 rounded-xl bg-slate-50 p-3">
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{r.member_name} <span className="text-sm font-normal text-slate-500">{r.member_cohort}기</span></p>
            <p className="text-xs text-slate-400">신청 {formatDate(r.created_at)}</p>
          </div>
          <Button className="px-3 py-1.5 text-xs" onClick={() => decide(r.member_id, 'approved')}>승인</Button>
          <Button variant="danger" className="px-3 py-1.5 text-xs" onClick={() => decide(r.member_id, 'rejected')}>거절</Button>
        </div>
      ))}
      {done.length > 0 && (
        <button onClick={() => setShowDone((v) => !v)} className="text-xs font-semibold text-slate-500">
          {showDone ? '처리한 신청 접기' : `처리한 신청 ${done.length}건 보기`}
        </button>
      )}
      {showDone &&
        done.map((r) => (
          <div key={r.member_id} className="flex items-center gap-2 text-sm">
            <span className="flex-1">{r.member_name} · {r.member_cohort}기</span>
            <Badge tone={r.status === 'approved' ? 'green' : 'red'}>{r.status === 'approved' ? '승인' : '거절'}</Badge>
            <button onClick={() => decide(r.member_id, r.status === 'approved' ? 'rejected' : 'approved')} className="text-xs text-slate-500">
              {r.status === 'approved' ? '승인 취소' : '승인으로 변경'}
            </button>
          </div>
        ))}
    </Card>
  )
}
