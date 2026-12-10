/* Koros Studio 3D — 房間裡的內容（12-09 重排：照「物件」分，不照內容類型分）
   之後換內容只改這個檔，物件上的字和右側讀文字面板會一起變。
   【填：要放什麼｜例：範例】＝要換成你自己的內容。「例：」後面只示範長度和語氣，整句換掉也可以。
   真實資料只留兩樣：名字、聯絡信箱（12-09 晚 使用者：電話改成信箱）。其他個人資料（地點、公司、作品網址、照片）都已拿掉。
   字數：手寫紙條 25 字內、明信片 38 字內（畫布只排得下 4 行各 10 字）、旁白 40 字內。
   這個檔裡主人口吻的字（明信片、便利貼、草稿、問答）一律等本人自己寫，不代寫（12-10 使用者：代寫的「偏爛、偏隨便、偏 AI」）。 */

// 聯絡信箱分段存、執行時才組起來，不讓整串地址原樣出現在檔案裡（擋最簡單的爬蟲）。函式名稱沿用 phone（各處都這樣叫）
const OWNER = { name: '林廷一', nick: 'Koros', phoneParts: ['gxgemini777', '@', 'gmail.com'] };
OWNER.phone = () => OWNER.phoneParts.join('');
OWNER.tel = () => OWNER.phone();
OWNER.hasPhone = () => /^[^@\s]+@[^@\s]+\.[a-z]+$/i.test(OWNER.phone());

