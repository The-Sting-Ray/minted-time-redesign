// The shop: a wheel train inside the watch. Each watch for sale rides in its own toothed carrier around a central wheel.
import * as THREE from 'three';
import { TAU, at, ring, disc, gear, meshAngle, arm, extrude, merge, mesh, lathe, metal, finish, text, font, lerp, clamp } from './lib.js';

const V2 = (x, y) => new THREE.Vector2(x, y), ZP = 35, MOD = 0.1, BLADES = 12, FACES = 11;

export function buildInterior(items, env, maxAniso) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0c141c); scene.fog = new THREE.Fog(0x0c141c, 12.5, 20.5);
  const root = new THREE.Group(); scene.add(root);
  const M = {
    polished: metal(0xd3dde3, 0.1), steel: finish(metal(0xb9c8d1, 0.27), { type: 'circular', freq: 60, aniso: 0.6, grain: 0.05, edge: 0xffffff }),
    blue: finish(metal(0x2cb6d1, 0.26), { type: 'circular', freq: 60, aniso: 0.55, grain: 0.05, edge: 0x91d9e7 }),
    deep: finish(metal(0x1b5a7d, 0.34), { type: 'circular', freq: 60, aniso: 0.6, grain: 0.05, edge: 0xcfe3ec }),
    plate: finish(metal(0x263d4a, 0.42), { type: 'perlage', scale: 1.15, aniso: 0.5, grain: 0.05 }),
    bridge: finish(metal(0x2f7ea3, 0.32), { type: 'geneva', dir: 0.5, scale: 0.42, freq: 60, aniso: 0.3, grain: 0.05, edge: 0xe8f1f5, edgeRough: 0.08 }),
    blade: finish(metal(0x24455a, 0.3), { type: 'linear', dir: 0.4, freq: 40, aniso: 0.6, grain: 0.06, edge: 0x9fc4d3 }),
    frame: finish(metal(0x9fb3bf, 0.28), { type: 'linear', dir: 0, freq: 50, aniso: 0.6, grain: 0.06, edge: 0xffffff }),
    drum: metal(0x0f1d28, 0.42), blued: metal(0x1673d6, 0.14),
    jewel: new THREE.MeshPhysicalMaterial({ color: 0x1b8fe0, roughness: 0.04, clearcoat: 1, emissive: 0x0a3f78, emissiveIntensity: 0.6 }),
    print: new THREE.MeshStandardMaterial({ color: 0xf2fbfd, roughness: 0.5, emissive: 0xaee6f1, emissiveIntensity: 0.35 }),
    glow: new THREE.MeshStandardMaterial({ color: 0x2cb6d1, metalness: 0.6, roughness: 0.25, emissive: 0x2cb6d1, emissiveIntensity: 0.6 }),
  };
  for (const k in M) M[k].envMap = env;
  const add = (g, geo, mat, x = 0, y = 0, z = 0) => { const m = mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };

  const key = new THREE.DirectionalLight(0xffffff, 2.4); key.position.set(-5, 8, 12); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -9, right: 9, top: 7, bottom: -8, near: 1, far: 30 }); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.02; scene.add(key);
  const glowL = new THREE.PointLight(0x2cb6d1, 90, 22); glowL.position.set(3, 1, -2.6); scene.add(glowL);

  /* Main wheel */
  const n = items.length, slots = Math.max(n, 9), ZS = Math.max(79, Math.ceil(3.9 / Math.sin(Math.PI / slots) / MOD - ZP)), R = (ZS + ZP) * MOD / 2;
  const hubY = -R, hub = new THREE.Group(); hub.position.y = hubY; root.add(hub);
  add(hub, gear({ z: ZS, m: MOD, t: 0.24, spokes: 9, rim: 5, hub: 0.7, bore: 0.3, bevel: 0.03, at: -0.42 }), M.steel);
  add(hub, ring(R - ZP * MOD / 2 - 0.62, R - ZP * MOD / 2 - 0.5, -0.2, -0.12, 0.02, 256), M.blue);
  const carrier = new THREE.Group(); hub.add(carrier);
  const armShape = arm(new THREE.LineCurve3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(R, 0, 0)), t => 0.55 - 0.25 * Math.sin(t * Math.PI));
  const spider = []; for (let i = 0; i < slots; i++) spider.push(extrude(armShape, 0.16, 0.04, -0.74, 24).rotateZ(Math.PI / 2 - i / slots * TAU)); add(carrier, merge(spider), M.bridge);

  /* Carriers with iris shutters */
  const toothed = gear({ z: ZP, m: MOD, t: 0.2, hole: 1.5, bevel: 0.025, at: -0.14 }), rim = ring(1.35, 1.6, 0.13, 0.22, 0.03, 192), rimIn = ring(1.33, 1.37, 0.0, 0.24, 0.012, 192), backD = disc(1.5, -0.12, -0.04, 0.02, 96);
  const marks = merge(Array.from({ length: 60 }, (_, i) => new THREE.BoxGeometry(i % 5 ? 0.012 : 0.03, i % 5 ? 0.06 : 0.12, 0.012).translate(0, 1.475, 0.225).rotateZ(i / 60 * TAU)));
  const bs = new THREE.Shape(); bs.absarc(0, 0, 1.65, -0.06, 1.85, false); bs.absarc(0, 0, 1.36, 1.85, -0.06, true);
  const bladeGeo = extrude(bs, 0.014, 0.004, 0, 40, 1).translate(-1.5, 0, 0);
  const photoGeo = new THREE.CircleGeometry(1.38, 128), loader = new THREE.TextureLoader(), cache = new Map();
  const texture = src => { if (!cache.has(src)) { const t = loader.load(src, x => { const a = x.image.width / x.image.height; a > 1 ? (x.repeat.set(1 / a, 1), x.offset.set((1 - 1 / a) / 2, 0)) : (x.repeat.set(1, a), x.offset.set(0, (1 - a) / 2)); }); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; cache.set(src, t); } return cache.get(src); };
  const dummy = new THREE.Object3D();
  const planets = items.map((p, i) => {
    const g = new THREE.Group(); root.add(g);
    const teeth = add(g, toothed, M[i % 2 ? 'steel' : 'blue']); add(g, backD, M.deep); add(g, rim, M.deep); add(g, rimIn, M.polished); add(g, marks, M.print).castShadow = false;
    const mat = new THREE.MeshBasicMaterial({ map: texture(p.image), toneMapped: false, fog: false }), photo = new THREE.Mesh(photoGeo, mat); photo.position.z = 0.01; photo.userData.i = i; g.add(photo);
    const blades = new THREE.InstancedMesh(bladeGeo, M.blade, BLADES); blades.receiveShadow = true; blades.frustumCulled = false; g.add(blades);
    return { g, teeth, photo, mat, blades, open: 0, set: -1, shot: 0, busy: null };
  });
  const setIris = (q, open) => {
    if (Math.abs(open - q.set) < 0.0005) return; q.set = open;
    const psi = 2 * Math.asin(clamp((1.52 - lerp(0.0, 1.38, open) - 0.14) / 3, 0, 0.49));
    for (let i = 0; i < BLADES; i++) { const a = i / BLADES * TAU; dummy.position.set(...at(1.5, a), 0.03 + i * 0.0065); dummy.rotation.set(0, 0, a + psi); dummy.scale.setScalar(1); dummy.updateMatrix(); q.blades.setMatrixAt(i, dummy.matrix); }
    q.blades.instanceMatrix.needsUpdate = true;
  };

  /* Price counter: number drums, like a date display */
  const digits = Math.max(5, ...items.map(p => String(Math.floor(p.price)).length)), step = 0.42, r = 0.64;
  const counter = new THREE.Group(); counter.position.set(0, -2.62, 0.42); root.add(counter);
  const nums = []; for (let k = 0; k < 10; k++) nums.push(text(String(k), 0.36, 0.012, 0.002).translate(0, 0, r - 0.004).rotateX(k / FACES * TAU));
  const numGeo = merge(nums), side = g => g.rotateY(Math.PI / 2), drumGeo = side(disc(r, -0.175, 0.175, 0.012, 88)), edgeGeo = merge([side(gear({ z: 44, m: 0.0296, t: 0.03, spokes: 0, bore: 0, bevel: 0.004, at: 0.178 }))]);
  const width = (digits + 1) * step, x0 = -width / 2 + step / 2, drums = [];
  for (let i = 0; i < digits; i++) { const d = new THREE.Group(); d.position.x = x0 + (i + 1) * step; counter.add(d); add(d, drumGeo, M.drum); add(d, numGeo, M.print).castShadow = false; add(d, edgeGeo, M.blue); drums.push({ d, v: 10, t: 10 }); }
  const w2 = width / 2 + 0.34, fr = new THREE.Shape(); fr.moveTo(-w2 + 0.16, -0.42); fr.lineTo(w2 - 0.16, -0.42); fr.absarc(w2 - 0.16, -0.26, 0.16, -Math.PI / 2, 0); fr.lineTo(w2, 0.26); fr.absarc(w2 - 0.16, 0.26, 0.16, 0, Math.PI / 2); fr.lineTo(-w2 + 0.16, 0.42); fr.absarc(-w2 + 0.16, 0.26, 0.16, Math.PI / 2, Math.PI); fr.lineTo(-w2, -0.26); fr.absarc(-w2 + 0.16, -0.26, 0.16, Math.PI, 1.5 * Math.PI);
  fr.holes.push(new THREE.Path([V2(-width / 2 + step + 0.01, -0.235), V2(-width / 2 + step + 0.01, 0.235), V2(width / 2 + 0.02, 0.235), V2(width / 2 + 0.02, -0.235)]));
  add(counter, extrude(fr, 0.1, 0.03, r + 0.03, 24, 3), M.frame); add(counter, text('$', 0.38, 0.03, 0.005), M.blued, x0 + 0.03, 0, r + 0.125);
  for (const sx of [-1, 1]) { const s = add(counter, disc(0.075, 0, 0.05, 0.012, 32), M.blued, sx * (w2 - 0.15), sx < 0 ? 0.27 : 0, r + 0.12); s.add(mesh(new THREE.BoxGeometry(0.13, 0.018, 0.012).rotateZ(sx).translate(0, 0, 0.047), M.drum)); }
  // drive wheel for the counter
  const drive = add(counter, side(gear({ z: 30, m: 0.05, t: 0.08, spokes: 5, hub: 0.12, bevel: 0.01 })), M.steel, w2 + 0.02, 0, 0);

  /* Surroundings */
  add(root, new THREE.PlaneGeometry(60, 40), M.plate, 0, 0, -5.2);
  const bg = [[-6.4, 2.2, -2.6, 64, 0.1, 'steel', 6], [-2.2, 5.0, -3.2, 46, 0.1, 'deep', 5], [6.6, 3.4, -3, 78, 0.1, 'deep', 7], [9.8, -2.2, -2.2, 52, 0.1, 'blue', 6], [-9.6, -2.6, -2.4, 60, 0.1, 'deep', 6], [2.6, 4.9, -4.2, 58, 0.1, 'steel', 6]].map(([x, y, z, t, m, c, s], i) => {
    const w = add(root, gear({ z: t, m, t: 0.3, spokes: s, rim: 4, hub: 0.4, bore: 0.14, bevel: 0.03, at: 0 }), M[c], x, y, z); add(w, lathe([[0.04, 0.3], [0.14, 0.3], [0.15, 0.36], [0.1, 0.4], [0.04, 0.35]], 48), M.jewel); add(w, ring(0.15, 0.26, 0.28, 0.4, 0.02, 64), M.polished); return { w, k: (i % 2 ? -1 : 1) * 79 / t };
  });
  // A balance wheel breathing in the distance
  const bal = new THREE.Group(); bal.position.set(5.4, 0.2, -2.4); root.add(bal);
  { const g = [ring(1.72, 1.92, 0, 0.24, 0.03, 192), ring(0.1, 0.24, 0, 0.3, 0.02, 48)]; for (let i = 0; i < 3; i++) g.push(new THREE.BoxGeometry(3.5, 0.13, 0.12).rotateZ(i / 3 * Math.PI).translate(0, 0, 0.12)); for (let i = 0; i < 18; i++) g.push(side(disc(0.07, 1.9, 2.04, 0.015, 20)).translate(0, 0, 0.12).rotateZ((i + 0.5) / 18 * TAU)); add(bal, merge(g), M.polished); }
  const sp = []; for (let i = 0; i <= 500; i++) { const t = i / 500; sp.push(new THREE.Vector3(...at(0.2 + 1.2 * t, t * TAU * 9), 0)); } const spring = add(root, merge([new THREE.TubeGeometry(new THREE.CatmullRomCurve3(sp), 900, 0.014, 6).scale(1, 1, 4)]), M.blued, 5.4, 0.2, -2.0);
  for (const [pts, z] of [[[[-9, 5.2], [-5.4, 3.9], [-3.6, 5.6]], 1.4], [[[9.4, -6.2], [6.2, -4.4], [3.9, -5.7]], 1.2]]) {
    const c = new THREE.QuadraticBezierCurve3(...pts.map(p => new THREE.Vector3(p[0], p[1], 0))); add(root, extrude(arm(c, t => 0.62 + 0.2 * (2 * t - 1) ** 2), 0.3, 0.08, z, 60, 4), M.bridge);
    const [x, y] = pts[2]; add(root, lathe([[0.08, 0], [0.24, 0], [0.26, 0.05], [0.16, 0.1], [0.08, 0.05]], 64), M.jewel, x, y, z + 0.3); add(root, ring(0.26, 0.4, 0, 0.09, 0.02, 64), M.polished, x, y, z + 0.29);
  }

  const setPrice = v => { const s = String(Math.floor(v)).padStart(digits, ' '); drums.forEach((d, i) => { d.t = s[i] === ' ' ? 10 : +s[i]; }); };
  // Closes the shutter, swaps the photo, opens again.
  const showPhoto = (i, k) => { const p = items[i], all = [p.image, ...(p.photos || [])]; planets[i].busy = all[k % all.length]; planets[i].shot = k % all.length; texture(planets[i].busy); };
  const state = { pos: 0 };
  const update = (pos, sel, dt, t, calm) => {
    state.pos = pos; const th = pos / slots * TAU; carrier.rotation.z = th;
    planets.forEach((q, i) => {
      const a = Math.PI / 2 - i / slots * TAU + th, [x, y] = at(R, a), off = Math.abs(i - pos);
      q.g.position.set(x, hubY + y, -Math.min(off, 1.5) * 0.35); q.teeth.rotation.z = meshAngle(ZS, ZP, 0, a);
      const want = q.busy ? 0 : lerp(1, 0.52, clamp(off)); q.open = calm ? want : lerp(q.open, want, 1 - Math.exp(-dt * 7));
      if (q.busy && q.open < 0.015) { q.mat.map = texture(q.busy); q.busy = null; } setIris(q, q.open);
      const b = lerp(1, 0.6, clamp(off)); q.mat.color.setScalar(b); q.g.visible = Math.abs(off) < 4;
    });
    drums.forEach((d, i) => { let e = d.t - d.v; if (Math.abs(e) > FACES / 2) e -= Math.sign(e) * FACES; const k = calm ? 1 : 1 - Math.exp(-dt * (4.2 + i * 0.9)); d.v = (d.v + e * k + FACES) % FACES; d.d.rotation.x = -d.v / FACES * TAU; });
    drive.rotation.x = -pos * 1.6 - (calm ? 0 : t * 0.1);
    const idle = calm ? 0 : t * 0.05; bg.forEach(({ w, k }) => { w.rotation.z = (th * 1.2 + idle) * k; });
    const beat = calm ? 0 : Math.sin(t * TAU * 0.55); bal.rotation.z = beat * 1.9; spring.scale.set(1 + beat * 0.05, 1 + beat * 0.05, 1);
    root.rotation.y = 0;
  };
  setPrice(items[0]?.price || 0);
  return { scene, root, planets, update, setPrice, showPhoto, slots, font };
}
