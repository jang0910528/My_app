export type Status = 'pending' | 'approved' | 'rejected'
export type Role = 'member' | 'operator' | 'admin'
export const ROLE_LABEL: Record<Role, string> = { member: '일반 회원', operator: '운영자', admin: '관리자' }
export const isApprover = (p: { role: Role } | null | undefined) => p?.role === 'admin' || p?.role === 'operator'
export type ServiceStatus = 'active' | 'reserve'
/** 집행부 직책 예시 (목록에 없는 직책도 직접 입력 가능). 순서대로 위에 보여요 */
export const EXEC_TITLES = ['회장', '수석부회장', '부회장', '사무총장', '사무국장', '감사', '재무국장', '총무국장', '기획국장', '조직국장', '조직1국장', '조직2국장', '홍보국장', '대외협력국장', '이사', '지회장', '기수대표']
export const RANKS = ['소위', '중위', '대위', '소령', '중령', '대령', '준장', '소장', '중장', '대장']

export interface Profile {
  id: string
  name: string
  cohort: number | null
  branch: string
  region: string
  company: string
  job_title: string
  phone: string
  email: string
  bio: string
  show_phone: boolean
  show_email: boolean
  show_company: boolean
  avatar: string
  dues_opt_in: boolean
  dues_amount: number
  /** 회비 납부 방식: 월 납부 / 연 납부 */
  dues_period: DuesPeriod
  push_enabled: boolean
  service_status: ServiceStatus
  rank: string
  discharge_year: number | null
  exec_title: string
  exec_duty: string
  exec_order: number
  status: Status
  role: Role
  created_at: string
  /** 최근 접속 일시 (관리자만 봄) */
  last_seen_at?: string | null
  /** 필수 개인정보 수집·이용 동의 시각 (없으면 동의 화면 표시) */
  privacy_agreed_at?: string | null
  /** 선택 항목 수집·이용 동의 */
  privacy_optional?: boolean
}

/** 명부에 보이는 동문 정보 (비공개 항목은 빈 문자열) */
export type DirectoryEntry = Pick<
  Profile,
  'id' | 'name' | 'cohort' | 'branch' | 'region' | 'job_title' | 'bio' | 'role' | 'company' | 'phone' | 'email' | 'avatar' | 'service_status' | 'rank' | 'discharge_year' | 'exec_title' | 'exec_duty' | 'exec_order'
>

export type PostCategory = 'notice' | 'family' | 'alumni' | 'job'

/** 구인·구직 추가 항목 */
export interface JobMeta {
  company?: string // 구인: 회사명
  field?: string // 구인: 모집 분야
  region?: string // 구인: 근무 지역 / 구직: 희망 근무 지역
  qualification?: string // 구인: 자격 조건
  apply?: string // 구인: 지원 방법 / 구직: 연락 방법
  desired_job?: string // 구직: 희망 직종
  career?: string // 구직: 주요 경력
  show_contact?: boolean // 연락처 공개 여부 (작성자가 선택)
}

export interface Post {
  id: string
  category: PostCategory
  title: string
  body: string
  pinned: boolean
  author_id: string | null
  author_name: string
  created_at: string
  /** 세부 분류 (동문동정: 진급·승진 등 / 구인·구직: 구인, 구직) */
  sub?: string
  images?: string[]
  meta?: JobMeta
  /** 구인 모집 마감일 (YYYY-MM-DD) */
  deadline?: string | null
  author_cohort?: number | null
  updated_at?: string | null
}

export type PostInput = Pick<Post, 'category' | 'title' | 'body' | 'pinned'> & Partial<Pick<Post, 'sub' | 'images' | 'meta' | 'deadline'>>

export interface PostComment {
  id: string
  post_id: string
  author_id: string | null
  author_name: string
  author_cohort: number | null
  body: string
  created_at: string
}

export interface Report {
  id: string
  kind: 'post' | 'comment'
  target_id: string
  post_id: string | null
  reporter_id: string
  reason: string
  created_at: string
}

/** 홈 바로가기 메뉴 (관리자가 켜고 끔). 값이 false 인 메뉴만 숨김 */
export type MenuKey = 'newsletters' | 'chats' | 'events' | 'dues' | 'alumni' | 'family' | 'job' | 'business'
export type Menus = Partial<Record<MenuKey, boolean>>

export type EventKind = 'official' | 'branch' | 'group'

export interface EventItem {
  id: string
  kind: EventKind
  title: string
  description: string
  location: string
  /** 공식 행사·일정은 날짜 있음, 지역모임·별도모임 방은 null */
  starts_at: string | null
  /** 방 안의 일정이면 그 모임방 id */
  parent_id?: string | null
  created_by: string | null
  creator_name: string
  /** 지역모임 모임장(회장) · 총무 — 이름(기수) 자유 입력 */
  leader?: string
  secretary?: string
}

