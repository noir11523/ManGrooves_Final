import {api} from './client.js';
import {watchNotifications,updateNotificationBell} from '../../supabase/web/src/notification-updates.js';
try {
  const value=localStorage.getItem('mangrooves-theme:'+document.body.dataset.themeUser);
  document.documentElement.dataset.theme=['light','dark','silver','gold'].includes(value)?value:'light';
} catch { /* Keep the default when local storage is unavailable. */ }
if(document.querySelector('[data-notification-bell]')){
  const live=!!document.querySelector('meta[name=mg-live]');
  const bell=watchNotifications({live,initial:!document.querySelector('meta[name=mg-bell-ready]'),interval:live?90000:20000,load:()=>api('notifications.php',{query:{summary_only:'1'}})});
  let refreshing=false,queued=false;
  const refreshDashboard=async()=>{
    if(refreshing){queued=true;return;}
    refreshing=true;
    try{
      const response=await fetch('/dashboard.php',{headers:{'X-MG-Dashboard':'sections'},cache:'no-store',signal:AbortSignal.timeout(60000)});
      if(!response.ok||response.redirected||response.headers.get('X-MG-Viewer')!==document.body.dataset.themeUser)return;
      const next=document.createElement('template');
      next.innerHTML=await response.text();
      const current=document.querySelector('.dashboard-stats');
      const stats=next.content.querySelector('.dashboard-stats');
      if(!current||!stats||document.hidden)return;
      for(const heading of ['followup-heading','latest-heading']){
        const selector='section[aria-labelledby="'+heading+'"]';
        const old=document.querySelector(selector),fresh=next.content.querySelector(selector);
        if(!fresh)old?.remove();
        else if(!old)current.after(fresh);
        else if(old.outerHTML!==fresh.outerHTML)old.replaceWith(fresh);
      }
      const counts=stats.querySelectorAll('.h3');
      current.querySelectorAll('.h3').forEach((n,i)=>{if(counts[i])n.textContent=counts[i].textContent;});
    }catch{/* Keep the last confirmed dashboard during an outage. */}
    finally{
      refreshing=false;
      if(queued){queued=false;if(!document.hidden)void refreshDashboard();}
    }
  };
  document.addEventListener('mg:invalidate',({detail})=>{
    if(detail.includes('notifications')||detail.includes('resume'))void bell.refresh(true);
    const stats=document.querySelector('.dashboard-stats');
    if(stats && detail.some(s=>['reports','clusters','resume'].includes(s))){
      void refreshDashboard();
    }
  });
  document.addEventListener('mangrooves:notification-count',event=>updateNotificationBell(event.detail));
}
