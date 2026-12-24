import * as THREE from 'three';
import '@fontsource/jost/latin-300.css'; import '@fontsource/jost/latin-400.css'; import '@fontsource/jost/latin-500.css';
import './style.css';
import { buildWatch } from './watch.js';
import { buildInterior, shotsOf, SLOTS, DIST } from './interior.js';
import { poseAt } from './journey.js';
import { studio, clamp, lerp, damp, ease, TAU } from './lib.js';
import { pages, forms, soldPhotos, FORM } from './content.js';

const $ = s => document.querySelector(s), root = document.documentElement;
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const all = window.PRODUCTS || [], items = all.filter(p => !p.status);
const money = n => '$' + n.toLocaleString('en-US', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2 });
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, narrow = matchMedia('(max-width: 820px)');

/* ---------- pages, forms, list ---------- */
const sheet = $('#sheet'), photoBox = $('#photo');
const list = arr => el('ul', { className: 'list' }, ...arr.map(p => el('li', {}, el('a', { href: gl ? '#/shop/' + p.id : '#/enquire/' + p.id }, el('img', { src: p.image, alt: '', loading: 'lazy' }), el('span', {}, el('b', { textContent: p.name }), el('em', { textContent: money(p.price) }))))));
const field = ([label, type, req, auto]) => {
  const name = label === 'Email address' ? 'email' : label, base = { name, required: !!req }, id = 'f-' + name.toLowerCase().replace(/\W+/g, '-');
  const input = Array.isArray(type) ? el('select', base, el('option', { value: '', textContent: 'Not sure yet' }), ...type.map(t => el('option', { textContent: t }))) : type === 'area' ? el('textarea', { ...base, rows: 4 }) : el('input', { ...base, type });
  input.id = id; if (auto) input.autocomplete = auto;
  return el('div', { className: type === 'area' ? 'wide' : '' }, el('label', { htmlFor: id, textContent: label + (req ? ' *' : '') }), input);
};
const formView = (key, watch) => {
  const f = forms[key], status = el('p', { className: 'status' }); status.setAttribute('role', 'status');
  const trap = el('input', { name: '_gotcha', tabIndex: -1, autocomplete: 'off', hidden: true });
  const form = el('form', { action: FORM, method: 'POST' }, trap, el('input', { type: 'hidden', name: '_subject', value: watch ? 'Enquiry: ' + watch.name : f.title }), ...(watch ? [el('input', { type: 'hidden', name: 'Watch', value: `${watch.name}, ${money(watch.price)}` })] : []), ...f.fields.map(field), el('button', { className: 'btn', textContent: f.button }), status);
  form.addEventListener('submit', async e => {
    e.preventDefault(); const b = form.querySelector('button'); if (b.disabled) return; b.disabled = true; status.textContent = 'Sending';
    try {
      const r = await fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } });
      if (r.ok) { form.reset(); status.textContent = 'Thank you. Your message has been sent.'; }
      else { const er = ((await r.json().catch(() => ({}))).errors || []).map(x => x.message).filter(Boolean).join(', '); status.textContent = 'Your message was not sent. ' + (er || 'Please try again later.'); }
    } catch { status.textContent = 'Your message could not be sent. Please check your connection and try again.'; }
    b.disabled = false;
  });
  return [el('h2', { textContent: watch ? 'Enquire about this watch' : f.title }), ...(watch ? [el('div', { className: 'about' }, el('img', { src: watch.image, alt: '' }), el('span', {}, el('b', { textContent: watch.name }), el('em', { textContent: money(watch.price) })))] : []), ...(f.intro ? [el('p', { textContent: f.intro })] : []), form];
};
const social = () => el('p', { className: 'foot' }, el('a', { href: 'https://www.instagram.com/minted_time/', textContent: 'Instagram', rel: 'noopener', target: '_blank' }), el('a', { href: 'https://www.facebook.com/profile.php?id=61581153424931', textContent: 'Facebook', rel: 'noopener', target: '_blank' }), el('a', { href: '#/shipping', textContent: 'Shipping' }), el('a', { href: '#/returns', textContent: 'Returns' }), el('a', { href: '#/sold', textContent: 'Sold watches' }), el('a', { href: '#/list', textContent: 'All watches as a list' }));
const sheetFor = (name, id) => {
  if (pages[name]) { const d = el('div', { innerHTML: pages[name][1] }); return [el('h2', { textContent: pages[name][0] }), d]; }
  if (name === 'enquire') return formView('enquire', items.find(p => p.id === id) || items[0]);
  if (forms[name]) return formView(name);
  if (name === 'sold') return [el('h2', { textContent: 'Sold watches' }), el('div', { className: 'sold' }, ...soldPhotos.map((src, i) => el('img', { src, alt: 'Sold watch ' + (i + 1), loading: 'lazy' })), ...all.filter(p => p.status === 'sold').map(p => el('img', { src: p.image, alt: p.name, loading: 'lazy' })))];
  if (name === 'list') return [el('h2', { textContent: 'All watches' }), list(items)];
  return null;
};

