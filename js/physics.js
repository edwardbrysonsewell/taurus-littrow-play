// Apollo 17 lunar module, last kilometre. SI units, y up, x east, z south. Body frame: +y thrust axis, +z forward (hatch side).
// Sources: [A] NASA 2026 Apollo 11 touchdown study (NTRS 20260001760)  [B] TN D-6850 landing gear report
// [C] TN D-4131 pilot control  [D] LM propulsion/RCS study guide  [E] Apollo Lunar Surface Journal / SP-4029  [est] = our estimate
import { height, normal, rocksNear, G, FT } from './world.js';
const LB = .45359237, LBF = 4.4482216, G0 = 9.80665, RAD = Math.PI / 180;
export const LM = {
  dry: 18305 * LB - 1225 * LB,                   // landed weight less the propellant left [E]
  isp: 300, full: 10000 * LBF, tmax: 6000 * LBF, tmin: 1050 * LBF,     // [D], [C]
  cg: 3.62, padR: 4.242,                         // [A] tables 1 and 2
  I0: [17409, 16492, 20800], m0: 7063.5,         // pitch, about thrust axis, roll [A]; scaled with mass [est]
  jet: 100 * LBF, arm: 1.68,                     // 100 lb jets [D]; arm [est]
  soilK: 350254, mu: .4,                         // [A] table 4, [B]
  crush: [20017, 42358], stroke: [.254, .812],   // honeycomb loads and strokes [A] table 3
  probe: 1.7, maxRate: 20 * RAD,                 // contact probe length [est]; 20 deg/s [C]
  // how the computer flies her: thrust between throttle ends jumps to full past `jump`; easy handling leans this far (low, high) and goes this fast (base, per metre, most)
  jump: 1.22, asc: true, k: 1, bellY: .48, lag: .22, lean: [21, 15], go: [4, .075, 24], gain: .46, turn: 1.1, spin: 17, tau: .8, crash: 3.4, cockpit: [-.56, 1.72, 1.52] };
// Ascent stage alone: weight at lunar liftoff SP-4029, 3,500 lb fixed thrust [D]; balance point and inertia [est]
export const ASC = { m: 10997 * LB, T: 3500 * LBF, cg: 4.9, I: [4700, 5200, 4700], base: 3.2 };
const TILT = Math.atan2(1.181, 2.774), CT = Math.cos(TILT), ST = Math.sin(TILT);   // primary strut lean, from [A] table 2
export const LEGS = [[0, 1], [1, 0], [0, -1], [-1, 0]];                             // forward (ladder), then round

export const qrot = (q, v, o = [0, 0, 0]) => { const [x, y, z, w] = q, [a, b, c] = v, tx = 2 * (y * c - z * b), ty = 2 * (z * a - x * c), tz = 2 * (x * b - y * a); o[0] = a + w * tx + y * tz - z * ty; o[1] = b + w * ty + z * tx - x * tz; o[2] = c + w * tz + x * ty - y * tx; return o; };
export const qinv = (q, v, o) => qrot([-q[0], -q[1], -q[2], q[3]], v, o);
const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const qn = q => { const l = Math.hypot(...q); for (let i = 0; i < 4; i++) q[i] /= l; return q; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const clamp = (x, a, b) => Math.min(Math.max(x, a), b);

const lean = (x, z, y, t) => { const h = Math.hypot(x, z), k = h > t * y ? t * y / h : 1, l = Math.hypot(x * k, y, z * k); return [x * k / l, y / l, z * k / l]; };      // thrust direction for a wanted push, never leaning past t
LM.id = 'lm'; LM.y0 = -LM.cg; const y0 = LM.y0;     // body y of the pad soles
const HULL = [];                                 // hard points that must not touch the ground
for (let i = 0; i < 8; i++) { const a = (i + .5) * Math.PI / 4, c = Math.cos(a), s = Math.sin(a); HULL.push([c * 2.2, y0 + 1.25, s * 2.2], [c * 2.2, y0 + 3.0, s * 2.2]); }
for (let i = 0; i < 4; i++) { const a = (i + .5) * Math.PI / 2, c = Math.cos(a), s = Math.sin(a); HULL.push([c * 2.45, y0 + 4.9, s * 2.45], [c * 1.5, y0 + 6.8, s * 1.5]); }

LM.hull = HULL; LM.hardS = .36;
// One astronaut on a rocket platform, after the 1969 Apollo lunar flying unit studies. [R] North American Rockwell final report, NTRS 19690028823 and 28825:
// mass with pilot, balance point, inertia, thrust (75% of four 110 lb engines; least 18.3 lb each), specific impulse. The rest is [est]; she also turns four times faster than the 10 deg/s they specified, for fun.
export const FLYER = { ...LM, id: 'flyer', dry: 314, isp: 293, full: 1468, tmax: 1468, tmin: 326, jump: 9, cg: 1.05, padR: 1.25, I0: [90, 60, 80], m0: 350, jet: 30, arm: 1, soilK: 26000, crush: [1150, 2600], stroke: [.10, .30], hardS: .14, probe: .22,
  asc: false, hop: true, k: .06, bellY: .30, lag: .1, lean: [24, 14], go: [6, .6, 30], gain: .62, turn: 1.1, spin: 40, tau: .6, crash: 3.4, cockpit: [0, 1.35, .27], cam: .44, climb: 6, dust: 2600, dustH: 14 };
FLYER.y0 = -FLYER.cg; FLYER.hull = []; for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + .5, c = Math.cos(a), z = Math.sin(a); FLYER.hull.push([c * .62, FLYER.y0 + .5, z * .62], [c * .3, FLYER.y0 + 2.5, z * .3]); }
// Cargo lifter: our invention, from hardware of the same age. [est]
export const LIFTER = { ...LM, id: 'lifter', dry: 5600, isp: 305, full: 36000, tmax: 36000, tmin: 3400, jump: 9, cg: 3.2, padR: 4.6, I0: [17000, 19000, 17000], m0: 7000, arm: 2.6, asc: false, bellY: 1.9, hook: 2.2, cable: 11, probe: 1.2,
  lean: [15, 9], go: [3, .07, 15], gain: .20, sway: .5, spin: 14, cockpit: [.42, 1.32, 1.62], cam: 1.25, dust: 13500, dustH: 38 };
