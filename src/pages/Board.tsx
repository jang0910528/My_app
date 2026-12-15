import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { useScrollRestore } from '../lib/scroll'
import { Badge, Card, Empty, ErrorText, Icon, Input, Loading, Page, Tabs, useLoad } from '../components/ui'
import { useMenus, menuOn } from '../lib/menus'
import { ALUMNI_SUBS, CATEGORY_LABEL, JOB_SUBS, deadlineLabel, isClosed, jobSummary } from '../lib/posts'
import { api } from '../lib/api'
import { useViewStats, viewText } from '../lib/views'
import { useMe } from '../lib/auth'
import { formatDate } from '../lib/format'
import type { PostCategory } from '../lib/types'

export default function Board() {
  const me = useMe()
  const menus = useMenus()
  const [params, setParams] = useSearchParams()
  const loc = useLocation()
  const tabs = (['notice', 'family', 'alumni', 'job'] as PostCategory[]).filter((c) => c === 'notice' || menuOn(menus, c))
  const asked = (params.get('tab') as PostCategory) || 'notice'
  const tab = tabs.includes(asked) ? asked : 'notice'
  const sub = params.get('sub') ?? ''
  const q = params.get('q') ?? ''
  const setParam = (k: string, v: string) => {
    const next = new URLSearchParams(params)
    if (v) next.set(k, v)
    else next.delete(k)
    setParams(next, { replace: true, state: loc.state })
  }
  const { data, error } = useLoad(() => api.listPosts(tab), [tab], `board-${tab}`)
  useScrollRestore(`board-${tab}`, !!data)
  const canWrite = tab !== 'notice' || me.role === 'admin' || me.role === 'operator'
  const { isAdmin, stats } = useViewStats('post')

  const subs = tab === 'alumni' ? ALUMNI_SUBS : tab === 'job' ? JOB_SUBS : []
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const list = (data ?? [])
    .filter((p) => !sub || p.sub === sub)
    .filter((p) => {
      if (!words.length) return true
      const m = p.meta ?? {}
      const hay = `${p.title} ${p.body} ${p.sub} ${p.author_name} ${p.author_cohort ?? ''} ${m.company ?? ''} ${m.field ?? ''} ${m.region ?? ''} ${m.desired_job ?? ''} ${m.career ?? ''} ${m.qualification ?? ''}`.toLowerCase()
      return words.every((w) => hay.includes(w))
    })
    // 구인·구직: 마감된 글은 아래로
    .sort((a, b) => (tab === 'job' ? Number(isClosed(a)) - Number(isClosed(b)) : 0))

  return (
    <Page
      title="게시판"
      action={
        canWrite && (
          <Link to={`/board/new?category=${tab}`} className="flex items-center gap-1 rounded-full bg-gold-400 px-3 py-1.5 text-sm font-bold text-navy-900">
            <Icon name="plus" size={16} /> 글쓰기
          </Link>
        )
      }
    >
      <Tabs<PostCategory>
        value={tab}
        onChange={(v) => setParams({ tab: v }, { replace: true, state: loc.state })}
        items={tabs.map((c) => ({ value: c, label: CATEGORY_LABEL[c] }))}
      />
      {tab === 'family' && <FamilySupportBanner />}
      {tab === 'alumni' && <AlumniBanner />}
      {tab === 'job' && <JobBanner />}
      {tab === 'job' && (
        <div className="relative">
          <span className="absolute top-1/2 left-3 -translate-y-1/2 text-slate-400"><Icon name="search" size={18} /></span>
          <Input value={q} onChange={(e) => setParam('q', e.target.value)} placeholder="회사, 분야, 지역, 경력 검색" className="py-2.5 pl-10 text-sm" />
        </div>
      )}
      {subs.length > 0 && (
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none]">
          {['', ...subs].map((c) => (
            <button key={c || 'all'} onClick={() => setParam('sub', c)} className={`shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-semibold ${sub === c ? 'border-navy-900 bg-navy-900 text-white' : 'border-slate-300 bg-white text-slate-600'}`}>
              {c || '전체'}
            </button>
          ))}
        </div>
      )}
      <ErrorText>{error}</ErrorText>
      {!data && !error && <Loading />}
      {data && list.length === 0 && (tab === 'alumni' && !data.length ? (
        <div className="flex flex-col items-center py-12 text-center">
          <span className="text-slate-400"><Icon name="chat" size={36} /></span>
          <p className="mt-3 font-bold text-slate-700">아직 등록된 동문 소식이 없습니다.</p>
          <p className="mt-1 text-sm text-slate-500">첫 번째 소식을 등록해 보세요!</p>
        </div>
      ) : tab === 'family' && !data.length ? (
        <div className="flex flex-col items-center py-12 text-center">
          <svg viewBox="0 0 24 24" className="h-9 w-9 text-slate-400" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinejoin="round" aria-hidden>
            <path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z" />
          </svg>
          <p className="mt-3 font-bold text-slate-700">아직 등록된 경조사 소식이 없습니다.</p>
          <p className="mt-1 text-sm text-slate-500">동문의 기쁨과 슬픔을 함께 나눠주세요.</p>
        </div>
) : tab === 'job' && !data.length ? (
        <div className="flex flex-col items-center py-12 text-center">
          <span className="text-slate-400"><Briefcase size={36} /></span>
          <p className="mt-3 font-bold text-slate-700">아직 등록된 구인·구직 글이 없습니다.</p>
          <p className="mt-1 text-sm text-slate-500">첫 번째 채용·구직 소식을 등록해 보세요!</p>
        </div>
      ) : (
        <Empty>{data.length ? '조건에 맞는 글이 없습니다.' : '아직 글이 없습니다.'}</Empty>
      ))}
      {data && list.length > 0 && (
        <Card className="divide-y divide-slate-100 p-0">
          {list.map((p) => {
            const closed = isClosed(p)
            const dl = deadlineLabel(p)
            return (
              <Link key={p.id} to={`/board/${p.id}`} className={`flex gap-3 px-4 py-3.5 ${closed ? 'opacity-55' : ''}`}>
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 font-medium">
                    {p.pinned && <Badge tone="gold">필독</Badge>}
                    {tab === 'job' && <Badge tone={p.sub === '구인' ? 'navy' : 'green'}>{p.sub}</Badge>}
                    {tab === 'job' && dl && <Badge tone={closed ? 'gray' : 'red'}>{dl}</Badge>}
                    {tab === 'alumni' && p.sub && <Badge tone="gold">{p.sub}</Badge>}
                    <span className="truncate">{p.title}</span>
                  </p>
                  {tab === 'job' && jobSummary(p) && <p className="mt-0.5 truncate text-sm text-slate-600">{jobSummary(p)}</p>}
                  <p className="mt-1 text-xs text-slate-500">
                    {p.author_cohort ? `${p.author_cohort}기 ` : ''}{p.author_name} · {formatDate(p.created_at)}
                    {isAdmin && <span className="text-slate-400"> · {viewText(stats[p.id], '조회')}</span>}
                  </p>
                </div>
                {tab === 'alumni' && p.images?.[0] && <img src={p.images[0]} alt="" loading="lazy" className="h-16 w-16 shrink-0 rounded-xl bg-slate-100 object-cover" />}
              </Link>
            )
          })}
        </Card>
      )}
    </Page>
  )
}

