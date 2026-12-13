-- ============================================================
-- 3차 수정: 단톡방 바로 입장, 뉴스 자동 수집, 동문 비즈니스, 알림(앱 내 + 푸시)
-- migration_002.sql 다음에 실행합니다. (여러 번 실행해도 안전)
-- 실행 전, 한 번만: select vault.create_secret('<함수 비밀값>', 'cron_secret');
-- ============================================================

create extension if not exists pg_net;
create extension if not exists pg_cron;

-- 서버 함수 호출 도우미 (비밀값은 Vault 에 보관)
create or replace function public.call_function(fn text, payload jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform net.http_post(
    url := 'https://sbrzyrcrbpmugikkvicn.supabase.co/functions/v1/' || fn,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret' limit 1)
    ),
    body := payload,
    timeout_milliseconds := 60000
  );
end;
$$;
revoke all on function public.call_function(text, jsonb) from public, anon, authenticated;

-- ---------- 1. 단톡방: 승인은 카카오톡 오픈채팅 설정에서. 승인 회원에게 링크 바로 공개 ----------
create or replace function public.can_enter_chat(c int) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_approved();
$$;

-- ---------- 2. 뉴스 (서버가 30분마다 자동 수집) ----------
create table if not exists public.news_articles (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('military', 'ocs')),
  title text not null,
  title_key text not null default '',
  link text not null unique,
  source text not null default '',
  published timestamptz not null,
  summary text not null default '',
  image text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists news_articles_cat_pub on public.news_articles (category, published desc);

alter table public.news_articles enable row level security;
drop policy if exists "회원 조회" on public.news_articles;
create policy "회원 조회" on public.news_articles for select using (public.is_approved());
grant select on public.news_articles to authenticated;

select cron.unschedule('collect-news') where exists (select 1 from cron.job where jobname = 'collect-news');
select cron.schedule('collect-news', '*/30 * * * *', $$ select public.call_function('collect-news', '{}'::jsonb) $$);

-- ---------- 3. 동문 비즈니스 ----------
create table if not exists public.businesses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  owner_name text not null default '',
  owner_cohort int,
  name text not null,
  ceo text not null default '',
  category text not null default '기타',
  intro text not null default '',
  products text not null default '',
  benefit text not null default '',
  address text not null default '',
  phone text not null default '',
  website text not null default '',
  logo text not null default '',
  images text[] not null default '{}',
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reject_reason text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 회원이 고치면 다시 심사 대기로, 승인/반려는 관리자만
create or replace function public.protect_business() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  if auth.uid() is not null and not public.is_admin() then
    if tg_op = 'UPDATE' then new.owner_id := old.owner_id; end if;
    new.status := 'pending';
    new.reject_reason := '';
  end if;
  return new;
end;
$$;
drop trigger if exists protect_business on public.businesses;
create trigger protect_business before insert or update on public.businesses
  for each row execute function public.protect_business();

alter table public.businesses enable row level security;
drop policy if exists "조회" on public.businesses;
create policy "조회" on public.businesses for select
  using ((status = 'approved' and public.is_approved()) or owner_id = auth.uid() or public.is_admin());
drop policy if exists "등록 신청" on public.businesses;
create policy "등록 신청" on public.businesses for insert
  with check (owner_id = auth.uid() and public.is_approved());
drop policy if exists "본인 또는 관리자 수정" on public.businesses;
create policy "본인 또는 관리자 수정" on public.businesses for update
  using (owner_id = auth.uid() or public.is_admin());
drop policy if exists "본인 또는 관리자 삭제" on public.businesses;
create policy "본인 또는 관리자 삭제" on public.businesses for delete
  using (owner_id = auth.uid() or public.is_admin());
grant select, insert, update, delete on public.businesses to authenticated;

