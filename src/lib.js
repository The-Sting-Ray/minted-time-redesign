// Shared geometry and material helpers. Everything is real geometry or a shader, so it stays sharp at any zoom.
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { Font } from 'three/addons/loaders/FontLoader.js';
import jost from './jost.json';

export const TAU = Math.PI * 2;
export const font = new Font(jost);
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = t => t * t * t * (t * (t * 6 - 15) + 10);
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));

export const merge = list => {
  const g = mergeGeometries(list.map(x => { const n = x.index ? x.toNonIndexed() : x; for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal') n.deleteAttribute(k); n.clearGroups(); return n; }));
  g.clearGroups(); return g;
};
export const mesh = (geo, mat, { cast = true, receive = true } = {}) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = receive; return m; };

// Solid of revolution around z from a closed [radius, z] outline.
export const lathe = (pts, seg = 192, crease = 0.35) => {
  let a = 0; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; a += p[0] * q[1] - q[0] * p[1]; });
  if (a < 0) pts = [...pts].reverse();
  const g = new THREE.LatheGeometry([...pts, pts[0]].map(p => new THREE.Vector2(Math.max(p[0], 1e-5), p[1])), seg);
  g.rotateX(Math.PI / 2); g.deleteAttribute('uv');
  return toCreasedNormals(g, crease);
};
export const ring = (r0, r1, z0, z1, c = 0.01, seg = 192) => lathe([[r0 + c, z0], [r1 - c, z0], [r1, z0 + c], [r1, z1 - c], [r1 - c, z1], [r0 + c, z1], [r0, z1 - c], [r0, z0 + c]], seg);
export const disc = (r, z0, z1, c = 0.01, seg = 96) => lathe([[0, z0], [r - c, z0], [r, z0 + c], [r, z1 - c], [r - c, z1], [0, z1]], seg);

export const extrude = (shape, depth, bevel = 0.01, z = 0, curveSegments = 24, steps = 2) => {
  const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(depth - bevel * 2, 1e-4), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: steps, curveSegments });
  g.translate(0, 0, z + bevel); g.deleteAttribute('uv'); return g;
};
const poly = pts => pts.map(p => new THREE.Vector2(p[0], p[1]));
export const at = (r, a) => [Math.cos(a) * r, Math.sin(a) * r];

// Window between two spokes, with rounded corners.
export const sector = (r0, r1, a0, a1, c = 0.02) => {
  const s = new THREE.Path(), d0 = c / r0, d1 = c / r1;
  s.moveTo(...at(r1, a0 + d1)); s.absarc(0, 0, r1, a0 + d1, a1 - d1, false);
  s.quadraticCurveTo(...at(r1, a1), ...at(r1 - c, a1)); s.lineTo(...at(r0 + c, a1));
  s.quadraticCurveTo(...at(r0, a1), ...at(r0, a1 - d0)); s.absarc(0, 0, r0, a1 - d0, a0 + d0, true);
  s.quadraticCurveTo(...at(r0, a0), ...at(r0 + c, a0)); s.lineTo(...at(r1 - c, a0));
  s.quadraticCurveTo(...at(r1, a0), ...at(r1, a0 + d1));
  return s;
};

