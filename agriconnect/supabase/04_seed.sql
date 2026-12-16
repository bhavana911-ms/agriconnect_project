-- =====================================================================
-- AGRICONNECT  |  04_seed.sql  |  Lookup data only (NO fake users, crops or orders)
-- =====================================================================
insert into public.crop_categories (name) values
  ('Vegetables'), ('Fruits'), ('Leafy Greens'), ('Root Vegetables'),
  ('Pulses & Legumes'), ('Grains & Cereals'), ('Spices & Herbs'), ('Dairy & Eggs')
on conflict (name) do nothing;
