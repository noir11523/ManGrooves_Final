import {phpViews} from '../../scripts/php-views.js';
// DOM unit tests: actual forms and events, with network/map adapters stubbed.
// These do not replace visual browser/device testing.
import test from 'node:test';
import {resolvedAddress} from '../src/report-address.js';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import {JSDOM} from 'jsdom';
import {indexedDB} from 'fake-indexeddb';
globalThis.indexedDB = indexedDB;
import {classify, updateCriterion} from '../../functions/api/core/domain.js';
import catalog from '../../functions/api/data/observation-photos.json' with {type:'json'};
import {photoCredits,withPhotoCredits} from '../../functions/api/core/reference-photos.js';

const reference = JSON.parse(await readFile(new URL('../../data/reference.json', import.meta.url), 'utf8'));
const dom = new JSDOM('<main id="page"></main><div id="toast" hidden></div><dialog id="confirm"><h2 id="confirm-title"></h2><p id="confirm-body"></p></dialog>', {url: 'http://localhost:5002/#submit'});
dom.window.document.body.insertAdjacentHTML('beforeend', phpViews());
for (const key of ['window', 'document', 'location', 'navigator', 'FormData', 'File', 'FileReader', 'Event']) {
  Object.defineProperty(globalThis, key, {value: dom.window[key], configurable: true});
}
dom.window.HTMLElement.prototype.scrollIntoView = () => {};
dom.window.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
dom.window.HTMLDialogElement.prototype.close = function () { this.open = false; this.dispatchEvent(new Event('close')); };
URL.createObjectURL = () => 'blob:test-photo'; URL.revokeObjectURL = () => {};
let gps, gpsFail;
Object.defineProperty(navigator, 'geolocation', {value: {watchPosition(callback,error) { gps = callback; gpsFail=error; return 1; }, clearWatch() {}}});
const bundle = await build({stdin: {contents: 'export * from "./report-form.js"; export * from "./admin.js"; export * from "./auth-pages.js"; export * from "./account-admin.js"; export {toast} from "./ui.js";',
  resolveDir: fileURLToPath(new URL('../src/', import.meta.url))}, bundle: true, write: false, format: 'esm', platform: 'node', plugins: [{name: 'adapters', setup(b) {
    b.onResolve({filter: /client\.js$/}, () => ({path: 'client', namespace: 'stub'}));
    b.onResolve({filter: /^leaflet$/}, () => ({path: 'map', namespace: 'stub'}));
    b.onLoad({filter: /.*/, namespace: 'stub'}, ({path}) => ({contents: path === 'client'
      ? 'export const api = (...args) => args[0]==="check-report-photos.php" ? (globalThis.testPhotoApi?.(...args) ?? Promise.resolve({ok:true})) : globalThis.testApi(...args); export const login = (...args) => globalThis.testLogin(...args); export const friendly = e => e.message; export const apiUrl = p => p;'
      : `const layer = (point) => ({point,events:{},on(k,f){this.events[k]=f;return this},getLatLng(){return {lat:this.point[0],lng:this.point[1]}},addTo(){return this},setLatLng(p){this.point=p;return this},setRadius(){return this},getBounds(){return []},remove(){}});
         export default {map(){return globalThis.testMap={events:{},distance(a,b){return Math.hypot(a[0]-b[0],a[1]-b[1])*111000},getCenter(){return {lat:10.29,lng:123.89}},setView(point){this.center=point;return this},fitBounds(){return this},remove(){},on(k,f){this.events[k]=f;return this}}},
         tileLayer:layer,circle:layer,marker:p=>(globalThis.testMarker=layer(p)),divIcon:o=>o};` }));
  }}]});
