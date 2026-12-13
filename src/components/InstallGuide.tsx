import { useEffect, useState } from 'react'
import { installMode, markInstallIntroShown, onInstallChange, openExternal, promptInstall, shouldShowInstallIntro, type InstallMode } from '../lib/install'

function useInstallMode() {
  const [mode, setMode] = useState<InstallMode>(installMode)
  useEffect(() => { const off = onInstallChange(() => setMode(installMode())); return () => { off() } }, [])
  return mode
}

const btn = 'w-full rounded-xl bg-sea-600 py-3 text-[15px] font-bold text-white'

function IosSteps() {
  return (
    <ol className="space-y-2 rounded-xl bg-slate-50 p-3 text-[15px] text-slate-700">
      <li>1. 사파리 아래(또는 위)의 <b>공유 버튼</b> <ShareIcon /> 누르기<br /><span className="text-xs text-slate-500">버튼이 안 보이면 주소창 옆 ≡ 또는 ⋯ 를 먼저 누르세요</span></li>
      <li>2. 메뉴를 내려 <b>‘홈 화면에 추가’</b> 누르기</li>
      <li>3. 오른쪽 위 <b>‘추가’</b> 누르기</li>
    </ol>
  )
}
function AndroidSteps() {
  return (
    <ol className="space-y-2 rounded-xl bg-slate-50 p-3 text-[15px] text-slate-700">
      <li>· <b>크롬:</b> 오른쪽 위 ⋮ 메뉴 → <b>‘홈 화면에 추가’</b> 또는 <b>‘앱 설치’</b></li>
      <li>· <b>삼성 인터넷:</b> 아래 ≡ 메뉴 → <b>‘현재 페이지 추가’</b> → <b>‘홈 화면’</b></li>
    </ol>
  )
}

/** 기기에 맞는 설치 방법 */
export function InstallGuide({ all = false }: { all?: boolean }) {
  const mode = useInstallMode()
  if (mode === 'installed') return <p className="rounded-xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-700">✓ 이미 홈 화면에 추가된 앱으로 보고 계세요.</p>
  return (
    <div className="space-y-3">
      {mode === 'kakao' && (
        <>
          <p className="text-sm leading-relaxed text-slate-600">카카오톡 안에서는 홈 화면에 추가할 수 없어요. 먼저 <b>사파리·크롬</b>으로 열어 주세요.</p>
          <button onClick={openExternal} className={btn}>사파리·크롬으로 열기</button>
        </>
      )}
      {mode === 'prompt' && <button onClick={() => promptInstall()} className={btn}>앱 설치하기</button>}
      {mode === 'ios' && <IosSteps />}
      {mode === 'android' && <AndroidSteps />}
      {(all || mode === 'desktop') && mode !== 'ios' && mode !== 'android' && (
        <div className="space-y-2 pt-1">
          <p className="text-sm font-bold text-slate-700">아이폰</p>
          <IosSteps />
          <p className="pt-1 text-sm font-bold text-slate-700">안드로이드</p>
          <AndroidSteps />
        </div>
      )}
    </div>
  )
}

/** 첫 로그인 때 한 번만 아래에서 올라오는 안내창 */
export function InstallSheet() {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (!shouldShowInstallIntro()) return
    const t = setTimeout(() => setOpen(true), 800)
    return () => clearTimeout(t)
  }, [])
  if (!open) return null
  const close = () => { markInstallIntroShown(); setOpen(false); window.dispatchEvent(new Event('ocs-install-intro-closed')) }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40" onClick={close}>
      <div className="pb-safe w-full max-w-md rounded-t-3xl bg-white p-5 shadow-2xl" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="앱 설치 방법">
        <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-slate-200" />
        <div className="mb-3 flex items-center gap-3">
          <img src="./icon-192.png" alt="" className="h-12 w-12 rounded-xl ring-1 ring-slate-200" />
          <div>
            <p className="text-lg font-bold">동문수첩을 앱처럼 쓰세요</p>
            <p className="text-xs text-slate-500">홈 화면 아이콘으로 바로 열고, 알림도 받을 수 있어요</p>
          </div>
        </div>
        <InstallGuide />
        <button onClick={close} className="mt-3 w-full rounded-xl py-3 text-[15px] font-semibold text-slate-600 ring-1 ring-slate-200">닫기</button>
        <p className="mt-2 text-center text-xs text-slate-400">내 정보 › 앱 설치 방법에서 다시 볼 수 있어요</p>
      </div>
    </div>
  )
}

function ShareIcon() {
  return (
    <svg className="-mt-1 inline" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#1b6ad3" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-label="공유">
      <path d="M12 3v12M7 8l5-5 5 5M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
    </svg>
  )
}
