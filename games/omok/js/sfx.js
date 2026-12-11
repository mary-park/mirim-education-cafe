/* 퀴즈 오목 (A11) · sfx.js — 효과음 Web Audio 합성 (외부 파일 없음, 기획서 7장)
   돌 놓기 "딱", 낙하, 정답, 오답, 위험 알림, 승리 팡파레, 결정적 한 수, 시간 째깍, 힌트
   window.OmokSFX.set({ on, vol(0~100) }) · 첫 터치·클릭 때 소리 장치를 깨움 */
(function (root) {
  'use strict';
  const S = { ctx: null, master: null, buf: null, on: true, vol: 70 };

  function init() {
    if (S.ctx) { if (S.ctx.state === 'suspended') S.ctx.resume().catch(() => {}); return; }
    try {
      const AC = root.AudioContext || root.webkitAudioContext; if (!AC) return;
      S.ctx = new AC(); S.master = S.ctx.createGain(); S.master.gain.value = S.vol / 100; S.master.connect(S.ctx.destination);
      const len = S.ctx.sampleRate, b = S.ctx.createBuffer(1, len, S.ctx.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      S.buf = b;
    } catch (e) { S.ctx = null; }
  }
  const ok = () => S.on && S.vol > 0 && S.ctx && S.ctx.state === 'running';

  function env(g, t, a, peak, rel) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + Math.max(0.03, rel));
  }
  function tone(t, dur, type, f1, f2, peak) {
    const c = S.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f1, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    env(g, t, 0.006, peak, dur); o.connect(g).connect(S.master); o.start(t); o.stop(t + dur + 0.05);
  }
  function noise(t, dur, type, freq, q, peak, endFreq) {
    const c = S.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = S.buf; s.loop = true; f.type = type; f.frequency.setValueAtTime(freq, t); if (q) f.Q.value = q;
    if (endFreq) f.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
    env(g, t, 0.002, peak, dur); s.connect(f).connect(g).connect(S.master); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
  }
  const now = () => S.ctx.currentTime;

  const api = {
    init,
    set(o) {
      if ('on' in o) S.on = !!o.on;
      if ('vol' in o) { S.vol = +o.vol; if (S.master) S.master.gain.setTargetAtTime(S.vol / 100, S.ctx.currentTime, 0.05); }
    },
    /* 원목 판에 돌 놓는 "딱" */
    stone() { if (!ok()) return; const t = now(); noise(t, 0.05, 'bandpass', 2400, 1.2, 0.9); tone(t, 0.09, 'sine', 320, 140, 0.55); tone(t, 0.04, 'triangle', 1500, 900, 0.15); },
    /* 낙하: 휘익 떨어지고 "딱" */
    drop() { if (!ok()) return; const t = now(); noise(t, 0.22, 'bandpass', 3200, 2, 0.18, 700); setTimeout(api.stone, 200); },
    correct() { if (!ok()) return; const t = now(); tone(t, 0.14, 'sine', 1046, 0, 0.32); tone(t + 0.1, 0.14, 'sine', 1318, 0, 0.32); tone(t + 0.2, 0.32, 'sine', 1568, 0, 0.34); },
    wrong() { if (!ok()) return; const t = now(); tone(t, 0.18, 'square', 220, 200, 0.1); tone(t + 0.2, 0.34, 'square', 175, 140, 0.1); },
    /* 위험 알림: 짧은 두 번 "삐빅" */
    threat() { if (!ok()) return; const t = now(); tone(t, 0.07, 'triangle', 1250, 0, 0.18); tone(t + 0.11, 0.07, 'triangle', 1250, 0, 0.18); },
    tick() { if (!ok()) return; tone(now(), 0.03, 'square', 1800, 0, 0.05); },
    hint() { if (!ok()) return; const t = now(); tone(t, 0.25, 'sine', 1760, 2637, 0.12); noise(t, 0.2, 'highpass', 5000, 0, 0.05); },
    /* 결정적 한 수: 슈욱 + 반짝 */
    swoosh() { if (!ok()) return; const t = now(); noise(t, 0.35, 'bandpass', 800, 1, 0.25, 4000); tone(t + 0.25, 0.3, 'triangle', 2093, 0, 0.12); },
    /* 승리 팡파레: 도 미 솔 ― 도(높은) 화음 */
    win() {
      if (!ok()) return; const t = now();
      [[523, 0], [659, 0.13], [784, 0.26]].forEach(([f, d]) => { tone(t + d, 0.16, 'triangle', f, 0, 0.3); tone(t + d, 0.16, 'square', f, 0, 0.04); });
      [1046, 1318, 1568].forEach(f => { tone(t + 0.42, 0.9, 'triangle', f, 0, 0.22); tone(t + 0.42, 0.9, 'sine', f / 2, 0, 0.1); });
    },
    draw() { if (!ok()) return; const t = now(); tone(t, 0.2, 'triangle', 659, 0, 0.2); tone(t + 0.22, 0.4, 'triangle', 587, 0, 0.2); }
  };
  /* 브라우저는 사용자가 한 번 누른 뒤에야 소리를 허락함 */
  if (root.addEventListener) root.addEventListener('pointerdown', init, { passive: true });
  root.OmokSFX = api;
})(window);
