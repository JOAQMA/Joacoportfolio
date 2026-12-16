import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.js';
import {directory,createDirectory,directoryLabel} from '../directory.js';
import {galleryProjects,projectContent} from '../config.js';
import {galleryDestination,galleryIndexOpacity} from '../gallery-navigation.js';
import {createGalleryIndex} from '../gallery-index.js';

test('exact hierarchy has eight existing projects, no empty folders and four collapsed categories',()=>{
  const paths=[];
  function walk(node,path=[]){
    if(node.children){assert.ok(node.children.length);node.children.forEach(child=>walk(child,[...path,node.label]));}
    else{assert.ok(projectContent[node.project]?.youtubeId);paths.push([[...path,node.label].join('/'),node.project]);}
  }
  walk(directory);
  assert.deepEqual(paths,[
    ['INDEX/COMMERCIAL/LONG FORM/Haiti Non-Profit - World Food Programme',1],
    ['INDEX/COMMERCIAL/SHORT FORM/Joey Calveiro Teaser Trailer - SharkCast',3],
    ['INDEX/COMMERCIAL/SHORT FORM/Creativity in Education - Zachary Ordonez',0],
    ['INDEX/GAMING/LONG FORM/WE DA BEST FISHERS - LavyDere',6],
    ['INDEX/PODCAST/SHORT FORM/LaMelo CANNOT pass - SharkCast',5],
    ['INDEX/PODCAST/SHORT FORM/Why can\'t GIANNIS shoot - SharkCast',7],
    ['INDEX/PODCAST/SHORT FORM/JORDAN is BORING to watch - SharkCast',4],
    ['INDEX/FILM/Horror Chase Spec Film - SonnyBoo',2]
  ]);
  const opened=[],model=createDirectory(id=>opened.push(id));
  assert.equal(model.rows.length,4);
  function expand(nodes){for(const node of nodes)if(node.children){model.activate(node);expand(node.children);}}
  expand(directory.children);assert.equal(model.rows.filter(row=>!row.node.children).length,8);
  for(const row of model.rows)if(!row.node.children)model.activate(row.node);
  assert.deepEqual(opened,[1,3,0,6,5,7,4,2]);
  for(const node of directory.children)model.collapse(node);
  assert.equal(model.rows.length,4);model.activate(directory.children[0]);assert.equal(model.rows.length,9);
  model.activate(directory.children[0]);assert.equal(model.rows.length,4);
  assert.equal(directoryLabel(directory.children[0],'es'),'COMERCIAL');
});

test('every project arrives ahead of its three unchanged planes on desktop and mobile',()=>{
  const tiles=galleryProjects.flatMap((project,i)=>project.previews.map((preview,j)=>({id:i*3+j,project:project.id})));
  for(const project of galleryProjects){
    const destination=galleryDestination(tiles,project.id),own=tiles.filter(tile=>tile.project===project.id);
    assert.equal(destination,Math.max(0,own[0].id*500-200));
    for(const tile of own)assert.ok(tile.id*500+500-destination>=500);
    for(const aspect of [1920/1080,390/844]){
      const camera=new THREE.PerspectiveCamera(50,aspect,.1,10000);
      const height=2*Math.tan(THREE.MathUtils.degToRad(50)/2)*500,width=height*aspect;
      const planeWidth=Math.max(width*.297,165)*Math.min(1,project.aspectRatio);
      const depth=own[0].id*500+500-destination;
      const corner=new THREE.Vector3(planeWidth/2,planeWidth/project.aspectRatio/2,-depth).project(camera);
      assert.ok(Math.abs(corner.x)<1&&Math.abs(corner.y)<1);
    }
  }
  assert.equal(galleryDestination(tiles,999),null);
});

test('panel fades solely by progress and restores identically on reverse travel',()=>{
  const start=13800;
  assert.equal(galleryIndexOpacity(0,start),1);assert.equal(galleryIndexOpacity(start-2600,start),1);
  assert.equal(galleryIndexOpacity(start-2000,start),.5);assert.equal(galleryIndexOpacity(start-1400,start),0);
  assert.equal(galleryIndexOpacity(start,start),0);
  const positions=[0,11100,11500,12000,12500,13800,17700];
  const forward=positions.map(p=>galleryIndexOpacity(p,start));
  assert.deepEqual(positions.toReversed().map(p=>galleryIndexOpacity(p,start)).toReversed(),forward);
});

