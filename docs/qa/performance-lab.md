# Controlled performance lab

Run against a closed local preview build (never the production site):

```
PUBLIC_SITE_ENV=preview npm run build
npm run preview -- --port 4322
# In a second terminal:
node scripts/performance-lab.mjs
```

CI captures three cold-context runs per route (home, collections, studio, menu and closed enquiry), using 390×844, DPR 2, 4× CPU slowdown, 150 ms latency, 1.6 Mbit/s download and 0.75 Mbit/s upload. Normal motion. External requests blocked; no customer data. Chrome DevTools Protocol applies the profile; the existing Playwright dependency suffices. The installed Chrome version and profile are recorded with each result. See https://chromedevtools.github.io/devtools-protocol/tot/Network/ and https://chromedevtools.github.io/devtools-protocol/tot/Emulation/.

Record medians and raw samples; layout shift uses session windows; long-task blocking time is a fixed-observation diagnostic, not Lighthouse TBT or INP. No field CWV, Lighthouse score or commercial-launch approval is implied. Closed enquiry performance does not establish the open form's performance. Legacy photos deliberately absent from Git may reduce measured traffic; do not compare incomplete media with a complete deployment. Run the same profile with approved local media before release. Hard checks enforce no overflow, no unhandled errors, no unsolicited MP4, a decoded home hero and closed intake. Timing values are observations until a stable, complete-media baseline is established; do not introduce arbitrary passing thresholds or waive the constitution's targets. No new service, package or paid infrastructure.

## First completed baseline (30 Nov 2026)
Run 46358924721: median LCP in ms home 1736, collections 808, studio 1028, menu 692, closed enquiry 648. Median total transfer bytes 268898, 101746, 325246, 116128, 80874 respectively. Home session-window layout shift 0.000358; other route medians 0. Median long-task blocking diagnostic 0 ms across all five. The prior trial stopped because the assertion incorrectly prohibited visible Studio playback; corrected lab requires no MP4 on other routes and permits only the visible first Studio clip. Home/collections omit legacy pictures in CI, so these values are an incomplete-media baseline, not a release performance certification. Artifact ID 15350160417.

## Responsive hero improvement (30 Nov 2026)
Baseline main 67ea7c1 (46359837002): 1740/1644/1692 ms homepage LCP, median 1692 ms, 268972 transfer bytes. Candidate #30 (46360075810): 1164/1292/1228 ms, median 1228 ms (27.4% lower), 244045 bytes (24927 fewer), layout-shift median unchanged at 0.000358; median long-task blocking diagnostic 0 ms both. Each candidate sample requested only `/atelier/img/cut-blush-448.webp` (46442 transfer bytes); no original duplicate. The generated 256/448 derivatives passed dimension, alpha, metadata, size and composited pixel-error checks. Visual archive 15350082343 manually inspected at 320x568, 390x844 and 1440x900; desktop original, same mobile composition. These are separate runner executions of the same profile, not statistical field proof. The 1.2 s target is not yet consistently met. Legacy images absent in CI reduce measured traffic; full-media benchmarking remains a release gate. No layout redesign, remote image service or production deployment.
