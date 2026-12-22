# 서버 전환 설계 — DB 접근을 서버로, anon 권한 회수 (2026-12-22)

## 왜
- 브라우저가 anon 키로 DB를 직접 읽고 쓴다. 공개 키만 있으면 누구나 모든 사용자의 기록을 읽고·고치고·지울 수 있다(public 22개 테이블, 12-22 anon 조회로 users 빼고 전부 열림 확인).
- 로그인 상태는 localStorage `bp-user`(`{id, username}`)다. 남의 id를 넣으면 PIN 없이 그 사람이 된다.
- 1단계(`migration-pin-lockdown.sql`, 2026-12-22 라이브)로 PIN 노출은 막았다. 이번이 2단계다.

## 목표
- anon·authenticated 역할은 public 테이블·함수와 storage 쓰기에 아무 권한이 없다. 공개 키로는 아무것도 못 한다.
- 모든 DB 접근은 서버(Next.js 서버 액션)에서 service role 키로 한다.
- 서버는 요청마다 쿠키의 세션 토큰으로 "누구인가"를 정하고, 그 사람 것만 읽고 쓴다.
- 화면과 동작은 그대로다. 배포 후 한 번 다시 로그인하는 것만 다르다.

## 하지 않는 것
- Supabase Auth 도입, PIN 바꾸기 기능, 잠금 안내 화면.
- 화면·문구 변경(재로그인 유도 외).
- 시즌1 기능 정리·삭제.

## 실패로 보는 것
- 배포 뒤 누군가 자기 기록을 못 보거나 잃는다.
- 공유(`workout_shares`) 받기·보내기, 공용 운동, urban 훈련처럼 남과 함께 보는 데이터가 안 보인다.
- 한 화면이라도 anon 클라이언트를 계속 써서 권한 회수 뒤 깨진다.

## 정해진 것(사장 12-22, 7문항 "응")
1. 서버 액션으로 옮기고 서버가 사용자를 확인한다.
2. 86개 함수를 한 번에 옮기고, 마지막에 anon 권한을 모두 회수한다.
3. 세션은 DB 테이블 + httpOnly 쿠키(무작위 토큰). 자동 로그인 켜면 1년, 끄면 브라우저 세션 쿠키. 배포 후 전원 재로그인.
4. 아바타 업로드도 서버로.
5. 빈 테이블 `chat_messages`·`quiz_logs`·`checkins`(0행 확인) 삭제.
6. service role 키는 사장이 Vercel·`.env.local`에 `SUPABASE_SERVICE_ROLE_KEY`로 넣는다.
7. 계획 후 subagent-driven으로 구현.

## 방식 비교
| 방식 | 장점 | 단점 | 결정 |
|---|---|---|---|
| A. 서버 액션 + service role + DB 세션 | comphq·ddodun과 같은 구조. 키가 브라우저에 없다. 세션 끊기 가능 | 86개 함수에 소유 확인을 넣어야 한다 | **채택** |
| B. 자체 JWT 발급 + 테이블마다 RLS | 클라이언트 코드 거의 그대로 | 토큰이 브라우저 저장소에 남는다. Supabase 서명 비밀값(레거시 JWT secret)에 기댄다. 22개 테이블 정책을 새로 짜야 한다 | 버림 |
| C. Supabase Auth로 이전 | 정석 | 계정 이전, PIN→이메일, RLS 전부 새로. 개인 앱에 과하다 | 버림 |

## 설계

### 1. 서버 클라이언트
- `src/lib/supabase-server.ts`(`import 'server-only'`): `SUPABASE_SERVICE_ROLE_KEY`로 만든 클라이언트 하나. 세션 저장 안 함(`auth: { persistSession: false }`).
- `src/lib/supabase.ts`(anon 클라이언트)는 지운다. 남아 있으면 빌드가 아니라 런타임에서야 깨지므로, 지워서 import가 컴파일 오류가 나게 한다.

