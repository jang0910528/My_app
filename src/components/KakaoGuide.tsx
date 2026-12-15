import { useState } from 'react'
import { isStandalone } from '../lib/push'

/** 홈 화면 앱(아이폰)에서는 카카오톡으로 넘어갔다 오는 "카카오톡 확인" 로그인이 끊기기 쉬워서,
 *  카카오 화면으로 가기 전에 "카카오계정(아이디·비밀번호)으로 로그인"을 고르도록 안내함 */
/** 이 기기에서 카카오 연결이 끝난 회원이면 안내 없이 바로 카카오로 */
export const KAKAO_OK = 'ocs-kakao-ok'

export function useKakaoGo() {
  const [pending, setPending] = useState<null | (() => void)>(null)
  const go = (f: () => void) => (isStandalone() && !localStorage.getItem(KAKAO_OK) ? setPending(() => f) : f())
  const sheet = pending && (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-3" onClick={() => setPending(null)}>
      <div className="w-full max-w-md space-y-3 rounded-3xl bg-white p-5 text-left break-keep shadow-xl" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-lg font-bold text-navy-900">카카오 로그인 안내</h2>
        <p className="text-sm text-slate-700">
          홈 화면 앱에서는 <b>카카오톡 확인 메시지</b> 방식이 중간에 끊길 수 있어요.
        </p>
        <ol className="list-decimal space-y-1.5 pl-5 text-sm text-slate-700">
          <li>
            카카오 화면에서 <b>카카오계정(이메일 또는 전화번호)과 비밀번호</b>를 직접 입력해 로그인하세요.
          </li>
          <li>"카카오톡으로 로그인"이 먼저 나오면, 아래쪽의 <b>다른 방법(카카오계정 로그인)</b>을 눌러 주세요.</li>
          <li>한 번 로그인해 두면 다음부터는 바로 넘어가요.</li>
        </ol>
        <button
          onClick={() => {
            const f = pending
            setPending(null)
            f()
          }}
          className="w-full rounded-xl bg-[#FEE500] py-3 text-base font-semibold text-[#191919]"
        >
          알겠어요, 카카오로 계속
        </button>
        <button onClick={() => setPending(null)} className="w-full py-1 text-sm text-slate-500">
          취소
        </button>
      </div>
    </div>
  )
  return { go, sheet }
}
