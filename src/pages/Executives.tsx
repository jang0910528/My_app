import { Link } from 'react-router-dom'
import { Avatar, Card, Empty, ErrorText, Icon, Loading, Page, useLoad } from '../components/ui'
import { api } from '../lib/api'
import { telHref } from '../lib/format'
import { EXEC_TITLES, type DirectoryEntry } from '../lib/types'

/** 집행부: 표시 순서 → 직책 순서 → 기수 순 */
export function sortExecs(list: DirectoryEntry[]) {
  const rank = (t: string) => { const i = EXEC_TITLES.indexOf(t); return i < 0 ? 99 : i }
  return list
    .filter((m) => m.exec_title)
    .sort((a, b) => (a.exec_order ?? 100) - (b.exec_order ?? 100) || rank(a.exec_title) - rank(b.exec_title) || (a.cohort ?? 0) - (b.cohort ?? 0))
}

export default function Executives() {
  const { data, error } = useLoad(() => api.listDirectory(), [], 'members')
  const execs = sortExecs(data ?? [])
  return (
    <Page title="집행부 소개" back>
      <ErrorText>{error}</ErrorText>
      {!data && !error && <Loading />}
      {data && execs.length === 0 && <Empty>등록된 집행부가 없습니다.</Empty>}
      {execs.length > 0 && (
        <Card className="divide-y divide-slate-100 p-0">
          {execs.map((m) => (
            <div key={m.id} className="flex items-center gap-3 px-4 py-3">
              <Link to={`/members/${m.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                <Avatar name={m.name} src={m.avatar} size={48} />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-sea-600">{m.exec_title}</p>
                  <p className="font-semibold">{m.name} <span className="text-sm font-normal text-slate-500">{m.cohort}기</span></p>
                  {m.exec_duty && <p className="truncate text-sm text-slate-500">{m.exec_duty}</p>}
                </div>
              </Link>
              {m.phone && (
                <a href={telHref(m.phone)} className="rounded-full bg-sea-50 p-2.5 text-sea-600" aria-label={`${m.name} 전화`}><Icon name="phone" size={18} /></a>
              )}
            </div>
          ))}
        </Card>
      )}
    </Page>
  )
}

/** 홈 화면용: 집행부 얼굴을 한 줄로 */
export function HomeExecutives({ members }: { members: DirectoryEntry[] }) {
  const execs = sortExecs(members)
  if (execs.length === 0) return null
  const roll = execs.length > 4
  return (
    <Link to="/executives" className="block rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200/70">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-bold">집행부</h2>
        <span className="text-xs font-semibold text-slate-500">전체보기</span>
      </div>
      {/* 4명이 넘으면 옆으로 천천히 흘러가며 모두 보여 줌 (누르고 있으면 멈춤) */}
      <div className={`-mx-1 overflow-hidden ${roll ? 'exec-roll' : ''}`}>
      <div className="exec-track flex w-max gap-1" style={roll ? { animationDuration: `${execs.length * 3}s` } : undefined}>
        {(roll ? [...execs, ...execs] : execs).map((m, i) => (
          <div key={`${m.id}-${i}`} aria-hidden={i >= execs.length || undefined} className="flex w-[4.75rem] shrink-0 flex-col items-center gap-1 text-center">
            <Avatar name={m.name} src={m.avatar} size={60} />
            <span className="mt-0.5 w-full truncate text-xs font-bold text-sea-600">{m.exec_title}</span>
            <span className="-mt-0.5 w-full truncate text-[13px] font-medium">{m.name}</span>
          </div>
        ))}
      </div>
      </div>
    </Link>
  )
}
