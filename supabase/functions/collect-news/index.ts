// 군 소식 · OCS 동문 소식 · 중앙회 소식 자동 수집 (30분마다 pg_cron 이 호출)
// 기사 본문은 저장하지 않고 제목·썸네일·짧은 요약·언론사·원문 주소만 보관합니다.
const SB_URL = Deno.env.get('SUPABASE_URL')!
const SB_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const CRON_SECRET = Deno.env.get('CRON_SECRET')!

type Cat = 'military' | 'ocs' | 'org'
const QUERIES: Record<Cat, string[]> = {
  org: ['해군OCS장교중앙회', '해군 OCS장교중앙회', '해군사관후보생장교중앙회', 'OCS장교중앙회', '해군 OCS 중앙회'],
  military: ['국방부', '합동참모본부', '육군', '해군', '공군', '해병대', '군 장병', '방위사업청', '국군'],
  ocs: ['해군 OCS', '해군 학사장교', '사관후보생', '학사사관', 'OCS 동문', '해군 사관후보생 임관'],
}
// 구글 뉴스는 본문에 단체명이 있는 기사도 찾아 줌 (따옴표 = 정확히 그 단어)
const COMMISSION_GOOGLE = ['해군 사관후보생 임관식', '해군 해병대 OCS 임관']
const ORG_GOOGLE = ['"해군OCS장교중앙회"', '"OCS장교중앙회"', '"OCS 장교중앙회"', '"해군 OCS장교중앙회"', '"사관후보생장교중앙회"']
const YNA_FEEDS = ['https://www.yna.co.kr/rss/northkorea.xml', 'https://www.yna.co.kr/rss/politics.xml']
const MILITARY_RE = /국방|군사|육군|해군|공군|해병|합참|장병|함정|잠수함|전투기|미사일|훈련|부대|병역|방산|국군/
const OCS_RE = /OCS|학사장교|사관후보생|학사사관/i
const ORG_RE = /OCS\s*장교\s*중앙회|사관후보생\s*장교\s*중앙회|OCS\s*중앙회/i
// 해군·해병대 사관후보생(OCS) 임관식 기사도 중앙회 소식으로 (최근 1년 것만)
const COMMISSION_RE = /임관/
/** 기수 번호가 너무 옛날이면(날짜만 새로 붙은 옛 기사) 제외. 2026년 11월 = 141기, 1년에 2기씩 */
const oldClass = (t: string) => {
  const m = t.match(/(\d{2,3})\s*기/)
  return !!m && Number(m[1]) < 137 + 2 * (new Date().getFullYear() - 2026)
}
const isCommission = (t: string) => COMMISSION_RE.test(t) && OCS_RE.test(t) && /해군|해병/.test(t) && !oldClass(t)
const STOP = new Set(['대법', '정부', '한국', '오늘', '속보', '단독', '종합', '이유', '위해', '관련', '포토', '영상'])

interface Item { category: Cat; title: string; link: string; source: string; published: string; summary: string; image: string }