/** 경조사 탭 상단: 경조사 지원 안내 */
function FamilySupportBanner() {
  return (
    <>
      <div className="rounded-2xl bg-sea-50 p-3.5 ring-1 ring-sea-100">
        <div className="flex items-start gap-3">
          <svg viewBox="0 0 40 40" className="mt-0.5 h-11 w-11 shrink-0 text-sea-600" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M20 17.5c-1.6-3-6.5-2.6-6.5 1 0 2.6 3.4 4.8 6.5 7.2 3.1-2.4 6.5-4.6 6.5-7.2 0-3.6-4.9-4-6.5-1z" />
            <path d="M4 22l4.5-6.5c.8-1.2 2.5-1.4 3.5-.4l.6.6M4 22l7 9h8M4 22v-6" />
            <path d="M36 22l-4.5-6.5c-.8-1.2-2.5-1.4-3.5-.4l-.6.6M36 22l-7 9h-8M36 22v-6" />
          </svg>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[17px] font-bold tracking-tight text-navy-900">경조사 지원 안내</p>
              <Link to="/dues" className="shrink-0 rounded-full border border-sea-600 bg-white px-3 py-1 text-xs font-bold text-sea-700">회비 납부</Link>
            </div>
            <p className="mt-1 text-[13px] leading-snug tracking-tight text-slate-700">회비 납부 동문 본인 및 직계가족에 한해<br />축하화환·근조화환·근조기를 지원합니다.</p>
          </div>
        </div>
        <a href="tel:01045318219" className="mt-3 flex items-center gap-2.5 rounded-xl bg-white px-3 py-3">
          <span className="text-sea-600"><Icon name="phone" size={22} /></span>
          <span className="h-8 w-px bg-slate-200" />
          <span className="min-w-0 flex-1">
            <span className="block text-xs text-slate-500">화환·근조기 신청</span>
            <span className="flex flex-wrap gap-x-1.5 text-[15px] font-bold tracking-tight text-navy-900"><span className="whitespace-nowrap">양재준 국장</span><span className="whitespace-nowrap">010-4531-8219</span></span>
          </span>
          <span className="shrink-0 rounded-full bg-sea-600 px-3 py-1.5 text-xs font-bold text-white">전화하기</span>
        </a>
      </div>
      <p className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-[12.5px] tracking-tight text-slate-700">
        <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-sea-600" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 11v5M12 7.5v.01" />
        </svg>
        경조사 소식은 회비 납부와 관계없이 누구나 등록할 수 있습니다.
      </p>
    </>
  )
}

