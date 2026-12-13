import { createContext, useContext, useState, type ReactNode } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { CarImage } from '../components/CarImage'
import { Button, Field, Icon, Input, Sheet, Tag } from '../components/ui'
import { kmShort, manwon, regLabel } from '../lib/format'
import { login, toggleFavorite, useSession, useStore } from '../lib/store'
import type { Listing, Supplier, User } from '../lib/types'

// ───── 로그인 창: 어디서든 열 수 있게 컨텍스트로 둡니다 ─────
const LoginCtx = createContext<(reason?: string) => void>(() => {})
export const useLogin = () => useContext(LoginCtx)

export function LoginProvider({ children }: { children: ReactNode }) {
  const [reason, setReason] = useState<string | null>(null)
  const [step, setStep] = useState<'choose' | 'phone'>('choose')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const close = () => {
    setReason(null)
    setStep('choose')
  }
  const social = (p: User['provider']) => {
    // 체험 모드: 소셜 로그인은 데모 회원으로 들어갑니다
    login(p, '김다시', '010-1234-5678')
    close()
  }
  return (
    <LoginCtx.Provider value={(r) => setReason(r ?? '로그인하고 더 많은 기능을 이용하세요')}>
      {children}
      <Sheet open={reason !== null} onClose={close} title="로그인">
        <p className="mb-5 text-sm text-slate-600">{reason}</p>
        {step === 'choose' ? (
          <div className="space-y-2.5">
            <button onClick={() => social('카카오')} className="h-12 w-full rounded-xl bg-[#FEE500] font-semibold text-[#191919]">카카오로 시작하기</button>
            <button onClick={() => social('네이버')} className="h-12 w-full rounded-xl bg-[#03C75A] font-semibold text-white">네이버로 시작하기</button>
            <button onClick={() => social('Apple')} className="h-12 w-full rounded-xl bg-black font-semibold text-white">Apple로 시작하기</button>
            <button onClick={() => setStep('phone')} className="h-12 w-full rounded-xl border border-slate-300 font-semibold text-slate-700">휴대폰 번호로 시작하기</button>
            <p className="pt-2 text-center text-xs text-slate-400">체험 모드에서는 소셜 로그인이 데모 회원으로 연결됩니다.</p>
          </div>
        ) : (
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault()
              login('휴대폰', name.trim(), phone.trim())
              close()
            }}
          >
            <Field label="이름"><Input value={name} onChange={(e) => setName(e.target.value)} required /></Field>
            <Field label="휴대폰 번호" hint="실제 서비스에서는 문자 인증번호를 확인합니다."><Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="010-0000-0000" inputMode="tel" required /></Field>
            <Button className="w-full" size="lg">시작하기</Button>
          </form>
        )}
      </Sheet>
    </LoginCtx.Provider>
  )
}

// ───── 화면 머리말 ─────
export function Header({ title, back, right }: { title?: ReactNode; back?: boolean; right?: ReactNode }) {
  const nav = useNavigate()
  return (
    <header className="pt-safe sticky top-0 z-30 border-b border-slate-200/70 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-2xl items-center gap-2 px-4">
        {back && (
          <button onClick={() => (history.length > 1 ? nav(-1) : nav('/'))} className="-ml-2 rounded-full p-2 hover:bg-slate-100" aria-label="뒤로">
            <Icon name="back" />
          </button>
        )}
        <div className="min-w-0 flex-1 truncate text-lg font-bold">{title}</div>
        {right}
      </div>
    </header>
  )
}

