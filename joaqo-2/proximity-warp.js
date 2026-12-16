// Isolated, camera-relative photographic deformation. No scene/camera transforms
// are changed. The reference's radial final pass is approximated per near plane,
// avoiding both another render pass and distortion of the approved distant scene.
export function createProximityWarp({THREE, camera, geometry}) {
  const curvedGeometry = new THREE.PlaneGeometry(1,1,48,32);
  const entries = new Map();
  let enabled = new URLSearchParams(location.search).get('warp') !== '0';
  const cameraLocal = new THREE.Vector3(), nearest = new THREE.Vector3();
  const mvp = new THREE.Matrix4(), inverse = new THREE.Matrix4();
  const vertex = new THREE.Vector4();
  const baseRaycast = THREE.Mesh.prototype.raycast;
  const clamp = (v,a,b) => Math.max(a,Math.min(b,v));
  const declarations = `
    uniform float uProximityWarp;
    uniform vec2 uRadialWarp;
  `;
  const deformation = `
    // Radial magnification in projected image space. Subdivision makes the
    // physical silhouette curve too; UVs travel with the deformed surface.
    if (uProximityWarp > 0.0 && gl_Position.w > 0.0) {
      vec2 lensPoint = 0.5 * gl_Position.xy / gl_Position.w;
      float radius = min(length(lensPoint), 1.25);
      float radialGain = uRadialWarp.x * radius * radius
                       + uRadialWarp.y * radius * radius * radius;
      gl_Position.xy *= 1.0 + uProximityWarp * radialGain;
    }
  `;

  function attach(mesh) {
    const uniforms = {uProximityWarp:{value:0},uRadialWarp:{value:new THREE.Vector2(.1,.2)}};
    const entry = {mesh,uniforms,strength:0,active:false,velocity:0,originalCulling:mesh.frustumCulled,pickGeometry:null};
    entries.set(mesh,entry);
    mesh.material.onBeforeCompile = shader => {
      Object.assign(shader.uniforms,uniforms);
      shader.vertexShader = declarations + shader.vertexShader.replace(
        '#include <project_vertex>', '#include <project_vertex>\n'+deformation);
    };
    mesh.material.customProgramCacheKey = () => 'void-proximity-radial-v1';

    // Raycasting uses the same subdivided, deformed surface as the vertex shader.
    // This runs only during the existing picking schedule, not every render.
    mesh.raycast = function(raycaster, intersects) {
      if(!enabled || !entry.strength) return baseRaycast.call(mesh,raycaster,intersects);
      if(!entry.pickGeometry) entry.pickGeometry=curvedGeometry.clone();
      mesh.updateWorldMatrix(true,false);
      camera.updateMatrixWorld();
      mvp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(mesh.matrixWorld);
      inverse.copy(mvp).invert();
      const source=curvedGeometry.attributes.position, target=entry.pickGeometry.attributes.position;
      const k=uniforms.uRadialWarp.value;
      for(let i=0;i<source.count;i++) {
        vertex.set(source.getX(i),source.getY(i),source.getZ(i),1).applyMatrix4(mvp);
        if(vertex.w>0) {
          const radius=Math.min(Math.hypot(.5*vertex.x/vertex.w,.5*vertex.y/vertex.w),1.25);
          const gain=1+entry.strength*(k.x*radius*radius+k.y*radius*radius*radius);
          vertex.x*=gain;vertex.y*=gain;
        }
        vertex.applyMatrix4(inverse);
        target.setXYZ(i,vertex.x/vertex.w,vertex.y/vertex.w,vertex.z/vertex.w);
      }
      entry.pickGeometry.computeBoundingSphere();
      entry.pickGeometry.computeBoundingBox();
      const originalGeometry=mesh.geometry;
      try {
        mesh.geometry=entry.pickGeometry;
        baseRaycast.call(mesh,raycaster,intersects);
      } finally { mesh.geometry=originalGeometry; }
    };
  }

  function apply(entry) {
    const {mesh,uniforms}=entry;
    const active=enabled && entry.active && mesh.visible;
    let strength=0;
    if(active) {
      mesh.updateWorldMatrix(true,false);
      cameraLocal.copy(camera.position);
      mesh.worldToLocal(cameraLocal);
      nearest.set(clamp(cameraLocal.x,-.5,.5),clamp(cameraLocal.y,-.5,.5),0);
      mesh.localToWorld(nearest);
      const distance=nearest.distanceTo(camera.position);
      strength=1-THREE.MathUtils.smoothstep(distance,350,1200);
    }
    entry.strength=strength;
    const speed=Math.min(Math.abs(entry.velocity)*.0073333333,.55);
    uniforms.uProximityWarp.value=strength;
    uniforms.uRadialWarp.value.set(.1+.9*speed,.2+.8*speed);
    mesh.geometry=strength>0?curvedGeometry:geometry;
    mesh.frustumCulled=strength>0?false:entry.originalCulling;
  }
  return {
    attach,
    getSurfaceUniforms:mesh=>entries.get(mesh)?.uniforms,
    update(mesh,{active,velocity}) {
      const entry=entries.get(mesh);
      entry.active=active;entry.velocity=velocity;apply(entry);
    },
    setEnabled(value) {enabled=Boolean(value);entries.forEach(apply);},
    getState() {return {enabled,planes:[...entries.values()].filter(e=>e.strength>0).map(e=>({id:e.mesh.userData.tile.id,strength:e.strength,radial:e.uniforms.uRadialWarp.value.toArray()}))};}
  };
}
