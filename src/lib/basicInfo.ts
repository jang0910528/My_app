import type { Profile } from './types'

/** 동문수첩 운영 정책: 이름·기수·병과·지역·현역/예비역 구분을 등록하면 다른 동문의 상세정보를 볼 수 있음
 *  (관리자·운영자는 항상 볼 수 있음. 서버의 directory 보기에서도 같은 기준으로 걸러 냄) */
export function hasBasicInfo(p: Pick<Profile, 'name' | 'cohort' | 'branch' | 'region' | 'service_status' | 'role'>): boolean {
  if (p.role === 'admin' || p.role === 'operator') return true
  return !!p.name?.trim() && !!p.cohort && !!p.branch?.trim() && !!p.region?.trim() && (p.service_status === 'active' || p.service_status === 'reserve')
}