export function Page({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <main className={`mx-auto max-w-2xl px-4 pb-28 pt-4 ${className}`}>{children}</main>
}

// ───── 하단 메뉴 ─────
export function TabBar() {
  const user = useSession()
  const unread = useStore((d) => (user ? d.notifications.filter((n) => n.userId === user.id && !n.read).length : 0))
  const tabs = [
    { to: '/', label: '홈', icon: 'home' as const },
    { to: '/search', label: '차량 검색', icon: 'search' as const },
    { to: '/favorites', label: '관심 차량', icon: 'heart' as const },
    { to: '/contracts', label: '신청 현황', icon: 'doc' as const },
    { to: '/my', label: '마이페이지', icon: 'user' as const, dot: unread > 0 },
  ]
  return (
    <nav className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white">
      <div className="mx-auto grid max-w-2xl grid-cols-5">
        {tabs.map((t) => (
          <NavLink key={t.to} to={t.to} end={t.to === '/'} className={({ isActive }) => `relative flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${isActive ? 'text-brand-600' : 'text-slate-500'}`}>
            <Icon name={t.icon} className="h-6 w-6" />
            {t.label}
            {t.dot && <span className="absolute right-[30%] top-1.5 h-2 w-2 rounded-full bg-accent-500" />}
          </NavLink>
        ))}
      </div>
    </nav>
  )
}

// ───── 관심 버튼 ─────
export function FavButton({ offerId, className = '' }: { offerId: string; className?: string }) {
  const user = useSession()
  const openLogin = useLogin()
  const fav = useStore((d) => (user ? (d.favorites[user.id] ?? []).includes(offerId) : false))
  return (
    <button
      onClick={(e) => {
        e.preventDefault()
        e.stopPropagation()
        if (!toggleFavorite(offerId)) openLogin('관심 차량은 로그인 후 저장할 수 있어요')
      }}
      className={`rounded-full p-1.5 ${fav ? 'text-rose-500' : 'text-slate-400'} ${className}`}
      aria-label={fav ? '관심 차량 해제' : '관심 차량 등록'}
    >
      <Icon name={fav ? 'heartFill' : 'heart'} className="h-6 w-6" />
    </button>
  )
}

// ───── 매물 카드 ─────
export function ListingCard({ l, compact }: { l: Listing; compact?: boolean }) {
  const v = l.vehicle
  return (
    <Link to={`/vehicle/${l.offer.id}`} className={`block overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200/70 ${compact ? 'w-56 shrink-0' : ''}`}>
      <div className="relative">
        <CarImage body={v.body} color={v.colorHex} className={compact ? 'h-32' : 'h-44'} label={false} />
        <div className="absolute left-2 top-2 flex gap-1">
          {l.offer.status === 'reserved' && <span className="rounded-md bg-slate-800 px-1.5 py-0.5 text-[11px] font-semibold text-white">계약 진행 중</span>}
          {l.offer.tags.map((t) => <Tag key={t}>{t}</Tag>)}
        </div>
        <FavButton offerId={l.offer.id} className="absolute right-1.5 top-1.5 bg-white/80" />
      </div>
      <div className="p-3">
        <div className="mb-1 flex items-center gap-1">
          <SupplierBadge supplier={l.supplier} />
          <span className="text-[11px] text-slate-500">{l.policy.screening}{l.policy.maintenanceIncluded ? ' · 정비 포함' : ''}</span>
        </div>
        <p className="truncate font-bold">{v.maker} {v.model}</p>
        <p className="truncate text-xs text-slate-500">{v.trim} · {regLabel(v.firstRegistered)} · {kmShort(v.mileage)} · {v.fuel}</p>
        <div className="mt-2 flex items-end justify-between">
          <div>
            <p className="text-[11px] text-slate-500">월 렌트료 ({l.baseQuote.term}개월·보증금 {l.baseQuote.deposit ? manwon(l.baseQuote.deposit) : '0원'})</p>
            <p className="tabular text-lg font-extrabold text-brand-700">
              {l.baseQuote.discount > 0 && <span className="mr-1 text-xs font-medium text-slate-400 line-through">{manwon(l.baseQuote.monthly + l.baseQuote.discount)}</span>}
              {manwon(l.fromMonthly)}
            </p>
          </div>
        </div>
      </div>
    </Link>
  )
}

export function SectionTitle({ title, to }: { title: string; to?: string }) {
  return (
    <div className="mb-2.5 mt-6 flex items-center justify-between">
      <h2 className="text-lg font-bold">{title}</h2>
      {to && <Link to={to} className="flex items-center text-sm text-slate-500">전체 보기<Icon name="chevron" className="h-4 w-4" /></Link>}
    </div>
  )
}

// ───── 공급사(렌터카사) 표시 ─────
const SUPPLIER_TONE: Record<string, string> = {
  'sup-reborn': 'bg-violet-50 text-violet-700 ring-violet-200',
  'sup-bnk': 'bg-rose-50 text-rose-700 ring-rose-200',
}
export function SupplierBadge({ supplier }: { supplier: Pick<Supplier, 'id' | 'name'> }) {
  return (
    <span className={`rounded-md px-1.5 py-0.5 text-[11px] font-semibold ring-1 ${SUPPLIER_TONE[supplier.id] ?? 'bg-slate-50 text-slate-700 ring-slate-200'}`}>
      {supplier.name}
    </span>
  )
}

/** 통신판매중개자 고지 (전자상거래법 제20조) */
export function BrokerNotice({ supplierName, offerRef }: { supplierName?: string; offerRef?: string }) {
  return (
    <p className="rounded-xl bg-slate-100 px-3 py-2.5 text-[11px] leading-relaxed text-slate-500">
      다시타는 통신판매중개자로서 렌트 계약의 당사자가 아닙니다.
      {supplierName ? ` 차량 정보·렌트 조건·심사·계약 체결과 이행의 책임은 렌터카사(${supplierName})에 있습니다.` : ' 차량 정보·렌트 조건·심사·계약 체결과 이행의 책임은 각 렌터카사에 있습니다.'}
      {offerRef && ` 렌터카사 매물번호 ${offerRef}.`}
    </p>
  )
}
