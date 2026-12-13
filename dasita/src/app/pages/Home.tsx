import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Icon } from '../../components/ui'
import { listings, useSession, useStore } from '../../lib/store'
import { Header, ListingCard, Page, SectionTitle, BrokerNotice } from '../shared'

export default function Home() {
  const nav = useNavigate()
  const user = useSession()
  const banners = useStore((d) => d.banners.filter((b) => b.active))
  const all = useStore(() => listings())
  const unread = useStore((d) => (user ? d.notifications.filter((n) => n.userId === user.id && !n.read).length : 0))
  const [bi, setBi] = useState(0)
  useEffect(() => {
    if (banners.length < 2) return
    const t = setInterval(() => setBi((i) => (i + 1) % banners.length), 4000)
    return () => clearInterval(t)
  }, [banners.length])

  const recommended = all.filter((l) => l.offer.tags.includes('추천'))
  const deals = all.filter((l) => l.offer.tags.includes('특가'))
  const instant = all.filter((l) => l.offer.tags.includes('즉시출고'))
  const recent = all.slice(0, 6)
  const b = banners[bi % Math.max(1, banners.length)]

  return (
    <>
      <Header
        title={<span className="text-xl font-black tracking-tight text-brand-700">다시타</span>}
        right={
          <Link to="/my/notifications" className="relative rounded-full p-2 hover:bg-slate-100" aria-label="알림">
            <Icon name="bell" />
            {unread > 0 && <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-accent-500" />}
          </Link>
        }
      />
      <Page>
        <button onClick={() => nav('/search')} className="flex w-full items-center gap-2 rounded-2xl bg-white px-4 py-3.5 text-left text-slate-400 shadow-sm ring-1 ring-slate-200">
          <Icon name="search" className="h-5 w-5" /> 모델명으로 찾기 (예: 쏘렌토, K5)
        </button>

        {b && (
          <Link to={b.link} className="mt-4 block rounded-2xl bg-gradient-to-br from-brand-600 to-brand-900 p-5 text-white shadow-sm">
            <p className="text-xl font-bold">{b.title}</p>
            <p className="mt-1 text-sm text-white/80">{b.subtitle}</p>
            <div className="mt-4 flex gap-1">
              {banners.map((x, i) => <span key={x.id} className={`h-1.5 rounded-full ${i === bi % banners.length ? 'w-5 bg-white' : 'w-1.5 bg-white/40'}`} />)}
            </div>
          </Link>
        )}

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
    </>
  )
}
