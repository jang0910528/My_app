import { useNavigate, useParams } from 'react-router-dom'
import { Badge, Button, Card, Empty, Loading, Page, useLoad } from '../components/ui'
import { api } from '../lib/api'
import { useMe } from '../lib/auth'
import { formatDate } from '../lib/format'
import { AdminViewCount, useRecordView } from '../lib/views'

export default function PostDetail() {
  const { id = '' } = useParams()
  const me = useMe()
  const nav = useNavigate()
  const { data, error } = useLoad(async () => ({ p: await api.getPost(id) }), [id])
  useRecordView('post', id, !!data?.p && data.p.author_id !== me.id)

  if (error) return <Page title="게시글" back><Empty>{error}</Empty></Page>
  if (!data) return <Page title="게시글" back><Loading /></Page>
  const p = data.p
  if (!p) return <Page title="게시글" back><Empty>글을 찾을 수 없습니다.</Empty></Page>

  const canDelete = p.author_id === me.id || me.role === 'admin'
  return (
    <Page title={p.category === 'notice' ? '공지사항' : '경조사'} back>
      <Card className="space-y-3">
        <div>
          {p.pinned && <Badge tone="gold">필독</Badge>}
          <h2 className="mt-1 text-xl font-bold">{p.title}</h2>
          <p className="mt-1 text-xs text-slate-500">{p.author_name} · {formatDate(p.created_at)}</p>
        </div>
        <hr className="border-slate-100" />
        <p className="text-[15px] leading-relaxed whitespace-pre-line">{p.body}</p>
      </Card>
      <AdminViewCount kind="post" id={p.id} />
      {canDelete && (
        <Button
          variant="danger"
          className="w-full"
          onClick={async () => {
            if (!confirm('이 글을 삭제할까요?')) return
            await api.deletePost(p.id)
            nav(-1)
          }}
        >
          삭제
        </Button>
      )}
    </Page>
  )
}