### 2. 세션
- 새 테이블 `public.user_sessions(token text primary key, user_id uuid not null references users(id) on delete cascade, expires_at timestamptz not null, created_at timestamptz default now())`.
  - 이름을 `user_sessions`로 해서 다른 앱의 `sessions`(comphq 등, 다른 스키마)와 헷갈리지 않게 한다.
- 토큰: `crypto.randomBytes(32).toString('base64url')`.
- 쿠키 `rx_session`: `httpOnly`, `secure`(프로덕션), `sameSite: 'lax'`, `path: '/'`. 자동 로그인이면 `maxAge` 1년, 아니면 maxAge 없음(브라우저 세션). DB `expires_at`은 자동 로그인 1년, 아니면 12시간.
- `src/lib/session.ts`(`server-only`):
  - `requireUserId(): Promise<string>` — 쿠키 토큰으로 `user_sessions` + `users.active`를 확인. 없거나 만료·비활성이면 `throw new Error('UNAUTHENTICATED')`.
  - `createSession(userId, autoLogin)`, `destroySession()`.
- 인증 함수(`login`·`setupPin`·`logout`은 서버 액션, `lookupUser`·`getMe`는 읽기 GET):
  - `login(username, pin, autoLogin)` → 사용자 찾기 → `verify_pin` RPC → 맞으면 세션 만들고 `{ id, username }` 반환, 아니면 `null`.
  - `setupPin(username, pin, autoLogin)` → `set_pin` RPC → 성공하면 세션 생성.
  - `lookupUser(username)` → `{ exists, hasPin }`만 반환(로그인 첫 화면용).
  - `getMe()`(읽기라 GET 라우트로) → 세션이 유효하면 `{ id, username }`, 아니면 `null`.
  - `logout()` → 세션 행 삭제 + 쿠키 삭제.
- 클라이언트 `src/lib/auth.ts`의 localStorage `bp-user`는 **표시용 캐시**로만 남긴다(헤더·SWR 키). 권한 판단에는 쓰지 않는다.
- `AuthGuard`: 화면은 지금처럼 저장소 캐시로 바로 그리고, 뒤에서 `getMe()`(읽기 GET)를 부른다. `null`이면 로컬 저장소를 지우고 `/login`으로 보낸다. 배포 직후 기존 사용자는 여기서 재로그인으로 간다.
- 세션 중간 만료: 읽기(GET)가 401을 받으면 로그아웃 → `/login`. 쓰기(서버 액션)는 배포본에서 오류 메시지가 숨겨지므로 메시지를 읽지 않는다(아래 쓰기 실패 참고).
- 미끄러지는 만료: `requireUserId`가 남은 시간이 절반 아래면 `expires_at`을 다시 늘린다(자동 로그인 1년, 아니면 12시간). 쓰는 동안에는 끊기지 않는다.
- 쓰기(이벤트 핸들러에서 부르는 서버 액션)가 실패하면 지금처럼 그 화면의 오류 처리만 한다. 로그인 화면으로 바로 보내지 않는다(입력값 보존). 다음 SWR 읽기에서 위 확인이 돈다.

### 3. 함수 옮기기 규칙
사장 결정(12-22 "나"): **읽기는 GET 라우트, 쓰기만 서버 액션.** 서버 액션은 브라우저에서 한 번에 하나씩 차례로 나가서, 화면마다 동시에 나가던 읽기 여러 개가 줄을 서기 때문이다. GET은 지금처럼 동시에 나간다.

