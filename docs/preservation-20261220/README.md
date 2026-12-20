# ManGROOVES selective improvement review

20 December 2026 · Local enhancement branch `enhancement/preservation-20261220`

**Ready for staging review. Production remains unchanged.** This is a working-tree verification with controlled accounts and fixture data. It does not certify production, physical Android, remote delivery or every historical value.

## What changed

- **570197a** — Multipart file boundary, PNG integrity calculation, upload feedback, per-photo preflight traffic and limited retry. SHA-256 over prepared bytes supplements the existing normalized duplicate checks.
- **25d396d** — Existing app mark on login, responsive map sizing, compact text-only checklist answers and shared viewer for scientific references and submitted evidence. The seven PHP modules, green selection, workflow and scoring rules remain.
- **6983b3a** — Initial notification read, optional private update clients, isolated SQL scripts and tests, Android prepared-file hashes and regression assertions. Switches are off by default.
- **3bc61cd** — Starting Git checkpoint. Previous user edits and deletions were present. Pre-change local recovery files are in `backups/selective-20261220`. The source archive was compared with 626 present files and the Git bundle verified. Secrets, production data and uploaded objects are separate.

## Review material

- [Exact files](files.txt), [screen decisions](SCREENS.md), [access by role](access.csv), [before and after screenshots](screenshot-pairs.zip) and [PNG checksums](screens.csv)
- [Database findings, access boundaries, Free quotas and historical reconciliation](DATA.md)
- [Upload rules, failure handling and measured performance](PHOTOS-AND-PERFORMANCE.md)
- [Realtime design, limits and isolated test plan](REALTIME.md)
- [Hosting, mobile release options, disk use and rollback](OPERATIONS.md)

## Verification

| Scope | Result |
|---|---|
| Node web and backend | Baseline 213 passed. Final 218 passed, zero failed or skipped. Includes private recipient SQL, policy and rollback in PGlite with mock service functions. |
| Isolated API | 105 baseline and 105 final checks passed. Covers role denial, profile updates, private evidence, stale review, concurrent checklist and site edits, retries, failed writes, scores, recognition and audit. Expected injected errors were logged during failure-path tests. |
| Vercel local build and tests | 30 baseline and 31 final checks passed. Includes unchanged and changed responses, no duplicate renderer read and edit guard. |
| Edge | Deno check passed. One local HTTP runtime smoke test passed covering routing, CORS, authentication, PDF and raster uploads. Standalone web build passed. |
| PHP | XAMPP 8.2.12 lint passed on 31 PHP files in app/Cloud and app/Views. Local Chrome route harness used PHP and XAMPP Apache with test responses. |
| Chrome authorization | 148 main checks and 20 variants. Main matrix had 93 rendered, 29 login redirects, six dashboard redirects, 19 denials and one limited Guardian review view. Variants had 16 rendered and four login redirects. |
| Chrome layout | 37 PNG pairs, 32 identical. Ten widths, 64 zoom cases and 28 map layout checks. Fixture viewer on 1366 and 390 passed enlargement, zoom, fit, actual size, previous/next and Escape. |
| Flutter | Analyzer clean. Final full suite 169 passed, one optional local discovery test skipped, no failures. Nine focused tests also passed, overlapping the full suite. |

Logs are local in `backups/selective-20261220`. Use node-final, api-final, web-final, check-edge-final, test-edge-final, build-web-final, all-routes, access-final, screens-final, diag-final, zoom-final for the first zoom level, zoom-fix for the remaining seven, viewer, map-final, flutter-targets and flutter-clean. Earlier runs include a missing Review selector corrected before rerunning, an old resolution-message assertion, a run spanning a mobile source edit, and the zoom cookie setup issue. The final runs supersede those attempts.

## Before release

1. Rehearse the private channel changes and inverse script against an isolated restore. No new SQL was run on production. Obtain separate approval for any reconciliation.
2. Verify a staged web and Android device pair, including staff review, rapid edits, offline resume, token expiration, slower connections, high-resolution camera files and a real failed upload sample. Check role restrictions and consumption under load.
3. Verify the exact web build and signed mobile release in the approved hosting environment. Keep the current release available. No hosted changes are authorized by this report.
