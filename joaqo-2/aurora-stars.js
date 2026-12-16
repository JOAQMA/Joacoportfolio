// One static world-space point buffer behind the aurora. No particles, camera
// attachment, position updates, twinkle clock, or repeated star texture.
export function createAuroraStars({THREE,scene,worldSize,distance}){
  const count=640,positions=new Float32Array(count*3),sizes=new Float32Array(count),brightness=new Float32Array(count);
  let seed=0x4a4f4151;
  const random=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return(seed>>>0)/4294967296;};
  for(let i=0;i<count;i++){
    positions[i*3]=(random()-.5)*worldSize.x*1.4;
    positions[i*3+1]=(random()-.5)*worldSize.y*2;
    positions[i*3+2]=-distance*(1.09+random()*.13);
    const rare=random();
    sizes[i]=rare>.985?1.45:.65+random()*.55;
    brightness[i]=rare>.985?.68:.16+random()*.28;
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
  geometry.setAttribute('starSize',new THREE.BufferAttribute(sizes,1));
  geometry.setAttribute('starBrightness',new THREE.BufferAttribute(brightness,1));
  const material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,depthTest:false,uniforms:{
    uPixelRatio:{value:Math.min(typeof devicePixelRatio==='number'?devicePixelRatio:1,1.5)}
  },vertexShader:`
    attribute float starSize,starBrightness;
    uniform float uPixelRatio;
    varying float vBrightness;
    void main(){
      vBrightness=starBrightness;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
      gl_Position.z=gl_Position.w*.999999;
      gl_PointSize=starSize*uPixelRatio;
    }
  `,fragmentShader:`
    varying float vBrightness;
    void main(){
      float coverage=1.0-smoothstep(.12,.5,length(gl_PointCoord-.5));
      gl_FragColor=vec4(vec3(.72,.79,.95),coverage*vBrightness);
      #include <encodings_fragment>
    }
  `});
  const points=new THREE.Points(geometry,material);
  points.renderOrder=-1001;points.frustumCulled=false;scene.add(points);
  return {setVisible(value){points.visible=value;},snapshot:()=>({count,visible:points.visible,worldSpace:true})};
}
