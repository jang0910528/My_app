import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CarImage } from '../../components/CarImage'
import { Icon } from '../../components/ui'
import type { Banner } from '../../lib/types'
import { listings, makers, useSession, useStore } from '../../lib/store'
import { BrokerNotice, ListingCard, Page, SectionTitle } from '../shared'
import { ConsultSheet } from './Detail'

/** 고객센터 번호 — 실제 대표번호로 바꿔 주세요 */
export const CS_PHONE = '02-0000-0000'

export default function Home() {
  const nav = useNavigate()
  const user = useSession()
  const banners = useStore((d) => d.banners.filter((b) => b.active))
  const all = useStore(() => listings())
  const unread = useStore((d) => (user ? d.notifications.filter((n) => n.userId === user.id && !n.read).length : 0))
  const [consult, setConsult] = useState(false)
  const [q, setQ] = useState('')
  const makerList = useStore(() => makers())

  const recommended = all.filter((l) => l.offer.tags.includes('추천'))
  const deals = all.filter((l) => l.offer.tags.includes('특가'))
  const instant = all.filter((l) => l.offer.tags.includes('즉시출고'))
  const recent = all.slice(0, 6)

  return (
    <>
      <header className="pt-safe sticky top-0 z-30 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-2xl items-center gap-1 px-4">
          <Link to="/" className="mr-auto" aria-label="다시타 홈"><img src="./logo.png" alt="다시타 No.1 중고렌트 플랫폼" className="h-9 w-auto" /></Link>
          <Link to="/search" className="rounded-full p-2 hover:bg-slate-100" aria-label="차량 검색"><Icon name="search" /></Link>
          <Link to="/favorites" className="rounded-full p-2 hover:bg-slate-100" aria-label="관심 차량"><Icon name="heart" /></Link>
          <Link to="/my/notifications" className="relative rounded-full p-2 hover:bg-slate-100" aria-label="알림">
            <Icon name="bell" />
            {unread > 0 && <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-accent-500" />}
          </Link>
          <Link to="/my" className="rounded-full p-2 hover:bg-slate-100" aria-label="마이페이지"><Icon name="user" /></Link>
        </div>
      </header>
      <Page className="pt-2">
        <div className="flex justify-center gap-2">
          <button onClick={() => setConsult(true)} className="h-12 flex-1 rounded-full bg-brand-600 text-base font-semibold text-white sm:max-w-[200px]">상담신청 ✎</button>
          <a href={`tel:${CS_PHONE}`} className="flex h-12 flex-1 items-center justify-center rounded-full bg-brand-900 text-base font-semibold text-white sm:max-w-[160px]">즉시연락</a>
        </div>

        <div className="mt-4"><HomeBanner banners={banners} /></div>

        <form onSubmit={(e) => { e.preventDefault(); nav(`/search${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ''}`) }} className="mt-5 flex items-center rounded-2xl border-[1.5px] border-brand-900/80 bg-white px-4">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="원하는 모델명을 검색하세요 (ex. 싼타페)" className="h-14 min-w-0 flex-1 bg-transparent outline-none placeholder:text-slate-400" />
          <button aria-label="검색"><Icon name="search" className="h-6 w-6" /></button>
        </form>

        <div className="no-scrollbar -mx-4 mt-4 flex gap-2 overflow-x-auto px-4">
          <Link to="/search" className="shrink-0 rounded-full bg-brand-50 px-5 py-2.5 font-semibold text-brand-600">전체</Link>
          {makerList.map((m) => <Link key={m} to={`/search?maker=${encodeURIComponent(m)}`} className="shrink-0 rounded-full bg-slate-100 px-5 py-2.5 font-semibold text-slate-700">{m}</Link>)}
        </div>

        <div className="mt-4 grid grid-cols-4 gap-2">
          {[
            { label: '월 40만 원↓', to: '/search?monthlyMax=400000' },
            { label: '월 60만 원↓', to: '/search?monthlyMax=600000' },
            { label: 'SUV', to: '/search?body=SUV' },
            { label: '전기차', to: '/search?fuel=전기' },
          ].map((q) => (
            <Link key={q.label} to={q.to} className="rounded-xl bg-white py-3 text-center text-sm font-semibold text-slate-700 shadow-sm ring-1 ring-slate-200/70">{q.label}</Link>
          ))}
        </div>

        <SectionTitle title="다시타 추천 차량" to="/search?tag=추천" />
        <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-1">
          {recommended.map((l) => <ListingCard key={l.offer.id} l={l} compact />)}
        </div>

        <SectionTitle title="이번 주 특가" to="/search?tag=특가" />
        <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-1">
          {deals.map((l) => <ListingCard key={l.offer.id} l={l} compact />)}
        </div>

        <SectionTitle title="즉시출고 가능" to="/search?tag=즉시출고" />
        <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-1">
          {instant.map((l) => <ListingCard key={l.offer.id} l={l} compact />)}
        </div>

        <SectionTitle title="신규 등록 차량" to="/search?sort=recent" />
        <div className="grid gap-3 sm:grid-cols-2">
          {recent.map((l) => <ListingCard key={l.offer.id} l={l} />)}
        </div>

        <div className="mt-8 rounded-2xl bg-white p-4 text-sm text-slate-600 ring-1 ring-slate-200/70">
          <p className="font-semibold text-slate-800">중고차 장기렌트, 이렇게 진행돼요</p>
          <ol className="mt-2 list-decimal space-y-1 pl-5">
            <li>리본카·BNK중고렌트 등 렌터카사 매물과 조건을 한곳에서 비교</li>
            <li>다시타에서 렌트 신청 · 본인인증 · 렌터카사별 서류 제출</li>
            <li>렌터카사가 직접 심사 (심사 방식은 렌터카사마다 달라요)</li>
            <li>렌터카사와 계약 후 배송 출고 — 다시타가 진행 상황을 알려드려요</li>
          </ol>
        </div>
        <div className="mt-3"><BrokerNotice /></div>
      </Page>
      <ConsultSheet open={consult} onClose={() => setConsult(false)} />
    </>
  )
}

/** 홈 상단 배너: 옆으로 넘기는 슬라이드, 4초마다 자동 전환. 이미지를 올린 배너는 이미지 그대로 */
function HomeBanner({ banners }: { banners: Banner[] }) {
  const ref = useRef<HTMLDivElement>(null)
  const [idx, setIdx] = useState(0)
  const [paused, setPaused] = useState(false)
  const go = (i: number) => {
    const el = ref.current
    if (el) el.scrollTo({ left: i * el.clientWidth, behavior: 'smooth' })
  }
  useEffect(() => {
    if (banners.length < 2 || paused) return
    const t = setInterval(() => {
      const el = ref.current
      if (!el) return
      go((Math.round(el.scrollLeft / el.clientWidth) + 1) % banners.length)
    }, 4000)
    return () => clearInterval(t)
  }, [banners.length, paused])
  if (!banners.length) return null

  return (
    <div className="relative" onTouchStart={() => setPaused(true)} onTouchEnd={() => setTimeout(() => setPaused(false), 3000)} onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      <div
        ref={ref}
        onScroll={(e) => setIdx(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
        className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto rounded-3xl"
      >
        {banners.map((b) => (
          <Link key={b.id} to={b.link} aria-label={b.title.replace('\n', ' ')} className="relative block aspect-[2/1] w-full shrink-0 snap-center overflow-hidden rounded-3xl">
            {b.image ? <img src={b.image} alt={b.title} className="h-full w-full object-cover" draggable={false} /> : <BannerArt b={b} />}
          </Link>
        ))}
      </div>
      {banners.length > 1 && (
        <div className="absolute bottom-3 left-5 flex items-center gap-1 rounded-full bg-black/25 py-1 pl-2.5 pr-1 text-[11px] font-medium text-white backdrop-blur">
          <span className="tabular-nums">{idx + 1} / {banners.length}</span>
          <button onClick={() => go((idx + 1) % banners.length)} aria-label="다음 배너" className="grid h-5 w-5 place-items-center rounded-full hover:bg-white/20">›</button>
        </div>
      )}
    </div>
  )
}

const THEME: Record<NonNullable<Banner['theme']>, { bg: string; glow: string; chip: string }> = {
  navy: { bg: 'from-[#0a1238] via-[#16245f] to-[#2d46bd]', glow: 'bg-[#4f6bff]', chip: 'bg-[#4f6bff]/30 text-[#c9d3ff]' },
  blue: { bg: 'from-[#2338a8] via-[#2d46bd] to-[#5b7cfa]', glow: 'bg-[#9fb3ff]', chip: 'bg-white/20 text-white' },
  violet: { bg: 'from-[#24165e] via-[#3f2c9e] to-[#7a63f2]', glow: 'bg-[#c4b5fd]', chip: 'bg-[#fbbf24] text-[#3b2a00]' },
  teal: { bg: 'from-[#06303a] via-[#0e5566] to-[#14a090]', glow: 'bg-[#5eead4]', chip: 'bg-[#5eead4]/25 text-[#ccfbf1]' },
}

/** 다시타 기본 배너 디자인 (배너 이미지가 없을 때) */
function BannerArt({ b }: { b: Banner }) {
  const t = THEME[b.theme ?? 'navy']
  return (
    <div className={`relative h-full w-full bg-gradient-to-br ${t.bg} text-white`}>
      <span className={`absolute -right-10 -top-12 h-40 w-40 rounded-full ${t.glow} opacity-30 blur-2xl`} />
      <span className="absolute -bottom-16 right-16 h-36 w-36 rounded-full bg-white opacity-10 blur-2xl" />
      <svg className="absolute inset-0 h-full w-full opacity-[0.07]" aria-hidden><defs><pattern id={`g-${b.id}`} width="22" height="22" patternUnits="userSpaceOnUse"><path d="M22 0H0V22" fill="none" stroke="#fff" strokeWidth="1" /></pattern></defs><rect width="100%" height="100%" fill={`url(#g-${b.id})`} /></svg>

      <div className="relative z-10 flex h-full w-[57%] flex-col justify-center pb-6 pl-5">
        {b.badge && <span className={`mb-2 w-fit rounded-full px-2.5 py-0.5 text-[11px] font-bold ${t.chip}`}>{b.badge}</span>}
        <p className="whitespace-pre-line text-[clamp(18px,5.6vw,26px)] font-black leading-[1.2] tracking-tight">{b.title}</p>
        <p className="mt-1.5 line-clamp-1 pr-1 text-[12px] text-white/70">{b.subtitle}</p>
      </div>
      <div className="absolute bottom-0 right-0 top-0 w-[46%]"><BannerVisual kind={b.visual ?? 'car'} /></div>
    </div>
  )
}

function BannerVisual({ kind }: { kind: NonNullable<Banner['visual']> }) {
  const car = (color: string) => (
    <div className="absolute -right-3 bottom-[4%] h-[58%] w-[108%]"><CarImage body="SUV" color={color} label={false} bare className="h-full w-full" /></div>
  )
  if (kind === 'compare')
    return (
      <div className="absolute inset-0 flex flex-col justify-center gap-2 pr-3">
        {[['리본카', '보증금 개월분', '무심사'], ['BNK', '보증금 비율', '정비 포함']].map(([n, a, c], k) => (
          <div key={n} className={`whitespace-nowrap rounded-xl bg-white/95 px-3 py-1.5 text-slate-800 shadow-lg ${k ? 'ml-4' : 'mr-4'}`}>
            <p className="text-[11px] font-bold text-brand-600">{n}</p>
            <p className="text-[10px] text-slate-500">{a} · {c}</p>
          </div>
        ))}
      </div>
    )
  if (kind === 'sale')
    return (
      <>
        {car('#f8fafc')}
        <span className="absolute right-4 top-[14%] grid h-16 w-16 rotate-12 place-items-center rounded-full bg-[#fbbf24] text-center text-[11px] font-black leading-tight text-[#3b2a00] shadow-lg">월<br /><span className="text-base">-2만</span></span>
      </>
    )
  if (kind === 'fast')
    return (
      <>
        <span className="absolute left-[16%] top-[58%] h-0.5 w-8 rounded bg-white/50" />
        <span className="absolute left-[8%] top-[68%] h-0.5 w-12 rounded bg-white/35" />
        <span className="absolute left-[14%] top-[78%] h-0.5 w-6 rounded bg-white/25" />
        {car('#e2e8f0')}
        <span className="absolute right-4 top-[12%] rounded-xl bg-white px-2.5 py-1.5 text-center shadow-lg"><span className="block text-[9px] font-bold text-slate-400">출고</span><span className="block text-sm font-black text-teal-700">D-1</span></span>
      </>
    )
  if (kind === 'ev')
    return (
      <>
        {car('#f1f5f9')}
        <span className="absolute right-5 top-[12%] grid h-12 w-12 place-items-center rounded-full bg-[#4ade80] shadow-[0_0_24px_#4ade80aa]">
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="#063" aria-hidden><path d="M13 2 4 14h7l-1 8 9-12h-7z" /></svg>
        </span>
      </>
    )
  return car('#f1f5f9')
}
