// Keeps the whole game on the device. A new version waits until the game is closed, so a flight never mixes two versions.
const V = 'moon-83fb3bd4d048', FILES = ["./","js/game.js","js/render.js","js/glsl.js","js/physics.js","js/world.js","js/mission.js","js/audio.js","js/load.js","js/ships.js","js/free.js","js/levania.js","js/dream.js","vendor/three.module.min.js","assets/world.json","assets/hA.bin","assets/hM.bin","assets/hB.bin","assets/hC.bin","assets/nA.jpg","assets/nM.jpg","assets/nB.jpg","assets/nC.jpg","assets/rA.jpg","assets/rocks.bin","assets/lm.bin","assets/earth.jpg","assets/hA_shorty.bin","assets/nA_shorty.jpg","assets/rA_shorty.jpg","assets/rocks_shorty.bin","assets/hA_massif.bin","assets/nA_massif.jpg","assets/rA_massif.jpg","assets/rocks_massif.bin","assets/hA_camelot.bin","assets/nA_camelot.jpg","assets/rA_camelot.jpg","assets/rocks_camelot.bin","assets/hM_shorty.bin","assets/nM_shorty.jpg","assets/hM_massif.bin","assets/nM_massif.jpg","fonts/B612-400.woff2","fonts/B612-700.woff2","fonts/SairaCondensed-500.woff2","fonts/SairaCondensed-600.woff2","fonts/fonts.css","icon-180.png","icon-512.png","manifest.webmanifest","offline.js"];
self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(V), left = [...FILES];
  const one = async () => { for (let f; (f = left.shift());) for (let k = 0; ; k++) try {
    if (await c.match(f)) break; const r = await fetch(f + '?v=' + V, { cache: 'no-store' }); if (!r.ok) throw new Error(f + ' ' + r.status); await c.put(f, r); break;
  } catch (err) { if (k > 3) throw err; await new Promise(r => setTimeout(r, 1000 * (k + 1))); } };
  await Promise.all([one(), one(), one(), one()]);
})()));
self.addEventListener('activate', e => e.waitUntil((async () => { for (const k of await caches.keys()) if (k.startsWith('moon-') && k !== V) await caches.delete(k); await self.clients.claim(); })()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => { const c = await caches.open(V), hit = await c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true }); return hit || fetch(e.request); })());
});
