import { useState } from 'react'
import { Button, Card, ErrorText, Field, Input } from '../components/ui'
import { ORG } from '../components/Privacy'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'

function check(next: string, again: string) {
  if (next.length < 6) return '새 비밀번호는 6자 이상으로 넣어 주세요.'
  if (next !== again) return '새 비밀번호가 서로 달라요. 다시 확인해 주세요.'
  return ''
}

/** 재설정 링크로 들어왔거나 임시 비밀번호로 로그인했을 때: 새 비밀번호 정하기 */
export function SetPasswordScreen() {
  const { profile, refresh } = useAuth()
  const [next, setNext] = useState('')
  const [again, setAgain] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function save() {
    const bad = check(next, again)
    if (bad) return setError(bad)
    setError('')
    setBusy(true)
    try {
      await api.changePassword(next)
      await refresh()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-h-full bg-gradient-to-b from-sea-700 to-sea-600">
      <div className="mx-auto max-w-md px-5 pt-12 pb-10">
        <div className="mb-6 text-center text-white">
          <img src="./logo.png" alt="" className="mx-auto mb-3 h-16 w-16 rounded-full bg-white p-1 shadow-lg" />
          <p className="text-sm font-semibold text-sea-50">{ORG}</p>
          <h1 className="mt-0.5 text-xl font-extrabold">새 비밀번호 설정</h1>
        </div>
        <form className="space-y-3 rounded-3xl bg-white p-5 shadow-xl" onSubmit={(e) => { e.preventDefault(); void save() }}>
          <p className="text-sm leading-relaxed text-slate-600">
            {profile?.name} 님, 앞으로 로그인할 때 쓸 <b>새 비밀번호</b>를 정해 주세요.
          </p>
          <Field label="새 비밀번호 (6자 이상)">
            <Input type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />
          </Field>
          <Field label="새 비밀번호 한 번 더">
            <Input type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} />
          </Field>
          <ErrorText>{error}</ErrorText>
          <Button type="submit" disabled={busy} className="w-full py-3 text-base">{busy ? '저장 중…' : '비밀번호 저장하고 계속하기'}</Button>
          <button type="button" onClick={() => api.signOut()} className="w-full py-1 text-sm text-slate-500">로그아웃</button>
        </form>
      </div>
    </div>
  )
}

/** 내 정보: 비밀번호 변경 */
export function ChangePasswordCard() {
  const [open, setOpen] = useState(false)
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [again, setAgain] = useState('')
  const [error, setError] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  async function save() {
    setMsg('')
    if (!current) return setError('지금 쓰는 비밀번호를 넣어 주세요.')
    const bad = check(next, again)
    if (bad) return setError(bad)
    setError('')
    setBusy(true)
    try {
      await api.changePassword(next, current)
      setCurrent('')
      setNext('')
      setAgain('')
      setMsg('비밀번호를 바꿨어요. 다음 로그인부터 새 비밀번호를 쓰세요.')
      setOpen(false)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="font-bold">비밀번호 변경</h2>
        {!open && <Button variant="secondary" className="px-3 py-1.5 text-xs" onClick={() => { setOpen(true); setMsg('') }}>바꾸기</Button>}
      </div>
      {msg && <p className="text-sm font-semibold text-emerald-700">{msg}</p>}
      {open && (
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void save() }}>
          <Field label="지금 비밀번호">
            <Input type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
          </Field>
          <Field label="새 비밀번호 (6자 이상)">
            <Input type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />
          </Field>
          <Field label="새 비밀번호 한 번 더">
            <Input type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} />
          </Field>
          <ErrorText>{error}</ErrorText>
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant="ghost" onClick={() => { setOpen(false); setError('') }}>취소</Button>
            <Button type="submit" disabled={busy}>{busy ? '저장 중…' : '저장'}</Button>
          </div>
        </form>
      )}
    </Card>
  )
}
