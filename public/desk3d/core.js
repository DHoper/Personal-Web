/* Koros Studio 3D — 核心：渲染器、素材載入、繪圖工具、互動登錄 */
const G = {};
(() => {
  const T = THREE;
  G.T = T;
  const R = new T.WebGLRenderer({ canvas: document.getElementById('c'), antialias: true, powerPreference: 'high-performance' });
  /* ---------- 低效模式（12-10） ----------
     記憶體少的手機自動切換：貼圖縮小、畫面解析度 1 倍、只留太陽的影子。電腦和記憶體夠的手機完全不變。
     G.LOW＝'' （完整）或原因字串。判定順序：
       1. 網址 ?lowpower=1／?lowpower=0（強制，不記住）
       2. 使用者在選單選過的（localStorage koros3d-low：'1' 低效、'0' 完整）。12-10 晚 使用者：提示上不放「改用完整效果」，選單的開關保留
       3. 這個分頁剛才出過事（sessionStorage koros3d-lowauto）：顯示卡畫面遺失（ctx）、畫面太慢（fps）、整頁當掉重載（crash）
       4. 裝置：只看觸控裝置。navigator.deviceMemory ≤ 2（12-10：6 GB 的 Android 回報 4，不能誤傷一般新手機；4 GB 那級靠顯示卡、太慢、當掉重載接手）；舊顯示卡（Adreno 5 字頭以下、Mali-T／Mali-4 字頭／G31／G51、PowerVR、軟體算圖）；貼圖上限 ≤ 4096；
          iPhone 沒有 deviceMemory → 用螢幕點數認機型：短邊 ≤ 375 或 414 的都是 4 GB 以下（SE、8、X、XS、XR、11、12／13 mini），判低效；
          390 的（12、13 是 4 GB，14 是 6 GB，分不出來）和更大的先用完整，真的當掉重載時由第 3 條接手。
     當掉偵測（只在觸控裝置）：畫面看得到的期間 sessionStorage 留一個記號，正常離開、切到背景時清掉；載入時記號還在＝上一次是在看得到的時候死掉的。 */
  const TOUCH0 = matchMedia('(pointer:coarse)').matches && !matchMedia('(pointer:fine)').matches;
  const store = (s, k, v) => { try { if (v === undefined) return s.getItem(k); if (v === null) s.removeItem(k); else s.setItem(k, v); } catch (e) { } return null; };
  G.lowInfo = (() => {
    const info = { reason: '', forced: false, touch: TOUCH0, mem: navigator.deviceMemory || 0, gpu: '', maxTex: R.capabilities.maxTextureSize, screen: [Math.min(screen.width, screen.height), Math.max(screen.width, screen.height)] };
    try { const gl = R.getContext(), ex = gl.getExtension('WEBGL_debug_renderer_info'); info.gpu = String((ex && gl.getParameter(ex.UNMASKED_RENDERER_WEBGL)) || gl.getParameter(gl.RENDERER) || ''); } catch (e) { }
    const crashed = TOUCH0 && store(sessionStorage, 'koros3d-alive') === '1';
    if (crashed) { store(sessionStorage, 'koros3d-lowauto', 'crash'); if (store(localStorage, 'koros3d-low') === '0') store(localStorage, 'koros3d-low', null); }   // 選了完整卻當掉 → 那個選擇作廢
    const q = /[?&]lowpower=([01])/.exec(location.search), saved = store(localStorage, 'koros3d-low'), auto = store(sessionStorage, 'koros3d-lowauto');
    const dev = () => {
      if (!TOUCH0) return '';
      if (info.mem && info.mem <= 2) return 'mem';
      const g = info.gpu, ad = /Adreno[^0-9]*(\d{3})/i.exec(g);
      if ((ad && +ad[1] < 600) || /Mali-(T|4\d\d|G31|G51)/i.test(g) || /PowerVR|SwiftShader|llvmpipe|Software/i.test(g)) return 'gpu';
      if (info.maxTex <= 4096) return 'maxtex';
      if (/iPhone|iPod/.test(navigator.userAgent) && (info.screen[0] <= 375 || info.screen[0] === 414)) return 'iphone';
      return '';
    };
    if (q) { info.forced = true; info.reason = q[1] === '1' ? 'url' : ''; }
    else if (saved === '1' || saved === '0') { info.forced = true; info.reason = saved === '1' ? 'user' : ''; }
    else info.reason = auto || dev();
    return info;
  })();
  G.LOW = G.lowInfo.reason;
  G.lowSet = on => { store(localStorage, 'koros3d-low', on ? '1' : '0'); store(sessionStorage, 'koros3d-lowauto', null); store(sessionStorage, 'koros3d-alive', null); location.replace(location.pathname + location.search.replace(/([?&])lowpower=[01]&?/, '$1').replace(/[?&]$/, '') + location.hash); };
  if (TOUCH0) {
    const alive = on => store(sessionStorage, 'koros3d-alive', on ? '1' : null);
    alive(!document.hidden);
    addEventListener('pagehide', () => alive(false)); addEventListener('pageshow', () => alive(!document.hidden));
    document.addEventListener('visibilitychange', () => alive(!document.hidden));
  }
  // 顯示卡畫面遺失（手機上多半是顯示記憶體不夠）→ 記下來，重新載入成低效模式；一分鐘內只重載一次，免得一直轉。
  // 電腦上第一次只重新載入、維持完整（多半是休眠喚醒或驅動重置），同一個分頁再發生第二次才切低效
  R.domElement.addEventListener('webglcontextlost', e => {
    e.preventDefault();
    const n = (+store(sessionStorage, 'koros3d-ctxN') || 0) + 1; store(sessionStorage, 'koros3d-ctxN', String(n));
    if (TOUCH0 || n >= 2) { store(sessionStorage, 'koros3d-lowauto', 'ctx'); if (store(localStorage, 'koros3d-low') === '0') store(localStorage, 'koros3d-low', null); }
    const last = +store(sessionStorage, 'koros3d-ctxT') || 0; if (Date.now() - last < 60000) return;
    store(sessionStorage, 'koros3d-ctxT', String(Date.now())); store(sessionStorage, 'koros3d-alive', null); setTimeout(() => location.reload(), 300);
  });
  R.setPixelRatio(G.LOW ? 1 : Math.min(devicePixelRatio, TOUCH0 ? 1.25 : 1.75));
  R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
  R.outputEncoding = T.sRGBEncoding; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.0;
  R.physicallyCorrectLights = false; R.autoClear = false; R.shadowMap.autoUpdate = false;
  G.R = R;
  /* 12-11 晚 手機記憶體：只用到一個顏色通道的貼圖（粗糙度、環境陰影、亮漆）只傳一個通道（少 3/4）；法線圖只傳兩個（少一半，第三個由前兩個算回來）。解析度不變，畫面一樣。
     kind：'L'＝單通道（取紅色）、'RG'＝紅綠兩通道。手機版模型裡哪張可以這樣傳，glb_phone.py 寫在貼圖名字最後（_L、_N） */
  const THIN_TEX = (G.LOW || (matchMedia('(pointer:coarse)').matches && !matchMedia('(pointer:fine)').matches)) && R.capabilities.isWebGL2;
  G.thinTex = (t, kind) => { if (t && THIN_TEX && !t.isDataTexture) { if (kind === 'L') t.format = T.LuminanceFormat; else { t.format = T.RGFormat; t.internalFormat = 'RG8'; } } return t; };
  if (THIN_TEX) { const k = 'mapN.xy *= normalScale;', c = T.ShaderChunk.normal_fragment_maps; if (c.split(k).length !== 2) console.warn('thinTex: 著色器對不上'); T.ShaderChunk.normal_fragment_maps = c.replace(k, 'mapN.z = sqrt( max( 0.0, 1.0 - dot( mapN.xy, mapN.xy ) ) );\n\t' + k); }
  /* 12-11 效能：著色器一起編。three 原本一支編完才編下一支，一百多支在主執行緒排隊，載入時畫面停 5～20 秒。
     kick：把場景裡所有材質的著色器都交給顯示卡驅動去編，不等結果（顯示卡驅動會用好幾條執行緒一起編）；wait：等到全部編好。
     做法：three 在「編好去查有哪些參數」的那一步才會卡住 → 先讓那一步中途跳開，著色器已經在編了；真正要用的時候再查一次就有了。 */
  G.shaders = (R, S, cam) => {
    const gl = R.getContext(), ext = gl.getExtension('KHR_parallel_shader_compile'); R.debug.checkShaderErrors = false;
    const bad = new Set(), sleep = ms => new Promise(r => setTimeout(r, ms));
    const kick = () => {
      if (!ext) return; const HALT = {}, own = gl.getProgramParameter, walk = T.Object3D.prototype.traverse;
      gl.getProgramParameter = function (p, k) { if (k === gl.ACTIVE_UNIFORMS) throw HALT; return own.call(gl, p, k); };
      S.traverse = f => walk.call(S, x => { const m = x.material; if (m) for (const y of [].concat(m)) if (y) try { f(y === m ? x : Object.create(x, { material: { value: y } })); } catch (e) { if (e !== HALT) throw e; } });
      try { R.compile(S, cam); } catch (e) { console.warn('一起編著色器時出錯（不影響）', e); } finally { delete S.traverse; delete gl.getProgramParameter; }
    };
    const left = () => ext ? R.info.programs.filter(p => p.program && !gl.getProgramParameter(p.program, ext.COMPLETION_STATUS_KHR)).length : 0;
    const wait = async (max, step = 40) => { const t0 = performance.now(); while (left() && performance.now() - t0 < max) await sleep(step); return Math.round(performance.now() - t0); };
    const check = () => R.info.programs.forEach(p => { if (p.program && !bad.has(p.id) && (!ext || gl.getProgramParameter(p.program, ext.COMPLETION_STATUS_KHR)) && gl.getProgramParameter(p.program, gl.LINK_STATUS) === false) { bad.add(p.id); console.error('著色器編譯失敗', p.name, gl.getProgramInfoLog(p.program)); } });
    return { kick, wait, left, check };
  };
  G.S = new T.Scene();
  G.S.fog = new T.Fog(0x2a2018, 9, 20);
  G.cam = new T.PerspectiveCamera(70, 1, .03, 40);
  G.S.add(G.cam);

  /* ---------- 圖片載入（含進度） ---------- */
  const IMG = {}; G.IMG = IMG;
  const TOUCH_IMG = matchMedia('(pointer:coarse)').matches && !matchMedia('(pointer:fine)').matches;
  // 12-11 手機版圖片：a/ 裡長邊超過 1024 的，a/m/ 有縮成 1024 的（koros-3d/tools/glb_phone.py 產生），畫面跟原本「下載大張再縮」一樣，但載入時少佔記憶體
  const PHONE_IMG = G.PHONE_IMG = /^(art-(aristotle|babel|landscape|melencolia)|cal-\d\d|cork-real|herbarium-3|nb-spread|np-page|out-(day|night|tree)|rug|rug-n|specimen-(atlas|board|height|insects)|view-(day|night))\.webp$/;
  G.loadImages = (list, onProg) => {
    let done = 0;
    return Promise.all(list.map(n => new Promise(res => {
      // 載入失敗重試一次；還是失敗就換成 1×1 的透明圖，不讓整個房間因為一張圖建不起來
      // 12-10 手機：a/ 裡長邊超過 1024 的圖（地毯、窗簾、星圖…）先縮成 1024 的畫布再用，iPhone 才吃得下（比例不變，用到原圖尺寸的地方都是算比例）
      const fin = im => { done++; onProg(done / list.length);
        const iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height;
        const capA = G.LOW ? 768 : 1024;   // 低效模式再小一級
        if ((TOUCH_IMG || G.LOW) && Math.max(iw, ih) > capA) { try { const k = capA / Math.max(iw, ih), c = document.createElement('canvas'); c.width = Math.round(iw * k); c.height = Math.round(ih * k); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, c.width, c.height); im = c; } catch (e) { } }
        IMG[n] = im; res(); };
      const load = (tries) => {
        const im = new Image(); im.decoding = 'async';
        im.onload = () => (im.decode ? im.decode().catch(() => { }) : Promise.resolve()).then(() => fin(im));   // 12-09 載入優化：先在背景執行緒解碼好，之後畫進畫布、傳上 GPU 時不用在主執行緒同步解碼
        im.onerror = () => { if (tries > 0) return setTimeout(() => load(tries - 1), 600 * (4 - tries)); console.warn('圖片載入失敗', n); const c = document.createElement('canvas'); c.width = c.height = 1; fin(c); };   // 12-09：伺服器忙時偶爾失敗（sp/22、sp/24）→ 隔一下再試，共 3 次
        im.src = (TOUCH_IMG && tries === 3 && PHONE_IMG.test(n) ? 'a/m/' : 'a/') + n + (tries < 3 ? '?r=' + Date.now() : '');   // 手機先拿縮好的（拿不到就退回原圖）
      };
      load(3);
    })));
  };
  G.texFrom = (src, o = {}) => {
    const t = src instanceof HTMLCanvasElement ? new T.CanvasTexture(src) : new T.Texture(src);
    t.encoding = T.sRGBEncoding; t.anisotropy = 8; t.needsUpdate = true;
    if (o.rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(o.rep[0], o.rep[1]); }
    return t;
  };
  G.tex = (n, o) => G.texFrom(IMG[n], o);
  G.hasImg = n => !!IMG[n];
  // 12-09：紙張底（paper.webp 紙纖維＋淡泛黃，一張約 A4）。tint＝原本的紙色，用相乘疊一層；沒有圖時退回純色
  G.paperFill = (g, w, h, tint = '#fbf7ee') => {
    const im = IMG['paper.webp'];
    if (!im) { g.fillStyle = tint; g.fillRect(0, 0, w, h); return; }
    g.drawImage(im, 0, 0, w, h);
    g.save(); g.globalCompositeOperation = 'multiply'; g.globalAlpha = .5; g.fillStyle = tint; g.fillRect(0, 0, w, h); g.restore();
  };

  /* ---------- 畫布工具 ---------- */
  G.canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); if (draw) draw(g, w, h); return c; };
  const rnd = (a, b) => a + Math.random() * (b - a); G.rnd = rnd;
  // 中文逐字換行，英文以單字為單位
  /* 12-13 效能：原本每加一個字就把整行重量一次（資料夾一頁要量上千次、0.12 秒）→ 先用每個字（字詞）自己的寬度加總來估，量過的記住；
     估出來離邊界還有 4% 以上就不量整行，其餘照舊量整行確認，所以換行位置跟原本一樣 */
  const wcache = new Map();
  const tokW = (g, tk) => { const k = g.font + '|' + (g.letterSpacing || '') + '|' + tk; let w = wcache.get(k); if (w === undefined) { w = g.measureText(tk).width; if (wcache.size > 20000) wcache.clear(); wcache.set(k, w); } return w; };
  G.wrap = (g, text, maxW) => {
    const out = []; String(text).split('\n').forEach(par => {
      const toks = par.match(/[A-Za-z0-9@._\-/+#:]+|\s+|./gu) || [];
      let line = '', lw = 0;
      toks.forEach(tk => {
        const test = line + tk, est = lw + tokW(g, tk);
        const over = est < maxW * .96 ? false : g.measureText(test).width > maxW;   // 中文標點連在一起時字型會擠窄（。「），實際可能比加總窄很多 → 估超過也要量整行
        if (over && line.trim()) { out.push(line.trimEnd()); line = tk.trimStart(); lw = line ? tokW(g, line) : 0; }
        else { line = test; lw = est; }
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
  G.texJobs = [];   // 手機縮貼圖的非同步工作（見下面 swapModel）
  const TOUCH_DEV = matchMedia('(pointer:coarse)').matches && !matchMedia('(pointer:fine)').matches;
  G.node =(root, id, bind) => { root.userData.isNode = true; root.userData.nodeId = id; G.NODES[id] = { root, bind }; return root; };
  /* 薄片透光（花瓣、葉片；09 寫，12-09 深夜）：光從背面打過來時，正面也會亮起來，顏色帶一點材質本身的色調；光從側邊擦過時也補一點（薄片裡散開的光），不會一片死灰。
     swapModel 的材質迴圈裡呼叫 G.thin(m, o)。表內每項＝[紅, 綠, 藍, 不收影子]；第 4 個是 1 的材質不收別人的影子（花瓣太小，影子貼圖的格子會在上面變成一塊塊灰斑）。 */
  G.thinMats = { r_vase_petal: [.80, .76, .56, 1], r_vase_cup: [.45, .38, .12], r_vase_green: [.22, .32, .10], r_vase_spathe: [.50, .42, .26],
                 r_plant_leaf: [.26, .40, .10], r_fplant_leaf: [.22, .36, .09] };
  G.thin = (m, o) => {
    const c = m && G.thinMats[m.name]; if (!c) return;
    if (o && c[3]) o.receiveShadow = false;
    if (m.userData.thin) return; m.userData.thin = 1;
    m.onBeforeCompile = sh => {
      const KEY = 'reflectedLight.directDiffuse += ( 1.0 - clearcoatDHR ) * irradiance * BRDF_Diffuse_Lambert( material.diffuseColor );';
      const ch = THREE.ShaderChunk.lights_physical_pars_fragment;
      if (ch.indexOf(KEY) < 0) { console.warn('thin: 著色器對不上，略過', m.name); return; }
      sh.uniforms.uThin = { value: new THREE.Vector3(c[0], c[1], c[2]) };
      sh.fragmentShader = 'uniform vec3 uThin;\n' + sh.fragmentShader.replace('#include <lights_physical_pars_fragment>',
        ch.replace(KEY, KEY + '\n\tfloat thinL = dot( geometry.normal, directLight.direction ); reflectedLight.directDiffuse += ( saturate( - thinL ) + 0.4 * ( 1.0 - abs( thinL ) ) ) * directLight.color * uThin * material.diffuseColor;'));
    };
    m.customProgramCacheKey = () => 'thin'; m.needsUpdate = true;
  };
  G.swapModel = (id, gltf, cfg = {}) => {
    const e = G.NODES[id]; if (!e) { console.warn('沒有這個模型 id：', id); return; }
    const root = e.root, keep = c => c.userData.isItem || c.userData.isNode || c.userData.keep || c.userData.glb || c.isLight;
    const hidden = root.children.filter(c => !keep(c));
    const hideSet = new Set(); hidden.forEach(c => { c.visible = false; c.userData.swappedOut = true; c.traverse(o => hideSet.add(o)); });
    for (let i = G.hitList.length - 1; i >= 0; i--) if (hideSet.has(G.hitList[i])) G.hitList.splice(i, 1);
    const scn = gltf.scene; scn.userData.glb = true;
    const AN = G.R.capabilities.getMaxAnisotropy();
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
        if (ms.some(m => m && m.name === 'win_glass')) o.castShadow = false;   // 12-11：窗玻璃不投影。原本連玻璃都投影，太陽的陰影圖把整扇窗當成實心，白天沒有任何日光照進房間
        ms.forEach(m => { if (!m) return; G.thin(m, o); if (m.map) m.map.encoding = THREE.sRGBEncoding; if (m.emissiveMap) m.emissiveMap.encoding = THREE.sRGBEncoding; for (const k in m) { const t = m[k]; if (t && t.isTexture) { const g = /^px_.*_([LN])$/.exec(t.name || ''); if (g) G.thinTex(t, g[1] === 'L' ? 'L' : 'RG'); } } ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap'].forEach(k => { const t = m[k]; if (t && t.anisotropy !== AN) { t.anisotropy = AN; t.needsUpdate = true; } }); });
        let r = root; while (r && !r.userData.isItem) r = r.parent;
        if (r) { o.userData.root = r; G.hitList.push(o); }
      }
    });
    /* 12-11 效能：不同模型用到一模一樣的貼圖（門和房間的木紋、兩盆植物的葉子……）→ 整個房間只留一份，少佔約 110 MB 顯示記憶體。
       打包時（glb_pack.py）貼圖名字寫成 px_內容雜湊；名字、取樣方式、色彩空間、貼法都一樣才合併 */
    { const pool = G.texPool || (G.texPool = {}), kept = new Set(), gone = new Set();
      scn.traverse(o => { if (!o.isMesh) return; [].concat(o.material).forEach(m => { if (!m) return; for (const k in m) { const t = m[k]; if (!t || !t.isTexture || !/^px_/.test(t.name || '')) continue;
        const key = [t.name, t.encoding, t.flipY, t.repeat.x, t.repeat.y, t.offset.x, t.offset.y, t.rotation].join('|'), had = pool[key];
        if (!had) { pool[key] = t; kept.add(t.image); } else if (had !== t) { m[k] = had; gone.add(t.image); } } }); });
      gone.forEach(im => { if (!kept.has(im) && im && im.close) im.close(); }); }
    // 手機（觸控）縮模型貼圖。12-10 使用者：「iOS 手機是否無法載入？」→ 全部貼圖解壓後約 1.8 GB，iPhone Safari 分頁吃不下就崩潰重載；
    // 原本用 createImageBitmap 的 resizeWidth 縮，但 Safari 不支援這個參數，回傳原尺寸 → 判定失敗、維持原圖，等於 iPhone 上完全沒縮。
    // 改用畫布縮（每個瀏覽器都能用）：顏色圖長邊上限 1024，法線、粗糙度、AO 這些上限 512；縮好轉成 ImageBitmap 後把畫布清掉（iOS 畫布總量另有上限）。桌機完全不動
    // 低效模式：顏色圖 512、其他 256（手機完整模式的顯示記憶體約 560 MB，其中 450 MB 是這些模型貼圖 → 降到約 110 MB）
    if (TOUCH_DEV || G.LOW) {
      const byImg = new Map(), CAP_C = G.LOW ? 512 : 1024, CAP_O = G.LOW ? 256 : 512;
      scn.traverse(o => {
        if (!o.isMesh) return;
        [].concat(o.material).forEach(m => {
          if (!m) return;
          for (const k in m) {
            const t = m[k];
            if (!t || !t.isTexture || t.isCubeTexture || t.isDataTexture || t.isVideoTexture) continue;   // r128 的 GLTFLoader 用 ImageBitmap 載圖時包成 CanvasTexture，不能拿 isCanvasTexture 排除
            const im = t.image; if (!im || !(im.width > 0)) continue;
            const cap = (k === 'map' || k === 'emissiveMap') ? CAP_C : CAP_O;
            const e = byImg.get(im) || { ts: new Set(), cap: 0 }; e.ts.add(t); e.cap = Math.max(e.cap, cap); byImg.set(im, e);
          }
        });
      });
      byImg.forEach(({ ts, cap }, im) => {
        const iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height; if (Math.max(iw, ih) <= cap) return;
        const s = cap / Math.max(iw, ih), w = Math.max(1, Math.round(iw * s)), h = Math.max(1, Math.round(ih * s));
        try {
          const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
          const g = cv.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, w, h);
          ts.forEach(t => { t.image = cv; t.needsUpdate = true; });
          if (im.close) im.close(); else if (im.src) im.src = '';   // 放掉原圖
          if (typeof createImageBitmap === 'function') G.texJobs.push(createImageBitmap(cv).then(bm => { if (bm.width !== w) return; ts.forEach(t => { t.image = bm; t.needsUpdate = true; }); cv.width = cv.height = 1; }).catch(() => { }));
        } catch (err) { console.warn('縮貼圖失敗', err); }
      });
    }
    root.userData.swapped = true;
    if (e.bind) try { e.bind(named, scn); } catch (err) { console.warn('bind', id, err); }
    return named;
  };

  // 12-10 手機：模型全部換好後呼叫。被 glb 取代、藏起來的程式模型還留著自己的畫布貼圖（約 280 MB），沒有其他看得到的東西用到的就清掉
  G.releaseSwappedOut = () => {
    if (!TOUCH_DEV && !G.LOW) return 0;
    const out = new Set(), used = new Set();
    G.S.traverse(o => { if (o.userData.swappedOut) o.traverse(x => out.add(x)); });
    const texOf = (o, f) => { if (o.isMesh) [].concat(o.material).forEach(m => { if (m) for (const k in m) { const t = m[k]; if (t && t.isTexture) f(t, m); } }); };
    G.S.traverse(o => { if (!out.has(o)) texOf(o, t => used.add(t.image)); });
    let n = 0; const done = new Set();
    out.forEach(o => texOf(o, t => { const im = t.image; if (!im || used.has(im) || done.has(t)) return; done.add(t); t.dispose(); if (im instanceof HTMLCanvasElement) { im.width = im.height = 1; n++; } }));
    return n;
  };

  /* ---------- 碰撞 ---------- */
  G.cols = [];
  G.col = (x1, z1, x2, z2) => G.cols.push([Math.min(x1, x2), Math.min(z1, z2), Math.max(x1, x2), Math.max(z1, z2)]);

  G.toast = (msg, ms = 2600, sub) => { const el = document.getElementById('toast'); el.textContent = msg; el.classList.toggle('song', !!sub); if (sub) { const s = document.createElement('small'); s.textContent = sub; el.appendChild(s); } el.classList.add('on'); clearTimeout(G.toast.t); G.toast.t = setTimeout(() => el.classList.remove('on'), ms); };
  G.wp = o => o.getWorldPosition(new T.Vector3()).toArray();
})();
