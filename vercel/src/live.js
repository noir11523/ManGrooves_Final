import {createClient} from '@supabase/supabase-js';
import {uploadSession} from './client.js';

// The PHP session owns refresh credentials. Only public configuration and a
// short-lived access token reach this opt-in, private receive-only channel.
const key=document.querySelector('meta[name=mg-live]')?.content;
let client,epoch=0,timer,renew,offline,failures=0,starting=false;
const scopes=new Set();
function signal(scope){
  scopes.add(scope);
  clearTimeout(timer);
  timer=setTimeout(()=>{
    if(document.hidden)return;
    document.dispatchEvent(new CustomEvent('mg:invalidate',{detail:[...scopes]}));
    scopes.clear();
  },350);
}
function stop(){
  epoch++;
  starting=false;
  scopes.clear();
  clearTimeout(timer);clearTimeout(renew);clearTimeout(offline);
  if(client){const old=client;client=null;void old.removeAllChannels().finally(()=>old.realtime.disconnect());}
}
function reconnect(id){
  if(id!==epoch)return;
  stop();
  if(document.hidden||!navigator.onLine)return;
  signal('resume');
  offline=setTimeout(start,Math.min(120000,30000*2**failures++)+Math.random()*3000);
}
async function start(){
  if(!key||document.hidden||!navigator.onLine||client||starting)return;
  starting=true;
  clearTimeout(offline);
  const id=++epoch;
  try{
    const session=await uploadSession();
    if(id!==epoch)return;
    const claims=token=>JSON.parse(atob(token.split('.')[1].replaceAll('-','+').replaceAll('_','/')));
    const {sub}=claims(session.access_token);
    if(!/^[a-f0-9-]{36}$/i.test(sub))return;
    let token=session.access_token;
    const connection=createClient(new URL(session.base).origin,key,{accessToken:async()=>token,auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
    client=connection;
    await connection.realtime.setAuth(token);
    if(id!==epoch)return;
    const refresh=async()=>{
      try{
        const next=(await uploadSession()).access_token;
        if(id!==epoch)return;
        if(claims(next).sub!==sub){stop();return;}
        token=next;await connection.realtime.setAuth(token);
        if(id===epoch)plan();
      }catch{reconnect(id);}
    };
    const plan=()=>{renew=setTimeout(refresh,Math.max(15000,claims(token).exp*1000-Date.now()-30000));};
    plan();
    connection.channel('mg:'+sub,{config:{private:true}})
      .on('broadcast',{event:'invalidate'},({payload})=>{if(id===epoch)signal(payload?.scope);})
      .subscribe(status=>{
        if(id!==epoch)return;
        if(status==='SUBSCRIBED'){
          failures=0;signal('resume');
        }else if(['CHANNEL_ERROR','TIMED_OUT','CLOSED'].includes(status))reconnect(id);
      });
  }catch(e){if(id===epoch){if([401,403].includes(e.status))stop();else reconnect(id);}}
  finally{if(id===epoch)starting=false;}
}
window.addEventListener('pagehide',stop);
window.addEventListener('pageshow',e=>{if(e.persisted)void start();});
document.addEventListener('visibilitychange',()=>document.hidden?stop():start());
window.addEventListener('offline',stop);
window.addEventListener('online',start);
void start();
