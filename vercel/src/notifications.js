import {api} from './client.js';
import {watchNotifications,updateNotificationBell} from '../../supabase/web/src/notification-updates.js';
try {
  const value=localStorage.getItem('mangrooves-theme:'+document.body.dataset.themeUser);
  document.documentElement.dataset.theme=['light','dark','silver','gold'].includes(value)?value:'light';
} catch { /* Keep the default when local storage is unavailable. */ }
if(document.querySelector('[data-notification-bell]')){
  const live=!!document.querySelector('meta[name=mg-live]');
  const bell=watchNotifications({initial:!document.querySelector('meta[name=mg-bell-ready]'),interval:live?90000:20000,load:()=>api('notifications.php',{query:{summary_only:'1'}})});
  document.addEventListener('mg:invalidate',async({detail})=>{
    if(detail.includes('notifications')||detail.includes('resume'))void bell.refresh();
    const stats=document.querySelector('.dashboard-stats');
    if(stats && detail.some(s=>['reports','clusters','resume'].includes(s))){
      try{
        const {stats:data}=await api('dashboard.php');
        const keys=['verified_reports','pending_reports','rejected_reports','needs_attention','map_clusters'];
        stats.querySelectorAll('.h3').forEach((n,i)=>{if(data[keys[i]]!=null)n.textContent=Number(data[keys[i]]).toLocaleString('en-US');});
      }catch{/* Keep the last confirmed counts during an outage. */}
    }
  });
  document.addEventListener('mangrooves:notification-count',event=>updateNotificationBell(event.detail));
}
