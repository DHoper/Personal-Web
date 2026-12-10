/* Koros Studio 3D — 真正的書：封面、書背、頁塊，一頁一頁翻
   書的座標：x 從書背(0) 到書口(w)；y 是厚度（往上）；z 沿著書背，置中（頭在 -z）。
   平放在桌上時封面朝 +y。                                                */

/* ================= 12-09 書皮：布面／皮面／平裝 =================
   使用者：「書本你啥時要處理？我看仍很糟糕」→ 照真的書做：
   - 精裝：圓書背（圓弧，跟書槽交界有一道折角）、書背旁的溝（書槽）、書板比書頁大 2～3mm（飄口）、書頭布、書背是空心的殼（頭尾看得到暗的月牙）
   - 皮面書背的橫筋是真的幾何（凸 1.3mm）；燙金、壓痕、磨白畫在畫布上（遮罩畫布：G＝粗糙度、B＝金屬度）
   - 布面／皮面的紋理用美術給的可平鋪灰階圖（a/book-cloth、book-leather，含法線），乘上書的顏色；每本書紋理位置錯開、一半轉 90°
   - 書口三面用 a/book-pages（V＝厚度方向的一張張紙）；紙色依書的新舊分 4 種
   - 紋理一律照「公尺」取樣（幾何多一組 uvm），切線方向也照 uvm 算
   - 顏色：r128 的 material.color 不做 sRGB→線性，畫布貼圖會 → 同一個顏色一律先轉線性，書背、書槽、封底、書板邊才會同色
   - 書架上立著的書：頂端 15% 和底部 5mm 調暗（假的遮蔽；opts.ao）
   12-09 晚 審查後：燙金不再全靠反射（金屬度約 .45、顏色亮一點、每本略不同）、磨損縮到 1～5mm 且三分之一的書幾乎全新、
   紋理強度降一半、封面改素面（只有書桌那疊有小標籤或一行小燙金字）、書背樣式依書名變化。 */
