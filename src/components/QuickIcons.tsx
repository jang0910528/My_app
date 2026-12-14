import type { ReactNode } from 'react'
import type { MenuKey } from '../lib/types'

/** 홈 바로가기용 세미 3D 아이콘 (네이비·골드). 그림 파일 없이 SVG로 그려서 바로 뜸 */

function Defs({ p }: { p: string }) {
  return (
    <defs>
      <linearGradient id={`${p}n`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#3b5c9e" />
        <stop offset="1" stopColor="#14295a" />
      </linearGradient>
      <linearGradient id={`${p}g`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#ffe08a" />
        <stop offset="1" stopColor="#d49a2a" />
      </linearGradient>
      <linearGradient id={`${p}w`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#ffffff" />
        <stop offset="1" stopColor="#dfe7f3" />
      </linearGradient>
      <linearGradient id={`${p}t`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#9fd6cf" />
        <stop offset="1" stopColor="#4f9c95" />
      </linearGradient>
      <linearGradient id={`${p}l`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#e3d6ff" />
        <stop offset="1" stopColor="#a98fe0" />
      </linearGradient>
      <linearGradient id={`${p}gr`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#9fd3a8" />
        <stop offset="1" stopColor="#4f9466" />
      </linearGradient>
    </defs>
  )
}

const shadow = <ellipse cx="24" cy="44.5" rx="15" ry="2.2" fill="#0f2447" opacity=".13" />

const anchor = (x: number, y: number, s: number, color: string) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} fill="none" stroke={color} strokeWidth="1.6" strokeLinecap="round">
    <circle cx="0" cy="-5" r="1.6" />
    <path d="M0 -3.4V5M-3 -1.5H3M-5 2.2C-4.5 4.6 -2.5 5.8 0 5.8S4.5 4.6 5 2.2" />
  </g>
)

const ICONS: Record<MenuKey, (p: string) => ReactNode> = {
  newsletters: (p) => (
    <>
      {shadow}
      <path d="M5 13c6-2 12-1.5 19 2v26c-7-3.5-13-4-19-2z" fill={`url(#${p}n)`} />
      <path d="M43 13c-6-2-12-1.5-19 2v26c7-3.5 13-4 19-2z" fill={`url(#${p}n)`} />
      <path d="M8 14.5c5-1.2 10-.7 15 1.6v22.5c-5-2.2-10-2.6-15-1.6z" fill={`url(#${p}w)`} opacity=".12" />
      <path d="M24 15v26" stroke="#0b1d44" strokeWidth="1.2" />
      <path d="M5 13c6-2 12-1.5 19 2" stroke="#fff" strokeOpacity=".35" fill="none" />
      {anchor(34, 27, 1, `url(#${p}g)`)}
    </>
  ),
  chats: (p) => (
    <>
      {shadow}
      <path d="M30 19c7 0 13 4.2 13 10 0 3-1.6 5.6-4.2 7.4l1.2 5-5.5-3c-1.4.4-3 .6-4.5.6-7 0-13-4.2-13-10s6-10 13-10z" fill={`url(#${p}t)`} />
      <path d="M19 6C10.7 6 4 11.2 4 17.8c0 3.6 2 6.8 5.2 9L8 33l6.8-3.6c1.3.3 2.7.4 4.2.4 8.3 0 15-5.4 15-12S27.3 6 19 6z" fill={`url(#${p}n)`} />
      <path d="M8 12c2.5-3 6.5-4.6 11-4.6" stroke="#fff" strokeOpacity=".35" strokeWidth="1.5" fill="none" strokeLinecap="round" />
      <circle cx="12.5" cy="18" r="2.2" fill="#fff" />
      <circle cx="19" cy="18" r="2.2" fill="#fff" />
      <circle cx="25.5" cy="18" r="2.2" fill="#fff" />
    </>
  ),
  events: (p) => (
    <>
      {shadow}
      <rect x="5" y="9" width="34" height="32" rx="6" fill={`url(#${p}w)`} stroke="#c9d5e8" />
      <path d="M5 15a6 6 0 0 1 6-6h22a6 6 0 0 1 6 6v3H5z" fill={`url(#${p}n)`} />
      <rect x="12" y="5" width="3.4" height="8" rx="1.7" fill={`url(#${p}g)`} />
      <rect x="28.6" y="5" width="3.4" height="8" rx="1.7" fill={`url(#${p}g)`} />
      {[0, 1, 2].map((r) => [0, 1, 2].map((c) => <rect key={`${r}${c}`} x={10 + c * 8} y={22 + r * 5.5} width="5.5" height="3.6" rx="1" fill="#9fb2d3" />))}
      <circle cx="37" cy="37" r="7.5" fill={`url(#${p}g)`} stroke="#fff" strokeWidth="1.5" />
      <path d="M33.6 37.2l2.4 2.4 4.4-4.8" stroke="#fff" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  dues: (p) => (
    <>
      {shadow}
      {[0, 1, 2, 3].map((i) => (
        <g key={i}>
          <ellipse cx="17" cy={36 - i * 5} rx="12" ry="4" fill="#b8801f" />
          <ellipse cx="17" cy={34.5 - i * 5} rx="12" ry="4" fill={`url(#${p}g)`} />
        </g>
      ))}
      <ellipse cx="17" cy="19.5" rx="7" ry="1.8" fill="#fff" opacity=".35" />
      <rect x="21" y="22" width="23" height="19" rx="4" fill={`url(#${p}n)`} />
      <path d="M23 24.5h18" stroke="#fff" strokeOpacity=".25" strokeLinecap="round" />
      {anchor(32.5, 32, 0.95, '#ffe08a')}
    </>
  ),
  alumni: (p) => (
    <>
      {shadow}
      <path d="M7 21h6l16-9v24l-16-9H7a3 3 0 0 1-3-3v0a3 3 0 0 1 3-3z" fill={`url(#${p}n)`} />
      <path d="M12 27l3 10h4l-2-10z" fill={`url(#${p}n)`} />
      <ellipse cx="29" cy="24" rx="3.2" ry="12" fill={`url(#${p}g)`} />
      <path d="M8 21.5h5l14-8" stroke="#fff" strokeOpacity=".35" strokeWidth="1.3" fill="none" strokeLinecap="round" />
      <path d="M36 17l5-3M37 24h6M36 31l5 3" stroke={`url(#${p}g)`} strokeWidth="2.6" strokeLinecap="round" />
    </>
  ),
  family: (p) => (
    <>
      {shadow}
      <path d="M20 37c-6 1-11-1-14-5 5-1.5 10-.6 14 5z" fill={`url(#${p}gr)`} />
      <path d="M28 37c6 1 11-1 14-5-5-1.5-10-.6-14 5z" fill={`url(#${p}gr)`} />
      {[0, 72, 144, 216, 288].map((a) => (
        <ellipse key={a} cx="24" cy="12.5" rx="6.6" ry="8.6" fill={`url(#${p}l)`} transform={`rotate(${a} 24 23)`} />
      ))}
      <circle cx="24" cy="23" r="5" fill={`url(#${p}g)`} />
      <circle cx="22.6" cy="21.6" r="1.6" fill="#fff" opacity=".6" />
    </>
  ),
  job: (p) => (
    <>
      {shadow}
      <path d="M17 13v-2.5a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3V13" stroke="#14295a" strokeWidth="2.6" fill="none" />
      <rect x="4" y="13" width="40" height="28" rx="5" fill={`url(#${p}n)`} />
      <path d="M4 24c13 4 27 4 40 0" stroke="#0b1d44" strokeWidth="1.2" fill="none" />
      <path d="M7 15.5h34" stroke="#fff" strokeOpacity=".3" strokeLinecap="round" />
      <rect x="20" y="22" width="8" height="7" rx="1.8" fill={`url(#${p}g)`} />
    </>
  ),
  business: (p) => (
    <>
      {shadow}
      <rect x="4" y="21" width="12" height="20" rx="2" fill="#7f97c4" />
      <rect x="14" y="6" width="19" height="35" rx="2.5" fill={`url(#${p}n)`} />
      {[0, 1, 2, 3, 4].map((r) => [0, 1].map((c) => <rect key={`${r}${c}`} x={18 + c * 7} y={10 + r * 5.6} width="4" height="3.4" rx=".8" fill="#dfe7f3" opacity=".9" />))}
      {[0, 1, 2].map((r) => <rect key={r} x="7" y={25 + r * 5} width="6" height="2.6" rx=".8" fill="#eef3fb" />)}
      <rect x="21.5" y="35" width="4" height="6" rx="1" fill={`url(#${p}g)`} />
      <rect x="40" y="32" width="2" height="9" fill="#8a6b3f" />
      <circle cx="41" cy="28" r="6" fill={`url(#${p}gr)`} />
    </>
  ),
}

export function QuickIcon({ k, size = 40 }: { k: MenuKey; size?: number }) {
  const p = `qi-${k}-`
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden>
      <Defs p={p} />
      {ICONS[k](p)}
    </svg>
  )
}
