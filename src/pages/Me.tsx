import { useEffect, useState } from 'react'
import { ChangePasswordCard } from './Password'
import { Link, useSearchParams } from 'react-router-dom'
import { Avatar, Badge, Button, Card, dropLoadCache, ErrorText, Field, Icon, Input, Page, Select, Textarea, Toggle } from '../components/ui'
import { hasBasicInfo } from '../lib/basicInfo'
import { api, kakaoEnabled } from '../lib/api'
import { formatPhone, isValidPhone, PHONE_ERROR } from '../lib/phone'
import { useAuth, useMe } from '../lib/auth'
import { resetDemo } from '../lib/demoApi'
import { resizeImage } from '../lib/image'
import { EXEC_TITLES, RANKS, type ProfileUpdate } from '../lib/types'
import { serviceLabel } from '../lib/format'
import { hasOptionalData } from '../components/Privacy'
import { KAKAO_OK, useKakaoGo } from '../components/KakaoGuide'

const BRANCHES = ['함정', '항공', '정보', '정보통신', '보급', '조함', '병기', '재정', '공병', '헌병', '정훈', '법무', '의무', '군종', '해병', '기타']
const REGIONS = ['서울', '경기', '인천', '강원', '대전', '세종', '충북', '충남', '부산', '대구', '울산', '광주', '경북', '경남', '전북', '전남', '제주', '해외']

