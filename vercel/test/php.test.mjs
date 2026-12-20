import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {createServer,get as httpGet} from 'node:http';
import {gunzipSync} from 'node:zlib';
import {spawn} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {readFile,readdir} from 'node:fs/promises';
import {JSDOM} from '../../supabase/node_modules/jsdom/lib/api.js';
import {philippineBarangays,publicBarangay} from '../../supabase/functions/api/core/barangays.js';

const root=fileURLToPath(new URL('../',import.meta.url));
let php,mock,origin,logs='',disabled=false,expired=false,largeDirectory=false;
const calls=[];
const users={guardian:{id:1,uid:'g',role:'guardian',first_name:'Clement',last_name:'Guardian',full_name:'Clement Guardian',email:'guardian@example.test',status:'active'},expert:{id:2,uid:'e',role:'expert',first_name:'Test',full_name:'Test Expert',email:'expert@example.test',status:'active'},admin:{id:3,uid:'a',role:'system_admin',first_name:'Test',full_name:'Test Admin',email:'admin@example.test',status:'active'}};
const listen=server=>new Promise(resolve=>server.listen(0,'127.0.0.1',()=>resolve(server.address().port)));
before(async()=>{
  mock=createServer(async(req,res)=>{
    let raw='';for await(const chunk of req)raw+=chunk;const input=raw?JSON.parse(raw):{};
    res.setHeader('Content-Type','application/json');const send=(data,status=200)=>{res.statusCode=status;res.end(JSON.stringify(data));};
    if(req.url.startsWith('/auth/v1/token')){
      if(input.password==='incorrect')return send({error_code:'invalid_credentials'},400);
      const role=input.email?.split('@')[0]??input.refresh_token?.replace('refresh-','')??'guardian';
      return send({access_token:`user-${role}`,refresh_token:`refresh-${role}`,expires_in:expired?1:3600});
    }
    const endpoint=new URL(req.url,'http://localhost').pathname.split('/').at(-1),role=req.headers.authorization?.replace('Bearer user-','');
    calls.push({endpoint,region:req.headers['x-region']});
    if(endpoint==='explore.php')return send({ok:true,clusters:[],summary:{verified_reports:12,clusters:3,species:5,guardians:7}});
    if(endpoint==='configuration.php')return send({ok:true,barangays:largeDirectory?philippineBarangays().map(publicBarangay):[{id:1,name:'Coastal site'}]});
    if(endpoint==='complete-registration.php')return send({ok:req.headers.authorization==='Bearer proof',pending_approval:true});
    if(endpoint==='register.php')return send({ok:true,message:'Check your email.'});
    if(role==='pending'||disabled)return send({ok:false,message:'Your account is waiting for admin approval.'},403);
    if(!users[role])return send({ok:false,message:'Sign in again.'},401);
    if(endpoint==='me.php')return send({ok:true,user:users[role]});
    if(endpoint==='profile.php'&&largeDirectory)return send({ok:true,user:users[role],barangays:philippineBarangays().map(publicBarangay)});
    if(endpoint==='notifications.php')return send({ok:true,unread:2,items:[]});
    if(endpoint==='dashboard.php')return send({ok:true,user:users[role],stats:{total_reports:1,verified_reports:1},latest_reports:[{id:10,report_code:'Report #10',status:'verified',cluster_name:'Coast',display_health:'Healthy',submitted_at:'2026-10-03'}],reminders:role==='guardian'?[{id:10,cluster_id:1,cluster_name:'Coast',follow_up_note:'Check the roots on your next visit.'}]:[],clusters:[]});
    if(endpoint==='logout.php'||endpoint==='account-security.php')return send({ok:true});
    return send({ok:true,items:[],page:1,pages:1,total:0});
  });
  const port=await listen(mock),reserve=createServer();const appPort=await listen(reserve);await new Promise(r=>reserve.close(r));origin=`http://127.0.0.1:${appPort}`;
  php=spawn(process.env.PHP_BINARY??'C:\\xampp\\php\\php.exe',['-S',`127.0.0.1:${appPort}`,'-t',`${root}/dist`,`${root}/serve.php`],{windowsHide:true,env:{...process.env,APP_LOCAL_TEST:'1',APP_KEY:randomBytes(32).toString('base64'),SUPABASE_URL:`http://127.0.0.1:${port}`,SUPABASE_PUBLISHABLE_KEY:'public-test'}});
  php.stderr.on('data',data=>logs+=data);php.stdout.on('data',data=>logs+=data);
  for(let attempt=0;attempt<50;attempt++){try{await fetch(origin+'/login.php');return;}catch{await new Promise(r=>setTimeout(r,100));}}
  throw new Error('PHP test server did not start. '+logs);
});
after(async()=>{php?.kill();await new Promise(r=>mock.close(r));assert.doesNotMatch(logs,/PHP (Fatal|Warning|Parse|Deprecated)/);});
async function browser(){
  let cookie='',csrf='';
  return {get cookie(){return cookie;},get csrf(){return csrf;},set cookie(v){cookie=v;},async request(path,body,extra={}){
    const res=await fetch(origin+path,{redirect:'manual',...extra,headers:{Cookie:cookie,Accept:'application/json',...(body?{'Content-Type':'application/json','X-CSRF-Token':csrf}:{}),...extra.headers},method:body?'POST':extra.method??'GET',body:body?JSON.stringify(body):undefined});
    const set=res.headers.get('set-cookie');if(set)cookie=set.split(';')[0];
    const text=await res.text();if(text.startsWith('{')){const data=JSON.parse(text);if(data.csrf)csrf=data.csrf;return {res,text,data};}
    const match=text.match(/name="csrf-token" content="([^"]+)"/);if(match)csrf=match[1];return {res,text};
  }};
}
async function login(role='guardian'){const b=await browser();await b.request('/login.php');const result=await b.request('/cloud-session.php',{action:'login',email:`${role}@example.test`,password:'Example123'});return {b,result};}
test('PHP home renders before any API call and loads real counts separately',async()=>{
  const b=await browser(),start=calls.length,{res,text}=await b.request('/index.php');assert.equal(res.status,200);assert.match(text,/Protect mangroves/);assert.match(text,/href="\/register.php"/);assert.doesNotMatch(text,/id="authModal"/);assert.match(text,/data-home-stats/);assert.equal(calls.length,start);assert.match(res.headers.get('cache-control'),/no-store/);
  const totals=await b.request('/cloud-api.php?route=explore.php&summary_only=1');assert.equal(totals.data.summary.verified_reports,12);assert.equal(calls.at(-1).region,'ap-northeast-2');
  const dom=new JSDOM(text),doc=dom.window.document;
  assert.equal(doc.querySelectorAll('h1').length,1);
  assert.match(doc.querySelector('.home-role-guardian').textContent,/guided field checklist/);
  assert.doesNotMatch(text,/No environmental experience required|No professional experience needed|No environmental degree required/);
  assert.equal(doc.querySelector('.home-hero-roles'),null);
  assert.equal(doc.querySelectorAll('.home-benefit-grid article').length,3);
  const articles=[...doc.querySelectorAll('.home-news-card')];assert.equal(articles.length,3);
  assert.deepEqual(articles.map(card=>new URL(card.querySelector('a').href).hostname),['www.sunstar.com.ph','www.facebook.com','www.facebook.com']);
  for(const card of articles){const link=card.querySelector('a'),image=card.querySelector('img');assert.equal(link.target,'_blank');assert.equal(link.rel,'noopener noreferrer');assert.ok(link.getAttribute('aria-label').startsWith('Read article:'));assert.ok(image.getAttribute('src').startsWith('/assets/img/'));assert.equal(image.getAttribute('loading'),'lazy');}
  assert.match(articles[1].textContent,/Illustrative photo/);
  assert.equal(doc.querySelector('#publicNavigation a[href="#for-experts"]'),null);
  assert.equal(doc.querySelector('a[download]').textContent.trim(),'Android app');
  assert.match(doc.querySelector('#for-experts').textContent,/work or professional ID photo/);
  const routes=new Set();
  for(const link of doc.querySelectorAll('a[href]')){
    const url=new URL(link.getAttribute('href'),origin+'/index.php');
    if(url.origin!==origin)continue;
    if(url.hash&&['/','/index.php'].includes(url.pathname))assert.ok(doc.getElementById(url.hash.slice(1)),url.hash);
    else if(!url.hash)routes.add(url.pathname);
  }
  for(const route of routes)assert.equal((await fetch(origin+route,{method:'HEAD'})).status,200,route);
  dom.window.close();
});
test('private JSON reads use one authoritative API call and still reject disabled accounts',async()=>{
  const {b}=await login();const start=calls.length;
  assert.equal((await b.request('/cloud-api.php?route=reports.php')).res.status,200);
  assert.deepEqual(calls.slice(start).map(c=>c.endpoint),['reports.php']);
  disabled=true;
  try { assert.equal((await b.request('/cloud-api.php?route=reports.php')).res.status,403); }
  finally { disabled=false; }
});

