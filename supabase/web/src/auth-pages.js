import {view} from './view.js';
import {bindPhotoPreview} from './photo-preview.js';
import {residentialAddressFields,formattedAddress,bindBarangayPicker,contactFields} from './address-fields.js';
import {api,login,friendly} from './client.js';
import {$,esc,select,formValues,showError,toast} from './ui.js';

function bind(form,action){form.onsubmit=async event=>{
  event.preventDefault();const button=event.submitter??form.querySelector('[type=submit]');if(button.disabled)return;button.disabled=true;
  form.querySelector('.error').textContent='';
  try{await action(formValues(form));}catch(error){showError(form.querySelector('.error'),friendly(error));}finally{button.disabled=false;}
};}
export function bindPasswordToggles(form){
  form.querySelectorAll('.password-toggle').forEach(button=>button.addEventListener('click',()=>{
    const input=document.getElementById(button.getAttribute('aria-controls')),visible=input.type==='password';
    input.type=visible?'text':'password';button.setAttribute('aria-pressed',String(visible));
    const label=input.labels?.[0]?.textContent.trim().toLowerCase()||'password';
    button.setAttribute('aria-label',`${visible?'Hide':'Show'} ${label}`);
    button.querySelector('.password-eye-slash').toggleAttribute('hidden',visible);
  }));
}
function bindRegistrationPasswords(form){
  bindPasswordToggles(form);
  const password=form.elements.password,meter=form.querySelector('.password-length'),help=document.getElementById('register-password-help');
  const update=()=>{
    const length=password.value.length,accepted=length>=8&&length<=25;
    meter.setAttribute('aria-valuenow',String(Math.min(length,8)));meter.classList.toggle('accepted',accepted);
    meter.firstElementChild.style.width=`${Math.min(length/8,1)*100}%`;
    help.textContent=accepted?'Password length accepted. No special symbols required.':'Use 8 to 25 characters. No special symbols required.';
  };
  password.addEventListener('input',update);password.addEventListener('change',update);update();
}
export function signInPage(layout){
  layout(view('sign-in'));
  $('.auth').classList.add('signin-card');
  const form=$('#login'),button=form.querySelector('[type=submit]');
  bindPasswordToggles(form);
  bind(form,async values=>{
    form.setAttribute('aria-busy','true');button.textContent='Signing in...';
    form.querySelectorAll('input').forEach(input=>input.readOnly=true);
    form.querySelector('.password-toggle').disabled=true;
    try{await login(values.email.trim(),values.password);}
    finally{form.removeAttribute('aria-busy');button.textContent='Sign in';form.querySelectorAll('input').forEach(input=>input.readOnly=false);form.querySelector('.password-toggle').disabled=false;}
  });
}
export async function registrationPage(layout) {
  layout('<h1>Create account</h1><p>Loading...</p>');const area=$('.auth');
  const config=await api('configuration.php',{anonymous:true});if(!area.isConnected)return;
  area.classList.add('registration-card');
  area.innerHTML=view('registration', {
    role: select('role','Join as',[['guardian','Coastal Guardian'],['expert','Expert']]),
    address: residentialAddressFields(config.barangays),
    contact: contactFields()
  });
  const form=$('#registration'),email=form.elements.email,code=form.elements.code,button=$('#registration-submit');
  const sets=[...form.querySelectorAll('fieldset[data-step]')],steps=[...area.querySelectorAll('.account-steps li')];
  let step=0,busy=false,proof=null,account=null,sentEmail='',resendAfter=0,expiresAt=0,timer;
  bindRegistrationPasswords(form);
  bindBarangayPicker(form,config.barangays);
  let proofPhotoUrl;
  form.elements.id_photo.onchange=()=>{
    const file=form.elements.id_photo.files[0];
    if(proofPhotoUrl)URL.revokeObjectURL(proofPhotoUrl);
    const preview=$('#id-photo-preview');bindPhotoPreview(preview);preview.hidden=!file;
    if(file){proofPhotoUrl=URL.createObjectURL(file);preview.src=proofPhotoUrl;}
  };
  const normalizedEmail=()=>email.value.trim().toLowerCase();
  const refresh=()=>{
    if(!form.isConnected){clearTimeout(timer);return;}
    sets.forEach((set,index)=>{set.hidden=index!==step;set.disabled=busy||index!==step;});
    steps.forEach((item,index)=>{item.classList.toggle('complete',index<step);if(index===step)item.setAttribute('aria-current','step');else item.removeAttribute('aria-current');});
    const expert=form.elements.role.value==='expert';
    $('#expert-proof').hidden=!expert;form.elements.id_photo.required=expert;
    form.elements.id_photo.disabled=busy||step!==2||!expert;
    button.disabled=busy;
    button.textContent=busy?(step===0?'Sending code...':step===1?'Verifying...':'Finishing...'):(step===0?'Continue':step===1?'Verify code':expert?'Submit expert application':'Finish registration');
    $('#registration-back').hidden=step===0;$('#registration-back').disabled=busy;
    $('#registration-back').textContent=step===1?'Change email':'Back to account';
    const seconds=Math.max(0,Math.ceil((resendAfter-Date.now())/1000));
    $('#resend-code').hidden=step!==1;$('#resend-code').disabled=busy||seconds>0;
    $('#resend-code').textContent=seconds?`Resend in ${seconds}s`:'Resend code';
    form.setAttribute('aria-busy',String(busy));
  };
  const move=target=>{
    step=target;form.querySelector('.error').textContent='';
    $('#registration-title').textContent=['Create account','Verify your email','Complete your profile'][step];
    $('#registration-description').textContent=['Start with your name, email, and password.','Enter the code from your email to continue.','Just a few more details before you begin.'][step];
    $('#registration-next').textContent=step===0?'We will send a verification code to your email.':step===1?'Keep this page open while you check your email.':form.elements.role.value==='expert'?'An administrator will review your application.':'Your account will be ready after this step.';
    $('#verified-email').textContent=`Email verified: ${sentEmail}`;
    refresh();$('#registration-title').focus();
  };
  const countdown=()=>{clearTimeout(timer);refresh();if(form.isConnected&&Date.now()<resendAfter){timer=setTimeout(countdown,1000);timer.unref?.();}};
  const run=async action=>{
    if(busy)return;busy=true;refresh();form.querySelector('.error').textContent='';
    try{await action();}catch(error){
      if(error.status===401&&step===2){proof=null;expiresAt=0;code.value='';move(1);}
      if(form.isConnected)showError(form.querySelector('.error'),error.status===401?'Verification expired. Request a new code to continue.':friendly(error));
    }finally{busy=false;refresh();}
  };
  const sendCode=async()=>{
    if(Date.now()<resendAfter)throw new Error('Wait a minute before requesting another code.');
    await api('register.php',{body:{...account,stage:'account'},anonymous:true});
    sentEmail=account.email;proof=null;expiresAt=0;code.value='';resendAfter=Date.now()+60000;
    $('#email-code-status').textContent=`We sent a 6-digit verification code to ${sentEmail}.`;
    countdown();move(1);
  };
  const changed=()=>{if(sentEmail&&normalizedEmail()!==sentEmail){proof=null;expiresAt=0;sentEmail='';code.value='';}};
  email.addEventListener('input',changed);email.addEventListener('change',changed);
  form.elements.role.onchange=()=>{refresh();$('#registration-next').textContent=form.elements.role.value==='expert'?'An administrator will review your application.':'Your account will be ready after this step.';};
  code.addEventListener('input',()=>{code.value=code.value.replace(/\D/g,'').slice(0,6);});
  $('#registration-back').onclick=()=>{if(!busy)move(0);};
  $('#resend-code').onclick=()=>run(sendCode);
  form.onsubmit=event=>{
    event.preventDefault();if(busy||!form.reportValidity())return;
    const values=formValues(form);
    return run(async()=>{
      if(step===0){
        if(!values.first_name.trim()||!values.last_name.trim())throw new Error('Enter your first and last name.');
        if(values.password!==values.password_confirmation)throw new Error('The passwords do not match.');
        account={...values,email:normalizedEmail()};
        if(proof&&sentEmail===account.email&&Date.now()<expiresAt){move(2);return;}
        // Returning to edit a name/password should reuse the code already sent.
        if(sentEmail===account.email&&Date.now()<resendAfter){move(1);return;}
        await sendCode();return;
      }
      if(step===1){
        const result=await api('verify-email.php',{body:{email:sentEmail,code:values.code},anonymous:true});
        if(!result.verification_token)throw new Error('Could not verify the code. Try again.');
        proof=result.verification_token;expiresAt=Date.now()+50*60000;move(2);return;
      }
      if(!proof||Date.now()>=expiresAt){proof=null;move(1);throw new Error('Verification expired. Request a new code to continue.');}
      const details={...account,...values,email:sentEmail};delete details.code;
      const photo=form.elements.id_photo.files[0];delete details.id_photo;
      if(details.role==='expert'&&(!photo||!['image/jpeg','image/png','image/webp'].includes(photo.type)||photo.size>5*1024*1024))throw new Error('Upload a clear JPG, PNG or WebP ID photo under 5 MB.');
      const body=new FormData();body.set('payload',JSON.stringify(details));if(details.role==='expert')body.set('id_photo',photo);
      const result=await api('complete-registration.php',{body,token:proof,anonymous:true});
      if(proofPhotoUrl)URL.revokeObjectURL(proofPhotoUrl);
      clearTimeout(timer);proof=null;
      if(result.pending_approval){
        area.innerHTML=view('application-sent', { email: esc(details.email) });
        area.querySelector('h1').focus();return;
      }
      // Creation has succeeded. A sign-in failure must never resubmit the profile.
      area.innerHTML=view('account-created');
      const retry=area.querySelector('#open-dashboard'),status=area.querySelector('[role=status]');
      let signingIn=false;
      const openDashboard=async()=>{
        if(signingIn||!area.isConnected)return;
        signingIn=true;retry.hidden=true;retry.disabled=true;
        area.querySelector('.error').textContent='';status.textContent='Opening your dashboard...';
        try{await login(details.email,details.password);toast('Welcome to ManGROOVES!');}
        catch(error){
          if(area.isConnected){status.textContent='Your account is ready.';showError(area.querySelector('.error'),`Could not open your dashboard. ${friendly(error)}`);retry.hidden=false;retry.disabled=false;}
        }finally{signingIn=false;}
      };
      retry.onclick=openDashboard;
      await openDashboard();
    });
  };
  refresh();
}

export function recoveryPage(layout){
  layout(view('recovery'));
  bindPasswordToggles($('#recovery'));
  $('#reset-fields').querySelectorAll('input').forEach(input=>input.disabled=true);
  let sent=false,resendAfter=0;
  async function sendCode(){if(Date.now()<resendAfter)throw new Error('Wait a minute before requesting another code.');const result=await api('forgot-password.php',{body:{email:$('#recovery [name=email]').value},anonymous:true});resendAfter=Date.now()+60000;$('#recovery-status').textContent=result.message;}
  $('#reset-resend').onclick=async()=>{try{await sendCode();}catch(e){showError($('#recovery .error'),friendly(e));}};
  bind($('#recovery'),async values=>{
    if(!sent){await sendCode();sent=true;$('#reset-fields').hidden=false;$('#reset-resend').hidden=false;$('#recovery [name=email]').readOnly=true;$('#reset-fields').querySelectorAll('input').forEach(i=>{i.disabled=false;i.required=true;});$('#recovery-submit').textContent='Reset password';return;}
    if(values.password!==values.password_confirmation)throw new Error('The passwords do not match.');
    await api('reset-password.php',{body:values,anonymous:true});toast('Password changed. Sign in with your new password.');location.hash='login';
  });
}
