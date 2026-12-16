import * as THREE from './vendor/three.module.js';
import {createGalleryIndex} from './gallery-index.js';
import {createIndexSelection} from './index-selection.js';
import {createSelectionOutline} from './selection-outline.js';
import {galleryDestination} from './gallery-navigation.js';
import {placement} from './placement.js';
import {createProximityWarp} from './proximity-warp.js';
import {createJourney} from './journey.js';
import {createInterface} from './interface.js';
import {applyTheme,distantBackground} from './theme.js';
import {createCustomCursor} from './custom-cursor.js';
import {createImagePixelation} from './image-pixelation.js';
import {createAtmosphericLight} from './atmospheric-light.js';
import {projectContent,previewSettings,galleryProjects} from './config.js';
import {createVideoPreviews} from './video-previews.js';
import {updateGalleryVisibility} from './gallery-visibility.js';
import {createProximityDissolve} from './proximity-dissolve.js';
import {createRoundedCorners} from './rounded-corners.js';

// Independently implemented from browser observations, not the reference bundle.
const $ = selector => document.querySelector(selector);
const canvas = $('#scene');
applyTheme();
const customCursor=createCustomCursor($('#cursor'));
const pixelation=createImagePixelation({THREE});
const roundedCorners=createRoundedCorners({THREE});
let renderer;
try {
  renderer = new THREE.WebGLRenderer({canvas, antialias:true, alpha:false, powerPreference:'high-performance'});
} catch (error) {
  $('#fallback').hidden = false;
  $('#loader').classList.add('loaded');
  throw error;
}
renderer.setClearColor(0x000000);
renderer.outputEncoding = THREE.sRGBEncoding;
const scene = new THREE.Scene();
const atmosphere=createAtmosphericLight({THREE,scene});
const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, .1, 10000);
const dissolution=createProximityDissolve({THREE,camera});
camera.position.z = .5;
const geometry = new THREE.PlaneGeometry(1,1);
const warping = createProximityWarp({THREE,camera,geometry});
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const aim = new THREE.Vector3(0,0,-150);
// Three views of each real project, reusing the existing center/rotation slots.
const media=galleryProjects.flatMap((project,index)=>
  project.previews.map((preview,view)=>({id:index*3+view,project:project.id,src:preview.poster,preview})));
const span = media.length * 500;
const mod = (n,d) => ((n%d)+d)%d;
const clamp = (n,a,b) => Math.min(b,Math.max(a,n));
const damp = (a,b,rate,dt) => THREE.MathUtils.lerp(a,b,1-Math.exp(-rate*dt));
const motion = {target:span,current:span,direction:-1,velocity:0};
let mode = 'explore', selected = -1, hovered = null, menuOpen = false;
let previousMode = 'explore', pointerKnown = false, frame = 0;
let raf = 0, lastTime = 0, dragging = false, dragY = 0, dragDistance = 0;
let detailMix = 0, menuTimer, viewerOpen=false;
let preview = -1, previewReadyAt = 0, pointerOnIdentity = false;
let returnPose=null,returning=false,detailOrigin=0;

const tiles = media.map(item => {
  const material = new THREE.MeshBasicMaterial({color:0xffffff, transparent:true, opacity:0, depthWrite:false});
  const mesh = new THREE.Mesh(geometry, material);
  scene.add(mesh);
  const tile={...item,mesh,material,...placement[item.id],aspect:projectContent[item.project].aspectRatio,loaded:false,width:0,delayedVelocity:0,distance:500};
  mesh.userData.tile=tile;
  warping.attach(mesh);
  pixelation.attach(tile);
  roundedCorners.attach(tile);
  return tile;
});
// A bounded queue decodes each derived real-project poster once.
const videoPreviews=createVideoPreviews({THREE,tiles,settings:previewSettings,camera});
const loader = new THREE.TextureLoader();
const posterCache=new Map();
function getPoster(url){
  if(!posterCache.has(url))posterCache.set(url,loader.loadAsync(url));
  return posterCache.get(url);
}
let nextAsset=0, readyCount=0;
function loadNext() {
  const tile=tiles[nextAsset++];
  if (!tile) return;
  const posterUrl=tile.src;
  function loaded(texture){
    texture.encoding=THREE.sRGBEncoding;
    texture.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
    tile.material.map=texture;
    tile.posterTexture=texture;
    tile.material.needsUpdate=true;
    tile.loaded=true;
    readyCount++;
    if(readyCount>=Math.min(5,tiles.length)) {$('#loader').classList.add('loaded');$('#loader').removeAttribute('role');$('#loader').removeAttribute('aria-label');}
    loadNext();
  }
  getPoster(posterUrl).then(loaded).catch(()=>{
    // Never substitute stock imagery for an unreadable real-media poster.
    tile.failed=true;console.error('Project poster unavailable:',tile.project,posterUrl);loadNext();
  });
}
for(let n=0;n<4;n++) loadNext();

