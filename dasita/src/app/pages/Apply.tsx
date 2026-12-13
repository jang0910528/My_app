import { useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Badge, Button, Card, Empty, Field, Icon, Input, Row } from '../../components/ui'
import { kmShort, won } from '../../lib/format'
import { eligible } from '../../lib/pricing'
import { createApplication, listing, quote, useSession, useStore } from '../../lib/store'
import { BrokerNotice, Header, Page, SupplierBadge } from '../shared'

/**
 * 렌트 신청: 조건·자격 확인 → 본인인증 → 서류·정보 제공 동의
 * 다시타는 신청을 받아 렌터카사에 전달할 뿐, 심사와 계약은 렌터카사가 합니다.
 */
export default function Apply() {
  const { id = '' } = useParams()
  const [params] = useSearchParams()
  const nav = useNavigate()
  const user = useSession()
  const l = useStore(() => listing(id))
  const [step, setStep] = useState(0)
  const [age, setAge] = useState('')
  const [licenseYears, setLicenseYears] = useState('')
  const [files, setFiles] = useState<Record<string, string>>({})
  const [verifying, setVerifying] = useState(false)
  const [agree, setAgree] = useState({ collect: false, provide: false })

  if (!l || !user) return (<><Header back title="렌트 신청" /><Empty title="신청할 수 없는 차량이에요" /></>)
  const { policy: pol, supplier: sup } = l
  const input = {
    term: Number(params.get('term')) || l.baseQuote.term,
    mileage: Number(params.get('mileage')) || l.baseQuote.mileage,
    depositOption: Number(params.get('dep')) || 0,
    prepayRate: Number(params.get('pre')) || 0,
  }
  const q = quote(l.offer.id, input)
  const steps = ['조건·자격 확인', '본인인증', '서류·동의']
  const problems = age && licenseYears ? eligible(pol, Number(age), Number(licenseYears)) : []

  const submit = () => {
    const a = createApplication(l.offer.id, input, {
      age: Number(age),
      licenseYears: Number(licenseYears),
      documents: pol.requiredDocs.map((d) => `${d} (${files[d]})`),
    })
    nav(`/contracts/${a.id}`, { replace: true })
  }

  return (
    <>
      <Header back title="렌트 신청" />
      <Page>
        <div className="mb-5 flex items-center gap-2">
          {steps.map((s, i) => (
            <div key={s} className="flex flex-1 items-center gap-2">
              <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-bold ${i < step ? 'bg-brand-600 text-white' : i === step ? 'bg-brand-100 text-brand-700 ring-2 ring-brand-600' : 'bg-slate-200 text-slate-500'}`}>{i < step ? '✓' : i + 1}</span>
              <span className={`text-sm ${i === step ? 'font-bold' : 'text-slate-500'}`}>{s}</span>
              {i < steps.length - 1 && <span className="h-px flex-1 bg-slate-200" />}
            </div>
          ))}
        </div>

        {step === 0 && (
          <div className="space-y-3">
            <Card className="p-4">
              <div className="mb-1 flex items-center gap-1.5"><SupplierBadge supplier={sup} /><Badge>{pol.screening}</Badge></div>
              <p className="font-bold">{l.vehicle.maker} {l.vehicle.model} {l.vehicle.trim}</p>
              <p className="text-sm text-slate-500">{l.vehicle.plate}</p>
              <div className="mt-3 border-t border-slate-100 pt-2">
                <Row k="계약기간" v={`${q.term}개월`} />
                <Row k="약정 주행거리" v={`연 ${kmShort(q.mileage)}`} />
                <Row k="보증금" v={won(q.deposit)} />
                <Row k="선납금" v={won(q.prepay)} />
                <Row k="월 렌트료" v={won(q.monthly)} strong />
              </div>
            </Card>
            <Card className="p-4">
              <p className="mb-1 font-bold">{sup.name} 신청 자격</p>
              <p className="mb-3 text-sm text-slate-500">만 {pol.minAge}세 이상, 운전면허 취득 {pol.minLicenseYears}년 이상 · 운전자 범위: {pol.driverScope}</p>
              <div className="grid grid-cols-2 gap-3">
                <Field label="만 나이"><Input type="number" inputMode="numeric" value={age} onChange={(e) => setAge(e.target.value)} placeholder="예: 32" /></Field>
                <Field label="면허 취득 후 (년)"><Input type="number" inputMode="numeric" value={licenseYears} onChange={(e) => setLicenseYears(e.target.value)} placeholder="예: 5" /></Field>
              </div>
              {problems.length > 0 && (
                <div className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">
                  {problems.map((p) => <p key={p}>{p}</p>)}
                  <p className="mt-1 text-xs">조건이 맞는 다른 렌터카사 매물을 검색에서 찾아보세요.</p>
                </div>
              )}
            </Card>
            <Button className="w-full" size="lg" disabled={!age || !licenseYears || problems.length > 0} onClick={() => setStep(1)}>다음</Button>
            {problems.length > 0 && <Button variant="outline" className="w-full" onClick={() => nav(`/search?age=${age}`)}>내 나이로 신청 가능한 차량 보기</Button>}
          </div>
        )}

        {step === 1 && (
          <Card className="p-5 text-center">
            <Icon name="user" className="mx-auto h-12 w-12 text-brand-600" />
            <p className="mt-3 text-lg font-bold">본인인증을 진행해 주세요</p>
            <p className="mt-1 text-sm text-slate-500">휴대폰 본인확인 서비스로 명의를 확인합니다.</p>
            <Button
              className="mt-5 w-full"
              size="lg"
              disabled={verifying}
              onClick={() => {
                setVerifying(true)
                setTimeout(() => { setVerifying(false); setStep(2) }, 900)
              }}
            >
              {verifying ? '인증 확인 중…' : '휴대폰 본인인증'}
            </Button>
            <p className="mt-2 text-xs text-slate-400">체험 모드에서는 인증이 바로 완료됩니다.</p>
          </Card>
        )}

        {step === 2 && (
          <div className="space-y-3">
            <p className="text-sm text-slate-600">{sup.name} 심사에 필요한 서류예요. 렌터카사마다 필요한 서류가 다릅니다.</p>
            {pol.requiredDocs.map((d) => (
              <label key={d} className="flex cursor-pointer items-center gap-3 rounded-2xl bg-white p-4 ring-1 ring-slate-200/70">
                <div className="flex-1">
                  <p className="font-semibold">{d}</p>
                  <p className="text-xs text-slate-500">{files[d] ?? '사진 또는 PDF'}</p>
                </div>
                <span className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${files[d] ? 'bg-emerald-100 text-emerald-700' : 'bg-brand-50 text-brand-700'}`}>{files[d] ? '완료' : '올리기'}</span>
                <input type="file" accept="image/*,.pdf" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) setFiles({ ...files, [d]: f.name }) }} />
              </label>
            ))}
            <label className="flex items-start gap-2 rounded-xl bg-white p-4 text-sm ring-1 ring-slate-200/70">
              <input type="checkbox" checked={agree.collect} onChange={(e) => setAgree({ ...agree, collect: e.target.checked })} className="mt-0.5 h-4 w-4 accent-brand-600" />
              <span>[필수] 렌트 신청 중개를 위한 개인정보 수집·이용 동의. 항목: 이름, 연락처, 나이, 면허 정보, 제출 서류. 보유: 신청 종료 후 1년.</span>
            </label>
            <label className="flex items-start gap-2 rounded-xl bg-white p-4 text-sm ring-1 ring-slate-200/70">
              <input type="checkbox" checked={agree.provide} onChange={(e) => setAgree({ ...agree, provide: e.target.checked })} className="mt-0.5 h-4 w-4 accent-brand-600" />
              <span>
                [필수] 개인정보 제3자 제공 동의. <b>받는 곳: {sup.name}</b>. 목적: 렌트 심사·계약 체결. 항목: 위 수집 항목 전체.
                보유: {sup.name}의 개인정보 처리방침에 따름. {pol.screening === '신용심사' && `${sup.name}가 신용정보를 조회할 수 있습니다.`}
              </span>
            </label>
            <BrokerNotice supplierName={sup.name} />
            <Button className="w-full" size="lg" disabled={pol.requiredDocs.some((d) => !files[d]) || !agree.collect || !agree.provide} onClick={submit}>
              {sup.name}에 신청 전달하기
            </Button>
          </div>
        )}
      </Page>
    </>
  )
}
