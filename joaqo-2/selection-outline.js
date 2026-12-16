// Separate, non-pickable contour surface. Shares the plane's exact geometry,
// transforms, rounded mask uniforms and lens uniforms, never its video material.
export function createSelectionOutline({THREE,scene,tiles,warping,roundedCorners}){
  const entries=new Map();
  const vertexShader=`
    varying vec2 contourUV;
    uniform float uProximityWarp;
    uniform vec2 uRadialWarp;
    void main(){
      contourUV=uv;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
      if(uProximityWarp>0.0&&gl_Position.w>0.0){
        float radius=min(length(.5*gl_Position.xy/gl_Position.w),1.25);
        float gain=uRadialWarp.x*radius*radius+uRadialWarp.y*radius*radius*radius;
        gl_Position.xy*=1.0+uProximityWarp*gain;
      }
    }
  `;
  const fragmentShader=`
    varying vec2 contourUV;
    uniform vec2 uRoundedSize;
    uniform float uRoundedRadius,uSelectionOpacity;
    uniform vec3 uSelectionColor;
    void main(){
      float radius=min(uRoundedRadius,min(uRoundedSize.x,uRoundedSize.y)*.45);
      vec2 q=abs((contourUV-.5)*uRoundedSize)-(.5*uRoundedSize-vec2(radius));
      float distanceToEdge=length(max(q,0.0))+min(max(q.x,q.y),0.0)-radius;
      float pixel=max(fwidth(distanceToEdge),.00001);
      // A narrow core and restrained ~3px halo; the image interior is discarded.
      float edge=abs(distanceToEdge+pixel*1.1)/pixel;
      float core=1.0-smoothstep(.35,1.15,edge);
      float glow=exp(-edge*1.7)*.28;
      float alpha=(core*.92+glow)*uSelectionOpacity;
      if(alpha<.002)discard;
      gl_FragColor=vec4(uSelectionColor*(1.0+core*.35),alpha);
      #include <encodings_fragment>
    }
  `;
  function attach(tile){
    const material=new THREE.ShaderMaterial({
      uniforms:{...roundedCorners.getSurfaceUniforms(tile),...warping.getSurfaceUniforms(tile.mesh),
        uSelectionColor:{value:new THREE.Color('#7627C4').convertSRGBToLinear()},uSelectionOpacity:{value:0}},
      vertexShader,fragmentShader,transparent:true,depthWrite:false,depthTest:true,
      blending:THREE.AdditiveBlending,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
      extensions:{derivatives:true},toneMapped:false
    });
    const mesh=new THREE.Mesh(tile.mesh.geometry,material);mesh.name='index-selection-'+tile.id;
    mesh.matrixAutoUpdate=false;mesh.frustumCulled=false;mesh.renderOrder=5;
    mesh.raycast=()=>{};scene.add(mesh);
    const entry={tile,mesh,material,opacity:0};entries.set(tile.id,entry);return entry;
  }
  return {
    update({selection,dt}){
      if(selection&&!entries.has(selection.plane)){
        const tile=tiles.find(tile=>tile.id===selection.plane);if(tile)attach(tile);
      }
      for(const [id,entry] of entries){
        const target=id===selection?.plane?selection.reveal:0;
        entry.opacity+=(target-entry.opacity)*(1-Math.exp(-12*Math.max(0,dt)));
        if(target===1&&entry.opacity>.995)entry.opacity=1;
        const {tile,mesh,material}=entry;
        // Reference, not clone: subdivision and any future plane transform match.
        mesh.geometry=tile.mesh.geometry;tile.mesh.updateWorldMatrix(true,false);mesh.matrix.copy(tile.mesh.matrixWorld);
        material.uniforms.uSelectionOpacity.value=entry.opacity*tile.material.opacity;
        mesh.visible=tile.mesh.visible&&material.uniforms.uSelectionOpacity.value>.002;
        if(target===0&&entry.opacity<.002&&id!==selection?.plane){
          scene.remove(mesh);material.dispose();entries.delete(id);
          // Shared gallery geometry belongs to the gallery; never dispose it.
        }
      }
    },
    snapshot:()=>[...entries.values()].map(({tile,opacity,mesh})=>({plane:tile.id,project:tile.project,opacity,visible:mesh.visible,color:'#7627C4'}))
  };
}