-- 로고·사진 보관함 (공개 읽기, 본인 폴더에만 업로드)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('business', 'business', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
on conflict (id) do nothing;

drop policy if exists "비즈니스 사진 업로드" on storage.objects;
create policy "비즈니스 사진 업로드" on storage.objects for insert to authenticated
  with check (bucket_id = 'business' and public.is_approved() and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "비즈니스 사진 삭제" on storage.objects;
create policy "비즈니스 사진 삭제" on storage.objects for delete to authenticated
  using (bucket_id = 'business' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

-- ---------- 4. 알림 ----------
alter table public.profiles add column if not exists push_enabled boolean not null default true;

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  type text not null,              -- family / notice / signup / business / admin
  title text not null,
  body text not null default '',
  link text not null default '',
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user on public.notifications (user_id, created_at desc);

alter table public.notifications enable row level security;
drop policy if exists "본인 조회" on public.notifications;
create policy "본인 조회" on public.notifications for select using (user_id = auth.uid());
drop policy if exists "본인 읽음" on public.notifications;
create policy "본인 읽음" on public.notifications for update using (user_id = auth.uid());
drop policy if exists "본인 삭제" on public.notifications;
create policy "본인 삭제" on public.notifications for delete using (user_id = auth.uid());
grant select, update, delete on public.notifications to authenticated;

create table if not exists public.push_subscriptions (
  endpoint text primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
alter table public.push_subscriptions enable row level security;
drop policy if exists "본인 관리" on public.push_subscriptions;
create policy "본인 관리" on public.push_subscriptions for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.push_subscriptions to authenticated;

-- 알림 만들기 도우미
create or replace function public.notify_user(uid uuid, t text, ttl text, bd text, lnk text) returns void
language sql security definer set search_path = public as $$
  insert into notifications (user_id, type, title, body, link) values (uid, t, ttl, coalesce(bd, ''), coalesce(lnk, ''));
$$;

create or replace function public.notify_members(except_id uuid, t text, ttl text, bd text, lnk text) returns void
language sql security definer set search_path = public as $$
  insert into notifications (user_id, type, title, body, link)
  select id, t, ttl, coalesce(bd, ''), coalesce(lnk, '') from profiles
  where status = 'approved' and (except_id is null or id <> except_id);
$$;

create or replace function public.notify_admins(t text, ttl text, bd text, lnk text) returns void
language sql security definer set search_path = public as $$
  insert into notifications (user_id, type, title, body, link)
  select id, t, ttl, coalesce(bd, ''), coalesce(lnk, '') from profiles
  where status = 'approved' and role = 'admin';
$$;
revoke all on function public.notify_user(uuid, text, text, text, text) from public, anon, authenticated;
revoke all on function public.notify_members(uuid, text, text, text, text) from public, anon, authenticated;
revoke all on function public.notify_admins(text, text, text, text) from public, anon, authenticated;

-- 관리자가 전체 회원에게 보내는 알림
create or replace function public.admin_broadcast(p_title text, p_body text, p_link text default '') returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not public.is_admin() then raise exception '관리자만 보낼 수 있습니다.'; end if;
  perform public.notify_members(null, 'admin', p_title, p_body, p_link);
  get diagnostics n = row_count;
  return (select count(*) from profiles where status = 'approved');
end;
$$;
grant execute on function public.admin_broadcast(text, text, text) to authenticated;

-- 게시글 → 공지/경조사 알림
create or replace function public.on_post_created() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.category = 'notice' then
    perform public.notify_members(new.author_id, 'notice', '[공지] ' || new.title, left(new.body, 80), '/board/' || new.id);
  elsif new.category = 'family' then
    perform public.notify_members(new.author_id, 'family', '[경조사] ' || new.title, left(new.body, 80), '/board/' || new.id);
  end if;
  return new;
end;
$$;
drop trigger if exists on_post_created on public.posts;
create trigger on_post_created after insert on public.posts for each row execute function public.on_post_created();

-- 가입 신청 → 관리자, 승인/반려 → 본인
create or replace function public.on_profile_created() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'pending' then
    perform public.notify_admins('admin', '새 가입 신청', new.name || ' (' || coalesce(new.cohort::text, '?') || '기)', '/admin');
  end if;
  return new;
end;
$$;
drop trigger if exists on_profile_created on public.profiles;
create trigger on_profile_created after insert on public.profiles for each row execute function public.on_profile_created();

create or replace function public.on_profile_status() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status is distinct from old.status then
    if new.status = 'approved' and old.status = 'pending' then
      perform public.notify_user(new.id, 'signup', '가입이 승인되었습니다', '해군 OCS 동문수첩에 오신 것을 환영합니다.', '/');
    elsif new.status = 'rejected' and old.status = 'pending' then
      perform public.notify_user(new.id, 'signup', '가입이 반려되었습니다', '동문회 사무국에 문의해 주세요.', '/');
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists on_profile_status on public.profiles;
create trigger on_profile_status after update of status on public.profiles for each row execute function public.on_profile_status();

-- 비즈니스 등록·수정 → 관리자, 승인/반려 → 본인
create or replace function public.on_business_change() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' or (new.status = 'pending' and old.status is distinct from 'pending') then
    perform public.notify_admins('admin', '비즈니스 등록 심사 요청', new.name || ' · ' || new.owner_name, '/admin');
  end if;
  if tg_op = 'UPDATE' and new.status is distinct from old.status then
    if new.status = 'approved' then
      perform public.notify_user(new.owner_id, 'business', '비즈니스 등록이 승인되었습니다', new.name, '/business/' || new.id);
    elsif new.status = 'rejected' then
      perform public.notify_user(new.owner_id, 'business', '비즈니스 등록이 반려되었습니다',
        new.name || case when new.reject_reason <> '' then ' · 사유: ' || new.reject_reason else '' end, '/business/' || new.id);
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists on_business_change on public.businesses;
create trigger on_business_change after insert or update on public.businesses for each row execute function public.on_business_change();

-- 알림 → 푸시 발송 (푸시를 켠 회원 중 기기가 등록된 경우만)
create or replace function public.on_notification_created() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from profiles p join push_subscriptions s on s.user_id = p.id where p.id = new.user_id and p.push_enabled) then
    perform public.call_function('send-push', jsonb_build_object('notification_id', new.id));
  end if;
  return new;
end;
$$;
drop trigger if exists on_notification_created on public.notifications;
create trigger on_notification_created after insert on public.notifications for each row execute function public.on_notification_created();

-- 오래된 알림 정리 (매일 새벽 4시, 90일 지난 것)
select cron.unschedule('cleanup-notifications') where exists (select 1 from cron.job where jobname = 'cleanup-notifications');
select cron.schedule('cleanup-notifications', '0 19 * * *', $$ delete from public.notifications where created_at < now() - interval '90 days' $$);