LIFTER.y0 = -LIFTER.cg; LIFTER.hull = []; for (let i = 0; i < 8; i++) { const a = (i + .5) * Math.PI / 4, c = Math.cos(a), z = Math.sin(a); LIFTER.hull.push([c * 2.3, LIFTER.y0 + 1.95, z * 2.3], [c * 2.2, LIFTER.y0 + 4.6, z * 2.2]); }
// The same flyer let off the leash: all four engines at their full rating [R], and strong turning and downward jets that are ours, so she can hug the ground. [est]
// dash: cruise, slowest and fastest m/s; hardest sideways, forward and downward push m/s2; seconds of ground she reads ahead
export const RUNNER = { ...FLYER, full: 1957, tmax: 1957, tmin: 120, lag: .06, jet: 170, spin: 150, snap: 6, crash: 2.6, dash: { v: 23, lo: 12, hi: 33, side: 4.4, go: 2.6, press: 3.2, see: 2.2 } };
export const SHIPS = { lm: LM, flyer: FLYER, lifter: LIFTER, runner: RUNNER, catcher: { ...LIFTER, side: 3.6, down: 2.4 } };      // side, down: jets of ours that let the lifter chase a falling ship, m/s2

export class Lander {
  constructor(o = {}) {
    this.S = SHIPS[o.ship || 'lm']; this.p = o.p || [0, 200, 0]; this.v = o.v || [0, 0, 0]; this.q = o.q || [0, -Math.SQRT1_2, 0, Math.SQRT1_2]; this.w = [0, 0, 0];
    this.fuel = o.fuel ?? 1000; this.T = this.S.dry * G; this.cmdT = this.T; this.on = true; this.mode = o.mode || 'P64'; this.target = o.target || [0, 0]; this.steady = !!o.steady; this.easy = !!o.easy; this.fail = { quad: 0, surge: 0, leak: 0, ...o.fail }; this.asc = false; this.junk = null; this.manual = false; this.lever = .3;
    this.rod = o.rod ?? 0; this.w = o.w || this.w; this.stick = [0, 0]; this.yaw = 0; this.hold = null; this.jets = [0, 0, 0]; this.jetOn = 0; this.t = 0;
    this.extra = 0; this.rising = false; if (this.S.dash) { this.hold0 = o.hold || 3; this.press = this.face = this.climb = 0; this.dir = [0, 1]; } this.load = null; if (o.load) { const h = this.hookPos(); this.load = { m: o.load.m, h: o.load.h || 2.6, p: [h[0], h[1] - this.S.cable, h[2]], v: this.v.slice(), up: [0, 1, 0], hung: true, pull: o.load.m * G, on: false, hit: 0, still: 0 }; }
    this.legs = LEGS.map(() => ({ s: 0, load: 0, pen: 0, on: false, anchor: null, broken: false })); this.contact = false; this.down = false; this.rest = 0; this.bell = 0; this.hit = 0; this.wreck = false; this.ev = []; this.touch = null; this.tgo = 0; this.az = 0; this.ax = 0; this.dv = 0; this.guide();
  }
  get mass() { return this.asc ? ASC.m : this.S.dry + this.fuel + this.extra; }
  get gross() { const l = this.load; return this.mass + (l && l.hung && l.pull > 0 ? l.m : 0); }      // what the engine is really holding up
  get cg() { return this.asc ? ASC.cg : this.S.cg; }
  get up() { return qrot(this.q, [0, 1, 0]); }
  get tilt() { return Math.acos(clamp(this.up[1], -1, 1)) / RAD; }
  get hoverSec() { return Math.max(0, this.fuel - (this.S.k < .5 ? 1 : 8)) / (this.gross * G / (this.S.isp * G0)); }
  padPos(i, o = [0, 0, 0]) { const l = LEGS[i], s = this.legs[i].s, r = this.S.padR - s * ST; qrot(this.q, [l[0] * r, this.S.y0 + s * CT, l[1] * r], o); o[0] += this.p[0]; o[1] += this.p[1]; o[2] += this.p[2]; return o; }
  alt() { return this.p[1] - (this.asc ? ASC.cg - ASC.base : this.S.cg) - height(this.p[0], this.p[2]); }        // soles above ground, as the crew read it
  hookPos() { const o = qrot(this.q, [0, this.S.hook - this.S.cg, 0]); return [o[0] + this.p[0], o[1] + this.p[1], o[2] + this.p[2]]; }
  // clear height under whatever hangs lowest
  low() { if (this.dive) return this.preyAlt; const l = this.load; return l && l.hung ? Math.min(this.alt(), l.p[1] - l.h - height(l.p[0], l.p[2])) : this.alt(); }
  get swing() { const l = this.load; if (!l || !l.hung) return 0; const h = this.hookPos(); return Math.atan2(Math.hypot(l.p[0] - h[0], l.p[2] - h[2]), Math.max(h[1] - l.p[1], .1)) / RAD; }
  drop() { const l = this.load; if (!l || !l.hung) return false; l.hung = false; l.pull = 0; this.emit('drop'); return true; }
  restart() { if (!this.S.hop || this.on || this.wreck || this.fuel <= 1 || this.tilt > 40) return false; this.on = this.rising = true; this.down = this.contact = false; this.rest = this.settled = 0; this.hold = null; this.emit('restart'); return true; }
  emit(k, d) { this.ev.push([k, d]); }

