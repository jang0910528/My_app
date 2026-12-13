import { useEffect, useState } from 'react'
import type { Newsletter } from '../lib/types'
import { Link, useNavigate } from 'react-router-dom'
import { Badge, Card, Icon, Input, prefetchLoadCache, primeLoadCache, useLoad } from '../components/ui'
import { NewsletterThumb } from './Newsletters'
import { api } from '../lib/api'
import { useAuth, useMe } from '../lib/auth'
import { dday, formatDate, formatDateTime } from '../lib/format'
import { useUnread } from '../lib/notify'
import { HomeBusiness } from './Business'
import { HomeExecutives } from './Executives'
import { KIND_LABEL } from './Events'
import { eventLink, upcomingDated } from '../lib/events'
import { BellButton } from './Notifications'

export default function Home() {
  const { mustSetPassword } = useAuth()
  const me = useMe()
  const nav = useNavigate()
  const unread = useUnread()
  const { data } = useLoad(async () => {
    const [notices, family, events, chats, members, letters] = await Promise.all([
      api.listPosts('notice'),
      api.listPosts('family'),
      api.listEvents(),
      api.listChatRooms(),
      api.listDirectory(),
      api.listNewsletters().catch(() => []),
    ])
    return { notices, family, events, chats, members, letters }
  }, [], 'home')

  const letter = useLatestLetter(data?.letters)

  // 홈에서 이미 받은 목록은 다른 탭에도 넣어 두고, 군 뉴스·업체 목록은 미리 받아 둠
  // → 아래 탭을 처음 눌러도 기다리지 않고 바로 보임
  useEffect(() => {
    if (!data) return
    primeLoadCache('members', data.members)
    primeLoadCache('board-notice', data.notices)
    primeLoadCache('board-family', data.family)
    primeLoadCache('events', data.events)
    primeLoadCache('chats', data.chats)
    if (data.letters.length) primeLoadCache('newsletters', data.letters)
    const t = setTimeout(() => {
      prefetchLoadCache('news-military', () => api.listNews('military'))
      prefetchLoadCache('business', () => api.listBusinesses())
    }, 800)
    return () => clearTimeout(t)
  }, [data])

  const allEvents = data?.events ?? []
  const upcoming = upcomingDated(allEvents).slice(0, 3)
  const roomName = (id?: string | null) => allEvents.find((x) => x.id === id)?.title
  const myChat = data?.chats.find((c) => c.kind === 'cohort' && c.cohort === me.cohort)
  const sameCohort = (data?.members ?? []).filter((m) => m.cohort === me.cohort).length

  return (
    <div className="mx-auto max-w-2xl">
      {/* 상단 바: 스크롤해도 화면 위에 고정 */}
      <header className="pt-safe sticky top-0 z-20 bg-sea-700 text-white">
        <div className="flex h-14 items-center justify-between pr-3 pl-5">
          <p className="flex min-w-0 items-center gap-2 text-sm font-semibold text-sea-50">
            <img src="./logo.png" alt="" className="h-8 w-8 shrink-0 rounded-full bg-white p-0.5" />
            <span className="truncate">(사)해군OCS장교중앙회 동문수첩</span>
          </p>
          <BellButton count={unread} />
        </div>
      </header>
      <div className="bg-gradient-to-b from-sea-700 to-sea-600 px-5 pt-1 pb-16 text-white">
        <h1 className="text-2xl font-extrabold">
          {me.name} 동문님, 안녕하세요
        </h1>
        <p className="mt-1 text-sm text-sea-50">
          {me.cohort}기 · 등록 동문 {data?.members.length ?? '–'}명 · 동기 {sameCohort}명
        </p>
      </div>

      <main className="-mt-10 space-y-4 px-4 pb-28">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            const q = new FormData(e.currentTarget).get('q')
            nav(`/members?q=${encodeURIComponent(String(q ?? ''))}`)
          }}
          className="relative"
        >
          <span className="absolute top-1/2 left-3.5 -translate-y-1/2 text-slate-400"><Icon name="search" size={20} /></span>
          <Input name="q" placeholder="이름, 기수, 직장, 지역으로 동문 찾기" className="py-3.5 pl-11 shadow-md" />
        </form>

        <div className="grid grid-cols-4 gap-2">
          {[
            { to: '/newsletters', icon: 'book' as const, label: '월간 소식지' },
            { to: '/chats', icon: 'chat' as const, label: '단체톡방' },
            { to: '/events', icon: 'calendar' as const, label: '모임 신청' },
            { to: '/dues', icon: 'won' as const, label: '회비 납부' },
          ].map((q) => (
            <Link key={q.to} to={q.to} className="flex flex-col items-center gap-2 rounded-2xl bg-white px-1 pt-3 pb-2.5 text-[clamp(11px,3.2vw,13px)] font-bold tracking-tighter text-slate-800 shadow-sm ring-1 ring-slate-200/70">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-sea-50 text-navy-700"><Icon name={q.icon} size={24} /></span>
              <span className="whitespace-nowrap">{q.label}</span>
            </Link>
          ))}
        </div>

        {mustSetPassword && (
          <Link to="/me" className="flex items-center gap-3 rounded-2xl bg-amber-50 p-4 text-sm text-amber-900 ring-1 ring-amber-200">
            <Icon name="shield" />
            <span className="flex-1"><b>새 비밀번호</b>를 아직 정하지 않았어요. 내 정보에서 비밀번호를 바꿔 주세요.</span>
            <Icon name="chevron" size={18} />
          </Link>
        )}

        {myChat?.url && (
          <a href={myChat.url} target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-2xl bg-[#FEE500] p-4 font-semibold text-[#191919] shadow-sm">
            <Icon name="chat" />
            <span className="flex-1">{me.cohort}기 동기 단톡방 입장하기</span>
            <Icon name="chevron" size={18} />
          </a>
        )}

        {letter && (
          <Link to="/newsletters" className="flex items-center gap-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200/70">
            <NewsletterThumb n={letter} className="h-16 w-12 shrink-0 rounded-lg ring-1 ring-slate-200" />
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-bold text-gold-500">최신 소식지</span>
              <span className="block truncate font-semibold">{letter.title}</span>
            </span>
            <Icon name="chevron" size={18} />
          </Link>
        )}

        {data && <HomeExecutives members={data.members} />}

        <Section title="공지사항" to="/board?tab=notice">
          {(data?.notices ?? []).slice(0, 3).map((p) => (
            <Link key={p.id} to={`/board/${p.id}`} className="flex items-center gap-2 py-2.5">
              {p.pinned && <Badge tone="gold">필독</Badge>}
              <span className="flex-1 truncate text-[15px]">{p.title}</span>
              <span className="text-xs text-slate-400">{formatDate(p.created_at)}</span>
            </Link>
          ))}
          {data && data.notices.length === 0 && <p className="py-3 text-sm text-slate-500">등록된 공지가 없습니다.</p>}
        </Section>

        <Section title="다가오는 모임·행사" to="/events">
          {upcoming.map((e) => (
            <Link key={e.id} to={eventLink(e)} className="flex items-center gap-3 py-2.5">
              <Badge tone={e.kind === 'official' ? 'navy' : 'green'}>{dday(e.starts_at)}</Badge>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-medium">{e.title}</p>
                <p className="text-xs text-slate-500">{roomName(e.parent_id) ?? KIND_LABEL[e.kind]} · {formatDateTime(e.starts_at)}{e.location && ` · ${e.location}`}</p>
              </div>
            </Link>
          ))}
          {data && upcoming.length === 0 && <p className="py-3 text-sm text-slate-500">예정된 모임이 없습니다.</p>}
        </Section>

        <Section title="경조사" to="/board?tab=family" count={data?.family.length}>
          {(data?.family ?? []).slice(0, 3).map((p) => (
            <Link key={p.id} to={`/board/${p.id}`} className="flex items-center gap-2 py-2.5">
              <span className="flex-1 truncate text-[15px]">{p.title}</span>
              <span className="text-xs text-slate-400">{formatDate(p.created_at)}</span>
            </Link>
          ))}
          {data && data.family.length === 0 && <p className="py-3 text-sm text-slate-500">등록된 경조사가 없습니다.</p>}
        </Section>

        <HomeBusiness />
      </main>
    </div>
  )
}

