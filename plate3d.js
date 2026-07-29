// Rotating weight-plate object for the hero. Loads three.js lazily; callers
// must tolerate a rejected promise (the UI keeps its flat fallback).
let THREE = null;

const hex = c => {
  c = String(c || '').trim();
  if (/^#([0-9a-f]{3})$/i.test(c)) c = '#' + c[1] + c[1] + c[2] + c[2] + c[3] + c[3];
  const m = /^#([0-9a-f]{6})$/i.exec(c);
  return m ? parseInt(m[1], 16) : 0xe8794d;
};

export async function mountPlate(el, opts = {}) {
  if (!THREE) THREE = await import('https://unpkg.com/three@0.160.0/build/three.module.js');
  const T = THREE;
  let accent = hex(opts.accent || '#E8794D');
  let dark = opts.dark !== false;

  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.domElement.style.cssText = 'display:block;width:100%;height:100%';
  el.appendChild(renderer.domElement);

  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(30, 1, 0.1, 60);
  camera.position.set(0, 0, 5.1);

  const group = new T.Group();
  group.rotation.x = -0.42;
  scene.add(group);

  const bodyMat = new T.MeshStandardMaterial({ color: dark ? 0x181715 : 0x2a2724, metalness: 0.72, roughness: 0.42 });
  const rimMat = new T.MeshStandardMaterial({ color: accent, metalness: 0.28, roughness: 0.44, emissive: accent, emissiveIntensity: 0.14 });
  const hubMat = new T.MeshStandardMaterial({ color: 0x9c988e, metalness: 0.95, roughness: 0.18 });
  const boreMat = new T.MeshStandardMaterial({ color: 0x0b0b0a, metalness: 0.3, roughness: 0.9 });

  const rim = new T.Mesh(new T.TorusGeometry(1.0, 0.155, 22, 96), rimMat);
  rim.name = 'rim';
  const face = new T.Mesh(new T.CylinderGeometry(1.0, 1.0, 0.21, 80), bodyMat);
  face.rotation.x = Math.PI / 2;
  const recess = new T.Mesh(new T.CylinderGeometry(0.63, 0.63, 0.24, 64), bodyMat);
  recess.rotation.x = Math.PI / 2;
  const hub = new T.Mesh(new T.CylinderGeometry(0.31, 0.31, 0.32, 52), hubMat);
  hub.rotation.x = Math.PI / 2;
  const bore = new T.Mesh(new T.CylinderGeometry(0.165, 0.165, 0.44, 40), boreMat);
  bore.rotation.x = Math.PI / 2;
  group.add(rim, face, recess, hub, bore);

  // raised grip bosses around the face
  const bossGeo = new T.TorusGeometry(0.115, 0.036, 12, 28);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    [1, -1].forEach(side => {
      const b = new T.Mesh(bossGeo, hubMat);
      b.position.set(Math.cos(a) * 0.81, Math.sin(a) * 0.81, side * 0.11);
      group.add(b);
    });
  }

  scene.add(new T.AmbientLight(0xffffff, dark ? 0.55 : 1.1));
  const key = new T.DirectionalLight(0xffe8d8, dark ? 2.6 : 2.2);
  key.position.set(2.4, 3.2, 4);
  const warm = new T.PointLight(accent, dark ? 26 : 14, 16, 2);
  warm.position.set(-2.6, -1.4, 2.2);
  const cool = new T.DirectionalLight(0x9fc0ff, dark ? 1.5 : 0.7);
  cool.position.set(-3, 2.2, -2.6);
  scene.add(key, warm, cool);

  let px = 0, py = 0, tx = 0, ty = 0, spin = 0, running = true, raf = 0, speed = 1;

  const resize = () => {
    const w = el.clientWidth || 140, h = el.clientHeight || 140;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  resize();
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
  if (ro) ro.observe(el);

  const tick = () => {
    if (!running) return;
    raf = requestAnimationFrame(tick);
    tx += (px - tx) * 0.07;
    ty += (py - ty) * 0.07;
    spin += 0.0052 * speed;
    group.rotation.y = spin + tx * 0.5;
    group.rotation.x = -0.42 + ty * 0.34;
    group.rotation.z = -tx * 0.12;
    renderer.render(scene, camera);
  };
  tick();

  return {
    setPointer(nx, ny) { px = nx; py = ny; },
    setSpeed(s) { speed = s; },
    setAccent(c) {
      accent = hex(c);
      rimMat.color.setHex(accent); rimMat.emissive.setHex(accent); warm.color.setHex(accent);
    },
    setDark(d) {
      dark = !!d;
      bodyMat.color.setHex(dark ? 0x181715 : 0x2a2724);
      key.intensity = dark ? 2.6 : 2.2;
      warm.intensity = dark ? 26 : 14;
      cool.intensity = dark ? 1.5 : 0.7;
      scene.children.find(o => o.isAmbientLight).intensity = dark ? 0.55 : 1.1;
    },
    pause() { running = false; cancelAnimationFrame(raf); },
    resume() { if (!running) { running = true; tick(); } },
    dispose() {
      running = false; cancelAnimationFrame(raf);
      if (ro) ro.disconnect();
      renderer.dispose();
      if (renderer.domElement.parentNode) renderer.domElement.parentNode.removeChild(renderer.domElement);
    }
  };
}
