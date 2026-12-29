// Free flight over the whole valley in a flyer you set up yourself. No graphics here, so it also runs in node.
import { height, normal, rocksNear, G } from './world.js'; import { Lander, FLYER, SHIPS } from './physics.js';
const clamp = (x, a, b) => Math.min(Math.max(x, a), b), G0 = 9.80665, FRAME = 235;      // FRAME: pilot, seat and plumbing, kg
// Every slider runs 0 to 1. Costs are weight and thirst, nothing is locked. [est] throughout: these are ours, not 1969's.
export const STOCK = { engine: .5, tanks: .4, jets: .55, legs: .4, brain: 2 };
export const PRESETS = { Gentle: { engine: .12, tanks: .5, jets: .3, legs: .6, brain: 2 }, Quick: STOCK, Wild: { engine: 1, tanks: .55, jets: 1, legs: .25, brain: 2 } };
export const BRAINS = [['Off', 'You hold the throttle and the lean yourself'], ['Some', 'Holds your height, but does not look ahead'], ['Full', 'Holds your height and sees hills coming']];
export function build(d) {                         // sliders to a ship
  const T = 1500 * 12 ** d.engine, tank = 40 + 260 * d.tanks, kg = { engine: 14 + T * .0075, tanks: 8 + tank * .12, jets: 6 + 26 * d.jets, legs: 6 + 60 * d.legs ** 1.5 }, dry = FRAME + [0, 10, 28][d.brain] + kg.engine + kg.tanks + kg.jets + kg.legs;
  return { ...FLYER, dry, full: T, tmax: T, tmin: 0, isp: 293, tank, turnRate: (80 + 260 * d.jets) * Math.PI / 180, crash: 2 + 7 * d.legs, brain: d.brain, m0: dry + tank, lag: .06, press: d.brain === 2 ? clamp(T / (dry + tank) * .35, 1.5, 7) : 2 };
}
export function figures(d) {                       // what the workshop shows, full tanks, level flight
  const S = build(d), m = S.dry + S.tank, A = S.full / m, Ah = Math.sqrt(Math.max(A * A - G * G, .01)), flip = 1.9 / S.turnRate, ve = S.isp * G0; let f = S.tank * .97, t = 0, x = 0; const v = 60; f -= (S.dry + f) * (1 - Math.exp(-2 * v * 1.15 / ve)); while (f > 0 && t < 3600) { f -= (S.dry + f) * G / ve; t++; x += v; }
  return { weight: m, pull: A / G0, to100: 100 / Ah, stop: 100 * flip + 5000 / Ah, range: x / 1000, drop: S.crash };
}
export const holdH = u => u < .05 ? 0 : 1.6 * 250 ** ((u - .05) / .95), holdU = h => .05 + .95 * Math.log(Math.max(h, 1.6) / 1.6) / Math.log(250);
export class Free extends Lander {
  constructor(d, o) {
    super({ ship: 'flyer', ...o, mode: 'P66', easy: true }); this.S = build(d); this.d = d; this.free = true; this.fuel = o.fuel ?? this.S.tank; this.hd = o.hd || 0; this.u = [0, 1, 0]; this.lev = o.lev ?? .3; this.on = !o.parked; this.down = !!o.parked; this.solid = o.solid || null; this.air = 0; this.top = 0; this.dist = 0; this.pass = new Map(); this.T = this.on ? this.mass * G : 0; this.pose();
  }
  get dirv() { return [Math.sin(this.hd), Math.cos(this.hd)]; }
  get speed() { return Math.hypot(this.v[0], this.v[2]); }
  get accel() { const a = this.S.full / this.mass; return Math.sqrt(Math.max(a * a - G * G * 1.2, .05)); }
  room() { const v = this.speed; return v * 1.5 / this.S.turnRate + v * v / (2 * this.accel * .92); }      // metres to stop from here
  pose() { const [x, y, z] = this.u, s = Math.sin(this.hd / 2), c = Math.cos(this.hd / 2), l = Math.sqrt(Math.max((1 + y) * 2, 1e-6)), a = [z / l, 0, -x / l, l / 2]; this.q = [a[0] * c - a[2] * s, a[3] * s, a[2] * c + a[0] * s, a[3] * c]; const n = Math.hypot(...this.q); this.q = this.q.map(k => k / n); }
  ahead() {                                        // the first boulder she cannot clear before she could stop, metres, or 0
    const sp = this.speed; if (sp < 8 || this.down) return 0; const st = Math.min(Math.max(this.room() + 3, sp * 2.4), Math.max(260, sp * 3.5)), ux = this.v[0] / sp, uz = this.v[2] / sp, h = this.alt(); for (let d = 4; d < st; d += 5) for (const r of rocksNear(this.p[0] + ux * d, this.p[2] + uz * d, 3.2)) { const X = r.x - this.p[0], Z = r.z - this.p[2], a = X * ux + Z * uz; if (a > 0 && Math.abs(X * uz - Z * ux) < r.r + 1 && r.y + r.r > height(r.x, r.z) + h - .9) return a; } return 0;
  }
  step(dt) { const n = Math.max(1, Math.round(dt * 120), Math.ceil(this.speed * dt / .7)); for (let i = 0; i < n && !this.wreck; i++) this.fly(dt / n); this.t += dt; this.pose(); }
  want(dt) {                                       // the pull the computer asks for, m/s2, gravity included
    const S = this.S, [sx, sy] = this.stick, [fx, fz] = this.dirv, rx = -fz, rz = fx, v = this.v, sp = this.speed, alt = this.alt();
    if (S.brain === 0) { const l = Math.min(Math.hypot(sx, sy), 1), a = l * 1.45, k = l > .02 ? Math.sin(a) / Math.hypot(sx, sy) : 0, A = this.lev ** 2 * S.full / this.mass; if (sp > 5) { let e = Math.atan2(v[0], v[2]) - this.hd; e = Math.atan2(Math.sin(e), Math.cos(e)); this.hd += e * dt * 1.5; } return [(fx * sy + rx * sx) * k * A, Math.cos(a) * A, (fz * sy + rz * sx) * k * A]; }
    const cap = this.S.full / this.mass, land = this.lev < .05, hold = holdH(this.lev);
    // up and down: hold the height the lever asks for, and with a full computer start climbing before the hill arrives
    let ay; this.steep = false; if (land) ay = clamp((-clamp(.7 + alt * .22, .8, 9) - v[1]) * 2.2, -G, cap); else { const g0 = height(this.p[0], this.p[2]), t = .35, gv = sp > 2 ? (height(this.p[0] + v[0] * t, this.p[2] + v[2] * t) - g0) / t : 0; let vd = Math.max(clamp((hold - alt) * 1.3, -14, 22), -Math.sqrt(Math.max(cap * .8 - G, .2) * Math.max(alt, 0)) - .3) + gv;
      if (S.brain === 2) { const y = this.p[1] - S.cg, m = Math.min(hold * .55, 8); for (let q = .25; q < 3; q += q < 1 ? .12 : .3) vd = Math.max(vd, (height(this.p[0] + v[0] * q, this.p[2] + v[2] * q) + m * Math.min(q * 2, 1) - y) / q); }
      if (S.brain === 2 && sp > 8) { const y = this.p[1] - S.cg, up = cap * .8 - G, far = clamp(sp / Math.max(this.accel, .5) + 1.5, 3, 24); let vn = -99; for (let q = .4; q < far; q += q < 6 ? .4 : 1) { const rise = height(this.p[0] + v[0] * q, this.p[2] + v[2] * q) + 2.5 - y; vn = Math.max(vn, rise / q - .5 * up * .55 * q); if (q > .9 && 2 * (rise - v[1] * q) / (q * q) > up * (this.held ? .6 : .8)) this.steep = true; } vd = Math.max(vd, vn); } this.held = this.steep;      // never dive faster than she can pull out; brake for a slope she cannot climb
      ay = clamp(vd - v[1], -40, 40) * 3; ay = clamp(ay, -G - S.press, cap * (this.steep ? .72 : .96) - G); }
    const Y = Math.max(ay + G, 0), Ah = Math.sqrt(Math.max(cap * cap - Y * Y, .02)) * .97; let push;
    // right thumb: along to speed up, back to brake, across to turn. Let go and nothing slows you: there is no air
    const vl = v[0] * rx + v[2] * rz, vf = v[0] * fx + v[2] * fz; this.hd -= sx * dt * clamp(Ah * .75 / Math.max(sp, 1), .25, 1.9) * (Math.abs(sx) > .05 ? 1 : 0);
    let al = clamp(-vl * 2.6, -Ah, Ah), room = Math.sqrt(Math.max(Ah * Ah - al * al, 0)); if (sy < -.08) push = vf > .3 ? -Math.min(room * Math.min(-sy * 1.15, 1), vf * 3) : clamp((-4 - vf) * 2, -3, 3) * -sy; else push = room * Math.max(sy, 0) ** 1.4 * (sy > .06 ? 1 : 0);
    if (this.steep) push = -Math.min(room, Math.max(vf, 0) * 3); if (Math.hypot(sx, sy) < .08 && sp < 5) { push = clamp(-vf * 1.6, -room, room); } if (land && alt < 25) { push = clamp(-vf * 2, -room, room); }
    return [fx * push + rx * al, ay + G, fz * push + rz * al];
  }
  fly(dt) {
    const S = this.S, v = this.v, p = this.p; if (this.down) { this.T = 0; this.rest += dt; if ((S.brain ? this.lev > .1 : this.lev ** 2 * S.full > this.mass * G * 1.05) && this.fuel > .5) { this.down = false; this.on = true; this.rest = 0; this.emit('lift'); } return; }
    if (this.on && this.fuel <= 0) { this.on = false; this.emit('dry'); }
    const a = this.want(dt), l = Math.hypot(...a); this.lift = a[1] < 0 ? a[1] : 0;
    if (this.on && l > .05) { const w = a.map(x => x / l), u = this.u; if (w[1] < -.2) { w[1] = -.2; } const c = clamp(u[0] * w[0] + u[1] * w[1] + u[2] * w[2], -1, 1), ang = Math.acos(c); if (ang > 1e-4) { const k = Math.min(1, Math.min(S.turnRate, ang * 14) * dt / ang), s0 = Math.sin((1 - k) * ang), s1 = Math.sin(k * ang), s = Math.sin(ang) || 1; for (let i = 0; i < 3; i++) u[i] = (u[i] * s0 + w[i] * s1) / s; const n = Math.hypot(...u); for (let i = 0; i < 3; i++) u[i] /= n; } }
    let dot = Math.max(0, a[0] * this.u[0] + a[1] * this.u[1] + a[2] * this.u[2]); if (S.brain && this.u[1] > .02) dot = Math.min(dot, Math.max(a[1], 0) / this.u[1]);      // while she is still turning, only hold her up
    const goal = this.on ? clamp(dot * this.mass, 0, S.full) : 0; this.T += (goal - this.T) * Math.min(1, dt / S.lag); this.fuel = Math.max(0, this.fuel - this.T / (S.isp * G0) * dt);
    const A = this.T / this.mass; for (let i = 0; i < 3; i++) v[i] += this.u[i] * A * dt; v[1] -= G * dt; if (S.brain && this.on && this.lift < 0) v[1] += Math.max(this.lift, -S.press) * dt;      // part of the engine turned upward presses her down over a crest
    for (let i = 0; i < 3; i++) p[i] += v[i] * dt; const sp = this.speed; this.dist += sp * dt; this.top = Math.max(this.top, sp); const alt = this.alt(); this.air = alt > 0 ? this.air + dt : 0;
    for (const r of rocksNear(p[0], p[2], 6)) { const d = Math.hypot(r.x - p[0], r.y - p[1], r.z - p[2]) - r.r; if (d < .75 && sp + Math.abs(v[1]) > 1) return this.smashed(true); if (sp > 20 && d < 5) { const q = this.pass.get(r); if (q === undefined || d < q) this.pass.set(r, d); } } for (const [r, d] of this.pass) if ((r.x - p[0]) * v[0] + (r.z - p[2]) * v[2] < 0) { this.pass.delete(r); if (d < 3) this.emit('close', d); }
    if (this.solid && Math.hypot(p[0] - this.solid[0], p[2] - this.solid[1]) < this.solid[2] && alt < this.solid[3]) return this.smashed('shelter');
    if (this.solids) for (const s of this.solids) { const X = p[0] - s[0], Z = p[2] - s[1], d = Math.hypot(X, Z), r = s[2] * (1 - .6 * alt / s[3]) + 1; if (alt < s[3] && d < r) { if (sp > 20 && !this.soft) return this.smashed('cone'); const a = X / (d || 1), b = Z / (d || 1), q = v[0] * a + v[2] * b; p[0] = s[0] + a * r; p[2] = s[1] + b * r; if (q < 1) { v[0] += a * (1.5 - q); v[2] += b * (1.5 - q); this.emit('scrape', [Math.min(-q, 3), sp]); } } }
    if (alt < 0) { const n = normal(p[0], p[2], .8), vn = v[0] * n[0] + v[1] * n[1] + v[2] * n[2]; p[1] -= alt; if (vn < 0) { const hit = -vn; if (hit > S.crash || this.u[1] < .5 && hit > 1.5) { this.hit = hit; return this.smashed(false); } for (let i = 0; i < 3; i++) v[i] -= n[i] * vn * 1.1; const s = Math.hypot(...v); if (sp > 3 && hit > .3) this.emit('scrape', [hit, sp]); const f = Math.max(0, 1 - (.5 * hit + 1.5 * dt) / Math.max(s, .01)); for (let i = 0; i < 3; i++) v[i] *= f; }
      if (sp < 1.6 && (S.brain ? this.lev < .05 : this.lev ** 2 * S.full < this.mass * G * .9) || !this.on && sp < 1.6) { this.v = [0, 0, 0]; this.down = true; this.on = false; this.u = normal(p[0], p[2], 1.2).slice(); this.T = 0; this.rest = 0; this.emit('down'); } }
  }
  smashed(rock) { this.wreck = true; this.on = false; this.T = 0; this.hitRock = rock; this.smash = Math.hypot(...this.v); this.emit('wreck', this.smash); }
  save() { return { ...super.save(), ship: 'flyer', kit: this.d, full: this.S.full, s: this.down ? [.05, .05, .05, .05] : [0, 0, 0, 0] }; }
}
