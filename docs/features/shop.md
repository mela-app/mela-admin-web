# Shop (live shopping)

Mela is becoming a live shopping app: approved sellers keep a shop of products and show them in their lives, and buyers contact sellers by phone or private message. The full plan, with every decision, is [../live-shopping-plan.md](../live-shopping-plan.md). This page describes what is **built**, phase by phase.

| Phase | What | Status |
|---|---|---|
| 1 | Sellers: apply, approve/reject, pause/resume/revoke, Seller badge, notifications, audit | **Done (2026-12-10)** |
| 2 | Shop and products: add/edit/delete/sold out, photos, the shop on profiles, product page, staff hide/remove, product reports | **Done (2026-12-11)** |
| 3 | Shopping tab and search: the feed, live sellers first, categories, full-screen swipe, product and shop search with filters (`pg_trgm`) | **Done (2026-12-12)** |
| 4 | Live showcase: show a product to everyone, synced photos, tag, drag, the viewer's sheet, the 🛍 list, I want this | **Done (2026-12-13)** |
| 5 | Contact: Call, Message with a product card, messaging shops, who contacted you | **Done (2026-12-14)** |

---

## Phase 1: Sellers

### Who sells

Anyone signed in may **apply** from their own profile: the chip under their name says "Not a seller · Apply" and opens **My shop** (`/my-shop` in the app). An application has:

- **shop name** (2–60 characters), **business phone**, **city**, **main category**, and an optional **about** (up to 500);
- agreement to the **seller rules**, which the server sends (`policyRules`) and versions (`SELLER_POLICY_VERSION`). The app sends back the version it showed; if the rules changed meanwhile the server refuses with `SELLER_POLICY_CHANGED`, and the app shows the new rules.

The **business phone** is stored in international form (`+2519…`). Ethiopian mobiles and shops' landlines may be typed the local way (`0911 22 33 44`, `07…`, `011 551 2345`, `251…`); other countries need `+` and the country code. It isn't public: buyers will see it only when they tap Call (phase 5).

The shop's name, city and about are public, so they're held to the same rules as products: the console's banned phrases (`SHOP_TEXT_BLOCKED`) and no links (`LINK_NOT_ALLOWED`). An edit that crosses a staff decision (rejected or revoked meanwhile) is refused with `SELLER_CHANGED`.

Categories (also each product's, from phase 2): Clothing, Shoes, Beauty, Phones & electronics, Home, Kids, Food, Other. They're a database enum (`ProductCategory`) with labels in `src/sellers/seller-rules.ts`; the app reads them from `GET /v1/shop/categories` and keeps the same list built in for when that can't be reached.

### Statuses

```
            apply            approve
 (none) ──────────► PENDING ─────────► APPROVED ◄──── resume ──── PAUSED
                       │                  │  └──────── pause ───────►│
                       │ reject           │ revoke                   │ revoke
                       ▼                  ▼                          ▼
                    REJECTED           REVOKED ◄─────────────────────┘
                       │                  │
                       └── apply again ───┘   (after 7 / 30 days)
```

- Only **APPROVED** sells: the Seller badge shows, and (from phase 2) products are visible and can be shown in lives. `SellersService.assertSelling` is what later features call; it refuses with `NOT_A_SELLER` or `SELLER_PAUSED`.
- **Reject**, **pause** and **revoke** need a reason (5–500 characters), which the person reads in My shop and in the notification. Approve and resume don't.
- A **rejected** person may apply again **7 days** after the decision; a **revoked** one after **30 days**. A new application reuses the row (`seller_profiles`, one per user); the history is in the audit log.
- A waiting application and an approved or paused shop can be **edited** by its owner; a rejected or revoked one can't (it's a new application instead).
- Every staff decision changes the row **only from the status it's meant for** (`updateMany … where status in [...]`), so two staff acting at once, or a double click, can't both go through: the second gets `SELLER_STATUS_CONFLICT`. The same guard stops two application taps at once.
- `approvedAt` is the first approval ("selling since") and survives a pause and resume.
- A seller may also **ask to stop selling**; staff then close the shop (**CLOSED**, no penalty: apply again any time). See "Stopping selling" at the end.

### Product limit

Each seller has a **plan** (`SellerPlan`, today only `FREE` = **5 products**, in `PLAN_PRODUCT_LIMITS`; was 10 until 2026-12-09 - a seller who already has more keeps them, but can't add until under the limit). Staff may give one seller their **own limit** (1–1000; empty goes back to the plan's) on the seller's page; it's audited as `seller.limit_changed`. Paid plans and subscriptions will add plans rather than change this.

### Seller badge

