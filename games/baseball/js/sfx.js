/* 홈런! 퀴즈 베이스볼 (A10) · sfx.js — 효과음 Web Audio 합성 (파일 없음) */
/* ---------- 효과음 (Web Audio 합성, 외부 파일 없음) ---------- */
const SFX = {
  ctx:null, master:null, buf:null,
  init(){
    if (this.ctx){ if (this.ctx.state === 'suspended') this.ctx.resume().catch(()=>{}); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      this.ctx = new AC(); this.master = this.ctx.createGain(); this.master.gain.value = cfg.volume; this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate*2, b = this.ctx.createBuffer(1, len, this.ctx.sampleRate), d = b.getChannelData(0);
      for (let i=0;i<len;i++) d[i] = Math.random()*2-1;
      this.buf = b;
    } catch(e){ this.ctx = null; }
  },
  setVol(v){ if (this.master) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, .05); },
  ok(){ return cfg.sound && cfg.volume > 0 && this.ctx && this.ctx.state === 'running'; },
  env(g, t, a, peak, hold, rel){ g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(peak,t+a); g.gain.setValueAtTime(peak,t+a+hold); g.gain.exponentialRampToValueAtTime(0.0001,t+a+hold+Math.max(.03,rel)); },
  noise(t, dur, type, freq, q, peak, a=0.003, hold=0, endFreq, dest){
    const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.buf; s.loop = true; f.type = type; f.frequency.setValueAtTime(freq,t); if (q) f.Q.value = q;
    if (endFreq) f.frequency.exponentialRampToValueAtTime(endFreq, t+dur);
    this.env(g,t,a,peak,hold,dur-a-hold);
    s.connect(f).connect(g).connect(dest || this.master); s.start(t, Math.random()); s.stop(t+dur+.1);
    return g;
  },
  tone(t, dur, type, f1, f2, peak){
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f1,t); if (f2) o.frequency.exponentialRampToValueAtTime(f2,t+dur);
    this.env(g,t,.004,peak,0,dur); o.connect(g).connect(this.master); o.start(t); o.stop(t+dur+.05);
  },
  /* 사람 목소리 군중: 톱니파(성대) → 모음 포먼트 필터(입 모양) × 여러 명 */
  voices(kind, level, sec){
    const c = this.ctx, t = c.currentTime, out = c.createGain(); out.gain.value = level; out.connect(this.master);
    const VOW = {a:[[800,6,1],[1200,8,.55],[2500,10,.2]], o:[[480,6,1],[860,8,.5],[2400,10,.12]], e:[[520,6,1],[1800,9,.45],[2550,10,.2]], u:[[340,6,1],[760,8,.4],[2300,10,.1]]};
    const n = kind === 'cheer' ? 16 : 10;
    for (let i=0;i<n;i++){
      const st = t + Math.random()*.3, dur = sec*(.65+Math.random()*.4);
      const o = c.createOscillator(); o.type = 'sawtooth';
      const f0 = Math.random() < .45 ? 105+Math.random()*55 : 190+Math.random()*130;
      if (kind === 'cheer'){ o.frequency.setValueAtTime(f0*.85,st); o.frequency.linearRampToValueAtTime(f0*1.3,st+.3); o.frequency.linearRampToValueAtTime(f0*1.12,st+dur); }
      else if (kind === 'groan'){ o.frequency.setValueAtTime(f0*1.2,st); o.frequency.exponentialRampToValueAtTime(f0*.72,st+dur); }
      else { o.frequency.setValueAtTime(f0*.8,st); o.frequency.linearRampToValueAtTime(f0*1.25,st+dur*.55); o.frequency.linearRampToValueAtTime(f0,st+dur); }
      const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 4.5+Math.random()*2.5; lg.gain.value = f0*.03; lfo.connect(lg).connect(o.frequency);
      const vg = c.createGain(); this.env(vg, st, .14, 1, dur*.45, dur*.55-.14);
      const vow = kind === 'cheer' ? (Math.random() < .65 ? VOW.a : VOW.e) : kind === 'groan' ? (Math.random() < .5 ? VOW.a : VOW.u) : VOW.o;
      vow.forEach(([F,Q,G]) => { const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = F*(.93+Math.random()*.14); bp.Q.value = Q; const g = c.createGain(); g.gain.value = G*2.2/Math.sqrt(n); o.connect(bp).connect(g).connect(vg); });
      vg.connect(out); o.start(st); lfo.start(st); o.stop(st+dur+.2); lfo.stop(st+dur+.2);
    }
    this.noise(t, sec, 'bandpass', 1100, .5, .22, .2, sec*.4, 0, out);       // 숨소리·웅성거림
    if (kind === 'cheer') for (let i=0;i<sec*16;i++) this.noise(t+.15+Math.random()*sec*.9, .035, 'highpass', 1600+Math.random()*1200, 0, .2+Math.random()*.35, .002, 0, 0, out); // 박수
  },
  mitt(){ if (!this.ok()) return; const t = this.ctx.currentTime; this.noise(t,.09,'lowpass',900,0,.9); this.tone(t,.12,'sine',150,55,.8); },
  crack(){ if (!this.ok()) return; const t = this.ctx.currentTime; this.noise(t,.07,'highpass',1400,0,1); this.tone(t,.05,'triangle',1900,1200,.35); this.tone(t,.18,'sine',620,480,.25); },
  whoosh(sec){ if (!this.ok()) return; this.noise(this.ctx.currentTime, sec, 'bandpass', 2600, 1.4, .22, sec*.6, 0, 500); },
  crowd(level=.4, sec=2){ if (this.ok()) this.voices('cheer', level, sec); },
  groan(){ if (this.ok()) this.voices('groan', .45, 1.1); },
  ooh(){ if (this.ok()) this.voices('ooh', .4, 1); },
  ding(ok){ if (!this.ok()) return; const t = this.ctx.currentTime;
    if (ok){ this.tone(t,.18,'sine',880,0,.35); this.tone(t+.12,.3,'sine',1320,0,.35); } else this.tone(t,.35,'square',170,120,.12); },
  pop(){ if (!this.ok()) return; const t = this.ctx.currentTime; this.noise(t,.35,'lowpass',2600,0,.6); this.noise(t+.05,.5,'highpass',4000,0,.15,.01,.1); },
  ump(){ if (!this.ok()) return; const t = this.ctx.currentTime; this.tone(t,.3,'sawtooth',210,150,.08); this.noise(t,.25,'bandpass',800,4,.15,.02,.05); }
};
