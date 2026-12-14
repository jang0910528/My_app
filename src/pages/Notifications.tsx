import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, Card, Empty, ErrorText, Icon, Loading, Page, Toggle, useLoad } from '../components/ui'
import { api } from '../lib/api'
import { useAuth, useMe } from '../lib/auth'
import { refreshUnread } from '../lib/notify'
import { deviceSubscribed, disablePushOnDevice, enablePush, isIOS, pushSupport } from '../lib/push'
import type { AppNotification, NotificationType } from '../lib/types'
import { ago } from './News'

const TYPE: Record<NotificationType, { label: string; color: string }> = {
  family: { label: '경조사', color: 'bg-violet-100 text-violet-700' },
  notice: { label: '공지', color: 'bg-navy-100 text-navy-700' },
  signup: { label: '가입', color: 'bg-emerald-100 text-emerald-700' },
  business: { label: '비즈니스', color: 'bg-amber-100 text-amber-800' },
  admin: { label: '관리자', color: 'bg-red-100 text-red-700' },
  comment: { label: '댓글', color: 'bg-sky-100 text-sky-700' },
  report: { label: '신고', color: 'bg-red-100 text-red-700' },
}

export default function Notifications() {
  const nav = useNavigate()
  const { data, error, reload, setData } = useLoad(() => api.listNotifications(), [], 'notifications')
  const [filter, setFilter] = useState<'all' | 'unread'>('all')
  const list = (data ?? []).filter((n) => filter === 'all' || !n.read_at)
  const unread = (data ?? []).filter((n) => !n.read_at).length

  async function open(n: AppNotification) {
    if (!n.read_at) {
      setData((data ?? []).map((x) => (x.id === n.id ? { ...x, read_at: new Date().toISOString() } : x)))
      await api.markRead(n.id).catch(() => {})
      refreshUnread()
    }
    if (n.link) nav(n.link === '/board/' ? '/board?tab=family' : n.link)
  }

  return (
    <Page title="알림" back>
      <PushSetting />
      <div className="flex items-center gap-2">
        {(['all', 'unread'] as const).map((f) => (
          <button key={f} onClick={() => setFilter(f)} className={`rounded-full px-3.5 py-1.5 text-sm font-semibold ${filter === f ? 'bg-navy-900 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200'}`}>
            {f === 'all' ? '전체' : `안 읽음 ${unread}`}
          </button>
        ))}
        <span className="flex-1" />
        {unread > 0 && (
          <button onClick={async () => { await api.markAllRead(); refreshUnread(); reload() }} className="text-sm font-semibold text-navy-600">모두 읽음</button>
        )}
      </div>
      <ErrorText>{error}</ErrorText>
      {!data && !error && <Loading />}
      {data && list.length === 0 && <Empty>{filter === 'unread' ? '안 읽은 알림이 없습니다.' : '받은 알림이 없습니다.'}</Empty>}
      {list.length > 0 && (
        <Card className="divide-y divide-slate-100 p-0">
          {list.map((n) => (
            <div key={n.id} className={`flex items-start gap-3 px-4 py-3 ${n.read_at ? '' : 'bg-navy-50/60'}`}>
              <button onClick={() => open(n)} className="min-w-0 flex-1 text-left">
                <p className="flex items-center gap-1.5 text-xs">
                  <span className={`rounded-md px-1.5 py-0.5 font-bold ${TYPE[n.type]?.color ?? 'bg-slate-100'}`}>{TYPE[n.type]?.label ?? '알림'}</span>
                  <span className="text-slate-400">{ago(n.created_at)}</span>
                  {!n.read_at && <span className="h-2 w-2 rounded-full bg-red-500" aria-label="안 읽음" />}
                </p>
                <p className={`mt-1 text-[15px] leading-snug ${n.read_at ? 'text-slate-600' : 'font-bold'}`}>{n.title}</p>
                {n.body && <p className="mt-0.5 line-clamp-2 text-sm text-slate-500">{n.body}</p>}
              </button>
              <button onClick={async () => { await api.deleteNotification(n.id); setData((data ?? []).filter((x) => x.id !== n.id)); refreshUnread() }} className="p-1 text-lg leading-none text-slate-300" aria-label="알림 삭제">×</button>
            </div>
          ))}
        </Card>
      )}
      <p className="px-1 text-center text-xs text-slate-400">알림은 90일 동안 보관돼요.</p>
    </Page>
  )
}

