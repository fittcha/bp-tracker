-- 서버 세션 테이블. anon은 접근 불가(RLS 켜고 정책 없음 + 권한 회수). 두 번 돌려도 안전.
begin;

create table if not exists public.user_sessions (
  token      text primary key,
  user_id    uuid not null references public.users(id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

alter table public.user_sessions enable row level security;
revoke all on public.user_sessions from public, anon, authenticated;
grant select, insert, update, delete on public.user_sessions to service_role;

create index if not exists user_sessions_user_id_idx on public.user_sessions(user_id);

commit;
