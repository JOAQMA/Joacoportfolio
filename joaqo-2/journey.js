import {copy,aboutCharacterVideo,aboutCharacterPackedAlpha} from './config.js';
import {aboutLandmarks} from './about-timeline.js';
import {createSpatialContact} from './spatial-contact.js';
import {createAboutCharacter} from './about-character.js';
import {createAboutTypography} from './about-typography.js';
import {createLoopPath} from './loop-path.js';
// Original section spacing and easing, extended by a reusable return segment.
export function createJourney({THREE,scene,camera,motion,span,pixelation}) {
  const start=span+1800,spacing=1200;
  const landmarks=aboutLandmarks(start,spacing);
  const contactAt=landmarks.contactStop;
  const path=createLoopPath({span,contactAt});
  let scrollError=0,lastScrollTarget=motion.target;
  function scrollBy(amount){
    // Compensated increments retain small wheel/idle deltas on long journeys.
    if(lastScrollTarget!==motion.target)scrollError=0;
    const delta=amount-scrollError,next=motion.target+delta;
    scrollError=(next-motion.target)-delta;motion.target=lastScrollTarget=next;
  }
  let language='en',flight=null,lastStage='',ui=null;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  document.body.classList.toggle('reduced-motion',reduced.matches);
  const contact=document.querySelector('#contact'),readable=document.querySelector('#about-readable');
  const spatialContact=createSpatialContact({THREE,camera,element:contact});
  const character=createAboutCharacter({THREE,scene,camera,pixelation,source:aboutCharacterVideo,packedAlpha:aboutCharacterPackedAlpha});
  const typography=createAboutTypography({THREE,camera,root:document.querySelector('#about-spatial')});
  const rebuild=()=>typography.rebuild(copy[language].biography);
  rebuild();document.fonts.ready.then(rebuild);
  addEventListener('resize',()=>typography.resize());
  reduced.addEventListener('change',()=>{document.body.classList.toggle('reduced-motion',reduced.matches);});
  const progress=()=>span-motion.current;
  const ease=t=>t<.5?16*t*t*t*t*t:1-Math.pow(-2*t+2,5)/2;
  function cancel(){galleryStop=null;if(flight){flight=null;motion.target=motion.current;}}
  let galleryStop=null;
  function travel(destination){
    const local=typeof destination==='number'?destination:destination==='about'?start:destination==='contact'?contactAt:0;
    const target=path.forward(progress(),local);
    galleryStop=typeof destination==='number'?target:null;
    motion.direction=-1;
    if(reduced.matches){flight=null;motion.target=motion.current=span-target;motion.velocity=0;return;}
    motion.target=motion.current;
    flight={from:motion.current,to:span-target,start:performance.now(),duration:Math.max(900,Math.min(2750,1900+(target-progress())/span*700))};
  }
  return {
    reduced,aboutStart:start,contactAt,cycleLength:path.length,path,scrollBy,
    cycleProgress:()=>path.phase(progress()),forwardDestination:local=>path.forward(progress(),local),
    getCharacterTile:()=>character.getTile(),
    isTextHovered:()=>typography.isHovered(),
    attachInterface(value){ui=value;},
    setLanguage(value){language=value;rebuild();},travel,cancel,
    idleAllowed(){return !reduced.matches&&!flight&&galleryStop===null;},
    advanceIdle(dt){scrollBy(motion.direction*90*dt);},
    beforeFrame(time){
      if(!flight&&galleryStop!==null&&Math.abs(progress()-galleryStop)<.05){motion.current=motion.target=span-galleryStop;motion.velocity=0;}
      if(flight){const t=Math.min(1,(time-flight.start)/flight.duration);motion.target=flight.from+(flight.to-flight.from)*ease(t);if(t===1)flight=null;}
    },
    afterFrame(mode,dt){
      const p=path.phase(progress()),contactArrival=landmarks.contactArrival,inAbout=p>start-1000&&p<contactArrival-50&&mode==='explore';
      typography.update({p,start,spacing,contactAt:contactArrival,mode,reduced:reduced.matches,travelling:!!flight,velocity:motion.velocity});
      character.update({progress:p,start,contactAt,mode,reduced:reduced.matches,dt});
      const contactVisible=mode==='explore'&&p>contactArrival-300&&p<contactArrival+900;
      contact.hidden=!contactVisible;if(contactVisible){
        spatialContact.update(contactArrival+950-p,{opacity:THREE.MathUtils.smoothstep(p,contactArrival-300,contactArrival),reduced:reduced.matches,velocity:motion.velocity});
      }
      readable.hidden=!inAbout;
      const stage=contactVisible?'contact':inAbout?'about':p>contactAt&&p<path.length-2000?'transition':'gallery';
      if(stage!==lastStage){lastStage=stage;if(stage==='about')ui?.announce(copy[language].atAbout);if(stage==='contact')ui?.announce(copy[language].atContact);}
    },
    getNavigationState:()=>({progress:progress(),cycleProgress:path.phase(progress()),flight:!!flight,galleryStop}),
    getState(){const text=typography.snapshot();return {progress:progress(),cycleProgress:path.phase(progress()),cycle:Math.floor(progress()/path.length),cycleLength:path.length,aboutStart:start,contactAt,transitionStart:path.transitionStart,landmarks,flight:!!flight,galleryStop,stage:lastStage,reduced:reduced.matches,character:character.snapshot(),typography:text,sections:text.sections};}
  };
}
