import { useState } from 'react'
import { Badge, Button, Field, Select, Textarea } from '../components/ui'
import { download, parseCsv, toCsv, toObjects } from '../lib/csv'
import { IMPORT_HEADERS, importRows, useStore, type ImportResult, type ImportRow } from '../lib/store'
import { PageHead, Table, Td } from './shared'

const SAMPLE: (string | number)[][] = [
  [...IMPORT_HEADERS],
  ['NR-20001', 'KNAPX81ABN0000001', '123하 4567', '기아', '더 뉴 쏘렌토 MQ4', '시그니처', 'SUV', '2023-05', 38200, '디젤', '검정', '내비게이션;통풍시트;360도 카메라', 31500000, 980000, 860000, 790000, 750000, '대인 무한, 대물 2억, 자차 포함', '정비 미포함', 25, 'Y', 19500000, 0, '2026-12-20', '판매중'],
  ['NR-20002', '', '45허 1122', '현대', '디 올 뉴 그랜저 GN7', '캘리그래피', '세단', '2024-02', 21000, '하이브리드', '흰색', '선루프;헤드업 디스플레이', 41000000, 1250000, 1090000, 1010000, '', '대인 무한, 대물 2억, 자차 포함', '엔진오일·소모품 정기 교환', 25, 'Y', 27000000, 150000, '2026-12-18', '판매중'],
  ['NR-20003', '', '', '', '아반떼', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', ''],
]

export default function Import() {
  const suppliers = useStore((d) => d.suppliers)
  const [supplierId, setSupplierId] = useState(suppliers.find((s) => s.tier === 'excel')?.id ?? suppliers[0].id)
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
        desc="공급업체가 보낸 매물 파일을 표준 형식으로 바꿔 한 번에 등록합니다. 중복 차량은 건너뛰고, 판매완료 차량은 자동으로 숨깁니다."
        actions={<Button variant="outline" onClick={() => download('다시타_매물등록양식.csv', toCsv(SAMPLE))}>양식 내려받기</Button>}
      />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-3 rounded-2xl bg-white p-4 ring-1 ring-slate-200/70 lg:col-span-1">
          <Field label="공급업체"><Select value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>{suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>
          <Field label="파일 (엑셀에서 CSV로 저장)" hint={fileName || '첫 줄은 양식의 머리글이어야 합니다.'}>
            <input type="file" accept=".csv,.txt" className="block w-full text-sm" onChange={async (e) => { const f = e.target.files?.[0]; if (f) { setFileName(f.name); setText(await f.text()); setResult(null) } }} />
          </Field>
          <Field label="또는 붙여넣기"><Textarea rows={6} value={text} onChange={(e) => { setText(e.target.value); setResult(null) }} placeholder="엑셀에서 머리글 포함해 복사 후 붙여넣기" className="font-mono text-xs" /></Field>
          <button onClick={() => { setText(toCsv(SAMPLE).slice(1)); setResult(null) }} className="text-xs text-brand-700 underline">예시 데이터 넣어보기</button>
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
                <li>모델명을 표준 이름으로 맞춤 (예: "더 뉴 쏘렌토 MQ4" → "쏘렌토")</li>
                <li>차대번호, 없으면 차량번호로 중복 확인 — 다른 업체에 같은 차가 있으면 건너뜀</li>
                <li>기존 매물은 가격·주행거리·상태 변경분만 반영</li>
                <li>렌트료는 연 2만km 기준 금액으로 다른 약정거리 금액을 계산</li>
                <li>상태가 "판매완료"인 차량은 고객 화면에서 숨김</li>
                <li>오류 행은 건너뛰고 연동 기록에 남김 (공급업체 화면에서 확인)</li>
              </ol>
            </div>
          ) : (
            <>
              <div className={`mb-3 rounded-2xl p-4 text-sm ring-1 ${result.applied ? 'bg-emerald-50 ring-emerald-200' : 'bg-sky-50 ring-sky-200'}`}>
                <b>{result.applied ? '등록 완료' : '미리보기 (아직 저장 안 됨)'}</b> — 신규 {result.log.created} · 수정 {result.log.updated} · 숨김 {result.log.hidden} · 중복 {result.log.duplicates} · 오류 {result.log.errors.length}
              </div>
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
