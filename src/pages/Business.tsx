import ImageViewer from '../components/ImageViewer'
import { useScrollRestore } from '../lib/scroll'
import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Badge, Button, Card, Empty, ErrorText, Field, Icon, Input, Loading, Page, Select, Textarea, useLoad } from '../components/ui'
import { api } from '../lib/api'
import { useMe } from '../lib/auth'
import { AdminViewCount, useRecordView } from '../lib/views'
import { formatDate, telHref } from '../lib/format'
import { shrinkImage } from '../lib/image'
import { BUSINESS_CATEGORIES, type Business, type BusinessInput } from '../lib/types'

export const STATUS_LABEL = { pending: '승인 대기', approved: '게시 중', rejected: '반려' } as const
const STATUS_TONE = { pending: 'gold', approved: 'green', rejected: 'red' } as const

export function Logo({ b, size = 56 }: { b: Pick<Business, 'logo' | 'name'>; size?: number }) {
  // 로고는 잘리지 않게 칸 안에 통째로 맞춰 넣어요.
  if (b.logo) return <img src={b.logo} alt="" className="shrink-0 rounded-2xl bg-white object-contain ring-1 ring-slate-200" style={{ width: size, height: size, padding: Math.max(2, Math.round(size * 0.08)) }} />
  return (
    <div className="flex shrink-0 items-center justify-center rounded-2xl bg-navy-900 font-extrabold text-gold-400" style={{ width: size, height: size, fontSize: size * 0.38 }}>
      {b.name.trim().slice(0, 1) || '?'}
    </div>
  )
}

export function BusinessCard({ b }: { b: Business }) {
  return (
    <Link
      to={`/business/${b.id}`}
      // 누르는 순간 앞쪽 사진을 미리 받기 시작 (화면이 열릴 때 더 빨리 보이게)
      onPointerDown={() => (b.images ?? []).slice(0, 3).forEach((src) => { new Image().src = src })}
      className="flex items-center gap-3 px-4 py-3"
    >
      <Logo b={b} />
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 truncate font-bold">
          <span className="truncate">{b.name}</span>
          {b.status !== 'approved' && <Badge tone={STATUS_TONE[b.status]}>{STATUS_LABEL[b.status]}</Badge>}
        </p>
        <p className="truncate text-xs text-slate-500">{b.category} · {b.owner_cohort ?? '?'}기 {b.owner_name}{b.address && ` · ${b.address.split(' ').slice(0, 2).join(' ')}`}</p>
        {b.benefit && <p className="mt-0.5 truncate text-xs font-semibold text-amber-700">🎁 {b.benefit}</p>}
      </div>
      <Icon name="chevron" size={18} />
    </Link>
  )
}

/** 사진이 받아지는 동안 회색 자리를 보여 주고, 다 받으면 부드럽게 나타남 */
function FadeImg({ src, eager }: { src: string; eager: boolean }) {
  const [loaded, setLoaded] = useState(false)
  return (
    <span className={`relative block h-72 overflow-hidden rounded-xl ring-1 ring-slate-200 ${loaded ? '' : 'w-52 animate-pulse bg-slate-200'}`}>
      <img
        src={src}
        alt=""
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        onLoad={() => setLoaded(true)}
        onError={() => setLoaded(true)}
        className={`h-72 w-auto max-w-[85vw] object-cover transition-opacity duration-300 ${loaded ? 'opacity-100' : 'absolute inset-0 opacity-0'}`}
      />
    </span>
  )
}

/** 홈 하단 '동문 비즈니스' 영역 */
export function HomeBusiness() {
  const me = useMe()
  const { data } = useLoad(() => api.listBusinesses(), [], 'business')
  const list = (data ?? []).filter((b) => b.status === 'approved')
  // 홈에는 무작위로 3곳만(홈을 열 때마다 바뀜), 나머지는 전체보기에서
  const pick = useMemo(() => {
    const a = [...list]
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[a[i], a[j]] = [a[j], a[i]]
    }
    return a.slice(0, 3)
  }, [data]) // eslint-disable-line react-hooks/exhaustive-deps
  const mine = (data ?? []).filter((b) => b.owner_id === me.id)
  return (
    <div className="rounded-2xl bg-white shadow-sm ring-1 ring-slate-200/70">
      <div className="flex items-center justify-between px-4 pt-4 pb-1">
        <h2 className="flex items-center gap-1.5 font-bold"><span className="text-navy-600"><Icon name="store" size={20} /></span>동문 비즈니스</h2>
        <Link to="/business" className="text-xs font-semibold text-slate-500">전체보기{list.length > 3 ? ` (${list.length})` : ''}</Link>
      </div>
      <div className="divide-y divide-slate-100">
        {pick.map((b) => <BusinessCard key={b.id} b={b} />)}
      </div>
      {data && list.length === 0 && <p className="px-4 py-3 text-sm text-slate-500">아직 등록된 동문 업체가 없어요.</p>}
      <div className="px-4 pt-1 pb-4">
        <Link to={mine.length ? '/business?mine=1' : '/business/new'} className="block rounded-xl bg-navy-50 py-2.5 text-center text-sm font-semibold text-navy-900">
          {mine.length ? '내 업체 관리' : '내 회사·사업장 등록하기'}
        </Link>
      </div>
    </div>
  )
}

