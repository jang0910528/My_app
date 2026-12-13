import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import { registerSW } from 'virtual:pwa-register'
import './lib/install'
import App from './App'
import { AuthProvider } from './lib/auth'
import './index.css'

// 다른 페이지 안(미리보기 등)에서는 오프라인 기능을 켜지 않습니다.
if (window.self === window.top) {
  try {
    registerSW({ immediate: true })
  } catch {
    /* 지원하지 않는 환경 */
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HashRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </HashRouter>
  </StrictMode>,
)
