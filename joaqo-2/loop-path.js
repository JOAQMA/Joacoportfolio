// Unbounded logical progress; only scene-local coordinates are reduced modulo.
export const cyclePosition=(progress,length)=>{
  const value=progress-Math.floor(progress/length)*length;
  return value===0||value>=length?0:value;
};
export function nextForwardOccurrence(progress,destination,length){
  const phase=cyclePosition(destination,length);
  const occurrence=Math.floor(progress/length)*length+phase;
  return occurrence>progress+1e-7?occurrence:occurrence+length;
}
export function createLoopPath({span,contactAt}){
  const transitionStart=contactAt+450,length=transitionStart+2850,recycleBehind=4000;
  const phase=progress=>cyclePosition(progress,length);
  // Recycle only behind the camera to beyond its far clip; reversible and hidden.
  const planeDepth=(slot,progress)=>cyclePosition(slot*500+500-phase(progress)+recycleBehind,length)-recycleBehind;
  return {
    length,transitionStart,recycleBehind,phase,
    forward:(progress,destination)=>nextForwardOccurrence(progress,destination,length),
    planeDepth,
    detailApproach(slot,progress){
      const depth=planeDepth(slot,progress);
      return {progress:progress+depth-500,origin:progress+depth-(slot*500+500)};
    },
    backgroundProgress(progress,total=28200){
      const p=phase(progress),galleryEnd=total-(transitionStart-span);
      if(p<=span)return p/span*galleryEnd;
      if(p<=transitionStart)return galleryEnd+p-span;
      // Cubic return segment: same value/slope leaving CONTACT, zero slope at
      // the gallery seam. No backdrop transform or shader is reconstructed.
      const distance=length-transitionStart,t=(p-transitionStart)/distance;
      return (2*t*t*t-3*t*t+1)*total+(t*t*t-2*t*t+t)*distance;
    }
  };
}