- `GET /v1/users/:id` (and `/users/me`) carries `seller: { shopName, city, category }` **only while approved**, and `null` otherwise, a paused seller included.
- The owner's own profile also carries `sellerStatus` (`PENDING`, `APPROVED`, `REJECTED`, `PAUSED`, `REVOKED` or `null`); nobody else gets it.
- The app shows **Seller · shop name** under a seller's name on their profile and on the profile card (opened from lives and chat). On your own profile, the chip shows where your shop stands: Not a seller · Apply / Application under review / Seller · My shop / Not approved · See why / Selling paused · See why / No longer a seller · See why.
- Lives and live chat don't show the badge: chat is untouched by live shopping.

### Notifications

Staff decisions notify the person, **always pushed** (no setting turns them off, like hosting notices), with no actor ("from the Mela team"):

| Type | Title | Body |
|---|---|---|
| `SELLER_APPROVED` | You're now a seller on Mela | *Shop* is approved. Add your products and show them in your lives. |
| `SELLER_REJECTED` | Your seller application wasn't approved | the reason |
| `SELLER_PAUSED` | Your selling is paused | the reason |
| `SELLER_RESUMED` | You can sell again | *Shop* is back on Mela. |
| `SELLER_REVOKED` | You're no longer a seller on Mela | the reason |