  // ---- P64: the computer flies a fuel-saving curve to a gate 30 m above the chosen spot
  guide() {
    const gate = 31, vT = [0, -2.4, 0], [tx, tz] = this.target, r = [tx - this.p[0], height(tx, tz) + this.S.cg + gate - this.p[1], tz - this.p[2]];
    if (!this.tgo) { const d = Math.hypot(r[0], r[2]), vh = Math.hypot(this.v[0], this.v[2]); this.tgo = clamp(Math.max(2.35 * d / Math.max(vh, 20), 1.6 * -r[1] / Math.max(-this.v[1], 8)), 25, 140); }
    const t = Math.max(this.tgo, 6), a = [0, 1, 2].map(i => 6 * r[i] / (t * t) - (4 * this.v[i] + 2 * vT[i]) / t); a[1] += G;
    const lim = Math.tan(38 * RAD) * Math.max(a[1], .5), h = Math.hypot(a[0], a[2]); if (h > lim) { a[0] *= lim / h; a[2] *= lim / h; }
    return a;
  }
  retarget(x, z) { const o = this.target; const d = Math.hypot(x - o[0], z - o[1]); this.target = [x, z]; this.tgo += d * .012; }
  takeover() { if (this.mode === 'P66') return; this.mode = 'P66'; this.rod = Math.round(this.v[1] / FT) * FT; this.hold = null; this.emit('P66'); }
  click(n) { if (this.mode !== 'P66') this.takeover(); this.rod = clamp(this.rod + n * FT, -60 * FT, 15 * FT); this.emit('click', n); }
  // ABORT STAGE: drop the descent stage and leave on the ascent engine. It is weaker than the descent engine, so there is a height below which it cannot save you.
  abort() {
    if (!this.S.asc || this.asc || this.down || this.wreck) return false; const u = this.up; this.junk = { p: this.p.slice(), v: this.v.slice(), q: this.q.slice(), w: this.w.map(x => x * .6), hit: false };
    for (let k = 0; k < 3; k++) this.p[k] += u[k] * (ASC.cg - this.S.cg); this.asc = true; this.on = true; this.T = 0; this.mode = 'P66'; this.hold = null; this.emit('abort'); return true;
  }
  // How much height it takes to get from this fall to a survivable one, flying the same control law from this instant
  stopDist() {
    let v = this.v[1], T = this.on ? this.T : 0, m = this.gross, d = 0, c = Math.max(this.up[1], .05), ang = Math.acos(clamp(c, -1, 1)), t = 0; if (v > -2.4) return 0; const tau = this.easy ? this.S.tau : 1.3;
    while (v < -2.4 && t < 40) { const dt = .05, cmd = m * (G + clamp((-.9 - v) / tau, -1.35, 4.8)) / Math.max(c, .5), goal = cmd > this.S.tmax * this.S.jump ? this.S.full : clamp(cmd, this.S.tmin, this.S.tmax); T += (goal - T) * dt / .245; v += (T * c / m - G) * dt; d -= v * dt; ang = Math.max(ang - .14 * dt, 0); c = Math.max(Math.cos(ang), .05); m -= T / (this.S.isp * G0) * dt; t += dt; } return d;
  }
  // Where she would come to rest over the ground if you let go of the stick now (easy handling)
  coast() {
    const g = Math.max(this.T / this.gross, G), h = Math.max(this.low(), 0), [l0, l1] = this.S.lean, kg = this.S.gain, lim = Math.tan((l0 + l1 * clamp((h - 12) / 50, 0, 1)) * RAD) * G / g; let [x, , z] = this.p, vx = this.v[0], vz = this.v[2], up = this.up, [ux, , uz] = up, du = cross(qrot(this.q, this.w), up), rx = du[0], rz = du[2]; const ac = (this.fail.quad ? 2 : 4) * this.S.jet * this.S.arm / this.inertia()[0] * .1;
    for (let i = 0; i < 160 && Math.hypot(vx, vz) + Math.hypot(ux, uz) * 4 > .12; i++) { const dt = .1; let wx = (-vx - ux * g * .95) * kg / g, wz = (-vz - uz * g * .95) * kg / g; const l = Math.hypot(wx, wz); if (l > lim) { wx *= lim / l; wz *= lim / l; } const ex = wx - ux, ez = wz - uz, e = Math.hypot(ex, ez) || 1, k = Math.min(Math.sqrt(2.75 * e * ac), e * 2.2, this.S.spin * RAD) / e; rx += clamp(ex * k - rx, -ac, ac); rz += clamp(ez * k - rz, -ac, ac); ux += rx * dt; uz += rz * dt; vx += ux * g * dt; vz += uz * g * dt; x += vx * dt; z += vz * dt; } return [x, z];
  }
  abortDist() { let v = this.v[1], T = 0, d = 0, ang = Math.acos(clamp(this.up[1], -1, 1)), t = 0; while (v < 0 && t < 40) { const dt = .05; T += (ASC.T - T) * dt / .245; v += (T * Math.cos(ang) / ASC.m - G) * dt; d -= v * dt; ang = Math.max(ang - .2 * dt, 0); t += dt; } return d - ASC.base; }
  // The dive: the computer matches her fall, so the lever and the stick only move you relative to her. The hook swings below on its cable.
  chase(o) { this.prey = { p: o.p, v: o.v, q: [0, 0, 0, 1], up: [0, 1, 0], a: [0, 0], t: 0, next: 1.6, g: o.g, rnd: o.rnd || Math.random, kick: o.kick, reach: o.reach || 1.7 }; this.dive = true; this.lift = 0; this.sw = [0, 0, 0, 0]; this.lean = [0, 0]; this.q0 = this.q.slice(); this.clang = 0; }
  get preyAlt() { const y = this.prey; return y.p[1] - FLYER.cg - height(y.p[0], y.p[2]); }
  hookAt() { const h = this.hookPos(), [x, z] = this.sw, c = this.S.cable; return [h[0] + x, h[1] - Math.sqrt(Math.max(c * c - x * x - z * z, 9)), h[2] + z]; }
  eyeOf() { const y = this.prey; return [y.p[0] + y.up[0] * 1.5, y.p[1] + y.up[1] * 1.5, y.p[2] + y.up[2] * 1.5]; }      // the lifting eye on top of her
  room() { const v = -this.prey.v[1]; return v * v / 6.4 + v * .8 + 14; }                          // height needed to stop, once hooked
  fall(dt) {
    const y = this.prey, S = this.S; y.t += dt; y.next -= dt; if (y.next < 0) { const a = y.rnd() * 6.283; const f = y.kick * (.8 + y.t * .04); y.a = [Math.cos(a) * f, Math.sin(a) * f]; y.burn = .7; y.next = 1.9 + y.rnd() * 1.5; this.emit('sputter'); }      // her dying engine shoves her about
    if ((y.burn = (y.burn || 0) - dt) < 0) y.a = [0, 0]; const pa = [y.a[0] - y.v[0] * .35, -y.g, y.a[1] - y.v[2] * .35]; for (let k = 0; k < 3; k++) { y.v[k] += pa[k] * dt; y.p[k] += y.v[k] * dt; }
    const s = Math.sin, tx = .20 * s(y.t * 1.1) + y.a[1] * .05, tz = .17 * s(y.t * .83 + 1) - y.a[0] * .05; y.tx = (y.tx || 0) + (tx - (y.tx || 0)) * dt * 3; y.tz = (y.tz || 0) + (tz - (y.tz || 0)) * dt * 3; y.q = qn([y.tx / 2, s(y.t * .25) * .5, y.tz / 2, 1]); qrot(y.q, [0, 1, 0], y.up);
    const st = this.stick, near = this.gap ? clamp(2 + Math.hypot(this.gap[0], this.gap[2]) * .4, 2, 8) : 8, w = this.easy ? [st[0] * near, st[1] * near].map((q, i) => (y.v[i * 2] + q - this.v[i * 2]) * 2) : [st[0] * 3.2, st[1] * 3.2], l = Math.hypot(...w), c = l > S.side ? S.side / l : 1, a = [w[0] * c, clamp((y.v[1] + this.lift - this.v[1]) * 2.4 - y.g, -G - S.down, 3.4), w[1] * c];
    for (let k = 0; k < 3; k++) { this.v[k] += a[k] * dt; this.p[k] += this.v[k] * dt; } const m = this.mass; this.T += (clamp(m * (a[1] + G), S.tmin, S.full) - this.T) * Math.min(1, dt * 8); this.fuel = Math.max(0, this.fuel - this.T / (S.isp * G0) * dt);
    for (const i of [0, 1]) this.lean[i] += (clamp(a[i * 2] * .075, -.3, .3) - this.lean[i]) * Math.min(1, dt * 4); this.q = qn(qmul([this.lean[1] / 2, 0, -this.lean[0] / 2, 1], this.q0)); this.w = [0, 0, 0];
    const o = this.sw, W = 1.7, D = this.easy ? .5 : .22; for (const i of [0, 1]) { o[i + 2] += (-W * W * o[i] - 2 * D * W * o[i + 2] - (a[i * 2] - pa[i * 2]) * .6) * dt; o[i] += o[i + 2] * dt; }
    const h = this.hookAt(), e = this.eyeOf(), d = [h[0] - e[0], h[1] - e[1], h[2] - e[2]], vr = Math.hypot(this.v[0] + o[2] - y.v[0], this.v[1] - y.v[1], this.v[2] + o[3] - y.v[2]); this.gap = d; this.clang -= dt;
    if (Math.hypot(d[0], d[2]) < y.reach && Math.abs(d[1]) < 1.3) { if (vr < 4) { this.dive = false; y.held = true; y.alt = this.preyAlt; y.fall = -y.v[1]; y.vr = vr; this.load = { m: 360, h: 1.5 + FLYER.cg, p: h, v: y.v.slice(), up: y.up.slice(), hung: true, pull: 0, on: false, hit: 0, still: 0, man: true }; this.hold = null; this.byHand = !this.easy; this.easy = true; this.emit('caught', vr); return; } if (this.clang <= 0) { this.clang = .8; o[2] += d[0] * 3; o[3] += d[2] * 3; this.emit('clang', vr); } }
    if (Math.hypot(this.p[0] - y.p[0], this.p[2] - y.p[2]) < 3.4 && Math.abs(this.p[1] - S.cg - y.p[1]) < 3 && !y.hit) { y.hit = 1; this.wreck = true; this.on = false; this.smash = 8; this.dive = false; this.emit('wreck', 8); }
    if (this.preyAlt <= 0) { y.lost = true; y.v = [0, 0, 0]; this.dive = false; this.emit('preylost', y.p.slice()); }
  }
  // Flat out: the computer reads the ground ahead and holds the height you set; you steer and choose the speed. stick = [right, forward]
  look() {
    const D = this.S.dash, sp = Math.hypot(this.v[0], this.v[2]); if (sp > 1) this.dir = [this.v[0] / sp, this.v[2] / sp]; let up = -99; const y = this.p[1] - this.S.cg - this.hold0;
    for (let t = .5; t <= D.see; t += .1) up = Math.max(up, (height(this.p[0] + this.v[0] * t, this.p[2] + this.v[2] * t) - y) / t); this.climb = up; if (this.down && this.alt() > .25) { this.down = this.contact = false; this.touch = null; for (const l of this.legs) l.was = false; }
  }
  dash() {
    const D = this.S.dash, m = this.mass, up = this.up, [dx, dz] = this.dir, sp = Math.hypot(this.v[0], this.v[2]), [sx, sy] = this.stick, vT = D.v + (sy > 0 ? (D.hi - D.v) * sy : (D.v - D.lo) * sy), most = this.S.full / m * .97;
    const ay = clamp(G + (this.climb - this.v[1]) / .3, -D.press + .4, most), lift = Math.max(ay, .45); this.press = Math.max(0, .45 - ay);
    let aS = sx * D.side, aF = clamp((vT - sp) * .9, -D.go, D.go); const room = Math.sqrt(Math.max(most * most - lift * lift, .2)); aS = clamp(aS, -room, room); const r2 = Math.sqrt(Math.max(room * room - aS * aS, 0)); aF = clamp(aF, -r2, r2);
    const w = [dx * aF - dz * aS, Math.max(lift, .9), dz * aF + dx * aS], l = Math.hypot(...w); this.cmdT = m * lift / Math.max(up[1], .3); const f = qrot(this.q, [0, 0, 1]), c = cross(f, [dx, 0, dz]); this.face = clamp((c[0] * up[0] + c[1] * up[1] + c[2] * up[2]) * 4, -2.5, 2.5); return w.map(x => x / l);
  }
  stop() { if (this.on) { this.on = false; this.emit('stop'); } }