/* ---------- 3D setup ---------- */
const S = {};
let gl = null, watch, inside, scene, cam;
try {
  gl = new THREE.WebGLRenderer({ canvas: $('#gl'), antialias: true, powerPreference: 'high-performance' });
} catch { root.classList.add('flat'); }
let dprMax = Math.min(devicePixelRatio, 2), dpr = dprMax;
const size = () => { if (!gl) return; dprMax = Math.min(devicePixelRatio, 2); dpr = Math.min(dpr, dprMax); gl.setPixelRatio(dpr); gl.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); root.classList.toggle('compact', narrow.matches || cam.aspect < 1.42); S.stale = true; };
if (gl) {
  gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.05; gl.localClippingEnabled = gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap;
  const env = studio(gl); scene = new THREE.Scene(); scene.background = new THREE.Color(0x0c141c);
  cam = new THREE.PerspectiveCamera(28, 1, 0.05, 80); watch = buildWatch(env); scene.add(watch.root);
  const key = new THREE.DirectionalLight(0xffffff, 2.3); key.position.set(-3, 5, 8); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -3.4, right: 3.4, top: 3.4, bottom: -3.4, near: 1, far: 20 }); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.01; scene.add(key);
  inside = buildInterior(items, env, gl.capabilities.getMaxAnisotropy(), narrow.matches, gl); size(); addEventListener('resize', size);
}