// Watch-style wheel: rounded teeth, spokes, hub. Tooth 0 is centred on angle 0.
export const gear = ({ z, m, t = 0.045, spokes = 5, rim = 2.6, hub = 0.09, bore = 0.02, hole = 0, bevel = 0.006, at: z0 = 0, twist = 0, spokeW = 0, seg = 40 }) => {
  const rp = z * m / 2, ra = rp + m * 0.95, rf = rp - m * 1.2, pts = [], p = TAU / z;
  for (let i = 0; i < z; i++) {
    const a = i * p;
    for (const [r, k] of [[rf, -0.5], [rf, -0.3], [rf + m * 0.35, -0.255], [rp, -0.225], [rp + m * 0.55, -0.14], [ra, -0.05], [ra, 0.05], [rp + m * 0.55, 0.14], [rp, 0.225], [rf + m * 0.35, 0.255], [rf, 0.3]]) pts.push(at(r, a + k * p));
  }
  const s = new THREE.Shape(poly(pts)), inner = rf - m * rim;
  if (hole) s.holes.push(new THREE.Path().absarc(0, 0, hole, 0, TAU, true));
  else {
    if (spokes && inner - hub > 0.06) for (let i = 0; i < spokes; i++) {
      const w = spokeW || Math.min(0.32, 0.045 / inner * 1.4), a0 = i / spokes * TAU + w + twist, a1 = (i + 1) / spokes * TAU - w + twist;
      s.holes.push(sector(hub * 1.6, inner, a0, a1, Math.min(0.03, (inner - hub * 1.6) * 0.25)));
    }
    if (bore) s.holes.push(new THREE.Path().absarc(0, 0, bore, 0, TAU, true));
  }
  return toCreasedNormals(extrude(s, t, bevel, z0, seg, 1), 0.3);
};
// Angle that makes wheel b mesh with wheel a, when b sits in direction phi from a.
export const meshAngle = (za, zb, angA, phi) => -(za / zb) * (angA - phi) + phi + Math.PI + Math.PI / zb;

// Plate that follows a curve; width is a function of 0..1. Ends are round.
export const arm = (curve, width, n = 60) => {
  const L = [], R = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, p = curve.getPoint(t), d = curve.getTangent(t), w = width(t);
    L.push([p.x - d.y * w, p.y + d.x * w]); R.unshift([p.x + d.y * w, p.y - d.x * w]);
  }
  const cap = (t, sgn) => { const p = curve.getPoint(t), d = curve.getTangent(t), w = width(t), a = Math.atan2(d.y, d.x) + sgn * Math.PI / 2, o = []; for (let i = 1; i < 16; i++) { const q = at(w, a - i / 16 * Math.PI); o.push([p.x + q[0], p.y + q[1]]); } return o; };
  return new THREE.Shape(poly([...L, ...cap(1, 1), ...R, ...cap(0, -1)]));
};

export const text = (str, size, depth = 0.01, bevel = 0.002) => {
  const g = extrude(font.generateShapes(str, size), depth, bevel, 0, 8, 1); g.computeBoundingBox();
  const b = g.boundingBox; g.translate(-(b.min.x + b.max.x) / 2, -(b.min.y + b.max.y) / 2, 0); return g;
};
// Letters around a circle. mid is the centre angle; flip reads from below.
export const arcText = (str, size, radius, mid, { depth = 0.01, bevel = 0.0015, space = 0.08, flip = false } = {}) => {
  const adv = [...str].map(c => (font.data.glyphs[c].ha / font.data.resolution + space) * size), total = adv.reduce((a, b) => a + b, 0), out = [];
  let x = -total / 2;
  [...str].forEach((c, i) => {
    const mx = x + adv[i] / 2; x += adv[i]; if (c === ' ') return;
    const g = extrude(font.generateShapes(c, size), depth, bevel, 0, 6, 1); g.translate(-(adv[i] - space * size) / 2, -size * 0.35, 0);
    const a = flip ? mid + mx / radius : mid - mx / radius;
    g.rotateZ(flip ? a + Math.PI / 2 : a - Math.PI / 2); g.translate(...at(radius, a), 0); out.push(g);
  });
  return merge(out);
};

