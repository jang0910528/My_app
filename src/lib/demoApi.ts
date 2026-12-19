// 체험 모드: Supabase 설정 없이 앱을 둘러볼 수 있도록, 예시 데이터를 이 기기에만 저장합니다.
import { sortChats } from './types'
import type { Api, AppNotification, Business, ChatRoom, Dues, DuesMonth, EventItem, EventPhoto, Menus, Newsletter, NewsItem, NotificationType, Post, PostComment, Profile, Report, Rsvp, Settings } from './types'

interface Store {
  profiles: Profile[]
  passwords: Record<string, string>
  posts: Post[]
  events: EventItem[]
  rsvps: Rsvp[]
  chats: Omit<ChatRoom, 'owner_name'>[]
  orgNews: NewsItem[]
  newsletters: Newsletter[]
  businesses: Business[]
  notifications: (AppNotification & { user_id: string })[]
  dues: Dues[]
  duesMonths?: DuesMonth[]
  settings: Settings
  comments: PostComment[]
  cheers: { post_id: string; user_id: string }[]
  reports: Report[]
  menus: Menus
  photos: EventPhoto[]
  currentUserId: string | null
}

const KEY = 'ocs-alumni-demo-v13'
const memory: { data: string | null } = { data: null }

function load(): string | null {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return memory.data
  }
}
function save(s: Store) {
  const json = JSON.stringify(s)
  try {
    localStorage.setItem(KEY, json)
  } catch {
    memory.data = json
  }
}

const uuid = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36)

function daysFromNow(d: number, hour = 18) {
  const t = new Date()
  t.setDate(t.getDate() + d)
  t.setHours(hour, 0, 0, 0)
  return t.toISOString()
}

function person(
  id: string,
  name: string,
  cohort: number,
  branch: string,
  region: string,
  company: string,
  job_title: string,
  phoneTail: string,
  extra: Partial<Profile> = {},
): Profile {
  return {
    id,
    name,
    cohort,
    branch,
    region,
    company,
    job_title,
    phone: `010-0000-${phoneTail}`,
    email: `${id}@example.com`,
    bio: '',
    show_phone: true,
    show_email: true,
    show_company: true,
    avatar: '',
    dues_opt_in: false,
    dues_amount: 0,
    dues_period: 'year',
    push_enabled: true,
    service_status: 'reserve',
    rank: '대위',
    discharge_year: 2000 + (cohort - 90),
    exec_title: '',
    exec_duty: '',
    exec_order: 100,
    status: 'approved',
    role: 'member',
    created_at: daysFromNow(-60),
    privacy_agreed_at: daysFromNow(-60),
    privacy_optional: true,
    ...extra,
  }
}

