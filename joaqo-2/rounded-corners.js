// Gallery-only surface mask. Original UVs follow the curved plane geometry;
// sampled mosaic UVs never affect the outline. Dimensions are in world units.
export function createRoundedCorners({THREE}){
  const entries=new Map();
  const maskGLSL=`
    uniform vec2 uRoundedSize;
    uniform float uRoundedRadius;
    float roundedPlaneAlpha(vec2 uv){
      float radius=min(uRoundedRadius,min(uRoundedSize.x,uRoundedSize.y)*.45);
      vec2 q=abs((uv-.5)*uRoundedSize)-(.5*uRoundedSize-vec2(radius));
      float distanceToEdge=length(max(q,0.0))+min(max(q.x,q.y),0.0)-radius;
      float aa=max(fwidth(distanceToEdge)*.5,.00001);
      return 1.0-smoothstep(-aa,aa,distanceToEdge);
    }
  `;
  return {
    getSurfaceUniforms:tile=>entries.get(tile),
    attach(tile){
      const material=tile.material;
      const uniforms={uRoundedSize:{value:new THREE.Vector2(1,1)},uRoundedRadius:{value:0}};
      entries.set(tile,uniforms);
      material.extensions={...material.extensions,derivatives:true};
      const previousCompile=material.onBeforeCompile.bind(material),previousKey=material.customProgramCacheKey();
      material.onBeforeCompile=shader=>{
        previousCompile(shader);Object.assign(shader.uniforms,uniforms);
        shader.fragmentShader=maskGLSL+shader.fragmentShader.replace('#include <alphatest_fragment>',`
          #ifdef USE_MAP
            diffuseColor.a*=roundedPlaneAlpha(vUv);
            if(diffuseColor.a<=0.0)discard;
          #endif
          #include <alphatest_fragment>
        `);
      };
      material.customProgramCacheKey=()=>previousKey+'-rounded-gallery-v1';
    },
    update(tile,viewportHeight){
      const uniforms=entries.get(tile);
      if(!uniforms)return;
      uniforms.uRoundedSize.value.set(tile.width,tile.width/tile.aspect);
      // 14 CSS px at the gallery's existing 500-unit reference depth and 50°
      // resting FOV. Thereafter it scales naturally with the surface perspective.
      uniforms.uRoundedRadius.value=14*2*Math.tan(THREE.MathUtils.degToRad(50)/2)*500/Math.max(viewportHeight,1);
    }
  };
}
