import { useState } from 'react'
import { Button, Card, ErrorText, Field, Input } from '../components/ui'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'

function check(next: string, again: string) {
  if (next.length < 6) return '새 비밀번호는 6자 이상으로 넣어 주세요.'
  if (next !== again) return '새 비밀번호가 서로 달라요. 다시 확인해 주세요.'
  return ''
}

/** 내 정보: 비밀번호 변경 */
export function ChangePasswordCard() {
  const { mustSetPassword: temp, refresh } = useAuth()
  const [open, setOpen] = useState(!!temp)
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [again, setAgain] = useState('')
  const [error, setError] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  async function save() {
    setMsg('')
    if (!temp && !current) return setError('지금 쓰는 비밀번호를 넣어 주세요.')
    const bad = check(next, again)
    if (bad) return setError(bad)
    setError('')
    setBusy(true)
    try {
      await api.changePassword(next, temp ? undefined : current)
      setCurrent('')
      setNext('')
      setAgain('')
      setMsg('비밀번호를 바꿨어요. 다음 로그인부터 새 비밀번호를 쓰세요.')
      setOpen(false)
      if (temp) await refresh()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className={`space-y-3 ${temp ? 'ring-2 ring-gold-400' : ''}`}>
      <div className="flex items-center justify-between">
        <h2 className="font-bold">비밀번호 변경</h2>
        {!open && !temp && <Button variant="secondary" className="px-3 py-1.5 text-xs" onClick={() => { setOpen(true); setMsg('') }}>바꾸기</Button>}
      </div>
      {msg && <p className="text-sm font-semibold text-emerald-700">{msg}</p>}
      {temp && (
        <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm leading-relaxed text-amber-800">
          <b>임시 비밀번호</b>로 로그인하셨어요. 앞으로 쓸 <b>새 비밀번호</b>로 바꿔 주세요.
        </p>
      )}
      {(open || temp) && (
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void save() }}>
          {!temp && (
            <Field label="지금 비밀번호">
              <Input type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
            </Field>
          )}
          <Field label="새 비밀번호 (6자 이상)">
            <Input type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />
          </Field>
          <Field label="새 비밀번호 한 번 더">
            <Input type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} />
          </Field>
          <ErrorText>{error}</ErrorText>
          <div className="grid grid-cols-2 gap-2">
            {!temp && <Button type="button" variant="ghost" onClick={() => { setOpen(false); setError('') }}>취소</Button>}
            <Button type="submit" disabled={busy} className={temp ? 'col-span-2' : ''}>{busy ? '저장 중…' : '새 비밀번호 저장'}</Button>
          </div>
        </form>
      )}
    </Card>
  )
}