test('full address directory fits hosting limits and decodes unchanged for registration and profile',async()=>{
  const {b}=await login();largeDirectory=true;
  try {
    for(const route of ['configuration.php','profile.php']) {
      const {res,body}=await new Promise((resolve,reject)=>{
        httpGet(origin+'/cloud-api.php?route='+route,{headers:{Cookie:b.cookie,'Accept-Encoding':'gzip'}},res=>{
          const chunks=[];res.on('data',chunk=>chunks.push(chunk));res.on('error',reject);
          res.on('end',()=>resolve({res,body:Buffer.concat(chunks)}));
        }).on('error',reject);
      });
      assert.equal(res.statusCode,200);assert.equal(res.headers['content-encoding'],'gzip');
      assert.equal(Number(res.headers['content-length']),body.length);
      assert.match(res.headers.vary,/Accept-Encoding/);assert.match(res.headers['cache-control'],/no-store/);
      const text=gunzipSync(body).toString('utf8'),data=JSON.parse(text);
      assert.equal(data.barangays.length,42046);assert.deepEqual(data.barangays,philippineBarangays().map(publicBarangay));
      assert.ok(Buffer.byteLength(text)>4500000,'fixture must reproduce the production response limit');
      assert.ok(body.length*4/3<4500000,'compressed response including runtime base64 fits');
    }
  } finally {largeDirectory=false;}
});

