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
