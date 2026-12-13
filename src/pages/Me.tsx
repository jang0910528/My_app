import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Avatar, Badge, Button, Card, ErrorText, Field, Icon, Input, Page, Textarea, Toggle } from '../components/ui'
import { api } from '../lib/api'
import { useAuth, useMe } from '../lib/auth'
import { resetDemo } from '../lib/demoApi'
import { resizeImage } from '../lib/image'
import type { ProfileUpdate } from '../lib/types'

const BRANCHES = ['함정', '항공', '정보', '정보통신', '보급', '조함', '병기', '재정', '공병', '헌병', '정훈', '법무', '의무', '군종', '해병', '기타']
const REGIONS = ['서울', '경기', '인천', '강원', '대전', '세종', '충북', '충남', '부산', '대구', '울산', '광주', '경북', '경남', '전북', '전남', '제주', '해외']

export default function Me() {
  const me = useMe()
  const { refresh } = useAuth()
  const [form, setForm] = useState<ProfileUpdate>({
    name: me.name,
    cohort: me.cohort,
    branch: me.branch,
    region: me.region,
    company: me.company,
    job_title: me.job_title,
    phone: me.phone,
    email: me.email,
    bio: me.bio,
    show_phone: me.show_phone,
    show_email: me.show_email,
    show_company: me.show_company,
  })
  const [msg, setMsg] = useState('')
  const [error, setError] = useState('')
  const [photoBusy, setPhotoBusy] = useState(false)

  async function changePhoto(file: File | undefined) {
    if (!file) return
    setError('')
    setPhotoBusy(true)
    try {
      const avatar = await resizeImage(file)
      await api.updateMyProfile({ avatar })
      await refresh()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setPhotoBusy(false)
    }
  }
  const set = <K extends keyof ProfileUpdate>(k: K, v: ProfileUpdate[K]) => setForm((f) => ({ ...f, [k]: v }))

  async function save() {
    setError('')
    setMsg('')
    try {
      await api.updateMyProfile(form)
      await refresh()
      setMsg('저장했습니다.')
    } catch (e) {
      setError((e as Error).message)
    }
  }

  return (
    <Page title="내 정보">
      <Card className="flex items-center gap-3">
        <label className="relative cursor-pointer" title="프로필 사진 바꾸기">
          <Avatar name={me.name} src={me.avatar} size={64} />
          <span className="absolute -right-1 -bottom-1 flex h-7 w-7 items-center justify-center rounded-full bg-navy-900 text-white ring-2 ring-white">
            <Icon name="camera" size={15} />
          </span>
          <input type="file" accept="image/*" className="hidden" disabled={photoBusy} onChange={(e) => { changePhoto(e.target.files?.[0]); e.target.value = '' }} />
        </label>
        <div className="flex-1">
          <p className="flex items-center gap-1.5 text-lg font-bold">
            {me.name} {me.role === 'admin' && <Badge tone="gold">관리자</Badge>}
          </p>
          <p className="text-sm text-slate-500">해군 OCS {me.cohort}기</p>
          <p className="text-xs text-slate-400">
            {photoBusy ? '사진 올리는 중…' : '사진을 눌러 프로필 사진 등록'}
            {me.avatar && !photoBusy && (
              <button className="ml-2 text-red-500" onClick={async () => { await api.updateMyProfile({ avatar: '' }); await refresh() }}>삭제</button>
            )}
          </p>
        </div>
        <Link to={`/members/${me.id}`} className="text-xs font-semibold text-navy-600">동문에게 보이는 모습</Link>
      </Card>

      <Card className="divide-y divide-slate-100 p-0">
        {me.role === 'admin' && <MenuLink to="/admin" icon="shield" label="관리자 메뉴" highlight />}
        {me.role === 'admin' && (
          <a href="./admin/" className="flex items-center gap-3 px-4 py-3.5 text-slate-700">
            <span className="text-navy-600"><Icon name="shield" /></span>
            <span className="flex-1">관리자 사이트 <span className="text-xs text-slate-400">(PC·태블릿용)</span></span>
            <span className="text-slate-300"><Icon name="chevron" size={18} /></span>
          </a>
        )}
        <MenuLink to="/notifications" icon="bell" label="알림함 · 푸시 알림 설정" />
        <MenuLink to="/business" icon="store" label="동문 비즈니스 · 내 업체 등록" />
        <MenuLink to="/chats" icon="chat" label="기수별 단톡방" />
        <MenuLink to="/dues" icon="won" label="회비 납부 참여·현황" />
        <MenuLink to="/newsletters" icon="book" label="OCS 월 소식지" />
      </Card>

      <Card className="space-y-3">
        <h2 className="font-bold">프로필 수정</h2>
        <div className="grid grid-cols-3 gap-2">
          <div className="col-span-2">
            <Field label="이름"><Input value={form.name ?? ''} onChange={(e) => set('name', e.target.value)} /></Field>
          </div>
          <Field label="기수">
            <Input value={form.cohort ?? ''} inputMode="numeric" onChange={(e) => set('cohort', e.target.value ? Number(e.target.value.replace(/\D/g, '')) : null)} />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Field label="병과">
            <Input list="branches" value={form.branch ?? ''} onChange={(e) => set('branch', e.target.value)} />
            <datalist id="branches">{BRANCHES.map((b) => <option key={b} value={b} />)}</datalist>
          </Field>
          <Field label="지역">
            <Input list="regions" value={form.region ?? ''} onChange={(e) => set('region', e.target.value)} />
            <datalist id="regions">{REGIONS.map((r) => <option key={r} value={r} />)}</datalist>
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Field label="직장"><Input value={form.company ?? ''} onChange={(e) => set('company', e.target.value)} /></Field>
          <Field label="직책"><Input value={form.job_title ?? ''} onChange={(e) => set('job_title', e.target.value)} /></Field>
        </div>
        <Field label="휴대폰"><Input value={form.phone ?? ''} inputMode="tel" onChange={(e) => set('phone', e.target.value)} /></Field>
        <Field label="연락용 이메일"><Input type="email" value={form.email ?? ''} onChange={(e) => set('email', e.target.value)} /></Field>
        <Field label="한 줄 소개"><Textarea value={form.bio ?? ''} onChange={(e) => set('bio', e.target.value)} rows={3} className="min-h-20" /></Field>

        <div className="rounded-xl bg-slate-50 px-3 py-1">
          <p className="pt-2 text-xs font-semibold text-slate-500">동문에게 공개 (운영진은 항상 볼 수 있어요)</p>
          <Toggle checked={!!form.show_phone} onChange={(v) => set('show_phone', v)} label="휴대폰 번호 공개" />
          <Toggle checked={!!form.show_email} onChange={(v) => set('show_email', v)} label="이메일 공개" />
          <Toggle checked={!!form.show_company} onChange={(v) => set('show_company', v)} label="직장 공개" />
        </div>

        <ErrorText>{error}</ErrorText>
        {msg && <p className="text-sm font-semibold text-emerald-700">{msg}</p>}
        <Button onClick={save} className="w-full py-3">저장하기</Button>
      </Card>

      <Card className="divide-y divide-slate-100 p-0">
        <button onClick={() => api.signOut()} className="flex w-full items-center gap-3 px-4 py-3.5 text-left text-slate-700">
          <Icon name="logout" /> 로그아웃
        </button>
        {api.mode === 'demo' && (
          <button
            onClick={() => {
              resetDemo()
              location.reload()
            }}
            className="flex w-full items-center gap-3 px-4 py-3.5 text-left text-sm text-slate-500"
          >
            체험 데이터 초기화
          </button>
        )}
      </Card>
    </Page>
  )
}

function MenuLink({ to, icon, label, highlight }: { to: string; icon: 'shield' | 'chat' | 'won' | 'book' | 'bell' | 'store'; label: string; highlight?: boolean }) {
  return (
    <Link to={to} className={`flex items-center gap-3 px-4 py-3.5 ${highlight ? 'font-bold text-navy-900' : 'text-slate-700'}`}>
      <span className={highlight ? 'text-gold-500' : 'text-navy-600'}><Icon name={icon} /></span>
      <span className="flex-1">{label}</span>
      <span className="text-slate-300"><Icon name="chevron" size={18} /></span>
    </Link>
  )
}
