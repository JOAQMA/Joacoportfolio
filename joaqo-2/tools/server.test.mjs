import {test} from 'node:test';
import assert from 'node:assert/strict';
import {stat,open} from 'node:fs/promises';
import {createPreviewServer} from '../server.mjs';
import {projectContent} from '../config.js';
test('video server streams exact byte ranges, HEAD, suffixes and rejects invalid ranges',async()=>{
  const source=projectContent[6].previews[1].src;
  const file=new URL(source,new URL('../',import.meta.url)),size=(await stat(file)).size;
  const server=createPreviewServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const url=new URL(source,`http://127.0.0.1:${server.address().port}/joaqo-2/`).href;
  try{
    const head=await fetch(url,{method:'HEAD'});assert.equal(head.status,200);assert.equal(head.headers.get('content-type'),'video/mp4');assert.equal(Number(head.headers.get('content-length')),size);assert.equal(head.headers.get('accept-ranges'),'bytes');
    const middle=Math.floor(size/2);
    for(const [header,start,end] of [['bytes=0-1023',0,1023],[`bytes=${middle}-${middle+1023}`,middle,middle+1023],['bytes=-1024',size-1024,size-1],['bytes='+String(size-64)+'-',size-64,size-1]]){
      const response=await fetch(url,{headers:{Range:header}});assert.equal(response.status,206);assert.equal(response.headers.get('content-range'),`bytes ${start}-${end}/${size}`);
      const data=Buffer.from(await response.arrayBuffer()),handle=await open(file);const expected=Buffer.alloc(end-start+1);await handle.read(expected,0,expected.length,start);await handle.close();assert.deepEqual(data,expected);
    }
    const invalid=await fetch(url,{headers:{Range:`bytes=${size}-`}});assert.equal(invalid.status,416);assert.equal(invalid.headers.get('content-range'),`bytes */${size}`);
    const multi=await fetch(url,{headers:{Range:'bytes=0-1,4-5'}});assert.equal(multi.status,416);
  }finally{server.closeAllConnections();await new Promise(r=>server.close(r));}
});
