import { useState } from 'react'
import { Button, Card, ErrorText, Page, Toggle, useLoad } from '../components/ui'
import { CLEARED_OPTIONAL, ConsentChecks, ConsentItems, CONSENTS, hasOptionalData, ORG, PrivacyPolicy, type ConsentState } from '../components/Privacy'
import { api } from '../lib/api'
import { useAuth, useMe } from '../lib/auth'
import { formatDate } from '../lib/format'

/** 로그인했지만 아직 개인정보 동의 기록이 없는 회원(기존 회원·카카오 가입)에게 보여 주는 화면 */
export function ConsentGate() {
  const { profile, refresh } = useAuth()
  const [consent, setConsent] = useState<ConsentState>({ required: false, share: false, optional: false })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const hasData = !!profile && hasOptionalData(profile)

  async function agree() {
    setError('')
    if (!consent.required || !consent.share) return setError('[필수] 동의 항목에 모두 동의해 주세요.')
    setBusy(true)
    try {
      await api.updateMyProfile({
        privacy_agreed_at: new Date().toISOString(),
        privacy_optional: consent.optional,
        ...(consent.optional ? {} : CLEARED_OPTIONAL),
      })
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
          <h1 className="mt-0.5 text-xl font-extrabold">개인정보 수집·이용 동의</h1>
        </div>
        <div className="space-y-3 rounded-3xl bg-white p-5 shadow-xl">
          <p className="text-sm leading-relaxed text-slate-600">
            {profile?.name} 님, 동문수첩을 계속 이용하시려면 아래 개인정보 수집·이용 내용에 동의해 주세요.
          </p>
          <ConsentChecks value={consent} onChange={setConsent} />
          {hasData && !consent.optional && (
            <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-800">
              [선택] 항목에 동의하지 않으면 입력해 두신 사진·병과·지역·직장 등 선택 항목은 삭제됩니다.
            </p>
          )}
          <ErrorText>{error}</ErrorText>
          <Button onClick={agree} disabled={busy} className="w-full py-3 text-base">동의하고 계속하기</Button>
          <button onClick={() => api.signOut()} className="w-full py-1 text-sm text-slate-500">로그아웃</button>
        </div>
      </div>
    </div>
  )
}

/** 내 정보 › 개인정보 처리방침 · 동의 관리 */
export default function Privacy() {
  const me = useMe()
  const { refresh } = useAuth()
  const { data: settings } = useLoad(() => api.getSettings())
  const [error, setError] = useState('')
  const [msg, setMsg] = useState('')

  async function setOptional(on: boolean) {
    setError('')
    setMsg('')
    if (!on && hasOptionalData(me) && !confirm('선택 동의를 철회하면 사진·병과·지역·직장·소개 등 선택 항목이 삭제됩니다. 철회할까요?')) return
    try {
      await api.updateMyProfile(on ? { privacy_optional: true } : { privacy_optional: false, ...CLEARED_OPTIONAL })
      await refresh()
      setMsg(on ? '선택 항목 수집·이용에 동의했습니다.' : '선택 동의를 철회하고 선택 항목을 삭제했습니다.')
    } catch (e) {
      setError((e as Error).message)
    }
  }

  async function withdraw() {
    setError('')
    if (!confirm('회원 탈퇴하면 계정과 개인정보가 모두 삭제되며 되돌릴 수 없습니다. 탈퇴할까요?')) return
    if (!confirm('정말 탈퇴하시겠어요?')) return
    try {
      await api.deleteMyAccount()
      location.hash = '#/'
      location.reload()
    } catch (e) {
      setError((e as Error).message)
    }
  }

  return (
    <Page title="개인정보 처리방침 · 동의 관리" back>
      <Card className="space-y-2">
        <h2 className="font-bold">내 동의 현황</h2>
        <div className="space-y-1 text-sm text-slate-700">
          {CONSENTS.filter((c) => c.required).map((c) => (
            <p key={c.key} className="flex justify-between gap-2">
              <span>[필수] {c.title}</span>
              <span className="shrink-0 text-slate-500">{me.privacy_agreed_at ? `${formatDate(me.privacy_agreed_at)} 동의` : '-'}</span>
            </p>
          ))}
        </div>
        <div className="rounded-xl bg-slate-50 px-3 py-1">
          <Toggle checked={!!me.privacy_optional} onChange={setOptional} label="[선택] 선택 항목 수집·이용 동의" />
        </div>
        <ConsentItems items={CONSENTS.find((c) => c.key === 'optional')!.items} />
        <ErrorText>{error}</ErrorText>
        {msg && <p className="text-sm font-semibold text-emerald-700">{msg}</p>}
      </Card>

      <Card>
        <h2 className="mb-3 font-bold">개인정보 처리방침</h2>
        <PrivacyPolicy officer={settings?.privacy_officer} />
      </Card>

      <Card className="space-y-2">
        <h2 className="font-bold">회원 탈퇴</h2>
        <p className="text-sm text-slate-600">탈퇴하면 계정과 모든 개인정보가 즉시 삭제됩니다. 게시판에 쓴 글은 남으니, 지우고 싶은 글은 탈퇴 전에 삭제해 주세요.</p>
        <Button variant="danger" onClick={withdraw} className="w-full">회원 탈퇴</Button>
      </Card>
    </Page>
  )
}
