-- Spring App Store - database schema (run once in Supabase: SQL Editor -> New query -> Run)

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

create or replace function public.is_admin() returns boolean
language sql security definer stable set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false)
$$;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(nullif(new.raw_user_meta_data->>'display_name',''), split_part(new.email,'@',1)))
  on conflict do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

drop policy if exists "profiles read own or admin" on public.profiles;
create policy "profiles read own or admin" on public.profiles for select to authenticated using (id = auth.uid() or public.is_admin());
drop policy if exists "profiles update own" on public.profiles;
create policy "profiles update own" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
revoke update on public.profiles from authenticated;
grant update (display_name) on public.profiles to authenticated;   -- nobody can make themselves admin

create table if not exists public.apps (
  id text primary key check (id ~ '^[a-z0-9][a-z0-9-]{1,47}$'),
  developer_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  developer_name text not null,
  name text not null,
  tagline text not null default '',
  description text not null default '',
  category text not null default 'Utilities',
  version text not null default '1.0',
  requirements text not null default '',
  whats_new text not null default '',
  file_path text,            -- path inside the private "submissions" bucket
  file_name text,
  file_size bigint,
  external_url text,         -- alternative: direct link hosted elsewhere
  icon_path text,
  screenshot_paths jsonb not null default '[]',
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  reject_reason text,
  published jsonb,           -- snapshot of the version that is live on the site (set only by reviewers)
  reviewed_at timestamptz,
  reviewed_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.apps enable row level security;

-- Developers can never approve their own work: status/published/review fields are enforced here.
create or replace function public.apps_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.is_admin() then
    new.updated_at := now();
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.developer_id := auth.uid();
    new.status := 'pending'; new.published := null; new.reviewed_at := null; new.reviewed_by := null; new.reject_reason := null;
  else
    new.developer_id := old.developer_id;
    new.published := old.published; new.reviewed_at := old.reviewed_at; new.reviewed_by := old.reviewed_by;
    new.status := 'pending'; new.reject_reason := null;     -- every edit goes back to review
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists apps_guard_trg on public.apps;
create trigger apps_guard_trg before insert or update on public.apps for each row execute function public.apps_guard();

drop policy if exists "apps read own or admin" on public.apps;
create policy "apps read own or admin" on public.apps for select to authenticated using (developer_id = auth.uid() or public.is_admin());
drop policy if exists "apps insert own" on public.apps;
create policy "apps insert own" on public.apps for insert to authenticated with check (developer_id = auth.uid());
drop policy if exists "apps update own or admin" on public.apps;
create policy "apps update own or admin" on public.apps for update to authenticated using (developer_id = auth.uid() or public.is_admin());
drop policy if exists "apps delete own or admin" on public.apps;
create policy "apps delete own or admin" on public.apps for delete to authenticated using (developer_id = auth.uid() or public.is_admin());

-- Private storage for uploaded files (published copies are served from GitHub Pages after approval)
insert into storage.buckets (id, name, public) values ('submissions', 'submissions', false) on conflict (id) do nothing;

drop policy if exists "submissions insert own folder" on storage.objects;
create policy "submissions insert own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'submissions' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "submissions update own folder" on storage.objects;
create policy "submissions update own folder" on storage.objects for update to authenticated
  using (bucket_id = 'submissions' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "submissions read own or admin" on storage.objects;
create policy "submissions read own or admin" on storage.objects for select to authenticated
  using (bucket_id = 'submissions' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
drop policy if exists "submissions delete own or admin" on storage.objects;
create policy "submissions delete own or admin" on storage.objects for delete to authenticated
  using (bucket_id = 'submissions' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

-- Make yourself a reviewer (after creating your Spring ID on the site):
-- update public.profiles set is_admin = true where id = (select id from auth.users where email = 'YOUR@EMAIL');