파일 구조(화면 코드의 import 경로·함수 이름·인자·반환은 그대로):
- `src/lib/server/<이름>.ts`(`import 'server-only'`): 지금 `src/lib/api/<이름>.ts`의 구현을 옮긴다. 읽기·쓰기 모두 여기. service role 클라이언트 사용.
- `src/app/api/data/[fn]/route.ts`: GET 하나. `fn`이 **읽기 목록**(서버 파일에서 명시적으로 모은 객체)에 있으면 쿼리 `args`(JSON 배열)를 풀어 부르고 JSON으로 돌려준다. 목록에 없으면 404. 응답은 캐시하지 않는다(`cache-control: no-store`). `UNAUTHENTICATED`는 401, `FORBIDDEN`은 403, 그 밖은 500.
- `src/lib/api/actions.ts`(`'use server'`): 쓰기 함수마다 서버 구현을 부르는 얇은 async 함수.
- `src/lib/api/<이름>.ts`(브라우저용, 지금 파일 자리): 읽기는 `getJSON('<함수명>', args)`로 GET을 부르는 같은 이름 함수, 쓰기는 `actions.ts`의 것을 그대로 내보낸다. 타입·상수도 여기서 내보낸다.
- 읽기 오류: 401이면 로그아웃 → `/login`. 이 판정은 상태 코드로 하므로 메시지를 숨기는 문제가 없다.

- **userId 인자**: 남겨 두되 믿지 않는다. 함수 첫 줄에서 `const uid = await requireUserId()`를 하고, 인자 `userId`가 `uid`와 다르면 `throw new Error('FORBIDDEN')`. 쿼리에는 `uid`를 쓴다.
- **id만 받는 쓰기**(`deleteAttempt(attemptId)` 등): 쿼리에 소유 조건을 더한다.
  - 직접 `user_id`가 있는 테이블: `.eq('user_id', uid)`.
  - 자식 테이블: 부모를 통해 확인한다.
    - `challenge_attempts`·`challenge_day_progress` → `user_challenges.user_id`
    - `stack_entries` → `stack_challenges.user_id`
    - `workout_exercises` → `workouts.owner_user_id`
  - 영향 행이 0이면 조용히 넘어가지 않고 `FORBIDDEN`을 던진다(남의 id를 넣은 경우를 드러낸다).
- **insert**: 클라이언트가 보낸 객체의 `user_id`·`owner_user_id`를 서버가 `uid`로 덮어쓴다.
- **공용·공유 읽기**는 소유 조건 없이 둔다: 공용 `workouts`(`owner_user_id is null`), `workout_exercises`(공용 운동 것), `challenge_templates`·`challenge_programs`·`challenge_program_days`, `weeks`·`workout_templates`, urban 목록, 사용자 검색(공개 컬럼만).
- **공유**(`workout_shares`):
  - `shareWorkout`: 보내는 사람 = `uid`, 원본 운동이 `uid` 것이어야 한다.
  - `getPendingShares`: `to_user_id = uid`. `getSentPendingShares`: `from_user_id = uid`.
  - `acceptShare`·`rejectShare`: `to_user_id = uid`. `cancelShare`: `from_user_id = uid`.
- **편집자 전용 쓰기**(urban 훈련 만들기·고치기·보관, 시즌1 `workout_templates` 만들기·지우기·복사): 지금은 화면만 숨긴다(`canEditUrban`, "보안 아님"). 서버에서 `URBAN_EDITORS`에 든 사용자만 허용한다. 관리자 화면(`/admin/workout`)도 같은 목록을 쓴다.
- **파일 업로드**(`uploadAvatar`, `uploadFoodImage`): 서버 액션은 `File`/`Blob`를 `FormData`로 받는다. 경로 앞부분은 `uid`로 서버가 정한다. 버킷은 공개 읽기 그대로.
  - `uploadFoodImage`는 부르는 곳이 없다. 지운다.
- **화면에서 supabase를 직접 부르는 2곳**(`src/app/my/page.tsx:62`, `ExerciseSearchModal.tsx:84`): 같은 쿼리를 `src/lib/api`의 서버 액션으로 옮긴다.
- `batchInsertWorkoutLogs`, `updateTemplate`처럼 부르는 곳 없는 함수는 지운다(옮길 이유 없음).

