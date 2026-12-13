import { useEffect, useState } from 'react'
import { useNavigationType } from 'react-router-dom'

/** 목록 화면의 보던 위치 기억: 뒤로 가기로 돌아오면(ready 가 된 뒤) 그 위치로 스크롤 */
export function useScrollRestore(key: string, ready: boolean) {
  const storeKey = `ocs-scroll:${key}`
  const navType = useNavigationType()
  // 화면이 열릴 때 저장값을 먼저 읽어 둠 (불러오는 동안 높이가 줄어 0으로 덮어쓰이는 것 방지)
  const [savedY] = useState(() => Number(sessionStorage.getItem(storeKey) ?? 0))
  useEffect(() => {
    const save = () => sessionStorage.setItem(storeKey, String(window.scrollY))
    window.addEventListener('scroll', save, { passive: true })
    return () => window.removeEventListener('scroll', save)
  }, [storeKey])
  useEffect(() => {
    if (!ready || navType !== 'POP') return
    if (savedY > 0) requestAnimationFrame(() => window.scrollTo(0, savedY))
  }, [ready, navType, savedY])
}