function resize() {
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
  renderer.setSize(innerWidth,innerHeight,false);
  camera.aspect=innerWidth/innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize',resize);
resize();
const journey=createJourney({THREE,scene,camera,motion,span,pixelation});
const ui=createInterface({
  onAbout(){if(mode==='detail')closeDetail(false);returning=false;journey.travel('about');},
  onContact(){if(mode==='detail')closeDetail(false);returning=false;journey.travel('contact');},
  onHome(){if(mode==='detail')closeDetail(false);returning=false;journey.travel('home');},
  onLanguage:language=>{journey.setLanguage(language);galleryIndex.setLanguage(language);},onClose:()=>closeDetail()
});
const indexSelection=createIndexSelection({travel:destination=>journey.travel(destination)});
const selectionOutline=createSelectionOutline({THREE,scene,tiles,warping,roundedCorners});
const galleryIndex=createGalleryIndex({element:$('#gallery-index'),wordmark:$('#identity'),onProject(id){
  const destination=galleryDestination(tiles,id);if(destination===null)return;
  if(mode==='detail')closeDetail(false);returning=false;returnPose=null;setHover(null);
  indexSelection.select(id,journey.forwardDestination(destination),tiles.find(tile=>tile.project===id).id);
}});
journey.attachInterface(ui);ui.initialize();

function caption(tile) {
  // Project captions appear only beneath the focused project, never in space.
}
function setHover(tile) {
  if(hovered===tile) return;
  hovered=tile;
  document.body.classList.toggle('image-hover',!!tile);
  customCursor.setImageHovered(!!tile && !menuOpen && mode!=='infos');
  if(tile)pixelation.enter(tile,performance.now(),camera);
  caption(tile);
}
function hitTest() {
  if(!pointerKnown || menuOpen || mode==='infos'||journey.isTextHovered()) return setHover(null);
  raycaster.setFromCamera(pointer,camera);
  const character=journey.getCharacterTile();
  const candidates=character?[...tiles,character]:tiles;
  const hits=raycaster.intersectObjects(candidates.filter(t=>t.mesh.visible&&t.material.opacity>.16).map(t=>t.mesh));
  setHover(hits[0]?.object.userData.tile || null);
}
function move(event) {
  pointerKnown=true;
  pointer.set(event.clientX/innerWidth*2-1,1-event.clientY/innerHeight*2);
  pixelation.move(pointer.x,pointer.y,event);
}
addEventListener('pointermove',move);
// Mouse event support also permits repeatable comparison probes in DevTools.
addEventListener('mousemove',move);
document.documentElement.addEventListener('pointerleave',()=>{pointerKnown=false;setHover(null);pointer.set(0,0);});

function travelTo(index) {
  const detail=journey.path.detailApproach(index,span-motion.current);
  detailOrigin=detail.origin;motion.target=span-detail.progress;
}
function setDetail(index) {
  journey.cancel();
  if(!returnPose)returnPose={...motion};
  returning=false;
  selected=mod(index,tiles.length);
  mode='detail';
  videoPreviews.suspend();
  travelTo(selected);
  viewerOpen=false;
  document.body.classList.add('detail');
  caption(null);
  setHover(null);
}
function closeDetail(restore=true) {
  mode='explore';
  viewerOpen=false;
  ui.hideProject();
  if(restore&&returnPose){returning=true;motion.target=returnPose.current;}
  else{returning=false;returnPose=null;}
  document.body.classList.remove('detail');
  setHover(null);
}
canvas.addEventListener('click',event=>{
  if(dragDistance>6) return;
  move(event);hitTest();
  if(mode==='explore' && hovered&&!hovered.character) setDetail(hovered.id);
  else if(mode==='detail' && (!hovered || hovered.id!==selected)) closeDetail();
  // The reference's expired video endpoint has no playable counterpart.
  // Keep the photographed project view instead of inventing playback.
});

function wheel(event) {
  if(mode!=='explore' || menuOpen) return;
  event.preventDefault();
  journey.cancel();returning=false;returnPose=null;
  const amount=event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?innerHeight:1);
  journey.scrollBy(-amount);
  if(amount) motion.direction=-Math.sign(amount);
}
canvas.addEventListener('wheel',wheel,{passive:false});
// Live world-projected paragraphs receive pointer input. Route their wheel
// and touch travel through the existing gallery controls, without a new path.
const aboutLayer=$('#about-spatial');
aboutLayer.addEventListener('wheel',wheel,{passive:false});
$('#contact').addEventListener('wheel',wheel,{passive:false});
// Swipe across CONTACT to continue/reverse the same route.
for(const layer of [$('#contact')]){
  let touchY=null,swiped=false;
  layer.addEventListener('pointerdown',event=>{
    if(event.pointerType==='mouse')return;touchY=event.clientY;swiped=false;
  });
  layer.addEventListener('pointermove',event=>{
    if(touchY===null||mode!=='explore')return;
    const delta=touchY-event.clientY;
    if(!swiped&&Math.abs(delta)<8)return;
    swiped=true;touchY=event.clientY;journey.cancel();
    journey.scrollBy(-delta*2.5);motion.direction=-Math.sign(delta)||motion.direction;
  });
  layer.addEventListener('pointerup',()=>{touchY=null;});
  layer.addEventListener('pointercancel',()=>{touchY=null;});
  layer.addEventListener('click',event=>{if(swiped){event.preventDefault();event.stopImmediatePropagation();swiped=false;}},true);
}
for(const type of ['pointerdown','pointermove','pointerup','pointercancel'])aboutLayer.addEventListener(type,event=>{
  if(event.pointerType==='mouse')return;
  canvas.dispatchEvent(new PointerEvent(type,{pointerType:event.pointerType,pointerId:event.pointerId,clientX:event.clientX,clientY:event.clientY,cancelable:true}));
});
canvas.addEventListener('pointerdown',event=>{
  dragDistance=0;
  if(event.pointerType==='mouse') return;
  dragging=true;dragY=event.clientY;
  journey.cancel();returning=false;returnPose=null;
  if(event.isTrusted) canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener('pointermove',event=>{
  if(!dragging || mode!=='explore') return;
  const dy=dragY-event.clientY;dragY=event.clientY;dragDistance+=Math.abs(dy);
  journey.scrollBy(-dy*2.5);
  if(dy) motion.direction=-Math.sign(dy);
});
canvas.addEventListener('pointerup',()=>{dragging=false;});
canvas.addEventListener('pointercancel',()=>{dragging=false;});
addEventListener('keydown',event=>{
  if(event.key==='Escape') {
    journey.cancel();if(mode==='detail')closeDetail();
  }
  if(event.key==='Enter'&&event.target===canvas&&mode==='explore'){
    const tile=hovered||tiles.filter(t=>t.mesh.visible&&t.material.opacity>.2).sort((a,b)=>Math.abs(a.mesh.position.z+500)-Math.abs(b.mesh.position.z+500))[0];
    if(tile&&!tile.character){event.preventDefault();setDetail(tile.id);}
  }
  if(event.target.closest?.('button,a,input,textarea'))return;
  if(mode==='explore' && ['ArrowDown','ArrowUp','PageDown','PageUp',' '].includes(event.key)) {
    event.preventDefault();
    journey.cancel();returning=false;returnPose=null;
    const d=event.key==='ArrowUp'||event.key==='PageUp'?-1:1;
    journey.scrollBy(-d*(event.key.startsWith('Arrow')?120:700));motion.direction=-d;
  }
});

function render(time) {
  const dt=Math.min((time-lastTime)/1000||1/60,.05);lastTime=time;
  if(mode==='explore' && !menuOpen && !dragging && !returning && journey.idleAllowed()) journey.advanceIdle(dt);
  if(mode==='explore')journey.beforeFrame(time);
  const previous=motion.current;
  motion.current=damp(motion.current,motion.target,4.678,dt); // .075 at 60 Hz
  motion.velocity=(motion.current-previous)/(dt*60);
  if(returning&&returnPose&&Math.abs(motion.current-returnPose.current)<.15){
    Object.assign(motion,returnPose);returnPose=null;returning=false;
  }
  const desiredFov=mode==='detail'?50:clamp(50-Math.abs(motion.target-motion.current)*.0119,20,50);
  camera.fov=journey.reduced.matches?50:desiredFov;
  camera.updateProjectionMatrix();
  indexSelection.update({mode,...journey.getNavigationState(),velocity:motion.velocity});
  const amplitude=journey.reduced.matches?0:menuOpen?0:mode==='detail'?7.5:35;
  camera.position.x=damp(camera.position.x,-pointer.x*amplitude,3.08,dt);
  camera.position.y=damp(camera.position.y,-pointer.y*amplitude,3.08,dt);
  camera.lookAt(aim);
  detailMix=damp(detailMix,mode==='detail'?1:0,4.5,dt);
  // Complete the approved approach before revealing the separate full player.
  // Hide actual gallery geometry rather than covering it with a black panel.
  if(mode==='detail'&&!viewerOpen&&detailMix>.94&&Math.abs(motion.target-motion.current)<12){
    viewerOpen=true;ui.showProject(tiles[selected].project);
  }
  const worldHeight=2*Math.tan(THREE.MathUtils.degToRad(50)/2)*500;
  const worldWidth=worldHeight*camera.aspect;
  // Mobile keeps a recognisable near-plane width instead of shrinking it to a speck.
  const distributionWidth=Math.max(worldWidth*.703125,245);
  const distributionHeight=worldHeight*.703125;
  const baseWidth=Math.max(worldWidth*.297,165);
  for(const tile of tiles) {
    const finiteDepth=journey.path.planeDepth(tile.id,span-motion.current);
    // Signed positions prevent still-visible planes teleporting at z=0.
    const depth=mode==='detail'?mod(tile.id*500+500-(span-motion.current-detailOrigin),span):finiteDepth;
    const isSelected=tile.id===selected;
    const mix=isSelected?detailMix:0;
    const bx=(tile.u-.5)*distributionWidth;
    const by=(tile.v-.5)*distributionHeight;
    // Distance is measured in 3D, including off-axis position. Near planes
    // converge toward their base centers rather than expanding in a flat layer.
    const radial=clamp((tile.distance-250)/1500,0,1.5);
    const x=bx*(1+radial/camera.aspect);
    const y=by*(1+radial);
    tile.mesh.position.set(x*(1-mix),y*(1-mix),-depth);
    // Preserve the established landscape scale; cap portrait height around
    // the same longest dimension rather than stretching it to landscape width.
    let width=baseWidth*Math.min(1,tile.aspect);
    const detailWidth=Math.min(worldWidth*.8,worldHeight*.8*tile.aspect);
    width=THREE.MathUtils.lerp(width,detailWidth,mix);
    tile.width=width;
    tile.mesh.scale.set(width,width/tile.aspect,1);
    roundedCorners.update(tile,innerHeight);
    const normalizedVelocity=-motion.velocity*.0073333333;
    tile.delayedVelocity=damp(tile.delayedVelocity,normalizedVelocity,6.322,dt);
    tile.mesh.rotation.x=clamp(by*tile.delayedVelocity*.0075,-1.2,1.2)*(1-mix);
    const distance=tile.mesh.position.distanceTo(camera.position);
    tile.distance=distance;
    // Do not fade solely on z: off-axis photographs remain visible while
    // passing the viewer, which is essential to the reference's close-range POV.
    const alpha=menuOpen?(preview<0?.35:(tile.id===preview&&time>=previewReadyAt?1:0)):1;
    updateGalleryVisibility(tile,{distance,dt,eligible:!viewerOpen,target:alpha});
    const proximity=dissolution.update(tile,{active:mode==='explore',reduced:journey.reduced.matches});
    // Apply proximity after distant damping: even rapid travel is fully clear
    // before a surface intersects the camera, without a temporal opacity tail.
    tile.material.opacity*=proximity.alpha;
    tile.mesh.visible=tile.mesh.visible&&tile.material.opacity>.001;
    // Fully behind-camera geometry cannot lens any visible pixels. Keep a
    // generous full-diagonal margin for tilted planes and approved mouse sway.
    const canReachView=depth>-Math.hypot(width,width/tile.aspect);
    warping.update(tile.mesh,{active:mode==='explore' && !menuOpen && !journey.reduced.matches && canReachView,velocity:motion.velocity});
  }
  selectionOutline.update({selection:indexSelection.snapshot(),dt});
  journey.afterFrame(mode,dt);
  galleryIndex.update({progress:journey.cycleProgress(),aboutStart:journey.aboutStart,cycleLength:journey.cycleLength,mode});
  if((frame++%5)===0) hitTest();
  pixelation.update(time,camera);
  // Keep approved nebula progression through the shorter real-video gallery;
  // ABOUT retains its original spacing and background response thereafter.
  const progress=span-motion.current;
  atmosphere.update(journey.path.backgroundProgress(progress,distantBackground.progressionDistance),mode,
    {velocity:-motion.velocity*60,dt,reduced:journey.reduced.matches});
  videoPreviews.update(time,{mode,velocity:motion.velocity,reduced:journey.reduced.matches});
  if(mode!=='infos') renderer.render(scene,camera);
  raf=requestAnimationFrame(render);
}
function start() {if(!raf){lastTime=performance.now();raf=requestAnimationFrame(render);}}
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){cancelAnimationFrame(raf);raf=0;}else start();
});
start();

