-- =====================================================================
-- AGRICONNECT  |  05_verify.sql  |  Read-only checks. Run after 01-04.
-- Each query tells you what a correct result looks like.
-- =====================================================================

-- 1) Expect 15 rows, and rls_enabled = true on EVERY row
select c.relname as table_name, c.relrowsecurity as rls_enabled
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r'
order by c.relname;

-- 2) Expect a policy count > 0 for every table EXCEPT: payments/settlements/... have SELECT only (that is intended)
select tablename, count(*) as policies
from pg_policies where schemaname = 'public'
group by tablename order by tablename;

-- 3) Expect these 6 tables: crops, dispatch_records, notifications, order_items, orders, pickup_records
select tablename from pg_publication_tables
where pubname = 'supabase_realtime' and schemaname = 'public' order by tablename;

-- 4) Expect 8 categories
select id, name from public.crop_categories order by id;

-- 5) Expect the sign-up trigger to exist (1 row)
select tgname from pg_trigger where tgname = 'on_auth_user_created';

-- 6) Expect the crop-images bucket (public = true, 2 MB limit)
select id, public, file_size_limit, allowed_mime_types from storage.buckets where id = 'crop-images';

-- 7) Function self-tests. Bengaluru -> Chennai straight line is about 290 km
select round(public.haversine_km(12.9716, 77.5946, 13.0827, 80.2707)::numeric) as blr_to_chennai_km,  -- ~290
       public.fmt_kg(5.00)  as five,        -- '5'
       public.fmt_kg(10.50) as ten_point_5, -- '10.5'
       public.today_ist()   as today_in_india;

-- 8) Expect these RPCs listed (13 + helpers)
select p.proname from pg_proc p
where p.pronamespace = 'public'::regnamespace
  and p.proname in ('place_order','update_order_status','update_batch_status','cancel_order','confirm_pickup',
                    'submit_review','marketplace_crops','nearby_hubs','farmer_delivery_summary',
                    'farmer_dashboard_stats','hub_dashboard_stats','hubs_for_farmer','farmers_for_hub')
order by 1;