  control(dt) {
    const m = this.gross, up = this.up; let want = null, rate = [0, 0, 0];
    if (this.mode === 'P64') {
      this.tgo -= dt; const a = this.guide(), l = Math.hypot(...a); want = [a[0] / l, a[1] / l, a[2] / l]; this.cmdT = m * (a[0] * up[0] + a[1] * up[1] + a[2] * up[2]);
      if (this.alt() < 31.5 || this.tgo < 3) this.takeover();
    }
    const sx = this.stick[0], sz = this.stick[1], sl = Math.hypot(sx, sz);
    if (this.mode === 'P66') {
      if (this.manual) this.cmdT = this.lever >= .99 ? this.S.full : this.S.tmin + clamp(this.lever / .9, 0, 1) * (this.S.tmax - this.S.tmin);
      else this.cmdT = m * (G + clamp((this.rod - this.v[1]) / (this.easy ? this.S.tau : 1.3), -1.35, 4.8)) / Math.max(up[1], .5);
      if (this.easy && up[1] < .3) this.cmdT = this.S.tmin;                    // on her side or upside down: idle until she is upright
      if (this.S.dash) want = this.dash();
      else if (this.asc) want = lean(-this.v[0] * .12, -this.v[2] * .12, 2.2, .2);
      else if (this.easy) {                                               // push = how fast to go that way; let go = stop
        const h = Math.max(this.low(), 0), go = this.S.go, top = clamp(go[0] + h * go[1], go[0], go[2]) * Math.min(sl, 1) ** 1.6, k = sl > .04 ? top / sl : 0, ah = this.T / m, lim = this.S.lean[0] + this.S.lean[1] * clamp((h - 12) / 50, 0, 1);
        const l = this.load, dx = l && l.hung ? (l.v[0] - this.v[0]) * this.S.sway : 0, dz = l && l.hung ? (l.v[2] - this.v[2]) * this.S.sway : 0;      // easy handling also chases the load a little, which kills the swing
        want = lean((sx * k - this.v[0] - up[0] * ah * .95) * this.S.gain + dx, (sz * k - this.v[2] - up[2] * ah * .95) * this.S.gain + dz, Math.max(ah * up[1], G), Math.tan(lim * RAD));
      } else if (sl > .04) {                                                     // rate command: the harder you push, the faster it turns
        const k = Math.min(sl, 1), w = this.S.maxRate * .8 * k * (.22 + .78 * k * k), dx = sx / sl, dz = sz / sl; rate = [dz * w, 0, -dx * w]; this.hold = null;    // up x dir
      } else if (this.steady) { const a = [clamp(-this.v[0] * .16, -.42, .42), G, clamp(-this.v[2] * .16, -.42, .42)], l = Math.hypot(...a); want = a.map(x => x / l); }
    }
    if (want) { const c = cross(up, want), s = Math.hypot(...c), ang = Math.atan2(s, up[0] * want[0] + up[1] * want[1] + up[2] * want[2]), k = s > 1e-6 ? (this.easy || this.asc ? Math.min(Math.sqrt(1.1 * ang * this.S.jet * this.S.arm * (this.fail.quad ? 2 : 4) / this.inertia()[0]), ang * (this.S.snap || 2.2), this.S.spin * RAD) : Math.min(ang * .9, 10 * RAD)) / s : 0; rate = c.map(x => x * k); this.hold = null; }
    // digital autopilot: 100 lb jets are on or off, never in between
    const wb = this.w, rb = qinv(this.q, rate), J = this.jets; rb[1] = this.S.dash ? this.face : this.yaw * 8 * RAD; let still = !want && sl <= .04 && !this.yaw;
    if (still && !this.hold && Math.hypot(...wb) < 1 * RAD) this.hold = this.q.slice();        // attitude hold latches below 1 deg/s [C]
    let e = [0, 0, 0]; if (still && this.hold) { const d = qmul([-this.q[0], -this.q[1], -this.q[2], this.q[3]], this.hold), s = d[3] < 0 ? -2 : 2; e = [d[0] * s, d[1] * s, d[2] * s]; }
    const I = this.inertia(), live = !(this.down && (this.rest > .4 || this.S.hop && !this.on)) && !this.wreck; let n = 0;
    for (let i = 0; i < 3; i++) { const acc = (this.fail.quad ? 2 : 4) * this.S.jet * this.S.arm / I[i], err = (rb[i] - wb[i]) + e[i] * 1.1, on = J[i] ? .12 : .45, band = on * RAD + acc * dt; const was = J[i]; J[i] = live && Math.abs(err) > band ? Math.sign(err) : 0; if (J[i]) { n++; this.fuelRcs = (this.fuelRcs || 0) + dt; } if (J[i] && J[i] !== was) this.emit('jet', [i, J[i]]); }
    this.jetOn = n;
  }
  inertia() { if (this.asc) return ASC.I; const k = this.mass / this.S.m0; return [this.S.I0[0] * k, this.S.I0[1] * k, this.S.I0[2] * k]; }

