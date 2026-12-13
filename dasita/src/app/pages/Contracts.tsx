import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { CarImage } from '../../components/CarImage'
import { Badge, Button, Card, Empty, Row, Sheet } from '../../components/ui'
import { date, dateTime, kmShort, manwon, won } from '../../lib/format'
import { cancelApplication, signContract, submitDocuments, useSession, useStore } from '../../lib/store'
import type { Application, ApplicationStatus } from '../../lib/types'
import { Header, Page, useLogin } from '../shared'

export const FLOW: ApplicationStatus[] = ['신청', '서류대기', '심사중', '승인', '계약완료', '출고준비', '배송중', '출고완료']
export const statusTone = (s: ApplicationStatus) => (s === '부결' || s === '취소' ? 'red' : s === '출고완료' ? 'green' : s === '승인' || s === '계약완료' ? 'brand' : 'amber') as 'red' | 'green' | 'brand' | 'amber'
const ACTIVE = (a: Application) => !['출고완료', '부결', '취소'].includes(a.status)

export default function Contracts() {
  const user = useSession()
  const openLogin = useLogin()
  const data = useStore((d) => {
    if (!user) return []
    return d.applications
      .filter((a) => a.userId === user.id)
      .map((a) => {
        const o = d.offers.find((x) => x.id === a.offerId)!
        return { a, v: d.vehicles.find((x) => x.id === o.vehicleId)! }
      })
  })
  if (!user) return (<><Header title="계약 관리" /><Empty title="로그인하고 계약 진행 상황을 확인하세요" action={<Button onClick={() => openLogin()}>로그인</Button>} /></>)
  const myCars = data.filter((x) => x.a.status === '출고완료')
  const inProgress = data.filter((x) => ACTIVE(x.a))
  const ended = data.filter((x) => x.a.status === '부결' || x.a.status === '취소')

  return (
    <>
      <Header title="계약 관리" />
      <Page>
        {data.length === 0 && <Empty title="진행 중인 계약이 없어요" action={<Link to="/search"><Button>차량 찾아보기</Button></Link>} />}

        {myCars.length > 0 && (
          <>
            <h2 className="mb-2 font-bold">내 차량</h2>
            {myCars.map(({ a, v }) => {
              const start = new Date(a.contractStartsAt ?? a.createdAt)
              const end = new Date(start)
              end.setMonth(end.getMonth() + a.quote.term)
              const left = Math.max(0, Math.round((end.getTime() - Date.now()) / 864e5))
              const nextService = new Date(Date.now() + 23 * 864e5)
              return (
                <Link key={a.id} to={`/contracts/${a.id}`} className="mb-3 block overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200/70">
                  <div className="flex gap-3 p-4">
                    <CarImage body={v.body} color={v.colorHex} className="h-16 w-24 shrink-0 rounded-lg" label={false} />
                    <div className="min-w-0">
                      <p className="font-bold">{v.maker} {v.model}</p>
                      <p className="text-sm text-slate-500">{v.plate} · 월 {manwon(a.quote.monthly)}</p>
                      <p className="text-xs text-slate-400">{date(start.toISOString())} ~ {date(end.toISOString())}</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 divide-x divide-slate-100 border-t border-slate-100 text-center text-sm">
                    <div className="py-2.5"><p className="text-xs text-slate-500">계약 만기까지</p><p className="font-bold">{left}일</p></div>
                    <div className="py-2.5"><p className="text-xs text-slate-500">다음 정기점검</p><p className="font-bold">{date(nextService.toISOString())}</p></div>
                  </div>
                </Link>
              )
            })}
          </>
        )}

        {inProgress.length > 0 && <h2 className="mb-2 mt-4 font-bold">진행 중</h2>}
        {inProgress.map(({ a, v }) => <AppItem key={a.id} a={a} title={`${v.maker} ${v.model}`} />)}
        {ended.length > 0 && <h2 className="mb-2 mt-4 font-bold text-slate-500">종료</h2>}
        {ended.map(({ a, v }) => <AppItem key={a.id} a={a} title={`${v.maker} ${v.model}`} />)}
      </Page>
    </>
  )
}

function AppItem({ a, title }: { a: Application; title: string }) {
  const idx = FLOW.indexOf(a.status)
  return (
    <Link to={`/contracts/${a.id}`} className="mb-3 block rounded-2xl bg-white p-4 ring-1 ring-slate-200/70">
      <div className="flex items-center justify-between">
        <p className="font-bold">{title}</p>
        <Badge tone={statusTone(a.status)}>{a.status}</Badge>
      </div>
      <p className="mt-0.5 text-sm text-slate-500">{a.quote.term}개월 · 월 {manwon(a.quote.monthly)} · 신청 {date(a.createdAt)}</p>
      {idx >= 0 && (
        <div className="mt-3 flex gap-1">{FLOW.map((s, i) => <span key={s} className={`h-1.5 flex-1 rounded-full ${i <= idx ? 'bg-brand-500' : 'bg-slate-200'}`} />)}</div>
      )}
    </Link>
  )
}

