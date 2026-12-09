/* Koros Studio 3D — 音效：全部用 Web Audio 即時合成，不載入音檔 */
const AU = (() => {
  let ctx = null, master, sfxBus, musicBus, ambBus, nbuf, radioOut, radioPan, birdsGain, birdsLP, crickGain;
  const vol = { master: .8, music: .7, sfx: .9 };
  const S = { windowOpen: false, night: false, radio: -1, rain: false, windy: false };
  let rainG = null, rainLP = null;
  const r = (a, b) => a + Math.random() * (b - a);

  function init() {
    if (ctx) { ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = vol.master; master.connect(ctx.destination);
    sfxBus = ctx.createGain(); sfxBus.gain.value = vol.sfx; sfxBus.connect(master);
    musicBus = ctx.createGain(); musicBus.gain.value = vol.music; musicBus.connect(master);
    ambBus = ctx.createGain(); ambBus.gain.value = 1; ambBus.connect(master);
    const len = ctx.sampleRate * 2; nbuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = nbuf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    roomTone(); birds(); crickets(); rain(); clockTick(); setInterval(scheduleRadio, 60);
  }
  const now = () => ctx.currentTime;
  function noise(dest, t, dur, f, q, type = 'bandpass', g0 = .5, a = .003, rel) {
    const s = ctx.createBufferSource(); s.buffer = nbuf; s.loop = true;
    const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(g0, t + a);
    g.gain.exponentialRampToValueAtTime(.0001, t + (rel || dur));
    s.connect(fl); fl.connect(g); g.connect(dest); s.start(t, Math.random()); s.stop(t + (rel || dur) + .05);
    return { s, fl, g };
  }
  function tone(dest, t, f, dur, type = 'sine', g0 = .3, a = .005, f2) {
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(g0, t + a);
    g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + .05); return o;
  }
  function panner(p, ref = .7) {
    const pn = ctx.createPanner(); pn.panningModel = 'HRTF'; pn.distanceModel = 'inverse'; pn.refDistance = ref; pn.rolloffFactor = 1.2;
    setPos(pn, p); pn.connect(sfxBus); return pn;
  }
  function setPos(pn, p) { if (pn.positionX) { pn.positionX.value = p[0]; pn.positionY.value = p[1]; pn.positionZ.value = p[2]; } else pn.setPosition(p[0], p[1], p[2]); }
  function at(p) { return p ? panner(p) : sfxBus; }

  /* ---------- 環境 ---------- */
  function roomTone() {
    const s = ctx.createBufferSource(); s.buffer = nbuf; s.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 220;
    const g = ctx.createGain(); g.gain.value = .035; s.connect(f); f.connect(g); g.connect(ambBus); s.start();
  }
  function birds() {
    birdsLP = ctx.createBiquadFilter(); birdsLP.type = 'lowpass'; birdsLP.frequency.value = 1400;
    birdsGain = ctx.createGain(); birdsGain.gain.value = .06;
    const pn = ctx.createPanner(); pn.panningModel = 'HRTF'; pn.refDistance = 1.5; setPos(pn, [0, 1.6, -2.6]);
    birdsLP.connect(birdsGain); birdsGain.connect(pn); pn.connect(ambBus);
    const chirp = () => {
      if (!S.night) {
        const t = now() + .02, n = 2 + (Math.random() * 4 | 0), base = r(2600, 4200);
        for (let i = 0; i < n; i++) {
          const tt = t + i * r(.07, .13);
          tone(birdsLP, tt, base * r(.9, 1.1), r(.05, .1), 'sine', .25, .004, base * r(1.25, 1.6));
        }
        // 低一點的斑鳩
        if (Math.random() < .2) { tone(birdsLP, t + .6, 520, .28, 'sine', .12, .03, 470); tone(birdsLP, t + 1, 560, .35, 'sine', .12, .03, 480); }
      }
      setTimeout(chirp, r(900, 3800));
    };
    chirp();
    // 風
    const s = ctx.createBufferSource(); s.buffer = nbuf; s.loop = true;
    const wf = ctx.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = 500; wf.Q.value = .6;
    const wg = ctx.createGain(); wg.gain.value = 0; s.connect(wf); wf.connect(wg); wg.connect(birdsLP); s.start();
    birds.wind = wg;
  }
  function crickets() {
    crickGain = ctx.createGain(); crickGain.gain.value = 0; crickGain.connect(ambBus);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 6000; lp.connect(crickGain);
    const pulse = () => {
      if (S.night) { const t = now() + .02; for (let i = 0; i < 3; i++) tone(lp, t + i * .045, r(4300, 4700), .03, 'sine', .08, .002); }
      setTimeout(pulse, r(380, 900));
    };
    pulse();
  }
  function rain() {
    const s = ctx.createBufferSource(); s.buffer = nbuf; s.loop = true;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 500;
    rainLP = ctx.createBiquadFilter(); rainLP.type = 'lowpass'; rainLP.frequency.value = 2500;
    rainG = ctx.createGain(); rainG.gain.value = 0;
    const pn = ctx.createPanner(); pn.panningModel = 'HRTF'; pn.refDistance = 1.6; setPos(pn, [0, 1.6, -2.4]);
    s.connect(hp); hp.connect(rainLP); rainLP.connect(rainG); rainG.connect(pn); pn.connect(ambBus); s.start();
    // 打在窗台上的水滴
    const drip = () => { if (S.rain) { const t = now() + .01; tone(rainG, t, r(1800, 3200), .04, 'sine', S.windowOpen ? .4 : .15, .002, r(900, 1400)); } setTimeout(drip, r(120, 600)); };
    drip();
    // 遠處的雷
    const thunder = () => { if (S.rain && !S.heavy && Math.random() < .35) boom(.5); setTimeout(thunder, r(20000, 45000)); };
    setTimeout(thunder, 12000);
  }
  // 雷聲：雷雨時跟著閃電打（env.js 呼叫）；近的雷比較大聲、有一聲脆的裂響
  function boom(g = .9) { if (!ctx) return; const t = now() + .05; if (g > .7) noise(ambBus, t, .5, 900, .6, 'lowpass', g * .35, .005, .5); const n = noise(ambBus, t + .08, 4.5, 110, .8, 'lowpass', g, .25, 4.2); n.fl.frequency.linearRampToValueAtTime(38, t + 3.8); }
  let clockPan = null, clockPos = null;
  function clockTick() {
    const tick = () => {
      if (clockPos) { if (!clockPan) clockPan = panner(clockPos, .5); const t = now() + .01; noise(clockPan, t, .025, 3200, 4, 'bandpass', .18); }
      setTimeout(tick, 1000 - (Date.now() % 1000) + 5);
    };
    tick();
  }
  function setEnv(o) {
    Object.assign(S, o); if (!ctx) return; const t = now();
    birdsLP.frequency.setTargetAtTime(S.windowOpen ? 9000 : 1300, t, .3);
    birdsGain.gain.setTargetAtTime(S.night || S.rain ? 0 : (S.windowOpen ? .5 : .07), t, .4);
    birds.wind.gain.setTargetAtTime((S.windowOpen ? .05 : .004) * (S.windy ? 3.5 : 1), t, .5);
    rainG.gain.setTargetAtTime(S.rain ? (S.windowOpen ? .5 : .12) * (S.heavy ? 1.7 : 1) : 0, t, .6); rainLP.frequency.setTargetAtTime(S.windowOpen ? 7000 : 1800, t, .3);
    crickGain.gain.setTargetAtTime(S.night ? (S.windowOpen ? .5 : .08) : 0, t, .5);
  }

  /* ---------- 打呼 ---------- */
  let snore = null;
  function startSnore(p) {
    if (!ctx || snore) return;
    const pn = panner(p, .35);
    const s = ctx.createBufferSource(); s.buffer = nbuf; s.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 320; f.Q.value = 2.2;
    const g = ctx.createGain(); g.gain.value = 0;
    const lfo = ctx.createOscillator(); lfo.frequency.value = .28; const lg = ctx.createGain(); lg.gain.value = .11;
    const off = ctx.createConstantSource ? ctx.createConstantSource() : null;
    lfo.connect(lg); lg.connect(g.gain); if (off) { off.offset.value = .02; off.connect(g.gain); off.start(); }
    s.connect(f); f.connect(g); g.connect(pn); s.start(); lfo.start(); snore = { g, f };
  }
  function snoreHush(sec) { if (!snore) return; const t = now(); snore.g.gain.cancelScheduledValues(t); }

  /* ---------- 單發音效 ---------- */
  const fx = {
    step(heavy) { const t = now(); noise(sfxBus, t, .09, r(140, 210), 1.2, 'lowpass', heavy ? .5 : .32, .004); noise(sfxBus, t + .005, .04, r(1800, 2600), 2, 'bandpass', .05); if (Math.random() < .15) tone(sfxBus, t + .02, r(180, 260), .12, 'triangle', .02, .01, r(140, 170)); },
    click(p) { const d = at(p), t = now(); noise(d, t, .03, 2500, 3, 'bandpass', .5); tone(d, t, 1800, .04, 'square', .05); noise(d, t + .07, .03, 1800, 3, 'bandpass', .3); },
    key(p) { const d = at(p), t = now(); noise(d, t, .035, r(2200, 3000), 2.5, 'bandpass', .55); tone(d, t, r(170, 210), .06, 'triangle', .25, .002); noise(d, t + .012, .05, 5200, 6, 'bandpass', .12); },
    space(p) { const d = at(p), t = now(); noise(d, t, .05, 900, 1.5, 'bandpass', .5); tone(d, t, 120, .08, 'triangle', .25); },
    bell(p) { const d = at(p), t = now(); tone(d, t, 2640, 1.2, 'sine', .22); tone(d, t, 3960, .8, 'sine', .08); tone(d, t, 5280, .4, 'sine', .04); },
    carriage(p) { const d = at(p), t = now(); const n = noise(d, t, .45, 700, 2, 'bandpass', .3, .05); n.fl.frequency.linearRampToValueAtTime(1600, t + .4); noise(d, t + .42, .06, 400, 1, 'lowpass', .6); },
    paper(p) { const d = at(p), t = now(); for (let i = 0; i < 5; i++) noise(d, t + i * r(.03, .07), r(.05, .12), r(2500, 5000), 1.4, 'bandpass', r(.15, .35)); },
    page(p) { const d = at(p), t = now(); const n = noise(d, t, .32, 1800, .8, 'bandpass', .3, .06); n.fl.frequency.linearRampToValueAtTime(4800, t + .3); },
    pick(p) { const d = at(p), t = now(); noise(d, t, .12, 600, 1, 'lowpass', .25, .02); const n = noise(d, t, .25, 900, .7, 'bandpass', .08, .08); n.fl.frequency.linearRampToValueAtTime(2400, t + .25); },
    place(p) { const d = at(p), t = now(); noise(d, t, .14, 260, 1, 'lowpass', .55, .003); tone(d, t, 140, .1, 'sine', .2, .002, 90); },
    creak(p) {
      const d = at(p), t = now(); const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(95, t);
      for (let i = 1; i < 10; i++) o.frequency.linearRampToValueAtTime(r(80, 160), t + i * .07);
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 6;
      const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.12, t + .05); g.gain.linearRampToValueAtTime(.0001, t + .75);
      o.connect(f); f.connect(g); g.connect(d); o.start(t); o.stop(t + .8); noise(d, t + .7, .08, 300, 1, 'lowpass', .5);
    },
    slide(p, open) { const d = at(p), t = now(); const n = noise(d, t, .45, open ? 300 : 700, 1.2, 'bandpass', .35, .04); n.fl.frequency.linearRampToValueAtTime(open ? 800 : 280, t + .4); noise(d, t + .42, .1, 180, 1, 'lowpass', .7); },
    sip(p) { const d = at(p), t = now(); const n = noise(d, t, .55, 1300, 3, 'bandpass', .25, .05); const lfo = ctx.createOscillator(); lfo.frequency.value = 28; const lg = ctx.createGain(); lg.gain.value = .2; lfo.connect(lg); lg.connect(n.g.gain); lfo.start(t); lfo.stop(t + .6); tone(d, t + .65, 520, .12, 'sine', .05, .01, 300); },
    squeak(p) { const d = at(p), t = now(); tone(d, t, 700, .12, 'sine', .12, .01, 1300); tone(d, t + .13, 1100, .1, 'sine', .08, .01, 800); },
    huff(p) { const d = at(p), t = now(); noise(d, t, .35, 500, 1.5, 'bandpass', .3, .04); },
    stamp(p) { const d = at(p), t = now(); noise(d, t, .12, 200, 1, 'lowpass', .8, .002); tone(d, t, 90, .12, 'sine', .4, .002, 60); },
    pour(p) { const d = at(p), t = now(); const n = noise(d, t, 1.6, 900, 2, 'bandpass', .25, .2, 1.6); const lfo = ctx.createOscillator(); lfo.frequency.value = 9; const lg = ctx.createGain(); lg.gain.value = 300; lfo.connect(lg); lg.connect(n.fl.frequency); lfo.start(t); lfo.stop(t + 1.7); },
    chime(p) { const d = at(p), t = now(); [523, 659, 784, 1047].forEach((f, i) => { tone(d, t + i * .35, f, 1.6, 'sine', .14); tone(d, t + i * .35, f * 2.01, .8, 'sine', .03); }); },
    knock(p) { const d = at(p), t = now(); [0, .18, .36].forEach(o => { noise(d, t + o, .1, 240, 1, 'lowpass', .7); tone(d, t + o, 110, .09, 'sine', .3, .002, 80); }); },
    switch(p) { const d = at(p), t = now(); noise(d, t, .025, 3500, 2, 'bandpass', .45); tone(d, t, 900, .03, 'square', .04); },
    rustle(p) { const d = at(p), t = now(); for (let i = 0; i < 8; i++) noise(d, t + i * r(.04, .1), r(.08, .16), r(3000, 7000), 1, 'bandpass', r(.06, .14)); },
    ui() { if (!ctx) return; const t = now(); tone(sfxBus, t, 1250, .05, 'sine', .07); },
    zip(p) { const d = at(p), t = now(); const n = noise(d, t, .3, 1500, 3, 'bandpass', .25, .02); n.fl.frequency.linearRampToValueAtTime(4000, t + .28); },
  };
  function play(name, p, a) { if (!ctx || !fx[name]) return; try { fx[name](p, a); } catch (e) { } }

  /* ---------- 收音機：即時合成的爵士 ---------- */
  const STATIONS = [
    { name: 'FM 88.3　夜裡的搖擺', bpm: 118, swing: .64, ch: [['G', 'm7'], ['C', '7'], ['F', 'M7'], ['F', 'M7'], ['A', 'm7'], ['D', '7'], ['G', 'm7'], ['C', '7']] },
    { name: 'FM 92.1　慢藍調', bpm: 76, swing: .67, ch: [['F', '7'], ['Bb', '7'], ['F', '7'], ['F', '7'], ['Bb', '7'], ['Bb', '7'], ['F', '7'], ['D', '7'], ['G', 'm7'], ['C', '7'], ['F', '7'], ['C', '7']] },
    { name: 'FM 101.7　午後巴薩', bpm: 128, swing: .5, ch: [['D', 'm7'], ['G', '7'], ['C', 'M7'], ['A', '7'], ['D', 'm7'], ['G', '7'], ['C', 'M7'], ['C', 'M7']], bossa: 1 },
  ];
  const NOTE = { C: 0, Db: 1, D: 2, Eb: 3, E: 4, F: 5, Gb: 6, G: 7, Ab: 8, A: 9, Bb: 10, B: 11 };
  const QUAL = { m7: [0, 3, 7, 10], '7': [0, 4, 7, 10], M7: [0, 4, 7, 11] };
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
  let rNext = 0, rStep = 0, rBus = null, rStation = -1;
  function radioChain() {
    if (rBus) return;
    rBus = ctx.createGain(); rBus.gain.value = 0;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 180;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3800;
    const sh = ctx.createWaveShaper(); const c = new Float32Array(256); for (let i = 0; i < 256; i++) { const x = i / 128 - 1; c[i] = Math.tanh(x * 1.6); } sh.curve = c;
    radioPan = ctx.createPanner(); radioPan.panningModel = 'HRTF'; radioPan.refDistance = .9; setPos(radioPan, radio.pos || [0, 1.1, -1.9]);
    rBus.connect(hp); hp.connect(lp); lp.connect(sh); sh.connect(radioPan); radioPan.connect(musicBus);
  }
  function radio(i) {
    if (!ctx) return; radioChain(); const t = now();
    // 轉台雜訊
    const n = noise(radioPan, t, .5, 2000, .4, 'bandpass', .18, .01); n.fl.frequency.linearRampToValueAtTime(600, t + .45);
    rStation = i; S.radio = i;
    rBus.gain.setTargetAtTime(i < 0 ? 0 : .55, t + .25, .15);
    rNext = t + .45; rStep = 0;
  }
  radio.pos = null;
  function scheduleRadio() {
    if (!ctx || rStation < 0 || !rBus) return;
    const st = STATIONS[rStation], beat = 60 / st.bpm;
    while (rNext < now() + .25) {
      const bar = Math.floor(rStep / 8), e = rStep % 8, chord = st.ch[bar % st.ch.length];
      const root = NOTE[chord[0]], q = QUAL[chord[1]];
      const swingOff = (e % 2) ? (st.swing - .5) * beat : 0, t = rNext + swingOff;
      // 低音：每拍一顆
      if (e % 2 === 0) {
        const b = e / 2; let m = 36 + root + (b === 0 ? 0 : b === 1 ? q[1] : b === 2 ? q[2] : (st.bossa ? q[2] : q[3] - 12 + 1));
        if (st.bossa) m = 36 + root + (b % 2 ? 7 : 0);
        tone(rBus, t, mtof(m), beat * .9, 'triangle', .5, .01);
        tone(rBus, t, mtof(m + 12), beat * .5, 'sine', .08, .01);
      }
      // 鋼琴和弦
      const comp = st.bossa ? (e === 0 || e === 3 || e === 6) : ((e === 3 || e === 6) || (e === 0 && Math.random() < .3));
      if (comp) {
        q.forEach((iv, k) => { if (k === 0 && !st.bossa) return; const m = 60 + ((root + iv) % 12) - (k > 2 ? 12 : 0) + (root + iv > 15 ? -12 : 0);
          tone(rBus, t, mtof(m), beat * 1.1, 'sine', .07, .006); tone(rBus, t, mtof(m) * 2, beat * .5, 'sine', .015, .006); });
      }
      // 鼓刷 / 銅鈸
      if (!st.bossa) { if (e % 2 === 0 || e === 5 || e === 1) noise(rBus, t, e % 2 ? .06 : .14, 7000, 1, 'highpass', e % 2 ? .05 : .09, .002); if (e === 2 || e === 6) noise(rBus, t, .18, 2500, .7, 'bandpass', .08, .01); }
      else { noise(rBus, t, .05, 8000, 1, 'highpass', .05, .001); if (e === 0 || e === 3 || e === 6) tone(rBus, t, 70, .12, 'sine', .3, .003, 50); }
      // 單簧管旋律，偶爾吹一句
      if (Math.random() < (st.bossa ? .28 : .32) && (e % 2 === 0 || Math.random() < .4)) {
        const scale = [0, 2, 3, 5, 7, 9, 10].map(x => x + (chord[1] === 'm7' ? 0 : 0));
        const m = 72 + root + scale[(Math.random() * scale.length) | 0] - (Math.random() < .5 ? 12 : 0);
        const o = tone(rBus, t, mtof(m), beat * r(.5, 1.4), 'square', .035, .03);
      }
      // 黑膠雜訊
      if (Math.random() < .3) noise(rBus, t + r(0, beat), .01, 3000, 1, 'highpass', .06, .001);
      rNext += beat / 2; rStep++;
    }
  }

  function setListener(p, f, u) {
    if (!ctx) return; const L = ctx.listener;
    if (L.positionX) {
      L.positionX.value = p.x; L.positionY.value = p.y; L.positionZ.value = p.z;
      L.forwardX.value = f.x; L.forwardY.value = f.y; L.forwardZ.value = f.z; L.upX.value = u.x; L.upY.value = u.y; L.upZ.value = u.z;
    } else { L.setPosition(p.x, p.y, p.z); L.setOrientation(f.x, f.y, f.z, u.x, u.y, u.z); }
  }
  function setVol(o) { Object.assign(vol, o); if (!ctx) return; master.gain.value = vol.master; musicBus.gain.value = vol.music; sfxBus.gain.value = vol.sfx; }
  return { init, play, setEnv, thunder: () => boom(r(.7, 1)), setListener, setVol, vol, radio, STATIONS, startSnore, setClock: p => clockPos = p, get ready() { return !!ctx; } };
})();