const CONTENT = {
  // 進門畫面大標下面那一句（空字串就不顯示）
  subtitle: '【填：一句｜例：主人剛出門，門沒鎖。】',

  // ---- 書桌 ----
  // 相框：正面照片（空＝用現有風景圖；要換就放 a/frame.webp，直幅 3:4、至少 600px，填 'frame.webp'），背面手寫幾行＋一個日子（＝月曆每個月鉛筆圈的那一號）
  frame: { photo: '', back: ['【填：兩三行｜例：寫程式，】', '【填｜例：也做些自己想玩的小東西。】'], day: '【填：只填日｜例：十二號】' },

  // 資料夾：6 頁。flow＝四步流程圖，check＝勾選清單（circled 是有紅筆圈的項目）
  folder: [
    { h: '【填：一句標題｜例：寫程式的人】', lines: ['【填：我是誰，兩句】'] },
    { h: '做事的順序', flow: ['【填｜例：問清楚】', '【填｜例：畫出來】', '【填｜例：做出來】', '【填｜例：交出去】'], lines: ['【填：每一步一句】'] },
    { h: '開工前會問的事', check: ['【填｜例：沒有它，現在怎麼辦】', '【填｜例：做完以後誰來顧】', '【填】', '【填】'], circled: [0, 2] },
    { h: '在意的事', lines: ['【填：兩三句】'] },
    { h: '卡住的時候', lines: ['【填：兩三句】'] },
    { h: '工作以外', lines: ['【填：兩三句】'] },
  ],

  // 報紙：報頭、頭版（最近在忙的一件事）、內頁三則（做過的事，各 60 字內）、小廣告。天氣欄自動跟著窗外
  newspaper: {
    mast: '書桌日報',
    lead: { title: '【填：最近在忙的一件事，新聞標題｜例：舊系統資料一夜搬完，早班沒人發現】', body: '【填：兩行，講問題不講技術清單】' },
    items: [
      { title: '【填：標題】', body: '【填：做過的事，60 字內】' },
      { title: '【填：標題】', body: '【填：做過的事，60 字內】' },
      { title: '【填：標題】', body: '【填：做過的事，60 字內】' },
    ],
    ad: '徵求能把魔術方塊轉回去的人。洽本報。',
  },

  // 筆記本：手寫待辦（x＝已劃掉）。「回信」對到信封收件人空著、「最黃那張」對到軟木板上發黃的便條
  todo: [
    { t: '澆水', x: 1 },
    { t: '回信' },
    { t: '換掉軟木板最黃那張' },
    { t: '買咖啡豆' },
    { t: '換打字機色帶', x: 1 },
  ],

  // 信封裡的明信片：寫給來的人的兩三句（60 字內），署名固定「— Koros」；其他聯絡方式可空
  postcard: '【填：寫給來的人的兩三句，38 字內｜例：隨便看，東西放回原位就好。】',
  postcardContact: '',
  // 字紙簍：明信片那段話寫壞的前幾版，每撿一團輪一句
  drafts: ['【填｜例：謝謝你來。】', '【填：另一版】', '【填：再一版】'],

  // 筆電：只留兩個圖示。link 空＝只剩一個圖示
  laptop: { title: '【填：正在做的東西】', lines: ['【填：兩行說明】'], shot: '', link: '' },

  // 便利貼：A 在筆電上蓋右上角、B 在貘窩上方的牆、C 在時鐘左邊
  notes: { laptop: '【填：寫給自己的提醒，25 字內｜例：先問為什麼要，再問要什麼。】', tapir: '【填：一句｜例：牠晚上會打呼，別叫醒。】', clock: '【填｜例：快七分鐘，別調回來。】' },
  clockFast: 7,   // 時鐘比真實時間快幾分鐘（跟便利貼 C 對得上）

  // 三支鉛筆筆桿上刻的字；紅的削得最短（對到資料夾的紅圈）
  pencils: [['HB', '【填｜例：寫規格】'], ['2B', '【填｜例：畫流程】'], ['紅', '【填｜例：圈還沒決定的事】']],

  // 抽屜：名片背面一行手寫、備用鑰匙紙牌（一個待過的地方，不寫名字）
  cardBack: '【填：一行｜例：白天在忙，晚上比較好找。】',
  key: '【填：一個待過的地方，不寫名字，一句｜例：舊辦公室的後門。最後一個走的人要記得鎖。】',

  // ---- 軟木板：4 張便條，一張一個領域。draw：flow 流程圖／wiring 接線圖／ledger 帳本格／checklist 勾選清單
  // pin＝圖釘顏色（＝書架頂層工作筆記書背膠帶的顏色）；back＝背面一次實際的狀況（兩句、不寫公司名）；yellowed＝發黃的那張
  corkCards: [
    { id: 'card.1', title: '【填：領域｜例：把需求變成規格】', draw: 'flow', pin: 'red', back: '【填：一次實際的狀況，兩句】' },
    { id: 'card.2', title: '【填｜例：把兩套系統接起來】', draw: 'wiring', wire: '【填：傳什麼｜例：每天的出貨單】', pin: 'blue', back: '【填：一次實際的狀況，兩句】' },
    { id: 'card.3', title: '【填｜例：顧一整間公司的營運系統】', draw: 'ledger', pin: 'green', back: '【填：一次實際的狀況，兩句】', yellowed: true },
    { id: 'card.4', title: '【填｜例：讓機器多做一點】', draw: 'checklist', pin: 'yellow', back: '【填：一次實際的狀況，兩句】' },
  ],

  // ---- 書架 ----
  // 頂層 6 本工作筆記（經驗）：手寫書背＋一段布膠帶（顏色＝pin 指定那張便條的圖釘）。2～4 頁，每頁一段，不給固定頁名
  caseBooks: [
    { id: 'case.1', spine: '【填：書背】', pin: 'card.1', pages: ['【填：日期】', '【填：圖是什麼｜例：兩個方框中間一條斷掉的線】', '【填：卡住的地方，一句】', '【填：頁邊鉛筆，一句】'] },
    { id: 'case.2', spine: '【填：書背】', pin: 'card.2', pages: ['【填：日期】', '【填：卡住的地方，一句】', '【填：頁邊鉛筆，一句】'] },
    { id: 'case.3', spine: '【填：書背】', pin: 'card.2', pages: ['【填：日期】', '【填：圖是什麼】'] },
    { id: 'case.4', spine: '【填：書背】', pin: 'card.3', pages: ['【填：日期】', '【填：圖是什麼】', '【填：卡住的地方，一句】', '【填：頁邊鉛筆，一句】'] },
    { id: 'case.5', spine: '【填：書背】', pin: 'card.3', pages: ['【填：日期】', '【填：卡住的地方，一句】', '【填：頁邊鉛筆，一句】'] },
    { id: 'case.6', spine: '【填：書背】', pin: 'card.4', pages: ['【填：日期】', '【填：頁邊鉛筆，一句】'] },
  ],
  // 常讀的書（書背、內頁）。'' ＝書背的字磨掉了。book.NN 的編號＝在這個陣列裡的順序，所以換書要原位換，不要插隊（book.10 是夾蕨葉那本）。
  // 每本：{ t: '書背上的書名', a: '書背上的作者', cat: '分類', why: '扉頁後那一頁印的字', note: '頁邊鉛筆字（可省）', view: '檢視時的說明（可省）' }
  // 12-10 使用者：「書架別放中國書啊」「書架內容擺放請合理好看點」→ 全部西方書，書背一律用英文版書名與拉丁字母作者名（內頁與鉛筆字維持中文）。
  // cat：eng 工程與管理 14、lit 文學與詩 14、hist 歷史與傳記 10、phil 哲學科學數學 14、big 大開本工具書 6；world.js 照分類排層。作者年份都查證過。
  // 有 note 的五本，是房間裡幾件東西的出處：壓花標本（The Iliad）、雕像（The Histories、Odes）、水仙（Metamorphoses）、林布蘭那幅畫（Poetics）。
  // 之後使用者會自己在書裡寫專案經驗，所以內頁只放作者年份。
  shelfBooks: [
    { t: 'The Mythical Man-Month', a: 'Brooks', cat: 'eng', why: 'Frederick P. Brooks Jr.，一九七五年。' },
    { t: 'Designing Data-Intensive Applications', a: 'Kleppmann', cat: 'eng', why: 'Martin Kleppmann，二〇一七年。' },
    { t: 'Domain-Driven Design', a: 'Evans', cat: 'eng', why: 'Eric Evans，二〇〇三年。' },
    { t: 'Refactoring', a: 'Fowler', cat: 'eng', why: 'Martin Fowler，一九九九年。' },
    { t: 'Peopleware', a: 'DeMarco', cat: 'eng', why: 'Tom DeMarco、Timothy Lister，一九八七年。' },
    { t: 'Introduction to Algorithms', a: 'Cormen', cat: 'eng', why: 'Cormen、Leiserson、Rivest、Stein。初版一九九〇年。' },
    { t: 'The Iliad', a: 'Homer', cat: 'lit', why: '荷馬史詩，約西元前八世紀。', note: '卷六，第一四六行。' },
    { t: 'The Odyssey', a: 'Homer', cat: 'lit', why: '荷馬史詩，約西元前八世紀。' },
    { t: 'The Histories', a: 'Herodotus', cat: 'hist', why: '希羅多德，西元前五世紀。', note: '卷八，第七十七節。' },
    { t: 'On the Origin of Species', a: 'Darwin', cat: 'phil', why: '查爾斯．達爾文，一八五九年。', view: '書頁間夾著一片蕨葉，壓得比紙還薄。' },
    { t: 'History of the Peloponnesian War', a: 'Thucydides', cat: 'hist', why: '修昔底德，西元前五世紀。' },
    { t: 'Odes', a: 'Pindar', cat: 'lit', why: '品達，西元前五世紀。', note: '奧林匹亞頌，第十三首。' },
    { t: 'Works and Days', a: 'Hesiod', cat: 'lit', why: '赫西俄德，約西元前七百年。' },
    { t: 'Theogony', a: 'Hesiod', cat: 'lit', why: '赫西俄德，約西元前七百年。' },
    { t: 'Metamorphoses', a: 'Ovid', cat: 'lit', why: '奧維德，西元八年前後。', note: '卷三，納西瑟斯。' },
    { t: 'The Republic', a: 'Plato', cat: 'phil', why: '柏拉圖，西元前四世紀。' },
    { t: 'Elements', a: 'Euclid', cat: 'phil', why: '歐幾里得，約西元前三百年。' },
    { t: 'Design Patterns', a: 'Gamma', cat: 'eng', why: 'Gamma、Helm、Johnson、Vlissides，一九九四年。' },
    { t: 'The Pragmatic Programmer', a: 'Hunt', cat: 'eng', why: 'Andrew Hunt、David Thomas，一九九九年。' },
    { t: 'The Annals', a: 'Tacitus', cat: 'hist', why: '塔西佗，西元二世紀初。' },
    { t: 'Anabasis', a: 'Xenophon', cat: 'hist', why: '色諾芬，西元前四世紀。' },
    { t: 'The Goal', a: 'Goldratt', cat: 'eng', why: 'Eliyahu M. Goldratt，一九八四年。' },
    { t: 'The Twelve Caesars', a: 'Suetonius', cat: 'hist', why: '蘇埃托尼烏斯，西元二世紀初。' },
    { t: 'The Design of Everyday Things', a: 'Norman', cat: 'eng', why: 'Donald A. Norman，一九八八年。' },
    { t: 'Gödel, Escher, Bach', a: 'Hofstadter', cat: 'phil', why: 'Douglas R. Hofstadter，一九七九年。' },
    { t: 'Lives of the Artists', a: 'Vasari', cat: 'hist', why: '喬爾喬．瓦薩里，初版一五五〇年。' },
    { t: 'Essays', a: 'Montaigne', cat: 'phil', why: '蒙田，初版一五八〇年。' },
    { t: 'Poetics', a: 'Aristotle', cat: 'phil', why: '亞里斯多德，西元前四世紀。', note: '第二十四章，談荷馬。' },
    { t: 'Don Quixote', a: 'Cervantes', cat: 'lit', why: '塞萬提斯。第一部一六〇五年，第二部一六一五年。' },
    { t: 'Moby-Dick', a: 'Melville', cat: 'lit', why: '赫曼．梅爾維爾，一八五一年。' },
    { t: 'One Hundred Years of Solitude', a: 'García Márquez', cat: 'lit', why: '賈西亞．馬奎斯，一九六七年。' },
    { t: 'War and Peace', a: 'Tolstoy', cat: 'lit', why: '列夫．托爾斯泰，一八六九年。' },
    { t: 'Crime and Punishment', a: 'Dostoevsky', cat: 'lit', why: '杜斯妥也夫斯基，一八六六年。' },
    { t: 'The Divine Comedy', a: 'Dante', cat: 'lit', why: '但丁，約一三二〇年寫成。' },
    { t: 'Hamlet', a: 'Shakespeare', cat: 'lit', why: '威廉．莎士比亞，約一六〇〇年。' },
    { t: 'On the Nature of Things', a: 'Lucretius', cat: 'phil', why: '盧克萊修，西元前一世紀。' },
    { t: 'Nineteen Eighty-Four', a: 'Orwell', cat: 'lit', why: '喬治．歐威爾，一九四九年。' },
    { t: 'The Civilization of the Renaissance in Italy', a: 'Burckhardt', cat: 'hist', why: '雅各．布克哈特，一八六〇年。' },
    { t: 'Encyclopædia Britannica', a: 'Eleventh Edition', cat: 'big', why: '大英百科全書第十一版，一九一〇至一九一一年。' },
    { t: 'The Decline and Fall of the Roman Empire', a: 'Gibbon', cat: 'hist', why: '愛德華．吉朋，一七七六年至一七八九年。' },
    { t: 'The Gallic War', a: 'Caesar', cat: 'hist', why: '尤利烏斯．凱撒，西元前一世紀。' },
    { t: 'Parallel Lives', a: 'Plutarch', cat: 'hist', why: '普魯塔克，西元二世紀初。' },
    { t: 'The Times Atlas of the World', a: '', cat: 'big', why: '泰晤士世界地圖集。初版一八九五年。' },
    { t: 'The Oxford English Dictionary', a: '', cat: 'big', why: '牛津英語詞典。一八八四年起分冊出版，一九二八年出齊。' },
    { t: "Gray's Anatomy", a: 'Gray', cat: 'big', why: '亨利．格雷，初版一八五八年。' },
    { t: 'The Story of Art', a: 'Gombrich', cat: 'big', why: '恩斯特．貢布里希，一九五〇年。' },
    { t: 'Meditations', a: 'Marcus Aurelius', cat: 'phil', why: '馬可．奧理略，西元二世紀。' },
    { t: 'Nicomachean Ethics', a: 'Aristotle', cat: 'phil', why: '亞里斯多德，西元前四世紀。' },
    { t: 'The Prince', a: 'Machiavelli', cat: 'phil', why: '馬基維利。一五一三年寫成，一五三二年出版。' },
    { t: 'Critique of Pure Reason', a: 'Kant', cat: 'phil', why: '伊曼努爾．康德，一七八一年。' },
    { t: 'Principia', a: 'Newton', cat: 'phil', why: '艾薩克．牛頓《自然哲學的數學原理》，一六八七年。' },
    { t: 'The Wealth of Nations', a: 'Smith', cat: 'phil', why: '亞當．斯密，一七七六年。' },
    { t: 'The Art of Computer Programming', a: 'Knuth', cat: 'eng', why: 'Donald E. Knuth。第一卷一九六八年。' },
    { t: 'Structure and Interpretation of Computer Programs', a: 'Abelson', cat: 'eng', why: 'Harold Abelson、Gerald Jay Sussman，一九八五年。' },
    { t: 'The C Programming Language', a: 'Kernighan', cat: 'eng', why: 'Brian W. Kernighan、Dennis M. Ritchie，一九七八年。' },
    { t: 'The Birds of America', a: 'Audubon', cat: 'big', why: '約翰．詹姆斯．奧杜邦，一八二七年至一八三八年。' },
    { t: 'A Pattern Language', a: 'Alexander', cat: 'eng', why: 'Christopher Alexander 等，一九七七年。' },
    { t: 'The Structure of Scientific Revolutions', a: 'Kuhn', cat: 'phil', why: 'Thomas S. Kuhn，一九六二年。' },
  ],
  // 書架各層銅牌上的層名（由下往上 .45／.81／1.16／1.50）。空＝銅牌沒刻字
  shelfLayers: ['', '', '', ''],
  // 地球儀第三次停下的地方（＝郵票冊空格旁鉛筆寫的地名，想去還沒去）
  globeStop: '【填：一個地方】',
  // 郵票冊：每格一張空白郵票框，寫地名＋一行
  stamps: [
    { place: '【填：地名】', line: '【填：一行】' },
    { place: '【填：地名】', line: '【填：一行】' },
    { place: '【填：地名】', line: '【填：一行】' },
  ],
  // 底層紙箱：翻翻看時的字幕
  box: '【填：一箱印出來的東西，最上面那張寫什麼｜例：一疊印出來的原始碼，頁邊畫滿了箭頭。】',
  boxLabel: '',

  // ---- 矮櫃上的小冊（下班做的東西，一本一件） ----
  // shot：截圖檔名（放 a/，16:10，寬 1200），空＝那頁留白；link：空＝最後一頁只寫「完。」
  works: [
    { title: '【填：作品名】', shot: '', what: '【填：這是什麼，一句】', detail: '【填：一個細節】', link: '' },
    { title: '【填：作品名】', shot: '', what: '【填：這是什麼，一句】', detail: '【填：一個細節】', link: '' },
    { title: '【填：作品名】', shot: '', what: '【填：這是什麼，一句】', detail: '【填：一個細節】', link: '' },
    { title: '【填：作品名】', shot: '', what: '【填：這是什麼，一句】', detail: '【填：一個細節】', link: '' },
    { title: '【填：作品名】', shot: '', what: '【填：這是什麼，一句】', detail: '【填：一個細節】', link: '' },
  ],
  // 正在讀的書（扶手上那本，模型位置還沒放，見設計稿第 3.3 節）
  readingNow: { title: '【填：書名】', quote: '【填：夾書籤那頁抄的一句】' },

  // 頻道表（收音機上方牆面）：三台台名沿用收音機，最下面一行鉛筆補寫
  radioNote: '【填：頻率】',
  // 壓花標本的標籤：地點，不寫日期（可空）
  herbarium: '',
  // 月曆：每個月同一號用鉛筆輕輕圈起來，旁邊寫那天做什麼（不要寫生日）
  calendar: { day: 12, note: '澆馬拉巴栗' },

  // 門外與選單底部的外部連結（0～3 個）：{ t: '名稱', href: 'https://…' }。連過去的網站要先清個資，沒清之前保持空的
  links: [],

  // ---- 打字機問答：9 題全部列出。k＝訪客可能打的詞（3～6 個）。答案不指路
  qa: [
    { q: '這是誰的房間？', k: ['誰', '名字', '你是', '自我介紹', '介紹'], a: ['林廷一，朋友叫我 Koros。', '【填：一句】'] },
    { q: '最近在忙什麼？', k: ['在忙', '最近', '工作', '【填】'], a: ['【填：兩三行，講問題不講技術清單】'] },
    { q: '常被找去幫什麼忙？', k: ['幫忙', '擅長', '【填】'], a: ['【填】'] },
    { q: '什麼事會讓你忙到很晚？', k: ['很晚', '熬夜', '加班', '【填】'], a: ['【填】'] },
    { q: '下班都在做什麼？', k: ['下班', '興趣', '假日', '【填】'], a: ['【填：一句】'] },
    { q: '最近在讀什麼？', k: ['讀', '書', '看什麼', '【填】'], a: ['【填】'] },
    { q: '這隻馬來貘怎麼回事？', k: ['貘', '動物', '那隻'], a: ['【填｜例：牠比我早住進來。】'] },
    { q: '這個房間怎麼做的？', k: ['怎麼做', 'three', '網站', '房間'], a: ['用 three.js 做的，直接在瀏覽器裡跑。'] },
    { q: '怎麼找到你？', k: ['聯絡', '電話', '找你', '聯繫', '信箱', 'email'], a: ['寫信到 {phone}。'] },
  ],
  fallback: ['這題我沒先寫好，清單裡的我都答得出來。', '寫信到 {phone}。'],
};
