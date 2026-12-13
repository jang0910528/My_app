export const won = (n: number) => `${Math.round(n).toLocaleString('ko-KR')}원`

/** 월 렌트료처럼 큰 금액을 "45.2만 원" 형태로 */
export const manwon = (n: number) => {
  const m = n / 10000
  return `${m >= 100 ? Math.round(m).toLocaleString('ko-KR') : (Math.round(m * 10) / 10).toLocaleString('ko-KR')}만 원`
}

export const km = (n: number) => `${n.toLocaleString('ko-KR')}km`
export const kmShort = (n: number) => (n >= 10000 ? `${(n / 10000).toLocaleString('ko-KR')}만km` : `${n.toLocaleString('ko-KR')}km`)

export const date = (iso: string) => {
  const d = new Date(iso)
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`
}

export const dateTime = (iso: string) => {
  const d = new Date(iso)
  return `${date(iso)} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

export const ago = (iso: string) => {
  const s = (Date.now() - new Date(iso).getTime()) / 1000
  if (s < 60) return '방금'
  if (s < 3600) return `${Math.floor(s / 60)}분 전`
  if (s < 86400) return `${Math.floor(s / 3600)}시간 전`
  return `${Math.floor(s / 86400)}일 전`
}

export const regLabel = (ym: string) => `${ym.slice(2, 4)}년 ${Number(ym.slice(5, 7))}월`
