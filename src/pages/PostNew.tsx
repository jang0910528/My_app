import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Button, ErrorText, Field, Input, Page, Tabs, Textarea, Toggle } from '../components/ui'
import { api } from '../lib/api'
import { useMe } from '../lib/auth'
import type { PostCategory } from '../lib/types'

const familyTemplates = ['[결혼]', '[부고]', '[출산]', '[승진]', '[개업]']

export default function PostNew() {
  const me = useMe()
  const nav = useNavigate()
  const [params] = useSearchParams()
  const isAdmin = me.role === 'admin'
  const [category, setCategory] = useState<PostCategory>(
    isAdmin && params.get('category') !== 'family' ? 'notice' : 'family',
  )
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [pinned, setPinned] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit() {
    if (!title.trim()) return setError('제목을 입력해 주세요.')
    setBusy(true)
    try {
      await api.createPost({ category, title: title.trim(), body: body.trim(), pinned: category === 'notice' && pinned })
      nav(`/board?tab=${category}`, { replace: true })
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }

  return (
    <Page title="글쓰기" back>
      {isAdmin && (
        <Tabs<PostCategory>
          value={category}
          onChange={setCategory}
          items={[
            { value: 'notice', label: '공지사항' },
            { value: 'family', label: '경조사' },
          ]}
        />
      )}
      {category === 'family' && (
        <div className="flex flex-wrap gap-2">
          {familyTemplates.map((t) => (
            <button key={t} onClick={() => setTitle(`${t} ${title.replace(/^\[[^\]]+\]\s*/, '')}`)} className="rounded-full bg-white px-3 py-1.5 text-sm ring-1 ring-slate-200">
              {t}
            </button>
          ))}
        </div>
      )}
      <Field label="제목">
        <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={category === 'family' ? '[결혼] ○○기 홍길동 동문 장남 결혼' : '제목'} />
      </Field>
      <Field label="내용">
        <Textarea value={body} onChange={(e) => setBody(e.target.value)} rows={10} placeholder={category === 'family' ? '일시:\n장소:\n연락처/계좌:' : ''} />
      </Field>
      {category === 'notice' && <Toggle checked={pinned} onChange={setPinned} label="필독 공지로 상단 고정" />}
      <ErrorText>{error}</ErrorText>
      <Button onClick={submit} disabled={busy} className="w-full py-3">등록하기</Button>
    </Page>
  )
}
