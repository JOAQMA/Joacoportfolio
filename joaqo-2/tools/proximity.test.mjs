import {test} from 'node:test';
import assert from 'node:assert/strict';
import {stat} from 'node:fs/promises';
import * as THREE from '../vendor/three.module.js';
import {createProximityDissolve} from '../proximity-dissolve.js';
import {projectContent,previewRanges,proximitySettings,copy} from '../config.js';

test('oriented surface distance includes dimensions; near dissolution is reversible and has no opacity lag',()=>{
  const camera=new THREE.PerspectiveCamera(),effect=createProximityDissolve({THREE,camera});
  const tile={mesh:new THREE.Mesh(new THREE.PlaneGeometry(1,1))};
  tile.mesh.scale.set(400,200,1);tile.mesh.position.set(250,0,-300);
  const initial=effect.update(tile);
  assert.ok(Math.abs(initial.distance-Math.hypot(50,300))<1e-8);
  const q=new THREE.Quaternion().setFromEuler(new THREE.Euler(.25,.65,.15));
  const original=initial.distance;
  tile.mesh.position.applyQuaternion(q);tile.mesh.quaternion.copy(q);
  assert.ok(Math.abs(effect.update(tile).distance-original)<1e-8);
  tile.mesh.position.set(0,0,-900);tile.mesh.rotation.set(0,0,0);
  assert.equal(effect.update(tile).alpha,1);assert.equal(tile.proximity.pixel,0);
  const samples=[];
  for(const d of [600,450,300,150,90,0,90,150,300,450,600]){
    tile.mesh.position.z=-d;samples.push({...effect.update(tile)});
  }
  assert.equal(samples[4].alpha,0);assert.equal(samples[5].alpha,0);assert.ok(samples[2].pixel>0);
  samples.forEach(s=>assert.equal(s.pixel,1-s.alpha));
  for(let i=0;i<5;i++)assert.equal(samples[i].alpha,samples.at(-i-1).alpha);
  tile.mesh.position.z=-proximitySettings.invisibleAt;
  assert.equal(effect.update(tile,{active:false}).alpha,1);
  assert.equal(effect.update(tile,{reduced:true}).pixel,0);
  assert.equal(effect.update(tile,{reduced:true}).alpha,0);
});

test('all projects use YouTube and existing optimized previews; localized titles retain their original names',async()=>{
  for(const p of Object.values(projectContent)){
    assert.match(p.youtubeId,/^[A-Za-z0-9_-]{11}$/);assert.equal(p.video,undefined);
    for(const clip of p.previews)await stat(new URL(clip.src,new URL('../',import.meta.url)));
    const title=p.sourceFile.replace(/\.[^.]+$/,'').replace(/_/g,' ');
    assert.equal(p.title.en,title);assert.equal(p.title.es,title);
    assert.equal(p.previews.length,3);
    p.previews.forEach((clip,i)=>assert.deepEqual([clip.start,clip.end],previewRanges[p.id][i]));
  }
  assert.equal(copy.en.contact,'CONTACT');assert.equal(copy.es.contact,'CONTACTO');
});