function decode(s: string) {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&apos;/g, "'").replace(/&amp;/g, '&')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)))
    .replace(/\s+/g, ' ')
    .trim()
}
const tag = (xml: string, name: string) => decode(xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`, 'i'))?.[1] ?? '')

function realLink(link: string) {
  try {
    const u = new URL(link)
    const raw = u.searchParams.get('url') || link
    const r = new URL(raw)
    ;['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'ref'].forEach((k) => r.searchParams.delete(k))
    return r.toString()
  } catch {
    return link
  }
}

/** 제목 비교용: 괄호 머리말·기호·공백 제거 */
export function titleKey(t: string) {
  return t
    .replace(/\[[^\]]*\]|\([^)]*\)|【[^】]*】|<[^>]*>/g, '')
    .replace(/\s*[-|·…]\s*[^-|·…]{1,15}$/, '') // "제목 - 언론사"
    .replace(/[^0-9a-zA-Z가-힣]/g, '')
    .toLowerCase()
}
function bigrams(s: string) {
  const b = new Set<string>()
  for (let i = 0; i < s.length - 1; i++) b.add(s.slice(i, i + 2))
  return b
}
/** 단어 앞 두 글자 묶음: 언론사마다 표현이 달라도 같은 사건이면 겹침 */
function words(t: string) {
  return new Set(
    t.replace(/\[[^\]]*\]|\([^)]*\)/g, ' ').split(/[^0-9a-zA-Z가-힣]+/)
      .filter((w) => w.length >= 2).map((w) => w.slice(0, 2).toLowerCase()).filter((w) => !STOP.has(w)),
  )
}
function overlap(a: Set<string>, b: Set<string>) {
  let n = 0
  for (const x of a) if (b.has(x)) n++
  return { n, r: a.size && b.size ? n / Math.min(a.size, b.size) : 0 }
}
interface Sig { bg: Set<string>; w: Set<string> }
function similar(a: Sig, b: Sig) {
  if (overlap(a.bg, b.bg).r >= 0.7) return true
  const o = overlap(a.w, b.w)
  return o.n >= 3 && o.r >= 0.4
}
const sig = (title: string): Sig => ({ bg: bigrams(titleKey(title)), w: words(title) })

async function get(url: string, ms = 8000, ua = 'Mozilla/5.0 (compatible; OCSAlumniNewsBot/1.0)') {
  const ac = new AbortController()
  const t = setTimeout(() => ac.abort(), ms)
  try {
    return await fetch(url, { signal: ac.signal, headers: { 'User-Agent': ua } })
  } finally {
    clearTimeout(t)
  }
}

async function rss(url: string, category: Item['category']): Promise<Item[]> {
  const r = await get(url)
  if (!r.ok) return []
  const xml = await r.text()
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map((m) => {
    const it = m[1]
    const d = new Date(tag(it, 'pubDate'))
    let image = tag(it, 'News:Image') || (it.match(/<media:(?:content|thumbnail)[^>]*url="([^"]+)"/)?.[1] ?? '') || (it.match(/<enclosure[^>]*url="([^"]+)"/)?.[1] ?? '')
    if (image.startsWith('http://')) image = 'https://' + image.slice(7)
    return {
      category,
      title: tag(it, 'title'),
      link: realLink(tag(it, 'link')),
      source: (tag(it, 'News:Source') || tag(it, 'source') || '').replace(/\s+on MSN$/i, '') || (url.includes('yna.co.kr') ? '연합뉴스' : ''),
      published: isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString(),
      summary: tag(it, 'description').slice(0, 140),
      image: decode(image),
    }
  })
}

/** 구글 뉴스 주소(news.google.com/rss/articles/...)를 실제 기사 주소로 바꿈. 실패하면 원래 주소 */
async function resolveGoogle(link: string) {
  let id = ''
  try {
    const u = new URL(link)
    if (u.hostname !== 'news.google.com') return link
    id = u.pathname.split('/').pop() ?? ''
  } catch {
    return link
  }
  if (!id) return link
  // 예전 형식: 주소가 그대로 들어 있음
  try {
    const raw = atob(id.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((id.length + 3) % 4))
    const m = raw.match(/https?:\/\/[\x21-\x7e]+/)
    if (m && !m[0].includes('news.google.com')) return m[0]
  } catch { /* 새 형식 */ }
  return link
}

const NOT_NEWS = /google\.|namu\.wiki|wikipedia|wiki\.|blog|cafe\.|tistory|youtube|youtu\.be|instagram|facebook|twitter|x\.com|brunch|post\.naver|kin\.naver|dcinside|fmkorea|theqoo|clien/i
/** 같은 제목의 기사를 Bing 뉴스에서 찾아 실제 주소·썸네일을 얻음 */
async function bingMatch(title: string): Promise<{ link: string; image: string } | null> {
  try {
    const q = titleKey(title).length > 40 ? title.slice(0, 60) : title
    const me = sig(title)
    const xs = await rss(`https://www.bing.com/news/search?q=${encodeURIComponent(q)}&format=rss&setlang=ko-KR&cc=KR`, 'org').catch(() => [])
    // 거의 같은 제목 + 언론사 기사만 (짧은 제목이 우연히 겹치지 않도록 긴 쪽 기준으로 비교)
    const same = (x: Item) => {
      const o = overlap(sig(x.title).bg, me.bg)
      return o.n / Math.max(me.bg.size, sig(x.title).bg.size, 1) >= 0.8
    }
    const hit = xs.find((x) => !NOT_NEWS.test(x.link) && same(x))
    if (hit) return { link: hit.link, image: hit.image }
    return null
  } catch {
    return null
  }
}

const BAD_IMG = /logo|icon|favicon|banner|btn|button|sprite|blank|spacer|default|noimg|no_img|profile|reporter|byline|ad[_-]|\/ads?\/|\.gif(\?|$)|\.svg(\?|$)|1x1|pixel/i

