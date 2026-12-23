// Camera and pose along the scroll. p runs 0..1; ex is how far the watch is taken apart.
import { lerp, ease, clamp } from './lib.js';
const K = [ //  p     rx     ry     rz     x     y    dist   ex  extra hours
  { p: 0.00, rx: -0.62, ry: -0.5, rz: 0.42, x: 0.55, y: -0.1, d: 6.6, ex: 0, h: 0 },
  { p: 0.22, rx: -0.12, ry: -1.12, rz: 0.12, x: 0.42, y: 0, d: 7.4, ex: 0.03, h: 3 },
  { p: 0.45, rx: -0.3, ry: -1.0, rz: -0.1, x: -0.34, y: -0.1, d: 19.5, ex: 1, h: 6 },
  { p: 0.68, rx: -0.42, ry: 0.72, rz: -0.25, x: 0.42, y: 0.02, d: 9.2, ex: 0.32, h: 9 },
  { p: 0.90, rx: 0, ry: 0, rz: 0, x: 0, y: 0, d: 10.6, ex: 0, h: 12 },
  { p: 1.00, rx: 0, ry: 0, rz: 0, x: 0, y: 0, d: 10.6, ex: 0, h: 12 },
];
export const poseAt = p => {
  p = clamp(p); let i = 0; while (i < K.length - 2 && p > K[i + 1].p) i++;
  const a = K[i], b = K[i + 1], u = clamp((p - a.p) / (b.p - a.p)), t = lerp(u, ease(u), 0.75), o = {};
  for (const k in a) o[k] = lerp(a[k], b[k], t); o.h = lerp(a.h, b.h, u); return o;
};