const PRELUDE = `
varying vec3 vOP; varying vec3 vON; uniform mat3 normalMatrix;
float h1(float n){return fract(sin(n*127.1)*43758.5453);}
float n1(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h1(i),h1(i+1.),f)*2.-1.;}
float streak(float x){float s=0.,a=.6;for(int i=0;i<4;i++){float w=fwidth(x);s+=n1(x)*a*(1.-smoothstep(.25,.9,w));x=x*2.7+11.;a*=.75;}return s;}
`;
const GRAIN = {
  radial: 'vec2 q=vOP.xy; g=vec3(normalize(q+1e-6),0.); sx=atan(q.y,q.x)*90.;',
  circular: 'vec2 q=vOP.xy; g=vec3(normalize(vec2(-q.y,q.x)+1e-6),0.); sx=length(q)*FREQ;',
  linear: 'g=vec3(DIR,0.); sx=dot(vOP.xy,vec2(-DIR.y,DIR.x))*FREQ;',
  // Geneva stripes: shallow parallel waves over a fine brush.
  geneva: 'g=vec3(DIR,0.); vec2 dn=vec2(-DIR.y,DIR.x); float u=dot(vOP.xy,dn)/SCALE; float f=fract(u)-.5; tilt=vec3(dn*f*.62,0.); sx=dot(vOP.xy,dn)*FREQ;',
  // Perlage: overlapping rows of small circular spots.
  perlage: 'vec2 p=vOP.xy/SCALE; vec2 ic=floor(vec2(p.x,p.y/.86)); float best=-1e9; vec2 d=vec2(1.,0.); for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 c=ic+vec2(float(i),float(j)); vec2 cc=vec2(c.x+.5*mod(c.y,2.),c.y*.86); vec2 e=p-cc; float o=c.y*1000.+c.x; if(dot(e,e)<.5&&o>best){best=o;d=e;}} g=vec3(normalize(vec2(-d.y,d.x)+1e-5),0.); sx=length(d)*14.; tilt=vec3(d*.12,0.);',
};
// Adds a metal finish in the shader. `edge` recolours the polished bevels.
export const finish = (mat, { type, dir = 0, scale = 0.2, freq = 160, aniso = 0.6, grain = 0.05, edge = null, edgeRough = 0.12 }) => {
  const v = x => x.toFixed(4), D = `vec2(${v(Math.cos(dir))},${v(Math.sin(dir))})`;
  const body = GRAIN[type].replaceAll('DIR', D).replaceAll('SCALE', v(scale)).replaceAll('FREQ', v(freq));
  const e = edge === null ? null : new THREE.Color(edge);
  mat.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP; varying vec3 vON;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP=position; vON=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + PRELUDE)
      .replace('#include <color_fragment>', `#include <color_fragment>\nfloat face=smoothstep(.93,.99,abs(normalize(vON).z));${e ? `diffuseColor.rgb=mix(vec3(${v(e.r)},${v(e.g)},${v(e.b)}),diffuseColor.rgb,face);` : ''}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor=mix(${v(edgeRough)},roughnessFactor,face);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ vec3 g=vec3(1.,0.,0.),tilt=vec3(0.); float sx=0.; ${body}
  vec3 G=normalize(normalMatrix*g),V=normalize(vViewPosition),N0=normal,B=normalize(V-G*dot(V,G));
  normal=normalize(mix(N0,B,${v(aniso)}*face)+(normalMatrix*tilt)*face+cross(G,N0)*streak(sx)*${v(grain)}*face); }`);
  };
  mat.customProgramCacheKey = () => JSON.stringify([type, dir, scale, freq, aniso, grain, edge, edgeRough]);
  return mat;
};
export const metal = (color, roughness = 0.2, extra = {}) => new THREE.MeshPhysicalMaterial({ color, metalness: 1, roughness, ...extra });

// Studio lighting for reflections: soft boxes on near-black blue.
export const studio = renderer => {
  const s = new THREE.Scene(); s.background = new THREE.Color(0x101c26);
  const box = (w, h, color, i, pos) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(...pos); m.lookAt(0, 0, 0); s.add(m); };
  box(9, 3, 0xffffff, 9, [0, 9, 5]); box(2, 9, 0xdff4ff, 8, [-9, 1, 4]); box(1.4, 8, 0x59cfe6, 9, [9, 0, 3]); box(5, 1, 0xffffff, 6, [3, -8, 5]);
  box(4, 4, 0xbfe8f5, 2.2, [-3, 3, 10]); box(1, 6, 0xffffff, 5, [5, 4, 9]); box(7, 7, 0x0f5a80, 1.6, [0, 0, -10]); box(2, 2, 0x2cb6d1, 5, [-6, -6, 6]);
  box(16, 7, 0x9fb9c8, 0.75, [0, 5, 12]); box(12, 5, 0x5f8296, 0.5, [0, -5, 12]); box(3, 5, 0xffffff, 2.4, [-7, 0, 9]); box(2.5, 4, 0xc5e8f2, 2, [7, -2, 9]);
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, 0.012, 0.1, 100, { size: 512 }).texture; p.dispose(); return t;
};
