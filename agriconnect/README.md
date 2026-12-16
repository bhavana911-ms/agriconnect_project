# AgriConnect: Direct Farm-to-Consumer Community Group-Buying Marketplace

Engineering mini-project. Farmers sell crops directly, customers order from nearby farms, and local
Kirana stores act as pickup hubs. Orders for the same crop, store and date are combined automatically.

## Tech stack
React + Vite + Tailwind CSS + React Router · Supabase (PostgreSQL, Auth, Realtime, Storage) ·
Leaflet + OpenStreetMap (map, Nominatim address search, OSRM road distance)

## How it fits together
```
Browser (React)  --anon key only-->  Supabase
  pages/ components/ services/          Auth (login, JWT)
  services/* are the ONLY files         PostgreSQL: tables + Row Level Security + RPC functions
  that call Supabase                    Realtime: live notifications, orders, stock
                                        Storage: crop photos
```
Critical logic runs inside PostgreSQL, not in the browser:
`place_order` (stock check, inventory, payment, 90/10 split, notification in ONE transaction),
`update_order_status`, `update_batch_status`, `cancel_order`, `confirm_pickup`, `submit_review`,
the `v_group_orders` view (aggregation) and `farmer_delivery_summary` (daily totals).

## Roles
| Role | Can do |
|---|---|
| Farmer | list crops with photos, see orders, update delivery steps, Today's Delivery, group-buy campaigns, payments and shipment records, reviews |
| Customer | find nearby Kirana stores (GPS or searched address), browse/compare crops, cart, demo payment with receipts, track orders, rate farmers |
| Hub partner | set exact location + opening hours, receive shipments, hand over orders with the pickup code, commission and shipment records |

## Setup
1. `npm install`
2. Copy `.env.example` to `.env` and fill in the Supabase Project URL and the anon public key.
   Never put the service_role key in the frontend.
3. In Supabase SQL Editor run, in order: `01_schema.sql`, `02_rls.sql`, `03_functions.sql`, `04_seed.sql`,
   `06_grants_patch.sql`, `07_phase3_5_update.sql`, `08_phase9_reviews.sql` (`05_verify.sql` only checks).
4. Authentication > Sign In / Providers > Email: enable it and turn "Confirm email" OFF for development.
5. `npm run dev`

## Security
Row Level Security on every table; orders, payments, settlements and pickups can only be changed through
database functions that check who is calling; column-level grants stop users editing their role or rating;
storage policies restrict crop photos to the farmer's own folder; passwords are handled by Supabase Auth
(never stored by this app).

## Payments (simulated)
Checkout offers UPI, debit card and credit card as demonstration methods, confirmed in a simulated gateway step. No card, UPI or bank details are asked for or stored. The database records a payment (with a `SIM-` reference and `is_simulated = true`, which cannot be changed), splits it 90% farmer / 10% hub in a settlement row, marks it settled when the customer collects, and refunds it if the order is cancelled.

## Limits
Payments are simulated (clearly labelled) and no card or bank details are collected. OSRM and Nominatim are
free public servers with fair-use limits. Live vehicle GPS tracking is not included. Free Supabase projects
pause after about a week of inactivity.
