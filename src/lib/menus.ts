import { api } from './api'
import { useLoad } from '../components/ui'
import type { MenuKey, Menus } from './types'

/** 홈 바로가기 메뉴 목록 (관리자가 켜고 끌 수 있음) */
export const MENU_LIST: { key: MenuKey; label: string; to: string }[] = [
  { key: 'newsletters', label: '월간 소식지', to: '/newsletters' },
  { key: 'chats', label: '단체톡방', to: '/chats' },
  { key: 'events', label: '모임 신청', to: '/events' },
  { key: 'dues', label: '회비 납부', to: '/dues' },
  { key: 'alumni', label: '동문동정', to: '/board?tab=alumni' },
  { key: 'family', label: '경조사', to: '/board?tab=family' },
  { key: 'job', label: '구인·구직', to: '/board?tab=job' },
  { key: 'business', label: '동문기업', to: '/business' },
]

export const menuOn = (m: Menus | null | undefined, k: MenuKey) => m?.[k] !== false

/** 메뉴 켜짐 설정 (처음엔 모두 켜짐) */
export function useMenus(): Menus {
  const { data } = useLoad(() => api.getMenus().catch(() => ({}) as Menus), [], 'menus')
  return data ?? {}
}
