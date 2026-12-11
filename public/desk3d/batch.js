/* Koros Studio 3D — 合併繪製（12-11 效能）
   書架上六十幾本書，每本十一塊、每塊叫顯示卡畫一次，光書架就是七百次（整個房間一千一百次），每格時間大半花在這裡。
   闔著擺好的書不會動 → 把它們的形狀照「材質」併成二十幾個大網格一次畫完，畫面完全一樣；哪一本被拿起來、還沒闔好、不在原位，
   就把那本從大網格裡抽掉、改畫它自己，放回去再併回來。
   每本書自己的網格留著（游標、點選照樣打得到），只是搬到第 5 層，鏡頭不畫。
   不同顏色、粗糙度、書高（頂端調暗用）寫進頂點；封面、書背的圖拼成大圖（四周往外多抹 16 像素，縮小時不會沾到隔壁）。 */
(() => {
  const T = G.T, LAYER = 5, PAD = 16, AW = 2048, NOOP = () => { };
  const books = []; let buckets = [];

  // 圖拼大圖：回傳 { 貼圖組 → [第幾張大圖, x, y, w, h] }
  function pack(list) {
    const pages = [], at = new Map(); let pg = null;
    const open = () => { pg = { H: 0, x: 0, y: 0, rowH: 0, items: [] }; pages.push(pg); };
    list.slice().sort((a, b) => b.h - a.h).forEach(it => {
      const w = it.w + PAD * 2, h = it.h + PAD * 2; if (!pg) open();
      if (pg.x + w > AW) { pg.x = 0; pg.y += pg.rowH; pg.rowH = 0; }
      if (pg.y + h > 4096) open();
      at.set(it.key, { page: pages.length - 1, x: pg.x + PAD, y: pg.y + PAD, w: it.w, h: it.h }); pg.items.push(it);
      pg.x += w; pg.rowH = Math.max(pg.rowH, h); pg.H = Math.max(pg.H, pg.y + h);
    });
    const draw = (p, i, get) => G.canvas(AW, p.H, g => p.items.forEach(it => {
      const s = get(it), q = at.get(it.key); if (!s) return; const { x, y, w, h } = q, D = (sx, sy, sw, sh, dx, dy, dw, dh) => g.drawImage(s, sx, sy, sw, sh, dx, dy, dw, dh);
      D(0, 0, 1, h, x - PAD, y, PAD, h); D(w - 1, 0, 1, h, x + w, y, PAD, h); D(0, 0, w, 1, x, y - PAD, w, PAD); D(0, h - 1, w, 1, x, y + h, w, PAD);
      [[0, 0, x - PAD, y - PAD], [w - 1, 0, x + w, y - PAD], [0, h - 1, x - PAD, y + h], [w - 1, h - 1, x + w, y + h]].forEach(([a, b, c, d]) => D(a, b, 1, 1, c, d, PAD, PAD));
      g.drawImage(s, x, y);
    }));
    // 馬上傳上顯示卡，畫布清掉（iOS 的 2D 畫布總量有上限，超過整頁會開不起來）
    const up = (c, lin) => { const t = G.texFrom(c); if (lin) { t.encoding = T.LinearEncoding; G.thinTex(t, 'RG'); } G.R.initTexture(t); c.width = c.height = 1; return t; };
    return { at, tex: pages.map((p, i) => ({ H: p.H, map: () => up(draw(p, i, it => it.m.map.image)), mask: () => up(draw(p, i, it => it.m.roughnessMap && it.m.roughnessMap.image), 1) })) };
  }

  const keyOf = (m, o) => {
    const c = (o.castShadow ? 'c' : '') + (o.receiveShadow ? 'r' : '') + '|', b = m.userData.bk; if (!b) return c + m.uuid;
    return c + [m.map ? (m.defines.BK_MAP !== undefined ? 'P' : 'T') : 'C', m.roughnessMap ? 1 : 0, m.normalMap ? m.normalMap.uuid : '', m.normalScale.x, b.bkDet.value ? b.bkDet.value.uuid : '', b.bkAmt.value, b.bkAvg.value].join('|');
  };

  /* 12-11 晚：一件東西拆成一堆同材質的小零件（窗框四十幾根木條、筆記本二十幾個線圈、字紙簍十一團紙）→ 併成一個網格，一次畫完，畫面一樣。
     root 底下所有看得到、不透明、沒有子物件的網格，照材質併起來掛在 root 上；stop＝這幾個底下不要動（會自己動的部分，另外各併各的）。
     min＝同一種至少幾個才併；sib＝只併同一個父層的（父層自己會動也沒關係）。游標點選照樣打得到。 */
  G.mergeStatic = (root, { stop = [], min = 2, sib = false } = {}) => {
    const set = new Map(), M = new T.Matrix4(), N = new T.Matrix3(), v = new T.Vector3(); let cut = 0; root.updateWorldMatrix(true, true);
    (function walk(o) {
      if (!o.visible || (o !== root && stop.includes(o))) return;
      const m = o.material, g = o.geometry;
      if (o !== root && o.isMesh && !o.isSkinnedMesh && !o.isInstancedMesh && !o.morphTargetInfluences && !o.children.length && m && !Array.isArray(m) && !m.transparent && !o.userData.keep
        && Object.values(g.attributes).every(a => a.array instanceof Float32Array && !a.isInterleavedBufferAttribute)) {
        const k = [m.uuid, o.castShadow, o.receiveShadow, o.renderOrder, o.layers.mask, Object.keys(g.attributes).sort(), o.userData.root ? o.userData.root.uuid : '', sib ? o.parent.uuid : ''].join('|'); if (!set.has(k)) set.set(k, []); set.get(k).push(o);
      }
      o.children.forEach(walk);
    })(root);
    set.forEach(list => {
      if (list.length < min) return;
      const top = sib ? list[0].parent : root, inv = new T.Matrix4().copy(top.matrixWorld).invert(), names = Object.keys(list[0].geometry.attributes), buf = {}, idx = []; names.forEach(n => buf[n] = []); let base = 0;
      list.forEach(o => {
        const g = o.geometry, A = g.attributes, cnt = A.position.count; M.multiplyMatrices(inv, o.matrixWorld); N.getNormalMatrix(M); const flip = M.determinant() < 0;
        names.forEach(n => { const a = A[n], out = buf[n], s = a.itemSize;
          if (n === 'position' || n === 'normal' || n === 'tangent') for (let i = 0; i < cnt; i++) { v.fromBufferAttribute(a, i); if (n === 'position') v.applyMatrix4(M); else if (n === 'normal') v.applyMatrix3(N).normalize(); else v.transformDirection(M); out.push(v.x, v.y, v.z); if (s === 4) out.push(flip ? -a.getW(i) : a.getW(i)); }
          else for (let i = 0; i < cnt * s; i++) out.push(a.array[i]); });
        const n = g.index ? g.index.count : cnt, at = i => base + (g.index ? g.index.getX(i) : i);
        for (let i = 0; i + 2 < n; i += 3) flip ? idx.push(at(i), at(i + 2), at(i + 1)) : idx.push(at(i), at(i + 1), at(i + 2));
        base += cnt;
      });
      const o0 = list[0], g = new T.BufferGeometry(); names.forEach(n => g.setAttribute(n, new T.Float32BufferAttribute(buf[n], o0.geometry.attributes[n].itemSize)));
      g.setIndex(new T.BufferAttribute(base > 65535 ? new Uint32Array(idx) : new Uint16Array(idx), 1)); g.computeBoundingSphere(); g.computeBoundingBox();
      const mesh = new T.Mesh(g, o0.material); mesh.name = 'merged'; mesh.castShadow = o0.castShadow; mesh.receiveShadow = o0.receiveShadow; mesh.renderOrder = o0.renderOrder; mesh.layers.mask = o0.layers.mask; mesh.userData.merged = 1;
      top.add(mesh); const gone = new Set(list); list.forEach(o => o.parent.remove(o)); cut += list.length - 1;
      if (o0.userData.root) { mesh.userData.root = o0.userData.root; for (let i = G.hitList.length - 1; i >= 0; i--) if (gone.has(G.hitList[i])) G.hitList.splice(i, 1); G.hitList.push(mesh); }
    });
    return cut;
  };
  // 整個房間要併的那幾件（game.js 模型都換好之後叫一次）
  G.mergeRoom = () => {
    const item = id => G.items.find(o => o.userData.def && o.userData.def.id === id), out = {}, go = (id, r, o) => { if (r) try { out[id] = G.mergeStatic(r, o); } catch (e) { console.warn('併網格沒做成（不影響）', id, e); } };
    const win = item('window'), sash = []; if (win) win.traverse(o => { if (/^(Upper)?Sash$/.test(o.name)) sash.push(o); });
    if (sash.length) { go('window', win, { stop: sash }); sash.forEach(s => go(s.name, s)); }
    ['wastebin', 'pencilcup', 'pencils'].forEach(id => go(id, item(id)));
    go('notebook', item('notebook'), { sib: true, min: 4 });
    return out;
  };

  G.batchBooks = (roots, S) => {
    S.updateMatrixWorld(true);
    const bks = new Map(), parts = [];
    roots.forEach(root => {
      const u = root.userData; if (!u.closed) return; u.update(.001); if (!u.closed()) return;
      const b = { root, parent: root.parent, pos: root.position.clone(), quat: root.quaternion.clone(), meshes: [], ranges: [], out: false };
      (function walk(o) { if (!o.visible) return; if (o.isMesh) {
        b.meshes.push(o); const g = o.geometry, all = g.index ? g.index.count : g.attributes.position.count;
        (Array.isArray(o.material) ? g.groups.map(r => [o.material[r.materialIndex], r.start, r.count]) : [[o.material, 0, all]]).forEach(([m, st, n]) => parts.push({ b, o, m, st, n, key: keyOf(m, o) }));
      } o.children.forEach(walk); })(root);
      books.push(b);
    });
    // 有自己圖的（封面、書背）：照料子分組拼大圖
    const atlas = new Map();
    parts.forEach(p => { const m = p.m; if (!m.userData.bk || !m.map || m.defines.BK_MAP !== undefined) return; const im = m.map.image; if (!atlas.has(p.key)) atlas.set(p.key, new Map()); atlas.get(p.key).set(m, { key: m, m, w: im.width, h: im.height }); });
    atlas.forEach((v, k) => atlas.set(k, pack([...v.values()])));
    parts.forEach(p => { const a = atlas.get(p.key); if (a) { p.cell = a.at.get(p.m); p.atlas = a; p.key += '|' + p.cell.page; } if (!bks.has(p.key)) bks.set(p.key, []); bks.get(p.key).push(p); });
    const v = new T.Vector3(), nm = new T.Matrix3();
    bks.forEach(list => {
      const m0 = list[0].m, bk = m0.userData.bk, pos = [], nor = [], uv = [], uvm = [], col = [], bkx = [], idx = [], B = { orig: null, mesh: null };
      list.forEach(p => {
        const g = p.o.geometry, A = g.attributes, ix = g.index, map = new Map(), start = idx.length, c = p.cell, W = p.o.matrixWorld, ao = p.m.defines && p.m.defines.BK_AO !== undefined; nm.getNormalMatrix(W);
        const H = c && p.atlas.tex[c.page].H;
        for (let k = p.st; k < p.st + p.n; k++) {
          const i = ix ? ix.getX(k) : k; let j = map.get(i);
          if (j === undefined) {
            j = pos.length / 3; map.set(i, j);
            v.fromBufferAttribute(A.position, i); const z = v.z; v.applyMatrix4(W); pos.push(v.x, v.y, v.z);
            v.fromBufferAttribute(A.normal, i).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z);
            const a = A.uv.getX(i), b = A.uv.getY(i); if (c) uv.push((c.x + a * c.w) / AW, 1 - (c.y + (1 - b) * c.h) / H); else uv.push(a, b);
            if (bk) { uvm.push(A.uvm.getX(i), A.uvm.getY(i)); col.push(p.m.color.r, p.m.color.g, p.m.color.b); bkx.push(p.m.roughness, ao ? z : 0, ao ? p.m.userData.bk.bkH.value : 1e3); }
          }
          idx.push(j);
        }
        p.b.ranges.push([B, start, idx.length]);
      });
      const g = new T.BufferGeometry(), F = (n, a, s) => g.setAttribute(n, new T.Float32BufferAttribute(a, s));
      F('position', pos, 3); F('normal', nor, 3); F('uv', uv, 2);
      let mat = m0;
      if (bk) {
        F('uvm', uvm, 2); F('color', col, 3); F('bkx', bkx, 3);
        mat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: m0.metalness, vertexColors: true });
        if (m0.normalMap) { mat.normalMap = m0.normalMap; mat.normalScale.copy(m0.normalScale); }
        if (list[0].cell) { const t = list[0].atlas.tex[list[0].cell.page]; mat.map = t.map(); if (m0.roughnessMap) mat.roughnessMap = mat.metalnessMap = t.mask(); } else if (m0.map) mat.map = m0.map;
        mat.defines = Object.assign({}, m0.defines, { BK_AO: '', BK_BATCH: '' });
        mat.userData.bk = { bkS: bk.bkS, bkDet: bk.bkDet, bkAvg: { value: bk.bkAvg.value }, bkAmt: { value: bk.bkAmt.value }, bkH: { value: 1 } }; mat.onBeforeCompile = m0.onBeforeCompile;
      }
      g.setIndex(new T.BufferAttribute(new Uint32Array(idx), 1)); g.index.setUsage(T.DynamicDrawUsage); g.computeBoundingSphere();
      const mesh = new T.Mesh(g, mat); mesh.castShadow = list[0].o.castShadow; mesh.receiveShadow = list[0].o.receiveShadow; mesh.matrixAutoUpdate = false; mesh.name = 'bookBatch';
      B.mesh = mesh; B.orig = Uint32Array.from(idx); S.add(mesh); buckets.push(B);
    });
    books.forEach(b => stow(b));
    return { books: books.length, draws: buckets.length };
  };

  // 併進大網格：自己的網格搬到第 5 層不畫，位置也不用每格重算
  function stow(b) { b.out = false; b.root.updateMatrixWorld(true); b.meshes.forEach(m => m.layers.set(LAYER)); b.root.updateMatrixWorld = NOOP; show(b, true); }
  // 從大網格抽出來：畫它自己
  function take(b) { b.out = true; delete b.root.updateMatrixWorld; b.meshes.forEach(m => m.layers.set(0)); show(b, false); }
  function show(b, on) { b.ranges.forEach(([B, s, e]) => { const ix = B.mesh.geometry.index; if (on) ix.array.set(B.orig.subarray(s, e), s); else ix.array.fill(0, s, e); ix.needsUpdate = true; }); }

  // 每格檢查一次（六十幾本，只比幾個數字）
  G.batchTick = () => {
    for (const b of books) {
      const r = b.root, home = !G.batchOff && r.parent === b.parent && r.visible && r.userData.closed() && Math.abs(r.position.x - b.pos.x) + Math.abs(r.position.y - b.pos.y) + Math.abs(r.position.z - b.pos.z) < 1e-6 && Math.abs(r.quaternion.x - b.quat.x) + Math.abs(r.quaternion.y - b.quat.y) + Math.abs(r.quaternion.z - b.quat.z) + Math.abs(r.quaternion.w - b.quat.w) < 1e-6;
      if (home === b.out) (home ? stow : take)(b);
    }
  };
  G.batchLayer = LAYER; G.batchInfo = () => ({ books: books.length, out: books.filter(b => b.out).map(b => (b.root.userData.def || {}).id), draws: buckets.length });
})();
