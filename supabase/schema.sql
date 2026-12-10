-- Bake Hugs database. Applied to the Supabase project "bake-hugs".
-- Re-runnable: safe to paste into Dashboard → SQL → New query.
-- Sign-in is email + password (Authentication → Sign In / Providers → Email).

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
-- Price list the database trusts. Keep in sync with src/lib/menu.ts:
--   npm run menu:sql   → paste the output into the SQL editor.
create table if not exists public.menu_items (
  slug text not null,
  variant text not null,
  name text not null,
  category text not null,
  storage text not null check (storage in ('shelf','fridge')),
  price int not null check (price > 0),
  active boolean not null default true,
  primary key (slug, variant)
);
alter table public.menu_items enable row level security;
drop policy if exists "menu is public" on public.menu_items;
create policy "menu is public" on public.menu_items for select to anon, authenticated using (true);
revoke insert, update, delete on public.menu_items from anon, authenticated;

-- Guests and users place orders through this (no direct insert rights).
-- The browser only says what and how many; prices, total and the order code are decided here.
drop function if exists public.place_order(text, int, jsonb, jsonb, text, uuid);
create or replace function public.place_order(p_items jsonb, p_customer jsonb, p_region text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_items jsonb := '[]'::jsonb;
  v_total int := 0;
  v_line jsonb;
  v_qty int;
  v_row public.menu_items;
  v_code text;
  v_alpha constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_bytes bytea;
  v_customer jsonb;
begin
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 30 then
    raise exception 'Your box is empty or too large.' using errcode = '22023';
  end if;

  for v_line in select * from jsonb_array_elements(p_items) loop
    v_qty := coalesce((v_line->>'qty')::int, 0);
    if v_qty < 1 or v_qty > 50 then raise exception 'Quantity must be between 1 and 50.' using errcode = '22023'; end if;
    select * into v_row from public.menu_items m
      where m.slug = v_line->>'slug' and m.variant = v_line->>'variant' and m.active;
    if not found then
      raise exception '% (%) is no longer on the menu.', coalesce(v_line->>'name', v_line->>'slug'), v_line->>'variant' using errcode = '22023';
    end if;
    v_items := v_items || jsonb_build_object('slug', v_row.slug, 'name', v_row.name, 'variant', v_row.variant, 'price', v_row.price, 'qty', v_qty);
    v_total := v_total + v_row.price * v_qty;
  end loop;

  v_customer := jsonb_strip_nulls(jsonb_build_object(
    'name', left(btrim(p_customer->>'name'), 80),
    'phone', left(btrim(p_customer->>'phone'), 20),
    'address', left(btrim(p_customer->>'address'), 300),
    'pin', btrim(p_customer->>'pin'),
    'date', btrim(p_customer->>'date'),
    'note', nullif(left(btrim(p_customer->>'note'), 300), '')));
  if length(coalesce(v_customer->>'name', '')) < 2 then raise exception 'Please add your name.' using errcode = '22023'; end if;
  if coalesce(v_customer->>'phone', '') !~ '^\+?[0-9][0-9 -]{8,18}$' then raise exception 'Please add a valid phone number.' using errcode = '22023'; end if;
  if length(coalesce(v_customer->>'address', '')) < 8 then raise exception 'Please add your full address.' using errcode = '22023'; end if;
  if coalesce(v_customer->>'pin', '') !~ '^[1-8][0-9]{5}$' then raise exception 'Please add a valid PIN code.' using errcode = '22023'; end if;
  if coalesce(v_customer->>'date', '') !~ '^\d{4}-\d{2}-\d{2}$' or (v_customer->>'date')::date < current_date then
    raise exception 'Please pick a delivery date from today onwards.' using errcode = '22023';
  end if;

  -- unguessable order code: BH- + 6 characters (no 0/O/1/I/L)
  loop
    v_bytes := extensions.gen_random_bytes(6);
    v_code := 'BH-';
    for i in 0..5 loop
      v_code := v_code || substr(v_alpha, (get_byte(v_bytes, i) % length(v_alpha)) + 1, 1);
    end loop;
    exit when not exists (select 1 from public.orders o where o.code = v_code);
  end loop;

  insert into public.orders (code, user_id, total, items, customer, region)
  values (v_code, (select auth.uid()), v_total, v_items, v_customer, left(p_region, 80));
  insert into public.order_events (code, status) values (v_code, 'requested');
  return jsonb_build_object('code', v_code, 'total', v_total, 'items', v_items);
end $$;
grant execute on function public.place_order(jsonb, jsonb, text) to anon, authenticated;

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


-- ─── Admins by email ───────────────────────────────────────────
-- Emails listed here get role 'admin' when they sign up or sign in. Not readable through the API.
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

-- ─── Admin rights need a confirmed email ──────────────────
-- With email + password sign-up anyone can register any address, so admin rights
-- only count once that address has been confirmed through the emailed link.
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists(
    select 1 from public.profiles p
    join auth.users u on u.id = p.id
    where p.id = (select auth.uid()) and p.role = 'admin' and u.email_confirmed_at is not null
  )
$$;
revoke execute on function public.is_admin() from anon, public;
grant execute on function public.is_admin() to authenticated;
