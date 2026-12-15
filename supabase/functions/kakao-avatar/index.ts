// 카카오 프로필 사진을 받아 돌려줌 (앱에서 크기를 맞춰 동문수첩 프로필 사진으로 저장)
// 조건: 본인 계정에 카카오가 연결돼 있고, [선택] 개인정보 동의를 했고, 동문수첩 사진이 아직 없을 때만
const SB_URL = Deno.env.get('SUPABASE_URL')!
const SERVICE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, 'Content-Type': 'application/json' } })
// 카카오 기본 프로필(사진을 안 올린 사람) 이미지는 가져오지 않음
const DEFAULT_IMG = /dpk9l1\/btqmGhA2lKL/

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const me = await fetch(`${SB_URL}/auth/v1/user`, { headers: { apikey: SERVICE, Authorization: req.headers.get('Authorization') ?? '' } })
  if (!me.ok) return json({ skip: 'login' }, 401)
  const user = await me.json()
  const k = (user.identities ?? []).find((i: { provider: string }) => i.provider === 'kakao')
  const url: string = k?.identity_data?.avatar_url ?? ''
  if (!url || DEFAULT_IMG.test(url)) return json({ skip: 'no-photo' })
  const r = await fetch(`${SB_URL}/rest/v1/profiles?id=eq.${user.id}&select=avatar,privacy_optional`, { headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}` } })
  const [p] = await r.json()
  if (!p || !p.privacy_optional || p.avatar) return json({ skip: 'not-needed' })
  let host = ''
  try {
    host = new URL(url).hostname
  } catch {
    return json({ skip: 'bad-url' })
  }
  if (!/(^|\.)kakaocdn\.net$/.test(host)) return json({ skip: 'bad-url' })
  const img = await fetch(url.replace(/^http:/, 'https:'))
  const type = img.headers.get('content-type') ?? ''
  if (!img.ok || !type.startsWith('image/')) return json({ skip: 'fetch' })
  const buf = await img.arrayBuffer()
  if (buf.byteLength > 5_000_000) return json({ skip: 'too-big' })
  return new Response(buf, { headers: { ...cors, 'Content-Type': 'application/octet-stream' } })
})