(() => {
  const T = THREE;
  const AN = () => (G.R && G.R.capabilities ? G.R.capabilities.getMaxAnisotropy() : 8);
  const mkTex = (src, srgb) => { const t = new T.Texture(src); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = AN(); if (srgb) t.encoding = T.sRGBEncoding; t.needsUpdate = true; return t; };
  const okImg = n => { const im = G.IMG && G.IMG[n]; return im && im.width > 8 ? im : null; };
  const linC = c => new T.Color(c).convertSRGBToLinear();
  G.bookLinColor = linC;

  // 灰階細節圖：取樣後轉線性、除以平均值 → 平均亮度維持材質顏色，只多出紋理
  const skins = {};
  G.bookSkin = kind => {
    if (kind in skins) return skins[kind];
    const im = okImg(`book-${kind}.webp`), imN = okImg(`book-${kind}-n.webp`);
    if (!im || !imN) return (skins[kind] = null);
    let avg = .4;
    try { const c = G.canvas(64, 64, g => g.drawImage(im, 0, 0, 64, 64)), d = c.getContext('2d').getImageData(0, 0, 64, 64).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += Math.pow(d[i] / 255, 2.2); avg = Math.max(.02, s / (d.length / 4)); } catch (e) { }
    return (skins[kind] = { d: mkTex(im), n: mkTex(imN), avg, size: /leather|calf|morocco|aged/.test(kind) ? .06 : .05 });   // 一張圖：布 5cm、皮 6cm
  };

  /* ---- 材質：在標準材質上加「用 uvm（公尺）取樣」的細節圖與法線圖 ---- */
  const NRMF = T.ShaderChunk.normal_fragment_maps.split('texture2D( normalMap, vUv )').join('texture2D( normalMap, vUvm * bkS )');
  // 法線圖的切線方向也照 uvm 算：r128 用 dFdx(vUv) 求切線，書背 u 走 25cm、v 只走 3cm → 長邊方向的起伏會被壓掉好幾倍
  const NRMP = T.ShaderChunk.normalmap_pars_fragment.split('vUv.st').join('vUvm.st');
  const MAPF = `#ifdef USE_MAP
  #ifdef BK_MAP
    vec4 texelColor = texture2D( map, vUvm * bkS );
  #else
    vec4 texelColor = texture2D( map, vUv );
  #endif
  texelColor = mapTexelToLinear( texelColor );
  diffuseColor *= texelColor;
#endif
#ifdef BK_DET
  diffuseColor.rgb *= mix( 1.0, pow( texture2D( bkDet, vUvm * bkS ).r, 2.2 ) / bkAvg, bkAmt );
#endif
#ifdef BK_AO
  diffuseColor.rgb *= mix( 1.0, 0.7, smoothstep( 0.7, 1.0, vBkZ ) ) * mix( 0.85, 1.0, smoothstep( 0.0, 0.005, vBkD ) );
#endif`;
  function bkPatch(sh) {   // 共用同一個函式 → 同一組 shader 程式；uniform 各材質自己一份
    Object.assign(sh.uniforms, this.userData.bk);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 uvm;\nvarying vec2 vUvm;\nuniform float bkH;\nvarying float vBkZ;\nvarying float vBkD;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\n\tvUvm = uvm;\n\tvBkZ = position.z / bkH;\n\tvBkD = position.z + bkH;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vUvm;\nvarying float vBkZ;\nvarying float vBkD;\nuniform vec2 bkS;\nuniform sampler2D bkDet;\nuniform float bkAvg;\nuniform float bkAmt;')
      .replace('#include <normalmap_pars_fragment>', NRMP).replace('#include <map_fragment>', MAPF).replace('#include <normal_fragment_maps>', NRMF);
  }
  // o: { color（sRGB 字串／數字）, rough, map, mask（G＝粗糙、B＝金屬）, skin, amt, ns, pages:[每張圖幾公尺(U), (V)], ao（書高的一半；立在書架上的書才給） }
  G.bookMat = o => {
    const m = new T.MeshStandardMaterial({ color: o.color != null ? linC(o.color) : 0xffffff, roughness: o.mask ? 1 : (o.rough ?? .8), metalness: o.mask ? 1 : 0 });
    if (o.map) m.map = o.map;
    if (o.mask) m.roughnessMap = m.metalnessMap = o.mask;
    let S = [1, 1], det = null, avg = 1, amt = 0, nrm = null, pg = false;
    if (o.pages) { const P = G.bookPagesTex(); if (P) { m.map = P.t; S = [1 / o.pages[0], 1 / o.pages[1]]; pg = true; } }
    else if (o.skin) { nrm = o.skin.n; det = o.skin.d; avg = o.skin.avg; amt = o.amt ?? 1; S = [1 / o.skin.size, 1 / o.skin.size]; }
    if (nrm) { m.normalMap = nrm; const ns = o.ns ?? 1; m.normalScale.set(ns, ns); }
    if (!pg && !nrm && !(det && amt > 0) && !o.ao) return m;
    m.defines = Object.assign({}, m.defines, pg ? { BK_MAP: '' } : {}, det && amt > 0 ? { BK_DET: '' } : {}, o.ao ? { BK_AO: '' } : {});
    m.userData.bk = { bkS: { value: new T.Vector2(S[0], S[1]) }, bkDet: { value: det }, bkAvg: { value: avg }, bkAmt: { value: amt }, bkH: { value: o.ao || 1 } };
    m.onBeforeCompile = bkPatch;
    return m;
  };
  let pagesT;
  G.bookPagesTex = () => {   // 書口的法線圖幾乎是平的（548 bytes）→ 不用，省一次取樣
    if (pagesT !== undefined) return pagesT;
    const im = okImg('book-pages.webp');
    return (pagesT = im ? { t: mkTex(im, true) } : null);
  };
  const pagesM = {};
  G.bookPagesMat = (tint, ao) => {   // 書口（一張張紙的邊）；一種紙色共用一個材質（書架上立著的書各自一份，因為要調暗頂端）
    const k = tint || 'w';
    if (!ao && pagesM[k]) return pagesM[k];
    const m = G.bookPagesTex() ? G.bookMat({ color: tint || 0xffffff, rough: .95, pages: [.12, .0256], ao }) : G.M(linC(tint || 0xe8dcc2), { roughness: 1 });
    if (!ao) pagesM[k] = m;
    return m;
  };

  /* ---- 幾何：方塊（每面的 uv 乘上那一面的實際大小 → uvm）、合併（同材質併成一個 group）、圓書背 ---- */
  G.bookBox = (w, h, d, x, y, z, slots) => {
    const g = new T.BoxGeometry(w, h, d); g.translate(x, y, z);
    const uv = g.attributes.uv, um = new Float32Array(uv.count * 2), F = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let i = 0; i < uv.count; i++) { const f = F[(i / 4) | 0]; um[i * 2] = uv.getX(i) * f[0]; um[i * 2 + 1] = uv.getY(i) * f[1]; }
    g.setAttribute('uvm', new T.BufferAttribute(um, 2)); g.userData.slots = slots ?? 0; return g;
  };
  // 每本書的紋理位置錯開（s＝[位移 u, 位移 v, 轉 90°]），相鄰的書背布紋才不會排排站
  G.bookUvShift = (g, s) => {
    if (!s) return g;
    const a = g.attributes.uvm;
    for (let i = 0; i < a.count; i++) { let u = a.getX(i), v = a.getY(i); if (s[2]) { const t = u; u = v; v = -t; } a.setXY(i, u + s[0], v + s[1]); }
    a.needsUpdate = true; return g;
  };
  G.bookMerge = parts => {
    const bk = {};
    parts.forEach(g => {
      const idx = g.index ? g.index.array : null, A = g.attributes, P = A.position, N = A.normal, U = A.uv, Um = A.uvm;
      const grs = g.groups.length ? g.groups : [{ start: 0, count: idx ? idx.length : P.count, materialIndex: 0 }];
      grs.forEach(gr => {
        const sl = Array.isArray(g.userData.slots) ? g.userData.slots[gr.materialIndex] : g.userData.slots;
        const b = bk[sl] || (bk[sl] = { p: [], n: [], u: [], m: [] });
        for (let k = gr.start; k < gr.start + gr.count; k++) { const i = idx ? idx[k] : k; b.p.push(P.getX(i), P.getY(i), P.getZ(i)); b.n.push(N.getX(i), N.getY(i), N.getZ(i)); b.u.push(U.getX(i), U.getY(i)); b.m.push(Um.getX(i), Um.getY(i)); }
      });
      g.dispose();
    });
    const out = new T.BufferGeometry(), p = [], n = [], u = [], m = []; let st = 0;
    Object.keys(bk).map(Number).sort((a, b) => a - b).forEach(sl => { const b = bk[sl]; for (let i = 0; i < b.p.length; i++) p.push(b.p[i]); for (let i = 0; i < b.n.length; i++) n.push(b.n[i]); for (let i = 0; i < b.u.length; i++) { u.push(b.u[i]); m.push(b.m[i]); } out.addGroup(st, b.p.length / 3, sl); st += b.p.length / 3; });
    out.setAttribute('position', new T.Float32BufferAttribute(p, 3)); out.setAttribute('normal', new T.Float32BufferAttribute(n, 3));
    out.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); out.setAttribute('uvm', new T.Float32BufferAttribute(m, 2));
    return out;
  };
  // 圓書背：圓弧斷面（從封底 y=0 繞到封面 y=th，往 -x 鼓出 bulge；不是半橢圓 → 跟書槽交界有一道折角），長 h
  // 槽：side＝外面（書背畫布）；cap＝殼的頭尾斷面與內側平面；opt.hol＝殼裡面的空心（頭尾看得到的暗月牙）
  // opt.bands＝皮面橫筋的 z 位置（凸 1.3mm、寬 3.6mm，兩端收到 0）
  // uv：u 沿 +z（書長），v 沿弧長（0＝封底那側、1＝封面那側）
  G.bookSpineGeo = (th, h, bulge, side, cap, opt = {}) => {
    const N = 14, c2 = th / 2, s = Math.max(1e-4, bulge), R = (c2 * c2 + s * s) / (2 * s), al = Math.asin(Math.min(1, c2 / R)), xc = R - s;
    const pts = [], nr = [], L = [0];
    for (let i = 0; i <= N; i++) { const a = -al + 2 * al * i / N; pts.push([xc - R * Math.cos(a), c2 + R * Math.sin(a)]); nr.push([-Math.cos(a), Math.sin(a)]); }
    pts[0] = [0, 0]; pts[N] = [0, th];
    for (let i = 1; i <= N; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const arc = L[N], z0 = -h / 2, z1 = h / 2;
    const S = { p: [], n: [], u: [], m: [] }, C = { p: [], n: [], u: [], m: [] }, H = { p: [], n: [], u: [], m: [] };
    const vs = (B, x, y, z, nx, ny, nz, u, v, mu, mv) => { B.p.push(x, y, z); B.n.push(nx, ny, nz); B.u.push(u, v); B.m.push(mu, mv); };
    const strip = (P, za, zb) => { for (let i = 0; i < N; i++) {   // 沿弧的一圈外皮（za→zb）
      const V = (j, z) => vs(S, P[j][0], P[j][1], z, nr[j][0], nr[j][1], 0, (z - z0) / h, L[j] / arc, z - z0, L[j]);
      V(i, za); V(i, zb); V(i + 1, za); V(i, zb); V(i + 1, zb); V(i + 1, za);
    } };
    strip(pts, z0, z1);
    (opt.bands || []).forEach(zc => {   // 皮面的橫筋
      const bw = .0018, pr = .0013, za = Math.max(z0, zc - bw), zb = Math.min(z1, zc + bw);
      const up = pts.map((q, i) => { const k = pr * Math.sqrt(Math.sin(Math.PI * i / N)); return [q[0] + nr[i][0] * k, q[1] + nr[i][1] * k]; });
      strip(up, za, zb);
      [[zb, 1], [za, -1]].forEach(([z, sg]) => { for (let i = 0; i < N; i++) {
        const W = (q, j) => vs(S, q[j][0], q[j][1], z, 0, 0, sg, (z - z0) / h, L[j] / arc, q[j][0], q[j][1]);
        const tri = sg > 0 ? [[pts, i], [pts, i + 1], [up, i], [up, i], [pts, i + 1], [up, i + 1]] : [[pts, i], [up, i], [pts, i + 1], [up, i], [up, i + 1], [pts, i + 1]];
        tri.forEach(([q, j]) => W(q, j));
      } });
    });
    // 頭尾斷面：外面一圈 1mm 的殼（cap），裡面是空的（hol，暗色）
    const shell = Math.min(.001, s * .6, c2 * .3), ip = pts.map((q, i) => [Math.min(0, q[0] - nr[i][0] * shell), q[1] - nr[i][1] * shell]), c = [0, c2];
    const HB = opt.hol != null ? H : C;
    [[z1, 1], [z0, -1]].forEach(([z, sg]) => { for (let i = 0; i < N; i++) {
      const ao = pts[i], bo = pts[i + 1], ai = ip[i], bi = ip[i + 1];
      const ring = sg > 0 ? [ao, ai, bi, ao, bi, bo] : [ao, bi, ai, ao, bo, bi], fan = sg > 0 ? [c, bi, ai] : [c, ai, bi];
      ring.forEach(t => vs(C, t[0], t[1], z, 0, 0, sg, t[0] / .05, t[1] / .05, t[0], t[1]));
      fan.forEach(t => vs(HB, t[0], t[1], z, 0, 0, sg, t[0] / .05, t[1] / .05, t[0], t[1]));
    } });
    // 內側平面（打開時朝上，在書溝裡）；uv 不能全一樣，不然法線圖的切線算出 NaN
    [[0, 0, z0], [0, th, z0], [0, 0, z1], [0, th, z0], [0, th, z1], [0, 0, z1]].forEach(([x, y, z]) => vs(C, x, y, z, 1, 0, 0, (z - z0) / h, y / th, z - z0, y));
    const g = new T.BufferGeometry(), all = k => S[k].concat(C[k], H[k]);
    g.setAttribute('position', new T.Float32BufferAttribute(all('p'), 3)); g.setAttribute('normal', new T.Float32BufferAttribute(all('n'), 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(all('u'), 2)); g.setAttribute('uvm', new T.Float32BufferAttribute(all('m'), 2));
    const ns = S.p.length / 3, nc = C.p.length / 3, nh = H.p.length / 3;
    g.addGroup(0, ns, side); g.addGroup(ns, nc, cap); if (nh) g.addGroup(ns + nc, nh, opt.hol);
    return g;
  };
  // 圓書背的弧長（畫布比例用）
  const arcLen = (th, s) => { if (s <= 0) return th; const c2 = th / 2, R = (c2 * c2 + s * s) / (2 * s); return 2 * R * Math.asin(Math.min(1, c2 / R)); };

  /* ---- 書皮畫布：封面、書背（燙金在 mask 畫布：B＝金屬、G＝粗糙；材質本身 roughness＝1） ---- */
  const RGB = s => { if (typeof s === 'number') return [(s >> 16) & 255, (s >> 8) & 255, s & 255]; if (s[0] === '#') { const n = parseInt(s.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; } return (s.match(/\d+/g) || [128, 128, 128]).slice(0, 3).map(Number); };
  const mix = (a, b, t) => { const A = RGB(a), B = RGB(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',')})`; };
  const lum = c => RGB(c).reduce((a, b) => a + b);
  const rng = seed => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const hashStr = s => { let x = 2166136261; for (const ch of String(s)) x = Math.imul(x ^ ch.charCodeAt(0), 16777619) >>> 0; return x; };
  G.bookHash = hashStr;
  const GILT_M = 'rgb(0,92,118)', LABEL_M = 'rgb(0,240,0)';   // 燙金：粗糙 .36、金屬 .46（金屬度太高在暗房間會變黑）
  const gm = v => `rgb(0,${Math.round(Math.min(1, v) * 255)},0)`;
  const CJK = /[⺀-鿿豈-﫿　-〿＀-￯・]/;
  // 布或皮的底：微微斑駁
  const mottle = (g, w, h, r, k) => { for (let i = 0; i < 14; i++) { const x = r() * w, y = r() * h, rad = (.15 + r() * .35) * Math.max(w, h), gr = g.createRadialGradient(x, y, 0, x, y, rad), dk = r() < .5; gr.addColorStop(0, dk ? `rgba(0,0,0,${.04 * k})` : `rgba(255,245,225,${.035 * k})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); } };
  // 磨白：sides＝[上, 右, 下, 左] 的磨損倍數；ppx／ppy＝每公尺幾個像素。邊 1～1.5mm、斷斷續續；角 3～5mm
  const rubEdges = (g, w, h, r, k, sides, ppx, ppy) => {
    if (k < .05) return;
    const col = a => `rgba(236,226,204,${a})`;
    for (let s = 0; s < 4; s++) {
      const ks = k * sides[s]; if (ks < .03) continue;
      const hz = s === 0 || s === 2, len = hz ? w : h, pp = hz ? ppx : ppy, dp = (hz ? ppy : ppx) * .0013;
      for (let t = 0; t < len;) {
        const sl = Math.max(2, pp * .003 * (.4 + r() * 2.2));
        if (r() < .2 + .5 * ks) { const d = Math.max(1, dp * (.4 + r() * .9)); g.fillStyle = col((.1 + r() * .2) * ks); if (s === 0) g.fillRect(t, 0, sl, d); else if (s === 2) g.fillRect(t, h - d, sl, d); else if (s === 1) g.fillRect(w - d, t, d, sl); else g.fillRect(0, t, d, sl); }
        t += sl;
      }
    }
    [[0, 0, 0, 3], [w, 0, 0, 1], [w, h, 2, 1], [0, h, 2, 3]].forEach(([x, y, a, b]) => {
      const kc = k * Math.min(sides[a], sides[b]); if (kc < .05) return;
      const rx = (.003 + r() * .002) * ppx, ry = (.003 + r() * .002) * ppy;
      g.save(); g.translate(x, y); g.scale(1, ry / rx); const gr = g.createRadialGradient(0, 0, 0, 0, 0, rx); gr.addColorStop(0, col(.5 * kc)); gr.addColorStop(.45, col(.16 * kc)); gr.addColorStop(1, col(0)); g.fillStyle = gr; g.fillRect(-rx, -rx, rx * 2, rx * 2); g.restore();
    });
    for (let i = 0; i < 50 * k; i++) {   // 磨出來的小白點，貼著邊
      const s = (r() * 4) | 0; if (r() > sides[s]) continue; const t = r(), d = Math.pow(r(), 2.5) * .002 * (s % 2 ? ppx : ppy);
      const x = s === 1 ? w - d : s === 3 ? d : t * w, y = s === 0 ? d : s === 2 ? h - d : t * h;
      g.fillStyle = col(.15 + r() * .25); g.fillRect(x, y, 1 + r() * 1.5, 1 + r() * 1.5);
    }
  };
  // 直排（書立著時）：畫布 x 往右＝書往上，所以從畫布右邊往左排；中文字直立、英數整段轉 90° 由上往下讀
  // 12-10（b7 回報「Gödel, Escher, Bach」直排變成 G◦◦del ‚Escher）：原本只認 A–Z，ö、逗號被當成中文一個字一個字直立排 → 拉丁字母（含變音）、數字、半形標點整段一起轉
  const vRuns = s => String(s).normalize('NFC').match(/[\p{Script=Latin}\p{M}\p{N}\s.,:;'’!?&()#+\/\-_]+|./gu) || [];
  const vUp = t => !/[\p{Script=Latin}\p{N}]/u.test(t);   // 直立排的字（中日文、全形符號）；其餘整段轉 90°
  const vMeasure = (g, s, size, font) => { g.font = `${font.w} ${size}px ${font.f}`; return vRuns(s).reduce((a, t) => a + (vUp(t) ? size * 1.04 : g.measureText(t.trim()).width + size * .22), 0); };
  const vText = (g, s, xTop, cy, size, font) => {
    g.font = `${font.w} ${size}px ${font.f}`; g.textBaseline = 'middle'; let x = xTop;
    vRuns(s).forEach(t => {
      if (vUp(t)) { g.save(); g.translate(x - size * .52, cy); g.rotate(Math.PI / 2); g.textAlign = 'center'; g.fillText(t, 0, 0); g.restore(); x -= size * 1.04; }
      else { const tt = t.trim(), tw = g.measureText(tt).width; g.save(); g.translate(x - size * .11, cy); g.rotate(Math.PI); g.textAlign = 'left'; g.fillText(tt, 0, 0); g.restore(); x -= tw + size * .22; }
    });
    return x;
  };
  // 把書名斷成 n 行（只在空白處斷）：試所有斷點，取最長那行最短的；字數不夠斷就回 null
  const splitLines = (s, n) => { const w = String(s).split(/\s+/); if (w.length < n) return null; let best = null, bl = 1e9;
    const go = (i, acc) => { if (acc.length === n - 1) { const ls = [...acc, w.slice(i).join(' ')], m = Math.max(...ls.map(l => l.length)); if (m < bl) { bl = m; best = ls; } return; }
      for (let j = i + 1; j <= w.length - (n - 1 - acc.length); j++) go(j, [...acc, w.slice(i, j).join(' ')]); };
    go(0, []); return best; };
  const fitFont = (g, s, maxLen, size, font, vertical) => { for (let k = 0; k < 14; k++) { const L = vertical ? vMeasure(g, s, size, font) : (g.font = `${font.w} ${size}px ${font.f}`, g.measureText(s).width); if (L <= maxLen) break; size *= .9; } return size; };
  // 壓痕：燙金／盲壓的字周圍一圈 1px 微暗（真的燙金是壓凹進去的，不畫投影）
  const deboss = (g, mask, draw) => { if (!mask) { const f = g.fillStyle; g.fillStyle = 'rgba(0,0,0,.2)'; [[1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]].forEach(([dx, dy]) => { g.save(); g.translate(dx, dy); draw(); g.restore(); }); g.fillStyle = f; } draw(); };

  // 封面（只畫書板那一塊；左＝書背那側，上＝書頭）。真的精裝封面多半是素面：最多一道壓印框、一個小壓印標誌
  function drawCover(g, w, h, o, mask) {
    const r = rng(o.seed), K = o.kind, px = w / o.bw, py = h / o.h, serif = { w: 700, f: G.FONT.serif };
    g.fillStyle = mask ? o.baseM : o.color; g.fillRect(0, 0, w, h);
    if (K === 'paper' && o.note) {   // 工作筆記：素面，書背那側包過來一段布膠帶，左上角手寫書名
      if (mask) return;
      g.fillStyle = o.accent || '#8a7f6a'; g.fillRect(0, h * .05, .014 * px, h * .12);
      if (o.title) { g.fillStyle = '#2b2620'; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; const f = { w: 400, f: G.FONT.hand }, s = fitFont(g, o.title, w * .6, .009 * py, f, 0); g.font = `400 ${s}px ${f.f}`; g.fillText(o.title, .03 * px, h * .12); }
      mottle(g, w, h, r, .4); rubEdges(g, w, h, r, o.wearK, [1, 1, 1, .3], px, py);
      return;
    }
    if (K === 'paper') {   // 平裝：印刷的封面（0＝上方色帶、1＝中段細色帶、2＝大色塊），書名、作者、出版社記號
      if (mask) return;
      const acc = o.accent || '#8a3a2a', Ly = o.layout; let ink = lum(o.color) < 300 ? '#f1ead8' : '#26221d', ty = h * .5;
      if (Ly === 2) { g.fillStyle = acc; g.fillRect(w * .07, h * .07, w * .86, h * .58); ink = lum(acc) < 300 ? '#f4eee0' : '#221e1a'; ty = h * .36; }
      else if (Ly === 1) { g.fillStyle = acc; g.fillRect(0, h * .5, w, h * .05); ty = h * .34; }
      else { g.fillStyle = acc; g.fillRect(0, h * .08, w, h * .25); g.fillStyle = mix(acc, '#000', .25); g.fillRect(0, h * .33, w, 2); }
      g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = ink;
      const ts = fitFont(g, o.title, w * .8, w * .12, { w: 900, f: G.FONT.serif }, 0); g.font = `900 ${ts}px ${G.FONT.serif}`; g.fillText(o.title, w / 2, ty);
      if (o.en) { g.font = `500 ${w * .042}px ${G.FONT.sans}`; g.fillText(String(o.en).toUpperCase().split('').join(' '), w / 2, ty + ts * .9); }
      g.fillStyle = Ly === 2 ? (lum(o.color) < 300 ? '#f1ead8' : '#26221d') : ink; g.font = `500 ${w * .045}px ${G.FONT.sans}`; g.fillText(o.author, w / 2, h * .82);
      const lx = w * .5, ly = h * .92, lr = w * .025;
      if (o.logo) g.fillRect(lx - lr, ly - lr, lr * 2, lr * 2); else { g.beginPath(); g.arc(lx, ly, lr, 0, 7); g.fill(); }
      const sx = .006 * px; g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(sx, 0, 1, h); g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(sx + 1, 0, 1, h);   // 離書背 6mm 的封面壓線
      mottle(g, w, h, r, .3); rubEdges(g, w, h, r, o.wearK * .8, [1, 1, 1, .3], px, py);
      return;
    }
    if (!mask) mottle(g, w, h, r, K === 'leather' ? 1 : .7);
    const ins = (K === 'leather' ? .007 : .006) * px;
    if (K === 'leather') {   // 皮面：一道細的燙金（或盲壓）線
      g.strokeStyle = mask ? (o.blindFrame ? o.blindM : GILT_M) : (o.blindFrame ? mix(o.color, '#000', .3) : o.gilt); g.lineWidth = Math.max(2, .0006 * px); g.strokeRect(ins, ins, w - ins * 2, h - ins * 2);
    } else if (o.coverFrame) {   // 布面：一道盲壓框
      g.strokeStyle = mask ? o.blindM : mix(o.color, '#000', .2); g.lineWidth = Math.max(2, .0008 * px); g.strokeRect(ins, ins, w - ins * 2, h - ins * 2);
      if (!mask) { g.strokeStyle = mix(o.color, '#fff', .05); g.lineWidth = 1; g.strokeRect(ins + 2, ins + 2, w - ins * 2, h - ins * 2); }
    }
    if (o.coverTitle && o.title) {
      g.textAlign = 'center'; g.textBaseline = 'middle';
      if (K === 'leather') {   // 一行小燙金字
        g.fillStyle = mask ? GILT_M : o.gilt; const s = fitFont(g, o.title, w * .6, .008 * py, serif, 0); g.font = `700 ${s}px ${serif.f}`;
        deboss(g, mask, () => g.fillText(o.title, w / 2, h * .3));
      } else {   // 布面：一張小紙標籤（約 6×3cm），黑字印刷
        const lw = Math.min(w * .55, .06 * px), lh = .03 * py, lx = (w - lw) / 2, ly = h * .28 - lh / 2;
        g.fillStyle = mask ? LABEL_M : '#ebe3cf'; g.fillRect(lx, ly, lw, lh);
        if (!mask) {
          g.fillStyle = 'rgba(120,90,40,.07)'; g.fillRect(lx, ly, lw, lh); g.strokeStyle = '#6a5a48'; g.lineWidth = 1; g.strokeRect(lx + 4, ly + 4, lw - 8, lh - 8);
          g.fillStyle = '#2a241e'; const s = fitFont(g, o.title, lw * .82, lh * .4, serif, 0); g.font = `700 ${s}px ${serif.f}`; g.fillText(o.title, w / 2, ly + lh / 2 + 1);
        }
      }
    } else if (o.emblem) {   // 小小的盲壓標誌
      const er = .006 * px; g.strokeStyle = mask ? o.blindM : mix(o.color, '#000', .22); g.lineWidth = Math.max(1.5, .0005 * px);
      g.beginPath(); g.arc(w / 2, h * .5, er, 0, 7); g.stroke(); g.beginPath(); g.arc(w / 2, h * .5, er * .55, 0, 7); g.stroke();
    }
    if (!mask) rubEdges(g, w, h, r, o.wearK, [1, 1, 1, .15], px, py);   // 書背那側（左）不太會磨
  }

  // 書背：stand＝立在書架上（畫布 x＝由下往上、y＝由左往右），flat＝平放（畫布照常讀，左右＝書長）
  function drawSpine(g, w, h, o, mask) {
    const r = rng(o.seed + 7), K = o.kind, stand = o.spine === 'stand', serif = { w: 700, f: G.FONT.serif }, L = w, px = w / o.h, py = h / o.arc;
    const hp = f => (stand ? 1 - f : f) * L;   // f＝離書頭的比例 → 畫布 x
    const spText = (s, cx, size, font, cy = h / 2 + 1) => { if (stand) vText(g, s, cx + vMeasure(g, s, size, font) / 2, cy, size, font); else { g.font = `${font.w} ${size}px ${font.f}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, cx, cy); } };
    g.fillStyle = mask ? o.baseM : (K === 'paper' ? o.color : mix(o.color, '#cfc5b0', .05)); g.fillRect(0, 0, w, h);   // 書背曬到光，比封面淡一點
    if (K === 'paper' && o.note) {   // 工作筆記：素色書背、書頭附近一段布膠帶（顏色＝對應便條的圖釘）、手寫書名
      if (mask) return;
      const a = Math.min(hp(.05), hp(.17)), b = Math.max(hp(.05), hp(.17));
      g.fillStyle = o.accent || '#8a7f6a'; g.fillRect(a, 0, b - a, h);
      g.fillStyle = 'rgba(255,255,255,.07)'; for (let x = a; x < b; x += 3) g.fillRect(x, 0, 1, h);
      g.fillStyle = 'rgba(0,0,0,.08)'; for (let y = 0; y < h; y += 3) g.fillRect(a, y, b - a, 1);
      g.fillStyle = '#2b2620'; const font = { w: 400, f: G.FONT.hand }, size = fitFont(g, o.title, L * .6, h * .5, font, stand); spText(o.title, hp(.55), size, font);
      rubEdges(g, w, h, r, o.wearK * .7, [.3, 1, .3, 1], px, py);
      return;
    }
    if (K === 'paper') {   // 平裝：書名、作者、出版社記號；色帶在書頭、中段或整條
      if (mask) return;
      const acc = o.accent || '#8a3a2a', Ly = o.layout; let ink = lum(o.color) < 300 ? '#efe6d2' : '#26221d';
      if (Ly === 2) { g.fillStyle = acc; g.fillRect(0, 0, w, h); ink = lum(acc) < 300 ? '#f4eee0' : '#221e1a'; }
      else { const [f0, f1] = Ly ? [.6, .66] : [0, .08]; g.fillStyle = acc; g.fillRect(Math.min(hp(f0), hp(f1)), 0, Math.abs(hp(f1) - hp(f0)), h); }
      g.fillStyle = ink;
      const font = { w: 700, f: G.FONT.sans }, size = fitFont(g, o.title, L * .46, h * .46, font, stand); spText(o.title, hp(.34), size, font);
      const fa = { w: 400, f: G.FONT.sans }, sa = fitFont(g, o.author, L * .16, h * .26, fa, stand); spText(o.author, hp(.8), sa, fa);
      if (o.logo) g.fillRect(hp(.93) - h * .12, h / 2 - h * .12, h * .24, h * .24); else { g.beginPath(); g.arc(hp(.93), h / 2, h * .13, 0, 7); g.fill(); }
      for (let i = 0; i < o.creases; i++) {   // 看過的平裝書背：幾道淡色縱向折痕
        const y = h * (.2 + r() * .6), a = r() * L * .3, b = a + L * (.3 + r() * .6);
        g.strokeStyle = `rgba(250,246,236,${.18 + r() * .14})`; g.lineWidth = 1; g.beginPath(); g.moveTo(a, y);
        for (let x = a; x < b; x += 12) g.lineTo(x, y + (r() - .5) * 1.6); g.stroke();
      }
      rubEdges(g, w, h, r, o.wearK * .7, [.3, 1, .3, 1], px, py);
      return;
    }
    if (!mask) mottle(g, w, h, r, K === 'leather' ? .8 : .5);
    const gilt = mask ? GILT_M : o.gilt, gl = Math.max(1.5, .00045 * px);
    if (K === 'leather') {   // 皮面：橫筋（幾何）兩旁各一條燙金細線、書名標籤（有的再多一塊冊數標籤）、其餘格子一個小花飾
      const F = o.F, bwp = .0018 * px;
      g.fillStyle = gilt; F.forEach(f => { const x = hp(f); [-1, 1].forEach(sg => g.fillRect(x + sg * (bwp + .001 * px) - gl / 2, h * .04, gl, h * .92)); });
      const lab = (fa, fb, col, txt, sz) => {
        let a = Math.min(hp(fa), hp(fb)) + bwp + .0025 * px, b = Math.max(hp(fa), hp(fb)) - bwp - .0025 * px; const mx = .075 * px;
        if (b - a > mx) { const c = (a + b) / 2; a = c - mx / 2; b = c + mx / 2; }
        g.fillStyle = mask ? o.labM : col; g.fillRect(a, h * .1, b - a, h * .8);
        g.strokeStyle = gilt; g.lineWidth = gl; g.strokeRect(a + gl * 2.5, h * .16, b - a - gl * 5, h * .68);
        // 12-10（b7 回報「The Design of Everyday Th」被擠成極小一行還截斷）：長書名在標籤裡斷成兩三行（真的皮面書也是這樣），每行字反而比較大
        const maxL = (b - a) * .82; let lines = [txt], size = fitFont(g, txt, maxL, h * sz, serif, stand);
        if (size < h * sz * .6) for (const n of [2, 3]) {
          const ls = splitLines(txt, n); if (!ls) break;
          const s2 = Math.min(...ls.map(l => fitFont(g, l, maxL, Math.min(h * sz, h * .6 / n / 1.12), serif, stand)));
          if (s2 > size * 1.08) { size = s2; lines = ls; }
        }
        const dir = stand ? -1 : 1;   // 直排時字的「上」朝畫布 +y，下一行在 -y；平放照常往下
        g.fillStyle = gilt; deboss(g, mask, () => lines.forEach((l, i) => spText(l, (a + b) / 2, size, serif, h / 2 + 1 + dir * (i - (lines.length - 1) / 2) * size * 1.12)));
      };
      lab(F[0], F[1], o.label, o.title, .42);
      const two = F.length >= 5 && o.label2;
      if (two) lab(F[1], F[2], o.label2, o.vol, .32);
      if (o.ornate) for (let i = two ? 2 : 1; i < F.length - 1; i++) { const x = (hp(F[i]) + hp(F[i + 1])) / 2, d = h * .08; g.fillStyle = gilt; g.save(); g.translate(x, h / 2); g.rotate(Math.PI / 4); g.fillRect(-d / 2, -d / 2, d, d); g.restore(); }
      if (!mask) rubEdges(g, w, h, r, o.wearK, [.35, 1, .35, 1], px, py);   // 左右＝書頭書尾（最常磨），上下＝書槽邊
      return;
    }
    // 布面：gilt＝燙金書名＋頭尾細線；ink＝印刷色塊＋油墨字；label＝貼紙標籤
    const cs = o.cs;
    if (cs === 'gilt') {
      g.fillStyle = gilt; const rl = [[], [.05], [.045, .062]][o.rules];
      rl.forEach(f => [f, 1 - f].forEach(ff => g.fillRect(hp(ff) - gl / 2, h * .06, gl, h * .88)));
      const size = fitFont(g, o.title, L * .46, h * .44, serif, stand);
      deboss(g, mask, () => spText(o.title, hp(.33), size, serif));
      if (o.sub && stand) { const fs = { w: 500, f: G.FONT.serif }, s2 = fitFont(g, o.sub, L * .14, h * .24, fs, 1); deboss(g, mask, () => spText(o.sub, hp(.86), s2, fs)); }
      else { g.beginPath(); g.arc(hp(.88), h / 2, h * .08, 0, 7); g.fill(); }
    } else if (cs === 'ink') {
      if (!mask) { g.fillStyle = o.band; g.fillRect(Math.min(hp(.08), hp(.2)), 0, Math.abs(hp(.2) - hp(.08)), h); }
      g.fillStyle = mask ? o.blindM : o.ink; const font = { w: 700, f: G.FONT.serif }, size = fitFont(g, o.title, L * .44, h * .44, font, stand);
      spText(o.title, hp(.46), size, font);
      if (!mask) { g.fillStyle = o.ink; const fs = { w: 600, f: G.FONT.sans }; spText(o.author.split(' ').pop().toUpperCase(), hp(.9), fitFont(g, o.author.split(' ').pop().toUpperCase(), L * .12, h * .22, fs, stand), fs); }
    } else {   // 貼紙標籤
      const a = Math.min(hp(.12), hp(.42)), b = Math.max(hp(.12), hp(.42));
      g.fillStyle = mask ? LABEL_M : '#e9e0ca'; g.fillRect(a, h * .12, b - a, h * .76);
      if (!mask) {
        g.fillStyle = 'rgba(120,90,40,.08)'; g.fillRect(a, h * .12, b - a, h * .76); g.strokeStyle = '#5d4e3e'; g.lineWidth = 1; g.strokeRect(a + 4, h * .2, b - a - 8, h * .6);
        g.fillStyle = '#25201b'; const size = fitFont(g, o.title, (b - a) * .84, h * .4, serif, stand); spText(o.title, (a + b) / 2, size, serif);
      }
    }
    if (!mask) rubEdges(g, w, h, r, o.wearK, [.35, 1, .35, 1], px, py);
  }

  const covCache = {}, headMats = [];
  let holM = null;
  const ROUGH = { cloth: .86, leather: .55, paper: .34 };   // 平裝：上膜的紙封面，有一點光澤
  // 12-09 深夜 使用者：「封面材質應該也不是全都一樣」→ 布面、皮面各有好幾種料子（美術給的灰階圖），用書的種子挑；粗糙度、紋理深淺跟著料子走
  const VARI = { cloth: ['cloth', 'cloth', 'buckram', 'buckram', 'linen', 'rib', 'board', 'board'], leather: ['leather', 'calf', 'calf', 'morocco', 'morocco', 'aged'] };
  const SKV = { cloth: [.86, .4, .5], buckram: [.76, .42, .6], linen: [.93, .45, .5], rib: [.8, .35, .5], board: [.82, .5, .3], leather: [.55, .35, .6], calf: [.4, .4, .5], morocco: [.47, .4, .7], aged: [.72, .6, .6] };   // 粗糙度、紋理強度、法線強度
  const variOf = (k, seed) => { if (k === 'paper') return 'paper'; const L = VARI[k] || VARI.cloth, v = L[(seed >>> 11) % L.length]; return G.bookSkin(v) ? v : (k === 'leather' ? 'leather' : 'cloth'); };
  const skinFor = k => G.bookSkin(k === 'paper' ? 'cloth' : k);
  const skinOpt = k => k === 'paper' ? { amt: .08, ns: .1 } : { amt: SKV[k][1], ns: SKV[k][2] };
  const PAPER = ['#fbf6ea', '#f4ead3', '#eedfbf', '#e4d1aa'];   // 白、米白、米黃、舊黃
  const AUTH = ['M. Chen', 'J. Park', 'A. Weiss', 'R. Tanaka', 'L. Moreau', 'S. Lindqvist', 'D. Okafor', 'H. Ito', 'P. Novak', 'E. Russo'];
  // o: { kind:'cloth'|'leather'|'paper', color, accent, label, title, en, sub, w, h, th, spine:'stand'|'flat', coverTitle（封面要有書名：書桌那疊）, ao（立在書架上：頂端調暗）, note（工作筆記：手寫書背＋布膠帶，accent＝膠帶色） }
  G.bookLook = o => {
    const kind = o.kind || 'cloth', hard = kind !== 'paper', ct = hard ? .0028 : .0007, jw = hard ? Math.min(.007, o.w * .045) : 0;
    const seed = hashStr(`${o.title}|${kind}|${o.h}|${o.th}`), r = rng(seed ^ 0x5bd1e995), vk = variOf(kind, seed), skin = skinFor(vk), so = skinOpt(vk), rough = vk === 'paper' ? ROUGH.paper : SKV[vk][0];
    const u0 = r(), wearK = Math.max(vk === 'aged' ? .6 : 0, u0 < .33 ? u0 * .25 : .25 + (u0 - .33) * 1.1);   // 三分之一的書幾乎全新
    const gilt = mix(mix('#c9a24f', '#e3c77c', r()), '#7d6236', wearK * .3);   // 燙金每本略不同，舊書偏暗
    const bulge = hard ? Math.min(.004, Math.max(.0015, o.th * .1)) : 0, arc = arcLen(o.th, bulge), stand = o.spine === 'stand';
    const F = [];
    if (kind === 'leather') { const n = 3 + Math.floor(r() * 4), mh = .06 + r() * .03, mt = .1 + r() * .04; for (let i = 0; i < n; i++) F.push(mh + (1 - mh - mt) * i / (n - 1)); }
    const authR = AUTH[(r() * AUTH.length) | 0], author = o.author || authR;   // 12-10：書架上的真書用自己的作者（data.js shelfBooks 的 a），沒給才用假名
    const p = Object.assign({}, o, {
      kind, seed, wearK, gilt, arc, F, author, bw: o.w - jw,
      baseM: gm(rough), blindM: gm(rough * .8), labM: gm(rough * .7),
      label: o.label || mix(o.color, '#000', .55), label2: r() < .6 ? ['#5a1c18', '#1e1e1a', '#2a3a2a'][(r() * 3) | 0] : null, vol: ['I', 'II', 'III', 'IV'][(r() * 4) | 0], ornate: r() < .5,
      cs: kind === 'cloth' ? (o.coverTitle ? 'gilt' : ['gilt', 'gilt', 'ink', 'label'][(r() * 4) | 0]) : null, rules: (r() * 3) | 0,
      band: mix(o.color, r() < .5 ? '#000' : '#e8dcc0', .45), ink: lum(o.color) < 330 ? '#e9e0cc' : '#1f1b17',
      coverFrame: r() < .55, emblem: r() < .35, blindFrame: r() < .35, layout: (r() * 3) | 0, logo: r() < .5, creases: wearK > .3 ? 1 + ((r() * 3) | 0) : 0,
    });
    const ao = o.ao ? o.h / 2 : 0;
    const two = (w, h, fn, withMask) => [G.canvas(w, h, g => fn(g, w, h, false)), withMask ? G.canvas(w, h, g => fn(g, w, h, true)) : null];
    const cvH = Math.min(900, Math.round(400 * o.h / p.bw));
    const [fc, fm] = two(400, cvH, (g, w, h, m) => drawCover(g, w, h, p, m), hard);
    const sH = 96, sW = Math.max(256, Math.min(1024, Math.round(sH * o.h / arc)));
    const [sc, sm] = two(sW, sH, (g, w, h, m) => drawSpine(g, w, h, p, m), hard);
    const lin = t => { t.encoding = T.LinearEncoding; return t; };
    const mk = () => ({
      cov: G.bookMat(Object.assign({ color: o.color, rough, skin, ao }, so)),
      wear: G.bookMat(Object.assign({ color: mix(o.color, '#d3c8b2', .1), rough: Math.min(1, rough + .06), skin, ao }, so)),
    });
    const cc = ao ? mk() : (covCache[vk + o.color] || (covCache[vk + o.color] = mk()));
    // 低效模式（12-10）：封面平常用縮成一半的圖（書立在架上幾乎看不到封面，原圖每本佔 2.5 MB 顯示記憶體），拿起來或單獨檢視時才換回原圖（front.userData.hi），放回去再放掉
    const half = cv => cv && G.canvas(cv.width >> 1, cv.height >> 1, (g, w, h) => { g.imageSmoothingQuality = 'high'; g.drawImage(cv, 0, 0, w, h); });
    const fT = G.texFrom(G.LOW ? half(fc) : fc), fmT = fm && lin(G.texFrom(G.LOW ? half(fm) : fm));
    const front = G.bookMat(Object.assign({ map: fT, mask: fmT, rough, skin, ao }, so));
    if (G.LOW) { let hi = null; front.userData.hi = on => {
      if (on) { if (!hi) hi = [G.texFrom(fc), fm && lin(G.texFrom(fm))]; front.map = hi[0]; if (hi[1]) front.roughnessMap = front.metalnessMap = hi[1]; }
      else { front.map = fT; if (fmT) front.roughnessMap = front.metalnessMap = fmT; if (hi) { hi[0].dispose(); if (hi[1]) hi[1].dispose(); } }
    }; }
    const spine = G.bookMat(Object.assign({ map: G.texFrom(sc), mask: sm && lin(G.texFrom(sm)), rough, skin, ao }, so));
    if (!headMats.length) [['#8a2a22', '#e9dcc0'], ['#2f4a3a', '#e9dcc0'], ['#27384f', '#ece4d0'], ['#6a5a2a', '#efe6cf']].forEach(([a, b]) => {
      const t = G.texFrom(G.canvas(8, 64, g => { for (let y = 0; y < 64; y += 8) { g.fillStyle = a; g.fillRect(0, y, 8, 4); g.fillStyle = b; g.fillRect(0, y + 4, 8, 4); } }));
      t.wrapT = T.RepeatWrapping; t.repeat.set(1, 3); headMats.push(G.M(0xffffff, { map: t, roughness: .6 }));
    });
    holM = holM || G.M(linC('#15100c'), { roughness: 1 });
    const paperC = kind === 'paper' ? '#fbf8f1' : PAPER[Math.min(3, Math.floor(wearK * 2.6 + r() * 1.4))];
    return { kind, hard, ct, jw, bulge, cov: cc.cov, wear: cc.wear, front, spine, hol: holM, head: hard ? headMats[seed % headMats.length] : null,
      pages: G.bookPagesMat(paperC, ao), uvo: [r() * .05, r() * .05, r() < .5 ? 1 : 0],
      bandsZ: F.map(f => (stand ? 1 - f : f) * o.h - o.h / 2) };
  };
})();

G.makeBook = o => {
  const T = G.T, { M, canvas, text, FONT } = G;
  const L = o.look || null, hard = !!(L && L.hard);
  const w = o.w, h = o.h, th = o.th, ct = L ? L.ct : (o.ct || Math.min(.004, th * .14)), B = th - ct * 2;
  // 書頁塊的範圍：精裝書板比書頁大（飄口），平裝幾乎齊平；舊樣式（資料夾、筆記本、郵票冊）照原本尺寸
  const sq = hard ? Math.min(.003, h * .012) : L ? .0004 : .004, sqF = hard ? sq : L ? .0004 : .0045;
  const bx0 = hard ? .001 : .0005, bx1 = w - sqF, bW = bx1 - bx0, bcx = (bx0 + bx1) / 2, bH = h - 2 * sq;
  const jw = L ? L.jw : 0, bulge = hard ? L.bulge : 0, uvo = L ? L.uvo : null;
  const pageW = o.pageRes || 640, pageH = Math.round(pageW * h / w);   // 12-10 筆記本要近看手寫字 → 可以指定較高的頁面解析度
  const root = new T.Group(), vis = new T.Group(); root.add(vis);
  const nodes = {}; root.userData.nodes = nodes; root.userData.visual = vis;
  const shadow = m => { m.castShadow = m.receiveShadow = true; return m; };

  /* ---- 頁面畫布 ---- */
  const paperBg = (g, i) => {
    G.paperFill(g, pageW, pageH, o.paper || '#f4ecdb');
    const gr = g.createLinearGradient(i % 2 ? 0 : pageW, 0, i % 2 ? 60 : pageW - 60, 0); gr.addColorStop(0, 'rgba(90,60,30,.16)'); gr.addColorStop(1, 'rgba(90,60,30,0)'); g.fillStyle = gr; g.fillRect(0, 0, pageW, pageH);
    for (let k = 0; k < 90; k++) { g.fillStyle = `rgba(120,90,50,${Math.random() * .04})`; g.fillRect(Math.random() * pageW, Math.random() * pageH, 3, 3); }
    // 12-10 橫線筆記紙（o.ruled）：淡藍橫線每 9.5 公釐、頁首空 2.6 公分、書口那側一條淡紅邊線；線圈本（o.spiral）在裝訂那側打一排孔，孔距跟線圈一樣
    if (o.ruled) { const R = rule, bindR = i % 2 === 0;
      g.strokeStyle = 'rgba(96,140,180,.42)'; g.lineWidth = Math.max(1, pageW / 640 * 1.3); g.beginPath(); for (let y = R.top; y < pageH - R.gap * .6; y += R.gap) { g.moveTo(0, y); g.lineTo(pageW, y); } g.stroke();
      const mx = bindR ? pageW - R.margin : R.margin; g.strokeStyle = 'rgba(200,80,80,.45)'; g.beginPath(); g.moveTo(mx, 0); g.lineTo(mx, pageH); g.stroke();
      if (o.spiral) { const pxm = pageW / bW, hx = bindR ? pageW - .0062 * pxm : .0062 * pxm, rr = .0024 * pxm;
        spiralZ.forEach(z => { const y = (bH / 2 - z) * pxm; const hg = g.createRadialGradient(hx, y - rr * .3, rr * .2, hx, y, rr); hg.addColorStop(0, 'rgba(40,30,22,.55)'); hg.addColorStop(1, 'rgba(40,30,22,.3)'); g.fillStyle = hg; g.beginPath(); g.arc(hx, y, rr, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1; g.beginPath(); g.arc(hx, y + 1, rr, .3, 2.8); g.stroke(); }); } }
  };
  // 線圈位置（沿書高，書的中心為 0）：每 8.5 公釐一圈（3:1），頁上的孔對著它
  const spiralZ = []; if (o.spiral) { const n = Math.floor((h - .016) / .0085); for (let k = 0; k <= n; k++) spiralZ.push(-n * .0085 / 2 + k * .0085); }
  const rule = { gap: pageH * .0095 / h, top: pageH * .026 / h, margin: pageW * .018 / w };   // 公分換成像素（寬行距 9.5 公釐：手寫待辦字比較大）
  const pages = (o.pages || []).slice(); if (pages.length % 2) pages.push({ html: '' });
  const pageTex = pages.map((p, i) => {
    const c = canvas(pageW, pageH, g => { paperBg(g, i); if (p.draw) p.draw(g, pageW, pageH, rule, i); g.fillStyle = '#9a8c7a'; g.font = `20px ${FONT.serif}`; g.textAlign = 'center'; if (p.draw && !o.ruled) g.fillText(String(i + 1), pageW / 2, pageH - 28); });
    return G.texFrom(c);
  });
  const blankTex = G.texFrom(canvas(256, 256, g => G.paperFill(g, 256, 256, o.paper || '#f4ecdb')));
  const n = pages.length, spreads = n / 2;

  /* ---- 材質 ---- */
  const covM = L ? L.cov : (o.coverMat || M(o.color || '#3c5a7a', { roughness: .75 }));
  const edgeM = L ? L.pages : G.bookPagesMat(null);
  const frontM = L ? L.front : o.coverCanvas ? M(0xffffff, { map: G.texFrom(o.coverCanvas), roughness: .75 }) : covM;
  const spineM = L ? L.spine : o.spineCanvas ? M(0xffffff, { map: G.texFrom(o.spineCanvas), roughness: .75 }) : covM;
  const pageMat = tex => new T.MeshStandardMaterial({ map: tex, roughness: .95 });
  const block = () => shadow(new T.Mesh(G.bookBox(bW, B, bH, 0, 0, 0, 0), edgeM));   // 書頁塊：高 B，翻頁時用 scale.y 調厚度

  /* ---- 後半（封底 + 右頁塊） ---- */
  const back = new T.Group(); vis.add(back); nodes.Back = back;
  if (L) {   // 材質槽：0 布／皮、1 磨白的邊
    const parts = [G.bookBox(w - jw, ct, h, jw + (w - jw) / 2, ct / 2, 0, [1, 0, 0, 0, 1, 1])];
    if (hard) parts.push(G.bookBox(jw + .0004, ct * .55, h, jw / 2 + .0002, ct * .725, 0, 0));   // 書槽：比書板薄、往內凹
    back.add(shadow(new T.Mesh(G.bookUvShift(G.bookMerge(parts), uvo), [L.cov, L.wear])));
  } else G.box(w, ct, h, covM, back, w / 2, ct / 2, 0);
  const rBlock = block(); rBlock.position.x = bcx; back.add(rBlock);
  const rTop = new T.Mesh(new T.PlaneGeometry(bW, bH), pageMat(pageTex[1] || blankTex)); rTop.rotation.x = -Math.PI / 2; rTop.receiveShadow = true; back.add(rTop);
  // 書背
  let spine, spG = null;
  if (hard) {   // 圓書背；打開時繞書脊中線轉 90°、降到書頁底下（變成書溝底下那一條）
    spG = new T.Group(); spG.position.set(0, th / 2, 0); vis.add(spG);
    spine = shadow(new T.Mesh(G.bookUvShift(G.bookSpineGeo(th, h, bulge, 1, 0, { hol: 2, bands: L.bandsZ }), uvo), [L.cov, L.spine, L.hol])); spine.position.y = -th / 2; spG.add(spine);
  } else if (L) {   // 平裝：平的書背
    spine = shadow(new T.Mesh(G.bookUvShift(G.bookMerge([G.bookBox(ct * 1.2, th, h, -ct * .6, th / 2, 0, [0, 1, 0, 0, 0, 0])]), uvo), [L.cov, L.spine])); vis.add(spine);
  } else {
    // 書背的面要朝 -x：BoxGeometry 第 2 個材質是 -x
    spine = new T.Mesh(new T.BoxGeometry(ct * 1.2, th, h), [covM, spineM, covM, covM, covM, covM]); spine.position.set(-ct * .6, th / 2, 0); shadow(spine); vis.add(spine);
  }
  nodes.Spine = spine;
  // 書頭布（書頁塊上下兩端靠書背的那一小條花布）
  let hb = null;
  if (hard && L.head) { hb = new T.Mesh(G.bookMerge([G.bookBox(.0032, B * .96, .0018, bx0 + .0016, th / 2, bH / 2 + .0002, 0), G.bookBox(.0032, B * .96, .0018, bx0 + .0016, th / 2, -bH / 2 - .0002, 0)]), L.head); hb.receiveShadow = true; vis.add(hb); }

  /* ---- 前半（封面 + 左頁塊），以書背中間為軸 ---- */
  const front = new T.Group(); front.position.set(0, th / 2, 0); vis.add(front); nodes.Front = front;
  if (L) {   // 材質槽：0 布／皮、1 磨白的邊、2 封面圖
    const parts = [G.bookBox(w - jw, ct, h, jw + (w - jw) / 2, th / 2 - ct / 2, 0, [1, 0, 2, 0, 1, 1])];
    if (hard) parts.push(G.bookBox(jw + .0004, ct * .55, h, jw / 2 + .0002, th / 2 - ct * .725, 0, 0));
    front.add(shadow(new T.Mesh(G.bookUvShift(G.bookMerge(parts), uvo), [L.cov, L.wear, L.front])));
  } else {
    const frontCover = new T.Mesh(new T.BoxGeometry(w, ct, h), [covM, covM, frontM, covM, covM, covM]); frontCover.position.set(w / 2, th / 2 - ct / 2, 0); shadow(frontCover); front.add(frontCover);
  }
  const lBlock = block(); lBlock.position.x = bcx; front.add(lBlock);
  const lTop = new T.Mesh(new T.PlaneGeometry(bW, bH), pageMat(pageTex[0] || blankTex)); lTop.rotation.x = Math.PI / 2; lTop.rotation.z = Math.PI; lTop.receiveShadow = true; front.add(lTop);
  // 內封（封面內側），翻到第一頁前看得到
  if (o.spiral) {
    // 12-10：原本整本只有 10 圈、稀稀落落；真的線圈本每 8.5 公釐一圈（spiralZ），頁上的孔對著圈
    const rg = new T.TorusGeometry(Math.max(.006, th * .55), .0009, 6, 16), rm = M(0x2a2a2a, { metalness: .7, roughness: .35 });
    spiralZ.forEach(z => { const r = new T.Mesh(rg, rm); r.position.set(-.002, th / 2, z); r.rotation.x = .15; r.castShadow = true; vis.add(r); });
  }

  /* ---- 翻動中的那一頁 ---- */
  const SEG = 18;
  const tg = new T.BufferGeometry();
  const pos = new Float32Array((SEG + 1) * 2 * 3), uv = new Float32Array((SEG + 1) * 2 * 2), idx = [];
  for (let i = 0; i <= SEG; i++) { uv.set([i / SEG, 1, i / SEG, 0], i * 4); if (i < SEG) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  tg.setAttribute('position', new T.BufferAttribute(pos, 3)); tg.setAttribute('uv', new T.BufferAttribute(uv, 2)); tg.setIndex(idx);
  const turnFrontM = new T.MeshStandardMaterial({ map: blankTex, roughness: .95, side: T.FrontSide });
  const turnBackM = new T.MeshStandardMaterial({ map: blankTex, roughness: .95, side: T.BackSide });
  turnFrontM.depthTest = turnBackM.depthTest = false;
  const turnA = new T.Mesh(tg, turnFrontM), turnB = new T.Mesh(tg, turnBackM); turnA.castShadow = true; turnA.renderOrder = turnB.renderOrder = 10;
  const turnG = new T.Group(); turnG.add(turnA, turnB); turnG.visible = false; vis.add(turnG);

  /* ---- 狀態 ---- */
  let spread = 0, target = 0, openK = 0, openT = 0, turn = null;
  // 翻過去那一面用左右相反的貼圖；每一頁只做一張、之後重複用（原本每翻一次、滑鼠每掃過書角一次就多一張，不會收回）
  const flips = new Map();
  const flipTex = t => { if (!t) return blankTex; let c = flips.get(t); if (c) return c; c = t.clone(); c.needsUpdate = true; c.wrapS = T.RepeatWrapping; c.repeat.x = -1; c.offset.x = 1; flips.set(t, c); return c; };
  // 12-10 手機：放回去以後把書頁在顯示卡上的那一份放掉（畫布還在，下次翻開會自己再傳上去，畫面一樣）
  // 等書完全合上（頁面不再畫）才放；中途又被拿起來就不放
  root.userData.freeGpu = () => { const go = n => { if (openT) return; if ((openK > .01 || turn) && n < 40) return setTimeout(() => go(n + 1), 150); pageTex.forEach(t => t.dispose()); flips.forEach(t => t.dispose()); }; go(0); };
  // 低效模式：封面換原圖／換回小圖（見 G.bookLook）
  root.userData.coverHi = on => { if (L && L.front && L.front.userData.hi) L.front.userData.hi(on); };
  function setStacks(p) { // p = 左邊已翻過的頁數比例
    const bL = Math.max(.0008, B * p), bR = Math.max(.0008, B - bL);
    rBlock.scale.y = bR / B; rBlock.position.y = ct + bR / 2; rTop.position.set(bcx, ct + bR + .0004, 0);
    lBlock.scale.y = bL / B; lBlock.position.y = th / 2 - ct - bL / 2; lTop.position.set(bcx, th / 2 - ct - bL - .0004, 0);
    return { bL, bR };
  }
  function showSpread() {
    lTop.material.map = pageTex[spread * 2] || blankTex; lTop.material.needsUpdate = true;
    rTop.material.map = pageTex[spread * 2 + 1] || blankTex; rTop.material.needsUpdate = true;
  }
  showSpread(); setStacks(0);
  function layoutTurn(a, t, dir, r0) {
    const bend = Math.sin(t * Math.PI) * .55 * dir;
    for (let i = 0; i <= SEG; i++) {
      const u = i / SEG, x = bx0 + u * (bW - .001);
      const phi = a + bend * u * u;
      const X = x * Math.cos(phi) - r0 * Math.sin(phi), Y = x * Math.sin(phi) + r0 * Math.cos(phi);
      pos.set([X, Y + th / 2, -bH / 2, X, Y + th / 2, bH / 2], i * 6);
    }
    tg.attributes.position.needsUpdate = true; tg.computeVertexNormals(); tg.computeBoundingSphere();
  }

  root.userData.open = v => { openT = v ? 1 : 0; if (v) AU.play('page', null); if (!v) { spread = 0; target = 0; turn = null; turnG.visible = false; showSpread(); } };
  // 翻頁：可以點（自動翻完），也可以拖（頁面跟著手走，放開時過半就翻過去，不然彈回來）
  function begin(d) {
    if (turn) { if (turn.manual && turn.d === d) { turn.peek = false; return true; } return false; }
    if (openK < .8) return false;
    const ns = spread + d; if (ns < 0 || ns >= spreads) return false;
    if (d > 0) { turnFrontM.map = pageTex[spread * 2 + 1]; turnBackM.map = flipTex(pageTex[spread * 2 + 2]); rTop.material.map = pageTex[spread * 2 + 3] || blankTex; }
    else { turnFrontM.map = pageTex[spread * 2 - 1]; turnBackM.map = flipTex(pageTex[spread * 2]); lTop.material.map = pageTex[spread * 2 - 2] || blankTex; }
    turnFrontM.needsUpdate = turnBackM.needsUpdate = rTop.material.needsUpdate = lTop.material.needsUpdate = true;
    turn = { d, t: 0, tm: 0, from: spread, manual: true, goal: 0 }; turnG.visible = true;
    return true;
  }
  root.userData.turn = d => { if (!begin(d)) return false; turn.manual = false; turn.peek = false; turn.goal = 1; target = turn.from + d; AU.play('page', null); return true; };
  root.userData.canTurn = d => !turn || (turn.manual && turn.d === d) ? (spread + d >= 0 && spread + d < spreads && openK > .8) : false;
  root.userData.dragStart = d => { const ok = begin(d); if (ok) AU.play('paper', null); return ok; };
  root.userData.drag = v => { if (turn && turn.manual) turn.tm = Math.max(0, Math.min(1, v)); };
  root.userData.dragEnd = () => { if (!turn || !turn.manual) return; turn.manual = false; turn.goal = turn.tm > .32 ? 1 : 0; if (turn.goal) { target = turn.from + turn.d; AU.play('page', null); } };
  root.userData.peek = side => { // 滑鼠移到書頁上，書角稍微翹起來
    if (side) { if (turn && turn.peek && turn.d !== side) { turn.manual = false; turn.goal = 0; turn.peek = false; return; } if (!turn && begin(side)) { turn.peek = true; turn.tm = .07; } }
    else if (turn && turn.peek) { turn.manual = false; turn.goal = 0; turn.peek = false; }
  };
  root.userData.page = () => target; root.userData.count = spreads;
  root.userData.pageHtml = () => [pages[target * 2], pages[target * 2 + 1]].map(p => p && p.html || '').join('');
  root.userData.update = dt => {
    openK += (openT - openK) * Math.min(1, dt * 5);
    const reading = Math.PI - .14;
    front.rotation.z = openK * reading;
    // 打開時書背壓扁（鼓出量剩 2 成），外弧才不會從書板底下凸出來
    if (spG) { spG.rotation.z = openK * Math.PI / 2; spG.position.y = th / 2 - openK * (th / 2 - ct + .0003); spine.scale.x = 1 - openK * .8; }
    if (hb) hb.visible = openK < .03;
    lTop.visible = rTop.visible = openK > .01 || !!turn;   // 合起來時夾在裡面看不到，省兩個 draw call
    let pl = openK > .02 ? Math.min(1, (spread + (turn ? turn.d * Math.min(1, turn.t) : 0) + .5) / spreads) : 0;
    if (openK < .5) pl = 0;
    const { bR } = setStacks(Math.max(0, Math.min(1, pl)));
    if (turn) {
      if (turn.manual) turn.t += (turn.tm - turn.t) * Math.min(1, dt * 16);
      else turn.t = turn.goal ? Math.min(1, turn.t + dt * (1.2 + (1 - turn.t) * 1.6)) : Math.max(0, turn.t - dt * 2.6);
      const t = turn.t, e = t;
      const a = turn.d > 0 ? e * reading : reading - e * reading;
      const r0 = ct + bR + .0012 - th / 2;
      layoutTurn(a, t, turn.d > 0 ? 1 : -1, r0);
      if (!turn.manual && turn.goal && t >= 1) { spread = turn.from + turn.d; target = spread; turn = null; turnG.visible = false; showSpread(); }
      else if (!turn.manual && !turn.goal && t <= 0) { turn = null; turnG.visible = false; showSpread(); }
    }
    vis.visible = !root.userData.swapped;
  };
  lTop.visible = rTop.visible = false;
  root.userData.size = { w, h, th }; root.userData.isOpen = () => openK > .8;
  return root;
};

/* 頁面內容小工具：把一段段文字排進頁面 */
G.pageText = (blocks) => (g, w, h) => {
  const { text, FONT } = G; let y = 70; const x = 56, mw = w - 112;
  blocks.forEach(b => {
    if (b.img && G.IMG[b.img]) { const im = G.IMG[b.img], iw = mw, ih = Math.min(iw * im.height / im.width, h * .42); g.drawImage(im, x, y, iw, ih); g.strokeStyle = 'rgba(60,40,20,.25)'; g.lineWidth = 2; g.strokeRect(x, y, iw, ih); y += ih + 24; return; }
    if (b.gap) { y += b.gap; return; }
    g.fillStyle = b.color || '#2a2622'; g.font = `${b.weight || 400} ${b.size || 26}px ${b.font || FONT.serif}`;
    if (b.center) { g.textAlign = 'center'; g.fillText(b.t, w / 2, y + (b.size || 26)); g.textAlign = 'left'; y += (b.size || 26) * 1.5; return; }
    y = text(g, b.t, x, y + (b.size || 26), mw, (b.size || 26) * (b.lh || 1.5), { max: b.max || 30 }) + (b.after || 10) - (b.size || 26) * .2;
  });
};
