-- =====================================================================
-- AGRICONNECT  |  01_schema.sql  |  Tables, constraints, indexes
-- Run this FIRST in Supabase -> SQL Editor.
--
-- DEV RESET (optional, deletes ALL app data!). Uncomment only if you need to start over:
-- drop table if exists reviews, pickup_records, dispatch_records, settlements, payments,
--   order_items, orders, campaigns, crops, crop_categories, notifications,
--   customers, pickup_hubs, farmers, profiles cascade;
-- =====================================================================

-- ---------- Users ----------------------------------------------------
-- Supabase Auth keeps email + hashed password in auth.users (we never store passwords).
-- 'profiles' holds one row per user with their role.
create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  role        text not null check (role in ('farmer','customer','hub')),
  full_name   text not null check (char_length(trim(full_name)) between 2 and 100),
  phone       text not null check (phone ~ '^\+?[0-9]{10,13}$'),
  created_at  timestamptz not null default now()
);

create table if not exists public.farmers (
  id               uuid primary key references public.profiles(id) on delete cascade,
  full_name        text not null,                       -- copy of profile name (publicly readable)
  farm_address     text not null,
  lat              double precision not null check (lat between -90 and 90),
  lng              double precision not null check (lng between -180 and 180),
  max_delivery_km  numeric(6,1) not null default 20 check (max_delivery_km > 0 and max_delivery_km <= 500),
  avg_rating       numeric(3,2) not null default 0,     -- maintained by trigger on reviews
  rating_count     integer not null default 0,
  created_at       timestamptz not null default now()
);

-- Hub partners (Kirana stores). One store per owner account.
create table if not exists public.pickup_hubs (
  id               uuid primary key default gen_random_uuid(),
  owner_id         uuid not null unique references public.profiles(id) on delete cascade,
  store_name       text not null check (char_length(trim(store_name)) >= 2),
  owner_name       text not null,
  phone            text not null,
  address          text not null,
  lat              double precision not null check (lat between -90 and 90),
  lng              double precision not null check (lng between -180 and 180),
  pickup_facility  text not null default 'Counter pickup',
  is_active        boolean not null default true,
  created_at       timestamptz not null default now()
);

create table if not exists public.customers (
  id                uuid primary key references public.profiles(id) on delete cascade,
  address           text,
  lat               double precision check (lat between -90 and 90),
  lng               double precision check (lng between -180 and 180),
  preferred_hub_id  uuid references public.pickup_hubs(id) on delete set null,
  created_at        timestamptz not null default now()
);

-- ---------- Crops ----------------------------------------------------
create table if not exists public.crop_categories (
  id    integer generated always as identity primary key,
  name  text not null unique
);