  step(dt) {                                       // one display frame, cut into small steps when near the ground
    if (this.S.dash) this.look(); if (this.dive) { const n = Math.max(1, Math.round(dt * 120)); for (let i = 0; i < n && this.dive; i++) this.fall(dt / n); this.t += dt; return; }
    if (this.junk && !this.junk.hit) { const j = this.junk; j.v[1] -= G * dt; for (let k = 0; k < 3; k++) j.p[k] += j.v[k] * dt; const d = qmul(j.q, j.w.map(x => x * dt / 2).concat(0)); for (let k = 0; k < 4; k++) j.q[k] += d[k]; qn(j.q); if (j.p[1] - this.S.cg + .6 < height(j.p[0], j.p[2])) { j.hit = true; this.emit('junk', j.p.slice()); } }
    const near = this.alt() < 12 || this.down, h = near ? this.S.dash ? 1 / 480 : 1 / 960 : 1 / 240, n = Math.max(1, Math.round(dt / h)); for (let i = 0; i < n; i++) this.sub(dt / n); this.t += dt;
    const v = Math.hypot(...this.v), w = Math.hypot(...this.w); this.rest = this.down && v < .06 && w < .012 ? this.rest + dt : 0;
    if (this.rising) { this.settled = 0; if (this.alt() > 1 || this.rod <= 0) { this.rising = false; this.touch = null; for (const l of this.legs) l.was = false; } } else if (this.legs.filter(l => l.on).length >= 3 || (this.S.hop && this.down && v < .25 && this.rod <= 0 && this.alt() < .25)) { this.settled = (this.settled || 0) + dt; if (this.on && !this.S.dash && this.settled > (this.cutoff || 1.6)) this.stop(); } else this.settled = 0;
  }
  sub(dt) {
    this.control(dt);
    if (this.fail.leak) this.fuel = Math.max(0, this.fuel - this.fail.leak * dt);
    if (this.on && !this.asc && this.fuel <= 0) { this.on = false; this.emit('dry'); }
    if (this.fail.jet) this.fail.jet.t += dt;
    let goal = !this.on ? 0 : this.asc ? ASC.T : this.cmdT > this.S.tmax * this.S.jump ? this.S.full : clamp(this.cmdT, this.S.tmin, this.S.tmax);
    if (this.fail.surge && this.on && !this.asc) { this.sg = clamp((this.sg || 0) + (clamp(this.cmdT, this.S.tmin, this.S.full) - this.T) * dt, -9000 * this.S.k, 9000 * this.S.k); this.sgT = (this.sgT || 0) - dt; if (this.sgT <= 0 && (this.sg > 0) !== !!this.sgOn) { this.sgOn = this.sg > 0; this.sgT = .28; this.emit('surge', this.sgOn); } goal = this.sgOn ? this.S.full : this.S.tmin; }   // valve sticks at one end or the other
    if (this.fail.stuck && this.on && !this.asc) goal = clamp(this.fail.stuck * this.mass, this.S.tmin, this.S.full);      // the throttle has frozen: the lever does nothing
    this.T += (goal - this.T) * Math.min(1, dt / (this.on ? this.S.lag : .6)); if (!this.on && this.T < 30) this.T = 0;
    if (!this.asc) this.fuel = Math.max(0, this.fuel - this.T / (this.S.isp * G0) * dt);
    const m = this.mass, up = this.up, F = [up[0] * this.T, up[1] * this.T - m * G, up[2] * this.T], j = (this.fail.quad ? 2 : 4) * this.S.jet * this.S.arm, tb = [this.jets[0] * j, this.jets[1] * j, this.jets[2] * j], tw = [0, 0, 0]; if (this.fail.jet && !this.down && !this.asc) { const s = this.fail.jet, k = j * Math.min((s.base || 1.03) + s.t * s.grow, 1.8); tb[0] += s.d[0] * k; tb[2] += s.d[1] * k; }      // a jet stuck open: the others hold her at first, then lose
    this.dv = this.T / m; if (this.press && this.on) F[1] -= this.press * m;
    const ww = qrot(this.q, this.w);
    const push = (P, f) => { const r = [P[0] - this.p[0], P[1] - this.p[1], P[2] - this.p[2]], c = cross(r, f); for (let i = 0; i < 3; i++) { F[i] += f[i]; tw[i] += c[i]; } };
    const velAt = P => { const c = cross(ww, [P[0] - this.p[0], P[1] - this.p[1], P[2] - this.p[2]]); return [this.v[0] + c[0], this.v[1] + c[1], this.v[2] + c[2]]; };
    if (this.p[1] - height(this.p[0], this.p[2]) < 14) this.ground(dt, push, velAt, m);
    if (this.load) this.sling(dt, push, velAt);
    // turn, then move
    const Ib = this.inertia(), tq = qinv(this.q, tw), w = this.w, g = cross(w, [Ib[0] * w[0], Ib[1] * w[1], Ib[2] * w[2]]);
    for (let i = 0; i < 3; i++) { w[i] += (tb[i] + tq[i] - g[i]) / Ib[i] * dt; this.v[i] += F[i] / m * dt; this.p[i] += this.v[i] * dt; }
    const d = qmul(this.q, [w[0] * dt / 2, w[1] * dt / 2, w[2] * dt / 2, 0]); for (let i = 0; i < 4; i++) this.q[i] += d[i]; qn(this.q);
  }
  // the load is a weight on a cable that can pull but not push
  sling(dt, push, velAt) {
    const l = this.load, f = [0, -l.m * G, 0]; if (l.hung) {
      const h = this.hookPos(), d = [h[0] - l.p[0], h[1] - l.p[1], h[2] - l.p[2]], r = Math.hypot(...d) || 1, n = d.map(x => x / r), vh = velAt(h), vr = (vh[0] - l.v[0]) * n[0] + (vh[1] - l.v[1]) * n[1] + (vh[2] - l.v[2]) * n[2], x = r - this.S.cable, was = l.pull; l.pull = x > 0 ? Math.max(0, x * 60000 + vr * 3000) : 0;
      if (l.pull > 0) { for (let k = 0; k < 3; k++) f[k] += n[k] * l.pull; push(h, n.map(q => -q * l.pull)); if (was === 0 && vr > .7) this.emit('snap', vr); }
      const e = Math.min(1, dt * 4), lead = l.on ? [0, 1, 0] : n; for (let k = 0; k < 3; k++) l.up[k] += (lead[k] - l.up[k]) * e; }
    else for (let k = 0; k < 3; k++) l.up[k] += ((k === 1 ? 1 : 0) - l.up[k]) * Math.min(1, dt * 3);
    const b = [l.p[0] - l.up[0] * l.h, l.p[1] - l.up[1] * l.h, l.p[2] - l.up[2] * l.h]; let g = height(b[0], b[2]); for (const r of rocksNear(b[0], b[2], 3, this._s || (this._s = []))) { const q = Math.hypot(r.x - b[0], r.z - b[2]); if (q < r.r + .6) g = Math.max(g, r.g + r.r * .7); }
    const pen = g - b[1]; if (pen > 0) { if (!l.on) { l.on = true; const s = Math.hypot(...l.v); l.hit = Math.max(l.hit, s); l.at ||= [b[0], b[2]]; this.emit('loadhit', [s, b]); }
      const N = Math.max(0, pen * 70000 - l.v[1] * (l.v[1] < 0 ? 9000 : 2500)); f[1] += N; const vt = Math.hypot(l.v[0], l.v[2]), fr = Math.min(.75 * N, vt * l.m / dt * .5); if (vt > 1e-5) { f[0] -= l.v[0] / vt * fr; f[2] -= l.v[2] / vt * fr; } } else if (pen < -.15) l.on = false;
    for (let k = 0; k < 3; k++) { l.v[k] += f[k] / l.m * dt; l.p[k] += l.v[k] * dt; } l.still = l.on && Math.hypot(...l.v) < .12 ? l.still + dt : 0;
  }
  ground(dt, push, velAt, m) {
    const K = this.S.k, rocks = rocksNear(this.p[0], this.p[2], 9, this._r || (this._r = [])), P = [0, 0, 0], n = [0, 1, 0]; let any = false;
    const deepest = (P, rad) => {                  // ground or boulder, whichever the point is further into
      let pen = height(P[0], P[2]) - P[1]; if (pen > -.6) { normal(P[0], P[2], .3, n); pen *= n[1]; }
      for (const r of rocks) { const dx = P[0] - r.x, dy = P[1] + rad - r.y, dz = P[2] - r.z, d = Math.hypot(dx, dy, dz), q = r.r * .97 + rad - d; if (q > pen && q > 0) { pen = q; n[0] = dx / d; n[1] = dy / d; n[2] = dz / d; } } return pen; };
    const asc = this.asc; if (!this.contact && !asc && !this.rising) for (let i = 1; i < 4; i++) { this.padPos(i, P); const u = this.up; for (let k = 0; k < 3; k++) P[k] -= u[k] * this.S.probe; if (deepest(P, 0) > 0) { this.contact = true; this.emit('contact'); break; } }
    if (!asc) for (let i = 0; i < 4; i++) {
      const L = this.legs[i]; this.padPos(i, P); let pen = deepest(P, .12); L.on = false; L.load = 0; if (pen <= 0) { L.anchor = null; continue; }
      any = true; const v = velAt(P), vn = v[0] * n[0] + v[1] * n[1] + v[2] * n[2], v0 = Math.hypot(...v);
      if (!L.was && this.rising) L.was = true; if (!L.was) { L.was = true; this.emit('pad', [i, -vn, P.slice()]); if (!this.touch) { this.touch = { vy: this.v[1], vh: Math.hypot(this.v[0], this.v[2]), tilt: this.tilt, fuel: this.fuel, sec: this.hoverSec, p: this.p.slice(), engine: this.on, t: this.t }; } }
      let cap = L.broken ? 7000 * K : (L.s < this.S.stroke[0] ? this.S.crush[0] : L.s < this.S.stroke[1] ? this.S.crush[1] : 1e9) * CT, f = this.S.soilK * pen;
      if (f > cap) { const s = pen - cap / this.S.soilK; if (vn < 0) { L.s += s; L.crushV = s / dt; } f = cap; if (L.s > 2.3) L.s = 2.3; }
      else if (L.s >= this.S.stroke[1] && !L.broken && f > 60000 * K) { L.broken = true; this.emit('broken', i); }
      if (vn > .4 && (this.wreck || L.s > this.S.stroke[1])) f *= .25;      // crushed metal does not spring back
      f = Math.min(f + 15000 * K * Math.max(-vn, 0) - 9000 * K * Math.max(vn, 0), Math.max(cap, f)); if (f < 0) f = 0;
      L.on = true; L.load = f; L.pen = pen;
      // friction: stick until the grip runs out, then slide
      const t = [v[0] - vn * n[0], v[1] - vn * n[1], v[2] - vn * n[2]]; if (!L.anchor) L.anchor = P.slice(); let ax = [P[0] - L.anchor[0], P[1] - L.anchor[1], P[2] - L.anchor[2]]; const an = ax[0] * n[0] + ax[1] * n[1] + ax[2] * n[2]; ax = ax.map((x, k) => x - an * n[k]);
      let ft = ax.map((x, k) => -x * 260000 * K - t[k] * 9000 * K), fl = Math.hypot(...ft), lim = Math.min(this.S.mu + .13 * Math.max(Math.hypot(...t) - .6, 0), .95) * f + 1454 * K * Math.min(pen, .1);   // fast pads plough up a wall of soil [est]
      if (fl > lim) { const k = lim / fl; ft = ft.map(x => x * k); const al = Math.hypot(...ax); if (al * 260000 * K > lim) { const q = lim / 260000 / K / al; for (let k = 0; k < 3; k++) L.anchor[k] = P[k] - ax[k] * q; } L.slide = v0; } else L.slide = 0;
      push(P, [n[0] * f + ft[0], n[1] * f + ft[1], n[2] * f + ft[2]]);
    }
    // engine bell: a thin skirt that simply crumples
    if (!asc) { const b = qrot(this.q, [0, this.S.y0 + this.S.bellY + this.bell, 0]); for (let k = 0; k < 3; k++) b[k] += this.p[k]; const pen = deepest(b, 0); if (pen > 0) { any = true; if (!this.bell) this.emit('bell'); const f = Math.min(this.S.soilK * pen, 14000 * K); if (pen > .04) this.bell = Math.min(this.bell + pen - .04, .8); push(b, [n[0] * f, n[1] * f, n[2] * f]); } }
    for (const h of this.S.hull) { if (asc && h[1] < this.S.y0 + 2.9) continue; qrot(this.q, asc ? [h[0], h[1] + this.S.cg - ASC.cg, h[2]] : h, P); for (let k = 0; k < 3; k++) P[k] += this.p[k]; const pen = deepest(P, 0); if (pen <= 0) continue; any = true; const v = velAt(P), vn = v[0] * n[0] + v[1] * n[1] + v[2] * n[2]; if (-vn > .3) { this.hit = Math.max(this.hit, -vn); this.emit('hull', [-vn, P.slice()]); } if (-vn > (asc ? 1.5 : this.S.crash) && !this.wreck) /* [est] a slow topple in lunar gravity lands the cabin at about 3 m/s; faster than that is a crash */ { this.wreck = true; this.smash = Math.hypot(...this.v); this.on = false; this.emit('wreck', Math.hypot(...this.v)); }
      const f = clamp(500000 * K * pen * (vn > 0 ? .12 : 1) - 22000 * K * vn, 0, 220000 * K), t = [v[0] - vn * n[0], v[1] - vn * n[1], v[2] - vn * n[2]], tl = Math.hypot(...t), fr = tl > 1e-4 ? Math.min(.5 * f, tl * 9000 * K) / tl : 0; push(P, [n[0] * f - t[0] * fr, n[1] * f - t[1] * fr, n[2] * f - t[2] * fr]); }
    if (any && !this.rising) this.down = true;
  }
  save() { return { p: this.p.slice(), q: this.q.slice(), v: this.v.slice(), T: this.T, j: this.jets.slice(), stuck: this.fail.jet && !this.down ? this.fail.jet.d : null, s: this.legs.map(l => l.s), on: this.legs.map(l => l.on), t: this.t, wreck: this.wreck, smash: this.smash || 0, contact: this.contact, bell: this.bell, asc: this.asc, ship: this.S.id, seat: this.extra > 60, prey: this.prey && (this.load ? { p: [0, 1, 2].map(k => this.load.p[k] - this.load.up[k] * 1.5), up: this.load.up.slice(), q: this.prey.q.slice() } : { p: this.prey.p.slice(), q: this.prey.q.slice(), lost: this.prey.lost, burn: this.prey.burn > 0 }), hook: this.dive && [this.hookPos(), this.hookAt()], load: this.load && { man: this.load.man, p: this.load.p.slice(), up: this.load.up.slice(), hung: this.load.hung, hook: this.hookPos() }, junk: this.junk && { p: this.junk.p.slice(), q: this.junk.q.slice(), hit: this.junk.hit } }; }
}

