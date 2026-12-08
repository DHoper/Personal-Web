/* Koros Studio 3D — 玩家、狀態、介面、主迴圈 */
(async () => {
  const T = G.T, S = G.S, cam = G.cam, R = G.R;
  const $ = id => document.getElementById(id);
  const ui = { title: $('title'), bar: $('bar'), enter: $('enter'), hud: $('hud'), prompt: $('prompt'), cross: $('cross'), act: $('act'), hint: $('hint'), pause: $('pause'), tw: $('tw'), resume: $('resume') };

  /* ---------- 設定 ---------- */
  const TOUCH = matchMedia('(pointer:coarse)').matches && !matchMedia('(pointer:fine)').matches;
  if (TOUCH) document.body.classList.add('touch');
  const SET = Object.assign({ shadows: TOUCH ? 0 : 1 }, { sens: 1, master: .8, music: .7, sfx: .9, fov: 70, invert: 0 }, (() => { try { return JSON.parse(localStorage.getItem('koros3d') || '{}'); } catch (e) { return {}; } })());
  const saveSet = () => { try { localStorage.setItem('koros3d', JSON.stringify(SET)); } catch (e) { } };
  AU.setVol({ master: SET.master, music: SET.music, sfx: SET.sfx });

  /* ---------- 載入 ---------- */
  const imgs = ['np-page.webp', 'nb-cover.webp', 'pf-cover.webp', 'pf-spread.webp', 'nb-spread.webp', 'bk-spread.webp', 'bk-cover.webp', 'postcard-front.webp', 'postcard-back.webp', 'fr-back.webp', 'stamp-album.webp', 'cork-board.webp', 'stamp-tapir.webp', 'ui-pinnote.webp', 'ui-sticky.webp', 'ui-indexcard.webp', 'fx-zzz.webp', 'fx-steam.webp', 'avatar-real.webp', 'out-day.webp', 'out-night.webp', 'w-oracle-tarot.webp', 'w-wenmingtang.webp', 'w-vidscope.webp', 'w-jobfit.webp', 'w-webpet.webp'];
  for (let i = 0; i < 41; i++) imgs.push(`sp/${String(i).padStart(2, '0')}.webp`);
  let pImg = 0, pFont = 0; const prog = () => { ui.bar.style.width = (pImg * 70 + pFont * 30).toFixed(1) + '%'; };
  const allText = JSON.stringify([WORKS, EXP, PROJ, ME, NOTES, QA, SKILLS]).replace(/[\x00-\x7f]/g, '') + '交付日報工作專案特刊基本資料現職所在地語言學歷給你謝謝逛到這裡有想聊的歡迎來信一個系統一張筆記本技能坐下來問我一個問題回答都是事先寫好的熟練常用用過原始碼紙箱名片鑰匙';
  const fontJobs = ['900 40px "Noto Serif TC"', '600 40px "Noto Serif TC"', '400 40px "Noto Serif TC"', '400 30px "LXGW WenKai TC"', '700 30px "LXGW WenKai TC"', '400 20px "Courier Prime"', '700 20px "Courier Prime"'];
  const fontsP = Promise.race([Promise.all(fontJobs.map(f => document.fonts.load(f, allText).then(() => { pFont += 1 / fontJobs.length; prog(); }))), new Promise(r => setTimeout(r, 9000))]).catch(() => { });
  await Promise.all([G.loadImages(imgs, p => { pImg = p; prog(); }), fontsP]);
  ui.bar.style.width = '100%';

  /* ---------- 日夜 ---------- */
  let nightK = 0, nightT = 0;
  G.setNight = (n, instant) => { if (G.W) G.W.night = n; nightT = n ? 1 : 0; if (instant) nightK = nightT; AU.setEnv({ night: n }); };
  const W = G.buildWorld();
  W.weather = G.WEATHER.now; W.wind = G.WEATHER_FX[W.weather].wind;
  /* ---------- 替換成 Blender 模型（models.json） ---------- */
  try {
    const man = await fetch('models.json').then(r => r.ok ? r.json() : {}).catch(() => ({}));
    const list = Object.entries(man).filter(([k, v]) => !k.startsWith('_') && v && (typeof v === 'string' || v.file));
    if (list.length && THREE.GLTFLoader) {
      const L = new THREE.GLTFLoader(); let done = 0;
      ui.enter.textContent = '擺放模型中…';
      await Promise.all(list.map(([id, v]) => new Promise(res => {
        const c = typeof v === 'string' ? { file: v } : v;
        L.load(c.file, g => { G.swapModel(id, g, c); res(); }, undefined, e => { console.warn('模型載入失敗', id, c.file, e); res(); });
      }).then(() => { done++; ui.bar.style.width = (70 + 30 * done / list.length) + '%'; })));
    }
  } catch (e) { console.warn(e); }
  /* ---------- 窗外的雨 ---------- */
  const RAIN_N = 900, rainPos = new Float32Array(RAIN_N * 6);
  for (let i = 0; i < RAIN_N; i++) { const x = G.rnd(-1.7, 1.7), y = G.rnd(0, 3), z = G.rnd(-2.2, -2.9); rainPos.set([x, y, z, x - .012, y - .14, z], i * 6); }
  const rainGeo = new T.BufferGeometry(); rainGeo.setAttribute('position', new T.BufferAttribute(rainPos, 3));
  const rainLines = new T.LineSegments(rainGeo, new T.LineBasicMaterial({ color: 0xe4ebf2, transparent: true, opacity: .62, fog: false }));
  rainLines.visible = W.weather === 'rain'; rainLines.frustumCulled = false; S.add(rainLines);

  /* ---------- 玩家 ---------- */
  const P = G.P = { x: .9, z: 1.35, yaw: .5, pitch: -.08, vx: 0, vz: 0, h: 1.6, hT: 1.6, bob: 0, step: 0, sit: false, crouch: false };
  const keys = new Set();
  let state = 'title', locked = false, noLock = false, hover = null;
  const RAD = .22;
  const SIT = { x: 0, z: -.92, h: 1.13, yaw: 0 };
  G.toggleSit = () => {
    if (P.sit) { P.sit = false; P.x = 0; P.z = -.42; P.hT = 1.6; G.cols.push(G.chairCol); AU.play('step', null, 1); }
    else { P.sit = true; P.hT = SIT.h; G.cols.splice(G.cols.indexOf(G.chairCol), 1); AU.play('step', null, 1); W.chair.position.z = -.82; P.yaw = SIT.yaw; G.say('sit', { once: 1 }); }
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
    if (!P.sit) P.hT = P.crouch ? 1.12 : 1.6;
    const sp = P.crouch ? .9 : 1.55;
    const len = Math.hypot(fx, fz) || 1; fx /= len; fz /= len;
    const s = Math.sin(P.yaw), c = Math.cos(P.yaw);
    let tx = (fx * c + fz * s) * sp, tz = (-fx * s + fz * c) * sp;
    if (P.target && (fx || fz || state !== 'play')) P.target = null;
    if (P.target) {
      const dx = P.target.x - P.x, dz = P.target.z - P.z, d = Math.hypot(dx, dz);
      const v0 = Math.hypot(P.vx, P.vz); P.target.stuck = v0 < .12 && P.target.age > .4 ? (P.target.stuck || 0) + dt : 0; P.target.age = (P.target.age || 0) + dt;
      if (d < .1 || P.target.stuck > .35) { P.target = null; }
      else { const k = Math.min(1, d * 2.2); tx = dx / d * sp * k; tz = dz / d * sp * k; fx = 1; }
    }
    const acc = (fx || fz) ? 9 : 11;
    P.vx += (tx - P.vx) * Math.min(1, dt * acc); P.vz += (tz - P.vz) * Math.min(1, dt * acc);
    if (P.sit) { P.x += (SIT.x - P.x) * Math.min(1, dt * 6); P.z += (SIT.z - P.z) * Math.min(1, dt * 6); P.vx = P.vz = 0; }
    else { const [nx, nz] = collide(P.x + P.vx * dt, P.z + P.vz * dt); P.x = nx; P.z = nz; }
    P.h += (P.hT - P.h) * Math.min(1, dt * 8);
    const v = Math.hypot(P.vx, P.vz);
    if (v > .15) { const prev = Math.floor(P.bob / Math.PI); P.bob += v * dt * 6.2; if (Math.floor(P.bob / Math.PI) !== prev) AU.play('step', null, run); }
    else P.bob += (Math.round(P.bob / Math.PI) * Math.PI - P.bob) * Math.min(1, dt * 6);
    P.amp = Math.min(1, v / 1.6);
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
  function lock() { if (noLock) { setState('play'); return; } try { const p = cv.requestPointerLock(); if (p && p.catch) p.catch(() => { noLock = true; setState('play'); }); } catch (e) { noLock = true; setState('play'); } }
  document.addEventListener('pointerlockchange', () => {
    locked = document.pointerLockElement === cv;
    if (locked) { ui.resume.classList.remove('on'); if (state === 'pause' || state === 'title' || state === 'play') setState('play'); }
    else if (state === 'play' && !noLock) setState('pause');
  });
  document.addEventListener('pointerlockerror', () => { noLock = true; if (state === 'title' || state === 'pause') setState('play'); });
  let drag = null;
  function onMove(e) {
    if (state === 'play' && (locked || (noLock && drag))) {
      const k = .0022 * SET.sens / (G.viewZoom ? G.viewZoom() : 1); P.yaw -= e.movementX * k; P.pitch -= e.movementY * k * (SET.invert ? -1 : 1);
      P.pitch = Math.max(-1.45, Math.min(1.35, P.pitch));
      if (P.sit) P.yaw = Math.max(SIT.yaw - 1.3, Math.min(SIT.yaw + 1.3, P.yaw));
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
    mouse.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  }
  document.addEventListener('mousemove', onMove);
  const mouse = new T.Vector2();
  function onDown(e) {
    if (e.button === 2) return;
    drag = { moved: 0 };
    if (insp) insp.vx = insp.vy = 0;
    if (state === 'play' && !locked && !noLock) { lock(); drag = null; return; }
    if (state === 'inspect' && insp && insp.def.book && insp.def.pages.isOpen() && readable(insp.obj)) {
      mouse.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
      ray.setFromCamera(mouse, cam); ray.far = 10; const hit = ray.intersectObjects(G.hitList, false)[0];
      if (hit && hit.object.userData.root === insp.obj) { const side = insp.obj.worldToLocal(hit.point.clone()).x >= 0 ? 1 : -1; drag.page = { side, x0: e.clientX, y0: e.clientY, pw: pagePx(insp.obj), dir: pageDir(insp.obj), started: false }; }
    }
  }
  cv.addEventListener('mousedown', onDown);
  function onUp(e) {
    const d = drag; drag = null;
    if (insp && performance.now() - (insp.lastMove || 0) > 90) insp.vx = insp.vy = 0;
    if (e.button === 2) { if (state === 'inspect') putBack(true); else if (state === 'focus' || state === 'card') leave(true); return; }
    if (e.target !== cv) return;
    if (state === 'play' && (locked || noLock) && (!d || d.moved < 6)) interact();
    else if (state === 'inspect' && d && d.page && d.page.started) { insp.def.pages.dragEnd(); }
    else if (state === 'inspect' && d && d.moved < 6) {
      ray.setFromCamera(mouse, cam); ray.far = 10; const hit = ray.intersectObjects(G.hitList, false)[0], h = hit && hit.object.userData.root;
      if (!h || h !== insp.obj) putBack(true);
      else if (insp.def.book) { if (readable(insp.obj)) { const lp = insp.obj.worldToLocal(hit.point.clone()); turnPage(lp.x >= 0 ? 1 : -1); } }
      else if (insp.def.alt) insp.def.alt.run();
    }
    else if (state === 'focus' && d && d.moved < 6) focusClick();
  }
  document.addEventListener('mouseup', onUp);

  /* ---------- 觸控：點地板走過去、拖曳看、直接點東西、雙指縮放 ---------- */
  let tch = null;
  // 拿在手上或近看時，鏡頭旁多一盞柔光，晚上也看得清楚
  const handLight = new T.PointLight(0xfff1dc, 0, 2.2, 1.5); handLight.position.set(.15, .25, .1); cam.add(handLight);
  const walkRing = new T.Mesh(new T.RingGeometry(.11, .14, 32), new T.MeshBasicMaterial({ color: 0xfbf3e4, transparent: true, opacity: 0, depthWrite: false }));
  walkRing.rotation.x = -Math.PI / 2; walkRing.position.y = .015; S.add(walkRing);
  const floorPlane = new T.Plane(new T.Vector3(0, 1, 0), 0);
  function tapAt(x, y) {
    mouse.set(x / innerWidth * 2 - 1, -(y / innerHeight) * 2 + 1);
    ray.setFromCamera(mouse, cam); ray.far = 3.4;
    const hit = ray.intersectObjects(G.hitList, false)[0];
    if (hit && hit.object.userData.root && hit.point.y > .03) { hover = hit.object.userData.root; interact(); return; }
    const p = new T.Vector3(); if (!ray.ray.intersectPlane(floorPlane, p)) return;
    if (cam.position.distanceTo(p) > 7) return;
    if (P.sit) G.toggleSit();
    P.target = { x: Math.max(-W.RX + .3, Math.min(W.RX - .3, p.x)), z: Math.max(-W.RZ + .3, Math.min(W.RZ - .3, p.z)) };
    walkRing.position.set(P.target.x, .015, P.target.z); walkRing.material.opacity = .9; walkRing.scale.setScalar(.6);
  }
  const tdist = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  cv.addEventListener('touchstart', e => {
    e.preventDefault();
    if (e.touches.length === 2) { if (tch) tch.pinch = tdist(e.touches); return; }
    const t = e.touches[0]; tch = { x0: t.clientX, y0: t.clientY, lx: t.clientX, ly: t.clientY, t0: performance.now(), moved: 0 };
    onDown({ clientX: t.clientX, clientY: t.clientY, button: 0 });
  }, { passive: false });
  cv.addEventListener('touchmove', e => {
    e.preventDefault(); if (!tch) return;
    if (e.touches.length === 2) { const d = tdist(e.touches); if (tch.pinch) zoomBy((tch.pinch / d - 1) * .9); tch.pinch = d; tch.moved = 99; return; }
    const t = e.touches[0], dx = t.clientX - tch.lx, dy = t.clientY - tch.ly; tch.lx = t.clientX; tch.ly = t.clientY;
    tch.moved += Math.abs(dx) + Math.abs(dy);
    const k = state === 'play' ? 2.2 : 1;
    onMove({ clientX: t.clientX, clientY: t.clientY, movementX: dx * k, movementY: dy * k });
  }, { passive: false });
  cv.addEventListener('touchend', e => {
    e.preventDefault(); if (!tch || e.touches.length) return;
    const tap = tch.moved < 12 && performance.now() - tch.t0 < 450, x = tch.lx, y = tch.ly;
    if (state === 'play') { drag = null; if (tap) tapAt(x, y); }
    else onUp({ clientX: x, clientY: y, button: 0, target: cv });
    tch = null;
  }, { passive: false });
  $('mExit').addEventListener('click', () => { AU.play('ui'); if (state === 'inspect') putBack(false); else leave(false); });
  $('mMenu').addEventListener('click', () => { AU.play('ui'); setState('pause'); });
  cv.addEventListener('contextmenu', e => e.preventDefault());
  // 滾輪：拿在手上時調遠近；走動時拉近視角（望遠）；近看時靠近／退後
  cv.addEventListener('wheel', e => { e.preventDefault(); zoomBy(e.deltaY * .0012); }, { passive: false });  addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT') { if (e.code === 'Escape') { e.target.blur(); leave(false); } return; }
    keys.add(e.code);
    if (state === 'play') {
      if (e.code === 'KeyE') interact();
      if (e.code === 'KeyF' && hover && hover.userData.def.second) hover.userData.def.second.run();
      if (e.code === 'Space' && P.sit) G.toggleSit();
      if (e.code === 'Tab') { e.preventDefault(); }
    } else if (state === 'inspect') {
      if (e.code === 'KeyE' || e.code === 'Escape') putBack(e.code === 'KeyE');
      if (e.code === 'KeyF' && insp.def.second) runSecond();
      else if (e.code === 'KeyF' && insp.def.alt) { insp.def.alt.run(); }
      if ((e.code === 'ArrowRight' || e.code === 'ArrowLeft') && insp.def.pages) turnPage(e.code === 'ArrowRight' ? 1 : -1);
    } else if (state === 'focus' || state === 'card') {
      if (e.code === 'KeyE' || e.code === 'Escape') leave(e.code === 'KeyE');
    } else if (state === 'pause' && e.code === 'Escape' && performance.now() - pausedAt > 350) { AU.play('ui'); setState('play'); if (!noLock && !TOUCH) ui.resume.classList.add('on'); }
    if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
  });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());

  /* ---------- 互動 ---------- */
  const ray = new T.Raycaster(); ray.far = 2.3; ray.layers.enable(1);
  // 拿在手上的東西畫在第 1 層，最後蓋在畫面最上面，不會卡進桌子或牆
  const setLayer = (o, l) => o.traverse(c => c.layers.set(l));
  S.traverse(o => { if (o.isLight) o.layers.enable(1); });
  let held = 0;
  const center = new T.Vector2(0, 0);
  function pickCenter() { ray.setFromCamera(center, cam); ray.far = 2.3; const h = ray.intersectObjects(G.hitList, false)[0]; return h ? h.object.userData.root : null; }
  function pickMouse(list) { ray.setFromCamera(mouse, cam); ray.far = 10; const h = ray.intersectObjects(list || G.hitList, false)[0]; return h ? h.object.userData.root : null; }
  const verbOf = d => typeof d.verb === 'function' ? d.verb() : d.verb;
  function interact() {
    const r = hover; if (!r) return; const d = r.userData.def;
    if (d.kind === 'use') { d.use(); return; }
    if (d.kind === 'inspect') return inspect(r);
    if (d.kind === 'focus') return focus(d.focus);
    if (d.kind === 'card') { if (d.use) d.use(); setState('card'); showActions(d, 'leave'); }
  }

  /* ---------- 檢視 ---------- */
  let insp = null; const tmpV = new T.Vector3(), tmpQ = new T.Quaternion(), e3 = new T.Euler(0, 0, 0, 'YXZ'), tmpQ2 = new T.Quaternion();
  function inspect(obj, fromFocus) {
    const d = obj.userData.def, o = d.inspect || {};
    insp = { obj, def: d, parent: obj.parent, pos: obj.position.clone(), quat: obj.quaternion.clone(), scl: obj.scale.clone(), q: new T.Quaternion(), vx: 0, vy: 0, zoom: 1, back: false, fromFocus };
    S.attach(obj);
    AU.play('pick', G.wp(obj)); setLayer(obj, 1); held++;
    { const o = d.inspect || {}; let w;
      let hh;
      if (d.book && obj.userData.size) { w = obj.userData.size.w * 2 + .03; hh = obj.userData.size.h + .02; }
      else { const b = new T.Box3().setFromObject(obj), sz = b.getSize(new T.Vector3()); w = Math.max(sz.x, sz.y, sz.z) / Math.max(1e-3, obj.scale.x) * (o.s || 1); hh = w; }
      insp.fit = w; insp.fitH = hh; }
    if (d.onInspect) d.onInspect();
    setState('inspect'); showActions(d);
    if (d.book) ui.hint.innerHTML = TOUCH ? '<span><kbd>拖書頁</kbd>翻頁</span><span><kbd>雙指</kbd>遠近</span><span><kbd>點旁邊</kbd>放回去</span>' : '<span><kbd>拖曳書頁</kbd>翻頁</span><span><kbd>拖曳書外</kbd>轉動</span><span><kbd>滾輪</kbd>遠近</span><span><kbd>E</kbd>放回去</span>';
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
    if (!insp) return; const i = insp; i.back = true; if (i.def.onPut) i.def.onPut();
    returning.push(i); insp = null; hideActions();
    if (i.fromFocus) { setState('focus'); showFocusUI(); return; }
    setState('play'); if (relock || TOUCH) lock(); else if (!noLock) ui.resume.classList.add('on');
  }
  const returning = [];
  function updateInspect(dt) {
    const k = 1 - Math.pow(.0005, dt);
    if (insp) {
      const o = insp.def.inspect || {}, obj = insp.obj;
      const off = innerWidth > 900 ? -.13 : 0, dist = Math.max(o.d || .5, fitDist(insp.fit || .3, 1.12, insp.fitH || 0));
      tmpV.set(off * dist, 0, -dist * insp.zoom).applyQuaternion(cam.quaternion).add(cam.position);
      obj.position.lerp(tmpV, k);
      if (!drag && (Math.abs(insp.vx) + Math.abs(insp.vy)) > .3) { rotQ(insp.vx * dt * 60, insp.vy * dt * 60); const f = Math.pow(.8, dt * 60); insp.vx *= f; insp.vy *= f; }
      const rx = o.face ? Math.PI / 2 - .32 : (o.rx || 0);
      e3.set(rx, o.ry || 0, o.rz || 0);
      tmpQ.setFromEuler(e3).premultiply(insp.q).premultiply(cam.quaternion); obj.quaternion.slerp(tmpQ, Math.max(k, drag ? .6 : k));
      tmpV.setScalar(o.s || 1); obj.scale.lerp(tmpV, k);
    }
    for (let j = returning.length - 1; j >= 0; j--) {
      const i = returning[j], obj = i.obj;
      i.parent.updateMatrixWorld(true);
      tmpV.copy(i.pos).applyMatrix4(i.parent.matrixWorld);
      i.parent.getWorldQuaternion(tmpQ2); tmpQ.copy(tmpQ2).multiply(i.quat);
      obj.position.lerp(tmpV, k); obj.quaternion.slerp(tmpQ, k); obj.scale.lerp(i.scl, k);
      if (obj.position.distanceTo(tmpV) < .003) { i.parent.attach(obj); obj.position.copy(i.pos); obj.quaternion.copy(i.quat); obj.scale.copy(i.scl); returning.splice(j, 1); AU.play('place', G.wp(obj)); setLayer(obj, 0); held = Math.max(0, held - 1); }
    }
  }
  // 物品寬度 w（公尺）要完整放進畫面時，鏡頭至少要多遠
  function fitDist(w, margin = 1.12, h = 0) { const vt = Math.tan(cam.fov * Math.PI / 360), ht = vt * cam.aspect; return Math.max((w / 2) / ht, (h / 2) / (vt * .82)) * margin; }
  // 書頁朝向鏡頭時才可以翻（轉到背面就不行）
  function readable(obj) { const up = new T.Vector3(0, 1, 0).applyQuaternion(obj.getWorldQuaternion(new T.Quaternion())); const to = cam.position.clone().sub(obj.getWorldPosition(new T.Vector3())).normalize(); return up.dot(to) > .3; }
  // 書口在螢幕上的方向（從書背指向書口），翻頁的拖曳方向依這個判斷，書轉了也對
  function pageDir(obj) { const w = (obj.userData.size || { w: .2 }).w, a = obj.localToWorld(new T.Vector3(0, 0, 0)).project(cam), b = obj.localToWorld(new T.Vector3(w, 0, 0)).project(cam); const dx = (b.x - a.x) * innerWidth / 2, dy = -(b.y - a.y) * innerHeight / 2, l = Math.hypot(dx, dy) || 1; return { x: dx / l, y: dy / l }; }
  // 軌跡球式轉動：在鏡頭座標裡轉，往哪拖、正面就往哪轉
  const qA = new T.Quaternion(), qB = new T.Quaternion(), AX = new T.Vector3(1, 0, 0), AY = new T.Vector3(0, 1, 0);
  // 轉盤式：左右拖＝繞物品自己的直立軸轉，上下拖＝前後傾（最多約 75°），不會越轉越歪
  function rotQ(px, py) {
    const k = .0045;
    insp.yaw = (insp.yaw || 0) + px * k;
    insp.pitch = Math.max(-1.3, Math.min(1.3, (insp.pitch || 0) + py * k));
    qB.setFromAxisAngle(AX, insp.pitch); qA.setFromAxisAngle(AY, insp.yaw);
    insp.q.copy(qB).multiply(qA);
  }
  function spin(mx, my) { if (!insp) return; rotQ(mx, my); insp.vx = insp.vx * .6 + mx * .4; insp.vy = 0; insp.lastMove = performance.now(); }
  function pagePx(obj) {
    const w = (obj.userData.size || { w: .2 }).w, a = new T.Vector3(0, 0, 0), b = new T.Vector3(w, 0, 0);
    obj.localToWorld(a).project(cam); obj.localToWorld(b).project(cam);
    return Math.max(80, Math.hypot((a.x - b.x) * innerWidth / 2, (a.y - b.y) * innerHeight / 2));
  }
  function turnPage(d) { const pg = insp && insp.def.pages; if (!pg) return; if (!pg.turn(d) && insp.def.book) AU.play('ui'); }

  /* ---------- 檢視時的操作提示（不擋畫面，只有放回去和連結） ---------- */
  const LINKS = { web: ['像素版網站', 'https://dhoper.github.io/Personal-Web/'], desk2d: ['手繪 2D 工作桌', 'https://dhoper.github.io/Personal-Web/desk/'], gh: ['GitHub', 'https://github.com/DHoper'] };
  const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  function showActions(d, kind) {
    const c = d && d.card ? d.card() : null;
    const links = []; if (c && c.body) c.body.replace(/<a href="(https?:[^"]+)"[^>]*>([^<]+)<\/a>/g, (m, h, t) => links.push([t.replace(/\s*↗\s*/, ''), h]));
    (d && d.links || []).forEach(k => links.push(LINKS[k]));
    const sec = kind !== 'leave' && d && d.second && !(insp && insp.fromFocus) ? `<a class="k" href="#" id="actSecond"><kbd>F</kbd>${esc(d.second.label)}</a>` : '';
    ui.act.innerHTML = sec + links.map(([t, h]) => `<a class="k" href="${esc(h)}" target="_blank" rel="noopener"><kbd>↗</kbd>${esc(t)}</a>`).join('');
    ui.act.classList.toggle('on', links.length > 0 || !!sec);
    if (sec) $('actSecond').addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); runSecond(); });
    // 原本卡片上的短說明，改成旁白
    if (c && !d.book && kind !== 'leave') { const tx = G.strip(c.body || '').replace(/\n/g, ' ').trim(); if (tx && tx.length <= 46 && !/@|http/.test(tx)) G.sayText(tx); }
  }
  function hideActions() { ui.act.classList.remove('on'); }

  /* ---------- 近看（打字機、筆電、軟木板） ---------- */
  let foc = null; const focPos = new T.Vector3(), focLook = new T.Vector3(), camLook = new T.Vector3();
  const FOCUS = {
    typewriter: () => { const p = W.tw.paper.getWorldPosition(new T.Vector3()); const q = W.tw.root.getWorldQuaternion(new T.Quaternion()); const d = Math.max(.36, fitDist(.3, 1.1, .3)); return { pos: p.clone().add(new T.Vector3(0, .08 * d / .36, d).applyQuaternion(q)), look: p.clone().add(new T.Vector3(0, -.06, 0)) }; },
    laptop: () => { const sc = W.lp.screen; const p = sc.getWorldPosition(new T.Vector3()); const n = new T.Vector3(0, 0, 1).applyQuaternion(sc.getWorldQuaternion(new T.Quaternion())); const rt = new T.Vector3(1, 0, 0).applyQuaternion(sc.getWorldQuaternion(new T.Quaternion())).multiplyScalar(innerWidth > 900 ? .085 : 0); return { pos: p.clone().add(n.multiplyScalar(Math.max(.27, fitDist(.31, 1.06, .2)))).add(rt), look: p.clone().add(rt) }; },
    corkboard: () => { const dz = innerWidth > 900 ? -.3 : 0, d = Math.min(3.6, Math.max(1.1, fitDist(1.36, 1.05, .6))); return { pos: new T.Vector3(-2.1 + d, 1.5, -1.0 + dz), look: new T.Vector3(-2.1, 1.5, -1.0 + dz) }; },
  };
  function focus(name) {
    foc = { name, ...FOCUS[name]() };
    camLook.copy(cam.position).add(new T.Vector3(0, 0, -1).applyQuaternion(cam.quaternion));
    setState('focus'); showFocusUI();
    if (name === 'laptop') { AU.play('click', G.wp(W.lp.root)); drawScreen(); }
    if (name === 'typewriter') AU.play('paper', G.wp(W.tw.root));
    G.say(name, { once: 1 });
  }
  function showFocusUI() {
    if (!foc) return;
    if (foc.name === 'typewriter') { ui.tw.classList.add('on'); showActions(null, 'leave'); if (!TOUCH) setTimeout(() => $('twq').focus({ preventScroll: true }), 50); }
    if (foc.name === 'laptop') showActions({ links: ['web', 'desk2d'] }, 'leave');
    if (foc.name === 'corkboard') showActions(null, 'leave');
  }
  function leave(relock) {
    if (state === 'card') { hideActions(); setState('play'); if (relock) lock(); else if (!noLock) ui.resume.classList.add('on'); return; }
    if (state !== 'focus') return;
    foc = null; ui.tw.classList.remove('on'); hideActions(); stopTyping(true);
    setState('play'); if (relock) lock(); else if (!noLock) ui.resume.classList.add('on');
  }
  function focusClick() {
    if (foc.name === 'laptop') { ray.setFromCamera(mouse, cam); const h = ray.intersectObject(W.lp.screen)[0]; if (h) screenClick(h.uv.x * 1024, (1 - h.uv.y) * 640); return; }
    if (foc.name === 'corkboard') { const r = pickMouse(W.cards.flatMap(c => c.children)); if (r) { inspect(r, true); } }
  }

  /* ---------- 打字機：問答 ---------- */
  const qList = $('twlist'), qIn = $('twq');
  const allQ = QA.qa.map(x => x.q);
  qList.innerHTML = [...new Set([...PICKQ.filter(q => allQ.includes(q)), ...allQ])].map(q => `<span class="q" role="button" tabindex="0">${q}</span>`).join('');
  qList.addEventListener('click', e => { const b = e.target.closest('.q'); if (b) { qList.querySelectorAll('.q.on').forEach(x => x.classList.remove('on')); b.classList.add('on', 'done'); ask(b.textContent); } });
  qList.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.closest('.q')) e.target.click(); });
  $('twgo').addEventListener('click', () => $('twform').requestSubmit());
  // 近看打字機時也可以拿起來轉著看；放回去後回到問答
  const twLook = () => { if (state !== 'focus' || !foc || foc.name !== 'typewriter') return; stopTyping(); ui.tw.classList.remove('on'); $('twq').blur(); inspect(W.tw.root, true); };
  $('twlook').addEventListener('click', twLook);
  $('twlook').addEventListener('keydown', e => { if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); twLook(); } });
  $('twform').addEventListener('submit', e => { e.preventDefault(); const v = qIn.value.trim(); if (v) { ask(v); qIn.value = ''; } });
  function match(q) {
    const n = q.toLowerCase().replace(/[？?！!。，,\s]/g, '');
    let best = null, bs = 0;
    QA.qa.forEach(x => { let s = 0; if (x.q.replace(/[？?]/g, '') === q.replace(/[？?]/g, '')) s = 100; (x.k || []).forEach(k => { if (n.includes(k.toLowerCase().replace(/\s/g, ''))) s += 2 + k.length * .1; }); if (s > bs) { bs = s; best = x; } });
    return best ? best.a.join('\n') : QA.fallback[0];
  }
  let typing = null;
  function ask(q) {
    stopTyping(); const a = match(q); AU.play('ui');
    typing = { q, a, n: 0, t: 0, line: 0 }; G.drawPaper(q, a, 0); $('twa').textContent = '';
    W.tw.off = 0;
  }
  function stopTyping(clear) { if (typing && !clear) { G.drawPaper(typing.q, typing.a); } typing = null; if (clear) $('twa').textContent = ''; }
  function updateTyping(dt) {
    if (W.tw && W.tw.carriage) {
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
      $('twa').textContent = typing.a.slice(0, typing.n);
      if (typing.n >= typing.a.length) { AU.play('carriage', p); W.tw.off = 0; G.drawPaper(typing.q, typing.a); typing = null; dirty = false; }
    }
    if (dirty && typing) G.drawPaper(typing.q, typing.a, typing.n);
  }

  /* ---------- 筆電螢幕 ---------- */
  const scr = { win: null };
  const ICONS = [{ id: 'works', n: '作品集', c: '#e0a33a' }, { id: 'exp', n: '經歷', c: '#5f8a52' }, { id: 'skills', n: '技能', c: '#3c5a7a' }, { id: 'proj', n: '工作專案', c: '#a3523c' }, { id: 'contact', n: '聯絡', c: '#7a5a9a' }, { id: 'web', n: '像素版網站', c: '#2a2622' }];
  function drawScreen() {
    const c = W.lpScreenC, g = c.getContext('2d'), w = 1024, h = 640;
    g.imageSmoothingEnabled = false;
    g.fillStyle = '#2f6f73'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 4) { g.fillStyle = 'rgba(0,0,0,.06)'; g.fillRect(0, y, w, 2); }
    g.fillStyle = '#e8d7b4'; g.fillRect(0, 0, w, 40); g.fillStyle = '#2a2622'; g.font = `700 22px ${G.FONT.mono}`; g.fillText('KOROS.OS', 16, 27);
    const d = new Date(); g.textAlign = 'right'; g.fillText(`${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`, w - 16, 27); g.textAlign = 'left';
    ICONS.forEach((ic, i) => {
      const x = 40 + (i % 2) * 130, y = 70 + Math.floor(i / 2) * 150; ic.r = [x, y, 110, 130];
      g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x + 21, y + 11, 72, 72); g.fillStyle = ic.c; g.fillRect(x + 17, y + 7, 72, 72);
      g.fillStyle = '#f6efe2'; g.fillRect(x + 31, y + 25, 44, 6); g.fillRect(x + 31, y + 39, 44, 6); g.fillRect(x + 31, y + 53, 30, 6);
      g.fillStyle = '#f6efe2'; g.font = `700 22px ${G.FONT.serif}`; g.textAlign = 'center'; g.fillText(ic.n, x + 53, y + 112); g.textAlign = 'left';
    });
    if (scr.win) {
      const x = 330, y = 70, ww = 660, hh = 530; scr.close = [x + ww - 44, y + 4, 40, 36];
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x + 8, y + 8, ww, hh); g.fillStyle = '#f6efe2'; g.fillRect(x, y, ww, hh);
      g.fillStyle = '#2a2622'; g.fillRect(x, y, ww, 44); g.fillStyle = '#f6efe2'; g.font = `700 24px ${G.FONT.serif}`; g.fillText(scr.win.n, x + 16, y + 30);
      g.fillStyle = '#a3362c'; g.fillRect(scr.close[0], scr.close[1], scr.close[2], scr.close[3]); g.fillStyle = '#fff'; g.font = `700 24px ${G.FONT.mono}`; g.fillText('x', scr.close[0] + 13, scr.close[1] + 26);
      g.fillStyle = '#2a2622'; let yy = y + 84; const tx = x + 24, tw = ww - 48;
      const L = (t, f, lh, col = '#2a2622') => { g.font = f; g.fillStyle = col; yy = G.text(g, t, tx, yy, tw, lh, {}) + 6; };
      const id = scr.win.id;
      if (id === 'works') WORKS.forEach(wk => { L(wk.t + '　' + wk.en, `900 24px ${G.FONT.serif}`, 30); L(wk.tl, `20px ${G.FONT.serif}`, 26, '#4a4038'); yy += 6; });
      if (id === 'exp') EXP.forEach(e => { L(`${e.c}　${e.t}`, `900 24px ${G.FONT.serif}`, 30); L(e.p, `18px ${G.FONT.mono}`, 24, '#a3362c'); yy += 8; });
      if (id === 'skills') { const gs = {}; SKILLS.forEach(s => (gs[s.g] = gs[s.g] || []).push(s.n)); Object.keys(gs).forEach(k => { L(k, `900 22px ${G.FONT.serif}`, 28); L(gs[k].join('・'), `19px ${G.FONT.serif}`, 26, '#4a4038'); yy += 6; }); }
      if (id === 'proj') PROJ.forEach(p => { L(p.t, `900 24px ${G.FONT.serif}`, 30); L(p.s, `19px ${G.FONT.serif}`, 26, '#4a4038'); L(p.tags, `17px ${G.FONT.mono}`, 22, '#a3362c'); yy += 4; });
      if (id === 'contact') { L('gxgemini777@gmail.com', `700 28px ${G.FONT.mono}`, 36); L('github.com/DHoper', `700 28px ${G.FONT.mono}`, 36); L('右邊的紙卡有可以點的連結。', `20px ${G.FONT.serif}`, 28, '#4a4038'); }
      if (id === 'web') { L('像素版網站', `900 30px ${G.FONT.serif}`, 38); L('這台筆電裡的，是同一個人用像素風做的另一個網站。', `20px ${G.FONT.serif}`, 28, '#4a4038'); L('dhoper.github.io/Personal-Web', `700 22px ${G.FONT.mono}`, 30, '#a3362c'); L('右邊的紙卡有可以點的連結。', `20px ${G.FONT.serif}`, 28, '#4a4038'); }
    }
    W.lpScreenTex.needsUpdate = true;
  }
  function screenClick(x, y) {
    const inR = r => r && x >= r[0] && x <= r[0] + r[2] && y >= r[1] && y <= r[1] + r[3];
    if (scr.win && inR(scr.close)) { scr.win = null; AU.play('click', G.wp(W.lp.root)); drawScreen(); return; }
    const ic = ICONS.find(i => inR(i.r)); if (ic) { scr.win = ic; AU.play('click', G.wp(W.lp.root)); drawScreen(); }
  }
  drawScreen(); setInterval(() => { if (state === 'focus' && foc && foc.name === 'laptop') drawScreen(); }, 30000);

  /* ---------- 狀態 ---------- */
  let lastInput = performance.now(), stateAt = performance.now(), firstPlay = true;
  ['keydown', 'mousemove', 'mousedown', 'wheel'].forEach(ev => addEventListener(ev, () => { lastInput = performance.now(); }, { passive: true }));
  const HINTS_T = { play: '<span><kbd>點地板</kbd>走過去</span><span><kbd>拖曳</kbd>看</span><span><kbd>雙指</kbd>拉近</span><span><kbd>點東西</kbd>互動</span>', inspect: '<span><kbd>拖曳</kbd>轉動</span><span><kbd>雙指</kbd>遠近</span><span><kbd>點旁邊</kbd>放回去</span>', focus: '<span><kbd>點</kbd>選擇</span><span><kbd>雙指</kbd>遠近</span><span><kbd>✕</kbd>離開</span>', card: '<span><kbd>✕</kbd>離開</span>' };
  const HINTS = { play: '<span><kbd>W A S D</kbd>走動</span><span><kbd>滑鼠</kbd>看</span><span><kbd>E</kbd>互動</span><span><kbd>滾輪</kbd>拉近</span><span><kbd>C</kbd>蹲低</span><span><kbd>Esc</kbd>選單</span>', inspect: '<span><kbd>拖曳</kbd>轉動</span><span><kbd>滾輪</kbd>遠近</span><span><kbd>點一下</kbd>翻頁・翻面</span><span><kbd>E</kbd>放回去</span>', focus: '<span><kbd>滑鼠</kbd>點選</span><span><kbd>滾輪</kbd>遠近</span><span><kbd>E</kbd>離開</span>', card: '<span><kbd>E</kbd>離開</span>' };
  function setState(s) {
    if (s !== state) stateAt = performance.now();
    state = s; document.body.dataset.state = s; ui.hint.innerHTML = (TOUCH ? HINTS_T : HINTS)[s] || '';
    ui.hud.classList.toggle('on', s === 'play');
    ui.pause.classList.toggle('on', s === 'pause'); if (s === 'pause') pausedAt = performance.now();
    ui.title.classList.toggle('on', s === 'title');
    if (s !== 'play') { ui.prompt.classList.remove('on'); }
    if (s === 'inspect' || s === 'focus' || s === 'card') { if (document.pointerLockElement) document.exitPointerLock(); }
    if (s === 'play') ui.resume.classList.remove('on');
  }
  let pausedAt = 0;
  function pause() { setState('pause'); }
  let entered = false;
  ui.enter.addEventListener('click', () => { if (TOUCH) noLock = true; AU.init(); AU.setEnv({ night: W.night, windowOpen: false, rain: W.weather === 'rain', windy: W.weather === 'windy' }); if (!entered) { entered = true; setTimeout(() => G.say('enter'), 1400); } if (W.snorePos) AU.startSnore(W.snorePos); AU.play('ui'); lock(); if (noLock) setState('play'); });
  ui.resume.addEventListener('click', () => { lock(); });
  $('pResume').addEventListener('click', () => { AU.play('ui'); lock(); if (noLock) setState('play'); });
  // 快速前往
  const QUICK = [['關於我', () => W.frame && G.items.find(i => i.userData.def.name === '相框・關於我')], ['經歷', 'corkboard'], ['作品集', () => G.items.find(i => i.userData.def.name.startsWith('作品集'))], ['技能', () => G.items.find(i => i.userData.def.name === '筆記本・技能')], ['工作專案', () => G.items.find(i => i.userData.def.name === '報紙・工作專案')], ['自我介紹', () => G.items.find(i => i.userData.def.name === '資料夾・自我介紹')], ['問答', 'typewriter'], ['聯絡', () => G.items.find(i => i.userData.def.name === '信封・聯絡')], ['像素版', 'laptop']];
  $('quick').innerHTML = QUICK.map((q, i) => `<button data-i="${i}">${q[0]}</button>`).join('');
  $('quick').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; AU.play('ui'); const q = QUICK[+b.dataset.i];
    if (P.sit) G.toggleSit(); P.x = .42; P.z = -.72; P.yaw = .25; P.pitch = -.55;
    if (q[0] === '經歷') { P.x = -1.0; P.z = -.9; P.yaw = Math.PI / 2; P.pitch = 0; }
    updateCamera(1);
    if (typeof q[1] === 'string') focus(q[1]); else { const it = q[1](); if (it) inspect(it); }
  });
  // 設定
  const bindRange = (id, key, fn) => { const el = $(id); el.value = SET[key]; el.addEventListener('input', () => { SET[key] = +el.value; fn && fn(); saveSet(); }); };
  bindRange('sSens', 'sens'); bindRange('sFov', 'fov', () => resize());
  bindRange('sMaster', 'master', () => AU.setVol({ master: SET.master })); bindRange('sMusic', 'music', () => AU.setVol({ music: SET.music })); bindRange('sSfx', 'sfx', () => AU.setVol({ sfx: SET.sfx }));
  const bindChk = (id, key, fn) => { const el = $(id); el.checked = !!SET[key]; el.addEventListener('change', () => { SET[key] = el.checked ? 1 : 0; fn && fn(); saveSet(); }); };
  bindChk('sInv', 'invert'); bindChk('sShadow', 'shadows', applyShadows);
  function applyShadows() { W.lamp.light.castShadow = !!SET.shadows; W.pendant.light.castShadow = !!SET.shadows; W.lights.sun.shadow.mapSize.set(SET.shadows ? 2048 : 1024, SET.shadows ? 2048 : 1024); if (W.lights.sun.shadow.map) { W.lights.sun.shadow.map.dispose(); W.lights.sun.shadow.map = null; } }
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
  const sunBase = 2.1, dayFog = new T.Color(0x2a2018);
  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now; const t = (now - t0) / 1000;
    updatePlayer(dt); updateCamera(dt); updateInspect(dt); updateTyping(dt);
    W.anim.forEach(f => f(dt, t));
    // 日夜與燈光
    const ENV_K = .42;
    nightK += (nightT - nightK) * Math.min(1, dt * 1.6);
    const cur = W.curtains[0].open, L = W.lights;
    const wf = G.WEATHER_FX[W.weather];
    L.sun.intensity = sunBase * wf.sun * (1 - nightK) * (.25 + .75 * cur); L.sun.color.setHSL(.1, .55, .82 - nightK * .2);
    L.hemi.intensity = (.62 - .5 * nightK) * wf.hemi + (1 - wf.sun) * .12 * (1 - nightK); L.hemi.color.setHSL(.09 - nightK * .5, .35, .9 - nightK * .35);
    L.fill.intensity = .32 * (1 - nightK) + .03;
    W.envT = (W.envT || 0) - dt; if (W.envT <= 0) { W.envT = .4; const ek = (1 - .85 * nightK) * (.35 + .65 * wf.hemi) * ENV_K; S.traverse(o => { if (o.isMesh) { const ms = Array.isArray(o.material) ? o.material : [o.material]; for (const m of ms) if (m && m.isMeshStandardMaterial) m.envMapIntensity = ek; } }); }
    W.lamp.light.intensity = nightK * 2.9; W.lamp.bulb.color.setHSL(.11, .6, .3 + nightK * .55);
    const pd = W.pendant; pd.k += ((pd.on ? 1 : 0) - pd.k) * Math.min(1, dt * 8); pd.light.intensity = pd.k * 1.15; pd.bulb.color.setHSL(.11, .6, .3 + pd.k * .6);
    const o = W.outside, n = nightK > .5; if (o.skyM.map !== (n ? o.skyNight : o.skyDay)) { o.skyM.map = n ? o.skyNight : o.skyDay; o.outM.map = n ? o.outNight : o.outDay; o.skyM.needsUpdate = o.outM.needsUpdate = true; }
    o.skyM.color.set(wf.sky); o.outM.color.set(wf.out);
    R.toneMappingExposure = 1.0 + nightK * .25;
    if (rainLines.visible) { const a = rainPos; for (let i = 0; i < RAIN_N; i++) { const j = i * 6; let y = a[j + 1] - dt * 7.5; if (y < 0) y += 3; a[j + 1] = y; a[j + 4] = y - .14; } rainGeo.attributes.position.needsUpdate = true; }
    // 準星目標
    if (state === 'play') {
      const h = pickCenter(); hover = h;
      if (h) { const d = h.userData.def; ui.prompt.innerHTML = `<kbd>E</kbd>${verbOf(d)}${d.second ? `<kbd style="margin-inline-start:12px">F</kbd>${d.second.label}` : ''}<span>${d.name}</span>`; ui.prompt.classList.add('on'); ui.cross.classList.add('hot'); }
      else { ui.prompt.classList.remove('on'); ui.cross.classList.remove('hot'); }
      $('sitHint').classList.toggle('on', P.sit);
    }
    if (state === 'focus' && foc && foc.name === 'corkboard') { const r = pickMouse(W.cards.flatMap(c => c.children)); canvasHot = !!r; }
    else if (state === 'focus' && foc && foc.name === 'laptop') { ray.setFromCamera(mouse, cam); const hh = ray.intersectObject(W.lp.screen)[0]; let hot = false; if (hh) { const x = hh.uv.x * 1024, y = (1 - hh.uv.y) * 640; hot = ICONS.some(i => i.r && x >= i.r[0] && x <= i.r[0] + i.r[2] && y >= i.r[1] && y <= i.r[1] + i.r[3]) || (scr.win && scr.close && x >= scr.close[0] && x <= scr.close[0] + 40 && y >= scr.close[1] && y <= scr.close[1] + 36); } canvasHot = !!hot; }
    else if (state === 'inspect') {
      let onPage = 0;
      if (insp && insp.def.book && insp.def.pages.isOpen()) {
        const rd = readable(insp.obj);
        if (drag && drag.page) onPage = drag.page.side;
        else if (!drag) { ray.setFromCamera(mouse, cam); ray.far = 10; const hit = ray.intersectObjects(G.hitList, false)[0];
          if (hit && hit.object.userData.root === insp.obj) { const lx = insp.obj.worldToLocal(hit.point.clone()).x, w = insp.obj.userData.size.w; if (Math.abs(lx) > w * .45) onPage = lx >= 0 ? 1 : -1; else onPage = .5; } }
        if (!drag) insp.def.pages.peek(rd && (onPage === 1 || onPage === -1) ? (insp.def.pages.canTurn(onPage) ? onPage : 0) : 0);
      }
      if (!onPage && insp && !drag) { ray.setFromCamera(mouse, cam); ray.far = 10; const hh = ray.intersectObjects(G.hitList, false)[0]; if (hh && hh.object.userData.root === insp.obj) onPage = .5; }
      canvasHot = !!(onPage || drag);
    }
    else canvasHot = false;
    curFrame();
    { const want = (state === 'inspect' || state === 'focus') ? .35 + nightK * .75 : 0; handLight.intensity += (want - handLight.intensity) * Math.min(1, dt * 5); }
    if (walkRing.material.opacity > 0) { walkRing.material.opacity = P.target ? .9 : Math.max(0, walkRing.material.opacity - dt * 2.5); walkRing.scale.setScalar(Math.min(1, walkRing.scale.x + dt * 2)); }
    { const tNow = performance.now(), sinceState = tNow - stateAt, idle = tNow - lastInput, h = HINTS[state];
      const showH = h && ((state === 'play' && firstPlay && sinceState < 9000) || (state !== 'play' && sinceState < (insp && insp.def.book ? 7500 : 4500)));
      if (state === 'play' && sinceState > 9000) firstPlay = false;
      ui.hint.classList.toggle('on', !!showH && !(state === 'focus' && foc && foc.name === 'typewriter')); }
    R.shadowMap.needsUpdate = true; G.post.night(nightK); G.post.render(S, cam, !!held);
    requestAnimationFrame(frame);
  }
  updateCamera(1);
  requestAnimationFrame(frame);
  ui.enter.disabled = false; ui.enter.textContent = '點擊進入';
  document.body.classList.add('ready');
  window.__G = { P, W, setState, inspect, focus, get state() { return state; }, interact, putBack, leave, ask };
})().catch(e => { const el = document.getElementById('err'); el.textContent = '載入時出了問題：' + e.message; el.style.display = 'block'; console.error(e); });
