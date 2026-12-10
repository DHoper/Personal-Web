/* 獨立檢視（12-09 使用者）：任何物件都能「單獨拿出來看」——場景裡的東西留在原位，
   另開一個全畫面的展示台：複製一份模型放在中間，拖曳轉動、滾輪遠近、慢慢自轉；右邊是名字和說明。
   跟「拿起來看」不同：重的東西（打字機、扶手椅）拿不起來，但都能獨立檢視。 */
(() => {
  const T = THREE;
  let R = null, S = null, cam = null, pivot = null, open = false, raf = 0, last = 0;
  let yawC = null, swing = 1, yaw = .6, pitch = .25, dist = 1, vyaw = 0, dragging = false, px = 0, py = 0, idle = 0, fitR = .3, cY = .15, onClose = null;
  const el = document.createElement('div'); el.id = 'viewer';
  const TOUCHV = matchMedia('(pointer:coarse)').matches && !matchMedia('(pointer:fine)').matches;
  el.innerHTML = '<canvas></canvas><div class="vinfo"><div class="vt"></div><div class="vs"></div><div class="vb"></div></div>' +
    (TOUCHV ? '<div class="vhint"><span><kbd>拖曳</kbd>轉動</span><span><kbd>雙指</kbd>遠近</span><a href="#" class="vclose"><kbd>✕</kbd>關閉</a></div>'
      : '<div class="vhint"><span><kbd>拖曳</kbd>轉動</span><span><kbd>滾輪</kbd>遠近</span><a href="#" class="vclose"><kbd>V</kbd>或<kbd>右鍵</kbd>關閉</a></div>');
  document.body.appendChild(el);
  const cv = el.querySelector('canvas');
  function init() {
    R = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
    R.outputEncoding = T.sRGBEncoding; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.05; R.physicallyCorrectLights = !!(G.R && G.R.physicallyCorrectLights);
    R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
    S = new T.Scene(); cam = new T.PerspectiveCamera(32, 1, .01, 50);
    // 攝影棚打光：主光（暖、投影）＋補光＋背光，地上一片接影子的圓盤
    const key = new T.DirectionalLight(0xfff1dc, 2.2); key.position.set(1.2, 2.2, 1.6); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0004; key.shadow.normalBias = .01;
    const fill = new T.DirectionalLight(0xdfe8ff, .7); fill.position.set(-1.8, .8, 1.0);
    const rim = new T.DirectionalLight(0xffffff, 1.1); rim.position.set(-.6, 1.4, -2);
    S.add(key, key.target, fill, rim, new T.HemisphereLight(0xf2efe8, 0x3a3430, .55));
    S.userData.key = key;
    const floor = new T.Mesh(new T.CircleGeometry(1, 64), new T.ShadowMaterial({ opacity: .28 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; floor.visible = false; S.add(floor); S.userData.floor = floor;   // 12-09 使用者：不要背景隔開 → 透明疊在房間上，不畫地面影子圓盤
    pivot = new T.Group(); S.add(pivot);
    // 12-10 使用者：「雙手指縮放時很容易讓物品旋轉」→ 兩指各自發 pointermove、互相搶 px/py 變成大幅轉動；第二指落下就只縮放，全部手指離開前不轉
    const pts = new Set(); let multi = 0, dragId = -1;
    cv.addEventListener('pointerdown', e => { pts.add(e.pointerId); vyaw = 0; idle = 0; if (pts.size > 1) { multi = 1; dragging = false; return; } if (multi) return; dragging = true; dragId = e.pointerId; px = e.clientX; py = e.clientY; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', e => { if (!dragging || multi || e.pointerId !== dragId) return; const dx = e.clientX - px, dy = e.clientY - py; px = e.clientX; py = e.clientY; yaw = lim(yaw - dx * .008); pitch = Math.max(-.2, Math.min(1.35, pitch + dy * .006)); vyaw = -dx * .008; });
    const ptUp = e => { pts.delete(e.pointerId); dragging = false; if (!pts.size) multi = 0; else vyaw = 0; };
    cv.addEventListener('pointerup', ptUp); cv.addEventListener('pointercancel', ptUp);
    cv.addEventListener('wheel', e => { e.preventDefault(); dist = Math.max(.45, Math.min(2.6, dist * (1 + e.deltaY * .0012))); idle = 0; }, { passive: false });
    let pinch = 0; cv.addEventListener('touchmove', e => { if (e.touches.length === 2) { const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY); if (pinch) dist = Math.max(.45, Math.min(2.6, dist * pinch / d)); pinch = d; } }, { passive: true });
    cv.addEventListener('touchend', () => { pinch = 0; });
    el.querySelector('.vclose').addEventListener('click', e => { e.preventDefault(); close(); });
    cv.addEventListener('contextmenu', e => { e.preventDefault(); close(); });   // 右鍵一律是返回
  }
  const YAWLIM = .9, lim = v => yawC === null ? v : Math.max(yawC - YAWLIM, Math.min(yawC + YAWLIM, v));
  function size() { const w = innerWidth, h = innerHeight; R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  function frame(t) {
    raf = requestAnimationFrame(frame); const dt = Math.min(.05, (t - last) / 1000 || .016); last = t;
    // 12-10 使用者：「若不打算做背面，就不要讓人可以翻到背面」→ 薄的東西（畫、月曆、標本盒、牆上的紙）只能在正面左右各約 50° 看；自動轉也只在這個範圍裡來回擺
    if (!dragging) { idle += dt; yaw += vyaw; vyaw *= Math.pow(.05, dt); if (idle > 2.5) { if (yawC !== null && Math.abs(yaw + dt * .25 * swing - yawC) > YAWLIM * .7) swing = -swing; yaw += dt * .25 * swing; } yaw = lim(yaw); }
    // 距離：整個外接球放進畫面（取直、橫視角較窄的那個）；寬螢幕時鏡頭往右移，物品落在左半、讓出右邊說明
    // 12-10 使用者手機截圖「UI問題」：直立手機時說明壓在物品上 → 物品放上半部（只用上面約 55% 的高度來放），說明在下半部
    const port = innerHeight > innerWidth && innerWidth <= 900, side = !port;
    const vh0 = cam.fov * Math.PI / 360, vh = port ? Math.atan(Math.tan(vh0) * .55) : vh0, hh = Math.atan(Math.tan(vh0) * cam.aspect * (side ? .62 : 1));
    const r = fitR / Math.sin(Math.min(vh, hh)) * 1.12 * dist, tgt = new T.Vector3(0, cY, 0);
    const off = side ? -r * Math.tan(hh) * .55 : 0, offY = port ? r * Math.tan(vh0) * .42 : 0;
    cam.position.set(tgt.x + r * Math.cos(pitch) * Math.sin(yaw), tgt.y + r * Math.sin(pitch), tgt.z + r * Math.cos(pitch) * Math.cos(yaw));
    cam.lookAt(tgt); cam.updateMatrixWorld();
    if (off) { const right = new T.Vector3().setFromMatrixColumn(cam.matrixWorld, 0); cam.position.addScaledVector(right, -off); }
    if (offY) { const up = new T.Vector3().setFromMatrixColumn(cam.matrixWorld, 1); cam.position.addScaledVector(up, -offY); }
    R.render(S, cam);
  }
  function open_(root, def, done) {
    if (!R) init();
    while (pivot.children.length) pivot.remove(pivot.children[0]);
    // 複製一份：模型本身（含 glb）、材質共用；只帶看得見的網格，點擊用的隱形板不帶
    // userData 裡有函式、互相參照（書的翻頁狀態），three 的 clone 會用 JSON 複製它而出錯 → 複製時先暫時拿掉
    // 12-09 使用者：檢視只看它本身（書架不帶架上的書、桌子不帶桌上東西）→ 底下另外登記的物件先拆下來，複製完放回原位
    // 12-10 使用者：「書桌檢視 該包含抽屜吧」→ 本身結構的一部分（def.part，例如書桌的抽屜）照樣帶著；抽屜裡另外登記的名片、鑰匙還是拆掉
    const isPart = o => o.userData.def && o.userData.def.part;
    const nested = []; root.traverse(o => { if (o !== root && o.userData.isItem && !isPart(o) && o.parent) nested.push(o); });
    const top = nested.filter(o => { for (let p = o.parent; p && p !== root; p = p.parent) if (p.userData.isItem && !isPart(p)) return false; return true; });
    const detached = top.map(o => { const p = o.parent, i = p.children.indexOf(o); p.children.splice(i, 1); return [o, p, i]; });
    const saved = []; root.traverse(o => { saved.push([o, o.userData]); o.userData = {}; });
    let cp; try { cp = root.clone(true); } finally { saved.forEach(([o, u]) => { o.userData = u; }); for (let k = detached.length - 1; k >= 0; k--) { const [o, p, i] = detached[k]; p.children.splice(i, 0, o); } }
    cp.position.set(0, 0, 0); cp.quaternion.identity(); cp.scale.copy(root.getWorldScale(new T.Vector3()));
    cp.visible = true;   // 12-10：拿在手上時按「檢視」，原物會先被藏起來（不然兩邊各畫一份），複製出來的這份跟著變成看不見 → 檢視畫面是空的
    cp.traverse(o => { o.layers.set(0); if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } if (o.isLight) o.visible = false; });
    pivot.add(cp); cp.updateMatrixWorld(true);
    const box = new T.Box3(); cp.traverse(o => { if (o.isMesh && o.visible) { o.geometry.computeBoundingBox && !o.geometry.boundingBox && o.geometry.computeBoundingBox(); box.expandByObject(o); } });
    if (box.isEmpty()) box.setFromObject(cp);
    const c = box.getCenter(new T.Vector3()), sz = box.getSize(new T.Vector3());
    cp.position.set(-c.x, -box.min.y, -c.z);                               // 底部放在展示台上、置中
    fitR = sz.length() * .5 || .2; cY = sz.y * .5;                        // 外接球半徑、看向物品中段
    S.userData.floor.scale.setScalar(fitR * 3.5);
    const k = S.userData.key; k.position.set(fitR * 4, fitR * 7, fitR * 5); k.target.position.set(0, fitR * .6, 0);
    const sc = k.shadow.camera; sc.left = sc.bottom = -fitR * 2.2; sc.right = sc.top = fitR * 2.2; sc.near = .01; sc.far = fitR * 20; sc.updateProjectionMatrix();
    S.environment = G.S && G.S.environment || null;
    // 薄的東西（水平方向一邊不到另一邊的 2 成）：找出朝房間那一面，鏡頭只在那一面前面
    yawC = null; swing = 1;
    const thinZ = sz.z < .2 * sz.x, thinX = sz.x < .2 * sz.z;
    if ((thinZ || thinX) && sz.y > Math.min(sz.x, sz.z) * 2) {
      const wp = root.getWorldPosition(new T.Vector3()), inward = new T.Vector3(-wp.x, 0, -wp.z).normalize().applyQuaternion(root.getWorldQuaternion(new T.Quaternion()).invert());
      yawC = thinZ ? (inward.z >= 0 ? 0 : Math.PI) : (inward.x >= 0 ? Math.PI / 2 : -Math.PI / 2);
    }
    yaw = yawC === null ? .6 : yawC + .35; pitch = .22; dist = 1; vyaw = 0; idle = 0;
    const card = def && def.card ? def.card() : null;
    // 12-09 使用者：檢視只配一兩句簡短、典雅的說明（viewtext.js），不放長篇卡片內容
    // 12-09：說明用物件 id 找（viewtext.js 的 viewTextFor），名稱只拿來顯示
    const nm = (def && def.name) || '';
    el.querySelector('.vt').textContent = nm || (card && card.t) || '';
    el.querySelector('.vs').textContent = '';
    el.querySelector('.vb').textContent = (window.viewTextFor ? window.viewTextFor(def) : '') || (def && def.view && def.view.text) || '';
    onClose = done; open = true; el.classList.add('on'); size(); last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
    window.AU && AU.play && AU.play('ui');
  }
  /* 12-10 手機記憶體：這張畫布是另一個 WebGL 繪圖內容，看過的每件東西的貼圖都會在這裡再傳一份，原本關掉檢視也不釋放
     （量到：看過 40 件就多佔 232 MB，一直累積到分頁被系統收掉）。→ 關閉時把這一份刪掉，只刪這個繪圖內容裡的，房間那邊的原貼圖不受影響；
     下次打開再傳一次（幾張圖，很快）。畫面完全不變 */
  function freeGpu() {
    if (!R || !R.properties) return;
    const gl = R.getContext(), seen = new Set();
    pivot.traverse(o => { if (!o.isMesh) return; [].concat(o.material).forEach(m => { if (!m) return; for (const k in m) { const t = m[k]; if (!t || !t.isTexture || t.isCubeTexture || seen.has(t)) continue; seen.add(t);
      const tp = R.properties.get(t); if (tp.__webglInit && tp.__webglTexture) { gl.deleteTexture(tp.__webglTexture); R.info.memory.textures--; } R.properties.remove(t); } }); });
    const sh = S.userData.key.shadow; if (sh.map) { sh.map.dispose(); sh.map = null; }
    if (R.resetState) R.resetState(); else if (R.state && R.state.reset) R.state.reset();
  }
  function close() { if (!open) return; open = false; el.classList.remove('on'); cancelAnimationFrame(raf); try { freeGpu(); } catch (e) { console.warn('釋放檢視貼圖時出錯（不影響）', e); } while (pivot.children.length) pivot.remove(pivot.children[0]); const f = onClose; onClose = null; if (f) f(); }
  addEventListener('resize', () => { if (open) size(); });
  addEventListener('keydown', e => { if (open && (e.code === 'Escape' || e.code === 'KeyV' || e.code === 'KeyE')) { e.preventDefault(); e.stopImmediatePropagation(); close(); } }, true);
  G.viewItem = open_; G.viewClose = close; G.viewOpen = () => open;
})();
