// Project an upright world-space plane into CSS, preserving native links/focus.
// No billboarding: its axes stay fixed while the real camera view changes.
import {createTextProximity} from './text-proximity.js';
export function createSpatialContact({THREE,camera,element}){
  const proximity=createTextProximity({THREE,camera});
  const model=new THREE.Matrix4(),projected=new THREE.Matrix4();
  let width=0,height=0;
  const observer=new ResizeObserver(entries=>{
    const rect=entries[0].contentRect;
    if(rect.width&&rect.height){width=rect.width;height=rect.height;}
  });
  observer.observe(element);
  return {update(depth,{opacity=1,reduced=false,velocity=0}={}){
    if(!width||!height){width=element.offsetWidth;height=element.offsetHeight;}
    if(!width||!height)return;
    const scale=2*Math.tan(THREE.MathUtils.degToRad(50)/2)*500/innerHeight;
    model.makeScale(scale,-scale,1);
    model.setPosition(-width*scale/2,height*scale/2+5,-depth);
    camera.updateMatrixWorld();
    const state=proximity.update(element,model,{width,height,reduced,velocity});
    element.style.opacity=String(opacity*state.alpha);
    projected.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(model);
    const e=projected.elements,a=new Array(16).fill(0),divisor=e[15];
    if(divisor<=0){element.style.visibility='hidden';return;}
    element.style.visibility='visible';
    for(let col=0;col<4;col++){
      const i=col*4;
      a[i]=innerWidth*.5*(e[i]+e[i+3])/divisor;
      a[i+1]=innerHeight*.5*(-e[i+1]+e[i+3])/divisor;
      a[i+3]=e[i+3]/divisor;
    }
    // Keep the unused CSS Z axis invertible for rendering and hit testing.
    a[10]=1;
    element.style.transform='matrix3d('+a.join(',')+')';
  }};
}
