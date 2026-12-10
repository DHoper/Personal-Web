/* Koros Studio 3D — 手繪後製：墨線描邊＋紙紋＋水彩暈
   做法：先把畫面畫進一張貼圖，再另外畫一張「表面方向＋距離」的貼圖，
   最後在全螢幕用 shader 找出邊緣畫成墨線，並疊上紙紋。 */
(() => {
  const T = G.T, R = G.R;
  const ON = /[?&]post=1/.test(location.search);   // 手繪濾鏡先關，寫實底做好再說（?post=1 可開）
  const size = new T.Vector2();
  const rtColor = new T.WebGLRenderTarget(2, 2, { minFilter: T.LinearFilter, magFilter: T.LinearFilter });
  rtColor.texture.encoding = T.sRGBEncoding;           // 畫進來就是螢幕色，後製直接用
  // 邊緣圖用多重取樣，細的東西（窗框、窗簾桿）才不會斷成點點
  const ndOpt = { minFilter: T.LinearFilter, magFilter: T.LinearFilter, type: T.HalfFloatType };
  const rtND = R.capabilities.isWebGL2 && T.WebGLMultisampleRenderTarget && R.extensions.has('EXT_color_buffer_float')
    ? Object.assign(new T.WebGLMultisampleRenderTarget(2, 2, ndOpt), { samples: 4 })
    : new T.WebGLRenderTarget(2, 2, ndOpt);

  // 表面方向（xyz）＋到鏡頭的距離（w）
  const ndMat = new T.ShaderMaterial({
    side: T.DoubleSide,
    vertexShader: `varying vec3 vN; varying float vD;
      void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vD = -mv.z; vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec3 vN; varying float vD;
      void main(){ vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; gl_FragColor = vec4(n, vD); }`
  });

  const quadCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const postMat = new T.ShaderMaterial({
    toneMapped: false, depthTest: false, depthWrite: false,
    uniforms: {
      tCol: { value: rtColor.texture }, tND: { value: rtND.texture },
      res: { value: new T.Vector2(1, 1) }, px: { value: 1 },
      ink: { value: new T.Color(0x24160d) }, night: { value: 0 }
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: `
      uniform sampler2D tCol, tND; uniform vec2 res; uniform float px, night; uniform vec3 ink;
      varying vec2 vUv;
      float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
      vec4 nd(vec2 uv){ return texture2D(tND, uv); }
      float edgeAt(vec2 uv, vec2 o){
        vec4 c = nd(uv);
        if (c.w <= 0.0) c.w = 60.0;
        float e = 0.0;
        vec2 dirs[4]; dirs[0] = vec2(o.x,0.0); dirs[1] = vec2(-o.x,0.0); dirs[2] = vec2(0.0,o.y); dirs[3] = vec2(0.0,-o.y);
        for (int i = 0; i < 4; i++){
          vec4 s = nd(uv + dirs[i]); if (s.w <= 0.0) s.w = 60.0;
          float dd = abs(s.w - c.w) / min(s.w, c.w);
          e = max(e, smoothstep(.035, .08, dd));                       // 前後落差（輪廓）
          e = max(e, smoothstep(.30, .55, 1.0 - dot(s.xyz, c.xyz)));   // 轉折（稜線）
        }
        // 遠處的線淡一點
        return e * mix(1.0, .55, smoothstep(2.5, 7.0, c.w));
      }
      void main(){
        vec2 fc = gl_FragCoord.xy / px;
        // 筆觸抖動：取樣位置跟著低頻雜訊偏一點點
        vec2 wob = (vec2(vn(fc * .045), vn(fc * .045 + 17.3)) - .5) * 1.6 / res * px;
        vec2 o = px * 1.0 / res;
        float e = edgeAt(vUv + wob, o);
        e = max(e, edgeAt(vUv + wob, o * 1.6) * .6);
        // 斷筆：線的深淺沿著長度變化
        e *= .75 + .35 * vn(fc * .09 + 3.1);
        vec3 col = texture2D(tCol, vUv).rgb;
        // 明暗分成幾塊（像水彩一層一層疊），交界保留柔邊
        float l = dot(col, vec3(.299, .587, .114));
        float lq = (floor(l * 4.0) + smoothstep(.3, .7, fract(l * 4.0))) / 4.0;
        col *= mix(1.0, lq / max(l, .02), .5);
        l = dot(col, vec3(.299, .587, .114));
        // 顏料偏柔和：降一點彩度
        col = mix(vec3(l), col, .78);
        // 水彩紙：暗部提亮、往暖紙色靠
        vec3 paperC = vec3(.965, .935, .865);
        col = 1.0 - (1.0 - col) * .9;
        col = mix(col, col * paperC / .95, .4);
        // 顏料顆粒（暗的地方比較明顯）
        col *= 1.0 - (vn(fc * .7) - .5) * .14 * (1.0 - l);
        // 色塊邊緣顏料堆積（線附近略深）
        col *= 1.0 - clamp(e, 0.0, 1.0) * .12;
        // 紙紋（細）＋水彩暈（粗）
        float g = h21(floor(fc)) * .5 + vn(fc * .35) * .3 + vn(fc * .05) * .2;
        float blot = vn(fc * .006 + 4.0) * .6 + vn(fc * .014 + 9.0) * .4;
        col *= 1.0 - (g - .5) * .11;
        col *= 1.0 - clamp(blot - .5, 0.0, 1.0) * .24;
        // 暗部的鋼筆排線（斜線，更暗的地方再加交叉線）
        vec3 inkC = mix(ink, ink * .6 + vec3(.02, .02, .05), night);
        float jit = (vn(fc * .08) - .5) * 3.0;
        float h1 = 1.0 - smoothstep(.0, .9, abs(fract((fc.x + fc.y + jit) / 5.0) - .5) * 5.0 - .6);
        float h2 = 1.0 - smoothstep(.0, .9, abs(fract((fc.x - fc.y - jit) / 6.0) - .5) * 6.0 - .7);
        float brk = smoothstep(.25, .6, vn(fc * vec2(.05, .2) + 7.0));   // 排線斷斷續續
        float hatch = h1 * smoothstep(.42, .2, l) + h2 * smoothstep(.24, .08, l);
        col = mix(col, inkC, clamp(hatch * brk, 0.0, 1.0) * .45 * (1.0 - night * .5));
        // 墨線
        col = mix(col, inkC, clamp(e, 0.0, 1.0) * .9);
        // 四角微暗
        vec2 q = vUv - .5; col *= 1.0 - smoothstep(.45, .95, length(q * vec2(1.0, .8))) * .18;
        gl_FragColor = vec4(col, 1.0);
      }`
  });
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), postMat); quad.frustumCulled = false;
  const postScene = new T.Scene(); postScene.add(quad);

  // 半透明的特效（蒸氣、走路光圈、玻璃）不畫進邊緣圖
  let skip = [], skipAt = 0;
  function collectSkip(S) {
    skip = [];
    S.traverse(o => {
      if (!o.visible) return;
      const m = o.material;
      if (o.isSprite || o.isPoints || o.isLine || o.userData.noEdge || (m && !Array.isArray(m) && m.transparent && m.opacity < .6)) skip.push(o);   // noEdge：窗外的樹片、玻璃反射片（env.js）
    });
  }

  function resizeRT() {
    R.getDrawingBufferSize(size);
    if (rtColor.width !== size.x || rtColor.height !== size.y) {
      rtColor.setSize(size.x, size.y); rtND.setSize(size.x, size.y);
      postMat.uniforms.res.value.set(size.x, size.y);
      postMat.uniforms.px.value = R.getPixelRatio();
    }
  }

  // 取代原本的「畫場景」：layers=0 是房間，held=true 時再疊上手上拿的東西（layer 1）
  G.post = {
    on: ON,
    night(k) { postMat.uniforms.night.value = k; },
    render(S, cam, held) {
      if (!ON) { cam.layers.set(0); R.setRenderTarget(null); R.clear(); R.render(S, cam);
        // 第二次（手上的東西）：矩陣在第一次已經更新過，不用再把整個場景的矩陣重算一遍（12-09 渲染優化）
        if (held) { R.clearDepth(); cam.layers.set(1); const au = S.autoUpdate; S.autoUpdate = false; try { R.render(S, cam); } finally { S.autoUpdate = au; } cam.layers.set(0); } return; }
      resizeRT();
      const now = performance.now();
      if (now - skipAt > 700) { collectSkip(S); skipAt = now; }
      // 1. 顏色
      R.setRenderTarget(rtColor); cam.layers.set(0); R.clear(); R.render(S, cam);
      if (held) { R.clearDepth(); cam.layers.set(1); R.render(S, cam); }
      // 2. 表面方向＋距離（不畫陰影、不畫霧）
      const sm = R.shadowMap.enabled, fog = S.fog, bg = S.background;
      R.shadowMap.enabled = false; S.fog = null; S.background = null; S.overrideMaterial = ndMat;
      const vis = skip.map(o => o.visible); skip.forEach(o => o.visible = false);
      const cc = R.getClearColor(new T.Color()), ca = R.getClearAlpha();
      R.setClearColor(0x000000, 0);
      R.setRenderTarget(rtND); cam.layers.set(0); R.clear(); R.render(S, cam);
      if (held) { R.clearDepth(); cam.layers.set(1); R.render(S, cam); }
      cam.layers.set(0);
      skip.forEach((o, i) => o.visible = vis[i]);
      S.overrideMaterial = null; S.fog = fog; S.background = bg; R.shadowMap.enabled = sm;
      R.setClearColor(cc, ca);
      // 3. 合成到螢幕
      R.setRenderTarget(null); R.clear(); R.render(postScene, quadCam);
    }
  };
})();
