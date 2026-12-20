import {view} from './view.js';
import {api, friendly} from './client.js';
import {esc, select, pill, map, mapMarkers, mapPoint} from './ui.js';

// Filter submitted reports without changing their recorded coordinates.
export function reportMapPage(node, query = {}) {
  node.innerHTML = view('report-map', {
    search: esc(query.q??''),
    status: select('status','Review status',[['','All reports'],['verified','Verified'],['pending','Pending'],['rejected','Rejected']],query.status),
    condition: select('health','Condition',[['','All conditions'],...['Healthy','Stressed','At Risk','Unknown'].map(value=>[value,value])],query.health)
  });
  const root=node.firstElementChild, $=selector=>root.querySelector(selector);
  let disposed=false, generation=0, rows=[], markers=[], bounds=[], following=true, moving=false,listLimit=20;
  const alive=()=>!disposed && root.isConnected;
  const canvas=map($('#report-map'),[],{onTileError:()=>{if(alive())$('#map-tile-error').hidden=false;}});
  const move=action=>{moving=true;try{action();}finally{moving=false;}};
  canvas.on('dragstart zoomstart',()=>{if(!moving)following=false;});
  const fit=()=>{if(bounds.length)move(()=>canvas.fitBounds(bounds,{padding:[30,30],maxZoom:16}));};
  const drawList=()=>{
    $('#map-results-label').textContent=`Report list (${rows.length})`;
    $('#map-report-list').innerHTML=rows.slice(0,listLimit).map(r=>view('mapped-report', {
      code: esc(r.report_code),
      site: esc(r.cluster_name||r.sitio_name||r.barangay_name||'Location not named'),
      health: esc(r.display_health||r.final_health||r.suggested_health||'Unknown'),
      date: esc(String(r.submitted_at??'').slice(0,10)),
      status: pill(r.status),
      locate: mapPoint(r)?`<button type="button" class="outline" data-pin="${Number(r.id)}">Show pin</button>`:'',
      id: Number(r.id)
    })).join('');
    $('#more-map-reports').hidden=rows.length<=listLimit;
  };
  const draw=loading=>{
    markers.forEach(marker=>marker.remove());
    ({markers,bounds}=mapMarkers(canvas,rows,{fit:false}));
    $('#map-count').textContent=loading?`Loading reports... ${rows.length} loaded`:`${bounds.length} ${bounds.length===1?'pin':'pins'} · ${rows.length} ${rows.length===1?'report':'reports'}`;
    const missing=rows.length-bounds.length;
    drawList();
    $('#map-empty').textContent=loading?'':!rows.length?'No reports match these filters.':missing?`${missing} ${missing===1?'report has':'reports have'} no map location.`:'';
  };
  let filters,loading=false,queued=false;
  async function load(background=false) {
    const version=++generation, next=[];
    loading=true;
    if(!background){
      filters={q:$('[name=q]').value.trim(),status:$('[name=status]').value,health:$('[name=health]').value};
      rows=next;listLimit=20;$('#map-report-error').hidden=true;draw(true);
    }
    const seen=new Set();
    try {
      let page=1,pages=1;
      do {
        const data=await api('reports.php',{query:{...filters,page}});
        if(!alive()||version!==generation)return;
        for(const item of data.items??[])if(!seen.has(item.id)){seen.add(item.id);next.push(item);}
        pages=Math.max(1,Number(data.pages)||1);page++;
        if(!background)draw(page<=pages);
      } while(page<=pages);
      if(background){
        const failed=!$('#map-report-error').hidden;
        $('#map-report-error').hidden=true;
        if(!failed&&JSON.stringify(rows)===JSON.stringify(next))return;
        const selected=rows.filter(mapPoint)[markers.findIndex(m=>m.isPopupOpen())]?.id;
        rows=next;draw(false);
        if(selected!=null)markers[rows.filter(mapPoint).findIndex(r=>r.id===selected)]?.openPopup();
      }else if(following)fit();
    } catch(error) {
      if(!alive()||version!==generation)return;
      if(background)return;
      draw(false);$('#map-report-error span').textContent=`Could not load ${rows.length?'all ':''}reports. ${friendly(error)}`;
      $('#map-report-error').hidden=false;
      $('#map-empty').textContent=rows.length?'The map shows only the reports loaded so far.':'';
    } finally {
      if(version===generation){
        loading=false;
        if(queued&&alive()){queued=false;void load(true);}
      }
    }
  }
  const changeFilters=()=>{
    const url=new URL(window.location.href);
    for(const key of ['q','status','health']){
      const value=$(`[name=${key}]`).value;
      if(value)url.searchParams.set(key,value);else url.searchParams.delete(key);
    }
    if(url.hash.startsWith('#report-map')){url.hash=`report-map${url.search}`;url.search='';}
    window.history.replaceState(window.history.state,'',url);
    load();
  };
  $('[name=status]').onchange=changeFilters;$('[name=health]').onchange=changeFilters;
  $('#map-filters').onsubmit=event=>{event.preventDefault();following=true;changeFilters();};
  $('#reset-map-filters').onclick=()=>{for(const key of ['q','status','health'])$(`[name=${key}]`).value='';following=true;changeFilters();};
  $('#more-map-reports').onclick=()=>{listLimit+=20;drawList();};
  $('#map-report-list').onclick=event=>{const button=event.target.closest('[data-pin]');if(!button)return;const index=rows.filter(mapPoint).findIndex(r=>String(r.id)===button.dataset.pin);if(index<0)return;following=false;move(()=>canvas.setView(markers[index].getLatLng(),17));markers[index].openPopup();$('#report-map').scrollIntoView({block:'center',behavior:'smooth'});};
  $('#map-report-error button').onclick=()=>load();
  $('#map-tile-error button').onclick=()=>{$('#map-tile-error').hidden=true;canvas.eachLayer(layer=>layer.redraw?.());};
  const refresh=({detail})=>{
    if(!detail.some(s=>['resume','reports','clusters'].includes(s))||!alive())return;
    if(loading)queued=true;else void load(true);
  };
  document.addEventListener('mg:invalidate',refresh);
  load();
  return ()=>{disposed=true;generation++;document.removeEventListener('mg:invalidate',refresh);canvas.remove();};
}
