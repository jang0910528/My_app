import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Badge, Button, Card, Empty, Field, Icon, Input, Textarea } from '../../components/ui'
import { ago, date } from '../../lib/format'
import { createInquiry, logout, markNotificationsRead, resetDemo, useSession, useStore } from '../../lib/store'
import { ConsultSheet } from './Detail'
import { Header, Page, useLogin } from '../shared'

export default function My() {
  const user = useSession()
  const openLogin = useLogin()
  const nav = useNavigate()
  const [consult, setConsult] = useState(false)
  const unread = useStore((d) => (user ? d.notifications.filter((n) => n.userId === user.id && !n.read).length : 0))
  const counts = useStore((d) => (user ? { fav: (d.favorites[user.id] ?? []).length, apps: d.applications.filter((a) => a.userId === user.id).length } : { fav: 0, apps: 0 }))

  const menu = [
    { label: '알림함', to: '/my/notifications', badge: unread ? String(unread) : undefined },
    { label: '1:1 문의', to: '/my/inquiries' },
    { label: '공지사항', to: '/my/notices' },
    { label: '자주 묻는 질문', to: '/my/faq' },
  ]
  return (
    <>
      <Header title="마이페이지" />
      <Page className="space-y-3">
        <Card className="p-5">
          {user ? (
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-100 text-lg font-bold text-brand-700">{user.name.slice(0, 1)}</div>
              <div className="flex-1">
                <p className="font-bold">{user.name}님</p>
                <p className="text-sm text-slate-500">{user.phone} · {user.provider} 로그인</p>
              </div>
              <Button size="sm" variant="ghost" onClick={logout}>로그아웃</Button>
            </div>
          ) : (
            <div className="flex items-center justify-between">
              <div>
                <p className="font-bold">로그인이 필요해요</p>
                <p className="text-sm text-slate-500">관심 차량, 계약 신청을 이용할 수 있어요</p>
              </div>
              <Button onClick={() => openLogin()}>로그인</Button>
            </div>
          )}
          {user && (
            <div className="mt-4 grid grid-cols-2 divide-x divide-slate-100 rounded-xl bg-slate-50 text-center">
              <Link to="/favorites" className="py-3"><p className="text-xs text-slate-500">관심 차량</p><p className="font-bold">{counts.fav}</p></Link>
              <Link to="/contracts" className="py-3"><p className="text-xs text-slate-500">계약 신청</p><p className="font-bold">{counts.apps}</p></Link>
            </div>
          )}
        </Card>

        <Card className="divide-y divide-slate-100">
          {menu.map((m) => (
            <button key={m.to} onClick={() => (user || m.to.endsWith('notices') || m.to.endsWith('faq') ? nav(m.to) : openLogin())} className="flex w-full items-center justify-between px-4 py-3.5 text-left">
              <span>{m.label}</span>
              <span className="flex items-center gap-2">{m.badge && <Badge tone="amber">{m.badge}</Badge>}<Icon name="chevron" className="h-4 w-4 text-slate-400" /></span>
            </button>
          ))}
        </Card>

        <Card className="p-4">
          <p className="font-bold">고객센터</p>
          <p className="mt-1 text-sm text-slate-500">평일 09:00~18:00 (점심 12:00~13:00)</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Button variant="outline" onClick={() => setConsult(true)}><Icon name="phone" className="h-4 w-4" />전화 상담 신청</Button>
            <Button variant="outline" onClick={() => setConsult(true)}><Icon name="chat" className="h-4 w-4" />카카오톡 상담</Button>
          </div>
        </Card>

        <div className="space-y-1 pt-2 text-center text-xs text-slate-400">
          <p>체험 모드: 데이터는 이 브라우저에만 저장됩니다.</p>
          <button onClick={() => { if (confirm('체험 데이터를 처음 상태로 되돌릴까요?')) resetDemo() }} className="underline">체험 데이터 초기화</button>
          <p><a href="./admin/" className="underline">관리자 사이트 열기</a></p>
        </div>
      </Page>
      <ConsultSheet open={consult} onClose={() => setConsult(false)} />
    </>
  )
}

