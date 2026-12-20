// Reuse the authorized Blob for evidence. Never put a private URL in a link.
export function enlargePhoto(img, trigger=img) {
  if(!img.src)return;
  const group=img.closest('.choice-group,.report-overview,.review-photos,#step-body');
  const reference=!!img.closest('.choice-picture');
  let photos=group?[...group.querySelectorAll(reference?'.choice-picture img':'img.zoomable-photo')].filter(p=>!p.hidden && p.src):[img];
  if(!photos.includes(img))photos=[img];
  let index=photos.indexOf(img),url,scale=1,x=0,y=0;
  const pointers=new Map();
  const make=(tag,cls,parent)=>{
    const node=document.createElement(tag);node.className=cls;parent?.append(node);return node;
  };
  const dialog=make('dialog',(reference?'observation-preview':'photo-enlarge')+' evidence-viewer');
  const tools=make('div','viewer-tools',dialog);
  const frame=make('div','viewer-frame',dialog);
  const image=make('img','',frame);image.draggable=false;
  const status=make('span','viewer-status',frame);status.setAttribute('role','status');
  const title=make('h2','',dialog);title.id='observation-preview-label';
  dialog.setAttribute('aria-labelledby',title.id);
  const button=(label,action,parent=tools)=>{
    const b=make('button','outline',parent);b.type='button';b.textContent=label;b.onclick=action;return b;
  };
  const paint=()=>{
    const w=frame.clientWidth,h=frame.clientHeight;
    const fit=Math.min(w/(image.naturalWidth||1),h/(image.naturalHeight||1));
    const clamp=(v,max)=>Math.sign(v)*Math.min(Math.abs(v),Math.max(0,max));
    x=clamp(x,(image.naturalWidth*fit*scale-w)/2);
    y=clamp(y,(image.naturalHeight*fit*scale-h)/2);
    image.style.transform='translate('+x+'px,'+y+'px) scale('+scale+')';
    frame.classList.toggle('zoomed',scale>1);
    const zoomLabel = scale > 1 ? 'Fit photo' : 'Zoom in';
    if (zoomButton.textContent !== zoomLabel) {
      zoomButton.textContent = zoomLabel;
      zoomButton.setAttribute('aria-label', zoomLabel);
    }
  };
  const zoom=n=>{scale=Math.min(16,Math.max(1,n));paint();};
  const fit=()=>{scale=1;x=y=0;paint();};
  const actual=()=>{if(image.naturalWidth && frame.clientWidth){
    scale=Math.max(image.naturalWidth/frame.clientWidth,image.naturalHeight/frame.clientHeight);x=y=0;paint();
  }};
  const show=offset=>{
    index=(index+offset+photos.length)%photos.length;
    const p=photos[index],choice=p.closest('.choice');
    if(url)URL.revokeObjectURL(url);
    url=p.photoBlob?URL.createObjectURL(p.photoBlob):null;
    title.textContent=choice?.querySelector('span')?.textContent||p.alt||'Photo';
    image.alt=title.textContent;
    if (position) position.textContent = `${index + 1} / ${photos.length}`;
    status.hidden=false;status.textContent='Loading photo…';
    image.onload=()=>{status.hidden=true;fit();};
    image.onerror=()=>{status.textContent='Photo unavailable.';};
    image.src=url||p.src;
    pointers.clear();fit();
    if(reference)use.textContent=choice.querySelector('input').checked?'Deselect':'Select';
  };
  button('Close', () => dialog.close());
  let position;
  if (photos.length > 1) {
    const navigation = make('div', 'viewer-navigation', tools);
    button('←', () => show(-1), navigation).setAttribute('aria-label', 'Previous photo');
    position = make('span', 'viewer-position', navigation);
    position.setAttribute('aria-live', 'polite');
    button('→', () => show(1), navigation).setAttribute('aria-label', 'Next photo');
  }
  const zoomButton = button('Zoom in', () => {
    if (scale > 1) fit();
    else zoom(2);
  });
  zoomButton.setAttribute('aria-label', 'Zoom in');
  const use=reference?button('Select',()=>{
    const input=photos[index].closest('.choice').querySelector('input');
    input.checked=!input.checked;input.dispatchEvent(new Event('change',{bubbles:true}));dialog.close();
  },make('div','actions',dialog)):null;
  if(use)use.className='';
  dialog.onkeydown=e=>{
    const arrows={ArrowLeft:[40,0],ArrowRight:[-40,0],ArrowUp:[0,40],ArrowDown:[0,-40]};
    if(e.ctrlKey||e.metaKey||e.altKey)return;
    if(e.key==='+'||e.key==='=')zoom(scale*1.4);
    else if(e.key==='-')zoom(scale/1.4);
    else if(e.key==='0')fit();
    else if(e.key==='1')actual();
    else if(arrows[e.key]&&scale>1){x+=arrows[e.key][0];y+=arrows[e.key][1];paint();}
    else if(e.key==='ArrowRight'||e.key==='ArrowLeft')show(e.key==='ArrowRight'?1:-1);
    else return;
    e.preventDefault();
  };
  frame.onwheel=e=>{if(!e.ctrlKey){e.preventDefault();zoom(scale*(e.deltaY<0?1.2:1/1.2));}};
  frame.onpointerdown=e=>{frame.setPointerCapture(e.pointerId);pointers.set(e.pointerId,e);};
  frame.onlostpointercapture=e=>pointers.delete(e.pointerId);
  frame.onpointermove=e=>{
    const prev=pointers.get(e.pointerId);if(!prev)return;
    pointers.set(e.pointerId,e);
    const other=[...pointers.values()].find(p=>p.pointerId!==e.pointerId);
    if(other){
      const distance=p=>Math.hypot(p.clientX-other.clientX,p.clientY-other.clientY);
      zoom(scale*distance(e)/Math.max(1,distance(prev)));
    }else if(scale>1){x+=e.clientX-prev.clientX;y+=e.clientY-prev.clientY;paint();}
  };
  (img.closest('.cloud-panel')??document.body).append(dialog);
  dialog.addEventListener('close',()=>{if(url)URL.revokeObjectURL(url);dialog.remove();trigger.focus();},{once:true});
  dialog.showModal();show(0);
}
export function bindPhotoPreview(img, label='Enlarge ID photo') {
  img.classList.add('zoomable-photo');img.tabIndex=0;img.setAttribute('role','button');img.setAttribute('aria-label',label);
  img.onclick=()=>enlargePhoto(img);img.onkeydown=event=>{if(['Enter',' '].includes(event.key)){event.preventDefault();enlargePhoto(img);}};
}
