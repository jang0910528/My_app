// 체험 모드: Supabase 설정 없이 앱을 둘러볼 수 있도록, 예시 데이터를 이 기기에만 저장합니다.
import type { Api, CohortChat, Dues, EventItem, Post, Profile, Rsvp, Settings } from './types'

interface Store {
  profiles: Profile[]
  passwords: Record<string, string>
  posts: Post[]
  events: EventItem[]
  rsvps: Rsvp[]
  chats: CohortChat[]
  dues: Dues[]
  settings: Settings
  currentUserId: string | null
}

const KEY = 'ocs-alumni-demo-v1'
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
    status: 'approved',
    role: 'member',
    created_at: daysFromNow(-60),
    ...extra,
  }
}

function seed(): Store {
  const profiles: Profile[] = [
    person('admin', '김동문', 112, '함정', '서울', '동문회 사무국', '사무총장', '0001', {
      role: 'admin',
      bio: '동문회 운영을 맡고 있습니다. 문의는 언제든 연락 주세요.',
      email: 'admin@demo',
    }),
    person('member', '이해군', 118, '정보통신', '부산', '한빛해운', '운항관리팀장', '0002', {
      email: 'member@demo',
      bio: '부산 지역 동문 모임 총무입니다.',
    }),
    person('p3', '박바다', 105, '보급', '서울', '서해물산', '대표이사', '0003'),
    person('p4', '최항해', 118, '함정', '경기', '파랑엔지니어링', '수석연구원', '0004', { show_phone: false }),
    person('p5', '정파도', 121, '항공', '대전', '하늘항공정비', '정비본부장', '0005'),
    person('p6', '강등대', 109, '법무', '서울', '등대법률사무소', '변호사', '0006', { show_email: false }),
    person('p7', '윤닻별', 125, '정보', '인천', '인천항만공사', '과장', '0007'),
    person('p8', '한물결', 112, '의무', '광주', '물결내과', '원장', '0008', { show_company: false }),
    person('p9', '오갈매', 130, '함정', '경남', '진해조선', '설계팀', '0009'),
    person('p10', '서수평', 105, '재정', '서울', '수평회계법인', '파트너', '0010'),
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
      title: '정기총회 및 송년회',
      description: '연간 결산 보고, 신임 임원 선출, 송년 만찬',
      location: '서울 용산 해군회관',
      starts_at: daysFromNow(14),
    },
    {
      id: 'ev2',
      title: '부산 지역 동문 번개',
      description: '부산·경남 동문 친목 모임',
      location: '부산 해운대',
      starts_at: daysFromNow(5, 19),
    },
    {
      id: 'ev3',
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
    { event_id: 'ev2', member_id: 'p9', member_name: '오갈매', attending: true },
  ]
  const chats: CohortChat[] = [
    { cohort: 105, url: 'https://open.kakao.com/o/example105' },
    { cohort: 112, url: 'https://open.kakao.com/o/example112' },
    { cohort: 118, url: 'https://open.kakao.com/o/example118' },
  ]
  const year = new Date().getFullYear()
  const dues: Dues[] = [
    { member_id: 'admin', year, amount: 50000, paid_at: daysFromNow(-40).slice(0, 10), note: '' },
    { member_id: 'member', year: year - 1, amount: 50000, paid_at: daysFromNow(-400).slice(0, 10), note: '' },
    { member_id: 'p3', year, amount: 100000, paid_at: daysFromNow(-20).slice(0, 10), note: '찬조 포함' },
    { member_id: 'p5', year, amount: 50000, paid_at: daysFromNow(-5).slice(0, 10), note: '' },
  ]
  return {
    profiles,
    passwords,
    posts,
    events,
    rsvps,
    chats,
    dues,
    settings: { annual_dues: 50000, dues_account: '예시은행 000-0000-0000 (동문회)' },
    currentUserId: null,
  }
}

export function createDemoApi(): Api {
  const raw = load()
  let s: Store = raw ? (JSON.parse(raw) as Store) : seed()
  const listeners = new Set<() => void>()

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
  const masked = (p: Profile) => {
    const self = me()
    const full = self && (self.id === p.id || self.role === 'admin')
    return {
      id: p.id,
      name: p.name,
      cohort: p.cohort,
      branch: p.branch,
      region: p.region,
      job_title: p.job_title,
      bio: p.bio,
      role: p.role,
      company: full || p.show_company ? p.company : '',
      phone: full || p.show_phone ? p.phone : '',
      email: full || p.show_email ? p.email : '',
    }
  }
  const delay = <T,>(v: T) => new Promise<T>((r) => setTimeout(() => r(v), 80))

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
    async signUp({ email, password, name, cohort, phone }) {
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
      })
      s.passwords[email] = password
      s.currentUserId = id
      commit()
      notify()
    },
    async signInWithKakao() {
      throw new Error('체험 모드에서는 카카오 로그인을 쓸 수 없습니다.')
    },
    async resetPassword() {
      throw new Error('체험 모드에서는 비밀번호 재설정을 쓸 수 없습니다. 비밀번호는 demo1234 입니다.')
    },
    async signOut() {
      s.currentUserId = null
      commit()
      notify()
    },
    async updateMyProfile(patch) {
      const m = requireMe()
      Object.assign(m, patch)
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
      if (p.category === 'notice' && m.role !== 'admin') throw new Error('공지는 관리자만 작성할 수 있습니다.')
      s.posts.push({ ...p, id: uuid(), author_id: m.id, author_name: m.name, created_at: new Date().toISOString() })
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
      return delay([...s.events].sort((a, b) => a.starts_at.localeCompare(b.starts_at)))
    },
    async createEvent(e) {
      requireAdmin()
      s.events.push({ ...e, id: uuid() })
      commit()
    },
    async deleteEvent(id) {
      requireAdmin()
      s.events = s.events.filter((e) => e.id !== id)
      s.rsvps = s.rsvps.filter((r) => r.event_id !== id)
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

    async listCohortChats() {
      return delay([...s.chats].sort((a, b) => a.cohort - b.cohort))
    },
    async upsertCohortChat(c) {
      requireAdmin()
      s.chats = s.chats.filter((x) => x.cohort !== c.cohort).concat(c)
      commit()
    },
    async deleteCohortChat(cohort) {
      requireAdmin()
      s.chats = s.chats.filter((x) => x.cohort !== cohort)
      commit()
    },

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
      requireAdmin()
      return delay(s.dues.filter((d) => d.year === year))
    },
    async setDues(d) {
      requireAdmin()
      s.dues = s.dues.filter((x) => !(x.member_id === d.member_id && x.year === d.year)).concat(d)
      commit()
    },

    async listAllProfiles() {
      requireAdmin()
      return delay([...s.profiles].sort((a, b) => b.created_at.localeCompare(a.created_at)))
    },
    async setMemberStatus(id, status) {
      requireAdmin()
      const p = s.profiles.find((x) => x.id === id)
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
