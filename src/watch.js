// The watch. Units: case radius is about 2.1. The dial faces +z.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { TAU, at, sector, merge, mesh, lathe, ring, disc, extrude, gear, meshAngle, arm, text, arcText, metal, finish } from './lib.js';

const C = { cyan: 0x2cb6d1, light: 0x91d9e7, steel: 0xd3dde3, night: 0x0c141c };
const V2 = (x, y) => new THREE.Vector2(x, y);

// Faceted bar: rows of [y, half width, edge height, ridge height].
const facet = rows => {
  const v = [], q = (a, b, c, d) => v.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (let i = 0; i < rows.length - 1; i++) {
    const [y0, w0, e0, r0] = rows[i], [y1, w1, e1, r1] = rows[i + 1];
    q([0, y0, r0], [w0, y0, e0], [w1, y1, e1], [0, y1, r1]); q([-w0, y0, e0], [0, y0, r0], [0, y1, r1], [-w1, y1, e1]);
    q([w0, y0, e0], [w0, y0, 0], [w1, y1, 0], [w1, y1, e1]); q([-w0, y0, 0], [-w0, y0, e0], [-w1, y1, e1], [-w1, y1, 0]);
  }
  const cap = ([y, w, e, r], f) => { const a = [-w, y, 0], b = [w, y, 0], c = [w, y, e], d = [0, y, r], g = [-w, y, e]; f ? v.push(...a, ...b, ...c, ...a, ...c, ...d, ...a, ...d, ...g) : v.push(...b, ...a, ...g, ...b, ...g, ...d, ...b, ...d, ...c); };
  cap(rows[0], true); cap(rows.at(-1), false);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return g;
};
const moved = (g, x = 0, y = 0, z = 0, rz = 0) => { if (rz) g.rotateZ(rz); return g.translate(x, y, z); };

const icons = {
  shop: () => {
    const b = new THREE.Shape([V2(-0.085, 0.045), V2(-0.1, -0.1), V2(0.1, -0.1), V2(0.085, 0.045)]);
    const h = new THREE.Shape(); h.absarc(0, 0.045, 0.055, 0, Math.PI, false); h.absarc(0, 0.045, 0.037, Math.PI, 0, true);
    return merge([extrude(b, 0.03, 0.006), extrude(h, 0.024, 0.004)]);
  },
  sell: () => {
    const s = new THREE.Shape([V2(-0.115, 0.0), V2(-0.05, 0.075), V2(0.115, 0.075), V2(0.115, -0.075), V2(-0.05, -0.075)]);
    s.holes.push(new THREE.Path().absarc(-0.06, 0, 0.017, 0, TAU, true));
    const g = extrude(s, 0.024, 0.005);
    const r = g.rotateZ(0.6); r.userData.mark = moved(text('$', 0.115, 0.014), 0.035, 0, 0.02).rotateZ(0.6); return r;
  },
  source: () => {
    const l = new THREE.Shape(); l.absarc(0, 0, 0.072, 0, TAU, false); l.holes.push(new THREE.Path().absarc(0, 0, 0.05, 0, TAU, true));
    const h = new THREE.Shape([V2(-0.013, -0.068), V2(-0.017, -0.155), V2(0.017, -0.155), V2(0.013, -0.068)]);
    return merge([extrude(l, 0.028, 0.006), extrude(h, 0.026, 0.005)]).rotateZ(0.75).translate(-0.028, 0.03, 0);
  },
};

