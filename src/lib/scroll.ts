import { useEffect, useLayoutEffect, useState } from 'react'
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
  // 목록이 준비되면 화면에 그리기 전에 바로 위치를 되살리고, 혹시 높이가 늦게 잡히면 한 번 더
  useLayoutEffect(() => {
    if (!ready || navType !== 'POP' || savedY <= 0) return
    window.scrollTo(0, savedY)
    const id = requestAnimationFrame(() => window.scrollTo(0, savedY))
    return () => cancelAnimationFrame(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready])
}
