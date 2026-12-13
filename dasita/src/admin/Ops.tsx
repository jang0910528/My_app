import { useState } from 'react'
import { Badge, Button, Field, Input, Select, Textarea } from '../components/ui'
import { download, toCsv } from '../lib/csv'
import { date, manwon, won } from '../lib/format'
import { answerInquiry, billSettlement, deleteBanner, deleteNotice, markSettlementPaid, saveBanner, saveNotice, sendPush, useStore } from '../lib/store'
import type { BannerTheme, BannerVisual } from '../lib/types'
import { PageHead, Stat, Table, Td } from './shared'

export function Settlements() {
  const d = useStore((x) => x)
  const rows = d.settlements.map((s) => {
    const a = d.applications.find((x) => x.id === s.applicationId)!
    const o = d.offers.find((x) => x.id === a.offerId)!
    return { s, a, v: d.vehicles.find((x) => x.id === o.vehicleId)!, sup: d.suppliers.find((x) => x.id === s.supplierId)!, u: d.users.find((x) => x.id === a.userId) }
  })
  const sum = (f: (r: (typeof rows)[number]) => boolean) => rows.filter(f).reduce((n, r) => n + r.s.total, 0)
  const exportCsv = () =>
    download('다시타_중개수수료.csv', toCsv([
      ['공급사 계약번호', '공급사', '고객', '차량', '기간', '중개 수수료', '가산액 합계', '청구 금액', '상태', '청구일', '입금일'],
      ...rows.map(({ s, a, v, sup, u }) => [a.contractNo ?? a.id, sup.name, u?.name ?? '', `${v.model} ${v.plate}`, s.term, s.commission, s.markupTotal, s.total, s.status, s.billedAt ?? '', s.paidAt ?? '']),
    ]))
  return (
    <>
      <PageHead title="중개 수수료 정산" desc="공급사가 계약을 체결하면 공급사에 중개 수수료를 청구합니다. 청구 → 입금 확인 순서로 관리합니다." actions={<Button variant="outline" onClick={exportCsv}>엑셀(CSV) 내려받기</Button>} />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="계약 건수" value={`${rows.length}건`} />
        <Stat label="청구 대기" value={manwon(sum((r) => r.s.status === '청구대기'))} tone={rows.some((r) => r.s.status === '청구대기') ? 'warn' : undefined} />
        <Stat label="청구 후 미입금" value={manwon(sum((r) => r.s.status === '청구완료'))} />
        <Stat label="입금 완료" value={manwon(sum((r) => r.s.status === '입금완료'))} />
      </div>
      <Table head={['공급사 계약번호', '공급사', '고객', '차량', '기간', '수수료 기준', '청구 금액', '상태', '']} empty={rows.length === 0}>
        {rows.map(({ s, a, v, sup, u }) => (
          <tr key={s.id}>
            <Td className="text-xs">{a.contractNo ?? a.id}</Td>
            <Td className="font-semibold">{sup.name}</Td>
            <Td>{u?.name}</Td>
            <Td>{v.model} <span className="text-xs text-slate-500">{v.plate}</span></Td>
            <Td>{s.term}개월</Td>
            <Td className="text-xs text-slate-500">{sup.commissionType === 'rate' ? `계약 총액 ${sup.commissionValue}%` : '건당 정액'}{s.markupTotal > 0 && ` + 가산 ${won(s.markupTotal)}`}</Td>
            <Td className="tabular font-semibold">{won(s.total)}</Td>
            <Td>
              {s.status === '입금완료' ? <Badge tone="green">입금 {s.paidAt}</Badge> : s.status === '청구완료' ? <Badge tone="blue">청구 {s.billedAt}</Badge> : <Badge tone="amber">청구 대기</Badge>}
            </Td>
            <Td>
              {s.status === '청구대기' && <Button size="sm" variant="outline" onClick={() => billSettlement(s.id)}>청구함</Button>}
              {s.status === '청구완료' && <Button size="sm" variant="outline" onClick={() => markSettlementPaid(s.id)}>입금 확인</Button>}
            </Td>
          </tr>
        ))}
      </Table>
    </>
  )
}

