// The supplied rotating figure is an ordinary world-space video plane.
// Its rotation is baked into the footage; the mesh never spins.
import {aboutLandmarks,characterEnvelope} from './about-timeline.js';
export function createAboutCharacter({THREE,scene,camera,pixelation,source='',packedAlpha=false}){
  let url=null;
  if(source)try{const candidate=new URL(source,document.baseURI);if(['http:','https:'].includes(candidate.protocol))url=candidate.href;}catch{}
  let video=null,texture=null,mesh=null,tile=null,ready=false,failed=false,pending=false,blocked=false,wanted=false,aspect=1,reveal=0,envelope=0;
  const frustum=new THREE.Frustum(),projection=new THREE.Matrix4();
  const left=new THREE.Vector3(),right=new THREE.Vector3(),viewRight=new THREE.Vector3(),viewCenter=new THREE.Vector3();
  let framingCorrectionX=0;
  const pause=()=>{wanted=false;if(video&&!video.paused)video.pause();};
  function initialize(){
    video=document.createElement('video');
    video.muted=true;video.defaultMuted=true;video.loop=true;video.playsInline=true;video.preload='auto';video.crossOrigin='anonymous';
    texture=new THREE.VideoTexture(video);texture.encoding=THREE.sRGBEncoding;
    texture.minFilter=THREE.LinearFilter;texture.magFilter=THREE.LinearFilter;texture.generateMipmaps=false;
    const update=texture.update.bind(texture);texture.update=()=>{if(!video.paused)update();};
    // Normal blending with an offline silhouette mask preserves opaque dark
    // clothing. No runtime luma key, additive blend or screen blend.
    const material=new THREE.MeshBasicMaterial({map:texture,color:0xffffff,transparent:true,opacity:0,depthWrite:false});
    mesh=new THREE.Mesh(new THREE.PlaneGeometry(1,1),material);mesh.visible=false;scene.add(mesh);
    tile={id:'about-character',character:true,packedAlpha,mesh,material,aspect,width:1,loaded:false,proximity:{pixel:1}};
    mesh.userData.tile=tile;pixelation?.attach(tile);
    video.addEventListener('loadedmetadata',()=>{if(video.videoWidth&&video.videoHeight){aspect=video.videoWidth/(packedAlpha?2:1)/video.videoHeight;tile.aspect=aspect;}});
    video.addEventListener('loadeddata',()=>{ready=true;tile.loaded=true;texture.needsUpdate=true;});
    video.addEventListener('error',()=>{failed=true;pause();mesh.visible=false;});
    video.src=url;
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
  document.addEventListener('pointerdown',()=>{blocked=false;},{passive:true});
  return{
    get configured(){return !!url&&!failed;},
    getTile:()=>tile,
    update({progress,start,contactAt,mode,reduced=false,dt=1/60}){
      const landmarks=aboutLandmarks(start),inAbout=mode==='explore'&&progress>landmarks.aboutEntry-400&&progress<landmarks.contactArrival+400;
      if(!url||failed)return;
      if(!video&&inAbout&&!document.hidden)initialize();
      if(!mesh)return;
      const height=2*Math.tan(THREE.MathUtils.degToRad(50)/2)*500;
      const narrow=camera.aspect<.9;
      // A bounded path-relative WORLD anchor stays framed for all passages.
      // Actual camera pose/sway/FOV is never cancelled, so parallax persists.
      const reading=THREE.MathUtils.clamp((progress-start)/(landmarks.biographyEnd-start),0,1);
      const depth=progress<start?1500+Math.min(2000,start-progress)*.15:1500-reading*100;
      const figureHeight=height*(narrow ? .60 : .78);
      const figureWidth=figureHeight*aspect;
      mesh.scale.set(figureWidth,figureWidth/aspect,1);
      tile.width=figureWidth;tile.aspect=aspect;
      mesh.position.set(0,(narrow?.25:.32)*2*Math.tan(THREE.MathUtils.degToRad(50)/2)*depth,-depth);
      // Preserve the existing horizontal edge guard. Vertical placement belongs
      // solely to the journey anchor above: mouse-look must never move it.
      camera.updateMatrixWorld();mesh.updateWorldMatrix(true,false);
      viewCenter.copy(mesh.position).applyMatrix4(camera.matrixWorldInverse);
      left.set(-.14,0,0).applyMatrix4(mesh.matrixWorld).project(camera);
      right.set(.14,0,0).applyMatrix4(mesh.matrixWorld).project(camera);
      framingCorrectionX=right.x>.9?.9-right.x:(left.x<-.9?-.9-left.x:0);
      if(framingCorrectionX){viewRight.setFromMatrixColumn(camera.matrixWorld,0);mesh.position.addScaledVector(viewRight,framingCorrectionX*(-viewCenter.z)/camera.projectionMatrix.elements[0]);}
      envelope=characterEnvelope(progress,landmarks);
      if(ready)reveal=Math.min(1,reveal+dt/.35);
      mesh.material.opacity=inAbout&&ready&&!reduced?envelope*THREE.MathUtils.smoothstep(reveal,0,1):0;
      tile.proximity.pixel=reduced?0:1-mesh.material.opacity;
      mesh.visible=ready&&!failed&&!reduced&&mesh.material.opacity>.001;
      camera.updateMatrixWorld();mesh.updateWorldMatrix(true,false);
      projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);frustum.setFromProjectionMatrix(projection);
      wanted=inAbout&&mesh.visible&&frustum.intersectsObject(mesh)&&!document.hidden&&!reduced;
      if(!wanted){pause();return;}
      if(video.paused&&!pending&&!blocked){
        pending=true;video.play().then(()=>{pending=false;if(!wanted)video.pause();}).catch(error=>{pending=false;blocked=error.name!=='AbortError';});
      }
    },
    snapshot:()=>({configured:!!url,source:url,ready,failed,blocked,resources:video?1:0,playing:!!video&&!video.paused,
      muted:video?.muted,loop:video?.loop,playsInline:video?.playsInline,nativeSize:video?[video.videoWidth,video.videoHeight]:null,duration:video?.duration||0,
      aspect,packedAlpha,envelope,framingCorrection:0,framingCorrectionX,journeyPixelation:tile?.proximity.pixel||0,inFrustum:!!mesh&&frustum.intersectsObject(mesh),visible:!!mesh?.visible,opacity:mesh?.material.opacity||0,
      position:mesh?.position.toArray()||null,scale:mesh?.scale.toArray()||null,
      rotation:mesh?.rotation.toArray()||null,time:video?.currentTime||0})
  };
}
