import { Link, useSearchParams } from 'react-router-dom'
import { useScrollRestore } from '../lib/scroll'
import { Badge, Card, Empty, ErrorText, Icon, Loading, Page, Tabs, useLoad } from '../components/ui'
import { api } from '../lib/api'
import { useViewStats, viewText } from '../lib/views'
import { useMe } from '../lib/auth'
import { formatDate } from '../lib/format'
import type { PostCategory } from '../lib/types'

export default function Board() {
  const me = useMe()
  const [params, setParams] = useSearchParams()
  const tab = (params.get('tab') as PostCategory) || 'notice'
  const { data, error } = useLoad(() => api.listPosts(tab), [tab], `board-${tab}`)
  useScrollRestore(`board-${tab}`, !!data)
  const canWrite = tab === 'family' || me.role === 'admin'
  const { isAdmin, stats } = useViewStats('post')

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
        onChange={(v) => setParams({ tab: v }, { replace: true })}
        items={[
          { value: 'notice', label: '공지사항' },
          { value: 'family', label: '경조사' },
        ]}
      />
      {tab === 'family' && <FamilySupportBanner />}
      <ErrorText>{error}</ErrorText>
      {!data && !error && <Loading />}
      {data && data.length === 0 && <Empty>아직 글이 없습니다.</Empty>}
      {data && data.length > 0 && (
        <Card className="divide-y divide-slate-100 p-0">
          {data.map((p) => (
            <Link key={p.id} to={`/board/${p.id}`} className="block px-4 py-3.5">
              <p className="flex items-center gap-1.5 font-medium">
                {p.pinned && <Badge tone="gold">필독</Badge>}
                <span className="truncate">{p.title}</span>
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {p.author_name} · {formatDate(p.created_at)}
                {isAdmin && <span className="text-slate-400"> · {viewText(stats[p.id], '조회')}</span>}
              </p>
            </Link>
          ))}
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
