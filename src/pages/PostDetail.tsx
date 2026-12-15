import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Avatar, Badge, Button, Card, dropLoadCache, Empty, Loading, Page, Textarea, useLoad } from '../components/ui'
import ImageViewer from '../components/ImageViewer'
import { api } from '../lib/api'
import { useMe } from '../lib/auth'
import { formatDate } from '../lib/format'
import { ago } from './News'
import { CATEGORY_LABEL, deadlineLabel, isClosed } from '../lib/posts'
import { AdminViewCount, useRecordView } from '../lib/views'
import type { Post, PostComment } from '../lib/types'

export default function PostDetail() {
  const { id = '' } = useParams()
  const me = useMe()
  const nav = useNavigate()
  const { data, error } = useLoad(async () => ({ p: await api.getPost(id) }), [id])
  // 작성자 사진은 글을 먼저 보여 준 뒤 따로 불러옴
  const authorId = data?.p?.author_id
  const { data: author } = useLoad(async () => (authorId ? api.getMember(authorId).catch(() => null) : null), [authorId])
  useRecordView('post', id, !!data?.p && data.p.author_id !== me.id)
  const [viewer, setViewer] = useState<number | null>(null)

  if (error) return <Page title="게시글" back><Empty>{error}</Empty></Page>
  if (!data) return <Page title="게시글" back><Loading /></Page>
  const p = data.p
  if (!p) return <Page title="게시글" back><Empty>글을 찾을 수 없습니다.</Empty></Page>

  const mine = !!p.author_id && p.author_id === me.id
  const isAdmin = me.role === 'admin'
  const canEdit = isAdmin || (mine && (p.category !== 'notice' || me.role === 'operator'))
  const canDelete = mine || isAdmin
  const social = p.category === 'alumni' || p.category === 'job'
  const images = p.images ?? []
  const dl = deadlineLabel(p)

  async function remove() {
    if (!confirm('이 글을 삭제할까요?')) return
    await api.deletePost(p!.id)
    dropLoadCache(`board-${p!.category}`)
    dropLoadCache('home')
    nav(-1)
  }

  return (
    <Page title={CATEGORY_LABEL[p.category]} back>
      <Card className="space-y-3">
        <div>
          <div className="flex flex-wrap items-center gap-1.5">
            {p.pinned && <Badge tone="gold">필독</Badge>}
            {p.category === 'job' && p.sub && <Badge tone={p.sub === '구인' ? 'navy' : 'green'}>{p.sub}</Badge>}
            {p.category === 'job' && dl && <Badge tone={isClosed(p) ? 'gray' : 'red'}>{dl}</Badge>}
            {p.category === 'alumni' && p.sub && <Badge tone="gold">{p.sub}</Badge>}
          </div>
          <h2 className="mt-1 text-xl font-bold break-keep">{p.title}</h2>
          {p.author_id ? (
            <Link to={`/members/${p.author_id}`} className="mt-2 flex items-center gap-2">
              <Avatar name={p.author_name} src={author?.avatar} size={32} />
              <span className="text-sm">
                <b className="font-semibold text-navy-700">{p.author_cohort ? `${p.author_cohort}기 ` : ''}{p.author_name}</b>
                <span className="text-xs text-slate-500"> · {formatDate(p.created_at)}{p.updated_at ? ' (수정됨)' : ''}</span>
              </span>
            </Link>
          ) : (
            <p className="mt-1 text-xs text-slate-500">{p.author_name} · {formatDate(p.created_at)}</p>
          )}
        </div>

        {p.category === 'job' && <JobInfo p={p} />}

        {(p.body || p.category !== 'job') && (
          <>
            <hr className="border-slate-100" />
            <p className="text-[15px] leading-relaxed whitespace-pre-line">{p.body}</p>
          </>
        )}

        {images.length > 0 && (
          <div className="-mx-4 flex snap-x snap-mandatory gap-2 overflow-x-auto px-4 [scrollbar-width:none]">
            {images.map((src, i) => (
              <button key={src} onClick={() => setViewer(i)} className="shrink-0 snap-start scroll-ml-4">
                <img src={src} alt="" className={`${images.length === 1 ? 'max-h-80 w-[calc(100vw-4rem)] max-w-xl' : 'h-56 w-56'} rounded-xl bg-slate-100 object-cover`} />
              </button>
            ))}
          </div>
        )}

        {p.category === 'alumni' && <Cheers postId={p.id} />}
      </Card>

      {social && <Comments post={p} />}

      <AdminViewCount kind="post" id={p.id} />

      <div className="flex gap-2">
        {canEdit && <Link to={`/board/${p.id}/edit`} className="flex-1 rounded-xl bg-white py-3 text-center font-semibold text-navy-700 ring-1 ring-slate-200">수정</Link>}
        {canDelete && <Button variant="danger" className="flex-1" onClick={remove}>삭제</Button>}
      </div>
      {!mine && p.category !== 'notice' && <ReportLink kind="post" targetId={p.id} postId={p.id} label="이 글 신고하기" />}
      {viewer !== null && <ImageViewer images={images} start={viewer} onClose={() => setViewer(null)} />}
    </Page>
  )
}

