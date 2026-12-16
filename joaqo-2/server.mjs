// Dedicated preview server: MP4 seeking needs real byte-range responses.
// Serves existing originals directly; never remuxes or rewrites source files.
import http from 'node:http';
import {createReadStream} from 'node:fs';
import {stat} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const workspace=fileURLToPath(new URL('../',import.meta.url));
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.cur':'image/x-icon','.mp4':'video/mp4','.webm':'video/webm','.woff2':'font/woff2','.txt':'text/plain','.md':'text/plain'};
export function createPreviewServer(root=workspace){
  return http.createServer(async(req,res)=>{
    if(!['GET','HEAD'].includes(req.method)){res.writeHead(405,{Allow:'GET, HEAD'});return res.end();}
    try{
      const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
      if(pathname==='/'){res.writeHead(302,{Location:'/joaqo-2/'});return res.end();}
      const file=path.resolve(root,'.'+(pathname.endsWith('/')?pathname+'index.html':pathname));
      const relative=path.relative(root,file);
      if(relative.startsWith('..')||path.isAbsolute(relative)||relative.split(path.sep).some(s=>s.startsWith('.'))){res.writeHead(403);return res.end();}
      const info=await stat(file);if(!info.isFile()){res.writeHead(404);return res.end();}
      const headers={'Content-Type':types[path.extname(file).toLowerCase()]||'application/octet-stream','Accept-Ranges':'bytes','Cache-Control':'no-cache','Last-Modified':info.mtime.toUTCString()};
      let start=0,end=info.size-1,status=200;
      if(req.headers.range){
        const range=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range);
        if(!range||(!range[1]&&!range[2])){res.writeHead(416,{...headers,'Content-Range':`bytes */${info.size}`});return res.end();}
        if(!range[1])start=Math.max(0,info.size-Number(range[2]));
        else{start=Number(range[1]);if(range[2])end=Math.min(end,Number(range[2]));}
        if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||start>end||start>=info.size){res.writeHead(416,{...headers,'Content-Range':`bytes */${info.size}`});return res.end();}
        status=206;headers['Content-Range']=`bytes ${start}-${end}/${info.size}`;
      }
      headers['Content-Length']=info.size?end-start+1:0;res.writeHead(status,headers);
      if(req.method==='HEAD'||!info.size)return res.end();
      const stream=createReadStream(file,{start,end});stream.on('error',()=>res.destroy());res.on('close',()=>stream.destroy());stream.pipe(res);
    }catch(error){if(!res.headersSent)res.writeHead(error instanceof URIError?400:404);res.end();}
  });
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const port=Number(process.env.JOAQO_PORT)||4176;
  createPreviewServer().listen(port,'127.0.0.1',()=>console.log(`JOAQO (byte-range video): http://127.0.0.1:${port}/joaqo-2/`));
}
