import {fontMorphPalette,fontMorphTiming,applyFontMorphFrame} from './font-morph.js';
import {createTextProximity} from './text-proximity.js';

// Real glyphs on the original tilted world planes, projected like contact.
// No rasterized passage, layout-changing font metrics, extra RAF or timer loop.
export function createAboutTypography({THREE,camera,root}){
  const context=document.createElement('canvas').getContext('2d');
  const model=new THREE.Matrix4(),projected=new THREE.Matrix4(),offset=new THREE.Matrix4();
  const scaleVector=new THREE.Vector3();
  const proximity=createTextProximity({THREE,camera});
  let passages=[],glyphs=[],phase='idle',armed=true,outsideSince=null,runs=0,narrow=camera.aspect<.9,texts=[],motionReduced=false;
  function phaseTo(value){if(value!==phase){phase=value;root.dataset.phase=value;}}
  function restore(){for(const p of passages){p.started=null;p.hovered=false;}for(const g of glyphs){applyFontMorphFrame(g.face,'');g.font='';}phaseTo('idle');}
  function trigger(passage,now,reason){
    if(motionReduced||!passage.visible||passage.started!==null)return;
    passage.started=now;passage.runs++;passage.lastTrigger=reason;runs++;phaseTo('font-wave');
  }
  function rebuild(values=texts){
    texts=values;narrow=camera.aspect<.9;restore();passages=[];glyphs=[];root.replaceChildren();
    context.font='400 76px Sora';
    texts.forEach((text,order)=>{
      const first=glyphs.length;
      const element=document.createElement('p');element.className='about-passage';element.style.width=(narrow?1024:1536)+'px';
      text.split(' ').forEach((word,wordIndex)=>{
        if(wordIndex)element.append(document.createTextNode(' '));
        const wordElement=document.createElement('span');wordElement.className='about-word';
        for(const char of word){
          const box=document.createElement('span');box.className='about-glyph';box.style.width=context.measureText(char).width+'px';
          const face=document.createElement('span');face.className='about-face';face.textContent=char;box.append(face);
          glyphs.push({face,font:''});wordElement.append(box);
        }
        element.append(wordElement);
      });
      root.append(element);
      const passage={element,order,glyphs:glyphs.slice(first),width:narrow?1024:1536,height:element.offsetHeight,visible:false,opacity:0,z:0,started:null,runs:0,hovered:false,lastTrigger:null};
      element.addEventListener('pointerenter',event=>{if(event.pointerType==='touch')return;passage.hovered=true;trigger(passage,performance.now(),'hover');});
      element.addEventListener('pointerleave',()=>{passage.hovered=false;});
      passages.push(passage);
    });
  }
  function animate(now,reduced){
    if(reduced){if(passages.some(p=>p.started!==null))restore();return;}
    const active=passages.filter(p=>p.started!==null);if(!active.length)return;
    const {stagger,step,restore:rest}=fontMorphTiming;
    phaseTo('font-wave');
    for(const passage of active){const age=now-passage.started;passage.glyphs.forEach((g,i)=>{
      const local=age-i*stagger;
      const font=local>=0&&local<rest?fontMorphPalette[(Math.min(4,Math.floor(local/step))+i)%fontMorphPalette.length]:'';
      if(g.font!==font){g.font=font;applyFontMorphFrame(g.face,font);}
    });
    if(age>passage.glyphs.length*stagger+rest){passage.started=null;passage.glyphs.forEach(g=>{applyFontMorphFrame(g.face,'');g.font='';});}}
    if(passages.every(p=>p.started===null))phaseTo('complete');
  }
  function project(passage,x,y,z,width,reduced,velocity){
    const s=width/passage.width;
    model.makeRotationX(-.38);model.scale(scaleVector.set(s,-s,1));
    model.setPosition(x,y,z);offset.makeTranslation(-passage.width/2,-passage.height/2,0);model.multiply(offset);
    const state=proximity.update(passage.element,model,{width:passage.width,height:passage.height,reduced,velocity});
    passage.opacity*=state.alpha;
    passage.element.style.opacity=String(passage.opacity);
    projected.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(model);
    const e=projected.elements,a=new Array(16).fill(0),divisor=e[15];
    if(divisor<=0){passage.element.style.visibility='hidden';return;}
    for(let col=0;col<4;col++){const i=col*4;a[i]=innerWidth*.5*(e[i]+e[i+3])/divisor;a[i+1]=innerHeight*.5*(-e[i+1]+e[i+3])/divisor;a[i+3]=e[i+3]/divisor;}
    a[10]=1;const transform='matrix3d('+a.join(',')+')';
    if(passage.transform!==transform){passage.transform=transform;passage.element.style.transform=transform;}
  }
  return{
    rebuild,
    isHovered:()=>passages.some(p=>p.hovered&&p.visible),
    resize(){if((camera.aspect<.9)!==narrow)rebuild();},
    update({p,start,spacing,contactAt,mode,reduced,alongside,travelling=false,velocity=0,now=performance.now()}){
      motionReduced=reduced;
      const outside=mode!=='explore'||p<start-1400||p>contactAt-200;
      if(outside){outsideSince??=now;if(now-outsideSince>900)armed=true;}else outsideSince=null;
      const current=Math.max(0,Math.floor((p-(start+580))/spacing)+1);
      camera.updateMatrixWorld();
      for(const passage of passages){
        const depth=start+passage.order*spacing+700-p;
        const worldWidth=2*Math.tan(THREE.MathUtils.degToRad(50)/2)*500*camera.aspect;
        const width=narrow?Math.max(150,worldWidth*.85):Math.max(270,worldWidth*.64);
        const far=1-THREE.MathUtils.smoothstep(depth,1200,2300);
        passage.opacity=far;passage.z=-depth;
        const wasVisible=passage.visible;
        passage.visible=mode==='explore'&&!reduced&&passage.order===current&&depth>80&&depth<2300&&passage.opacity>.001;
        if(!passage.visible)passage.hovered=false;
        if(passage.visible!==wasVisible)passage.element.style.visibility=passage.visible?'visible':'hidden';
        if(passage.visible){
          const alpha=String(passage.opacity);
          if(passage.alpha!==alpha){passage.alpha=alpha;passage.element.style.opacity=alpha;}
          project(passage,0,-38,-depth,width,reduced,velocity);
          if(armed&&!travelling&&Math.abs(velocity)<20&&passage.opacity>.5&&depth<1200&&depth>350){
            armed=false;trigger(passage,now,'entry');
          }
        }
      }
      animate(now,reduced);
    },
    snapshot:()=>({phase,runs,armed,glyphs:glyphs.length,sections:passages.map(({order,z,visible,opacity,width,height,runs,hovered,lastTrigger})=>({order,z,visible,opacity,width,height,runs,hovered,lastTrigger}))})
  };
}
