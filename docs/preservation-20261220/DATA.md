# Database, security and resource review

## Live evidence from read-only checks

| Check | Result | Meaning |
|---|---|---|
| PostgreSQL size | 35,190,451 bytes | Database total at the time of inspection |
| Private mangrooves schema | 24 tables, 24 primary keys, 33 validated foreign keys, 42 indexes | The earlier 47-index inventory used a wider scope. Do not infer five missing indexes from those counts. |
| Reports | 12 total, 5 verified, 7 pending | Four Unknown results with null scores, no invalid scores in the aggregate check. Preserve the original evidence. |
| Required evidence | 0 missing required paths, 0 missing overview or close-up object metadata matches | Metadata existence does not verify file contents. Extra, orphan and historical files still need a full byte-level inventory. |
| Storage | 64 public objects, 25,054,672 bytes. 50 private objects, 28,641,758 bytes | Combined 53,696,430 bytes. The two configured buckets each limit objects to 5,242,880 bytes. |
| Identity | 0 profiles missing Auth, 3 Auth accounts without profiles | Investigate completion and legitimate pending accounts privately. Seven recent sign-ins are not a billable MAU estimate. |
| Awards and audit | 0 duplicate awards in the check, 86 audit entries | Counts alone cannot prove all past actions were captured. |
| Historical data | 41 unresolved references, 3 inconsistent site totals | The previous audit traced references to four missing report IDs. No inferred replacements or live corrections. |

The database is relational with JSONB for flexible fields and snapshots. Inspect the **mangrooves** schema in Table Editor. The public compatibility view app_documents and the collection revision mechanism still support existing clients. Do not replace them or infer full 3NF from table counts. No new table, index, policy, publication or production migration was applied. No measured query problem justified an index. A new index should follow an anonymized query plan, frequency and write-cost measurement in staging.

The earlier local audit in `backups/db-audit-20261215` includes Dictionary.csv, Constraints.csv, Relationships.csv, Field-map.csv, Editing.md and Physical-ERD.svg. Its field families and routes remain the starting point. This pass checked the affected flows, not every historical field on both devices. Additional transfer_hashes and candidate_hash are request/response integrity controls and need no persistent column. Do not copy auth tokens, email codes, private image bodies or transient status UI to new tables.

## Safe administration

Inspect only through privileged project access. Direct Table Editor writes can bypass business validation and revision checks. Use the account, application, site, species, checklist and recognition admin workflows. Use expert review for decisions and feedback, keeping original answers, timestamps and logs. Treat scores, evidence, IDs, pointers, claims, eligibility, audit rows and historical snapshots as protected. Do not manually change counters to make charts match. The three health indicators and thresholds remain unchanged. Preserve previous Unknown values and require correction where applicable.

The private application tables had RLS off in the inspected catalog. Neither anon nor authenticated had schema use, table access or permission to execute the internal read/commit RPCs in the checks. This design depends on private grants and server authorization. Do not expose the schema or widen grants for dashboard access. Recheck inherited roles, exposed schemas and grants before launches. The proposed Broadcast policy concerns realtime.messages only. It does not grant access to application rows. Existing authenticated image retrieval, CSRF, role filters and private paths remain in place.

## Reconciliation pending separate approval

1. Capture fresh PostgreSQL and Auth backups plus both buckets' actual files with path, byte count and digest. Restore in isolation. Verify object downloads, counts, normalized content and identity mappings. A code ZIP is insufficient.
2. For the three Auth-only records compare confirmation, pending registration and failed completion history. Let verified owners finish normal onboarding where possible. Do not invent roles or delete identities.
3. Compare the 41 references with original archives, verification logs and source IDs. Recover exact records only with matching ownership and evidence. If unavailable, keep unresolved history recorded and document uncertainty.
4. For the three sites compare visible verified records, latest accepted decision, follow-up rules and legacy history. Distinguish missing history from incorrect derived counters. Test a conditional, version-checked repair only for confirmed mismatches, with a before image and an inverse procedure.
5. Review the earlier possible Flutter remarks-display gap using a nonempty controlled report. Verify private files by downloading authorized samples and comparing checksums. Quarantine discrepancies for investigation. No objects were deleted.
6. Require reviewed results and authorization before a live repair. Pause affected writes, apply one transaction, compare deltas, verify analytics and timelines, and revert from before images if any mismatch occurs.

## Free plan

Current stored data alone is about 7% of the 500 MB database allowance and 5.4% of 1 GB Storage using decimal units. [Supabase billing quotas](https://supabase.com/docs/guides/platform/billing-on-supabase) also list 5 GB egress, 50,000 MAU, 500,000 Edge invocations, two million Realtime messages and 200 peak Realtime connections on Free. Verify the organization's actual usage and cached versus uncached egress before switching. Multiple projects can share quotas. No plan change was made.

At the 12 MiB report maximum, 75 more full-size sets would consume nearly all remaining decimal Storage before other uploads. This is a capacity illustration, not a forecast. Current photo storage is modest. Repeated private image retrieval, active tabs, notification checks and broadcast fan-out can dominate traffic. Track daily egress, object growth, active connections, messages per change, Edge errors and anonymous versus signed-in calls throughout a rehearsal. Keep a separate verified backup and check Free availability and backup coverage before the defense.
