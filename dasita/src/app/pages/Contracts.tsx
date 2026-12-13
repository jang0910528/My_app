import { Link, useNavigate, useParams } from 'react-router-dom'
import { CarImage } from '../../components/CarImage'
import { Badge, Button, Card, Empty, Row } from '../../components/ui'
import { date, dateTime, kmShort, manwon, won } from '../../lib/format'
import { cancelApplication, useSession, useStore } from '../../lib/store'
import type { Application, ApplicationStatus } from '../../lib/types'
import { BrokerNotice, Header, Page, SupplierBadge, useLogin } from '../shared'

export const FLOW: ApplicationStatus[] = ['신청접수', '공급사전달', '공급사심사', '승인', '공급사계약', '계약완료', '출고준비', '배송중', '출고완료']
/** 고객 화면용 단계 이름 */
export const FLOW_LABEL = (s: ApplicationStatus, supplier: string) =>
  ({ 신청접수: '다시타 신청 접수', 공급사전달: `${supplier}에 전달`, 공급사심사: `${supplier} 심사`, 승인: '심사 승인', 공급사계약: `${supplier}와 계약 진행`, 계약완료: '계약 체결' } as Partial<Record<ApplicationStatus, string>>)[s] ?? s
export const statusTone = (s: ApplicationStatus) => (s === '부결' || s === '취소' ? 'red' : s === '출고완료' ? 'green' : s === '승인' || s === '공급사계약' || s === '계약완료' ? 'brand' : 'amber') as 'red' | 'green' | 'brand' | 'amber'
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
        return { a, v: d.vehicles.find((x) => x.id === o.vehicleId)!, sup: d.suppliers.find((x) => x.id === o.supplierId)! }
      })
  })
  if (!user) return (<><Header title="신청 현황" /><Empty title="로그인하고 신청 진행 상황을 확인하세요" action={<Button onClick={() => openLogin()}>로그인</Button>} /></>)
  const myCars = data.filter((x) => x.a.status === '출고완료')
  const inProgress = data.filter((x) => ACTIVE(x.a))
  const ended = data.filter((x) => x.a.status === '부결' || x.a.status === '취소')

  return (
    <>
      <Header title="신청 현황" />
      <Page>
        {data.length === 0 && <Empty title="진행 중인 신청이 없어요" action={<Link to="/search"><Button>차량 찾아보기</Button></Link>} />}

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
        {inProgress.map(({ a, v, sup }) => <AppItem key={a.id} a={a} supplier={sup.name} title={`${v.maker} ${v.model}`} />)}
        {ended.length > 0 && <h2 className="mb-2 mt-4 font-bold text-slate-500">종료</h2>}
        {ended.map(({ a, v, sup }) => <AppItem key={a.id} a={a} supplier={sup.name} title={`${v.maker} ${v.model}`} />)}
      </Page>
    </>
  )
}

function AppItem({ a, title, supplier }: { a: Application; title: string; supplier: string }) {
  const idx = FLOW.indexOf(a.status)
  return (
    <Link to={`/contracts/${a.id}`} className="mb-3 block rounded-2xl bg-white p-4 ring-1 ring-slate-200/70">
      <div className="flex items-center justify-between">
        <p className="font-bold">{title}</p>
        <Badge tone={statusTone(a.status)}>{FLOW_LABEL(a.status, supplier)}</Badge>
      </div>
      <p className="mt-0.5 text-sm text-slate-500">{supplier} · {a.quote.term}개월 · 월 {manwon(a.quote.monthly)} · 신청 {date(a.createdAt)}</p>
      {idx >= 0 && (
        <div className="mt-3 flex gap-1">{FLOW.map((s, i) => <span key={s} className={`h-1.5 flex-1 rounded-full ${i <= idx ? 'bg-brand-500' : 'bg-slate-200'}`} />)}</div>
      )}
    </Link>
  )
}

