import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { useAuth, useMe } from '../lib/auth'
import { shouldShowInstallIntro } from '../lib/install'
import { deviceSubscribed, enablePush, pushSupport } from '../lib/push'

const ASKED_KEY = 'ocs-push-asked'
export const INSTALL_CLOSED_EVENT = 'ocs-install-intro-closed'

/** 이 기기에서 아직 알림 허용을 안 했으면 한 번 물어봄
 *  - 안드로이드: 설치 안내창을 닫은 뒤
 *  - 아이폰: 홈 화면 아이콘으로 처음 열었을 때 (브라우저에서는 푸시가 안 되므로 묻지 않음) */
async function eligible() {
  if (localStorage.getItem(ASKED_KEY)) return false
  if (shouldShowInstallIntro()) return false // 설치 안내가 먼저
  const s = pushSupport()
  if (s === 'demo') return true
  if (s !== 'ok') return false
  if (Notification.permission !== 'default') return false // 이미 허용했거나 거절함
  return !(await deviceSubscribed())
}

export default function PushPrompt() {
  const me = useMe()
  const { refresh } = useAuth()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let t: ReturnType<typeof setTimeout>
    const check = () => { t = setTimeout(async () => { if (await eligible()) setOpen(true) }, 900) }
    check()
    window.addEventListener(INSTALL_CLOSED_EVENT, check)
    return () => { clearTimeout(t); window.removeEventListener(INSTALL_CLOSED_EVENT, check) }
  }, [])

  if (!open) return null
  const close = () => { localStorage.setItem(ASKED_KEY, String(Date.now())); setOpen(false) }

  async function turnOn() {
    setError('')
    setBusy(true)
    try {
      await enablePush()
      await api.updateMyProfile({ push_enabled: true })
      await refresh()
      close()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40" onClick={close}>
      <div className="pb-safe w-full max-w-md rounded-t-3xl bg-white p-5 shadow-2xl" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="알림 켜기">
        <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-slate-200" />
        <div className="mb-4 text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-sea-50 text-3xl">🔔</div>
          <p className="text-lg font-bold">알림을 받으시겠어요?</p>
          <p className="mt-1 text-sm leading-relaxed text-slate-600">
            {me.name} 님, 경조사·공지·모임 소식을<br />휴대폰 알림으로 바로 알려 드려요.
          </p>
        </div>
        <button onClick={turnOn} disabled={busy} className="w-full rounded-xl bg-sea-600 py-3 text-[15px] font-bold text-white disabled:opacity-60">
          {busy ? '켜는 중…' : '알림 켜기'}
        </button>
        <p className="mt-2 text-center text-xs text-slate-500">다음 화면에서 <b>‘허용’</b>을 눌러 주세요.</p>
        {error && <p className="mt-2 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        <button onClick={close} className="mt-2 w-full py-2.5 text-sm font-semibold text-slate-500">나중에</button>
        <p className="text-center text-xs text-slate-400">알림함 › 휴대폰 푸시 알림에서 언제든 켜고 끌 수 있어요</p>
      </div>
    </div>
  )
}