export function judge(L, at = [0, 0]) {                         // what kind of landing was it?
  const T = L.touch || { vy: L.v[1], vh: 0, tilt: L.tilt, sec: L.hoverSec, p: L.p }, tilt = L.tilt, s = Math.max(...L.legs.map(l => l.s)), broken = L.legs.filter(l => l.broken).length, vy = -T.vy / FT, vh = T.vh / FT;
  const r = { vy, vh, tilt, stroke: s, broken, sec: T.sec, miss: Math.hypot(L.p[0] - at[0], L.p[2] - at[1]), bell: L.bell > .02 };
  if (L.wreck) r.kind = 'lost'; else if (tilt > 45) r.kind = 'tipped'; else if (broken || L.hit > .8) r.kind = 'damaged'; else if (tilt > 12) r.kind = 'steep'; else if (s > L.S.hardS || vy > 8.5 || vh > 4) r.kind = 'hard'; else if (vy < 6.6 && vh < 2 && tilt < 6) r.kind = 'perfect'; else r.kind = 'good';
  const c = (x, a, b) => clamp((b - x) / (b - a), 0, 1), ok = { lost: 0, tipped: .1, damaged: .3, steep: .5, hard: .7, good: 1, perfect: 1 }[r.kind];
  r.score = Math.round(ok * (300 * c(vy, 3, 10) + 250 * c(vh, .5, 5) + 200 * c(tilt, 2, 14) + 150 * c(r.miss, 40, 400) + 100 * clamp(T.sec / 110, 0, 1))); return r;
}
