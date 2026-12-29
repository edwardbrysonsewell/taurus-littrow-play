// Saves the game to the device and says so only after checking that every file is really there.
(() => {
  const FILES = ["./","js/game.js","js/render.js","js/glsl.js","js/physics.js","js/world.js","js/mission.js","js/audio.js","js/load.js","js/ships.js","js/free.js","js/levania.js","js/dream.js","vendor/three.module.min.js","assets/world.json","assets/hA.bin","assets/hM.bin","assets/hB.bin","assets/hC.bin","assets/nA.jpg","assets/nM.jpg","assets/nB.jpg","assets/nC.jpg","assets/rA.jpg","assets/rocks.bin","assets/lm.bin","assets/earth.jpg","assets/hA_shorty.bin","assets/nA_shorty.jpg","assets/rA_shorty.jpg","assets/rocks_shorty.bin","assets/hA_massif.bin","assets/nA_massif.jpg","assets/rA_massif.jpg","assets/rocks_massif.bin","assets/hA_camelot.bin","assets/nA_camelot.jpg","assets/rA_camelot.jpg","assets/rocks_camelot.bin","assets/hM_shorty.bin","assets/nM_shorty.jpg","assets/hM_massif.bin","assets/nM_massif.jpg","fonts/B612-400.woff2","fonts/B612-700.woff2","fonts/SairaCondensed-500.woff2","fonts/SairaCondensed-600.woff2","fonts/fonts.css","icon-180.png","icon-512.png","manifest.webmanifest","offline.js"], el = document.createElement('div'); el.id = 'saved'; el.setAttribute('role', 'status');
  const st = document.createElement('style'); st.textContent = '#saved{font-size:13px;color:#d3d0c9;min-height:18px}@media(max-height:480px){#saved{position:absolute;right:calc(26px + var(--r));bottom:calc(10px + var(--b))}}'; document.head.append(st); const say = t => { el.textContent = t; }; document.getElementById('title').append(el);
  if (!('serviceWorker' in navigator)) return say('This browser cannot save the game for offline play.');
  const have = async () => { let n = 0; for (const f of FILES) if (await caches.match(f)) n++; return n; };
  const check = async () => { const n = await have(), r = await navigator.serviceWorker.getRegistration(), ok = n === FILES.length && !!r?.active; if (ok) { say('Saved on this device. Works in airplane mode.'); window.savedOffline = true; } else say(`Saving for offline play: ${n} of ${FILES.length} files. Keep this open.`); return ok; };
  const begin = async () => { try {
    if (await check()) { navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {}); return; }
    navigator.storage?.persist?.().catch(() => {});
    let r = await navigator.serviceWorker.getRegistration(); if (r?.active) for (const f of FILES) if (!await caches.match(f)) { const a = await fetch(f, { cache: 'no-store' }), k = (await caches.keys()).find(k => k.startsWith('moon-')); if (a.ok && k) await (await caches.open(k)).put(f, a); }   // something was cleared: put it back
    r = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
    while (!await check()) { if (!r.installing && !r.waiting && !r.active) throw new Error('not saved'); await new Promise(s => setTimeout(s, 700)); }
  } catch { say('Not saved for offline yet. Tap here to try again.'); el.style.pointerEvents = 'auto'; el.onclick = () => { el.onclick = null; begin(); }; } };
  begin();
})();
