// Spatial lifetime is independent of decoding. Near/behind-camera geometry
// leaves the frame through perspective and camera clipping, not a z=0 cutoff.
export function updateGalleryVisibility(tile,{distance,dt,eligible=true,target=1}){
  const state=tile.visibility||(tile.visibility={inside:distance<2900,alpha:0});
  if(state.inside){if(distance>3100)state.inside=false;}
  else if(distance<2900)state.inside=true;
  // Reversible 450ms envelope with a 200-unit hysteresis band.
  const goal=state.inside&&eligible?1:0,step=dt/.45;
  state.alpha+=Math.max(-step,Math.min(step,goal-state.alpha));
  const eased=state.alpha*state.alpha*(3-2*state.alpha);
  const distant=Math.max(0,Math.min(1,(2500-distance)/1000));
  const desired=distant*target;
  tile.spatialOpacity=tile.spatialOpacity??0;
  tile.spatialOpacity+=(desired-tile.spatialOpacity)*(1-Math.exp(-12*dt));
  tile.material.opacity=tile.spatialOpacity*eased;
  tile.mesh.visible=tile.loaded&&state.alpha>0&&tile.material.opacity>.001;
}
