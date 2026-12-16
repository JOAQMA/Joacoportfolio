import {distantBackground as settings,theme} from './theme.js';
import {createAuroraStars} from './aurora-stars.js';

// Independent world-space environment. No camera pose, FOV, aspect, or screen
// coordinates drive its transform or texture. The gallery remains untouched.
export function createAtmosphericLight({THREE,scene}){
  const vertexShader=`
    varying vec2 vUv;varying vec3 vWorld;
    uniform float uWarp;
    uniform vec2 uRadialWarp;
    float lensGain(float radius){
      float r=min(radius,1.25);
      return uRadialWarp.x*r*r+uRadialWarp.y*r*r*r;
    }
    float inverseLensRadius(float radius,float strength){
      // Solve x*(1+strength*gain(x))=radius. The forward map is strictly
      // increasing. Safeguarded Newton iteration keeps the inverse positive
      // and monotonic, unlike negating a potentially >1 magnification factor.
      float low=0.0,high=radius,x=radius;
      for(int i=0;i<8;i++){
        float r=min(x,1.25);
        float gain=lensGain(x);
        float residual=x*(1.0+strength*gain)-radius;
        if(residual>0.0)high=x;else low=x;
        float slope=1.0+strength*gain;
        if(x<1.25)slope+=strength*(2.0*uRadialWarp.x*r*r+3.0*uRadialWarp.y*r*r*r);
        float next=x-residual/slope;
        x=clamp(next,low,high);
      }
      return x;
    }
    void main(){
      vUv=uv;vWorld=(modelMatrix*vec4(position,1.0)).xyz;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
      // Relieve fast-travel lens zoom on this distant field only. Its world
      // transform, depth progression and mouse parallax remain independent.
      float lensRelief=mix(1.0,2.14450692/projectionMatrix[1][1],abs(uWarp));
      gl_Position.xy*=lensRelief;
      // Same projected-space polynomial as proximity-warp.js. Subdivision
      // curves the silhouette and carries all procedural texture with it.
      if(abs(uWarp)>0.0&&gl_Position.w>0.0){
        vec2 lensPoint=.5*gl_Position.xy/gl_Position.w;
        float radius=length(lensPoint),strength=1.75*abs(uWarp);
        float gain=1.0+strength*lensGain(radius);
        if(uWarp<0.0)gain=radius>.00001?inverseLensRadius(radius,strength)/radius:1.0;
        gl_Position.xy*=gain;
      }
      // Sky-style far depth prevents the unmodified 10000-unit far clip from
      // slicing a wide backdrop during camera yaw/pitch. XY/W perspective is
      // untouched: world geometry and texture still respond to the real camera.
      gl_Position.z=gl_Position.w*.99999;
    }
  `;
  const fragmentShader=`
    varying vec2 vUv;varying vec3 vWorld;
    uniform vec3 uShadow,uDark,uMain,uHighlight,uSecondary,uTertiary;
    uniform vec2 uWorldSize,uWorldCenter,uFieldOrientation;
    uniform float uOpacity,uSaturation,uSeed,uAspect,uCoverageScale;
    uniform float uLuminanceCeiling;
    uniform float uHighlightSaturationBoost;
    uniform float uMaskBlackPoint,uMaskWhitePoint,uColorGrain;
    uniform float uShapeWarp,uEdgeDistortion,uShapeFrequency,uPocketStrength;
    uniform float uGrainIntensity,uGrainScale,uCloudIntensity,uCloudScale,uFalloff;
    uniform float uWarp,uTime;
    float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
    float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
    float cloud(vec2 p){return noise(p)*.57+noise(p*2.03+13.7)*.28+noise(p*4.11-7.4)*.15;}
    vec2 curtain(vec2 p,float layer){
      // A wandering, nonperiodic lower arc and uneven vertical light curtains.
      float t=uTime*.018;
      float x=p.x+(noise(vec2(p.y*1.8+layer,t+4.1))-.5)*.13;
      float broad=noise(vec2(x*2.6+layer*7.3,t+uSeed));
      float fold=cloud(vec2(x*8.3+layer*13.1,t*.72+3.7));
      float arc=-.29+.48*x+(broad-.5)*.55+(fold-.5)*.19+layer*.24;
      float h=p.y-arc;
      float width=.035+.045*noise(vec2(x*4.7+layer,t+9.2));
      float rim=exp(-pow(h/width,2.0));
      float height=.20+.30*noise(vec2(x*3.2-layer,t*.63+12.3));
      float veil=smoothstep(-.025,.045,h)*exp(-max(h,0.0)/height);
      float rayX=x+(fold-.5)*.07+h*(broad-.5)*.23;
      rayX+=(cloud(vec2(x*3.7+layer,h*4.2+t))-.5)*.045;
      float rays=noise(vec2(rayX*137.0+layer*17.3,p.y*2.1+t*.8));
      rays=rays*.72+noise(vec2(rayX*293.0,p.y*3.4-t*.5))*.28;
      float folds=.50+.50*smoothstep(.16,.82,rays);
      float gaps=mix(.35,1.0,smoothstep(.26,.63,noise(vec2(x*4.1+layer*9.7,t*.8+21.0))));
      float light=(rim*.58+veil*.72)*folds*gaps;
      light*=.82+.18*noise(vec2(x*9.1+layer,t*.9+7.7));
      return vec2(clamp(light,0.0,1.0),rim*gaps);
    }
    void main(){
      vec2 p=(vWorld.xy-uWorldCenter)/uWorldSize*2.0;
      float warpStrength=abs(uWarp);
      // The vertex lens carries the original world-space field and grain.
      // No directional shear, anisotropic grain stretch or blur is layered on.
      vec2 field=mat2(uFieldOrientation.x,uFieldOrientation.y,-uFieldOrientation.y,uFieldOrientation.x)*p;
      // A compact, irregular body supports the folds. Its envelope has a filled
      // interior, not a ring or a mask centered on the viewer/camera.
      vec2 shape=field/uCoverageScale;
      vec2 warp=vec2(cloud(shape*1.65+uSeed),cloud(shape*1.83-uSeed+8.1))-.5;
      vec2 bent=shape+warp*uShapeWarp;
      vec2 detail=vec2(noise(bent*4.1+3.7),noise(bent*3.7-9.2))-.5;
      bent+=detail*uShapeWarp*.35;
      vec2 driftUV=vec2(uTime*.0017,-uTime*.0011);
      vec2 ribbonA=curtain(field+driftUV,0.0);
      vec2 ribbonB=curtain(vec2(field.x*.93+.11,field.y+.03)+driftUV*.7,1.0);
      float ribbons=1.0-(1.0-ribbonA.x)*(1.0-ribbonB.x*.72);
      vec2 bodyUV=bent+driftUV*.55;
      float mass=cloud(bodyUV*2.8+uSeed);
      float openings=cloud(bodyUV*4.3+vec2(16.4,-9.3)-uSeed);
      float body=smoothstep(.35,.65,mass)*(1.0-.94*smoothstep(.42,.66,openings));
      float atmosphere=clamp(body*(.70+.90*ribbons)+ribbons*.10,0.0,1.0);
      float contour=length(bent*vec2(.88,1.10));
      contour+=(cloud(bent*2.6+uSeed)-.5)*.22+.09*bent.x-.08*bent.y;
      float envelope=1.0-smoothstep(.65,1.24,contour);
      float edge=(1.0-smoothstep(.82,.98,abs(p.x)))*(1.0-smoothstep(.74,.96,abs(p.y)));
      edge*=envelope;
      edge*=smoothstep(.005,.045,atmosphere);
      if(edge<.0001)discard;
      vec2 q=field+driftUV+(vec2(noise(field*1.7+uSeed),noise(field*1.3-uSeed))-.5)*.18;
      float vapor=cloud(q*uCloudScale+uSeed);
      float drift=cloud(q*.83-uSeed);
      float bed=clamp(atmosphere*2.3,0.0,1.0);
      float density=atmosphere*(.85+.15*vapor);
      // Retain the existing warp-only density restraint, without adding light.
      density*=1.0-warpStrength*.22;
      vec2 grainUV=vWorld.xy/uWorldSize.x*uGrainScale;
      float grain=(noise(grainUV+uSeed)*.62+noise(grainUV*1.91-19.4)*.38-.5)*2.0;
      float footprint=max(length(dFdx(grainUV)),length(dFdy(grainUV)));
      float filtered=1.0-smoothstep(1.0,2.1,footprint);
      float exposure=max(0.0,1.0+grain*uGrainIntensity*filtered);
      // Deep blue shadows give way to reference-blue midtones and restrained
      // highlights. The existing density and silhouette stay intact.
      float tone=clamp(vapor*.85+drift*.15+noise(q*5.3+uSeed)*.10,0.0,1.0);
      // Follow the warped silhouette and its cloud pockets, with a broad,
      // feathered interior rather than a separate circular light source.
      float interior=smoothstep(.08,.80,atmosphere)*edge;
      float core=pow(clamp(interior/.88,0.0,1.0),.85);
      float colorTone=clamp(tone+interior*.14,0.0,1.0);
      vec3 color=mix(uShadow,uDark,smoothstep(.20,.64,tone));
      float rose=smoothstep(.38,.70,colorTone)*pow(bed,1.5);
      color=mix(color,uMain,rose);
      float highlight=smoothstep(.62,.86,colorTone)*smoothstep(.65,.95,bed);
      color=mix(color,uHighlight,highlight);
      // Dense reference-blue light within the same warped cloud. Keep the vapor
      // variations in its color ramp rather than filling the interior flat.
      vec3 coreColor=mix(uMain,uHighlight,smoothstep(.32,.74,tone));
      color=mix(color,coreColor,core*.85);
      float luminance=dot(color,vec3(.2126,.7152,.0722));
      // Fine blue grain variation retains local luminance.
      vec3 grainTint=mix(uShadow,uHighlight,smoothstep(-.35,.35,grain));
      vec3 textured=mix(color,grainTint,uColorGrain*filtered);
      color=textured*luminance/max(dot(textured,vec3(.2126,.7152,.0722)),.00001);
      float litSaturation=uSaturation*(1.0+uHighlightSaturationBoost*smoothstep(.35,.75,tone)*bed);
      color=max(vec3(0.0),mix(vec3(luminance),color,min(litSaturation,1.0)+interior*.18));
      // Interpolate luminosity toward the subtle version while retaining the
      // richer core ramp and saturation from the stronger treatment.
      color*=1.0+core*.10;
      float finalLuminance=dot(color,vec3(.2126,.7152,.0722));
      float localCeiling=mix(uLuminanceCeiling,.225,core);
      color*=min(1.0,localCeiling/max(finalLuminance,.00001));
      // One interwoven field, carried by the same warped world coordinates.
      // Uneven purple pockets overlap blue into violet shadows. Match
      // existing luminance before mixing; never add light or brighten the core.
      float pigment=cloud(bent*3.0+vec2(9.7,-6.2)+warp*1.2+driftUV*.6);
      float secondaryMix=smoothstep(.43,.65,pigment)*.95;
      float approvedLight=dot(color,vec3(.2126,.7152,.0722));
      vec3 secondaryColor=uSecondary*approvedLight/max(dot(uSecondary,vec3(.2126,.7152,.0722)),.00001);
      secondaryColor/=max(1.0,max(secondaryColor.r,max(secondaryColor.g,secondaryColor.b)));
      color=mix(color,secondaryColor,secondaryMix);
      color*=1.0-.12*4.0*secondaryMix*(1.0-secondaryMix);
      // Sparse, uneven glimmers along existing noise contours, never a third
      // cloud. The sampled cyan-teal stays subordinate to blue and purple.
      float glimmer=1.0-smoothstep(.015,.055,abs(pigment-.56));
      glimmer*=smoothstep(.12,.65,max(ribbonA.y,ribbonB.y))*smoothstep(.42,.62,vapor);
      float glimmerLight=dot(color,vec3(.2126,.7152,.0722));
      vec3 tertiaryColor=uTertiary*glimmerLight/max(dot(uTertiary,vec3(.2126,.7152,.0722)),.00001);
      tertiaryColor/=max(1.0,max(tertiaryColor.r,max(tertiaryColor.g,tertiaryColor.b)));
      color=mix(color,tertiaryColor,glimmer*.45);
      // Concentration follows distributed bodies, not a bright central light.
      float localOpacity=min(.70,uOpacity*(1.0+3.0*core));
      float midtoneDensity=1.0+.08*4.0*tone*(1.0-tone);
      gl_FragColor=vec4(color,clamp(density*midtoneDensity*edge*exposure*localOpacity,0.0,.96));
      #include <encodings_fragment>
      // Keep saturated color in dense pockets; no white core or bloom pass.
      gl_FragColor.rgb*=.82-.10*core;
    }
  `;
  const worldHeight=2*Math.tan(THREE.MathUtils.degToRad(settings.referenceFov)/2)*settings.distance;
  const worldSize=new THREE.Vector2(worldHeight*settings.referenceAspect*settings.horizontalSpread,worldHeight*settings.verticalSpread);
  const color=key=>{
    const value=new THREE.Color(settings.palette[key]).convertSRGBToLinear();
    const luminance=value.r*.2126+value.g*.7152+value.b*.0722;
    value.multiplyScalar(settings.paletteLuminance[key]/Math.max(luminance,.00001));
    return value.multiplyScalar(1/Math.max(1,value.r,value.g,value.b));
  };
  const material=new THREE.ShaderMaterial({vertexShader,fragmentShader,transparent:true,depthTest:false,depthWrite:false,extensions:{derivatives:true},uniforms:{
    uWarp:{value:0},
    uTime:{value:0},
    uRadialWarp:{value:new THREE.Vector2(.1,.2)},
    uShadow:{value:color('shadow')},uDark:{value:color('dark')},uMain:{value:color('main')},uHighlight:{value:color('highlight')},
    uSecondary:{value:new THREE.Color(theme.secondary).convertSRGBToLinear()},
    uTertiary:{value:new THREE.Color(theme.tertiary).convertSRGBToLinear()},
    uWorldSize:{value:worldSize},uWorldCenter:{value:new THREE.Vector2(...settings.worldPosition)},uLuminanceCeiling:{value:settings.luminanceCeiling},
    uFieldOrientation:{value:new THREE.Vector2(1,0)},
    uHighlightSaturationBoost:{value:settings.highlightSaturationBoost},
    uMaskBlackPoint:{value:settings.maskBlackPoint},uMaskWhitePoint:{value:settings.maskWhitePoint},uColorGrain:{value:settings.colorGrain},
    uShapeWarp:{value:settings.shapeWarp},uEdgeDistortion:{value:settings.edgeDistortion},uShapeFrequency:{value:settings.shapeFrequency},uPocketStrength:{value:settings.pocketStrength},
    uOpacity:{value:settings.opacity},uSaturation:{value:settings.saturation},uSeed:{value:settings.seed},uAspect:{value:1},uCoverageScale:{value:settings.coverageScale},
    uGrainIntensity:{value:settings.grainIntensity},uGrainScale:{value:settings.grainScale},
    uCloudIntensity:{value:settings.cloudIntensity},uCloudScale:{value:settings.cloudScale},uFalloff:{value:settings.falloff}
  }});
  const geometry=new THREE.PlaneGeometry(1,1,48,32);
  const mesh=new THREE.Mesh(geometry,material);
  mesh.renderOrder=-1000;mesh.frustumCulled=false;scene.add(mesh);
  mesh.scale.set(worldSize.x,worldSize.y,1);
  mesh.position.set(settings.worldPosition[0],settings.worldPosition[1],-settings.distance);
  const stars=createAuroraStars({THREE,scene,worldSize,distance:settings.distance});
  // Compact, overlapping world-space fields preserve independent depth/parallax.
  // The reference is inspected only; it is never loaded as a GPU texture.
  const nearMaterial=material.clone(),nearMesh=new THREE.Mesh(geometry,nearMaterial);
  nearMesh.renderOrder=-999;nearMesh.frustumCulled=false;nearMesh.rotation.z=-.12;
  scene.add(nearMesh);
  const layers=[
    {mesh,material,depth:1,weight:1,center:settings.worldPosition,size:new THREE.Vector2(worldSize.x*.55,worldSize.y*.75)},
    {mesh:nearMesh,material:nearMaterial,depth:.70,weight:.45,center:[-2800,-300],size:new THREE.Vector2(worldSize.x*.37,worldSize.y*.50)}
  ];
  layers.forEach((layer,index)=>{
    layer.mesh.scale.set(layer.size.x,layer.size.y,1);
    layer.mesh.position.set(...layer.center,-settings.distance*layer.depth);
    layer.material.uniforms.uWorldSize.value.copy(layer.size);
    layer.material.uniforms.uWorldCenter.value.set(...layer.center);
    layer.material.uniforms.uSeed.value=settings.seed+index*6.8;
    const angle=index?-.78:.08;
    layer.material.uniforms.uFieldOrientation.value.set(Math.cos(angle),Math.sin(angle));
    layer.material.uniforms.uGrainScale.value=settings.grainScale*layer.size.x/worldSize.x;
  });
  material.uniforms.uAspect.value=worldSize.x/worldSize.y;
  scene.background=new THREE.Color(settings.backgroundColor);
  let normalizedProgress=0,distance=settings.distance,scaleFactor=1,signedVelocity=0,warp=0,elapsed=0;
  return{
    update(progress,mode,{velocity=0,dt=1/60,reduced=false}={}){
      const step=Math.min(Math.max(dt,0),.05);
      elapsed+=reduced?0:step;material.uniforms.uTime.value=elapsed;
      const enabled=mode==='explore'&&!reduced;
      signedVelocity=THREE.MathUtils.lerp(signedVelocity,enabled?velocity:0,1-Math.exp(-14*step));
      const target=enabled?Math.sign(signedVelocity)*THREE.MathUtils.smoothstep(Math.abs(signedVelocity),900,4200):0;
      warp=THREE.MathUtils.lerp(warp,target,1-Math.exp(-10*step));
      if(Math.abs(warp)<.00001&&target===0)warp=0;
      material.uniforms.uWarp.value=reduced?0:warp;
      // Match the gallery's velocity-tuned coefficients; only the nebula's
      // lens strength is amplified. Velocity here is journey units/second.
      const speed=Math.min(Math.abs(signedVelocity)/60*.0073333333,.55);
      material.uniforms.uRadialWarp.value.set(.1+.9*speed,.2+.8*speed);
      normalizedProgress=THREE.MathUtils.clamp(progress/settings.progressionDistance,0,1);
      // The approved journey moves image-space rather than camera Z. Advance
      // only this bounded amount; never wrap, attach, rotate, or cross the viewer.
      scaleFactor=1+settings.apparentScaleChange*normalizedProgress;
      distance=settings.distance/scaleFactor;
      mesh.position.z=-distance;
      const about=THREE.MathUtils.smoothstep(progress,settings.aboutStart,settings.aboutStart+1800);
      material.uniforms.uOpacity.value=settings.opacity*(1-about*(1-settings.aboutDimmer));
      mesh.visible=settings.enabled&&mode==='explore'&&!document.body.classList.contains('clean-gallery');
      for(const layer of layers){
        layer.mesh.position.z=-distance*layer.depth;
        layer.mesh.visible=mesh.visible;
        layer.material.uniforms.uOpacity.value=material.uniforms.uOpacity.value*layer.weight;
        layer.material.uniforms.uTime.value=elapsed;
        layer.material.uniforms.uWarp.value=material.uniforms.uWarp.value;
        layer.material.uniforms.uRadialWarp.value.copy(material.uniforms.uRadialWarp.value);
      }
      stars.setVisible(mesh.visible);
    },
    snapshot:()=>[{position:mesh.position.toArray(),visible:mesh.visible,intensity:material.uniforms.uOpacity.value,
      distance,scaleFactor,normalizedProgress,saturation:settings.saturation,signedVelocity,warp:material.uniforms.uWarp.value,
      lensStrength:1.75*material.uniforms.uWarp.value,radial:material.uniforms.uRadialWarp.value.toArray(),auroraTime:elapsed,stars:stars.snapshot(),
      layers:layers.map(layer=>({position:layer.mesh.position.toArray(),size:layer.size.toArray(),opacity:layer.material.uniforms.uOpacity.value}))}]
  };
}
