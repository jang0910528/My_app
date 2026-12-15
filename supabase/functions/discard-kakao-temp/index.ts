// 카카오로 처음 들어와 임시로 생긴 계정을 지움 (기존 이메일 회원이 "이미 가입했어요"를 고른 경우)
// → 그다음 이메일로 로그인해서 카카오를 기존 계정에 연결함. 계정이 둘로 갈라지지 않게 하기 위함.
// 안전장치: 본인 계정만, 이메일 로그인 수단이 없고, 가입 정보를 아직 안 넣은(승인 전) 계정만 지움
const SB_URL = Deno.env.get('SUPABASE_URL')!
const SERVICE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, 'Content-Type': 'application/json' } })
const svc = (path: string, init: RequestInit = {}) =>
  fetch(`${SB_URL}${path}`, { ...init, headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, 'Content-Type': 'application/json', ...(init.headers ?? {}) } })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const auth = req.headers.get('Authorization') ?? ''
  const me = await fetch(`${SB_URL}/auth/v1/user`, { headers: { apikey: SERVICE, Authorization: auth } })
  if (!me.ok) return json({ error: '로그인 정보가 없어요.' }, 401)
  const user = await me.json()
  const providers: string[] = (user.identities ?? []).map((i: { provider: string }) => i.provider)
  if (providers.includes('email') || !providers.includes('kakao')) return json({ error: '이 계정은 지울 수 없어요.' }, 400)
  const [p] = await (await svc(`/rest/v1/profiles?id=eq.${user.id}&select=status,cohort,phone,role`)).json()
  if (p && (p.status !== 'pending' || p.role !== 'member' || (p.cohort && p.phone))) return json({ error: '이미 가입을 마친 계정이에요.' }, 400)
  const r = await svc(`/auth/v1/admin/users/${user.id}`, { method: 'DELETE' })
  if (!r.ok) return json({ error: '잠시 후 다시 해 주세요.' }, 500)
  return json({ ok: true })
})
