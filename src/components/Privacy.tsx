import { useState, type ReactNode } from 'react'
import type { Profile, ProfileUpdate } from '../lib/types'

/** 개인정보처리자(주체) */
export const ORG = '(사)해군OCS장교중앙회'
export const DEFAULT_OFFICER = `${ORG} 사무국`

/** 선택 동의가 있어야 입력할 수 있는 항목 */
export const OPTIONAL_FIELDS = ['avatar', 'branch', 'region', 'company', 'job_title', 'bio', 'rank', 'discharge_year', 'exec_title', 'exec_duty'] as const
export const hasOptionalData = (p: ProfileUpdate | Profile) =>
  OPTIONAL_FIELDS.some((k) => {
    const v = (p as Record<string, unknown>)[k]
    return v !== undefined && v !== null && v !== ''
  })
/** 선택 동의 철회 시 지울 값 */
export const CLEARED_OPTIONAL: ProfileUpdate = {
  avatar: '', branch: '', region: '', company: '', job_title: '', bio: '', rank: '', discharge_year: null, exec_title: '', exec_duty: '',
}

type Item = { label: string; value: ReactNode }
type Section = { key: 'required' | 'share' | 'optional'; title: string; required: boolean; items: Item[] }

export const CONSENTS: Section[] = [
  {
    key: 'required',
    title: '개인정보 수집·이용 동의',
    required: true,
    items: [
      { label: '처리자', value: `${ORG} (이하 ‘중앙회’)` },
      { label: '수집 항목', value: '이름, 기수, 휴대폰 번호, 이메일, 비밀번호(암호화 저장). 이용 중 생기는 회비 납부 참여·내역, 모임 참여 신청, 작성한 글' },
      { label: '이용 목적', value: '동문(OCS 출신) 여부 확인 및 회원 관리, 동문수첩(동문 명부) 운영, 중앙회 공지·행사·회비 안내 등 연락' },
      { label: '보유 기간', value: '회원 탈퇴 시까지. 탈퇴하면 지체 없이 파기합니다. (법령에 따라 보관이 필요한 경우 그 기간 동안 보관)' },
      { label: '거부 권리', value: '동의를 거부할 수 있으나, 거부 시 회원 가입과 동문수첩 이용이 불가합니다.' },
    ],
  },
  {
    key: 'share',
    title: '동문 간 회원정보 공개 동의',
    required: true,
    items: [
      { label: '공개 대상', value: '중앙회가 가입을 승인한 동문 회원 (외부에는 공개되지 않음)' },
      { label: '공개 항목', value: '이름, 기수, 휴대폰 번호, 이메일 및 직접 입력한 선택 항목. 휴대폰·이메일·직장은 ‘내 정보’에서 언제든 비공개로 바꿀 수 있습니다. 현역 회원의 근무부대·직책은 공개되지 않고 근무 지역만 보입니다.' },
      { label: '이용 목적', value: '동문 간 연락 및 교류' },
      { label: '보유 기간', value: '회원 탈퇴 시까지' },
      { label: '거부 권리', value: '동의를 거부할 수 있으나, 거부 시 동문수첩 이용이 불가합니다.' },
    ],
  },
  {
    key: 'optional',
    title: '선택 항목 수집·이용 동의',
    required: false,
    items: [
      { label: '수집 항목', value: '프로필 사진, 병과, 현역/예비역 계급·전역 연도, 지역(근무 지역), 직장·직책, 한 줄 소개, 집행부 직책·담당 역할, 동문 비즈니스(업체) 정보' },
      { label: '이용 목적', value: '기수·지역·병과별 동문 찾기, 집행부 소개, 동문 간 교류 및 동문 비즈니스 소개' },
      { label: '보유 기간', value: '회원 탈퇴 또는 동의 철회 시까지 (철회하면 해당 항목을 바로 삭제)' },
      { label: '거부 권리', value: '동의하지 않아도 가입할 수 있으며, 위 항목만 입력할 수 없습니다.' },
    ],
  },
]

export function ConsentItems({ items }: { items: Item[] }) {
  return (
    <dl className="space-y-1.5 rounded-xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-600">
      {items.map((i) => (
        <div key={i.label} className="grid grid-cols-[4.5rem_1fr] gap-2">
          <dt className="font-semibold text-slate-700">{i.label}</dt>
          <dd>{i.value}</dd>
        </div>
      ))}
    </dl>
  )
}

export type ConsentState = { required: boolean; share: boolean; optional: boolean }

