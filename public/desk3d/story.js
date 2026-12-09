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
  // 寫法（12-09 深夜重寫，同 viewtext.js 開頭）：一句一個準確的畫面，短；不抒情、不下評語（「適合工作的日子」「剛剛好」）、
  // 不用疊字形容詞（暖暖的、軟軟的）。40 字內，畫面上只停幾秒。
  const L = {
    enter: {
      'sunny/day': ['陽光落在桌面上，照出一層很薄的灰。', '晴天。窗框的影子躺在地板上，慢慢地移。'],
      'sunny/dawn': ['天剛亮。光還是冷的，只到窗台為止。', '清晨。第一道光先照到窗台，還沒輪到桌子。'],
      'rain/dawn': ['清晨有雨，天亮得不太情願。'],
      '*/dawn': ['天還沒全亮。房間裡在動的，只有鐘。'],
      'sunny/dusk': ['太陽快下去了，整張桌子是橘色的。', '黃昏。斜進來的光，把每樣東西的影子都拉長了。'],
      'rain/dusk': ['傍晚下著雨，天黑得比該黑的時候早。'],
      '*/dusk': ['天色一格一格暗下來，還不到開燈的時候。'],
      'cloudy/day': ['陰天。光是平的，什麼東西都沒有影子。', '天色灰白。房間裡靜得聽得見鐘在走。'],
      'rain/day': ['外面在下雨。雨聲把這個房間圍了起來。', '雨天。角落那隻貘睡得比平常更沉。'],
      'windy/day': ['風很大，樹的聲音一陣一陣傳進來。', '起風了。窗外的樹搖個不停，屋裡一樣東西也沒動。'],
      '*/night': ['夜裡。整個房間只有檯燈那一圈是醒著的。', '窗外全暗了，桌燈沒有關。'],
      'rain/night': ['夜裡下著雨。檯燈的光圈之外，都是雨聲。'],
    },
    windowOpen: {
      'sunny/day': ['窗一推開，風就進來了，帶著曬過的草味。', '鳥叫聲忽然近了。', '外面的空氣是暖的。'],
      'cloudy/day': ['空氣涼而重，雲壓得很低。', '風是濕的。雨還沒下，味道先到了。'],
      'rain/day': ['雨聲一下子近了，幾滴濺上窗台。', '雨不小。窗台很快濕了一片。'],
      'windy/day': ['風灌進來，窗簾整個揚了起來。', '好大的風。桌上的紙掀了一下角。'],
      'sunny/night': ['夜風是涼的，草裡有蟲在叫。', '外面很靜，靜得聽得出蟲不只一種。'],
      'cloudy/night': ['夜很沉，一顆星也沒有。'],
      'rain/night': ['夜雨的聲音進來了。這種聲音不催人。'],
      'windy/night': ['夜裡的風有點冷，樹影晃個不停。'],
    },
    windowClose: {
      'rain/*': ['窗一關，雨聲退到玻璃後面。'],
      'windy/*': ['窗一關，風就成了別人的事。'],
      '*/*': ['窗關上了。', '外面的聲音留在玻璃那一邊。'],
    },
    curtainClose: { '*/day': ['窗簾拉上，白天被擋在外面。'], '*/night': ['窗簾拉上，夜色也就看不見了。'] },
    curtainOpen: { 'sunny/day': ['窗簾一拉開，光就回來了。'], '*/*': ['窗簾拉開了。'] },
    lampOn: { '*/night': ['檯燈亮了，桌面浮出一圈光。', '燈一開，夜就退到光圈外面。'], 'rain/*': ['雨天的光不夠，還是開了燈才看得清字。'], '*/*': ['檯燈亮了。'] },
    lampOff: { '*/night': ['檯燈一關，房間沉進暗裡。'], '*/*': ['檯燈關了。'] },
    pendantOn: { '*/night': ['吊燈亮了，房間的四個角都看得見了。'], '*/day': ['白天開燈。沒有亮多少，只是多了一層黃。'] },
    radioOn: { 'rain/*': ['一陣沙沙聲之後，雨聲裡多了一段搖擺。'], '*/night': ['深夜的電台，放的是沒有人點的老歌。'], '*/*': ['一陣沙沙聲之後，是一段老爵士。'] },
    // 坐下：書桌椅、扶手椅各一組
    sit: { '*/*': ['坐下來，桌上每樣東西都在伸手可及的地方。'] },
    sitArm: { '*/*': ['椅子很深。坐進去的人，短時間內不會想起來。'] },
    tapir: { '*/*': ['牠翻了個身，沒有醒。', '鼻子動了動，大概正夢到吃的。', '牠哼了一聲。那不是歡迎的意思。'] },
    mug: { '*/*': ['杯子還是溫的。人剛走不久。'] },
    plant: { 'sunny/*': ['水滲下去了，葉子在光裡亮了一下。'], '*/*': ['水滲進土裡，很快就看不見了。'] },
    door: { '*/*': ['門外還有別的去處。'] },              // 只在 CONTENT.links 有東西時才唸
    drawer: { '*/*': ['一張名片，一把鑰匙。就這兩樣。'] },
    typewriter: { '*/*': ['紙已經捲好了。你問，它替不在場的人回答。'] },
    corkboard: { '*/*': ['四張便條，四種顏色的圖釘。'] },
    book: { '*/*': ['書角翻軟了。這是讀過不只一次的書。'] },
    shelf: { '*/*': ['書背有印的，也有手寫的。手寫的那幾本不是買來的。'] },
    stamp: { '*/*': ['印子落下去，是一隻貘。'] },
    stampFull: { '*/*': ['這一張蓋滿了。換下一張。'] },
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
