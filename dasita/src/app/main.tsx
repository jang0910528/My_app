import { StrictMode, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter, Route, Routes, useLocation } from 'react-router-dom'
import '../index.css'
import Apply from './pages/Apply'
import Contracts, { ContractDetail } from './pages/Contracts'
import Detail from './pages/Detail'
import Favorites, { Compare } from './pages/Favorites'
import Home from './pages/Home'
import My, { Faq, Inquiries, Notices, Notifications } from './pages/My'
import Search from './pages/Search'
import { LoginProvider, TabBar } from './shared'

function ScrollTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return null
}

/** 하단 메뉴가 보이는 화면 */
const TAB_PATHS = ['/', '/search', '/favorites', '/contracts', '/my']
function Tabs() {
  const { pathname } = useLocation()
  return TAB_PATHS.includes(pathname) ? <TabBar /> : null
}

function App() {
  return (
    <HashRouter>
      <LoginProvider>
        <ScrollTop />
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/search" element={<Search />} />
          <Route path="/vehicle/:id" element={<Detail />} />
          <Route path="/compare" element={<Compare />} />
          <Route path="/favorites" element={<Favorites />} />
          <Route path="/apply/:id" element={<Apply />} />
          <Route path="/contracts" element={<Contracts />} />
          <Route path="/contracts/:id" element={<ContractDetail />} />
          <Route path="/my" element={<My />} />
          <Route path="/my/notifications" element={<Notifications />} />
          <Route path="/my/inquiries" element={<Inquiries />} />
          <Route path="/my/notices" element={<Notices />} />
          <Route path="/my/faq" element={<Faq />} />
          <Route path="*" element={<Home />} />
        </Routes>
        <Tabs />
      </LoginProvider>
    </HashRouter>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