/** 휴대폰 푸시 알림 켜기/끄기 */
export function PushSetting() {
  const me = useMe()
  const { refresh } = useAuth()
  const support = pushSupport()
  const [device, setDevice] = useState<boolean | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => { deviceSubscribed().then(setDevice) }, [])
  const on = me.push_enabled && (support !== 'ok' || !!device)

  async function toggle(v: boolean) {
    setError('')
    setBusy(true)
    try {
      if (v) {
        await enablePush()
        await api.updateMyProfile({ push_enabled: true })
        setDevice(true)
      } else {
        await disablePushOnDevice()
        await api.updateMyProfile({ push_enabled: false })
        setDevice(false)
      }
      await refresh()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="space-y-2">
      <div className="flex items-center gap-3">
        <span className="text-navy-600"><Icon name="bell" /></span>
        <div className="flex-1">
          <p className="font-bold">휴대폰 푸시 알림</p>
          <p className="text-xs text-slate-500">경조사·공지·승인 결과를 휴대폰 알림으로 받아요.</p>
        </div>
        {support === 'ok' || support === 'demo' ? (
          <div className={busy ? 'pointer-events-none opacity-50' : ''}><Toggle label="" checked={on} onChange={toggle} /></div>
        ) : null}
      </div>
      {support === 'install' && (
        <div className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          아이폰은 <b>홈 화면에 추가한 앱</b>에서만 푸시 알림을 받을 수 있어요.<br />
          Safari 아래 <b>공유 버튼 → 홈 화면에 추가</b> 후, 홈 화면 아이콘으로 앱을 열어 여기서 켜 주세요.
        </div>
      )}
      {support === 'unsupported' && <p className="text-sm text-slate-500">이 브라우저는 푸시 알림을 지원하지 않아요. {isIOS() ? 'iOS 16.4 이상으로 업데이트해 주세요.' : 'Chrome이나 Safari 최신 버전을 사용해 주세요.'}</p>}
      {support === 'demo' && <p className="text-xs text-slate-400">체험 모드에서는 설정만 저장되고 실제 푸시는 오지 않아요.</p>}
      <ErrorText>{error}</ErrorText>
    </Card>
  )
}

export function BellButton({ count, dark = true }: { count: number; dark?: boolean }) {
  const nav = useNavigate()
  return (
    <button onClick={() => nav('/notifications')} className={`relative rounded-full p-2 ${dark ? 'hover:bg-white/10' : 'hover:bg-slate-100'}`} aria-label={`알림 ${count}개 안 읽음`}>
      <Icon name="bell" />
      {count > 0 && <span className="absolute top-0.5 right-0.5 min-w-[18px] rounded-full bg-red-500 px-1 text-center text-[11px] leading-[18px] font-bold text-white">{count > 99 ? '99+' : count}</span>}
    </button>
  )
}

export function BroadcastForm() {
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [msg, setMsg] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function send() {
    setMsg('')
    setError('')
    if (!title.trim()) return setError('제목을 입력해 주세요.')
    if (!confirm('승인된 전체 회원에게 알림을 보낼까요?')) return
    setBusy(true)
    try {
      const n = await api.broadcast(title.trim(), body.trim(), '/notifications')
      setMsg(`${n}명에게 보냈습니다.`)
      setTitle('')
      setBody('')
      refreshUnread()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <Card className="space-y-3">
      <h3 className="font-bold">전체 회원에게 알림 보내기</h3>
      <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="제목 (예: 이번 주 토요일 정기모임 장소 변경)" className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-[15px] outline-none focus:border-navy-500" />
      <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={3} placeholder="내용 (선택)" className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-[15px] outline-none focus:border-navy-500" />
      {msg && <p className="text-sm font-semibold text-emerald-700">{msg}</p>}
      <ErrorText>{error}</ErrorText>
      <Button className="w-full" disabled={busy} onClick={send}>{busy ? '보내는 중…' : '알림 보내기'}</Button>
    </Card>
  )
}
