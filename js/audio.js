// Everything here is made from noise and tones. Outside there is no air: what you hear comes through the cabin floor.
let A = null, out, eng, engF, engG, low, lowG, fan, gas, nz, on = true;
export function unlock() {
  if (A) { A.resume?.(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; A = new C(); out = A.createGain(); out.gain.value = on ? .9 : 0; const cp = A.createDynamicsCompressor(); cp.threshold.value = -14; out.connect(cp); cp.connect(A.destination);
  nz = A.createBuffer(2, A.sampleRate * 3, A.sampleRate); for (let c = 0; c < 2; c++) { const d = nz.getChannelData(c); let b = 0; for (let i = 0; i < d.length; i++) { b = b * .985 + (Math.random() * 2 - 1) * .12; d[i] = b; } for (let i = 0; i < 4000; i++) { const k = i / 4000; d[i] = d[i] * k + d[d.length - 4000 + i] * (1 - k); } }
  const loop = (f, q, type) => { const s = A.createBufferSource(); s.buffer = nz; s.loop = true; s.loopEnd = 3 - 4000 / A.sampleRate; const F = A.createBiquadFilter(); F.type = type; F.frequency.value = f; F.Q.value = q; const g = A.createGain(); g.gain.value = 0; s.connect(F); F.connect(g); g.connect(out); s.start(0, Math.random()); return [F, g]; };
  [engF, engG] = loop(150, .5, 'lowpass'); [low, lowG] = loop(48, 2.2, 'bandpass'); [, fan] = loop(620, .8, 'bandpass'); [, eng] = loop(1500, .4, 'bandpass'); [, gas] = loop(3100, .7, 'bandpass');
}
export function setOn(v) { on = v; if (out) out.gain.setTargetAtTime(v ? .9 : 0, A.currentTime, .05); }
export const hiss = k => { if (A) gas.gain.setTargetAtTime(k * .9, A.currentTime, .05); };      // a thruster stuck open
export function level(T, flying, near) { if (!A) return; if (!flying) hiss(0); const k = Math.min(T / 26000, 1.5), t = A.currentTime; engG.gain.setTargetAtTime(k * .85, t, .12); engF.frequency.setTargetAtTime(95 + k * 130, t, .15); lowG.gain.setTargetAtTime(k * 2.4, t, .12); fan.gain.setTargetAtTime(flying ? .035 : 0, t, .4); eng.gain.setTargetAtTime(near * k * .16, t, .1); }
function burst(f, q, g, d, type = 'bandpass', at = 0) { if (!A) return; const t = A.currentTime + at, s = A.createBufferSource(); s.buffer = nz; const F = A.createBiquadFilter(); F.type = type; F.frequency.value = f; F.Q.value = q; const G = A.createGain(); G.gain.setValueAtTime(0, t); G.gain.linearRampToValueAtTime(g, t + .006); G.gain.exponentialRampToValueAtTime(.0005, t + d); s.connect(F); F.connect(G); G.connect(out); s.start(t, Math.random() * 2, d + .05); }
function tone(f, d, g, type = 'sine', at = 0, f2) { if (!A) return; const t = A.currentTime + at, o = A.createOscillator(), G = A.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); G.gain.setValueAtTime(0, t); G.gain.linearRampToValueAtTime(g, t + .006); G.gain.setValueAtTime(g, t + d * .8); G.gain.linearRampToValueAtTime(0, t + d); o.connect(G); G.connect(out); o.start(t); o.stop(t + d + .02); }
let lastJet = 0; export const jet = () => { if (!A || A.currentTime - lastJet < .045) return; lastJet = A.currentTime; burst(170, 1.2, 1.5, .13); burst(900, 2.5, .22, .07); tone(74, .09, .22, 'sine', 0, 48); };
export const click = () => { burst(2400, 3, .5, .03); tone(190, .025, .12, 'square'); };
export const beep = () => tone(2525, .22, .035);
export const contact = () => { tone(880, .5, .10, 'triangle'); tone(1320, .5, .05, 'triangle'); };
export const thud = k => { burst(70, .8, 3.2 * k, .5, 'lowpass'); burst(320, 1.4, 1.2 * k, .32); burst(1300, 2, .4 * k, .2, 'bandpass', .02); tone(52, .3, .5 * Math.min(k, 1), 'sine', 0, 30); };
export const crash = () => { for (let i = 0; i < 9; i++) { burst(120 + Math.random() * 1500, 1, 2.6 - i * .24, .5 + Math.random() * .8, 'bandpass', i * .07 * Math.random() * 2); } thud(1.6); };
export const alarm = () => { for (let i = 0; i < 4; i++) tone(i % 2 ? 750 : 1000, .16, .05, 'square', i * .17); };
export const heart = k => { tone(58, .11, .55 * k, 'sine', 0, 38); tone(52, .12, .4 * k, 'sine', .17, 34); };
export const split = () => { burst(90, .7, 4, .7, 'lowpass'); burst(2100, 1.2, 1.6, .16); burst(600, .8, 2, .5, 'bandpass', .05); tone(64, .5, .5, 'sine', 0, 28); };
export const fault = () => { for (let i = 0; i < 3; i++) { tone(620, .13, .07, 'square', i * .3); tone(465, .13, .07, 'square', i * .3 + .14); } };
export const win = n => { const s = [392, 494, 587, 784, 988]; for (let i = 0; i <= Math.min(n + 1, 4); i++) { tone(s[i], .34, .085, 'triangle', i * .11); tone(s[i] * 2, .22, .02, 'sine', i * .11); } };
export const lose = () => { tone(196, .5, .09, 'triangle', 0, 147); tone(147, .8, .09, 'triangle', .32, 98); };
export const puff = () => { burst(260, .8, .9, .35); burst(900, 1.4, .35, .25, 'bandpass', .05); };
export const whoosh = k => { burst(420, .9, 2.4 * k, .3); burst(1500, 1.1, .9 * k, .22, 'bandpass', .03); tone(150, .24, .2 * k, 'sine', 0, 60); };
export const gate = n => { const f = 392 * 2 ** (Math.min(n, 13) / 12); tone(f, .16, .07, 'triangle'); tone(f * 1.5, .2, .05, 'triangle', .07); };
export const notch = up => { burst(1800, 3, .5, .025); tone(up ? 260 : 170, .03, .14, 'square'); };
export function say(text, voice) { beep(); if (!voice || !window.speechSynthesis) return; try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.rate = 1.12; u.pitch = .85; u.volume = .8; u.lang = 'en-US'; speechSynthesis.speak(u); } catch { } }
