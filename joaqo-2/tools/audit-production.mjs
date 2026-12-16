// Local audit, never included in the public build. Optional first argument: ffprobe.
import {readdir,stat,open,writeFile,mkdir,readFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {projectContent,aboutCharacterVideo} from '../config.js';
const root=path.resolve(fileURLToPath(new URL('../../',import.meta.url))),out=path.join(root,'dist');
const probe=process.argv[2]||'ffprobe',encoder=path.join(path.dirname(probe),process.platform==='win32'?'ffmpeg.exe':'ffmpeg');
const base=process.env.AUDIT_URL||'http://127.0.0.1:4177/';
const sources=[];
for(const project of Object.values(projectContent)){
  assert.match(project.youtubeId,/^[A-Za-z0-9_-]{11}$/);
  assert.equal(project.video,undefined,'Local full-length playback URL remains');
  assert.ok(!await stat(path.join(out,project.sourceFile)).then(()=>true,()=>false),'Full MP4 published');
  for(const clip of project.previews)sources.push({kind:'preview',project:project.id,role:clip.role,file:clip.src.replace(/^\.\//,''),expected:clip.end-clip.start});
}
sources.push({kind:'character',file:aboutCharacterVideo.replace(/^\.\//,'')});
async function atoms(file){
  const handle=await open(file),size=(await handle.stat()).size,result=[];
  try{let offset=0;while(offset+8<=size){const b=Buffer.alloc(16);await handle.read(b,0,16,offset);let length=b.readUInt32BE(0);const type=b.toString('ascii',4,8);if(length===1)length=Number(b.readBigUInt64BE(8));if(!length)length=size-offset;if(length<8)break;result.push({type,offset,length});offset+=length;}}finally{await handle.close();}return result;
}
const results=[];
for(const source of sources){
  const file=path.join(out,source.file),bytes=(await stat(file)).size;
  const p=spawnSync(probe,['-v','error','-show_streams','-show_format','-of','json',file],{encoding:'utf8',windowsHide:true});assert.equal(p.status,0,p.stderr);
  const meta=JSON.parse(p.stdout),video=meta.streams.find(s=>s.codec_type==='video'),audio=meta.streams.find(s=>s.codec_type==='audio');
  assert.equal(video.codec_name,'h264');assert.equal(video.pix_fmt,'yuv420p');if(source.kind==='full')assert.ok(audio,`No audio: ${source.file}`);
  const duration=Number(meta.format.duration);if(source.expected)assert.ok(Math.abs(duration-source.expected)<.2,`Duration mismatch: ${source.file}`);
  const decode=spawnSync(encoder,['-v','error','-ss',String(Math.min(1,duration/2)),'-i',file,'-frames:v','2','-f','null','-'],{encoding:'utf8',windowsHide:true});assert.equal(decode.status,0,decode.stderr);
  const url=new URL(source.file.split('/').map(encodeURIComponent).join('/'),base);
  const head=await fetch(url,{method:'HEAD'});assert.equal(head.status,200);assert.equal(Number(head.headers.get('content-length')),bytes);assert.ok(head.headers.get('content-type').startsWith('video/mp4'));
  const range=await fetch(url,{headers:{Range:'bytes=0-63'}});assert.equal(range.status,206);assert.equal((await range.arrayBuffer()).byteLength,64);
  const boxes=await atoms(file),fastStart=boxes.findIndex(b=>b.type==='moov')<boxes.findIndex(b=>b.type==='mdat');
  results.push({...source,bytes,duration,codec:video.codec_name,pixelFormat:video.pix_fmt,width:video.width,height:video.height,audio:audio?.codec_name||null,bitrate:Number(meta.format.bit_rate),fastStart,http:head.status,range:range.status,decoded:true});
}
async function walk(dir,prefix=''){let files=[];for(const e of await readdir(dir,{withFileTypes:true})){const rel=prefix+e.name;if(e.isDirectory())files.push(...await walk(path.join(dir,e.name),rel+'/'));else files.push(rel);}return files;}
const files=await walk(out);assert.equal(files.filter(f=>f.endsWith('.mp4')).length,25);assert.equal(files.filter(f=>f.endsWith('.jpg')).length,24);
assert.ok(!files.some(f=>/(?:^|\/)(?:\.|tools|evidence|node_modules)|prototype|\.test\.|\.mjs$|\.json$/.test(f)));
for(const name of files){const response=await fetch(new URL(name.split('/').map(encodeURIComponent).join('/'),base),{method:'HEAD'});assert.equal(response.status,200,`HTTP missing ${name}`);}
for(const name of files.filter(f=>/\.(js|css|html)$/.test(f))){
  const source=await readFile(path.join(out,name),'utf8');
  const credentials=/(?:-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|AKIA[0-9A-Z]{16}|gh[pousr]_[A-Za-z0-9]{30,}|sk_live_[A-Za-z0-9]+|(?:api[_-]?key|client[_-]?secret|password)\s*[:=]\s*['"][^'"]{12,}['"])/i;
  assert.ok(!credentials.test(source),`Possible credential in ${name}; inspect locally before publishing`);
}
for(const name of ['.env','package.json','server.mjs','tools/build-production.mjs','evidence/production/media-audit.json','void-prototype/index.html'])assert.notEqual((await fetch(new URL(name,base),{method:'HEAD'})).status,200,`Development file exposed: ${name}`);
await mkdir(path.join(root,'joaqo-2/evidence/production'),{recursive:true});
await writeFile(path.join(root,'joaqo-2/evidence/production/media-audit.json'),JSON.stringify({created:new Date().toISOString(),files:files.length,media:results,totalBytes:results.reduce((s,m)=>s+m.bytes,0)},null,2));
console.log(JSON.stringify({files:files.length,media:results.length,full:results.filter(r=>r.kind==='full').length,previews:results.filter(r=>r.kind==='preview').length,character:results.filter(r=>r.kind==='character').length,notFastStart:results.filter(r=>!r.fastStart).map(r=>r.file),fullBitratesMbps:results.filter(r=>r.kind==='full').map(r=>({file:r.file,mbps:Number((r.bitrate/1e6).toFixed(2))})),allDecodeAndHttpPassed:true},null,2));
