// Every flight: where it starts, where it must end, and what goes wrong. No graphics, so the tests can fly it all.
import { height, spot, FT, G, rocksNear } from './world.js'; import { judge, SHIPS } from './physics.js';
const RAD = Math.PI / 180, clamp = (x, a, b) => Math.min(Math.max(x, a), b);
export const SITE = [-28, 6];                      // Challenger's planned spot; the boulders lying across it are ours
export function rng(seed) { let s = seed * 7919 + 13 | 0; return () => { s = Math.imul(s ^ s >>> 15, 2246822519) + 0x9e3779b9 | 0; let t = Math.imul(s ^ s >>> 13, 3266489917); return ((t ^ t >>> 16) >>> 0) / 4294967296; }; }
const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const turn = (ax, a) => [ax[0] * Math.sin(a / 2), ax[1] * Math.sin(a / 2), ax[2] * Math.sin(a / 2), Math.cos(a / 2)];

// The real thing: the last kilometre of Apollo 17
export function START(o = {}) {
  const r = o.vary ? (a, b) => a + Math.random() * (b - a) : (a, b) => (a + b) / 2, a = r(-.45, .45), d = r(1750, 2050), x = SITE[0] + Math.cos(a) * d, z = SITE[1] + Math.sin(a) * d, sp = r(54, 62);
  return { p: [x, height(...SITE) + 1000, z], v: [-Math.cos(a) * sp, -r(66, 74) * FT, -Math.sin(a) * sp], q: qmul(turn([0, 0, -1], 24 * RAD), turn([0, 1, 0], -Math.PI / 2)), fuel: o.fuel ?? 1170, target: SITE.slice(), steady: o.steady };
}

