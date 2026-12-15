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
import KakaoStart, { LINK_AFTER_LOGIN } from './pages/KakaoStart'
import { KAKAO_OK, useKakaoGo } from './components/KakaoGuide'
import { isPlainImage, resizeImage } from './lib/image'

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
  const { profile, loading, refresh } = useAuth()
  const [recovery, setRecovery] = useState(() => api.hasRecoveryLink?.() ?? false)
  const [linkMsg, setLinkMsg] = useState('')
  const kakao = useKakaoGo()

  // 기존 회원이 "이메일로 가입한 적 있어요"를 고른 뒤 이메일로 로그인하면 → 바로 카카오 연결
  // 카카오 연결에서 돌아오면 → 안내 한 번
  // 카카오가 연결된 회원으로 한 번 들어오면, 이 기기에서는 다음부터 카카오 안내 팝업을 건너뜀
  useEffect(() => {
    if (!profile || localStorage.getItem(KAKAO_OK)) return
    const ck = `ocs-kakao-checked-${profile.id}`
    if (localStorage.getItem(ck)) return // 이미 확인한 회원은 매번 서버에 묻지 않음
    api.loginMethods().then((m) => {
      localStorage.setItem(ck, '1')
      if (m.kakao) localStorage.setItem(KAKAO_OK, '1')
    }).catch(() => {})
  }, [profile?.id])

  // 카카오 연결 회원: [선택] 동의를 했고 사진이 없으면 카카오 프로필 사진을 가져와 프로필 사진으로 (한 번만 시도)
  useEffect(() => {
    if (!profile || profile.avatar || !profile.privacy_optional || api.mode !== 'supabase') return
    const key = `ocs-kakao-avatar-${profile.id}`
    if (localStorage.getItem(key)) return
    api.kakaoAvatar().then(async (blob) => {
      if (blob === undefined) return // 카카오 미연결: 나중에 연결하면 그때 시도
      localStorage.setItem(key, '1')
      if (!blob || (await isPlainImage(blob))) return // 사진이 없거나(기본 그림) 못 가져오면 OCS 로고 그대로
      const avatar = await resizeImage(new File([blob], 'kakao.jpg', { type: 'image/jpeg' }))
      await api.updateMyProfile({ avatar })
      await refresh()
    }).catch(() => {})
  }, [profile?.id, profile?.avatar, profile?.privacy_optional])

  useEffect(() => {
    if (!profile) return
    if (localStorage.getItem(LINK_AFTER_LOGIN)) {
      localStorage.removeItem(LINK_AFTER_LOGIN)
      kakao.go(() => api.linkKakao().catch((e: Error) => setLinkMsg(e.message)))
      return
    }
    if (sessionStorage.getItem('ocs-linking')) {
      sessionStorage.removeItem('ocs-linking')
      api.loginMethods().then((m) => (m.kakao && localStorage.setItem(KAKAO_OK, '1'), m)).then((m) => setLinkMsg(m.kakao ? '카카오 계정이 연결됐어요. 다음부터는 "카카오로 시작하기"로 로그인하세요.' : '카카오 연결을 마치지 못했어요. 내 정보에서 다시 연결해 주세요.')).catch(() => {})
    }
  }, [profile?.id])

  useEffect(() => {
    if (!linkMsg) return
    const t = setTimeout(() => setLinkMsg(''), 8000)
    return () => clearTimeout(t)
  }, [linkMsg])

  if (recovery) return <RecoveryConfirm onDone={() => setRecovery(false)} />
  if (loading) return <Loading />
  if (!profile)
    return (
      <>
        <DemoBanner />
        <Login />
      </>
    )
  // 카카오로 처음 온 사람 (기수·연락처가 아직 없음): 기존 회원인지 먼저 확인
  if (profile.status === 'pending' && (!profile.cohort || !profile.phone))
    return (
      <>
        <DemoBanner />
        <KakaoStart />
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
      {kakao.sheet}
      {linkMsg && (
        <button onClick={() => setLinkMsg('')} className="fixed inset-x-4 top-4 z-50 mx-auto max-w-md rounded-2xl bg-navy-900 px-4 py-3 text-left text-sm font-semibold break-keep text-white shadow-xl">
          {linkMsg} <span className="ml-1 text-xs font-normal text-white/60">닫기</span>
        </button>
      )}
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
