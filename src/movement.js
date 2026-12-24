// The movement behind the shop: a hand-wound calibre laid out on its mainplate.
// Winding stem > castle wheel > crown wheel > ratchet wheel and barrel > centre, third and fourth wheels > escape wheel > pallet fork > balance.
import * as THREE from 'three';
import { TAU, at, ring, disc, meshAngle, arm, extrude, merge, mesh, lathe, metal, finish, clamp } from './lib.js';
import { gear as fineGear } from './lib.js';

const gear = o => fineGear({ seg: 18, ...o }); // plenty at this distance
const V3 = (x, y) => new THREE.Vector3(x, y, 0), poly = p => new THREE.Shape(p.map(q => new THREE.Vector2(...q)));
const side = g => g.rotateY(Math.PI / 2);
export const curve = (...p) => p.length === 2 ? new THREE.LineCurve3(V3(...p[0]), V3(...p[1])) : new THREE.QuadraticBezierCurve3(...p.map(q => V3(...q)));
// Screw head with a real slot, radius 1.
export const screwGeo = (n = 24) => { const h = new THREE.Shape(), th = Math.asin(0.13); h.absarc(0, 0, 1, th, Math.PI - th, false); h.closePath(); const up = extrude(h, 0.45, 0.08, 0.1, n, 1); return merge([up, up.clone().rotateZ(Math.PI), disc(0.98, 0, 0.16, 0.02, n)]); };
export const jewelGeo = (r, x, y, z) => lathe([[r * 0.25, 0.01], [r * 0.95, 0.01], [r, r * 0.35], [r * 0.6, r * 0.62], [r * 0.25, r * 0.35]], 48).translate(x, y, z);
export const chatonGeo = (r, x, y, z) => ring(r, r * 1.5, 0, r * 0.5, r * 0.1, 48).translate(x, y, z);