export default function BusinessList() {
  const me = useMe()
  const { data, error } = useLoad(() => api.listBusinesses(), [], 'business')
  useScrollRestore('business', !!data)
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('')
  const all = data ?? []
  const mine = all.filter((b) => b.owner_id === me.id)
  const approved = all.filter((b) => b.status === 'approved')
  const cats = BUSINESS_CATEGORIES.filter((c) => approved.some((b) => b.category === c))
  const kw = q.trim().toLowerCase()
  const shown = approved.filter(
    (b) =>
      (!cat || b.category === cat) &&
      (!kw || [b.name, b.ceo, b.category, b.intro, b.products, b.benefit, b.address, b.owner_name, String(b.owner_cohort ?? '')].join(' ').toLowerCase().includes(kw)),
  )

  return (
    <Page
      title="동문 비즈니스"
      back
      action={<Link to="/business/new" className="rounded-full bg-white/10 px-3 py-1.5 text-sm font-semibold">등록 신청</Link>}
    >
      <div className="relative">
        <span className="absolute top-1/2 left-3.5 -translate-y-1/2 text-slate-400"><Icon name="search" size={20} /></span>
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="업체명, 상품, 지역, 동문 이름 검색" className="pl-11" />
      </div>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none]">
        {['', ...cats].map((c) => (
          <button
            key={c || 'all'}
            onClick={() => setCat(c)}
            className={`shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-semibold ${cat === c ? 'border-navy-900 bg-navy-900 text-white' : 'border-slate-300 bg-white text-slate-600'}`}
          >
            {c || '전체'}
          </button>
        ))}
      </div>
      <ErrorText>{error}</ErrorText>
      {!data && !error && <Loading />}

      {mine.length > 0 && (
        <section className="space-y-2">
          <h2 className="px-1 text-sm font-bold text-slate-500">내 업체</h2>
          <Card className="divide-y divide-slate-100 p-0">{mine.map((b) => <BusinessCard key={b.id} b={b} />)}</Card>
        </section>
      )}

      {data && (
        <section className="space-y-2">
          <h2 className="px-1 text-sm font-bold text-slate-500">{cat || '전체'} {shown.length}곳</h2>
          {shown.length === 0 ? (
            <Empty>{approved.length ? '조건에 맞는 업체가 없습니다.' : '아직 등록된 동문 업체가 없어요. 첫 번째로 등록해 보세요!'}</Empty>
          ) : (
            <Card className="divide-y divide-slate-100 p-0">{shown.map((b) => <BusinessCard key={b.id} b={b} />)}</Card>
          )}
        </section>
      )}
    </Page>
  )
}