export interface EventPhoto {
  id: string
  event_id: string
  url: string
  thumb_url: string
  path?: string
  thumb_path?: string
  uploader_id: string | null
  uploader_name: string
  created_at: string
}

export type PhotoSummary = Record<string, { n: number; thumbs: string[] }>

export type EventInput = Pick<EventItem, 'title' | 'description' | 'location' | 'starts_at' | 'leader' | 'secretary'>

export interface Rsvp {
  event_id: string
  member_id: string
  member_name: string
  attending: boolean
}

/** 단톡방 종류: 중앙회 방 · 기수 방 · 기타 방 */
export type ChatKind = 'org' | 'cohort' | 'other'
export const CHAT_KIND_LABEL: Record<ChatKind, string> = { org: '중앙회 단톡방', cohort: '기수별 단톡방', other: '기타 단톡방' }

export interface ChatInput {
  kind: ChatKind
  /** 기수 방일 때만 */
  cohort: number | null
  /** 방 이름 (기수 방은 비워 두면 ‘N기 단톡방’) */
  title: string
  url: string
  owner_id: string | null
}

/** 단톡방 목록 (승인된 회원에게 링크 공개, 입장 승인은 카카오톡 오픈채팅 설정에서) */
export interface ChatRoom extends ChatInput {
  id: string
  owner_name: string
}

export const chatTitle = (r: Pick<ChatRoom, 'kind' | 'cohort' | 'title'>) => r.title || (r.kind === 'cohort' ? `${r.cohort}기 단톡방` : '단톡방')

/** 정렬: 중앙회 → 기수(오름차순) → 기타(이름순) */
export const sortChats = (rooms: ChatRoom[]) => {
  const order: Record<ChatKind, number> = { org: 0, cohort: 1, other: 2 }
  return [...rooms].sort((a, b) => order[a.kind] - order[b.kind] || (a.cohort ?? 0) - (b.cohort ?? 0) || chatTitle(a).localeCompare(chatTitle(b), 'ko'))
}

export interface Newsletter {
  id: string
  title: string
  issue: string
  file_path: string
  file_name: string
  mime: string
  size: number
  /** 링크로 등록한 소식지 주소 (파일이면 '') */
  link_url: string
  /** 썸네일: 외부 이미지 주소 또는 보관함 경로 */
  thumb: string
  /** 화면에 쓸 썸네일 주소 (목록을 불러올 때 채움) */
  thumb_url?: string
  created_at: string
}

export interface NewsletterInput {
  title: string
  issue: string
  file?: File | null
  link?: string
  /** 썸네일 이미지 (직접 만든 것) */
  cover?: Blob | null
  /** cover 가 없을 때 쓸 외부 썸네일 주소 */
  coverUrl?: string
}

export interface LinkPreview {
  title: string
  image: string
  imageData?: string
  imageType?: string
}

export type NewsCategory = 'military' | 'ocs' | 'org'
export type NewsInput = Pick<NewsItem, 'title' | 'link' | 'source' | 'published' | 'summary'>

export interface NewsItem {
  id: string
  category: NewsCategory
  title: string
  link: string
  source: string
  published: string
  summary: string
  image: string
}

export type BusinessStatus = 'pending' | 'approved' | 'rejected'

export interface Business {
  id: string
  owner_id: string
  owner_name: string
  owner_cohort: number | null
  name: string
  ceo: string
  category: string
  intro: string
  products: string
  benefit: string
  address: string
  phone: string
  website: string
  logo: string
  images: string[]
  status: BusinessStatus
  reject_reason: string
  created_at: string
  updated_at: string
}

export type BusinessInput = Pick<
  Business,
  'name' | 'ceo' | 'category' | 'intro' | 'products' | 'benefit' | 'address' | 'phone' | 'website' | 'logo' | 'images'
>

export type NotificationType = 'family' | 'notice' | 'signup' | 'business' | 'admin' | 'comment' | 'report'

export interface AppNotification {
  id: string
  type: NotificationType
  title: string
  body: string
  link: string
  read_at: string | null
  created_at: string
}

export type DuesMember = Pick<Profile, 'id' | 'name' | 'cohort' | 'dues_opt_in' | 'dues_amount' | 'dues_period'>

export interface Dues {
  member_id: string
  year: number
  amount: number
  paid_at: string | null
  note: string
}