export function buildMovement(env, lite) {
  const M = {
    plate: finish(metal(0x2b4252, 0.44), { type: 'perlage', scale: 0.62, aniso: 0.55, grain: 0.04 }),
    well: finish(metal(0x1a2c39, 0.42), { type: 'circular', freq: 50, aniso: 0.55, grain: 0.04, edge: 0x8fb0bf }),
    steel: finish(metal(0x92a5b0, 0.3), { type: 'circular', freq: 60, aniso: 0.6, grain: 0.04, edge: 0xe4eef3 }),
    blue: finish(metal(0x215d80, 0.32), { type: 'circular', freq: 60, aniso: 0.6, grain: 0.04, edge: 0xa9cddb }),
    bridge: finish(metal(0x4a6474, 0.34), { type: 'geneva', dir: Math.PI / 2, scale: 0.34, freq: 60, aniso: 0.35, grain: 0.04, edge: 0xe4eef3 }),
    rod: metal(0x6d818d, 0.4), polished: metal(0xb9c7cf, 0.14), blued: metal(0x2468ae, 0.24), dark: metal(0x101c25, 0.5),
    jewel: new THREE.MeshPhysicalMaterial({ color: 0x1b8fe0, roughness: 0.05, clearcoat: 1, emissive: 0x0a3f78, emissiveIntensity: 0.5 }),
  };
  // Kept in shade: it should be seen, but never compete with the watches in front.
  for (const k in M) { M[k].envMap = env; M[k].envMapIntensity = 0.42; M[k].color.multiplyScalar(k === 'jewel' ? 0.7 : 0.78); } M.jewel.emissiveIntensity = 0.3;
  const root = new THREE.Group(), add = (g, geo, mat, x = 0, y = 0, z = 0) => { const m = mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
  const polar = (o, r, deg) => [o[0] + r * Math.cos(deg * TAU / 360), o[1] + r * Math.sin(deg * TAU / 360)];

  /* Where things sit. Neighbours are exactly one pair of pitch radii apart, so teeth meet. */
  const B = [-4.6, 1.55], C = polar(B, 2.9, -100), W1 = polar(B, 3.24, -45), W2 = polar(W1, 2.7, -8), W3 = polar(W2, 2.34, 48), E = polar(W3, 1.28, -20), P = polar(E, 0.95, -50), Q = polar(P, 1.15, -50), H1 = [3.75, 2.75], H2 = polar(H1, 1.76, -15);

  /* Mainplate with a turned recess under each part */
  add(root, new THREE.PlaneGeometry(40, 26), M.plate, 0, 0, -0.85);
  const wells = [[B, 2.05], [C, 1.28], [W1, 1.62], [W2, 1.44], [W3, 1.26], [Q, 1.72], [H1, 0.98], [H2, 1.14]];
  add(root, merge(wells.map(([p, r]) => disc(r, -0.84, -0.8, 0.01, 72).translate(...p, 0))), M.well).castShadow = false;
  add(root, merge(wells.map(([p, r]) => ring(r - 0.03, r + 0.05, -0.85, -0.76, 0.02, 96).translate(...p, 0))), M.polished).castShadow = false;

  /* Barrel: ratchet wheel cut open over the coiled mainspring */
  const barrel = new THREE.Group(); barrel.position.set(...B, 0); root.add(barrel);
  add(barrel, gear({ z: 72, m: 0.05, t: 0.12, spokes: 3, rim: 5, hub: 0.34, bore: 0.12, bevel: 0.02, at: 0.02, spokeW: 0.2 }), M.steel);
  const great = add(root, gear({ z: 80, m: 0.045, t: 0.14, hole: 1.52, bevel: 0.02, at: -0.24 }), M.blue, ...B);
  add(barrel, ring(1.45, 1.55, -0.55, 0, 0.02, 160), M.polished);
  const coil = (r0, r1, n, w, h) => { const p = []; for (let i = 0; i <= n * 36; i++) { const t = i / (n * 36); p.push(new THREE.Vector3(...at(r0 + (r1 - r0) * t, t * TAU * n), 0)); } const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), n * 44, w, 5).scale(1, 1, h); g.deleteAttribute('uv'); return g; };
  add(barrel, coil(0.3, 1.4, 11, 0.02, 7), M.blued, 0, 0, -0.26);
  const screws = [], hub3 = (r, z, s) => Array.from({ length: 3 }, (_, i) => [...at(r, (i + 0.5) / 3 * TAU + Math.PI / 3), z, s]);
  add(barrel, disc(0.12, 0.05, 0.22, 0.03, 48), M.polished);
  const geoS = screwGeo(12), headsOn = (g, list) => add(g, merge(list.map(([x, y, z, r], i) => geoS.clone().rotateZ(i * 1.7).scale(r, r, r).translate(x, y, z))), M.blued);
  headsOn(barrel, hub3(0.34, 0.1, 0.085));

  /* Click: the pawl that lets the ratchet turn one way, with its spring */
  const ck = polar(B, 2.12, 62), click = add(root, extrude(poly([[-0.42, -0.05], [-0.36, 0.1], [0.1, 0.16], [0.26, 0.02], [0.16, -0.14], [-0.12, -0.13]]), 0.1, 0.02, 0.02), M.polished, ...ck); click.rotation.z = -0.35;
  add(root, new THREE.TubeGeometry(curve([ck[0] + 0.2, ck[1]], [ck[0] + 1.0, ck[1] + 0.25], [ck[0] + 1.25, ck[1] - 0.55]), 40, 0.022, 6).translate(0, 0, 0.07), M.polished); screws.push([ck[0] + 0.08, ck[1] - 0.01, 0.1, 0.085], [ck[0] + 1.25, ck[1] - 0.55, 0, 0.1]);

  /* Crown wheel and winding stem with its castle wheel */
  const crown = new THREE.Group(); crown.position.set(...C, 0); root.add(crown);
  add(crown, gear({ z: 44, m: 0.05, t: 0.12, spokes: 3, rim: 3, hub: 0.24, bore: 0.1, bevel: 0.02, at: 0.02, spokeW: 0.48 }), M.steel); add(crown, ring(0.1, 0.3, 0.1, 0.2, 0.02, 64), M.polished); headsOn(crown, hub3(0.44, 0.1, 0.075));
  const stem = new THREE.Group(); stem.position.set(C[0], C[1] - 1.1, -0.22); stem.rotation.z = -Math.PI / 2; root.add(stem); // local x runs down, away from the wheel
  const spin = new THREE.Group(); stem.add(spin); const cog = (z, m, t, x, b = 0) => side(gear({ z, m, t, spokes: 0, bore: b, bevel: 0.015, at: 0 })).translate(x, 0, 0);
  add(spin, merge([side(disc(0.09, 0, 6, 0.01, 40)), cog(18, 0.036, 0.2, 0.02), cog(18, 0.036, 0.12, 0.42), side(disc(0.2, 0.52, 0.92, 0.05, 48)), cog(18, 0.036, 0.12, 0.92), side(ring(0.02, 0.15, 1.7, 1.82, 0.02, 48)), side(ring(0.02, 0.15, 1.92, 2.04, 0.02, 48))]), M.rod);;
  add(root, extrude(arm(curve([C[0] + 1.35, C[1] - 2.55], [C[0] + 0.85, C[1] - 1.75], [C[0] + 0.12, C[1] - 1.82]), t => 0.12 - 0.05 * t), 0.09, 0.02, -0.05), M.polished); screws.push([C[0] + 1.35, C[1] - 2.55, 0.02, 0.1]);

  /* Gear train and motion work */
  const put = (z, m, p, mat, o = {}) => { const g = new THREE.Group(); g.position.set(...p, 0); root.add(g); add(g, gear({ z, m, t: 0.1, spokes: 5, rim: 2.6, hub: 0.2, bore: 0.05, bevel: 0.018, at: -0.22, ...o }), mat); return g; };
  const w1 = put(64, 0.045, W1, M.steel, { spokes: 5 }), w2 = put(56, 0.045, W2, M.blue), w3 = put(48, 0.045, W3, M.steel, { spokes: 4 }), h1 = put(40, 0.04, H1, M.steel, { spokes: 4 }), h2 = put(48, 0.04, H2, M.blue, { spokes: 6 });
  for (const w of [w1, w2, w3, h2]) add(w, gear({ z: 12, m: 0.036, t: 0.26, spokes: 0, bore: 0.03, bevel: 0.01, at: -0.14 }), M.polished);
  add(h1, ring(0.05, 0.2, -0.14, 0.24, 0.02, 64), M.polished); add(h1, ring(0.05, 0.13, 0.2, 0.42, 0.02, 64), M.blued);

  /* Lever escapement */
  const pts = []; for (let i = 0; i < 15; i++) for (const [r, k] of [[0.56, 0], [0.71, 0.3], [0.74, 0.36], [0.72, 0.5], [0.57, 0.46], [0.55, 0.7]]) pts.push(at(r, (i + k) / 15 * TAU));
  const es = poly(pts); for (let i = 0; i < 4; i++) { const h = new THREE.Path(), a0 = i / 4 * TAU + 0.16, a1 = (i + 1) / 4 * TAU - 0.16; h.absarc(0, 0, 0.46, a0, a1, false); h.absarc(0, 0, 0.15, a1 - 0.25, a0 + 0.25, true); es.holes.push(h); }
  const esc = add(root, extrude(es, 0.07, 0.012, 0.0, 24), M.polished, ...E);
  const ax = Math.atan2(Q[1] - P[1], Q[0] - P[0]), fork = new THREE.Group(); fork.position.set(...P, 0.02); root.add(fork);
  add(fork, merge([extrude(arm(curve([-0.05, 0], [0.72, 0]), t => 0.075 - 0.03 * t), 0.07, 0.014, 0), extrude(arm(curve([-0.42, 0.5], [0.12, 0.3], [-0.02, 0]), t => 0.06 + 0.03 * t), 0.07, 0.014, 0), extrude(arm(curve([-0.42, -0.5], [0.12, -0.3], [-0.02, 0]), t => 0.06 + 0.03 * t), 0.07, 0.014, 0), extrude(poly([[0.68, -0.05], [0.72, -0.13], [0.88, -0.14], [0.88, -0.07], [0.78, -0.05], [0.78, 0.05], [0.88, 0.07], [0.88, 0.14], [0.72, 0.13], [0.68, 0.05]]), 0.07, 0.01, 0)]), M.polished);
  add(fork, merge([1, -1].map(s => new THREE.BoxGeometry(0.2, 0.075, 0.1).rotateZ(s * 0.35).translate(-0.47, s * 0.5, 0.04))), M.jewel);
  add(root, merge([1, -1].map(s => disc(0.035, -0.3, 0.16, 0.01, 24).translate(P[0] + Math.cos(ax) * 0.5 - Math.sin(ax) * s * 0.17, P[1] + Math.sin(ax) * 0.5 + Math.cos(ax) * s * 0.17, 0))), M.polished); // banking pins

  /* Balance, hairspring, cock with swan-neck regulator */
  const bal = new THREE.Group(); bal.position.set(...Q, 0.24); root.add(bal);
  { const g = [ring(1.2, 1.36, 0, 0.16, 0.025, 128), ring(0.06, 0.2, -0.02, 0.2, 0.02, 64)]; for (let i = 0; i < 3; i++) g.push(extrude(arm(curve(at(0.1, i / 3 * TAU), at(1.24, i / 3 * TAU)), t => 0.075 - 0.02 * Math.sin(t * Math.PI)), 0.09, 0.018, 0.03)); for (let i = 0; i < 18; i++) g.push(side(disc(0.052, 1.34, 1.45, 0.012, 20)).translate(0, 0, 0.08).rotateZ((i + 0.5) / 18 * TAU)); add(bal, merge(g), M.polished); add(bal, disc(0.04, -0.2, 0, 0.01, 24), M.jewel, 0.22, 0, 0); }
  const hair = add(root, coil(0.16, 0.92, 11, 0.011, 5), M.blued, Q[0], Q[1], 0.5);
  const cock = [[Q[0] + 3.3, Q[1] - 3.4], [Q[0] + 2.3, Q[1] - 1.1], Q], neck = [Q[0] + 0.62, Q[1] - 0.42];
  add(root, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[1.55, -1.32], [1.72, -0.7], [1.2, -0.22], [0.66, -0.12], [0.52, -0.3], [0.6, -0.42]].map(([x, y]) => V3(Q[0] + x, Q[1] + y))), 60, 0.03, 8).translate(0, 0, 0.8), M.polished);
  add(root, extrude(arm(curve(Q, neck), t => 0.1 - 0.05 * t), 0.05, 0.012, 0.77), M.polished);

  /* Bridges, finger shaped, running off to the rim of the movement */
  const jewels = [], cups = [], fingers = [[[[-8.6, 4.9], [-5.9, 4.1], B], 0.72, 0.3], [[[-0.4, 5.6], [-3.1, 2.3], W1], 0.7, 0.25], [[[0.2, -6], [1.3, -3], W2], 0.66, 0.25], [[[1.1, 5.6], [0.5, 2.6], W3], 0.6, 0.23], [cock, 0.68, 0.27]];
  add(root, merge(fingers.map(([c, a, b], i) => extrude(arm(curve(...c), t => b + (a - b) * (1 - t) ** 1.4), 0.2, 0.045, i === 4 ? 0.56 : 0.24, 48, 3))), M.bridge);
  fingers.forEach(([c], i) => { const z = i === 4 ? 0.76 : 0.44, [x, y] = c[2], r = i ? 0.1 : 0.12, k = curve(...c).getPoint(0.42), k2 = curve(...c).getPoint(0.24); jewels.push(jewelGeo(r, x, y, z + 0.01)); cups.push(chatonGeo(r, x, y, z)); screws.push([k.x, k.y, z - 0.03, 0.13]); if (i < 4) screws.push([k2.x, k2.y, z - 0.03, 0.13]); });
  // polished pallet bridge, two screws
  const n = [-Math.sin(ax), Math.cos(ax)], p0 = [P[0] + n[0] * 0.95, P[1] + n[1] * 0.95], p1 = [P[0] - n[0] * 0.95, P[1] - n[1] * 0.95];
  add(root, extrude(arm(curve(p0, p1), t => 0.12 + 0.05 * Math.cos((t - 0.5) * TAU * 2)), 0.07, 0.016, 0.13), M.polished); screws.push([...p0, 0.18, 0.09], [...p1, 0.18, 0.09]); jewels.push(jewelGeo(0.06, ...P, 0.2)); cups.push(chatonGeo(0.06, ...P, 0.19));
  for (const p of [W2, W3, H2]) { jewels.push(jewelGeo(0.07, p[0], p[1], 0.12)); }
  for (const [x, y] of [[-6.4, -1.2], [-3.3, -3.3], [-1.0, 2.0], [2.5, -2.7], [5.7, 0.7], [2.2, 2.6], [-0.9, -3.4], [6.6, 3.5]]) screws.push([x, y, -0.84, 0.15]);
  add(root, merge(jewels), M.jewel).castShadow = false; add(root, merge(cups), M.polished).castShadow = false; headsOn(root, screws).castShadow = false;
  if (lite) root.traverse(o => { o.castShadow = false; }); // phones skip the far shadows

  /* a: how far the train has turned (ratchet angle). t: seconds. */
  const deg = (p, q) => Math.atan2(q[1] - p[1], q[0] - p[0]);
  return { root, M, balance: Q, update(a, t, calm) {
    barrel.rotation.z = a; great.rotation.z = a; crown.rotation.z = meshAngle(72, 44, a, deg(B, C)); spin.rotation.x = a * 4;
    const a1 = meshAngle(80, 64, a, deg(B, W1)), a2 = meshAngle(64, 56, a1, deg(W1, W2)), a3 = meshAngle(56, 48, a2, deg(W2, W3)); w1.rotation.z = a1; w2.rotation.z = a2; w3.rotation.z = a3;
    h1.rotation.z = a * 1.6; h2.rotation.z = meshAngle(40, 48, a * 1.6, deg(H1, H2));
    // the balance swings; the fork flips at each pass and frees half a tooth
    const w = calm ? 0 : t * TAU * 1.1, beat = Math.sin(w), side2 = clamp(Math.cos(w) * 7, -1, 1); bal.rotation.z = beat * 2.2; hair.rotation.z = beat * 0.5; hair.scale.set(1 + beat * 0.05, 1 + beat * 0.05, 1);
    fork.rotation.z = ax + side2 * 0.12; const k = calm ? 0 : (w - Math.PI / 2) / Math.PI, f = Math.floor(k), u = clamp((k - f) * 7); esc.rotation.z = -(f + u) * TAU / 30;
  } };
}
