// Playback is a budget, not a visibility rule. Paused textures keep their frame.
// Derived clips already contain the exact configured source interval.
export function createVideoPreviews({THREE,tiles,settings,camera}){
  const entries=new Map(),pool=[],failed=new Set(),resume=new Map();
  const limit=settings.maxActive,cacheLimit=limit*2;
  const frustum=new THREE.Frustum(),projection=new THREE.Matrix4();
  let nextCheck=0,stableSince=0,wasFast=false,assignments=0,reuses=0;
  const pause=e=>{e.wanted=false;if(!e.video.paused)e.video.pause();};
  function suspend(){for(const e of entries.values())pause(e);}
  function allocate(){
    const video=document.createElement('video');
    video.muted=true;video.defaultMuted=true;video.loop=true;video.playsInline=true;video.preload='auto';
    const texture=new THREE.VideoTexture(video);
    texture.encoding=THREE.sRGBEncoding;texture.minFilter=THREE.LinearFilter;texture.magFilter=THREE.LinearFilter;texture.generateMipmaps=false;
    // Browsers without frame callbacks otherwise upload paused frames each render.
    const update=texture.update.bind(texture);
    texture.update=()=>{if(!video.paused)update();};
    const e={video,texture,tile:null,ready:false,blocked:false,pending:false,wanted:false,generation:0,lastUsed:0};
    video.addEventListener('loadedmetadata',()=>{
      const time=resume.get(e.tile?.id);
      if(time>0&&Number.isFinite(video.duration)&&time<video.duration)video.currentTime=time;
    });
    const showFrame=()=>{
      if(!e.tile||video.seeking||video.readyState<2)return;
      e.ready=true;texture.needsUpdate=true;e.tile.material.map=texture;
    };
    video.addEventListener('loadeddata',showFrame);video.addEventListener('seeked',showFrame);
    video.addEventListener('error',()=>{
      if(!e.tile)return;
      failed.add(e.tile.id);pause(e);e.tile.material.map=e.tile.posterTexture;
      console.warn('Preview unavailable; retaining its real project poster:',e.tile.preview.src);
    });
    pool.push(e);return e;
  }
  function assign(tile,now){
    let e=pool.find(e=>!e.tile);
    if(!e&&pool.length<cacheLimit)e=allocate();
    if(!e){
      // Never replace a frozen frame on an on-screen plane to free a slot.
      e=pool.filter(e=>!e.wanted&&(!e.tile.mesh.visible||!frustum.intersectsObject(e.tile.mesh)))
        .sort((a,b)=>a.lastUsed-b.lastUsed)[0];
      if(!e)return null;
    }
    if(e.tile){
      pause(e);resume.set(e.tile.id,e.video.currentTime);
      e.tile.material.map=e.tile.posterTexture;entries.delete(e.tile.id);reuses++;
    }
    e.generation++;e.tile=tile;e.ready=false;e.blocked=false;e.pending=false;e.lastUsed=now;
    entries.set(tile.id,e);assignments++;
    // Ordinary pause/resume never reloads or seeks.
    e.video.src=new URL(tile.preview.src,location.href).href;
    return e;
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend();});
  addEventListener('pointerdown',()=>entries.forEach(e=>{e.blocked=false;}),{passive:true});
  return{
    suspend,
    update(now,{mode,velocity,reduced}){
      const fast=Math.abs(velocity)>70;
      if(fast){wasFast=true;stableSince=now;}
      if(document.hidden||mode!=='explore'||reduced||fast){suspend();return;}
      if(now<nextCheck)return;nextCheck=now+180;
      camera.updateMatrixWorld();
      projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
      frustum.setFromProjectionMatrix(projection);
      // Renderer has not run yet: refresh transforms before frustum tests.
      for(const tile of tiles)tile.mesh.updateWorldMatrix(true,false);
      const candidates=tiles.filter(t=>{
        const held=entries.get(t.id)?.wanted;
        return t.loaded&&t.mesh.visible&&t.material.opacity>.08&&t.distance<(held?2450:2200)
          &&t.preview.src&&!failed.has(t.id)&&frustum.intersectsObject(t.mesh);
      }).sort((a,b)=>a.distance*(entries.get(a.id)?.wanted ? .8 : 1)-b.distance*(entries.get(b.id)?.wanted ? .8 : 1)).slice(0,limit);
      const active=new Set(candidates.map(t=>t.id));
      for(const [id,e] of entries)if(!active.has(id))pause(e);
      let initialized=false;
      for(const tile of candidates){
        let e=entries.get(tile.id);
        // Stagger initialization, and wait for fast motion to settle.
        if(!e){if(initialized||(wasFast&&now-stableSince<240))continue;e=assign(tile,now);initialized=!!e;}
        if(!e)continue;
        e.wanted=true;e.lastUsed=now;
        if(e.video.paused&&!e.blocked&&!e.pending){
          const generation=e.generation;e.pending=true;
          e.video.play().then(()=>{
            if(e.generation!==generation)return;
            e.pending=false;if(!e.wanted)e.video.pause();
          }).catch(error=>{
            if(e.generation!==generation)return;
            e.pending=false;e.blocked=error.name!=='AbortError';
          });
        }
        if(e.ready)tile.material.map=e.texture;
      }
    },
    snapshot:()=>({limit,cacheLimit,created:pool.length,assignments,reuses,
      active:[...entries].map(([id,e])=>({id,project:e.tile.project,role:e.tile.preview.role,
        range:[e.tile.preview.start,e.tile.preview.end],ready:e.ready,playing:!e.video.paused,
        wanted:e.wanted,blocked:e.blocked,muted:e.video.muted,loop:e.video.loop,
        time:e.video.currentTime,duration:e.video.duration,retainedFrame:e.tile.material.map===e.texture,
        decoded:e.video.getVideoPlaybackQuality?.().totalVideoFrames||0,
        dropped:e.video.getVideoPlaybackQuality?.().droppedVideoFrames||0})),failed:[...failed]})
  };
}
