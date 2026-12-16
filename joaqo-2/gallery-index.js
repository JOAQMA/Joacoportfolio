import {directory,createDirectory,directoryLabel} from './directory.js';
import {projectContent} from './config.js';
import {FontMorph} from './font-morph.js';
import {galleryIndexOpacity} from './gallery-navigation.js';

// Screen-fixed HTML navigation. No Three.js node, projection or scene resources.
export function createGalleryIndex({element,wordmark,onProject}){
  const model=createDirectory(onProject),morph=new FontMorph();
  let language='en',buttons=[],opacity=1,opened=false,toggle,list;
  function measure(){const rect=wordmark.getBoundingClientRect();element.style.left=rect.left+'px';element.style.top=(rect.bottom+8)+'px';}
  const resize=new ResizeObserver(measure);resize.observe(wordmark);addEventListener('resize',measure);measure();
  function render(focusKey){
    morph.clear();morph.labels.clear();element.replaceChildren();buttons=[];
    toggle=document.createElement('button');toggle.type='button';toggle.id='index-toggle';toggle.className='index-toggle';toggle.setAttribute('aria-expanded',String(opened));toggle.setAttribute('aria-controls','index-directory');element.append(toggle);morph.register(toggle,directoryLabel(directory,language));
    toggle.addEventListener('click',()=>{opened=!opened;list.hidden=!opened;toggle.setAttribute('aria-expanded',String(opened));});
    list=document.createElement('ul');list.id='index-directory';list.className='index-tree';list.hidden=!opened;element.append(list);
    for(const row of model.rows){
      const {node,depth}=row,key=node.key??'project-'+node.project;
      const li=document.createElement('li');li.style.setProperty('--depth',depth);list.append(li);
      const button=document.createElement('button');button.type='button';button.dataset.key=key;
      const icon=document.createElement('span');icon.className='index-icon';icon.textContent=node.children?(row.expanded?'−':'+'):'›';icon.setAttribute('aria-hidden','true');button.append(icon);
      const label=document.createElement('span');label.className='index-label';button.append(label);
      morph.register(label,directoryLabel(node,language)+(node.children?'/':''),{wrap:true});
      button.addEventListener('focus',()=>morph.pulse(morph.labels.get(label)));
      button.addEventListener('pointerenter',event=>{if(event.pointerType!=='touch')morph.pulse(morph.labels.get(label));});
      button.setAttribute('aria-label',directoryLabel(node,language));
      if(node.children)button.setAttribute('aria-expanded',String(row.expanded));
      else button.title=projectContent[node.project].title[language]||projectContent[node.project].title.en;
      button.addEventListener('click',()=>{
        if(!node.children){collapse();toggle.focus({preventScroll:true});}
        model.activate(node);if(node.children)render(key);
      });
      li.append(button);buttons.push({button,row,key});
    }
    element.setAttribute('aria-label',language==='es'?'Directorio de la galería':'Gallery directory');
    if(focusKey)buttons.find(b=>b.key===focusKey)?.button.focus({preventScroll:true});
  }
  function collapse(){opened=false;if(list)list.hidden=true;toggle?.setAttribute('aria-expanded','false');}
  // Native button activation remains intact; menu input never reaches journey controls.
  for(const type of ['click','pointerdown','wheel'])element.addEventListener(type,event=>event.stopPropagation());
  element.addEventListener('keydown',event=>{
    event.stopPropagation();
    if(event.key==='Escape'){event.preventDefault();collapse();toggle.focus({preventScroll:true});return;}
    if(document.activeElement===toggle&&event.key==='ArrowDown'){
      event.preventDefault();opened=true;list.hidden=false;toggle.setAttribute('aria-expanded','true');buttons[0]?.button.focus({preventScroll:true});return;
    }
    const i=buttons.findIndex(b=>b.button===document.activeElement);if(i<0)return;
    const item=buttons[i];let next=i;
    if(event.key==='ArrowDown')next=Math.min(i+1,buttons.length-1);
    else if(event.key==='ArrowUp')next=Math.max(i-1,0);
    else if(event.key==='Home')next=0;
    else if(event.key==='End')next=buttons.length-1;
    else if(event.key==='ArrowRight'){
      if(item.row.node.children&&!item.row.expanded){model.expand(item.row.node);render(item.key);}
      else next=Math.min(i+1,buttons.length-1);
    }else if(event.key==='ArrowLeft'){
      if(item.row.expanded){model.collapse(item.row.node);render(item.key);}
      else next=Math.max(0,buttons.findIndex(b=>b.key===item.row.parent));
    }else return;
    event.preventDefault();event.stopPropagation();buttons[next]?.button.focus({preventScroll:true});
  });
  document.fonts.ready.then(()=>{morph.remeasure();measure();});
  addEventListener('resize',()=>morph.remeasure());
  return {
    setLanguage(value){language=value;render();},
    update({progress,aboutStart,cycleLength,mode}){
      opacity=mode==='explore'?galleryIndexOpacity(progress,aboutStart,cycleLength):0;
      const visible=opacity>.01;element.hidden=!visible;element.inert=!visible;
      if(!visible)collapse();
      element.style.opacity=String(opacity);element.style.pointerEvents=visible?'auto':'none';
    },
    snapshot:()=>({opacity,opened,expanded:model.rows.filter(row=>row.expanded).map(row=>row.node.key),rows:model.rows.map(row=>row.node.project??row.node.key)})
  };
}
