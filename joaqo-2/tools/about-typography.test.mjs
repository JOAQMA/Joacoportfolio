import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.js';
import {createAboutTypography} from '../about-typography.js';
import {copy} from '../config.js';

test('font-only wave completes without scroll, keeps fixed dimensions, debounces and rearms only after departure',()=>{
  const globals=['document','innerWidth','innerHeight'];
  const descriptors=globals.map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]);
  class Element{
    children=[];style={setProperty(){}};dataset={};offsetHeight=512;
    classList={add(){},remove(){}};
    listeners={};
    addEventListener(type,callback){(this.listeners[type]||=[]).push(callback);}
    append(...nodes){this.children.push(...nodes);}
    replaceChildren(){this.children=[];}
    getContext(){return{measureText:()=>({width:40})};}
  }
  try{
    globalThis.document={createElement:()=>new Element(),createTextNode:text=>({textContent:text})};
    globalThis.innerWidth=1920;globalThis.innerHeight=1080;
    const camera=new THREE.PerspectiveCamera(50,16/9,.1,10000),root=new Element();
    const text=createAboutTypography({THREE,camera,root});text.rebuild(copy.en.biography);
    const nodes=[];const visit=node=>{nodes.push(node);node.children?.forEach(visit);};visit(root);
    assert.equal(nodes.filter(node=>node.className==='about-fragment').length,0);
    const state={p:13800,start:13800,spacing:1200,contactAt:17250,mode:'explore',reduced:false,alongside:false};
    const update=now=>text.update({...state,now});
    update(0);assert.equal(text.snapshot().phase,'font-wave');assert.equal(text.snapshot().runs,1);
    const dimensions=text.snapshot().sections.map(s=>[s.width,s.height]);
    update(500);assert.equal(text.snapshot().phase,'font-wave');
    const faces=nodes.filter(node=>node.className==='about-face');
    assert.ok(faces.some(face=>face.style.color==='var(--joaqo-secondary)'));
    assert.ok(faces.every(face=>Boolean(face.style.fontFamily)===Boolean(face.style.color)));
    update(850);assert.equal(text.snapshot().phase,'font-wave');
    update(1100);assert.equal(text.snapshot().phase,'complete');
    assert.ok(faces.every(face=>!face.style.fontFamily&&!face.style.color));
    update(10000);assert.equal(text.snapshot().phase,'complete');
    assert.deepEqual(text.snapshot().sections.map(s=>[s.width,s.height]),dimensions);
    for(let i=0;i<10;i++)text.update({...state,p:13800+i%2*15,now:11000+i*100});
    assert.equal(text.snapshot().runs,1);
    text.update({...state,p:17250,now:13000});text.update({...state,p:17250,now:14000});
    update(14500);assert.equal(text.snapshot().runs,2);
    update(18000);
    const paragraph=root.children[0],hoverTime=performance.now();
    paragraph.listeners.pointerenter[0]({pointerType:'mouse'});
    assert.equal(text.isHovered(),true);assert.equal(text.snapshot().sections[0].lastTrigger,'hover');
    const hoverRuns=text.snapshot().runs;
    paragraph.listeners.pointerleave[0]();text.update({...state,now:hoverTime+2500});
    assert.equal(text.isHovered(),false);assert.equal(text.snapshot().phase,'complete');
    paragraph.listeners.pointerenter[0]({pointerType:'mouse'});assert.equal(text.snapshot().runs,hoverRuns+1);
    text.rebuild(copy.es.biography);assert.equal(text.snapshot().glyphs,copy.es.biography.join('').replaceAll(' ','').length);
    text.update({...state,reduced:true,now:15000});assert.equal(text.snapshot().phase,'idle');
    assert.ok(text.snapshot().sections.every(s=>!s.visible));
  }finally{
    for(const [key,descriptor] of descriptors){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];}
  }
});