function JobInfo({ p }: { p: Post }) {
  const m = p.meta ?? {}
  const hiring = p.sub === '구인'
  const rows: [string, string | undefined][] = hiring
    ? [['회사명', m.company], ['모집 분야', m.field], ['근무 지역', m.region], ['자격 조건', m.qualification], ['모집 마감', p.deadline ? `${p.deadline.replace(/-/g, '.')}${isClosed(p) ? ' (마감)' : ''}` : ''], ['지원 방법', m.show_contact ? m.apply : '']]
    : [['이름·기수', `${p.author_cohort ?? ''}기 ${p.author_name}`], ['희망 직종', m.desired_job], ['희망 지역', m.region], ['주요 경력', m.career], ['연락 방법', m.show_contact ? m.apply : '']]
  return (
    <div className="divide-y divide-slate-100 rounded-xl bg-slate-50 px-3">
      {rows.map(([k, v]) => (
        <div key={k} className="flex gap-3 py-2.5 text-sm">
          <span className="w-20 shrink-0 text-slate-500">{k}</span>
          {(k === '지원 방법' || k === '연락 방법') && !m.show_contact ? (
            <span className="text-slate-400 break-keep">비공개 · 작성자 프로필이나 댓글로 문의해 주세요</span>
          ) : (
            <span className="min-w-0 break-words whitespace-pre-line text-slate-900">{v || '-'}</span>
          )}
        </div>
      ))}
    </div>
  )
}

function Cheers({ postId }: { postId: string }) {
  const me = useMe()
  const { data, setData } = useLoad(() => api.listCheers(postId), [postId])
  const list = data ?? []
  const on = list.includes(me.id)
  const [busy, setBusy] = useState(false)
  async function toggle() {
    setBusy(true)
    setData(on ? list.filter((x) => x !== me.id) : [...list, me.id])
    try {
      await api.setCheer(postId, !on)
    } catch {
      setData(list)
    } finally {
      setBusy(false)
    }
  }
  return (
    <button
      onClick={toggle}
      disabled={busy || !data}
      className={`flex w-full items-center justify-center gap-2 rounded-xl py-3 font-bold transition ${on ? 'bg-gold-400 text-navy-900' : 'bg-amber-50 text-amber-800 ring-1 ring-amber-200'}`}
    >
      <span className="text-lg">🎉</span>
      {on ? '축하했어요' : '축하하기'}
      <span className="rounded-full bg-white/70 px-2 text-sm">{data ? list.length : '–'}</span>
    </button>
  )
}

function Comments({ post }: { post: Post }) {
  const me = useMe()
  const { data, reload } = useLoad(() => api.listComments(post.id), [post.id])
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  async function add() {
    if (!text.trim()) return
    setBusy(true)
    setErr('')
    try {
      await api.addComment(post.id, text.trim())
      setText('')
      reload()
    } catch (e) {
      setErr((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  async function del(c: PostComment) {
    if (!confirm('댓글을 삭제할까요?')) return
    await api.deleteComment(c.id)
    reload()
  }
  return (
    <Card className="space-y-3">
      <h3 className="font-bold">댓글 {data ? data.length : ''}</h3>
      {data && data.length === 0 && <p className="text-sm text-slate-500">{post.category === 'alumni' ? '첫 축하 댓글을 남겨 주세요.' : '궁금한 점을 댓글로 남겨 보세요.'}</p>}
      <div className="divide-y divide-slate-100">
        {(data ?? []).map((c) => (
          <div key={c.id} className="py-2.5">
            <p className="flex items-center gap-2 text-xs text-slate-500">
              {c.author_id ? <Link to={`/members/${c.author_id}`} className="font-semibold text-navy-700">{c.author_cohort ? `${c.author_cohort}기 ` : ''}{c.author_name}</Link> : <b>{c.author_name || '탈퇴 회원'}</b>}
              <span>{ago(c.created_at)}</span>
              <span className="flex-1" />
              {(c.author_id === me.id || me.role === 'admin') && <button onClick={() => del(c)} className="text-slate-400">삭제</button>}
              {c.author_id !== me.id && <ReportLink kind="comment" targetId={c.id} postId={post.id} label="신고" small />}
            </p>
            <p className="mt-0.5 text-[15px] whitespace-pre-line">{c.body}</p>
          </div>
        ))}
      </div>
      <div className="flex items-end gap-2">
        <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={2} maxLength={1000} className="min-h-12 flex-1 py-2.5" placeholder={post.category === 'alumni' ? '축하 메시지를 남겨 주세요' : '댓글 쓰기'} />
        <Button onClick={add} disabled={busy || !text.trim()} className="px-4 py-2.5">등록</Button>
      </div>
      {err && <p className="text-sm text-red-600">{err}</p>}
    </Card>
  )
}

function ReportLink({ kind, targetId, postId, label, small }: { kind: 'post' | 'comment'; targetId: string; postId: string; label: string; small?: boolean }) {
  const [done, setDone] = useState(false)
  async function report() {
    const reason = prompt('신고 사유를 적어 주세요 (관리자에게만 전달돼요)', '')
    if (reason === null) return
    try {
      await api.report(kind, targetId, postId, reason.trim())
      setDone(true)
      alert('신고가 접수됐어요. 관리자가 확인할게요.')
    } catch (e) {
      alert((e as Error).message)
    }
  }
  if (small) return <button onClick={report} disabled={done} className="text-slate-400">{done ? '신고됨' : label}</button>
  return (
    <button onClick={report} disabled={done} className="mx-auto block text-xs text-slate-400 underline">
      {done ? '신고가 접수됐어요' : label}
    </button>
  )
}