### 4. DB 변경 `supabase/migration-server-db.sql`(한 트랜잭션)
1. `user_sessions` 만들기, RLS 켜기(정책 없음 = anon 못 씀).
2. public의 앱 테이블 22개 + `user_sessions`: `revoke all ... from public, anon, authenticated`. RLS를 켜고 기존 `using (true)` 정책을 지운다(service role은 RLS를 건너뛴다).
3. 함수 `set_pin`·`verify_pin`: `revoke execute ... from public, anon, authenticated`, `grant execute ... to service_role`.
4. storage: `avatars`·`food-images` 버킷의 anon insert/update/delete 정책을 지운다. 읽기 정책은 남긴다(공개 이미지 URL).
5. `drop table chat_messages, quiz_logs, checkins`(0행 확인 뒤).
- 앞으로 public에 새 테이블을 만들 때 anon이 자동으로 권한을 받지 않게 `alter default privileges in schema public revoke all on tables from anon, authenticated;`도 넣는다.

### 5. 배포 순서
1. 사장이 Vercel에 `SUPABASE_SERVICE_ROLE_KEY`를 넣는다.
2. 이번 SQL 중 **`user_sessions` 만들기만** 먼저 적용한다(옛 코드에 영향 없음).
3. 코드 배포. 새 코드는 service role로만 접근하니 권한 회수 전에도 동작한다. 사용자는 재로그인한다.
4. 배포가 정상인지 본 뒤 나머지 SQL(권한 회수·정책 삭제·테이블 삭제)을 적용한다.
5. anon 키로 테이블 몇 개를 조회해 permission denied인지 확인한다.
- 그래서 SQL 파일은 둘로 나눈다: `migration-server-db-1-sessions.sql`, `migration-server-db-2-lockdown.sql`.
- 되돌리기: 2번 SQL 전이면 옛 코드로 되돌릴 수 있다. 2번 SQL 뒤에는 옛 코드가 동작하지 않는다.

## 검증
- 세션·소유 확인 로직(`requireUserId`, 소유 조건, `FORBIDDEN`)은 vitest로. supabase 클라이언트는 가짜로 바꿔 끼운다.
- DB 권한은 1단계처럼 로컬 supabase/postgres 컨테이너 스크립트(`supabase/test-server-db.sh`): 두 SQL을 적용한 뒤 anon으로 모든 앱 테이블 select/insert가 막히는지, service_role은 되는지, storage anon insert가 막히는지.
- 화면: 로컬에서 로그인 → 홈·운동·챌린지·PR·MY·공유 받기/보내기·아바타 바꾸기를 직접 한 번씩.
- 남의 id로 서버 액션을 부르면 `FORBIDDEN`인지 시험 하나.

## 빌더에게 남긴 것
- 서버 액션 안에서 쓰는 소유 확인 헬퍼의 모양(함수 하나로 할지 테이블별로 할지).
- 401 처리를 `getJSON` 안에 둘지 SWR 전역 `onError`에 둘지(이미 있는 `src/lib/swr/provider`에 맞춘다).
- 읽기/쓰기 분류: 이름이 get·search로 시작해도 쓰는 함수가 있는지 본문을 보고 나눈다.
- 테스트에서 supabase 가짜 클라이언트를 만드는 방법(기존 테스트 관례를 따른다).

## 팀장이 정한 것(사장이 뒤집을 수 있음)
- 세션 테이블 이름 `user_sessions`, 쿠키 이름 `rx_session`, 자동 로그인 아닐 때 12시간.
- urban·시즌1 템플릿 쓰기를 서버에서 `URBAN_EDITORS`로 제한(지금은 화면에서만 숨김).
- 부르는 곳 없는 함수(`uploadFoodImage`, `batchInsertWorkoutLogs`, `updateTemplate`) 삭제.
- SQL을 둘로 나눠 배포 사이에 끼운다.
- 세션 오류는 읽기 401로 판정, 만료는 미끄러지게, 쓰기 실패 때 화면 이동 없음.
- 읽기 라우트는 함수 이름 하나로 받는 GET 하나(`/api/data/[fn]`)로 둔다. 함수마다 라우트를 만들지 않는다.
