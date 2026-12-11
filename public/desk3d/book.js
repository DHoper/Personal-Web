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
    return (skins[kind] = { d: G.thinTex(mkTex(im), 'L'), n: G.thinTex(mkTex(imN), 'RG'), avg, size: /leather|calf|morocco|aged/.test(kind) ? .06 : .05 });   // 一張圖：布 5cm、皮 6cm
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
  const METF = T.ShaderChunk.metalnessmap_fragment.split('texelMetalness.b').join('texelMetalness.r');   // 燙金的金屬度：mask 畫布的紅、藍寫一樣的值，這裡讀紅的（手機只傳紅綠兩個通道，batch.js）
  function bkPatch(sh) {   // 共用同一個函式 → 同一組 shader 程式；uniform 各材質自己一份
    Object.assign(sh.uniforms, this.userData.bk);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 uvm;\nvarying vec2 vUvm;\nuniform float bkH;\nvarying float vBkZ;\nvarying float vBkD;\n#ifdef BK_BATCH\nattribute vec3 bkx;\nvarying float vBkR;\n#endif')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\n\tvUvm = uvm;\n#ifdef BK_BATCH\n\tvBkR = bkx.x;\n\tvBkZ = -bkx.y / bkx.z;\n\tvBkD = bkx.z - bkx.y;\n#else\n\tvBkZ = -position.z / bkH;\n\tvBkD = bkH - position.z;\n#endif');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vUvm;\nvarying float vBkZ;\nvarying float vBkD;\nuniform vec2 bkS;\nuniform sampler2D bkDet;\nuniform float bkAvg;\nuniform float bkAmt;\n#ifdef BK_BATCH\nvarying float vBkR;\n#endif')
      .replace('#include <normalmap_pars_fragment>', NRMP).replace('#include <map_fragment>', MAPF).replace('#include <normal_fragment_maps>', NRMF).replace('#include <metalnessmap_fragment>', METF).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n#ifdef BK_BATCH\n\troughnessFactor *= vBkR;\n#endif');
  }
  // o: { color（sRGB 字串／數字）, rough, map, mask（G＝粗糙、B＝金屬）, skin, amt, ns, pages:[每張圖幾公尺(U), (V)], ao（書高的一半；立在書架上的書才給） }
  G.bookMat = o => {
    const m = new T.MeshStandardMaterial({ color: o.color != null ? linC(o.color) : 0xffffff, roughness: o.mask ? 1 : (o.rough ?? .8), metalness: o.mask ? 1 : 0 });
    if (o.map) m.map = o.map;
    if (o.mask) m.roughnessMap = m.metalnessMap = o.mask;
    let S = [1, 1], det = null, avg = 1, amt = 0, nrm = null, pg = false;
    if (o.pages) { const P = G.bookPagesTex(); if (P) { m.map = P.t; nrm = P.n || null; S = [1 / o.pages[0], 1 / o.pages[1]]; pg = true; } }
    else if (o.skin) { nrm = o.skin.n; det = o.skin.d; avg = o.skin.avg; amt = o.amt ?? 1; S = [1 / o.skin.size, 1 / o.skin.size]; }
    if (nrm) { m.normalMap = nrm; const ns = o.ns ?? 1; m.normalScale.set(ns, ns); }
    if (!pg && !nrm && !(det && amt > 0) && !o.ao) return m;
    m.defines = Object.assign({}, m.defines, pg ? { BK_MAP: '' } : {}, det && amt > 0 ? { BK_DET: '' } : {}, o.ao ? { BK_AO: '' } : {});
    m.userData.bk = { bkS: { value: new T.Vector2(S[0], S[1]) }, bkDet: { value: det }, bkAvg: { value: avg }, bkAmt: { value: amt }, bkH: { value: o.ao || 1 } };
    m.onBeforeCompile = bkPatch;
    return m;
  };
  // 高度圖（Float32Array，W×H）→ 法線圖畫布。畫布第 0 列在上面（貼圖的 v＝1），所以 G 用往下的差
  const heightToNormal = (hg, W, H, k) => G.canvas(W, H, g => {
    const id = g.createImageData(W, H), d = id.data, at = (x, y) => hg[((y + H) % H) * W + (x + W) % W];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const nx = -(at(x + 1, y) - at(x - 1, y)) * k, ny = (at(x, y + 1) - at(x, y - 1)) * k, l = 1 / Math.hypot(nx, ny, 1), i = (y * W + x) * 4;
      d[i] = (nx * l * .5 + .5) * 255; d[i + 1] = (ny * l * .5 + .5) * 255; d[i + 2] = (l * .5 + .5) * 255; d[i + 3] = 255;
    }
    g.putImageData(id, 0, 0);
  });
  /* 12-11 書口（紙邊）：原本那張圖線太細太勻、法線圖是平的，拿在手上就是一塊米色的板子。
     改成用算的：一張張紙厚薄亮度不一，有幾張特別凸出來；每十幾張一帖，帖與帖之間一道比較深的縫；附法線圖，側光下看得出一層層。
     256×1024：U＝沿書長 12 公分、V＝厚度方向 2.56 公分（一張紙 3～5 像素）。 */
  let pagesT;
  G.bookPagesTex = () => {
    if (pagesT !== undefined) return pagesT;
    const W = 256, H = 1024, hg = new Float32Array(W * H), r = rng(90210);
    const col = G.canvas(W, H, g => {
      const id = g.createImageData(W, H), d = id.data, wav = new Float32Array(W), ph = [r() * 6.28, r() * 6.28, r() * 6.28];
      for (let x = 0; x < W; x++) { const a = x / W * 6.2832; wav[x] = Math.sin(a + ph[0]) * .5 + Math.sin(a * 3 + ph[1]) * .3 + Math.sin(a * 7 + ph[2]) * .2; }
      let y = 0, inSig = 0, sigN = 12 + ((r() * 9) | 0), sigB = .94 + r() * .06;
      while (y < H) {
        const tk = 3 + ((r() * 3) | 0), b = sigB * (.9 + r() * .1), out = r() < .08 ? 1 : r() * .35, gap = inSig === 0, wv = (r() - .5) * .07;
        for (let k = 0; k < tk && y < H; k++, y++) {
          const prof = Math.pow(Math.sin(Math.PI * (k + .5) / tk), .6), edge = k === 0 ? (gap ? .5 : .8) : 1, hh = (out * .6 + .4) * prof * (k === 0 ? (gap ? .15 : .6) : 1);
          for (let x = 0; x < W; x++) {
            const nz = (r() - .5) * .05, v = Math.min(1, b * edge * (1 + wav[x] * wv) + nz), i = (y * W + x) * 4;
            d[i] = 247 * v; d[i + 1] = 240 * v; d[i + 2] = 224 * v; d[i + 3] = 255; hg[y * W + x] = hh + nz * .5;
          }
        }
        if (++inSig >= sigN) { inSig = 0; sigN = 12 + ((r() * 9) | 0); sigB = .9 + r() * .1; }
      }
      g.putImageData(id, 0, 0);
    });
    return (pagesT = { t: mkTex(col, true), n: G.thinTex(mkTex(heightToNormal(hg, W, H, 1.6)), 'RG') });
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
  const GILT_M = 'rgb(118,92,118)', LABEL_M = 'rgb(0,240,0)';   // 燙金：粗糙 .36、金屬 .46（金屬度太高在暗房間會變黑）
  const gm = v => `rgb(0,${Math.round(Math.min(1, v) * 255)},0)`;
  const CJK = /[⺀-鿿豈-﫿　-〿＀-￯・]/;
  /* 12-11 使用者：「書本的中文字體可能需要重選，或者是因為太大字，總之看起來有點醜」
     原因：書名指定字重 700，網站只載了思源宋體 400／600／900 → 瀏覽器挑了最粗的 900，又大又黑。
     中文書名改用仙人掌明體（Cactus Classical Serif，SIL OFL；舊字形、鉛字的味道）字重 400、字縮小、字距拉開，筆畫另外補一點粗（燙金、印刷才壓得出來）；英文用思源宋體 600。 */
  G.FONT.ming = G.FONT.ming || '"Cactus Classical Serif", "Noto Serif TC", serif';
  // 明體還沒載到這幾個字（網路慢、書名剛改）時整個書名退回思源宋體 400，不要一個書名裡兩種字混著
  const mingOk = s => { try { return document.fonts.check('400 40px "Cactus Classical Serif"', s); } catch (e) { return true; } };
  const tf = (s, lat = 600, tr = .28) => CJK.test(s || '') ? { w: 400, f: mingOk(s) ? G.FONT.ming : G.FONT.serif, tr, fat: .024, cjk: 1 } : { w: lat, f: G.FONT.serif };
  const hW = (g, s, size, font) => { g.font = `${font.w} ${size}px ${font.f}`; const w = g.measureText(s).width; return font.tr ? w + font.tr * size * ([...String(s)].length - 1) : w; };
  // 橫排一行：有字距（font.tr，單位＝字高）就一個字一個字排；font.fat＝補粗的筆畫寬。照 g.textAlign 對齊
  const hText = (g, s, x, y, size, font) => {
    g.font = `${font.w} ${size}px ${font.f}`; s = String(s);
    if (font.fat) { g.lineWidth = size * font.fat; g.strokeStyle = g.fillStyle; g.lineJoin = 'round'; }
    if (!font.tr) { if (font.fat) g.strokeText(s, x, y); g.fillText(s, x, y); return; }
    const al = g.textAlign, ch = [...s], ws = ch.map(c => g.measureText(c).width), tot = ws.reduce((a, b) => a + b, 0) + font.tr * size * (ch.length - 1);
    let cx = al === 'center' ? x - tot / 2 : al === 'right' ? x - tot : x; g.textAlign = 'left';
    ch.forEach((c, i) => { if (font.fat) g.strokeText(c, cx, y); g.fillText(c, cx, y); cx += ws[i] + font.tr * size; }); g.textAlign = al;
  };
  G.bookText = { tf, hW, hText, CJK };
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
  const vMeasure = (g, s, size, font) => { g.font = `${font.w} ${size}px ${font.f}`; return vRuns(s).reduce((a, t) => a + (vUp(t) ? size * (1.04 + (font.tr || 0)) : g.measureText(t.trim()).width + size * .22), 0); };
  const vText = (g, s, xTop, cy, size, font) => {
    g.font = `${font.w} ${size}px ${font.f}`; g.textBaseline = 'middle'; let x = xTop; const up = size * (1.04 + (font.tr || 0));
    if (font.fat) { g.lineWidth = size * font.fat; g.strokeStyle = g.fillStyle; g.lineJoin = 'round'; }
    vRuns(s).forEach(t => {
      if (vUp(t)) { g.save(); g.translate(x - size * .52, cy); g.rotate(Math.PI / 2); g.textAlign = 'center'; if (font.fat) g.strokeText(t, 0, 0); g.fillText(t, 0, 0); g.restore(); x -= up; }
      else { const tt = t.trim(), tw = g.measureText(tt).width; g.save(); g.translate(x - size * .11, cy); g.rotate(Math.PI); g.textAlign = 'left'; g.fillText(tt, 0, 0); g.restore(); x -= tw + size * .22; }
    });
    return x;
  };
  // 把書名斷成 n 行（只在空白處斷）：試所有斷點，取最長那行最短的；字數不夠斷就回 null
  const splitLines = (s, n) => { const w = String(s).split(/\s+/); if (w.length < n) return null; let best = null, bl = 1e9;
    const go = (i, acc) => { if (acc.length === n - 1) { const ls = [...acc, w.slice(i).join(' ')], m = Math.max(...ls.map(l => l.length)); if (m < bl) { bl = m; best = ls; } return; }
      for (let j = i + 1; j <= w.length - (n - 1 - acc.length); j++) go(j, [...acc, w.slice(i, j).join(' ')]); };
    go(0, []); return best; };
  const fitMemo = new Map();   // 12-11 效能：同一本書的彩色、粗糙度兩張圖算的是同一套字級，算過就記住
  const fitFont = (g, s, maxLen, size, font, vertical) => { const k = [s, maxLen, size, font.w, font.f, font.tr, vertical ? 1 : 0].join('|'); let v = fitMemo.get(k); if (v === undefined) fitMemo.set(k, v = fitFont0(g, s, maxLen, size, font, vertical)); return v; };
  const fitFont0 = (g, s, maxLen, size, font, vertical) => { for (let k = 0; k < 14; k++) { const L = vertical ? vMeasure(g, s, size, font) : hW(g, s, size, font); if (L <= maxLen) break; size *= .9; } return size; };
  // 壓痕：燙金／盲壓的字周圍一圈 1px 微暗（真的燙金是壓凹進去的，不畫投影）
  const deboss = (g, mask, draw) => { if (!mask) { const f = g.fillStyle; g.fillStyle = 'rgba(0,0,0,.2)'; [[1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]].forEach(([dx, dy]) => { g.save(); g.translate(dx, dy); draw(); g.restore(); }); g.fillStyle = f; } draw(); };

  // 12-11 使用者：「書本質感仍不合格」→ 封面不再素面：書名、作者真的印（燙）在封面上；布面四種版式、皮面一種，照書名的種子挑
  // 書名排成 1～3 行（只在空白處斷），挑字最大的那一種
  const fitLines = (g, t, maxW, maxS, font) => { let best = null; for (const n of [1, 2, 3]) { const ls = n === 1 ? [t] : splitLines(t, n); if (!ls) break; const z = Math.min(...ls.map(l => fitFont(g, l, maxW, maxS, font, 0))); if (!best || z > best.size * 1.12) best = { size: z, lines: ls }; } return best; };
  const putLines = (g, L, x, y, font, draw) => { g.textAlign = 'center'; g.textBaseline = 'middle'; const lh = L.size * (font.cjk ? 1.5 : 1.24); L.lines.forEach((l, i) => draw(() => hText(g, l, x, y + (i - (L.lines.length - 1) / 2) * lh, L.size, font))); return (L.lines.length - 1) / 2 * lh + L.size * .62; };
  // 小花飾：中間一顆菱形、四片葉子、四個點
  const fleuron = (g, x, y, r) => { g.save(); g.translate(x, y); for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 2); g.beginPath(); g.moveTo(0, -r * .18); g.quadraticCurveTo(r * .34, -r * .5, 0, -r); g.quadraticCurveTo(-r * .34, -r * .5, 0, -r * .18); g.fill(); g.beginPath(); g.arc(r * .42, -r * .42, r * .075, 0, 7); g.fill(); } g.rotate(Math.PI / 4); g.fillRect(-r * .1, -r * .1, r * .2, r * .2); g.restore(); };
  const spaced = t => /[^\x00-\u024f]/.test(t) ? t : String(t).toUpperCase().split('').join('\u200a');
  function coverType(g, w, h, o, mask, r, px, py, serif) {
    const K = o.kind, light = lum(o.color) > 330, st = K === 'leather' ? 4 : (o.seed >>> 5) % 4, lw = Math.max(1.5, .0006 * px);
    const gold = light ? (mask ? o.blindM : mix(o.color, '#1a120a', .82)) : (mask ? GILT_M : o.gilt), dark = mask ? o.blindM : mix(o.color, '#000', .28), A = o.title ? o.author : '', au = tf(A, 500, .2), tfc = tf(o.title, 600, .3);
    const stamp = fn => { g.fillStyle = gold; deboss(g, mask, fn); };
    const rule = (x0, x1, y, t = lw) => g.fillRect(x0, y - t / 2, x1 - x0, t);
    const rect = (i, t, c) => { g.strokeStyle = c; g.lineWidth = t; g.strokeRect(i, i, w - i * 2, h - i * 2); };
    const author = (y, sz = .05) => { if (!A) return; const t = spaced(A), z = fitFont(g, t, w * .62, w * sz * (au.cjk ? .8 : 1), au, 0); g.textAlign = 'center'; g.textBaseline = 'middle'; stamp(() => hText(g, t, w / 2, y, z, au)); };
    const L = o.title ? fitLines(g, o.title, w * (st === 1 || st === 3 ? .6 : .7), w * (tfc.cjk ? .07 : .112), tfc) : null; serif = tfc;   // 中文字小很多：四個字約占封面寬的三分之一
    if (st === 4) {   // 皮面：雙線燙金框、四角花飾、書名上下各一道細線、書名下面一朵花
      rect(.006 * px, lw * 1.6, gold); rect(.0085 * px, lw * .7, gold); rect(.02 * px, lw * .7, gold);
      const c = .0142 * px; [[c, c], [w - c, c], [w - c, h - c], [c, h - c]].forEach(([x, y]) => stamp(() => fleuron(g, x, y, .0052 * px)));
      if (L) { const y = h * .34, hh = putLines(g, L, w / 2, y, serif, stamp); stamp(() => { rule(w * .28, w * .72, y - hh - .006 * px); rule(w * .28, w * .72, y + hh + .006 * px); }); author(h * .76); }
      stamp(() => fleuron(g, w / 2, h * (L ? .58 : .5), .011 * px));
    } else if (st === 0) {   // 盲壓雙框＋燙金書名、一朵花、作者在下面
      rect(.006 * px, lw * 1.4, dark); rect(.0085 * px, lw * .8, dark);
      if (L) { putLines(g, L, w / 2, h * .27, serif, stamp); author(h * .87); }
      stamp(() => fleuron(g, w / 2, h * .56, .0095 * px));
    } else if (st === 1) {   // 壓色的方塊，書名在裡面
      const x = w * .13, y = h * .13, pw = w * .74, ph = h * .36;
      g.fillStyle = dark; g.fillRect(x, y, pw, ph); g.strokeStyle = gold; g.lineWidth = lw * 1.4; g.strokeRect(x, y, pw, ph); g.lineWidth = lw * .7; g.strokeRect(x + .003 * px, y + .003 * px, pw - .006 * px, ph - .006 * px);
      if (L) { putLines(g, L, w / 2, y + ph * .44, serif, stamp); author(y + ph * .82, .04); }
      rect(.006 * px, lw, dark);
    } else if (st === 2) {   // 上下兩組橫線
      [[.075, 1], [.925, -1]].forEach(([f, d]) => stamp(() => { rule(w * .07, w * .93, h * f, lw * 2.2); rule(w * .07, w * .93, h * f + d * .0025 * py, lw * .8); }));
      if (L) { const y = h * .36, hh = putLines(g, L, w / 2, y, serif, stamp); stamp(() => rule(w * .43, w * .57, y + hh + .008 * py, lw)); author(y + hh + .02 * py); }
      stamp(() => fleuron(g, w / 2, h * .8, .006 * px));
    } else {   // 紙標籤：雙線框、黑字
      const pw = w * .7, ph = h * .24, x = (w - pw) / 2, y = h * .17;
      if (!mask) { g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(x + 1, y + 2, pw + 1, ph + 1); }
      g.fillStyle = mask ? LABEL_M : '#ebe1c8'; g.fillRect(x, y, pw, ph);
      if (!mask) { const gr = g.createRadialGradient(w / 2, y + ph / 2, ph * .2, w / 2, y + ph / 2, pw * .62); gr.addColorStop(0, 'rgba(120,85,40,0)'); gr.addColorStop(1, 'rgba(120,85,40,.2)'); g.fillStyle = gr; g.fillRect(x, y, pw, ph);
        g.strokeStyle = '#4a3a2a'; g.lineWidth = lw * 1.5; g.strokeRect(x + .0025 * px, y + .0025 * px, pw - .005 * px, ph - .005 * px); g.lineWidth = lw * .6; g.strokeRect(x + .0038 * px, y + .0038 * px, pw - .0076 * px, ph - .0076 * px);
        if (L) { g.fillStyle = '#231c15'; putLines(g, L, w / 2, y + ph * .42, serif, f => f()); if (A) { const z = fitFont(g, A, pw * .7, w * .045, au, 0); hText(g, A, w / 2, y + ph * .8, z, au); } } }
      rect(.006 * px, lw * 1.2, dark);
    }
  }
  // 封面（只畫書板那一塊；左＝書背那側，上＝書頭）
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
      const pf = tf(o.title, 900, .22), TL = fitLines(g, o.title, w * (pf.cjk ? .7 : .8), w * (pf.cjk ? .078 : .12), pf), ts = TL.size; putLines(g, TL, w / 2, ty, pf, f => f()); g.textBaseline = 'alphabetic';
      if (o.en) { g.font = `500 ${w * .042}px ${G.FONT.sans}`; g.fillText(String(o.en).toUpperCase().split('').join(' '), w / 2, ty + ts * .9); }
      g.fillStyle = Ly === 2 ? (lum(o.color) < 300 ? '#f1ead8' : '#26221d') : ink; g.font = `500 ${w * .045}px ${G.FONT.sans}`; g.fillText(o.author, w / 2, h * .82);
      const lx = w * .5, ly = h * .92, lr = w * .025;
      if (o.logo) g.fillRect(lx - lr, ly - lr, lr * 2, lr * 2); else { g.beginPath(); g.arc(lx, ly, lr, 0, 7); g.fill(); }
      const sx = .006 * px; g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(sx, 0, 1, h); g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(sx + 1, 0, 1, h);   // 離書背 6mm 的封面壓線
      mottle(g, w, h, r, .3); rubEdges(g, w, h, r, o.wearK * .8, [1, 1, 1, .3], px, py);
      return;
    }
    if (!mask) mottle(g, w, h, r, K === 'leather' ? 1 : .7);
    coverType(g, w, h, o, mask, r, px, py, serif);
    if (!mask) rubEdges(g, w, h, r, o.wearK, [1, 1, 1, .15], px, py);   // 書背那側（左）不太會磨
  }

  // 書背：stand＝立在書架上（畫布 x＝由下往上、y＝由左往右），flat＝平放（畫布照常讀，左右＝書長）
  function drawSpine(g, w, h, o, mask) {
    const r = rng(o.seed + 7), K = o.kind, stand = o.spine === 'stand', serif = tf(o.title, 600, .12), cz = serif.cjk ? .78 : 1, L = w, px = w / o.h, py = h / o.arc;   // cz：中文字比英文小一號
    const hp = f => (stand ? 1 - f : f) * L;   // f＝離書頭的比例 → 畫布 x
    if (stand) { g.translate(w, h); g.rotate(Math.PI); }   // 12-11：立著的書改成書頭朝上（world.js STAND），整張書背轉 180° 跟上；下面照原本的座標畫
    const spText = (s, cx, size, font, cy = h / 2 + 1) => { if (stand) vText(g, s, cx + vMeasure(g, s, size, font) / 2, cy, size, font); else { g.textAlign = 'center'; g.textBaseline = 'middle'; hText(g, s, cx, cy, size, font); } };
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
      const font = serif.cjk ? { w: 500, f: G.FONT.sans, tr: .1 } : { w: 700, f: G.FONT.sans }, size = fitFont(g, o.title, L * .46, h * .46 * cz, font, stand); spText(o.title, hp(.34), size, font);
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
        sz *= cz; const maxL = (b - a) * .82; let lines = [txt], size = fitFont(g, txt, maxL, h * sz, serif, stand);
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
      const size = fitFont(g, o.title, L * .46, h * .44 * cz, serif, stand);
      deboss(g, mask, () => spText(o.title, hp(.33), size, serif));
      if (o.sub && stand) { const fs = { w: 500, f: G.FONT.serif }, s2 = fitFont(g, o.sub, L * .14, h * .24, fs, 1); deboss(g, mask, () => spText(o.sub, hp(.86), s2, fs)); }
      else { g.beginPath(); g.arc(hp(.88), h / 2, h * .08, 0, 7); g.fill(); }
    } else if (cs === 'ink') {
      if (!mask) { g.fillStyle = o.band; g.fillRect(Math.min(hp(.08), hp(.2)), 0, Math.abs(hp(.2) - hp(.08)), h); }
      g.fillStyle = mask ? o.blindM : o.ink; const font = serif, size = fitFont(g, o.title, L * .44, h * .44 * cz, font, stand);
      spText(o.title, hp(.46), size, font);
      if (!mask) { g.fillStyle = o.ink; const fs = { w: 600, f: G.FONT.sans }; spText(o.author.split(' ').pop().toUpperCase(), hp(.9), fitFont(g, o.author.split(' ').pop().toUpperCase(), L * .12, h * .22, fs, stand), fs); }
    } else {   // 貼紙標籤
      const a = Math.min(hp(.12), hp(.42)), b = Math.max(hp(.12), hp(.42));
      g.fillStyle = mask ? LABEL_M : '#e9e0ca'; g.fillRect(a, h * .12, b - a, h * .76);
      if (!mask) {
        g.fillStyle = 'rgba(120,90,40,.08)'; g.fillRect(a, h * .12, b - a, h * .76); g.strokeStyle = '#5d4e3e'; g.lineWidth = 1; g.strokeRect(a + 4, h * .2, b - a - 8, h * .6);
        g.fillStyle = '#25201b'; const size = fitFont(g, o.title, (b - a) * .84, h * .4 * cz, serif, stand); spText(o.title, (a + b) / 2, size, serif);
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
  const PAPER = ['#f5eeda', '#efe3c6', '#e8d8b4', '#deca9f'];   // 白、米白、米黃、舊黃
  // o: { kind:'cloth'|'leather'|'paper', color, accent, label, title, en, sub, w, h, th, spine:'stand'|'flat', coverTitle（封面要有書名：書桌那疊）, ao（立在書架上：頂端調暗）, note（工作筆記：手寫書背＋布膠帶，accent＝膠帶色） }
  G.bookLook = o => {
    const kind = o.kind || 'cloth', hard = kind !== 'paper', ct = hard ? .0028 : .0007, jw = hard ? Math.min(.007, o.w * .045) : 0;
    const seed = hashStr(`${o.title}|${kind}|${o.h}|${o.th}`), r = rng(seed ^ 0x5bd1e995), vk = variOf(kind, seed), skin = skinFor(vk), so = skinOpt(vk), rough = vk === 'paper' ? ROUGH.paper : SKV[vk][0];
    const u0 = r(), wearK = Math.max(vk === 'aged' ? .6 : 0, u0 < .33 ? u0 * .25 : .25 + (u0 - .33) * 1.1);   // 三分之一的書幾乎全新
    const gilt = mix(mix('#c9a24f', '#e3c77c', r()), '#7d6236', wearK * .3);   // 燙金每本略不同，舊書偏暗
    const bulge = hard ? Math.min(.004, Math.max(.0015, o.th * .1)) : 0, arc = arcLen(o.th, bulge), stand = o.spine === 'stand';
    const F = [];
    if (kind === 'leather') { const n = 3 + Math.floor(r() * 4), mh = .06 + r() * .03, mt = .1 + r() * .04; for (let i = 0; i < n; i++) F.push(mh + (1 - mh - mt) * i / (n - 1)); }
    r(); const author = o.author || '';   // 書架上的真書用自己的作者（data.js shelfBooks 的 a）；沒給就不印（12-11：不印假名）。r() 照抽一次，其他外觀的亂數順序不變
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
    // 12-11 iPhone：64 本書的封面加起來 120 MB 畫布，iOS 的畫布總量只有三百多 MB，超過就整頁打不開。手機上立著的書看不到封面 → 平常那張只畫 160 像素寬（拿起來照樣重畫成 1000，見下面 hi）
    const cvW = o.spine === 'stand' && matchMedia('(pointer:coarse)').matches && !matchMedia('(pointer:fine)').matches ? 160 : 400, cvH = Math.min(cvW * 2.25, Math.round(cvW * o.h / p.bw));
    const [fc, fm] = two(cvW, cvH, (g, w, h, m) => drawCover(g, w, h, p, m), hard);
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
    const spine = G.bookMat(Object.assign({ map: G.texFrom(sc), mask: sm && lin(G.texFrom(sm)), rough, skin, ao }, so));
    // 12-11：拿在手上時封面重畫成 1000 像素寬（平常 400，立在架上看不到封面；低效模式 640、平常再縮一半），布紋、皮紋加深 → 近看才看得出料子；放回去就放掉
    { let hi = null, hiS = null; const sT0 = spine.map, sM0 = spine.roughnessMap || null; const deep = k => [cc.cov, cc.wear, front, spine].forEach(m => { if (m.userData.bk) m.userData.bk.bkAmt.value = so.amt * k; m.normalScale.setScalar(so.ns * k); });
      front.userData.hi = on => {
        if (on) { if (!hi) { const W2 = G.LOW ? 640 : 1000, H2 = Math.round(W2 * o.h / p.bw), [c2, m2] = two(W2, H2, (g, w, h, m) => drawCover(g, w, h, p, m), hard); hi = [G.texFrom(c2), m2 && lin(G.texFrom(m2))]; hi.forEach(t => { if (t) t.anisotropy = AN(); }); }
          front.map = hi[0]; if (hi[1]) front.roughnessMap = front.metalnessMap = hi[1];
          if (!hiS) { const k = G.LOW ? 1.6 : 2.4, [c3, m3] = two(Math.round(sW * k), Math.round(sH * k), (g, w, h, m) => drawSpine(g, w, h, p, m), hard); hiS = [G.texFrom(c3), m3 && lin(G.texFrom(m3))]; hiS.forEach(t => { if (t) t.anisotropy = AN(); }); }
          spine.map = hiS[0]; if (hiS[1]) spine.roughnessMap = spine.metalnessMap = hiS[1]; deep(kind === 'paper' ? 1 : 1.7); }
        else { front.map = fT; if (fmT) front.roughnessMap = front.metalnessMap = fmT; if (hi) { hi.forEach(t => t && t.dispose()); hi = null; }
          spine.map = sT0; if (sM0) spine.roughnessMap = spine.metalnessMap = sM0; if (hiS) { hiS.forEach(t => t && t.dispose()); hiS = null; } deep(1); }
      }; }
    if (!headMats.length) [['#8a2a22', '#e9dcc0'], ['#2f4a3a', '#e9dcc0'], ['#27384f', '#ece4d0'], ['#6a5a2a', '#efe6cf']].forEach(([a, b]) => {
      const t = G.texFrom(G.canvas(8, 64, g => { for (let y = 0; y < 64; y += 8) { g.fillStyle = a; g.fillRect(0, y, 8, 4); g.fillStyle = b; g.fillRect(0, y + 4, 8, 4); } }));
      t.wrapT = T.RepeatWrapping; t.repeat.set(1, 3); headMats.push(G.M(0xffffff, { map: t, roughness: .6 }));
    });
    holM = holM || G.M(linC('#15100c'), { roughness: 1 });
    const paperC = kind === 'paper' ? '#f4eede' : PAPER[Math.min(3, Math.floor(wearK * 2.6 + r() * 1.4))];
    return { kind, hard, ct, jw, bulge, cov: cc.cov, wear: cc.wear, front, spine, hol: holM, head: hard ? headMats[seed % headMats.length] : null,
      pages: G.bookPagesMat(paperC, ao), paper: paperC, seed, age: wearK, uvo: [r() * .05, r() * .05, r() < .5 ? 1 : 0],
      bandsZ: F.map(f => f * o.h - o.h / 2) };
  };
})();

