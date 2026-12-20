import {bindPhotoPreview} from './photo-preview.js';
import {view} from './view.js';
import {loadTheme,themeSettings} from './themes.js';
import {conditionScore} from './condition-summary.js';
import {canConfirmSuggestions} from '../../functions/api/core/condition-score.js';
import {mangroveTimeline} from './timeline-page.js';
import {notificationsPage as renderNotificationsPage} from './notification-page.js';
import {watchNotifications} from './notification-updates.js';
let notificationWatcher;
import {exploreSites} from './explore-page.js';
import {residentialAddressFields,formattedAddress,bindBarangayPicker,contactFields} from './address-fields.js';
import './observations.css';
import './style.css';
import './polish.css';
import './layout.css';
import './refinements.css';
import {bindMenu,renderNavigation} from './navigation.js';
import {expertApplicationsPage,certificateSettingsPage} from './account-admin.js';
import {registrationPage,recoveryPage,signInPage,bindPasswordToggles} from './auth-pages.js';
import {monitoringAnalytics} from './analytics-page.js';
import { initialize, api, login, logout, changePassword, friendly } from './client.js';
import { $, $$, esc, pill, speciesNames, displayLabel, reportStatus, select, formValues, showError, toast, confirm, pager, reportRows, reportTable, map, privatePhoto, download, asset } from './ui.js';
import { reportWizard, reportDraft } from './report-form.js';
import {reportMapPage} from './report-map.js';
import { checklistPage, adminPage } from './admin.js';
import {listFilters,bindListFilters,listRoute} from './list-filters.js';

