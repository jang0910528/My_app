// 소식지 링크 미리보기: 주소를 받아 제목과 대표 이미지(og:image)를 찾아 돌려줌
// 관리자·운영자만 호출 가능. 이미지는 내려받아 base64 로 돌려주므로 앱이 직접 보관함에 저장함
const SB_URL = Deno.env.get('SUPABASE_URL')!
const ANON = Deno.env.get('SUPABASE_ANON_KEY')!
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, 'Content-Type': 'application/json' } })
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'

function safeUrl(raw: string) {
  let u: URL
  try { u = new URL(raw) } catch { return null }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return null
  const h = u.hostname.toLowerCase()
  if (h === 'localhost' || h.endsWith('.local') || h.endsWith('.internal') || !h.includes('.')) return null
  if (/^\d+\.\d+\.\d+\.\d+$/.test(h)) {
    const [a, b] = h.split('.').map(Number)
    if (a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127)) return null
  }
  if (h.startsWith('[')) return null
  return u
}

async function get(url: string, accept: string) {
  let cur = url
  for (let i = 0; i < 5; i++) {
    const u = safeUrl(cur)
    if (!u) throw new Error('bad url')
    const r = await fetch(u, { redirect: 'manual', headers: { 'User-Agent': UA, Accept: accept, 'Accept-Language': 'ko-KR,ko;q=0.9' }, signal: AbortSignal.timeout(8000) })
    if (r.status >= 300 && r.status < 400 && r.headers.get('location')) { cur = new URL(r.headers.get('location')!, u).href; continue }
    return { r, url: u.href }
  }
  throw new Error('too many redirects')
}

async function readLimited(r: Response, max: number) {
  const reader = r.body!.getReader(); const chunks: Uint8Array[] = []; let n = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value); n += value.length
    if (n > max) { await reader.cancel(); break }
  }
  const out = new Uint8Array(Math.min(n, max)); let o = 0
  for (const c of chunks) { const take = Math.min(c.length, out.length - o); out.set(c.subarray(0, take), o); o += take; if (o >= out.length) break }
  return { bytes: out, truncated: n > max }
}

const decode = (s: string) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim()
function meta(html: string, keys: string[]) {
  for (const k of keys) {
    const re1 = new RegExp(`<meta[^>]+(?:property|name)=["']${k}["'][^>]*content=["']([^"']+)["']`, 'i')
    const re2 = new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]*(?:property|name)=["']${k}["']`, 'i')
    const m = html.match(re1) ?? html.match(re2)
    if (m) return decode(m[1])
  }
  return ''
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  // 관리자·운영자 확인
  const auth = req.headers.get('Authorization') ?? ''
  const ok = await fetch(`${SB_URL}/rest/v1/rpc/is_approver`, { method: 'POST', headers: { apikey: ANON, Authorization: auth, 'Content-Type': 'application/json' }, body: '{}' })
  if (!ok.ok || (await ok.json()) !== true) return json({ error: '관리자·운영자만 쓸 수 있어요.' }, 403)

  const { url } = await req.json().catch(() => ({}))
  if (typeof url !== 'string' || !safeUrl(url)) return json({ error: '올바른 주소(https://...)를 넣어 주세요.' }, 400)
  try {
    const page = await get(url, 'text/html,application/xhtml+xml,*/*')
    const type = page.r.headers.get('content-type') ?? ''
    let title = '', image = ''
    if (type.startsWith('image/')) {
      image = page.url
      await page.r.body?.cancel()
    } else if (type.includes('html')) {
      const { bytes } = await readLimited(page.r, 1_500_000)
      const html = new TextDecoder().decode(bytes)
      title = meta(html, ['og:title', 'twitter:title']) || decode(html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] ?? '')
      const img = meta(html, ['og:image:secure_url', 'og:image', 'twitter:image', 'twitter:image:src'])
      if (img) image = new URL(img, page.url).href
    } else {
      await page.r.body?.cancel()
    }
    let imageData = '', imageType = ''
    if (image) {
      try {
        const im = await get(image, 'image/*')
        imageType = (im.r.headers.get('content-type') ?? '').split(';')[0]
        if (im.r.ok && imageType.startsWith('image/')) {
          const { bytes, truncated } = await readLimited(im.r, 4_000_000)
          if (!truncated) {
            let bin = ''; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
            imageData = btoa(bin)
          }
        } else await im.r.body?.cancel()
      } catch { /* 이미지만 실패하면 주소만 돌려줌 */ }
    }
    return json({ title: title.slice(0, 200), image, imageData, imageType, isPdf: type.includes('pdf') })
  } catch (e) {
    return json({ error: '링크를 열 수 없어요. 주소를 확인해 주세요.', detail: String(e) }, 400)
  }
})
