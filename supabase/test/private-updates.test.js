import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';

const sql = name => readFile(new URL('../../docs/preservation-20261220/'+name+'.sql',import.meta.url),'utf8');
test('private invalidations select only owners and authorized staff and can be rolled back',async t=>{
  const db=new PGlite();
  t.after(()=>db.close());
  await db.exec(`
    create role authenticated; create role anon;
    create schema auth; create schema realtime; create schema mangrooves;
    create function auth.uid() returns uuid language sql as $$ select md5('1')::uuid $$;
    create function realtime.topic() returns text language sql as $$ select current_setting('test.topic') $$;
    create table realtime.messages(extension text);
    insert into realtime.messages values ('broadcast'),('presence');
    alter table realtime.messages enable row level security;
    grant usage on schema realtime,auth to authenticated;
    grant select on realtime.messages to authenticated;
    create table public.sink(payload jsonb,event text,topic text,private boolean);
    create function realtime.send(jsonb,text,text,boolean) returns void language sql as $$
      insert into public.sink values ($1,$2,$3,$4) $$;
    create table mangrooves.actors(id bigint,auth_user_id uuid);
    create table mangrooves.users(id bigint,uid text,status text,role text);
    insert into mangrooves.actors select i,md5(i::text)::uuid from generate_series(1,5) i;
    insert into mangrooves.users select id,auth_user_id::text,case when id=5 then 'inactive' else 'active' end,
      case id when 1 then 'guardian' when 2 then 'guardian' when 3 then 'expert' else 'system_admin' end from mangrooves.actors;
    create table mangrooves.clusters(created_by bigint);
    create table mangrooves.reports(user_id bigint);
    create table mangrooves.audit_logs(actor_id bigint);
    create table mangrooves.user_badges(user_id bigint);
    create table mangrooves.notifications(user_id bigint);
    create table mangrooves.expert_applications(user_id bigint);
  `);
  await db.exec(await sql('private-updates'));
  const rows=async q=>(await db.query(q)).rows;
  await db.exec("set role authenticated; select set_config('test.topic','mg:'||auth.uid()::text,false)");
  assert.deepEqual(await rows('select * from realtime.messages'),[{extension:'broadcast'}]);
  await db.exec("set test.topic='mg:other'");
  assert.deepEqual(await rows('select * from realtime.messages'),[]);
  await db.exec('reset role');
  for(const [name,ids] of Object.entries({reports:[1,3,4],notifications:[1],audit_logs:[4],clusters:[1,3,4],user_badges:[1],expert_applications:[1,4]})){
    await db.exec('truncate public.sink; insert into mangrooves.'+name+' values(1)');
    const sent=await rows("select a.id::int,payload,event,private from public.sink s left join mangrooves.actors a on s.topic='mg:'||a.auth_user_id::text order by 1");
    assert.deepEqual(sent,ids.map(id=>({id,payload:{scope:name},event:'invalidate',private:true})));
  }
  await db.exec('begin; insert into mangrooves.reports values(1); rollback;');
  assert.equal((await rows('select * from mangrooves.reports')).length,1);
  await db.exec(await sql('rollback-updates'));
  await db.exec('truncate public.sink; insert into mangrooves.notifications values(2)');
  assert.deepEqual(await rows('select * from public.sink'),[]);
});
