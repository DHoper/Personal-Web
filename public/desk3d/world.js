/* Koros Studio 3D — 房間與所有物件 */
G.buildWorld = () => {
  const T = G.T, S = G.S, { M, rbox, box, cyl, ball, plane, group, reg, canvas, text, FONT, rnd } = G;
  const W = G.W = { anim: [], night: false };
  const TOPY = .76; W.TOPY = TOPY;

  /* ---------- 12-09 互動與內容（docs/experience_design.md）：共用小工具 ---------- */
  // 內容都在 data.js 的 OWNER／CONTENT；【填：…】開頭的是還沒填的佔位
  const C = CONTENT, filled = s => !!s && !/^【/.test(String(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const ps = a => (Array.isArray(a) ? a : [a]).filter(x => x != null && x !== '').map(x => `<p>${esc(x)}</p>`).join('');
  // 書頁用色：要放在最前面（資料夾、郵票冊在 buildWorld 中段就建好並立刻畫頁，放在檔尾會 TDZ 錯誤、整個房間載不起來）
  const H1 = '#a3362c', INK = '#2a2622', PENCIL = 'rgba(70,70,70,.7)';
  // 電話：有號碼才做成可撥打的連結，旁邊一顆「複製」（讀文字面板、選單底部共用）
  G.phoneHtml = () => OWNER.hasPhone() ? `<p class="tel"><a href="mailto:${esc(OWNER.tel())}">${esc(OWNER.phone())}</a><button type="button" class="copy" data-copy="${esc(OWNER.phone())}">複製</button></p>` : `<p class="tel">${esc(OWNER.phone())}</p>`;
  G.fillText = s => String(s).replace(/\{phone\}/g, OWNER.phone());
  // 翻面：內層群組繞軸轉半圈（相框、名片、便條、明信片共用）
  const flipper = (inner, axis = 'y') => { const f = { t: 0, k: 0 }; W.anim.push(dt => { if (Math.abs(f.t - f.k) < 1e-4) return; f.k += (f.t - f.k) * Math.min(1, dt * 6); inner.rotation[axis] = f.k * Math.PI; }); return f; };
  // 時間：選單「窗外」選了時段就回傳那個時段的代表時間，沒選就是真實時間（時鐘另外再加 CONTENT.clockFast）
  { const REP = { dawn: [6, 20], day: [14, 30], dusk: [17, 40], night: [22, 50] }; let mode = null, off = 0;
    G.now = () => { const d = new Date(), st = G.envState ? G.envState() : null, m = st && REP[st.time] ? st.time : 'real';
      if (m !== mode) { mode = m; if (REP[m]) { const t = new Date(d); t.setHours(REP[m][0], REP[m][1], 0, 0); off = t - d; } else off = 0; }
      return new Date(d.getTime() + off); };
    G.clockNow = () => new Date(G.now().getTime() + (C.clockFast || 0) * 60000); }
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
  // 12-09：窗外改寫實照片（ref/gen/winview_gen_1 → a/view-day.webp；夜景由它調暗 view-night.webp）。舊的天空漸層＋樹叢條留著不顯示
  const viewDay = G.tex('view-day.webp'), viewNight = G.tex('view-night.webp');
  const skyM = new T.MeshBasicMaterial({ map: viewDay, fog: false });
  // 12-09 晚 使用者：轉個角度還是像平面 → 照片裡的景物在幾百公尺外，固定在 9 公尺會跟著走動位移、像海報。改成遠景跟著攝影機平移（等於放在很遠處：走動時幾乎不動、只有轉頭會換景）
  // 12-09 深夜 使用者：「窗外問題到底啥時要修、變醜、破圖」→ 平面跟著攝影機滑的作法斜看會露餡。改成真的遠景：
  // 34 公尺外一段圓柱內壁（鏡頭 far＝40），照片原本的視角（約 110°）照比例貼上，兩側用鏡像延伸到約 200°，房間任何角度斜看出去都不會看到邊
  {
    const R = 34, ARC = 1.92, EXT = 1.8, TH = ARC * EXT, H = 2 * R * Math.tan(.69), CY = 1.6 + R * Math.tan(.066);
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

  // 窗簾：亞麻布、掛環打摺。布寬固定（比半扇窗寬），拉開時摺擠得深、拉上時攤得淺，兩片在中線交疊
  // 12-09 晚 使用者選「落地厚絨布簾」（酒紅絲絨、垂到地板、摺深而密、沒條紋、黃銅桿）。書桌靠窗，落地簾整片拉上會穿過桌子 →
  // 12-09 晚 使用者：「窗簾材質好糟（含繩子）、紅色不適合此房間」→ 布換成駝色人字紋厚毛麻（檔名沿用 curtain-velvet.webp），絲絨的邊緣泛光調到很低、粗糙度拉高；束帶改棉麻搓繩
  // 改成老書房常見的配法：兩片絲絨簾固定在窗外兩側、腰部用流蘇繩束起（不拉動）；遮光改用窗框裡的亞麻捲簾（W.curtains[*].open 仍代表「開」，燈光照舊讀它）
  {
    const ROD_Y = 2.22, ROD_Z = -RZ + .09, ROD_R = .012;
    const TOP = 2.186, HEM = .012, H = TOP - HEM;                 // 布的上緣與下襬（下襬蓋過窗台板、停在桌上東西的上方）
    const NP = 9, SEG = 12, NC = NP * SEG, NR = 73;              // 10 個摺、每摺 12 格；直向 48 格
    const XO = 1.21;                                              // 最外側掛環（固定端）
    const SPAN_SHUT = XO + .022, SPAN_OPEN = XO - .705;           // 拉上：越過中線 2.2 公分；拉開：收到窗邊
    const FAB = 1.4, DU = FAB / NC, TB = .98, VEL = G.hasImg && G.hasImg('curtain-velvet.webp');   // 每片布寬 1.05 公尺，攤在 .42 公尺：摺又深又密；TB＝束帶高度                  // 布的實際寬度（拉上後還有三成餘量，才有摺）
    const PITCH = .0025, TILE = PITCH * 128;                      // 紗距 2.5 公釐；一張貼圖 128 根紗
    const NOSE_Y = WY1 + .012, LEAN = (-RZ + .16 + .016) - ROD_Z; // 窗台板往房間凸 16 公分：布靠在它前緣外，從桿子斜下來
    const KN = 30, KMAX = 2.4, KSTEP = KMAX / (KN - 1), TMAX = 2.25, HH = .22;
    // 檯燈立在窗前的桌上（見下面「檯燈」那行的擺法）：布拉上時垂在它後面，這個範圍內的布不能比燈的後緣更往前
    const LAMP_X0 = -.09, LAMP_X1 = .37, LAMP_Z0 = -1.803, LAMP_Z1 = -1.768;   // x 範圍；z 上限（燈臂彈簧那段、燈罩那段）
    const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const c01 = x => x < 0 ? 0 : x > 1 ? 1 : x, smooth = (a, b, x) => { x = c01((x - a) / (b - a)); return x * x * (3 - 2 * x); };
    // 固定種子的平滑雜訊（-1～1），摺的深淺與走向用它，每次開都一樣
    const vnoise = seed => {
      const Rn = rng(seed), P = new Float32Array(256); for (let i = 0; i < 256; i++) P[i] = Rn() * 2 - 1;
      return (x, y) => {
        const xi = Math.floor(x), yi = Math.floor(y); let fx = x - xi, fy = y - yi; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
        const q = xi * 57 + yi * 131, a = P[q & 255], b = P[(q + 57) & 255], c = P[(q + 131) & 255], d = P[(q + 188) & 255];
        return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
      };
    };

    /* ---- 布料貼圖：平織亞麻，經緯紗一上一下。先算每個點的高度，再由高度推法線 ---- */
    const maps = (() => {
      const N = 1024, TH = 128, R = rng(7715);
      // 每根紗沿長度的粗細（用整數頻率的正弦，貼圖四邊才接得起來）＋隨機的粗紗節
      const thick = () => {
        const a = new Float32Array(TH * N);
        for (let i = 0; i < TH; i++) {
          const b = .84 + R() * .24, p1 = R() * 6.2832, p2 = R() * 6.2832, p3 = R() * 6.2832, f2 = 2 + (R() * 3 | 0), f3 = 5 + (R() * 7 | 0);
          for (let s = 0; s < N; s++) { const q = s / N * 6.2832; a[i * N + s] = b + .05 * Math.sin(q + p1) + .05 * Math.sin(q * f2 + p2) + .03 * Math.sin(q * f3 + p3); }
        }
        for (let n = 0; n < 90; n++) {
          const i = R() * TH | 0, c = R() * N | 0, len = 10 + R() * 46, amp = .14 + R() * .26, w = len * 2.2 | 0;
          for (let d = -w; d <= w; d++) a[i * N + ((c + d) % N + N) % N] += amp * Math.exp(-(d * d) / (len * len));
        }
        return a;
      };
      const tW = thick(), tF = thick();                            // 經紗（直）、緯紗（橫）
      const per = () => { const a = new Float32Array(TH); for (let i = 0; i < TH; i++) a[i] = R(); return a; };
      const toneW = per(), toneF = per(), warmW = per(), warmF = per();
      const hgt = new Float32Array(N * N);
      const cc = canvas(N, N), cn = canvas(N, N), cr = canvas(N, N);
      const gc = cc.getContext('2d'), gn = cn.getContext('2d'), gr = cr.getContext('2d');
      const ic = gc.createImageData(N, N), inn = gn.createImageData(N, N), ir = gr.createImageData(N, N), dc = ic.data, dn = inn.data, dr = ir.data;
      for (let y = 0; y < N; y++) {
        const j = y >> 3, fy = ((y & 7) + .5) / 8 - .5, ey = Math.cos(Math.PI * fy);
        for (let x = 0; x < N; x++) {
          const i = x >> 3, fx = ((x & 7) + .5) / 8 - .5, ex = Math.cos(Math.PI * fx);
          const tw = tW[i * N + y], tf = tF[j * N + x];
          let qw = fx / (.5 * tw), qf = fy / (.5 * tf); qw = 1 - qw * qw; qf = 1 - qf * qf;
          const cw = qw > 0 ? Math.pow(qw, .7) : 0, cf = qf > 0 ? Math.pow(qf, .7) : 0, up = (i + j) & 1;   // up：這一格經紗在上
          const hW = cw * tw * (up ? .6 + .4 * ey : .6 - .5 * ey), hF = cf * tf * (up ? .6 - .5 * ex : .6 + .4 * ex);
          const wTop = hW >= hF, h = Math.min(1.25, wTop ? hW : hF), p = (y * N + x) * 4, hh = h > 1 ? 1 : h;
          hgt[y * N + x] = h;
          // 顏色圖只放明暗（紗的高低、每根紗的深淺、纖維雜點），布色由材質給
          const warm = wTop ? warmW[i] : warmF[j], v = (.79 + .21 * hh) * (.96 + .05 * (wTop ? toneW[i] : toneF[j])) * (1 + (R() - .5) * .05) * 255;
          dc[p] = v; dc[p + 1] = v * (1 - .015 * warm); dc[p + 2] = v * (1 - .05 * warm); dc[p + 3] = 255;
          // 粗糙度圖：G＝粗糙度（紗頂略亮）、B＝緯紗在上的地方（織條紋用）
          dr[p] = 255; dr[p + 1] = 255 * (1 - .15 * hh); dr[p + 2] = !wTop && h > .12 ? 255 : 0; dr[p + 3] = 255;
        }
      }
      for (let y = 0; y < N; y++) {
        const yu = ((y + N - 1) % N) * N, yd = ((y + 1) % N) * N, yo = y * N;
        for (let x = 0; x < N; x++) {
          const p = (yo + x) * 4, nx = -(hgt[yo + (x + 1) % N] - hgt[yo + (x + N - 1) % N]) * 1.9, ny = (hgt[yd + x] - hgt[yu + x]) * 1.9, l = 1 / Math.sqrt(nx * nx + ny * ny + 1);
          dn[p] = (nx * l * .5 + .5) * 255; dn[p + 1] = (ny * l * .5 + .5) * 255; dn[p + 2] = (l * .5 + .5) * 255; dn[p + 3] = 255;
        }
      }
      gc.putImageData(ic, 0, 0); gn.putImageData(inn, 0, 0); gr.putImageData(ir, 0, 0);
      const AN = G.R.capabilities.getMaxAnisotropy(), rep = [FAB / TILE, H / TILE];
      const fin = (cv, srgb) => { const tx = G.texFrom(cv, { rep }); tx.encoding = srgb ? T.sRGBEncoding : T.LinearEncoding; tx.anisotropy = AN; return tx; };
      return { map: fin(cc, true), normalMap: fin(cn, false), roughnessMap: fin(cr, false) };
    })();

    /* ---- 材質：在標準材質上加幾段 shader（織進去的條紋、摺邊與縫線、背光透光） ---- */
    const baseC = new T.Color('#f0e4c8').convertSRGBToLinear(), stripeC = new T.Color('#b5653e').convertSRGBToLinear();
    const U = { uCSize: { value: new T.Vector2(FAB, H) }, uStripe: { value: new T.Vector3(stripeC.r / baseC.r, stripeC.g / baseC.g, stripeC.b / baseC.b) }, uGlow: { value: new T.Vector3() }, uSash: { value: 0 } };
    // 12-09：精修會話做的亞麻貼圖（一張＝10 公分見方、紗約 .4 公釐）取代上面程式畫的粗織紋；貼圖本身已是米色，材質色改白。
    // 粗糙度圖仍用程式畫的那張（B 通道標緯紗，織條紋要用）
    const fabImg = G.hasImg && G.hasImg('curtain-fabric.webp');
    if (VEL) {
      const rep = [FAB / .1, H / .1], AN = G.R.capabilities.getMaxAnisotropy();
      maps.map = G.tex('curtain-velvet.webp', { rep }); maps.map.anisotropy = AN;
      if (G.hasImg('curtain-velvet-n.webp')) { maps.normalMap = G.tex('curtain-velvet-n.webp', { rep }); maps.normalMap.encoding = T.LinearEncoding; maps.normalMap.anisotropy = AN; }
    } else if (fabImg) {
      const rep = [FAB / .1, H / .1], AN = G.R.capabilities.getMaxAnisotropy();
      maps.map = G.tex('curtain-fabric.webp', { rep }); maps.map.anisotropy = AN;
      if (G.hasImg('curtain-fabric-n.webp')) { maps.normalMap = G.tex('curtain-fabric-n.webp', { rep }); maps.normalMap.encoding = T.LinearEncoding; maps.normalMap.anisotropy = AN; }
    }
    const curtainM = M(0xffffff, Object.assign({ side: T.DoubleSide, roughness: VEL ? .94 : .92, normalScale: new T.Vector2(.85, .85) }, maps)); if (!fabImg && !VEL) curtainM.color.copy(baseC); if (!VEL && !fabImg) { } else if (!VEL) { } else { delete curtainM.roughnessMap; curtainM.roughnessMap = null; }
    curtainM.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aAo; varying float vAo; varying vec2 vCuv; varying vec3 vCw; uniform vec2 uCSize;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAo = aAo; vCuv = uv * uCSize; vCw = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
          varying vec2 vCuv; varying vec3 vCw; varying float vAo;
          uniform vec2 uCSize; uniform vec3 uStripe; uniform vec3 uGlow; uniform float uSash;
          float cHash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
          float cNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
            return mix(mix(cHash(i), cHash(i + vec2(1.0, 0.0)), f.x), mix(cHash(i + vec2(0.0, 1.0)), cHash(i + vec2(1.0, 1.0)), f.x), f.y); }
          float cLine(float d, float w, float aa){ return 1.0 - smoothstep(w, w + aa, abs(d)); }
          float cDash(float s){ float f = fract(s / 0.0036); return smoothstep(0.08, 0.16, f) * (1.0 - smoothstep(0.80, 0.88, f)); }
          float cBell(float d, float w){ d /= w; return exp(-d * d); }`)
        // 顏色：vCuv 是布面上的公尺座標（x 由外側算起、y 由下襬算起）
        .replace('#include <color_fragment>', `#include <color_fragment>
          float cY = vCuv.y, cX = vCuv.x, cTop = uCSize.y - cY, cEdge = min(cX, uCSize.x - cX);
          float cAA = max(fwidth(cY), fwidth(cX)) + 0.00005;                       // 一個像素在布上多寬
          // 兩層布的地方：下襬摺邊 4 公分、簾頭 7.6 公分、兩側摺邊
          float cDbl = max(max(1.0 - smoothstep(0.040, 0.040 + cAA, cY), 1.0 - smoothstep(0.076, 0.076 + cAA, cTop)), 1.0 - smoothstep(0.018, 0.018 + cAA, cEdge));
          // 縫線（一針 3.6 公釐）與縫線勒出的淺溝；遠了就淡掉，免得閃
          float cSt = max(max(cLine(cY - 0.037, 0.0005, cAA) * cDash(cX), cLine(cTop - 0.073, 0.0005, cAA) * cDash(cX)), max(cLine(cTop - 0.008, 0.0005, cAA) * cDash(cX + 0.0012), cLine(cEdge - 0.015, 0.0005, cAA) * cDash(cY)));
          cSt *= clamp(0.0016 / cAA, 0.0, 1.0);
          float cGrv = max(max(cBell(cY - 0.037, 0.0017), cBell(cTop - 0.073, 0.0017)), max(cBell(cTop - 0.008, 0.0017), cBell(cEdge - 0.015, 0.0017))) * clamp(0.004 / cAA, 0.0, 1.0);
          // 兩條赭紅條是織進去的：只有緯紗染色，經紗蓋住的地方還透著米色；邊界對齊紗
          float cWeft = ${VEL ? "0.0" : "texture2D(roughnessMap, vUv).b"};
          float cT = cY / ${PITCH.toFixed(4)}, cTw = max(fwidth(cT), 0.02);
          float cBand = smoothstep(22.0 - cTw, 22.0 + cTw, cT) * (1.0 - smoothstep(26.0 - cTw, 26.0 + cTw, cT)) + smoothstep(30.0 - cTw, 30.0 + cTw, cT) * (1.0 - smoothstep(38.0 - cTw, 38.0 + cTw, cT));
          diffuseColor.rgb *= mix(vec3(1.0), uStripe, cBand * mix(0.68, 1.0, cWeft) * ${VEL ? "0.0" : "1.0"});
          // 大片的深淺不勻＋橫向的紗節條（亞麻的特徵），不跟著貼圖重複
          diffuseColor.rgb *= 0.96 + 0.08 * (0.65 * cNoise(vCuv * vec2(8.0, 6.0)) + 0.35 * cNoise(vCuv * vec2(2.5, 150.0)));
          diffuseColor.rgb *= (1.0 - 0.07 * cDbl) * (1.0 - 0.20 * cGrv * (1.0 - cSt));
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.16 + 0.02, cSt);
          diffuseColor.rgb *= vAo;                                                  // 摺谷裡比較暗`)
        // 法線：兩層布厚一點、縫線處凹一道（用高度的螢幕微分去偏法線，近看才做）
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          { float cHt = (0.0004 * cDbl - 0.0005 * cGrv + 0.00035 * cSt) * (1.0 - smoothstep(0.0006, 0.0025, cAA));
            vec3 cSx = -dFdx(vViewPosition), cSy = -dFdy(vViewPosition);
            vec3 cR1 = cross(cSy, normal), cR2 = cross(normal, cSx);
            float cDet = dot(cSx, cR1) * (gl_FrontFacing ? 1.0 : -1.0);
            normal = normalize(abs(cDet) * normal - sign(cDet) * (dFdx(cHt) * cR1 + dFdy(cHt) * cR2)); }`)
        // 背光：窗外的光穿過布。只有窗洞前面那塊會亮；窗框橫檔與中梃留下淡影，兩層布、斜著的摺面透得少
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          { vec3 cWn = inverseTransformDirection(normal, viewMatrix);
            float cMx = 1.0 - smoothstep(0.56, 0.76, abs(vCw.x));
            float cMy = smoothstep(0.94, 1.10, vCw.y) * (1.0 - smoothstep(2.04, 2.20, vCw.y));
            float cBar = max(cBell(vCw.y - 1.580, 0.055), cBell(vCw.y - 1.568 - uSash, 0.05));
            float cThru = cMx * cMy * (1.0 - 0.42 * cBar) * (1.0 - 0.28 * cBell(vCw.x, 0.03)) * mix(1.0, 0.42, cDbl) * (0.3 + 0.7 * cWn.z * cWn.z);
            totalEmissiveRadiance += diffuseColor.rgb * uGlow * cThru; }`)
        .replace('#include <aomap_fragment>', `#include <aomap_fragment>
          { float cFr = 1.0 - abs(dot(normal, normalize(vViewPosition))); cFr = cFr * cFr * cFr;
            reflectedLight.indirectDiffuse += diffuseColor.rgb * ${VEL ? "0.12" : "0.0"} * cFr;
            reflectedLight.directDiffuse *= 1.0 + ${VEL ? "0.15" : "0.0"} * cFr; }`);
    };

    /* ---- 桿子、托架、桿頭、掛環 ---- */
    cyl(ROD_R, ROD_R, 2 * (XO + .07), brass, S, 0, ROD_Y, ROD_Z).rotation.z = Math.PI / 2;
    [-1, 1].forEach(s => {
      const xe = s * (XO + .07);
      ball(.021, brass, S, xe + s * .012, ROD_Y, ROD_Z); cyl(.015, .015, .012, brass, S, xe - s * .004, ROD_Y, ROD_Z, 20).rotation.z = Math.PI / 2;
      [XO + .03, .71].forEach(bx => { cyl(.006, .006, .09, brass, S, s * bx, ROD_Y, -RZ + .045, 12).rotation.x = Math.PI / 2; cyl(.022, .022, .006, brass, S, s * bx, ROD_Y, -RZ + .003, 24).rotation.x = Math.PI / 2; });
    });
    const RING_R = .019, RING_T = .0028, RING_Y = ROD_Y + ROD_R - (RING_R - RING_T), NRING = 2 * (NP + 1);
    const rings = new T.InstancedMesh(new T.TorusGeometry(RING_R, RING_T, 8, 28), brass, NRING);
    const stems = new T.InstancedMesh(new T.CylinderGeometry(.0016, .0016, .017, 6), brass, NRING);
    [rings, stems].forEach(o => { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; S.add(o); });

    /* ---- 兩片布 ---- */
    const hitM = new T.MeshBasicMaterial({ side: T.DoubleSide });
    W.curtains = [];
    [-1, 1].forEach((side, pi) => {
      const Rp = rng(side > 0 ? 9031 : 4127), nz = vnoise(side > 0 ? 55 : 77);
      const jit = new Float32Array(NP); for (let j = 0; j < NP; j++) jit[j] = Rp() * 2 - 1;
      const subPh = Rp() * 6.2832;
      // WV：每一列每一格的「摺角波形」（乘上倍率 k 就是布面在俯視圖裡的走向角）。沿著布寬把走向角積分起來，
      // 布長就一定守恆。上緣每個摺剛好一個週期（掛環釘住），越往下越鬆：深淺、相位開始漂，相鄰的摺一大一小
      const WV = new Float32Array(NR * NC), CH = new Float32Array(NR * KN);
      for (let r = 0; r < NR; r++) {
        const v = r / (NR - 1), rl = smooth(.05, .95, v);
        for (let i = 0; i < NC; i++) {
          const pu = (i + .5) / SEG, j = Math.min(NP - 1, pu | 0);
          const a = (j === 0 ? .78 : 1) * (1 + .13 * jit[j] + .3 * rl * nz(pu * .8 + 31, v * 1.7 + 5));
          const ph = 6.2832 * pu + rl * nz(pu * .45 + 3, v * 2.1 + 17);
          WV[r * NC + i] = a * (Math.sin(ph) + HH * Math.sin(2 * ph)) + .15 * rl * Math.sin(Math.PI * pu + subPh) * (j === NP - 1 ? .3 : 1);
        }
        // CH：這一列在各個 k 之下，攤開的寬度佔布寬的比例（之後反查 k 用）
        for (let q = 0; q < KN; q++) { const k = q * KSTEP; let s = 0; for (let i = 0; i < NC; i++) { let th = k * WV[r * NC + i]; th = th > TMAX ? TMAX : th < -TMAX ? -TMAX : th; s += Math.cos(th); } CH[r * KN + q] = s / NC; }
      }
      // 風的波：每一格的相位先算好（sin(a+b) 拆開算，迴圈裡不必逐點算三角函數）。相位用房間裡的 x 位置算，兩片在中線才接得上、不會吹成兩樣
      const C1 = new Float32Array(NC + 1), S1 = new Float32Array(NC + 1), C2 = new Float32Array(NC + 1), S2 = new Float32Array(NC + 1), HD = new Float32Array(NC + 1);
      for (let i = 0; i <= NC; i++) { const xn = side * (XO - i / NC * SPAN_SHUT), b1 = xn * 4.2, b2 = xn * 7.3 + 1.3; C1[i] = Math.cos(b1); S1[i] = Math.sin(b1); C2[i] = Math.cos(b2); S2[i] = Math.sin(b2); HD[i] = nz(i / SEG * .9 + 60, 3.3); }
      const NV = NR * (NC + 1), pos = new T.BufferAttribute(new Float32Array(NV * 3), 3), nor = new T.BufferAttribute(new Float32Array(NV * 3), 3), ao = new T.BufferAttribute(new Float32Array(NV).fill(1), 1);
      const uv = new Float32Array(NV * 2), idx = new Uint16Array((NR - 1) * NC * 6);
      pos.setUsage(T.DynamicDrawUsage); nor.setUsage(T.DynamicDrawUsage); ao.setUsage(T.DynamicDrawUsage);
      let n = 0; for (let r = 0; r < NR; r++) for (let i = 0; i <= NC; i++) { uv[n++] = i / NC; uv[n++] = 1 - r / (NR - 1); }
      n = 0; for (let r = 0; r < NR - 1; r++) for (let i = 0; i < NC; i++) {
        const a = r * (NC + 1) + i, b = a + 1, d = a + NC + 1, e = d + 1;      // 兩片左右相反，三角形的繞向也要反，正面才都朝房間
        if (side > 0) { idx[n++] = a; idx[n++] = b; idx[n++] = d; idx[n++] = b; idx[n++] = e; idx[n++] = d; } else { idx[n++] = a; idx[n++] = d; idx[n++] = b; idx[n++] = b; idx[n++] = d; idx[n++] = e; }
      }
      const geo = new T.BufferGeometry(); geo.setAttribute('position', pos); geo.setAttribute('normal', nor); geo.setAttribute('aAo', ao); geo.setAttribute('uv', new T.BufferAttribute(uv, 2)); geo.setIndex(new T.BufferAttribute(idx, 1));
      // 頂點每格都在動，範圍球給一個固定夠大的（裁切、點選都用它）
      geo.boundingSphere = new T.Sphere(new T.Vector3(side * .54, (TOP + HEM) / 2, ROD_Z + .06), 1.05);
      const m = new T.Mesh(geo, curtainM); m.castShadow = false; m.receiveShadow = true;   // 12-09 使用者：窗簾上有會動的方塊條紋陰影＝布自己遮自己（陰影圖太粗＋布在飄）→ 不投影
      // 點選用一片看不見的四邊形跟著布的範圍走，不必每格對上萬個三角形做射線檢查
      const hit = new T.Mesh(new T.PlaneGeometry(1, 1), hitM); hit.visible = false; hit.geometry.boundingSphere = geo.boundingSphere.clone();
      const g = group(S); g.add(hit);
      const rq = []; for (let j = 0; j <= NP; j++) rq.push(new T.Quaternion().setFromEuler(new T.Euler((Rp() - .5) * .3, Math.PI / 2 + (Rp() - .5) * .5, 0)));
      const c = { g, m, side, open: 1, target: 1, pos, nor, ao, WV, CH, C1, S1, C2, S2, HD, hit, rq, ri: pi * (NP + 1) };
      W.curtains.push(c);
      reg(g, { name: '窗簾', verb: () => c.target ? '放下捲簾' : '捲起捲簾', kind: 'use', use() { const t = W.curtains[0].target ? 0 : 1; W.curtains.forEach(k => k.target = t); AU.play('rustle', [0, 1.6, -1.9]); G.say(t ? 'curtainOpen' : 'curtainClose'); } });
      W.curtainUse = () => g.userData.def && g.userData.def.use();
      g.add(m);
    });

    /* ---- 每格更新：算出布的形狀 ---- */
    const cX = new Float32Array(NC + 1), cZ = new Float32Array(NC + 1), m4 = new T.Matrix4(), v3 = new T.Vector3(), one = new T.Vector3(1, 1, 1), q0 = new T.Quaternion();
    const NL = NC - SEG;                                           // 前緣那一摺從第幾格開始
    const shape = (c, t) => {
      const a = c.pos.array, nr = c.nor.array, ao = c.ao.array, s = c.side, WV = c.WV, CH = c.CH, W1 = NC + 1, eo = c01(c.open), e = Math.round(eo * eo * (3 - 2 * eo) * 40) / 40;   // 12-09 晚 使用者要能拉窗簾：e＝1 束在兩側、0 拉上蓋住窗
      const spanTop = SPAN_SHUT + (SPAN_OPEN - SPAN_SHUT) * e, flare = .012 + .13 * e;   // 收起來時下襬會比上緣散開一些
      const lead = .45 + .55 * e;                                  // 前緣那一摺：拉上時攤得比較平（兩片才疊得服貼），收起來時照常摺
      const lap = s < 0 ? .020 * (1 - e) : 0;                      // 左片的前緣疊在右片前面
      const gust = W.window.open * .045 * (W.wind || .5) * 2, amb = .0035, slow = .25 * Math.sin(t * .6);   // 開窗才有陣風；平常只有很小的晃動
      // 12-09 效能：每一列的摺角 k 與沿布寬的積分（每列兩百多次三角函數）只跟列、布料波形、lead 有關，不隨時間變
      // → 第一次算完存在 c._rk，之後每格直接拿（結果逐位元相同）；WV／CH／lead 換了會自動重算
      let RK = c._rk;
      if (!RK || RK.WV !== WV || RK.CH !== CH || RK.lead !== lead || RK.e !== e) RK = c._rk = { WV, CH, lead, e, ok: new Uint8Array(NR), cX: new Float32Array(NR * W1), cZ: new Float32Array(NR * W1), x: new Float64Array(NR), zmin: new Float64Array(NR), zmax: new Float64Array(NR), aoUp: 0 };
      for (let r = 0; r < NR; r++) {
        const v = r / (NR - 1), y = TOP - v * H, ro = r * NC, co = r * KN;
        const spO = y > TB ? .21 + .21 * Math.pow(smooth(TB, TOP - .05, y), .75) : .21 + .15 * Math.pow(smooth(TB, HEM, y), .9), spC = SPAN_SHUT + .025 * v * v, span = spC + (spO - spC) * e, rr = span / FAB;
        let x = 0, z = 0, zmin = 0, zmax = 0;
        if (RK.ok[r]) { const b = r * W1; cX.set(RK.cX.subarray(b, b + W1)); cZ.set(RK.cZ.subarray(b, b + W1)); x = RK.x[r]; zmin = RK.zmin[r]; zmax = RK.zmax[r]; }
        else {
        // 由「攤開寬度／布寬」反查摺角倍率 k，再用實際算出的寬度修一次
        let q = 0; while (q < KN - 2 && CH[co + q + 1] > rr) q++;
        const h0 = CH[co + q], h1 = CH[co + q + 1], sl = (h0 - h1) / KSTEP;
        let k = (q + (h0 > h1 ? c01((h0 - rr) / (h0 - h1)) : 0)) * KSTEP;
        if (sl > 1e-4) {
          let w = 0; for (let i = 0; i < NC; i++) { let th = k * WV[ro + i] * (i >= NL ? lead : 1); th = th > TMAX ? TMAX : th < -TMAX ? -TMAX : th; w += Math.cos(th); }
          k += (w / NC - rr) / sl; k = k < 0 ? 0 : k > KMAX ? KMAX : k;
        }
        // 沿布寬積分：每一小段長度固定，方向跟著摺角轉
        for (let i = 0; i < NC; i++) { let th = k * WV[ro + i] * (i >= NL ? lead : 1); th = th > TMAX ? TMAX : th < -TMAX ? -TMAX : th; x += Math.cos(th) * DU; z += Math.sin(th) * DU; cX[i + 1] = x; cZ[i + 1] = z; if (z < zmin) zmin = z; else if (z > zmax) zmax = z; }
        const b = r * W1; RK.cX.set(cX, b); RK.cZ.set(cZ, b); RK.x[r] = x; RK.zmin[r] = zmin; RK.zmax[r] = zmax; RK.ok[r] = 1;
        }
        const sc = span / x, sh = 0;
        // 摺谷的遮蔽：摺越深越窄，谷底越暗
        const dep = zmax - zmin, idep = 1 / (dep + 1e-4), aoA = .5 * (1 - Math.exp(-.9 * dep * NP / span));
        // 檯燈擋在布前面（燈臂、彈簧、燈罩）：那一塊布鼓不出去，最多貼到燈的後緣
        const lampM = 1 - smooth(1.25, 1.34, y), lampZ = LAMP_Z1 + (LAMP_Z0 - LAMP_Z1) * (1 - smooth(1.04, 1.10, y));
        const lv = LEAN * Math.min(1, (TOP - y) / (TOP - NOSE_Y));  // 被窗台板頂出來的量：從桿子到窗台前緣是一條斜直線，再往下垂直
        const wv = Math.pow(v, 1.7), v4 = v * v * v * v;             // 風：越靠下襬擺得越大，波由上往下傳
        const p1 = t * 1.5 - v * 3.2, p2 = t * 2.3 - v * 5, s1 = Math.sin(p1), k1 = Math.cos(p1), s2 = Math.sin(p2), k2 = Math.cos(p2);
        const sag = .005 * Math.sin(Math.PI * v) + .006 * v4 * v;   // 垂墜的微微 S 形＋下襬外翹
        for (let i = 0; i <= NC; i++) {
          const wx = s * (XO + sh - cX[i] * sc), push = 1 - smooth(.765, .86, wx < 0 ? -wx : wx);
          const w1 = s1 * c.C1[i] + k1 * c.S1[i], w2 = s2 * c.C2[i] + k2 * c.S2[i], wave = .6 * w1 + .4 * w2;
          const p = (r * W1 + i) * 3, oc = 1 - (cZ[i] - zmin) * idep;
          // 中線交疊：右片（在後）的前緣壓平貼著，左片（在前）的前緣往前墊一點，兩片才不會互相穿過
          let zf = cZ[i] - zmin; if (i > NL) { const lz = smooth(NL, NL + SEG * .7, i); zf = s > 0 ? zf * (1 - .85 * (1 - e) * lz) : zf + lap * lz; }
          let zz = ROD_Z + lv * push + zf + sag * (1 - push * .7) + wv * (amb * wave + gust * (.75 + .5 * wave + slow));   // 陣風只往房間裡鼓（後面有窗台板頂著）
          if (lampM > 0 && zz > lampZ) zz += (lampZ - zz) * lampM * smooth(LAMP_X0 - .06, LAMP_X0, wx) * (1 - smooth(LAMP_X1, LAMP_X1 + .06, wx));
          a[p] = wx + wv * (amb + gust * .5) * w1 * .5;
          a[p + 1] = y + .003 * v4 * c.HD[i];
          a[p + 2] = zz;
          ao[r * W1 + i] = 1 - aoA * oc * oc;
        }
      }
      // 法線：直接用格點前後左右的差算（比 computeVertexNormals 快很多）
      for (let r = 0; r < NR; r++) {
        const r0 = r * W1, ru = (r > 0 ? r - 1 : r) * W1, rd = (r < NR - 1 ? r + 1 : r) * W1;
        for (let i = 0; i <= NC; i++) {
          const il = (r0 + (i > 0 ? i - 1 : i)) * 3, ir = (r0 + (i < NC ? i + 1 : i)) * 3, iu = (ru + i) * 3, id = (rd + i) * 3, p = (r0 + i) * 3;
          const ux = a[ir] - a[il], uy = a[ir + 1] - a[il + 1], uz = a[ir + 2] - a[il + 2], vx = a[id] - a[iu], vy = a[id + 1] - a[iu + 1], vz = a[id + 2] - a[iu + 2];
          const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = s / Math.sqrt(nx * nx + ny * ny + nz * nz + 1e-20);
          nr[p] = nx * l; nr[p + 1] = ny * l; nr[p + 2] = nz * l;
        }
      }
      c.pos.needsUpdate = c.nor.needsUpdate = true;
      if (!RK.aoUp) { c.ao.needsUpdate = true; RK.aoUp = 1; }   // 摺谷遮蔽只跟上面存起來的列資料有關、不隨時間變 → 只上傳一次（12-09 效能）
      // 掛環跟著上緣的釘點滑
      for (let j = 0; j <= NP; j++) {
        const p = j * SEG * 3;
        v3.set(a[p], RING_Y, ROD_Z); m4.compose(v3, c.rq[j], one); rings.setMatrixAt(c.ri + j, m4);
        v3.set(a[p], TOP + .0045, ROD_Z + .001); m4.compose(v3, q0, one); stems.setMatrixAt(c.ri + j, m4);
      }
      // 點選用的四邊形：四個角對到布的四個角，略往前
      const hp = c.hit.geometry.attributes.position.array, bl = (NR - 1) * (NC + 1) * 3, br = bl + NC * 3;
      hp[0] = a[0]; hp[1] = TOP; hp[2] = a[2] + .05; hp[3] = a[NC * 3]; hp[4] = TOP; hp[5] = a[NC * 3 + 2] + .05;
      hp[6] = a[bl]; hp[7] = HEM; hp[8] = a[bl + 2] + .05; hp[9] = a[br]; hp[10] = HEM; hp[11] = a[br + 2] + .05;
    };
    W.anim.push((dt, t) => {
      const cs = W.curtains, L = W.lights;
      for (let i = 0; i < cs.length; i++) { const c = cs[i]; c.open += (c.target - c.open) * Math.min(1, dt * 2.5); shape(c, t); }
      rings.instanceMatrix.needsUpdate = stems.instanceMatrix.needsUpdate = true;
      // 透光量跟著外面的天光走（晚上是 0）；太陽強度裡含了窗簾遮光的係數，除回去
      const day = L ? c01(L.sun.intensity / (2.1 * (.25 + .75 * cs[0].open))) : 0, gl = (VEL ? .07 : .55) * Math.sqrt(day);   // 絲絨幾乎不透光
      U.uGlow.value.set(gl, gl * .93, gl * .8); U.uSash.value = W.window.open * .48;
    });

    /* ---- 束帶：金色流蘇繩把絲絨簾束在腰部，牆上一個黃銅掛鉤 ---- */
    if (VEL) {
      // 12-09 晚 使用者：繩子材質很糟 → 原本是帶金屬感的素色管子；改成三股搓的棉麻繩（a/rope.webp，精修會話做），不反光
      const ropeT = G.hasImg('rope.webp') ? G.tex('rope.webp', { rep: [14, 1] }) : null, ropeN = G.hasImg('rope-n.webp') ? G.tex('rope-n.webp', { rep: [14, 1] }) : null; if (ropeN) ropeN.encoding = T.LinearEncoding;
      const ropeM = M(ropeT ? 0xffffff : 0x8f7248, { map: ropeT, normalMap: ropeN, roughness: .95, metalness: 0 }), tieG = group(S);   // 拉上窗簾時束帶解開（藏起來）
      [-1, 1].forEach(s => {
        const cx = s * (XO - .105), cz = ROD_Z + .07;
        const curve = new T.CatmullRomCurve3([[-.13, .0, -.02], [-.12, -.01, .06], [0, -.018, .095], [.11, -.008, .06], [.13, .0, -.02], [.13, .004, -.075]].map(p => new T.Vector3(cx + s * p[0], TB + p[1], cz + p[2])), false);
        const rope = new T.Mesh(new T.TubeGeometry(curve, 64, .0065, 12, false), ropeM); rope.castShadow = true; tieG.add(rope);
        const tas = group(tieG, cx - s * .12, TB - .01, cz + .05);
        ball(.011, ropeM, tas, 0, -.008, 0, 1, 1.15, 1); cyl(.0075, .0085, .006, ropeM, tas, 0, -.022, 0);                // 流蘇：繩結、束口、一圈圈垂下的線（24 根細錐，長短微差）
        for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283, r = i % 2 ? .0085 : .005, L2 = .075 + (i * 7 % 5) * .003; const th = cyl(.0018, .0012, L2, ropeM, tas, Math.cos(a) * r, -.024 - L2 / 2, Math.sin(a) * r, 5); th.rotation.z = Math.cos(a) * .05; th.rotation.x = -Math.sin(a) * .05; }
        cyl(.012, .012, .006, brass, S, s * (XO + .015), TB, -RZ + .003, 20).rotation.x = Math.PI / 2;
        cyl(.004, .004, .05, brass, S, s * (XO + .015), TB, -RZ + .028, 10).rotation.x = Math.PI / 2;
      });
      W.anim.push(() => { tieG.visible = W.curtains[0].open > .9; });
    }

    // 12-09 晚：亞麻捲簾拿掉（絲絨簾本身可以拉上了，收音機要回窗台）
  }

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
  G.node(pend, 'pendant_lamp', n => { const b = n.Bulb || n.Shade; if (b) { b.add(pLight); pLight.position.set(0, -.03, 0); } if (n.Bulb && n.Bulb.isMesh) { n.Bulb.material = pBulbM; n.Bulb.castShadow = false; } });
  // 12-09：開關移到門框旁約 13 公分（x .68，伸手就到）；吊燈本身也能開關，兩個共用 W.pendant.on
  const sw = G.node(group(S, .68, 1.25, RZ - .01, Math.PI), 'light_switch');
  rbox(.08, .12, .015, .006, brass, sw);
  const tog = rbox(.018, .035, .02, .004, M(0x1c1814, { roughness: .35 }), sw, 0, 0, .012);
  const pendToggle = at => { W.pendant.on = !W.pendant.on; tog.rotation.x = W.pendant.on ? -.35 : .35; AU.play('switch', at); if (W.pendant.on) G.say('pendantOn'); };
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
  // 12-09：門外＝外部連結（CONTENT.links，跟選單底部同一份）；不印電話。從裡面敲門不合理 → 握把聲
  G.linksHtml = () => (C.links || []).filter(l => l && l.href).map(l => `<p><a href="${esc(l.href)}" target="_blank" rel="noopener">${esc(l.t || l.href)} ↗</a></p>`).join('');
  reg(door, { id: 'door', zone: 'door', name: '門', verb: '看看門外', kind: 'card', card: () => ({ t: '門外', sub: '', body: `<p>${esc(OWNER.name)}　${esc(OWNER.nick)}</p>` + G.linksHtml() }), use() { AU.play('click', [1.3, 1.0, 1.95]); if ((C.links || []).length) G.say('door', { once: 1 }); } });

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
  if (rugReal && G.hasImg('rug-n.webp')) { const n = G.tex('rug-n.webp'); n.encoding = T.LinearEncoding; rugMat.normalMap = n; rugMat.normalScale = new T.Vector2(.8, .8); }
  const rugG = G.node(group(S, 0, 0, -.55), 'rug');
  // 上面一片貼整張圖，側面用包邊的深紅（rbox 每一面都貼整張圖，側邊會拉成條紋）
  const rugEdgeM = M(0x4a1c18, { roughness: 1 });
  const rug = rbox(1.9, .014, 1.3, .006, rugEdgeM, rugG, 0, .007, 0); rug.castShadow = false;
  const rugTop = plane(1.9, 1.3, rugMat, rugG, 0, .0142, 0); rugTop.rotation.x = -Math.PI / 2; rugTop.castShadow = false; rugTop.receiveShadow = true;
  if (rugReal) {   // 兩個短邊的流蘇：一束束米色棉線，長短、方向略亂
    const FN = 70, fr = new T.InstancedMesh(new T.CylinderGeometry(.0018, .0014, 1, 5), M(0xd9ccb0, { roughness: .95 }), FN * 2), d = new T.Object3D();
    let k = 0; [-1, 1].forEach(s => { for (let i = 0; i < FN; i++) {
      const z = -.62 + 1.24 * (i + .5) / FN, L = .045 + Math.random() * .015, a = (Math.random() - .5) * .35;
      d.position.set(s * (.95 + L / 2 * Math.cos(a)), .0035, z + L / 2 * Math.sin(a)); d.rotation.set(0, -a, s * Math.PI / 2); d.scale.set(1, L, 1); d.updateMatrix(); fr.setMatrixAt(k++, d.matrix);
    } });
    fr.castShadow = false; fr.receiveShadow = true; rugG.add(fr);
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
  reg(drawer, { id: 'drawer', zone: 'desk', name: '抽屜', verb: () => W.drawer.target ? '關上' : '打開', kind: 'use', use() { W.drawer.target = W.drawer.target ? 0 : 1; AU.play('slide', [0, .6, -1.2], !!W.drawer.target); if (W.drawer.target) G.say('drawer', { once: 1 }); } });
  W.anim.push(dt => { const d = W.drawer; d.open += (d.target - d.open) * Math.min(1, dt * 4); drawer.position.z = .33 + d.open * .3; });
  // 抽屜裡只放名片和備用鑰匙，都放在前段（拉開後在桌緣外面看得到）；頻道表移到收音機上方的牆上
  // inDrawer：抽屜沒拉開時點不到（game.js 判斷）
  const bcard = group(drawer, .07, -.033, -.01, -.25);
  const bcIn = group(bcard);
  box(.09, .0016, .055, M(0xf6efe2, { roughness: .9 }), bcIn);
  const bcFront = canvas(360, 220, (g, w, h) => { G.paperFill(g, w, h, '#f6efe2'); g.fillStyle = '#2a2622'; g.font = `900 40px ${FONT.serif}`; g.fillText(`${OWNER.name}　${OWNER.nick}`, 24, 84); g.fillStyle = '#6b6257'; g.font = `24px ${FONT.mono}`; g.fillText(OWNER.phone(), 24, 170); });
  const bcBack = canvas(360, 220, (g, w, h) => { G.paperFill(g, w, h, '#f6efe2'); g.fillStyle = '#3b3128'; g.font = `24px ${FONT.hand}`; text(g, C.cardBack || '', 24, 90, 312, 34, { max: 3 }); });
  plane(.09, .055, M(0xffffff, { map: G.texFrom(bcFront), roughness: .9 }), bcIn, 0, .0009, 0).rotation.x = -Math.PI / 2;
  plane(.09, .055, M(0xffffff, { map: G.texFrom(bcBack), roughness: .9 }), bcIn, 0, -.0009, 0).rotation.x = Math.PI / 2;
  const bcFlip = flipper(bcIn, 'z');
  reg(bcard, { id: 'bizcard', zone: 'desk', inDrawer: 1, drawn: 1, name: '名片', verb: '拿起', kind: 'inspect', inspect: { d: .3, s: 1.6, face: 1 },
    card: () => ({ t: '名片', sub: '', body: `<p>${esc(OWNER.name)}　${esc(OWNER.nick)}</p>` + G.phoneHtml() + `<p class="hand">${esc(C.cardBack)}</p>` }),
    alt: { label: '翻面', key: 'F', run() { bcFlip.t = bcFlip.t ? 0 : 1; AU.play('paper', P(bcard)); } }, onPut() { bcFlip.t = 0; } });
  const key = group(drawer, .17, -.03, .015, .9);
  cyl(.014, .014, .004, brass, key, 0, 0, 0); box(.05, .004, .008, brass, key, .03, 0, 0); box(.006, .004, .012, brass, key, .052, 0, .006);
  // 鑰匙紙牌：綁在鑰匙圈上的一小張紙
  const tagC = canvas(200, 130, (g, w, h) => { G.paperFill(g, w, h, '#efe4cc'); g.strokeStyle = 'rgba(80,60,40,.5)'; g.lineWidth = 3; g.beginPath(); g.arc(22, h / 2, 9, 0, 7); g.stroke(); g.fillStyle = '#3b3128'; g.font = `22px ${FONT.hand}`; text(g, C.key || '', 44, 40, 146, 28, { max: 3 }); });
  const tag = plane(.034, .022, M(0xffffff, { map: G.texFrom(tagC), roughness: .9, side: T.DoubleSide }), key, -.03, .001, .004); tag.rotation.x = -Math.PI / 2; tag.rotation.z = .25;
  reg(key, { id: 'key', zone: 'desk', inDrawer: 1, name: '備用鑰匙', verb: '拿起', kind: 'inspect', inspect: { d: .25, s: 2.2, face: 1 }, card: () => ({ t: '備用鑰匙', sub: '紙牌上寫著', body: `<p class="hand">${esc(C.key)}</p>` }) });

  // 頻道表：紙膠帶貼在收音機上方的牆上（12-09 從抽屜移出來，跟收音機一組）。最常聽的那台打勾，最下面一行鉛筆補寫
  const rlist = group(S, 1.45, 1.36, -RZ + .012, 0);   // 頻道表跟著收音機：貼在窗右邊的牆上
  const rlistC = canvas(300, 400, (g, w, h) => {
    G.paperFill(g, w, h); g.fillStyle = '#2a3550'; g.font = `700 34px ${FONT.serif}`; g.textAlign = 'center'; g.fillText('頻道表', w / 2, 80); g.textAlign = 'left';
    g.font = `22px ${FONT.serif}`; (AU.STATIONS || []).forEach((s, i) => { g.fillStyle = '#2a2622'; g.fillText(s.name, 40, 160 + i * 52); if (i === 0) { g.strokeStyle = '#a3362c'; g.lineWidth = 3; g.beginPath(); g.moveTo(14, 152); g.lineTo(22, 162); g.lineTo(34, 140); g.stroke(); } });
    g.fillStyle = 'rgba(70,64,58,.75)'; g.font = `24px ${FONT.hand}`; g.fillText(filled(C.radioNote) ? C.radioNote : '', 40, 340);
    g.fillStyle = 'rgba(232,214,170,.85)'; g.save(); g.translate(w / 2, 10); g.rotate(-.04); g.fillRect(-50, -10, 100, 26); g.restore();   // 紙膠帶
  });
  plane(.15, .2, M(0xffffff, { map: G.texFrom(rlistC), roughness: .9 }), rlist, 0, 0, .002).castShadow = false;
  reg(rlist, { id: 'radiolist', zone: 'window', name: '頻道表', verb: '檢視', kind: 'view' });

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
  const lamp = onDesk(.31, -1.78, .35);   // 燈頭轉向桌面（原本 -.4 伸進窗台，窗簾拉上會穿過燈罩）；改這個角度要同步窗簾段的 LAMP_*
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
  const lt = new T.Object3D(); S.add(lt); lt.position.set(-.02, TOPY, -1.5); lampLight.target = lt; lampLight.angle = .85; lampLight.penumbra = .6;   // 12-09：光圈收窄，對準桌面中間（打字機與筆電之間）
  W.lamp = { light: lampLight, bulb: bulbM };
  G.node(lamp, 'lamp', n => { const b = n.Bulb || n.Head; if (b) { b.add(lampLight); lampLight.position.set(0, 0, 0); } if (n.Bulb && n.Bulb.isMesh) { n.Bulb.material = bulbM; n.Bulb.castShadow = false; } });   // 燈泡不投影：聚光燈就在燈泡球心，投影會把自己的光整個擋掉（12-09 夜晚桌面全暗）
  // 12-09：檯燈只管自己亮不亮；時間與天氣改到選單「窗外」（env.js）
  reg(lamp, { id: 'lamp', zone: 'desk', name: '檯燈', verb: () => W.lamp.on ? '關燈' : '開燈', kind: 'use', use() { W.lamp.on = !W.lamp.on; AU.play('click', P(lamp)); G.say(W.lamp.on ? 'lampOn' : 'lampOff'); } });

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
  const paper = plane(.21, .275, M(0xffffff, { map: paperTex, side: T.DoubleSide, roughness: .9, emissive: 0xffffff, emissiveMap: paperTex, emissiveIntensity: .14 }), carriage, 0, .13, .006); paper.rotation.x = -.12; paper.castShadow = true;
  // 12-09：紙原本是一片平板又自己發亮（像白卡）→ 發光調低，並讓紙從滾筒出來往後自然捲、左右微微凹
  { const pg = new T.PlaneGeometry(.21, .275, 8, 20), pa = pg.attributes.position;
    for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), t = (pa.getY(i) + .1375) / .275; pa.setZ(i, -.038 * t * t + .0035 * (x / .105) ** 2 * t); }
    pg.computeVertexNormals(); paper.geometry.dispose(); paper.geometry = pg; }
  W.tw = { root: tw, carriage, paper, spaceBar, x0: 0 };
  G.node(tw, 'typewriter', n => { if (n.Carriage) { W.tw.carriage = n.Carriage; W.tw.x0 = n.Carriage.position.x; } if (n.Paper) { n.Paper.material = paper.material; W.tw.paper = n.Paper; } else { tw.attach(paper); paper.visible = true; W.tw.paper = paper; } if (n.Keys) W.twKeys = n.Keys.children.slice(); });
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
    else if (!q) end = typeLines(gt, '坐下來，問我一個問題。回答都是我事先寫好的。', paperQY, 5);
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
  reg(lp, { id: 'laptop', zone: 'desk', name: '筆電', verb: '走近看', kind: 'focus', focus: 'laptop' });

  // ---- 小冊 ×5（下班做的東西）：12-09 從桌左後移到矮櫃頂上疊放（-.86, .75, 1.72），書背朝房間 ----
  // 12-09 晚：真的精裝書（布面／皮面、圓書背、燙金書名，見 book.js G.bookLook）
  const bookCol = ['#27384f', '#6b2a26', '#2f4a3a', '#7a5a26', '#4a3526'], bookKind = ['cloth', 'leather', 'cloth', 'cloth', 'leather'];
  W.books = [];
  // 12-09 晚 審查後：大小順序打亂（不是金字塔）、錯開多一點；圓背書疊起來書背那側比較厚 → 每本沿書長方向比下面那本多斜一點（書口那邊貼著）
  let stackY = .75 + .0005, tilt = 0, prev = null;
  (C.works || []).forEach((wk, i) => {
    const si = [1, 0, 3, 2, 4][i % 5], th = .022 + ((i * 2) % 3) * .005, wd = .18 - si * .005, dp = .25 - si * .007, title = filled(wk.title) ? wk.title : '';
    const look = G.bookLook({ kind: bookKind[i % 5], color: bookCol[i % 5], title, en: '', w: wd, h: dp, th, spine: 'flat', coverTitle: true });
    const bk = G.makeBook({ w: wd, h: dp, th, look, pages: workPages(wk) });
    tilt += .004 + (G.bookHash(`works${i}`) % 5) * .001;
    const s = Math.sin(tilt);
    if (prev) { const xm = Math.min(prev.w, wd), f = x => prev.th * Math.cos(prev.a) + (prev.w - x) * prev.s - (wd - x) * s; stackY += Math.max(f(0), f(xm)) + .0003; }
    // 書長沿 x、書背朝房間（-z）；左邊是收音機（到 x≈-1.06）、右邊是乾燥花（x≈-.62）；書口那邊的底貼在 stackY
    bk.position.set(-.86 + rnd(-.012, .012), stackY + wd * s, 1.72 + rnd(-.012, .004)); bk.rotation.set(0, -Math.PI / 2 + rnd(-.06, .06), -tilt); S.add(bk);
    prev = { w: wd, th, s, a: tilt };
    reg(bk, bookDef(bk, `works.${i + 1}`, title ? `「${title}」小冊` : '小冊', '翻開', title || wk.title, '', 'credenza'));
  });

  // ---- 相框：正面一張不露臉的照片（12-09 真人照拿掉，暫用風景圖），背面手寫幾行＋一個日子 ----
  const fr = onDesk(-.70, -1.88, .6);   // 轉約 .6 正對坐姿的眼睛
  const frW = .12, frH = .16;
  const frIn = group(fr, 0, frH / 2 + .002, 0); frIn.rotation.x = -.18;
  rbox(frW, frH, .014, .004, M(0xb3814f, { roughness: .5 }), frIn);
  // 照片：CONTENT.frame.photo 有填就用（a/ 裡的檔名），沒填用風景油畫那張；橫的圖裁中間成直幅
  const photoTex = (flipY, aspect) => { const nm = filled(C.frame.photo) && G.hasImg(C.frame.photo) ? C.frame.photo : 'art-landscape.webp', t = G.tex(nm), im = G.IMG[nm];
    const r = Math.min(1, aspect / ((im && im.width / im.height) || 1)); t.flipY = flipY; t.repeat.set(r, 1); t.offset.set((1 - r) / 2, 0); t.needsUpdate = true; return t; };
  plane(frW - .022, frH - .022, M(0xffffff, { map: photoTex(true, (frW - .022) / (frH - .022)), roughness: .5 }), frIn, 0, 0, .0075);
  const frBack = G.texFrom(canvas(382, 644, (g, w, h) => { g.drawImage(G.IMG['fr-back.webp'], 0, 0, w, h); g.save(); g.fillStyle = '#3b3128'; g.font = `700 28px ${FONT.hand}`; g.fillText(`${OWNER.nick}・${OWNER.name}`, 70, 150); g.font = `22px ${FONT.hand}`; let y = 200; (C.frame.back || []).forEach(l => { y = text(g, l, 70, y, 250, 34, { max: 3 }) + 4; }); g.fillText(C.frame.day || '', 70, Math.max(y + 30, 470)); g.restore(); }));
  const backP = plane(frW - .01, frH - .01, M(0xffffff, { map: frBack, roughness: .8 }), frIn, 0, 0, -.0075); backP.rotation.y = Math.PI;
  const strut = box(.02, .13, .006, M(0x8a6a4a), fr, 0, .065, -.03); strut.rotation.x = .35;
  W.frame = { flip: 0, target: 0, inner: frIn };
  // frame.glb 的 Photo：UV 是 glTF 方向（貼圖不翻 flipY=false）；照片裁成 .74 直幅
  G.node(fr, 'frame', n => { if (n.Inner) W.frame.inner = n.Inner; if (n.Photo) { n.Photo.material = M(0xffffff, { map: photoTex(false, .74), roughness: .5 }); } if (n.Back) n.Back.material = backP.material; });
  reg(fr, { id: 'frame', zone: 'desk', drawn: 1, name: '相框', verb: '拿起', kind: 'inspect', inspect: { d: .38, s: 1.3 },
    card: () => ({ t: '相框', sub: '背面手寫', body: `<p class="hand">${esc(OWNER.nick)}・${esc(OWNER.name)}</p>` + (C.frame.back || []).map(l => `<p class="hand">${esc(l)}</p>`).join('') + `<p class="hand">${esc(C.frame.day)}</p>` }),
    alt: { label: '翻面', key: 'F', run() { W.frame.target = W.frame.target ? 0 : 1; AU.play('paper', P(fr)); } }, onPut() { W.frame.target = 0; } });
  W.anim.push(dt => { const f = W.frame; f.flip += (f.target - f.flip) * Math.min(1, dt * 6); f.inner.rotation.y = f.flip * Math.PI; });

  // ---- 報紙：頭版＝最近在忙的一件事，內頁三則＝做過的事；天氣欄跟著窗外（選單換天氣就重畫） ----
  // 底圖 np-page.webp 左下（醫療儀器）、右下（手機畫面）兩格用同一張底圖的空白紙蓋掉，改放填字遊戲和杯印；白板圖是中性的，留著當頭版插圖
  const NP = C.newspaper || {}, WXTXT = { sunny: '晴，午後偶有雲。', cloudy: '多雲，傍晚轉陰。', overcast: '陰，濕度偏高。', rain: '有雨，出門帶傘。', storm: '雷雨，午後尤其明顯。', fog: '晨間有霧，視線不佳。', windy: '風大，留意門窗。' };
  const npWx = () => { const st = G.envState ? G.envState() : null, k = (st && st.kind) || (G.WEATHER && G.WEATHER.now) || 'sunny'; return { k, label: (G.ENV_LABEL && G.ENV_LABEL.weather[k]) || '晴', line: WXTXT[k] || '' }; };
  const npC = canvas(1024, 1360);
  const fillerCol = (g, x, y0, y1, cw) => { g.fillStyle = 'rgba(60,50,40,.28)'; for (let y = y0; y < y1; y += 15) g.fillRect(x, y, cw * (y % 4 ? .92 + Math.random() * .08 : .55), 5); };
  const drawNews = () => {
    const g = npC.getContext('2d'), w = 1024, h = 1360, im = G.IMG['np-page.webp'];
    g.clearRect(0, 0, w, h); g.drawImage(im, 0, 0, w, h);
    const sx = im.width / w, sy = im.height / h, patch = (x, y, pw, ph) => { g.drawImage(im, 645 * sx, 300 * sy, 160 * sx, 300 * sy, x, y, pw, ph); };
    patch(30, 1034, 268, 296); patch(818, 1028, 188, 302);
    g.strokeStyle = 'rgba(42,38,34,.55)'; g.lineWidth = 1.5; g.strokeRect(36, 1040, 256, 284);
    // 報頭
    g.fillStyle = '#2a2622'; g.textAlign = 'center'; g.font = `900 92px ${FONT.serif}`; g.fillText(NP.mast || '', w / 2, 150);
    const d = new Date(); g.font = `20px ${FONT.serif}`; g.fillStyle = '#5a5047'; g.fillText(`${d.getFullYear()} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日`, w / 2, 222); g.textAlign = 'left';
    // 頭版標題（白板插圖下面）與內文（中間兩欄）
    const L = NP.lead || {};
    g.fillStyle = '#2a2622'; g.font = `900 34px ${FONT.serif}`; text(g, L.title || '', 44, 702, 560, 40, { max: 2 });
    g.font = `21px ${FONT.serif}`; g.fillStyle = '#3a332c';
    const lines = G.wrap(g, L.body || '', 142); lines.slice(0, 34).forEach((l, i) => g.fillText(l, i < 17 ? 216 : 377, 800 + (i % 17) * 31));
    fillerCol(g, 522, 790, 1320, 96);
    // 右欄：內頁三則
    (NP.items || []).slice(0, 3).forEach((it, i) => { const y0 = 280 + i * 255; g.fillStyle = '#2a2622'; g.font = `900 25px ${FONT.serif}`; let y = text(g, it.title || '', 642, y0, 162, 31, { max: 2 }); g.font = `18px ${FONT.serif}`; g.fillStyle = '#3a332c'; text(g, it.body || '', 642, y + 8, 162, 26, { max: 6 }); });
    // 右邊直框：天氣欄
    const wx = npWx(); g.fillStyle = '#a3362c'; g.font = `700 22px ${FONT.serif}`; g.fillText('天氣', 842, 292);
    g.fillStyle = '#2a2622'; g.font = `900 64px ${FONT.serif}`; g.fillText(wx.label, 842, 380); g.font = `19px ${FONT.serif}`; g.fillStyle = '#3a332c'; text(g, wx.line, 842, 420, 142, 28, { max: 4 });
    fillerCol(g, 842, 540, 1000, 140);
    // 左欄：短訊（印刷字，只當版面）
    fillerCol(g, 44, 778, 1022, 150);
    // 左下：填字遊戲填了一半，有一格是「貘」
    { const X = 54, Y = 1062, CS = 30, ROWS = 8, COLS = 7, black = [[0, 3], [1, 1], [1, 5], [2, 3], [3, 0], [3, 6], [4, 2], [5, 4], [6, 1], [6, 5], [7, 3]], fillIn = { '0,0': '貘', '0,1': '睡', '2,0': '鐘', '4,4': '雨', '5,1': '燈' };
      g.strokeStyle = '#2a2622'; g.lineWidth = 1.5;
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { const x = X + c * CS, y = Y + r * CS; if (black.some(([a, b]) => a === r && b === c)) { g.fillStyle = '#2a2622'; g.fillRect(x, y, CS, CS); } else g.strokeRect(x, y, CS, CS); const ch = fillIn[`${r},${c}`]; if (ch) { g.fillStyle = '#3b3128'; g.font = `22px ${FONT.hand}`; g.fillText(ch, x + 4, y + 23); } }
      g.fillStyle = '#5a5047'; g.font = `16px ${FONT.serif}`; g.fillText('填字', X, Y - 6); }   // 放格子上方（放右邊會超出框線 12px）
    // 中下框：小廣告
    g.fillStyle = '#2a2622'; g.font = `700 20px ${FONT.serif}`; g.fillText('小廣告', 656, 1094); g.font = `19px ${FONT.serif}`; text(g, NP.ad || '', 656, 1132, 134, 28, { max: 6 });
    // 右下角：一圈杯印（對到馬克杯）
    g.strokeStyle = 'rgba(120,70,30,.32)'; g.lineWidth = 7; g.beginPath(); g.arc(905, 1180, 62, .3, 6.0); g.stroke(); g.lineWidth = 2; g.strokeStyle = 'rgba(120,70,30,.2)'; g.beginPath(); g.arc(905, 1180, 70, 1.2, 4.4); g.stroke();
  };
  drawNews();
  // 對折的報紙：上半張以中線為軸
  const np = onDesk(-.18, -1.39, -.12);   // 12-09：前緣約 -1.17 不出桌緣；跟資料夾隔約 6 公分、跟打字機右緣隔約 5 公分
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
  reg(np, { id: 'newspaper', zone: 'desk', drawn: 1, name: '報紙', verb: '拿起', kind: 'inspect', inspect: { d: .5, s: 1, face: 1 },
    card: () => { const L = NP.lead || {}, wx = npWx(); return { t: NP.mast || '報紙', sub: '', body: `<p class="q">${esc(L.title)}</p>${ps(L.body)}` + (NP.items || []).map(it => `<p class="q">${esc(it.title)}</p>${ps(it.body)}`).join('') + `<p class="tag">天氣　${esc(wx.label)}。${esc(wx.line)}</p><p class="tag">小廣告　${esc(NP.ad)}</p>` }; },
    onInspect() { W.np.target = 0; AU.play('paper', P(np)); }, onPut() { W.np.target = 1; }, alt: { label: '摺起來', key: 'F', run() { W.np.target = W.np.target ? 0 : 1; AU.play('paper', P(np)); } } });
  // 天氣欄跟著窗外：每 1.5 秒看一次，變了才重畫
  { let wk = npWx().k, acc = 0; W.anim.push(dt => { acc += dt; if (acc < 1.5) return; acc = 0; const k = npWx().k; if (k === wk) return; wk = k; drawNews(); [npBot, npTopF].forEach(m => { m.material.map.needsUpdate = true; }); }); }

  // ---- 資料夾（自我介紹，可翻頁） ----
  // 12-09：封面原本是「畫了一本筆記本／活頁夾」的插圖貼在盒子上，看起來像兩本疊在一起穿模 → 改成真的材質：
  // 底色＋紙纖維（paper.webp）當紋理、皮革加細顆粒、四邊與角磨亮或壓暗
  const realCover = (w, h, base, o = {}) => canvas(w, h, g => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    if (G.IMG['paper.webp']) { g.save(); g.globalCompositeOperation = 'multiply'; g.globalAlpha = o.grain ?? .55; g.drawImage(G.IMG['paper.webp'], 0, 0, w, h); g.restore(); }
    if (o.pebble) for (let i = 0; i < w * h / 9; i++) { const v = Math.random(); g.fillStyle = v < .5 ? `rgba(0,0,0,${.05 + v * .12})` : `rgba(255,235,210,${(v - .5) * .07})`; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 1.6, 1 + Math.random() * 1.6); }
    const vg = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .35, w / 2, h / 2, Math.hypot(w, h) * .55); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, `rgba(0,0,0,${o.vig ?? .28})`); g.fillStyle = vg; g.fillRect(0, 0, w, h);
    g.strokeStyle = o.edge || 'rgba(255,240,220,.14)'; g.lineWidth = 3; g.strokeRect(1.5, 1.5, w - 3, h - 3);                       // 邊緣磨白
    [[0, 0], [w, 0], [0, h], [w, h]].forEach(([x, y]) => { const r = g.createRadialGradient(x, y, 0, x, y, 26); r.addColorStop(0, o.edge || 'rgba(255,240,220,.22)'); r.addColorStop(1, 'rgba(255,240,220,0)'); g.fillStyle = r; g.fillRect(x - 26, y - 26, 52, 52); });
    if (o.draw) o.draw(g, w, h);
  });
  const pfCover = realCover(400, 632, '#3b2a21', { pebble: 1, grain: .35, vig: .35, draw: g => {
    g.setLineDash([7, 5]); g.strokeStyle = 'rgba(190,160,120,.55)'; g.lineWidth = 2; g.strokeRect(16, 16, 368, 600); g.setLineDash([]);   // 車線
    g.font = `600 30px ${FONT.serif}`; g.textAlign = 'center'; g.fillStyle = 'rgba(0,0,0,.45)'; g.fillText(OWNER.nick.toUpperCase(), 200, 141); g.fillStyle = 'rgba(205,170,110,.55)'; g.fillText(OWNER.nick.toUpperCase(), 200, 139);   // 燙金壓字
  } });
  // 12-09：資料夾 6 頁照 CONTENT.folder（我是誰、做事的順序、開工前會問的事、在意的事、卡住的時候、工作以外）
  const pf = G.makeBook({ w: .21, h: .3, th: .028, ct: .005, color: '#3a2e26', coverCanvas: pfCover, pages: (C.folder || []).map(folderPage), paper: '#f7f1e3' });
  pf.position.set(.13 - .105, TOPY + .0005, -1.62); pf.rotation.y = -.1; S.add(pf);
  reg(pf, bookDef(pf, 'folder', '資料夾', '翻開', '資料夾', '', 'desk'));

  // ---- 筆記本：攤開那頁是手寫待辦（12-09 從「書架目錄」改；位置往前讓開檯燈座） ----
  // 牛皮紙板封面＋貼一張紙標籤（標籤有一點影子，像真的貼上去）
  const nbCover = realCover(412, 606, '#857058', { grain: .7, vig: .22, draw: g => {
    g.save(); g.shadowColor = 'rgba(0,0,0,.3)'; g.shadowBlur = 5; g.shadowOffsetY = 2; g.fillStyle = '#efe4cc'; g.fillRect(110, 250, 200, 70); g.restore();
    g.save(); g.beginPath(); g.rect(110, 250, 200, 70); g.clip(); g.translate(110, 250); G.paperFill(g, 200, 70, '#efe4cc'); g.restore();
    g.fillStyle = '#3b3128'; g.font = `700 40px ${FONT.hand}`; g.textAlign = 'center'; g.fillText('待辦', 210, 298);
  } });
  const todoDraw = (g, w, h) => { let y = 110; g.font = `30px ${FONT.hand}`; (C.todo || []).forEach(it => {
    g.fillStyle = '#3b3128'; g.strokeStyle = '#3b3128'; g.lineWidth = 2; g.strokeRect(56, y - 24, 24, 24); if (it.x) { g.beginPath(); g.moveTo(60, y - 12); g.lineTo(67, y - 4); g.lineTo(80, y - 28); g.stroke(); }
    const ls = G.wrap(g, it.t, w - 150); ls.slice(0, 2).forEach((l, i) => { g.fillText(l, 96, y + i * 40); if (it.x) { const lw = g.measureText(l).width; g.strokeStyle = 'rgba(59,49,40,.8)'; g.beginPath(); g.moveTo(92, y + i * 40 - 10); g.lineTo(100 + lw, y + i * 40 - 12); g.stroke(); } });
    y += Math.min(2, ls.length) * 40 + 26; }); };
  const nbPages = [{ draw: todoDraw, html: '<ul class="todo">' + (C.todo || []).map(it => `<li${it.x ? ' class="x"' : ''}>${it.x ? '☑' : '☐'} ${esc(it.t)}</li>`).join('') + '</ul>' }, { html: '' }];
  const nb = G.makeBook({ w: .2, h: .28, th: .02, ct: .003, color: '#6e5a4c', coverCanvas: nbCover, pages: nbPages, spiral: 1, paper: '#f7f2e6' });
  nb.position.set(.45, TOPY + .0005, -1.52); nb.rotation.y = -.12; S.add(nb);
  reg(nb, bookDef(nb, 'notebook', '筆記本', '翻開', '筆記本', '', 'desk'));
  // 郵票冊 12-09 移到書架 .45 層、地球儀旁（見書架段）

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
  const pcBack = G.texFrom(canvas(720, 462, (g, w, h) => { g.drawImage(G.IMG['postcard-back.webp'], 0, 0, w, h); g.fillStyle = '#2f2a25'; g.font = `30px ${FONT.hand}`; let y = text(g, C.postcard || '', 40, 120, 300, 50, { max: 4 }); if (C.postcardContact) { g.font = `24px ${FONT.hand}`; text(g, C.postcardContact, 40, y + 10, 300, 36, { max: 2 }); } g.font = `26px ${FONT.hand}`; g.fillText(`— ${OWNER.nick}`, 220, 400); }));
  const pc = group(card, 0, 0, 0);
  const pcF = plane(.17, .109, M(0xffffff, { map: G.tex('postcard-front.webp'), roughness: .8, side: T.FrontSide }), pc); pcF.rotation.x = -Math.PI / 2;
  const pcB = plane(.17, .109, M(0xffffff, { map: pcBack, roughness: .8 }), pc); pcB.rotation.set(Math.PI / 2, 0, Math.PI);
  pc.visible = false;
  W.env = { open: 0, target: 0, flip: 0, ftarget: 0, flap: flapM };
  card.userData.keep = true;
  G.node(ev, 'envelope', n => { if (n.Flap) { W.env.flap = n.Flap; W.env.flapBase = n.Flap.rotation.x; } });
  // 明信片背面是寫給來的人的話（CONTENT.postcard）
  // 12-09 晚 使用者：「信一開始就不在信封裡」→ 拿起來是封好的信封；F 第一下拆開、明信片從開口露出一截，第二下抽出來翻到背面讀，再按收回去
  const pcCard = () => ({ t: '明信片', sub: '背面', body: `<p class="hand">${esc(C.postcard)}</p>` + (C.postcardContact ? `<p class="hand">${esc(C.postcardContact)}</p>` : '') + `<p class="hand">— ${esc(OWNER.nick)}</p>` });
  const evDef = reg(ev, { id: 'envelope', zone: 'desk', drawn: 1, name: '信封', verb: '拿起', kind: 'inspect', inspect: { d: .4, s: 1.35, face: 1 },
    card: () => W.env.ftarget ? pcCard() : null,
    onInspect() { AU.play('paper', P(ev)); }, onPut() { W.env.target = 0; W.env.ftarget = 0; },
    alt: { label: '拆開／抽出', key: 'F', run() { const e = W.env; if (!e.target) { e.target = 1; e.opened = 1; } else { e.ftarget = e.ftarget ? 0 : 1; if (e.ftarget && G.readShow) G.readShow(evDef); } AU.play('paper', P(ev)); } } }).userData.def;
  W.anim.push(dt => { const e = W.env; e.open += (e.target - e.open) * Math.min(1, dt * 4); e.flip += (e.ftarget - e.flip) * Math.min(1, dt * 5);
    const fo = Math.min(1, e.open * 1.6) * Math.PI * .95; e.flap.rotation.x = e.flapBase != null ? e.flapBase - fo : Math.PI / 2 - fo; seal.visible = e.open < .2;
    // 明信片夾在信封裡，拆開後從開口滑出一截；抽出來才抬高、翻到背面
    // 信封模型很薄、蓋不住卡片 → 用一個裁切平面（信封開口那條邊）把還在信封裡的那段切掉，只看得到露出開口的部分；抽出來後就不切
    pc.visible = e.open > .3; const o = Math.max(0, (e.open - .4) / .6), f = e.flip; pc.position.set(0, -.001 + f * .034, -(o * .055 + f * .1)); pc.rotation.set(0, 0, f * Math.PI);
    if (pc.visible) { ev.updateMatrixWorld(); const n = evN.set(0, 0, -1).transformDirection(ev.matrixWorld); if (f > .35) clipP.set(n, 1e3); else clipP.setFromNormalAndCoplanarPoint(n, ev.localToWorld(evE.set(0, 0, -.06))); } });
  const clipP = new T.Plane(), evN = new T.Vector3(), evE = new T.Vector3(); pcF.material.clippingPlanes = pcB.material.clippingPlanes = [clipP]; G.R.localClippingEnabled = true;
  G.recenter(ev);

  // ---- 便利貼 3 張（12-09 重擺）：A 筆電上蓋正面右上角（一半在邊框、一半懸出去）、B 貘窩上方的牆、C 時鐘左邊 ----
  // 原本桌面那張會被報紙蓋住 → 刪掉、內容併進筆記本；原本貼在上蓋背面、窗洞裡、絲絨簾後面的都點不到或沒有牆
  const notes = C.notes || {};
  [['sticky.a', notes.laptop, 'laptop', 'desk'], ['sticky.b', notes.tapir, [-1.55, 1.35, -RZ + .005], 'tapir'], ['sticky.c', notes.clock, [1.29, 1.80, -RZ + .005], 'window']].forEach(([id, t, at, zone]) => {
    const sc = canvas(300, 296, (g, w, h) => { g.drawImage(G.IMG['ui-sticky.webp'], 0, 0, w, h); g.fillStyle = '#3b3128'; g.font = `27px ${FONT.hand}`; text(g, t || '', 28, 70, 244, 38, { max: 5 });
      if (id === 'sticky.b') { g.strokeStyle = '#3b3128'; g.lineWidth = 2.5; g.beginPath(); g.ellipse(228, 248, 30, 16, 0, 0, 7); g.moveTo(258, 246); g.quadraticCurveTo(276, 250, 274, 264); g.stroke(); g.fillStyle = '#3b3128'; g.fillRect(236, 236, 3, 3); } });   // 角落畫一隻小貘
    const s = group(S);
    const m = plane(.075, .074, M(0xffffff, { map: G.texFrom(sc), roughness: .9, side: T.DoubleSide, transparent: true, alphaTest: .3 }), s); m.castShadow = true;
    if (at === 'laptop') { lid.add(s); s.position.set(.15, .19, .0045); s.rotation.z = -.08; s.scale.setScalar(.05 / .075); W.lpSticky = s; }   // 上蓋邊框只有約 1.3 公分，縮成 5 公分
    else { s.position.set(at[0], at[1], at[2]); s.rotation.z = id === 'sticky.c' ? .05 : -.06; }
    reg(s, { id, zone, drawn: 1, name: '便利貼', verb: '拿起', kind: 'inspect', inspect: { d: .28, s: at === 'laptop' ? 2.2 : 1.5 }, card: () => ({ t: '便利貼', sub: '', body: `<p class="hand">${esc(t)}</p>` }), onInspect: () => AU.play('paper', null) });
  });

  // ---- 鉛筆 + 筆筒 ----
  const pencilM = [0x2f4a3a, 0xb98a3a, 0x3c5a7a, 0x7a3b33].map(c => M(c, { roughness: .5 })), woodTip = M(0xd9b083, { roughness: .8 }), lead = M(0x2a2622);
  const makePencil = (p, col) => { const g = group(p); cyl(.0045, .0045, .16, col, g, 0, 0, 0, 6); cyl(.0045, .0005, .022, woodTip, g, 0, .091, 0, 6); cyl(.0012, .0003, .006, lead, g, 0, .104, 0, 6); cyl(.0048, .0048, .012, brass, g, 0, -.083, 0, 10); cyl(.0046, .0046, .01, M(0xe58f8f), g, 0, -.094, 0, 10); return g; };
  const cup = G.node(onDesk(.10, -1.93), 'pencil_cup');   // 12-09：筆電右緣和檯燈座左緣之間
  cyl(.036, .032, .1, M(0x8fa8b4, { roughness: .3, metalness: .1, transparent: true, opacity: .55 }), cup, 0, .05, 0);
  for (let i = 0; i < 4; i++) { const pp = makePencil(cup, pencilM[i]); pp.position.set(Math.cos(i * 1.6) * .015, .1, Math.sin(i * 1.6) * .015); pp.rotation.set(Math.sin(i * 2) * .18, 0, Math.cos(i * 2) * .18); }
  reg(cup, { id: 'pencilcup', zone: 'desk', name: '筆筒', verb: '拿起', kind: 'inspect', inspect: { d: .38, s: 1.3 } });
  G.recenter(cup);
  // 12-09 使用者：鉛筆要成群一組、不要一支支分開看 → 並排放成一組，整組拿起來看。筆桿上刻的字在 CONTENT.pencils；紅的削得最短
  const PENCILS = C.pencils || [];
  const pset = group(S, .08, TOPY + .0046, -1.33); pset.rotation.y = .32;
  PENCILS.forEach((_, i) => { const pp = makePencil(pset, pencilM[i + 1]); pp.rotation.set(0, 0, Math.PI / 2); pp.position.set((i - 1) * .012 + [0, .018, -.011][i], 0, (i - 1) * .0094); if (i === 2) { pp.scale.y = .72; pp.position.x += .02; } });
  reg(pset, { id: 'pencils', zone: 'desk', name: '鉛筆', verb: '拿起', kind: 'inspect', inspect: { d: .32, s: 1.3, rz: .6 }, card: () => ({ t: '鉛筆', sub: '筆桿上刻的字', body: PENCILS.map(([nm, d]) => `<p class="q">${esc(nm)}</p><p>${esc(d)}</p>`).join('') }) });
  G.recenter(pset);

  // ---- 馬克杯：右手邊，坐著拿得到、熱氣看得到。只摸，不喝（那是主人的咖啡） ----
  const mug = onDesk(.24, -1.50);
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
  const ink = G.node(onDesk(.69, -1.27), 'ink_pad');
  cyl(.04, .04, .018, M(0x8a8f96, { metalness: .6, roughness: .35 }), ink, 0, .009, 0);
  cyl(.034, .034, .002, M(0xa3362c, { roughness: .9 }), ink, 0, .019, 0);
  reg(ink, { id: 'inkpad', zone: 'desk', name: '印台', verb: '拿起', kind: 'inspect', inspect: { d: .3, s: 1.6 } });
  const stp = G.node(onDesk(.6, -1.24), 'stamp');
  cyl(.016, .022, .02, M(0x6b4a33), stp, 0, .01, 0); cyl(.012, .014, .05, M(0x8a5a3a, { roughness: .5 }), stp, 0, .045, 0); ball(.018, M(0x8a5a3a, { roughness: .5 }), stp, 0, .075, 0);
  const stampTex = G.tex('stamp-tapir.webp'); const decalM = new T.MeshBasicMaterial({ map: stampTex, transparent: true, opacity: .8, color: 0xd9776a, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  // 12-09：蓋章卡（一疊小卡，最上面一張）：印子只蓋在卡上 3×3 的格位、掛在卡片底下（拿起卡片會跟著走）；蓋滿 9 個換一張新的
  const sCard = onDesk(.32, -1.30, .1);
  const scM = M(0xf6efe2, { roughness: .9 });
  plane(.12, .08, M(0xeee6d6, { roughness: .9 }), sCard, .002, .0003, .002).rotation.x = -Math.PI / 2;   // 底下那張
  plane(.12, .08, scM, sCard, 0, .0007, 0).rotation.x = -Math.PI / 2;
  reg(sCard, { id: 'stampcard', zone: 'desk', name: '蓋章卡', verb: '拿起', kind: 'inspect', inspect: { d: .3, s: 1.6, face: 1 } });
  W.decals = [];
  W.stamp = { t: -1 };
  reg(stp, { id: 'stamp', zone: 'desk', name: '印章', verb: '蓋一個', kind: 'use', use() {
    if (W.stamp.t >= 0 || sCard.parent !== S) return;   // 卡片拿在手上時不蓋
    if (W.decals.length >= 9) { W.decals.forEach(d => sCard.remove(d)); W.decals = []; AU.play('paper', P(sCard)); }   // 換一張新的
    const i = W.decals.length, slot = new T.Vector3(((i % 3) - 1) * .038 + rnd(-.003, .003), 0, (((i / 3) | 0) - 1) * .025 + rnd(-.002, .002));
    const wp = sCard.localToWorld(slot.clone()); W.stamp.t = 0; W.stamp.at = [wp.x, wp.z]; W.stamp.slot = slot; } });
  W.anim.push(dt => {
    const s = W.stamp; if (s.t < 0) return; s.t += dt;
    const k = s.t; const home = [.6, -1.24], tgt = s.at;
    const go = Math.min(1, k / .35), back = Math.max(0, Math.min(1, (k - .7) / .35));
    const x = home[0] + (tgt[0] - home[0]) * (go - back), z = home[1] + (tgt[1] - home[1]) * (go - back);
    const y = TOPY + Math.sin(Math.min(1, k / .35) * Math.PI) * .08 * (1 - back) + (k > .35 && k < .7 ? Math.max(0, .03 - (k - .35) * .3) : 0) + Math.sin(back * Math.PI) * .06;
    stp.position.set(x, y, z);
    if (k > .45 && !s.done) { s.done = 1; AU.play('stamp', [x, TOPY, z]); const d = plane(.034, .024, decalM, sCard, s.slot.x, .0012 + W.decals.length * .00005, s.slot.z); d.rotation.x = -Math.PI / 2; d.rotation.z = rnd(-.25, .25); W.decals.push(d); G.say(W.decals.length >= 9 ? 'stampFull' : 'stamp', { once: W.decals.length < 9 }); }
    if (k > 1.1) { s.t = -1; s.done = 0; stp.position.set(home[0], TOPY, home[1]); }
  });

  // ---- 收音機（窗台；12-09 晚 使用者：收音機不要搬，放回窗台 → 捲簾拿掉，遮光改成絲絨簾本身可以拉上） ----
  const RDP = [.42, WY1, -RZ + .07];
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
  W.radio = { i: -1, dialM, knobs };
  G.node(rd, 'radio', n => { if (n.Dial && n.Dial.isMesh) n.Dial.material = dialM; if (n.Knob) W.radio.knobs = [n.Knob]; });
  reg(rd, { id: 'radio', zone: 'window', name: '收音機', verb: () => W.radio.i < 0 ? '打開' : (W.radio.i < AU.STATIONS.length - 1 ? '轉台' : '關掉'), kind: 'use', use() {
    const r = W.radio; r.i = r.i + 1 >= AU.STATIONS.length ? -1 : r.i + 1; AU.radio(r.i); AU.play('click', AU.radio.pos);
    dialM.emissive.set(r.i < 0 ? 0x000000 : 0xffb050); dialM.emissiveIntensity = .8; r.knobs[0].rotation.y += 1.2; if (r.i === 0) G.say('radioOn');
    G.toast(r.i < 0 ? '收音機關了。' : '♪ ' + AU.STATIONS[r.i].name); } });

  // ---- 馬來貘 ----
  const bed = G.node(group(S, -1.45, 0, -1.5), 'petbed');   // 貘的窩（模型另外一件）
  const tp = G.node(group(S, -1.45, .112, -1.5, -.9), 'tapir'); tp.scale.set(1.72, 1.72, 1.95);   // 12-09 晚 使用者：貘太瘦小、坐墊大它好多 → 放大、加寬 // 書桌左邊的角落（原本在書架前會擋路）
  const cushM = M(0xc96f52, { roughness: 1 });
  G.col(-1.84, -1.9, -1.06, -1.12);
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
    a.zzz.position.set(.12 + zl * .04, .1 + zl * .12, 0); a.zzz.material.opacity = Math.sin(zl * Math.PI) * zv;
  });

  /* ================= 軟木板（經歷，左牆） ================= */
  const cb = G.node(group(S, -RX + .02, 1.52, -1.0, Math.PI / 2), 'corkboard');
  const cbW = 1.3, cbH = cbW * 428 / 1101;
  // 12-09：寫實軟木塞（a/cork-real.webp，1 px = 1 mm，程式產生）＋深色木框；舊的卡通圖 cork-board.webp 不再用
  const corkT = G.tex('cork-real.webp'), fw = .03, fd = .024;
  plane(cbW - fw * 2 + .004, cbH - fw * 2 + .004, M(0xffffff, { map: corkT, bumpMap: corkT, bumpScale: .0015, roughness: .95 }), cb, 0, 0, .012).receiveShadow = true;
  const cbFrameM = M(0xffffff, { map: woodTex, color: 0x6b4a34, roughness: .55 });
  [[0, cbH / 2 - fw / 2, cbW, fw], [0, -cbH / 2 + fw / 2, cbW, fw], [-cbW / 2 + fw / 2, 0, fw, cbH - fw * 2], [cbW / 2 - fw / 2, 0, fw, cbH - fw * 2]]
    .forEach(([x, y, w, h]) => { box(w, h, fd, cbFrameM, cb, x, y, fd / 2 - .002).castShadow = true; });
  box(cbW - .06, cbH - .08, .02, M(0x3d2317, { roughness: .5 }), cb, 0, 0, 0);
  const cardPos = [[-.44, -.03, .06], [-.15, -.06, -.04], [.14, -.04, .05], [.44, -.05, -.06]];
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
    const tint = c2 => { if (!cd.yellowed) return; c2.save(); c2.globalCompositeOperation = 'multiply'; c2.fillStyle = 'rgba(228,196,120,.55)'; c2.fillRect(0, 0, 300, 420); c2.restore(); };
    const cc = canvas(300, 420, (g, w, h) => { g.drawImage(G.IMG['ui-pinnote.webp'], 0, 0, w, h); tint(g); g.fillStyle = '#2a2622'; g.font = `700 26px ${FONT.hand}`; text(g, cd.title || '', 34, 110, 236, 32, { max: 2 }); drawCardArt(g, cd); });
    const cbk = canvas(300, 420, (g, w, h) => { g.drawImage(G.IMG['ui-pinnote.webp'], 0, 0, w, h); tint(g); g.fillStyle = '#3b3128'; g.font = `24px ${FONT.hand}`; text(g, cd.back || '', 34, 110, 236, 34, { max: 8 }); });
    const c = group(cb, cardPos[i][0], cardPos[i][1], .03); c.rotation.z = cardPos[i][2];
    const ci = group(c);
    plane(.19, .266, M(0xffffff, { map: G.texFrom(cc), roughness: .9, transparent: true, alphaTest: .3 }), ci).castShadow = true;
    plane(.19, .266, M(0xffffff, { map: G.texFrom(cbk), roughness: .9, transparent: true, alphaTest: .3 }), ci, 0, 0, -.0005).rotation.y = Math.PI;
    ball(.008, M(PIN[cd.pin] || PIN.red, { roughness: .4 }), c, 0, .115, .004);
    const fl = flipper(ci);
    reg(c, { id: cd.id, zone: 'cork', drawn: 1, name: '便條', verb: '拿下來', kind: 'inspect', inspect: { d: .38, s: 1.05 },
      card: () => ({ t: '便條', sub: '', body: `<p class="q">${esc(cd.title)}</p>` + (cd.wire ? `<p class="tag">${esc(cd.wire)}</p>` : '') + `<p class="tag">背面</p><p class="hand">${esc(cd.back)}</p>` }),
      alt: { label: '翻面', key: 'F', run() { fl.t = fl.t ? 0 : 1; AU.play('paper', null); } }, onInspect: () => AU.play('paper', null), onPut() { fl.t = 0; } });
    W.cards.push(c);
  });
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
  G.node(clk, 'clock', n => { if (n.HourHand) W.clock.h = n.HourHand; if (n.MinuteHand) W.clock.m = n.MinuteHand; if (n.SecondHand) W.clock.s = n.SecondHand; });
  // 時鐘讀 G.clockNow()：窗外選了夜晚，鐘就不會停在下午；另外照 CONTENT.clockFast 走快幾分鐘（便利貼 C）
  W.anim.push(() => { const d = G.clockNow(), s = d.getSeconds() + d.getMilliseconds() / 1000, m = d.getMinutes() + s / 60, h = (d.getHours() % 12) + m / 60, c = W.clock; c.s.rotation.z = -s / 60 * Math.PI * 2; c.m.rotation.z = -m / 60 * Math.PI * 2; c.h.rotation.z = -h / 12 * Math.PI * 2; });
  reg(clk, { id: 'clock', zone: 'window', name: '時鐘', verb: '看時間', kind: 'use', use() { AU.play('chime', [1.52, 1.98, -1.95]); G.toast(`鐘上 ${hhmm(G.clockNow())}`); } });

  /* ================= 盆栽 ================= */
  reg(G.node(group(S, 1.62, 0, -1.62), 'sidetable'), { id: 'sidetable', zone: 'window', name: '邊桌', verb: '檢視', kind: 'view' });   // 角落邊桌（模型），盆栽放上面；只能檢視
  // 字紙簍：每撿一團，輪流攤開一句明信片那段話寫壞的版本（CONTENT.drafts）
  { let di = 0; reg(G.node(group(S, 1.05, 0, -1.72), 'wastebin'), { id: 'wastebin', zone: 'window', name: '字紙簍', verb: '撿一團來看', kind: 'use', use() { AU.play('paper', [1.05, .3, -1.72]); const ds = (C.drafts || []).filter(Boolean); if (!ds.length) return; G.sayText(`攤開來：「${ds[di++ % ds.length]}」整句劃掉了。`); } }); }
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
  reg(plant, { id: 'plant', zone: 'window', name: '盆栽', verb: '澆水', kind: 'use', use() { W.plant.wig = 1; W.plant.grow = Math.min(1.25, W.plant.grow + .05); AU.play('pour', [1.72, .4, -1.68]); if (W.plant.grow >= 1.25) G.sayText('土已經很濕了。'); else G.say('plant'); } });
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
  W.skillBooks = [];
  const STAND = new T.Matrix4().makeBasis(new T.Vector3(0, 0, -1), new T.Vector3(-1, 0, 0), new T.Vector3(0, 1, 0));
  const FLAT = new T.Matrix4().makeBasis(new T.Vector3(0, 0, -1), new T.Vector3(0, 1, 0), new T.Vector3(1, 0, 0));   // 橫放：封面朝上、書背朝外、書長沿 x
  const ZAX = new T.Vector3(0, 0, 1), YAX = new T.Vector3(0, 1, 0);
  // 12-09：每層放什麼（由下往上）：.45 常讀的書 6 本＋地球儀＋郵票冊／.81 常讀的書 11 本＋魔術方塊／1.16 常讀的書 11 本＋小畫框／1.50 工作筆記 6 本＋仙人掌
  // 常讀的書固定 28 格（CONTENT.shelfBooks，空字串＝書背的字磨掉了）；工作筆記（CONTENT.caseBooks）書背手寫、貼一段布膠帶，顏色＝對應便條的圖釘
  // 書的樣子（裝訂、顏色、高矮厚薄）用格位當種子，不跟書名走：業主改書名時書架不會整個變樣
  const SB = (C.shelfBooks || []).map(b => typeof b === 'string' ? { t: b } : Object.assign({ t: '' }, b));
  const tapeOf = cbk => { const cd = (C.corkCards || []).find(c => c.id === cbk.pin); return (cd && PIN[cd.pin]) || '#8a7f6a'; };
  let bookNo = 0;
  const shelfRows = [SB.slice(0, 6), SB.slice(6, 17), SB.slice(17, 28), []].map(r => r.map(b => { bookNo++; const key = `書${bookNo}`; return { n: b.t, key, l: 1 + G.bookHash(key) % 3, id: `book.${String(bookNo).padStart(2, '0')}`, b }; }));
  shelfRows[3] = (C.caseBooks || []).map((cbk, i) => ({ n: filled(cbk.spine) ? cbk.spine : '', key: `工作${i}`, l: 1 + i % 3, id: cbk.id, cbk }));
  shelfRows.forEach((list, gi) => {
    const y0 = levels[gi + 1] + .0125; let x = -shW / 2 + .06;
    // 銅牌：釘在層板前緣靠窗那端（不占書的位置）。沒刻字時只能檢視；有層名時 E 才報本數
    const layer = (C.shelfLayers || [])[gi] || '';
    const plateC = canvas(256, 64, (g, w, h) => { g.fillStyle = '#c29a55'; g.fillRect(0, 0, w, h); g.strokeStyle = '#7a5a2a'; g.lineWidth = 4; g.strokeRect(4, 4, w - 8, h - 8); g.fillStyle = '#3b2a12'; g.font = `700 30px ${FONT.serif}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(layer, w / 2, h / 2 + 2); });
    const pl = group(sh, -shW / 2 + .12, levels[gi + 1] - .005, shD / 2 + .004);
    plane(.12, .03, M(0xffffff, { map: G.texFrom(plateC), metalness: .4, roughness: .4 }), pl);
    reg(pl, layer ? { id: `plate.${gi + 1}`, zone: 'shelf', title: layer, name: layer, verb: '看這一層', kind: 'use', use() { G.toast(`${layer}：${list.length} 本`); AU.play('ui'); G.say('shelf', { once: 1 }); } }
      : { id: `plate.${gi + 1}`, zone: 'shelf', title: '', name: '銅牌', verb: '檢視', kind: 'view' });
    // 12-09 晚 審查後：書擠在一起（縫 0～0.5mm）、第一本貼著左側板（第 2 層那本斜靠在側板上）；
    // 一段 3～6 本一起微微斜、一起往前或往後；約四分之一的書往旁邊歪一點靠著鄰居；
    // 第 1 層最後兩本橫放疊著、第 2 層抽出一本精裝 4cm、第 3 層最後一本斜靠；書後面一片暗面（縫裡和書頂後面要黑）
    // 位置都用「轉好以後的 8 個角」算：最左貼齊、最低貼齊層板、最前對齊 → 不穿模、不浮空。種子用層號，每次載入一樣
    const nFlat = gi === 0 ? Math.min(2, list.length - 1) : 0, leanLast = gi === 2 && list.length > 1;
    const styleOf = sk => { const st = skillStyle({ n: sk.key, l: sk.l }); if (sk.cbk) Object.assign(st, { kind: 'paper', color: '#e6dcc4', accent: tapeOf(sk.cbk), label: null }); return st; };
    const R = (s => () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296)(G.bookHash(`層${gi}`) + 7);
    const IN_L = -.416, BACK_Z = -.182, FRONT = shD / 2 - .02;   // 書櫃模型量到的左側板內面、背板內面；書背最前緣（層板前緣約 .10，往內 1 公分）
    const STANDQ = new T.Quaternion().setFromRotationMatrix(STAND), FLATQ = new T.Quaternion().setFromRotationMatrix(FLAT);
    const items = list.map((sk, k) => {
      const st = styleOf(sk), flat = k >= list.length - nFlat;
      const look = G.bookLook({ kind: st.kind, color: st.color, accent: st.accent, label: st.label, title: sk.n, sub: '', w: st.w, h: st.h, th: st.th, spine: flat ? 'flat' : 'stand', ao: !flat, note: !!sk.cbk });
      const bk = G.makeBook({ w: st.w, h: st.h, th: st.th, look, pages: sk.cbk ? casePages(sk.cbk) : shelfPages(sk.b) });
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
    const pull = gi === 1 ? standing.find((it, i) => i >= 2 && i < standing.length - 2 && it.d.kind !== 'paper') : null;
    let cur = IN_L + .0003, prevR = cur, prevH = 0, first = true;
    for (let i = 0; i < standing.length;) {
      const seg = standing.slice(i, i + 3 + Math.floor(R() * 4)); i += seg.length;
      const last = i >= standing.length, keep0 = (last && leanLast) || (first && gi === 1);
      const yaw = keep0 ? 0 : (R() < .5 ? -1 : 1) * (.004 + R() * .01), dz = -.008 + R() * .011;
      let lx = 0;
      seg.forEach((it, j) => {
        let b = 0;
        if (first && j === 0 && gi === 1) b = .1;   // 斜靠在左側板上
        else if (it !== pull && !(last && leanLast && j === seg.length - 1) && R() < .25) b = (R() < .5 ? -1 : 1) * (.005 + R() * .009);
        lx = put(it, new T.Quaternion().setFromAxisAngle(ZAX, b).multiply(STANDQ), lx, y0, FRONT + dz + (R() - .5) * .003, false) + .0001 + R() * .0004;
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
    // 書後面的暗面：書和書之間的縫、書頂後面看進去是黑的（往右 6cm 淡掉，不蓋到擺飾那段的背板）
    if (list.length) {
      const yTop = gi < 3 ? levels[gi + 2] - .0125 : 1.832, dw = endX - IN_L + .06, ht = yTop - y0;
      const dc = canvas(128, 4, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, 0), f = Math.max(.05, 1 - .06 / dw); gr.addColorStop(0, 'rgba(13,10,8,.92)'); gr.addColorStop(f, 'rgba(13,10,8,.92)'); gr.addColorStop(1, 'rgba(13,10,8,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
      const dk = plane(dw, ht, new T.MeshBasicMaterial({ map: G.texFrom(dc), transparent: true, depthWrite: false }), sh, IN_L + dw / 2, y0 + ht / 2, BACK_Z + .003);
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
  const saCover = canvas(320, 500, g => { g.fillStyle = '#6b4a33'; g.fillRect(0, 0, 320, 500); g.strokeStyle = '#c29a55'; g.lineWidth = 6; g.strokeRect(20, 20, 280, 460); g.fillStyle = '#e9d3a3'; g.font = `900 46px ${FONT.serif}`; g.textAlign = 'center'; g.fillText('郵票冊', 160, 230); g.font = `22px ${FONT.serif}`; g.fillText('STAMPS', 160, 270); });
  const sa = G.makeBook({ w: .11, h: .17, th: .014, ct: .003, color: '#6b4a33', coverCanvas: saCover, pages: stampPages() });
  sa.quaternion.setFromRotationMatrix(FLAT); sa.position.set(decoX - .135, levels[1] + .0125, shD / 2 - .015); sh.add(sa);
  reg(sa, bookDef(sa, 'stampbook', '郵票冊', '拿下來', '郵票冊', '', 'shelf'));
  W.anim.push(dt => { W.globe.v *= Math.pow(.4, dt); W.globe.ball.rotation.y += (W.globe.v + .05) * dt; });
  const cube = group(sh, decoX, levels[2] + .0125, 0, .5);
  const cubeC = canvas(192, 192, (g) => { const cs = ['#d24b3a', '#f2c94c', '#3c7a5a', '#3c5a9a', '#f6efe2', '#e58a3a']; for (let i = 0; i < 9; i++) { g.fillStyle = '#1a1a1a'; g.fillRect((i % 3) * 64, ((i / 3) | 0) * 64, 64, 64); g.fillStyle = cs[(Math.random() * 6) | 0]; g.fillRect((i % 3) * 64 + 5, ((i / 3) | 0) * 64 + 5, 54, 54); } });
  const cb3 = rbox(.06, .06, .06, .006, M(0xffffff, { map: G.texFrom(cubeC), roughness: .4 }), cube, 0, .03, 0);
  W.cube = { t: 0, mesh: cb3 };
  G.node(cube, 'rubik_cube', n => { const m = n.Cube || Object.values(n).find(o => o.isMesh); if (m) W.cube.mesh = m; });
  { let n = 0; reg(cube, { id: 'cube', zone: 'shelf', name: '魔術方塊', verb: '轉一下', kind: 'use', use() { W.cube.t = 1; AU.play('key', G.wp(cube)); setTimeout(() => AU.play('key', G.wp(cube)), 120); G.sayText(++n % 10 === 0 ? '還是差一面。' : '還是沒轉回去。'); } }); }
  W.anim.push(dt => { if (W.cube.t > 0) { W.cube.t = Math.max(0, W.cube.t - dt * 2); W.cube.mesh.rotation.y += dt * 9 * W.cube.t; W.cube.mesh.rotation.x += dt * 5 * W.cube.t; } });
  const pf2 = group(sh, decoX, levels[3] + .0125, -.05);
  rbox(.13, .1, .012, .004, M(0x6b4a33), pf2, 0, .05, 0).rotation.x = -.15;
  plane(.115, .074, M(0xffffff, { map: G.tex('postcard-front.webp') }), pf2, 0, .05, .008).rotation.x = -.15;
  reg(pf2, { id: 'smallframe', zone: 'shelf', name: '小畫框', verb: '拿起', kind: 'inspect', inspect: { d: .35, s: 1.5 } });
  G.recenter(pf2);
  const cac = G.node(group(sh, decoX, levels[4] + .0125, 0), 'cactus');
  cyl(.035, .028, .06, M(0xd98a5a, { roughness: .8 }), cac, 0, .03, 0);
  ball(.03, M(0x6a9a5a, { roughness: .8 }), cac, 0, .09, 0, 1, 1.5, 1); ball(.015, M(0x6a9a5a), cac, .028, .1, 0, 1, 1.4, 1);
  ball(.006, M(0xe86a8a), cac, 0, .135, 0);
  reg(cac, { id: 'cactus', zone: 'shelf', name: '仙人掌', verb: '戳一下', kind: 'use', use() { AU.play('squeak', G.wp(cac)); G.sayText('有刺。'); } });

  // 12-09 使用者：房間太空 → 補家具與擺設（Tripo 生成的模型，models.json 有檔才會出現；沒有就是空的群組，不影響）
  // 左牆：扶手椅＋落地燈＋小圓桌（放電話，東西不要都擠在書桌）；前牆（門那面）左段：矮櫃（上面玻璃罩甲蟲標本、乾燥花瓶）、角落大盆栽；門右邊：衣帽架
  // （使用者：有收音機就不要唱盤 → 唱盤拿掉）
  const CRED_TOP = .75;
  const say = t => () => G.sayText(t);
  // 12-09：扶手椅可以坐（座位資料在 game.js SEATS）；衣帽架、小圓桌沒有實際動作 → 只能檢視；電話「拿起話筒」打開讀文字面板的號碼小卡，再按掛上
  const DECOR = {
    armchair: () => ({ id: 'armchair', zone: 'reading', name: '扶手椅', verb: () => G.P && G.P.sit === 'armchair' ? '起身' : '坐下', kind: 'use', use() { G.toggleSit('armchair'); } }),
    floor_lamp: g => { const L = new T.PointLight(0xffcf96, 0, 3.2, 2); L.position.set(0, 1.4, -.15); g.add(L); let on = 0;
      return { id: 'floorlamp', zone: 'reading', name: '落地燈', verb: () => on ? '關燈' : '開燈', kind: 'use', use() { on = !on; L.intensity = on ? 1.1 : 0; AU.play('click', G.wp(g)); G.R.shadowMap.needsUpdate = true; } }; },
    credenza: () => ({ id: 'credenza', zone: 'credenza', name: '矮櫃', verb: '拉開看看', kind: 'use', use() { AU.play('slide', [-.9, .4, 1.7], 1); G.sayText('裡面是一疊舊雜誌和幾捲沒用完的膠帶。'); } }),
    koros_statue: () => ({ id: 'koros', zone: 'credenza', name: 'Koros 像', verb: '檢視', kind: 'view' }),   // 12-09 晚：飽足之神 Koros，半躺舉杯（矮櫃上原本收音機的位置）
    vase: () => ({ id: 'vase', zone: 'credenza', name: '乾燥花', verb: '拿起', kind: 'inspect', inspect: { d: .6, s: 1 } }),
    coat_rack: () => ({ id: 'coatrack', zone: 'door', name: '衣帽架', verb: '檢視', kind: 'view' }),
    floor_plant: () => ({ id: 'floorplant', zone: 'credenza', name: '琴葉榕', verb: '摸摸葉子', kind: 'use', use() { AU.play('rustle', [-1.82, 1, 1.7]); G.sayText('葉子比手掌還大，摸起來有點涼。'); } }),
    reading_table: () => ({ id: 'readingtable', zone: 'reading', name: '小圓桌', verb: '檢視', kind: 'view' }),
    phone: g => ({ id: 'phone', zone: 'reading', name: '轉盤電話', verb: '拿起話筒', kind: 'card',
      card: () => ({ t: '撥號盤中間的小卡', sub: '', body: `<p>${esc(OWNER.name)}　${esc(OWNER.nick)}</p>` + G.phoneHtml() }),
      use() { AU.play('click', G.wp(g)); G.sayText('嘟——。'); }, onLeave() { AU.play('click', G.wp(g)); } }),
  };                                                       // 矮櫃頂面高度（模型量出來再對）
  [['armchair', -1.55, 0, .60, 1.82, [-1.95, .18, -1.12, 1.02]], ['floor_lamp', -1.86, 0, 1.15, 0, [-2.05, 1.0, -1.7, 1.3]],
   ['credenza', -.90, 0, 1.76, Math.PI, [-1.40, 1.50, -.40, 2.0]], ['reading_table', -1.78, 0, -.12, 0, [-2.02, -.36, -1.54, .12]], ['phone', -1.78, .55, -.12, 1.57], ['vase', -.62, CRED_TOP, 1.82, Math.PI], ['koros_statue', -1.16, CRED_TOP, 1.78, Math.PI],
   ['coat_rack', 1.88, 0, 1.58, 3.9, [1.68, 1.38, 2.08, 1.8]], ['floor_plant', -1.82, 0, 1.70, .6, [-2.08, 1.45, -1.58, 2.0]]].forEach(([id, x, y, z, ry, c]) => {
    const g = G.node(group(S, x, y, z, ry), id); if (c) { G.col(c[0], c[1], c[2], c[3]); if (id === 'armchair') W.armCol = G.cols[G.cols.length - 1]; }
    const D = DECOR[id]; if (D) reg(g, D(g));
  });

  // 12-09 使用者：房間太空 → 牆上加畫：前牆一大幅風景油畫（掛在矮櫃上方）、左牆兩張植物版畫（扶手椅上方）
  // 畫框：四根有斜角感的木條（外高內低）＋版畫有米白卡紙襯邊與玻璃反光；油畫直接繃在框裡、有厚度
  const hangArt = (p, x, y, z, ry, img, w, h, o = {}) => {
    const g = group(p, x, y, z, ry), fw = o.fw || .035, fd = o.fd || .03, mat = o.mat || 0;
    // 12-09 晚 使用者：「裱框部分材質也沒處理好」→ 原本是四根素色方塊對接；改成有線腳斷面（外高內低、內側一道凹槽）的木條、四角 45° 斜接，貼木紋（a/frame-wood.webp 灰階，顏色各框自己乘）
    const fwT = G.hasImg('frame-wood.webp') ? G.tex('frame-wood.webp') : null, fwN = G.hasImg('frame-wood-n.webp') ? G.tex('frame-wood-n.webp') : null;
    [fwT, fwN].forEach(t => { if (t) { t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; } }); if (fwN) fwN.encoding = T.LinearEncoding;
    const frM = M(fwT ? new T.Color(o.frame || 0x4a3020).multiplyScalar(1.12).getHex() : (o.frame || 0x4a3020), { map: fwT, normalMap: fwN, roughness: .5 });
    const PROF = [[0, 0], [0, .86], [.07, 1], [.34, 1], [.42, .9], [.5, .93], [.58, .72], [.8, .6], [.86, .5], [1, .46], [1, 0]];   // [離外緣（×fw）, 高度（×fd）]
    const Wo = w / 2 + mat + fw, Ho = h / 2 + mat + fw;
    [[2 * Wo, 0, Ho, 0], [2 * Ho, Wo, 0, -Math.PI / 2], [2 * Wo, 0, -Ho, Math.PI], [2 * Ho, -Wo, 0, Math.PI / 2]].forEach(([Lo, fx, fy, rz], si) => {
      const P3 = [], UV = []; let arc = 0;
      for (let i = 0; i < PROF.length - 1; i++) {
        const [t0, z0] = PROF[i], [t1, z1] = PROF[i + 1], d0 = t0 * fw, d1 = t1 * fw, a0 = arc; arc += Math.hypot(d1 - d0, (z1 - z0) * fd); const a1 = arc;
        const q = [[-Lo / 2 + d0, -d0, z0 * fd, a0], [Lo / 2 - d0, -d0, z0 * fd, a0], [Lo / 2 - d1, -d1, z1 * fd, a1], [-Lo / 2 + d1, -d1, z1 * fd, a1]];
        [0, 2, 1, 0, 3, 2].forEach(k => { P3.push(q[k][0], q[k][1], q[k][2]); UV.push(q[k][0] / .3 + si * .37, q[k][3] / .3 + si * .21); });
      }
      const bg = new T.BufferGeometry(); bg.setAttribute('position', new T.Float32BufferAttribute(P3, 3)); bg.setAttribute('uv', new T.Float32BufferAttribute(UV, 2)); bg.computeVertexNormals();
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
  if (G.hasImg('art-landscape.webp')) regArt(hangArt(S, -.9, 1.62, RZ - .012, Math.PI, 'art-landscape.webp', 1.0, 1.0 * 768 / 1344, { fw: .05, fd: .04, frame: 0x5a3e26, oil: 1 }), 'landscape', '風景油畫', 'credenza');
  // 12-09 晚 使用者：矮櫃上的甲蟲玻璃罩跟牆上標本盒重複、兩張蕨類壓花也重複 → 玻璃罩拿掉、壓花只留一張置中在扶手椅上方
  // 12-09 使用者：要有昆蟲、植物標本 → 左牆兩張改成真的壓花標本台紙（扶手椅上方），右牆（書架與門之間）掛一盒昆蟲標本（深木盒、有玻璃）
  // 12-09 晚 使用者：留正向（橫放）那張壓花、空著的地方補東西 → 扶手椅上方上下兩幅：上面壓花，下面一張 1640 年代荷蘭人畫的福爾摩沙手繪地圖（Nationaal Archief，公有領域）
  if (G.hasImg('herbarium-2.webp')) regArt(hangArt(S, -RX + .012, 1.80, .58, Math.PI / 2, 'herbarium-2.webp', .42, .42 * 591 / 1024, { mat: .035, fw: .025, fd: .025, frame: 0x2b2019 }), 'herbarium', '壓花標本', 'reading');
  if (G.hasImg('art-formosa.webp')) regArt(hangArt(S, -RX + .012, 1.38, .58, Math.PI / 2, 'art-formosa.webp', .46, .46 * 706 / 1024, { mat: .035, fw: .025, fd: .025, frame: 0x2b2019 }), 'art.formosa', '福爾摩沙古地圖', 'reading');
  // 12-09 晚 使用者：「轉個角度直接變平面」→ 標本照片拆開（tools/_insect_split.py）：底紙＋標籤留平面，每隻昆蟲各自一片、
  // 用高度圖隆起（甲蟲背殼圓、腳薄、蝴蝶翅膀平），插在針上離底紙 1～2 公分，真的光會在底紙上投影；蜻蜓翅膀半透明
  const SPEC3D = G.hasImg('specimen-board.webp') && G.hasImg('specimen-atlas.webp') && G.hasImg('specimen-height.webp');
  if (SPEC3D || G.hasImg('specimen-insects.webp')) {
    // 照片裡紙的範圍（去掉照片自己拍進去的木框）：x 28～1185、y 18～640（原圖 1223×653）
    const PX0 = 28, PY0 = 18, PX1 = 1185, PY1 = 640, BW = .7, MPP = BW / (PX1 - PX0), BH = (PY1 - PY0) * MPP;
    const ib = hangArt(S, RX - .012, 1.52, .72, -Math.PI / 2, SPEC3D ? 'specimen-board.webp' : 'specimen-insects.webp', BW, BH, { fw: .04, fd: .075, frame: 0x3a2618, inner: 0x5a3e28 });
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
  const art = G.hasImg('art-celestial.webp') ? hangArt(S, .05, 1.57, RZ - .012, Math.PI, 'art-celestial.webp', .44, .44 * 884 / 1024, { mat: .035, fw: .03, fd: .028, frame: 0x3d2317 }) : group(S, .05, 1.55, RZ - .01, Math.PI);
  reg(art, { id: 'art.celestial', zone: 'tapir', name: '星圖', verb: '檢視', kind: 'view' });
  // 月曆：今天紅圈；CONTENT.calendar.day 那一號每個月都有一個淡淡的鉛筆圈，旁邊一行小字（相框背面的日子對得上）
  const calDay = +(C.calendar && C.calendar.day) || 0, calNote = C.calendar && filled(C.calendar.note) ? C.calendar.note : '';
  const calC = canvas(300, 400, (g, w, h) => { const d = G.now(); G.paperFill(g, w, h); g.fillStyle = '#a3362c'; g.fillRect(0, 0, w, 80); g.fillStyle = '#fff'; g.font = `900 44px ${FONT.serif}`; g.textAlign = 'center'; g.fillText(`${d.getMonth() + 1} 月`, w / 2, 56); g.fillStyle = '#2a2622'; g.font = `20px ${FONT.serif}`; const first = new Date(d.getFullYear(), d.getMonth(), 1).getDay(), days = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    '日一二三四五六'.split('').forEach((c, i) => g.fillText(c, 30 + i * 40, 120)); for (let i = 1; i <= days; i++) { const k = first + i - 1, x = 30 + (k % 7) * 40, y = 160 + Math.floor(k / 7) * 42;
      if (i === calDay) { g.save(); g.strokeStyle = 'rgba(70,70,70,.45)'; g.lineWidth = 1.5; g.beginPath(); g.ellipse(x + 1, y - 6, 18, 15, -.2, 0, 6.6); g.stroke(); if (calNote) { g.fillStyle = 'rgba(70,70,70,.6)'; g.font = `13px ${FONT.hand}`; g.textAlign = 'left'; g.fillText(calNote.slice(0, 8), Math.min(x + 18, w - 104), y + 12); } g.restore(); g.fillStyle = '#2a2622'; g.font = `20px ${FONT.serif}`; g.textAlign = 'center'; }
      if (i === d.getDate()) { g.strokeStyle = '#a3362c'; g.lineWidth = 3; g.beginPath(); g.arc(x, y - 7, 17, 0, 7); g.stroke(); } g.fillText(i, x, y); } });
  const cal = group(S, .55, 1.62, RZ - .01, Math.PI);
  plane(.21, .28, M(0xffffff, { map: G.texFrom(calC), roughness: .9, side: T.DoubleSide }), cal, 0, 0, .002);
  reg(cal, { id: 'calendar', zone: 'tapir', name: '月曆', verb: '看日期', kind: 'use', use() { const d = G.now(); AU.play('paper', [.55, 1.62, 1.95]); G.toast(`${d.getMonth() + 1} 月 ${d.getDate()} 日，星期${'日一二三四五六'[d.getDay()]}。`); } });
  sw.position.y = 1.15;

  // 最下層：一盒列印出來的筆記
  const boxG = group(sh, -.25, levels[0] + .0125, 0);
  rbox(.4, .2, .24, .01, M(0xc9b28a, { roughness: .95 }), boxG, 0, .1, 0);
  // 12-09：一箱紙很重，不拿起來；「翻翻看」只出字幕。標籤空＝貼一張空白紙標
  const boxLab = filled(C.boxLabel) ? C.boxLabel : '';
  const lab = canvas(256, 96, (g, w, h) => { g.fillStyle = '#f6efe2'; g.fillRect(0, 0, w, h); if (boxLab) { g.fillStyle = '#3b3128'; g.font = `30px ${FONT.hand}`; g.textAlign = 'center'; g.fillText(boxLab, w / 2, 58); } });
  plane(.16, .06, M(0xffffff, { map: G.texFrom(lab) }), boxG, 0, .12, .121);
  reg(boxG, { id: 'box', zone: 'shelf', name: '紙箱', verb: '翻翻看', kind: 'use', use() { AU.play('rustle', G.wp(boxG)); G.sayText(G.fillText(C.box || '')); } });

  /* ================= 書的封面、書背、內頁 ================= */
  // 12-09：id 給 viewtext.js／選單用；name＝準心旁顯示的名字；drawn＝字已經畫在書頁上，拿起來不再自動唸
  function bookDef(bk, id, label, verb, title, sub, zone) {
    W.books.push(bk); W.anim.push(dt => bk.userData.update(dt));
    return { id, zone, name: label, verb, kind: 'inspect', inspect: { d: .5, s: 1, face: 1 }, book: 1, drawn: 1, pages: bk.userData, title,
      card: () => ({ t: title || label, sub: sub || '', body: bk.userData.pageHtml() }),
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
    const html = `<p><b>${esc(p.h || '')}</b></p>` + (p.flow ? `<p>${p.flow.map(esc).join(' → ')}</p>` : '') + (p.check ? `<ul>${p.check.map((s, i) => `<li>${(p.circled || []).includes(i) ? '◯ ' : '☐ '}${esc(s)}</li>`).join('')}</ul>` : '') + ps(lines);
    return { draw, html };
  }
  // 矮櫃上的小冊：封面、截圖（有填才放）、這是什麼、一個細節、連結或「完。」
  function workPages(wk) {
    const shot = filled(wk.shot) && G.hasImg(wk.shot) ? wk.shot : '';
    const link = filled(wk.link) ? wk.link : '';
    return [
      { draw: G.pageText([{ gap: 180 }, { t: wk.title || '', size: 50, weight: 900, center: 1 }]), html: `<p><b>${esc(wk.title || '')}</b></p>` },
      { draw: shot ? G.pageText([{ img: shot }]) : null, html: '' },
      { draw: G.pageText([{ t: wk.what || '', size: 28, lh: 1.7 }]), html: ps(wk.what) },
      { draw: G.pageText([{ t: wk.detail || '', size: 28, lh: 1.7, font: FONT.hand }]), html: ps(wk.detail) },
      link ? { draw: G.pageText([{ gap: 200 }, { t: link.replace(/^https?:\/\//, ''), size: 22, font: FONT.mono, center: 1 }]), html: `<p><a href="${esc(link)}" target="_blank" rel="noopener">${esc(link.replace(/^https?:\/\//, ''))} ↗</a></p>` } : endPage('完。'),
      { html: '' },
    ];
  }
  // 頂層工作筆記：每頁一段手寫，第一頁頂上是書背那行
  function casePages(cbk) {
    const pg = (cbk.pages || []).map((t, i) => ({ draw: G.pageText([...(i === 0 && filled(cbk.spine) ? [{ t: cbk.spine, size: 22, color: '#9a8c7a', after: 30 }] : []), { t, size: 30, lh: 1.8, font: FONT.hand, color: '#33302b' }]), html: ps(t) }));
    if (pg.length % 2) pg.push({ html: '' });
    return pg.length ? pg : [{ html: '' }, { html: '' }];
  }
  // 常讀的書：扉頁（書名磨掉的就空著）；有寫 why／note 的才多一頁
  function shelfPages(b) {
    b = b || {}; const t = filled(b.t) ? b.t : '';
    const pg = [{ draw: t ? G.pageText([{ gap: 200 }, { t, size: 40, weight: 900, center: 1 }]) : null, html: t ? `<p><b>${esc(t)}</b></p>` : '' }];
    if (filled(b.why) || filled(b.note)) pg.push({ draw: G.pageText([...(filled(b.why) ? [{ t: b.why, size: 27, lh: 1.7, after: 30 }] : []), ...(filled(b.note) ? [{ t: b.note, size: 24, lh: 1.6, font: FONT.hand, color: PENCIL }] : [])]), html: ps([filled(b.why) ? b.why : '', filled(b.note) ? b.note : '']) });
    else pg.push({ html: '' });
    return pg;
  }
  // 郵票冊：每格一張空白郵票框（鋸齒邊）寫地名＋一行；最後一格空著，旁邊鉛筆寫地球儀停下的那個地名
  function stampPages() {
    const frame = (g, x, y, w, h) => { g.save(); g.fillStyle = '#fbf7ec'; g.fillRect(x, y, w, h); g.fillStyle = '#e6dcc4'; const r = 5; for (let i = x; i <= x + w; i += 14) { g.beginPath(); g.arc(i, y, r, 0, 7); g.arc(i, y + h, r, 0, 7); g.fill(); } for (let j = y; j <= y + h; j += 14) { g.beginPath(); g.arc(x, j, r, 0, 7); g.arc(x + w, j, r, 0, 7); g.fill(); } g.strokeStyle = 'rgba(80,60,40,.35)'; g.lineWidth = 1.5; g.strokeRect(x + 12, y + 12, w - 24, h - 24); g.restore(); };
    const cell = (s, empty) => (g, x, y) => { frame(g, x, y, 220, 160);
      if (empty) { g.fillStyle = PENCIL; g.font = `22px ${FONT.hand}`; g.fillText(C.globeStop || '', x + 236, y + 90); return; }
      g.fillStyle = INK; g.textAlign = 'center'; g.font = `700 26px ${FONT.serif}`; g.fillText(String(s.place || '').slice(0, 8), x + 110, y + 70); g.font = `18px ${FONT.hand}`; g.fillText(String(s.line || '').slice(0, 11), x + 110, y + 110); g.textAlign = 'left'; };
    const cells = (C.stamps || []).map(s => cell(s)); cells.push(cell(null, 1));
    const pages = []; for (let i = 0; i < cells.length; i += 2) { const pair = cells.slice(i, i + 2), src = (C.stamps || []).slice(i, i + 2);
      pages.push({ draw: (g, w) => pair.forEach((f, k) => f(g, 60, 90 + k * 260)), html: src.map(s => `<p><b>${esc(s.place)}</b>　${esc(s.line)}</p>`).join('') + (i + 2 > (C.stamps || []).length ? `<p class="tag">（空格，鉛筆寫著：${esc(C.globeStop || '')}）</p>` : '') }); }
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
    if (d.name === '窗簾' && !d.id) Object.assign(d, { id: 'velvet', zone: 'window', name: '窗簾', verb: () => W.curtains[0].target ? '拉上窗簾' : '拉開窗簾' });   // 12-09 晚 使用者：窗簾要能拉
    else if (d.name === '捲簾' && !d.id) { const v0 = d.verb; Object.assign(d, { id: 'blind', zone: 'window' }); if (typeof v0 === 'function') d.verb = () => { const s = String(v0()); return /拉|放|關|下/.test(s) ? '拉下' : /收|捲|開|上/.test(s) ? '捲起' : s; }; }
    else if (d.name === '昆蟲標本盒' && !d.id) Object.assign(d, { id: 'specimen', zone: 'shelf', verb: '檢視', kind: 'view', card: undefined, use: undefined });
  });

  // 起始時間與天氣：game.js 建完房間後由 env.js 的 G.initEnv 照實際時間天氣設定（天暗自動開檯燈）
  AU.startSnore && (W.snorePos = P(tp));
  return W;
};
