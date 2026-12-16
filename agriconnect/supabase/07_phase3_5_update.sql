-- =====================================================================
-- AGRICONNECT  |  07_phase3_5_update.sql
-- Adds: store opening/closing hours, farmer contact number, and updated
-- nearby_hubs() / marketplace_crops() functions.
-- Run ONCE in Supabase > SQL Editor (new query). Safe to run again.
-- =====================================================================

-- 1) Kirana store opening hours
alter table public.pickup_hubs add column if not exists opens_at  time not null default '09:00';
alter table public.pickup_hubs add column if not exists closes_at time not null default '21:00';
alter table public.pickup_hubs drop constraint if exists pickup_hubs_hours_check;
alter table public.pickup_hubs add constraint pickup_hubs_hours_check check (opens_at < closes_at);
grant update (opens_at, closes_at) on public.pickup_hubs to authenticated;

-- 2) Farmer contact number (shown to customers on crop listings)
alter table public.farmers add column if not exists contact_phone text;
update public.farmers f set contact_phone = p.phone
from public.profiles p where p.id = f.id and f.contact_phone is null;

-- 3) Sign-up trigger now also saves the contact number and store hours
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
    insert into public.farmers (id, full_name, contact_phone, farm_address, lat, lng, max_delivery_km)
    values (new.id, v_name, v_phone, m->>'farm_address',
            nullif(m->>'lat','')::double precision, nullif(m->>'lng','')::double precision,
            coalesce(nullif(m->>'max_delivery_km','')::numeric, 20));
  elsif v_role = 'customer' then
    insert into public.customers (id, address, lat, lng)
    values (new.id, nullif(m->>'address',''),
            nullif(m->>'lat','')::double precision, nullif(m->>'lng','')::double precision);
  else
    insert into public.pickup_hubs (owner_id, store_name, owner_name, phone, address, lat, lng,
                                    pickup_facility, opens_at, closes_at)
    values (new.id, m->>'store_name', coalesce(nullif(trim(m->>'owner_name'),''), v_name), v_phone,
            m->>'address', nullif(m->>'lat','')::double precision, nullif(m->>'lng','')::double precision,
            coalesce(nullif(m->>'pickup_facility',''), 'Counter pickup'),
            coalesce(nullif(m->>'opens_at','')::time, '09:00'),
            coalesce(nullif(m->>'closes_at','')::time, '21:00'));
  end if;
  return new;
end $$;

-- Keep the farmer's public name + contact number in sync with their profile
create or replace function public.sync_farmer_name() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.farmers set full_name = new.full_name, contact_phone = new.phone where id = new.id;
  return new;
end $$;
drop trigger if exists trg_sync_farmer_name on public.profiles;
create trigger trg_sync_farmer_name after update of full_name, phone on public.profiles
  for each row execute function public.sync_farmer_name();

-- 4) Nearby stores (now with opening hours)
drop function if exists public.nearby_hubs(double precision, double precision, double precision);
create function public.nearby_hubs(p_lat double precision, p_lng double precision,
                                   p_radius_km double precision default 25)
returns table (hub_id uuid, store_name text, owner_name text, address text, phone text,
               pickup_facility text, opens_at time, closes_at time,
               lat double precision, lng double precision, distance_km double precision)
language sql stable as $$
  select * from (
    select h.id, h.store_name, h.owner_name, h.address, h.phone, h.pickup_facility,
           h.opens_at, h.closes_at, h.lat, h.lng,
           public.haversine_km(p_lat, p_lng, h.lat, h.lng) as distance_km
    from public.pickup_hubs h where h.is_active
  ) t
  where t.distance_km <= p_radius_km
  order by t.distance_km
$$;

-- 5) Marketplace (now with farmer phone + delivery radius)
drop function if exists public.marketplace_crops(uuid);
create function public.marketplace_crops(p_hub_id uuid)
returns table (crop_id uuid, farmer_id uuid, farmer_name text, farmer_phone text, farm_address text,
               farmer_rating numeric, farmer_rating_count integer,
               category_id integer, category_name text, crop_name text, image_url text,
               description text, harvest_date date, freshness text, is_organic boolean,
               grade text, price_per_kg numeric, available_qty numeric, min_dispatch_qty numeric,
               delivery_radius_km numeric, farm_to_hub_km double precision, created_at timestamptz)
language sql stable as $$
  select c.id, c.farmer_id, f.full_name, f.contact_phone, f.farm_address, f.avg_rating, f.rating_count,
         c.category_id, cat.name, c.name, c.image_url, c.description, c.harvest_date, c.freshness,
         c.is_organic, c.grade, c.price_per_kg, c.available_qty, c.min_dispatch_qty,
         least(coalesce(c.max_delivery_km, f.max_delivery_km), f.max_delivery_km), d.km, c.created_at
  from public.crops c
  join public.farmers f on f.id = c.farmer_id
  join public.pickup_hubs h on h.id = p_hub_id and h.is_active
  left join public.crop_categories cat on cat.id = c.category_id
  cross join lateral (select public.haversine_km(f.lat, f.lng, h.lat, h.lng) as km) d
  where c.is_active and c.available_qty > 0
    and d.km <= least(coalesce(c.max_delivery_km, f.max_delivery_km), f.max_delivery_km)
  order by c.created_at desc
$$;

revoke all on function public.nearby_hubs(double precision, double precision, double precision) from public, anon;
revoke all on function public.marketplace_crops(uuid) from public, anon;
grant execute on function public.nearby_hubs(double precision, double precision, double precision) to authenticated;
grant execute on function public.marketplace_crops(uuid) to authenticated;
