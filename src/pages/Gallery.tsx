import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { dropLoadCache, Empty, ErrorText, Icon, Loading, Page, useLoad } from '../components/ui'
import ImageViewer from '../components/ImageViewer'
import { api } from '../lib/api'
import { useMe } from '../lib/auth'
import { formatDateTime } from '../lib/format'
import { shrinkImage } from '../lib/image'
import type { EventPhoto } from '../lib/types'

const MAX_AT_ONCE = 30

/** 모임·행사별 사진 갤러리: 참석한 동문 누구나 사진을 올리고 함께 봄 */
export default function Gallery() {
  const { id = '' } = useParams()
  const me = useMe()
  const { data: events } = useLoad(() => api.listEvents(), [], 'events')
  const { data, error, reload } = useLoad(() => api.listEventPhotos(id), [id], `photos-${id}`)
  const [viewer, setViewer] = useState<number | null>(null)
  const [busy, setBusy] = useState('')
  const [err, setErr] = useState('')
  const [editing, setEditing] = useState(false)

  const ev = events?.find((e) => e.id === id)
  const room = ev?.parent_id ? events?.find((e) => e.id === ev.parent_id) : null
  const isAdmin = me.role === 'admin'
  const canDelete = (p: EventPhoto) => isAdmin || p.uploader_id === me.id || ev?.created_by === me.id || room?.created_by === me.id
  const photos = data ?? []
  const deletable = photos.some(canDelete)

  async function upload(files: FileList | null) {
    if (!files?.length) return
    const list = [...files].filter((f) => f.type.startsWith('image/')).slice(0, MAX_AT_ONCE)
    setErr('')
    let done = 0
    try {
      for (const f of list) {
        setBusy(`사진 올리는 중… ${done + 1}/${list.length}`)
        const [full, thumb] = await Promise.all([shrinkImage(f, 1600, 0.85), shrinkImage(f, 480, 0.8)])
        await api.addEventPhoto(id, full, thumb)
        done++
      }
    } catch (e) {
      setErr(`${done}장 올렸어요. 나머지는 실패했어요: ${(e as Error).message}`)
    } finally {
      setBusy('')
      dropLoadCache('photo-summary')
      reload()
    }
  }

  async function remove(p: EventPhoto) {
    if (!confirm('이 사진을 삭제할까요?')) return
    try {
      await api.deleteEventPhoto(p)
      dropLoadCache('photo-summary')
      reload()
    } catch (e) {
      setErr((e as Error).message)
    }
  }

  return (
    <Page
      title={ev ? `${ev.title} 갤러리` : '갤러리'}
      back
      action={
        deletable && photos.length > 0 ? (
          <button onClick={() => setEditing((v) => !v)} className="rounded-full bg-white/10 px-3 py-1.5 text-sm font-semibold">
            {editing ? '완료' : '사진 정리'}
          </button>
        ) : undefined
      }
    >
      {ev && (
        <div className="px-1">
          {room && <p className="text-xs font-semibold text-navy-600">{room.title}</p>}
          <p className="text-lg font-bold">{ev.title}</p>
          <p className="text-sm text-slate-500">{ev.starts_at ? formatDateTime(ev.starts_at) : ''}{ev.location && ` · ${ev.location}`}</p>
        </div>
      )}

      <label className={`flex cursor-pointer items-center justify-center gap-2 rounded-2xl py-3.5 font-bold ${busy ? 'bg-slate-200 text-slate-500' : 'bg-navy-900 text-white'}`}>
        <Icon name="camera" size={20} />
        {busy || '사진 올리기'}
        <input type="file" accept="image/*" multiple className="hidden" disabled={!!busy} onChange={(e) => { upload(e.target.files); e.target.value = '' }} />
      </label>
      <p className="-mt-2 px-1 text-xs break-keep text-slate-500">한 번에 여러 장(최대 {MAX_AT_ONCE}장)을 고를 수 있어요. 올린 사진은 승인된 동문만 볼 수 있어요.</p>

      <ErrorText>{err || error}</ErrorText>
      {!data && !error && <Loading />}
      {data && photos.length === 0 && <Empty>아직 사진이 없어요. 첫 사진을 올려 주세요!</Empty>}

      {photos.length > 0 && (
        <>
          <p className="px-1 text-sm text-slate-500">사진 {photos.length}장{editing && ' · 지울 사진의 × 를 누르세요'}</p>
          <div className="-mx-1 grid grid-cols-3 gap-1">
            {photos.map((p, i) => (
              <div key={p.id} className="relative aspect-square overflow-hidden rounded-md bg-slate-200">
                <button onClick={() => !editing && setViewer(i)} className="block h-full w-full">
                  <img src={p.thumb_url || p.url} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
                </button>
                {editing && canDelete(p) && (
                  <button onClick={() => remove(p)} className="absolute top-1 right-1 flex h-7 w-7 items-center justify-center rounded-full bg-black/65 text-lg leading-none text-white" aria-label="사진 삭제">
                    ×
                  </button>
                )}
              </div>
            ))}
          </div>
        </>
      )}

      {viewer !== null && (
        <>
          <ImageViewer images={photos.map((p) => p.url)} start={viewer} onClose={() => setViewer(null)} />
          <p className="pointer-events-none fixed inset-x-0 bottom-6 z-[61] text-center text-xs text-white/70">
            사진을 길게 누르면 휴대폰에 저장할 수 있어요
          </p>
        </>
      )}
    </Page>
  )
}
