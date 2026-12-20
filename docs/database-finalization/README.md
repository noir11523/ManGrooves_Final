# Database finalization · 21 December 2026

This supplements [the release checkpoint](../preservation-20261220/FINAL-VERIFICATION.md) at `18e0f9c`. Production inspection was read-only. The two API changes were tested in isolation. No production SQL, data repair, release, policy change or file deletion was performed.

## Decisions for the data owner

Run [reconcile.sql](reconcile.sql) privately with authorized database access to identify the records. Use internal report IDs. Keep personal details and recovery material out of Git.

| Finding | Evidence | Recommended decision |
|---|---|---|
| 41 historical references point to four missing reports | 23 notifications, 12 claims, three reviews and three latest-site links. All four submissions appear in audit history. Eight image hashes match retained evidence. The November 21 restore also lacks all four parent rows and contains three reviews. | Preserve the exception ledger and files. The evidence cannot establish original observations, coordinates, photo roles and notes. Do not manufacture reports or guess the fourth decision. |
| Three sites each have one saved verified visit and zero surviving verified reports | Each has one historical verified review linked through a claim. Setting counters to zero in isolation reduced public monitored sites from seven to four while verified reports stayed at five. Rollback restored the original state. | Retain all three counts. Distinguish seven historically verified sites from four with surviving verified visits. The counters measure visits, not living trees. |
| Three confirmed Auth identities have no profile | 24 of 27 identities match all 24 profiles. No corresponding actor, application or matching profile in checked history for the three. Interrupted registration is possible but unproven. | Confirm ownership and intended membership privately. Use verified registration completion for legitimate new accounts. Require the ordinary expert approval process. Restore an existing profile only with original identity evidence and approval. |
| Other historical exceptions | Four verified reports lack final species IDs, one has Unknown condition, three null historical scores have possible current sums of 6, 3 and 4. One award is below its snapshot threshold in surviving data. | Scientific and award review only. Keep original values and awards intact. |

## Production evidence and recovery

- The private application schema has 24 tables with primary keys, 33 validated foreign keys, 10 unique constraints, four checks and 42 indexes. No unvalidated foreign keys found. No cascade into report deletion was identified. Private tables rely on denied schema access for client roles, with RLS off. The public document compatibility view and application RPCs have no direct client grants. Keep application writes behind the authorized API.
- Storage and Realtime RLS are enabled. Report storage is private and reference assets are public. Anonymous private listing returned no files, the document request returned 401 and private channel access was denied. Seven change triggers are enabled. Broadcast uses private topics without publishing raw application tables. These checks cannot establish signed-in delivery.
- Production contained five verified and seven pending reports. No missing required photo paths, missing coordinates, invalid site links, duplicate submission tokens, count conflicts, missing review logs for verified rows or follow-up mismatches surfaced in the checked records.
- All 28 current report files matched owners and checksums. All 39 other referenced paths resolved. Of 114 files, 47 have no current direct path link (12 report, two other private, 33 reference). Eight have historical claim matches. Preserve all. Repeated bytes alone do not justify deletion.
- The encrypted application checkpoint from 20 December at 18:50 UTC matched 26 restored tables and 503 logical records. All 114 encrypted file copies passed size and checksum checks and the live object inventory matched the manifest. Local Auth IDs were placeholders. The CLI listed no managed recovery point and PITR was off. Rehearse a current hosted Auth restore, policy verification and private object re-upload separately before production repair. [Supabase database backups exclude file contents](https://supabase.com/docs/guides/platform/backups).

## Isolated results

The existing 445 mapping entries document field destinations. The restored API comparison covered 328 field values and 86 saved answer/label pairs across 12 reports with zero discrepancies. All 23 active account scopes passed the retrieval and analytics checks. This is partial coverage of persisted values. Live web-to-Flutter form entry, editing and reopening for every field remain unverified.

The Edge type check and 107 isolated integration checks passed with PostgreSQL and Auth/Storage doubles. Retry now verifies the parent report, owner and digest before acknowledging a prior submission. The timeline reads only verified visits at the selected site and skips unrelated catalogs. All 299 before/after responses matched across 23 users and 13 sites, including 86 denials.

| Timeline test | Database reads | Median local API time | Database response bytes |
|---|---:|---:|---:|
| Guardian | 10 → 5 | 168.76 → 44.07 ms | 28,766 → 10,732 |
| Expert | 9 → 6 | 68.05 → 39.94 ms | 17,967 → 10,677 |
| Administrator | 9 → 6 | 67.79 → 32.80 ms | 18,163 → 10,873 |

One restored site, two warmups and ten timed calls per role. Production statement samples averaged 1.458 ms for reads and 9.404 ms for commits. The measured opportunity was repeated reads. A spatial lookup already used GiST. No index was added for performance. Production latency after release is unknown.

## Approval and rollback

1. [Proposed checks](proposed-guards.sql) run only in an isolated transaction ending in rollback. They cover reporter, timestamp, status, coordinate bounds, score range, count consistency and uniqueness of nonblank submission tokens per reporter. Eight invalid writes were rejected and a valid unknown score passed. After rollback all 26 tables matched. Test legacy imports and client retries before proposing a production migration.
2. Before any write, obtain approval for exact IDs and field differences, verify a fresh full recovery point, pause conflicting writes and capture affected rows, exception keys and counts. Rehearse both directions on a clone. For a proven parent, restore the original ID and values, relink only verified children and reconcile the ledger atomically. Do not replay awards, site increments or notifications. Compare counts, checksums, access scopes and historical values before committing.
3. Roll back immediately on mismatch. After commit use the saved before-images in a reviewed inverse transaction, checking that no subsequent changes would be overwritten. Reinstate exact previous links and ledger entries. Never remove legitimate evidence. For a future guard release revert only the four named mg_report checks and mg_report_submission_once index introduced by that release. For API rollback redeploy the last verified Edge artifact from the release checkpoint. No production rollback is currently needed.
4. In three designated production sessions observe an authorized report and review event. Confirm owner-only notifications, restricted review and audit access, selected record, filters, unsent edits, drafts and reconnection without manual refresh. Prior staging delivery and simulated browser state preservation passed. No signed-in production or physical Android verification was completed.

## Free plan

The database used 35,460,787 bytes (7.1% of 500 MB). Storage used 53,696,430 bytes (5.4% of 1 GB). Compare the current organization Usage period against [official quotas](https://supabase.com/docs/guides/platform/billing-on-supabase) and [pricing](https://supabase.com/pricing) for 5 GB uncached and 5 GB cached egress, 500,000 Edge calls, two million Realtime messages, 200 peak connections and 50,000 monthly active users. Those metered totals remain unavailable. Check inactivity pausing and independent recovery before the defense.