// ---------------------------------------------------------------- places
// at: world metres. ring: radius to land inside. from: compass bearing you arrive from. alt, dist, fall, speed: metres and m/s at the start.
// fuel: seconds of hovering in the tanks. fail: what breaks, and when (h = height in metres it starts).
const alley = (x, z, bearing, half, len, seed, n = 46) => { const r = rng(seed), c = Math.cos(bearing * RAD), s = Math.sin(bearing * RAD), o = []; for (let i = 0; i < n; i++) { const side = i % 2 ? 1 : -1, along = (r() * 2 - 1) * len, R = i < n * .55 ? 1.5 + r() * 1.7 : .6 + r() * 1.5, off = side * (half + R + (i < n * .55 ? r() * 1.6 : 4 + r() * 20)); const X = x + s * along + c * off, Z = z - c * along + s * off; if (!o.some(q => Math.hypot(q[0] - X, q[1] - Z) < .85 * (q[2] + R))) o.push([X, Z, R]); } return o; };
export const PLACES = [
  { id: 'first', find: "The ground is real. The height map of this valley was made from orbit by NASA's Lunar Reconnaissance Orbiter.", name: 'First steps', place: 'valley', at: [212, 224], ring: 15, from: 82, alt: 180, dist: 70, fall: 9, speed: 4, fuel: 92, order: 'Land inside the ring.', tip: 'Left thumb: lever up to brake, down to drop. Right thumb: push where you want to go, let go to stop.' },
  { id: 'rover', find: 'The Apollo 17 crew mended a broken fender on their rover with four maps and duct tape.', name: 'Stranded rover', place: 'valley', at: [-140, 322], ring: 9, from: 70, alt: 300, dist: 130, fall: 26, speed: 9, fuel: 80, prop: { kind: 'rover', dx: -17, dz: 5, keep: 11.5 }, order: 'Two people are waiting beside a dead rover. Land close, but not so close that your engine sandblasts them.', tip: 'Fall fast and brake late. Hovering is what empties the tanks.' },
  { id: 'alley', find: "These boulders are ours. The valley's real ones rolled down from the mountains and left tracks.", name: 'Boulder alley', place: 'valley', at: [-308, 226], ring: 7, from: 95, alt: 320, dist: 120, fall: 30, speed: 9, fuel: 72, rocks: alley(-308, 226, 95, 7.6, 34, 5), order: 'The gap is about fifteen metres wide. Your legs need nine and a half.', tip: 'Stop dead above the gap first. Then go straight down.' },
  { id: 'rim', find: 'The orange soil is volcanic glass, about three and a half billion years old. Apollo 17 found it on this rim.', name: 'Shorty\'s rim', place: 'shorty', at: [-4113, -797], ring: 7, from: 100, alt: 340, dist: 130, fall: 32, speed: 10, fuel: 70, orange: [-4117, -805, 5], order: 'Set down on the lip of Shorty crater, beside the orange soil. Past the edge it drops fourteen metres.', tip: 'If it goes wrong, pull Abort. It only works while you still have height.' },
  { id: 'sun', name: 'Into the sun', place: 'valley', at: [76, -56], ring: 8, from: 258, alt: 360, dist: 170, fall: 34, speed: 13, fuel: 70, order: 'You come in over the boulder field with the sun straight in your eyes. The clear ground is on the far side.', tip: 'Every shadow points at you. Black means a boulder or a hole.' },
  { id: 'drop', find: 'There is no air here. A parachute would have done nothing.', name: 'The long drop', place: 'valley', at: [190, 100], ring: 10, from: 88, alt: 1300, dist: 160, fall: 48, speed: 5, fuel: 82, order: 'Thirteen hundred metres, straight down. Brake at the last possible moment.', tip: 'Drop the lever, wait for the gauge, then slam it to the top.' },
  { id: 'dark', find: 'On the height map, Camelot is about 700 metres across and 80 deep.', name: 'Into the dark', place: 'camelot', at: [-1117, -139], ring: 11, from: 80, alt: 330, dist: 150, fall: 30, speed: 10, fuel: 68, order: 'The floor of Camelot crater has not seen the sun this morning. Land on it.', tip: 'Below the shadow line you have only your dials.' },
  { id: 'shelf', find: 'The North Massif climbs about 1,400 metres above its foot. You landed on the first hundred.', name: 'Mountain shelf', place: 'massif', at: [259, -3061], ring: 8, from: 165, alt: 330, dist: 190, fall: 30, speed: 14, fuel: 72, order: 'A ledge on the North Massif, a hundred metres above the valley. The mountain comes up at you as you fly in.', tip: 'Height is measured to the ground below you, and that ground is climbing.' },
  { id: 'challenger', find: 'The real one has stood here since December 14, 1972, when the crew left on its upper half.', name: 'Beside Challenger', place: 'valley', at: [5, 20], ring: 8, from: 75, alt: 360, dist: 150, fall: 34, speed: 11, fuel: 70, clear: [[0, 0, 8], [5, 20, 9]], prop: { kind: 'stage', x: 0, z: 0, keep: 14.5 }, dusty: 1.7, order: 'Her descent stage still stands where Cernan left it. Land beside it through the dust, and do not scour it.', tip: 'In thick dust, trust the drift dial, not the ground.' },
  { id: 'blind', name: 'Blind', place: 'massif', at: [421, -2839], ring: 10, from: 95, alt: 340, dist: 140, fall: 32, speed: 10, fuel: 68, fail: { radar: 170 }, order: 'Your landing radar is going to fail. Finish without it.', tip: 'Watch your own shadow. When it touches your feet, you are down.' },
  { id: 'pit', find: 'Shorty is 110 metres across and up to 14 deep. The Apollo 17 crew stopped at the edge.', name: 'The pit', place: 'shorty', at: [-4179, -809], ring: 7, from: 92, alt: 330, dist: 120, fall: 32, speed: 9, fuel: 68, order: 'The floor of Shorty itself: a hole 110 metres wide and fourteen deep, half of it black.', tip: 'Get over the middle before you go below the rim.' },
  { id: 'broken', name: 'Broken bird', place: 'camelot', at: [-907, 89], ring: 9, from: 85, alt: 380, dist: 150, fall: 34, speed: 11, fuel: 104, fail: { quad: 300, surge: 230, leak: 170 }, order: 'Half your thrusters are dead, the throttle is sticking and the tanks are leaking. Bring her down anyway.', tip: 'She turns slowly now. Lean early, and level out early.' },
];
export const FAILS = { quad: ['Thrusters out', 'She turns at half speed'], surge: ['Throttle sticking', 'Engine is all or nothing'], leak: ['Fuel leak', 'Tanks are draining'], radar: ['Radar out', 'No height, no fall speed'], alarm: ['1202', 'Program alarm'] };
const LEAK = 2.2;                                  // kg/s

