# Private change notifications

**Status — implemented behind opt-in switches. No live SQL, publication, policy, key or deployment change.**

The read-only inspection found zero published Realtime tables and zero policies on realtime.messages. Existing polling and API authorization remain the default. The candidate uses [private Broadcast](https://supabase.com/docs/guides/realtime/broadcast) with [channel authorization](https://supabase.com/docs/guides/realtime/authorization), without exposing the private application tables.

1. The proposed trigger sends only an invalidation scope on a per-identity topic. It joins active profiles to actors and requires the matching Auth UID. Report and site changes go to the owner/creator and active staff. Notifications and awards go to their owner. Applications and profiles notify the owner and administrators. Audit inserts go to administrators. An unavailable signal path leaves the business write intact.
2. The read policy permits authenticated users to receive broadcasts on their own UID topic. No client send grant is added. Review other permissive policies before installation because PostgreSQL can combine them. Do not grant direct application-table access.
3. The signed-in PHP page uses a public publishable key and temporary session token. No service key, refresh credential, photo, address or decision is sent in an invalidation. The browser coalesces bursts, refreshes credentials, backs off after failure, and disconnects on hide. The client rechecks authorized data after subscription or reconnect. List revalidation compares the current query result and reuses that response for rendering. Scroll and expanded details are restored. Drafts, review forms, open dialogs and edited forms block replacement.
4. Flutter uses the [Realtime protocol](https://supabase.com/docs/guides/realtime/protocol), one signed-in shell connection, private join, token renewal by reconnect, heartbeat, timeout, bounded retry and coalesced reads. Only visible subscribed screens refresh. Both implementations continue to rely on regular API permission checks.

## Limits to verify

The isolated database exercised real SQL with test-only Auth and Realtime stubs. The actual managed channel server, token rotation, real network reconnections, fan-out cost and target 1–3 second delay have not been verified. Existing browser and mobile clients continue their usual behavior with the switches off. A pre-existing open editor can intentionally stay stale until it reloads. Use existing conflict checks and reload before resubmitting. There is no automatic merge.

Coverage is selective. The PHP dashboard updates five counters, not every panel. No broad refresh of map pins, public exploration, draft forms, all staff editors or every shared site for unrelated Guardians. Older APKs retain polling. Triggers cover inserts and updates for the listed sources and audit inserts. Deletes, historical imports and admin changes outside those paths require a later read. No guarantee of immediate synchronization for all workflows.

## Staging and rollback

- Obtain a current verified restore of database, Auth and both buckets. Verify the target is isolated and disable outgoing production email. Review the policy, function ownership, recipient roles, topic prefix and all existing grants. Confirm the environment supports private Broadcast and realtime.send. Check the project-level public-channel setting separately before changing it.
- Apply [private-updates.sql](private-updates.sql) **once to the isolated target only** after review. It is outside the automatic migration directory. The script is transactional. Do not enable both client switches against an unprepared project.
- On the test website set MG_LIVE_UPDATES=1 with its own Supabase public URL and sb_publishable_ key. Use --dart-define=MG_LIVE_UPDATES=true in an internal Android build pointing to that same test project. The published APK was left alone.
- Test two distinct Guardians, one Expert and one Administrator. Check positive and negative subscriptions, draft preservation, account disablement, role change, account switching, simultaneous review, reconnect, 401, private images, timeline, filtered analytics, notifications, badges and audit. Measure commit-to-screen p50/p95 and messages per workflow. Record any missed changes. Verify no token appears in logs.
- Turn the switches off, restore the previous mobile distribution if needed and run [rollback-updates.sql](rollback-updates.sql) only where the companion script was installed. Verify original policy and trigger counts and compare records. No rollback is needed on the live system. Obtain explicit production approval and a verified backup before rollout.
