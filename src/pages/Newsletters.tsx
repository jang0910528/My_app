import { useState } from 'react'
import { Button, Card, Empty, ErrorText, Field, Icon, Input, Loading, Page, useLoad } from '../components/ui'
import { api } from '../lib/api'
import { useMe } from '../lib/auth'
import { formatDate } from '../lib/format'
import type { Newsletter } from '../lib/types'

export function issueLabel(issue: string) {
  const m = issue.match(/^(\d{4})-(\d{2})$/)
  return m ? `${m[1]}년 ${Number(m[2])}월호` : issue
}

export function fileSize(n: number) {
  return n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)}MB` : `${Math.max(1, Math.round(n / 1024))}KB`
}

/** 서명된 주소를 받아 새 창에서 엽니다 (아이폰은 클릭 직후에 창을 열어야 해서 창을 먼저 엽니다) */
export async function openNewsletter(n: Newsletter) {
  const w = window.open('', '_blank')
  try {
    const url = await api.newsletterUrl(n)
    if (w) w.location.href = url
    else window.location.href = url
  } catch (e) {
    w?.close()
    alert((e as Error).message)
  }
}

export default function Newsletters() {
  const me = useMe()
  const { data, error, reload } = useLoad(() => api.listNewsletters())
  const canManage = me.role === 'admin' || me.role === 'operator'

  async function remove(n: Newsletter) {
    if (!confirm(`‘${n.title}’ 소식지를 삭제할까요? 삭제하면 되돌릴 수 없어요.`)) return
    try {
      await api.deleteNewsletter(n)
      reload()
    } catch (e) {
      alert((e as Error).message)
    }
  }

  return (
    <Page title="OCS 월 소식지" back>
      {canManage && <UploadNewsletter onDone={reload} />}
      <ErrorText>{error}</ErrorText>
      {!data && !error && <Loading />}
      {data && data.length === 0 && <Empty>아직 올라온 소식지가 없습니다.</Empty>}
      {data && data.length > 0 && (
        <div className="grid grid-cols-2 gap-3">
          {data.map((n, i) => (
            <div key={n.id} className={`relative ${i === 0 ? 'col-span-2' : ''}`}>
            <button
              onClick={() => openNewsletter(n)}
              className={`flex h-full w-full flex-col items-start gap-2 rounded-2xl p-4 text-left shadow-sm ring-1 ${i === 0 ? 'bg-navy-900 text-white ring-navy-900' : 'bg-white ring-slate-200/70'}`}
            >
              <span className={i === 0 ? 'text-gold-400' : 'text-navy-600'}><Icon name="book" size={i === 0 ? 30 : 24} /></span>
              {i === 0 && <span className="rounded-full bg-gold-400 px-2 py-0.5 text-xs font-bold text-navy-900">최신호</span>}
              <span className={`font-bold ${i === 0 ? 'text-xl' : ''}`}>{n.issue ? issueLabel(n.issue) : formatDate(n.created_at)}</span>
              <span className={`text-sm ${i === 0 ? 'text-navy-100' : 'text-slate-600'}`}>{n.title}</span>
              <span className={`text-xs ${i === 0 ? 'text-navy-100' : 'text-slate-400'}`}>{n.mime.includes('pdf') ? 'PDF' : '이미지'} · {fileSize(n.size)}</span>
            </button>
            {canManage && (
              <button
                onClick={() => remove(n)}
                className={`absolute right-2 top-2 rounded-lg px-2 py-1 text-xs font-semibold ${i === 0 ? 'bg-white/15 text-white' : 'bg-red-50 text-red-600'}`}
              >
                삭제
              </button>
            )}
            </div>
          ))}
        </div>
      )}
    </Page>
  )
}

export function UploadNewsletter({ onDone }: { onDone: () => void }) {
  const now = new Date()
  const [issue, setIssue] = useState(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`)
  const [title, setTitle] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [error, setError] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [open, setOpen] = useState(false)

  async function upload() {
    setError('')
    setMsg('')
    if (!file) return setError('파일을 선택해 주세요.')
    if (file.size > 50 * 1024 * 1024)
      return setError(`파일이 ${fileSize(file.size)}라서 올릴 수 없어요 (50MB 이하만 가능). 인터넷에서 ‘ilovepdf PDF 압축’을 검색해 파일을 줄인 뒤 다시 올려 주세요.`)
    setBusy(true)
    try {
      await api.uploadNewsletter(file, title.trim() || `OCS 소식지 ${issueLabel(issue)}`, issue)
      setFile(null)
      setTitle('')
      setMsg('소식지를 올렸습니다.')
      onDone()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  if (!open)
    return (
      <Button variant="gold" className="w-full" onClick={() => setOpen(true)}>
        <Icon name="plus" size={16} /> 소식지 올리기 (관리자·운영자)
      </Button>
    )

  return (
    <Card className="space-y-3 ring-2 ring-gold-400">
      <h2 className="font-bold">소식지 올리기</h2>
      <div className="grid grid-cols-2 gap-2">
        <Field label="호수(월)"><Input type="month" value={issue} onChange={(e) => setIssue(e.target.value)} /></Field>
        <Field label="제목 (선택)"><Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="1월 소식지" /></Field>
      </div>
      <Field label="파일 (PDF 또는 사진, 50MB 이하)">
        <input type="file" accept="application/pdf,image/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-navy-50 file:px-3 file:py-2 file:font-semibold file:text-navy-900" />
      </Field>
      <p className="text-xs text-slate-500">50MB가 넘으면 ‘ilovepdf PDF 압축’ 같은 무료 사이트에서 줄여서 올려 주세요. 작을수록 회원들이 빨리 열 수 있어요.</p>
      <ErrorText>{error}</ErrorText>
      {msg && <p className="text-sm font-semibold text-emerald-700">{msg}</p>}
      <div className="grid grid-cols-2 gap-2">
        <Button variant="ghost" onClick={() => setOpen(false)}>닫기</Button>
        <Button onClick={upload} disabled={busy}>{busy ? '올리는 중…' : '올리기'}</Button>
      </div>
    </Card>
  )
}
