import {phpViews} from '../../scripts/php-views.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';
import {JSDOM} from 'jsdom';
import {readFile} from 'node:fs/promises';
import {phpRoute} from '../../../vercel/src/routes.js';

// Real Leaflet controls, markers and camera; only API responses are mocked.
const dom=new JSDOM('<main id="page"></main>',{url:'https://mangrooves.example/report-map.php'});
dom.window.document.body.insertAdjacentHTML('beforeend', phpViews());
for(const name of ['window','document','navigator','HTMLElement','Element','SVGElement','Event','KeyboardEvent'])Object.defineProperty(globalThis,name,{value:dom.window[name],configurable:true});
dom.window.SVGSVGElement.prototype.createSVGRect=()=>({});
dom.window.HTMLElement.prototype.scrollIntoView=()=>{};
Object.defineProperty(dom.window.HTMLElement.prototype,'clientWidth',{get(){return this.id==='report-map'?600:0;}});
Object.defineProperty(dom.window.HTMLElement.prototype,'clientHeight',{get(){return this.id==='report-map'?360:0;}});
const L=(await import('leaflet')).default;
const makeMap=L.map;
L.map=(...args)=>globalThis.testCanvas=makeMap(...args);
globalThis.testLeaflet=L;
const bundle=await build({stdin:{contents:'export {reportMapPage} from "./report-map.js";export {mapPoint,map} from "./ui.js";',resolveDir:fileURLToPath(new URL('../src/',import.meta.url))},bundle:true,write:false,format:'esm',platform:'node',plugins:[{name:'adapters',setup(b){
  b.onResolve({filter:/client\.js$/},()=>({path:'client',namespace:'stub'}));
  b.onResolve({filter:/^leaflet$/},()=>({path:'leaflet',namespace:'stub'}));
  b.onLoad({filter:/.*/,namespace:'stub'},({path})=>({contents:path==='client'?'export const api=(...args)=>globalThis.testApi(...args);export const apiUrl=p=>p;export const friendly=e=>e.message;':'export default globalThis.testLeaflet;'}));
}}]});
const {reportMapPage,mapPoint,map}=await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`);
const root=document.querySelector('#page'),$=s=>root.querySelector(s);
const tick=()=>new Promise(resolve=>setTimeout(resolve,10));
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};};
const row=(id=1)=>({id,report_code:`Report #${id}`,latitude:10.2833+id*.001,longitude:123.8833,status:'verified',display_health:'Healthy',sitio_name:`Saved coast ${id}`});
const markers=()=>Object.values(globalThis.testCanvas._layers).filter(layer=>layer instanceof L.CircleMarker);

test('live map keeps applied query, unsent search, selected pin and last good data',async()=>{
  const seen=[];
  let items=[row()],fail=false;
  globalThis.testApi=async(path,{query})=>{seen.push(query.q);if(fail)throw Error('Offline');return {items,pages:1};};
  const dispose=reportMapPage(root,{q:'coast'});
  const invalidate=()=>document.dispatchEvent(new window.CustomEvent('mg:invalidate',{detail:['reports','clusters']}));
  try{
    await tick();
    $('[data-pin="1"]').click();$('[name=q]').value='unfinished';
    items=[row(2),row()];invalidate();await tick();
    assert.deepEqual(seen,['coast','coast']);
    assert.equal($('[name=q]').value,'unfinished');
    assert.equal(markers().length,2);
    assert.equal($('.leaflet-popup a').getAttribute('href'),'#report/1');
    assert.equal(globalThis.testCanvas.getZoom(),17);
    fail=true;invalidate();await tick();
    assert.equal(markers().length,2);
    assert.equal($('#map-report-error').hidden,true);
  }finally{dispose();}
  invalidate();await tick();assert.equal(seen.length,3);
});

test('map loads all report pages without a separate address search',async()=>{
  const first=deferred(),requests=[];
  globalThis.testApi=async(path,{query})=>{requests.push([path,query]);return query.page===1?first.promise:{items:[row(2)],pages:2};};
  const dispose=reportMapPage(root,{status:'verified'});
  try {
    assert.ok($('.leaflet-container'));assert.equal($('#map-place'),null);
    first.resolve({items:[row(1),{...row(3),latitude:''}],pages:2});await tick();await tick();
    assert.equal(markers().length,2);assert.match($('#map-count').textContent,/2 pins/);
    assert.match($('#map-empty').textContent,/1 report has no map location/);
    assert.ok(requests.every(([path])=>path==='reports.php'));
    markers()[0].fire('click');assert.equal($('.leaflet-popup a').getAttribute('href'),'#report/1');
  }finally{dispose();}
});

test('report filters discard stale replies and keep the newest results',async()=>{
  const first=deferred();let calls=0;
  globalThis.testApi=async(path,{query})=>++calls===1?first.promise:{items:[row(9)],pages:1};
  const dispose=reportMapPage(root);
  try{
    $('[name=q]').value='coast';$('#map-filters').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));await tick();
    first.resolve({items:[row(1)],pages:1});await tick();
    assert.equal(markers().length,1);assert.match($('#map-report-list').textContent,/Report #9/);
    $('[data-pin="9"]').click();assert.ok(Math.abs(globalThis.testCanvas.getCenter().lat-row(9).latitude)<1e-8);
    assert.equal(new URL(window.location.href).searchParams.get('q'),'coast');
  }finally{dispose();}
});

