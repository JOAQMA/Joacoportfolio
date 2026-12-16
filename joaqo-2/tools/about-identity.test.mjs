import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.js';
import {createAboutCharacter} from '../about-character.js';
import {galleryProjects,projectContent,previewRanges,copy,aboutCharacterVideo,links} from '../config.js';
import {theme,distantBackground} from '../theme.js';

test('landscape-first slots preserve all project identities and exact independent intervals',()=>{
  assert.deepEqual(galleryProjects.map(p=>p.id),[1,2,6,0,3,4,5,7]);
  const planes=galleryProjects.flatMap(p=>p.previews.map((preview,index)=>({p,preview,index})));
  assert.equal(planes.length,24);assert.equal(new Set(planes.map(t=>t.preview.src)).size,24);
  let portraitSeen=false;
  for(const p of galleryProjects){
    if(p.aspectRatio<1)portraitSeen=true;else assert.equal(portraitSeen,false);
    assert.equal(p.aspectRatio,p.native.width/p.native.height);
    assert.equal(p,projectContent[p.id]);
  }
  for(const {p,preview,index} of planes){
    assert.deepEqual([preview.start,preview.end],previewRanges[p.id][index]);
    assert.equal(preview.role,['beginning','middle','ending'][index]);
    assert.ok(preview.src.includes(`project-${p.id}-${preview.role}`));
  }
});

test('exact biography, sampled reference identity, actual character source and exact contact links',()=>{
  assert.equal(copy.en.biography.join(' '),'Video Editor. Wired for storytelling. Driven by sound, motion, and the endless possibilities of the digital world. Cinema, video games, and documentaries form the foundation of his creative programming.');
  assert.equal(copy.en.biography.length,3);assert.equal(copy.es.biography.length,3);
  assert.ok(copy.es.biography.join(' ').includes('programación creativa.'));
  assert.equal(theme.accent,'#397BFF');assert.equal(theme.interface,'#397BFF');
  assert.deepEqual(distantBackground.palette,{shadow:'#1125C4',dark:'#1125C4',main:'#1125C4',highlight:'#1125C4'});
  assert.equal(theme.secondary,'#7627C4');assert.equal(theme.tertiary,'#2B4C5E');
  assert.equal(aboutCharacterVideo,'./assets/about/character-alpha-packed.mp4');
  assert.deepEqual(links,{instagram:'https://www.instagram.com/oqaoj/',x:'https://x.com/oqaoj6',email:'joacooomansi@gmail.com'});
});

test('optional character is lazy, native-aspect, world-space and pauses/resumes without seeking or rotating',async()=>{
  const descriptor=Object.getOwnPropertyDescriptor(globalThis,'document');
  const videos=[],listeners={};
  class Video extends EventTarget{
    videoWidth=1080;videoHeight=1920;paused=true;currentTime=0;readyState=4;
    play(){this.paused=false;return Promise.resolve();}
    pause(){this.paused=true;}
  }
  try{
    globalThis.document={baseURI:'http://localhost/joaqo-2/',hidden:false,
      addEventListener(name,cb){(listeners[name]||=[]).push(cb);},
      createElement(){const v=new Video();videos.push(v);return v;}};
    const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(50,16/9,.1,10000);
    camera.position.z=.5;
    const attached=[];
    const args={THREE,scene,camera,pixelation:{attach:tile=>attached.push(tile)}};
    const context={progress:13800,start:13800,contactAt:17250,mode:'explore',dt:1/60};
    const empty=createAboutCharacter(args);empty.update(context);
    assert.equal(videos.length,0);assert.equal(scene.children.length,0);assert.equal(empty.snapshot().resources,0);
    const invalid=createAboutCharacter({...args,source:'javascript:alert(1)'});invalid.update(context);assert.equal(videos.length,0);
    // A deliberately test-only URL on mocked video; no fake production asset.
    const character=createAboutCharacter({...args,source:'https://example.invalid/test-only-video'});
    character.update({...context,progress:0});assert.equal(videos.length,0);
    character.update({...context,progress:context.start-1600});assert.equal(videos.length,1);
    assert.equal(attached.length,1);assert.equal(attached[0].character,true);assert.equal(character.getTile(),attached[0]);
    assert.equal(character.getTile().material.blending,THREE.NormalBlending);
    const v=videos[0];v.dispatchEvent(new Event('loadedmetadata'));v.dispatchEvent(new Event('loadeddata'));
    for(let i=0;i<30;i++)character.update(context);
    await Promise.resolve();let state=character.snapshot();
    assert.equal(state.aspect,1080/1920);assert.ok(state.playing);assert.ok(state.visible);
    assert.equal(state.position[0],0);assert.ok(state.position[1]>0);
    assert.equal(v.muted,true);assert.equal(v.defaultMuted,true);assert.equal(v.loop,true);assert.equal(v.playsInline,true);
    assert.equal(state.scale[0]/state.scale[1],state.aspect);assert.deepEqual(state.rotation,[0,0,0,'XYZ']);
    const originalPosition=state.position;v.currentTime=4;
    // Vertical mouse-look and pitch change the view, never the journey anchor.
    for(const y of [-800,800]){
      camera.position.y=y;camera.rotation.x=y/4000;
      character.update(context);
      assert.deepEqual(character.snapshot().position,originalPosition);
      assert.deepEqual(character.snapshot().scale,state.scale);
      await Promise.resolve();
    }
    camera.position.y=0;camera.rotation.x=0;
    character.update({...context,progress:14500});assert.notDeepEqual(character.snapshot().position,originalPosition);
    character.update({...context,progress:17250});assert.equal(v.paused,true);
    character.update(context);await Promise.resolve();assert.equal(v.paused,false);assert.equal(v.currentTime,4);assert.equal(videos.length,1);
    character.update({...context,reduced:true});assert.equal(v.paused,true);assert.equal(character.snapshot().visible,false);
    character.update(context);await Promise.resolve();globalThis.document.hidden=true;
    listeners.visibilitychange.forEach(cb=>cb());assert.equal(v.paused,true);
    globalThis.document.hidden=false;character.update(context);await Promise.resolve();assert.equal(v.paused,false);
    v.dispatchEvent(new Event('error'));assert.equal(character.configured,false);assert.equal(character.snapshot().visible,false);
  }finally{if(descriptor)Object.defineProperty(globalThis,'document',descriptor);else delete globalThis.document;}
});
