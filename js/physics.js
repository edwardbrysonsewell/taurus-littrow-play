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
  probe: 1.7, maxRate: 20 * RAD };               // contact probe length [est]; 20 deg/s [C]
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
const y0 = -LM.cg;                               // body y of the pad soles
const HULL = [];                                 // hard points that must not touch the ground
for (let i = 0; i < 8; i++) { const a = (i + .5) * Math.PI / 4, c = Math.cos(a), s = Math.sin(a); HULL.push([c * 2.2, y0 + 1.25, s * 2.2], [c * 2.2, y0 + 3.0, s * 2.2]); }
for (let i = 0; i < 4; i++) { const a = (i + .5) * Math.PI / 2, c = Math.cos(a), s = Math.sin(a); HULL.push([c * 2.45, y0 + 4.9, s * 2.45], [c * 1.5, y0 + 6.8, s * 1.5]); }

export class Lander {
  constructor(o = {}) {
    this.p = o.p || [0, 200, 0]; this.v = o.v || [0, 0, 0]; this.q = o.q || [0, -Math.SQRT1_2, 0, Math.SQRT1_2]; this.w = [0, 0, 0];
    this.fuel = o.fuel ?? 1000; this.T = LM.dry * G; this.cmdT = this.T; this.on = true; this.mode = o.mode || 'P64'; this.target = o.target || [0, 0]; this.steady = !!o.steady; this.easy = !!o.easy; this.fail = { quad: 0, surge: 0, leak: 0, ...o.fail }; this.asc = false; this.junk = null; this.manual = false; this.lever = .3;
    this.rod = o.rod ?? 0; this.w = o.w || this.w; this.stick = [0, 0]; this.yaw = 0; this.hold = null; this.jets = [0, 0, 0]; this.jetOn = 0; this.t = 0;
    this.legs = LEGS.map(() => ({ s: 0, load: 0, pen: 0, on: false, anchor: null, broken: false })); this.contact = false; this.down = false; this.rest = 0; this.bell = 0; this.hit = 0; this.wreck = false; this.ev = []; this.touch = null; this.tgo = 0; this.az = 0; this.ax = 0; this.dv = 0; this.guide();
  }
  get mass() { return this.asc ? ASC.m : LM.dry + this.fuel; }
  get cg() { return this.asc ? ASC.cg : LM.cg; }
  get up() { return qrot(this.q, [0, 1, 0]); }
  get tilt() { return Math.acos(clamp(this.up[1], -1, 1)) / RAD; }
  get hoverSec() { return Math.max(0, this.fuel - 8) / (this.mass * G / (LM.isp * G0)); }
  padPos(i, o = [0, 0, 0]) { const l = LEGS[i], s = this.legs[i].s, r = LM.padR - s * ST; qrot(this.q, [l[0] * r, y0 + s * CT, l[1] * r], o); o[0] += this.p[0]; o[1] += this.p[1]; o[2] += this.p[2]; return o; }
  alt() { return this.p[1] - (this.asc ? ASC.cg - ASC.base : LM.cg) - height(this.p[0], this.p[2]); }        // soles above ground, as the crew read it
  emit(k, d) { this.ev.push([k, d]); }

