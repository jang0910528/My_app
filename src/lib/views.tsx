import { useEffect } from 'react'
import { api } from './api'
import { useAuth } from './auth'
import { useLoad } from '../components/ui'
import type { ViewKind, ViewStat } from './types'

/** 상세보기 한 번 기록 (서버에서 본인·운영진·30분 내 재조회는 세지 않음) */
export function useRecordView(kind: ViewKind, id: string | undefined, enabled: boolean) {
  useEffect(() => {
    if (enabled && id) api.recordView?.(kind, id).catch(() => {})
  }, [kind, id, enabled])
}

/** 관리자 전용 조회수 표 (관리자가 아니면 빈 표) */
export function useViewStats(kind: ViewKind) {
  const { profile } = useAuth()
  const isAdmin = profile?.role === 'admin'
  const { data } = useLoad(
    async () => (isAdmin && api.viewStats ? api.viewStats(kind) : {}),
    [isAdmin, kind],
    isAdmin ? `views-${kind}` : undefined,
  )
  return { isAdmin, stats: (data ?? {}) as Record<string, ViewStat> }
}

export const viewText = (s?: ViewStat, label = '상세조회') => (s ? `${label} ${s.viewers}명 · 총 ${s.views}회` : `${label} 0명`)

/** 관리자에게만 보이는 조회수 줄 */
export function AdminViewCount({ kind, id }: { kind: ViewKind; id: string }) {
  const label = kind === 'post' ? '조회' : '상세조회'
  const { isAdmin, stats } = useViewStats(kind)
  if (!isAdmin) return null
  return (
    <p className="rounded-xl bg-slate-100 px-3 py-2 text-center text-xs text-slate-600">
      <b>관리자만 보여요</b> · {viewText(stats[id], label)}
      <span className="block text-[11px] text-slate-400">{kind === 'post' ? '글쓴이' : kind === 'business' ? '업주 본인' : '본인'}과 관리자·운영자의 조회는 세지 않아요</span>
    </p>
  )
}
