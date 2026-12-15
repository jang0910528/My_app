import { useState } from 'react'
import { Button, ErrorText, Field, Input } from '../components/ui'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { formatPhone, isValidPhone, PHONE_ERROR } from '../lib/phone'

export const LINK_AFTER_LOGIN = 'ocs-link-kakao'

/** 카카오로 처음 들어온 사람: 기존 이메일 회원인지, 처음 가입인지 먼저 물어봄
 *  (기존 회원이 새 계정을 하나 더 만들어 계정이 갈라지는 일을 막음) */
export default function KakaoStart() {
  const { profile, refresh } = useAuth()
  const [step, setStep] = useState<'choose' | 'existing' | 'new'>('choose')
  const [name, setName] = useState('') // 카카오 닉네임은 쓰지 않고 실명을 직접 입력
  const [cohort, setCohort] = useState('')
  const [phone, setPhone] = useState('')
  const [hint, setHint] = useState<string | null>(null)
  const [ignoreHint, setIgnoreHint] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function goExisting() {
    setBusy(true)
    setError('')
    try {
      localStorage.setItem(LINK_AFTER_LOGIN, '1')
      await api.discardKakaoTemp()
      await refresh()
    } catch (e) {
      localStorage.removeItem(LINK_AFTER_LOGIN)
      setError((e as Error).message)
      setBusy(false)
    }
  }

  async function submitNew() {
    setError('')
    if (!name.trim() || !cohort) return setError('이름과 기수를 입력해 주세요.')
    if (!isValidPhone(phone)) return setError(PHONE_ERROR)
    setBusy(true)
    try {
      if (!ignoreHint) {
        const h = await api.existingAccountHint(formatPhone(phone))
        if (h) {
          setHint(h)
          setBusy(false)
          return
        }
      }
      await api.updateMyProfile({ name: name.trim(), cohort: Number(cohort), phone: formatPhone(phone) })
      await refresh()
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }

  return (
    <div className="min-h-full bg-gradient-to-b from-sea-700 to-sea-600">
      <div className="mx-auto max-w-md px-5 pt-12 pb-10">
        <div className="mb-6 text-center text-white">
          <img src="./logo.png" alt="" className="mx-auto mb-3 h-16 w-16 rounded-full bg-white p-1 shadow-lg" />
          <h1 className="text-xl font-extrabold">카카오 계정으로 오셨어요</h1>
          <p className="mt-1 text-sm break-keep text-sea-50">동문수첩을 처음 쓰시는지, 이메일로 가입한 적이 있는지 알려 주세요.</p>
        </div>

        <div className="space-y-3 rounded-3xl bg-white p-5 shadow-xl">
          {step === 'choose' && (
            <>
              <button onClick={() => setStep('existing')} className="w-full rounded-2xl bg-navy-50 p-4 text-left ring-1 ring-navy-100">
                <p className="font-bold text-navy-900">이메일로 가입한 적이 있어요</p>
                <p className="mt-1 text-sm break-keep text-slate-600">기존 계정에 카카오를 연결해요. 내 정보·회비·글이 그대로 유지돼요.</p>
              </button>
              <button onClick={() => setStep('new')} className="w-full rounded-2xl bg-white p-4 text-left ring-1 ring-slate-200">
                <p className="font-bold text-slate-900">처음 가입해요</p>
                <p className="mt-1 text-sm break-keep text-slate-600">이름·기수·연락처를 넣고 가입 신청해요. 관리자 승인 후 이용할 수 있어요.</p>
              </button>
            </>
          )}

          {step === 'existing' && (
            <>
              <h2 className="text-lg font-bold">기존 계정에 카카오 연결</h2>
              <ol className="list-decimal space-y-1.5 pl-5 text-sm leading-relaxed break-keep text-slate-700">
                <li>다음 화면에서 <b>원래 쓰던 이메일·비밀번호로 로그인</b>해 주세요.</li>
                <li>로그인하면 카카오 화면이 잠깐 열렸다가 <b>자동으로 연결</b>돼요.</li>
                <li>다음부터는 <b>카카오로 시작하기</b>만 누르면 돼요.</li>
              </ol>
              <p className="rounded-xl bg-slate-50 px-3 py-2 text-xs leading-relaxed break-keep text-slate-500">비밀번호가 기억나지 않으면 다음 화면의 "비밀번호를 잊으셨나요?"를 눌러 주세요.</p>
              <ErrorText>{error}</ErrorText>
              <Button className="w-full py-3" disabled={busy} onClick={goExisting}>{busy ? '잠시만요…' : '이메일로 로그인하러 가기'}</Button>
              <button onClick={() => setStep('choose')} className="w-full py-1 text-sm text-slate-500">← 뒤로</button>
            </>
          )}

          {step === 'new' && (
            <>
              <h2 className="text-lg font-bold">가입 정보 입력</h2>
              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <Field label="이름"><Input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" placeholder="실명" /></Field>
                </div>
                <Field label="기수"><Input value={cohort} inputMode="numeric" onChange={(e) => setCohort(e.target.value.replace(/\D/g, ''))} placeholder="예) 112" /></Field>
              </div>
              <Field label="휴대폰 번호" hint="동문 확인과 연락에 쓰여요.">
                <Input value={phone} inputMode="tel" autoComplete="tel" onChange={(e) => { setPhone(formatPhone(e.target.value)); setHint(null); setIgnoreHint(false) }} placeholder="010-0000-0000" />
              </Field>

              {hint && !ignoreHint && (
                <div className="space-y-2 rounded-2xl bg-amber-50 p-4 text-sm break-keep text-amber-900 ring-1 ring-amber-200">
                  <p><b>이 번호로 이미 가입된 계정이 있어요.</b><br />({hint})</p>
                  <p>본인 계정이라면 새로 가입하지 말고, 그 계정으로 로그인해서 카카오를 연결해 주세요.</p>
                  <Button className="w-full" onClick={() => setStep('existing')}>기존 계정에 연결하기</Button>
                  <button onClick={() => setIgnoreHint(true)} className="w-full py-1 text-xs text-amber-700 underline">제 계정이 아니에요. 새로 가입할게요</button>
                </div>
              )}

              <ErrorText>{error}</ErrorText>
              {(!hint || ignoreHint) && <Button className="w-full py-3" disabled={busy} onClick={submitNew}>{busy ? '확인 중…' : '다음'}</Button>}
              <button onClick={() => setStep('choose')} className="w-full py-1 text-sm text-slate-500">← 뒤로</button>
            </>
          )}

          <button onClick={() => api.signOut()} className="w-full pt-1 text-xs text-slate-400">로그아웃</button>
        </div>
      </div>
    </div>
  )
}
