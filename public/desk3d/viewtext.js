// 檢視（V）時右側的一兩句說明。12-09 改成用物件 id 找（world.js reg() 的 id），不比對名字。
// 值可以是字串，或函式（回傳字串，例：月曆依內容回傳不同句）。找不到 id 時，用「前綴.*」那一條（例：book.*）。
// 規則：40 字內；只寫看得到、聽得到、摸得到的痕跡；「看來主人…」全房只有 6 句（馬克杯、檯燈、字紙簍、名片、魔術方塊、衣帽架）。
// 標「保底」的是還沒對照模型確認的句子，見設計稿第 8 節待目視第 17 項。
window.VIEWTEXT = {
  // ---- 窗與後牆 ----
  window: '下窗扇推得上去，窗台有一點灰。',
  velvet: '厚毛麻織的人字紋，拉上以後外面的聲音小了一半。',
  blind: '',
  clock: '比手機快了幾分鐘。',
  'sticky.c': '字寫得很用力。',
  'sticky.b': '角落畫了一隻小貘。',
  tapir: '窩裡睡著一隻馬來貘，鼻子偶爾動一下。',
  plant: '土還是濕的。',
  wastebin: '紙團都揉得很小。看來主人很少一次就寫好。',
  sidetable: '小邊桌，上面放著一盆植物。',                      // 保底
  pendant: '吊燈從天花板垂下來，燈罩是淺色的。',                  // 保底

  // ---- 書桌 ----
  desk: '實木書桌，桌腳很粗。',                                  // 保底
  chair: '椅子沒推回桌子底下。',
  lamp: '燈頭壓得很低。看來主人晚上常在這裡。',
  drawer: '拉開時有木頭摩擦的聲音。',
  bizcard: '名片上沒印頭銜。看來主人不太在意這個。',
  key: '黃銅小鑰匙，綁著一張紙牌。',
  typewriter: '捲筒上夾著一張紙，色帶有點灰。',
  laptop: () => { const lk = window.CONTENT && CONTENT.laptop && CONTENT.laptop.link; return `螢幕還亮著，左上角只有${lk && !/^【/.test(lk) ? '兩' : '一'}個圖示。`; },   // link 空＝只有一個圖示
  'sticky.a': '紙角翹起來了。',
  frame: '背板用幾片銅片卡著，背面寫了幾行字。',                   // fr-back.webp 畫的是六片，不寫數字
  newspaper: '摺痕壓得很平，角落的填字遊戲填了一半。',
  folder: '車線沿著四邊走，燙金字已經淡了。',
  notebook: '有幾行劃掉了，「回信」還沒劃。',
  envelope: '紅蠟封還很新，收件人那欄空著。',
  pencilcup: '插的全是鉛筆，沒有一支原子筆。',                     // 模型是 4 支同長的鉛筆，不能寫「六支、長短不一」
  pencils: '紅的那支削得最短。',
  mug: '杯緣沒有奶精的痕跡。看來主人喝黑的。',
  stampcard: () => (window.G && G.W && G.W.decals && G.W.decals.length ? '蓋了幾隻貘，底下那張還是白的。' : '一疊白色小卡，旁邊就是印章和印台。'),   // 一開始卡上沒有印子
  stamp: '刻的是一隻貘。',
  inkpad: '朱紅印泥，中間按得比邊緣淺。',

  // ---- 左牆與閱讀角 ----
  corkboard: '釘孔比便條多，換過不少張。',
  'card.1': '方框一個接一個，最後一格空著。',
  'card.2': '箭頭擦掉重畫過一次。',
  'card.3': '格子畫得很直，像用尺。',
  'card.4': '最後一格還沒勾。',
  armchair: '皮面扶手，很寬。',                                  // 保底
  readingtable: '桌面剛好放得下一具電話。',                         // 程式沒畫杯印，不寫看不到的東西
  phone: '撥號盤中間的小卡，用鋼筆寫著號碼。',
  floorlamp: '黃銅燈桿，布燈罩。',                                // 保底
  floorplant: '葉子比手掌還大。',                                  // 保底
  herbarium: () => (window.CONTENT && CONTENT.herbarium ? '標籤上只寫了地點。' : '蕨葉壓得極平，標籤是手寫的。'),

  // ---- 書架 ----
  bookshelf: '五層的木書架，最下層放著一個紙箱。',                  // 保底
  'case.*': '書背是手寫的，膠帶顏色不一樣。',
  'book.*': def => (def && def.viewNote) || (def && def.title ? '書頁邊緣有翻過的痕跡。' : '書背的字磨掉了。'),
  'plate.*': def => (def && def.title ? '銅牌上刻著這一層的名字。' : '銅牌上沒刻字。'),
  smallframe: '和牆上那幅是同一張，縮小了。',
  cube: '六面沒有一面是齊的。看來主人轉不回去，也沒打算收起來。',
  globe: '底座的黃銅擦得很亮，球面有幾處褪色。',
  stampbook: '有一格空著，旁邊用鉛筆寫了一個地名。',
  cactus: '頂上開著一朵粉紅小花。',
  box: '紙箱沒有蓋子，裡面是一疊印出來的紙。',

  // ---- 前牆與門邊 ----
  'works.*': '封面是自己印的，紙比內頁厚。',
  radio: '木殼收音機，旋鈕的銅邊磨亮了。',
  radiolist: '紙膠帶貼的，最下面一行是後來補上的。',
  vase: '花穗一碰就掉絮。',
  credenza: '矮櫃頂上擺著收音機和一疊小冊。',                      // 保底
  landscape: '河谷起霧，沒有署名。',
  'art.celestial': '太陽畫在正中間。那個年代，這樣畫還得附上說明。',
  koros: '底座刻著 ΚΟΡΟΣ，飽足。舉起的杯子是滿的。',
  'art.formosa': '島橫著畫，西邊朝上，地名寫的是荷蘭文。',
  calendar: () => {
    const c = window.CONTENT && CONTENT.calendar;
    return c && c.note && !/^【/.test(c.note) ? `有一天用鉛筆輕輕圈起來，旁邊寫著「${c.note}」。` : '有一天用鉛筆輕輕圈起來，旁邊寫了兩個字。';
  },
  switch: '漆被按掉了一小塊。',
  door: '黃銅門把，轉起來有一點鬆。',
  coatrack: '大衣和帽子都還掛著。看來主人沒走遠。',                // 需目視模型實際掛了什麼
  specimen: '蝴蝶的藍換個角度就變。標籤的字很小。',
  rug: '地毯邊的流蘇有幾根打結。',
};
// 用 id 找說明：先找完全相同，再找「前綴.*」
window.viewTextFor = def => {
  const VT = window.VIEWTEXT, id = (def && def.id) || '';
  let v = VT[id]; if (v == null && id.includes('.')) v = VT[id.split('.')[0] + '.*'];
  if (typeof v === 'function') v = v(def);
  return v || '';
};