/* 12-11 書頁：紙要像紙。紙的凹凸（細纖維）一張共用的法線圖；攤開時兩頁從書溝拱起來（真的書這樣），頭尾補一片紙邊 */
G.paperNormal = () => {
  if (G._paperN !== undefined) return G._paperN; if (G.LOW) return (G._paperN = null);
  const N = 512, H = new Float32Array(N * N); let sd = 7; const R = () => (sd = (Math.imul(sd, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (let i = 0; i < N * N; i++) H[i] = R() * .3;
  { const ph = [R() * 6.28, R() * 6.28, R() * 6.28, R() * 6.28]; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const a = x / N * 6.2832, b = y / N * 6.2832; H[y * N + x] += 1.7 * (Math.sin(a * 2 + ph[0]) * Math.sin(b + ph[1]) + .6 * Math.sin(a * 3 + b * 2 + ph[2]) + .4 * Math.sin(b * 5 + ph[3]) * Math.sin(a)); } }   // 慢的起伏：紙受潮後微微不平
  for (let k = 0; k < 2600; k++) { let x = R() * N, y = R() * N, a = R() * 6.28, v = .35 + R() * .5; for (let j = 0; j < 26; j++) { const q = ((y | 0) & (N - 1)) * N + ((x | 0) & (N - 1)); H[q] += v * .13; a += (R() - .5) * .35; x += Math.cos(a); y += Math.sin(a); } }
  const c = G.canvas(N, N, g => { const im = g.createImageData(N, N), d = im.data, at = (x, y) => H[(y & (N - 1)) * N + (x & (N - 1))];
    const sm = (x, y) => (at(x, y) * 2 + at(x - 1, y) + at(x + 1, y) + at(x, y - 1) + at(x, y + 1)) / 6;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const dx = sm(x + 1, y) - sm(x - 1, y), dy = sm(x, y + 1) - sm(x, y - 1), q = (y * N + x) * 4; d[q] = 128 - dx * 110; d[q + 1] = 128 + dy * 110; d[q + 2] = 255; d[q + 3] = 255; } g.putImageData(im, 0, 0); });
  const t = new G.T.Texture(c); t.needsUpdate = true; t.anisotropy = 4; return (G._paperN = t);
};
// 襯頁：精裝書翻開封面，左邊貼在封面內側的那張（書溝在右邊）
G.endpaper = (g, w, h, seed, col) => {
  // 12-11：襯頁一律素色紙。梳紋試過兩版：原版太鮮豔、花樣太大；縮小壓灰後像毛衣布料 → 不用花紋，只留紙本身的雲斑與紙紋
  // 12-12：雲斑太大太重，佔了翻開畫面的一半、像一塊毛氈 → 素色直紋紙：雲斑只留很淡的幾塊；細直紋（簾紋）＋幾道橫的鏈紋；
  //        三邊一圈壓痕（底下是封皮折進來的包邊，襯紙貼過去高起一階，兩個角斜接）；書溝一道折痕和幾條細皺；外緣摸舊發亮。一套畫法，只變顏色和種子
  g.fillStyle = col || '#3f3229'; g.fillRect(0, 0, w, h);
  let q = (seed >>> 0) || 7; const R = () => (q = (Math.imul(q, 1664525) + 1013904223) >>> 0) / 4294967296;
  const LT = a => `rgba(255,242,218,${a})`, DK = a => `rgba(0,0,0,${a})`;
  for (let i = 0; i < 7; i++) { const x = R() * w, y = R() * h, rr = (.3 + R() * .4) * w, gr = g.createRadialGradient(x, y, 0, x, y, rr), dk = R() < .5; gr.addColorStop(0, dk ? DK(.03) : LT(.016)); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
  g.save(); g.globalCompositeOperation = 'multiply'; g.globalAlpha = .6; const im = G.IMG['paper.webp']; if (im) g.drawImage(im, 0, 0, w, h); g.restore();
  for (let x = R() * 4; x < w; x += 4) { g.fillStyle = DK(.018 + R() * .034); g.fillRect(x, 0, 1.1, h); g.fillStyle = LT(.008 + R() * .014); g.fillRect(x + 2, 0, 1, h); }                 // 直紋，約 1 公釐一道
  for (let y = h * .05 + R() * 30; y < h; y += 112 + R() * 8) { g.fillStyle = LT(.022); g.fillRect(0, y, w, 1.6); g.fillStyle = DK(.02); g.fillRect(0, y + 1.6, w, 1); }                 // 鏈紋，約 2.5 公分一道
  // 包邊壓痕：上、下、書口三邊往裡約 1.1 公分
  const t = w * .082, y1 = h - t;
  g.fillStyle = LT(.035); g.fillRect(0, 0, w, t); g.fillRect(0, y1, w, t); g.fillRect(0, t, t, y1 - t);
  const step = (ax, ay, bx, by, nx, ny) => { g.lineWidth = 1.5; g.strokeStyle = LT(.11); g.beginPath(); g.moveTo(ax - nx, ay - ny); g.lineTo(bx - nx, by - ny); g.stroke(); g.lineWidth = 2; g.strokeStyle = DK(.13); g.beginPath(); g.moveTo(ax + nx, ay + ny); g.lineTo(bx + nx, by + ny); g.stroke();
    const gr = g.createLinearGradient(ax, ay, ax + nx * 9, ay + ny * 9); gr.addColorStop(0, DK(.08)); gr.addColorStop(1, DK(0)); g.fillStyle = gr; g.fillRect(Math.min(ax, bx), Math.min(ay, by) - (ny < 0 ? 9 : 0), nx ? 9 : bx - ax, ny ? 9 : by - ay); };
  step(t, t, w, t, 0, 1.3); step(t, y1, w, y1, 0, -1.3); step(t, t, t, y1, 1.3, 0);
  g.lineWidth = 1.2; [[0, 0, t, t], [0, h, t, y1]].forEach(([ax, ay, bx, by]) => { g.strokeStyle = DK(.14); g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke(); g.strokeStyle = LT(.07); g.beginPath(); g.moveTo(ax + 1.4, ay); g.lineTo(bx + 1.4, by); g.stroke(); });   // 兩個角：包邊斜接的那條縫
  // 書溝：封面一開一合，襯紙在這裡折出一道溝，旁邊幾條細皺
  const hx = w * .955; { const gr = g.createLinearGradient(hx - 7, 0, hx + 7, 0); gr.addColorStop(0, DK(0)); gr.addColorStop(.42, DK(.2)); gr.addColorStop(.5, DK(.3)); gr.addColorStop(.62, LT(.1)); gr.addColorStop(1, LT(0)); g.fillStyle = gr; g.fillRect(hx - 7, 0, 14, h); }
  for (let i = 0; i < 22; i++) { const y = R() * h, l = 5 + R() * 16; g.strokeStyle = DK(.06 + R() * .1); g.lineWidth = .8; g.beginPath(); g.moveTo(hx - l * R(), y); g.lineTo(hx + l, y + (R() - .5) * 5); g.stroke(); }
  // 外緣和兩個外角摸舊
  [[0, 0, 12, 0], [0, 0, 0, 10], [0, h, 0, h - 10]].forEach(([x0, y0, x1, y1]) => { const gr = g.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, LT(.09)); gr.addColorStop(1, LT(0)); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  [[0, 0], [0, h]].forEach(([x, y]) => { const gr = g.createRadialGradient(x, y, 0, x, y, w * .11); gr.addColorStop(0, LT(.13)); gr.addColorStop(1, LT(0)); g.fillStyle = gr; g.fillRect(0, y ? h - w * .11 : 0, w * .11, w * .11); });
  for (let i = 0; i < 60; i++) { g.fillStyle = R() < .6 ? DK(R() * .12) : LT(R() * .08); g.fillRect(R() * w, R() * h, 1 + R() * 1.6, 1 + R() * 1.6); }
};
// 扉頁：書名、作者、一道線、一個小記號；note＝主人用鉛筆寫的一行
G.titlePage = o => (g, w, h) => {
  const f = G.FONT.serif, cx = w / 2, BT = G.bookText, tfn = BT.tf(o.t || '', 600, .26); g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = '#2a2420';
  // 12-11：書名原本 58 像素、最粗的字重，像海報；中文改明體 40 像素、字距拉開，英文 48 像素字重 600
  let z = tfn.cjk ? 40 : 48, ls; for (; z > 22; z -= 2) { g.font = `${tfn.w} ${z}px ${tfn.f}`; ls = G.wrap(g, o.t || '', w * .74 / (1 + (tfn.tr || 0))); if (ls.length <= 3) break; }
  let y = h * .27; ls.forEach(l => { BT.hText(g, l.trim(), cx, y, z, Object.assign({}, tfn, { fat: tfn.cjk ? .012 : 0 })); y += z * (tfn.cjk ? 1.55 : 1.3); });
  g.fillStyle = '#5a4a3a'; g.fillRect(cx - 46, y - z * .35, 92, 1.5); g.save(); g.translate(cx, y - z * .35 + .75); g.rotate(Math.PI / 4); g.fillRect(-5, -5, 10, 10); g.restore();
  if (o.a) { g.fillStyle = '#4a3e33'; g.font = `500 27px ${f}`; g.fillText(o.a, cx, y + 36); }
  if (o.imprint) { g.fillStyle = '#4a3e33'; g.font = `400 21px ${f}`; const il = G.wrap(g, o.imprint, w * .72); il.forEach((l, i) => g.fillText(l.trim(), cx, h * .9 - (il.length - 1 - i) * 30)); }
  if (o.note) { g.fillStyle = 'rgba(48,50,58,.94)'; g.font = `29px ${G.FONT.hand}`; g.save(); g.translate(cx, h * .64); g.rotate(-.018); G.wrap(g, o.note, w * .68).forEach((l, i) => g.fillText(l, 0, i * 42)); g.restore(); }
  else { g.strokeStyle = '#5a4a3a'; g.lineWidth = 1.5; g.beginPath(); g.arc(cx, h * .76, 15, 0, 7); g.stroke(); g.fillStyle = '#5a4a3a'; g.save(); g.translate(cx, h * .76); g.rotate(Math.PI / 4); g.fillRect(-5, -5, 10, 10); g.restore(); }
  g.textAlign = 'left';
};
G.makeBook = o => {
  const T = G.T, { M, canvas, FONT } = G;
  const L = o.look || null, hard = !!(L && L.hard);
  const w = o.w, h = o.h, th = o.th, ct = L ? L.ct : (o.ct || Math.min(.004, th * .14)), B = th - ct * 2;
  // 書頁塊的範圍：精裝書板比書頁大（飄口），平裝幾乎齊平；舊樣式（資料夾、筆記本、郵票冊）照原本尺寸
  const sq = hard ? Math.min(.003, h * .012) : L ? .0004 : .004, sqF = hard ? sq : L ? .0004 : .0045;
  const bx0 = hard ? .001 : .0005, bx1 = w - sqF, bW = bx1 - bx0, bH = h - 2 * sq;
  const jw = L ? L.jw : 0, bulge = hard ? L.bulge : 0, uvo = L ? L.uvo : null;
  // 頁面：呼叫端照 pageW × pageH 的座標畫（預設寬 640）；實際畫布放大 PK 倍，拉近看字才不糊（12-11）
  const pageW = o.pageRes || 640, pageH = Math.round(pageW * h / w), PK = Math.max(1, (G.LOW ? 640 : matchMedia('(pointer:coarse)').matches ? 900 : 1216) / pageW);   // 電腦 1216、手機 900、低效 640 像素寬
  const root = new T.Group(), vis = new T.Group(); root.add(vis);
  const nodes = {}; root.userData.nodes = nodes; root.userData.visual = vis;
  const shadow = m => { m.castShadow = m.receiveShadow = true; return m; };
  const seed0 = G.bookHash(`${(L && L.seed) || o.color || ''}|${w}|${h}|${th}`), rnd = s => () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
  const age = L ? Math.min(1, L.age || 0) : .3, paperTint = o.paper || (L && L.paper) || '#f4ecdb';

  /* ---- 頁面畫布（12-11：翻開才畫、放回去就丟；原本 71 本書的每一頁一開始就全畫好放著） ---- */
  const paperBg = (g, i) => {
    const R = rnd(seed0 + i * 977 + 13), gutR = i % 2 === 0;   // 偶數頁在左，書溝在它的右邊
    G.paperFill(g, pageW, pageH, paperTint);
    g.save(); g.globalCompositeOperation = 'multiply'; g.globalAlpha = .75; g.fillStyle = paperTint; g.fillRect(0, 0, pageW, pageH); g.restore();
    // 往書溝暗下去（真的弧度由模型負責，這裡只補紙與紙之間照不到光的那一點）
    const gx = gutR ? pageW : 0, dir = gutR ? -1 : 1;
    let gr = g.createLinearGradient(gx, 0, gx + dir * pageW * .2, 0); gr.addColorStop(0, 'rgba(70,48,26,.2)'); gr.addColorStop(.35, 'rgba(70,48,26,.07)'); gr.addColorStop(1, 'rgba(70,48,26,0)'); g.fillStyle = gr; g.fillRect(0, 0, pageW, pageH);
    gr = g.createLinearGradient(gx, 0, gx + dir * pageW * .025, 0); gr.addColorStop(0, 'rgba(40,26,14,.34)'); gr.addColorStop(1, 'rgba(40,26,14,0)'); g.fillStyle = gr; g.fillRect(0, 0, pageW, pageH);
    // 三個外緣泛黃（舊書比較明顯）
    const ek = .05 + .2 * age, ew = pageW * (.05 + .05 * age), tone = a => `rgba(150,105,48,${a})`;
    [[gutR ? 0 : pageW, 0, gutR ? ew : pageW - ew, 0], [0, 0, 0, ew], [0, pageH, 0, pageH - ew]].forEach(([x0, y0, x1, y1]) => { const q = g.createLinearGradient(x0, y0, x1, y1); q.addColorStop(0, tone(ek)); q.addColorStop(.5, tone(ek * .3)); q.addColorStop(1, tone(0)); g.fillStyle = q; g.fillRect(0, 0, pageW, pageH); });
    // 紙裡的雜點、舊書的黃斑
    for (let k = 0; k < 140; k++) { g.fillStyle = `rgba(110,82,46,${R() * .05})`; g.fillRect(R() * pageW, R() * pageH, 1 + R() * 2, 1 + R() * 2); }
    if (age > .45) for (let k = 0, n = Math.round((age - .4) * 46); k < n; k++) { const x = R() * pageW, y = R() * pageH, rr = 2 + R() * R() * 12, q = g.createRadialGradient(x, y, 0, x, y, rr); q.addColorStop(0, `rgba(150,96,40,${.06 + R() * .1})`); q.addColorStop(1, 'rgba(150,96,40,0)'); g.fillStyle = q; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
    // 12-10 橫線筆記紙（o.ruled）：淡藍橫線每 9.5 公釐、頁首空 2.6 公分、書口那側一條淡紅邊線；線圈本（o.spiral）在裝訂那側打一排孔，孔距跟線圈一樣
    if (o.ruled) { const RL = rule, bindR = i % 2 === 0;
      g.strokeStyle = 'rgba(96,140,180,.42)'; g.lineWidth = Math.max(1, pageW / 640 * 1.3); g.beginPath(); for (let y = RL.top; y < pageH - RL.gap * .6; y += RL.gap) { g.moveTo(0, y); g.lineTo(pageW, y); } g.stroke();
      const mx = bindR ? pageW - RL.margin : RL.margin; g.strokeStyle = 'rgba(200,80,80,.45)'; g.beginPath(); g.moveTo(mx, 0); g.lineTo(mx, pageH); g.stroke();
      if (o.spiral) { const pxm = pageW / bW, hx = bindR ? pageW - .0062 * pxm : .0062 * pxm, rr = .0024 * pxm;
        spiralZ.forEach(z => { const y = (bH / 2 - z) * pxm; const hg = g.createRadialGradient(hx, y - rr * .3, rr * .2, hx, y, rr); hg.addColorStop(0, 'rgba(40,30,22,.55)'); hg.addColorStop(1, 'rgba(40,30,22,.3)'); g.fillStyle = hg; g.beginPath(); g.arc(hx, y, rr, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1; g.beginPath(); g.arc(hx, y + 1, rr, .3, 2.8); g.stroke(); }); } }
  };
  // 線圈位置（沿書高，書的中心為 0）：每 8.5 公釐一圈（3:1），頁上的孔對著它
  const spiralZ = []; if (o.spiral) { const n = Math.floor((h - .016) / .0085); for (let k = 0; k <= n; k++) spiralZ.push(-n * .0085 / 2 + k * .0085); }
  const rule = { gap: pageH * .0095 / h, top: pageH * .026 / h, margin: pageW * .018 / w };   // 公分換成像素（寬行距 9.5 公釐：手寫待辦字比較大）
  const pages = (o.pages || []).slice(); if (pages.length % 2) pages.push({ html: '' });
  const pageTex = [];
  const mkPage = i => {
    const p = pages[i], c = canvas(Math.round(pageW * PK), Math.round(pageH * PK), g => {
      g.scale(PK, PK); paperBg(g, i);
      if (p.draw) { g.save(); p.draw(g, pageW, pageH, rule, i); g.restore(); }
      if (p.end) { const gx = i % 2 ? 0 : pageW, gr = g.createLinearGradient(gx, 0, gx + (i % 2 ? 1 : -1) * pageW * .12, 0); gr.addColorStop(0, 'rgba(20,12,6,.5)'); gr.addColorStop(1, 'rgba(20,12,6,0)'); g.fillStyle = gr; g.fillRect(0, 0, pageW, pageH); }   // 襯頁：貼在封面內側，書溝那邊壓進去比較暗
      if (p.draw && !p.plain && !o.ruled) { g.fillStyle = '#8a7c69'; g.font = `20px ${FONT.serif}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText(String(i + 1), pageW / 2, pageH - 28); }
    });
    return G.texFrom(c);
  };
  const blankTex = (G._blankTex || (G._blankTex = {}))[paperTint] || (G._blankTex[paperTint] = G.texFrom(canvas(256, 256, g => G.paperFill(g, 256, 256, paperTint))));   // 同一種紙色共用一張（原本六十幾本各一張）
  const tex = i => (i < 0 || i >= pages.length) ? blankTex : (pageTex[i] || (pageTex[i] = mkPage(i)));
  const n = pages.length, spreads = n / 2;

  /* ---- 材質 ---- */
  // 12-11 資料夾、筆記本、郵票冊（沒有 look 的舊樣式）：封底和封面內側原本是純色平面 → o.skin＝封面料子（board、leather…，跟書同一批圖）、o.backCanvas＝封底的圖、o.inner＝封面內側貼的紙色
  const sk = !L && o.skin ? G.bookSkin(o.skin) : null, skO = sk ? { skin: sk, amt: o.skinAmt ?? .4, ns: o.skinNs ?? .5, rough: o.rough ?? .75 } : null;
  const skM = (cv, col) => sk ? G.bookMat(Object.assign(cv ? { map: G.texFrom(cv) } : { color: col }, skO)) : cv ? M(0xffffff, { map: G.texFrom(cv), roughness: o.rough ?? .75 }) : M(col, { roughness: o.rough ?? .75 });
  const covM = L ? L.cov : (o.coverMat || skM(null, o.color || '#3c5a7a'));
  const edgeM = L ? L.pages : G.bookPagesMat(null);
  const frontM = L ? L.front : o.coverCanvas ? skM(o.coverCanvas) : covM;
  const spineM = L ? L.spine : o.spineCanvas ? skM(o.spineCanvas) : covM;
  const backM = !L && o.backCanvas ? skM(o.backCanvas) : covM, innerM = !L && o.inner ? M(0xffffff, { map: G.texFrom(canvas(256, 256, g => { const im = G.IMG && G.IMG['paper.webp']; g.fillStyle = o.inner; g.fillRect(0, 0, 256, 256); if (im) { g.globalCompositeOperation = 'multiply'; g.globalAlpha = .7; g.drawImage(im, 0, 0, 256, 256); } })), roughness: .92 }) : covM;
  const paperN = G.paperNormal ? G.paperNormal() : null;
  const pageMat = side => { const m = new T.MeshStandardMaterial({ map: blankTex, roughness: .93, side: side ?? T.FrontSide }); if (paperN) { m.normalMap = paperN; m.normalScale.set(.4, .4); } return m; };

  /* ---- 書頁塊（12-11 重做）----
     原本是一個方塊上面貼一張平的頁面，攤開像兩塊板子。現在照「一疊紙」算形狀：
     每張紙從書溝出發，在書溝那頭被裝訂壓低、往外一小段爬回整疊的高度（上面的紙爬得多、下面的少），紙長不變 →
     攤開時頁面往書溝彎下去，書口自然變成斜的（上面的紙多繞了一段路，邊緣往內縮）；合起來時就是整齊的一塊（圓背精裝的書口微微內凹）。
     斷面（書頭、書尾）和書口用 a 貼圖方向＝一張張紙；最上面那張另外一個網格，貼頁面內容。
     座標：x＝離書溝（0～bW）、y＝離書板內側（0～這疊的厚度）；mir＝封面那一半（掛在封面底下，y 反過來）。 */
  const NS = 24, NT = 4, nRow = NS + 1, SF = Array.from({ length: nRow }, (_, i) => Math.pow(i / NS, 1.8)), PW = 2.2;
  function mkStack(mir, parent, yBase) {
    const sg = mir ? -1 : 1, nCap = nRow * (NT + 1), nV = nCap * 2 + (NT + 1) * 2;
    const pos = new Float32Array(nV * 3), nor = new Float32Array(nV * 3), um = new Float32Array(nV * 2), idx = [];
    const tri = (a, b, c, f) => f ? idx.push(a, c, b) : idx.push(a, b, c);
    for (let cap = 0; cap < 2; cap++) for (let j = 0; j < NT; j++) for (let i = 0; i < NS; i++) { const a = cap * nCap + j * nRow + i, b = a + 1, c = a + nRow, d = c + 1, f = (cap === 0) !== mir; tri(a, b, d, f); tri(a, d, c, f); }
    const fe = nCap * 2; for (let j = 0; j < NT; j++) { const a = fe + j * 2, b = a + 1, c = a + 2, d = a + 3; tri(a, c, b, mir); tri(b, c, d, mir); }
    const bs = new T.Sphere(new T.Vector3(bx0 + bW / 2, yBase + sg * B / 2, 0), Math.hypot(bW, B, bH) / 2 * 1.15), bb = new T.Box3(new T.Vector3(bx0 - .004, Math.min(yBase, yBase + sg * B), -bH / 2), new T.Vector3(bx0 + bW, Math.max(yBase, yBase + sg * B), bH / 2));
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); const ua = new T.BufferAttribute(um, 2); g.setAttribute('uv', ua); g.setAttribute('uvm', ua); g.setIndex(idx);
    g.boundingSphere = bs; g.boundingBox = bb;
    const mesh = shadow(new T.Mesh(g, edgeM)); parent.add(mesh);
    // 最上面那一頁
    const tp = new Float32Array(nRow * 6), tn = new Float32Array(nRow * 6), tu = new Float32Array(nRow * 4), ti = [];
    for (let i = 0; i < NS; i++) { const a = i * 2, b = a + 1, c = a + 2, d = a + 3; if (mir) ti.push(a, c, b, b, c, d); else ti.push(a, b, c, b, d, c); }
    for (let i = 0; i < nRow; i++) { const u = mir ? 1 - SF[i] : SF[i]; tu.set([u, 1, u, 0], i * 4); }
    const tg = new T.BufferGeometry(); tg.setAttribute('position', new T.BufferAttribute(tp, 3)); tg.setAttribute('normal', new T.BufferAttribute(tn, 3)); tg.setAttribute('uv', new T.BufferAttribute(tu, 2)); tg.setIndex(ti);
    tg.boundingSphere = bs; tg.boundingBox = bb;
    const top = new T.Mesh(tg, pageMat()); top.receiveShadow = true; top.visible = false; parent.add(top);
    const rows = Array.from({ length: NT + 1 }, () => new Float32Array(nRow * 2));
    // H＝這疊多厚；gh＝書溝那頭最上面那張的高度；k＝攤開的程度（0 合著、1 攤平）；xg＝書溝那一點離這疊起點多遠（兩邊的頁面要在同一條線上碰頭）；conc＝合著時書口內凹多少
    function update(H, gh, k, xg, conc) {
      const D = Math.max(0, H - gh) * k, a = Math.min(bW * .5, Math.max(.006, D * 1.7 + .006));
      for (let j = 0; j <= NT; j++) {
        const t = j / NT, Lj = bW - conc * 4 * t * (1 - t), dj = D * t, row = rows[j]; let x = 0, s = 0;
        for (let i = 0; i < nRow; i++) {
          const sT = SF[i] * Lj;
          for (let q = 0; q < 3 && sT > s; q++) { const ds = (sT - s) / (3 - q), u = x / a, sl = u < 1 ? dj * PW * Math.pow(1 - u, PW - 1) / a : 0; x += ds / Math.sqrt(1 + sl * sl); s += ds; }
          const u = x / a, e = u < 1 ? 1 - u : 0;
          row[i * 2] = x + k * t * xg * e * e; row[i * 2 + 1] = t * H - (e ? dj * Math.pow(e, PW) : 0);
        }
      }
      for (let cap = 0; cap < 2; cap++) { const z = cap ? bH / 2 : -bH / 2;
        for (let j = 0; j <= NT; j++) for (let i = 0; i < nRow; i++) { const q = cap * nCap + j * nRow + i, row = rows[j];
          pos[q * 3] = bx0 + row[i * 2]; pos[q * 3 + 1] = yBase + sg * row[i * 2 + 1]; pos[q * 3 + 2] = z; nor[q * 3] = nor[q * 3 + 1] = 0; nor[q * 3 + 2] = cap ? 1 : -1;
          um[q * 2] = SF[i] * bW + cap * .037; um[q * 2 + 1] = j / NT * H; } }
      for (let j = 0; j <= NT; j++) { const r0 = rows[Math.max(0, j - 1)], r1 = rows[Math.min(NT, j + 1)], dx = r1[NS * 2] - r0[NS * 2], dy = r1[NS * 2 + 1] - r0[NS * 2 + 1], ln = Math.hypot(dx, dy) || 1, X = rows[j][NS * 2], Y = rows[j][NS * 2 + 1];
        for (let e = 0; e < 2; e++) { const q = fe + j * 2 + e; pos[q * 3] = bx0 + X; pos[q * 3 + 1] = yBase + sg * Y; pos[q * 3 + 2] = e ? bH / 2 : -bH / 2; nor[q * 3] = dy / ln; nor[q * 3 + 1] = -sg * dx / ln; nor[q * 3 + 2] = 0; um[q * 2] = e ? bH : 0; um[q * 2 + 1] = j / NT * H + .011; } }
      const rt = rows[NT];
      for (let i = 0; i < nRow; i++) { const i0 = Math.max(0, i - 1), i1 = Math.min(NS, i + 1), tx = rt[i1 * 2] - rt[i0 * 2], ty = rt[i1 * 2 + 1] - rt[i0 * 2 + 1], ln = Math.hypot(tx, ty) || 1;
        for (let e = 0; e < 2; e++) { const q = i * 2 + e; tp[q * 3] = bx0 + rt[i * 2]; tp[q * 3 + 1] = yBase + sg * rt[i * 2 + 1]; tp[q * 3 + 2] = e ? bH / 2 : -bH / 2; tn[q * 3] = -ty / ln; tn[q * 3 + 1] = sg * tx / ln; tn[q * 3 + 2] = 0; } }
      g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = g.attributes.uv.needsUpdate = true;
      tg.attributes.position.needsUpdate = tg.attributes.normal.needsUpdate = true;
    }
    return { mesh, top, update, topRow: rows[NT] };
  }

  /* ---- 後半（封底 + 右頁塊） ---- */
  const back = new T.Group(); vis.add(back); nodes.Back = back;
  if (L) {   // 材質槽：0 布／皮、1 磨白的邊
    const parts = [G.bookBox(w - jw, ct, h, jw + (w - jw) / 2, ct / 2, 0, [1, 0, 0, 0, 1, 1])];
    if (hard) parts.push(G.bookBox(jw + .0004, ct * .55, h, jw / 2 + .0002, ct * .725, 0, 0));   // 書槽：比書板薄、往內凹
    back.add(shadow(new T.Mesh(G.bookUvShift(G.bookMerge(parts), uvo), [L.cov, L.wear])));
  } else back.add(shadow(new T.Mesh(G.bookMerge([G.bookBox(w, ct, h, w / 2, ct / 2, 0, [0, 0, 2, 1, 0, 0])]), [covM, backM, innerM])));   // 封底：外面（-y）貼封底圖、裡面（+y）是內襯紙
  const SR = mkStack(false, back, ct), rTop = SR.top;
  // 書背：打開時繞書脊中線轉 90°、降到書頁底下（變成書溝底下那一條）。12-11：平裝和舊樣式的書背原本打開後還直直站在書溝中間，一起改成躺平
  const spG = new T.Group(); spG.position.set(0, th / 2, 0); vis.add(spG);
  let spine;
  if (hard) spine = shadow(new T.Mesh(G.bookUvShift(G.bookSpineGeo(th, h, bulge, 1, 0, { hol: 2, bands: L.bandsZ }), uvo), [L.cov, L.spine, L.hol]));   // 圓書背
  else if (L) spine = shadow(new T.Mesh(G.bookUvShift(G.bookMerge([G.bookBox(ct * 1.2, th, h, -ct * .6, th / 2, 0, [0, 1, 0, 0, 0, 0])]), uvo), [L.cov, L.spine]));   // 平裝：平的書背
  else spine = shadow(new T.Mesh(G.bookMerge([G.bookBox(ct * 1.2, th, h, -ct * .6, th / 2, 0, [0, 1, 0, 0, 0, 0])]), [covM, spineM]));   // 書背的面朝 -x
  spine.position.y = -th / 2; spG.add(spine); nodes.Spine = spine;
  if (o.spiral) spine.visible = false;   // 線圈本沒有書背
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
    front.add(shadow(new T.Mesh(G.bookMerge([G.bookBox(w, ct, h, w / 2, th / 2 - ct / 2, 0, [0, 0, 1, 2, 0, 0])]), [covM, frontM, innerM])));   // 封面：外面（+y）貼封面圖、裡面（-y）是內襯紙
  }
  const SL = mkStack(true, front, th / 2 - ct), lTop = SL.top;
  if (o.spiral) {
    // 12-10：原本整本只有 10 圈、稀稀落落；真的線圈本每 8.5 公釐一圈（spiralZ），頁上的孔對著圈
    const rg = new T.TorusGeometry(Math.max(.006, th * .55), .0009, 6, 16), rm = M(0x2a2a2a, { metalness: .7, roughness: .35 });
    spiralZ.forEach(z => { const r = new T.Mesh(rg, rm); r.position.set(-.002, th / 2, z); r.rotation.x = .15; r.castShadow = true; vis.add(r); });
  }

  /* ---- 翻動中的那一頁：正反面共用同一組位置，背面的 u 左右相反（原本是每頁再複製一張左右相反的貼圖） ---- */
  const tpos = new Float32Array(nRow * 6), tuvA = new Float32Array(nRow * 4), tuvB = new Float32Array(nRow * 4), tidx = [];
  for (let i = 0; i < nRow; i++) { tuvA.set([SF[i], 1, SF[i], 0], i * 4); tuvB.set([1 - SF[i], 1, 1 - SF[i], 0], i * 4); if (i < NS) { const a = i * 2; tidx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  const tPosA = new T.BufferAttribute(tpos, 3), tgA = new T.BufferGeometry(), tgB = new T.BufferGeometry();
  [[tgA, tuvA], [tgB, tuvB]].forEach(([g, u]) => { g.setAttribute('position', tPosA); g.setAttribute('uv', new T.BufferAttribute(u, 2)); g.setIndex(tidx); g.boundingSphere = new T.Sphere(new T.Vector3(0, th / 2, 0), Math.hypot(bW + .01, bH / 2) * 1.1); });
  const turnFrontM = pageMat(T.FrontSide), turnBackM = pageMat(T.BackSide);
  [turnFrontM, turnBackM].forEach(m => { m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -4; });
  const turnA = new T.Mesh(tgA, turnFrontM), turnB = new T.Mesh(tgB, turnBackM); turnA.castShadow = true;
  const turnG = new T.Group(); turnG.add(turnA, turnB); turnG.visible = false; vis.add(turnG);

  /* ---- 狀態 ---- */
  let spread = 0, target = 0, openK = 0, openT = 0, turn = null, dirty = true, idle = false;
  const flat = !!o.spiral;   // 線圈本的紙是一張張獨立的，攤開就是平的
  // 放回去以後：頁面畫布和顯示卡上的那一份都放掉（下次翻開再畫）。等書完全合上（頁面不再畫）才放；中途又被拿起來就不放
  const freePages = () => { pageTex.forEach(t => { if (t) { t.dispose(); if (t.image) t.image.width = t.image.height = 0; } }); pageTex.length = 0; [lTop, rTop, turnA, turnB].forEach(m => { m.material.map = blankTex; }); dirty = true; };
  root.userData.freeGpu = () => { const go = k => { if (openT) return; if ((openK > .01 || turn) && k < 40) return setTimeout(() => go(k + 1), 150); freePages(); }; go(0); };
  // 拿起來時封面、書背換成高解析的圖，放回去換回來（見 G.bookLook）；書頁也在這時候放掉
  root.userData.coverHi = on => { if (L && L.front && L.front.userData.hi) L.front.userData.hi(on); if (!on) root.userData.freeGpu(); };
  let held = false, cK = 0;
  root.userData.hold = v => { held = !!v; idle = false; };
  root.userData.closed = () => idle;   // 闔著、沒有在動（合併繪製用，batch.js）
  let kB = -1, kK = -1, kT = -9;
  const tsR = new Float32Array(nRow * 2), tsL = new Float32Array(nRow * 2);   // 兩邊最上面那張紙在書的座標裡的位置（翻頁的那一張從這邊的形狀變到那邊的形狀）
  function setStacks(p, k) {
    const bL = Math.max(.0008, B * p), bR = Math.max(.0008, B - bL), th0 = front.rotation.z;
    if (Math.abs(bL - kB) < 1e-6 && Math.abs(k - kK) < 1e-4 && Math.abs(th0 - kT) < 1e-4) return;
    kB = bL; kK = k; kT = th0;
    const kk = flat ? 0 : k, gh = Math.min(.3 * Math.max(bL, bR) + .0008, .8 * Math.min(bL, bR)), sn = Math.sin(th0), cs = Math.cos(th0);
    SR.update(bR, gh, kk, -bx0, hard ? bulge * .7 * (1 - k) : 0);
    SL.update(bL, gh, kk, (ct + gh - th / 2) * sn - bx0, 0);
    for (let i = 0; i < nRow; i++) {
      tsR[i * 2] = bx0 + SR.topRow[i * 2]; tsR[i * 2 + 1] = ct + SR.topRow[i * 2 + 1];
      const lx = bx0 + SL.topRow[i * 2], ly = th / 2 - ct - SL.topRow[i * 2 + 1]; tsL[i * 2] = lx * cs - ly * sn; tsL[i * 2 + 1] = th / 2 + lx * sn + ly * cs;
    }
  }
  function showSpread() {
    lTop.material.map = tex(spread * 2); rTop.material.map = tex(spread * 2 + 1); dirty = false;
  }
  // e＝這一頁從右邊（0）到左邊（1）走了多少；每一小段的方向從右邊那張的形狀內插到左邊那張的形狀，中途再加一點彎（外側的紙角帶頭）
  function layoutTurn(e, t, dir) {
    const bend = Math.sin(t * Math.PI) * .5 * dir;
    let x = tsR[0] + (tsL[0] - tsR[0]) * e, y = tsR[1] + (tsL[1] - tsR[1]) * e + .0003;
    for (let i = 0; i < nRow; i++) {
      tpos.set([x, y, -bH / 2, x, y, bH / 2], i * 6);
      if (i < NS) {
        const aR = Math.atan2(tsR[i * 2 + 3] - tsR[i * 2 + 1], tsR[i * 2 + 2] - tsR[i * 2]); let aL = Math.atan2(tsL[i * 2 + 3] - tsL[i * 2 + 1], tsL[i * 2 + 2] - tsL[i * 2]); if (aL < -Math.PI / 2) aL += Math.PI * 2;
        const um = (SF[i] + SF[i + 1]) / 2, a = aR + (aL - aR) * e + bend * 1.5 * um, len = (SF[i + 1] - SF[i]) * (bW - .0008);
        x += Math.cos(a) * len; y += Math.sin(a) * len;
      }
    }
    tPosA.needsUpdate = true; tgA.computeVertexNormals(); tgB.setAttribute('normal', tgA.attributes.normal);
  }

  root.userData.open = v => { openT = v ? 1 : 0; idle = false; if (v) AU.play('page', null); if (!v) { spread = 0; target = 0; turn = null; turnG.visible = false; dirty = true; } };
  // 翻頁：可以點（自動翻完），也可以拖（頁面跟著手走，放開時過半就翻過去，不然彈回來）
  function begin(d) {
    if (turn) { if (turn.manual && turn.d === d) { turn.peek = false; return true; } return false; }
    if (openK < .8 || !openT) return false;
    const ns = spread + d; if (ns < 0 || ns >= spreads) return false;
    if (d > 0) { turnFrontM.map = tex(spread * 2 + 1); turnBackM.map = tex(spread * 2 + 2); rTop.material.map = tex(spread * 2 + 3); }
    else { turnFrontM.map = tex(spread * 2 - 1); turnBackM.map = tex(spread * 2); lTop.material.map = tex(spread * 2 - 2); }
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
  const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const reading = Math.PI - .14;
  root.userData.update = dt => {
    vis.visible = !root.userData.swapped;
    if (idle) return;   // 合著沒人動的書（書架上那幾十本）每格不用重算
    openK += (openT - openK) * Math.min(1, dt * 5); if (Math.abs(openT - openK) < 5e-4) openK = openT;
    front.rotation.z = openK * reading;
    // 打開時書背躺平：精裝壓扁（鼓出量剩 2 成），外弧才不會從書板底下凸出來；平裝躺在書底下
    spG.rotation.z = openK * Math.PI / 2; spG.position.y = th / 2 - openK * (hard ? th / 2 - ct + .0003 : th / 2 + .0002); if (hard) spine.scale.x = 1 - openK * .8;
    if (hb) hb.visible = openK < .03;
    lTop.visible = rTop.visible = openK > .01 || !!turn;   // 合起來時夾在裡面看不到，省兩個 draw call
    if (lTop.visible && dirty && !turn) showSpread();
    const pl = Math.min(1, (spread + (turn ? turn.d * Math.min(1, turn.t) : 0) + .5) / spreads) * sstep(.25, .75, openK);
    setStacks(Math.max(0, Math.min(1, pl)), sstep(.3, 1, openK));
    if (turn) {
      if (turn.manual) turn.t += (turn.tm - turn.t) * Math.min(1, dt * 16);
      else turn.t = turn.goal ? Math.min(1, turn.t + dt * (1.2 + (1 - turn.t) * 1.6)) : Math.max(0, turn.t - dt * 2.6);
      const t = turn.t;
      layoutTurn(turn.d > 0 ? t : 1 - t, t, turn.d > 0 ? 1 : -1);
      if (!turn.manual && turn.goal && t >= 1) { spread = turn.from + turn.d; target = spread; turn = null; turnG.visible = false; showSpread(); }
      else if (!turn.manual && !turn.goal && t <= 0) { turn = null; turnG.visible = false; showSpread(); }
    }
    const cT = held ? 1 - sstep(.05, .6, openK) : 0; cK += (cT - cK) * Math.min(1, dt * 7); if (Math.abs(cT - cK) < 1e-3) cK = cT; vis.position.x = -w / 2 * cK;
    idle = openK === 0 && openT === 0 && !turn && cK === cT;
  };
  setStacks(0, 0);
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
