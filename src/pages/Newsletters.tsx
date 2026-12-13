import { useState } from 'react'
import { Button, Card, Empty, ErrorText, Field, Icon, Input, Loading, Page, useLoad } from '../components/ui'
import { api } from '../lib/api'
import { useMe } from '../lib/auth'
import { formatDate } from '../lib/format'
import { autoThumb, base64ToBlob, imageThumb } from '../lib/thumbs'
import type { LinkPreview, Newsletter, NewsletterInput } from '../lib/types'

export function issueLabel(issue: string) {
  const m = issue.match(/^(\d{4})-(\d{2})$/)
  return m ? `${m[1]}년 ${Number(m[2])}월호` : issue
}

export function fileSize(n: number) {
  return n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)}MB` : `${Math.max(1, Math.round(n / 1024))}KB`
}

/** 서명된 주소를 받아 새 창에서 엽니다 (아이폰은 클릭 직후에 창을 열어야 해서 창을 먼저 엽니다) */
export async function openNewsletter(n: Newsletter) {
  if (n.link_url) {
    window.open(n.link_url, '_blank', 'noopener')
    return
  }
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

export function hostOf(url: string) {
  try { return new URL(url).hostname.replace(/^www\./, '') } catch { return '링크' }
}

/** 'PDF · 3.2MB' / '이미지 · 800KB' / '링크 · blog.naver.com' */
export function newsletterKind(n: Newsletter) {
  if (n.link_url) return `링크 · ${hostOf(n.link_url)}`
  return `${n.mime.includes('pdf') ? 'PDF' : '이미지'} · ${fileSize(n.size)}`
}

/** 썸네일 (없거나 깨지면 책 아이콘) */
export function NewsletterThumb({ n, className = '', dark = false }: { n: Newsletter; className?: string; dark?: boolean }) {
  const [broken, setBroken] = useState(false)
  if (n.thumb_url && !broken)
    return <img src={n.thumb_url} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBroken(true)} className={`object-cover object-top ${className}`} />
  return (
    <span className={`flex items-center justify-center ${dark ? 'bg-white/10 text-gold-400' : 'bg-navy-50 text-navy-600'} ${className}`}>
      <Icon name={n.link_url ? 'globe' : 'book'} size={30} />
    </span>
  )
}

export default function Newsletters() {
  const me = useMe()
  const { data, error, reload } = useLoad(() => api.listNewsletters(), [], 'newsletters')
  const canManage = me.role === 'admin' || me.role === 'operator'
  const [editing, setEditing] = useState<Newsletter | null>(null)

  async function remove(n: Newsletter) {
    if (!confirm(`‘${n.title}’ 소식지를 삭제할까요? 삭제하면 되돌릴 수 없어요.`)) return
    try {
      await api.deleteNewsletter(n)
      reload()
    } catch (e) {
      alert((e as Error).message)
    }
  }

  const label = (n: Newsletter) => (n.issue ? issueLabel(n.issue) : formatDate(n.created_at))
  const del = (n: Newsletter, dark: boolean) =>
    canManage && (
      <div className="absolute right-2 top-2 flex gap-1">
        <button
          onClick={() => { setEditing(n); window.scrollTo({ top: 0, behavior: 'smooth' }) }}
          className={`rounded-lg px-2 py-1 text-xs font-semibold shadow-sm ${dark ? 'bg-white/20 text-white' : 'bg-white/90 text-navy-700'}`}
        >
          수정
        </button>
        <button
          onClick={() => remove(n)}
          className={`rounded-lg px-2 py-1 text-xs font-semibold shadow-sm ${dark ? 'bg-white/20 text-white' : 'bg-white/90 text-red-600'}`}
        >
          삭제
        </button>
      </div>
    )

  return (
    <Page title="OCS 월 소식지" back>
      {canManage && (editing ? <NewsletterForm key={editing.id} edit={editing} onDone={reload} onClose={() => setEditing(null)} /> : <UploadNewsletter onDone={reload} />)}
      <ErrorText>{error}</ErrorText>
      {!data && !error && <Loading />}
      {data && data.length === 0 && <Empty>아직 올라온 소식지가 없습니다.</Empty>}
      {data && data.length > 0 && (
        <div className="grid grid-cols-2 gap-3">
          {data.map((n, i) =>
            i === 0 ? (
              <div key={n.id} className="relative col-span-2">
                <button onClick={() => openNewsletter(n)} className="flex w-full gap-4 rounded-2xl bg-navy-900 p-4 text-left text-white shadow-sm">
                  <NewsletterThumb n={n} dark className="h-40 w-30 shrink-0 rounded-xl bg-white" />
                  <span className="flex min-w-0 flex-col items-start gap-1.5 py-1">
                    <span className="rounded-full bg-gold-400 px-2 py-0.5 text-xs font-bold text-navy-900">최신호</span>
                    <span className="text-xl font-bold">{label(n)}</span>
                    <span className="line-clamp-3 text-sm text-navy-100">{n.title}</span>
                    <span className="mt-auto text-xs text-navy-100">{newsletterKind(n)}</span>
                  </span>
                </button>
                {del(n, true)}
              </div>
            ) : (
              <div key={n.id} className="relative">
                <button onClick={() => openNewsletter(n)} className="flex h-full w-full flex-col overflow-hidden rounded-2xl bg-white text-left shadow-sm ring-1 ring-slate-200/70">
                  <NewsletterThumb n={n} className="aspect-[3/4] w-full" />
                  <span className="flex flex-col gap-0.5 p-3">
                    <span className="font-bold">{label(n)}</span>
                    <span className="line-clamp-2 text-sm text-slate-600">{n.title}</span>
                    <span className="truncate text-xs text-slate-400">{newsletterKind(n)}</span>
                  </span>
                </button>
                {del(n, false)}
              </div>
            ),
          )}
        </div>
      )}
    </Page>
  )
}

export function UploadNewsletter({ onDone }: { onDone: () => void }) {
  const [open, setOpen] = useState(false)
  if (!open)
    return (
      <Button variant="gold" className="w-full" onClick={() => setOpen(true)}>
        <Icon name="plus" size={16} /> 소식지 올리기 (관리자·운영자)
      </Button>
    )
  return <NewsletterForm onDone={onDone} onClose={() => setOpen(false)} />
}

/** 소식지 올리기·수정 폼 (edit 를 주면 수정) */
export function NewsletterForm({ edit, onDone, onClose }: { edit?: Newsletter; onDone: () => void; onClose: () => void }) {
  const now = new Date()
  const [mode, setMode] = useState<'file' | 'link'>(edit?.link_url ? 'link' : 'file')
  const [issue, setIssue] = useState(edit?.issue || `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`)
  const [title, setTitle] = useState(edit?.title ?? '')
  const [file, setFile] = useState<File | null>(null)
  const [link, setLink] = useState(edit?.link_url ?? '')
  const [preview, setPreview] = useState<(LinkPreview & { url: string }) | null>(null)
  const [previewing, setPreviewing] = useState(false)
  const [cover, setCover] = useState<File | null>(null)
  const [error, setError] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  const cleanLink = () => {
    const v = link.trim()
    return v && !/^https?:\/\//i.test(v) ? `https://${v}` : v
  }

  async function loadPreview(): Promise<(LinkPreview & { url: string }) | null> {
    const url = cleanLink()
    if (!url) return null
    if (preview?.url === url) return preview
    setPreviewing(true)
    try {
      const p = { ...(await api.linkPreview(url)), url }
      setPreview(p)
      if (!title.trim() && p.title) setTitle(p.title)
      return p
    } catch (e) {
      setError((e as Error).message)
      return null
    } finally {
      setPreviewing(false)
    }
  }

  async function upload() {
    setError('')
    setMsg('')
    const fallbackTitle = `OCS 소식지 ${issueLabel(issue)}`
    setBusy(true)
    try {
      let input: NewsletterInput
      if (mode === 'file') {
        if (!file && !(edit && !edit.link_url)) return setError('파일을 선택해 주세요.')
        if (file && file.size > 50 * 1024 * 1024)
          return setError(`파일이 ${fileSize(file.size)}라서 올릴 수 없어요 (50MB 이하만 가능). 인터넷에서 ‘ilovepdf PDF 압축’을 검색해 파일을 줄인 뒤 다시 올리거나, ‘링크로 등록’을 이용해 주세요.`)
        const thumb = cover ? await imageThumb(cover) : file ? await autoThumb(file) : null
        input = { title: title.trim() || fallbackTitle, issue, file, cover: thumb }
        // 파일을 바꿨는데 썸네일을 못 만들었으면 예전 썸네일은 지움
        if (edit && file && !thumb) input.coverUrl = ''
      } else {
        const url = cleanLink()
        try {
          new URL(url)
        } catch {
          return setError('링크 주소를 넣어 주세요. (예: https://...)')
        }
        const linkChanged = !edit || url !== edit.link_url
        const p = linkChanged ? await loadPreview() : null
        let thumb: Blob | null = cover ? await imageThumb(cover) : null
        if (!thumb && p?.imageData) thumb = await imageThumb(base64ToBlob(p.imageData, p.imageType || 'image/jpeg'))
        input = { title: title.trim() || p?.title || fallbackTitle, issue, link: url, cover: thumb }
        if (!thumb && linkChanged) input.coverUrl = p?.image ?? ''
      }
      if (edit) {
        await api.updateNewsletter(edit, input)
        onDone()
        onClose()
        return
      }
      await api.addNewsletter(input)
      setFile(null)
      setCover(null)
      setLink('')
      setPreview(null)
      setTitle('')
      setMsg('소식지를 올렸습니다.')
      onDone()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const fileInput = 'block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-navy-50 file:px-3 file:py-2 file:font-semibold file:text-navy-900'
  const previewImg = preview?.imageData ? `data:${preview.imageType || 'image/jpeg'};base64,${preview.imageData}` : preview?.image

  return (
    <Card className="space-y-3 ring-2 ring-gold-400">
      <h2 className="font-bold">{edit ? '소식지 수정' : '소식지 올리기'}</h2>
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
        {(['file', 'link'] as const).map((m) => (
          <button
            key={m}
            onClick={() => { setMode(m); setError('') }}
            className={`rounded-lg py-2 text-sm font-semibold ${mode === m ? 'bg-white text-navy-900 shadow-sm' : 'text-slate-500'}`}
          >
            {m === 'file' ? '파일 올리기' : '링크(URL)로 등록'}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Field label="호수(월)"><Input type="month" value={issue} onChange={(e) => setIssue(e.target.value)} /></Field>
        <Field label="제목 (선택)"><Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="1월 소식지" /></Field>
      </div>
      {mode === 'file' ? (
        <>
          {edit && !edit.link_url && <p className="text-xs text-slate-500">지금 파일: {edit.file_name || '파일'} ({fileSize(edit.size)}) · 바꿀 때만 새 파일을 고르세요.</p>}
          <Field label={edit && !edit.link_url ? '새 파일 (선택)' : '파일 (PDF 또는 사진, 50MB 이하)'}>
            <input type="file" accept="application/pdf,image/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className={fileInput} />
          </Field>
          <p className="text-xs text-slate-500">50MB가 넘으면 ‘ilovepdf PDF 압축’ 같은 무료 사이트에서 줄이거나, 파일을 다른 곳에 올린 뒤 ‘링크로 등록’해 주세요.</p>
        </>
      ) : (
        <>
          <Field label="소식지 링크">
            <div className="flex gap-2">
              <Input
                type="url"
                inputMode="url"
                value={link}
                onChange={(e) => { setLink(e.target.value); setPreview(null) }}
                onBlur={() => { void loadPreview() }}
                placeholder="https://..."
              />
              <Button variant="secondary" className="shrink-0" onClick={() => { setError(''); void loadPreview() }} disabled={previewing || !link.trim()}>
                {previewing ? '확인 중…' : '미리보기'}
              </Button>
            </div>
          </Field>
          {preview && (
            <div className="flex gap-3 rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200">
              {previewImg ? (
                <img src={previewImg} alt="" referrerPolicy="no-referrer" className="h-20 w-16 shrink-0 rounded-lg bg-white object-cover object-top" />
              ) : (
                <span className="flex h-20 w-16 shrink-0 items-center justify-center rounded-lg bg-navy-50 text-navy-600"><Icon name="globe" size={24} /></span>
              )}
              <div className="min-w-0 text-sm">
                <p className="line-clamp-2 font-semibold">{preview.title || '(제목 없음)'}</p>
                <p className="truncate text-xs text-slate-500">{hostOf(preview.url)}</p>
                {!previewImg && <p className="mt-1 text-xs text-amber-700">대표 이미지가 없어요. 아래에 표지 이미지를 넣어 주시면 썸네일로 써요.</p>}
              </div>
            </div>
          )}
        </>
      )}
      <Field label="표지 이미지 (선택)">
        <input type="file" accept="image/*" onChange={(e) => setCover(e.target.files?.[0] ?? null)} className={fileInput} />
      </Field>
      <p className="-mt-1 text-xs text-slate-500">
        {edit ? '비워 두면 지금 썸네일을 그대로 써요. 파일이나 링크를 바꾸면 새로 만들어요.' : '비워 두면 썸네일을 자동으로 만들어요.'} {mode === 'file' ? '(PDF는 첫 페이지, 사진은 그 사진)' : '(링크의 대표 이미지)'}
      </p>
      <ErrorText>{error}</ErrorText>
      {msg && <p className="text-sm font-semibold text-emerald-700">{msg}</p>}
      <div className="grid grid-cols-2 gap-2">
        <Button variant="ghost" onClick={onClose}>{edit ? '취소' : '닫기'}</Button>
        <Button onClick={upload} disabled={busy}>{busy ? '저장 중…' : edit ? '저장' : '올리기'}</Button>
      </div>
    </Card>
  )
}
