// No transpilation: publish only the current app's runtime files and media.
import {readdir, mkdir, copyFile, readFile, stat, lstat, rm} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {projectContent, aboutCharacterVideo} from '../config.js';

const root=path.resolve(fileURLToPath(new URL('../../',import.meta.url)));
const app=path.join(root,'joaqo-2'),out=path.join(root,'dist');
// Follow actual entry-point imports rather than publishing dormant source files.
const files=[],seen=new Set();
async function visit(name){
  if(seen.has(name))return;seen.add(name);files.push(name);
  if(!/\.(js|css|html)$/.test(name))return;
  const source=await readFile(path.join(app,name),'utf8');
  for(const match of source.matchAll(/(?:from\s*|import\s*)['"](\.[^'"]+)['"]|(?:src|href)=['"](\.[^'"]+)['"]|url\(['"]?(\.[^)'"]+)['"]?\)/g)){
    const ref=(match[1]||match[2]||match[3]).split(/[?#]/)[0];
    const resolved=path.posix.normalize(path.posix.join(path.posix.dirname(name),ref));
    if(resolved.startsWith('../'))throw Error(`Entry-point dependency leaves the app: ${resolved}`);
    await visit(resolved);
  }
}
await visit('index.html');
files.push('vendor/three.module.js','vendor/THREE-LICENSE.txt','vendor/sora.woff2','vendor/SORA-OFL.txt','vendor/roboto-mono-light.woff2','vendor/ROBOTO-MONO-OFL.txt','assets/cursor-interface-blue.cur',aboutCharacterVideo.replace(/^\.\//,''));
for(const project of Object.values(projectContent))for(const clip of project.previews)files.push(clip.src.replace(/^\.\//,''),clip.poster.replace(/^\.\//,''));
const entries=[...new Set(files)].map(name=>({source:path.join(app,name),name}));
// Check every path component with exact casing, even on Windows.
async function exactFile(file){
  let current=root;
  for(const part of path.relative(root,file).split(path.sep)){
    if(!(await readdir(current)).includes(part))throw Error(`Missing or incorrectly capitalized asset: ${file}`);
    current=path.join(current,part);
  }
  if(!(await stat(file)).isFile())throw Error(`Not a file: ${file}`);
}
for(const entry of entries){
  await exactFile(entry.source);
  if((await stat(entry.source)).size > 25*1024*1024)throw Error('Cloudflare Pages file exceeds 25 MiB: '+entry.name);
}
const publicNames=new Set(entries.map(entry=>entry.name.replaceAll('\\','/')));
let references=0;
for(const entry of entries.filter(entry=>/\.(js|css|html)$/.test(entry.name))){
  const source=await readFile(entry.source,'utf8');
  if(/(?:file:\/\/\/|[A-Za-z]:\\Users\\|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|AKIA[0-9A-Z]{16})/.test(source))throw Error(`Local path or credential in ${entry.name}`);
  const refs=[...source.matchAll(/(?:from\s*|import\s*)['"](\.[^'"]+)['"]|(?:src|href)=['"](\.[^'"]+)['"]|url\(['"]?(\.[^)'"]+)['"]?\)/g)];
  for(const match of refs){
    const ref=(match[1]||match[2]||match[3]).split(/[?#]/)[0];
    const resolved=path.posix.normalize(path.posix.join(path.posix.dirname(entry.name),ref));
    if(!publicNames.has(resolved))throw Error(`Unpublished dependency: ${entry.name} -> ${ref}`);
    references++;
  }
}
// Only delete the fixed build directory inside this repository; never source assets.
if(path.dirname(out)!==root||path.basename(out)!=='dist')throw Error('Unsafe output directory');
try{if((await lstat(out)).isSymbolicLink())throw Error('Output must not be a symlink');}catch(error){if(error.code!=='ENOENT')throw error;}
await rm(out,{recursive:true,force:true});
let bytes=0;
for(const entry of entries){const target=path.join(out,entry.name);await mkdir(path.dirname(target),{recursive:true});await copyFile(entry.source,target);bytes+=(await stat(target)).size;}
console.log(`Built ${entries.length} files (${(bytes/1e6).toFixed(1)} MB) into dist; ${references} static dependencies checked with exact case.`);
console.log('Includes 24 optimized previews, 24 posters and the alpha-packed character. Full projects use YouTube; original full MP4s, prototypes, evidence and tools are not public.');
