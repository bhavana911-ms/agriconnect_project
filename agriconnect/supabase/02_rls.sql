-- =====================================================================
-- AGRICONNECT  |  02_rls.sql  |  Row Level Security, grants, storage, realtime
-- Run SECOND. Safe to re-run.
--
-- Idea: the browser only has the "anon/authenticated" key. RLS decides which ROWS
-- each logged-in user may see. Tables that hold business data (orders, payments...)
-- have NO insert/update/delete policies, so they can ONLY be changed through the
-- SECURITY DEFINER functions in 03_functions.sql (place_order, update_order_status...).
-- =====================================================================

-- ---------- 1. Enable RLS everywhere ---------------------------------
alter table public.profiles         enable row level security;
alter table public.farmers          enable row level security;
alter table public.customers        enable row level security;
alter table public.pickup_hubs      enable row level security;
alter table public.crop_categories  enable row level security;
alter table public.crops            enable row level security;
alter table public.campaigns        enable row level security;
alter table public.orders           enable row level security;
alter table public.order_items      enable row level security;
alter table public.payments         enable row level security;
alter table public.settlements      enable row level security;
alter table public.dispatch_records enable row level security;
alter table public.pickup_records   enable row level security;
alter table public.notifications    enable row level security;
alter table public.reviews          enable row level security;

-- ---------- 2. Table privileges (second lock, on top of RLS) ----------
revoke all on all tables in schema public from anon;
revoke insert, update, delete, truncate on all tables in schema public from authenticated;

grant select on public.crop_categories to anon;            -- public lookup data (used by the connection test)

grant insert, update, delete on public.crops     to authenticated;
grant insert, update, delete on public.campaigns to authenticated;
grant delete on public.notifications             to authenticated;

-- Column-level UPDATE: users can edit their details but NOT role, ratings, ids, etc.
grant update (full_name, phone)                                   on public.profiles    to authenticated;
grant update (farm_address, lat, lng, max_delivery_km)            on public.farmers     to authenticated;
grant update (address, lat, lng, preferred_hub_id)                on public.customers   to authenticated;
grant update (store_name, owner_name, phone, address, lat, lng,
              pickup_facility, is_active)                         on public.pickup_hubs to authenticated;
grant update (is_read)                                            on public.notifications to authenticated;

-- ---------- 3. Policies ----------------------------------------------
-- profiles: private to the owner
drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles for select to authenticated
  using (id = (select auth.uid()));
drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- farmers: any logged-in user can see farmer name/farm/rating (needed for marketplace); only owner edits
drop policy if exists farmers_select_all on public.farmers;
create policy farmers_select_all on public.farmers for select to authenticated using (true);
drop policy if exists farmers_update_own on public.farmers;
create policy farmers_update_own on public.farmers for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- customers: strictly private
drop policy if exists customers_select_own on public.customers;
create policy customers_select_own on public.customers for select to authenticated
  using (id = (select auth.uid()));
drop policy if exists customers_update_own on public.customers;
create policy customers_update_own on public.customers for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- pickup hubs: active hubs are public to logged-in users; owner always sees/edits own
drop policy if exists hubs_select on public.pickup_hubs;
create policy hubs_select on public.pickup_hubs for select to authenticated
  using (is_active or owner_id = (select auth.uid()));
drop policy if exists hubs_update_own on public.pickup_hubs;
create policy hubs_update_own on public.pickup_hubs for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

-- categories: read-only for everyone
drop policy if exists categories_select on public.crop_categories;
create policy categories_select on public.crop_categories for select to anon, authenticated using (true);

-- crops: everyone sees active listings; a farmer sees/edits/deletes ONLY their own
drop policy if exists crops_select on public.crops;
create policy crops_select on public.crops for select to authenticated
  using (is_active or farmer_id = (select auth.uid()));
drop policy if exists crops_insert_own on public.crops;
create policy crops_insert_own on public.crops for insert to authenticated
  with check (farmer_id = (select auth.uid()));
drop policy if exists crops_update_own on public.crops;
create policy crops_update_own on public.crops for update to authenticated
  using (farmer_id = (select auth.uid())) with check (farmer_id = (select auth.uid()));
drop policy if exists crops_delete_own on public.crops;
create policy crops_delete_own on public.crops for delete to authenticated
  using (farmer_id = (select auth.uid()));

