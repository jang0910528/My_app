export function formatDate(iso: string) {
  const d = new Date(iso)
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`
}

const WEEK = ['일', '월', '화', '수', '목', '금', '토']
export function formatDateTime(iso: string) {
  const d = new Date(iso)
  const h = d.getHours()
  const m = String(d.getMinutes()).padStart(2, '0')
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${WEEK[d.getDay()]}) ${h < 12 ? '오전' : '오후'} ${h % 12 || 12}:${m}`
}

export function dday(iso: string) {
  const a = new Date(iso)
  a.setHours(0, 0, 0, 0)
  const b = new Date()
  b.setHours(0, 0, 0, 0)
  const n = Math.round((a.getTime() - b.getTime()) / 86400000)
  return n === 0 ? 'D-DAY' : n > 0 ? `D-${n}` : `종료`
}

export const won = (n: number) => n.toLocaleString('ko-KR') + '원'

export const telHref = (phone: string) => 'tel:' + phone.replace(/[^0-9+]/g, '')
export const smsHref = (phone: string) => 'sms:' + phone.replace(/[^0-9+]/g, '')

/** 연락처 앱에 저장할 수 있는 vCard 파일 내려받기 */
export function downloadVCard(p: { name: string; phone: string; email: string; company: string; job_title: string; cohort: number | null }) {
  const lines = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `FN:${p.name}`,
    `N:${p.name};;;;`,
    p.phone && `TEL;TYPE=CELL:${p.phone}`,
    p.email && `EMAIL:${p.email}`,
    p.company && `ORG:${p.company}`,
    p.job_title && `TITLE:${p.job_title}`,
    `NOTE:해군 OCS ${p.cohort ?? ''}기`,
    'END:VCARD',
  ].filter(Boolean)
  const blob = new Blob([lines.join('\r\n')], { type: 'text/vcard;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `${p.name}.vcf`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

/** "현역 · 대위" / "예비역 · 소령 (2015년 전역)" */
export function serviceLabel(p: { service_status?: string; rank?: string; discharge_year?: number | null }) {
  if (p.service_status === 'active') return ['현역', p.rank].filter(Boolean).join(' · ')
  const base = ['예비역', p.rank].filter(Boolean).join(' · ')
  return p.discharge_year ? `${base} (${p.discharge_year}년 전역)` : base
}

/** 최근 접속: "12.14 오후 3:20 · 2시간 전" (기록 없으면 "기록 없음") */
export function formatSeen(iso?: string | null) {
  if (!iso) return '기록 없음'
  const d = new Date(iso)
  const diff = Date.now() - d.getTime()
  const min = Math.floor(diff / 60000)
  const rel = min < 5 ? '방금 전' : min < 60 ? `${min}분 전` : min < 1440 ? `${Math.floor(min / 60)}시간 전` : `${Math.floor(min / 1440)}일 전`
  const h = d.getHours()
  const time = `${h < 12 ? '오전' : '오후'} ${h % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}`
  const date = d.getFullYear() === new Date().getFullYear() ? `${d.getMonth() + 1}.${d.getDate()}` : formatDate(iso)
  return `${date} ${time} · ${rel}`
}

/** 최근 접속순 정렬용 (기록 없으면 맨 뒤) */
export const seenTime = (iso?: string | null) => (iso ? new Date(iso).getTime() : 0)
