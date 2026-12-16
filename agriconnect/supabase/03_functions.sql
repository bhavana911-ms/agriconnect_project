-- =====================================================================
-- AGRICONNECT  |  03_functions.sql  |  Triggers, business logic (RPC), views
-- Run THIRD. Safe to re-run (create or replace).
--
-- Anything that must be correct (stock, money split, status rules, pickup) lives HERE,
-- inside Postgres transactions, not in React.
-- Browser calls these with:  supabase.rpc('place_order', { ... })
-- =====================================================================

-- ---------- A. Small helpers -----------------------------------------
create or replace function public.today_ist() returns date
language sql stable as $$ select (now() at time zone 'Asia/Kolkata')::date $$;

-- 5.00 -> '5', 10.50 -> '10.5'
create or replace function public.fmt_kg(n numeric) returns text
language sql immutable as $$
  select case when n::text like '%.%' then regexp_replace(n::text, '\.?0+$', '') else n::text end
$$;

create or replace function public.order_status_rank(s text) returns integer
language sql immutable as $$
  select case s when 'placed' then 1 when 'confirmed' then 2 when 'preparing' then 3
                when 'ready_for_dispatch' then 4 when 'dispatched' then 5 when 'received_at_hub' then 6
                when 'ready_for_pickup' then 7 when 'collected' then 8 else 0 end
$$;

create or replace function public.status_label(s text) returns text
language sql immutable as $$
  select case s when 'placed' then 'Order Placed' when 'confirmed' then 'Order Confirmed'
                when 'preparing' then 'Preparing' when 'ready_for_dispatch' then 'Ready for Dispatch'
                when 'dispatched' then 'Dispatched' when 'received_at_hub' then 'Received at Hub'
                when 'ready_for_pickup' then 'Ready for Pickup' when 'collected' then 'Collected by Customer'
                when 'cancelled' then 'Cancelled' else s end
$$;

-- Straight-line (great-circle) distance in km between two lat/lng points.
create or replace function public.haversine_km(lat1 double precision, lng1 double precision,
                                               lat2 double precision, lng2 double precision)
returns double precision language sql immutable as $$
  select case when lat1 is null or lng1 is null or lat2 is null or lng2 is null then null
    else 6371 * 2 * asin(sqrt(least(1.0,
           power(sin(radians(lat2 - lat1) / 2), 2) +
           cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2)))) end
$$;

create or replace function public.order_items_text(p_order_id uuid) returns text
language sql stable as $$
  select string_agg(public.fmt_kg(oi.qty_kg) || ' kg ' || oi.crop_name, ', ' order by oi.crop_name)
  from public.order_items oi where oi.order_id = p_order_id
$$;

-- Internal only (not callable from the browser): writes a notification row.
create or replace function public.push_notification(p_user uuid, p_type text, p_title text,
                                                    p_body text, p_payload jsonb default '{}'::jsonb)
returns void language sql security definer set search_path = public as $$
  insert into public.notifications (user_id, type, title, body, payload)
  values (p_user, p_type, p_title, p_body, coalesce(p_payload, '{}'::jsonb));
$$;
revoke all on function public.push_notification(uuid, text, text, text, jsonb) from public, anon, authenticated;

-- ---------- B. Triggers ----------------------------------------------
create or replace function public.set_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at = now(); return new; end $$;

drop trigger if exists trg_crops_updated on public.crops;
create trigger trg_crops_updated before update on public.crops
  for each row execute function public.set_updated_at();
drop trigger if exists trg_orders_updated on public.orders;
create trigger trg_orders_updated before update on public.orders
  for each row execute function public.set_updated_at();

-- On sign-up: build the profile + role row from the metadata sent by supabase.auth.signUp().
-- Role can only be farmer / customer / hub (there is no way to self-register as an admin).
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  m        jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_role   text  := m->>'role';
  v_name   text  := nullif(trim(m->>'full_name'), '');
  v_phone  text  := nullif(regexp_replace(coalesce(m->>'phone', ''), '[\s-]', '', 'g'), '');