export default function Me() {
  const me = useMe()
  const { refresh, mustSetPassword } = useAuth()
  // 비밀번호 찾기·임시 비밀번호로 들어왔으면 변경 칸을 맨 위에 (저장 후에도 그 자리에 두어 완료 문구가 보이게)
  const [pwOnTop] = useState(!!mustSetPassword)
  const basicMissing = !hasBasicInfo(me)
  // 안내 팝업의 '내 정보 등록하기'로 들어오면 프로필 수정 칸으로 바로 이동
  const [params] = useSearchParams()
  useEffect(() => {
    if (params.get('basic')) setTimeout(() => document.getElementById('profile-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 150)
  }, [params])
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
    service_status: me.service_status ?? 'reserve',
    rank: me.rank ?? '',
    discharge_year: me.discharge_year ?? null,
    exec_title: me.exec_title ?? '',
    exec_duty: me.exec_duty ?? '',
  })
  const [isExec, setIsExec] = useState(!!me.exec_title)
  const [msg, setMsg] = useState('')
  const [error, setError] = useState('')
  const [photoBusy, setPhotoBusy] = useState(false)

  /** 선택 항목을 넣으려는데 선택 동의가 없으면 먼저 동의를 받음 */
  async function ensureOptionalConsent(): Promise<boolean> {
    if (me.privacy_optional) return true
    if (!confirm('사진·병과·지역·직장·소개 등은 [선택] 개인정보 수집·이용 동의가 필요합니다.\n(사)해군OCS장교중앙회가 동문 찾기·교류 목적으로 탈퇴 또는 철회 시까지 보관합니다.\n동의하시겠어요?')) return false
    await api.updateMyProfile({ privacy_optional: true })
    return true
  }

  async function changePhoto(file: File | undefined) {
    if (!file) return
    setError('')
    if (!(await ensureOptionalConsent())) return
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
      if (isExec && !form.exec_title?.trim()) throw new Error('집행부 직책을 입력해 주세요.')
      // 휴대폰 번호를 바꿨을 때는 010으로 시작하는 번호인지 확인
      if ((form.phone ?? '') !== (me.phone ?? '') && !isValidPhone(form.phone ?? '')) throw new Error(PHONE_ERROR)
      const patch = { ...form, exec_title: isExec ? form.exec_title!.trim() : '', exec_duty: isExec ? (form.exec_duty ?? '').trim() : '' }
      if (hasOptionalData(patch) && !(await ensureOptionalConsent())) throw new Error('선택 항목(병과·지역·직장·소개 등)을 비우거나 선택 동의 후 저장해 주세요.')
      await api.updateMyProfile(patch.service_status === 'active' ? { ...patch, company: '', job_title: '', discharge_year: null } : patch)
      const wasMissing = basicMissing
      await refresh()
      // 기본정보를 막 채웠으면, 이름·기수만 받아 두었던 동문 목록을 새로 받게 함
      if (wasMissing) {
        dropLoadCache('members')
        dropLoadCache('home')
      }
      setMsg(wasMissing && hasBasicInfo({ ...me, ...patch }) ? '저장했습니다. 이제 다른 동문의 상세정보를 볼 수 있어요.' : '저장했습니다.')
    } catch (e) {
      setError((e as Error).message)
    }
  }

  return (
    <Page title="내 정보">
      {pwOnTop && <ChangePasswordCard />}
      <Card className="flex items-center gap-3">
        <label className="relative shrink-0 cursor-pointer" title="프로필 사진 바꾸기">
          <Avatar name={me.name} src={me.avatar} size={64} />
          <span className="absolute -right-1 -bottom-1 flex h-7 w-7 items-center justify-center rounded-full bg-navy-900 text-white ring-2 ring-white">
            <Icon name="camera" size={15} />
          </span>
          <input type="file" accept="image/*" className="hidden" disabled={photoBusy} onChange={(e) => { changePhoto(e.target.files?.[0]); e.target.value = '' }} />
        </label>
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-lg font-bold">
            <span className="whitespace-nowrap">{me.name}</span> {me.exec_title && <Badge>{me.exec_title}</Badge>} {me.role !== 'member' && <Badge tone="gold">{me.role === 'admin' ? '관리자' : '운영자'}</Badge>}
          </p>
          <p className="text-sm break-keep text-slate-500">해군 OCS {me.cohort}기{(me.rank || me.service_status === 'active') && ` · ${serviceLabel(me)}`}</p>
          <p className="text-xs text-slate-400">
            {photoBusy ? '사진 올리는 중…' : '사진을 눌러 프로필 사진 등록'}
            {me.avatar && !photoBusy && (
              <button className="ml-2 text-red-500" onClick={async () => { await api.updateMyProfile({ avatar: '' }); await refresh() }}>삭제</button>
            )}
          </p>
          <Link to={`/members/${me.id}`} className="mt-1 inline-block text-xs font-semibold text-navy-600">동문에게 보이는 모습 ›</Link>
        </div>
      </Card>

      <Card className="divide-y divide-slate-100 p-0">
        {me.role === 'admin' && <MenuLink to="/admin" icon="shield" label="관리자 메뉴" highlight />}
        {me.role === 'operator' && <MenuLink to="/admin" icon="shield" label="승인·회비 관리 (운영자)" highlight />}
        {me.role === 'admin' && (
          <a href="./admin/" className="flex items-center gap-3 px-4 py-3.5 text-slate-700">
            <span className="text-navy-600"><Icon name="shield" /></span>
            <span className="flex-1">관리자 사이트 <span className="text-xs text-slate-400">(PC·태블릿용)</span></span>
            <span className="text-slate-300"><Icon name="chevron" size={18} /></span>
          </a>
        )}
        <MenuLink to="/notifications" icon="bell" label="알림함 · 푸시 알림 설정" />
        <MenuLink to="/install" icon="phone" label="앱 설치 방법 (홈 화면에 추가)" />
        <MenuLink to="/dues" icon="won" label="회비 납부 참여·현황" />
        <MenuLink to="/privacy" icon="shield" label="개인정보 처리방침 · 동의 관리 · 탈퇴" />
      </Card>

      <div id="profile-form" className="scroll-mt-16" />
      <Card className={`space-y-3 ${basicMissing ? 'ring-2 ring-gold-400' : ''}`}>
        <h2 className="font-bold">프로필 수정</h2>
        {basicMissing && (
          <div className="space-y-1 rounded-xl bg-amber-50 px-3 py-2 text-sm leading-relaxed break-keep text-pretty text-amber-900">
            <p>
              <b>기본정보(<span className="whitespace-nowrap">이름·기수·병과·지역·</span><span className="whitespace-nowrap">현역/예비역</span>)</b>를 등록하면 다른 동문의 상세정보를 볼 수 있어요.
              서로 정보를 나누는 동문수첩이에요.
            </p>
            <p className="text-xs text-amber-800">직장·연락처·사진 등은 선택이고, 공개 여부는 아래에서 직접 정할 수 있어요.</p>
          </div>
        )}
        <div className="grid grid-cols-3 gap-2">
          <div className="col-span-2">
            <Field label="이름 (필수)"><Input value={form.name ?? ''} onChange={(e) => set('name', e.target.value)} /></Field>
          </div>
          <Field label="기수 (필수)">
            <Input value={form.cohort ?? ''} inputMode="numeric" onChange={(e) => set('cohort', e.target.value ? Number(e.target.value.replace(/\D/g, '')) : null)} />
          </Field>
        </div>
        <Field label="회원 구분">
          <div className="grid grid-cols-2 gap-2">
            {[false, true].map((v) => (
              <button
                key={String(v)}
                type="button"
                onClick={() => setIsExec(v)}
                className={`rounded-xl py-2.5 text-[15px] font-bold ring-1 ${isExec === v ? 'bg-sea-600 text-white ring-sea-600' : 'bg-white text-slate-600 ring-slate-200'}`}
              >
                {v ? '집행부' : '일반 회원'}
              </button>
            ))}
          </div>
        </Field>
        {isExec && (
          <div className="space-y-3 rounded-xl bg-sea-50 p-3">
            <Field label="직책" hint="목록에 없으면 직접 입력하세요">
              <Input list="exec-titles-me" value={form.exec_title ?? ''} onChange={(e) => set('exec_title', e.target.value)} placeholder="예) 조직2국장" />
              <datalist id="exec-titles-me">{EXEC_TITLES.map((t) => <option key={t} value={t} />)}</datalist>
            </Field>
            <Field label="담당 역할"><Input value={form.exec_duty ?? ''} onChange={(e) => set('exec_duty', e.target.value)} placeholder="예) 지부 조직 관리 · 신입 회원 안내" /></Field>
          </div>
        )}
        <Field label="복무 구분 (필수)">
          <div className="grid grid-cols-2 gap-2">
            {(['active', 'reserve'] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => set('service_status', v)}
                className={`rounded-xl py-2.5 text-[15px] font-bold ring-1 ${form.service_status === v ? 'bg-sea-600 text-white ring-sea-600' : 'bg-white text-slate-600 ring-slate-200'}`}
              >
                {v === 'active' ? '현역' : '예비역'}
              </button>
            ))}
          </div>
        </Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label={form.service_status === 'active' ? '현재 계급' : '전역 시 계급'}>
            <Select value={form.rank ?? ''} onChange={(v) => set('rank', v)}>
              <option value="">선택</option>
              {RANKS.map((r) => <option key={r}>{r}</option>)}
            </Select>
          </Field>
          {form.service_status === 'reserve' && (
            <Field label="전역 연도">
              <Input value={form.discharge_year ?? ''} inputMode="numeric" placeholder="예) 2015" maxLength={4}
                onChange={(e) => { const v = e.target.value.replace(/\D/g, '').slice(0, 4); set('discharge_year', v ? Number(v) : null) }} />
            </Field>
          )}
        </div>
        {form.service_status === 'active' && (
          <p className="rounded-xl bg-sky-50 px-3 py-2 text-xs text-sky-800">현역은 보안상 근무부대·직책을 입력받지 않고, 동문에게는 <b>근무 지역</b>만 보여요.</p>
        )}
        <div className="grid grid-cols-2 gap-2">
          <Field label="병과 (필수)">
            <Input list="branches" value={form.branch ?? ''} onChange={(e) => set('branch', e.target.value)} />
            <datalist id="branches">{BRANCHES.map((b) => <option key={b} value={b} />)}</datalist>
          </Field>
          <Field label={form.service_status === 'active' ? '근무 지역 (필수)' : '지역 (필수)'}>
            <Input list="regions" value={form.region ?? ''} onChange={(e) => set('region', e.target.value)} />
            <datalist id="regions">{REGIONS.map((r) => <option key={r} value={r} />)}</datalist>
          </Field>
        </div>
        {form.service_status !== 'active' && (
          <div className="grid grid-cols-2 gap-2">
            <Field label="직장"><Input value={form.company ?? ''} onChange={(e) => set('company', e.target.value)} /></Field>
            <Field label="직책"><Input value={form.job_title ?? ''} onChange={(e) => set('job_title', e.target.value)} /></Field>
          </div>
        )}
        <Field label="휴대폰"><Input value={form.phone ?? ''} inputMode="tel" placeholder="010-1234-5678" onChange={(e) => set('phone', formatPhone(e.target.value))} /></Field>
        <Field label="연락용 이메일"><Input type="email" value={form.email ?? ''} onChange={(e) => set('email', e.target.value)} /></Field>
        <Field label="한 줄 소개"><Textarea value={form.bio ?? ''} onChange={(e) => set('bio', e.target.value)} rows={3} className="min-h-20" /></Field>

        <div className="rounded-xl bg-slate-50 px-3 py-1">
          <p className="pt-2 text-xs font-semibold text-slate-500">동문에게 공개 (운영진은 항상 볼 수 있어요)</p>
          <Toggle checked={!!form.show_phone} onChange={(v) => set('show_phone', v)} label="휴대폰 번호 공개" />
          <Toggle checked={!!form.show_email} onChange={(v) => set('show_email', v)} label="이메일 공개" />
          {form.service_status !== 'active' && <Toggle checked={!!form.show_company} onChange={(v) => set('show_company', v)} label="직장 공개" />}
        </div>

        <ErrorText>{error}</ErrorText>
        {msg && <p className="text-sm font-semibold text-emerald-700">{msg}</p>}
        <Button onClick={save} className="w-full py-3">저장하기</Button>
      </Card>

      {api.mode === 'supabase' && !pwOnTop && <ChangePasswordCard />}

      {kakaoEnabled && <KakaoLinkCard />}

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
      <p className="text-center text-[11px] text-slate-400">앱 버전 {__BUILD__}</p>
    </Page>
  )
}

