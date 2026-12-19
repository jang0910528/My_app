import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Api, AppNotification, Business, ChatRoom, Dues, DuesMember, DuesMonth, EventPhoto, LinkPreview, Menus, Newsletter, NewsItem, PostComment, Profile, Report, Settings } from './types'
import { sortChats } from './types'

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
  if (/should be different from the old password/i.test(msg)) return '지금 쓰는 비밀번호와 다른 비밀번호를 넣어 주세요.'
  if (/rate limit/i.test(msg)) return '요청이 너무 많아요. 잠시 후 다시 해 주세요.'
  if (/row-level security/i.test(msg)) return '권한이 없습니다.'
  return msg
}

/** 응답 없는 요청을 일정 시간 뒤 끊음.
 *  (아이폰 홈 화면 앱을 뒤로 보냈다 열면 진행 중이던 요청이 영영 안 끝나는 경우가 있고,
 *   로그인 갱신 요청이 그렇게 멈추면 뒤의 모든 요청이 줄 서서 기다려 화면이 안 열림) */
function fetchWithTimeout(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const u = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
  const ms = /\/(storage|functions)\/v1\//.test(u) ? 60_000 : /\/auth\/v1\/token/.test(u) ? 8_000 : 15_000 // 로그인 갱신은 짧게, 사진 올리기 등은 넉넉히
  const ctrl = new AbortController()
  const outer = init?.signal
  if (outer) {
    if (outer.aborted) ctrl.abort()
    else outer.addEventListener('abort', () => ctrl.abort(), { once: true })
  }
  let timedOut = false
  const timer = setTimeout(() => {
    timedOut = true
    ctrl.abort()
  }, ms)
  return fetch(input, { ...init, signal: ctrl.signal })
    // 응답 내용까지 다 받을 때까지 시간 제한 적용 (내용 받는 중에 멈추는 경우도 끊음)
    .then(async (res) => {
      const body = res.status === 204 || res.status === 304 ? null : await res.arrayBuffer()
      return new Response(body, { status: res.status, statusText: res.statusText, headers: res.headers })
    })
    .catch((e) => {
      // 시간 초과는 '인터넷 연결 문제'로 알려 줌 (로그아웃시키지 않고 다시 시도하게)
      if (timedOut) throw new TypeError('Failed to fetch (응답이 없어 다시 시도해 주세요)')
      throw e
    })
    .finally(() => clearTimeout(timer))
}