begin
  if v_role is null or v_role not in ('farmer','customer','hub') then
    raise exception 'Invalid or missing role';
  end if;

  insert into public.profiles (id, role, full_name, phone) values (new.id, v_role, v_name, v_phone);

  if v_role = 'farmer' then
    insert into public.farmers (id, full_name, farm_address, lat, lng, max_delivery_km)
    values (new.id, v_name, m->>'farm_address',
            nullif(m->>'lat','')::double precision, nullif(m->>'lng','')::double precision,
            coalesce(nullif(m->>'max_delivery_km','')::numeric, 20));
  elsif v_role = 'customer' then
    insert into public.customers (id, address, lat, lng)
    values (new.id, nullif(m->>'address',''),
            nullif(m->>'lat','')::double precision, nullif(m->>'lng','')::double precision);
  else
    insert into public.pickup_hubs (owner_id, store_name, owner_name, phone, address, lat, lng, pickup_facility)
    values (new.id, m->>'store_name', coalesce(nullif(trim(m->>'owner_name'),''), v_name), v_phone,
            m->>'address', nullif(m->>'lat','')::double precision, nullif(m->>'lng','')::double precision,
            coalesce(nullif(m->>'pickup_facility',''), 'Counter pickup'));
  end if;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Keep farmers.full_name in sync when the profile name changes.
create or replace function public.sync_farmer_name() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.farmers set full_name = new.full_name where id = new.id;
  return new;
end $$;
drop trigger if exists trg_sync_farmer_name on public.profiles;
create trigger trg_sync_farmer_name after update of full_name on public.profiles
  for each row execute function public.sync_farmer_name();

-- Farmer rating is recalculated from the reviews table every time a review changes.
create or replace function public.refresh_farmer_rating() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_farmer uuid := coalesce(new.farmer_id, old.farmer_id);
begin
  update public.farmers f set
    avg_rating   = coalesce((select round(avg(r.rating)::numeric, 2) from public.reviews r where r.farmer_id = v_farmer), 0),
    rating_count = (select count(*) from public.reviews r where r.farmer_id = v_farmer)
  where f.id = v_farmer;
  return null;
end $$;
drop trigger if exists trg_reviews_rating on public.reviews;
create trigger trg_reviews_rating after insert or update or delete on public.reviews
  for each row execute function public.refresh_farmer_rating();

-- ---------- C. Location / discovery ----------------------------------
-- Hubs near a point, sorted by STRAIGHT-LINE distance (the app labels it that way).
create or replace function public.nearby_hubs(p_lat double precision, p_lng double precision,
                                              p_radius_km double precision default 25)
returns table (hub_id uuid, store_name text, owner_name text, address text, phone text,
               pickup_facility text, lat double precision, lng double precision,
               distance_km double precision)
language sql stable as $$
  select * from (
    select h.id, h.store_name, h.owner_name, h.address, h.phone, h.pickup_facility, h.lat, h.lng,
           public.haversine_km(p_lat, p_lng, h.lat, h.lng) as distance_km
    from public.pickup_hubs h where h.is_active
  ) t
  where t.distance_km <= p_radius_km
  order by t.distance_km
$$;

-- Hubs the logged-in farmer can deliver to (inside their delivery radius).
create or replace function public.hubs_for_farmer()
returns table (hub_id uuid, store_name text, address text, distance_km double precision)
language sql stable as $$
  select h.id, h.store_name, h.address, public.haversine_km(f.lat, f.lng, h.lat, h.lng)
  from public.farmers f cross join public.pickup_hubs h
  where f.id = auth.uid() and h.is_active
    and public.haversine_km(f.lat, f.lng, h.lat, h.lng) <= f.max_delivery_km
  order by 4
$$;

-- Farmers able to serve a given hub.
create or replace function public.farmers_for_hub(p_hub_id uuid)
returns table (farmer_id uuid, farmer_name text, farm_address text, avg_rating numeric,
               rating_count integer, distance_km double precision)
language sql stable as $$
  select f.id, f.full_name, f.farm_address, f.avg_rating, f.rating_count,
         public.haversine_km(f.lat, f.lng, h.lat, h.lng)
  from public.farmers f join public.pickup_hubs h on h.id = p_hub_id and h.is_active
  where public.haversine_km(f.lat, f.lng, h.lat, h.lng) <= f.max_delivery_km
  order by 6
$$;

