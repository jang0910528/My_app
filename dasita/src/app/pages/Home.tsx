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

/** 홈 상단 배너: 옆으로 넘기는 슬라이드, 4초마다 자동으로 넘어감 */
function HomeBanner({ banners }: { banners: Banner[] }) {
  const ref = useRef<HTMLDivElement>(null)
  const [idx, setIdx] = useState(0)
  const go = (i: number) => {
    const el = ref.current
    if (el) el.scrollTo({ left: i * el.clientWidth, behavior: 'smooth' })
  }
  useEffect(() => {
    if (banners.length < 2) return
    const t = setInterval(() => {
      const el = ref.current
      if (!el) return
      const cur = Math.round(el.scrollLeft / el.clientWidth)
      go((cur + 1) % banners.length)
    }, 4000)
    return () => clearInterval(t)
  }, [banners.length])
  if (!banners.length) return null

  return (
    <div>
      <div
        ref={ref}
        onScroll={(e) => setIdx(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
        className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto rounded-2xl"
      >
        {banners.map((b) => (
          <Link key={b.id} to={b.link} className="relative block aspect-[1166/332] w-full shrink-0 snap-center overflow-hidden rounded-2xl bg-brand-900" aria-label={b.title}>
            {b.image ? (
              <img src={b.image} alt={`${b.title} — ${b.subtitle}`} className="h-full w-full object-cover" draggable={false} />
            ) : (
              <div className="flex h-full w-full items-center bg-gradient-to-r from-[#050b24] via-brand-900 to-brand-700 text-white">
                <CarImage body="SUV" color="#e2e8f0" label={false} className="h-full w-[36%] shrink-0 !bg-none" />
                <div className="min-w-0 flex-1 pl-1 pr-[17%]">
                  <p className="line-clamp-2 text-[clamp(13px,4vw,22px)] font-black leading-tight">{b.title}</p>
                  <p className="mt-1 line-clamp-1 text-[clamp(10px,2.8vw,14px)] text-white/75">{b.subtitle}</p>
                </div>
              </div>
            )}
            {!b.image && <span className="absolute right-[1.5%] top-[13%] flex h-[29%] w-[15%] items-center justify-center rounded-full bg-white text-[clamp(10px,3vw,16px)] text-slate-700 underline underline-offset-2">MORE</span>}
          </Link>
        ))}
      </div>
      {banners.length > 1 && (
        <div className="mt-3 flex justify-center gap-1.5">
          {banners.map((b, i) => (
            <button key={b.id} onClick={() => go(i)} aria-label={`${i + 1}번째 배너`} className={`h-2 rounded-full transition-all ${i === idx ? 'w-8 bg-brand-600' : 'w-2 bg-slate-300'}`} />
          ))}
        </div>
      )}
    </div>
  )
}
