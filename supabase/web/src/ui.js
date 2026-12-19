import {view} from './view.js';
import L from 'leaflet';
import { api, apiUrl } from './client.js';
export const $ = selector => document.querySelector(selector);
export const $$ = selector => [...document.querySelectorAll(selector)];
export const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[char]));
export const displayLabel = value => ({pending:'Pending',verified:'Verified',rejected:'Rejected',approved:'Approved',declined:'Declined',active:'Active',inactive:'Inactive',confirm:'Confirmed',correct:'Corrected',reject:'Rejected',auto_verify:'Legacy verification'}[value] ?? value ?? 'Not available');
export const reportStatus = report => report.status;
export const speciesNames = s => [[s?.local_name ?? s?.species_local_name,'strong'],[s?.common_name ?? s?.species_common_name,'span'],[s?.scientific_name ?? s?.species_name ?? s?.final_species_name ?? s?.suggested_species_name,'em']].filter(([name])=>name).map(([name,tag])=>`<${tag}${tag==='strong'?' class="species-local"':''}>${esc(name)}</${tag}>`).join('<br>') || 'Needs identification';
export const pill = value => `<span class="pill ${esc(String(value).toLowerCase().replaceAll(' ', '-'))}">${esc(displayLabel(value))}</span>`;
export const field = (name, label, value = '', type = 'text', extra = '') => `<label class="field"><span>${esc(label)}</span><input name="${esc(name)}" type="${type}" value="${esc(value)}" ${extra}></label>`;
export const select = (name, label, options, value = '', extra = '') => `<label class="field"><span>${esc(label)}</span><select name="${esc(name)}" ${extra}>${options.map(([id, label]) => `<option value="${esc(id)}" ${String(id) === String(value ?? '') ? 'selected' : ''}>${esc(label)}</option>`).join('')}</select></label>`;
export const formValues = form => Object.fromEntries(new FormData(form));
export const errorBox = '<div class="error" role="alert"></div>';
export const showError = (element, message) => { element.textContent = message; element.scrollIntoView({block: 'nearest', behavior: 'smooth'}); };
export function toast(message) { const node = $('#toast'); node.textContent = message; node.hidden = false; clearTimeout(toast.timer); toast.timer = setTimeout(() => node.hidden = true, 5500); }
export function confirm(title, message) {
  return new Promise(resolve => {
    const dialog = $('#confirm'); $('#confirm-title').textContent = title; $('#confirm-body').textContent = message;
    dialog.returnValue = 'cancel'; dialog.addEventListener('close', () => resolve(dialog.returnValue === 'confirm'), {once: true}); dialog.showModal();
  });
}
export function pager(data, base, query = {}) {
  if (!(data.pages > 1)) return '';
  const route = page => `#${base}?${new URLSearchParams({...query, page})}`;
  return `<div class="pagination">${data.page > 1 ? `<a href="${esc(route(data.page - 1))}">← Previous</a>` : '<span></span>'}<small>Page ${data.page} of ${data.pages} · ${data.total} records</small>${data.page < data.pages ? `<a href="${esc(route(data.page + 1))}">Next →</a>` : '<span></span>'}</div>`;
}
export function reportRows(items) {
  if (!items.length) return '<p class="empty">No reports here yet.</p>';
  return `<div class="list">${items.map(r => `<a class="report-row" href="#report/${r.id}"><div><strong>${esc(r.report_code)}</strong><p>${esc(r.cluster_name ?? r.sitio_name ?? r.barangay_name)} · ${esc(r.display_health ?? r.final_health ?? r.suggested_health ?? '')}</p><small>${esc(r.submitted_at?.slice(0, 10))}</small></div>${pill(reportStatus(r))}</a>`).join('')}</div>`;
}
export function reportTable(items, {guardian = false, verification = false} = {}) {
  const date = value => {
    if (!value) return 'Not available';
    const parsed = new Date(/(?:Z|[+-]\d\d:\d\d)$/.test(value) ? value : (value.length===10?value+'T00:00:00':value.replace(' ','T'))+'+08:00');
    return Number.isNaN(parsed.valueOf()) ? value : parsed.toLocaleString('en-PH',{timeZone:'Asia/Manila',month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'});
  };
  const headers = verification ? ['Report','Submitted by / location','Assessment','Submitted','Status','Action'] : ['Report',...(!guardian?['Submitted by']:[]),'Site','Condition','Status','Submitted','Action'];
  return view('report-table', {
    caption: verification?'Verification reports':guardian?'Your reports':'Community reports',
    headers: headers.map(label=>`<th scope="col">${label}</th>`).join(''),
    rows: items.map(r=>{
      const site=r.cluster_name||r.sitio_name||r.barangay_name||'New site',species=speciesNames(r);
      const cell=(label,html)=>`<td data-label="${esc(label)}">${html}</td>`;
      const report=cell('Report',`<strong>${esc(r.report_code)}</strong>`);
      const person=cell(verification?'Submitted by / location':'Submitted by',`${esc(r.guardian_name||'Community member')}${verification?`<small>${esc(site)}${r.barangay_name&&r.barangay_name!==site?` · ${esc(r.barangay_name)}`:''}</small>`:''}`);
      const health=cell(verification?'Assessment':'Condition',`${pill(r.display_health||r.final_health||r.suggested_health||'Unknown')}${verification?`<small>${species}</small>`:''}`);
      const submitted=cell('Submitted',esc(date(r.submitted_at))),status=cell('Status',pill(r.status)+(r.status==='verified'&&r.needs_attention?'<small>Needs attention</small>':'')+(r.needs_follow_up?`<small>${r.active_child_id?'Follow-up submitted':'Follow-up needed'}</small>`:''));
      const action=cell('Action',`<a class="button ${(verification&&r.status==='pending'||r.can_review)?'':'outline'}" href="#report/${r.id}${verification||r.can_review||r.can_manage_follow_up?'?review=1':''}" aria-label="${(verification&&r.status==='pending'||r.can_review)?'Review':'View'} ${esc(r.report_code)}">${(verification&&r.status==='pending'||r.can_review)?'Review':'View'}</a>${guardian&&r.can_follow_up?` <a class="button outline" href="#submit?parent=${r.id}&cluster=${r.cluster_id}">Submit follow-up</a>`:''}`);
      return `<tr>${verification?report+person+health+submitted+status+action:report+(!guardian?person:'')+cell('Site',`${esc(site)}<small>${species}</small>`)+health+status+submitted+action}</tr>`;
    }).join('')
  });
}
export const healthColor = health => ({Healthy: '#3f7f43', Stressed: '#cf961d', 'At Risk': '#c6513c'}[health] ?? '#788778');
export function mapPoint(item) {
  const values = [item.latitude ?? item.center_lat, item.longitude ?? item.center_lng];
  if (values.some(value => !['number','string'].includes(typeof value) || String(value).trim() === '')) return null;
  const [lat, lng] = values.map(Number);
  return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 85.05112878 && Math.abs(lng) <= 180 ? [lat, lng] : null;
}
function positionPinSummary(canvas, tooltip) {
  const element=tooltip.getElement(), size=canvas.getSize();
  if(!element)return;
  element.style.maxWidth=`${Math.max(120,Math.min(280,size.x-24))}px`;
  const point=canvas.latLngToContainerPoint(tooltip.getLatLng()), width=element.offsetWidth, height=element.offsetHeight;
  const left=Math.max(12,Math.min(size.x-width-12,point.x-width/2));
  // Keep the text inside the map and below the zoom controls when they overlap.
  const minTop=left<52?84:12;
  let top=point.y-height-12;
  if(top<minTop)top=point.y+12;
  top=Math.max(minTop,Math.min(size.y-height-12,top));
  tooltip.options.direction=top+height<=point.y?'top':'bottom';
  tooltip.options.offset=L.point(left+width/2-point.x,top-point.y+(tooltip.options.direction==='top'?height:0));
  element.style.setProperty('--pin-arrow-x',`${Math.max(12,Math.min(width-12,point.x-left))}px`);
  tooltip.update();
}
export function mapMarkers(canvas, items, {timelineMode = 'health', fit = true, canOpenTimeline = true} = {}) {
  const bounds = [], markers = [];
  for (const item of items) {
    const point = mapPoint(item);
    if (!point) continue;
    bounds.push(point);
    const health = item.latest_health ?? item.display_health ?? item.final_health ?? item.suggested_health;
    const marker = L.circleMarker(point, {radius: 9, color: '#fff', weight: 2, fillOpacity: 1, fillColor: healthColor(health)}).addTo(canvas);
    markers.push(marker);
    const content = document.createElement('div'); content.className='map-pin-details';
    const title = document.createElement('strong'); title.textContent = item.name ?? item.report_code ?? 'Mangrove site';
    const location = document.createElement('div'); location.textContent = [item.name?item.cluster_code:item.cluster_name||item.sitio_name,item.barangay_name,item.city_municipality].filter(Boolean).join(' · ');
    const suggested = item.status && item.status !== 'verified';
    const label = document.createElement('p'); label.className='map-pin-health'; label.textContent = `${suggested?'Suggested condition':'Condition'}: ${health ?? 'Not recorded'}`; label.style.color = healthColor(health);
    const species = document.createElement('div');
    if ([item.local_name,item.species_local_name,item.common_name,item.species_common_name,item.scientific_name,item.species_name].some(Boolean)) species.innerHTML = speciesNames(item);
    const link = document.createElement('a'); link.textContent = item.name ? (canOpenTimeline?'View mangrove timeline':'Sign in to view timeline') : 'View report'; link.href = item.name ? (canOpenTimeline?`#cluster/${item.id}?tab=${timelineMode}`:'#login') : `#report/${item.id}`;
    const status=document.createElement('p');status.className='map-status';
    status.textContent=item.status?(item.status==='pending'?'Pending review':displayLabel(item.status)):item.verified_count!=null?`${item.verified_count} verified ${Number(item.verified_count)===1?'visit':'visits'}`:'';
    content.append(title, location, label, species, status, link);
    marker.bindPopup(content, {minWidth:120, maxWidth:Math.max(120,Math.min(280,canvas.getSize().x-60)), autoPanPadding:[12,12], autoPanPaddingTopLeft:[12,canvas.getSize().x<420?84:12]});
    const summary=document.createElement('span');summary.textContent=[item.name??item.report_code,health??'Unknown',item.status?displayLabel(item.status):item.barangay_name].filter(Boolean).join(' · ');
    marker.bindTooltip(summary,{className:'map-pin-summary',direction:'top',offset:[0,-8],opacity:1});
    marker.on('tooltipopen',event=>positionPinSummary(canvas,event.tooltip));
    marker.on('popupopen',()=>marker.closeTooltip());
    const element=marker.getElement();
    if(element){element.setAttribute('tabindex','0');element.setAttribute('role','button');element.setAttribute('aria-label',`${summary.textContent}. Open details`);element.addEventListener('focus',()=>marker.openTooltip());element.addEventListener('blur',()=>marker.closeTooltip());element.addEventListener('keydown',event=>{if(['Enter',' '].includes(event.key)){event.preventDefault();marker.closeTooltip();marker.openPopup();}});}
  }
  if (fit && bounds.length) canvas.fitBounds(bounds, {padding: [30, 30], maxZoom: 16, animate: false});
  return {bounds, markers};
}
export function map(container, items, {onClick, timelineMode = 'health', onTileError, canOpenTimeline = true} = {}) {
  // Instant zoom avoids a late CSS transition accessing a map removed by navigation.
  const canvas = L.map(container, {scrollWheelZoom: false, zoomAnimation: false}).setView([10.2833, 123.8833], 14);
  const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>', maxZoom: 19});
  if (onTileError) tiles.on('tileerror', onTileError);
  tiles.addTo(canvas);
  if(typeof ResizeObserver!=='undefined'){
    const observer=new ResizeObserver(()=>canvas.invalidateSize({animate:false,debounceMoveend:true}));
    observer.observe(canvas.getContainer());
    canvas.once('unload',()=>observer.disconnect());
  }
  mapMarkers(canvas, items, {timelineMode,canOpenTimeline});
  if (onClick) canvas.on('click', onClick);
  return canvas;
}
export async function privatePhoto(img, path) {
  try { const blob = await api(path, {blob: true}); img.photoBlob=blob; const url = URL.createObjectURL(blob); img.src = url; img.onload = () => URL.revokeObjectURL(url); }
  catch { img.alt = 'Photo unavailable'; }
}
export function asset(path) { if (path.startsWith('../mobile-api/')) return apiUrl(path.slice('../mobile-api/'.length)); return new URL(`/assets/${path}`, location.origin).href; }
export async function download(path, name, query = {}) {
  const blob = await api(path, {blob: true, query}), url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 60000);
}