function MenuLink({ to, icon, label, highlight }: { to: string; icon: 'shield' | 'chat' | 'won' | 'book' | 'bell' | 'store' | 'phone'; label: string; highlight?: boolean }) {
  return (
    <Link to={to} className={`flex items-center gap-3 px-4 py-3.5 ${highlight ? 'font-bold text-navy-900' : 'text-slate-700'}`}>
      <span className={highlight ? 'text-gold-500' : 'text-navy-600'}><Icon name={icon} /></span>
      <span className="flex-1">{label}</span>
      <span className="text-slate-300"><Icon name="chevron" size={18} /></span>
    </Link>
  )
}

// 간편 로그인: 이메일 계정에 카카오 계정을 연결하면 다음부터 카카오로 바로 로그인
function KakaoLinkCard() {
  const [m, setM] = useState<{ kakao: boolean; email: boolean } | null>(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const kakao = useKakaoGo()
  useEffect(() => {
    api.loginMethods().then(setM).catch(() => setM({ kakao: false, email: true }))
  }, [])
  if (!m) return null
  async function run(f: () => Promise<void>) {
    setErr('')
    setBusy(true)
    try {
      await f()
      setM(await api.loginMethods())
    } catch (e) {
      setErr((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <Card className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-bold text-navy-900">간편 로그인</h2>
        {m.kakao && <Badge tone="green">카카오 연결됨</Badge>}
      </div>
      {m.kakao ? (
        <>
          <p className="text-sm text-slate-600">"카카오로 시작하기"로 바로 로그인할 수 있어요.{m.email && ' 이메일·비밀번호 로그인도 그대로 쓸 수 있어요.'}</p>
          {m.email && (
            <button
              disabled={busy}
              onClick={() => confirm('카카오 연결을 해제할까요? 이후엔 이메일·비밀번호로만 로그인돼요.') && run(async () => { await api.unlinkKakao(); localStorage.removeItem(KAKAO_OK) })}
              className="text-sm text-slate-500 underline"
            >
              연결 해제
            </button>
          )}
        </>
      ) : (
        <>
          <p className="text-sm text-slate-600">카카오 계정을 연결하면 다음부터 비밀번호 없이 "카카오로 시작하기"로 로그인할 수 있어요.</p>
          <button
            disabled={busy}
            onClick={() => kakao.go(() => run(() => api.linkKakao()))}
            className="w-full rounded-xl bg-[#FEE500] py-3 text-base font-semibold text-[#191919] disabled:opacity-60"
          >
            카카오 계정 연결
          </button>
        </>
      )}
      <ErrorText>{err}</ErrorText>
      {kakao.sheet}
    </Card>
  )
}
