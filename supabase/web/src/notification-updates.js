export function updateNotificationBell(data,doc=document) {
  const count=Math.max(0,Number(data.unread)||0);
  for(const bell of doc.querySelectorAll('[data-notification-bell]')){
    bell.setAttribute('aria-label',count?`Notifications, ${count} unread`:'Notifications');
    let badge=bell.querySelector('.notification-count');
    if(!badge){badge=doc.createElement('span');badge.className='notification-count';badge.setAttribute('aria-hidden','true');bell.append(badge);}
    badge.hidden=count===0;badge.textContent=count>99?'99+':String(count);
  }
}

export function watchNotifications({load,doc=document,win=window,interval=20000,initial=true,live=false}) {
  let stopped=false,busy=false,revision=null,retryAfter=0,failures=0,queued=false;
  const refresh=async(force=false)=>{
    if(stopped||doc.hidden||win.navigator.onLine===false)return;
    if(busy){if(force===true)queued=true;return;}
    busy=true;
    try{
      const data=await load();if(stopped)return;
      failures=retryAfter=0;updateNotificationBell(data,doc);
      const next=data.revision??`${data.unread}:${data.total}`;
      if(next!==revision){revision=next;doc.dispatchEvent(new win.CustomEvent('mangrooves:notifications-updated',{detail:data}));}
    }catch(error){if([401,403].includes(error.status))stop();else retryAfter=Date.now()+Math.min(180000,interval*2**(++failures));}
    finally{busy=false;if(queued){queued=false;void refresh();}}
  };
  const local=event=>{if(event.detail)updateNotificationBell(event.detail,doc);void refresh(true);};
  const shown=event=>{if(event.persisted)void refresh();};
  const leaving=event=>{if(!event.persisted)stop();};
  const timer=win.setInterval(()=>{if(Date.now()>=retryAfter)void refresh();},interval);
  function stop(){if(stopped)return;stopped=true;win.clearInterval(timer);doc.removeEventListener('visibilitychange',refresh);doc.removeEventListener('mangrooves:notifications-changed',local);win.removeEventListener('focus',refresh);win.removeEventListener('online',refresh);win.removeEventListener('pagehide',leaving);win.removeEventListener('pageshow',shown);}
  // A live session already sends one resume event after reconnecting.
  if(!live){
    doc.addEventListener('visibilitychange',refresh);win.addEventListener('focus',refresh);win.addEventListener('online',refresh);win.addEventListener('pageshow',shown);
  }
  doc.addEventListener('mangrooves:notifications-changed',local);win.addEventListener('pagehide',leaving);
  if(initial)void refresh();return {refresh,stop};
}

export function notificationRoute(notice) {
  const t=notice.target;
  if(t?.page==='expert-applications'&&typeof t.uid==='string'&&/^[\w-]{1,80}$/.test(t.uid))return `#expert-applications?uid=${encodeURIComponent(t.uid)}`;
  if(t?.page==='badges')return '#badges';
  if(t?.page==='report'&&Number.isSafeInteger(t.id)&&t.id>0)return `#report/${t.id}${t.review?'?review=1':''}`;
  return null;
}
