import {test} from 'node:test';
import assert from 'node:assert/strict';
import {api,revalidatePage,watchRead} from '../src/client.js';
test('quiet refresh respects filters, edits and unchanged data without a second fetch',async t=>{
  const requests=[];
  let version=1,renders=0;
  globalThis.document={querySelector:()=>({content:'csrf'})};
  t.after(()=>delete globalThis.document);
  t.mock.method(globalThis,'fetch',async path=>{
    requests.push(path);
    return Response.json({ok:true,version});
  });
  watchRead(['reports.php']);
  const read=()=>api('reports.php',{query:{page:3,status:'verified'}});
  await read();
  const render=async()=>{renders++;assert.equal((await read()).version,2);};
  await revalidatePage(()=>true,render);
  version++;
  await revalidatePage(()=>false,render);
  assert.equal(renders,0);
  await revalidatePage(()=>true,render);
  assert.equal(renders,1);
  assert.equal(requests.length,3);
  assert.equal(new Set(requests).size,1);
  assert.match(requests[0],/page=3/);
});