// Development-only A/B control; no new interface or animation loop.
window.voidWarp={getState:()=>warping.getState(),setEnabled(value){warping.setEnabled(value);renderer.render(scene,camera);}};

// Read-only diagnostics for repeatable local browser validation, no visible controls.
window.voidStudy={
  getState:()=>({mode,selected,hovered:hovered?.id??null,menuOpen,loaded:readyCount,
    scroll:{...motion},camera:{fov:camera.fov,position:camera.position.toArray(),rotation:camera.rotation.toArray()},
    preview,visible:tiles.filter(t=>t.mesh.visible).map(t=>{const p=t.mesh.position.clone().project(camera);return{id:t.id,position:t.mesh.position.toArray(),rotation:t.mesh.rotation.toArray(),distance:t.distance,delayedVelocity:t.delayedVelocity,width:t.width,opacity:t.material.opacity,screen:[(p.x+1)*innerWidth/2,(1-p.y)*innerHeight/2]};}),
    rendering:{calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,textures:renderer.info.memory.textures,geometries:renderer.info.memory.geometries,programs:renderer.info.programs.length,sceneObjects:scene.children.length,dpr:renderer.getPixelRatio()}})
};
window.joaqo={getState:()=>({...window.voidStudy.getState(),journey:journey.getState(),index:galleryIndex.snapshot(),indexSelection:indexSelection.snapshot(),outline:selectionOutline.snapshot(),language:ui.getLanguage(),returning}),setInterfaceVisible(value){document.body.classList.toggle('clean-gallery',!value);}};
window.joaqoPolish={getState:()=>({cursor:customCursor.snapshot(),pixelation:pixelation.snapshot(),atmosphere:atmosphere.snapshot()})};
window.joaqoVideo={getState:()=>videoPreviews.snapshot()};
window.joaqoVideo.getGallery=()=>tiles.map(t=>({id:t.id,project:t.project,role:t.preview.role,range:[t.preview.start,t.preview.end],aspect:t.aspect,width:t.mesh.scale.x,height:t.mesh.scale.y,loaded:t.loaded,failed:!!t.failed}));
window.joaqoDissolve={getState:()=>tiles.map(t=>({id:t.id,...t.proximity,opacity:t.material.opacity,visible:t.mesh.visible}))};
