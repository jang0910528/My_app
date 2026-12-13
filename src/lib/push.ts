import { api } from './api'

// 휴대폰 푸시 알림 켜기/끄기 (웹 푸시)
const VAPID = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined

export const isStandalone = () =>
  window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
export const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent)

export function pushSupport(): 'ok' | 'install' | 'unsupported' | 'demo' {
  if (api.mode === 'demo' || !VAPID) return 'demo'
  if (isIOS() && !isStandalone()) return 'install'
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'unsupported'
  return 'ok'
}

function keyBytes(base64: string) {
  const pad = '='.repeat((4 - (base64.length % 4)) % 4)
  const raw = atob((base64 + pad).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(raw, (c) => c.charCodeAt(0))
}

async function registration() {
  const reg = await Promise.race([
    navigator.serviceWorker.ready,
    new Promise<never>((_, rej) => setTimeout(() => rej(new Error('앱을 새로고침한 뒤 다시 시도해 주세요.')), 8000)),
  ])
  return reg
}

/** 이 기기가 푸시를 받을 수 있게 등록되어 있는지 */
export async function deviceSubscribed() {
  if (pushSupport() !== 'ok') return false
  try {
    return !!(await (await registration()).pushManager.getSubscription())
  } catch {
    return false
  }
}

export async function enablePush() {
  if (pushSupport() !== 'ok') return
  const perm = await Notification.requestPermission()
  if (perm !== 'granted') throw new Error('알림 권한이 꺼져 있어요. 휴대폰 설정 > 알림에서 이 앱의 알림을 허용해 주세요.')
  const reg = await registration()
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID!) }))
  await api.savePushSubscription(sub.toJSON())
}

export async function disablePushOnDevice() {
  if (pushSupport() !== 'ok') return
  const sub = await (await registration()).pushManager.getSubscription()
  if (!sub) return
  await api.deletePushSubscription(sub.endpoint).catch(() => {})
  await sub.unsubscribe().catch(() => {})
}
