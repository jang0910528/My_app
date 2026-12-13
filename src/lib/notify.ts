import { useEffect, useState } from 'react'
import { api } from './api'

// 안 읽은 알림 개수: 1분마다, 앱으로 돌아올 때, 알림을 읽었을 때 새로 셉니다.
const EVENT = 'ocs-unread-changed'
export const refreshUnread = () => window.dispatchEvent(new Event(EVENT))

export function useUnread() {
  const [count, setCount] = useState(0)
  useEffect(() => {
    let alive = true
    const load = () =>
      api.unreadCount().then((n) => {
        if (!alive) return
        setCount(n)
        const nav = navigator as Navigator & { setAppBadge?: (n: number) => Promise<void>; clearAppBadge?: () => Promise<void> }
        if (n > 0) nav.setAppBadge?.(n).catch(() => {})
        else nav.clearAppBadge?.().catch(() => {})
      }).catch(() => {})
    load()
    const t = setInterval(load, 60_000)
    const vis = () => document.visibilityState === 'visible' && load()
    document.addEventListener('visibilitychange', vis)
    window.addEventListener(EVENT, load)
    return () => {
      alive = false
      clearInterval(t)
      document.removeEventListener('visibilitychange', vis)
      window.removeEventListener(EVENT, load)
    }
  }, [])
  return count
}
