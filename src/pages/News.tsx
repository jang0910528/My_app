import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Card, Empty, ErrorText, Icon, Loading, Page, Tabs, useLoad } from '../components/ui'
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

export default function News() {
  const [params, setParams] = useSearchParams()
  const tab = (params.get('tab') === 'ocs' ? 'ocs' : 'military') as NewsCategory
  const { data, error } = useLoad(() => api.listNews(tab), [tab])

  return (
    <Page title="군 뉴스">
      <Tabs
        value={tab}
        onChange={(v) => setParams({ tab: v }, { replace: true })}
        items={[
          { value: 'military', label: '군 소식' },
          { value: 'ocs', label: 'OCS 동문 소식' },
        ]}
      />
      <p className="px-1 text-xs text-slate-500">
        {tab === 'military' ? '국방·육해공군·해병대 관련 기사' : '해군 OCS·학사장교·사관후보생 관련 기사'}를 30분마다 자동으로 모아요. 같은 내용의 기사는 한 번만 보여드려요.
      </p>
      <ErrorText>{error}</ErrorText>
      {!data && !error && <Loading />}
      {data && data.length === 0 && <Empty>아직 모인 기사가 없습니다. 잠시 후 다시 확인해 주세요.</Empty>}
      {data && data.length > 0 && (
        <Card className="divide-y divide-slate-100 p-0">
          {data.map((n) => <NewsRow key={n.id} n={n} />)}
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
            <p className="pt-3 text-xs font-bold text-navy-600">{data.category === 'ocs' ? 'OCS 동문 소식' : '군 소식'}</p>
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
