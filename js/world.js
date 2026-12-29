// The valley: height maps, boulders, hazards. No graphics here, so it also runs in node for the tests.
export const R_MOON = 1737400, G = 1.622, FT = 0.3048;
export const world = { maps: {}, rocks: null, grid: new Map(), sun: [0, 0, 0], meta: null, home: null, place: 'valley' };
const GC = 8;                                    // boulder lookup cell, metres

export function unpack(raw, n, q, z) {           // undo the second-difference packing of bake/terrain.py
  const N = n * n, out = new Float32Array(N), row = new Int32Array(n);
  for (let j = 0, i = 0; j < n; j++) { let acc = 0; for (let k = 0; k < n; k++, i++) { const u = raw[i] | raw[i + N] << 8; row[k] += (u >>> 1) ^ -(u & 1); acc += row[k]; out[i] = acc * q + z; } }
  return out;
}
export async function loadWorld(get, inflate, tick = () => {}) {
  const meta = JSON.parse(new TextDecoder().decode(await get('world.json')));
  await Promise.all(['A', 'M', 'B', 'C'].map(async k => { const m = meta.maps[k], raw = await inflate(await get(`h${k}.bin`)); world.maps[k] = mapOf(m, raw); tick(); })); world.meta = meta;
  const el = meta.sun[0] * Math.PI / 180, az = meta.sun[1] * Math.PI / 180;
  world.sun = [Math.cos(el) * Math.sin(az), Math.sin(el), -Math.cos(el) * Math.cos(az)];
  world.home = { A: world.maps.A, M: world.maps.M, rocks: readRocks(await get('rocks.bin')) }; world.stock = world.home.rocks; dress(); return world;
}
const mapOf = (m, raw) => ({ ...m, x: m.x || 0, zc: m.zc || 0, half: m.n * m.cell / 2, d: unpack(raw, m.n, m.q, m.z) });
const readRocks = b => { const f = new Float32Array(b.slice().buffer), o = []; for (let i = 0; i < f.length; i += 4) o.push({ x: f[i], z: f[i + 1], r: f[i + 2], g: f[i + 3], y: f[i + 3] - .25 * f[i + 2] }); return o; };
// Swap the fine maps for another part of the valley. The wide maps stay.
export async function setPlace(name, get, inflate) {
  if (world.place === name) return false; if (name === 'valley') { Object.assign(world.maps, { A: world.home.A, M: world.home.M }); world.stock = world.home.rocks; }
  else { const p = world.meta.places[name], A = mapOf(p.A, await inflate(await get(`hA_${name}.bin`))), M = p.M ? mapOf(p.M, await inflate(await get(`hM_${name}.bin`))) : world.home.M; world.stock = readRocks(await get(`rocks_${name}.bin`)); Object.assign(world.maps, { A, M }); }
  world.place = name; dress(); return true;
}
// Lay out the boulders: the baked ones, less any cleared circles, plus extras for one mission
export function dress(extra = [], clear = []) {
  world.rocks = world.stock.filter(r => !clear.some(c => Math.hypot(r.x - c[0], r.z - c[1]) < c[2] + r.r)); for (const [x, z, r, k = -.25] of extra) { const g = height(x, z); world.rocks.push({ x, z, r, g, y: g + k * r }); }
  world.grid.clear(); for (const r of world.rocks) { const k = key(r.x, r.z); if (!world.grid.has(k)) world.grid.set(k, []); world.grid.get(k).push(r); } world.dressed = (world.dressed || 0) + 1;
}
const key = (x, z) => Math.floor(x / GC) * 4096 + Math.floor(z / GC);
export function rocksNear(x, z, rad, out = []) {
  out.length = 0; const n = Math.ceil(rad / GC), i0 = Math.floor(x / GC), j0 = Math.floor(z / GC);
  for (let i = i0 - n; i <= i0 + n; i++) for (let j = j0 - n; j <= j0 + n; j++) { const c = world.grid.get(i * 4096 + j); if (c) for (const r of c) if (Math.hypot(r.x - x, r.z - z) < rad + r.r) out.push(r); }
  if (world.wild) wild(x, z, rad, out); return out;
}
// Boulders over the rest of the valley, for free flight. Ours, not the map's: the same ones every time, worked out as you come near
const WC = 34, wcell = new Map();
export function wild(x, z, rad, out = []) {
  for (let i = Math.floor((x - rad - 4) / WC); i <= (x + rad + 4) / WC; i++) for (let j = Math.floor((z - rad - 4) / WC); j <= (z + rad + 4) / WC; j++) {
    const k = i * 65536 + j; let r = wcell.get(k); if (r === undefined) { let h = Math.imul(i * 374761393 + j * 668265263 | 0, 1274126177); h ^= h >>> 13; const a = (h >>> 0) / 4294967296, b = (Math.imul(h, 48271) >>> 0) / 4294967296, c = (Math.imul(h, 69621) >>> 0) / 4294967296, X = (i + b) * WC, Z = (j + c) * WC, A = world.home.A; r = null; if (a < .62 && Math.max(Math.abs(X - A.x), Math.abs(Z - A.zc)) > A.half) { const q = .55 + 7.5 * (a / .62) ** 6, g = height(X, Z); r = { x: X, z: Z, r: q, g, y: g + q * .2 }; } if (wcell.size > 20000) wcell.clear(); wcell.set(k, r); }
    if (r && Math.hypot(r.x - x, r.z - z) < rad + r.r) out.push(r); }
  return out;
}
function samp(m, x, z) {
  let u = (x - m.x + m.half) / m.cell - .5, v = (z - m.zc + m.half) / m.cell - .5; const n = m.n;
  u = Math.min(Math.max(u, 0), n - 1.001); v = Math.min(Math.max(v, 0), n - 1.001);
  const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * n + i, d = m.d;
  return (d[k] * (1 - a) + d[k + 1] * a) * (1 - b) + (d[k + n] * (1 - a) + d[k + n + 1] * a) * b;
}
const ORDER = ['A', 'M', 'B', 'C'];
export function height(x, z) {                   // same blending as the terrain shader
  for (let i = 0; i < 3; i++) { const m = world.maps[ORDER[i]], e = Math.max(Math.abs(x - m.x), Math.abs(z - m.zc)); if (e < m.half) { const s = Math.min(Math.max((e / m.half - .9) / .1, 0), 1), h = samp(m, x, z); return s > 0 ? h * (1 - s) + samp(world.maps[ORDER[i + 1]], x, z) * s : h; } }
  return samp(world.maps.C, x, z);
}
export function normal(x, z, d = .4, o = [0, 1, 0]) { const a = height(x - d, z) - height(x + d, z), b = height(x, z - d) - height(x, z + d), l = Math.hypot(a, b, 2 * d); o[0] = a / l; o[1] = 2 * d / l; o[2] = b / l; return o; }

// How good is this spot for a lander? slope across the footprint (deg), tallest rock under it, roughness
const _r = [];
export function spot(x, z) {
  const R = 4.24, h = []; let zx = 0, zz = 0, m = 0;
  for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, c = Math.cos(a), s = Math.sin(a), y = height(x + c * R, z + s * R); h.push(y); zx += y * c; zz += y * s; m += y; }
  zx /= 8 * R; zz /= 8 * R; m /= 16; let rough = 0; for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; rough = Math.max(rough, Math.abs(h[i] - m - (zx * Math.cos(a) + zz * Math.sin(a)) * R)); }
  let rock = 0; for (const r of rocksNear(x, z, 4.9, _r)) rock = Math.max(rock, r.r * .75);
  const slope = Math.atan(Math.hypot(zx, zz)) * 180 / Math.PI, bad = Math.max(slope / 12, rock / .6, rough / .6);
  return { slope, rock, rough, grade: bad < .5 ? 0 : bad < 1 ? 1 : 2 };      // limits: 12 deg and 0.6 m, Apollo landing-gear specification
}
