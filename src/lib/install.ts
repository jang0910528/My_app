// 홈 화면에 앱 추가(설치) 도우미
import { isIOS, isStandalone } from './push'

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }
let deferred: InstallEvent | null = null
const listeners = new Set<() => void>()

// 안드로이드 크롬: 설치 가능해지면 이벤트를 잡아 두었다가 버튼으로 띄움
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    deferred = e as InstallEvent
    listeners.forEach((f) => f())
  })
  window.addEventListener('appinstalled', () => {
    deferred = null
    listeners.forEach((f) => f())
  })
}

export const onInstallChange = (f: () => void) => {
  listeners.add(f)
  return () => listeners.delete(f)
}
export const canPromptInstall = () => !!deferred
export async function promptInstall() {
  if (!deferred) return false
  await deferred.prompt()
  const { outcome } = await deferred.userChoice
  deferred = null
  listeners.forEach((f) => f())
  return outcome === 'accepted'
}

export const isKakaoInApp = () => /KAKAOTALK/i.test(navigator.userAgent)
export const isMobile = () => /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
export const isAndroid = () => /Android/i.test(navigator.userAgent)

/** 카카오톡 안의 브라우저에서 사파리/크롬으로 열기 */
export function openExternal() {
  location.href = 'kakaotalk://web/openExternal?url=' + encodeURIComponent(location.href.split('#')[0])
}

export type InstallMode = 'installed' | 'kakao' | 'prompt' | 'ios' | 'android' | 'desktop'
export function installMode(): InstallMode {
  if (isStandalone()) return 'installed'
  if (isKakaoInApp()) return 'kakao'
  if (canPromptInstall()) return 'prompt'
  if (isIOS()) return 'ios'
  if (isAndroid()) return 'android'
  return 'desktop'
}

const DISMISS_KEY = 'ocs-install-dismissed'
export const installDismissed = () => Date.now() - Number(localStorage.getItem(DISMISS_KEY) || 0) < 14 * 864e5
export const dismissInstall = () => localStorage.setItem(DISMISS_KEY, String(Date.now()))
