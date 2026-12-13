import { useState } from 'react'
import { Badge, Button, Field, Select, Textarea } from '../components/ui'
import { download, parseCsv, toCsv, toObjects } from '../lib/csv'
import { importRows, rowsInSupplierFormat, templateHeaders, useStore, type ImportResult, type ImportRow } from '../lib/store'
import type { Offer, Supplier, Vehicle } from '../lib/types'
import { PageHead, Table, Td } from './shared'

/** 공급사 양식 그대로 만든 예시 파일 (신규 2건 + 오류 1건) */
function sampleFor(s: Supplier): (string | number)[][] {
  const headers = templateHeaders(s)
  const f: Record<number, number> = { 12: 1.24, 24: 1.09, 36: 1, 48: 0.95, 60: 0.91, 10000: 0.96, 15000: 0.98, 20000: 1, 30000: 1.06, 40000: 1.12 }
  const mk = (ref: string, v: Partial<Vehicle>, price: number, base: number, buyout: number): { v: Vehicle; o: Offer } => ({
    v: { id: '', plate: '', maker: '', model: '', trim: '', body: '세단', firstRegistered: '', year: 0, mileage: 0, fuel: '가솔린', color: '흰색', colorHex: '', options: [], photoCount: 0, history: [], ...v },
    o: {
      id: '', vehicleId: '', supplierId: s.id, supplierRef: ref, supplyPrice: price, depositAmount: Math.round((price * 0.2) / 1000000) * 1000000, buyoutPrice: buyout, availableFrom: '2026-12-20', status: 'available', tags: [], createdAt: '', updatedAt: '',
      prices: s.policy.terms.flatMap((t) => s.policy.mileages.flatMap((k) => s.policy.deposits.map((d, di) => ({ term: t, mileage: k, deposit: d.code, supplyRent: Math.round((base * (f[t] ?? 1) * (f[k] ?? 1) * (di ? 0.93 : 1)) / 1000) * 1000 })))),
    },
  })
  const rows = rowsInSupplierFormat(s, [
    mk('S-20001', { vin: 'KNAPX81ABN0000001', plate: '123하 4567', maker: '기아', model: '더 뉴 쏘렌토 MQ4', trim: '시그니처', body: 'SUV', firstRegistered: '2023-05', mileage: 38200, fuel: '디젤', color: '검정', options: ['내비게이션', '통풍시트', '360도 카메라'] }, 31500000, 790000, 19500000),
    mk('S-20002', { plate: '45허 1122', maker: '현대', model: '디 올 뉴 그랜저 GN7', trim: '캘리그래피', body: '세단', firstRegistered: '2024-02', mileage: 21000, fuel: '하이브리드', color: '흰색', options: ['선루프', '헤드업 디스플레이'] }, 41000000, 1010000, 27000000),
  ])
  const bad: ImportRow = { [s.columnMap.공급사매물번호 ?? '공급사매물번호']: 'S-20003', [s.columnMap.모델 ?? '모델']: '아반떼' }
  return [headers, ...[...rows, bad].map((r) => headers.map((h) => r[h] ?? ''))]
}

