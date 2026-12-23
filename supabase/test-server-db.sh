#!/usr/bin/env bash
# migration-server-db-2-lockdown.sql 검증: 로컬 Supabase Postgres 컨테이너에서 돌린다.
# 사용: bash supabase/test-server-db.sh   (docker 필요, 운영 DB는 건드리지 않음)
set -euo pipefail
cd "$(dirname "$0")"
NAME=server-db-test
docker rm -f $NAME >/dev/null 2>&1 || true
docker run -d --name $NAME -e POSTGRES_PASSWORD=x supabase/postgres:17.12.0.005 >/dev/null
trap 'docker rm -f $NAME >/dev/null' EXIT
until docker exec $NAME pg_isready -U postgres -h localhost >/dev/null 2>&1; do sleep 1; done
sleep 3
psql() { docker exec -i $NAME psql -U supabase_admin -h localhost -d postgres -v ON_ERROR_STOP=1 -qtA "$@"; }

TABLES="cardio_logs challenge_attempts challenge_day_progress challenge_program_days challenge_programs challenge_templates daily_logs meal_slot_configs stack_challenges stack_entries user_1rm user_challenges user_nrm user_pace_records weeks wod_records workout_exercises workout_logs workout_shares workout_templates workouts"

# 역할이 없으면 만든다(이미지에 보통 있음)
psql <<'SQL'
do $$ begin
  if not exists (select 1 from pg_roles where rolname='anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname='authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname='service_role') then create role service_role nologin bypassrls; end if;
end $$;
grant usage on schema public to anon, authenticated, service_role;
SQL

# 운영과 같은 모양: 열린 기본 권한 + 전부 허용 정책
psql <<'SQL'
-- 운영은 새 테이블에 service_role 권한이 자동으로 붙지 않는다(12-22 user_sessions 42501로 확인). 이미지 기본값을 걷어 낸다.
alter default privileges in schema public revoke all on tables from service_role;
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public revoke all on functions from service_role;
alter default privileges in schema public grant all on functions to anon, authenticated;
create table public.users (
  id uuid primary key default gen_random_uuid(),
  username text unique not null,
  pin_hash text,
  created_by uuid,
  created_at timestamptz default now(),
  active boolean default true,
  avatar_url text
);
insert into public.users (id, username, pin_hash) values ('00000000-0000-0000-0000-000000000001','old','1234');
create table public.chat_messages (id int);
create table public.quiz_logs (id int);
create table public.checkins (id int primary key);
create table public.chat_sessions (id int, checkin_id int references public.checkins(id)); -- 운영과 같은 참조(다른 앱)
SQL
for t in $TABLES; do
  psql -c "create table public.$t (id uuid primary key default gen_random_uuid(), user_id uuid);
           grant all on public.$t to public; -- service_role이 PUBLIC에 기대는 경우까지 본다
          
           alter table public.$t enable row level security;
           create policy open_all on public.$t for all using (true) with check (true);"
done
psql -c "grant all on public.users to anon, authenticated, service_role; alter table public.users enable row level security; create policy open_all on public.users for all using (true) with check (true);"

# storage: 이미지에 없으면 최소 모양으로 만든다
psql <<'SQL'
create schema if not exists storage;
create table if not exists storage.buckets (id text primary key, name text, public boolean);
create table if not exists storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets(id), name text);
alter table storage.objects enable row level security;
grant usage on schema storage to anon, authenticated, service_role;
grant all on storage.objects, storage.buckets to anon, authenticated, service_role;
insert into storage.buckets values ('avatars','avatars',true), ('food-images','food-images',true) on conflict do nothing;
drop policy if exists av_sel on storage.objects; drop policy if exists av_ins on storage.objects;
drop policy if exists av_upd on storage.objects; drop policy if exists av_del on storage.objects;
insert into storage.buckets values ('comphq-avatars','comphq-avatars',true), ('other','other',true) on conflict do nothing;
drop policy if exists decoy_ins on storage.objects; drop policy if exists decoy_upd on storage.objects;
create policy decoy_ins on storage.objects for insert with check (bucket_id = 'comphq-avatars');
create policy decoy_upd on storage.objects for update using (bucket_id = 'other');
create policy av_sel on storage.objects for select using (bucket_id in ('avatars','food-images'));
create policy av_ins on storage.objects for insert with check (bucket_id in ('avatars','food-images'));
create policy av_upd on storage.objects for update using (bucket_id in ('avatars','food-images'));
create policy av_del on storage.objects for delete using (bucket_id in ('avatars','food-images'));
SQL

