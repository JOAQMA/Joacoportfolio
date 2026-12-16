import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.js';
import {createJourney} from '../journey.js';

test('journey input is unbounded and all superspeed routes go forward while manual reversal stays available',()=>{
  const keys=['document','ResizeObserver','matchMedia','addEventListener'];
  const saved=keys.map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]);
  class Element{children=[];offsetHeight=512;style={setProperty(){}};dataset={};classList={toggle(){},add(){},remove(){}};
    append(...nodes){this.children.push(...nodes);}replaceChildren(){this.children=[];}addEventListener(){}
    getContext(){return{measureText:()=>({width:40})};}}
  try{
    const nodes=new Map();
    globalThis.document={baseURI:'http://localhost/joaqo-2/',hidden:false,body:new Element(),fonts:{ready:{then(){}}},
      querySelector(key){if(!nodes.has(key))nodes.set(key,new Element());return nodes.get(key);},
      createElement:()=>new Element(),createTextNode:text=>({textContent:text}),addEventListener(){}};
    globalThis.ResizeObserver=class{observe(){}};globalThis.matchMedia=()=>({matches:false,addEventListener(){}});globalThis.addEventListener=()=>{};
    const motion={target:-3000,current:-3000,direction:-1,velocity:0};
    const journey=createJourney({THREE,scene:new THREE.Scene(),camera:new THREE.PerspectiveCamera(50,16/9,.1,10000),motion,span:12000});
    assert.equal(journey.contactAt,17700);assert.equal(journey.cycleLength,21000);
    assert.equal(journey.getState().progress,15000);
    assert.equal(journey.idleAllowed(),true);journey.advanceIdle(1);assert.equal(motion.target,-3090);
    motion.current=motion.target=12000-17700;
    assert.equal(journey.idleAllowed(),true);journey.advanceIdle(1);assert.equal(motion.target,-5790);
    // Forward and reverse wheel input cross CONTACT and the seam without clamps.
    for(const progress of [17700,20999,21001,-1,-21001,21000*1000000+123]){
      motion.current=motion.target=12000-progress;
      journey.scrollBy(-120);assert.equal(motion.target,12000-progress-120);
      journey.scrollBy(240);assert.equal(motion.target,12000-progress+120);
      journey.beforeFrame(performance.now());assert.equal(motion.current,12000-progress);
    }
    // All superspeed destinations follow their next unwrapped occurrence.
    motion.current=motion.target=12000;
    let now=performance.now();journey.travel(4500);assert.equal(motion.direction,-1);
    journey.beforeFrame(now+450);assert.ok(motion.target<12000&&motion.target>7500);
    assert.equal(motion.current,12000); // starting travel never teleports the camera
    journey.beforeFrame(now+5000);assert.equal(motion.target,7500);
    motion.current=7500;assert.equal(journey.idleAllowed(),false);
    journey.travel(1500);assert.equal(motion.direction,-1);
    journey.beforeFrame(performance.now()+5000);assert.equal(motion.target,12000-22500);
    motion.current=motion.target;journey.beforeFrame(performance.now());assert.equal(motion.velocity,0);
    assert.equal(journey.getState().progress,22500);assert.equal(journey.cycleProgress(),1500);
    journey.cancel();assert.equal(journey.idleAllowed(),true);
    // ABOUT, CONTACT and home use the same forward-only route across cycles.
    for(const destination of ['about','contact','home','about']){
      const before=journey.getState().progress;journey.travel(destination);
      assert.equal(motion.direction,-1);journey.beforeFrame(performance.now()+5000);
      const target=12000-motion.target;assert.ok(target>before);
      motion.current=motion.target;
    }
    // Manual reverse input also crosses the previous cycle's seam.
    journey.cancel();motion.current=motion.target=12001;journey.scrollBy(100);
    journey.beforeFrame(performance.now());assert.equal(motion.target,12101);
    assert.equal(journey.cycleProgress(),20999);
    motion.target=12000-1e12;
    for(let i=0;i<10000;i++)journey.scrollBy(-.01);
    assert.equal(motion.target,12000-1e12-100,'tiny deltas retain compensated precision over long travel');

  }finally{for(const [key,descriptor] of saved){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];}}
});
