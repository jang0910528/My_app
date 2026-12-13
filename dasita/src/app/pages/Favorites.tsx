import { Link, useNavigate } from 'react-router-dom'
import { CarImage } from '../../components/CarImage'
import { Button, Empty } from '../../components/ui'
import { km, regLabel, won } from '../../lib/format'
import { buyoutLabel, penaltyText } from '../../lib/pricing'
import { listing, toggleCompare, useCompare, useSession, useStore } from '../../lib/store'
import { Header, ListingCard, Page, useLogin } from '../shared'

export default function Favorites() {
  const user = useSession()
  const openLogin = useLogin()
  const nav = useNavigate()
  const compareList = useCompare()
  const favs = useStore((d) => (user ? (d.favorites[user.id] ?? []).map((id) => listing(id)).filter((x) => x !== undefined) : []))

  return (
    <>
      <Header title="관심 차량" right={compareList.length > 0 ? <Button size="sm" variant="secondary" onClick={() => nav('/compare')}>비교 {compareList.length}</Button> : undefined} />
      <Page>
        {!user ? (
          <Empty title="로그인하고 관심 차량을 모아보세요" action={<Button onClick={() => openLogin()}>로그인</Button>} />
        ) : favs.length === 0 ? (
          <Empty title="아직 관심 차량이 없어요" desc="마음에 드는 차량의 하트를 눌러 저장하세요" action={<Link to="/search"><Button>차량 둘러보기</Button></Link>} />
        ) : (
          <>
            <p className="mb-3 text-sm text-slate-600">최대 3대까지 비교함에 담아 조건을 나란히 볼 수 있어요.</p>
            <div className="grid gap-3 sm:grid-cols-2">
              {favs.map((l) => (
                <div key={l.offer.id}>
                  <ListingCard l={l} />
                  <button onClick={() => { if (!toggleCompare(l.offer.id)) alert('비교는 최대 3대까지예요') }} className={`mt-1.5 w-full rounded-xl py-2 text-sm font-semibold ${compareList.includes(l.offer.id) ? 'bg-brand-600 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200'}`}>
                    {compareList.includes(l.offer.id) ? '✓ 비교함에 담김' : '비교함에 담기'}
                  </button>
                </div>
              ))}
            </div>
          </>
        )}
      </Page>
    </>
  )
}

export function Compare() {
  const compareList = useCompare()
  const items = useStore(() => compareList.map((id) => listing(id)).filter((x) => x !== undefined))
  if (items.length === 0) return (<><Header back title="차량 비교" /><Empty title="비교함이 비어 있어요" action={<Link to="/search"><Button>차량 담으러 가기</Button></Link>} /></>)
  const best = Math.min(...items.map((l) => l.fromMonthly))
  const rows: [string, (l: (typeof items)[number]) => React.ReactNode][] = [
    ['렌터카사', (l) => <b>{l.supplier.name}</b>],
    ['월 렌트료', (l) => <b className={l.fromMonthly === best ? 'text-brand-700' : ''}>{won(l.fromMonthly)}</b>],
    ['기준 조건', (l) => `${l.baseQuote.term}개월 · 연 ${(l.baseQuote.mileage / 10000).toLocaleString()}만km`],
    ['최초 등록', (l) => regLabel(l.vehicle.firstRegistered)],
    ['주행거리', (l) => km(l.vehicle.mileage)],
    ['연료', (l) => l.vehicle.fuel],
    ['사고 이력', (l) => (l.vehicle.history.some((h) => h.kind === '사고') ? '있음' : '무사고')],
    ['심사', (l) => l.policy.screening],
    ['계약 가능 연령', (l) => `만 ${l.policy.minAge}세 이상`],
    ['보증금 선택', (l) => (l.policy.deposit.mode === 'rate' ? `차량가의 ${l.policy.deposit.options.join('/')}%` : l.policy.deposit.options.map((x) => (x ? `${x / 10000}만` : '0')).join('/'))],
    ['선납금', (l) => (l.policy.prepayRates.length ? `${l.policy.prepayRates.join('/')}%` : '없음')],
    ['정비', (l) => (l.policy.maintenanceIncluded ? '포함' : '미포함')],
    ['초과 주행', (l) => `${won(l.policy.excessPerKm)}/km`],
    ['위약금', (l) => penaltyText(l.policy.penalty)],
    ['만기 인수', (l) => buyoutLabel(l.offer, l.policy, l.baseQuote.term, won)],
    ['배송', (l) => l.policy.deliveryNote],
    ['필요 서류', (l) => l.policy.requiredDocs.join(', ')],
    ['출고 가능일', (l) => l.offer.availableFrom],
  ]
  return (
    <>
      <Header back title="차량 비교" />
      <Page>
        <div className="overflow-x-auto rounded-2xl bg-white ring-1 ring-slate-200/70">
          <table className="w-full min-w-[480px] text-sm">
            <thead>
              <tr>
                <th className="w-24" />
                {items.map((l) => (
                  <th key={l.offer.id} className="p-2 align-top font-normal">
                    <Link to={`/vehicle/${l.offer.id}`}>
                      <CarImage body={l.vehicle.body} color={l.vehicle.colorHex} className="h-20 rounded-lg" label={false} />
                      <p className="mt-1.5 text-left font-bold">{l.vehicle.model}</p>
                    </Link>
                    <button onClick={() => toggleCompare(l.offer.id)} className="mt-1 text-xs text-slate-400 underline">빼기</button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(([label, fn]) => (
                <tr key={label} className="border-t border-slate-100">
                  <td className="bg-slate-50 p-2 text-xs font-medium text-slate-500">{label}</td>
                  {items.map((l) => <td key={l.offer.id} className="p-2">{fn(l)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Page>
    </>
  )
}
