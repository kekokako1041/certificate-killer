# 자격증 킬러

ADsP·TOEIC 회차별 접수·시험·발표 일정을 공식 출처와 함께 보여 주는 사이트. 관리자가 회차를 직접 입력한다.

- 스택: Next.js 16 (App Router, Cache Components) · Supabase (Postgres, Auth) · Drizzle ORM · Zod · Tailwind 4 · Vitest + PGlite
- 공개 화면: `/` (로그인 불필요)
- 관리자: `/admin` (Google 로그인 + `ADMIN_EMAILS` 허용 목록)

## 구조

```
src/
  app/                    # 화면, Server Actions, Route Handlers
    page.tsx              # 공개 일정 화면
    admin/                # 관리자 회차 입력 (page, actions, login)
    auth/callback/        # Google OAuth 콜백
  modules/
    schedule/             # exam, exam_round 소유. 공개 API는 index.ts
    account/              # 관리자 판정, admin_action 소유
  lib/                    # db(Drizzle), supabase(인증 전용), time(KST), result
  db/schema/              # Drizzle 스키마
  proxy.ts                # Supabase 세션 쿠키 갱신 (/admin, /auth 만)
drizzle/                  # 마이그레이션 SQL (생성 + RLS·시드 수동 SQL)
tests/                    # Vitest + PGlite (Docker 불필요)
```

규칙:

- 모든 DB 읽기·쓰기는 서버의 Drizzle로만 한다. 브라우저는 DB를 직접 조회하지 않는다. 모든 테이블은 RLS를 켜고 정책을 두지 않는다.
- `exam`, `exam_round`는 `src/modules/schedule`만 읽고 쓴다. 화면은 모듈의 `index.ts` 함수만 부른다.
- 회차는 출처 URL과 확인 시각이 없으면 저장하지 않는다. 공식 날짜가 없으면 날짜 없이 `tbd`로 저장하고 화면은 "미정"을 보인다.
- 달력 날짜는 `date`, 발생 시각은 `timestamptz`. 표시는 `Asia/Seoul`.

## 로컬 실행

```bash
npm install
cp .env.example .env.local   # 값 채우기 (아래 설정 순서 참고)
npm run db:migrate           # .env.local 의 DATABASE_URL 에 마이그레이션 적용
npm run dev                  # http://localhost:3000
```

## 명령

| 명령 | 설명 |
| --- | --- |
| `npm run dev` | 개발 서버 |
| `npm run build` | 프로덕션 빌드 (DB 접속 없음, 환경변수는 더미 값이어도 된다) |
| `npm run typecheck` | 라우트 타입 생성 + `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm test` | Vitest. 메모리 PGlite에 `drizzle/` 마이그레이션을 실제로 적용해 테스트 |
| `npm run db:generate` | 스키마 변경 후 마이그레이션 SQL 생성 (커밋한다) |
| `npm run db:migrate` | `DATABASE_URL` DB에 마이그레이션 적용 (운영은 수동 1회) |

## 환경변수

| 이름 | 설명 |
| --- | --- |
| `DATABASE_URL` | Supabase **Transaction pooler** 연결 문자열 (포트 6543, `postgres` 역할). 서버 전용 |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase 프로젝트 URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable key (`sb_publishable_...`). 없으면 `NEXT_PUBLIC_SUPABASE_ANON_KEY` 를 쓴다 |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | legacy anon key (publishable key 대신) |
| `ADMIN_EMAILS` | 관리자 Google 이메일, 쉼표 구분. 대소문자·공백 무시. 비어 있으면 아무도 관리자가 아니다 |

`.env.local` 은 커밋하지 않는다 (`.gitignore`). `.env.example` 만 커밋한다.

## 설정 순서 (사람이 할 일 체크리스트)

### 1. Supabase 프로젝트 2개