fail=0
check() { # 설명, 기대값, 실제값
  if [ "$2" = "$3" ]; then echo "ok   $1"; else echo "FAIL $1: 기대 [$2] 실제 [$3]"; fail=1; fi
}
anon() { psql -c "set role anon; $1" 2>&1 | grep -v "^HINT" | tail -1 || true; }
denied() { grep -o 'permission denied' || true; }

apply() { psql < "$1"; psql < "$1"; }  # 두 번 돌려도 괜찮아야 한다
apply migration-pin-lockdown.sql
apply migration-server-db-1-sessions.sql

# 배포 시점(1번 뒤, 2번 전): 새 코드(service_role)로 로그인이 돼야 한다
check "1번 뒤 service_role: set_pin 실행" "f" "$(psql -c "set role service_role; select set_pin('00000000-0000-0000-0000-000000000001','1234')" 2>&1 | tail -1)"
check "1번 뒤 service_role: verify_pin 실행" "t" "$(psql -c "set role service_role; select verify_pin('00000000-0000-0000-0000-000000000001','1234')" 2>&1 | tail -1)"

apply migration-server-db-2-lockdown.sql

for t in $TABLES users; do
  check "anon select $t 차단" "permission denied" "$(anon "select * from public.$t limit 1" | denied)"
  check "anon select id $t 차단" "permission denied" "$(anon "select id from public.$t limit 1" | denied)"
  check "anon insert $t 차단" "permission denied" "$(anon "insert into public.$t default values" | denied)"
done
check "anon: user_sessions 차단" "permission denied" "$(anon "select * from public.user_sessions" | denied)"
check "anon: verify_pin 차단" "permission denied" "$(anon "select verify_pin('00000000-0000-0000-0000-000000000001','1234')" | denied)"
check "anon: set_pin 차단" "permission denied" "$(anon "select set_pin('00000000-0000-0000-0000-000000000001','1234')" | denied)"
check "anon: avatars insert 차단" "denied" "$(anon "insert into storage.objects(bucket_id,name) values ('avatars','x')" | grep -qE 'permission denied|row-level security' && echo denied || true)"
check "decoy 정책(comphq-avatars·other) 유지" "decoy_ins|decoy_upd" "$(psql -c "select string_agg(policyname,'|' order by policyname) from pg_policies where schemaname='storage' and policyname like 'decoy_%'")"
check "avatars·food-images 쓰기 정책 삭제" "av_sel" "$(psql -c "select string_agg(policyname,'|') from pg_policies where schemaname='storage' and tablename='objects' and policyname like 'av_%'")"
check "anon: storage select 유지" "0" "$(anon "select count(*) from storage.objects")"
check "service_role: workouts select" "0" "$(psql -c "set role service_role; select count(*) from public.workouts")"
check "service_role: user_sessions insert" "t" "$(psql -c "set role service_role; insert into public.user_sessions(token,user_id,expires_at) values ('t','00000000-0000-0000-0000-000000000001', now()+interval '1 day') returning true" | tail -1)"
check "service_role: verify_pin 실행" "t" "$(psql -c "set role service_role; select verify_pin('00000000-0000-0000-0000-000000000001','1234')")"
check "다른 앱 테이블은 그대로" "4" "$(psql -c "select count(*) from pg_tables where schemaname='public' and tablename in ('chat_messages','quiz_logs','checkins','chat_sessions')")"
check "앱 테이블 정책 0개" "0" "$(psql -c "select count(*) from pg_policies where schemaname='public'")"

exit $fail
