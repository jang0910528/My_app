import { Card, Empty, ErrorText, Icon, Loading, Page, useLoad } from '../components/ui'
import { api } from '../lib/api'
import { useMe } from '../lib/auth'

export default function Chats() {
  const me = useMe()
  const { data, error } = useLoad(() => api.listCohortChats())
  const sorted = [...(data ?? [])].sort((a, b) => Number(b.cohort === me.cohort) - Number(a.cohort === me.cohort) || a.cohort - b.cohort)

  return (
    <Page title="기수별 단톡방" back>
      <p className="px-1 text-sm text-slate-500">카카오톡 오픈채팅방으로 연결됩니다. 링크 등록·변경은 운영진에게 요청하세요.</p>
      <ErrorText>{error}</ErrorText>
      {!data && !error && <Loading />}
      {data && data.length === 0 && <Empty>등록된 단톡방이 없습니다.</Empty>}
      {sorted.length > 0 && (
        <Card className="divide-y divide-slate-100 p-0">
          {sorted.map((c) => (
            <a key={c.cohort} href={c.url} target="_blank" rel="noreferrer" className="flex items-center gap-3 px-4 py-3.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#FEE500] text-[#191919]"><Icon name="chat" size={20} /></span>
              <span className="flex-1 font-semibold">
                {c.cohort}기 단톡방
                {c.cohort === me.cohort && <span className="ml-1.5 text-xs font-bold text-navy-600">내 기수</span>}
              </span>
              <span className="text-slate-300"><Icon name="chevron" size={18} /></span>
            </a>
          ))}
        </Card>
      )}
    </Page>
  )
}
