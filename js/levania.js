// Somnium: one night on Kepler's Moon. The story, the creatures and the edge of the light. No graphics here, so it also runs in node.
// Everything the voice says is Kepler's own Latin (Somnium, 1634), spelling modernised, nothing added. Sources: notes/somnium.md
import { height } from './world.js';
const clamp = (x, a, b) => Math.min(Math.max(x, a), b), sm = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, turn = a => Math.atan2(Math.sin(a), Math.cos(a));
export const LINES = {
  sita: ['Quinquaginta millibus miliarium Germanicorum in aetheris profundo sita est Levania insula.', 'Fifty thousand German miles away, in the depths of the sky, lies the island Levania.'],
  iter: ['Iter ad eam hinc, vel ex ea in has terras, rarissime patet.', 'The way there from here, or from there to these lands, is very rarely open.'],
  umbra: ['Tenebras enim Telluris, quam longae illae sunt, confertim inhabitamus.', 'For we live crowded in the shadow of the Earth, all the length of it.'],
  navis: ['Quae ubi Levaniam attigerint, praesto sumus, quasi ex navi in terram exscendentes.', 'When it touches Levania we are there, as if stepping off a ship onto land.'],
  moles: ['Passim per solum dispersae moles figura nucum pinearum, per diem adustis corticibus,', 'Scattered over the ground are masses shaped like pine cones. By day their shells are scorched;'],
  edunt: ['vesperi quasi reclusis latebris animantia edunt.', 'at evening they open like hiding places, and living things come out.'],
  brevis: ['Incrementa fiunt celerrima; brevis vitae sunt omnia.', 'They grow very fast. All of them live a short life.'],
  nidus: ['Nullus Privolvis certus nidus, nulla habitatio stata.', 'The Privolvans have no fixed nest, no settled home.'],
  monstra: ['Quicquid vel terra nascitur, vel super terram ingreditur, monstrosae magnitudinis est.', 'Whatever is born of the ground, or walks on it, is of monstrous size.'],
  vipera: ['Natura viperina in universum praevalet.', 'On the whole, the serpent kind prevails.'],
  clavus: ['Stat igitur illis sua Volva quasi clavo caelis esset affixa.', 'Their Volva stands still, as if nailed to the sky.'],
  abdito: ['Frequenter admodum fit, ut Sole vix post corpus Volvae abdito,', 'It happens very often that, when the Sun has barely hidden behind the body of Volva,'],
  splendor: ['a parte opposita oriatur splendor, quasi Sole distento et totum Volvae corpus amplexo.', 'a radiance rises on the other side, as if the Sun had swollen and embraced all of Volva.'],
  specus: ['Ibi nos propere in speluncas et loca tenebrosa recipimus,', 'There we hurry into caves and dark places,'],
  sol: ['ne nos Sol, in aperto paulo post obruturus, optato diversorio eiciat, umbramque discedentem insequi cogat.', 'or the Sun, soon to overwhelm us in the open, will drive us from the shelter we chose and make us chase the departing shadow.'],
  redeunt: ['Quibusdam per diei aestum spiritus exhaustus, vitaque extincta, per noctem redeunt.', 'For some, breath is spent and life put out by the heat of the day. They come back in the night.'],
  ventus: ['Hucusque cum pervenissem somniando, ventus ortus cum strepitu pluviae somnum mihi dissolvit.', 'I had come this far in my dream when a wind rose with a rattle of rain, and broke my sleep.'],
};
export const DIR = [.9902, .1398], CAVE = [6560, 1480], HIDE = [-1800, 480], RING = 380;            // the light and the shadow both travel along DIR
// x, z, height. The first three stand on the way out, the rest wait along the way back
export const CONES = [[70, 130, 15], [-520, 20, 21], [-1230, 420, 26], [420, 640, 17], [1500, 330, 20], [2650, 980, 24], [3800, 800, 20], [5000, 1330, 27]], OUT = 3;
export const LEN = 320, STEP = 4, BIRTH = 34, SWARM = CONES.length * BIRTH, FAR = 1e6;
const lift = y => Math.max(y + 150, 0) * 2, along = (x, z) => x * DIR[0] + z * DIR[1];
export class Dream {
  constructor(seed = 7) {
    let s = seed; this.rnd = () => (s = Math.imul(s ^ s >>> 15, 2246822519) + 0x9e3779b9 | 0, (s >>> 0) / 4294967296);
    this.beat = 'day'; this.t = 0; this.all = 0; this.front = -FAR; this.back = -FAR; this.ev = []; this.q = []; this.quiet = 0; this.falls = 0; this.lost = 0; this.bond = 0; this.gap = FAR; this.warm = 0;
    this.cones = CONES.map(([x, z, h]) => ({ x, z, h, y: height(x, z), open: 0, on: 0, warm: 0 })); this.solids = this.cones.map(c => [c.x, c.z, c.h * .3, c.h * .92]);
    this.fly = Array.from({ length: SWARM }, (_, i) => ({ i, p: [0, 0, 0], v: [0, 0, 0], a: this.rnd() * 6.283, r: 5 + this.rnd() ** .7 * 24, h: -2 + this.rnd() * 17, k: .5 + this.rnd(), on: 0, sun: 0, age: 0, lead: i % 5 === 0 }));
    this.snake = { on: 0, p: [HIDE[0] - RING, 0, HIDE[1]], hd: 0, v: 0, s: 0, trail: [], look: 0, inn: 0, wave: 0 };
  }
  emit(k, d) { this.ev.push([k, d]); }
  go(b) { this.beat = b; this.t = 0; this.emit('beat', b); }
  say(...a) { this.q.push(...a); }                 // 'key' for the voice, ['words'] for the base, a number for a pause
  um(x, y, z) { const s = along(x, z), h = lift(y); return (1 - sm(this.front - h - 90, this.front - h + 90, s)) * sm(this.back + h - 60, this.back + h + 60, s); }
  get count() { let n = 0; for (const f of this.fly) n += f.on === 1; return n; }
  get goal() { return this.beat === 'nuces' ? this.next && [this.next.x, this.next.z] : this.beat === 'vipera' ? [this.snake.p[0], this.snake.p[2]] : this.beat === 'sol' ? CAVE : null; }
  get next() { return this.cones.slice(0, OUT).find(c => !c.on); }
  talk(dt) { this.quiet -= dt; if (this.quiet > 0 || !this.q.length) return; const l = this.q.shift(); if (typeof l === 'number') { this.quiet = l; return; } if (typeof l === 'string') { this.emit('voice', l); this.quiet = 2.6 + LINES[l][0].length * .062; } else { this.emit('radio', l[0]); this.quiet = 3.4; } }
  hatch(c, i) {
    c.on = 1; this.emit('open', c); for (let k = 0; k < BIRTH; k++) { const f = this.fly[i * BIRTH + k], a = this.rnd() * 6.283, e = this.rnd(); f.on = 1; f.age = -k * .045; f.sun = 0; f.p = [c.x + Math.cos(a) * c.h * .22, c.y + c.h * (.25 + e * .6), c.z + Math.sin(a) * c.h * .22]; f.v = [Math.cos(a) * 9, 5 + e * 9, Math.sin(a) * 9]; }
  }
  step(dt, L) {                                    // L: the ship
    this.t += dt; this.all += dt; const p = L.p, sp = L.speed, me = along(p[0], p[2]); this.talk(dt); const b = this.beat;
    if (b === 'day') { if (L.down) this.t = Math.min(this.t, .5); else { if (!this.a && this.t > 2) { this.a = 1; this.say(['You have the valley to yourself.']); } if (!this.b && this.t > 8) { this.b = 1; this.emit('cough'); this.quiet = Math.max(this.quiet, 1.6); this.say('sita', ['Say again? That was not us.'], .6, 'iter', ['The light is going. Look west.'], 0); } if (this.b && !this.q.length && this.quiet < 1.5) { this.go('umbra'); this.front = -9000; } } }
    else if (b === 'umbra') { this.front += dt * (this.front < me - 2500 ? 900 : 330); if (!this.c && this.front > me + 120) { this.c = 1; this.emit('dark'); this.q = []; this.quiet = 2.2; this.say('umbra', 'navis'); } if (this.c && this.t > 14 && this.front > me + 2500) { this.front = FAR; this.go('nuces'); this.say(.6, 'moles', 'edunt'); } }
    if (this.dark && b !== 'sol' && b !== 'umbra' || b === 'nuces') this.warmCones(dt, L);
    if (b === 'nuces' && (!this.next || this.t > 210) && this.t > 3) { if (!this.d) { this.d = 1; this.say('monstra'); this.emit('rumble', .6); } else if (!this.q.length && this.quiet < 2.2) { this.go('vipera'); this.rise(L); } }
    if (this.snake.on) this.crawl(dt, L);
    if (b === 'vipera') this.ride(dt, L);
    if (b === 'sol') this.race(dt, L);
    if (b === 'specus' && this.t > 3.2) this.wake(true);
    for (const c of this.cones) if (c.on) c.open = Math.min(1, c.open + dt * .45); this.swarm(dt, L);
  }
  warmCones(dt, L) { for (let i = 0; i < OUT; i++) { const c = this.cones[i]; if (c.on) continue; const d = Math.hypot(L.p[0] - c.x, L.p[2] - c.z), ok = d < 58 && L.p[1] < c.y + 60 && L.speed < 13; c.warm = clamp(c.warm + (ok ? dt / 2.2 : -dt * .25), 0, 1); if (c.warm >= 1) { this.hatch(c, i); const n = this.cones.slice(0, OUT).filter(c => c.on).length; this.say(...[['brevis'], ['nidus'], []][n - 1]); } } }
  // ---- the serpent
  rise(L) { const s = this.snake, a = Math.atan2(L.p[0] - HIDE[0], L.p[2] - HIDE[1]) + 1.15; s.p = [HIDE[0] + Math.sin(a) * RING, 0, HIDE[1] + Math.cos(a) * RING]; s.hd = a + Math.PI / 2; s.on = 1; s.v = 15; s.s = 0; s.p[1] = height(s.p[0], s.p[2]) - 14; s.trail = []; for (let i = 0; i <= LEN / STEP + 1; i++) s.trail.push([s.p[0] - Math.sin(s.hd) * i * STEP, s.p[1] - i * 1.2, s.p[2] - Math.cos(s.hd) * i * STEP]); this.emit('rise', s); this.say(1.4, 'vipera'); }
  crawl(dt, L) {
    const s = this.snake, race = this.beat === 'sol' || this.beat === 'specus', d = Math.hypot(L.p[0] - s.p[0], L.p[2] - s.p[2]); let want, v;
    if (race) { const dx = CAVE[0] + 30 - s.p[0], dz = CAVE[1] - s.p[2], off = Math.hypot(dx, dz); want = Math.atan2(dx, dz); const ahead = along(s.p[0], s.p[2]) - along(L.p[0], L.p[2]); v = clamp(L.speed + (190 - ahead) * .3, 46, 135); if (this.beat === 'specus' || off < 60 && s.p[0] > CAVE[0] - 45) s.inn = 1; if (s.inn) { want = Math.PI / 2; v = Math.max(v, 60); } }
    else { const x = s.p[0] - HIDE[0], z = s.p[2] - HIDE[1], r = Math.hypot(x, z), a = Math.atan2(x, z); want = a + Math.PI / 2 + clamp((r - RING) / 120, -1, 1); v = this.t < 5 ? 15 : d > 420 ? 13 : d > 140 ? 20 : 27; }
    s.v += clamp(v - s.v, -14 * dt, 22 * dt); const w = s.inn ? 0 : Math.sin(s.s / 26) * .5; s.hd += clamp(turn(want + w - s.hd), -1, 1) * dt * clamp(s.v / 22, .6, 2.4); s.s += s.v * dt; s.p[0] += Math.sin(s.hd) * s.v * dt; s.p[2] += Math.cos(s.hd) * s.v * dt;
    const g = s.inn ? s.fl ??= height(CAVE[0] - 60, CAVE[1]) : height(s.p[0], s.p[2]), up = g + (s.inn ? 7 : 5.5 + 5.5 * Math.sin(s.s / 21) + 3 * sm(120, 40, d)); s.p[1] += clamp(up - s.p[1], -26 * dt, 26 * dt); s.look += (sm(150, 60, d) - s.look) * Math.min(1, dt * 2);
    const T = s.trail; T[0] = s.p.slice(); while (Math.hypot(T[0][0] - T[1][0], T[0][1] - T[1][1], T[0][2] - T[1][2]) > STEP) { const a = T[1], b = T[0], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), k = STEP / l; T.splice(1, 0, [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]); if (T.length > LEN / STEP + 3) T.length = LEN / STEP + 3; }
    // her side is warm and heavy: touch it and you are shouldered away, not killed
    let hit = null, best = 1e9; for (let i = 0; i < T.length; i += 2) { const q = T[i], e = Math.hypot(L.p[0] - q[0], L.p[1] - q[1], L.p[2] - q[2]); if (e < best) { best = e; hit = q; } } s.near = best; this.bump = (this.bump || 0) - dt; if (best < 7 && !L.down) { const n = [L.p[0] - hit[0], L.p[1] - hit[1], L.p[2] - hit[2]].map(x => x / Math.max(best, .1)); for (let i = 0; i < 3; i++) { L.p[i] += n[i] * (7 - best); } const into = L.v[0] * n[0] + L.v[1] * n[1] + L.v[2] * n[2]; if (into < 6) for (let i = 0; i < 3; i++) L.v[i] += n[i] * (6 - into); if (this.bump < 0) { this.bump = .8; this.emit('nudge'); } }
  }
  ride(dt, L) {
    const s = this.snake, d = Math.hypot(L.p[0] - s.p[0], L.p[2] - s.p[2]), ok = Math.min(d, s.near + 25) < 95 && L.alt() < 60 && L.speed > 8 && Math.sin(L.hd) * Math.sin(s.hd) + Math.cos(L.hd) * Math.cos(s.hd) > -.2; this.beside = ok; this.bond = clamp(this.bond + (ok ? dt / 15 : -dt / 90), 0, 1); if (ok && !this.e && this.bond > .25) { this.e = 1; this.say('clavus'); } if (this.bond > .7 && !this.f) { this.f = 1; this.say('abdito', 'splendor'); }
    if ((this.bond >= 1 || this.t > 150) && !this.q.length && this.quiet < 1) { this.go('sol'); this.back = along(L.p[0], L.p[2]) - 2300; this.emit('sun'); this.say(['... hear us? The sun is coming up in the WEST ...'], 'specus', 'sol'); }
  }
  // ---- the light comes back
  chase(L) { this.a = this.b = this.c = this.d = this.e = this.f = 1; for (let i = 0; i < OUT; i++) { this.hatch(this.cones[i], i); this.cones[i].open = 1; } for (const f of this.fly) if (f.on) { f.p = [L.p[0] - 20 + this.rnd() * 40, L.p[1] + 5 + this.rnd() * 14, L.p[2] - 20 + this.rnd() * 40]; f.age = 9; } this.rise(L); this.q = []; this.snake.p = [L.p[0] + 60, height(L.p[0] + 60, L.p[2] + 45) + 5, L.p[2] + 45]; this.snake.hd = 1.5; this.snake.trail = this.snake.trail.map((_, i) => { const x = L.p[0] + 60 - i * STEP, z = L.p[2] + 45; return [x, height(x, z) + 5 + 5 * Math.sin(i * .19), z]; }); this.bond = 1; this.front = FAR; this.ev = []; this.go('sol'); this.back = along(L.p[0], L.p[2]) - 2300; this.emit('sun'); this.say('specus', 'sol'); }      // straight back to the race
  race(dt, L) {
    const p = L.p, me = along(p[0], p[2]); const g = me - this.back - lift(p[1]); this.gap = g; const q = clamp(.42 + L.accel * .06, .5, 1), v = this.t < 6 ? 60 : clamp(50 * q + (g - 230) * .15, 20 * q, 125); this.back += v * dt; this.pace = v;
    for (let i = OUT; i < this.cones.length; i++) { const c = this.cones[i]; if (!c.on && Math.hypot(p[0] - c.x, p[2] - c.z) < 75 && p[1] < c.y + 80) this.hatch(c, i); }
    const dx = p[0] - CAVE[0], dz = p[2] - CAVE[1], fl = height(CAVE[0] - 60, CAVE[1]);
    if (dx < -30 && dx > -1500 && Math.abs(dz) < 1100) { const w = turn(Math.atan2(-dx + 25, -dz) - L.hd), k = clamp(w, -1, 1) * dt * (.4 + .6 * sm(-620, -420, dx)) * sm(-1500, -1200, dx); if (Math.abs(w) < 1.4) { L.hd += k; const c = Math.cos(k), s = Math.sin(k), vx = L.v[0], vz = L.v[2]; L.v[0] = vx * c + vz * s; L.v[2] = vz * c - vx * s; if (L.lev > .3) L.lev = .3; } if (dx > -380 && Math.abs(dz) < 330) { const j = Math.min(1, dt * 6); L.v[1] += (clamp((fl + 17 - p[1]) * 1.1, -34, 34) - L.v[1]) * j; L.v[2] += (clamp(-dz * 1.3, -90, 90) - L.v[2]) * j; if (L.v[0] > 85) L.v[0] += (85 - L.v[0]) * j; else if (L.v[0] < 30) L.v[0] += 24 * dt; } }      // the cave draws you in
    if (dx > -34 && dx < 60 && Math.abs(dz) < 48 && p[1] < fl + 110) { this.go('specus'); this.emit('cave'); return; }
    if (g < -20) { this.caught = (this.caught || 0) + dt; if (this.caught > 1.1) this.wake(false); } else this.caught = 0;
  }
  wake(safe) { if (this.beat === 'wake') return; this.safe = safe; this.saved = safe ? this.count : 0; this.go('wake'); this.q = []; }
  tumble(L) { this.falls++; let k = 14; for (const f of this.fly) if (f.on === 1 && k-- > 0) { f.on = 2; this.lost++; } if (this.beat === 'sol') this.back = Math.min(this.back, along(L.p[0], L.p[2]) - lift(L.p[1]) - 900); }
  // ---- the winged ones
  swarm(dt, L) {
    const n = this.beat === 'nuces' ? this.next : null, sun = this.beat === 'sol', top = Math.max(26, sun ? 92 : L.speed * 1.15 + 8), hx = Math.sin(L.hd), hz = Math.cos(L.hd), T = this.all; let near = 0;
    for (const f of this.fly) {
      if (f.on === 0) continue; f.age += dt; if (f.age < 0) continue;
      if (f.on === 2) { f.v[1] -= 1.622 * dt; const g = height(f.p[0], f.p[2]) + .3; for (let i = 0; i < 3; i++) f.p[i] += f.v[i] * dt; if (f.p[1] < g) { f.p[1] = g; f.v = [0, 0, 0]; } continue; }
      const a = f.a + T * (.5 + f.k * .5); let x, y, z; if (n && f.lead && f.age > 5) { x = n.x + Math.cos(a) * 11; z = n.z + Math.sin(a) * 11; y = n.y + n.h + 4 + (f.i % 40) * 1.6; } else { const bk = 5 + L.speed * .13 + f.k * 5; x = L.p[0] - hx * bk * (f.i % 3 ? 1 : -1.7) + Math.cos(a) * f.r; z = L.p[2] - hz * bk * (f.i % 3 ? 1 : -1.7) + Math.sin(a) * f.r; y = Math.max(L.p[1] + f.h + Math.sin(T * 1.3 + f.i) * 2, height(x, z) + 2.5); }
      const dx = x - f.p[0], dy = y - f.p[1], dz = z - f.p[2], d = Math.hypot(dx, dy, dz) || 1, v = Math.min(top * (.86 + f.k * .14), d * 1.5 + 5), c = Math.min(1, dt * (1.6 + f.k)); f.v[0] += (dx / d * v - f.v[0]) * c; f.v[1] += (dy / d * v - f.v[1]) * c; f.v[2] += (dz / d * v - f.v[2]) * c; for (let i = 0; i < 3; i++) f.p[i] += f.v[i] * dt; const g = height(f.p[0], f.p[2]) + 1.4; if (f.p[1] < g) f.p[1] = g;
      if (sun && this.t > 3) { const lit = 1 - this.um(...f.p); f.sun = Math.max(0, f.sun + (lit > .5 ? dt : -dt)); if (f.sun > .9) { f.on = 2; this.lost++; near++; } }
    } if (near) this.emit('fall', near); if (this.lost > 5 && sun && !this.h && !this.q.length && this.quiet < 0) { this.h = 1; this.say('redeunt'); }
  }
}
