/* Koros Studio 3D — 天氣與旁白 */
(() => {
  // 每次進來天氣不同
  const pickW = () => { const r = Math.random(); return r < .38 ? 'sunny' : r < .62 ? 'cloudy' : r < .84 ? 'rain' : 'windy'; };
  const hw = (location.hash || '').slice(1); G.WEATHER = { now: ['sunny', 'cloudy', 'rain', 'windy'].includes(hw) ? hw : pickW() };
  G.WEATHER_FX = {
    sunny: { sun: 1, sky: 0xffffff, out: 0xffffff, hemi: 1, wind: .3, label: '晴' },
    cloudy: { sun: .3, sky: 0xb9bfc5, out: 0xcdd2cb, hemi: .88, wind: .4, label: '陰' },
    rain: { sun: .07, sky: 0x868d96, out: 0x939c95, hemi: .72, wind: .6, label: '雨' },
    windy: { sun: .85, sky: 0xf2f4f6, out: 0xf0f2ec, hemi: 1, wind: 1, label: '風' },
  };

  // 旁白：key → 天氣/日夜 → 台詞。用 '*' 當通用。
  const L = {
    enter: {
      'sunny/day': ['陽光從窗戶斜斜照在桌上，是個適合工作的下午。', '今天天氣很好，桌上的東西都被曬得暖暖的。'],
      'cloudy/day': ['外面陰陰的，房間裡安靜得只聽得到時鐘。', '天色灰灰的，正好適合待在室內。'],
      'rain/day': ['外面在下雨，雨聲讓房間顯得更安靜了。', '下雨天。角落那隻馬來貘睡得更熟了。'],
      'windy/day': ['風吹得樹葉沙沙響，窗簾也輕輕晃著。', '今天風有點大，聽得到窗外的樹在搖。'],
      '*/night': ['晚上了，只剩檯燈的光。', '夜裡的工作室，比白天更像一個人的地方。'],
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
    curtainClose: { '*/day': ['拉上窗簾，房間暗了一些。'], '*/night': ['拉上窗簾，外面的夜色看不見了。'] },
    curtainOpen: { 'sunny/day': ['光又照進來了。'], '*/*': ['拉開窗簾。'] },
    nightOn: { '*/*': ['天暗了，打開檯燈。', '換成晚上的工作室。'] },
    nightOff: { 'sunny/*': ['關掉檯燈，回到白天。'], '*/*': ['回到白天。'] },
    pendantOn: { '*/night': ['開了吊燈，房間亮多了。'], '*/day': ['白天開燈好像有點浪費。'] },
    radioOn: { 'rain/*': ['下雨天配爵士，剛剛好。'], '*/night': ['夜裡的電台，放著老爵士。'], '*/*': ['收音機裡傳來一段老爵士。'] },
    sit: { '*/*': ['坐下來。從這裡伸手就碰得到桌上的每樣東西。', '坐在桌前，像是這間工作室的主人。'] },
    tapir: { '*/*': ['牠翻了個身，又睡著了。', '軟軟的，好像在作夢。', '戳醒牠好像不太好。'] },
    mug: { '*/*': ['咖啡還有點溫。', '是黑咖啡，沒加糖。'] },
    plant: { 'sunny/*': ['葉子在陽光下亮亮的。'], 'rain/*': ['下雨天也要澆水嗎？好像不用。'], '*/*': ['澆了點水。'] },
    door: { '*/*': ['門外還有其他入口。'] },
    drawer: { '*/*': ['抽屜裡放著一些證件和雜物。'] },
    typewriter: { '*/*': ['打字機旁邊放著一疊空白的紙。問什麼，它就打出什麼。'] },
    laptop: { '*/*': ['筆電還開著，螢幕上是另一個像素風的世界。'] },
    corkboard: { '*/*': ['軟木板上釘著做過的工作，一張一張。'] },
    book: { '*/*': ['書頁有點舊了，邊角翻得軟軟的。'] },
    shelf: { '*/*': ['書架上每一本書，都是一項會的東西。'] },
    stamp: { '*/*': ['蓋好了。馬來貘印章。'] },
    clockNight: { '*/*': ['已經很晚了。'] },
  };
  let last = '', q = [], showing = false, seen = new Set();
  G.say = (key, opt = {}) => {
    if (opt.once && seen.has(key)) return; seen.add(key);
    const t = L[key]; if (!t) return;
    const w = G.WEATHER.now, d = G.W && G.W.night ? 'night' : 'day';
    const pool = t[`${w}/${d}`] || t[`*/${d}`] || t[`${w}/*`] || t['*/*']; if (!pool) return;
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