let viewer = null, ready = false, cleanup = () => {}, cleanupMenu = () => {}, previousHash = location.hash, navigating = false;
const roleLabel = {guardian: 'Coastal Guardian', expert: 'Expert', system_admin: 'Administrator'};
const legend = '<div class="legend"><span style="--c:#3f7f43">Healthy</span><span style="--c:#cf961d">Stressed</span><span style="--c:#c6513c">At Risk</span><span style="--c:#788778">Unknown</span></div>';
function set(node, html) { if (!node.isConnected) throw new DOMException('Navigation changed', 'AbortError'); node.innerHTML = html; }
function title(name, subtitle = '') { return `<div class="page-head"><div><h1>${esc(name)}</h1>${subtitle ? `<p class="muted">${esc(subtitle)}</p>` : ''}</div><button class="outline" id="back">← Back</button></div>`; }
function back() { $('#back')?.addEventListener('click', () => { if (history.length > 1) history.back(); else location.hash = 'dashboard'; }); }
function authLayout(html) { $('#app').innerHTML = `<header class="public-header"><a class="brand" href="#home">♣ ManGROOVES</a><a href="#home">← Home</a></header><main class="auth card">${html}</main>`; }
function bind(form, action) {
  form.addEventListener('submit', async event => {
    event.preventDefault(); const button = event.submitter ?? form.querySelector('button[type=submit]');
    if (button?.disabled) return;
    if (button) button.disabled = true;
    const error = form.querySelector('.error'); if (error) error.textContent = '';
    try { await action(formValues(form)); } catch (e) { if (error) showError(error, friendly(e)); else toast(friendly(e)); }
    finally { if (button) button.disabled = false; }
  });
}
function landing() {
  $('#app').innerHTML = `<header class="public-header"><a class="brand" href="#home">♣ ManGROOVES</a><nav><a href="#about">About</a><a href="#how">How it works</a><a href="#explore">Explore</a></nav></header>
    <main><section class="hero"><p class="eyebrow">Coastal care, together</p><h1>Small observations.<br>Healthier mangroves.</h1><p>Record what you see, learn from local experts, and follow the condition of your coastal community.</p><div class="actions"><a class="button" href="#register">Become a guardian</a><a class="button outline" href="#login">Sign in</a></div></section>
    <section class="features" id="about-section"><article class="card"><h2>Coastal protection</h2><p>Mangrove roots slow waves and help keep soil in place.</p></article><article class="card"><h2>Shelter for wildlife</h2><p>Mangrove roots shelter fish, crabs, birds, and other wildlife.</p></article><article class="card"><h2>Climate protection</h2><p>Mangroves store carbon and help communities adapt to change.</p></article><article class="card"><h2>Community care</h2><p>Repeat visits help us see how each site changes over time.</p></article></section><section class="hero" id="how-section"><h2>How it works</h2><p>1. Take a field photo, place your map pin, and answer the checklist.</p><p>2. Review the suggested condition and species before submitting.</p><p>3. Experts review every submitted observation. Return to the site to track its changes.</p><a class="button outline" href="#explore">Explore the cluster map</a></section></main><footer><a href="#privacy">Privacy notice</a> · ManGROOVES</footer>`;
}
async function explorePage() {
  authLayout('<p>Loading sites…</p>');const node=$('.auth');node.style.maxWidth='1100px';cleanup=await exploreSites(node,{},viewer);
}
async function loginPage() {
  return signInPage(authLayout);
}
async function registerPage(){return registrationPage(authLayout);}
function shell(route) {
  $('#app').innerHTML = `<a class="skip-link" href="#content">Skip to content</a><div class="shell"><aside class="sidebar" id="site-menu" aria-label="Main menu"><button class="menu-close outline" aria-label="Close menu">Close menu ×</button><a class="brand" href="#dashboard">♣ ManGROOVES</a><nav aria-label="Main navigation">${renderNavigation(viewer.role,route)}</nav></aside><button class="menu-backdrop" hidden tabindex="-1" aria-label="Close menu"></button><div class="shell-main"><header class="topbar"><div><button class="mobile-menu outline" aria-label="Open menu" aria-controls="site-menu" aria-expanded="false">☰ Menu</button></div><div class="user"><a class="icon-button" data-notification-bell href="#notifications" aria-label="Notifications"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg></a><a class="avatar" href="#profile" aria-label="Profile settings">${esc(viewer.first_name?.[0] ?? viewer.full_name[0])}</a><div class="user-name"><strong>${esc(viewer.full_name)}</strong><small>${esc(roleLabel[viewer.role])}</small></div><button class="outline" id="signout">Sign out</button></div></header><main class="workspace" id="content" tabindex="-1"><p class="loading">Loading…</p></main></div></div>`;
  notificationWatcher?.stop();notificationWatcher=watchNotifications({load:()=>api('notifications.php',{query:{summary_only:'1'}})});
  cleanupMenu = bindMenu($('.shell'));
  $('.skip-link').onclick = event => { event.preventDefault(); $('#content').focus(); };
  $('#signout').onclick = async () => { if (await confirm('Sign out?', 'You can sign in again to continue your saved draft on this device.')) { await reportDraft.flush(); reportDraft.reset(); await logout(); } };
  return $('#content');
}
async function dashboardPage(node) {
  const data = await api('dashboard.php'), s = data.stats;
  set(node, `<h1>Dashboard</h1><p class="muted">Monitor mangrove reports, site conditions, and system activity.</p><div class="stats dashboard-overview">${[
    ['Total Verified Reports', s.verified_reports ?? s.total_reports, 'reports?status=verified'], ['Pending', s.pending_reports, 'reports?status=pending'],
    ['Rejected', s.rejected_reports, 'reports?status=rejected'], ['Needs Attention', s.needs_attention, 'reports?needs_attention=1'], ['Monitored clusters', s.map_clusters, 'clusters']
  ].map(([label, value, path],index) => `<a class="stat ${index===0?'verified-total':''}" href="#${path}"><strong>${value ?? 0}</strong><span>${label} →</span></a>`).join('')}</div>
    ${data.reminders.length ? `<section class="card"><h2>Follow-up requests</h2>${data.reminders.map(r => `<p><a href="#submit?parent=${r.id}&cluster=${r.cluster_id}">${esc(r.cluster_name ?? r.report_code)}</a> · ${esc(r.follow_up_note||'Awaiting follow-up')}</p>`).join('')}</section>` : ''}
    <h2>Latest reports</h2>${reportRows(data.latest_reports)}<h2>Mangrove site map</h2>${legend}<div id="map" class="map"></div><p class="muted">Tap or click a pin to view site details and its timeline.</p>`);
  const canvas = map($('#map'), data.clusters); cleanup = () => canvas.remove();
}
async function reportsPage(node, query, verification = false) {
  if(verification)query={...query,status:query.verified_attention==='1'?'':query.status||'pending',...(query.verified_attention==='1'?{needs_attention:'1'}:{})};
  if(viewer.role!=='guardian'&&query.view==='reviews')return historyPage(node,query);
  const guardian=viewer.role==='guardian',data=await api('reports.php',{query});
  const filter=query.needs_attention==='1'?'attention':query.status||'';
  set(node,view('reports', {
    title: title(guardian?'My reports':'All reports',guardian?'Your submitted observations and review status.':'Browse observations, review pending reports, and view earlier decisions.'),
    scope: query.analytics_scope==='1'?'<p class="notice">These reports support the selected analytics, including earlier visits at matching sites. Apply filters below to start a new report search.</p>':'',
    tabs: !guardian?historyTabs(false):'',
    search: esc(query.q??''),
    status: select('status_filter','Review status',[['','All reports'],['pending','Pending'],['verified','Verified'],['attention','Needs attention'],['rejected','Rejected']],filter),
    condition: select('health','Mangrove condition',[['','All conditions'],...['Healthy','Stressed','At Risk','Unknown'].map(v=>[v,v])],query.health),
    from: esc(query.date_from??''),
    to: esc(query.date_to??''),
    total: data.total??data.items.length,
    reports: data.items.length?reportTable(data.items,{guardian}):'<p class="empty">No reports match these filters.</p>',
    pager: pager(data,'reports',Object.fromEntries(Object.entries(query).filter(([key])=>key!=='page')))
  }));
  back();$('#filters').onsubmit=event=>{event.preventDefault();const values=formValues(event.target),selected=values.status_filter;delete values.status_filter;
    if(values.date_from&&values.date_to&&values.date_from>values.date_to){showError(event.target.querySelector('.error'),'From must be on or before To.');return;}
    if(selected==='attention')values.needs_attention='1';else if(selected)values.status=selected;
    if(query.cluster_id)values.cluster_id=query.cluster_id;
    listRoute('reports',Object.fromEntries(Object.entries(values).filter(([,v])=>v)));
  };
}
async function reportPage(node, id, reviewMode = false) {
  const data = await api('report.php', {query: {id}}), r = data.report, staff = viewer.role !== 'guardian', canReview = staff && r.user_id !== viewer.id;
  const rows = {...(staff?{'Submitted by':r.guardian_name}:{}),'Location': r.cluster_name ?? r.sitio_name, 'Barangay': r.barangay_name, 'Coordinates': `${r.latitude}, ${r.longitude}`, 'Living mangroves': r.observed_alive_count ?? 'Unable to count',
    'Submitted': r.submitted_at};
  set(node, view('report', {
    heading: title(r.report_code),
    status: pill(reportStatus(r)),
    condition: pill(r.final_health ?? r.suggested_health),
    legacy: r.status === 'verified' && r.expert_id == null ? '<small>Legacy verification</small>' : '',
    closeup: r.closeup_photo_url
      ? '<figure><img id="report-closeup" class="preview-photo" alt="Close-up"><figcaption>Close-up</figcaption></figure>'
      : '',
    remarks: r.guardian_remarks ? `<p class="report-remarks">${esc(r.guardian_remarks)}</p>` : '',
    summary: Object.entries(rows).map(([k, v]) => `<dt>${k}</dt><dd>${esc(v ?? '—')}</dd>`).join(''),
    species: speciesNames(r),
    timeline: r.cluster_id ? `<p><a href="#cluster/${r.cluster_id}">Mangrove timeline</a></p>` : '',
    score: conditionScore(r),
    observations: (r.ordered_observations??r.observations).map(c => view('observation', {
      name: esc(c.name),
      answers: c.options.map(o => view('answer', {
        label: esc(o.label),
        score: c.score_group === 'health' ? `<small class="answer-score">${o.points == null ? 'Not scored' : `${o.points} / 2`}</small>` : ''
      })).join('')
    })).join(''),
    feedback: r.expert_feedback && !(canReview && ['pending','verified'].includes(r.status)) ? `<section class="card"><h2>Feedback</h2><p>${esc(r.expert_feedback)}</p></section>` : '',
    controls: canReview && ['pending','verified'].includes(r.status) ? '<section class="card" style="margin-top:20px" id="review-area"><p>Loading review choices…</p></section>' : '',
    history: staff ? view('activity', {
      reviews: r.verification_history.length ? r.verification_history.map(v => view('decision', {
        action: esc(displayLabel(v.action)),
        reviewer: esc(v.verifier_name),
        before: esc(v.previous_health ?? 'Unknown'),
        after: esc(v.new_health ?? 'Unconfirmed'),
        date: esc(v.created_at),
        note: v.comment ? `<br>${esc(v.comment)}` : ''
      })).join('') : '<p>No reviews yet.</p>'
    }) : ''
  }));
  back();
  if (r.photo_url) privatePhoto($('#report-photo'), r.photo_url);
  if (r.closeup_photo_url) privatePhoto($('#report-closeup'),r.closeup_photo_url);
  const evidenceGrid = node.querySelector('.report-evidence-grid');
  for (const [index,path] of (r.extra_photo_urls??[]).entries()) {
    const figure = document.createElement('figure');
    const img = document.createElement('img');
    img.className = 'preview-photo';
    img.alt = `Additional photo ${index + 1}`;
    const caption = document.createElement('figcaption');
    caption.textContent = img.alt;
    figure.append(img, caption);
    evidenceGrid.append(figure);
    privatePhoto(img, path);
  }
  for(const img of node.querySelectorAll('.report-overview .preview-photo'))bindPhotoPreview(img,'Enlarge '+img.alt);
  if(r.needs_follow_up || r.follow_up_state) node.insertAdjacentHTML('beforeend',view('followup', {
    state: esc(r.follow_up_state||'Follow-up needed'),
    instruction: esc(r.expert_feedback?'See Feedback for instructions for your next visit.':'Please add a new observation from your next visit.'),
    link: r.can_follow_up?`<a class="button" href="#submit?parent=${r.id}&cluster=${r.cluster_id}">Submit follow-up</a>`:''
  }));
  if((r.observation_history??[]).length>1) node.insertAdjacentHTML('beforeend',view('observation-history', {
    visits: r.observation_history.map(v=>`<a class="report-row" href="#report/${v.id}"><div><strong>${esc(v.report_code)} · ${esc(v.visit_label)}</strong><small>${esc(v.submitted_at)} · ${esc(v.health)}</small>${v.follow_up_state?`<small>${esc(v.follow_up_state)}</small>`:''}</div>${pill(v.status)}</a>`).join('')
  }));
  if (!canReview || !['pending','verified'].includes(r.status)) return;
  const followUpFields=view('request', { checked: r.needs_follow_up?'checked':'' });
  const feedbackField=view('feedback', {
    note: esc(r.expert_feedback??''),
    required: r.status==='pending'?'<small>Required when rejecting a report.</small>':''
  });
  if(r.status==='verified') {
    $('#review-area').innerHTML=view('update-review', { followup: followUpFields, feedback: feedbackField });
    bind($('#review'),async values=>{await api('review.php',{body:{...values,needs_follow_up:values.needs_follow_up??'0',report_id:Number(id),action:'followup'}});toast('Feedback and follow-up saved.');await reportPage(node,id,true);});return;
  }
  const catalog = await api('species.php');
  if (!node.isConnected) return;
  const canConfirm = r.can_confirm_suggestions !== false && canConfirmSuggestions(r,catalog.species);
  $('#review-area').innerHTML = view('validation', {
    action: select('action', 'Decision', [...(!canConfirm?[]:[['confirm', 'Confirm system suggestions']]), ['correct', 'Correction'], ['reject', 'Reject with feedback']], canConfirm?'confirm':'correct'),
    health: select('final_health', 'Corrected condition', ['Healthy', 'Stressed', 'At Risk', 'Unknown'].map(v => [v, v]), r.suggested_health),
    species: select('final_species_id', 'Corrected species', [['', 'Unassigned'], ...catalog.species.map(s => [s.id, [s.local_name,s.common_name,s.scientific_name].filter(Boolean).join(' · ')])], r.suggested_species_id),
    rarity: select('rarity_level', 'Rarity', ['Unassigned', 'Common', 'Vulnerable', 'Rare'].map(v => [v, v]), r.rarity_level),
    followup: followUpFields,
    feedback: feedbackField
  });
  const update = () => { const action=$('#review [name=action]').value; $('#corrections').hidden=action!=='correct'; $('#corrections').querySelectorAll('select').forEach(input=>input.disabled=action!=='correct'); $('#review [name=expert_feedback]').required=action==='reject'; $('#review [name=needs_follow_up]').disabled=action==='reject'; $('#review [name=needs_follow_up]').closest('label').hidden=action==='reject'; $('#review button[type=submit]').textContent=action==='confirm'?'Confirm system suggestions':action==='correct'?'Save correction':'Reject report'; }; update(); $('#review [name=action]').onchange = update;
  bind($('#review'), async values => {
    if (!(await confirm('Save this review?', 'Your decision and feedback will be saved.'))) return;
    await api('review.php', {body: {...values, report_id: Number(id)}}); toast('Review saved.'); await reportPage(node, id, true);
  });
}
async function analyticsPage(node,query) { cleanup=await monitoringAnalytics(node,query,title,back); }
async function clustersPage(node, growth = false, query = {}) {
  const {clusters} = await api('clusters.php', {query});
  set(node, view('clusters', {
    legend,
    sites: clusters.length ? `<div class="list">${clusters.map(c => view('cluster-item', {
      id: c.id,
      tab: growth ? 'growth' : 'health',
      name: esc(c.name),
      visits: c.verified_count,
      barangay: esc(c.barangay_name),
      health: pill(c.latest_health)
    })).join('')}</div>` : '<p class="empty">Clusters appear after reports are verified.</p>'
  }));
  node.querySelector('.page-head').insertAdjacentHTML('afterend',listFilters(query,[['health','Condition',[['','All conditions'],...['Healthy','Stressed','At Risk','Unknown'].map(v=>[v,v])]]],'Cluster name, code, or barangay'));
  bindListFilters(node,query,q=>listRoute(growth?'growth':'clusters',q),clusters.length);
  if (!clusters.length && (query.q || query.health)) node.querySelector('.empty').textContent='No clusters match. Try another search or clear the filters.';
  back(); const canvas = map($('#map'), clusters, {timelineMode:growth?'growth':'health'}); cleanup = () => canvas.remove();
}
async function timelinePage(node,id,query){cleanup=await mangroveTimeline(node,id,query,title,back);}
async function notificationsPage(node, query) {
  cleanup=await renderNotificationsPage(node,query,title,back);
}
async function profilePage(node) {
  const {user, barangays} = await api('profile.php');
  set(node, view('profile', {
    first: esc(user.first_name),
    last: esc(user.last_name),
    email: esc(user.email),
    address: residentialAddressFields(barangays,user),
    contact: contactFields(user)
  })); back();
  bindPasswordToggles($('#password'));
  bindBarangayPicker($('#profile'),barangays);
  bind($('#profile'), async values => { const result = await api('profile.php', {body: values}); viewer = result.user; toast('Profile updated.'); });
  themeSettings(node.querySelector('.profile-layout'),user);
  bind($('#password'), async values => { if(values.next!==values.confirmation)throw new Error('The new passwords do not match.');if(values.next===values.current)throw new Error('Choose a different new password.');if (await confirm('Change password?', 'You will be signed out on all devices.')) { await changePassword(values.current, values.next, values.confirmation); toast('Password changed. Sign in again.'); } });
}
async function badgesPage(node) {
  const {badges} = await api('badges.php');
  set(node, view('badges', {
    cards: badges.map(b => view('badge', {
      state: b.earned?'earned':'in-progress',
      src: esc(asset(b.image_path||'img/badges/first-report.svg')),
      alt: esc(b.badge_name),
      status: b.earned?'Earned':'In progress',
      name: esc(b.badge_name),
      description: esc(b.description),
      label: esc(b.badge_name),
      value: Math.max(0,Math.min(100,Number(b.progress_percent)||0)),
      width: Math.max(0,Math.min(100,Number(b.progress_percent)||0)),
      progress: b.earned?'Achievement unlocked':`${b.current_value} / ${b.target_value}`,
      download: b.earned ? view('download', { id: b.id }) : ''
    })).join('')||'<p class="empty">No badge milestones are available yet.</p>'
  })); back();
  $$('.certificate').forEach(b => b.onclick = async () => { try { await download('certificate.php', 'ManGROOVES-certificate.pdf', {badge_id: b.dataset.id}); } catch (e) { toast(friendly(e)); } });
}
function historyTabs(reviews){return view('report-tabs', {
  reports: reviews?'outline':'',
  list: !reviews?'aria-current="page"':'',
  reviews: reviews?'':'outline',
  history: reviews?'aria-current="page"':''
});}
async function historyPage(node, query) {
  const data = await api('validation-history.php', {query});
  set(node, view('history', {
    tabs: historyTabs(true),
    reviews: data.items.map(v => view('review-row', {
      id: v.report_id,
      code: esc(v.report_code),
      action: esc(displayLabel(v.action)),
      reviewer: esc(v.verifier_name ?? v.reviewer ?? 'Automatic check'),
      date: esc(v.created_at),
      before: esc(v.previous_health ?? 'Unknown'),
      after: esc(v.new_health ?? v.health ?? 'Unconfirmed'),
      status: pill(v.new_status ?? v.status)
    })).join('') || '<p class="empty">No reviews yet.</p>',
    pager: pager(data, 'reports', {...query,view:'reviews'})
  })); back();
  node.querySelector('.list').insertAdjacentHTML('beforebegin',listFilters(query,[['action','Decision',[['','All decisions'],['confirm','Confirmed'],['correct','Corrected'],['reject','Rejected']]]],'Report number or reviewer'));
  node.querySelector('.pagination')?.remove();node.insertAdjacentHTML('beforeend',pager(data,'reports',{...query,view:'reviews'}));
  bindListFilters(node,query,q=>listRoute('reports',{...q,view:'reviews'}),data.total);
  if (!data.items.length && (query.q || query.action)) node.querySelector('.empty').textContent='No reviews match. Try another search or clear the filters.';
}
function privacyPage() {
  $('#app').innerHTML = `<header class="public-header"><a class="brand" href="#home">♣ ManGROOVES</a><a class="button outline" href="#home">Back to home</a></header><main class="privacy card"><h1>Privacy notice</h1><p>ManGROOVES records your name, email, barangay, city or municipality, address, mobile number, and field reports. Reports include a photo, location, checklist answers, and visit notes.</p><p>Your information is stored using Supabase. Guardians see their own private reports. Authorized experts and administrators can review reports and manage the monitoring program. Verified cluster summaries help the community follow site condition.</p><p>Device location is requested automatically when you open the location step. On desktop, if unavailable, GeoJS may use your public IP address to show an approximate area. Approximate areas are never saved as exact report pins. You can search or place a pin yourself. Personal photo metadata is removed before new photos are stored.</p><p>Your password is handled by Supabase Auth. Your email address cannot be changed through this app. Ask the program administrator about access, corrections, or account removal.</p><p>Expert applicants upload a work or professional ID photo for admin review. ID photos and legacy ID codes are private and only accessible to administrators. Field reports should only contain mangrove photos. Address searches go to OpenStreetMap/Photon by default or Google Maps Geocoding when the project has that service configured. Do not enter private home details. The QR inside each certificate opens a public verification page showing the recipient, badge, and award date. It does not reveal contact details or private reports.</p></main>`;
}
async function route() {
  cleanup(); cleanupMenu(); cleanup = () => {}; cleanupMenu = () => {};
  const [raw, search = ''] = location.hash.slice(1).split('?'), [name, id] = (raw || 'home').split('/'), query = Object.fromEntries(new URLSearchParams(search));
  if (name === 'privacy') { privacyPage(); return; }
  if (!ready) return;
  if (!viewer) {
    if (name === 'register') return registerPage();
    if (name === 'forgot-password') return recoveryPage(authLayout);
    if (name === 'login') return loginPage();
    if (name === 'explore') return explorePage();
    if (['home', 'about', 'how'].includes(name)) { landing(); $(`#${name}-section`)?.scrollIntoView({behavior: 'smooth'}); return; }
    location.hash = 'login'; return;
  }
  if (['home', 'login', 'register'].includes(name)) { location.hash = 'dashboard'; return; }
  const staff = viewer.role !== 'guardian';
  if ((['submit', 'badges'].includes(name) && viewer.role==='system_admin') || (['verification', 'history'].includes(name) && !staff)
    || (name==='species' && !['expert','system_admin'].includes(viewer.role))
    || (['users','expert-applications','certificate-settings', 'badge-settings', 'audit', 'checklist'].includes(name) && viewer.role !== 'system_admin')) {
    location.hash = 'dashboard'; return;
  }
  const node = shell(name);
  try {
    switch (name) {
      case 'dashboard': return await dashboardPage(node);
      case 'reports': return await reportsPage(node, query);
      case 'explore': cleanup=await exploreSites(node,query,viewer);return;
      case 'report-map': set(node,view('map-page'));back();cleanup=reportMapPage($('#report-map-content'),query);return;
      case 'verification': return await reportsPage(node, query, true);
      case 'report': return await reportPage(node, id, query.review === '1');
      case 'analytics': return await analyticsPage(node, query);
      case 'clusters': return await clustersPage(node,false,query);
      case 'growth': return await clustersPage(node,true,query);
      case 'cluster': return await timelinePage(node, id, query);
      case 'history': return await historyPage(node, query);
      case 'notifications': return await notificationsPage(node, query);
      case 'profile': return await profilePage(node);
      case 'badges': return await badgesPage(node);
      case 'submit': cleanup = await reportWizard(node, query, viewer); return;
      case 'checklist': return await checklistPage(node);
      case 'expert-applications':return await expertApplicationsPage(node,query);
      case 'certificate-settings':return await certificateSettingsPage(node);
      case 'users': case 'species': case 'badge-settings': case 'audit': cleanup=(await adminPage(node, name, query))??(()=>{});return;
      default: set(node, '<h1>Page not found</h1><a href="#dashboard">Back to dashboard</a>');
    }
  } catch (error) {
    if (error.name === 'AbortError' || !node.isConnected) return;
    set(node, `<h1>Could not load this page</h1><p class="error">${esc(friendly(error))}</p><div class="actions"><button id="retry">Try again</button><a class="button outline" href="#dashboard">Back to home</a></div>`); $('#retry').onclick = route;
  }
}
if (document.getElementById('app')) window.addEventListener('hashchange', async () => {
  if (navigating) return;
  if (reportDraft.dirty && !location.hash.startsWith('#submit')) {
    navigating = true;
    await reportDraft.flush();
    navigating = false;
  }
  previousHash = location.hash;
  route().catch(error => toast(friendly(error)));
});
async function restoreAccount(account) {
  notificationWatcher?.stop();notificationWatcher=null;
  cleanup(); viewer = null;
  try { if (account) { viewer = (await api('me.php')).user; loadTheme(viewer); } }
  catch (error) {
    if ([401,403].includes(error.status)) { toast(friendly(error)); await logout(); return; }
    ready = false;
    authLayout(`<h1>Could not connect</h1><p>${esc(friendly(error))}</p><div class="actions"><button id="restore-retry">Try again</button><button class="outline" id="restore-logout">Sign in with another account</button></div>`);
    $('#restore-retry').onclick = () => restoreAccount(account);
    $('#restore-logout').onclick = logout;
    return;
  }
  ready = true;
  route().catch(error => toast(friendly(error)));
}
if (document.getElementById('app')) initialize(restoreAccount).catch(error => {
  landing(); const message = document.createElement('p'); message.className = 'notice'; message.textContent = friendly(error); $('.hero').prepend(message);
});

