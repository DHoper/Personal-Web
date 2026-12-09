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
  const L = {
    enter: {
      'sunny/day': ['陽光從窗戶照在桌上，是個適合工作的日子。', '今天天氣很好，桌上的東西都被曬得暖暖的。'],
      'sunny/dawn': ['天剛亮，陽光淡淡的，窗外還有點涼。', '一大早，光才剛照到窗台。'],
      'rain/dawn': ['清晨在下雨，天亮得特別慢。'],
      '*/dawn': ['一大早，房間裡只有時鐘在走。'],
      'sunny/dusk': ['太陽快下山了，桌上被照得一片橘。', '傍晚了，光從窗邊斜斜地照進來。'],
      'rain/dusk': ['傍晚下著雨，天黑得比平常早。'],
      '*/dusk': ['傍晚了，天色慢慢暗下來。'],
      'cloudy/day': ['外面陰陰的，房間裡安靜得只聽得到時鐘。', '天色灰灰的，正好適合待在室內。'],
      'rain/day': ['外面在下雨，雨聲讓房間顯得更安靜了。', '下雨天。角落那隻馬來貘睡得更熟了。'],
      'windy/day': ['風吹得樹葉沙沙響，窗簾也輕輕晃著。', '今天風有點大，聽得到窗外的樹在搖。'],
      '*/night': ['晚上了，只剩檯燈的光。', '窗外暗了，桌燈還亮著。'],
      'rain/night': ['夜裡下著雨，檯燈的光顯得特別暖。'],
    },
    windowOpen: {
      'sunny/day': ['窗戶一推開，風就進來了，帶著一點草的味道。', '外面的鳥叫聲一下子變清楚了。', '陽光很好，連空氣都是暖的。'],
      'cloudy/day': ['空氣有點涼，雲很厚，大概快下雨了。', '風是濕的，聞得到雨的味道。'],
      'rain/day': ['雨聲一下子大了起來，有幾滴打在窗台上。', '雨下得不小，窗台很快就濕了。'],
      'windy/day': ['風一下子灌進來，窗簾整個飄了起來。', '好大的風，桌上的紙差點被吹走。'],
      'sunny/night': ['夜裡的風涼涼的，蟲在叫。', '外面很安靜，只剩蟲鳴。'],
      'cloudy/night': ['夜很暗，看不到星星。'],
      'rain/night': ['夜雨的聲音，很適合聽著寫程式。'],
      'windy/night': ['晚上的風有點冷，樹影一直在晃。'],
    },
    windowClose: {
      'rain/*': ['關上窗，雨聲又變得遠遠的。'],
      'windy/*': ['關上窗，房間一下子安靜下來。'],
      '*/*': ['關上窗。', '外面的聲音被隔在玻璃外了。'],
    },
    curtainClose: { '*/day': ['窗簾拉上，房間暗了下來。'], '*/night': ['窗簾拉上，看不見外面了。'] },
    curtainOpen: { 'sunny/day': ['窗簾拉開，光又照進來了。'], '*/*': ['窗簾拉開了。'] },
    lampOn: { '*/night': ['打開檯燈，桌面亮了起來。', '檯燈一開，房間就暖了。'], 'rain/*': ['下雨天，開著檯燈比較好看字。'], '*/*': ['打開檯燈。'] },
    lampOff: { '*/night': ['關掉檯燈，房間一下子暗了。'], '*/*': ['關掉檯燈。'] },
    pendantOn: { '*/night': ['開了吊燈，房間亮多了。'], '*/day': ['白天開燈好像有點浪費。'] },
    radioOn: { 'rain/*': ['下雨天配爵士，剛剛好。'], '*/night': ['夜裡的電台，放著老爵士。'], '*/*': ['收音機裡傳來一段老爵士。'] },
    // 坐下：書桌椅、扶手椅各一組
    sit: { '*/*': ['桌上的東西都在手邊。'] },
    sitArm: { '*/*': ['椅子很深，坐下去就不太想起來。'] },
    tapir: { '*/*': ['牠翻了個身，又睡著了。', '軟軟的，好像在作夢。', '戳醒牠好像不太好。'] },
    mug: { '*/*': ['還有點溫。'] },
    plant: { 'sunny/*': ['葉子在陽光下亮亮的。'], '*/*': ['澆了點水。'] },
    door: { '*/*': ['門外還有其他入口。'] },              // 只在 CONTENT.links 有東西時才唸
    drawer: { '*/*': ['一張名片，一把鑰匙。'] },
    typewriter: { '*/*': ['捲筒上夾著一張紙。問什麼，它就打什麼。'] },
    corkboard: { '*/*': ['四張便條，圖釘顏色不一樣。'] },
    book: { '*/*': ['書頁有點舊了，邊角翻得軟軟的。'] },
    shelf: { '*/*': ['書背有的手寫，有的印刷。'] },
    stamp: { '*/*': ['蓋好了。是一隻貘。'] },
    stampFull: { '*/*': ['這張蓋滿了。'] },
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
