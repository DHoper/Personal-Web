/* Koros Studio 3D — 天氣與旁白 */
(() => {
  // 12-09：天氣改由 env.js 決定（預設照實際天氣、選單可換），這裡只留目前天氣給旁白用
  G.WEATHER = { now: 'sunny' };
  G.WEATHER_FX = {
    sunny: { sun: 1, sky: 0xffffff, out: 0xffffff, hemi: 1, wind: .3, label: '晴' },
    cloudy: { sun: .3, sky: 0xb9bfc5, out: 0xcdd2cb, hemi: .88, wind: .4, label: '陰' },
    rain: { sun: .07, sky: 0x868d96, out: 0x939c95, hemi: .72, wind: .6, label: '雨' },
    windy: { sun: .85, sky: 0xf2f4f6, out: 0xf0f2ec, hemi: 1, wind: 1, label: '風' },
  };

  // 旁白：key → 天氣/日夜 → 台詞。用 '*' 當通用。
  // 寫法（12-10 第四版，使用者要「有文學氣質一點」）：一句，寫看得見聽得見的；句子要有節奏，不講道理、不用套語（彷彿、靜靜、歲月之類）。
  const L = {
    enter: {
      'sunny/day': ['陽光落在桌面上，一格一格的，是窗櫺的形狀。', '晴天。窗框的影子躺在地板上。'],
      'sunny/dawn': ['天剛亮。光只夠得到窗台。'],
      'rain/dawn': ['天還沒亮透，雨已經在下了。'],
      '*/dawn': ['天還沒亮透。'],
      'sunny/dusk': ['日頭斜了，桌面染成橘色。'],
      'rain/dusk': ['傍晚有雨，天黑得比平常早。'],
      '*/dusk': ['天色一點一點暗下來。'],
      'cloudy/day': ['陰天。屋裡靜得聽見鐘在走。'],
      'rain/day': ['外面下著雨。玻璃上的水，一道一道往下走。'],
      'windy/day': ['風很大。窗外的樹沒有一刻是靜的。'],
      '*/night': ['夜裡。屋裡的燈都亮著。'],
      'rain/night': ['夜裡有雨。燈亮著，雨在窗外。'],
    },
    windowOpen: {
      'sunny/day': ['風進來了，帶著草的氣味。', '鳥叫聲一下子近了。'],
      'cloudy/day': ['空氣涼涼的，雲壓得很低。'],
      'rain/day': ['雨聲一下子大了，有幾滴落在窗台上。'],
      'windy/day': ['風灌進來，窗簾鼓了起來。'],
      'sunny/night': ['夜風是涼的，草裡有蟲在叫。'],
      'cloudy/night': ['外面很黑，一顆星也沒有。'],
      'rain/night': ['雨聲湧了進來。'],
      'windy/night': ['風有點冷，樹影晃個不停。'],
    },
    windowClose: {
      'rain/*': ['窗一關，雨就遠了。'],
      'windy/*': ['窗一關，風就留在外面了。'],
      '*/*': ['窗關上了。'],
    },
    curtainClose: { '*/day': ['窗簾拉上，屋裡暗了一半。'], '*/night': ['窗簾拉上了。'] },
    curtainOpen: { 'sunny/day': ['窗簾一拉開，光就鋪了進來。'], '*/*': ['窗簾拉開了。'] },
    lampOn: { '*/*': ['檯燈亮了，桌面浮出一圈黃。'] },
    lampOff: { '*/night': ['檯燈關了，桌面沉了下去。'], '*/*': ['檯燈關了。'] },
    pendantOn: { '*/*': ['吊燈亮了。'] },
    // 壁爐點火、熄火（12-10 深夜）：程式還沒呼叫，等程式會話在 world.js fireplace 的 use() 接 G.say('fireOn'／'fireOff')
    fireOn: { '*/*': ['火點著了，低低的一道，地板上多了一片暖光。'] },
    fireOff: { '*/*': ['火熄了，呼呼聲也跟著停了。'] },
    // 坐下：書桌椅、扶手椅各一組
    sit: { '*/*': ['坐下來，桌上的東西都在手邊。'] },
    sitArm: { '*/*': ['椅子很深，人往後一靠就陷了進去。'] },
    tapir: { '*/*': ['牠翻了個身，又睡了。', '牠的鼻子動了動，沒有醒。', '牠哼了一聲，大概還在夢裡。'] },
    mug: { '*/*': ['咖啡還有一點溫。'] },
    plant: { '*/*': ['澆了點水，土的顏色深了。'] },
    door: { '*/*': ['門外還有別的地方可去。'] },              // 只在 CONTENT.links 有東西時才唸
    drawer: { '*/*': ['抽屜滑了出來，帶出一點舊紙和木頭的味道。'] },   // 12-10：不列裡面的東西（使用者：物品會被單獨描述，大家有眼睛可以自己看；內容物也已重整）
    typewriter: { '*/*': ['捲筒上夾著一張紙。你問什麼，它就打什麼。'] },
    corkboard: { '*/*': ['幾張紙，沒有兩張是同一種。'] },
    book: { '*/*': ['書頁舊了，邊角翻得發軟。'] },
    shelf: { '*/*': ['書背上的字，有的是印的，有的是手寫的。'] },
    stamp: { '*/*': ['蓋好了。紙上多了一隻貘。'] },
    stampFull: { '*/*': ['這一張蓋滿了。'] },
  };
  let last = '', q = [], showing = false, seen = new Set();
  G.say = (key, opt = {}) => {
    if (opt.once && seen.has(key)) return; seen.add(key);
    const t = L[key]; if (!t) return;
    const w = ({ overcast: 'cloudy', storm: 'rain', fog: 'cloudy' })[G.WEATHER.now] || G.WEATHER.now, d = G.W && G.W.night ? 'night' : 'day';
    // 清晨、黃昏有自己的台詞就先用（沒有就當白天）
    const ph = d === 'day' && G.W && (G.W.phase === 'dawn' || G.W.phase === 'dusk') ? G.W.phase : '';
    const pool = (ph && (t[`${w}/${ph}`] || t[`*/${ph}`])) || t[`${w}/${d}`] || t[`*/${d}`] || t[`${w}/*`] || t['*/*']; if (!pool) return;
    let line = pool[(Math.random() * pool.length) | 0]; if (line === last && pool.length > 1) line = pool.find(x => x !== last);
    last = line; q = [line]; if (!showing) next();
  };
  G.sayText = line => { last = line; q = [line]; clearTimeout(next.t); showing = false; next(); };
  function next() {
    const el = document.getElementById('say'); const line = q.shift();
    if (!line) { showing = false; el.classList.remove('on'); return; }
    showing = true; el.textContent = line; el.classList.add('on');
    clearTimeout(next.t); next.t = setTimeout(() => { el.classList.remove('on'); setTimeout(next, 400); }, 1800 + line.length * 110);
  }
})();
