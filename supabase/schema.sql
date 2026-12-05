-- Bake Hugs — run in Supabase SQL editor (Dashboard → SQL → New query).
-- Then: Authentication → Providers → Google → enable, paste Google OAuth client id/secret.
-- Add redirect URL: https://<your-domain>/auth/callback  (and http://localhost:3000/auth/callback)

create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  full_name text,
  phone text,
  address text,
  pin text,
  role text not null default 'customer' check (role in ('customer','admin')),
  created_at timestamptz default now()
);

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
  created_at timestamptz default now()
);

create table if not exists public.order_events (
  id bigserial primary key,
  code text references public.orders(code) on delete cascade,
  status text not null,
  at timestamptz default now()
);

-- Auto-create profile on signup (Google fills full_name)
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name) values (new.id, new.raw_user_meta_data->>'full_name')
  on conflict do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from profiles where id = auth.uid() and role = 'admin')
$$;

-- RLS
alter table public.profiles enable row level security;
alter table public.orders enable row level security;
alter table public.order_events enable row level security;

drop policy if exists "own profile" on public.profiles;
create policy "own profile" on public.profiles for all using (id = auth.uid() or public.is_admin()) with check (id = auth.uid() or public.is_admin());

drop policy if exists "own orders" on public.orders;
create policy "own orders" on public.orders for select using (user_id = auth.uid() or public.is_admin());
drop policy if exists "admin updates orders" on public.orders;
create policy "admin updates orders" on public.orders for update using (public.is_admin());

drop policy if exists "events readable by admin" on public.order_events;
create policy "events readable by admin" on public.order_events for all using (public.is_admin()) with check (public.is_admin());

-- Guests and users place orders through this function (no direct insert rights)
create or replace function public.place_order(p_code text, p_total int, p_items jsonb, p_customer jsonb, p_region text, p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into orders (code, user_id, total, items, customer, region)
  values (p_code, case when p_user = auth.uid() then p_user else null end, p_total, p_items, p_customer, p_region);
  insert into order_events (code, status) values (p_code, 'requested');
end $$;

-- Anyone with the order code can see its status (code is unguessable-ish; address hidden)
create or replace function public.track_order(p_code text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'code', o.code, 'status', o.status, 'paid', o.paid, 'total', o.total, 'items', o.items,
    'region', o.region, 'created_at', o.created_at,
    'customer', jsonb_build_object('name', o.customer->>'name', 'date', o.customer->>'date', 'pin', o.customer->>'pin'),
    'events', coalesce((select jsonb_agg(jsonb_build_object('status', e.status, 'at', e.at) order by e.at)
                        from order_events e where e.code = o.code), '[]'::jsonb))
  from orders o where o.code = p_code
$$;

-- Admin status change also logs an event
create or replace function public.set_order_status(p_code text, p_status text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  update orders set status = p_status where code = p_code;
  insert into order_events (code, status) values (p_code, p_status);
end $$;

-- Realtime for live tracking
alter publication supabase_realtime add table public.orders;

-- Make Rashi an admin after she signs in once with Google:
-- update public.profiles set role = 'admin' where id = (select id from auth.users where email = '<her email>');
