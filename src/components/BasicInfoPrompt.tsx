import { useNavigate } from 'react-router-dom'

/** 기본정보 미등록 회원이 다른 동문의 상세정보를 열 때 보이는 안내 */
export function BasicInfoCard({ onLater }: { onLater?: () => void }) {
  const nav = useNavigate()
  return (
    <div className="space-y-3 rounded-2xl bg-white p-5 text-center break-keep shadow-sm ring-1 ring-slate-200">
      <span className="mx-auto flex h-12 w-12 items-center justify-center text-slate-600">
        <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
          <circle cx="10" cy="8" r="4" />
          <path d="M3 21c.6-3.8 3.4-6 7-6 1.4 0 2.6.3 3.7.9" />
          <path d="M19 14v6M16 17h6" />
        </svg>
      </span>
      <h2 className="text-lg font-bold text-balance text-navy-900">내 동문정보를 등록해 주세요</h2>
      <p className="text-sm leading-relaxed text-balance text-slate-600">
        동문 간 활발한 교류를 위해 내 기본정보를 등록하시면 다른 동문의 상세정보를 열람하실 수 있습니다.
      </p>
      <div className="space-y-0.5 rounded-xl bg-slate-50 px-3 py-2.5 text-xs leading-relaxed text-slate-500">
        <p>기본정보</p>
        <p className="font-bold text-slate-700"><span className="whitespace-nowrap">이름·기수·병과·지역·</span><span className="whitespace-nowrap">현역/예비역</span></p>
        <p className="pt-1 text-balance">직장·연락처·사진 등은 선택이며, 공개 범위는 직접 정할 수 있어요.</p>
      </div>
      <button
        onClick={() => nav('/me?basic=1')}
        className="w-full rounded-xl bg-navy-900 py-3 text-[15px] font-bold text-white"
      >
        내 정보 등록하기
      </button>
      {onLater && (
        <button onClick={onLater} className="w-full py-1 text-sm text-slate-500">
          나중에 등록하기
        </button>
      )}
    </div>
  )
}

/** 팝업으로 띄우기 */
export function BasicInfoModal({ onClose }: { onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-5" onClick={onClose}>
      <div className="w-full max-w-sm" onClick={(e) => e.stopPropagation()}>
        <BasicInfoCard onLater={onClose} />
      </div>
    </div>
  )
}