-- campaigns
drop policy if exists campaigns_select on public.campaigns;
create policy campaigns_select on public.campaigns for select to authenticated using (true);
drop policy if exists campaigns_insert_own on public.campaigns;
create policy campaigns_insert_own on public.campaigns for insert to authenticated
  with check (farmer_id = (select auth.uid()));
drop policy if exists campaigns_update_own on public.campaigns;
create policy campaigns_update_own on public.campaigns for update to authenticated
  using (farmer_id = (select auth.uid())) with check (farmer_id = (select auth.uid()));
drop policy if exists campaigns_delete_own on public.campaigns;
create policy campaigns_delete_own on public.campaigns for delete to authenticated
  using (farmer_id = (select auth.uid()));

-- orders: visible to the customer who placed it, the farmer who fulfils it, and the hub owner. READ-ONLY from the browser.
drop policy if exists orders_select on public.orders;
create policy orders_select on public.orders for select to authenticated
  using (
    customer_id = (select auth.uid())
    or farmer_id = (select auth.uid())
    or exists (select 1 from public.pickup_hubs h where h.id = orders.hub_id and h.owner_id = (select auth.uid()))
  );

-- order_items / payments / pickup_records: visible if the parent order is visible (inherits orders RLS)
drop policy if exists items_select on public.order_items;
create policy items_select on public.order_items for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_items.order_id));
drop policy if exists payments_select on public.payments;
create policy payments_select on public.payments for select to authenticated
  using (exists (select 1 from public.orders o where o.id = payments.order_id));
drop policy if exists pickups_select on public.pickup_records;
create policy pickups_select on public.pickup_records for select to authenticated
  using (exists (select 1 from public.orders o where o.id = pickup_records.order_id));

-- settlements: money split is only for the farmer and the hub involved (not the customer)
drop policy if exists settlements_select on public.settlements;
create policy settlements_select on public.settlements for select to authenticated
  using (
    farmer_id = (select auth.uid())
    or exists (select 1 from public.pickup_hubs h where h.id = settlements.hub_id and h.owner_id = (select auth.uid()))
  );

-- dispatch records: the farmer and the receiving hub
drop policy if exists dispatch_select on public.dispatch_records;
create policy dispatch_select on public.dispatch_records for select to authenticated
  using (
    farmer_id = (select auth.uid())
    or exists (select 1 from public.pickup_hubs h where h.id = dispatch_records.hub_id and h.owner_id = (select auth.uid()))
  );

-- notifications: only the recipient
drop policy if exists notif_select_own on public.notifications;
create policy notif_select_own on public.notifications for select to authenticated
  using (user_id = (select auth.uid()));
drop policy if exists notif_update_own on public.notifications;
create policy notif_update_own on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists notif_delete_own on public.notifications;
create policy notif_delete_own on public.notifications for delete to authenticated
  using (user_id = (select auth.uid()));

-- reviews: public to logged-in users (written only via submit_review())
drop policy if exists reviews_select on public.reviews;
create policy reviews_select on public.reviews for select to authenticated using (true);

-- ---------- 4. Storage bucket for crop photos ------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('crop-images', 'crop-images', true, 2097152, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Files must live in a folder named after the uploader's user id: crop-images/<uid>/photo.jpg
drop policy if exists "crop images public read" on storage.objects;
create policy "crop images public read" on storage.objects for select
  using (bucket_id = 'crop-images');

drop policy if exists "farmers upload own crop images" on storage.objects;
create policy "farmers upload own crop images" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'crop-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (select 1 from public.farmers f where f.id = (select auth.uid()))
  );

drop policy if exists "farmers update own crop images" on storage.objects;
create policy "farmers update own crop images" on storage.objects for update to authenticated
  using (bucket_id = 'crop-images' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "farmers delete own crop images" on storage.objects;
create policy "farmers delete own crop images" on storage.objects for delete to authenticated
  using (bucket_id = 'crop-images' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ---------- 5. Realtime ----------------------------------------------
-- Realtime respects the RLS policies above: each user only receives rows they can SELECT.
do $$
declare t text;
begin
  foreach t in array array['orders','order_items','notifications','crops','dispatch_records','pickup_records'] loop
    if not exists (select 1 from pg_publication_tables
                   where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