function seed(): Store {
  const profiles: Profile[] = [
    person('admin', '김동문', 112, '함정', '서울', '동문회 사무국', '사무총장', '0001', {
      role: 'admin',
      dues_opt_in: true,
      dues_amount: 50000,
      bio: '동문회 운영을 맡고 있습니다. 문의는 언제든 연락 주세요.',
      email: 'admin@demo',
      exec_title: '사무총장',
      exec_duty: '회원 관리 · 가입 승인 · 앱 운영',
      exec_order: 3,
    }),
    person('member', '이해군', 118, '정보통신', '부산', '한빛해운', '운항관리팀장', '0002', {
      email: 'member@demo',
      exec_title: '지회장',
      exec_duty: '부산·경남 지역모임 운영',
      exec_order: 20,
      bio: '부산 지역 동문 모임 총무입니다.',
    }),
    person('p3', '박바다', 105, '보급', '서울', '서해물산', '대표이사', '0003', { dues_opt_in: true, dues_amount: 100000, exec_title: '회장', exec_duty: '중앙회 대표 · 총회 주재', exec_order: 1 }),
    person('p4', '최항해', 118, '함정', '경기', '파랑엔지니어링', '수석연구원', '0004', { show_phone: false }),
    person('p5', '정파도', 121, '항공', '대전', '하늘항공정비', '정비본부장', '0005', { dues_opt_in: true, dues_amount: 30000, role: 'operator' }),
    person('p6', '강등대', 109, '법무', '서울', '등대법률사무소', '변호사', '0006', { show_email: false }),
    person('p7', '윤닻별', 125, '정보', '인천', '인천항만공사', '과장', '0007', { rank: '소령' }),
    person('p8', '한물결', 112, '의무', '광주', '물결내과', '원장', '0008', { show_company: false }),
    person('p9', '오갈매', 130, '함정', '경남', '', '', '0009', { service_status: 'active', rank: '대위', discharge_year: null }),
    person('p10', '서수평', 105, '재정', '서울', '수평회계법인', '파트너', '0010', { dues_opt_in: true, dues_amount: 50000, exec_title: '재무이사', exec_duty: '회비 관리 · 결산 보고', exec_order: 5 }),
    person('pend1', '신입회', 131, '함정', '부산', '', '', '0011', {
      status: 'pending',
      created_at: daysFromNow(-1),
    }),
    person('pend2', '조가입', 127, '보급', '서울', '', '', '0012', {
      status: 'pending',
      created_at: daysFromNow(-2),
    }),
  ]
  const passwords: Record<string, string> = { 'admin@demo': 'demo1234', 'member@demo': 'demo1234' }
  const posts: Post[] = [
    {
      id: uuid(),
      category: 'notice',
      title: '2027년 정기총회 및 송년회 안내',
      body: '동문 여러분, 올해 정기총회와 송년회를 아래와 같이 개최합니다.\n\n일시: 12월 27일(토) 18시\n장소: 서울 용산 해군회관\n\n행사 일정 메뉴에서 참석 여부를 꼭 표시해 주세요.',
      pinned: true,
      author_id: 'admin',
      author_name: '김동문',
      created_at: daysFromNow(-3),
    },
    {
      id: uuid(),
      category: 'notice',
      title: '동문수첩 앱 사용 안내',
      body: '프로필 메뉴에서 본인 정보를 최신으로 유지해 주세요.\n연락처·이메일·직장은 공개 여부를 직접 정할 수 있습니다.',
      pinned: false,
      author_id: 'admin',
      author_name: '김동문',
      created_at: daysFromNow(-10),
    },
    {
      id: uuid(),
      category: 'family',
      title: '[결혼] 125기 윤닻별 동문 장남 결혼',
      body: '일시: 1월 10일(토) 12시\n장소: 인천 송도 컨벤시아\n\n축하해 주시면 감사하겠습니다.',
      pinned: false,
      author_id: 'p7',
      author_name: '윤닻별',
      created_at: daysFromNow(-2),
    },
    {
      id: uuid(),
      category: 'family',
      title: '[부고] 109기 강등대 동문 부친상',
      body: '빈소: 서울아산병원 장례식장 3호실\n발인: 12월 16일\n\n삼가 고인의 명복을 빕니다.',
      pinned: false,
      author_id: 'p6',
      author_name: '강등대',
      created_at: daysFromNow(-1),
    },
  ]
  const events: EventItem[] = [
    {
      id: 'ev1',
      kind: 'official',
      created_by: 'admin',
      creator_name: '김동문',
      title: '정기총회 및 송년회',
      description: '연간 결산 보고, 신임 임원 선출, 송년 만찬',
      location: '서울 용산 해군회관',
      starts_at: daysFromNow(14),
    },
    {
      id: 'ev2',
      kind: 'branch',
      created_by: 'member',
      creator_name: '이해군',
      title: '부산·경남 지역모임',
      description: '부산·경남 지역 동문 친목 모임입니다.',
      location: '',
      starts_at: null,
      leader: '이해군 (95기)',
      secretary: '최파도 (110기)',
    },
    {
      id: 'ev2a',
      parent_id: 'ev2',
      kind: 'branch',
      created_by: 'member',
      creator_name: '이해군',
      title: '부산 지역 송년 모임',
      description: '연말 송년회',
      location: '부산 해운대',
      starts_at: daysFromNow(5, 19),
    },
    {
      id: 'ev3',
      kind: 'group',
      created_by: 'p3',
      creator_name: '박바다',
      title: '등산 모임',
      description: '한 달에 한 번 함께 산에 오릅니다. 가족 동반 환영!',
      location: '',
      starts_at: null,
      leader: '박바다 (102기)',
    },
    {
      id: 'ev3a',
      parent_id: 'ev3',
      kind: 'group',
      created_by: 'p3',
      creator_name: '박바다',
      title: '신년 산행 (북한산)',
      description: '가족 동반 환영합니다.',
      location: '북한산 우이역 1번 출구',
      starts_at: daysFromNow(30, 9),
    },
  ]
  const rsvps: Rsvp[] = [
    { event_id: 'ev1', member_id: 'p3', member_name: '박바다', attending: true },
    { event_id: 'ev1', member_id: 'p5', member_name: '정파도', attending: true },
    { event_id: 'ev1', member_id: 'p6', member_name: '강등대', attending: false },
    { event_id: 'ev2a', member_id: 'p9', member_name: '오갈매', attending: true },
  ]
  const chats: Store['chats'] = [
    { id: 'c0', kind: 'org', cohort: null, title: 'OCS중앙회 전체 공지방', url: 'https://open.kakao.com/o/exampleOrg', owner_id: 'admin' },
    { id: 'c1', kind: 'cohort', cohort: 105, title: '', url: 'https://open.kakao.com/o/example105', owner_id: 'p3' },
    { id: 'c2', kind: 'cohort', cohort: 112, title: '', url: 'https://open.kakao.com/o/example112', owner_id: 'admin' },
    { id: 'c3', kind: 'cohort', cohort: 118, title: '118기 동기회', url: 'https://open.kakao.com/o/example118', owner_id: 'member' },
    { id: 'c4', kind: 'other', cohort: null, title: 'OCS 골프 동호회', url: 'https://open.kakao.com/o/exampleGolf', owner_id: null },
  ]
  const year = new Date().getFullYear()
  const dues: Dues[] = [
    { member_id: 'admin', year, amount: 50000, paid_at: daysFromNow(-40).slice(0, 10), note: '' },
    { member_id: 'member', year: year - 1, amount: 50000, paid_at: daysFromNow(-400).slice(0, 10), note: '' },
    { member_id: 'p3', year, amount: 100000, paid_at: daysFromNow(-20).slice(0, 10), note: '찬조 포함' },
    { member_id: 'p5', year, amount: 50000, paid_at: daysFromNow(-5).slice(0, 10), note: '' },
  ]
  const ap = (category: Post['category'], sub: string, title: string, body: string, author: string, name: string, cohort: number, days: number, extra: Partial<Post> = {}): Post =>
    ({ id: uuid(), category, sub, title, body, pinned: false, author_id: author, author_name: name, author_cohort: cohort, created_at: daysFromNow(days), images: [], meta: {}, deadline: null, ...extra })
  posts.push(
    ap('alumni', '진급·승진', '105기 박바다 동문, 서해물산 대표이사 취임 3주년', '늘 동문회를 아낌없이 지원해 주시는 박바다 동문의 회사가 창립 10주년을 맞았습니다. 축하해 주세요!', 'p3', '박바다', 105, -2),
    ap('alumni', '창업·개업', '112기 한물결 동문, 부산 해운대에 카페 개업', '해운대 바다가 보이는 카페를 열었습니다. 동문분들 오시면 음료 10% 할인해 드려요.', 'p8', '한물결', 112, -5),
    ap('alumni', '수상·성과', '109기 강등대 동문, 올해의 경영인상 수상', '지역 상공회의소에서 올해의 경영인상을 받았습니다.', 'p6', '강등대', 109, -9),
    ap('job', '구인', '서해물산 해외영업 담당자 모집', '', 'p3', '박바다', 105, -1, { meta: { company: '서해물산', field: '해외영업', region: '서울 강남', qualification: '영어 가능자, 경력 3년 이상', apply: 'recruit@example.com 으로 이력서 송부', show_contact: true }, deadline: daysFromNow(14).slice(0, 10) }),
    ap('job', '구직', '물류·구매 분야 구직합니다 (118기 이해군)', '', 'member', '이해군', 118, -4, { meta: { desired_job: '물류·구매', region: '서울·경기', career: '해군 보급장교 7년, 중견기업 구매팀 3년', apply: '', show_contact: false } }),
    ap('job', '구인', '부산 항만 안전관리자 채용', '', 'p8', '한물결', 112, -30, { meta: { company: '남해항운', field: '안전관리', region: '부산', qualification: '산업안전기사', apply: '051-000-0000', show_contact: true }, deadline: daysFromNow(-3).slice(0, 10) }),
  )
  return {
    profiles,
    passwords,
    posts,
    events,
    rsvps,
    chats,
    orgNews: [
      { id: 'o1', category: 'org', title: '(사)해군OCS장교중앙회, 정기총회 개최', link: 'https://www.mnd.go.kr', source: '예시뉴스', published: new Date(Date.now() - 50 * 3600e3).toISOString(), summary: '중앙회 관련 예시 기사입니다. 관리자는 기사 링크를 직접 추가할 수 있어요.', image: '' },
    ],
    newsletters: [],
    businesses: sampleBusinesses(),
    notifications: [
      { id: uuid(), user_id: 'member', type: 'family', title: '[부고] 109기 강등대 동문 부친상', body: '빈소: 서울아산병원 장례식장 3호실', link: '/board/', read_at: null, created_at: daysFromNow(-1) },
      { id: uuid(), user_id: 'member', type: 'notice', title: '[공지] 2027년 정기총회 및 송년회 안내', body: '행사 일정 메뉴에서 참석 여부를 표시해 주세요.', link: '/board', read_at: daysFromNow(-2), created_at: daysFromNow(-3) },
      { id: uuid(), user_id: 'admin', type: 'admin', title: '새 가입 신청', body: '신입회 (131기)', link: '/admin', read_at: null, created_at: daysFromNow(-1) },
      { id: uuid(), user_id: 'admin', type: 'admin', title: '비즈니스 등록 심사 요청', body: '바다횟집 · 오갈매', link: '/admin', read_at: null, created_at: daysFromNow(-1) },
    ],
    dues,
    comments: [],
    cheers: [],
    reports: [],
    menus: {},
    photos: [],
    settings: { annual_dues: 50000, dues_account: '하나은행 779-910016-13104', dues_holder: '해군사관후보생장교중앙회', privacy_officer: '(사)해군OCS장교중앙회 사무국' },
    currentUserId: null,
  }
}