/* ---------- state and routes ---------- */
Object.assign(S, { base: 'home', sheet: null, focus: null, zoom: 0, inShop: 0, scroll: 0, idx: 0, pos: 0, drag: null, sx: 0, sy: 0, look: [0, 0], all: true, d: 0, roll: 0, shot: 0, hover: -1, gy: 0 });
const shop = $('#shop');
const parse = () => { const [a = '', b = ''] = location.hash.replace(/^#\/?/, '').split('/'); return [a, b]; };
const route = () => {
  const [name, id] = parse(); root.classList.remove('menu'); $('#burger').setAttribute('aria-expanded', 'false');
  const view = sheetFor(name, id);
  if ((name === 'shop' || name === 'enquire') && gl) { S.base = 'shop'; const i = items.findIndex(p => p.id === id); if (i >= 0) { if (S.all || i !== S.idx) select(i, false); setView(false); } else setView(true); }
  else if (!view || name === 'sell' || name === 'source') S.base = 'home';
  S.focus = S.base === 'home' && (name === 'sell' || name === 'source') ? name : S.base === 'shop' ? 'shop' : null;
  S.sheet = view || (name === 'shop' && !gl) ? name : null;
  if (S.sheet) {
    const close = el('button', { className: 'x', textContent: 'Close', onclick: () => leave() });
    sheet.replaceChildren(el('div', { className: 'in' }, close, ...(view || sheetFor('list')), ...(S.focus && S.sheet !== 'enquire' ? [] : [social()]))); sheet.className = S.focus === name ? 'side' : 'page';
    if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0;
  } else if (sheet.open) sheet.close();
  root.classList.toggle('lock', S.base === 'shop' || !!S.sheet); root.classList.toggle('shopping', S.base === 'shop');
  document.title = (S.sheet ? sheet.querySelector('h2').textContent : S.base === 'shop' ? 'Shop' : 'Luxury watches: buy, sell, source') + ' | Minted_Time';
  for (const a of document.querySelectorAll('#nav a')) a.toggleAttribute('aria-current', a.getAttribute('href') === '#/' + name);
};
const leave = () => { location.hash = S.base !== 'shop' ? '#/' : S.all ? '#/shop' : '#/shop/' + items[S.idx].id; };
sheet.addEventListener('cancel', e => { e.preventDefault(); leave(); });
sheet.addEventListener('click', e => { if (e.target === sheet) leave(); });
$('#burger').onclick = () => { const on = root.classList.toggle('menu'); $('#burger').setAttribute('aria-expanded', on); };

/* ---------- shop panel ---------- */
const teeth = n => { let d = ''; const N = 18; for (let i = 0; i < N; i++) { const p = (r, a) => `${(r * Math.cos(a)).toFixed(1)} ${(r * Math.sin(a)).toFixed(1)}`, a = i / N * TAU, s = TAU / N; d += `${i ? 'L' : 'M'}${p(n * 0.8, a - s * 0.3)}L${p(n, a - s * 0.13)}L${p(n, a + s * 0.13)}L${p(n * 0.8, a + s * 0.3)}`; } return d + 'Z'; };
const plaque = el('div', { className: 'plaque', id: 'plaque' }), name = el('h2'), price = el('p', { className: 'price' }), count = el('p', { className: 'count' });
const pinion = el('div', { className: 'pinion', innerHTML: `<svg viewBox="-32 -32 64 64" aria-hidden="true"><path d="${teeth(30)}"/><circle r="15"/><circle r="4"/></svg>` });
const bDetails = el('button', { textContent: 'Details' }), bPhoto = el('button', { textContent: 'Full photo' }), bAsk = el('a', { className: 'btn', textContent: 'Enquire' });
const prev = el('button', { className: 'step', onclick: () => go(S.idx - 1) }, 'Previous', el('span', { textContent: ' watch' })), next = el('button', { className: 'step', onclick: () => go(S.idx + 1) }, 'Next', el('span', { textContent: ' watch' }));
const cells = items.map((p, i) => { const a = el('a', { href: '#/shop/' + p.id }, el('i'), el('span', {}, el('b', { textContent: p.name }), el('em', { textContent: ' ' + money(p.price) }))); a.style.setProperty('--i', Math.min(i, 12)); for (const [ev, on] of [['pointerenter', 1], ['focus', 1], ['pointerleave', 0], ['blur', 0]]) a.addEventListener(ev, () => { S.hover = on ? i : -1; if (on && inside) inside.ready(i); }); return a; });
const gallery = el('div', { className: 'gallery' }, el('h2', { textContent: items.length ? 'Choose a watch' : 'No watches are listed right now' }), el('nav', { className: 'wheels' }, ...cells)); gallery.lastChild.setAttribute('aria-label', 'Watches for sale');
const rackEl = el('div', { className: 'rack' }, pinion, plaque), gate = el('div', { className: 'gate' }), slots = el('div', { className: 'slots' }), meter = el('div', { className: 'meter' });
bDetails.setAttribute('aria-controls', 'plaque');
const live = el('div', { className: 'info' }, count, name, price, el('div', { className: 'acts' }, bAsk, bDetails, bPhoto)); live.setAttribute('aria-live', 'polite');
gallery.prepend(el('a', { className: 'out dial', href: '#/', textContent: 'Back to the dial' }));
shop.append(gallery, el('div', { className: 'single' }, el('div', { className: 'stage' }, slots, gate, meter), el('div', { className: 'panel' }, el('a', { className: 'every', href: '#/shop', textContent: 'All watches' }), live, rackEl), el('div', { className: 'rail' }, prev, next)));
let open = false;
const details = on => { open = on; shop.classList.toggle('open', on); bDetails.setAttribute('aria-expanded', on); plaque.inert = !on; };
bDetails.onclick = () => details(!open);
bPhoto.onclick = () => { const p = items[S.idx], ph = [p.image, ...(p.photos || [])]; photoBox.replaceChildren(el('button', { className: 'x', textContent: 'Close', onclick: () => photoBox.close() }), ...ph.map((src, i) => el('img', { src, alt: `${p.name}, photo ${i + 1}` }))); photoBox.showModal(); };
photoBox.addEventListener('click', e => { if (e.target === photoBox) photoBox.close(); });
const specs = p => {
  if (!p.description) return [el('p', { textContent: 'Full details for this watch are available on request.' })];
  const dl = el('dl'), rest = [];
  for (const l of p.description.split('\n')) { const m = l.match(/^• ([^:]+): (.*)$/); if (m) dl.append(el('dt', { textContent: m[1] }), el('dd', { textContent: m[2] })); else if (l.trim()) rest.push(el('p', { textContent: l })); }
  return [dl, ...rest];
};
let swap;
const select = (i, push = true) => {
  if (!items.length) return; i = clamp(i, 0, items.length - 1); const p = items[i], change = i !== S.idx || !name.textContent, jump = S.all || S.d < 0.05; S.idx = i; S.shot = 0; if (!change && !jump) return;
  name.textContent = p.name; price.textContent = money(p.price); price.classList.toggle('exact', !Number.isInteger(p.price)); count.textContent = `${i + 1} of ${items.length}`; bAsk.href = '#/enquire/' + p.id;
  S.stale = true; prev.disabled = !i; next.disabled = i === items.length - 1; inside?.show(i, 0, jump); setSlots();
  // the plaque retracts, changes, and is driven out again
  clearTimeout(swap); const was = jump || open; details(false); swap = setTimeout(() => { plaque.replaceChildren(...specs(p)); details(was && !narrow.matches); }, calm ? 0 : 420);
  if (inside) { clearTimeout(S.near); S.near = setTimeout(() => { inside.ready(i + 1); setTimeout(() => inside.ready(i - 1), 250); }, 1500); } // neighbours ready before they are asked for
  if (push) history.replaceState(null, '', '#/shop/' + p.id);
};
const go = i => { if (i >= 0 && i < items.length) select(i); };
// One button per visible thumbnail; the metal behind follows.
const setSlots = () => {
  if (!inside || !items.length) return; const n = shotsOf(items[S.idx]).length, m = Math.min(n, SLOTS), first = inside.firstOf(S.shot, n);
  if (slots.children.length !== m) { slots.replaceChildren(...Array.from({ length: m }, () => el('button'))); S.stale = true; }
  [...slots.children].forEach((b, j) => { const k = first + j; b.onclick = () => turn(k); b.setAttribute('aria-label', `Photo ${k + 1} of ${n}`); b.toggleAttribute('aria-current', k === S.shot); });
};
const turn = k => { const n = shotsOf(items[S.idx]).length; k = clamp(k, 0, n - 1); if (k === S.shot) return; S.shot = k; inside.show(S.idx, k); setSlots(); };
const setView = all => {
  if (all === S.all && S.inShop) return; const from = S.all; S.all = all; shop.classList.toggle('one', !all);
  if (!all && !S.inShop) { S.roll = 9; S.d = 0.42; } // opened straight at a watch
  if (all && !S.inShop) { S.roll = S.d = 0; gallery.scrollTop = 0; }
  if (S.inShop && all && !from) { turn(0); // the gear carries the main photo
    cells[S.idx].scrollIntoView({ block: 'nearest' }); setTimeout(() => S.all && cells[S.idx].focus({ preventScroll: true }), 900); }
  if (S.inShop && !all) setTimeout(() => !S.all && !S.sheet && name.focus({ preventScroll: true }), 1100);
};
name.tabIndex = -1;
// Read where the page put things, once per change of size or content.
const measure = () => {
  S.stale = false; if (!items.length) return; const mid = e => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height }; }, top = gallery.scrollTop, tags = cells.map(a => mid(a.lastChild)), pn = mid(pinion);
  inside.layout({ lab: { w: Math.round(tags[0].w), h: Math.round(tags[0].h), dy: tags[0].y - mid(cells[0].firstChild).y, x: tags.map(t => t.x), dpr, font: document.fonts.check('17px Jost') }, pinion: pn.w ? { x: pn.x, y: rackEl.getBoundingClientRect().top + 27 } : null, W: innerWidth, H: innerHeight, side: getComputedStyle(slots).flexDirection === 'column', discs: cells.map(a => { const r = mid(a.firstChild); return { x: r.x, y: r.y + top, d: r.w }; }), frame: mid(gate), thumbs: [...slots.children].map(mid), meter: mid(meter) });
};
document.fonts.ready.then(() => { S.stale = true; }); gallery.addEventListener('scroll', () => { S.gy = gallery.scrollTop; }, { passive: true });

