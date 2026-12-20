-- Rehearsal only. Excluded from automatic migrations. Ends in rollback.
-- Do not run on production. Validate import and legacy clients before approval.
begin;
alter table mangrooves.reports
  add constraint mg_report_identity check (user_id is not null and submitted_at is not null
    and status is not null and status in ('pending','verified','rejected')),
  add constraint mg_report_coordinates check (latitude is not null and longitude is not null
    and latitude between -90 and 90 and longitude between -180 and 180),
  add constraint mg_report_score check (health_score is null or health_score between 0 and 6),
  add constraint mg_report_count check (count_unknown is not null
    and count_unknown = (observed_alive_count is null));
create unique index mg_report_submission_once on mangrooves.reports(user_id,submission_token)
  where nullif(btrim(submission_token),'') is not null;
rollback;
