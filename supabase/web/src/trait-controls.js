import {view} from './view.js';
import {choiceOrder} from './choice-order.js';
import {bindPhotoPreview} from './photo-preview.js';
import {api,friendly} from './client.js';
import {esc,toast} from './ui.js';
import {traitHeadings} from './trait-labels.js';

export function traitControls(root,data,criteria,reload) {
  const headings={...traitHeadings,...Object.fromEntries(Object.entries(data.trait_categories??{}).map(([k,c])=>[k,c.name]))};
  const order=data.category_order??[...Object.keys(traitHeadings),...criteria.map(c=>c.code)];
  const tools=document.createElement('div');tools.className='checklist-tools';
  tools.innerHTML=view('checklist-tools');
  const panel=document.createElement('section');panel.className='card checklist-order';panel.id='order-categories';panel.hidden=true;
  panel.innerHTML=view('order');
  root.querySelector('.list-filters').after(tools,panel);
  const draw=()=>{panel.querySelector('.order-list').innerHTML=order.map((key,i)=>view('order-item', {
    name: esc(headings[key]??criteria.find(c=>c.code===key)?.name),
    up: i,
    first: i===0?'disabled':'',
    down: i,
    last: i===order.length-1?'disabled':''
  })).join('');};draw();
  panel.querySelector('.order-list').onclick=event=>{const b=event.target.closest('[data-move]');if(!b)return;const i=Number(b.dataset.move),j=i+Number(b.dataset.step);[order[i],order[j]]=[order[j],order[i]];draw();};
  panel.querySelector('.actions button').onclick=async event=>{event.target.disabled=true;try{await api('trait-images.php',{body:{action:'order',order}});toast('Order saved.');await reload();}catch(e){toast(friendly(e));}finally{event.target.disabled=false;}};
  for(const [key,values] of Object.entries(data.traits??{})) {
    const group=[...root.querySelectorAll('.trait-editor-group')].find(g=>g.dataset.trait===key);if(!group)continue;
    const meta=data.trait_categories?.[key]??{name:headings[key],question_text:''};
    const edit=document.createElement('form');edit.className='trait-category-form';
    edit.innerHTML=view('edit-trait', { name: esc(meta.name), question: esc(meta.question_text) });
    group.querySelector('summary').after(edit);
    edit.onsubmit=async event=>{event.preventDefault();const button=edit.querySelector('button');button.disabled=true;try{await api('trait-images.php',{body:{action:'category',trait:key,name:edit.elements.name.value,question_text:edit.elements.question_text.value}});toast('Category saved.');await reload(key);}catch(e){edit.querySelector('[role=status]').textContent=friendly(e);}finally{button.disabled=false;}};
    group.querySelectorAll('.trait-image-editor').forEach((row,i)=>{
      const value=values[i];row.dataset.value=value;const label=document.createElement('label');label.className='field';label.innerHTML=`<span>Choice name</span><input maxlength="190" value="${esc(data.trait_labels?.[key]?.[value]??value)}">`;
      const save=document.createElement('button');save.type='button';save.textContent='Save name';
      const remove=document.createElement('button');remove.type='button';remove.className='outline';remove.textContent='Delete choice';
      const run=async action=>{try{await api('trait-images.php',{body:{action,trait:key,value,label:label.querySelector('input').value}});toast('Saved.');await reload(key);}catch(e){toast(friendly(e));}};
      save.onclick=()=>run('rename_choice');remove.onclick=()=>run('delete_choice');row.append(label,save,remove);
    });
    const grid=group.querySelector('.trait-editor-grid');choiceOrder(grid,'.trait-image-editor');
    const saveOrder=document.createElement('button');saveOrder.type='button';saveOrder.textContent='Save changes';group.append(saveOrder);
    saveOrder.onclick=async()=>{saveOrder.disabled=true;try{await api('trait-images.php',{body:{action:'choice_order',trait:key,order:[...grid.children].map(row=>row.dataset.value)}});toast('Order saved.');await reload(key);}catch(e){toast(friendly(e));}finally{saveOrder.disabled=false;}};
    const form=document.createElement('form');form.className='trait-add-form';form.innerHTML=view('add-trait');
    form.onsubmit=async event=>{event.preventDefault();try{await api('trait-images.php',{body:{action:'add_choice',trait:key,label:form.querySelector('input').value}});await reload(key);}catch(e){toast(friendly(e));}};group.append(form);
  }
  const create=document.createElement('section');create.className='card checklist-create';create.id='create-category';create.hidden=true;
  create.innerHTML=view('category');
  panel.before(create);
  for(const button of tools.querySelectorAll('button'))button.onclick=()=>{const target=button.getAttribute('aria-controls')===create.id?create:panel,open=target.hidden;create.hidden=true;panel.hidden=true;tools.querySelectorAll('button').forEach(b=>b.setAttribute('aria-expanded','false'));target.hidden=!open;button.setAttribute('aria-expanded',String(open));};
  create.querySelector('.cancel-category').onclick=()=>{create.hidden=true;tools.firstElementChild.setAttribute('aria-expanded','false');tools.firstElementChild.focus();};
  const answerType=create.querySelector('[name=selection_mode]'),choices=create.querySelector('.category-choices');
  const isTrait=()=>create.querySelector('[name=category_type]:checked').value==='trait';
  const refreshType=()=>{const trait=isTrait();create.dataset.kind=trait?'trait':'condition';answerType.closest('label').hidden=trait;choices.querySelectorAll('.choice-points').forEach(el=>{el.hidden=true;el.querySelector('input').disabled=true;});create.querySelector('.category-help').textContent=trait?'Also appears in Species and Submit Report.':'Supporting observations provide additional information for Expert review and do not affect mangrove condition scoring.';};
  const addChoice=()=>{if(choices.children.length>=29)return;const row=document.createElement('div');row.className='category-choice';row.innerHTML=view('new-choice');row.querySelector('button').onclick=()=>{row.remove();create.querySelector('.add-category-choice').disabled=false;};const file=row.querySelector('[type=file]'),preview=row.querySelector('img'),clear=row.querySelector('.clear-choice-photo');
    file.onchange=()=>{const photo=file.files[0];preview.hidden=true;clear.hidden=true;preview.removeAttribute('src');if(!photo)return;
      if(!['image/jpeg','image/png','image/webp'].includes(photo.type)||photo.size>5*1024*1024){file.value='';create.querySelector('[role=status]').textContent='Use JPG, PNG, or WebP up to 5 MB.';return;}
      const reader=new FileReader();reader.onload=()=>{if(file.files[0]!==photo)return;preview.src=reader.result;preview.hidden=false;clear.hidden=false;};reader.readAsDataURL(photo);};
    clear.onclick=()=>{file.value='';preview.hidden=true;clear.hidden=true;preview.removeAttribute('src');};bindPhotoPreview(preview,'Enlarge choice photo');
    choices.append(row);create.querySelector('.add-category-choice').disabled=choices.children.length>=29;refreshType();};
  create.querySelectorAll('[name=category_type]').forEach(r=>r.onchange=refreshType);
  create.querySelector('.add-category-choice').onclick=()=>{addChoice();choices.lastElementChild?.querySelector('input').focus();};addChoice();addChoice();
  create.querySelector('form').onsubmit=async event=>{event.preventDefault();const form=event.target,button=form.querySelector('[type=submit]');button.disabled=true;try{
    const rows=[...choices.children],labels=rows.map(row=>row.querySelector('.choice-label').value.trim());
    if(!labels.length||labels.length>29||labels.some(label=>!label))throw Error('Enter a name for each choice.');
    if(new Set(labels.map(label=>label.toLowerCase())).size!==labels.length)throw Error('Use a different name for each choice.');
    const body=new FormData();rows.forEach((row,i)=>{const photo=row.querySelector('[type=file]').files[0];if(photo)body.set(isTrait()?`choice_image_${i}`:`option_image_${-(i+1)}`,photo);});
    if(isTrait()){body.set('payload',JSON.stringify({action:'create_category',name:form.elements.name.value,question_text:form.elements.question_text.value,choices:labels}));const saved=await api('trait-images.php',{body});toast('Trait added. Set its choices in Species.');await reload(saved.trait);return;}
    const options=labels.map((label,i)=>({id:-(i+1),kind:label.toLowerCase()==='not sure'?'unknown':'standard',label,points:0}));
    if(!labels.some(l=>l.toLowerCase()==='not sure'))options.push({id:-(options.length+1),kind:'unknown',label:'Not Sure',points:0});
    body.set('payload',JSON.stringify({action:'create',name:form.elements.name.value,question_text:form.elements.question_text.value,selection_mode:form.elements.selection_mode.value,options}));const saved=await api('checklist.php',{body});toast('Category added.');await reload(saved.criteria?.find(c=>c.name===form.elements.name.value.trim())?.code);
  }catch(e){form.querySelector('[role=status]').textContent=friendly(e);}finally{button.disabled=false;}};
  // Display the same ordering used by the report wizard.
  const containers=[...root.querySelectorAll('.trait-editor-group'),...root.querySelectorAll('#criteria > details')];
  for(const key of order){const item=containers.find(el=>el.dataset.trait===key||el.dataset.criterion===key);if(item)root.append(item);}
}
