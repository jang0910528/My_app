import { Link } from 'react-router-dom'
import { Badge } from '../components/ui'
import { ago, manwon } from '../lib/format'
import { statsSummary, useStore } from '../lib/store'
import { canSee, PageHead, Stat, useStaff } from './shared'

export default function Dashboard() {
  const staff = useStaff()
  const s = useStore(() => statsSummary(30))
  const d = useStore((x) => x)
  const live = d.offers.filter((o) => o.status === 'available').length
  const reserved = d.offers.filter((o) => o.status === 'reserved').length
  const open = d.applications.filter((a) => ['신청접수', '공급사전달', '공급사심사', '승인', '공급사계약'].includes(a.status))
  const expected = open.reduce((sum, a) => sum + a.quote.expectedProfit, 0)
  const recentErrors = d.syncLogs.filter((l) => l.errors.length && Date.now() - new Date(l.at).getTime() < 3 * 864e5)
  const pending = d.consultations.filter((c) => c.status === '접수')
  const funnel = [
    { label: '차량 조회', n: s.view },
    { label: '견적 계산', n: s.quote },
    { label: '상담 신청', n: s.consult },
    { label: '렌트 신청', n: s.apply },
    { label: '계약 완료', n: s.contract },
  ]
  const maxDay = Math.max(...s.daily.map((x) => x.view), 1)

  return (
    <>
      <PageHead title="대시보드" desc="최근 30일 기준" />
      {recentErrors.length > 0 && canSee(staff.role, 'supplier') && (
        <Link to="/suppliers" className="mb-4 block rounded-2xl bg-amber-50 p-4 text-sm ring-1 ring-amber-200">
          <b>매물 연동 오류 {recentErrors.reduce((n, l) => n + l.errors.length, 0)}건</b> — {recentErrors[0].errors[0]} <span className="underline">확인하기</span>
        </Link>
      )}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="노출 중 매물" value={`${live}대`} sub={`계약 진행 중 ${reserved}대`} />
        <Stat label="전체 회원" value={`${d.users.length}명`} sub={`30일 신규 ${s.signup}명`} />
        <Stat label="진행 중 렌트 신청" value={`${open.length}건`} sub={`미처리 상담 ${pending.length}건`} tone={pending.length ? 'warn' : undefined} />
        {canSee(staff.role, 'cost') ? <Stat label="진행 건 예상 수수료" value={manwon(expected)} sub="공급사 계약 체결 시 받을 중개 수수료" /> : <Stat label="30일 계약 완료" value={`${s.contract}건`} />}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-5">
        <div className="rounded-2xl bg-white p-4 ring-1 ring-slate-200/70 lg:col-span-3">
          <p className="font-semibold">일별 차량 조회 · 견적 계산</p>
          <svg viewBox="0 0 600 180" className="mt-3 w-full" role="img" aria-label="일별 조회와 견적 막대 그래프">
            {s.daily.map((x, i) => {
              const w = 600 / s.daily.length
              const h1 = (x.view / maxDay) * 150
              const h2 = (x.quote / maxDay) * 150
              return (
                <g key={x.date}>
                  <rect x={i * w + 2} y={160 - h1} width={w - 4} height={h1} rx="2" fill="#b9c4f5" />
                  <rect x={i * w + 2} y={160 - h2} width={w - 4} height={h2} rx="2" fill="#2d46bd" />
                  {i % 5 === 0 && <text x={i * w + w / 2} y="176" fontSize="10" textAnchor="middle" fill="#64748b">{x.date.slice(5)}</text>}
                </g>
              )
            })}
          </svg>
          <div className="mt-1 flex gap-4 text-xs text-slate-500"><span><i className="mr-1 inline-block h-2 w-2 rounded-sm bg-[#b9c4f5]" />조회</span><span><i className="mr-1 inline-block h-2 w-2 rounded-sm bg-brand-600" />견적</span></div>
        </div>
        <div className="rounded-2xl bg-white p-4 ring-1 ring-slate-200/70 lg:col-span-2">
          <p className="font-semibold">전환율</p>
          <div className="mt-3 space-y-2.5">
            {funnel.map((f, i) => (
              <div key={f.label}>
                <div className="flex justify-between text-sm"><span>{f.label}</span><span className="tabular font-semibold">{f.n.toLocaleString()}{i > 0 && funnel[i - 1].n > 0 && <span className="ml-1.5 text-xs font-normal text-slate-500">{((f.n / funnel[i - 1].n) * 100).toFixed(1)}%</span>}</span></div>
                <div className="mt-1 h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full bg-brand-500" style={{ width: `${Math.max(1, (f.n / Math.max(1, funnel[0].n)) * 100)}%` }} /></div>
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs text-slate-500">회원가입 {s.signup}명 · 조회 대비 가입 {((s.signup / Math.max(1, s.view)) * 100).toFixed(1)}%</p>
        </div>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl bg-white p-4 ring-1 ring-slate-200/70">
          <div className="mb-2 flex justify-between"><p className="font-semibold">새 상담 신청</p><Link to="/consultations" className="text-sm text-slate-500">전체</Link></div>
          {d.consultations.slice(0, 5).map((c) => (
            <div key={c.id} className="flex items-center justify-between border-t border-slate-100 py-2 text-sm">
              <span>{c.name} · {c.message.slice(0, 22)}</span>
              <span className="flex items-center gap-2"><Badge tone={c.status === '접수' ? 'amber' : c.status === '완료' ? 'green' : 'blue'}>{c.status}</Badge><span className="text-xs text-slate-400">{ago(c.createdAt)}</span></span>
            </div>
          ))}
        </div>
        <div className="rounded-2xl bg-white p-4 ring-1 ring-slate-200/70">
          <div className="mb-2 flex justify-between"><p className="font-semibold">처리할 렌트 신청</p><Link to="/applications" className="text-sm text-slate-500">전체</Link></div>
          {open.slice(0, 5).map((a) => {
            const o = d.offers.find((x) => x.id === a.offerId)!
            const v = d.vehicles.find((x) => x.id === o.vehicleId)!
            const u = d.users.find((x) => x.id === a.userId)
            return (
              <Link to={`/applications?open=${a.id}`} key={a.id} className="flex items-center justify-between border-t border-slate-100 py-2 text-sm">
                <span>{u?.name} · {v.model} · 월 {manwon(a.quote.monthly)}</span>
                <Badge tone="amber">{a.status}</Badge>
              </Link>
            )
          })}
        </div>
      </div>
    </>
  )
}
