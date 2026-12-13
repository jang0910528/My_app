import { createDemoApi } from './demoApi'
import { createSupabaseApi } from './supabaseApi'
import type { Api } from './types'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

/** Supabase 설정이 있으면 실제 서버, 없으면 체험 모드 */
export const api: Api = url && key ? createSupabaseApi(url, key) : createDemoApi()
export const kakaoEnabled = import.meta.env.VITE_ENABLE_KAKAO === 'true' && api.mode === 'supabase'
