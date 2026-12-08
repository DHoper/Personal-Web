/* Koros Studio 3D — 房間與所有物件 */
G.buildWorld = () => {
  const T = G.T, S = G.S, { M, rbox, box, cyl, ball, plane, group, reg, canvas, text, FONT, rnd } = G;
  const W = G.W = { anim: [], night: false };
  const TOPY = .76; W.TOPY = TOPY;

  /* ================= 材質 ================= */
  const wallTex = G.paperTex('#e7dcc8', 512, 512, [3, 2], 26);
  const wallM = M(0xffffff, { map: wallTex, roughness: .95 });
  const woodTex = G.texFrom(canvas(1024, 512, (g, w, h) => {
    g.fillStyle = '#7a5134'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) { g.strokeStyle = `rgba(${rnd(40, 90) | 0},${rnd(20, 45) | 0},12,${rnd(.06, .22)})`; g.lineWidth = rnd(1, 5); g.beginPath(); let y = rnd(0, h); g.moveTo(0, y); for (let x = 0; x <= w; x += 32) { y += rnd(-2.5, 2.5); g.lineTo(x, y); } g.stroke(); }
  }));
  const woodM = M(0xffffff, { map: woodTex, roughness: .62 });
  const darkWoodM = M(0x8a6a50, { map: woodTex, roughness: .6 });
  const floorTex = G.texFrom(canvas(1024, 1024, (g, w, h) => {
    for (let y = 0; y < h; y += 128) for (let x = -(y / 128 % 2) * 256; x < w; x += 512) {
      const c = 90 + rnd(-14, 14); g.fillStyle = `rgb(${c + 40},${c + 6},${c - 28})`; g.fillRect(x, y, 512, 128);
      for (let i = 0; i < 14; i++) { g.strokeStyle = `rgba(50,28,10,${rnd(.05, .18)})`; g.lineWidth = rnd(1, 3); g.beginPath(); const yy = y + rnd(4, 124); g.moveTo(x, yy); g.bezierCurveTo(x + 170, yy + rnd(-6, 6), x + 340, yy + rnd(-6, 6), x + 512, yy); g.stroke(); }
      g.fillStyle = 'rgba(30,15,5,.55)'; g.fillRect(x, y, 512, 3); g.fillRect(x, y, 3, 128);
    }
  }), { rep: [2.2, 2.2] });
  const floorM = M(0xffffff, { map: floorTex, roughness: .7 });
  const brass = M(0xc29a55, { metalness: .65, roughness: .35 });
  const cream = M(0xf3ead8, { roughness: .85 });
  const frameM = M(0xf1e8d8, { roughness: .6 });
  W.mats = { woodM, brass, cream };

  /* ================= 房間 ================= */
  const room = G.node(group(), 'room');
  const RX = 2.1, RZ = 2.0, RH = 2.7; W.RX = RX; W.RZ = RZ;
  box(4.4, .1, 4.2, floorM, room, 0, -.05, 0);
  const ceil = box(4.4, .1, 4.2, M(0xf2ebde, { roughness: 1, emissive: 0x3a3226 }), room, 0, RH + .05, 0); ceil.castShadow = false;
  // 後牆（窗洞）
  const WX = .66, WY1 = 1.02, WY2 = 2.12;
  box(RX - WX + .1, RH, .1, wallM, room, -(WX + (RX - WX) / 2 + .05), RH / 2, -RZ - .05);
  box(RX - WX + .1, RH, .1, wallM, room, (WX + (RX - WX) / 2 + .05), RH / 2, -RZ - .05);
  box(WX * 2, WY1, .1, wallM, room, 0, WY1 / 2, -RZ - .05);
  box(WX * 2, RH - WY2, .1, wallM, room, 0, (RH + WY2) / 2, -RZ - .05);
  box(.1, RH, RZ * 2, wallM, room, -RX - .05, RH / 2, 0);
  box(.1, RH, RZ * 2, wallM, room, RX + .05, RH / 2, 0);
  box(RX * 2, RH, .1, wallM, room, 0, RH / 2, RZ + .05);
  // 踢腳板與腰線
  const baseM = M(0x6b4a33, { roughness: .6 });
  [[0, -RZ + .01, RX * 2, .02, 0], [0, RZ - .01, RX * 2, .02, 0], [-RX + .01, 0, .02, RZ * 2, 1], [RX - .01, 0, .02, RZ * 2, 1]].forEach(([x, z, w, d]) => box(w, .1, d, baseM, room, x, .05, z));
  G.col(-9, -9, 9, -RZ); G.col(-9, RZ, 9, 9); G.col(-9, -9, -RX, 9); G.col(RX, -9, 9, 9);

  /* ================= 窗外 ================= */
  const skyDay = G.texFrom(canvas(16, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#9fc6dc'); gr.addColorStop(1, '#eef3ea'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }));
  const skyNight = G.texFrom(canvas(256, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0e1838'); gr.addColorStop(1, '#253a66'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; for (let i = 0; i < 90; i++) { g.globalAlpha = rnd(.3, 1); g.fillRect(rnd(0, w), rnd(0, h * .7), 1.4, 1.4); } g.globalAlpha = 1; g.fillStyle = '#f6efd6'; g.beginPath(); g.arc(190, 60, 14, 0, 7); g.fill(); }));
  const skyM = new T.MeshBasicMaterial({ map: skyDay, fog: false });
  plane(4.5, 2.6, skyM, S, 0, 1.6, -3.6);
  const outDay = G.tex('out-day.webp'), outNight = G.tex('out-night.webp');
  const outM = new T.MeshBasicMaterial({ map: outDay, fog: false });
  plane(3.6, .8, outM, S, 0, 1.18, -3.0);
  W.outside = { skyM, outM, skyDay, skyNight, outDay, outNight };

  /* ================= 窗戶 ================= */
  const win = group(S, 0, 0, -RZ);
  const sill = box(WX * 2 + .16, .04, .2, frameM, win, 0, WY1 - .02, .06);
  box(WX * 2 + .1, .05, .1, frameM, win, 0, WY2 + .025, -.02);
  box(.05, WY2 - WY1, .1, frameM, win, -WX - .025, (WY1 + WY2) / 2, -.02);
  box(.05, WY2 - WY1, .1, frameM, win, WX + .025, (WY1 + WY2) / 2, -.02);
  const glassM = new T.MeshStandardMaterial({ color: 0xdfeef5, transparent: true, opacity: .12, roughness: .05, metalness: .1 });
  const mkSash = (y, z) => {
    const s = group(win, 0, y, z), h = (WY2 - WY1) / 2 + .02;
    [[0, h / 2 - .02, WX * 2, .04], [0, -h / 2 + .02, WX * 2, .05]].forEach(([x, yy, w, hh]) => box(w, hh, .04, frameM, s, x, yy, 0));
    box(.04, h, .04, frameM, s, -WX + .02, 0, 0); box(.04, h, .04, frameM, s, WX - .02, 0, 0); box(.03, h, .035, frameM, s, 0, 0, 0);
    const gl = plane(WX * 2 - .06, h - .06, glassM, s); gl.castShadow = false; gl.receiveShadow = false;
    return s;
  };
  mkSash(WY2 - (WY2 - WY1) / 4 - .01, -.045);
  const lowSash = mkSash(WY1 + (WY2 - WY1) / 4 + .01, .0);
  const latch = box(.05, .015, .025, brass, lowSash, 0, (WY2 - WY1) / 4 - .01, .025);
  W.window = { open: 0, target: 0, y0: lowSash.position.y, sash: lowSash };
  G.node(win, 'window', n => { if (n.Sash) { W.window.sash = n.Sash; W.window.y0 = n.Sash.position.y; } });
  reg(win, { name: '窗戶', verb: () => W.window.target ? '關窗' : '開窗', kind: 'use', use() { W.window.target = W.window.target ? 0 : 1; AU.play('creak', [0, 1.4, -1.95]); AU.setEnv({ windowOpen: !!W.window.target }); G.say(W.window.target ? 'windowOpen' : 'windowClose'); } });
  W.anim.push(dt => { const w = W.window; w.open += (w.target - w.open) * Math.min(1, dt * 2.2); w.sash.position.y = w.y0 + w.open * .48; });

  // 窗簾
  const curtainTex = G.texFrom(canvas(256, 512, (g, w, h) => { g.fillStyle = '#e9dcc0'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 8) { g.fillStyle = `rgba(150,120,80,${.03 + .03 * Math.sin(x / 9)})`; g.fillRect(x, 0, 4, h); } g.fillStyle = '#b5653e'; g.fillRect(0, h - 26, w, 6); g.fillRect(0, h - 14, w, 3); }));
  const curtainM = M(0xffffff, { map: curtainTex, side: T.DoubleSide, roughness: .95 });
  W.curtains = [];
  [-1, 1].forEach(side => {
    const geo = new T.PlaneGeometry(.42, 1.55, 12, 16);
    const m = new T.Mesh(geo, curtainM); m.castShadow = true; m.receiveShadow = true;
    const g = group(S, side * (WX + .18), 1.42, -RZ + .09); g.add(m);
    const base = geo.attributes.position.array.slice();
    const c = { g, m, side, base, open: 1, target: 1 };
    W.curtains.push(c);
    reg(g, { name: '窗簾', verb: () => c.target ? '拉上窗簾' : '拉開窗簾', kind: 'use', use() { const t = W.curtains[0].target ? 0 : 1; W.curtains.forEach(k => k.target = t); AU.play('rustle', [0, 1.6, -1.9]); G.say(t ? 'curtainOpen' : 'curtainClose'); } });
  });
  cyl(.012, .012, WX * 2 + 1.1, brass, S, 0, 2.22, -RZ + .09).rotation.z = Math.PI / 2;
  W.anim.push((dt, t) => {
    W.curtains.forEach(c => {
      c.open += (c.target - c.open) * Math.min(1, dt * 2.5);
      const pos = c.m.geometry.attributes.position, a = pos.array, wind = .012 + W.window.open * .045 * (W.wind || .5) * 2;
      const sx = .45 + .55 * c.open, cx = c.side * (-.21 + .21 * 1) ;
      for (let i = 0; i < a.length; i += 3) {
        const bx = c.base[i], by = c.base[i + 1], k = (.775 - by) / 1.55; // 0 上 1 下
        const fold = Math.sin((bx + .21) * 38) * .035 * (1.3 - c.open * .4);
        a[i] = bx * sx + (1 - c.open) * -c.side * .27 + Math.sin(t * 1.3 + by * 3 + c.side) * wind * k;
        a[i + 1] = by; a[i + 2] = fold + Math.sin(t * 1.7 + by * 4 + bx * 6) * wind * k * 1.4;
      }
      pos.needsUpdate = true; c.m.geometry.computeVertexNormals();
    });
  });

  /* ================= 燈光 ================= */
  const hemi = new T.HemisphereLight(0xfff3df, 0x8a7662, .62); S.add(hemi);
  const sun = new T.DirectionalLight(0xffefd2, 2.1); sun.position.set(-1.4, 4.6, -6.5); sun.target.position.set(.15, .7, -1.2); S.add(sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -3.2, right: 3.2, top: 3.2, bottom: -3.2, near: 2, far: 14 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .02; S.add(sun);
  const fill = new T.PointLight(0xffe4c0, .32, 7); fill.position.set(0, 2.2, 1.2); S.add(fill);
  W.lights = { hemi, sun, fill };
  /* 環境反射：用一個簡化的房間（亮窗、暖牆、暗地板）算出反射與環境光 */
  { const envS = new T.Scene(), eb = (w, h, c, k, x, y, z, rx, ry) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); m.rotation.set(rx || 0, ry || 0, 0); envS.add(m); };
    eb(4.2, 2.7, 0xd8cfbf, .55, 0, 0, -2, 0, 0); eb(4.2, 2.7, 0xd8cfbf, .45, 0, 0, 2, 0, 0); eb(4, 2.7, 0xd8cfbf, .5, -2.1, 0, 0, 0, Math.PI / 2); eb(4, 2.7, 0xd8cfbf, .5, 2.1, 0, 0, 0, Math.PI / 2);
    eb(4.2, 4, 0xeee8dc, .6, 0, 1.35, 0, Math.PI / 2, 0); eb(4.2, 4, 0x6a4a34, .35, 0, -1.35, 0, Math.PI / 2, 0);
    eb(1.3, 1.1, 0xeaf2ff, 9, 0, .22, -1.98, 0, 0);
    const pm = new T.PMREMGenerator(G.R); S.environment = pm.fromScene(envS, .03).texture; pm.dispose(); }

  /* ================= 吊燈與開關 ================= */
  const pend = group(S, 0, RH, .2);
  cyl(.004, .004, .45, M(0x333333), pend, 0, -.225, 0);
  const shadeM = M(0xe9dcc0, { side: T.DoubleSide, roughness: .7 });
  const pShade = cyl(.06, .2, .16, shadeM, pend, 0, -.5, 0, 32); pShade.castShadow = false;
  const pBulbM = new T.MeshBasicMaterial({ color: 0x8a7f6a });
  ball(.035, pBulbM, pend, 0, -.55, 0);
  const pLight = new T.PointLight(0xffd9a0, 0, 7, 1.6); pLight.position.set(0, -.58, 0); pLight.castShadow = true; pLight.shadow.mapSize.set(512, 512); pLight.shadow.bias = -.002; pend.add(pLight);
  W.pendant = { on: false, k: 0, light: pLight, bulb: pBulbM };
  G.node(pend, 'pendant_lamp', n => { const b = n.Bulb || n.Shade; if (b) { b.add(pLight); pLight.position.set(0, -.03, 0); } if (n.Bulb && n.Bulb.isMesh) n.Bulb.material = pBulbM; });
  const sw = G.node(group(S, .55, 1.25, RZ - .01, Math.PI), 'light_switch');
  rbox(.08, .12, .015, .006, cream, sw);
  const tog = rbox(.018, .035, .02, .004, M(0xfaf6ee), sw, 0, 0, .012);
  reg(sw, { name: '電燈開關', verb: () => W.pendant.on ? '關掉吊燈' : '打開吊燈', kind: 'use', use() { W.pendant.on = !W.pendant.on; tog.rotation.x = W.pendant.on ? -.35 : .35; AU.play('switch', [.55, 1.15, 1.95]); if (W.pendant.on) G.say('pendantOn'); } });
  tog.rotation.x = .35;

  /* ================= 門 ================= */
  const door = G.node(group(S, 1.3, 0, RZ - .02, Math.PI), 'door');
  const doorM = M(0xffffff, { map: woodTex, roughness: .55, color: 0xb59a80 });
  box(.98, 2.12, .05, frameM, door, 0, 1.06, .01);
  rbox(.86, 2.04, .045, .01, doorM, door, 0, 1.02, .025);
  [[.55, 1.35], [.55, .55]].forEach(([h, y]) => rbox(.66, h * .9, .012, .006, doorM, door, 0, y, .052));
  const knob = ball(.03, brass, door, -.33, 1.0, .07);
  reg(door, { name: '門', verb: '看看門外', kind: 'card', card: () => ({ t: '門外', sub: '這間工作室的其他入口', body: `<p><a href="https://dhoper.github.io/Personal-Web/" target="_blank" rel="noopener">像素版網站 ↗</a></p><p><a href="https://dhoper.github.io/Personal-Web/desk/" target="_blank" rel="noopener">手繪 2D 工作桌 ↗</a></p><p><a href="https://github.com/DHoper" target="_blank" rel="noopener">GitHub ↗</a></p>` }), use() { AU.play('knock', [1.3, 1.1, 1.95]); G.say('door', { once: 1 }); } });

  /* ================= 地毯 ================= */
  const rugTex = G.texFrom(canvas(512, 340, (g, w, h) => { g.fillStyle = '#a3523c'; g.fillRect(0, 0, w, h); g.strokeStyle = '#e8d3a8'; g.lineWidth = 10; g.strokeRect(24, 24, w - 48, h - 48); g.lineWidth = 3; g.strokeRect(44, 44, w - 88, h - 88); g.fillStyle = '#2f4a3a'; for (let i = 0; i < 5; i++) { g.save(); g.translate(w / 2, h / 2); g.rotate(i * Math.PI / 2.5); g.fillRect(-8, -90, 16, 90); g.restore(); } const id = g.getImageData(0, 0, w, h); for (let i = 0; i < id.data.length; i += 4) { const n = rnd(-16, 16); id.data[i] += n; id.data[i + 1] += n; id.data[i + 2] += n; } g.putImageData(id, 0, 0); }));
  const rugG = G.node(group(S, 0, 0, -.55), 'rug'); const rug = rbox(1.9, .012, 1.3, .006, M(0xffffff, { map: rugTex, roughness: 1 }), rugG, 0, .006, 0); rug.castShadow = false;
  reg(rugG, { name: '地毯', verb: '掀起來看看', kind: 'use', use() { AU.play('rustle', [0, .2, -.5]); G.toast('地毯底下沒有藏東西，只有一點灰塵。'); } });

  /* ================= 書桌 ================= */
  const desk = G.node(group(S, 0, 0, -1.565), 'desk');
  rbox(1.62, .05, .84, .012, woodM, desk, 0, TOPY - .025, 0);
  [[-.76, -.37], [.76, -.37], [-.76, .37], [.76, .37]].forEach(([x, z]) => rbox(.055, TOPY - .05, .055, .01, woodM, desk, x, (TOPY - .05) / 2, z));
  box(1.5, .11, .02, woodM, desk, 0, TOPY - .11, .395);
  box(1.5, .11, .02, woodM, desk, 0, TOPY - .11, -.395);
  box(.02, .11, .76, woodM, desk, -.75, TOPY - .11, 0); box(.02, .11, .76, woodM, desk, .75, TOPY - .11, 0);
  G.col(-.82, -2, .82, -1.13);
  // 抽屜
  const drawer = group(desk, 0, TOPY - .11, .33);
  rbox(.6, .095, .025, .006, darkWoodM, drawer, 0, 0, .08);
  ball(.016, brass, drawer, 0, 0, .1);
  box(.56, .07, .015, woodM, drawer, 0, -.005, -.32); box(.015, .07, .4, woodM, drawer, -.28, -.005, -.12); box(.015, .07, .4, woodM, drawer, .28, -.005, -.12);
  box(.56, .01, .4, woodM, drawer, 0, -.04, -.12);
  W.drawer = { open: 0, target: 0 };
  G.node(drawer, 'drawer');
  reg(drawer, { name: '抽屜', verb: () => W.drawer.target ? '關上抽屜' : '打開抽屜', kind: 'use', use() { W.drawer.target = W.drawer.target ? 0 : 1; AU.play('slide', [0, .6, -1.2], !!W.drawer.target); if (W.drawer.target) G.say('drawer', { once: 1 }); } });
  W.anim.push(dt => { const d = W.drawer; d.open += (d.target - d.open) * Math.min(1, dt * 4); drawer.position.z = .33 + d.open * .3; });
  // 抽屜裡：TOEIC 成績單、名片、備用鑰匙
  const toeic = group(drawer, -.12, -.032, -.12, .2);
  box(.15, .002, .2, M(0xffffff, { map: G.texFrom(canvas(300, 400, (g, w, h) => { g.fillStyle = '#fbf7ee'; g.fillRect(0, 0, w, h); g.strokeStyle = '#7a8fb0'; g.lineWidth = 8; g.strokeRect(10, 10, w - 20, h - 20); g.fillStyle = '#2a3550'; g.font = `700 34px ${FONT.serif}`; g.textAlign = 'center'; g.fillText('TOEIC', w / 2, 90); g.font = `24px ${FONT.serif}`; g.fillText('Listening & Reading', w / 2, 130); g.font = `900 92px ${FONT.serif}`; g.fillStyle = '#a3362c'; g.fillText('780', w / 2, 260); g.font = `22px ${FONT.serif}`; g.fillStyle = '#2a3550'; g.fillText('TOTAL SCORE', w / 2, 300); })) }), toeic);
  reg(toeic, { name: 'TOEIC 成績單', verb: '拿起', kind: 'inspect', inspect: { d: .36, s: 1.4, face: 1 }, card: () => ({ t: 'TOEIC 780', sub: '抽屜裡的成績單', body: '<p>語言：中文、英文。</p>' }) });
  const bcard = group(drawer, .1, -.033, -.05, -.25);
  box(.09, .002, .055, M(0xffffff, { map: G.texFrom(canvas(360, 220, (g, w, h) => { g.fillStyle = '#f6efe2'; g.fillRect(0, 0, w, h); g.fillStyle = '#2a2622'; g.font = `900 40px ${FONT.serif}`; g.fillText('林廷一 Koros', 24, 70); g.font = `22px ${FONT.serif}`; g.fillStyle = '#6b6257'; g.fillText('資深系統開發工程師', 24, 108); g.fillStyle = '#a3362c'; g.font = `20px ${FONT.mono}`; g.fillText('gxgemini777@gmail.com', 24, 170); g.fillText('github.com/DHoper', 24, 198); })) }), bcard);
  reg(bcard, { name: '名片', verb: '拿起', kind: 'inspect', inspect: { d: .3, s: 1.6, face: 1 }, card: () => ({ t: '名片', sub: '林廷一 Koros', body: '<p>資深系統開發工程師・台中</p><p>gxgemini777@gmail.com</p><p><a href="https://github.com/DHoper" target="_blank" rel="noopener">github.com/DHoper ↗</a></p>' }) });
  const key = group(drawer, .18, -.03, -.22, .9);
  cyl(.014, .014, .004, brass, key, 0, 0, 0); box(.05, .004, .008, brass, key, .03, 0, 0); box(.006, .004, .012, brass, key, .052, 0, .006);
  reg(key, { name: '備用鑰匙', verb: '拿起', kind: 'inspect', inspect: { d: .25, s: 2.2, face: 1 }, card: () => ({ t: '備用鑰匙', sub: '不知道是哪個鎖的', body: '<p>大概是以前公司置物櫃的。MonoLock 智慧置物櫃那個專案之後，就留著當紀念。</p>' }) });

  /* ================= 椅子 ================= */
  const chair = G.node(group(S, 0, 0, -.82), 'chair');
  const chairM = M(0xffffff, { map: woodTex, color: 0xc9a07a, roughness: .6 });
  rbox(.44, .04, .42, .015, chairM, chair, 0, .45, 0);
  rbox(.4, .03, .38, .015, M(0x9c5b45, { roughness: .95 }), chair, 0, .485, 0);
  [[-.19, -.18], [.19, -.18], [-.19, .18], [.19, .18]].forEach(([x, z]) => rbox(.035, .45, .035, .008, chairM, chair, x, .225, z));
  [[-.19], [.19]].forEach(([x]) => rbox(.035, .5, .035, .008, chairM, chair, x, .72, .18));
  rbox(.42, .12, .025, .01, chairM, chair, 0, .86, .18); rbox(.42, .05, .02, .008, chairM, chair, 0, .66, .18);
  W.chair = chair;
  reg(chair, { name: '椅子', verb: () => G.P && G.P.sit ? '起身' : '坐下', kind: 'use', use() { G.toggleSit(); } });
  G.chairCol = [-.24, -1.07, .24, -.6]; G.cols.push(G.chairCol);

  /* ================= 書桌上的東西 ================= */
  const onDesk = (x, z, ry = 0) => group(S, x, TOPY, z, ry);
  const P = (o) => G.wp(o);

  // ---- 檯燈 ----
  const lamp = onDesk(.31, -1.78, -.4);
  cyl(.085, .095, .025, brass, lamp, 0, .0125, 0); cyl(.03, .04, .03, brass, lamp, 0, .04, 0);
  const a1 = cyl(.009, .009, .34, brass, lamp, 0, .2, 0); a1.rotation.z = .35; a1.position.x = -.06;
  const j1 = ball(.016, brass, lamp, -.12, .36, 0);
  const a2 = cyl(.009, .009, .3, brass, lamp, -.24, .4, 0); a2.rotation.z = -1.3;
  const head = group(lamp, -.38, .43, 0); head.rotation.z = .9;
  const shadeL = cyl(.03, .085, .12, M(0xc29a55, { metalness: .55, roughness: .35, side: T.DoubleSide }), head, 0, -.04, 0, 32);
  const bulbM = new T.MeshBasicMaterial({ color: 0x8a7f6a });
  ball(.026, bulbM, head, 0, -.08, 0);
  const lampLight = new T.SpotLight(0xffc98a, 0, 3.4, 1.05, .55, 1.3);
  lampLight.position.set(0, -.08, 0); lampLight.castShadow = true; lampLight.shadow.mapSize.set(1024, 1024); lampLight.shadow.bias = -.0006; head.add(lampLight);
  const lt = new T.Object3D(); S.add(lt); lt.position.set(-.15, TOPY, -1.45); lampLight.target = lt;
  W.lamp = { light: lampLight, bulb: bulbM };
  G.node(lamp, 'lamp', n => { const b = n.Bulb || n.Head; if (b) { b.add(lampLight); lampLight.position.set(0, 0, 0); } if (n.Bulb && n.Bulb.isMesh) n.Bulb.material = bulbM; });
  reg(lamp, { name: '檯燈', verb: () => W.night ? '關燈・換成白天' : '開燈・換成晚上', kind: 'use', use() { G.setNight(!W.night); AU.play('click', P(lamp)); G.say(W.night ? 'nightOn' : 'nightOff'); } });

  // ---- 打字機（問答） ----
  const tw = onDesk(-.56, -1.47, .16);
  const twM = M(0x5d6670, { roughness: .4, metalness: .25 }), twDark = M(0x24262a, { roughness: .45, metalness: .3 });
  rbox(.34, .09, .27, .03, twM, tw, 0, .05, 0);
  rbox(.3, .05, .1, .02, twM, tw, 0, .11, -.06);
  const keyM = M(0xf2ead8, { roughness: .4 }), keyRimM = M(0x1b1b1d, { roughness: .4 });
  W.twKeys = [];
  for (let r = 0; r < 4; r++) for (let k = 0; k < 10 - (r === 3 ? 1 : 0); k++) {
    const kg = group(tw, -.135 + k * .03 + r * .008, .108 + r * .012 - .02 * 0, .1 - r * .028);
    cyl(.011, .011, .008, keyM, kg, 0, .004, 0, 14); cyl(.0125, .0125, .004, keyRimM, kg, 0, 0, 0, 14); cyl(.002, .002, .03, twDark, kg, 0, -.015, 0, 6);
    W.twKeys.push(kg);
  }
  const spaceBar = rbox(.18, .01, .016, .004, twDark, tw, 0, .1, .135);
  const carriage = group(tw, 0, .16, -.085);
  const roller = cyl(.022, .022, .38, twDark, carriage, 0, 0, 0); roller.rotation.z = Math.PI / 2;
  cyl(.018, .018, .02, twDark, carriage, -.2, 0, 0).rotation.z = Math.PI / 2; cyl(.018, .018, .02, twDark, carriage, .2, 0, 0).rotation.z = Math.PI / 2;
  const lever = box(.07, .006, .006, M(0xb9bcc2, { metalness: .8, roughness: .3 }), carriage, -.24, .02, .01); lever.rotation.z = .4;
  const paperC = canvas(768, 1000); W.twPaperC = paperC;
  const paperTex = G.texFrom(paperC); W.twPaperTex = paperTex;
  const paper = plane(.21, .275, M(0xffffff, { map: paperTex, side: T.DoubleSide, roughness: .9, emissive: 0xffffff, emissiveMap: paperTex, emissiveIntensity: .35 }), carriage, 0, .13, .006); paper.rotation.x = -.12; paper.castShadow = true;
  W.tw = { root: tw, carriage, paper, spaceBar, x0: 0 };
  G.node(tw, 'typewriter', n => { if (n.Carriage) { W.tw.carriage = n.Carriage; W.tw.x0 = n.Carriage.position.x; } if (n.Paper) { n.Paper.material = paper.material; W.tw.paper = n.Paper; } else { tw.attach(paper); paper.visible = true; W.tw.paper = paper; } if (n.Keys) W.twKeys = n.Keys.children.slice(); });
  const paperBase = canvas(768, 1000, (g, w, h) => {
    g.fillStyle = '#fbf7ee'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(120,90,50,.05)'; for (let i = 0; i < 60; i++) g.fillRect(rnd(0, w), rnd(0, h), rnd(2, 8), rnd(2, 8));
    g.fillStyle = '#2a2622'; g.font = `700 30px ${FONT.mono}`; g.fillText('KOROS / Q&A', 44, 64); g.fillRect(44, 80, 680, 2);
  });
  const paperQ = canvas(768, 1000); let paperQKey = null, paperQY = 150;
  G.drawPaper = (q, a, n) => {
    const g = paperC.getContext('2d');
    if (paperQKey !== (q || '')) {
      paperQKey = q || ''; const gq = paperQ.getContext('2d'); gq.clearRect(0, 0, 768, 1000); gq.drawImage(paperBase, 0, 0); paperQY = 150;
      if (q) { gq.fillStyle = '#2a2622'; gq.font = `700 46px ${FONT.serif}`; paperQY = text(gq, 'Q：' + q, 44, 150, 680, 58, { max: 2 }) + 18; }
    }
    g.drawImage(paperQ, 0, 0); const yy = paperQY;
    if (a) { g.font = `40px ${FONT.serif}`; g.fillStyle = '#34302b'; const shown = a.slice(0, n == null ? a.length : n); text(g, shown + (n != null && n < a.length ? '▍' : ''), 44, yy, 680, 56, { max: 13 }); }
    else if (!q) { g.font = `40px ${FONT.serif}`; g.fillStyle = '#6b6257'; text(g, '坐下來，問我一個問題。\n回答都是我事先寫好的。', 44, yy, 680, 58, {}); }
    paperTex.needsUpdate = true;
  };
  G.drawPaper();
  // 預設是拿起來看；另外按 F（或畫面上的按鈕）才坐下來問答
  reg(tw, { name: '打字機・問答', verb: '拿起來看', kind: 'inspect', inspect: { d: .62, s: 1 },
    second: { label: '坐下來問問題', run: () => G.focusOn('typewriter') },
    card: () => ({ t: '打字機', sub: '問答', body: '<p>坐下來就能問問題，答案都是事先寫好的。</p>' }) });
  G.recenter(tw);

  // ---- 筆電（像素版） ----
  const lp = onDesk(-.24, -1.77, .2);
  const alu = M(0xc4c7cd, { metalness: .55, roughness: .32 });
  rbox(.31, .014, .215, .008, alu, lp, 0, .007, 0);
  const kbC = canvas(512, 340, (g, w, h) => { g.fillStyle = '#b9bcc2'; g.fillRect(0, 0, w, h); g.fillStyle = '#2b2d31'; for (let r = 0; r < 5; r++) for (let k = 0; k < 13; k++) g.fillRect(28 + k * 35, 26 + r * 36, 30, 30); g.fillRect(140, 210, 230, 30); g.fillStyle = '#c9ccd1'; g.fillRect(170, 262, 172, 70); });
  plane(.28, .14, M(0xffffff, { map: G.texFrom(kbC), roughness: .5 }), lp, 0, .0145, .015).rotation.x = -Math.PI / 2;
  const lid = group(lp, 0, .014, -.105); lid.rotation.x = -.22;
  rbox(.31, .205, .01, .008, alu, lid, 0, .1025, -.005);
  const scrC = canvas(1024, 640); W.lpScreenC = scrC;
  const scrTex = G.texFrom(scrC); W.lpScreenTex = scrTex;
  const screen = new T.Mesh(new T.PlaneGeometry(.285, .178), new T.MeshBasicMaterial({ map: scrTex, toneMapped: false })); screen.position.set(0, .104, .001); lid.add(screen);
  W.lp = { root: lp, screen, lid };
  G.node(lp, 'laptop', n => { const s = n.Screen; if (s) { s.material = screen.material; W.lp.screen = s; } else { lp.attach(screen); screen.visible = true; } if (W.lpSticky) { (n.Lid || lp).attach(W.lpSticky); W.lpSticky.visible = true; } });
  reg(lp, { name: '筆電・像素版', verb: '靠近看螢幕', kind: 'focus', focus: 'laptop' });

  // ---- 作品集（一疊書，一本本拿起來翻） ----
  const bookCol = ['#3c5a7a', '#7a3b33', '#3f5e4b', '#8a6a2a', '#4b3a5a'];
  W.books = [];
  let stackY = TOPY + .0005;
  WORKS.forEach((wk, i) => {
    const th = .026 + (i % 2) * .006, wd = .18 - i * .005, dp = .25 - i * .007;
    const bk = G.makeBook({ w: wd, h: dp, th, color: bookCol[i], coverCanvas: coverCanvas(wk.t, wk.en, bookCol[i]), spineCanvas: spineFlat(wk.t, bookCol[i]), pages: workPages(wk) });
    bk.position.set(-.47 - wd / 2 + rnd(-.006, .006), stackY, -1.82 + rnd(-.005, .005)); bk.rotation.y = rnd(-.08, .08); S.add(bk); stackY += th;
    reg(bk, bookDef(bk, `作品集・${wk.t}`, '拿起來翻', wk.t, wk.tl));
  });

  // ---- 相框（關於我） ----
  const fr = onDesk(-.75, -1.93, .42);
  const frW = .12, frH = .16;
  const frIn = group(fr, 0, frH / 2 + .002, 0); frIn.rotation.x = -.18;
  rbox(frW, frH, .014, .004, M(0xb3814f, { roughness: .5 }), frIn);
  plane(frW - .022, frH - .022, M(0xffffff, { map: G.tex('avatar-real.webp'), roughness: .5 }), frIn, 0, 0, .0075);
  const frBack = G.texFrom(canvas(382, 644, (g, w, h) => { g.drawImage(G.IMG['fr-back.webp'], 0, 0, w, h); g.save(); g.fillStyle = '#3b3128'; g.font = `700 30px ${FONT.hand}`; g.fillText('基本資料', 70, 140); g.font = `22px ${FONT.hand}`; ['現職：耐特資訊', '資深系統開發工程師', '所在地：台中', '語言：中文、英文', '（TOEIC 780）', '學歷：國立台中', '空中大學 資訊學系'].forEach((l, i) => g.fillText(l, 70, 190 + i * 36)); g.restore(); }));
  const backP = plane(frW - .01, frH - .01, M(0xffffff, { map: frBack, roughness: .8 }), frIn, 0, 0, -.0075); backP.rotation.y = Math.PI;
  const strut = box(.02, .13, .006, M(0x8a6a4a), fr, 0, .065, -.03); strut.rotation.x = .35;
  W.frame = { flip: 0, target: 0, inner: frIn };
  G.node(fr, 'frame', n => { if (n.Inner) W.frame.inner = n.Inner; if (n.Photo) n.Photo.material = M(0xffffff, { map: G.tex('avatar-real.webp'), roughness: .5 }); if (n.Back) n.Back.material = backP.material; });
  reg(fr, { name: '相框・關於我', verb: '拿起', kind: 'inspect', inspect: { d: .38, s: 1.3 }, card: () => ({ t: '關於我', sub: 'Koros・林廷一', body: `<p>${G.strip(ME[0].l).split('\n').slice(1).join('</p><p>')}</p>` }), alt: { label: '翻到背面', key: 'F', run() { W.frame.target = W.frame.target ? 0 : 1; AU.play('paper', P(fr)); } }, onPut() { W.frame.target = 0; } });
  W.anim.push(dt => { const f = W.frame; f.flip += (f.target - f.flip) * Math.min(1, dt * 6); f.inner.rotation.y = f.flip * Math.PI; });

  // ---- 報紙（工作專案） ----
  const npC = canvas(1024, 1360, (g, w, h) => {
    g.drawImage(G.IMG['np-page.webp'], 0, 0, w, h);
    g.fillStyle = '#2a2622'; g.textAlign = 'center'; g.font = `900 92px ${FONT.serif}`; g.fillText('交付日報', w / 2, 150); g.textAlign = 'left';
    g.font = `22px ${FONT.serif}`; g.fillStyle = '#5a5047'; g.fillText('KOROS DAILY・工作專案特刊', 60, 200);
    PROJ.forEach((p, i) => {
      const [x1, y1, x2, y2] = p.box, bw = x2 - x1;
      const big = i === 0;
      let y = y1 + (big ? 330 : 60);
      if (i === 2) y = y1 + 250; if (i === 3) y = y1 + 330; if (i === 1) y = y1 + 70;
      g.fillStyle = '#a3362c'; g.font = `700 22px ${FONT.serif}`; g.fillText(p.k, x1 + 18, y - 40 + (i === 1 ? 0 : 0));
      g.fillStyle = '#2a2622'; g.font = `900 ${big ? 46 : 36}px ${FONT.serif}`; y = text(g, p.t, x1 + 18, y, bw - 36, big ? 54 : 44, { max: 2 });
      g.font = `600 22px ${FONT.serif}`; g.fillStyle = '#4a4038'; y = text(g, p.s, x1 + 18, y + 4, bw - 36, 30, { max: 2 });
      g.font = `21px ${FONT.serif}`; g.fillStyle = '#3a332c'; text(g, p.sum, x1 + 18, y + 14, bw - 36, 31, { max: big ? 9 : 6 });
    });
  });
  // 對折的報紙：上半張以中線為軸
  const np = onDesk(-.12, -1.45, -.22);
  const npTex = G.texFrom(npC), npW = .3, npH = .4;
  const npBackC = canvas(256, 340, (g, w, h) => { g.fillStyle = '#ece3cf'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(60,50,40,.35)'; for (let c = 0; c < 4; c++) for (let y = 24; y < h - 20; y += 9) g.fillRect(14 + c * 60, y, 50 * (Math.random() * .3 + .7), 3); });
  const npBack = G.texFrom(npBackC);
  const npBot = new T.Mesh(new T.PlaneGeometry(npW, npH / 2), M(0xffffff, { map: npTex.clone(), roughness: .95, side: T.DoubleSide }));
  npBot.material.map.repeat.set(1, .5); npBot.material.map.needsUpdate = true;
  npBot.rotation.x = -Math.PI / 2; npBot.position.set(0, .0012, npH / 4); npBot.receiveShadow = npBot.castShadow = true; np.add(npBot);
  const npHinge = group(np, 0, .0012, 0);
  const npTopF = new T.Mesh(new T.PlaneGeometry(npW, npH / 2), M(0xffffff, { map: npTex.clone(), roughness: .95 }));
  npTopF.material.map.repeat.set(1, .5); npTopF.material.map.offset.set(0, .5); npTopF.material.map.needsUpdate = true;
  npTopF.rotation.x = -Math.PI / 2; npTopF.position.set(0, 0, -npH / 4); npTopF.castShadow = true; npHinge.add(npTopF);
  const npTopB = new T.Mesh(new T.PlaneGeometry(npW, npH / 2), M(0xffffff, { map: npBack, roughness: .95 }));
  npTopB.rotation.x = Math.PI / 2; npTopB.position.set(0, -.0004, -npH / 4); npHinge.add(npTopB);
  W.np = { fold: 1, target: 1, hinge: npHinge };
  W.anim.push(dt => { const f = W.np; f.fold += (f.target - f.fold) * Math.min(1, dt * 4); f.hinge.rotation.x = -f.fold * (Math.PI - .02); f.hinge.position.y = .0012 + f.fold * .002; });
  reg(np, { name: '報紙・工作專案', verb: '拿起來讀', kind: 'inspect', inspect: { d: .5, s: 1, face: 1 }, card: () => ({ t: '工作專案', sub: '交付日報', body: PROJ.map(p => `<p class="q">${p.t}</p><p>${p.sum}</p><p class="tag">${p.tags}</p>`).join('') }), onInspect() { W.np.target = 0; AU.play('paper', P(np)); }, onPut() { W.np.target = 1; }, alt: { label: '摺起來', key: 'F', run() { W.np.target = W.np.target ? 0 : 1; AU.play('paper', P(np)); } } });

  // ---- 資料夾（自我介紹，可翻頁） ----
  const pfCover = canvas(400, 632, g => g.drawImage(G.IMG['pf-cover.webp'], 0, 0, 400, 632));
  const mePages = []; ME.forEach(p => [p.l, p.r].forEach(hh => mePages.push(htmlPage(hh))));
  const pf = G.makeBook({ w: .21, h: .3, th: .028, ct: .005, color: '#3a2e26', coverCanvas: pfCover, pages: mePages, paper: '#f7f1e3' });
  pf.position.set(.13 - .105, TOPY + .0005, -1.62); pf.rotation.y = -.1; S.add(pf);
  reg(pf, bookDef(pf, '資料夾・自我介紹', '打開來翻', '自我介紹', ''));

  // ---- 筆記本（技能，螺旋裝訂） ----
  const groups = {}; SKILLS.forEach(s => (groups[s.g] = groups[s.g] || []).push(s));
  const gNames = Object.keys(groups);
  const nbCover = canvas(412, 606, g => { g.save(); g.translate(412, 0); g.rotate(Math.PI / 2); g.drawImage(G.IMG['nb-cover.webp'], 0, 0, 606, 412); g.restore(); g.fillStyle = '#efe4cc'; g.fillRect(110, 250, 200, 70); g.fillStyle = '#3b3128'; g.font = `700 40px ${FONT.hand}`; g.textAlign = 'center'; g.fillText('技能', 210, 298); });
  const nbPages = [{ draw: G.pageText([{ gap: 120 }, { t: '技能筆記', size: 52, weight: 700, font: FONT.hand, center: 1 }, { t: '●●● 熟練　●●○ 常用　●○○ 用過', size: 22, color: '#6b6257', center: 1 }, { gap: 40 }, { t: '書架上每一本書是一項技能，可以拿下來看細節。', size: 24, font: FONT.hand, color: '#4a4038' }]), html: '<p class="tag">●●● 熟練　●●○ 常用　●○○ 用過</p><p>書架上每一本書是一項技能，可以拿下來看細節。</p>' }];
  gNames.forEach(gn => nbPages.push({ draw: G.pageText([{ t: gn, size: 38, weight: 700, font: FONT.hand, after: 20 }, ...groups[gn].map(s => ({ t: `${'●'.repeat(s.l)}${'○'.repeat(3 - s.l)}　${s.n}`, size: 27, font: FONT.hand, lh: 1.3, after: 6 }))]), html: `<p class="q">${gn}</p><p>${groups[gn].map(s => `${s.n} <span class="lv">${'●'.repeat(s.l)}${'○'.repeat(3 - s.l)}</span>`).join('、')}</p>` }));
  const nb = G.makeBook({ w: .2, h: .28, th: .02, ct: .003, color: '#6e5a4c', coverCanvas: nbCover, pages: nbPages, spiral: 1, paper: '#f7f2e6' });
  nb.position.set(.42, TOPY + .0005, -1.6); nb.rotation.y = -.12; S.add(nb);
  reg(nb, bookDef(nb, '筆記本・技能', '打開來看', '技能', '●●● 熟練　●●○ 常用　●○○ 用過'));

  // ---- 郵票冊（一個系統一張） ----
  const saCover = canvas(320, 500, g => { g.fillStyle = '#6b4a33'; g.fillRect(0, 0, 320, 500); g.strokeStyle = '#c29a55'; g.lineWidth = 6; g.strokeRect(20, 20, 280, 460); g.fillStyle = '#e9d3a3'; g.font = `900 46px ${FONT.serif}`; g.textAlign = 'center'; g.fillText('郵票冊', 160, 230); g.font = `22px ${FONT.serif}`; g.fillText('STAMPS', 160, 270); });
  const saPages = [
    { draw: (g, w, h) => { g.drawImage(G.IMG['stamp-album.webp'], 0, 0, w, h * .62); g.fillStyle = '#3b3128'; g.font = `700 24px ${FONT.serif}`; g.textAlign = 'center'; const pos = [[w * .28, h * .175], [w * .72, h * .175], [w * .28, h * .305], [w * .72, h * .305]]; PROJ.forEach((p, i) => g.fillText(p.t, pos[i][0], pos[i][1])); g.font = `700 34px ${FONT.hand}`; g.fillText('一個系統一張', w / 2, h * .72); g.textAlign = 'left'; }, html: '<p>做過的系統，一個一張。</p>' },
    { draw: G.pageText(PROJ.flatMap(p => [{ t: p.t, size: 30, weight: 900, after: 4 }, { t: p.tags, size: 20, font: FONT.mono, color: '#a3362c', after: 18 }])), html: PROJ.map(p => `<p class="q">${p.t}</p><p>${p.s}</p><p class="tag">${p.tags}</p>`).join('') },
  ];
  const sa = G.makeBook({ w: .11, h: .17, th: .014, ct: .003, color: '#6b4a33', coverCanvas: saCover, pages: saPages });
  sa.position.set(.33, TOPY + .0005, -1.9); sa.rotation.y = .35; S.add(sa);
  reg(sa, bookDef(sa, '郵票冊', '翻開', '郵票冊', '做過的系統，一個一張'));

  // ---- 信封（聯絡）→ 明信片 ----
  const ev = onDesk(.6, -1.84, .24);
  const evBody = G.texFrom(canvas(512, 320, (g, w, h) => { g.fillStyle = '#efe3c9'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(120,90,50,.35)'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, h); g.lineTo(w / 2, h * .45); g.lineTo(w, h); g.stroke(); g.fillStyle = '#4a3b2a'; g.font = `30px ${FONT.hand}`; g.fillText('給 你', 40, 60); }));
  rbox(.2, .006, .125, .002, M(0xffffff, { map: evBody, roughness: .9 }), ev, 0, .003, 0);
  const flap = group(ev, 0, .0065, -.0625);
  const flapShape = new T.Shape(); flapShape.moveTo(-.1, 0); flapShape.lineTo(.1, 0); flapShape.lineTo(0, .07); flapShape.lineTo(-.1, 0);
  const flapM = new T.Mesh(new T.ShapeGeometry(flapShape), M(0xe6d6b6, { side: T.DoubleSide, roughness: .9 })); flapM.rotation.x = -Math.PI / 2; flapM.position.z = 0; flapM.castShadow = true; flap.add(flapM);
  flapM.rotation.x = Math.PI / 2; // 蓋上時朝前
  const seal = cyl(.012, .012, .003, M(0xa3362c, { roughness: .5 }), ev, 0, .008, .005);
  const card = group(ev, 0, .004, 0);
  const pcBack = G.texFrom(canvas(720, 462, (g, w, h) => { g.drawImage(G.IMG['postcard-back.webp'], 0, 0, w, h); g.fillStyle = '#2f2a25'; g.font = `30px ${FONT.hand}`; ['謝謝你逛到這裡。', '有想聊的，歡迎來信：', 'gxgemini777@gmail.com', 'GitHub：DHoper'].forEach((l, i) => g.fillText(l, 40, 120 + i * 52)); g.font = `26px ${FONT.hand}`; g.fillText('— Koros', 220, 380); }));
  const pc = group(card, 0, 0, 0);
  const pcF = plane(.17, .109, M(0xffffff, { map: G.tex('postcard-front.webp'), roughness: .8, side: T.FrontSide }), pc); pcF.rotation.x = -Math.PI / 2;
  const pcB = plane(.17, .109, M(0xffffff, { map: pcBack, roughness: .8 }), pc); pcB.rotation.set(Math.PI / 2, 0, Math.PI);
  pc.visible = false;
  W.env = { open: 0, target: 0, flip: 0, ftarget: 0, flap: flapM };
  card.userData.keep = true;
  G.node(ev, 'envelope', n => { if (n.Flap) { W.env.flap = n.Flap; W.env.flapBase = n.Flap.rotation.x; } });
  reg(ev, { name: '信封・聯絡', verb: '拆開', kind: 'inspect', inspect: { d: .4, s: 1.35, face: 1 }, card: () => ({ t: '聯絡', sub: '歡迎來信', body: '<p>Email：gxgemini777@gmail.com</p><p><a href="mailto:gxgemini777@gmail.com">寫信給我</a>　<a href="https://github.com/DHoper" target="_blank" rel="noopener">GitHub ↗</a></p>' }),
    onInspect() { W.env.target = 1; AU.play('paper', P(ev)); }, onPut() { W.env.target = 0; W.env.ftarget = 0; }, alt: { label: '翻面', key: 'F', run() { W.env.ftarget = W.env.ftarget ? 0 : 1; AU.play('paper', P(ev)); } } });
  W.anim.push(dt => { const e = W.env; e.open += (e.target - e.open) * Math.min(1, dt * 4); e.flip += (e.ftarget - e.flip) * Math.min(1, dt * 6);
    const fo = Math.min(1, e.open * 1.6) * Math.PI * .95; e.flap.rotation.x = e.flapBase != null ? e.flapBase - fo : Math.PI / 2 - fo; seal.visible = e.open < .2;
    pc.visible = e.open > .3; const o = Math.max(0, (e.open - .4) / .6); pc.position.set(0, .01 + o * .02, -o * .1); pc.rotation.set(0, 0, e.flip * Math.PI); });
  G.recenter(ev);

  // ---- 便利貼（4 張） ----
  const stickyAt = [[-.31, TOPY + .001, -1.3, 0, -Math.PI / 2, .2], [0, 0, 0, 'laptop'], [-.48, 1.62, -1.995, 'wall'], [.95, 1.5, -1.995, 'wall']];
  NOTES.forEach((n, i) => {
    const sc = canvas(300, 296, (g, w, h) => { g.drawImage(G.IMG['ui-sticky.webp'], 0, 0, w, h); g.fillStyle = '#3b3128'; g.font = `27px ${FONT.hand}`; text(g, n[0].replace(/<br>/g, '\n'), 28, 70, 244, 38, {}); g.font = `22px ${FONT.hand}`; g.fillStyle = '#7a6a58'; g.fillText(n[1], 28, 262); });
    const s = group(S);
    const m = plane(.075, .074, M(0xffffff, { map: G.texFrom(sc), roughness: .9, side: T.DoubleSide, transparent: true, alphaTest: .3 }), s); m.castShadow = true;
    const a = stickyAt[i];
    if (a[3] === 'laptop') { lid.add(s); s.position.set(.11, .17, -.012); s.rotation.y = Math.PI; s.rotation.z = .08; W.lpSticky = s; }
    else if (a[3] === 'wall') { s.position.set(a[0], a[1], a[2]); s.rotation.z = -.06; }
    else if (a[3] === 'shelf') { s.position.set(a[0], a[1], a[2]); s.rotation.y = -Math.PI / 2; s.rotation.z = .05; }
    else { s.position.set(a[0], a[1], a[2]); m.rotation.x = a[4]; s.rotation.y = a[5]; }
    reg(s, { name: '便利貼', verb: '拿起', kind: 'inspect', inspect: { d: .28, s: 1.5 }, card: () => ({ t: '便利貼', sub: n[1], body: `<p>${n[0]}</p>` }), onInspect: () => AU.play('paper', null) });
  });

  // ---- 鉛筆 + 筆筒 ----
  const pencilM = [M(0x2f4a3a), M(0xb98a3a), M(0x3c5a7a), M(0x7a3b33)], woodTip = M(0xe0b98a), lead = M(0x2a2622);
  const makePencil = (p, col) => { const g = group(p); cyl(.0045, .0045, .16, col, g, 0, 0, 0, 6); cyl(.0045, .0005, .022, woodTip, g, 0, .091, 0, 6); cyl(.0012, .0003, .006, lead, g, 0, .104, 0, 6); cyl(.0048, .0048, .012, brass, g, 0, -.083, 0, 10); cyl(.0046, .0046, .01, M(0xe58f8f), g, 0, -.094, 0, 10); return g; };
  const cup = G.node(onDesk(-.03, -1.94), 'pencil_cup');
  cyl(.036, .032, .1, M(0x8fa8b4, { roughness: .3, metalness: .1, transparent: true, opacity: .55 }), cup, 0, .05, 0);
  for (let i = 0; i < 4; i++) { const pp = makePencil(cup, pencilM[i]); pp.position.set(Math.cos(i * 1.6) * .015, .1, Math.sin(i * 1.6) * .015); pp.rotation.set(Math.sin(i * 2) * .18, 0, Math.cos(i * 2) * .18); }
  reg(cup, { name: '筆筒', verb: '拿起', kind: 'inspect', inspect: { d: .38, s: 1.3 }, card: () => ({ t: '筆筒', sub: '鉛筆比滑鼠快', body: '<p>畫流程圖和 ERD，我習慣先用鉛筆在紙上畫，想清楚了再進工具。</p>' }) });
  G.recenter(cup);
  [['HB', '寫規格用的。'], ['2B', '畫流程圖用的，比較黑，影印也清楚。'], ['紅色', '標出需求方說「這個很重要」的地方。']].forEach(([nm, d], i) => {
    const g = group(S, .0 + i * .022, TOPY + .0048, -1.36 + i * .01); const pp = makePencil(g, pencilM[i + 1]); pp.rotation.z = Math.PI / 2; g.rotation.y = .3 + i * .12;
    reg(g, { name: `鉛筆（${nm}）`, verb: '拿起', kind: 'inspect', inspect: { d: .3, s: 1.4, rz: .6 }, card: () => ({ t: `鉛筆・${nm}`, sub: '散在桌上的', body: `<p>${d}</p>` }) });
  });

  // ---- 馬克杯 ----
  const mug = onDesk(.06, -1.8);
  const mugM = M(0xf4efe4, { roughness: .35 });
  const mugBody = cyl(.038, .034, .092, mugM, mug, 0, .046, 0);
  const handle = new T.Mesh(new T.TorusGeometry(.024, .007, 10, 20, Math.PI), mugM); handle.position.set(.04, .05, 0); handle.rotation.z = -Math.PI / 2; handle.castShadow = true; mug.add(handle);
  const coffee = cyl(.034, .034, .004, M(0x3b2416, { roughness: .2 }), mug, 0, .082, 0);
  W.mug = { level: 1, coffee };
  W.steamKeep = true;
  G.node(mug, 'mug', n => { if (n.Coffee) W.mug.coffee = n.Coffee; });
  const steamTex = G.tex('fx-steam.webp');
  W.steam = [0, 1, 2].map(i => { const sp = new T.Sprite(new T.SpriteMaterial({ map: steamTex, transparent: true, opacity: 0, depthWrite: false })); sp.scale.set(.06, .1, 1); sp.position.set(0, .11, 0); mug.add(sp); return { sp, ph: i / 3 }; });
  reg(mug, { name: '馬克杯', verb: () => W.mug.level > 0 ? '喝一口' : '再倒一杯', kind: 'use', use() {
    const m = W.mug; if (m.level > 0) { m.level = Math.max(0, m.level - .25); AU.play('sip', P(mug)); G.toast(m.level > 0 ? '還有點燙。' : '喝完了。'); }
    else { m.level = 1; AU.play('pour', P(mug)); G.toast('又倒了一杯。'); }
    if (!mug.userData.swapped) { coffee.position.y = .02 + m.level * .062; } W.mug.coffee.visible = m.level > 0; G.say('mug', { once: 1 }); } });
  W.anim.push((dt, t) => { W.steam.forEach(s => { const k = (t * .35 + s.ph) % 1; s.sp.position.set(Math.sin(t + s.ph * 6) * .01, .1 + k * .12, 0); s.sp.material.opacity = W.mug.level > 0 ? Math.sin(k * Math.PI) * .45 : 0; s.sp.scale.set(.05 + k * .04, .09 + k * .05, 1); }); });

  // ---- 印台 + 馬來貘印章 ----
  const ink = G.node(onDesk(.69, -1.27), 'ink_pad');
  cyl(.04, .04, .018, M(0x8a8f96, { metalness: .6, roughness: .35 }), ink, 0, .009, 0);
  cyl(.034, .034, .002, M(0xa3362c, { roughness: .9 }), ink, 0, .019, 0);
  reg(ink, { name: '印台', verb: '拿起', kind: 'inspect', inspect: { d: .3, s: 1.6 }, card: () => ({ t: '印台', sub: '朱紅色', body: '<p>旁邊那顆馬來貘印章用的。</p>' }) });
  const stp = G.node(onDesk(.6, -1.24), 'stamp');
  cyl(.016, .022, .02, M(0x6b4a33), stp, 0, .01, 0); cyl(.012, .014, .05, M(0x8a5a3a, { roughness: .5 }), stp, 0, .045, 0); ball(.018, M(0x8a5a3a, { roughness: .5 }), stp, 0, .075, 0);
  const stampTex = G.tex('stamp-tapir.webp'); const decalM = new T.MeshBasicMaterial({ map: stampTex, transparent: true, opacity: .8, color: 0xd9776a, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  W.decals = [];
  W.stamp = { t: -1 };
  reg(stp, { name: '馬來貘印章', verb: '蓋一個', kind: 'use', use() { if (W.stamp.t >= 0) return; W.stamp.t = 0; W.stamp.at = [rnd(-.05, .45), rnd(-1.38, -1.22)]; } });
  W.anim.push(dt => {
    const s = W.stamp; if (s.t < 0) return; s.t += dt;
    const k = s.t; const home = [.6, -1.24], tgt = s.at;
    const go = Math.min(1, k / .35), back = Math.max(0, Math.min(1, (k - .7) / .35));
    const x = home[0] + (tgt[0] - home[0]) * (go - back), z = home[1] + (tgt[1] - home[1]) * (go - back);
    const y = TOPY + Math.sin(Math.min(1, k / .35) * Math.PI) * .08 * (1 - back) + (k > .35 && k < .7 ? Math.max(0, .03 - (k - .35) * .3) : 0) + Math.sin(back * Math.PI) * .06;
    stp.position.set(x, y, z);
    if (k > .45 && !s.done) { s.done = 1; AU.play('stamp', [x, TOPY, z]); G.say('stamp', { once: 1 }); const d = plane(.07, .051, decalM, S, x, TOPY + .0012 + W.decals.length * .00005, z); d.rotation.x = -Math.PI / 2; d.rotation.z = rnd(-.4, .4); W.decals.push(d); if (W.decals.length > 14) S.remove(W.decals.shift()); }
    if (k > 1.1) { s.t = -1; s.done = 0; stp.position.set(home[0], TOPY, home[1]); }
  });

  // ---- 收音機（窗台） ----
  const rd = group(S, .42, WY1, -RZ + .07, 0);
  const rdM = M(0x8a5a36, { roughness: .45 });
  rbox(.2, .14, .1, .025, rdM, rd, 0, .07, 0);
  const grillC = canvas(256, 256, (g, w, h) => { g.fillStyle = '#3a2a1c'; g.beginPath(); g.arc(128, 128, 120, 0, 7); g.fill(); g.strokeStyle = '#c9a46a'; g.lineWidth = 6; for (let r = 20; r < 120; r += 16) { g.beginPath(); g.arc(128, 128, r, 0, 7); g.stroke(); } });
  const gr = new T.Mesh(new T.CircleGeometry(.042, 32), M(0xffffff, { map: G.texFrom(grillC), roughness: .7 })); gr.position.set(-.04, .075, .051); rd.add(gr);
  const dialM = new T.MeshStandardMaterial({ color: 0xe8d8a8, emissive: 0x000000, roughness: .4 });
  rbox(.05, .03, .006, .003, dialM, rd, .06, .095, .05);
  const knobs = [cyl(.011, .011, .012, brass, rd, .045, .045, .055), cyl(.011, .011, .012, brass, rd, .075, .045, .055)]; knobs.forEach(k => k.rotation.x = Math.PI / 2);
  const ant = cyl(.002, .002, .22, M(0xb9bcc2, { metalness: .8, roughness: .3 }), rd, .07, .24, -.02); ant.rotation.z = -.35;
  AU.radio.pos = [.42, WY1 + .08, -RZ + .07];
  W.radio = { i: -1, dialM, knobs };
  G.node(rd, 'radio', n => { if (n.Dial && n.Dial.isMesh) n.Dial.material = dialM; if (n.Knob) W.radio.knobs = [n.Knob]; });
  reg(rd, { name: '收音機・爵士', verb: () => W.radio.i < 0 ? '打開收音機' : (W.radio.i < AU.STATIONS.length - 1 ? '轉台' : '關掉收音機'), kind: 'use', use() {
    const r = W.radio; r.i = r.i + 1 >= AU.STATIONS.length ? -1 : r.i + 1; AU.radio(r.i); AU.play('click', AU.radio.pos);
    dialM.emissive.set(r.i < 0 ? 0x000000 : 0xffb050); dialM.emissiveIntensity = .8; r.knobs[0].rotation.y += 1.2; if (r.i === 0) G.say('radioOn');
    G.toast(r.i < 0 ? '收音機關了。' : '♪ ' + AU.STATIONS[r.i].name); } });

  // ---- 馬來貘 ----
  const tp = G.node(group(S, -1.45, 0, -1.55, -.9), 'tapir'); tp.scale.setScalar(1.7); // 書桌左邊的角落（原本在書架前會擋路）
  const cushM = M(0xc96f52, { roughness: 1 });
  const cush = cyl(.15, .16, .028, M(0xe8d3a8, { roughness: 1 }), tp, 0, .014, 0, 36); cush.scale.set(1.25, 1, 1);
  const rim = new T.Mesh(new T.TorusGeometry(.15, .032, 14, 40), cushM); rim.rotation.x = Math.PI / 2; rim.scale.set(1.25, 1, 1); rim.position.y = .03; rim.castShadow = rim.receiveShadow = true; tp.add(rim);
  G.col(-1.8, -1.88, -1.1, -1.22);
  const tBlack = M(0x29282a, { roughness: .9 }), tWhite = M(0xf1ede4, { roughness: .9 });
  const body = group(tp, 0, .03, 0);
  ball(.058, tBlack, body, -.055, .045, 0, 1.15, .78, 1);
  ball(.058, tWhite, body, .005, .05, 0, 1.0, .82, 1.04);
  ball(.05, tBlack, body, .06, .044, 0, 1.05, .8, .96);
  const thead = group(body, .11, .04, .01);
  ball(.036, tBlack, thead, 0, 0, 0, 1.25, .88, .9);
  const snout = ball(.018, tBlack, thead, .052, -.012, 0, 1.6, .8, .8);
  ball(.011, tWhite, thead, -.012, .03, .026, 1, 1.2, .5); ball(.011, tWhite, thead, -.012, .03, -.026, 1, 1.2, .5);
  [[.07, -.04], [.07, .04], [-.08, -.035], [-.08, .035]].forEach(([x, z]) => ball(.017, tBlack, body, x, .008, z, 1.3, .55, 1));
  const zzzTex = G.tex('fx-zzz.webp');
  const zzz = new T.Sprite(new T.SpriteMaterial({ map: zzzTex, transparent: true, opacity: 0, depthWrite: false })); zzz.scale.set(.06, .06, 1); zzz.userData.keep = true; tp.add(zzz);
  W.tapir = { root: tp, body, head: thead, snout, poke: 0, n: 0, zzz, zk: 0, y0: .03 };
  G.node(tp, 'tapir', n => { if (n.Body) { W.tapir.body = n.Body; W.tapir.y0 = n.Body.position.y; } if (n.Head) W.tapir.head = n.Head; if (n.Snout) W.tapir.snout = n.Snout; });
  reg(tp, { name: '馬來貘', verb: '戳一下', kind: 'use', use() { const tpr = W.tapir; tpr.poke = 1; tpr.kind = tpr.n++ % 3; tpr.zk = 1; AU.play(tpr.kind === 1 ? 'squeak' : 'huff', P(tp)); G.say('tapir'); } });
  W.anim.push((dt, t) => {
    const a = W.tapir; const br = Math.sin(t * 1.75);
    let sy = 1 + br * .03, rz = 0, jy = 0, hz = Math.sin(t * .6) * .03 - .12;
    if (a.poke > 0) { const k = 1 - a.poke;
      if (a.kind === 0) { sy += Math.sin(k * Math.PI) * .12; rz = Math.sin(k * Math.PI * 4) * .12 * a.poke; }
      if (a.kind === 1) { jy = Math.max(0, Math.sin(k * Math.PI * 1.5)) * .05 * (k < .66 ? 1 : 0); sy -= Math.sin(k * Math.PI * 3) * .1 * a.poke; }
      if (a.kind === 2) { hz = -.12 + Math.sin(k * Math.PI) * .45; rz = Math.sin(k * Math.PI * 2) * .06; }
      a.poke = Math.max(0, a.poke - dt * .7); }
    a.body.scale.set(1, sy, 1); a.body.rotation.x = rz; a.body.position.y = a.y0 + jy; a.head.rotation.z = hz; a.snout.rotation.z = Math.sin(t * 3) * .1;
    a.zk = Math.max(0, a.zk - dt * .35); const zl = (t * .25) % 1, zv = Math.max(a.zk, .35);
    a.zzz.position.set(.12 + zl * .04, .1 + zl * .12, 0); a.zzz.material.opacity = Math.sin(zl * Math.PI) * zv;
  });

  /* ================= 軟木板（經歷，左牆） ================= */
  const cb = G.node(group(S, -RX + .02, 1.52, -1.0, Math.PI / 2), 'corkboard');
  const cbW = 1.3, cbH = cbW * 428 / 1101;
  plane(cbW, cbH, M(0xffffff, { map: G.tex('cork-board.webp'), roughness: .9, transparent: true, alphaTest: .4 }), cb, 0, 0, .012).castShadow = true;
  box(cbW - .06, cbH - .08, .02, M(0x5a3a22), cb, 0, 0, 0);
  const cardPos = [[-.44, -.03, .06], [-.15, -.06, -.04], [.14, -.04, .05], [.44, -.05, -.06]];
  W.cards = [];
  EXP.forEach((e, i) => {
    const cc = canvas(300, 420, (g, w, h) => { g.drawImage(G.IMG['ui-pinnote.webp'], 0, 0, w, h); g.fillStyle = e.now ? '#a3362c' : '#6b6257'; g.font = `700 20px ${FONT.serif}`; g.fillText(e.p, 34, 86); g.fillStyle = '#2a2622'; g.font = `900 36px ${FONT.serif}`; g.fillText(e.c, 34, 136); g.font = `600 20px ${FONT.serif}`; g.fillStyle = '#4a4038'; text(g, e.t, 34, 172, 232, 28, { max: 2 }); g.font = `19px ${FONT.serif}`; g.fillStyle = '#3a332c'; let y = 232; e.pts.slice(0, 3).forEach(p => { y = text(g, '・' + p, 34, y, 236, 27, { max: 3 }) + 4; }); });
    const c = group(cb, cardPos[i][0], cardPos[i][1], .03); c.rotation.z = cardPos[i][2];
    plane(.19, .266, M(0xffffff, { map: G.texFrom(cc), roughness: .9, transparent: true, alphaTest: .3, side: T.DoubleSide }), c).castShadow = true;
    ball(.008, M(0xc0392b, { roughness: .4 }), c, 0, .115, .004);
    reg(c, { name: `經歷・${e.c}`, verb: '拿下來看', kind: 'inspect', inspect: { d: .38, s: 1.05 }, card: () => ({ t: e.c, sub: `${e.p}　${e.t}`, body: `<ul>${e.pts.map(p => `<li>${p}</li>`).join('')}</ul>` }), onInspect: () => AU.play('paper', null) });
    W.cards.push(c);
  });
  const cbHit = G.rbox(cbW, cbH, .01, 0, new T.MeshBasicMaterial({ visible: false }), cb, 0, 0, -.005);
  reg(cbHit, { name: '軟木板・經歷', verb: '走近看', kind: 'focus', focus: 'corkboard' });

  /* ================= 牆上的時鐘 ================= */
  const clk = G.node(group(S, 1.32, 1.98, -RZ + .01), 'clock');
  cyl(.15, .15, .03, M(0x6b4a33, { roughness: .5 }), clk, 0, 0, .015).rotation.x = Math.PI / 2;
  const faceC = canvas(256, 256, (g, w, h) => { g.fillStyle = '#f6efe2'; g.beginPath(); g.arc(128, 128, 124, 0, 7); g.fill(); g.fillStyle = '#2a2622'; g.font = `700 26px ${FONT.serif}`; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let i = 1; i <= 12; i++) { const a = i / 12 * Math.PI * 2; g.fillText(i, 128 + Math.sin(a) * 96, 128 - Math.cos(a) * 96); } });
  const face = new T.Mesh(new T.CircleGeometry(.135, 48), M(0xffffff, { map: G.texFrom(faceC), roughness: .6 })); face.position.z = .031; clk.add(face);
  const handM = M(0x2a2622);
  const mkHand = (len, w) => { const g = group(clk, 0, 0, .035); box(w, len, .003, handM, g, 0, len / 2 - .01, 0); return g; };
  const hH = mkHand(.07, .008), hM = mkHand(.105, .005), hS = mkHand(.11, .002); hS.children[0].material = M(0xa3362c);
  AU.setClock([1.32, 1.98, -RZ + .05]);
  W.clock = { h: hH, m: hM, s: hS };
  G.node(clk, 'clock', n => { if (n.HourHand) W.clock.h = n.HourHand; if (n.MinuteHand) W.clock.m = n.MinuteHand; if (n.SecondHand) W.clock.s = n.SecondHand; });
  W.anim.push(() => { const d = new Date(), s = d.getSeconds() + d.getMilliseconds() / 1000, m = d.getMinutes() + s / 60, h = (d.getHours() % 12) + m / 60, c = W.clock; c.s.rotation.z = -s / 60 * Math.PI * 2; c.m.rotation.z = -m / 60 * Math.PI * 2; c.h.rotation.z = -h / 12 * Math.PI * 2; });
  reg(clk, { name: '時鐘', verb: '看時間', kind: 'use', use() { const d = new Date(); AU.play('chime', [1.32, 1.98, -1.95]); G.toast(`現在 ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`); if (d.getHours() >= 23 || d.getHours() < 5) G.say('clockNight'); } });

  /* ================= 盆栽 ================= */
  const plant = G.node(group(S, 1.72, 0, -1.68), 'plant');
  cyl(.15, .11, .3, M(0xb5653e, { roughness: .8 }), plant, 0, .15, 0); cyl(.14, .14, .02, M(0x3b2a1e), plant, 0, .29, 0);
  const leafM = M(0x5f8a52, { roughness: .7, side: T.DoubleSide }), leafM2 = M(0x4a7444, { roughness: .7, side: T.DoubleSide });
  const leaves = group(plant, 0, .3, 0); W.leaves = [];
  for (let i = 0; i < 16; i++) {
    const stem = group(leaves); stem.rotation.y = i * 2.4; stem.rotation.z = .25 + rnd(0, .55);
    cyl(.004, .006, .5 + rnd(0, .4), M(0x4f6b3a), stem, 0, .3, 0, 6);
    const lf = ball(.09, i % 2 ? leafM : leafM2, stem, 0, .62 + rnd(0, .3), 0, .35, 1, .08); lf.rotation.x = rnd(-.3, .3);
    W.leaves.push({ stem, base: stem.rotation.z, ph: rnd(0, 6) });
  }
  W.plant = { wig: 0, grow: 1, leaves };
  G.node(plant, 'plant', n => { if (n.Leaves) { W.plant.leaves = n.Leaves; W.leaves = []; } });
  G.col(1.52, -1.9, 1.92, -1.48);
  reg(plant, { name: '盆栽', verb: '澆水', kind: 'use', use() { W.plant.wig = 1; W.plant.grow = Math.min(1.25, W.plant.grow + .05); AU.play('pour', [1.72, .4, -1.68]); G.toast(W.plant.grow >= 1.25 ? '長得很好了，不用再澆。' : '葉子精神多了。'); G.say('plant', { once: 1 }); } });
  W.anim.push((dt, t) => { const p = W.plant; p.wig = Math.max(0, p.wig - dt * .6); const s = p.leaves.scale.x + (p.grow - p.leaves.scale.x) * dt; p.leaves.scale.set(s, s, s);
    W.leaves.forEach(l => l.stem.rotation.z = l.base + Math.sin(t * (1 + W.window.open * (W.wind || .5) * 2) + l.ph) * (.02 + W.window.open * .05 * (W.wind || .5) * 2) + Math.sin(t * 9 + l.ph) * .12 * p.wig); });

  /* ================= 書架（技能，右牆） ================= */
  const sh = G.node(group(S, RX - .17, 0, -.55, -Math.PI / 2), 'bookshelf');
  const shW = 1.1, shD = .3, shH = 1.95;
  const shM = M(0xffffff, { map: woodTex, color: 0xc9a27e, roughness: .6 });
  box(.03, shH, shD, shM, sh, -shW / 2, shH / 2, 0); box(.03, shH, shD, shM, sh, shW / 2, shH / 2, 0);
  box(shW, .02, shD, shM, sh, 0, shH, 0); box(shW, shH, .015, shM, sh, 0, shH / 2, -shD / 2 + .0075);
  const levels = [.06, .46, .86, 1.26, 1.66];
  levels.forEach(y => box(shW - .03, .025, shD - .015, shM, sh, 0, y, .005));
  G.col(RX - .34, -1.25, RX, .15);
  W.skillBooks = [];
  const spCount = 41;
  const STAND = new T.Matrix4().makeBasis(new T.Vector3(0, 0, -1), new T.Vector3(-1, 0, 0), new T.Vector3(0, 1, 0));
  gNames.forEach((gn, gi) => {
    const y0 = levels[gi + 1] + .0125; let x = -shW / 2 + .06;
    const plateC = canvas(256, 64, (g, w, h) => { g.fillStyle = '#c29a55'; g.fillRect(0, 0, w, h); g.strokeStyle = '#7a5a2a'; g.lineWidth = 4; g.strokeRect(4, 4, w - 8, h - 8); g.fillStyle = '#3b2a12'; g.font = `700 30px ${FONT.serif}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(gn, w / 2, h / 2 + 2); });
    const pl = group(sh, shW / 2 - .18, levels[gi + 1] - .005, shD / 2 + .004);
    plane(.12, .03, M(0xffffff, { map: G.texFrom(plateC), metalness: .4, roughness: .4 }), pl);
    reg(pl, { name: `書架・${gn}`, verb: '看這一層', kind: 'use', use() { G.toast(`${gn}：${groups[gn].length} 本`); AU.play('ui'); G.say('shelf', { once: 1 }); } });
    groups[gn].forEach((sk, k) => {
      const idx = SKILLS.indexOf(sk), img = G.IMG[`sp/${String(idx % spCount).padStart(2, '0')}.webp`];
      const hgt = .25 + (k % 3) * .014 - (sk.l === 1 ? .02 : 0), thk = .03 + sk.l * .007;
      const sc = spineStand(img, sk.n), col = spineColor(sc);
      const bk = G.makeBook({ w: .17, h: hgt, th: thk, ct: .003, color: col, coverCanvas: coverCanvas(sk.n, sk.g, col, 1), spineCanvas: sc, pages: skillPages(sk) });
      bk.quaternion.setFromRotationMatrix(STAND); bk.position.set(x + thk, y0 + hgt / 2, shD / 2 - .012);
      sh.add(bk); x += thk + .003;
      reg(bk, bookDef(bk, `技能・${sk.n}`, '拿下來翻', sk.n, `${sk.g}　<span class="lv">${'●'.repeat(sk.l)}${'○'.repeat(3 - sk.l)}</span>`));
      W.skillBooks.push(bk);
    });
    // 每層最後斜靠的書擋
    const be = group(sh, x + .03, y0, 0); be.userData.keep = true; box(.006, .12, .1, brass, be, 0, .06, 0); box(.05, .006, .1, brass, be, .022, .003, 0);
  });
  // 書架上的小東西
  const decoX = shW / 2 - .16;
  const globe = group(sh, decoX, levels[1] + .0125, 0);
  cyl(.03, .04, .015, brass, globe, 0, .0075, 0); cyl(.004, .004, .06, brass, globe, 0, .04, 0);
  const gTex = G.texFrom(canvas(256, 128, (g, w, h) => { g.fillStyle = '#7fa6b8'; g.fillRect(0, 0, w, h); g.fillStyle = '#c9b27a'; for (let i = 0; i < 22; i++) { g.beginPath(); g.ellipse(rnd(0, w), rnd(20, h - 20), rnd(8, 30), rnd(6, 18), rnd(0, 3), 0, 7); g.fill(); } }));
  const gb = ball(.07, M(0xffffff, { map: gTex, roughness: .5 }), globe, 0, .12, 0); gb.rotation.z = .4;
  W.globe = { v: 0, ball: gb };
  G.node(globe, 'globe', n => { if (n.Globe) W.globe.ball = n.Globe; });
  reg(globe, { name: '地球儀', verb: '轉一下', kind: 'use', use() { W.globe.v = 9; AU.play('zip', G.wp(globe)); } });
  W.anim.push(dt => { W.globe.v *= Math.pow(.4, dt); W.globe.ball.rotation.y += (W.globe.v + .05) * dt; });
  const cube = group(sh, decoX, levels[2] + .0125, 0, .5);
  const cubeC = canvas(192, 192, (g) => { const cs = ['#d24b3a', '#f2c94c', '#3c7a5a', '#3c5a9a', '#f6efe2', '#e58a3a']; for (let i = 0; i < 9; i++) { g.fillStyle = '#1a1a1a'; g.fillRect((i % 3) * 64, ((i / 3) | 0) * 64, 64, 64); g.fillStyle = cs[(Math.random() * 6) | 0]; g.fillRect((i % 3) * 64 + 5, ((i / 3) | 0) * 64 + 5, 54, 54); } });
  const cb3 = rbox(.06, .06, .06, .006, M(0xffffff, { map: G.texFrom(cubeC), roughness: .4 }), cube, 0, .03, 0);
  W.cube = { t: 0, mesh: cb3 };
  G.node(cube, 'rubik_cube', n => { const m = n.Cube || Object.values(n).find(o => o.isMesh); if (m) W.cube.mesh = m; });
  reg(cube, { name: '魔術方塊', verb: '轉一轉', kind: 'use', use() { W.cube.t = 1; AU.play('key', G.wp(cube)); setTimeout(() => AU.play('key', G.wp(cube)), 120); G.toast('還是沒轉回去。'); } });
  W.anim.push(dt => { if (W.cube.t > 0) { W.cube.t = Math.max(0, W.cube.t - dt * 2); W.cube.mesh.rotation.y += dt * 9 * W.cube.t; W.cube.mesh.rotation.x += dt * 5 * W.cube.t; } });
  const pf2 = group(sh, decoX, levels[3] + .0125, -.05);
  rbox(.13, .1, .012, .004, M(0x6b4a33), pf2, 0, .05, 0).rotation.x = -.15;
  plane(.115, .074, M(0xffffff, { map: G.tex('postcard-front.webp') }), pf2, 0, .05, .008).rotation.x = -.15;
  reg(pf2, { name: '小畫框', verb: '拿起', kind: 'inspect', inspect: { d: .35, s: 1.5 }, card: () => ({ t: '馬來貘', sub: '這間工作室的吉祥物', body: '<p>網站底下散步的、桌上睡覺的、印章上的，都是牠。</p>' }) });
  G.recenter(pf2);
  const cac = G.node(group(sh, decoX, levels[4] + .0125, 0), 'cactus');
  cyl(.035, .028, .06, M(0xd98a5a, { roughness: .8 }), cac, 0, .03, 0);
  ball(.03, M(0x6a9a5a, { roughness: .8 }), cac, 0, .09, 0, 1, 1.5, 1); ball(.015, M(0x6a9a5a), cac, .028, .1, 0, 1, 1.4, 1);
  ball(.006, M(0xe86a8a), cac, 0, .135, 0);
  reg(cac, { name: '小仙人掌', verb: '摸摸看', kind: 'use', use() { AU.play('squeak', G.wp(cac)); G.toast('有刺。'); } });

  // 前牆：畫框與月曆
  const art = group(S, -.35, 1.55, RZ - .01, Math.PI);
  rbox(.62, .44, .025, .008, M(0x6b4a33, { roughness: .5 }), art, 0, 0, 0);
  plane(.56, .36, M(0xffffff, { map: G.tex('postcard-front.webp'), roughness: .8 }), art, 0, 0, .014);
  reg(art, { name: '牆上的畫', verb: '看看', kind: 'use', use() { G.sayText('一張馬來貘的水彩。這間工作室的手繪風格，都從這張開始。'); } });
  const calC = canvas(300, 400, (g, w, h) => { const d = new Date(); g.fillStyle = '#fbf7ee'; g.fillRect(0, 0, w, h); g.fillStyle = '#a3362c'; g.fillRect(0, 0, w, 80); g.fillStyle = '#fff'; g.font = `900 44px ${FONT.serif}`; g.textAlign = 'center'; g.fillText(`${d.getMonth() + 1} 月`, w / 2, 56); g.fillStyle = '#2a2622'; g.font = `20px ${FONT.serif}`; const first = new Date(d.getFullYear(), d.getMonth(), 1).getDay(), days = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    '日一二三四五六'.split('').forEach((c, i) => g.fillText(c, 30 + i * 40, 120)); for (let i = 1; i <= days; i++) { const k = first + i - 1, x = 30 + (k % 7) * 40, y = 160 + Math.floor(k / 7) * 42; if (i === d.getDate()) { g.strokeStyle = '#a3362c'; g.lineWidth = 3; g.beginPath(); g.arc(x, y - 7, 17, 0, 7); g.stroke(); } g.fillText(i, x, y); } });
  const cal = group(S, .55, 1.62, RZ - .01, Math.PI);
  plane(.21, .28, M(0xffffff, { map: G.texFrom(calC), roughness: .9, side: T.DoubleSide }), cal, 0, 0, .002);
  reg(cal, { name: '月曆', verb: '看日期', kind: 'use', use() { const d = new Date(); AU.play('paper', [.55, 1.62, 1.95]); G.toast(`今天是 ${d.getMonth() + 1} 月 ${d.getDate()} 日，星期${'日一二三四五六'[d.getDay()]}。`); } });
  sw.position.y = 1.15;

  // 最下層：一盒列印出來的筆記
  const boxG = group(sh, -.25, levels[0] + .0125, 0);
  rbox(.4, .2, .24, .01, M(0xc9b28a, { roughness: .95 }), boxG, 0, .1, 0);
  const lab = canvas(256, 96, (g, w, h) => { g.fillStyle = '#f6efe2'; g.fillRect(0, 0, w, h); g.fillStyle = '#3b3128'; g.font = `30px ${FONT.hand}`; g.textAlign = 'center'; g.fillText('Odoo 原始碼筆記', w / 2, 58); });
  plane(.16, .06, M(0xffffff, { map: G.texFrom(lab) }), boxG, 0, .12, .121);
  reg(boxG, { name: '紙箱', verb: '打開看看', kind: 'inspect', inspect: { d: .8, s: .9 }, card: () => ({ t: 'Odoo 原始碼筆記', sub: '印出來的，一整箱', body: '<p>在富錦未來的時候，從原始碼開始讀 Odoo 的架構，邊讀邊做筆記，最後把公司的 ERP 建起來。</p>' }), onInspect: () => AU.play('rustle', null) });

  /* ================= 書的封面、書背、內頁 ================= */
  function bookDef(bk, name, verb, title, sub) {
    W.books.push(bk); W.anim.push(dt => bk.userData.update(dt));
    return { name, verb, kind: 'inspect', inspect: { d: .5, s: 1, face: 1 }, book: 1, pages: bk.userData,
      card: () => ({ t: title, sub, body: bk.userData.pageHtml() }),
      onInspect: () => { bk.userData.open(1); G.say && G.say('book', { once: 1 }); }, onPut: () => bk.userData.open(0) };
  }
  function coverCanvas(title, en, color, small) {
    return canvas(400, 560, (g, w, h) => {
      g.fillStyle = color; g.fillRect(0, 0, w, h); g.globalAlpha = .55; g.drawImage(G.IMG['bk-cover.webp'], 0, 0, w, h); g.globalAlpha = 1;
      g.globalCompositeOperation = 'multiply'; g.fillStyle = color; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over';
      g.strokeStyle = 'rgba(239,224,187,.7)'; g.lineWidth = 3; g.strokeRect(28, 28, w - 56, h - 56);
      g.fillStyle = '#efe0bb'; g.textAlign = 'center'; g.font = `900 ${small ? 44 : 52}px ${FONT.serif}`; text(g, title, w / 2, 230, w - 80, 60, { max: 2 });
      g.font = `24px ${FONT.serif}`; g.fillText(en || '', w / 2, 330); g.fillRect(w / 2 - 50, 352, 100, 3); g.textAlign = 'left';
    });
  }
  function spineFlat(title, color) { // 平放的書：u 沿書長
    return canvas(512, 80, (g, w, h) => { g.fillStyle = color; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(239,224,187,.8)'; g.fillRect(18, 8, 4, h - 16); g.fillRect(w - 22, 8, 4, h - 16); g.font = `700 36px ${FONT.serif}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(title, w / 2, h / 2 + 2); });
  }
  function spineStand(img, title) { // 立著的書：u 沿書高（由下往上）
    return canvas(420, 96, (g, w, h) => {
      g.save(); g.translate(0, h); g.rotate(-Math.PI / 2); if (img) g.drawImage(img, 0, 0, h, w); else { g.fillStyle = '#555'; g.fillRect(0, 0, h, w); } g.restore();
      g.save(); g.translate(w / 2, h / 2); g.fillStyle = '#f6ecd8'; g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 4; g.font = `700 ${title.length > 7 ? 26 : 32}px ${FONT.serif}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(title, 0, 2); g.restore();
    });
  }
  function spineColor(c) { try { const d = c.getContext('2d').getImageData(c.width * .25, c.height * .5, 1, 1).data; return `rgb(${d[0]},${d[1]},${d[2]})`; } catch (e) { return '#5a5048'; } }
  function workPages(wk) {
    return [
      { draw: G.pageText([{ gap: 150 }, { t: wk.t, size: 60, weight: 900, center: 1 }, { t: wk.en, size: 26, color: '#6b6257', center: 1 }, { gap: 50 }, { t: wk.tl, size: 26, color: '#4a4038' }]), html: `<p><b>${wk.t}</b>　${wk.en}</p><p>${wk.tl}</p>` },
      { draw: G.pageText([{ img: wk.img.replace('img/', '') }, { t: wk.tl, size: 24, color: '#4a4038' }]), html: '' },
      { draw: G.pageText([{ t: '這是什麼', size: 24, weight: 700, color: '#a3362c' }, { t: wk.sum, size: 28, lh: 1.7 }]), html: `<p>${wk.sum}</p>` },
      { draw: G.pageText([{ t: '重點', size: 24, weight: 700, color: '#a3362c' }, ...wk.h.map(x => ({ t: '・' + x, size: 27, lh: 1.6, after: 18 }))]), html: `<ul>${wk.h.map(x => `<li>${x}</li>`).join('')}</ul>` },
      { draw: G.pageText([{ t: '技術', size: 24, weight: 700, color: '#a3362c' }, { t: wk.tech, size: 25, font: FONT.mono, lh: 1.6 }, { gap: 40 }, { t: '原始碼', size: 24, weight: 700, color: '#a3362c' }, { t: wk.src.replace('https://', ''), size: 21, font: FONT.mono }]), html: `<p class="tag">${wk.tech}</p><p><a href="${wk.src}" target="_blank" rel="noopener">原始碼 ↗</a></p>` },
      { draw: G.pageText([{ gap: 420 }, { t: '— 完 —', size: 24, color: '#9a8c7a', center: 1 }]), html: '' },
    ];
  }
  function skillPages(sk) {
    const dots = '●'.repeat(sk.l) + '○'.repeat(3 - sk.l);
    const ps = [{ draw: G.pageText([{ gap: 140 }, { t: sk.g, size: 24, color: '#9a8c7a', center: 1 }, { t: sk.n, size: 58, weight: 900, center: 1 }, { gap: 10 }, { t: dots, size: 40, color: '#a3362c', center: 1 }]), html: '' },
      { draw: G.pageText([{ t: '用在', size: 24, weight: 700, color: '#a3362c' }, { t: sk.w, size: 28, lh: 1.7 }]), html: `<p class="tag">用在：${sk.w}</p>` }];
    sk.p.forEach(p => ps.push({ draw: G.pageText([{ t: p, size: 28, lh: 1.8, font: FONT.hand }]), html: `<p>${p}</p>` }));
    return ps;
  }
  function htmlPage(hh) {
    const clean = hh.replace(/<img[^>]*>/g, '').replace(/<div class="flow">[\s\S]*?<\/div><\/div>/g, '').replace(/<span class="folio">.*?<\/span>/g, '');
    const lines = G.strip(hh).split('\n').filter(Boolean);
    const blocks = []; lines.forEach((ln, i) => { const head = i === 0 || (i === 1 && /^\d{4}|^ABOUT/.test(lines[0])); blocks.push(head ? { t: ln, size: i === 0 && /^\d{4}|^ABOUT/.test(ln) ? 22 : 38, weight: i === 0 && /^\d{4}|^ABOUT/.test(ln) ? 700 : 900, color: /^\d{4}|^ABOUT/.test(ln) ? '#a3362c' : '#2a2622', after: 14 } : { t: ln, size: 25, lh: 1.65, after: 8 }); });
    return { draw: G.pageText(blocks), html: `<div class="pg">${clean}</div>` };
  }

  // 起始時間：晚上自動開燈
  const hr = new Date().getHours();
  G.setNight(hr >= 18 || hr < 6, true);
  AU.startSnore && (W.snorePos = P(tp));
  return W;
};
