import { useEffect, useState } from 'react'
import { NavLink, Navigate, Route, Routes, useLocation, useNavigate, useNavigationType } from 'react-router-dom'
import { Icon, Loading } from './components/ui'
import { api } from './lib/api'
import { useAuth } from './lib/auth'
import Admin from './pages/Admin'
import Board from './pages/Board'
import Chats from './pages/Chats'
import Directory from './pages/Directory'
import DuesPage from './pages/Dues'
import Events, { EventRoom } from './pages/Events'
import Privacy, { ConsentGate } from './pages/Privacy'
import Install from './pages/Install'
import { InstallSheet } from './components/InstallGuide'
import PushPrompt from './components/PushPrompt'
import Home from './pages/Home'
import Login, { RecoveryConfirm } from './pages/Login'
import Me from './pages/Me'
import News, { NewsDetail } from './pages/News'
import BusinessList, { BusinessDetail, BusinessForm } from './pages/Business'
import Notifications from './pages/Notifications'
import Executives from './pages/Executives'
import Newsletters from './pages/Newsletters'
import MemberDetail from './pages/MemberDetail'
import Pending from './pages/Pending'
import PostDetail from './pages/PostDetail'
import Gallery from './pages/Gallery'
import PostNew from './pages/PostNew'

const tabs = [
  { to: '/', label: '홈', icon: 'home' as const, end: true },
  { to: '/members', label: '동문찾기', icon: 'users' as const },
  { to: '/board', label: '게시판', icon: 'board' as const },
  { to: '/news', label: '군 뉴스', icon: 'news' as const },
  { to: '/events', label: '모임', icon: 'calendar' as const },
  { to: '/me', label: '내 정보', icon: 'user' as const },
]

function DemoBanner() {
  if (api.mode !== 'demo') return null
  return (
    <div className="bg-gold-400 px-4 py-1.5 text-center text-xs font-semibold text-navy-900">
      체험 모드 · 예시 데이터이며 이 기기에만 저장됩니다
    </div>
  )
}

/** 화면이 바뀌면 맨 위부터 보이게 */
function ScrollToTop() {
  const { pathname } = useLocation()
  const navType = useNavigationType()
  // 뒤로 가기(POP)일 때는 각 화면이 보던 위치를 되살리도록 맨 위로 올리지 않음
  useEffect(() => { if (navType !== 'POP') window.scrollTo(0, 0) }, [pathname, navType])
  return null
}

/** 입력 중에는 아래 탭 메뉴를 숨기고, 입력이 끝나도 잠깐 뒤에 보이게 해서
 *  키보드가 내려가는 순간 '만들기·저장' 버튼 대신 메뉴가 눌리지 않도록 함 */
/** 임시 비밀번호로 로그인하면 내 정보(비밀번호 변경)로 한 번 이동 */
function TempPasswordRedirect() {
  const { mustSetPassword } = useAuth()
  const nav = useNavigate()
  const loc = useLocation()
  useEffect(() => {
    if (!mustSetPassword || sessionStorage.getItem('ocs-temp-redirected')) return
    sessionStorage.setItem('ocs-temp-redirected', '1')
    if (loc.pathname !== '/me') nav('/me')
  }, [mustSetPassword]) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}

function TypingWatcher() {
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | undefined
    const isField = (el: Element | null) => !!el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) && (el as HTMLInputElement).type !== 'file'
    const on = (e: FocusEvent) => {
      if (!isField(e.target as Element)) return
      clearTimeout(t)
      document.body.classList.add('typing')
    }
    const off = () => {
      clearTimeout(t)
      t = setTimeout(() => { if (!isField(document.activeElement)) document.body.classList.remove('typing') }, 600)
    }
    document.addEventListener('focusin', on)
    document.addEventListener('focusout', off)
    return () => { document.removeEventListener('focusin', on); document.removeEventListener('focusout', off); clearTimeout(t) }
  }, [])
  return null
}

export default function App() {
  const { profile, loading } = useAuth()
  const [recovery, setRecovery] = useState(() => api.hasRecoveryLink?.() ?? false)

  if (recovery) return <RecoveryConfirm onDone={() => setRecovery(false)} />
  if (loading) return <Loading />
  if (!profile)
    return (
      <>
        <DemoBanner />
        <Login />
      </>
    )
  if (!profile.privacy_agreed_at)
    return (
      <>
        <DemoBanner />
        <ConsentGate />
      </>
    )
  if (profile.status !== 'approved')
    return (
      <>
        <DemoBanner />
        <Pending />
      </>
    )

  const isAdmin = profile.role === 'admin' || profile.role === 'operator'
  return (
    <div className="min-h-full">
      <DemoBanner />
      <ScrollToTop />
      <TypingWatcher />
      <TempPasswordRedirect />
      <InstallSheet />
      <PushPrompt />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/members" element={<Directory />} />
        <Route path="/members/:id" element={<MemberDetail />} />
        <Route path="/board" element={<Board />} />
        <Route path="/board/new" element={<PostNew />} />
        <Route path="/board/:id" element={<PostDetail />} />
        <Route path="/board/:id/edit" element={<PostNew />} />
        <Route path="/events" element={<Events />} />
        <Route path="/events/:id" element={<EventRoom />} />
        <Route path="/events/:id/photos" element={<Gallery />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/install" element={<Install />} />
        <Route path="/news" element={<News />} />
        <Route path="/news/:id" element={<NewsDetail />} />
        <Route path="/business" element={<BusinessList />} />
        <Route path="/business/new" element={<BusinessForm />} />
        <Route path="/business/:id" element={<BusinessDetail />} />
        <Route path="/business/:id/edit" element={<BusinessForm />} />
        <Route path="/notifications" element={<Notifications />} />
        <Route path="/executives" element={<Executives />} />
        <Route path="/newsletters" element={<Newsletters />} />
        <Route path="/chats" element={<Chats />} />
        <Route path="/dues" element={<DuesPage />} />
        <Route path="/me" element={<Me />} />
        <Route path="/admin" element={isAdmin ? <Admin /> : <Navigate to="/" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <nav className="bottom-nav pb-safe fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-2xl">
          {tabs.map((t) => (
            <NavLink
              key={t.to}
              to={t.to}
              end={t.end}
              state={{ tab: true }}
              className={({ isActive }) =>
                `flex min-w-0 flex-1 flex-col items-center gap-0.5 py-2 text-[10.5px] font-semibold ${isActive ? 'text-navy-900' : 'text-slate-400'}`
              }
            >
              <Icon name={t.icon} />
              {t.label}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  )
}
