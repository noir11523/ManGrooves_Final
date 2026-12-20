-- Opt-in staging script. Verify grants, backups and the inverse script first.
begin;
create policy mg_receive_own_updates on realtime.messages
for select to authenticated
using (extension = 'broadcast' and realtime.topic() = 'mg:' || (select auth.uid())::text);

create function mangrooves.signal_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  owner_id bigint;
  recipient uuid;
  scope text := tg_table_name;
begin
  if scope in ('reports','notifications','user_badges','expert_applications') then
    owner_id := new.user_id;
  elsif scope = 'users' then
    owner_id := new.id;
  elsif scope = 'clusters' then
    owner_id := new.created_by;
  end if;

  -- Only an invalidation, never a row, ID, coordinate or decision.
  for recipient in
    select a.auth_user_id from mangrooves.users u
    join mangrooves.actors a on a.id=u.id and a.auth_user_id::text=u.uid
    where u.status='active' and (
      u.id=owner_id or
      (u.role='system_admin' and scope in ('users','audit_logs','expert_applications')) or
      (u.role in ('expert','system_admin') and scope in ('reports','clusters'))
    )
  loop
    perform realtime.send(jsonb_build_object('scope',scope),'invalidate','mg:'||recipient::text,true);
  end loop;
  return new;
exception when others then
  -- An unavailable notification service must not roll back scientific evidence.
  raise warning 'ManGROOVES invalidation unavailable (%)', sqlstate;
  return new;
end;
$$;
revoke all on function mangrooves.signal_change() from public, anon, authenticated;
create trigger mg_changed after insert or update on mangrooves.reports
for each row execute function mangrooves.signal_change();
create trigger mg_changed after insert or update on mangrooves.clusters
for each row execute function mangrooves.signal_change();
create trigger mg_changed after insert or update on mangrooves.notifications
for each row execute function mangrooves.signal_change();
create trigger mg_changed after insert or update on mangrooves.users
for each row execute function mangrooves.signal_change();
create trigger mg_changed after insert or update on mangrooves.user_badges
for each row execute function mangrooves.signal_change();
create trigger mg_changed after insert or update on mangrooves.expert_applications
for each row execute function mangrooves.signal_change();
create trigger mg_changed after insert on mangrooves.audit_logs
for each row execute function mangrooves.signal_change();
commit;