  // ---- P64: the computer flies a fuel-saving curve to a gate 30 m above the chosen spot
  guide() {
    const gate = 31, vT = [0, -2.4, 0], [tx, tz] = this.target, r = [tx - this.p[0], height(tx, tz) + LM.cg + gate - this.p[1], tz - this.p[2]];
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
    if (this.asc || this.down || this.wreck) return false; const u = this.up; this.junk = { p: this.p.slice(), v: this.v.slice(), q: this.q.slice(), w: this.w.map(x => x * .6), hit: false };
    for (let k = 0; k < 3; k++) this.p[k] += u[k] * (ASC.cg - LM.cg); this.asc = true; this.on = true; this.T = 0; this.mode = 'P66'; this.hold = null; this.emit('abort'); return true;
  }
  // How much height it takes to get from this fall to a survivable one, flying the same control law from this instant
  stopDist() {
    let v = this.v[1], T = this.on ? this.T : 0, m = this.mass, d = 0, c = Math.max(this.up[1], .05), ang = Math.acos(clamp(c, -1, 1)), t = 0; if (v > -2.4) return 0; const tau = this.easy ? .8 : 1.3;
    while (v < -2.4 && t < 40) { const dt = .05, cmd = m * (G + clamp((-.9 - v) / tau, -1.35, 4.8)) / Math.max(c, .5), goal = cmd > LM.tmax * 1.22 ? LM.full : clamp(cmd, LM.tmin, LM.tmax); T += (goal - T) * dt / .245; v += (T * c / m - G) * dt; d -= v * dt; ang = Math.max(ang - .14 * dt, 0); c = Math.max(Math.cos(ang), .05); m -= T / (LM.isp * G0) * dt; t += dt; } return d;
  }
  // Where she would come to rest over the ground if you let go of the stick now (easy handling)
  coast() {
    const g = Math.max(this.T / this.mass, G), h = Math.max(this.alt(), 0), lim = Math.tan((21 + 15 * clamp((h - 12) / 50, 0, 1)) * RAD) * G / g; let [x, , z] = this.p, vx = this.v[0], vz = this.v[2], up = this.up, [ux, , uz] = up, du = cross(qrot(this.q, this.w), up), rx = du[0], rz = du[2]; const ac = (this.fail.quad ? 2 : 4) * LM.jet * LM.arm / this.inertia()[0] * .1;
    for (let i = 0; i < 160 && Math.hypot(vx, vz) + Math.hypot(ux, uz) * 4 > .12; i++) { const dt = .1; let wx = (-vx - ux * g * .95) * .46 / g, wz = (-vz - uz * g * .95) * .46 / g; const l = Math.hypot(wx, wz); if (l > lim) { wx *= lim / l; wz *= lim / l; } const ex = wx - ux, ez = wz - uz, e = Math.hypot(ex, ez) || 1, k = Math.min(Math.sqrt(2.75 * e * ac), e * 2.2, .297) / e; rx += clamp(ex * k - rx, -ac, ac); rz += clamp(ez * k - rz, -ac, ac); ux += rx * dt; uz += rz * dt; vx += ux * g * dt; vz += uz * g * dt; x += vx * dt; z += vz * dt; } return [x, z];
  }
  abortDist() { let v = this.v[1], T = 0, d = 0, ang = Math.acos(clamp(this.up[1], -1, 1)), t = 0; while (v < 0 && t < 40) { const dt = .05; T += (ASC.T - T) * dt / .245; v += (T * Math.cos(ang) / ASC.m - G) * dt; d -= v * dt; ang = Math.max(ang - .2 * dt, 0); t += dt; } return d - ASC.base; }
  stop() { if (this.on) { this.on = false; this.emit('stop'); } }

