// 관리자: 비밀번호를 잊은 회원에게 임시 비밀번호 발급
// 회원은 임시 비밀번호로 로그인하면 바로 새 비밀번호를 정하는 화면이 나옴 (must_change_password)
const SB_URL = Deno.env.get('SUPABASE_URL')!
const ANON = Deno.env.get('SUPABASE_ANON_KEY')!
const SERVICE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, 'Content-Type': 'application/json' } })
const svc = (path: string, init: RequestInit = {}) =>
  fetch(`${SB_URL}${path}`, { ...init, headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, 'Content-Type': 'application/json', ...(init.headers ?? {}) } })

// 헷갈리는 글자(0/O, 1/l/I) 뺀 10자리
function tempPassword() {
  const letters = 'abcdefghjkmnpqrstuvwxyz', digits = '23456789'
  const pick = (set: string, n: number) => Array.from(crypto.getRandomValues(new Uint32Array(n)), (x) => set[x % set.length]).join('')
  return pick(letters, 6) + pick(digits, 4)
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const auth = req.headers.get('Authorization') ?? ''
  const isAdmin = await fetch(`${SB_URL}/rest/v1/rpc/is_admin`, { method: 'POST', headers: { apikey: ANON, Authorization: auth, 'Content-Type': 'application/json' }, body: '{}' })
  if (!isAdmin.ok || (await isAdmin.json()) !== true) return json({ error: '관리자만 할 수 있어요.' }, 403)

  const { member_id } = await req.json().catch(() => ({}))
  if (typeof member_id !== 'string' || !/^[0-9a-f-]{36}$/.test(member_id)) return json({ error: '회원을 선택해 주세요.' }, 400)
  const [target] = await (await svc(`/rest/v1/profiles?id=eq.${member_id}&select=id,role`)).json()
  if (!target) return json({ error: '회원을 찾을 수 없어요.' }, 404)
  if (target.role === 'admin') return json({ error: '관리자 계정은 여기서 바꿀 수 없어요.' }, 400)

  const user = await (await svc(`/auth/v1/admin/users/${member_id}`)).json()
  const password = tempPassword()
  const r = await svc(`/auth/v1/admin/users/${member_id}`, {
    method: 'PUT',
    body: JSON.stringify({ password, user_metadata: { ...(user?.user_metadata ?? {}), must_change_password: true } }),
  })
  if (!r.ok) return json({ error: '비밀번호를 바꾸지 못했어요. 잠시 후 다시 해 주세요.' }, 500)
  return json({ password })
})
