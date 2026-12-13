/* 拿在手上的展示層（12-10 合併「拿起」「檢視」：能拿的東西只剩一種看法，就是拿起）
   拿起來的是真的那一件（不是複製）：整件從房間移到這張疊在房間上面的透明畫布來畫，房間在後面變暗；
   放回去時才移回房間。攝影棚打光、自動測光在這裡，所以白天晚上拿起來都一樣清楚。
   怎麼擺、怎麼轉、遠近、翻頁、翻面、摺報紙……全部還是 game.js 的「拿起」在管，這裡只負責畫：
   鏡頭直接用房間那一台（同位置、同角度、同視角），game.js 裡對著鏡頭算的射線、翻頁方向都不用改。 */
(() => {
  const T = THREE;
  let R = null, S = null, rig = null, key = null, envTex = null, n = 0, sizeKey = '', radNow = 0;
  const el = document.createElement('div'); el.id = 'viewer';
  el.innerHTML = '<div class="vdim"></div><canvas></canvas>';
  document.body.appendChild(el);
  // 名稱＋一兩句說明（viewtext.js）：拿在手上、走近看時共用。寬螢幕在右邊，直式手機在下面
  const cap = document.createElement('div'); cap.id = 'cap'; cap.innerHTML = '<div class="vt"></div><div class="vb"></div>';
  document.body.appendChild(cap);
  const cv = el.querySelector('canvas');
  function init() {
    R = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
    R.outputEncoding = T.sRGBEncoding; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = EXP0; R.physicallyCorrectLights = !!(G.R && G.R.physicallyCorrectLights);
    R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
    S = new T.Scene();
    // 攝影棚打光：燈架跟著鏡頭的方向、中心在手上那件東西 → 東西怎麼轉，光都從鏡頭的右上前方來（主光，暖、投影），左邊補光、後面勾邊
    rig = new T.Group(); S.add(rig);
    key = new T.DirectionalLight(0xfff1dc, 2.2); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0004; key.shadow.normalBias = .01;
    const fill = new T.DirectionalLight(0xdfe8ff, .7), rim = new T.DirectionalLight(0xffffff, 1.1);
    key.userData.dir = new T.Vector3(.5, 1.25, 1.2).normalize(); fill.userData.dir = new T.Vector3(-1.8, .5, 1.1).normalize(); rim.userData.dir = new T.Vector3(-.6, 1.3, -2).normalize();
    [key, fill, rim].forEach(l => { rig.add(l, l.target); l.target.position.set(0, 0, 0); });
    S.add(new T.HemisphereLight(0xf2efe8, 0x3a3430, .55));
    S.userData.lights = [key, fill, rim];
    /* 攝影棚的反光（12-11 晚）：房間的環境反射圖屬於另一張畫布，拿到這裡是全黑的 → 金屬（黃銅瓶、燭台…）拿在手上只剩黑。這裡自己算一張：
       深暖色的小棚子，上面一塊大柔光、四周幾道直的光帶（繞一圈都有，人面向哪邊拿都一樣）。很暗，非金屬的東西幾乎不受影響 */
    try {
      const es = new T.Scene(), geo = new T.BoxGeometry(1, 1, 1), bm = (c, k) => { const m = new T.MeshBasicMaterial({ color: c }); m.color.multiplyScalar(k); return m; }, gs = [];
      const box = (m, x, y, z, sx, sy, sz, ry) => { const b = new T.Mesh(geo, m); b.position.set(x, y, z); b.scale.set(sx, sy, sz); b.rotation.y = ry || 0; es.add(b); gs.push(m); };
      const wall = bm(0x6b5c48, .55); wall.side = T.BackSide; box(wall, 0, 0, 0, 10, 8, 10);
      box(bm(0x3a2c20, .5), 0, -3.9, 0, 9.8, .1, 9.8); box(bm(0xfff0da, 5), 0, 3.8, 0, 4, .1, 4);
      for (let i = 0; i < 6; i++) { const a = (i + .5) * Math.PI / 3; box(bm(i % 2 ? 0xffe6c4 : 0xe6ecff, i % 2 ? 3.4 : 2), Math.sin(a) * 4.4, .5, Math.cos(a) * 4.4, .9, 3.6, .08, a); }
      const pm = new T.PMREMGenerator(R); envTex = pm.fromScene(es, .03).texture; pm.dispose(); geo.dispose(); gs.forEach(m => m.dispose());
    } catch (e) { console.warn('手上展示用的反光算不出來（不影響）', e); }
  }
  function size() { const w = innerWidth, h = innerHeight, pr = Math.min(devicePixelRatio, 2); sizeKey = w + 'x' + h + '@' + pr; R.setPixelRatio(pr); R.setSize(w, h, false); }
  /* 測光：像相機一樣量亮部。淺色的平面正對主光會整片過曝（便利貼、卡片、白紙變成一片白，筆跡和紙色都不見）→ 把曝光往下調到亮部還留得住顏色。
     量的是「物件上最亮兩成的起點」，深色的東西量出來本來就不亮，不會被動到。
     東西會動（飛到鏡頭前、攤開、翻面、被轉動），所以是邊畫邊量：剛拿起的半秒每格量，之後每 0.2 秒量一次；量過的記住，下次拿起直接用 */
  const METENV = 1;
  const EXP0 = 1.05, seenExpo = {}; let expo = EXP0, mcv = null, mg = null, lastMeter = 0, openAt = 0, curId = '', hiP = 232, satP = 0;   // hiP＝亮部壓到多少以下（書用低一點：紙要看得出米黃，不是一片白）
  /* 12-13 效能：原本直接把 WebGL 畫布畫進小畫布再讀像素 → 每讀一次主執行緒都要停下來等顯示卡把這一格畫完（剛拿起那一格還在傳貼圖，量到一次停 0.3 秒，
     拿起後半秒內每 30ms 讀一次）。改成 createImageBitmap：在顯示卡那邊縮成 48×48 再非同步交回來，主執行緒不等；結果晚一兩格才用，曝光本來就是一步步慢慢調的 */
  let mPend = false;
  function meter(now) {
    if (mPend || now - lastMeter < (now - openAt < 600 ? 30 : 200)) return; lastMeter = now;
    if (!mcv) { mcv = document.createElement('canvas'); mcv.width = mcv.height = 48; mg = mcv.getContext('2d', { willReadFrequently: true }); }
    if (window.createImageBitmap) {
      const id = curId; mPend = true;
      createImageBitmap(cv, { resizeWidth: 48, resizeHeight: 48, resizeQuality: 'low' }).then(b => {
        mPend = false; if (id !== curId || !n) { b.close && b.close(); return; }
        mg.clearRect(0, 0, 48, 48); mg.drawImage(b, 0, 0, 48, 48); b.close && b.close(); meterRead();
      }, () => { mPend = false; });
      return;
    }
    mg.clearRect(0, 0, 48, 48); mg.drawImage(cv, 0, 0, 48, 48); meterRead();
  }
  function meterRead() {
    const d = mg.getImageData(0, 0, 48, 48).data, v = [], sat = [];
    for (let k = 0; k < d.length; k += 4) if (d[k + 3] > 200) { const mx = Math.max(d[k], d[k + 1], d[k + 2]); v.push(mx); if (satP && mx > 40 && mx - Math.min(d[k], d[k + 1], d[k + 2]) > mx * .42) sat.push(mx); }
    if (v.length < 12) return; v.sort((a, b) => a - b);
    const p = v[(v.length * .8) | 0];
    // 12-11 大片有顏色的面（合著的書：深紅布、舊皮）：棚燈下會被照成粉亮的顏色，亮部那條規則量不到（它不到 232）→ 有顏色的像素占兩成以上時，另外把它們壓在 satP 以下
    const ps = satP && sat.length > v.length * .2 ? sat.sort((a, b) => a - b)[(sat.length * .8) | 0] : 0;
    if (p > hiP || ps > satP) expo = Math.max(.3, expo * .88); else if (p < hiP - 27 && (!ps || ps < satP - 22) && expo < EXP0) expo = Math.min(EXP0, expo * 1.05);
    if (curId) seenExpo[curId] = expo;
  }
  // 真的物件移進來。陰影旗標先記下來（拿在手上時每個網格都投影、收影），放回去時還原
  function attach(obj) {
    if (!R) init();
    if (obj.parent === S) return;
    const flags = []; obj.traverse(o => { if (o.isMesh) { flags.push([o, o.castShadow, o.receiveShadow]); if (!o.isSprite && !(o.material && o.material.transparent && o.material.depthWrite === false)) { o.castShadow = true; o.receiveShadow = true; } } });
    obj.userData._stage = flags;
    // 12-11 晚：env.js 晚上把每個材質的反射調得很暗 → 拿著的時候金屬的反射拉回正常強度，放回去還原
    const met = []; obj.traverse(o => { if (o.isMesh) [].concat(o.material).forEach(m => { if (m && m.metalness > .5 && m.envMapIntensity < METENV && !met.some(q => q[0] === m)) { met.push([m, m.envMapIntensity]); m.envMapIntensity = METENV; } }); });
    obj.userData._stageEnv = met;
    S.attach(obj); n++; el.classList.add('live');
  }
  /* 這張畫布是另一個 WebGL 繪圖內容，手上那件的貼圖會在這裡再傳一份（手機量到：看過 40 件就多佔 232 MB，一直累積到分頁被系統收掉）
     → 放回去時把這邊這一份刪掉，房間那邊的原貼圖不受影響；下次拿起再傳一次（幾張圖，很快） */
  function freeTex(obj) {
    if (!R || !R.properties) return;
    const gl = R.getContext(), seen = new Set();
    obj.traverse(o => { if (!o.isMesh && !o.isSprite) return; [].concat(o.material).forEach(m => { if (!m) return; for (const k in m) { const t = m[k]; if (!t || !t.isTexture || t.isCubeTexture || seen.has(t)) continue; seen.add(t);
      const tp = R.properties.get(t); if (tp.__webglInit && tp.__webglTexture) { gl.deleteTexture(tp.__webglTexture); R.info.memory.textures--; } R.properties.remove(t); } }); });
    if (R.resetState) R.resetState(); else if (R.state && R.state.reset) R.state.reset();
  }
  // 移回房間原本的上層（位置由 game.js 接著設回去）
  function detach(obj, parent) {
    if (obj.parent !== S) { if (parent && obj.parent !== parent) parent.attach(obj); return; }
    try { freeTex(obj); } catch (e) { console.warn('釋放手上那件的貼圖時出錯（不影響）', e); }
    (obj.userData._stage || []).forEach(([o, c, r]) => { o.castShadow = c; o.receiveShadow = r; }); delete obj.userData._stage;
    (obj.userData._stageEnv || []).forEach(([m, k]) => { m.envMapIntensity = k; }); delete obj.userData._stageEnv;
    parent.attach(obj); n = Math.max(0, n - 1);
    if (!n) { el.classList.remove('live'); if (key.shadow.map) { key.shadow.map.dispose(); key.shadow.map = null; } R.clear(); }
  }
  // 每格畫一次（game.js 的主迴圈呼叫）：c＝手上那件的中心（世界座標）、rad＝它大概的半徑
  function render(cam, c, rad, now) {
    if (!R || !n) return;
    const pr = Math.min(devicePixelRatio, 2); if (sizeKey !== innerWidth + 'x' + innerHeight + '@' + pr) size();
    rad = Math.max(.03, rad || .15);
    rig.position.copy(c); rig.quaternion.copy(cam.quaternion);
    if (Math.abs(rad - radNow) > radNow * .08) {
      radNow = rad; S.userData.lights.forEach(l => l.position.copy(l.userData.dir).multiplyScalar(rad * 6));
      const sc = key.shadow.camera; sc.left = sc.bottom = -rad * 1.7; sc.right = sc.top = rad * 1.7; sc.near = rad * .5; sc.far = rad * 12; sc.updateProjectionMatrix();
    }
    S.environment = envTex;
    R.toneMappingExposure = expo;
    R.render(S, cam);
    try { meter(now || performance.now()); } catch (e) { }
  }
  /* 預熱（12-10 量到：這張畫布是另一個繪圖內容，材質第一次在這裡用要重新編譯；第一次拿起書電腦卡 1 秒、手機卡 2 秒多，第二次才順）
     → 標題畫面期間先把所有拿得起來的東西的材質在這邊編好。只編著色器、不傳貼圖（貼圖傳了會多佔一份記憶體，照舊拿起時才傳）。
     用同形狀、同材質的替身網格去編，真的物件不搬動；替身同一段程式裡加進來又拿掉，不會被畫出來。出錯就跳過，照舊第一次拿起時才編 */
  /* 25 種材質純編譯就要十幾秒（每種 0.2～0.8 秒，編的那一下畫面會停）→ 不能一口氣做、也不能在玩家走動時做：
     標題畫面時連續做；進房間後只在「停下來不動超過 1.2 秒、手上沒東西」時做下一種，一動就讓開。書本排最前面（最常拿、也最卡）。
     沒輪到的照舊第一次拿起時才編 */
  let warmed = false, warmMs = -1, lastInput = 0; const warmLog = [];
  ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart', 'touchmove'].forEach(k => addEventListener(k, () => { lastInput = performance.now(); }, { passive: true, capture: true }));
  const warmOk = () => !n && (document.body.dataset.state === 'title' || (document.body.dataset.state === 'play' && performance.now() - lastInput > 1200));
  async function warm(items, cam) {
    if (warmed) return; warmed = true;
    try {
      if (!R) init();
      const seen = new Set(), tmp = new T.Group(), tw = performance.now();
      const isBook = o => !!(o.userData.def && o.userData.def.book);
      items = items.filter(isBook).concat(items.filter(o => !isBook(o)));
      if (G.shaders) {   // 12-11 效能：先把全部的著色器一起交出去編（core.js G.shaders），下面逐件做的時候就不用等編譯了
        const sh = G.shaders(R, S, cam), all = new Set();
        items.forEach(obj => obj.traverse(o => { if (!o.isMesh || o.isSprite || !o.material || !o.geometry) return; const ms = [].concat(o.material); if (ms.every(m => all.has(m))) return; ms.forEach(m => all.add(m));
          const m = new T.Mesh(o.geometry, o.material); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; tmp.add(m); }));
        S.add(tmp); S.environment = envTex;
        try { sh.kick(); } finally { S.remove(tmp); while (tmp.children.length) tmp.remove(tmp.children[0]); }
        await sh.wait(30000, 120); sh.check();
      }
      /* 12-13：陰影那一套著色器 R.compile 不會編（要真的畫一次才編）→ 第一次拿起時才編，Windows（D3D11）一種要 0.1～0.5 秒。
         用三塊極小、不寫顏色的方塊（正面、背面、雙面三種，陰影著色器就這三種）真的畫一次把它們編好，畫完把陰影圖和畫面清掉 */
      while (!warmOk()) await new Promise(r => setTimeout(r, 250));
      try { const g = new T.PlaneGeometry(.001, .001), ms = [T.FrontSide, T.BackSide, T.DoubleSide].map(sd => new T.MeshBasicMaterial({ side: sd, colorWrite: false, depthWrite: false })),
          bs = ms.map(m => { const b = new T.Mesh(g, m); b.castShadow = true; b.frustumCulled = false; b.position.copy(rig.position); S.add(b); return b; });
        try { R.render(S, cam); } finally { bs.forEach(b => S.remove(b)); g.dispose(); ms.forEach(m => m.dispose()); if (key.shadow.map) { key.shadow.map.dispose(); key.shadow.map = null; } R.clear(); }
      } catch (e) { console.warn('預編陰影著色器時出錯（不影響）', e); }
      for (const obj of items) {
        obj.traverse(o => { if (!o.isMesh || o.isSprite || !o.material || !o.geometry) return; const ms = [].concat(o.material); if (ms.every(m => seen.has(m))) return; ms.forEach(m => seen.add(m));
          const m = new T.Mesh(o.geometry, o.material); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; tmp.add(m); });
        if (!tmp.children.length) continue;
        while (!warmOk()) await new Promise(r => setTimeout(r, 250));
        S.add(tmp); S.environment = envTex;
        const c0 = performance.now(), p0 = R.info.programs.length; let dc = 0;
        try { R.compile(S, cam); } finally { dc = performance.now() - c0; if (dc > 30) warmLog.push((obj.userData.def || {}).id + ':' + Math.round(dc) + 'ms+' + (R.info.programs.length - p0)); warmLog.sum = (warmLog.sum || 0) + dc; S.remove(tmp); while (tmp.children.length) tmp.remove(tmp.children[0]); }
        if (dc > 4) await new Promise(r => setTimeout(r, document.body.dataset.state === 'title' ? 30 : 400));   // 編過一種就讓畫面喘一下；進房間後隔久一點
      }
      warmMs = Math.round(performance.now() - tw);
    } catch (e) { console.warn('預先編手上展示用的著色器時出錯（不影響）', e); }
  }
  // 變暗的那一層：拿起時開、放回時關（東西飛回原位的那半秒畫布還在畫，只是背景先亮回來）
  function show(def) { curId = (def && def.id) || ''; hiP = (def && def.meterHi) || 232; satP = (def && def.meterSat) || 0; expo = seenExpo[curId] || (def && def.expo0) || EXP0; openAt = performance.now(); lastMeter = 0; el.classList.add('on'); }
  function hide() { el.classList.remove('on'); }
  // 說明：def＝要顯示的物件，null＝收掉
  let capKey = null;
  function caption(def, panel) {
    const k = def ? (def.id || def.name || '') + (panel ? '|p' : '') : null; if (k === capKey) return; capKey = k;
    if (!def) { cap.classList.remove('on'); return; }
    cap.classList.toggle('panel', !!panel);   // 走近看時房間沒有變暗，字後面墊一層暗色（不然壓在旁邊的白紙、畫上看不清）
    cap.querySelector('.vt').textContent = def.name || '';
    cap.querySelector('.vb').textContent = (window.viewTextFor ? window.viewTextFor(def) : '') || '';
    cap.classList.add('on');
  }
  // 說明那一塊在畫面上的位置（game.js 用來把東西擺在沒被蓋住的那一塊中間）；side＝在右邊（寬螢幕），否則在下面
  function capRect() { if (!cap.classList.contains('on')) return null; const b = cap.getBoundingClientRect(); return { left: b.left, top: b.top, width: b.width, height: b.height, side: b.width < innerWidth * .7 }; }
  // 自動測試用
  function dbg() { return { n, on: el.classList.contains('on'), live: el.classList.contains('live'), expo: +expo.toFixed(3), cap: capKey, warmMs, warmSum: Math.round(warmLog.sum || 0), warmLog: warmLog.join(" "), progs: R ? R.info.programs.length : 0, held: S ? S.children.filter(o => o.userData && o.userData.isItem).map(o => (o.userData.def || {}).id) : [] }; }
  G.stage = { attach, detach, render, show, hide, caption, capRect, dbg, warm, active: () => n > 0, scene: () => S };
})();
