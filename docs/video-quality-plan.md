# Video quality plan: TikTok-like lives

Goal: lives should look like TikTok Live on the same phones and networks: a clear picture on mobile data, video that starts at once, and a host's video that stays sharp and smooth. Customers come from TikTok and compare with it.

Status: chosen by the product owner on 2026-12-11. **Built** (2026-12-11, to be checked on phones and in Live health): 8, 1, 2, 3, 4, 5 (iPhone), 6, 7. **To do**: 5 on Android.

**Where we are.** LiveKit moved to its own server in Amsterdam on 2026-12-10 (24 cores, 64 GB, 1 Gbps or more), running the latest LiveKit. That removed the old 50 Mbps limit, where about 30 viewers at full quality filled the server and then everyone broke up at once. The items below are what is left; they are mostly in the app. How live video works today is in [features/video-provider.md](./features/video-provider.md).

**Before starting**: record a baseline from a few real lives on the new server in the console's **Live health** page ([features/live-health.md](./features/live-health.md)): freezes, picture size received, the host's sent size and frame rate, encoder, and CPU/bandwidth limits. Each change below is checked against it.

**Suggested order**: 8 (a few minutes), then 1 and 2 together, 3, 4, 5, 6, 7.

---

### 1. Clear picture on mobile data - built 2026-12-11

