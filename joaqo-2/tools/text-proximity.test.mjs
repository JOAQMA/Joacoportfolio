import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.js';
import {createTextProximity} from '../text-proximity.js';
import {createProximityDissolve} from '../proximity-dissolve.js';

test('live text matches plane fading, reverses exactly, and restores glyph transforms for reduced motion',()=>{
  const camera=new THREE.PerspectiveCamera(50,16/9,.1,10000);camera.updateMatrixWorld();
  const effect=createTextProximity({THREE,camera}),dissolve=createProximityDissolve({THREE,camera});
  const glyph={offsetWidth:20,offsetHeight:24,offsetLeft:140,offsetTop:60,style:{}};
  const element={querySelectorAll:()=>[glyph]};glyph.offsetParent=element;
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(1,1));mesh.scale.set(400,200,1);
  const model=new THREE.Matrix4();
  function at(depth,reduced=false){
    model.makeTranslation(-200,100,-depth);model.scale(new THREE.Vector3(1,-1,1));
    mesh.position.z=-depth;
    const state=effect.update(element,model,{width:400,height:200,reduced,velocity:10});
    assert.ok(Math.abs(state.alpha-dissolve.update({mesh}).alpha)<1e-10);
    return {...state,transform:glyph.style.transform};
  }
  const far=at(1500);assert.equal(far.alpha,1);assert.equal(far.transform,'');
  const near=at(250);assert.ok(near.alpha>0&&near.alpha<1);assert.match(near.transform,/translate\(/);assert.doesNotMatch(near.transform,/NaN|Infinity/);
  assert.equal(at(50).alpha,0);assert.equal(element.inert,true);
  assert.deepEqual(at(250),near);assert.equal(element.inert,false);
  const reduced=at(250,true);assert.equal(reduced.transform,'');assert.equal(reduced.alpha,near.alpha);
  assert.deepEqual(at(1500),far);
});
