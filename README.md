# 학교 문서 검색 시스템

교육청·학교 문서를 업로드하고, 파일명·태그·분류(구분/년도/과/부서/학교)로 검색하는 웹 서비스입니다.

- **검색**: 검색창에서 파일명+태그 부분일치 검색, 구분(유아·초·중·특수)/년도/과/부서/학교 필터, 페이지네이션
- **등록**: 로그인 사용자가 파일 업로드, 학교이름·생산자는 계정 정보로 자동 입력
- **AI 자동 태그**: 파일 선택 시 Gemini AI가 문서를 분석해 태그·구분·년도를 자동 추천 (사용자 확인 후 등록)
- **태그 편집**: 모든 로그인 사용자가 문서의 태그·분류 수정 가능, 수정 이력 자동 기록
- **관리자**: 계정 발급(회원가입 없음), 과/부서 선택 목록 관리

기술 구성: Next.js (App Router) + Supabase (PostgreSQL, Auth, Storage)

---

## 1. Supabase 프로젝트 만들기

1. [supabase.com](https://supabase.com) 에서 무료 계정 생성 후 **New Project** 생성
   - Region: `Northeast Asia (Seoul)` 권장
2. 프로젝트 생성 후 **SQL Editor** 메뉴에서 `supabase/schema.sql` 파일 내용 전체를 붙여넣고 **Run** 실행
   - 테이블, 인덱스, 보안정책(RLS), 파일 저장 버킷이 모두 생성됩니다
3. **Settings > API** 에서 아래 3가지 값을 복사
   - Project URL
   - `anon` `public` 키
   - `service_role` 키 (비밀!)

## 2. 환경 변수 설정

```bash
cp .env.local.example .env.local
```

`.env.local` 을 열어 위에서 복사한 값을 입력합니다.

AI 자동 태그 기능을 사용하려면 [Google AI Studio](https://aistudio.google.com/apikey)에서
API 키를 발급받아 `GEMINI_API_KEY` 에 입력합니다. (키가 없으면 AI 추천만 비활성화되고 나머지 기능은 정상 동작)

## 3. 최초 관리자 계정 만들기 (1회)

관리자가 계정을 발급하는 구조이므로, **첫 관리자만** Supabase 대시보드에서 직접 만듭니다.

1. 대시보드 **Authentication > Users > Add user > Create new user**
   - 이메일/비밀번호 입력, **Auto Confirm User** 체크
2. 생성된 사용자의 **UUID 를 복사**한 뒤, SQL Editor 에서 실행:

```sql
insert into public.profiles (id, name, school_name, role)
values ('복사한-UUID', '홍길동', '은월초등학교', 'admin');
```

이후 모든 계정은 웹사이트의 **관리자 > 계정 관리** 화면에서 발급하면 됩니다.

## 4. 로컬 실행

```bash
npm install
npm run dev
```

http://localhost:3000 접속 → 관리자 계정으로 로그인

## 5. 기존 파일 일괄 등록 (선택)

기존 폴더의 hwp/hwpx/pdf 파일들을 한 번에 등록합니다.
파일명에서 년도·구분(유아/초등/중등/특수)·키워드 태그를 자동 추출합니다.

```bash
# 미리보기 (실제 등록 안 함)
node scripts/bulk-import.mjs --dir "/path/to/files" --dry

# 실제 등록 (등록자로 기록할 계정 이메일 지정)
node scripts/bulk-import.mjs --dir "/path/to/files" --email "admin@example.com"
```

- 같은 파일명이 이미 등록되어 있으면 건너뛰므로 중간에 끊겨도 재실행하면 됩니다
- 과/부서는 자동 추출이 어려우므로 등록 후 웹 화면에서 보완하세요

## 6. 배포 (Vercel 권장)

1. 이 폴더를 GitHub 저장소에 push
2. [vercel.com](https://vercel.com) 에서 **Import Project** 로 저장소 연결
3. 환경 변수 3개(`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`)를 Vercel 프로젝트 설정에 입력
4. Deploy

배포 후 발급된 주소(예: `https://xxx.vercel.app`)를 사용자들에게 공유하면 됩니다.

---

## 폴더 구조

```
docsearch/
├─ app/
│  ├─ page.tsx               # 메인 검색 화면
│  ├─ login/page.tsx         # 로그인
│  ├─ upload/page.tsx        # 문서 등록 (AI 태그 자동 추천)
│  ├─ documents/[id]/page.tsx # 문서 상세 / 태그 편집 / AI 재추천 / 수정 이력
│  ├─ admin/page.tsx         # 관리자 (계정 발급, 과/부서 목록)
│  ├─ api/admin/users/route.ts # 계정 발급 API (service role 사용)
│  └─ api/suggest-tags/route.ts # AI 태그 추천 API (Gemini)
├─ components/               # 공용 컴포넌트 (헤더, 태그입력, 분류필드)
├─ lib/                      # Supabase 클라이언트, 검색 로직, 인증 컨텍스트
├─ scripts/bulk-import.mjs   # 기존 파일 일괄 등록 스크립트
└─ supabase/schema.sql       # DB 스키마 (Supabase SQL Editor 에서 실행)
```

## 데이터 구조 요약

| 테이블 | 내용 |
|---|---|
| `profiles` | 사용자 (이름, 소속 학교, 권한) |
| `documents` | 문서 (파일명, 년도, 구분[], 과, 부서, 학교, 생산자, 태그[]) |
| `departments` / `school_departments` | 과/부서 선택 목록 (관리자 관리) |
| `edit_logs` | 등록/수정/삭제 이력 |

검색은 `파일명+태그`를 결합한 `search_text` 컬럼에 `pg_trgm` 인덱스를 걸어 수만 건에서도 빠르게 동작합니다.

## AI 자동 태그 동작 방식

- 등록 화면에서 파일을 선택하면 자동으로 분석이 시작되고, 추천된 **태그·구분·생산년도·과·부서**가 입력란에 채워집니다 (사용자가 확인·수정 후 등록)
- 문서 상세 화면의 **AI 태그 추천** 버튼으로 이미 등록된 문서의 태그도 보완할 수 있습니다
- 파일 형식별 분석 방법:
  - `.pdf` → 파일 전체를 Gemini에 직접 입력 (본문 기반 분석)
  - `.hwpx` → 본문 텍스트를 추출해 분석
  - `.hwp` (구형) 및 기타 → 파일명 기반 분석
- AI가 빈 값을 반환해도 파일명에서 년도·구분·과를 규칙 기반으로 보완합니다 (예: `2026학년도 초등...-초등교육과.hwp`)
- 과·부서는 DB에 등록된 선택 목록 중에서만 추천됩니다 (관리자 화면에서 목록 관리)
- 모델: `gemini-3.5-flash` (변경: `app/api/suggest-tags/route.ts`)
- 4MB 초과 파일은 등록 시 파일명만 분석, 등록 후 상세 화면의 AI 추천으로 본문 분석 가능
