/* Koros Studio 3D — 玩家、狀態、介面、主迴圈 */
(async () => {
  const T = G.T, S = G.S, cam = G.cam, R = G.R;
  const $ = id => document.getElementById(id);
  const ui = { title: $('title'), bar: $('bar'), enter: $('enter'), hud: $('hud'), prompt: $('prompt'), cross: $('cross'), act: $('act'), hint: $('hint'), pause: $('pause'), tw: $('tw'), resume: $('resume') };

  /* ---------- 設定 ---------- */
  const TOUCH = matchMedia('(pointer:coarse)').matches && !matchMedia('(pointer:fine)').matches;
  if (TOUCH) document.body.classList.add('touch');
  // mouse＝上次選「只用滑鼠」；readOff＝讀文字面板收起來（記住）；bob＝走路鏡頭晃動
  const SET = Object.assign({ shadows: TOUCH ? 0 : 1 }, { sens: 1, master: .8, music: .7, sfx: .9, fov: 70, invert: 0, mouse: 0, readOff: 0, bob: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1 }, (() => { try { return JSON.parse(localStorage.getItem('koros3d') || '{}'); } catch (e) { return {}; } })());
  const saveSet = () => { try { localStorage.setItem('koros3d', JSON.stringify(SET)); } catch (e) { } };
  AU.setVol({ master: SET.muted ? 0 : SET.master, music: SET.music, sfx: SET.sfx });

  /* ---------- 載入 ---------- */
  // 12-09 載入優化：拿掉程式已經沒在用的圖（舊 2D 書封／書頁 bk-*、nb-*、pf-*，舊軟木板 cork-board，ui-indexcard，herbarium-2）
  const imgs = ['np-page.webp', 'specimen-board.webp', 'specimen-atlas.webp', 'specimen-height.webp', 'book-cloth.webp', 'book-cloth-n.webp', 'book-leather.webp', 'book-leather-n.webp', 'book-buckram.webp', 'book-buckram-n.webp', 'book-linen.webp', 'book-linen-n.webp', 'book-rib.webp', 'book-rib-n.webp', 'book-board.webp', 'book-board-n.webp', 'book-calf.webp', 'book-calf-n.webp', 'book-morocco.webp', 'book-morocco-n.webp', 'book-aged.webp', 'book-aged-n.webp', 'book-pages.webp', 'book-pages-n.webp','postcard-front.webp', 'postcard-parthenon.webp', 'fr-back.webp', 'stamp-album.webp', 'cork-real.webp', 'rug.webp', 'rug-n.webp', 'paper.webp', 'art-landscape.webp', 'art-babel.webp', 'art-melencolia.webp', 'art-formosa-bellin.webp', 'herbarium-3.webp', 'specimen-insects.webp', 'stamp-tapir.webp', 'ui-pinnote.webp', 'fx-zzz.webp', 'fx-steam.webp', 'out-day.webp', 'out-night.webp', 'view-day.webp', 'view-night.webp'];
  for (let i = 0; i < 41; i++) imgs.push(`sp/${String(i).padStart(2, '0')}.webp`);
  // 12-09：個人照片、作品截圖已拿掉；業主在 data.js 填了檔名才載入。12-10：作品截圖與個人網站截圖的檔名問 resume.js（RESUME.preload）
  { const fill = s => typeof s === 'string' && /\.(webp|png|jpe?g)$/i.test(s) && !/^【/.test(s);
    [CONTENT.frame && CONTENT.frame.photo, ...(typeof RESUME !== 'undefined' ? RESUME.preload() : [])].forEach(s => { if (fill(s) && !imgs.includes(s)) imgs.push(s); }); }
  // 進度條：圖片＋字型 30%，模型 70%（下載 56%＋擺上 14%）。模型佔總量九成，所以給它大部分
  const MP = { n: 0, got: 0, put: 0 };
  let pImg = 0, pFont = 0; const prog = () => { if (window.__diag) __diag('圖片 ' + Math.round(pImg * 100) + '%、字型 ' + Math.round(pFont * 100) + '%、模型下載 ' + MP.got + '、擺好 ' + MP.put + '／' + MP.n, 'prog'); const m = MP.n ? (MP.got * .8 + MP.put * .2) / MP.n : 0; ui.bar.style.width = ((pImg * .7 + pFont * .3) * 30 + m * 70).toFixed(1) + '%'; };
  /* 12-09 載入優化：模型清單和 glb 一開始就下載（最多 4 個同時、低優先，圖片和字型先拿頻寬），
     跟圖片、字型、建房間同時進行；原本要等這些全做完才開始下載佔總量九成的模型 */
  const fetchBuf = (file, tries) => fetch(file, { priority: 'low' }).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); })
    .catch(e => tries > 1 ? new Promise(r => setTimeout(r, 900 * (5 - tries))).then(() => fetchBuf(file, tries - 1)) : Promise.reject(e));
  /* 12-11 效能：模型的頂點資料用 Draco 壓過（koros-3d/tools/glb_pack.py），75 MB → 40 MB，誤差不到 0.03 公釐。解壓程式一開始就先載，在背景執行緒解，不卡畫面 */
  const draco = THREE.DRACOLoader ? new THREE.DRACOLoader().setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/libs/draco/gltf/').setWorkerLimit(TOUCH ? 2 : 4) : null;
  if (draco) try { draco.preload(); } catch (e) { console.warn(e); }
  const modelsP = fetch('models.json').then(r => r.ok ? r.json() : {}).catch(() => ({})).then(man => {
    const list = Object.entries(man).filter(([k, v]) => !k.startsWith('_') && v && (typeof v === 'string' || v.file)).map(([id, v]) => [id, Object.assign({}, typeof v === 'string' ? { file: v } : v)]);
    // 12-11 手機版模型：貼圖先縮好的（models/m/，koros-3d/tools/glb_phone.py 產生）。原本手機下載大張、解開、再縮，iPhone 在那一刻記憶體最容易爆；畫面一樣
    if (TOUCH) list.forEach(([, c]) => { c.full = c.file; c.file = c.file.replace(/^models\//, 'models/m/'); });
    const bufs = {}, files = [...new Set(list.map(([, c]) => c.file))];
    files.forEach(f => { let ok, ng; const p = new Promise((a, b) => { ok = a; ng = b; }); p.catch(() => { }); bufs[f] = { p, ok, ng }; });
    MP.n = list.length; prog();
    const dl = async () => { while (files.length) { const f = files.shift(); try { bufs[f].ok(await fetchBuf(f, 4)); } catch (e) { bufs[f].ng(e); } MP.got += list.filter(([, c]) => c.file === f).length; prog(); } };
    if (THREE.GLTFLoader) for (let i = 0; i < 4; i++) dl();
    return { list, bufs };
  });
  // 字型只下載用得到的字：房間裡所有內容（data.js、viewtext.js）＋介面固定字
  const allText = JSON.stringify([OWNER.name, OWNER.nick, OWNER.phone(), CONTENT, typeof VIEWTEXT !== 'undefined' ? VIEWTEXT : null]).replace(/[\x00-\x7f]/g, '') + '展開' + '書桌日報天氣晴陰雨風夜頻道表搖擺慢藍調午後巴薩讀文字收起放回翻面拿起檢視離開起身坐下走近看複製已鍵盤滑鼠只用進入房間裡窗外設定操作回到書架矮櫃門邊閱讀角電話軟木板打字機筆電待辦完空格鉛筆寫著我不在想問什麼就打紙上答案先留好了午後雲量略增宜曬多入轉無濕氣重張易軟有出攜傘家讀雷尤烈遠行緩晨霧處可見近妨強閉壓、。一丁七三丑丙中乙九乾二五亥今代份伐估修倉價元八六分初動十卯友告售四國土填壬子學安客寅小己巳市帶年床庚府座廠廣廿徙忌戊戌拘掃整星時晝曆會月期未栽每民汐沐浴滿潮灸燈牌理甲申癸盟睡祀祭移種第納舊舍色華落號衣裁訂訟詞貘財購辛辰農造酉針鐘長零音類，冬臘正閏';
  const fontJobs = ['900 40px "Noto Serif TC"', '600 40px "Noto Serif TC"', '400 40px "Noto Serif TC"', '400 30px "LXGW WenKai TC"', '700 30px "LXGW WenKai TC"', '400 20px "Courier Prime"', '700 20px "Courier Prime"'];
  // 12-11 書名用的明體（仙人掌明體）：只下載書名、作者用得到的字（書背、封面、扉頁），不是全部內容
  const titleText = (() => { try { const a = []; (CONTENT.caseBooks || []).forEach(b => b && a.push(b.spine)); (CONTENT.shelfBooks || []).forEach(b => a.push(typeof b === 'string' ? b : b && [b.t, b.a])); (CONTENT.readingList || []).forEach(b => b && a.push([b.title, b.author])); a.push((CONTENT.newspaper || {}).mast); if (typeof RESUME !== 'undefined' && RESUME.journey) RESUME.journey().forEach(j => j && a.push(j.spine)); return (JSON.stringify(a) || '').replace(/[\x00-\x7f]/g, '') + '郵票冊'; } catch (e) { return '郵票冊'; } })();
  const mingP = titleText ? document.fonts.load('400 40px "Cactus Classical Serif"', titleText).catch(() => { }) : null;
  const fontsP = Promise.race([Promise.all(fontJobs.map(f => document.fonts.load(f, allText).then(() => { pFont += 1 / fontJobs.length; prog(); })).concat(mingP || [])), new Promise(r => setTimeout(r, 9000))]).catch(() => { });
  await Promise.all([G.loadImages(imgs, p => { pImg = p; prog(); }), fontsP]);
  pImg = pFont = 1; prog();
  // 12-13 效能：中文字第一次排進畫布要先從字型裡把字形讀出來（量到第一次翻開資料夾停 0.14 秒在量字寬）→ 載入畫面時每種字型把房間用得到的字全部先量一次
  try { const wg = document.createElement('canvas').getContext('2d');
    fontJobs.forEach(f => { wg.font = f; wg.measureText(allText); }); if (mingP) { wg.font = '400 40px "Cactus Classical Serif"'; wg.measureText(titleText); } } catch (e) { }

  /* ---------- 時間與天氣（env.js：G.setTime／G.setWeather，預設照實際） ---------- */
  G.setNight = () => { };   // 建房間時還沒接上，env.js 會換成真的
  if (window.__diag) __diag('建房間（低效：' + (G.LOW || '否') + '，' + G.lowInfo.gpu + '）');
  const W = G.buildWorld(); if (window.__diag) __diag('房間建好');
  const envUpdate = G.initEnv(W);
  const shaders = G.shaders(R, S, cam); try { S.updateMatrixWorld(); shaders.kick(); } catch (e) { console.warn(e); }   // 一邊等模型一邊先編著色器（core.js）
  /* 12-11 效能：貼圖一張一張分批傳上顯示卡。模型擺好一個就傳一個（利用等下載的空檔），不要全部堆到第一格畫面才傳（會停兩三秒）。
     手機的模型貼圖要先縮小才傳（core.js），所以不在這裡傳 */
  const upQ = [], upSeen = new Set(); let upOn = false;
  const texOf = (o, f) => { if (o.isMesh && o.material) [].concat(o.material).forEach(m => { if (m) for (const k in m) { const t = m[k]; if (t && t.isTexture && !t.isCubeTexture && !t.isVideoTexture && !t.isDataTexture3D && !t.isDataTexture2DArray && t.image && t.image.width > 0 && !upSeen.has(t)) { upSeen.add(t); f(t); } } }); };
  const upPump = async (ms, gap, end) => { while (upQ.length && !(performance.now() > end)) { const f0 = performance.now(); while (upQ.length && performance.now() - f0 < ms) R.initTexture(upQ.shift()); await new Promise(r => setTimeout(r, gap)); } };
  const upAdd = o => { if (!R.initTexture) return; o.traverse(x => texOf(x, t => upQ.push(t))); if (!upOn) { upOn = true; upPump(10, 6).catch(e => console.warn('傳貼圖時出錯（不影響）', e)).finally(() => { upOn = false; }); } };
  /* ---------- 替換成 Blender 模型（models.json） ---------- */
  try {
    const { list, bufs } = await modelsP;
    if (list.length && THREE.GLTFLoader) {
      // 12-09：同時 25 個請求會讓伺服器掉連線、模型悄悄退回卡通替代品；改成最多 4 個同時下載、失敗重試 3 次、最後失敗顯示在畫面上
      const L = new THREE.GLTFLoader(); if (draco) L.setDRACOLoader(draco); let done = 0; const failed = [];
      ui.enter.textContent = '擺放模型中…';
      const loadOne = (file, tries) => new Promise((ok, ng) => L.load(file, ok, undefined, ng))
        .catch(e => tries > 1 ? new Promise(r => setTimeout(r, 900 * (5 - tries))).then(() => loadOne(file, tries - 1)) : Promise.reject(e));
      // 先用預先下載好的檔案解析；預載失敗或解析出錯，退回原本的 L.load（再試 2 次）
      const getOne = c => bufs[c.file].p.then(buf => new Promise((ok, ng) => L.parse(buf, c.file.slice(0, c.file.lastIndexOf('/') + 1), ok, ng)))
        .catch(e => { console.warn('模型預先下載失敗，改用一般載入', c.file, e); return loadOne(c.full || c.file, 2); });
      const queue = list.slice();
      const worker = async () => {
        while (queue.length) {
          const [id, c] = queue.shift();
          try { const m = await getOne(c); G.swapModel(id, m, c); if (!TOUCH) upAdd(m.scene); }
          catch (e) { console.error('模型載入失敗', id, c.file, e); failed.push(id); }
          done++; MP.put = done; prog();
        }
      };
      await Promise.all(Array.from({ length: TOUCH ? 2 : 4 }, worker));   // 12-10 手機同時只解 2 個：每個 glb 解開時原尺寸貼圖會暫時佔記憶體，iPhone 4 個一起解容易爆
      Object.keys(bufs).forEach(k => delete bufs[k]);   // 下載下來的原始檔不再需要，放掉記憶體
      if (draco) try { draco.dispose(); } catch (e) { }   // 解壓用的背景執行緒也收掉
      try { G.releaseSwappedOut(); } catch (e) { console.warn(e); }
      W.modelsFailed = failed;
      if (failed.length) { const er = $('err'); if (er) { er.style.display = 'block'; er.textContent = '有 ' + failed.length + ' 個模型沒載入成功（' + failed.join('、') + '），重新整理頁面再試一次。'; } }
    }
  } catch (e) { console.warn(e); }

  /* ---------- 玩家 ---------- */
  // 12-09 出生點：剛跨進門、面向房間（docs/experience_design.md 2.1）
  const P = G.P = { x: 1.1, z: 1.5, yaw: .35, pitch: -.08, vx: 0, vz: 0, h: 1.6, hT: 1.6, bob: 0, step: 0, sit: false, crouch: false };
  const keys = new Set();
  // MOUSE＝「只用滑鼠」模式：不鎖滑鼠，游標指到什麼就是什麼（2.8）；noLock 只給觸控和這個模式
  let state = 'title', locked = false, noLock = false, hover = null, MOUSE = false;
  const RAD = .22;
  // 座位改成資料（2.5）：P.sit 存座位名稱；起身回到 rise、把那張椅子的碰撞框放回去
  const SEATS = {
    desk: { pos: [0, -.92], eye: 1.13, yaw: 0, turn: 1.3, down: 1.05, up: .9, rise: [0, -.31], col: () => G.chairCol, say: 'sit', before() { W.chair.position.z = -.82; } },
    armchair: { pos: [-1.45, 1.35], eye: 1.05, yaw: .42, pitch: -.1, turn: 1.3, down: .7, up: .9, rise: [-1.45, .80],   // 12-11 配置 v4：扶手椅在胸牆靠門那側、朝窗（ry π）；坐下視線往左轉 20°，壁爐在畫面左邊、書桌和窗在右邊；起身站到椅子正前方
      col: () => W.armCol, say: 'sitArm', reach: .95 },   // 12-11 v3：貘窩搬到扶手椅右手邊 → 起身站到扶手椅和爐床之間   // 12-10 深夜 配置 v2：椅子回原本朝向、在 (-1.35,.50)；坐下看向窗和書桌，壁爐在左前方
  };
  /* 起身照一般第一人稱遊戲的做法（12-11 晚 使用者：「其他遊戲通常怎設計起身的」）：
     ・按移動鍵就站起來走（W A S D，畫面下方一直寫著）；坐下用的那顆 E、離開用的右鍵、空白鍵也都能起身。E 只在準星沒對著東西時才算起身，剛看過東西半秒內不算（免得對偏了突然站起來）
     ・手機、只用滑鼠：畫面下方一直有一顆「起身」；點地板直接站起來走過去
     ・坐下、起身鏡頭都花半秒平順移過去，不瞬移 */
  let sitAt = 0, hovAt = 0; const EASE = k => k * k * (3 - 2 * k);
  G.toggleSit = seat => {
    if (P.sit) { const s = SEATS[P.sit]; P.sit = false; document.body.classList.remove('sit'); P.turn = null; P.rise = { t: 0, x0: P.x, z0: P.z, x1: s.rise[0], z1: s.rise[1], lx: P.x, lz: P.z }; P.vx = P.vz = 0; P.hT = 1.6; const c = s.col(); if (c && !G.cols.includes(c)) G.cols.push(c); AU.play('step', null, 1); _pk = -1e9; return; }
    const s = SEATS[seat || 'desk']; if (!s) return;
    P.sit = seat || 'desk'; document.body.classList.add('sit'); P.hT = s.eye; const c = s.col(), i = c ? G.cols.indexOf(c) : -1; if (i >= 0) G.cols.splice(i, 1);
    if (s.before) s.before(); AU.play('step', null, 1); P.rise = null; P.target = null; P.turn = { t: 0, y0: s.yaw + Math.atan2(Math.sin(P.yaw - s.yaw), Math.cos(P.yaw - s.yaw)), p0: P.pitch, y1: s.yaw, p1: s.pitch || 0 }; sitAt = performance.now(); _pk = -1e9; G.say(s.say, { once: 1 });
  };
  function collide(nx, nz) {
    for (const [a, b, c, d] of G.cols) {
      if (nx > a - RAD && nx < c + RAD && nz > b - RAD && nz < d + RAD) {
        const ox = Math.min(nx - (a - RAD), (c + RAD) - nx), oz = Math.min(nz - (b - RAD), (d + RAD) - nz);
        if (ox < oz) nx = (nx - (a - RAD) < (c + RAD) - nx) ? a - RAD : c + RAD; else nz = (nz - (b - RAD) < (d + RAD) - nz) ? b - RAD : d + RAD;
      }
    }
    return [nx, nz];
  }
  function updatePlayer(dt) {
    let fx = 0, fz = 0;
    if (state === 'play') {
      if (keys.has('KeyW') || keys.has('ArrowUp')) fz -= 1; if (keys.has('KeyS') || keys.has('ArrowDown')) fz += 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) fx -= 1; if (keys.has('KeyD') || keys.has('ArrowRight')) fx += 1;
    }
    if (P.sit && (fx || fz)) G.toggleSit();
    const run = false;
    P.crouch = state === 'play' && (keys.has('KeyC') || keys.has('ControlLeft'));
    if (!P.sit) P.hT = G.eyeH || (P.crouch ? 1.12 : 1.6); // G.eyeH：測試用，固定眼高
    const sp = P.crouch ? .9 : 1.55;
    const len = Math.hypot(fx, fz) || 1; fx /= len; fz /= len;
    const s = Math.sin(P.yaw), c = Math.cos(P.yaw);
    let tx = (fx * c + fz * s) * sp, tz = (-fx * s + fz * c) * sp;
    if (P.target && (fx || fz || state !== 'play')) P.target = null;
    if (P.target && !P.rise) {
      const dx = P.target.x - P.x, dz = P.target.z - P.z, d = Math.hypot(dx, dz);
      // 12-10 使用者：「人物前進時被卡住會一直嘗試往前走」→ 原本用想走的速度判斷卡住，撞到家具時想走的速度一直很大、永遠判不到。
      // 改看離目標的距離有沒有真的變近：0.3 秒內沒近 2 公分就停下（點的地方在家具後面時，走到家具邊就停）
      const T0 = P.target; T0.age = (T0.age || 0) + dt; if (T0.best === undefined || d < T0.best - .02) { T0.best = d; T0.since = 0; } else T0.since = (T0.since || 0) + dt;
      if (d < .1 || T0.since > .3) { P.target = null; }
      else { const k = Math.min(1, d * 2.2); tx = dx / d * sp * k; tz = dz / d * sp * k; fx = 1; }
    }
    const acc = (fx || fz) ? 9 : 11;
    P.vx += (tx - P.vx) * Math.min(1, dt * acc); P.vz += (tz - P.vz) * Math.min(1, dt * acc);
    if (P.turn) { const r = P.turn; r.t = Math.min(1, r.t + dt / .5); const k = EASE(r.t); P.yaw = r.y0 + (r.y1 - r.y0) * k; P.pitch = r.p0 + (r.p1 - r.p0) * k; if (r.t >= 1) P.turn = null; }
    if (P.rise && (Math.abs(P.x - P.rise.lx) > 1e-6 || Math.abs(P.z - P.rise.lz) > 1e-6)) P.rise = null;   // 途中被送到別的地方（選單「走到」）→ 不再移回來
    if (P.rise) { const r = P.rise; r.t = Math.min(1, r.t + dt / .45); const k = EASE(r.t); P.x = r.lx = r.x0 + (r.x1 - r.x0) * k; P.z = r.lz = r.z0 + (r.z1 - r.z0) * k; P.vx = P.vz = 0; if (r.t >= 1) P.rise = null; }
    else if (P.sit) { const st = SEATS[P.sit]; P.x += (st.pos[0] - P.x) * Math.min(1, dt * 6); P.z += (st.pos[1] - P.z) * Math.min(1, dt * 6); P.vx = P.vz = 0; }
    else { const [nx, nz] = collide(P.x + P.vx * dt, P.z + P.vz * dt); if (dt > 1e-4) { const lim = (r, w) => r * w > 0 ? Math.sign(w) * Math.min(Math.abs(r), Math.abs(w)) : 0; P.vx = lim((nx - P.x) / dt, P.vx); P.vz = lim((nz - P.z) / dt, P.vz); }   /* 12-11 晚：被家具擠出來的那一下不算走路速度（原本起身時會被椅子彈飛一公尺多） */ P.x = nx; P.z = nz; }   // 速度改成實際走出去的：頂著牆不會一直踏步
    P.h += (P.hT - P.h) * Math.min(1, dt * 8);
    const v = Math.hypot(P.vx, P.vz);
    if (v > .15) { const prev = Math.floor(P.bob / Math.PI); P.bob += v * dt * 6.2; if (Math.floor(P.bob / Math.PI) !== prev) AU.play('step', null, run); }
    else P.bob += (Math.round(P.bob / Math.PI) * Math.PI - P.bob) * Math.min(1, dt * 6);
    P.amp = SET.bob ? Math.min(1, v / 1.6) : 0;   // 設定「鏡頭晃動」；系統減少動態時預設關
  }

  /* ---------- 輸入 ---------- */
  const cv = R.domElement;
  /* 游標：小圓點＋圓環，可互動時圓環放大，按下時收小 */
  const curEl = $('cur'), curDot = curEl.querySelector('.dot'), curRing = curEl.querySelector('.ring');
  let cx = innerWidth / 2, cy = innerHeight / 2, rx = cx, ry = cy, canvasHot = false, domHot = false;
  addEventListener('mousemove', e => { cx = e.clientX; cy = e.clientY; domHot = !!(e.target.closest && e.target.closest('a,button,[role=button],.k,.q,input,label.chk,#enter')); });
  addEventListener('mousedown', () => curEl.classList.add('down')); addEventListener('mouseup', () => curEl.classList.remove('down'));
  function curFrame() {
    rx += (cx - rx) * .35; ry += (cy - ry) * .35;
    curDot.style.transform = `translate(${cx}px,${cy}px)`; curRing.style.transform = `translate(${rx}px,${ry}px)`;
    curEl.classList.toggle('hot', domHot || canvasHot); curEl.classList.toggle('hide', document.pointerLockElement === cv);
  }
  const CUR = { hand: true, pen: false };
  // 12-09：鎖定失敗（多半是 Esc 後不到 1 秒又要求，Chrome 冷卻中）不再永久改成拖曳模式，只顯示「點一下回到房間」，點了再要求一次
  const lockFail = () => { if (state === 'title' || state === 'pause') setState('play'); if (state === 'play' && !noLock) ui.resume.classList.add('on'); };
  function lock() { if (noLock) { setState('play'); return; } try { const p = cv.requestPointerLock(); if (p && p.catch) p.catch(lockFail); } catch (e) { lockFail(); } }
  document.addEventListener('pointerlockchange', () => {
    locked = document.pointerLockElement === cv;
    if (locked) { ui.resume.classList.remove('on'); if (state === 'pause' || state === 'title' || state === 'play') setState('play'); }
    else if (state === 'play' && !noLock) setState('pause');
  });
  document.addEventListener('pointerlockerror', lockFail);
  let drag = null;
  function onMove(e) {
    if (state === 'play' && (locked || (noLock && drag))) {
      const k = .0022 * SET.sens / (G.viewZoom ? G.viewZoom() : 1); P.yaw -= e.movementX * k; P.pitch -= e.movementY * k * (SET.invert ? -1 : 1);
      P.pitch = Math.max(-1.45, Math.min(1.35, P.pitch));
      if (P.sit) { const st = SEATS[P.sit]; P.yaw = Math.max(st.yaw - st.turn, Math.min(st.yaw + st.turn, P.yaw)); P.pitch = Math.max(-st.down, Math.min(st.up, P.pitch)); }   // 12-10 使用者：坐著還能轉到不該看到的角度（低頭看到椅子本身）→ 坐著時上下也設範圍
      if (drag) drag.moved += Math.abs(e.movementX) + Math.abs(e.movementY);
    }
    if (state === 'inspect' && drag && insp) {
      drag.moved += Math.abs(e.movementX) + Math.abs(e.movementY);
      const pd = drag.page;
      if (pd) {
        const dx = (e.clientX - pd.x0) * pd.dir.x + (e.clientY - pd.y0) * pd.dir.y, adx = Math.hypot(e.clientX - pd.x0, e.clientY - pd.y0);
        if (!pd.started && !pd.blocked && adx > 5) { if (pd.side * dx < 0 && insp.def.pages.dragStart(pd.side)) pd.started = true; else if (pd.side * dx < 0) { pd.blocked = true; AU.play('ui'); } else pd.blocked = true; }
        if (pd.started) insp.def.pages.drag(-pd.side * dx / pd.pw);
        else if (pd.blocked) spin(e.movementX, e.movementY);
      } else spin(e.movementX, e.movementY);
    }
    aim(e.clientX, e.clientY);
  }
  document.addEventListener('mousemove', onMove);
  const mouse = new T.Vector2();
  // 12-10 手機點擊不準：螢幕座標 → 畫布上的標準化座標，用畫布實際的位置和大小算。原本除以 innerWidth／innerHeight，手機網址列收合、轉向那一下畫布和視窗高度不一致時會整個偏掉
  const aim = (x, y) => { const r = cv.getBoundingClientRect(), w = r.width || innerWidth, h = r.height || innerHeight; return mouse.set((x - r.left) / w * 2 - 1, -((y - r.top) / h) * 2 + 1); };
  function onDown(e) {
    if (e.button === 2) return;
    drag = { moved: 0 };
    if (insp) insp.vx = insp.vy = 0;
    // 12-10 使用者：「手機版根本無法翻頁」→ 觸控沒有 mousemove，點一下時 mouse 還停在上一次的位置，放開時射線打不到書就當成點空白、把書放回去。按下時一律更新
    aim(e.clientX, e.clientY);
    if (state === 'play' && !locked && !noLock) { lock(); drag = null; return; }
    if (state === 'inspect' && insp && insp.def.book && insp.def.pages.isOpen() && readable(insp.obj)) {
      aim(e.clientX, e.clientY);
      ray.setFromCamera(mouse, hcam); ray.far = 10; const hit = ray.intersectObjects(heldHits(), false)[0];
      if (hit && hit.object.userData.root === insp.obj) { const side = insp.obj.worldToLocal(hit.point.clone()).x >= 0 ? 1 : -1; drag.page = { side, x0: e.clientX, y0: e.clientY, pw: pagePx(insp.obj), dir: pageDir(insp.obj), started: false }; }
    }
  }
  cv.addEventListener('mousedown', onDown);
  function onUp(e) {
    const d = drag; drag = null;
    if (insp && performance.now() - (insp.lastMove || 0) > 90) insp.vx = insp.vy = 0;
    if (e.button === 2) { if (state === 'play' && P.sit) G.toggleSit(); else if (state === 'inspect') putBack(true); else if (state === 'focus' || state === 'card') leave(true); return; }
    if (e.target !== cv) return;
    if (state === 'play' && MOUSE && (!d || d.moved < 6)) tapAt(e.clientX, e.clientY, true);   // 只用滑鼠：點東西互動、點地板走過去
    else if (state === 'play' && (locked || noLock) && (!d || d.moved < 6)) interact();
    else if (state === 'inspect' && d && d.page && d.page.started) { insp.def.pages.dragEnd(); pagerSync(insp.def); }
    else if (state === 'inspect' && d && d.moved < 6) {
      ray.setFromCamera(mouse, hcam); ray.far = 10; const hit = ray.intersectObjects(heldHits(), false)[0], h = hit && hit.object.userData.root;
      if (!h || h !== insp.obj) putBack(true);
      else if (insp.def.book) { if (readable(insp.obj)) { const lp = insp.obj.worldToLocal(hit.point.clone()); turnPage(lp.x >= 0 ? 1 : -1); } }
      else if (insp.def.alt) insp.def.alt.run();
    }
    else if (state === 'focus' && d && d.moved < 6) focusClick();
    else if (state === 'card' && d && d.moved < 6) leave(!noLock);
  }
  document.addEventListener('mouseup', onUp);

  /* ---------- 觸控：點地板走過去、拖曳看、直接點東西、雙指縮放 ---------- */
  let tch = null;
  // 拿在手上或近看時，鏡頭旁多一盞柔光，晚上也看得清楚
  const handLight = new T.PointLight(0xfff1dc, 0, 2.2, 1.5); handLight.position.set(.15, .25, .1); cam.add(handLight); let handAt = 0;
  const walkRing = new T.Mesh(new T.RingGeometry(.11, .14, 32), new T.MeshBasicMaterial({ color: 0xfbf3e4, transparent: true, opacity: 0, depthWrite: false }));
  walkRing.rotation.x = -Math.PI / 2; walkRing.position.y = .015; S.add(walkRing);
  const floorPlane = new T.Plane(new T.Vector3(0, 1, 0), 0);
  // 觸控：第一下只選取（名稱旁浮出兩顆鈕），再點同一件或按鈕才執行（2.9）；只用滑鼠：直接互動
  let picked = null;
  /* 12-10 使用者：「手機的點擊好像有點怪，常常判定不如預期，想點 a 點到 b 或點不到」
     量出來的原因之一：手指落點有十幾像素的誤差，可是馬克杯、印章、桌上的卡片在手機上只有十幾像素大，差一點就點到底下的書桌、書架或地板。
     → 手指專用：落點正好在某件東西上就是它，不改判。只有落點是空白、地板，或是大件家具（書桌、書架、小圓桌…螢幕上兩邊都超過 FAT_BIG 像素）時，
       才看落點周圍一圈（半徑 FAT_R 像素，約一個指腹）有沒有「很小、很難點中」的東西（螢幕上長邊不到 FAT_TINY 像素），有就算點它。
       第一輪試過「旁邊有小東西就讓給它」，結果點檯燈中央會被旁邊的資料夾搶走、點桌面會跳去抽屜，所以收斂成這樣。滑鼠（direct）不經過這段，照舊一像素不差 */
  const FAT_R = [12, 21], FAT_TINY = 60, FAT_BIG = 90, _bx = new T.Box3(), _bv = new T.Vector3();
  const pickAt = (x, y) => { aim(x, y); ray.setFromCamera(mouse, cam); const far = reach() + 1.1; ray.far = far; return rootOf(ray.intersectObjects(nearHits(far), false), true); };
  // 這件東西在螢幕上占多大（外框八個角投影後的寬高；像素）。回傳 [短邊, 長邊]
  const _big = [1e9, 1e9];
  function screenSize(root) {
    _bx.copy(visBox(root)); if (_bx.isEmpty()) return _big;
    const r = cv.getBoundingClientRect(); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (let i = 0; i < 8; i++) { _bv.set(i & 1 ? _bx.max.x : _bx.min.x, i & 2 ? _bx.max.y : _bx.min.y, i & 4 ? _bx.max.z : _bx.min.z).project(cam); if (_bv.z > 1) return _big; x0 = Math.min(x0, _bv.x); x1 = Math.max(x1, _bv.x); y0 = Math.min(y0, _bv.y); y1 = Math.max(y1, _bv.y); }
    const w = (x1 - x0) * r.width / 2, h = (y1 - y0) * r.height / 2; return [Math.min(w, h), Math.max(w, h)];
  }
  function pickFinger(x, y) {
    const exact = pickAt(x, y);
    if (exact && screenSize(exact)[0] < FAT_BIG) return exact;
    const seen = new Map();   // 周圍的東西 → [最近的那一圈, 被幾個取樣點碰到]
    FAT_R.forEach((rad, ring) => { for (let i = 0; i < 8; i++) { const a = (i + ring * .5) * Math.PI / 4, r = pickAt(x + Math.cos(a) * rad, y + Math.sin(a) * rad); if (!r || r === exact) continue; const e = seen.get(r); if (e) e[1]++; else seen.set(r, [ring, 1]); } });
    let best = null, bk = null;
    seen.forEach((e, r) => { if (screenSize(r)[1] >= FAT_TINY) return; if (!best || e[0] < bk[0] || (e[0] === bk[0] && e[1] > bk[1])) { best = r; bk = e; } });
    if (!best) pickAt(x, y);   // 射線擺回落點（底下點地板走路要用）
    return best || exact;
  }
  function tapAt(x, y, direct) {
    const root = direct ? pickAt(x, y) : pickFinger(x, y);
    if (!direct && root) pickAt(x, y);
    G.lastTap = { x, y, id: root ? root.userData.def.id || root.userData.def.name : null, n: (G.lastTap ? G.lastTap.n : 0) + 1 };   // 自動測試用：這一下點到誰
    if (root && (direct || root === picked) && root.userData.def.kind !== 'view') { hover = root; picked = null; ui.prompt.classList.remove('on'); interact(); return; }
    if (root) { picked = hover = root; showPrompt(root, x, y); return; }
    picked = null; ui.prompt.classList.remove('on');
    const p = new T.Vector3(); if (!ray.ray.intersectPlane(floorPlane, p)) return;
    if (cam.position.distanceTo(p) > 7) return;
    if (P.sit) G.toggleSit();
    P.target = { x: Math.max((W.XL != null ? W.XL : -W.RX) + .3, Math.min(W.RX - .3, p.x)), z: Math.max(-W.RZ + .3, Math.min(W.RZ - .3, p.z)) };
    walkRing.position.set(P.target.x, .015, P.target.z); walkRing.material.opacity = .9; walkRing.scale.setScalar(.6);
  }
  G.tapAt = tapAt;   // 自動測試用（tools/cdp_mobile.mjs）：跟手指點同一條路
  G.tapReset = () => { picked = null; ui.prompt.classList.remove('on'); P.target = null; };   // 自動測試用：清掉選取和走路目標
  G.testInspect = id => { const r = G.items.find(o => o.userData.def && o.userData.def.id === id); if (r && canHold(r.userData.def)) inspect(r); };   // 自動測試用：直接拿起某件
  const tdist = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  /* 12-10 手機點擊不準（同上），觸控這一段量出來的原因和改法：
     ・手指按下去一定會滑個幾像素。原本每滑 1 像素鏡頭就跟著轉（放大 2.2 倍），放開時又拿「最後的位置」去判定 → 準星早就不在原本按的東西上；
       滑動量是每一小步的橫＋直累加，12 就不算點擊，手指抖幾下就超過 → 完全沒反應。
       → 離按下的那一點不到 TAP_SLOP 像素都當成沒動：鏡頭不轉、手上的東西不轉，放開時用「按下的位置」判定；超過才算拖曳，從那一點開始算（不會跳一下）
     ・點擊／長按的時間原本在處理事件當下才看錶（performance.now），畫面一卡（傳貼圖、低階手機）事件晚處理，輕點一下就被算成長按、跳出檢視，或是被當成按太久而沒反應。
       → 改用事件本身帶的時間（手指真正按下、放開的時刻）；長按的計時器如果是被卡住才晚到，先讓排在後面的「放開」處理完再決定 */
  const TAP_SLOP = 10, LONG_MS = 450;
  const evT = e => { const n = performance.now(), t = e.timeStamp; return t > 0 && Math.abs(n - t) < 5000 ? t : n; };   // 舊瀏覽器的 timeStamp 不是同一個起點時退回現在的時間
  // 長按：拿得起來的直接拿起（熟手用）；固定的東西照點一下處理（浮出名稱和按鈕）
  const longView = me => { const r = pickFinger(me.x0, me.y0); if (!r) return; me.long = 1; if (canHold(r.userData.def)) { picked = null; ui.prompt.classList.remove('on'); hover = r; inspect(r); } else { picked = hover = r; showPrompt(r, me.x0, me.y0); } };
  cv.addEventListener('touchstart', e => {
    e.preventDefault();
    // 12-10 使用者：「雙手指縮放時很容易讓物品旋轉或換視角」→ 第二指一落下就進入縮放：停掉轉動慣性，之後到全部手指離開前都不當拖曳
    if (e.touches.length === 2) { if (tch) { tch.pinch = tdist(e.touches); tch.pinched = 1; tch.drag = 1; clearTimeout(tch.lp); if (insp) insp.vx = insp.vy = 0; } return; }
    const t = e.touches[0]; tch = { x0: t.clientX, y0: t.clientY, lx: t.clientX, ly: t.clientY, t0: evT(e), drag: 0 };
    // 長按 450ms：直接拿起指著的東西（熟手用）
    if (state === 'play') {
      const me = tch, due = me.t0 + LONG_MS;
      const fire = again => {
        if (tch !== me || me.drag) return;
        if (!again && performance.now() - due > 60) { me.lp = setTimeout(() => fire(1), 30); return; }   // 計時器晚到＝主執行緒剛被卡住，「放開」可能還排在後面
        longView(me);
      };
      me.lp = setTimeout(fire, Math.max(0, due - performance.now()));
    }
    onDown({ clientX: t.clientX, clientY: t.clientY, button: 0 });
  }, { passive: false });
  cv.addEventListener('touchmove', e => {
    e.preventDefault(); if (!tch) return;
    if (e.touches.length === 2) { const d = tdist(e.touches); if (tch.pinch) zoomBy((tch.pinch / d - 1) * .9); tch.pinch = d; tch.drag = 1; clearTimeout(tch.lp); return; }
    if (tch.pinched) return;   // 縮放後先放開一指：剩下那指不轉東西、不轉視角（原本會從舊位置算位移，畫面一跳）
    const t = e.touches[0];
    if (!tch.drag) {
      if (Math.hypot(t.clientX - tch.x0, t.clientY - tch.y0) < TAP_SLOP) return;
      tch.drag = 1; clearTimeout(tch.lp); tch.lx = t.clientX; tch.ly = t.clientY; if (drag) drag.moved += 99; return;
    }
    const dx = t.clientX - tch.lx, dy = t.clientY - tch.ly; tch.lx = t.clientX; tch.ly = t.clientY;
    // 12-10 使用者：手機翻轉物品太容易轉、一甩就繞好幾圈 → 拿在手上時觸控轉動放慢（電腦版不受影響）
    const k = state === 'play' ? 2.2 : state === 'inspect' ? .75 : 1;
    onMove({ clientX: t.clientX, clientY: t.clientY, movementX: dx * k, movementY: dy * k });
  }, { passive: false });
  cv.addEventListener('touchend', e => {
    e.preventDefault(); if (!tch || e.touches.length) return;
    clearTimeout(tch.lp); if (tch.long) { tch = null; drag = null; return; }
    // 縮放結束：不算點擊（原本可能被當成點空白處、把手上的東西放回去），也不留慣性
    if (tch.pinched) { if (state === 'inspect' && insp && drag && drag.page && drag.page.started) { insp.def.pages.dragEnd(); pagerSync(insp.def); } if (insp) insp.vx = insp.vy = 0; tch = null; drag = null; return; }
    const still = !tch.drag, tap = still && evT(e) - tch.t0 < LONG_MS, x = still ? tch.x0 : tch.lx, y = still ? tch.y0 : tch.ly;
    if (state === 'play') { drag = null; if (tap) tapAt(x, y); else if (still) longView(tch); }   // 按著不動超過長按時間才放開、計時器卻還沒輪到：照長按算，不會變成沒反應
    else {
      // 放開後的慣性設上限：最多再滑約 15°，不會甩一下就一直轉
      if (insp) { const V = 12; insp.vx = Math.max(-V, Math.min(V, insp.vx || 0)); insp.vy = Math.max(-V, Math.min(V, insp.vy || 0)); }
      onUp({ clientX: x, clientY: y, button: 0, target: cv });
    }
    tch = null;
  }, { passive: false });
  addEventListener('touchcancel', () => { if (tch) { clearTimeout(tch.lp); tch = null; drag = null; } });   // 來電、系統手勢打斷：這一下不算
  $('mExit').addEventListener('click', () => { AU.play('ui'); if (state === 'inspect') putBack(false); else leave(false); });
  $('stand').addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); if (state === 'play' && P.sit) { AU.play('ui'); G.tapReset(); G.toggleSit(); } });
  $('mMenu').addEventListener('click', () => { AU.play('ui'); setState('pause'); });
  cv.addEventListener('contextmenu', e => e.preventDefault());
  // 滾輪：拿在手上時調遠近；走動時拉近視角（望遠）；近看時靠近／退後
  cv.addEventListener('wheel', e => { e.preventDefault(); zoomBy(e.deltaY * .0012); }, { passive: false });  addEventListener('keydown', e => {
    // 打字機輸入文字時只有 Esc 有作用：離開輸入框、回到坐著（2.4）
    if (e.target.tagName === 'INPUT') { if (e.code === 'Escape') { e.target.blur(); leave(false); } return; }
    keys.add(e.code);
    if (e.code === 'KeyH' && state === 'play') { helpOn = !helpOn; return; }
    if (state === 'play') {
      if (e.code === 'KeyE') { if (P.sit && !hover) { if (!e.repeat && performance.now() - Math.max(sitAt, hovAt) > 500) G.toggleSit(); return; } if (MOUSE && !hover) return; interact(); }
      if (e.code === 'KeyV' && hover && !e.repeat) second(hover);   // V＝拿起（拿得起來的才有）
      if (e.code === 'Space' && P.sit) G.toggleSit();
      if (e.code === 'Tab') { e.preventDefault(); }
      // 滑鼠鎖定已解除時（Esc 放回、關檢視之後）按 Esc 開選單
      if (e.code === 'Escape' && !locked && performance.now() - pausedAt > 350) { AU.play('ui'); setState('pause'); }
    } else if (state === 'inspect') {
      if (((e.code === 'KeyE' || e.code === 'KeyV') && !e.repeat) || e.code === 'Escape') { putBack(e.code !== 'Escape'); return; }   // 按住不放的連發不算（不然拿起來馬上又放回去）
      if (e.code === 'KeyF' && insp.def.second) runSecond();
      else if (e.code === 'KeyF' && insp.def.alt) { insp.def.alt.run(); }
      if ((e.code === 'ArrowRight' || e.code === 'ArrowLeft') && insp.def.pages) turnPage(e.code === 'ArrowRight' ? 1 : -1);
    } else if (state === 'focus' && foc && foc.name === 'typewriter') {
      if (e.code === 'Escape') leave(false);
      else if (e.code === 'Enter' && typing) finishTyping();
      // 開始打可見字元才聚焦輸入框（不一進來就搶焦點）
      else if (e.key && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) qIn.focus({ preventScroll: true });
    } else if (state === 'focus' || state === 'card') {
      if (e.code === 'KeyE' || e.code === 'Escape') leave(e.code === 'KeyE');
    } else if (state === 'pause' && e.code === 'Escape' && performance.now() - pausedAt > 350) { AU.play('ui'); setState('play'); if (!noLock && !TOUCH) ui.resume.classList.add('on'); }
    if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
  });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());

  /* ---------- 互動 ---------- */
  const ray = new T.Raycaster(); ray.far = 2.3; ray.layers.enable(G.batchLayer);   // 書架上的書畫成一整塊，自己的網格在另一層（batch.js）
  // 拿在手上的東西移到展示層（viewer.js：另一張疊在上面的畫布），不會卡進桌子或牆
  const center = new T.Vector2(0, 0);
  // 12-09 渲染優化：r128 的網格射線會先把整個網格的三角形全部算完才看距離（垃圾桶 22 萬面），
  // 所以先用包圍球剔掉「在 far 之外」或「射線根本碰不到」的網格，剩下的才交給 three（結果完全一樣）
  const _sph = new T.Sphere(), _cand = [];
  function nearHits(far) {
    const o0 = ray.ray.origin; _cand.length = 0;
    for (const m of G.hitList) {
      const g = m.geometry;
      if (!g || m.isInstancedMesh || m.isSkinnedMesh || m.morphTargetInfluences) { _cand.push(m); continue; }
      if (g.boundingSphere === null) g.computeBoundingSphere();
      _sph.copy(g.boundingSphere).applyMatrix4(m.matrixWorld);
      if (o0.distanceTo(_sph.center) - _sph.radius > far) continue;
      if (ray.ray.distanceSqToPoint(_sph.center) > _sph.radius * _sph.radius) continue;   // three 自己也是這樣先擋掉
      _cand.push(m);
    }
    return _cand;
  }
  // 鏡頭沒動（0.1 mm／0.006°以內）、也沒有東西正在放回去時，0.25 秒內沿用上一次的結果
  let _pk = -1e9, _ph = null; const _pp = new T.Vector3(1e9, 0, 0), _pq = new T.Quaternion();
  function pickCenter() {
    const now = performance.now();
    if (now - _pk < 250 && !returning.length && cam.position.distanceToSquared(_pp) < 1e-8 && cam.quaternion.angleTo(_pq) < 1e-4) return _ph;
    _pk = now; _pp.copy(cam.position); _pq.copy(cam.quaternion);
    const far = reach(); ray.setFromCamera(center, cam); ray.far = far; return (_ph = rootOf(ray.intersectObjects(nearHits(far), false)));
  }
  // 互動距離：坐在扶手椅時 .95 公尺，只對得到手邊的東西（2.5）
  function reach() { const s = P.sit && SEATS[P.sit]; return s && s.reach || 2.3; }
  // 第一個有登記的東西；抽屜裡的東西只有抽屜拉開時才點得到（被擋住就算沒對到）；noFloor：點地板走路時不選地毯
  function rootOf(hits, noFloor) {
    for (const h of hits) {
      const r = h.object.userData.root; if (!r || !r.userData.def) continue;
      if (noFloor && h.point.y <= .03) return null;
      const d = r.userData.def;
      if (d.inDrawer && (!W.drawer || W.drawer.open < .8)) return null;
      return r;
    }
    return null;
  }
  let promptHtml = '', hoverAt = 0;
  // 拿在手上時，每格的游標判斷只對手上那件東西打射線（它畫在最上層；原本每格兩次對整個房間）
  const heldHits = () => insp ? G.hitList.filter(m => m.userData.root === insp.obj) : G.hitList;
  function pickMouse(list) { ray.setFromCamera(mouse, insp ? hcam : cam); ray.far = 10; const h = ray.intersectObjects(list || G.hitList, false)[0]; return h ? h.object.userData.root : null; }
  const verbOf = d => typeof d.verb === 'function' ? d.verb() : d.verb;
  // 提示兩行：名稱／動作。最多兩顆：第一顆（E）＝有動作就是動作，否則「拿起」或「走近看」；第二顆（V）＝有動作又拿得起來的才有「拿起」。固定又沒動作的只有名稱
  // 鍵盤模式放在準星右側；只用滑鼠、觸控模式浮在游標／手指旁，動作是可以點的鈕
  function promptHtml_(d) {
    const a = d.kind === 'view' ? '' : d.kind === 'inspect' ? '拿起' : (verbOf(d) || ''), al = d.alt2 && d.alt2(), b = al ? al.verb : d.hold && d.kind !== 'inspect' ? '拿起' : '', nm = `<b class="pn">${esc(d.name || '')}</b>`;
    if (TOUCH || MOUSE) return nm + `<span class="pa">${a ? `<a href="#" class="pb" data-a="e">${esc(a)}</a>` : ''}${b ? `<a href="#" class="pb" data-a="v">${b}</a>` : ''}</span>`;
    return nm + `<span class="pa">${a ? `<kbd>E</kbd>${esc(a)}` : ''}${b ? `<kbd class="k2">V</kbd>${b}` : ''}</span>`;
  }
  function showPrompt(r, x, y) {
    const html = promptHtml_(r.userData.def); if (html !== promptHtml) { ui.prompt.innerHTML = html; promptHtml = html; }
    if (x != null) { ui.prompt.style.left = Math.min(innerWidth - 180, x + 26) + 'px'; ui.prompt.style.top = Math.max(10, Math.min(innerHeight - 90, y - 20)) + 'px'; }
    else { ui.prompt.style.left = ''; ui.prompt.style.top = ''; }
    ui.prompt.classList.add('on');
  }
  let cardRoot = null;
  function interact() {
    const r = hover; if (!r) return; const d = r.userData.def; _pk = -1e9;   // 用過東西後（開抽屜、東西藏起來）下一格重新判斷準星，不沿用快取
    hintDid('use');
    if (d.kind === 'view') return;   // 固定又沒有動作的：只有名稱
    if (d.kind === 'look') return lookAt(r);
    if (d.kind === 'use') { d.use(); return; }
    if (d.kind === 'inspect') return inspect(r);
    if (d.kind === 'focus') return focus(d.focus);
    if (d.kind === 'card') { if (d.use) d.use(); cardRoot = r; setState('card'); showActions(d, 'leave'); readShow(d, true); }
  }

  /* ---------- 拿起／走近看 的分類（12-10 合併「拿起」「檢視」） ----------
     每件東西只有兩種：
     ・拿得起來的（kind inspect，或有自己的動作又能拿的 def.hold）：只有一種看法「拿起」——真的那一件移到展示層（viewer.js），房間在後面變暗，
       轉動、遠近、讀文字、翻頁、翻面、摺報紙都在手上做；放回去才回到房間
     ・固定的：不能拿。有動作的照舊（開關燈、抽屜、坐下、開窗…）；值得細看的是「走近看」（kind look，鏡頭靠過去）；其餘只顯示名稱（kind view）
     表在這裡一次改完（world.js 各處的登記不動）：欄位同 def.inspect（d 最近距離、s 放大、face 平躺的東西立起來正對鏡頭、yaw／pitch 一拿起的角度） */
  const HOLD_ALSO = {   // 有自己的動作、也拿得起來：兩顆鈕〔動作〕〔拿起〕
    mug: { d: .36, s: 1.4, yaw: -1.55, pitch: .42 }, stamp: { d: .3, s: 1.8, yaw: -.5, pitch: .14 }, radio: { d: .45, s: 1.25, yaw: -.45, pitch: .14 },
    globe: { d: .5, s: 1.15, yaw: -.4, pitch: .1 }, cube: { d: .3, s: 1.9, yaw: -.6, pitch: .4 }, cactus: { d: .34, s: 1.6, yaw: -.4, pitch: .14 } };   // 俯角給小一點：東西在畫面左半邊，俯太多看起來會歪
  const HOLD_NOW = {    // 原本只能看、現在拿得起來
    phonepad: { d: .32, s: 1.5, face: 1 }, addrbook: { d: .36, s: 1.3, face: 1 }, magazines: { d: .5, s: 1, face: 1 }, 'wall.postcard': { d: .3, s: 1.7 },
    'mantel.amphora': { d: .45, s: 1.3, yaw: 0, pitch: .1 }, 'mantel.capital': { d: .4, s: 1.5, yaw: -.3, pitch: .3 } };   // 12-10 深夜：壁爐檯上的陶瓶、柱頭殘塊拿得起來；燭台、壁爐本身不能拿（壁爐是〔點火／熄火〕，12-11 晚起燭台是〔點燃／吹熄〕）
  const LOOK = {        // 固定、值得細看：走近看（yaw 鏡頭左右繞一點、k 距離倍數、up 鏡頭抬高）
    'art.babel': {}, 'art.melencolia': {}, 'art.formosa': {}, herbarium: {}, specimen: {}, bust: { up: .04 }, 'wall.letters': { yawSide: .58, kSide: .9 }, 'wall.keys': {} };   // 信插：右邊緊貼軟木板，正對看時說明字會壓在板上的白便條上 → 橫的畫面鏡頭往右繞（說明背後是板框與空的軟木）；直式手機說明在下面，照舊正對
  G.items.forEach(o => { const d = o.userData.def; if (!d) return; delete d.noView;
    if (HOLD_ALSO[d.id]) { d.hold = 1; d.inspect = d.inspect || HOLD_ALSO[d.id]; }
    else if (HOLD_NOW[d.id]) { d.kind = 'inspect'; d.verb = '拿起'; d.inspect = d.inspect || HOLD_NOW[d.id]; }
    else if (LOOK[d.id]) { d.kind = 'look'; d.verb = '走近看'; d.look = LOOK[d.id]; }
    else if (d.kind === 'view') d.verb = ''; });
  function canHold(d) { return !!d && (d.kind === 'inspect' || !!d.hold); }
  // 第二顆（V）：拿起；def.alt2 有回傳東西時換成那個動作（開著的收音機＝關掉）
  function second(r) { if (!r) return; const al = r.userData.def.alt2 && r.userData.def.alt2(); if (al) { _pk = -1e9; al.use(); return; } if (!canHold(r.userData.def)) return; hover = r; picked = null; ui.prompt.classList.remove('on'); inspect(r); }
  G.canHold = canHold;
  // 提示上的按鈕（只用滑鼠、觸控）：[動作] [拿起]
  ui.prompt.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; e.preventDefault(); e.stopPropagation(); const r = picked || hover; if (!r) return; hover = r; picked = null; ui.prompt.classList.remove('on'); if (b.dataset.a === 'v') second(r); else interact(); });
  ui.prompt.addEventListener('mousedown', e => e.stopPropagation());

  /* ---------- 檢視 ---------- */
  let insp = null; const tmpV = new T.Vector3(), tmpQ = new T.Quaternion(), e3 = new T.Euler(0, 0, 0, 'YXZ'), tmpQ2 = new T.Quaternion();
  function inspect(obj, fromFocus) {
    const d = obj.userData.def, o = d.inspect || {};
    insp = { obj, def: d, parent: obj.parent, pos: obj.position.clone(), quat: obj.quaternion.clone(), scl: obj.scale.clone(), q: new T.Quaternion(), vx: 0, vy: 0, zoom: 1, back: false, fromFocus };
    // 正在飛回原位的又被拿起：沿用它原本的位置紀錄（不然會把「半路上」當成原位）
    { const j = returning.findIndex(x => x.obj === obj); if (j >= 0) { const x = returning.splice(j, 1)[0]; insp.parent = x.parent; insp.pos = x.pos; insp.quat = x.quat; insp.scl = x.scl; } }
    AU.play('pick', G.wp(obj)); G.stage.attach(obj); G.stage.show(d); hintDid('view');   // 真的這一件移到展示層（viewer.js）
    if (d.pages && d.pages.coverHi) d.pages.coverHi(true); if (d.pages && d.pages.hold) d.pages.hold(true);   // 低效模式：封面換回原圖（book.js）
    { const o = d.inspect || {}; let w;
      let hh;
      if (d.book && obj.userData.size) { w = obj.userData.size.w * 2 * (innerWidth < innerHeight ? 1.22 : 1) + .03; /* 直式手機：翻開的書頁往上拱、離鏡頭近，看起來比書背那條線寬，多退一點才放得下整個跨頁 */ hh = obj.userData.size.h + .02; }
      else { const b = visBox(obj), sz = b.getSize(new T.Vector3()); w = Math.max(sz.x, sz.y, sz.z) / Math.max(1e-3, obj.scale.x) * (o.s || 1); hh = w;
        // 12-09 晚 使用者：「檢視常常物品跑出畫面外」→ 模型原點都在底部，原本拿原點去對畫面中央，高的東西上半截就衝出去、轉動也繞著底部甩。
        // 改成以「看得到的外形中心」置中和轉動：ctr＝外形中心在物品自己座標裡的位置，c＝外形中心現在的世界位置（updateInspect 把它慢慢移到鏡頭前）
        // 拿起時會變形的（報紙攤開、信封打開、便條翻面：有 onInspect 的）外框拿起那一刻量不準，原點本來就設計在中央 → 維持原本以原點置中
        if (!d.onInspect) { insp.c = b.getCenter(new T.Vector3()); insp.ctr = obj.worldToLocal(insp.c.clone());
        insp.depth = Math.min(sz.x, sz.y, sz.z) / Math.max(1e-3, obj.scale.x) * (o.s || 1); } }   // 有厚度的東西（花瓶、筆筒）前半部比中心近、看起來更大 → 距離再退半個厚度，薄的紙卡不受影響
      insp.fit = w; insp.fitH = hh;
      if (o.yaw || o.pitch) { insp.yaw = o.yaw || 0; insp.pitch = o.pitch || 0; rotQ(0, 0); }   // 一拿起的角度（立體的東西稍微側一點、俯一點，不是正正地對著）
      // 12-10 使用者：「若不打算做背面，就不要讓人可以翻到背面」→ 薄的紙類（便條、郵票卡、信封、報紙…）沒有「翻面」動作的，只能左右轉約 55°，看不到沒畫的背面
      if (!d.book && !(d.alt && /翻面/.test(d.alt.label || ''))) { const sz = visBox(obj).getSize(new T.Vector3()); if (Math.min(sz.x, sz.y, sz.z) < .15 * Math.max(sz.x, sz.y, sz.z)) insp.yawLim = .95; } }
    if (d.onInspect) d.onInspect();
    setState('inspect'); showActions(d); readShow(d);
  }
  // 拿在手上時底部那一條（不會消失）：只列這件有的動作（2.4）
  function inspHint(d) {
    const hasF = !!(d.alt || (d.second && !(insp && insp.fromFocus))), fl = d.alt ? d.alt.label : d.second ? d.second.label : '';
    if (TOUCH) return d.book ? '<span><kbd>點書頁</kbd>翻頁</span><span><kbd>雙指</kbd>遠近</span>' : '<span><kbd>拖曳</kbd>轉動</span><span><kbd>雙指</kbd>遠近</span>';
    // 12-10 只用滑鼠：放回、文字這些右下已經有可以點的鈕，這裡不再重複列按鍵（原本兩排在 1280 寬、閱讀欄開著時疊在一起）
    if (MOUSE) return (d.book ? '<span><kbd>拖曳書頁</kbd>翻頁</span>' : '') + '<span><kbd>拖曳</kbd>轉動・<kbd style="margin-inline-start:8px">滾輪</kbd>遠近</span>';
    return (d.book ? '<span><kbd>拖曳書頁</kbd>翻頁</span>' : '') + '<span><kbd>拖曳</kbd>轉動・<kbd style="margin-inline-start:8px">滾輪</kbd>遠近</span><span class="sep"></span><span><kbd>E</kbd>放回</span>'
      + (hasF ? `<span><kbd>F</kbd>${esc(fl)}</span>` : '');
  }
  // 物品的第二個動作（例：打字機拿在手上時，按 F 直接坐下來問答）
  function runSecond() {
    if (!insp || !insp.def.second) return;
    const s = insp.def.second, fromFocus = insp.fromFocus;
    putBack(false);
    if (!fromFocus) s.run();
  }
  G.focusOn = name => focus(name);
  function putBack(relock) {
    if (!insp) return; const i = insp; i.back = true; if (i.def.onPut) i.def.onPut(); if (i.def.pages && i.def.pages.hold) i.def.pages.hold(false);
    i.obj.visible = true; returning.push(i); insp = null; hideActions(); readHide(); G.stage.hide();
    if (i.fromFocus) { setState('focus'); showFocusUI(); return; }
    setState('play'); if (relock || TOUCH) lock(); else if (!noLock) ui.resume.classList.add('on');
  }
  const returning = [];
  // 12-11 使用者：「書本質感不合格」→ 東西擺在畫面左半邊、又用廣角看，書會歪成平行四邊形。改成：東西擺在鏡頭正前方，畫的時候再把整張畫面往左平移
  // hcam＝房間鏡頭＋平移；拿在手上的東西，畫（viewer.js）和點選、翻頁方向都用它
  const hcam = new T.PerspectiveCamera(); let holdS = 0; G.holdCam = hcam;
  function syncHold() { hcam.position.copy(cam.position); hcam.quaternion.copy(cam.quaternion); hcam.fov = cam.fov; hcam.aspect = cam.aspect; hcam.near = cam.near; hcam.far = cam.far; hcam.updateMatrixWorld(true); hcam.matrixWorldInverse.copy(hcam.matrixWorld).invert();
    hcam.projectionMatrix.copy(cam.projectionMatrix); hcam.projectionMatrix.elements[8] -= holdS; hcam.projectionMatrixInverse.copy(hcam.projectionMatrix).invert(); }
  function updateInspect(dt) {
    const k = 1 - Math.pow(.0005, dt);
    if (!insp) { holdS += (0 - holdS) * k; syncHold(); }
    if (insp) {
      const o = insp.def.inspect || {}, obj = insp.obj;
      // 12-10 桌機：閱讀欄開著時蓋住右邊一塊 → 拿在手上的東西移到左邊露出來那塊的正中間，寬度不夠就退遠一點，整個看得到（收起時右邊還留一條 34px）
      // 沒有閱讀欄的東西右邊是名稱和說明（viewer.js 的 #cap）→ 一樣讓開
      const cr = G.stage.capRect();
      const pw = Math.max(innerWidth > 700 && rd.el && rd.el.classList.contains('on') ? (rd.el.classList.contains('off') ? 34 : rd.el.offsetWidth) / innerWidth : 0, cr && cr.side ? (innerWidth - cr.left + 24) / innerWidth : 0);
      const ht = Math.tan(cam.fov * Math.PI / 360) * cam.aspect, sT = -Math.max(pw, innerWidth > 900 ? .13 / ht : 0);
      holdS += (sT - holdS) * k; syncHold();
      const dist = Math.max(o.d || .5, fitDist(insp.fit || .3, 1.12, insp.fitH || 0) + (insp.depth || 0) / 2, (insp.fit || .3) / 2 / (ht * Math.max(.4, 1 - pw)) * 1.12 + (insp.depth || 0) / 2);
      // 12-10 晚 使用者：「手機檢視物品都很容易被擠到上面，下方文字不該擠到物件空間，應該是上浮一層」→ 手機的文字面板只浮在上層，拿在手上的東西不再往上推、不再退遠
      // 12-11 例外：整張白紙的大東西（報紙）在手機直拿時會蓋住底下的名稱和說明（白字壓白紙）→ 個別物件可以給 inspect.upT（往上挪，單位＝半個畫面高）、farT（退遠的倍數）；其他東西照舊
      const pt = TOUCH && innerHeight > innerWidth, dd = dist * (pt && o.farT || 1), up = pt && o.upT ? o.upT * Math.tan(cam.fov * Math.PI / 360) * dd * insp.zoom : 0;
      tmpV.set(0, up, -dd * insp.zoom).applyQuaternion(cam.quaternion).add(cam.position);
      if (insp.ctr) insp.c.lerp(tmpV, k); else obj.position.lerp(tmpV, k);
      if (!drag && (Math.abs(insp.vx) + Math.abs(insp.vy)) > .3) { rotQ(insp.vx * dt * 60, insp.vy * dt * 60); const f = Math.pow(.8, dt * 60); insp.vx *= f; insp.vy *= f; }
      const rx = o.face ? Math.PI / 2 - (o.tilt ?? .32) : (o.rx || 0);
      e3.set(rx, o.ry || 0, o.rz || 0);
      tmpQ.setFromEuler(e3).premultiply(insp.q).premultiply(cam.quaternion); obj.quaternion.slerp(tmpQ, Math.max(k, drag ? .6 : k));
      tmpV.setScalar(o.s || 1); obj.scale.lerp(tmpV, k);
      if (insp.ctr) obj.position.copy(insp.ctr).multiply(obj.scale).applyQuaternion(obj.quaternion).negate().add(insp.c);   // 外形中心釘在 c：怎麼轉、怎麼縮放都留在畫面中央
    }
    for (let j = returning.length - 1; j >= 0; j--) {
      const i = returning[j], obj = i.obj;
      i.parent.updateMatrixWorld(true);
      tmpV.copy(i.pos).applyMatrix4(i.parent.matrixWorld);
      i.parent.getWorldQuaternion(tmpQ2); tmpQ.copy(tmpQ2).multiply(i.quat);
      obj.position.lerp(tmpV, k); obj.quaternion.slerp(tmpQ, k); obj.scale.lerp(i.scl, k);
      if (obj.position.distanceTo(tmpV) < .003) { G.stage.detach(obj, i.parent); obj.position.copy(i.pos); obj.quaternion.copy(i.quat); obj.scale.copy(i.scl); returning.splice(j, 1); AU.play('place', G.wp(obj));
        if ((TOUCH || G.LOW) && i.def.pages && i.def.pages.freeGpu) i.def.pages.freeGpu();
        if (i.def.pages && i.def.pages.coverHi && !(insp && insp.obj === obj)) i.def.pages.coverHi(false); }   // 手機：書放回去，書頁佔的顯示記憶體放掉（book.js）
    }
  }
  // 物品寬度 w（公尺）要完整放進畫面時，鏡頭至少要多遠
  // 只算看得到的網格的外框（換上模型後，被藏起來的簡化替代零件還留在節點底下，Box3.setFromObject 會把它們也算進去）
  function visBox(obj) {
    const b = new T.Box3(), tb = new T.Box3(); obj.updateMatrixWorld(true);
    (function walk(o) { if (!o.visible) return; if (o.isMesh && o.geometry) { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); b.union(tb.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld)); } o.children.forEach(walk); })(obj);
    return b.isEmpty() ? b.setFromObject(obj) : b;
  }
  function fitDist(w, margin = 1.12, h = 0) { const vt = Math.tan(cam.fov * Math.PI / 360), ht = vt * cam.aspect; return Math.max((w / 2) / ht, (h / 2) / (vt * .82)) * margin; }
  // 書頁朝向鏡頭時才可以翻（轉到背面就不行）
  function readable(obj) { const up = new T.Vector3(0, 1, 0).applyQuaternion(obj.getWorldQuaternion(new T.Quaternion())); const to = cam.position.clone().sub(obj.getWorldPosition(new T.Vector3())).normalize(); return up.dot(to) > .3; }
  // 書口在螢幕上的方向（從書背指向書口），翻頁的拖曳方向依這個判斷，書轉了也對
  function pageDir(obj) { const w = (obj.userData.size || { w: .2 }).w, a = obj.localToWorld(new T.Vector3(0, 0, 0)).project(hcam), b = obj.localToWorld(new T.Vector3(w, 0, 0)).project(hcam); const dx = (b.x - a.x) * innerWidth / 2, dy = -(b.y - a.y) * innerHeight / 2, l = Math.hypot(dx, dy) || 1; return { x: dx / l, y: dy / l }; }
  // 軌跡球式轉動：在鏡頭座標裡轉，往哪拖、正面就往哪轉
  const qA = new T.Quaternion(), qB = new T.Quaternion(), AX = new T.Vector3(1, 0, 0), AY = new T.Vector3(0, 1, 0);
  // 轉盤式：左右拖＝繞物品自己的直立軸轉，上下拖＝前後傾（最多約 75°），不會越轉越歪
  function rotQ(px, py) {
    const k = .0045;
    insp.yaw = (insp.yaw || 0) + px * k; if (insp.yawLim) insp.yaw = Math.max(-insp.yawLim, Math.min(insp.yawLim, insp.yaw));
    insp.pitch = Math.max(-1.3, Math.min(1.3, (insp.pitch || 0) + py * k));
    qB.setFromAxisAngle(AX, insp.pitch); qA.setFromAxisAngle(AY, insp.yaw);
    insp.q.copy(qB).multiply(qA);
  }
  function spin(mx, my) { if (!insp) return; rotQ(mx, my); insp.vx = insp.vx * .6 + mx * .4; insp.vy = 0; insp.lastMove = performance.now(); }
  function pagePx(obj) {
    const w = (obj.userData.size || { w: .2 }).w, a = new T.Vector3(0, 0, 0), b = new T.Vector3(w, 0, 0);
    obj.localToWorld(a).project(hcam); obj.localToWorld(b).project(hcam);
    return Math.max(80, Math.hypot((a.x - b.x) * innerWidth / 2, (a.y - b.y) * innerHeight / 2));
  }
  function turnPage(d) { const pg = insp && insp.def.pages; if (!pg) return; if (!pg.turn(d) && insp.def.book) AU.play('ui'); pagerSync(insp.def); }

  /* ---------- 檢視時的操作提示（不擋畫面，只有放回去和連結） ---------- */
  const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  // 右下角動作：桌機只放「離開」這類一定要看得到的；觸控拿在手上時是三顆大鈕「翻面」「讀文字」「放回」（2.9）
  // extra：[[文字, 函式]]（筆電的外部連結等）
  function showActions(d, kind, extra) {
    const btn = (id, k, t) => `<a class="k" href="#" data-act="${id}">${TOUCH ? '' : `<kbd>${k}</kbd>`}${esc(t)}</a>`;
    let h = '';
    if (kind === 'leave') h = (TOUCH ? '' : btn('leave', foc && foc.name === 'typewriter' ? 'Esc' : 'E', '離開'));
    else if ((TOUCH || MOUSE) && d) { if (d.alt || (d.second && !(insp && insp.fromFocus))) h += btn('f', 'F', d.alt ? d.alt.label : d.second.label); h += btn('put', 'E', '放回'); }   // 12-09 晚：只用滑鼠也要有鈕，不能還得按鍵盤
    (extra || []).forEach(([t], i) => { h += `<a class="k" href="#" data-act="x${i}"><kbd>↗</kbd>${esc(t)}</a>`; });
    ui.act.innerHTML = h; ui.act._extra = extra || []; ui.act._fl = d && d.alt && kind !== 'leave' && /data-act="f"/.test(h) ? d.alt.label : undefined;
    pagerSync(kind !== 'leave' && d);
    ui.act.classList.toggle('on', !!h);
    // 拿起時自動唸旁白：內容沒畫在東西上（drawn）而且 46 字內才唸，有畫的交給讀文字面板（2.4）
    const c = d && d.card && kind !== 'leave' ? d.card() : null;
    if (c && !d.book && !d.drawn) { const tx = G.strip(c.body || '').replace(/\n/g, ' ').trim(); if (tx && tx.length <= 46 && !/@|http|【/.test(tx)) G.sayText(tx); }
  }
  ui.act.addEventListener('click', e => {
    const a = e.target.closest('[data-act]'); if (!a) return; e.preventDefault(); e.stopPropagation(); const k = a.dataset.act;
    if (k === 'leave') leave(false); else if (k === 'put') putBack(false);
    else if (k === 'f') { if (insp && insp.def.second && !insp.fromFocus) runSecond(); else if (insp && insp.def.alt) insp.def.alt.run(); }
    else if (k[0] === 'x') { const x = (ui.act._extra || [])[+k.slice(1)]; if (x) x[1](); }
  });
  function hideActions() { ui.act.classList.remove('on'); pagerSync(null); }
  // 12-10 使用者：「手機版根本無法翻頁」→ 手機上拿著書時，畫面下方兩顆大鈕翻頁（拖書頁一不小心就變成轉書）
  const pager = document.createElement('div'); pager.id = 'pager';
  pager.innerHTML = '<a class="k" href="#" data-p="-1" aria-label="上一頁">‹ 上一頁</a><span class="pn"></span><a class="k" href="#" data-p="1" aria-label="下一頁">下一頁 ›</a>';
  document.body.appendChild(pager);
  pager.addEventListener('click', e => { const a = e.target.closest('[data-p]'); if (!a) return; e.preventDefault(); e.stopPropagation();
    const d = +a.dataset.p, go = n => { if (!insp || !insp.def.pages) return; if (!insp.def.pages.isOpen() && n < 12) { setTimeout(() => go(n + 1), 120); return; } turnPage(d); };   // 書還在打開的途中就按：等它打開再翻
    go(0); });
  ['touchstart', 'mousedown', 'mouseup'].forEach(t => pager.addEventListener(t, e => e.stopPropagation()));
  function pagerSync(d) {
    const on = !!(TOUCH && d && d.book && d.pages && d.pages.count > 1); pager.classList.toggle('on', on); if (!on) return;
    const p = d.pages.page(), n = d.pages.count; pager.querySelector('.pn').textContent = `${p + 1}／${n}`;
    pager.querySelector('[data-p="-1"]').classList.toggle('dis', p <= 0); pager.querySelector('[data-p="1"]').classList.toggle('dis', p >= n - 1);
  }

  /* ---------- 讀文字面板（2.6）：拿起有字的東西時右側滑出；可捲動、選取、複製；收起會記住，T 開關 ---------- */
  const rd = { el: $('read'), d: null, key: '' };
  const readCard = d => { try { return d && d.card ? d.card() : null; } catch (e) { return null; } };
  function readHas(d) { const c = readCard(d); return !!(c && G.strip(c.body || '').trim()); }
  function readHtml(d) {
    const c = readCard(d), vt = window.viewTextFor ? window.viewTextFor(d) : '';
    let pg = '';
    if (d.book && d.pages && d.pages.count) { const t = d.pages.page(), n = d.pages.count * 2; pg = `<p class="rpg">${Math.min(n, t * 2 + 1)}–${Math.min(n, t * 2 + 2)}／${n}</p>`; }
    const ttl = (c && c.t) || d.title || d.name || '';
    // 12-10 晚：書架的原文書副標跟書名一樣（Nicomachean Ethics 印兩次）→ 副標跟標題相同就不印
    return (vt ? `<p class="rvt">${esc(vt)}</p>` : '') + `<h3>${esc(ttl)}</h3>` + (c && c.sub && c.sub.trim() !== ttl.trim() ? `<p class="rsub">${esc(c.sub)}</p>` : '') + `<div class="rb">${(c && c.body) || ''}</div>` + pg;
  }
  // 12-10 深夜 使用者：「我不太懂為啥一定要把文字額外做在旁邊？」「你可以先單純移除就好，書本那些的也是」→ 閱讀欄整個拿掉：index.html 的 #read 已刪（rd.el 是 null），
  // 這裡一律不開；「文字」鈕、T 鍵也拿掉。拿在手上、走近看時只剩名稱＋一兩句旁白（viewer.js 的 #cap，沒有底色）
  function readShow(d, force) {
    return;
    if (!rd.el || !d) return; rd.d = d;
    if (!readHas(d) && !force) { readHide(); return; }
    // 12-10 使用者：「那個讀文字到底是什麼鬼東西？」→ 原本先 readSync 再加 on，readSync 看到面板沒開就跳過，面板永遠是空的。先開再填
    rd.el.classList.add('on'); rd.key = ''; readSync(); readLabel();
    rd.el.classList.toggle('off', readOff()); rd.el.setAttribute('aria-hidden', 'false'); document.body.classList.toggle('reading', !readOff());
    ui.tw.classList.remove('on');   // 跟打字機題目欄都在右側，不同時開
  }
  function readSync() { if (!rd.d || !rd.el.classList.contains('on')) return; const h = readHtml(rd.d); if (h !== rd.key) { rd.key = h; rd.el.querySelector('.rin').innerHTML = h; } }
  // 面板邊上那條：開著時是「收起」，收起時是「展開文字」（原本固定寫「讀文字」，看不出是做什麼的）
  // 12-10 使用者（手機截圖）：「這 UI 小卡拿掉，超醜」→ 手機上文字不自動出來，按「文字」才在畫面下方疊一層暗色字幕（跟檢視的說明同一種樣子），再按一次收掉
  const readOff = () => TOUCH ? !rd.touchOn : !!SET.readOff;
  function readLabel() { const b = rd.el && rd.el.querySelector('.rtog'); if (b) b.textContent = readOff() ? (TOUCH ? '▴ 展開文字' : '展開文字') : (TOUCH ? '▾ 收起' : '收起'); }
  G.readShow = d => readShow(d, true); G.readHide = () => readHide();
  function readHide() { if (!rd.el) return; rd.el.classList.remove('on'); rd.el.setAttribute('aria-hidden', 'true'); rd.d = null; document.body.classList.remove('reading'); }
  function readToggle() {
    return;
    const d = insp ? insp.def : rd.d; if (!d) return;
    if (TOUCH) { rd.touchOn = !rd.touchOn; if (!rd.el.classList.contains('on')) { readShow(d, true); return; } }
    else { if (!rd.el.classList.contains('on')) { SET.readOff = 0; saveSet(); readShow(d, true); return; } SET.readOff = SET.readOff ? 0 : 1; saveSet(); }
    rd.el.classList.toggle('off', readOff()); readLabel(); document.body.classList.toggle('reading', !readOff()); AU.play('ui');
  }
  if (rd.el) {
    rd.el.querySelector('.rtog').addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); readToggle(); });
    rd.el.addEventListener('mousedown', e => e.stopPropagation()); rd.el.addEventListener('mouseup', e => e.stopPropagation());
  }
  // 電話旁的「複製」（讀文字面板、選單底部、打字機答案共用）
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('button.copy[data-copy]'); if (!b) return; e.preventDefault(); e.stopPropagation();
    const t = b.dataset.copy, ok = () => { G.toast && G.toast('已複製'); AU.play('ui'); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(ok, () => { }); else { try { const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); ok(); } catch (er) { } }
  }, true);

  /* ---------- 近看（打字機、筆電、軟木板） ---------- */
  let foc = null; const focPos = new T.Vector3(), focLook = new T.Vector3(), camLook = new T.Vector3();
  const FOCUS = {
    typewriter: () => { const p = W.tw.paper.getWorldPosition(new T.Vector3()); const q = W.tw.root.getWorldQuaternion(new T.Quaternion()); const port = innerWidth < innerHeight, d = Math.max(.36, fitDist(.3, 1.1, .3)) * (port ? .92 : 1); const rt = new T.Vector3(innerWidth > 700 ? .15 * d / .36 : 0, 0, 0).applyQuaternion(q);
      // 12-10 使用者：「手機介面打字上緣被截斷」→ 直式手機下半部是問題欄，紙上的字在畫面最上緣被切掉；鏡頭往上看、退一點，紙上打的字落在上半部中間
      const ly = port ? .065 : -.06; return { pos: p.clone().add(new T.Vector3(0, .08 * d / .36 + (port ? .05 : 0), d).applyQuaternion(q)).add(rt), look: p.clone().add(new T.Vector3(0, ly, 0)).add(rt) }; },   // 桌機：問題欄在右側，鏡頭往右挪讓打字機落在左半邊
    // 12-10：閱讀欄開著（看「作品」時）→ 螢幕移到沒被蓋住的那一塊中間：桌機往左、退遠一點放得下；手機往上
    laptop: () => { const sc = W.lp.screen, q = sc.getWorldQuaternion(new T.Quaternion()), p = sc.getWorldPosition(new T.Vector3()), n = new T.Vector3(0, 0, 1).applyQuaternion(q);
      const on = rd.el && rd.el.classList.contains('on') && !rd.el.classList.contains('off'), vt = Math.tan(cam.fov * Math.PI / 360), ht = vt * cam.aspect;
      const pw = on && innerWidth > 700 ? rd.el.offsetWidth / innerWidth : 0, pf = on && innerWidth <= 700 ? Math.min(.5, rd.el.offsetHeight / innerHeight) * .8 : 0;
      const d = Math.max(.27, fitDist(.31, 1.06, .2), .155 / (ht * Math.max(.4, 1 - pw)) * 1.06);
      const rt = new T.Vector3(1, 0, 0).applyQuaternion(q).multiplyScalar(pw ? pw * ht * d : innerWidth > 900 ? .085 : 0).add(new T.Vector3(0, 1, 0).applyQuaternion(q).multiplyScalar(-pf * vt * d));
      return { pos: p.clone().add(n.multiplyScalar(d)).add(rt), look: p.clone().add(rt) }; },
    // 12-10 月曆：鏡頭正對下半張（日期格），整張日期格剛好放滿、看得清鉛筆字；滾輪可再拉近
    calendar: () => { const c = W.cal, s = W.calSize; c.updateMatrixWorld(); const q = c.getWorldQuaternion(new T.Quaternion()), ctr = c.localToWorld(new T.Vector3(0, -s.h * .5, .004)), n = new T.Vector3(0, 0, 1).applyQuaternion(q);
      const d = Math.max(.16, fitDist(s.w * 1.08, 1.06, s.h * 1.04)); return { pos: ctr.clone().add(n.multiplyScalar(d)), look: ctr }; },
    // 12-11：板子搬到閱讀區上方，位置改從板子本身算（舊的寫死座標會對到壁爐）；右邊沒有文字欄了，正對中間
    corkboard: () => { const c = W.cork.getWorldPosition(new T.Vector3()), n = W.cork.getWorldDirection(new T.Vector3()), d = Math.min(3.6, Math.max(.5, fitDist(1.24, cam.aspect < 1 ? 1.03 : 1.04, .8)));   // 12-11 v4 協調：原本最近 1.1 公尺、板子只佔畫面三成 → 橫的照高度塞滿（約八成高）、直的照寬度塞滿
      return { pos: c.clone().addScaledVector(n, d), look: c }; },   // 12-11 配置 v4：板子從左牆搬到前牆 → 相機照板子正面朝向（本地 +z）往外退，不再寫死 +x
  };
  /* 走近看（固定、值得細看的東西：掛畫、地圖、標本、胸像…）：鏡頭的位置從外框算。
     靠牆的薄東西正對它朝房間的那一面；立體的從它的正面看。右邊（直式手機是下面）有名稱和說明，東西擺在沒被蓋住的那一塊中間 */
  function lookPose(r) {
    const o = r.userData.def.look || {}, b = visBox(r), c = b.getCenter(new T.Vector3()), sz = b.getSize(new T.Vector3());
    const thinX = sz.x < .35 * Math.max(sz.y, sz.z) && sz.x <= sz.z, thinZ = !thinX && sz.z < .35 * Math.max(sz.x, sz.y), n = new T.Vector3();
    if (thinX) n.set(c.x > 0 ? -1 : 1, 0, 0); else if (thinZ) n.set(0, 0, c.z > 0 ? -1 : 1);
    else { n.set(0, 0, 1).applyQuaternion(r.getWorldQuaternion(new T.Quaternion())).setY(0); if (n.lengthSq() < 1e-4) n.set(-c.x, 0, -c.z); n.normalize(); }
    const cr = G.stage.capRect(), side = cr && cr.side, yaw = (o.yaw || 0) + (side && o.yawSide || 0);   /* yawSide：只有說明在右邊（橫的畫面）時才繞，直式手機說明在下面，照舊正對 */
    if (yaw) n.applyAxisAngle(AY, yaw);
    const w = (thinX ? sz.z : thinZ ? sz.x : Math.max(sz.x, sz.z)) * 1.12, h = sz.y * 1.12, vt = Math.tan(baseFov() * Math.PI / 360), ht = vt * cam.aspect;
    const pw = cr && cr.side ? (innerWidth - cr.left + 24) / innerWidth : 0, pf = cr && !cr.side ? Math.min(.4, cr.height * .8 / innerHeight) : 0;
    const d = Math.max(.28, (w / 2) / (ht * (1 - pw)) * 1.06, (h / 2) / (vt * .86 * (1 - pf)) * 1.06) * (side && o.kSide || o.k || 1);
    const sh = new T.Vector3().crossVectors(AY, n).normalize().multiplyScalar(pw * ht * d); sh.y -= pf * vt * d;
    return { pos: c.clone().addScaledVector(n, d).add(sh).add(new T.Vector3(0, o.up || 0, 0)), look: c.clone().add(sh) };
  }
  FOCUS.look = () => lookPose(foc.obj);
  function lookAt(r) {
    readHide(); G.stage.caption(r.userData.def, true);
    foc = { name: 'look', obj: r, ...lookPose(r) };
    camLook.copy(cam.position).add(new T.Vector3(0, 0, -1).applyQuaternion(cam.quaternion));
    setState('focus'); showFocusUI(); AU.play('ui');
  }
  function focus(name) {
    // 打字機：站著按時先坐下，鏡頭到位後再推到紙前（2.5）
    if (name === 'typewriter' && P.sit !== 'desk') { if (P.sit) G.toggleSit(); G.toggleSit('desk'); setTimeout(() => { if (state === 'play') focus('typewriter'); }, 650); return; }
    readHide();
    foc = { name, ...FOCUS[name]() };
    camLook.copy(cam.position).add(new T.Vector3(0, 0, -1).applyQuaternion(cam.quaternion));
    setState('focus'); showFocusUI();
    if (name === 'laptop') { AU.play('click', G.wp(W.lp.root)); drawScreen(); }
    if (name === 'typewriter') AU.play('paper', G.wp(W.tw.root));
    G.say(name, { once: 1 });
  }
  function showFocusUI() {
    if (!foc) return;
    if (foc.name === 'typewriter') { ui.tw.classList.add('on'); hideActions(); }   // 題目欄自己寫「Esc 離開」；輸入框點了或開始打字才聚焦
    if (foc.name === 'laptop') showActions(null, 'leave', scr.win && scr.win.id === 'site' ? [[SITE.label, openSite]] : null);   // 開著「個人網站」視窗時，右下多一顆開新分頁的鈕
    if (foc.name === 'corkboard' || foc.name === 'calendar' || foc.name === 'look') showActions(null, 'leave');
  }
  function leave(relock) {
    if (state === 'card') { const d = cardRoot && cardRoot.userData.def; cardRoot = null; if (d && d.onLeave) d.onLeave(); hideActions(); readHide(); setState('play'); if (relock) lock(); else if (!noLock) ui.resume.classList.add('on'); return; }
    if (state !== 'focus') return;
    if (foc.name === 'laptop') closeWin(true);
    foc = null; ui.tw.classList.remove('on'); hideActions(); stopTyping(true);
    setState('play'); if (relock) lock(); else if (!noLock) ui.resume.classList.add('on');
  }
  function focusClick() {
    if (foc.name === 'laptop') { ray.setFromCamera(mouse, cam); const h = ray.intersectObject(W.lp.screen)[0]; if (h) screenClick(h.uv.x * 1024, (1 - h.uv.y) * 640); return; }
    if (foc.name === 'corkboard') { const r = pickMouse(cardMeshes()); if (r) { inspect(r, true); } }
    if (foc.name === 'typewriter' && typing) finishTyping();   // 打字動畫中點一下紙，直接打完
  }
  // 便條裡面還有翻面用的內層群組 → 往下找到所有網格
  const cardMeshes = () => { const a = []; (W.cards || []).forEach(c => c.traverse(o => { if (o.isMesh) a.push(o); })); return a; };

  /* ---------- 打字機：問答 ---------- */
  const qList = $('twlist'), qIn = $('twq');
  // 12-09：題目、答案都來自 data.js 的 CONTENT.qa；答案裡的 {phone} 換成電話；關鍵字還是佔位的不拿來比對
  const QA9 = (CONTENT.qa || []).map(x => ({ q: x.q, k: (x.k || []).filter(k => k && !/^【/.test(k)), a: G.fillText((x.a || []).join('\n')) }));
  qList.innerHTML = QA9.map((x, i) => `<span class="q" role="button" tabindex="0" style="--i:${Math.min(i, 14)}">${esc(x.q)}</span>`).join('');
  qList.addEventListener('click', e => { const b = e.target.closest('.q'); if (b) { qList.querySelectorAll('.q.on').forEach(x => x.classList.remove('on')); b.classList.add('on', 'done'); ask(b.textContent); } });
  qList.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.closest('.q')) e.target.click(); });
  $('twgo').addEventListener('click', () => $('twform').requestSubmit());
  $('twform').addEventListener('submit', e => { e.preventDefault(); if (typing) { finishTyping(); return; } const v = qIn.value.trim(); if (v) { ask(v); qIn.value = ''; } });
  let misses = 0;
  function match(q) {
    const n = q.toLowerCase().replace(/[？?！!。，,\s]/g, '');
    let best = null, bs = 0;
    QA9.forEach(x => { let s = 0; if (x.q.replace(/[？?]/g, '') === q.replace(/[？?]/g, '')) s = 100; x.k.forEach(k => { if (n.includes(k.toLowerCase().replace(/\s/g, ''))) s += 2 + k.length * .1; }); if (s > bs) { bs = s; best = x; } });
    if (best) return best.a;
    const fb = CONTENT.fallback || ['']; return G.fillText(fb[Math.min(misses++, fb.length - 1)]);   // 第一次沒對到用第一句，之後用第二句
  }
  // 12-10 深夜 使用者：「就在物體上看不行？」→ 回答只打在紙上，題目欄下方不再印一次（#twa 已從 index.html 拿掉；下面照舊寫進這個空殼，什麼都不會出現）
  const twa = { textContent: '', innerHTML: '' };
  function twaHtml(a) { let h = esc(a).replace(/\n/g, '<br>'); if (OWNER.hasPhone()) h = h.split(esc(OWNER.phone())).join(G.phoneHtml().replace(/^<p class="tel">|<\/p>$/g, '')); return h; }
  let typing = null;
  function ask(q) {
    stopTyping(); const a = match(q); AU.play('ui');
    typing = { q, a, n: 0, t: 0, line: 0 }; G.drawPaper(q, a, 0); twa.textContent = '';
    W.tw.off = 0;
  }
  function finishTyping() { if (!typing) return; const p = G.wp(W.tw.root); AU.play('carriage', p); W.tw.off = 0; G.drawPaper(typing.q, typing.a); twa.innerHTML = twaHtml(typing.a); typing = null; }
  function stopTyping(clear) { if (typing && !clear) { G.drawPaper(typing.q, typing.a); twa.innerHTML = twaHtml(typing.a); } typing = null; if (clear) twa.textContent = ''; }
  function updateTyping(dt) {
    // 12-10 晚 使用者：「打字時看起來是破損，零件沒實際切好、只是硬拆」→ typewriter.glb 的滑架是從整塊模型硬切出來的，一移動就露出切口；
    // 建模重切（補切口、補機身底下的滑軌）之前先不移動滑架，W.tw.carriageOk 由重切好的模型設 true
    if (W.tw && W.tw.carriage && W.tw.carriageOk) {
      const c = W.tw.carriage.position, tx = W.tw.x0 + (W.tw.off || 0), d = tx - c.x;
      if (d > .004) { W.tw.cv = Math.min((W.tw.cv || 0) + dt * 2.2, .55, Math.sqrt(2 * 3 * d) + .02); c.x = Math.min(tx, c.x + W.tw.cv * dt); }
      else { W.tw.cv = 0; c.x += d * (1 - Math.exp(-dt * 45)); }
    }
    if (!typing) return; typing.t += dt;
    const p = G.wp(W.tw.root);
    let dirty = false;
    while (typing && typing.t > (typing.gap || .045)) {
      typing.t -= (typing.gap || .045); typing.gap = .034 + Math.random() * .03; const ch = typing.a[typing.n]; typing.n++; dirty = true;
      if (ch === '\n') { AU.play('carriage', p); W.tw.off = 0; typing.t -= .4; }
      else if (ch === ' ' || ch === '，' || ch === '。') { AU.play('space', p); }
      else { AU.play('key', p); const kk = W.twKeys[(Math.random() * W.twKeys.length) | 0]; kk.position.y -= .006; setTimeout(() => kk.position.y += .006, 70); }
      W.tw.off = Math.max(-.09, (W.tw.off || 0) - .0028);
      if (W.tw.off <= -.09) { AU.play('bell', p); setTimeout(() => AU.play('carriage', p), 120); W.tw.off = 0; typing.t -= .4; }
      twa.textContent = typing.a.slice(0, typing.n);
      if (typing.n >= typing.a.length) { AU.play('carriage', p); W.tw.off = 0; G.drawPaper(typing.q, typing.a); twa.innerHTML = twaHtml(typing.a); typing = null; dirty = false; }
    }
    if (dirty && typing) G.drawPaper(typing.q, typing.a, typing.n);
  }

  /* ---------- 筆電螢幕 ---------- */
  const scr = { win: null, hits: [], sel: -1 };
  // 12-10：桌面兩個圖示。「個人網站」開一個視窗：有截圖（resume.site().shot）就放首屏截圖、點畫面開新分頁；沒有截圖（預設）放一張頁面卡：站名、網址、「開啟網站」鈕。右下另有一顆開新分頁的鈕；
  // 「作品」資料夾列出 resume.works 前 8 件，同時閱讀欄一件一張卡（截圖、亮點、技術、連結），點清單裡哪一件，閱讀欄就捲到那一張
  const RSM = typeof RESUME !== 'undefined' ? RESUME : null, SITE = RSM ? RSM.site() : null, WKS = RSM ? RSM.worksList() : [];
  const ICONS = (SITE ? [{ id: 'site', n: '個人網站', c: '#3c5a7a' }] : []).concat(WKS.length ? [{ id: 'works', n: '作品', c: '#e0a33a' }] : []);
  const worksDef = { id: 'laptop.works', name: '作品', card: () => ({ t: '作品', sub: `${WKS.length} 件`, body: RSM.worksHtml() }) };
  const openSite = () => { if (SITE) window.open(SITE.url, '_blank', 'noopener'); };
  const refocusLaptop = () => { if (foc && foc.name === 'laptop') Object.assign(foc, FOCUS.laptop()); };   // 閱讀欄開關後，鏡頭重新對準沒被蓋住的那一塊
  function openWin(ic) {
    scr.win = ic; scr.sel = -1; AU.play('click', G.wp(W.lp.root));
    if (ic.id === 'works') { if (TOUCH) rd.touchOn = true; readShow(worksDef, true); } else readHide();
    refocusLaptop(); showFocusUI(); drawScreen();
  }
  function closeWin(quiet) { if (!scr.win) return; scr.win = null; scr.sel = -1; readHide(); if (!quiet) { AU.play('click', G.wp(W.lp.root)); refocusLaptop(); showFocusUI(); } drawScreen(); }
  function drawScreen() {
    const c = W.lpScreenC, g = c.getContext('2d'), w = 1024, h = 640;
    g.imageSmoothingEnabled = false; g.textAlign = 'left';
    g.fillStyle = '#2f6f73'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 4) { g.fillStyle = 'rgba(0,0,0,.06)'; g.fillRect(0, y, w, 2); }
    g.fillStyle = '#e8d7b4'; g.fillRect(0, 0, w, 40); g.fillStyle = '#2a2622'; g.font = `700 22px ${G.FONT.mono}`; g.fillText('KOROS.OS', 16, 27);
    const d = G.now ? G.now() : new Date(); g.textAlign = 'right'; g.fillText(`${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`, w - 16, 27); g.textAlign = 'left';
    ICONS.forEach((ic, i) => {
      const x = 40, y = 70 + i * 150; ic.r = [x, y, 110, 130];   // 直排在左邊：開著視窗時兩個圖示都還點得到
      if (ic.id === 'works') {   // 資料夾：一個耳朵加一個方盒
        g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x + 21, y + 23, 72, 60); g.fillStyle = ic.c; g.fillRect(x + 17, y + 9, 32, 14); g.fillRect(x + 17, y + 19, 72, 60);
        g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(x + 17, y + 27, 72, 5);
      } else {   // 網頁：一個視窗，上面一條標題列
        g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x + 21, y + 11, 72, 72); g.fillStyle = ic.c; g.fillRect(x + 17, y + 7, 72, 72);
        g.fillStyle = '#f6efe2'; g.fillRect(x + 17, y + 7, 72, 14); g.fillStyle = ic.c; g.fillRect(x + 22, y + 11, 6, 6); g.fillRect(x + 32, y + 11, 6, 6);
        g.fillStyle = '#f6efe2'; g.fillRect(x + 27, y + 33, 52, 6); g.fillRect(x + 27, y + 47, 52, 6); g.fillRect(x + 27, y + 61, 34, 6);
      }
      g.fillStyle = '#f6efe2'; g.font = `700 22px ${G.FONT.serif}`; g.textAlign = 'center'; g.fillText(ic.n, x + 53, y + 112); g.textAlign = 'left';
    });
    scr.hits = []; scr.rect = null;
    if (scr.win) {
      const site = scr.win.id === 'site', x = site ? 206 : 300, y = 56, ww = site ? 794 : 700, hh = 562; scr.close = [x + ww - 44, y + 4, 40, 36]; scr.rect = [x, y, ww, hh];
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x + 8, y + 8, ww, hh); g.fillStyle = '#f6efe2'; g.fillRect(x, y, ww, hh);
      g.fillStyle = '#2a2622'; g.fillRect(x, y, ww, 44); g.fillStyle = '#f6efe2'; g.font = `700 24px ${G.FONT.serif}`; g.fillText(scr.win.n, x + 16, y + 30);
      g.fillStyle = '#a3362c'; g.fillRect(scr.close[0], scr.close[1], scr.close[2], scr.close[3]); g.fillStyle = '#fff'; g.font = `700 24px ${G.FONT.mono}`; g.fillText('x', scr.close[0] + 13, scr.close[1] + 26);
      if (site) {
        // 網址列＋首屏截圖（從上緣裁到放得下的高度）；點畫面開新分頁
        g.fillStyle = '#e4d9c2'; g.fillRect(x, y + 44, ww, 38); g.fillStyle = '#fbf6ea'; g.fillRect(x + 12, y + 50, ww - 24, 26);
        g.fillStyle = '#4a4038'; g.font = `18px ${G.FONT.mono}`; g.fillText(SITE.label, x + 24, y + 69);
        const im = G.IMG && G.IMG[SITE.shot], bx = x + 2, by = y + 82, bw = ww - 4, bh = hh - 84;
        if (im) { const sh = Math.min(im.height, im.width * bh / bw); g.imageSmoothingEnabled = true; g.drawImage(im, 0, 0, im.width, sh, bx, by, bw, bh); g.imageSmoothingEnabled = false; }
        if (im) scr.hits.push({ r: [bx, by, bw, bh], run: openSite });
        else {   // 頁面卡：站名、網址、一顆鈕（只有鈕可以點，免得手指碰到卡片就跳出新分頁）
          const cx = x + ww / 2, btw = 236, bth = 58, btx = Math.round(cx - btw / 2), bty = by + 292;
          g.fillStyle = '#efe6d2'; g.fillRect(bx, by, bw, bh);
          g.fillStyle = 'rgba(42,38,34,.14)'; g.fillRect(x + 150, by + 78, ww - 300, 2); g.fillRect(x + 150, by + 226, ww - 300, 2);
          g.textAlign = 'center';
          g.fillStyle = '#2a2622'; g.font = `700 54px ${G.FONT.serif}`; g.fillText('Koros Studio', cx, by + 158);
          g.fillStyle = '#6b6257'; g.font = `20px ${G.FONT.mono}`; g.fillText(SITE.label, cx, by + 202);
          g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(btx + 5, bty + 5, btw, bth); g.fillStyle = '#a3362c'; g.fillRect(btx, bty, btw, bth);
          g.fillStyle = '#fbf6ea'; g.font = `700 26px ${G.FONT.serif}`; g.fillText('開啟網站', cx, bty + 38);
          g.textAlign = 'left';
          scr.hits.push({ r: [btx - 8, bty - 8, btw + 16, bth + 16], run: openSite });
        }
      } else {
        // 作品清單：一列一件（名稱＋一句標語），選到的那列底色加深
        const rh = Math.min(64, Math.floor((hh - 60) / Math.max(1, WKS.length)));
        WKS.forEach((wk, k) => { const ry = y + 52 + k * rh;
          if (scr.sel === wk.i) { g.fillStyle = 'rgba(163,54,44,.14)'; g.fillRect(x + 2, ry, ww - 4, rh); }
          g.fillStyle = '#2a2622'; g.font = `700 24px ${G.FONT.serif}`; g.fillText(wk.title, x + 22, ry + (wk.tag ? 27 : 38));
          if (wk.tag) { g.fillStyle = '#6b6257'; g.font = `17px ${G.FONT.serif}`; let t = wk.tag; while (t.length > 4 && g.measureText(t).width > ww - 50) t = t.slice(0, -2) + '…'; g.fillText(t, x + 22, ry + 51); }
          g.fillStyle = 'rgba(42,38,34,.18)'; g.fillRect(x + 16, ry + rh - 1, ww - 32, 1);
          scr.hits.push({ r: [x, ry, ww, rh], run: () => { scr.sel = wk.i; drawScreen(); const el = document.getElementById('wk-' + wk.i); if (el) el.scrollIntoView({ block: 'start', behavior: 'smooth' }); } }); });
      }
    }
    W.lpScreenTex.needsUpdate = true;
  }
  function screenClick(x, y) {
    const inR = r => r && x >= r[0] && x <= r[0] + r[2] && y >= r[1] && y <= r[1] + r[3];
    if (scr.win && inR(scr.close)) { closeWin(); return; }
    if (scr.win && inR(scr.rect)) { const hit = scr.hits.find(t => inR(t.r)); if (hit) { AU.play('click', G.wp(W.lp.root)); hit.run(); } return; }
    const ic = ICONS.find(i => inR(i.r)); if (ic) openWin(ic);
  }
  drawScreen(); setInterval(() => { if (state === 'focus' && foc && foc.name === 'laptop') drawScreen(); }, 30000);

  /* ---------- 狀態 ---------- */
  let lastInput = performance.now(), stateAt = performance.now(), firstPlay = true;
  ['keydown', 'mousemove', 'mousedown', 'wheel'].forEach(ev => addEventListener(ev, () => { lastInput = performance.now(); }, { passive: true }));
  // 操作列只說按鍵、不指方向；C 蹲低不列（按鍵保留）（2.2）
  const HINTS_T = { play: [['walk', '<kbd>點地板</kbd>走過去'], ['look', '<kbd>拖曳</kbd>看'], ['zoom', '<kbd>雙指</kbd>拉近'], ['use', '<kbd>點東西</kbd>選取'], ['view', '<kbd>長按</kbd>拿起']], inspect: '<span><kbd>拖曳</kbd>轉動</span><span><kbd>雙指</kbd>遠近</span>', focus: '<span><kbd>點</kbd>選擇</span><span><kbd>雙指</kbd>遠近</span><span><kbd>✕</kbd>離開</span>', card: '<span><kbd>✕</kbd>離開</span>' };
  const HINTS = { play: [['walk', '<kbd>W A S D</kbd>走動'], ['look', '<kbd>滑鼠</kbd>看'], ['use', '<kbd>E</kbd>互動'], ['view', '<kbd>V</kbd>拿起'], ['menu', '<kbd>Esc</kbd>選單']], inspect: '', focus: '<span><kbd>滑鼠</kbd>點選</span><span><kbd>滾輪</kbd>遠近</span><span><kbd>E</kbd>離開</span>', card: '<span><kbd>E</kbd>離開</span><span><kbd>右鍵</kbd>返回</span>' };
  const HINTS_M = { play: [['walk', '<kbd>點地板</kbd>走過去'], ['look', '<kbd>拖曳</kbd>看'], ['use', '<kbd>點東西</kbd>互動'], ['zoom', '<kbd>滾輪</kbd>拉近'], ['menu', '<kbd>右上 ☰</kbd>選單']], inspect: '', focus: '<span><kbd>點</kbd>選擇</span><span><kbd>滾輪</kbd>遠近</span><span><kbd>右鍵</kbd>離開</span>', card: '<span><kbd>右鍵</kbd>離開</span>' };
  /* 走動時的操作列（12-10 改）：每個動作做過一次，那一格就淡出；全部做過、或在房間裡待滿 30 秒，整排收成左下角的「?」，按 H 或點它叫回來（叫回來時每格都在）。
     原本整排要等到第一次互動才收，手機直式排成兩行，會跟旁白疊在一起。旁白在操作列還在時往上讓位（index.html 的 body.hinting #say） */
  const hintDone = new Set(), hintFade = new Map(); let helpUsed = false, helpOn = false, playSec = 0;
  const playCells = () => (MOUSE ? HINTS_M : TOUCH ? HINTS_T : HINTS).play;
  const playHint = () => playCells().filter(c => helpOn || !hintDone.has(c[0]) || hintFade.has(c[0])).map(c => `<span class="${c[0] === 'walk' ? 'mv' : ''}${!helpOn && hintFade.has(c[0]) ? ' done' : ''}">${c[1]}</span>`).join('');
  function hintDid(k) {
    if (helpUsed || hintDone.has(k) || !playCells().some(c => c[0] === k)) return;
    hintDone.add(k); hintFade.set(k, performance.now() + 650);
    if (playCells().every(c => hintDone.has(c[0]))) setTimeout(() => { helpUsed = true; }, 650);
  }
  const hintFor = s => s === 'play' && P.sit ? (TOUCH || MOUSE ? '' : '<span><kbd>W A S D</kbd>起身</span>') : s === 'play' ? playHint() : s === 'inspect' && insp ? inspHint(insp.def) : s === 'focus' && foc && foc.name === 'look' ? (TOUCH ? '<span><kbd>雙指</kbd>遠近</span><span><kbd>✕</kbd>離開</span>' : MOUSE ? '<span><kbd>滾輪</kbd>遠近</span><span><kbd>右鍵</kbd>離開</span>' : '<span><kbd>滾輪</kbd>遠近</span><span><kbd>E</kbd>離開</span>') : ((MOUSE && HINTS_M[s]) || (TOUCH ? HINTS_T : HINTS)[s] || '');
  function helpSeen() { }   // 舊的「第一次互動就整排收起」拿掉了，呼叫的地方留著不動
  $('help') && $('help').addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); helpOn = !helpOn; });
  $('help') && $('help').addEventListener('mousedown', e => e.stopPropagation());
  let hintKey = '', hintLook = null, hinting = false, hintH0 = '';
  function setState(s) {
    if (s === 'pause') hintDid('menu');
    if (s !== state) stateAt = performance.now();
    state = s; document.body.dataset.state = s; ui.hint.innerHTML = hintKey = hintFor(s);
    ui.hud.classList.toggle('on', s === 'play');
    ui.pause.classList.toggle('on', s === 'pause'); if (s === 'pause') pausedAt = performance.now();
    ui.title.classList.toggle('on', s === 'title');
    if (s !== 'play') { ui.prompt.classList.remove('on'); }
    if (s === 'inspect' || s === 'focus' || s === 'card') { if (document.pointerLockElement) document.exitPointerLock(); }
    ui.resume.classList.remove('on');   // 12-09 晚：檢視時「點一下回到房間」會疊在檢視的操作列上
  }
  let pausedAt = 0;
  function pause() { setState('pause'); }
  let entered = false;
  // 進門：兩顆份量相同的按鈕「鍵盤＋滑鼠」「只用滑鼠」，記住上次選的（2.1、2.8）；觸控只有一顆
  const setMouseMode = on => { MOUSE = !!on && !TOUCH; noLock = TOUCH || MOUSE; document.body.classList.toggle('mouse', MOUSE); if (MOUSE && document.pointerLockElement) document.exitPointerLock(); };
  function enter(mode) {
    if (!TOUCH) { SET.mouse = mode === 'mouse' ? 1 : 0; saveSet(); }
    setMouseMode(SET.mouse); const sm = $('sMouse'); if (sm) sm.checked = !!SET.mouse; if (G.paintMouse) G.paintMouse();
    AU.init(); AU.setEnv({ windowOpen: false }); G.envAudio(); if (!entered) { if (window.__diag) { __diag('進房間'); [5, 15, 40].forEach(n => setTimeout(() => __diag('進房間 ' + n + ' 秒'), n * 1000)); } if (W.fire && W.fire.on) AU.fire(W.fire.pos(), true); entered = true; setTimeout(() => G.say('enter'), 1400); if (G.lowNoteLater) G.lowNoteLater(9000); } if (W.snorePos) AU.startSnore(W.snorePos); AU.play('ui'); lock(); if (noLock) setState('play');
  }
  setMouseMode(TOUCH ? 0 : SET.mouse);
  ui.enter.addEventListener('click', () => enter(TOUCH ? 'touch' : 'kb'));
  const enterM = $('enterM');
  if (enterM) { enterM.addEventListener('click', () => enter('mouse')); if (SET.mouse && !TOUCH) ui.enter.parentNode.insertBefore(enterM, ui.enter); }   // 上次選的那顆在左
  { const st = $('subtitle'), sub = CONTENT.subtitle; if (st) st.textContent = sub && !/^【/.test(sub) ? sub : ''; }
  ui.resume.addEventListener('click', () => { lock(); });
  $('pResume').addEventListener('click', () => { AU.play('ui'); lock(); if (noLock) setState('play'); });
  // 「房間裡」：照位置列；選了只送到那裡站好、面向那一區，不自動拿起或打開東西（2.7）
  const QUICK = [
    ['書桌', { sit: 'desk' }], ['打字機', { sit: 'desk', then: () => focus('typewriter') }], ['軟木板', { at: [-.12, 1.02, Math.PI, .02], then: () => focus('corkboard') }],
    // 12-10 深夜 配置 v2：軟木板移到扶手椅上方、貘窩在爐床前、扶手椅換位置 → 軟木板、閱讀角、矮櫃三個站位跟著改（舊站位會站進貘窩或扶手椅）
    // 12-11 v3：貘窩搬到扶手椅右手邊（x -.93～-.15、z .04～1.08）→ 軟木板、閱讀角、矮櫃三個站位挪到窩的右邊
    // 12-11 配置 v4：壁爐在左牆中段、矮櫃在靠窗壁龕、軟木板在扶手椅後面的前牆 → 站位全部重排，多一個「壁爐」（站在爐床前 80 公分的空地上）
    ['書架', { at: [.95, -.55, -Math.PI / 2, -.25] }], ['閱讀角與電話', { at: [-.70, .72, 2.65, -.32] }], ['壁爐', { at: [-1.55, 0, Math.PI / 2, -.18] }], ['矮櫃', { at: [-2.05, -1.25, Math.PI / 2, -.22] }], ['門邊', { at: [1.1, 1.2, Math.PI, 0] }]];
  $('quick').innerHTML = QUICK.map((q, i) => `<button data-i="${i}">${q[0]}</button>`).join('');
  $('quick').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; AU.play('ui'); const q = QUICK[+b.dataset.i][1];
    if (P.sit) G.toggleSit(); P.target = null;
    if (q.sit) { const s = SEATS[q.sit]; P.x = s.pos[0]; P.z = s.pos[1]; G.toggleSit(q.sit); P.h = s.eye; P.turn = null; P.yaw = s.yaw; P.pitch = s.pitch || 0; }
    else { [P.x, P.z, P.yaw, P.pitch] = q.at; }
    updateCamera(1);
    if (noLock) setState('play'); else lock();
    if (q.then) setTimeout(q.then, 50);
  });
  // 選單底部：名字與電話（可撥打、可複製）、外部連結（跟門的卡片讀同一份資料，空的就不顯示）
  { const ft = $('pfoot'); if (ft) ft.innerHTML = `<span class="who">${esc(OWNER.name)}　${esc(OWNER.nick)}</span>${G.phoneHtml().replace(/^<p class="tel">/, '<span class="tel">').replace(/<\/p>$/, '</span>')}${G.linksHtml ? G.linksHtml().replace(/<p>/g, '<span class="lk">').replace(/<\/p>/g, '</span>') : ''}`; }
  // 設定
  const bindRange = (id, key, fn) => { const el = $(id); if (!el) return; el.value = SET[key]; el.addEventListener('input', () => { SET[key] = +el.value; fn && fn(); saveSet(); }); };
  bindRange('sSens', 'sens'); bindRange('sFov', 'fov', () => resize());
  bindRange('sMaster', 'master', () => AU.setVol({ master: SET.master })); bindRange('sMusic', 'music', () => AU.setVol({ music: SET.music })); bindRange('sSfx', 'sfx', () => AU.setVol({ sfx: SET.sfx }));
  const bindChk = (id, key, fn) => { const el = $(id); if (!el) return; el.checked = !!SET[key]; el.addEventListener('change', () => { SET[key] = el.checked ? 1 : 0; fn && fn(); saveSet(); }); };
  bindChk('sInv', 'invert'); bindChk('sShadow', 'shadows', applyShadows);
  if ($('sBob')) bindChk('sBob', 'bob');
  // 12-09 晚 使用者：設定只要一顆靜音（履歷網站不需要一堆設定）；記在 SET.muted
  { const mb = $('pMute'), paint = () => { mb.setAttribute('aria-pressed', SET.muted ? 'true' : 'false'); mb.textContent = SET.muted ? '取消靜音' : '靜音'; };
    const apply = () => AU.setVol({ master: SET.muted ? 0 : (SET.master || 1) });
    if (mb) { paint(); mb.addEventListener('click', () => { SET.muted = SET.muted ? 0 : 1; saveSet(); apply(); paint(); if (!SET.muted) AU.play('ui'); }); }
    G.applyMute = apply; }
  // 只用滑鼠：開了以後不鎖滑鼠，點地板走、點東西互動、畫面上有鈕；在選單裡隨時可以切
  { const mb = $('pMouse'), paint = () => { mb.setAttribute('aria-pressed', SET.mouse ? 'true' : 'false'); mb.textContent = SET.mouse ? '只用滑鼠：開' : '只用滑鼠：關'; };
    if (mb) { paint(); mb.addEventListener('click', () => { SET.mouse = SET.mouse ? 0 : 1; saveSet(); setMouseMode(SET.mouse); paint(); AU.play('ui'); }); G.paintMouse = paint; } }
  if ($('sMouse')) bindChk('sMouse', 'mouse', () => setMouseMode(SET.mouse));
  /* 低效模式（判定在 core.js）：上方提示一次（使用者自己在選單選的不提示）、選單裡的開關（只在觸控裝置或已經是低效時出現，電腦選單不變）。
     切換要重新載入（貼圖大小是載入時決定的）；G.lowRuntime 是進房後發現太慢時當場切：先把解析度降到 1 倍，下次載入才連貼圖一起縮 */
  { const note = $('lowNote'), pl = $('pLow'), ss = (k, v) => { try { if (v === undefined) return sessionStorage.getItem(k); sessionStorage.setItem(k, v); } catch (e) { } return null; };
    const paint = () => { if (!pl) return; pl.hidden = !(TOUCH || G.LOW); pl.textContent = G.LOW ? '畫面效果：低效' : '畫面效果：完整'; pl.setAttribute('aria-pressed', G.LOW ? 'true' : 'false'); };
    const hide = () => { if (note && note.classList.contains('on')) { note.classList.remove('on'); ss('koros3d-lownote', G.LOW); } };
    let gen = 0; const show = () => { if (!note || !G.LOW || G.LOW === 'user' || ss('koros3d-lownote') === G.LOW) return; gen++; note.classList.add('on'); };
    const later = ms => { const g = gen; setTimeout(() => { if (g === gen) hide(); }, ms); };   // 過一陣子自己收；中途又跳出新的提示就不收那一則
    if (note) $('lowOk').addEventListener('click', hide);   // 12-10 晚 使用者：提示上不放「改用完整效果」；選單裡的完整／低效開關保留
    if (pl) pl.addEventListener('click', () => { AU.play('ui'); G.lowSet(!G.LOW); });
    G.lowNoteLater = later; G.lowRuntime = why => { if (G.LOW) return; G.LOW = G.lowInfo.reason = why; ss('koros3d-lowauto', why); R.setPixelRatio(1); resize(); applyShadows(); paint(); show(); later(12000); };
    paint(); show(); }
  // 窗外：時間與天氣（不存起來，每次進來都照實際）
  const envT = $('envT'), envW = $('envW');
  envT.innerHTML = Object.entries(G.ENV_LABEL.time).map(([k, v]) => `<button data-k="${k}">${v}</button>`).join('');
  envW.innerHTML = Object.entries(G.ENV_LABEL.weather).map(([k, v]) => `<button data-k="${k}">${v}</button>`).join('');
  G.envUI = () => { const st = G.envState(); envT.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.k === st.time)); envW.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.k === st.weather)); $('envNow').textContent = '現在外面：' + String(G.envNowText()).replace(/^台北・?/, ''); };   // 不寫城市（2.1）
  envT.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { AU.play('ui'); G.setTime(b.dataset.k); } });
  envW.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { AU.play('ui'); G.setWeather(b.dataset.k); } });
  new MutationObserver(() => { if (ui.pause.classList.contains('on')) G.envUI(); }).observe(ui.pause, { attributes: true, attributeFilter: ['class'] });
  G.envUI();
  function applyShadows() { const on = !!SET.shadows && !G.LOW;   // 低效模式：只留太陽的影子（1024）
    W.lamp.light.castShadow = on; W.pendant.light.castShadow = on; W.lights.sun.shadow.mapSize.set(on ? 2048 : 1024, on ? 2048 : 1024); if (W.lights.sun.shadow.map) { W.lights.sun.shadow.map.dispose(); W.lights.sun.shadow.map = null; } }
  applyShadows();

  /* ---------- 相機 ---------- */
  const fwd = new T.Vector3(), up = new T.Vector3(), focTgt = new T.Vector3();
  // 縮放：走動時是望遠倍率（1～2.6 倍），近看時是鏡頭距離倍率（0.55～1.6）
  let viewZoom = 1, viewZoomT = 1;
  function zoomBy(d) {
    if (state === 'inspect' && insp) insp.zoom = Math.max(.55, Math.min(1.8, insp.zoom + d));
    else if (state === 'focus' && foc) foc.zoom = Math.max(.55, Math.min(1.6, (foc.zoom || 1) + d));
    else if (state === 'play') viewZoomT = Math.max(1, Math.min(2.6, viewZoomT * (1 - d * 1.4)));
  }
  function baseFov() { return cam.aspect < 1 ? Math.min(82, SET.fov * 1.15) : SET.fov; }
  function updateZoom(dt) {
    if (state !== 'play' && state !== 'pause') viewZoomT = 1;
    const nz = viewZoom + (viewZoomT - viewZoom) * (1 - Math.pow(.0005, dt));
    if (Math.abs(nz - viewZoom) > 1e-4 || Math.abs(cam.fov - baseFov() / nz) > 1e-3) { viewZoom = nz; cam.fov = baseFov() / viewZoom; cam.updateProjectionMatrix(); }
  }
  G.viewZoom = () => viewZoom;
  function updateCamera(dt) {
    const k = 1 - Math.pow(.002, dt);
    updateZoom(dt);
    if (state === 'focus' && foc) {
      focTgt.copy(foc.pos).sub(foc.look).multiplyScalar(foc.zoom || 1).add(foc.look);
      cam.position.lerp(focTgt, k); camLook.lerp(foc.look, k); cam.lookAt(camLook);
    } else if (state === 'inspect' && insp && insp.fromFocus && foc) {
      cam.position.lerp(foc.pos, k); camLook.lerp(foc.look, k); cam.lookAt(camLook);
    } else {
      const bobY = Math.sin(P.bob * 2) * .028 * (P.amp || 0), bobX = Math.cos(P.bob) * .018 * (P.amp || 0);
      const tx = P.x + Math.cos(P.yaw) * bobX, tz = P.z - Math.sin(P.yaw) * bobX, ty = P.h + bobY;
      if (dt >= 1 || state === 'play' || state === 'pause' || state === 'title') {
        tmpV.set(tx, ty, tz);
        if (dt >= 1) cam.position.copy(tmpV); else cam.position.lerp(tmpV, (state === 'play' && cam.position.distanceTo(tmpV) > .05) ? k : 1);
        e3.set(P.pitch, P.yaw, Math.sin(P.bob) * .006 * (P.amp || 0)); tmpQ.setFromEuler(e3);
        if (cam.position.distanceTo(tmpV) > .05) cam.quaternion.slerp(tmpQ, k); else cam.quaternion.copy(tmpQ);
        camLook.copy(cam.position).add(fwd.set(0, 0, -1).applyQuaternion(cam.quaternion));
      }
    }
    cam.getWorldDirection(fwd); up.set(0, 1, 0).applyQuaternion(cam.quaternion);
    AU.setListener(cam.position, fwd, up);
  }

  function resize() { R.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.fov = baseFov() / viewZoom;
    if (foc && FOCUS[foc.name]) Object.assign(foc, FOCUS[foc.name]()); cam.updateProjectionMatrix(); }
  addEventListener('resize', resize); resize();

  /* ---------- 主迴圈 ---------- */
  let last = performance.now(), t0 = last;
  /* 12-09 渲染優化：陰影圖不再每格全部重畫（原本每格：太陽 1 次＋吊燈點光源 6 面＋檯燈 1 次，燈關著也照畫）
     ・燈關著（亮度 0）→ 那盞燈的陰影圖不畫
     ・沒東西在動時，太陽和燈的陰影圖輪流隔一格更新（各 30 Hz，看不出差別）
     ・按鍵／點擊後 2.5 秒內、拿著東西、近看、打字、東西正放回去、太陽在移動（換時間天氣）時每格更新
     ・陰影圖還沒建立時一定畫 */
  let lastDraw = -1e9, fullUntil = 0, shN = 0; const sunP = new T.Vector3(1e9, 0, 0);
  addEventListener('keydown', e => { if (!e.repeat) fullUntil = performance.now() + 2500; }, { passive: true });
  ['mousedown', 'touchstart'].forEach(ev => addEventListener(ev, () => { fullUntil = performance.now() + 2500; }, { passive: true }));
  /* 12-11 效能：再加一條「有東西動了才重畫」。房間大半時間沒有東西在動，影子圖重畫出來一模一樣（晚上開吊燈時最貴：六個方向各畫一遍）。
     做法：把會投影的東西的位置、轉向、開關（顯不顯示）、變形版本算成一個數字，跟上一次不一樣就是有東西動了；位置差不到 2 公釐不算。
     例外：白天的樹影片子自己會飄（env.js 的 gobo，位置不變、圖在變）→ 太陽照舊 30 Hz；每 3 秒保險重畫一次。
     時鐘指針、地球儀一直在轉但影子看不出差別 → 不算 */
  let casterSig = NaN, casterVer = 0;
  [W.clock && W.clock.s, W.clock && W.clock.m, W.clock && W.clock.h, W.globe && W.globe.ball].forEach(o => { if (o && o.traverse) o.traverse(x => { x.userData.shStatic = 1; }); });
  function checkCasters() {
    let h = 0; const mix = v => { h = (Math.imul(h, 31) + Math.round(v)) | 0; };
    S.traverseVisible(o => {
      if (!o.isMesh || !o.castShadow || o.userData.shStatic || !(o.layers.mask & 1)) return;
      const g = o.geometry, e = o.matrixWorld.elements, r = (g.boundingSphere ? g.boundingSphere.radius : 1) * 500, p = g.attributes && g.attributes.position;
      mix(o.id); for (let i = 0; i < 11; i++) if ((i & 3) !== 3) mix(e[i] * r);
      mix(e[12] * 500); mix(e[13] * 500); mix(e[14] * 500); if (p && p.version) mix(p.version);
      const mi = o.morphTargetInfluences; if (mi) for (let i = 0; i < mi.length; i++) mix(mi[i] * 500);
    });
    if (h !== casterSig) { casterSig = h; casterVer++; }
  }
  const shPos = new T.Vector3();
  function shadowPlan(busy) {
    const now = performance.now(), sun = W.lights.sun, odd = (++shN & 1) === 1, turn = busy || odd;
    if (turn) checkCasters();
    const moved = sun.position.distanceToSquared(sunP) > 1e-10, fx = G.winFx, sway = fx && fx.gobo && fx.gobo.visible && sun.intensity > .15;
    for (const L of [sun, W.pendant.light, W.lamp.light]) {
      if (!L || !L.shadow) continue;
      const d = L.userData, sh = L.shadow; shPos.setFromMatrixPosition(L.matrixWorld);
      const stale = d.shVer !== casterVer || !d.shAt || now - d.shAt > 3000 || !d.shPos || d.shPos.distanceToSquared(shPos) > 1e-8;
      sh.autoUpdate = false;
      sh.needsUpdate = !sh.map || (L === sun ? moved || (sway && !odd) || (stale && (busy || !odd)) : L.intensity > 1e-3 && stale && turn);
      if (sh.needsUpdate) { d.shVer = casterVer; d.shAt = now; (d.shPos || (d.shPos = new T.Vector3())).copy(shPos); if (L === sun) sunP.copy(sun.position); }
    }
  }
  // 效能量測：網址加 ?perf=1 才出現（左上角：實際畫的 fps、draw call、三角形數、貼圖數、每格 CPU 毫秒）
  const PERF = /[?&]perf=1/.test(location.search) ? { el: document.createElement('div'), n: 0, t0: 0, c0: 0 } : null;
  if (PERF) { PERF.el.style.cssText = 'position:fixed;left:8px;top:8px;z-index:99;font:12px/1.45 monospace;color:#9f9;background:rgba(0,0,0,.65);padding:4px 8px;pointer-events:none;white-space:pre'; document.body.appendChild(PERF.el); R.info.autoReset = false; }
  function perfShow(now) {
    PERF.n++; if (now - PERF.t0 < 500) return;
    const i = R.info, fps = PERF.n * 1000 / (now - PERF.t0);
    PERF.el.textContent = `${fps.toFixed(0)} fps（實際畫）  ${state}\ncalls ${i.render.calls}  tris ${(i.render.triangles / 1e3).toFixed(0)}k\ngeo ${i.memory.geometries}  tex ${i.memory.textures}  prog ${i.programs ? i.programs.length : '-'}\ncpu ${(performance.now() - PERF.c0).toFixed(1)} ms／格`;
    PERF.n = 0; PERF.t0 = now;
  }
  // 低效模式的速度判定（只在觸控裝置、沒有被強制指定時）：進房間 3 秒後量 5 秒，每格間隔的中位數超過 50 毫秒（不到 20 fps）→ 當場切低效
  let fpsProbe = TOUCH && !G.LOW && !G.lowInfo.forced ? (() => { const ds = []; let p0 = 0; return (now, d) => {
    if (!(state === 'play' || state === 'inspect' || state === 'focus') || document.hidden) return;
    if (!p0) { p0 = now; return; } if (now - p0 < 3000) return;
    if (d > 0 && d < 1000) ds.push(d);
    if (now - p0 >= 8000) { fpsProbe = null; if (ds.length >= 8) { ds.sort((a, b) => a - b); G.lowInfo.frameMs = +ds[ds.length >> 1].toFixed(1); if (G.lowInfo.frameMs > 50) G.lowRuntime('fps'); } }
  }; })() : null;
  function frame(now) {
    if (PERF) PERF.c0 = performance.now();
    if (fpsProbe) fpsProbe(now, now - last);
    const dt = Math.max(0, Math.min(.05, (now - last) / 1000));   /* 時鐘倒退（分頁切換等）時 dt 不能是負的，否則閃電亮度會暴衝成全白 */ last = now; const t = (now - t0) / 1000;
    updatePlayer(dt); updateCamera(dt); updateInspect(dt); updateTyping(dt);
    W.anim.forEach(f => f(dt, t)); G.batchTick();
    // 時間、天氣與燈光（env.js）
    envUpdate(dt, t); const nightK = G.envDark || 0;
    const pd = W.pendant; pd.k += ((pd.on ? 1 : 0) - pd.k) * Math.min(1, dt * 8); pd.light.intensity = pd.k * 1.15; pd.bulb.color.setHSL(.11, .6, .3 + pd.k * .6);
    // 準星目標
    if (state === 'play' && TOUCH) { if (picked) hover = picked; }   // 觸控：選取了才有提示（tapAt 負責顯示）
    else if (state === 'play') {
      // 只用滑鼠：依游標位置判斷指著什麼（游標在提示鈕上時不換）；鍵盤模式：準星
      let h;
      if (MOUSE) { if (domHot && ui.prompt.matches(':hover')) h = hover; else if (drag && drag.moved > 6) h = null; else { mouse.set(cx / innerWidth * 2 - 1, -(cy / innerHeight) * 2 + 1); ray.setFromCamera(mouse, cam); ray.far = reach(); h = rootOf(ray.intersectObjects(nearHits(reach()), false)); } canvasHot = !!h; }
      else h = pickCenter();
      if (h !== hover) { hover = h; hoverAt = now; }
      // 停 120ms 才出現，掃過去不會一直閃；內容沒變就不重寫
      if (h && now - hoverAt >= 120) { if (MOUSE) { if (!ui.prompt.matches(':hover')) showPrompt(h, cx, cy); } else showPrompt(h); ui.cross.classList.add('hot'); }
      else if (!h) { ui.prompt.classList.remove('on'); ui.cross.classList.remove('hot'); }
    }
    if (state === 'inspect' && insp && insp.def.book) readSync();   // 翻頁時讀文字面板跟著換
    if (state === 'focus' && foc && foc.name === 'corkboard') { const r = pickMouse(cardMeshes()); canvasHot = !!r; }
    else if (state === 'focus' && foc && foc.name === 'laptop') { ray.setFromCamera(mouse, cam); const hh = ray.intersectObject(W.lp.screen)[0]; let hot = false; if (hh) { const x = hh.uv.x * 1024, y = (1 - hh.uv.y) * 640; hot = ICONS.some(i => i.r && x >= i.r[0] && x <= i.r[0] + i.r[2] && y >= i.r[1] && y <= i.r[1] + i.r[3]) || (scr.win && scr.close && x >= scr.close[0] && x <= scr.close[0] + 40 && y >= scr.close[1] && y <= scr.close[1] + 36) || (scr.win && scr.hits.some(t => x >= t.r[0] && x <= t.r[0] + t.r[2] && y >= t.r[1] && y <= t.r[1] + t.r[3])); } canvasHot = !!hot; }
    else if (state === 'inspect') {
      let onPage = 0;
      if (insp && insp.def.book && insp.def.pages.isOpen()) {
        const rd = readable(insp.obj);
        if (drag && drag.page) onPage = drag.page.side;
        else if (!drag) { ray.setFromCamera(mouse, insp ? hcam : cam); ray.far = 10; const hit = ray.intersectObjects(heldHits(), false)[0];
          if (hit && hit.object.userData.root === insp.obj) { const lx = insp.obj.worldToLocal(hit.point.clone()).x, w = insp.obj.userData.size.w; if (Math.abs(lx) > w * .45) onPage = lx >= 0 ? 1 : -1; else onPage = .5; } }
        if (!drag) insp.def.pages.peek(rd && (onPage === 1 || onPage === -1) ? (insp.def.pages.canTurn(onPage) ? onPage : 0) : 0);
      }
      if (!onPage && insp && !drag) { ray.setFromCamera(mouse, hcam); ray.far = 10; const hh = ray.intersectObjects(heldHits(), false)[0]; if (hh && hh.object.userData.root === insp.obj) onPage = .5; }
      canvasHot = !!(onPage || drag);
    }
    else if (!(state === 'play' && MOUSE)) canvasHot = false;
    curFrame();
    { const cd = W.candle && W.candle.share, foc = state === 'focus', at = cd && !foc ? 1 : 0;   // 手機：走近看以外的時候，這盞燈借去當燭光（world.js 蠟燭）
      if (at !== handAt && handLight.intensity < .02) { handAt = at; if (at) { S.add(handLight); handLight.position.copy(cd.pos); handLight.color.set(0xffa850); handLight.distance = 2.4; handLight.decay = 2; } else { cam.add(handLight); handLight.position.set(.15, .25, .1); handLight.color.set(0xfff1dc); handLight.distance = 2.2; handLight.decay = 1.5; } }
      const want = at !== handAt ? 0 : at ? cd.k : foc ? .35 + nightK * .75 : 0; handLight.intensity += (want - handLight.intensity) * Math.min(1, dt * (at && handAt ? 12 : 5)); }
    if (walkRing.material.opacity > 0) { walkRing.material.opacity = P.target ? .9 : Math.max(0, walkRing.material.opacity - dt * 2.5); walkRing.scale.setScalar(Math.min(1, walkRing.scale.x + dt * 2)); }
    walkRing.visible = walkRing.material.opacity > 0;   // 透明度 0 時不畫（原本照樣每格畫一次半透明）
    { const tNow = performance.now(), sinceState = tNow - stateAt;
      // 走動：第一次互動前一直顯示，之後收成「?」（H 叫回來）；坐著時「W A S D 起身」一直在；拿在手上、看卡片：一直顯示；近看：4.5 秒
      const want = hintFor(state); if (want !== hintKey) { ui.hint.innerHTML = hintKey = want; }
      // 右下的鈕是拿起那一刻畫的；會變的標籤（報紙「摺起來／攤開」）要跟著改
      if (insp && insp.def.alt && ui.act._fl !== undefined && insp.def.alt.label !== ui.act._fl) { const b = ui.act.querySelector('[data-act="f"]'); ui.act._fl = insp.def.alt.label; if (b && b.lastChild) b.lastChild.nodeValue = ui.act._fl; }
      let showH = !!want; if (hover) hovAt = tNow;
      if (state === 'play' && !P.sit && !helpUsed) {   // 做過的那一格淡出；看、拉近用鏡頭有沒有動來認
        playSec += dt; if (playSec > 30) helpUsed = true;
        if (P.vx || P.vz || P.target) hintDid('walk');
        if (hintLook) { const dy = Math.abs(P.yaw - hintLook[0]) + Math.abs(P.pitch - hintLook[1]); if (dy < .5) hintLook[2] += dy; if (hintLook[2] > .35) hintDid('look'); hintLook[0] = P.yaw; hintLook[1] = P.pitch; } else hintLook = [P.yaw, P.pitch, 0];
        if (Math.abs(viewZoom - 1) > .04) hintDid('zoom');
        if (TOUCH && ui.prompt.classList.contains('on')) hintDid('use');
      } else hintLook = null;
      if (hintFade.size) hintFade.forEach((t, k) => { if (tNow > t) hintFade.delete(k); });
      if (state === 'play') showH = P.sit ? !!want : (!helpUsed || helpOn);   // 12-11 晚 使用者：「現在起身的操作很不直覺，讓人不知道要按啥鍵」→ 原本 3 秒就消失；改成坐著的時候一直在（手機、只用滑鼠是一顆「起身」鈕 #stand）
      else if (state === 'focus') showH = sinceState < 4500 && !(foc && foc.name === 'typewriter');
      else if (state === 'pause' || state === 'title') showH = false;
      ui.hint.classList.toggle('on', showH);
      { const hOn = showH && state === 'play' && !P.sit; if (hOn !== hinting || (hOn && hintKey !== hintH0)) { hinting = hOn; hintH0 = hintKey; document.body.classList.toggle('hinting', hOn); if (hOn) document.body.style.setProperty('--hint-h', ui.hint.offsetHeight + 'px'); } }
      // 進房 12 秒還沒走動，只把 WASD 那一格調亮
      if (state === 'play' && !P.sit) { const mv = ui.hint.querySelector('.mv'); if (mv) mv.classList.toggle('nudge', firstPlay && sinceState > 12000); }
      if (state === 'play' && (P.vx || P.vz)) firstPlay = false;
      const hb = $('help'); if (hb) hb.classList.toggle('on', state === 'play' && helpUsed && !helpOn && !P.sit); }
    // 12-09 渲染優化（畫面不變）：標題、暫停時背景幾乎不動 → 約 30 fps；獨立檢視時房間只是背景 → 約 20 fps；按鍵、點擊後 2.5 秒照常全速（切換時間天氣的過場）
    // 12-10：拿在手上時房間在後面變暗、不動（東西畫在另一張畫布）→ 房間約 20 fps，手上那件照常全速
    const holding = state === 'inspect' && insp && !insp.fromFocus && performance.now() - stateAt > 500;
    const slow = state === 'title' || state === 'pause' ? 31 : holding ? 47 : 0;
    if (!slow || now - lastDraw >= slow || (now < fullUntil && !holding)) {
      lastDraw = now;
      if (PERF) R.info.reset();
      shadowPlan(now < fullUntil || (state === 'inspect' && !holding) || state === 'focus' || state === 'card' || returning.length > 0 || !!typing);
      R.shadowMap.needsUpdate = true; G.post.night(nightK); G.post.render(S, cam, false);
      if (PERF) perfShow(now);
    }
    // 手上那件（或正在飛回原位的）畫在展示層；名稱和說明：拿著而且閱讀欄沒開、或走近看時顯示
    { const hi = insp || returning[0];
      if (hi && G.stage.active()) G.stage.render(hcam, hi === insp && hi.c ? hi.c : hi.obj.position, (hi.fit || .3) * .6, now);
      const rdOpen = rd.el && rd.el.classList.contains('on') && !rd.el.classList.contains('off');
      const lk = state === 'focus' && foc && foc.name === 'look'; G.stage.caption(state === 'inspect' && insp && !rdOpen ? insp.def : lk ? foc.obj.userData.def : null, lk); }
    requestAnimationFrame(frame);
  }
  updateCamera(1);
  /* 12-09 渲染優化：先把所有 shader 編好、模型貼圖在標題畫面期間分批傳上 GPU。
     原本要等第一次轉頭看到某個東西才傳它的 2048 貼圖、編它的 shader，進房間後第一次環顧會頓一下。
     標題畫面每格最多花約 10 ms 傳貼圖（進房間後降到 4 ms），最多 20 秒，剩下的照舊用到才傳；出任何錯都直接跳過、不影響進入 */
  try {
    if (G.texJobs && G.texJobs.length) await Promise.race([Promise.all(G.texJobs.splice(0)), new Promise(r => setTimeout(r, 5000))]);   // 手機縮貼圖（core.js）
    try { const t0m = performance.now(); G.mergeStat = G.mergeRoom(); G.mergeStat.ms = Math.round(performance.now() - t0m); } catch (e) { console.warn('併網格沒做成（不影響）', e); }
    try { const t0b = performance.now(); G.batchStat = G.batchBooks(W.skillBooks, S); G.batchStat.ms = Math.round(performance.now() - t0b); } catch (e) { console.warn('書架合併繪製沒做成（不影響）', e); }
    if (window.__diag) __diag('編著色器');
    S.updateMatrixWorld(); shaders.kick(); G.shaderMs = await shaders.wait(15000);
    R.compile(S, cam); shaders.check();
  } catch (e) { console.warn('預先編 shader 時出錯（不影響）', e); }
  // 12-11 手機改成進房間後才做：這是第二個繪圖內容，跟載入擠在一起會把 iPhone 的記憶體尖峰墊高
  const warmGo = () => { if (TOUCH && state !== 'play') return setTimeout(warmGo, 800); G.stage.warm(G.items.filter(o => G.canHold(o.userData.def)), cam); };
  if (G.stage && G.stage.warm) warmGo();   // 手上展示層的著色器也先編好（viewer.js），不然第一次拿起書會卡一兩秒；不等它，標題畫面期間分段做
  /* 12-11 效能：模型貼圖傳上顯示卡之後，瀏覽器裡解開的那一份（每張 2048 的圖 16 MB，全部一 GB 多）就沒有用了 → 傳完放掉。
     拿得起來的東西除外：手上展示層是另一個繪圖內容，每次拿起都要再傳一次（viewer.js）。
     放掉之後萬一顯示卡畫面遺失又救回來，這些圖沒得重傳 → 重新載入頁面（core.js 遺失時本來就會重載，這裡補救回來的那一刻） */
  if (typeof ImageBitmap !== 'undefined') try {
    const eachTex = (o, f) => o.traverse(x => { if (x.material) [].concat(x.material).forEach(m => { if (m) for (const k in m) { const t = m[k]; if (t && t.isTexture && t.image) f(t); } }); });
    const keep = new Set(), users = new Map(), sent = t => { const p = R.properties.get(t); return !!p.__webglTexture && p.__version === t.version; };
    G.items.forEach(o => { if (canHold(o.userData.def)) eachTex(o, t => keep.add(t.image)); });
    eachTex(S, t => { if (t.image instanceof ImageBitmap && !keep.has(t.image)) { if (!users.has(t.image)) users.set(t.image, new Set()); users.get(t.image).add(t); } });
    users.forEach((ts, im) => { let left = ts.size; const done = () => { if (--left === 0) { im.close(); G.texFreed = (G.texFreed || 0) + 1; } }; ts.forEach(t => { if (sent(t)) done(); else t.onUpdate = () => { t.onUpdate = null; done(); }; }); });
    R.domElement.addEventListener('webglcontextrestored', () => { if (G.texFreed) location.reload(); });
  } catch (e) { console.warn('放掉貼圖原圖時出錯（不影響）', e); }
  if (R.initTexture) try {   // 標題畫面看得到的先傳完（每 25 毫秒讓一次，最多 4 秒），第一格才不會卡住；其餘的標題畫面期間再慢慢傳
    cam.updateMatrixWorld(); const fr = new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)), later = []; upQ.splice(0).forEach(t => upSeen.delete(t));
    S.traverseVisible(o => { if (o.isMesh && o.layers.test(cam.layers)) { const see = !o.frustumCulled || fr.intersectsObject(o); texOf(o, t => (see ? upQ : later).push(t)); } });
    await upPump(25, 0, performance.now() + 4000); upQ.push(...later); G.warming = true;
    (async () => {
      const end = performance.now() + 20000;
      while (upQ.length && performance.now() < end) {
        await new Promise(r => requestAnimationFrame(r));
        const f0 = performance.now(), budget = state === 'title' ? 10 : 4;
        while (upQ.length && performance.now() - f0 < budget) R.initTexture(upQ.shift());
      }
    })().catch(e => console.warn('預先傳貼圖時出錯（不影響）', e)).finally(() => { G.warming = false; });
  } catch (e) { console.warn('預先傳貼圖時出錯（不影響）', e); G.warming = false; }
  requestAnimationFrame(frame);
  if (window.__diag) __diag('可以進入');
  ui.enter.disabled = false; ui.enter.textContent = TOUCH ? '進入' : '鍵盤＋滑鼠';
  try { ((SET.mouse && !TOUCH && enterM) || ui.enter).focus({ preventScroll: true }); } catch (e) { }   // 上次選的那顆預設聚焦
  document.body.classList.add('ready');
  window.__G = { P, W, setState, inspect, focus, second, lookAt, get foc() { return foc; }, get hover() { return hover; }, set hover(r) { hover = r; }, promptHtml: promptHtml_, get state() { return state; }, get insp() { return insp; },interact, putBack, leave, ask, setTime: G.setTime, setWeather: G.setWeather, envState: G.envState };
})().catch(e => { const el = document.getElementById('err'); el.textContent = '載入時出了問題：' + e.message; el.style.display = 'block'; console.error(e); });