A tap opens My shop. The realtime event `seller:changed` (to the person's own sockets, no payload; sent when staff decide or change the limit, and when the person applies or edits - so their other phones follow) makes an open My shop screen and their own profile's seller chip reload at once.

### Audit log

Category **SHOP** ("Shop"), each entry on the person's account (target `USER`):

| Action | Who | Recorded |
|---|---|---|
| `seller.applied` | the person | shop name, whether it's a new application after a rejection or revoke |
| `seller.updated` | the person | the fields changed, before and after |
| `seller.approved` / `seller.resumed` | staff | shop name |
| `seller.rejected` / `seller.paused` / `seller.revoked` | staff | the reason |
| `seller.limit_changed` | staff | before and after |

The seller's page in the console lists these as its **History**.

### Console

**Shop › Sellers** (`/shop`), with permissions:

- `VIEW_SHOP`: see applications and sellers, their shop details and history;
- `MANAGE_SHOP` (includes view): approve, reject, pause, resume, revoke, and set a seller's own product limit.

Tabs: **Applications** (waiting, oldest first, refreshed every 30 seconds), **Selling**, **Paused**, **Rejected**, **Revoked**, **All**; search by shop name, person, phone (also typed the local way, `0911…`) or city. A seller opens beside the list with what helps decide (account age, followers, lives hosted, reports against them), the shop's details (the phone is a `tel:` link), the product limit, the buttons the status allows, and the history. The sidebar shows how many applications are waiting (`overview.shop.pendingSellers`), and the Overview has a **Shop** card: applications waiting, sellers selling now, products buyers can see, products added, buyers contacting sellers and "I want this" taps in the last 24 hours. The **Analytics** page charts the same per day (docs/features/analytics.md). The **Data** page's App users (and a full reset) delete shops' product photos from storage along with the products.

### API

App (signed in):

| | |
|---|---|
| `GET /v1/me/seller` | `{ seller, canApply, policyVersion, policyRules }`; `seller` has the status, details, `productLimit`, `decisionReason`, `applyOpensAt`, `editable` |
| `POST /v1/me/seller/apply` | shop details + `policyVersion`; refuses `SELLER_APPLICATION_PENDING`, `ALREADY_SELLER`, `SELLER_APPLY_TOO_SOON` (with `opensAt`), `SELLER_POLICY_CHANGED`, `INVALID_PHONE`. 5 a minute. |
| `PATCH /v1/me/seller` | changed details; refuses `SELLER_NOT_EDITABLE` once rejected or revoked. 10 a minute. |
| `GET /v1/shop/categories` | public: `{ categories: [{ key, label }] }` |

Console (`AdminGuard`): `GET /v1/admin/shop/sellers?status=&q=&page=` (with `counts` per status), `GET …/:userId`, `POST …/:userId/approve|reject|pause|resume|revoke` (`{ reason }` for reject, pause, revoke), `PATCH …/:userId/limit` (`{ productLimit: number | null }`).

### Code

- Backend: `src/sellers/` (`seller-rules.ts` holds every rule and limit, `sellers.service.ts`, the app controller), `src/admin/shop/admin-sellers.controller.ts`; migration `20261210090000_sellers`; events `seller.applied|updated|decided|limit_changed` in `domain-events.ts`, picked up by the audit listener, notifications and the realtime gateway.
- Console: `src/features/shop/` (its own types, queries and labels).
- App: `lib/features/shop/` (domain, repository, `mySellerProvider`, My shop, the apply/edit form, the badges); works the same on Android and iOS (plain Flutter widgets, no platform code).

---

## Phase 2: Shop and products

### What a product is

| Field | Rule |
|---|---|
| Photos | **1 to 5**; the first is the cover. The app shrinks each to ~1280 px JPEG (~250 KB) and uploads it straight to storage (`products/<sellerId>/<uuid>.jpg`) as soon as it's picked, so saving is quick. The API only accepts keys it handed out to that seller. |
| Name | 2-80 characters, one line |
| Price | 1 to 10,000,000 birr, stored in santim (`priceMinor`, 100 = 1 birr) with a `currency` (`ETB`), so payments later need no change. Shown as "1,250 birr", or "1,250.50 birr" with santim. |
| Caption | optional, one line, up to 100 |
| Description | optional, up to 2,000, paragraphs kept |
| Category | the shop categories (phase 1) |
| Condition | New or Used |
| Stock | optional, 0-100,000 ("3 left"); null means not counted |
| Tags | optional, up to 5 of 24 characters - lowercase, without #, each once |

Product text goes through **live chat's word filter and link rule**: any banned phrase or a link that isn't Mela's own refuses the save (`PRODUCT_TEXT_BLOCKED`, `LINK_NOT_ALLOWED`) - buyers contact sellers in the app.

All the rules are in `src/products/product-rules.ts`; the app keeps the same limits in `ProductLimits`.

### Who may do what

- **Add**: only while **selling** (approved), and only under the **product limit** (phase 1: plan or staff's own limit). Counted over products in the shop - hidden ones included, deleted and removed ones not. Two adds at once can't slip past the limit (a per-seller lock), and a full shop refuses with `PRODUCT_LIMIT_REACHED`.
- **Edit, mark sold out / back in stock, delete**: the seller, also while **paused** (to tidy up), never someone else's. Sold out stays visible, marked, and can't be shown in a live (phase 4); there's no automatic sold out yet.
- **Delete** is for good. The photos are deleted from storage too - unless a **report about it is open**, so staff can still see what it showed; they go when the last open report about it is resolved.
- **Photos not kept**: a photo uploads as soon as it's picked. If the seller removes one that was never saved, or leaves the form without saving, the app deletes it right away (`photos/discard`). The server deletes only the seller's own files that none of their products use, so a saved photo can never be lost this way. There's no background clean-up: a miss (app killed mid-upload, no network) only leaves a small stray file.
- **Buyers see** a product while it's in the shop (active or sold out), not hidden, and its seller is approved with an active account (`BUYER_VISIBLE`). Pausing or revoking a seller, or suspending the account, takes all their products away at once; resuming brings them back. Blocking either way hides the shop and its products.

### Staff: hide, show again, remove

- **Hide** (with a reason): gone from buyers until shown again; the seller still sees it with "Hidden by the Mela team" and the reason.
- **Show again**: back in the shop.
- **Remove** (with a reason): out of the shop for good, no longer counted against the limit. The seller sees it in My shop with the reason for 30 days.
- Each is from the state it's meant for only, so two staff at once can't both act (`PRODUCT_STATUS_CONFLICT`). Staff can't act on their own product.
- The seller is **notified** (always pushed, from the Mela team): `PRODUCT_HIDDEN` "*Name* is hidden from buyers" + reason, `PRODUCT_UNHIDDEN` "*Name* is back in your shop", `PRODUCT_REMOVED` "*Name* was removed from your shop" + reason. A tap opens My shop.
- Realtime `products:changed` (to the seller's own sockets) reloads an open My shop - after staff act, or the seller changed a product on another phone.

### Reports

Anyone can **report a product** (target `PRODUCT` in the existing Reports flow): from the product page's menu. Only what buyers can see can be reported. The case keeps the product's name, price, caption, description, photos and shop name as they were. On the console's Reports page, product cases show the photos and details and an **Open product** button. If the seller deletes a product while a report about it is open, its photos are kept for staff; once no report about it is open, they're deleted like any deleted product's (`report_case.resolved` now carries `targetId`).

### The app

- **Profiles**: a seller's profile shows **Shop** - the newest 4 products and **See all**, which opens the whole shop, loaded 20 at a time by cursor (the last product's id - ids are time-ordered, so new products don't cause repeats or gaps); the next page loads before the end is reached, and a failed page shows "Couldn't load more · Retry" without losing what's loaded. On your own profile it's **Your shop**.
- **Product page** (`/products/:id`): photos to swipe, price, name, caption, stock / sold out, condition, category, description, tags, and the shop (opens the seller's profile). The seller's menu: Edit, Mark sold out / Back in stock, Delete, with **Edit** and **Sold out / Back in stock** also as buttons at the bottom of their own product; anyone else's: Report product. (Call and Message come in phase 5.)
- **My shop** (approved or paused): **Products · n of limit**, **Add** (off while paused or full, saying why), each product (hidden ones marked), and what the team removed lately with why.
- **Add / edit** (`/my-shop/products/new`, `/my-shop/products/:id/edit`): photos from the camera or the photo library (tap one to make it the cover, remove it or retry its upload), name, price in birr, caption, category, condition, how many, description, tags. Checked in the app as the server checks; the server's words show when it refuses. Back with unsaved changes asks first (**Discard this product?** / **Discard your changes?**); back waits while saving.
- Android and iOS alike: plain Flutter, the system photo picker (`image_picker`, several at once) or the camera. The picker runs with `requestFullMetadata: false`: on iPhone it then needs no photo-library permission (a denied or limited answer used to stop it) and no location data is uploaded. A photo's type is read from its bytes, not its name: JPEG and PNG go as they are; anything else the phone can read (HEIC, WebP, GIF) is turned into a PNG of at most 1280 px; only what it can't read is refused, with a message.
- **Upload problems are explained**: each upload to storage gives up after 60 seconds; a dropped connection or timeout is retried once by itself; then the photo shows a retry mark and the reason (no internet, too slow, or `storage error <code>` when storage refuses - a 403 there points at the storage setup or the upload URL, not the phone).

### Console

**Shop › Products** (`/shop/products`, `VIEW_SHOP`; acting needs `MANAGE_SHOP`): tabs **In shops**, **Sold out**, **Hidden**, **Removed**, **Deleted**, **All**; search by name, caption, tag, shop or seller's username; a category filter; one seller's products (from the seller's page, **See products**). A product opens beside the list with its photos, what buyers see, why buyers can't see it (hidden, removed, deleted, or the seller paused / suspended), reports about it, **Hide** / **Show again** / **Remove**, and its history. The seller's page shows how many products they have of their limit. Audit entries about a product link to it.

### Audit log

Category **SHOP**, target `PRODUCT` (labelled with the product's name):

| Action | Who | Recorded |
|---|---|---|
| `product.created` | seller | everything it was created with (photos by file name) |
| `product.updated` | seller | the fields changed, before and after |
| `product.deleted` | seller | what it was |
| `product.sold_out` / `product.back_in_stock` | seller | - |
| `product.hidden` / `product.removed` | staff | the reason |
| `product.unhidden` | staff | - |

### API

Seller (signed in):

| | |
|---|---|
| `GET /v1/me/products` | `{ products, count, limit, canAdd, removed }` - their products (with `hiddenAt` / `hiddenReason`), and what staff removed in the last 30 days |
| `POST /v1/me/products/photo-upload-url` | `{ contentType: image/jpeg \| image/png }` → `{ uploadUrl, publicUrl, key }`. 30 a minute. |
| `POST /v1/me/products/photos/discard` | `{ keys }` (up to 10) → `{ deleted }`. Deletes the seller's own uploads that no product of theirs uses; someone else's key is `PHOTOS_INVALID`. 30 a minute. |
| `POST /v1/me/products` | the product, `photos` as keys. 10 a minute. |
| `PATCH /v1/me/products/:id` | the fields to change. 20 a minute. |
| `PUT /v1/me/products/:id/sold-out` | `{ soldOut: boolean }` |
| `DELETE /v1/me/products/:id` | |

Buyers (signed in or not): `GET /v1/shop/sellers/:sellerId/products?cursor=` → `{ items, nextCursor }` (cards: cover, name, price, sold out, photo count); `GET /v1/products/:id` → the product with `seller` and `isOwn` (the seller gets their own view, hidden included). Not available: `SHOP_NOT_FOUND`, `PRODUCT_NOT_FOUND` (404).

Console (`AdminGuard`): `GET /v1/admin/shop/products?state=&q=&category=&sellerId=&page=` (with `counts` per state), `GET …/:id`, `POST …/:id/hide` and `…/remove` (`{ reason }`), `POST …/:id/unhide`.

### Data

`products` (id UUIDv7, seller → `seller_profiles`, status `ACTIVE | SOLD_OUT | DELETED | REMOVED`, hidden and removed with reason and who, indexes on `(sellerId, id DESC)` and `(status, createdAt DESC)`) and `product_photos` (key, url, position). Migration `20261211090000_products`; it also adds `ReportTargetType.PRODUCT` and the three notification types. Deleting an account deletes its products and their photos.

### Code

- Backend: `src/products/` (`product-rules.ts`, `products.service.ts`, the seller and buyer controllers), `src/admin/shop/admin-products.controller.ts`; events `product.changed` / `product.moderated`.
- Console: `src/features/shop/ProductsPage.tsx`, `ProductView.tsx` (shared parts in `shop-parts.tsx`).
- App: `lib/features/shop/` - `domain/product.dart`, `data/product_repository.dart`, `application/products.dart`, and the screens `shop_screen.dart` (also the profile section), `product_screen.dart`, `product_form_screen.dart`, `product_card.dart`.

## Phase 3: Shopping tab and search

### Home tabs

Home's top bar reads **Shopping | Following | For You**. When the app opens, Home starts on **For You if anyone is live, otherwise Shopping**; it's decided once per app run (kept in a provider, so coming back to Home or pulling to refresh doesn't switch tabs). Switching feeds keeps each one's place: Shopping stays as it was (scroll, category, loaded pages; only "Live shopping now" is read again, also when the app comes back from the background), and going back to the lives list it already shows keeps the live in view while it refreshes. Lives of sellers carry a **🛍 Shop** mark (`isSeller` on `GET /v1/streams` items).

### The Shopping tab

- A **search box** (opens search), **Live shopping now** (sellers live right now that this account may watch, in the live list's order, each with the product they're showing right now as the picture and "Showing <name>" (the newest product while nothing is up), viewers and product count; tap to watch), **category chips** (All first), and the **product grid**: cover, name, price, shop name, and **LIVE** when the seller is live.
- **Order**: products of sellers live right now first, then everyone else's, newest first; within a page no seller has more than **2 in a row**. Hidden products, products of paused / revoked / suspended sellers, and anyone blocked either way are never shown.
- **Paging**: 20 a page by an opaque cursor (`live` or `rest` part, and the last product id - ids are time-ordered). The next page is fetched as soon as one arrives, and its covers are warmed at the grid's size, so scrolling rarely waits. A seller going live or ending meanwhile can repeat a product across pages; the app never shows one twice. A failed page shows "Couldn't load more · Retry" and keeps what's loaded. Pull to refresh; tapping Home again goes back to the top.
- **Full screen**: tapping a product opens it full screen; swipe up for the next one in the same list, loading on near the end. **See details** opens the product page, the shop name opens the shop, **Watch LIVE** opens the seller's live.

### Search

`/shopping/search` in the app - **Products** or **Shops**:
- **Products**: results come as you type (after a 400 ms pause). Every word must match the name, caption, tags, description, category, the shop's name or city, or the seller's username or name - **parts of words and small spelling mistakes too** ("addidas" finds adidas; `pg_trgm` word similarity, threshold 0.45). Words of one or two letters must appear as typed. `@username` finds a seller's products. Words split at spaces and punctuation, Amharic's too (`፣ ። ፡ ፤`).
- **Filters**: category, price from-to (birr), condition, in stock only, seller live now, city (part of the name is enough: "addis"); the Filters button shows how many are on. Filters alone browse (no words needed).
- **Order**: best match (name matches first, then matches anywhere, with full-text rank), newest, price low to high, price high to low. Without words, "best match" is newest.
- Pages of 20 by offset, up to 1,000 results - past that, the search should be narrower.
- **Shops**: by shop name (nearly is enough), username or the seller's name, 20 at most, with category, city, product count and LIVE.

How it's kept fast: every product has a lowercase `searchText` (its own text, its category, its shop's name and city, its seller's username and name) with a trigram (GIN) index. It's rebuilt in the same transaction when a product is saved, and when a shop's name or city or its seller's username or name changes (also by staff) - the latter asynchronously from the domain events, so a rename never waits on it. Ranking (`ts_rank` with the language-neutral `simple` configuration, so Amharic works as well as English) is computed only for the matches. Shop names have their own trigram index.

### Console

**Shop › Products** search now uses the same `searchText`: name, caption, tags, description, category, shop, city, seller - parts of words too - or a product's id.

### API

Signed in or not (signed in: blocks and who may watch which live apply):

| | |
|---|---|
| `GET /v1/shop/feed?category=&cursor=` | `{ items, nextCursor }` - cards with `seller` (`userId`, `shopName`, `city`, `user`) and `liveId` (null unless live) |
| `GET /v1/shop/search?q=&category=&minPrice=&maxPrice=&condition=&inStock=&liveNow=&city=&sort=&cursor=` | the same cards. Prices in santim; `sort` is `relevance \| newest \| price_asc \| price_desc`. 60 a minute. |
| `GET /v1/shop/live` | `{ items: [{ live: { id, title, thumbnailUrl, viewerCount, paused }, seller, product, productCount }] }`, 20 at most |
| `GET /v1/shop/sellers/search?q=` | `{ items: [{ userId, shopName, city, user, category, productCount, liveId }] }`; `q` 2-60 characters. 60 a minute. |

### Data

Migration `20261212090000_product_search`: enables `pg_trgm` (`CREATE EXTENSION IF NOT EXISTS`), adds `products.searchText` and fills it for existing products, and adds indexes: trigram on `products.searchText` and `seller_profiles.shopName`, and `(status, id DESC)` for the feed. If the production database user may not create extensions, an admin runs `CREATE EXTENSION IF NOT EXISTS pg_trgm;` once before deploying.

### Code

- Backend: `src/products/product-search.ts` (search text, words, cursors, the 2-in-a-row rule), `shop-feed.service.ts` / `shop-feed.controller.ts`, `product-search.listener.ts` (renames), `product-views.ts` (the card shapes); `StreamsService.liveHostIds` (who is live that a viewer may watch).
- App: `lib/features/shop/` - `domain/shop_feed.dart`, `application/product_feed.dart` (paging shared by the grid and the full-screen view), `application/shopping.dart`, `presentation/shopping_tab.dart`, `product_feed_view.dart` (grid, full-screen view), `product_search_screen.dart`; Home's tabs in `lib/features/discovery/discovery_screen.dart`.

## Phase 4: Showing products in a live

### What everyone sees

- **The host shows a product**: in the live controls, **🛍 Show a product** (only for an approved seller) lists their products; **Show** puts one up for everyone, replacing any other. Its photo, name, price and "N left" (10 or fewer) appear in the upper left of the stage, drawn by each phone over the video - sharp, and the video costs nothing extra. It never covers the chat.
- **Synced photos**: the host swipes its photos and everyone sees the same one.
- **By hand**: the host shrinks it to a **tag** (name and price on one line) while holding the product to the camera, and taps the tag to open it back up. They drag it anywhere by its name strip (or the tag), and take it off with **✕** or **Take off** in the list.
- **Late joiners and reconnects** get the product shown with the room state, like the board.
- **Viewers tap it** for a **half-screen sheet** with the live still playing above: all photos (their own swiping doesn't change anyone else's), price, stock, condition, category, description, the shop, and **I want this**.
- **🛍 for viewers** (on the right, once the live has shown something): every product this live showed that's still for sale, newest first, marked "Showing now" and "You want this"; tap one for its sheet.
- **I want this**: once per person, product and live (again is a quiet success). It isn't a chat message. The host sees **"N want this"** on the product shown (and in their list), updated live; afterwards, the seller's own product page has **People who want this** (newest first, with the live's title; nobody blocked either way).

### Rules

- Only the **host** shows products (moderators can't, for now), and only their **own** products that buyers may see now: not **sold out** (mark it back in stock first), not **hidden**, and their shop **selling**. Refusals: `PRODUCT_SOLD_OUT`, `PRODUCT_HIDDEN`, `NOT_SELLING`, `PRODUCT_NOT_FOUND`, `NOT_HOST`; a change with nothing up is `SHOWCASE_EMPTY`.
- **It comes off on its own** - on every live at once, with no action from the host - when the product is **sold out, deleted, hidden or removed by staff**, or the seller is **paused or revoked**. Only if it's still that product: one the host showed meanwhile stays. An edit (name, price, photos) shows on everyone's screen at once.
- **I want this** only for a product this live showed that's still for sale, never by the host, never by someone blocked either way or not allowed to watch a followers' or friends' live.
- A swipe, a move and shrinking aren't recorded; showing, taking off and wanting are.
- Live chat is untouched: no new messages, no changes to the chat overlay.

### Console

A live's page (**Lives**) has a **Products** tab once it showed any: each product with its cover, price, when it was first (and last) shown, how many wanted it there, its state now, and **Showing now**; the name opens it in **Shop › Products**. A product's history in the console reads "Shown in a live", "Taken off a live", "Wanted in a live".

### Audit log

| Action | By | Records |
|---|---|---|
| `product.shown` | host | the product, the live |
| `product.unshown` | host, or the system (`reason: unavailable`) when it came off on its own | the product, the live |
| `product.wanted` | the viewer | the product, the live |

### Realtime

- `stream:showcase { streamId, showcase, shownCount }` to the live's room on every change (`showcase` is null when taken off). `showcase` is `{ product: { id, title, caption, priceMinor, currency, stock, photos: [url] }, photo, minimized, x, y }` (`x`, `y` 0-1 within the stage's free space).
- `stream:wants { streamId, productId, count }` to the seller's own sockets only, at most twice a second per product.
- The room state from `stream:join`, `stream:watch` and `stream:host_join` carries `showcase` and `shownCount`. If the showcase can't be read, the room state has none - nobody is kept out of a live by it.

### API

| | |
|---|---|
| `PUT /v1/streams/:id/showcase` | host: `{ productId? , photo?, minimized?, x?, y? }` - `productId` shows that product (cover first, full size); without it, the one up changes → `{ showcase, shownCount }`. 120 a minute (swipes and drags). |
| `DELETE /v1/streams/:id/showcase` | host: takes it off → `{ showcase: null, shownCount }` |
| `GET /v1/streams/:id/products` | signed in or not: `{ items }` - cards with `shownAt`, `wanted` (this viewer), and `wantCount` for the host only; 100 at most |
| `POST /v1/streams/:id/products/:productId/want` | `{ wanted: true }`. 30 a minute. |
| `GET /v1/me/products/:id/wants?cursor=` | seller: `{ items: [{ id, user, streamId, streamTitle, createdAt }], nextCursor }`, 30 a page |

The console's `GET /v1/admin/streams/:id` adds `products` (each with `coverUrl`, `firstShownAt`, `lastShownAt`, `wantCount`, `showing`).

### Data

Migration `20261213090000_live_showcase` (only additions): on `streams`, `showcaseProductId` (→ `products`, set null if the product goes), `showcasePhoto`, `showcaseMinimized`, `showcaseX`, `showcaseY`; tables `live_products` (live, product, first and last shown; the 🛍 list and the console's history) and `product_wants` (product, user, live; one per person, product and live; indexed for "who wanted it, newest first").

### Code

- Backend: `src/showcase/` - `showcase.service.ts` (show, change, take off, the 🛍 list, wants, coming off on its own), `showcase.controller.ts`, `showcase-view.ts`; the room state and relays in `realtime.gateway.ts`; `admin-streams.service.ts` (a live's products).
- App: `lib/features/shop/live/` - `showcase_controller.dart` (in step with the room; the host's changes show at once and late echoes don't undo a quick swipe), `live_showcase_view.dart` (the card and the tag), `showcase_layer.dart`, `showcase_sheets.dart` (the host's products, the 🛍 list, the product sheet); `domain/live_showcase.dart`; `presentation/product_people_sheet.dart`. Wired into `go_live_screen.dart` and `viewer_screen.dart` next to the board.
- Console: `src/features/streams/LiveProducts.tsx`.

---

## Phase 5: Contact

### What buyers do

- **Call** and **Message** sit at the bottom of every product page a buyer opens (not on the seller's own), and above **I want this** in the in-live product sheet (there also for a sold-out product).
- **Call**: the seller's business phone (from their seller application) is revealed only now and opens the phone's dialer with it. A phone with no dialer (a tablet) shows the number with **Copy**.
- **Message**: opens a private chat with the seller, with the product attached above the composer as a card (photo, name, price; **✕** removes it). It goes with the first message sent and shows in the conversation for both of them; tapping it opens the product. A product deleted or removed since shows as "no longer available" and doesn't open. The inbox reads "🛍 product name: text".
- **Profiles**: the **Message** button shows for friends (as before) and on every selling seller's profile, for anyone not blocked either way.

### Who may message whom

| | |
|---|---|
| Friends (following each other) | as before |
| Anyone → an approved seller whose account is active | allowed |
| The seller → someone who wrote to them | allowed (replies) |
| A paused or revoked seller | back to friends only - their buyer conversations stay readable, the composer locks |
| Blocked either way | never (a block always wins over the shop exception) |

Messages to a shop that aren't between friends have an extra pace limit: 20 at once, then one more every 30 seconds per sender (`ratelimit:dm-shop:<sender>`), on top of the usual one. A refusal still reads `NOT_FRIENDS` (older apps lock the composer on it). The inbox's `canMessage` and the conversation's follow the same rules, and so does a photo upload.

A product card (`productId` on a send) must be one of the two people's products, and one buyers may see now (`400 PRODUCT_NOT_AVAILABLE` otherwise).

### What the seller sees

- **People who contacted you** on their own product page: who, Call or Message, when, and in which live (only a live the seller hosted), newest first; nobody blocked either way.
- Their messages arrive in the normal inbox, each first message with its product card.

### Recording a contact

Each tap is a `ProductContact` (product, buyer, seller, Call or Message, the live it was tapped in). The same buyer, product and channel within 10 minutes counts once (a second Call still returns the phone). The live is kept only if its host is the seller - a product opened from another live counts without one. Never by the seller on their own product (`OWN_PRODUCT`); a product buyers can't see (hidden, deleted, removed, or its shop not selling), or a seller blocked either way, is `PRODUCT_NOT_FOUND`.

### Console

- **Shop › Sellers**, a seller's page: **Buyers contacting** and **"I want this" taps** under "To judge by".
- **Shop › Products**, a product's page: a **Buyers** section with Calls, Messages, "I want this" taps and Shown in lives. Contacts and wants are counted there rather than listed in the product's history, so they never crowd out its own steps.

### Audit log

| Action | By | Records |
|---|---|---|
| `product.contacted` | the buyer | the product, `channel` (CALL or MESSAGE), `sellerId`; the live (and its host) when tapped in one |

### API

| | |
|---|---|
| `POST /v1/products/:id/contact` | buyer: `{ channel: 'CALL' \| 'MESSAGE', streamId? }` → `{ phone }` (the phone for CALL, null for MESSAGE). 20 a minute. |
| `GET /v1/me/products/:id/contacts?cursor=` | seller: `{ items: [{ id, user, channel, streamId, streamTitle, createdAt }], nextCursor }`, 30 a page |
| `POST /v1/me/conversations/:userId/messages` | adds `productId?`; every message now carries `productId` and `product: { id, title, priceMinor, currency, status, photos: [{ url }] } \| null` |

The console's `GET /v1/admin/sellers/:id` adds `stats.contacts` and `stats.wants`; `GET /v1/admin/products/:id` adds `stats.calls`, `stats.messages`, `stats.wants`, `stats.shownInLives`.

### Data

Migration `20261214090000_product_contact` (only additions): `direct_messages.productId` (→ `products`, set null if the product goes; indexed); enum `ContactChannel`; table `product_contacts` (product, buyer, seller, channel, live; indexed for the seller's list, the repeat check, per seller and per live).

### Code

- Backend: `src/products/product-contacts.service.ts` and `product-contacts.controller.ts`; the access rules in `src/direct-messages/direct-messages.service.ts` (`access`, `shopAccessAmong`, the product card); `audit-events.listener.ts`; the counts in `sellers.service.ts` and `products.service.ts`.
- App: `lib/features/shop/presentation/contact_seller.dart` (`ContactSellerBar`), `product_people_sheet.dart` (people who want it, people who contacted you), `domain/product_contact.dart`; `lib/features/messages/presentation/product_message_card.dart`, `ConversationTarget` in `conversation_screen.dart` (the route's `extra`); the profile's Message rule in `profile_screen.dart`. Android declares the `tel:` dial intent in its manifest's `<queries>`.
- Console: `SellerView.tsx`, `ProductView.tsx`.
- Tests: backend `product-contacts.service.spec.ts`, the shop cases in `direct-messages.service.spec.ts`; app `test/contact_seller_test.dart`.

Not yet: the web player's inbox shows a product message's text without its card.

## Stopping selling (2026-12)

A seller can stop selling and go back to just buying. They ask; the Mela team closes the shop.

### How it works

- In **My shop**, an approved or paused seller taps **Stop selling**, optionally says why (up to 500 characters) and confirms. Nothing changes yet: the shop keeps selling (or stays paused), and My shop shows "You asked to stop selling" with the date, their words and **Keep selling** to take it back.
- Staff see it under **Shop › Sellers › Asked to close** (oldest request first; also an "Asked to close" badge on the row and a count on the Overview). On the seller's page, **Close shop** closes it (the reason is optional), and **Keep open** answers no, with a reason the seller reads (5–500 characters) - e.g. open orders still to finish.
- **CLOSED**: from APPROVED or PAUSED, only when the seller asked (`NO_CLOSE_REQUEST` otherwise - staff who want to end a shop on their own use revoke). The badge, the shop and its products are hidden like a revoke, and a product on screen in a live is taken off. Unlike a revoke it's no penalty: `applyOpensAt` is now, and **Apply again** shows at once (a new application, reviewed as usual). The details can't be edited (`editable: false`).
- A request is cleared when the shop is closed or revoked, when staff keep it open, or when the seller takes it back. Asking twice is a no-op.

```
APPROVED / PAUSED ── seller asks ──► (close requested) ── staff: Close shop ──► CLOSED ── apply again ──► PENDING
                                          │  ▲
                     seller: Keep selling │  │ staff: Keep open (reason)
                                          ▼  │
                                     (no request)
```

### Notifications

| Type | Title | Body |
|---|---|---|
| `SELLER_CLOSED` | Your shop is closed | *Shop* is closed, as you asked. You can apply to sell again any time. |
| `SELLER_CLOSE_DECLINED` | Your shop stays open for now | the staff's reason |

Always pushed; a tap opens My shop. `seller:changed` is sent on asking, taking back, closing and keeping open, so the seller's other phones follow. The own profile chip reads **Shop closed · Sell again**.

### Audit log

| Action | Who | Recorded |
|---|---|---|
| `seller.close_requested` | the seller | shop name, their reason |
| `seller.close_withdrawn` | the seller | shop name |
| `seller.closed` | staff | shop name, reason if any |
| `seller.close_declined` | staff | the reason |

### API

| | |
|---|---|
| `POST /v1/me/seller/close` | `{ reason? }` -> the `GET /v1/me/seller` shape; refuses `SELLER_NOT_CLOSABLE` (no approved or paused shop) |
| `DELETE /v1/me/seller/close` | takes the request back -> the same shape |

`GET /v1/me/seller`'s `seller` adds `closeRequestedAt`, `closeReason`, `canRequestClose`. Console: `GET /v1/admin/shop/sellers?status=CLOSE_REQUESTED` (and `?status=CLOSED`; `counts.CLOSE_REQUESTED`), `POST …/:userId/close` (`{ reason? }`), `POST …/:userId/close/decline` (`{ reason }`); `overview.shop.closeRequests`.

### Data

Migration `20261215100000_seller_close` (only additions): `SellerStatus.CLOSED`, `NotificationType` `SELLER_CLOSED` and `SELLER_CLOSE_DECLINED`, `seller_profiles.closeRequestedAt` and `closeReason`.

### Code

- Backend: `requestClose`, `withdrawClose`, `declineClose` and the `close` decision in `src/sellers/sellers.service.ts`; `SELLER_TRANSITIONS.close` in `seller-rules.ts`; events `seller.close_requested|close_withdrawn|close_declined`; `showcase.service.ts` takes a closed seller's product off screen.
- Console: the **Asked to close** and **Closed** tabs in `SellersPage.tsx`; `CloseRequest` in `SellerView.tsx`.
- App: `_StopSelling` and `_CloseRequested` in `my_shop_screen.dart`; `requestClose` / `withdrawClose` on `mySellerProvider`.
- Tests: backend `sellers.service.spec.ts` ("stopping selling"), `notifications.service.spec.ts`; console `SellerView.test.tsx`; app `test/shop_sellers_test.dart` ("stopping selling").