/** 월 납부 회원의 월별 입금 기록 */
export interface DuesMonth {
  member_id: string
  year: number
  month: number
  amount: number
  paid_at: string | null
}

export interface Settings {
  annual_dues: number
  dues_account: string
  dues_holder: string
  privacy_officer: string
}

export interface SignUpInput {
  email: string
  password: string
  name: string
  cohort: number | null
  phone: string
  privacy_optional: boolean
}

export type ViewKind = 'member' | 'business' | 'post'
export interface ViewStat {
  viewers: number
  views: number
}

export type ProfileUpdate = Partial<Omit<Profile, 'id' | 'created_at' | 'status' | 'role' | 'last_seen_at'>>

export const BUSINESS_CATEGORIES = ['음식·카페', '제조·산업', 'IT·통신', '건설·부동산', '법률·세무·회계', '의료·건강', '금융·보험', '자동차', '교육', '유통·무역', '해운·물류', '서비스', '기타']

/** 앱이 사용하는 모든 데이터 기능. Supabase 와 체험 모드가 같은 모양을 구현합니다. */
export interface Api {
  mode: 'supabase' | 'demo'
  // 인증
  getMyProfile(): Promise<Profile | null>
  onAuthChange(cb: () => void): () => void
  signIn(email: string, password: string): Promise<void>
  signUp(input: SignUpInput): Promise<void>
  signInWithKakao(): Promise<void>
  /** 내 로그인 수단 (카카오 연결 여부, 이메일·비밀번호 여부) */
  loginMethods(): Promise<{ kakao: boolean; email: boolean }>
  /** 카카오 연결 회원: 카카오 프로필 사진 (대상이 아니면 null, 카카오 미연결이면 undefined) */
  kakaoAvatar(): Promise<Blob | null | undefined>
  /** 로그인한 상태에서 카카오 계정 연결 (카카오 화면으로 이동했다가 돌아옴) */
  linkKakao(): Promise<void>
  unlinkKakao(): Promise<void>
  /** 카카오로 처음 와서 임시로 생긴 계정 지우기 (기존 이메일 회원이 연결하려는 경우) */
  discardKakaoTemp(): Promise<void>
  /** 이 휴대폰 번호로 이미 가입된 계정의 가린 이메일 (없으면 null) */
  existingAccountHint(phone: string): Promise<string | null>
  resetPassword(email: string): Promise<void>
  /** 비밀번호 재설정 링크로 들어왔거나 임시 비밀번호로 로그인해서, 새 비밀번호를 정해야 하는지 */
  mustSetPassword(): Promise<boolean>
  /** 최근 접속 일시 기록 */
  touchLastSeen?(): Promise<void>
  /** 상세보기 기록 */
  recordView?(kind: ViewKind, id: string): Promise<void>
  /** 관리자 전용: 대상별 조회한 사람 수·총 조회수 */
  viewStats?(kind: ViewKind): Promise<Record<string, ViewStat>>
  hasRecoveryLink?(): boolean
  confirmRecovery?(): Promise<void>
  /** 비밀번호 변경. current 를 주면 지금 비밀번호부터 확인 */
  changePassword(next: string, current?: string): Promise<void>
  /** 관리자: 회원에게 임시 비밀번호 발급 (발급한 비밀번호를 돌려줌) */
  adminResetPassword(memberId: string): Promise<string>
  signOut(): Promise<void>
  updateMyProfile(patch: ProfileUpdate): Promise<void>
  /** 회원 탈퇴: 계정과 개인정보 삭제 */
  deleteMyAccount(): Promise<void>
  // 명부
  listDirectory(): Promise<DirectoryEntry[]>
  getMember(id: string): Promise<DirectoryEntry | null>
  // 게시판
  listPosts(category: PostCategory): Promise<Post[]>
  getPost(id: string): Promise<Post | null>
  createPost(p: PostInput): Promise<string>
  updatePost(id: string, p: Partial<PostInput>): Promise<void>
  deletePost(id: string): Promise<void>
  listComments(postId: string): Promise<PostComment[]>
  addComment(postId: string, body: string): Promise<void>
  deleteComment(id: string): Promise<void>
  /** 축하한 회원 id 목록 */
  listCheers(postId: string): Promise<string[]>
  setCheer(postId: string, on: boolean): Promise<void>
  report(kind: Report['kind'], targetId: string, postId: string, reason: string): Promise<void>
  listReports(): Promise<Report[]>
  deleteReport(id: string): Promise<void>
  listEventPhotos(eventId: string): Promise<EventPhoto[]>
  /** 사진 한 장 올리기 (큰 사진·작은 미리보기) */
  addEventPhoto(eventId: string, full: Blob, thumb: Blob): Promise<void>
  deleteEventPhoto(p: EventPhoto): Promise<void>
  eventPhotoSummary(): Promise<PhotoSummary>
  getMenus(): Promise<Menus>
  saveMenus(m: Menus): Promise<void>
  // 행사
  listEvents(): Promise<EventItem[]>
  createEvent(e: EventInput & { kind: EventKind; parent_id?: string | null }): Promise<void>
  updateEvent(id: string, patch: Partial<EventInput>): Promise<void>
  deleteEvent(id: string): Promise<void>
  listRsvps(eventId: string): Promise<Rsvp[]>
  setRsvp(eventId: string, attending: boolean): Promise<void>
  // 단톡방
  listChatRooms(): Promise<ChatRoom[]>
  saveChatRoom(c: ChatInput, id?: string): Promise<void>
  deleteChatRoom(id: string): Promise<void>
  // 소식지 · 뉴스
  listNewsletters(): Promise<Newsletter[]>
  addNewsletter(n: NewsletterInput): Promise<void>
  /** 관리자·운영자: 수정. file/cover 를 주면 교체, coverUrl 을 주면 그 주소로 교체, 둘 다 없으면 썸네일 유지 */
  updateNewsletter(old: Newsletter, n: NewsletterInput): Promise<void>
  /** 관리자·운영자: 링크의 제목·대표 이미지 가져오기 */
  linkPreview(url: string): Promise<LinkPreview>
  deleteNewsletter(n: Newsletter): Promise<void>
  newsletterUrl(n: Newsletter): Promise<string>
  listNews(category: NewsCategory, limit?: number): Promise<NewsItem[]>
  getNews(id: string): Promise<NewsItem | null>
  /** 관리자: 중앙회 기사 직접 등록·삭제 */
  addOrgNews(n: NewsInput): Promise<void>
  deleteNews(id: string): Promise<void>
  // 동문 비즈니스
  listBusinesses(): Promise<Business[]>
  getBusiness(id: string): Promise<Business | null>
  saveBusiness(b: BusinessInput, id?: string): Promise<string>
  deleteBusiness(id: string): Promise<void>
  uploadBusinessImage(file: Blob): Promise<string>
  listAllBusinesses(): Promise<Business[]>
  decideBusiness(id: string, status: 'approved' | 'rejected', reason?: string): Promise<void>
  // 알림
  listNotifications(): Promise<AppNotification[]>
  unreadCount(): Promise<number>
  markRead(id: string): Promise<void>
  markAllRead(): Promise<void>
  deleteNotification(id: string): Promise<void>
  broadcast(title: string, body: string, link?: string): Promise<number>
  savePushSubscription(sub: PushSubscriptionJSON): Promise<void>
  deletePushSubscription(endpoint: string): Promise<void>
  // 회비
  getSettings(): Promise<Settings>
  updateSettings(s: Settings): Promise<void>
  listMyDues(): Promise<Dues[]>
  listDuesByYear(year: number): Promise<Dues[]>
  setDues(d: Dues): Promise<void>
  listMyDuesMonths(): Promise<DuesMonth[]>
  listDuesMonthsByYear(year: number): Promise<DuesMonth[]>
  setDuesMonth(d: DuesMonth): Promise<void>
  /** 관리자·운영자: 회비 관리용 승인 회원 목록 (이름·기수·참여·금액만) */
  duesRoster(): Promise<DuesMember[]>
  // 관리자
  listAllProfiles(): Promise<Profile[]>
  setMemberStatus(id: string, status: Status): Promise<void>
  setMemberRole(id: string, role: Role): Promise<void>
  updateMember(id: string, patch: ProfileUpdate): Promise<void>
}

/** 카카오로 들어왔지만 기수·연락처를 아직 입력하지 않은 임시 가입 */
export const isUnfinishedSignup = (p: { status: string; cohort: number | null; phone: string }) => p.status === 'pending' && (!p.cohort || !p.phone)
/** 관리자가 심사할 가입 신청 (정보 입력을 마친 대기자) */
export const isPendingSignup = (p: { status: string; cohort: number | null; phone: string }) => p.status === 'pending' && !!p.cohort && !!p.phone

export type DuesPeriod = 'month' | 'year'
export const DUES_PERIOD_LABEL: Record<DuesPeriod, string> = { month: '월 납부', year: '연 납부' }
/** 1년 기준 약정 금액 (월 납부는 ×12) */
export const yearlyDues = (p: { dues_amount: number; dues_period?: DuesPeriod }) => (p.dues_amount || 0) * (p.dues_period === 'month' ? 12 : 1)
