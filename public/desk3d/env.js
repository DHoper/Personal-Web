/* Koros Studio 3D — 時間與天氣（12-09）
   選單可以切換時間（清晨／白天／黃昏／夜晚）與天氣（晴／多雲／陰／雨／雷雨／霧）。
   預設「比照真實世界」：時間照訪客自己的時鐘，天氣抓 Open-Meteo（不跳定位詢問；已經允許過定位才用所在地，否則用台中＝房間主人住的地方）。
   對外：G.setTime(phase|'real', instant)、G.setWeather(kind|'real', instant)、G.envState()。 */
(() => {
  const ss = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const TIMES = { real: '比照真實世界', dawn: '清晨', day: '白天', dusk: '黃昏', night: '夜晚' };
  const KINDS = { real: '比照真實世界', sunny: '晴', cloudy: '多雲', overcast: '陰', rain: '雨', storm: '雷雨', fog: '霧' };
  G.ENV_LABEL = { time: TIMES, weather: KINDS };

  /* ---------- 太陽 ----------
     s＝(時刻－正午)／半個白天長：-1＝日出、+1＝日落，絕對值越大越晚。半日長照台灣緯度隨季節變（冬天短、夏天長） */
  const solar = (d = new Date()) => {
    const doy = (d - new Date(d.getFullYear(), 0, 0)) / 864e5, half = 6.08 + .78 * Math.cos(2 * Math.PI * (doy - 172) / 365);
    let h = d.getHours() + d.getMinutes() / 60; if (h < 4) h += 24;      // 半夜一點也算「日落後很久」
    return (h - 11.9) / half;
  };
  const S_OF = { dawn: -.97, day: .3, dusk: .97, night: 1.9 };
  const fromS = s => { const a = Math.abs(s); return { day: 1 - ss(.86, 1.16, a), warm: Math.exp(-Math.pow((a - .99) / .15, 2)), el: Math.max(0, Math.cos(Math.min(a, 1) * Math.PI / 2)), side: s < 0 ? -1 : 1 }; };
  const phaseOf = s => { const a = Math.abs(s); return a > 1.12 ? 'night' : a > .8 ? (s < 0 ? 'dawn' : 'dusk') : 'day'; };

  /* ---------- 天氣 ---------- */
  // sun 直射光、hemi 天光、sat 窗外飽和度、cloud 雲量、grey 灰天、dark 景物變暗、haze 霧氣、rain 雨量、storm 雷雨、wind 風
  const WX = {
    sunny:    { sun: 1,   hemi: 1,   sat: 1,   cloud: 0,   grey: 0,   dark: 0,   haze: 0,   rain: 0,   storm: 0, wind: .3 },
    cloudy:   { sun: .55, hemi: .9,  sat: .8,  cloud: .8,  grey: .1,  dark: .16, haze: .06, rain: 0,   storm: 0, wind: .4 },
    overcast: { sun: .1,  hemi: .72, sat: .6,  cloud: .3,  grey: .92, dark: .26, haze: .16, rain: 0,   storm: 0, wind: .45 },
    rain:     { sun: .04, hemi: .58, sat: .5,  cloud: .35, grey: 1,   dark: .42, haze: .3,  rain: 1,   storm: 0, wind: .6 },
    storm:    { sun: .02, hemi: .46, sat: .42, cloud: .45, grey: 1,   dark: .56, haze: .34, rain: 1.4, storm: 1, wind: .95 },
    fog:      { sun: .2,  hemi: .8,  sat: .5,  cloud: 0,   grey: .55, dark: .1,  haze: .64, rain: 0,   storm: 0, wind: .12 },
    windy:    { sun: .9,  hemi: 1,   sat: .97, cloud: .4,  grey: 0,   dark: .02, haze: 0,   rain: 0,   storm: 0, wind: 1 },
  };
  G.ENV_WX = WX;
  // WMO 天氣代碼 → 選項
  const wmo = (c, cc, pr) => {
    if (c >= 95) return 'storm';
    // 12-12 使用者：「明明現在外面都大太陽 遊戲卻在下雨」→ 原本抓台北、而且「小毛毛雨」(51) 也算下雨。
    // 預設地點改台中；小毛毛雨、降雨量不到 0.5 毫米算陰天（窗外下大雨的畫面要真的在下雨才出現）
    if ((c >= 53 && c <= 67) || (c >= 80 && c <= 82)) return 'rain';
    if (c === 51) return 'overcast';
    if (c >= 71 && c <= 86) return 'overcast';           // 下雪：這裡沒有雪景，先當陰天
    if (c === 45 || c === 48) return 'fog';
    if (pr >= .5) return 'rain';
    if (c === 3) return 'overcast';
    if (c === 2) return 'cloudy';
    return cc > 60 ? 'cloudy' : 'sunny';
  };

  /* ---------- 實際天氣（Open-Meteo，不用金鑰） ---------- */
  const REAL = G.REALWX = { kind: null, place: '台中', ok: false, done: false };
  const CK = 'koros3d-wx2', TPE = { lat: 24.15, lon: 120.67, place: '台中' };   // 快取鍵換新：舊版存的台北天氣不再沿用
  async function where() {
    try {
      if (navigator.permissions && navigator.geolocation) {
        const p = await navigator.permissions.query({ name: 'geolocation' });
        if (p.state === 'granted') {   // 只在已經允許過的時候用，不主動跳出詢問
          const pos = await new Promise((ok, ng) => navigator.geolocation.getCurrentPosition(ok, ng, { timeout: 3000, maximumAge: 18e5 }));
          return { lat: pos.coords.latitude, lon: pos.coords.longitude, place: '所在地' };
        }
      }
    } catch (e) { }
    return TPE;
  }
  async function fetchReal() {
    const loc = await Promise.race([where(), new Promise(r => setTimeout(() => r(TPE), 3500))]);
    const ac = window.AbortController ? new AbortController() : null, to = setTimeout(() => ac && ac.abort(), 4000);
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${loc.lat.toFixed(2)}&longitude=${loc.lon.toFixed(2)}&current=weather_code,is_day,cloud_cover,precipitation&timezone=auto`;
    try {
      const j = await fetch(url, { signal: ac && ac.signal }).then(r => r.json()), cu = j.current;
      REAL.kind = wmo(cu.weather_code, cu.cloud_cover, cu.precipitation); REAL.place = loc.place; REAL.ok = true; REAL.err = '';
      try { sessionStorage.setItem(CK, JSON.stringify({ t: Date.now(), kind: REAL.kind, place: REAL.place, ok: true })); } catch (e) { }
    } finally { clearTimeout(to); }
  }
  G.realWeather = (async () => {
    try { const c = JSON.parse(sessionStorage.getItem(CK) || 'null'); if (c && c.kind && Date.now() - c.t < 30 * 6e4) { Object.assign(REAL, c, { done: true }); return REAL; } } catch (e) { }
    try { await fetchReal(); }
    catch (e) {   // 抓不到就安靜地當晴天；載入中主執行緒很忙可能逾時，過一陣子再悄悄試一次
      REAL.kind = 'sunny'; REAL.ok = false; REAL.err = String(e && e.message || e);
      setTimeout(() => fetchReal().then(() => G.onRealWeather && G.onRealWeather()).catch(e2 => { REAL.err = String(e2 && e2.message || e2); }), 12000);
    }
    REAL.done = true; return REAL;
  })();

  /* ---------- 窗外照片的調色（白天照片＋夜景照片，在 shader 裡依時間天氣調） ----------
     c 是 sRGB 值；最後轉成線性再乘 uGain（窗外比室內亮，像真的窗戶不像掛畫） */
  const SKY_DECL = `
uniform sampler2D uNightTex; uniform float uNight, uWarm, uDawn, uDay, uSat, uGrey, uCloud, uDark, uHaze, uRain, uFlash, uTime, uGain, uVS;
float eh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float en(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(eh(i), eh(i + vec2(1., 0.)), f.x), mix(eh(i + vec2(0., 1.)), eh(i + vec2(1., 1.)), f.x), f.y); }
float efbm(vec2 p) { float v = 0., a = .5; for (int i = 0; i < 5; i++) { v += a * en(p); p = p * 2.03 + vec2(1.7, 9.2); a *= .5; } return v; }
// 遠處的細雨絲：每欄自己的速度與相位、長短不一
float rainL(vec2 p, float t, float sp) {
  float col = floor(p.x), r = eh(vec2(col, 3.1));
  p.y += t * sp * (.75 + .5 * r) + r * 37.;
  float rn = eh(vec2(col, floor(p.y))), fy = fract(p.y), fx = fract(p.x), ln = .25 + .45 * eh(vec2(col, floor(p.y) + .5));
  return step(.86, rn) * smoothstep(0., .12, fy) * (1. - smoothstep(ln * .6, ln, fy)) * max(0., 1. - abs(fx - .5) * 2.2);
}
`;
  const SKY_FRAG = `
  // 取樣往上挪 uVS：窗裡才看得到天空和樹梢；超出照片上緣的部分把最上面的天空慢慢拉長
  float vy = vUv.y + uVS;
  vec2 uv = vec2(vUv.x, vy < .9 ? vy : .9 + (vy - .9) * (.095 / (.1 + uVS)));
  // 雨幕、霧：遠景整片變柔（像濕玻璃外看出去）
  float bias = 2.2 * min(uRain, 1.) + 1.2 * uHaze;
  vec4 dT = texture2D(map, uv, bias), nT = texture2D(uNightTex, uv, bias * .6);
  vec3 c = dT.rgb; float lumD = dot(c, vec3(.299, .587, .114));
  // 天空遮罩：亮、偏冷、在上半部（樹梢與屋頂不算）
  float sky = smoothstep(.6, .78, lumD) * smoothstep(-.2, -.06, dT.b - dT.g) * smoothstep(.26, .45, uv.y);
  float yTop = smoothstep(.35, 1., uv.y);
  // 正中午：把照片本來的斜陽暖色收掉一點
  c *= mix(vec3(1.), vec3(.93, .99, 1.08), uDay * (1. - uWarm));
  c = mix(c, c * 1.04 + .02, uDay * (1. - uWarm) * (1. - sky));
  // 黃昏：天空地平線橘、往上轉藍紫；樹變成逆光的深色剪影
  // 清晨（uDawn）：偏藍的陰影、天空淡桃粉到淡藍，只帶一點點晨霧
  vec3 wSky = mix(mix(vec3(1., .52, .25) * .85, vec3(.52, .56, .78), yTop), mix(vec3(1., .80, .70), vec3(.70, .78, .95), yTop), uDawn);
  c = mix(c, c * mix(vec3(1.04, .84, .68) * .74 * 1.05, vec3(.78, .86, 1.0) * .72, uDawn), uWarm * (1. - sky));
  c = mix(c, wSky * (.8 + .25 * lumD), uWarm * sky * .85);
  c = mix(c, vec3(.80, .80, .86), uWarm * uDawn * .1 * (.3 + .7 * smoothstep(.15, .6, uv.y)));
  // 雲（大片、扁長、慢慢飄）
  vec2 cp = vec2(vUv.x, vy) * vec2(2.6, 6.2) + vec2(uTime * .0035, 0.);
  float f = efbm(cp), cl = smoothstep(.44, .7, f) * uCloud;
  vec3 clC = mix(vec3(.95, .95, .94), vec3(.63, .65, .69), smoothstep(.55, .92, f));
  clC *= mix(vec3(1.), mix(vec3(1.05, .74, .56), vec3(1.02, .88, .86), uDawn), uWarm);
  c = mix(c, clC, cl * sky);
  // 灰天：整片天空換成平的灰，地平線亮一點
  vec3 gSky = mix(vec3(.83, .84, .85), vec3(.68, .7, .73), yTop) * (1. - uDark * .45);
  gSky *= mix(vec3(1.), vec3(1.0, .86, .76), uWarm * .7);
  c = mix(c, gSky * (.94 + .1 * f), uGrey * sky);
  // 陰雨：景物褪色、變暗、反差變小（沒有陽光照出的亮塊）
  float l = dot(c, vec3(.299, .587, .114));
  c = mix(vec3(l), c, uSat);
  c = mix(c, mix(c, vec3(l) * .85 + .04, .4), uGrey * (1. - sky));
  c *= 1. - uDark * (1. - sky) * .85;
  // 霧與雨幕：整片均勻發白、反差變小（上面只多一點點）
  c = mix(c, gSky * (1. - uDark * .3), uHaze * (.75 + .25 * smoothstep(.15, .62, uv.y)));
  c = mix(c, vec3(dot(c, vec3(.33))), uHaze * .4);
  // 遠處的細雨絲（兩層、很淡）
  vec2 rp = vec2(vUv.x + vy * .03, vy);
  float st = min(1., rainL(rp * vec2(700., 40.), uTime, 18.) + .7 * rainL(rp * vec2(1150., 64.) + 13.7, uTime, 26.)) * min(uRain, 1.);
  c = mix(c, vec3(.9, .92, .94), st * .14);
  // 夜：換成夜景照片；陰雨的夜空被路燈照成橘褐
  vec3 nc = nT.rgb;
  nc = mix(nc, vec3(.17, .13, .10) * (1. - uDark * .3), uGrey * sky * .85);
  nc = mix(nc, vec3(.13, .12, .12), uHaze * .5);
  nc *= 1. - uDark * (1. - sky) * .45;
  nc += vec3(.035) * st;
  c = mix(c, nc, uNight);
  // 閃電：天空亮起來，樹反而變成黑色剪影
  float skyL = max(sky, yTop * .6);
  c *= 1. - .5 * uFlash * (1. - skyL);
  c += uFlash * vec3(.7, .76, .9) * skyL;
  vec4 lin = mapTexelToLinear(vec4(max(c, 0.), 1.)); lin.rgb *= uGain;
  diffuseColor *= lin;
`;

  /* ---------- 窗玻璃上的雨滴（一張貼圖，上下兩半各給一扇窗；1.26×1.02 公尺 → 1024×830 不拉長） ---------- */
  function dropsCanvas(seed) {
    let s = seed; const R = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    return G.canvas(1024, 830, (g, w, h) => {
      // 流下來的水痕：細、彎、尾端一顆大水珠
      for (let i = 0; i < 26; i++) {
        let x = R() * w, y = R() * h * .7; const len = 40 + R() * 220, wd = .8 + R() * 1.4;
        g.strokeStyle = `rgba(235,242,248,${.12 + R() * .12})`; g.lineWidth = wd * 1.6; g.beginPath(); g.moveTo(x, y);
        for (let k = 0; k < len; k += 6) { x += (R() - .5) * 1.6; y += 6; g.lineTo(x, y); } g.stroke();
        g.strokeStyle = `rgba(10,14,18,${.06 + R() * .06})`; g.lineWidth = wd * .5; g.beginPath(); g.moveTo(x + wd * .6, y - len); g.lineTo(x + wd * .6, y); g.stroke();
        drop(g, x, y, 2.6 + R() * 2.4);
      }
      // 水珠：本體很淡、外圈稍暗；大顆的下方有一點天空的亮光（水珠像小透鏡，把亮的天空倒過來）
      for (let i = 0; i < 1300; i++) { const r = Math.pow(R(), 2.2) * 7 + 1.4; drop(g, R() * w, R() * h, r); }
      function drop(g, x, y, r) {
        const gr = g.createRadialGradient(x, y + r * .15, r * .1, x, y, r);
        gr.addColorStop(0, 'rgba(225,232,238,.12)'); gr.addColorStop(.65, 'rgba(200,210,220,.18)'); gr.addColorStop(1, 'rgba(15,20,26,.35)');
        g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, r * .92, r, 0, 0, 7); g.fill();
        if (r > 3) { g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(x - r * .1, y + r * .4, r * .42, r * .26, 0, 0, 7); g.fill(); }
        if (r > 4) { g.fillStyle = 'rgba(255,255,255,.3)'; g.beginPath(); g.arc(x + r * .3, y - r * .45, r * .12, 0, 7); g.fill(); }
      }
    });
  }
  // 雨絲的貼圖：中間亮、兩側和兩端淡出（不是 1 像素的硬線）
  function streakCanvas() {
    return G.canvas(16, 64, (g, w, h) => {
      const id = g.createImageData(w, h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const a = Math.exp(-Math.pow((x + .5 - w / 2) / (w * .2), 2)) * Math.pow(Math.sin(Math.PI * (y + .5) / h), .8), j = (y * w + x) * 4;
        id.data[j] = id.data[j + 1] = id.data[j + 2] = 255; id.data[j + 3] = Math.round(a * 255);
      }
      g.putImageData(id, 0, 0);
    });
  }

  G.initEnv = W => {
    const T = G.T, S = G.S, L = W.lights, o = W.outside;
    const keys = (location.hash || '').slice(1).split(/[,&+]/);   // 網址 #rain、#dusk、#rain,night 可以直接指定（測試用）
    const mode = { time: keys.find(k => TIMES[k]) || 'real', weather: keys.find(k => KINDS[k]) || 'real' };
    const cur = {}, tgt = {};
    const lerpKeys = ['day', 'warm', 'el', 'side', ...Object.keys(WX.sunny)];
    let kind = 'sunny', sNow = 0, flash = 0, flash2 = 0, flashT = 8, thunderAt = 0;
    W.lamp.on = !!W.lamp.on; W.lamp.k = 0;

    // 窗外照片的 shader
    const U = { uNightTex: { value: o.skyNight }, uNight: { value: 0 }, uWarm: { value: 0 }, uDawn: { value: 0 }, uDay: { value: 1 }, uSat: { value: 1 }, uGrey: { value: 0 }, uCloud: { value: 0 }, uDark: { value: 0 }, uHaze: { value: 0 }, uRain: { value: 0 }, uFlash: { value: 0 }, uTime: { value: 0 }, uGain: { value: 1 }, uVS: { value: 0 } };
    G.envSkyU = U;   // 測試時可以調 uVS（照片往上挪多少）
    o.skyM.map = o.skyDay; o.skyM.color.set(0xffffff);
    o.skyM.onBeforeCompile = sh => { Object.assign(sh.uniforms, U); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + SKY_DECL).replace('#include <map_fragment>', SKY_FRAG); };
    o.skyM.customProgramCacheKey = () => 'koros-sky-env2'; o.skyM.needsUpdate = true;

    // 窗外的雨絲：細長面片（寬約 3 公釐、兩端淡出、轉向鏡頭），在窗外 0.2～1.4 公尺。物件一直掛著、不下雨時畫 0 條（後製的描邊才不會在開始下雨那一下描到）
    const RAIN_N = 1100, rainX = new Float32Array(RAIN_N), rainY = new Float32Array(RAIN_N), rainZ = new Float32Array(RAIN_N), rainSp = new Float32Array(RAIN_N), rainLen = new Float32Array(RAIN_N), rainNear = new Float32Array(RAIN_N);
    const rV = new Float32Array(RAIN_N * 12), rUV = new Float32Array(RAIN_N * 8), rC = new Float32Array(RAIN_N * 12), rI = new Uint16Array(RAIN_N * 6);
    for (let i = 0; i < RAIN_N; i++) {
      rainX[i] = G.rnd(-1.9, 1.9); rainY[i] = G.rnd(0, 3.2); rainZ[i] = G.rnd(-2.2, -3.4); rainSp[i] = G.rnd(6.5, 8.5); rainLen[i] = G.rnd(.1, .3);
      rainNear[i] = 1 - ss(.25, 1.0, -2.05 - rainZ[i]);   // 夜裡只有離窗一公尺內的被室內的燈照到
      rUV.set([0, 1, 1, 1, 0, 0, 1, 0], i * 8); const a = i * 4; rI.set([a, a + 2, a + 1, a + 1, a + 2, a + 3], i * 6);
    }
    const rainGeo = new T.BufferGeometry();
    rainGeo.setAttribute('position', new T.BufferAttribute(rV, 3)); rainGeo.setAttribute('uv', new T.BufferAttribute(rUV, 2)); rainGeo.setAttribute('color', new T.BufferAttribute(rC, 3)); rainGeo.setIndex(new T.BufferAttribute(rI, 1));
    rainGeo.setDrawRange(0, 0);
    const rainM = new T.MeshBasicMaterial({ map: G.texFrom(streakCanvas()), vertexColors: true, transparent: true, opacity: 0, depthWrite: false, fog: false, blending: T.AdditiveBlending, side: T.DoubleSide });
    const rainMesh = new T.Mesh(rainGeo, rainM); rainMesh.frustumCulled = false; rainMesh.castShadow = rainMesh.receiveShadow = false; rainMesh.renderOrder = 2; S.add(rainMesh);
    const cRainDay = new T.Color(.78, .82, .86), cRainNight = new T.Color(1, .8, .55);

    // 玻璃上的雨滴：上扇固定、下扇跟著窗框一起推。貼圖等閒下來才畫（或第一次下雨時），不擋載入
    const dropM = new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, fog: false });
    let dropsBuilt = false;
    const buildDrops = () => {
      if (dropsBuilt) return; dropsBuilt = true;
      dropM.map = G.texFrom(dropsCanvas(97)); dropM.needsUpdate = true;
      try { G.R.initTexture && G.R.initTexture(dropM.map); } catch (e) { }
    };
    setTimeout(() => (window.requestIdleCallback || (f => setTimeout(f, 1)))(buildDrops, { timeout: 15000 }), 6000);
    const RZ = W.RZ, WX2 = 1.26, GH = .51;
    const dropTop = new T.Mesh(new T.PlaneGeometry(WX2, GH), dropM); dropTop.position.set(0, 1.835, -RZ - .045 - .024); dropTop.renderOrder = 3; S.add(dropTop);
    const dropLow = new T.Mesh(new T.PlaneGeometry(WX2, GH), dropM); dropLow.renderOrder = 3;
    dropLow.geometry.attributes.uv.array.forEach((v, i, a) => { if (i % 2 === 1) a[i] = v * .5 + .5; }); dropTop.geometry.attributes.uv.array.forEach((v, i, a) => { if (i % 2 === 1) a[i] = v * .5; });
    S.add(dropLow);
    [dropTop, dropLow].forEach(m => { m.castShadow = m.receiveShadow = false; });   // 物件一直掛著（原因同雨絲），不下雨時材質不畫
    dropM.visible = false;

    const timeTarget = () => { sNow = mode.time === 'real' ? solar() : S_OF[mode.time]; Object.assign(tgt, fromS(sNow)); };
    // 檯燈：只有「該不該開」真的改變時才自動開關（換到晚上、開始下雨）；同一個選項再按一次、或天氣重抓回來，都不去動使用者自己開關的燈
    // 12-09 使用者「晚上預設把燈開著」：天黑（含黃昏）時吊燈、落地燈也一起自動開，天亮再關；下雨的白天只開檯燈
    /* 12-10 使用者手機：「玩一陣子後忽然變超暗」，重新整理就好。原因：天氣查詢在載入時逾時 → 先當晴天進房間 → 12 秒後補抓到「雨」，
       幾秒內太陽光降到 4%、天光降到四成，而原本這條「進房間後才補到」的路（quiet）完全不動檯燈；重新整理後天氣有快取、一開始就套用，檯燈會自動開，所以看起來重整就好。
       → quiet 改成「客氣地開關」：燈還停在上次自動幫忙設的狀態（使用者沒有自己動過）才跟著切，使用者自己開關過的照舊不動。
         'later'：這次先不切（變天要慢慢來，見下面 slowT），等天色暗下來一段再照 quiet 的規則切 */
    let lampWant = null, nightWant = null, lampLater = 0, slowT = 0;
    const autoLamp = quiet => {
      const night = tgt.day < .55 || tgt.warm > .45, want = night || tgt.rain > 0;
      if (quiet === 'later') { if (want !== lampWant || night !== nightWant) lampLater = 9; return; }
      if (want !== lampWant && (!quiet || W.lamp.on === !!lampWant)) W.lamp.on = want; lampWant = want;
      if (night !== nightWant && (!quiet || (W.pendant.on === !!nightWant && (!W.floorLamp || !!W.floorLamp.on === !!nightWant)))) { W.nightLights = night; W.pendant.set && W.pendant.set(night); W.floorLamp && W.floorLamp.set(night); } nightWant = night;
    };
    const lampsNow = () => { W.lamp.k = W.lamp.on ? 1 : 0; W.pendant.k = W.pendant.on ? 1 : 0; };
    const audio = () => AU.setEnv({ night: tgt.day < .5, rain: tgt.rain > 0, heavy: tgt.storm > 0, windy: tgt.wind > .8 });
    const settle = () => { W.night = tgt.day < .5; W.phase = phaseOf(sNow); G.WEATHER.now = kind; W.weather = kind; W.wind = tgt.wind; };

    G.setTime = (m, instant) => {
      slowT = 0; lampLater = 0;
      if (!TIMES[m]) m = 'real'; mode.time = m; timeTarget(); autoLamp(); settle(); audio();
      if (instant) { lerpKeys.forEach(k => cur[k] = tgt[k]); lampsNow(); }
      G.envUI && G.envUI();
    };
    G.setWeather = (m, instant, quiet) => {
      if (!KINDS[m] && !WX[m]) m = 'real'; mode.weather = m;
      kind = m === 'real' ? (REAL.kind || 'sunny') : m;
      slowT = 0; lampLater = 0;
      Object.assign(tgt, WX[kind]); autoLamp(quiet); settle(); audio();
      if (instant) { lerpKeys.forEach(k => cur[k] = tgt[k]); lampsNow(); }
      G.envUI && G.envUI();
    };
    // 舊的介面：測試腳本還在用。它們要的是「固定的白天／夜晚」，所以天氣也固定成晴，截圖才不會跟著當下天氣變
    G.setNight = (n, instant) => { G.setTime(n ? 'night' : 'day', instant); G.setWeather('sunny', instant); };
    G.envState = () => ({ time: mode.time, weather: mode.weather, phase: phaseOf(sNow), kind, label: { time: TIMES[mode.time], weather: KINDS[kind] }, real: { place: REAL.place, kind: REAL.kind, ok: REAL.ok, done: REAL.done, err: REAL.err, phase: phaseOf(solar()) }, lamp: W.lamp.on, k: Object.assign({}, cur) });
    G.envAudio = audio;
    // 「比照真實世界」那一行：台中・多雲・19:06（抓不到天氣就只寫地點和時間，不把失敗秀給訪客看）
    G.envNowText = () => {
      const d = new Date(), hm = `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
      if (!REAL.done) return `${REAL.place}・查詢中・${hm}`;
      return REAL.ok ? `${REAL.place}・${KINDS[REAL.kind] || '晴'}・${hm}` : `${REAL.place}・${hm}`;
    };

    // 起始：照實際（網址有指定就照網址）
    G.setTime(mode.time, true); G.setWeather(mode.weather, true);
    // 實際天氣回來：還在標題畫面就直接套用（含檯燈）；已經進房間了就像真的變天：花半分鐘左右慢慢淡過去（slowT），天色暗下來一段後才開檯燈（使用者自己動過燈就不動）
    G.onRealWeather = () => { if (mode.weather === 'real') { const title = document.body.dataset.state === 'title'; G.setWeather('real', title, title ? false : 'later'); if (!title) slowT = 45; } else G.envUI && G.envUI(); };
    G.realWeather.then(() => G.onRealWeather());
    // 跟著實際時間慢慢走；檯燈只在「該不該開」改變時才自動切
    setInterval(() => {
      if (mode.time === 'real') { timeTarget(); autoLamp(); settle(); audio(); }
      G.envUI && G.envUI();   // 「現在外面」那行的時間
    }, 60000);

    // 窗玻璃（晚上像一面暗鏡子：不透明度拉高、保留反射）與天花板的自發光（晚上不該自己亮）
    const markMats = () => {
      const win = W.window && W.window.sash && W.window.sash.parent;
      if (win) win.traverse(ob => { if (!ob.isMesh) return; for (const m of [].concat(ob.material)) if (m && m.isMeshStandardMaterial && m.transparent && m.opacity < .5 && !m.userData.keepEnv) { m.userData.keepEnv = true; m.userData.op0 = m.opacity; } });
    };

    /* ---------- 窗外近景樹＋玻璃映出室內（12-10 使用者：「窗外能不能更寫實」；花草會話的原型 koros-3d/tools/win_patch.js 接進來） ----------
       1. 近景樹：一片透明底的樹（a/out-tree.webp）立在窗外 7.6 公尺；遠景照片在 34 公尺，人走動時兩者位移不同 → 有深度。葉子跟著風晃，亮度跟著天色，起霧下雨時褪成灰白
       2. 玻璃：從房間中央拍一張小的環境圖（128），玻璃上照角度映出室內（方盒修正，家具位置才對）；白天幾乎看不到，晚上窗外一黑就映出燈。另疊一層很淡的灰塵
       環境圖只在光線變了才重拍（天色、太陽、三盞燈、窗簾），至少隔 0.6 秒，變完再補拍一張（燈是漸亮的）。低效模式（弱手機）不開玻璃反射、樹不晃 */
    const TOUCH_W = matchMedia('(pointer:coarse)').matches && !matchMedia('(pointer:fine)').matches;
    const tU = { uT: { value: 0 }, uWind: { value: 1 }, uHaze: { value: 0 } }, TREE_W = 10.5, TREE_H = TREE_W * 1658 / 2048;
    const treeM = new T.MeshBasicMaterial({ map: G.texFrom(G.canvas(2, 2, () => { })), transparent: true, alphaTest: .06, fog: false, side: T.DoubleSide });   // 圖載好之前先放一張透明的：著色器裡要有貼圖才編得過
    treeM.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, tU);
      // 整片跟著風慢慢擺（越高、離樹幹越遠擺越多），葉子再加一層細碎的抖動
      sh.vertexShader = 'uniform float uT; uniform float uWind;\n' + sh.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n float swH = smoothstep(.3, 1., uv.y), swX = abs(uv.x - .62);\n transformed.x += uWind * swH * (.5 + swX) * (.035 * sin(uT * .7 + uv.y * 3.) + .018 * sin(uT * 1.9 + uv.x * 9.));\n transformed.y += uWind * swH * swX * .02 * sin(uT * 1.3 + uv.x * 7.);');
      sh.fragmentShader = 'uniform float uT; uniform float uWind; uniform float uHaze;\n' + sh.fragmentShader.replace('#include <map_fragment>',
        'vec2 swUv = vUv + uWind * smoothstep(.3, .6, vUv.y) * .0016 * vec2(sin(uT * 2.3 + vUv.y * 90. + vUv.x * 40.), sin(uT * 1.7 + vUv.x * 110.));\n vec4 texelColor = texture2D( map, swUv ); texelColor = mapTexelToLinear( texelColor ); texelColor.rgb = mix( texelColor.rgb * vec3( 1.06, 1., .8 ), vec3( .62, .64, .52 ), .03 ); texelColor.rgb = mix( texelColor.rgb, vec3( .78, .8, .82 ), uHaze ); diffuseColor *= texelColor;');
    };
    treeM.customProgramCacheKey = () => 'koros-win-tree';
    const tree = new T.Mesh(new T.PlaneGeometry(TREE_W, TREE_H, 20, 16), treeM);
    tree.position.set(-6.9, -.5 + TREE_H / 2, -7.6); tree.rotation.y = .2; tree.scale.x = -1; tree.frustumCulled = false; tree.renderOrder = -5; tree.castShadow = tree.receiveShadow = false;
    tree.visible = false; tree.userData.noEdge = 1; S.add(tree);   // 圖載好才出現；不畫進後製的描邊圖（不然整片長方形的邊會被描出來）
    /* ---------- 樹影落進室內＋窗框泛光（12-11 使用者：「樹影落進室內跟窗框泛光都做」；原型 koros-3d/tools/win_patch2.js） ----------
       樹影：窗外 1.2 公尺立一片「只投影、看不見」的片子，拿近景樹那張圖的透明度當鏤空，照進窗的日光被葉子切成一塊一塊落在書桌和地板，跟著風晃。
         不加貼圖、不改任何現有材質，只在太陽的陰影圖裡多畫一片。柔邊：取樣取模糊的那幾層（mip），再用 2×2 交錯門檻決定鏤不鏤空，陰影圖本來的柔化會把它平均成半影。
         uGS＝取樹圖的哪一塊（樹冠右上的稀疏邊緣：光束左上密、右下留完整的窗格光）；uGT＝鏤空門檻（調高透進來的光變多）
       泛光：窗框前 1.5 公分一片算出來的光暈（模糊方框，沒有貼圖），光吃進窗框、牆上一圈淡淡的暈。假的泛光，每格只多畫一片，不用整個畫面再畫一遍去模糊。
         濾色混（亮處少加、暗處多加）；玻璃那一塊只加三成（整片加的話窗外的樹和屋頂像起霧）；片子老實貼在窗框前、被前面的東西正常擋住（試過讓它蓋到檯燈上，燈罩像罩一層霧）。低效模式不畫 */
    const gbU = { uT: { value: 0 }, uW: { value: 1 }, uGS: { value: new T.Vector4(.51, -.7, .62, 1.195) }, uGB: { value: 3 }, uGT: { value: new T.Vector2(.4, .7) } };
    const gbD = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide });
    gbD.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, gbU);
      sh.fragmentShader = 'uniform float uT, uW, uGB; uniform vec4 uGS; uniform vec2 uGT;\n' + sh.fragmentShader.replace('#include <map_fragment>', [
        'vec2 gUv = vUv * uGS.xy + uGS.zw;',
        'gUv += uW * ( .0035 * vec2( sin( uT * .8 + vUv.y * 4. ), .6 * sin( uT * 1.15 + vUv.x * 5. ) ) + .0012 * vec2( sin( uT * 2.6 + vUv.y * 23. + vUv.x * 11. ), sin( uT * 2.1 + vUv.x * 29. ) ) );',   // 整枝慢慢擺＋葉子細碎的抖
        'float gA = texture2D( map, gUv, uGB ).a;',
        'vec2 gP = floor( mod( gl_FragCoord.xy, 2. ) ); float gTh = ( 2. * gP.x + 3. * gP.y - 4. * gP.x * gP.y + .5 ) / 4.;',   // 2×2 交錯門檻
        'if ( smoothstep( uGT.x, uGT.y, gA ) < gTh ) discard;'].join('\n'));
    };
    gbD.customProgramCacheKey = () => 'koros-win-gobo';
    const gobo = new T.Mesh(new T.PlaneGeometry(2.6, 2.2), new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: T.DoubleSide }));
    gobo.customDepthMaterial = gbD; gobo.castShadow = true; gobo.receiveShadow = false; gobo.userData.noEdge = 1; gobo.raycast = () => { };
    gobo.position.set(-.15, 2.15, -W.RZ - 1.2); gobo.visible = false; S.add(gobo);   // 清晨到黃昏，照進窗洞的那束光都會穿過這一片；圖載好才開始投影（沒有圖時 shader 編不過）
    const WHX = .66, WHY = .55, WCY = 1.57, BMG = .7;   // 窗洞半寬、半高、中心高度（world.js 的 WX、WY1、WY2）；光暈片往四邊多出去多少
    const blU = { uHalf: { value: new T.Vector2(WHX, WHY) }, uCol: { value: new T.Color(1, 1, 1) }, uK: { value: 0 }, uSig: { value: .35 }, uIn: { value: .3 } };   // uSig：光暈往牆上散多遠（公尺）；uIn：玻璃那一塊加幾成
    const blM = new T.ShaderMaterial({ uniforms: blU, transparent: true, depthWrite: false, toneMapped: false,
      blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneMinusDstColorFactor, blendDst: T.OneFactor,
      vertexShader: 'varying vec2 vP;\nvoid main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }',
      fragmentShader: [
        'uniform vec2 uHalf; uniform vec3 uCol; uniform float uK, uSig, uIn; varying vec2 vP;',
        'float erfA( float x ) { float a = abs( x ), t = 1. + a * ( .278393 + a * ( .230389 + a * ( .000972 + a * .078108 ) ) ); t *= t; return sign( x ) * ( 1. - 1. / ( t * t ) ); }',
        'float bx( float x, float w, float s ) { return .5 * ( erfA( ( x + w ) / s ) - erfA( ( x - w ) / s ) ); }',   // 一段亮帶模糊之後的亮度（方框模糊＝兩個方向相乘）
        'void main() {',
        '  float g = min( 1., 2. * bx( vP.x, uHalf.x, uSig ) * bx( vP.y, uHalf.y, uSig ) );',   // 窗洞和窗框上是平的一層，出了窗框往牆上慢慢淡掉
        '  g *= mix( 1., uIn, bx( vP.x, uHalf.x - .04, .015 ) * bx( vP.y, uHalf.y - .04, .015 ) );',   // 玻璃的範圍（窗洞往內縮掉窗扇的邊條），交界藏在邊條上
        '  float n = fract( sin( dot( gl_FragCoord.xy, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 );',
        '  gl_FragColor = vec4( uCol * g * uK + n / 255., 1. );',   // 加一點雜訊，漸層才不會一階一階
        '}'].join('\n') });
    const bloom = new T.Mesh(new T.PlaneGeometry(WHX * 2 + BMG * 2, WHY * 2 + BMG * 2), blM);
    bloom.position.set(0, WCY, -W.RZ + .045); bloom.renderOrder = 7; bloom.castShadow = bloom.receiveShadow = false; bloom.userData.noEdge = 1; bloom.raycast = () => { }; bloom.visible = false; S.add(bloom);
    const blDay = new T.Color(.95, .98, 1), blWarm = new T.Color(1, .7, .42), blDawn = new T.Color(1, .86, .8), blGrey = new T.Color(.86, .88, .92);
    new T.ImageLoader().load(TOUCH_W ? 'a/m/out-tree.webp' : 'a/out-tree.webp', im => {
      let src = im;
      if (TOUCH_W || G.LOW) { try { const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(1024 * im.height / im.width); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); src = c; } catch (e) { } }   // 手機：縮成一半（原圖 2048 寬，顯示記憶體約 18 MB）
      const tx = new T.Texture(src); tx.encoding = T.sRGBEncoding; tx.anisotropy = Math.min(8, G.R.capabilities.getMaxAnisotropy()); tx.needsUpdate = true;
      treeM.map = tx; treeM.needsUpdate = true; tree.visible = true;
      gbD.map = tx; gbD.needsUpdate = true; gobo.visible = true;
    }, undefined, () => { });   // 圖抓不到就沒有近景樹，其他照常
    const refl = { on: false, sheets: [], sig: '', last: -9, dirty: 0, due: [2, 6, 12] };
    const reflInit = () => {
      refl.on = true;
      refl.rt = new T.WebGLCubeRenderTarget(128, { generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter });
      refl.rt.texture.encoding = T.sRGBEncoding;   // 12-11 效能：跟畫面用同一組著色器（原本存線性，整個房間的五十幾種著色器要為了這張反射圖再編一次，第一格停好幾秒）；下面取樣時轉回線性
      refl.cc = new T.CubeCamera(.05, 12, refl.rt); refl.cc.position.set(0, 1.45, 0); S.add(refl.cc);
      const dc = document.createElement('canvas'); dc.width = dc.height = 512; const g = dc.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 512, 512);
      let sd = 7; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 260; i++) { const x = r() * 512, y = r() * 512, q = 20 + r() * 90, gr = g.createRadialGradient(x, y, 0, x, y, q); gr.addColorStop(0, 'rgba(255,255,255,' + (.015 + r() * .035) + ')'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x - q, y - q, q * 2, q * 2); }
      for (let i = 0; i < 1400; i++) { g.fillStyle = 'rgba(255,255,255,' + (.05 + r() * .12) + ')'; g.fillRect(r() * 512, r() * 512, 1, 1); }   // 細塵點
      for (let i = 0; i < 9; i++) { const x = r() * 512, y = r() * 300; g.strokeStyle = 'rgba(255,255,255,' + (.02 + r() * .03) + ')'; g.lineWidth = 1 + r() * 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - .5) * 12, y + 60 + r() * 160); g.stroke(); }   // 雨水乾掉的痕
      const dust = new T.CanvasTexture(dc); dust.wrapS = dust.wrapT = T.RepeatWrapping;
      refl.U = { uEnv: { value: refl.rt.texture }, uDustT: { value: dust }, uRefl: { value: 0 }, uDust: { value: 0 }, uBoxMin: { value: new T.Vector3(W.XL != null ? W.XL : -W.RX, 0, -W.RZ) }, uBoxMax: { value: new T.Vector3(W.RX, 2.7, W.RZ) }, uProbe: { value: refl.cc.position.clone() } };
      refl.M = new T.ShaderMaterial({ uniforms: refl.U, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
        vertexShader: 'varying vec3 vWp; varying vec3 vWn;\nvoid main() { vec4 wp = modelMatrix * vec4(position, 1.); vWp = wp.xyz; vWn = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * wp; }',
        fragmentShader: [
          'uniform samplerCube uEnv; uniform sampler2D uDustT; uniform float uRefl, uDust; uniform vec3 uBoxMin, uBoxMax, uProbe; varying vec3 vWp; varying vec3 vWn;',
          'void main() {',
          '  vec3 V = normalize(vWp - cameraPosition), N = normalize(vWn); if (dot(N, V) > 0.) N = -N;',
          '  vec3 Rv = reflect(V, N);',
          '  vec3 a = (uBoxMax - vWp) / Rv, b = (uBoxMin - vWp) / Rv, m = max(a, b); float d = min(min(m.x, m.y), m.z);',   // 房間是個方盒：把反射方向修成「打到牆上的那一點」
          '  vec3 env = sRGBToLinear(textureCube(uEnv, vWp + Rv * d - uProbe, 1.5)).rgb;',
          '  float c = clamp(dot(-V, N), 0., 1.), fres = .05 + .95 * pow(1. - c, 5.);',
          '  float inside = step(0., -V.z);',   // 只有從室內往外看才有室內的反射
          '  vec3 col = env * fres * uRefl * inside;',
          '  col += texture2D(uDustT, vWp.xy * .9).r * uDust * vec3(1., .97, .92);',
          '  gl_FragColor = vec4(col, 1.);',
          '  #include <encodings_fragment>',
          '}'].join('\n') });
    };
    // 窗戶模型可能比這裡晚載入：定時找還沒掛反射片的玻璃（材質名 win_glass），掛一片同形狀的加色片（跟著窗扇一起動）
    const reflAttach = () => { S.traverse(ob => { if (ob.isMesh && ob.material && ob.material.name === 'win_glass' && !ob.userData.refl) { ob.userData.refl = 1; const m = new T.Mesh(ob.geometry, refl.M); m.renderOrder = 6; m.castShadow = m.receiveShadow = false; m.userData.noEdge = 1; ob.add(m); refl.sheets.push(m); refl.sig = ''; } }); };
    const reflCapture = () => { const vis = refl.sheets.map(m => m.visible), tv = tree.visible, bv = bloom.visible; refl.sheets.forEach(m => { m.visible = false; }); tree.visible = false; bloom.visible = false;
      try { refl.cc.update(G.R, S); } catch (e) { console.warn('拍玻璃反射用的室內環境圖時出錯（不影響）', e); } refl.sheets.forEach((m, i) => { m.visible = vis[i]; }); tree.visible = tv; bloom.visible = bv; };
    const treeCol = new T.Color(); let fxT = 0, reflChk = 0;
    const winFx = (dt, t, day, fl) => {
      fxT += dt; tU.uT.value = fxT; tU.uWind.value = G.LOW ? 0 : .6 + 1.6 * cur.wind; tU.uHaze.value = Math.min(.4, cur.haze * .4);   // 近的樹霧要比遠景少（原本 .8，雨天近景樹比後面的遠景還白）
      const b = ((.045 + .955 * day) * (1 - .45 * cur.dark) * .82) * (1 + 2 * fl);
      treeM.color.copy(treeCol.setRGB(b * (1 - .1 * cur.grey) * (.75 + .25 * day), b * (1 - .06 * cur.grey) * (.85 + .15 * day), b));
      // 樹影跟著風晃；窗框的光暈跟著窗外的亮度（陰天、黃昏變弱，晚上和窗簾拉上就沒有，閃電時亮一下），顏色跟著天色
      gbU.uT.value = fxT; gbU.uW.value = G.LOW ? 0 : .6 + 1.6 * cur.wind;
      const curtO = W.curtains[0].open;
      blU.uCol.value.copy(blDay).lerp(cur.side < 0 ? blDawn : blWarm, cur.warm * (1 - cur.grey)).lerp(blGrey, cur.grey * .8);
      blU.uK.value = G.LOW ? 0 : (.3 * day * (1 - .4 * cur.grey) * (1 - .35 * cur.dark) * (1 - .6 * cur.warm) + .15 * fl) * curtO * curtO;
      bloom.visible = blU.uK.value > .003;
      if (G.LOW) { if (refl.on) refl.sheets.forEach(m => { m.visible = false; }); return; }   // 低效模式：不開玻璃反射
      if (!refl.on) reflInit();
      if ((reflChk -= dt) <= 0) { reflChk = 1.5; reflAttach(); }
      if (!refl.sheets.length || G.warming) return;   // 貼圖還在分批傳上顯示卡時先不拍（一拍就是前後左右全部，會把分批傳變成一次傳完、卡住）
      refl.U.uRefl.value = .04 + .4 * (1 - day);   // 原本 1.7：晚上整片玻璃變霧白的鏡子、窗外的樹看不到；.85 還是蓋掉窗外 → .4，室內只淡淡映著   // 晚上窗外黑，室內的反射才顯出來（白天不要調高：場景不是高動態，一強整個窗外就發白）
      refl.U.uDust.value = .016 * day * (1 - .6 * cur.grey) + .006;
      const s2 = [day.toFixed(2), cur.dark.toFixed(2), cur.sun.toFixed(1), W.lamp.on, W.pendant.on, !!(W.floorLamp && W.floorLamp.on), W.curtains[0].open.toFixed(1)].join();
      let shoot = false;
      if (s2 !== refl.sig) { refl.sig = s2; refl.dirty = .8; if (fxT - refl.last > .6) shoot = true; }
      else if (refl.dirty > 0 && (refl.dirty -= dt) <= 0) shoot = true;
      if (refl.due.length && fxT > refl.due[0]) { refl.due.shift(); shoot = true; }   // 進來後補拍幾次：模型陸續載入
      if (shoot) { refl.last = fxT; reflCapture(); }
    };
    G.winFx = { tree, refl, gobo, gbU, bloom, blU, capture: () => { if (refl.on) reflCapture(); } };   // 測試、調整用

    const sunPos = new T.Vector3(), cA = new T.Color(), cB = new T.Color(), cMoon = new T.Color().setHSL(.6, .35, .72), cFlash = new T.Color(.8, .85, 1), cClr = new T.Color(), cTmp = new T.Color();
    const sunBase = 2.1, camP = G.cam.position, DAY_FLOOR = .6;
    return (dt, t) => {
      // 平常切換（選單）約 3 秒到位；進房間後才補到的實際天氣用慢的（每秒靠近 11%，約 25 秒走完九成五）
      const k = Math.min(1, dt * (slowT > 0 ? .12 : 1.3)); if (slowT > 0) slowT -= dt;
      if (lampLater > 0 && (lampLater -= dt) <= 0) autoLamp(true);
      for (const key of lerpKeys) cur[key] += (tgt[key] - cur[key]) * k;
      const { day, warm, el, side } = cur, dark = 1 - day, curt = W.curtains[0].open, curtK = .25 + .75 * curt;
      // 閃電：雷雨時每隔一陣子閃兩下，過一兩秒打雷
      if (cur.storm > .5) { flashT -= dt; if (flashT <= 0) { flashT = G.rnd(7, 19); flash = 1; flash2 = .16 + Math.random() * .12; thunderAt = t + G.rnd(.8, 2.6); } }
      if (flash2 > 0) { flash2 -= dt; if (flash2 <= 0) flash = .8; }
      if (thunderAt && t > thunderAt) { thunderAt = 0; AU.thunder && AU.thunder(); }
      flash = Math.min(1, Math.max(0, flash - Math.max(0, dt) * 5.5)); const fl = flash * flash;
      // 太陽：正午高；清晨黃昏低而斜，但不低到全打在玩家身後的牆上——窗格的光影要落在書桌、地板和側牆靠前的地方
      const elS = Math.max(el, .12 + .2 * warm);
      sunPos.set(-1.4 * elS + side * (3.4 - 1.2 * warm) * (1 - elS), 1.25 + 3.35 * elS, -6.5);
      L.sun.position.copy(sunPos);
      const dawn = Math.max(0, Math.min(1, -side)); cA.setHSL(.1, .5, .84); cB.setHSL(.06 + .04 * dawn, .9 - .38 * dawn, .6 + .12 * dawn); cA.lerp(cB, warm); cA.lerp(cMoon, dark);
      cA.lerp(cFlash, Math.min(1, fl));
      L.sun.color.copy(cA);
      // 黃昏的斜陽是主光（比天光強很多，光帶和陰影才分得開）；閃電也打在這盞上，窗框的影子才會一閃而過
      L.sun.intensity = (sunBase * cur.sun * day * (.6 + .4 * ss(0, .35, el)) * (1 + .7 * warm * (1 - .4 * dawn)) + .05 * cur.sun * dark + 4 * fl) * curtK;
      // 天光：陰雨天整體更暗、偏冷偏灰；黃昏壓低，讓斜陽的暖光帶跳出來（環境反射是固定的白窗，黃昏時把它的比重降下來，房間才會真的變暖）
      // 12-10：白天下雨、燈全關時，木頭桌面和地板原本暗到幾乎全黑（看起來像貼圖不見）→ 白天的天光留一個下限：可以暗，但東西要看得出來。晚上不受影響（乘 day）
      const hk = Math.max(Math.pow(cur.hemi, 1.6), (G.envFloor == null ? DAY_FLOOR : G.envFloor) * day);
      cA.setHSL(.09, .35 * cur.sat, .9); cB.setHSL(.07 + .5 * dawn, (.55 - .35 * dawn) * cur.sat, .78); cA.lerp(cB, warm);
      cB.setHSL(.58, .15, .85); cA.lerp(cB, cur.grey * .85 * (1 - warm * .5)); cB.setHSL(.6, .35, .55); cA.lerp(cB, dark);
      L.hemi.color.copy(cA);
      L.hemi.intensity = (.1 + .52 * day) * (1 - .45 * warm) * hk + fl * .3;
      L.fill.intensity = .32 * day * (.3 + .7 * hk) * (1 - .4 * warm) * (1 - .5 * cur.grey) + .03;
      W.envT = (W.envT || 0) - dt;
      if (W.envT <= 0) {
        W.envT = .4; markMats();
        const ek = (1 - .85 * dark) * (.3 + .7 * hk) * (1 - .45 * warm * day) * .42, gk = ek + (.35 - ek) * dark, ceilK = .25 + .75 * day;
        S.traverse(ob => {
          if (!ob.isMesh) return;
          for (const m of [].concat(ob.material)) {
            if (!m) continue;
            if (m.isMeshStandardMaterial) {
              if (m.userData.keepEnv) { m.envMapIntensity = gk; m.opacity = m.userData.op0 * (1 + 1.1 * dark); } else m.envMapIntensity = ek * (m.userData.envK == null ? 1 : m.userData.envK);
              if (m.userData.ceilGlow === undefined) m.userData.ceilGlow = !!(m.emissive && m.emissive.getHex() === 0x3a3226);
              if (m.userData.ceilGlow) m.emissiveIntensity = ceilK;
            }
          }
        });
      }
      // 檯燈：自己的開關，白天也能開
      W.lamp.k += ((W.lamp.on ? 1 : 0) - W.lamp.k) * Math.min(1, dt * 8);
      W.lamp.light.intensity = W.lamp.k * (5.5 + .3 * day);   // 12-11 v4 協調轉使用者：白天太亮、資料夾被照白 → 白天降到約一半（11.5→5.8），看得出暖光圈、皮紋顏色還在
      //   // 12-11 v3：原本固定 2.9，白天下雨開燈桌上看不出光圈 → 照時段加亮（白天 11.5）；夜晚 5.5：吊燈也開著時光圈還看得出來，只開檯燈也不爆
      W.lamp.bulb.color.setHSL(.11, .6, .3 + W.lamp.k * .55);
      // 窗外照片
      U.uNight.value = ss(.05, .95, dark); U.uWarm.value = warm * (1 - .55 * cur.grey); U.uDawn.value = dawn; U.uDay.value = day; U.uSat.value = cur.sat;
      U.uGrey.value = cur.grey; U.uCloud.value = cur.cloud; U.uDark.value = cur.dark; U.uHaze.value = cur.haze; U.uRain.value = cur.rain; U.uFlash.value = fl * .9; U.uTime.value = t;
      U.uGain.value = (1 + .45 * day * (1 - .6 * warm)) * (1 - .12 * cur.grey * day);   // 白天窗外比牆亮（照室內曝光，窗戶接近過曝）
      // 照片外圍（斜看超出遠景時）露出的是天空色，不是黑色
      cClr.setRGB(.8, .85, .89).lerp(cTmp.setRGB(.74, .75, .77), cur.grey).lerp(cTmp.setRGB(.95, .68, .45), warm * (1 - dawn) * (1 - cur.grey) * .6).lerp(cTmp.setRGB(.03, .04, .07), U.uNight.value);
      G.R.setClearColor(cClr);
      // 雨
      const rk = Math.min(1, cur.rain), raining = rk > .02;
      if (raining) {
        const n = Math.round(RAIN_N * Math.min(1, .6 * cur.rain)), slant = .014 + .04 * cur.storm, hw = .003;   // 雨：六成；雷雨：全部
        const lampL = Math.max(W.lamp.k, W.pendant ? W.pendant.k * .8 : 0), sp = 1 + .25 * cur.storm;
        for (let i = 0; i < n; i++) {
          let y = rainY[i] - dt * rainSp[i] * sp; if (y < 0) { y += 3.2; rainX[i] = G.rnd(-1.9, 1.9); } rainY[i] = y;
          const x = rainX[i], z = rainZ[i], len = rainLen[i], tx = x - slant * len * 6, ty = y - len;
          const dx = x - camP.x, dz = z - camP.z, il = hw / (Math.hypot(dx, dz) || 1), wx = dz * il, wz = -dx * il, j = i * 12;
          rV[j] = x - wx; rV[j + 1] = y; rV[j + 2] = z - wz; rV[j + 3] = x + wx; rV[j + 4] = y; rV[j + 5] = z + wz;
          rV[j + 6] = tx - wx; rV[j + 7] = ty; rV[j + 8] = z - wz; rV[j + 9] = tx + wx; rV[j + 10] = ty; rV[j + 11] = z + wz;
          const bN = rainNear[i] * (.1 + .9 * lampL) * dark, bD = 1 - dark;
          const r = cRainDay.r * bD + cRainNight.r * bN, g = cRainDay.g * bD + cRainNight.g * bN, b = cRainDay.b * bD + cRainNight.b * bN;
          for (let q = 0; q < 12; q += 3) { rC[j + q] = r; rC[j + q + 1] = g; rC[j + q + 2] = b; }
        }
        rainGeo.attributes.position.needsUpdate = true; rainGeo.attributes.color.needsUpdate = true;
        rainGeo.setDrawRange(0, n * 6);
        rainM.opacity = Math.min(.58, rk * (.18 + .3 * dark + .35 * fl));   // 後製描邊只略過 < .6 的半透明物件
      } else if (rainGeo.drawRange.count) rainGeo.setDrawRange(0, 0);
      if (raining && !dropsBuilt) buildDrops();
      // 畫好之後就一直畫（不下雨時透明度 0），shader 在閒置時就編好，切到下雨那一下不會卡
      dropM.visible = dropsBuilt; dropM.opacity = .45 * rk;
      if (dropsBuilt && rk > .002) {
        const sash = W.window.sash; sash.updateMatrixWorld(); dropLow.position.set(0, 1.305 + (sash.position.y - W.window.y0), -RZ - .022);
        const b = .12 + .88 * day + .12 * W.lamp.k * dark + fl; dropM.color.setRGB(b * .95, b, b * 1.04);
      }
      // 窗外近景樹、玻璃反射
      winFx(dt, t, day, fl);
      // 曝光與手電筒
      G.envDark = dark;
      G.R.toneMappingExposure = 1.0 + dark * .25 + .1 * cur.grey * day;   // 陰雨天眼睛會適應一點，不要全部暗掉
      W.night = dark > .5;
    };
  };
})();
