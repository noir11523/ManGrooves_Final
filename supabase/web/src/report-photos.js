import {checkPhotoFile} from './photo-quality.js';
const readBytes = file => file.arrayBuffer ? file.arrayBuffer() : new Promise((resolve,reject)=>{
  const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(new Error('Could not read this photo. Choose it again.'));reader.readAsArrayBuffer(file);
});
const sameBytes=(a,b)=>a.length===b.length&&a.every((value,index)=>value===b[index]);
// Check file contents, not names: renaming a duplicate must not make it new.
export async function validateReportPhotos(photos, candidate = null) {
  const files=photos.filter(Boolean);
  if(files.length>10)throw new Error('Use up to 10 photos.');
  const checked = candidate === null ? files : [photos[candidate]];
  if(checked.some(f=>!['image/jpeg','image/png','image/webp'].includes(f.type)))throw Object.assign(Error('Unsupported image format. Please upload JPG, PNG, or WebP.'),{code:'photo_unclear'});
  if(checked.some(f=>f.size>5*1024*1024))throw Object.assign(Error('Photo exceeds the 5 MB limit.'),{code:'photo_unclear'});
  if(files.reduce((sum,file)=>sum+file.size,0)>12*1024*1024)throw new Error('Photos must total 12 MB or less. Remove a photo or use smaller files.');
  // The server compares normalized fingerprints, including renamed/re-encoded metadata.
  if (candidate !== null) {
    const file=photos[candidate], bytes=new Uint8Array(await readBytes(file));
    for (const [index,other] of photos.entries()) {
      if (other && other.size===file.size && index!==candidate && sameBytes(bytes,new Uint8Array(await readBytes(other)))) {
        throw Object.assign(new Error('Photo already added. Choose another.'),{code:'photo_duplicate',photo_indices:[candidate]});
      }
    }
    await checkPhotoFile(file);
    return;
  }
  const contents=[];
  for(const [index,file] of photos.entries()){
    if(!file)continue;
    const bytes=new Uint8Array(await readBytes(file));
    if(contents.some(previous=>sameBytes(previous,bytes)))throw Object.assign(new Error('Photo already added. Choose another.'),{code:'photo_duplicate',photo_indices:[index]});
    contents.push(bytes);
  }
  for (const [index,file] of photos.entries()) if(file) {try {await checkPhotoFile(file);} catch(error){error.photo_indices=[index];throw error;}}
}

// Hash prepared bytes, never the original camera file or a preview URL.
export async function transferHashes(files) {
  if(!globalThis.crypto?.subtle || files.some(f=>typeof f.arrayBuffer!=='function'))return undefined;
  const hashes=[];
  for(const file of files){
    const hash=await crypto.subtle.digest('SHA-256',await file.arrayBuffer());
    hashes.push(Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join(''));
  }
  return hashes;
}

export const isPhotoConflict = error => ['photo_duplicate','photo_already_submitted','photo_unclear'].includes(error?.code);
export function photoConflictMessage(error) {
  if(error.code==='photo_duplicate')return 'Photo already added. Choose another.';
  if(error.code==='photo_already_submitted')return 'Photo already used. Choose a new one.';
  return error.message;
}
// Scope to immutable File instances. A restored draft or an older server
// automatically falls back to the complete multipart comparison.
const fingerprints = new WeakMap();
export async function withUploadRetry(operation, retrying) {
  try { return await operation(); }
  catch(error) {
    if (!(error instanceof TypeError || error.name==='TimeoutError' || [502,503,504].includes(error.status)) || globalThis.navigator?.onLine===false) throw error;
    retrying?.();
    await new Promise(resolve=>setTimeout(resolve,750));
    return operation();
  }
}
export async function checkReportPhotos(photos, request, submissionToken, candidate = null) {
  await validateReportPhotos(photos, candidate);
  const all = photos.map((photo,index)=>({photo,index})).filter(item=>item.photo);
  if (!all.length) return;
  const others=all.filter(item=>item.index!==candidate);
  const selected=candidate!==null && others.every(item=>fingerprints.has(item.photo))
    ? all.filter(item=>item.index===candidate) : all;
  const position=selected.findIndex(item=>item.index===candidate);
  const body = new FormData();
  body.set('payload', JSON.stringify({submission_token:submissionToken,...(candidate === null ? {} : {candidate_index:position})}));
  selected.forEach((item,index)=>body.set(`photo_${index}`,item.photo));
  try {
    const result=await withUploadRetry(()=>request('check-report-photos.php',{body}));
    const hash=result?.candidate_hash;
    if(candidate!==null && /^[a-f0-9]{64}$/.test(hash)){
      if(others.some(item=>fingerprints.get(item.photo)===hash))throw Object.assign(Error('Photo already added. Choose another.'),{code:'photo_duplicate',photo_indices:[position]});
      fingerprints.set(photos[candidate],hash);
    }
  }
  catch (error) {
    if (isPhotoConflict(error)) error.photo_indices = (error.photo_indices ?? []).map(i=>selected[i]?.index).filter(i=>i!=null);
    throw error;
  }
}