/** 가입·동의 화면용 체크 목록 (전체 동의 + 항목별 ‘보기’) */
export function ConsentChecks({ value, onChange }: { value: ConsentState; onChange: (v: ConsentState) => void }) {
  const [open, setOpen] = useState<string | null>(null)
  const all = value.required && value.share && value.optional
  return (
    <div className="space-y-2 rounded-2xl ring-1 ring-slate-200">
      <label className="flex items-center gap-2.5 border-b border-slate-100 px-3 py-3">
        <input type="checkbox" className="h-5 w-5 accent-sea-600" checked={all} onChange={(e) => onChange({ required: e.target.checked, share: e.target.checked, optional: e.target.checked })} />
        <span className="text-[15px] font-bold text-slate-900">전체 동의 <span className="text-xs font-normal text-slate-500">(선택 항목 포함)</span></span>
      </label>
      <p className="px-3 text-xs leading-relaxed text-slate-500">
        동문수첩의 개인정보는 <b className="text-slate-700">{ORG}</b>이(가) 수집·관리합니다.
      </p>
      <div className="space-y-1 px-3 pb-3">
        {CONSENTS.map((c) => (
          <div key={c.key}>
            <div className="flex items-center gap-2.5 py-1.5">
              <input
                id={`consent-${c.key}`}
                type="checkbox"
                className="h-5 w-5 accent-sea-600"
                checked={value[c.key]}
                onChange={(e) => onChange({ ...value, [c.key]: e.target.checked })}
              />
              <label htmlFor={`consent-${c.key}`} className="flex-1 text-sm text-slate-800">
                <span className={c.required ? 'font-semibold text-sea-700' : 'text-slate-500'}>[{c.required ? '필수' : '선택'}]</span> {c.title}
              </label>
              <button type="button" onClick={() => setOpen(open === c.key ? null : c.key)} className="shrink-0 text-xs font-semibold text-slate-500 underline underline-offset-2">
                {open === c.key ? '접기' : '보기'}
              </button>
            </div>
            {open === c.key && <ConsentItems items={c.items} />}
          </div>
        ))}
      </div>
    </div>
  )
}

/** 개인정보 처리방침 전문 */
export function PrivacyPolicy({ officer }: { officer?: string }) {
  return (
    <div className="space-y-4 text-sm leading-relaxed text-slate-700">
      <p>
        <b>{ORG}</b>(이하 ‘중앙회’)은 「개인정보 보호법」에 따라 동문수첩 회원의 개인정보를 보호하고, 관련 고충을 신속히 처리하기 위해 다음과 같이 개인정보 처리방침을 둡니다.
      </p>
      {CONSENTS.map((c, i) => (
        <section key={c.key} className="space-y-1.5">
          <h3 className="font-bold text-slate-900">{i + 1}. {c.title} ({c.required ? '필수' : '선택'})</h3>
          <ConsentItems items={c.items.filter((x) => x.label !== '처리자')} />
        </section>
      ))}
      <section className="space-y-1">
        <h3 className="font-bold text-slate-900">4. 제3자 제공 및 처리 위탁</h3>
        <p>중앙회는 회원의 개인정보를 외부(제3자)에 제공하지 않습니다. 다만 법령에 근거가 있는 경우는 예외로 합니다. 앱 운영을 위해 데이터 보관(클라우드 데이터베이스)·웹 호스팅·푸시 알림 발송 서비스를 이용하며, 이 업체들은 중앙회의 지시에 따라 정보를 보관·전달만 합니다.</p>
      </section>
      <section className="space-y-1">
        <h3 className="font-bold text-slate-900">5. 파기 절차 및 방법</h3>
        <p>회원 탈퇴 또는 동의 철회 시 해당 정보를 지체 없이 복구할 수 없는 방법으로 삭제합니다.</p>
      </section>
      <section className="space-y-1">
        <h3 className="font-bold text-slate-900">6. 회원의 권리와 행사 방법</h3>
        <p>회원은 언제든지 ‘내 정보’에서 자신의 개인정보를 조회·수정하고, 공개 범위를 바꾸고, 선택 동의를 철회하거나 회원 탈퇴할 수 있습니다. 그 밖의 요청은 아래 개인정보 보호책임자에게 하실 수 있습니다.</p>
      </section>
      <section className="space-y-1">
        <h3 className="font-bold text-slate-900">7. 안전성 확보 조치</h3>
        <p>비밀번호 암호화 저장, 전 구간 암호화 통신(HTTPS), 승인된 회원만 열람할 수 있는 접근 권한 관리, 운영진 권한 최소화를 시행합니다.</p>
      </section>
      <section className="space-y-1">
        <h3 className="font-bold text-slate-900">8. 개인정보 보호책임자</h3>
        <p className="whitespace-pre-line">{officer?.trim() || DEFAULT_OFFICER}</p>
      </section>
    </div>
  )
}
