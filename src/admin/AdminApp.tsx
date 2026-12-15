import { isPendingSignup, isUnfinishedSignup } from '../lib/types'
import { useState, type FormEvent, type ReactNode } from 'react'
import { NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { Button, Card, ErrorText, Field, Icon, Input, Loading, useLoad } from '../components/ui'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { Approve, BusinessApprove, ChatsAdmin, ExecsAdmin, DuesAdmin, SettingsAdmin } from '../pages/Admin'
import { BroadcastForm } from '../pages/Notifications'
import Dashboard from './Dashboard'
import EventsAdmin from './EventsAdmin'
import MembersAdmin from './MembersAdmin'
import NewslettersAdmin from './NewslettersAdmin'
import PostsAdmin from './PostsAdmin'

const MENU = [
  { to: '/', label: '대시보드', icon: 'home' as const },
  { to: '/approve', label: '가입 승인', icon: 'shield' as const },
  { to: '/members', label: '회원 관리', icon: 'users' as const },
  { to: '/execs', label: '집행부', icon: 'users' as const },
  { to: '/business', label: '비즈니스 승인', icon: 'store' as const },
  { to: '/notify', label: '알림 보내기', icon: 'bell' as const },
  { to: '/posts', label: '게시판 관리', icon: 'board' as const },
  { to: '/events', label: '모임·행사 관리', icon: 'calendar' as const },
  { to: '/newsletters', label: '소식지 관리', icon: 'book' as const },
  { to: '/dues', label: '회비 관리', icon: 'won' as const },
  { to: '/chats', label: '단톡방 링크', icon: 'chat' as const },
  { to: '/settings', label: '설정', icon: 'pin' as const },
]

export default function AdminApp() {
  const { profile, loading } = useAuth()
  if (loading) return <Loading />
  if (!profile) return <AdminLogin />
  if (profile.status !== 'approved' || profile.role !== 'admin') return <NoAccess />
  return <Shell />
}

function Shell() {
  const { profile } = useAuth()
  const loc = useLocation()
  const nav = useNavigate()
  const { data: profiles, reload } = useLoad(() => api.listAllProfiles(), [loc.pathname])
  const pending = (profiles ?? []).filter(isPendingSignup)
  const unfinished = (profiles ?? []).filter(isUnfinishedSignup).length
  const current = MENU.find((m) => (m.to === '/' ? loc.pathname === '/' : loc.pathname.startsWith(m.to)))

  return (
    <div className="flex min-h-full bg-slate-100">
      {/* PC: 왼쪽 메뉴 */}
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col bg-sea-700 text-white lg:flex">
        <div className="flex items-center gap-2.5 px-5 py-5">
          <img src="../logo.png" alt="" className="h-10 w-10 rounded-full bg-white p-0.5" />
          <div>
            <p className="text-sm font-extrabold leading-tight">(사)해군OCS장교중앙회<br />동문수첩</p>
            <p className="text-xs text-navy-100">관리자</p>
          </div>
        </div>
        <nav className="flex-1 space-y-0.5 px-3">
          {MENU.map((m) => (
            <NavLink
              key={m.to}
              to={m.to}
              end={m.to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold ${isActive ? 'bg-white/15 text-white' : 'text-navy-100 hover:bg-white/5'}`
              }
            >
              <Icon name={m.icon} size={19} />
              <span className="flex-1">{m.label}</span>
              {m.to === '/approve' && pending.length > 0 && (
                <span className="rounded-full bg-red-500 px-1.5 text-xs text-white">{pending.length}</span>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="space-y-1 border-t border-white/10 p-4 text-sm">
          <p className="font-semibold">{profile?.name} <span className="font-normal text-navy-100">· {profile?.cohort}기</span></p>
          <a href="../" className="block text-navy-100 hover:text-white">← 회원 앱으로</a>
          <button onClick={() => api.signOut()} className="text-navy-100 hover:text-white">로그아웃</button>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        {/* 휴대폰: 위쪽 메뉴 */}
        <header className="sticky top-0 z-10 bg-sea-600 text-white lg:hidden">
          <div className="flex items-center gap-2 px-4 py-3">
            <p className="min-w-0 flex-1 truncate font-extrabold">동문수첩 관리자</p>
            <a href="../" className="text-xs text-navy-100">회원 앱</a>
          </div>
          <div className="flex gap-1.5 overflow-x-auto px-3 pb-3">
            {MENU.map((m) => (
              <button
                key={m.to}
                onClick={() => nav(m.to)}
                className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold ${current?.to === m.to ? 'bg-white text-navy-900' : 'bg-white/10 text-white'}`}
              >
                {m.label}
                {m.to === '/approve' && pending.length > 0 && ` ${pending.length}`}
              </button>
            ))}
          </div>
        </header>

        {api.mode === 'demo' && (
          <div className="bg-gold-400 px-4 py-1.5 text-center text-xs font-semibold text-navy-900">체험 모드 · 예시 데이터</div>
        )}

        <main className="mx-auto max-w-6xl space-y-4 p-4 lg:p-8">
          <h1 className="hidden text-2xl font-extrabold lg:block">{current?.label}</h1>
          {!profiles ? (
            <Loading />
          ) : (
            <Routes>
              <Route path="/" element={<Dashboard profiles={profiles} />} />
              <Route path="/approve" element={<Narrow><Approve pending={pending} unfinished={unfinished} onChange={reload} /></Narrow>} />
              <Route path="/members" element={<MembersAdmin profiles={profiles} onChange={reload} />} />
 <Route path="/execs" element={<Narrow><ExecsAdmin profiles={profiles} onChange={reload} /></Narrow>} />
              <Route path="/business" element={<Narrow><BusinessApprove linkBase="../#/business/" /></Narrow>} />
              <Route path="/notify" element={<Narrow><BroadcastForm /><p className="px-1 text-xs text-slate-500">경조사·공지 글을 올리거나 가입·비즈니스를 승인/반려하면 알림은 자동으로 나갑니다.</p></Narrow>} />
              <Route path="/posts" element={<PostsAdmin />} />
              <Route path="/events" element={<EventsAdmin />} />
              <Route path="/newsletters" element={<NewslettersAdmin />} />
              <Route path="/dues" element={<Narrow><DuesAdmin profiles={profiles.filter((p) => p.status === 'approved')} /></Narrow>} />
              <Route path="/chats" element={<Narrow><ChatsAdmin profiles={profiles} /></Narrow>} />
              <Route path="/settings" element={<Narrow><SettingsAdmin /></Narrow>} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          )}
        </main>
      </div>
    </div>
  )
}

function Narrow({ children }: { children: ReactNode }) {
  return <div className="max-w-2xl space-y-4">{children}</div>
}

function AdminLogin() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      await api.signIn(email.trim(), password)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-full items-center justify-center bg-sea-600 p-5">
      <Card className="w-full max-w-sm space-y-4 p-6">
        <div className="text-center">
          <img src="../logo.png" alt="" className="mx-auto mb-3 h-16 w-16 rounded-full" />
          <h1 className="text-xl font-extrabold">관리자 로그인</h1>
          <p className="mt-1 text-sm text-slate-500">(사)해군OCS장교중앙회 동문수첩 운영진 전용</p>
        </div>
        <form onSubmit={submit} className="space-y-3">
          <Field label="이메일"><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required /></Field>
          <Field label="비밀번호"><Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required /></Field>
          <ErrorText>{error}</ErrorText>
          <Button type="submit" disabled={busy} className="w-full py-3">로그인</Button>
        </form>
        {api.mode === 'demo' && (
          <Button variant="gold" className="w-full" onClick={() => api.signIn('admin@demo', 'demo1234').catch((e: Error) => setError(e.message))}>
            체험용 관리자로 로그인
          </Button>
        )}
        <a href="../" className="block text-center text-sm text-slate-500">회원 앱으로 가기</a>
      </Card>
    </div>
  )
}

function NoAccess() {
  return (
    <div className="flex min-h-full items-center justify-center bg-slate-100 p-5">
      <Card className="max-w-sm space-y-3 p-6 text-center">
        <div className="text-4xl">🔒</div>
        <h1 className="text-lg font-bold">관리자 권한이 없습니다</h1>
        <p className="text-sm text-slate-600">운영진으로 지정된 계정만 들어올 수 있어요.</p>
        <div className="grid grid-cols-2 gap-2">
          <a href="../" className="rounded-xl bg-navy-50 py-2.5 text-sm font-semibold text-navy-900">회원 앱</a>
          <Button variant="ghost" onClick={() => api.signOut()}>로그아웃</Button>
        </div>
      </Card>
    </div>
  )
}