  control(dt) {
    const m = this.mass, up = this.up; let want = null, rate = [0, 0, 0];
    if (this.mode === 'P64') {
      this.tgo -= dt; const a = this.guide(), l = Math.hypot(...a); want = [a[0] / l, a[1] / l, a[2] / l]; this.cmdT = m * (a[0] * up[0] + a[1] * up[1] + a[2] * up[2]);
      if (this.alt() < 31.5 || this.tgo < 3) this.takeover();
    }
    const sx = this.stick[0], sz = this.stick[1], sl = Math.hypot(sx, sz);
    if (this.mode === 'P66') {
      if (this.manual) this.cmdT = this.lever >= .99 ? LM.full : LM.tmin + clamp(this.lever / .9, 0, 1) * (LM.tmax - LM.tmin);
      else this.cmdT = m * (G + clamp((this.rod - this.v[1]) / (this.easy ? .8 : 1.3), -1.35, 4.8)) / Math.max(up[1], .5);
      if (this.easy && up[1] < .3) this.cmdT = LM.tmin;                    // on her side or upside down: idle until she is upright
      if (this.asc) want = lean(-this.v[0] * .12, -this.v[2] * .12, 2.2, .2);
      else if (this.easy) {                                               // push = how fast to go that way; let go = stop
        const h = Math.max(this.alt(), 0), top = clamp(4 + h * .075, 4, 24) * Math.min(sl, 1) ** 1.6, k = sl > .04 ? top / sl : 0, ah = this.T / m, lim = 21 + 15 * clamp((h - 12) / 50, 0, 1);
        want = lean((sx * k - this.v[0] - up[0] * ah * .95) * .46, (sz * k - this.v[2] - up[2] * ah * .95) * .46, Math.max(ah * up[1], G), Math.tan(lim * RAD));
      } else if (sl > .04) {                                                     // rate command: the harder you push, the faster it turns
        const k = Math.min(sl, 1), w = LM.maxRate * .8 * k * (.22 + .78 * k * k), dx = sx / sl, dz = sz / sl; rate = [dz * w, 0, -dx * w]; this.hold = null;    // up x dir
      } else if (this.steady) { const a = [clamp(-this.v[0] * .16, -.42, .42), G, clamp(-this.v[2] * .16, -.42, .42)], l = Math.hypot(...a); want = a.map(x => x / l); }
    }
    if (want) { const c = cross(up, want), s = Math.hypot(...c), ang = Math.atan2(s, up[0] * want[0] + up[1] * want[1] + up[2] * want[2]), k = s > 1e-6 ? (this.easy || this.asc ? Math.min(Math.sqrt(1.1 * ang * LM.jet * LM.arm * (this.fail.quad ? 2 : 4) / this.inertia()[0]), ang * 2.2, 17 * RAD) : Math.min(ang * .9, 10 * RAD)) / s : 0; rate = c.map(x => x * k); this.hold = null; }
    // digital autopilot: 100 lb jets are on or off, never in between
    const wb = this.w, rb = qinv(this.q, rate), J = this.jets; rb[1] = this.yaw * 8 * RAD; let still = !want && sl <= .04 && !this.yaw;
    if (still && !this.hold && Math.hypot(...wb) < 1 * RAD) this.hold = this.q.slice();        // attitude hold latches below 1 deg/s [C]
    let e = [0, 0, 0]; if (still && this.hold) { const d = qmul([-this.q[0], -this.q[1], -this.q[2], this.q[3]], this.hold), s = d[3] < 0 ? -2 : 2; e = [d[0] * s, d[1] * s, d[2] * s]; }
    const I = this.inertia(), live = !(this.down && this.rest > .4) && !this.wreck; let n = 0;
    for (let i = 0; i < 3; i++) { const acc = (this.fail.quad ? 2 : 4) * LM.jet * LM.arm / I[i], err = (rb[i] - wb[i]) + e[i] * 1.1, on = J[i] ? .12 : .45, band = on * RAD + acc * dt; const was = J[i]; J[i] = live && Math.abs(err) > band ? Math.sign(err) : 0; if (J[i]) { n++; this.fuelRcs = (this.fuelRcs || 0) + dt; } if (J[i] && J[i] !== was) this.emit('jet', [i, J[i]]); }
    this.jetOn = n;
  }
  inertia() { if (this.asc) return ASC.I; const k = this.mass / LM.m0; return [LM.I0[0] * k, LM.I0[1] * k, LM.I0[2] * k]; }

