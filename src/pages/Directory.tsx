import { hasBasicInfo } from '../lib/basicInfo'
import { BasicInfoModal } from '../components/BasicInfoPrompt'
import { useMemo, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { useScrollRestore } from '../lib/scroll'
import { Avatar, Badge, Card, Empty, ErrorText, Icon, Input, Loading, Page, Select, useLoad } from '../components/ui'
import { api } from '../lib/api'
import { useMe } from '../lib/auth'

export default function Directory() {
  const me = useMe()
  const [params, setParams] = useSearchParams()
  const loc = useLocation()
  const [q, setQ] = useState(params.get('q') ?? '')
  const cohort = params.get('cohort') ?? ''
  const region = params.get('region') ?? ''
  const branch = params.get('branch') ?? ''
  // 검색어·기수·지역·병과를 주소에 저장해, 동문 상세에서 뒤로 오면 그대로 보이게 함
  const setParam = (key: string, value: string) =>
    setParams((prev) => {
      const next = new URLSearchParams(prev)
      if (value) next.set(key, value)
      else next.delete(key)
      return next
    }, { replace: true, state: loc.state })
  const setCohort = (v: string) => setParam('cohort', v)
  const setRegion = (v: string) => setParam('region', v)
  const setBranch = (v: string) => setParam('branch', v)
  const { data, error } = useLoad(() => api.listDirectory(), [], 'members')

  useScrollRestore('members', !!data)
  // 기본정보 미등록이면 다른 동문은 이름·기수만, 누르면 등록 안내
  const full = hasBasicInfo(me)
  const [prompt, setPrompt] = useState(false)

  const options = useMemo(() => {
    const list = data ?? []
    const uniq = (xs: (string | number | null)[]) => [...new Set(xs.filter((x) => x !== null && x !== ''))]
    return {
      cohorts: (uniq(list.map((m) => m.cohort)) as number[]).sort((a, b) => a - b),
      regions: (uniq(list.map((m) => m.region)) as string[]).sort(),
      branches: (uniq(list.map((m) => m.branch)) as string[]).sort(),
    }
  }, [data])

  const filtered = useMemo(() => {
    const words = q.trim().toLowerCase().replace(/기/g, '').split(/\s+/).filter(Boolean)
    return (data ?? []).filter((m) => {
      if (cohort && String(m.cohort) !== cohort) return false
      if (region && m.region !== region) return false
      if (branch && m.branch !== branch) return false
      const hay = `${m.name} ${m.cohort ?? ''} ${m.company} ${m.job_title} ${m.region} ${m.branch} ${m.rank} ${m.service_status === 'active' ? '현역' : '예비역'} ${m.exec_title} ${m.exec_duty} ${m.exec_title ? '집행부' : ''}`.toLowerCase()
      return words.every((w) => hay.includes(w))
    })
  }, [data, q, cohort, region, branch])

  const groups = useMemo(() => {
    const map = new Map<string, typeof filtered>()
    for (const m of filtered) {
      const k = m.cohort ? `${m.cohort}기` : '기수 미입력'
      map.set(k, [...(map.get(k) ?? []), m])
    }
    return [...map.entries()]
  }, [filtered])

  return (
    <Page title="동문 찾기">
      <div className="space-y-2">
        <div className="relative">
          <span className="absolute top-1/2 left-3.5 -translate-y-1/2 text-slate-400"><Icon name="search" size={20} /></span>
          <Input
            value={q}
            onChange={(e) => {
              setQ(e.target.value)
              setParam('q', e.target.value)
            }}
            placeholder="이름, 기수, 직장, 지역"
            className="pl-11"
          />
        </div>
        <div className="grid grid-cols-3 gap-2">
          <Select value={cohort} onChange={setCohort} className="text-sm">
            <option value="">기수</option>
            {options.cohorts.map((c) => <option key={c} value={c}>{c}기</option>)}
          </Select>
          <Select value={region} onChange={setRegion} className="text-sm">
            <option value="">지역</option>
            {options.regions.map((r) => <option key={r}>{r}</option>)}
          </Select>
          <Select value={branch} onChange={setBranch} className="text-sm">
            <option value="">병과</option>
            {options.branches.map((b) => <option key={b}>{b}</option>)}
          </Select>
        </div>
        {me.cohort && !cohort && (
          <button onClick={() => setCohort(String(me.cohort))} className="text-xs font-semibold text-navy-600">
            내 동기({me.cohort}기)만 보기
          </button>
        )}
      </div>

      <Link to="/executives" className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3 shadow-sm ring-1 ring-slate-200/70">
        <span className="text-sea-600"><Icon name="users" /></span>
        <span className="flex-1 font-semibold">집행부 소개 · 담당 역할</span>
        <span className="text-slate-300"><Icon name="chevron" size={18} /></span>
      </Link>

      {!full && (
        <Link to="/me?basic=1" className="block rounded-2xl bg-amber-50 px-4 py-3 text-sm leading-relaxed break-keep text-pretty text-amber-900 ring-1 ring-amber-200">
          <b>내 기본정보(<span className="whitespace-nowrap">병과·지역·</span><span className="whitespace-nowrap">현역/예비역</span>)를 등록</b>하면 동문들의 상세정보를 볼 수 있어요. 서로 정보를 나누는 동문수첩이에요. <span className="font-bold underline">등록하기</span>
        </Link>
      )}
      {prompt && <BasicInfoModal onClose={() => setPrompt(false)} />}

      <ErrorText>{error}</ErrorText>
      {!data && !error && <Loading />}
      {data && <p className="text-xs text-slate-500">{filtered.length}명</p>}
      {data && filtered.length === 0 && <Empty>조건에 맞는 동문이 없습니다.</Empty>}

      {groups.map(([label, members]) => (
        <section key={label}>
          <h2 className="mb-2 px-1 text-sm font-bold text-slate-500">{label}</h2>
          <Card className="divide-y divide-slate-100 p-0">
            {members.map((m) => (
              <Link
                key={m.id}
                to={`/members/${m.id}`}
                onClick={(e) => {
                  if (!full && m.id !== me.id) {
                    e.preventDefault()
                    setPrompt(true)
                  }
                }}
                className="flex items-center gap-3 px-4 py-3"
              >
                <Avatar name={m.name} src={m.avatar} />
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 font-semibold">
                    {m.name}
                    {m.exec_title ? <Badge>{m.exec_title}</Badge> : m.role !== 'member' && <Badge tone="gold">운영진</Badge>}
                    {m.id === me.id && <Badge tone="gray">나</Badge>}
                  </p>
                  <p className="truncate text-sm text-slate-500">
                    {[m.service_status === 'active' ? `현역${m.rank ? ' ' + m.rank : ''}` : m.rank && `예비역 ${m.rank}`, m.branch, m.company && `${m.company}${m.job_title ? ' ' + m.job_title : ''}`, m.region].filter(Boolean).join(' · ')}
                  </p>
                </div>
                <span className="text-slate-300"><Icon name="chevron" size={18} /></span>
              </Link>
            ))}
          </Card>
        </section>
      ))}
    </Page>
  )
}