export const fuelFor = (sec, dry, S) => { const k = G / ((S ? S.isp : 300) * 9.80665); return dry * sec * k / (1 - sec * k) + (S && S.k < .5 ? 1 : 8); };   // kilograms that hover for this many seconds
export function flight(m, o = {}) {                // a starting state for one place
  const b = (m.from + (o.turn || 0)) * RAD, dx = -Math.sin(b), dz = Math.cos(b), x = m.at[0] - dx * m.dist, z = m.at[1] - dz * m.dist, back = 10 * RAD;   // (dx, dz) = the way you are going
  const S = SHIPS[m.ship || 'lm'], cargo = m.load ? m.load.m : 0;
  return { ship: S.id, load: m.load, p: [x, height(...m.at) + S.cg + m.alt, z], v: [dx * m.speed, -m.fall, dz * m.speed], q: qmul(turn([-dz, 0, dx], back), turn([0, 1, 0], Math.atan2(dx, dz))), fuel: fuelFor(m.fuel, S.id === 'lm' ? 7747 : S.dry + cargo, S), mode: 'P66', rod: -m.fall, easy: o.easy !== false, target: m.at.slice() };
}
export function breakdowns(L, m, seen) {           // switch faults on as the ship passes their heights; returns the ones that have just begun
  const out = []; for (const [k, h] of Object.entries(m.fail || {})) if (!seen[k] && L.alt() < h && !L.asc) { seen[k] = 1; if (k === 'leak') L.fail.leak = LEAK; else if (k !== 'alarm') L.fail[k] = 1; out.push(k); } return out;
}

