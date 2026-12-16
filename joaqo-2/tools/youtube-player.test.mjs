import {test} from 'node:test';
import assert from 'node:assert/strict';
import {projectContent,youtubeIds,galleryProjects} from '../config.js';
import {youtubeEmbedUrl,youtubeWatchUrl,createYouTubePlayer} from '../youtube-player.js';

test('all eight YouTube identities retain their 24 optimized gallery associations',()=>{
  assert.deepEqual(Object.values(youtubeIds),['hZGYKppzLzc','Bn5rHDWR5SY','Qg3VA8HN9fs','MIPe4W-BFws','iPv1a3-3e6A','hTDLwPA0ImI','ZWXrm9DyXew','7iKXC5Z9y90']);
  assert.deepEqual(galleryProjects.map(p=>p.id),[1,2,6,0,3,4,5,7]);
  for(const project of Object.values(projectContent)){
    assert.equal(project.video,undefined);
    for(const clip of project.previews)assert.equal(clip.src,`./optimized-previews/review-v2/project-${project.id}-${clip.role}.mp4`);
    const url=new URL(youtubeEmbedUrl(project.youtubeId,{origin:'https://joaqo.example/path',language:'es'}));
    assert.equal(url.origin,'https://www.youtube-nocookie.com');assert.equal(url.pathname,'/embed/'+project.youtubeId);
    assert.equal(url.searchParams.get('origin'),'https://joaqo.example');assert.equal(url.searchParams.get('hl'),'es');
    assert.equal(url.searchParams.get('autoplay'),'1');assert.equal(url.searchParams.get('controls'),'1');assert.equal(url.searchParams.get('playsinline'),'1');
    assert.equal(new URL(youtubeWatchUrl(project.youtubeId)).searchParams.get('v'),project.youtubeId);
  }
});

function host(){return {hidden:true,children:[],properties:{},classes:{},replaceChildren(...nodes){this.children=nodes;},style:{setProperty(key,value){this[key]=value;}},classList:{toggle(key,value){this[key]=value;}},ownerDocument:{createElement(tag){assert.equal(tag,'iframe');return {events:{},addEventListener(name,callback){this.events[name]=callback;}};}}};}
test('YouTube frames load on demand, fit portrait/landscape, and are removed on close',()=>{
  const container=host();let errors=0;
  const player=createYouTubePlayer({host:container,origin:'https://joaqo.example',onError:()=>errors++});
  assert.equal(container.children.length,0);
  player.open({id:youtubeIds[1],title:'Haiti',aspectRatio:16/9,language:'en'});
  const first=container.children[0];assert.equal(first.title,'Haiti');assert.equal(first.referrerPolicy,'strict-origin-when-cross-origin');assert.equal(first.allowFullscreen,true);
  assert.equal(container.style['--project-aspect'],'1.7777777778');assert.equal(container.hidden,false);
  player.open({id:youtubeIds[3],title:'Joey',aspectRatio:9/16,language:'es'});
  assert.notEqual(container.children[0],first);assert.equal(container.children.length,1);assert.equal(container.style['--project-aspect'],'0.5625');
  first.events.error();assert.equal(errors,0,'Stale embed must not show an error for the next project');
  player.setTitle('Translated title');assert.equal(container.children[0].title,'Translated title');
  container.children[0].events.error();assert.equal(errors,1);
  player.close();assert.equal(container.children.length,0);assert.equal(container.hidden,true);
});
test('malformed YouTube IDs never create an embed',()=>{
  const container=host();let errors=0;
  const player=createYouTubePlayer({host:container,onError:()=>errors++});
  assert.equal(player.open({id:'hZGYKppzLzc-',title:'Invalid',aspectRatio:9/16}),false);
  assert.equal(container.children.length,0);assert.equal(errors,1);
  assert.throws(()=>youtubeEmbedUrl('../bad'));
});

test('autoplay attempts use the official API; blocked playback exposes manual Play and stale callbacks stay inert',async()=>{
  const container=host(),states=[];let events,plays=0,destroys=0;
  const API={Player:class{constructor(iframe,options){events=options.events;}playVideo(){plays++;}destroy(){destroys++;}}};
  const player=createYouTubePlayer({host:container,onPlayback:state=>states.push(state),loadAPI:()=>Promise.resolve(API)});
  player.open({id:youtubeIds[1],title:'Haiti',aspectRatio:16/9,language:'en'});
  assert.equal(new URL(container.children[0].src).searchParams.get('enablejsapi'),'1');
  await Promise.resolve();const first=events;
  const target={playVideo(){plays++;}};
  events.onReady({target});assert.equal(plays,1);
  events.onAutoplayBlocked();assert.equal(states.at(-1),'blocked');assert.equal(plays,1,'blocking never causes an automatic retry');
  player.play();assert.equal(plays,2);
  events.onStateChange({data:1});assert.equal(states.at(-1),'playing');
  player.close();assert.equal(destroys,1);assert.equal(container.children.length,0);
  first.onReady({target});first.onAutoplayBlocked();assert.equal(plays,2);assert.equal(states.at(-1),'closed');
});

test('API load failures retain native controls and a usable fallback without a forced autoplay retry',async()=>{
  const container=host(),states=[];
  const player=createYouTubePlayer({host:container,onPlayback:s=>states.push(s),loadAPI:()=>Promise.reject(Error('blocked'))});
  player.open({id:youtubeIds[3],title:'Joey',aspectRatio:9/16,language:'en'});
  await Promise.resolve();await Promise.resolve();
  assert.equal(states.at(-1),'native');assert.equal(container.children.length,1);
  assert.equal(new URL(container.children[0].src).searchParams.get('controls'),'1');
  player.close();assert.equal(states.at(-1),'closed');
});
