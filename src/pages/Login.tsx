import { useState, type FormEvent } from 'react'
import { Button, ErrorText, Field, Input, Tabs } from '../components/ui'
import { api, kakaoEnabled } from '../lib/api'
import { useAuth } from '../lib/auth'
import { formatPhone, isValidPhone, PHONE_ERROR } from '../lib/phone'
import { LINK_AFTER_LOGIN } from './KakaoStart'
import { useKakaoGo } from '../components/KakaoGuide'
import { ConsentChecks, PrivacyPolicy, type ConsentState } from '../components/Privacy'

type Mode = 'login' | 'signup' | 'reset'

export default function Login() {
  const [mode, setMode] = useState<Mode>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [cohort, setCohort] = useState('')
  const [phone, setPhone] = useState('')
  const [consent, setConsent] = useState<ConsentState>({ required: false, share: false, optional: false })
  const [showPolicy, setShowPolicy] = useState(false)
  // 만료된 재설정 링크로 들어온 경우 안내
  const [error, setError] = useState(() => {
    const m = sessionStorage.getItem('ocs-auth-error') ?? ''
    sessionStorage.removeItem('ocs-auth-error')
    return m
  })
  const [info, setInfo] = useState('')
  const [busy, setBusy] = useState(false)
  const [linking, setLinking] = useState(() => !!localStorage.getItem(LINK_AFTER_LOGIN))
  const kakao = useKakaoGo()

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setInfo('')
    setBusy(true)
    try {
      if (mode === 'login') await api.signIn(email.trim(), password)
      else if (mode === 'signup') {
        if (!name.trim() || !cohort) throw new Error('이름과 기수를 입력해 주세요.')
        if (!phone.trim()) throw new Error('휴대폰 번호를 입력해 주세요.')
        if (!isValidPhone(phone)) throw new Error(PHONE_ERROR)
        if (!consent.required || !consent.share) throw new Error('[필수] 동의 항목에 모두 동의해 주세요.')
        await api.signUp({ email: email.trim(), password, name: name.trim(), cohort: Number(cohort), phone: formatPhone(phone), privacy_optional: consent.optional })
        if (api.mode === 'supabase') setInfo('가입 신청이 접수되었습니다. 이메일로 받은 인증 링크를 눌러 주세요.')
      } else {
        await api.resetPassword(email.trim())
        setInfo('로그인 링크를 메일로 보냈어요. 메일의 링크를 누르면 내 정보에서 새 비밀번호를 정할 수 있어요.')
      }
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  async function demoLogin(who: 'admin' | 'member') {
    setError('')
    try {
      await api.signIn(`${who}@demo`, 'demo1234')
    } catch (err) {
      setError((err as Error).message)
    }
  }

  return (
    <div className="min-h-full bg-gradient-to-b from-sea-700 to-sea-600">
      <div className="mx-auto max-w-md px-5 pt-14 pb-10">
        <div className="mb-8 text-center text-white">
          <img src="./logo.png" alt="ROK NAVY OCS" className="mx-auto mb-4 h-24 w-24 rounded-full bg-white p-1 shadow-lg" />
          <p className="text-sm font-semibold text-sea-50">(사)해군OCS장교중앙회</p>
          <h1 className="mt-0.5 text-2xl font-extrabold tracking-tight">동문수첩</h1>
          <p className="mt-1 text-sm text-sea-50">동문을 찾고, 소식을 나누고, 함께 모입니다</p>
        </div>

        <div className="space-y-4 rounded-3xl bg-white p-5 shadow-xl">
          {linking && (
            <div className="rounded-2xl border border-amber-300 bg-amber-50 p-3.5 text-sm break-keep text-amber-900">
              <p className="font-bold">카카오 계정 연결 중</p>
              <p className="mt-1">기존에 쓰던 <b>이메일·비밀번호로 로그인</b>하면 카카오 계정이 자동으로 연결돼요. 다음부터는 "카카오로 시작하기"만 누르면 돼요.</p>
              <button
                onClick={() => {
                  localStorage.removeItem(LINK_AFTER_LOGIN)
                  setLinking(false)
                }}
                className="mt-2 text-xs text-amber-700 underline"
              >
                연결 취소
              </button>
            </div>
          )}
          {mode !== 'reset' && (
            <Tabs<Mode>
              value={mode}
              onChange={(m) => {
                setMode(m)
                setError('')
                setInfo('')
              }}
              items={[
                { value: 'login', label: '로그인' },
                { value: 'signup', label: '가입 신청' },
              ]}
            />
          )}
          {mode === 'reset' && (
            <>
              <h2 className="text-lg font-bold">비밀번호 찾기</h2>
              <p className="text-sm leading-relaxed text-slate-600">
                가입할 때 쓴 <b>이메일</b>을 넣으면 <b>로그인 링크</b>를 메일로 보내 드려요. 링크를 누르면 <b>내 정보 › 비밀번호 변경</b>이 열리고, 새 비밀번호로 바꾸면 돼요.
              </p>
            </>
          )}

          <form onSubmit={submit} className="space-y-3">
            {mode === 'signup' && (
              <>
                <div className="grid grid-cols-3 gap-2">
                  <div className="col-span-2">
                    <Field label="이름">
                      <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="홍길동" autoComplete="name" />
                    </Field>
                  </div>
                  <Field label="기수">
                    <Input value={cohort} onChange={(e) => setCohort(e.target.value.replace(/\D/g, ''))} placeholder="120" inputMode="numeric" />
                  </Field>
                </div>
                <Field label="휴대폰 번호 (필수)">
                  <Input value={phone} onChange={(e) => setPhone(formatPhone(e.target.value))} placeholder="010-1234-5678" inputMode="tel" autoComplete="tel" />
                </Field>
                {phone.replace(/\D/g, '').length >= 3 && !phone.replace(/\D/g, '').startsWith('010') && (
                  <p className="-mt-2 text-xs text-red-600">휴대폰 번호는 010으로 시작해야 해요.</p>
                )}
              </>
            )}
            <Field label="이메일">
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" required />
            </Field>
            {mode !== 'reset' && (
              <Field label="비밀번호" hint={mode === 'signup' ? '6자 이상' : undefined}>
                <Input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  required
                />
              </Field>
            )}
            {mode === 'signup' && (
              <div className="space-y-2">
                <ConsentChecks value={consent} onChange={setConsent} />
                <button type="button" onClick={() => setShowPolicy((v) => !v)} className="w-full text-center text-xs font-semibold text-slate-500 underline underline-offset-2">
                  {showPolicy ? '개인정보 처리방침 접기' : '개인정보 처리방침 전문 보기'}
                </button>
                {showPolicy && <div className="max-h-80 overflow-y-auto rounded-xl bg-slate-50 p-3"><PrivacyPolicy /></div>}
              </div>
            )}
            <ErrorText>{error}</ErrorText>
            {info && <p className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{info}</p>}
            <Button type="submit" disabled={busy} className="w-full py-3 text-base">
              {mode === 'login' ? '로그인' : mode === 'signup' ? '가입 신청하기' : '로그인 링크 받기'}
            </Button>
          </form>

          {kakaoEnabled && mode !== 'reset' && !linking && (
            <button
              onClick={() => kakao.go(() => api.signInWithKakao().catch((e: Error) => setError(e.message)))}
              className="w-full rounded-xl bg-[#FEE500] py-3 text-base font-semibold text-[#191919]"
            >
              <span className="inline-flex items-center gap-2">
                <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden><path fill="#191919" d="M12 3C6.48 3 2 6.5 2 10.82c0 2.8 1.88 5.25 4.7 6.63l-1 3.62c-.09.33.28.6.57.41l4.3-2.85c.47.05.95.08 1.43.08 5.52 0 10-3.5 10-7.89S17.52 3 12 3z"/></svg>
                카카오로 시작하기
              </span>
            </button>
          )}
          {kakao.sheet}

          <div className="text-center text-sm">
            {mode === 'login' && (
              <button onClick={() => setMode('reset')} className="text-slate-500 underline-offset-2 hover:underline">
                비밀번호를 잊으셨나요?
              </button>
            )}
            {mode === 'reset' && (
              <button onClick={() => setMode('login')} className="text-slate-500 hover:underline">
                ← 로그인으로 돌아가기
              </button>
            )}
          </div>
        </div>

        {api.mode === 'demo' && (
          <div className="mt-5 space-y-2 rounded-3xl bg-white/10 p-4 text-white">
            <p className="text-center text-sm font-semibold">체험해 보기</p>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="gold" onClick={() => demoLogin('admin')}>관리자로 둘러보기</Button>
              <Button variant="secondary" onClick={() => demoLogin('member')}>일반 회원으로</Button>
            </div>
            <p className="text-center text-xs text-navy-100">가입 신청을 해 본 뒤 관리자로 로그인하면 승인 과정도 볼 수 있어요.</p>
          </div>
        )}
      </div>
    </div>
  )
}

/** 비밀번호 찾기 메일의 링크로 들어왔을 때: 이 화면에서 바로 새 비밀번호를 정함
 *  (버튼을 눌러야 링크를 쓰므로, 메일 앱이 미리 열어 봐도 링크가 소모되지 않음) */
export function RecoveryConfirm({ onDone }: { onDone: () => void }) {
  const { refresh } = useAuth()
  const [pw1, setPw1] = useState('')
  const [pw2, setPw2] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [linkDead, setLinkDead] = useState(false)
  const [verified, setVerified] = useState(false)
  const [done, setDone] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (pw1.length < 6) return setError('비밀번호는 6자 이상으로 정해 주세요.')
    if (pw1 !== pw2) return setError('두 번 넣은 비밀번호가 서로 달라요.')
    setBusy(true)
    try {
      if (!verified) {
        try {
          await api.confirmRecovery?.()
          setVerified(true)
        } catch (err) {
          setLinkDead(true)
          throw err
        }
      }
      await api.changePassword(pw1)
      await refresh()
      setDone(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  function finish() {
    window.location.hash = '#/'
    onDone()
  }

  return (
    <div className="min-h-full bg-gradient-to-b from-sea-700 to-sea-600">
      <div className="mx-auto max-w-md px-5 pt-14 pb-10">
        <div className="mb-8 text-center text-white">
          <img src="./logo.png" alt="ROK NAVY OCS" className="mx-auto mb-4 h-24 w-24 rounded-full bg-white p-1 shadow-lg" />
          <p className="text-sm font-semibold text-sea-50">(사)해군OCS장교중앙회</p>
          <h1 className="mt-0.5 text-2xl font-extrabold tracking-tight">동문수첩</h1>
        </div>
        <div className="space-y-4 rounded-3xl bg-white p-5 shadow-xl">
          <h2 className="text-lg font-bold text-navy-900">새 비밀번호 정하기</h2>
          {done ? (
            <>
              <p className="rounded-xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-700">비밀번호가 바뀌었어요. 다음부터 새 비밀번호로 로그인하세요.</p>
              <Button className="w-full" onClick={finish}>동문수첩 시작하기</Button>
            </>
          ) : linkDead ? (
            <>
              <ErrorText>{error}</ErrorText>
              <Button className="w-full" onClick={onDone}>로그인 화면으로</Button>
            </>
          ) : (
            <form onSubmit={submit} className="space-y-4">
              <p className="text-sm leading-relaxed text-slate-600">앞으로 쓸 새 비밀번호를 두 번 넣어 주세요.</p>
              <Field label="새 비밀번호 (6자 이상)">
                <Input type="password" autoComplete="new-password" value={pw1} onChange={(e) => setPw1(e.target.value)} />
              </Field>
              <Field label="새 비밀번호 한 번 더">
                <Input type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
              </Field>
              <ErrorText>{error}</ErrorText>
              <Button type="submit" className="w-full" disabled={busy}>{busy ? '저장 중…' : '새 비밀번호 저장'}</Button>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
