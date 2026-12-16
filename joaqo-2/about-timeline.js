export function aboutLandmarks(start,spacing=1200){
  const biographyEnd=start+spacing*2+580,contactArrival=start+spacing*2+1050;
  return{aboutEntry:start-2000,biographyStart:start,fullyVisible:start-1000,
    biographyEnd,contactTransition:biographyEnd,contactArrival,contactStop:contactArrival+450,pathEnd:contactArrival+900};
}
const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
export function characterEnvelope(progress,landmarks){
  return smooth(landmarks.aboutEntry,landmarks.fullyVisible,progress)
    *(1-smooth(landmarks.contactTransition,landmarks.contactArrival,progress));
}
