import { useScrollRestore } from '../lib/scroll'
import { useState } from 'react'
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom'
import { Button, Card, Empty, ErrorText, Field, Icon, Input, Loading, Page, Tabs, Textarea, useLoad } from '../components/ui'
import { useMe } from '../lib/auth'
import { api } from '../lib/api'
import { formatDateTime } from '../lib/format'
import type { NewsCategory, NewsItem } from '../lib/types'

export function ago(iso: string) {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000)
  if (m < 60) return `${Math.max(1, m)}분 전`
  if (m < 60 * 24) return `${Math.round(m / 60)}시간 전`
  return `${Math.round(m / 1440)}일 전`
}

function Thumb({ src, className }: { src: string; className: string }) {
  const [bad, setBad] = useState(false)
  if (!src || bad)
    return (
      <div className={`${className} flex items-center justify-center bg-navy-50 text-navy-300`}>
        <Icon name="news" size={26} />
      </div>
    )
  return <img src={src} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBad(true)} className={`${className} object-cover`} />
}

export function NewsRow({ n }: { n: NewsItem }) {
  return (
    <Link to={`/news/${n.id}`} className="flex gap-3 px-4 py-3">
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 text-[15px] leading-snug font-semibold">{n.title}</p>
        <p className="mt-1 text-xs text-slate-400">
          <span className="font-semibold text-slate-500">{n.source || '언론사'}</span> · {ago(n.published)}
        </p>
      </div>
      <Thumb src={n.image} className="h-[68px] w-[92px] shrink-0 rounded-xl" />
    </Link>
  )
}

export const NEWS_LABEL: Record<NewsCategory, string> = { military: '군 소식', ocs: 'OCS 동문 소식', org: '중앙회 소식' }
const NEWS_DESC: Record<NewsCategory, string> = {
  military: '국방·육해공군·해병대 관련 기사를 30분마다 자동으로 모아요.',
  ocs: '해군 OCS·학사장교·사관후보생 관련 기사를 30분마다 자동으로 모아요.',
  org: '(사)해군OCS장교중앙회 관련 기사를 30분마다 자동으로 모으고, 운영진이 직접 올리기도 해요.',
}

export default function News() {
  const me = useMe()
  const [params, setParams] = useSearchParams()
  const loc = useLocation()
  const p = params.get('tab')
  const tab: NewsCategory = p === 'ocs' || p === 'org' ? p : 'military'
  const { data, error, reload } = useLoad(() => api.listNews(tab), [tab], `news-${tab}`)
  useScrollRestore(`news-${tab}`, !!data)
  const [adding, setAdding] = useState(false)

  return (
    <Page title="군 뉴스">
      <Tabs
        value={tab}
        onChange={(v) => setParams({ tab: v }, { replace: true, state: loc.state })}
        items={(['military', 'ocs', 'org'] as NewsCategory[]).map((v) => ({ value: v, label: v === 'ocs' ? 'OCS 동문기사' : NEWS_LABEL[v] }))}
      />
      <p className="px-1 text-xs text-slate-500">{NEWS_DESC[tab]} 같은 내용의 기사는 한 번만 보여드려요.</p>
      {tab === 'org' && me.role === 'admin' && (
        adding ? <AddOrgNews onDone={() => { setAdding(false); reload() }} onCancel={() => setAdding(false)} />
          : <Button variant="secondary" onClick={() => setAdding(true)} className="w-full">+ 중앙회 기사 직접 올리기 (관리자)</Button>
      )}
      <ErrorText>{error}</ErrorText>
      {!data && !error && <Loading />}
      {data && data.length === 0 && <Empty>아직 모인 기사가 없습니다. 잠시 후 다시 확인해 주세요.</Empty>}
      {data && data.length > 0 && (
        <Card className="divide-y divide-slate-100 p-0">
          {data.map((n) => (
            <div key={n.id}>
              <NewsRow n={n} />
              {tab === 'org' && me.role === 'admin' && (
                <button
                  onClick={async () => { if (confirm('이 기사를 목록에서 삭제할까요?')) { await api.deleteNews(n.id); reload() } }}
                  className="-mt-2 block px-4 pb-2 text-xs font-semibold text-red-600"
                >
                  삭제
                </button>
              )}
            </div>
          ))}
        </Card>
      )}
      <a href="https://www.navy.mil.kr" target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-2xl bg-navy-900 p-4 text-white">
        <Icon name="shield" />
        <span className="flex-1 font-semibold">대한민국 해군 공식 홈페이지</span>
        <Icon name="external" size={18} />
      </a>
    </Page>
  )
}

