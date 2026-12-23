-- 서버 DB 전환 2단계: anon/authenticated 권한 회수. 두 번 돌려도 안전.
-- 앱 DB 접근은 service_role(서버)만 한다. 전제: migration-pin-lockdown.sql, migration-server-db-1-sessions.sql 적용 후.
begin;

do $$
declare
  t text;
  p record;
begin
  foreach t in array array[
    'cardio_logs','challenge_attempts','challenge_day_progress','challenge_program_days','challenge_programs',
    'challenge_templates','daily_logs','meal_slot_configs','stack_challenges','stack_entries','user_1rm',
    'user_challenges','user_nrm','user_pace_records','users','weeks','wod_records','workout_exercises',
    'workout_logs','workout_shares','workout_templates','workouts'
  ] loop
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
    execute format('alter table public.%I enable row level security', t);
    for p in select policyname from pg_policies where schemaname = 'public' and tablename = t loop
      execute format('drop policy %I on public.%I', p.policyname, t);
    end loop;
  end loop;

  -- storage: avatars·food-images 의 쓰기 정책 제거(읽기 정책은 유지). 이름 하드코딩 없이 bucket_id 가 든 정책을 찾는다.
  for p in
    select policyname from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')
      and (coalesce(qual, '') like '%bucket_id%' or coalesce(with_check, '') like '%bucket_id%')
      and (coalesce(qual, '') ~ '''(avatars|food-images)''' or coalesce(with_check, '') ~ '''(avatars|food-images)''')
  loop
    raise notice 'drop storage policy: %', p.policyname;
    execute format('drop policy %I on storage.objects', p.policyname);
  end loop;
end $$;

revoke execute on function public.set_pin(uuid, text) from public, anon, authenticated;
revoke execute on function public.verify_pin(uuid, text) from public, anon, authenticated;
grant execute on function public.set_pin(uuid, text) to service_role;
grant execute on function public.verify_pin(uuid, text) to service_role;

drop table if exists public.chat_messages, public.quiz_logs, public.checkins;

alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on functions from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;

commit;
