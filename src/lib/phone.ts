/** 휴대폰 번호: 숫자만 남겨 010-1234-5678 모양으로 (입력하는 동안 자동으로 하이픈) */
export function formatPhone(input: string): string {
  const d = input.replace(/\D/g, '').slice(0, 11)
  if (d.length <= 3) return d
  if (d.length <= 7) return `${d.slice(0, 3)}-${d.slice(3)}`
  return `${d.slice(0, 3)}-${d.slice(3, 7)}-${d.slice(7)}`
}

/** 010 으로 시작하는 11자리 휴대폰 번호인지 */
export function isValidPhone(input: string): boolean {
  return /^010\d{8}$/.test(input.replace(/\D/g, ''))
}

export const PHONE_ERROR = '휴대폰 번호를 010으로 시작하는 11자리로 정확히 넣어 주세요. (예: 010-1234-5678)'
