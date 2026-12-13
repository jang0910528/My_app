import { Card, Empty, ErrorText, Icon, Loading, Page, useLoad } from '../components/ui'
import { api } from '../lib/api'

function ago(iso: string) {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000)
  if (m < 60) return `${Math.max(1, m)}분 전`
  if (m < 60 * 24) return `${Math.round(m / 60)}시간 전`
  return `${Math.round(m / 1440)}일 전`
}

export default function News() {
  const { data, error, reload, setData } = useLoad(() => api.listNews())

  return (
    <Page
      title="해군 뉴스"
      action={
        <button onClick={() => { setData(null); reload() }} className="rounded-full bg-white/10 px-3 py-1.5 text-sm font-semibold">
          새로고침
        </button>
      }
    >
      <a href="https://www.navy.mil.kr" target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-2xl bg-navy-900 p-4 text-white">
        <Icon name="shield" />
        <span className="flex-1 font-semibold">대한민국 해군 공식 홈페이지</span>
        <Icon name="chevron" size={18} />
      </a>
      <p className="px-1 text-xs text-slate-500">최근 30일 해군 관련 기사를 여러 언론사에서 모아 보여드려요. 기사를 누르면 원문으로 이동합니다.</p>
      <ErrorText>{error}</ErrorText>
      {!data && !error && <Loading />}
      {data && data.length === 0 && <Empty>불러온 기사가 없습니다. 잠시 후 새로고침해 주세요.</Empty>}
      {data && data.length > 0 && (
        <Card className="divide-y divide-slate-100 p-0">
          {data.map((n) => (
            <a key={n.link} href={n.link} target="_blank" rel="noreferrer" className="block px-4 py-3.5">
              <p className="text-[15px] leading-snug font-semibold">{n.title}</p>
              {n.summary && <p className="mt-1 line-clamp-2 text-sm text-slate-500">{n.summary}</p>}
              <p className="mt-1 text-xs text-slate-400">{n.source}{n.source && ' · '}{ago(n.published)}</p>
            </a>
          ))}
        </Card>
      )}
    </Page>
  )
}