// ---------------------------------------------------------------- calls: other ships, other jobs
// stops: land inside each ring in turn on one tank. air: seconds before the stranded astronaut runs out. load: what hangs under the lifter.
export const CALLS = [
  { id: 'hops', name: 'Out of air', ship: 'flyer', place: 'valley', from: 80, alt: 60, dist: 110, fall: 3, speed: 8, fuel: 255, air: 140, stops: [
      { at: [-164, 202], ring: 7, who: 'depot', mass: 25, done: 'Oxygen aboard. Go and get her.', cue: 'Land at the depot for oxygen' },
      { at: [-416, 232], ring: 6, who: 'man', mass: 160, seat: true, done: 'She is strapped in. Take her home.', cue: 'Land beside her' },
      { at: [-140, 322], ring: 6, who: 'home', cue: 'Land beside the base' }],
    props: [{ kind: 'crate', x: -170, z: 193, keep: 3 }, { kind: 'man', x: -420, z: 224, keep: 4.5 }, { kind: 'habitat', x: -128, z: 336, keep: 6 }],
    order: 'A geologist is stranded and her air is running out. Fetch oxygen from the depot, land beside her, and bring her home. Three landings, one tank.', tip: 'Push the lever to the top to take off again. She flies much faster than the lander, so start stopping early.', marks: ['Everyone home', 'Every stop within 2 m', '30 s of air to spare'] },
  { id: 'supply', name: 'Supply drop', ship: 'lifter', place: 'valley', at: [190, 100], ring: 6, from: 88, alt: 95, dist: 190, fall: 1, speed: 7, fuel: 135, load: { kind: 'crate', m: 2200, h: 2.6 },
    props: [{ kind: 'habitat', x: 178, z: 116, keep: 7 }],
    order: 'Two tonnes of food and water hang eleven metres below you. Set them down on the pad beside the base, then let go.', tip: 'Nothing stops a swing up here. Move gently, stop early, and wait for the load to hang still.', marks: ['On the pad', 'Within 1.5 m', 'Set down softly'] },
  { id: 'storm', name: 'Run for it', ship: 'runner', place: 'camelot', run: true, time: 62, speed: 20, hold: 4, from: 90, start: [-430, -60], ...course(),
    order: 'A meteorite shower is coming down and the shelter door is closing. Go flat out across Camelot crater: over the rim, down through the dark, and up the far side.', tip: 'Right thumb steers; push up for speed. Left thumb sets your height. Low flying, light gates and near misses build your streak.', marks: ['Through the door', 'Every gate', '5 close calls'] },
  { id: 'catch', name: 'The catch', ship: 'catcher', place: 'valley', dive: true, at: [190, 100], spot: [190, 100], ring: 7, from: 88, fuel: 150,
    order: 'A flyer is falling, its engine dying, with the pilot still aboard. Dive after it in the lifter, hook it on your cable, and stop before you both hit the ground.', tip: 'The computer matches the fall. Right thumb slides you over the flyer, left thumb lowers the hook. Come in slowly or it bounces off.', marks: ['Pilot safe', 'Three in a row', 'Hooked under 1.5 m/s'] },
  { id: 'trouble', name: 'Bad day', ship: 'lm', place: 'valley', trouble: true, at: [212, 224], ring: 15, from: 82, alt: 420, dist: 110, fall: 14, speed: 5, fuel: 112,
    order: 'Things are going to break on the way down, and nobody will tell you what. Watch the ship and the dials, then hit the right switch.', tip: 'A thruster that will not stop: Jets. Fuel racing away: Tanks. Numbers frozen: Radar. Lever does nothing: Engine. A wrong switch locks the panel for 3 seconds.', marks: ['Down safely', 'No wrong switches', 'Three in a row'] },
];
export const SWITCHES = { jets: ['Jets', 'One thruster will not stop'], tanks: ['Tanks', 'Fuel is racing away'], radar: ['Radar', 'The numbers have stopped'], engine: ['Engine', 'The lever does nothing'] };
export const worse = (m, n) => ({ ...m, tier: n, count: Math.min(2 + n, 8), gap: Math.max(10 - 1.3 * n, 4), base: Math.min(.8 + .12 * n, 1.03), grow: .012 + .016 * n, drain: 34 + 6 * n });      // each landing leads to a worse day
export function flip(L, m, k) {                    // the player throws a switch: 'locked', 'wrong' or 'fixed'
  if (m.lock > 0) return 'locked'; const f = m.live[k]; if (!f) { m.lock = 3; m.wrong++; return 'wrong'; }
  delete m.live[k]; m.took.push(f.t); if (k === 'jets') L.fail.jet = 0; if (k === 'tanks') L.fail.leak = 0; if (k === 'engine') L.fail.stuck = 0; return 'fixed';
}
function troubles(L, m, dt, rnd) {
  const out = [], h = L.low(); m.t += dt; m.lock = Math.max(0, m.lock - dt); for (const k in m.live) m.live[k].t += dt;
  if (L.down || !L.on) return out;
  if (m.broke < m.count && h > 40 && (m.t > m.next || h < m.alt * (1 - (m.broke + 1) / (m.count + 1.2)))) {
    const free = m.only ? [m.only] : Object.keys(SWITCHES).filter(k => !m.live[k] && k !== m.last && !(k === 'radar' && m.live.engine) && !(k === 'engine' && m.live.radar)); if (free.length) { const k = free[Math.floor(rnd() * free.length)], a = rnd() * 6.283; m.live[k] = { t: 0, h, v: -L.v[1] }; m.last = k; m.broke++; m.next = m.t + m.gap * (.8 + .4 * rnd());
      if (k === 'jets') L.fail.jet = { d: [Math.cos(a), Math.sin(a)], t: 0, base: m.base, grow: m.grow }; if (k === 'tanks') L.fail.leak = m.drain; if (k === 'engine') L.fail.stuck = (h < (m.tier < 2 ? 170 : 110) || rnd() < .4 ? 1.8 : .42) * G; out.push(['broke', k]); } }
  return out;
}
export function catchStart(m, o = {}) {            // you above and to one side, the flyer already falling
  const S = SHIPS.catcher, a = m.from * RAD, r = o.rnd || Math.random, b = r() * 6.283, y = height(...m.at) + SHIPS.flyer.cg + m.high, p = [m.at[0], y, m.at[1]], v = [0, -m.fall, 0];
  return { ship: 'catcher', p: [p[0] + Math.cos(b) * m.side, y + m.above, p[2] + Math.sin(b) * m.side], v: v.slice(), q: turn([0, 1, 0], Math.atan2(-Math.cos(b), -Math.sin(b))), fuel: fuelFor(m.fuel, S.dry, S), mode: 'P66', easy: o.easy !== false, target: m.at.slice(), prey: { p, v, g: m.g, kick: m.kick, reach: m.reach, rnd: r } };
}
function falling(L, m, dt) {
  const out = []; m.t += dt; if (L.prey.lost && !m.failed) { m.failed = 'late'; out.push(['late']); } if (L.load && !m.failed) { const l = L.load; m.at = [l.p[0], l.p[2]]; if (l.on) m.failed = 'low'; else if (!m.over && L.v[1] > -1.5 && l.v[1] > -2.5) { m.over = 1; m.spare = L.low(); out.push(['stopped', m.spare]); } } return out;
}
function course() {                                // light gates [x, z, half width], and boulders strewn between them, never in a gate or in the dark
  const gates = [[-540, -64, 7], [-640, -80, 7], [-745, -112, 7], [-850, -138, 8], [-960, -146, 8], [-1070, -134, 7], [-1175, -110, 7], [-1280, -112, 7], [-1385, -138, 7], [-1490, -152, 7], [-1595, -140, 7], [-1700, -118, 20]], r = rng(41), rocks = [], clear = [];
  const P = [[-430, -60], ...gates]; for (let i = 1; i < P.length; i++) { const [x0, z0] = P[i - 1], [x1, z1] = P[i], l = Math.hypot(x1 - x0, z1 - z0), nx = -(z1 - z0) / l, nz = (x1 - x0) / l; for (let d = 0; d < l; d += 10) clear.push([x0 + (x1 - x0) * d / l, z0 + (z1 - z0) * d / l, x0 + (x1 - x0) * d / l < -830 && x1 > -1130 ? 11 : 4]);
    if (x1 < -790 && x1 > -1140) continue; const put = (t, side, R) => { const x = x0 + (x1 - x0) * t + nx * side, z = z0 + (z1 - z0) * t + nz * side; if (!rocks.some(q => Math.hypot(q[0] - x, q[1] - z) < q[2] + R + (q[2] > 5.9 ? 9 : 5.5)) && !gates.some(g => Math.hypot(g[0] - x, g[1] - z) < g[2] + R + 3)) rocks.push(R > 5.9 ? [x, z, R, .1] : [x, z, R]); };
    if (i > 1) put(.5 + .04 * r(), (i % 2 ? 1 : -1) * (r() < .25 ? -1 : 1) * (3.6 + 1.8 * r()) * (i === 2 ? 1.7 : 1.15), 6 + r()); for (let k = 0; k < (i === 1 ? 8 : 22); k++) { const e = r() < .5 ? -1 : 1; put(.14 + .74 * r(), e * (9 + 27 * r()), 1.6 + 2.8 * r() ** 1.6); }; }
  return { gates, rocks, clear, at: gates[0].slice(0, 2), ring: gates[0][2] };
}
export const holdOf = u => 1.1 + 24 * u * u, leverOf = h => Math.sqrt((h - 1.1) / 24);      // lever to metres above the ground
export function runStart(m) { const [x, z] = m.start, d = [m.gates[0][0] - x, m.gates[0][1] - z], l = Math.hypot(...d), dx = d[0] / l, dz = d[1] / l; return { ship: 'runner', p: [x, height(x, z) + SHIPS.runner.cg + m.hold, z], v: [dx * m.speed, 0, dz * m.speed], q: turn([0, 1, 0], Math.atan2(dx, dz)), fuel: 75, mode: 'P66', easy: true, hold: m.hold, target: m.at.slice() }; }
const alongOf = (m, i) => { const a = i ? m.gates[i - 1] : m.start, b = m.gates[i], c = m.gates[i + 1] || b, u = [b[0] - a[0], b[1] - a[1]], w = [c[0] - b[0], c[1] - b[1]], n = v => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l]; }, p = n(u), q = c === b ? p : n(w); return n([p[0] + q[0], p[1] + q[1]]); };      // a gate faces halfway between the way in and the way out
export const gateFace = m => m.gates.map((g, i) => alongOf(m, i));
export const TALL = 8; const HIGH = 9;                         // gate height; how high you may go before the streak breaks
function running(L, m, dt, rnd) {
  const out = [], [px, , pz] = L.p, h = L.alt(), sp = Math.hypot(L.v[0], L.v[2]); m.left -= dt; m.t += dt;
  const lose = why => { if (m.chain > 1) out.push(['lost', why]); m.chain = 1; };
  if (m.over) return out; if (m.left <= 0) { m.failed = 'door'; return [['door']]; }
  m.top = Math.max(m.top, sp); if (h < 6 && sp > 12) { const g = 12 * clamp((6.5 - h) / 4.5, 0, 1) * m.chain * dt; m.low += dt; m.pts += g; m.ptLow += g; } m.high = h > HIGH ? m.high + dt : 0; if (m.high > .9) lose('Too high');
  { const g = m.gates[m.leg], [ax, az] = alongOf(m, m.leg), a = (px - g[0]) * ax + (pz - g[1]) * az, s = Math.abs((px - g[0]) * -az + (pz - g[1]) * ax), last = m.leg === m.gates.length - 1; if (a > 0) { const ok = s < g[2] && h < TALL + .3; if (last) { if (s < 45 && a < 45 && h < TALL + .3) { m.over = 1; m.hits++; out.push(['home']); } else m.past = 1; } else { if (ok) { m.hits++; m.chain = Math.min(m.chain + 1, 20); m.pts += 40 * m.chain; m.ptGate += 40 * m.chain; out.push(['gate', m.chain]); } else { lose('Missed the gate'); out.push(['miss', m.leg]); } m.leg++; m.at = m.gates[m.leg].slice(0, 2); m.ring = m.gates[m.leg][2]; } } }
  m.cool -= dt; const near = new Map(); for (const r of rocksNear(px, pz, 5, m._r)) { if (r.r < .7) continue; const d = Math.hypot(r.x - px, r.y - L.p[1], r.z - pz) - r.r - .75, was = m.seen.get(r); near.set(r, d); if (was !== undefined && d > was && was < 2.4 && m.cool <= 0 && sp > 14 && !m.took.has(r)) { m.took.add(r); m.cool = .25; m.close++; m.chain = Math.min(m.chain + 1, 20); const g = 25 * m.chain * (was < 1 ? 2 : 1); m.pts += g; m.ptNear += g; m.best = Math.min(m.best, was); out.push(['close', Math.max(was, .1), r]); } } m.seen = near; m.bestChain = Math.max(m.bestChain, m.chain);
  // the shower: most fall beside the line, some straight ahead of you
  m.next -= dt; if (m.next <= 0 && m.leg < m.gates.length - 1) { m.next = lerp(2.6, 1.3, m.leg / m.gates.length) * (.7 + .6 * rnd()); const ahead = sp * (1.5 + .7 * rnd()), side = rnd() < .22 ? (rnd() - .5) * 5 : (rnd() < .5 ? -1 : 1) * (9 + 22 * rnd()), [dx, dz] = L.dir, x = px + dx * ahead - dz * side, z = pz + dz * ahead + dx * side; m.pits.push({ x, z, t: 0, r: 2 + rnd() * 1.6 }); if (m.pits.length > 3) m.pits.shift(); out.push(['strike', m.pits[m.pits.length - 1]]); }
  for (const q of m.pits) { q.t += dt; const d = Math.hypot(q.x - px, q.z - pz); if (!q.hit && q.t < 2.6 && d < q.r + .8 && h < 14) { q.hit = 1; const [dx, dz] = L.dir, s = (px - q.x) * -dz + (pz - q.z) * dx > 0 ? 1 : -1; L.v[1] += 2.6; L.v[0] += -dz * s * 3.5; L.v[2] += dx * s * 3.5; m.knocks++; lose('Blown off your line'); out.push(['knock']); } }
  return out;
}
const lerp = (a, b, k) => a + (b - a) * k;
// each pilot you save leads to another, lower down and in more trouble
export const harder = (m, n) => ({ ...m, tier: n, high: Math.max(640 - 75 * n, 300), fall: 9 + 1.5 * n, g: .8 + .05 * Math.min(n, 6), kick: 2.6 + .45 * n, reach: Math.max(2.6 - .3 * n, 1.4), side: 60 - 5 * Math.min(n, 5), above: 75 - 7 * Math.min(n, 5) });
export const fresh = m => m.trouble ? { ...worse(m, m.tier || 0), t: 0, next: 4, broke: 0, live: {}, last: '', lock: 0, wrong: 0, took: [], over: 0 } : m.dive ? { ...harder(m, m.tier || 0), at: m.spot.slice(), t: 0, failed: '', over: 0, spare: 0 } : m.run ? { ...m, past: 0, at: m.gates[0].slice(0, 2), ring: m.gates[0][2], leg: 0, left: m.time, t: 0, chain: 1, bestChain: 1, pts: 0, ptLow: 0, ptGate: 0, ptNear: 0, hits: 0, close: 0, low: 0, high: 0, top: 0, best: 9, cool: 0, knocks: 0, next: 4, pits: [], seen: new Map(), took: new Set(), _r: [], failed: '', over: 0 } : m.stops ? { ...m, ...m.stops[0], leg: 0, left: m.air, hold: 0, misses: [], told: 0, aboard: false, failed: '', blast: false, final: false, spare: 0 } : { ...m, over: 0 };        // one flight's own copy
const near = (m, x, z) => (m.props || []).some(p => p.keep && Math.hypot(p.x - x, p.z - z) < p.keep);
export function progress(L, m, dt, rnd = Math.random) {                // moves a call along; returns what just happened
  const out = []; if (L.wreck) return out; if (m.run) return running(L, m, dt, rnd); if (m.dive) return falling(L, m, dt); if (m.trouble) return troubles(L, m, dt, rnd);
  if (m.stops) {
    if (!m.aboard && (m.left -= dt) <= 0 && !m.failed) { m.failed = 'air'; out.push(['air']); }
    const lastLeg = m.leg === m.stops.length - 1, off = Math.hypot(L.p[0] - m.at[0], L.p[2] - m.at[1]), set = !L.on && L.rest > .35 && L.tilt < 30;
    if (set && off <= m.ring && !lastLeg && !m.failed) { m.hold += dt; if (m.hold > 1.3) { const s = m.stops[m.leg]; m.misses.push(off); m.blast ||= near(m, L.p[0], L.p[2]); L.extra += s.mass || 0; if (s.seat) { m.aboard = true; m.spare = m.left; } m.hold = 0; m.told = 1; m.leg++; Object.assign(m, { who: null, seat: false }, m.stops[m.leg]); out.push(['stop', s.done]); } }
    else if (set && off > m.ring && !m.told) { m.told = 1; out.push(['far', off]); }
    if (!L.on && L.rod > .3 && L.rest > .3) { if (L.restart()) { m.told = 0; m.hold = 0; } }
    m.final = lastLeg && off <= m.ring;
  } else if (m.load) { const l = L.load; if (!l.hung && l.still > .9) m.over = 1; }
  return out;
}
export function gradeCall(L, m) {
  if (m.dive) { const l = L.load, y = L.prey, c = (x, a, b) => clamp((b - x) / (b - a), 0, 1), r = { kind: L.wreck ? 'lost' : 'good', miss: 0, vy: 0, vh: 0, tilt: 0, stroke: 0, nerve: 0, names: m.marks, fuelLeft: L.hoverSec, safe: !L.wreck, inside: true }; r.ok = r.pass = !!(r.safe && m.over && l); r.bull = r.pass && (m.tier || 0) >= 2; r.late = r.pass && y.vr <= 1.5; r.rows = [['Height to spare', 600 * clamp(m.spare / 350, 0, 1), 600], ['Clean hook', 400 * c(y.vr, .8, 4), 400], ...(m.tier ? [['Pilots before', 1000 * m.tier, 0]] : [])].map(([n, v, x]) => [n, r.pass ? Math.round(v) : 0, x]); r.score = Math.round(r.rows.reduce((a, x) => a + x[1], 0) * (L.byHand ? 1.25 : 1)); return r; }
  if (m.run) { const r = { kind: L.wreck ? 'lost' : 'good', miss: 0, vy: 0, vh: 0, tilt: 0, stroke: 0, nerve: 0, names: m.marks, fuelLeft: L.hoverSec, safe: !L.wreck && !!m.over, inside: !!m.over }; r.ok = r.pass = r.safe; r.bull = r.pass && m.hits === m.gates.length; r.late = r.pass && m.close >= 5; const door = Math.round(20 * Math.max(m.left, 0)); r.rows = [['Low flying', m.ptLow], ['Gates', m.ptGate], ['Close calls', m.ptNear], ['Time to spare', door]].map(([n, v]) => [n, r.pass ? Math.round(v) : 0]); r.score = r.rows.reduce((a, x) => a + x[1], 0); return r; }
  const r = judge(L, m.at), c = (x, a, b) => clamp((b - x) / (b - a), 0, 1), bad = ['lost', 'tipped', 'damaged'].includes(r.kind); r.fuelLeft = L.hoverSec; r.nerve = 0; r.names = m.marks;
  if (m.trouble) { const left = Object.values(m.live).map(f => f.t), all = m.took.concat(left), avg = all.reduce((a, x) => a + x, 0) / Math.max(all.length, 1); r.safe = !['lost', 'tipped'].includes(r.kind); r.ok = r.safe && !bad; r.inside = r.miss <= m.ring; r.pass = r.ok && r.inside; r.bull = r.pass && !m.wrong; r.late = r.pass && (m.tier || 0) >= 2; r.avg = avg; r.rows = [['Quick thinking', 500 * c(avg, 1.2, 7), 500], ['Right first time', 200 / (1 + m.wrong), 200], ['Softness', 100 * c(r.vy, 3, 10) + 50 * c(r.vh, .5, 5), 150], ['Fuel', 150 * clamp(L.hoverSec / 40, 0, 1), 150], ...(m.tier ? [['Landings before', 1000 * m.tier, 0]] : [])]; }
  else if (m.stops) { const all = [...m.misses, r.miss], worst = Math.max(...all); r.safe = r.kind !== 'lost' && r.kind !== 'tipped' && !m.failed; r.ok = r.safe && !bad; r.inside = m.final; r.blast = !!m.blast || near(m, L.p[0], L.p[2]); r.pass = r.ok && !!m.final && !r.blast; r.bull = r.pass && worst <= 2; r.late = r.pass && m.spare >= 30; r.air = m.spare;
    r.rows = [['Marks', 400 * all.reduce((a, x) => a + c(x, .5, 7), 0) / all.length, 400], ['Air left', 300 * clamp((m.spare || 0) / 40, 0, 1), 300], ['Softness', 100 * c(r.vy, 3, 10) + 50 * c(r.vh, .5, 5), 150], ['Fuel', 150 * clamp(L.hoverSec / 45, 0, 1), 150]]; }
  else { const l = L.load, b = [l.p[0] - l.up[0] * l.h, l.p[2] - l.up[2] * l.h]; r.miss = Math.hypot(b[0] - m.at[0], b[1] - m.at[1]); r.hit = l.hit; r.safe = !L.wreck; r.broke = l.hit > 3; r.ok = r.safe && m.over && !r.broke; r.inside = r.miss <= m.ring; r.blast = near(m, ...b); r.kind = L.wreck ? 'lost' : r.kind; r.pass = !!(r.ok && r.inside && !r.blast); r.bull = r.pass && r.miss <= 1.5; r.late = r.pass && l.hit <= 1;
    r.rows = [['Mark', 450 * c(r.miss, .4, m.ring), 450], ['Softness', 350 * c(l.hit, .6, 3), 350], ['Fuel', 200 * clamp(L.hoverSec / 60, 0, 1), 200]]; }
  if (!r.pass) r.rows.forEach(x => x[1] = 0); r.rows.forEach(x => x[1] = Math.round(x[1])); r.score = Math.round(r.rows.reduce((a, x) => a + x[1], 0) * (L.easy ? 1 : 1.25)); return r;
}

