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
  // 예전 사진 캐시에는 중간에 끊긴 사진이 남아 있을 수 있어 지웁니다.
  if ('caches' in window) caches.delete('ocs-images').catch(() => {})
  try {
    registerSW({
      immediate: true,
      // 앱을 다시 열 때마다 새 버전이 있는지 확인 (홈 화면 앱이 예전 버전에 머물지 않게)
      onRegisteredSW(_url, reg) {
        if (!reg) return
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') reg.update().catch(() => {})
        })
      },
    })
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
