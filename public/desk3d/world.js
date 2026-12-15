/* Koros Studio 3D — 房間與所有物件 */
G.buildWorld = () => {
  const T = G.T, S = G.S, { M, rbox, box, cyl, ball, plane, group, reg, canvas, text, FONT, rnd } = G;
  const W = G.W = { anim: [], night: false };
  const TOPY = .76; W.TOPY = TOPY;
  // 12-11 協調：iPhone 開不起來，最可疑的是畫布與貼圖總量 → 放大 2 倍的畫布只給電腦（滑鼠），手機、平板和低效模式一律 1 倍
  const HI2 = !G.LOW && !(matchMedia('(pointer:coarse)').matches && !matchMedia('(pointer:fine)').matches);

  /* ---------- 12-09 互動與內容（docs/experience_design.md）：共用小工具 ---------- */
  // 內容都在 data.js 的 OWNER／CONTENT；【填：…】開頭的是還沒填的佔位
  const C = CONTENT, filled = s => !!s && !/^【/.test(String(s));
  const RS = typeof RESUME !== 'undefined' ? RESUME : null;   // 12-10：履歷內容（resume.js）→ 物件上的短字與閱讀欄的完整內容
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const ps = a => (Array.isArray(a) ? a : [a]).filter(x => x != null && x !== '').map(x => `<p>${esc(x)}</p>`).join('');
  // 書頁用色：要放在最前面（資料夾、郵票冊在 buildWorld 中段就建好並立刻畫頁，放在檔尾會 TDZ 錯誤、整個房間載不起來）
  const H1 = '#a3362c', INK = '#2a2622', PENCIL = 'rgba(70,70,70,.7)';
  // 電話：有號碼才做成可撥打的連結，旁邊一顆「複製」（讀文字面板、選單底部共用）
  G.phoneHtml = () => OWNER.hasPhone() ? `<p class="tel"><a href="mailto:${esc(OWNER.tel())}">${esc(OWNER.phone())}</a><button type="button" class="copy" data-copy="${esc(OWNER.phone())}">複製</button></p>` : `<p class="tel">${esc(OWNER.phone())}</p>`;
  G.fillText = s => String(s).replace(/\{phone\}/g, OWNER.phone());
  // 翻面：內層群組繞軸轉半圈（相框、名片、便條、明信片共用）
  const flipper = (inner, axis = 'y') => { const f = { t: 0, k: 0 }; W.anim.push(dt => { if (Math.abs(f.t - f.k) < 1e-4) return; f.k += (f.t - f.k) * Math.min(1, dt * 6); inner.rotation[axis] = f.k * Math.PI; }); return f; };
  // 時間：選單「窗外」選了時段就回傳那個時段的代表時間，沒選就是真實時間（12-10：時鐘不再走快，CONTENT.clockFast 不讀了）
  { const REP = { dawn: [6, 20], day: [14, 30], dusk: [17, 40], night: [22, 50] }; let mode = null, off = 0;
    G.now = () => { const d = new Date(), st = G.envState ? G.envState() : null, m = st && REP[st.time] ? st.time : 'real';
      if (m !== mode) { mode = m; if (REP[m]) { const t = new Date(d); t.setHours(REP[m][0], REP[m][1], 0, 0); off = t - d; } else off = 0; }
      return new Date(d.getTime() + off); };
    G.clockNow = () => G.now(); }
  const hhmm = d => `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;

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
  // 12-11 v5 協調：護牆板上緣一排白點＝亮漆層（clearcoat 粗糙度 .2）在幾公釐寬的線腳上閃（著色走樣）→ 漆層霧一點，漆面還在
  const room = G.node(group(), 'room', () => { room.traverse(o => { const m = o.isMesh && o.material; if (m && m.name === 'r_dado' && m.clearcoat) { m.clearcoatRoughness = .4; m.clearcoat = .16; m.needsUpdate = true; } if (m && m.name === 'r_dado') W.dadoM = m; }); if (W.shBack) W.shBack(); });
  const RX = 2.1, RZ = 2.0, RH = 2.7, XL = -2.9; W.RX = RX; W.RZ = RZ; W.XL = XL;   // 12-11 配置 v4：左牆往外推 80 公分（XL＝左牆，原本 -RX）→ 內部 5.0 × 4.0；窗、書桌、右牆、門不動
  box(RX - XL + .2, .1, 4.2, floorM, room, (XL + RX) / 2, -.05, 0);
  const ceil = box(RX - XL + .2, .1, 4.2, M(0xf2ebde, { roughness: 1, emissive: 0x3a3226 }), room, (XL + RX) / 2, RH + .05, 0); ceil.castShadow = false;
  // 後牆（窗洞）
  const WX = .66, WY1 = 1.02, WY2 = 2.12;
  box(-XL - WX + .1, RH, .1, wallM, room, (XL - WX) / 2 - .05, RH / 2, -RZ - .05);
  box(RX - WX + .1, RH, .1, wallM, room, (WX + (RX - WX) / 2 + .05), RH / 2, -RZ - .05);
  box(WX * 2, WY1, .1, wallM, room, 0, WY1 / 2, -RZ - .05);
  box(WX * 2, RH - WY2, .1, wallM, room, 0, (RH + WY2) / 2, -RZ - .05);
  box(.1, RH, RZ * 2, wallM, room, XL - .05, RH / 2, 0);
  box(.1, RH, RZ * 2, wallM, room, RX + .05, RH / 2, 0);
  box(RX - XL, RH, .1, wallM, room, (XL + RX) / 2, RH / 2, RZ + .05);
  // 踢腳板與腰線
  const baseM = M(0x6b4a33, { roughness: .6 });
  [[(XL + RX) / 2, -RZ + .01, RX - XL, .02, 0], [(XL + RX) / 2, RZ - .01, RX - XL, .02, 0], [XL + .01, 0, .02, RZ * 2, 1], [RX - .01, 0, .02, RZ * 2, 1]].forEach(([x, z, w, d]) => box(w, .1, d, baseM, room, x, .05, z));
  G.col(-9, -9, 9, -RZ); G.col(-9, RZ, 9, 9); G.col(-9, -9, XL, 9); G.col(RX, -9, 9, 9);

  /* ================= 窗外 ================= */
  const skyDay = G.texFrom(canvas(16, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#9fc6dc'); gr.addColorStop(1, '#eef3ea'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }));
  const skyNight = G.texFrom(canvas(256, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0e1838'); gr.addColorStop(1, '#253a66'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; for (let i = 0; i < 90; i++) { g.globalAlpha = rnd(.3, 1); g.fillRect(rnd(0, w), rnd(0, h * .7), 1.4, 1.4); } g.globalAlpha = 1; g.fillStyle = '#f6efd6'; g.beginPath(); g.arc(190, 60, 14, 0, 7); g.fill(); }));
  // 12-09：窗外改寫實照片（ref/gen/winview_gen_1 → a/view-day.webp；夜景由它調暗 view-night.webp）。舊的天空漸層＋樹叢條留著不顯示
  const viewDay = G.tex('view-day.webp'), viewNight = G.tex('view-night.webp');
  const skyM = new T.MeshBasicMaterial({ map: viewDay, fog: false });
  // 12-09 晚 使用者：轉個角度還是像平面 → 照片裡的景物在幾百公尺外，固定在 9 公尺會跟著走動位移、像海報。改成遠景跟著攝影機平移（等於放在很遠處：走動時幾乎不動、只有轉頭會換景）
  // 12-09 深夜 使用者：「窗外問題到底啥時要修、變醜、破圖」→ 平面跟著攝影機滑的作法斜看會露餡。改成真的遠景：
  // 34 公尺外一段圓柱內壁（鏡頭 far＝40），照片原本的視角（約 110°）照比例貼上，兩側用鏡像延伸到約 200°，房間任何角度斜看出去都不會看到邊
  {
    // 12-15 使用者：「窗戶外景看過去怎感覺本房間位置有點高」→ 原照片是從 6 公尺高拍的、橫向還被壓扁 1.5 倍。照片改成一樓看出去（koros-3d/tools/win_ground.py 重組，2048×1536，地平線在第 880 列），橫直同比例貼
    const R = 34, ARC = 1.92, EXT = 1.8, TH = ARC * EXT, PX = R * ARC / 2048, H = 1536 * PX, CY = 1.6 + (880 - 768) * PX;
    const geo = new T.CylinderGeometry(R, R, H, 96, 1, true, Math.PI - TH / 2, TH), uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, .5 - (uv.getX(i) - .5) * EXT);   // 從裡面看要左右翻；超出 0～1 的用鏡像重複
    [viewDay, viewNight].forEach(t => { t.wrapS = T.MirroredRepeatWrapping; t.needsUpdate = true; });
    const sky = new T.Mesh(geo, skyM); skyM.side = T.BackSide; sky.position.set(0, CY, 0); sky.frustumCulled = false; S.add(sky);
  }
  // 12-09 晚：拉近到 -3.4 雖然蓋住黑邊，但走動時景色跟著動、像海報（使用者：變平面）→ 放回遠處（窗外約 7 公尺）並放大到斜看也蓋得住   // 12-09：放 -6 時從房間斜角看出去會看到照片外的黑色，拉近才蓋得住
  const outDay = G.tex('out-day.webp'), outNight = G.tex('out-night.webp');
  const outM = new T.MeshBasicMaterial({ map: outDay, fog: false });
  plane(3.6, .8, outM, S, 0, 1.18, -3.0).visible = false;
  W.outside = { skyM, outM, skyDay: viewDay, skyNight: viewNight, outDay, outNight, _oldSky: [skyDay, skyNight] };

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
  reg(win, { id: 'window', name: '窗戶', verb: () => W.window.target ? '關窗' : '開窗', kind: 'use', use() { W.window.target = W.window.target ? 0 : 1; AU.play('creak', [0, 1.4, -1.95]); AU.setEnv({ windowOpen: !!W.window.target }); G.say(W.window.target ? 'windowOpen' : 'windowClose'); } });
  W.anim.push(dt => { const w = W.window; w.open += (w.target - w.open) * Math.min(1, dt * 2.2); w.sash.position.y = w.y0 + w.open * .48; });

  // 窗簾（12-09 深夜）：使用者選「及桌長、能拉上」、不要紅色。原本的算式窗簾（每格算摺）整段拿掉，
  // 改用 b7 在 Blender 布料模擬做的 models/curtain.glb：CurtainRod（桿、飾頭、托架）、PanelL/R（布）、RingsL/R（吊環），
  // 後四個各帶一個 morph「shut」：0＝收在窗邊、1＝拉上蓋住窗。W.curtains[*].open 仍是「開」的程度（燈光、env.js 照舊讀它）
  {
    const st = [{ open: 1, target: 1 }, { open: 1, target: 1 }];
    W.curtains = st;
    const cg = group(S, 0, 0, -RZ);
    const morphs = [], cloth = [], panels = [];
    G.node(cg, 'curtain', n => {
      ['PanelL', 'PanelR', 'RingsL', 'RingsR'].forEach(k => { const o = n[k]; if (!o) return;
        o.traverse(m => { if (!m.isMesh || !m.morphTargetInfluences) return; m.frustumCulled = false;   // 拉上時布會移到中線，原本的範圍球不準
          [].concat(m.material).forEach(mt => { mt.morphTargets = true; mt.morphNormals = !!(m.geometry.morphAttributes && m.geometry.morphAttributes.normal); mt.needsUpdate = true; });
          morphs.push(m); }); });
      ['PanelL', 'PanelR'].forEach(k => { if (n[k]) panels.push(n[k]); });
      ['PanelL', 'PanelR'].forEach(k => { const o = n[k]; if (o) o.traverse(m => { if (!m.isMesh) return; m.castShadow = false;   // 布不投影（會出現會動的方塊條紋）
        [].concat(m.material).forEach(mt => { mt.side = T.DoubleSide; if (mt.emissive) { mt.emissive.set(0xfff0d8); if (mt.map && !mt.emissiveMap) mt.emissiveMap = mt.map; mt.emissiveIntensity = 0; } cloth.push(mt); mt.needsUpdate = true; }); }); });
    });
    reg(cg, { name: '窗簾', verb: () => st[0].target ? '拉上窗簾' : '拉開窗簾', kind: 'use', use() { const t = st[0].target ? 0 : 1; st.forEach(k => k.target = t); AU.play('rustle', [0, 1.6, -1.9]); G.say(t ? 'curtainOpen' : 'curtainClose'); } });
    W.curtainUse = () => cg.userData.def && cg.userData.def.use();
    const c01 = x => x < 0 ? 0 : x > 1 ? 1 : x;
    W.anim.push(dt => {
      st.forEach(c => { c.open += (c.target - c.open) * Math.min(1, dt * 2.2); });
      const o = st[0].open, e = o * o * (3 - 2 * o), sh = 1 - e;
      for (let i = 0; i < morphs.length; i++) morphs[i].morphTargetInfluences[0] = sh;
      // 12-10 使用者：「窗簾拉起來時變短 超詭異」→ 原本拉上時把布收短四分之一（下襬 .79→1.15，為了不穿過桌上的東西），連窗戶下緣都蓋不住。
      // 改成長度固定：開、關都一樣長，下襬離桌面約 7 公分（k 固定 .97，桿下 2.19 為準；原長會垂到桌面、壓進信封和報紙）。
      // 拉上時整片以桿為軸往房內斜 1.2 度（下襬約前移 3 公分）：布的摺谷才不會切進窗台前緣（窗台凸出牆面 16 公分、布最深處 14.6 公分）。
      // 布拉上時佔 z -1.83～-1.70、高度 .83 以上：收音機和相框在布後面，筆筒、筆電、檯燈在布前面，報紙和信封在下襬底下。這一帶的東西要挪位置先對這組數字
      { const top = 2.19, rz = .19, k = .97, a = -.021 * sh, ca = Math.cos(a), sa = Math.sin(a);
        for (let i = 0; i < panels.length; i++) { const p = panels[i]; p.scale.y = k; p.rotation.x = a; p.position.y = top - (k * top * ca - rz * sa); p.position.z = rz - (k * top * sa + rz * ca); } }
      // 白天拉上時布透一點光（取代原本算式窗簾的 uGlow）
      const L = W.lights, day = L ? c01(L.sun.intensity / (2.1 * (.25 + .75 * o))) : 0, gl = .05 * Math.sqrt(day) * sh;   // 自發光不吃頂點色（摺谷陰影），開太強摺痕會變平
      for (let i = 0; i < cloth.length; i++) cloth[i].emissiveIntensity = gl;
    });
  }

  /* ================= 燈光 ================= */
  const hemi = new T.HemisphereLight(0xfff3df, 0x8a7662, .62); S.add(hemi);
  const sun = new T.DirectionalLight(0xffefd2, 2.1); sun.position.set(-1.4, 4.6, -6.5); sun.target.position.set(.15, .7, -1.2); S.add(sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -4.0, right: 4.0, top: 4.0, bottom: -4.0, near: 2, far: 15 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .02;   /* 12-11 v4 協調：陰影範圍放大後每格 4 公釐，太陽斜掃壁爐檯正面時出現規則白點（shadow acne）→ 沿法線退 2 公分 */   /* 12-11 v4：左牆外推到 -2.9 後，±3.2 的影子範圍蓋不到左邊壁龕 → 那段牆沒有窗牆擋、被太陽直接照白；放大到 ±4 */ sun.shadow.normalBias = .02; S.add(sun);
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
  const pLight = new T.PointLight(0xffd9a0, 0, 7, 1.6); pLight.position.set(0, -.58, 0); pLight.castShadow = true; pLight.shadow.mapSize.set(1024, 1024); pLight.shadow.radius = 3; pLight.shadow.bias = -.002; pLight.shadow.normalBias = .03; pend.add(pLight);   // 12-11 v4：1 公分在 v3 截圖裡還看得到弧紋（光幾乎平行掠過胸牆側面，越斜越要退）→ 3 公分；12-11 v3：胸牆轉角那面（吊燈的光斜斜掠過）晚上有一圈圈淺色弧紋像木紋＝影子自己打到自己 → 沿法線退 1 公分
  W.pendant = { on: false, k: 0, light: pLight, bulb: pBulbM };
  /* 12-11 晚 協調：燈罩是素白圓筒 → 亞麻布燈罩。模型的支架、內襯不動；外層布面換成自己的圓筒（貼圖座標自己定）：
     本色亞麻、經緯紋、粗節紗、背後一道接縫；上下各一圈棉織帶滾邊（包過邊緣）；開燈時布面透出暖光——中段最亮、往上下淡，粗節紗和接縫擋光所以是暗的 */
  const pendShade = n => {
    const so = n.ShadeOuter; if (!so || !so.isMesh) return;
    const R = .1892, H = .279, GK = HI2 ? 2 : 1, TW = 1024, TH = 256;
    const slub = []; for (let i = 0; i < 380; i++) slub.push([rnd(0, TW), 2 * Math.floor(rnd(1, TH / 2 - 1)) + .5, i % 9 ? rnd(4, 20) : rnd(20, 48), rnd(.8, 1.7)]);       // 粗節紗（緯線上一段段變粗）
    const vsl = []; for (let i = 0; i < 150; i++) vsl.push([2 * Math.floor(rnd(1, TW / 2 - 1)), rnd(0, TH), rnd(8, 40)]);                        // 經線上的少一點
    const colT = G.texFrom(canvas(TW * GK, TH * GK, g => { g.scale(GK, GK); g.fillStyle = '#d9ccb0'; g.fillRect(0, 0, TW, TH);
      for (let i = 0; i < 70; i++) { const x = rnd(0, TW), y = rnd(0, TH), r = rnd(30, 120), gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${rnd(0, 1) > .5 ? '236,226,202' : '190,174,140'},${rnd(.05, .12)})`); gr.addColorStop(1, 'rgba(210,196,166,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
      for (let y = 0; y < TH; y += 2) { let x = 0; while (x < TW) { const l = rnd(24, 150); g.fillStyle = `rgba(248,240,220,${rnd(.06, .2)})`; g.fillRect(x, y, l, 1); g.fillStyle = `rgba(84,66,36,${rnd(.05, .14)})`; g.fillRect(x, y + 1, l, 1); x += l; } }   // 緯線：一條亮、縫隙暗
      for (let x = 0; x < TW; x += 2) { let y = 0; while (y < TH) { const l = rnd(16, 80); g.fillStyle = `rgba(84,66,36,${rnd(.03, .11)})`; g.fillRect(x + 1, y, 1, l); y += l; } }                                                                           // 經線的縫隙
      slub.forEach(([x, y, l, t]) => { g.fillStyle = 'rgba(70,54,28,.16)'; g.beginPath(); g.ellipse(x + l / 2, y + .6, l / 2, t / 2, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(250,243,224,.36)'; g.beginPath(); g.ellipse(x + l / 2, y, l / 2, t / 2, 0, 0, 7); g.fill(); });
      vsl.forEach(([x, y, l]) => { g.fillStyle = 'rgba(246,238,216,.26)'; g.beginPath(); g.ellipse(x, y + l / 2, .7, l / 2, 0, 0, 7); g.fill(); });
      g.fillStyle = 'rgba(70,54,28,.3)'; g.fillRect(9, 0, 1, TH); g.fillStyle = 'rgba(250,243,224,.22)'; g.fillRect(0, 0, 9, TH); }));                                                                                                                  // 接縫：布頭疊過去 1 公分
    const emT = G.texFrom(canvas(TW, TH, g => { const gr = g.createLinearGradient(0, 0, 0, TH); gr.addColorStop(0, '#8a6030'); gr.addColorStop(.18, '#c99552'); gr.addColorStop(.5, '#f6c27a'); gr.addColorStop(.82, '#c99552'); gr.addColorStop(1, '#8a6030'); g.fillStyle = gr; g.fillRect(0, 0, TW, TH);
      for (let y = 0; y < TH; y += 2) { let x = 0; while (x < TW) { const l = rnd(24, 150); g.fillStyle = `rgba(40,22,4,${rnd(.04, .2)})`; g.fillRect(x, y, l, 1); x += l; } }
      for (let x = 0; x < TW; x += 2) { let y = 0; while (y < TH) { const l = rnd(16, 80); g.fillStyle = `rgba(40,22,4,${rnd(.03, .16)})`; g.fillRect(x, y, 1, l); y += l; } }
      slub.forEach(([x, y, l, t]) => { g.fillStyle = 'rgba(40,22,4,.36)'; g.beginPath(); g.ellipse(x + l / 2, y, l / 2, t / 2 + .3, 0, 0, 7); g.fill(); }); vsl.forEach(([x, y, l]) => { g.fillStyle = 'rgba(40,22,4,.28)'; g.beginPath(); g.ellipse(x, y + l / 2, .8, l / 2, 0, 0, 7); g.fill(); });
      g.fillStyle = 'rgba(40,22,4,.5)'; g.fillRect(0, 0, 10, TH); }));
    colT.wrapS = emT.wrapS = T.RepeatWrapping;
    const shM = M(0xffffff, { map: colT, bumpMap: colT, bumpScale: .0004, roughness: .93, emissive: 0xffffff, emissiveMap: emT, emissiveIntensity: 0 });
    const geo = new T.CylinderGeometry(R, R, H, 96, 1, true, Math.PI); geo.translate(0, H / 2, 0);                                                 // 接縫朝窗那面牆
    so.geometry.dispose(); so.geometry = geo; so.material = shM;
    const tapeT = G.texFrom(canvas(8, 4, g => { g.fillStyle = '#fff'; g.fillRect(0, 0, 8, 4); g.fillStyle = '#cdcdcd'; g.fillRect(5, 0, 3, 4); })); tapeT.wrapS = tapeT.wrapT = T.RepeatWrapping; tapeT.repeat.set(600, 1);
    const tapeM = M(0x9a8256, { map: tapeT, bumpMap: tapeT, bumpScale: .0003, roughness: .86, side: T.DoubleSide });
    [[n.ShadeTrimBottom, 1], [n.ShadeTrimTop, -1]].forEach(([t, s]) => { if (!t || !t.isMesh) return; t.geometry.dispose();
      t.geometry = new T.LatheGeometry([[R - .0042, .008], [R - .0046, .0015], [R - .003, -.0014], [R, -.0022], [R + .0019, -.001], [R + .0024, .003], [R + .0022, .0125], [R + .0009, .014]].map(p => new T.Vector2(p[0], p[1] * s)), 96); t.material = tapeM; });
    W.anim.push(() => { shM.emissiveIntensity = W.pendant.k * .95; });
  };
  /* 燈泡（12-11 晚 協調）：模型的燈泡跟黑色燈座是同一塊網格、同一張深色貼圖，開燈從下面看是一顆黑的 → 外面套一顆霧面玻璃燈泡（梨形，包住原本那顆）；開燈整顆發亮 */
  const pendBulb = n => {
    const body = n.PendantBody; if (!body || !body.parent) return;
    const bm = M(0xe8e1d2, { roughness: .38, emissive: 0xffdca8, emissiveIntensity: 0 });
    const g = new T.LatheGeometry([[0, -.608], [.012, -.6075], [.023, -.603], [.0335, -.594], [.0415, -.58], [.0455, -.561], [.0465, -.545], [.0455, -.525], [.0425, -.502], [.0395, -.482], [.0355, -.463], [.0295, -.45], [.021, -.443]].map(p => new T.Vector2(p[0], p[1])), 32);
    const q = new T.Mesh(g, bm); q.castShadow = false; q.receiveShadow = false; body.parent.add(q); if (n.Bulb001) n.Bulb001.visible = false;
    W.anim.push(() => { bm.emissiveIntensity = W.pendant.k * 1.5; });
  };
  G.node(pend, 'pendant_lamp', n => { const b = n.Bulb || n.Shade; if (b) { b.add(pLight); pLight.position.set(0, -.03, 0); } if (n.Bulb && n.Bulb.isMesh) { n.Bulb.material = pBulbM; n.Bulb.castShadow = false; } pendShade(n); pendBulb(n); });
  // 12-09：開關移到門框旁約 13 公分（x .68，伸手就到）；吊燈本身也能開關，兩個共用 W.pendant.on
  const sw = G.node(group(S, .68, 1.25, RZ - .01, Math.PI), 'light_switch');
  // 12-11 精修：原本是一塊圓角方塊加一顆小黑方塊 → 老式黃銅撥桿開關：倒角銅面板（直向拉絲、邊緣和螺絲周圍氧化發暗、撥桿旁被手磨亮）、兩顆一字螺絲、車出來的銅座、圓頭撥桿
  const tog = group(sw, 0, 0, -.001);
  { const swT = G.texFrom(canvas(128, 192, (g, w, h) => { g.fillStyle = '#b58d4a'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 460; i++) { const x = rnd(0, w); g.strokeStyle = `rgba(${rnd(0, 1) > .5 ? '255,236,180' : '110,80,34'},${rnd(.015, .045)})`; g.lineWidth = rnd(.3, .7); g.beginPath(); g.moveTo(x, rnd(-20, h)); g.lineTo(x + rnd(-1, 1), rnd(0, h + 20)); g.stroke(); }
      const eg = g.createRadialGradient(w / 2, h / 2, w * .3, w / 2, h / 2, h * .62); eg.addColorStop(0, 'rgba(60,40,14,0)'); eg.addColorStop(1, 'rgba(60,40,14,.45)'); g.fillStyle = eg; g.fillRect(0, 0, w, h);
      [[w / 2, 22], [w / 2, h - 22]].forEach(([x, y]) => { const sg = g.createRadialGradient(x, y, 5, x, y, 17); sg.addColorStop(0, 'rgba(50,34,12,.42)'); sg.addColorStop(1, 'rgba(50,34,12,0)'); g.fillStyle = sg; g.fillRect(x - 17, y - 17, 34, 34); });
      const pg = g.createRadialGradient(w / 2, h / 2, 12, w / 2, h / 2, 36); pg.addColorStop(0, 'rgba(255,232,170,.32)'); pg.addColorStop(1, 'rgba(255,232,170,0)'); g.fillStyle = pg; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(48,34,14,${rnd(.05, .16)})`; g.beginPath(); g.arc(rnd(0, w), rnd(0, h), rnd(.4, 1.3), 0, 7); g.fill(); } }));
    const plateM = M(0xffffff, { map: swT, metalness: .9, roughness: .34 }), polM = M(0xb98a3c, { metalness: .85, roughness: .3 }), sh = m => { m.castShadow = m.receiveShadow = true; return m; };
    const PW = .076, PH = .118, pr = .007, ps = new T.Shape(); ps.moveTo(-PW / 2 + pr, -PH / 2); ps.lineTo(PW / 2 - pr, -PH / 2); ps.quadraticCurveTo(PW / 2, -PH / 2, PW / 2, -PH / 2 + pr); ps.lineTo(PW / 2, PH / 2 - pr); ps.quadraticCurveTo(PW / 2, PH / 2, PW / 2 - pr, PH / 2); ps.lineTo(-PW / 2 + pr, PH / 2); ps.quadraticCurveTo(-PW / 2, PH / 2, -PW / 2, PH / 2 - pr); ps.lineTo(-PW / 2, -PH / 2 + pr); ps.quadraticCurveTo(-PW / 2, -PH / 2, -PW / 2 + pr, -PH / 2);
    const pg = new T.ExtrudeGeometry(ps, { depth: .0028, bevelEnabled: true, bevelThickness: .0016, bevelSize: .0018, bevelOffset: -.0018, bevelSegments: 3, curveSegments: 6 }), pu = pg.attributes.uv, pp = pg.attributes.position;
    for (let i = 0; i < pu.count; i++) pu.setXY(i, pp.getX(i) / PW + .5, pp.getY(i) / PH + .5);
    const plate = sh(new T.Mesh(pg, plateM)); plate.position.z = -.0084; sw.add(plate);
    [[.046, .5], [-.046, -.9]].forEach(([y, a]) => { const s = sh(new T.Mesh(new T.CylinderGeometry(.0042, .0046, .0016, 20), polM)); s.rotation.x = Math.PI / 2; s.position.set(0, y, -.0034); sw.add(s);
      const sl = new T.Mesh(new T.BoxGeometry(.0076, .0009, .0007), M(0x2a1f10, { roughness: .7 })); sl.position.set(0, y, -.0026); sl.rotation.z = a; sw.add(sl); });
    const collar = sh(new T.Mesh(new T.LatheGeometry([[.0128, 0], [.0128, .0018], [.0108, .0036], [.0088, .0042], [.0088, .0062], [.0062, .0068], [0, .0068]].map(p => new T.Vector2(p[0], p[1])), 32), polM)); collar.rotation.x = Math.PI / 2; collar.position.z = -.004; sw.add(collar);
    const lever = sh(new T.Mesh(new T.LatheGeometry([[.0032, 0], [.0035, .008], [.0044, .0165], [.005, .0195], [.0044, .0222], [.0024, .0238], [0, .0242]].map(p => new T.Vector2(p[0], p[1])), 20), polM)); lever.rotation.x = Math.PI / 2; tog.add(lever); }
  W.pendant.set = on => { W.pendant.on = !!on; tog.rotation.x = on ? -.35 : .35; };   // env.js 天黑時自動開（使用者 12-09：晚上預設把燈開著）
  const pendToggle = at => { W.pendant.set(!W.pendant.on); AU.play('switch', at); if (W.pendant.on) G.say('pendantOn'); };
  reg(sw, { id: 'switch', zone: 'door', name: '電燈開關', verb: () => W.pendant.on ? '關燈' : '開燈', kind: 'use', use() { pendToggle([.68, 1.15, 1.95]); } });
  reg(pend, { id: 'pendant', zone: 'center', name: '吊燈', verb: () => W.pendant.on ? '關燈' : '開燈', kind: 'use', use() { pendToggle([0, 2.2, .2]); } });
  tog.rotation.x = .35;

  /* ================= 門 ================= */
  const door = G.node(group(S, 1.3, 0, RZ, Math.PI), 'door');
  const doorM = M(0xffffff, { map: woodTex, roughness: .55, color: 0xb59a80 });
  box(.98, 2.12, .05, frameM, door, 0, 1.06, .01);
  rbox(.86, 2.04, .045, .01, doorM, door, 0, 1.02, .025);
  [[.55, 1.35], [.55, .55]].forEach(([h, y]) => rbox(.66, h * .9, .012, .006, doorM, door, 0, y, .052));
  const knob = ball(.03, brass, door, -.33, 1.0, .07);
  // 12-10：門外那張連結卡整個拿掉（連結在名片和筆電上）；門只剩轉門把的聲音。G.linksHtml 留給名片和選單底部用
  G.linksHtml = () => (C.links || []).filter(l => l && l.href).map(l => `<p><a href="${esc(l.href)}" target="_blank" rel="noopener">${esc(l.t || l.href)} ↗</a></p>`).join('');
  reg(door, { id: 'door', zone: 'door', name: '門', verb: '轉轉門把', kind: 'use', use() { AU.play('click', [1.3, 1.0, 1.95]); } });

  /* ================= 地毯 ================= */
  const rugTex = G.texFrom(canvas(1024, 700, (g, w, h) => {
    g.fillStyle = '#5a2a22'; g.fillRect(0, 0, w, h);
    const band = (m, t, c) => { g.strokeStyle = c; g.lineWidth = t; g.strokeRect(m, m, w - m * 2, h - m * 2); };
    band(26, 30, '#232a35'); band(50, 5, '#a8966f'); band(70, 2, '#a8966f'); band(110, 14, '#4a221c');
    g.fillStyle = '#a8966f'; for (let x = 150; x < w - 140; x += 44) for (let y = 150; y < h - 140; y += 44) { if (((x - 150) / 44 + (y - 150) / 44) % 2 < 1) { g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.globalAlpha = .22; g.fillRect(-4, -4, 8, 8); g.restore(); } }
    g.globalAlpha = 1; const id = g.getImageData(0, 0, w, h), d = id.data;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, n = (y % 3 === 0 ? -14 : 0) + (x % 2 ? 5 : -5) + rnd(-10, 10); d[i] += n; d[i + 1] += n * .9; d[i + 2] += n * .8; }
    g.putImageData(id, 0, 0);
  }));
  // 12-09：精修會話畫的整張地毯（rug.webp 2048×1400 對 1.9×1.3 公尺、rug-n 毛絨法線）；沒有圖時退回上面的程式畫
  const rugReal = G.hasImg('rug.webp');
  const rugMat = rugReal ? M(0xffffff, { map: G.tex('rug.webp'), roughness: 1 }) : M(0xffffff, { map: rugTex, roughness: 1 });
  if (rugReal && G.hasImg('rug-n.webp')) { const n = G.thinTex(G.tex('rug-n.webp'), 'RG'); n.encoding = T.LinearEncoding; rugMat.normalMap = n; rugMat.normalScale = new T.Vector2(.8, .8); }
  const rugG = G.node(group(S, 0, 0, -.55), 'rug');
  // 上面一片貼整張圖，側面用包邊的深紅（rbox 每一面都貼整張圖，側邊會拉成條紋）
  const rugEdgeM = M(0x220b09, { roughness: 1 });   // 12-14：原本 0x4a1c18 畫出來偏粉紅 → 壓成深紅褐
  rugMat.userData.envK = rugEdgeM.userData.envK = .15;   // 布料不該映出窗戶：環境反射壓低（否則斜看地毯會出現一塊亮的方形窗影）
  const rug = rbox(1.9, .014, 1.3, .006, rugEdgeM, rugG, 0, .007, 0); rug.castShadow = false;
  // 12-11 v3：上面那片原本只比墊子頂面（.014）高 0.2 公釐；手機若是 16 位元深度，3 公尺外只分得出約 4.6 公釐 → 抬到 1.2 公釐，不跟墊子搶
  const rugTop = plane(1.9, 1.3, rugMat, rugG, 0, .0152, 0); rugTop.rotation.x = -Math.PI / 2; rugTop.castShadow = false; rugTop.receiveShadow = true;
  if (rugReal) {   // 兩個短邊的流蘇
    // 12-14：原本每邊 70 根直挺挺的白圓棍，近看像一排牙籤 → 經線頭每 8 公釐收成一束、根部一個結，每束散出幾股毛線，平躺在地上、微微彎、長短方向不齊，根部壓在毯子底下比較暗；整片合成一個網格（一次畫完）
    const P = [], C = [], I = [], NS = G.LOW ? 4 : 7, SEG = 4; let s0 = 9041; const R = () => (s0 = (Math.imul(s0, 1664525) + 1013904223) >>> 0) / 4294967296;
    const strip = (sd, z, a, cv, L, hw, y0, tn, d0, seg) => { const base = P.length / 3;
      for (let k = 0; k <= seg; k++) { const t = k / seg, d = d0 + t * L, an = a + cv * t * .6, ax = Math.cos(an), az = Math.sin(an), px = sd * (.946 + d * ax), pz = z + d * az, py = y0 * (1 - t) * (1 - t) + .0012 + (k & 1) * .0005, w = hw * (1 - .35 * t), sh = tn * (.5 + .5 * Math.min(1, t * 2.2));
        P.push(px - az * w, py, pz + sd * ax * w, px + az * w, py, pz - sd * ax * w); C.push(.5 * sh, .43 * sh, .3 * sh, .5 * sh, .43 * sh, .3 * sh); }
      for (let k = 0; k < seg; k++) { const q = base + k * 2; I.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); } };
    [-1, 1].forEach(sd => { for (let z = -.63; z < .63; z += .0074 + R() * .0014) { const L0 = .05 + R() * .016, a0 = (R() - .5) * .34, tone = .8 + R() * .2;
      for (let j = 0; j < NS; j++) strip(sd, z, a0 + (j / (NS - 1) - .5) * .3 + (R() - .5) * .1, (R() - .5) * .7, L0 * (.78 + R() * .26), .0007 + R() * .0004, .006 + j * .0002, tone * (.86 + R() * .14), .004, SEG);
      strip(sd, z, a0, 0, .008, .0019, .0085, tone * .92, -.001, 1); } });                                                                                   // 結
    const fg = new T.BufferGeometry(); fg.setAttribute('position', new T.Float32BufferAttribute(P, 3)); fg.setAttribute('color', new T.Float32BufferAttribute(C, 3)); fg.setIndex(I); fg.computeVertexNormals();
    const fm = M(0xffffff, { vertexColors: true, roughness: 1, side: T.DoubleSide }); fm.userData.envK = .15;
    const fr = new T.Mesh(fg, fm); fr.castShadow = false; fr.receiveShadow = true; rugG.add(fr);
  }
  reg(rugG, { id: 'rug', zone: 'center', name: '地毯', verb: '掀起一角', kind: 'use', use() { AU.play('rustle', [0, .2, -.5]); G.sayText('底下的地板顏色比較淺。'); } });

  /* ================= 書桌 ================= */
  const desk = G.node(group(S, 0, 0, -1.565), 'desk');
  rbox(1.62, .05, .84, .012, woodM, desk, 0, TOPY - .025, 0);
  [[-.76, -.37], [.76, -.37], [-.76, .37], [.76, .37]].forEach(([x, z]) => rbox(.055, TOPY - .05, .055, .01, woodM, desk, x, (TOPY - .05) / 2, z));
  box(1.5, .11, .02, woodM, desk, 0, TOPY - .11, .395);
  box(1.5, .11, .02, woodM, desk, 0, TOPY - .11, -.395);
  box(.02, .11, .76, woodM, desk, -.75, TOPY - .11, 0); box(.02, .11, .76, woodM, desk, .75, TOPY - .11, 0);
  G.col(-.82, -2, .82, -1.13);
  // 12-09：書桌本身只能檢視；先登記（抽屜、桌上的東西之後各自登記，會蓋過去），桌面也順便擋住射線，不會選到桌子底下的東西
  reg(desk, { id: 'desk', zone: 'desk', name: '書桌', verb: '檢視', kind: 'view' });
  // 抽屜
  const drawer = group(desk, 0, TOPY - .11, .33);
  rbox(.6, .095, .025, .006, darkWoodM, drawer, 0, 0, .08);
  ball(.016, brass, drawer, 0, 0, .1);
  box(.56, .07, .015, woodM, drawer, 0, -.005, -.32); box(.015, .07, .4, woodM, drawer, -.28, -.005, -.12); box(.015, .07, .4, woodM, drawer, .28, -.005, -.12);
  box(.56, .01, .4, woodM, drawer, 0, -.04, -.12);
  W.drawer = { open: 0, target: 0 };
  G.node(drawer, 'drawer');
  reg(drawer, { id: 'drawer', part: 1, zone: 'desk', name: '抽屜', verb: () => W.drawer.target ? '關上' : '打開', kind: 'use', use() { W.drawer.target = W.drawer.target ? 0 : 1; AU.play('slide', [0, .6, -1.2], !!W.drawer.target); if (W.drawer.target) G.say('drawer', { once: 1 }); } });
  W.anim.push(dt => { const d = W.drawer; d.open += (d.target - d.open) * Math.min(1, dt * 4); drawer.position.z = .33 + d.open * .3;
    // 12-11 晚 效能：抽屜關著時，裡面的東西（五十幾塊）不畫；一拉開就畫。剛進房間頭五秒照畫（讓貼圖先傳好，第一次拉開才不會頓）
    const shut = d.target === 0 && d.open < .004 && (dShown += dt) > 5; if (d.open > .004) dShown = 5;
    dHid.forEach(c => { if (!shut || c.parent !== drawer) { c.visible = true; dHid.delete(c); } });
    if (shut) drawer.children.forEach(c => { if (c.visible && !c.userData.glb && !dShell.has(c)) { c.visible = false; dHid.add(c); } }); });
  const dShell = new Set(drawer.children), dHid = new Set(); let dShown = 0;   // dShell＝抽屜本身（面板、箱子），不藏
  // 抽屜裡（12-10 使用者：「抽屜有穿模問題」「裡面太雜太亂沒啥意義、建模也沒建好，可以有個佔面積的東西當填充（如一大疊文件），剩下再擺些小物件」）
  // 原本十幾件雜物散一地，而且是照程式畫的抽屜尺寸擺的：換成模型後前板內側往後了 4 公分、絨布面高了 1.5 公釐，
  // 放大鏡、零錢、鑰匙穿過前板，鉛筆、收據穿過側板，薄的東西陷進底板。
  // → 重整成：左邊一大疊麻繩捆著的打字稿（填充，算抽屜的一部分、不能拿），上面壓著放大鏡；右邊絨布上只有一枝鉛筆、名片、備用鑰匙、色帶鐵盒。
  // 位置一律用抽屜模型量出來的內部尺寸（DIN，抽屜自己的座標）；每件有沒有超出用量測腳本逐件檢查
  const DIN = { x: .276, z0: -.309, z1: .0287, fl: -.0335 };   // 左右內側 ±27.6 公分、後板內側、前板內側、絨布面高度
  const dKeep = o => { o.userData.keep = true; return o; };     // keep：抽屜模型載入後不要被當成程式替身藏起來
  const DOCH = .0297;                                           // 那疊稿紙的高度
  {
    const FL = DIN.fl, sh = o => { o.castShadow = o.receiveShadow = true; return o; }, tex = (w, h, f) => G.texFrom(canvas(w, h, f));
    // 12-11 協調：從坐著的人看字是橫躺的（字頭朝左）→ 整疊轉成直的、字頭朝桌子裡面，往左後靠（深 28.5＋繩子共 31 公分，抽屜內深 33.8 公分放得下）
    // ---- 一疊打字稿：長邊朝前後。三落紙各歪一點、中間夾兩個卷宗夾（一個露出標籤耳），最上面一張右前角翹起來，十字捆麻繩 ----
    const PW = .205, PL = .285, docs = dKeep(group(drawer, -.140, FL, -.140, -Math.PI / 2 + .025));
    // 12-11 紙質精修：紙邊原本是一張 8×64 的橫條紋圖、頂面純色 → 紙邊跟書口共用同一個材質（一張張紙的線＋起伏，G.bookPagesMat），頂面壓一點亮度（太陽直射時不要白成一片）
    const pgM = G.bookPagesMat('#ece5d2'), paperM = M(0xd8d2c3, { roughness: .95 }), ppN = G.paperNormal ? G.paperNormal() : null;
    const chunk = (h, y, ry, dx, dz) => { const o = sh(new T.Mesh(G.bookMerge([G.bookBox(PL, h, PW, 0, 0, 0, [0, 0, 1, 1, 0, 0])]), [pgM, paperM])); o.position.set(dx, y + h / 2, dz); o.rotation.y = ry; docs.add(o); };
    const folder = (y, col, tab) => { const W2 = PL / 2 + .009, D2 = PW / 2 + .009, s = new T.Shape(); s.moveTo(-W2, D2); s.lineTo(W2, D2); s.lineTo(W2, -D2);
      if (tab) { s.lineTo(.100, -D2); s.lineTo(.096, -D2 - .011); s.lineTo(.036, -D2 - .011); s.lineTo(.032, -D2); }
      s.lineTo(-W2, -D2); s.closePath(); const g = new T.ExtrudeGeometry(s, { depth: .0012, bevelEnabled: false }); g.rotateX(-Math.PI / 2);
      const o = sh(new T.Mesh(g, M(col, { roughness: .9 }))); o.position.y = y; docs.add(o); };
    folder(0, 0xb8935a, false); chunk(.012, .0012, .010, 0, 0); folder(.0132, 0x7d8f7a, true); chunk(.009, .0144, -.014, .002, -.0015); chunk(.006, .0234, .02, -.0015, .002);
    // 最上面那張：打字機打的稿，右前角翹起。12-11：字原本每個是一塊小方塊，近看像一排虛線 → 每格畫成字母的樣子（一根豎筆＋上下兩道短橫，有的往上出頭、有的往下拖尾，墨色深淺不一），遠看是打字、近看讀不出內容（不寫真的字）
    const typed = tex(512, 712, (c, w, h) => { G.paperFill(c, w, h, '#efe9da'); let s = 9173; const rn = () => (s = (s * 16807) % 2147483647) / 2147483647; c.fillStyle = '#26231f';
      const ch = (x, y) => { const t = rn(), a = .5 + rn() * .42, by = y + (rn() < .12 ? .6 : 0); c.globalAlpha = a;
        if (t < .16) { c.fillRect(x + 1.9, by - (rn() < .5 ? 2.6 : 0), 1.1, 6.4 + (rn() < .5 ? 0 : 0)); if (rn() < .5) c.fillRect(x + 1.1, by + 5.6, 2.8, .9); return; }   // i、l 這類窄字
        const up = t < .38, dn = !up && t < .5, lx = rn() < .5 ? x + .5 : x + 3.5;                                                                                      // 出頭的（b d h k t）、拖尾的（g p q y）
        c.fillRect(lx, by - (up ? 2.8 : 0), 1.05, 6.4 + (up ? 2.8 : 0) + (dn ? 2.4 : 0));
        if (rn() < .85) c.fillRect(x + .8, by, 3.6, .95); if (rn() < .8) c.fillRect(x + .8, by + 5.5, 3.6, .95); if (rn() < .45) c.fillRect(x + .8, by + 2.7, 3.4, .85);
        if (rn() < .6) c.fillRect(lx > x + 2 ? x + .5 : x + 3.6, by + (rn() < .4 ? 2.7 : 0), 1, rn() < .5 ? 6.4 : 3.6); };
      const word = (x, y, n) => { for (let k = 0; k < n; k++) ch(x + k * 6.4, y); return x + n * 6.4; };
      let y = 86; [[14], [8, 5]].forEach(ws => { let x = (w - (ws.reduce((a, b) => a + b + 1, -1)) * 6.4) / 2; ws.forEach(n => { x = word(x, y, n) + 6.4; }); y += 22; });
      y += 30;
      for (let p = 0; p < 7 && y < h - 70; p++) { const lines = 3 + (rn() * 5 | 0); for (let l = 0; l < lines && y < h - 70; l++) { let x = 58 + (l === 0 ? 32 : 0); const end = l === lines - 1 ? 58 + (w - 116) * (.3 + rn() * .5) : w - 58 - rn() * 26; for (;;) { const n = 2 + (rn() * 8 | 0); if (x + n * 6.4 > end) break; x = word(x, y, n) + 6.4; } y += 19; } y += 12; }
      word(w / 2 - 6, h - 44, 2); c.globalAlpha = 1; });
    // 稿紙頂上幾張沒對齊的散頁（各歪一點、錯開兩三公釐），紙邊才看得出是一張一張的；不投影子（影子落在 0.15 公釐外會變成黑線）
    const shM = [0xd6d0c1, 0xdad5c8, 0xd3cdbd].map(cl => { const m = M(cl, { roughness: .95 }); if (ppN) { m.normalMap = ppN; m.normalScale.set(.3, .3); } return m; });
    [[.022, .0028, -.0022], [-.03, -.003, .0016], [.008, .0015, .003]].forEach(([ry, dx, dz], i) => { const o = plane(PL, PW, shM[i], docs, dx, DOCH + .00015 * (i + 1), dz); o.rotation.set(-Math.PI / 2, 0, ry); o.receiveShadow = true; });
    { const g = new T.PlaneGeometry(PW, PL, 10, 14); g.rotateX(-Math.PI / 2); const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const k = Math.max(0, p.getX(i) / (PW / 2) + p.getZ(i) / (PL / 2) - 1.3); p.setY(i, .03 * k * k); }
      g.computeVertexNormals(); const tm = M(0xe4e4e4, { map: typed, roughness: .92, side: T.DoubleSide }); if (ppN) { tm.normalMap = ppN; tm.normalScale.set(.3, .3); }
      const o = sh(new T.Mesh(g, tm)); o.position.y = DOCH + .0006; o.rotation.y = Math.PI / 2 + .035; docs.add(o); }
    // 麻繩：短邊、長邊各繞一圈，交叉的地方打一個結，兩條繩頭散在紙上
    const twM = M(0x9c7f4e, { roughness: 1 }), XA = .03, ZB = -.035, HT = DOCH + .0012;
    twM.color.convertSRGBToLinear();   // 12-14：原本被當線性值畫成近白色，像橡皮筋
    const ring = (half, to) => { const r = .0035, q = [], arc = (cx, cy, a0) => { for (let k = 0; k <= 3; k++) { const a = a0 + k * Math.PI / 6; q.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } };
      arc(half - r, r, -Math.PI / 2); q.push([half, HT / 2]); arc(half - r, HT - r, 0); q.push([half / 2, HT], [0, HT], [-half / 2, HT]); arc(-half + r, HT - r, Math.PI / 2); q.push([-half, HT / 2]); arc(-half + r, r, Math.PI); q.push([-half / 2, 0], [0, 0], [half / 2, 0]);
      docs.add(sh(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(q.map(([u, v]) => to(u, v + .0009)), true, 'catmullrom', .2), 120, .0011, 6, true), twM))); };
    ring(PW / 2 + .0105, (u, v) => new T.Vector3(XA, v, u)); ring(PL / 2 + .0105, (u, v) => new T.Vector3(u, v, ZB));
    { const kn = sh(new T.Mesh(new T.TorusKnotGeometry(.003, .001, 40, 6, 2, 3), twM)); kn.position.set(XA, HT + .002, ZB); kn.rotation.x = Math.PI / 2; docs.add(kn);
      [[1, .5], [-1, -.3]].forEach(([sx, sz]) => { const c = new T.CatmullRomCurve3([[0, .002, 0], [.008 * sx, .0025, .005 * sz], [.02 * sx, .0006, .013 * sz], [.031 * sx, .0002, .011 * sz]].map(([x, y, z]) => new T.Vector3(XA + x, HT + y - .0002, ZB + z)));
        docs.add(sh(new T.Mesh(new T.TubeGeometry(c, 16, .001, 6, false), twM))); }); }
    // ---- 一枝黃鉛筆：六角桿、削過的筆尖、金屬箍、橡皮擦頭；靠著那疊稿紙的右邊 ----
    W.dwPen = dKeep(group(drawer, .003, FL + .0038, -.100, Math.PI / 2 - .12));   // 12-14：原本在這裡用素色圓柱拼，顏色洗成奶油色 → 只留位置，筆在下面「鉛筆 + 筆筒」那段用 makePencil 做（跟書桌那幾支同一套）
    // ---- 能拿起來看的小物（id drawer.*，說明在 viewtext.js） ----
    const at = (p, x, y, z, ry = 0, rx = 0, rz = 0) => { const g = dKeep(group(p, x, y, z, ry)); g.rotation.x = rx; g.rotation.z = rz; return g; };
    const item = (id, name, x, y, z, ry, s = 1.6) => { const g = dKeep(group(drawer, x, y, z, ry)); g.userData.drawerItem = { id, name, s }; return g; };
    const DI = [];
    // 色帶鐵盒：扁圓的小鐵盒，平放在右後；蓋子邊緣一圈鏽
    // 12-11 精修：原本是兩個直角圓柱疊起來、蓋面 256 的圖、字是最粗的 → 盒身與蓋子各是車出來的斷面（盒底圓角、蓋緣一圈捲邊、蓋面往上鼓一階），蓋面的字沿著圓弧排、放大 2 倍；蓋子側邊的鏽集中在捲邊；盒底是沒上漆的馬口鐵
    { const g = item('drawer.ribbon', '色帶鐵盒', .185, FL, -.2, 0, 1.5); DI.push(g); const r = at(g, 0, .0065, 0, .35), LK = HI2 ? 2 : 1, V2 = a => a.map(([x, y]) => new T.Vector2(x, y));
      let s = 5113; const R = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296, rust = (c, x, y, sz) => { c.fillStyle = `rgba(${96 + R() * 40 | 0},${46 + R() * 22 | 0},${22 + R() * 12 | 0},${.3 + R() * .45})`; c.beginPath(); c.arc(x, y, sz, 0, 7); c.fill(); };
      const lid = tex(256 * LK, 256 * LK, c => { c.scale(LK, LK); const w = 256, h = 256, cx = 128, cy = 128;
        c.fillStyle = '#531c17'; c.fillRect(0, 0, w, h); const vg = c.createRadialGradient(cx, cy, 30, cx, cy, 128); vg.addColorStop(0, 'rgba(255,220,180,.07)'); vg.addColorStop(1, 'rgba(0,0,0,.18)'); c.fillStyle = vg; c.fillRect(0, 0, w, h);
        c.strokeStyle = '#c9a457'; c.lineWidth = 3; c.beginPath(); c.arc(cx, cy, 115, 0, 7); c.stroke(); c.lineWidth = 1; c.beginPath(); c.arc(cx, cy, 108.5, 0, 7); c.stroke(); c.beginPath(); c.arc(cx, cy, 55, 0, 7); c.stroke(); c.beginPath(); c.arc(cx, cy, 51.5, 0, 7); c.stroke();
        const arcText = (str, rad, a0, size, up) => { c.font = `600 ${size}px ${FONT.serif}`; c.textAlign = 'center'; c.textBaseline = 'middle'; const n = str.length, st = size * .8 / rad;
          [...str].forEach((ch, i) => { const a = a0 + (i - (n - 1) / 2) * st * (up ? 1 : -1); c.save(); c.translate(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad); c.rotate(a + (up ? Math.PI / 2 : -Math.PI / 2)); c.fillText(ch, 0, 0); c.restore(); }); };
        c.fillStyle = '#d8b765'; arcText('TYPEWRITER', 81, -Math.PI / 2, 22, true); arcText('BLACK · NYLON · ½ IN.', 83, Math.PI / 2, 12.5, false);
        c.font = `600 20px ${FONT.serif}`; c.textAlign = 'center'; c.textBaseline = 'middle'; [...'RIBBON'].forEach((ch, i) => c.fillText(ch, cx + (i - 2.5) * 14.5, cy + 1));
        [-1, 1].forEach(d => { const x = cx + d * 82; c.beginPath(); c.moveTo(x, cy - 5); c.lineTo(x + 3.4, cy); c.lineTo(x, cy + 5); c.lineTo(x - 3.4, cy); c.closePath(); c.fill(); });
        for (let k = 0; k < 420; k++) { const a = R() * 6.3, rr = 128 - 17 * Math.pow(R(), 1.7); rust(c, cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, .8 + R() * 2.8); }                          // 邊緣的鏽
        for (let k = 0; k < 26; k++) { c.strokeStyle = `rgba(${R() < .5 ? '0,0,0' : '255,235,200'},${.08 + R() * .14})`; c.lineWidth = .5 + R() * .6; const x = R() * w, y = R() * h, a = R() * 6.3, l = 6 + R() * 30; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); } });   // 刮痕
      const side = tex(256, 32, (c, w, h) => { c.fillStyle = '#4f1b16'; c.fillRect(0, 0, w, h); for (let k = 0; k < 170; k++) rust(c, R() * w, h - Math.pow(R(), 1.8) * h * .8, 1 + R() * 3.2); }); side.wrapS = T.RepeatWrapping;   // 蓋子側邊：鏽集中在下緣的捲邊
      const tinT = tex(128, 128, (c, w, h) => { c.fillStyle = '#8f887b'; c.fillRect(0, 0, w, h); const cx = 64, cy = 64;
        for (let k = 0; k < 900; k++) { const a = R() * 6.3, rr = R() * 64, l = .04 + R() * .16; c.strokeStyle = `rgba(${R() < .5 ? '255,250,240' : '40,36,30'},${.03 + R() * .07})`; c.lineWidth = .5; c.beginPath(); c.arc(cx, cy, rr, a, a + l); c.stroke(); }                     // 車床壓出來的一圈圈細紋
        [[44, 2.2], [58, 1.4]].forEach(([rr, lw]) => { c.strokeStyle = 'rgba(30,26,22,.4)'; c.lineWidth = lw; c.beginPath(); c.arc(cx, cy, rr, 0, 7); c.stroke(); c.strokeStyle = 'rgba(255,250,240,.3)'; c.lineWidth = lw * .6; c.beginPath(); c.arc(cx, cy, rr - lw * .8, 0, 7); c.stroke(); });   // 兩道壓筋
        for (let k = 0; k < 9; k++) { const x = R() * w, y = R() * h, rr = 8 + R() * 22, gr = c.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(70,58,44,.16)'); gr.addColorStop(1, 'rgba(70,58,44,0)'); c.fillStyle = gr; c.fillRect(x - rr, y - rr, 2 * rr, 2 * rr); }     // 發暗的氧化斑
        for (let k = 0; k < 90; k++) { const a = R() * 6.3, rr = 64 - 12 * Math.pow(R(), 1.6); rust(c, cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, .5 + R() * 1.6); }                                                                                                                    // 邊上一點鏽
        for (let k = 0; k < 14; k++) { c.strokeStyle = `rgba(250,246,236,${.1 + R() * .16})`; c.lineWidth = .4 + R() * .4; const x = 20 + R() * 88, y = 20 + R() * 88, a = R() * 6.3, l = 5 + R() * 22; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); } });   // 在抽屜裡磨出來的亮痕
      const redM = M(0x4a1a16, { metalness: .6, roughness: .5, side: T.DoubleSide }), sideM = M(0xffffff, { map: side, metalness: .5, roughness: .58, side: T.DoubleSide }), tinM = M(0xffffff, { map: tinT, bumpMap: tinT, bumpScale: .00015, metalness: .8, roughness: .5 });
      const add = (geo, m, y = 0) => { const o = new T.Mesh(geo, m); o.position.y = y; o.castShadow = o.receiveShadow = true; r.add(o); return o; };
      add(new T.LatheGeometry(V2([[.0272, -.0065], [.0285, -.006], [.029, -.0048], [.029, .0035]]), 40), redM);                                                                                         // 盒身
      add(new T.CircleGeometry(.0272, 40), tinM, -.00648).rotation.x = Math.PI / 2;                                                                                                                   // 盒底：馬口鐵
      add(new T.LatheGeometry(V2([[.0296, .0026], [.0304, .0027], [.031, .0031], [.0312, .0036], [.0309, .0041], [.0305, .0044], [.0305, .0064], [.0302, .0071], [.0294, .0076], [.028, .0078], [.0272, .0078], [.0268, .0081], [.0262, .0083]]), 40), sideM);   // 蓋子：捲邊、直壁、肩、鼓起的一階
      add(new T.CircleGeometry(.0263, 48), M(0xffffff, { map: lid, metalness: .35, roughness: .5 }), .00832).rotation.x = -Math.PI / 2; g.userData.drawerItem.meterSat = 118; }
    // 放大鏡：黃銅框、黃銅柄，壓在那疊稿紙上，柄朝右前；鏡片上一枚指紋
    // 12-11 精修：框原本是 10 邊的粗環、鏡片是一片平的圓板、柄是一根圓柱套四個環 → 框的環加細、內側上下各一圈壓住鏡片的細銅圈；鏡片兩面微凸；柄是車出來的（接框的頸、中段鼓起、三道細溝、尾端一顆圓頭）
    { const g = item('drawer.magnifier', '放大鏡', -.213, FL + DOCH + .0006, -.077, Math.PI + 1.24, 1.4); DI.push(g); const r = at(g, 0, .004, 0, .15), brassM = M(0x9a742f, { metalness: .9, roughness: .34, side: T.DoubleSide }), brassD = M(0x86652a, { metalness: .9, roughness: .44 });   // 12-13：拿在手上有環境反光後，原本的 0xb08d4a 白得像香檳金 → 壓深、飽和一點
      const ring2 = new T.Mesh(new T.TorusGeometry(.028, .0028, 16, 64), brassM); ring2.rotation.x = Math.PI / 2; ring2.castShadow = true; r.add(ring2);
      [.0013, -.0013].forEach(y => { const t = new T.Mesh(new T.TorusGeometry(.0257, .0006, 8, 64), brassD); t.rotation.x = Math.PI / 2; t.position.y = y; r.add(t); });
      const glassM = new T.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0, roughness: .02, transmission: .9, transparent: true, opacity: .25, depthWrite: false }), capG = new T.SphereGeometry(.3995, 40, 6, 0, Math.PI * 2, 0, .06713);   // 鏡片：半徑 26.8 公釐、每面鼓起 0.9 公釐
      [1, -1].forEach(sg => { const c = new T.Mesh(capG, glassM); c.position.y = -sg * (.3995 - .0009); if (sg < 0) c.rotation.x = Math.PI; r.add(c); });
      const fp = tex(128, 128, (c, w, h) => { c.clearRect(0, 0, w, h); const gr = c.createRadialGradient(84, 44, 2, 84, 44, 26); gr.addColorStop(0, 'rgba(230,228,222,.10)'); gr.addColorStop(1, 'rgba(230,228,222,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(235,233,226,.2)'; c.lineWidth = .9; c.setLineDash([5, 2, 9, 3]); for (let k = 2; k < 12; k++) { c.beginPath(); c.ellipse(84, 44, k * 1.6, k * 2.1, .4, .3 + k * .05, 5.9 - k * .04); c.stroke(); } });   // 指紋：偏在鏡片一角、淡淡的斷續紋
      const fpm = new T.Mesh(new T.CircleGeometry(.0255, 32), new T.MeshStandardMaterial({ map: fp, transparent: true, depthWrite: false, roughness: .6 })); fpm.rotation.x = -Math.PI / 2; fpm.position.y = .00105; r.add(fpm);
      const hp = [[.0001, -.0006], [.0034, -.0005], [.0034, .003], [.0049, .0042], [.0054, .0058], [.0049, .0074], [.0037, .0092], [.0034, .0125], [.0039, .016], [.0048, .023], [.0052, .0292], [.0048, .03], [.0053, .0308], [.0055, .0362], [.0051, .037], [.0056, .0378], [.0057, .0432], [.0053, .044], [.0058, .0448], [.0058, .052], [.0054, .062], [.0046, .0695], [.004, .0728], [.004, .0744], [.0051, .0762], [.0057, .0788], [.0053, .0812], [.0038, .083], [.0001, .0837]].map(([x, y]) => new T.Vector2(x, y));
      const hdl = new T.Mesh(new T.LatheGeometry(hp, 28), brassM); hdl.rotation.x = -Math.PI / 2; hdl.position.set(0, .0019, -.0298); hdl.castShadow = true; r.add(hdl); }
    DI.forEach(g => { const d = g.userData.drawerItem; reg(g, { id: d.id, zone: 'desk', inDrawer: 1, name: d.name, verb: '拿起', kind: 'inspect', inspect: { d: .25, s: d.s, face: 1 }, meterSat: d.meterSat }); });
  }
  // inDrawer：抽屜沒拉開時點不到（game.js 判斷）
  const bcard = group(drawer, .142, DIN.fl + .001, -.03, -.18);
  const bcIn = group(bcard);
  // 12-11：名片原本 1.6 公釐厚（像塑膠片）、名字是最粗的 40 像素大字 → 0.6 公釐的厚卡紙、紙有纖維起伏、字置中用明體小字（跟書名同一套）、畫布放大 2 倍
  const BCK = HI2 ? 2 : 1, bcN = G.paperNormal ? G.paperNormal() : null, bcO = bcN ? { normalMap: bcN, normalScale: new T.Vector2(.3, .3) } : {};
  box(.09, .0006, .055, M(0xe9e0cd, { roughness: .92 }), bcIn);
  const bcFront = canvas(360 * BCK, 220 * BCK, g => { const w = 360, h = 220, BT = G.bookText, nm = `${OWNER.name}　${OWNER.nick}`; g.scale(BCK, BCK); G.paperFill(g, w, h, '#f6efe2'); g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.fillStyle = '#2a2622'; BT.hText(g, nm, w / 2, 94, 25, BT.tf(nm, 600, .28)); g.fillStyle = 'rgba(42,38,34,.45)'; g.fillRect(w / 2 - 20, 112, 40, .9);
    const role = RS ? RS.card().role : ''; if (role) { const f = BT.tf(role, 500, .14), sz = Math.min(14, 14 * 300 / Math.max(1, BT.hW(g, role, 14, f))); g.fillStyle = '#5d554b'; BT.hText(g, role, w / 2, 138, sz, f); }
    g.fillStyle = '#4a433a'; g.font = `15px ${FONT.mono}`; g.textAlign = 'center'; g.fillText(OWNER.phone(), w / 2, 184); g.textAlign = 'left'; });
  const bcBack = canvas(360 * BCK, 220 * BCK, g => { const w = 360, h = 220; g.scale(BCK, BCK); G.paperFill(g, w, h, '#f6efe2'); g.fillStyle = '#3b3128'; g.font = `22px ${FONT.hand}`; text(g, C.cardBack || '', 24, 90, 312, 34, { max: 3 }); });
  plane(.09, .055, M(0xffffff, Object.assign({ map: G.texFrom(bcFront), roughness: .9 }, bcO)), bcIn, 0, .00035, 0).rotation.x = -Math.PI / 2;
  plane(.09, .055, M(0xffffff, Object.assign({ map: G.texFrom(bcBack), roughness: .9 }, bcO)), bcIn, 0, -.00035, 0).rotation.x = Math.PI / 2;
  const bcFlip = flipper(bcIn, 'z');
  reg(bcard, { id: 'bizcard', zone: 'desk', inDrawer: 1, drawn: 1, name: '名片', verb: '拿起', kind: 'inspect', inspect: { d: .3, s: 1.6, face: 1 },
    card: () => { const k = RS ? RS.card() : { top: '', links: '' }; return { t: '名片', sub: '', body: `<h4>${esc(OWNER.name)}　${esc(OWNER.nick)}</h4>` + k.top + G.phoneHtml() + k.links + G.linksHtml() + (filled(C.cardBack) ? `<h5>背面</h5><p class="hand">${esc(C.cardBack)}</p>` : '') }; },
    alt: filled(C.cardBack) ? { label: '翻面', key: 'F', run() { bcFlip.t = bcFlip.t ? 0 : 1; AU.play('paper', P(bcard)); } } : undefined, onPut() { bcFlip.t = 0; } });   // 12-11 背面還沒有文案就不給翻面（跟便條同一個規則）
  // 備用鑰匙：老式的長柄鑰匙（圓環握柄、兩道箍、圓桿、有缺口的齒片），平放在右邊；環上用細繩綁著一張紙牌
  const key = group(drawer, .215, DIN.fl + .0029, -.105, -1.25);
  // 12-11 4.B：鑰匙本體換成正式模型 models/drawer_key.glb（三葉草握柄、兩道箍、有缺口的齒片）；程式畫的放在子節點當備援，紙牌和綁繩仍是程式畫的（字是文案）
  const keyMdl = G.node(group(key, 0, 0, 0, 0), 'drawer_key');
  { const kb = (o, x, y = 0, z = 0) => { o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; keyMdl.add(o); return o; }, rod = (r, x0, x1, n = 16) => { const o = new T.Mesh(new T.CylinderGeometry(r, r, x1 - x0, n), brass); o.rotation.z = -Math.PI / 2; return kb(o, (x0 + x1) / 2); };
    const bow = new T.Mesh(new T.TorusGeometry(.0105, .0021, 10, 36), brass); bow.rotation.x = Math.PI / 2; bow.scale.set(1, .86, 1); kb(bow, 0);
    rod(.0028, .0118, .0158); rod(.0026, .0178, .0196); rod(.0023, .0125, .064); rod(.0017, .064, .0675, 12);
    const s = new T.Shape(); s.moveTo(.047, 0); s.lineTo(.047, .0115); s.lineTo(.0505, .0115); s.lineTo(.0505, .0075); s.lineTo(.0535, .0075); s.lineTo(.0535, .0115); s.lineTo(.059, .0115); s.lineTo(.059, .0045); s.lineTo(.0565, .0045); s.lineTo(.0565, 0); s.closePath();
    const bg = new T.ExtrudeGeometry(s, { depth: .0026, bevelEnabled: false }); bg.rotateX(Math.PI / 2); kb(new T.Mesh(bg, brass), 0, .0013, 0); }
  // 鑰匙紙牌：綁在鑰匙環上的一小張紙（打孔那頭朝鑰匙）
  // 12-14：原本是一片沒有厚度感的白色長方形、孔是畫上去的圈 → 馬尼拉紙吊牌：孔那頭兩個角裁掉、孔真的打穿、孔邊一圈紅褐色補強紙環、邊緣摸舊、一道折痕；牌身微微翹起。背面不印字（原本背面是正面的鏡像）
  const TGK = HI2 ? 2 : 1, tagDraw = t => canvas(200 * TGK, 130 * TGK, g => { const w = 200, h = 130, cy = h / 2; g.scale(TGK, TGK); let s = 4177; const R = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
    const outline = () => { g.beginPath(); g.moveTo(20, 0); g.lineTo(w, 0); g.lineTo(w, h); g.lineTo(20, h); g.lineTo(0, h - 22); g.lineTo(0, 22); g.closePath(); };
    g.save(); outline(); g.clip();
    G.paperFill(g, w, h, '#e6d3a8'); g.globalCompositeOperation = 'multiply'; g.fillStyle = 'rgba(214,186,134,.75)'; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 9; k++) { const x = R() * w, y = R() * h, r = 14 + R() * 30, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(120,88,44,${.05 + R() * .07})`); gr.addColorStop(1, 'rgba(120,88,44,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }   // 放久了的深淺
    g.globalCompositeOperation = 'source-over';
    outline(); g.strokeStyle = 'rgba(96,68,34,.26)'; g.lineWidth = 6; g.stroke(); g.strokeStyle = 'rgba(70,48,24,.22)'; g.lineWidth = 1.6; g.stroke();   // 邊緣摸舊（描在裁切線上，只留裡面那一半）
    g.strokeStyle = 'rgba(255,248,226,.22)'; g.lineWidth = .8; g.beginPath(); g.moveTo(121, 0); g.lineTo(104, h); g.stroke(); g.strokeStyle = 'rgba(80,56,28,.16)'; g.beginPath(); g.moveTo(122.2, 0); g.lineTo(105.2, h); g.stroke();   // 一道折過的痕
    g.restore();
    g.fillStyle = '#8f4a36'; g.beginPath(); g.arc(24, cy, 14, 0, 7); g.fill();                                                                                  // 孔邊的補強紙環
    g.strokeStyle = 'rgba(52,22,14,.5)'; g.lineWidth = 1; g.beginPath(); g.arc(24, cy, 14, 0, 7); g.stroke();
    g.strokeStyle = 'rgba(255,214,190,.2)'; g.lineWidth = 1.2; g.beginPath(); g.arc(24, cy, 12.3, 3.4, 5.2); g.stroke();
    g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(24, cy, 6.5, 0, 7); g.fill(); g.globalCompositeOperation = 'source-over';              // 孔打穿
    if (t) { g.fillStyle = '#3b3128'; g.font = `22px ${FONT.hand}`; text(g, t, 46, 40, 144, 28, { max: 3 }); } });
  const tagG = new T.PlaneGeometry(.034, .022, 10, 4); { const p = tagG.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) / .034 + .5; p.setZ(i, .0022 * u * u + .0007 * u * p.getY(i) / .011); } tagG.computeVertexNormals(); }
  const tagTxt = filled(C.key) ? C.key : '', tagPn = G.paperNormal ? G.paperNormal() : null, tagMat = (t, side) => M(0xffffff, Object.assign({ map: G.texFrom(tagDraw(t)), roughness: .92, alphaTest: .5, side }, tagPn ? { normalMap: tagPn, normalScale: new T.Vector2(.3, .3) } : {}));
  const tag = new T.Mesh(tagG, tagMat(tagTxt, tagTxt ? T.FrontSide : T.DoubleSide)); tag.position.set(-.034, -.0021, .006); tag.rotation.x = -Math.PI / 2; tag.rotation.z = Math.PI - .2; tag.castShadow = tag.receiveShadow = true; key.add(tag);
  if (tagTxt) { const tb = new T.Mesh(tagG, tagMat('', T.BackSide)); tb.position.copy(tag.position); tb.rotation.copy(tag.rotation); key.add(tb); }
  { const c = new T.CatmullRomCurve3([[-.0118, .0012, .001], [-.0155, .0016, .0035], [-.019, -.0002, .0068], [-.0212, -.0013, .0085], [-.0185, -.0012, .0105], [-.0135, .0002, .0075], [-.0108, .0012, .0035]].map(p => new T.Vector3(...p)));
    const o = new T.Mesh(new T.TubeGeometry(c, 28, .00035, 4, false), M(0xb59a6a, { roughness: 1 })); o.material.color.convertSRGBToLinear(); o.castShadow = true; key.add(o); }
  reg(key, { id: 'key', zone: 'desk', inDrawer: 1, name: '備用鑰匙', verb: '拿起', kind: 'inspect', inspect: { d: .25, s: 2.2, face: 1 }, card: () => ({ t: '備用鑰匙', sub: '紙牌上寫著', body: `<p class="hand">${esc(C.key)}</p>` }) });

  // 12-10 使用者：「頻道表位置很怪 移除」→ 拿掉（收音機改放老唱片，按一下換下一首，歌名直接跳在畫面上）

  /* ================= 椅子 ================= */
  const chair = G.node(group(S, 0, 0, -.82), 'chair');
  const chairM = M(0xffffff, { map: woodTex, color: 0xc9a07a, roughness: .6 });
  rbox(.44, .04, .42, .015, chairM, chair, 0, .45, 0);
  rbox(.4, .03, .38, .015, M(0x9c5b45, { roughness: .95 }), chair, 0, .485, 0);
  [[-.19, -.18], [.19, -.18], [-.19, .18], [.19, .18]].forEach(([x, z]) => rbox(.035, .45, .035, .008, chairM, chair, x, .225, z));
  [[-.19], [.19]].forEach(([x]) => rbox(.035, .5, .035, .008, chairM, chair, x, .72, .18));
  rbox(.42, .12, .025, .01, chairM, chair, 0, .86, .18); rbox(.42, .05, .02, .008, chairM, chair, 0, .66, .18);
  W.chair = chair;
  reg(chair, { id: 'chair', zone: 'desk', name: '椅子', verb: () => G.P && G.P.sit === 'desk' ? '起身' : '坐下', kind: 'use', use() { G.toggleSit('desk'); } });
  G.chairCol = [-.25, -1.09, .25, -.55]; G.cols.push(G.chairCol);

  /* ================= 書桌上的東西 ================= */
  const onDesk = (x, z, ry = 0) => group(S, x, TOPY, z, ry);
  const P = (o) => G.wp(o);

  // ---- 檯燈 ----
  // 12-11 晚 使用者：「目前燈角度和光照方向根本不合理」→ v5 把燈頭挪右時光還瞄著原本的地方，燈罩朝正下、光卻斜射到左邊 30°。
  // 改成燈罩跟光同一個方向：底座 (.675,-1.555) 轉 1.05，燈頭在頂關節往左轉 87°、軸朝下 67°（lamp_repose.py .56 7 -9.5 .4276 -20.8 .05 87），
  //   燈泡在 (.39,-1.33)，罩口斜對著筆電和資料夾中間；光直接瞄模型裡的 LightAim（罩軸上 60 公分），以後重擺不會再對不上
  const lamp = onDesk(.595, -1.568, 1.115);   // 12-12 使用者：「有些物體都放在快掉下去」→ 底座原本超出桌緣 1 公分，整座往左收 5 公分（離桌緣 4 公分），微轉讓燈罩少往窗戶移
  //   // （以下是之前的紀錄）12-11 v5 協調：坐書桌正看窗，燈罩還蓋到窗框右上角 → 底座移到桌面右後、轉 .84，燈頭往右、往人這邊（燈泡 (.43,-1.32)，高度不變 58cm）；
  //   從眼睛 (0,1.13,-.92) 投影到窗面，燈罩左緣落在 x .85（窗框外緣 .76）；光圈中心 lt 不動。底座離印台、詩冊、拉上的窗簾都還有空隙
  //   （v4：整座往右 7 公分，燈頭 x .15→.22，只讓開一半）
  //   // 12-10 使用者：「穿模了」→ 原本 (.31,-1.78) 伸進拉上的窗簾；挪到桌面右後。
  // 12-11 v3 使用者：「桌燈角度還是不正確，通常應該高一點往下照吧？現在太近了」＋圈圖「根本沒涵蓋到主要工作區」（筆電整台＋資料夾）
  // → lamp.glb 重擺（tools/lamp_repose.py .56 7 -26.5 .4276 -20.8 .05）：下臂 56cm 往後仰 7°、上臂 43cm 往前上抬 21°、燈罩軸朝下 84°（往筆電那側偏 6°），
  //   燈泡離桌面 58cm，在資料夾正上方偏左（世界座標約 (.15, -1.43)；再往左站著看窗會擋在窗景正中間）。底座往左挪到資料夾右後方、轉 .483：燈罩朝向＝光的方向。
  //   燈罩口只比燈泡深 5cm，坐著（仰角約 24°）會看進燈罩 → 燈泡網格往裡縮 5cm，光源留在原球心（glb 的空物件 LightPos）。
  //   燈罩軸試過朝下 80°（往坐的人那側斜）：看得到燈泡，光還灑到椅墊。肘關節最後面約 z -1.65（拉上的布在 -1.83～-1.70）；底座半徑 .095，左邊是資料夾、右前是詩冊、後面是信封
  cyl(.085, .095, .025, brass, lamp, 0, .0125, 0); cyl(.03, .04, .03, brass, lamp, 0, .04, 0);
  const a1 = cyl(.009, .009, .56, brass, lamp, .079, .403, 0); a1.rotation.z = -.122;
  const j1 = ball(.016, brass, lamp, .113, .681, 0);
  const a2 = cyl(.009, .009, .4276, brass, lamp, -.087, .757, 0); a2.rotation.z = 1.207;
  const head = group(lamp, -.344, .66, 0); head.rotation.z = -.105;
  const shadeL = cyl(.03, .085, .12, M(0xc29a55, { metalness: .55, roughness: .35, side: T.DoubleSide }), head, 0, -.04, 0, 32);
  const bulbM = new T.MeshBasicMaterial({ color: 0x8a7f6a });
  ball(.026, bulbM, head, 0, -.08, 0);
  const lampLight = new T.SpotLight(0xffb36a, 0, 3.4, 1.05, .55, 1.3);   // 12-11 v4：光色暖一點（原本 ffc98a）
  lampLight.position.set(0, -.08, 0); lampLight.castShadow = true; lampLight.shadow.mapSize.set(1024, 1024); lampLight.shadow.bias = -.0006; lampLight.shadow.normalBias = .005; head.add(lampLight);   // normalBias：夜晚開燈時桌墊、筆電、紙上一圈圈細條紋（影子自己打到自己）→ 查影子時沿表面法線退 5 公釐；試過 4 公釐就消掉，影子沒有跟東西脫開
  const lt = new T.Object3D(); S.add(lt); lt.position.set(.135, TOPY, -1.355); lampLight.target = lt; lampLight.angle = .92; lampLight.penumbra = .65;   // 12-11 晚：光錐 41°→53°、邊緣放軟：罩口很淺，真的燈照出來是一大片往外淡掉，不是桌上一個圈
  //   // 12-11 v3：光圈中心＝筆電和資料夾中間（燈罩軸朝下 84°，從燈泡往筆電那側偏 6cm）；全亮內圈 31°＝桌面半徑約 36cm，蓋住整台筆電＋資料夾＋名片
  W.lamp = { light: lampLight, bulb: bulbM };
  G.node(lamp, 'lamp', n => { const b = n.LightPos || n.Bulb || n.Head; if (b) { b.add(lampLight); lampLight.position.set(0, 0, 0); } if (n.LightAim) { lampLight.target = n.LightAim;
      // 燈罩裡面：開燈時內壁被燈泡照亮（聚光燈只往外照，原本開著燈罩裡還是黑的，看不出它朝哪裡）
      const dir = n.LightAim.position.clone().sub(n.LightPos.position).normalize(), g = new T.LatheGeometry([[.001, -.105], [.027, -.102], [.045, -.087], [.058, -.067], [.066, -.047], [.07, -.027], [.072, -.007], [.074, .013], [.08, .031]].map(p => new T.Vector2(...p)), 40), cA = [], pA = g.attributes.position;   // 量過的罩子內側，往裡收 4 公釐；罩口在光源前 3.3 公分
      for (let i = 0; i < pA.count; i++) { const s = 1 - (pA.getY(i) + .105) / .136 * .6; cA.push(s, s * .74, s * .42); }
      g.setAttribute('color', new T.Float32BufferAttribute(cA, 3));
      const inM = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, color: 0 }), inner = new T.Mesh(g, inM); inner.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir); inner.userData.keep = true; n.LightPos.add(inner);
      W.anim.push(() => { const k = W.lamp.k || 0; inner.visible = k > .02; inM.color.setScalar(k); }); }
    if (n.Bulb && n.Bulb.isMesh) { n.Bulb.material = bulbM; n.Bulb.castShadow = false; } });   // 燈泡不投影：聚光燈就在燈泡球心，投影會把自己的光整個擋掉（12-09 夜晚桌面全暗）
  // 12-09：檯燈只管自己亮不亮；時間與天氣改到選單「窗外」（env.js）
  reg(lamp, { id: 'lamp', zone: 'desk', name: '檯燈', verb: () => W.lamp.on ? '關燈' : '開燈', kind: 'use', use() { W.lamp.on = !W.lamp.on; AU.play('click', P(lamp)); G.say(W.lamp.on ? 'lampOn' : 'lampOff'); } });

  // ---- 打字機（問答） ----
  const tw = onDesk(-.47, -1.47, .16);   // 12-12：滾筒旋鈕原本伸出桌子左緣 4 公分 → 整台往右 9 公分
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
  const twPN = G.paperNormal ? G.paperNormal() : null;   // 12-11：紙有纖維起伏（跟書頁共用同一張）
  const paper = plane(.21, .275, M(0xffffff, { map: paperTex, side: T.DoubleSide, roughness: .9, emissive: 0xffffff, emissiveMap: paperTex, emissiveIntensity: .14, ...(twPN ? { normalMap: twPN, normalScale: new T.Vector2(.4, .4) } : {}) }), carriage, 0, .13, .006); paper.rotation.x = -.12; paper.castShadow = true;
  // 12-09：紙原本是一片平板又自己發亮（像白卡）→ 發光調低，並讓紙從滾筒出來往後自然捲、左右微微凹
  { const pg = new T.PlaneGeometry(.21, .275, 8, 20), pa = pg.attributes.position;
    for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), t = (pa.getY(i) + .1375) / .275; pa.setZ(i, -.038 * t * t + .0035 * (x / .105) ** 2 * t); }
    pg.computeVertexNormals(); paper.geometry.dispose(); paper.geometry = pg; }
  W.tw = { root: tw, carriage, paper, spaceBar, x0: 0 };
  // 12-10 晚：typewriter.glb 照真打字機重切（滑架＝滾筒＋旋鈕＋換行拉桿＋紙架；機身補後上蓋＋滑軌、滑架補車架底板、滾筒補實心膠輥），滑架移 0～9cm 不露洞 → 恢復移動
  G.node(tw, 'typewriter', n => { if (n.Carriage) { W.tw.carriage = n.Carriage; W.tw.x0 = n.Carriage.position.x; W.tw.carriageOk = true; } if (n.Paper) { n.Paper.material = paper.material; W.tw.paper = n.Paper; } else { tw.attach(paper); paper.visible = true; W.tw.paper = paper; } if (n.Keys) W.twKeys = n.Keys.children.slice(); });
  // 12-09 使用者：紙上文字分布很怪（粗大字擠在上緣、下面一大片空白）→ 照真的打字機排：打字機字體、一般字級、
  // 最新的一行停在滾筒正上方，打得越多整張往上捲（上面超出紙就被捲走看不到）；墨色每行略有深淺
  const PW = 768, PH = 1000, LMARG = 70, TW = 628, LH = 52, PLATEN = PH - 64;
  const paperQ = canvas(PW, 2400), paperBase = canvas(PW, PH, (g, w, h) => G.paperFill(g, w, h));
  let paperQKey = null, paperQY = 0, paperTmp = null;
  const twInk = (g, i) => { g.fillStyle = 'rgba(38,34,30,' + (.82 + .14 * Math.abs(Math.sin(i * 2.7))) + ')'; };
  const typeLines = (g, s, y, n0) => { const ls = G.wrap(g, s, TW); ls.forEach((l, i) => { twInk(g, n0 + i); g.fillText(l, LMARG, y + i * LH); }); return y + ls.length * LH; };
  G.drawPaper = (q, a, n) => {
    const g = paperC.getContext('2d');
    if (paperQKey !== (q || '')) {
      paperQKey = q || ''; const gq = paperQ.getContext('2d'); gq.clearRect(0, 0, PW, 2400);
      gq.font = '600 26px ' + FONT.mono; twInk(gq, 0); gq.fillText('KOROS / Q&A', LMARG, 60);
      gq.font = '36px ' + FONT.mono; paperQY = 60 + LH * 1.5;
      if (q) paperQY = typeLines(gq, 'Q：' + q, paperQY, 1) + LH * .5;
    }
    // 12-09 效能：暫存畫布重複用（原本每打一個字就新開一張 768×2400，約 7 MB，打字時一直觸發記憶體回收而頓）；save／restore 讓每次都從預設狀態開始，結果跟新畫布一樣
    const tmp = paperTmp || (paperTmp = canvas(PW, 2400)), gt = tmp.getContext('2d'); gt.restore(); gt.save(); gt.clearRect(0, 0, PW, 2400); gt.drawImage(paperQ, 0, 0); gt.font = '36px ' + FONT.mono;
    let end = paperQY;
    if (a) { const shown = a.slice(0, n == null ? a.length : n); end = typeLines(gt, shown + (n != null && n < a.length ? '▍' : ''), paperQY, 5); }
    else if (!q) end = typeLines(gt, '問問關於房間主人的事。回答都是事先寫好的。', paperQY, 5);   // 12-10：不用主人的口吻對訪客說話
    const dy = Math.min(PLATEN - (end - LH), 40);                        // 短的時候從上緣排；打到滾筒那一行以後整張往上捲
    g.drawImage(paperBase, 0, 0); g.drawImage(tmp, 0, dy);
    paperTex.needsUpdate = true;
  };
  G.drawPaper();
  // 預設是拿起來看；另外按 F（或畫面上的按鈕）才坐下來問答
  // 12-09 使用者：打字機太重、現實裡不會拿起來轉 → E 直接坐下來問答；想細看用 V 獨立檢視
  // 12-09：E「坐下打字」（站著按會先坐上書桌椅，見 game.js focus）；Esc 回到坐著
  reg(tw, { id: 'typewriter', zone: 'desk', name: '打字機', verb: '坐下打字', kind: 'focus', focus: 'typewriter' });
  G.recenter(tw);

  // ---- 筆電（像素版） ----
  const lp = onDesk(-.06, -1.42, .06);   // 12-10 使用者：「筆電有點放太遠了吧？離座位」→ 從窗邊 (-.24,-1.77) 拉到桌面中間偏前，坐下伸手就碰得到（FOCUS.laptop、螢幕點擊都跟著螢幕網格走）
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
  reg(lp, { id: 'laptop', zone: 'desk', name: '筆電', verb: '走近看', kind: 'focus', focus: 'laptop' });

  // ---- 小冊 ×5（下班做的東西）：12-09 從桌左後移到矮櫃頂上疊放（-.86, .75, 1.72），書背朝房間 ----
  // 12-09 晚：真的精裝書（布面／皮面、圓書背、燙金書名，見 book.js G.bookLook）
  const bookCol = ['#27384f', '#6b2a26', '#2f4a3a', '#7a5a26', '#4a3526'], bookKind = ['cloth', 'leather', 'cloth', 'cloth', 'leather'];
  W.books = [];
  // 12-09 晚 審查後：大小順序打亂（不是金字塔）、錯開多一點；圓背書疊起來書背那側比較厚 → 每本沿書長方向比下面那本多斜一點（書口那邊貼著）
  let stackY = .75 + .0005, tilt = 0, prev = null;
  // 12-10：小冊改讀 resume.journey（一本一段歷程，書背＝spine）；全部沒填時是三本素面小冊，拿起來只有旁白。作品改放筆電的「作品」資料夾
  const jid = typeof VIEWTEXT !== 'undefined' && VIEWTEXT['journey.*'] ? 'journey' : 'works';   // 旁白（viewtext.js）用哪個 id 寫就跟哪個
  (RS ? RS.journey() : [{ blank: 1, spine: '', paras: [] }, { blank: 1, spine: '', paras: [] }, { blank: 1, spine: '', paras: [] }]).forEach((wk, i) => {
    const si = [1, 0, 3, 2, 4][i % 5], th = .022 + ((i * 2) % 3) * .005, wd = .18 - si * .005, dp = .25 - si * .007, title = wk.spine || '';
    const look = G.bookLook({ kind: bookKind[i % 5], color: bookCol[i % 5], title, en: '', w: wd, h: dp, th, spine: 'flat', coverTitle: true });
    const bk = G.makeBook({ w: wd, h: dp, th, look, pages: journeyPages(wk) });
    tilt += .004 + (G.bookHash(`works${i}`) % 5) * .001;
    const s = Math.sin(tilt);
    if (prev) { const xm = Math.min(prev.w, wd), f = x => prev.th * Math.cos(prev.a) + (prev.w - x) * prev.s - (wd - x) * s; stackY += Math.max(f(0), f(xm)) + .0003; }
    // 書長沿 x、書背朝房間（-z）；左邊是收音機（到 x≈-1.06）、右邊是乾燥花（x≈-.62）；書口那邊的底貼在 stackY
    bk.position.set(XL + .238 + rnd(-.004, .012), stackY + wd * s, -1.232 + rnd(-.008, .008)); bk.rotation.set(0, -Math.PI + rnd(-.06, .06), -tilt); S.add(bk);   // 12-11 配置 v4：矮櫃搬進靠窗壁龕（正面朝 +x）→ 書疊跟著搬、轉 -90°，書背還是朝房間
    prev = { w: wd, th, s, a: tilt };
    const jd = bookDef(bk, `${jid}.${i + 1}`, title ? `「${title}」小冊` : '小冊', '翻開', title || '小冊', '', 'credenza'); if (wk.card) jd.card = () => wk.card;   // 閱讀欄是整段文字，不跟頁走
    reg(bk, jd);
  });

  // ---- 相框：正面一張不露臉的照片（12-09 真人照拿掉，暫用風景圖），背面手寫幾行＋一個日子 ----
  const fr = onDesk(-.66, -1.91, .6);   // 轉約 .6 正對坐姿的眼睛；12-10 窗簾改回固定長度 → 往後退 3 公分，整個在拉上的布後面（布背面 z -1.83）
  const frW = .12, frH = .16;
  const frIn = group(fr, 0, frH / 2 + .002, 0); frIn.rotation.x = -.18;
  rbox(frW, frH, .014, .004, M(0xb3814f, { roughness: .5 }), frIn);
  // 照片：CONTENT.frame.photo 有填就用（a/ 裡的檔名），沒填用風景油畫那張；橫的圖裁中間成直幅
  const photoTex = (flipY, aspect) => { const nm = filled(C.frame.photo) && G.hasImg(C.frame.photo) ? C.frame.photo : 'art-landscape.webp', t = G.tex(nm), im = G.IMG[nm];
    const r = Math.min(1, aspect / ((im && im.width / im.height) || 1)); t.flipY = flipY; t.repeat.set(r, 1); t.offset.set((1 - r) / 2, 0); t.needsUpdate = true; return t; };
  plane(frW - .022, frH - .022, M(0xffffff, { map: photoTex(true, (frW - .022) / (frH - .022)), roughness: .5 }), frIn, 0, 0, .0075);
  const frBack = G.texFrom(canvas(382, 644, (g, w, h) => { g.drawImage(G.IMG['fr-back.webp'], 0, 0, w, h); g.save(); g.fillStyle = '#3b3128'; g.font = `700 28px ${FONT.hand}`; g.fillText(`${OWNER.nick}・${OWNER.name}`, 70, 150); g.font = `22px ${FONT.hand}`; let y = 200; (C.frame.back || []).forEach(l => { y = text(g, l, 70, y, 250, 34, { max: 3 }) + 4; }); g.restore(); }));   // 12-10：背面不再寫日子（月曆的鉛筆圈跟相框無關）
  const backP = plane(frW - .01, frH - .01, M(0xffffff, { map: frBack, roughness: .8 }), frIn, 0, 0, -.0075); backP.rotation.y = Math.PI;
  const strut = box(.02, .13, .006, M(0x8a6a4a), fr, 0, .065, -.03); strut.rotation.x = .35;
  W.frame = { flip: 0, target: 0, inner: frIn };
  // frame.glb 的 Photo：UV 是 glTF 方向（貼圖不翻 flipY=false）；照片裁成 .74 直幅
  G.node(fr, 'frame', n => { if (n.Inner) W.frame.inner = n.Inner; if (n.Photo) { n.Photo.material = M(0xffffff, { map: photoTex(false, .74), roughness: .5 }); } if (n.Back) n.Back.material = backP.material; });
  reg(fr, { id: 'frame', zone: 'desk', drawn: 1, name: '相框', verb: '拿起', kind: 'inspect', inspect: { d: .38, s: 1.3 },
    card: () => ({ t: '相框', sub: '背面手寫', body: `<p class="hand">${esc(OWNER.nick)}・${esc(OWNER.name)}</p>` + (C.frame.back || []).filter(filled).map(l => `<p class="hand">${esc(l)}</p>`).join('') }),
    alt: { label: '翻面', key: 'F', run() { W.frame.target = W.frame.target ? 0 : 1; AU.play('paper', P(fr)); } }, onPut() { W.frame.target = 0; } });
  W.anim.push(dt => { const f = W.frame; f.flip += (f.target - f.flip) * Math.min(1, dt * 6); f.inner.rotation.y = f.flip * Math.PI; });

  // ---- 報紙：頭版＝最近在忙的一件事，內頁三則＝做過的事；天氣欄跟著窗外（選單換天氣就重畫） ----
  // 底圖 np-page.webp 左下（醫療儀器）、右下（手機畫面）兩格用同一張底圖的空白紙蓋掉，改放填字遊戲和杯印；白板圖是中性的，留著當頭版插圖
  const NP = C.newspaper || {}, WXTXT = { sunny: '午後偶有雲。', cloudy: '傍晚轉陰。', overcast: '濕度偏高。', rain: '出門帶傘。', storm: '午後雨勢較大。', fog: '晨間視線不佳。', windy: '留意門窗。' };   // 不重複上面的大字（晴、陰…），直接寫第二句
  const npWx = () => { const st = G.envState ? G.envState() : null, k = (st && st.kind) || (G.WEATHER && G.WEATHER.now) || 'sunny'; return { k, label: (G.ENV_LABEL && G.ENV_LABEL.weather[k]) || '晴', line: WXTXT[k] || '' }; };
  const npC = canvas(1024, 1360);
  // 12-10 使用者：「日報留白太多 且應該有今日日期」→ 版面重排（精修）：
  // - 報頭兩側加報耳：左＝今天幾月幾日、星期、農曆；右＝今日天氣。報頭下那一條改成粗黑字：民國年月日、星期、第幾號、售價
  // - 頭版內文從標題下面四欄依序排下去；排不滿的地方用「印刷字塊」填滿（一格一個字、有段落縮排和段尾短行），看起來是排好版的稿子，不是空格
  // - 右邊直框：天氣、日出日落（台北，用日期算）、農民曆（農曆日期、宜忌）、潮汐；中下框與右下框：小廣告與分類廣告（杯印壓在上面）
  // - 內頁三則、頭版標題與內文仍然是 data.js 的【填】，這裡不代寫；業主填了字就照字排，剩下的才補字塊
  const NP_ADS = ['代客整理書架，分類上架。', '收購舊打字機色帶，廠牌不拘。', '修理座鐘、收音機，到府估價。'];
  const NP_YI = ['會友', '訂盟', '出行', '納財', '修造', '安床', '開市', '入學', '栽種', '掃舍', '裁衣', '沐浴', '祭祀'], NP_JI = ['動土', '遠行', '開倉', '伐木', '詞訟', '移徙', '針灸'];
  const NP_WEEK = '日一二三四五六', NP_NUM = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
  const npLunar = d => {   // 農曆：瀏覽器內建的農曆換算；拿不到就不印
    try { const p = new Intl.DateTimeFormat('zh-TW-u-ca-chinese', { year: 'numeric', month: 'long', day: 'numeric' }).formatToParts(d), get = t => (p.find(x => x.type === t) || {}).value;
      const n = parseInt(get('day'), 10), m = get('month'); if (!n || !m) return null;
      const day = n <= 10 ? '初' + NP_NUM[n] : n < 20 ? '十' + NP_NUM[n - 10] : n === 20 ? '二十' : n < 30 ? '廿' + NP_NUM[n - 20] : '三十';
      return { n, text: m + day, year: /^[甲乙丙丁戊己庚辛壬癸][子丑寅卯辰巳午未申酉戌亥]$/.test(get('yearName') || '') ? get('yearName') : '' }; } catch (e) { return null; } };
  const npSun = d => {   // 台北的日出日落（分鐘）：照日期算太陽赤緯與均時差
    const rad = Math.PI / 180, lat = 25.04 * rad, N = Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5), q = 2 * Math.PI / 365 * (N - 1);
    const eq = 229.18 * (.000075 + .001868 * Math.cos(q) - .032077 * Math.sin(q) - .014615 * Math.cos(2 * q) - .040849 * Math.sin(2 * q));
    const dec = .006918 - .399912 * Math.cos(q) + .070257 * Math.sin(q) - .006758 * Math.cos(2 * q) + .000907 * Math.sin(2 * q) - .002697 * Math.cos(3 * q) + .00148 * Math.sin(3 * q);
    const ha = Math.acos(Math.cos(90.833 * rad) / (Math.cos(lat) * Math.cos(dec)) - Math.tan(lat) * Math.tan(dec)) / rad, noon = 720 - 4 * 121.56 - eq + 480;
    return [noon - 4 * ha, noon + 4 * ha]; };
  const npHM = m => { m = Math.round(((m % 1440) + 1440) % 1440); return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
  // 印刷字塊：一格一個字，段首縮兩格、段尾短行、偶爾空一格當標點；種子固定，重畫不會變樣。y 是基線
  const npGreek = (g, x, y0, y1, cw, seed, lh0 = 26, em0 = 15) => { const em = em0 * .62, lh = lh0 * .53;   // 12-11 第二次：字再縮到六成、調淡（協調：近看像一格格亂碼筆畫）
    let s = seed >>> 0; const R = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
    // 12-11：原本每個字是一塊灰方塊，近看像被塗掉的稿子 → 每格畫幾道橫豎筆畫（橫細豎粗、長短不一，像縮小的鉛字），遠看是字、近看讀不出來
    const n = Math.max(2, Math.floor(cw / em)); let left = 5 + ((R() * 9) | 0), first = true; g.fillStyle = 'rgba(46,39,32,.4)';
    for (let y = y0; y <= y1; y += lh) { const last = left <= 0, cnt = last ? Math.max(3, ((R() * (n - 3)) | 0) + 3) : n;
      for (let i = first ? 2 : 0; i < cnt; i++) { const u = R(); if (u < .035) { R(); continue; } const e = em - 1.8, cx = x + i * em + .9, cy = y - em * .7, nh = 2 + ((R() * 3) | 0), nv = 1 + ((R() * 2.4) | 0);
        for (let q = 0; q < nh; q++) { const yy = cy + e * (q + .25 + R() * .5) / nh, a = R() * .4, b = .6 + R() * .4; g.fillRect(cx + e * a, yy, e * (b - a), .7); }
        for (let q = 0; q < nv; q++) { const xx = cx + e * (.12 + R() * .76), a = R() * .35, b = .65 + R() * .35; g.fillRect(xx, cy + e * a, .9, e * (b - a)); } }
      first = last; left = last ? 4 + ((R() * 7) | 0) : left - 1; } };
  // 把一段文字依序排進幾個欄（[x, 寬, 起始基線, 最低基線]），回傳排到第幾欄、下一行的基線
  const npFlow = (g, str, cols, lh) => {
    let ci = 0, y = cols[0][2];
    String(str || '').split('\n').forEach(par => { let rest = par;
      while (rest && ci < cols.length) { const [x, cw, , y1] = cols[ci], ls = G.wrap(g, rest, cw), room = Math.max(0, Math.floor((y1 - y) / lh) + 1), take = ls.slice(0, room);
        take.forEach((l, i) => g.fillText(l, x, y + i * lh)); y += take.length * lh; rest = ls.slice(room).join('');
        if (rest) { ci++; if (ci < cols.length) y = cols[ci][2]; } } });
    return [ci, y]; };
  const drawNews = () => {
    const g = npC.getContext('2d'), w = 1024, h = 1360, im = G.IMG['np-page.webp'], INK = '#231f1b', BODY = '#3a332c', RED = '#a3362c';
    g.clearRect(0, 0, w, h); g.drawImage(im, 0, 0, w, h);
    const sx = im.width / w, sy = im.height / h, patch = (x, y, pw, ph) => { g.drawImage(im, 645 * sx, 300 * sy, 160 * sx, 300 * sy, x, y, pw, ph); };
    patch(30, 1034, 268, 296); patch(818, 1028, 188, 302);
    const rule = (x0, x1, y, a = .5, lw = 1.5) => { g.strokeStyle = `rgba(42,38,34,${a})`; g.lineWidth = lw; g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke(); };
    const box = (x, y, bw, bh, a = .55) => { g.strokeStyle = `rgba(42,38,34,${a})`; g.lineWidth = 1.5; g.strokeRect(x, y, bw, bh); };
    box(36, 1040, 256, 284);
    const d = new Date(), wx = npWx(), lun = npLunar(d), day = Math.floor(d.getTime() / 864e5), wk = '星期' + NP_WEEK[d.getDay()];
    // 報頭與兩側報耳
    g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    // 12-11：報頭原本 92 像素最粗的字，又大又黑 → 明體 72 像素、字距拉開、筆畫補粗一點（跟書名同一套字）；下面一道雙線
    { const BT = G.bookText, f = Object.assign(BT.tf(NP.mast || '', 600, .3), { fat: .05 }); BT.hText(g, NP.mast || '', w / 2, 146, 72, f); g.fillRect(392, 166, 240, 2.4); g.fillRect(392, 171, 240, 1); }
    box(44, 66, 244, 114); g.font = `600 38px ${FONT.serif}`; g.fillText(`${d.getMonth() + 1} 月 ${d.getDate()} 日`, 166, 114);
    g.font = `600 23px ${FONT.serif}`; g.fillText(wk, 166, 147); g.font = `17px ${FONT.serif}`; g.fillStyle = BODY; g.fillText(lun ? '農曆' + lun.text : `${d.getFullYear()} 年`, 166, 171);
    box(736, 66, 244, 114); g.fillStyle = RED; g.font = `600 18px ${FONT.serif}`; g.fillText('今日天氣', 858, 91);
    g.fillStyle = INK; g.font = `600 40px ${FONT.serif}`; g.fillText(wx.label, 858, 136); g.font = `17px ${FONT.serif}`; g.fillStyle = BODY; g.fillText(wx.line, 858, 168);
    // 報頭下的日期列：粗黑字
    g.fillStyle = INK; g.font = `600 19px ${FONT.serif}`; g.fillText(`第 ${day - 16800} 號`, w / 2, 222);
    g.textAlign = 'left'; g.fillText(`中華民國 ${d.getFullYear() - 1911} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日　${wk}`, 48, 222);
    g.textAlign = 'right'; g.fillText('零售每份 10 元', 988, 222); g.textAlign = 'left';
    // 頭版標題（白板插圖下面）；內文從標題下四欄依序排，排不滿的補印刷字塊
    const NX = RS && RS.news(), L = (NX && NX.lead) || NP.lead || {};   // 有履歷經歷：頭版＝最近一段，內頁＝其餘經歷與學歷（完整內容在閱讀欄）
    g.fillStyle = INK; g.font = `600 34px ${FONT.serif}`; text(g, L.title || '', 44, 702, 560, 40, { max: 2 });
    g.font = `21px ${FONT.serif}`; g.fillStyle = BODY;
    const cols = [[44, 147, 800, 1016], [216, 142, 800, 1016], [377, 130, 800, 1312], [522, 98, 800, 1312]];
    let [ci, fy] = npFlow(g, L.body || '', cols, 31);
    cols.forEach((c, i) => { if (i < ci) return; const y0 = i === ci ? fy + (fy > c[2] ? 6 : 0) : c[2]; if (y0 <= c[3]) npGreek(g, c[0], y0, c[3], c[1], 7 + i * 131, 27, i === 3 ? 14 : 15); });
    // 中欄：內頁三則（各佔一格，字排完補字塊，格與格之間一條細線）
    const npItems = NX ? NX.items.concat((NP.items || []).filter(it => it && filled(it.title))).slice(0, 3) : (NP.items || []).slice(0, 3);
    [0, 1, 2].forEach(i => { const it = npItems[i], y0 = 280 + i * 257, y1 = y0 + 214;
      if (!it) { npGreek(g, 642, y0, y1, 162, 301 + i * 57, 24, 14); if (i < 2) rule(642, 806, y1 + 16, .4, 1); return; }   // 沒有第三則：整格補印刷字塊，不留白
      g.fillStyle = INK; g.font = `600 25px ${FONT.serif}`; let y = text(g, it.title || '', 642, y0, 162, 31, { max: 2 });
      g.font = `18px ${FONT.serif}`; g.fillStyle = BODY; y = text(g, it.body || '', 642, y + 8, 162, 26, { max: 6 });
      if (y + 8 <= y1) npGreek(g, 642, y + 8, y1, 162, 301 + i * 57, 24, 14);
      if (i < 2) rule(642, 806, y1 + 16, .4, 1); });
    // 右邊直框：天氣、日出日落、農民曆、潮汐
    { const X = 842, XR = 984, sun = npSun(d), seed = d.getFullYear() * 372 + d.getMonth() * 31 + d.getDate();
      const pick = (arr, k, n) => { const out = []; for (let i = 0; out.length < n && i < 40; i++) { const v = arr[(k * 7 + i * (k % 5 + 3)) % arr.length]; if (!out.includes(v)) out.push(v); } return out; };
      const head = (t, y) => { g.fillStyle = RED; g.font = `600 22px ${FONT.serif}`; g.fillText(t, X, y); };
      const row = (a, b, y) => { g.fillStyle = BODY; g.font = `19px ${FONT.serif}`; g.fillText(a, X, y); g.fillStyle = INK; g.font = `600 20px ${FONT.serif}`; g.textAlign = 'right'; g.fillText(b, XR, y); g.textAlign = 'left'; };
      head('天氣', 292); g.fillStyle = INK; g.font = `600 54px ${FONT.serif}`; g.fillText(wx.label, X, 368); g.font = `19px ${FONT.serif}`; g.fillStyle = BODY; text(g, wx.line, X, 410, 142, 28, { max: 2 });
      rule(X, XR, 462, .45, 1); row('日出', npHM(sun[0]), 496); row('日落', npHM(sun[1]), 528);
      const len = Math.round(sun[1] - sun[0]); row('晝長', `${Math.floor(len / 60)}時${len % 60}分`, 560);
      rule(X, XR, 584, .45, 1); head('農民曆', 618);
      g.fillStyle = INK; g.font = `600 27px ${FONT.serif}`; g.fillText(lun ? lun.text : `${d.getMonth() + 1} 月 ${d.getDate()} 日`, X, 658);
      g.fillStyle = BODY; g.font = `18px ${FONT.serif}`; g.fillText((lun && lun.year ? lun.year + '年　' : '') + wk, X, 688);
      const yj = (t, arr, y) => { g.fillStyle = INK; g.font = `600 24px ${FONT.serif}`; g.fillText(t, X, y); g.fillStyle = BODY; g.font = `19px ${FONT.serif}`; arr.forEach((v, i) => g.fillText(v, X + 40 + (i % 2) * 52, y + Math.floor(i / 2) * 28)); };
      yj('宜', pick(NP_YI, seed, 4), 730); yj('忌', pick(NP_JI, seed + 3, 2), 800);
      rule(X, XR, 826, .45, 1); head('潮汐', 860);
      const hi = (((lun ? lun.n : d.getDate()) - 1) % 15) * 49 + 620, tides = [[hi, '滿潮'], [hi + 745, '滿潮'], [hi + 372, '乾潮'], [hi - 372, '乾潮'], [hi + 1117, '乾潮'], [hi - 745, '滿潮']].filter(t => t[0] >= 0 && t[0] < 1440).sort((a, b) => a[0] - b[0]).slice(0, 4);
      tides.forEach((t, i) => row(t[1], npHM(t[0]), 894 + i * 30)); }
    // 左下：填字遊戲填了一半，有一格是「貘」
    { const X = 54, Y = 1062, CS = 30, ROWS = 8, COLS = 7, black = [[0, 3], [1, 1], [1, 5], [2, 3], [3, 0], [3, 6], [4, 2], [5, 4], [6, 1], [6, 5], [7, 3]], fillIn = { '0,0': '貘', '0,1': '睡', '2,0': '鐘', '4,4': '雨', '5,1': '燈' };
      g.strokeStyle = '#2a2622'; g.lineWidth = 1.5;
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { const x = X + c * CS, y = Y + r * CS; if (black.some(([a, b]) => a === r && b === c)) { g.fillStyle = '#2a2622'; g.fillRect(x, y, CS, CS); } else g.strokeRect(x, y, CS, CS); const ch = fillIn[`${r},${c}`]; if (ch) { g.fillStyle = '#3b3128'; g.font = `22px ${FONT.hand}`; g.fillText(ch, x + 4, y + 23); } }
      g.fillStyle = '#5a5047'; g.font = `16px ${FONT.serif}`; g.fillText('填字', X, Y - 6); }   // 放格子上方（放右邊會超出框線 12px）
    // 中下框：小廣告（data.js 那一則＋一則分類廣告）；右下框：分類廣告兩則
    const ads = [NP.ad || ''].concat(Array.isArray(NP.ads) && NP.ads.length ? NP.ads : NP_ADS);
    const adBlock = (x, y, aw, list, fs, lh) => { list.forEach((t, i) => { if (!t) return; if (i) { rule(x + aw * .3, x + aw * .7, y - lh * .55, .45, 1); y += lh * .35; } g.fillStyle = BODY; g.font = `${fs}px ${FONT.serif}`; y = text(g, t, x, y, aw, lh, { max: 4 }) + lh * .55; }); };
    g.fillStyle = INK; g.font = `600 21px ${FONT.serif}`; g.fillText('小廣告', 656, 1094); rule(656, 790, 1104, .5, 1); adBlock(656, 1136, 134, ads.slice(0, 2), 19, 28);
    box(828, 1042, 170, 276); g.fillStyle = INK; g.font = `600 21px ${FONT.serif}`; g.fillText('分類廣告', 842, 1076); rule(842, 984, 1086, .5, 1); adBlock(842, 1118, 142, ads.slice(2, 4), 19, 28);
    // 右下角：一圈杯印（對到馬克杯），壓在分類廣告上
    g.strokeStyle = 'rgba(120,70,30,.3)'; g.lineWidth = 7; g.beginPath(); g.arc(912, 1206, 62, .3, 6.0); g.stroke(); g.lineWidth = 2; g.strokeStyle = 'rgba(120,70,30,.2)'; g.beginPath(); g.arc(912, 1206, 70, 1.2, 4.4); g.stroke();
  };
  drawNews();
  // 對折的報紙：上半張以中線為軸
  const np = onDesk(-.24, -1.92, -.06);   // 12-10 筆電往前移 → 報紙退到原本筆電的位置（桌面左後）   // 12-09：前緣約 -1.17 不出桌緣；跟資料夾隔約 6 公分、跟打字機右緣隔約 5 公分
  const npTex = G.texFrom(npC), npW = .3, npH = .4;
  // 背面（摺好時朝上的那一面）：原本是純色底加幾排橫條，摺好時整面就是它，看起來像白卡 → 跟正面同一張報紙底、同一種印刷字塊，排成五欄加一個圖框
  const npBackDraw = (g, v) => { const w = 1024, h = 680, im = G.IMG['np-page.webp'];   // v＝0 下半張、1 上半張：兩半的版面不一樣（原本同一張貼兩次，翻到背面看得出是重複的）
    if (im) g.drawImage(im, 645 * im.width / 1024, 300 * im.height / 1360, 160 * im.width / 1024, 300 * im.height / 1360, 0, 0, w, h); else { g.fillStyle = '#ece3cf'; g.fillRect(0, 0, w, h); }
    [[0, 0, 46, 0, w, h], [w, 0, w - 46, 0, w, h], [0, v ? 0 : h, 0, v ? 46 : h - 46, w, h]].forEach(([x0, y0, x1, y1]) => { const gr = g.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, 'rgba(120,92,56,.13)'); gr.addColorStop(1, 'rgba(120,92,56,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });   // 紙邊舊一點（靠摺痕那一邊不加）
    if (!v) { const X = 232, Y = 232, PW = 364, PH = 212; g.save(); g.beginPath(); g.rect(X, Y, PW, PH); g.clip();
      let gr = g.createLinearGradient(0, Y, 0, Y + PH); gr.addColorStop(0, 'rgba(60,52,44,.5)'); gr.addColorStop(.55, 'rgba(60,52,44,.14)'); gr.addColorStop(.56, 'rgba(60,52,44,.42)'); gr.addColorStop(1, 'rgba(60,52,44,.62)'); g.fillStyle = gr; g.fillRect(X, Y, PW, PH);
      g.fillStyle = 'rgba(236,227,207,.8)'; g.beginPath(); g.arc(X + PW * .68, Y + PH * .36, 17, 0, 7); g.fill();   // 太陽
      [[.5, .12, 'rgba(52,45,38,.38)', 3], [.56, .2, 'rgba(46,40,34,.55)', 5]].forEach(([base, amp, c, n]) => { g.fillStyle = c; g.beginPath(); g.moveTo(X, Y + PH * .58); for (let i = 0; i <= 40; i++) { const u = i / 40; g.lineTo(X + PW * u * .62, Y + PH * (base - amp * Math.max(0, Math.sin(u * Math.PI * n * .5 + n)) * (1 - u))); } g.lineTo(X + PW * .62, Y + PH * .58); g.fill(); });   // 左邊兩層山
      g.fillStyle = 'rgba(236,227,207,.35)'; for (let i = 0; i < 9; i++) g.fillRect(X + PW * (.3 + i * .045), Y + PH * (.62 + i * .04), PW * (.5 - i * .03), 1.5);   // 水面的光
      g.fillStyle = 'rgba(236,227,207,.5)'; for (let yy = Y; yy < Y + PH; yy += 4) for (let xx = X + ((yy / 4) % 2) * 2; xx < X + PW; xx += 4) g.fillRect(xx, yy, 1.3, 1.3);   // 網點
      g.restore(); g.strokeStyle = 'rgba(42,38,34,.5)'; g.lineWidth = 1.5; g.strokeRect(X, Y, PW, PH); }
    else { const X = 608, Y = 60, PW = 364, PH = 268; g.save(); g.beginPath(); g.rect(X, Y, PW, PH); g.clip();   // 上半張：右上一張直一點的照片（岬角上的燈塔）
      let gr = g.createLinearGradient(0, Y, 0, Y + PH); gr.addColorStop(0, 'rgba(60,52,44,.2)'); gr.addColorStop(.7, 'rgba(60,52,44,.36)'); gr.addColorStop(.71, 'rgba(60,52,44,.5)'); gr.addColorStop(1, 'rgba(60,52,44,.66)'); g.fillStyle = gr; g.fillRect(X, Y, PW, PH);
      g.fillStyle = 'rgba(236,227,207,.42)'; [[.2, .2, 70, 9], [.34, .27, 46, 6], [.74, .15, 58, 7]].forEach(([u, t, rw, rh]) => { g.beginPath(); g.ellipse(X + PW * u, Y + PH * t, rw, rh, 0, 0, 7); g.fill(); });   // 雲
      g.fillStyle = 'rgba(44,38,32,.62)'; g.beginPath(); g.moveTo(X + PW, Y + PH * .52); g.bezierCurveTo(X + PW * .8, Y + PH * .52, X + PW * .62, Y + PH * .6, X + PW * .4, Y + PH * .72); g.lineTo(X + PW, Y + PH * .72); g.fill();   // 岬角
      { const bx = X + PW * .78, by = Y + PH * .54, th = PH * .34; g.fillStyle = 'rgba(238,230,212,.92)'; g.beginPath(); g.moveTo(bx - 11, by); g.lineTo(bx - 6.5, by - th); g.lineTo(bx + 6.5, by - th); g.lineTo(bx + 11, by); g.fill();
        g.fillStyle = 'rgba(44,38,32,.7)'; g.fillRect(bx - 9.6, by - th * .36, 19.2, th * .16); g.fillRect(bx - 7.6, by - th * .8, 15.2, th * .14); g.fillRect(bx - 9, by - th - 3, 18, 3); g.fillRect(bx - 5, by - th - 15, 10, 12); g.beginPath(); g.moveTo(bx - 7, by - th - 15); g.lineTo(bx, by - th - 23); g.lineTo(bx + 7, by - th - 15); g.fill();
        g.fillStyle = 'rgba(238,230,212,.85)'; g.fillRect(bx - 3, by - th - 13, 6, 8); }   // 燈塔：白塔身兩道深色環、燈室、尖頂
      g.fillStyle = 'rgba(236,227,207,.3)'; for (let i = 0; i < 8; i++) g.fillRect(X + PW * (.06 + ((i * 37) % 50) / 100), Y + PH * (.76 + i * .03), PW * (.16 + ((i * 53) % 20) / 100), 1.5);   // 浪
      g.fillStyle = 'rgba(236,227,207,.5)'; for (let yy = Y; yy < Y + PH; yy += 4) for (let xx = X + ((yy / 4) % 2) * 2; xx < X + PW; xx += 4) g.fillRect(xx, yy, 1.3, 1.3);
      g.restore(); g.strokeStyle = 'rgba(42,38,34,.5)'; g.lineWidth = 1.5; g.strokeRect(X, Y, PW, PH); }   // 圖框放中間、不畫報頭線：摺過來時這一面對讀的人是倒的，版面不分上下才不會看起來放反
    for (let i = 0; i < 5; i++) { const x = 44 + i * 188; g.fillStyle = 'rgba(42,38,34,.28)';
      if (!v) { const mid = i === 1 || i === 2; npGreek(g, x, 60, mid ? 204 : 644, 172, 911 + i * 77, 20, 11.5); if (mid) npGreek(g, x, 476, 644, 172, 377 + i * 59, 20, 11.5);
        if (i) { g.fillStyle = 'rgba(42,38,34,.28)'; if (i === 2) { g.fillRect(x - 9, 44, 1, 172); g.fillRect(x - 9, 460, 1, 188); } else g.fillRect(x - 9, 44, 1, 604); } }
      else { const pic = i >= 3; npGreek(g, x, pic ? 364 : 60, 644, 172, 1543 + i * 91, 20, 11.5);
        if (i) { g.fillStyle = 'rgba(42,38,34,.28)'; if (i === 4) g.fillRect(x - 9, 348, 1, 300); else g.fillRect(x - 9, 44, 1, 604); } } } };
  const npBackC = canvas(HI2 ? 1024 : 512, HI2 ? 680 : 340, (g, cw) => { g.scale(cw / 1024, cw / 1024); npBackDraw(g, 0); });   // 下半張的背面
  const npBackAllC = canvas(HI2 ? 1024 : 512, HI2 ? 1360 : 680, (g, cw) => { g.scale(cw / 1024, cw / 1024); npBackDraw(g, 1); g.drawImage(npBackC, 0, 680, 1024, 680); });   // 整張背面（上半張在上）
  const npBack = G.texFrom(npBackAllC, { rep: [-1, 1] }); npBack.offset.x = 1;   // 左右反過來貼：從背面看才不是鏡像
  /* 12-11 摺好的報紙朝上那一面原本是內頁的假字，擺在桌上看不出是哪份報紙 → 摺好時朝上的是頭版的上半張（報頭、日期、插圖），跟真的報紙一樣。
     紙還是往自己這邊摺（使用者 12-10 定的），所以摺起來那一刻把最外面那張的圖換掉：摺到一半時那半張正好側對著人，看不出換圖；攤開後背面仍是內頁。 */
  const npOutC = canvas(HI2 ? 1024 : 512, HI2 ? 1360 : 680), npOut = G.texFrom(npOutC, { rep: [-1, 1] }); npOut.offset.x = 1;
  const drawOut = () => { const g = npOutC.getContext('2d'), k = npOutC.width / 1024; g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, 1024, 1360);
    g.drawImage(npBackC, 0, 680, 1024, 680);   // 下半張的背面（摺好時朝桌面）
    g.save(); g.translate(1024, 680); g.rotate(Math.PI); g.drawImage(npC, 0, 0, 1024, 680, 0, 0, 1024, 680); g.restore();   // 上半張翻過來以後對讀的人是倒的 → 轉 180° 畫
    const gr = g.createLinearGradient(0, 680, 0, 640); gr.addColorStop(0, 'rgba(60,44,26,.2)'); gr.addColorStop(1, 'rgba(60,44,26,0)'); g.fillStyle = gr; g.fillRect(0, 640, 1024, 40);   // 摺脊那一道比較髒
    npOut.needsUpdate = true; };
  drawOut();
  // 12-10 使用者：「對折的光影處理好」→ 原本是兩張平面繞一條軸轉（中線是硬直角、整張一樣亮、兩半之間沒有影子），改成一張會彎的紙：
  // - 中線那一小段（弧長 π×1.6mm）彎成圓弧，摺好時是半圓的摺脊，上半張蓋在下半張上面、開口那一邊貼下去（只留 0.6mm 縫）
  // - 摺的位置偏 2mm（真的報紙很少對得剛好）：摺好時下半張在開口那邊多露出 4mm，上面有上半張邊緣的細影
  // - 內側明暗用頂點色算：每一點看得到多少天空（被另一半擋掉多少），所以摺痕最暗、越靠開口越亮，跟著角度變；直射光照常由場景的燈算
  //   （頂點色是在線性空間相乘 → 先照「看起來的亮度」算，再轉 2.2 次方）
  // - 攤開時不是全平：留 3° 多的折角，中線留一道淡摺痕（頂點色）
  // - 影子圖解析度照不出 1～3mm 高的影子（normalBias 2cm）→ 桌面上的貼地影另外用一片軟邊影子貼圖，拿起來就淡出
  const npGeo = new T.BufferGeometry(), npGeoB = new T.BufferGeometry();
  const npS = (() => {
    const Y0 = .0012, R0 = .0016, S0 = Math.PI * R0, TC = npH / 2 + .002, LB = TC - S0 / 2, LT = npH - TC - S0 / 2, TH0 = .06, TH1 = Math.PI + (2 * R0 - .0006) / LT, NA = G.LOW ? 4 : 8;
    // 沿紙長的取樣點 t（0＝下半張的開口邊，npH＝上半張的開口邊）：開口邊與摺痕附近密、中間疏（陰影變化集中在這兩處）
    const ends = G.LOW ? [0, .002, .0045, .012, .05] : [0, .001, .002, .003, .0045, .0065, .01, .02, .05], near = G.LOW ? [.03, .008, 0] : [.05, .025, .012, .005, .002, 0];
    const ts = [].concat(ends, [LB / 2], near.map(v => LB - v));
    for (let i = 1; i <= NA; i++) ts.push(LB + S0 * i / NA);
    near.slice(0, -1).reverse().forEach(v => ts.push(LB + S0 + v)); ts.push(LB + S0 + LT / 2); ends.slice().reverse().forEach(v => ts.push(npH - v));
    const xs = [-npW / 2, -npW / 2 + .02, npW / 2 - .02, npW / 2], NR = ts.length, NC = xs.length, n = NR * NC;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), colF = new Float32Array(n * 3), colB = new Float32Array(n * 3), idx = [];
    ts.forEach((t, i) => xs.forEach((x, j) => { const k = i * NC + j; pos[k * 3] = x; uv[k * 2] = (x + npW / 2) / npW; uv[k * 2 + 1] = t / npH;
      const c = Math.pow(1 - .07 * Math.max(0, 1 - Math.abs(t - TC) / .0012), 2.2); colB[k * 3] = colB[k * 3 + 1] = colB[k * 3 + 2] = c;   // 背面（摺脊外側）：只有一道很淡的摺痕
      if (i < NR - 1 && j < NC - 1) idx.push(k, k + 1, k + NC, k + 1, k + NC + 1, k + NC); }));
    const aPos = new T.BufferAttribute(pos, 3), aNor = new T.BufferAttribute(nor, 3), aUv = new T.BufferAttribute(uv, 2), aCol = new T.BufferAttribute(colF, 3);
    [npGeo, npGeoB].forEach(g => { g.setAttribute('position', aPos); g.setAttribute('normal', aNor); g.setAttribute('uv', aUv); g.setIndex(idx); });
    npGeo.setAttribute('color', aCol); npGeoB.setAttribute('color', new T.BufferAttribute(colB, 3));
    // 12-11 一份報紙不只一張：外面再包幾張（沿法線往外各退 0.28 公釐、左右各縮一點點），紙邊才看得到一疊、有厚度
    const DS = .00028, extra = [[1.0035, 1.004], [.998, .997], [1.006, 1.0055]].slice(0, G.LOW ? 2 : 3).map(([sx, sz]) => { const p = new Float32Array(n * 3), a = new T.BufferAttribute(p, 3), ge = new T.BufferGeometry(); ge.setAttribute('position', a); ge.setAttribute('normal', aNor); ge.setAttribute('uv', aUv); ge.setAttribute('color', npGeoB.attributes.color); ge.setIndex(idx); return { p, a, ge, sx, sz }; });
    const st = { last: -1, zMin: 0, zMax: TC, extra,
      set(fold) {
        if (Math.abs(fold - st.last) < 1e-4) return false; st.last = fold;
        const th = TH0 + (TH1 - TH0) * fold, R = S0 / th, phi = Math.max(0, Math.PI - th), cp = Math.cos(phi), sp = Math.sin(phi);
        const zA = S0 / 2 - R * Math.sin(th), yA = Y0 + R * (1 - Math.cos(th)); let zMin = 1e9;
        for (let i = 0; i < NR; i++) { const t = ts[i]; let z, y, a;
          if (t <= LB) { z = TC - t; y = Y0; a = 0; }
          else if (t < LB + S0) { a = th * (t - LB) / S0; z = S0 / 2 - R * Math.sin(a); y = Y0 + R * (1 - Math.cos(a)); }
          else { const s = t - LB - S0; a = th; z = zA - s * Math.cos(th); y = yA + s * Math.sin(th); }
          if (z < zMin) zMin = z;
          // 這一點看得到多少天空：另一半從摺痕伸出去 Lo 長、張開 phi；從這點看它的開口邊在仰角 α，α 到摺痕那一側全被擋住 → 可見比例 (1−cos α)/2
          // 另一半邊緣的高度至少算 1.5mm（半影）：摺好時多露出來的那 4mm 上才有一道看得到的細影
          const d = Math.abs(t - TC), Lo = t < TC ? npH - TC : TC, ex = Lo * cp - d, ey = Math.max(Lo * sp, .0015), vis = (1 - ex / Math.hypot(ex, ey)) / 2;
          const crease = 1 - .14 * Math.max(0, 1 - d / .0012), ny = Math.cos(a), nz = Math.sin(a);
          for (let j = 0; j < NC; j++) { const k = (i * NC + j) * 3, side = (j === 0 || j === NC - 1) ? .3 * sp : 0;   // 左右兩邊是開的，靠邊多進一點光
            pos[k + 1] = y; pos[k + 2] = z; nor[k] = 0; nor[k + 1] = ny; nor[k + 2] = nz;
            const c = Math.pow((1 - .66 * (1 - (vis + (1 - vis) * side))) * crease, 2.2); colF[k] = colF[k + 1] = colF[k + 2] = c; } }
        extra.forEach((e, q) => { const dd = DS * (q + 1); for (let k = 0; k < n * 3; k += 3) { e.p[k] = pos[k] * e.sx; e.p[k + 1] = pos[k + 1] - nor[k + 1] * dd; e.p[k + 2] = (pos[k + 2] - nor[k + 2] * dd) * e.sz; } e.a.needsUpdate = true; });
        aPos.needsUpdate = aNor.needsUpdate = aCol.needsUpdate = true;
        npGeo.computeBoundingBox(); npGeo.computeBoundingSphere(); npGeoB.boundingBox = npGeo.boundingBox; npGeoB.boundingSphere = npGeo.boundingSphere; extra.forEach(e => { e.ge.boundingBox = npGeo.boundingBox; e.ge.boundingSphere = npGeo.boundingSphere; });
        st.zMin = zMin; return true; } };
    return st; })();
  const npFront = new T.Mesh(npGeo, M(0xffffff, { map: npTex, roughness: .95, vertexColors: true, shadowSide: T.DoubleSide }));
  npFront.castShadow = npFront.receiveShadow = true; np.add(npFront);
  // 最外面那張的背面＝看得到的背面；中間幾張只露出紙邊
  const npMidM = M(0xe6dfd0, { map: npBack, roughness: .95, vertexColors: true, side: T.DoubleSide });   // 後面幾張暗一點點，露出來的紙邊才分得出層
  npS.extra.slice(0, -1).forEach(e => { const m = new T.Mesh(e.ge, npMidM); m.receiveShadow = true; np.add(m); });
  const npRear = new T.Mesh(npS.extra[npS.extra.length - 1].ge, M(0xffffff, { map: npOut, roughness: .95, vertexColors: true, side: T.BackSide }));
  npRear.receiveShadow = true; np.add(npRear);
  // 桌面上的貼地影：九宮格一片（中間實、外圈淡出），大小跟著紙在桌面上佔的範圍；掛在桌面那一層，不跟著報紙被拿走
  const npShC = canvas(32, 32, (g, w) => { const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); [[0, 1], [.25, .62], [.5, .3], [.75, .09], [1, 0]].forEach(([p, a]) => gr.addColorStop(p, `rgba(0,0,0,${a})`)); g.fillStyle = gr; g.fillRect(0, 0, w, w); });
  const npShGeo = new T.BufferGeometry(), npShPos = new Float32Array(48);
  { const uvs = [], idx = [], q = [0, .5, .5, 1]; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { uvs.push(q[j], q[i]); if (i < 3 && j < 3) { const k = i * 4 + j; idx.push(k, k + 4, k + 1, k + 1, k + 4, k + 5); } }
    npShGeo.setAttribute('position', new T.BufferAttribute(npShPos, 3)); npShGeo.setAttribute('uv', new T.BufferAttribute(new Float32Array(uvs), 2)); npShGeo.setIndex(idx); }
  const npSh = new T.Mesh(npShGeo, new T.MeshBasicMaterial({ map: G.texFrom(npShC), transparent: true, opacity: .5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  npSh.position.copy(np.position); npSh.rotation.y = np.rotation.y; np.parent.add(npSh);
  const npShFit = () => { const IN = .003, OUT = .009, xs = [-npW / 2 - OUT, -npW / 2 + IN, npW / 2 - IN, npW / 2 + OUT], zs = [npS.zMin - OUT, npS.zMin + IN, npS.zMax - IN, npS.zMax + OUT];
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const k = (i * 4 + j) * 3; npShPos[k] = xs[j]; npShPos[k + 1] = .0004; npShPos[k + 2] = zs[i]; }
    npShGeo.attributes.position.needsUpdate = true; npShGeo.computeBoundingSphere(); };
  const npHome = np.position.clone();
  W.np = { fold: 1, target: 1 };
  npS.set(1); npShFit();
  W.anim.push(dt => { const f = W.np; f.fold += (f.target - f.fold) * Math.min(1, dt * 4); if (npS.set(f.fold)) npShFit();
    { const om = f.fold > .5 ? npOut : npBack; if (npRear.material.map !== om) npRear.material.map = om; }   // 12-10 使用者：摺起來是往後摺、還穿模 → 上半張往上（拿著時朝自己）摺過來，不再穿過桌面和後面的東西
    const off = np.position.distanceTo(npHome), k = Math.min(1, Math.max(0, (off - .004) / .05)); npSh.material.opacity = .5 * (1 - k) * (1 - k); npSh.visible = k < 1; });
  reg(np, { id: 'newspaper', zone: 'desk', drawn: 1, name: '報紙', verb: '拿起', kind: 'inspect', inspect: { d: .5, s: 1, face: 1, upT: .3, farT: 1.12 },   /* upT、farT：手機直拿時往上挪、退遠（game.js updateInspect），不然下半張蓋住底下的名稱和說明 */
    card: () => { const L = NP.lead || {}, wx = npWx(), NX = RS && RS.news(); return { t: NP.mast || '報紙', sub: '', body: (NX ? NX.html : `<p class="q">${esc(L.title)}</p>${ps(L.body)}` + (NP.items || []).map(it => `<p class="q">${esc(it.title)}</p>${ps(it.body)}`).join('')) + `<p class="tag">天氣　${esc(wx.label)}。${esc(wx.line)}</p><p class="tag">小廣告　${esc(NP.ad)}</p>` }; },
    onInspect() { W.np.target = 0; AU.play('paper', P(np)); }, onPut() { W.np.target = 1; }, alt: { get label() { return W.np.target ? '攤開' : '摺起來'; }, key: 'F', run() { W.np.target = W.np.target ? 0 : 1; AU.play('paper', P(np)); } } });   // 按鈕寫的是「按下去會怎樣」：已經摺好就寫攤開
  // 天氣欄跟著窗外：每 1.5 秒看一次，變了才重畫
  { let wk = npWx().k, acc = 0; W.anim.push(dt => { acc += dt; if (acc < 1.5) return; acc = 0; const k = npWx().k; if (k === wk) return; wk = k; drawNews(); npTex.needsUpdate = true; drawOut(); }); }

  // ---- 資料夾（自我介紹，可翻頁） ----
  // 12-09：封面原本是「畫了一本筆記本／活頁夾」的插圖貼在盒子上，看起來像兩本疊在一起穿模 → 改成真的材質：
  // 底色＋紙纖維（paper.webp）當紋理、皮革加細顆粒、四邊與角磨亮或壓暗
  const realCover = (w, h, base, o = {}) => canvas(w * (o.k && HI2 ? o.k : 1), h * (o.k && HI2 ? o.k : 1), g => { if (o.k && HI2) g.scale(o.k, o.k);   // o.k＝畫布放大倍數（拿在手上近看的封面用 2；低效模式不放大）
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    if (G.IMG['paper.webp']) { g.save(); g.globalCompositeOperation = 'multiply'; g.globalAlpha = o.grain ?? .55; g.drawImage(G.IMG['paper.webp'], 0, 0, w, h); g.restore(); }
    if (o.pebble) for (let i = 0; i < w * h / 9; i++) { const v = Math.random(); g.fillStyle = v < .5 ? `rgba(0,0,0,${.05 + v * .12})` : `rgba(255,235,210,${(v - .5) * .07})`; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 1.6, 1 + Math.random() * 1.6); }
    const vg = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .35, w / 2, h / 2, Math.hypot(w, h) * .55); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, `rgba(0,0,0,${o.vig ?? .28})`); g.fillStyle = vg; g.fillRect(0, 0, w, h);
    g.strokeStyle = o.edge || 'rgba(255,240,220,.14)'; g.lineWidth = 3; g.strokeRect(1.5, 1.5, w - 3, h - 3);                       // 邊緣磨白
    [[0, 0], [w, 0], [0, h], [w, h]].forEach(([x, y]) => { const r = g.createRadialGradient(x, y, 0, x, y, 26); r.addColorStop(0, o.edge || 'rgba(255,240,220,.22)'); r.addColorStop(1, 'rgba(255,240,220,0)'); g.fillStyle = r; g.fillRect(x - 26, y - 26, 52, 52); });
    if (o.draw) o.draw(g, w, h);
  });
  // 12-11：封底、封面內側原本是純色平面 → 皮面料子（book.js o.skin）、封底一樣有車線、內側貼一張襯紙；封面字改成跟書名同一套明體小字
  const pfStitch = g => { g.setLineDash([7, 5]); g.strokeStyle = 'rgba(190,160,120,.55)'; g.lineWidth = 2; g.strokeRect(16, 16, 368, 600); g.setLineDash([]); };   // 車線
  const pfBack = realCover(400, 632, '#3b2a21', { pebble: 1, grain: .35, vig: .35, draw: pfStitch });
  const pfCover = realCover(400, 632, '#3b2a21', { k: 2, pebble: 1, grain: .35, vig: .35, draw: g => {
    pfStitch(g);
    const cv = RS ? RS.folderCover() : { title: OWNER.nick.toUpperCase(), name: '' }, BT = G.bookText, gold = (t, y, sz, tr) => { const f = BT.tf(t, 600, tr); g.fillStyle = 'rgba(0,0,0,.45)'; BT.hText(g, t, 200, y + 1.5, sz, f); g.fillStyle = 'rgba(205,170,110,.62)'; BT.hText(g, t, 200, y, sz, f); };   // 燙金壓字：個人檔案／姓名（別名）
    g.textAlign = 'center'; g.textBaseline = 'alphabetic'; gold(cv.title, 132, 27, .34); if (cv.name) { g.fillStyle = 'rgba(205,170,110,.4)'; g.fillRect(168, 152, 64, 1.2); gold(cv.name, 182, 17, .12); }
  } });
  // 12-09：資料夾 6 頁照 CONTENT.folder（我是誰、做事的順序、開工前會問的事、在意的事、卡住的時候、工作以外）
  const pf = G.makeBook({ w: .21, h: .3, th: .028, ct: .005, color: '#3a2e26', coverCanvas: pfCover, pages: (RS ? RS.folder(C.folder) : C.folder || []).map((p, i, all) => p.rows ? dossierPage(p, i, all.length) : folderPage(p)), paper: '#f7f1e3', skin: 'morocco', skinAmt: .35, skinNs: .6, rough: .62, backCanvas: pfBack, inner: '#8d7a62' });
  pf.position.set(.15, TOPY + .0005, -1.535); pf.rotation.y = -.1; S.add(pf);   // 12-10 筆電右邊、檯燈底下
  reg(pf, bookDef(pf, 'folder', '資料夾', '翻開', RS && RS.has ? '個人檔案' : '資料夾', '', 'desk'));

  // ---- 筆記本：攤開那頁是手寫待辦（12-09 從「書架目錄」改；位置往前讓開檯燈座） ----
  // 牛皮紙板封面＋貼一張紙標籤（標籤有一點影子，像真的貼上去）
  const nbBack = realCover(412, 606, '#7c7469', { grain: .85, vig: .18 });   // 12-11 封底：灰紙板
  const nbCover = realCover(412, 606, '#857058', { k: 2, grain: .7, vig: .22, draw: g => {
    g.save(); g.shadowColor = 'rgba(0,0,0,.3)'; g.shadowBlur = 5; g.shadowOffsetY = 2; g.fillStyle = '#efe4cc'; g.fillRect(110, 250, 200, 70); g.restore();
    g.save(); g.beginPath(); g.rect(110, 250, 200, 70); g.clip(); g.translate(110, 250); G.paperFill(g, 200, 70, '#efe4cc'); g.restore();
    g.fillStyle = '#3b3128'; g.font = `32px ${FONT.hand}`; g.textAlign = 'center'; g.fillText('待辦', 210, 296);
  } });
  // 12-10 使用者：「筆記本請弄好」→ 橫線紙（book.js o.ruled）、字照橫線寫：藍黑鋼筆、每行微微歪一點；方框、勾、劃掉的線都是手畫的（不是正方形和直線）
  // 待辦寫在右頁（翻開一張紙的正面，左頁是前一張的背面、空著）；第一行右邊寫今天日期
  const todoDraw = (g, w, h, R, pi) => { const right = pi % 2 === 1, x0 = (right ? R.margin : 0) + R.gap * .55, x1 = (right ? w : w - R.margin) - R.gap * .6, fs = R.gap * 1.04, INK = 'rgba(30,42,66,.92)';
    const jit = a => (Math.random() - .5) * a, stroke = pts => { g.beginPath(); pts.forEach(([x, y], k) => k ? g.lineTo(x + jit(1.2), y + jit(1.2)) : g.moveTo(x, y)); g.stroke(); };
    g.font = `${fs}px ${FONT.hand}`; g.fillStyle = INK; g.strokeStyle = INK; g.lineCap = g.lineJoin = 'round'; g.lineWidth = Math.max(2, fs * .07);
    const d = G.now(); g.textAlign = 'right'; g.font = `${fs * .82}px ${FONT.hand}`; g.fillText(`${d.getMonth() + 1}/${d.getDate()}`, x1, R.top - R.gap * .2); g.textAlign = 'left'; g.font = `${fs}px ${FONT.hand}`;
    let ln = 1; (C.todo || []).forEach(it => {
      const by = R.top + ln * R.gap - R.gap * .2, bs = fs * .62, bx = x0, tx = x0 + bs + fs * .55;
      stroke([[bx, by - bs], [bx + bs + jit(2), by - bs - 1], [bx + bs, by + 1], [bx - 1, by], [bx + 1, by - bs - 2]]);   // 手畫方框：四筆、收尾沒完全接上
      if (it.x) stroke([[bx + bs * .15, by - bs * .5], [bx + bs * .42, by - bs * .1], [bx + bs * 1.15, by - bs * 1.25]]);
      const ls = G.wrap(g, it.t, x1 - tx).slice(0, 2);
      ls.forEach((l, k) => { const y = R.top + (ln + k) * R.gap - R.gap * .2, tilt = jit(.02);
        g.save(); g.translate(tx, y); g.rotate(tilt); g.fillText(l, 0, 0); g.restore();
        if (it.x) { const lw = g.measureText(l).width; g.save(); g.lineWidth = Math.max(2, fs * .06); stroke([[tx - fs * .15, y - fs * .32], [tx + lw * .5, y - fs * .36 + jit(3)], [tx + lw + fs * .2, y - fs * .3]]); g.restore(); } });
      ln += ls.length + 1; }); };   // 每項之間空一行
  const nbPages = [{ html: '' }, { draw: todoDraw, html: '<ul class="todo">' + (C.todo || []).map(it => `<li${it.x ? ' class="x"' : ''}>${it.x ? '☑' : '☐'} ${esc(it.t)}</li>`).join('') + '</ul>' }];
  const nb = G.makeBook({ w: .15, h: .21, th: .016, ct: .0025, color: '#6e5a4c', coverCanvas: nbCover, pages: nbPages, spiral: 1, ruled: 1, pageRes: 1024, paper: '#f7f2e6', skin: 'board', skinAmt: .5, skinNs: .35, rough: .92, backCanvas: nbBack, inner: '#8b7a64' });
  nb.position.set(.43, TOPY + .0005, -1.385); nb.rotation.y = -.12; S.add(nb);
  reg(nb, bookDef(nb, 'notebook', '筆記本', '翻開', '筆記本', '', 'desk'));
  // 郵票冊 12-09 移到書架 .45 層、地球儀旁（見書架段）

  // ---- 信封（聯絡）→ 明信片 ----
  const ev = onDesk(.33, -1.84, .18);   // 12-10 檯燈挪到右後 → 信封往左讓
  // 12-11 精修：原本是一塊 6mm 厚的板、正反面同一張圖（翻到背面字是反的）→ 照真的信封做：
  //   兩層紙中間夾著卡片微微鼓起、三邊壓扁；背面（有封口那面）是兩片側舌和底舌疊出來的接縫，V 形開口看得到深色內襯和裡面的卡片；
  //   封口蓋正反兩面（外面是紙、裡面是內襯和一圈膠）；收件人、郵票、郵戳在正面（翻過來看）
  const EW = .2, ED = .125, EHW = EW / 2, EHD = ED / 2, ETH = .0019, EVD = .052, EFH = .07, EK = HI2 ? 2 : 1, ETY = EVD / ED * 320;
  const evPN = G.paperNormal ? G.paperNormal() : null, evNO = evPN ? { normalMap: evPN, normalScale: new T.Vector2(.32, .32) } : {};
  const evHand = {};   // 12-11 協調：拿在手上時，檢視層的陰影圖把蓋子和抽出的卡片在信封面上投成一大片刀切的深灰 → 手上時外層紙也不接陰影圖，改貼一層跟著蓋子開合變淡的柔影（放在桌上照舊接房間的陰影）
  const evNoSh = [];   // 夾在裡面的幾片（內襯、卡片、封口蓋）不接陰影圖：夾層只有 2mm，陰影圖分不出來，整個開口會發灰。拿在手上時檢視層會把整件的陰影旗標打開，所以每格再關一次（見下面動畫）
  const evFlapW = t => Math.pow(1 - t, .86), evSS = v => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); };
  const evGrid = (nu, nv, fn) => { const P = [], U = [], I = []; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = fn(i, j); P.push(q[0], q[1], q[2]); U.push(q[3], q[4]); }
    for (let j = 0; j < nv - 1; j++) for (let i = 0; i < nu - 1; i++) { const a = j * nu + i, b = a + 1, c = a + nu, d = c + 1; I.push(a, c, b, b, c, d); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g; };
  const evVmap = (o, v0, v1) => { const uv = o.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, v0 + uv.getY(i) * (v1 - v0)); return o; };
  // 外面那層紙一張圖（上：背面／中：正面／下：封口蓋外側），1px＝0.39mm（電腦 2 倍）
  const evOutT = G.texFrom(canvas(512 * EK, 820 * EK, g => { g.scale(EK, EK); const TINT = '#efe4cc';
    const sheet = (y0, hh) => { g.save(); g.translate(0, y0); G.paperFill(g, 512, hh, TINT);
      g.strokeStyle = 'rgba(110,88,56,.05)'; g.lineWidth = .6; for (let y = 1.2; y < hh; y += 2.6) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); }          // 橫的簾紋
      g.strokeStyle = 'rgba(110,88,56,.045)'; g.lineWidth = .9; for (let x = 22; x < 512; x += 66) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, hh); g.stroke(); }            // 直的鏈紋
      for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${105 + rnd(-20, 20) | 0},${84 + rnd(-18, 18) | 0},52,${rnd(.03, .08)})`; g.fillRect(rnd(0, 512), rnd(0, hh), rnd(.6, 1.8), rnd(.6, 1.8)); }
      g.restore(); };
    const pinch = (y0, hh, top) => { [[0, y0, 7, 0], [512, y0, -7, 0], [0, y0 + hh, 0, -7]].concat(top ? [[0, y0, 0, 7]] : []).forEach(([x, y, dx, dy]) => { const gr = g.createLinearGradient(x, y, x + dx, y + dy); gr.addColorStop(0, 'rgba(96,74,44,.16)'); gr.addColorStop(1, 'rgba(96,74,44,0)'); g.fillStyle = gr; dx ? g.fillRect(Math.min(x, x + dx), y0, 7, hh) : g.fillRect(0, Math.min(y, y + dy), 512, 7); }); };
    // --- 背面 ---
    sheet(0, 320); pinch(0, 320, false);
    const seam = () => { g.beginPath(); g.moveTo(-2, 322); g.quadraticCurveTo(128, 233, 243, ETY + 11); g.quadraticCurveTo(256, ETY + 1, 269, ETY + 11); g.quadraticCurveTo(384, 233, 514, 322); };
    g.lineCap = 'round'; g.save(); g.translate(0, -2.2); g.strokeStyle = 'rgba(70,50,24,.05)'; g.lineWidth = 6; seam(); g.stroke(); g.restore();                                   // 底舌疊在側舌上：上緣一道淡影
    g.save(); g.translate(0, -.7); g.strokeStyle = 'rgba(64,46,22,.34)'; g.lineWidth = 1; seam(); g.stroke(); g.restore();
    g.save(); g.translate(0, .7); g.strokeStyle = 'rgba(255,252,242,.6)'; g.lineWidth = 1.1; seam(); g.stroke(); g.restore();
    g.strokeStyle = 'rgba(255,253,246,.75)'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(0, 1.6); g.lineTo(256, ETY + 1.6); g.lineTo(512, 1.6); g.stroke();                              // 開口的紙邊
    { const cx = 256, cy = (.01 + EHD) / ED * 320; let gr = g.createRadialGradient(cx, cy, 6, cx, cy, 46); gr.addColorStop(0, 'rgba(150,112,58,.10)'); gr.addColorStop(1, 'rgba(150,112,58,0)'); g.fillStyle = gr; g.fillRect(cx - 50, cy - 50, 100, 100);   // 蠟的油漬
      gr = g.createRadialGradient(cx, cy, 20, cx, cy, 33); gr.addColorStop(0, 'rgba(132,36,28,.3)'); gr.addColorStop(1, 'rgba(132,36,28,0)'); g.fillStyle = gr; g.fillRect(cx - 40, cy - 40, 80, 80); }
    // --- 正面（收件人）---
    g.save(); g.translate(0, 320); sheet(0, 320); pinch(0, 320, true);
    g.save(); g.translate(238, 196); g.rotate(-.04); g.fillStyle = 'rgba(34,29,27,.9)'; g.font = `62px ${FONT.hand}`; g.textAlign = 'center'; g.fillText('Koros', 0, 0); g.restore(); g.textAlign = 'left';
    { const sx = 416, sy = 26, sw = 60, sh = 72, GRN = '#31493f', PAP = '#f1e9d4'; g.save(); g.translate(sx + sw / 2, sy + sh / 2); g.rotate(.035); g.translate(-sw / 2, -sh / 2);                 // 郵票：齒孔、深綠印框、神殿正面
      g.fillStyle = 'rgba(60,44,22,.22)'; g.fillRect(1.2, 1.6, sw, sh); g.fillStyle = PAP; g.fillRect(0, 0, sw, sh);
      g.fillStyle = '#eadfc6'; for (let x = 3; x < sw; x += 5.4) { g.beginPath(); g.arc(x, 0, 1.5, 0, 6.3); g.arc(x, sh, 1.5, 0, 6.3); g.fill(); } for (let y = 3; y < sh; y += 5.4) { g.beginPath(); g.arc(0, y, 1.5, 0, 6.3); g.arc(sw, y, 1.5, 0, 6.3); g.fill(); }
      g.fillStyle = GRN; g.fillRect(5, 5, sw - 10, sh - 10); g.fillStyle = PAP; g.fillRect(8.5, 8.5, sw - 17, sh - 26);
      g.fillStyle = GRN; g.strokeStyle = GRN; const bx = 14, bw2 = sw - 28, by = sh - 22;
      g.beginPath(); g.moveTo(bx - 2, by - 26); g.lineTo(bx + bw2 / 2, by - 36); g.lineTo(bx + bw2 + 2, by - 26); g.closePath(); g.fill(); g.fillRect(bx - 2, by - 25, bw2 + 4, 2.4);
      for (let i = 0; i < 5; i++) { const cx = bx + 1.6 + i * (bw2 - 3.2) / 4; g.fillRect(cx - 1.4, by - 21.5, 2.8, 17.5); g.fillRect(cx - 2.2, by - 22.4, 4.4, 1.2); }
      g.fillRect(bx - 3, by - 3.6, bw2 + 6, 1.6); g.fillRect(bx - 5, by - 1.6, bw2 + 10, 1.6);
      g.fillStyle = PAP; g.font = `600 9px ${FONT.serif}`; g.textAlign = 'center'; g.fillText('5', 12.5, sh - 8.6); g.fillText('5', sw - 12.5, sh - 8.6); g.fillRect(20, sh - 12.4, sw - 40, .9); g.restore(); g.textAlign = 'left';
      g.strokeStyle = 'rgba(36,36,44,.5)'; g.lineWidth = 1.3; [27, 19].forEach(r => { g.beginPath(); g.arc(382, 64, r, 0, 6.3); g.stroke(); }); g.lineWidth = 1; [-5, 5].forEach(d => { g.beginPath(); g.moveTo(368, 64 + d); g.lineTo(396, 64 + d); g.stroke(); });   // 郵戳：雙圈＋波浪線壓過郵票
      g.lineWidth = 1.5; for (let k = 0; k < 5; k++) { const y = 44 + k * 10; g.beginPath(); g.moveTo(410, y); for (let x = 410; x <= 496; x += 4) g.lineTo(x, y + Math.sin((x - 410) / 7) * 2.6); g.stroke(); }
      for (let i = 0; i < 520; i++) { g.fillStyle = `rgba(239,228,204,${rnd(.25, .7)})`; g.fillRect(rnd(350, 500), rnd(30, 104), rnd(.5, 2.2), rnd(.5, 1.6)); } }                                                   // 印泥不勻
    g.restore();
    // --- 封口蓋外側 ---
    g.save(); g.translate(0, 640); sheet(0, 180);
    { const gr = g.createLinearGradient(0, 0, 0, 6); gr.addColorStop(0, 'rgba(96,74,44,.2)'); gr.addColorStop(1, 'rgba(96,74,44,0)'); g.fillStyle = gr; g.fillRect(0, 0, 512, 6);                                      // 摺線
      g.strokeStyle = 'rgba(96,74,44,.1)'; g.lineWidth = 4; g.beginPath(); for (let t = 0; t <= 1.001; t += .04) g.lineTo(256 - 256 * evFlapW(Math.min(1, t)), t * 179); for (let t = 1; t >= -.001; t -= .04) g.lineTo(256 + 256 * evFlapW(Math.max(0, t)), t * 179); g.stroke();
      const wr = g.createRadialGradient(256, 176, 1, 256, 176, 15); wr.addColorStop(0, 'rgba(132,36,28,.42)'); wr.addColorStop(1, 'rgba(132,36,28,0)'); g.fillStyle = wr; g.fillRect(236, 156, 40, 24); }           // 蓋尖沾到的蠟
    g.restore();
  }));
  // 裡面那層：深靛色內襯（細菱格）；下半是封口蓋內側（紙邊＋一圈膠＋內襯）
  const EIK = G.LOW ? .5 : 1, evInT = G.texFrom(canvas(512 * EIK, 500 * EIK, g => { g.scale(EIK, EIK);
    const lining = () => { g.fillStyle = '#26334b'; g.fillRect(0, 0, 512, 500); g.strokeStyle = 'rgba(178,192,222,.13)'; g.lineWidth = .7; for (let k = -520; k < 1040; k += 7) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + 500, 500); g.stroke(); g.beginPath(); g.moveTo(k, 0); g.lineTo(k - 500, 500); g.stroke(); }
      for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${rnd(0, 1) > .5 ? '255,255,255' : '0,0,0'},${rnd(.02, .06)})`; g.fillRect(rnd(0, 512), rnd(0, 500), rnd(1, 3), rnd(1, 3)); } };
    lining();
    g.save(); g.translate(0, 320); G.paperFill(g, 512, 180, '#efe4cc');
    const edge = ins => { g.beginPath(); g.moveTo(256 - 256 * evFlapW(0) + ins * 1.5, 0); for (let t = 0; t <= 1.001; t += .03) { const hw = 256 * evFlapW(Math.min(1, t)) - ins; if (hw > 0) g.lineTo(256 - hw, t * 179); } for (let t = 1; t >= -.001; t -= .03) { const hw = 256 * evFlapW(Math.max(0, t)) - ins; if (hw > 0) g.lineTo(256 + hw, t * 179); } g.closePath(); };
    g.save(); edge(0); g.clip(); g.strokeStyle = 'rgba(176,144,78,.3)'; g.lineWidth = 26; edge(0); g.stroke(); g.strokeStyle = 'rgba(255,250,232,.22)'; g.lineWidth = 3; edge(9); g.stroke(); g.restore();                 // 一圈乾掉的膠
    g.save(); edge(20); g.clip(); g.translate(0, -320); lining(); g.restore();
    g.strokeStyle = 'rgba(0,0,0,.22)'; g.lineWidth = 1; edge(20); g.stroke();
    { const gr = g.createLinearGradient(0, 0, 0, 7); gr.addColorStop(0, 'rgba(0,0,0,.3)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 512, 7); }
    g.restore();
  }));
  const evOutM = M(0xffffff, { map: evOutT, roughness: .88, ...evNO }), evOutBM = M(0xffffff, { map: evOutT, roughness: .88, side: T.BackSide, ...evNO }), evInM = M(0xffffff, { map: evInT, roughness: .78, ...evNO });
  { const EXS = [0, .0015, .003, .005, .008, .02, .05, .1], exs = EXS.map(d => -EHW + d).concat(EXS.slice(0, -1).reverse().map(d => EHW - d)), ETS = [0, .07, .2, .4, .6, .8, .92, .955, .975, .988, 1];
    const top = new T.Mesh(evGrid(exs.length, ETS.length, (i, j) => { const x = exs[i], ax = EHW - Math.abs(x), zt = -EHD + EVD * (1 - Math.abs(x) / EHW), z = zt + ETS[j] * (EHD - zt);
      return [x, .0003 + ETH * evSS(ax / .008) * evSS((EHD - z) / .008) + .0005 * Math.pow(1 - ETS[j], 4) * evSS(ax / .03), z, (x + EHW) / EW, 1 - (z + EHD) / ED * 320 / 820]; }), evOutM);
    top.receiveShadow = true; ev.add(top);
    { const fsT = G.texFrom(canvas(128, 205, g => { const path = () => { g.beginPath(); for (let t = 0; t <= 1.001; t += .05) g.lineTo(64 - 66 * evFlapW(Math.min(1, t)), 1.5 + t * 46.5); for (let t = 1; t >= -.001; t -= .05) g.lineTo(64 + 66 * evFlapW(Math.max(0, t)), 1.5 + t * 46.5); g.closePath(); };
        g.fillStyle = 'rgba(30,22,12,.15)'; path(); g.fill(); g.lineJoin = 'round'; [[11, .035], [7, .045], [3.5, .05]].forEach(([lw, a]) => { g.strokeStyle = `rgba(30,22,12,${a})`; g.lineWidth = lw; path(); g.stroke(); }); }));
      const fs = new T.Mesh(top.geometry, new T.MeshBasicMaterial({ map: fsT, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); fs.renderOrder = 1; fs.visible = false; ev.add(fs); evHand.top = top; evHand.fs = fs; }
    const bot = evVmap(plane(EW, ED, evOutM, ev, 0, 0, 0), 1 - 640 / 820, 1 - 320 / 820); bot.rotation.set(Math.PI / 2, 0, Math.PI); bot.castShadow = true;
    const lin = evVmap(plane(EW - .0006, ED - .0006, evInM, ev, 0, .00028, 0), 1 - 320 / 500, 1); lin.rotation.x = -Math.PI / 2; evNoSh.push(lin);
    // 開口紙邊落在內襯和卡片上的影子：改貼兩條貼著 V 邊的漸層影子
    const shT = G.texFrom(canvas(4, 32, (g, w, h) => { const gr = g.createLinearGradient(0, h, 0, 0); gr.addColorStop(0, 'rgba(0,0,0,.42)'); gr.addColorStop(.35, 'rgba(0,0,0,.16)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }));
    const P = [], U = [], I = [], SW = .011, L = Math.hypot(EHW, EVD); [1, -1].forEach((sd, k) => { const nx = -sd * EVD / L * SW, nz = -EHW / L * SW, z0 = -EHD, z1 = -EHD + EVD;
      P.push(sd * EHW, 0, z0, 0, 0, z1, nx, 0, z1 + nz, sd * EHW + nx, 0, z0 + nz); U.push(0, 0, 1, 0, 1, 1, 0, 1); const b = k * 4; if (sd > 0) I.push(b, b + 1, b + 2, b, b + 2, b + 3); else I.push(b, b + 2, b + 1, b, b + 3, b + 2); });
    const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.Float32BufferAttribute(P, 3)); sg.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); sg.setIndex(I);
    const sm = new T.Mesh(sg, new T.MeshBasicMaterial({ map: shT, transparent: true, depthWrite: false })); sm.position.y = .0016; sm.renderOrder = 2; ev.add(sm); }
  const flap = group(ev, 0, .0004, -EHD), flapM = new T.Group(); flap.add(flapM);
  { const EUS = [1, .8, .6, .4, .2, 0, -.2, -.4, -.6, -.8, -1], EVS = [0, .05, .12, .22, .34, .46, .58, .7, .8, .88, .94, .98, 1];
    const fg = (v0, vh) => evGrid(EUS.length, EVS.length, (i, j) => { const t = EVS[j], x = EUS[i] * EHW * evFlapW(t); return [x, t * EFH, 0, (x + EHW) / EW, v0 - t * vh]; });
    const fi = new T.Mesh(fg(1 - 320 / 500, 179 / 500), evInM), fo = new T.Mesh(fg(1 - 640 / 820, 179 / 820), evOutBM); flapM.add(fi, fo); evNoSh.push(fi, fo); }
  flapM.rotation.x = Math.PI / 2; // 蓋上時朝前
  // 12-10：封蠟拆信時裂成兩半，還黏在信封上（旁白：「紅蠟封口裂成兩半」）。12-11：邊緣不規則的蠟餅、鼓邊，中間一道鋸齒裂縫
  { const waxM = M(0x2c0605, { roughness: .6 }),   // 12-14：0x4a0b08 在桌上逆光看是粉紅色（這版 three 把十六進位色直接當線性值）→ 壓深
     seal = group(ev, 0, .0023, .01), R0 = .0108, rr = a => R0 * (1 + .07 * Math.sin(a * 3 + 1) + .05 * Math.sin(a * 5 + 2.2) + .03 * Math.sin(a * 9));
    const crack = [[-.62, .07], [-.3, -.05], [.05, .09], [.38, -.04], [.7, .06]];
    [0, 1].forEach(s => { const sh = new T.Shape(), a0 = s ? Math.PI : 0;
      for (let i = 0; i <= 18; i++) { const a = a0 + i / 18 * Math.PI, r = rr(a); if (i) sh.lineTo(Math.cos(a) * r, Math.sin(a) * r); else sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
      (s ? crack.slice().reverse() : crack).forEach(([k, o]) => sh.lineTo(k * R0 * .98, o * R0)); sh.closePath();
      const hf = new T.Mesh(new T.ExtrudeGeometry(sh, { depth: .0012, bevelEnabled: true, bevelThickness: .0007, bevelSize: .0008, bevelOffset: -.0008, bevelSegments: 3, curveSegments: 4 }), waxM);
      hf.rotation.x = -Math.PI / 2; hf.rotation.z = s ? -.1 : .07; hf.position.set(s ? -.0005 : .0007, .0006, s ? .0008 : -.0006); hf.castShadow = true; seal.add(hf); evNoSh.push(hf); }); }   // 封蠟也不接陰影圖（卡片抽出來懸在上面時會整塊發黑）
  const card = group(ev, 0, .0011, 0);
  // 12-11：明信片背面原本是一張卡通水彩圖（自帶深色毛邊、粗灰條）→ 跟牆上那張同一種舊明信片印刷格式；字是文案，沒填就空著
  const pcBack = G.texFrom(canvas(720 * EK, 462 * EK, g => { const w = 720, h = 462, BT = G.bookText, INKC = 'rgba(62,50,38,.88)', lat = tr => ({ w: 400, f: FONT.serif, tr }); g.scale(EK, EK);
    g.fillStyle = '#e6dbc0'; g.fillRect(0, 0, w, h); if (G.IMG['paper.webp']) { g.save(); g.globalCompositeOperation = 'multiply'; g.globalAlpha = .6; g.drawImage(G.IMG['paper.webp'], 0, 0, w, h); g.restore(); }
    for (let i = 0; i < 420; i++) { g.fillStyle = `rgba(${120 + rnd(-20, 20) | 0},${95 + rnd(-20, 20) | 0},60,${rnd(.02, .06)})`; g.fillRect(rnd(0, w), rnd(0, h), rnd(.7, 2.2), rnd(.7, 2.2)); }
    g.fillStyle = INKC; g.strokeStyle = INKC; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; BT.hText(g, 'CARTE POSTALE', w / 2, 60, 31, lat(.34)); g.fillRect(w / 2 - 118, 72, 236, 1.3);
    BT.hText(g, 'CORRESPONDANCE', w * .27, 100, 12, lat(.3)); BT.hText(g, 'ADRESSE', w * .7, 100, 12, lat(.3));
    g.fillRect(w / 2 - .8, 88, 1.6, h - 128); g.lineWidth = 1.3; g.setLineDash([1.6, 3.6]); [248, 296, 344, 392].forEach(y => { g.beginPath(); g.moveTo(w * .56, y); g.lineTo(w - 48, y); g.stroke(); }); g.setLineDash([]);
    g.lineWidth = 1.3; g.setLineDash([5, 3.5]); g.strokeRect(w - 138, 92, 88, 104); g.setLineDash([]); BT.hText(g, 'TIMBRE', w - 94, 148, 10.5, lat(.3));
    const eg = g.createRadialGradient(w / 2, h / 2, h * .3, w / 2, h / 2, w * .62); eg.addColorStop(0, 'rgba(120,90,40,0)'); eg.addColorStop(1, 'rgba(120,90,40,.2)'); g.fillStyle = eg; g.fillRect(0, 0, w, h);
    g.textAlign = 'left'; g.fillStyle = 'rgba(40,34,30,.9)'; g.font = `26px ${FONT.hand}`; let y = filled(C.postcard) ? text(g, C.postcard, 34, 138, 300, 40, { max: 6 }) : 138;
    if (filled(C.postcardContact)) { g.font = `21px ${FONT.hand}`; y = text(g, C.postcardContact, 34, y + 8, 300, 32, { max: 2 }); }
    const from = RS ? RS.postcardFrom() : ''; if (filled(from)) { g.font = `24px ${FONT.hand}`; g.textAlign = 'right'; g.fillText(`— ${from}`, 330, Math.min(h - 34, Math.max(y + 30, 400))); g.textAlign = 'left'; } }));
  const pc = group(card, 0, 0, 0);
  const pcF = plane(.17, .109, M(0xffffff, { map: G.tex('postcard-front.webp'), roughness: .8, ...evNO }), pc); pcF.rotation.x = -Math.PI / 2;
  { const uv = pcF.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, .056 + uv.getX(i) * .888, .078 + uv.getY(i) * .887); }   // 圖檔自帶一圈深色毛邊 → 只貼中間
  const pcB = plane(.17, .109, M(0xffffff, { map: pcBack, roughness: .85, ...evNO }), pc, 0, -.0003, 0); pcB.rotation.x = Math.PI / 2; evNoSh.push(pcF, pcB);   // 卡片是頭尾翻過來的（繞長邊那條軸），背面的圖朝這邊貼才是正的
  const EV_REST = .1;   // 12-10：信是別人寄給 Koros 的，早就拆過了 → 封蠟不在、封口蓋微微掀著
  W.env = { open: EV_REST, target: EV_REST, flip: 0, ftarget: 0, flap: flapM };
  card.userData.keep = true;
  G.node(ev, 'envelope', n => { if (n.Flap) { W.env.flap = n.Flap; W.env.flapBase = n.Flap.rotation.x; } });
  // 明信片是別人寄給他的（CONTENT.postcard，署名 CONTENT.postcardFrom）；字紙簍裡是他回信寫壞的幾版
  // 12-10：信封早就拆過了 → F 一下就把明信片抽出來翻到背面讀，再按一下收回信封
  const pcCard = () => ({ t: '明信片', sub: '背面', body: (filled(C.postcard) ? `<p class="hand">${esc(C.postcard)}</p>` : '') + (filled(C.postcardContact) ? `<p class="hand">${esc(C.postcardContact)}</p>` : '') + (RS && RS.postcardFrom() ? `<p class="hand">— ${esc(RS.postcardFrom())}</p>` : '') });
  const evDef = reg(ev, { id: 'envelope', zone: 'desk', drawn: 1, name: '信封', verb: '拿起', kind: 'inspect', inspect: { d: .4, s: 1.35, face: 1 }, meterHi: 214,   // 12-11：整面白紙，測光別把它拉到死白（紙色和簾紋都不見）
    card: () => W.env.ftarget ? pcCard() : null,
    onInspect() { AU.play('paper', P(ev)); }, onPut() { W.env.target = EV_REST; W.env.ftarget = 0; },
    alt: { label: '抽出明信片', key: 'F', run() { const e = W.env, out = e.ftarget; e.target = out ? EV_REST : 1; e.ftarget = out ? 0 : 1; if (out) { if (G.readHide) G.readHide(); } else if (G.readShow) G.readShow(evDef); AU.play('paper', P(ev)); } } }).userData.def;
  W.anim.push(dt => { const e = W.env; for (let i = 0; i < evNoSh.length; i++) evNoSh[i].receiveShadow = false;
    { const held = ev.parent !== S, fk = held ? Math.max(0, 1 - Math.min(1, e.open * 2.2) * 1.4) : 0; if (held) evHand.top.receiveShadow = false; evHand.fs.visible = fk > .01; evHand.fs.material.opacity = fk; }
    // 12-11：原本一邊抽一邊翻，卡片會穿過信封（靠裁切平面遮）→ 照手的順序：蓋子先翻平、卡片整張抽出來、才抬起來頭尾翻面停在信封上方；收回去時反過來
    const ot = e.target < e.open && e.flip > .05 ? e.open : e.target, ft = e.ftarget && e.open < .955 ? 0 : e.ftarget;
    e.open += (ot - e.open) * Math.min(1, dt * 5); e.flip += (ft - e.flip) * Math.min(1, dt * 5.5);
    const fo = Math.min(1, e.open * 2.2) * Math.PI; e.flap.rotation.x = e.flapBase != null ? e.flapBase - fo : Math.PI / 2 - fo;
    const o = Math.min(1, Math.max(0, (e.open - .5) / .44)), f = e.flip;
    pc.position.set(0, .07 * f + .058 * Math.sin(Math.PI * f), -.12 * o * (1 - f * f * f)); pc.rotation.set(Math.PI * f, 0, 0); });
  G.recenter(ev);

  // ---- 便利貼只留 1 張：筆電上蓋正面右上角（一半在邊框、一半懸出去）。12-10 使用者：「牆上不要亂貼一堆便利貼」→ 貘窩上方、時鐘左邊那兩張拿掉 ----
  // 原本桌面那張會被報紙蓋住 → 刪掉、內容併進筆記本；原本貼在上蓋背面、窗洞裡、絲絨簾後面的都點不到或沒有牆
  const notes = C.notes || {};
  [['sticky.a', notes.laptop, 'laptop', 'desk']].forEach(([id, t, at, zone]) => {
    // 12-11 精修：原本是一張卡通水彩的便條圖（整疊的厚邊和捲角都是畫的、拿起來是一片白）→ 真的一張便利貼：淡黃紙、上緣背面一條膠、下半張自己離開桌面翹起來、右下角多捲一點、紙纖維；字是文案，沒填就空白
    const SK = HI2 ? 2 : 1, spn = G.paperNormal ? G.paperNormal() : null, spO = spn ? { normalMap: spn, normalScale: new T.Vector2(.3, .3) } : {};
    const sface = bk => G.texFrom(canvas(300 * SK, 296 * SK, g => { const w = 300, h = 296; g.scale(SK, SK); G.paperFill(g, w, h, '#eed96e'); g.save(); g.globalCompositeOperation = 'multiply'; g.fillStyle = 'rgba(244,220,104,.62)'; g.fillRect(0, 0, w, h); g.restore();
      for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(150,120,40,${rnd(.03, .08)})`; g.fillRect(rnd(0, w), rnd(0, h), rnd(.6, 1.8), rnd(.6, 1.8)); }
      const eg = g.createLinearGradient(0, h * .55, 0, h); eg.addColorStop(0, 'rgba(255,250,215,0)'); eg.addColorStop(1, 'rgba(255,250,215,.2)'); g.fillStyle = eg; g.fillRect(0, 0, w, h);                 // 翹起來的下半張受光亮一點
      if (bk) { g.fillStyle = 'rgba(150,118,34,.14)'; g.fillRect(0, 0, w, 58); g.fillStyle = 'rgba(255,255,240,.1)'; for (let i = 0; i < 70; i++) g.fillRect(rnd(0, w), rnd(2, 56), rnd(2, 9), rnd(.5, 1.2));                                   // 背面上緣的膠條：顏色深一點、沾了一點灰
        g.strokeStyle = 'rgba(120,94,26,.25)'; g.lineWidth = .8; g.beginPath(); g.moveTo(0, 58.5); g.lineTo(w, 58.5); g.stroke(); }
      else if (filled(t)) { g.fillStyle = '#3b3128'; g.font = `27px ${FONT.hand}`; text(g, t, 28, 70, 244, 38, { max: 5 }); } }));
    const s = group(S), SW2 = .075, SH2 = .074, sg = new T.PlaneGeometry(SW2, SH2, 10, 10), sp = sg.attributes.position;
    for (let i = 0; i < sp.count; i++) { const u = sp.getX(i) / SW2 + .5, d = Math.max(0, (.5 - sp.getY(i) / SH2) - .22) / .78, c = Math.max(0, u + d - 1.25); sp.setZ(i, .0004 + .0045 * d * d + .008 * c * c); }
    sg.computeVertexNormals(); const sgB = sg.clone(), sbu = sgB.attributes.uv; for (let i = 0; i < sbu.count; i++) sbu.setX(i, 1 - sbu.getX(i));
    const m = new T.Mesh(sg, M(0xffffff, { map: sface(0), roughness: .9, ...spO })); m.castShadow = m.receiveShadow = true; s.add(m);
    s.add(new T.Mesh(sgB, M(0xffffff, { map: sface(1), roughness: .9, side: T.BackSide, ...spO })));
    if (at === 'laptop') { lid.add(s); s.position.set(.15, .19, .0045); s.rotation.z = -.08; s.scale.setScalar(.05 / .075); W.lpSticky = s; }   // 上蓋邊框只有約 1.3 公分，縮成 5 公分
    reg(s, { id, zone, drawn: 1, name: '便利貼', verb: '拿起', kind: 'inspect', inspect: { d: .28, s: at === 'laptop' ? 2.2 : 1.5 }, card: () => ({ t: '便利貼', sub: '', body: `<p class="hand">${esc(t)}</p>` }), onInspect: () => AU.play('paper', null) });
  });

  // ---- 鉛筆 + 筆筒 ----
  // 12-11 精修：原本是六邊的圓柱上色（稜線被平滑法線抹圓）、桿上沒有字 → 六角桿稜線分明的亮漆、桿尾燙金的硬度標記（刻字的文案填了就一起燙上去）、削出來的圓錐木頭和石墨筆芯、銅箍兩道壓紋、用過的橡皮擦
  const PENCILS = C.pencils || [], PEN_COL = ['#2f4a3a', '#b98a3a', '#3c5a7a', '#7a3b33', '#b98a3a'], PK = HI2 ? 2 : 1;
  const pencilM = PEN_COL.map((col, ci) => { const pe = PENCILS[ci - 1] || [], mark = /^[\x20-\x7e]+$/.test(pe[0] || '') ? pe[0] : '', carve = filled(pe[1]) ? pe[1] : '';
    const t = G.texFrom(canvas(60 * PK, 320 * PK, g => { g.scale(PK, PK); const w = 60, h = 320; let s = 77 + ci * 131; const R = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
      g.fillStyle = col; g.fillRect(0, 0, w, h);
      for (let k = 0; k < 26; k++) { g.fillStyle = `rgba(${R() < .5 ? '255,255,255' : '0,0,0'},${.015 + R() * .03})`; g.fillRect(0, R() * h, w, .6 + R() * 1.6); }                 // 漆面一圈圈極淡的深淺
      for (let k = 0; k < 9; k++) { const y = R() < .6 ? h - R() * 46 : R() * h; g.fillStyle = `rgba(214,178,132,${.5 + R() * .4})`; g.fillRect(((R() * 6) | 0) * 10 - 1.3 + R() * 2.6, y, .8 + R() * 1.4, 1 + R() * 2.6); }   // 稜線上磕掉漆、露出木頭的小點（桿尾比較多）
      g.fillStyle = 'rgba(226,200,128,.9)'; g.fillRect(0, h - 27, w, 1.1); g.fillRect(0, h - 24.4, w, .6);                                                                            // 箍前一粗一細兩圈金線
      if (mark || carve) { g.save(); g.translate(27.6, h - 36); g.rotate(-Math.PI / 2); g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillStyle = 'rgba(226,200,128,.92)';
        if (mark) { g.font = `600 7.5px ${FONT.serif}`; [...mark].forEach((ch, i) => g.fillText(ch, i * 6.4, 0)); }
        if (carve) { const BT = G.bookText; BT.hText(g, carve, mark ? mark.length * 6.4 + 12 : 0, -.2, 6.6, BT.tf(carve, 600, .22)); }
        g.restore(); } }));
    return M(0xffffff, { map: t, roughness: .36, flatShading: true }); });
  const woodTip = M(0xb48a5e, { roughness: .85 }), lead = M(0x38383b, { roughness: .38, metalness: .45 }), eraserM = M(0xd48a86, { roughness: .96 });
  const penG = { body: new T.CylinderGeometry(.0045, .0045, .16, 6), cone: new T.CylinderGeometry(.0012, .0039, .02, 20, 1, true), lead: new T.CylinderGeometry(.00025, .0012, .0065, 12), fer: new T.CylinderGeometry(.0047, .0047, .012, 20), ring: new T.TorusGeometry(.00475, .00032, 6, 20), er: new T.CylinderGeometry(.0044, .004, .0085, 16) };
  const makePencil = (p, col) => { const g = group(p), add = (geo, m, y) => { const o = new T.Mesh(geo, m); o.position.y = y; o.castShadow = o.receiveShadow = true; g.add(o); return o; };
    add(penG.body, col, 0); add(penG.cone, woodTip, .09); add(penG.lead, lead, .10325); add(penG.fer, brass, -.083); [-.0805, -.0855].forEach(y => { add(penG.ring, brass, y).rotation.x = Math.PI / 2; }); add(penG.er, eraserM, -.09325); return g; };
  { const pk = makePencil(W.dwPen, pencilM[4]); pk.rotation.z = -Math.PI / 2; pk.scale.set(.85, .84, .85); pk.position.set(-.004, -.0005, 0); }   // 抽屜裡那支黃鉛筆（位置在抽屜那段定的；這支沒有刻字）
  const cup = G.node(onDesk(.05, -1.655), 'pencil_cup');   // 12-10 使用者：「筆筒位置很怪」→ 原本 (.10,-1.93) 孤零零貼在桌子後緣；移到筆電後面、躺著的鉛筆旁邊、檯燈左邊，跟文具湊在一起
  cyl(.036, .032, .1, M(0x8fa8b4, { roughness: .3, metalness: .1, transparent: true, opacity: .55 }), cup, 0, .05, 0);
  for (let i = 0; i < 4; i++) { const pp = makePencil(cup, pencilM[i]); pp.position.set(Math.cos(i * 1.6) * .015, .1, Math.sin(i * 1.6) * .015); pp.rotation.set(Math.sin(i * 2) * .18, 0, Math.cos(i * 2) * .18); }
  reg(cup, { id: 'pencilcup', zone: 'desk', name: '筆筒', verb: '拿起', kind: 'inspect', inspect: { d: .38, s: 1.3 } });
  G.recenter(cup);
  // 12-09 使用者：鉛筆要成群一組、不要一支支分開看 → 並排放成一組，整組拿起來看。筆桿上刻的字在 CONTENT.pencils；紅的削得最短
  const pset = group(S, -.13, TOPY + .0046, -1.665); pset.rotation.y = .32;   // 12-10 筆電後面、報紙前面那一條空位
  PENCILS.forEach((_, i) => { const pp = makePencil(pset, pencilM[i + 1]); pp.rotation.set(0, 0, Math.PI / 2); pp.position.set((i - 1) * .012 + [0, .018, -.011][i], 0, (i - 1) * .0094); if (i === 2) { pp.scale.y = .72; pp.position.x += .02; } });
  reg(pset, { id: 'pencils', zone: 'desk', name: '鉛筆', verb: '拿起', kind: 'inspect', inspect: { d: .32, s: 1.3, face: 1 }, card: () => ({ t: '鉛筆', sub: '筆桿上刻的字', body: PENCILS.map(([nm, d]) => `<p class="q">${esc(nm)}</p>` + (filled(d) ? `<p>${esc(d)}</p>` : '')).join('') }) });
  G.recenter(pset);

  // ---- 馬克杯：右手邊，坐著拿得到、熱氣看得到。只摸，不喝（那是主人的咖啡） ----
  // 12-10 使用者：「杯子那邊穿模」→ 原本 (.24,-1.50) 跟資料夾右緣（x 到 .24）疊在一起；移到資料夾和詩冊（x .42 起）中間的空位
  const mug = onDesk(.432, -1.60, -1.35);   // 12-12 使用者：「印章和印章卡為啥不放一起」→ 杯子讓位給印台印章，搬到資料夾和檯燈中間（燈光底下）；杯耳朝前
  //   // 12-12 使用者：「有些物體都放在快掉下去」→ 杯底原本貼著桌緣（0.3 公分）→ 往裡收到 8 公分，杯耳轉到右手邊
  const mugM = M(0xf4efe4, { roughness: .35 });
  const mugBody = cyl(.038, .034, .092, mugM, mug, 0, .046, 0);
  const handle = new T.Mesh(new T.TorusGeometry(.024, .007, 10, 20, Math.PI), mugM); handle.position.set(.04, .05, 0); handle.rotation.z = -Math.PI / 2; handle.castShadow = true; mug.add(handle);
  const coffee = cyl(.034, .034, .004, M(0x3b2416, { roughness: .2 }), mug, 0, .082, 0);
  W.mug = { level: 1, coffee };
  W.steamKeep = true;
  G.node(mug, 'mug', n => { if (n.Coffee) W.mug.coffee = n.Coffee; });
  const steamTex = G.tex('fx-steam.webp');
  W.steam = [0, 1, 2].map(i => { const sp = new T.Sprite(new T.SpriteMaterial({ map: steamTex, transparent: true, opacity: 0, depthWrite: false })); sp.scale.set(.06, .1, 1); sp.position.set(0, .11, 0); mug.add(sp); return { sp, ph: i / 3 }; });
  reg(mug, { id: 'mug', zone: 'desk', name: '馬克杯', verb: '摸摸杯子', kind: 'use', use() { AU.play('place', P(mug)); G.say('mug'); } });
  W.anim.push((dt, t) => { W.steam.forEach(s => { const k = (t * .35 + s.ph) % 1; s.sp.position.set(Math.sin(t + s.ph * 6) * .01, .1 + k * .12, 0); s.sp.material.opacity = W.mug.level > 0 ? Math.sin(k * Math.PI) * .45 : 0; s.sp.scale.set(.05 + k * .04, .09 + k * .05, 1); }); });

  // ---- 印台 + 馬來貘印章 ----
  // 12-12 使用者：「放在邊緣」「印章和印章卡為啥不放一起」→ 印台、印章擺在蓋章卡右邊，三樣一組
  const ink = G.node(onDesk(.296, -1.305), 'ink_pad');
  cyl(.04, .04, .018, M(0x8a8f96, { metalness: .6, roughness: .35 }), ink, 0, .009, 0);
  cyl(.034, .034, .002, M(0xa3362c, { roughness: .9 }), ink, 0, .019, 0);
  reg(ink, { id: 'inkpad', zone: 'desk', name: '印台', verb: '拿起', kind: 'inspect', inspect: { d: .3, s: 1.6, yaw: -.3, pitch: .8 } });   // 12-11：原本拿起來是正側面一條鐵邊，俯一點才看得到印泥
  const stp = G.node(onDesk(.362, -1.31), 'stamp'); stp.scale.setScalar(.62);   // 12-12 使用者：「印章為啥不是圓形 印章卡明明是圓形」→ 印面原本 4.4 公分、蓋出來是一張方形郵票圖；縮成印面約 2.2 公分（剛好蓋進卡上的圓格），印子改成圓形朱印
  cyl(.016, .022, .02, M(0x6b4a33), stp, 0, .01, 0); cyl(.012, .014, .05, M(0x8a5a3a, { roughness: .5 }), stp, 0, .045, 0); ball(.018, M(0x8a5a3a, { roughness: .5 }), stp, 0, .075, 0);
  // 圓形朱印：外粗內細兩圈＋睡著的馬來貘（取郵票圖中間那隻貘，深色的地方上墨、白色鞍背留白），墨色有一點斑駁
  const stampC = canvas(256, 256, (g, w) => { const im = G.IMG['stamp-tapir.webp'], IN = [176, 46, 38];
    const t = canvas(196, 196, h => { h.save(); h.beginPath(); h.arc(98, 98, 90, 0, 7); h.clip(); h.fillStyle = '#fff'; h.fillRect(0, 0, 196, 196); if (im) h.drawImage(im, 24, 22, 212, 146, -4, 30, 204, 140); h.restore();
      const d = h.getImageData(0, 0, 196, 196), p = d.data; let sd = 7; const R = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < p.length; i += 4) { const L = .3 * p[i] + .59 * p[i + 1] + .11 * p[i + 2], a = Math.max(0, Math.min(1, (128 - L) / 50)) * p[i + 3] / 255; p[i] = IN[0]; p[i + 1] = IN[1]; p[i + 2] = IN[2]; p[i + 3] = 255 * a * (.72 + .28 * R()); }
      h.putImageData(d, 0, 0); });
    g.drawImage(t, 30, 30); g.strokeStyle = 'rgba(176,46,38,.92)'; g.lineWidth = 11; g.beginPath(); g.arc(w / 2, w / 2, 120, 0, 7); g.stroke(); g.lineWidth = 3; g.beginPath(); g.arc(w / 2, w / 2, 106, 0, 7); g.stroke(); });
  const decalM = new T.MeshBasicMaterial({ map: G.texFrom(stampC), transparent: true, opacity: .88, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  // 12-09：蓋章卡（一疊小卡，最上面一張）：印子只蓋在卡上 3×3 的格位、掛在卡片底下（拿起卡片會跟著走）；蓋滿 9 個換一張新的
  const sCard = onDesk(.165, -1.305, .1);
  // 卡面原本是一張什麼都沒印的素色卡，拿起來或檢視時只看到一片白 → 印上細框和九個蓋章的格位（位置跟下面蓋章的 3×3 格位一致）
  // 12-11：原本是兩張零厚度的平面 → 一疊卡片（側面看得到一張張卡邊，約 2.6 公釐）、最底下一張沒對齊；最上面那張的圖放大 2 倍、紙有纖維起伏
  const SCH = .0026, SCK = HI2 ? 2 : 1, scN = G.paperNormal ? G.paperNormal() : null;
  const scM = M(0xffffff, Object.assign({ roughness: .9, map: G.texFrom(canvas(480 * SCK, 320 * SCK, g => { const w = 480, h = 320; g.scale(SCK, SCK); G.paperFill(g, w, h, '#f3ead8'); g.strokeStyle = 'rgba(120,70,50,.55)'; g.lineWidth = 2; g.strokeRect(14, 14, w - 28, h - 28); g.lineWidth = .9; g.strokeRect(20, 20, w - 40, h - 40);
    g.setLineDash([5, 5]); g.strokeStyle = 'rgba(120,70,50,.45)'; g.lineWidth = 1.6; for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(w / 2 + ((i % 3) - 1) * .038 / .12 * w, h / 2 + (((i / 3) | 0) - 1) * .025 / .08 * h, 42, 0, 7); g.stroke(); } })) }, scN ? { normalMap: scN, normalScale: new T.Vector2(.3, .3) } : {}));
  { const st = new T.Mesh(G.bookMerge([G.bookBox(.12, SCH - .0004, .08, 0, .0004 + (SCH - .0004) / 2, 0, 0)]), G.bookPagesMat('#efe6d4')); st.castShadow = st.receiveShadow = true; sCard.add(st); }   // 一疊卡片
  box(.12, .0004, .08, M(0xe9e0cc, { roughness: .9 }), sCard, .0022, .0002, .0018).rotation.y = .02;   // 最底下那張沒對齊
  plane(.12, .08, scM, sCard, 0, SCH + .0001, 0).rotation.x = -Math.PI / 2;
  reg(sCard, { id: 'stampcard', zone: 'desk', name: '蓋章卡', verb: '拿起', kind: 'inspect', inspect: { d: .3, s: 1.6, face: 1 }, meterHi: 214 });
  W.decals = [];
  W.stamp = { t: -1 };
  reg(stp, { id: 'stamp', zone: 'desk', name: '印章', verb: '蓋一個', kind: 'use', use() {
    if (W.stamp.t >= 0 || sCard.parent !== S) return;   // 卡片拿在手上時不蓋
    if (W.decals.length >= 9) { W.decals.forEach(d => sCard.remove(d)); W.decals = []; AU.play('paper', P(sCard)); }   // 換一張新的
    const i = W.decals.length, slot = new T.Vector3(((i % 3) - 1) * .038 + rnd(-.003, .003), 0, (((i / 3) | 0) - 1) * .025 + rnd(-.002, .002));
    const wp = sCard.localToWorld(slot.clone()); W.stamp.t = 0; W.stamp.home = stp.position.clone(); W.stamp.at = [wp.x, wp.z]; W.stamp.slot = slot; } });
  W.anim.push(dt => {
    /* 12-11 晚 使用者：「蓋章後穿模」→ 起點、終點原本寫死在舊位置 (.6,-1.24)，桌面重擺之後那裡是筆記本，印章就插進去了；而且落下時會壓進卡片裡、半路瞬間跳高 3 公分。
       改成從它現在擺的地方拿起來、放回同一個地方：垂直拿高 11 公分（越得過筆記本、杯子）→ 平移 → 壓到卡面剛好碰到 → 停一下 → 拿高 → 回原位 */
    const s = W.stamp; if (s.t < 0) return; s.t += dt;
    const k = s.t, c = (a, b) => Math.max(0, Math.min(1, (k - a) / (b - a))), E = u => u * u * (3 - 2 * u), UP = .11;
    const go = E(c(.1, .52)) - E(c(.96, 1.4)), h = s.home, x = h.x + (s.at[0] - h.x) * go, z = h.z + (s.at[1] - h.z) * go;
    const y = h.y + UP * E(c(0, .22)) - (UP - SCH) * c(.5, .62) ** 2 + (UP - SCH) * E(c(.76, .98)) - UP * E(c(1.3, 1.54));
    stp.position.set(x, y, z);
    if (k > .62 && !s.done) { s.done = 1; AU.play('stamp', [x, TOPY, z]); const d = plane(.0225, .0225, decalM, sCard, s.slot.x, SCH + .0006 + W.decals.length * .00005, s.slot.z); d.rotation.x = -Math.PI / 2; d.rotation.z = rnd(-.25, .25); W.decals.push(d); G.say(W.decals.length >= 9 ? 'stampFull' : 'stamp', { once: W.decals.length < 9 }); }
    if (k > 1.54) { s.t = -1; s.done = 0; stp.position.copy(h); }
  });

  // ---- 收音機（窗台；12-09 晚 使用者：收音機不要搬，放回窗台 → 捲簾拿掉，遮光改成絲絨簾本身可以拉上） ----
  const RDP = [.2, WY1, -RZ + .07];   // 12-11 晚 x .42→.2：收音機成了常用的東西，原位從書桌正面看被檯燈罩擋住、按不到
  const rd = group(S, RDP[0], RDP[1], RDP[2], 0);
  const rdM = M(0x8a5a36, { roughness: .45 });
  rbox(.2, .14, .1, .025, rdM, rd, 0, .07, 0);
  const grillC = canvas(256, 256, (g, w, h) => { g.fillStyle = '#3a2a1c'; g.beginPath(); g.arc(128, 128, 120, 0, 7); g.fill(); g.strokeStyle = '#c9a46a'; g.lineWidth = 6; for (let r = 20; r < 120; r += 16) { g.beginPath(); g.arc(128, 128, r, 0, 7); g.stroke(); } });
  const gr = new T.Mesh(new T.CircleGeometry(.042, 32), M(0xffffff, { map: G.texFrom(grillC), roughness: .7 })); gr.position.set(-.04, .075, .051); rd.add(gr);
  const dialM = new T.MeshStandardMaterial({ color: 0xe8d8a8, emissive: 0x000000, roughness: .4 });
  rbox(.05, .03, .006, .003, dialM, rd, .06, .095, .05);
  const knobs = [cyl(.011, .011, .012, brass, rd, .045, .045, .055), cyl(.011, .011, .012, brass, rd, .075, .045, .055)]; knobs.forEach(k => k.rotation.x = Math.PI / 2);
  const ant = cyl(.002, .002, .22, M(0xb9bcc2, { metalness: .8, roughness: .3 }), rd, .07, .24, -.02); ant.rotation.z = -.35;
  AU.radio.pos = [RDP[0], RDP[1] + .08, RDP[2]];
  // 12-11 晚 使用者：「歌曲改成唱片機、收音機改成廣播」→ 歌搬到留聲機。節目在 casts.js
  // 12-15 使用者：「收音機播放邏輯也怪」→ 原本三個節目裝成三個台，播完自己跳到別台。改成三個真的不同的台：
  //   轉台一定從一個節目的開頭聽起；播完接同一台的下一個節目，不會自己換台；轉回來接著下一個節目，不重播剛聽過的；開著的時候第二顆鈕是〔關掉〕，不必轉完一圈
  const CAST = typeof CASTS !== 'undefined' && CASTS.length ? CASTS : [{ name: '沙沙沙', sub: '這個時段沒有節目', clips: [{}] }];
  const CNX = CAST.map(() => 0), CPR = CAST.map(c => [...new Set(c.clips.map(x => x.p))]);   // 每台下一個要播的節目、每台的節目單
  const rdo = W.radio = { i: -1, dialM, knobs };
  // 氣象照窗外的天氣挑一段（風大沒有專屬的，用「雲往東走」那段）
  const prog = i => { const c = CAST[i], p = CPR[i][CNX[i]++ % CPR[i].length], all = c.clips.filter(x => x.p === p); let kd = G.envState ? G.envState().kind : 'sunny'; if (kd === 'windy') kd = 'cloudy';
    const k = all.find(x => x.w === kd) || all[0]; AU.radio(k); G.toast(c.name, 3200, k.t || c.sub); };
  rdo.set = i => { rdo.i = i; const c = CAST[i]; dialM.emissive.set(c ? 0xffb050 : 0x000000); dialM.emissiveIntensity = .8; rdo.knobs[0].rotation.y += 1.2;
    if (!c) { AU.radio(null); return; }
    if (W.gram && W.gram.i >= 0) W.gram.go(-1);   // 留聲機讓開
    prog(i); };
  G.node(rd, 'radio', n => { if (n.Dial && n.Dial.isMesh) n.Dial.material = dialM; if (n.Knob) rdo.knobs = [n.Knob]; });
  const rdOff = () => { AU.play('click', AU.radio.pos); rdo.set(-1); G.toast('收音機關了'); };
  reg(rd, { id: 'radio', zone: 'window', name: '收音機', verb: () => rdo.i < 0 ? '打開' : '轉台', kind: 'use', use() {
    AU.play('click', AU.radio.pos); rdo.set((rdo.i + 1) % CAST.length); }, alt2: () => rdo.i < 0 ? null : { verb: '關掉', use: rdOff } });   // 關著：〔打開〕〔拿起〕；開著：〔轉台〕〔關掉〕
  AU.radio.onEnd = () => { if (rdo.i >= 0) prog(rdo.i); };

  // ---- 馬來貘 ----
  // 12-10 使用者：「馬來貘…應該體型放大一點」→ 模型 LEN .54→.66、窩外緣 .90×.68→1.02×.76；窩離窗牆只剩 3.6 公分 → 窩和貘一起往房內挪 4 公分
  // 12-10 深夜 配置 v2：窗邊左牆那段改成煙囪胸牆 → 窩和貘搬到爐床前、靠閱讀角那側（窩外緣 x -1.21～-.35、z -1.06～-.14，不擋門到書桌、門到扶手椅的路）；
  // 貘轉 180 度（窩是對稱的橢圓，照樣躺得進去）＝頭朝著火；窩本身不轉，名牌還是朝房間
  // 12-11 v3 repo嗎轉使用者：「貘窩擋在爐口正前面」、人走不到壁爐前 → 書桌椅（x ±.25、z 到 -.55）和扶手椅（x 到 -.93、z 從 .08）之間只留約 .68×.63 的入口，
  // 窩（.87×.93）放在這一塊怎麼擺都會把爐口前圍成死角 → 整個搬到扶手椅右手邊（閱讀角那側）；窩的橢圓原本斜 45°，轉 -45° 讓長邊順著前後（佔 .76×1.02），
  // 貘在窩裡偏 15° 朝向爐火。爐口正前方 x -1.44～-.82、z -1.45～-.85 整片空出來；扶手椅起身點改到扶手椅和爐床之間（game.js SEATS）
  // 12-11 v4 使用者：「不要擋手擋腳…包括馬來貘位置」→ 壁爐搬到左牆中段，窩放進胸牆靠門那側的壁龕（貼左牆、緊鄰爐床、在扶手椅左手邊），不在任何走道上；
  // 窩外緣 x -2.88～-2.10、z .80～1.84；貘頭朝爐火（往 -z、稍微偏向房間）
  const TPX = -2.49, TPZ = 1.32;
  const bed = G.node(group(S, TPX, 0, TPZ, -Math.PI / 4), 'petbed', () => W.bedTag && W.bedTag());   // 貘的窩（模型另外一件）
  const tp = G.node(group(S, TPX, .078, TPZ, 1.72), 'tapir');   // 12-09 晚 使用者：「跟畸形怪物一樣」→ 這裡不准再縮放（之前 1.72／1.72／1.95 非等比，臉壓扁、頭腳陷進窩邊）；大小、胖瘦一律在模型裡定（koros-3d/blender/assets/tapir.py 的 LEN），窩是配牠身長的橢圓（petbed.py） // 書桌左邊的角落（原本在書架前會擋路）
  const cushM = M(0xc96f52, { roughness: 1 });
  G.col(TPX - .39, TPZ - .52, TPX + .39, TPZ + .52);   // 窩外緣（窩 1.02×.76 橢圓轉正後外框 .76×1.02；右緣 -.93 剛好貼著扶手椅的框）
  // 12-10 使用者：「坐墊可能需要補個名牌」→ 窩邊朝房間那面縫一塊小布標，繡貘的名字（CONTENT.tapirName；沒填就是一塊空白布標）。
  // 12-11 晚 使用者：「馬來貘名牌呢？」→ 窩搬到壁龕後，布標還照舊窩的位置貼，浮在窩外 12 公分、埋進扶手椅裡看不到；而且貼在外壁下緣，站著本來就看不清。
  // 改成模型載入後用射線量窩的表面，縫在人走得到的那一側（朝爐火前面）的窩邊上緣，布面跟著窩邊起伏，站著低頭就讀得到
  {
    const nm = filled(C.tapirName) ? String(C.tapirName) : '';
    // 12-14：原本是一塊純白底、紅虛線框、麥克筆字的牌子，近看像貼紙 → 棉布布標：本色棉布經緯、四邊摺邊、一針一針的車縫線、名字是緞面繡（斜的繡線、微微浮起）
    const BTK = HI2 ? 2 : 1, tagC = canvas(320 * BTK, 128 * BTK, g => { const w = 320, h = 128; g.scale(BTK, BTK); let s = 9241; const R = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
      g.fillStyle = '#d6c8aa'; g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 2) { g.fillStyle = `rgba(92,74,48,${.05 + R() * .09})`; g.fillRect(0, y, w, 1); }
      for (let x = 0; x < w; x += 2) { g.fillStyle = `rgba(255,250,236,${.04 + R() * .1})`; g.fillRect(x, 0, 1, h); }                                         // 棉布經緯
      for (let k = 0; k < 10; k++) { const x = R() * w, y = R() * h, r = 20 + R() * 46, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(96,74,44,${.04 + R() * .06})`); gr.addColorStop(1, 'rgba(96,74,44,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }   // 用久了的深淺
      g.strokeStyle = 'rgba(70,52,30,.2)'; g.lineWidth = 7; g.strokeRect(0, 0, w, h); g.strokeStyle = 'rgba(255,248,230,.16)'; g.lineWidth = 1; g.strokeRect(4.5, 4.5, w - 9, h - 9);   // 四邊往裡摺的摺邊
      const ln = (x0, y0, x1, y1) => { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
      const stitch = (x0, y0, x1, y1) => { const n = Math.round(Math.hypot(x1 - x0, y1 - y0) / 12.5), dx = (x1 - x0) / n, dy = (y1 - y0) / n; g.lineCap = 'round';
        for (let k = 0; k < n; k++) { const j = (R() - .5) * .9, ax = x0 + dx * (k + .16) + (dy ? j : 0), ay = y0 + dy * (k + .16) + (dx ? j : 0), bx = x0 + dx * (k + .82) + (dy ? j : 0), by = y0 + dy * (k + .82) + (dx ? j : 0);
          g.strokeStyle = 'rgba(40,24,14,.34)'; g.lineWidth = 3.2; ln(ax + .5, ay + 1.1, bx + .5, by + 1.1);       // 線壓進布裡的影子
          g.strokeStyle = '#7a2e25'; g.lineWidth = 2.5; ln(ax, ay, bx, by);
          g.strokeStyle = 'rgba(236,160,138,.42)'; g.lineWidth = .8; ln(ax + .4, ay - .55, bx - .4, by - .55); } };
      stitch(13, 11.5, w - 13, 11.5); stitch(w - 11.5, 13, w - 11.5, h - 13); stitch(w - 13, h - 11.5, 13, h - 11.5); stitch(11.5, h - 13, 11.5, 13);
      if (nm) { const fs = nm.length > 3 ? 54 : 80, tl = canvas(w * BTK, h * BTK, t => { t.scale(BTK, BTK); t.font = `700 ${fs}px ${FONT.hand}`; t.textAlign = 'center'; t.textBaseline = 'middle'; t.fillStyle = '#26304a'; t.fillText(nm.slice(0, 6), w / 2, h / 2 + 3);
          t.globalCompositeOperation = 'source-atop'; t.lineWidth = .9; let q = 0; for (let x = -h; x < w + h; x += 2.4) { t.strokeStyle = (q++ & 1) ? 'rgba(150,168,214,.34)' : 'rgba(8,12,28,.3)'; t.beginPath(); t.moveTo(x, h); t.lineTo(x + h * .5, 0); t.stroke(); } });   // 緞面繡：一道道斜的繡線
        g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.shadowColor = 'rgba(30,20,10,.5)'; g.shadowBlur = 2.5 * BTK; g.shadowOffsetX = .8 * BTK; g.shadowOffsetY = 1.6 * BTK; g.drawImage(tl, 0, 0); g.restore(); } });
    const tagM = M(0xffffff, { map: G.texFrom(tagC), roughness: 1, side: T.DoubleSide });
    W.bedTag = () => {
      if (W.bedTagMesh) return; bed.updateWorldMatrix(true, true);
      const ms = [], V = (x, y, z) => new T.Vector3(x, y, z), rc = new T.Raycaster(); bed.children.forEach(c => { if (c.visible && !c.userData.swappedOut) c.traverse(o => { if (o.isMesh) ms.push(o); }); });
      const out = V(.82, 0, -.57).normalize(), re = 1 / Math.hypot(out.x / .39, out.z / .52), on = V(out.x / .1521, 0, out.z / .2704).normalize(), from = V(on.x * .62, .78, on.z * .62).normalize(), aim = V(TPX, .12, TPZ).addScaledVector(out, re * .84);   // out＝窩邊的哪一側（世界座標），re＝那一側窩外緣有多遠，on＝窩邊在那裡朝外的方向（名牌順著滾邊擺正）
      const cast = (p, d) => { rc.set(p.clone().addScaledVector(d, .4), d.clone().negate()); const q = rc.intersectObjects(ms, false)[0]; return q ? q.point : null; };
      const u0 = V(0, 1, 0).addScaledVector(from, -from.y).normalize(), r0 = u0.clone().cross(from), at = (x, y) => cast(aim.clone().addScaledVector(r0, x).addScaledVector(u0, y), from);
      const cp = at(0, 0), pl = at(-.06, 0), pr = at(.06, 0), pb = at(0, -.025), pt = at(0, .025); if (!cp || !pl || !pr || !pb || !pt) return;
      const R = pr.sub(pl).normalize(), U = pt.sub(pb).normalize(), N = R.clone().cross(U).normalize(); U.copy(N).cross(R).normalize();
      const TW = .15, TH = .06, NX = 20, NY = 8, H = [];
      for (let k = 0; k < (NX + 1) * (NY + 1); k++) H.push(-1);
      const mF = new T.Matrix4().makeBasis(R, U, N).setPosition(cp).invert(), mm = new T.Matrix4(), v3 = V(0, 0, 0);   // 窩的每個頂點換到名牌的座標裡，記下名牌每一格底下最高多高（滾邊只有 3 公釐粗，用射線抽樣會漏掉、從布裡穿出來）
      ms.forEach(m => { const a = m.geometry.attributes.position; mm.multiplyMatrices(mF, m.matrixWorld);
        for (let k = 0; k < a.count; k++) { v3.fromBufferAttribute(a, k).applyMatrix4(mm); const gx = (v3.x / TW + .5) * NX, gy = (.5 - v3.y / TH) * NY; if (gx < -1 || gy < -1 || gx > NX + 1 || gy > NY + 1 || Math.abs(v3.z) > .02) continue;
          for (let y = Math.floor(gy); y <= Math.floor(gy) + 1; y++) for (let x = Math.floor(gx); x <= Math.floor(gx) + 1; x++) if (x >= 0 && y >= 0 && x <= NX && y <= NY) { const q = y * (NX + 1) + x; if (v3.z > H[q]) H[q] = v3.z; } } });
      for (let t = 0; t < 30 && H.includes(-1); t++) { const h0 = H.slice(); h0.forEach((v, k) => { if (v !== -1) return; const i = k % (NX + 1), j = (k / (NX + 1)) | 0; let a = 0, n = 0; for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) { const q = (j + y) * (NX + 1) + i + x; if (i + x >= 0 && i + x <= NX && j + y >= 0 && j + y <= NY && h0[q] !== -1) { a += h0[q]; n++; } } if (n) H[k] = a / n; }); }   // 沒有頂點的格子跟鄰格補平
      const id = (i, j) => Math.max(0, Math.min(NY, j)) * (NX + 1) + Math.max(0, Math.min(NX, i)), blur = a => a.map((v, k) => { const i = k % (NX + 1), j = (k / (NX + 1)) | 0; let t = 0; for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) t += a[id(i + x, j + y)]; return t / 9; });
      let z = blur(blur(blur(H))); z = blur(z.map((v, k) => Math.max(v, H[k]))).map((v, k) => Math.max(v, H[k]) + .0015);   // 跟著窩邊的大起伏走，小皺摺繃過去，不會穿進布裡
      const tg = new T.PlaneGeometry(TW, TH, NX, NY), tp2 = tg.attributes.position; for (let k = 0; k < tp2.count; k++) tp2.setZ(k, z[k]); tg.computeVertexNormals();
      const tag = W.bedTagMesh = new T.Mesh(tg, tagM), m4 = new T.Matrix4().makeBasis(R, U, N).setPosition(cp); m4.premultiply(new T.Matrix4().copy(bed.matrixWorld).invert()); m4.decompose(tag.position, tag.quaternion, tag.scale);
      tag.receiveShadow = true; tag.userData.keep = true; bed.add(tag);
    };
  }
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
  const zzz = new T.Sprite(new T.SpriteMaterial({ map: zzzTex, transparent: true, opacity: 0, depthWrite: false })); zzz.scale.set(.1, .1, 1); zzz.userData.keep = true; tp.add(zzz);
  zzz.visible = false;   // 12-10 使用者：「馬來貘的 zzz 特效移除」→ 不顯示（只留打呼聲）
  W.tapir = { root: tp, body, head: thead, snout, poke: 0, n: 0, zzz, zk: 0, y0: .03 };
  G.node(tp, 'tapir', n => { if (n.Body) { W.tapir.body = n.Body; W.tapir.y0 = n.Body.position.y; } if (n.Head) W.tapir.head = n.Head; if (n.Snout) W.tapir.snout = n.Snout; });
  const tpDef = reg(tp, { id: 'tapir', zone: 'tapir', name: '馬來貘', verb: '戳一下', kind: 'use', use() { const tpr = W.tapir; tpr.poke = 1; tpr.kind = tpr.n++ % 3; tpr.zk = 1; AU.play(tpr.kind === 1 ? 'squeak' : 'huff', P(tp)); G.say('tapir'); } }).userData.def;
  // 貘的窩併進「馬來貘」這件：窩的模型載入後，點到窩也是戳貘（core.js swapModel 會往上找 isItem）
  bed.userData.isItem = true; bed.userData.def = tpDef;
  W.anim.push((dt, t) => {
    // 12-09 晚 使用者：「晃動等動作很不自然 還不如不動」→ 呼吸、晃頭、鼻子抖、被戳的彈跳全部拿掉，只留聲音、台詞和 zzz
    const a = W.tapir;
    let sy = 1, rz = 0, jy = 0, hz = -.12;
    if (a.poke > 0) { const k = 1 - a.poke;
      a.poke = Math.max(0, a.poke - dt * .7); }
    a.body.scale.set(1, sy, 1); a.body.rotation.x = rz; a.body.position.y = a.y0 + jy; a.head.rotation.z = hz; a.snout.rotation.z = 0;
    a.zk = Math.max(0, a.zk - dt * .35); const zl = (t * .25) % 1, zv = Math.max(a.zk, .35);
    a.zzz.position.set(.2 + zl * .07, .2 + zl * .2, 0); a.zzz.material.opacity = Math.sin(zl * Math.PI) * zv;
  });

  /* ================= 軟木板（經歷，左牆） ================= */
  // 12-10 深夜 配置 v2：原本那段左牆變成煙囪胸牆 → 移到閱讀區上方（扶手椅 z .50、小圓桌 z 1.22 的中線），坐在扶手椅回頭就看得到
  // 12-11 v4：壁龕只有 125 公分寬，板子含框 122 公分塞不下 → 掛到前牆、扶手椅正後上方（中心 x -1.55；坐在扶手椅回頭就看得到，從房間中央正面看得到）
  // 12-11 v4 協調轉：扶手椅、貘窩上方的人搆不到便條 → 跟《憂鬱 I》對調：板子掛到前牆小圓桌右上方、信插左邊（人站在桌子右邊就伸手拿得到），版畫掛扶手椅正上方；落地燈搬到扶手椅左後角
  const cb = G.node(group(S, -.38, 1.62, RZ - .02, Math.PI), 'corkboard'); W.cork = cb;   // 中心 x -.38：含框 -.99～+.23，右邊離信插（.30）7 公分
  // 12-10 使用者：「工作版與上面的紙也請優化」→ 原本 130×50 的扁長條、四張一樣的卡通便條排一列，像佔位。改成 115×72 的真軟木板，紙張分四種真的紙（索引卡、方格紙、黃色橫線便箋、厚卡紙），
  // 紙有下緣微翹、陰影，圖釘做成真的推釘；下排補兩張沒有字的工作草圖（系統架構塗鴉、時程條）跟幾顆備用圖釘，板子看起來是天天在用的
  const cbW = 1.15, cbH = .72;
  // 12-09：寫實軟木塞（a/cork-real.webp，1 px = 1 mm，程式產生）＋深色木框；舊的卡通圖 cork-board.webp 不再用
  // 12-11 精修（協調）：軟木圖換成可重複鋪的 2048（1 像素＝0.2 公釐，一張鋪 40.96 公分，tools\make_cork_fine.py 產生），照實際大小重複鋪；板框原本是整條拉伸的程式木紋，走近看糊成鋸齒 → 改用畫框那張木紋（a/frame-wood.webp＋法線，跟畫框共用同一份），照木條長度鋪、紋路順著木條
  const corkT = G.tex('cork-real.webp'), fw = .036, fd = .028;
  corkT.wrapS = corkT.wrapT = T.RepeatWrapping; corkT.repeat.set((cbW - fw * 2) / .4096, (cbH - fw * 2) / .4096);
  plane(cbW - fw * 2 + .004, cbH - fw * 2 + .004, M(0xffffff, { map: corkT, bumpMap: corkT, bumpScale: .0007, roughness: .95 }), cb, 0, 0, .012).receiveShadow = true;
  // 12-11 協調：框原本用 frame-wood 圖，偏粉灰又滿是凹坑像漂流木 → 跟護牆板同一種深胡桃木（平滑的木紋、顏色壓深），小畫框共用
  woodTex.wrapS = woodTex.wrapT = T.RepeatWrapping;
  const cbFrameM = W.walnutM = M(0xffffff, { map: woodTex, color: 0x6a4a34, roughness: .4 });
  [[0, cbH / 2 - fw / 2, cbW, fw], [0, -cbH / 2 + fw / 2, cbW, fw], [-cbW / 2 + fw / 2, 0, fw, cbH - fw * 2], [cbW / 2 - fw / 2, 0, fw, cbH - fw * 2]]
    .forEach(([x, y, w, h]) => { const g = new T.BoxGeometry(w, h, fd), uv = g.attributes.uv, F = [[fd, h], [fd, h], [w, fd], [w, fd], [w, h], [w, h]];
      for (let i = 0; i < uv.count; i++) { const f = F[(i / 4) | 0], u = uv.getX(i) * f[0] / .3 + x * 1.7, v = uv.getY(i) * f[1] / .3 + y * 2.3; if (h > w) uv.setXY(i, v * .5, u); else uv.setXY(i, u * .5, v); }
      const o = new T.Mesh(g, cbFrameM); o.position.set(x, y, fd / 2 - .002); o.castShadow = o.receiveShadow = true; cb.add(o); });
  box(cbW - .06, cbH - .08, .02, M(0x3d2317, { roughness: .5 }), cb, 0, 0, 0);
  const cardPos = [[-.37, .1, .05], [-.11, .12, -.035], [.15, .085, .03], [.4, .11, -.05]];
  const PAPER = ['index', 'graph', 'legal', 'card'];   // 四張四種紙
  // 紙的底：真紙紋（paper.webp）＋各自的印刷線；邊緣略暗；legal 頂端是從便箋本撕下來的毛邊
  const corkPaper = (g, w, h, kind, yellowed) => {
    const tint = { index: '#f8f4e9', graph: '#f4f5ef', legal: '#f3e6a2', card: '#efe6d2' }[kind] || '#f6f1e4';
    G.paperFill(g, w, h, tint);
    if (kind === 'index') { g.strokeStyle = 'rgba(70,110,170,.45)'; g.lineWidth = 1.4; for (let y = 132; y < h - 10; y += 30) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } g.strokeStyle = 'rgba(190,60,60,.6)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 94); g.lineTo(w, 94); g.stroke(); }
    if (kind === 'graph') { g.strokeStyle = 'rgba(80,140,130,.28)'; g.lineWidth = 1; for (let x = 6; x < w; x += 15) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 6; y < h; y += 15) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } }
    if (kind === 'legal') { g.strokeStyle = 'rgba(70,100,160,.4)'; g.lineWidth = 1.3; for (let y = 70; y < h - 8; y += 28) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } g.strokeStyle = 'rgba(200,70,70,.55)'; [26, 31].forEach(x => { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }); }
    if (yellowed) { g.save(); g.globalCompositeOperation = 'multiply'; g.fillStyle = 'rgba(228,200,140,.35)'; g.fillRect(0, 0, w, h); g.restore(); }
    const vg = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .35, w / 2, h / 2, Math.max(w, h) * .75); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(90,70,40,.18)'); g.fillStyle = vg; g.fillRect(0, 0, w, h);
    if (kind === 'legal') { g.save(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.moveTo(0, 0); for (let x = 0; x <= w; x += 6) g.lineTo(x, 2 + Math.random() * 5); g.lineTo(w, 0); g.fill(); g.restore(); }
  };
  // 紙的形狀：上緣被圖釘釘住，越往下越翹離板子一點；兩個下角各自翹一點（front/back 共用同一個形狀）
  const curlGeo = (w, h, seed, back) => { const geo = new T.PlaneGeometry(w, h, 6, 8), p = geo.attributes.position, a = .002 + (seed % 5) * .0009, b = .003 + (seed % 3) * .0012;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), v = (h / 2 - y) / h, u = (back ? -x : x) / w;   /* 背面那片會轉 180°：用鏡像位置算翹度，兩片才貼合 */ const d = v * v * a + Math.max(0, v - .6) * (u < 0 ? -u : 0) * b * 2 + Math.max(0, v - .7) * (u > 0 ? u : 0) * b;
      p.setZ(i, back ? -d + .0004 : d); }
    geo.computeVertexNormals(); return geo; };
  // 推釘：塑膠握柄＋圓頭，斜一點插進軟木
  const pushPin = (parent, x, y, col, tilt = .25) => { const pg = group(parent, x, y, .002); pg.rotation.x = -tilt; pg.rotation.z = (x * 37 % 1) - .5;
    const pm = M(col, { roughness: .35 }); pm.color.convertSRGBToLinear();   /* 12-14：顏色原本被當線性值，紅變粉紅、綠變薄荷 */ cyl(.0016, .0016, .006, M(0xc8c8c8, { metalness: .9, roughness: .3 }), pg, 0, 0, .002).rotation.x = Math.PI / 2;
    cyl(.0055, .0045, .005, pm, pg, 0, 0, .007).rotation.x = Math.PI / 2; cyl(.0035, .0035, .007, pm, pg, 0, 0, .012).rotation.x = Math.PI / 2; ball(.006, pm, pg, 0, 0, .017, 1, 1, .55).castShadow = true; return pg; };
  // 12-09：4 張便條，一張一個領域。正面手寫標題＋一張程式畫的圖（看圖就知道是哪種事），背面是一次實際的狀況（F 翻面）
  // 圖釘顏色＝書架頂層工作筆記書背膠帶的顏色（W.PIN 共用）
  const PIN = W.PIN = { red: '#c0392b', blue: '#2f5f9a', green: '#3c7a4a', yellow: '#d9b23a' };
  const drawCardArt = (g, cd) => {
    g.strokeStyle = '#3b3128'; g.fillStyle = '#3b3128'; g.lineWidth = 2.5; g.font = `18px ${FONT.hand}`;
    const arrow = (x1, y1, x2, y2) => { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); const a = Math.atan2(y2 - y1, x2 - x1); g.beginPath(); g.moveTo(x2, y2); g.lineTo(x2 - 10 * Math.cos(a - .45), y2 - 10 * Math.sin(a - .45)); g.moveTo(x2, y2); g.lineTo(x2 - 10 * Math.cos(a + .45), y2 - 10 * Math.sin(a + .45)); g.stroke(); };
    if (cd.draw === 'flow') { [0, 1, 2, 3].forEach(i => { const y = 190 + i * 52; if (i === 3) g.setLineDash([6, 5]); g.strokeRect(95, y, 110, 34); g.setLineDash([]); if (i < 3) { g.fillRect(112, y + 14, 60 + (i * 13) % 20, 3); arrow(150, y + 34, 150, y + 50); } }); }
    if (cd.draw === 'wiring') { g.strokeRect(36, 220, 74, 60); g.strokeRect(190, 220, 74, 60); g.save(); g.globalAlpha = .25; arrow(110, 262, 190, 266); g.restore(); arrow(110, 246, 190, 246); g.font = `17px ${FONT.hand}`; text(g, cd.wire || '', 40, 318, 230, 24, { max: 3 }); }
    if (cd.draw === 'ledger') { g.lineWidth = 1.6; for (let r = 0; r <= 6; r++) { g.beginPath(); g.moveTo(40, 196 + r * 30); g.lineTo(260, 196 + r * 30); g.stroke(); } [40, 120, 200, 260].forEach(x => { g.beginPath(); g.moveTo(x, 196); g.lineTo(x, 376); g.stroke(); }); for (let r = 0; r < 6; r++) g.fillRect(48, 206 + r * 30, 30 + (r * 17) % 36, 3), g.fillRect(208, 206 + r * 30, 22 + (r * 7) % 20, 3); }
    if (cd.draw === 'checklist') { ['建置', '掃描', '測試', '部署'].forEach((t, i) => { const y = 214 + i * 44; g.strokeRect(46, y - 20, 22, 22); if (i < 3) { g.beginPath(); g.moveTo(50, y - 9); g.lineTo(56, y - 2); g.lineTo(70, y - 24); g.stroke(); } g.font = `24px ${FONT.hand}`; g.fillText(t, 84, y); }); }
  };
  W.cards = [];
  (C.corkCards || []).forEach((cd, i) => {
    const kind = PAPER[i % PAPER.length];
    const CK = HI2 ? 2 : 1, pn = G.paperNormal ? G.paperNormal() : null, pnO = pn ? { normalMap: pn, normalScale: new T.Vector2(.35, .35) } : {};   // 12-11：畫布放大 2 倍（拿下來近看原本是糊的）、紙有纖維起伏、標題不用粗體
    const cc = canvas(300 * CK, 420 * CK, g => { const w = 300, h = 420; g.scale(CK, CK); corkPaper(g, w, h, kind, cd.yellowed); g.fillStyle = '#2a2622'; g.font = `26px ${FONT.hand}`; text(g, cd.title || '', 34, 70, 236, 32, { max: 2 }); g.save(); g.translate(0, -18); drawCardArt(g, cd); g.restore(); });
    const cbk = canvas(300 * CK, 420 * CK, g => { const w = 300, h = 420; g.scale(CK, CK); corkPaper(g, w, h, kind === 'legal' ? 'legal' : 'card', cd.yellowed); g.fillStyle = '#3b3128'; g.font = `24px ${FONT.hand}`; text(g, cd.back || '', 40, 80, 230, 34, { max: 9 }); });
    const c = group(cb, cardPos[i][0], cardPos[i][1], .03); c.rotation.z = cardPos[i][2];
    const ci = group(c);
    const cw = kind === 'card' ? .18 : kind === 'legal' ? .2 : .19, chh = cw * 1.4;
    const fm = new T.Mesh(curlGeo(cw, chh, i + 1), M(0xffffff, Object.assign({ map: G.texFrom(cc), roughness: .92, transparent: true, alphaTest: .3, side: T.FrontSide }, pnO))); fm.castShadow = true; ci.add(fm);
    const bm = new T.Mesh(curlGeo(cw, chh, i + 1, 1), M(0xffffff, Object.assign({ map: G.texFrom(cbk), roughness: .92, transparent: true, alphaTest: .3 }, pnO))); bm.rotation.y = Math.PI; ci.add(bm);
    pushPin(c, 0, chh / 2 - .016, PIN[cd.pin] || PIN.red);
    const fl = flipper(ci);
    reg(c, { id: cd.id, zone: 'cork', drawn: 1, name: '便條', verb: '拿下來', kind: 'inspect', inspect: { d: .38, s: 1.05 },
      card: () => ({ t: '便條', sub: '', body: RS ? RS.cork(cd) : `<p class="q">${esc(cd.title)}</p>` + (cd.wire ? `<p class="tag">${esc(cd.wire)}</p>` : '') + `<p class="tag">背面</p><p class="hand">${esc(cd.back)}</p>` }),
      alt: filled(cd.back) ? { label: '翻面', key: 'F', run() { fl.t = fl.t ? 0 : 1; AU.play('paper', null); } } : undefined, onInspect: () => AU.play('paper', null), onPut() { fl.t = 0; } });   // 12-11 背面還沒有文案就不給翻面（翻過去是一張白紙）
    W.cards.push(c);
  });
  { // 下排兩張草圖（只有線條，不寫字）：方格紙上的系統架構塗鴉（方框、資料庫圓柱、箭頭）；索引卡上的時程條
    const ink = (g, lw = 2.4) => { g.strokeStyle = '#2d3a55'; g.fillStyle = '#2d3a55'; g.lineWidth = lw; g.lineCap = 'round'; g.lineJoin = 'round'; };
    const arr = (g, x1, y1, x2, y2) => { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); const a = Math.atan2(y2 - y1, x2 - x1); g.beginPath(); g.moveTo(x2, y2); g.lineTo(x2 - 11 * Math.cos(a - .45), y2 - 11 * Math.sin(a - .45)); g.moveTo(x2, y2); g.lineTo(x2 - 11 * Math.cos(a + .45), y2 - 11 * Math.sin(a + .45)); g.stroke(); };
    const sk1 = canvas(420, 280, (g, w, h) => { corkPaper(g, w, h, 'graph'); ink(g);
      g.strokeRect(36, 46, 86, 56); g.strokeRect(36, 170, 86, 56); g.strokeRect(186, 104, 96, 66);
      g.beginPath(); g.ellipse(352, 98, 30, 10, 0, 0, 7); g.stroke(); g.beginPath(); g.moveTo(322, 98); g.lineTo(322, 156); g.moveTo(382, 98); g.lineTo(382, 156); g.stroke(); g.beginPath(); g.ellipse(352, 156, 30, 10, 0, 0, Math.PI); g.stroke();
      arr(g, 122, 76, 184, 122); arr(g, 122, 198, 184, 154); arr(g, 282, 130, 318, 122);
      g.setLineDash([7, 6]); arr(g, 234, 172, 234, 236); g.setLineDash([]); g.strokeRect(196, 238, 76, 30);
      g.strokeStyle = '#b8402f'; g.lineWidth = 3; g.beginPath(); g.ellipse(234, 137, 66, 48, -.06, 0, 7); g.stroke(); });   // 紅筆圈起中間那塊
    const sk2 = canvas(360, 240, (g, w, h) => { corkPaper(g, w, h, 'index'); ink(g, 2);
      [[30, 120], [90, 150], [150, 70], [190, 110], [250, 80]].forEach(([x, len], k) => { const y = 120 + k * 22; g.globalAlpha = .85; g.fillRect(x, y, len, 11); g.globalAlpha = 1; });
      g.strokeStyle = '#b8402f'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(232, 104); g.lineTo(232, 230); g.stroke(); });
    [[sk1, .21, .14, -.3, -.2, -.035, 0x2f5f9a, 'graph'], [sk2, .16, .107, .31, -.205, .045, 0xd9b23a, 'index']].forEach(([cv, w, h, x, y, rz, pc], k) => {
      const g2 = group(cb, x, y, .03); g2.rotation.z = rz;
      const m = new T.Mesh(curlGeo(w, h, k + 7), M(0xffffff, { map: G.texFrom(cv), roughness: .92 })); m.castShadow = true; g2.add(m);
      pushPin(g2, -w / 2 + .02, h / 2 - .014, pc); if (k === 0) pushPin(g2, w / 2 - .02, h / 2 - .014, pc, .1); });
    pushPin(cb, .06, -.25, 0x3c7a4a, .05); pushPin(cb, .09, -.22, 0xc0392b, .4); pushPin(cb, .48, -.29, 0xf2efe6, .15);   // 插著備用的圖釘
  }
  const cbHit = G.rbox(cbW, cbH, .01, 0, new T.MeshBasicMaterial({ visible: false }), cb, 0, 0, -.005);
  reg(cbHit, { id: 'corkboard', zone: 'cork', name: '軟木板', verb: '走近看', kind: 'focus', focus: 'corkboard', viewRoot: cb });   // 點擊用隱形板，檢視時顯示整塊板子

  /* ================= 牆上的時鐘 ================= */
  const clk = G.node(group(S, 1.52, 1.85, -RZ + .02), 'clock');   // 12-09 晚：絲絨簾外緣到 1.21，時鐘往右讓開
  cyl(.15, .15, .03, M(0x6b4a33, { roughness: .5 }), clk, 0, 0, .015).rotation.x = Math.PI / 2;
  const faceC = canvas(256, 256, (g, w, h) => { g.fillStyle = '#f6efe2'; g.beginPath(); g.arc(128, 128, 124, 0, 7); g.fill(); g.fillStyle = '#2a2622'; g.font = `700 26px ${FONT.serif}`; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let i = 1; i <= 12; i++) { const a = i / 12 * Math.PI * 2; g.fillText(i, 128 + Math.sin(a) * 96, 128 - Math.cos(a) * 96); } });
  const face = new T.Mesh(new T.CircleGeometry(.135, 48), M(0xffffff, { map: G.texFrom(faceC), roughness: .6 })); face.position.z = .031; clk.add(face);
  const handM = M(0x2a2622);
  const mkHand = (len, w) => { const g = group(clk, 0, 0, .035); box(w, len, .003, handM, g, 0, len / 2 - .01, 0); return g; };
  const hH = mkHand(.07, .008), hM = mkHand(.105, .005), hS = mkHand(.11, .002); hS.children[0].material = M(0xa3362c);
  AU.setClock([1.52, 1.98, -RZ + .05]);   // 12-09：聲音跟著時鐘本體（早就移到 x 1.52）
  W.clock = { h: hH, m: hM, s: hS };
  /* 12-11 晚 協調：鐘面是平的印刷面 → 做出深度。模型本身不動，掛上去的：黃銅錶圈、微凸的玻璃、指針墊高離開鐘面。
     指針離鐘面只有幾公釐，影子圖畫不出來 → 指針與錶圈落在鐘面上的影子用貼片（跟著指針轉）；真的影子關掉 */
  const clockDepth = n => {
    const df = n.DialFace; if (!df || !df.parent) return;
    const cg = new T.Group(); cg.position.copy(df.position); df.parent.add(cg);                                     // 鐘面中心，z 0＝鐘面
    const flat = (geo, mat, z, ro) => { const m = new T.Mesh(geo, mat); m.position.z = z; m.renderOrder = ro; m.castShadow = false; m.receiveShadow = false; cg.add(m); return m; };
    const bz = new T.Mesh(new T.LatheGeometry([[.1418, -.004], [.1418, .0034], [.1398, .0074], [.1362, .0098], [.1326, .0105], [.129, .0099], [.1268, .0083], [.126, .006], [.126, .0002]].map(p => new T.Vector2(p[0], p[1])), 72),
      M(0xa5813f, { metalness: .88, roughness: .32, side: T.DoubleSide }));
    bz.rotation.x = Math.PI / 2; bz.receiveShadow = true; cg.add(bz);                                               // 錶圈：外牆、圓肩、頂、往裡收到玻璃座
    // 錶圈在鐘面邊上的影子（上緣深、下緣淺）
    const rimT = G.texFrom(canvas(256, 256, g => { const gr = g.createRadialGradient(128, 136, 96, 128, 128, 128); gr.addColorStop(0, 'rgba(20,14,8,0)'); gr.addColorStop(.55, 'rgba(20,14,8,.1)'); gr.addColorStop(1, 'rgba(20,14,8,.62)'); g.fillStyle = gr; g.beginPath(); g.arc(128, 128, 128, 0, 7); g.fill(); }));
    flat(new T.CircleGeometry(.1262, 64), new T.MeshBasicMaterial({ map: rimT, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), .0004, 1);
    // 指針墊高（時針 3.5、分針 5.5、秒針 7 公釐），軸心拉長；各自一片影子貼在鐘面上，往右下偏
    const sdM = new T.MeshBasicMaterial({ color: 0x140e08, transparent: true, opacity: .26, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    W.clock.sd = [['HourHand', .0035], ['MinuteHand', .0055], ['SecondHand', .007]].map(([k, z]) => { const hd = n[k]; if (!hd) return null; hd.position.z = df.position.z + z;
      const sg = new T.Group(); sg.position.set(z * .55, -z * .8, .0006); cg.add(sg);
      hd.traverse(o => { o.userData.shStatic = 1; if (o.isMesh) { o.castShadow = false; const s = new T.Mesh(o.geometry, sdM); s.renderOrder = 2; s.scale.set(1.25, 1.01, 1); sg.add(s); } });
      return [hd, sg]; }).filter(Boolean);
    if (n.HandPin) { n.HandPin.scale.y = 1.9; n.HandPin.traverse(o => { if (o.isMesh) o.castShadow = false; }); flat(new T.CircleGeometry(.0062, 20), sdM, .0005, 2).position.set(.002, -.003, .0005); }
    // 玻璃：微凸的球面一片（只加反光，不遮鐘面）
    const Rg = 1.326, gl = new T.Mesh(new T.SphereGeometry(Rg, 48, 5, 0, Math.PI * 2, 0, .09517), new T.MeshStandardMaterial({ color: 0x0a0a0a, metalness: 1, roughness: .05, transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
    // 12-15 物件精修回報「時鐘玻璃貼近正面看中間一片白」：玻璃太霧（粗糙 .22），吊燈、窗戶的倒影糊成一大片蓋住 5、6 → 改成光滑：倒影小而清楚，像真的玻璃
    gl.material.userData.envK = .8; gl.rotation.x = Math.PI / 2; gl.position.z = .006 + .006 - Rg; gl.renderOrder = 4; gl.castShadow = false; gl.receiveShadow = false; cg.add(gl);
  };
  G.node(clk, 'clock', n => { if (n.HourHand) W.clock.h = n.HourHand; if (n.MinuteHand) W.clock.m = n.MinuteHand; if (n.SecondHand) W.clock.s = n.SecondHand; clockDepth(n); });
  // 時鐘讀 G.clockNow()：窗外選了夜晚，鐘就不會停在下午；12-10 起跟真實時間一樣，不再走快
  W.anim.push(() => { const d = G.clockNow(), s = d.getSeconds() + d.getMilliseconds() / 1000, m = d.getMinutes() + s / 60, h = (d.getHours() % 12) + m / 60, c = W.clock; c.s.rotation.z = -s / 60 * Math.PI * 2; c.m.rotation.z = -m / 60 * Math.PI * 2; c.h.rotation.z = -h / 12 * Math.PI * 2; if (c.sd) for (const [hd, sg] of c.sd) sg.rotation.z = hd.rotation.z; });
  reg(clk, { id: 'clock', zone: 'window', name: '時鐘', verb: '看時間', kind: 'use', use() { AU.play('chime', [1.52, 1.98, -1.95]); G.toast(`鐘上 ${hhmm(G.clockNow())}`); } });

  /* ================= 盆栽 ================= */
  reg(G.node(group(S, 1.62, 0, -1.62), 'sidetable'), { id: 'sidetable', zone: 'window', name: '邊桌', verb: '檢視', kind: 'view' });   // 角落邊桌（模型），盆栽放上面；只能檢視
  // 字紙簍：每撿一團，輪流攤開一句他回信寫壞的版本（CONTENT.drafts）
  { let di = 0; reg(G.node(group(S, 1.05, 0, -1.72), 'wastebin'), { id: 'wastebin', zone: 'window', name: '字紙簍', verb: '撿一團來看', kind: 'use', use() { AU.play('paper', [1.05, .3, -1.72]); const ds = (C.drafts || []).filter(Boolean); if (!ds.length) return; G.sayText(`攤開來是一封沒寫完的回信：「${ds[di++ % ds.length]}」整句劃掉了。`); } }); }
  G.col(.9, -1.87, 1.2, -1.57);   // 字紙簍（模型）
  const plant = G.node(group(S, 1.62, .55, -1.62), 'plant');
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
  G.col(1.38, -1.86, 1.86, -1.38);
  reg(plant, { id: 'plant', zone: 'window', name: '合果芋', verb: '澆水', kind: 'use', use() { W.plant.wig = 1; W.plant.grow = Math.min(1.25, W.plant.grow + .05); AU.play('pour', [1.72, .4, -1.68]); if (W.plant.grow >= 1.25) G.sayText('土已經很濕了。'); else G.say('plant'); } });
  W.anim.push((dt, t) => { const p = W.plant; p.wig = Math.max(0, p.wig - dt * .6); const s = p.leaves.scale.x + (p.grow - p.leaves.scale.x) * dt; p.leaves.scale.set(s, s, s);
    W.leaves.forEach(l => l.stem.rotation.z = l.base + Math.sin(t * (1 + W.window.open * (W.wind || .5) * 2) + l.ph) * (.02 + W.window.open * .05 * (W.wind || .5) * 2) + Math.sin(t * 9 + l.ph) * .12 * p.wig); });

  /* ================= 書架（技能，右牆） ================= */
  const sh = G.node(group(S, RX - .20, 0, -.55, -Math.PI / 2), 'bookshelf');
  const shW = .90, shD = .22, shH = 1.95;   // 櫃內可擺書的寬、層板前緣（書櫃模型量到的）
  const shM = M(0xffffff, { map: woodTex, color: 0xc9a27e, roughness: .6 });
  box(.03, shH, shD, shM, sh, -shW / 2, shH / 2, 0); box(.03, shH, shD, shM, sh, shW / 2, shH / 2, 0);
  box(shW, .02, shD, shM, sh, 0, shH, 0); box(shW, shH, .015, shM, sh, 0, shH / 2, -shD / 2 + .0075);
  const levels = [.1125, .4535, .8055, 1.1565, 1.5045];   // 層板頂面往下半個板厚（書櫃模型量到的）
  levels.forEach(y => box(shW - .03, .025, shD - .015, shM, sh, 0, y, .005));
  G.col(RX - .40, -1.25, RX, .15);
  // 書架本體只能檢視；先登記，書和擺飾之後各自登記會蓋過去（層板也順便擋住射線）
  reg(sh, { id: 'bookshelf', zone: 'shelf', name: '書架', verb: '檢視', kind: 'view' });
  // 12-12：牆上的護牆板凸出牆面 2.4～5 公分，比書櫃模型的背板還前面 → 從書和書之間看進去是一塊塊護牆板、凹下去的地方黑黑一條。
  // 在護牆板前面補一片完整的背板（六片直木板拼的，木紋用護牆板那張）；書背最後面到 x 2.02，背板在 2.044
  const SH_BACK = -.144;
  { const pos = [], uv = [], col = [], quad = (x0, x1, z, c, o) => { const y0 = .1, y1 = 1.84; [[x0, y0], [x1, y0], [x1, y1], [x0, y0], [x1, y1], [x0, y1]].forEach(([x, y]) => { pos.push(x, y, z); uv.push(x * 1.22 + o, y * 1.22 + o * .7); col.push(c, c, c); }); };
    quad(-.425, .425, SH_BACK - .002, .12, 0); const n = 6, w = .85 / n;
    for (let i = 0; i < n; i++) quad(-.425 + i * w + .001, -.425 + (i + 1) * w - .001, SH_BACK, 1.25 + ((i * 37) % 5) * .06, (i * .37) % 1);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
    const back = new T.Mesh(g, M(0x3a2317, { roughness: .8, vertexColors: true })); back.receiveShadow = true; back.userData.keep = true; sh.add(back);
    W.shBack = () => { const m = W.dadoM.clone(); m.name = 'shelf_back'; m.aoMap = null; m.vertexColors = true; m.roughnessMap = null; m.roughness = .9; m.envMapIntensity = .35; if ('clearcoat' in m) m.clearcoat = 0; back.material = m; };
    if (W.dadoM) W.shBack(); }
  W.skillBooks = [];
  // 12-11：立著的書原本是頭朝下放（書背的圖反著畫來補償），在架上看不出來，拿到手上封面是正的、書背的字卻上下顛倒 → 改成書頭朝上、封面在右手邊（真的書就是這樣），書背的圖跟著轉回來（book.js drawSpine）
  const STAND = new T.Matrix4().makeBasis(new T.Vector3(0, 0, -1), new T.Vector3(1, 0, 0), new T.Vector3(0, -1, 0));
  const FLAT = new T.Matrix4().makeBasis(new T.Vector3(0, 0, -1), new T.Vector3(0, 1, 0), new T.Vector3(1, 0, 0));   // 橫放：封面朝上、書背朝外、書長沿 x
  const ZAX = new T.Vector3(0, 0, 1), YAX = new T.Vector3(0, 1, 0);
  // 12-09：每層放什麼（由下往上）：.45 常讀的書 6 本＋地球儀＋郵票冊／.81 常讀的書 11 本＋魔術方塊／1.16 常讀的書 11 本＋小畫框／1.50 工作筆記 6 本＋多肉
  // 常讀的書固定 28 格（CONTENT.shelfBooks，空字串＝書背的字磨掉了）；工作筆記（CONTENT.caseBooks）12-10 起是布面精裝書，布色＝對應便條的圖釘
  // 書的樣子（裝訂、顏色、高矮厚薄）用格位當種子，不跟書名走：業主改書名時書架不會整個變樣
  const SB = (C.shelfBooks || []).map(b => typeof b === 'string' ? { t: b } : Object.assign({ t: '' }, b));
  // 12-10 使用者：工作筆記「超醜超粗糙…做不好就用一般書籍」→ 改成跟其他書同一套畫法的布面精裝書；布色＝對應便條圖釘的紅藍綠黃（壓暗成書布的顏色）
  const CASE_CLOTH = { red: '#5e2320', blue: '#243754', green: '#2c4a35', yellow: '#775a22' };   // 12-11：紅、黃太鮮豔，壓成酒紅與赭色（書房要穩重）
  const clothOf = cbk => { const cd = (C.corkCards || []).find(c => c.id === cbk.pin); return (cd && CASE_CLOTH[cd.pin]) || '#4a3526'; };
  let bookNo = 0;
  // 12-10 使用者：「書架上的書滿一點 可以塞一些經典書籍」→ 不再固定 28 格：照書的實際厚度一層一層排滿（留擺飾的位置），排不下的放最下層紙箱右邊
  // 每層可放直立書的寬度（公尺）：.45 層要留 2 本橫放＋地球儀郵票冊；.81 層留魔術方塊與書擋；1.16 層留小畫框與最後一本斜靠；最下層紙箱右邊
  // 最上層（1.50）工作筆記後面也接著放書；實際占寬＝厚度×1.12＋縫
  // 12-10 使用者：「書架內容擺放請合理好看點」→ 一層一類（CONTENT.shelfBooks 的 cat），同一層由高到矮排、輪廓往擺飾那頭降下去；大開本（畫冊、地圖集）放最下層
  // 每層可放直立書的寬度（實際占寬，公尺）：.45 層要留 2 本橫放＋地球儀郵票冊；.81 層留魔術方塊與書擋；1.16 層留小畫框與最後一本斜靠；1.50 層接在工作筆記後；最下層紙箱右邊
  const ROWCAP = [.26, .66, .57, .44, .47];   // 12-10 實測每層尾端還空 3～7 公分，再放寬
  const ROWCAT = ['hist', 'lit', 'phil', 'eng', 'big'];   // .45 歷史傳記／.81 文學／1.16 哲學科學／1.50 工作與工程（跟工作筆記同層）／最下層大開本
  const bookStyle = sk => { const st = skillStyle({ n: sk.key, l: sk.l }); if (sk.b && sk.b.cat === 'big') { const r = ((st.hs >>> 13) & 255) / 255; Object.assign(st, { kind: st.kind === 'paper' ? 'cloth' : st.kind, h: .285 + r * .03, th: .038 + r * .02, w: .2 + r * .02 }); } return st; };
  const shelfRows = [[], [], [], [], []];
  { const all = SB.map(b => { bookNo++; const key = `書${bookNo}`, sk = { n: b.t, key, l: 1 + G.bookHash(key) % 3, id: `book.${String(bookNo).padStart(2, '0')}`, b }; const st = bookStyle(sk); sk.wd = st.th * .97 + .001; sk.ht = st.h; return sk; });
    const used = [0, 0, 0, 0, 0], room = r => ROWCAP[r] - used[r];
    const put = (r, sk) => { if (r === 0 && room(0) < sk.wd && shelfRows[0].filter(x => x.flat0).length < 2) sk.flat0 = 1; else used[r] += sk.wd; shelfRows[r].push(sk); };
    const fits = (r, sk) => room(r) >= sk.wd || (r === 0 && shelfRows[0].filter(x => x.flat0).length < 2);
    const hasCat = all.some(sk => sk.b.cat), pool = [];
    if (hasCat) ROWCAT.forEach((cat, r) => all.filter(sk => sk.b.cat === cat).forEach(sk => fits(r, sk) ? put(r, sk) : pool.push(sk)));
    all.filter(sk => !hasCat || !ROWCAT.includes(sk.b.cat)).forEach(sk => pool.push(sk));
    pool.forEach(sk => { const r = [4, 1, 2, 3, 0].find(r => fits(r, sk)); put(r === undefined ? 4 : r, sk); });   // 放不進自己那層的，找還有空位的層
    // 同一層：直立的由高到矮（橫放那兩本留在最後）
    shelfRows.forEach(row => { const st = row.filter(x => !x.flat0).sort((a, b) => b.ht - a.ht), fl = row.filter(x => x.flat0); row.length = 0; row.push(...st, ...fl); }); }
  shelfRows[3] = (C.caseBooks || []).map((cbk, i) => ({ n: filled(cbk.spine) ? cbk.spine : '', key: `工作${i}`, l: 1 + i % 3, id: cbk.id, cbk })).concat(shelfRows[3]);   // 工作筆記在前，常讀的書接在後面
  shelfRows.forEach((list, gi) => {
    if (!list.length) return;
    const LV = gi === 4 ? 0 : gi + 1, y0 = levels[LV] + .0125; let x = -shW / 2 + .06;
    // 銅牌：釘在層板前緣靠窗那端（不占書的位置）。沒刻字時只能檢視；有層名時 E 才報本數
    const layer = (C.shelfLayers || [])[gi] || '';
    // 12-11 精修：原本是一張 256×64 的金色平面圖浮在層板前 → 有厚度的小銅牌（拉絲的銅面、邊上一圈刻線、四角氧化發暗）、兩頭各一顆圓頭銅釘；有層名時用明體小字刻上去。四面牌子沒刻字時共用同一張圖
    const plM = (W.plateM || (W.plateM = {}))[layer] || (W.plateM[layer] = M(0xffffff, { metalness: .72, roughness: .44, map: G.texFrom(canvas(320, 80, (g, w, h) => { let s = 4177; const R = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
      const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#c2a05a'); bg.addColorStop(.5, '#b6934d'); bg.addColorStop(1, '#a58341'); g.fillStyle = bg; g.fillRect(0, 0, w, h);
      for (let k = 0; k < 420; k++) { g.fillStyle = `rgba(${R() < .5 ? '255,240,200' : '60,40,10'},${.03 + R() * .07})`; g.fillRect(R() * w - 30, R() * h, 30 + R() * 110, .5 + R() * .7); }    // 拉絲
      [[0, 0], [w, 0], [0, h], [w, h]].forEach(([x, y]) => { const og = g.createRadialGradient(x, y, 2, x, y, 46); og.addColorStop(0, 'rgba(58,40,14,.5)'); og.addColorStop(1, 'rgba(58,40,14,0)'); g.fillStyle = og; g.fillRect(0, 0, w, h); });   // 四角氧化
      g.strokeStyle = 'rgba(58,38,10,.75)'; g.lineWidth = 1.2; g.strokeRect(7, 7, w - 14, h - 14); g.strokeStyle = 'rgba(255,240,200,.3)'; g.lineWidth = .8; g.strokeRect(8, 8, w - 14, h - 14);   // 刻線：一道暗、右下一道亮
      if (layer) { const BT = G.bookText, f = BT.tf(layer, 600, .3); g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = 'rgba(255,240,200,.35)'; BT.hText(g, layer, w / 2 + .8, h / 2 + 9.8, 24, f); g.fillStyle = '#35250f'; BT.hText(g, layer, w / 2, h / 2 + 9, 24, f); } })) }));
    const pl = group(sh, -shW / 2 + .12, levels[LV] - .005, shD / 2 + .004); if (gi === 4) sh.remove(pl);   // 最下層沒有銅牌
    box(.12, .03, .0016, brass, pl, 0, 0, -.0009); plane(.12, .03, plM, pl, 0, 0, .00002);
    [-.0535, .0535].forEach(x => { const pin = new T.Mesh(W.plateG || (W.plateG = new T.SphereGeometry(.0017, 12, 8)), brass); pin.scale.z = .55; pin.position.set(x, 0, .0002); pl.add(pin); });
    if (gi !== 4) reg(pl, layer ? { id: `plate.${gi + 1}`, zone: 'shelf', title: layer, name: layer, verb: '看這一層', kind: 'use', use() { G.toast(`${layer}：${list.length} 本`); AU.play('ui'); G.say('shelf', { once: 1 }); } }
      : { id: `plate.${gi + 1}`, zone: 'shelf', title: '', name: '銅牌', verb: '檢視', kind: 'view' });
    // 12-09 晚 審查後：書擠在一起（縫 0～0.5mm）、第一本貼著左側板（第 2 層那本斜靠在側板上）；
    // 一段 3～6 本一起微微斜、一起往前或往後；約四分之一的書往旁邊歪一點靠著鄰居；
    // 第 1 層最後兩本橫放疊著、第 2 層抽出一本精裝 4cm、第 3 層最後一本斜靠；書後面一片暗面（縫裡和書頂後面要黑）
    // 位置都用「轉好以後的 8 個角」算：最左貼齊、最低貼齊層板、最前對齊 → 不穿模、不浮空。種子用層號，每次載入一樣
    const nFlat = gi === 0 ? Math.min(2, list.length - 1) : 0, leanLast = gi === 2 && list.length > 1;
    const styleOf = sk => { const st = bookStyle(sk); if (sk.cbk) Object.assign(st, { kind: 'cloth', color: clothOf(sk.cbk), label: null, th: Math.max(st.th, .027) }); return st; };   // 太薄的書背字會小到讀不出來
    const R = (s => () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296)(G.bookHash(`層${gi}`) + 7);
    const IN_L = -.416, BACK_Z = SH_BACK, FRONT = shD / 2 - .02;   // 書櫃模型量到的左側板內面、背板內面；書背最前緣（層板前緣約 .10，往內 1 公分）
    const STANDQ = new T.Quaternion().setFromRotationMatrix(STAND), FLATQ = new T.Quaternion().setFromRotationMatrix(FLAT);
    const items = list.map((sk, k) => {
      const st = styleOf(sk), flat = k >= list.length - nFlat;
      const look = G.bookLook({ kind: st.kind, color: st.color, accent: st.accent, label: st.label, title: sk.n, author: (sk.b && sk.b.a) || '', sub: '', w: st.w, h: st.h, th: st.th, spine: flat ? 'flat' : 'stand', ao: !flat, coverTitle: !!sk.cbk });
      const bk = G.makeBook({ w: st.w, h: st.h, th: st.th, look, pages: sk.cbk ? casePages(sk.cbk) : shelfPages(sk.b, st.kind) });
      return { sk, k, flat, bk, d: { w: st.w, h: st.h, th: st.th, bulge: look.bulge || 0, kind: st.kind } };
    });
    const crn = it => { const o = []; for (const x of [-it.d.bulge, it.d.w]) for (const y of [0, it.d.th]) for (const z of [-it.d.h / 2, it.d.h / 2]) o.push(new T.Vector3(x, y, z).applyQuaternion(it.bk.quaternion).add(it.bk.position)); return o; };
    const ext = (ps, c) => { let a = Infinity, b = -Infinity; ps.forEach(p => { const v = p.getComponent(c); a = Math.min(a, v); b = Math.max(b, v); }); return [a, b]; };
    // 轉好方向後平移：最左（lowAnchor：最低那個角）x＝minX、最低 y＝y、最前 z＝zF；回傳最右 x
    const put = (it, q, minX, y, zF, lowAnchor) => {
      it.bk.quaternion.copy(q); it.bk.position.set(0, 0, 0);
      const ps = crn(it), ex = ext(ps, 0), ey = ext(ps, 1), ez = ext(ps, 2);
      let ax = ex[0]; if (lowAnchor) ax = ps.reduce((lo, p) => p.y < lo.y - 1e-9 ? p : lo, ps[0]).x;
      it.bk.position.set(minX - ax, y - ey[0], zF - ez[1]);
      return minX - ax + ex[1];
    };
    const standing = items.filter(it => !it.flat && !(leanLast && it.k === list.length - 1));
    const pull = false && gi === 1 ? standing.find((it, i) => i >= 2 && i < standing.length - 2 && it.d.kind !== 'paper') : null;
    const X0 = gi === 4 ? -.085 : IN_L;   // 最下層從紙箱右邊開始
    let cur = X0 + .0003, prevR = cur, prevH = 0, first = true;
    for (let i = 0; i < standing.length;) {
      const seg = standing.slice(i, i + 3 + Math.floor(R() * 4)); i += seg.length;
      const last = i >= standing.length, keep0 = (last && leanLast) || (first && gi === 1);
      const yaw = keep0 ? 0 : (R() < .5 ? -1 : 1) * (.0012 + R() * .0025), dz = -.0025 + R() * .003;   // 12-10 使用者：「書近看要整齊好看」→ 一段書的歪斜、前後落差都縮小（原本 ±1.4° 歪、前後差 1.1 公分）
      let lx = 0;
      seg.forEach((it, j) => {
        let b = 0;
        if (first && j === 0 && gi === 1) b = .1;   // 斜靠在左側板上
        else if (it !== pull && !(last && leanLast && j === seg.length - 1) && R() < .1) b = (R() < .5 ? -1 : 1) * (.003 + R() * .004);
        lx = put(it, new T.Quaternion().setFromAxisAngle(ZAX, b).multiply(STANDQ), lx, y0, FRONT + dz + (R() - .5) * .0012, false) + .0001 + R() * .0004;
      });
      const yq = new T.Quaternion().setFromAxisAngle(YAX, yaw), piv = new T.Vector3(lx / 2, 0, FRONT);
      seg.forEach(it => { it.bk.position.sub(piv).applyQuaternion(yq).add(piv); it.bk.quaternion.premultiply(yq); });
      let mx = Infinity, Mx = -Infinity; seg.forEach(it => { const e = ext(crn(it), 0); mx = Math.min(mx, e[0]); Mx = Math.max(Mx, e[1]); });
      seg.forEach(it => { it.bk.position.x += cur - mx; });
      prevR = cur + Mx - mx; prevH = seg[seg.length - 1].d.h; cur = prevR + .0002 + R() * .0004; first = false;
    }
    if (pull) pull.bk.position.add(new T.Vector3(-.04, 0, 0).applyQuaternion(pull.bk.quaternion));   // 被抽出來一半的那本：沿書自己的方向往外 4cm
    let endX = prevR;
    if (leanLast) {   // 斜靠：以左下角為軸往左倒，頂端（或側面）靠在前一本上
      const it = items[list.length - 1], a = .2, xl = prevR + Math.min(it.d.h * Math.sin(a), prevH * Math.tan(a)) + .0008;
      endX = put(it, new T.Quaternion().setFromAxisAngle(ZAX, a).multiply(STANDQ), xl, y0, FRONT - .002, true);
    }
    if (nFlat) {   // 橫放疊著（書背朝外，書背的字照平放的方向寫）
      let fy = y0;
      items.filter(it => it.flat).forEach(it => {
        endX = Math.max(endX, put(it, new T.Quaternion().setFromAxisAngle(YAX, (R() - .5) * .1).multiply(FLATQ), cur + .001 + R() * .005, fy, FRONT - .003 - R() * .004, false));
        fy = ext(crn(it), 1)[1];
      });
    }
    items.forEach(({ sk, bk }) => {
      sh.add(bk);
      const def = sk.cbk ? bookDef(bk, sk.id, sk.n || '工作筆記', '拿下來', sk.n || '工作筆記', '', 'shelf') : bookDef(bk, sk.id, sk.n || '書', '拿下來', sk.n, '', 'shelf');
      if (sk.b) { def.title = sk.n; def.viewNote = sk.b.view || ''; }
      reg(bk, def);
      W.skillBooks.push(bk);
    });
    // 書擋（橫放那層有書疊撐著、斜靠那層不用）：貼著最後一本
    if (!nFlat && !leanLast) { const be = group(sh, endX + .0033, y0, 0); be.userData.keep = true; box(.006, .12, .1, brass, be, 0, .06, 0); box(.05, .006, .1, brass, be, .022, .003, 0); endX += .05; }
    // 書後面的暗面：書和書之間的縫、書頂後面看進去是黑的（只墊在直立的書後面，右邊 6cm 淡掉；有了真的背板，不用塗到全黑）
    if (list.length) {
      const yTop = gi === 4 ? levels[1] - .0125 : gi < 3 ? levels[gi + 2] - .0125 : 1.832, dw = prevR - X0 + .01, ht = yTop - y0;
      const dc = canvas(128, 4, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, 0), f = Math.max(.05, 1 - .06 / dw); gr.addColorStop(0, 'rgba(13,10,8,.6)'); gr.addColorStop(f, 'rgba(13,10,8,.6)'); gr.addColorStop(1, 'rgba(13,10,8,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
      const dk = plane(dw, ht, new T.MeshBasicMaterial({ map: G.texFrom(dc), transparent: true, depthWrite: false }), sh, X0 + dw / 2, y0 + ht / 2, BACK_Z + .003);
      dk.receiveShadow = false; dk.userData.keep = true;
    }
  });
  // 書架上的小東西
  const decoX = shW / 2 - .16;
  const globe = group(sh, decoX, levels[1] + .0125, 0);
  cyl(.03, .04, .015, brass, globe, 0, .0075, 0); cyl(.004, .004, .06, brass, globe, 0, .04, 0);
  const gTex = G.texFrom(canvas(256, 128, (g, w, h) => { g.fillStyle = '#7fa6b8'; g.fillRect(0, 0, w, h); g.fillStyle = '#c9b27a'; for (let i = 0; i < 22; i++) { g.beginPath(); g.ellipse(rnd(0, w), rnd(20, h - 20), rnd(8, 30), rnd(6, 18), rnd(0, 3), 0, 7); g.fill(); } }));
  const gb = ball(.07, M(0xffffff, { map: gTex, roughness: .5 }), globe, 0, .12, 0); gb.rotation.z = .4;
  W.globe = { v: 0, ball: gb };
  G.node(globe, 'globe', n => { if (n.Globe) W.globe.ball = n.Globe; });
  // 第三次轉停下時報一個地名（＝郵票冊空格旁鉛筆寫的那個，想去還沒去）
  { let n = 0; reg(globe, { id: 'globe', zone: 'shelf', name: '地球儀', verb: '轉一下', kind: 'use', use() { W.globe.v = 9; AU.play('zip', G.wp(globe)); if (++n === 3 && C.globeStop) setTimeout(() => G.toast(`停在${C.globeStop}附近。`), 2200); } }); }
  // ---- 郵票冊：12-09 從書桌移到這裡、地球儀旁邊，橫放。每格一張空白郵票框寫地名，有一格空著、旁邊鉛筆寫著地球儀停下的那個地名 ----
  // 12-11：封面原本是 320 像素的純色塊加一圈很粗的金框，封底、內側是另一種純色 → 深色舊皮（book.js o.skin）、細的暗金雙線框、封底只壓一圈素框、內側貼襯紙
  const saFrame = (g, c) => { g.strokeStyle = c; g.lineWidth = 2.2; g.strokeRect(20, 20, 280, 460); g.lineWidth = .9; g.strokeRect(26.5, 26.5, 267, 447); };
  const saBack = realCover(320, 500, '#4b3024', { grain: .3, vig: .32, draw: g => saFrame(g, 'rgba(20,12,8,.5)') });
  const saCover = realCover(320, 500, '#4b3024', { k: 2, grain: .3, vig: .32, draw: g => { saFrame(g, 'rgba(196,160,96,.78)'); g.fillStyle = 'rgba(214,184,124,.9)'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    const BT = G.bookText, f = BT.tf('郵票冊', 600, .34); BT.hText(g, '郵票冊', 160, 214, 30, f);   // 12-11：原本 46 像素最粗的字，太大太黑 → 明體、小字、字距拉開（跟書名同一套）
    g.fillRect(138, 236, 44, 1.2); g.font = `400 13px ${FONT.serif}`; g.fillText('S T A M P S', 160, 260); } });
  const sa = G.makeBook({ w: .11, h: .17, th: .014, ct: .003, color: '#4b3024', coverCanvas: saCover, pages: stampPages(), skin: 'aged', skinAmt: .5, skinNs: .6, rough: .66, backCanvas: saBack, inner: '#b9a988' });
  sa.quaternion.setFromRotationMatrix(FLAT); sa.position.set(decoX - .135, levels[1] + .0125, shD / 2 - .045); sh.add(sa);
  reg(sa, bookDef(sa, 'stampbook', '郵票冊', '拿下來', '郵票冊', '', 'shelf'));
  W.anim.push(dt => { W.globe.v *= Math.pow(.4, dt); W.globe.ball.rotation.y += (W.globe.v + .05) * dt; });
  const cube = group(sh, decoX + .06, levels[2] + .0125, 0, .5);   // 12-10 書排滿了：方塊、多肉往右靠，讓出書擋的位置
  // 12-11 精修：原本是一顆貼同一張九宮格圖的圓角方塊（六面一模一樣、小方塊之間沒有縫）→ 26 顆小方塊各自倒角、中間是真的縫，外露的面各貼一張圓角色貼；顏色照固定的亂數洗過（每色九張，重開不會變），約三成的貼紙有磨痕
  const cb3 = (() => { const CS = ['#c9422f', '#e9bd3f', '#2f7350', '#33528f', '#efe8da', '#dd7f31'], CELL = HI2 ? 96 : 48, s = .0192, h = s / 2, r = .0021, a = r / s, step = .0196;
    let sd = 20261211; const R = () => (sd = (Math.imul(sd, 1664525) + 1013904223) >>> 0) / 4294967296;
    const atlas = canvas(CELL * 4, CELL * 4, g => { for (let i = 0; i < 16; i++) { const x = (i % 4) * CELL, y = ((i / 4) | 0) * CELL, c = CELL, m = c * .105, rr = c * .1; g.fillStyle = '#121212'; g.fillRect(x, y, c, c); if (i > 11) continue;   // 0～5 乾淨的色貼、6～11 磨過的、其餘沒貼紙的黑塑膠
      g.save(); g.beginPath(); g.moveTo(x + m + rr, y + m); g.arcTo(x + c - m, y + m, x + c - m, y + c - m, rr); g.arcTo(x + c - m, y + c - m, x + m, y + c - m, rr); g.arcTo(x + m, y + c - m, x + m, y + m, rr); g.arcTo(x + m, y + m, x + c - m, y + m, rr); g.closePath(); g.fillStyle = CS[i % 6]; g.fill(); g.clip();
      const sh = g.createLinearGradient(x, y, x + c, y + c); sh.addColorStop(0, 'rgba(255,255,255,.10)'); sh.addColorStop(1, 'rgba(0,0,0,.10)'); g.fillStyle = sh; g.fillRect(x, y, c, c);
      if (i > 5) { g.lineWidth = c / 120; for (let k = 0; k < 5; k++) { g.strokeStyle = `rgba(${R() < .6 ? '255,255,255' : '20,20,20'},${.05 + R() * .08})`; const x0 = x + R() * c, y0 = y + R() * c, an = R() * 6.3, ln = c * (.15 + R() * .4); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + Math.cos(an) * ln, y0 + Math.sin(an) * ln); g.stroke(); }
        const q = (R() * 4) | 0, qx = x + (q & 1 ? c - m : m), qy = y + (q & 2 ? c - m : m); g.fillStyle = 'rgba(18,18,18,.8)'; g.beginPath(); g.arc(qx, qy, c * (.05 + R() * .05), 0, 7); g.fill(); }   // 一個角磨掉、露出底下的塑膠
      g.restore(); } });
    const colr = [0, 1, 2, 3, 4, 5].flatMap(c => Array(9).fill(c)); for (let i = 53; i > 0; i--) { const j = (R() * (i + 1)) | 0, t = colr[i]; colr[i] = colr[j]; colr[j] = t; }
    const base = new T.BoxGeometry(s, s, s, 3, 3, 3), bp = base.attributes.position, bu = base.attributes.uv, bi = base.index.array, nv = bp.count, P = [], N = [], U = [], I = [];
    const rp = t => Math.abs(t) < h * .5 ? Math.sign(t) * (h - r) : t, ru = t => t < .2 || t > .8 ? t : t < .5 ? a : 1 - a, cl = t => Math.max(-(h - r), Math.min(h - r, t)); let cn = 0;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) { if (!i && !j && !k) continue;
      const out = [i === 1, i === -1, j === 1, j === -1, k === 1, k === -1], ab = [[j, k], [j, k], [i, k], [i, k], [i, j], [i, j]], cell = out.map((o, f) => o ? colr[f * 9 + (ab[f][0] + 1) * 3 + ab[f][1] + 1] + (R() < .22 ? 6 : 0) : 12);
      for (let n = 0; n < nv; n++) { const x = rp(bp.getX(n)), y = rp(bp.getY(n)), z = rp(bp.getZ(n)), cx = cl(x), cy = cl(y), cz = cl(z), l = Math.hypot(x - cx, y - cy, z - cz) || 1, nx = (x - cx) / l, ny = (y - cy) / l, nz = (z - cz) / l, c = cell[(n / 16) | 0];
        P.push(cx + nx * r + i * step, cy + ny * r + j * step, cz + nz * r + k * step); N.push(nx, ny, nz); U.push(((c % 4) + ru(bu.getX(n))) / 4, (3 - ((c / 4) | 0) + ru(bu.getY(n))) / 4); }
      for (let n = 0; n < bi.length; n++) I.push(bi[n] + cn * nv); cn++; }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); geo.setIndex(I);
    const o = new T.Mesh(geo, M(0xffffff, { map: G.texFrom(atlas), roughness: .4 })); o.position.y = .0294; o.castShadow = o.receiveShadow = true; cube.add(o); return o; })();
  W.cube = { t: 0, mesh: cb3 };
  G.node(cube, 'rubik_cube', n => { const m = n.Cube || Object.values(n).find(o => o.isMesh); if (m) W.cube.mesh = m; });
  { let n = 0; reg(cube, { id: 'cube', zone: 'shelf', name: '魔術方塊', verb: '轉一下', kind: 'use', use() { W.cube.t = 1; AU.play('key', G.wp(cube)); setTimeout(() => AU.play('key', G.wp(cube)), 120); G.sayText(++n % 10 === 0 ? '還是差一面。' : '還是沒轉回去。'); } }); }
  W.anim.push(dt => { if (W.cube.t > 0) { W.cube.t = Math.max(0, W.cube.t - dt * 2); W.cube.mesh.rotation.y += dt * 9 * W.cube.t; W.cube.mesh.rotation.x += dt * 5 * W.cube.t; } });
  const pf2 = group(sh, decoX, levels[3] + .0125, -.05);
  // 12-11 精修：原本是一塊圓角板貼一張圖 → 四根斜接的木條（倒角、紋路順著木條，跟牆上畫框共用同一張木紋）、米色卡紙開窗、畫、玻璃、背板與後面的立架
  { const fr = group(pf2, 0, .05, 0); fr.rotation.x = -.15; const FW = .13, FH = .1, bw = .011, fdp = .009;
    const frM2 = W.walnutM || M(0x4a3020, { roughness: .5 });   // 12-11：跟軟木板框同一種深胡桃木
    [[FW, 0, -FH / 2], [FH, FW / 2, 0], [FW, 0, FH / 2], [FH, -FW / 2, 0]].forEach(([L, x, y], k) => { const sp = new T.Shape(); sp.moveTo(-L / 2, 0); sp.lineTo(L / 2, 0); sp.lineTo(L / 2 - bw, bw); sp.lineTo(-L / 2 + bw, bw); sp.closePath();
      const eg = new T.ExtrudeGeometry(sp, { depth: fdp - .003, bevelEnabled: true, bevelThickness: .0015, bevelSize: .0015, bevelOffset: -.0015, bevelSegments: 2 }), uv = eg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / .3 + k * .31, uv.getY(i) / .3 + k * .17);
      const b = new T.Mesh(eg, frM2); b.position.set(x, y, -.0015); b.rotation.z = k * Math.PI / 2; b.castShadow = b.receiveShadow = true; fr.add(b); });
    // 12-13：背面原本是一片素面加一塊長方板當立架 → 壓紋紙板的背板，四邊一圈牛皮紙膠帶封住（裱框師傅的做法，四角疊過去）；立架是上窄下寬的紙板、頂上一條布膠帶當合頁、下面一條緞帶拉住
    const bdDraw = (cg, cw, ch, sd) => { let q = sd; const R = () => (q = (Math.imul(q, 1664525) + 1013904223) >>> 0) / 4294967296; cg.fillStyle = '#3a2d25'; cg.fillRect(0, 0, cw, ch);
      for (let i = 0; i < cw * ch / 9; i++) { const x = R() * cw, y = R() * ch; cg.fillStyle = R() < .5 ? `rgba(0,0,0,${.05 + R() * .1})` : `rgba(150,124,96,${.025 + R() * .05})`; cg.fillRect(x, y, 1 + R() * .8, 1 + R() * .8); } return R; };
    const bkT = G.texFrom(canvas(256, 192, (cg, cw, ch) => { const R = bdDraw(cg, cw, ch, 9173), tw = 16;
      for (let i = 0; i < 5; i++) { const x = R() * cw, y = R() * ch, rr = 20 + R() * 50, gr = cg.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(170,140,110,.07)'); gr.addColorStop(1, 'rgba(170,140,110,0)'); cg.fillStyle = gr; cg.fillRect(x - rr, y - rr, 2 * rr, 2 * rr); }   // 摸舊的地方
      const tape = (x, y, w, h, hz) => { cg.fillStyle = `rgb(${92 + R() * 6 | 0},${72 + R() * 5 | 0},${50 + R() * 5 | 0})`; cg.fillRect(x, y, w, h); cg.fillStyle = 'rgba(0,0,0,.28)'; if (hz) cg.fillRect(x, y < ch / 2 ? y + h : y - 1.2, w, 1.2); else cg.fillRect(x < cw / 2 ? x + w : x - 1.2, y, 1.2, h);
        for (let k = 0; k < 60; k++) { cg.fillStyle = `rgba(${R() < .5 ? '60,44,26' : '170,146,110'},${.04 + R() * .07})`; if (hz) cg.fillRect(x + R() * w, y, .8, h); else cg.fillRect(x, y + R() * h, w, .8); }                                    // 紙纖維順著膠帶
        for (let k = 0; k < 3; k++) { cg.strokeStyle = 'rgba(70,48,26,.22)'; cg.lineWidth = .8; cg.beginPath(); if (hz) { const xx = x + R() * w; cg.moveTo(xx, y); cg.lineTo(xx + (R() - .5) * 6, y + h); } else { const yy = y + R() * h; cg.moveTo(x, yy); cg.lineTo(x + w, yy + (R() - .5) * 6); } cg.stroke(); } };   // 貼的時候起的皺
      tape(0, 0, tw + 1, ch, 0); tape(cw - tw, 0, tw, ch, 0); tape(0, 0, cw, tw, 1); tape(0, ch - tw - 1, cw, tw + 1, 1); }));
    const bdT = G.texFrom(canvas(64, 64, (cg, cw, ch) => { bdDraw(cg, cw, ch, 411); }), { rep: [1, 1] }), bdM = M(0xffffff, { map: bdT, roughness: .92 });
    box(FW - .004, FH - .004, .003, bdM, fr, 0, 0, -.0015);                                                                                                               // 背板
    plane(FW - .004, FH - .004, M(0xffffff, { map: bkT, bumpMap: bkT, bumpScale: .0003, roughness: .9 }), fr, 0, 0, -.00306).rotation.y = Math.PI;
    plane(FW - bw * 2 + .002, FH - bw * 2 + .002, M(0xffffff, { map: G.texFrom(canvas(128, 128, (cg, cw, ch) => G.paperFill(cg, cw, ch, '#efe8d6'))), roughness: .95 }), fr, 0, 0, .0006);   // 卡紙
    { const pic = plane(.094, .054, M(0xffffff, { map: G.tex('postcard-front.webp'), roughness: .9 }), fr, 0, 0, .0009), uv = pic.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, .045 + uv.getX(i) * .91, .13 + uv.getY(i) * .82); }   // 圖檔自己帶一圈深色毛邊（素描本的邊），裁掉不用
    plane(FW - bw * 2 + .002, FH - bw * 2 + .002, new T.MeshStandardMaterial({ color: 0xffffff, roughness: .05, metalness: 0, transparent: true, opacity: .07 }), fr, 0, 0, .0032);   // 玻璃
    { const ls = new T.Shape(); ls.moveTo(-.009, .037); ls.lineTo(.009, .037); ls.lineTo(.0165, -.033); ls.quadraticCurveTo(.0165, -.037, .0125, -.037); ls.lineTo(-.0125, -.037); ls.quadraticCurveTo(-.0165, -.037, -.0165, -.033); ls.closePath();
      const lg = new T.ExtrudeGeometry(ls, { depth: .0018, bevelEnabled: false }), uv = lg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / .04 + .5, uv.getY(i) / .04 + .5); lg.translate(0, 0, -.0009);
      const leg = new T.Mesh(lg, bdM); leg.position.set(0, -.012, -.0165); leg.rotation.x = .4; leg.castShadow = leg.receiveShadow = true; fr.add(leg);                    // 立架：位置和角度照舊
      plane(.026, .013, M(0x0d0b0a, { roughness: .95 }), fr, 0, .0235, -.00312).rotation.y = Math.PI;                                                                       // 合頁：一條布膠帶
      box(.005, .0004, .0212, M(0x2a1512, { roughness: .7 }), fr, 0, -.03, -.0136); } }   // 拉住立架的緞帶
  reg(pf2, { id: 'smallframe', zone: 'shelf', name: '小畫框', verb: '拿起', kind: 'inspect', inspect: { d: .35, s: 1.5 } });
  G.recenter(pf2);
  const cac = G.node(group(sh, decoX + .06, levels[4] + .0125, 0), 'cactus');
  cyl(.035, .028, .06, M(0xd98a5a, { roughness: .8 }), cac, 0, .03, 0);
  ball(.03, M(0x6a9a5a, { roughness: .8 }), cac, 0, .09, 0, 1, 1.5, 1); ball(.015, M(0x6a9a5a), cac, .028, .1, 0, 1, 1.4, 1);
  ball(.006, M(0xe86a8a), cac, 0, .135, 0);
  reg(cac, { id: 'cactus', zone: 'shelf', name: '十二卷', verb: '摸一下', kind: 'use', use() { AU.play('rustle', G.wp(cac)); G.sayText('葉子硬硬的，一道一道白色橫紋。'); } });
  /* 12-10 使用者：「電話桌可以放點東西 抽屜也是」→ 電話旁邊放講電話會用到的：一本電話留言便條（印好的空白表格，沒寫字）＋一枝鉛筆、一本皮面通訊錄；
     下層放兩本舊雜誌。抽屜（書桌那段）補一束用麻繩綁著的信、黃銅小鐵盒、兩枝鉛筆和一塊橡皮擦 */
  // 12-11 v4：小圓桌搬到扶手椅右手前方 (-.75, 1.30)；桌上桌下的東西照原本 (-1.78,-.42) 那套擺法整組轉 RDA，讓電話、電話簿書口還是朝扶手椅
  const RT0 = [-1.78, -.42], RT1 = [-.75, 1.30], RDA = 2.34, rdP = (x, z) => { const dx = x - RT0[0], dz = z - RT0[1], c = Math.cos(RDA), sn = Math.sin(RDA); return [RT1[0] + dx * c + dz * sn, RT1[1] - dx * sn + dz * c]; };
  const rdg = (x, y, z, ry) => { const [a, b] = rdP(x, z); return group(S, a, y, b, ry + RDA); };
  const RDX = 0, RDZ = 0;   // 12-10 深夜 配置 v2：小圓桌從 (-1.78,-.42) 搬到扶手椅右手邊 (-1.80,1.22)，桌上桌下的東西一起平移
  {
    const TT = .552, LOW = .104;   // 小圓桌桌面、下層板（射線量到的）
    /* 12-11 重做（4.4）：原本是一塊咖啡色方塊上面貼一張 256 像素的圖，鉛筆是便條的子物件、拿起來時斜插出去一大截
       → 一疊紙（側面看得到一張張紙邊）黏在灰紙板底上，頂端一條布膠；表頭改明體小字；鉛筆留在桌上，不跟著拿 */
    const PDK = HI2 ? 2 : 1, padC = canvas(256 * PDK, 340 * PDK, g => { const w = 256, h = 340, BT = G.bookText; g.scale(PDK, PDK); G.paperFill(g, w, h, '#fbf6e6'); g.textBaseline = 'alphabetic';
      g.fillStyle = '#7c2e23'; g.fillRect(0, 0, w, 54); g.fillStyle = '#fbf3e0'; g.textAlign = 'center'; BT.hText(g, '電話留言', w / 2, 43, 15, BT.tf('電話留言', 600, .6)); g.fillRect(48, 49, w - 96, .8); g.textAlign = 'left';
      ['致', '來電', '時間', '電話'].forEach((t, i) => { const y = 96 + i * 38; g.fillStyle = '#7a5040'; BT.hText(g, t, 18, y, 13, BT.tf(t, 600, .25)); g.strokeStyle = 'rgba(122,80,64,.5)'; g.lineWidth = 1; g.beginPath(); g.moveTo(62, y + 4); g.lineTo(w - 16, y + 4); g.stroke(); });
      g.strokeStyle = 'rgba(122,80,64,.32)'; g.lineWidth = 1; for (let y = 256; y < h - 10; y += 22) { g.beginPath(); g.moveTo(16, y); g.lineTo(w - 16, y); g.stroke(); } });
    const pad = group(S, -.8615, TT, 1.2605, .28 + RDA);   // 12-12 使用者：「放在邊緣」→ 電話、電話簿、便條＋鉛筆用外形算過最密的排法，離桌緣都有 6.5 公分
    //   // 12-10 電話簿放大後，便條挪到電話右前方
    { const sh2 = m => { m.castShadow = m.receiveShadow = true; pad.add(m); return m; }, pn = G.paperNormal ? G.paperNormal() : null;
      sh2(new T.Mesh(G.bookMerge([G.bookBox(.079, .0014, .106, 0, .0007, 0, 0)]), M(0xffffff, { map: G.texFrom(nbBack), roughness: .95 })));   // 灰紙板底，比紙大一圈（跟筆記本封底同一張紙板圖）
      sh2(new T.Mesh(G.bookMerge([G.bookBox(.074, .0098, .1, 0, .0063, .001, 0)]), G.bookPagesMat('#f1e9d6')));   // 一疊紙
      sh2(new T.Mesh(G.bookMerge([G.bookBox(.0746, .0104, .0075, 0, .0066, -.0458, 0)]), M(0x240705, { roughness: .9 })));   // 頂端的布膠（12-14：0x5c241c 被當線性值畫成粉褐色 → 壓深）（包住上緣）
      const pt = plane(.074, .1, M(0xffffff, Object.assign({ map: G.texFrom(padC), roughness: .92 }, pn ? { normalMap: pn, normalScale: new T.Vector2(.3, .3) } : {})), pad, 0, .01125, .001); pt.rotation.x = -Math.PI / 2; pt.receiveShadow = true; }
    { const pen = group(pad, .054, .0032, .005, .12), pk = makePencil(pen, pencilM[0]);   // 12-14：原本是素色六角柱、顏色洗成奶油色 → 跟書桌那幾支同一套做法（亮漆六角桿、銅箍、削過的筆尖），用短了的一支，平的那面躺在桌上
      pk.rotation.set(0, -Math.PI / 2, Math.PI / 2); pk.scale.set(.8, .84, .8);
      S.attach(pen); }   // 留在桌上：拿起便條時不跟著走（原本斜插出畫面）
    reg(pad, { id: 'phonepad', zone: 'reading', name: '電話留言便條', verb: '檢視', kind: 'view' });
    // 12-10 使用者：「電話旁可以放個電話本之類的」（原本那本皮面通訊錄 9×13 公分，從房間中央看不出來）→ 放大成真的電話簿：14×20 公分、3.4 公分厚，
    // 平放在電話前面、書名朝房間中央；封面燙金大字「電話簿」＋話筒圖樣，書口一排注音索引耳朵，看得到一頁一頁的紙層
    const ab = group(S, -.682, TT, 1.2171, Math.PI / 2 + .132 + RDA);   // 本地 -z（封面字的上方）朝牆、書口（本地 -x）朝扶手椅
    /* 12-11 重做：封面原本是 104 像素最粗的大金字加卡通話筒、皮面是一張圖拉大貼上 → 深色舊皮（跟書同一批料子，有毛孔起伏）、細的暗金雙線框、明體小字、細線刻的話筒徽；
       封底只壓一圈素框；書口是一張張紙邊（跟書同一套）。 */
    { const ABW = .14, ABL = .2, ABT = .034, COL = '#4a1b17', sk = G.bookSkin('leather'), skO = sk ? { skin: sk, amt: .42, ns: .65, rough: .55 } : null;
      const lm = cv => sk ? G.bookMat(Object.assign(cv ? { map: G.texFrom(cv) } : { color: COL }, skO)) : cv ? M(0xffffff, { map: G.texFrom(cv), roughness: .55 }) : M(COL, { roughness: .55 });
      const abArt = (g, front) => { const w = 420, h = 600, BT = G.bookText, gold = front ? 'rgba(204,170,104,.85)' : 'rgba(18,8,6,.5)';
        g.strokeStyle = gold; g.lineWidth = 2.4; g.strokeRect(24, 24, w - 48, h - 48); g.lineWidth = 1; g.strokeRect(32, 32, w - 64, h - 64);
        if (!front) return;
        g.fillStyle = 'rgba(214,182,118,.92)'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
        BT.hText(g, '電話簿', w / 2, 206, 38, BT.tf('電話簿', 600, .42)); g.fillRect(w / 2 - 34, 230, 68, 1.2); BT.hText(g, 'TELEPHONE', w / 2, 258, 14, { w: 400, f: FONT.serif, tr: .4 });
        g.save(); g.translate(w / 2, 396); g.strokeStyle = gold; g.lineCap = 'round'; g.lineWidth = 1.2; g.beginPath(); g.arc(0, 0, 58, 0, 7); g.stroke(); g.lineWidth = .7; g.beginPath(); g.arc(0, 0, 63, 0, 7); g.stroke();   // 徽：雙圈裡一支話筒
        g.lineWidth = 1.8; g.beginPath(); g.arc(0, 40, 46, Math.PI * 1.21, Math.PI * 1.79); g.stroke(); g.beginPath(); g.arc(0, 40, 37, Math.PI * 1.24, Math.PI * 1.76); g.stroke();
        [-1, 1].forEach(s => { g.save(); g.translate(s * 37, 12); g.rotate(s * .6); g.beginPath(); g.ellipse(0, 0, 13, 8, 0, 0, 7); g.stroke(); g.beginPath(); g.ellipse(0, 0, 8, 4, 0, 0, 7); g.stroke(); g.restore(); });
        g.restore(); };
      const abC = realCover(420, 600, COL, { k: 2, grain: .3, vig: .3, draw: g => abArt(g, true) }), abB = realCover(420, 600, COL, { grain: .3, vig: .3, draw: g => abArt(g, false) });
      const leaM = lm(null), sh2 = m => { m.castShadow = m.receiveShadow = true; ab.add(m); return m; };
      sh2(new T.Mesh(G.bookMerge([G.bookBox(ABW, .004, ABL, 0, .002, 0, [0, 0, 0, 1, 0, 0]), G.bookBox(.007, ABT, ABL, ABW / 2 - .0035, ABT / 2, 0, 0)]), [leaM, lm(abB)]));   // 封底（底面壓素框）＋書背（朝電話那側）
      sh2(new T.Mesh(G.bookMerge([G.bookBox(ABW, .004, ABL, 0, ABT - .002, 0, [0, 0, 1, 0, 0, 0])]), [leaM, lm(abC)]));   // 封面
      sh2(new T.Mesh(G.bookMerge([G.bookBox(ABW - .01, ABT - .008, ABL - .008, -.004, ABT / 2, 0, 0)]), G.bookPagesMat('#efe5cc')));   // 書頁：書口一張張紙邊
      const TABS = ['ㄅ', 'ㄉ', 'ㄍ', 'ㄐ', 'ㄓ', 'ㄗ', 'ㄧ'], tabM = TABS.map((t, k) => M(0xffffff, { map: G.texFrom(canvas(32, 48, (g, w, h) => { g.fillStyle = ['#9c4234', '#3a5f86', '#46704a', '#b3903f'][k % 4]; g.fillRect(0, 0, w, h); g.fillStyle = '#f6efe0'; g.font = `600 22px ${FONT.serif}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, w / 2, h / 2 + 1); })), roughness: .8 }));
      TABS.forEach((t, k) => box(.006, .008, .02, tabM[k], ab, -ABW / 2 + .001, .007 + (k % 3) * .009, -.075 + k * .025)); }   // 索引耳朵：上中下錯開，像真的電話簿
    reg(ab, { id: 'addrbook', zone: 'reading', name: '電話簿', verb: '檢視', kind: 'view', meterSat: 132 });   // meterSat：拿在手上時大片紅皮不要被測光拉亮成磚紅（viewer.js）
    // 下層：兩本舊雜誌，沒對齊
    const mag = rdg(-1.79, LOW, -.43, .5);
    /* 12-11 重做（4.3）：原本是兩片薄方塊貼色塊圖 → 騎馬釘的舊雜誌：封面有刊名、一張單色刻線圖、期別與日期；封底素面；三邊是一張張紙邊，裝訂那邊是摺過來的封面紙和兩根釘。
       刊名是虛構的（不用真的雜誌名）：SIGNAL（無線電）、ATLAS（地圖與旅行）；要換改 MAGS。 */
    const MAGS = [{ c: '#2f4a5c', ink: '#efe6d2', name: 'SIGNAL', sub: 'RADIO · ELECTRONICS', date: 'MARCH 1971', no: 'No. 114', art: 'wave', dx: 0, ry: 0 }, { c: '#a9853a', ink: '#2b2219', name: 'ATLAS', sub: 'MAPS · TRAVEL · SURVEY', date: 'AUTUMN 1968', no: 'No. 27', art: 'globe', dx: .012, ry: .1 }];
    MAGS.forEach((mz, k) => {
      const art = (g, w, h) => { const BT = G.bookText, lat = (wt, tr) => ({ w: wt, f: FONT.serif, tr }); g.fillStyle = mz.ink; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
        BT.hText(g, mz.name, w / 2, 50, 34, lat(600, .2)); g.fillRect(18, 60, w - 36, 1.2); g.fillRect(18, 63.5, w - 36, .5); BT.hText(g, mz.sub, w / 2, 76, 7, lat(400, .3));
        const X = 18, Y = 88, PW = w - 36, PH = 166, INK = '#2b2620'; g.fillStyle = '#dccfb1'; g.fillRect(X, Y, PW, PH); g.save(); g.beginPath(); g.rect(X, Y, PW, PH); g.clip(); g.strokeStyle = INK; g.fillStyle = INK; g.lineCap = 'round';
        g.lineWidth = .5; for (let j = 0; j < PH * .7; j += 2.6) { g.globalAlpha = .3 * (1 - j / (PH * .7)) + .04; g.beginPath(); g.moveTo(X, Y + j); g.lineTo(X + PW, Y + j); g.stroke(); } g.globalAlpha = 1;   // 天空的排線
        if (mz.art === 'globe') { const cx = X + PW / 2, cy = Y + PH * .46, r = 54; g.save(); g.translate(cx, cy); g.rotate(-.4);
          g.fillStyle = '#e4d8bc'; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.save(); g.beginPath(); g.arc(0, 0, r, 0, 7); g.clip(); g.lineWidth = .6; g.globalAlpha = .4; g.beginPath(); for (let t = 0; t < r * 2.2; t += 2.4) { g.moveTo(r * .1 + t, -r); g.lineTo(r * .1 + t - r * .5, r); } g.stroke(); g.restore();   // 暗面排線
          g.lineWidth = 1.3; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); g.lineWidth = .7; [.38, .72, .93].forEach(q => { g.beginPath(); g.ellipse(0, 0, r * Math.sin(Math.acos(q)) , r, 0, 0, 7); g.stroke(); }); g.beginPath(); g.moveTo(0, -r); g.lineTo(0, r); g.stroke();
          [-.66, -.33, 0, .33, .66].forEach(q => { const hw = r * Math.sqrt(1 - q * q); g.beginPath(); g.ellipse(0, r * q, hw, hw * .16, 0, 0, Math.PI); g.stroke(); });
          g.lineWidth = 1.6; g.beginPath(); g.arc(0, 0, r + 6, -Math.PI * .5, Math.PI * .5); g.stroke(); g.beginPath(); g.moveTo(0, -r - 9); g.lineTo(0, -r + 1); g.moveTo(0, r - 1); g.lineTo(0, r + 9); g.stroke(); g.restore();   // 經線弧與兩極的軸
          g.lineWidth = 1.6; g.beginPath(); g.moveTo(cx + 24, cy + r + 2); g.lineTo(cx + 6, cy + r + 20); g.stroke(); g.fillStyle = INK; g.beginPath(); g.ellipse(cx, cy + r + 24, 30, 5, 0, 0, 7); g.fill(); g.fillRect(cx - 4, cy + r + 14, 8, 8); }   // 底座
        else { const cx = X + PW / 2, by = Y + PH - 12, ty = Y + 34; g.lineWidth = 1.2; g.beginPath(); g.moveTo(cx - 15, by); g.lineTo(cx, ty); g.lineTo(cx + 15, by); g.stroke();
          g.lineWidth = .7; g.beginPath(); for (let i = 0; i < 9; i++) { const u0 = i / 9, u1 = (i + 1) / 9, y0 = by + (ty - by) * u0, y1 = by + (ty - by) * u1, w0 = 15 * (1 - u0), w1 = 15 * (1 - u1), sgn = i % 2 ? 1 : -1; g.moveTo(cx - sgn * w0, y0); g.lineTo(cx + sgn * w1, y1); g.moveTo(cx - w1, y1); g.lineTo(cx + w1, y1); } g.stroke();   // 鐵塔的斜撐
          g.beginPath(); g.arc(cx, ty - 3, 3, 0, 7); g.fill(); g.lineWidth = 1; [14, 27, 40, 53, 66].forEach((r, i) => { g.globalAlpha = 1 - i * .16; [[-.95, -.2], [Math.PI + .2, Math.PI + .95]].forEach(([a, b]) => { g.beginPath(); g.arc(cx, ty - 3, r, a, b); g.stroke(); }); }); g.globalAlpha = 1;   // 一圈圈電波
          g.lineWidth = 1; g.beginPath(); g.moveTo(X, by); g.lineTo(X + PW, by); g.stroke(); g.lineWidth = .6; g.globalAlpha = .5; for (let j = 1; j < 4; j++) { g.beginPath(); g.moveTo(X, by + j * 3); g.lineTo(X + PW, by + j * 3); g.stroke(); } g.globalAlpha = 1; }
        g.restore(); g.strokeStyle = mz.ink; g.lineWidth = .8; g.strokeRect(X, Y, PW, PH);
        g.fillStyle = mz.ink; g.textAlign = 'left'; BT.hText(g, mz.date, 18, h - 22, 8, lat(600, .25)); g.textAlign = 'right'; BT.hText(g, mz.no, w - 18, h - 22, 8, lat(600, .2)); g.textAlign = 'left'; };
      const ft = G.texFrom(realCover(220, 297, mz.c, { k: k ? 3 : 1, grain: .5, vig: .22, draw: art })), bt = G.texFrom(realCover(220, 297, mz.c, { grain: .5, vig: .22, draw: (g, w, h) => { g.strokeStyle = mz.ink; g.globalAlpha = .5; g.lineWidth = .8; g.strokeRect(18, 18, w - 36, h - 36); g.globalAlpha = 1; } }));
      const mg = group(mag, mz.dx, k * .0042, mz.dx * 2, mz.ry);
      const mm = new T.Mesh(G.bookMerge([G.bookBox(.2, .004, .27, 0, .002, 0, [2, 0, 1, 3, 2, 2])]), [M(mz.c, { roughness: .6 }), M(0xffffff, { map: ft, roughness: .55 }), G.bookPagesMat('#e9dfc8'), M(0xffffff, { map: bt, roughness: .6 })]); mm.castShadow = mm.receiveShadow = true; mg.add(mm);
      [-.07, .07].forEach(z => box(.0006, .0006, .012, M(0xb9b6ae, { metalness: .8, roughness: .4 }), mg, -.1001, .002, z)); });   // 兩根騎馬釘
    reg(mag, { id: 'magazines', zone: 'reading', name: '舊雜誌', verb: '檢視', kind: 'view' });
  }
  // 12-11 模型檢查第 6 項：書櫃頂面實測 1.948（外框最高的 1.96 是前緣線腳）→ 胸像從 1.96 降到 1.948，原本浮空 1.2 公分
  // 12-10 使用者：「繼續優化和製作模型／布局也設計一下」→ 書架頂上一尊大理石胸像（Poly Haven marble_bust_01，CC0；blender/assets/marble_bust.py），不佔地板、右牆不再只有一座矮書架
  reg(G.node(group(S, RX - .20, 1.948, -.55, -Math.PI / 2), 'marble_bust'), { id: 'bust', zone: 'shelf', name: '大理石胸像', verb: '檢視', kind: 'view' });
  // 12-10 使用者：「衣架後面沒牆裝飾很怪…但若掛上又也不合理」→ 衣帽架上方、比帽子（1.75）高的胡桃木壁架：板頂 1.98、深 20 公分、沿牆 z .27～.97，
  // 油燈在靠門那頭、三本舊書在靠書櫃那頭（模型 koros-3d/blender/assets/hall_shelf.py，原點＝托架底、貼牆）
  reg(G.node(group(S, RX, 1.798, .62, -Math.PI / 2), 'hall_shelf'), { id: 'hallshelf', zone: 'door', name: '壁架', verb: '檢視', kind: 'view' });

  // 12-09 使用者：房間太空 → 補家具與擺設（Tripo 生成的模型，models.json 有檔才會出現；沒有就是空的群組，不影響）
  // 左牆：扶手椅＋落地燈＋小圓桌（放電話，東西不要都擠在書桌）；前牆（門那面）左段：矮櫃（上面 Koros 像、水仙花瓶）、角落大盆栽；門右邊：衣帽架
  // （使用者：有收音機就不要唱盤 → 唱盤拿掉）
  const CRED_TOP = .75;
  const say = t => () => G.sayText(t);
  // 12-09：扶手椅可以坐（座位資料在 game.js SEATS）；衣帽架、小圓桌沒有實際動作 → 只能檢視；電話「拿起話筒」打開讀文字面板的號碼小卡，再按掛上
  const READ_AT = [.208, .12], READ_TILT = -.1, READ_TOP = [.265, .13];   // 12-12：原本有 4 公分懸在扶手外側 → 書的中心擺到扶手正中（READ_TOP＝量高度的點，扶手最高處）
  //   // 扶手椅上那本書：擱在沒披毯子的那邊扶手上（椅子本地座標的 x、z，扶手頂約 14 公分寬、離地 52 公分），順著扶手再歪一點；12-10 深夜椅子轉向壁爐後，這邊扶手朝門那側
  const DECOR = {
    armchair: () => ({ id: 'armchair', zone: 'reading', name: '扶手椅', verb: () => G.P && G.P.sit === 'armchair' ? '起身' : '坐下', kind: 'use', use() { G.toggleSit('armchair'); } }),
    floor_lamp: g => { const L = new T.PointLight(0xffcf96, 0, 3.2, 2); L.position.set(0, 1.4, -.15); g.add(L); let on = false;
      const set = v => { on = !!v; L.intensity = on ? 1.1 : 0; if (G.R) G.R.shadowMap.needsUpdate = true; };
      W.floorLamp = { set, get on() { return on; } }; if (W.nightLights) set(true);   // 模型比 env 晚載入時，補上目前該有的狀態
      return { id: 'floorlamp', zone: 'reading', name: '落地燈', verb: () => on ? '關燈' : '開燈', kind: 'use', use() { set(!on); AU.play('click', G.wp(g)); } }; },
    credenza: () => ({ id: 'credenza', zone: 'credenza', name: '矮櫃', verb: '拉開看看', kind: 'use', use() { AU.play('slide', [XL + .3, .4, -1.375], 1); G.sayText('裡面是一疊舊雜誌和幾捲沒用完的膠帶。'); } }),
    koros_statue: () => ({ id: 'koros', zone: 'reading', name: 'Koros 像', verb: '拿起', kind: 'inspect', inspect: { d: .5, s: 1.1, yaw: -.35, pitch: .12 }, meterHi: 206, expo0: .34 }),   // 12-11 晚 使用者：「Koros像為何不能拿起？」→ 改成可以拿。12-09 晚：飽足之神 Koros，半躺舉杯（矮櫃上原本收音機的位置）
    vase: () => ({ id: 'vase', zone: 'credenza', name: '白水仙', verb: '拿起', kind: 'inspect', inspect: { d: .54, s: 1, pitch: .14 }, meterHi: 212, expo0: .46 }),
    coat_rack: () => ({ id: 'coatrack', zone: 'door', name: '衣帽架', verb: '檢視', kind: 'view' }),
    floor_plant: () => ({ id: 'floorplant', zone: 'credenza', name: '馬拉巴栗', verb: '摸摸葉子', kind: 'use', use() { AU.play('rustle', [-1.15, 1, -1.70]); G.sayText('葉子比手掌還大，摸起來有點涼。'); } }),
    reading_table: () => ({ id: 'readingtable', zone: 'reading', name: '小圓桌', verb: '檢視', kind: 'view' }),
    phone: g => ({ id: 'phone', zone: 'reading', name: '轉盤電話', verb: '拿起話筒', kind: 'card',
      card: () => ({ t: '撥號盤中間的小卡', sub: '', body: `<p>${esc(OWNER.name)}　${esc(OWNER.nick)}</p>` + G.phoneHtml() }),
      use() { AU.play('click', G.wp(g)); G.sayText('嘟——。'); }, onLeave() { AU.play('click', G.wp(g)); } }),
  };                                                       // 矮櫃頂面高度（模型量出來再對）
  // 12-10 使用者：「布局位置也請設計一下室內設計擺放」→ 量過每件的外框再排：閱讀角（小圓桌、扶手椅、落地燈）整組往窗那邊挪 30 公分，
  // 讓出前牆左角給馬拉巴栗（原本樹冠穿進兩面牆、壓到落地燈）；扶手椅上方兩幅畫跟著挪；衣帽架離書架原本只有 6 公分 → 往門那邊 17 公分，標本盒再讓開
  // 12-10 深夜 配置 v2（使用者：「家具擺放要重新設計調整，不然超怪」；壁爐搬到左牆靠窗、扶手椅維持原本朝向）：配置圖 koros-3d/renders/layout_v2/
  // 閱讀區沿左牆：落地燈塞在胸牆和牆的轉角（扶手椅左後方，燈罩轉向椅子、照在椅子上方）→ 扶手椅（原本朝向：坐下看向窗和書桌，壁爐在左前方）
  // → 小圓桌在右手邊、電話在上面 → 馬拉巴栗在前牆角；扶手椅坐下的位置、視線在 game.js SEATS.armchair
  // 12-11 配置 v4（使用者：壁爐深色、搬到左牆中段；空間要像真人住、不擋手擋腳）：俯視圖與走道檢查 koros-3d/renders/layout_v4/（tools/layout_v4_plan.py）
  // 扶手椅：坐下朝窗和書桌、壁爐在左前方約 40°（原本朝向的意思）→ 放在胸牆靠門那側、背靠前牆；左手邊是貘窩（壁龕裡），右手前方小圓桌放電話、左後角落地燈（燈罩從左肩上方照過來，坐著伸手拿得到）
  // 矮櫃：嵌進胸牆靠窗那個壁龕（正面朝房內，門打開的範圍空著），上面 Koros 像、水仙，牆上巴別塔；馬拉巴栗在窗牆左段，跟窗右邊的邊桌盆栽對稱
  const RPH = [-.7421, 1.4006];   // 12-12 使用者：「有些物體都放在快掉下去」→ 電話、電話簿都往桌心收，離桌緣 4 公分左右
  [['armchair', -1.45, 0, 1.45, Math.PI, [-1.87, 1.09, -1.03, 1.81]], ['floor_lamp', -2.04, 0, 1.80, -.98, [-2.21, 1.63, -1.87, 1.97]],
   ['credenza', XL + .198, 0, -1.375, Math.PI / 2, [XL, -1.85, XL + .39, -.90]], ['reading_table', RT1[0], 0, RT1[1], RDA, [-1.03, 1.02, -.47, 1.58]], ['phone', RPH[0], .55, RPH[1], 1.57 + RDA], ['vase', XL + .165, CRED_TOP, -1.015, Math.PI / 2], ['koros_statue', XL + .515, 1.02, 0, Math.PI / 2],   // 12-11 晚：矮櫃靠窗那頭放留聲機 → Koros 像移到壁爐檯正中間（柱頭、陶瓶在兩邊）
  
   ['coat_rack', 1.78, 0, .62, 2.94, [1.54, .29, 2.08, .95]], ['floor_plant', -1.15, 0, -1.70, Math.PI, [-1.42, -1.98, -.88, -1.48]]].forEach(([id, x, y, z, ry, c]) => {
    const g = G.node(group(S, x, y, z, ry), id); if (c) { G.col(c[0], c[1], c[2], c[3]); if (id === 'armchair') W.armCol = G.cols[G.cols.length - 1]; }
    if (id === 'armchair') W.armG = g;
    const D = DECOR[id]; if (D) reg(g, D(g));
  });
  /* ---- 留聲機（12-11 晚 使用者：「歌曲感覺應該改成唱片機耶？看放哪」） ----
     放矮櫃靠窗那頭、《巴別塔》底下：不佔走道、不加家具，站著順手。桌上型手搖留聲機（koros-3d/blender/assets/gramophone.py），跟那五首 1916～1925 年的 78 轉唱片同年代
     按一下：搖發條 → 唱片轉起來 → 唱臂擺過去 → 唱針落下才出聲；放著再按＝換一張；最後一張再按＝收起來。一張放完自動換下一張 */
  { const gmG = group(S, XL + .183, CRED_TOP, -1.57, Math.PI / 2), GP = [XL + .23, CRED_TOP + .2, -1.57]; gmG.scale.setScalar(.9);   // 12-12 使用者：「有些物體都放在快掉下去」→ 跟矮櫃一樣深、前緣只剩 1 公分，搖把伸出櫃子外 → 縮成九成，前緣留 5 公分、搖把收在櫃面上
    rbox(.39, .16, .31, .006, M(0x4a281a, { roughness: .45 }), gmG, 0, .08, 0); const ph0 = cyl(.125, .125, .004, M(0x0c0b0a, { roughness: .3 }), gmG, -.036, .178, .005);
    AU.phono.pos = GP;
    const A0 = -.516, A1 = -1.31, N = AU.STATIONS.length;   // 唱臂角度：唱針在最外圈、最內圈（gramophone.py 印出來的）
    const gm = W.gram = { i: -1, t: -1, yaw: 0, lift: 0, w: 0, wT: 0, disc: ph0, arm: null, crank: null };
    // 圓標：每張唱片一張，歌名、歌手、年份（換唱片時換圖）
    const LBC = ['#7a2a22', '#23402f', '#24365a', '#5d3d1c', '#43243a'], lbC = canvas(256, 256), lbT = G.texFrom(lbC), lbM = M(0xffffff, { map: lbT, roughness: .65 });
    const setLabel = i => { const s = (AU.STATIONS[i] || {}).song, g = lbC.getContext('2d'); if (!s) return; g.setTransform(1, 0, 0, 1, 0, 0);
      g.fillStyle = LBC[i % LBC.length]; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#d9b873'; g.lineWidth = 2; [118, 112].forEach(q => { g.beginPath(); g.arc(128, 128, q, 0, 7); g.stroke(); });
      g.fillStyle = '#e6c98a'; g.textAlign = 'center'; g.textBaseline = 'middle';
      const fit = (t, y, px, mx, wt) => { g.font = `${wt} ${px}px ${FONT.serif}`; const k = Math.min(1, mx / g.measureText(t).width); g.font = `${wt} ${px * k}px ${FONT.serif}`; g.fillText(t, 128, y); };
      fit('78', 34, 20, 60, 600); fit(s.t, 74, 27, 176, 700); g.fillRect(58, 94, 140, 1.5); const as = String(s.a).split(/ & /); fit(as[0], 168, 19, 170, 600); if (as[1]) fit('& ' + as[1], 190, 17, 150, 600); fit(String(s.y), 216, 18, 80, 600);
      g.fillStyle = '#15100c'; g.beginPath(); g.arc(128, 128, 9, 0, 7); g.fill(); lbT.needsUpdate = true; };
    if (N) setLabel(0);
    G.node(gmG, 'gramophone', n => { if (n.Disc) gm.disc = n.Disc; if (n.Arm) { gm.arm = n.Arm; n.Arm.rotation.order = 'YXZ'; } gm.crank = n.Crank || null; if (n.Label) n.Label.material = lbM; });
    const songToast = i => { const s = (AU.STATIONS[i] || {}).song; if (s) G.toast('♪ ' + s.zh, 3200, `${s.a} · ${s.y}`); };   // 12-10 使用者：「歌曲 UI 超糟糕」→ 歌名一行，歌手與年份小字一行
    gm.go = i => { gm.was = gm.i >= 0; gm.i = i; AU.phono.lift(); gm.wT = 0;
      if (i < 0) { gm.t = -1; AU.play('click', GP); G.toast('留聲機停了'); return; }
      if (W.radio && W.radio.i >= 0) W.radio.set(-1);   // 收音機讓開
      AU.phono.cue(i); gm.t = 0; gm.lab = 0; gm.T = gm.was ? .95 : 1.2; if (!gm.was) AU.play('wind', GP); };
    AU.phono.onEnd = i => { if (gm.i === i) gm.go((i + 1) % N); };
    reg(gmG, { id: 'gramophone', zone: 'credenza', name: '留聲機', verb: () => gm.i < 0 ? '放唱片' : gm.i < N - 1 ? '換一張' : '收起來', kind: 'use', use() { if (N) gm.go(gm.i + 1 >= N ? -1 : gm.i + 1); } });
    W.anim.push(dt => {
      let yT = 0, lT = Math.abs(gm.yaw) > .03 ? .07 : 0;
      if (gm.t >= 0) { gm.t += dt; const k = gm.t, T = gm.T;
        if (!gm.was && k < T - .1 && gm.crank) gm.crank.rotation.x -= dt * 9;
        if (!gm.lab && k > T - .15) { gm.lab = 1; setLabel(gm.i); if (gm.was) AU.play('paper', GP); gm.wT = 8.17; }   // 每分鐘 78 轉
        lT = .07; if (k > T) yT = A0; if (k > T + 1) lT = 0;
        if (k > T + 1.2) { gm.t = -1; AU.phono.drop(); songToast(gm.i); } }
      else if (gm.i >= 0) { yT = A0 + (A1 - A0) * AU.phono.progress(); lT = 0; }
      else if (Math.abs(gm.yaw) < .002 && gm.w < .01 && gm.lift < .002) return;   // 收好了：不用再算
      gm.yaw += (yT - gm.yaw) * (1 - Math.exp(-dt * 5)); gm.lift += (lT - gm.lift) * (1 - Math.exp(-dt * 9)); gm.w += (gm.wT - gm.w) * (1 - Math.exp(-dt * 2.6));
      if (gm.arm) gm.arm.rotation.set(-gm.lift, gm.yaw, 0); gm.disc.rotation.y -= gm.w * dt;
    });
  }
  // ---- 壁爐（12-10 深夜第三版） ----
  // 使用者：「火爐我認為可以放馬來貘原本附近」「火請用煤火柴火 不要電子的壁爐」「要那種鑲嵌在房間的傳統壁爐，懂嗎」→
  // 左牆靠窗那段是煙囪胸牆（在 room.glb 裡：x -2.1～-1.68、z -2.0～-.30，地板到天花板，腰線、踢腳、天花線板都繞過轉角），
  // 大理石壁爐檯鑲在胸牆正面（深度縮成 24 公分）；爐膛往胸牆裡挖 38 公分：燻黑耐火磚、兩側往內收、後壁上半往前傾、上方煙架往後斜到一條喉口；
  // 鑄鐵爐柵（Sketchfab sealandco，CC BY）上架四根劈柴（Sketchfab DigitalSouls，CC BY），底下一層炭、地上有灰；爐床石板跟地板齊平、往房內伸 45 公分
  // 模型 models/fireplace.glb（koros-3d/tools/fireplace_build.py）：原點＝胸牆正面、地板、爐口中心；FireAnchor＝柴堆中間；Embers＝炭床
  // 12-11 配置 v4：胸牆移到左牆正中（x XL～XL+.42、z -.75～.75），離窗牆 1.25、離書桌左端 1.67；壁爐檯換成自己建模的古典深色大理石（fireplace_build.py CLASSIC：壁柱、楣、簷口，寬 1.43、檯面高 1.02）
  { const CB_X = XL + .42, FP_Z = 0, fpG = G.node(group(S, CB_X, 0, FP_Z, Math.PI / 2), 'fireplace');
    G.col(XL, -.75, CB_X, .75);                            // 胸牆
    G.col(CB_X, FP_Z - .72, CB_X + .225, FP_Z + .72);       // 壁爐檯（爐床只高 4 公釐，可以踩）
    const fire = W.fire = { on: true, k: 1 };   // 12-11 使用者：「爐火預設是點燃的」（聲音在進房那一刻開：game.js enter）
    const fr = group(fpG, 0, .241, -.182); fr.userData.keep = true;   // 火的根：模型載入後掛到 FireAnchor 上（keep：swapModel 換模型時會把根底下其他東西藏起來）
    // 火焰：前後兩排會轉向鏡頭的小平面，著色器做往上竄的噪聲（加法混合、不寫深度、不投影）。柴火：比較高、會竄動、根部暗紅→橘→芯黃白→尖端紅，沒有藍色
    const FV = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
    const FF = `uniform float uT, uK, uS, uA; varying vec2 vUv;
      float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }
      float fbm(vec2 p){ return .55 * vn(p) + .3 * vn(p * 2.1 + 3.7) + .15 * vn(p * 4.3 + 1.3); }
      void main(){
        float hh = .58 + .42 * vn(vec2(uS * 9.1, uT * 1.6));            // 這片火此刻多高（柴火竄得比較兇）
        float y0 = vUv.y, y = y0 / hh, x = vUv.x - .5;
        float n = fbm(vec2(vUv.x * 3.0 + uS * 7.1, y * 2.6 - uT * 2.6 + uS));
        float n2 = vn(vec2(vUv.x * 8.0 + uS * 3.3, y * 4.5 - uT * 4.2));   // 火舌
        float sway = (fbm(vec2(uS * 3.0, uT * 1.1)) - .5) * .5 * y;
        float w = .40 * pow(max(1.0 - y, 0.0), .7) * (.7 + .6 * n);
        float d = abs(x - sway) / max(w, .001);
        float top = 1.0 - smoothstep(.5, 1.0, y + (n - .5) * .5 + (n2 - .5) * .3);   // 12-11 v3：火太弱 → 淡出從一半高度才開始，火舌留得比較長
        float a = (1.0 - smoothstep(.4, 1.0, d)) * top * smoothstep(0.0, .06, y0) * (.55 + .6 * n2);
        vec3 c = mix(vec3(.85, .22, .04), vec3(1.0, .52, .12), smoothstep(.0, .3, y));
        c = mix(c, vec3(1.0, .82, .4), clamp((1.0 - d) * (1.0 - y * 1.1) * (.4 + n2), 0.0, 1.0) * .8);
        c = mix(c, vec3(.9, .28, .05), smoothstep(.55, .95, y));
        float br = .75 + .45 * vn(vec2(uS * 4.3 + 2.0, uT * 3.0));
        gl_FragColor = vec4(c * 1.65 * br, a * uK * uA);
      }`;
    // 12-11 v3 repo嗎轉使用者：「點火後幾乎看不到火」→ 火焰片從 16 加高到 24 公分、亮度和不透明度提高：火舌從柴縫竄到爐口一半高；爐膛裡另加一盞短距離的光照內壁和爐床
    const flames = [], fGeo = new T.PlaneGeometry(.11, .24); fGeo.translate(0, .12, 0);
    // 前排 7 片（沿柴堆、片寬 1.5 倍互相疊）＋後排 5 片（電腦版才有：偏高偏暗，移動時前後錯開＝有厚度）
    const FL = [...[1.3, 1.65, 1.4, 1.8, 1.5, 1.6, 1.25].map((h, i) => [-.15 + i * .05, .05 + (i % 2) * .012, 1.45, h, .95, 0]),
                ...[1.7, 2.0, 1.85, 2.1, 1.65].map((h, i) => [-.13 + i * .065, -.035, 1.6, h, .62, 1])];
    FL.forEach(([x, z, sw, sh, al, back], i) => {
      const m = new T.ShaderMaterial({ uniforms: { uT: { value: 0 }, uK: { value: 0 }, uS: { value: i * .137 + .05 }, uA: { value: al } }, vertexShader: FV, fragmentShader: FF,
        transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide });
      const q = new T.Mesh(fGeo, m); q.position.set(x, 0, z); q.scale.set(sw, sh, 1); q.renderOrder = back ? 4 : 5; q.userData.back = back; q.visible = false; fr.add(q); flames.push(q);
    });
    // 火光：偏紅橘、閃得明顯；放在爐口前 12 公分（光源在胸牆裡面的話，胸牆正面和壁爐檯會照不到）；不投影（點光源投影要多算 6 張陰影圖）
    const fL = new T.PointLight(0xff7a30, 0, 4.6, 2); fL.position.set(0, .14, .30); fr.add(fL);
    // 爐膛裡的光：照燻黑的內壁、爐床、柴堆後面（距離只到 0.9 公尺、衰減快：不投影，牆後面不會被照到太多）
    const fIn = new T.PointLight(0xff6a24, 0, .9, 2); fIn.position.set(0, .12, .04); fr.add(fIn);
    // 地上的光暈：爐床一片、爐床前地板一片（加法混合的放射漸層）
    const gTex = G.texFrom(canvas(256, 256, (g, w, h) => { const r = g.createRadialGradient(w / 2, h * .1, 0, w / 2, h * .1, w * .7); r.addColorStop(0, 'rgba(255,150,70,1)'); r.addColorStop(.45, 'rgba(255,100,40,.35)'); r.addColorStop(1, 'rgba(255,80,30,0)'); g.fillStyle = r; g.fillRect(0, 0, w, h); }));
    const glow = [[1.0, .45, .0058, .22, 1.0], [1.6, .8, .003, .8, .55]].map(([w, d, y, z, k]) => {
      const m = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshBasicMaterial({ map: gTex, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0, color: 0xff8a40 }));
      m.rotation.x = -Math.PI / 2; m.position.set(0, y, z); m.userData.k = k; m.userData.keep = true; m.visible = false; fpG.add(m); return m; });
    // 火星：偶爾從柴堆往上飄一顆（只有電腦版；低效模式不做粒子）
    const NSP = 28, spPos = new Float32Array(NSP * 3), spCol = new Float32Array(NSP * 3), sp = Array.from({ length: NSP }, () => ({ life: 0, max: 1, vx: 0, vy: 0, vz: 0 }));
    const spGeo = new T.BufferGeometry(); spGeo.setAttribute('position', new T.BufferAttribute(spPos, 3)); spGeo.setAttribute('color', new T.BufferAttribute(spCol, 3));
    const sparks = new T.Points(spGeo, new T.PointsMaterial({ size: .011, vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
    sparks.frustumCulled = false; sparks.visible = false; sparks.renderOrder = 6; fr.add(sparks);
    // 炭床：模型載入後換成會發紅光的材質（雜訊貼圖當發光圖，慢慢漂＝一塊一塊輪流亮暗）
    const emTex = G.texFrom(canvas(128, 128, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 90; i++) { const x = Math.random() * w, y = Math.random() * h, r = 4 + Math.random() * 14, gr = g.createRadialGradient(x, y, 0, x, y, r), a = .35 + Math.random() * .65;
        gr.addColorStop(0, `rgba(255,${150 + Math.random() * 80 | 0},60,${a})`); gr.addColorStop(1, 'rgba(255,60,10,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); } }));
    emTex.wrapS = emTex.wrapT = T.RepeatWrapping;
    const emM = [];
    G.node(fpG, 'fireplace', n => {
      if (n.FireAnchor) { n.FireAnchor.add(fr); fr.position.set(0, 0, 0); }
      if (n.Embers) n.Embers.traverse(o => { if (!o.isMesh) return; o.material = o.material.clone(); o.material.emissive = new T.Color(0xff4a12); o.material.emissiveMap = emTex; o.material.emissiveIntensity = 0; emM.push(o.material); o.material.needsUpdate = true; });
    });
    const camL = new T.Vector3();
    W.anim.push((dt, t) => {
      fire.k += ((fire.on ? 1 : 0) - fire.k) * Math.min(1, dt * (fire.on ? 1.6 : 2.5));
      const vis = fire.k > .01;
      flames.forEach(q => q.visible = vis && !(G.LOW && q.userData.back)); glow.forEach(m => m.visible = vis); sparks.visible = vis && !G.LOW;
      // 炭：熄火後還紅一下才暗（k 往下掉比較慢的那段）
      const ek = Math.max(0, fire.k * 1.15 - .1);
      if (!vis) { fL.intensity = fIn.intensity = 0; emM.forEach(m => m.emissiveIntensity = 0); return; }
      // 手機低效模式：火焰畫面、炭光、光暈都靜止，光不閃、沒有火星
      const f = G.LOW ? 1 : .74 + .1 * Math.sin(t * 5.3) + .08 * Math.sin(t * 11.1 + .8) + .05 * Math.sin(t * 17.7 + 2.1) + .05 * Math.sin(t * 2.3 + Math.sin(t * .7) * 3);
      fL.intensity = fire.k * 2.6 * f; fIn.intensity = fire.k * 3.2 * f;
      glow.forEach(m => m.material.opacity = fire.k * m.userData.k * f);
      emM.forEach(m => m.emissiveIntensity = ek * (G.LOW ? 2.3 : 2.0 + .6 * Math.sin(t * 1.7) * Math.sin(t * .63 + 1)));
      if (!G.LOW) emTex.offset.set(t * .011, t * .007);
      fr.worldToLocal(camL.copy(G.cam.position));   // 火焰片轉向鏡頭（低效模式也轉：不然側面看是一條線）
      flames.forEach(q => { q.rotation.y = Math.atan2(camL.x - q.position.x, camL.z - q.position.z); q.material.uniforms.uK.value = fire.k; q.material.uniforms.uT.value = G.LOW ? 3.7 : t; });
      if (G.LOW) return;
      for (let i = 0; i < NSP; i++) { const s = sp[i], j = i * 3;
        if (s.life <= 0) { if (Math.random() < dt * .9 * fire.k) { s.max = s.life = .7 + Math.random() * .9; spPos[j] = (Math.random() - .5) * .24; spPos[j + 1] = .04 + Math.random() * .06; spPos[j + 2] = (Math.random() - .5) * .1;
            s.vx = (Math.random() - .5) * .08; s.vy = .28 + Math.random() * .3; s.vz = (Math.random() - .3) * .06; } else { spCol[j] = spCol[j + 1] = spCol[j + 2] = 0; continue; } }
        s.life -= dt; s.vx += (Math.random() - .5) * dt * .6; spPos[j] += s.vx * dt; spPos[j + 1] += s.vy * dt; spPos[j + 2] += s.vz * dt;
        const a = Math.max(0, s.life / s.max) * (spPos[j + 1] < .55 ? 1 : 0); spCol[j] = a; spCol[j + 1] = a * .55; spCol[j + 2] = a * .15; }
      spGeo.attributes.position.needsUpdate = true; spGeo.attributes.color.needsUpdate = true;
    });
    const fpPos = fire.pos = () => G.wp(fr);
    reg(fpG, { id: 'fireplace', zone: 'reading', name: '壁爐', verb: () => fire.on ? '熄火' : '點火', kind: 'use',
      use() { fire.on = !fire.on; AU.play(fire.on ? 'match' : 'click', fpPos()); AU.fire(fpPos(), fire.on); G.say(fire.on ? 'fireOn' : 'fireOff'); } });
    // 檯面擺設（檯面高 1.015、深 19 公分 → 擺在離胸牆 10 公分那條線上）：黑繪雙耳陶瓶（Cleveland Museum of Art 1923.645 掃描，CC0）的博物館複製品、
    // 愛奧尼柱頭殘塊（Global Digital Heritage 掃描，CC BY；拿掉了黑色展示座）、一對黃銅燭台（12-11 晚起會點火）（Poly Haven brass_candleholders，CC0）
    const MT = 1.02, MX = CB_X + .10;
    reg(G.node(group(S, MX, MT, FP_Z + .30, Math.PI / 2), 'amphora'), { id: 'mantel.amphora', zone: 'reading', name: '黑繪陶瓶', verb: '檢視', kind: 'view' });
    reg(G.node(group(S, MX, MT, FP_Z - .30, Math.PI / 2), 'ionic_capital'), { id: 'mantel.capital', zone: 'reading', name: '愛奧尼柱頭殘塊', verb: '檢視', kind: 'view' });
    const cg = group(S, MX, MT, FP_Z, Math.PI / 2), CTOUCH = matchMedia('(pointer:coarse)').matches && !matchMedia('(pointer:fine)').matches;
    reg(G.node(cg, 'candlesticks'), { id: 'mantel.candles', zone: 'reading', name: '黃銅燭台', verb: () => candle.on ? '吹熄' : '點燃', kind: 'use', use() { candle.on = !candle.on; AU.play(candle.on ? 'match' : 'puff', G.wp(cg)); } });
    /* 12-11 晚 使用者：「蠟燭應該要可以點燃吧且預設點燃」。每枝一片火苗（著色器畫的水滴形，繞直軸轉向鏡頭）＋一圈光暈；
       光：電腦一枝一盞，手機兩枝合一盞、借用鏡頭那盞手燈（game.js handLight，平常是暗的；多一盞的話整個房間每個像素都要多算），低效模式沒有光、火苗不動 */
    const candle = W.candle = { on: true, k: 1 };
    const CF = `varying vec2 vUv; uniform float uT, uK, uS;
      void main() { float y = vUv.y, sw = (sin(uT * 2.3 + uS * 9.0) * .10 + sin(uT * 7.1 + uS * 4.0) * .05) * y * y, x = (vUv.x - .5) * 2.0 - sw;
        float w = .5 * pow(clamp(y * 1.02, 0.0, 1.0), .42) * pow(1.0 - y, .75) * 1.9 + .001, d = abs(x) / w;
        float a = (1.0 - smoothstep(.45, 1.0, d)) * smoothstep(0.0, .05, y);
        vec3 c = mix(vec3(1.0, .55, .16), vec3(1.0, .9, .62), clamp((1.0 - d) * 1.5, 0.0, 1.0));
        c = mix(c, vec3(1.0, .5, .12), smoothstep(.6, 1.0, y) * .7);
        float blue = 1.0 - smoothstep(.06, .24, y); c = mix(c, vec3(.16, .26, .75), blue * .85);
        gl_FragColor = vec4(c * 1.5, a * uK * mix(1.0, .5, blue)); }`;
    const cfG = new T.PlaneGeometry(.022, .046); cfG.translate(0, .023, 0);
    const hTex = G.texFrom(canvas(128, 128, (g, w) => { const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); r.addColorStop(0, 'rgba(255,190,110,.55)'); r.addColorStop(.18, 'rgba(255,160,80,.22)'); r.addColorStop(.5, 'rgba(255,130,50,.06)'); r.addColorStop(1, 'rgba(255,120,40,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); }));
    const cs = [-.56, .56].map((x, i) => { const g = group(cg, x, .3425, 0); g.userData.keep = true;
      const f = new T.Mesh(cfG, new T.ShaderMaterial({ uniforms: { uT: { value: i * 3.1 }, uK: { value: 1 }, uS: { value: .3 + i * .47 } }, vertexShader: FV, fragmentShader: CF, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }));
      const h = new T.Mesh(new T.PlaneGeometry(.26, .26), new T.MeshBasicMaterial({ map: hTex, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); h.position.y = .024;
      f.renderOrder = 5; h.renderOrder = 4; g.add(h, f);
      let L = null; if (!G.LOW && !CTOUCH) { L = new T.PointLight(0xffa850, 0, 1.9, 2); L.position.set(0, .035, .02); g.add(L); }
      return { g, f, h, L, ph: i * 2.7 }; });
    const cL = new T.Vector3();
    if (CTOUCH && !G.LOW) candle.share = { pos: (cg.updateWorldMatrix(true, false), cg.localToWorld(new T.Vector3(0, .3725, .12))), k: 0 };
    W.anim.push((dt, t) => {
      candle.k += ((candle.on ? 1 : 0) - candle.k) * Math.min(1, dt * (candle.on ? 4 : 9));
      const vis = candle.k > .02;
      cs.forEach(c => { c.f.visible = c.h.visible = vis; if (!vis) { if (c.L) c.L.intensity = 0; return; }
        const tt = G.LOW ? 2 : t + c.ph, fl = G.LOW ? 1 : .9 + .06 * Math.sin(tt * 3.1) + .04 * Math.sin(tt * 8.3 + Math.sin(tt * 1.3) * 2);
        c.g.worldToLocal(cL.copy(G.cam.position)); const ry = Math.atan2(cL.x, cL.z); c.f.rotation.y = c.h.rotation.y = ry;
        c.f.material.uniforms.uT.value = tt; c.f.material.uniforms.uK.value = candle.k; c.f.scale.set(1, (.92 + .08 * fl) * (.4 + .6 * candle.k), 1);
        c.h.material.opacity = candle.k * fl; if (c.L) c.L.intensity = candle.k * fl * .6; if (candle.share) candle.share.k = candle.k * fl * .75; });
      if (!vis && candle.share) candle.share.k = 0;
    });
  }

  // 12-10：扶手椅上讀到一半的書。CONTENT.readingList [{ title, author, about, cover }] 每次載入隨機挑一本；
  // 平裝小開本，書封、書脊用書架同一套畫法印原文書名（冒號前的主標題）和作者；cover 有填而且 a/ 裡有那張圖，書封就用那張圖。拿起來閱讀欄是簡介（about）
  { const RL = (Array.isArray(C.readingList) ? C.readingList : []).filter(b => b && typeof b === 'object' && filled(b.title));
    if (RL.length && W.armG) { const rb = RL[(Math.random() * RL.length) | 0], full = String(rb.title).trim(), main = full.split(/[:：]/)[0].trim() || full, author = filled(rb.author) ? String(rb.author).trim() : '';
      const sub = full.length > main.length ? full.slice(main.length).replace(/^[\s:：]+/, '') : '';
      const hs = G.bookHash(full), PAL = [['#e9e3d3', '#b8452f'], ['#d9dde0', '#2f4f6f'], ['#ece6d8', '#2f5a46'], ['#e4d9bf', '#7a3b2e'], ['#c9573a', '#f1e9d8'], ['#f0efe9', '#c79a2e'], ['#2b3e57', '#e2c66a']][hs % 7];
      const bw = .111, bh = .178, bt = .016 + ((hs >>> 8) % 5) * .002;
      const look = G.bookLook({ kind: 'paper', color: PAL[0], accent: PAL[1], label: null, title: main, author, sub: '', w: bw, h: bh, th: bt, spine: 'flat', ao: false });
      if (filled(rb.cover) && G.hasImg(rb.cover)) { look.front = look.front.clone(); look.front.map = G.tex(rb.cover); }
      const bk = G.makeBook({ w: bw, h: bh, th: bt, look, pages: [{ html: '' }, { draw: G.pageText([{ gap: 230 }, { t: main, size: 44, weight: 900, center: 1, after: 18 }, ...(sub ? [{ t: sub, size: 24, center: 1, after: 60 }] : [{ gap: 50 }]), ...(author ? [{ t: author, size: 26, center: 1 }] : [])]), html: '' }] });
      bk.quaternion.setFromRotationMatrix(FLAT).premultiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), W.armG.rotation.y - Math.PI / 2 + READ_TILT)); bk.visible = false; S.add(bk);
      const rdDef = bookDef(bk, 'reading', '扶手椅上的書', '拿起', main, author, 'reading');
      rdDef.card = () => ({ t: full, sub: author, body: (filled(rb.about) ? String(rb.about).split(/\n+/) : []).map(p => p.trim()).filter(Boolean).map(p => `<p>${esc(p)}</p>`).join('') });
      reg(bk, rdDef);
      // 位置：椅子模型載入後，從上往下打一條線量到那一點的表面高度，書底貼上去（模型換了也不會浮空或陷進去）
      const A = W.armG, rc = new T.Raycaster(), dn = new T.Vector3(0, -1, 0); let tries = 0;
      const place = () => { A.updateMatrixWorld(true); const p = A.localToWorld(new T.Vector3(READ_AT[0], 0, READ_AT[1])), q = A.localToWorld(new T.Vector3(READ_TOP[0], 0, READ_TOP[1])); rc.set(new T.Vector3(q.x, 2, q.z), dn); const h = rc.intersectObject(A, true)[0]; if (!h) return false;
        bk.position.set(p.x, h.point.y, p.z); bk.updateMatrixWorld(true); const b = new T.Box3().setFromObject(bk); bk.position.y += h.point.y + .0015 - b.min.y; bk.visible = true; if (G.R) G.R.shadowMap.needsUpdate = true; return true; };
      const tick = () => { if (place() || ++tries > 900) { const i = W.anim.indexOf(tick); if (i >= 0) W.anim.splice(i, 1); } }; W.anim.push(tick); } }

  // 12-09 使用者：房間太空 → 牆上加畫：前牆一大幅風景油畫（掛在矮櫃上方）、左牆兩張植物版畫（扶手椅上方）
  // 畫框：四根有斜角感的木條（外高內低）＋版畫有米白卡紙襯邊與玻璃反光；油畫直接繃在框裡、有厚度
  const hangArt = (p, x, y, z, ry, img, w, h, o = {}) => {
    const g = group(p, x, y, z, ry), fw = o.fw || .035, fd = o.fd || .03, mat = o.mat || 0;
    // 12-09 晚 使用者：「裱框部分材質也沒處理好」→ 原本是四根素色方塊對接；改成有線腳斷面（外高內低、內側一道凹槽）的木條、四角 45° 斜接，貼木紋（a/frame-wood.webp 灰階，顏色各框自己乘）
    // 12-11：木框跟軟木板框同樣的問題（frame-wood 圖滿是凹坑、偏灰，像漂流木）→ 平滑的深色木紋，各框的深淺照原本的顏色
    // 12-11 晚 協調：油畫那個金框還是凹坑木紋、像夾板條 → 老油畫的鍍金框：外緣一圈圓線、往裡一道大凹弧、一圈小圓珠線、平帶、內口一道唇；金箔偏暗偏舊、看得到一張張金箔的接縫、凹處積灰、凸處和四角磨出底下的紅色底漆（外框尺寸不變）
    const gilt = !!o.oil;
    const PROF = gilt ? [[0, 0, 1], [0, .5, 1], [.035, .62], [.07, .66, 1], [.09, .88], [.115, .97], [.15, 1], [.2, 1], [.235, .97], [.26, .9, 1], [.3, .83], [.36, .74], [.43, .66], [.5, .61], [.56, .58], [.6, .57, 1], [.625, .65], [.65, .7], [.675, .71], [.7, .69], [.725, .64], [.74, .57, 1], [.82, .55], [.87, .56, 1], [.89, .61], [.925, .61], [.96, .54], [1, .46, 1], [1, 0, 1]]
      : [[0, 0], [0, .86], [.07, 1], [.34, 1], [.42, .9], [.5, .93], [.58, .72], [.8, .6], [.86, .5], [1, .46], [1, 0]];   // [離外緣（×fw）, 高度（×fd）, 1＝稜線（不抹圓）]
    const NP = PROF.length, arcs = [0], segN = []; for (let i = 1; i < NP; i++) { const dd = (PROF[i][0] - PROF[i - 1][0]) * fw, dz = (PROF[i][1] - PROF[i - 1][1]) * fd, l = Math.hypot(dd, dz) || 1; arcs.push(arcs[i - 1] + l); segN.push([dz / l, dd / l]); }
    const arcT = arcs[NP - 1], ptN = (i, s) => { if (!gilt || PROF[i][2] || i === 0 || i === NP - 1) return segN[s]; const a = segN[i - 1], b = segN[i], x = a[0] + b[0], y = a[1] + b[1], l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
    let frM;
    if (gilt) { const GK = HI2 ? 2 : 1, GW = 1024, GH = 128, yA = i => arcs[i] / arcT * GH;
      const gT = G.texFrom(canvas(GW * GK, GH * GK, g => { g.scale(GK, GK); g.fillStyle = '#8b763b'; g.fillRect(0, 0, GW, GH);
        for (let i = 0; i < 90; i++) { const x = rnd(0, GW), y = rnd(0, GH), r = rnd(14, 60), gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${rnd(0, 1) > .35 ? '58,40,16' : '176,150,84'},${rnd(.06, .16)})`); gr.addColorStop(1, 'rgba(58,40,16,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r * .4, 2 * r, r * .8); }   // 年久的色調不均（有的地方蒙了一層褐、有的還亮）
        for (let i = 0; i < 1500; i++) { g.strokeStyle = `rgba(${rnd(0, 1) > .5 ? '236,200,112' : '74,52,18'},${rnd(.03, .1)})`; g.lineWidth = rnd(.4, 1.4); const x = rnd(-20, GW), y = rnd(0, GH); g.beginPath(); g.moveTo(x, y); g.lineTo(x + rnd(8, 60), y + rnd(-.6, .6)); g.stroke(); }   // 金箔刷痕
        for (let x = rnd(20, 60); x < GW; x += rnd(62, 84)) { for (let y = 0; y < GH; y += rnd(10, 26)) { const hh = rnd(6, 20), dx = rnd(-1.5, 1.5); g.fillStyle = `rgba(58,40,14,${rnd(.04, .1)})`; g.fillRect(x + dx, y, rnd(.6, 1.1), hh); g.fillStyle = `rgba(226,196,116,${rnd(.02, .06)})`; g.fillRect(x + dx + 1.2, y, rnd(2, 5), hh); } }                                              // 一張張金箔的接縫
        const band = (i0, i1, col, a, feather) => { const y0 = yA(i0), y1 = yA(i1), gr = g.createLinearGradient(0, y0 - feather, 0, y1 + feather), f = feather / (y1 - y0 + 2 * feather); gr.addColorStop(0, `rgba(${col},0)`); gr.addColorStop(f, `rgba(${col},${a})`); gr.addColorStop(1 - f, `rgba(${col},${a})`); gr.addColorStop(1, `rgba(${col},0)`); g.fillStyle = gr; g.fillRect(0, y0 - feather, GW, y1 - y0 + 2 * feather); };
        band(2, 4, '38,30,18', .6, 2); band(11, 15, '38,30,18', .55, 5); band(15, 16, '34,26,14', .6, 1.5); band(20, 23, '38,30,18', .62, 2); band(26, 27, '34,26,14', .5, 1.5); band(0, 1, '40,28,14', .45, 0); band(13, 15, '108,100,84', .14, 2); band(21, 22, '108,100,84', .12, 1);                                             // 凹處積灰
        for (let i = 0; i < 700; i++) { const k = [[2, 4], [12, 15], [21, 23]][i % 3]; g.fillStyle = `rgba(30,22,10,${rnd(.08, .25)})`; g.fillRect(rnd(0, GW), rnd(yA(k[0]), yA(k[1])), rnd(.6, 2.4), rnd(.5, 1.4)); }
        band(5, 8, '226,198,122', .14, 1); band(17, 19, '226,198,122', .18, .5); band(24, 25, '226,198,122', .12, .5);                                                                                                                                   // 凸處被擦亮
        const rub = (i0, i1, n, x0, x1) => { for (let i = 0; i < n; i++) { const x = rnd(x0, x1), y = rnd(yA(i0), yA(i1)); for (let j = 0, m = 2 + rnd(0, 4) | 0; j < m; j++) { g.fillStyle = `rgba(${92 + rnd(-12, 12) | 0},${38 + rnd(-6, 6) | 0},26,${rnd(.18, .5)})`; g.beginPath(); g.ellipse(x + rnd(-5, 5), y + rnd(-.8, .8), rnd(.8, 3.6), rnd(.35, .9), 0, 0, 7); g.fill(); } } };
        rub(4, 6, 46, 0, GW); rub(8, 9, 40, 0, GW); rub(17, 19, 34, 0, GW); rub(24, 25, 30, 0, GW); [[0, 34], [GW - 34, GW]].forEach(([a, b]) => { rub(4, 9, 34, a, b); rub(16, 20, 16, a, b); rub(23, 26, 14, a, b); });                                 // 凸處和四角磨出紅色底漆
        for (let i = 0; i < 6; i++) { const x = rnd(10, GW - 10), y = rnd(yA(4), yA(9)); for (let j = 0; j < 3; j++) { const r = rnd(.5, 1.3), dx = rnd(-1.2, 1.2), dy = rnd(-.6, .6), a = rnd(0, 3); g.fillStyle = 'rgba(86,36,24,.6)'; g.beginPath(); g.ellipse(x + dx, y + dy, r + .5, r * .6 + .4, a, 0, 7); g.fill(); g.fillStyle = '#b3a78c'; g.beginPath(); g.ellipse(x + dx, y + dy, r, r * .6, a, 0, 7); g.fill(); } }   // 幾處碰掉金箔、露出白色石膏底
        for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(26,18,8,${rnd(.2, .55)})`; g.beginPath(); g.arc(rnd(0, GW), rnd(0, GH), rnd(.3, .8), 0, 7); g.fill(); }
        [[0, 1], [GW, -1]].forEach(([x, s]) => { const gr = g.createLinearGradient(x, 0, x + s * 10, 0); gr.addColorStop(0, 'rgba(30,20,8,.55)'); gr.addColorStop(1, 'rgba(30,20,8,0)'); g.fillStyle = gr; g.fillRect(Math.min(x, x + s * 10), 0, 10, GH); }); }));   // 斜接縫裡的汙垢
      frM = M(0xffffff, { map: gT, bumpMap: gT, bumpScale: .0005, metalness: .48, roughness: .52 }); }
    else frM = M(0xffffff, { map: woodTex, color: new T.Color(o.frame || 0x4a3020).multiplyScalar(1.9).getHex(), roughness: .42 });
    const Wo = w / 2 + mat + fw, Ho = h / 2 + mat + fw;
    [[2 * Wo, 0, Ho, 0], [2 * Ho, Wo, 0, -Math.PI / 2], [2 * Wo, 0, -Ho, Math.PI], [2 * Ho, -Wo, 0, Math.PI / 2]].forEach(([Lo, fx, fy, rz], si) => {
      const P3 = [], UV = [], N3 = [];
      for (let i = 0; i < NP - 1; i++) {
        const [t0, z0] = PROF[i], [t1, z1] = PROF[i + 1], d0 = t0 * fw, d1 = t1 * fw, a0 = arcs[i], a1 = arcs[i + 1], n0 = ptN(i, i), n1 = ptN(i + 1, i);
        const q = [[-Lo / 2 + d0, -d0, z0 * fd, a0, n0], [Lo / 2 - d0, -d0, z0 * fd, a0, n0], [Lo / 2 - d1, -d1, z1 * fd, a1, n1], [-Lo / 2 + d1, -d1, z1 * fd, a1, n1]];
        [0, 2, 1, 0, 3, 2].forEach(k => { P3.push(q[k][0], q[k][1], q[k][2]); N3.push(0, q[k][4][0], q[k][4][1]); if (gilt) UV.push(q[k][0] / Lo + .5, 1 - q[k][3] / arcT); else UV.push(q[k][0] / .3 + si * .37, q[k][3] / .3 + si * .21); });
      }
      const bg = new T.BufferGeometry(); bg.setAttribute('position', new T.Float32BufferAttribute(P3, 3)); bg.setAttribute('uv', new T.Float32BufferAttribute(UV, 2)); bg.setAttribute('normal', new T.Float32BufferAttribute(N3, 3));
      const bar = new T.Mesh(bg, frM); bar.position.set(fx, fy, 0); bar.rotation.z = rz; g.add(bar);
    });
    box(w + 2 * mat, h + 2 * mat, .004, M(0x2a2420), g, 0, 0, .002);                                            // 背板
    if (mat) { const mc = canvas(256, 256, (cg, cw, ch) => G.paperFill(cg, cw, ch, '#f1ead8')); plane(w + 2 * mat, h + 2 * mat, M(0xffffff, { map: G.texFrom(mc), roughness: .95 }), g, 0, 0, .012); }
    const t = G.tex(img); t.anisotropy = 8;
    plane(w, h, M(0xffffff, { map: t, roughness: o.oil ? .55 : .9 }), g, 0, 0, mat ? .0125 : .016);
    if (mat) plane(w + 2 * mat, h + 2 * mat, new T.MeshStandardMaterial({ color: 0xffffff, roughness: .05, metalness: 0, transparent: true, opacity: .07 }), g, 0, 0, .02);   // 玻璃
    g.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    return g;
  };
  // 12-09：掛在牆上的畫拿不下來 → 只能檢視（說明在 viewtext.js）
  const regArt = (g, id, name, zone) => g && reg(g, { id, zone, name, verb: '檢視', kind: 'view' });
  // 12-10 使用者：「畫改為梵谷的星空或其他名畫」→ 矮櫃上方那幅換成梵谷《星夜》（1889，MoMA，公有領域）；art-landscape.webp 還留著給書桌相框當預設照片
  // 12-10 使用者：「星夜與房間風格似乎不符合」→ 梵谷的飽和藍跟深綠牆、胡桃木、黃銅不搭；換林布蘭《亞里斯多德與荷馬胸像》（1653，大都會博物館，公有領域）：
  // 暖褐與金、希臘題材，跟書架頂的大理石胸像、矮櫃上的雕像同一條線。畫是近正方形（143.5×136.5 cm），金色畫框
  // 12-10 使用者：「換阿」→ 換老彼得·布勒哲爾《巴別塔》（1563，維也納藝術史博物館，114×155 cm，橫幅）：一個沒有共同語言就蓋不完的大工程，跟想做系統架構／專案管理的人有關
  if (G.hasImg('art-babel.webp')) regArt(hangArt(S, XL + .012, 1.67, -1.375, Math.PI / 2, 'art-babel.webp', .96, .96 * 937 / 1280, { fw: .055, fd: .045, frame: 0x5e4219, oil: 1 }), 'art.babel', '布勒哲爾《巴別塔》', 'credenza');
  // 12-09 晚 使用者：矮櫃上的甲蟲玻璃罩跟牆上標本盒重複、兩張蕨類壓花也重複 → 玻璃罩拿掉、壓花只留一張置中在扶手椅上方
  // 12-09 使用者：要有昆蟲、植物標本 → 左牆兩張改成真的壓花標本台紙（扶手椅上方），右牆（書架與門之間）掛一盒昆蟲標本（深木盒、有玻璃）
  // 12-09 晚 使用者：留正向（橫放）那張壓花、空著的地方補東西 → 扶手椅上方上下兩幅：上面壓花，下面一張 1640 年代荷蘭人畫的福爾摩沙手繪地圖（Nationaal Archief，公有領域）
  // 12-10 使用者：「壓花和寶島圖為啥都是顛倒橫放？」→ 舊壓花是橫幅、舊地圖是東邊朝上（台灣橫躺）。換成直幅：1891 年王紫萁壓花台紙（Billings 標本館，公有領域）、
  // 北在上的貝林《福爾摩沙島與中國沿岸圖》（18 世紀中，公有領域）；兩張直幅改成扶手椅上方左右並排
  // 12-10 深夜 壁爐 A 案：古地圖掛到壁爐檯正上方（壁爐中心 z .70、檯面 1.015）；壓花移到小圓桌那頭、軟木板和壁爐檯之間（那段牆只有 44 公分 → 畫心縮到 27 公分）
  // 12-10 深夜 配置 v2：古地圖跟著壁爐走，掛在胸牆上、壁爐檯正上方（放大成 46 公分寬，壁爐上方是整間房的主畫）；壓花回 32 公分、掛到窗牆左段（胸牆和窗之間那段空牆，植物標本靠窗光）
  // 畫心高度跟前牆那排一樣 1.67
  // 12-10 深夜 配置 v2：壓花原本想放窗牆胸牆和窗之間，但窗簾拉開會收在那裡整個蓋住 → 改到右牆靠窗那段，以下面的邊桌（盆栽）為中線：植物標本跟盆栽一起、在窗邊有光的角落；那段牆原本空著
  if (G.hasImg('herbarium-3.webp')) regArt(hangArt(S, RX - .012, 1.67, -1.62, -Math.PI / 2, 'herbarium-3.webp', .32, .32 * 1188 / 854, { mat: .03, fw: .025, fd: .025, frame: 0x2b2019 }), 'herbarium', '壓花標本', 'reading');
  if (G.hasImg('art-formosa-bellin.webp')) regArt(hangArt(S, XL + .42 + .012, 1.67, 0, Math.PI / 2, 'art-formosa-bellin.webp', .46, .46 * 955 / 736, { mat: .03, fw: .025, fd: .025, frame: 0x2b2019 }), 'art.formosa', '福爾摩沙古地圖', 'reading');
  // 12-09 晚 使用者：「轉個角度直接變平面」→ 標本照片拆開（tools/_insect_split.py）：底紙＋標籤留平面，每隻昆蟲各自一片、
  // 用高度圖隆起（甲蟲背殼圓、腳薄、蝴蝶翅膀平），插在針上離底紙 1～2 公分，真的光會在底紙上投影；蜻蜓翅膀半透明
  const SPEC3D = G.hasImg('specimen-board.webp') && G.hasImg('specimen-atlas.webp') && G.hasImg('specimen-height.webp');
  if (SPEC3D || G.hasImg('specimen-insects.webp')) {
    // 照片裡紙的範圍（去掉照片自己拍進去的木框）：x 28～1185、y 18～640（原圖 1223×653）
    const PX0 = 28, PY0 = 18, PX1 = 1185, PY1 = 640, BW = .7, MPP = BW / (PX1 - PX0), BH = (PY1 - PY0) * MPP;
    // 12-09 深夜 使用者：「衣架根本直接擋到門入口」→ 門框到牆角只有 31 公分，衣帽架放那個角落一定擋門。跟標本盒對調：衣帽架移到書架旁（z .45，離門 1.5 公尺），標本盒往門那邊移（z .72 → 1.17）
    const ib = hangArt(S, RX - .012, 1.52, 1.36, -Math.PI / 2, SPEC3D ? 'specimen-board.webp' : 'specimen-insects.webp', BW, BH, { fw: .04, fd: .075, frame: 0x3a2618, inner: 0x5a3e28 });
    ib.traverse(o => { const m = o.material && o.material.map; if (o.isMesh && m && m.image === G.IMG[SPEC3D ? 'specimen-board.webp' : 'specimen-insects.webp']) { m.repeat.set((PX1 - PX0) / 1223, (PY1 - PY0) / 653); m.offset.set(PX0 / 1223, 1 - PY1 / 653); } });
    if (SPEC3D) {
      // [原圖 x, y, w, h, 圖集 x, y, 最大內距 px]；種類：b＝甲蟲（背殼高）、f＝蝴蝶（翅膀平）、d＝蜻蜓
      const AW = 2048, AH = 512, P = [[68, 28, 165, 266, 0, 0, 44.8, 'b'], [238, 111, 133, 144, 169, 0, 32.6, 'b'], [367, 35, 293, 209, 306, 0, 51.6, 'f'], [650, 40, 290, 209, 603, 0, 52.0, 'f'], [74, 313, 152, 191, 897, 0, 39.6, 'b'],
        [218, 313, 174, 193, 1053, 0, 40.2, 'b'], [401, 277, 221, 144, 1231, 0, 44.8, 'f'], [683, 287, 217, 146, 1456, 0, 39.4, 'f'], [892, 277, 298, 221, 1677, 0, 35.0, 'd'], [714, 484, 158, 100, 0, 270, 29.4, 'f']];
      const hImg = G.IMG['specimen-height.webp'], hc = document.createElement('canvas'); hc.width = AW; hc.height = AH;
      const hg = hc.getContext('2d', { willReadFrequently: true }); hg.drawImage(hImg, 0, 0, AW, AH); const HD = hg.getImageData(0, 0, AW, AH).data;
      const atlas = G.tex('specimen-atlas.webp'); atlas.anisotropy = 8;
      // 12-09 深夜 使用者：檢視時每隻昆蟲底下是一塊長方形陰影 → 檢視器複製物件時不會帶 customDepthMaterial，整片方形面都在投影。
      // 改成把面裁成昆蟲輪廓（三個頂點附近都透明的三角形丟掉），不靠深度材質也只投出昆蟲形狀的影子
      const aCan = document.createElement('canvas'); aCan.width = AW; aCan.height = AH; const aCtx = aCan.getContext('2d', { willReadFrequently: true }); aCtx.drawImage(G.IMG['specimen-atlas.webp'], 0, 0, AW, AH); const AD = aCtx.getImageData(0, 0, AW, AH).data;
      const mats = {
        b: new T.MeshStandardMaterial({ map: atlas, roughness: .58, metalness: .0, alphaTest: .45, side: T.DoubleSide }),          // 甲蟲背殼有光澤
        f: new T.MeshStandardMaterial({ map: atlas, roughness: .82, alphaTest: .45, side: T.DoubleSide }),
        d: new T.MeshStandardMaterial({ map: atlas, roughness: .6, transparent: true, alphaTest: .05, depthWrite: false, side: T.DoubleSide }) };
      const depthM = new T.MeshDepthMaterial({ map: atlas, alphaTest: .45, depthPacking: T.RGBADepthPacking });
      const pinM = new T.MeshStandardMaterial({ color: 0xc9c4b8, metalness: .9, roughness: .3 }), headM = new T.MeshStandardMaterial({ color: 0x111111, roughness: .35 });
      const Z0 = .0165;                                                       // 底紙平面（hangArt 沒有襯紙時圖放在 z .016）
      P.forEach(([x, y, w, h, ax, ay, md, k]) => {
        const sw = w * MPP, sh = h * MPP, cx = (x + w / 2 - PX0) * MPP - BW / 2, cy = BH / 2 - (y + h / 2 - PY0) * MPP;
        const geo = new T.PlaneGeometry(sw, sh, Math.max(8, Math.round(w / 5)), Math.max(8, Math.round(h / 5)));
        const pos = geo.attributes.position, uv = geo.attributes.uv;
        const lift = k === 'b' ? .010 : .016, dome = k === 'b' ? md * MPP * .9 : k === 'f' ? md * MPP * .12 : md * MPP * .6;
        for (let i = 0; i < pos.count; i++) {
          const u = uv.getX(i), v = uv.getY(i), px = Math.round(ax + u * (w - 1)), py = Math.round(ay + (1 - v) * (h - 1));
          const hv = HD[(py * AW + px) * 4] / 255;
          let z = hv * dome; if (k === 'f') z += Math.abs(u - .5) * sw * .08;   // 蝴蝶翅膀微微上翹
          pos.setZ(i, z); uv.setXY(i, (ax + u * w) / AW, 1 - (ay + (1 - v) * h) / AH);
        }
        { const va = new Uint8Array(pos.count);
          for (let i = 0; i < pos.count; i++) { const px = Math.round(uv.getX(i) * AW), py = Math.round((1 - uv.getY(i)) * AH); let mx = 0;
            for (let dy = -3; dy <= 3; dy += 3) for (let dx = -3; dx <= 3; dx += 3) { const qx = Math.min(ax + w - 1, Math.max(ax, px + dx)), qy = Math.min(ay + h - 1, Math.max(ay, py + dy)); mx = Math.max(mx, AD[(qy * AW + qx) * 4 + 3]); }
            va[i] = mx > 12 ? 1 : 0; }
          const ix = geo.index.array, keep = []; for (let i = 0; i < ix.length; i += 3) if (va[ix[i]] || va[ix[i + 1]] || va[ix[i + 2]]) keep.push(ix[i], ix[i + 1], ix[i + 2]);
          geo.setIndex(keep); }
        geo.computeVertexNormals();
        const m = new T.Mesh(geo, mats[k]); m.position.set(cx, cy, Z0 + lift); m.castShadow = k !== 'd'; m.receiveShadow = true; m.customDepthMaterial = depthM; ib.add(m);
        // 昆蟲針：從身體中間穿過，黑色針頭露在上面
        const pz = Z0 + lift + dome + .006, pin = new T.Mesh(new T.CylinderGeometry(.00035, .00035, pz - Z0 + .002, 5), pinM);
        pin.rotation.x = Math.PI / 2; pin.position.set(cx, cy + (k === 'b' ? -sh * .08 : 0), Z0 + (pz - Z0) / 2); ib.add(pin);
        const hd = new T.Mesh(new T.SphereGeometry(.0011, 8, 6), headM); hd.position.set(pin.position.x, pin.position.y, pz + .001); ib.add(hd);
      });
    }
    ib.add(new T.Mesh(new T.PlaneGeometry(BW, BH), new T.MeshStandardMaterial({ color: 0xffffff, roughness: .05, transparent: true, opacity: .08, depthWrite: false }))); ib.children[ib.children.length - 1].position.z = .07;   // 玻璃蓋
    reg(ib, { name: '昆蟲標本盒', verb: '看看', kind: 'use', use() { G.sayText('大藍閃蝶、帝王斑蝶、鍬形蟲和一隻蜻蜓。蝴蝶的藍是鱗片的結構色，換個角度看顏色會變。'); }, card: () => ({ t: '昆蟲標本盒', sub: '', body: '<p>大藍閃蝶、帝王斑蝶、鍬形蟲和一隻蜻蜓。</p>' }) });
  }

  // 前牆：畫框與月曆。12-09 晚 使用者：馬來貘那幅換掉 → 1660 年 Cellarius《和諧大宇宙》的哥白尼星圖（公有領域，手工上色銅版畫）
  // 12-10 使用者：「星圖不要 換別的」→ 杜勒《憂鬱 I》（1514 銅版畫，NGA，CC0）：書房、工具、沙漏、魔方陣，跟這間房的解謎氣氛合
  // 12-10 fc 轉使用者：門這面牆太擠（月曆夾在門框和畫之間、下面又是開關）→ 月曆搬到窗牆時鐘下面；《憂鬱 I》跟《巴別塔》中心線對齊（1.67）、靠過去留 14 公分
  const art = G.hasImg('art-melencolia.webp') ? hangArt(S, -1.45, 1.67, RZ - .012, Math.PI, 'art-melencolia.webp', .34, .34 * 1152 / 900, { mat: .035, fw: .03, fd: .028, frame: 0x3d2317 }) : group(S, -1.45, 1.62, RZ - .01, Math.PI);
  reg(art, { id: 'art.melencolia', zone: 'tapir', name: '杜勒《憂鬱 I》', verb: '檢視', kind: 'view' });
  // 12-10 fc 轉使用者：門框和《憂鬱 I》之間、開關上方那片綠牆「可以再掛點小東西」→ 三件：
  //   信插、帕德嫩神廟舊明信片（兩件中心都對齊版畫中線 1.67）、門邊鑰匙掛板（明信片正下方、開關上方）
  //   12-10 晚 使用者看到圓形氣壓計：「怎多一個時鐘？別重複啊」→ 氣壓計拿掉，原位改掛胡桃木信插（拱頂、兩層斜插袋，不是圓的、沒有指針）
  //   空牆 x .245（版畫外框）～ .775（門框外緣）；鑰匙最低 1.41，離開關上緣 1.31 還有 10 公分，手伸過去按開關不會碰到
  {
    const WZ = RZ - .006, PI = Math.PI;
    // 程式的 brass 在牆邊被環境反光洗成米白 → 這三件用暗一點的舊黃銅
    const brassW = M(0x5e4318, { metalness: .5, roughness: .42 }), walnut = M(0x4a3020, { map: woodTex, roughness: .5, color: 0x6a4a32 });
    // ── 信插：胡桃木拱頂背板＋兩層斜插袋（後層高、前層低），寬 19 公分；插著三封寄給 Koros 的信和一張埃皮達魯斯古劇場的戲票票根
    //   後層：雅典來的奶油色信封（貓頭鷹郵票、雅典郵戳）＋羅馬來的航空信封（紅藍斜紋邊）；前層：倫敦來的牛皮紙信封（印刷郵資戳）＋戲票
    const lr = group(S, .395, 1.67, WZ, PI);
    // 12-11 4.B：木頭本體換成正式模型 models/letter_rack.glb（背板斜角、指接榫插袋、黃銅掛孔）；放在子節點，換模型時只藏程式畫的木頭、信不動
    const lrw = G.node(group(lr, 0, 0, 0, 0), 'letter_rack');
    { const sh = new T.Shape(), hw = .095, y0 = -.105, y1 = .098, ya = .138;   // 背板：下方直角、上緣拱起（拱頂高過信封，遠看得出是拱形信插）
      sh.moveTo(-hw, y0); sh.lineTo(hw, y0); sh.lineTo(hw, y1); sh.quadraticCurveTo(hw, ya, 0, ya); sh.quadraticCurveTo(-hw, ya, -hw, y1); sh.lineTo(-hw, y0);
      const eg = new T.ExtrudeGeometry(sh, { depth: .01, bevelEnabled: true, bevelThickness: .0015, bevelSize: .0015, bevelSegments: 2, curveSegments: 24 });
      const uv = eg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 3, uv.getY(i) * 3);
      const bp = new T.Mesh(eg, walnut); bp.position.z = .0015; bp.castShadow = true; bp.receiveShadow = true; lrw.add(bp);
      const hole = new T.Mesh(new T.CylinderGeometry(.0042, .0042, .002, 14), brassW); hole.rotation.x = PI / 2; hole.position.set(0, .118, .0135); lrw.add(hole); }   // 掛釘的黃銅圈
    // 插袋：前板往外斜（上緣離牆遠一點）＋兩側板＋底板
    const pocket = (yb, h, zf, tilt) => {
      const fb = rbox(.19, h, .007, .002, walnut, lrw, 0, yb + h / 2, zf); fb.rotation.x = -tilt; fb.castShadow = true;
      const dz = zf - .012;
      [-.0915, .0915].forEach(x => { const s = rbox(.007, h, dz, .0015, walnut, lrw, x, yb + h / 2, .012 + dz / 2); s.castShadow = true; });
      rbox(.19, .006, dz, .0015, walnut, lrw, 0, yb + .003, .012 + dz / 2);
    };
    pocket(-.012, .05, .036, .10);     // 後層：上緣 y .038
    pocket(-.105, .052, .064, .10);    // 前層：上緣 y -.053
    // 紙：信封與票根的畫面（只有插袋上緣露出來的上半部看得到：郵票、郵戳、寄件人）
    const paperM = t => M(0xffffff, { map: t, roughness: .86, side: T.DoubleSide });
    const stamp = (g, x, y, w, h, bg, draw, label, val) => {   // 齒孔郵票
      g.fillStyle = '#f6f1e4'; g.fillRect(x - 6, y - 6, w + 12, h + 12);
      g.fillStyle = bg; g.fillRect(x, y, w, h); draw(g, x, y, w, h);
      g.fillStyle = '#f6f1e4'; g.font = '700 17px Georgia, serif'; g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText(label, x + 7, y + 6);
      g.textAlign = 'right'; g.textBaseline = 'bottom'; g.fillText(val, x + w - 6, y + h - 5);
      g.fillStyle = '#d9d2c1'; for (let i = x - 6; i <= x + w + 6; i += 9) { g.beginPath(); g.arc(i, y - 6, 2.6, 0, PI * 2); g.fill(); g.beginPath(); g.arc(i, y + h + 6, 2.6, 0, PI * 2); g.fill(); }
      for (let j = y - 6; j <= y + h + 6; j += 9) { g.beginPath(); g.arc(x - 6, j, 2.6, 0, PI * 2); g.fill(); g.beginPath(); g.arc(x + w + 6, j, 2.6, 0, PI * 2); g.fill(); }
    };
    const postmark = (g, cx, cy, top, date, col) => {   // 圓郵戳＋右邊波浪銷票線
      g.save(); g.strokeStyle = col; g.fillStyle = col; g.globalAlpha = .78; g.lineWidth = 3;
      g.beginPath(); g.arc(cx, cy, 52, 0, PI * 2); g.stroke(); g.lineWidth = 1.6; g.beginPath(); g.arc(cx, cy, 34, 0, PI * 2); g.stroke();
      g.font = '700 15px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      [...top].forEach((ch, i, a) => { const a0 = -PI / 2 + (i - (a.length - 1) / 2) * .27; g.save(); g.translate(cx + Math.cos(a0) * 43, cy + Math.sin(a0) * 43); g.rotate(a0 + PI / 2); g.fillText(ch, 0, 0); g.restore(); });
      g.font = '700 16px Georgia, serif'; g.fillText(date, cx, cy + 2);
      g.lineWidth = 2.6; for (let k = 0; k < 4; k++) { g.beginPath(); for (let x = 0; x < 150; x += 4) { const yy = cy - 24 + k * 16 + Math.sin(x / 11) * 4; x ? g.lineTo(cx - 70 - x, yy) : g.moveTo(cx - 70, yy); } g.stroke(); }
      g.restore();
    };
    const aged = (g, w, h, base, n) => { g.fillStyle = base; g.fillRect(0, 0, w, h); for (let i = 0; i < n; i++) { g.fillStyle = `rgba(110,85,50,${rnd(.02, .06)})`; g.fillRect(rnd(0, w), rnd(0, h), rnd(1, 3), rnd(1, 3)); }
      const eg = g.createLinearGradient(0, 0, w, h); eg.addColorStop(0, 'rgba(120,90,40,.10)'); eg.addColorStop(.5, 'rgba(0,0,0,0)'); eg.addColorStop(1, 'rgba(120,90,40,.14)'); g.fillStyle = eg; g.fillRect(0, 0, w, h); };
    // A 雅典：奶油色，ΕΛΛΑΣ 貓頭鷹郵票（雅典娜的貓頭鷹），郵戳 ΑΘΗΝΑ 14.IX.2025，左上手寫寄件地 Πλάκα, Αθήνα
    const envA = G.texFrom(canvas(640, 440, (g, w, h) => {
      aged(g, w, h, '#efe4c8', 700);
      stamp(g, w - 128, 30, 92, 112, '#3e5d74', (g, x, y, sw, sh) => { const cx = x + sw / 2, cy = y + sh / 2 + 6; g.fillStyle = '#e8dcc0';
        g.beginPath(); g.ellipse(cx, cy + 10, 22, 28, 0, 0, PI * 2); g.fill(); g.beginPath(); g.ellipse(cx, cy - 16, 20, 15, 0, 0, PI * 2); g.fill();
        g.beginPath(); g.moveTo(cx - 18, cy - 26); g.lineTo(cx - 12, cy - 36); g.lineTo(cx - 7, cy - 27); g.moveTo(cx + 18, cy - 26); g.lineTo(cx + 12, cy - 36); g.lineTo(cx + 7, cy - 27); g.fill();
        g.fillStyle = '#3e5d74'; [-8, 8].forEach(d => { g.beginPath(); g.arc(cx + d, cy - 16, 5.5, 0, PI * 2); g.fill(); }); g.fillStyle = '#e8dcc0'; [-8, 8].forEach(d => { g.beginPath(); g.arc(cx + d, cy - 16, 1.8, 0, PI * 2); g.fill(); }); }, 'ΕΛΛΑΣ', '1,80€');
      postmark(g, w - 200, 92, 'ΑΘΗΝΑ', '14.IX.25', '#2a2a3a');
      g.fillStyle = '#2c2a3a'; g.font = 'italic 500 26px Georgia, serif'; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillText('Πλάκα, Αθήνα', 34, 62);
      g.font = 'italic 500 34px Georgia, serif'; g.fillText('K. Koros', 150, 290); g.font = 'italic 500 26px Georgia, serif'; g.fillText('— by hand, if the post allows —', 150, 336);
    }));
    // B 羅馬：航空信封，紅藍斜紋邊，左上 PAR AVION 藍標，ITALIA 郵票（多立克柱頭），郵戳 ROMA 02.X.25
    const envB = G.texFrom(canvas(560, 500, (g, w, h) => {
      aged(g, w, h, '#f1ede2', 500);
      g.save(); g.beginPath(); g.rect(0, 0, w, h); g.rect(18, 18, w - 36, h - 36); g.clip('evenodd');
      for (let i = -h; i < w + h; i += 36) { g.fillStyle = (i / 36) % 2 ? '#b8322c' : '#2b4c8c'; g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 18, 0); g.lineTo(i + 18 - h, h); g.lineTo(i - h, h); g.fill(); }
      g.restore();
      g.fillStyle = '#2b4c8c'; g.fillRect(36, 40, 150, 44); g.fillStyle = '#f1ede2'; g.font = '700 17px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('PAR AVION', 111, 55); g.font = '600 12px Georgia, serif'; g.fillText('BY AIR MAIL', 111, 74);
      stamp(g, w - 122, 40, 84, 104, '#8a5a2a', (g, x, y, sw, sh) => { const cx = x + sw / 2; g.fillStyle = '#efe2c4';
        g.fillRect(cx - 22, y + 34, 44, 7); g.fillRect(cx - 17, y + 41, 34, 5); for (let k = -2; k <= 2; k++) g.fillRect(cx + k * 6 - 2, y + 46, 4, 40); g.fillRect(cx - 18, y + 86, 36, 5); }, 'ITALIA', '€1,30');
      postmark(g, w - 190, 110, 'ROMA', '02.X.25', '#33302c');
      g.fillStyle = '#2c2a3a'; g.font = 'italic 500 30px Georgia, serif'; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillText('Sig. K. Koros', 120, 330);
    }));
    // C 倫敦：牛皮紙信封，右上紅色印刷郵資框 POSTAGE PAID · GB，郵戳 LONDON 18 NOV 25，左上打字機寄件人 Printed Papers — Please do not bend
    const envC = G.texFrom(canvas(620, 380, (g, w, h) => {
      aged(g, w, h, '#b89466', 900);
      g.strokeStyle = '#9b2a22'; g.lineWidth = 3; g.strokeRect(w - 168, 28, 134, 86); g.fillStyle = '#9b2a22'; g.font = '700 18px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('POSTAGE', w - 101, 52); g.fillText('PAID', w - 101, 74); g.font = '700 15px Georgia, serif'; g.fillText('GB', w - 101, 98);
      postmark(g, w - 250, 76, 'LONDON', '18 NOV 25', '#2c2420');
      g.fillStyle = '#2b2218'; g.font = '500 20px "Courier New", monospace'; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillText('PRINTED PAPERS', 30, 50); g.fillText('Please do not bend', 30, 78);
      g.font = '500 26px "Courier New", monospace'; g.fillText('K. KOROS', 170, 250);
    }));
    // 票根：埃皮達魯斯古劇場（ΑΡΧΑΙΟ ΘΕΑΤΡΟ ΕΠΙΔΑΥΡΟΥ），索福克勒斯《伊底帕斯王》（ΟΙΔΙΠΟΥΣ ΤΥΡΑΝΝΟΣ），19.07.2025，第 12 排 7 號；下緣撕過
    const tick = G.texFrom(canvas(300, 640, (g, w, h) => {
      aged(g, w, h, '#ece2c9', 300);
      g.fillStyle = '#8c2f23'; g.fillRect(0, 0, w, 120);
      g.fillStyle = '#f3e9d2'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 22px Georgia, serif'; g.fillText('ΑΡΧΑΙΟ ΘΕΑΤΡΟ', w / 2, 40); g.fillText('ΕΠΙΔΑΥΡΟΥ', w / 2, 72); g.font = '600 13px Georgia, serif'; g.fillText('EPIDAURUS · ANCIENT THEATRE', w / 2, 102);
      g.fillStyle = '#2a201a'; g.font = '700 25px Georgia, serif'; g.fillText('ΟΙΔΙΠΟΥΣ', w / 2, 175); g.fillText('ΤΥΡΑΝΝΟΣ', w / 2, 207);
      g.font = '500 18px Georgia, serif'; g.fillText('19.07.2025 · 21:00', w / 2, 255);
      g.strokeStyle = 'rgba(40,30,20,.5)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(26, 285); g.lineTo(w - 26, 285); g.stroke();
      g.font = '600 20px Georgia, serif'; g.fillText('ΣΕΙΡΑ 12', w / 2, 320); g.fillText('ΘΕΣΗ 7', w / 2, 350);
      g.strokeStyle = 'rgba(140,47,35,.6)'; g.lineWidth = 2; g.beginPath(); g.arc(w / 2, 470, 70, PI, 0); g.stroke(); for (let k = 1; k < 4; k++) { g.beginPath(); g.arc(w / 2, 470, 70 - k * 16, PI, 0); g.stroke(); }   // 劇場半圓看台的線條
      g.setLineDash([6, 6]); g.strokeStyle = 'rgba(40,30,20,.45)'; g.beginPath(); g.moveTo(10, 560); g.lineTo(w - 10, 560); g.stroke(); g.setLineDash([]);
      g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 12) g.lineTo(x, h - 18 - Math.random() * 16); g.lineTo(w, h); g.fill(); g.globalCompositeOperation = 'source-over';   // 撕過的下緣
    }));
    // 12-11：信封原本是一片零厚度的平面 → 有厚度的信封（裝著信紙，th 公尺）：正面貼圖、背面與四邊是信封紙的顏色（邊比面暗一點，看得出是摺起來的紙邊）；票根仍是一張薄卡
    const ltN = G.paperNormal ? G.paperNormal() : null;
    const sheet = (tex, w, h, x, yb, z, rz, rx, transparent, th, col) => { const m = paperM(tex); if (transparent) { m.transparent = true; m.alphaTest = .5; } if (ltN) { m.normalMap = ltN; m.normalScale.set(.3, .3); }
      let geo = new T.PlaneGeometry(w, h), mats = m;
      if (th) { m.side = T.FrontSide; const c = new T.Color(col), face = M(c.getHex(), { roughness: .88 }), edge = M(c.clone().multiplyScalar(.72).getHex(), { roughness: .95 }); geo = new T.BoxGeometry(w, h, th); mats = [edge, edge, edge, edge, m, face]; }
      const s = new T.Mesh(geo, mats); const p = group(lr, x, yb, z, 0); p.rotation.set(-rx, 0, rz); s.position.y = h / 2; p.add(s); s.castShadow = true; s.receiveShadow = true; return s; };
    sheet(envB, .124, .111, .022, -.006, .018, -.05, .05, false, .0016, '#f1ede2');
    sheet(envA, .150, .103, -.014, -.006, .0265, .03, .07, false, .0022, '#efe4c8');
    sheet(envC, .146, .089, .016, -.099, .045, -.025, .06, false, .0026, '#b89466');
    sheet(tick, .040, .085, -.052, -.099, .054, .09, .08, true);
    reg(lr, { id: 'wall.letters', zone: 'door', name: '信插', verb: '檢視', kind: 'view' });

    // ── 鑰匙掛板：胡桃木板＋三個黃銅鉤；左鉤一串兩把鑰匙、右鉤一個皮革吊牌掛一把，中間空著
    const kr = G.node(group(S, .66, 1.52, WZ, PI), 'key_rack');   // 12-11 4.B：換成正式模型 models/key_rack.glb（鑄銅掛鉤、真的鑰匙齒與銑槽、車線皮吊牌）；下面程式畫的是備援
    rbox(.17, .055, .016, .004, walnut, kr, 0, 0, .008);
    [-.06, .06].forEach(x => { const s = new T.Mesh(new T.CylinderGeometry(.0035, .0035, .002, 12), brassW); s.rotation.x = PI / 2; s.position.set(x, .016, .0165); kr.add(s); });   // 固定螺絲
    const nickel = M(0x5c5b58, { metalness: .55, roughness: .38 }), brassK = M(0x6e5220, { metalness: .5, roughness: .4 });
    const hooks = [-.055, 0, .055].map(x => {
      const h = group(kr, x, -.008, .016, 0);
      const st = new T.Mesh(new T.CylinderGeometry(.0026, .0026, .026, 10), brassW); st.rotation.x = PI / 2; st.position.z = .013; h.add(st);
      const up = new T.Mesh(new T.CylinderGeometry(.0024, .0024, .012, 10), brassW); up.position.set(0, .006, .026); h.add(up);
      const tip = new T.Mesh(new T.SphereGeometry(.0038, 12, 8), brassW); tip.position.set(0, .013, .026); h.add(tip);
      h.traverse(o => { if (o.isMesh) o.castShadow = true; }); return h;
    });
    const key = (p, m, len, rz) => {   // 一把鑰匙：圓頭（環）＋桿＋齒，從掛點往下垂
      const k = group(p, 0, 0, 0, 0); k.rotation.z = rz;
      const bow = new T.Mesh(new T.TorusGeometry(.0085, .0032, 8, 20), m); bow.position.y = -.011; k.add(bow);
      const sh = new T.Mesh(new T.BoxGeometry(.0042, len, .0022), m); sh.position.y = -.0195 - len / 2; k.add(sh);
      [[.004, .006], [.0035, .004], [.0042, .007], [.003, .005]].forEach(([w, h], i) => { const t = new T.Mesh(new T.BoxGeometry(w, h, .0022), m); t.position.set(.0035 + w / 2 - .001, -.026 - len * .45 - i * .0065, 0); k.add(t); });
      k.traverse(o => { if (o.isMesh) o.castShadow = true; }); return k;
    };
    { const ring = group(hooks[0], 0, .002, .026, 0);   // 鑰匙圈掛在鉤子上
      const r = new T.Mesh(new T.TorusGeometry(.012, .0012, 6, 28), nickel); r.position.y = -.011; r.rotation.y = .25; ring.add(r);
      const hang = group(ring, 0, -.022, 0, 0); key(hang, brassK, .036, .12); key(hang, nickel, .028, -.16); }
    { const f = group(hooks[2], 0, .002, .026, 0);
      const loop = new T.Mesh(new T.TorusGeometry(.005, .0018, 6, 16), M(0x3a2418, { roughness: .7 })); loop.position.y = -.004; f.add(loop);
      const tag = rbox(.018, .046, .0035, .0016, M(0x4a2614, { roughness: .6 }), f, 0, -.031, 0); tag.castShadow = true;
      const kh = group(f, 0, -.055, 0, 0); key(kh, brassK, .032, .05); }
    reg(kr, { id: 'wall.keys', zone: 'door', name: '鑰匙掛板', verb: '檢視', kind: 'view' });

    // ── 明信片（中心也在 1.67，跟版畫、信插排成一條線）：一八九〇年代 Photoglob 彩色照相版（photochrom）〈Athènes. Parthénon〉（美國國會圖書館，公有領域），黃銅圖釘釘在掛板上方
    const pcImg = G.hasImg('postcard-parthenon.webp') ? G.tex('postcard-parthenon.webp').image : null;
    const pcT = G.texFrom(canvas(740, 524, (g, w, h) => {
      g.fillStyle = '#e9dfc6'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${120 + rnd(-20, 20)},${95 + rnd(-20, 20)},60,${rnd(.02, .07)})`; g.fillRect(rnd(0, w), rnd(0, h), rnd(1, 3), rnd(1, 3)); }
      const m = 22, ih = h - m - 58;
      if (pcImg) g.drawImage(pcImg, m, m, w - m * 2, ih); else { g.fillStyle = '#9a8a6a'; g.fillRect(m, m, w - m * 2, ih); }
      g.strokeStyle = 'rgba(60,45,25,.35)'; g.lineWidth = 1; g.strokeRect(m, m, w - m * 2, ih);
      g.fillStyle = '#3a2e22'; g.font = 'italic 500 25px Georgia, serif'; g.textBaseline = 'middle'; g.fillText('Athènes. — Le Parthénon', m + 4, h - 30);
      const eg = g.createLinearGradient(0, 0, w, h); eg.addColorStop(0, 'rgba(120,90,40,.10)'); eg.addColorStop(.5, 'rgba(0,0,0,0)'); eg.addColorStop(1, 'rgba(120,90,40,.16)'); g.fillStyle = eg; g.fillRect(0, 0, w, h);
    }));
    const pc = group(S, .655, 1.67, WZ, PI);
    { const PW = .148, PH = .105, gm = new T.PlaneGeometry(PW, PH, 10, 8), pp = gm.attributes.position;
      for (let i = 0; i < pp.count; i++) { const x = pp.getX(i), y = pp.getY(i), t = Math.max(0, -y / PH * 2), cx = Math.abs(x) / (PW / 2); pp.setZ(i, .0008 + t * t * .003 * (.5 + .5 * cx * cx)); }   // 下緣離牆、兩角翹一點
      gm.computeVertexNormals();
      // 12-11：原本整張是雙面材質，拿起來翻到背面是正面圖的鏡像 → 背面另外一張：舊明信片的印刷格式（CARTE POSTALE、通信欄／地址欄、貼郵票的框），沒寫字
      const pcBk = G.texFrom(canvas(HI2 ? 1024 : 512, HI2 ? 726 : 363, (g, cw) => { const w = 1024, h = 726, BT = G.bookText, INKC = 'rgba(70,58,44,.78)', lat = tr => ({ w: 400, f: FONT.serif, tr }); g.scale(cw / w, cw / w);
        g.fillStyle = '#e6dbc0'; g.fillRect(0, 0, w, h); if (G.IMG['paper.webp']) { g.save(); g.globalCompositeOperation = 'multiply'; g.globalAlpha = .6; g.drawImage(G.IMG['paper.webp'], 0, 0, w, h); g.restore(); }
        for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(${120 + rnd(-20, 20)},${95 + rnd(-20, 20)},60,${rnd(.02, .06)})`; g.fillRect(rnd(0, w), rnd(0, h), rnd(1, 3), rnd(1, 3)); }
        g.fillStyle = INKC; g.strokeStyle = INKC; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; BT.hText(g, 'CARTE POSTALE', w / 2, 92, 40, lat(.34)); g.fillRect(w / 2 - 150, 108, 300, 1.4);
        BT.hText(g, 'CORRESPONDANCE', w * .27, 150, 15, lat(.3)); BT.hText(g, 'ADRESSE', w * .74, 150, 15, lat(.3));
        g.fillRect(w / 2 - .8, 132, 1.6, h - 190); g.lineWidth = 1.2; g.setLineDash([2, 5]); [380, 450, 520, 590].forEach(y => { g.beginPath(); g.moveTo(w * .56, y); g.lineTo(w - 70, y); g.stroke(); }); g.setLineDash([]);
        g.lineWidth = 1.4; g.setLineDash([7, 5]); g.strokeRect(w - 196, 150, 126, 150); g.setLineDash([]); BT.hText(g, 'TIMBRE', w - 133, 232, 13, lat(.3));
        const eg = g.createRadialGradient(w / 2, h / 2, h * .3, w / 2, h / 2, w * .62); eg.addColorStop(0, 'rgba(120,90,40,0)'); eg.addColorStop(1, 'rgba(120,90,40,.2)'); g.fillStyle = eg; g.fillRect(0, 0, w, h); }));
      const gmB = gm.clone(), ub = gmB.attributes.uv; for (let i = 0; i < ub.count; i++) ub.setX(i, 1 - ub.getX(i));   // 背面：同一個形狀，圖左右反過來貼（從後面看才是正的）
      const cardG = group(pc); cardG.rotation.z = -.035;
      const card = new T.Mesh(gm, M(0xffffff, { map: pcT, roughness: .82 })); card.castShadow = true; card.receiveShadow = true; cardG.add(card);
      cardG.add(new T.Mesh(gmB, M(0xffffff, { map: pcBk, roughness: .9, side: T.BackSide })));
      const pin = new T.Mesh(new T.CylinderGeometry(.0055, .0058, .0022, 18), brassW); pin.rotation.x = PI / 2; pin.position.set(-.002, PH / 2 - .008, .0022); pc.add(pin); pin.castShadow = true; }
    reg(pc, { id: 'wall.postcard', zone: 'door', name: '明信片', verb: '檢視', kind: 'view' });
  }
  // 月曆：今天紅圈；CONTENT.calendar.day 那一號每個月都有一個淡淡的鉛筆圈，旁邊一行小字（12-10：跟相框無關）
  // 12-10：每月圈一天的鉛筆圈拿掉。有 note 就用鉛筆小字寫在本月 18 號那一格（固定一天，跟今天無關）；沒有 note 整張不寫字
  const calNote = C.calendar && filled(C.calendar.note) ? C.calendar.note : '', calDay = calNote ? 18 : 0;
  // 12-10 使用者：「日曆還是沒改?」→ 重做成真的掛曆：中間一排雙圈鐵線（Wire-O）裝訂，上半張是當月的圖、下半張是日期格；
  // 上半張頂端打一個掛孔，掛在牆上的釘子上；翻過去的月份疊在上半張後面、還沒到的月份疊在下半張後面，最底一張灰紙板；兩半在裝訂處離牆幾毫米、往外緣貼回牆上，下緣兩角微微捲起
  // 圖：林堡兄弟《貝里公爵的豪華時禱書》月令圖（約 1412～1416，孔代博物館，公有領域；Wikimedia Commons 的掃描），十二個月一月一張 a/cal-01～12.webp，只載當月那張
  // 位置：窗牆時鐘正下方（月曆掛在工作的地方）。拿近看＝focus 'calendar'（game.js FOCUS），鏡頭對著日期那半張
  const CPW = .17, CPH = .22, CPX = 1024, CPY = Math.round(1024 * CPH / CPW), CK = CPX / CPW;   // 每半張 17×22 公分；畫布 1 公尺＝CK 像素
  const calNow = G.now(), calMo = calNow.getMonth(), calYr = calNow.getFullYear();
  const FR_MO = ['JANVIER', 'FÉVRIER', 'MARS', 'AVRIL', 'MAI', 'JUIN', 'JUILLET', 'AOÛT', 'SEPTEMBRE', 'OCTOBRE', 'NOVEMBRE', 'DÉCEMBRE'];
  const ZOD = [[20, 'Aquarius'], [19, 'Pisces'], [21, 'Aries'], [20, 'Taurus'], [21, 'Gemini'], [21, 'Cancer'], [23, 'Leo'], [23, 'Virgo'], [23, 'Libra'], [23, 'Scorpio'], [22, 'Sagittarius'], [22, 'Capricornus']];   // 太陽入宮那一天（時禱書圖上方的拱形就是黃道）
  const WIRE_N = 19, WIRE_P = 51, wireX = i => CPX / 2 + (i - (WIRE_N - 1) / 2) * WIRE_P;   // 3:1 鐵圈：每 8.5 公釐一孔
  const punch = (g, y) => { g.save(); g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < WIRE_N; i++) { g.beginPath(); g.roundRect ? g.roundRect(wireX(i) - 11, y - 11, 22, 22, 4) : g.rect(wireX(i) - 11, y - 11, 22, 22); g.fill(); } g.restore(); };
  // 手畫的圈：起點和終點交疊一點，半徑帶一點起伏
  const handLoop = (g, cx, cy, rx, ry, rot, a0, sweep, wob) => { g.beginPath(); for (let t = 0; t <= 1.0001; t += 1 / 72) { const a = a0 + sweep * t, r = 1 + Math.sin(a * 3 + wob) * .035 + t * .05, x = Math.cos(a) * rx * r, y = Math.sin(a) * ry * r;
    const X = cx + x * Math.cos(rot) - y * Math.sin(rot), Y = cy + x * Math.sin(rot) + y * Math.cos(rot); t ? g.lineTo(X, Y) : g.moveTo(X, Y); } g.stroke(); };
  let calImg = null;
  const calPic = canvas(CPX, CPY), calGrid = canvas(CPX, CPY);
  const drawPic = () => { const g = calPic.getContext('2d'), w = CPX, h = CPY; g.clearRect(0, 0, w, h); G.paperFill(g, w, h, '#f7f4ee');
    const top = 92, ah = h - top - 210; let iw = ah * .61, ih = ah;
    if (calImg) { iw = ah * calImg.width / calImg.height; g.drawImage(calImg, (w - iw) / 2, top, iw, ih); } else { g.fillStyle = '#e6e0d4'; g.fillRect((w - iw) / 2, top, iw, ih); }
    g.strokeStyle = 'rgba(60,45,30,.25)'; g.lineWidth = 1.5; g.strokeRect((w - iw) / 2, top, iw, ih);
    g.fillStyle = '#3a312a'; g.font = `500 34px ${FONT.serif}`; g.textAlign = 'left'; const mo = FR_MO[calMo], sp = 9; let tw = 0; for (const c of mo) tw += g.measureText(c).width + sp; tw -= sp;
    let x = (w - tw) / 2; for (const c of mo) { g.fillText(c, x, top + ih + 66); x += g.measureText(c).width + sp; }
    g.fillStyle = '#7a6f62'; g.font = `italic 22px ${FONT.serif}`; g.textAlign = 'center'; g.fillText(`Les Très Riches Heures du duc de Berry · f. ${calMo + 1}v`, w / 2, top + ih + 108);
    g.save(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(w / 2, 44, 21, 0, 7); g.fill(); g.restore();   // 掛孔
    punch(g, h - 24); };
  const drawGrid = () => { const g = calGrid.getContext('2d'), w = CPX, h = CPY, d = G.now(); g.clearRect(0, 0, w, h); G.paperFill(g, w, h, '#f3eee4');
    const first = new Date(calYr, calMo, 1).getDay(), days = new Date(calYr, calMo + 1, 0).getDate(), prevDays = new Date(calYr, calMo, 0).getDate(), rows = Math.ceil((first + days) / 7);
    const X0 = 56, X1 = w - 56, Y0 = 268, Y1 = h - 54, CW = (X1 - X0) / 7, CH = (Y1 - Y0) / rows, INK = '#2a2622', RED = '#a3362c';
    g.fillStyle = INK; g.textAlign = 'left'; { const mt = '一二三四五六七八九十'.split('').concat(['十一', '十二'])[calMo] + '月', BT = G.bookText; BT.hText(g, mt, X0, 164, 72, Object.assign(BT.tf(mt, 600, .1), { fat: .035 })); }   // 12-11 月份原本是最粗的 92 像素字 → 明體（跟書名同一套）
    g.textAlign = 'right'; g.fillStyle = RED; g.font = `600 46px ${FONT.serif}`; g.fillText(String(calYr), X1, 168); g.fillStyle = '#7a6f62'; g.font = `500 26px ${FONT.serif}`; g.fillText(FR_MO[calMo], X1, 112);
    g.fillStyle = INK; g.fillRect(X0, 192, X1 - X0, 3); g.fillRect(X0, 200, X1 - X0, 1);   // 雙線
    g.textAlign = 'left'; g.font = `500 30px ${FONT.serif}`; '日一二三四五六'.split('').forEach((c, i) => { g.fillStyle = i ? '#5a5048' : RED; g.fillText(c, X0 + i * CW + 14, 250); });
    g.strokeStyle = 'rgba(60,50,40,.3)'; g.lineWidth = 1.5; g.beginPath(); for (let r = 0; r <= rows; r++) { g.moveTo(X0, Y0 + r * CH); g.lineTo(X1, Y0 + r * CH); } for (let c = 1; c < 7; c++) { g.moveTo(X0 + c * CW, Y0); g.lineTo(X0 + c * CW, Y1); } g.stroke();
    const cell = k => [X0 + (k % 7) * CW, Y0 + Math.floor(k / 7) * CH];
    g.font = `500 46px ${FONT.serif}`; g.fillStyle = '#cfc6b8';
    for (let k = 0; k < first; k++) { const [x, y] = cell(k); g.fillText(prevDays - first + 1 + k, x + 14, y + 52); }   // 上個月、下個月的日子淡淡印著
    for (let k = first + days, n = 1; k < rows * 7; k++, n++) { const [x, y] = cell(k); g.fillText(n, x + 14, y + 52); }
    for (let i = 1; i <= days; i++) { const k = first + i - 1, [x, y] = cell(k); g.font = `500 46px ${FONT.serif}`; g.fillStyle = k % 7 ? INK : RED; g.fillText(i, x + 14, y + 52); const nw = g.measureText(String(i)).width;
      if (i === ZOD[calMo][0]) { g.font = `italic 21px ${FONT.serif}`; g.fillStyle = RED; g.fillText(ZOD[calMo][1], x + 14, y + CH - 16); }
      if (i === calDay) {   // 鉛筆小字寫在格子裡
        g.save();
        // 12-10：note 變長（帶阿道出門散步）→ 右邊還有格子就像真的手寫一樣寫過去（最多 1.95 格寬）；在最後一欄就在格子裡換行，最多 3 行
        if (calNote) { g.font = `32px ${FONT.hand}`; g.fillStyle = 'rgba(62,62,68,.78)'; const ls = G.wrap(g, calNote, k % 7 < 6 ? CW * 1.95 - 12 : CW - 12).slice(0, 3); ls.forEach((l, j) => { g.save(); g.translate(x + 8, y + 98 + j * 36); g.rotate(-.025); g.fillText(l, 0, 0); g.globalAlpha = .35; g.fillText(l, .8, .6); g.restore(); }); }
        g.restore(); }
      if (i === d.getDate() && calMo === d.getMonth()) { g.save(); g.strokeStyle = 'rgba(176,44,36,.85)'; g.lineWidth = 4.5; g.lineCap = 'round'; handLoop(g, x + 14 + nw / 2, y + 36, nw / 2 + 17, 29, .08, -1.9, 6.75, 2.2); g.restore(); } }
    punch(g, 24); };
  drawPic(); drawGrid();
  const cal = group(S, 1.52, 1.585, -RZ + .0012); W.cal = cal; W.calSize = { w: CPW, h: CPH };   // 原點＝裝訂線中點、貼牆
  // 一張紙：up=1 上半張（從裝訂往上）、-1 下半張。裝訂處離牆 ZB（紙從鐵圈後側穿過），往外緣貼回牆；curl＝下緣兩角捲起
  const ZB = .0032, ZE = .0011;
  // ext＝這張比最前面那張長多少（往外緣多出來，兩側只多 1/4：側邊幾乎對齊，捲起的角底下才不會露出一道黑縫）
  const sheetGeo = (up, ext, zoff, curl) => { const geo = new T.PlaneGeometry(CPW + ext * .25, CPH + ext, 8, 12), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), s = (p.getY(i) + (CPH + ext) / 2) / (CPH + ext), sy = Math.min(1, Math.max(0, up > 0 ? s : 1 - s)), ax = Math.abs(x) / (CPW / 2);   // 夾住：浮點誤差讓 1-sy 變負，pow 會出 NaN
      p.setXYZ(i, x, up > 0 ? sy * (CPH + ext) : -sy * (CPH + ext), ZE + (ZB - ZE) * Math.pow(1 - sy, 1.7) - zoff + curl * Math.pow(sy, 4) * ax * ax * ax); }
    geo.computeVertexNormals(); return geo; };
  const sheet = (geo, mat, front) => { const m = new T.Mesh(geo, mat); m.castShadow = !!front; m.receiveShadow = !!front; cal.add(m); return m; };   // 後面幾張不接影子：前一張的影子落在 0.3 公釐外的邊上會變成一條黑線
  const picTex = G.texFrom(calPic), gridTex = G.texFrom(calGrid); picTex.anisotropy = gridTex.anisotropy = 8;
  sheet(sheetGeo(1, 0, 0, .0015), new T.MeshStandardMaterial({ map: picTex, roughness: .55, alphaTest: .5, side: T.DoubleSide }), 1);
  sheet(sheetGeo(-1, 0, 0, .003), new T.MeshStandardMaterial({ map: gridTex, roughness: .88, alphaTest: .5, side: T.DoubleSide }), 1);
  // 後面幾張：翻過去的（上半）、還沒到的（下半）；每張大一點、往後一點，邊緣露出一層一層的紙；最底一張灰紙板
  const backM = k => M(new T.Color(0xf2ede3).multiplyScalar(1 - k * .05), { roughness: .9 });
  for (let k = 1; k <= Math.min(3, calMo + 1); k++) sheet(sheetGeo(1, k * .0007, k * .00028, .0012), backM(k));
  for (let k = 1; k <= Math.min(3, 12 - calMo); k++) sheet(sheetGeo(-1, k * .0007, k * .00028, .0027), backM(k));
  sheet(sheetGeo(-1, .003, .0011, .0022), M(0x8f877a, { roughness: .95 })); sheet(sheetGeo(1, .003, .0011, 0), M(0x8f877a, { roughness: .95 }));
  // 雙圈鐵線：每孔兩圈，圈心在裝訂線上、圈背貼著牆
  { const wg = new T.TorusGeometry(.0042, .00052, 6, 18), wm = new T.MeshStandardMaterial({ color: 0x2c2c30, metalness: .85, roughness: .32 }), im = new T.InstancedMesh(wg, wm, WIRE_N * 2), mt = new T.Matrix4(), q = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), Math.PI / 2);
    for (let i = 0; i < WIRE_N; i++) for (const s of [-1, 1]) im.setMatrixAt(i * 2 + (s > 0), mt.compose(new T.Vector3((wireX(i) - CPX / 2) / CK + s * .0011, 0, .0047), q, new T.Vector3(1, 1, 1)));
    im.castShadow = true; cal.add(im); }
  // 釘子：紙的掛孔頂端靠在釘身上（釘身在孔的上緣），釘頭在紙前面
  { const hy = CPH - 44 / CK + (21 / CK - .0009), nm = new T.MeshStandardMaterial({ color: 0x5f5a54, metalness: .8, roughness: .45 });
    const shank = new T.Mesh(new T.CylinderGeometry(.0009, .0009, .007, 8), nm); shank.rotation.x = Math.PI / 2; shank.position.set(0, hy, .0035); cal.add(shank);
    const head = new T.Mesh(new T.CylinderGeometry(.0026, .0028, .0012, 16), nm); head.rotation.x = Math.PI / 2; head.position.set(0, hy, .0072); head.castShadow = true; cal.add(head); }
  // 換月要換圖：當月那張載好再畫進上半張
  { const im = new Image(); im.onload = () => { calImg = im; drawPic(); picTex.needsUpdate = true; }; im.src = `a/cal-${String(calMo + 1).padStart(2, '0')}.webp`; }
  reg(cal, { id: 'calendar', zone: 'window', name: '月曆', verb: '走近看', kind: 'focus', focus: 'calendar' });
  sw.position.y = 1.15;

  // 最下層：一盒列印出來的筆記
  const boxG = group(sh, -.255, levels[0] + .0125, 0);   // 12-10 紙箱縮成 32 公分寬，右邊讓出來放書
  // 12-10 使用者：「紙箱建模似乎沒處理好？好白好怪，可以畫原始碼與設計稿等」→ 一個沒蓋子的影印紙箱（牛皮紙色、印著原本的影印紙字樣、舊膠帶），
  // 裡面滿滿一疊列印稿：側面看得到一層一層新舊不同的紙色；最上面一張是印出來的原始碼（有紅筆圈注），底下錯開壓著流程圖和畫面草圖
  {
    const BW = .32, BH = .2, BD = .24, WT = .004;
    const kraft = (w, h, fn) => canvas(w, h, (g) => { g.fillStyle = '#987443'; g.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 6) { g.fillStyle = `rgba(70,45,15,${.03 + Math.random() * .04})`; g.fillRect(x, 0, 2, h); }   // 瓦楞的直紋
      for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '60,40,15' : '220,190,140'},${Math.random() * .08})`; g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 10, 1 + Math.random() * 4); }
      if (fn) fn(g, w, h); });
    const frontC = kraft(640, 400, (g, w, h) => {
      g.fillStyle = 'rgba(40,60,110,.72)'; g.font = `800 54px ${FONT.sans}`; g.textAlign = 'left'; g.fillText('A4  80g', 30, 92); g.font = `600 26px ${FONT.sans}`; g.fillText('COPY PAPER · 5 × 500 SHEETS', 32, 132);
      g.fillStyle = 'rgba(40,60,110,.5)'; g.fillRect(30, 150, w - 60, 5);
      g.fillStyle = 'rgba(196,160,96,.75)'; g.save(); g.translate(w - 150, 0); g.rotate(.04); g.fillRect(0, -10, 74, h + 20); g.restore();   // 一段變黃的舊膠帶從頂邊貼下來
      g.fillStyle = 'rgba(255,240,200,.08)'; for (let y = 0; y < h; y += 9) g.fillRect(w - 150, y, 74, 3); });
    const sideC = kraft(480, 400, (g, w, h) => { g.fillStyle = '#2a1d10'; g.beginPath(); g.ellipse(w / 2, 70, 70, 20, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(40,25,10,.35)'; g.lineWidth = 3; g.stroke(); });   // 提把孔
    const kM = c => M(0xffffff, { map: G.texFrom(c), roughness: .95 }), plainC = kraft(256, 256);
    box(BW, WT, BD, kM(plainC), boxG, 0, WT / 2, 0);
    box(BW, BH, WT, kM(frontC), boxG, 0, BH / 2, BD / 2 - WT / 2); box(BW, BH, WT, kM(plainC), boxG, 0, BH / 2, -BD / 2 + WT / 2);
    [-1, 1].forEach(s => box(WT, BH, BD - WT * 2, kM(sideC), boxG, s * (BW / 2 - WT / 2), BH / 2, 0));
    // 紙疊側面：一層一層的紙，新舊紙色混著
    const edgeC = canvas(64, 512, (g, w, h) => { let y = 0; while (y < h) { const t = Math.random(), c = t < .5 ? [244, 239, 226] : t < .8 ? [234, 224, 198] : [222, 205, 168], n = 1 + (Math.random() * 6 | 0);
      g.fillStyle = `rgb(${c.map(v => v - (Math.random() * 8 | 0)).join(',')})`; g.fillRect(0, y, w, n * 2); g.fillStyle = 'rgba(90,70,40,.18)'; g.fillRect(0, y + n * 2 - 1, w, 1); y += n * 2; } });
    const SH = .17, inW = BW - WT * 2 - .004, inD = BD - WT * 2 - .006;
    box(inW, SH, inD, M(0xffffff, { map: G.texFrom(edgeC), roughness: .95 }), boxG, 0, WT + SH / 2, 0);
    // 最上面幾張（A4 橫放；畫布上方＝箱子後面）
    const PX = 1024, PY = Math.round(PX * .21 / .297);
    const pencil = 'rgba(70,66,60,.78)', jit = () => (Math.random() - .5) * 2.2;
    const sk = (g, pts, close) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x + jit(), y + jit()) : g.moveTo(x + jit(), y + jit())); if (close) g.closePath(); g.stroke(); };
    const rectS = (g, x, y, w, h) => sk(g, [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], 1);
    const arrow = (g, x1, y1, x2, y2) => { sk(g, [[x1, y1], [x2, y2]]); const a = Math.atan2(y2 - y1, x2 - x1); sk(g, [[x2 - 12 * Math.cos(a - .45), y2 - 12 * Math.sin(a - .45)], [x2, y2], [x2 - 12 * Math.cos(a + .45), y2 - 12 * Math.sin(a + .45)]]); };
    const flowC = canvas(PX, PY, (g, w, h) => { G.paperFill(g, w, h, '#ece1c6');
      g.strokeStyle = pencil; g.fillStyle = pencil; g.lineWidth = 2.2; g.font = `26px ${FONT.hand}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      const node = (x, y, t, d) => { if (d) sk(g, [[x, y - 46], [x + 92, y], [x, y + 46], [x - 92, y]], 1); else rectS(g, x - 88, y - 34, 176, 68); g.fillText(t, x, y); };
      node(150, 130, '收到需求'); node(150, 300, '訪談使用者'); node(150, 470, '整理流程'); node(470, 470, '規格可行？', 1); node(800, 470, '開工'); node(470, 210, '回頭再問');
      arrow(g, 150, 164, 150, 266); arrow(g, 150, 334, 150, 436); arrow(g, 238, 470, 378, 470); arrow(g, 562, 470, 712, 470); arrow(g, 470, 424, 470, 244); arrow(g, 382, 210, 238, 290);
      g.font = `22px ${FONT.hand}`; g.fillText('是', 637, 452); g.fillText('否', 492, 334); g.textAlign = 'left'; g.font = `30px ${FONT.hand}`; g.fillText('需求流程 v2', 600, 90);
      g.strokeStyle = 'rgba(176,48,40,.7)'; g.lineWidth = 3; sk(g, [[580, 112], [800, 108]]); });
    const wireC = canvas(PX, PY, (g, w, h) => { G.paperFill(g, w, h, '#f4eee0');
      g.strokeStyle = pencil; g.fillStyle = pencil; g.lineWidth = 2;
      rectS(g, 60, 60, 600, 600); sk(g, [[60, 110], [660, 110]]); [80, 100, 120].forEach(x => { g.beginPath(); g.arc(x, 85, 6, 0, 7); g.stroke(); });
      rectS(g, 80, 130, 140, 510); [170, 215, 260, 305].forEach(y => sk(g, [[100, y], [200, y]]));
      [[240, 130], [450, 130], [240, 390], [450, 390]].forEach(([x, y]) => { rectS(g, x, y, 190, 230); sk(g, [[x, y], [x + 190, y + 150]]); sk(g, [[x + 190, y], [x, y + 150]]); sk(g, [[x + 12, y + 180], [x + 160, y + 180]]); sk(g, [[x + 12, y + 205], [x + 110, y + 205]]); });
      g.font = `26px ${FONT.hand}`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('列表頁 · 卡片 2×2', 700, 120); g.fillText('側欄收合？', 700, 240); arrow(g, 696, 244, 230, 250);
      g.fillText('手機：改成一欄', 700, 520); });
    const CODE = ['function groupByStatus(orders) {', '  const out = new Map();', '  for (const o of orders) {', '    const k = o.status ?? "draft";', '    if (!out.has(k)) out.set(k, []);', '    out.get(k).push(o);', '  }', '  return out;', '}', '', 'async function loadOrders(db, since) {', '  const rows = await db.query(', '    `SELECT id, status, total, updated_at', '       FROM orders', '      WHERE updated_at >= $1', '      ORDER BY updated_at DESC`, [since]);', '  return rows.map(toOrder);', '}', '', 'function toOrder(r) {', '  return { id: r.id, status: r.status,', '    total: Number(r.total), at: new Date(r.updated_at) };', '}'];
    const CODE2 = ['CREATE TABLE orders (', '  id          SERIAL PRIMARY KEY,', '  customer_id INT NOT NULL', '              REFERENCES customers(id),', '  status      TEXT NOT NULL DEFAULT \'draft\',', '  total       NUMERIC(10,2) NOT NULL,', '  updated_at  TIMESTAMPTZ NOT NULL', '              DEFAULT now()', ');', '', 'CREATE INDEX orders_updated', '  ON orders (updated_at DESC);', '', '-- 每天對帳', 'SELECT status, count(*), sum(total)', '  FROM orders', ' WHERE updated_at::date = $1', ' GROUP BY status;'];
    const codeC = canvas(PX, PY, (g, w, h) => { G.paperFill(g, w, h, '#f3ecdc');
      g.fillStyle = 'rgba(40,38,34,.14)'; g.fillRect(36, 30, w - 72, 34); g.fillStyle = '#2b2824'; g.font = `700 20px ${FONT.mono}`; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText('orders.js', 48, 47); g.textAlign = 'right'; g.fillText('Page 3', w - 48, 47);
      g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.font = `15px ${FONT.mono}`;
      const col = (lines, x0, n0) => lines.forEach((t, i) => { const y = 96 + i * 26; g.fillStyle = 'rgba(40,38,34,.45)'; g.fillText(String(n0 + i).padStart(3, ' '), x0, y); g.fillStyle = 'rgba(28,26,22,.86)'; g.fillText(t, x0 + 46, y); });
      col(CODE, 40, 61); g.fillStyle = 'rgba(40,38,34,.25)'; g.fillRect(w / 2 - 1, 80, 1.5, h - 110); col(CODE2, w / 2 + 16, 1);
      g.strokeStyle = 'rgba(176,48,40,.75)'; g.lineWidth = 2.6; g.beginPath(); g.ellipse(300, 96 + 12 * 26 - 6, 230, 20, -.02, 0, 7); g.stroke();   // 紅筆圈起那段 SQL
      g.fillStyle = 'rgba(176,48,40,.85)'; g.font = `24px ${FONT.hand}`; g.fillText('要加索引', 330, 96 + 18 * 26 + 30); arrow(g, 360, 96 + 18 * 26, 520 + 80, 96 + 11 * 26 + 6); g.strokeStyle = 'rgba(176,48,40,.75)'; });
    const sheet = (c, x, z, ry, y) => { const t = G.texFrom(c); t.anisotropy = 8; const p = plane(.297, .21, M(0xffffff, { map: t, roughness: .92 }), boxG, x, WT + SH + y, z); p.rotation.set(-Math.PI / 2, 0, ry); return p; };
    sheet(wireC, .003, -.002, .022, .0006); sheet(flowC, -.002, .003, -.018, .0012); sheet(codeC, 0, .001, .008, .0018);
  }
  // 12-09：一箱紙很重，不拿起來；「翻翻看」只出字幕。標籤空＝貼一張空白紙標
  const boxLab = filled(C.boxLabel) ? C.boxLabel : '';
  // 12-11：標籤原本是一塊純白色塊 → 一張印好框線的舊標籤紙（紙紋、泛黃、紅色細框、兩條填寫線），沒寫字也看得出是標籤
  const lab = canvas(512, 192, g => { const w = 512, h = 192; G.paperFill(g, w, h, '#efe5cf'); g.save(); g.globalCompositeOperation = 'multiply'; const yg = g.createLinearGradient(0, 0, w, h); yg.addColorStop(0, 'rgba(226,204,150,.2)'); yg.addColorStop(1, 'rgba(200,170,110,.4)'); g.fillStyle = yg; g.fillRect(0, 0, w, h); g.restore();
    g.strokeStyle = 'rgba(150,52,40,.7)'; g.lineWidth = 3; g.strokeRect(12, 12, w - 24, h - 24); g.lineWidth = 1; g.strokeRect(19, 19, w - 38, h - 38);
    g.strokeStyle = 'rgba(90,70,50,.4)'; g.lineWidth = 1.2; [92, 144].forEach(y => { g.beginPath(); g.moveTo(40, y); g.lineTo(w - 40, y); g.stroke(); });
    if (boxLab) { g.fillStyle = '#3b3128'; g.font = `44px ${FONT.hand}`; g.textAlign = 'center'; g.fillText(boxLab, w / 2, 84); g.textAlign = 'left'; }
    const eg = g.createRadialGradient(w / 2, h / 2, h * .3, w / 2, h / 2, w * .6); eg.addColorStop(0, 'rgba(90,60,20,0)'); eg.addColorStop(1, 'rgba(90,60,20,.16)'); g.fillStyle = eg; g.fillRect(0, 0, w, h); });
  plane(.16, .06, M(0xffffff, { map: G.texFrom(lab), roughness: .92 }), boxG, 0, .052, .1205);   // 紙標貼在箱子正面下半（上半是影印紙的字樣）
  reg(boxG, { id: 'box', zone: 'shelf', name: '紙箱', verb: '翻翻看', kind: 'use', use() { AU.play('rustle', G.wp(boxG)); if (filled(C.box)) G.sayText(G.fillText(C.box)); } });

  /* ================= 書的封面、書背、內頁 ================= */
  // 12-09：id 給 viewtext.js／選單用；name＝準心旁顯示的名字；drawn＝字已經畫在書頁上，拿起來不再自動唸
  function bookDef(bk, id, label, verb, title, sub, zone) {
    W.books.push(bk); W.anim.push(dt => bk.userData.update(dt));
    return { id, zone, name: label, verb, kind: 'inspect', inspect: { d: .3, s: 1, face: 1, tilt: .2 }, meterHi: 216, meterSat: 142, book: 1, drawn: 1, pages: bk.userData, title,
      card: () => (RS && /^case\./.test(id) ? RS.noteCard(id) : null) || { t: title || label, sub: sub || '', body: bk.userData.pageHtml() },   // 12-10：工作筆記的閱讀欄是一張知識卡，不跟頁走
      onInspect: () => { bk.userData.open(1); G.say && G.say('book', { once: 1 }); }, onPut: () => bk.userData.open(0) };
  }
  function endPage(t) { return { draw: G.pageText([{ gap: 420 }, { t, size: 24, color: '#9a8c7a', center: 1 }]), html: '' }; }   // 函式宣告會提升：buildWorld 前段（書桌那疊書）就會用到
  // 資料夾一頁：標題＋幾行；flow＝四格流程方框（箭頭連起來）；check＝勾選清單，circled 那幾項用紅筆圈起來
  function folderPage(p) {
    const lines = (p.lines || []).filter(Boolean);
    const draw = (g, w, h) => {
      G.pageText([{ t: p.h || '', size: 36, weight: 900, color: INK, after: 20 }])(g, w, h);
      let y = 150; const x0 = 60, mw = w - 120;
      if (p.flow) {
        const n = p.flow.length, bw = Math.min(150, (mw - (n - 1) * 30) / n), gap = n > 1 ? (mw - n * bw) / (n - 1) : 0;
        g.font = `20px ${FONT.hand}`; g.textAlign = 'center'; g.strokeStyle = '#3b3128'; g.lineWidth = 2;
        p.flow.forEach((s, i) => { const x = x0 + i * (bw + gap); g.strokeRect(x, y, bw, 70); g.fillStyle = INK; g.fillText(String(s).slice(0, 7), x + bw / 2, y + 42);
          if (i < n - 1) { const ax = x + bw + 4, bx = x + bw + gap - 4; g.beginPath(); g.moveTo(ax, y + 35); g.lineTo(bx, y + 35); g.lineTo(bx - 8, y + 29); g.moveTo(bx, y + 35); g.lineTo(bx - 8, y + 41); g.stroke(); } });
        g.textAlign = 'left'; y += 110;
      }
      if (p.check) {
        g.font = `24px ${FONT.hand}`;
        p.check.forEach((s, i) => { g.strokeStyle = '#3b3128'; g.lineWidth = 2; g.strokeRect(x0, y - 20, 22, 22); g.fillStyle = INK; g.fillText(String(s), x0 + 36, y); const tw = Math.min(mw - 30, g.measureText(String(s)).width);
          if ((p.circled || []).includes(i)) { g.strokeStyle = 'rgba(190,40,30,.85)'; g.lineWidth = 2.5; g.beginPath(); g.ellipse(x0 + 36 + tw / 2, y - 8, tw / 2 + 16, 20, -.03, .2, 6.5); g.stroke(); }
          y += 52; });
        y += 10;
      }
      if (lines.length) G.pageText([{ gap: y - 70 }, ...lines.map(t => ({ t, size: 26, lh: 1.7, after: 12 }))])(g, w, h);
    };
    const html = p.html || `<p><b>${esc(p.h || '')}</b></p>` + (p.flow ? `<p>${p.flow.map(esc).join(' → ')}</p>` : '') + (p.check ? `<ul>${p.check.map((s, i) => `<li>${(p.circled || []).includes(i) ? '◯ ' : '☐ '}${esc(s)}</li>`).join('')}</ul>` : '') + ps(lines);
    return { draw, html };
  }
  // 個人檔案的一頁（卷宗樣式）：頁首「個人檔案」與頁次、雙線；左欄欄位名、右欄值、列與列之間一條細線。rows 來自 resume.js，右欄只放短字，完整內容在閱讀欄
  function dossierPage(p, i, n) {
    const draw = (g, w, h) => {
      const x0 = 52, x1 = w - 52, SUB = '#6f604f', rows = p.rows || [], top = 170, bottom = h - 62, avail = bottom - top;
      const line = (y, a, lw) => { g.strokeStyle = `rgba(42,38,34,${a})`; g.lineWidth = lw; g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke(); };
      g.textAlign = 'left'; g.fillStyle = SUB; g.font = `500 20px ${FONT.serif}`; g.fillText('個人檔案', x0, 62); g.textAlign = 'right'; g.fillText(`頁次　${i + 1}／${n}`, x1, 62); g.textAlign = 'left';
      line(76, .8, 2.5); line(82, .5, 1);
      g.fillStyle = INK; g.font = `900 44px ${FONT.serif}`; g.fillText(p.h || '', x0, 140);
      // 12-10 使用者：「紙面上的字太小，下半頁空了一大塊」→ 字級從大到小試，挑整頁放得下的最大一級；還有剩的高度平均加在各列上下，讓欄位撐滿頁面
      const fit = fs => { const ks = Math.round(fs * .78), lh = Math.round(fs * 1.5), pad = Math.round(fs * .95);
        g.font = `500 ${ks}px ${FONT.serif}`; const kw = Math.min(176, Math.max(70, ...rows.map(r => g.measureText(r.k).width))) + 2, kl = rows.map(r => G.wrap(g, r.k, kw));
        const vx = x0 + kw + 26, vw = x1 - vx; g.font = `${fs}px ${FONT.serif}`; const vl = rows.map(r => G.wrap(g, r.short || '', vw));
        const hs = rows.map((r, j) => Math.max(vl[j].length, kl[j].length) * lh + pad);
        return { fs, ks, lh, pad, vx, kl, vl, hs, tot: hs.reduce((a, b) => a + b, 0) }; };
      // 12-13 效能：原本從 36 一級一級往下試（第一次翻開要排九遍）→ 字越小越短，改成二分找放得下的最大一級，結果一樣、只排三四遍
      const SZ = [36, 34, 32, 30, 28, 26, 24, 22, 20]; let lo = 0, hi = SZ.length - 1, L = null;
      while (lo < hi) { const mid = (lo + hi) >> 1, t = fit(SZ[mid]); if (t.tot <= avail) { hi = mid; L = t; } else lo = mid + 1; }
      if (!L || L.fs !== SZ[lo]) L = fit(SZ[lo]);
      const extra = rows.length ? Math.min(L.lh * 1.1, Math.max(0, (avail - L.tot) / rows.length)) : 0;
      let y = top;
      rows.forEach((r, j) => { if (y + L.lh > bottom) return;
        line(y, .32, 1);
        const by = y + extra / 2 + L.pad / 2 + L.lh * .76, room = Math.max(1, Math.floor((bottom - by) / L.lh) + 1);
        g.fillStyle = SUB; g.font = `500 ${L.ks}px ${FONT.serif}`; L.kl[j].slice(0, room).forEach((t, q) => g.fillText(t, x0, by + q * L.lh));
        g.fillStyle = INK; g.font = `${L.fs}px ${FONT.serif}`; L.vl[j].slice(0, room).forEach((t, q) => g.fillText(t, L.vx, by + q * L.lh));
        y += L.hs[j] + extra; });
      line(Math.min(y, bottom + 8), .32, 1);
    };
    return { draw, html: p.html || '' };
  }
  // 矮櫃上的小冊（歷程）：扉頁是書背那行字，後面每頁排一段（一頁約 230 字，太長的段落照句子拆頁）；素面小冊整本空白
  function journeyPages(j) {
    if (!j || j.blank || !(j.paras || []).length) return j && j.spine ? [{ draw: G.pageText([{ gap: 180 }, { t: j.spine, size: 46, weight: 900, center: 1 }]), html: '' }, { html: '' }] : [{ html: '' }, { html: '' }];
    const chunks = []; let cur = '';
    j.paras.forEach(p => { (p.length > 230 ? p.match(/[^。！？]+[。！？]?/g) || [p] : [p]).forEach(s => { if (cur && (cur + s).length > 230) { chunks.push(cur); cur = ''; } cur += s; }); if (cur) { chunks.push(cur); cur = ''; } });
    const pg = [{ draw: G.pageText([{ gap: 180 }, { t: j.spine || '', size: 46, weight: 900, center: 1 }]), html: '' }, { html: '' }]
      .concat(chunks.map(t => ({ draw: G.pageText([{ t, size: 28, lh: 1.75 }]), html: '' })));
    if (pg.length % 2) pg.push({ html: '' });
    return pg;
  }
  // 頂層工作筆記：每頁一段手寫，第一頁頂上是書背那行
  function casePages(cbk) {
    const src = (RS && RS.noteShort(cbk.id)) || cbk.pages || [];   // 有知識卡：手寫頁是它的短版（一句話一頁、要點各一頁）
    const pg = (filled(cbk.spine) ? [{ draw: (g, w, h) => G.endpaper(g, w, h, 0, ['#56604f', '#7a6844', '#4c5562', '#6a4a3c'][G.bookHash(cbk.id) % 4]), end: 1, plain: 1, html: '' }, { draw: G.titlePage({ t: cbk.spine }), plain: 1, html: '' }] : [])   // 12-10 改真書：扉頁印書名，內文照書的排法印
      .concat(src.map(t => ({ draw: G.pageText([{ t, size: 28, lh: 1.75 }]), html: ps(t) })));
    if (pg.length % 2) pg.push({ html: '' });
    return pg.length ? pg : [{ html: '' }, { html: '' }];
  }
  // 常讀的書：扉頁（書名磨掉的就空著）；有寫 why／note 的才多一頁
  function shelfPages(b, kind) {
    b = b || {}; const t = filled(b.t) ? b.t : '';
    // 12-11：左邊是貼在封面內側的襯頁（精裝大理石紋、平裝素白），右邊扉頁：書名、作者、主人鉛筆寫的一行
    const note = [b.why, b.note].filter(filled).join(''), seed = G.bookHash(t || 'x');
    const pg = [kind === 'paper' ? { html: '' } : { draw: (g, w, h) => G.endpaper(g, w, h, seed, (kind === 'cloth' ? ['#56604f', '#7a6844', '#4c5562', '#6a4a3c'] : ['#43352b', '#2f3b31', '#2c3545', '#4b2d28'])[(seed >>> 4) % 4]), end: 1, plain: 1, html: '' },   // 襯頁素色：布面中間調，皮面深色（深褐、墨綠、藏青、酒紅）
      { draw: t ? G.titlePage({ t, a: b.a, imprint: filled(b.why) ? b.why : '', note: filled(b.note) ? b.note : '' }) : null, plain: 1, html: ps([filled(b.why) ? b.why : '', filled(b.note) ? b.note : '']) }];
    return pg;
  }
  // 郵票冊：每格一張空白郵票框（鋸齒邊）寫地名＋一行。12-10：格數照 CONTENT.stamps；empty 的那一格框裡空著，地名和那一行用鉛筆寫在框旁邊（不再另外補一格寫 globeStop）
  function stampPages() {
    /* 12-11 重畫（協調轉使用者的標準：「還是像標籤，只有框和字，沒有圖」）：
       每張郵票是一張單色凹版印的小圖（刻線、排線），地名縮到下緣一行；那一行說明是主人用鉛筆寫在郵票底下的，不印在郵票上。
       每頁印兩個貼郵票的格子（置中），郵票貼在格子裡；還沒有的那張只有空格子，地名和說明用鉛筆寫在格子底下。 */
    const SC = ['#3f5a4a', '#7a3a2e', '#34496a', '#6a5a2c'], SW = 300, SH = 210, PAPERC = '#f7f1e2';   // 印色：墨綠、磚紅、靛藍、赭
    const ln = (g, pts, close) => { g.beginPath(); pts.forEach(([a, b], i) => i ? g.lineTo(a, b) : g.moveTo(a, b)); if (close) g.closePath(); };
    const hatch = (g, x, y, w, h, sp, slope) => { g.beginPath(); for (let t = -h * Math.abs(slope); t < w + h * Math.abs(slope); t += sp) { g.moveTo(x + t, y); g.lineTo(x + t + h * slope, y + h); } g.stroke(); };   // 排線（先 clip 再叫）
    const shade = (g, c, path, sp, slope, a) => { g.save(); path(); g.fillStyle = PAPERC; g.fill(); g.clip(); g.strokeStyle = c; g.lineWidth = .7; g.globalAlpha = a; hatch(g, -400, -400, 1400, 1400, sp, slope); g.restore(); g.save(); g.strokeStyle = c; g.lineWidth = 1; path(); g.stroke(); g.restore(); };
    const sky = (g, c, x, y, w, h) => { g.save(); g.strokeStyle = c; g.lineWidth = .6; for (let j = 0; j < h; j += 3) { g.globalAlpha = .34 * (1 - j / h) + .05; g.beginPath(); g.moveTo(x, y + j); g.lineTo(x + w, y + j); g.stroke(); } g.restore(); };
    const VIG = {
      // 台中：公園湖心亭（兩座並排的尖頂亭子立在水上），後面一排樹
      '台中': (g, c, x, y, w, h) => { const wy = y + h * .7, cx = x + w * .46; sky(g, c, x, y, w, h * .6);
        shade(g, c, () => { g.beginPath(); g.moveTo(x, wy); for (let i = 0; i <= 14; i++) { const u = i / 14; g.quadraticCurveTo(x + w * (u - 1 / 28), wy - h * (.34 + .1 * Math.sin(i * 2.3)), x + w * u, wy - h * (.22 + .07 * Math.sin(i * 1.7 + 1))); } g.lineTo(x + w, wy); g.closePath(); }, 2.6, .8, .5);   // 樹
        [-31, 31].forEach(dx => { const px = cx + dx, r0 = wy - 30;
          shade(g, c, () => ln(g, [[px - 24, wy - 4], [px + 24, wy - 4], [px + 24, r0], [px - 24, r0]], 1), 5, 0, .25);   // 亭身
          g.save(); g.strokeStyle = c; g.lineWidth = 1.6; [-22, -8, 8, 22].forEach(q => { g.beginPath(); g.moveTo(px + q, r0); g.lineTo(px + q, wy - 4); g.stroke(); }); g.lineWidth = 1; g.strokeRect(px - 26, wy - 5, 52, 3);
          [-20, -6, 8, 20].forEach(q => { g.beginPath(); g.moveTo(px + q, wy - 2); g.lineTo(px + q, wy + 7); g.stroke(); }); g.restore();   // 柱子、平台、水裡的樁
          shade(g, c, () => ln(g, [[px - 33, r0 + 1], [px + 33, r0 + 1], [px + 20, r0 - 12], [px - 20, r0 - 12]], 1), 1.6, .5, .85);   // 下層屋簷
          shade(g, c, () => ln(g, [[px - 21, r0 - 14], [px + 21, r0 - 14], [px + 2, r0 - 40], [px - 2, r0 - 40]], 1), 1.6, -.5, .8);   // 尖頂
          g.save(); g.strokeStyle = c; g.lineWidth = 1.2; g.beginPath(); g.moveTo(px, r0 - 40); g.lineTo(px, r0 - 48); g.stroke(); g.restore(); });
        g.save(); g.strokeStyle = c; g.lineWidth = 1; g.beginPath(); g.moveTo(cx + 57, wy - 5); g.quadraticCurveTo(cx + 96, wy - 20, x + w, wy - 6); g.moveTo(cx + 57, wy - 11); g.quadraticCurveTo(cx + 96, wy - 26, x + w, wy - 12); g.stroke();
        for (let q = cx + 64; q < x + w; q += 7) { g.beginPath(); g.moveTo(q, wy - 8 - 11 * Math.sin(Math.min(1, (q - cx - 57) / 78) * Math.PI) * .8); g.lineTo(q, wy - 3); g.stroke(); }   // 橋
        g.lineWidth = .8; for (let j = 0; j < 9; j++) { const yy = wy + 4 + j * 3.6; g.globalAlpha = .6 - j * .04; g.beginPath(); for (let q = x + ((j * 17) % 11); q < x + w; q += 16 + ((j * 7) % 9)) { g.moveTo(q, yy); g.lineTo(q + 6 + ((q * 3 + j) % 7), yy); } g.stroke(); } g.restore(); },   // 水
      // 維也納：卡爾教堂（中間圓頂與門廊，兩邊各一根高柱）
      '維也納': (g, c, x, y, w, h) => { const gy = y + h * .88, cx = x + w / 2; sky(g, c, x, y, w, h * .7);
        shade(g, c, () => ln(g, [[cx - 104, gy], [cx + 104, gy], [cx + 104, gy - 22], [cx - 104, gy - 22]], 1), 4, 0, .3);   // 兩翼
        [-88, 88].forEach(dx => { shade(g, c, () => ln(g, [[cx + dx - 17, gy], [cx + dx + 17, gy], [cx + dx + 17, gy - 34], [cx + dx - 17, gy - 34]], 1), 3, .6, .4); shade(g, c, () => ln(g, [[cx + dx - 19, gy - 34], [cx + dx + 19, gy - 34], [cx + dx + 9, gy - 46], [cx + dx - 9, gy - 46]], 1), 1.6, .4, .8);
          g.save(); g.fillStyle = c; g.globalAlpha = .8; g.beginPath(); g.arc(cx + dx, gy - 12, 6, Math.PI, 0); g.rect(cx + dx - 6, gy - 12, 12, 12); g.fill(); g.restore(); });   // 兩端的亭樓與拱門
        shade(g, c, () => ln(g, [[cx - 25, gy - 30], [cx + 25, gy - 30], [cx + 25, gy - 52], [cx - 25, gy - 52]], 1), 4.2, 0, .5);   // 鼓座
        shade(g, c, () => { g.beginPath(); g.moveTo(cx - 27, gy - 52); g.bezierCurveTo(cx - 27, gy - 88, cx + 27, gy - 88, cx + 27, gy - 52); g.closePath(); }, 1.8, .35, .75);   // 圓頂
        g.save(); g.strokeStyle = c; g.fillStyle = c; g.lineWidth = 1; g.strokeRect(cx - 4, gy - 88, 8, 9); g.beginPath(); g.arc(cx, gy - 88, 4, Math.PI, 0); g.fill(); g.beginPath(); g.moveTo(cx, gy - 92); g.lineTo(cx, gy - 100); g.moveTo(cx - 3, gy - 97); g.lineTo(cx + 3, gy - 97); g.stroke(); g.restore();   // 頂塔與十字
        shade(g, c, () => ln(g, [[cx - 30, gy - 26], [cx + 30, gy - 26], [cx, gy - 40]], 1), 2, .5, .45);   // 門廊山牆
        g.save(); g.strokeStyle = c; g.lineWidth = 2; for (let i = 0; i < 6; i++) { const q = cx - 26 + i * 10.4; g.beginPath(); g.moveTo(q, gy - 26); g.lineTo(q, gy); g.stroke(); } g.lineWidth = 1; g.strokeRect(cx - 31, gy - 27, 62, 2); g.restore();   // 門廊六根柱子
        [-50, 50].forEach(dx => { shade(g, c, () => ln(g, [[cx + dx - 5.5, gy], [cx + dx + 5.5, gy], [cx + dx + 4.5, gy - 60], [cx + dx - 4.5, gy - 60]], 1), 3.2, dx < 0 ? .5 : -.5, .7);
          g.save(); g.strokeStyle = c; g.fillStyle = c; g.lineWidth = 1; g.strokeRect(cx + dx - 6.5, gy - 63, 13, 3); g.strokeRect(cx + dx - 3.5, gy - 70, 7, 7); g.beginPath(); g.arc(cx + dx, gy - 70, 3.5, Math.PI, 0); g.fill(); g.restore(); });   // 兩根高柱（柱身螺旋浮雕用斜排線）
        g.save(); g.strokeStyle = c; g.lineWidth = 1; g.beginPath(); g.moveTo(x, gy); g.lineTo(x + w, gy); g.stroke(); g.lineWidth = .7; g.globalAlpha = .5; for (let j = 1; j < 4; j++) { g.beginPath(); g.moveTo(x, gy + j * 3.2); g.lineTo(x + w, gy + j * 3.2); g.stroke(); } g.restore(); },
    };
    const vigDef = (g, c, x, y, w, h) => { sky(g, c, x, y, w, h * .62); shade(g, c, () => { g.beginPath(); g.moveTo(x, y + h); g.lineTo(x, y + h * .7); g.bezierCurveTo(x + w * .3, y + h * .4, x + w * .5, y + h * .8, x + w, y + h * .55); g.lineTo(x + w, y + h); g.closePath(); }, 2.4, .6, .55); };   // 沒有專屬圖的地名：遠山
    const slot = (g, x, y) => { g.save(); g.strokeStyle = 'rgba(90,70,50,.42)'; g.lineWidth = 1; g.strokeRect(x - 10, y - 10, SW + 20, SH + 20); g.lineWidth = .6; g.strokeRect(x - 14, y - 14, SW + 28, SH + 28); g.restore(); };   // 頁上印的格子
    const stamp = (g, x, y, c, s, si) => { g.save(); g.translate(x + SW / 2, y + SH / 2); g.rotate((si % 2 ? 1 : -1) * .012); g.translate(-SW / 2, -SH / 2);
      g.shadowColor = 'rgba(40,28,16,.3)'; g.shadowBlur = 5; g.shadowOffsetY = 2; g.fillStyle = PAPERC; g.fillRect(0, 0, SW, SH); g.shadowColor = 'transparent';
      g.fillStyle = '#e9e0cb'; const r = 3.6; for (let i = 0; i <= SW + .5; i += SW / 27) { g.beginPath(); g.arc(i, 0, r, 0, 7); g.arc(i, SH, r, 0, 7); g.fill(); } for (let j = 0; j <= SH + .5; j += SH / 19) { g.beginPath(); g.arc(0, j, r, 0, 7); g.arc(SW, j, r, 0, 7); g.fill(); }   // 齒孔
      g.strokeStyle = c; g.globalAlpha = .9; g.lineWidth = 1.6; g.strokeRect(15, 15, SW - 30, SH - 30); g.lineWidth = .7; g.strokeRect(19.5, 19.5, SW - 39, SH - 39); g.globalAlpha = 1;
      const vx = 24, vy = 24, vw = SW - 48, vh = SH - 78; g.save(); g.beginPath(); g.rect(vx, vy, vw, vh); g.clip(); (VIG[s.place] || vigDef)(g, c, vx, vy, vw, vh); g.restore(); g.strokeStyle = c; g.lineWidth = .8; g.strokeRect(vx, vy, vw, vh);
      const BT = G.bookText, pl = String(s.place || '').slice(0, 8); g.fillStyle = c; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      if (pl) { BT.hText(g, pl, SW / 2, SH - 31, 17, BT.tf(pl, 600, .42)); g.globalAlpha = .8; [[-1, 1], [1, -1]].forEach(([sg]) => { g.fillRect(SW / 2 + sg * 62 - (sg > 0 ? 0 : 26), SH - 37.5, 26, .9); g.beginPath(); g.arc(SW / 2 + sg * 96, SH - 37, 2.2, 0, 7); g.fill(); }); }   // 地名在下緣，兩邊各一道短線加一點
      g.restore(); };
    const cell = (s, si) => (g, x, y) => { const c = SC[si % SC.length], pl = String(s.place || '').slice(0, 8), tx = String(s.line || '').slice(0, 11);
      if (!s.empty) stamp(g, x, y, c, s, si);
      g.fillStyle = PENCIL; g.textAlign = 'center'; g.textBaseline = 'alphabetic';   // 鉛筆寫在格子底下
      if (s.empty) { g.font = `24px ${FONT.hand}`; if (filled(pl)) g.fillText(pl, x + SW / 2, y + SH + 52); g.font = `18px ${FONT.hand}`; if (filled(tx)) g.fillText(tx, x + SW / 2, y + SH + 80); }
      else { g.font = `18px ${FONT.hand}`; if (filled(tx)) g.fillText(tx, x + SW / 2, y + SH + 46); }
      g.textAlign = 'left'; };
    const ST = (Array.isArray(C.stamps) ? C.stamps : []).filter(s => s && typeof s === 'object'), cells = ST.map((s, i) => cell(s, i));
    const pages = []; for (let i = 0; i < cells.length; i += 2) { const pair = cells.slice(i, i + 2), src = ST.slice(i, i + 2);
      pages.push({ draw: (g, w, h) => { const x = (w - SW) / 2, y0 = Math.max(120, ((h || w * 1.545) - (SH * 2 + 150)) / 2 - 20); [0, 1].forEach(k => { slot(g, x, y0 + k * (SH + 150)); if (pair[k]) pair[k](g, x, y0 + k * (SH + 150)); }); }, html: src.filter(s => filled(s.place) || filled(s.line)).map(s => { const tx = [s.place, s.line].filter(filled).map(esc); return s.empty ? `<p class="tag">（空格，旁邊鉛筆寫著：${tx.join('　')}）</p>` : `<p>${filled(s.place) ? `<b>${esc(s.place)}</b>　` : ''}${filled(s.line) ? esc(s.line) : ''}</p>`; }).join('') }); }
    if (pages.length % 2) pages.push({ html: '' });
    return pages;
  }
  // 12-09 晚：書架上每本書的樣子（裝訂、顏色、高矮厚薄）由書名決定，每次載入都一樣；英文書名的多半是平裝技術書
  function skillStyle(sk) {
    const hs = G.bookHash(sk.n), r = i => ((hs >>> (i * 5)) & 255) / 255, latin = !/[㐀-鿿]/.test(sk.n);
    const kind = r(0) < (latin ? .45 : .1) ? 'paper' : r(1) < .38 ? 'leather' : 'cloth';
    const PAL = {
      cloth: ['#2f4a3a', '#6b2a26', '#27384f', '#7a5a26', '#4a3526', '#3d4a52', '#8a7f6a', '#5a2f3a', '#3a3a34', '#9a8a68', '#56603f', '#2e3f5c'],
      leather: ['#6e4326', '#4a2c1c', '#5c2420', '#2c3328', '#7d5232', '#3a2418'],
      paper: [['#e9e3d3', '#b8452f'], ['#d9dde0', '#2f4f6f'], ['#ece6d8', '#2f5a46'], ['#e4d9bf', '#7a3b2e'], ['#c9573a', '#f1e9d8'], ['#f0efe9', '#c79a2e'], ['#2b3e57', '#e2c66a']],
    }[kind], c = PAL[(hs >>> 3) % PAL.length];
    // 12-09 晚 審查後：厚度＝等級基準 ×0.6～1.4（1.2～5.5cm，薄書要多）；平裝技術書約 17.5×23cm，四本裡一本是 11×18cm 小開本
    const small = kind === 'paper' && ((hs >>> 27) & 3) === 0;
    const h = kind === 'paper' ? (small ? .178 + r(2) * .01 : .229 + r(2) * .006) : .225 + r(2) * .06 - (sk.l === 1 ? .015 : 0);
    const th = Math.min(.055, Math.max(.012, (kind === 'paper' ? .014 + sk.l * .005 : .02 + sk.l * .0065) * (.6 + r(3) * .8)));
    return { hs, kind, color: kind === 'paper' ? c[0] : c, accent: kind === 'paper' ? c[1] : null, label: kind === 'leather' ? ['#5a1c18', '#1e1e1a', '#2a3a2a'][(hs >>> 9) % 3] : null,
      w: kind === 'paper' ? (small ? .108 + r(4) * .012 : .175 + r(4) * .015) : .148 + r(4) * .03, h, th };
  }
  // 12-09：窗簾、捲簾、昆蟲標本盒那幾段程式不動（別的會話負責），登記後在這裡補 id／動詞：絲絨簾不能拉 → 只能檢視；標本盒掛牆 → 只能檢視
  (G.items || []).forEach(o => { const d = o.userData && o.userData.def; if (!d) return;
    if (['窗簾', '捲簾'].includes(d.name) || ['window', 'door', 'switch'].includes(d.id)) d.noView = 1;   // 12-10 使用者：門窗、窗簾、開關這類房子本身的東西不開放檢視
    if (d.name === '窗簾' && !d.id) Object.assign(d, { id: 'velvet', zone: 'window' });   // 12-09 晚 使用者：窗簾要能拉
    else if (d.name === '捲簾' && !d.id) { const v0 = d.verb; Object.assign(d, { id: 'blind', zone: 'window' }); if (typeof v0 === 'function') d.verb = () => { const s = String(v0()); return /拉|放|關|下/.test(s) ? '拉下' : /收|捲|開|上/.test(s) ? '捲起' : s; }; }
    else if (d.name === '昆蟲標本盒' && !d.id) Object.assign(d, { id: 'specimen', zone: 'shelf', verb: '檢視', kind: 'view', card: undefined, use: undefined });
  });

  // 起始時間與天氣：game.js 建完房間後由 env.js 的 G.initEnv 照實際時間天氣設定（天暗自動開檯燈）
  AU.startSnore && (W.snorePos = P(tp));
  return W;
};
