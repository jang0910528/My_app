// 알림이 생기면 DB 가 호출 → 푸시를 켠 회원의 등록된 기기로 웹 푸시 발송
import webpush from 'npm:web-push@3.6.7'

const SB_URL = Deno.env.get('SUPABASE_URL')!
const SB_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
webpush.setVapidDetails(Deno.env.get('VAPID_SUBJECT')!, Deno.env.get('VAPID_PUBLIC_KEY')!, Deno.env.get('VAPID_PRIVATE_KEY')!)

const db = (path: string, init: RequestInit = {}) =>
  fetch(`${SB_URL}/rest/v1/${path}`, {
    ...init,
    headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, 'Content-Type': 'application/json', ...(init.headers ?? {}) },
  })

Deno.serve(async (req) => {
  if (req.headers.get('x-cron-secret') !== Deno.env.get('CRON_SECRET')) return new Response('forbidden', { status: 403 })
  const { notification_id } = await req.json()
  const [n] = await (await db(`notifications?id=eq.${notification_id}&select=id,user_id,title,body,link,type`)).json()
  if (!n) return new Response('no notification', { status: 404 })
  const [p] = await (await db(`profiles?id=eq.${n.user_id}&select=push_enabled`)).json()
  if (!p?.push_enabled) return new Response(JSON.stringify({ sent: 0 }))
  const unread = await db(`notifications?user_id=eq.${n.user_id}&read_at=is.null&select=id`, { headers: { Prefer: 'count=exact', Range: '0-0' } })
  const badge = Number(unread.headers.get('content-range')?.split('/')[1] ?? 0)
  const subs: { endpoint: string; p256dh: string; auth: string }[] = await (await db(`push_subscriptions?user_id=eq.${n.user_id}&select=endpoint,p256dh,auth`)).json()
  const payload = JSON.stringify({ title: n.title, body: n.body, link: n.link, tag: n.id, badge })
  let sent = 0
  await Promise.all(subs.map(async (s) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 86400 })
      sent++
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode
      if (code === 404 || code === 410) await db(`push_subscriptions?endpoint=eq.${encodeURIComponent(s.endpoint)}`, { method: 'DELETE' })
    }
  }))
  return new Response(JSON.stringify({ sent }), { headers: { 'Content-Type': 'application/json' } })
})