- [ ] Supabase에서 개발(`certificate-killer-dev`), 운영(`certificate-killer-prod`) 프로젝트를 만든다. 리전은 Seoul(`ap-northeast-2`) 권장.
- [ ] 각 프로젝트에서 다음 값을 기록한다.
  - Connect > **Transaction pooler** 연결 문자열 → `DATABASE_URL`
  - Project Settings > API > Project URL → `NEXT_PUBLIC_SUPABASE_URL`
  - Project Settings > API Keys > publishable key → `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (또는 anon key)
- [ ] 각 프로젝트에 마이그레이션을 적용한다.
  ```bash
  DATABASE_URL='<개발 또는 운영 연결 문자열>' npm run db:migrate
  ```
- [ ] Table Editor 에서 `exam`, `exam_round`, `admin_action` 이 모두 **RLS enabled** 이고 정책이 없는지 확인한다. `exam` 에 ADSP, TOEIC 두 행이 있는지 확인한다.

### 2. Google OAuth 클라이언트

- [ ] Google Cloud Console > APIs & Services > OAuth consent screen 을 설정한다 (External, 테스트 사용자에 관리자 계정 추가 또는 게시).
- [ ] Credentials > Create OAuth client ID > Web application.
  - Authorized redirect URIs: 개발·운영 Supabase 각각의 `https://<PROJECT_REF>.supabase.co/auth/v1/callback`
- [ ] Client ID와 Client Secret을 기록한다.

### 3. Supabase Auth 설정 (두 프로젝트 모두)

- [ ] Authentication > Sign In / Providers > Google 을 켜고 Client ID·Secret 을 넣는다.
- [ ] Authentication > URL Configuration
  - Site URL: 개발은 `http://localhost:3000`, 운영은 Vercel 운영 URL (예: `https://certificate-killer.vercel.app`)
  - Redirect URLs: `http://localhost:3000/auth/callback`, `https://<운영 도메인>/auth/callback`, 미리보기용 `https://*-<vercel-team>.vercel.app/auth/callback`
- [ ] (권장) Authentication > Sign In / Providers 에서 이메일 가입 등 Google 외 공급자를 끈다.

### 4. 로컬 확인 (개발 프로젝트)

- [ ] `.env.local` 에 개발 프로젝트 값과 `ADMIN_EMAILS=<본인 Google 이메일>` 을 넣고 `npm run dev`.
- [ ] 로그아웃 상태로 `/` 를 연다 → 일정 화면 (회차가 없으면 "아직 등록된 회차가 없습니다.").
- [ ] `/admin` → 로그인 화면으로 이동 → Google 로그인 → 회차 입력 → `/` 에 출처 링크·확인 시각과 함께 보인다. 날짜를 모두 비우면 "미정"으로 보인다.
- [ ] 허용 목록 밖 Google 계정으로 로그인 → "관리자가 아닙니다" 표시, 입력 화면에 들어갈 수 없다.

### 5. Vercel 배포

- [ ] GitHub 에 저장소를 올리고 Vercel 에서 Import (Framework: Next.js, 기본 빌드 명령).
- [ ] Project Settings > Environment Variables
  - Production: 운영 Supabase 값 + `ADMIN_EMAILS`
  - Preview: 개발 Supabase 값 + `ADMIN_EMAILS`
- [ ] Project Settings > Build and Deployment > Node.js Version 을 22.x 이상으로 둔다.
- [ ] `main` 브랜치를 배포한다. 운영 URL 의 `/` 가 일정 화면을 응답하는지 확인한다.
- [ ] 운영 URL 을 Supabase 운영 프로젝트의 Site URL·Redirect URLs 에 반영했는지 다시 확인한다.

### 6. 운영 보안 확인 (RLS 기본 거부)

- [ ] anon/publishable 키로 REST 직접 조회가 행을 돌려주지 않는지 확인한다.
  ```bash
  curl -s "https://<PROD_REF>.supabase.co/rest/v1/exam_round?select=*" \
    -H "apikey: <publishable 또는 anon key>" \
    -H "Authorization: Bearer <publishable 또는 anon key>"
  # 기대: [] 또는 권한 오류. 행이 보이면 즉시 RLS 설정을 점검한다.
  ```
  `exam`, `admin_action` 도 같은 방법으로 확인한다.

### 7. 첫 회차 입력

- [ ] 관리자가 dataq.or.kr 공지를 보고 ADsP 2027 첫 회차를 `/admin` 에서 입력한다. 공지 전이면 날짜를 비워 "미정" 회차로 입력한다. 출처 URL, 확인 시각(KST), 알면 출처 게시일을 함께 넣는다.
