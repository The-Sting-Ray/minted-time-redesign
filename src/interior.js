// The shop inside the watch. Two views share one scene:
//   all  - every watch sits in a round gear; the gears roll in along toothed racks,
//          and boards with the names and prices slide in underneath from the other side
//   one  - a photo frame bolted to the movement, with a sliding tray, thumbnails on rails, and a price counter
// Positions come from the page layout (see layout()), so the links and buttons always sit over the metal.
import * as THREE from 'three';
import { buildMovement, curve, screwGeo, jewelGeo, chatonGeo } from './movement.js';
import { TAU, at, ring, disc, gear, arm, extrude, merge, mesh, metal, finish, text, meshAngle, lerp, clamp, damp, ease } from './lib.js';

const ZP = 35, MOD = 0.1, RP = ZP * MOD / 2, BLADES = 12, FACES = 11, PITCH = Math.PI * MOD;
export const DISC = 3.9, SLOTS = 5, DIST = 14, FOV = 28; // gear width with teeth, in gear units
const PM = 0.0186, PZ = 14, PR = PM * PZ / 2, BAND = 0.13, RACK_X = 1.5 + BAND + 0.075;

// Photos to show for a watch. With a single photo, close-ups are cut from that same photo.
export const shotsOf = p => p.photos?.length ? [p.image, ...p.photos].map(src => ({ src })) : [{ src: p.image }, { src: p.image, crop: [0.5, 0.46, 0.62] }, { src: p.image, crop: [0.68, 0.46, 0.5] }, { src: p.image, crop: [0.36, 0.46, 0.5] }];

// Straight toothed bar along x, teeth pointing up, pitch line on y = 0, a gap at x = 0.
const rack = (n, m, h, t, bevel, z = 0) => {
  const p = Math.PI * m, s = new THREE.Shape(), x0 = -n / 2 * p; s.moveTo(x0, -1.25 * m - h);
  for (let i = 0; i < n; i++) { const c = x0 + (i + 0.5) * p; for (const [dx, y] of [[-0.31, -1.25], [-0.22, 0], [-0.1, 0.9], [0.1, 0.9], [0.22, 0], [0.31, -1.25]]) s.lineTo(c + dx * p, y * m); }
  s.lineTo(-x0, -1.25 * m - h); return extrude(s, t, bevel, z, 1, 1);
};
const rrect = (w, h, r, S = THREE.Shape) => { const s = new S(), x = w / 2, y = h / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0); s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2); s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI); s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, 1.5 * Math.PI); return s; };
const poly = pts => new THREE.Shape(pts.map(p => new THREE.Vector2(...p)));

