// Full-length playback only. Gallery video textures never use this player.
export const isYouTubeId=id=>typeof id==='string'&&/^[A-Za-z0-9_-]{11}$/.test(id);
export const youtubeWatchUrl=id=>`https://www.youtube.com/watch?v=${encodeURIComponent(id)}`;
export function youtubeEmbedUrl(id,{origin,language='en'}={}){
  if(!isYouTubeId(id))throw Error('Invalid YouTube video ID');
  const url=new URL(`https://www.youtube-nocookie.com/embed/${id}`);
  const parameters={autoplay:'1',controls:'1',playsinline:'1',fs:'1',rel:'0',hl:language,enablejsapi:'1'};
  if(origin&&/^https?:\/\//.test(origin))parameters.origin=new URL(origin).origin;
  for(const [key,value] of Object.entries(parameters))url.searchParams.set(key,value);
  return url.href;
}
const apiLoads=new WeakMap();
export function loadYouTubeAPI(doc){
  const view=doc.defaultView;if(!view)return Promise.resolve(null);
  if(view.YT?.Player)return Promise.resolve(view.YT);
  if(apiLoads.has(doc))return apiLoads.get(doc);
  const ready=new Promise((resolve,reject)=>{
    const previous=view.onYouTubeIframeAPIReady;
    view.onYouTubeIframeAPIReady=()=>{try{previous?.();}finally{resolve(view.YT);}};
    const script=doc.createElement('script');script.src='https://www.youtube.com/iframe_api';script.async=true;
    script.addEventListener('error',()=>{apiLoads.delete(doc);reject(Error('YouTube API unavailable'));});
    doc.head.append(script);
  });
  apiLoads.set(doc,ready);return ready;
}
export function createYouTubePlayer({host,onError=()=>{},origin,onPlayback=()=>{},loadAPI=loadYouTubeAPI}){
  let frame=null,api=null;
  function close(){
    // Destroying the browsing context stops media, including blocked/error cases.
    frame=null;const previous=api;api=null;previous?.destroy();host.replaceChildren();host.hidden=true;onPlayback('closed');
  }
  return {
    open({id,title,aspectRatio,language}){
      close();
      if(!isYouTubeId(id)){onError();return false;}
      host.style.setProperty('--project-aspect',aspectRatio<1?'0.5625':'1.7777777778');
      host.classList.toggle('portrait',aspectRatio<1);
      const iframe=host.ownerDocument.createElement('iframe');
      iframe.id='project-youtube';iframe.title=title;
      iframe.allow='autoplay; encrypted-media; picture-in-picture';
      iframe.allowFullscreen=true;iframe.referrerPolicy='strict-origin-when-cross-origin';
      iframe.addEventListener('error',()=>{if(frame===iframe)onError();});
      iframe.src=youtubeEmbedUrl(id,{origin,language});
      frame=iframe;host.replaceChildren(iframe);host.hidden=false;
      onPlayback('waiting');
      // Late API callbacks from a closed/replaced iframe cannot start playback.
      loadAPI(host.ownerDocument).then(YT=>{
        if(frame!==iframe||!YT)return;
        api=new YT.Player(iframe,{events:{
          onReady:event=>{if(frame===iframe)event.target.playVideo();},
          onAutoplayBlocked:()=>{if(frame===iframe)onPlayback('blocked');},
          onStateChange:event=>{if(frame===iframe)onPlayback(event.data===1?'playing':'paused');},
          onError:()=>{if(frame===iframe){onPlayback('unavailable');onError();}}
        }});
      }).catch(()=>{if(frame===iframe)onPlayback('native');});
      return true;
    },
    play(){if(api?.playVideo)api.playVideo();else frame?.focus?.();},
    setTitle(title){if(frame)frame.title=title;},close
  };
}