export function ContractDetail() {
  const { id = '' } = useParams()
  const nav = useNavigate()
  const data = useStore((d) => {
    const a = d.applications.find((x) => x.id === id)
    if (!a) return null
    const o = d.offers.find((x) => x.id === a.offerId)!
    return { a, o, v: d.vehicles.find((x) => x.id === o.vehicleId)!, sup: d.suppliers.find((x) => x.id === o.supplierId)!, staff: d.staff.find((s) => s.id === a.staffId) }
  })
  if (!data) return (<><Header back title="신청 상세" /><Empty title="신청 정보를 찾을 수 없어요" /></>)
  const { a, v, sup, staff } = data
  const pol = { ...sup.policy, ...(data.o.policyOverride ?? {}) }
  const idx = FLOW.indexOf(a.status)
  const lastAt = (s: ApplicationStatus) => [...a.history].reverse().find((h) => h.status === s)

  return (
    <>
      <Header back title="신청 진행 상황" />
      <Page className="space-y-3">
        <Card className="flex gap-3 p-4">
          <CarImage body={v.body} color={v.colorHex} className="h-16 w-24 shrink-0 rounded-lg" label={false} />
          <div>
            <p className="font-bold">{v.maker} {v.model}</p>
            <p className="text-sm text-slate-500">{v.plate}</p>
            <div className="mt-1 flex gap-1"><SupplierBadge supplier={sup} /><Badge tone={statusTone(a.status)}>{FLOW_LABEL(a.status, sup.name)}</Badge></div>
          </div>
        </Card>

        {['신청접수', '공급사전달', '공급사심사'].includes(a.status) && (
          <Card className="border-l-4 border-amber-400 p-4">
            <p className="font-semibold">{a.status === '신청접수' ? '신청 내용을 확인하고 있어요' : `${sup.name}가 심사하고 있어요`}</p>
            <p className="mt-1 text-sm text-slate-500">심사는 {sup.name}가 직접 진행합니다 ({pol.screening}). {pol.screeningNote}</p>
          </Card>
        )}
        {(a.status === '승인' || a.status === '공급사계약') && (
          <Card className="border-l-4 border-brand-500 p-4">
            <p className="font-semibold">{a.status === '승인' ? `${sup.name} 심사가 승인되었어요` : `${sup.name}와 계약을 진행해 주세요`}</p>
            <p className="mt-1 text-sm text-slate-500">
              계약서는 다시타가 아닌 <b>{sup.name}</b>와 직접 작성합니다. {pol.contractMethod}.
            </p>
            {pol.contractUrl ? (
              <a href={pol.contractUrl} target="_blank" rel="noreferrer"><Button className="mt-3 w-full">{sup.name} 계약 페이지로 이동</Button></a>
            ) : (
              <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500">{sup.name} 담당자가 계약서를 보내드려요. 받지 못했다면 아래 상담 신청으로 알려주세요.</p>
            )}
          </Card>
        )}
        {a.status === '부결' && (
          <Card className="border-l-4 border-red-400 p-4">
            <p className="font-semibold">{sup.name} 심사가 승인되지 않았어요</p>
            <p className="mt-1 text-sm text-slate-500">렌터카사마다 심사 기준이 달라요. 다른 렌터카사 매물이나 심사 방식이 다른 차량으로 다시 신청할 수 있어요.</p>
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
                  <p className={`text-sm ${done ? 'font-semibold' : 'text-slate-400'}`}>{FLOW_LABEL(s, sup.name)}</p>
                  {h && <p className="text-xs text-slate-500">{dateTime(h.at)}{h.note ? ` · ${h.note}` : ''}</p>}
                </li>
              )
            })}
          </ol>
        </Card>

        <Card className="p-4">
          <h2 className="mb-2 font-bold">신청 조건</h2>
          <Row k="렌터카사" v={sup.name} />
          {a.contractNo && <Row k={`${sup.name} 계약번호`} v={a.contractNo} />}
          <Row k="계약기간" v={`${a.quote.term}개월`} />
          <Row k="약정 주행거리" v={`연 ${kmShort(a.quote.mileage)}`} />
          <Row k="보증금" v={a.quote.deposit ? `${a.quote.depositLabel} (${won(a.quote.deposit)})` : a.quote.depositLabel} />
          <Row k="월 렌트료" v={won(a.quote.monthly)} strong />
          {staff && <Row k="다시타 담당자" v={staff.name} />}
          <Row k="정보 제공 동의" v={`${a.consent.supplierName} · ${date(a.consent.at)}`} />
        </Card>

        {a.documents.length > 0 && (
          <Card className="p-4">
            <h2 className="mb-2 font-bold">제출 서류</h2>
            {a.documents.map((d, i) => <Row key={i} k={d.name} v={date(d.uploadedAt)} />)}
          </Card>
        )}

        <BrokerNotice supplierName={sup.name} />

        {['신청접수', '공급사전달', '공급사심사'].includes(a.status) && (
          <button onClick={() => { if (confirm('신청을 취소할까요?')) cancelApplication(a.id) }} className="w-full py-2 text-sm text-slate-500 underline">신청 취소</button>
        )}
      </Page>

    </>
  )
}
