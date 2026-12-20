# Screen and component review

The [access matrix](access.csv) lists actual results by URL for guests, Coastal Guardians, Scientific Experts and System Administrators. It includes aliases, review, trend, count and growth tabs. A rendered route establishes that its expected content loaded. It does not prove every dialog or mutation. [Paired captures](screenshot-pairs.zip) and [file comparisons](screens.csv) cover the named Chrome fixtures. Uncaptured controls retain their previous code unless listed below. PRESERVE is a decision to leave a component alone, not an accessibility certification.

| Role and surface | Decision | Reason and evidence |
|---|---|---|
| All, shared frame, menus, themes, footer and navigation | PRESERVE | Existing identity, responsive layout and permissions retained. Header and footer structure retained. |
| Signed-in header and notifications | OPTIMIZE | PHP reads only the unread summary. Skip redundant startup fetch when it succeeded. Keep refresh on visibility, reconnection, local reads and periodic fallback. |
| Public home, privacy, exploration and certificate verification | PRESERVE | Route checks include guest and signed-in paths. Map sizing fix is shared. |
| Guest sign-in | REFINE | Use the existing app mark above sign-in. No change to eye toggle, fields, validation, redirects or OTP. |
| Guest signup, email verification and recovery | PRESERVE | Kept current public branding, expert ID workflow and residential controls. Login and registration are distinct forms. No external mail sent. |
| All, settings and account security | PRESERVE | Kept account rules, responsive fields and themes. Guardian settings captured at both widths. |
| Admin, users, role changes, staff modal and expert decisions | PRESERVE | Retained workflows, privacy and permissions. Eligible idle lists can request a fresh read when enabled. No forced replacement of typed values. |
| All, dashboard and totals | OPTIMIZE | Optional update of the five counters from the authorized dashboard response. No full-dashboard reload. Other dashboard components retain their refresh paths. |
| Guardian and Expert, report details and attachments | FIX | More explicit limits, bounded transport retry and individual preflight. Keep the two required slots, Add Photo, previews, local draft and count rules. No changes to field order. |
| Guardian and Expert, Location | FIX | Invalidate Leaflet size when its container changes. Preserve search, selected barangay, controls, GPS, pin, and coverage. |
| Guardian and Expert, Traits and Conditions | REFINE | Smaller text-only options, flexible photo columns and spacing. Keep green selection, full reference image, bilingual labels and exact selection rules. Avoid repeated whole-list scans when associating labels. |
| Guardian and Expert, Review | FIX | Inspect photos without editing answers. Keep score, edits, acknowledgement and final confirmation. Transfer checking runs on prepared files. |
| All, reports, report details and maps | FIX | Use existing authorized blobs for overview, close-up and additional evidence. Reuse the map resize fix. Filters and navigation remain intact. |
| Expert and Admin, queue, verified attention, feedback, correction, follow-up and validation history | PRESERVE | Use the same decision forms, review conflicts, scoring rules, unknown handling and staff history. Evidence viewer is shared. No refresh while the review form is open. |
| Admin, checklist questions, choices, scoring and photos | PRESERVE | Data and order unchanged. Only the report questionnaire uses the compact choices. |
| Expert and Admin, species and site tabs | PRESERVE | Retain catalog, location and role restrictions. Routes checked with both roles. |
| All, clusters, monitoring history, trend, growth and count tabs | PRESERVE | Existing charts and timestamps remain authoritative. Targeted refresh for eligible pages can be enabled separately. |
| All, analytics, filters, decision support, charts and export | PRESERVE | No calculation or permanent chart style changes. Transient resize overflow disappeared after settling. |
| Guardian and Expert, achievements and certificates | PRESERVE | Keep award rules, download and verification paths. Optional badge invalidation uses the existing API. |
| Admin, badges, certificate settings and signatures | PRESERVE | Initial pages checked. Keep current form, signature and issuance behavior. |
| Admin, audit search, filters and activity log | PRESERVE | No edits to immutable history. Optional invalidation only requests authorized data. |

## Android

- **FIX** — Photo preparation and multipart transport in the API client. Submit Report keeps its existing design and screens. No additional dashboard or navigation item.
- **OPTIMIZE** — Under the opt-in flag the signed-in shell manages one subscription. Reports, report details, timeline, notifications, badges, analytics, validation history and audit can re-read the relevant page. Preserve applied filters. Android layouts and labels were not redesigned.
- **PRESERVE** — Account security, auth gate, email account, sign-in, registration, profile, dashboard source, certificate actions, checklist, administration, management, site exploration, site editing, follow-up, location picker, cluster health map, report map, report history container, server configuration and verification controls. Existing launcher assets and signing stay unchanged. No visual comparison on Android hardware.

## Browser evidence

The two directories in the ZIP use the same names. Chrome used local PHP, fixture identities and records, with the normal Bootstrap stylesheet. No production identity, token, or real submitted photograph is required. 37 pairs include desktop 1366 and selected 390-pixel dark views. The 32 byte-matched PNGs are listed in the CSV. Five differ at sign-in and the two submitting roles' Details screen, consistent with the app mark and new size guidance. These are viewport captures, not full pages.

Rapid width changes exercised 1920, 1440, 1366, 1280, 1024, 768, 430, 390, 360 and 320 CSS pixels. Chart canvases briefly exceeded their containers in both versions. The targeted check with a 500 ms settling period had no remaining horizontal overflow. Real Chrome zoom was checked separately on login, both submitting roles, expert review, species, analytics, badge management and audit at approximately 67, 80, 90, 100, 110, 125, 150 and 200 percent. All 64 combinations loaded without measured page overflow. The first harness kept the admin cookie when changing zoom. It was cleared between settings for the remaining runs. Network tile availability, operating system magnification and native touch gestures require separate device checks.
