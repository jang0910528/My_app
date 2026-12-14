import { useState } from 'react'
import { Badge, Button, Card, Empty, ErrorText, Field, Input, Tabs, Textarea, Toggle, useLoad } from '../components/ui'
import { api } from '../lib/api'
import { formatDate } from '../lib/format'
import { useViewStats, viewText } from '../lib/views'
import type { Post, PostCategory } from '../lib/types'

export default function PostsAdmin() {
  const [tab, setTab] = useState<PostCategory>('notice')
  const { data, reload } = useLoad(() => api.listPosts(tab), [tab])
  const { isAdmin, stats } = useViewStats('post')
  const [open, setOpen] = useState<string | null>(null)
  const [confirming, setConfirming] = useState<string | null>(null)

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
      <div className="space-y-3">
        <Tabs<PostCategory> value={tab} onChange={setTab} items={[{ value: 'notice', label: '공지사항' }, { value: 'family', label: '경조사' }, { value: 'alumni', label: '동문동정' }, { value: 'job', label: '구인·구직' }]} />
        {data && data.length === 0 && <Empty>글이 없습니다.</Empty>}
        {data && data.length > 0 && (
          <Card className="divide-y divide-slate-100 p-0">
            {data.map((p: Post) => (
              <div key={p.id} className="px-4 py-3">
                <button onClick={() => setOpen(open === p.id ? null : p.id)} className="block w-full text-left">
                  <p className="flex items-center gap-1.5 font-semibold">
                    {p.pinned && <Badge tone="gold">필독</Badge>}
                    <span className="truncate">{p.title}</span>
                  </p>
                  <p className="text-xs text-slate-500">
                    {p.author_name} · {formatDate(p.created_at)}
                    {isAdmin && <span className="text-slate-400"> · {viewText(stats[p.id], '조회')}</span>}
                  </p>
                </button>
                {open === p.id && <p className="mt-2 rounded-xl bg-slate-50 p-3 text-sm whitespace-pre-line">{p.body || '(내용 없음)'}</p>}
                <div className="mt-2 flex gap-3 text-xs font-semibold">
                  {confirming === p.id ? (
                    <>
                      <span className="text-slate-600">정말 삭제할까요?</span>
                      <button className="text-red-600" onClick={async () => { await api.deletePost(p.id); setConfirming(null); reload() }}>삭제</button>
                      <button className="text-slate-500" onClick={() => setConfirming(null)}>취소</button>
                    </>
                  ) : (
                    <button className="text-red-600" onClick={() => setConfirming(p.id)}>삭제</button>
                  )}
                </div>
              </div>
            ))}
          </Card>
        )}
      </div>
      <NewPost category={tab} onDone={reload} />
    </div>
  )
}

function NewPost({ category, onDone }: { category: PostCategory; onDone: () => void }) {
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [pinned, setPinned] = useState(false)
  const [error, setError] = useState('')
  const [msg, setMsg] = useState('')

  async function submit() {
    setError('')
    setMsg('')
    if (!title.trim()) return setError('제목을 입력해 주세요.')
    try {
      await api.createPost({ category, title: title.trim(), body: body.trim(), pinned: category === 'notice' && pinned })
      setTitle('')
      setBody('')
      setPinned(false)
      setMsg('등록했습니다.')
      onDone()
    } catch (e) {
      setError((e as Error).message)
    }
  }

  return (
    <Card className="h-fit space-y-3">
      <h2 className="font-bold">새 {category === 'notice' ? '공지' : '경조사'} 작성</h2>
      <Field label="제목"><Input value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
      <Field label="내용"><Textarea value={body} onChange={(e) => setBody(e.target.value)} rows={8} /></Field>
      {category === 'notice' && <Toggle checked={pinned} onChange={setPinned} label="필독 공지로 상단 고정" />}
      <ErrorText>{error}</ErrorText>
      {msg && <p className="text-sm font-semibold text-emerald-700">{msg}</p>}
      <Button onClick={submit} className="w-full">등록</Button>
    </Card>
  )
}
