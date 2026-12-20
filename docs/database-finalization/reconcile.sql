-- Read-only. Run privately as a database administrator. No views, grants or writes.
-- These are historical identifiers, not display numbers. Never join by display number.
with gaps as (
  select original_value, collection, document_id
  from mangrooves.legacy_missing_references where target_collection='reports'
), history as (
  select g.original_value as missing_id,
    count(*) as references_total,
    count(*) filter (where g.collection='notifications') as notices,
    count(*) filter (where g.collection='photo_claims') as claims,
    count(*) filter (where v.new_status='verified') as verification_events,
    max(v.new_health) filter (where v.new_status='verified') as reviewed_condition,
    max(p.cluster_id) as claimed_site, max(c.id) as latest_for_site
  from gaps g
  left join mangrooves.verification_logs v on g.collection='verification_logs' and g.document_id=v.document_id
  left join mangrooves.photo_claims p on g.collection='photo_claims' and g.document_id=p.document_id
  left join mangrooves.clusters c on g.collection='clusters' and g.document_id=c.document_id
  group by g.original_value
)
select h.*, exists(select from mangrooves.reports r where to_jsonb(r.id)=h.missing_id) as parent_now_present,
  exists(select from mangrooves.audit_logs a where a.entity_type='report' and a.action='report.submitted'
    and a.entity_id=h.missing_id::text) as submission_logged
from history h order by missing_id;

-- Keep visit counts, historical review evidence and tree counts distinct.
with visits as (
  select cluster_id, count(*) as verified_visits
  from mangrooves.reports where status='verified' group by cluster_id
), historical as (
  select p.cluster_id, count(distinct p.original_value) as missing_reviewed
  from (
    select g.original_value, c.cluster_id
    from mangrooves.legacy_missing_references g
    join mangrooves.photo_claims c using(document_id)
    where g.collection='photo_claims' and g.field='report_id' and c.cluster_id is not null
  ) p
  join mangrooves.legacy_missing_references l on l.collection='verification_logs'
    and l.field='report_id' and l.original_value=p.original_value
  join mangrooves.verification_logs v on v.document_id=l.document_id and v.new_status='verified'
  where not exists(select from mangrooves.reports r where to_jsonb(r.id)=p.original_value)
  group by p.cluster_id
)
select c.id as site_id, c.verified_count as saved_count, coalesce(v.verified_visits,0) as verified_report_rows,
       coalesce(h.missing_reviewed,0) as missing_reports_with_review,
       c.verified_count-coalesce(v.verified_visits,0)-coalesce(h.missing_reviewed,0) as unexplained_difference
from mangrooves.clusters c
left join visits v on v.cluster_id=c.id
left join historical h on h.cluster_id=c.id
where c.verified_count is distinct from coalesce(v.verified_visits,0) or h.missing_reviewed>0
order by c.id;

-- Confirm identity in Auth privately. No email, tokens or contact details in output.
select a.created_at::date as signup_utc_date, a.email_confirmed_at is not null as confirmed,
       a.last_sign_in_at::date as last_sign_in, a.deleted_at is not null as deleted,
       exists(select from mangrooves.actors x where x.auth_user_id=a.id) as actor_exists,
       exists(select from mangrooves.users u where lower(u.email)=lower(a.email)) as email_match,
       exists(select from mangrooves.expert_applications e where e.uid=a.id::text or lower(e.email)=lower(a.email)) as applicant
from auth.users a where not exists(select from mangrooves.users u where u.uid=a.id::text)
order by a.created_at;