export function Members() {
  const d = useStore((x) => x)
  const [answer, setAnswer] = useState<Record<string, string>>({})
  return (
    <>
      <PageHead title="회원 · 문의" desc={`전체 ${d.users.length}명`} />
      <Table head={['이름', '연락처', '가입 방법', '가입일', '관심 차량', '렌트 신청', '마케팅 수신']}>
        {d.users.map((u) => (
          <tr key={u.id}>
            <Td className="font-semibold">{u.name}</Td>
            <Td>{u.phone}</Td>
            <Td>{u.provider}</Td>
            <Td>{date(u.createdAt)}</Td>
            <Td>{(d.favorites[u.id] ?? []).length}</Td>
            <Td>{d.applications.filter((a) => a.userId === u.id).length}</Td>
            <Td>{u.marketing ? '동의' : '-'}</Td>
          </tr>
        ))}
      </Table>
      <p className="mt-2 text-xs text-slate-500">운영 환경에서는 이름·연락처를 암호화해 저장하고, 화면에는 권한에 따라 일부를 가려 보여줍니다.</p>

      <h2 className="mb-2 mt-8 text-lg font-bold">1:1 문의</h2>
      <div className="space-y-2">
        {d.inquiries.map((i) => (
          <div key={i.id} className="rounded-2xl bg-white p-4 ring-1 ring-slate-200/70">
            <div className="flex justify-between"><p className="font-semibold">{i.title}</p><span className="text-xs text-slate-500">{d.users.find((u) => u.id === i.userId)?.name} · {date(i.createdAt)}</span></div>
            <p className="mt-1 text-sm text-slate-600">{i.body}</p>
            {i.answer ? <p className="mt-2 rounded-xl bg-slate-50 p-2 text-sm">↳ {i.answer}</p> : (
              <div className="mt-2 flex gap-2">
                <Input placeholder="답변 입력" value={answer[i.id] ?? ''} onChange={(e) => setAnswer({ ...answer, [i.id]: e.target.value })} />
                <Button onClick={() => answer[i.id] && answerInquiry(i.id, answer[i.id])}>답변</Button>
              </div>
            )}
          </div>
        ))}
      </div>
    </>
  )
}