test('empty results, retries and tile failures keep the map usable',async()=>{
  let fail=true;globalThis.testApi=async()=>{if(fail)throw new Error('Connection interrupted.');return {items:[],pages:1};};
  const dispose=reportMapPage(root);
  try{
    await tick();assert.equal($('#map-report-error').hidden,false);
    const tiles=Object.values(globalThis.testCanvas._layers).find(layer=>layer instanceof L.TileLayer);
    tiles.fire('tileerror');assert.equal($('#map-tile-error').hidden,false);
    $('#map-tile-error button').click();assert.equal($('#map-tile-error').hidden,true);
    fail=false;$('#map-report-error button').click();await tick();assert.equal($('#map-report-error').hidden,true);
    assert.match($('#map-empty').textContent,/No reports match/);assert.ok($('.leaflet-control-zoom'));
  }finally{dispose();}
});

test('missing and invalid coordinates cannot create a misleading zero-coordinate pin',()=>{
  for(const latitude of [null,undefined,'',false,'bad',Infinity,90])assert.equal(mapPoint({latitude,longitude:123}),null);
  assert.deepEqual(mapPoint({latitude:'0',longitude:'0'}),[0,0]);
  assert.deepEqual(mapPoint({center_lat:10.2,center_lng:123.8}),[10.2,123.8]);
});

const site={id:7,name:'MJ Angel Store Pardo, Natalio Bacalso Avenue, Poblacion Pardo, Cebu City, Central Visayas, Philippines',cluster_code:'MGC-1713',barangay_name:'Inayawan',latitude:10.28,longitude:123.88,latest_health:'Healthy',scientific_name:'Avicennia rumphiana'};
test('cluster pins open their details on click and link to the selected condition or growth timeline',()=>{
  for(const timelineMode of ['health','growth']){
    root.innerHTML='<div id="report-map"></div>';
    const canvas=map($('#report-map'),[site,{...site,id:8,name:'Another site',latitude:10.29}],{timelineMode});
    try{
      assert.equal($('.leaflet-popup'),null);
      markers()[0].fire('click');
      const popup=$('.leaflet-popup');assert.ok(popup);
      for(const value of [site.name,site.cluster_code,site.barangay_name,site.latest_health,site.scientific_name])assert.ok(popup.textContent.includes(value));
      assert.equal(popup.querySelector('em').textContent,site.scientific_name);
      assert.equal(phpRoute(popup.querySelector('a').getAttribute('href')),`/cluster.php?tab=${timelineMode}&id=7`);
      markers()[1].fire('click');assert.ok($('.leaflet-popup').textContent.includes('Another site'));
      assert.match($('.leaflet-popup a').getAttribute('href'),/#cluster\/8/);
    }finally{canvas.remove();}
  }
});

test('PHP dashboard pin popup shows the site summary and a working timeline URL',async()=>{
  root.innerHTML='<div id="report-map" data-cluster-map data-clusters-url="/api/clusters.php"></div>';
  window.L=L;
  const previousFetch=globalThis.fetch;
  globalThis.fetch=async()=>({ok:true,json:async()=>({ok:true,clusters:[{...site,name:site.name+' <script>alert(1)</script>'}]})});
  try{
    new Function(await readFile(new URL('../../../public/assets/js/maps.js',import.meta.url),'utf8'))();
    await tick();
    markers()[0].fire('click');
    const popup=$('.leaflet-popup');assert.ok(popup);
    assert.ok(popup.textContent.includes(site.name));assert.ok(popup.textContent.includes(site.cluster_code));
    assert.ok(popup.textContent.includes('Healthy'));assert.equal(popup.querySelector('em').textContent,site.scientific_name);
    assert.equal(popup.querySelector('script'),null);
    const link=new URL(popup.querySelector('a').href);
    assert.equal(link.pathname,'/cluster.php');assert.equal(link.searchParams.get('id'),'7');
    assert.equal(popup.querySelector('a').textContent,'View mangrove timeline');
  }finally{$('#report-map')._mangroovesMap?.remove();globalThis.fetch=previousFetch;}
});

test('pin hover and keyboard focus show escaped summaries and Enter opens details',async()=>{
 root.innerHTML='<div id="report-map"></div>';
 const canvas=map($('#report-map'),[{...site,name:'Coast <script>bad()</script>'}]);
 try{
  const pin=markers()[0];pin.fire('mouseover');assert.match($('.leaflet-tooltip').textContent,/Coast/);assert.equal($('.leaflet-tooltip script'),null);
  pin.fire('mouseout');const element=pin.getElement();assert.equal(element.getAttribute('role'),'button');element.dispatchEvent(new Event('focus'));
  assert.ok($('.leaflet-tooltip'));element.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter'}));assert.ok($('.leaflet-popup'));
 }finally{canvas.remove();}
});

test('report search, list pin controls and reset preserve map functionality',async()=>{
 const queries=[];globalThis.testApi=async(path,{query})=>{queries.push(query);return {items:[row(1),row(2)],pages:1};};
 const dispose=reportMapPage(root);
 try{
  await tick();$('[name=q]').value='Avicennia';$('#map-filters').dispatchEvent(new Event('submit',{cancelable:true}));await tick();
  assert.equal(queries.at(-1).q,'Avicennia');$('#map-report-list [data-pin="2"]').click();assert.match($('.leaflet-popup').textContent,/Report #2/);
  $('#reset-map-filters').click();await tick();assert.equal(queries.at(-1).q,'');assert.equal(queries.at(-1).status,'');
  assert.equal($('#fit-reports'),null);assert.equal(markers().length,2);assert.match($('#map-results-label').textContent,/2/);
 }finally{dispose();}
});
