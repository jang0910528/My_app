import { useState } from 'react'
import { Card, Empty, useLoad } from '../components/ui'
import { api } from '../lib/api'
import { formatDate } from '../lib/format'
import { fileSize, issueLabel, openNewsletter, UploadNewsletter } from '../pages/Newsletters'

export default function NewslettersAdmin() {
  const { data, reload } = useLoad(() => api.listNewsletters())
  const [confirming, setConfirming] = useState<string | null>(null)
  return (
    <div className="max-w-2xl space-y-4">
      <UploadNewsletter onDone={reload} />
      {data && data.length === 0 && <Empty>올린 소식지가 없습니다.</Empty>}
      {data && data.length > 0 && (
        <Card className="divide-y divide-slate-100 p-0">
          {data.map((n) => (
            <div key={n.id} className="flex items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{n.issue ? issueLabel(n.issue) : '-'} · {n.title}</p>
                <p className="truncate text-xs text-slate-500">{n.file_name} · {fileSize(n.size)} · {formatDate(n.created_at)} 등록</p>
              </div>
              <button onClick={() => openNewsletter(n)} className="text-xs font-semibold text-navy-600">열기</button>
              {confirming === n.id ? (
                <button onClick={async () => { await api.deleteNewsletter(n); setConfirming(null); reload() }} className="text-xs font-bold text-red-600">정말 삭제</button>
              ) : (
                <button onClick={() => setConfirming(n.id)} className="text-xs font-semibold text-red-600">삭제</button>
              )}
            </div>
          ))}
        </Card>
      )}
    </div>
  )
}