  step(dt) {                                       // one display frame, cut into small steps when near the ground
    if (this.junk && !this.junk.hit) { const j = this.junk; j.v[1] -= G * dt; for (let k = 0; k < 3; k++) j.p[k] += j.v[k] * dt; const d = qmul(j.q, j.w.map(x => x * dt / 2).concat(0)); for (let k = 0; k < 4; k++) j.q[k] += d[k]; qn(j.q); if (j.p[1] - LM.cg + .6 < height(j.p[0], j.p[2])) { j.hit = true; this.emit('junk', j.p.slice()); } }
    const near = this.alt() < 12 || this.down, h = near ? 1 / 960 : 1 / 240, n = Math.max(1, Math.round(dt / h)); for (let i = 0; i < n; i++) this.sub(dt / n); this.t += dt;
    const v = Math.hypot(...this.v), w = Math.hypot(...this.w); this.rest = this.down && v < .06 && w < .012 ? this.rest + dt : 0;
    if (this.legs.filter(l => l.on).length >= 3) { this.settled = (this.settled || 0) + dt; if (this.on && this.settled > (this.cutoff || 1.6)) this.stop(); } else this.settled = 0;
  }
  sub(dt) {
    this.control(dt);
    if (this.fail.leak) this.fuel = Math.max(0, this.fuel - this.fail.leak * dt);
    if (this.on && !this.asc && this.fuel <= 0) { this.on = false; this.emit('dry'); }
    let goal = !this.on ? 0 : this.asc ? ASC.T : this.cmdT > LM.tmax * 1.22 ? LM.full : clamp(this.cmdT, LM.tmin, LM.tmax);
    if (this.fail.surge && this.on && !this.asc) { this.sg = clamp((this.sg || 0) + (clamp(this.cmdT, LM.tmin, LM.full) - this.T) * dt, -9000, 9000); this.sgT = (this.sgT || 0) - dt; if (this.sgT <= 0 && (this.sg > 0) !== !!this.sgOn) { this.sgOn = this.sg > 0; this.sgT = .28; this.emit('surge', this.sgOn); } goal = this.sgOn ? LM.full : LM.tmin; }   // valve sticks at one end or the other
    this.T += (goal - this.T) * Math.min(1, dt / (this.on ? .22 : .6)); if (!this.on && this.T < 30) this.T = 0;
    if (!this.asc) this.fuel = Math.max(0, this.fuel - this.T / (LM.isp * G0) * dt);
    const m = this.mass, up = this.up, F = [up[0] * this.T, up[1] * this.T - m * G, up[2] * this.T], j = (this.fail.quad ? 2 : 4) * LM.jet * LM.arm, tb = [this.jets[0] * j, this.jets[1] * j, this.jets[2] * j], tw = [0, 0, 0];
    this.dv = this.T / m;
    const ww = qrot(this.q, this.w);
    const push = (P, f) => { const r = [P[0] - this.p[0], P[1] - this.p[1], P[2] - this.p[2]], c = cross(r, f); for (let i = 0; i < 3; i++) { F[i] += f[i]; tw[i] += c[i]; } };
    const velAt = P => { const c = cross(ww, [P[0] - this.p[0], P[1] - this.p[1], P[2] - this.p[2]]); return [this.v[0] + c[0], this.v[1] + c[1], this.v[2] + c[2]]; };
    if (this.p[1] - height(this.p[0], this.p[2]) < 14) this.ground(dt, push, velAt, m);
    // turn, then move
    const Ib = this.inertia(), tq = qinv(this.q, tw), w = this.w, g = cross(w, [Ib[0] * w[0], Ib[1] * w[1], Ib[2] * w[2]]);
    for (let i = 0; i < 3; i++) { w[i] += (tb[i] + tq[i] - g[i]) / Ib[i] * dt; this.v[i] += F[i] / m * dt; this.p[i] += this.v[i] * dt; }
    const d = qmul(this.q, [w[0] * dt / 2, w[1] * dt / 2, w[2] * dt / 2, 0]); for (let i = 0; i < 4; i++) this.q[i] += d[i]; qn(this.q);
  }
  ground(dt, push, velAt, m) {
    const rocks = rocksNear(this.p[0], this.p[2], 9, this._r || (this._r = [])), P = [0, 0, 0], n = [0, 1, 0]; let any = false;
    const deepest = (P, rad) => {                  // ground or boulder, whichever the point is further into
      let pen = height(P[0], P[2]) - P[1]; if (pen > -.6) { normal(P[0], P[2], .3, n); pen *= n[1]; }
      for (const r of rocks) { const dx = P[0] - r.x, dy = P[1] + rad - r.y, dz = P[2] - r.z, d = Math.hypot(dx, dy, dz), q = r.r * .97 + rad - d; if (q > pen && q > 0) { pen = q; n[0] = dx / d; n[1] = dy / d; n[2] = dz / d; } } return pen; };
    const asc = this.asc; if (!this.contact && !asc) for (let i = 1; i < 4; i++) { this.padPos(i, P); const u = this.up; for (let k = 0; k < 3; k++) P[k] -= u[k] * LM.probe; if (deepest(P, 0) > 0) { this.contact = true; this.emit('contact'); break; } }
    if (!asc) for (let i = 0; i < 4; i++) {
      const L = this.legs[i]; this.padPos(i, P); let pen = deepest(P, .12); L.on = false; L.load = 0; if (pen <= 0) { L.anchor = null; continue; }
      any = true; const v = velAt(P), vn = v[0] * n[0] + v[1] * n[1] + v[2] * n[2], v0 = Math.hypot(...v);
      if (!L.was) { L.was = true; this.emit('pad', [i, -vn, P.slice()]); if (!this.touch) { this.touch = { vy: this.v[1], vh: Math.hypot(this.v[0], this.v[2]), tilt: this.tilt, fuel: this.fuel, sec: this.hoverSec, p: this.p.slice(), engine: this.on, t: this.t }; } }
      let cap = L.broken ? 7000 : (L.s < LM.stroke[0] ? LM.crush[0] : L.s < LM.stroke[1] ? LM.crush[1] : 1e9) * CT, f = LM.soilK * pen;
      if (f > cap) { const s = pen - cap / LM.soilK; if (vn < 0) { L.s += s; L.crushV = s / dt; } f = cap; if (L.s > 2.3) L.s = 2.3; }
      else if (L.s >= LM.stroke[1] && !L.broken && f > 60000) { L.broken = true; this.emit('broken', i); }
      if (vn > .4 && (this.wreck || L.s > LM.stroke[1])) f *= .25;      // crushed metal does not spring back
      f = Math.min(f + 15000 * Math.max(-vn, 0) - 9000 * Math.max(vn, 0), Math.max(cap, f)); if (f < 0) f = 0;
      L.on = true; L.load = f; L.pen = pen;
      // friction: stick until the grip runs out, then slide
      const t = [v[0] - vn * n[0], v[1] - vn * n[1], v[2] - vn * n[2]]; if (!L.anchor) L.anchor = P.slice(); let ax = [P[0] - L.anchor[0], P[1] - L.anchor[1], P[2] - L.anchor[2]]; const an = ax[0] * n[0] + ax[1] * n[1] + ax[2] * n[2]; ax = ax.map((x, k) => x - an * n[k]);
      let ft = ax.map((x, k) => -x * 260000 - t[k] * 9000), fl = Math.hypot(...ft), lim = Math.min(LM.mu + .13 * Math.max(Math.hypot(...t) - .6, 0), .95) * f + 1454 * Math.min(pen, .1);   // fast pads plough up a wall of soil [est]
      if (fl > lim) { const k = lim / fl; ft = ft.map(x => x * k); const al = Math.hypot(...ax); if (al * 260000 > lim) { const q = lim / 260000 / al; for (let k = 0; k < 3; k++) L.anchor[k] = P[k] - ax[k] * q; } L.slide = v0; } else L.slide = 0;
      push(P, [n[0] * f + ft[0], n[1] * f + ft[1], n[2] * f + ft[2]]);
    }
    // engine bell: a thin skirt that simply crumples
    if (!asc) { const b = qrot(this.q, [0, y0 + .48 + this.bell, 0]); for (let k = 0; k < 3; k++) b[k] += this.p[k]; const pen = deepest(b, 0); if (pen > 0) { any = true; if (!this.bell) this.emit('bell'); const f = Math.min(LM.soilK * pen, 14000); if (pen > .04) this.bell = Math.min(this.bell + pen - .04, .8); push(b, [n[0] * f, n[1] * f, n[2] * f]); } }
    for (const h of HULL) { if (asc && h[1] < y0 + 2.9) continue; qrot(this.q, asc ? [h[0], h[1] + LM.cg - ASC.cg, h[2]] : h, P); for (let k = 0; k < 3; k++) P[k] += this.p[k]; const pen = deepest(P, 0); if (pen <= 0) continue; any = true; const v = velAt(P), vn = v[0] * n[0] + v[1] * n[1] + v[2] * n[2]; if (-vn > .3) { this.hit = Math.max(this.hit, -vn); this.emit('hull', [-vn, P.slice()]); } if (-vn > (asc ? 1.5 : 3.4) && !this.wreck) /* [est] a slow topple in lunar gravity lands the cabin at about 3 m/s; faster than that is a crash */ { this.wreck = true; this.smash = Math.hypot(...this.v); this.on = false; this.emit('wreck', Math.hypot(...this.v)); }
      const f = clamp(500000 * pen * (vn > 0 ? .12 : 1) - 22000 * vn, 0, 220000), t = [v[0] - vn * n[0], v[1] - vn * n[1], v[2] - vn * n[2]], tl = Math.hypot(...t), fr = tl > 1e-4 ? Math.min(.5 * f, tl * 9000) / tl : 0; push(P, [n[0] * f - t[0] * fr, n[1] * f - t[1] * fr, n[2] * f - t[2] * fr]); }
    if (any) this.down = true;
  }
  save() { return { p: this.p.slice(), q: this.q.slice(), v: this.v.slice(), T: this.T, j: this.jets.slice(), s: this.legs.map(l => l.s), on: this.legs.map(l => l.on), t: this.t, wreck: this.wreck, smash: this.smash || 0, contact: this.contact, bell: this.bell, asc: this.asc, junk: this.junk && { p: this.junk.p.slice(), q: this.junk.q.slice(), hit: this.junk.hit } }; }
}

