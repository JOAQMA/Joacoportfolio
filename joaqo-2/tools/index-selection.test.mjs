import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.js';
import {createIndexSelection} from '../index-selection.js';
import {createSelectionOutline} from '../selection-outline.js';
import {galleryProjects} from '../config.js';
import {galleryDestination} from '../gallery-navigation.js';
import {createRoundedCorners} from '../rounded-corners.js';

test('every INDEX selection only navigates and reveals its first plane during deceleration',()=>{
  const tiles=galleryProjects.flatMap((p,i)=>p.previews.map((v,j)=>({id:i*3+j,project:p.id})));
  const routes=[],selection=createIndexSelection({travel:p=>routes.push(p)});
  for(const project of galleryProjects){
    const first=tiles.find(t=>t.project===project.id),destination=galleryDestination(tiles,project.id);
    selection.select(project.id,destination,first.id);
    const arrived={mode:'explore',progress:destination,flight:false,galleryStop:destination,velocity:0};
    selection.update({...arrived,flight:true,progress:destination+1500,velocity:60});assert.equal(selection.snapshot().reveal,0);
    selection.update({...arrived,flight:true,progress:destination+300,velocity:5});assert.ok(selection.snapshot().reveal>0&&selection.snapshot().reveal<1);
    selection.update(arrived);assert.equal(selection.snapshot().reveal,1);assert.equal(selection.snapshot().plane,first.id);
    selection.update(arrived);assert.equal(selection.snapshot().reveal,1);
    selection.update({...arrived,galleryStop:null});assert.equal(selection.snapshot(),null);
  }
  assert.deepEqual(routes,tiles.filter(t=>t.id%3===0).map(t=>Math.max(0,t.id*500-200)));
});

test('replacement, manual travel, fast travel and plane opening clear old INDEX selection',()=>{
  const selection=createIndexSelection({travel(){}});
  const arrived={mode:'explore',progress:1000,flight:false,galleryStop:1000,velocity:0};
  selection.select(1,1000,0);selection.select(2,2000,3);
  selection.update({...arrived,galleryStop:2000});assert.equal(selection.snapshot().plane,3);
  selection.update({...arrived,galleryStop:null});assert.equal(selection.snapshot(),null);
  selection.select(1,1000,0);selection.update({...arrived,mode:'detail'});assert.equal(selection.snapshot(),null);
});

test('contour shares exact rounded geometry, lens uniforms and perspective, never changes video or hit testing, and fades/disposes',()=>{
  const scene=new THREE.Scene(),roundedCorners=createRoundedCorners({THREE});
  const lens={uProximityWarp:{value:.5},uRadialWarp:{value:new THREE.Vector2(.1,.2)}};
  const warping={getSurfaceUniforms:()=>lens};
  const tiles=[0,1,2,3].map(id=>{
    const geometry=new THREE.PlaneGeometry(1,1,4,4),material=new THREE.MeshBasicMaterial({opacity:.8});
    const mesh=new THREE.Mesh(geometry,material);mesh.position.set(id*100,20,-700);mesh.scale.set(220,140,1);mesh.rotation.set(.2,.15,.1);scene.add(mesh);
    const tile={id,project:id<3?1:2,mesh,material,width:220,aspect:220/140};roundedCorners.attach(tile);roundedCorners.update(tile,900);return tile;
  });
  const baseline=tiles.map(t=>({geometry:t.mesh.geometry,material:t.material,raycast:t.mesh.raycast,scale:t.mesh.scale.clone(),position:t.mesh.position.clone()}));
  const contour=createSelectionOutline({THREE,scene,tiles,warping,roundedCorners});
  contour.update({selection:{plane:0,reveal:1},dt:1});
  const mesh=scene.getObjectByName('index-selection-0');
  assert.equal(mesh.geometry,tiles[0].mesh.geometry);assert.deepEqual(mesh.matrix.elements,tiles[0].mesh.matrixWorld.elements);
  assert.equal(mesh.material.uniforms.uRoundedRadius,roundedCorners.getSurfaceUniforms(tiles[0]).uRoundedRadius);
  assert.equal(mesh.material.uniforms.uProximityWarp,lens.uProximityWarp);
  assert.equal(mesh.material.uniforms.uRadialWarp,lens.uRadialWarp);
  assert.equal(mesh.material.depthWrite,false);const hits=[];mesh.raycast({},hits);assert.deepEqual(hits,[]);
  assert.equal(contour.snapshot()[0].opacity,1);assert.equal(mesh.material.uniforms.uSelectionOpacity.value,.8);
  assert.deepEqual(contour.snapshot().map(s=>s.plane),[0]);
  contour.update({selection:{plane:3,reveal:0},dt:.016});
  assert.ok(contour.snapshot().find(s=>s.plane===0).opacity<1);assert.equal(contour.snapshot().find(s=>s.plane===3).visible,false);
  // Lens subdivision/geometry and changing orientation are followed each frame.
  const replacement=new THREE.PlaneGeometry(1,1,8,8);tiles[3].mesh.geometry=replacement;tiles[3].mesh.rotation.y=-.3;
  contour.update({selection:{plane:3,reveal:1},dt:1});
  const current=scene.getObjectByName('index-selection-3');assert.equal(current.geometry,replacement);
  assert.deepEqual(current.matrix.elements,tiles[3].mesh.matrixWorld.elements);assert.equal(scene.getObjectByName('index-selection-0'),undefined);
  contour.update({selection:null,dt:.016});assert.ok(contour.snapshot()[0].opacity>0&&contour.snapshot()[0].opacity<1);
  let disposed=false;replacement.addEventListener('dispose',()=>{disposed=true;});
  contour.update({selection:null,dt:1});assert.deepEqual(contour.snapshot(),[]);assert.equal(disposed,false);
  for(let i=0;i<tiles.length;i++){
    assert.equal(tiles[i].material,baseline[i].material);assert.equal(tiles[i].mesh.raycast,baseline[i].raycast);
    assert.deepEqual(tiles[i].mesh.scale,baseline[i].scale);assert.deepEqual(tiles[i].mesh.position,baseline[i].position);
    if(i<3)assert.equal(tiles[i].mesh.geometry,baseline[i].geometry);
  }
});
