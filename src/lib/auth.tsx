import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { api } from './api'
import { clearLoadCache } from '../components/ui'
import type { Profile } from './types'

interface AuthState {
  profile: Profile | null
  loading: boolean
  refresh: () => Promise<void>
  /** 새 비밀번호를 정해야 함 (재설정 링크·임시 비밀번호) */
  mustSetPassword?: boolean
}

/** 마지막 사용 후 이 시간이 지나면 다시 로그인해야 합니다 */
export const SESSION_HOURS = 24 * 30 // 30일
const ACTIVE_KEY = 'ocs-last-active'

function readActive(): number {
  try {
    return Number(localStorage.getItem(ACTIVE_KEY) || 0)
  } catch {
    return 0
  }
}
function markActive() {
  try {
    localStorage.setItem(ACTIVE_KEY, String(Date.now()))
  } catch {
    /* 저장 불가 환경 */
  }
}

function clearActive() {
  try {
    localStorage.removeItem(ACTIVE_KEY)
    localStorage.removeItem('ocs-seen-sent')
  } catch {
    /* 저장 불가 환경 */
  }
}

const SEEN_KEY = 'ocs-seen-sent'
/** 최근 접속 일시를 서버에 기록 (5분에 한 번) */
function touchSeen() {
  try {
    if (Date.now() - Number(localStorage.getItem(SEEN_KEY) || 0) < 5 * 60e3) return
    localStorage.setItem(SEEN_KEY, String(Date.now()))
  } catch {
    /* 저장 불가 환경 */
  }
  api.touchLastSeen?.().catch(() => {})
}

// 내 정보를 휴대폰에 저장해 두고, 앱을 열면 서버 응답을 기다리지 않고 바로 화면을 보여 줌 (뒤에서 새로 받아 갱신)
const PROFILE_CACHE = 'ocs-profile-cache'
function readCachedProfile(): Profile | null {
  try {
    const last = readActive()
    if (!last || Date.now() - last > SESSION_HOURS * 3600e3) return null
    const s = localStorage.getItem(PROFILE_CACHE)
    return s ? (JSON.parse(s) as Profile) : null
  } catch {
    return null
  }
}
function writeCachedProfile(p: Profile | null) {
  try {
    if (p) localStorage.setItem(PROFILE_CACHE, JSON.stringify(p))
    else localStorage.removeItem(PROFILE_CACHE)
  } catch {
    /* 저장 불가 환경 */
  }
}

const Ctx = createContext<AuthState>({ profile: null, loading: true, refresh: async () => {} })

export function AuthProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<Profile | null>(() => (api.mode === 'supabase' ? readCachedProfile() : null))
  const [loading, setLoading] = useState(() => !(api.mode === 'supabase' && readCachedProfile()))
  const [mustSetPassword, setMustSetPassword] = useState(false)

  const refresh = useCallback(async () => {
    try {
      const p = await api.getMyProfile()
      const must = p ? await api.mustSetPassword() : false
      setMustSetPassword(must)
      if (must) markActive() // 재설정 링크로 막 들어온 경우 자동 로그아웃하지 않음
      const last = readActive()
      // 로그인 상태가 남아 있어도 마지막 사용 후 SESSION_HOURS 가 지났으면 자동 로그아웃
      if (p && last && Date.now() - last > SESSION_HOURS * 3600e3) {
        clearActive()
        writeCachedProfile(null)
        await api.signOut()
        setProfile(null)
        return
      }
      // 로그아웃 상태면 기록을 지워서, 다음 로그인 때 바로 끊기지 않게 합니다
      if (p) {
        markActive()
        touchSeen()
      }
      else {
        clearActive()
        clearLoadCache()
      }
      writeCachedProfile(p)
      setProfile(p ? { ...p } : null)
    } catch (e) {
      // 인터넷이 잠깐 끊긴 경우엔 저장해 둔 정보로 계속 보여 줌. 그 밖의 오류(로그인 만료 등)는 로그아웃 상태로
      const offline = !navigator.onLine || /fetch|network|load failed|abort|timeout/i.test((e as Error)?.message ?? '')
      if (!offline) {
        writeCachedProfile(null)
        setProfile(null)
      }
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    refresh()
    const onVisible = () => {
      if (document.visibilityState === 'visible' && readActive()) touchSeen()
    }
    document.addEventListener('visibilitychange', onVisible)
    const off = api.onAuthChange(() => refresh())
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      off()
    }
  }, [refresh])

  // 사용 중에는 시간을 계속 연장하고, 앱을 다시 열 때 시간이 지났는지 확인
  useEffect(() => {
    let lastMark = 0
    const touch = () => {
      if (Date.now() - lastMark > 60e3) {
        lastMark = Date.now()
        if (profile) markActive()
      }
    }
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        if (profile && Date.now() - readActive() > SESSION_HOURS * 3600e3) refresh()
        else touch()
      }
    }
    window.addEventListener('pointerdown', touch)
    window.addEventListener('keydown', touch)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.removeEventListener('pointerdown', touch)
      window.removeEventListener('keydown', touch)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [profile, refresh])

  return <Ctx.Provider value={{ profile, loading, refresh, mustSetPassword }}>{children}</Ctx.Provider>
}

export const useAuth = () => useContext(Ctx)

/** 로그인 + 승인된 회원 정보 (승인된 화면 안에서만 사용) */
export function useMe(): Profile {
  const { profile } = useAuth()
  if (!profile) throw new Error('로그인이 필요합니다.')
  return profile
}