test('address response respects clients that explicitly decline gzip',async()=>{
  const b=await browser();largeDirectory=true;
  try {
    for(const encoding of ['identity','gzip;q=0, *;q=1']) {
      const {res,data}=await b.request('/cloud-api.php?route=configuration.php',null,{headers:{'Accept-Encoding':encoding}});
      assert.equal(res.status,200);assert.equal(res.headers.get('content-encoding'),null);assert.equal(data.barangays.length,42046);
    }
  } finally {largeDirectory=false;}
});
test('the PHP dashboard renders explicit follow-up requests and image restoration reaches the API',async()=>{
  const {b}=await login();const dashboard=await b.request('/dashboard.php');
  assert.equal(dashboard.res.status,200);assert.match(dashboard.text,/Check the roots on your next visit/);
  assert.match(dashboard.text,/submit-report\.php\?parent=10&amp;cluster=1/);assert.doesNotMatch(dashboard.text,/Overdue|days until/i);
  const dashboardDom=new JSDOM(dashboard.text);
  const clusterCard=[...dashboardDom.window.document.querySelectorAll('[aria-label="Report summary"] a')].find(a=>a.textContent.includes('Monitored clusters'));
  assert.equal(clusterCard.getAttribute('href'),'/clusters.php');dashboardDom.window.close();
  const staff=(await login('admin')).b;
  const restored=await staff.request('/cloud-api.php?route=trait-images.php',{trait:'root_type',value:'Prop roots',remove:true});
  assert.equal(restored.res.status,200);assert.equal(calls.at(-1).endpoint,'trait-images.php');
});
test('map security policy allows the actual tile provider',async()=>{
  const b=await browser(),{res}=await b.request('/login.php');
  const source=await readFile(new URL('../../supabase/web/src/ui.js',import.meta.url),'utf8');
  const provider=new URL(source.match(/L\.tileLayer\('([^']+)'/)[1]).origin;
  const policy=new Map(res.headers.get('content-security-policy').split(';').map(part=>{const [name,...values]=part.trim().split(/\s+/);return [name,values];}));
  for(const directive of ['img-src','connect-src'])assert.ok(policy.get(directive).includes(provider),`${directive} must allow ${provider}`);
});
test('APK is downloadable and the profile menu has no install action',async()=>{
  const {b}=await login();const dashboard=await b.request('/dashboard.php');
  assert.doesNotMatch(dashboard.text,/data-install-app|>Install app</);
  assert.match(dashboard.text,/Android app/);
  const topbar=dashboard.text.match(/<header class="app-topbar">[\s\S]*?<\/header>/)?.[0];
  assert.match(topbar,/Profile settings/);assert.doesNotMatch(topbar,/Install app|Download Android APK/);
  assert.doesNotMatch(dashboard.text,/class="sidebar-user"/);assert.match(topbar,/Clement Guardian/);
  const response=await fetch(origin+'/downloads/ManGROOVES-Supabase.apk',{method:'HEAD'});
  assert.equal(response.status,200);assert.match(response.headers.get('content-type'),/android.package-archive/);
  assert.match(response.headers.get('content-disposition'),/attachment/);assert.ok(Number(response.headers.get('content-length'))>1000000);
  const expected=await readFile(root+'/dist/downloads/ManGROOVES-Supabase.apk.sha256','utf8');
  assert.equal(await (await fetch(origin+'/downloads/ManGROOVES-Supabase.apk.sha256')).text(),expected);
});
test('signed-in PHP dashboard and secure session survive a separate HTTP request',async()=>{
  const {b,result}=await login();assert.equal(result.res.status,200);assert.match(result.res.headers.get('set-cookie'),/HttpOnly/i);assert.match(result.res.headers.get('set-cookie'),/SameSite=Lax/i);assert.doesNotMatch(b.cookie,/user-guardian|refresh-guardian|Example123/);
  const {res,text}=await b.request('/dashboard.php');assert.equal(res.status,200);assert.match(text,/<h1[^>]*>Dashboard/);assert.match(text,/Report #10/);assert.match(text,/2 unread/);
  const token=await b.request('/cloud-session.php',{action:'token'});assert.equal(token.data.access_token,'user-guardian');
});
test('dashboard live sections require a session and match the PHP view without re-reading the bell',async()=>{
  const headers={'X-MG-Dashboard':'sections'};
  const guest=await browser();
  assert.match((await guest.request('/dashboard.php',null,{headers})).res.headers.get('location'),/login\.php/);
  for(const role of ['guardian','expert','admin']){
    const {b}=await login(role);
    const full=await b.request('/dashboard.php'),start=calls.length;
    const {res,text}=await b.request('/dashboard.php',null,{headers});
    assert.equal(res.status,200);
    assert.equal(res.headers.get('x-mg-viewer'),String(users[role].id));
    assert.match(res.headers.get('cache-control'),/no-store/);
    assert.ok(full.text.includes(text));
    assert.match(text,/latest-heading/);
    assert.doesNotMatch(text,/data-notification-bell|<script/);
    assert.ok(!calls.slice(start).some(c=>c.endpoint==='notifications.php'));
  }
});
test('every signed-in role loads the live notification bell on the dashboard',async()=>{
  for(const role of ['guardian','expert','admin']){
    const {b}=await login(role),{res,text}=await b.request('/dashboard.php');assert.equal(res.status,200);
    const dom=new JSDOM(text),doc=dom.window.document;
    assert.ok(doc.querySelector('[data-notification-bell]'));
    const script=[...doc.querySelectorAll('script[src]')].find(s=>s.src.includes('/assets/cloud/notifications.js'));
    assert.ok(script,role);assert.equal(script.type,'module');
    assert.equal((await b.request(new URL(script.src,origin).pathname)).res.status,200);
    dom.window.close();
  }
  const b=await browser(),{text}=await b.request('/login.php');assert.doesNotMatch(text,/cloud\/notifications\.js/);
});
test('all roles keep account actions in the top bar and reachable mobile navigation',async()=>{
  for(const role of ['guardian','expert','admin']){
    const {b}=await login(role);
    const {text}=await b.request('/dashboard.php');
    const dom=new JSDOM(text),doc=dom.window.document;
    const sidebar=doc.querySelector('.app-sidebar'),topbar=doc.querySelector('.app-topbar');
    assert.equal(sidebar.querySelectorAll('a[href="/analytics.php"]').length,1,role);
    assert.equal(sidebar.querySelector('a[href="/reports.php"] span').textContent,role==='guardian'?'My reports':'All reports');
    assert.equal(sidebar.querySelector('a[href="/clusters.php"] span').textContent,'Mangrove timeline');
    assert.equal(sidebar.querySelector('a[href="/admin/verification.php"]'),null);
    assert.equal(sidebar.querySelectorAll('a[href="/notifications.php"],a[href="/settings.php"],form[action="/logout.php"]').length,0,role);
    assert.equal(sidebar.querySelectorAll('a[download]').length,1,role);
    assert.equal(sidebar.querySelector('a[download] span').textContent,'Android app');assert.ok(sidebar.querySelector('a[download] .bi-download'));
    assert.equal(doc.querySelectorAll('form[action="/logout.php"]').length,1,role);
    assert.ok(topbar.querySelector('form[action="/logout.php"] input[type="hidden"]'),role+' keeps CSRF-protected sign out');
    assert.equal(topbar.querySelectorAll('a[href="/settings.php"]').length,1,role);
    assert.equal(topbar.querySelectorAll('a[href="/notifications.php"]').length,1,role);
    assert.equal(topbar.querySelector('.notification-count').textContent,'2');
    const pending=[...doc.querySelectorAll('a')].find(a=>a.querySelector('.small')?.textContent==='Pending');
    assert.equal(pending.getAttribute('href'),'/reports.php?status=pending');
    assert.equal(doc.querySelector('a[href*="photo-credits"]'),null);
    const bottom=[...doc.querySelectorAll('.mobile-bottom-nav > a')].map(a=>a.getAttribute('href'));
    if(role==='guardian')assert.equal(doc.querySelector('.mobile-bottom-nav a[href="/submit-report.php"] span').textContent,'Submit');
    if(role!=='admin')assert.equal(sidebar.querySelector('a[href="/submit-report.php"] span').textContent,'Submit report');
    if(role!=='admin') {
      const direct=[...sidebar.querySelectorAll('.sidebar-nav > a')].map(a=>a.getAttribute('href'));
      assert.deepEqual(direct.slice(0,2),['/dashboard.php','/submit-report.php']);
      assert.equal(sidebar.querySelector('details a[href="/submit-report.php"]'),null);
    }
    const total=doc.querySelector('.dashboard-stats > .verified-total');
    assert.match(total.textContent,/Total Verified Reports/);
    assert.equal(total.querySelector('a').getAttribute('href'),'/reports.php?status=verified');
    assert.equal(doc.querySelectorAll('.dashboard-stats > div').length,5);
    const more=[...topbar.querySelector('[aria-label="Account menu"]').parentElement.querySelectorAll('a')].map(a=>a.getAttribute('href'));
    assert.equal(new Set(bottom).size,bottom.length,role);
    assert.equal(more.some(href=>bottom.includes(href)||href==='/analytics.php'),false,role);
    assert.equal(topbar.querySelector('[aria-label="Analytics and timelines"]'),null);
    // Follow every workspace entry to catch removed access and incorrect role routes.
    const routes=new Set([...sidebar.querySelectorAll('nav a'),...topbar.querySelectorAll('a'),...doc.querySelectorAll('.mobile-bottom-nav a')].map(a=>a.getAttribute('href')));
    for(const route of routes)assert.equal((await b.request(route)).res.status,200,role+' '+route);
    for(const route of bottom){
      const page=new JSDOM((await b.request(route)).text);
      assert.equal(page.window.document.querySelector('.mobile-bottom-nav [aria-current="page"]')?.getAttribute('href'),route,role+' active tab '+route);
      page.window.close();
    }
    const out=await b.request('/logout.php',{}, {headers:{'Content-Type':'application/x-www-form-urlencoded'}});
    assert.equal(out.res.status,302,role);
    assert.equal((await b.request('/dashboard.php')).res.status,302,role);
    dom.window.close();
  }
});
test('PHP sends real module markup for the requested route, before JavaScript runs',async()=>{
  const clients={guest:await browser()};
  for(const role of ['guardian','expert','admin'])clients[role]=(await login(role)).b;
  for(const [role,path,fragment,selector] of [
    ['guest','/login.php','sign-in','#login'],
    ['guest','/register.php','registration','#registration'],
    ['guest','/forgot-password.php','recovery','#recovery'],
    ['admin','/admin/users.php','staff','#staff-credential'],
    ['guardian','/submit-report.php','wizard','#report-form'],
    ['guardian','/report-detail.php?id=7','report','.report-checklist'],
    ['expert','/admin/verification.php','reports','#filters'],
    ['expert','/admin/report.php?id=7','validation','#review'],
    ['admin','/admin/checklist.php','category','.category-types'],
    ['guardian','/clusters.php?view=growth','clusters','#map'],
    ['expert','/admin/cluster.php?id=1','timeline','#verified-visits'],
    ['expert','/admin/species.php?tab=sites','sites','#add-site'],
    ['guardian','/analytics.php','analytics','#analytics-filters'],
    ['expert','/badges.php','badges','.badge-gallery'],
    ['admin','/admin/certificate-settings.php','certificate','#certificate-settings'],
    ['admin','/admin/audit.php','audit','table tbody']
  ]){
    const {text,res}=await clients[role].request(path);
    assert.equal(res.status,200,path);
    const dom=new JSDOM(text),doc=dom.window.document;
    const template=doc.querySelector(`template[data-mg-view="${fragment}"]`);
    assert.ok(template?.content.querySelector(selector),path);
    if(role==='guardian')assert.equal(doc.querySelector('template[data-mg-view="validation"]'),null);
    assert.equal(doc.querySelectorAll('template[data-mg-view="audit"]').length,fragment==='audit'?1:0,path);
    assert.equal(doc.querySelectorAll('#cloud-content form').length,0,'keep forms inert until bindings are ready');
    dom.window.close();
  }
});
test('CSRF and route allowlists reject forged actions and external targets',async()=>{
  const {b}=await login();assert.equal((await b.request('/cloud-session.php',{action:'token'},{headers:{'X-CSRF-Token':'bad'}})).res.status,419);
  for(const route of ['https://evil.test','../users.php','account-security.php','submit-report.php'])assert.equal((await b.request('/cloud-api.php?route='+encodeURIComponent(route),{})).res.status,404);
  assert.equal((await b.request('/logout.php')).res.status,405);
});
test('role restrictions cover staff/admin pages and pending expert sign-in',async()=>{
  const {b}=await login();for(const page of ['verification','users','expert-applications','certificate-settings','checklist'])assert.equal((await b.request(`/admin/${page}.php`)).res.status,403);
  const {b:expert}=await login('expert');for(const page of ['/submit-report.php','/admin/verification.php','/admin/validation-history.php'])assert.equal((await expert.request(page)).res.status,200);
  assert.equal((await login('pending')).result.res.status,403);
  const {b:admin}=await login('admin');assert.equal((await admin.request('/admin/expert-applications.php')).res.status,200);assert.equal((await admin.request('/submit-report.php')).res.status,403);
});
test('modified cookies, revoked accounts, and logout cannot reuse access',async()=>{
  let {b}=await login();b.cookie=b.cookie.slice(0,-5)+'AAAAA';assert.equal((await b.request('/dashboard.php')).res.status,302);
  ({b}=await login());disabled=true;assert.equal((await b.request('/dashboard.php')).res.status,302);disabled=false;
  ({b}=await login());await b.request('/cloud-session.php',{action:'logout'});assert.equal((await b.request('/cloud-session.php',{action:'token'})).res.status,401);
});
test('short-lived access tokens refresh and password changes clear the browser session',async()=>{
  expired=true;const {b}=await login();expired=false;assert.equal((await b.request('/dashboard.php')).res.status,200);
  assert.equal((await b.request('/cloud-session.php',{action:'password',current:'incorrect',next:'NewPass123',confirmation:'NewPass123'})).res.status,400);
  assert.equal((await b.request('/cloud-session.php',{action:'password',current:'Example123',next:'NewPass123',confirmation:'NewPass123'})).res.status,200);
  assert.equal((await b.request('/dashboard.php')).res.status,302);
});
test('registration proof passes only to the registration endpoint',async()=>{
  const b=await browser();await b.request('/register.php');const out=await b.request('/cloud-api.php?route=complete-registration.php',{first_name:'Test'},{headers:{'X-Registration-Proof':'proof'}});assert.equal(out.res.status,200);assert.equal(out.data.pending_approval,true);
  assert.equal((await b.request('/cloud-api.php?route=complete-registration.php',{})).res.status,401);
});
test('source, database files and secrets cannot be served; assets remain accessible',async()=>{
  const b=await browser();for(const path of ['/app/Cloud/Client.php','/public/index.php','/.env','/database/seed.sql','/vercel.json','/unknown.php'])assert.equal((await b.request(path)).res.status,404,path);
  assert.equal((await b.request('/assets/css/app.css')).res.status,200);
  const all=[];async function files(dir){for(const file of await readdir(dir,{withFileTypes:true})){if(file.name==='.vercel')continue;if(file.isDirectory())await files(dir+'/'+file.name);else all.push(dir+'/'+file.name);}}await files(root+'/dist');
  assert.equal(all.some(p=>/migration-data|\.sql$|\.local-key|client-config\.json|firebase|node_modules/.test(p)),false);
  const js=await readFile(root+'/dist/assets/cloud/cloud.js','utf8');assert.match(js,/cloud-session\.php/);assert.doesNotMatch(js,/createClient\(/);
});
test('saved themes reach the PHP shell without invalid nested document selectors',async()=>{
  const {b}=await login();const {text}=await b.request('/dashboard.php');
  assert.match(text,/assets\/css\/themes\.css\?v=/);
  assert.match(text,/data-theme-user="\d+"/);
  const css=await readFile(root+'/dist/assets/css/themes.css','utf8');
  assert.match(css,/html\[data-theme=.?dark/);
  assert.doesNotMatch(await readFile(root+'/dist/assets/cloud/cloud.css','utf8'),/\.cloud-panel html\[data-theme/);
});

test('signed-in visitors see dashboard links instead of sign-in or registration links on home',async()=>{
  const {b}=await login();const {text}=await b.request('/index.php');const doc=new JSDOM(text).window.document;
  assert.equal(doc.querySelector('.hero-actions a[href="/login.php"]'),null);
  assert.equal(doc.querySelector('.public-footer a[href="/login.php"]'),null);
  assert.ok(doc.querySelector('.hero-actions a[href="/dashboard.php"]'));
});
