// Adapted from mosaic-prototype/pointer-pixelation.js and shaders.js.
// Same .96 pointer convergence, hash/field weighting, 14×12 block character,
// centered UV quantization, and 2500ms cutoff. Entry state is captured per image
// so its resolve cannot be canceled by mouseleave. No second picking system.
import {theme} from './theme.js';
export function createImagePixelation({THREE}){
  const entries=new Map(),raw=new THREE.Vector2(),smoothed=new THREE.Vector2();
  const fine=matchMedia('(any-hover: hover) and (any-pointer: fine)'),reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let initialized=false,lastFrame=null,lastPointer='mouse',blocked=false;
  const projected=new THREE.Vector3();
  const uniformsGLSL=`
    uniform vec2 uMosaicSize;
    uniform vec2 uMosaicMouse;
    uniform vec2 uMosaicPos;
    uniform float uHoverPixelation,uProximityPixelation;
    uniform float uMosaicAspect;
    uniform vec2 uProximityMouse,uProximityPos;
    float mosaicHash(vec2 st){return fract(sin(dot(st,vec2(12.9898,78.233)))*43758.5453123);}
    vec2 mosaicCell(vec2 source,float lag,vec2 mouse,vec2 pos){
      if(lag<=0.0)return vec2(0.0);
      vec2 crop=vec2(min((uMosaicSize.x/uMosaicSize.y)/uMosaicAspect,1.0),min(uMosaicAspect/(uMosaicSize.x/uMosaicSize.y),1.0));
      vec2 uv=source*crop;
      float cellDistance=distance(floor(uv*10.0)/10.0,mouse);
      float mouseDistance=1.0-smoothstep(0.4,0.6,distance(pos,mouse));
      float pulse=mosaicHash(pos*crop)<0.1?
        (mosaicHash(pos/max(uv,vec2(0.00001)))<0.1?2.0*lag:smoothstep(0.0,0.5,lag)*4.0*mouseDistance):
        2.0*lag*cellDistance*mouseDistance;
      float aspect=clamp(uMosaicSize.x/max(uMosaicSize.y,1.0),0.5,2.0);
      return vec2(14.0*sqrt(aspect),12.0/sqrt(aspect))*pulse/max(uMosaicSize,vec2(1.0));
    }
    vec2 mosaicUV(vec2 source){
      if(uHoverPixelation<=0.0&&uProximityPixelation<=0.0)return source;
      // Both triggers call the EXACT hover field/grid/sampling implementation.
      vec2 cell=max(mosaicCell(source,uHoverPixelation,uMosaicMouse,uMosaicPos),
                    mosaicCell(source,uProximityPixelation,uProximityMouse,uProximityPos));
      vec2 result=source;
      if(cell.x>.00001)result.x=(floor(result.x/cell.x)+.5)*cell.x;
      if(cell.y>.00001)result.y=(floor(result.y/cell.y)+.5)*cell.y;
      return clamp(result,vec2(.0001),vec2(.9999));
    }
  `;
  function attach(tile){
    const material=tile.material;
    const uniforms={uMosaicSize:{value:new THREE.Vector2(1,1)},uMosaicMouse:{value:new THREE.Vector2()},uMosaicPos:{value:new THREE.Vector2()},uHoverPixelation:{value:0},uMosaicAspect:{value:1},uProximityPixelation:{value:0},uProximityMouse:{value:new THREE.Vector2()},uProximityPos:{value:new THREE.Vector2()}};
    const previousCompile=material.onBeforeCompile.bind(material),previousKey=material.customProgramCacheKey.bind(material);
    // Character-only, linear-light recoloring after mosaic sampling and video
    // decoding. Positive blue-over-green isolates coral/rose from warm skin;
    // red dominance excludes neutral clothing and unrelated colors.
    const recolorGLSL=`
      uniform vec3 uCharacterAccent;
      uniform vec3 uCharacterHoverAccent;
      vec3 characterAccent(vec3 source,float hoverMix){
        float peak=max(source.r,max(source.g,source.b));
        float pinkness=(source.b-source.g)/max(peak,.00001);
        float redDominance=(source.r-max(source.g,source.b))/max(peak,.00001);
        float mask=smoothstep(.001,.018,pinkness)*smoothstep(.12,.40,redDominance)*smoothstep(.002,.025,peak);
        float light=dot(source,vec3(.2126,.7152,.0722));
        vec3 accent=mix(uCharacterAccent,uCharacterHoverAccent,hoverMix);
        // Fixed luminance of the original video's accent preserves its shading
        // ratios without auto-boosting darker sampled colors toward neon.
        vec3 replacement=accent*light/.2389260281;
        replacement/=max(1.0,max(replacement.r,max(replacement.g,replacement.b)));
        return mix(source,replacement,mask);
      }
    `;
    material.onBeforeCompile=shader=>{
      previousCompile(shader);Object.assign(shader.uniforms,uniforms);
      shader.fragmentShader=uniformsGLSL+shader.fragmentShader.replace('#include <map_fragment>',`
        #ifdef USE_MAP
          vec2 mosaicSample=mosaicUV(vUv);
          vec4 texelColor=texture2D(map,mosaicSample);
          texelColor=mapTexelToLinear(texelColor);
          diffuseColor*=texelColor;
        #endif
      `);
      if(tile.packedAlpha)shader.fragmentShader=shader.fragmentShader.replace(
        'vec4 texelColor=texture2D(map,mosaicSample);',
        'vec4 texelColor=texture2D(map,vec2(mosaicSample.x*.5,mosaicSample.y));\n'+
        'texelColor.a*=texture2D(map,vec2(.5+mosaicSample.x*.5,mosaicSample.y)).r;');
      if(tile.character){
        shader.uniforms.uCharacterAccent={value:new THREE.Color(theme.accent).convertSRGBToLinear()};
        shader.uniforms.uCharacterHoverAccent={value:new THREE.Color(theme.secondary).convertSRGBToLinear()};
        shader.fragmentShader=recolorGLSL+shader.fragmentShader.replace(
          'texelColor=mapTexelToLinear(texelColor);',
          `texelColor=mapTexelToLinear(texelColor);
          // Use the identical hover mosaic field, measured in screen pixels.
          // The 2500ms bookkeeping flag outlives the visible pixelation; color
          // resolves with the actual cells, with no hold, timer or extra fade.
          vec2 characterHoverCell=mosaicCell(vUv,uHoverPixelation,uMosaicMouse,uMosaicPos)*uMosaicSize;
          float characterHoverMix=smoothstep(1.0,2.0,max(characterHoverCell.x,characterHoverCell.y));
          texelColor.rgb=characterAccent(texelColor.rgb,characterHoverMix);`);
      }
    };
    const key=previousKey();material.customProgramCacheKey=()=>key+'-shared-hover-mosaic-v3'+(tile.packedAlpha?'-packed-alpha':'')+(tile.character?'-selective-accent-hover-v3':'');
    entries.set(tile,{uniforms,started:null,initialLag:0,active:false,near:false});
  }
  return{
    attach,
    move(x,y,event){
      raw.set(x,y);lastPointer=event.pointerType||'mouse';blocked=!!event.target.closest?.('a,button,input,video');
      if(!initialized){smoothed.copy(raw);initialized=true;}
    },
    enter(tile,now,camera){
      const e=entries.get(tile);
      if(!e||e.active||!fine.matches||reduced.matches||lastPointer==='touch'||blocked)return;
      e.started=now;e.active=true;
      // The original is motion-driven. A minimum entry impulse makes a short
      // hover visible even if the pointer stops, then uses the original decay.
      e.initialLag=Math.max(.45,(Math.abs(raw.x-smoothed.x)+Math.abs(raw.y-smoothed.y))/2);
      e.uniforms.uMosaicMouse.value.copy(raw);
      projected.copy(tile.mesh.position).project(camera);
      e.uniforms.uMosaicPos.value.set(projected.x*.5,projected.y*.5);
    },
    update(now,camera){
      const dt=lastFrame===null?0:Math.max(0,(now-lastFrame)/1000);lastFrame=now;
      smoothed.lerp(raw,1-Math.pow(.96,dt*60));
      for(const [tile,e] of entries){
        const proximity=reduced.matches?0:(tile.proximity?.pixel||0);
        if(proximity>0&&!e.near){
          // Capture a virtual pointer once, just like an ordinary hover entry.
          projected.copy(tile.mesh.position).project(camera);
          e.uniforms.uProximityPos.value.set(projected.x*.5,projected.y*.5);
          e.uniforms.uProximityMouse.value.set(Math.max(-1,Math.min(1,projected.x)),Math.max(-1,Math.min(1,projected.y)));
        }
        e.near=proximity>0;e.uniforms.uProximityPixelation.value=proximity;
        if(e.active){
          const age=now-e.started,lag=e.initialLag*Math.pow(.96,age/1000*60);
          if(reduced.matches||age>=2500||lag<.0005){e.active=false;e.uniforms.uHoverPixelation.value=0;}
          else e.uniforms.uHoverPixelation.value=lag;
        }
        if(!e.active&&!e.near)continue;
        e.uniforms.uMosaicAspect.value=tile.aspect;
        projected.copy(tile.mesh.position).applyMatrix4(camera.matrixWorldInverse);
        const depth=Math.max(1,-projected.z),pixels=innerHeight/(2*Math.tan(THREE.MathUtils.degToRad(camera.fov)/2)*depth);
        e.uniforms.uMosaicSize.value.set(Math.max(1,tile.width*pixels),Math.max(1,tile.width/tile.aspect*pixels));
      }
    },
    snapshot:()=>[...entries].filter(([,e])=>e.active||e.near).map(([tile,e])=>({id:tile.id,lag:e.uniforms.uHoverPixelation.value,hoverPixelation:e.uniforms.uHoverPixelation.value,proximityPixelation:e.uniforms.uProximityPixelation.value,started:e.started}))
  };
}
