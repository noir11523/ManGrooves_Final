# ManGROOVES verification · 21 December 2026

Web release **a2cdf39** on `enhancement/preservation-20261220`. [Production](https://mangrooves-php.vercel.app) pointed to `dpl_J3K74fbeDq86LRU9Y9LkJL5eHzHm` in READY state. This report updates the earlier rollout notes. No production SQL, policies, secrets, scientific rules, Edge code or APK changed in this release.

## Completion matrix

The [page and role matrix](access.csv) matched the current Chrome run on XAMPP for every entry. It covers 42 routes and variants for guest, Guardian, Expert and Administrator. Results were 109 rendered, 1 limited, 33 login redirects, 6 dashboard redirects and 19 denied. Opening a report through an admin URL does not grant review authority. Local pages used controlled API fixtures. A rendered page indicates access and layout coverage only.

| Area | Status | Evidence and scope |
|---|---|---|
| Access, users, expert applications and settings | VERIFIED locally | Login, registration, recovery, access boundaries and private ID workflows. No real mail or OTP sent. |
| Reporting, location and photos | FIXED on web | Live map refresh retains the active pin, viewport, applied search and pending text. Tests covered form recovery, failed uploads and location restrictions. Existing wizard layout and bilingual choices preserved. |
| Scientific validation | FIXED on web | Corrected review-history refresh source. Unsent Expert feedback survived simulated updates. Role, correction, rejection and scoring checked in local suites. |
| Sites, clusters and timeline | FIXED on web and in Flutter source | Refresh site and report maps without replacing the last good result on request failure. Verified site sharing, historical count and access checks locally. |
| Dashboard and analytics | REFINED and FIXED on web | Authenticated PHP sections refresh counters, follow-ups and latest reports. Totals share a row on larger screens. Filtered PDF metrics tested against API fixtures. |
| Recognition and certificates | PRESERVED and VERIFIED locally | Awards, ownership, temporary links and public QR verification. Report changes also invalidate the badges read. |
| Audit and notifications | OPTIMIZED and VERIFIED in staging | Owner-only notification and Administrator-only audit signal. Resume notifications used one request instead of three. |
| Flutter | VERIFIED in tests, PENDING device release | Private updates enabled by default for configured clients. Added report map and site listeners. Distributed APK is unchanged. |
| Hosting | VERIFIED on Vercel and XAMPP, PENDING Azure | PHP and browser code use existing endpoints. Azure still needs HTTPS, environment, routing, upload and session checks on a real host. |

### Browser and test evidence

- 110 visible cases at 320, 390 and 1366 px, 330 viewport checks with styles loaded. No page exceeded viewport width. Eight representative screens across seven modules passed both 125% and 200% zoom. No blanket spacing changes.
- Expert Analytics page heights in pixels, same fixture. At 320 px, 2164 to 2099. At [390 before](final/analytics-before-390.png) and [after](final/analytics-after-390.png), 2055 to 2011. At [1366 before](final/analytics-before-1366.png) and [after](final/analytics-after-1366.png), 1938 to 1794.
- XAMPP PHP lint passed 18 files. Vercel package passed 32 checks, web 66, image transfer 9, Deno quality 14 and integration 105. Integration used isolated PostgreSQL with Auth and Storage doubles. Flutter analysis was clean with 169 tests passed and one opt-in local discovery test skipped.
- JPG, PNG, WebP and focused close-ups passed fixture checks. Blurred, dark, overexposed, low-contrast, undersized, corrupt and renamed duplicates were rejected. Checked transfer hashes, a 5 MiB parser boundary, combined budget, 10 vs 11 files, retry and valid photos around an invalid selection. Flutter preserved original bytes for four in-limit fixtures. Chrome at 320 and 1366 px tested three images, 2× zoom, pointer pan, fit, previous, next and Escape. Real phone camera, gallery, GPS, high-resolution compression and flaky mobile networks still need device trials. No Android device was attached.

### Synchronization and performance

- Production read-only evidence included seven enabled change triggers, private channel policy and the existing live flag. Bundles, CSS, map script and APK checksum file matched the build. Public PHP, Edge and bridge responses succeeded, upload CORS returned 204, protected Edge reports returned 401 and Submit Report redirected guests to sign-in.
- Managed staging used temporary Auth users and test SQL transactions. All three authorized role sessions received report creation, site creation and report status updates. Guardian could not join Expert's private channel. The bundled web client and Flutter test client received signals. Temporary accounts and data were removed. Notification and audit delivery took 4.69 s and status delivery 4.65 s from starting the SQL command, including CLI and network delay. This is not screen render latency.
- Separately, Chrome with simulated changes updated dashboard, analytics and report list values for all three roles. It retained unsent searches and review text. Signal delivery and browser rendering were tested separately. A signed-in end-to-end production run across three real users and the released APK remains **PENDING**. Active edits intentionally defer refresh. Deletes, off-path changes and unobserved editors may still require a later read.
- Same visibility, focus and socket resume sequence in a simulated browser reduced bell reads from 3 to 1. Three public request samples before and after release in ms were 1810/354/494 and 765/352/355 for login, 3190/869/842 and 719/393/314 for Edge explore summary. Network and warmup vary. Edge code was unchanged. These do not establish a whole-system speedup. A small report/site status join took 0.815 ms in PostgreSQL. No new index justified. Real-device frame times, sustained load, full transfer costs and isolated PHP/JS execution timings remain unmeasured.

### Production data and recovery

**PRESERVED.** 33 validated foreign keys. The private schema relies on restricted grants. Do not expose it to client roles. Local restore tests rejected invalid references, duplicate awards, negative counts and unauthorized reads or audit deletion. A privileged direct update could still set a missing owner/time and score 99 in the rollback-only test. Keep writes in the application.

Read-only sample covered 12 reports, 5 verified and 7 pending. Checks found no missing required photo paths or coordinates, absent verification logs for verified reports, duplicate submission tokens or duplicate badge pairs. The following require review before any correction.

1. Compare the 41 unresolved references (23 notifications, 12 photo claims, 3 verification logs, 3 sites) with original backups and recorded deletions. Restore only proven links. Retain evidence if an original report cannot be recovered.
2. Review three Auth identities without profiles for incomplete signup or deliberate account removal. No application profile lacked Auth. Do not auto-create profiles.
3. Recompute the three inconsistent site totals in staging using verified history. Review four verified reports missing final species IDs and one verified Unknown condition. Three historical null scores had core totals of 6, 3 and 4. Preserve submitted snapshots and require scientific review.
4. Before any production fix, make fresh database, Auth and file backups, test restore, compare IDs and counts, replay proposed corrections in a transaction on a clone and request approval. Evaluate staged score-range and required-field checks against legitimate historical cases first. No production record was rewritten.

The isolated encrypted backup rehearsal matched 26 backed-up tables, 503 logical records and 114 file checksums. All 28 referenced report paths resolved with matching hashes and ownership. The 47 files unmatched by path require review, including reference assets. Do not delete them. The rehearsal used the earlier backup and did not restore hosted Auth. No current hosted recovery point was confirmed through the CLI. [Supabase backups](https://supabase.com/docs/guides/platform/backups) require separate copies of Storage files.

### Free plan and remaining release checks

The production database measured 35,460,787 bytes (about 7.1% of 500 MB) and 114 Storage objects used 53,696,430 bytes (about 5.4% of 1 GB). These are project measurements. **BLOCKED** on organization usage for monthly egress, Edge invocations, Realtime messages and peak connections, and billable active users. The 27 Auth identities do not measure MAU. Compare Dashboard Usage with [published quotas](https://supabase.com/docs/guides/platform/billing-on-supabase) and [Free pricing](https://supabase.com/pricing) before switching plans. Limits include 5 GB egress plus 5 GB cached egress, 500,000 Edge invocations, 2 million Realtime messages, 200 peak connections and 50,000 MAU. Watch repeated photo downloads, message fan-out, project inactivity and backup availability before the defense.

**Next checks.** Use a physical phone with the updated Flutter client and three authorized sessions on staging. Submit a mixed-photo report, review it, confirm notifications, counters, maps and timeline without reloading, and repeat after reconnect. Verify mail, GPS, filters and draft recovery. Keep production test records out of scientific results.

**Rollback.** Restore the previous Vercel deployment `dpl_2zADcmLdNA56F3Y6dq3d1zqRKhGN` and verify the alias. Revert commit `a2cdf39` on a clean branch for source rollback. Flutter can opt out at build time with `--dart-define=MG_LIVE_UPDATES=false`. No database rollback is needed for this release.
