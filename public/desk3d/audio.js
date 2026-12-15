/* Koros Studio 3D — 音效：環境聲、音效全部用 Web Audio 即時合成；只有留聲機放真錄音（audio/，按了才載） */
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
    roomTone(); birds(); crickets(); rain(); clockTick(); setInterval(lyricTick, 120);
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
  let clockPan = null, clockPos = null; const CLOCK_G = .3;
  // 12-10 使用者：「現在有聲音嗎？」→ 量過：原本那一下（窄頻雜訊、.18、半公尺外就開始衰減）在房間裡被底噪蓋掉，等於沒有聲音。
  // 改成一聲短的「喀」（寬一點的雜訊 12 毫秒）加鐘殼的一點餘響，滴、答兩聲音高略不同；1.2 公尺內不衰減 → 坐在書桌前清楚聽得到，走到門邊還聽得見但小聲
  function clockTick() {
    let k = 0;
    const tick = () => {
      if (clockPos) { if (!clockPan) { clockPan = panner(clockPos, 1.2); clockPan.rolloffFactor = 1; } const t = now() + .01, tock = k++ & 1;
        noise(clockPan, t, .012, tock ? 2600 : 3400, 1.2, 'bandpass', CLOCK_G, .001); tone(clockPan, t, tock ? 1150 : 1450, .035, 'sine', CLOCK_G * .35, .001); }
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
    puff(p) { const d = at(p), t = now(); noise(d, t, .16, 900, .8, 'bandpass', .16, .03); },   // 吹熄蠟燭：短短一口氣
    wind(p) { const d = at(p), t = now(); for (let i = 0; i < 9; i++) { noise(d, t + i * .115, .02, r(2400, 3000), 3, 'bandpass', .3); tone(d, t + i * .115, 380, .03, 'square', .03); } },   // 留聲機上發條：棘輪喀喀喀
    // 壁爐點火（12-10 深夜改燒柴）：劃火柴＝一下短促的擦刮（高頻帶通、往上掃）→ 火柴頭燒起來的「嗤」→ 引火的低低一聲「呼」
    match(p) { const d = at(p), t = now(); const a = noise(d, t, .13, 2200, 2.5, 'bandpass', .32, .004); a.fl.frequency.linearRampToValueAtTime(4200, t + .12);
      noise(d, t + .1, .45, 5200, 1.2, 'highpass', .1, .01); const b = noise(d, t + .35, .9, 220, .8, 'lowpass', .25, .25, .9); b.fl.frequency.linearRampToValueAtTime(520, t + 1.1); },
  };
  /* ---------- 壁爐（12-10 深夜改燒柴）：低低的燃燒聲（低通噪聲、慢慢起伏）＋木柴的劈啪（隨機的短促爆裂，偶爾一顆大一點的） ---------- */
  let fireS = null;
  function fire(p, on) {
    if (!ctx) return;
    if (!fireS) {
      const pn = panner(p, .7); pn.rolloffFactor = 1.6;
      const s = ctx.createBufferSource(); s.buffer = nbuf; s.loop = true;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 170; lp.Q.value = .5;
      const m = ctx.createGain(); m.gain.value = 1;
      const lfo = ctx.createOscillator(); lfo.frequency.value = .21; const lg = ctx.createGain(); lg.gain.value = .35; lfo.connect(lg); lg.connect(m.gain);
      const lfo2 = ctx.createOscillator(); lfo2.frequency.value = .9; const lg2 = ctx.createGain(); lg2.gain.value = .15; lfo2.connect(lg2); lg2.connect(m.gain);
      const g = ctx.createGain(); g.gain.value = 0;
      s.connect(lp); lp.connect(m); m.connect(g); g.connect(pn); s.start(); lfo.start(); lfo2.start();
      const cg = ctx.createGain(); cg.gain.value = 0; cg.connect(pn);      // 劈啪聲走自己的音量（熄火時一起淡掉）
      fireS = { g, cg, on: false, timer: 0 };
      const crackle = () => {
        if (!fireS.on) { fireS.timer = 0; return; }
        const t = now() + .01, big = Math.random() < .12, n = big ? 1 : 1 + (Math.random() * 3 | 0);
        for (let i = 0; i < n; i++) {   // 一陣 1～3 顆，間隔幾十毫秒；大的那顆低一點、長一點
          const tt = t + i * r(.015, .07);
          noise(cg, tt, big ? r(.03, .06) : r(.006, .018), big ? r(700, 1400) : r(1800, 5200), big ? 1.2 : r(1.5, 4), 'bandpass', big ? r(.5, .8) : r(.15, .45), .001);
        }
        fireS.timer = setTimeout(crackle, r(60, 420) * (Math.random() < .15 ? 3 : 1));
      };
      fireS.crackle = crackle;
    }
    fireS.on = on;
    fireS.g.gain.setTargetAtTime(on ? .11 : 0, now(), on ? .8 : .4);
    fireS.cg.gain.setTargetAtTime(on ? .22 : 0, now(), on ? 1.2 : .3);
    if (on && !fireS.timer) fireS.timer = setTimeout(fireS.crackle, 600);
  }
  function play(name, p, a) { if (!ctx || !fx[name]) return; try { fx[name](p, a); } catch (e) { } }

  /* ---------- 留聲機：放老唱片（songs.js 的 SONGS，五首 1916～1925 有人聲的公有領域錄音） ----------
     12-10 使用者：「我記得不是有推一版有人聲的歌曲嗎」→ 原本即時合成的爵士換成 2D 書桌版那批真錄音＋逐句中譯歌詞字幕
     12-11 晚 使用者：「歌曲感覺應該改成唱片機」→ 從收音機搬到留聲機（動作在 world.js「留聲機」）：cue 按下去那一刻先載、drop 唱針落下才出聲、lift 提起唱針
     聲音走 <audio> → MediaElementSource → 喇叭濾波 → 3D 定位（聲音從留聲機出來）；檔案按下去才載，不拖慢進場 */
  // 12-10 晚 使用者：「第一首歌預設是斯瓦尼」→ 打開先放 Swanee，其餘照 songs.js 原本的順序接在後面（songs.js 跟 2D 版共用，不動它）
  const SL0 = typeof SONGS !== 'undefined' ? SONGS : [], SW = SL0.findIndex(s => /^Swanee$/i.test(s.t));
  const SL = SW > 0 ? [SL0[SW], ...SL0.slice(0, SW), ...SL0.slice(SW + 1)] : SL0;
  const STATIONS = SL.map(s => ({ name: `${s.zh}　${s.a}（${s.y}）`, song: s }));
  let rBus = null, rStation = -1, rEl = null, lyrEl = null, lyrK = -2, hissG = null;   // rStation：唱針在唱片上、正在放的那一首（-1＝沒在放）
  const phono = { pos: null, onEnd: null, i: -1 };
  function phonoChain() {
    if (rBus) return;
    rBus = ctx.createGain(); rBus.gain.value = 0;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 140;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5200;
    radioPan = ctx.createPanner(); radioPan.panningModel = 'HRTF'; radioPan.refDistance = 1.1; radioPan.rolloffFactor = .8; setPos(radioPan, phono.pos || [-2.6, .9, -1.6]);
    rBus.connect(hp); hp.connect(lp); lp.connect(radioPan); radioPan.connect(musicBus);
    const hs = ctx.createBufferSource(); hs.buffer = nbuf; hs.loop = true; const hf = ctx.createBiquadFilter(); hf.type = 'bandpass'; hf.frequency.value = 3600; hf.Q.value = .5;   // 唱針走在溝裡的沙沙底噪
    hissG = ctx.createGain(); hissG.gain.value = 0; hs.connect(hf); hf.connect(hissG); hissG.connect(radioPan); hs.start();
    rEl = new Audio(); rEl.preload = 'none'; rEl.crossOrigin = 'anonymous';
    ctx.createMediaElementSource(rEl).connect(rBus);
    rEl.addEventListener('ended', () => { if (rStation >= 0 && phono.onEnd) phono.onEnd(rStation); });   // 一首放完（接下一張：world.js）
  }
  // 按下去那一刻就載、先靜音播一下：手機瀏覽器只准「手指按下的當下」開始放聲音，等唱針落下（兩秒後）才叫它放會被擋
  phono.cue = i => { if (!ctx || !STATIONS[i]) return; phonoChain(); phono.i = i; rStation = -1; rBus.gain.cancelScheduledValues(now()); rBus.gain.setValueAtTime(0, now()); lyric(null, -1);
    rEl.src = STATIONS[i].song.src; const p = rEl.play(); if (p) p.then(() => { if (rStation < 0) rEl.pause(); }).catch(() => { }); };
  phono.drop = () => { if (!ctx || !rBus || phono.i < 0) return; const t = now(); rStation = S.radio = phono.i; lyrK = -2; lyric(null, -1);
    noise(radioPan, t, .1, 1400, .8, 'bandpass', .3, .003); tone(radioPan, t, 120, .07, 'sine', .16, .002, 70);   // 唱針落下的一聲
    hissG.gain.setTargetAtTime(.016, t, .05); rBus.gain.setTargetAtTime(.9, t + .15, .08);
    try { rEl.currentTime = 0; } catch (e) { } rEl.play().catch(() => { }); };
  phono.lift = () => { if (!ctx || !rBus) return; const t = now(); if (rStation >= 0) noise(radioPan, t, .06, 2600, 1, 'bandpass', .16, .003);
    rStation = S.radio = -1; hissG.gain.setTargetAtTime(0, t, .03); rBus.gain.setTargetAtTime(0, t, .04); setTimeout(() => { if (rStation < 0 && rBus.gain.value < .05) rEl.pause(); }, 260); lyric(null, -1); };
  phono.progress = () => rEl && rStation >= 0 && rEl.duration > 0 ? Math.min(1, rEl.currentTime / rEl.duration) : 0;
  /* ---------- 收音機：廣播（12-11 晚 使用者：「收音機可能要改成廣播」） ----------
     節目在 casts.js 的 CASTS（錄好的播報＋逐句字幕）。radio(clip)：開台放這一段；radio({})：只有沙沙聲；radio(null)：關掉。12-11 使用者：「1950」→ 五〇年代真空管收音機：溫厚、清楚，底下只有很輕的底噪（音質做在錄音檔裡） */
  let bEl = null, bBus = null, bHiss = null, bPan = null, bClip = null;
  function radio(clip) {
    if (!ctx) return; const t = now();
    if (!bBus) {
      bBus = ctx.createGain(); bBus.gain.value = 0;
      const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 110;
      const md = ctx.createBiquadFilter(); md.type = 'peaking'; md.frequency.value = 1400; md.Q.value = .6; md.gain.value = 2;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 4800;
      bPan = ctx.createPanner(); bPan.panningModel = 'HRTF'; bPan.refDistance = 1.1; bPan.rolloffFactor = .8; setPos(bPan, radio.pos || [.4, 1.1, -1.9]);
      bBus.connect(hp); hp.connect(md); md.connect(lp); lp.connect(bPan); bPan.connect(musicBus);
      const hs = ctx.createBufferSource(); hs.buffer = nbuf; hs.loop = true; const hf = ctx.createBiquadFilter(); hf.type = 'bandpass'; hf.frequency.value = 2200; hf.Q.value = .4;
      bHiss = ctx.createGain(); bHiss.gain.value = 0; hs.connect(hf); hf.connect(bHiss); bHiss.connect(bPan); hs.start();
      bEl = new Audio(); bEl.preload = 'none'; bEl.crossOrigin = 'anonymous'; ctx.createMediaElementSource(bEl).connect(bBus);
      bEl.addEventListener('ended', () => { const c = bClip; if (!c) return; const go = () => { if (bClip === c && radio.onEnd) radio.onEnd(); }; if (c.pips) pips(); setTimeout(go, c.pips ? 8500 : 2600); });
    }
    const n = noise(bPan, t, .7, 2400, .5, 'bandpass', .22, .01); n.fl.frequency.linearRampToValueAtTime(700, t + .6);   // 轉台雜訊
    tone(bPan, t, 1900, .6, 'sine', .03, .05, 420);
    if (pipG) { pipG.disconnect(); pipG = null; }
    bClip = clip; lyric(null, -1); bBus.gain.cancelScheduledValues(t); bBus.gain.setValueAtTime(0, t);
    bHiss.gain.setTargetAtTime(!clip ? 0 : clip.src ? .008 : .07, t + (clip ? .2 : 0), .1);
    if (!clip || !clip.src) { bEl.pause(); return; }
    bEl.src = clip.src; const p = bEl.play(); if (p) p.catch(() => { }); bBus.gain.setTargetAtTime(1, t + .25, .12);
  }
  radio.pos = null; radio.onEnd = null;
  let pipG = null;   // 報時響到一半關掉或轉台，嗶聲跟著停
  function pips() { pipG = ctx.createGain(); pipG.connect(bPan); const t = now() + .8; for (let i = 0; i < 6; i++) tone(pipG, t + i, 1000, i === 5 ? .55 : .12, 'sine', .1, .004); }   // 報時：五短一長

  /* 字幕（歌詞、廣播共用）：每句有開始／結束秒數，播到哪句淡入哪句；間奏時收起來（同 2D 書桌版） */
  function lyric(L, k) {
    if (!lyrEl) lyrEl = document.getElementById('lyr'); if (!lyrEl || k === lyrK) return; lyrK = k;
    lyrEl.classList.remove('on'); clearTimeout(lyrEl._t); if (k < 0) return;
    lyrEl._t = setTimeout(() => { lyrEl.firstChild.textContent = L[k][0]; lyrEl.lastChild.textContent = L[k][1]; lyrEl.classList.add('on'); }, 180);
  }
  function lyricTick() {
    const rb = bClip && bClip.l && bEl && !bEl.paused, el = rb ? bEl : rStation >= 0 ? rEl : null; if (!el || el.paused || !el.duration) return;
    const L = rb ? bClip.l : STATIONS[rStation].song.l, t = el.currentTime; let k = -1;
    for (let i = 0; i < L.length; i++) if (L[i][2] != null && L[i][2] <= t) k = i;
    if (k >= 0) { const nx = L[k + 1], end = L[k][3] != null ? L[k][3] : (nx && nx[2] != null ? nx[2] : L[k][2] + 6); if (t > end + .6) k = -1; }
    lyric(L, k);
  }
  /* 12-10 使用者：「手機版不該不在前台背景還有聲音」→ 切到別的 App／分頁／鎖螢幕：整個音訊停住，回來再接著放 */
  // 12-10 晚 使用者：「非移動裝置版應該要可以背景有聲音」→ 只有觸控手機／平板切到背景才停；電腦切分頁、縮小視窗照樣播
  const BG_MUTE = matchMedia('(pointer:coarse)').matches && !matchMedia('(pointer:fine)').matches;
  function onVis() {
    if (!ctx || !BG_MUTE) return;
    if (document.hidden) { ctx.suspend(); hush(); }
    else { ctx.resume(); if (rEl && rEl._bg) { rEl._bg = 0; if (rStation >= 0) rEl.play().catch(() => { }); } if (bEl && bEl._bg) { bEl._bg = 0; if (bClip) bEl.play().catch(() => { }); } }
  }
  document.addEventListener('visibilitychange', onVis); addEventListener('pagehide', () => { if (ctx) ctx.suspend(); hush(); });
  function hush() { [rEl, bEl].forEach(e => { if (e && !e.paused) { e.pause(); e._bg = 1; } }); }

  function setListener(p, f, u) {
    if (!ctx) return; const L = ctx.listener;
    if (L.positionX) {
      L.positionX.value = p.x; L.positionY.value = p.y; L.positionZ.value = p.z;
      L.forwardX.value = f.x; L.forwardY.value = f.y; L.forwardZ.value = f.z; L.upX.value = u.x; L.upY.value = u.y; L.upZ.value = u.z;
    } else { L.setPosition(p.x, p.y, p.z); L.setOrientation(f.x, f.y, f.z, u.x, u.y, u.z); }
  }
  function setVol(o) { Object.assign(vol, o); if (!ctx) return; master.gain.value = vol.master; musicBus.gain.value = vol.music; sfxBus.gain.value = vol.sfx; }
  return { init, play, setEnv, thunder: () => boom(r(.7, 1)), setListener, setVol, vol, phono, radio, STATIONS, startSnore, fire, setClock: p => clockPos = p, get ready() { return !!ctx; } };
})();
