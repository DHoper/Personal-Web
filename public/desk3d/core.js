/* Koros Studio 3D — 核心：渲染器、素材載入、繪圖工具、互動登錄 */
const G = {};
(() => {
  const T = THREE;
  G.T = T;
  const R = new T.WebGLRenderer({ canvas: document.getElementById('c'), antialias: true, powerPreference: 'high-performance' });
  R.setPixelRatio(Math.min(devicePixelRatio, matchMedia('(pointer:coarse)').matches && !matchMedia('(pointer:fine)').matches ? 1.25 : 1.75));
  R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
  R.outputEncoding = T.sRGBEncoding; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.0;
  R.physicallyCorrectLights = false; R.autoClear = false; R.shadowMap.autoUpdate = false;
  G.R = R;
  G.S = new T.Scene();
  G.S.fog = new T.Fog(0x2a2018, 9, 20);
  G.cam = new T.PerspectiveCamera(70, 1, .03, 40);
  G.S.add(G.cam);

  /* ---------- 圖片載入（含進度） ---------- */
  const IMG = {}; G.IMG = IMG;
  G.loadImages = (list, onProg) => {
    let done = 0;
    return Promise.all(list.map(n => new Promise(res => {
      // 載入失敗重試一次；還是失敗就換成 1×1 的透明圖，不讓整個房間因為一張圖建不起來
      const fin = im => { done++; onProg(done / list.length); IMG[n] = im; res(); };
      const load = (tries) => {
        const im = new Image(); im.decoding = 'async';
        im.onload = () => fin(im);
        im.onerror = () => { if (tries > 0) return load(tries - 1); console.warn('圖片載入失敗', n); const c = document.createElement('canvas'); c.width = c.height = 1; fin(c); };
        im.src = 'a/' + n + (tries < 1 ? '?r=' + Date.now() : '');
      };
      load(1);
    })));
  };
  G.texFrom = (src, o = {}) => {
    const t = src instanceof HTMLCanvasElement ? new T.CanvasTexture(src) : new T.Texture(src);
    t.encoding = T.sRGBEncoding; t.anisotropy = 8; t.needsUpdate = true;
    if (o.rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(o.rep[0], o.rep[1]); }
    return t;
  };
  G.tex = (n, o) => G.texFrom(IMG[n], o);

  /* ---------- 畫布工具 ---------- */
  G.canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); if (draw) draw(g, w, h); return c; };
  const rnd = (a, b) => a + Math.random() * (b - a); G.rnd = rnd;
  // 中文逐字換行，英文以單字為單位
  G.wrap = (g, text, maxW) => {
    const out = []; String(text).split('\n').forEach(par => {
      const toks = par.match(/[A-Za-z0-9@._\-/+#:]+|\s+|./gu) || [];
      let line = '';
      toks.forEach(tk => {
        const test = line + tk;
        if (g.measureText(test).width > maxW && line.trim()) { out.push(line.trimEnd()); line = tk.trimStart(); }
        else line = test;
      });
      out.push(line);
    });
    return out;
  };
  G.text = (g, text, x, y, maxW, lh, o = {}) => {
    if (o.font) g.font = o.font; if (o.color) g.fillStyle = o.color;
    const lines = G.wrap(g, text, maxW); const lim = o.max || 99;
    lines.slice(0, lim).forEach((l, i) => g.fillText(i === lim - 1 && lines.length > lim ? l.slice(0, -1) + '…' : l, x, y + i * lh));
    return y + Math.min(lines.length, lim) * lh;
  };
  G.strip = html => html.replace(/<img[^>]*>/g, '').replace(/<div class="flow">[\s\S]*?<\/div><\/div>/g, '').replace(/<li>/g, '・').replace(/<\/(p|h3|h4|li|dd|ol|ul)>/g, '\n').replace(/<dt>/g, '').replace(/<\/dt>/g, '：').replace(/<span class="folio">.*?<\/span>/g, '').replace(/<[^>]+>/g, '').replace(/\n{2,}/g, '\n').trim();
  G.FONT = { serif: '"Noto Serif TC", serif', hand: '"LXGW WenKai TC", "Noto Serif TC", serif', mono: '"Courier Prime", monospace', sans: '"Noto Sans TC", sans-serif' };

  // 水彩紙紋
  G.paperTex = (base, w = 512, h = 512, rep, blot = 18) => G.texFrom(G.canvas(w, h, (g) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < blot; i++) {
      const x = rnd(0, w), y = rnd(0, h), r = rnd(40, 160), gr = g.createRadialGradient(x, y, 0, x, y, r);
      const dark = Math.random() < .5; gr.addColorStop(0, dark ? 'rgba(90,60,30,.028)' : 'rgba(255,250,240,.05)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    const id = g.getImageData(0, 0, w, h), d = id.data;
    for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - .5) * 14; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
    g.putImageData(id, 0, 0);
  }), { rep });

  /* ---------- 材質與幾何 ---------- */
  G.M = (c, o = {}) => new T.MeshStandardMaterial(Object.assign({ color: c, roughness: .78, metalness: 0 }, o));
  const RB = T.RoundedBoxGeometry;
  G.geo = {};
  G.rbox = (w, h, d, r, m, p, x = 0, y = 0, z = 0) => {
    const rr = Math.min(r, w / 2 - .0005, h / 2 - .0005, d / 2 - .0005);
    const g = rr > .001 && RB ? new RB(w, h, d, 3, rr) : new T.BoxGeometry(w, h, d);
    const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; if (p) p.add(o); return o;
  };
  G.box = (w, h, d, m, p, x = 0, y = 0, z = 0) => G.rbox(w, h, d, 0, m, p, x, y, z);
  G.cyl = (rt, rb, h, m, p, x = 0, y = 0, z = 0, seg = 28) => { const o = new T.Mesh(new T.CylinderGeometry(rt, rb, h, seg), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; if (p) p.add(o); return o; };
  G.ball = (r, m, p, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => { const o = new T.Mesh(new T.SphereGeometry(r, 28, 20), m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = o.receiveShadow = true; if (p) p.add(o); return o; };
  G.plane = (w, h, m, p, x = 0, y = 0, z = 0) => { const o = new T.Mesh(new T.PlaneGeometry(w, h), m); o.position.set(x, y, z); o.receiveShadow = true; if (p) p.add(o); return o; };
  G.group = (p, x = 0, y = 0, z = 0, ry = 0) => { const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = ry; (p || G.S).add(g); return g; };

  /* ---------- 互動登錄 ---------- */
  // def: { name, verb, kind:'inspect'|'use'|'focus', use(), card(), inspect:{d,s,face,rx}, onInspect(), onPut(), alt:{label,run} }
  G.items = []; G.hitList = [];
  G.reg = (root, def) => {
    root.userData.def = def; def.root = root; root.userData.isItem = true;
    root.traverse(o => { if (o.isMesh) { o.userData.root = root; G.hitList.push(o); } });
    G.items.push(root); return root;
  };
  G.recenter = root => { // 讓拿起來旋轉時繞中心
    root.updateMatrixWorld(true); const c = new T.Box3().setFromObject(root).getCenter(new T.Vector3());
    const lc = root.worldToLocal(c.clone()); root.children.forEach(ch => ch.position.sub(lc));
    // 記下位移，之後換成 glb 時同樣往回推，模型才不會浮起來或偏掉
    root.userData.rc = (root.userData.rc || new T.Vector3()).add(lc);
    root.parent.worldToLocal(c); root.position.copy(c);
  };

  /* ---------- 模型替換 ----------
     每個可換模型的物件用 G.node(根節點, id, bind) 登記。
     models.json 指定 glb 後，程式藏起原本的程式模型，放入 glb，
     再把 glb 裡有名字的節點交給 bind()，讓動畫、燈光、畫布貼圖接上新模型。 */
  G.NODES = {};
  G.node = (root, id, bind) => { root.userData.isNode = true; root.userData.nodeId = id; G.NODES[id] = { root, bind }; return root; };
  G.swapModel = (id, gltf, cfg = {}) => {
    const e = G.NODES[id]; if (!e) { console.warn('沒有這個模型 id：', id); return; }
    const root = e.root, keep = c => c.userData.isItem || c.userData.isNode || c.userData.keep || c.userData.glb || c.isLight;
    const hidden = root.children.filter(c => !keep(c));
    const hideSet = new Set(); hidden.forEach(c => { c.visible = false; c.traverse(o => hideSet.add(o)); });
    for (let i = G.hitList.length - 1; i >= 0; i--) if (hideSet.has(G.hitList[i])) G.hitList.splice(i, 1);
    const scn = gltf.scene; scn.userData.glb = true;
    if (cfg.scale) scn.scale.setScalar(cfg.scale);
    if (cfg.rotY) scn.rotation.y = cfg.rotY;
    if (cfg.offset) scn.position.fromArray(cfg.offset);
    if (root.userData.rc) scn.position.sub(root.userData.rc);
    root.add(scn);
    const named = {};
    scn.traverse(o => {
      if (o.name) { named[o.name] = o; named[o.name.replace(/\.\d+$/, '')] = named[o.name.replace(/\.\d+$/, '')] || o; }
      if (o.isMesh) {
        o.castShadow = o.receiveShadow = true;
        const ms = Array.isArray(o.material) ? o.material : [o.material];
        ms.forEach(m => { if (m && m.map) m.map.encoding = THREE.sRGBEncoding; if (m && m.emissiveMap) m.emissiveMap.encoding = THREE.sRGBEncoding; });
        let r = root; while (r && !r.userData.isItem) r = r.parent;
        if (r) { o.userData.root = r; G.hitList.push(o); }
      }
    });
    root.userData.swapped = true;
    if (e.bind) try { e.bind(named, scn); } catch (err) { console.warn('bind', id, err); }
    return named;
  };

  /* ---------- 碰撞 ---------- */
  G.cols = [];
  G.col = (x1, z1, x2, z2) => G.cols.push([Math.min(x1, x2), Math.min(z1, z2), Math.max(x1, x2), Math.max(z1, z2)]);

  G.toast = (msg, ms = 2600) => { const el = document.getElementById('toast'); el.textContent = msg; el.classList.add('on'); clearTimeout(G.toast.t); G.toast.t = setTimeout(() => el.classList.remove('on'), ms); };
  G.wp = o => o.getWorldPosition(new T.Vector3()).toArray();
})();