/* ---------- input ---------- */
let wheelSum = 0, wheelAt = 0, stepAt = 0;
addEventListener('wheel', e => { if (S.base !== 'shop' || S.all || S.sheet || photoBox.open || e.target.closest?.('.plaque')) return; const now = performance.now(); if (now - wheelAt > 250) wheelSum = 0; wheelAt = now; wheelSum += Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY; if (Math.abs(wheelSum) > 70 && now - stepAt > 420) { stepAt = now; turn(S.shot + Math.sign(wheelSum)); wheelSum = 0; } }, { passive: true });
addEventListener('keydown', e => { if (S.base !== 'shop' || S.sheet || photoBox.open) return; if (e.key === 'Escape') { location.hash = S.all ? '#/' : '#/shop'; return; } if (S.all || e.target.closest?.('.plaque')) return; const w = { ArrowRight: 1, ArrowLeft: -1 }[e.key], k = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (w) go(S.idx + w); if (k) turn(S.shot + k); if (w || k) e.preventDefault(); });
const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(9, 9);
const aim = e => { ptr.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(ptr, cam); };
const target = () => {
  if (!gl || S.sheet || S.base === 'shop') return null;
  if (S.p < 0.8) return null; const h = ray.intersectObjects([...Object.values(watch.hot).map(o => o.hit), watch.movementHit]); return h.length ? { go: (h.find(x => x.object !== watch.movementHit) || h[0]).object.userData.go } : null;
};
addEventListener('pointermove', e => {
  S.look = [e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5]; if (!gl) return;
  aim(e); const t = e.target.closest?.('a,button,dialog,input') ? null : target(); S.over = t?.go || null; root.style.cursor = t ? 'pointer' : '';
});
gate.addEventListener('pointerdown', e => { S.drag = { x: e.clientX, y: e.clientY }; gate.setPointerCapture(e.pointerId); });
gate.addEventListener('pointerup', e => { const d = S.drag; S.drag = null; if (!d) return; const x = d.x - e.clientX, y = d.y - e.clientY, m = Math.abs(x) > Math.abs(y) ? x : y; Math.abs(m) > 36 ? turn(S.shot + Math.sign(m)) : bPhoto.click(); });
gate.addEventListener('pointercancel', () => { S.drag = null; });
addEventListener('click', e => { if (!gl || S.base === 'shop' || e.target.closest('a,button,dialog')) return; aim(e); const t = target(); if (t?.go) location.hash = '#/' + t.go; });