-- Marketplace: ONLY active, in-stock crops whose farmer can reach the selected hub
-- (crop radius, capped by the farmer's own radius). Search/sort/filter happen in the app.
create or replace function public.marketplace_crops(p_hub_id uuid)
returns table (crop_id uuid, farmer_id uuid, farmer_name text, farm_address text,
               farmer_rating numeric, farmer_rating_count integer,
               category_id integer, category_name text, crop_name text, image_url text,
               description text, harvest_date date, freshness text, is_organic boolean,
               grade text, price_per_kg numeric, available_qty numeric, min_dispatch_qty numeric,
               farm_to_hub_km double precision)
language sql stable as $$
  select c.id, c.farmer_id, f.full_name, f.farm_address, f.avg_rating, f.rating_count,
         c.category_id, cat.name, c.name, c.image_url, c.description, c.harvest_date, c.freshness,
         c.is_organic, c.grade, c.price_per_kg, c.available_qty, c.min_dispatch_qty, d.km
  from public.crops c
  join public.farmers f on f.id = c.farmer_id
  join public.pickup_hubs h on h.id = p_hub_id and h.is_active
  left join public.crop_categories cat on cat.id = c.category_id
  cross join lateral (select public.haversine_km(f.lat, f.lng, h.lat, h.lng) as km) d
  where c.is_active and c.available_qty > 0
    and d.km <= least(coalesce(c.max_delivery_km, f.max_delivery_km), f.max_delivery_km)
  order by c.created_at desc
$$;

-- ---------- D. ORDER PLACEMENT (one atomic transaction) --------------
-- p_items example: [{"crop_id":"<uuid>","qty_kg":5}, {"crop_id":"<uuid>","qty_kg":2.5}]
-- Steps: validate -> lock crop rows -> check stock + delivery radius -> split per farmer ->
-- create orders/items -> reduce stock -> simulated payment -> 90/10 settlement -> notify farmer.
-- If ANYTHING fails, everything is rolled back.
create or replace function public.place_order(p_hub_id uuid, p_items jsonb,
                                              p_payment_method text, p_delivery_date date default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_uid       uuid := auth.uid();
  v_cust_name text;
  v_hub       public.pickup_hubs%rowtype;
  v_farmer    public.farmers%rowtype;
  v_date      date := coalesce(p_delivery_date, public.today_ist() + 1);
  v_cart      jsonb;
  v_cart_len  integer;
  v_row       record;
  v_found     integer := 0;
  v_dist      double precision;
  v_radius    numeric;
  v_checkout  uuid := gen_random_uuid();
  v_code      text := lpad((floor(random() * 1000000))::int::text, 6, '0');
  v_farmer_id uuid;
  v_campaign  uuid;
  v_order_id  uuid;
  v_total     numeric;
  v_share     numeric;
  v_grand     numeric := 0;
  v_order_ids uuid[] := '{}';
begin
  if v_uid is null then raise exception 'Please log in first'; end if;

  select p.full_name into v_cust_name
  from public.profiles p join public.customers c on c.id = p.id
  where p.id = v_uid and p.role = 'customer';
  if v_cust_name is null then raise exception 'Only customers can place orders'; end if;

  if p_payment_method is null or p_payment_method not in ('upi','debit_card','credit_card') then
    raise exception 'Choose a valid demo payment method';
  end if;
  if v_date < public.today_ist() or v_date > public.today_ist() + 14 then
    raise exception 'Delivery date must be within the next 14 days';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Your cart is empty';
  end if;
  if jsonb_array_length(p_items) > 50 then raise exception 'Too many items in one order'; end if;

  select * into v_hub from public.pickup_hubs where id = p_hub_id and is_active;
  if not found then raise exception 'Pickup hub not found or not active'; end if;

  -- Merge duplicate crop lines, round to 2 decimals
  select coalesce(jsonb_agg(jsonb_build_object('crop_id', s.crop_id, 'qty', s.qty) order by s.crop_id), '[]'::jsonb)
    into v_cart
  from (select (e->>'crop_id')::uuid as crop_id, sum(round((e->>'qty_kg')::numeric, 2)) as qty
        from jsonb_array_elements(p_items) e group by 1) s;
  v_cart_len := jsonb_array_length(v_cart);

  if exists (select 1 from jsonb_array_elements(v_cart) e where coalesce((e->>'qty')::numeric, 0) <= 0) then
    raise exception 'Every quantity must be greater than zero';
  end if;

  -- Lock the crop rows (sorted by id to avoid deadlocks) and validate stock + delivery radius
  for v_row in
    select cr.id, cr.farmer_id, cr.name, cr.available_qty, cr.is_active, cr.max_delivery_km, cart.qty
    from (select (e->>'crop_id')::uuid as crop_id, (e->>'qty')::numeric as qty
          from jsonb_array_elements(v_cart) e) cart
    join public.crops cr on cr.id = cart.crop_id
    order by cr.id
    for update of cr
  loop
    v_found := v_found + 1;
    if not v_row.is_active then
      raise exception '% is no longer available', v_row.name;
    end if;
    if v_row.available_qty < v_row.qty then
      raise exception 'Only % kg of % is left in stock', public.fmt_kg(v_row.available_qty), v_row.name;
    end if;
    select * into v_farmer from public.farmers where id = v_row.farmer_id;
    v_dist   := public.haversine_km(v_farmer.lat, v_farmer.lng, v_hub.lat, v_hub.lng);
    v_radius := least(coalesce(v_row.max_delivery_km, v_farmer.max_delivery_km), v_farmer.max_delivery_km);
    if v_dist is null or v_dist > v_radius then
      raise exception '% (by %) cannot be delivered to this pickup hub', v_row.name, v_farmer.full_name;
    end if;
  end loop;
  if v_found <> v_cart_len then
    raise exception 'One or more crops in your cart no longer exist';
  end if;

  -- One order per farmer
  for v_farmer_id in
    select distinct cr.farmer_id
    from (select (e->>'crop_id')::uuid as crop_id from jsonb_array_elements(v_cart) e) cart
    join public.crops cr on cr.id = cart.crop_id
    order by 1
  loop
    -- Attach to this farmer's open campaign for that hub + date, if one exists
    select cp.id into v_campaign from public.campaigns cp
    where cp.farmer_id = v_farmer_id and cp.hub_id = p_hub_id
      and cp.delivery_date = v_date and cp.status = 'open';

    insert into public.orders (checkout_id, customer_id, customer_name, farmer_id, hub_id, campaign_id,
                               delivery_date, status, payment_status, pickup_code)
    values (v_checkout, v_uid, v_cust_name, v_farmer_id, p_hub_id, v_campaign,
            v_date, 'placed', 'paid', v_code)
    returning id into v_order_id;

    insert into public.order_items (order_id, crop_id, crop_name, qty_kg, unit_price, line_total)
    select v_order_id, cr.id, cr.name, cart.qty, cr.price_per_kg, round(cart.qty * cr.price_per_kg, 2)
    from (select (e->>'crop_id')::uuid as crop_id, (e->>'qty')::numeric as qty
          from jsonb_array_elements(v_cart) e) cart
    join public.crops cr on cr.id = cart.crop_id
    where cr.farmer_id = v_farmer_id;

    update public.crops cr set available_qty = cr.available_qty - cart.qty
    from (select (e->>'crop_id')::uuid as crop_id, (e->>'qty')::numeric as qty
          from jsonb_array_elements(v_cart) e) cart
    where cr.id = cart.crop_id and cr.farmer_id = v_farmer_id;

    select sum(oi.line_total) into v_total from public.order_items oi where oi.order_id = v_order_id;
    update public.orders set total_amount = v_total where id = v_order_id;

    -- SIMULATED payment: no card/bank data is ever collected
    insert into public.payments (order_id, checkout_id, method, amount, status, reference)
    values (v_order_id, v_checkout, p_payment_method, v_total, 'paid',
            'SIM-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 10)));

    -- 90% farmer / 10% hub commission, calculated here from the real order value
    v_share := round(v_total * 0.90, 2);
    insert into public.settlements (order_id, farmer_id, hub_id, gross_amount, farmer_share, hub_commission)
    values (v_order_id, v_farmer_id, p_hub_id, v_total, v_share, v_total - v_share);

    perform public.push_notification(
      v_farmer_id, 'new_order', 'New order from ' || v_cust_name,
      public.order_items_text(v_order_id) || ' · ₹' || v_total::text || ' · Pickup hub: ' || v_hub.store_name,
      jsonb_build_object(
        'order_id', v_order_id, 'customer_name', v_cust_name, 'hub_name', v_hub.store_name,
        'total_amount', v_total, 'delivery_date', v_date, 'placed_at', now(),
        'items', (select jsonb_agg(jsonb_build_object('crop_name', oi.crop_name, 'qty_kg', oi.qty_kg))
                  from public.order_items oi where oi.order_id = v_order_id)));

    v_grand     := v_grand + v_total;
    v_order_ids := v_order_ids || v_order_id;
  end loop;

  return jsonb_build_object('checkout_id', v_checkout, 'order_ids', to_jsonb(v_order_ids),
                            'pickup_code', v_code, 'total_amount', v_grand,
                            'delivery_date', v_date, 'simulated_payment', true);
end $$;

-- ---------- E. ORDER STATUS FLOW -------------------------------------
-- Farmer: confirmed -> preparing -> ready_for_dispatch -> dispatched
-- Hub:    received_at_hub -> ready_for_pickup
-- Customer pickup ('collected') only through confirm_pickup(). Steps cannot be skipped.
create or replace function public.update_order_status(p_order_id uuid, p_new_status text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_uid       uuid := auth.uid();
  v_order     public.orders%rowtype;
  v_hub       public.pickup_hubs%rowtype;
  v_expected  text;
  v_is_farmer boolean;
  v_is_hub    boolean;
  v_farmer_nm text;
  v_items     text;
begin
  if v_uid is null then raise exception 'Please log in first'; end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then raise exception 'Order not found'; end if;
  select * into v_hub from public.pickup_hubs where id = v_order.hub_id;

  v_is_farmer := (v_order.farmer_id = v_uid);
  v_is_hub    := (v_hub.owner_id = v_uid);
  if not (v_is_farmer or v_is_hub) then raise exception 'You do not have access to this order'; end if;

  if v_order.payment_status <> 'paid' or v_order.status in ('collected','cancelled') then
    raise exception 'This order can no longer be updated';
  end if;
  if v_order.status = 'ready_for_pickup' then
    raise exception 'Use the pickup confirmation to complete this order';
  end if;

  v_expected := case v_order.status
    when 'placed' then 'confirmed' when 'confirmed' then 'preparing'
    when 'preparing' then 'ready_for_dispatch' when 'ready_for_dispatch' then 'dispatched'
    when 'dispatched' then 'received_at_hub' when 'received_at_hub' then 'ready_for_pickup'
    else null end;
  if p_new_status is distinct from v_expected then
    raise exception 'Invalid status change: % -> %', public.status_label(v_order.status), coalesce(p_new_status, 'null');
  end if;
  if p_new_status in ('confirmed','preparing','ready_for_dispatch','dispatched') and not v_is_farmer then
    raise exception 'Only the farmer can set this status';
  end if;
  if p_new_status in ('received_at_hub','ready_for_pickup') and not v_is_hub then
    raise exception 'Only the hub partner can set this status';
  end if;

  update public.orders set status = p_new_status where id = p_order_id;

  select f.full_name into v_farmer_nm from public.farmers f where f.id = v_order.farmer_id;
  v_items := public.order_items_text(p_order_id);

  if p_new_status = 'dispatched' then
    insert into public.dispatch_records (farmer_id, hub_id, delivery_date, total_kg, status, dispatched_at)
    values (v_order.farmer_id, v_order.hub_id, v_order.delivery_date,
            (select sum(oi.qty_kg) from public.order_items oi where oi.order_id = p_order_id), 'dispatched', now())
    on conflict (farmer_id, hub_id, delivery_date) do update
      set total_kg = public.dispatch_records.total_kg + excluded.total_kg, status = 'dispatched';

    perform public.push_notification(v_hub.owner_id, 'shipment_dispatched',
      'Shipment on the way from ' || v_farmer_nm, v_items || ' for delivery on ' || v_order.delivery_date::text,
      jsonb_build_object('order_id', p_order_id, 'farmer_id', v_order.farmer_id));
  elsif p_new_status = 'received_at_hub' then
    update public.dispatch_records d set
      received_at = coalesce(d.received_at, now()),
      status = case when not exists (
                 select 1 from public.orders x
                 where x.farmer_id = v_order.farmer_id and x.hub_id = v_order.hub_id
                   and x.delivery_date = v_order.delivery_date and x.payment_status = 'paid'
                   and x.status = 'dispatched') then 'received' else d.status end
    where d.farmer_id = v_order.farmer_id and d.hub_id = v_order.hub_id and d.delivery_date = v_order.delivery_date;

    perform public.push_notification(v_order.farmer_id, 'received_at_hub',
      'Received at ' || v_hub.store_name, v_items,
      jsonb_build_object('order_id', p_order_id, 'hub_id', v_order.hub_id));
  end if;

  -- Tell the customer about every step
  perform public.push_notification(v_order.customer_id, 'order_status',
    'Order update: ' || public.status_label(p_new_status),
    v_items || ' from ' || v_farmer_nm || ' is now "' || public.status_label(p_new_status) || '"'
      || case when p_new_status = 'ready_for_pickup'
              then '. Show pickup code ' || v_order.pickup_code || ' at ' || v_hub.store_name else '' end,
    jsonb_build_object('order_id', p_order_id, 'status', p_new_status));
end $$;

-- Move all of YOUR matching orders for one hub + delivery date to the next status in one go.
-- Farmers: leave p_farmer_id null.  Hubs: optionally pass p_farmer_id to receive one farmer's shipment.
create or replace function public.update_batch_status(p_hub_id uuid, p_delivery_date date,
                                                      p_new_status text, p_farmer_id uuid default null)
returns integer language plpgsql security definer set search_path = public as $$
declare
  v_uid   uuid := auth.uid();
  v_prev  text;
  v_count integer := 0;
  r       record;
begin
  if v_uid is null then raise exception 'Please log in first'; end if;
  v_prev := case p_new_status
    when 'confirmed' then 'placed' when 'preparing' then 'confirmed'
    when 'ready_for_dispatch' then 'preparing' when 'dispatched' then 'ready_for_dispatch'
    when 'received_at_hub' then 'dispatched' when 'ready_for_pickup' then 'received_at_hub'
    else null end;
  if v_prev is null then raise exception 'Invalid status'; end if;

  for r in
    select o.id from public.orders o join public.pickup_hubs h on h.id = o.hub_id
    where o.hub_id = p_hub_id and o.delivery_date = p_delivery_date
      and o.payment_status = 'paid' and o.status = v_prev
      and (o.farmer_id = v_uid or h.owner_id = v_uid)
      and (p_farmer_id is null or o.farmer_id = p_farmer_id)
    order by o.created_at
  loop
    perform public.update_order_status(r.id, p_new_status);
    v_count := v_count + 1;
  end loop;
  return v_count;
end $$;

-- Customer cancels BEFORE the farmer starts preparing: stock restored, payment refunded (simulated).
create or replace function public.cancel_order(p_order_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_uid   uuid := auth.uid();
  v_order public.orders%rowtype;
begin
  if v_uid is null then raise exception 'Please log in first'; end if;
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then raise exception 'Order not found'; end if;
  if v_order.customer_id <> v_uid then raise exception 'You can only cancel your own orders'; end if;
  if v_order.status not in ('placed','confirmed') then
    raise exception 'This order can no longer be cancelled because the farmer has started preparing it';
  end if;

  update public.crops c set available_qty = c.available_qty + oi.qty_kg
  from public.order_items oi where oi.order_id = p_order_id and c.id = oi.crop_id;

  update public.orders set status = 'cancelled', payment_status = 'refunded' where id = p_order_id;
  update public.payments set status = 'refunded' where order_id = p_order_id;
  update public.settlements set status = 'cancelled' where order_id = p_order_id;

  perform public.push_notification(v_order.farmer_id, 'order_cancelled',
    'Order cancelled by ' || v_order.customer_name, public.order_items_text(p_order_id),
    jsonb_build_object('order_id', p_order_id));
end $$;

-- Hub partner hands over the goods: needs the customer's pickup code. Can only succeed ONCE.
create or replace function public.confirm_pickup(p_order_id uuid, p_code text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_uid   uuid := auth.uid();
  v_order public.orders%rowtype;
  v_hub   public.pickup_hubs%rowtype;
  v_items text;
begin
  if v_uid is null then raise exception 'Please log in first'; end if;
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then raise exception 'Order not found'; end if;
  select * into v_hub from public.pickup_hubs where id = v_order.hub_id;
  if v_hub.owner_id <> v_uid then raise exception 'This order does not belong to your store'; end if;

  if v_order.status = 'collected' then raise exception 'This order has already been collected'; end if;
  if v_order.status <> 'ready_for_pickup' then raise exception 'This order is not ready for pickup yet'; end if;
  if v_order.pickup_code <> trim(coalesce(p_code, '')) then raise exception 'Incorrect pickup code'; end if;

  update public.orders set status = 'collected' where id = p_order_id;
  insert into public.pickup_records (order_id, confirmed_by) values (p_order_id, v_uid);  -- UNIQUE(order_id)
  update public.settlements set status = 'settled' where order_id = p_order_id;             -- simulated settlement

  v_items := public.order_items_text(p_order_id);
  perform public.push_notification(v_order.customer_id, 'order_status', 'Order collected',
    v_items || ' collected from ' || v_hub.store_name || '. You can now rate the farmer.',
    jsonb_build_object('order_id', p_order_id, 'status', 'collected'));
  perform public.push_notification(v_order.farmer_id, 'order_collected', 'Customer collected order',
    v_order.customer_name || ' collected ' || v_items,
    jsonb_build_object('order_id', p_order_id, 'status', 'collected'));
end $$;

-- ---------- F. REVIEWS ------------------------------------------------
create or replace function public.submit_review(p_order_item_id uuid, p_rating integer, p_comment text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_row record;
  v_id  uuid;
begin
  if v_uid is null then raise exception 'Please log in first'; end if;
  select oi.crop_name, o.customer_id, o.customer_name, o.farmer_id, o.status,
         (o.created_at at time zone 'Asia/Kolkata')::date as purchase_date
    into v_row
  from public.order_items oi join public.orders o on o.id = oi.order_id
  where oi.id = p_order_item_id;

  if not found then raise exception 'Purchase not found'; end if;
  if v_row.customer_id <> v_uid then raise exception 'You can only review your own purchases'; end if;
  if v_row.status <> 'collected' then raise exception 'You can review a purchase after you have collected it'; end if;
  if p_rating is null or p_rating not between 1 and 5 then raise exception 'Rating must be between 1 and 5'; end if;

  insert into public.reviews (order_item_id, customer_id, customer_name, farmer_id, crop_name,
                              purchase_date, rating, comment)
  values (p_order_item_id, v_uid, v_row.customer_name, v_row.farmer_id, v_row.crop_name,
          v_row.purchase_date, p_rating, nullif(trim(p_comment), ''))
  returning id into v_id;
  return v_id;
exception when unique_violation then
  raise exception 'You have already reviewed this purchase';
end $$;

-- ---------- G. VIEWS --------------------------------------------------
-- GROUP ORDER AGGREGATION. Same farmer + crop + hub + delivery date + campaign are combined.
-- Only PAID, non-cancelled orders count. total_kg is ALWAYS the real total; the threshold only sets a flag.
-- security_invoker = true  ->  each user only aggregates rows RLS lets them see.
create or replace view public.v_group_orders with (security_invoker = true) as
select
  o.farmer_id, f.full_name as farmer_name,
  oi.crop_id, oi.crop_name,
  o.hub_id, h.store_name as hub_name,
  o.delivery_date, o.campaign_id,
  sum(oi.qty_kg)                  as total_kg,
  count(distinct o.id)            as order_count,
  count(distinct o.customer_id)   as customer_count,
  sum(oi.line_total)              as total_value,
  coalesce(cp.dispatch_threshold_kg, nullif(cr.min_dispatch_qty, 0)) as threshold_kg,
  case when coalesce(cp.dispatch_threshold_kg, nullif(cr.min_dispatch_qty, 0)) is null then null
       else sum(oi.qty_kg) >= coalesce(cp.dispatch_threshold_kg, nullif(cr.min_dispatch_qty, 0)) end as threshold_reached,
  count(distinct o.id) filter (where public.order_status_rank(o.status) <  5) as orders_pending_dispatch,
  count(distinct o.id) filter (where public.order_status_rank(o.status) >= 5) as orders_dispatched
from public.orders o
join public.order_items oi on oi.order_id = o.id
join public.farmers f      on f.id = o.farmer_id
join public.pickup_hubs h  on h.id = o.hub_id
left join public.crops cr  on cr.id = oi.crop_id
left join public.campaigns cp on cp.id = o.campaign_id
where o.payment_status = 'paid' and o.status <> 'cancelled'
group by o.farmer_id, f.full_name, oi.crop_id, oi.crop_name, o.hub_id, h.store_name,
         o.delivery_date, o.campaign_id, cp.dispatch_threshold_kg, cr.min_dispatch_qty;

-- "My Crops" page: total kg ordered per crop (valid orders only). Remaining stock = crops.available_qty.
create or replace view public.v_my_crop_stats with (security_invoker = true) as
select c.id as crop_id, c.farmer_id, coalesce(sum(oi.qty_kg), 0) as total_ordered_kg
from public.crops c
left join (public.order_items oi
           join public.orders o on o.id = oi.order_id and o.payment_status = 'paid' and o.status <> 'cancelled')
       on oi.crop_id = c.id
where c.farmer_id = auth.uid()
group by c.id, c.farmer_id;

-- ---------- H. DASHBOARD NUMBERS (always computed from real rows) -----
-- "Pending"   = placed, confirmed, preparing, ready_for_dispatch (farmer still has work to do)
-- "Completed" = dispatched or any later stage (farmer's delivery job is done)
create or replace function public.farmer_delivery_summary(p_date date default public.today_ist())
returns jsonb language sql stable as $$
  with valid as (
    select o.* from public.orders o
    where o.farmer_id = auth.uid() and o.delivery_date = p_date
      and o.payment_status = 'paid' and o.status <> 'cancelled'
  ), items as (
    select v.id as order_id, v.hub_id, v.customer_id, oi.crop_name, oi.qty_kg
    from valid v join public.order_items oi on oi.order_id = v.id
  )
  select jsonb_build_object(
    'date', p_date,
    'total_orders',         (select count(*) from valid),
    'total_customers',      (select count(distinct customer_id) from valid),
    'total_kg',             (select coalesce(sum(qty_kg), 0) from items),
    'total_value',          (select coalesce(sum(total_amount), 0) from valid),
    'pending_deliveries',   (select count(*) from valid where status in ('placed','confirmed','preparing','ready_for_dispatch')),
    'completed_deliveries', (select count(*) from valid where status in ('dispatched','received_at_hub','ready_for_pickup','collected')),
    'by_crop', (select coalesce(jsonb_agg(jsonb_build_object('crop_name', s.crop_name, 'total_kg', s.kg) order by s.crop_name), '[]'::jsonb)
                from (select crop_name, sum(qty_kg) as kg from items group by crop_name) s),
    'by_hub',  (select coalesce(jsonb_agg(jsonb_build_object(
                          'hub_id', h.id, 'hub_name', h.store_name, 'total_kg', x.kg,
                          'order_count', x.n, 'crops', x.crops) order by h.store_name), '[]'::jsonb)
                from (select i.hub_id, sum(i.qty_kg) as kg, count(distinct i.order_id) as n,
                             (select jsonb_agg(jsonb_build_object('crop_name', s2.crop_name, 'total_kg', s2.kg) order by s2.crop_name)
                              from (select i2.crop_name, sum(i2.qty_kg) as kg from items i2
                                    where i2.hub_id = i.hub_id group by i2.crop_name) s2) as crops
                      from items i group by i.hub_id) x
                join public.pickup_hubs h on h.id = x.hub_id)
  )
$$;

create or replace function public.farmer_dashboard_stats()
returns jsonb language sql stable as $$
  with v as (
    select * from public.orders
    where farmer_id = auth.uid() and payment_status = 'paid' and status <> 'cancelled'
  )
  select jsonb_build_object(
    'total_listings',       (select count(*) from public.crops where farmer_id = auth.uid()),
    'available_stock_kg',   (select coalesce(sum(available_qty), 0) from public.crops where farmer_id = auth.uid() and is_active),
    'total_kg_ordered',     (select coalesce(sum(oi.qty_kg), 0) from public.order_items oi join v on v.id = oi.order_id),
    'total_customers',      (select count(distinct customer_id) from v),
    'pending_orders',       (select count(*) from v where status in ('placed','confirmed','preparing','ready_for_dispatch')),
    'completed_deliveries', (select count(*) from v where status in ('dispatched','received_at_hub','ready_for_pickup','collected')),
    'total_order_value',    (select coalesce(sum(total_amount), 0) from v),
    'estimated_earnings',   (select coalesce(sum(s.farmer_share), 0) from public.settlements s
                             where s.farmer_id = auth.uid() and s.status <> 'cancelled')
  )
$$;

create or replace function public.hub_dashboard_stats()
returns jsonb language sql stable as $$
  with my as (
    select o.* from public.orders o join public.pickup_hubs h on h.id = o.hub_id
    where h.owner_id = auth.uid() and o.payment_status = 'paid' and o.status <> 'cancelled'
  )
  select jsonb_build_object(
    'incoming_orders',   (select count(*) from my where status in ('placed','confirmed','preparing','ready_for_dispatch','dispatched')),
    'expected_kg',       (select coalesce(sum(oi.qty_kg), 0) from public.order_items oi join my on my.id = oi.order_id
                          where my.status in ('placed','confirmed','preparing','ready_for_dispatch','dispatched')),
    'pending_pickups',   (select count(*) from my where status in ('received_at_hub','ready_for_pickup')),
    'completed_pickups', (select count(*) from my where status = 'collected'),
    'commission_earned', (select coalesce(sum(s.hub_commission), 0) from public.settlements s
                          join public.pickup_hubs h on h.id = s.hub_id
                          where h.owner_id = auth.uid() and s.status = 'settled'),
    'commission_pending',(select coalesce(sum(s.hub_commission), 0) from public.settlements s
                          join public.pickup_hubs h on h.id = s.hub_id
                          where h.owner_id = auth.uid() and s.status = 'pending')
  )
$$;

-- ---------- I. Who may call what -------------------------------------
-- Logged-in users only (never the anonymous role).
do $$
declare f text;
begin
  foreach f in array array[
    'public.nearby_hubs(double precision, double precision, double precision)',
    'public.hubs_for_farmer()',
    'public.farmers_for_hub(uuid)',
    'public.marketplace_crops(uuid)',
    'public.place_order(uuid, jsonb, text, date)',
    'public.update_order_status(uuid, text)',
    'public.update_batch_status(uuid, date, text, uuid)',
    'public.cancel_order(uuid)',
    'public.confirm_pickup(uuid, text)',
    'public.submit_review(uuid, integer, text)',
    'public.farmer_delivery_summary(date)',
    'public.farmer_dashboard_stats()',
    'public.hub_dashboard_stats()'
  ] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;

revoke all on public.v_group_orders  from anon;
revoke all on public.v_my_crop_stats from anon;
grant select on public.v_group_orders, public.v_my_crop_stats to authenticated;
