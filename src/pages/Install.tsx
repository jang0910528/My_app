import { Card, Page } from '../components/ui'
import { InstallGuide } from '../components/InstallGuide'

export default function Install() {
  return (
    <Page title="앱 설치 방법" back>
      <Card className="space-y-3">
        <div className="flex items-center gap-3">
          <img src="./icon-192.png" alt="" className="h-12 w-12 rounded-xl ring-1 ring-slate-200" />
          <div>
            <p className="font-bold">홈 화면에 동문수첩 추가하기</p>
            <p className="text-xs text-slate-500">아이콘으로 바로 열리고, 아이폰도 푸시 알림을 받을 수 있어요</p>
          </div>
        </div>
        <InstallGuide all />
      </Card>
    </Page>
  )
}
