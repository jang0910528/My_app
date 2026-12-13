-- ============================================================
-- 16차 수정: 새 가입 신청 알림 → 관리자·운영자 (일반 회원 제외)
-- ============================================================
create or replace function public.on_profile_created() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'pending' then
    insert into notifications (user_id, type, title, body, link)
    select id, 'admin', '새 가입 신청', new.name || ' (' || coalesce(new.cohort::text, '?') || '기)', '/admin'
    from profiles where status = 'approved' and role in ('admin', 'operator');
  end if;
  return new;
end;
$$;
