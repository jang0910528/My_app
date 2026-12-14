import type { Post, PostCategory } from './types'

export const CATEGORY_LABEL: Record<PostCategory, string> = { notice: '공지사항', family: '경조사', alumni: '동문동정', job: '구인·구직' }
export const ALUMNI_SUBS = ['진급·승진', '취임', '창업·개업', '수상·성과', '기타'] as const
export const JOB_SUBS = ['구인', '구직'] as const

/** 오늘 날짜 (YYYY-MM-DD, 휴대폰 시간 기준) */
export const today = () => new Date().toLocaleDateString('sv-SE')

/** 모집 마감일이 지나면 자동 마감 */
export const isClosed = (p: Pick<Post, 'category' | 'deadline'>) => p.category === 'job' && !!p.deadline && p.deadline < today()

/** 마감까지 남은 날 (구인 글) */
export function deadlineLabel(p: Pick<Post, 'category' | 'deadline'>) {
  if (p.category !== 'job' || !p.deadline) return ''
  if (isClosed(p)) return '마감'
  const n = Math.round((new Date(p.deadline + 'T00:00:00').getTime() - new Date(today() + 'T00:00:00').getTime()) / 86400000)
  return n === 0 ? '오늘 마감' : `D-${n}`
}

/** 경조사는 최근 2주 안의 새 글만 홈에 노출 */
export const isRecent = (p: Pick<Post, 'created_at'>, days = 14) => Date.now() - new Date(p.created_at).getTime() < days * 86400000

/** 구인·구직 한 줄 요약 */
export function jobSummary(p: Post) {
  const m = p.meta ?? {}
  return (p.sub === '구직' ? [m.desired_job, m.region] : [m.company, m.field, m.region]).filter(Boolean).join(' · ')
}
