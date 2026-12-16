// Only the rapid per-letter font cycling is carried over from the typography
// experiment. Fixed resting advances prevent its old width-changing layout.
export const fontMorphPalette=['Georgia','Impact','monospace','Arial Black','Sora'];
export const fontMorphTiming={stagger:18,step:65,restore:340};
// Font and color share one update, including every restore/interruption path.
// Clearing the inline color restores inherited theme/semantic interaction states.
export function applyFontMorphFrame(face,font){
  face.style.fontFamily=font;
  face.style.color=font?'var(--joaqo-secondary)':'';
}
export class FontMorph {
  constructor(){
    this.labels=new Map();this.active=null;this.queued=null;this.timers=new Set();
    this.reduced=matchMedia('(prefers-reduced-motion: reduce)');this.context=document.createElement('canvas').getContext('2d');
    this.reduced.addEventListener('change',()=>{if(this.reduced.matches)this.clear();});
    this.observer=new IntersectionObserver(entries=>{for(const entry of entries){const state=this.labels.get(entry.target);if(!state)continue;
      if(entry.isIntersecting&&!entry.target.closest('[hidden]')){if(!state.seen){state.seen=true;this.pulse(state);}}else state.seen=false;
    }},{threshold:.3});
  }
  register(element,text,{wrap=false,entry=false}={}){
    const state={element,text,running:false,pending:null,glyphs:[],wrap,seen:false};this.labels.set(element,state);
    this.build(state,text);
    element.addEventListener('pointerenter',event=>{if(event.pointerType!=='touch')this.pulse(state);});
    element.addEventListener('focus',()=>this.pulse(state));
    if(entry)this.observer.observe(element);
    return (text,{immediate=false}={})=>{if(state.text===text)return;if(state.running&&!immediate)state.pending=text;else{state.pending=null;this.build(state,text);}};
  }
  build(state,text){
    state.text=text;state.element.setAttribute('aria-label',state.element.dataset.accessibleLabel||text);state.element.replaceChildren();
    const style=getComputedStyle(state.element);state.rest=style.fontFamily;
    this.context.font=`${style.fontWeight} ${style.fontSize} ${state.rest}`;
    const spacing=parseFloat(style.letterSpacing)||0;
    if(state.wrap){state.element.classList.add('text-wave');state.element.style.setProperty('--wave-line-height',style.lineHeight==='normal'?parseFloat(style.fontSize)*1.5+'px':style.lineHeight);}
    state.glyphs=[];
    const append=(char,parent)=>{const box=document.createElement('span'),face=document.createElement('span');box.className='morph-glyph';box.setAttribute('aria-hidden','true');box.style.width=(this.context.measureText(char).width+spacing)+'px';face.className='morph-face';face.textContent=char;box.append(face);parent.append(box);state.glyphs.push(face);};
    if(state.wrap)text.split(' ').forEach((word,i)=>{if(i)state.element.append(document.createTextNode(' '));const group=document.createElement('span');group.className='text-wave-word';for(const char of word)append(char,group);state.element.append(group);});
    else for(const char of text)append(char,state.element);
  }
  pulse(state){
    if(state.running||this.reduced.matches||!state.glyphs.length)return;
    // One short-text wave at a time, with only the latest request queued.
    if(this.active){this.queued=state;return;}
    this.active=state;state.running=true;state.element.dataset.morphing='true';
    const palette=fontMorphPalette,{stagger,step:interval,restore}=fontMorphTiming;
    const later=(fn,delay)=>{const id=setTimeout(()=>{this.timers.delete(id);fn();},delay);this.timers.add(id);};
    state.glyphs.forEach((face,i)=>{for(let step=0;step<5;step++)later(()=>{applyFontMorphFrame(face,palette[(step+i)%palette.length]);},i*stagger+step*interval);later(()=>{applyFontMorphFrame(face,'');},i*stagger+restore);});
    later(()=>{state.running=false;delete state.element.dataset.morphing;this.active=null;if(state.pending!==null){const text=state.pending;state.pending=null;this.build(state,text);}const queued=this.queued;this.queued=null;if(queued&&!queued.element.closest('[hidden]'))this.pulse(queued);},state.glyphs.length*stagger+380);
  }
  clear(){for(const id of this.timers)clearTimeout(id);this.timers.clear();this.active=null;this.queued=null;for(const state of this.labels.values()){state.running=false;delete state.element.dataset.morphing;state.glyphs.forEach(face=>{applyFontMorphFrame(face,'');});if(state.pending!==null){const text=state.pending;state.pending=null;this.build(state,text);}}}
  remeasure(){this.labels.forEach(state=>{if(!state.running)this.build(state,state.text);});}
}
