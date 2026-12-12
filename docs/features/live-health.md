# Live health

## What it does

Shows how each live's video and sound really reached people, so a complaint like "the video is bad / net net" can be traced to its cause instead of guessed:

- **the host's upload** (their phone couldn't send the camera, so everyone got less),
- **the server** (its bandwidth or its route to viewers: everyone broke up at the same moments while the host's upload was fine),
- **the viewers' own networks** (some viewers struggled, at different times than the others),
- **the connection type** (TCP instead of UDP, relays, a far-away server).

While a LiveKit live is on, the host's, each guest's and each viewer's app reads WebRTC's own statistics every 10 seconds and sends a minute's worth at a time. The console's **Live health** page (Monitor section, `VIEW_LIVES`) lists measured lives with a grade, and a live's page explains in plain words what went wrong. Its numbers, minute by minute and per person, back that up.

Measured from the app version after 1.0.21. Viewers on the web player, older apps and Agora lives don't report: the page says when the host or the viewers didn't.

## What is measured

Each reading covers the window since the last one (about 10 s). Per phone:

| | Fields | Meaning |
|---|---|---|
| Connection | `network`, `protocol`, `candidate`, `rttMs`, `quality`, `reconnects` | Wi-Fi/mobile data; UDP or TCP; straight or through a relay (`relay` = TURN); round trip to the server; LiveKit's grade; connection drops |
| Sending (host, guests) | `sendKbps`, `sendWidth/Height/Fps`, `sendLayers`, `limitBandwidthPct`, `limitCpuPct`, `sendLossPct`, `sendRttMs`, `availableOutKbps`, `encoder`, `sendKeyFrames`, `sendPli`, `steadySend`, `brightness` | Upload in all simulcast layers; the biggest layer's picture; **share of the window the phone lowered the video because its upload (bandwidth) or processor (cpu) couldn't keep up** (WebRTC's `qualityLimitationDurations`); packets the server reported lost; WebRTC's estimate of the available upload; **full pictures (key frames) the biggest layer sent** (`keyFramesEncoded`) and **how often the server asked for one** on any layer (`pliCount` + `firCount`) - every viewer arriving, home preview or viewer who lost the picture asks (2026-12-11, [video-quality-plan.md](../video-quality-plan.md) item 4); the **encoder of the biggest layer being sent** - `VideoToolbox` is an iPhone's hardware H.264, `libvpx` is VP8 on the processor (item 5). With a backup codec on (VP8 next to an iPhone's H.264), each layer is listed once, from the codec really sending it. **`steadySend`**: the phone sent one steady copy for a weak upload (item 10; null from older apps); **`brightness`**: the host's picture, 0 black - 100 white, from the thumbnail frame taken every minute (item 13; a lit room is about 45) |
| Receiving the host (viewers, guests) | `recvKbps`, `recvWidth/Height/Fps`, `recvLossPct`, `jitterMs`, `freezes`, `freezeMs`, `framesDropped`, `delayMs`, `decoder`, `pausedMs` | What arrived; video packets lost; freezes (WebRTC's `freezeCount`); average time video waited in the buffer; time the server stopped the video (sound only) because the download couldn't carry it |
| Sound from the host | `audioKbps`, `audioLossPct`, `audioConcealedPct` | **Sound the phone had to make up** for what didn't arrive (`concealedSamples` minus silence), heard as robotic or cut-up voice |

App: `lib/features/live_stream/video/live_health_probe.dart` (`LiveHealthProbe` reads the track's sender and receiver stats, and a backup codec's sender; `LiveHealthStats` turns WebRTC's running totals into one window, and drops a counter that went down after a reconnect), `lib/features/live_stream/live_health_reporter.dart` (every 10 s; uploads 6 readings at a time and the rest when leaving; a failed upload is dropped, never retried). `HostVideoSession`/`ViewerVideoSession.sampleHealth` (`video_session.dart`); Agora returns null. Started by `go_live_screen.dart` (host) and `viewer_screen.dart` (viewer, or guest while on stage; only the live on screen, never home previews). No video passes through it, only numbers.

## How it is judged

`src/admin/live-health/live-health-report.ts` (`buildHealthReport`, pure) groups readings per person and role, and per minute. It grades each person and the live:

| | Fair from | Poor from |
|---|---|---|
| Video lost on the way | 2% | 5% |
| Freezes a minute | 0.5 | 2 |
| Time on sound only | 5% | 20% |
| Sound made up | 3% | 8% |
| Host held back by its upload | 15% | 40% |
| Round trip (a finding, not a grade) | 150 ms | 250 ms |
| Host's full pictures a minute (a finding, not a grade) | 12 | 30 |

A live is poor when its host is poor or half its viewers are; fair when the host is fair or a quarter of viewers aren't good. Findings, most serious first:

- the host's upload held the video back / kept up; the host's phone too busy to encode; the host's video lost before the server; **the host's phone sent too many full pictures** (`KEY_FRAMES`: from 12 a minute, one every 5 s, a warning; from 30, one every 2 s, a problem) - each is several times an ordinary frame, so many leave less of the upload for detail and every viewer's picture gets softer; LiveKit's `pli_throttle` (`infra/livekit/livekit.yaml` in mela-backend) limits how often the server passes the asks on. The rate counts only readings from apps that report it (`keyFramesPerMinute`, `pliPerMinute` per person; null before); **the host's phone sent one steady copy N% of the time** (info, `steadyPct`); **the host's picture was dark** (`brightness` median under 25, a warning),
- **most viewers broke up at the same moments** (in ≥ 20% of the minutes with 2+ viewers, ≥ 60% of them broke up) **while the host's upload struggled** (host network) **or was fine** (server bandwidth or route),
- otherwise: some viewers poor at different times (their networks, how many on mobile data), or viewers received well,
- sound only, sound breaking up, people on TCP or a relay, round trip,
- **server sent out up to X of Y Mbps**: the sum of what the reporting phones received each minute (roughly the server's egress; web viewers and older apps add to it). Y is `SERVER_MBPS` in `admin-live-health.service.ts`: **1000** since 2026-12-10, when LiveKit moved to its own server in Amsterdam with 1 Gbps (50 before, on the shared VPS). Fixed in code, not an `.env` setting - change it when the server moves. The detail page's "Server sent out" chart draws the limit as a line only once a minute reaches a quarter of it; below that the chart scales to the bars and names the limit in its title ("far below the 1000 Mbps limit"), so a few Mbps against 1 Gbps still shows (`barScale`, `health-format.ts`).

## API

- `POST /v1/streams/:id/health` (app, signed in; 20 a minute): `{ samples: LiveHealthSampleDto[] }` (≤ 30). Readings for a live that ended over 10 minutes ago are ignored; a reading whose time is more than 15 minutes off is stored at arrival. `src/live-health/` (`LiveHealthController`, `LiveHealthService`).
- `GET /v1/admin/live-health?days=1|7|30&page=` (`VIEW_LIVES`): measured lives, newest first, with headline numbers and grade (`AdminLiveHealthService.list`).
- `GET /v1/admin/live-health/:streamId`: the live in full: `summary`, `findings`, `people` (with accounts), `timeline` per minute, `truncated` (only the first 40,000 readings).
- `GET /v1/admin/live-health/export?days=&streamId=`: the latest 10 measured lives (or one), each in full, **people as "Host", "Guest 1", "Viewer 3", no accounts**. Audited `live_health.exported`.

## Console

`src/features/live-health/`:
- `LiveHealthPage`: the list, `/live-health`, 24 hours / 7 days / 30 days. **Export latest lives**.
- `LiveHealthDetailPage`: `/live-health/:streamId`, with "What it says" (findings), the numbers, minute-by-minute bars (host upload, share of viewers who broke up, server output against its limit) and a table view, and everyone measured (the host's **Sent** column ends with "N full pictures/min", amber from 12, "one steady copy N%" and "brightness N%", amber under 25; the export adds **Steady copy** and **Brightness** columns). **Export this live**, **Open the live**. Refreshes every 30 s while the live is on.
- A live's page in Lives has **Connection health**.

## Exporting

**Export** downloads `mela-live-health-<date>.md` (`health-export.ts`): per live, headline numbers, findings, a table of people and a minute-by-minute table. It contains no accounts, so it's safe to hand to whoever tunes the video.

## Storage

`LiveHealthSample` (`live_health_samples`), migrations `20261207090000_live_health_samples` , `20261216090000_live_health_key_frames` (`sendKeyFrames`, `sendPli`) and `20261217090000_live_health_steady_light` (`steadySend`, `brightness`): one row per person per ~10 s (a 1-hour live with 10 viewers: about 4,000 rows). Removed with its live (cascade); `userId` is set to null when an account is deleted. `LiveHealthSweeper` deletes readings older than 30 days every 6 hours. The Data page can clear them too ("Live connection health").

## How to modify

- Thresholds and wording: `live-health-report.ts` (`LOSS`, `FREEZES`, `PAUSED`, `CONCEALED`, `HOST_LIMIT`, `KEY_FRAMES` - mirrored by `KEY_FRAMES_WARN` on the console's detail page - `RTT`, `findingsOf`).
- A new measurement: read it in `LiveHealthStats` (app), add it to `LiveHealthSampleDto`, the Prisma model (migration), `READING_SELECT`/`HealthReading`, and the console types.
- How often: `LiveHealthReporter.every` / `perUpload` (app).

## How to remove

Unregister `LiveHealthModule` (`app.module.ts`) and `AdminLiveHealthController`/`AdminLiveHealthService` (`admin.module.ts`); drop `LiveHealthSample`, the `LiveHealthRole` enum and the relations on `User`/`Stream` (migration); remove `liveHealth` from the Data page sets (`admin-data.service.ts`) and `live_health.exported` from the audit catalog. In the app, remove the reporter from `go_live_screen.dart`/`viewer_screen.dart` and `sampleHealth` from the sessions. In the console, remove `features/live-health`, the two routes and the nav item, and the Lives page link.

## Tests

- Backend: `src/live-health/live-health.service.spec.ts` (storing, late readings, sweep), `src/admin/live-health/live-health-report.spec.ts` (grades and each finding: host upload, server, single viewer, TCP/far server/capacity, missing reports, sound, full pictures a minute, one steady copy, a dark picture).
- App: `test/live_health_test.dart` (windows from WebRTC stats for a host and a viewer - full pictures and the asks for them included - reconnects, the reporter's batching and stop).
- Console: `health-export.test.ts`, `LiveHealthPages.test.tsx`.
