import { useEffect, useState } from 'react'
import { dismissInstall, installDismissed, installMode, onInstallChange, openExternal, promptInstall, type InstallMode } from '../lib/install'

/** 브라우저로 볼 때만 보이는 ‘홈 화면에 앱 추가’ 안내.
 *  always: 닫기 기록과 상관없이 보여 줌(내 정보 화면용) */
export default function InstallCard({ always = false }: { always?: boolean }) {
  const [mode, setMode] = useState<InstallMode>(installMode)
  const [hidden, setHidden] = useState(!always && installDismissed())
  useEffect(() => { const off = onInstallChange(() => setMode(installMode())); return () => { off() } }, [])

  if (hidden || mode === 'installed' || mode === 'desktop') return null

  return (
    <div className="relative rounded-2xl bg-sea-50 p-4 ring-1 ring-sea-100">
      {!always && (
        <button onClick={() => { dismissInstall(); setHidden(true) }} className="absolute top-2 right-3 p-1 text-lg leading-none text-slate-400" aria-label="닫기">×</button>
      )}
      <div className="flex items-start gap-3">
        <img src="./icon-192.png" alt="" className="h-11 w-11 shrink-0 rounded-xl bg-white ring-1 ring-slate-200" />
        <div className="min-w-0 flex-1 pr-4">
          <p className="font-bold text-slate-900">동문수첩을 앱처럼 쓰세요</p>
          <p className="mt-0.5 text-xs leading-relaxed text-slate-600">홈 화면에 추가하면 아이콘으로 바로 열리고{mode === 'ios' || mode === 'kakao' ? ', 아이폰도 푸시 알림을 받을 수 있어요.' : ' 푸시 알림도 받을 수 있어요.'}</p>
        </div>
      </div>

      {mode === 'kakao' && (
        <div className="mt-3 space-y-2">
          <p className="text-xs leading-relaxed text-slate-600">카카오톡 안에서는 홈 화면에 추가할 수 없어요. 먼저 사파리·크롬으로 열어 주세요.</p>
          <button onClick={openExternal} className="w-full rounded-xl bg-sea-600 py-2.5 text-sm font-bold text-white">다른 브라우저로 열기</button>
        </div>
      )}
      {mode === 'prompt' && (
        <button onClick={() => promptInstall()} className="mt-3 w-full rounded-xl bg-sea-600 py-2.5 text-sm font-bold text-white">앱 설치하기</button>
      )}
      {mode === 'ios' && (
        <ol className="mt-3 space-y-1.5 rounded-xl bg-white p-3 text-sm text-slate-700">
          <li>1. 화면 아래(또는 위) <b>공유 버튼</b> <ShareIcon /> 누르기</li>
          <li>2. 메뉴를 내려 <b>‘홈 화면에 추가’</b> 누르기</li>
          <li>3. 오른쪽 위 <b>‘추가’</b> 누르기</li>
        </ol>
      )}
      {mode === 'android' && (
        <ol className="mt-3 space-y-1.5 rounded-xl bg-white p-3 text-sm text-slate-700">
          <li>1. 크롬 오른쪽 위 <b>⋮ 메뉴</b> 누르기</li>
          <li>2. <b>‘홈 화면에 추가’</b> 또는 <b>‘앱 설치’</b> 누르기</li>
        </ol>
      )}
    </div>
  )
}

function ShareIcon() {
  return (
    <svg className="inline -mt-1" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#1b6ad3" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-label="공유">
      <path d="M12 3v12M7 8l5-5 5 5M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
    </svg>
  )
}