export function Notifications() {
  const user = useSession()
  const list = useStore((d) => (user ? d.notifications.filter((n) => n.userId === user.id) : []))
  useEffect(() => {
    if (user) markNotificationsRead()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return (
    <>
      <Header back title="알림함" />
      <Page>
        {list.length === 0 ? <Empty title="새 알림이 없어요" /> : (
          <div className="space-y-2">
            {list.map((n) => (
              <Link key={n.id} to={n.link ?? '#'} className={`block rounded-2xl p-4 ring-1 ring-slate-200/70 ${n.read ? 'bg-white' : 'bg-brand-50'}`}>
                <div className="flex justify-between gap-2"><p className="font-semibold">{n.title}</p><span className="shrink-0 text-xs text-slate-400">{ago(n.createdAt)}</span></div>
                <p className="mt-0.5 text-sm text-slate-600">{n.body}</p>
              </Link>
            ))}
          </div>
        )}
      </Page>
    </>
  )
}

export function Inquiries() {
  const user = useSession()
  const list = useStore((d) => (user ? d.inquiries.filter((i) => i.userId === user.id) : []))
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  return (
    <>
      <Header back title="1:1 문의" />
      <Page className="space-y-3">
        <Card className="p-4">
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); createInquiry(title, body); setTitle(''); setBody('') }}>
            <Field label="제목"><Input value={title} onChange={(e) => setTitle(e.target.value)} required /></Field>
            <Field label="내용"><Textarea rows={4} value={body} onChange={(e) => setBody(e.target.value)} required /></Field>
            <Button className="w-full">문의 등록</Button>
          </form>
        </Card>
        {list.map((i) => (
          <Card key={i.id} className="p-4">
            <div className="flex items-center justify-between"><p className="font-semibold">{i.title}</p>{i.answer ? <Badge tone="green">답변 완료</Badge> : <Badge>답변 대기</Badge>}</div>
            <p className="mt-1 text-sm text-slate-600">{i.body}</p>
            {i.answer && <p className="mt-2 rounded-xl bg-slate-50 p-3 text-sm text-slate-700">↳ {i.answer}</p>}
            <p className="mt-2 text-xs text-slate-400">{date(i.createdAt)}</p>
          </Card>
        ))}
      </Page>
    </>
  )
}

export function Notices() {
  const list = useStore((d) => d.notices)
  return (
    <>
      <Header back title="공지사항" />
      <Page className="space-y-2">
        {list.map((n) => (
          <details key={n.id} className="rounded-2xl bg-white p-4 ring-1 ring-slate-200/70">
            <summary className="cursor-pointer font-semibold">{n.title} <span className="ml-1 text-xs font-normal text-slate-400">{date(n.createdAt)}</span></summary>
            <p className="mt-2 text-sm text-slate-600">{n.body}</p>
          </details>
        ))}
      </Page>
    </>
  )
}

const FAQ = [
  ['중고차 장기렌트는 신차 렌트와 무엇이 다른가요?', '이미 출고된 차량을 빌리기 때문에 월 렌트료가 낮고, 대기 없이 바로 출고할 수 있습니다. 보험·자동차세가 렌트료에 포함됩니다.'],
  ['심사는 얼마나 걸리나요?', '서류 제출 후 영업일 기준 1~2일 안에 결과를 알려드립니다.'],
  ['보증금은 돌려받나요?', '계약 만기 때 차량 상태를 확인한 뒤 돌려드립니다. 손상·미납금이 있으면 차감합니다.'],
  ['중간에 해지할 수 있나요?', '가능합니다. 남은 기간 렌트료 합계의 일정 비율(차량별 상세에 표시)을 위약금으로 냅니다.'],
  ['만기 후 차량을 살 수 있나요?', '인수 가능 차량은 상세 화면에 표시된 인수금으로 살 수 있습니다.'],
  ['개인사업자·법인도 가능한가요?', '가능합니다. 렌트료는 사업 경비로 처리할 수 있어요. 상담 신청 시 알려 주세요.'],
]
export function Faq() {
  return (
    <>
      <Header back title="자주 묻는 질문" />
      <Page className="space-y-2">
        {FAQ.map(([q, a]) => (
          <details key={q} className="rounded-2xl bg-white p-4 ring-1 ring-slate-200/70">
            <summary className="cursor-pointer font-semibold">{q}</summary>
            <p className="mt-2 text-sm text-slate-600">{a}</p>
          </details>
        ))}
      </Page>
    </>
  )
}
