import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Button, Chip, Empty, Field, Icon, Select, Sheet } from '../../components/ui'
import { manwon } from '../../lib/format'
import { listings, makers, useStore } from '../../lib/store'
import type { BodyType, Fuel, SearchFilter } from '../../lib/types'
import { Header, ListingCard, Page } from '../shared'

const BODIES: BodyType[] = ['경차', '세단', 'SUV', 'RV', '수입']
const FUELS: Fuel[] = ['가솔린', '디젤', '하이브리드', '전기', 'LPG']
const SORTS: { v: NonNullable<SearchFilter['sort']>; label: string }[] = [
  { v: 'recent', label: '최신 등록순' },
  { v: 'priceAsc', label: '월 렌트료 낮은순' },
  { v: 'priceDesc', label: '월 렌트료 높은순' },
  { v: 'mileageAsc', label: '주행거리 짧은순' },
  { v: 'yearDesc', label: '연식 최신순' },
]

export default function Search() {
  const [params, setParams] = useSearchParams()
  const [open, setOpen] = useState(false)
  const f: SearchFilter = {
    q: params.get('q') ?? undefined,
    maker: params.get('maker') ?? undefined,
    body: (params.get('body') as BodyType) ?? undefined,
    fuel: (params.get('fuel') as Fuel) ?? undefined,
    yearMin: Number(params.get('yearMin')) || undefined,
    mileageMax: Number(params.get('mileageMax')) || undefined,
    monthlyMax: Number(params.get('monthlyMax')) || undefined,
    tag: (params.get('tag') as SearchFilter['tag']) ?? undefined,
    sort: (params.get('sort') as SearchFilter['sort']) ?? 'recent',
  }
  const set = (k: string, v?: string | number) => {
    const p = new URLSearchParams(params)
    if (v === undefined || v === '' || v === 0) p.delete(k)
    else p.set(k, String(v))
    setParams(p, { replace: true })
  }
  const key = params.toString()
  const results = useStore(() => listings(f))
  const makerList = useMemo(() => makers(), [])
  const activeCount = ['maker', 'body', 'fuel', 'yearMin', 'mileageMax', 'monthlyMax', 'tag'].filter((k) => params.get(k)).length
  const thisYear = new Date().getFullYear()

  return (
    <>
      <Header title="차량 검색" />
      <div className="sticky top-14 z-20 border-b border-slate-200/70 bg-white">
        <div className="mx-auto max-w-2xl px-4 py-3">
          <div className="flex gap-2">
            <div className="flex flex-1 items-center gap-2 rounded-xl bg-slate-100 px-3">
              <Icon name="search" className="h-5 w-5 text-slate-400" />
              <input key={key.includes('q=') ? 'q' : 'empty'} defaultValue={f.q} onChange={(e) => set('q', e.target.value)} placeholder="모델명 검색" className="h-11 flex-1 bg-transparent outline-none" />
            </div>
            <button onClick={() => setOpen(true)} className="relative flex items-center gap-1 rounded-xl border border-slate-300 px-3 text-sm font-semibold">
              <Icon name="filter" className="h-4 w-4" />필터
              {activeCount > 0 && <span className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-brand-600 text-[11px] text-white">{activeCount}</span>}
            </button>
          </div>
          <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4">
            {(['특가', '즉시출고', '추천'] as const).map((t) => <Chip key={t} active={f.tag === t} onClick={() => set('tag', f.tag === t ? undefined : t)}>{t}</Chip>)}
            {BODIES.map((b) => <Chip key={b} active={f.body === b} onClick={() => set('body', f.body === b ? undefined : b)}>{b}</Chip>)}
          </div>
        </div>
      </div>
      <Page>
        <div className="mb-3 flex items-center justify-between">
          <p className="text-sm text-slate-600">매물 <b className="text-slate-900">{results.length}</b>대</p>
          <select value={f.sort} onChange={(e) => set('sort', e.target.value)} className="rounded-lg bg-transparent text-sm font-medium text-slate-700 outline-none">
            {SORTS.map((s) => <option key={s.v} value={s.v}>{s.label}</option>)}
          </select>
        </div>
        {results.length === 0 ? (
          <Empty title="조건에 맞는 차량이 없어요" desc="필터를 조금 넓혀 보세요" action={<Button variant="outline" onClick={() => setParams({}, { replace: true })}>필터 초기화</Button>} />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">{results.map((l) => <ListingCard key={l.offer.id} l={l} />)}</div>
        )}
      </Page>

      <Sheet open={open} onClose={() => setOpen(false)} title="상세 필터">
        <div className="space-y-4">
          <Field label="제조사">
            <Select value={f.maker ?? ''} onChange={(e) => set('maker', e.target.value)}>
              <option value="">전체</option>
              {makerList.map((m) => <option key={m}>{m}</option>)}
            </Select>
          </Field>
          <Field group label="연료">
            <div className="flex flex-wrap gap-2">{FUELS.map((x) => <Chip key={x} active={f.fuel === x} onClick={() => set('fuel', f.fuel === x ? undefined : x)}>{x}</Chip>)}</div>
          </Field>
          <Field label="연식">
            <Select value={f.yearMin ?? ''} onChange={(e) => set('yearMin', e.target.value)}>
              <option value="">전체</option>
              {[1, 2, 3, 4].map((n) => <option key={n} value={thisYear - n}>{thisYear - n}년식 이후</option>)}
            </Select>
          </Field>
          <Field label="주행거리">
            <Select value={f.mileageMax ?? ''} onChange={(e) => set('mileageMax', e.target.value)}>
              <option value="">전체</option>
              {[30000, 50000, 80000, 100000].map((n) => <option key={n} value={n}>{(n / 10000).toLocaleString()}만km 이하</option>)}
            </Select>
          </Field>
          <Field label={`월 렌트료 상한${f.monthlyMax ? `: ${manwon(f.monthlyMax)}` : ''}`}>
            <input type="range" min={300000} max={1500000} step={50000} value={f.monthlyMax ?? 1500000} onChange={(e) => set('monthlyMax', Number(e.target.value) >= 1500000 ? undefined : e.target.value)} className="w-full accent-brand-600" />
            <div className="flex justify-between text-xs text-slate-500"><span>30만 원</span><span>제한 없음</span></div>
          </Field>
          <div className="flex gap-2 pt-2">
            <Button variant="outline" className="flex-1" onClick={() => setParams(f.q ? { q: f.q } : {}, { replace: true })}>초기화</Button>
            <Button className="flex-[2]" onClick={() => setOpen(false)}>{results.length}대 보기</Button>
          </div>
        </div>
      </Sheet>
    </>
  )
}
