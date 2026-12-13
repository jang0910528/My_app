# 해군 OCS 동문수첩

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
2. 왼쪽 메뉴 **SQL Editor** → `supabase/schema.sql` 내용을 전부 붙여넣고 **Run**.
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
