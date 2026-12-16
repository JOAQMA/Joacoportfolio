import {proximitySettings} from './config.js';

// Warp live glyphs in projected space with the same radial gain as the planes.
// Native text, focus targets and font-morph faces remain intact.
export function createTextProximity({THREE,camera}){
  const local=new THREE.Vector3(),nearest=new THREE.Vector3();
  const inverse=new THREE.Matrix4(),mvp=new THREE.Matrix4(),unproject=new THREE.Matrix4();
  const point=new THREE.Vector4();
  return {update(element,model,{width,height,reduced=false,velocity=0}={}){
    inverse.copy(model).invert();local.copy(camera.position).applyMatrix4(inverse);
    nearest.set(Math.max(0,Math.min(width,local.x)),Math.max(0,Math.min(height,local.y)),0).applyMatrix4(model);
    const distance=nearest.distanceTo(camera.position);
    const alpha=THREE.MathUtils.smoothstep(distance,proximitySettings.invisibleAt,proximitySettings.fadeStart);
    const strength=reduced?0:1-THREE.MathUtils.smoothstep(distance,350,1200);
    const speed=Math.min(Math.abs(velocity)*.0073333333,.55);
    mvp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(model);unproject.copy(mvp).invert();
    for(const glyph of element.querySelectorAll?.('.about-glyph,.morph-glyph')||[]){
      if(!strength){glyph.style.transform='';continue;}
      let x=glyph.offsetWidth/2,y=glyph.offsetHeight/2,node=glyph;
      while(node&&node!==element){x+=node.offsetLeft||0;y+=node.offsetTop||0;node=node.offsetParent;}
      point.set(x,y,0,1).applyMatrix4(mvp);
      if(point.w<=0){glyph.style.transform='';continue;}
      const radius=Math.min(Math.hypot(.5*point.x/point.w,.5*point.y/point.w),1.25);
      const gain=1+strength*((.1+.9*speed)*radius*radius+(.2+.8*speed)*radius*radius*radius);
      point.x*=gain;point.y*=gain;point.applyMatrix4(unproject);
      glyph.style.transform=`translate(${point.x/point.w-x}px,${point.y/point.w-y}px) scale(${gain})`;
    }
    element.inert=alpha<.05;
    return {alpha,strength,distance};
  }};
}