export function judge(L, at = [0, 0]) {                         // what kind of landing was it?
  const T = L.touch || { vy: L.v[1], vh: 0, tilt: L.tilt, sec: L.hoverSec, p: L.p }, tilt = L.tilt, s = Math.max(...L.legs.map(l => l.s)), broken = L.legs.filter(l => l.broken).length, vy = -T.vy / FT, vh = T.vh / FT;
  const r = { vy, vh, tilt, stroke: s, broken, sec: T.sec, miss: Math.hypot(L.p[0] - at[0], L.p[2] - at[1]), bell: L.bell > .02 };
  if (L.wreck) r.kind = 'lost'; else if (tilt > 45) r.kind = 'tipped'; else if (broken || L.hit > .8) r.kind = 'damaged'; else if (tilt > 12) r.kind = 'steep'; else if (s > .36 || vy > 8.5 || vh > 4) r.kind = 'hard'; else if (vy < 6.6 && vh < 2 && tilt < 6) r.kind = 'perfect'; else r.kind = 'good';
  const c = (x, a, b) => clamp((b - x) / (b - a), 0, 1), ok = { lost: 0, tipped: .1, damaged: .3, steep: .5, hard: .7, good: 1, perfect: 1 }[r.kind];
  r.score = Math.round(ok * (300 * c(vy, 3, 10) + 250 * c(vh, .5, 5) + 200 * c(tilt, 2, 14) + 150 * c(r.miss, 40, 400) + 100 * clamp(T.sec / 110, 0, 1))); return r;
}
