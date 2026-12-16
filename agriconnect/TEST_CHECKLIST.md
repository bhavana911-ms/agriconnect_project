# AgriConnect: End-to-End Test Checklist

Tick each test and note the date. Use 4 browser windows (normal + Incognito) so farmer, hub and customers stay logged in together.

| # | Test | Steps | Expected result | Pass? |
|---|---|---|---|---|
| 1 | Farmer registers and logs in | Register as Farmer with GPS or searched address; log in | Dashboard shows saved details; a row exists in Supabase `profiles` and `farmers` | |
| 2 | Farmer adds a crop | Add Crop with photo, price, kg, distance | Crop appears in My Crops and in the customer marketplace | |
| 3 | Customer shares location | Register as Customer; click "Use my current location" and allow it | Real location is used; nearby registered hubs listed with distance (labelled by road or straight-line) | |
| 3b | Location denied | Block location permission and retry | App says GPS was not taken and offers address search; no fake location | |
| 4 | Select hub, search crops | Pick a store; search by crop name; use category, price and sort filters | Only in-stock crops whose farmer can deliver to that store are shown | |
| 5 | Customer places an order | Add to cart, choose date and demo payment, Place order | Order saved, pickup code shown, farmer stock reduced, appears in My orders | |
| 6 | Farmer notification | Keep the farmer window open while the customer orders | Bell count rises and a pop-up shows customer, crop, kg, amount and hub, with no refresh | |
| 7 | Orders combine | 3 customers order the same crop for the same store and date (for example 5, 10, 8 kg) | Group card shows the actual total (23 kg) and 3 customers; cancelled orders are excluded | |
| 8 | Delivery summary | Farmer opens Today's Delivery for that date | Correct total kg, crop-wise list, hub-wise list, pending and completed counts | |
| 9 | Dispatch status | Farmer moves orders Confirm, Preparing, Ready, Dispatched | Customer tracker and hub dashboard update automatically; notifications sent | |
| 10 | Hub receives and customer collects | Hub marks received, ready for pickup, then confirms pickup with the customer's code | Customer order shows Collected; a wrong code and a second confirmation are refused; commission moves from pending to earned | |
| 11 | Logout and login | Log out and log in again as each role | All details, orders and reviews still there | |
| 12 | Another device | Open the Netlify link on a phone; log in as the customer | Same account and data | |
| R | Reviews | After collection the customer rates the farmer | Farmer's average rating and Reviews page update; a second review of the same item is refused | |
| S | Security | As customer 2 open My orders; type /farmer as a customer | Only own orders visible; redirected to own dashboard | |
