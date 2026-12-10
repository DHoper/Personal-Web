/* 獨立檢視（12-09 使用者）：任何物件都能「單獨拿出來看」——場景裡的東西留在原位，
   另開一個全畫面的展示台：複製一份模型放在中間，拖曳轉動、滾輪遠近、慢慢自轉；右邊是名字和說明。
   跟「拿起來看」不同：重的東西（打字機、扶手椅）拿不起來，但都能獨立檢視。 */
(() => {
  const T = THREE;
  let R = null, S = null, cam = null, pivot = null, open = false, raf = 0, last = 0;
  let yawC = null, swing = 1, yaw = .6, pitch = .25, dist = 1, vyaw = 0, dragging = false, px = 0, py = 0, idle = 0, fitR = .3, cY = .15, onClose = null;
  let r0 = 1, shX = 0, shY = 0, swingC = null, fr = {}, cls = 'any', curId = '', box8 = [];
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
  /* ---------- 初始構圖（12-10 使用者：「物件被檢視時的初始大小與位置也請都個別優化調整」） ----------
     一打開的角度、大小、位置：先照外形分類取預設（CLS），再用 VIEW 表逐件覆寫；沒寫的欄位就用分類的預設。
     欄位：yaw   鏡頭繞到物品的哪一邊（弧度；0＝正面，正值＝往物品的右邊繞。靠牆的薄東西是相對它朝房間那一面）
           pitch 俯角（弧度；0＝平視，1.35＝幾乎正上方）
           fill  佔可用畫面的比例（可用畫面＝扣掉說明文字那一塊；不寫＝寬螢幕高 .7、寬 .78，直式手機高、寬都 .72）
           dx,dy 在畫面上再移一點（可用畫面半寬、半高的比例；+右 +上）
           spin  0＝放著不自動轉
     大小不是用外接球估，是把外框八個角實際投影到畫面上量（扁的、長的東西才不會小到一點或切邊） */
  const CLS = {
    any: { yaw: .6, pitch: .22 },          // 一般立體的東西：斜前方、稍微俯視
    tall: { yaw: .5, pitch: .12 },         // 高的（立燈、衣帽架）：幾乎平視，才看得到全身
    flat: { yaw: 0, pitch: 1.05 },         // 平躺的薄東西（紙、卡片、地毯）：從上面看正面，不要只露邊
    wall: { yaw: .3, pitch: .08 },         // 靠牆的薄東西（畫、月曆、軟木板）：正面稍微偏一點
    book: { yaw: .3, pitch: .95 },         // 書（在自己的座標裡都是平躺、封面朝上）：從上面看封面
  };
  const VIEW = {
    rug: { yaw: .45, pitch: .7 },                    // 地毯：斜上方，看得到花紋也有遠近
    drawer: { yaw: .5, pitch: .5 },                  // 抽屜：俯視多一點，看得到裡面
    'drawer.magnifier': { yaw: 1, pitch: 1 },        // 放大鏡：轉成斜的，不要直直一條
    'drawer.ribbon': { pitch: .6 },                  // 扁的盒子類：俯視多一點，看蓋子
    'drawer.usb': { pitch: .5 },
    inkpad: { pitch: .55 },
    pencils: { yaw: .35, pitch: .55 },
    frame: { yaw: .3, pitch: .12 },                  // 桌上相框、小畫框：正面為主
    smallframe: { yaw: .3, pitch: .1 },
    envelope: { yaw: .15, pitch: .85 },              // 信封、電話簿：平放的，從上面看正面
    addrbook: { yaw: .3, pitch: .9 },
  };
  const pick = def => { if (!def) return null; return VIEW[def.id] || (def.name && VIEW[def.name]) || null; };
  const v3 = new T.Vector3(), tgt = new T.Vector3();
  function pose(yw, pt, r) { tgt.set(0, cY, 0); cam.position.set(tgt.x + r * Math.cos(pt) * Math.sin(yw), tgt.y + r * Math.sin(pt), tgt.z + r * Math.cos(pt) * Math.cos(yw)); cam.lookAt(tgt); cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); }
  // 外框八個角現在在畫面上的範圍（像素；原點在畫面中心，+右 +上）
  function rectNow() { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const c of box8) { v3.copy(c).project(cam); const x = v3.x * innerWidth / 2, y = v3.y * innerHeight / 2; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return { x0, x1, y0, y1 }; }
  // 可用畫面（像素，原點左上）：寬螢幕說明在右邊 → 用它左邊那一塊；直式手機說明在下面 → 用它上面（面板最上面兩成是漸層，可以疊一點）
  function avail() { const W = innerWidth, H = innerHeight, b = el.querySelector('.vinfo').getBoundingClientRect(), bottom = b.width > W * .7;
    return bottom ? { x0: 0, x1: W, y0: 40, y1: Math.max(H * .4, b.top + b.height * .2), side: false } : { x0: W * .05, x1: Math.max(W * .45, b.left - 24), y0: 20, y1: H - 60, side: true }; }
  function fit() {
    if (!box8.length) return;
    const a = avail(), aw = (a.x1 - a.x0) / 2, ah = (a.y1 - a.y0) / 2, fw = fr.fill || (a.side ? .78 : .72), fh = fr.fill || (a.side ? .7 : .72), rMin = fitR * 1.1;
    let r = fitR * 4;
    for (let i = 0; i < 10; i++) { pose(yaw, pitch, r); const q = rectNow(); r = Math.max(rMin, r * Math.max((q.x1 - q.x0) / (2 * aw * fw), (q.y1 - q.y0) / (2 * ah * fh))); }
    // 轉到別的角度也不能超出可用畫面（靠牆的薄東西只會在正面附近轉）
    for (let j = 1; j < 8; j++) { const yw = yawC !== null ? yawC + (j - 4) * YAWLIM / 4 : yaw + j * Math.PI / 4; pose(yw, pitch, r); const q = rectNow(), k = Math.max((q.x1 - q.x0) / (2 * aw), (q.y1 - q.y0) / (2 * ah)); if (k > 1) r *= k; }
    pose(yaw, pitch, r); const q = rectNow(), ppm = innerHeight / 2 / Math.tan(cam.fov * Math.PI / 360) / r;   // 在物品那個距離，一公尺是幾個像素
    const wantX = (a.x0 + a.x1) / 2 - innerWidth / 2 + (fr.dx || 0) * aw, wantY = innerHeight / 2 - (a.y0 + a.y1) / 2 + (fr.dy || 0) * ah;
    r0 = r; shX = (wantX - (q.x0 + q.x1) / 2) / ppm / r; shY = (wantY - (q.y0 + q.y1) / 2) / ppm / r;
  }
  // 自動測試用：現在的構圖（外框在畫面上的範圍、可用畫面、佔比）
  function dbg() { if (!open) return null; const a = avail(), q = rectNow(), W = innerWidth, H = innerHeight, x0 = q.x0 + W / 2, x1 = q.x1 + W / 2, y0 = H / 2 - q.y1, y1 = H / 2 - q.y0;
    return { id: curId, cls, yaw: +yaw.toFixed(3), pitch: +pitch.toFixed(3), rect: [x0, y0, x1, y1].map(Math.round), avail: [a.x0, a.y0, a.x1, a.y1].map(Math.round), fw: +((x1 - x0) / (a.x1 - a.x0)).toFixed(3), fh: +((y1 - y0) / (a.y1 - a.y0)).toFixed(3), size: box8.length ? [box8[7].x * 2, box8[7].y, box8[7].z * 2].map(v => +v.toFixed(3)) : null }; }
  function size() { const w = innerWidth, h = innerHeight; R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  function frame(t) {
    raf = requestAnimationFrame(frame); const dt = Math.min(.05, (t - last) / 1000 || .016); last = t;
    // 12-10 使用者：「若不打算做背面，就不要讓人可以翻到背面」→ 薄的東西（畫、月曆、標本盒、牆上的紙）只能在正面左右各約 50° 看；自動轉也只在這個範圍裡來回擺
    if (!dragging) { idle += dt; yaw += vyaw; vyaw *= Math.pow(.05, dt); if (idle > 2.5 && fr.spin !== 0) { const sc = yawC !== null ? yawC : swingC, sl = yawC !== null ? YAWLIM * .7 : .3; if (sc !== null && Math.abs(yaw + dt * .25 * swing - sc) > sl) swing = Math.sign(sc - yaw) || 1; yaw += dt * (swingC !== null ? .12 : .25) * swing; } yaw = lim(yaw); }
    // 距離與位置：打開時算好的 r0（fit()），滾輪／雙指只乘上 dist；畫面上的平移跟距離等比，放大縮小時東西留在原地
    const r = r0 * dist; pose(yaw, pitch, r);
    cam.position.addScaledVector(v3.setFromMatrixColumn(cam.matrixWorld, 0), -shX * r).addScaledVector(v3.setFromMatrixColumn(cam.matrixWorld, 1), -shY * r);
    // 近遠裁切面跟著距離走：大件（地毯）在手機上要退到 6 公尺外，近裁切面還留在 1 公分的話，差 0.2 公釐的兩層會互相閃（地毯面變成一片粉紅）
    const nr = Math.max(.01, (r - fitR * 1.2) * .6), fa = r + fitR * 6;
    if (Math.abs(cam.near - nr) > nr * .05 || Math.abs(cam.far - fa) > fa * .05) { cam.near = nr; cam.far = fa; cam.updateProjectionMatrix(); }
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
    // 外框只算真的畫得出來的網格：自己和上層都沒被藏起來、材質不是隱形的（原本 expandByObject 會把底下藏起來的替代零件、點擊用的隱形板也算進去：地毯算成 1 公尺高、盆栽算成 1 公尺寬，東西就只剩小小一個）
    const box = new T.Box3(), tb = new T.Box3(), shown = o => { for (let p = o; p && p !== pivot; p = p.parent) if (!p.visible) return false; return [].concat(o.material).some(m => m && m.visible !== false && !(m.transparent && m.opacity <= .02)); };
    cp.traverse(o => { if (!(o.isMesh && o.geometry && shown(o))) return; if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      if (o.isInstancedMesh) { const im = new T.Matrix4(); for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, im); box.union(tb.copy(o.geometry.boundingBox).applyMatrix4(im.premultiply(o.matrixWorld))); } }   // 一次畫很多份的（地毯流蘇）：每一份各自算
      else box.union(tb.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld)); });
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
    // 初始構圖：先照外形分類取預設，再用 VIEW 表逐件覆寫
    const flat = sz.y < .22 * Math.min(sz.x, sz.z);
    cls = def && def.book ? 'book' : yawC !== null ? 'wall' : flat ? 'flat' : sz.y > 1.6 * Math.max(sz.x, sz.z) ? 'tall' : 'any';
    curId = (def && def.id) || '';
    fr = Object.assign({}, CLS[cls], pick(def));
    swingC = cls === 'flat' || fr.swing ? (fr.yaw || 0) : null;
    yaw = (yawC !== null ? yawC : 0) + (fr.yaw || 0); pitch = fr.pitch; dist = 1; vyaw = 0; idle = 0;
    box8 = []; for (let i = 0; i < 8; i++) box8.push(new T.Vector3((i & 1 ? .5 : -.5) * sz.x, i & 2 ? sz.y : 0, (i & 4 ? .5 : -.5) * sz.z));
    const card = def && def.card ? def.card() : null;
    // 12-09 使用者：檢視只配一兩句簡短、典雅的說明（viewtext.js），不放長篇卡片內容
    // 12-09：說明用物件 id 找（viewtext.js 的 viewTextFor），名稱只拿來顯示
    const nm = (def && def.name) || '';
    el.querySelector('.vt').textContent = nm || (card && card.t) || '';
    el.querySelector('.vs').textContent = '';
    el.querySelector('.vb').textContent = (window.viewTextFor ? window.viewTextFor(def) : '') || (def && def.view && def.view.text) || '';
    onClose = done; open = true; el.classList.add('on'); size(); fit(); last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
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
  addEventListener('resize', () => { if (open) { size(); fit(); } });
  addEventListener('keydown', e => { if (open && (e.code === 'Escape' || e.code === 'KeyV' || e.code === 'KeyE')) { e.preventDefault(); e.stopImmediatePropagation(); close(); } }, true);
  G.viewItem = open_; G.viewClose = close; G.viewOpen = () => open; G.viewDbg = dbg;
})();
