# System-wide compact layout follow-up

The staged website continues from the deployed seven-module PHP release. Shared styling reduces spacing on operational pages. The palette, navigation, font sizes, permissions and scientific rules carry forward.

| Module | Pages and controls reviewed | Changes |
|---|---|---|
| Access and roles | Sign-in, registration, recovery, profile, user management, staff and expert applications, notifications | Tighter profile and application cards, filter spacing and table rows. Existing forms and authentication remain available. |
| Geo-tagged reporting | Wizard, reports list, map, public Explore, report details | Less space around headers and results. Overview, close-up and additional evidence use a two-column gallery with clear enlargement instructions. Map canvas stays full size. |
| Scientific validation | Pending and attention queues, review, observations, validation history, checklist | Shorter evidence and observation sections bring the score and review closer. Existing decision forms and historical answers are retained. |
| Timeline and clusters | Monitoring sites, growth, site history, trend and counts tabs, species and sites admin tabs | Smaller card gaps and padding. Timeline charts stay within their containers during resize. |
| Analytics and dashboard | Guardian and staff analytics, filters, chart data, export entry point, dashboard | Tighter filter panel. Wide dashboards fit the five counters on one row. Charts retain their heights and data. |
| Recognition | My Badges, badge management, certificate settings, verification | Tighter badge grid and management tables. Certificate workflows remain available. |
| Audit | Audit list and filters | Less vertical space in filters and table rows. |

## Verification

- 148 route and role cases plus 20 tab and state variants passed with fixture accounts, including expected login redirects and permission denials.
- Chrome captured 37 views. The evidence grid and viewer passed at 320, 390, 768, 1024 and 1366 CSS pixels. All five counters shared one desktop row at 1366 pixels. Eight representative screens passed at 125% and 200% Chrome zoom.
- 59 web page and form tests, 31 Vercel tests and 105 isolated API integration checks passed. PHP lint and the Deno Edge type check passed.
- The report detail fixture returned an identical result with **7 storage-layer reads instead of 13**, about 46% fewer. The implementation shares reference reads within each authorized request and runs independent reads concurrently. This counts operations, so production response time was not measured. No index or database schema change is needed for this improvement.

## Release and Realtime

The Vercel candidate is `dpl_8tpGXTu85edAr1zuzgiWPn6kEm1Z`. The optimized Edge Function passed a public configuration check on the Supabase backup test clone. Production still serves the preceding release.

The test clone ran the proposed private Broadcast policy and seven triggers. Guardian, Expert and Administrator clients each joined their own private topic. A Guardian could not subscribe to the Expert topic. The temporary notification reached its Guardian and the audit event reached the Administrator. The bundled web client received the notification event and emitted its refresh signal. The fixture harness used a real Supabase session with a simulated PHP token response. The last observed SQL command-to-socket time was 4.27 seconds, including management CLI startup and networking. Temporary user and application records were removed.

Production currently has Realtime message RLS enabled with zero matching receive policies and zero of these triggers. Production activation requires the requested approval for the private receive policy and seven triggers. The paired SQL scripts in this folder apply and reverse those objects without touching report records. The web deployment can then enable the existing flag. An Android app release and physical-device verification are separate.
