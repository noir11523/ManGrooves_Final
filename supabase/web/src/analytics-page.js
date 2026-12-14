import {view} from './view.js';
import Chart from 'chart.js/auto';
import {api,friendly} from './client.js';
import {esc,select,pill,map,download,toast,formValues,showError} from './ui.js';
const colors={'Healthy':'#3f7f43','Stressed':'#cf961d','At Risk':'#c6513c','Unknown':'#788778'};

export async function monitoringAnalytics(node,query={},title,back) {
  const {analytics:a}=await api('analytics.php',{query});
  if(!node.isConnected)return ()=>{};
  const options=a.options??{clusters:[],species:[]},filters=a.filters,progress=a.progress??{},sites=a.clusters??[],priority=a.priority_areas??[];
  const health=a.latest_health??{},total=Object.values(health).reduce((sum,n)=>sum+n,0);
  const counts=Object.entries(health).map(([name,n])=>view('condition-count', { color: colors[name], name: esc(name), count: n, percent: total?(n/total*100).toFixed(1):'0' })).join('');
  const trend=a.growth??[],hasTrend=trend.some(m=>m.verified_reports>0);
  const selection=[filters.date_from+' – '+filters.date_to,options.clusters.find(c=>String(c.id)===String(filters.cluster_id))?.name,options.species.find(s=>String(s.id)===String(filters.species_id))?.name,filters.health].filter(Boolean).join(' · ');
  const action=c=>c.latest_health==='Unknown'?'Confirm condition':c.priority==='High'?'Inspect site':c.needs_follow_up?'Follow up':'Schedule a visit';
  node.innerHTML=view('analytics', {
    title: title(a.scope==='personal'?'My analytics':'Analytics'),
    pdf: a.capabilities.can_export_pdf?view('export'):'',
    selection: esc(selection),
    from: esc(filters.date_from),
    to: esc(filters.date_to),
    site: select('cluster_id','Site',[['','All sites'],...options.clusters.map(c=>[c.id,c.name])],filters.cluster_id),
    species: select('species_id','Species',[['','All species'],...options.species.map(s=>[s.id,s.name])],filters.species_id),
    condition: select('health','Latest condition',[['','All conditions'],...Object.keys(colors).map(h=>[h,h])],filters.health),
    verified: a.verification.verified,
    total: sites.length,
    attention: priority.length,
    health: total?view('health-chart'):'<p class="empty">No verified sites yet.</p>',
    counts,
    visits: hasTrend?view('trend-chart'):'<p class="empty">No verified visits in this period.</p>',
    months: trend.map(m=>view('chart-row', {
      month: esc(m.month_label),
      counts: Object.keys(colors).map(h=>`<td>${m.health?.[h]??'—'}</td>`).join(''),
      visits: m.verified_reports||'No visits'
    })).join(''),
    query: new URLSearchParams({status:'verified',analytics_scope:'1',...Object.fromEntries(Object.entries(filters).filter(([,v])=>v))}),
    verifiedFollowups: progress.followup_reports??0,
    awaiting: progress.awaiting_followup??0,
    improved: progress.improved??0,
    unchanged: progress.unchanged??0,
    declined: progress.declined??0,
    map: a.map.length?'<div id="analytics-map" class="map"></div>':'<p class="empty">No mapped sites.</p>',
    legend: Object.entries(colors).map(([h,c])=>`<span style="--c:${c}">${esc(h)}</span>`).join(''),
    priorities: priority.length?view('priorities', {
      rows: priority.map(c=>view('priority', {
        site: esc(c.name),
        date: esc(c.last_monitoring_date),
        cluster: c.id,
        condition: pill(c.latest_health),
        priority: esc(c.priority==='Insufficient data'?'Needs review':c.priority+' priority'),
        trend: ['Improved','Unchanged','Declined'].includes(c.trend)?`<small>${esc(c.trend)}</small>`:'',
        action: esc(action(c)),
        report: c.report_id,
        code: esc(c.report_code)
      })).join('')
    }):'<p class="empty">No sites need attention.</p>'
  });
  back();
  node.querySelector('[data-section]').onclick=e=>{e.preventDefault();const section=node.querySelector('#priority-areas');section.scrollIntoView({behavior:'smooth',block:'start'});section.focus({preventScroll:true});};
  node.querySelector('#analytics-filters').onsubmit=e=>{e.preventDefault();const values=formValues(e.target);if(values.date_from>values.date_to){showError(e.target.querySelector('.error'),'Start date must be on or before end date.');return;}location.hash=`analytics?${new URLSearchParams(Object.fromEntries(Object.entries(values).filter(([,v])=>v)))}`;};
  node.querySelector('#analytics-pdf')?.addEventListener('click',async e=>{e.target.disabled=true;try{await download('export-analytics.php','ManGROOVES-monitoring-report.pdf',Object.fromEntries(Object.entries(filters).filter(([,v])=>v)));}catch(error){toast(friendly(error));}finally{e.target.disabled=false;}});
  const charts=[];
  if(total)charts.push(new Chart(node.querySelector('#site-health-chart'),{type:'doughnut',data:{labels:Object.keys(health),datasets:[{data:Object.values(health),backgroundColor:Object.keys(health).map(h=>colors[h])}]},options:{maintainAspectRatio:false,plugins:{legend:{display:false},tooltip:{callbacks:{label:ctx=>`${ctx.label}: ${ctx.raw} sites (${(ctx.raw/total*100).toFixed(1)}%)`}}}}}));
  if(hasTrend)charts.push(new Chart(node.querySelector('#health-trend-chart'),{type:'bar',data:{labels:trend.map(m=>m.month_label),datasets:Object.entries(colors).map(([h,c])=>({label:h,data:trend.map(m=>m.health?.[h]??null),backgroundColor:c}))},options:{maintainAspectRatio:false,scales:{x:{stacked:true},y:{stacked:true,beginAtZero:true,ticks:{precision:0},title:{display:true,text:'Verified visits'}}}}}));
  const canvas=a.map.length?map(node.querySelector('#analytics-map'),a.map):null;
  return ()=>{charts.forEach(c=>c.destroy());canvas?.remove();};
}
