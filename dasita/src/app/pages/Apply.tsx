import { useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Button, Card, Empty, Icon, Row } from '../../components/ui'
import { kmShort, won } from '../../lib/format'
import { createApplication, listing, quote, submitDocuments, useSession, useStore, verifyIdentity } from '../../lib/store'
import { Header, Page } from '../shared'

const DOCS = [
  { key: 'license', label: '운전면허증', desc: '앞면 사진' },
  { key: 'income', label: '소득·재직 증빙', desc: '재직증명서, 원천징수영수증 또는 사업자등록증' },
  { key: 'resident', label: '주민등록등본', desc: '최근 3개월 이내 발급' },
]

/** 계약 신청: 조건 확인 → 본인인증 → 서류 제출 */
export default function Apply() {
  const { id = '' } = useParams()
  const [params] = useSearchParams()
  const nav = useNavigate()
  const user = useSession()
  const l = useStore(() => listing(id))
  const [step, setStep] = useState(0)
  const [appId, setAppId] = useState<string | null>(null)
  const [agree, setAgree] = useState(false)
  const [files, setFiles] = useState<Record<string, string>>({})
  const [verifying, setVerifying] = useState(false)

  if (!l || !user) return (<><Header back title="계약 신청" /><Empty title="신청할 수 없는 차량이에요" /></>)
  const input = { term: Number(params.get('term')) || 36, mileage: Number(params.get('mileage')) || 20000, depositRate: Number(params.get('dep')) || 0, prepayRate: Number(params.get('pre')) || 0 }
  const q = quote(l.offer.id, input)
  const steps = ['조건 확인', '본인인증', '서류 제출']

  return (
    <>
      <Header back title="계약 신청" />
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
            <label className="flex items-start gap-2 rounded-xl bg-white p-4 text-sm ring-1 ring-slate-200/70">
              <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 h-4 w-4 accent-brand-600" />
              <span>[필수] 렌트 심사를 위한 개인(신용)정보 수집·이용 및 공급업체 제공에 동의합니다. 수집 항목: 이름, 생년월일, 연락처, 주소, 소득 정보. 보유 기간: 계약 종료 후 5년(부결 시 6개월).</span>
            </label>
            <Button className="w-full" size="lg" disabled={!agree} onClick={() => { setAppId(createApplication(l.offer.id, input).id); setStep(1) }}>이 조건으로 신청하기</Button>
          </div>
        )}

        {step === 1 && appId && (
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
                setTimeout(() => { verifyIdentity(appId); setVerifying(false); setStep(2) }, 900)
              }}
            >
              {verifying ? '인증 확인 중…' : '휴대폰 본인인증'}
            </Button>
            <p className="mt-2 text-xs text-slate-400">체험 모드에서는 인증이 바로 완료됩니다.</p>
          </Card>
        )}

        {step === 2 && appId && (
          <div className="space-y-3">
            <p className="text-sm text-slate-600">심사에 필요한 서류를 올려 주세요. 사진으로 찍어 올려도 됩니다.</p>
            {DOCS.map((d) => (
              <label key={d.key} className="flex cursor-pointer items-center gap-3 rounded-2xl bg-white p-4 ring-1 ring-slate-200/70">
                <div className="flex-1">
                  <p className="font-semibold">{d.label}</p>
                  <p className="text-xs text-slate-500">{files[d.key] ?? d.desc}</p>
                </div>
                <span className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${files[d.key] ? 'bg-emerald-100 text-emerald-700' : 'bg-brand-50 text-brand-700'}`}>{files[d.key] ? '완료' : '올리기'}</span>
                <input type="file" accept="image/*,.pdf" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) setFiles({ ...files, [d.key]: f.name }) }} />
              </label>
            ))}
            <p className="text-xs text-slate-500">서류는 암호화해 저장하며 심사 목적으로만 사용합니다.</p>
            <Button className="w-full" size="lg" disabled={Object.keys(files).length < DOCS.length} onClick={() => { submitDocuments(appId, DOCS.map((d) => `${d.label} (${files[d.key]})`)); nav(`/contracts/${appId}`, { replace: true }) }}>
              서류 제출하고 심사 받기
            </Button>
            <button onClick={() => nav(`/contracts/${appId}`, { replace: true })} className="w-full py-2 text-sm text-slate-500">나중에 제출할게요</button>
          </div>
        )}
      </Page>
    </>
  )
}
