import { Link } from 'react-router-dom'
import { Card, useLoad } from '../components/ui'
import { api } from '../lib/api'
import { dday, formatDate, formatDateTime, won } from '../lib/format'
import { isPendingSignup, type Profile } from '../lib/types'
import { upcomingDated } from '../lib/events'

export default function Dashboard({ profiles }: { profiles: Profile[] }) {
  const year = new Date().getFullYear()
  const { data } = useLoad(async () => {
    const [dues, months, events, notices, family] = await Promise.all([
      api.listDuesByYear(year),
      api.listDuesMonthsByYear(year).catch(() => []),
      api.listEvents(),
      api.listPosts('notice'),
      api.listPosts('family'),
    ])
    return { dues, months, events, notices, family }
  })

  const approved = profiles.filter((p) => p.status === 'approved')
  const pending = profiles.filter(isPendingSignup)
  const weekAgo = Date.now() - 7 * 864e5
  const newThisWeek = approved.filter((p) => new Date(p.created_at).getTime() > weekAgo).length
  const paidIds = new Set([...(data?.dues ?? []), ...(data?.months ?? [])].filter((d) => d.paid_at).map((d) => d.member_id))
  const joined = approved.filter((p) => p.dues_opt_in)
  const paidCount = joined.filter((p) => paidIds.has(p.id)).length
  const total = [...(data?.dues ?? []), ...(data?.months ?? [])].filter((d) => d.paid_at).reduce((s, d) => s + d.amount, 0)
  const upcoming = upcomingDated(data?.events ?? []).slice(0, 4)

  const byCohort = new Map<number, number>()
  approved.forEach((p) => p.cohort && byCohort.set(p.cohort, (byCohort.get(p.cohort) ?? 0) + 1))
  const cohorts = [...byCohort.entries()].sort((a, b) => a[0] - b[0])
  const maxC = Math.max(1, ...cohorts.map((c) => c[1]))

  const byRegion = new Map<string, number>()
  approved.forEach((p) => byRegion.set(p.region || '미입력', (byRegion.get(p.region || '미입력') ?? 0) + 1))
  const regions = [...byRegion.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8)
  const maxR = Math.max(1, ...regions.map((r) => r[1]))

  const stats = [
    { label: '승인 회원', value: `${approved.length}명`, sub: `이번 주 +${newThisWeek}` },
    { label: '가입 대기', value: `${pending.length}명`, sub: pending.length ? '승인이 필요해요' : '대기 없음', to: '/approve', alert: pending.length > 0 },
    { label: `${year}년 회비 납부`, value: `${paidCount}/${joined.length}명`, sub: `납부 참여 ${joined.length}명 · 미참여 ${approved.length - joined.length}명`, to: '/dues' },
    { label: `${year}년 모인 회비`, value: won(total), sub: '납부 처리 기준', to: '/dues' },
  ]

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((s) => {
          const body = (
            <Card className={`h-full ${s.alert ? 'ring-2 ring-red-300' : ''}`}>
              <p className="text-xs font-semibold text-slate-500">{s.label}</p>
              <p className={`mt-1 text-2xl font-extrabold ${s.alert ? 'text-red-600' : 'text-navy-900'}`}>{s.value}</p>
              <p className="mt-0.5 text-xs text-slate-500">{s.sub}</p>
            </Card>
          )
          return s.to ? <Link key={s.label} to={s.to}>{body}</Link> : <div key={s.label}>{body}</div>
        })}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 font-bold">기수별 회원</h2>
          {cohorts.length === 0 && <p className="text-sm text-slate-500">아직 회원이 없습니다.</p>}
          <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
            {cohorts.map(([c, n]) => (
              <div key={c} className="flex items-center gap-2 text-sm">
                <span className="w-12 shrink-0 text-right text-slate-500">{c}기</span>
                <div className="h-5 flex-1 rounded bg-slate-100">
                  <div className="h-5 rounded bg-navy-600" style={{ width: `${(n / maxC) * 100}%` }} />
                </div>
                <span className="w-8 font-semibold">{n}</span>
              </div>
            ))}
          </div>
        </Card>
        <Card>
          <h2 className="mb-3 font-bold">지역별 회원</h2>
          {regions.length === 0 && <p className="text-sm text-slate-500">아직 회원이 없습니다.</p>}
          <div className="space-y-1.5">
            {regions.map(([r, n]) => (
              <div key={r} className="flex items-center gap-2 text-sm">
                <span className="w-12 shrink-0 text-right text-slate-500">{r}</span>
                <div className="h-5 flex-1 rounded bg-slate-100">
                  <div className="h-5 rounded bg-gold-500" style={{ width: `${(n / maxR) * 100}%` }} />
                </div>
                <span className="w-8 font-semibold">{n}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <div className="mb-2 flex justify-between"><h2 className="font-bold">최근 가입 신청</h2><Link to="/approve" className="text-xs font-semibold text-slate-500">전체</Link></div>
          {pending.length === 0 && <p className="text-sm text-slate-500">대기 중인 신청이 없습니다.</p>}
          {pending.slice(0, 5).map((p) => (
            <p key={p.id} className="flex justify-between border-t border-slate-100 py-2 text-sm first:border-0">
              <span><b>{p.name}</b> · {p.cohort}기</span><span className="text-slate-400">{formatDate(p.created_at)}</span>
            </p>
          ))}
        </Card>
        <Card>
          <div className="mb-2 flex justify-between"><h2 className="font-bold">다가오는 행사</h2><Link to="/events" className="text-xs font-semibold text-slate-500">전체</Link></div>
          {data && upcoming.length === 0 && <p className="text-sm text-slate-500">예정된 행사가 없습니다.</p>}
          {upcoming.map((e) => (
            <div key={e.id} className="border-t border-slate-100 py-2 text-sm first:border-0">
              <p className="font-semibold">{e.title} <span className="ml-1 text-xs text-navy-600">{dday(e.starts_at)}</span></p>
              <p className="text-xs text-slate-500">{formatDateTime(e.starts_at)}</p>
            </div>
          ))}
        </Card>
        <Card>
          <div className="mb-2 flex justify-between"><h2 className="font-bold">최근 게시글</h2><Link to="/posts" className="text-xs font-semibold text-slate-500">전체</Link></div>
          {data && [...data.notices, ...data.family].length === 0 && <p className="text-sm text-slate-500">게시글이 없습니다.</p>}
          {data &&
            [...data.notices, ...data.family]
              .sort((a, b) => b.created_at.localeCompare(a.created_at))
              .slice(0, 5)
              .map((p) => (
                <p key={p.id} className="flex gap-2 border-t border-slate-100 py-2 text-sm first:border-0">
                  <span className={`shrink-0 text-xs font-bold ${p.category === 'notice' ? 'text-navy-600' : 'text-amber-700'}`}>{p.category === 'notice' ? '공지' : '경조사'}</span>
                  <span className="truncate">{p.title}</span>
                </p>
              ))}
        </Card>
      </div>
    </div>
  )
}