const ui = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`);
const $ = selector => document.querySelector(selector);
const tick = () => new Promise(resolve => setImmediate(resolve));
const change = element => element.dispatchEvent(new Event('change', {bubbles: true}));
const set = (name, value) => { if(name==='barangay_id'&&$('[data-address-barangay]')) { if($('[data-address-city]')){const city=$('[data-address-city]');city.value=city.options[1].value;change(city);}const input=$('[data-address-barangay]');input.value=value;change(input);set('phone','09171234567');set('street_sitio','Test Street');return; } const input = $(`[name=${name}]`); input.value = value; change(input); };
const submit = () => { const form = $('#report-form'); return form.onsubmit({preventDefault() {}, submitter: $('#next')}); };
const finishCategories = async () => { for(const c of reference.criteria)if(!(ui.reportDraft.observations[c.code]?.length))$(`[name=obs_${c.code}][value="${c.options.find(o=>o.code==='none_of_the_above'||o.code==='no_animals')?.id??c.options[0].id}"]`).click();for(let i=0;i<reference.criteria.length+3&&ui.reportDraft.step===2;i++)await submit(); };
const closeConfirm = answer => { const dialog = $('#confirm'); dialog.returnValue = answer; dialog.open = false; dialog.dispatchEvent(new Event('close')); };

test('coverage blocks Details and Location, survives photo work and recovers after moving the pin',async()=>{
  let allowed=false,offline=false;
  globalThis.testApi=async(path,{query}={})=>{
    if(path==='report-form.php')return {criteria:[],clusters:[],location:{monitoring_coverage:{mode:'cities',cities:['Cebu City']}}};
    if(query.q)return {places:[{label:'Cebu City coast',latitude:10.28,longitude:123.88}]};
    assert.equal(query.report_coverage,'1');
    if(offline)throw Error('Offline');
    return {places:[{label:'Coastal barangay'}],monitoring_coverage:{allowed,message:'Choose a location in Cebu City.'}};
  };
  ui.reportDraft.reset();Object.assign(ui.reportDraft,{dirty:true,step:0,owner:undefined,
    photo:new File(['overview'],'one.jpg',{type:'image/jpeg'}),closeupPhoto:new File(['closeup'],'two.jpg',{type:'image/jpeg'}),
    fields:{latitude:10.33,longitude:123.94,location_source:'manual',sitio_name:'Mandaue coast',observed_alive_count:'4'}});
  resolvedAddress(ui.reportDraft.fields);
  const dispose=await ui.reportWizard($('#page'),{});await tick();
  try{
    assert.equal($('#next').disabled,true);assert.match($('#step-body').textContent,/Choose a location in Cebu City/);
    const extra=$('#extra-photos');assert.equal(extra.multiple,true);
    Object.defineProperty(extra,'files',{configurable:true,value:[new File(['extra-a'],'a.jpg',{type:'image/jpeg'}),new File(['extra-b'],'b.jpg',{type:'image/jpeg'})]});change(extra);
    for(let i=0;i<100&&ui.reportDraft.extraPhotos.length<2;i++)await new Promise(r=>setTimeout(r,10));
    assert.equal(ui.reportDraft.extraPhotos.length,2);assert.equal($('#next').disabled,true);
    await submit();assert.equal(ui.reportDraft.step,0);
    assert.equal([...$('#step-body').querySelectorAll('button')].some(b=>b.textContent==='Change location'),false);
    assert.equal($('#place-search').closest('.field').hidden,false);
    assert.equal($('#place-search').closest('.field').parentElement.hidden,false);
    const search=$('#place-search');search.value='Cebu';search.dispatchEvent(new Event('input',{bubbles:true}));
    await new Promise(r=>setTimeout(r,380));allowed=true;$('.place-result').click();await tick();
    assert.equal($('#next').disabled,false);await submit();await tick();
    assert.equal(ui.reportDraft.step,1);assert.equal($('#retry-address'),null);
    allowed=true;globalThis.testMarker.setLatLng([10.28,123.88]);globalThis.testMarker.events.dragend();
    assert.equal($('#next').disabled,true);await new Promise(r=>setTimeout(r,300));await tick();
    assert.equal($('#next').disabled,false);
    offline=true;globalThis.testMarker.setLatLng([10.281,123.881]);globalThis.testMarker.events.dragend();
    await new Promise(r=>setTimeout(r,300));await tick();assert.equal($('#next').disabled,true);
    offline=false;testMap.events.click({latlng:{lat:10.28,lng:123.88}});await new Promise(r=>setTimeout(r,300));await tick();assert.equal($('#next').disabled,false);
    $('#previous').click();await tick();await tick();assert.equal($('#next').disabled,false);
    assert.equal(ui.reportDraft.extraPhotos.length,2);assert.equal(ui.reportDraft.photo.name,'one.jpg');
  }finally{dispose();ui.reportDraft.reset();}
});

test('coverage permits fresh Details to reach Location to choose the first pin',async()=>{
  globalThis.testApi=async()=>({criteria:[],clusters:[],location:{monitoring_coverage:{mode:'cities',cities:['Cebu City']}}});
  ui.reportDraft.reset();Object.assign(ui.reportDraft,{dirty:true,step:0,owner:undefined,
    photo:new File(['overview'],'one.jpg',{type:'image/jpeg'}),closeupPhoto:new File(['closeup'],'two.jpg',{type:'image/jpeg'}),fields:{observed_alive_count:'4'}});
  const dispose=await ui.reportWizard($('#page'),{});
  try{assert.equal($('#next').disabled,false);await submit();assert.equal(ui.reportDraft.step,1);assert.equal($('#next').disabled,true);}
  finally{dispose();ui.reportDraft.reset();}
});

test('delete user identifies the account, supports cancel/retry and refreshes without exposing self deletion',async()=>{
 let removed=false,fail=false;const writes=[];
 globalThis.testApi=async(path,{body}={})=>{
  assert.equal(path,'users.php');if(body){writes.push(body);if(fail)throw Error('Could not delete user.');removed=true;return {message:'User deleted. Existing reports and review history are kept.'};}
  const self={id:1,full_name:'Administrator',email:'admin@example.test',role:'system_admin',status:'active',can_delete:false};
  return {items:[self,...(removed?[]:[{id:2,full_name:'Test Guardian',email:'guardian@example.test',role:'guardian',status:'inactive',can_delete:true}])],page:1,pages:1,total:removed?1:2};
 };
 await ui.adminPage($('#page'),'users',{});assert.equal(document.querySelectorAll('.delete-user').length,1);
 let action=$('.delete-user').onclick();await tick();assert.match($('#confirm-body').textContent,/guardian@example.test/);assert.match($('#confirm-body').textContent,/reports and review history are kept/);closeConfirm('cancel');await action;assert.equal(writes.length,0);
 fail=true;action=$('.delete-user').onclick();await tick();closeConfirm('confirm');await action;assert.equal($('.delete-user').disabled,false);assert.match($('#toast').textContent,/Could not delete/);
 fail=false;action=$('.delete-user').onclick();await tick();closeConfirm('confirm');await action;assert.deepEqual(writes.at(-1),{action:'delete',id:2,confirm_email:'guardian@example.test'});assert.equal($('.delete-user'),null);
});

test('species editor uses local-first names and deletion requires confirmation, preserves errors and refreshes',async()=>{
  let species=[{...reference.species[0]}],fail=false;const writes=[];
  globalThis.testApi=async(path,{body}={})=>{
    if(body){writes.push(body);if(fail)throw new Error('Please try again.');species=[];return {message:'Species deleted. Existing reports are kept.'};}
    return {species};
  };
  await ui.adminPage($('#page'),'species',{});$('.edit-item').click();
  assert.deepEqual([...$('#admin-editor').querySelectorAll('input')].slice(0,3).map(i=>i.name),['local_name','common_name','scientific_name']);
  $('[name=local_name]').value='Unsaved local name';
  let deleting=$('.delete-item').onclick();await tick();
  assert.match($('#confirm-body').textContent,/Existing reports are kept/);
  closeConfirm('cancel');await deleting;assert.equal(writes.length,0);
  assert.equal($('#admin-editor').open,true);assert.equal($('[name=local_name]').value,'Unsaved local name');
  fail=true;deleting=$('.delete-item').onclick();await tick();closeConfirm('confirm');await deleting;
  assert.match($('#admin-editor .error').textContent,/try again/);assert.equal($('#admin-editor').open,true);
  fail=false;deleting=$('.delete-item').onclick();await tick();closeConfirm('confirm');await deleting;
  assert.deepEqual(writes.at(-1),{id:reference.species[0].id,action:'delete'});
  assert.equal($('.edit-item'),null);$('#add').click();assert.equal($('.delete-item'),null);
  $('#admin-editor').close();
});

test('compact photos reject renamed copies and a new site accepts an unknown count',async()=>{
 globalThis.testApi=async path=>path==='report-form.php'?{criteria:[],clusters:[{id:10,name:'Nursery',sitio_name:'Boardwalk',center_lat:10.2833,center_lng:123.8833}],location:{}}:{places:[]};
 ui.reportDraft.reset();const dispose=await ui.reportWizard($('#page'),{},{id:'photo-ui-'+Date.now()});
 const waitFor=async check=>{for(let i=0;i<100&&!check();i++)await new Promise(r=>setTimeout(r,10));assert.ok(check());};
 const choose=(name,files)=>{const input=$(name);Object.defineProperty(input,'files',{configurable:true,value:files});change(input);};
 const photo=(bytes,name)=>new File([bytes],name,{type:'image/jpeg'});
 try{
  assert.equal($('#extra-photo-menu'),null);let galleryOpened=false;$('#extra-photos').click=()=>galleryOpened=true;$('#add-photos').click();assert.equal(galleryOpened,true);assert.equal($('#extra-camera'),null);
  choose('[name=photo]',[photo('overview contents','one.jpg')]);await waitFor(()=>ui.reportDraft.photo);
  choose('[name=closeup_photo]',[photo('overview contents','renamed.jpg')]);await waitFor(()=>$('#report-form .error').textContent.includes('Already selected'));
  assert.equal(ui.reportDraft.closeupPhoto,null);
  choose('[name=closeup_photo]',[photo('close-up contents','two.jpg')]);await waitFor(()=>ui.reportDraft.closeupPhoto);
  assert.equal($('#report-form .error').textContent,'');
  choose('#extra-photos',[photo('close-up contents','extra.jpg')]);await waitFor(()=>$('#report-form .error').textContent.includes('Already selected'));
  assert.equal(ui.reportDraft.extraPhotos.length,0);
  assert.equal($('#count-hint').hidden,true);$('#count-unknown').click();
  assert.equal($('#count-hint').hidden,false);assert.equal($('#count-hint').textContent,'Select a site or enter a barangay.');
  assert.equal($('[name=observed_alive_count]').disabled,true);assert.equal($('.count-row').hidden,true);
  assert.equal($('[name=cluster_id]').value,'');
  await submit();assert.equal(ui.reportDraft.step,0);assert.match($('#report-form .error').textContent,/enter a barangay first/);
  set('place_query','Pakigne, Minglanilla, Cebu');
  await submit();assert.equal(ui.reportDraft.step,1);
  $('#previous').click();await tick();set('cluster_id','10');await tick();
  assert.equal($('#count-unknown').checked,true);await submit();assert.equal(ui.reportDraft.step,1);
 }finally{dispose();ui.reportDraft.reset();}
});

test('earlier-report photos fail in Details immediately; offline checks can retry without losing the draft',async()=>{
 globalThis.testApi=async()=>({criteria:[],clusters:[],location:{}});
 let failure='used',calls=0;
 globalThis.testPhotoApi=async(path,{body})=>{
  calls++;assert.equal(path,'check-report-photos.php');assert.ok(JSON.parse(body.get('payload')).submission_token);
  if(failure==='used')throw Object.assign(new Error('This photo was used in an earlier report. Choose a new photo from this visit.'),{code:'photo_already_submitted',photo_indices:[0]});
  if(failure==='offline')throw new Error('Check your connection and try again.');
  return {ok:true};
 };
 ui.reportDraft.reset();const dispose=await ui.reportWizard($('#page'),{},{id:'preflight-'+Date.now()});
 const wait=async predicate=>{for(let i=0;i<100&&!predicate();i++)await new Promise(r=>setTimeout(r,10));assert.ok(predicate());};
 const choose=()=>{const input=$('[name=photo]');Object.defineProperty(input,'files',{configurable:true,value:[new File(['new bytes'],'photo.jpg',{type:'image/jpeg'})]});change(input);};
 try{
  set('guardian_remarks','Keep my notes');choose();await wait(()=>$('.error').textContent==='Already used in a previous report. Choose a different photo.');
  assert.equal(ui.reportDraft.step,0);assert.equal(ui.reportDraft.photo,null);assert.equal($('.error').textContent,'Already used in a previous report. Choose a different photo.');
  failure='offline';choose();await wait(()=>$('.error').textContent.includes('connection'));assert.equal(ui.reportDraft.photo,null);
  failure='';choose();await wait(()=>ui.reportDraft.photo);assert.equal($('.error').textContent,'');
  assert.equal(ui.reportDraft.fields.guardian_remarks,'Keep my notes');assert.equal($('#next').disabled,false);assert.equal(calls,3);
 }finally{dispose();ui.reportDraft.reset();delete globalThis.testPhotoApi;}
});

test('a late photo conflict returns Review to Details while preserving every answer',async()=>{
 globalThis.testApi=async path=>{
  if(path==='report-form.php')return {criteria:[],clusters:[],location:{}};
  if(path==='submit-report.php')throw Object.assign(new Error('This photo was used in an earlier report. Choose a new photo from this visit.'),{code:'photo_already_submitted',photo_indices:[1]});
  return {};
 };
 ui.reportDraft.reset();Object.assign(ui.reportDraft,{owner:undefined,dirty:true,step:3,preview:{classification:{status:'Unknown'}},
  photo:new File(['one'],'one.jpg',{type:'image/jpeg'}),closeupPhoto:new File(['two'],'two.jpg',{type:'image/jpeg'}),
  fields:{sitio_name:'Coast',latitude:10.28,longitude:123.88,location_source:'manual',guardian_remarks:'Keep notes',root_type:'Prop roots'},observations:{roots:[11]}});
  resolvedAddress(ui.reportDraft.fields);
 const dispose=await ui.reportWizard($('#page'),{});
 try{
  $('#field-confirm').click();const sending=submit();await tick();closeConfirm('confirm');await sending;
  assert.equal(ui.reportDraft.step,0);assert.equal($('.error').textContent,'Already used in a previous report. Choose a different photo.');
  assert.equal(ui.reportDraft.fields.sitio_name,'Coast');assert.equal(ui.reportDraft.fields.latitude,10.28);
  assert.equal(ui.reportDraft.fields.guardian_remarks,'Keep notes');assert.deepEqual(ui.reportDraft.observations,{roots:[11]});
  assert.equal(ui.reportDraft.photo.name,'one.jpg');assert.equal(ui.reportDraft.closeupPhoto.name,'two.jpg');
 }finally{dispose();ui.reportDraft.reset();}
});

test('observation choices select in one tap without a guide or enlarge control',async()=>{
 globalThis.testApi=async()=>({criteria:reference.criteria,clusters:[],location:{},traits:{root_type:[],leaf_shape:[],bark_texture:[]}});
 ui.reportDraft.reset();Object.assign(ui.reportDraft,{dirty:true,step:2,owner:undefined,fields:{sitio_name:'Test coast',latitude:10.28,longitude:123.88,location_source:'manual'}});resolvedAddress(ui.reportDraft.fields);
 const animalOption=reference.criteria.find(c=>c.code==='bio_indicators').options[0];
 const noAnimalsOption=reference.criteria.find(c=>c.code==='negative_signs').options.find(o=>o.code==='no_animals');
 ui.reportDraft.observations={bio_indicators:[animalOption.id],negative_signs:[noAnimalsOption.id]};
 const dispose=await ui.reportWizard($('#page'),{});
 try{
  assert.equal($('.guide'),null);assert.equal($('.choice-preview'),null);
  assert.deepEqual(ui.reportDraft.observations.bio_indicators,[animalOption.id]);
  assert.deepEqual(ui.reportDraft.observations.negative_signs,[]);
  const choice=$('.choice'),input=choice.querySelector('input');choice.querySelector('span').click();
  assert.equal(input.checked,true);assert.equal($('dialog[open]'),null);
  assert.ok(Object.values(ui.reportDraft.observations).some(ids=>ids.includes(Number(input.value))));
  choice.querySelector('.choice-picture').click();assert.ok($('.observation-preview').open);
  assert.equal($('.observation-preview h2').textContent,choice.querySelector('span').textContent);
  const selected=choice.querySelector('input').checked;
  $('.observation-preview [aria-label="Zoom in"]').click();
  assert.match($('.viewer-frame img').style.transform,/scale\(2\)/);
  $('.observation-preview [aria-label="Fit photo"]').click();
  assert.match($('.viewer-frame img').style.transform,/scale\(1\)/);
  assert.equal(choice.querySelector('input').checked,selected);
  $('.observation-preview').close();assert.equal($('.observation-preview'),null);
  const animal=$('[name=obs_bio_indicators]');const none=$('[name=obs_negative_signs][data-code=no_animals]');
  none.checked=true;change(none);animal.checked=true;change(animal);assert.equal(none.checked,false);
  const mosquitoes=$('[name=obs_negative_signs][data-code=mosquitoes]');mosquitoes.checked=true;change(mosquitoes);assert.equal(animal.checked,true);
 }finally{dispose();ui.reportDraft.reset();}
});

test('individual real photos and text-only answers preview and select without inline credits or lost deselection',async()=>{
 const traits=Object.fromEntries(Object.entries(catalog.traits).map(([key,values])=>[key,Object.keys(values)]));
 globalThis.testApi=async()=>({criteria:reference.criteria.map(withPhotoCredits),traits,trait_images:catalog.traits,photo_credits:photoCredits,clusters:[],location:{}});
 ui.reportDraft.reset();Object.assign(ui.reportDraft,{dirty:true,step:2,owner:undefined,fields:{sitio_name:'Test coast',latitude:10.28,longitude:123.88,location_source:'manual'}});resolvedAddress(ui.reportDraft.fields);
 const dispose=await ui.reportWizard($('#page'),{});
 try{
  const choice=$('[name=obs_leaf_color]').closest('.choice'), input=choice.querySelector('input'),preview=choice.querySelector('.choice-picture');
  assert.match(preview.querySelector('img').src,/observations\/v2-drive-avicennia_marina-leaf_01\.jpg/);
  assert.equal(preview.querySelector('img').loading,'lazy');
  assert.equal(choice.querySelector('.photo-credit'),null);
  assert.ok([...choice.children].indexOf(input)>[...choice.children].indexOf(choice.querySelector('span')));
  preview.click();assert.equal(input.checked,false);
  assert.equal($('.observation-preview .actions button:last-child').textContent,'Select');
  $('.observation-preview .actions button:last-child').click();assert.equal(input.checked,true);
  preview.click();assert.equal($('.observation-preview .actions button:last-child').textContent,'Deselect');
  $('.observation-preview .actions button:last-child').click();assert.equal(input.checked,false);
  assert.deepEqual(ui.reportDraft.observations.leaf_color,[]);
  input.click();assert.equal(input.checked,true);
  input.click();assert.equal(input.checked,false);
  assert.deepEqual(ui.reportDraft.observations.leaf_color,[]);
  const special=$('[data-code=unknown]').closest('.choice');
  assert.equal(special.querySelector('img'),null);assert.ok(special.classList.contains('choice-text-only'));
  const trait=$('[name=root_type]'),card=trait.closest('.choice');
  assert.equal(card.querySelector('.photo-credit'),null);assert.match(card.querySelector('img').src,/observations\/v2-drive/);
  card.querySelector('.choice-picture').click();$('.observation-preview .actions button:last-child').click();
  assert.equal(ui.reportDraft.fields.root_type,trait.value);
  card.querySelector('.choice-picture').click();$('.observation-preview .actions button:last-child').click();
  assert.equal(ui.reportDraft.fields.root_type,'');
  trait.click();assert.equal(ui.reportDraft.fields.root_type,trait.value);
  trait.click();assert.equal(ui.reportDraft.fields.root_type,'');
  const broken=$('[name=obs_pests]').closest('.choice');broken.querySelector('img').dispatchEvent(new Event('error'));
  assert.equal(broken.querySelector('.choice-picture'),null);assert.match(broken.textContent,/Photo unavailable/);
  broken.querySelector('input').click();assert.equal(broken.querySelector('input').checked,true);
 }finally{dispose();ui.reportDraft.reset();}
});

test('saved sites never auto-link observations; only an explicit request starts a follow-up',async()=>{
 const clusters=[{id:10,name:'Coastal nursery',sitio_name:'Nursery boardwalk',center_lat:10.2833,center_lng:123.8833}];
 const traits=Object.fromEntries(['root_type','leaf_shape','bark_texture'].map(k=>[k,[reference.species[0][k]]]));
 globalThis.testApi=async(path,{query}={})=>{
  if(path==='report-form.php')return {criteria:reference.criteria,clusters,traits,location:{}};
  if(path==='previous-reports.php')return {reports:[{id:9,report_code:'Report #1',health:'Healthy'}]};
  return {places:[]};
 };
 const owner='site-test-'+Date.now();ui.reportDraft.reset();let dispose=await ui.reportWizard($('#page'),{}, {id:owner});
 try {
  assert.equal($('[name=photo]').hasAttribute('capture'),false);assert.equal($('#camera-photo').getAttribute('capture'),'environment');
  let camera=0,gallery=0;Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia:async()=>{camera++;throw Object.assign(new Error(),{name:'NotFoundError'});}}});$('[name=photo]').click=()=>gallery++;
  $('#take-photo').click();$('#choose-photo').click();assert.equal(camera,1);assert.equal(gallery,1);await tick();
  set('cluster_id','10');await tick();assert.equal($('[name=sitio_name]').value,'Nursery boardwalk');
  assert.equal(ui.reportDraft.fields.latitude,10.2833);assert.equal(ui.reportDraft.followup,false);assert.equal(ui.reportDraft.fields.parent_report_id,'');assert.equal($('#followup-options').hidden,true);
 } finally {dispose();ui.reportDraft.reset();}
 dispose=await ui.reportWizard($('#page'),{parent:'9',cluster:'10'},{id:owner+'-followup'});
 try {
  await tick();assert.equal(ui.reportDraft.followup,true);assert.equal(ui.reportDraft.fields.parent_report_id,'9');
  assert.equal($('[name=cluster_id]').disabled,true);assert.equal(ui.reportDraft.photo,null);assert.equal(ui.reportDraft.closeupPhoto,null);
 } finally {dispose();ui.reportDraft.reset();clearTimeout(ui.toast.timer);}
});

test('follow-up retry preserves the requested parent, including an unavailable request',async()=>{
 let attempts=0, available=false;
 globalThis.testApi=async path=>{
  if(path==='report-form.php')return {criteria:[],clusters:[{id:10,name:'Nursery',sitio_name:'Boardwalk',center_lat:10.2833,center_lng:123.8833}],location:{}};
  if(path==='previous-reports.php'){
   if(++attempts===1)throw new Error('Connection interrupted');
   return {reports:available?[{id:9,report_code:'Report #1',health:'Healthy'}]:[{id:12,report_code:'Report #2',health:'Healthy'}]};
  }
  return {places:[]};
 };
 ui.reportDraft.reset();let dispose=await ui.reportWizard($('#page'),{parent:'9',cluster:'10'},{id:'retry-'+Date.now()});
 try{
  assert.equal(String(ui.reportDraft.fields.parent_report_id),'9');assert.equal($('#next').disabled,true);
  $('#followup-options button').click();await tick();
  assert.equal(attempts,2);assert.equal(String(ui.reportDraft.fields.parent_report_id),'9');
  assert.equal($('#next').disabled,true);assert.match($('#followup-options').textContent,/no longer available/);
  available=true;$('#followup-options button').click();await tick();
  assert.equal(attempts,3);assert.equal(String(ui.reportDraft.fields.parent_report_id),'9');
  assert.equal($('#next').disabled,false);assert.equal(ui.reportDraft.followup,true);
 }finally{dispose();ui.reportDraft.reset();}
});

test('follow-up pin cannot leave its site or lose its original report',async()=>{
 globalThis.testApi=async path=>path==='report-form.php'?{criteria:[],clusters:[{id:10,name:'Nursery',sitio_name:'Boardwalk',center_lat:10.2833,center_lng:123.8833,radius_meters:100}],location:{}}:{places:[]};
 ui.reportDraft.reset();Object.assign(ui.reportDraft,{dirty:true,step:1,owner:undefined,followup:true,fields:{cluster_id:'10',parent_report_id:'9',sitio_name:'Boardwalk',latitude:10.2833,longitude:123.8833,location_source:'manual'}});
 const dispose=await ui.reportWizard($('#page'),{});
 try{
  globalThis.testMarker.setLatLng([10.30,123.90]);globalThis.testMarker.events.dragend();
  assert.equal(ui.reportDraft.fields.cluster_id,'10');assert.equal(ui.reportDraft.fields.parent_report_id,'9');
  assert.equal(ui.reportDraft.fields.latitude,10.2833);assert.equal(ui.reportDraft.fields.sitio_name,'Boardwalk');
  assert.deepEqual(globalThis.testMarker.point,[10.2833,123.8833]);assert.match($('#location-status').textContent,/follow-up.*site/i);
 }finally{dispose();ui.reportDraft.reset();}
});

test('an unavailable follow-up site keeps its parent and blocks submission',async()=>{
 globalThis.testApi=async()=>({criteria:[],clusters:[],location:{}});
 ui.reportDraft.reset();const dispose=await ui.reportWizard($('#page'),{parent:'9',cluster:'10'},{id:'archived-'+Date.now()});
 try{
  assert.equal(ui.reportDraft.fields.parent_report_id,'9');assert.equal(ui.reportDraft.fields.cluster_id,'10');
  assert.equal($('[name=cluster_id]').disabled,true);assert.equal($('#next').disabled,true);
  assert.match($('#followup-options').textContent,/site is unavailable/);
 }finally{dispose();ui.reportDraft.reset();}
});

test('dragged new-report pin refreshes the name, clears a distant site and ignores an older reverse lookup',async()=>{
 let lookups=[];
 globalThis.testApi=async path=>path==='report-form.php'?{criteria:[],clusters:[{id:10,center_lat:10.2833,center_lng:123.8833,radius_meters:100}],location:{}}:new Promise(resolve=>lookups.push(resolve));
 ui.reportDraft.reset();Object.assign(ui.reportDraft,{dirty:true,step:1,owner:undefined,fields:{cluster_id:'10',sitio_name:'Old site',latitude:10.2833,longitude:123.8833,location_source:'manual'}});
 const dispose=await ui.reportWizard($('#page'),{});
 try {
  lookups=[];
  globalThis.testMarker.setLatLng([10.29,123.89]);globalThis.testMarker.events.dragend();
  assert.equal(ui.reportDraft.fields.cluster_id,'');assert.equal(ui.reportDraft.followup,false);assert.equal(ui.reportDraft.fields.sitio_name,'');assert.equal($('#next').disabled,true);
  await new Promise(r=>setTimeout(r,280));
  globalThis.testMarker.setLatLng([10.30,123.90]);globalThis.testMarker.events.dragend();
  await new Promise(r=>setTimeout(r,280));
  lookups[1]({places:[{label:'New shoreline'}],barangay:{name:'Parian',city_municipality:'Cebu City'}});await tick();assert.equal(ui.reportDraft.fields.sitio_name,'New shoreline');assert.match($('#report-barangay').textContent,/Parian/);
  lookups[0]({places:[{label:'Older shoreline'}]});await tick();assert.equal(ui.reportDraft.fields.sitio_name,'New shoreline');
 }finally{dispose();ui.reportDraft.reset();}
});

test('GPS refresh uses the final fix and replaces the prior pin name',async()=>{
 const lookups=[];
 globalThis.testApi=async(path,{query}={})=>path==='report-form.php'?{criteria:[],clusters:[],location:{}}:new Promise(resolve=>lookups.push({query,resolve}));
 ui.reportDraft.reset();Object.assign(ui.reportDraft,{dirty:true,step:1,owner:undefined,fields:{sitio_name:'Old landmark',latitude:10.268,longitude:123.873,location_source:'manual'}});
 const dispose=await ui.reportWizard($('#page'),{});
 try {
  $('#gps').click();gps({coords:{latitude:10.272,longitude:123.866,accuracy:83},timestamp:Date.now()});
  assert.equal($('#place-search').value,'');assert.equal($('#next').disabled,true);assert.equal($('#selected-address'),null);await new Promise(r=>setTimeout(r,280));
  gps({coords:{latitude:10.273,longitude:123.866,accuracy:8},timestamp:Date.now()});await new Promise(r=>setTimeout(r,280));
  const last=lookups.at(-1);assert.equal(last.query.latitude,10.273);
  last.resolve({places:[{label:'Cogon Pardo, Cebu City'}],barangay:{name:'Cogon Pardo',city_municipality:'Cebu City'}});await tick();
  for(const lookup of lookups.slice(0,-1))lookup.resolve({places:[{label:'Outdated address'}]});await tick();
  assert.equal($('#place-search').value,'Cogon Pardo, Cebu City');assert.match($('#report-barangay').textContent,/Cogon Pardo/);
  assert.equal(Number(ui.reportDraft.fields.latitude),10.273);assert.equal(ui.reportDraft.fields.location_source,'gps');assert.equal($('#gps').disabled,false);
  $('#gps').click();gps({coords:{latitude:10.274,longitude:123.866,accuracy:8},timestamp:Date.now()});await new Promise(r=>setTimeout(r,280));
  $('#place-search').value='Another landmark';$('#place-search').dispatchEvent(new Event('input',{bubbles:true}));
  await new Promise(r=>setTimeout(r,280));
  const pendingAddress=lookups.at(-1);assert.equal(pendingAddress.query.latitude,10.274);
  pendingAddress.resolve({places:[{label:'Updated pin address'}],barangay:{name:'Cogon Pardo',city_municipality:'Cebu City'}});await tick();
  assert.equal($('#place-search').value,'Another landmark');assert.equal(ui.reportDraft.fields.sitio_name,'Another landmark');
 }finally{dispose();ui.reportDraft.reset();}
});

test('site catalog filters and saves through the admin editor without publishing pending sites',async()=>{
 const sites=[{id:10,name:'Coastal nursery',sitio_name:'Boardwalk',barangay_name:'Inayawan',barangay_id:1,center_lat:10.2833,center_lng:123.8833,radius_meters:100,active:1,version:'v1'},{id:11,name:'Old site',active:0,center_lat:10.28,center_lng:123.88},{id:12,name:'Personal pending',sitio_name:'Pending shore',barangay_name:'Inayawan',barangay_id:1,center_lat:10.28,center_lng:123.88,radius_meters:75,active:1,visibility:'personal',verified_count:0}];let saved;
 globalThis.testApi=async(path,{body}={})=>{assert.equal(path,'sites.php');if(body){saved=body;return {message:'Saved'};}return {sites,barangays:reference.barangays};};
 const dispose=await ui.adminPage($('#page'),'species',{tab:'sites'});
 try {
  const filters=$('.list-filters');filters.querySelector('[name=state]').value='active';filters.dispatchEvent(new Event('submit',{cancelable:true}));
  assert.equal(document.querySelectorAll('tbody tr:not([hidden])').length,2);
  assert.equal($('.approve-site'),null);assert.equal($('[data-id="12"] [data-label="Status"]').textContent,'Awaiting report verification');
  assert.equal($('#page').textContent.includes('Add to site list'),false);
  $('.edit-site').click();const dialog=$('#admin-editor');dialog.querySelector('[name=name]').value='Renamed nursery';
  const form=dialog.querySelector('form');await form.onsubmit({preventDefault(){},target:form,submitter:form.querySelector('[type=submit]')});await tick();
  assert.equal(saved.name,'Renamed nursery');assert.equal(saved.version,'v1');assert.ok($('#add-site'));assert.equal($('#add'),null);
 }finally{dispose?.();clearTimeout(ui.toast.timer);}
});

test('site editor waits for the current pin address and supports retry without coordinate placeholders',async()=>{
 const lookups=[],writes=[];
 globalThis.testApi=async(path,{body}={})=>{
  if(path==='places.php')return new Promise(resolve=>lookups.push(resolve));
  if(body){writes.push(body);return {message:'Saved'};}
  return {sites:[],barangays:reference.barangays};
 };
 const dispose=await ui.adminPage($('#page'),'species',{tab:'sites'});
 try {
  $('#add-site').click();const dialog=$('#admin-editor'),button=dialog.querySelector('[type=submit]'),input=dialog.querySelector('[name=sitio_name]');
  const pin=(lat,lng)=>testMap.events.click({latlng:{lat,lng}});
  pin(10.29,123.89);assert.equal(button.disabled,true);assert.equal(input.value,'');assert.match($('#site-pin-status').textContent,/Finding/);
  pin(10.30,123.90);lookups[0]({places:[{label:'Old address'}]});await tick();assert.equal(input.value,'');assert.equal(button.disabled,true);
  lookups[1]({places:[]});await tick();assert.match($('#site-pin-status').textContent,/Retry/);assert.equal(button.disabled,true);
  const retry=$('#site-pin-status').nextElementSibling;assert.equal(retry.hidden,false);retry.click();
  lookups[2]({places:[{label:'Parian, Cebu City, Cebu'}],barangay:reference.barangays[0]});await tick();
  assert.equal(input.value,'Parian, Cebu City, Cebu');assert.equal(button.disabled,false);assert.equal(retry.hidden,true);
  dialog.querySelector('[name=name]').value='Coastal survey';
  const form=dialog.querySelector('form');await form.onsubmit({preventDefault(){},target:form});
  assert.equal(writes.length,1);assert.equal(writes[0].sitio_name,'Parian, Cebu City, Cebu');assert.equal(writes[0].center_lat,'10.3000000');
 }finally{dispose?.();clearTimeout(ui.toast.timer);}
});

test('location buttons support automatic capture, approximate fallback, retry and keyboard manual selection',async()=>{
  const originalFetch=globalThis.fetch;
  globalThis.fetch=async()=>({ok:true,json:async()=>({latitude:10.3,longitude:123.9,accuracy:20})});
  globalThis.testApi=async path=>path==='report-form.php'
    ? {criteria:reference.criteria,clusters:[],species:[],location:{barangay:reference.barangays[0]}}
    : {places:[]};
  ui.reportDraft.reset();Object.assign(ui.reportDraft,{dirty:true,step:1,owner:undefined,fields:{location_source:''}});
  const dispose=await ui.reportWizard($('#page'),{});
  try {
    assert.equal($('#gps').textContent,'Finding location…');assert.equal($('#gps').disabled,true);
    assert.equal($('#manual-pin').disabled,false);
    gpsFail({code:1});await tick();
    assert.equal($('#gps').textContent,'Try again');assert.equal($('#gps').disabled,false);
    assert.equal(ui.reportDraft.fields.location_source,'');assert.match($('#location-status').textContent,/Approximate area found/);
    $('#gps').click();assert.equal($('#gps').disabled,true);
    gps({timestamp:Date.now(),coords:{latitude:10.28,longitude:123.88,accuracy:9}});
    assert.equal($('#gps').disabled,false);assert.equal($('#gps').textContent,'Use my location');
    assert.equal(ui.reportDraft.fields.location_source,'gps');
    $('#gps').click();const late=gps;
    $('#manual-pin').click();assert.equal(document.activeElement,$('#location-map'));
    const zoomButton=document.createElement('button');$('#location-map').append(zoomButton);
    zoomButton.dispatchEvent(new window.KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));
    assert.equal(ui.reportDraft.fields.location_source,'gps');
    $('#location-map').dispatchEvent(new window.KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));
    late({timestamp:Date.now(),coords:{latitude:1,longitude:1,accuracy:1}});
    assert.equal(ui.reportDraft.fields.location_source,'manual');assert.equal(Number(ui.reportDraft.fields.latitude),10.29);
    $('#gps').click();gpsFail({code:1});await tick();
    assert.equal($('#gps').textContent,'Try again');assert.match($('#location-status').textContent,/Approximate area shown/);
    assert.equal(ui.reportDraft.fields.location_source,'manual');assert.equal(Number(ui.reportDraft.fields.latitude),10.29);
  } finally {dispose();globalThis.fetch=originalFetch;ui.reportDraft.reset();}
});

test('mobile report location omits technical copy and never calls the IP provider',async()=>{
  const originalFetch=globalThis.fetch,agent=Object.getOwnPropertyDescriptor(navigator,'userAgent');let lookups=0;
  Object.defineProperty(navigator,'userAgent',{configurable:true,value:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)'});
  globalThis.fetch=async()=>{lookups++;throw new Error('IP must not be called on mobile');};
  globalThis.testApi=async path=>path==='report-form.php'?{criteria:reference.criteria,clusters:[],species:[],location:{}}:{places:[]};
  ui.reportDraft.reset();Object.assign(ui.reportDraft,{dirty:true,step:1,owner:undefined,fields:{location_source:''}});
  const dispose=await ui.reportWizard($('#page'),{});
  try {
    assert.doesNotMatch($('#step-body').textContent,/GeoJS|We try your device/);
    gpsFail({code:1});await tick();assert.equal(lookups,0);
    assert.equal($('#gps').textContent,'Try again');assert.equal($('#manual-pin').disabled,false);
    assert.equal(ui.reportDraft.fields.location_source,'');
    $('#gps').click();gps({timestamp:Date.now(),coords:{latitude:10.28,longitude:123.88,accuracy:8}});
    assert.equal(ui.reportDraft.fields.location_source,'gps');assert.equal(lookups,0);
  } finally {
    dispose();globalThis.fetch=originalFetch;ui.reportDraft.reset();
    if(agent)Object.defineProperty(navigator,'userAgent',agent);else delete navigator.userAgent;
  }
});

test('user search resets the page, keeps filters in pagination, and routes pending accounts to approval',async()=>{
  globalThis.testApi=async(path,{query})=>{
    assert.equal(path,'users.php');assert.equal(query.role,'expert');
    return {page:2,pages:3,total:43,items:[{id:88,full_name:'Pending Reviewer',email:'pending@example.test',role:'expert',status:'pending_approval',uid:'pending-user',application_uid:'pending-user'}]};
  };
  await ui.adminPage($('#page'),'users',{page:'2',q:'coast',role:'expert'});
  assert.match($('.pagination a').href,/q=coast/);assert.match($('.pagination a').href,/role=expert/);
  assert.equal($('.user-form [name=role]'),null);assert.equal($('.user-form button'),null);
  assert.equal($('.admin-table a').getAttribute('href'),'#expert-applications?uid=pending-user');
  const form=$('.list-filters');form.querySelector('[name=q]').value='  New name  ';
  form.dispatchEvent(new Event('submit',{cancelable:true}));
  assert.equal(location.hash,'#users?q=New+name&role=expert');
  $('.clear-filters').click();assert.equal(location.hash,'#users');
});

test('staff creation is available in Users and requests credentials for expert accounts',async()=>{
  let sent;
  globalThis.testApi=async(path,{body}={})=>{
    if(body){sent=JSON.parse(body.get('payload'));return {message:'Created.'};}
    return {items:[],total:0,page:1,pages:1,barangays:[{id:1,name:'Inayawan'}]};
  };
  await ui.adminPage($('#page'),'users',{});$('#add').click();
  const dialog=$('#admin-editor'),form=dialog.querySelector('form');
  assert.equal(dialog.open,true);assert.equal(form.elements.id_photo.required,true);
  assert.deepEqual([...form.elements.role.options].map(o=>o.value),['expert']);
  assert.equal(form.elements.id_photo.required,true);assert.equal($('#staff-credential').hidden,false);
  Object.defineProperty(form.elements.id_photo,'files',{value:[new File(['image'],'id.jpg',{type:'image/jpeg'})]});
  const city=form.querySelector('[data-address-city]');city.value='Cebu City';change(city);
  for(const [key,value] of Object.entries({first_name:'Admin',last_name:'Staff',email:'staff@example.test',barangay_id:'1',password:'initialpass12',password_confirmation:'initialpass12'}))form.elements[key].value=value;
  change(form.elements.barangay_id);
  await form.onsubmit({preventDefault(){},target:form,submitter:form.querySelector('button[type=submit]')});
  assert.equal(sent.action,'create_staff');assert.equal(sent.role,'expert');assert.equal(sent.barangay_id,'1');
});

test('typed certificate signer preview reflects edits and requires save before PDF preview',async()=>{
  globalThis.testApi=async()=>({settings:{signer_name:'Saved Name',signer_title:'Coordinator',has_signature:false}});
  await ui.certificateSettingsPage($('#page'));
  assert.equal($('#preview-certificate').disabled,false);assert.equal($('#signature-preview').hidden,true);
  const input=$('[name=signer_name]');input.value='Updated Name';input.dispatchEvent(new Event('input',{bubbles:true}));
  assert.equal($('#signer-preview-name').textContent,'Updated Name');assert.equal($('#preview-certificate').disabled,true);
  assert.equal($('#typed-signature').hidden,false);
});

test('regenerated certificate QR stays valid until its own expiry and can be hidden',async t=>{
  t.mock.timers.enable({apis:['Date','setTimeout'],now:1700000000000});
  dom.window.HTMLCanvasElement.prototype.getContext=()=>({fillRect(){}});
  let duration=100;
  globalThis.testApi=async()=>({url:'https://example.test/certificate',qr:{size:1,data:[1]},expires_unix_ms:Date.now()+duration});
  $('#page').innerHTML='<article><button data-id="1">Show QR</button></article>';
  const button=$('#page button');let action=ui.certificateQr(button);closeConfirm('confirm');await action;
  assert.ok($('.certificate-share canvas'));
  t.mock.timers.tick(50);duration=200;
  action=ui.certificateQr(button);closeConfirm('confirm');await action;
  t.mock.timers.tick(50);assert.ok($('.certificate-share canvas'));
  t.mock.timers.tick(150);assert.equal($('.certificate-share canvas'),null);assert.match($('.qr-expiry').textContent,/expired/);
  $('.hide-qr').click();assert.equal($('.certificate-share'),null);
});

test('catalog filters preserve an unfinished editor and clear restores hidden records',async()=>{
  globalThis.testApi=async()=>({species:[{id:1,scientific_name:'Avicennia marina',common_name:'Grey mangrove',local_name:'Bungalon',active:1},{id:2,scientific_name:'Rhizophora',common_name:'Red mangrove',active:0}]});
  await ui.adminPage($('#page'),'species',{});
  $('.edit-item').click();$('[name=scientific_name]').value='Unsaved species';
  const form=$('.list-filters');form.querySelector('[name=q]').value='RED';form.querySelector('[name=active]').value='0';form.dispatchEvent(new Event('submit',{cancelable:true}));
  assert.equal($('.edit-item[data-id="1"]').closest('tr').hidden,true);assert.equal($('.edit-item[data-id="2"]').closest('tr').hidden,false);
  assert.equal($('[name=scientific_name]').value,'Unsaved species');assert.match($('.result-count').textContent,/1 result/);
  form.querySelector('[name=q]').value='missing';form.dispatchEvent(new Event('submit',{cancelable:true}));assert.equal($('.filter-empty').hidden,false);
  $('.clear-filters').click();assert.equal($('.filter-empty').hidden,true);assert.equal($('.edit-item').closest('tr').hidden,false);
  assert.equal($('[name=scientific_name]').value,'Unsaved species');
});

test('report form hides follow-ups, keeps edits, distinguishes approximate GPS, and confirms before sending', async () => {
  const submissions = [];
  globalThis.testApi = async (path, {body} = {}) => {
    if (path === 'report-form.php') return {criteria: reference.criteria, clusters: [], species: reference.species,
      traits: Object.fromEntries(['root_type', 'leaf_shape', 'bark_texture'].map(k => [k, [reference.species[0][k]]])), location: {barangay: reference.barangays[0]}};
    if (path === 'report-preview.php') {
      assert.deepEqual(body.checklist_versions, Object.fromEntries(reference.criteria.map(c => [c.id, c.version])));
      return {classification: classify(reference.criteria, body.observations), species: {best: reference.species[0]}, checklist_versions: body.checklist_versions};
    }
    if (path === 'submit-report.php') { submissions.push(JSON.parse(body.get('payload'))); return {report: {report_id: 123}, message: 'Report submitted.'}; }
    if(path==='places.php')return {places:[{label:'Updated location'}]};
    throw new Error(`Unexpected API call: ${path}`);
  };
  ui.reportDraft.reset();
  const dispose = await ui.reportWizard($('#page'), {});
  try {
    assert.equal($('#followup-options').hidden, true);
    const photo = new File(['test bytes'], 'field.jpg', {type: 'image/jpeg'});
    Object.defineProperty($('[name=photo]'), 'files', {value: [photo]}); change($('[name=photo]'));Object.defineProperty($('[name=closeup_photo]'),'files',{value:[new File(['different close-up'],'closeup.jpg',{type:'image/jpeg'})]});change($('[name=closeup_photo]'));
    set('sitio_name', 'First location'); set('observed_alive_count', '12');

    await submit(); assert.equal(ui.reportDraft.step, 1);
    assert.equal($('#gps').disabled,true);assert.ok($('#manual-pin'));assert.equal($('#approximate'),null);assert.equal(typeof gps,'function');
    gps({timestamp:Date.now(),coords: {latitude: 10.2833, longitude: 123.8833, accuracy: 180}});
    assert.equal(ui.reportDraft.fields.location_source, '');
    await submit(); assert.equal(ui.reportDraft.step, 1);
    assert.equal($('#next').disabled,true);
    globalThis.testMap.events.click({latlng: {lat: 10.2833, lng: 123.8833}});
    assert.equal(ui.reportDraft.fields.location_source, 'manual');
    await new Promise(r=>setTimeout(r,300));await submit(); assert.equal(ui.reportDraft.step, 2);
    for(const k of ['root_type','leaf_shape','bark_texture'])$(`[name=${k}]`).click();
    for (const c of reference.criteria.filter(c => c.selection_mode === 'single')) {
      $(`[name=obs_${c.code}][value="${c.options[0].id}"]`).click();
    }
    const context = reference.criteria.find(c => c.code === 'leaf_condition');
    $(`[name=obs_leaf_condition][value="${context.options.find(o => o.code === 'all_of_the_above').id}"]`).click();
    const multi = reference.criteria.find(c => c.selection_mode === 'multiple');
    $(`[name=obs_${multi.code}][value="${multi.options[0].id}"]`).click();
    const none = multi.options.find(o => o.code === 'none_of_the_above');
    $(`[name=obs_${multi.code}][value="${none.id}"]`).click();
    assert.deepEqual(ui.reportDraft.observations[multi.code], [none.id]);
    await finishCategories(); assert.equal(ui.reportDraft.step, 3);
    assert.match($('#step-body').textContent, /6 \/ 6 condition points/);
    assert.equal(document.querySelectorAll('.edit').length, 3);
    $('#field-confirm').click(); assert.ok(ui.reportDraft.preview);
    const cancelled = submit(); await tick(); assert.equal($('#confirm').open, true);
    assert.equal(submissions.length, 0); closeConfirm('cancel'); await cancelled;
    assert.equal(submissions.length, 0);
    $('.edit[data-step="0"]').click(); await tick();
    assert.equal(ui.reportDraft.photo, photo); set('sitio_name', 'Updated location');
    await submit(); await submit(); await finishCategories();
    assert.match($('#step-body').textContent, /Updated location/);
    $('#field-confirm').click(); const final = submit(); await tick(); closeConfirm('confirm'); await final;
    assert.equal(submissions.length, 1); assert.equal(submissions[0].sitio_name, 'Updated location');
    assert.equal(submissions[0].field_confirmation, '1'); assert.equal(location.hash, '#report/123');
    assert.equal(ui.reportDraft.dirty, false);
  } finally { dispose(); clearTimeout(ui.toast.timer); }
});

test('report draft restores fields, photo, checklist and step after reload, isolates accounts and clears only on success', async () => {
  let failSubmit = true;
  globalThis.testApi = async (path, {body} = {}) => {
    if (path === 'report-form.php') return {criteria: reference.criteria, clusters: [], species: reference.species,
      traits: Object.fromEntries(['root_type','leaf_shape','bark_texture'].map(k => [k,[reference.species[0][k]]])), location:{barangay:reference.barangays[0]}};
    if (path === 'places.php') return {places:[{label:'Saved coastal site'}]};
    if (path === 'report-preview.php') return {classification:classify(reference.criteria,body.observations),checklist_versions:body.checklist_versions};
    if (path === 'submit-report.php') { if (failSubmit) throw new Error('Connection interrupted. Try again.'); return {report:{report_id:456},message:'Report received.'}; }
    throw new Error(path);
  };
  window.localStorage.clear(); ui.reportDraft.reset();
  let dispose = await ui.reportWizard($('#page'), {}, {id:'draft-a'});
  try {
    assert.equal($('#discard-draft'),null);assert.equal($('#draft-status'),null);assert.equal($('#draft-notice').hidden,true);
    const photo = new File(['saved photo bytes'],'saved.jpg',{type:'image/jpeg'});
    Object.defineProperty($('[name=photo]'),'files',{value:[photo]}); change($('[name=photo]'));Object.defineProperty($('[name=closeup_photo]'),'files',{value:[new File(['different close-up'],'closeup.jpg',{type:'image/jpeg'})]});change($('[name=closeup_photo]'));
    set('sitio_name','Saved coastal site');set('observed_alive_count','16');set('guardian_remarks','Remember this visit');

    await submit();
    assert.equal($('#gps').disabled,true); const oldGps = gps;
    gps({timestamp:Date.now()-60000,coords:{latitude:10.28,longitude:123.88,accuracy:2}});
    assert.equal(ui.reportDraft.fields.location_source,'');
    gps({timestamp:Date.now(),coords:{latitude:10.28,longitude:123.88,accuracy:12}});
    assert.equal(ui.reportDraft.fields.location_source,'gps');
    globalThis.testMap.events.click({latlng:{lat:10.2833,lng:123.8833}});
    oldGps({timestamp:Date.now(),coords:{latitude:10.25,longitude:123.85,accuracy:1}});
    assert.equal(ui.reportDraft.fields.location_source,'manual');
    assert.equal(Number(ui.reportDraft.fields.latitude),10.2833);
    await new Promise(r=>setTimeout(r,300));await submit();
    for(const k of ['root_type','leaf_shape','bark_texture'])$(`[name=${k}]`).click();
    for(const c of reference.criteria.filter(c=>c.selection_mode==='single'))$(`[name=obs_${c.code}][value="${c.options[0].id}"]`).click();
    await ui.reportDraft.flush(); dispose(); ui.reportDraft.reset();
    dispose = await ui.reportWizard($('#page'),{}, {id:'draft-a'});
    assert.equal(ui.reportDraft.step,2);assert.equal(ui.reportDraft.photo.name,'saved.jpg');assert.equal(ui.reportDraft.photo.size,17);
    assert.equal(ui.reportDraft.fields.guardian_remarks,'Remember this visit');
    assert.ok($('[name=obs_leaf_color]:checked'));
    assert.equal($('.observation-categories'),null);assert.equal($('.category-progress'),null);
    assert.equal($('#previous').textContent,'Previous');assert.equal($('#next').textContent,'Next');
    dispose();ui.reportDraft.reset();
    dispose = await ui.reportWizard($('#page'),{}, {id:'draft-b'});
    assert.equal(ui.reportDraft.photo,null);assert.equal($('[name=sitio_name]').value,'');
    dispose();ui.reportDraft.reset();
    dispose = await ui.reportWizard($('#page'),{}, {id:'draft-a'});
    await finishCategories();$('#field-confirm').click();let sending=submit();await tick();closeConfirm('confirm');await sending;
    assert.match($('.error').textContent,/interrupted/);assert.equal(ui.reportDraft.dirty,true);
    await ui.reportDraft.flush();dispose();ui.reportDraft.reset();
    dispose = await ui.reportWizard($('#page'),{}, {id:'draft-a'});
    assert.equal(ui.reportDraft.step,3);assert.equal($('#field-confirm').checked,false);
    assert.equal($('#draft-notice').hidden,true);assert.equal($('#confirm').open,false);
    failSubmit=false;$('#field-confirm').click();sending=submit();await tick();closeConfirm('confirm');await sending;
    assert.equal(location.hash,'#report/456');assert.equal(ui.reportDraft.dirty,false);
    dispose();ui.reportDraft.reset();dispose=await ui.reportWizard($('#page'),{}, {id:'draft-a'});
    assert.equal(ui.reportDraft.photo,null);assert.equal(ui.reportDraft.step,0);assert.equal($('[name=sitio_name]').value,'');
  } finally { dispose();ui.reportDraft.reset();window.localStorage.clear();clearTimeout(ui.toast.timer); }
});

test('uncounted new-site search survives Back, pin edits and drafts through final submission', async () => {
  const submissions=[];
  globalThis.testApi=async(path,{query,body}={})=>{
    if(path==='report-form.php')return {criteria:reference.criteria,clusters:[],species:reference.species,
      traits:Object.fromEntries(['root_type','leaf_shape','bark_texture'].map(k=>[k,[reference.species[0][k]]])),location:{barangay:reference.barangays[0]}};
    if(path==='report-preview.php')return {classification:classify(reference.criteria,body.observations),species:{best:reference.species[0]},checklist_versions:body.checklist_versions};
    if(path==='submit-report.php'){submissions.push(JSON.parse(body.get('payload')));return {report:{report_id:987},message:'Report submitted.'};}
    assert.equal(path,'places.php');
    if(query?.q==='Pier'){
      assert.ok(Number.isFinite(query.bias_latitude));assert.ok(Number.isFinite(query.bias_longitude));
      return {places:[{name:'Pier 3',address:'Pier 3, Basak Pardo, Cebu City, Cebu',label:'Pier 3, Basak Pardo, Cebu City, Cebu',latitude:10.3012345,longitude:123.9012345}]};
    }
    return query?.latitude?{places:[{label:'Cebu shoreline'}]}:{places:[]};
  };
  window.localStorage.clear();ui.reportDraft.reset();
  let dispose=await ui.reportWizard($('#page'),{}, {id:'place-user'});
  try {
    assert.equal($('[name=sitio_name]').type,'hidden');assert.ok($('#place-search'));
    const firstInput=$('#place-search');firstInput.value='Pier';firstInput.dispatchEvent(new Event('input',{bubbles:true}));
    const photo=new File(['photo'],'field.jpg',{type:'image/jpeg'});Object.defineProperty($('[name=photo]'),'files',{value:[photo]});change($('[name=photo]'));Object.defineProperty($('[name=closeup_photo]'),'files',{value:[new File(['different close-up'],'closeup.jpg',{type:'image/jpeg'})]});change($('[name=closeup_photo]'));
    set('observed_alive_count','3');$('#count-unknown').click();
    assert.equal($('.count-row').hidden,true);await submit();assert.equal(ui.reportDraft.step,1);
    assert.equal($('#place-search').value,'Pier');
    await submit();assert.equal(ui.reportDraft.step,1);assert.equal($('#next').disabled,true);
    await new Promise(r=>setTimeout(r,750));await tick();assert.match($('#place-results').textContent,/Pier 3/);$('#place-results button').click();
    assert.equal(ui.reportDraft.fields.location_source,'manual');assert.deepEqual(testMap.center,[10.3012345,123.9012345]);
    assert.equal($('[name=latitude]').value,'10.3012345');assert.equal($('[name=longitude]').value,'123.9012345');
    assert.equal(ui.reportDraft.fields.count_unknown,'1');
    await ui.reportDraft.flush();dispose();ui.reportDraft.reset();dispose=await ui.reportWizard($('#page'),{}, {id:'place-user'});
    assert.equal(ui.reportDraft.step,1);assert.deepEqual(testMap.center,[10.3012345,123.9012345]);
    assert.equal($('#place-search').value,'Pier 3, Basak Pardo, Cebu City, Cebu');
    $('#previous').click();await tick();assert.equal(ui.reportDraft.step,0);assert.equal($('#place-search').value,'Pier 3, Basak Pardo, Cebu City, Cebu');
    assert.equal($('#count-unknown').checked,true);$('#count-unknown').click();
    assert.equal($('.count-row').hidden,false);assert.equal($('[name=observed_alive_count]').value,'3');$('#count-unknown').click();
    await submit();assert.equal(ui.reportDraft.step,1);
    const restoredInput=$('#place-search');restoredInput.value='Different landmark';restoredInput.dispatchEvent(new Event('input',{bubbles:true}));
    assert.equal(ui.reportDraft.fields.location_source,'manual');assert.equal(Number(ui.reportDraft.fields.latitude),10.3012345);
    assert.equal(ui.reportDraft.fields.sitio_name,'Different landmark');
    await new Promise(r=>setTimeout(r,750));
    testMap.events.click({latlng:{lat:10.29,lng:123.9}});assert.equal(ui.reportDraft.fields.count_unknown,'1');
    await new Promise(r=>setTimeout(r,300));await submit();assert.equal(ui.reportDraft.step,2);
    for(const key of ['root_type','leaf_shape','bark_texture'])$(`[name=${key}]`).click();
    await finishCategories();assert.equal(ui.reportDraft.step,3);assert.match($('.report-review').textContent,/Unable to count/);
    $('#field-confirm').click();const sending=submit();await tick();closeConfirm('confirm');await sending;
    assert.equal(submissions.length,1);assert.equal(submissions[0].cluster_id,'');assert.equal(submissions[0].count_unknown,'1');
    assert.equal(submissions[0].observed_alive_count,'');assert.equal(Number(submissions[0].latitude),10.29);
  } finally {dispose();ui.reportDraft.reset();window.localStorage.clear();clearTimeout(ui.toast.timer);}
});

test('checklist live search covers choices and traits in report order without losing drafts', async () => {
  globalThis.testApi=async path=>path==='trait-images.php'
    ? {traits:{root_type:['Prop roots'],leaf_shape:['Elliptic'],bark_texture:['Rough bark']}}
    : {criteria:structuredClone(reference.criteria)};
  await ui.checklistPage($('#page'));
  const form=$('.list-filters'), search=form.querySelector('[name=q]');
  assert.ok(form.compareDocumentPosition($('#criteria')) & window.Node.DOCUMENT_POSITION_FOLLOWING);
  assert.ok($('#criteria').compareDocumentPosition($('#trait-editors')) & window.Node.DOCUMENT_POSITION_FOLLOWING);
  const first=$('.checklist-editor'); first.open=true;
  const label=first.querySelector('[name=label]');label.value='Emerald green';label.dispatchEvent(new Event('input',{bubbles:true}));
  const find=value=>{search.value=value;search.dispatchEvent(new Event('input',{bubbles:true}));};
  find('  EMERALD green  ');assert.equal(first.hidden,false);assert.equal(first.open,true);
  find('prop roots');assert.equal(first.hidden,true);assert.equal($('.trait-editor-group').hidden,false);assert.equal($('.trait-editor-group').open,true);
  find('nothing-matches');assert.equal($('.filter-empty').hidden,false);
  $('.clear-filters').click();assert.equal(first.hidden,false);assert.equal(first.open,true);assert.equal(label.value,'Emerald green');assert.equal($('.trait-editor-group').open,false);
  assert.match($('.result-count').textContent,/10 categories/);
  const card=$('.trait-image-editor');assert.equal(card.children[0].tagName,'BUTTON');assert.equal(card.children[1].tagName,'IMG');
});

test('checklist editor retains names while adding, undoing and deleting choices, and saving photos', async () => {
  const original = structuredClone(reference.criteria[0]); let saved;
  globalThis.testApi = async (path, {body} = {}) => {
    if(path==='trait-images.php')return {};
    assert.equal(path, 'checklist.php');
    if (!body) return {criteria: [original]};
    const input = JSON.parse(body.get('payload'));
    assert.equal(body.get('option_image_-1').name, 'guide.jpg');
    let id = 9000; saved = updateCriterion(original, input, () => id++);
    return {criteria: [saved], message: 'Checklist saved.'};
  };
  await ui.checklistPage($('#page'));
  $('.checklist-editor [name=name]').value='Leaf appearance';
  $('.add').click();
  const added = $('[data-option="-1"]');
  added.querySelector('[name=label]').value = 'Mixed colors'; added.querySelector('[name=points]').value = '1';
  const removable = original.options.find(o => o.points === 1);
  $(`[data-option="${removable.id}"] .remove`).click();
  $(`[data-option="${removable.id}"] .restore`).click();
  $(`[data-option="${removable.id}"] .remove`).click();
  assert.equal($('.checklist-editor [name=name]').value, 'Leaf appearance');
  assert.equal($('[data-option="-1"] [name=label]').value, 'Mixed colors');
  const fileInput = $('[data-image=option_image_-1]');
  Object.defineProperty(fileInput, 'files', {value: [new File(['photo'], 'guide.jpg', {type: 'image/jpeg'})]}); change(fileInput);
  const form = $('.checklist-editor form'); await form.onsubmit({preventDefault() {}, submitter: form.querySelector('[type=submit]')});
  assert.ok(saved); assert.equal(saved.name, 'Leaf appearance');
  assert.ok(saved.options.some(o => o.label === 'Mixed colors' && o.points === 1));
  assert.ok(saved.archived_options.some(o => o.id === removable.id));
  assert.equal(saved.options.some(o => o.id === removable.id), false);
  clearTimeout(ui.toast.timer);
});

const authLayout=html=>$('#page').innerHTML=`<div class="auth">${html}</div>`;
const submitAccount=()=>$('#registration').onsubmit({preventDefault(){},submitter:$('#registration-submit')});
function basicAccount(email='guardian@example.test'){
  for(const [key,value] of Object.entries({first_name:'Test',last_name:'Guardian',email,password:'password123',password_confirmation:'password123'}))set(key,value);
  $('[name=privacy_consent]').checked=true;
}
function authApi({expert=false,completeError,loginError}={}){
  const calls=[];
  globalThis.testLogin=async(...args)=>{calls.push({path:'login',args});if(loginError)throw new Error('Connection lost');};
  globalThis.testApi=async(path,options={})=>{
    calls.push({path,...options});
    if(path==='configuration.php')return {barangays:reference.barangays};
    if(path==='verify-email.php'){
      if(options.body.code!=='123456')throw new Error('Invalid code.');
      return {verification_token:'proof'};
    }
    if(path==='complete-registration.php'){
      assert.equal(options.token,'proof');assert.equal(JSON.parse(options.body.get('payload')).first_name,'Test');
      if(completeError)throw completeError;
      return {pending_approval:expert};
    }
    return {};
  };
  return calls;
}
test('registration separates account, code, and profile; invalid code and missing details cannot finish',async()=>{
  const calls=authApi();await ui.registrationPage(authLayout);
  assert.equal($('[data-step="2"]').disabled,true);basicAccount();
  set('password_confirmation','different');await submitAccount();assert.match($('.error').textContent,/passwords do not match/);assert.equal(calls.length,1);
  set('password_confirmation','password123');await submitAccount();
  assert.equal(calls.at(-1).path,'register.php');assert.equal(calls.at(-1).body.stage,'account');assert.equal(calls.at(-1).body.barangay_id,undefined);
  assert.equal($('[data-step="1"]').hidden,false);assert.equal($('[data-step="0"]').disabled,true);
  assert.match($('#email-code-status').textContent,/6-digit.*guardian@example.test/);
  set('code','000000');await submitAccount();assert.equal($('.error').textContent,'Invalid code.');
  assert.equal(calls.some(c=>c.path==='complete-registration.php'),false);
  set('code','123456');await submitAccount();assert.equal($('[data-step="2"]').hidden,false);
  await submitAccount();assert.equal(calls.some(c=>c.path==='complete-registration.php'),false);
  set('barangay_id',reference.barangays[0].id);await submitAccount();
  assert.equal(calls.at(-1).path,'login');assert.equal(JSON.parse(calls.at(-2).body.get('payload')).privacy_consent,'1');
  clearTimeout(ui.toast.timer);
});
test('registration keeps each password visibility separate and explains the length rule',async()=>{
  authApi();await ui.registrationPage(authLayout);
  const first=$('[name=password]'),second=$('[name=password_confirmation]'),toggle=$('[aria-controls=register-password]');
  assert.equal(toggle.querySelector('.password-eye-slash').hasAttribute('hidden'),false);
  first.value='short';first.dispatchEvent(new Event('input'));assert.match($('#register-password-help').textContent,/8 to 25/);
  first.value='abcdefgh';first.dispatchEvent(new Event('input'));assert.match($('#register-password-help').textContent,/length accepted/);
  toggle.click();assert.equal(first.type,'text');assert.equal(second.type,'password');assert.equal(toggle.getAttribute('aria-label'),'Hide password');
  assert.equal(toggle.querySelector('.password-eye-slash').hasAttribute('hidden'),true);
  toggle.click();assert.equal(first.type,'password');assert.equal(toggle.getAttribute('aria-pressed'),'false');
  assert.equal(toggle.querySelector('.password-eye-slash').hasAttribute('hidden'),false);
  assert.equal($('[name=privacy_consent]').checked,false);assert.equal($('[name=privacy_consent]').required,true);
});
test('expert ID is collected after verification, retained when going back, and sent for approval',async()=>{
  const calls=authApi({expert:true});await ui.registrationPage(authLayout);basicAccount('expert@example.test');await submitAccount();
  set('code','123456');await submitAccount();set('role','expert');set('barangay_id',reference.barangays[0].id);$('#registration').reportValidity=()=>true;
  assert.equal($('#expert-proof').hidden,false);assert.ok($('input[type=file]'));
  await submitAccount();assert.equal(calls.some(c=>c.path==='complete-registration.php'),false);
  Object.defineProperty($('[name=id_photo]'),'files',{value:[new File(['proof'],'id.jpg',{type:'image/jpeg'})]});change($('[name=id_photo]'));$('#registration-back').click();
  assert.equal($('[name=first_name]').value,'Test');await submitAccount();
  assert.equal($('[data-step="2"]').hidden,false);assert.equal(calls.filter(c=>c.path==='register.php').length,1);
  assert.equal($('[name=id_photo]').files[0].name,'id.jpg');await submitAccount();
  assert.equal(calls.at(-1).body.get('id_photo').name,'id.jpg');assert.match($('#page').textContent,/Application submitted/);
  assert.match($('#page').textContent,/We'll email the decision and any admin note to expert@example.test/);
  assert.match($('#page').textContent,/Check your Inbox and Spam folder for updates/);
  assert.match($('#page').textContent,/sign in to check your application status/);
  assert.equal(document.activeElement,$('#page h1'));
  assert.equal(calls.some(c=>c.path==='login'),false);
});
test('resending waits 60 seconds and changing email invalidates previous verification',async()=>{
  const calls=authApi(),originalNow=Date.now;let now=originalNow();Date.now=()=>now;
  try{
    await ui.registrationPage(authLayout);basicAccount();await submitAccount();
    assert.equal($('#resend-code').disabled,true);await $('#resend-code').onclick();assert.equal(calls.filter(c=>c.path==='register.php').length,1);
    now+=61000;await $('#resend-code').onclick();assert.equal(calls.filter(c=>c.path==='register.php').length,2);
    set('code','123456');await submitAccount();$('#registration-back').click();set('email','changed@example.test');await submitAccount();
    assert.equal($('[data-step="0"]').hidden,false);assert.match($('.error').textContent,/Wait a minute/);
    now+=61000;await submitAccount();assert.equal(calls.at(-1).body.email,'changed@example.test');assert.equal($('[data-step="1"]').hidden,false);
    assert.equal($('[name=code]').value,'');assert.equal(calls.filter(c=>c.path==='verify-email.php').length,1);
  }finally{Date.now=originalNow;authLayout('');}
});
test('expired proof returns to verification and keeps profile details',async()=>{
  const calls=authApi({completeError:Object.assign(new Error('Expired'),{status:401})});
  await ui.registrationPage(authLayout);basicAccount();await submitAccount();set('code','123456');await submitAccount();
  set('barangay_id',reference.barangays[0].id);await submitAccount();
  assert.equal($('[data-step="1"]').hidden,false);assert.match($('.error').textContent,/Verification expired/);
  assert.equal($('[name=barangay_id]').value,String(reference.barangays[0].id));assert.equal(calls.filter(c=>c.path==='complete-registration.php').length,1);
});
test('account creation succeeds even if automatic sign-in fails; it cannot resubmit the profile',async()=>{
  const calls=authApi({loginError:true});await ui.registrationPage(authLayout);basicAccount();await submitAccount();set('code','123456');await submitAccount();set('barangay_id',reference.barangays[0].id);await submitAccount();
  assert.match($('#page').textContent,/Account created/);assert.equal($('#registration'),null);assert.equal(calls.filter(c=>c.path==='complete-registration.php').length,1);
  assert.equal($('a[href="#login"]'),null);assert.equal($('#open-dashboard').hidden,false);
  let logins=0;globalThis.testLogin=async(email,password)=>{logins++;assert.equal(email,'guardian@example.test');assert.equal(password,'password123');};
  await $('#open-dashboard').onclick();assert.equal(logins,1);assert.equal($('#open-dashboard').hidden,true);
  assert.equal(calls.filter(c=>c.path==='complete-registration.php').length,1);clearTimeout(ui.toast.timer);
});
test('sign-in has one toggle, blocks duplicate submits, and restores controls after failure',async()=>{
  let rejectRequest,attempts=0;globalThis.testLogin=()=>{attempts++;return new Promise((_,reject)=>rejectRequest=reject);};
  ui.signInPage(authLayout);assert.equal(document.querySelectorAll('.password-toggle').length,1);
  set('email','guardian@example.test');set('password','password123');$('.password-toggle').click();assert.equal($('[name=password]').type,'text');
  const form=$('#login'),submit=()=>form.onsubmit({preventDefault(){},submitter:$('.signin-submit')});
  const pending=submit();await tick();await submit();assert.equal(attempts,1);assert.equal($('.signin-submit').textContent,'Signing in...');assert.equal($('[name=email]').readOnly,true);
  rejectRequest(new Error('Check your email and password.'));await pending;
  assert.equal($('.signin-submit').disabled,false);assert.equal($('[name=email]').readOnly,false);assert.match($('.error').textContent,/Check your email/);
  assert.ok($('a[href="#forgot-password"]'));assert.ok($('a[href="#register"]'));assert.ok($('a[href="#home"]'));
});
test('web password recovery requires the code and matching new passwords',async()=>{
  const calls=[];location.hash='forgot-password';
  globalThis.testApi=async(path,{body})=>{calls.push(path);if(path==='reset-password.php'&&body.code!=='123456')throw new Error('Invalid code.');return {message:'Check your email.'};};
  ui.recoveryPage(authLayout);
  const send=()=>$('#recovery').onsubmit({preventDefault(){},submitter:$('#recovery-submit')});
  set('email','guardian@example.test');assert.equal($('#recovery').checkValidity(),true);await send();assert.equal($('#reset-fields').hidden,false);
  assert.equal($('#recovery').checkValidity(),false);
  const password=$('[name=password]'),confirmation=$('[name=password_confirmation]');
  const eye=$('[aria-controls="reset-password"]'),confirmEye=$('[aria-controls="reset-password_confirmation"]');
  set('password','keep-this-value');set('password_confirmation','keep-confirm-value');
  assert.equal(password.type,'password');assert.equal(confirmation.type,'password');
  eye.click();assert.equal(password.type,'text');assert.equal(confirmation.type,'password');
  assert.equal(eye.getAttribute('aria-label'),'Hide new password');assert.equal(eye.getAttribute('aria-pressed'),'true');
  confirmEye.click();assert.equal(confirmation.type,'text');
  eye.click();confirmEye.click();assert.equal(password.type,'password');assert.equal(confirmation.type,'password');
  assert.equal(eye.getAttribute('aria-label'),'Show new password');assert.equal(eye.getAttribute('aria-pressed'),'false');
  assert.equal(password.value,'keep-this-value');assert.equal(confirmation.value,'keep-confirm-value');
  assert.deepEqual(calls,['forgot-password.php']);
  set('code','000000');set('password','newpassword123');set('password_confirmation','differentpass');await send();assert.deepEqual(calls,['forgot-password.php']);
  set('password_confirmation','newpassword123');await send();assert.equal($('#recovery .error').textContent,'Invalid code.');
  set('code','123456');await send();assert.equal(location.hash,'#login');clearTimeout(ui.toast.timer);
});

test('admin sees the ID code, confirms approval, and must give a reason to decline',async()=>{
  let decision;
  globalThis.testApi=async(path,{body}={})=>{
    assert.equal(path,'expert-applications.php');
    if(body){decision=body;return {message:'Expert approved.'};}
    return {items:[{uid:'candidate',full_name:'Test Expert',email:'expert@example.test',id_code:'WORK-2026/<001>',has_id_photo:false,status:decision?'approved':'pending'}]};
  };
  await ui.expertApplicationsPage($('#page'));
  assert.equal($('.id-code').textContent,'WORK-2026/<001>');assert.equal($('.id-photo'),null);
  const form=$('.application');const send=action=>form.onsubmit({preventDefault(){},submitter:form.querySelector(`[value=${action}]`)});
  await send('reject');assert.equal(decision,undefined);assert.match($('.error').textContent,/reason/);
  let pending=send('approve');await tick();assert.equal(decision,undefined);
  assert.ok([...form.querySelectorAll('button')].every(button=>button.disabled));
  closeConfirm('cancel');await pending;assert.equal(decision,undefined);
  assert.ok([...form.querySelectorAll('button')].every(button=>!button.disabled));
  set('note','Code checked.');pending=send('approve');await tick();closeConfirm('confirm');await pending;
  assert.deepEqual(decision,{uid:'candidate',action:'approve',note:'Code checked.'});
  assert.equal($('.application'),null);assert.match($('#page').textContent,/Approved/);clearTimeout(ui.toast.timer);
});

test('application cards remove sender setup, label the decline reason, and retain filters through an email retry',async()=>{
  let retried=false;
  globalThis.testApi=async(path,{body}={})=>{
    assert.equal(path,'expert-applications.php');
    if(body){assert.deepEqual(body,{action:'retry_email',uid:'declined'});retried=true;return {message:'Email sent.'};}
    return {items:[
      {uid:'pending',full_name:'Sample Pending',email:'pending@example.test',status:'pending'},
      {uid:'declined',full_name:'Sample Declined',email:'declined@example.test',status:'rejected',note:'A current ID is needed.\nPlease update your credentials.',reviewer_name:'Test Admin',email_status:retried?'sent':'not_configured'},
    ]};
  };
  await ui.expertApplicationsPage($('#page'));
  assert.equal($('.email-setup'),null);assert.doesNotMatch($('#page').textContent,/Connect the email sender|SMTP_HOST/);
  assert.equal($('[data-uid=declined] .pill').textContent,'Declined');
  assert.equal($('[data-uid=declined] .application-note h3').textContent,'Decline reason');
  assert.match($('[data-uid=declined] .application-note p').textContent,/current ID/);
  set('q','declined');set('status','rejected');$('.list-filters').onsubmit({preventDefault(){}});
  assert.equal($('[data-uid=pending]').hidden,true);
  assert.match($('.result-count').textContent,/1 application/);
  await $('.retry-email').onclick();
  assert.equal(retried,true);assert.equal($('[name=q]').value,'declined');assert.equal($('[name=status]').value,'rejected');
  assert.equal($('[data-uid=pending]').hidden,true);assert.equal($('.retry-email'),null);
  assert.equal($('[data-uid=declined] [role=status]').textContent,'Email sent');
  clearTimeout(ui.toast.timer);
});

test('administrator saves certificate signer and refreshes signature controls',async()=>{
  let saved;
  globalThis.testApi=async(path,{body}={})=>{
    assert.equal(path,'certificate-settings.php');
    if(body){saved=JSON.parse(body.get('payload'));assert.equal(body.get('signature').name,'signature.png');return {};}
    return {settings:{signer_name:saved?.signer_name??'',signer_title:saved?.signer_title??'',has_signature:!!saved}};
  };
  await ui.certificateSettingsPage($('#page'));
  set('signer_name','Test Coordinator');set('signer_title','Project Coordinator');
  Object.defineProperty($('[name=signature]'),'files',{value:[new File(['png'],'signature.png',{type:'image/png'})]});
  const form=$('#certificate-settings');await form.onsubmit({preventDefault(){},target:form,submitter:form.querySelector('[type=submit]')});
  assert.equal(saved.signer_name,'Test Coordinator');assert.equal(saved.signer_title,'Project Coordinator');
  assert.ok($('[name=remove_signature]'));clearTimeout(ui.toast.timer);
});


test('an unresolved pin blocks Next, retries without losing details and rejects stale addresses',async()=>{
 const requests=[];
 globalThis.testApi=async path=>path==='report-form.php'?{criteria:reference.criteria,clusters:[],location:{},traits:{root_type:[],leaf_shape:[],bark_texture:[]}}:new Promise((resolve,reject)=>requests.push({resolve,reject}));
 ui.reportDraft.reset();Object.assign(ui.reportDraft,{dirty:true,step:1,owner:undefined,fields:{sitio_name:'Pinned location (10.28, 123.88)',place_query:'Pinned location (10.28, 123.88)',latitude:10.28,longitude:123.88,location_source:'manual',guardian_remarks:'Keep this note'}});
 const dispose=await ui.reportWizard($('#page'),{});
 try{
  assert.equal($('#place-search').value,'');assert.equal($('#next').disabled,true);
  assert.match($('#nearby-address').textContent,/Finding the address/);
  await submit();assert.equal(ui.reportDraft.step,1);
  requests[0].resolve({places:[]});await tick();
  assert.equal($('#next').disabled,true);assert.equal($('#retry-address'),null);
  assert.match($('#nearby-address').textContent,/Select a search result or move the pin/);assert.equal(ui.reportDraft.fields.sitio_name,'');
  testMap.events.click({latlng:{lat:10.28,lng:123.88}});await new Promise(r=>setTimeout(r,280));requests[1].resolve({places:[{label:'Parian, Cebu City'}],barangay:{name:'Parian',city_municipality:'Cebu City'}});await tick();
  assert.equal($('#next').disabled,false);assert.equal($('#place-search').value,'Parian, Cebu City');
  testMap.events.click({latlng:{lat:10.29,lng:123.89}});assert.equal($('#next').disabled,true);assert.equal($('#place-search').value,'');
  await new Promise(r=>setTimeout(r,280));
  testMap.events.click({latlng:{lat:10.30,lng:123.90}});await new Promise(r=>setTimeout(r,280));
  requests[2].resolve({places:[{label:'Old place'}]});await tick();assert.equal($('#next').disabled,true);assert.equal($('#place-search').value,'');
  requests[3].reject(new Error('offline'));await tick();assert.equal($('#next').disabled,true);
  testMap.events.click({latlng:{lat:10.30,lng:123.90}});await new Promise(r=>setTimeout(r,280));requests[4].resolve({places:[{label:'New coast, Cebu City'}]});await tick();
  assert.equal($('#next').disabled,false);assert.equal(ui.reportDraft.fields.guardian_remarks,'Keep this note');
  await submit();assert.equal(ui.reportDraft.step,2);
 }finally{dispose();ui.reportDraft.reset();}
});

test('admins can save trait headings and add a category with answer choices',async()=>{
  const writes=[];const data={traits:{leaf_shape:['Elliptic']},trait_categories:{leaf_shape:{name:'Leaf shape',question_text:'What shape?'}},category_order:['leaf_shape']};
  globalThis.testApi=async(path,{body}={})=>{if(body){writes.push({path,body:body instanceof FormData?JSON.parse(body.get('payload')):body});return {criteria:[]};}return path==='trait-images.php'?data:{criteria:[]};};
  await ui.checklistPage($('#page'));
  let form=$('.trait-category-form');form.elements.name.value='Leaf outline';form.elements.question_text.value='Which shape matches?';
  await form.onsubmit({preventDefault(){}});
  assert.deepEqual(writes[0].body,{action:'category',trait:'leaf_shape',name:'Leaf outline',question_text:'Which shape matches?'});
  form=$('.checklist-create form');$('[name=category_type][value=condition]').click();form.elements.name.value='Water';form.elements.question_text.value='Is it clear?';
  const labels=form.querySelectorAll('.choice-label'),points=form.querySelectorAll('.choice-points input');labels[0].value='Clear';labels[1].value='Cloudy';points[0].value='2';points[1].value='-1';
  assert.equal(form.querySelector('.choice-points').hidden,true);
  await form.onsubmit({preventDefault(){},target:form});
  assert.equal(writes[1].body.action,'create');assert.equal(writes[1].body.options.length,3);assert.equal(writes[1].body.options[2].kind,'unknown');assert.deepEqual(writes[1].body.options.map(o=>o.points),[0,0,0]);
  clearTimeout(ui.toast.timer);
});


test('a custom Trait syncs from Add category to species selection and report step 3',async()=>{
 const key='trait_category_'+'a'.repeat(32),value='choice_white';let created=false,speciesSaved,preview;
 const meta={name:'Flower colour',question_text:'What colour are the flowers?'};
 const traits={root_type:[reference.species[0].root_type],leaf_shape:[reference.species[0].leaf_shape],bark_texture:[reference.species[0].bark_texture],[key]:[value]};
 const catalog={traits,trait_categories:{[key]:meta},trait_labels:{[key]:{[value]:'White'}},category_order:[key,'root_type','leaf_shape','bark_texture'],species:[reference.species[0]],criteria:[]};
 globalThis.testApi=async(path,{body}={})=>{
  if(path==='trait-images.php'&&body){body=body instanceof FormData?JSON.parse(body.get('payload')):body;assert.equal(body.action,'create_category');assert.deepEqual(body.choices,['White']);created=true;return {...catalog,trait:key};}
  if(path==='species.php'&&body){speciesSaved=body;return {};}
  if(path==='report-preview.php'){preview=body;return {classification:{status:'Healthy',health_score:6},species:{},checklist_versions:{}};}
  return {...catalog,clusters:[],location:{}};
 };
 await ui.checklistPage($('#page'));
 let form=$('.checklist-create form');assert.equal(form.elements.category_type.value,'trait');
 assert.equal(form.elements.selection_mode.closest('label').hidden,true);
 form.elements.name.value=meta.name;form.elements.question_text.value=meta.question_text;form.querySelector('.choice-label').value='White';form.querySelectorAll('.category-choice [aria-label="Remove choice"]')[1].click();
 await form.onsubmit({preventDefault(){},target:form});assert.equal(created,true);
 await ui.adminPage($('#page'),'species',{});$('.edit-item').click();
 const choice=$(`[name=${key}]`);assert.equal(choice.tagName,'SELECT');assert.equal(choice.options[1].textContent,'White');choice.value=value;
 form=$('#admin-editor form');await form.onsubmit({preventDefault(){},target:form});assert.equal(speciesSaved[key],value);
 ui.reportDraft.reset();Object.assign(ui.reportDraft,{dirty:true,owner:undefined,step:3,fields:{...reference.species[0],sitio_name:'Cebu shore',latitude:10.28,longitude:123.88,location_source:'manual'}});resolvedAddress(ui.reportDraft.fields);
 const dispose=await ui.reportWizard($('#page'),{});
 try{
  assert.equal(ui.reportDraft.step,2);assert.equal($('#step-body h2').textContent,'Traits');assert.match($('fieldset:not([hidden])').textContent,/Flower colour/);
  await submit();assert.equal(ui.reportDraft.category,0);assert.match($('#report-form .error').textContent,/Flower colour/);
  $(`[name=${key}]`).click();for(let i=0;i<4;i++)await submit();
  assert.equal(ui.reportDraft.step,3);assert.equal(preview[key],value);assert.match($('#step-body').textContent,/Flower colour: White/);
 }finally{dispose();ui.reportDraft.reset();clearTimeout(ui.toast.timer);}
});


test('category tools preserve edits, reject duplicate choices and save reordered questions',async()=>{
 const writes=[];globalThis.testApi=async(path,{body}={})=>{if(body){writes.push(body);return {};}return path==='trait-images.php'?{traits:{root_type:[],leaf_shape:[]},category_order:['root_type','leaf_shape']}:{criteria:[]};};
 await ui.checklistPage($('#page'));
 $('[aria-controls=create-category]').click();assert.equal($('.checklist-create').hidden,false);
 const form=$('.checklist-create form');form.elements.name.value='Flower';form.elements.question_text.value='Which flower?';
 const labels=form.querySelectorAll('.choice-label');labels[0].value='White';labels[1].value='white';
 await form.onsubmit({preventDefault(){},target:form});assert.equal(writes.length,0);assert.match(form.querySelector('[role=status]').textContent,/different name/);
 $('[aria-controls=order-categories]').click();assert.equal($('.checklist-create').hidden,true);assert.equal($('.checklist-order').hidden,false);
 $('[aria-controls=create-category]').click();assert.equal(form.elements.name.value,'Flower');
 $('[name=category_type][value=condition]').click();form.querySelector('.choice-points input').value='1.5';labels[1].value='Red';
 await form.onsubmit({preventDefault(){},target:form});assert.equal(writes.length,1);assert.ok(JSON.parse(writes.pop().get('payload')).options.every(o=>o.points===0));
 $('[aria-controls=order-categories]').click();$('.order-row [data-step="1"]').click();
 await $('.checklist-order .actions button').onclick({target:$('.checklist-order .actions button')});
 assert.deepEqual(writes[0],{action:'order',order:['leaf_shape','root_type']});clearTimeout(ui.toast.timer);
});


test('photo checking blocks Next; failed candidates never preview; accepted photos enlarge and remove',async()=>{
 globalThis.testApi=async()=>({criteria:reference.criteria,clusters:[],species:[],location:{}});
 let resolveCheck;
 globalThis.testPhotoApi=()=>new Promise(resolve=>resolveCheck=resolve);
 ui.reportDraft.reset();const dispose=await ui.reportWizard($('#page'),{},{id:'quality-flow'});
 const choose=(selector,value)=>{const input=$(selector);Object.defineProperty(input,'files',{configurable:true,value:[value]});change(input);};
 const wait=async fn=>{for(let n=0;n<100&&!fn();n++)await tick();assert.ok(fn());};
 try {
  choose('[name=photo]',new File(['clear'],'clear.jpg',{type:'image/jpeg'}));
  await wait(()=>resolveCheck);
  assert.equal($('#photo-status').textContent,'Checking photo quality...');assert.equal($('#next').disabled,true);assert.equal($('#photo-preview').hidden,true);
  resolveCheck({ok:true});await wait(()=>ui.reportDraft.photo);await tick();
  assert.equal($('#photo-status').textContent,'Photo accepted.');assert.equal($('#next').disabled,false);
  $('#photo-preview').click();assert.equal($('.photo-enlarge').open,true);$('.photo-enlarge button').click();assert.equal($('.photo-enlarge'),null);
  globalThis.testPhotoApi=async()=>{throw Object.assign(Error('Could not read this photo. Please choose another.'),{code:'photo_unclear',photo_indices:[0]});};
  choose('[name=photo]',new File(['blurry'],'bad.jpg',{type:'image/jpeg'}));await wait(()=>$('.error').textContent.includes('Could not read'));
  assert.equal(ui.reportDraft.photo.name,'clear.jpg');assert.equal($('#photo-preview').hidden,false);
  $('[data-remove-main="photo"]').click();assert.equal(ui.reportDraft.photo,null);assert.equal($('#photo-preview').hidden,true);
  globalThis.testPhotoApi=async()=>({ok:true});
  choose('[name=closeup_photo]',new File(['close'],'close.jpg',{type:'image/jpeg'}));await wait(()=>ui.reportDraft.closeupPhoto);await tick();
  $('#closeup-preview').click();assert.equal($('.photo-enlarge').open,true);$('.photo-enlarge button').click();
  $('[data-remove-main="closeupPhoto"]').click();assert.equal(ui.reportDraft.closeupPhoto,null);assert.equal($('#closeup-preview').hidden,true);
 }finally{dispose();delete globalThis.testPhotoApi;ui.reportDraft.reset();}
});

test('mixed multi-photo selection retains clear photos on either side of a quality failure',async()=>{
 globalThis.testApi=async()=>({criteria:[],clusters:[],location:{}});
 const requests=[];
 globalThis.testPhotoApi=async(path,{body})=>{
  const names=[...body.entries()].filter(([key])=>key.startsWith('photo_')).map(([,file])=>file.name);
  requests.push(names);
  const {candidate_index:i}=JSON.parse(body.get('payload'));
  if(names[i]==='blur.jpg')throw Object.assign(Error('Photo is blurry. Choose a clearer photo.'),{code:'photo_unclear',photo_indices:[i]});
  const bad=names.findIndex(name=>name==='used.jpg');
  if(bad>=0)throw Object.assign(Error('Photo already used.'),{code:'photo_already_submitted',photo_indices:[bad]});
  return {ok:true};
 };
 const owner='mixed-photos-'+Date.now();ui.reportDraft.reset();let dispose=await ui.reportWizard($('#page'),{},{id:owner});
 const photo=(bytes,name,type='image/jpeg')=>new File([bytes],name,{type});
 const choose=(selector,files)=>{const input=$(selector);Object.defineProperty(input,'files',{configurable:true,value:files});change(input);};
 const wait=async fn=>{for(let n=0;n<200&&!fn();n++)await new Promise(r=>setTimeout(r,5));assert.ok(fn());};
 try{
  choose('[name=photo]',[photo('overview','overview.jpg')]);await wait(()=>ui.reportDraft.photo);
  choose('[name=closeup_photo]',[photo('close','close.jpg')]);await wait(()=>ui.reportDraft.closeupPhoto);
  set('guardian_remarks','Keep these notes');
  choose('#extra-photos',[photo('blur','blur.jpg'),photo('a','clear-a.jpg'),photo('bad','unsupported.gif','image/gif'),photo('a','renamed.jpg'),photo('used','used.jpg'),photo('b','clear-b.jpg')]);
  await wait(()=>$('#photo-status').textContent==='2 photos added. 4 skipped.');
  assert.deepEqual(ui.reportDraft.extraPhotos.map(p=>p.name),['clear-a.jpg','clear-b.jpg']);
  assert.equal($('#extra-previews').querySelectorAll('img').length,2);assert.equal($('#next').disabled,false);
  const error=$('#report-form .error').textContent;
  for(const text of ['blur.jpg: Photo is blurry. Choose a clearer photo.','unsupported.gif: Unsupported image format','renamed.jpg: Already selected for this report','used.jpg: Already used in a previous report'])assert.ok(error.includes(text),error);
  assert.doesNotMatch(error,/clear-a|clear-b/);
  assert.deepEqual(requests.at(-1),['overview.jpg','close.jpg','clear-a.jpg','clear-b.jpg']);
  const flush=ui.reportDraft.flush;dispose();await flush();ui.reportDraft.reset();dispose=await ui.reportWizard($('#page'),{},{id:owner});
  assert.deepEqual(ui.reportDraft.extraPhotos.map(p=>p.name),['clear-a.jpg','clear-b.jpg']);
  assert.equal(ui.reportDraft.fields.guardian_remarks,'Keep these notes');
  choose('#extra-photos',[photo('c','replacement.jpg')]);await wait(()=>ui.reportDraft.extraPhotos.length===3);await tick();
  assert.equal($('#report-form .error').textContent,'');
 }finally{dispose();delete globalThis.testPhotoApi;ui.reportDraft.reset();}
});

test('batch selection skips oversized photos and retains available slots without exceeding the photo limit',async()=>{
 globalThis.testApi=async()=>({criteria:[],clusters:[],location:{}});
 globalThis.testPhotoApi=async()=>({ok:true});
 ui.reportDraft.reset();const dispose=await ui.reportWizard($('#page'),{},{id:'batch-limits-'+Date.now()});
 const photo=(bytes,name)=>new File([bytes],name,{type:'image/jpeg'});
 const choose=files=>{const input=$('#extra-photos');Object.defineProperty(input,'files',{configurable:true,value:files});change(input);};
 const wait=async fn=>{for(let n=0;n<200&&!fn();n++)await new Promise(r=>setTimeout(r,5));assert.ok(fn());};
 try{
  choose([photo(new Uint8Array(5*1024*1024+1),'large.jpg'),...Array.from({length:9},(_,i)=>photo(`distinct-${i}`,`clear-${i}.jpg`))]);
  await wait(()=>$('#photo-status').textContent==='8 photos added. 2 skipped.');
  assert.equal(ui.reportDraft.extraPhotos.length,8);assert.equal($('#add-photos').disabled,true);
  assert.match($('#report-form .error').textContent,/large.jpg: Photo exceeds the 5 MB limit/);
  assert.match($('#report-form .error').textContent,/clear-8.jpg: Add up to eight additional photos/);
  $('[data-remove-photo="0"]').click();assert.equal(ui.reportDraft.extraPhotos.length,7);assert.equal($('#add-photos').disabled,false);
  choose([photo('replacement','replacement.jpg')]);await wait(()=>ui.reportDraft.extraPhotos.length===8);await tick();
  assert.equal($('#report-form .error').textContent,'');
 }finally{dispose();delete globalThis.testPhotoApi;ui.reportDraft.reset();}
});

test('a coarse device fix offers a nearby pin even when a previous address was already selected',async t=>{
 globalThis.testApi=async path=>path==='report-form.php'?{criteria:reference.criteria,clusters:[],species:[],location:{}}:{places:[]};
 ui.reportDraft.reset();Object.assign(ui.reportDraft,{dirty:true,step:1,owner:undefined,fields:{latitude:10.28,longitude:123.88,location_source:'manual',sitio_name:'Previous site'}});
 const dispose=await ui.reportWizard($('#page'),{});
 t.mock.timers.enable({apis:['setTimeout','setInterval']});
 try {
  $('#gps').click();t.mock.timers.tick(20000);gps({timestamp:Date.now(),coords:{latitude:10.3,longitude:123.9,accuracy:400}});t.mock.timers.tick(10000);
  assert.equal($('#use-nearby-pin').hidden,false);assert.equal(ui.reportDraft.fields.latitude,10.28);
  $('#use-nearby-pin').click();assert.equal($('#use-nearby-pin').hidden,true);assert.equal(Number(ui.reportDraft.fields.latitude),10.3);assert.equal(ui.reportDraft.fields.location_source,'manual');assert.equal(ui.reportDraft.fields.sitio_name,'');assert.equal($('#next').disabled,true);
  assert.match($('#location-status').textContent,/Approximate location/);
 }finally{dispose();t.mock.timers.reset();ui.reportDraft.reset();}
});


test('create staff offers only Expert and has no sample mobile number',async()=>{
 globalThis.testApi=async()=>({items:[],barangays:reference.barangays,page:1,pages:1,total:0});
 await ui.adminPage($('#page'),'users',{});$('#add').click();
 assert.deepEqual([...$('#admin-editor [name=role]').options].map(o=>o.value),['expert']);
 assert.equal($('#admin-editor [name=phone]').value,'');
 assert.equal($('#admin-editor [name=phone]').hasAttribute('placeholder'),false);
 assert.equal($('#admin-editor [name=id_photo]').required,true);
 $('#admin-editor').close();
});
