// Fetches everything, with honest progress.
const base = new URL('../assets/', import.meta.url);
const SIZE = { 'hA.bin': 2076, 'hM.bin': 663, 'hB.bin': 694, 'hC.bin': 567, 'nA.jpg': 2669, 'nM.jpg': 1954, 'nB.jpg': 1646, 'nC.jpg': 373, 'rA.jpg': 85, 'rocks.bin': 84, 'lm.bin': 856, 'earth.jpg': 81, 'world.json': 1 };
const total = Object.values(SIZE).reduce((a, b) => a + b); let got = 0; export const onProgress = { f: null };
const cache = {};
export const get = f => cache[f] ||= (async () => {
  for (let k = 0; ; k++) try { const r = await fetch(new URL(f, base)); if (!r.ok) throw new Error(f + ' ' + r.status); const b = new Uint8Array(await r.arrayBuffer()); got += SIZE[f] || 0; onProgress.f?.(Math.min(got / total, 1)); return b; }
  catch (e) { if (k > 2) { delete cache[f]; throw e; } await new Promise(r => setTimeout(r, 600 * (k + 1))); }
})();
export const inflate = async b => { const s = new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate')); return new Uint8Array(await new Response(s).arrayBuffer()); };
export const img = async f => createImageBitmap(new Blob([await get(f)], { type: 'image/jpeg' }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
export const place = n => [`hA_${n}.bin`, `nA_${n}.jpg`, `rA_${n}.jpg`, `rocks_${n}.bin`, ...(n === 'camelot' ? [] : [`hM_${n}.bin`, `nM_${n}.jpg`])].forEach(f => get(f).catch(() => {}));   // fetch ahead
export const start = () => Object.keys(SIZE).forEach(f => get(f).catch(() => {}));