test('fixed INDEX toggle supports collapse, folder clicks, keyboard, translation and progress visibility',()=>{
  const names=['document','matchMedia','IntersectionObserver','ResizeObserver','getComputedStyle','addEventListener','innerWidth','innerHeight'];
  const saved=names.map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]);
  class Element{
    children=[];style={setProperty(){}};dataset={};attrs={};events={};classList={add(){}};
    append(...nodes){this.children.push(...nodes);}replaceChildren(){this.children=[];}
    setAttribute(k,v){this.attrs[k]=v;}getContext(){return {measureText:()=>({width:7})};}
    addEventListener(k,fn){(this.events[k]??=[]).push(fn);}
    focus(){document.activeElement=this;}closest(){return null;}
    click(){this.events.click?.forEach(fn=>fn({stopPropagation(){}}));}
  }
  try{
    globalThis.document={activeElement:null,fonts:{ready:{then(){}}},createElement:()=>new Element(),createTextNode:()=>new Element()};
    globalThis.matchMedia=()=>({matches:true,addEventListener(){}});
    globalThis.IntersectionObserver=class{observe(){}};globalThis.ResizeObserver=class{observe(){}};
    globalThis.getComputedStyle=()=>({fontFamily:'Sora',fontWeight:'400',fontSize:'12px',letterSpacing:'0',lineHeight:'18px'});
    globalThis.addEventListener=()=>{};globalThis.innerWidth=1920;globalThis.innerHeight=1080;
    const root=new Element(),opened=[],scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(50,16/9,.1,10000);
    const ui=createGalleryIndex({THREE,scene,camera,element:root,wordmark:{getBoundingClientRect:()=>({left:32,bottom:64})},onProject:id=>opened.push(id)});
    ui.setLanguage('en');const rows=()=>root.children[1].children.map(li=>li.children[0]);
    assert.equal(rows().length,4);assert.equal(scene.children.length,0);
    assert.equal(root.children[1].hidden,true);root.children[0].click();assert.equal(root.children[1].hidden,false);
    root.children[0].click();assert.equal(root.children[1].hidden,true);root.children[0].click();
    rows()[0].click();assert.equal(rows()[0].attrs['aria-expanded'],'true');
    rows()[1].click();rows()[2].click();assert.deepEqual(opened,[1]);assert.equal(root.children[1].hidden,true);root.children[0].click();
    rows()[1].focus();const key=value=>root.events.keydown[0]({key:value,preventDefault(){},stopPropagation(){}});
    key('ArrowLeft');assert.equal(rows().length,6);key('ArrowLeft');assert.equal(document.activeElement,rows()[0]);key('ArrowLeft');assert.equal(rows().length,4);
    key('End');assert.equal(document.activeElement,rows()[3]);key('ArrowRight');assert.equal(rows().length,5);
    ui.setLanguage('es');assert.equal(rows()[0].attrs['aria-label'],'COMERCIAL');assert.equal(rows()[3].attrs['aria-label'],'CINE');
    for(const [width,height] of [[1920,1080],[390,844]]){
      globalThis.innerWidth=width;globalThis.innerHeight=height;camera.aspect=width/height;camera.updateProjectionMatrix();
      ui.update({progress:0,aboutStart:13800,mode:'explore'});assert.equal(root.hidden,false);assert.equal(root.inert,false);assert.equal(root.style.transform,undefined);assert.equal(root.style.left,'32px');assert.equal(root.style.top,'72px');
      ui.update({progress:13800,aboutStart:13800,mode:'explore'});assert.equal(root.hidden,true);assert.equal(root.inert,true);assert.equal(root.style.pointerEvents,'none');assert.equal(root.children[1].hidden,true);
      ui.update({progress:0,aboutStart:13800,mode:'explore'});assert.equal(root.hidden,false);
      ui.update({progress:0,aboutStart:13800,mode:'detail'});assert.equal(root.hidden,true);
    }
  }finally{for(const [key,descriptor] of saved){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];}}
});