export default function Import() {
  const suppliers = useStore((d) => d.suppliers)
  const [supplierId, setSupplierId] = useState(suppliers.find((s) => s.tier === 'excel')?.id ?? suppliers[0].id)
  const sup = suppliers.find((s) => s.id === supplierId)!
  const [text, setText] = useState('')
  const [fileName, setFileName] = useState('')
  const [fullSync, setFullSync] = useState(false)
  const [result, setResult] = useState<(ImportResult & { applied: boolean }) | null>(null)

  const rows = (): ImportRow[] => toObjects(parseCsv(text)) as ImportRow[]
  const run = (dryRun: boolean) => {
    const r = importRows(supplierId, rows(), { source: '엑셀', fullSync, dryRun })
    setResult({ ...r, applied: !dryRun })
  }
  const tone = { 신규: 'green', 수정: 'blue', 중복: 'slate', 숨김: 'amber', 오류: 'red' } as const

  return (
    <>
      <PageHead
        title="엑셀 일괄 등록"
        desc="공급사가 보낸 파일을 업체 양식 그대로 올립니다. 공급사별로 저장한 열 매칭·금액 단위로 다시타 표준 형식으로 바꾸고, 중복 차량은 건너뛰고, 판매완료 차량은 숨깁니다."
        actions={<Button variant="outline" onClick={() => download(`${sup.name}_매물양식.csv`, toCsv([templateHeaders(sup)]))}>{sup.name} 양식 내려받기</Button>}
      />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-3 rounded-2xl bg-white p-4 ring-1 ring-slate-200/70 lg:col-span-1">
          <Field label="공급사" hint={`금액 단위 ${sup.amountUnit} · 렌트료 열 예: ${templateHeaders(sup).at(-1)}`}><Select value={supplierId} onChange={(e) => { setSupplierId(e.target.value); setResult(null) }}>{suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>
          <Field label="파일 (엑셀에서 CSV로 저장)" hint={fileName || '첫 줄은 양식의 머리글이어야 합니다.'}>
            <input type="file" accept=".csv,.txt" className="block w-full text-sm" onChange={async (e) => { const f = e.target.files?.[0]; if (f) { setFileName(f.name); setText(await f.text()); setResult(null) } }} />
          </Field>
          <Field label="또는 붙여넣기"><Textarea rows={6} value={text} onChange={(e) => { setText(e.target.value); setResult(null) }} placeholder="엑셀에서 머리글 포함해 복사 후 붙여넣기" className="font-mono text-xs" /></Field>
          <button onClick={() => { setText(toCsv(sampleFor(sup)).replace(/^\uFEFF/, '')); setResult(null) }} className="text-xs text-brand-700 underline">{sup.name} 양식 예시 넣어보기</button>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" checked={fullSync} onChange={(e) => setFullSync(e.target.checked)} className="mt-0.5 accent-brand-600" />
            <span>전체 재고 파일입니다 <span className="block text-xs text-slate-500">이 파일에 없는 해당 업체 매물은 판매완료로 숨깁니다.</span></span>
          </label>
          <div className="flex gap-2">
            <Button variant="outline" className="flex-1" disabled={!text} onClick={() => run(true)}>미리보기</Button>
            <Button className="flex-1" disabled={!text} onClick={() => { if (confirm('이 내용으로 등록할까요?')) run(false) }}>등록 실행</Button>
          </div>
        </div>

        <div className="lg:col-span-2">
          {!result ? (
            <div className="rounded-2xl bg-white p-6 text-sm text-slate-600 ring-1 ring-slate-200/70">
              <p className="font-semibold text-slate-800">처리 순서</p>
              <ol className="mt-2 list-decimal space-y-1 pl-5">
                <li>공급사별 열 매칭으로 업체 머리글을 표준 항목에 연결 (공급사 화면 &gt; 엑셀 양식)</li>
                <li>금액 단위 환산 (예: BNK 천원 단위 → 원)</li>
                <li>모델명을 표준 이름으로 맞춤 (예: "더 뉴 쏘렌토 MQ4" → "쏘렌토")</li>
                <li>차대번호, 없으면 차량번호로 중복 확인 — 다른 업체에 같은 차가 있으면 건너뜀</li>
                <li>기존 매물은 가격·주행거리·상태 변경분만 반영</li>
                <li>렌트료는 계약기간 × 약정거리 × 보증금 열을 모두 읽음 (계산하지 않고 업체 고정 금액 그대로)</li>
                <li>상태가 "판매완료"인 차량은 고객 화면에서 숨김</li>
                <li>오류 행은 건너뛰고 연동 기록에 남김 (공급사 화면에서 확인)</li>
              </ol>
            </div>
          ) : (
            <>
              <div className={`mb-3 rounded-2xl p-4 text-sm ring-1 ${result.applied ? 'bg-emerald-50 ring-emerald-200' : 'bg-sky-50 ring-sky-200'}`}>
                <b>{result.applied ? '등록 완료' : '미리보기 (아직 저장 안 됨)'}</b> — 신규 {result.log.created} · 수정 {result.log.updated} · 숨김 {result.log.hidden} · 중복 {result.log.duplicates} · 오류 {result.log.errors.length}
              </div>
              {(result.columns.missing.length > 0 || result.columns.unused.length > 0) && (
                <div className="mb-3 rounded-2xl bg-amber-50 p-3 text-xs text-amber-900 ring-1 ring-amber-200">
                  {result.columns.missing.length > 0 && <p><b>파일에 없는 열:</b> {result.columns.missing.join(', ')}</p>}
                  {result.columns.unused.length > 0 && <p className="mt-1"><b>매칭되지 않아 읽지 않은 열:</b> {result.columns.unused.join(', ')} — 공급사 화면의 엑셀 양식에서 매칭하세요.</p>}
                </div>
              )}
              <Table head={['행', '처리', '차량', '내용']} empty={result.preview.length === 0}>
                {result.preview.map((p, i) => (
                  <tr key={i}><Td className="text-slate-500">{p.row || '-'}</Td><Td><Badge tone={tone[p.action]}>{p.action}</Badge></Td><Td>{p.label}</Td><Td className="text-slate-600">{p.note}</Td></tr>
                ))}
              </Table>
            </>
          )}
        </div>
      </div>
    </>
  )
}
