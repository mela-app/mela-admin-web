# Live shopping plan

Mela becomes a live shopping app: approved sellers keep a shop of products, show them in their lives (by hand on camera or as a photo laid over the live), and buyers browse, search and contact sellers by phone or private message. There's no in-app payment yet; the design leaves room for it.

Status: **in progress** - phase 1 (sellers) done 2026-12-10, phase 2 (shop and products) done 2026-12-11, phase 3 (Shopping tab and search) done 2026-12-12, phase 4 (live showcase) done 2026-12-13, phase 5 (contact) done 2026-12-14 - the first live shopping release is complete; what's built is described in [features/shop.md](./features/shop.md). Decisions from the product owner are marked ✔; all questions are decided (section 8).

---

## 1. Principles

- **The live comes first.** Shopping UI sits around the video and never covers its middle. Product photos are drawn by each phone over the live, not filmed into the video, so they're sharp and cost the video nothing.
- **Live chat is untouched.** No new chat messages, no changes to the chat overlay, composer or moderation. Shopping uses its own controls and realtime events.
- **Built to grow.** Prices in minor units with a currency, product limits from a plan, and contact taps recorded as the seed of future orders. Payments, subscriptions and orders slot in later without reshaping what's built now.
- **Staff can stop anything.** Every seller and product can be paused, hidden or removed from the console, and every action is in the audit log.
- **Storage as it is** ✔: product photos go to the current S3 storage (Amazon, through CloudFront) under a `products/` prefix, the same way avatars and chat photos do.

## 2. What the best live shopping apps do, and what Mela takes now

Live shopping apps succeed through a few mechanics:

| Mechanic | Why it works | Mela |
|---|---|---|
| Trusted sellers (an application, a badge) | Buyers trust strangers' products only with a vetting step | **Now**: apply → admin approves → Seller badge |
| One product in the spotlight at a time | The whole audience looks at the same item, which creates urgency | **Now**: "Show" a product to everyone, synced photo swiping |
| Showing on camera **and** with clear photos | Camera shows it's real; photos show detail | **Now**: by hand, or from the shop, or both (tag while holding) |
| Urgency: stock left, live-only price | "3 left" sells | **Now**: stock shown; live price later (phase 6) |
| Showing demand to the seller | Sellers react to what the audience wants | **Now**: "I want this" taps, counted live for the seller |
| Easy contact | No sale without a way to reach the seller | **Now**: Call or private message, with the product attached |
| A shopping home | Buyers browse even when nobody's live | **Now**: Shopping tab, categories, search |
| Following sellers, alerts when live | Brings buyers back | **Already there**: follows and go-live notifications |
| Scheduled shows | Buyers plan to come | **Already there**: scheduled lives with reminders |
| Checkout, orders, shipping, reviews | Closes the sale; reviews build trust | **Later** (phase 6): payments, orders, ratings |
| Auctions and flash sales | High engagement in the live | **Later**: need payments first |
| Seller tiers / subscriptions | Revenue, bigger shops | **Later**: plan limits are in from day one |

## 3. Features

### 3.1 Becoming a seller ✔
- Anyone can **apply** from their profile ("Become a seller"): shop name, **business phone** (users have no phone number today; this one is for buyers to call), city, main category, a short description.
- The application waits in the console. Staff **approve** or **reject with a reason**.
- **Approval or rejection sends a notification** ✔ (always pushed, like hosting notices): "You're now a seller on Mela" or "Your seller application wasn't approved: <reason>". A rejected person can apply again (once a week).
- An approved seller can edit their shop name, phone, city and description; staff see the history in the audit log.
- No ID documents for now: the current storage is public, so private papers can't go in it safely. A private bucket can come later if verification needs it.

### 3.2 Seller badge on profiles ✔
- Approved sellers show a **Seller** badge next to their name on their profile and profile card, and in the Shopping tab.
- Everyone else: on **their own** profile, a "Not a seller · Apply" chip (or "Application under review" / "Rejected – apply again"). On **other people's** profiles, no badge ✔.
- A paused seller's badge disappears while paused.
- Lives and live chat don't show the badge (chat is untouched); a seller's live card in discovery gets a 🛍 mark instead.

