/* ===========================================================
   landing3d.js — pixelated 3D retro landing (Three.js)
   exposes window.Landing3D { warp(cb), stop() }
   Fails gracefully if THREE / WebGL is unavailable.
   =========================================================== */
(function(){
  const COL = { bg:0x0c0b12, red:0xff4d52, redDeep:0xcf3239, white:0xf3f0ea, grid:0xff4d52, gridFar:0x3a1d2e };
  const PIX = 5;                 // pixelation factor (bigger = chunkier)
  let renderer, scene, camera, clock, raf=null;
  let grid, gem, gemWire, cubes=[], stars;
  let warping=false, warpT=0, warpCb=null;
  let ok=false;

  function init(){
    const canvas = document.getElementById('bg3d');
    if(!canvas || typeof THREE === 'undefined') return fallback(canvas);
    try{
      renderer = new THREE.WebGLRenderer({ canvas, antialias:false, powerPreference:'low-power' });
    }catch(e){ return fallback(canvas); }

    scene = new THREE.Scene();
    scene.background = new THREE.Color(COL.bg);
    scene.fog = new THREE.Fog(COL.bg, 9, 30);

    camera = new THREE.PerspectiveCamera(62, 1, 0.1, 100);
    camera.position.set(0, 2.4, 9.5);
    camera.lookAt(0, 1.4, 0);

    // ---- lights (flat retro shading) ----
    scene.add(new THREE.AmbientLight(0x6b6680, 0.9));
    const key = new THREE.DirectionalLight(0xffffff, 1.15); key.position.set(4, 7, 6); scene.add(key);
    const rim = new THREE.DirectionalLight(COL.red, 0.7); rim.position.set(-6, 2, -4); scene.add(rim);

    // ---- neon grid floor ----
    grid = new THREE.GridHelper(60, 60, COL.grid, COL.gridFar);
    grid.position.y = -0.6;
    grid.material.transparent = true; grid.material.opacity = 0.55;
    scene.add(grid);

    // ---- central gem (octahedron) ----
    const gGeo = new THREE.OctahedronGeometry(1.35, 0);
    gem = new THREE.Mesh(gGeo, new THREE.MeshStandardMaterial({
      color:COL.red, flatShading:true, roughness:.55, metalness:.15, emissive:COL.redDeep, emissiveIntensity:.35 }));
    gem.position.y = 1.5; scene.add(gem);
    gemWire = new THREE.LineSegments(new THREE.EdgesGeometry(gGeo),
      new THREE.LineBasicMaterial({ color:COL.white })); gem.add(gemWire);

    // ---- floating voxel cubes ----
    const palette = [COL.white, COL.red, 0x2a2838, COL.redDeep];
    for(let i=0;i<14;i++){
      const s = 0.35 + Math.random()*0.6;
      const m = new THREE.Mesh(new THREE.BoxGeometry(s,s,s),
        new THREE.MeshStandardMaterial({ color:palette[i%palette.length], flatShading:true, roughness:.8 }));
      m.position.set((Math.random()-0.5)*16, 0.4+Math.random()*4.6, -2-Math.random()*12);
      m.userData = { sp:0.3+Math.random()*0.8, ph:Math.random()*6.28, rx:(Math.random()-.5)*0.02, ry:(Math.random()-.5)*0.02, base:m.position.y };
      cubes.push(m); scene.add(m);
    }

    // ---- pixel stars ----
    const sGeo = new THREE.BufferGeometry();
    const N=120, pos=new Float32Array(N*3);
    for(let i=0;i<N;i++){ pos[i*3]=(Math.random()-.5)*50; pos[i*3+1]=Math.random()*22; pos[i*3+2]=-5-Math.random()*30; }
    sGeo.setAttribute('position', new THREE.BufferAttribute(pos,3));
    stars = new THREE.Points(sGeo, new THREE.PointsMaterial({ color:COL.white, size:0.12, sizeAttenuation:true }));
    scene.add(stars);

    ok = true;
    window.addEventListener('resize', resize);
    resize();
    clock = new THREE.Clock();
    loop();
  }

  function resize(){
    if(!ok) return;
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setPixelRatio(1);
    renderer.setSize(Math.max(1,Math.floor(w/PIX)), Math.max(1,Math.floor(h/PIX)), false);
    const cv = renderer.domElement;
    cv.style.width = w+'px'; cv.style.height = h+'px';
    camera.aspect = w/h; camera.updateProjectionMatrix();
  }

  function loop(){
    raf = requestAnimationFrame(loop);
    const t = clock.getElapsedTime();

    grid.position.z = (t * 1.6) % 2;                  // infinite scroll
    gem.rotation.y = t * 0.6; gem.rotation.x = Math.sin(t*0.4)*0.25;
    gem.position.y = 1.5 + Math.sin(t*1.2)*0.18;
    cubes.forEach(c=>{
      c.rotation.x += c.userData.rx; c.rotation.y += c.userData.ry;
      c.position.y = c.userData.base + Math.sin(t*c.userData.sp + c.userData.ph)*0.4;
      c.position.z += 0.012;                            // drift toward camera
      if(c.position.z > 7){ c.position.z = -14; c.position.x = (Math.random()-0.5)*16; }
    });
    stars.rotation.y = t*0.02;

    if(warping){
      warpT += 0.018;
      const e = warpT*warpT*(3-2*warpT);               // smoothstep
      camera.position.z = 9.5 - e*13;                   // fly through the gem
      camera.fov = 62 + e*40; camera.updateProjectionMatrix();
      gem.rotation.y += 0.12;
      if(warpT >= 1){ warping=false; if(warpCb){ warpCb(); warpCb=null; } }
    }
    renderer.render(scene, camera);
  }

  function fallback(canvas){
    // CSS-only retro backdrop so the landing still looks intentional
    if(canvas){ canvas.style.display='none'; }
    const land = document.getElementById('landing');
    if(land) land.style.background =
      'radial-gradient(120% 90% at 50% 40%, #221327 0%, #0c0b12 70%),'+
      'repeating-linear-gradient(0deg, transparent 0 38px, rgba(255,77,82,.05) 38px 40px)';
  }

  window.Landing3D = {
    warp(cb){ if(!ok){ cb&&cb(); return; } warping=true; warpT=0; warpCb=cb; },
    stop(){ if(raf) cancelAnimationFrame(raf); raf=null; }
  };

  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
