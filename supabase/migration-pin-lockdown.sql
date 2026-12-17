-- PIN 노출 막기 (2026-12-16)
-- 전: anon 키로 users.pin_hash(실제로는 평문 PIN)를 누구나 읽고 고칠 수 있었다.
-- 후: PIN은 bcrypt 해시로만 저장, 설정·확인은 DB 함수로만, anon은 pin_hash 컬럼에 손댈 수 없다.
-- ponytail: 5번 틀리면 15분 잠금. 나머지 테이블 anon 개방은 서버 전환(2단계)에서 닫는다.
begin;

alter table public.users add column if not exists has_pin boolean
  generated always as (pin_hash is not null) stored;
alter table public.users add column if not exists pin_fail_count int not null default 0;
alter table public.users add column if not exists pin_locked_until timestamptz;

-- 기존 평문 PIN → bcrypt (이미 해시면 건너뜀)
update public.users
   set pin_hash = extensions.crypt(pin_hash, extensions.gen_salt('bf'))
 where pin_hash is not null and pin_hash !~ '^\$2[aby]\$';

-- 컬럼 단위 권한: pin_hash·잠금 컬럼은 anon/authenticated가 못 읽고 못 쓴다
revoke all on public.users from public, anon, authenticated;
grant select (id, username, created_by, created_at, active, avatar_url, has_pin)
  on public.users to anon, authenticated;
grant update (avatar_url) on public.users to anon, authenticated;

-- 처음 한 번만 PIN 설정 (이미 있으면 false: 남의 PIN 덮어쓰기 방지)
create or replace function public.set_pin(p_user_id uuid, p_pin text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if p_pin is null or p_pin !~ '^[0-9]{4}$' then return false; end if;
  update public.users
     set pin_hash = extensions.crypt(p_pin, extensions.gen_salt('bf'))
   where id = p_user_id and active and pin_hash is null;
  return found;
end $$;

create or replace function public.verify_pin(p_user_id uuid, p_pin text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  ok boolean;
  fails int;
begin
  select pin_hash = extensions.crypt(p_pin, pin_hash), pin_fail_count into ok, fails
    from public.users
   where id = p_user_id and active and pin_hash is not null
     and (pin_locked_until is null or pin_locked_until <= now())
   for update;
  if ok is null then return false; end if;  -- 없음·잠김·PIN 미설정

  if ok then
    update public.users set pin_fail_count = 0, pin_locked_until = null where id = p_user_id;
  elsif fails + 1 >= 5 then
    update public.users set pin_fail_count = 0, pin_locked_until = now() + interval '15 minutes'
     where id = p_user_id;
  else
    update public.users set pin_fail_count = fails + 1 where id = p_user_id;
  end if;
  return ok;
end $$;

revoke all on function public.set_pin(uuid, text) from public;
revoke all on function public.verify_pin(uuid, text) from public;
grant execute on function public.set_pin(uuid, text) to anon, authenticated;
grant execute on function public.verify_pin(uuid, text) to anon, authenticated;

commit;
