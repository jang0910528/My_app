import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter, NavLink, Route, Routes } from 'react-router-dom'
import '../index.css'
import { Button, Field, Select } from '../components/ui'
import { resetDemo, useStore } from '../lib/store'
import type { Staff } from '../lib/types'
import Dashboard from './Dashboard'
import Import from './Import'
import { Content, Members, Settlements } from './Ops'
import Pricing from './Pricing'
import { Applications, Consultations } from './Sales'
import { canSee, StaffCtx } from './shared'
import Suppliers from './Suppliers'
import Vehicles from './Vehicles'

const STAFF_KEY = 'dasita-admin-staff'

function Login({ onLogin }: { onLogin: (s: Staff) => void }) {
  const staff = useStore((d) => d.staff)
  const [id, setId] = useState(staff[0].id)
  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
        <img src="../logo.png" alt="다시타" className="h-10 w-auto" /><p className="mt-1 text-lg font-bold text-slate-700">관리자</p>
        <p className="mt-1 text-sm text-slate-500">체험 모드: 계정을 골라 역할별 화면을 확인하세요.</p>
        <div className="mt-5 space-y-3">
          <Field label="계정">
            <Select value={id} onChange={(e) => setId(e.target.value)}>{staff.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.role})</option>)}</Select>
          </Field>
          <Button className="w-full" size="lg" onClick={() => { localStorage.setItem(STAFF_KEY, id); onLogin(staff.find((s) => s.id === id)!) }}>로그인</Button>
          <p className="text-xs text-slate-400">운영 환경에서는 직원별 계정·비밀번호와 2단계 인증을 씁니다.</p>
        </div>
      </div>
    </div>
  )
}

function Admin() {
  const staffList = useStore((d) => d.staff)
  const [me, setMe] = useState<Staff | null>(() => staffList.find((s) => s.id === localStorage.getItem(STAFF_KEY)) ?? null)
  const badge = useStore((d) => ({ consult: d.consultations.filter((c) => c.status === '접수').length, apps: d.applications.filter((a) => ['신청접수', '공급사전달', '공급사심사', '승인', '공급사계약'].includes(a.status)).length }))
  if (!me) return <Login onLogin={setMe} />

  const menu = [
    { to: '/', label: '대시보드', show: true },
    { to: '/applications', label: '렌트 신청 · 진행', show: true, n: badge.apps },
    { to: '/consultations', label: '상담 신청', show: true, n: badge.consult },
    { to: '/vehicles', label: '차량 관리', show: true },
    { to: '/import', label: '엑셀 일괄 등록', show: canSee(me.role, 'supplier') },
    { to: '/suppliers', label: '공급사 · 조건 정책', show: canSee(me.role, 'supplier') },
    { to: '/pricing', label: '가격 · 프로모션', show: canSee(me.role, 'cost') },
    { to: '/settlements', label: '중개 수수료 정산', show: canSee(me.role, 'settlement') },
    { to: '/members', label: '회원 · 문의', show: canSee(me.role, 'members') },
    { to: '/content', label: '배너 · 공지 · 푸시', show: canSee(me.role, 'content') },
  ].filter((m) => m.show)

  return (
    <StaffCtx.Provider value={me}>
      <div className="flex min-h-screen">
        <aside className="sticky top-0 hidden h-screen w-56 shrink-0 flex-col border-r border-slate-200 bg-white p-3 md:flex">
          <div className="flex items-end gap-1.5 px-3 py-2"><img src="../logo.png" alt="다시타" className="h-8 w-auto" /><span className="text-sm font-semibold text-slate-400">관리자</span></div>
          <nav className="mt-2 flex-1 space-y-0.5">
            {menu.map((m) => (
              <NavLink key={m.to} to={m.to} end={m.to === '/'} className={({ isActive }) => `flex items-center justify-between rounded-xl px-3 py-2 text-sm font-medium ${isActive ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-50'}`}>
                {m.label}
                {!!m.n && <span className="rounded-full bg-accent-500 px-1.5 text-[11px] font-bold text-white">{m.n}</span>}
              </NavLink>
            ))}
          </nav>
          <div className="border-t border-slate-100 px-3 pt-3 text-xs text-slate-500">
            <p className="font-semibold text-slate-700">{me.name}</p>
            <p>{me.role}</p>
            <div className="mt-2 flex gap-3">
              <button onClick={() => { localStorage.removeItem(STAFF_KEY); setMe(null) }} className="underline">로그아웃</button>
              <button onClick={() => { if (confirm('체험 데이터를 초기화할까요?')) resetDemo() }} className="underline">데이터 초기화</button>
            </div>
            <a href="../" className="mt-2 block underline">고객 앱 열기</a>
          </div>
        </aside>
        <div className="min-w-0 flex-1">
          <div className="no-scrollbar flex gap-1 overflow-x-auto border-b border-slate-200 bg-white p-2 md:hidden">
            {menu.map((m) => <NavLink key={m.to} to={m.to} end={m.to === '/'} className={({ isActive }) => `shrink-0 rounded-lg px-3 py-1.5 text-sm ${isActive ? 'bg-brand-50 font-semibold text-brand-700' : 'text-slate-600'}`}>{m.label}</NavLink>)}
          </div>
          <main className="mx-auto max-w-7xl p-4 md:p-8">
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/applications" element={<Applications />} />
              <Route path="/consultations" element={<Consultations />} />
              <Route path="/vehicles" element={<Vehicles />} />
              {canSee(me.role, 'supplier') && <Route path="/import" element={<Import />} />}
              {canSee(me.role, 'supplier') && <Route path="/suppliers" element={<Suppliers />} />}
              {canSee(me.role, 'cost') && <Route path="/pricing" element={<Pricing />} />}
              {canSee(me.role, 'settlement') && <Route path="/settlements" element={<Settlements />} />}
              <Route path="/members" element={<Members />} />
              {canSee(me.role, 'content') && <Route path="/content" element={<Content />} />}
              <Route path="*" element={<Dashboard />} />
            </Routes>
          </main>
        </div>
      </div>
    </StaffCtx.Provider>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HashRouter>
      <Admin />
    </HashRouter>
  </StrictMode>,
)