export function BusinessDetail() {
  const { id = '' } = useParams()
  const me = useMe()
  const nav = useNavigate()
  const { data: res, error } = useLoad(async () => ({ b: await api.getBusiness(id) }), [id])
  const b = res?.b
  const [viewer, setViewer] = useState<number | null>(null)
  const canEdit = b && (b.owner_id === me.id || me.role === 'admin')
  useRecordView('business', id, b?.status === 'approved' && b.owner_id !== me.id)

  return (
    <Page title={b?.name ?? '동문 비즈니스'} back action={canEdit ? <Link to={`/business/${id}/edit`} className="rounded-full bg-white/10 px-3 py-1.5 text-sm font-semibold">수정</Link> : undefined}>
      <ErrorText>{error}</ErrorText>
      {!res && !error && <Loading />}
      {res && !b && <Empty>업체 정보를 찾을 수 없습니다.</Empty>}
      {b && (
        <>
          {b.status !== 'approved' && (
            <div className={`rounded-xl px-4 py-3 text-sm ${b.status === 'pending' ? 'bg-amber-50 text-amber-800' : 'bg-red-50 text-red-700'}`}>
              {b.status === 'pending' ? '관리자 승인 후 동문들에게 공개돼요.' : `반려되었습니다.${b.reject_reason ? ` 사유: ${b.reject_reason}` : ''} 내용을 고쳐 저장하면 다시 심사해요.`}
            </div>
          )}
          <Card className="space-y-3">
            <div className="flex items-center gap-3">
              <Logo b={b} size={64} />
              <div className="min-w-0 flex-1">
                <Badge>{b.category}</Badge>
                <h2 className="mt-1 text-xl font-extrabold">{b.name}</h2>
                <p className="text-sm text-slate-500">대표 {b.ceo || b.owner_name} · <Link to={`/members/${b.owner_id}`} className="font-semibold text-navy-600">{b.owner_cohort ?? '?'}기 {b.owner_name}</Link></p>
              </div>
            </div>
            {b.intro && <p className="text-[15px] leading-relaxed whitespace-pre-wrap text-slate-700">{b.intro}</p>}
            <div className="grid grid-cols-3 gap-2">
              {b.phone && <a href={telHref(b.phone)} className="flex flex-col items-center gap-1 rounded-xl bg-navy-50 py-3 text-xs font-semibold text-navy-900"><Icon name="phone" />전화</a>}
              {b.address && <a href={`https://map.naver.com/p/search/${encodeURIComponent(b.address)}`} target="_blank" rel="noreferrer" className="flex flex-col items-center gap-1 rounded-xl bg-navy-50 py-3 text-xs font-semibold text-navy-900"><Icon name="pin" />지도</a>}
              {b.website && <a href={b.website} target="_blank" rel="noreferrer" className="flex flex-col items-center gap-1 rounded-xl bg-navy-50 py-3 text-xs font-semibold text-navy-900"><Icon name="globe" />홈페이지</a>}
            </div>
          </Card>

          {b.benefit && (
            <div className="flex items-start gap-3 rounded-2xl bg-amber-50 p-4 ring-1 ring-amber-200">
              <span className="text-amber-600"><Icon name="gift" /></span>
              <div>
                <p className="text-xs font-bold text-amber-700">동문 전용 혜택</p>
                <p className="mt-0.5 font-semibold whitespace-pre-wrap text-amber-900">{b.benefit}</p>
              </div>
            </div>
          )}

          {b.products && (
            <Card>
              <h3 className="mb-1 font-bold">상품 · 서비스</h3>
              <p className="text-[15px] leading-relaxed whitespace-pre-wrap text-slate-700">{b.products}</p>
            </Card>
          )}

          {b.images.length > 0 && (
            <div>
              {/* 옆으로 밀어서 넘겨 보기, 누르면 크게 보기 */}
              <div className="-mx-4 flex snap-x snap-mandatory gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {b.images.map((src, i) => (
                  <button key={src} onClick={() => setViewer(i)} className="shrink-0 snap-start scroll-ml-4">
                    <FadeImg src={src} eager={i < 2} />
                  </button>
                ))}
              </div>
              {b.images.length > 1 && <p className="mt-1.5 text-center text-xs text-slate-500">사진 {b.images.length}장 · 옆으로 밀어서 보세요 · 누르면 크게 보여요</p>}
            </div>
          )}

          <Card className="space-y-1.5 text-sm">
            {b.address && <p><span className="inline-block w-16 text-slate-500">위치</span>{b.address}</p>}
            {b.phone && <p><span className="inline-block w-16 text-slate-500">연락처</span>{b.phone}</p>}
            {b.website && <p className="truncate"><span className="inline-block w-16 text-slate-500">홈페이지</span>{b.website}</p>}
            <p className="text-xs text-slate-400">등록 {formatDate(b.created_at)}</p>
          </Card>

          <AdminViewCount kind="business" id={b.id} />
          {canEdit && (
            <Button variant="danger" className="w-full" onClick={async () => { if (confirm(`'${b.name}' 업체를 삭제할까요?`)) { await api.deleteBusiness(b.id); nav('/business', { replace: true }) } }}>
              업체 삭제
            </Button>
          )}
          {viewer !== null && <ImageViewer images={b.images} start={viewer} onClose={() => setViewer(null)} />}
        </>
      )}
    </Page>
  )
}

const EMPTY: BusinessInput = { name: '', ceo: '', category: '', intro: '', products: '', benefit: '', address: '', phone: '', website: '', logo: '', images: [] }

