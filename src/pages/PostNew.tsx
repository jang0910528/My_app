import { useEffect, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Button, ErrorText, Field, Input, Loading, Page, Tabs, Textarea, Toggle } from '../components/ui'
import { api } from '../lib/api'
import { useMe } from '../lib/auth'
import { dropLoadCache } from '../components/ui'
import { shrinkImage } from '../lib/image'
import { menuOn, useMenus } from '../lib/menus'
import { ALUMNI_SUBS, CATEGORY_LABEL, JOB_SUBS, today } from '../lib/posts'
import type { JobMeta, PostCategory, PostInput } from '../lib/types'

const familyTemplates = ['[결혼]', '[부고]', '[출산]', '[승진]', '[개업]']
const MAX_PHOTOS = 5

/** 게시판 글쓰기·수정 (공지사항·경조사·동문동정·구인구직 공용) */
export default function PostNew() {
  const me = useMe()
  const nav = useNavigate()
  const menus = useMenus()
  const { id } = useParams()
  const [params] = useSearchParams()
  const canNotice = me.role === 'admin' || me.role === 'operator' // 공지 작성 가능 (운영진 포함)
  const allowed = (['notice', 'family', 'alumni', 'job'] as PostCategory[]).filter((c) => (c === 'notice' ? canNotice : menuOn(menus, c)))
  const asked = params.get('category') as PostCategory | null
  const [category, setCategory] = useState<PostCategory>(asked && (asked !== 'notice' || canNotice) ? asked : canNotice ? 'notice' : 'family')
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [pinned, setPinned] = useState(false)
  const [sub, setSub] = useState('')
  const [images, setImages] = useState<string[]>([])
  const [meta, setMeta] = useState<JobMeta>({ show_contact: true })
  const [deadline, setDeadline] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')
  const [loaded, setLoaded] = useState(!id)

  // 수정: 기존 글 불러오기
  useEffect(() => {
    if (!id) return
    api.getPost(id).then((p) => {
      if (!p) return setError('글을 찾을 수 없습니다.')
      setCategory(p.category)
      setTitle(p.title)
      setBody(p.body)
      setPinned(p.pinned)
      setSub(p.sub ?? '')
      setImages(p.images ?? [])
      setMeta(p.meta ?? {})
      setDeadline(p.deadline ?? '')
      setLoaded(true)
    }).catch((e: Error) => setError(e.message))
  }, [id])

  const m = (k: keyof JobMeta, v: string | boolean) => setMeta((x) => ({ ...x, [k]: v }))
  const seeking = category === 'job' && sub === '구직'
  const hiring = category === 'job' && sub === '구인'

  function pickSub(v: string) {
    setSub(v)
    // 구직은 연락처 비공개로 시작, 구인은 공개로 시작
    if (category === 'job' && !id) setMeta((x) => ({ ...x, show_contact: v === '구인' }))
  }

  async function addPhotos(files: FileList | null) {
    if (!files?.length) return
    setBusy('사진 올리는 중…')
    try {
      const urls: string[] = []
      for (const f of [...files].slice(0, MAX_PHOTOS - images.length)) urls.push(await api.uploadBusinessImage(await shrinkImage(f)))
      setImages((x) => [...x, ...urls])
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy('')
    }
  }

  function build(): PostInput | string {
    if (category === 'alumni' && !sub) return '분류를 골라 주세요.'
    if (category === 'job') {
      if (!sub) return '구인인지 구직인지 골라 주세요.'
      const need: [keyof JobMeta, string][] = hiring
        ? [['company', '회사명'], ['field', '모집 분야'], ['region', '근무 지역']]
        : [['desired_job', '희망 직종'], ['region', '희망 근무 지역'], ['career', '주요 경력']]
      for (const [k, label] of need) if (!String(meta[k] ?? '').trim()) return `${label}을(를) 입력해 주세요.`
      if (hiring && !deadline) return '모집 마감일을 정해 주세요.'
      if (hiring && !id && deadline < today()) return '모집 마감일은 오늘 이후로 정해 주세요.'
      if (meta.show_contact && !String(meta.apply ?? '').trim()) return `${hiring ? '지원 방법' : '연락 방법'}을 입력하거나 공개를 꺼 주세요.`
      const clean: JobMeta = Object.fromEntries(Object.entries(meta).map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v]))
      if (!clean.show_contact) clean.apply = ''
      const autoTitle = hiring ? `${clean.company} ${clean.field} 모집` : `${clean.desired_job} 구직 (${me.cohort ?? ''}기 ${me.name})`
      return { category, sub, title: title.trim() || autoTitle, body: body.trim(), pinned: false, meta: clean, deadline: hiring ? deadline : null, images: [] }
    }
    if (!title.trim()) return '제목을 입력해 주세요.'
    return {
      category,
      sub: category === 'alumni' ? sub : '',
      title: title.trim(),
      body: body.trim(),
      pinned: category === 'notice' && pinned,
      images: category === 'alumni' ? images : [],
    }
  }

  async function submit() {
    const p = build()
    if (typeof p === 'string') return setError(p)
    setError('')
    setBusy('저장하는 중…')
    try {
      let postId = id
      if (id) await api.updatePost(id, p)
      else postId = await api.createPost(p)
      dropLoadCache(`board-${category}`)
      dropLoadCache('home')
      if (id) nav(-1)
      else nav(postId ? `/board/${postId}` : `/board?tab=${category}`, { replace: true })
    } catch (e) {
      setError((e as Error).message)
      setBusy('')
    }
  }

  if (!loaded) return <Page title="글 수정" back>{error ? <ErrorText>{error}</ErrorText> : <Loading />}</Page>

  return (
    <Page title={id ? '글 수정' : '글쓰기'} back>
      {!id && allowed.length > 1 && (
        <Tabs<PostCategory> value={category} onChange={(c) => { setCategory(c); setSub('') }} items={allowed.map((c) => ({ value: c, label: CATEGORY_LABEL[c] }))} />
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

      {(category === 'alumni' || category === 'job') && (
        <div>
          <p className="mb-1 text-sm font-medium text-slate-700">{category === 'job' ? '구분 (필수)' : '분류 (필수)'}</p>
          <div className="flex flex-wrap gap-2">
            {(category === 'job' ? JOB_SUBS : ALUMNI_SUBS).map((c) => (
              <button
                key={c}
                disabled={!!id && category === 'job'}
                onClick={() => pickSub(c)}
                className={`rounded-full px-3.5 py-1.5 text-sm font-semibold ${sub === c ? 'bg-navy-900 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200'} disabled:opacity-60`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>
      )}

      {category === 'job' && !sub && <p className="px-1 text-sm break-keep text-slate-500">사람을 찾으면 <b>구인</b>, 일자리를 찾으면 <b>구직</b>을 골라 주세요.</p>}

      {hiring && (
        <>
          <Field label="회사명 (필수)"><Input value={meta.company ?? ''} onChange={(e) => m('company', e.target.value)} /></Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label="모집 분야 (필수)"><Input value={meta.field ?? ''} onChange={(e) => m('field', e.target.value)} placeholder="예) 해외영업" /></Field>
            <Field label="근무 지역 (필수)"><Input value={meta.region ?? ''} onChange={(e) => m('region', e.target.value)} placeholder="예) 서울 강남" /></Field>
          </div>
          <Field label="자격 조건"><Textarea value={meta.qualification ?? ''} onChange={(e) => m('qualification', e.target.value)} rows={3} className="min-h-20" placeholder="예) 경력 3년 이상, 영어 가능자" /></Field>
          <Field label="모집 마감일 (필수)" hint="마감일이 지나면 자동으로 '마감'으로 표시돼요.">
            <Input type="date" value={deadline} min={id ? undefined : today()} onChange={(e) => setDeadline(e.target.value)} />
          </Field>
        </>
      )}

      {seeking && (
        <>
          <div className="rounded-xl bg-slate-100 px-3 py-2 text-sm text-slate-600">
            이름·기수: <b className="text-slate-800">{me.cohort}기 {me.name}</b> <span className="text-xs">(내 정보에서 자동으로 들어가요)</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Field label="희망 직종 (필수)"><Input value={meta.desired_job ?? ''} onChange={(e) => m('desired_job', e.target.value)} placeholder="예) 물류·구매" /></Field>
            <Field label="희망 근무 지역 (필수)"><Input value={meta.region ?? ''} onChange={(e) => m('region', e.target.value)} placeholder="예) 서울·경기" /></Field>
          </div>
          <Field label="주요 경력 (필수)"><Textarea value={meta.career ?? ''} onChange={(e) => m('career', e.target.value)} rows={4} className="min-h-24" placeholder="예) 해군 보급장교 7년, 중견기업 구매팀 3년" /></Field>
        </>
      )}

      {category === 'job' && sub && (
        <div className="space-y-2 rounded-2xl bg-white p-3 ring-1 ring-slate-200">
          <Toggle checked={!!meta.show_contact} onChange={(v) => m('show_contact', v)} label={hiring ? '지원 방법·연락처 공개' : '연락 방법 공개'} />
          {meta.show_contact ? (
            <Input value={meta.apply ?? ''} onChange={(e) => m('apply', e.target.value)} placeholder={hiring ? '예) 이메일로 이력서 송부 (recruit@회사.com)' : '예) 010-0000-0000 / 문자 먼저 주세요'} />
          ) : (
            <p className="text-xs leading-relaxed break-keep text-slate-500">연락처를 공개하지 않으면, 관심 있는 동문은 작성자 프로필(내 공개 설정을 따름)이나 댓글로 연락해요.</p>
          )}
        </div>
      )}

      {(category !== 'job' || sub) && (
        <>
          <Field label={category === 'job' ? '제목 (비워 두면 자동으로 만들어요)' : '제목'}>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={category === 'family' ? '[결혼] ○○기 홍길동 동문 장남 결혼' : category === 'alumni' ? '예) 112기 홍길동 동문, ○○㈜ 대표이사 취임' : '제목'}
            />
          </Field>
          <Field label={category === 'job' ? '상세 내용' : '내용'}>
            <Textarea value={body} onChange={(e) => setBody(e.target.value)} rows={category === 'job' ? 5 : 10} placeholder={category === 'family' ? '일시:\n장소:\n연락처/계좌:' : ''} />
          </Field>
        </>
      )}

      {category === 'alumni' && (
        <div>
          <p className="mb-1 text-sm font-medium text-slate-700">사진 (선택, 최대 {MAX_PHOTOS}장)</p>
          <div className="flex flex-wrap gap-2">
            {images.map((src) => (
              <div key={src} className="relative">
                <img src={src} alt="" className="h-20 w-20 rounded-xl object-cover" />
                <button onClick={() => setImages((x) => x.filter((y) => y !== src))} className="absolute top-1 right-1 rounded-full bg-black/60 px-2 text-sm text-white" aria-label="사진 삭제">×</button>
              </div>
            ))}
            {images.length < MAX_PHOTOS && (
              <label className="flex h-20 w-20 cursor-pointer items-center justify-center rounded-xl bg-white text-2xl text-slate-400 ring-1 ring-slate-200">
                +
                <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => { addPhotos(e.target.files); e.target.value = '' }} />
              </label>
            )}
          </div>
        </div>
      )}

      {category === 'notice' && <Toggle checked={pinned} onChange={setPinned} label="필독 공지로 상단 고정" />}
      <ErrorText>{error}</ErrorText>
      <Button onClick={submit} disabled={!!busy || (category === 'job' && !sub)} className="w-full py-3">{busy || (id ? '저장하기' : '등록하기')}</Button>
    </Page>
  )
}
