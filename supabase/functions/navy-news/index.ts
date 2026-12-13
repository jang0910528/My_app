// 해군 관련 뉴스: Bing 뉴스·연합뉴스 RSS 를 모아 JSON 으로 돌려줍니다.
// (브라우저는 다른 사이트의 RSS 를 직접 읽을 수 없어서 이 서버 함수가 대신 읽습니다)
const BING_QUERIES = ['해군', '해군 함정', '해군작전사령부', '해군 장교', '해군 훈련']
const YNA_FEEDS = ['https://www.yna.co.kr/rss/northkorea.xml', 'https://www.yna.co.kr/rss/politics.xml']
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
}

interface Item { title: string; link: string; source: string; published: string; summary: string }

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
const tag = (xml: string, name: string) => decode(xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`))?.[1] ?? '')

/** Bing 링크는 bing.com 을 거치므로 실제 기사 주소(url=)를 꺼냅니다 */
function realLink(link: string) {
  try {
    const u = new URL(link)
    return u.searchParams.get('url') || link
  } catch {
    return link
  }
}

async function rss(url: string): Promise<Item[]> {
  const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; news reader)' } })
  if (!r.ok) return []
  const xml = await r.text()
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map((m) => {
    const it = m[1]
    const d = new Date(tag(it, 'pubDate'))
    return {
      title: tag(it, 'title'),
      link: realLink(tag(it, 'link')),
      source: tag(it, 'News:Source') || (url.includes('yna.co.kr') ? '연합뉴스' : ''),
      published: isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString(),
      summary: tag(it, 'description').slice(0, 160),
    }
  })
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    const bing = BING_QUERIES.map((q) => rss(`https://www.bing.com/news/search?q=${encodeURIComponent(q)}&format=rss&setlang=ko-KR&cc=KR`).catch(() => []))
    const yna = YNA_FEEDS.map((u) =>
      rss(u).then((xs) => xs.filter((x) => /해군|해병|함정|잠수함|구축함|함대/.test(x.title + x.summary))).catch(() => []),
    )
    const lists = await Promise.all([...bing, ...yna])
    const seen = new Set<string>()
    const monthAgo = Date.now() - 30 * 864e5
    const items = lists
      .flat()
      .filter((i) => i.title && i.link && new Date(i.published).getTime() > monthAgo)
      .filter((i) => {
        const key = i.title.replace(/\s/g, '').slice(0, 30)
        if (seen.has(key)) return false
        seen.add(key)
        return true
      })
      .sort((a, b) => b.published.localeCompare(a.published))
      .slice(0, 60)
    return new Response(JSON.stringify({ items, fetched_at: new Date().toISOString() }), {
      headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=900' },
    })
  } catch (e) {
    return new Response(JSON.stringify({ items: [], error: String(e) }), {
      status: 500,
      headers: { ...cors, 'Content-Type': 'application/json' },
    })
  }
})
