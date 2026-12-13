import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { api } from './api'
import type { Profile } from './types'

interface AuthState {
  profile: Profile | null
  loading: boolean
  refresh: () => Promise<void>
}

const Ctx = createContext<AuthState>({ profile: null, loading: true, refresh: async () => {} })

export function AuthProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    try {
      setProfile(await api.getMyProfile())
    } catch {
      setProfile(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    refresh()
    return api.onAuthChange(() => refresh())
  }, [refresh])

  return <Ctx.Provider value={{ profile, loading, refresh }}>{children}</Ctx.Provider>
}

export const useAuth = () => useContext(Ctx)

/** 로그인 + 승인된 회원 정보 (승인된 화면 안에서만 사용) */
export function useMe(): Profile {
  const { profile } = useAuth()
  if (!profile) throw new Error('로그인이 필요합니다.')
  return profile
}
