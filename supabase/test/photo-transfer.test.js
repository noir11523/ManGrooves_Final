import test from 'node:test';
import assert from 'node:assert/strict';
import {readInput} from '../functions/api/core/uploads.js';
import {verifyTransfer} from '../functions/api/core/report-photos.js';
import {transferHashes,checkReportPhotos,withUploadRetry} from '../web/src/report-photos.js';

test('web and Edge agree on prepared bytes and reject a damaged second file',async()=>{
  const files=['a','b'].map(value=>new File([value],'photo'));
  const hashes=await transferHashes(files);
  assert.equal(hashes.length,2);
  verifyTransfer([Buffer.from('a'),Buffer.from('b')],hashes);
  assert.throws(()=>verifyTransfer([Buffer.from('a'),Buffer.from('c')],hashes),/Photo 2/);
});
async function multipart(size) {
  const data=new FormData();
  data.set('photo',new Blob([new Uint8Array(size)]),'test.png');
  const request=new Request('https://example.test/',{method:'POST',body:data});
  return readInput({is:()=>true,headers:Object.fromEntries(request.headers),rawBody:Buffer.from(await request.arrayBuffer())});
}
test('the exact 5 MiB boundary passes multipart parsing, the next byte fails',async()=>{
  const limit=5242880;
  assert.equal((await multipart(limit)).files.photo.length,limit);
  await assert.rejects(multipart(limit+1),/5 MB/);
});
test('candidate preflight transfers one new photo, rejects normalized duplicates, and rechecks the set',async()=>{
  const files=['first','second','renamed'].map(name=>new File([name],name+'.jpg',{type:'image/jpeg'}));
  const counts=[];
  const send=async(_, {body})=>{
    counts.push([...body.keys()].length-1);
    return {candidate_hash:(body.get('photo_0').name==='second.jpg'?'b':'a').repeat(64)};
  };
  await checkReportPhotos(files.slice(0,1),send,'token',0);
  await checkReportPhotos(files.slice(0,2),send,'token',1);
  await assert.rejects(checkReportPhotos(files,send,'token',2),e=>e.code==='photo_duplicate'&&e.photo_indices[0]===2);
  await checkReportPhotos(files.slice(0,2),send,'token');
  assert.deepEqual(counts,[1,1,1,2]);
});
test('one transient retry, no retry on rejection',async()=>{
  let attempts=0;
  assert.equal(await withUploadRetry(async()=>{if(!attempts++)throw new TypeError();return 'ok';}),'ok');
  await assert.rejects(withUploadRetry(async()=>{attempts++;throw Object.assign(Error('invalid'),{status:422});}),/invalid/);
  assert.equal(attempts,3);
});