// ---------------------------------------------------------------- save her: thrown in tumbling, one after another, until you lose one
export function rescue(n, seed, spots) {
  const r = rng(seed + n * 31), k = Math.min(n / 14, 1), at = spots[Math.floor(r() * spots.length)], fall = 16 + 26 * k + r() * 8, alt = 250 + 60 * r() + fall * 5.5 - 40 * k, tum = (28 + 60 * k) * (.7 + .5 * r()), a = r() * 6.283, w = (6 + 13 * k) * RAD * (r() < .5 ? -1 : 1);
  const list = ['quad', 'surge', 'leak', 'radar'], fail = {}; if (n >= 3 && r() < .25 + k * .6) fail[list[Math.floor(r() * 4)]] = 120 + r() * 100; if (n >= 9 && r() < .5) fail[list[Math.floor(r() * 4)]] = 100 + r() * 120;
  const m = { id: 'save', name: 'Save ' + (n + 1), at, ring: 0, from: r() * 360, alt, dist: 20 + 60 * r(), fall, speed: 2 + 8 * k * r(), fuel: 74 - 16 * k + fall * .25 + (fail.leak ? 12 : 0), fail }, o = flight(m); o.q = qmul(turn([Math.cos(a), 0, Math.sin(a)], tum * RAD), o.q); o.w = [Math.cos(a) * w, 0, Math.sin(a) * w]; return [m, o];
}
// Clear, nearly level spots in the valley, found by tools: [x, z]
export const SPOTS = [[-140, 322], [-416, 232], [-308, 226], [-398, 46], [76, -56], [-242, 262], [-374, 298], [-164, 202], [190, 100], [-80, 160], [214, 226], [208, 220]];
export function daily(date) {                      // the same flight for everyone on the same day
  const s = date.getFullYear() * 372 + date.getMonth() * 31 + date.getDate(), r = rng(s), b = PLACES[1 + Math.floor(r() * (PLACES.length - 1))], list = ['quad', 'surge', 'radar', 'alarm', 'alarm'], fail = { ...b.fail }; if (!Object.keys(fail).length) fail[list[Math.floor(r() * list.length)]] = 120 + r() * 120;
  return { ...b, id: 'day' + s, base: b.id, fail, day: true, alt: b.alt * (.95 + r() * .35), dist: b.dist * (.9 + r() * .4), from: b.from + (r() - .5) * 50, fuel: b.fuel + (fail.surge || fail.quad ? 8 : 4) };
}

