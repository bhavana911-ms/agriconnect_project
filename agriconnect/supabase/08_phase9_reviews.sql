-- =====================================================================
-- AGRICONNECT  |  08_phase9_reviews.sql
-- 1) Farmer gets a notification when a customer reviews them
-- 2) Reviews are added to Realtime (the farmer's reviews page updates live)
-- Run ONCE in Supabase > SQL Editor. Safe to run again.
-- =====================================================================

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

  perform public.push_notification(
    v_row.farmer_id, 'new_review',
    'New ' || p_rating::text || '-star review from ' || v_row.customer_name,
    v_row.crop_name || case when nullif(trim(p_comment), '') is not null then ': ' || trim(p_comment) else '' end,
    jsonb_build_object('review_id', v_id, 'rating', p_rating));

  return v_id;
exception when unique_violation then
  raise exception 'You have already reviewed this purchase';
end $$;

do $$
begin
  if not exists (select 1 from pg_publication_tables
                 where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'reviews') then
    alter publication supabase_realtime add table public.reviews;
  end if;
end $$;