### 3.3 Products ✔
- Fields: **up to 5 photos** (first is the cover; shrunk on the phone to ~1280 px JPEG, ~250 KB), **name**, **price** (whole birr shown, stored in minor units with a `currency`, `ETB`), **caption** (one line), **description**, **category**, **condition** (new / used), **stock** (optional), optional **tags**.
- **Limit: 5 products per seller** ✔ (was 10 until 2026-12-09; sellers with more keep them but can't add), counted over products not deleted. The limit comes from the seller's **plan** (`FREE` = 5), so subscriptions later just add plans with bigger limits; staff can also give one seller a custom limit.
- The seller **edits and deletes** their products ✔, and can mark one **sold out** by hand (it stays visible as sold out, can't be shown in a live). There's no automatic sold-out ✔: no orders yet.
- Staff can **hide** a product (gone from everywhere but the seller sees "Hidden by Mela: <reason>"), **unhide**, or **remove** it ✔.
- Products can be **reported** by anyone (a new report target, `PRODUCT`, in the existing Reports flow).

### 3.4 Home tabs ✔
```
[ Shopping ]  [ Following ]  [ For You ]
```
- **Shopping** sits to the left of Following.
- Opening the app: **For You if at least one live is on, otherwise Shopping** ✔. Pull-to-refresh keeps the tab; the choice is made once per app open.
- **Shopping tab**:
  - top: **"Live shopping now"**, a row of sellers who are live, showing what they're showing right now;
  - **categories** as chips;
  - a **product grid** (cover, name, price, seller, "Live" mark when the seller is live);
  - the **search** box (3.7).
- **Endless scrolling, loaded a page at a time** ✔, never the whole catalogue at once:
  - the app asks for **20 products per page**; when the buyer is about **6 products from the end**, it fetches the next page in the background, so scrolling never stops at a wall. A small spinner shows at the bottom only if the network is slower than the scroll;
  - pages are fetched with a **cursor** (the last product's sort position), not a page number, so new products added meanwhile don't cause duplicates or skipped items;
  - the next page's **cover photos are downloaded ahead** (thumbnail size), so cards appear with their picture;
  - only what's near the screen stays in memory; scrolling far down a long feed doesn't slow the phone;
  - pull down to refresh from the top; a lost connection shows "Couldn't load more · Retry" at the bottom without losing what's already loaded.
- **Tapping a product** opens it **full screen**, and the buyer can **swipe up for the next product** in the same list, TikTok-style. The full-screen view continues from the same paged feed, loading more as they swipe.
- **Order of the feed**: products of sellers **live right now** first, then the newest, with a mix so one seller can't fill the screen (at most 2 of a seller's products in a row). Categories and search use the same paged loading.

### 3.5 Showing products in a live ✔
Two ways, freely mixed:
1. **By hand**: the seller holds the item to the camera; video as today. They can **tag** a product while doing it: a small tag (name and price) appears for everyone, tappable for details.
2. **From the shop**: the seller opens 🛍, taps **Show** on a product, and its photo appears **on screen for the seller and every viewer at once**. When the seller swipes its photos, everyone sees the same photo. The seller can **minimise** it to the tag (switching to "by hand"), drag it like the board, or **✕** to take it away.

Details:
- One product is shown at a time; showing another replaces it.
- It sits in the upper part of the stage, never over the chat.
- Late joiners see the shown product the moment they arrive (the live sends its current state on join, like the board).
- **Viewers tap** the shown product → a **half-screen detail sheet** with the live still playing above it: all photos (their own swiping, which doesn't change what others see), price, stock, description, seller, **Call**, **Message**, **I want this**.
- **🛍 for viewers**: every product the seller showed in this live, newest first, for anyone who missed one.
- **"I want this"**: a tap per product per live. The seller sees the count live on the shown product ("12 want this") and, after the live, **who** wanted what, so they can follow up. It's not a chat message.
- Moderators: by default only the host can show products; a moderator ability "Show products" can come later.
- A paused seller, or a hidden or sold-out product, can't be shown; showing one that gets hidden mid-live takes it off screen.

### 3.6 Contacting the seller ✔
- **Call**: opens the phone's dialer with the seller's business phone. No in-app calling.
- **Message**: opens a private chat with the seller, **starting with a product card** (photo, name, price) like shared lives today.
- **Who can message whom** ✔:
  - **an approved seller can be messaged by anyone** (with or without a product, follow or not), and can reply to whoever wrote;
  - **someone who isn't a seller** can only be messaged by **friends** (people who follow each other), as today;
  - while a seller is **paused or revoked**, the friends-only rule applies to them again: strangers can't send new messages (the conversation history stays);
  - blocking works as today in both directions, and messages to sellers are rate-limited and reportable against spam.
- The app's message button follows the same rule: shown on a seller's profile for everyone, on others' only for friends.
- Every Call or Message tap is recorded as a **product contact** (buyer, product, channel, live if any). The seller sees "people who contacted you about this", and later these become **orders**.

### 3.7 Search ✔
Search products "in every way":
- **Words** in name, caption, description, tags, category and the seller's shop name, display name and username.
- **Spelling mistakes and partial words**: "shoos" finds shoes, "dres" finds dress (trigram similarity), plus full-text ranking.
- **Filters**: category, price from–to, condition, in stock, seller live now, city.
- **Sort**: best match, newest, price low→high, price high→low.
- **Amharic and English** both: full-text with the language-neutral (`simple`) configuration and trigrams; tested on Amharic before release.
- Sellers searchable too ("shops"), and the existing people and lives search stays.
- Database: PostgreSQL `pg_trgm` extension with a trigram index on a lowercase search text (decision 6); full-text rank is computed for the matches only, so no stored `tsvector` is needed.

### 3.8 Console ✔
New **Shop** section (permissions `VIEW_SHOP` / `MANAGE_SHOP`):
- **Seller applications**: queue with the applicant's profile, counts (followers, lives hosted, reports); approve / reject with a reason.
- **Sellers**: search; each seller with status, plan and limit, products, lives, contacts, reports; **pause selling** with a reason (badge off, products hidden from buyers, can't add or show products; a notification tells them, with the reason), **resume**, **revoke** seller status, **change product limit**.
- **Products**: search and filter like the app plus hidden/removed; **hide / unhide / remove** with a reason; open the seller.
- **Reports**: product reports in the existing Reports page.
- **Overview and Analytics**: sellers, products, contacts and "I want this" taps per day.
- A live's page in Lives shows which products were shown and when.

### 3.9 Audit log ✔
Every step is recorded (category `SHOP` in the audit catalog):
- `seller.applied`, `seller.approved`, `seller.rejected`, `seller.paused`, `seller.resumed`, `seller.revoked`, `seller.updated`, `seller.limit_changed`;
- `product.created`, `product.updated`, `product.deleted`, `product.sold_out`, `product.hidden`, `product.unhidden`, `product.removed`;
- `product.shown` / `product.unshown` (in which live), `product.contacted` (channel), `product.wanted`.

Each entry carries who, which seller or product, the reason where there is one, and before/after values for edits.

### 3.10 Web player
Browser viewers (iPhone users through share links) see the shown product and its detail sheet, Call and Message, and a product link opens the product page. Applying and managing a shop stay in the app.

## 4. Data model (new)

```
SellerProfile  userId (PK) · status PENDING|APPROVED|REJECTED|PAUSED|REVOKED · shopName · phone · city ·
               category · about · plan FREE · productLimit? (staff override) · appliedAt · decidedAt ·
               decidedById · decisionReason · pausedAt · pausedReason
Product        id · sellerId · title · caption · description · priceMinor (Int) · currency ·
               category · condition · stock? · tags[] · status ACTIVE|SOLD_OUT|DELETED ·
               hiddenAt · hiddenById · hiddenReason · searchText (trigram-indexed) · createdAt · updatedAt
ProductPhoto   id · productId · url · position
LiveShowcase   on Stream: showcaseProductId · showcasePhoto · showcaseMinimized · showcaseX · showcaseY
LiveProduct    streamId · productId · firstShownAt · lastShownAt   (the 🛍 list, the console's history)
ProductWant    productId · userId · streamId · createdAt          ("I want this", one per live)
ProductContact productId · buyerId · channel CALL|MESSAGE · streamId? · createdAt
```
- `NotificationType`: `SELLER_APPROVED`, `SELLER_REJECTED`, `SELLER_PAUSED`, `SELLER_RESUMED`.
- `ReportTargetType`: `PRODUCT`. `DirectMessage`: optional `productId` (the product card), like `streamId` for shared lives.
- `AdminPermission`: `VIEW_SHOP`, `MANAGE_SHOP`. Audit category `SHOP`.

**Ready for later, not built now:**
- `SellerPlan` table with limits and prices, and `SellerSubscription`, so plans and limits move out of code;
- `Order` (buyer, product, quantity, price at the time, status `PENDING → PAID → SHIPPED → DELIVERED / CANCELLED`), `Payment` (provider, e.g. Telebirr or Chapa, reference, status), `Payout` to sellers, `Review`.

A contact can become an order; stock goes down when an order is paid, which is where automatic sold-out comes in.

## 5. Backend modules

- `sellers/`: apply, my seller profile, public seller info; plan limits.
- `products/`: CRUD with the limit, photo upload URLs (`products/<sellerId>/<uuid>.jpg` through the existing `StorageProvider`), sold out, public product and shop pages, search.
- `showcase/` (like `live-board/`): show / swipe / minimise / move / take away, realtime broadcast, state on join, the 🛍 list, "I want this".
- `admin/shop/`: applications, sellers, products, actions, analytics.
- Changes elsewhere, kept small:
  - discovery: a 🛍 mark on sellers' lives and the "Live shopping now" row;
  - notifications: the 4 new types;
  - reports: the `PRODUCT` target;
  - direct messages: the product card and the seller exception;
  - audit catalog.
- **Not changed: live chat.**

## 6. Phases

| # | Phase | App | Backend | Console |
|---|---|---|---|---|
| 1 | **Sellers** | Apply screen, application status, Seller badge | Seller profiles, approve/reject, notifications, audit | Applications, Sellers (pause/resume/revoke), audit |
| 2 | **Shop and products** | Shop tab on profiles, add/edit/delete/sold out, product page | Products, photos, limit by plan, audit | Products page: hide/unhide/remove; product reports |
| 3 | **Shopping tab and search** | Shopping \| Following \| For You, default tab rule, grid, categories, search with filters | Search (full-text + trigrams), "live now" | Product search |
| 4 | **Live showcase** | 🛍 Show, synced photos, tag/minimise, drag, viewer sheet, 🛍 list, I want this | Showcase state and events, live products, wants | A live's shown products |
| 5 | **Contact** | Call, Message with product card | Contacts, DM product card and seller exception | Contacts per seller and product |
| 6 | **Later** | Checkout, orders, reviews, live prices, auctions | Payments (Telebirr/Chapa), orders, payouts, plans/subscriptions | Orders, payouts, plans |

Phases 1–5 together make the first live shopping release; each can ship on its own (1+2 first, then 3, 4, 5). The web player follows phases 4 and 5.

## 7. Risks

- **Fake or illegal products**: approval, reports, hiding, pausing and the audit log; a written seller policy (what may not be sold) shown when applying.
- **Spam messages to sellers**: messages about a product only, rate-limited, blockable and reportable.
- **Phone numbers on show**: only to signed-in users, revealed when they tap Call, and recorded on each tap.
- **Big catalogues**: the Shopping feed and search always load in pages (3.4), with database indexes on the feed's sort order, so they stay fast with thousands of products.
- **Bandwidth**: product photos are small and served through CloudFront (1 TB/month free); the live video doesn't change.
- **Search in Amharic**: tested with real product names before release.

## 8. Decisions

1. **Messaging** ✔: anyone can message an approved seller; non-sellers are friends-only (3.6).
2. **"Not a seller" badge** ✔: only on the person's own profile, with "Apply"; others see the Seller badge or nothing.
3. **Seller's phone** ✔: revealed when the buyer taps Call, and recorded.
4. **Categories** ✔: Clothing, Shoes, Beauty, Phones & electronics, Home, Kids, Food, Other. Staff-editable later.
5. **Staff and products** ✔: staff hide, unhide and remove; only the seller edits.
6. **Database extension** ✔: the search migration enables `pg_trgm`; if the production database user isn't allowed to, devops runs `CREATE EXTENSION pg_trgm;` once before that release.
7. **Shopping feed** ✔: endless scrolling, 20 products a page by cursor, next page fetched ahead, full-screen swipe from product to product (3.4).

## 9. To do: next live shopping features (2026-12)

Chosen by the product owner on 2026-12-11; not built yet. Each makes showing a product on camera easier for the seller or more engaging for viewers, and none needs payments.

### 9.1 Quick show (without uploading) - to do
- In the live, the seller taps **Quick show**, types a name and price (for example "Black leather bag - 1,500 Birr") and may snap one photo with the camera.
- It goes up on screen like a shop product: viewers tap it, see the price, and tap **I want this**, **Call** or **Message**.
- It belongs to that live only. It is **not** saved to the shop, so it doesn't use a product slot (the free plan has 5), and it's gone when the live ends.
- Later, with subscriptions: **Save to my shop** on a quick item, which needs a free slot.
- Open questions: is the photo kept after the live (for the seller's "people who want this" list)? Can staff see quick items in the console (they should, for reports)?

### 9.2 "Showing next" lineup - to do
- Before or during the live, the seller picks and orders the items they'll show (shop products and quick items).
- Viewers see a small **Coming up** strip (the next 2-3 items), so someone waiting for one item stays to see it.
- The seller taps **Next** to put the next item on screen: no searching the list while talking to the camera.
- Late joiners get the lineup with the room state, like the shown product.

### 9.3 Ask the host - to do
- On the shown product's sheet, viewers tap a quick question: **Show the back**, **Sizes?**, **Is it original?**, **Show it closer**, **Price for 2?**, or type a short one.
- The host sees them in a small list beside the product, grouped and counted ("Show the back ×7"), apart from the chat, and taps **Answered** after showing it.
- Not a chat message (the chat stays untouched, section 1). Limited per person, and the host can clear the list.

### 9.4 Recording as a live setting - to do
- Today a live is kept out of screen recordings and screenshots for every viewer, and the host allows viewers **one by one** from their profile card (features/streams.md, "Recording permission"). With many buyers in a live that's too much work for the host.
- New: on the go-live preview, next to **Who can watch**, a **Who can record** setting, chosen once for the whole live: **Nobody** (default, as today) or **Everyone** (no protection for any viewer).
- The host can change it during the live from the live settings; viewers' phones follow at once (protection on or off), and late joiners and reconnects get it with the room state.
- Open question: keep the per-viewer **Allow recording** for "Nobody" lives, or remove it to keep things simple?
