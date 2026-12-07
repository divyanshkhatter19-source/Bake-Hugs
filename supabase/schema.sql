-- Bake Hugs database. Applied to the Supabase project "bake-hugs".
-- Re-runnable: safe to paste into Dashboard → SQL → New query.
-- Sign-in is with Google (Authentication → Sign In / Providers → Google).

-- ─── Tables ────────────────────────────────────────────────────────────
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  full_name text,
  phone text,
  email text,
  address text,
  city text,
  pin text,
  role text not null default 'customer' check (role in ('customer','admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.profiles add column if not exists email text;
alter table public.profiles add column if not exists city text;
alter table public.profiles add column if not exists updated_at timestamptz not null default now();

create table if not exists public.orders (
  code text primary key,
  user_id uuid references auth.users on delete set null,
  status text not null default 'requested'
    check (status in ('requested','confirmed','baking','packed','shipped','delivered','cancelled')),
  paid boolean not null default false,
  total int not null,
  items jsonb not null,
  customer jsonb not null,
  region text,
  created_at timestamptz not null default now()
);
create index if not exists orders_user_id_idx on public.orders (user_id);

create table if not exists public.order_events (
  id bigserial primary key,
  code text references public.orders(code) on delete cascade,
  status text not null,
  at timestamptz not null default now()
);
create index if not exists order_events_code_idx on public.order_events (code);

-- ─── Profile auto-create on sign-up (phone comes from the OTP login) ────
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name, phone, email)
  values (new.id, new.raw_user_meta_data->>'full_name',
          case when new.phone is not null and new.phone <> '' then '+' || ltrim(new.phone, '+') end,
          nullif(new.email, ''))
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;
drop trigger if exists profiles_touch on public.profiles;
create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.profiles where id = (select auth.uid()) and role = 'admin')
$$;

-- ─── Row level security ────────────────────────────────────────────────
alter table public.profiles enable row level security;
alter table public.orders enable row level security;
alter table public.order_events enable row level security;

drop policy if exists "own profile" on public.profiles;
drop policy if exists "read own profile" on public.profiles;
drop policy if exists "update own profile" on public.profiles;
create policy "read own profile" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or public.is_admin());
create policy "update own profile" on public.profiles for update to authenticated
  using (id = (select auth.uid()) or public.is_admin())
  with check (id = (select auth.uid()) or public.is_admin());

-- Customers may edit their details but never their role (rows are created by the trigger).
revoke insert, update, delete on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (full_name, phone, email, address, city, pin) on public.profiles to authenticated;

drop policy if exists "own orders" on public.orders;
create policy "own orders" on public.orders for select to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());
drop policy if exists "admin updates orders" on public.orders;
create policy "admin updates orders" on public.orders for update to authenticated
  using (public.is_admin());

drop policy if exists "events readable by admin" on public.order_events;
create policy "events readable by admin" on public.order_events for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ─── Functions the site calls ──────────────────────────────────────────
-- Guests and users place orders through this (no direct insert rights).
create or replace function public.place_order(p_code text, p_total int, p_items jsonb, p_customer jsonb, p_region text, p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into public.orders (code, user_id, total, items, customer, region)
  values (p_code, case when p_user = (select auth.uid()) then p_user else null end, p_total, p_items, p_customer, p_region);
  insert into public.order_events (code, status) values (p_code, 'requested');
end $$;

-- Anyone with the order code can see its status (address and phone hidden).
create or replace function public.track_order(p_code text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'code', o.code, 'status', o.status, 'paid', o.paid, 'total', o.total, 'items', o.items,
    'region', o.region, 'created_at', o.created_at,
    'customer', jsonb_build_object('name', o.customer->>'name', 'date', o.customer->>'date', 'pin', o.customer->>'pin'),
    'events', coalesce((select jsonb_agg(jsonb_build_object('status', e.status, 'at', e.at) order by e.at)
                        from public.order_events e where e.code = o.code), '[]'::jsonb))
  from public.orders o where o.code = p_code
$$;

-- Admin status change also logs an event.
create or replace function public.set_order_status(p_code text, p_status text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  update public.orders set status = p_status where code = p_code;
  insert into public.order_events (code, status) values (p_code, p_status);
end $$;

-- Only signed-in users can call the admin helpers (each checks is_admin itself).
revoke execute on function public.set_order_status(text, text) from public, anon;
grant execute on function public.set_order_status(text, text) to authenticated;
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;
revoke execute on function public.handle_new_user() from anon, authenticated, public;

-- Realtime for live tracking on the kitchen dashboard.
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'orders') then
    alter publication supabase_realtime add table public.orders;
  end if;
end $$;


-- ─── Admins by Google email ───────────────────────────────────────────
-- Emails listed here get role 'admin' when they sign in with Google. Not readable through the API.
create table if not exists public.admin_emails (
  email text primary key check (email = lower(email) and email like '%@%'),
  note text
);
alter table public.admin_emails enable row level security;
revoke all on public.admin_emails from anon, authenticated;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare e text := lower(nullif(new.email, ''));
begin
  insert into public.profiles (id, full_name, email, role)
  values (new.id,
          coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'),
          e,
          case when exists (select 1 from public.admin_emails a where a.email = e) then 'admin' else 'customer' end)
  on conflict (id) do nothing;
  return new;
end $$;
revoke execute on function public.handle_new_user() from anon, authenticated, public;

-- Adding an email later promotes that account straight away if it already signed in.
create or replace function public.promote_admin_email() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles p set role = 'admin'
  from auth.users u where u.id = p.id and lower(u.email) = new.email;
  return new;
end $$;
revoke execute on function public.promote_admin_email() from anon, authenticated, public;
drop trigger if exists admin_emails_promote on public.admin_emails;
create trigger admin_emails_promote after insert on public.admin_emails
  for each row execute function public.promote_admin_email();

drop table if exists public.admin_phones;

-- To make someone an admin: insert into public.admin_emails (email) values ('name@gmail.com');