export function NewsDetail() {
  const { id = '' } = useParams()
  const { data: res, error } = useLoad(async () => ({ item: await api.getNews(id) }), [id])
  const data = res?.item
  return (
    <Page title={data?.source || '기사'} back>
      <ErrorText>{error}</ErrorText>
      {!res && !error && <Loading />}
      {res && !data && <Empty>기사를 찾을 수 없습니다.</Empty>}
      {data && (
        <Card className="space-y-3 overflow-hidden p-0">
          {data.image && <Thumb src={data.image} className="aspect-[16/9] w-full" />}
          <div className="space-y-3 p-4 pt-1">
            <p className="pt-3 text-xs font-bold text-navy-600">{NEWS_LABEL[data.category]}</p>
            <h2 className="text-xl leading-snug font-extrabold">{data.title}</h2>
            <p className="text-sm text-slate-500"><b className="text-slate-700">{data.source || '언론사'}</b> · {formatDateTime(data.published)}</p>
            {data.summary && <p className="rounded-xl bg-slate-50 p-3 text-[15px] leading-relaxed text-slate-700">{data.summary}{data.summary.length >= 130 && !/[.…]$/.test(data.summary) ? '…' : ''}</p>}
            <a href={data.link} target="_blank" rel="noreferrer" className="flex items-center justify-center gap-2 rounded-xl bg-navy-900 py-3.5 font-bold text-white">
              {data.source || '언론사'}에서 기사 전문 보기 <Icon name="external" size={18} />
            </a>
            <p className="text-center text-xs text-slate-400">기사의 저작권은 {data.source || '해당 언론사'}에 있습니다. 앱에는 제목·요약·썸네일만 표시해요.</p>
          </div>
        </Card>
      )}
    </Page>
  )
}

function AddOrgNews({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }) {
  const [link, setLink] = useState('')
  const [title, setTitle] = useState('')
  const [source, setSource] = useState('')
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10))
  const [summary, setSummary] = useState('')
  const [error, setError] = useState('')

  async function save() {
    setError('')
    if (!/^https?:\/\//.test(link.trim()) || !title.trim()) return setError('기사 링크(https://…)와 제목을 입력해 주세요.')
    try {
      await api.addOrgNews({ link: link.trim(), title: title.trim(), source: source.trim(), summary: summary.trim().slice(0, 300), published: new Date(`${date}T09:00`).toISOString() })
      onDone()
    } catch (e) {
      setError((e as Error).message)
    }
  }

  return (
    <Card className="space-y-3 ring-2 ring-gold-400">
      <h3 className="font-bold">중앙회 기사 올리기</h3>
      <Field label="기사 링크" hint="기사 페이지 주소를 복사해 붙여넣으세요."><Input value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://" inputMode="url" /></Field>
      <Field label="기사 제목"><Input value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label="언론사"><Input value={source} onChange={(e) => setSource(e.target.value)} placeholder="예) 국방일보" /></Field>
        <Field label="날짜"><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
      </div>
      <Field label="요약 (선택)"><Textarea value={summary} onChange={(e) => setSummary(e.target.value)} rows={2} className="min-h-16" /></Field>
      <ErrorText>{error}</ErrorText>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="secondary" onClick={onCancel}>취소</Button>
        <Button onClick={save}>올리기</Button>
      </div>
    </Card>
  )
}
