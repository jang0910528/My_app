import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Api, ChatRequest, ChatRoom, Dues, Newsletter, Profile, Settings } from './types'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function check<R extends { data: any; error: { message: string } | null }>(res: R): R['data'] {
  if (res.error) throw new Error(translateError(res.error.message))
  return res.data
}

function translateError(msg: string): string {
  if (/Invalid login credentials/i.test(msg)) return '이메일 또는 비밀번호가 올바르지 않습니다.'
  if (/already registered/i.test(msg)) return '이미 가입된 이메일입니다.'
  if (/Email not confirmed/i.test(msg)) return '이메일 인증을 먼저 완료해 주세요. 받은편지함을 확인하세요.'
  if (/Password should be at least/i.test(msg)) return '비밀번호는 6자 이상이어야 합니다.'
  if (/row-level security/i.test(msg)) return '권한이 없습니다.'
  return msg
}

export function createSupabaseApi(url: string, key: string): Api {
  const sb: SupabaseClient = createClient(url, key)
  const newsUrl = `${url}/functions/v1/navy-news`

  async function uid(): Promise<string> {
    const { data } = await sb.auth.getUser()
    if (!data.user) throw new Error('로그인이 필요합니다.')
    return data.user.id
  }

  async function myName(): Promise<string> {
    const id = await uid()
    const res = await sb.from('profiles').select('name').eq('id', id).single()
    return check(res)?.name ?? ''
  }

  return {
    mode: 'supabase',

    async getMyProfile() {
      const { data } = await sb.auth.getUser()
      if (!data.user) return null
      const res = await sb.from('profiles').select('*').eq('id', data.user.id).maybeSingle()
      return check(res) as Profile | null
    },
    onAuthChange(cb) {
      const { data } = sb.auth.onAuthStateChange(() => cb())
      return () => data.subscription.unsubscribe()
    },
    async signIn(email, password) {
      check(await sb.auth.signInWithPassword({ email, password }))
    },
    async signUp({ email, password, name, cohort, phone }) {
      check(
        await sb.auth.signUp({
          email,
          password,
          options: {
            data: { name, cohort: cohort ?? '', phone },
            emailRedirectTo: window.location.origin + window.location.pathname,
          },
        }),
      )
    },
    async signInWithKakao() {
      check(
        await sb.auth.signInWithOAuth({
          provider: 'kakao',
          options: { redirectTo: window.location.origin + window.location.pathname },
        }),
      )
    },
    async resetPassword(email) {
      check(
        await sb.auth.resetPasswordForEmail(email, {
          redirectTo: window.location.origin + window.location.pathname + '#/me',
        }),
      )
    },
    async signOut() {
      await sb.auth.signOut()
    },
    async updateMyProfile(patch) {
      check(await sb.from('profiles').update(patch).eq('id', await uid()))
    },

    async listDirectory() {
      const res = await sb.from('directory').select('*').order('cohort').order('name')
      return check(res) ?? []
    },
    async getMember(id) {
      return check(await sb.from('directory').select('*').eq('id', id).maybeSingle())
    },

    async listPosts(category) {
      const res = await sb
        .from('posts')
        .select('*')
        .eq('category', category)
        .order('pinned', { ascending: false })
        .order('created_at', { ascending: false })
      return check(res) ?? []
    },
    async getPost(id) {
      return check(await sb.from('posts').select('*').eq('id', id).maybeSingle())
    },
    async createPost(p) {
      check(await sb.from('posts').insert({ ...p, author_id: await uid(), author_name: await myName() }))
    },
    async deletePost(id) {
      check(await sb.from('posts').delete().eq('id', id))
    },

    async listEvents() {
      return check(await sb.from('events').select('*').order('starts_at')) ?? []
    },
    async createEvent(e) {
      check(await sb.from('events').insert({ ...e, created_by: await uid(), creator_name: await myName() }))
    },
    async deleteEvent(id) {
      check(await sb.from('events').delete().eq('id', id))
    },
    async listRsvps(eventId) {
      return check(await sb.from('event_rsvps').select('*').eq('event_id', eventId)) ?? []
    },
    async setRsvp(eventId, attending) {
      check(
        await sb.from('event_rsvps').upsert({
          event_id: eventId,
          member_id: await uid(),
          member_name: await myName(),
          attending,
          updated_at: new Date().toISOString(),
        }),
      )
    },

    async listChatRooms() {
      return (check(await sb.from('chat_rooms').select('*').order('cohort')) ?? []) as ChatRoom[]
    },
    async requestChat(cohort) {
      const me = await uid()
      const prof = check(await sb.from('profiles').select('name,cohort').eq('id', me).single())
      // 거절된 신청이 있으면 지우고 다시 신청
      await sb.from('chat_requests').delete().eq('cohort', cohort).eq('member_id', me)
      check(await sb.from('chat_requests').insert({ cohort, member_id: me, member_name: prof?.name ?? '', member_cohort: prof?.cohort ?? null }))
    },
    async cancelChatRequest(cohort) {
      check(await sb.from('chat_requests').delete().eq('cohort', cohort).eq('member_id', await uid()))
    },
    async listChatRequests(cohort) {
      const res = await sb.from('chat_requests').select('*').eq('cohort', cohort).order('created_at', { ascending: false })
      return (check(res) ?? []) as ChatRequest[]
    },
    async decideChatRequest(cohort, memberId, status) {
      check(await sb.from('chat_requests').update({ status }).eq('cohort', cohort).eq('member_id', memberId))
    },
    async upsertCohortChat(c) {
      check(await sb.from('cohort_chats').upsert({ ...c, updated_at: new Date().toISOString() }))
    },
    async deleteCohortChat(cohort) {
      check(await sb.from('cohort_chats').delete().eq('cohort', cohort))
    },

    async listNewsletters() {
      const res = await sb.from('newsletters').select('*').order('issue', { ascending: false }).order('created_at', { ascending: false })
      return (check(res) ?? []) as Newsletter[]
    },
    async uploadNewsletter(file, title, issue) {
      const ext = (file.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '')
      const path = `${issue || 'etc'}/${crypto.randomUUID()}.${ext}`
      check(await sb.storage.from('newsletters').upload(path, file, { contentType: file.type || undefined }))
      check(await sb.from('newsletters').insert({ title, issue, file_path: path, file_name: file.name, mime: file.type, size: file.size }))
    },
    async deleteNewsletter(n) {
      await sb.storage.from('newsletters').remove([n.file_path])
      check(await sb.from('newsletters').delete().eq('id', n.id))
    },
    async newsletterUrl(n) {
      const res = check(await sb.storage.from('newsletters').createSignedUrl(n.file_path, 3600))
      return res?.signedUrl as string
    },
    async listNews() {
      const r = await fetch(newsUrl)
      if (!r.ok) throw new Error('뉴스를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.')
      return (await r.json()).items ?? []
    },

    async getSettings() {
      const rows = check(await sb.from('settings').select('*')) ?? []
      const map = Object.fromEntries(rows.map((r: { key: string; value: string }) => [r.key, r.value]))
      return { annual_dues: Number(map.annual_dues ?? 0), dues_account: map.dues_account ?? '' } as Settings
    },
    async updateSettings(s) {
      check(
        await sb.from('settings').upsert([
          { key: 'annual_dues', value: String(s.annual_dues) },
          { key: 'dues_account', value: s.dues_account },
        ]),
      )
    },
    async listMyDues() {
      const res = await sb.from('dues').select('*').eq('member_id', await uid()).order('year', { ascending: false })
      return (check(res) ?? []) as Dues[]
    },
    async listDuesByYear(year) {
      return (check(await sb.from('dues').select('*').eq('year', year)) ?? []) as Dues[]
    },
    async setDues(d) {
      check(await sb.from('dues').upsert(d))
    },

    async listAllProfiles() {
      const res = await sb.from('profiles').select('*').order('created_at', { ascending: false })
      return (check(res) ?? []) as Profile[]
    },
    async setMemberStatus(id, status) {
      check(await sb.from('profiles').update({ status }).eq('id', id))
    },
    async setMemberRole(id, role) {
      check(await sb.from('profiles').update({ role }).eq('id', id))
    },
    async updateMember(id, patch) {
      check(await sb.from('profiles').update(patch).eq('id', id))
    },
  }
}