export function buildWatch(env) {
  const root = new THREE.Group(), layers = {};
  const layer = (name, ex) => { const g = new THREE.Group(); g.userData.ex = ex; root.add(g); layers[name] = g; return g; };
  const add = (g, geo, mat, o) => { const m = mesh(geo, mat, o); g.add(m); return m; };

  const M = {
    polished: metal(C.steel, 0.09), steel: metal(C.steel, 0.24),
    brushed: finish(metal(C.steel, 0.3), { type: 'linear', dir: Math.PI / 2, freq: 90, aniso: 0.55, grain: 0.07, edge: 0xeef4f7, edgeRough: 0.07 }),
    bezel: finish(metal(C.steel, 0.26), { type: 'circular', freq: 120, aniso: 0.6, grain: 0.05, edge: 0xeef4f7, edgeRough: 0.06 }),
    plate: finish(metal(0x4a6675, 0.36), { type: 'perlage', scale: 0.115, aniso: 0.62, grain: 0.05, edge: 0xa9c0cc }),
    bridge: finish(metal(0x2f7ea3, 0.32), { type: 'geneva', dir: Math.PI / 2, scale: 0.1, freq: 260, aniso: 0.3, grain: 0.05, edge: 0xe8f1f5, edgeRough: 0.08 }),
    bridge2: finish(metal(0x8fa6b3, 0.28), { type: 'geneva', dir: Math.PI / 2, scale: 0.1, freq: 260, aniso: 0.42, grain: 0.05, edge: 0xffffff, edgeRough: 0.08 }),
    wheel: finish(metal(0xc3d0d8, 0.24), { type: 'circular', freq: 190, aniso: 0.6, grain: 0.05, edge: 0xffffff }),
    blueWheel: finish(metal(C.cyan, 0.24), { type: 'circular', freq: 190, aniso: 0.55, grain: 0.05, edge: C.light }),
    dial: finish(metal(0x0d5f86, 0.32, { clearcoat: 1, clearcoatRoughness: 0.04 }), { type: 'radial', aniso: 0.62, grain: 0.06, edge: 0x7fd0e2 }),
    sub: finish(metal(0x1b4a66, 0.36), { type: 'circular', freq: 230, aniso: 0.6, grain: 0.05, edge: 0xdbeaf0 }),
    blued: metal(0x1673d6, 0.13), dark: metal(0x101a22, 0.5), knurl: metal(C.steel, 0.2),
    jewel: new THREE.MeshPhysicalMaterial({ color: 0x1b8fe0, metalness: 0.1, roughness: 0.04, clearcoat: 1, emissive: 0x0a3f78, emissiveIntensity: 0.55 }),
    lume: new THREE.MeshStandardMaterial({ color: 0xd8f6fb, roughness: 0.55, emissive: 0x4fd2ea, emissiveIntensity: 0.55 }),
    print: new THREE.MeshStandardMaterial({ color: 0xe4f4f8, roughness: 0.5, emissive: 0x9fdce8, emissiveIntensity: 0.18 }),
    glow: new THREE.MeshStandardMaterial({ color: C.cyan, metalness: 0.6, roughness: 0.25, emissive: C.cyan, emissiveIntensity: 0.55 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0, roughness: 0.02, transparent: true, opacity: 0.07, envMapIntensity: 0.9, depthWrite: false }),
  };

  /* Case, lugs, crown, bracelet */
  const body = layer('case', -1.5), Z = 0.52;
  add(body, lathe([[1.8, -0.62], [1.98, -0.56], [2.1, -0.4], [2.13, -0.3], [2.13, 0.34], [2.09, 0.4], [1.86, 0.4], [1.86, -0.3], [1.8, -0.36]], 256), M.brushed);
  const lugShape = new THREE.Shape(); lugShape.moveTo(1.7, 0.36); lugShape.lineTo(1.9, 0.36); lugShape.bezierCurveTo(2.35, 0.34, 2.72, 0.05, 2.8, -0.52); lugShape.lineTo(2.78, -0.6); lugShape.lineTo(2.52, -0.6); lugShape.bezierCurveTo(2.42, -0.36, 2.2, -0.46, 1.7, -0.46); lugShape.closePath();
  const lugs = [];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    const g = extrude(lugShape, 0.4, 0.05, 0, 40, 3); // drawn in (y,z), pushed along x
    const m = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, sy, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(sy, 0, 0));
    g.applyMatrix4(m).translate(sx * 1.13 - sy * 0.2, 0, 0); lugs.push(g);
  }
  add(body, merge(lugs), M.brushed);
  const crown = new THREE.Group(); body.add(crown); crown.position.set(2.1, 0, -0.02);
  const side = g => g.rotateY(Math.PI / 2);
  add(crown, side(ring(0.02, 0.17, 0, 0.14, 0.01, 64)), M.steel);
  add(crown, side(gear({ z: 44, m: 0.0145, t: 0.27, spokes: 0, bore: 0, bevel: 0.02, at: 0.12 })), M.knurl);
  add(crown, side(disc(0.27, 0.38, 0.41, 0.012, 64)), M.blued); add(crown, side(ring(0.27, 0.31, 0.37, 0.42, 0.01, 64)), M.polished);
  for (const s of [-1, 1]) {
    const p = new THREE.Group(); p.rotation.z = s * 0.52; body.add(p);
    add(p, side(disc(0.09, 2.08, 2.3, 0.01, 48)), M.steel); add(p, side(disc(0.16, 2.26, 2.42, 0.03, 64)), M.polished);
  }
  // Bracelet: rows of three links following the wrist.
  const rows = 13, inst = [[0.86, 0, M.polished], [0.44, 0.67, M.brushed], [0.44, -0.67, M.brushed]].map(([w, x, mat]) => {
    const im = new THREE.InstancedMesh(new RoundedBoxGeometry(w - 0.015, 0.37, 0.24, 4, 0.05), mat, rows * 2); im.userData.x = x; im.castShadow = im.receiveShadow = true; body.add(im); return im;
  });
  const dummy = new THREE.Object3D();
  for (const s of [1, -1]) {
    let y = 2.52, z = -0.36, a = 0.5;
    for (let i = 0; i < rows; i++) {
      const w = 1 - Math.min(i, 9) * 0.016;
      inst.forEach((im, k) => { dummy.position.set(im.userData.x * w, s * y, z - (k ? 0.012 : 0)); dummy.rotation.set(-s * a, 0, 0); dummy.scale.set(w, 1, 1); dummy.updateMatrix(); im.setMatrixAt((s > 0 ? 0 : rows) + i, dummy.matrix); });
      const n = a + 0.135; y += Math.cos((a + n) / 2) * 0.385; z -= Math.sin((a + n) / 2) * 0.385; a = n;
    }
  }
  const back = layer('back', -2.6);
  add(back, disc(1.8, -0.6, -0.46, 0.03, 160), M.bezel);
  const backText = arcText('MINTED_TIME  ·  EST 2025  '.replaceAll('·', '-'), 0.17, 1.52, Math.PI / 2, { depth: 0.015 }); backText.rotateY(Math.PI).translate(0, 0, -0.6); add(back, backText, M.blued);

  /* Bezel, inner flange, crystal */
  const bez = layer('bezel', 3.3);
  add(bez, lathe([[1.8, 0.4], [2.12, 0.4], [2.12, 0.47], [2.05, 0.6], [1.9, 0.63], [1.84, 0.61], [1.8, 0.55]], 256), M.bezel);
  add(bez, extrude((() => { const p = [], n = 160; for (let i = 0; i < n * 4; i++) p.push(V2(...at(i % 4 < 2 ? 2.15 : 2.122, i / (n * 4) * TAU))); const s = new THREE.Shape(p); s.holes.push(new THREE.Path().absarc(0, 0, 2.05, 0, TAU, true)); return s; })(), 0.07, 0.004, 0.4), M.polished);
  const flange = layer('flange', 2.9);
  add(flange, lathe([[1.7, 0.2], [1.82, 0.2], [1.82, 0.5], [1.79, 0.5], [1.7, 0.24]], 256), M.sub);
  const glass = layer('glass', 4.3);
  { const p = []; for (let i = 0; i <= 24; i++) p.push([1.82 * i / 24, 0.74 - 0.13 * (i / 24) ** 2]); const g = add(glass, lathe([...p, [1.82, 0.52], [0, 0.6]], 160, 0.3), M.glass, { cast: false, receive: false }); g.renderOrder = 5; }

  /* Dial ring: indices, minute track, lettering */
  const dial = layer('dial', 1.75), z0 = 0.17;
  add(dial, ring(1.36, 1.74, z0, z0 + 0.04, 0.008, 256), M.dial);
  add(dial, ring(1.345, 1.375, z0 - 0.02, z0 + 0.065, 0.008, 256), M.polished);
  const bars = [], lume = [], ticks = [], top = z0 + 0.04;
  for (let i = 0; i < 12; i++) {
    const a = -i * TAU / 12, dbl = i % 3 === 0;
    if (i) for (const dx of dbl ? [-0.036, 0.036] : [0]) {
      bars.push(moved(facet([[1.41, 0.03, 0.03, 0.03], [1.425, 0.03, 0.042, 0.06], [1.595, 0.03, 0.042, 0.06], [1.61, 0.03, 0.03, 0.03]]).translate(dx, 0, 0), 0, 0, top, a));
      lume.push(moved(new THREE.BoxGeometry(0.014, 0.15, 0.03).translate(dx, 1.51, 0.046), 0, 0, top, a));
    }
    lume.push(moved(disc(0.013, 0, 0.012, 0.003, 24).translate(0, 1.655, 0), 0, 0, top, a));
  }
  for (let i = 0; i < 300; i++) if (i % 25) { const min = i % 5 === 0; ticks.push(moved(new THREE.BoxGeometry(min ? 0.009 : 0.004, min ? 0.045 : 0.026, 0.004).translate(0, min ? 1.6825 : 1.692, 0.002), 0, 0, top, -i / 300 * TAU)); }
  // Brand mark at 12: the M inside its open square.
  const frame = []; for (const [x, y, w, h] of [[0.045, 0.105, 0.12, 0.012], [0.1, 0.055, 0.012, 0.1], [-0.045, -0.105, 0.12, 0.012], [-0.1, -0.055, 0.012, 0.1], [-0.1, 0.095, 0.012, 0.02], [-0.06, 0.105, 0.08, 0.012], [0.1, -0.095, 0.012, 0.02], [0.06, -0.105, 0.08, 0.012]]) frame.push(new THREE.BoxGeometry(w, h, 0.03).translate(x, y + 1.51, top + 0.015));
  add(dial, merge([...bars, ...frame, moved(text('M', 0.115, 0.03, 0.004), 0, 1.51, top)]), M.polished);
  add(dial, merge(lume), M.lume); add(dial, merge(ticks), M.print, { cast: false });

  /* Movement plates */
  const plate = layer('plate', -0.6);
  add(plate, disc(1.8, -0.34, -0.24, 0.015, 200), M.plate);
  add(plate, ring(1.62, 1.8, -0.24, 0.14, 0.015, 200), M.sub);
  const D = 0.86, dm = 2 * D / 87, cm = 2 * D / 80, S = D; // corner wheels reach two sub-dial wheels at once
  const subs = { source: [D, 0], shop: [0, -D], sell: [-D, 0] }, corners = [[S, -S], [-S, -S], [S, S], [-S, S]];

  /* Wheels */
  const low = layer('low', 0), mid = layer('mid', 0.45), wheels = {};
  const wheel = (g, name, geo, mat, x, y) => { const m = add(g, geo, mat); m.position.set(x, y, 0); wheels[name] = m; return m; };
  wheel(mid, 'centre', gear({ z: 56, m: cm, spokes: 6, hub: 0.1, at: -0.02, t: 0.05 }), M.blueWheel, 0, 0);
  wheel(mid, 'hour', gear({ z: 34, m: 0.02, spokes: 4, hub: 0.09, at: 0.05, t: 0.035 }), M.wheel, 0, 0);
  for (const [n, [x, y]] of Object.entries(subs)) {
    wheel(mid, n + 'Pinion', gear({ z: 24, m: cm, spokes: 4, hub: 0.06, at: -0.02, t: 0.05 }), M.wheel, x, y);
    wheel(low, n + 'Wheel', gear({ z: 54, m: dm, spokes: 7, hub: 0.09, at: -0.13, t: 0.05 }), n === 'shop' ? M.blueWheel : M.wheel, x, y);
  }
  corners.forEach(([x, y], i) => wheel(low, 'corner' + i, gear({ z: 33, m: dm, spokes: 5, hub: 0.08, at: -0.13, t: 0.05 }), i % 3 ? M.wheel : M.blueWheel, x, y));
  // Mainspring barrel over the upper left corner wheel
  const barrel = new THREE.Group(); barrel.position.set(-S, S, 0); low.add(barrel); wheels.barrel = barrel;
  add(barrel, ring(0.25, 0.28, -0.08, 0.01, 0.006, 96), M.polished);
  { const p = []; for (let i = 0; i <= 500; i++) { const t = i / 500; p.push(new THREE.Vector3(...at(0.05 + 0.2 * t ** 0.8, t * TAU * 8), -0.04)); }
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 700, 0.004, 5).scale(1, 1, 5).translate(0, 0, 0.16); g.deleteAttribute('uv'); add(barrel, g, M.blued); }

  /* Bridges */
  const br = layer('bridges', 1.05), parts = [], jewels = [], chatons = [], screws = [];
  const jewel = (x, y, z, r = 0.05) => { jewels.push(moved(lathe([[r * 0.25, 0.004], [r * 0.95, 0.004], [r, 0.02], [r * 0.6, 0.032], [r * 0.25, 0.018]], 48), x, y, z)); chatons.push(moved(ring(r, r * 1.45, 0, 0.026, 0.006, 48), x, y, z)); };
  const screw = (x, y, z, r = 0.048) => screws.push([x, y, z, r]);
  corners.forEach(([x, y], i) => {
    const a = Math.atan2(y, x), bend = i % 3 ? 0.16 : -0.16, n = [-Math.sin(a) * bend, Math.cos(a) * bend];
    const c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(x * 0.12, y * 0.12, 0), new THREE.Vector3(x * 0.55 + n[0], y * 0.55 + n[1], 0), new THREE.Vector3(x, y, 0));
    const s = arm(c, t => 0.075 + 0.045 * (2 * t - 1) ** 2 + (t > 0.85 ? (t - 0.85) * 0.12 : 0)); s.holes.push(new THREE.Path().absarc(x, y, 0.062, 0, TAU, true));
    parts.push(extrude(s, 0.06, 0.016, 0.09, 40, 3)); jewel(x, y, 0.125);
    const o = at(1.56, a), c2 = new THREE.LineCurve3(new THREE.Vector3(x * 1.1, y * 1.1, 0), new THREE.Vector3(...o, 0));
    parts.push(extrude(arm(c2, t => 0.06 + 0.05 * t), 0.06, 0.016, 0.089, 24, 3)); screw(...at(1.3, a + 0.14), -0.22, 0.05); screw(...at(1.3, a - 0.14), -0.22, 0.05);
  });
  parts.push(ring(0.075, 0.19, 0.088, 0.152, 0.014, 96));
  add(br, merge(parts), M.bridge); jewel(0, 0, 0.13, 0.055);
  for (let i = 0; i < 4; i++) screw(...at(0.148, Math.PI / 4 * (2 * i)), 0.15, 0.02);

  /* Sub-dials: the three doors into the site */
  const sd = layer('subs', 1.75), hot = {};
  for (const [n, [x, y]] of Object.entries(subs)) {
    const g = new THREE.Group(); g.position.set(x, y, 0); sd.add(g);
    add(g, ring(0.335, 0.465, 0.15, 0.19, 0.008, 160), M.sub); add(g, ring(0.452, 0.476, 0.14, 0.215, 0.006, 160), M.polished); add(g, ring(0.325, 0.343, 0.14, 0.205, 0.005, 160), M.polished);
    const tk = []; for (let i = 0; i < 60; i++) tk.push(moved(new THREE.BoxGeometry(i % 5 ? 0.003 : 0.007, i % 5 ? 0.014 : 0.024, 0.003).translate(0, i % 5 ? 0.443 : 0.438, 0.192), 0, 0, 0, i / 60 * TAU)); 
    const label = { shop: 'SHOP', sell: 'SELL', source: 'SOURCE' }[n];
    add(g, merge([...tk, arcText(label, 0.066, 0.385, Math.PI / 2, { depth: 0.008, space: 0.22 }).translate(0, 0, 0.19), arcText(label, 0.066, 0.385, -Math.PI / 2, { depth: 0.008, space: 0.22, flip: true }).translate(0, 0, 0.19)]), M.print, { cast: false });
    // three thin struts carry the icon plate so the wheels stay visible behind it
    const st = []; for (let i = 0; i < 3; i++) { const a = Math.PI / 2 + i * TAU / 3; st.push(new THREE.BoxGeometry(0.16, 0.022, 0.025).translate(0.26, 0, 0.165).rotateZ(a)); } add(g, merge(st), M.polished);
    const door = new THREE.Group(); g.add(door);
    add(door, disc(0.19, 0.15, 0.185, 0.01, 96), M.dial); add(door, ring(0.18, 0.2, 0.145, 0.2, 0.006, 96), M.polished);
    const geo = icons[n](), mark = geo.userData.mark, ic = add(door, geo.scale(1.12, 1.12, 1), M.glow); ic.position.z = 0.186;
    if (mark) ic.add(mesh(mark.scale(1.12, 1.12, 1), M.dark));
    const run = new THREE.Group(); g.add(run); const tri = new THREE.Shape([V2(-0.022, 0.322), V2(0.022, 0.322), V2(0, 0.262)]);
    add(run, extrude(tri, 0.02, 0.004, 0.17), M.glow); add(run, ring(0.312, 0.325, 0.17, 0.19, 0.003, 128), M.glow);
    const hit = new THREE.Mesh(new THREE.CircleGeometry(0.48, 32), new THREE.MeshBasicMaterial({ visible: false })); hit.position.z = 0.22; hit.userData.go = n; g.add(hit);
    hot[n] = { group: g, door, run, hit, icon: ic, hover: 0, open: 0 };
  }

  /* Tourbillon at 12 */
  const tb = layer('tourbillon', 1.05), T = new THREE.Group(); T.position.set(0, 0.905, 0); tb.add(T);
  add(T, ring(0.4, 0.44, 0.06, 0.2, 0.008, 160), M.polished); add(T, ring(0.44, 0.452, 0.04, 0.17, 0.004, 160), M.blued);
  add(T, gear({ z: 90, m: 0.0084, t: 0.02, hole: 0.34, bevel: 0.003, at: -0.05 }), M.wheel);
  const cage = new THREE.Group(); T.add(cage); const cg = [ring(0.345, 0.37, 0.17, 0.195, 0.005, 128), ring(0.03, 0.06, 0.17, 0.2, 0.005, 48)];
  for (let i = 0; i < 3; i++) { const c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0.04, 0, 0), new THREE.Vector3(0.2, 0.09, 0), new THREE.Vector3(0.355, 0, 0)); cg.push(extrude(arm(c, t => 0.013 + 0.012 * (1 - t)), 0.022, 0.005, 0.172).rotateZ(i * TAU / 3)); }
  add(cage, merge(cg), M.polished);
  const tj = mesh(lathe([[0.006, 0.195], [0.026, 0.195], [0.028, 0.21], [0.006, 0.205]], 32), M.jewel); cage.add(tj);
  const balance = new THREE.Group(); cage.add(balance); const bw = [ring(0.255, 0.29, 0.06, 0.11, 0.006, 128), ring(0.012, 0.035, 0.06, 0.12, 0.004, 32)];
  for (let i = 0; i < 2; i++) bw.push(new THREE.BoxGeometry(0.53, 0.024, 0.02).rotateZ(i * Math.PI / 2).translate(0, 0, 0.085));
  for (let i = 0; i < 12; i++) bw.push(side(disc(0.013, 0.285, 0.31, 0.004, 16)).translate(0, 0, 0.085).rotateZ((i + 0.5) / 12 * TAU));
  add(balance, merge(bw), M.blueWheel);
  { const p = []; for (let i = 0; i <= 400; i++) { const t = i / 400; p.push(new THREE.Vector3(...at(0.035 + 0.175 * t, t * TAU * 9), 0)); } const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 800, 0.0022, 5).scale(1, 1, 3).translate(0, 0, 0.14); g.deleteAttribute('uv'); wheels.hairspring = add(cage, g, M.blued); }
  const esc = add(cage, gear({ z: 15, m: 0.0115, t: 0.018, spokes: 4, hub: 0.018, bore: 0, bevel: 0.002, at: 0.036 }), M.wheel); esc.position.set(0.2, -0.13, 0); wheels.escape = esc;

  add(br, merge(jewels), M.jewel); add(br, merge(chatons), M.polished);
  // Blued screws with real slots
  { const half = new THREE.Shape(); const w = 0.13, th = Math.asin(w); half.absarc(0, 0, 1, th, Math.PI - th, false); half.closePath();
    const up = extrude(half, 0.45, 0.08, 0.1, 24), dn = up.clone().rotateZ(Math.PI), im = new THREE.InstancedMesh(merge([up, dn, disc(0.98, 0, 0.16, 0.02, 32)]), M.blued, screws.length);
    screws.forEach(([x, y, z, r], i) => { dummy.position.set(x, y, z); dummy.rotation.set(0, 0, i * 1.7); dummy.scale.setScalar(r); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); }); im.receiveShadow = true; br.add(im); }

  /* Hands */
  const hands = layer('hands', 2.4);
  const hand = (len, w, z, mat) => {
    const g = new THREE.Group(), s = new THREE.Shape([V2(-w * 0.5, 0.09), V2(-w, len * 0.62), V2(0, len), V2(w, len * 0.62), V2(w * 0.5, 0.09)]);
    s.holes.push(new THREE.Path([V2(-w * 0.18, 0.17), V2(w * 0.18, 0.17), V2(w * 0.42, len * 0.46), V2(-w * 0.42, len * 0.46)]));
    add(g, merge([extrude(s, 0.032, 0.01, z, 8, 2), ring(0.03, 0.1, z, z + 0.036, 0.008, 64)]), mat);
    add(g, extrude(new THREE.Shape([V2(-w * 0.5, len * 0.52), V2(-w * 0.56, len * 0.63), V2(0, len * 0.86), V2(w * 0.56, len * 0.63), V2(w * 0.5, len * 0.52)]), 0.012, 0.003, z + 0.027), M.lume); hands.add(g); return g;
  };
  const hour = hand(0.86, 0.082, 0.25, M.polished), minute = hand(1.42, 0.066, 0.31, M.polished), second = new THREE.Group(); hands.add(second);
  add(second, merge([extrude(new THREE.Shape([V2(-0.011, -0.36), V2(-0.0045, 1.6), V2(0.0045, 1.6), V2(0.011, -0.36)]), 0.012, 0.003, 0.375), ring(0.012, 0.055, 0.368, 0.395, 0.005, 48), ring(0.03, 0.052, 0.37, 0.39, 0.004, 48).translate(0, -0.4, 0)]), M.glow);
  add(second, disc(0.03, 0.36, 0.41, 0.01, 32), M.polished);
  const movementHit = new THREE.Mesh(new THREE.CircleGeometry(1.36, 48), new THREE.MeshBasicMaterial({ visible: false })); movementHit.position.z = 0.1; movementHit.userData.go = 'shop'; root.add(movementHit);

  root.traverse(o => { if (o.isMesh && o.material !== M.glass && o.material.envMapIntensity !== undefined) o.material.envMap = env; }); M.glass.envMap = env;

  // Each wheel follows from the one that drives it, so the teeth stay engaged.
  const zero = {}, sources = Object.entries(subs);
  const solve = drive => {
    wheels.centre.rotation.z = drive;
    for (const [n, [x, y]] of sources) wheels[n + 'Pinion'].rotation.z = meshAngle(56, 24, drive, Math.atan2(y, x));
    const P = n => wheels[n + 'Pinion'].rotation.z, link = (za, zb, a, b, ang) => meshAngle(za, zb, ang, Math.atan2(b[1] - a[1], b[0] - a[0]));
    const setW = (n, v) => { wheels[n].rotation.z = v; }, big = n => P(n) + (zero[n] || 0);
    setW('sourceWheel', big('source'));
    setW('corner0', link(54, 33, subs.source, corners[0], big('source')));
    if (!('shop' in zero)) zero.shop = link(33, 54, corners[0], subs.shop, wheels.corner0.rotation.z) - P('shop');
    setW('shopWheel', big('shop'));
    setW('corner1', link(54, 33, subs.shop, corners[1], big('shop')));
    if (!('sell' in zero)) zero.sell = link(33, 54, corners[1], subs.sell, wheels.corner1.rotation.z) - P('sell');
    setW('sellWheel', big('sell'));
    setW('corner2', link(54, 33, subs.source, corners[2], big('source'))); setW('corner3', link(54, 33, subs.sell, corners[3], big('sell')));
    wheels.barrel.rotation.z = wheels.corner3.rotation.z;
  };

  // hours: local time as a decimal hour. extra: hours added by scrolling (a multiple of 12 brings it back).
  const update = (hours, sec, extra, explode, t, calm) => {
    const h = hours + extra, m = -h * TAU;
    hour.rotation.z = -h / 12 * TAU; minute.rotation.z = m; second.rotation.z = -sec / 60 * TAU; wheels.hour.rotation.z = hour.rotation.z; solve(m);
    cage.rotation.z = -sec / 60 * TAU - extra * 2; const beat = calm ? 0 : Math.sin(t * TAU * 1.6);
    balance.rotation.z = beat * 2.4; wheels.hairspring.scale.setScalar(1 + beat * 0.045); wheels.hairspring.scale.z = 1; wheels.escape.rotation.z = -Math.floor(t * 3.2) * TAU / 30;
    hot.shop.run.rotation.z = -sec / 60 * TAU; hot.sell.run.rotation.z = m; hot.source.run.rotation.z = -h / 12 * TAU;
    for (const k in layers) layers[k].position.z = layers[k].userData.ex * explode;
    for (const k in hot) { const o = hot[k]; o.icon.scale.setScalar(1 + o.hover * 0.14); o.door.rotation.y = o.open * Math.PI * 0.5; o.door.position.z = o.hover * 0.03; }
  };
  return { root, layers, hot, update, movementHit, materials: M };
}
