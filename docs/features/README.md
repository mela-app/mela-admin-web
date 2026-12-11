# Feature Documentation Index

Every backend feature module ships with a short doc here explaining how to
**add to it**, **modify it**, and **remove it** - so extending this app
later doesn't require reverse-engineering the codebase first. This is the
practical follow-through on the architecture principles in
[live-streaming-plan.md §4.1](../live-streaming-plan.md).

**Where the code is.** The apps now live in four repositories; these docs
keep the paths of the repository they were written in: `apps/backend/...`
is **mela-backend**, `apps/mobile/...` **mela-mobile**, `apps/web/...`
**mela-web** and `apps/admin-web/...` **mela-admin-web** (where these docs
are). `infra/...` and the dev `docker-compose.yml` are in mela-backend.

## Template for a new feature doc

When you build a new feature module (Phase 1+), create
`docs/features/<feature>.md` using this structure:

```markdown
# <Feature name>

**Location**: `apps/backend/src/<folder>` (+ mobile/admin-web paths if applicable)
**Plan reference**: plan §X.Y
**Depends on**: <other modules/services it imports>
**Depended on by**: <other modules that import this one, if any>

## What it does
2-4 sentences.

## How to add to this feature
E.g. "add a new banned-phrase rule": which file, which function, any migration needed.

## How to modify this feature
Behavior that's expected to change over time and where it lives.

## How to remove this feature
Exact steps: which module(s) to unregister from `app.module.ts`, which
Prisma models/migrations to drop, which other modules' imports to clean up.
Call out anything that will break if this is removed without those steps.

## Tests
Where its tests live and what they cover.
```

## Status

| Feature | Doc | Status |
|---|---|---|
| Permissions | [permissions.md](./permissions.md) | Done (Phase 0) |
| Domain events | [events.md](./events.md) | Done (Phase 0) |
| Video provider | [video-provider.md](./video-provider.md) | Done (Phase 0) |
| Auth | [auth.md](./auth.md) | Done (Phase 0) |
| Users | [users.md](./users.md) | Done (Phase 0) |
| Streams (go live/watch) | [streams.md](./streams.md) | Done (Phase 1) |
| Realtime (Socket.IO, presence) | [realtime.md](./realtime.md) | Done (Phase 1) |
| Chat & likes | [chat.md](./chat.md) | Done (Phase 2) |
| Storage (presigned uploads) | [storage.md](./storage.md) | Done (Phase 3) |
| Social (profiles, follows, search) | [social.md](./social.md) | Done (Phase 3) |
| Moderation & block | [moderation.md](./moderation.md) | Done (Phase 4) |
| Host-delegated moderators (with abilities) | [moderators.md](./moderators.md) | Done (Phase 4) |
| Notifications | [notifications.md](./notifications.md) | Done (Phase 5) |
| Share links & deep links | [share.md](./share.md) | Done (Phase 5) |
| Web player (share links play in the browser) | [share.md](./share.md), [auth.md](./auth.md) (web sign-in), [realtime.md](./realtime.md) (watch-only sockets) | Done (2026-09-30) |
| Host photos in chat | [chat.md](./chat.md), [storage.md](./storage.md) | Done (2026-09-30) |
| Recording permission (no screen recording unless the host allows) | [streams.md](./streams.md), [realtime.md](./realtime.md) | Done (2026-09-30) |
| Direct messages between friends (Inbox tab; web player inbox; the console's Private messages) | [messages.md](./messages.md), [admin.md](./admin.md) | Done (2026-09-30) |
| Guests | [guests.md](./guests.md) | Done (Phase 6) |
| Mute/unmute (all four kinds, plan §6.7) | [moderation.md](./moderation.md) (room chat mute), [guests.md](./guests.md) (mic lock), [social.md](./social.md) (personal chat mute), [chat.md](./chat.md) | Done (Phase 7) |
| Low bandwidth: Data Saver, offline banner | [streams.md](./streams.md), [realtime.md](./realtime.md) | Done (Phase 7) |
| Admin console & audit trail | [admin.md](./admin.md) | Done (Phase 8) |
| Live chat by host and day (console) | [admin.md](./admin.md), [chat.md](./chat.md) | Done (2026-10) |
| App updates (update prompts, required updates, what's new) | [app-updates.md](./app-updates.md) | Done (2026-10) |
| Reports (in the app; the console's Reports page) | [moderation.md](./moderation.md), [admin.md](./admin.md) | Done (2026-10) |
| Live studio: Beautify (beauty, filters), Effects and Makeup (coming soon), Settings, live quality | [streams.md](./streams.md) | Done (2026-10) |
| Hosting restrictions and appeals (pausing a host's streaming because of a live) | [hosting-restrictions.md](./hosting-restrictions.md) | Done (2026-10) |
| Account deletion (in the app, by a super admin, and the `/delete-account` page) | [auth.md](./auth.md) | Done (2026-10) |
| For You ranking, live search, followers'/friends' lives, live pictures, scheduled lives with reminders | [streams.md](./streams.md) | Done (2026-10) |
| Several API instances (Redis adapter, per-instance presence), LiveKit webhooks | [realtime.md](./realtime.md) | Done (2026-10) |
| Pushes for direct messages | [notifications.md](./notifications.md) | Done (2026-10) |
| The user page's whole record: reports, hosting, blocks, staff notes | [admin.md](./admin.md) | Done (2026-11) |
| Analytics: active users, retention, watching, top hosts, install sources | [analytics.md](./analytics.md) | Done (2026-11) |
| Campaigns: push campaigns, in-app banners, featured hosts | [campaigns.md](./campaigns.md) | Done (2026-11) |
| Live health: how each live's video and sound reached people, measured by the apps | [live-health.md](./live-health.md) | Done (2026-12-07) |
| Shop (live shopping): sellers - applying, approval, pause/revoke, Seller badge; products - shop on profiles, product page, staff hide/remove; Shopping tab, feed and search | [shop.md](./shop.md) | Phases 1-3 done (2026-12-12) |
| Brand (Mela logo, icons, splash) & production Docker deploy | [Brand assets](../../README.md#brand-assets) (this repository's README), [../deployment.md](../deployment.md) | Done (Phase 9) |

Phase 1.5 (hardening) changes `auth`, `realtime`, and `streams` in place rather than adding new modules — update those docs as each task lands. See [task-breakdown.md](../task-breakdown.md) for the phase map.
