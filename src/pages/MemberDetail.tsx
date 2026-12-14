import { hasBasicInfo } from '../lib/basicInfo'
import { BasicInfoCard } from '../components/BasicInfoPrompt'
import { useMe } from '../lib/auth'
import { useParams } from 'react-router-dom'
import { AdminViewCount, useRecordView } from '../lib/views'
import { Avatar, Badge, Card, Empty, Icon, Loading, Page, useLoad } from '../components/ui'
import { api } from '../lib/api'
import { downloadVCard, serviceLabel, smsHref, telHref } from '../lib/format'

export default function MemberDetail() {
  const { id = '' } = useParams()
  const me = useMe()
  const { data, error } = useLoad(async () => ({ m: await api.getMember(id) }), [id])
  useRecordView('member', id, !!data?.m && id !== me.id && hasBasicInfo(me))
  if (!hasBasicInfo(me) && id !== me.id)
    return <Page title="동문 정보" back><BasicInfoCard /></Page>

  if (error) return <Page title="동문 정보" back><Empty>{error}</Empty></Page>
  if (!data) return <Page title="동문 정보" back><Loading /></Page>
  const m = data.m
  if (!m) return <Page title="동문 정보" back><Empty>동문 정보를 찾을 수 없습니다.</Empty></Page>

  const active = m.service_status === 'active'
  const rows: [string, string][] = [
    ['기수', m.cohort ? `${m.cohort}기` : ''],
    ...(m.exec_title ? ([['집행부', m.exec_title], ['담당', m.exec_duty]] as [string, string][]) : []),
    ['복무', serviceLabel(m)],
    ['병과', m.branch],
    [active ? '근무지역' : '지역', m.region],
    ...(active ? [] : ([['직장', m.company], ['직책', m.job_title]] as [string, string][])),
    ['휴대폰', m.phone],
    ['이메일', m.email],
  ]

  return (
    <Page title="동문 정보" back>
      <div className="overflow-hidden rounded-2xl bg-white pb-6 text-center shadow-sm ring-1 ring-slate-200/70">
        <div className="h-24 bg-gradient-to-br from-sea-700 via-sea-600 to-sky-400" />
        <div className="-mt-16 flex flex-col items-center gap-2 px-4">
        <div className="rounded-full bg-white p-1 shadow-md">
          <Avatar name={m.name} src={m.avatar} size={128} />
        </div>
        <h2 className="mt-1 flex items-center gap-1.5 text-xl font-bold">
          {m.name} {m.exec_title ? <Badge>{m.exec_title}</Badge> : m.role !== 'member' && <Badge tone="gold">운영진</Badge>}
        </h2>
        <p className="text-sm text-slate-500">해군 OCS {m.cohort}기{m.branch && ` · ${m.branch}`}</p>
        <Badge tone={active ? 'navy' : 'gray'}>{serviceLabel(m)}</Badge>
        {m.bio && <p className="mt-2 text-sm whitespace-pre-line text-slate-700">{m.bio}</p>}
        </div>
      </div>

      <div className="grid grid-cols-4 gap-2">
        <Action href={m.phone ? telHref(m.phone) : undefined} icon="phone" label="전화" />
        <Action href={m.phone ? smsHref(m.phone) : undefined} icon="sms" label="문자" />
        <Action href={m.email ? `mailto:${m.email}` : undefined} icon="mail" label="이메일" />
        <button
          onClick={() => downloadVCard(m)}
          disabled={!m.phone && !m.email}
          className="flex flex-col items-center gap-1 rounded-2xl bg-white py-3 text-xs font-semibold text-navy-700 shadow-sm ring-1 ring-slate-200/70 disabled:opacity-40"
        >
          <Icon name="save" />
          연락처 저장
        </button>
      </div>

      <Card className="divide-y divide-slate-100 py-1">
        {rows.map(([k, v]) => (
          <div key={k} className="flex gap-4 py-3 text-[15px]">
            <span className="w-16 shrink-0 text-slate-500">{k}</span>
            <span className={v ? 'text-slate-900' : 'text-slate-400'}>{v || (['휴대폰', '이메일', '직장'].includes(k) ? '비공개' : '-')}</span>
          </div>
        ))}
      </Card>
      {m.id !== me.id && <AdminViewCount kind="member" id={m.id} />}
    </Page>
  )
}

function Action({ href, icon, label }: { href?: string; icon: 'phone' | 'sms' | 'mail'; label: string }) {
  const cls = 'flex flex-col items-center gap-1 rounded-2xl bg-white py-3 text-xs font-semibold text-navy-700 shadow-sm ring-1 ring-slate-200/70'
  if (!href) return <div className={`${cls} opacity-40`}><Icon name={icon} />{label}</div>
  return <a href={href} className={cls}><Icon name={icon} />{label}</a>
}