export function ContractDetail() {
  const { id = '' } = useParams()
  const nav = useNavigate()
  const [esign, setEsign] = useState(false)
  const data = useStore((d) => {
    const a = d.applications.find((x) => x.id === id)
    if (!a) return null
    const o = d.offers.find((x) => x.id === a.offerId)!
    return { a, o, v: d.vehicles.find((x) => x.id === o.vehicleId)!, staff: d.staff.find((s) => s.id === a.staffId) }
  })
  if (!data) return (<><Header back title="계약 상세" /><Empty title="계약 정보를 찾을 수 없어요" /></>)
  const { a, v, staff } = data
  const idx = FLOW.indexOf(a.status)
  const lastAt = (s: ApplicationStatus) => [...a.history].reverse().find((h) => h.status === s)

  return (
    <>
      <Header back title="계약 진행 상황" />
      <Page className="space-y-3">
        <Card className="flex gap-3 p-4">
          <CarImage body={v.body} color={v.colorHex} className="h-16 w-24 shrink-0 rounded-lg" label={false} />
          <div>
            <p className="font-bold">{v.maker} {v.model}</p>
            <p className="text-sm text-slate-500">{v.plate}</p>
            <div className="mt-1"><Badge tone={statusTone(a.status)}>{a.status}</Badge></div>
          </div>
        </Card>

        {a.status === '서류대기' && (
          <Card className="border-l-4 border-amber-400 p-4">
            <p className="font-semibold">심사 서류를 제출해 주세요</p>
            <p className="mt-1 text-sm text-slate-500">운전면허증, 소득 증빙, 주민등록등본이 필요해요.</p>
            <Button className="mt-3 w-full" onClick={() => submitDocuments(a.id, ['운전면허증', '소득 증빙', '주민등록등본'])}>서류 제출하기 (체험)</Button>
          </Card>
        )}
        {a.status === '승인' && (
          <Card className="border-l-4 border-brand-500 p-4">
            <p className="font-semibold">심사가 승인되었어요</p>
            <p className="mt-1 text-sm text-slate-500">전자계약서에 서명하면 출고 일정을 잡아드려요.</p>
            <Button className="mt-3 w-full" onClick={() => setEsign(true)}>전자계약 진행</Button>
          </Card>
        )}
        {a.status === '부결' && (
          <Card className="border-l-4 border-red-400 p-4">
            <p className="font-semibold">이번 심사는 승인되지 않았어요</p>
            <p className="mt-1 text-sm text-slate-500">보증금을 높이거나 다른 차량으로 다시 진행할 수 있어요. 상담사가 곧 연락드립니다.</p>
            <Button variant="outline" className="mt-3 w-full" onClick={() => nav('/search')}>다른 차량 보기</Button>
          </Card>
        )}

        <Card className="p-4">
          <h2 className="mb-3 font-bold">진행 단계</h2>
          <ol className="relative space-y-4 pl-6">
            <span className="absolute bottom-2 left-[9px] top-2 w-px bg-slate-200" />
            {FLOW.map((s, i) => {
              const h = lastAt(s)
              const done = idx >= i
              return (
                <li key={s} className="relative">
                  <span className={`absolute -left-6 top-0.5 h-[18px] w-[18px] rounded-full border-2 ${done ? 'border-brand-600 bg-brand-600' : 'border-slate-300 bg-white'} ${i === idx ? 'ring-4 ring-brand-100' : ''}`} />
                  <p className={`text-sm ${done ? 'font-semibold' : 'text-slate-400'}`}>{s}</p>
                  {h && <p className="text-xs text-slate-500">{dateTime(h.at)}{h.note ? ` · ${h.note}` : ''}</p>}
                </li>
              )
            })}
          </ol>
        </Card>

        <Card className="p-4">
          <h2 className="mb-2 font-bold">계약 조건</h2>
          {a.contractNo && <Row k="계약번호" v={a.contractNo} />}
          <Row k="계약기간" v={`${a.quote.term}개월`} />
          <Row k="약정 주행거리" v={`연 ${kmShort(a.quote.mileage)}`} />
          <Row k="보증금" v={won(a.quote.deposit)} />
          <Row k="선납금" v={won(a.quote.prepay)} />
          <Row k="월 렌트료" v={won(a.quote.monthly)} strong />
          {staff && <Row k="담당 상담사" v={staff.name} />}
        </Card>

        {a.documents.length > 0 && (
          <Card className="p-4">
            <h2 className="mb-2 font-bold">제출 서류</h2>
            {a.documents.map((d, i) => <Row key={i} k={d.name} v={date(d.uploadedAt)} />)}
          </Card>
        )}

        {['신청', '서류대기', '심사중'].includes(a.status) && (
          <button onClick={() => { if (confirm('신청을 취소할까요?')) cancelApplication(a.id) }} className="w-full py-2 text-sm text-slate-500 underline">신청 취소</button>
        )}
      </Page>

      <Sheet open={esign} onClose={() => setEsign(false)} title="전자계약">
        <div className="space-y-3 text-sm">
          <div className="max-h-48 overflow-y-auto rounded-xl bg-slate-50 p-3 text-slate-600">
            <p className="font-semibold text-slate-800">자동차 장기대여 계약서</p>
            <p className="mt-2">차량: {v.maker} {v.model} ({v.plate})</p>
            <p>기간: {a.quote.term}개월 / 월 대여료: {won(a.quote.monthly)} / 보증금: {won(a.quote.deposit)}</p>
            <p className="mt-2">제1조 (목적) 이 계약은 대여사업자가 차량을 임차인에게 대여하고 임차인이 대여료를 지급하는 데 필요한 사항을 정합니다. …</p>
            <p className="mt-2">실제 서비스에서는 전자서명 업체의 서명 화면으로 연결됩니다.</p>
          </div>
          <p className="text-xs text-slate-500">서명하면 계약이 확정되고, 이후 출고 단계는 관리자가 진행합니다.</p>
          <Button className="w-full" onClick={() => { signContract(a.id); setEsign(false) }}>계약서에 서명하기</Button>
        </div>
      </Sheet>
    </>
  )
}
