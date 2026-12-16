#!/usr/bin/env bash
# migration-pin-lockdown.sql 검증: 로컬 Supabase Postgres 컨테이너에서 돌린다.
# 사용: bash supabase/test-pin-lockdown.sh   (docker 필요, 운영 DB는 건드리지 않음)
set -euo pipefail
cd "$(dirname "$0")"
NAME=pin-lockdown-test
docker rm -f $NAME >/dev/null 2>&1 || true
docker run -d --name $NAME -e POSTGRES_PASSWORD=x supabase/postgres:17.12.0.005 >/dev/null
trap 'docker rm -f $NAME >/dev/null' EXIT
until docker exec $NAME pg_isready -U postgres -h localhost >/dev/null 2>&1; do sleep 1; done
sleep 3
psql() { docker exec -i $NAME psql -U supabase_admin -h localhost -d postgres -v ON_ERROR_STOP=1 -qtA "$@"; }

# 운영과 같은 모양의 users (+ Supabase 기본 권한: anon 전부 허용)
psql <<'SQL'
create table public.users (
  id uuid primary key default gen_random_uuid(),
  username text unique not null,
  pin_hash text,
  created_by uuid,
  created_at timestamptz default now(),
  active boolean default true,
  avatar_url text
);
grant all on public.users to anon, authenticated;
insert into public.users (id, username, pin_hash) values
  ('00000000-0000-0000-0000-000000000001', 'old', '1234'),
  ('00000000-0000-0000-0000-000000000002', 'new', null);
SQL

psql < migration-pin-lockdown.sql
psql < migration-pin-lockdown.sql   # 두 번 돌려도 괜찮아야 한다

fail=0
check() { # 설명, 기대값, 실제값
  if [ "$2" = "$3" ]; then echo "ok   $1"; else echo "FAIL $1: 기대 [$2] 실제 [$3]"; fail=1; fi
}
anon() { psql -c "set role anon; $1" 2>&1 | grep -v "^HINT" | tail -1 || true; }
U1=00000000-0000-0000-0000-000000000001
U2=00000000-0000-0000-0000-000000000002

check "기존 평문 PIN이 해시로 바뀜" t "$(psql -c "select pin_hash like '\$2%' from users where id='$U1'")"
check "has_pin 계산" "t|f" "$(psql -c "select string_agg(has_pin::text, '|' order by username desc) from users" | sed 's/true/t/g;s/false/f/g')"
check "anon: 공개 컬럼 읽기" "old" "$(anon "select username from users where id='$U1'")"
check "anon: pin_hash 읽기 차단" "permission denied" "$(anon "select pin_hash from users" | grep -o 'permission denied' || true)"
check "anon: select * 차단" "permission denied" "$(anon "select * from users" | grep -o 'permission denied' || true)"
check "anon: pin_hash 직접 쓰기 차단" "permission denied" "$(anon "update users set pin_hash='x'" | grep -o 'permission denied' || true)"
check "anon: 새 사용자 만들기 차단" "permission denied" "$(anon "insert into users(username) values('z')" | grep -o 'permission denied' || true)"
check "anon: 아바타 바꾸기 허용" "" "$(anon "update users set avatar_url='u' where id='$U1'" | grep -o 'ERROR' || true)"
check "기존 PIN 맞음" t "$(anon "select verify_pin('$U1','1234')")"
check "기존 PIN 틀림" f "$(anon "select verify_pin('$U1','0000')")"
check "이미 PIN 있으면 set_pin 거부" f "$(anon "select set_pin('$U1','9999')")"
check "숫자 4자리 아니면 거부" f "$(anon "select set_pin('$U2','12a4')")"
check "null PIN 거부" f "$(anon "select set_pin('$U2',null)")"
check "PIN 없는 사용자 첫 설정" t "$(anon "select set_pin('$U2','5678')")"
check "설정한 PIN 확인" t "$(anon "select verify_pin('$U2','5678')")"
for i in 1 2 3 4 5; do anon "select verify_pin('$U2','0000')" >/dev/null; done
check "5번 틀리면 맞는 PIN도 잠김" f "$(anon "select verify_pin('$U2','5678')")"
psql -c "update users set pin_locked_until = now() - interval '1 second' where id='$U2'"
check "잠금 풀린 뒤 맞는 PIN 통과" t "$(anon "select verify_pin('$U2','5678')")"
check "통과하면 실패 횟수 초기화" 0 "$(psql -c "select pin_fail_count from users where id='$U2'")"
check "없는 사용자" f "$(anon "select verify_pin(gen_random_uuid(),'1234')")"

exit $fail