/** 동문동정 탭 상단 안내 */
function AlumniBanner() {
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-sea-50 px-3.5 py-3.5 ring-1 ring-sea-100">
      <svg viewBox="4 8 42 32" className="h-10 w-12 shrink-0" aria-hidden>
        <path d="M8 19h7l16-9v28l-16-9H8a3 3 0 0 1-3-3v-4a3 3 0 0 1 3-3z" fill="#1d4ed8" />
        <path d="M15 29l3 9a2 2 0 0 0 2 1.4h2.5L19 29z" fill="#1e3a8a" />
        <rect x="31" y="10" width="3.5" height="28" rx="1.75" fill="#1e40af" />
        <path d="M39 17l4-3M40 24h5M39 31l4 3" stroke="#3b82f6" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
      <div className="h-12 w-px shrink-0 bg-sea-600/20" />
      <div className="min-w-0">
        <p className="text-[15px] font-bold tracking-tight text-navy-900">동문 여러분의 소식을 들려주세요!</p>
        <p className="mt-1 text-[12.5px] leading-snug tracking-tight text-slate-600">해군 OCS 동문이라면 누구나 작성할 수 있습니다.<br />본인 또는 동문의 기쁜 소식을 함께 나눠주세요.</p>
      </div>
    </div>
  )
}

function Briefcase({ size = 24 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="3" y="7" width="18" height="13" rx="2.5" />
      <path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7M3 12.5h18M11 12.5v1.5h2v-1.5" />
    </svg>
  )
}

/** 구인·구직 탭 상단 안내 */
function JobBanner() {
  return (
    <div className="flex items-center gap-3.5 rounded-2xl bg-sea-50 px-3.5 py-3.5 ring-1 ring-sea-100">
      <span className="shrink-0 px-1 text-sea-600"><Briefcase size={40} /></span>
      <div className="min-w-0">
        <p className="text-[15px] font-bold tracking-tight text-navy-900">동문과 함께 새로운 기회를 만들어보세요!</p>
        <p className="mt-1 text-[12.5px] leading-snug tracking-tight text-slate-600">해군 OCS 동문이라면 누구나 작성할 수 있습니다.<br />채용 정보와 구직 소식을 자유롭게 공유해 주세요.</p>
      </div>
    </div>
  )
}
