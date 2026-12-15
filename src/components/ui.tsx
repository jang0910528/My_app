import { useEffect, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

export function Page({ title, back, action, children }: { title: string; back?: boolean; action?: ReactNode; children: ReactNode }) {
  const nav = useNavigate()
  const loc = useLocation()
  // 아래 탭 메뉴로 바로 연 화면이 아니면(홈 바로가기·전체보기 등으로 들어온 경우) 뒤로 가기 버튼 표시
  const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0
  const showBack = back || (idx > 0 && !(loc.state as { tab?: boolean } | null)?.tab)
  return (
    <div className="mx-auto max-w-2xl">
      <header className="pt-safe sticky top-0 z-10 bg-sea-600 text-white shadow-sm">
        <div className="flex h-14 items-center gap-2 px-4">
          {showBack && (
            <button onClick={() => nav(-1)} className="-ml-2 rounded-full p-2 hover:bg-white/10" aria-label="뒤로">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M15 18l-6-6 6-6" /></svg>
            </button>
          )}
          <h1 className="flex-1 truncate text-lg font-bold">{title}</h1>
          {action}
        </div>
      </header>
      <main className="space-y-4 p-4 pb-28">{children}</main>
    </div>
  )
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  const pad = /(^|\s)p-0(\s|$)/.test(className) ? "" : "p-4 "
  return <div className={`rounded-2xl bg-white ${pad}shadow-sm ring-1 ring-slate-200/70 ${className}`}>{children}</div>
}

type BtnVariant = 'primary' | 'secondary' | 'danger' | 'ghost' | 'gold'
const btnStyles: Record<BtnVariant, string> = {
  primary: 'bg-navy-900 text-white hover:bg-navy-700',
  secondary: 'bg-navy-50 text-navy-900 hover:bg-navy-100',
  danger: 'bg-red-50 text-red-700 hover:bg-red-100',
  ghost: 'text-slate-600 hover:bg-slate-100',
  gold: 'bg-gold-400 text-navy-900 hover:bg-gold-500',
}

export function Button({ variant = 'primary', className = '', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant }) {
  return (
    <button
      {...rest}
      className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold transition disabled:opacity-50 ${btnStyles[variant]} ${className}`}
    />
  )
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-slate-700">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
    </label>
  )
}

const inputCls =
  'w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-[15px] outline-none focus:border-navy-600 focus:ring-2 focus:ring-navy-100'

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${inputCls} ${props.className ?? ''}`} />
}

export function Textarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={`${inputCls} ${/\bmin-h-/.test(props.className ?? '') ? '' : 'min-h-32'} ${props.className ?? ''}`} />
}