export function BusinessForm() {
  const { id } = useParams()
  const me = useMe()
  const nav = useNavigate()
  const { data: res } = useLoad(async () => ({ b: id ? await api.getBusiness(id) : null }), [id])
  const [form, setForm] = useState<BusinessInput | null>(null)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const f: BusinessInput | null = form ?? (res ? (res.b ? { ...EMPTY, ...pickInput(res.b) } : { ...EMPTY, ceo: me.name, phone: me.phone }) : null)
  const set = <K extends keyof BusinessInput>(k: K, v: BusinessInput[K]) => setForm({ ...(f as BusinessInput), [k]: v })

  async function upload(files: FileList | null, kind: 'logo' | 'images') {
    if (!files?.length || !f) return
    setError('')
    setBusy(kind === 'logo' ? '로고 올리는 중…' : '사진 올리는 중…')
    try {
      if (kind === 'logo') {
        set('logo', await api.uploadBusinessImage(await shrinkImage(files[0], 400)))
      } else {
        const room = 6 - f.images.length
        const urls = []
        for (const file of [...files].slice(0, room)) urls.push(await api.uploadBusinessImage(await shrinkImage(file)))
        setForm({ ...f, images: [...f.images, ...urls] })
      }
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy('')
    }
  }

  async function submit() {
    if (!f) return
    setError('')
    if (!f.name.trim() || !f.category || !f.intro.trim()) return setError('업체명, 업종, 소개는 꼭 입력해 주세요.')
    let website = f.website.trim()
    if (website && !/^https?:\/\//.test(website)) website = 'https://' + website
    setBusy('저장 중…')
    try {
      const saved = await api.saveBusiness({ ...f, website, name: f.name.trim() }, id)
      nav(`/business/${saved}`, { replace: true })
    } catch (e) {
      setError((e as Error).message)
      setBusy('')
    }
  }

  return (
    <Page title={id ? '업체 정보 수정' : '내 업체 등록 신청'} back>
      {!f ? <Loading /> : (
        <>
          <p className="px-1 text-sm text-slate-500">관리자 승인 후 동문들에게 공개돼요. {id && me.role !== 'admin' && '수정하면 다시 승인 심사를 받아요.'}</p>
          <Card className="space-y-4">
            <div className="flex items-center gap-3">
              <Logo b={{ logo: f.logo, name: f.name || '로고' }} size={64} />
              <label className="cursor-pointer rounded-xl bg-navy-50 px-3 py-2 text-sm font-semibold text-navy-900">
                로고 {f.logo ? '바꾸기' : '올리기'}
                <input type="file" accept="image/*" className="hidden" onChange={(e) => upload(e.target.files, 'logo')} />
              </label>
              {f.logo && <button onClick={() => set('logo', '')} className="text-sm text-slate-500">삭제</button>}
            </div>
            <Field label="업체명 *"><Input value={f.name} onChange={(e) => set('name', e.target.value)} placeholder="예) 바다물산" /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="대표자"><Input value={f.ceo} onChange={(e) => set('ceo', e.target.value)} /></Field>
              <Field label="업종 *">
                <Select value={f.category} onChange={(v) => set('category', v)}>
                  <option value="">선택</option>
                  {BUSINESS_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                </Select>
              </Field>
            </div>
            <Field label="소개 *"><Textarea rows={4} value={f.intro} onChange={(e) => set('intro', e.target.value)} placeholder="어떤 회사·가게인지 소개해 주세요" /></Field>
            <Field label="상품 · 서비스"><Textarea rows={3} value={f.products} onChange={(e) => set('products', e.target.value)} placeholder="주요 상품이나 서비스를 적어 주세요" /></Field>
            <Field label="동문 전용 혜택" hint="예) 동문 10% 할인, 첫 상담 무료"><Input value={f.benefit} onChange={(e) => set('benefit', e.target.value)} /></Field>
            <Field label="위치 (주소)"><Input value={f.address} onChange={(e) => set('address', e.target.value)} placeholder="예) 부산 해운대구 우동 123" /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="연락처"><Input type="tel" value={f.phone} onChange={(e) => set('phone', e.target.value)} /></Field>
              <Field label="홈페이지"><Input value={f.website} onChange={(e) => set('website', e.target.value)} placeholder="www.example.com" /></Field>
            </div>
            <Field label={`사진 (${f.images.length}/6)`}>
              <div className="grid grid-cols-3 gap-2">
                {f.images.map((src) => (
                  <div key={src} className="relative">
                    <img src={src} alt="" className="aspect-square w-full rounded-xl object-cover" />
                    <button onClick={() => set('images', f.images.filter((x) => x !== src))} className="absolute top-1 right-1 rounded-full bg-black/60 px-2 text-sm text-white" aria-label="사진 삭제">×</button>
                  </div>
                ))}
                {f.images.length < 6 && (
                  <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-slate-300 text-xs text-slate-500">
                    <Icon name="image" />추가
                    <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => upload(e.target.files, 'images')} />
                  </label>
                )}
              </div>
            </Field>
          </Card>
          <ErrorText>{error}</ErrorText>
          <Button className="w-full py-3.5" disabled={!!busy} onClick={submit}>{busy || (id ? '저장' : '등록 신청')}</Button>
        </>
      )}
    </Page>
  )
}

function pickInput(b: Business): BusinessInput {
  const { name, ceo, category, intro, products, benefit, address, phone, website, logo, images } = b
  return { name, ceo, category, intro, products, benefit, address, phone, website, logo, images: images ?? [] }
}
