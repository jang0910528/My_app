export type Status = 'pending' | 'approved' | 'rejected'
export type Role = 'member' | 'admin'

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
  status: Status
  role: Role
  created_at: string
}

/** 명부에 보이는 동문 정보 (비공개 항목은 빈 문자열) */
export type DirectoryEntry = Pick<
  Profile,
  'id' | 'name' | 'cohort' | 'branch' | 'region' | 'job_title' | 'bio' | 'role' | 'company' | 'phone' | 'email' | 'avatar'
>

export type PostCategory = 'notice' | 'family'

export interface Post {
  id: string
  category: PostCategory
  title: string
  body: string
  pinned: boolean
  author_id: string | null
  author_name: string
  created_at: string
}

export type EventKind = 'official' | 'branch' | 'group'

export interface EventItem {
  id: string
  kind: EventKind
  title: string
  description: string
  location: string
  starts_at: string
  created_by: string | null
  creator_name: string
}

export interface Rsvp {
  event_id: string
  member_id: string
  member_name: string
  attending: boolean
}

export interface CohortChat {
  cohort: number
  url: string
  owner_id: string | null
}

export type ChatStatus = '' | 'pending' | 'approved' | 'rejected'

/** 단톡방 목록 (링크는 입장 승인된 경우에만 채워짐) */
export interface ChatRoom {
  cohort: number
  owner_id: string | null
  owner_name: string
  url: string
  my_status: ChatStatus
  pending_count: number
}

export interface ChatRequest {
  cohort: number
  member_id: string
  member_name: string
  member_cohort: number | null
  status: Exclude<ChatStatus, ''>
  created_at: string
}

export interface Newsletter {
  id: string
  title: string
  issue: string
  file_path: string
  file_name: string
  mime: string
  size: number
  created_at: string
}

export interface NewsItem {
  title: string
  link: string
  source: string
  published: string
  summary: string
}

export interface Dues {
  member_id: string
  year: number
  amount: number
  paid_at: string | null
  note: string
}

export interface Settings {
  annual_dues: number
  dues_account: string
}

export interface SignUpInput {
  email: string
  password: string
  name: string
  cohort: number | null
  phone: string
}

export type ProfileUpdate = Partial<
  Omit<Profile, 'id' | 'created_at' | 'status' | 'role'>
>

/** 앱이 사용하는 모든 데이터 기능. Supabase 와 체험 모드가 같은 모양을 구현합니다. */
export interface Api {
  mode: 'supabase' | 'demo'
  // 인증
  getMyProfile(): Promise<Profile | null>
  onAuthChange(cb: () => void): () => void
  signIn(email: string, password: string): Promise<void>
  signUp(input: SignUpInput): Promise<void>
  signInWithKakao(): Promise<void>
  resetPassword(email: string): Promise<void>
  signOut(): Promise<void>
  updateMyProfile(patch: ProfileUpdate): Promise<void>
  // 명부
  listDirectory(): Promise<DirectoryEntry[]>
  getMember(id: string): Promise<DirectoryEntry | null>
  // 게시판
  listPosts(category: PostCategory): Promise<Post[]>
  getPost(id: string): Promise<Post | null>
  createPost(p: Pick<Post, 'category' | 'title' | 'body' | 'pinned'>): Promise<void>
  deletePost(id: string): Promise<void>
  // 행사
  listEvents(): Promise<EventItem[]>
  createEvent(e: Pick<EventItem, 'kind' | 'title' | 'description' | 'location' | 'starts_at'>): Promise<void>
  deleteEvent(id: string): Promise<void>
  listRsvps(eventId: string): Promise<Rsvp[]>
  setRsvp(eventId: string, attending: boolean): Promise<void>
  // 단톡방
  listChatRooms(): Promise<ChatRoom[]>
  requestChat(cohort: number): Promise<void>
  cancelChatRequest(cohort: number): Promise<void>
  listChatRequests(cohort: number): Promise<ChatRequest[]>
  decideChatRequest(cohort: number, memberId: string, status: 'approved' | 'rejected'): Promise<void>
  upsertCohortChat(c: CohortChat): Promise<void>
  deleteCohortChat(cohort: number): Promise<void>
  // 소식지 · 뉴스
  listNewsletters(): Promise<Newsletter[]>
  uploadNewsletter(file: File, title: string, issue: string): Promise<void>
  deleteNewsletter(n: Newsletter): Promise<void>
  newsletterUrl(n: Newsletter): Promise<string>
  listNews(): Promise<NewsItem[]>
  // 회비
  getSettings(): Promise<Settings>
  updateSettings(s: Settings): Promise<void>
  listMyDues(): Promise<Dues[]>
  listDuesByYear(year: number): Promise<Dues[]>
  setDues(d: Dues): Promise<void>
  // 관리자
  listAllProfiles(): Promise<Profile[]>
  setMemberStatus(id: string, status: Status): Promise<void>
  setMemberRole(id: string, role: Role): Promise<void>
  updateMember(id: string, patch: ProfileUpdate): Promise<void>
}