export function Select({ value, onChange, children, className = '' }: { value: string; onChange: (v: string) => void; children: ReactNode; className?: string }) {
  return (
    // 너비를 따로 준 경우(w-28 등)에는 기본 '가득 채우기(w-full)'를 빼서 그 너비가 적용되게 함
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={`${/(^|\s)w-/.test(className) ? inputCls.replace(/(^|\s)w-full(?=\s|$)/, ' ') : inputCls} ${className}`}
    >
      {children}
    </select>
  )
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" onClick={() => onChange(!checked)} className="flex w-full items-center justify-between py-2 text-left">
      <span className="text-sm text-slate-700">{label}</span>
      <span className={`relative h-6 w-11 rounded-full transition ${checked ? 'bg-navy-600' : 'bg-slate-300'}`}>
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition ${checked ? 'left-5.5' : 'left-0.5'}`} />
      </span>
    </button>
  )
}

export function Badge({ children, tone = 'navy' }: { children: ReactNode; tone?: 'navy' | 'gold' | 'gray' | 'red' | 'green' }) {
  const tones = {
    navy: 'bg-navy-50 text-navy-700',
    gold: 'bg-amber-100 text-amber-800',
    gray: 'bg-slate-100 text-slate-600',
    red: 'bg-red-50 text-red-700',
    green: 'bg-emerald-50 text-emerald-700',
  }
  return <span className={`inline-flex shrink-0 items-center rounded-full px-2 whitespace-nowrap py-0.5 text-xs font-semibold ${tones[tone]}`}>{children}</span>
}

export function Avatar({ name, src, size = 44 }: { name: string; src?: string; size?: number }) {
  const [failed, setFailed] = useState<string | null>(null)
  if (src && failed !== src)
    return (
      <img
        src={src}
        alt={name}
        decoding="async"
        // CORS로 받아야 서비스워커가 온전히 받은 사진(200)만 저장해요. 중간에 끊긴 사진이 남지 않게.
        crossOrigin={/^https?:/.test(src) ? 'anonymous' : undefined}
        onError={() => setFailed(src)}
        className="shrink-0 rounded-full bg-slate-100 object-cover ring-1 ring-black/5"
        style={{ width: size, height: size }}
      />
    )
  // 사진을 올리기 전 기본 사진: 해군OCS 로고
  return (
    <img
      src="./logo.png"
      alt={name}
      className="shrink-0 rounded-full bg-white object-contain ring-1 ring-slate-200"
      style={{ width: size, height: size, padding: Math.max(1, Math.round(size * 0.04)) }}
    />
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="py-12 text-center text-sm text-slate-500">{children}</div>
}

export function Loading() {
  // 너무 오래 걸리면 새로고침 버튼 (멈춘 연결을 버리고 새로 시작)
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setSlow(true), 10_000)
    return () => clearTimeout(t)
  }, [])
  return (
    <div className="flex flex-col items-center gap-3 py-12">
      <div className="h-7 w-7 animate-spin rounded-full border-[3px] border-navy-100 border-t-navy-600" />
      {slow && (
        <div className="text-center">
          <p className="text-sm text-slate-500">응답이 늦어지고 있어요.</p>
          <button onClick={() => location.reload()} className="mt-2 rounded-full bg-navy-900 px-4 py-2 text-sm font-bold text-white">
            새로고침
          </button>
        </div>
      )}
    </div>
  )
}

export function ErrorText({ children }: { children: ReactNode }) {
  if (!children) return null
  return <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{children}</p>
}

export function Tabs<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: { value: T; label: string }[] }) {
  return (
    <div className="flex gap-1 rounded-xl bg-slate-200/70 p-1">
      {items.map((it) => (
        <button
          key={it.value}
          onClick={() => onChange(it.value)}
          className={`flex-1 rounded-lg py-2 text-sm font-semibold transition ${value === it.value ? 'bg-white text-navy-900 shadow-sm' : 'text-slate-600'}`}
        >
          {it.label}
        </button>
      ))}
    </div>
  )
}

/** 비동기 데이터를 불러오는 간단한 훅. reload() 로 다시 불러올 수 있습니다. */
const loadCache = new Map<string, unknown>()
// 홈 화면 목록은 휴대폰에 저장해 두고, 앱을 열면 바로 보여 준 뒤 뒤에서 새로 받음
const PERSIST: Record<string, string> = { home: 'ocs-cache-home' }
try {
  if (localStorage.getItem('ocs-profile-cache'))
    for (const [k, sk] of Object.entries(PERSIST)) {
      const s = localStorage.getItem(sk)
      if (s) loadCache.set(k, JSON.parse(s))
    }
} catch {
  /* 저장 불가 환경 */
}
function persist(key: string, v: unknown) {
  const sk = PERSIST[key]
  if (!sk) return
  try {
    if (v == null) localStorage.removeItem(sk)
    else localStorage.setItem(sk, JSON.stringify(v))
  } catch {
    /* 저장 공간 부족 등: 저장 없이 계속 */
  }
}
/** 이미 받아 둔 데이터를 다른 화면용으로 미리 넣어 둠 (그 탭을 처음 열 때도 바로 보이게) */
export function primeLoadCache(key: string, value: unknown) {
  if (!loadCache.has(key)) loadCache.set(key, value)
}
/** 화면이 한가할 때 미리 불러와 넣어 둠 */
export function prefetchLoadCache(key: string, fn: () => Promise<unknown>) {
  if (loadCache.has(key)) return
  fn().then((v) => primeLoadCache(key, v)).catch(() => {})
}
/** 기억해 둔 목록 하나를 지움 (다음에 열 때 새로 받음) */
export function dropLoadCache(key: string) {
  loadCache.delete(key)
  persist(key, null)
}
/** 로그아웃 때 기억해 둔 목록을 지움 */
export function clearLoadCache() {
  loadCache.clear()
  localStorage.removeItem('ocs-home-letter')
  for (const sk of Object.values(PERSIST)) localStorage.removeItem(sk)
}

/** 불러오기. cacheKey 를 주면 마지막 결과를 기억해 두었다가 다시 열 때 바로 보여 주고 뒤에서 새로 불러옴 */
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[] = [], cacheKey?: string) {
  const [data, setDataState] = useState<T | null>(() => (cacheKey ? ((loadCache.get(cacheKey) as T) ?? null) : null))
  const setData = (d: T | null | ((prev: T | null) => T | null)) =>
    setDataState((prev) => {
      const v = typeof d === 'function' ? (d as (p: T | null) => T | null)(prev) : d
      if (cacheKey) {
        loadCache.set(cacheKey, v)
        persist(cacheKey, v)
      }
      return v
    })
  const [error, setError] = useState('')
  const [tick, setTick] = useState(0)
  useEffect(() => {
    let alive = true
    setError('')
    fn()
      .then((d) => alive && setData(d))
      .catch((e: Error) => alive && setError(e.message))
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick])
  return { data, error, reload: () => setTick((t) => t + 1), setData }
}

export function Icon({ name, size = 22 }: { name: 'home' | 'users' | 'board' | 'calendar' | 'user' | 'news' | 'book' | 'camera' | 'phone' | 'sms' | 'mail' | 'chat' | 'won' | 'shield' | 'plus' | 'search' | 'pin' | 'save' | 'chevron' | 'logout' | 'bell' | 'store' | 'gift' | 'globe' | 'external' | 'image'; size?: number }) {
  const paths: Record<string, ReactNode> = {
    home: <path d="M3 10.5L12 3l9 7.5V20a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z" />,
    users: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5" /><circle cx="17" cy="9" r="2.5" /><path d="M17 14.5c2.4 0 4 1.5 4.5 4" /></>,
    board: <><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M8 8h8M8 12h8M8 16h5" /></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></>,
    user: <><circle cx="12" cy="8" r="4" /><path d="M4 21c.8-4.2 4-6.5 8-6.5s7.2 2.3 8 6.5" /></>,
    phone: <path d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2" />,
    sms: <path d="M4 5h16a1 1 0 011 1v10a1 1 0 01-1 1H9l-5 4V6a1 1 0 011-1z" />,
    mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7l9 6 9-6" /></>,
    chat: <path d="M12 4c5 0 9 3.1 9 7s-4 7-9 7c-.9 0-1.8-.1-2.6-.3L5 20l1-3.6C4.2 15.1 3 13.2 3 11c0-3.9 4-7 9-7z" />,
    won: <><circle cx="12" cy="12" r="9" /><path d="M7 9l2 7 3-6 3 6 2-7M6.5 12h11" /></>,
    shield: <path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z" />,
    plus: <path d="M12 5v14M5 12h14" />,
    search: <><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></>,
    pin: <path d="M9 4h6l-1 5 3 3H7l3-3zM12 12v8" />,
    save: <><path d="M12 4v11M7 10l5 5 5-5" /><path d="M5 20h14" /></>,
    chevron: <path d="M9 6l6 6-6 6" />,
    news: <><rect x="3" y="4" width="15" height="16" rx="2" /><path d="M18 8h2a1 1 0 011 1v9a2 2 0 01-2 2M7 8h7M7 12h7M7 16h4" /></>,
    book: <><path d="M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2z" /><path d="M4 19V5M8 7h7" /></>,
    camera: <><path d="M4 8h3l2-3h6l2 3h3a1 1 0 011 1v10a1 1 0 01-1 1H4a1 1 0 01-1-1V9a1 1 0 011-1z" /><circle cx="12" cy="13" r="3.5" /></>,
    bell: <><path d="M6 16V11a6 6 0 1112 0v5l2 2H4z" /><path d="M10 20a2 2 0 004 0" /></>,
    store: <><path d="M4 9l1.5-5h13L20 9" /><path d="M4 9a2.7 2.7 0 005.3 0 2.7 2.7 0 005.4 0 2.7 2.7 0 005.3 0" /><path d="M5 11v9h14v-9M10 20v-5h4v5" /></>,
    gift: <><rect x="3" y="8" width="18" height="4" rx="1" /><path d="M5 12v8h14v-8M12 8v12M12 8c-1.5-3-5-3.5-5-1.2C7 8 9.5 8 12 8zM12 8c1.5-3 5-3.5 5-1.2C17 8 14.5 8 12 8z" /></>,
    globe: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 2.7 3.5 5.7 3.5 9s-1 6.3-3.5 9c-2.5-2.7-3.5-5.7-3.5-9s1-6.3 3.5-9z" /></>,
    external: <><path d="M14 4h6v6M20 4l-9 9" /><path d="M18 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h5" /></>,
    image: <><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="9" cy="10" r="2" /><path d="M21 16l-5-5-9 9" /></>,
    logout: <><path d="M15 4h4a1 1 0 011 1v14a1 1 0 01-1 1h-4" /><path d="M10 8l-4 4 4 4M6 12h10" /></>,
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      {paths[name]}
    </svg>
  )
}
