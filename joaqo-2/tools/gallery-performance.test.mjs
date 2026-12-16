import {test} from 'node:test';
import assert from 'node:assert/strict';
import {updateGalleryVisibility} from '../gallery-visibility.js';
import {createVideoPreviews} from '../video-previews.js';
import {projectContent} from '../config.js';

const tile=()=>({loaded:true,material:{opacity:0},mesh:{visible:false}});
test('spatial lifetime stays independent of proximity, with reversible hysteresis at any refresh rate',()=>{
  for(const hz of [30,60,120]){
    const t=tile(),step=distance=>updateGalleryVisibility(t,{distance,dt:1/hz});
    for(let i=0;i<hz;i++)step(500);
    for(const distance of [300,200,100,1,100,200,300]){step(distance);assert.ok(t.mesh.visible);assert.ok(t.material.opacity>.99);}
    step(3200);assert.equal(t.visibility.inside,false);assert.ok(t.visibility.alpha>0);
    for(const distance of [3000,2950,3050,3000]){step(distance);assert.equal(t.visibility.inside,false);}
    const before=t.visibility.alpha;step(2800);assert.ok(t.visibility.alpha>before);
    for(let i=0;i<hz;i++)step(1000);
    assert.equal(t.visibility.alpha,1);
    for(let i=0;i<Math.ceil(hz*.45);i++)updateGalleryVisibility(t,{distance:1000,dt:1/hz,eligible:false});
    assert.ok(t.visibility.alpha<1e-12);assert.ok(t.material.opacity<1e-12);
  }
});

test('24 clips keep their identities; playback is bounded, paused frames persist, and cached resumes do not seek',async()=>{
  const originals=Object.fromEntries(['document','location','addEventListener'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
  const videos=[];
  class Video extends EventTarget{
    paused=true;readyState=2;currentTime=0;duration=15;seeking=false;seeks=0;loads=0;
    set src(value){this.source=value;this.loads++;this.currentTime=0;queueMicrotask(()=>{this.dispatchEvent(new Event('loadedmetadata'));this.dispatchEvent(new Event('loadeddata'));});}
    play(){this.paused=false;return Promise.resolve();}
    pause(){this.paused=true;}
  }
  class Matrix4{multiplyMatrices(){return this;}}
  class Frustum{setFromProjectionMatrix(){}intersectsObject(mesh){return mesh.inView;}}
  class VideoTexture{constructor(video){this.video=video;}update(){this.uploads=(this.uploads||0)+1;}}
  try{
    globalThis.document={hidden:false,addEventListener(){},createElement(){const v=new Video();videos.push(v);return v;}};
    globalThis.location={href:'http://localhost/joaqo-2/'};globalThis.addEventListener=()=>{};
    const tiles=Object.values(projectContent).flatMap(p=>p.previews.map(preview=>({
      id:p.id*3+['beginning','middle','ending'].indexOf(preview.role),project:p.id,preview,
      loaded:true,distance:500,posterTexture:{poster:preview.poster},material:{opacity:1},
      mesh:{visible:true,inView:false,updateWorldMatrix(){}}
    })));
    assert.equal(tiles.length,24);assert.equal(new Set(tiles.map(t=>t.preview.src)).size,24);
    const scheduler=createVideoPreviews({THREE:{Matrix4,Frustum,VideoTexture},tiles,settings:{maxActive:3},camera:{updateMatrixWorld(){}}});
    let now=0;
    async function frame(){scheduler.update(now+=200,{mode:'explore',velocity:0,reduced:false});await Promise.resolve();}
    for(let i=0;i<3;i++)tiles[i].mesh.inView=true;
    for(let i=0;i<4;i++)await frame();
    assert.equal(videos.length,3);assert.equal(videos.filter(v=>!v.paused).length,3);
    const maps=tiles.slice(0,3).map(t=>t.material.map),loads=videos.map(v=>v.loads);
    videos[0].currentTime=2;
    scheduler.suspend();
    assert.ok(videos.every(v=>v.paused));
    tiles.slice(0,3).forEach((t,i)=>{assert.equal(t.material.map,maps[i]);assert.ok(t.mesh.visible);});
    const texture=maps[0];texture.update();assert.equal(texture.uploads,undefined);
    await frame();assert.equal(videos[0].currentTime,2);assert.deepEqual(videos.map(v=>v.loads),loads);
    texture.update();assert.equal(texture.uploads,1);
    for(let base=3;base<24;base+=3){
      tiles.forEach(t=>{t.mesh.inView=t.id>=base&&t.id<base+3;});
      for(let i=0;i<4;i++){await frame();assert.ok(videos.filter(v=>!v.paused).length<=3);}
    }
    assert.equal(videos.length,6);assert.equal(scheduler.snapshot().assignments,24);
    assert.ok(scheduler.snapshot().reuses>0);
    const assigned=scheduler.snapshot().assignments;
    scheduler.update(now+=200,{mode:'explore',velocity:100,reduced:false});
    assert.ok(videos.every(v=>v.paused));assert.equal(scheduler.snapshot().assignments,assigned);
    assert.ok(scheduler.snapshot().active.every(e=>e.retainedFrame));
    assert.ok(tiles.every(t=>t.loaded&&t.mesh.visible));
  }finally{
    for(const [key,descriptor] of Object.entries(originals)){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];}
  }
});
