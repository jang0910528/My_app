import { useState } from 'react'
import { Badge, Button, Card, Empty, ErrorText, Input, Loading, Page, useLoad } from '../components/ui'
import { api } from '../lib/api'
import { useAuth, useMe } from '../lib/auth'
import { formatDate, won } from '../lib/format'
import { DUES_PERIOD_LABEL, type DuesPeriod } from '../lib/types'

const PRESETS: Record<DuesPeriod, number[]> = {
  month: [10000, 20000, 30000, 50000, 100000],
  year: [200000, 300000],
}

export default function DuesPage() {
  const me = useMe()
  const { refresh } = useAuth()
  const year = new Date().getFullYear()
  const { data } = useLoad(async () => {
    const [settings, dues] = await Promise.all([api.getSettings(), api.listMyDues()])
    return { settings, dues }
  })
  const [optIn, setOptIn] = useState(me.dues_opt_in)
  const [period, setPeriod] = useState<DuesPeriod>(me.dues_opt_in ? (me.dues_period ?? 'year') : 'month')
  const [amount, setAmount] = useState(me.dues_amount ? String(me.dues_amount) : '')
  const [msg, setMsg] = useState('')
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)

  if (!data) return <Page title="회비" back><Loading /></Page>
  const thisYear = data.dues.find((d) => d.year === year && d.paid_at)
  const changed = optIn !== me.dues_opt_in || Number(amount || 0) !== me.dues_amount || (optIn && period !== (me.dues_period ?? 'year'))

  async function save() {
    setError('')
    setMsg('')
    const n = Number(amount.replace(/\D/g, '') || 0)
    if (optIn && n <= 0) return setError('납부할 금액을 입력해 주세요.')
    try {
      await api.updateMyProfile({ dues_opt_in: optIn, dues_amount: optIn ? n : 0, dues_period: period })
      await refresh()
      setMsg(optIn ? `회비 ${DUES_PERIOD_LABEL[period]} ${won(n)}으로 저장했습니다.` : '회비 납부 미참여로 저장했습니다.')
    } catch (e) {
      setError((e as Error).message)
    }
  }

  return (
    <Page title="회비" back>
      <Card className="space-y-3">
        <div>
          <h2 className="font-bold">회비 납부 참여</h2>
          <p className="text-sm text-slate-500">회비는 자율 참여예요. 참여하시면 금액을 직접 정해 주세요.</p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button onClick={() => setOptIn(true)} className={`rounded-xl py-3 text-sm font-bold ring-1 ${optIn ? 'bg-navy-900 text-white ring-navy-900' : 'bg-white text-slate-600 ring-slate-200'}`}>
            납부할게요
          </button>
          <button onClick={() => setOptIn(false)} className={`rounded-xl py-3 text-sm font-bold ring-1 ${!optIn ? 'bg-navy-900 text-white ring-navy-900' : 'bg-white text-slate-600 ring-slate-200'}`}>
            이번엔 미참여
          </button>
        </div>
        {optIn && (
          <div className="space-y-2">
            <label className="block text-sm font-medium text-slate-700">납부 방식</label>
            <div className="flex gap-1 rounded-xl bg-slate-100 p-1">
              {(['month', 'year'] as DuesPeriod[]).map((v) => (
                <button
                  key={v}
                  onClick={() => { if (v !== period) { setPeriod(v); setAmount('') } }}
                  className={`flex-1 rounded-lg py-2 text-sm font-semibold ${period === v ? 'bg-white text-navy-900 shadow-sm' : 'text-slate-500'}`}
                >
                  {DUES_PERIOD_LABEL[v]}
                </button>
              ))}
            </div>
            <label className="block pt-1 text-sm font-medium text-slate-700">{period === 'month' ? '매월 납부 금액 (원)' : '연 납부 금액 (원)'}</label>
            <Input value={amount ? Number(amount).toLocaleString('ko-KR') : ''} inputMode="numeric" placeholder={period === 'month' ? '예: 20,000' : '예: 200,000'} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ''))} />
            <div className="flex flex-wrap gap-2">
              {PRESETS[period].map((p) => (
                <button key={p} onClick={() => setAmount(String(p))} className={`rounded-full border px-3 py-1.5 text-sm ${Number(amount) === p ? 'border-navy-600 bg-navy-50 font-bold text-navy-900' : 'border-slate-200 bg-white'}`}>
                  {won(p)}
                </button>
              ))}
            </div>
          </div>
        )}
        <ErrorText>{error}</ErrorText>
        {msg && <p className="text-sm font-semibold text-emerald-700">{msg}</p>}
        <Button onClick={save} disabled={!changed} className="w-full">저장</Button>
      </Card>

      {me.dues_opt_in && (
        <Card className={`space-y-1 text-center ${thisYear ? 'bg-emerald-50 ring-emerald-200' : 'bg-amber-50 ring-amber-200'}`}>
          <p className="text-sm text-slate-600">{year}년 내 회비</p>
          <p className="text-3xl font-extrabold"><span className="mr-1 text-lg font-bold text-slate-500">{me.dues_period === 'month' ? '매월' : '연'}</span>{won(me.dues_amount)}</p>
          {thisYear ? <Badge tone="green">납부 확인 · {formatDate(thisYear.paid_at!)}</Badge> : <Badge tone="gold">입금 확인 전</Badge>}
        </Card>
      )}

      {data.settings.dues_account && (
        <Card className="space-y-2">
          <h2 className="font-bold">입금 계좌</h2>
          <div className="space-y-2 rounded-xl bg-slate-50 p-3">
            <p className="text-[17px] font-bold tracking-tight whitespace-nowrap">{data.settings.dues_account}</p>
            {data.settings.dues_holder && <p className="text-sm text-slate-600">예금주 : {data.settings.dues_holder}</p>}
            <button
              onClick={() => navigator.clipboard?.writeText(data.settings.dues_account.replace(/[^0-9-]/g, '').replace(/^-+|-+$/g, '')).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500) }).catch(() => {})}
              className="w-full rounded-lg bg-white py-2 text-sm font-semibold ring-1 ring-slate-200"
            >
              {copied ? '복사됨' : '계좌번호 복사'}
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