create table if not exists public.crops (
  id               uuid primary key default gen_random_uuid(),
  farmer_id        uuid not null references public.farmers(id) on delete cascade,
  category_id      integer references public.crop_categories(id),
  name             text not null check (char_length(trim(name)) >= 2),
  image_url        text,
  description      text check (char_length(description) <= 1000),
  harvest_date     date,
  freshness        text,
  is_organic       boolean not null default false,
  grade            text not null default 'A' check (grade in ('A','B','C')),
  price_per_kg     numeric(10,2) not null check (price_per_kg > 0),
  available_qty    numeric(10,2) not null check (available_qty >= 0),
  min_dispatch_qty numeric(10,2) not null default 0 check (min_dispatch_qty >= 0),
  max_delivery_km  numeric(6,1) check (max_delivery_km > 0 and max_delivery_km <= 500), -- null = use farmer's radius
  is_active        boolean not null default true,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

-- ---------- Campaigns (optional group-buy windows set by a farmer) ----
create table if not exists public.campaigns (
  id                    uuid primary key default gen_random_uuid(),
  farmer_id             uuid not null references public.farmers(id) on delete cascade,
  hub_id                uuid not null references public.pickup_hubs(id) on delete cascade,
  title                 text not null,
  delivery_date         date not null,
  dispatch_threshold_kg numeric(10,2) check (dispatch_threshold_kg > 0),  -- configurable, never hardcoded
  status                text not null default 'open' check (status in ('open','closed')),
  created_at            timestamptz not null default now(),
  unique (farmer_id, hub_id, delivery_date)
);

-- ---------- Orders ---------------------------------------------------
-- One checkout is split into ONE ORDER PER FARMER, so each farmer controls the
-- status of their own order. Orders from the same checkout share checkout_id and pickup_code.
create table if not exists public.orders (
  id             uuid primary key default gen_random_uuid(),
  checkout_id    uuid not null,
  customer_id    uuid not null references public.customers(id),
  customer_name  text not null,                         -- snapshot, so farmers/hubs can show it
  farmer_id      uuid not null references public.farmers(id),
  hub_id         uuid not null references public.pickup_hubs(id),
  campaign_id    uuid references public.campaigns(id) on delete set null,
  delivery_date  date not null,
  total_amount   numeric(12,2) not null default 0 check (total_amount >= 0),
  status         text not null default 'placed' check (status in
                   ('placed','confirmed','preparing','ready_for_dispatch','dispatched',
                    'received_at_hub','ready_for_pickup','collected','cancelled')),
  payment_status text not null default 'pending' check (payment_status in ('pending','paid','failed','refunded')),
  pickup_code    text not null check (pickup_code ~ '^[0-9]{6}$'),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create table if not exists public.order_items (
  id          uuid primary key default gen_random_uuid(),
  order_id    uuid not null references public.orders(id) on delete cascade,
  crop_id     uuid not null references public.crops(id) on delete restrict,
  crop_name   text not null,                            -- snapshot
  qty_kg      numeric(10,2) not null check (qty_kg > 0),
  unit_price  numeric(10,2) not null check (unit_price > 0),
  line_total  numeric(12,2) not null check (line_total > 0),
  unique (order_id, crop_id)                            -- prevents duplicate counting
);

-- ---------- Money (SIMULATED) ---------------------------------------
create table if not exists public.payments (
  id           uuid primary key default gen_random_uuid(),
  order_id     uuid not null unique references public.orders(id) on delete cascade,
  checkout_id  uuid not null,
  method       text not null check (method in ('upi','debit_card','credit_card')),
  amount       numeric(12,2) not null check (amount > 0),
  status       text not null check (status in ('paid','refunded','failed')),
  is_simulated boolean not null default true check (is_simulated = true),  -- demo only, no real money
  reference    text not null,
  created_at   timestamptz not null default now()
);

create table if not exists public.settlements (
  id             uuid primary key default gen_random_uuid(),
  order_id       uuid not null unique references public.orders(id) on delete cascade,
  farmer_id      uuid not null references public.farmers(id),
  hub_id         uuid not null references public.pickup_hubs(id),
  gross_amount   numeric(12,2) not null,
  farmer_share   numeric(12,2) not null,                -- 90%
  hub_commission numeric(12,2) not null,                -- 10%
  status         text not null default 'pending' check (status in ('pending','settled','cancelled')),
  is_simulated   boolean not null default true check (is_simulated = true),
  created_at     timestamptz not null default now(),
  check (farmer_share + hub_commission = gross_amount)
);

-- ---------- Logistics ------------------------------------------------
create table if not exists public.dispatch_records (
  id            uuid primary key default gen_random_uuid(),
  farmer_id     uuid not null references public.farmers(id),
  hub_id        uuid not null references public.pickup_hubs(id),
  delivery_date date not null,
  total_kg      numeric(12,2) not null default 0,
  status        text not null default 'dispatched' check (status in ('dispatched','received')),
  dispatched_at timestamptz,
  received_at   timestamptz,
  unique (farmer_id, hub_id, delivery_date)
);

create table if not exists public.pickup_records (
  id           uuid primary key default gen_random_uuid(),
  order_id     uuid not null unique references public.orders(id) on delete cascade,  -- UNIQUE = no double pickup
  confirmed_by uuid not null references public.profiles(id),
  collected_at timestamptz not null default now()
);

-- ---------- Notifications and reviews --------------------------------
create table if not exists public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  type       text not null,
  title      text not null,
  body       text,
  payload    jsonb not null default '{}'::jsonb,
  is_read    boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.reviews (
  id             uuid primary key default gen_random_uuid(),
  order_item_id  uuid not null unique references public.order_items(id) on delete cascade, -- one review per purchase
  customer_id    uuid not null references public.customers(id),
  customer_name  text not null,
  farmer_id      uuid not null references public.farmers(id),
  crop_name      text not null,
  purchase_date  date not null,
  rating         integer not null check (rating between 1 and 5),
  comment        text check (char_length(comment) <= 1000),
  created_at     timestamptz not null default now()
);

-- ---------- Indexes --------------------------------------------------
create index if not exists idx_crops_farmer        on public.crops(farmer_id);
create index if not exists idx_crops_category      on public.crops(category_id);
create index if not exists idx_crops_active        on public.crops(is_active, available_qty);
create index if not exists idx_orders_farmer_date  on public.orders(farmer_id, delivery_date);
create index if not exists idx_orders_hub_date     on public.orders(hub_id, delivery_date);
create index if not exists idx_orders_customer     on public.orders(customer_id, created_at desc);
create index if not exists idx_items_order         on public.order_items(order_id);
create index if not exists idx_items_crop          on public.order_items(crop_id);
create index if not exists idx_notif_user          on public.notifications(user_id, is_read, created_at desc);
create index if not exists idx_reviews_farmer      on public.reviews(farmer_id);
