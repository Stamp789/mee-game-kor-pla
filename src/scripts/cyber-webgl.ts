import * as THREE from 'three';

/**
 * Real-time Three.js Cyber-Arcade Spatial Engine
 * - Infinite moving synthwave/cyber laser grid floor & ceiling
 * - Floating holographic twin gyro-rings reacting to active game color
 * - 3D warp starfield particles that surge into HYPERDRIVE on Random Select / game switch
 * - Smooth cockpit parallax following pointer, auto-pauses when tab hidden
 */
export function initCyberWebGL() {
  const canvas = document.querySelector<HTMLCanvasElement>('[data-cyber-webgl]');
  if (!canvas) return;

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  } catch {
    canvas.hidden = true;
    return;
  }

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x04040c, 0.036);

  const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 140);
  camera.position.set(0, 2.8, 12.5);

  const setSize = () => {
    const parent = canvas.parentElement;
    const w = parent?.clientWidth || window.innerWidth;
    const h = parent?.clientHeight || window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
  };
  setSize();

  // Dynamic accent color (updated whenever user selects a game)
  const targetColor = new THREE.Color(0x00f0ff);
  const currentColor = new THREE.Color(0x00f0ff);
  const magentaColor = new THREE.Color(0xff1278);

  // 1. Infinite Perspective Laser Floor Grid (2 tiled grids leaping forward seamlessly)
  const gridSize = 90;
  const gridDiv = 36;
  const floorGridA = new THREE.GridHelper(gridSize, gridDiv, 0xff1278, 0x00f0ff);
  floorGridA.position.set(0, -4.6, -18);
  const matA = floorGridA.material as THREE.Material | THREE.Material[];
  (Array.isArray(matA) ? matA : [matA]).forEach(m => { m.transparent = true; m.opacity = 0.34; });
  scene.add(floorGridA);

  const floorGridB = new THREE.GridHelper(gridSize, gridDiv, 0xff1278, 0x00f0ff);
  floorGridB.position.set(0, -4.6, -18 - gridSize);
  const matB = floorGridB.material as THREE.Material | THREE.Material[];
  (Array.isArray(matB) ? matB : [matB]).forEach(m => { m.transparent = true; m.opacity = 0.34; });
  scene.add(floorGridB);

  // Subtle inverted ceiling tech grid
  const ceilGrid = new THREE.GridHelper(gridSize, 24, 0x00f0ff, 0x1e2952);
  ceilGrid.position.set(0, 11.5, -24);
  const matC = ceilGrid.material as THREE.Material | THREE.Material[];
  (Array.isArray(matC) ? matC : [matC]).forEach(m => { m.transparent = true; m.opacity = 0.16; });
  scene.add(ceilGrid);

  // 2. Holographic Gyro-Reactor Core (twin interlocking wireframe rings + icosahedron core)
  const reactor = new THREE.Group();
  reactor.position.set(-2.2, 1.4, -14);

  const outerRingMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff, wireframe: true, transparent: true, opacity: 0.24 });
  const outerRing = new THREE.Mesh(new THREE.TorusGeometry(6.8, 0.08, 8, 48), outerRingMat);
  reactor.add(outerRing);

  const midRingMat = new THREE.MeshBasicMaterial({ color: 0xff1278, wireframe: true, transparent: true, opacity: 0.28 });
  const midRing = new THREE.Mesh(new THREE.TorusGeometry(4.9, 0.06, 8, 36), midRingMat);
  reactor.add(midRing);

  const coreMat = new THREE.MeshBasicMaterial({ color: 0xfcee0a, wireframe: true, transparent: true, opacity: 0.18 });
  const coreMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(2.3, 1), coreMat);
  reactor.add(coreMesh);

  scene.add(reactor);

  // 3. 3D Warp Data Shards / Neon Particles
  const particleCount = 340;
  const positions = new Float32Array(particleCount * 3);
  const colors = new Float32Array(particleCount * 3);
  const palette = [new THREE.Color(0x00f0ff), new THREE.Color(0xff1278), new THREE.Color(0xfcee0a), new THREE.Color(0x9d4edd)];
  for (let i = 0; i < particleCount; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 64;
    positions[i * 3 + 1] = (Math.random() - 0.42) * 28;
    positions[i * 3 + 2] = -Math.random() * 88 + 10;
    const c = palette[i % palette.length];
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const starMat = new THREE.PointsMaterial({
    size: 0.24,
    vertexColors: true,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const stars = new THREE.Points(starGeo, starMat);
  scene.add(stars);

  // Interactive Pointer Parallax & Warp Impulse
  let pointerX = 0;
  let pointerY = 0;
  let warpSpeed = 1;
  let targetWarp = 1;

  if (!reduced && matchMedia('(pointer: fine)').matches) {
    window.addEventListener('pointermove', e => {
      pointerX = (e.clientX / window.innerWidth - 0.5) * 2;
      pointerY = (e.clientY / window.innerHeight - 0.5) * 2;
    }, { passive: true });
  }

  // Listen for custom cockpit events (color shifts + hyperdrive warp impulse)
  document.addEventListener('cyber-warp', ((e: CustomEvent<{ color?: string; boost?: number }>) => {
    if (e.detail?.color) {
      try { targetColor.set(e.detail.color); } catch { /* ignore */ }
    }
    targetWarp = Math.max(targetWarp, e.detail?.boost ?? 7.5);
  }) as EventListener);

  let raf = 0;
  let lastTime = performance.now();

  const renderFrame = (now: number) => {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    // Ease warp back to cruise speed
    warpSpeed += (targetWarp - warpSpeed) * Math.min(1, dt * 6);
    targetWarp += (1 - targetWarp) * Math.min(1, dt * 2.6);

    // Smooth color morph
    currentColor.lerp(targetColor, Math.min(1, dt * 4));
    outerRingMat.color.copy(currentColor);
    midRingMat.color.copy(magentaColor).lerp(currentColor, 0.25);

    if (!reduced) {
      const forward = dt * 8.5 * warpSpeed;

      floorGridA.position.z += forward;
      floorGridB.position.z += forward;
      if (floorGridA.position.z > 28) floorGridA.position.z -= gridSize * 2;
      if (floorGridB.position.z > 28) floorGridB.position.z -= gridSize * 2;

      reactor.rotation.y += dt * (0.28 + warpSpeed * 0.16);
      outerRing.rotation.x += dt * 0.22;
      midRing.rotation.y -= dt * 0.44;
      midRing.rotation.z += dt * 0.18;
      coreMesh.rotation.x -= dt * 0.35;
      coreMesh.rotation.y += dt * 0.52;
      const pulse = 1 + Math.sin(now * 0.0022) * 0.04 + (warpSpeed - 1) * 0.03;
      reactor.scale.setScalar(pulse);

      const posArr = starGeo.attributes.position.array as Float32Array;
      const starVel = dt * 14 * warpSpeed;
      for (let i = 0; i < particleCount; i++) {
        posArr[i * 3 + 2] += starVel;
        if (posArr[i * 3 + 2] > 14) {
          posArr[i * 3 + 2] = -78;
          posArr[i * 3] = (Math.random() - 0.5) * 64;
          posArr[i * 3 + 1] = (Math.random() - 0.42) * 28;
        }
      }
      starGeo.attributes.position.needsUpdate = true;

      camera.position.x += (pointerX * 1.45 - camera.position.x) * Math.min(1, dt * 3.5);
      camera.position.y += (2.8 - pointerY * 0.75 - camera.position.y) * Math.min(1, dt * 3.5);
      camera.fov += (62 + Math.min(14, (warpSpeed - 1) * 2.2) - camera.fov) * Math.min(1, dt * 5);
      camera.updateProjectionMatrix();
      camera.lookAt(0, 0.8, -14);
    }

    renderer.render(scene, camera);
    if (!reduced) raf = requestAnimationFrame(renderFrame);
  };

  window.addEventListener('resize', setSize);
  document.addEventListener('visibilitychange', () => {
    cancelAnimationFrame(raf);
    if (!document.hidden && !reduced) {
      lastTime = performance.now();
      raf = requestAnimationFrame(renderFrame);
    }
  });

  renderFrame(performance.now());
}

initCyberWebGL();
