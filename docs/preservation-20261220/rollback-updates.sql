-- Run only against an installation of private-updates.sql.
begin;
drop trigger if exists mg_changed on mangrooves.reports;
drop trigger if exists mg_changed on mangrooves.clusters;
drop trigger if exists mg_changed on mangrooves.notifications;
drop trigger if exists mg_changed on mangrooves.users;
drop trigger if exists mg_changed on mangrooves.user_badges;
drop trigger if exists mg_changed on mangrooves.expert_applications;
drop trigger if exists mg_changed on mangrooves.audit_logs;
drop function if exists mangrooves.signal_change();
drop policy if exists mg_receive_own_updates on realtime.messages;
commit;
