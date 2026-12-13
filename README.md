# 해군OCS장교중앙회(사) 동문수첩

해군 OCS 동문을 찾고, 소식을 나누고, 함께 모이기 위한 **휴대폰용 웹앱(PWA)** 입니다.
링크를 열고 "홈 화면에 추가"하면 앱처럼 설치되며, iPhone·Android 모두 지원합니다.

## 기능

| 구분 | 기능 |
|---|---|
| 가입 | 이메일 가입 신청 → **관리자 승인 후 이용** (개인정보 수집·이용 동의 포함), 비밀번호 재설정, 카카오 로그인(선택) |
| 동문 찾기 | 이름·기수·직장·지역 검색, 기수/지역/병과 필터, 기수별 묶음, "내 동기만 보기" |
| 동문 정보 | 전화·문자·이메일 바로 연결, 휴대폰 연락처로 저장(vCard) |
| 내 정보 | 프로필 수정, 휴대폰·이메일·직장 **공개 여부 직접 설정** |
| 게시판 | 공지사항(관리자, 필독 고정), 경조사(회원 누구나, 결혼·부고 등 말머리) |
| 행사 일정 | 행사 등록(관리자), D-day, 참석/불참 응답, 참석자 명단 |
| 기수별 단톡방 | 카카오 오픈채팅 링크 모음, 홈 화면에 내 기수 바로가기 |
| 회비 | 연회비·입금 계좌 안내, 내 납부 내역 / 관리자: 연도별 납부 처리, 납부율·모인 금액 |
| 관리자 | 가입 승인·거절, 회원 관리(관리자 지정·이용 정지), 회비 관리, 단톡방 링크, 회비 설정 |
| 자동 로그인 | 마지막 사용 후 1시간 동안 다시 로그인 없이 이용 (`src/lib/auth.tsx` 의 `SESSION_HOURS`) |
| 프로필 사진 | 내 정보에서 사진 등록 (자동으로 작게 줄여 저장) |
| 기수 단톡방 | 승인된 회원에게 입장 링크 공개. 입장 승인은 카카오톡 오픈채팅 설정(참여 코드·방장 승인)에서 관리 |
| 회비 자율 참여 | 회원이 참여 여부와 금액을 직접 선택, 관리자는 참여/미참여 회원을 나눠서 관리 |
| 모임 | 공식 행사(관리자) + 지부모임·별도모임(회원 누구나 만들고 참여 신청) |
| 군 뉴스 | 군 소식 / OCS 동문 소식 탭. 30분마다 자동 수집, 비슷한 기사 중복 제거, 썸네일·언론사 표시, 앱 안 기사 화면 → 원문 보기 (`supabase/functions/collect-news`) |
| 동문 비즈니스 | 회사·사업장 등록 신청(업체명·대표·업종·소개·상품·혜택·위치·연락처·홈페이지·로고·사진) → 관리자 승인 후 게시, 업종 필터·검색, 홈 하단 노출 |
| 알림 | 경조사·공지·가입 승인/반려·비즈니스 승인/반려·관리자 알림 자동 발송, 앱 안 알림함(읽음/안읽음), 휴대폰 푸시 켜기/끄기 (`supabase/functions/send-push`) |
| 월 소식지 | 관리자가 PDF·사진 업로드, 승인 회원만 열람 |

## 체험 모드

Supabase 설정(`.env`)이 없으면 **체험 모드**로 실행됩니다. 예시 데이터가 들어 있고, 데이터는 그 기기에만 저장됩니다.
로그인 화면의 "관리자로 둘러보기 / 일반 회원으로" 버튼으로 바로 써 볼 수 있습니다. (계정: `admin@demo`, `member@demo` / 비밀번호 `demo1234`)

## 주소

- 회원 앱: https://navy-ocs-dongmun.vercel.app
- 관리자 사이트 (PC·태블릿용, 관리자만 로그인 가능): https://navy-ocs-dongmun.vercel.app/admin/
  - 대시보드(회원·회비 통계), 가입 승인, 회원 정보 수정·엑셀 내려받기, 게시판·행사 관리(참석 명단 내려받기), 회비, 단톡방, 설정
- 다시 배포: `npm run build && VERCEL_TOKEN=... python3 scripts/deploy-vercel.py`

## 실제 서비스로 운영하기

### 1. Supabase (회원·데이터 저장, 무료)
1. https://supabase.com 에서 새 프로젝트를 만듭니다. (Region: Northeast Asia (Seoul))
2. 왼쪽 메뉴 **SQL Editor** → `supabase/schema.sql`, 이어서 `supabase/migration_002.sql`, `supabase/migration_003.sql` 내용을 붙여넣고 **Run**.
   `supabase/functions/collect-news`, `send-push` 를 Edge Function(JWT 검증 끔)으로 배포하고, 함수 비밀값 `CRON_SECRET`·`VAPID_PUBLIC_KEY`·`VAPID_PRIVATE_KEY`·`VAPID_SUBJECT` 를 등록합니다.
   같은 `CRON_SECRET` 을 `select vault.create_secret('<값>', 'cron_secret');` 으로 DB 에도 저장합니다. 앱 환경변수에는 `VITE_VAPID_PUBLIC_KEY` 를 넣습니다.
   아이폰 푸시 알림은 Safari에서 **홈 화면에 추가**한 앱(iOS 16.4 이상)에서만 받을 수 있습니다.
3. **Project Settings → API** 에서 `Project URL` 과 `anon public` 키를 복사합니다.
4. **Authentication → URL Configuration** 의 Site URL 에 배포 주소(아래 2번)를 넣습니다.

### 2. 배포 (Vercel, 무료)
1. https://vercel.com 에 GitHub 계정으로 로그인 → **Add New → Project** → 이 저장소 선택.
2. **Environment Variables** 에 다음을 넣고 Deploy:
   - `VITE_SUPABASE_URL` = Project URL
   - `VITE_SUPABASE_ANON_KEY` = anon public 키
3. 배포 주소(예: `https://my-app.vercel.app`)를 동문회 단톡방에 공유하면 됩니다.

### 3. 첫 관리자 지정
앱에서 본인이 먼저 가입한 뒤, Supabase **SQL Editor** 에서 한 번 실행합니다.
```sql
update public.profiles set status = 'approved', role = 'admin' where email = '본인이메일';
```
이후 가입 승인·관리자 지정은 앱의 **내 정보 → 관리자 메뉴**에서 할 수 있습니다.

### 4. (선택) 카카오 로그인
1. https://developers.kakao.com 에서 앱 생성 → REST API 키, Client Secret 발급.
2. Supabase **Authentication → Providers → Kakao** 를 켜고 키 입력, 표시된 Callback URL 을 카카오 개발자 콘솔의 Redirect URI 에 등록.
3. Vercel 환경변수에 `VITE_ENABLE_KAKAO=true` 추가 후 재배포.

## 개인정보 보호

- 승인된 동문만 명부를 볼 수 있습니다 (DB 행 수준 보안, `supabase/schema.sql`).
- 회원이 비공개로 설정한 휴대폰·이메일·직장은 다른 회원에게 빈 값으로 전달됩니다. 운영진(관리자)은 동문 확인을 위해 항상 볼 수 있습니다.
- 일반 회원은 스스로 승인 상태나 관리자 권한을 바꿀 수 없습니다.

## 개발

```bash
npm install
npm run dev      # 개발 서버
npm run build    # 배포용 빌드 (dist/)
```

기술: React 19 · Vite · TypeScript · Tailwind CSS 4 · Supabase · vite-plugin-pwa