// ---------------------------------------------------------------- marks
export function grade(L, m, nerve, easy) {         // nerve: the closest you came to too late, 0 to 1
  const r = judge(L, m.at), ok = !['lost', 'tipped', 'damaged', 'steep'].includes(r.kind), c = (x, a, b) => clamp((b - x) / (b - a), 0, 1); r.nerve = nerve; r.ok = ok; r.safe = r.kind !== 'lost' && r.kind !== 'tipped';
  r.inside = m.ring ? r.miss <= m.ring : true; const P = m.prop && propAt(m); r.blast = !!P && r.safe && Math.hypot(L.p[0] - P[0], L.p[2] - P[1]) < m.prop.keep;
  r.pass = ok && r.inside && !r.blast; r.bull = r.pass && r.miss <= 3; r.late = r.pass && nerve >= .75; r.fuelLeft = L.hoverSec;
  r.parts = r.pass ? [Math.round(150 + 250 * c(r.miss, .5, m.ring || 1)), Math.round(150 * c(r.vy, 3, 10) + 50 * c(r.vh, .5, 5)), Math.round(250 * clamp((nerve - .3) / .6, 0, 1)), Math.round(150 * clamp(L.hoverSec / 35, 0, 1))] : [0, 0, 0, 0];
  r.score = Math.round(r.parts.reduce((a, b) => a + b) * (easy ? 1 : 1.25)); return r;
}
export const propAt = m => m.prop.x !== undefined ? [m.prop.x, m.prop.z] : [m.at[0] + m.prop.dx, m.at[1] + m.prop.dz];
