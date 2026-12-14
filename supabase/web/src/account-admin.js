import {view} from './view.js';
import {bindPhotoPreview} from './photo-preview.js';
import {api,friendly} from './client.js';
import {$,$$,esc,formValues,showError,toast,confirm,privatePhoto,download} from './ui.js';
import {listFilters,bindListFilters,filterLocalList,matchesSearch} from './list-filters.js';

const applicationEmailLabel=status=>({sent:'Email sent',sending:'Sending email…'}[status]??'Email not sent');
const applicationDate=value=>{
  if(!value)return '';
  const date=new Date(value);
  return Number.isNaN(date.valueOf())?'':date.toLocaleString('en-PH',{timeZone:'Asia/Manila',month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'});
};
export async function expertApplicationsPage(node,query={}){
  const {items}=await api('expert-applications.php',{query:query.uid?{uid:query.uid}:{}});if(!node.isConnected)return;
  node.innerHTML=view('applications', {
    heading: query.uid?'Expert application':'Expert applications',
    applications: items.map(a=>{
      const pending=a.status==='pending',status=pending?'Pending review':a.status==='rejected'?'Declined':'Approved';
      const sending=a.email_status==='sending'&&Date.now()-Date.parse(a.email_attempted_at)<120000;
      return view('application', {
        uid: esc(a.uid),
        name: esc(a.full_name),
        state: pending?'pending':a.status==='rejected'?'rejected':'verified',
        status,
        email: esc(a.email),
        credentials: a.id_code?`<dl class="application-credentials"><dt>Expert ID</dt><dd class="id-code">${esc(a.id_code)}</dd></dl>`:'',
        photo: a.has_id_photo?`<button type="button" class="outline id-photo" data-uid="${esc(a.uid)}" aria-expanded="false">View ID photo</button><img hidden class="guide" alt="Applicant's private ID">`:'',
        decision: pending?view('application-review', {
          submitted: a.created_at?`<small class="muted application-submitted">Submitted ${esc(applicationDate(a.created_at))}</small>`:''
        }):view('application-result', {
          note: a.note?`<section class="application-note"><h3>${a.status==='rejected'?'Decline reason':'Message to applicant'}</h3><p>${esc(a.note)}</p></section>`:'',
          reviewer: a.reviewer_name||a.reviewed_at?`<p class="application-reviewer muted">${a.reviewer_name?`Reviewed by ${esc(a.reviewer_name)}`:'Reviewed'}${a.reviewed_at?` · ${esc(applicationDate(a.reviewed_at))}`:''}</p>`:'',
          state: a.email_status==='sent'?'sent':a.email_status==='sending'?'sending':'unsent',
          title: a.email_status==='sent'?'Check the registered inbox or Spam folder.':'Your decision and note are saved.',
          status: applicationEmailLabel(a.email_status),
          retry: a.email_status!=='sent'?`<button type="button" class="outline retry-email" ${sending?'disabled':''}>${a.email_status?'Retry email':'Send email'}</button>`:''
        })
      });
    }).join('')
  });
  node.querySelector('.list').insertAdjacentHTML('beforebegin',listFilters(query,[['status','Status',[['','All applications'],['pending','Pending'],['approved','Approved'],['rejected','Declined']]]],'Applicant name or email'));
  node.querySelector('.list-filters [type=submit]').textContent='Filter';
  if(query.uid){node.querySelector('.list-filters').hidden=true;node.querySelector('.page-head').insertAdjacentHTML('afterend','<p><a href="#expert-applications">View all applications</a></p>');}
  const rows=[...node.querySelectorAll('article[data-uid]')].map(element=>[element,items.find(item=>item.uid===element.dataset.uid)]);
  const apply=()=>{
    filterLocalList(node,query,rows,(item,q)=>matchesSearch([item.full_name,item.email],q)&&(!q.status||item.status===q.status));
    const count=rows.filter(([element])=>!element.hidden).length;
    node.querySelector('.result-count').textContent=`${count} application${count===1?'':'s'} · ${query.status==='pending'?'Oldest first':query.status?'Latest decisions first':'Pending first'}`;
    if(!items.length)node.querySelector('.filter-empty').textContent='No expert applications yet.';
  };
  bindListFilters(node,query,apply);apply();
  $$('.id-photo').forEach(button=>button.onclick=async()=>{const img=button.nextElementSibling;bindPhotoPreview(img);img.classList.add('expert-id-preview');img.hidden=!img.hidden;button.setAttribute('aria-expanded',String(!img.hidden));button.textContent=img.hidden?'View ID photo':'Hide ID photo';if(!img.hidden)await privatePhoto(img,`expert-id.php?uid=${encodeURIComponent(button.dataset.uid)}`);});
  node.querySelectorAll('.retry-email').forEach(button=>button.onclick=async()=>{
    if(button.disabled)return;button.disabled=true;const label=button.textContent;button.textContent='Sending…';
    try { const result=await api('expert-applications.php',{body:{action:'retry_email',uid:button.closest('[data-uid]').dataset.uid}});toast(result.message);await expertApplicationsPage(node,query); }
    catch(error){toast(friendly(error));}finally{button.disabled=false;button.textContent=label;}
  });
  $$('.application').forEach(form=>form.onsubmit=async event=>{
    event.preventDefault();const button=event.submitter;if(!button||button.disabled||form.dataset.busy)return;
    const action=button.value,values=formValues(form);
    if(action==='reject'&&!values.note.trim()){showError(form.querySelector('.error'),'Add a reason for declining.');return;}
    form.dataset.busy='1';const buttons=[...form.querySelectorAll('button')];buttons.forEach(b=>b.disabled=true);
    try{
      if(!await confirm(action==='approve'?'Approve this expert?':'Decline this application?',action==='approve'?'They can submit reports and review other users’ reports.':'Your reason will be sent to the applicant. They will not have expert access.'))return;
      const result=await api('expert-applications.php',{body:{...values,action,uid:form.closest('[data-uid]').dataset.uid}});toast(result.message);await expertApplicationsPage(node,query);
    }catch(e){showError(form.querySelector('.error'),friendly(e));}finally{delete form.dataset.busy;buttons.forEach(b=>b.disabled=false);}
  });
}
export async function certificateSettingsPage(node){
  const {settings}=await api('certificate-settings.php');if(!node.isConnected)return;
  node.innerHTML=view('certificate', {
    name: esc(settings.signer_name),
    title: esc(settings.signer_title),
    remove: settings.has_signature?'<label class="check"><input type="checkbox" name="remove_signature" value="1">Remove saved signature image</label>':'',
    enabled: settings.signer_name&&settings.signer_title?'':'disabled',
    status: settings.signer_name?'Current saved signer is ready.':'Add a name and title to enable certificates.',
    image: settings.has_signature?'':'hidden',
    typed: settings.has_signature?'hidden':''
  });
  const form=node.querySelector('#certificate-settings'),preview=node.querySelector('#signature-preview');
  let localImage;
  if(settings.has_signature)void privatePhoto(preview,'certificate-settings.php?signature=1');
  const update=()=>{
    node.querySelector('#signer-preview-name').textContent=form.elements.signer_name.value.trim()||'Signer name';
    node.querySelector('#signer-preview-title').textContent=form.elements.signer_title.value.trim()||'Position or title';
    const removed=form.elements.remove_signature?.checked;
    preview.hidden=!!removed||(!settings.has_signature&&!localImage);
    node.querySelector('#typed-signature').hidden=!preview.hidden;
  };
  form.addEventListener('input',()=>{update();node.querySelector('#preview-certificate').disabled=true;node.querySelector('#signer-status').textContent='Unsaved changes.';});update();
  form.elements.signature.onchange=()=>{
    const file=form.elements.signature.files[0];
    if(file&&(!['image/png','image/jpeg'].includes(file.type)||file.size>5*1024*1024)){form.elements.signature.value='';showError(form.querySelector('.error'),'Choose a PNG or JPG under 5 MB.');return;}
    if(localImage)URL.revokeObjectURL(localImage);localImage=file?URL.createObjectURL(file):null;
    if(localImage){preview.src=localImage;if(form.elements.remove_signature)form.elements.remove_signature.checked=false;}
    else if(settings.has_signature)void privatePhoto(preview,'certificate-settings.php?signature=1');
    update();node.querySelector('#preview-certificate').disabled=true;node.querySelector('#signer-status').textContent='Unsaved changes.';
  };
  node.querySelector('#preview-certificate').onclick=async event=>{
    const button=event.currentTarget;button.disabled=true;
    try{await download('certificate-settings.php','ManGROOVES-certificate-preview.pdf',{preview:1});}
    catch(error){showError(form.querySelector('.error'),friendly(error));}finally{if(button.isConnected)button.disabled=false;}
  };
  form.onsubmit=async event=>{
    event.preventDefault();const button=event.submitter;if(button.disabled)return;button.disabled=true;
    try{
      const values=formValues(form),image=form.elements.signature.files[0];delete values.signature;
      const body=new FormData();body.set('payload',JSON.stringify(values));if(image)body.set('signature',image);
      await api('certificate-settings.php',{body});if(localImage)URL.revokeObjectURL(localImage);
      toast('Signer saved.');if(node.isConnected)await certificateSettingsPage(node);
    }catch(error){showError(form.querySelector('.error'),friendly(error));}finally{button.disabled=false;}
  };
}
export function drawQr(canvas,qr){
  const size=qr.size+8,scale=4;canvas.width=canvas.height=size*scale;
  const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle='#000';
  for(let y=0;y<qr.size;y++)for(let x=0;x<qr.size;x++)if(qr.data[y*qr.size+x])ctx.fillRect((x+4)*scale,(y+4)*scale,scale,scale);
}
export async function certificateQr(button){
  if(!await confirm('Show certificate QR?','Anyone with this code can download your certificate for 10 minutes.'))return;
  button.disabled=true;try{
    const result=await api('certificate-link.php',{body:{badge_id:Number(button.dataset.id)}});
    let target=button.closest('article').querySelector('.certificate-share');if(!target){target=document.createElement('div');target.className='certificate-share';button.closest('article').append(target);}
    clearTimeout(target.expiryTimer);
    target.innerHTML=`<canvas role="img" aria-label="Certificate download QR code"></canvas><p class="qr-expiry" role="status">Scan to download · valid for 10 minutes.</p><div class="actions"><a class="button outline" href="${esc(result.url)}" target="_blank" rel="noopener noreferrer">Open certificate</a><button type="button" class="outline hide-qr">Hide QR</button></div>`;drawQr(target.querySelector('canvas'),result.qr);
    target.querySelector('.hide-qr').onclick=()=>{clearTimeout(target.expiryTimer);target.remove();};
    const expiry=target.expiryTimer=setTimeout(()=>{if(target.isConnected){target.querySelector('canvas')?.remove();target.querySelector('a')?.remove();target.querySelector('.qr-expiry').textContent='QR expired. Select Show QR for a new code.';}},Math.max(0,(result.expires_unix_ms??Date.now()+600000)-Date.now()));
    expiry.unref?.();

  }catch(e){toast(friendly(e));}finally{button.disabled=false;}
}
