-- 카카오 등 간편 로그인으로 가입하면 카카오 닉네임을 이름으로 쓰지 않음 (가입 화면에서 실명을 직접 입력)
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, name, email, cohort, phone, privacy_agreed_at, privacy_optional)
  values (
    new.id,
    case when coalesce(new.raw_app_meta_data ->> 'provider', 'email') = 'email'
      then coalesce(new.raw_user_meta_data ->> 'name', new.raw_user_meta_data ->> 'full_name', '')
      else '' end,
    coalesce(new.email, ''),
    nullif(new.raw_user_meta_data ->> 'cohort', '')::int,
    coalesce(new.raw_user_meta_data ->> 'phone', ''),
    case when new.raw_user_meta_data ->> 'privacy_agreed' = 'true' then now() end,
    coalesce((new.raw_user_meta_data ->> 'privacy_optional')::boolean, false)
  )
  on conflict (id) do nothing;
  return new;
end $$;
