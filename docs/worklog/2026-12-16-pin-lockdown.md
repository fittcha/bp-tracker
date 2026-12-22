# Worklog — 2026.12.16~22

PIN 노출 차단. main push + 라이브 SQL 적용 완료(2026-12-22).

## 결함
anon 키만 있으면 `public.users.pin_hash`(실제로는 평문 PIN)를 누구나 읽고 고칠 수 있었다. 브라우저가 users를 직접 읽고 PIN을 브라우저에서 비교했기 때문이다.

## 조치 (`dc5b7cb`·`810905a`·`62b5168`)
- PIN은 bcrypt 해시로만 저장. 확인·설정은 security definer 함수 `verify_pin`·`set_pin`으로만.
- `set_pin`은 PIN이 없을 때만(남의 PIN 덮어쓰기 방지). 숫자 4자리 아니면 거부.
- 5번 틀리면 15분 잠금(`pin_fail_count`·`pin_locked_until`).
- users 권한을 컬럼 단위로: anon·authenticated는 `id, username, created_by, created_at, active, avatar_url, has_pin` 읽기, `avatar_url` 쓰기만. INSERT·DELETE 없음 → 사용자 추가·비활성화는 SQL로.
- 앱은 `select('*')` 대신 `USER_COLS`. 안 쓰던 `createUser` 삭제.
- 검증: `bash supabase/test-pin-lockdown.sh`(로컬 supabase/postgres 컨테이너, 19개). 라이브는 anon으로 `pin_hash` permission denied, `has_pin` 조회 OK 확인.

## 남은 일 (2단계: 서버 전환)
- 로그인 상태를 localStorage `bp-user`로 믿는다 → 남의 id를 넣으면 PIN 없이 들어가진다.
- 다른 public 테이블은 아직 anon에 열려 있다(`using (true)`).
- 잠금은 남이 일부러 걸 수 있고, 잠긴 동안 화면은 "틀림"만 보인다.
- SQL 적용 후 옛 코드로 되돌리면 아무도 로그인 못 한다(저장값이 해시).
