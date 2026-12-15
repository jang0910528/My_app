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
      {tab === 'alumni' && <p className="px-1 text-xs leading-relaxed break-keep text-slate-500">진급·취임·개업·수상 등 동문 소식을 직접 올리고 함께 축하해요.</p>}
      {tab === 'job' && (
        <div className="relative">
          <span className="absolute top-1/2 left-3 -translate-y-1/2 text-slate-400"><Icon name="search" size={18} /></span>
          <Input value={q} onChange={(e) => setParam('q', e.target.value)} placeholder="회사, 분야, 지역, 경력 검색" className="py-2.5 pl-10 text-sm" />
        </div>
      )}
      {subs.length > 0 && (
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
          {['', ...subs].map((c) => (
            <button key={c || 'all'} onClick={() => setParam('sub', c)} className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm font-semibold ${sub === c ? 'bg-navy-900 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200'}`}>
              {c || '전체'}
            </button>
          ))}
        </div>
      )}
      <ErrorText>{error}</ErrorText>
      {!data && !error && <Loading />}
      {data && list.length === 0 && <Empty>{data.length ? '조건에 맞는 글이 없습니다.' : '아직 글이 없습니다.'}</Empty>}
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
    <div className="rounded-2xl bg-sea-50 p-4 ring-1 ring-sea-100">
      <p className="flex items-center gap-1.5 font-bold text-navy-900">
        <span className="text-sea-600"><Icon name="gift" size={18} /></span>
        경조사 지원 안내
      </p>
      <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
        <b>회비 납부 동문</b> 본인·직계가족 경조사 시 <b>축하화환·근조화환·근조기</b>를 지원해요.
      </p>
      <p className="mt-1 text-xs text-slate-500">※ 회비 미납 동문은 지원 대상에서 제외돼요.</p>
      <a href="tel:01045318219" className="mt-3 flex items-center gap-2 rounded-xl bg-white px-3 py-2.5 ring-1 ring-sea-100">
        <span className="text-sea-600"><Icon name="phone" size={18} /></span>
        <span className="flex-1 text-sm">
          <span className="block text-xs text-slate-500">화환·근조기 신청</span>
          <b className="text-navy-900">양재준 국장</b> <span className="text-slate-700">010-4531-8219</span>
        </span>
        <span className="text-xs font-semibold text-sea-700">전화하기</span>
      </a>
      <div className="mt-3 flex items-center justify-between gap-2 border-t border-sea-100 pt-3">
        <p className="text-xs text-slate-600">경조사 소식은 <b>회비 납부와 관계없이 누구나</b> 올릴 수 있어요.</p>
        <Link to="/dues" className="shrink-0 rounded-full bg-white px-3 py-1 text-xs font-semibold text-sea-700 ring-1 ring-sea-100">회비 납부</Link>
      </div>
    </div>
  )
}
