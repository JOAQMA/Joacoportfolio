import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.js';
import {createAtmosphericLight} from '../atmospheric-light.js';

const originalDocument=Object.getOwnPropertyDescriptor(globalThis,'document');
before(()=>{globalThis.document={body:{classList:{contains:()=>false}}};});
after(()=>{if(originalDocument)Object.defineProperty(globalThis,'document',originalDocument);else delete globalThis.document;});

function fixture(){
  const scene=new THREE.Scene();
  const field=createAtmosphericLight({THREE,scene});
  const advance=(velocity,frames=180,options={})=>{
    for(let i=0;i<frames;i++)field.update(12000,'explore',{velocity,dt:1/60,...options});
    return field.snapshot()[0];
  };
  return {scene,field,advance};
}

test('nebula warp follows signed travel velocity, settles, and ignores ordinary motion',()=>{
  const {advance}=fixture();
  assert.equal(advance(90).warp,0);
  assert.equal(advance(700).warp,0);
  assert.equal(advance(-700).warp,0);
  assert.ok(advance(5000).warp>.99);
  assert.equal(advance(0).warp,0);
  assert.ok(advance(-5000).warp<-.99);
  assert.equal(advance(0).warp,0);
});

test('nebula warp does not brighten the field or change its world transform; reduced motion disables it',()=>{
  const {scene,advance}=fixture();
  const idle=advance(0),mesh=scene.children[0];
  const position=mesh.position.toArray(),scale=mesh.scale.toArray();
  const fast=advance(5000);
  assert.equal(fast.intensity,idle.intensity);
  assert.equal(fast.distance,idle.distance);
  assert.equal(fast.saturation,idle.saturation);
  assert.deepEqual(mesh.position.toArray(),position);
  assert.deepEqual(mesh.scale.toArray(),scale);
  assert.equal(scene.children.length,3);
  assert.equal(fast.layers.length,2);
  assert.deepEqual(fast.layers,idle.layers);
  assert.ok(Math.abs(fast.layers[1].position[2])<Math.abs(fast.layers[0].position[2]));
  assert.ok(fast.layers.every(layer=>layer.position[0]<0));
  assert.ok(fast.layers.every(layer=>layer.size[0]/Math.abs(layer.position[2])<2.2));
  const atmosphericMeshes=scene.children.filter(object=>object.isMesh);
  assert.notEqual(atmosphericMeshes[0].material.uniforms.uSeed.value,atmosphericMeshes[1].material.uniforms.uSeed.value);
  assert.notDeepEqual(atmosphericMeshes[0].material.uniforms.uFieldOrientation.value.toArray(),atmosphericMeshes[1].material.uniforms.uFieldOrientation.value.toArray());
  assert.equal(advance(5000,1,{reduced:true}).warp,0);
});

test('aurora drifts at zero travel velocity while stars stay fixed in world space',()=>{
  const {scene,field,advance}=fixture();
  const stars=scene.children.find(object=>object.isPoints);
  const original=Array.from(stars.geometry.attributes.position.array);
  const begin=field.snapshot()[0];
  const resting=advance(0,240);
  assert.ok(resting.auroraTime>begin.auroraTime+3.9);
  assert.equal(resting.warp,0);
  assert.equal(resting.stars.count,640);
  assert.ok(original.every((n,i)=>i%3!==2||n<-8000));
  field.update(27000,'explore',{velocity:-6000,dt:1/60});
  assert.deepEqual(Array.from(stars.geometry.attributes.position.array),original);
  const beforeReduced=field.snapshot()[0].auroraTime;
  advance(0,60,{reduced:true});
  assert.equal(field.snapshot()[0].auroraTime,beforeReduced);
});
