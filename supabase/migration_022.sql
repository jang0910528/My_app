-- 회원 최근 접속 일시 (관리자 회원정보에서 표시)
alter table public.profiles add column if not exists last_seen_at timestamptz;

-- 기존 회원은 마지막 로그인 시각으로 채워 둠
update public.profiles p set last_seen_at = u.last_sign_in_at
from auth.users u where u.id = p.id and p.last_seen_at is null and u.last_sign_in_at is not null;

-- 앱을 열 때 호출: 본인 접속 시각을 지금으로 (5분에 한 번만 기록)
create or replace function public.touch_last_seen() returns void
language sql volatile security definer set search_path = public as $$
  update profiles set last_seen_at = now()
  where id = auth.uid() and (last_seen_at is null or last_seen_at < now() - interval '5 minutes');
$$;
revoke all on function public.touch_last_seen() from public, anon;
grant execute on function public.touch_last_seen() to authenticated;