/* ---------- frame ---------- */
const v = new THREE.Vector3(), hot = [...document.querySelectorAll('#hot a')], clock = $('#clock'), secs = [...document.querySelectorAll('#journey section .copy')];
$('#zone').textContent = Intl.DateTimeFormat().resolvedOptions().timeZone.replaceAll('_', ' ');
hot.forEach(a => { for (const [ev, on] of [['pointerenter', 1], ['focus', 1], ['pointerleave', 0], ['blur', 0]]) a.addEventListener(ev, () => { S.hotOver = on ? a.dataset.n : null; }); });
let last = performance.now(), shown = '', slow = 0, frames = 0;
const loop = now => { requestAnimationFrame(loop); if (!window.__hold) frame(now); };
const frame = now => {
  const raw = (now - last) / 1000, dt = Math.min(raw, 0.05); last = now;
  const d = new Date(), sec = d.getSeconds() + (calm ? 0 : Math.floor(d.getMilliseconds() / 125) / 8), hours = d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600;
  const label = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }); if (label !== shown) clock.textContent = shown = label;
  const max = root.scrollHeight - innerHeight, want = max > 0 ? scrollY / max : 0; S.p = calm ? want : damp(S.p ?? want, want, 7, dt);
  secs.forEach(c => { const r = c.parentElement.getBoundingClientRect(), k = clamp(1.6 - Math.abs(r.top + r.height / 2 - innerHeight / 2) / (innerHeight * 0.38)) * clamp(1 - S.zoom * 5); c.style.opacity = k; c.style.visibility = k ? '' : 'hidden'; });
  if (!gl) return;
  // keep it smooth on slower machines without dropping below one real pixel per point
  if (raw < 0.1) { slow += raw; if (++frames === 50) { const ms = slow / 50; if (ms > 0.027 && dpr > Math.min(1, dprMax)) { dpr = Math.max(Math.min(1, dprMax), dpr * 0.82); size(); } slow = frames = 0; } }

  const T = now / 1000, small = narrow.matches, portrait = Math.max(1, 0.98 / cam.aspect);
  // zoom: 0 on the scroll path, 1 at a complication (or through it, for the shop)
  if (S.focus && S.focus !== S.at && S.zoom < 0.02) S.at = S.focus; if (!S.at) S.at = S.focus;
  const aimed = S.focus && S.focus === S.at ? 1 : 0, leaving = S.inShop > 0 && S.base !== 'shop';
  if (leaving) { S.inShop = calm ? 0 : Math.max(0, S.inShop - dt / 0.7); }
  else S.zoom = calm ? aimed : clamp(S.zoom + Math.sign(aimed - S.zoom) * dt / (S.at === 'shop' ? 1.7 : 1.25), 0, 1);
  if (Math.abs(S.zoom - aimed) < 0.01 && !leaving) S.zoom = aimed; if (!S.zoom && !S.focus) S.at = null;
  if (S.base === 'shop' && S.zoom === 1 && S.at === 'shop') S.inShop = calm ? 1 : Math.min(1, S.inShop + dt / 1.5);
  const inside3d = S.inShop > 0; shop.hidden = !(S.base === 'shop' && S.inShop > 0.55);
  const px = Math.min(480, innerWidth * 0.42), side = S.focus && S.sheet && !small ? px / 2 : 0;
  const wx = inside3d ? 0 : side, wy = 0;
  S.sx = inside3d ? wx : damp(S.sx, wx, 4, dt); S.sy = inside3d ? wy : damp(S.sy, wy, 4, dt); cam.setViewOffset(innerWidth, innerHeight, S.sx, S.sy, innerWidth, innerHeight);
  let veil = 0;
  if (!inside3d) {
    const o = poseAt(S.p), z = ease(S.zoom), h = S.at && watch.hot[S.at], end = S.at === 'shop' ? 0.62 : small ? 4.2 : 3.5, sway = calm ? 0 : 1 - z;
    const wide = small ? 0 : 1, dist = o.d * (1 + (portrait - 1) * (0.55 + 0.45 * ease(clamp((S.p - 0.6) / 0.3))));
    watch.root.rotation.set(-o.rx * (1 - z) + S.look[1] * 0.1 * sway, o.ry * (1 - z) + S.look[0] * 0.14 * sway, o.rz * (1 - z) + (S.at === 'shop' ? z * z * 1.1 : 0));
    const half = Math.tan(cam.fov * Math.PI / 360) * dist * cam.aspect; watch.root.position.set(o.x * half * wide * (1 - z), (o.y + (small ? dist * 0.085 : 0)) * (1 - z), 0);
    watch.update(hours, sec, o.h, o.ex * (1 - z), T, calm);
    cam.position.set(0, 0, dist); cam.rotation.set(0, 0, 0);
    if (h) { watch.root.updateMatrixWorld(); h.group.getWorldPosition(v); const q = Math.min(1, z * 1.6), near = lerp(Math.log(dist), Math.log(end), z); cam.position.set(v.x * ease(q), v.y * ease(q), Math.exp(near)); }
    for (const k in watch.hot) { const c = watch.hot[k]; c.hover = damp(c.hover, S.hotOver === k || S.over === k || S.at === k ? 1 : 0, 10, dt); c.open = k === 'shop' && S.at === 'shop' ? ease(clamp((z - 0.45) / 0.4)) : damp(c.open, 0, 8, dt); }
    if (S.at === 'shop') veil = clamp((S.zoom - 0.8) / 0.18);
    // link targets sit over the three complications
    const face = clamp((S.p - 0.84) / 0.06) * (1 - clamp(S.zoom * 5)), hr = $('#hot'); hr.style.opacity = face; hr.style.visibility = face > 0.02 ? 'visible' : 'hidden';
    if (face > 0.02) { cam.updateMatrixWorld(); watch.root.updateMatrixWorld(); const unit = innerHeight / 2 / Math.tan(cam.fov * Math.PI / 360) / cam.position.z; hot.forEach(a => { const n = a.dataset.n, i = a.firstElementChild, s = a.lastElementChild; watch.hot[n].group.getWorldPosition(v); const X = innerWidth / 2 + v.x * unit, Y = innerHeight / 2 - v.y * unit, r = 0.475 * unit; i.style.cssText = `width:${r * 2}px;height:${r * 2}px;transform:translate(${X - r}px,${Y - r}px)`; if (root.classList.contains('compact')) s.style.transform = ''; else { const lx = innerWidth / 2 + (n === 'sell' ? -2.75 : 2.95) * unit, ly = n === 'shop' ? innerHeight / 2 + 1.45 * unit : Y; s.style.transform = `translate(${lx}px,${ly}px) translate(${n === 'sell' ? '-100%' : '0'},-50%)`; } }); }
    gl.render(scene, cam);
  } else {
    const k = ease(S.inShop); if (S.stale) measure();
    if (S.inShop > 0.3 && S.roll < 9) S.roll += dt;
    const to = S.all ? 0 : 1; if (S.inShop > 0.3 && !leaving) S.d = calm ? to : clamp(S.d + Math.sign(to - S.d) * dt / (to ? 1.7 : 1.35), 0, 1); if (Math.abs(S.d - to) < 0.008) S.d = to;
    shop.classList.toggle('ready', S.roll > 0.9 && S.d < 0.2 && S.all); shop.classList.toggle('shown', S.d > 0.72 && !S.all);
    if (inside.L) inside.update({ d: S.d, roll: S.roll, sel: S.idx, scroll: S.gy, hover: S.hover, dt, t: T, calm, look: S.look, open });
    const roll = (inside.pin.roll || 0).toFixed(1); if (roll !== S.rolled) rackEl.style.setProperty('--roll', (S.rolled = roll) + 'px');
    cam.position.set(lerp(0.5, 0, k), lerp(0.3, 0, k), lerp(4.5, DIST, k)); cam.rotation.set(0, 0, lerp(0.7, 0, k));
    $('#hot').style.visibility = 'hidden'; veil = 1 - clamp(S.inShop / 0.35); gl.render(inside.scene, cam);
  }
  $('#veil').style.opacity = veil; $('#hint').style.opacity = S.base === 'home' && !S.sheet ? clamp(1 - S.p * 14) : 0;
};
addEventListener('hashchange', route); select(0, false); if (gl) { gl.compile(scene, cam); measure(); cam.position.set(0, 0, DIST); if (inside.L) for (const d of [0.5, 1, 0]) inside.update({ d, roll: 9, sel: 0, scroll: 0, hover: -1, dt: 1, t: 0, calm: true, look: [0, 0], open: true }), gl.render(inside.scene, cam); }
route(); $('#load').remove(); requestAnimationFrame(loop);
if (import.meta.env.DEV) window.__ = { run: s => { window.__hold = true; for (let i = 0; i < s * 60; i++) frame(last + 1000 / 60); }, S, watch, inside, gl, cam, scene, info: () => ({ tri: gl.info.render.triangles, calls: gl.info.render.calls, dpr }) };
