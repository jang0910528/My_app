-- ============================================================
-- 15차 수정: 새 가입 신청 알림은 관리자에게만 (운영자 제외)
--   비즈니스 심사 요청 알림은 그대로 관리자·운영자 모두
-- ============================================================
create or replace function public.on_profile_created() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'pending' then
    insert into notifications (user_id, type, title, body, link)
    select id, 'admin', '새 가입 신청', new.name || ' (' || coalesce(new.cohort::text, '?') || '기)', '/admin'
    from profiles where status = 'approved' and role = 'admin';
  end if;
  return new;
end;
$$;
