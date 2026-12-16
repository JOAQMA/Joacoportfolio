import {proximitySettings as settings} from './config.js';
// Same oriented-rectangle nearest-point construction used by proximity-warp.
// Analytic smoothsteps are independent of frame rate and reverse exactly.
export function createProximityDissolve({THREE,camera}){
  const local=new THREE.Vector3(),nearest=new THREE.Vector3();
  return{update(tile,{active=true,reduced=false}={}){
    tile.mesh.updateWorldMatrix(true,false);
    local.copy(camera.position);tile.mesh.worldToLocal(local);
    nearest.set(Math.max(-.5,Math.min(.5,local.x)),Math.max(-.5,Math.min(.5,local.y)),0);
    tile.mesh.localToWorld(nearest);
    const distance=nearest.distanceTo(camera.position);
    const alpha=active?THREE.MathUtils.smoothstep(distance,settings.invisibleAt,settings.fadeStart):1;
    const state=tile.proximity||(tile.proximity={});
    state.distance=distance;state.alpha=alpha;
    // One proximity factor starts pixelation and opacity loss together.
    state.pixel=active&&!reduced?1-alpha:0;
    return state;
  }};
}
