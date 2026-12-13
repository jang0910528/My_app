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
      // 안내('…로그인하셨어요')가 먼저 사라진 뒤 완료 문구가 보이도록 순서 맞춤
      if (temp) await refresh()
      setMsg('비밀번호를 바꿨어요. 다음 로그인부터 새 비밀번호를 쓰세요.')
      setOpen(false)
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
          비밀번호 찾기(또는 임시 비밀번호)로 로그인하셨어요. 앞으로 쓸 <b>새 비밀번호</b>를 정해 주세요.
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

/** 관리자: 회원 임시 비밀번호 발급 (PC 관리자 사이트 회원 수정 창) */
export function TempPasswordBox({ memberId, name }: { memberId: string; name: string }) {
  const [pw, setPw] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function issue() {
    if (!confirm(`${name} 님의 비밀번호를 임시 비밀번호로 바꿀까요?\n지금 비밀번호는 더 이상 쓸 수 없게 돼요.`)) return
    setError('')
    setBusy(true)
    try {
      setPw(await api.adminResetPassword(memberId))
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-2 rounded-xl bg-slate-50 p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold">비밀번호를 잊은 회원</p>
        {!pw && <Button variant="secondary" className="px-3 py-1.5 text-xs" onClick={issue} disabled={busy}>{busy ? '만드는 중…' : '임시 비밀번호 발급'}</Button>}
      </div>
      {pw ? (
        <>
          <p className="rounded-lg bg-white py-2.5 text-center font-mono text-xl font-bold tracking-widest text-navy-900 select-all">{pw}</p>
          <div className="flex items-center gap-2">
            <p className="flex-1 text-xs leading-relaxed text-slate-500">본인에게 전화·문자로 알려 주세요. 이 창을 닫으면 다시 볼 수 없어요. 로그인하면 내 정보에서 새 비밀번호를 정하게 돼요.</p>
            <Button variant="secondary" className="shrink-0 px-3 py-1.5 text-xs" onClick={() => navigator.clipboard?.writeText(pw)}>복사</Button>
          </div>
        </>
      ) : (
        <p className="text-xs text-slate-500">메일로 비밀번호를 찾지 못한 회원에게 임시 비밀번호를 만들어 줄 수 있어요.</p>
      )}
      <ErrorText>{error}</ErrorText>
    </div>
  )
}
