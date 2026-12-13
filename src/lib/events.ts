import type { EventItem } from './types'

export type DatedEvent = EventItem & { starts_at: string }

/** 날짜가 있는 항목(공식 행사, 모임방 안의 일정) */
export const isDated = (e: EventItem): e is DatedEvent => !!e.starts_at
/** 지역모임·별도모임 방 */
export const isRoom = (e: EventItem) => e.kind !== 'official' && !e.parent_id

export const startOfToday = () => new Date(new Date().toDateString())

/** 오늘 이후 날짜 항목, 가까운 순 */
export function upcomingDated(events: EventItem[]): DatedEvent[] {
  const today = startOfToday()
  return events
    .filter(isDated)
    .filter((e) => new Date(e.starts_at) >= today)
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at))
}

/** 일정이면 그 모임방 화면, 아니면 모임 목록 */
export const eventLink = (e: EventItem) => (e.parent_id ? `/events/${e.parent_id}` : '/events')