export function createSupabaseApi(url: string, key: string): Api {
  // pkce: 카카오 로그인 후 돌아올 때 ?code= 로 받음 (주소의 # 은 화면 이동에 쓰므로)
  const sb: SupabaseClient = createClient(url, key, { auth: { flowType: 'pkce' }, global: { fetch: fetchWithTimeout } })
  const REDIRECT = window.location.origin + window.location.pathname

  // 카카오 로그인·연결에서 돌아온 경우: 오류 안내, 끝나면 주소의 code 정리
  {
    const q = new URLSearchParams(window.location.search)
    const err = q.get('error_description') || q.get('error')
    if (err) {
      const msg = /already linked|identity_already_exists/i.test(err)
        ? '이 카카오 계정은 이미 다른 동문수첩 계정에 연결돼 있어요. 그 계정으로 카카오 로그인해 주세요.'
        : /access_denied|cancel/i.test(err)
          ? '카카오 로그인을 취소했어요.'
          : '카카오 로그인 중 문제가 생겼어요. 잠시 후 다시 해 주세요.'
      sessionStorage.setItem('ocs-auth-error', msg)
      sessionStorage.removeItem('ocs-linking')
    }
    if (err || q.get('code')) {
      sb.auth.getSession().finally(() => {
        const keep = new URLSearchParams(window.location.search)
        for (const k of ['code', 'error', 'error_code', 'error_description', 'state']) keep.delete(k)
        const qs = keep.toString()
        history.replaceState(null, '', window.location.pathname + (qs ? `?${qs}` : '') + window.location.hash)
      })
    }
  }

  // 비밀번호 재설정 메일의 링크로 들어온 경우 표시 (새 비밀번호 화면을 띄우기 위해)
  const RECOVERY_KEY = 'ocs-pw-recovery'
  if (/type=recovery/.test(window.location.hash)) sessionStorage.setItem(RECOVERY_KEY, '1')
  if (/error_code=otp_expired|error=access_denied/.test(window.location.hash)) {
    sessionStorage.setItem('ocs-auth-error', '링크가 만료되었거나 이미 사용되었어요. 비밀번호 찾기를 다시 해 주세요.')
    history.replaceState(null, '', window.location.pathname + window.location.search)
  }
  sb.auth.onAuthStateChange((event) => {
    if (event === 'PASSWORD_RECOVERY') sessionStorage.setItem(RECOVERY_KEY, '1')
  })

  // 메일 링크(?pw=토큰)로 들어온 경우: 토큰만 보관하고, 사람이 버튼을 눌렀을 때 확인해 로그인
  // (메일 앱이 링크를 미리 열어 보는 것만으로는 토큰이 소모되지 않게)
  const PW_TOKEN_KEY = 'ocs-pw-token'
  const pw = new URLSearchParams(window.location.search).get('pw')
  if (pw) {
    sessionStorage.setItem(PW_TOKEN_KEY, pw)
    history.replaceState(null, '', window.location.pathname + window.location.hash)
  }

  // 로그인 정보는 휴대폰에 저장된 세션에서 바로 읽음 (매번 서버에 묻지 않아 빠름.
  //  실제 권한은 서버의 RLS 가 토큰으로 다시 확인)
  async function sessionUser() {
    const { data, error } = await sb.auth.getSession()
    // 인터넷 문제로 로그인 갱신을 못 한 경우: 로그아웃으로 처리하지 않고 오류로 알림
    if (!data.session && error && /fetch|network|abort|timeout/i.test(`${error.name} ${error.message}`)) throw new Error('Failed to fetch')
    return data.session?.user ?? null
  }

  // 방금 비밀번호를 바꿨으면 저장된 세션 정보가 늦게 바뀌어도 '바꿔야 함' 안내를 바로 끔
  let pwChangedNow = false

  /** 내 프로필 사진 폴더에서 keep 말고 나머지 파일을 지움 */
  async function removeAvatarFiles(id: string, keep: string) {
    const { data } = await sb.storage.from('avatars').list(id, { limit: 100 })
    const paths = (data ?? []).map((f) => `${id}/${f.name}`).filter((x) => x !== keep)
    if (paths.length) await sb.storage.from('avatars').remove(paths)
  }

  async function uid(): Promise<string> {
    const user = await sessionUser()
    if (!user) throw new Error('로그인이 필요합니다.')
    return user.id
  }

  async function myName(): Promise<string> {
    const id = await uid()
    const res = await sb.from('profiles').select('name').eq('id', id).single()
    return check(res)?.name ?? ''
  }

  return {
    mode: 'supabase',

    async getMyProfile() {
      const user = await sessionUser()
      if (!user) return null
      const res = await sb.from('profiles').select('*').eq('id', user.id).maybeSingle()
      return check(res) as Profile | null
    },
    onAuthChange(cb) {
      // 콜백 안에서 auth 호출을 기다리면 서로 막힐 수 있어 다음 틱으로 미룸
      const { data } = sb.auth.onAuthStateChange(() => { setTimeout(cb, 0) })
      return () => data.subscription.unsubscribe()
    },
    async signIn(email, password) {
      check(await sb.auth.signInWithPassword({ email, password }))
    },
    async signUp({ email, password, name, cohort, phone, privacy_optional }) {
      check(
        await sb.auth.signUp({
          email,
          password,
          options: {
            data: { name, cohort: cohort ?? '', phone, privacy_agreed: 'true', privacy_optional: privacy_optional ? 'true' : 'false' },
            emailRedirectTo: window.location.origin + window.location.pathname,
          },
        }),
      )
    },
    async signInWithKakao() {
      check(await sb.auth.signInWithOAuth({ provider: 'kakao', options: { redirectTo: REDIRECT } }))
    },
    async kakaoAvatar() {
      const user = await sessionUser()
      if (!user?.identities?.some((i) => i.provider === 'kakao')) return undefined
      const r = await sb.functions.invoke('kakao-avatar', { body: {} })
      return r.data instanceof Blob && r.data.size > 0 ? r.data : null
    },
    async loginMethods() {
      const { data } = await sb.auth.getUserIdentities()
      const ps = (data?.identities ?? []).map((i) => i.provider)
      return { kakao: ps.includes('kakao'), email: ps.includes('email') }
    },
    async linkKakao() {
      sessionStorage.setItem('ocs-linking', '1')
      const r = await sb.auth.linkIdentity({ provider: 'kakao', options: { redirectTo: REDIRECT } })
      if (r.error) {
        sessionStorage.removeItem('ocs-linking')
        throw new Error(/manual linking/i.test(r.error.message) ? '아직 카카오 연결 기능이 켜지지 않았어요. 관리자에게 알려 주세요.' : translateError(r.error.message))
      }
    },
    async unlinkKakao() {
      const { data } = await sb.auth.getUserIdentities()
      const ids = data?.identities ?? []
      const k = ids.find((i) => i.provider === 'kakao')
      if (!k) return
      if (ids.length < 2) throw new Error('카카오로만 가입한 계정은 연결을 끊을 수 없어요.')
      check(await sb.auth.unlinkIdentity(k))
    },
    async discardKakaoTemp() {
      const r = await sb.functions.invoke('discard-kakao-temp', { body: {} })
      if (r.error) {
        let msg = '잠시 후 다시 해 주세요.'
        try {
          msg = (await (r.error as { context?: Response }).context?.json())?.error ?? msg
        } catch {
          /* 기본 안내 */
        }
        throw new Error(msg)
      }
      await sb.auth.signOut({ scope: 'local' })
    },
    async existingAccountHint(phone) {
      return (check(await sb.rpc('existing_account_hint', { p_phone: phone })) as string | null) ?? null
    },
    async resetPassword(email) {
      check(
        await sb.auth.resetPasswordForEmail(email, {
          redirectTo: window.location.origin + window.location.pathname,
        }),
      )
    },
    hasRecoveryLink() {
      return !!sessionStorage.getItem(PW_TOKEN_KEY)
    },
    async confirmRecovery() {
      const token = sessionStorage.getItem(PW_TOKEN_KEY)
      sessionStorage.removeItem(PW_TOKEN_KEY)
      if (!token) throw new Error('링크 정보가 없어요. 비밀번호 찾기를 다시 해 주세요.')
      await sb.auth.signOut({ scope: 'local' }).catch(() => {})
      const { error } = await sb.auth.verifyOtp({ token_hash: token, type: 'recovery' })
      if (error) throw new Error('링크가 만료되었거나 이미 사용되었어요. 비밀번호 찾기를 다시 해 주세요.')
      sessionStorage.setItem(RECOVERY_KEY, '1')
    },
    async recordView(kind, id) {
      await sb.rpc('record_view', { p_kind: kind, p_target: id })
    },
    async viewStats(kind) {
      const rows = (check(await sb.rpc('view_stats', { p_kind: kind })) ?? []) as { target_id: string; viewers: number; views: number }[]
      return Object.fromEntries(rows.map((r) => [r.target_id, { viewers: r.viewers, views: r.views }]))
    },
    async touchLastSeen() {
      await sb.rpc('touch_last_seen')
    },
    async mustSetPassword() {
      if (sessionStorage.getItem(RECOVERY_KEY)) return true
      if (pwChangedNow) return false
      const user = await sessionUser()
      return user?.user_metadata?.must_change_password === true
    },
    async changePassword(next, current) {
      if (current !== undefined) {
        const { data } = await sb.auth.getUser()
        const email = data.user?.email
        if (!email) throw new Error('로그인이 필요합니다.')
        const r = await sb.auth.signInWithPassword({ email, password: current })
        if (r.error) throw new Error('지금 비밀번호가 맞지 않아요.')
      }
      check(await sb.auth.updateUser({ password: next, data: { must_change_password: false } }))
      pwChangedNow = true
      sessionStorage.removeItem(RECOVERY_KEY)
    },
    async adminResetPassword(memberId) {
      const { data, error } = await sb.functions.invoke('admin-reset-password', { body: { member_id: memberId } })
      if (error) {
        let msg = '임시 비밀번호를 만들지 못했어요.'
        try { msg = (await (error as { context?: Response }).context?.json())?.error ?? msg } catch { /* 기본 문구 */ }
        throw new Error(msg)
      }
      return (data as { password: string }).password
    },
    async signOut() {
      sessionStorage.removeItem(RECOVERY_KEY)
      await sb.auth.signOut()
    },
    async updateMyProfile(patch) {
      const me = await uid()
      // 프로필 사진은 사진 저장소에 올리고 주소만 저장 (회원 목록이 가벼워짐)
      let keep = ''
      if (typeof patch.avatar === 'string' && patch.avatar.startsWith('data:')) {
        const blob = await (await fetch(patch.avatar)).blob()
        keep = `${me}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`
        check(await sb.storage.from('avatars').upload(keep, blob, { contentType: 'image/jpeg', cacheControl: '31536000' }))
        patch = { ...patch, avatar: sb.storage.from('avatars').getPublicUrl(keep).data.publicUrl }
      }
      check(await sb.from('profiles').update(patch).eq('id', me))
      // 사진을 바꾸거나 지웠으면 예전 사진 파일은 삭제
      if (typeof patch.avatar === 'string') await removeAvatarFiles(me, keep).catch(() => {})
    },
    async deleteMyAccount() {
      await removeAvatarFiles(await uid(), '').catch(() => {})
      check(await sb.rpc('delete_my_account'))
      await sb.auth.signOut()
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
      const row = check(await sb.from('posts').insert({ ...p, author_id: await uid(), author_name: await myName() }).select('id').single())
      return (row as { id: string }).id
    },
    async updatePost(id, p) {
      const rows = check(await sb.from('posts').update(p).eq('id', id).select('id'))
      if (!rows?.length) throw new Error('권한이 없어 저장하지 못했어요.')
    },
    async listComments(postId) {
      return (check(await sb.from('post_comments').select('*').eq('post_id', postId).order('created_at')) ?? []) as PostComment[]
    },
    async addComment(postId, body) {
      check(await sb.from('post_comments').insert({ post_id: postId, body, author_id: await uid() }))
    },
    async deleteComment(id) {
      check(await sb.from('post_comments').delete().eq('id', id))
    },
    async listCheers(postId) {
      const rows = (check(await sb.from('post_cheers').select('user_id').eq('post_id', postId)) ?? []) as { user_id: string }[]
      return rows.map((r) => r.user_id)
    },
    async setCheer(postId, on) {
      const me = await uid()
      if (on) {
        const r = await sb.from('post_cheers').insert({ post_id: postId, user_id: me })
        if (r.error && r.error.code !== '23505') throw new Error(r.error.message)
      } else check(await sb.from('post_cheers').delete().eq('post_id', postId).eq('user_id', me))
    },
    async report(kind, targetId, postId, reason) {
      const r = await sb.from('reports').insert({ kind, target_id: targetId, post_id: postId, reason, reporter_id: await uid() })
      if (r.error?.code === '23505') throw new Error('이미 신고하셨어요. 관리자가 확인하고 있어요.')
      if (r.error) throw new Error(r.error.message)
    },
    async listReports() {
      return (check(await sb.from('reports').select('*').order('created_at', { ascending: false })) ?? []) as Report[]
    },
    async deleteReport(id) {
      check(await sb.from('reports').delete().eq('id', id))
    },
    async listEventPhotos(eventId) {
      return (check(await sb.from('event_photos').select('*').eq('event_id', eventId).order('created_at', { ascending: false })) ?? []) as EventPhoto[]
    },
    async addEventPhoto(eventId, full, thumb) {
      const me = await uid()
      const base = `${me}/${eventId}/${crypto.randomUUID()}`
      const up = async (path: string, blob: Blob) => {
        check(await sb.storage.from('gallery').upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000' }))
        return sb.storage.from('gallery').getPublicUrl(path).data.publicUrl
      }
      const url = await up(`${base}.jpg`, full)
      const thumb_url = await up(`${base}_t.jpg`, thumb)
      const r = await sb.from('event_photos').insert({ event_id: eventId, url, thumb_url, path: `${base}.jpg`, thumb_path: `${base}_t.jpg`, uploader_id: me })
      if (r.error) {
        await sb.storage.from('gallery').remove([`${base}.jpg`, `${base}_t.jpg`])
        throw new Error(translateError(r.error.message))
      }
    },
    async deleteEventPhoto(p) {
      const rows = check(await sb.from('event_photos').delete().eq('id', p.id).select('id'))
      if (!rows?.length) throw new Error('이 사진을 지울 권한이 없어요.')
      const paths = [p.path, p.thumb_path].filter(Boolean) as string[]
      if (paths.length) await sb.storage.from('gallery').remove(paths) // 다른 사람 폴더면 조용히 실패 (관리자는 지워짐)
    },
    async eventPhotoSummary() {
      const rows = (check(await sb.rpc('event_photo_summary')) ?? []) as { event_id: string; n: number; thumbs: string[] }[]
      return Object.fromEntries(rows.map((r) => [r.event_id, { n: r.n, thumbs: r.thumbs ?? [] }]))
    },
    async getMenus() {
      const row = check(await sb.from('settings').select('value').eq('key', 'menus').maybeSingle()) as { value: string } | null
      try {
        return JSON.parse(row?.value || '{}') as Menus
      } catch {
        return {}
      }
    },
    async saveMenus(m) {
      check(await sb.from('settings').upsert({ key: 'menus', value: JSON.stringify(m) }))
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
    async updateEvent(id, patch) {
      const rows = check(await sb.from('events').update(patch).eq('id', id).select('id'))
      if (!rows?.length) throw new Error('만든 사람 또는 관리자만 수정할 수 있습니다.')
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
      return sortChats((check(await sb.from('chat_room_list').select('*')) ?? []) as ChatRoom[])
    },
    async saveChatRoom(c, id) {
      const row = { ...c, cohort: c.kind === 'cohort' ? c.cohort : null, updated_at: new Date().toISOString() }
      const res = id ? await sb.from('chat_links').update(row).eq('id', id) : await sb.from('chat_links').insert(row)
      if (res.error?.code === '23505') throw new Error(`${c.cohort}기 단톡방은 이미 등록되어 있어요. 목록에서 수정해 주세요.`)
      check(res)
    },
    async deleteChatRoom(id) {
      check(await sb.from('chat_links').delete().eq('id', id))
    },

    async listNewsletters() {
      const res = await sb.from('newsletters').select('*').order('issue', { ascending: false }).order('created_at', { ascending: false })
      const list = (check(res) ?? []) as Newsletter[]
      const stored = list.filter((n) => n.thumb && !/^https?:/.test(n.thumb)).map((n) => n.thumb)
      const signed = new Map<string, string>()
      if (stored.length) {
        const r = await sb.storage.from('newsletters').createSignedUrls(stored, 3600)
        for (const x of r.data ?? []) if (x.path && x.signedUrl) signed.set(x.path, x.signedUrl)
      }
      return list.map((n) => ({ ...n, thumb_url: !n.thumb ? '' : /^https?:/.test(n.thumb) ? n.thumb : signed.get(n.thumb) ?? '' }))
    },
    async addNewsletter({ title, issue, file, link, cover, coverUrl }) {
      let path = ''
      if (file) {
        const ext = (file.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '')
        path = `${issue || 'etc'}/${crypto.randomUUID()}.${ext}`
        check(await sb.storage.from('newsletters').upload(path, file, { contentType: file.type || undefined }))
      }
      let thumb = ''
      if (cover) {
        const tp = `thumbs/${crypto.randomUUID()}.jpg`
        const r = await sb.storage.from('newsletters').upload(tp, cover, { contentType: cover.type || 'image/jpeg' })
        if (!r.error) thumb = tp
      }
      if (!thumb && coverUrl) thumb = coverUrl
      check(await sb.from('newsletters').insert({
        title, issue, file_path: path, file_name: file?.name ?? '', mime: file?.type ?? 'link', size: file?.size ?? 0, link_url: link ?? '', thumb,
      }))
    },
    async updateNewsletter(old, { title, issue, file, link, cover, coverUrl }) {
      let path = link ? '' : old.file_path
      if (file) {
        const ext = (file.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '')
        path = `${issue || 'etc'}/${crypto.randomUUID()}.${ext}`
        check(await sb.storage.from('newsletters').upload(path, file, { contentType: file.type || undefined }))
      }
      let thumb = old.thumb
      if (cover) {
        const tp = `thumbs/${crypto.randomUUID()}.jpg`
        const r = await sb.storage.from('newsletters').upload(tp, cover, { contentType: cover.type || 'image/jpeg' })
        if (!r.error) thumb = tp
      } else if (coverUrl !== undefined) thumb = coverUrl
      const fileFields = file
        ? { file_name: file.name, mime: file.type, size: file.size }
        : link
          ? { file_name: '', mime: 'link', size: 0 }
          : {}
      check(await sb.from('newsletters').update({ title, issue, file_path: path, link_url: link ?? '', thumb, ...fileFields }).eq('id', old.id))
      const stale = [
        old.file_path && old.file_path !== path ? old.file_path : '',
        old.thumb && old.thumb !== thumb && !/^https?:/.test(old.thumb) ? old.thumb : '',
      ].filter(Boolean)
      if (stale.length) await sb.storage.from('newsletters').remove(stale)
    },
    async linkPreview(url) {
      const { data, error } = await sb.functions.invoke('link-preview', { body: { url } })
      if (error) {
        let msg = '링크 정보를 가져오지 못했어요.'
        try { msg = (await (error as { context?: Response }).context?.json())?.error ?? msg } catch { /* 기본 문구 */ }
        throw new Error(msg)
      }
      return data as LinkPreview
    },
    async deleteNewsletter(n) {
      const files = [n.file_path, n.thumb && !/^https?:/.test(n.thumb) ? n.thumb : ''].filter(Boolean)
      if (files.length) await sb.storage.from('newsletters').remove(files)
      check(await sb.from('newsletters').delete().eq('id', n.id))
    },
    async newsletterUrl(n) {
      if (n.link_url) return n.link_url
      const res = check(await sb.storage.from('newsletters').createSignedUrl(n.file_path, 3600))
      return res?.signedUrl as string
    },
    async listNews(category, limit = 60) {
      const res = await sb.from('news_articles').select('id,category,title,link,source,published,summary,image')
        .eq('category', category).order('published', { ascending: false }).limit(limit)
      return (check(res) ?? []) as NewsItem[]
    },
    async getNews(id) {
      return check(await sb.from('news_articles').select('*').eq('id', id).maybeSingle()) as NewsItem | null
    },
    async addOrgNews(n) {
      const res = await sb.from('news_articles').insert({ ...n, category: 'org', title_key: n.title.replace(/[^0-9a-zA-Z가-힣]/g, '').toLowerCase() })
      if (res.error?.code === '23505') throw new Error('이미 등록된 기사 링크입니다.')
      check(res)
    },
    async deleteNews(id) {
      check(await sb.from('news_articles').delete().eq('id', id))
    },

    async listBusinesses() {
      const res = await sb.from('businesses').select('*').order('updated_at', { ascending: false })
      return (check(res) ?? []) as Business[]
    },
    async getBusiness(id) {
      return check(await sb.from('businesses').select('*').eq('id', id).maybeSingle()) as Business | null
    },
    async saveBusiness(b, id) {
      if (id) {
        check(await sb.from('businesses').update(b).eq('id', id))
        return id
      }
      const me = await uid()
      const prof = check(await sb.from('profiles').select('name,cohort').eq('id', me).single())
      const row = check(
        await sb.from('businesses').insert({ ...b, owner_id: me, owner_name: prof?.name ?? '', owner_cohort: prof?.cohort ?? null }).select('id').single(),
      )
      return row?.id as string
    },
    async deleteBusiness(id) {
      check(await sb.from('businesses').delete().eq('id', id))
    },
    async uploadBusinessImage(file) {
      const path = `${await uid()}/${crypto.randomUUID()}.jpg`
      check(await sb.storage.from('business').upload(path, file, { contentType: file.type || 'image/jpeg', cacheControl: '31536000' }))
      return sb.storage.from('business').getPublicUrl(path).data.publicUrl
    },
    async listAllBusinesses() {
      const res = await sb.from('businesses').select('*').order('created_at', { ascending: false })
      return (check(res) ?? []) as Business[]
    },
    async decideBusiness(id, status, reason = '') {
      check(await sb.from('businesses').update({ status, reject_reason: status === 'rejected' ? reason : '' }).eq('id', id))
    },

    async listNotifications() {
      const res = await sb.from('notifications').select('*').eq('user_id', await uid()).order('created_at', { ascending: false }).limit(100)
      return (check(res) ?? []) as AppNotification[]
    },
    async unreadCount() {
      const { data } = await sb.auth.getSession()
      if (!data.session) return 0
      const res = await sb.from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', data.session.user.id).is('read_at', null)
      return res.count ?? 0
    },
    async markRead(id) {
      check(await sb.from('notifications').update({ read_at: new Date().toISOString() }).eq('id', id).is('read_at', null))
    },
    async markAllRead() {
      check(await sb.from('notifications').update({ read_at: new Date().toISOString() }).eq('user_id', await uid()).is('read_at', null))
    },
    async deleteNotification(id) {
      check(await sb.from('notifications').delete().eq('id', id))
    },
    async broadcast(title, body, link = '') {
      return check(await sb.rpc('admin_broadcast', { p_title: title, p_body: body, p_link: link })) as number
    },
    async savePushSubscription(sub) {
      check(
        await sb.from('push_subscriptions').upsert({
          endpoint: sub.endpoint, user_id: await uid(), p256dh: sub.keys?.p256dh ?? '', auth: sub.keys?.auth ?? '',
        }),
      )
    },
    async deletePushSubscription(endpoint) {
      check(await sb.from('push_subscriptions').delete().eq('endpoint', endpoint))
    },

    async getSettings() {
      const rows = check(await sb.from('settings').select('*')) ?? []
      const map = Object.fromEntries(rows.map((r: { key: string; value: string }) => [r.key, r.value]))
      return { annual_dues: Number(map.annual_dues ?? 0), dues_account: map.dues_account ?? '', dues_holder: map.dues_holder ?? '', privacy_officer: map.privacy_officer ?? '' } as Settings
    },
    async updateSettings(s) {
      check(
        await sb.from('settings').upsert([
          { key: 'annual_dues', value: String(s.annual_dues) },
          { key: 'dues_account', value: s.dues_account },
          { key: 'dues_holder', value: s.dues_holder },
          { key: 'privacy_officer', value: s.privacy_officer ?? '' },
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
    async listMyDuesMonths() {
      const res = await sb.from('dues_months').select('*').eq('member_id', await uid()).order('year', { ascending: false }).order('month')
      return (check(res) ?? []) as DuesMonth[]
    },
    async listDuesMonthsByYear(year) {
      return (check(await sb.from('dues_months').select('*').eq('year', year)) ?? []) as DuesMonth[]
    },
    async setDuesMonth(d) {
      if (d.paid_at) check(await sb.from('dues_months').upsert(d))
      else check(await sb.from('dues_months').delete().match({ member_id: d.member_id, year: d.year, month: d.month }))
    },
    async duesRoster() {
      return (check(await sb.rpc('dues_roster')) ?? []) as DuesMember[]
    },

    async listAllProfiles() {
      const res = await sb.from('profiles').select('*').order('created_at', { ascending: false })
      return (check(res) ?? []) as Profile[]
    },
    async setMemberStatus(id, status) {
      check(await sb.rpc('set_member_status', { p_id: id, p_status: status }))
    },
    async setMemberRole(id, role) {
      check(await sb.from('profiles').update({ role }).eq('id', id))
    },
    async updateMember(id, patch) {
      const rows = check(await sb.from('profiles').update(patch).eq('id', id).select('id'))
      if (!rows?.length) throw new Error('권한이 없어 저장하지 못했어요.')
    },
  }
}