function sampleBusinesses(): Business[] {
  const base = { images: [], reject_reason: '', logo: '', created_at: daysFromNow(-20), updated_at: daysFromNow(-20) }
  return [
    { ...base, id: 'b1', owner_id: 'p3', owner_name: '박바다', owner_cohort: 105, name: '서해물산', ceo: '박바다', category: '유통·무역',
      intro: '서해안 수산물 산지 직송 전문 기업입니다.', products: '굴비 선물세트\n냉동 수산물 도매', benefit: '동문 15% 할인 (주문 시 기수·이름 기재)',
      address: '서울 송파구 가락동', phone: '02-000-0003', website: 'https://example.com', status: 'approved' },
    { ...base, id: 'b2', owner_id: 'p6', owner_name: '강등대', owner_cohort: 109, name: '등대법률사무소', ceo: '강등대', category: '법률·세무·회계',
      intro: '민사·형사·기업 자문 전문 법률사무소', products: '법률 상담, 계약서 검토, 소송 대리', benefit: '동문 첫 상담 무료',
      address: '서울 서초구 서초동', phone: '02-000-0006', website: '', status: 'approved' },
    { ...base, id: 'b3', owner_id: 'p8', owner_name: '한물결', owner_cohort: 112, name: '물결내과', ceo: '한물결', category: '의료·건강',
      intro: '내과 · 건강검진', products: '종합검진, 위·대장 내시경', benefit: '동문 및 가족 검진 10% 할인',
      address: '광주 서구 치평동', phone: '062-000-0008', website: '', status: 'approved' },
    { ...base, id: 'b4', owner_id: 'p9', owner_name: '오갈매', owner_cohort: 130, name: '바다횟집', ceo: '오갈매', category: '음식·카페',
      intro: '진해 앞바다 자연산 활어', products: '모듬회, 매운탕', benefit: '동문 음료 서비스', address: '경남 창원시 진해구', phone: '055-000-0009', website: '', status: 'pending' },
  ]
}

