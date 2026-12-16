import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createPreviewServer} from '../server.mjs';
const output=fileURLToPath(new URL('../../dist/',import.meta.url));
const server=createPreviewServer(output);
// The development server's legacy / redirect is inappropriate for the built root.
const [serve]=server.listeners('request');
server.removeAllListeners('request');
server.on('request',(req,res)=>{const url=new URL(req.url,'http://localhost');if(url.pathname==='/')req.url='/index.html'+url.search;serve(req,res);});
const port=Number(process.env.PORT)||4177;
server.listen(port,'127.0.0.1',()=>console.log(`JOAQO production preview: http://127.0.0.1:${port}/ (${path.basename(output)})`));