// The PHP host owns authentication, navigation, and the shared page layout.
// Reuse the same tested forms and charts as the cloud site inside that layout.
export async function renderEmbedded(name, node, query, user) {
  cleanup(); cleanup = () => {};
  viewer = user;loadTheme(user);
  const layout = html => { node.innerHTML = view('auth', { content: html }); };
  switch (name) {
    case 'register': return registrationPage(layout);
    case 'forgot-password': return recoveryPage(layout);
    case 'login': return signInPage(layout);
    case 'explore': cleanup=await exploreSites(node,query,viewer);return;
    case 'report-map': {
      set(node, view('map-page')); back();
      cleanup=reportMapPage($('#report-map-content'),query);return;
    }
    case 'reports': return reportsPage(node,query);
    case 'verification': return reportsPage(node,query,true);
    case 'report': return reportPage(node,query.id,query.review==='1');
    case 'analytics': return analyticsPage(node,query);
    case 'clusters': return clustersPage(node,false,query);
    case 'growth': return clustersPage(node,true,query);
    case 'cluster': return timelinePage(node,query.id,query);
    case 'history': return historyPage(node,query);
    case 'notifications': return notificationsPage(node,query);
    case 'profile': return profilePage(node);
    case 'badges': return badgesPage(node);
    case 'submit': cleanup=await reportWizard(node,query,viewer);return;
    case 'checklist': return checklistPage(node);
    case 'expert-applications': return expertApplicationsPage(node,query);
    case 'certificate-settings': return certificateSettingsPage(node);
    case 'users': case 'species': case 'badge-settings': case 'audit': cleanup=(await adminPage(node,name,query))??(()=>{});return;
    default: throw new Error('Page not found.');
  }
}
