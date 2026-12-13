import { Link, useSearchParams } from 'react-router-dom'
import { Badge, Card, Empty, ErrorText, Icon, Loading, Page, Tabs, useLoad } from '../components/ui'
import { api } from '../lib/api'
import { useMe } from '../lib/auth'
import { formatDate } from '../lib/format'
import type { PostCategory } from '../lib/types'

export default function Board() {
  const me = useMe()
  const [params, setParams] = useSearchParams()
  const tab = (params.get('tab') as PostCategory) || 'notice'
  const { data, error } = useLoad(() => api.listPosts(tab), [tab])
  const canWrite = tab === 'family' || me.role === 'admin'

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
      {tab === 'family' && <p className="px-1 text-xs text-slate-500">결혼·부고·출산 등 동문 경조사를 누구나 올릴 수 있어요.</p>}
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
              <p className="mt-1 text-xs text-slate-500">{p.author_name} · {formatDate(p.created_at)}</p>
            </Link>
          ))}
        </Card>
      )}
    </Page>
  )
}
