import { useEffect, useLayoutEffect, useRef, useState } from 'react'

/** 사진 크게 보기: 옆으로 밀어서 다음·이전 사진 보기 (사진 수 표시, 닫기 버튼) */
export default function ImageViewer({ images, start, onClose }: { images: string[]; start: number; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const [idx, setIdx] = useState(start)

  // 누른 사진부터 보이게
  useLayoutEffect(() => {
    const el = ref.current
    if (el) el.scrollLeft = start * el.clientWidth
  }, [start])

  // 열려 있는 동안 뒤 화면이 같이 스크롤되지 않게, 키보드 ←/→/Esc 지원
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowRight') go(1)
      if (e.key === 'ArrowLeft') go(-1)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function go(d: number) {
    const el = ref.current
    if (!el) return
    const next = Math.min(images.length - 1, Math.max(0, Math.round(el.scrollLeft / el.clientWidth) + d))
    el.scrollTo({ left: next * el.clientWidth, behavior: 'smooth' })
  }

  return (
    <div className="fixed inset-0 z-[60] bg-black/95" role="dialog" aria-modal="true">
      <div
        ref={ref}
        onScroll={(e) => setIdx(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
        className="flex h-full snap-x snap-mandatory overflow-x-auto overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {images.map((src) => (
          <div key={src} onClick={onClose} className="flex h-full w-full shrink-0 snap-center items-center justify-center p-4">
            <img src={src} alt="" onClick={(e) => e.stopPropagation()} className="max-h-full max-w-full rounded-xl object-contain" />
          </div>
        ))}
      </div>

      <div className="pt-safe pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between p-3">
        <span className="rounded-full bg-black/50 px-3 py-1 text-sm font-semibold text-white">{idx + 1} / {images.length}</span>
        <button onClick={onClose} className="pointer-events-auto rounded-full bg-black/50 p-2 text-white" aria-label="닫기">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </div>

      {images.length > 1 && (
        <>
          {idx > 0 && (
            <button onClick={() => go(-1)} className="absolute top-1/2 left-2 -translate-y-1/2 rounded-full bg-black/40 p-2 text-white" aria-label="이전 사진">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M15 18l-6-6 6-6" /></svg>
            </button>
          )}
          {idx < images.length - 1 && (
            <button onClick={() => go(1)} className="absolute top-1/2 right-2 -translate-y-1/2 rounded-full bg-black/40 p-2 text-white" aria-label="다음 사진">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M9 6l6 6-6 6" /></svg>
            </button>
          )}
          <div className="pb-safe pointer-events-none absolute inset-x-0 bottom-4 flex justify-center gap-1.5">
            {images.map((src, i) => <span key={src} className={`h-1.5 rounded-full transition-all ${i === idx ? 'w-4 bg-white' : 'w-1.5 bg-white/40'}`} />)}
          </div>
        </>
      )}
    </div>
  )
}
