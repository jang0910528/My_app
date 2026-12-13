-- ============================================================
-- 6차 수정: 집행부 여부·직책·담당 역할을 회원이 내 정보에서 직접 등록
-- (표시 순서 exec_order 는 관리자만 변경)
-- ============================================================
create or replace function public.protect_profile_fields() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    new.status := old.status;
    new.role := old.role;
    new.exec_order := old.exec_order;
  end if;
  return new;
end;
$$;

update public.profiles set exec_title = '조직2국장' where name = '장현식' and role = 'admin';
