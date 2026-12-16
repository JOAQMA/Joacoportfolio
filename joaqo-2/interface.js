import {links,projectContent,copy} from './config.js';
import {FontMorph} from './font-morph.js';
import {createYouTubePlayer,youtubeWatchUrl} from './youtube-player.js';
export function createInterface({onAbout,onContact,onHome,onLanguage,onClose}) {
  const $=s=>document.querySelector(s),morph=new FontMorph();
  const player=createYouTubePlayer({host:$('#project-video'),origin:location.origin,onError:()=>{$('#video-error').hidden=false;},
    onPlayback:state=>{$('#project-play').hidden=['closed','playing','native'].includes(state);}});
  let language='en',project=null;
  try{language=localStorage.getItem('joaqo-language')==='es'?'es':'en';}catch{}
  const setters=new Map();
  document.querySelectorAll('.morph-label').forEach(el=>setters.set(el,morph.register(el,el.textContent.trim())));
  const text=(el,value,entry=false,immediate=false)=>{if(!setters.has(el))setters.set(el,morph.register(el,value,{wrap:true,entry}));else setters.get(el)(value,{immediate});};
  function configureLink(el,url,email=false){
    let valid=false;
    if(email)valid=typeof url==='string'&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(url);
    else try{valid=!!url&&new URL(url).protocol==='https:';}catch{}
    if(valid){el.href=email?'mailto:'+url:url;el.removeAttribute('aria-disabled');el.removeAttribute('title');}
    else{el.removeAttribute('href');el.setAttribute('aria-disabled','true');el.tabIndex=0;el.title=copy[language].unavailable;}
    el.addEventListener('click',event=>{if(el.getAttribute('aria-disabled')==='true')event.preventDefault();});
  }
  configureLink($('#instagram'),links.instagram);configureLink($('#x'),links.x);
  document.querySelectorAll('[data-contact]').forEach(el=>configureLink(el,links[el.dataset.contact],el.dataset.contact==='email'));
  const projectCopy=()=>{
    if(project===null)return;
    const data=projectContent[project]||{},c=copy[language];
    const title=data.title?.[language]||data.title?.en||'',description=data.description?.[language]||'';
    text($('#project-title'),title,true);text($('#project-description'),description,true);
    $('#project-description').hidden=!description;
    $('#project-video').setAttribute('aria-label',title);player.setTitle(title);
  };
  function translate(){
    const c=copy[language];document.documentElement.lang=language;
    setters.get($('#about-link'))(c.about);setters.get($('#contact-link'))(c.contactNav,{immediate:true});text($('#project-close'),c.back);
    $('#language-es').setAttribute('aria-pressed',String(language==='es'));
    $('#language-en').setAttribute('aria-pressed',String(language==='en'));
    $('#language-es').setAttribute('aria-label','Español');$('#language-en').setAttribute('aria-label','English');
    $('#language-es').dataset.accessibleLabel='Español';$('#language-en').dataset.accessibleLabel='English';
    $('#identity').dataset.accessibleLabel=language==='es'?'JOAQO — volver al inicio':'JOAQO — return to start';
    $('#identity').setAttribute('aria-label',$('#identity').dataset.accessibleLabel);
    document.querySelectorAll('.socials [aria-disabled=true]').forEach(el=>{el.title=c.unavailable;});
    document.querySelector('.nav-left').setAttribute('aria-label',language==='es'?'Información e idioma':'Information and language');
    document.querySelector('.nav-right').setAttribute('aria-label',language==='es'?'JOAQO y redes sociales':'JOAQO and social links');
    $('#scene').setAttribute('aria-label',c.canvas);text($('#fallback'),c.fallback,true);
    text($('#video-error'),c.videoError,true);text($('#youtube-fallback'),c.watchYouTube);text($('#contact h2'),c.contact,true,true);
    text($('#project-play'),language==='es'?'REPRODUCIR':'PLAY');
    document.querySelectorAll('[data-contact]').forEach(el=>{text(el,c[el.dataset.contact]);if(el.getAttribute('aria-disabled')==='true')el.title=c.unavailable;});
    $('#about-readable').replaceChildren(...c.biography.map(text=>{const p=document.createElement('p');p.textContent=text;return p;}));
    $('#about-readable').setAttribute('aria-label',language==='es'?'Biografía':'Biography');
    projectCopy();onLanguage(language);
  }
  $('#about-link').addEventListener('click',onAbout);$('#contact-link').addEventListener('click',onContact);$('#identity').addEventListener('click',onHome);
  for(const lang of ['es','en'])$('#language-'+lang).addEventListener('click',()=>{
    if(lang===language)return;language=lang;try{localStorage.setItem('joaqo-language',lang);}catch{}translate();
  });
  $('#project-close').addEventListener('click',onClose);
  $('#project-play').addEventListener('click',()=>player.play());
  document.fonts.ready.then(()=>morph.remeasure());
  addEventListener('resize',()=>morph.remeasure());
  return {
    initialize:translate,getLanguage:()=>language,
    showProject(id){
      project=id;$('#project-viewer').hidden=false;$('#video-error').hidden=true;projectCopy();
      const data=projectContent[id],fallback=$('#youtube-fallback');
      fallback.hidden=!data?.youtubeId;
      if(data?.youtubeId){fallback.href=youtubeWatchUrl(data.youtubeId);player.open({id:data.youtubeId,title:data.title[language]||data.title.en,aspectRatio:data.aspectRatio,language});}
      else{player.close();fallback.removeAttribute('href');$('#video-error').hidden=false;}
      $('#project-close').focus({preventScroll:true});
    },
    hideProject(){project=null;$('#project-viewer').hidden=true;player.close();$('#youtube-fallback').removeAttribute('href');$('#scene').focus({preventScroll:true});},
    announce(text){$('#announcer').textContent=text;}
  };
}
