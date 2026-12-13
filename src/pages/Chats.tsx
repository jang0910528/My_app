import { Card, Empty, ErrorText, Icon, Loading, Page, useLoad } from '../components/ui'
import { api } from '../lib/api'
import { useMe } from '../lib/auth'

export default function Chats() {
  const me = useMe()
  const { data, error } = useLoad(() => api.listChatRooms())
  const rooms = [...(data ?? [])].sort((a, b) => Number(b.cohort === me.cohort) - Number(a.cohort === me.cohort) || a.cohort - b.cohort)

  return (
    <Page title="기수별 단톡방" back>
      <p className="px-1 text-sm text-slate-500">
        카카오톡 오픈채팅으로 연결돼요. 방에 따라 카카오톡에서 방장 승인이나 참여 코드가 필요할 수 있어요.
      </p>
      <ErrorText>{error}</ErrorText>
      {!data && !error && <Loading />}
      {data && rooms.length === 0 && <Empty>등록된 단톡방이 없습니다.</Empty>}
      {rooms.length > 0 && (
        <Card className="divide-y divide-slate-100 p-0">
          {rooms.map((r) => (
            <div key={r.cohort} className="flex items-center gap-3 px-4 py-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FEE500] text-[#191919]"><Icon name="chat" size={20} /></span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold">
                  {r.cohort}기 단톡방
                  {r.cohort === me.cohort && <span className="ml-1.5 text-xs font-bold text-navy-600">내 기수</span>}
                </p>
                <p className="text-xs text-slate-500">방장 {r.owner_name || '운영진'}</p>
              </div>
              {r.url ? (
                <a href={r.url} target="_blank" rel="noreferrer" className="rounded-xl bg-[#FEE500] px-3 py-2 text-xs font-bold text-[#191919]">입장하기</a>
              ) : (
                <span className="text-xs text-slate-400">준비 중</span>
              )}
            </div>
          ))}
        </Card>
      )}
    </Page>
  )
}