export function Content() {
  const d = useStore((x) => x)
  const [push, setPush] = useState({ title: '', body: '', target: 'marketing' as 'all' | 'marketing' })
  const [sent, setSent] = useState('')
  const [notice, setNotice] = useState({ title: '', body: '' })
  return (
    <>
      <PageHead title="배너 · 공지 · 푸시" />
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl bg-white p-4 ring-1 ring-slate-200/70">
          <div className="mb-2 flex justify-between"><h2 className="font-semibold">홈 배너</h2><Button size="sm" variant="outline" onClick={() => saveBanner({ id: '', title: '새 배너', subtitle: '설명', link: '/search', active: false, theme: 'navy', visual: 'car' })}>+ 추가</Button></div>
          <div className="space-y-3">
            {d.banners.map((b) => (
              <div key={b.id} className="space-y-2 rounded-xl border border-slate-200 p-3">
                <div className="grid grid-cols-[1fr_auto_auto] gap-2">
                  <Input value={b.badge ?? ''} placeholder="작은 문구 (예: 전기차 특집)" onChange={(e) => saveBanner({ ...b, badge: e.target.value || undefined })} />
                  <Select value={b.theme ?? 'navy'} onChange={(e) => saveBanner({ ...b, theme: e.target.value as BannerTheme })}>
                    <option value="navy">남색</option><option value="blue">파랑</option><option value="violet">보라</option><option value="teal">청록</option>
                  </Select>
                  <Select value={b.visual ?? 'car'} onChange={(e) => saveBanner({ ...b, visual: e.target.value as BannerVisual })}>
                    <option value="car">차량</option><option value="ev">전기차</option><option value="compare">조건 비교</option><option value="sale">할인</option><option value="fast">즉시출고</option>
                  </Select>
                </div>
                <Textarea rows={2} value={b.title} placeholder="제목 (줄바꿈 가능, 2줄 권장)" onChange={(e) => saveBanner({ ...b, title: e.target.value })} />
                <Input value={b.subtitle} onChange={(e) => saveBanner({ ...b, subtitle: e.target.value })} />
                <div className="flex items-center gap-2">
                  {b.image ? <img src={b.image} alt="" className="h-10 w-32 shrink-0 rounded-md object-cover" /> : <span className="flex h-10 w-32 shrink-0 items-center justify-center rounded-md bg-slate-100 text-xs text-slate-400">다시타 디자인</span>}
                  <label className="cursor-pointer whitespace-nowrap text-sm text-brand-700 underline">
                    이미지 올리기
                    <input type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (!f) return; const r = new FileReader(); r.onload = () => saveBanner({ ...b, image: String(r.result) }); r.readAsDataURL(f) }} />
                  </label>
                  {b.image && <button onClick={() => saveBanner({ ...b, image: undefined })} className="whitespace-nowrap text-sm text-slate-500 underline">이미지 빼기</button>}
                  <span className="hidden text-xs text-slate-400 xl:inline">이미지를 올리면 디자인 대신 사용 · 권장 2 : 1 (예: 1200×600)</span>
                </div>
                <div className="flex items-center gap-2">
                  <Input value={b.link} onChange={(e) => saveBanner({ ...b, link: e.target.value })} className="flex-1" />
                  <label className="flex shrink-0 items-center gap-1 text-sm"><input type="checkbox" checked={b.active} onChange={(e) => saveBanner({ ...b, active: e.target.checked })} className="accent-brand-600" />노출</label>
                  <Button size="sm" variant="danger" onClick={() => deleteBanner(b.id)}>삭제</Button>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="space-y-4">
          <div className="rounded-2xl bg-white p-4 ring-1 ring-slate-200/70">
            <h2 className="mb-2 font-semibold">푸시 알림 보내기</h2>
            <div className="space-y-2">
              <Field label="제목"><Input value={push.title} onChange={(e) => setPush({ ...push, title: e.target.value })} /></Field>
              <Field label="내용"><Textarea rows={2} value={push.body} onChange={(e) => setPush({ ...push, body: e.target.value })} /></Field>
              <Field label="대상"><Select value={push.target} onChange={(e) => setPush({ ...push, target: e.target.value as 'all' })}><option value="marketing">마케팅 수신 동의 회원</option><option value="all">전체 회원 (서비스 공지만)</option></Select></Field>
              <Button disabled={!push.title} onClick={() => { const n = sendPush(push.title, push.body, push.target); setSent(`${n}명에게 보냈습니다.`); setPush({ ...push, title: '', body: '' }) }}>보내기</Button>
              {sent && <p className="text-sm text-emerald-700">{sent}</p>}
              <p className="text-xs text-slate-500">광고성 알림은 마케팅 수신 동의 회원에게만, 야간(21시~8시)에는 별도 동의가 있을 때만 보냅니다.</p>
            </div>
          </div>
          <div className="rounded-2xl bg-white p-4 ring-1 ring-slate-200/70">
            <h2 className="mb-2 font-semibold">공지사항</h2>
            <div className="space-y-2">
              <Input placeholder="제목" value={notice.title} onChange={(e) => setNotice({ ...notice, title: e.target.value })} />
              <Textarea rows={2} placeholder="내용" value={notice.body} onChange={(e) => setNotice({ ...notice, body: e.target.value })} />
              <Button size="sm" disabled={!notice.title} onClick={() => { saveNotice(notice); setNotice({ title: '', body: '' }) }}>등록</Button>
            </div>
            <div className="mt-3 divide-y divide-slate-100">
              {d.notices.map((n) => <div key={n.id} className="flex items-center justify-between py-2 text-sm"><span>{n.title} <span className="text-xs text-slate-400">{date(n.createdAt)}</span></span><button onClick={() => deleteNotice(n.id)} className="text-xs text-red-600">삭제</button></div>)}
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