// Photo surface: slides from picture A to picture B like a tray, and can be cut to a circle.
const blank = new THREE.DataTexture(new Uint8Array([14, 24, 33, 255]), 1, 1); blank.needsUpdate = true;
const photoMat = () => new THREE.ShaderMaterial({
  uniforms: { A: { value: blank }, B: { value: blank }, rA: { value: new THREE.Vector4(0, 0, 1, 1) }, rB: { value: new THREE.Vector4(0, 0, 1, 1) }, t: { value: 0 }, dir: { value: new THREE.Vector2(1, 0) }, rad: { value: 99 }, lum: { value: 1 } },
  vertexShader: 'varying vec2 vU,vP; void main(){vU=uv; vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `uniform sampler2D A,B; uniform vec4 rA,rB; uniform float t,rad,lum; uniform vec2 dir; varying vec2 vU,vP;
float box(vec2 p){vec2 e=step(vec2(0.),p)*step(p,vec2(1.)); return e.x*e.y;}
void main(){ if(length(vP)>rad)discard; const float G=.045; vec2 a=vU+dir*t*(1.+G), b=a-dir*(1.+G);
 vec3 ca=texture2D(A,rA.xy+a*rA.zw).rgb, cb=texture2D(B,rB.xy+b*rB.zw).rgb;
 float g=abs(dot(a,abs(dir))-(dot(dir,vec2(1.))>0.?1.+G*.5:-G*.5))/(G*.5); vec3 bar=mix(vec3(.42,.52,.58),vec3(.03,.06,.09),smoothstep(0.,1.,g));
 float ia=box(a), ib=box(b); gl_FragColor=vec4(mix(mix(bar,cb,ib),ca,ia)*lum,1.);
 #include <colorspace_fragment>
}` });

export function buildInterior(items, env, maxAniso, lite, GL) {
  const scene = new THREE.Scene(), NIGHT = new THREE.Color(0x0c141c); scene.background = NIGHT; scene.fog = new THREE.Fog(NIGHT, DIST + 0.8, DIST + 9);
  const M = {
    steel: finish(metal(0xa9b9c3, 0.3), { type: 'circular', freq: 60, aniso: 0.6, grain: 0.04, edge: 0xf2f8fb }),
    deep: finish(metal(0x1d4a66, 0.34), { type: 'circular', freq: 60, aniso: 0.6, grain: 0.04, edge: 0xb9d3df }),
    barH: finish(metal(0xa9b9c3, 0.3), { type: 'linear', dir: 0, freq: 46, aniso: 0.6, grain: 0.04, edge: 0xf2f8fb }),
    barV: finish(metal(0xa9b9c3, 0.3), { type: 'linear', dir: Math.PI / 2, freq: 46, aniso: 0.6, grain: 0.04, edge: 0xf2f8fb }),
    rail: finish(metal(0x4d6674, 0.36), { type: 'linear', dir: 0, freq: 46, aniso: 0.6, grain: 0.04, edge: 0xc4d6df }),
    board: finish(metal(0x1c3a4e, 0.36), { type: 'linear', dir: 0, freq: 34, aniso: 0.6, grain: 0.04, edge: 0xbfd6e0 }),
    bridge: finish(metal(0x4b616e, 0.36), { type: 'geneva', dir: Math.PI / 2, scale: 0.3, freq: 60, aniso: 0.35, grain: 0.04, edge: 0xf2f8fb }),
    inlay: finish(metal(0x0d1d29, 0.5), { type: 'linear', dir: 0, freq: 34, aniso: 0.4, grain: 0.03, edge: 0x5f8292 }),
    block: finish(metal(0x173043, 0.4), { type: 'linear', dir: Math.PI / 2, freq: 30, aniso: 0.55, grain: 0.03, edge: 0x7fa6b8 }),
    blade: finish(metal(0x24455a, 0.3), { type: 'linear', dir: 0.4, freq: 40, aniso: 0.6, grain: 0.06, edge: 0x9fc4d3 }),
    polished: metal(0xd3dde3, 0.12), blued: metal(0x2a78c8, 0.3), drum: metal(0x0f1d28, 0.42), slot: metal(0x0b1620, 0.5),
    jewel: new THREE.MeshPhysicalMaterial({ color: 0x1b8fe0, roughness: 0.04, clearcoat: 1, emissive: 0x0a3f78, emissiveIntensity: 0.5 }),
    line: new THREE.MeshStandardMaterial({ color: 0x2cb6d1, metalness: 0.7, roughness: 0.25, emissive: 0x2cb6d1, emissiveIntensity: 0.2 }),
    print: new THREE.MeshStandardMaterial({ color: 0xf2fbfd, roughness: 0.5, emissive: 0xaee6f1, emissiveIntensity: 0.35 }),
  };
  for (const k in M) M[k].envMap = env; M.bridge.envMapIntensity = 0.5;
  const add = (g, geo, mat, x = 0, y = 0, z = 0) => { const m = mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
  const group = (parent = scene) => { const g = new THREE.Group(); parent.add(g); return g; };

  const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(-5, 8, 12); key.castShadow = true; key.shadow.mapSize.setScalar(lite ? 1024 : 2048); Object.assign(key.shadow.camera, { left: -9, right: 9, top: 7, bottom: -7, near: 1, far: 30 }); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.02; scene.add(key);

  /* Pictures: a small copy for gears and thumbnails, the full file only for the watch on show */
  const pics = new Map(), fulls = [];
  const tex = (src, C) => { const t = new C(src); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; t.needsUpdate = true; return t; };
  const pic = src => {
    if (!pics.has(src)) {
      const e = { ready: false, ar: 0.75, small: blank, full: null, img: new Image() }; pics.set(src, e);
      e.img.onload = () => { const { naturalWidth: w, naturalHeight: h } = e.img, k = Math.min(1, 720 / w), c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(e.img, 0, 0, c.width, c.height); e.ar = w / h; e.small = tex(c, THREE.CanvasTexture); e.ready = true; };
      e.img.onerror = () => { e.ready = e.bad = true; }; e.img.src = src;
    }
    return pics.get(src);
  };
  // The full photo is decoded off the main thread; the small copy stands in until it is ready.
  const full = e => {
    if (!e.ready || e.bad || e.full) return e.full || e.small; if (e.busy) return e.small; e.busy = true;
    createImageBitmap(e.img, { imageOrientation: 'flipY', premultiplyAlpha: 'none' }).then(bmp => { const t = tex(bmp, THREE.Texture); t.flipY = false; GL?.initTexture(t); e.full = t; e.bmp = bmp; fulls.push(e); if (fulls.length > 8) { const o = fulls.shift(); o.full.dispose(); o.bmp.close(); o.full = null; } }).catch(() => {}).finally(() => { e.busy = false; });
    return e.small;
  };
  const rect = (out, e, crop, target) => { let w = e.ar > target ? target / e.ar : 1, h = e.ar > target ? 1 : e.ar / target; const [cx, cy, k] = crop || [0.5, 0.5, 1]; w *= k; h *= k; return out.set(clamp(cx - w / 2, 0, 1 - w), clamp(1 - cy - h / 2, 0, 1 - h), w, h); };

  /* ---------- background ---------- */
  const back = group(), mv = buildMovement(env, lite); back.add(mv.root);

  /* ---------- all watches: gears on racks ---------- */
  const G = { toothed: gear({ z: ZP, m: MOD, t: 0.2, hole: 1.5, bevel: 0.025, at: -0.14 }), rim: ring(1.35, 1.52, 0.1, 0.2, 0.025, 192), rimIn: ring(1.33, 1.37, 0, 0.24, 0.012, 192), back: disc(1.5, -0.12, -0.04, 0.02, 96),
    marks: merge(Array.from({ length: 60 }, (_, i) => new THREE.BoxGeometry(i % 5 ? 0.01 : 0.024, i % 5 ? 0.04 : 0.085, 0.01).translate(0, 1.437, 0.203).rotateZ(i / 60 * TAU))), photo: new THREE.CircleGeometry(1.38, 128), rack: rack(160, MOD, 0.16, 0.2, 0.02, -0.14) };
  const bs = new THREE.Shape(); bs.absarc(0, 0, 1.65, -0.06, 1.85, false); bs.absarc(0, 0, 1.36, 1.85, -0.06, true);
  G.blade = extrude(bs, 0.014, 0.004, 0, 40, 1).translate(-1.5, 0, 0);
  G.quad = new THREE.PlaneGeometry(1, 1); const blankG = new THREE.BufferGeometry(), headG = screwGeo();
  const wall = group(), dummy = new THREE.Object3D();
  const planets = items.map(p => {
    const g = group(wall), teeth = add(g, G.toothed, M.steel); add(g, G.rim, M.deep); add(g, G.rimIn, M.polished); add(g, G.marks, M.print).castShadow = false;
    const core = group(g); add(core, G.back, M.deep); const mat = photoMat(); core.add(new THREE.Mesh(G.photo, mat)); core.children[1].position.z = 0.01;
    const blades = new THREE.InstancedMesh(G.blade, M.blade, BLADES); blades.receiveShadow = true; blades.frustumCulled = false; core.add(blades);
    const tag = group(wall), rim = add(tag, blankG, M.polished), inlay = add(tag, blankG, M.inlay), pins = add(tag, blankG, M.blued), ink = new THREE.Mesh(G.quad, new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false, fog: false, premultipliedAlpha: true })); pins.castShadow = inlay.castShadow = false; tag.add(ink);
    return { p, g, teeth, core, mat, blades, tag, rim, inlay, pins, ink, lit: false, open: 0, set: -1, hover: 0 };
  });
  const setIris = (q, open) => {
    if (Math.abs(open - q.set) < 0.0005) return; q.set = open; q.blades.visible = open < 0.999;
    const psi = 2 * Math.asin(clamp((1.52 - lerp(0, 1.38, open) - 0.14) / 3, 0, 0.49));
    for (let i = 0; i < BLADES; i++) { const a = i / BLADES * TAU; dummy.position.set(...at(1.5, a), 0.03 + i * 0.0065); dummy.rotation.set(0, 0, a + psi); dummy.updateMatrix(); q.blades.setMatrixAt(i, dummy.matrix); }
    q.blades.instanceMatrix.needsUpdate = true;
  };
  const racks = [], boards = [], idlers = [], idlerG = merge([gear({ z: 12, m: MOD, t: 0.18, spokes: 4, rim: 1.4, hub: 0.12, bore: 0, bevel: 0.02, at: -0.13 })]), idlerJ = [ring(0.075, 0.13, 0.04, 0.1, 0.012, 48), jewelGeo(0.075, 0, 0, 0.05)];
  // Name and price, drawn at the exact size of the screen's pixels so they stay sharp.
  let common = 0; const ink = (q, same = common) => {
    const { w, h, dpr } = L.lab, c = document.createElement('canvas'); c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); const x = c.getContext('2d'); x.scale(dpr, dpr); x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.shadowColor = '#02070b'; x.shadowBlur = 2 * dpr; x.shadowOffsetY = dpr;
    let size = same || Math.min(18, h * 0.25), lines; const max = w - 34, fit = () => { x.font = `400 ${size}px Jost`; lines = ['']; for (const word of q.p.name.split(' ')) { const t = (lines.at(-1) + ' ' + word).trim(); if (lines.at(-1) && x.measureText(t).width > max) lines.push(word); else lines[lines.length - 1] = t; } return lines.length <= 2 && lines.every(t => x.measureText(t).width <= max); };
    while (!fit() && size > 10) size -= 0.5; if (!same) return size; if (lines.length === 2) { const words = q.p.name.split(' '); let best = lines, gap = 1e9; for (let i = 1; i < words.length; i++) { const p = [words.slice(0, i).join(' '), words.slice(i).join(' ')], d = p.map(t => x.measureText(t).width); if (Math.max(...d) <= max && Math.abs(d[0] - d[1]) < gap) { gap = Math.abs(d[0] - d[1]); best = p; } } lines = best; }
    const lh = size * 1.14, ph = size * 1.28, y0 = (h - (lines.length - 1) * lh - ph) / 2 + size * 0.36; x.fillStyle = '#f1f7fa'; lines.forEach((t, i) => x.fillText(t, w / 2, y0 + i * lh)); x.fillStyle = '#91d9e7'; x.fillText('$' + q.p.price.toLocaleString('en-US', { minimumFractionDigits: Number.isInteger(q.p.price) ? 0 : 2 }), w / 2, y0 + (lines.length - 1) * lh + ph);
    q.ink.material.map?.dispose(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; q.ink.material.map = t; q.ink.material.needsUpdate = !q.inked; q.inked = true; q.ink.visible = true;
  };

  /* ---------- one watch: the frame ---------- */
  const one = group(), F = group(one), mainMat = photoMat(), photo = new THREE.Mesh(new THREE.PlaneGeometry(3, 4), mainMat); F.add(photo);
  const o = BAND, tr = a => poly([[-a, 0], [a, 0], [a + o, o], [-a - o, o]]);
  const bars = [[tr(1.5), 0, 2, 0, 'barH'], [tr(1.5), 0, -2, Math.PI, 'barH'], [tr(2), -1.5, 0, Math.PI / 2, 'barV'], [tr(2), 1.5, 0, -Math.PI / 2, 'barV']].map(([s, x, y, r, m]) => { const g = group(F); add(g, extrude(s, 0.2, 0.026, -0.03, 4, 3).rotateZ(r).translate(x, y, 0), M[m]); return g; });
  // a fine lit line between metal and picture
  bars.forEach((g, i) => { const h = i < 2, s = i % 2 ? 1 : -1; add(g, new THREE.BoxGeometry(h ? 3 : 0.008, h ? 0.008 : 4, 0.03), M.line, h ? 0 : s * 1.496, h ? -s * 1.996 : 0, 0.012).castShadow = false; });
  const screwG = disc(0.034, 0, 0.022, 0.007, 40), slotG = new THREE.BoxGeometry(0.052, 0.008, 0.01);
  for (const [i, sx] of [[0, -1], [0, 1], [1, -1], [1, 1]]) { const s = add(bars[i], screwG, M.blued, sx * 1.42, (i ? -1 : 1) * (2 + BAND / 2), 0.166); const l = add(s, slotG, M.slot, 0, 0, 0.018); l.rotation.z = sx * 0.6 + i; }
  // rack on the frame edge, and the little gear that travels along it to the chosen thumbnail
  const slide = group(F), rackV = add(slide, rack(74, PM, 0.05, 0.1, 0.008, 0.02), M.rail), rackH = add(slide, rack(56, PM, 0.05, 0.1, 0.008, 0.02), M.rail);
  const pin = group(slide); const pinGear = add(pin, gear({ z: PZ, m: PM, t: 0.1, spokes: 0, bore: 0.03, bevel: 0.008, at: 0.03 }), M.steel); add(pin, ring(0.03, 0.062, 0.12, 0.15, 0.006, 48), M.polished); add(pin, disc(0.032, 0.1, 0.145, 0.012, 40), M.jewel);
  const armG = add(pin, extrude(rrect(0.24, 0.05, 0.024), 0.03, 0.008, -0.015, 8), M.polished, -0.13);
  const thumbG = (() => { const s = rrect(3.5, 4.5, 0.14); s.holes.push(new THREE.Path([[-1.5, -2], [-1.5, 2], [1.5, 2], [1.5, -2]].map(p => new THREE.Vector2(...p)))); return extrude(s, 0.3, 0.05, -0.1, 8, 2); })(), thumbL = (() => { const s = rrect(3.18, 4.18, 0.02); s.holes.push(new THREE.Path([[-1.5, -2], [-1.5, 2], [1.5, 2], [1.5, -2]].map(p => new THREE.Vector2(...p)))); return extrude(s, 0.06, 0.01, 0.17, 4, 1); })();
  const thumbs = [], tray = group(one);
  const thumb = i => { while (thumbs.length <= i) { const g = group(tray), mat = photoMat(); add(g, thumbG, M.barV); const l = add(g, thumbL, M.line); l.castShadow = false; const f = new THREE.Mesh(photo.geometry, mat); f.position.z = 0.02; g.add(f); thumbs.push({ g, mat, l, out: 0, x: 0, y: 0 }); } return thumbs[i]; };

  /* Price counter: number drums behind a plate */
  const digits = Math.max(5, ...items.map(p => String(Math.floor(p.price)).length)), step = 0.42, r = 0.64, counter = group(one), clip = [new THREE.Plane(new THREE.Vector3(0, 1, 0)), new THREE.Plane(new THREE.Vector3(0, -1, 0))];
  const D1 = M.drum.clone(), D2 = M.print.clone(); D1.clippingPlanes = D2.clippingPlanes = clip; D1.envMap = D2.envMap = env;
  const nums = []; for (let k = 0; k < 10; k++) nums.push(text(String(k), 0.36, 0.012, 0.002).translate(0, 0, r - 0.004).rotateX(k / FACES * TAU));
  const numGeo = merge(nums), drumGeo = disc(r, -0.19, 0.19, 0.012, 88).rotateY(Math.PI / 2), width = (digits + 1) * step, x0 = -width / 2 + step / 2, drums = [];
  for (let i = 0; i < digits; i++) { const d = group(counter); d.position.x = x0 + (i + 1) * step; add(d, drumGeo, D1).castShadow = false; add(d, numGeo, D2).castShadow = false; drums.push({ d, v: 10, t: 10 }); }
  const MW = width + 0.5, fr = rrect(MW, 0.66, 0.05), l = -width / 2 + step + 0.01, rr = width / 2 + 0.03; fr.holes.push(new THREE.Path([[l, -0.2], [l, 0.2], [rr, 0.2], [rr, -0.2]].map(p => new THREE.Vector2(...p))));
  add(counter, extrude(fr, 0.1, 0.025, r + 0.03, 12, 3), M.barH); add(counter, text('$', 0.36, 0.03, 0.005), M.blued, x0 + 0.03, 0, r + 0.125);
  const comma = add(counter, text(',', 0.3, 0.012, 0.002), M.print, x0 + (digits - 2.5) * step, -0.15, r + 0.02); comma.castShadow = false;

  /* What the frame is bolted to: a cut-open plate with rails, wheels turning in its window, clamps, and bridges into the movement */
  let L = null, wallKey = '', mountKey = '', base = [0, 0]; const mount = group(one), beams = [group(one), group(one), group(one)], works = [], shaft = group(one); let clamps = [], sideRack = null;
  const wipe = g => { g.traverse(o => { if (o !== g && o.geometry && !o.geometry.userData.keep) o.geometry.dispose(); }); g.clear(); };
  const pinG = gear({ z: 13, m: 1, t: 4, spokes: 5, rim: 1.1, hub: 1.3, bore: 0, bevel: 0.25, at: -2 }), pinJ = merge([ring(1, 1.7, 1.6, 2.6, 0.2, 48)]), pinK = jewelGeo(1, 0, 0, 1.8); for (const g of [pinG, pinJ, pinK]) g.userData.keep = true;
  const drivePin = group(one), driveGear = add(drivePin, pinG, M.steel); add(drivePin, pinJ, M.polished); add(drivePin, pinK, M.jewel);
  const buildMount = b => {
    const f = L.f, w = b.r - b.l, h = b.t - b.b, cx = (b.l + b.r) / 2, cy = (b.t + b.b) / 2, T = f * 0.2, Z = -f * 0.34, t = L.slots[0]; [mount, shaft, ...beams].forEach(wipe); works.length = 0; clamps = []; sideRack = null;
    const plate = rrect(w, h, f * 0.09), hole = (x0, x1, y0, y1, r) => { const g = rrect(x1 - x0, y1 - y0, r, THREE.Path), p = g.getPoints(10).map(q => new THREE.Vector2(q.x + (x0 + x1) / 2 - cx, q.y + (y0 + y1) / 2 - cy)).reverse(); plate.holes.push(new THREE.Path(p)); return merge([extrude((() => { const o = rrect(x1 - x0 + f * 0.05, y1 - y0 + f * 0.05, r + f * 0.025); o.holes.push(rrect(x1 - x0, y1 - y0, r, THREE.Path)); return o; })(), f * 0.03, f * 0.008, T, 10, 2)]).translate((x0 + x1) / 2 - cx, (y0 + y1) / 2 - cy, 0); };
    const lips = [], rods = []; let win = null;
    if (t) {
      const m = f * 0.13; win = L.side ? [b.l + m, L.fx - f * (RACK_X + PR + 0.2), b.b + m, b.t - m] : [b.l + m, b.r - m, t.y - t.s * 1.75, t.y + t.s * 1.75]; lips.push(hole(...win, f * 0.06));
      // rails the thumbnails ride on
      const len = (L.side ? win[3] - win[2] : win[1] - win[0]) + f * 0.12; for (const k of [-0.62, 0.62]) { const g = new THREE.CylinderGeometry(f * 0.02, f * 0.02, len, 20); L.side ? g.translate(t.x + k * t.s * 1.5 - cx, (win[2] + win[3]) / 2 - cy, T * 0.5) : g.rotateZ(Math.PI / 2).translate((win[0] + win[1]) / 2 - cx, t.y + k * t.s * 1.7 - cy, T * 0.5); rods.push(g); }
      // a run of meshed wheels in the window
      const along = L.side ? win[3] - win[2] : win[1] - win[0], zs = [36, 26, 36, 26, 36].slice(0, L.side ? 5 : 4), sum = zs.reduce((a, z, i) => a + (i ? z : z / 2) + (i < zs.length - 1 ? 0 : -z / 2), 0), md = along / sum * 0.98, off = L.side ? (win[1] - win[0]) * 0.16 : 0; let x = L.side ? (win[0] + win[1]) / 2 - off : win[0] + zs[0] / 2 * md * 0.4, y = L.side ? win[3] - zs[0] / 2 * md * 0.35 : t.y;
      zs.forEach((z, i) => { if (i) { const d = (zs[i - 1] + z) / 2 * md, dx = L.side ? (i % 2 ? 2 : -2) * off : Math.sqrt(d * d - 0), dy = L.side ? -Math.sqrt(Math.max(0, d * d - dx * dx)) : 0; x += dx; y += dy; } const g = group(mount); g.position.set(x - cx, y - cy, -f * 0.1); add(g, gear({ z, m: md, t: f * 0.07, spokes: 5, rim: 2.2, hub: f * 0.07, bore: 0, bevel: f * 0.01, seg: 18 }), i % 2 ? M.deep : M.steel); add(g, chatonGeo(f * 0.05, 0, 0, f * 0.07), M.polished); add(g, jewelGeo(f * 0.05, 0, 0, f * 0.075), M.jewel); works.push({ g, z, phi: i ? Math.atan2(y - works[i - 1].y, x - works[i - 1].x) : 0, x, y }); });
    }
    add(mount, extrude(plate, T, f * 0.03, 0, 12, 3), M.block); if (lips.length) add(mount, merge(lips), M.polished); if (rods.length) add(mount, merge(rods), M.polished);
    mount.userData = { x: cx, y: cy, w, h, z: Z };
    // clamps hold the plate down, each under one blued screw
    for (const [sx, sy] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) { const g = group(mount), a = Math.atan2(sy, sx), s = f * 0.13; g.position.set(sx * (w / 2 + f * 0.02), sy * (h / 2 + f * 0.02), T - f * 0.02); add(g, extrude(arm(curve([-s * 1.5, 0], [0, 0]), k => s * (0.62 + 0.38 * k), 24), f * 0.07, f * 0.016, 0), M.polished); add(g, ring(s * 0.62, s * 0.74, f * 0.06, f * 0.085, f * 0.005, 48), M.slot); add(g, headG.clone().scale(s * 0.6, s * 0.6, s * 0.5), M.blued, 0, 0, f * 0.05); clamps.push({ g, a }); }
    // toothed bar on the right edge, driven by the wheel that also drives the details panel
    if (L.pin) { const m = 13 / Math.PI * L.u, n = Math.floor(h * 0.9 / (Math.PI * m) / 2) * 2; sideRack = add(mount, rack(n, m, 7 * L.u, f * 0.12, f * 0.012, 0).rotateZ(-Math.PI / 2), M.rail, L.pin.x - 6.5 * m - cx, 0, T * 0.35); drivePin.scale.setScalar(m); }
    // price counter is driven by a shaft from the wheels in the window
    if (win && L.side && L.m.s) { const x0 = win[1] + f * 0.03, x1 = L.m.x - MW / 2 * L.m.s + f * 0.02, r0 = f * 0.035, sd = g => g.rotateY(Math.PI / 2); shaft.userData = { at: [x0, L.m.y] }; if (x1 - x0 > f * 0.2) { const mid = (x1 - x0) / 2; add(shaft, sd(disc(r0, -f * 0.12, x1 - x0, 0.004, 32)), M.polished); const cog = add(shaft, merge([sd(gear({ z: 22, m: f * 0.0125, t: f * 0.07, spokes: 0, bore: 0, bevel: f * 0.006, at: mid - f * 0.035 })), sd(gear({ z: 14, m: f * 0.0125, t: f * 0.1, spokes: 0, bore: 0, bevel: f * 0.006, at: -f * 0.1 }))]), M.steel); shaft.userData.cog = cog; for (const x of [mid - f * 0.14, mid + f * 0.14]) { add(shaft, extrude(rrect(f * 0.07, f * 0.2, f * 0.02), f * 0.13, f * 0.01, -f * 0.08, 8, 2), M.polished, x); } } }
    // Geneva striped bridges run from under the plate to the rim of the movement
    const X = L.span / 2 + 1.6, Y = 5, arms = [[[-X, b.b + h * 0.2], [b.l - f * 0.2, b.b + h * 0.12], [cx, cy - f * 0.6], [-1, 0]], [[X, b.t - h * 0.02], [b.r + f * 1.6, b.t + h * 0.03], [cx, cy + f * 0.9], [1, 0]], [[b.r + f * 2.4, -Y], [b.r + f * 0.5, b.b - f * 0.1], [cx + f * 0.4, cy - f * 1.2], [0, -1]]];
    arms.forEach(([p, q, e, out], i) => { const c = curve(p, q, e), g = beams[i]; g.userData.out = out; const sc = [], jw = [], cp = []; add(g, extrude(arm(c, k => f * (0.5 - 0.1 * Math.sin(k * Math.PI))), f * 0.16, f * 0.035, 0, 60, 3), M.bridge); for (const k of [0.14, 0.27, 0.4]) { const v = c.getPoint(k), n = c.getTangent(k), s = f * 0.25; if (k === 0.27) { jw.push(jewelGeo(f * 0.075, v.x, v.y, f * 0.165)); cp.push(chatonGeo(f * 0.075, v.x, v.y, f * 0.16)); } else sc.push(headG.clone().rotateZ(k * 9).scale(f * 0.07, f * 0.07, f * 0.07).translate(v.x - n.y * s, v.y + n.x * s, f * 0.14)); } add(g, merge(sc), M.blued); add(g, merge(jw), M.jewel); add(g, merge(cp), M.polished); });
  };

  /* Page layout in, metal positions out. All sizes in CSS pixels. */
  const layout = n => {
    L = n; L.u = 2 * Math.tan(FOV * Math.PI / 360) * DIST / L.H; const u = L.u, wx = x => (x - L.W / 2) * u, wy = y => (L.H / 2 - y) * u; L.wy = wy;
    L.span = L.W * u; L.cells = L.discs.map(d => ({ x: wx(d.x), y: d.y, s: d.d * u / DISC })); const s = L.cells[0]?.s || 1, rows = [];
    L.cells.forEach((c, i) => { let q = rows.find(k => Math.abs(k.y - c.y) < 4); if (!q) rows.push(q = { y: c.y, n: 0, dir: rows.length % 2 ? -1 : 1, xs: [] }); c.row = rows.indexOf(q); c.col = q.n++; q.xs.push(c.x); }); L.rows = rows; L.s = s;
    const wk = [L.W, L.H, L.lab.w, L.lab.h, L.lab.dpr, L.lab.font, s].join();
    if (wk !== wallKey) {
      wallKey = wk; common = 0; const w = (L.lab.w - 8) * u / s, h = L.lab.h * u / s; [G.board, G.rimB, G.inB, G.pins].forEach(g => g?.dispose()); L.bh = 0;
      G.board = rack(170, MOD, h + 0.16, 0.2, 0.02, -0.14).rotateZ(Math.PI); const o = rrect(w, h, 0.09); o.holes.push(rrect(w - 0.09, h - 0.09, 0.05, THREE.Path)); G.rimB = extrude(o, 0.05, 0.014, 0.045, 10, 2); G.inB = extrude(rrect(w - 0.07, h - 0.07, 0.05), 0.02, 0.004, 0.05, 8, 1); G.pins = merge([-1, 1].map(k => headG.clone().rotateZ(k * 0.7).scale(0.062, 0.062, 0.06).translate(k * (w / 2 - 0.17), 0, 0.066)));
      planets.forEach(q => { q.rim.geometry = G.rimB; q.inlay.geometry = G.inB; q.pins.geometry = G.pins; q.ink.visible = false; q.inked && (q.stale = true); }); boards.forEach(k => { k.geometry = G.board; });
    }
    L.by = L.lab.dy * u; L.bt = L.by + (L.lab.h * u / 2 + (0.08 + 1.25 * MOD) * s); // label centre and tooth line, below the gear centre
    while (racks.length < rows.length) { racks.push(add(wall, G.rack, M.rail)); boards.push(add(wall, G.board, M.board)); } [racks, boards].forEach(l => l.forEach((k, i) => { k.visible = i < rows.length; }));
    // small wheels under each board, where the row below leaves room
    const step = rows[0]?.n > 1 ? Math.abs(rows[0].xs[1] - rows[0].xs[0]) : L.span / 2; L.idle = [];
    rows.forEach((q, i) => { const xs = [q.xs[0] - step / 2, ...q.xs.map(x => x + step / 2)]; for (const x of xs) if (Math.abs(x) < L.span / 2 + 0.3 && !(rows[i + 1]?.xs.some(k => Math.abs(k - x) < 2.65 * s))) L.idle.push({ x, row: i }); });
    while (idlers.length < L.idle.length) { const g = group(wall), w = add(g, idlerG, M.steel); add(g, idlerJ[0], M.polished); add(g, idlerJ[1], M.jewel); idlers.push({ g, w }); }
    L.f = L.frame.w * u / 3; L.fx = wx(L.frame.x); L.fy = wy(L.frame.y); L.slots = L.thumbs.map(t => ({ x: wx(t.x), y: wy(t.y), s: t.w * u / 3.5 })); L.m = { x: wx(L.meter.x), y: wy(L.meter.y), s: L.meter.w * u / MW }; L.pin = L.pinion ? { x: wx(L.pinion.x), y: wy(L.pinion.y) } : null;
    // the plate that carries everything
    const e = L.f * 0.2, t = L.slots[0], hw = L.f * (1.5 + BAND), hh = L.f * (2 + BAND), b = { l: L.fx - hw - e, r: L.fx + hw + e, t: L.fy + hh + e, b: (L.m.s ? Math.min(L.fy - hh, L.m.y - L.m.s * 0.4) : L.fy - hh) - e };
    if (t) { if (L.side) b.l = t.x - t.s * 1.75 - e * 1.3; else { b.b = Math.min(b.b, t.y - t.s * 2.25 - e); b.l = Math.min(b.l, t.x - t.s * 1.75 - e); b.r = Math.max(b.r, L.slots.at(-1).x + t.s * 1.75 + e); } }
    if (L.pin) b.r = Math.max(L.fx + hw + L.f * 0.03, L.pin.x - 38 * u);
    const mk = [b.l - L.fx, b.r - L.fx, b.t - L.fy, b.b - L.fy, L.f, L.span, L.slots.length, t && t.x - L.fx, t && t.y - L.fy, L.m.x - L.fx, L.m.y - L.fy, !!L.pin, L.m.s].map(v => typeof v === 'number' ? v.toFixed(2) : v).join(); if (mk !== mountKey) { mountKey = mk; buildMount(b); base = [L.fx, L.fy]; } L.ox = L.fx - base[0]; L.oy = L.fy - base[1]; // same shape, only moved: no rebuild
    rackV.visible = L.side; rackH.visible = !L.side; rackV.rotation.z = Math.PI / 2; rackV.position.x = -RACK_X; rackH.rotation.z = Math.PI; rackH.position.y = -(RACK_X + 0.5);
    pin.rotation.z = L.side ? 0 : Math.PI / 2;
    // the movement turns on its side for tall screens
    L.tall = L.W < L.H * 0.85; L.ms = L.tall ? Math.max(0.74, 8.2 / 13.2 * 1.1) : Math.max(1.16, L.span / 11.2 * 1.16);
  };

  /* Which picture is in the frame */
  const V = { i: -1, k: 0, n: 0, t: 0, a: null, b: null, wait: null, hold: 0, first: 0, shots: [] };
  const put = (which, shot) => { const e = pic(shot.src); mainMat.uniforms[which].value = full(e); rect(mainMat.uniforms['r' + which].value, e, shot.crop, 0.75); };
  const firstOf = (k, n) => clamp(k - 2, 0, Math.max(0, n - SLOTS));
  const show = (i, k, instant) => {
    const from = V.b || V.a, same = i === V.i, back = same ? k < V.k : i < V.i; if (same && k === V.k && !instant) return;
    if (!same) { V.fresh = V.shots.length ? (instant ? 2 : 1) : 2; V.next = shotsOf(items[i]); setPrice(items[i].price); }
    V.i = i; V.k = k; const shot = (V.next || V.shots)[k];
    if (instant || !from) { V.a = shot; V.b = null; V.t = 0; } else { V.a = from; V.b = shot; V.t = 0; const d = mainMat.uniforms.dir.value; same && L?.side ? d.set(0, back ? 1 : -1) : d.set(back ? -1 : 1, 0); }
  };
  const setPrice = v => { const s = String(Math.floor(v)).padStart(digits, ' '); comma.visible = v >= 1000; drums.forEach((d, i) => { d.t = s[i] === ' ' ? 10 : +s[i]; }); };

  const S = { pin: null, open: 0, a: 0 };
  /* d: 0 all watches .. 1 one watch.  roll: seconds since the gears started rolling in. */
  const update = ({ d, roll, sel, scroll, hover, dt, t, calm, look, open }) => {
    if (!L) return; const idle = calm ? 0 : t, D = L.span + 3 * L.s * 2, seg = (a, b) => ease(clamp((d - a) / (b - a)));
    key.position.set(-5 + look[0] * 5, 8 - look[1] * 4, 12); const deep = seg(0, 0.8); S.open = calm ? +open : damp(S.open, +open, 5, dt); S.a = idle * 0.05 + scroll * 0.0022 + d * 1.1 + (S.turn || 0);
    const ms = L.ms * (1 + deep * 0.1); back.scale.setScalar(ms); back.rotation.z = L.tall ? Math.PI / 2 : 0; back.position.set(-look[0] * 0.35 + (L.tall ? 0 : deep * L.span * 0.045), look[1] * 0.25 + (L.tall ? 0 : -deep * 0.35), -2.7); mv.update(S.a, t, calm);

    /* gears */
    wall.visible = d < 0.75 || roll < 0; const exit = clamp(d / 0.44) ** 2, cur = L.cells[sel], drift = q => (idle * 0.035 + scroll * L.u / L.s * 0.35) * q;
    L.rows.forEach((q, i) => { const u = calm ? 1 : 1 - (1 - clamp((roll - Math.min(i, 2) * 0.16) / 1.1)) ** 4; q.shift = q.dir * ((1 - u) + exit) * D * 1.4; const ub = calm ? 1 : 1 - (1 - clamp((roll - 0.35 - Math.min(i, 2) * 0.16) / 1.5)) ** 4; q.slide = -q.dir * ((1 - ub) + exit) * D * 1.4; q.rx = q.shift / L.s + drift(q.dir); const y = L.wy(q.y - scroll), k = racks[i]; k.visible = Math.abs(y) < 5 && Math.abs(q.shift) < D * 1.35; k.position.set(q.shift + (drift(q.dir) % PITCH) * L.s, y - RP * L.s, 0); k.scale.setScalar(L.s);
      const w = boards[i]; w.visible = Math.abs(y) < 6 && Math.abs(q.slide) < D * 1.35; w.position.set(q.slide, y - L.bt, 0); w.scale.setScalar(L.s); });
    idlers.forEach((k, i) => { const o = L.idle[i], q = o && L.rows[o.row], y = o && L.wy(q.y - scroll); k.g.visible = !!o && Math.abs(y) < 6 && exit < 0.98; if (!k.g.visible) return; const rr = 0.6 * L.s; k.g.position.set(o.x, y - L.bt - rr, -0.12 * L.s); k.g.scale.setScalar(L.s * (1 - exit)); k.w.rotation.z = Math.PI / 2 - (q.slide - o.x) / rr; });
    planets.forEach((q, i) => {
      const c = L.cells[i], w = L.rows[c.row], y = L.wy(c.y - scroll), chosen = i === sel && d > 0;
      const order = w.dir > 0 ? c.col : w.n - 1 - c.col, u = calm ? 1 : 1 - (1 - clamp((roll - 0.1 - Math.min(c.row, 2) * 0.16 - order * 0.1) / 1.35)) ** 4;
      const way = c.row === cur.row ? Math.sign(c.col - cur.col) : w.dir, x = c.x + (chosen ? 0 : w.dir * (1 - u) * D + way * exit * D);
      const ty = y - L.by, on = hover === i && !d; q.tag.visible = Math.abs(ty) < 4.6 && Math.abs(c.x + w.slide) < L.span / 2 + 2.4 * L.s;
      if (q.tag.visible) { if (!q.inked || q.stale) { if (!common) common = Math.max(14, Math.min(...planets.map(k => ink(k, 0)))); q.stale = false; ink(q); } q.tag.position.set(c.x + w.slide, ty, 0); q.tag.scale.setScalar(L.s); if (on !== q.lit) { q.lit = on; q.rim.material = on ? M.line : M.polished; }
        // cancel the perspective so one texture pixel lands on one screen pixel
        const zt = 0.085, k = (DIST - zt * L.s) / DIST, u = L.u / L.s, px = Math.round(L.lab.x[i] - L.lab.w / 2) + L.lab.w / 2 - L.lab.x[i]; q.ink.scale.set(L.lab.w * u * k, L.lab.h * u * k, 1); q.ink.position.set((q.tag.position.x * (k - 1)) / L.s + px * u, (ty * (k - 1)) / L.s, zt); }
      q.g.visible = chosen ? d < 0.6 : Math.abs(y) < 5.2 && Math.abs(x) < L.span / 2 + 2.2 * L.s; if (!q.g.visible) { if (!chosen) q.open = d ? 1 : 0; return; }
      const e = pic(q.p.image); if (e.ready && q.mat.uniforms.A.value !== e.small) { q.mat.uniforms.A.value = e.small; rect(q.mat.uniforms.rA.value, e, null, 1); }
      const arrived = u > 0.93 && e.ready ? 1 : 0; q.open = calm || d ? 1 : damp(q.open, arrived, 5, dt); setIris(q, ease(clamp(q.open * 1.02)));
      q.hover = damp(q.hover, hover === i && !d ? 1 : 0, 9, dt); q.mat.uniforms.lum.value = lerp(0.86, 1, chosen ? 1 : q.hover);
      q.teeth.rotation.z = -Math.PI / 2 - (x / L.s - w.rx) / RP; q.core.visible = !chosen;
      if (chosen) { const m = seg(0, 0.5), sc = c.s * Math.exp(Math.log(9.5 / c.s) * clamp(d / 0.6) ** 1.6); q.g.position.set(lerp(c.x, L.fx, m), lerp(y, L.fy, m), 0.02 + d * 2); q.g.scale.setScalar(sc); q.teeth.rotation.z -= d * 2.2; }
      else { q.g.position.set(x, y, q.hover * 0.12); q.g.scale.setScalar(c.s * (1 + q.hover * 0.035)); }
    });

    /* frame: grows out of the gear, then the metal closes around it */
    one.visible = d > 0; if (!d) { V.fresh = 2; }
    else {
      const m = seg(0, 0.5), y0 = L.wy(cur.y - scroll), sc = lerp(cur.s * 2.76 / 3, L.f, m); F.position.set(lerp(cur.x, L.fx, m), lerp(y0, L.fy, m), 0.01 + 0.14 * Math.min(1, d * 14) * (1 - seg(0.3, 0.5))); F.scale.setScalar(sc);
      const rs = cur.s * Math.exp(Math.log(9.5 / cur.s) * clamp(d / 0.6) ** 1.6); mainMat.uniforms.rad.value = d > 0.6 ? 99 : 1.36 * rs / sc;
      const c = 1 - seg(0.34, 0.74); [[0, 1], [0, -1], [-1, 0], [1, 0]].forEach(([x, y], i) => { bars[i].position.set(-x * c * BAND * 1.4, -y * c * BAND * 1.4, -0.34 * Math.min(1, c * 2.5)); bars[i].scale.set(x ? 1 : 1 - c * 0.12, x ? 1 - c * 0.1 : 1, 1); bars[i].visible = c < 0.995; });
      const bk = seg(0.38, 0.78), b = mount.userData; mount.visible = bk > 0; mount.position.set(lerp(L.fx, b.x + L.ox, bk), lerp(L.fy, b.y + L.oy, bk), b.z); mount.scale.set(lerp(2.9 * L.f / b.w, 1, bk), lerp(3.9 * L.f / b.h, 1, bk), 1);
      beams.forEach((g, i) => { const k = 1 - seg(0.3 + i * 0.05, 0.72 + i * 0.05); g.visible = k < 0.99; g.position.set(g.userData.out[0] * k * L.span * 0.8 + L.ox, g.userData.out[1] * k * 6 + L.oy, b.z - L.f * 0.42); });
      clamps.forEach(({ g, a }, i) => { const k = seg(0.7 + i * 0.03, 0.86 + i * 0.03); g.visible = k > 0.01; g.rotation.z = a + (1 - k) * 2.2; g.scale.setScalar(Math.max(k, 0.01)); });
      const wa = idle * 0.12 + (S.pin || 0) * 1.6 + d * 2 + S.open; let za = 0; works.forEach((q, i) => { za = i ? meshAngle(works[i - 1].z, q.z, za, q.phi) : wa; q.g.rotation.z = za; });
      const dv = seg(0.66, 0.9), th = -S.open * 4.4 - d * 3; S.roll = (7.5 - th * 169 / TAU) % 13; /* keeps the panel's 13px teeth in step with this wheel */ drivePin.visible = !!L.pin && dv > 0.01; if (L.pin) { S.py = S.py === undefined || calm || d < 0.7 ? L.pin.y : damp(S.py, L.pin.y, 9, dt); drivePin.position.set(L.pin.x, S.py, b.z + L.f * 0.14 + (1 - dv) * -0.8); driveGear.rotation.z = Math.PI + th; if (sideRack) { const m = drivePin.scale.x, p = Math.PI * m; sideRack.position.y = ((S.py - b.y - L.oy - 6.5 * m * th) % p + p) % p; } }
      shaft.visible = d > 0.86; if (shaft.userData.at) shaft.position.set(shaft.userData.at[0] + L.ox, shaft.userData.at[1] + L.oy, -L.f * 0.06); if (shaft.userData.cog) shaft.userData.cog.rotation.x = S.spin || 0;
      const rk = seg(0.6, 0.86); slide.visible = rk > 0.01; slide.position.set(L.side ? (1 - rk) * 0.5 : 0, L.side ? 0 : (1 - rk) * 0.5, -0.2 * (1 - seg(0.8, 0.88)));
      const mt = seg(0.58, 0.92); counter.visible = mt > 0.01 && L.m.s > 0; counter.position.set(L.m.x, lerp(L.fy - 1.6 * L.f, L.m.y, mt), -r * L.m.s - 0.17 * L.f * (1 - seg(0.84, 0.94))); counter.scale.setScalar(L.m.s); clip[0].constant = -(counter.position.y - 0.185 * L.m.s); clip[1].constant = counter.position.y + 0.185 * L.m.s;
      // tray moves only once the next picture has arrived
      if (V.a) put('A', V.a); if (V.b) { put('B', V.b); if (pic(V.b.src).ready) V.t = calm ? 1 : Math.min(1, V.t + dt / 0.62); if (V.t >= 1) { V.a = V.b; V.b = null; V.t = 0; put('A', V.a); } } mainMat.uniforms.t.value = ease(V.t);
      // thumbnails tuck in behind the frame, change, and come out again
      const want = d > 0.7 && V.fresh !== 1 ? 1 : 0; let most = 0; thumbs.forEach(q => { most = Math.max(most, q.out); });
      if (V.fresh && V.next && (V.fresh === 2 || most < 0.04 || calm)) { V.shots = V.next; V.next = null; V.fresh = 0; thumbs.forEach(q => { q.out = 0; q.fresh = true; }); S.pin = null; }
      if (V.fresh === 2) V.fresh = 0;
      const n = V.shots.length, k = Math.min(V.k, n - 1), first = V.first = firstOf(k, n); for (let i = 0; i < n; i++) thumb(i);
      const s0 = L.slots[0]; thumbs.forEach((q, i) => {
        const j = i - first, here = i < n && j >= 0 && j < L.slots.length, p = L.slots[clamp(j, 0, L.slots.length - 1)]; if (!p) { q.g.visible = false; return; }
        if (q.fresh) { q.x = p.x; q.y = p.y; q.fresh = false; } q.x = calm ? p.x : damp(q.x, p.x, 9, dt); q.y = calm ? p.y : damp(q.y, p.y, 9, dt);
        const go = here && want && d > 0.72 + Math.max(0, j) * 0.04 ? 1 : 0; q.out = calm ? go : damp(q.out, go, go ? 6.5 : 13, dt); q.g.visible = i < n && q.out > 0.015; if (!q.g.visible) return;
        const sh = V.shots[i], e = pic(sh.src); if (e.ready && q.src !== sh) { q.mat.uniforms.A.value = e.small; rect(q.mat.uniforms.rA.value, e, sh.crop, 0.75); q.src = sh; }
        const on = i === k; q.lum = damp(q.lum ?? 0.6, on ? 1 : 0.68, 8, dt); q.mat.uniforms.lum.value = q.lum; q.l.visible = on;
        const ox = L.side ? L.fx - L.f * 0.9 : q.x, oy = L.side ? q.y : L.fy - L.f * 1.4; q.g.position.set(lerp(ox, q.x, q.out), lerp(oy, q.y, q.out), -0.09 * L.f); q.g.scale.setScalar(p.s);
      });
      const p = L.slots[clamp(k - first, 0, L.slots.length - 1)]; if (p) { const g = L.side ? (p.y - L.fy) / L.f : (p.x - L.fx) / L.f; S.pin = S.pin === null || calm ? g : damp(S.pin, g, 6.5, dt); L.side ? pin.position.set(-RACK_X - PR, S.pin, 0) : pin.position.set(S.pin, -(RACK_X + 0.5) - PR, 0); pinGear.rotation.z = (L.side ? S.pin / PR : -S.pin / PR - Math.PI / 2) ; }
    }
    drums.forEach((q, i) => { let e = q.t - q.v; if (Math.abs(e) > FACES / 2) e -= Math.sign(e) * FACES; if (d < 0.7 && !calm) e = 0; const k = calm ? 1 : 1 - Math.exp(-dt * (3.4 + i * 0.8)); if (i === digits - 2) S.spin = (S.spin || 0) - e * k * 2.4; q.v = (q.v + e * k + FACES) % FACES; q.d.rotation.x = -q.v / FACES * TAU; });
  };
  // Send the full photo to the graphics card early, so opening a watch does not stutter.
  const ready = i => { if (items[i]) full(pic(items[i].image)); };
  return { scene, planets, update, ready, layout, show, state: V, firstOf, get L() { return L; }, pin: S };
}
