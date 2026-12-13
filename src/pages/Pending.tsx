import { Button, Card } from '../components/ui'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'

export default function Pending() {
  const { profile, refresh } = useAuth()
  const rejected = profile?.status === 'rejected'
  return (
    <div className="mx-auto flex min-h-full max-w-md flex-col justify-center p-5">
      <Card className="space-y-4 p-6 text-center">
        <div className="text-5xl">{rejected ? '🚫' : '⏳'}</div>
        <h1 className="text-xl font-bold">{rejected ? '가입이 승인되지 않았습니다' : '가입 승인을 기다리고 있어요'}</h1>
        <p className="text-sm leading-relaxed text-slate-600">
          {rejected ? (
            <>동문 확인이 되지 않아 가입이 보류되었습니다.<br />동문회 사무국에 문의해 주세요.</>
          ) : (
            <>
              {profile?.name} 님({profile?.cohort}기)의 가입 신청이 접수되었습니다.
              <br />
              관리자가 동문 여부를 확인한 뒤 승인하면 바로 이용할 수 있어요.
            </>
          )}
        </p>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" onClick={() => refresh()}>승인 확인</Button>
          <Button variant="ghost" onClick={() => api.signOut()}>로그아웃</Button>
        </div>
      </Card>
    </div>
  )
}