- **Problem**: viewers on mobile data always get the blurry 360p picture, even on fast 4G. In Ethiopia that's nearly every viewer.
- **Why**: Data Saver's default, **Automatic**, turns on whenever the phone is on mobile data (`dataSaverProvider`, `mela-mobile/lib/features/settings/data_saver.dart`), and Data Saver asks the server for the 360p copy only (`_applyDataSaver`, `video/livekit_video_session.dart`). It was set this way to protect the old 50 Mbps server.
- **To do**: **Automatic** no longer caps the picture on mobile data. The server already gives each viewer the best copy their connection can carry and drops to a lower one when it weakens - TikTok's "Auto". **Always on** keeps the 360p cap for people who want to save data. Reword the setting's description.
- **Decided** (product owner, 2026-12-11): no cap, like TikTok, plus a **one-time note** the first time a phone watches a live on mobile data: "Lives on mobile data use about 0.7 GB an hour. Turn on Data Saver to use less." with **Turn on** (sets Always on). Data Saver's **Always on** stays.
- **Built**: `dataSaverProvider` is true only for Always on; the new descriptions; the note (`MobileDataNote`, the viewer screen's `_offerMobileDataNote`) - [features/streams.md](./features/streams.md), "Data Saver".
- **Check**: Live health - picture size received by mobile-data viewers goes from 360p to 720p, with no more freezes than before.

### 2. Moving lives on the home screen on mobile data - built 2026-12-11

- **Problem**: on mobile data the home screen shows still pictures instead of moving lives, unlike TikTok.
- **Why**: home previews are off whenever Data Saver is on (`discovery_screen.dart`, `_syncPreview`), so with item 1's default they're off on mobile data.
- **To do**: play previews on mobile data too, on a lower copy (180p, about 0.2 Mbps, or 360p), and switch to full quality when the live is opened (with item 4). Keep previews off under **Always on**.
- **Built**: on mobile data with Automatic, previews play the 360p copy (`lightPreviewsProvider`, `LivePreviewPlayer.light`; 180p looked too blurry full screen); opening the live switches the same connection to full quality (item 4). Off under Always on.
- **Check**: the preview starts within about a second of the scroll settling; data used per minute of scrolling.

### 3. The host's weak internet blurs every viewer - built 2026-12-11

- **Problem**: when the host's upload is weak, every viewer gets a blurry picture, even viewers on great internet.
- **Why**: the host's phone sends 3 copies at once: 720p (up to 1.5 Mbps), 360p (0.7 Mbps) and 180p (0.18 Mbps) (`_paramsFor` / `_layersFor` in `livekit_video_session.dart`). WebRTC fills the smaller copies first and gives the rest to the 720p one, which it sends from about **1.25 Mbps of upload** (about 2.4 Mbps for all three at full); below that the phone drops the 720p copy and every viewer gets 360p. Full HD needs about 5 Mbps of upload. TikTok's host sends one stream and its servers make the copies.
- **To do**:
  - **Internet check on the go-live preview**, as TikTok LIVE Studio does: measure the host's upload before going live and pick Standard or Data saver for them; warn on Full HD when the upload can't carry it.
  - **A warning during the live** when the phone can't send the clear copy ("Your internet is weak - viewers see a lower quality"). The phone already knows this: the Live health probe reads the sent picture size and "limited by bandwidth" (`live_health_probe.dart`).
  - **Lighter copies**: about 720p at 1.2-1.5 Mbps, 360p at 0.45 Mbps and 180p at 0.12 Mbps - about 2 Mbps in total instead of 2.4 - only if the picture still looks as good on real phones.
- **Built**: the note during the live (`UploadWatch`, `_UploadNote` in `go_live_screen.dart`: "Weak internet - viewers see a lower quality..." or, when the processor is what held it back, "Your phone can't keep up..."), and under Full HD on mobile data: "On mobile data, Standard usually looks better: Full HD needs about 5 Mbps of upload." - [features/streams.md](./features/streams.md), "The host's weak upload".
- **Not done, on purpose**: the internet check before going live - the note says the same from the live itself, without a test costing the host time and data; and lighter copies - with WebRTC filling the small copies first, lighter ones would save under 0.1 Mbps.
- **Check**: Live health - the host's sent picture size and "limited by bandwidth" on weak uploads, before and after.

### 4. Black screen when opening a live - built 2026-12-11

- **Problem**: opening a live shows a black or still screen for a few seconds. On TikTok the next live is already playing when you swipe.
- **Why**: every live opens a new connection, even one already playing as a home preview (`LivePreviewPlayer` releases its session and the viewer screen creates another). The next live in the swipe feed isn't connected until it's swiped to (`feed/live_preview.dart` shows only its picture). Then the phone waits for a full picture from the host and the 1-second smoothing buffer.
- **To do**:
  - **Keep the home preview's connection** when the live opens: hand the running session to the viewer screen instead of reconnecting.
  - **Connect the next live in the swipe feed early**, muted and on the lowest copy, so a swipe shows video at once; let it go if the viewer doesn't swipe within a few seconds.
  - **Warm up the connection** for the live in view (LiveKit's `prepareConnection`).
- **Watch out**: every new viewer or preview asks the host's phone for a full picture, and too many of those make the host's video blurrier for everyone. Add that count (`pliCount` / `keyFramesEncoded`) to Live health first. If it climbs, LiveKit's `pli_throttle` setting limits it.
- **Built** ([features/streams.md](./features/streams.md), "Opening a live without a new connection"): Home hands its running preview to the live (`LivePreviewPlayer.handOver`, `LiveHeadStarts`); the swipe feed connects the next live a second after a swipe settles, receiving nothing until it's swiped to (`connectLiveAhead`) - not "on the lowest copy", which would still cost data and a full picture from that host for every viewer. Both run on the preview identity (`preview-<userId>`), so a block now removes it from the video too. Live health counts the host's full pictures and the asks for them (`sendKeyFrames`, `sendPli`; a finding from 12 a minute). Not done: `prepareConnection` - every live is on one server, already warm from the preview or the live before.
- **Check**: time from tap or swipe to the first picture, on a few phones; the host's full pictures a minute in busy lives (Live health) - if they climb past 12, tune `pli_throttle`.

### 5. Host's phone gets hot, video gets jumpy - built 2026-12-11 for iPhone

- **Problem**: in long lives, some hosts' phones heat up and the video drops to fewer frames or a smaller picture.
- **Why**: the VP8 codec has no hardware encoder on iPhones, and on Android only on phones whose chip has one; elsewhere 3 copies at 30 fps are encoded by the processor (software).
- **To do**: use **H.264**, which almost every phone encodes in hardware, with VP8 kept as LiveKit's automatic backup for anyone who can't receive H.264 (`videoCodec: 'h264'`, `backupVideoCodec` with `vp8`, in `livekit_video_session.dart`).
  - **iPhone first**: its hardware H.264 is reliable.
  - **Android after testing the most common phones** (Tecno, Infinix, itel, Samsung A): some phones can't run three hardware H.264 encoders at once, and the Android build has no software H.264 to fall back to - no video at all. Possibly two copies on Android.
  - Compare the picture at the same bitrate; H.264 can look softer than VP8.
- **Built** (iPhone): iPhone hosts and guests send H.264, with VP8 as LiveKit's backup at the same best copy (`videoPublishOptionsFor`, `livekit_video_session.dart`); the bitrates stay as they were. Live health takes the encoder name from the copy really being sent, and lists each copy once when the backup is on (the server takes at most 5) - [features/video-provider.md](./features/video-provider.md), "Publisher profile".
- **Not done yet**: Android - after the test on the common phones above.
- **Check**: Live health for an iPhone host - encoder `VideoToolbox` (was `libvpx`), "limited by CPU" near 0, frame rate through a one-hour live; Android viewers of an iPhone live (Tecno, Infinix, itel, Samsung A) - the picture plays, and their decoder name has `avc` (H.264) in it; the picture next to the same iPhone on the old build (H.264 can look softer); how hot the iPhone gets.

### 6. Shaky video when holding the phone - built 2026-12-11

- **Problem**: hosts hold the phone while showing products, and the video shakes. Shake also costs data, so the picture gets blurrier.
- **To do**: turn on the camera's **video stabilization** - on Android in the camera requests `MainActivity.kt` already sends for zoom and focus (`CONTROL_VIDEO_STABILIZATION_MODE`, and optical stabilization where the phone has it), on iOS in `AppDelegate.swift` (`preferredVideoStabilizationMode`). Stabilization crops the picture a little: a setting in the live studio, on by default.
- **Found while building**: WebRTC already turns on the lens's optical stabilization on Android, or else the older video stabilization - but Android only promises that one for a recorder's or an encoder's stream, and WebRTC's camera draws into a preview surface, so it may do nothing. Android 13's **preview stabilization** steadies every stream the camera sends. On iPhone WebRTC leaves stabilization off.
- **Built**: **Steady video** in the live studio's Settings, on by default ("Keeps the picture steady when you hold the phone. Cuts off a little at the edges."), kept for the next live; a guest's camera follows the choice saved on their phone. Android: preview stabilization where the camera has it (Android 13+, crops up to a fifth), else the lens's optical stabilization, else the older video stabilization; iPhone: the standard stabilization. Set on every camera start and in every request zoom and focus send. Crashlytics' log says which one a phone used: `live camera: steady preview|optical|video|standard|none` - [features/video-provider.md](./features/video-provider.md), "Camera settings"; [features/streams.md](./features/streams.md), the live studio.
- **Check**: hand-held test on 3 phones (one on Android 13+, one older), with Steady video on and off; zoom, tap to focus and the wider lens still work; how much it crops, and whether turning it on or flipping the camera makes the picture jump for a moment. iPhone: once there's an iOS build.

### 7. Dark, grainy picture in dim rooms - built 2026-12-11

- **Problem**: in shops and rooms with little light, the picture is dark and grainy, and grain also costs data, so the picture gets blurrier.
- **Why** (first idea): the camera is held at a fixed 30 fps, so it can't take longer exposures in dim light.
- **To do**: a **Low light** option (or automatic in the dark): let the camera go down to about 20-24 fps for more light (Android `CONTROL_AE_TARGET_FPS_RANGE`, iOS frame duration) and brighten a little. Also a tip on the go-live preview: "Face the light."
- **Found while building**: the other way round on Android - WebRTC asks the camera for its widest frame rate range up to 30 (5-30 fps on many phones), so in the dark it can slow to a few frames a second (a slideshow) and the picture is still dark and grainy. On iPhone the slowest frame rate was left to the camera format's default.
- **Built**: automatic, no option: the camera may slow down in the dark to 15 fps, no lower (Android `CONTROL_AE_TARGET_FPS_RANGE` from 15 to WebRTC's top; iPhone the slowest frame 1/15 s) - [features/video-provider.md](./features/video-provider.md), "Camera settings". On the go-live preview, a frame every 3 seconds says how bright the picture is; dark twice in a row shows "It's dark here - viewers will see a dark, grainy picture. Face a light or a window." - [features/streams.md](./features/streams.md), "A dark room".
- **Not done**: brightening in the app - in the dark the camera is already at its brightest, and brightening more only makes the grain bigger.
- **Check**: the same dim room side by side, before and after: the frame rate in Live health stays at 15 or more (it could fall far below before, on Android); the tip shows in a dark room and goes when the host faces a light; a normally lit room never shows it.

### 8. Live health still assumes the old 50 Mbps server - built 2026-12-11

- **Problem**: the console's Live health page judges "server sent out X of Y Mbps" against 50 Mbps, so on the new server it flags the server as full when it isn't.
- **To do**: `SERVER_MBPS = 50` in `mela-backend/src/admin/live-health/admin-live-health.service.ts` → **1000** (10000 if the 10 Gbps plan is chosen). Update the docs that still say 50 Mbps: [features/live-health.md](./features/live-health.md), and the **Capacity** note in [features/video-provider.md](./features/video-provider.md).
- **Built**: `SERVER_MBPS = 1000`, the docs, and the "Server sent out" chart no longer flattens its bars against a 1000 Mbps line (it names the limit in its title until a minute reaches a quarter of it - `barScale`).
- **Check**: the Live health page shows "of 1000 Mbps".

---

**Later, not in this list**: a backup connection on port 443 (TURN/TLS, commented block in `infra/livekit/livekit.yaml`) for viewers on networks that block live video - when a subdomain and certificate are ready.