function Section({ title, to, count, children }: { title: string; to: string; count?: number; children: React.ReactNode }) {
  return (
    <Card>
      <div className="mb-1 flex items-center justify-between">
        <h2 className="font-bold">{title}</h2>
        <Link to={to} className="text-xs font-semibold text-slate-500">전체보기{count && count > 3 ? ` (${count})` : ''}</Link>
      </div>
      <div className="divide-y divide-slate-100">{children}</div>
    </Card>
  )
}

const LETTER_KEY = 'ocs-home-letter'

/** 홈의 '최신 소식지' 카드: 지난번 내용(작은 표지 포함)을 휴대폰에 기억해 두었다가
 *  앱을 열자마자 보여 주고, 새 목록이 오면 바뀐 경우에만 갱신 */
function useLatestLetter(letters: Newsletter[] | undefined): Newsletter | null {
  const [saved, setSaved] = useState<Newsletter | null>(() => {
    try {
      return JSON.parse(localStorage.getItem(LETTER_KEY) || 'null')
    } catch {
      return null
    }
  })
  const latest = letters?.[0]
  useEffect(() => {
    if (!letters) return
    if (!latest) {
      localStorage.removeItem(LETTER_KEY)
      setSaved(null)
      return
    }
    // 같은 소식지·같은 표지면 그대로 (작은 표지 다시 만들지 않음)
    if (saved && saved.id === latest.id && saved.thumb === latest.thumb && saved.title === latest.title) return
    let alive = true
    ;(async () => {
      let thumb_url = ''
      if (latest.thumb_url) {
        try {
          thumb_url = await smallThumb(latest.thumb_url)
        } catch {
          thumb_url = ''
        }
      }
      const next = { ...latest, thumb_url: thumb_url || latest.thumb_url }
      if (!alive) return
      setSaved(next)
      // 작은 표지를 만들었을 때만 저장 (바로가기 주소는 1시간 뒤 만료되므로)
      if (thumb_url) {
        try {
          localStorage.setItem(LETTER_KEY, JSON.stringify(next))
        } catch {
          /* 저장 공간 부족 등은 무시 */
        }
      }
    })()
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [letters])
  if (letters && !latest) return null
  if (latest && (!saved || saved.id !== latest.id)) return latest
  return saved
}

/** 표지 사진을 홈 카드 크기(작은 JPEG)로 줄여 data 주소로 만듦 */
async function smallThumb(url: string): Promise<string> {
  const blob = await (await fetch(url)).blob()
  const bmp = await createImageBitmap(blob)
  const w = 144
  const h = Math.round((bmp.height / bmp.width) * w)
  const c = document.createElement('canvas')
  c.width = w
  c.height = Math.min(h, 240)
  c.getContext('2d')!.drawImage(bmp, 0, 0, w, h)
  bmp.close()
  return c.toDataURL('image/jpeg', 0.8)
}
