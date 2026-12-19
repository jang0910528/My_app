import { useState } from 'react'
import { Badge, Button, Card, Empty, ErrorText, Icon, Input, Loading, Page, useLoad } from '../components/ui'
import { api } from '../lib/api'
import { useAuth, useMe } from '../lib/auth'
import { formatDate, won } from '../lib/format'
import { DUES_PERIOD_LABEL, type DuesPeriod } from '../lib/types'

/** 효성CMS 자동이체 간편 동의(정기 납부 신청) 링크.
 *  기관 코드가 붙은 전체 링크를 받으면 여기에 넣어요. 비어 있으면 자동이체 카드가 숨겨져요. */
const CMS_URL: string = ''

const PRESETS: Record<DuesPeriod, number[]> = {
  month: [10000, 20000, 30000, 50000, 100000],
  year: [200000, 300000],
}

export default function DuesPage() {
  const me = useMe()
  const { refresh } = useAuth()
  const year = new Date().getFullYear()
  const { data } = useLoad(async () => {
    const [settings, dues, months] = await Promise.all([api.getSettings(), api.listMyDues(), api.listMyDuesMonths().catch(() => [])])
    return { settings, dues, months }
  })
  const [optIn, setOptIn] = useState(me.dues_opt_in)
  const [period, setPeriod] = useState<DuesPeriod>(me.dues_opt_in ? (me.dues_period ?? 'year') : 'month')
  const [amount, setAmount] = useState(me.dues_amount ? String(me.dues_amount) : '')
  const [msg, setMsg] = useState('')
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)

  if (!data) return <Page title="회비" back><Loading /></Page>
  const thisYear = data.dues.find((d) => d.year === year && d.paid_at)
  const myMonths = new Set(data.months.filter((m) => m.year === year && m.paid_at).map((m) => m.month))
  const monthly = me.dues_period === 'month'
  const curMonth = new Date().getMonth() + 1
  // 내 납부 내역: 연 납부 기록 + 월 납부 기록(연도별로 묶음)
  const history = [
    ...data.dues.map((d) => ({ year: d.year, amount: d.amount, sub: `${d.paid_at ? formatDate(d.paid_at) : '미납'}${d.note ? ` · ${d.note}` : ''}` })),
    ...[...new Set(data.months.filter((m) => m.paid_at).map((m) => m.year))].map((y) => {
      const ms = data.months.filter((m) => m.year === y && m.paid_at).sort((a, b) => a.month - b.month)
      return { year: y, amount: ms.reduce((s, m) => s + m.amount, 0), sub: `월 납부 ${ms.length}개월 (${ms.map((m) => m.month).join('·')}월)` }
    }),
  ].sort((a, b) => b.year - a.year)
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
        <Card className={`space-y-1 text-center ${(monthly ? myMonths.size >= curMonth : thisYear) ? 'bg-emerald-50 ring-emerald-200' : 'bg-amber-50 ring-amber-200'}`}>
          <p className="text-sm text-slate-600">{year}년 내 회비</p>
          <p className="text-3xl font-extrabold"><span className="mr-1 text-lg font-bold text-slate-500">{me.dues_period === 'month' ? '매월' : '연'}</span>{won(me.dues_amount)}</p>
          {monthly ? (
            <>
              <Badge tone={myMonths.size >= curMonth ? 'green' : myMonths.size ? 'navy' : 'gold'}>{myMonths.size ? `${myMonths.size}개월 납부 확인` : '입금 확인 전'}</Badge>
              <div className="grid grid-cols-6 gap-1 pt-2">
                {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                  <span key={m} className={`rounded-md py-1 text-xs font-semibold ${myMonths.has(m) ? 'bg-navy-900 text-white' : 'bg-white text-slate-400 ring-1 ring-slate-200'}`}>{m}월</span>
                ))}
              </div>
            </>
          ) : thisYear ? <Badge tone="green">납부 확인 · {formatDate(thisYear.paid_at!)}</Badge> : <Badge tone="gold">입금 확인 전</Badge>}
        </Card>
      )}

      {CMS_URL && <Card className="space-y-2">
        <h2 className="font-bold">자동이체 정기 납부</h2>
        <p className="text-sm text-slate-600">매달 직접 입금하지 않아도 정해진 날 자동으로 납부돼요. 효성CMS 간편 동의 화면에서 신청해 주세요.</p>
        <a
          href={CMS_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="flex w-full items-center justify-center gap-1 rounded-xl bg-navy-900 py-3 text-sm font-bold text-white"
        >
          자동이체 신청하기 <Icon name="external" size={16} />
        </a>
        <p className="text-xs text-slate-500">신청 화면은 효성CMS에서 열려요. 신청 후에는 위에서 납부 방식과 금액도 맞춰 저장해 주세요.</p>
      </Card>}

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
        {history.length === 0 && <Empty>납부 내역이 없습니다.</Empty>}
        <div className="divide-y divide-slate-100">
          {history.map((d, i) => (
            <div key={`${d.year}-${i}`} className="flex items-center justify-between py-2.5 text-[15px]">
              <span>{d.year}년</span>
              <span className="text-right">
                {won(d.amount)}
                <span className="block text-xs text-slate-500">{d.sub}</span>
              </span>
            </div>
          ))}
        </div>
      </Card>
    </Page>
  )
}