const demoFiles = new Map<string, string>()

function sampleNews(): NewsItem[] {
  const t = (h: number) => new Date(Date.now() - h * 3600e3).toISOString()
  const n = (id: string, category: NewsItem['category'], title: string, source: string, h: number, summary = '') =>
    ({ id, category, title, link: 'https://www.mnd.go.kr', source, published: t(h), summary, image: '' })
  return [
    n('n1', 'military', '해군, 동해서 연합 해상훈련 실시', '예시뉴스', 2, '체험 모드에서는 예시 기사가 표시됩니다. 실제 앱에서는 30분마다 새 기사가 자동으로 올라옵니다.'),
    n('n2', 'military', '국방부, 장병 복무 여건 개선안 발표', '예시일보', 5),
    n('n3', 'military', '공군, 차세대 전투기 전력화 행사', '예시방송', 9),
    n('n4', 'military', '육군 신병교육 과정 개편', '예시신문', 26),
    n('n5', 'ocs', '해군 OCS 동문회, 모교 후배 장학금 전달', '예시뉴스', 30, 'OCS 동문 관련 예시 기사입니다.'),
    n('n6', 'ocs', '해군 사관후보생 임관식 열려', '예시일보', 72),
  ]
}

export function createDemoApi(): Api {
  const raw = load()
  let s: Store = raw ? (JSON.parse(raw) as Store) : seed()
  const listeners = new Set<() => void>()
  // 체험 모드에서 카카오가 연결된 계정 (새로고침하면 처음으로)
  const kakaoOf = new Set<string>(JSON.parse(sessionStorage.getItem('ocs-demo-kakao') || '[]'))
  const saveKakao = () => sessionStorage.setItem('ocs-demo-kakao', JSON.stringify([...kakaoOf]))

  const commit = () => save(s)
  const notify = () => listeners.forEach((l) => l())
  const me = () => s.profiles.find((p) => p.id === s.currentUserId) ?? null
  const requireMe = () => {
    const m = me()
    if (!m) throw new Error('로그인이 필요합니다.')
    return m
  }
  const requireAdmin = () => {
    const m = requireMe()
    if (m.role !== 'admin') throw new Error('관리자만 할 수 있습니다.')
    return m
  }
  const requireApprover = () => {
    const m = requireMe()
    if (m.role !== 'admin' && m.role !== 'operator') throw new Error('승인 권한이 없습니다.')
    return m
  }
  const masked = (p: Profile) => {
    const self = me()
    const full = self && (self.id === p.id || self.role === 'admin')
    return {
      id: p.id,
      name: p.name,
      cohort: p.cohort,
      branch: p.branch,
      region: p.region,
      job_title: p.service_status === 'active' ? '' : p.job_title,
      bio: p.bio,
      role: p.role,
      company: p.service_status === 'active' ? '' : full || p.show_company ? p.company : '',
      phone: full || p.show_phone ? p.phone : '',
      email: full || p.show_email ? p.email : '',
      avatar: p.avatar,
      service_status: p.service_status,
      rank: p.rank,
      discharge_year: p.discharge_year,
      exec_title: p.exec_title,
      exec_duty: p.exec_duty,
      exec_order: p.exec_order,
    }
  }
  const delay = <T,>(v: T) => new Promise<T>((r) => setTimeout(() => r(v), 80))
  const admins = () => s.profiles.filter((p) => (p.role === 'admin' || p.role === 'operator') && p.status === 'approved').map((p) => p.id)
  const pushNote = (ids: string[], type: NotificationType, title: string, body: string, link: string) => {
    const created_at = new Date().toISOString()
    for (const user_id of ids) s.notifications.push({ id: uuid(), user_id, type, title, body, link, read_at: null, created_at })
  }

  return {
    mode: 'demo',

    async getMyProfile() {
      return delay(me())
    },
    onAuthChange(cb) {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    async signIn(email, password) {
      const p = s.profiles.find((x) => x.email.toLowerCase() === email.trim().toLowerCase())
      if (!p || s.passwords[p.email] !== password) throw new Error('이메일 또는 비밀번호가 올바르지 않습니다.')
      s.currentUserId = p.id
      commit()
      notify()
    },
    async signUp({ email, password, name, cohort, phone, privacy_optional }) {
      if (s.profiles.some((x) => x.email.toLowerCase() === email.toLowerCase()))
        throw new Error('이미 가입된 이메일입니다.')
      if (password.length < 6) throw new Error('비밀번호는 6자 이상이어야 합니다.')
      const id = uuid()
      s.profiles.push({
        ...person(id, name, cohort ?? 0, '', '', '', '', '0000'),
        cohort,
        phone,
        email,
        status: 'pending',
        created_at: new Date().toISOString(),
        privacy_agreed_at: new Date().toISOString(),
        privacy_optional,
      })
      s.passwords[email] = password
      pushNote(admins(), 'admin', '새 가입 신청', `${name} (${cohort ?? '?'}기)`, '/admin')
      s.currentUserId = id
      commit()
      notify()
    },
    // 체험 모드: 카카오 로그인 화면 흐름만 미리 보기 (실제 카카오로 가지 않음)
    async signInWithKakao() {
      const id = 'kakao-' + uuid().slice(0, 6)
      s.profiles.push({ ...s.profiles.find((p) => p.id === 'member')!, id, name: '카카오닉네임', email: '', phone: '', cohort: null, status: 'pending', role: 'member', exec_title: '', exec_duty: '', avatar: '', branch: '', region: '', company: '', job_title: '', bio: '', privacy_agreed_at: null, created_at: new Date().toISOString() } as Profile)
      kakaoOf.add(id)
      saveKakao()
      s.currentUserId = id
      commit()
      notify()
    },
    async kakaoAvatar() {
      return undefined
    },
    async loginMethods() {
      const m = requireMe()
      return delay({ kakao: kakaoOf.has(m.id), email: !m.id.startsWith('kakao-') })
    },
    async linkKakao() {
      kakaoOf.add(requireMe().id)
      saveKakao()
      sessionStorage.setItem('ocs-linking', '1')
      setTimeout(() => location.reload(), 300)
    },
    async unlinkKakao() {
      const m = requireMe()
      if (m.id.startsWith('kakao-')) throw new Error('카카오로만 가입한 계정은 연결을 끊을 수 없어요.')
      kakaoOf.delete(m.id)
      saveKakao()
    },
    async discardKakaoTemp() {
      const m = requireMe()
      if (!m.id.startsWith('kakao-')) throw new Error('이 계정은 지울 수 없어요.')
      s.profiles = s.profiles.filter((p) => p.id !== m.id)
      s.currentUserId = null
      commit()
      notify()
    },
    async existingAccountHint(phone) {
      const m = requireMe()
      const d = phone.replace(/\D/g, '')
      const e = s.profiles.find((p) => p.id !== m.id && p.phone.replace(/\D/g, '') === d && p.email)?.email
      if (!e) return null
      const [u, dom] = e.split('@')
      return `${u.slice(0, 2)}${'*'.repeat(Math.max(u.length - 2, 2))}@${dom}`
    },
    async resetPassword() {
      throw new Error('체험 모드에서는 비밀번호 재설정을 쓸 수 없습니다. 비밀번호는 demo1234 입니다.')
    },
    async mustSetPassword() {
      return false
    },
    async changePassword() {
      requireMe()
      await delay(null)
    },
    async adminResetPassword() {
      requireAdmin()
      return delay('demo' + Math.floor(1000 + Math.random() * 9000))
    },
    async signOut() {
      s.currentUserId = null
      commit()
      notify()
    },
    async updateMyProfile(patch) {
      const m = requireMe()
      const { exec_order, privacy_agreed_at, ...safe } = patch
      Object.assign(m, m.role === 'admin' ? { ...patch, privacy_agreed_at: m.privacy_agreed_at } : safe)
      if (!m.privacy_agreed_at && privacy_agreed_at) m.privacy_agreed_at = new Date().toISOString()
      void exec_order
      if (m.service_status === 'active') Object.assign(m, { company: '', job_title: '', discharge_year: null })
      commit()
      notify()
    },
    async deleteMyAccount() {
      const m = requireMe()
      if (m.role === 'admin') throw new Error('관리자는 탈퇴 전에 다른 관리자에게 권한을 넘겨 주세요.')
      s.profiles = s.profiles.filter((x) => x.id !== m.id)
      delete s.passwords[m.email]
      s.currentUserId = null
      commit()
      notify()
    },

    async listDirectory() {
      const m = requireMe()
      if (m.status !== 'approved') return []
      return delay(
        s.profiles
          .filter((p) => p.status === 'approved')
          .sort((a, b) => (a.cohort ?? 0) - (b.cohort ?? 0) || a.name.localeCompare(b.name, 'ko'))
          .map(masked),
      )
    },
    async getMember(id) {
      const p = s.profiles.find((x) => x.id === id && x.status === 'approved')
      return delay(p ? masked(p) : null)
    },

    async listPosts(category) {
      return delay(
        s.posts
          .filter((p) => p.category === category)
          .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.created_at.localeCompare(a.created_at)),
      )
    },
    async getPost(id) {
      return delay(s.posts.find((p) => p.id === id) ?? null)
    },
    async createPost(p) {
      const m = requireMe()
      if (p.category === 'notice' && m.role !== 'admin' && m.role !== 'operator') throw new Error('공지는 관리자·운영진만 작성할 수 있습니다.')
      const id = uuid()
      s.posts.push({ images: [], meta: {}, sub: '', deadline: null, ...p, id, author_id: m.id, author_name: m.name, author_cohort: m.cohort, created_at: new Date().toISOString() })
      if (p.category === 'notice' || p.category === 'family') {
        const others = s.profiles.filter((x) => x.status === 'approved' && x.id !== m.id).map((x) => x.id)
        pushNote(others, p.category, `[${p.category === 'notice' ? '공지' : '경조사'}] ${p.title}`, p.body.slice(0, 80), `/board/${id}`)
      }
      commit()
      return id
    },
    async updatePost(id, p) {
      const m = requireMe()
      const post = s.posts.find((x) => x.id === id)
      if (!post || (post.author_id !== m.id && m.role !== 'admin')) throw new Error('권한이 없어 저장하지 못했어요.')
      Object.assign(post, p, { updated_at: new Date().toISOString() })
      commit()
    },
    async listComments(postId) {
      return delay(s.comments.filter((c) => c.post_id === postId).sort((a, b) => a.created_at.localeCompare(b.created_at)))
    },
    async addComment(postId, body) {
      const m = requireMe()
      s.comments.push({ id: uuid(), post_id: postId, author_id: m.id, author_name: m.name, author_cohort: m.cohort, body, created_at: new Date().toISOString() })
      commit()
    },
    async deleteComment(id) {
      const m = requireMe()
      const c = s.comments.find((x) => x.id === id)
      if (c && c.author_id !== m.id && m.role !== 'admin') throw new Error('권한이 없습니다.')
      s.comments = s.comments.filter((x) => x.id !== id)
      commit()
    },
    async listCheers(postId) {
      return delay(s.cheers.filter((c) => c.post_id === postId).map((c) => c.user_id))
    },
    async setCheer(postId, on) {
      const m = requireMe()
      s.cheers = s.cheers.filter((c) => !(c.post_id === postId && c.user_id === m.id))
      if (on) s.cheers.push({ post_id: postId, user_id: m.id })
      commit()
    },
    async report(kind, targetId, postId, reason) {
      const m = requireMe()
      if (s.reports.some((r) => r.kind === kind && r.target_id === targetId && r.reporter_id === m.id)) throw new Error('이미 신고하셨어요. 관리자가 확인하고 있어요.')
      s.reports.push({ id: uuid(), kind, target_id: targetId, post_id: postId, reporter_id: m.id, reason, created_at: new Date().toISOString() })
      commit()
    },
    async listReports() {
      requireAdmin()
      return delay([...s.reports].reverse())
    },
    async deleteReport(id) {
      requireAdmin()
      s.reports = s.reports.filter((r) => r.id !== id)
      commit()
    },
    async listEventPhotos(eventId) {
      return delay(s.photos.filter((p) => p.event_id === eventId).sort((a, b) => b.created_at.localeCompare(a.created_at)))
    },
    async addEventPhoto(eventId, full, thumb) {
      const m = requireMe()
      const read = (b: Blob) => new Promise<string>((res) => { const r = new FileReader(); r.onload = () => res(r.result as string); r.readAsDataURL(b) })
      s.photos.push({ id: uuid(), event_id: eventId, url: await read(full), thumb_url: await read(thumb), uploader_id: m.id, uploader_name: m.name, created_at: new Date().toISOString() })
      commit()
    },
    async deleteEventPhoto(p) {
      const m = requireMe()
      if (p.uploader_id !== m.id && m.role !== 'admin') throw new Error('이 사진을 지울 권한이 없어요.')
      s.photos = s.photos.filter((x) => x.id !== p.id)
      commit()
    },
    async eventPhotoSummary() {
      const out: Record<string, { n: number; thumbs: string[] }> = {}
      for (const p of [...s.photos].sort((a, b) => b.created_at.localeCompare(a.created_at))) {
        const o = (out[p.event_id] ??= { n: 0, thumbs: [] })
        o.n++
        if (o.thumbs.length < 4) o.thumbs.push(p.thumb_url || p.url)
      }
      return delay(out)
    },
    async getMenus() {
      return delay({ ...s.menus })
    },
    async saveMenus(v) {
      requireAdmin()
      s.menus = { ...v }
      commit()
    },
    async deletePost(id) {
      const m = requireMe()
      const post = s.posts.find((p) => p.id === id)
      if (post && post.author_id !== m.id && m.role !== 'admin') throw new Error('권한이 없습니다.')
      s.posts = s.posts.filter((p) => p.id !== id)
      commit()
    },

    async listEvents() {
      return delay([...s.events].sort((a, b) => (a.starts_at ?? '9').localeCompare(b.starts_at ?? '9')))
    },
    async createEvent(e) {
      const m = requireMe()
      const parent = e.parent_id ? s.events.find((x) => x.id === e.parent_id) : null
      if (e.parent_id && (!parent || parent.parent_id || parent.kind === 'official')) throw new Error('일정은 지역모임·별도모임 방 안에서만 만들 수 있습니다.')
      const kind = parent ? parent.kind : e.kind
      if (kind === 'official' && m.role !== 'admin') throw new Error('공식 행사는 관리자만 등록할 수 있습니다.')
      const isRoom = !parent && kind !== 'official'
      if (!isRoom && !e.starts_at) throw new Error('날짜를 입력해 주세요.')
      s.events.push({
        ...e,
        kind,
        id: uuid(),
        parent_id: parent?.id ?? null,
        starts_at: isRoom ? null : e.starts_at,
        location: isRoom ? '' : e.location,
        leader: parent ? '' : e.leader,
        secretary: parent ? '' : e.secretary,
        created_by: m.id,
        creator_name: m.name,
      })
      commit()
    },
    async updateEvent(id, patch) {
      const m = requireMe()
      const ev = s.events.find((e) => e.id === id)
      if (!ev || (m.role !== 'admin' && ev.created_by !== m.id)) throw new Error('만든 사람 또는 관리자만 수정할 수 있습니다.')
      Object.assign(ev, patch)
      if (!ev.parent_id && ev.kind !== 'official') {
        ev.starts_at = null
        ev.location = ''
      }
      commit()
    },
    async deleteEvent(id) {
      const m = requireMe()
      const ev = s.events.find((e) => e.id === id)
      if (m.role !== 'admin' && ev?.created_by !== m.id) throw new Error('만든 사람만 삭제할 수 있습니다.')
      const gone = new Set([id, ...s.events.filter((e) => e.parent_id === id).map((e) => e.id)])
      s.events = s.events.filter((e) => !gone.has(e.id))
      s.rsvps = s.rsvps.filter((r) => !gone.has(r.event_id))
      commit()
    },
    async listRsvps(eventId) {
      return delay(s.rsvps.filter((r) => r.event_id === eventId))
    },
    async setRsvp(eventId, attending) {
      const m = requireMe()
      s.rsvps = s.rsvps.filter((r) => !(r.event_id === eventId && r.member_id === m.id))
      s.rsvps.push({ event_id: eventId, member_id: m.id, member_name: m.name, attending })
      commit()
    },

    async listChatRooms() {
      const m = requireMe()
      if (m.status !== 'approved') return delay([])
      return delay(sortChats(s.chats.map((c) => ({ ...c, owner_name: s.profiles.find((p) => p.id === c.owner_id)?.name ?? '' }))))
    },
    async saveChatRoom(c, id) {
      requireAdmin()
      const row = { ...c, cohort: c.kind === 'cohort' ? c.cohort : null }
      if (row.kind === 'cohort' && s.chats.some((x) => x.kind === 'cohort' && x.cohort === row.cohort && x.id !== id))
        throw new Error(`${row.cohort}기 단톡방은 이미 등록되어 있어요. 목록에서 수정해 주세요.`)
      if (id) s.chats = s.chats.map((x) => (x.id === id ? { ...row, id } : x))
      else s.chats.push({ ...row, id: uuid() })
      commit()
    },
    async deleteChatRoom(id) {
      requireAdmin()
      s.chats = s.chats.filter((x) => x.id !== id)
      commit()
    },

    async listNewsletters() {
      requireMe()
      return delay([...s.newsletters].sort((a, b) => b.issue.localeCompare(a.issue) || b.created_at.localeCompare(a.created_at)))
    },
    async addNewsletter({ title, issue, file, link, cover, coverUrl }) {
      requireApprover()
      const id = uuid()
      if (file) demoFiles.set(id, URL.createObjectURL(file))
      const thumb_url = cover ? URL.createObjectURL(cover) : coverUrl ?? ''
      s.newsletters.push({ id, title, issue, file_path: file ? id : '', file_name: file?.name ?? '', mime: file?.type ?? 'link', size: file?.size ?? 0, link_url: link ?? '', thumb: thumb_url, thumb_url, created_at: new Date().toISOString() })
      commit()
    },
    async updateNewsletter(old, { title, issue, file, link, cover, coverUrl }) {
      requireApprover()
      const n = s.newsletters.find((x) => x.id === old.id)
      if (!n) throw new Error('소식지를 찾을 수 없어요.')
      Object.assign(n, { title, issue, link_url: link ?? '' })
      if (file) {
        demoFiles.set(n.id, URL.createObjectURL(file))
        Object.assign(n, { file_path: n.id, file_name: file.name, mime: file.type, size: file.size })
      } else if (link) Object.assign(n, { file_path: '', file_name: '', mime: 'link', size: 0 })
      if (cover) n.thumb = n.thumb_url = URL.createObjectURL(cover)
      else if (coverUrl !== undefined) n.thumb = n.thumb_url = coverUrl
      commit()
    },
    async linkPreview(url) {
      requireApprover()
      return delay({ title: `체험용 미리보기 (${new URL(url).hostname})`, image: '' })
    },
    async deleteNewsletter(n) {
      requireApprover()
      s.newsletters = s.newsletters.filter((x) => x.id !== n.id)
      commit()
    },
    async newsletterUrl(n) {
      if (n.link_url) return n.link_url
      const u = demoFiles.get(n.file_path)
      if (!u) throw new Error('체험 모드에서는 올린 파일이 새로고침하면 사라집니다.')
      return u
    },
    async listNews(category, limit = 60) {
      const all = [...sampleNews(), ...s.orgNews].sort((a, b) => b.published.localeCompare(a.published))
      return delay(all.filter((n) => n.category === category).slice(0, limit))
    },
    async getNews(id) {
      return delay([...sampleNews(), ...s.orgNews].find((n) => n.id === id) ?? null)
    },
    async addOrgNews(n) {
      requireAdmin()
      if (s.orgNews.some((x) => x.link === n.link)) throw new Error('이미 등록된 기사 링크입니다.')
      s.orgNews.push({ ...n, id: uuid(), category: 'org', image: '' })
      commit()
    },
    async deleteNews(id) {
      requireAdmin()
      s.orgNews = s.orgNews.filter((x) => x.id !== id)
      commit()
    },

    async listBusinesses() {
      const m = requireMe()
      return delay(
        s.businesses
          .filter((b) => b.status === 'approved' || b.owner_id === m.id || m.role === 'admin')
          .sort((a, b) => b.updated_at.localeCompare(a.updated_at)),
      )
    },
    async getBusiness(id) {
      const m = requireMe()
      const b = s.businesses.find((x) => x.id === id)
      return delay(b && (b.status === 'approved' || b.owner_id === m.id || m.role === 'admin') ? b : null)
    },
    async saveBusiness(input, id) {
      const m = requireMe()
      const now = new Date().toISOString()
      const status = m.role === 'admin' && id ? undefined : ('pending' as const)
      if (id) {
        const b = s.businesses.find((x) => x.id === id)
        if (!b || (b.owner_id !== m.id && m.role !== 'admin')) throw new Error('권한이 없습니다.')
        Object.assign(b, input, { updated_at: now }, status ? { status, reject_reason: '' } : {})
      } else {
        id = uuid()
        s.businesses.push({ ...input, id, owner_id: m.id, owner_name: m.name, owner_cohort: m.cohort, status: 'pending', reject_reason: '', created_at: now, updated_at: now })
      }
      if (status) pushNote(admins(), 'admin', '비즈니스 등록 심사 요청', `${input.name} · ${m.name}`, '/admin')
      commit()
      return id
    },
    async deleteBusiness(id) {
      const m = requireMe()
      s.businesses = s.businesses.filter((b) => !(b.id === id && (b.owner_id === m.id || m.role === 'admin')))
      commit()
    },
    async uploadBusinessImage(file) {
      requireMe()
      return new Promise<string>((res, rej) => {
        const r = new FileReader()
        r.onload = () => res(r.result as string)
        r.onerror = () => rej(new Error('이미지를 읽지 못했습니다.'))
        r.readAsDataURL(file)
      })
    },
    async listAllBusinesses() {
      requireApprover()
      return delay([...s.businesses].sort((a, b) => b.created_at.localeCompare(a.created_at)))
    },
    async decideBusiness(id, status, reason = '') {
      requireApprover()
      const b = s.businesses.find((x) => x.id === id)
      if (!b) return
      b.status = status
      b.reject_reason = status === 'rejected' ? reason : ''
      pushNote([b.owner_id], 'business', status === 'approved' ? '비즈니스 등록이 승인되었습니다' : '비즈니스 등록이 반려되었습니다',
        b.name + (status === 'rejected' && reason ? ` · 사유: ${reason}` : ''), `/business/${b.id}`)
      commit()
    },

    async listNotifications() {
      const m = requireMe()
      return delay(s.notifications.filter((n) => n.user_id === m.id).sort((a, b) => b.created_at.localeCompare(a.created_at)))
    },
    async unreadCount() {
      const m = me()
      return m ? s.notifications.filter((n) => n.user_id === m.id && !n.read_at).length : 0
    },
    async markRead(id) {
      const n = s.notifications.find((x) => x.id === id && x.user_id === s.currentUserId)
      if (n && !n.read_at) n.read_at = new Date().toISOString()
      commit()
    },
    async markAllRead() {
      const now = new Date().toISOString()
      s.notifications.forEach((n) => { if (n.user_id === s.currentUserId && !n.read_at) n.read_at = now })
      commit()
    },
    async deleteNotification(id) {
      s.notifications = s.notifications.filter((n) => !(n.id === id && n.user_id === s.currentUserId))
      commit()
    },
    async broadcast(title, body, link = '') {
      requireAdmin()
      const ids = s.profiles.filter((p) => p.status === 'approved').map((p) => p.id)
      pushNote(ids, 'admin', title, body, link)
      commit()
      return ids.length
    },
    async savePushSubscription() {},
    async deletePushSubscription() {},

    async getSettings() {
      return delay({ ...s.settings })
    },
    async updateSettings(v) {
      requireAdmin()
      s.settings = { ...v }
      commit()
    },
    async listMyDues() {
      const m = requireMe()
      return delay(s.dues.filter((d) => d.member_id === m.id).sort((a, b) => b.year - a.year))
    },
    async listDuesByYear(year) {
      requireApprover()
      return delay(s.dues.filter((d) => d.year === year))
    },
    async setDues(d) {
      requireApprover()
      s.dues = s.dues.filter((x) => !(x.member_id === d.member_id && x.year === d.year)).concat(d)
      commit()
    },
    async listMyDuesMonths() {
      const m = requireMe()
      return delay((s.duesMonths ?? []).filter((d) => d.member_id === m.id))
    },
    async listDuesMonthsByYear(year) {
      requireApprover()
      return delay((s.duesMonths ?? []).filter((d) => d.year === year))
    },
    async setDuesMonth(d) {
      requireApprover()
      s.duesMonths = (s.duesMonths ?? []).filter((x) => !(x.member_id === d.member_id && x.year === d.year && x.month === d.month))
      if (d.paid_at) s.duesMonths.push(d)
      commit()
    },
    async duesRoster() {
      requireApprover()
      return delay(s.profiles.filter((p) => p.status === 'approved').map(({ id, name, cohort, dues_opt_in, dues_amount, dues_period }) => ({ id, name, cohort, dues_opt_in, dues_amount, dues_period: dues_period ?? 'year' })))
    },

    async listAllProfiles() {
      const m = requireApprover()
      return delay([...s.profiles].filter((p) => m.role === 'admin' || p.status === 'pending' || p.id === m.id).sort((a, b) => b.created_at.localeCompare(a.created_at)))
    },
    async setMemberStatus(id, status) {
      const m = requireApprover()
      const p = s.profiles.find((x) => x.id === id)
      if (m.role !== 'admin' && p?.status !== 'pending') throw new Error('운영자는 가입 신청만 승인·반려할 수 있습니다.')
      if (p && p.status === 'pending' && status !== 'pending')
        pushNote([p.id], 'signup', status === 'approved' ? '가입이 승인되었습니다' : '가입이 반려되었습니다',
          status === 'approved' ? '(사)해군OCS장교중앙회 동문수첩에 오신 것을 환영합니다.' : '동문회 사무국에 문의해 주세요.', '/')
      if (p) p.status = status
      commit()
    },
    async setMemberRole(id, role) {
      requireAdmin()
      const p = s.profiles.find((x) => x.id === id)
      if (p) p.role = role
      commit()
    },
    async updateMember(id, patch) {
      requireAdmin()
      const p = s.profiles.find((x) => x.id === id)
      if (p) Object.assign(p, patch)
      commit()
      notify()
    },
  }
}

export function resetDemo() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    memory.data = null
  }
}