/** 기사 대표 이미지: og:image → 없으면 본문 첫 사진 */
async function articleImage(link: string) {
  if (/(^|\.)google\.com\//.test(link.replace(/^https?:\/\//, ''))) return '' // 구글 뉴스 공통 그림은 쓰지 않음
  try {
    const r = await get(link, 6000)
    if (!r.ok) return ''
    const html = (await r.text()).slice(0, 600_000)
    const abs = (src: string) => {
      try {
        return new URL(decode(src), r.url || link).toString().replace(/^http:\/\//, 'https://')
      } catch {
        return ''
      }
    }
    const m = html.match(/<meta[^>]+(?:property|name)=["'](?:og:image|twitter:image)(?::src)?["'][^>]*content=["']([^"']+)["']/i)
      ?? html.match(/<meta[^>]+content=["']([^"']+)["'][^>]*(?:property|name)=["'](?:og:image|twitter:image)(?::src)?["']/i)
    if (m && !BAD_IMG.test(m[1]) && !m[1].includes('googleusercontent.com')) return abs(m[1])
    // 본문 영역(article 등)부터 찾고, 없으면 페이지 전체
    const body = html.match(/<article[\s\S]*?<\/article>/i)?.[0]
      ?? html.match(/<div[^>]+(?:id|class)=["'][^"']*(?:article|news_body|newsct|view_con|content|body)[^"']*["'][\s\S]{0,200000}/i)?.[0]
      ?? html
    for (const im of body.matchAll(/<img[^>]+>/gi)) {
      const tagHtml = im[0]
      const src = tagHtml.match(/(?:data-src|data-original|data-lazy-src|src)=["']([^"']+)["']/i)?.[1]
      if (!src || src.startsWith('data:') || BAD_IMG.test(src)) continue
      const w = Number(tagHtml.match(/width=["']?(\d+)/i)?.[1] ?? 0)
      if (w && w < 200) continue
      const u = abs(src)
      if (u) return u
    }
    return ''
  } catch {
    return ''
  }
}

async function db(path: string, init: RequestInit = {}) {
  return fetch(`${SB_URL}/rest/v1/${path}`, {
    ...init,
    headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, 'Content-Type': 'application/json', ...(init.headers ?? {}) },
  })
}

Deno.serve(async (req) => {
  if (req.headers.get('x-cron-secret') !== CRON_SECRET) return new Response('forbidden', { status: 403 })
  const bing = (q: string) => `https://www.bing.com/news/search?q=${encodeURIComponent(q)}&format=rss&setlang=ko-KR&cc=KR`
  const google = (q: string) => `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=ko&gl=KR&ceid=KR:ko`
  const jobs: Promise<Item[]>[] = []
  // 구글 뉴스: 제목 끝 " - 언론사" 떼고, 요약은 제목 반복이라 비움
  for (const q of ORG_GOOGLE) jobs.push(rss(google(q), 'org').then((xs) => xs.map((x) => ({
    ...x,
    title: x.source && x.title.endsWith(` - ${x.source}`) ? x.title.slice(0, -(x.source.length + 3)) : x.title,
    summary: '',
  }))).catch(() => []))
  for (const q of COMMISSION_GOOGLE) jobs.push(rss(google(q), 'org').then((xs) => xs
    .map((x) => ({ ...x, title: x.source && x.title.endsWith(` - ${x.source}`) ? x.title.slice(0, -(x.source.length + 3)) : x.title, summary: '' }))
    .filter((x) => isCommission(x.title))).catch(() => []))
  for (const q of QUERIES.military) jobs.push(rss(bing(q), 'military').catch(() => []))
  for (const q of QUERIES.org) jobs.push(rss(bing(q), 'org').then((xs) => xs.filter((x) => ORG_RE.test(x.title + x.summary))).catch(() => []))
  for (const q of QUERIES.ocs) jobs.push(rss(bing(q), 'ocs').then((xs) => xs.filter((x) => OCS_RE.test(x.title + x.summary) && /해군|OCS/i.test(x.title + x.summary))).catch(() => []))
  for (const u of YNA_FEEDS) jobs.push(rss(u, 'military').then((xs) => xs.filter((x) => MILITARY_RE.test(x.title))).catch(() => []))
  const fetched = (await Promise.all(jobs)).flat()

  // 이미 저장된 최근 기사와 비교해 같은/비슷한 제목은 버림
  const since = new Date(Date.now() - 14 * 864e5).toISOString()
  const existing: { link: string; title: string }[] = await (await db(`news_articles?select=link,title&or=(published.gte.${since},category.eq.org)`)).json()
  const links = new Set(existing.map((e) => e.link))
  const keys = existing.map((e) => sig(e.title))
  const weekAgo = Date.now() - 7 * 864e5

  // 중앙회 → OCS → 군 순서로 처리해, 같은 기사가 여러 곳에 걸리면 더 좁은 분류로 넣음
  const rank: Record<Cat, number> = { org: 0, ocs: 1, military: 2 }
  fetched.sort((a, b) => rank[a.category] - rank[b.category] || b.published.localeCompare(a.published))
  const fresh: (Item & { title_key: string; image_tried: boolean })[] = []
  for (const it of fetched) {
    if (ORG_RE.test(it.title + it.summary)) it.category = 'org'
    else if (COMMISSION_RE.test(it.title) && oldClass(it.title)) continue
    else if (isCommission(it.title + it.summary)) {
      if (new Date(it.published).getTime() < Date.now() - 365 * 864e5) continue
      it.category = 'org'
    }
    if (!it.title || !it.link || links.has(it.link) || (it.category !== 'org' && new Date(it.published).getTime() < weekAgo)) continue // 중앙회 기사는 드물어서 기간 제한 없음
    else if (it.category === 'military' && OCS_RE.test(it.title)) it.category = 'ocs'
    const key = titleKey(it.title)
    const sg = sig(it.title)
    if (key.length < 6 || keys.some((k) => similar(k, sg))) continue
    links.add(it.link)
    keys.push(sg)
    fresh.push({ ...it, title_key: key, image_tried: false })
  }

  // 구글 뉴스 주소는 실제 기사 주소로, 썸네일이 없으면 기사에서 찾아 보충 (한 번에 최대 20건)
  await Promise.all(fresh.filter((f) => !f.image || f.link.includes('news.google.com')).slice(0, 20).map(async (f) => {
    f.link = await resolveGoogle(f.link)
    if (f.link.includes('news.google.com')) {
      const b = await bingMatch(f.title)
      if (b) { f.link = b.link; if (!f.image) f.image = b.image }
    }
    if (!f.image) f.image = await articleImage(f.link)
    f.image_tried = true
  }))
  // 같은 주소가 이미 있으면 저장할 때 자동으로 건너뜀(on_conflict=link)

  let inserted = 0
  if (fresh.length) {
    const r = await db('news_articles?on_conflict=link', {
      method: 'POST',
      headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' },
      body: JSON.stringify(fresh),
    })
    if (!r.ok) return new Response(JSON.stringify({ error: await r.text() }), { status: 500 })
    inserted = fresh.length
  }
  // 이미 저장된 기사 중 썸네일 없는 것 보충 (한 번에 최대 15건, 기사마다 한 번만 시도)
  const missing: { id: string; link: string; title: string }[] = await (await db('news_articles?select=id,link,title&image=eq.&image_tried=is.false&order=published.desc&limit=15')).json()
  let backfilled = 0
  await Promise.all(missing.map(async (a) => {
    let link = await resolveGoogle(a.link)
    let image = ''
    if (link.includes('news.google.com')) {
      const b = await bingMatch(a.title)
      if (b) { link = b.link; image = b.image }
    }
    if (!image) image = await articleImage(link)
    if (image) backfilled++
    const patch: Record<string, unknown> = { image, image_tried: true }
    if (link !== a.link) patch.link = link
    let r = await db(`news_articles?id=eq.${a.id}`, { method: 'PATCH', body: JSON.stringify(patch) })
    if (!r.ok && patch.link) { delete patch.link; r = await db(`news_articles?id=eq.${a.id}`, { method: 'PATCH', body: JSON.stringify(patch) }) } // 같은 주소가 이미 있으면 주소는 그대로
  }))

  // 60일 지난 군·동문 기사 정리 (중앙회 기사는 보관)
  await db(`news_articles?category=neq.org&published=lt.${new Date(Date.now() - 60 * 864e5).toISOString()}`, { method: 'DELETE' })
  const byCat = Object.fromEntries((['military', 'ocs', 'org'] as Cat[]).map((c) => [c, fetched.filter((f) => f.category === c).length]))
  return new Response(JSON.stringify({ fetched: fetched.length, byCat, inserted, backfilled, tried: missing.length }), { headers: { 'Content-Type': 'application/json' } })
})
