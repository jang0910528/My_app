import { Badge, Card, Empty, Loading, Page, useLoad } from '../components/ui'
import { api } from '../lib/api'
import { formatDate, won } from '../lib/format'

export default function DuesPage() {
  const year = new Date().getFullYear()
  const { data } = useLoad(async () => {
    const [settings, dues] = await Promise.all([api.getSettings(), api.listMyDues()])
    return { settings, dues }
  })
  if (!data) return <Page title="회비" back><Loading /></Page>
  const thisYear = data.dues.find((d) => d.year === year && d.paid_at)

  return (
    <Page title="회비" back>
      <Card className={`space-y-2 text-center ${thisYear ? 'bg-emerald-50 ring-emerald-200' : 'bg-amber-50 ring-amber-200'}`}>
        <p className="text-sm text-slate-600">{year}년 연회비</p>
        <p className="text-3xl font-extrabold">{won(data.settings.annual_dues)}</p>
        {thisYear ? <Badge tone="green">납부 완료 · {formatDate(thisYear.paid_at!)}</Badge> : <Badge tone="gold">미납</Badge>}
      </Card>

      {data.settings.dues_account && (
        <Card className="space-y-2">
          <h2 className="font-bold">입금 계좌</h2>
          <div className="flex items-center gap-2 rounded-xl bg-slate-50 p-3">
            <span className="flex-1 text-[15px] font-medium">{data.settings.dues_account}</span>
            <button
              onClick={() => navigator.clipboard?.writeText(data.settings.dues_account).then(() => alert('계좌번호를 복사했습니다.'))}
              className="rounded-lg bg-white px-3 py-1.5 text-xs font-semibold ring-1 ring-slate-200"
            >
              복사
            </button>
          </div>
          <p className="text-xs text-slate-500">입금자명은 "기수+이름"(예: 120홍길동)으로 해 주세요. 운영진이 확인 후 납부 처리합니다.</p>
        </Card>
      )}

      <Card>
        <h2 className="mb-2 font-bold">내 납부 내역</h2>
        {data.dues.length === 0 && <Empty>납부 내역이 없습니다.</Empty>}
        <div className="divide-y divide-slate-100">
          {data.dues.map((d) => (
            <div key={d.year} className="flex items-center justify-between py-2.5 text-[15px]">
              <span>{d.year}년</span>
              <span className="text-right">
                {won(d.amount)}
                <span className="block text-xs text-slate-500">{d.paid_at ? formatDate(d.paid_at) : '미납'}{d.note && ` · ${d.note}`}</span>
              </span>
            </div>
          ))}
        </div>
      </Card>
    </Page>
  )
}
