/* Koros Studio 3D — 房間裡的內容（12-09 重排：照「物件」分，不照內容類型分）
   之後換內容只改這個檔，物件上的字和右側讀文字面板會一起變。
   【填：要放什麼｜例：範例】＝要換成你自己的內容。「例：」後面只示範長度和語氣，整句換掉也可以。
   真實資料：名字、聯絡信箱（12-09 晚 使用者：電話改成信箱），加上 12-10 新增的 CONTENT.resume（履歷內容：職稱、地點、公司、學歷、GitHub 與作品連結，
   都照他原本 2D 履歷網站 src/data/profile.ts、works.ts 已公開的內容帶入）。resume 以外的欄位仍然不放地點、公司、網址、照片。
   網站定調（12-10 使用者）：「不明寫接案或求職（因為我想兩邊都同時進行，所以兩邊都不要寫明）」「明確的接案與求職元素都要避免，聚焦在展示個人能力與經驗即可」。
   所以這個檔不放：可接洽項目、報價、合作流程、回覆時間、希望職務／地點／型態、可上班日，問答也不放接案、求職題。之後加內容先對這一條。
   字數：手寫紙條 25 字內、明信片 38 字內（畫布只排得下 4 行各 10 字）、旁白 40 字內。
   房間是主人自己的生活空間，主人不對來訪的人說話（12-10 使用者）：「Koros 才是收信者才對，一堆物件都犯這類毛病，房間是我的，我沒有要直接對來訪者說話的感覺」
   「我沒提到的也請檢查喔，不要像是刻意直接與來訪者對話，除了旁白」；打字機：「請不要像是在問我本人，我本人又不在房間內，口吻視角請轉換」。
   所以：信是別人寄給 Koros 的，紙條是他寫給自己的，打字機用第三人稱回答關於「他」的問題；沒有「給你」、沒有留給訪客的東西。只有旁白（viewtext.js、story.js）對「你」說話。
   這個檔裡主人自己手寫的字（便利貼、名片背面、回信草稿、小冊的心路歷程）一律等本人自己寫，不代寫（12-10 使用者：代寫的「偏爛、偏隨便、偏 AI」）。 */

// 聯絡信箱分段存、執行時才組起來，不讓整串地址原樣出現在檔案裡（擋最簡單的爬蟲）。函式名稱沿用 phone（各處都這樣叫）
const OWNER = { name: '林廷一', nick: 'Koros', phoneParts: ['gxgemini777', '@', 'gmail.com'] };
OWNER.phone = () => OWNER.phoneParts.join('');
OWNER.tel = () => OWNER.phone();
OWNER.hasPhone = () => /^[^@\s]+@[^@\s]+\.[a-z]+$/i.test(OWNER.phone());

// 貘的名字。可能會改，所以只寫在這一處：待辦清單、月曆、貘窩的名牌、旁白都從這裡讀（12-10 使用者：「這名稱可能會改，坐墊可能需要補個名牌」）
// 12-11 使用者：「改名不要叫阿道，取個英文名字，跟黑白或道家概念相關的希臘神」→ Nyx（尼克斯）：黑夜女神，黑夜生下白晝（陰生陽，一半黑一半白）；也是睡神和夢的母親（貘吃夢）
const TAPIR_NAME = 'Nyx';

const CONTENT = {
  tapirName: TAPIR_NAME,
  // 進門畫面大標下面那一句（空字串就不顯示）
  subtitle: '【填：一句｜例：主人剛出門，門沒鎖。】',

  // ---- 書桌 ----
  // 相框：正面照片（空＝用現有風景圖；等他給 1996 年那張，放 a/frame.webp，直幅 3:4、至少 600px，填 'frame.webp'），背面鉛筆寫年份和地點（他自己寫的）
  // 12-10：背面的日子（frame.day）和月曆每月圈同一天的連動拿掉了
  frame: { photo: '', back: ['1996 年，攝於台灣 台中市'] },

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
    mast: '紀事報',   // 12-10 使用者選的（原本「書桌日報」他說超難聽）。viewtext.js 報紙那句直接讀這裡，換報名只改這一處
    lead: { title: '【填：最近在忙的一件事，新聞標題｜例：舊系統資料一夜搬完，早班沒人發現】', body: '【填：兩行，講問題不講技術清單】' },
    items: [
      { title: '【填：標題】', body: '【填：做過的事，60 字內】' },
      { title: '【填：標題】', body: '【填：做過的事，60 字內】' },
      { title: '【填：標題】', body: '【填：做過的事，60 字內】' },
    ],
    ad: '遺失：魔術方塊的解法。上個月還記得。',   // 12-10：原本是「徵求能把魔術方塊轉回去的人。洽本報。」，像在對來的人喊話，改成他自己的事
  },

  // 筆記本：手寫待辦（x＝已劃掉），都是他記給自己的。每一項對得到房間裡的東西：
  // 「回信」＝桌上那封別人寄來、還沒回的明信片；「換打字機色帶」＝打字機；「查去雅典的機票」＝地球儀圈的希臘、郵票冊缺的那一格；「替○○的坐墊做名牌」＝貘窩上的名牌。
  // 12-10 使用者說舊的（澆水、換掉最黃那張、買咖啡豆）「太爛了」，只留回信和換色帶。筆記本的旁白寫「劃掉兩項、沒劃兩行：寫信、出遠門」，改這裡要一起改 viewtext.js
  todo: [
    { t: '回信' },
    { t: '換打字機色帶', x: 1 },
    { t: '查去雅典的機票' },
    { t: `替 ${TAPIR_NAME} 的坐墊做名牌`, x: 1 },
  ],

  // 信封裡的明信片：別人寄給 Koros 的（12-10 使用者：「Koros 才是收信者才對」）。信封拆開過，收件人寫 Koros。
  // postcardFrom＝寄件人的稱呼，也是明信片的署名（不再固定「— Koros」）；postcard＝信的內容，兩三句、38 字內。都等他寫。
  postcardFrom: '【填：寄件人稱呼｜例：老同事阿傑】',
  postcard: '【填：對方寫給 Koros 的兩三句，38 字內｜例：那套系統還在跑，沒人敢動。你什麼時候回來看看？】',
  postcardContact: '',   // 舊欄位（主人留聯絡方式用），明信片改成別人寄來的以後不再用
  // 字紙簍：他回這封信寫壞的前幾版，每撿一團輪一句
  drafts: ['【填：回信寫壞的一版｜例：它還在跑就好。】', '【填：另一版｜例：下個月——（劃掉）】', '【填：再一版】'],

  // 筆電：只留兩個圖示。link 空＝只剩一個圖示
  laptop: { title: '【填：正在做的東西】', lines: ['【填：兩行說明】'], shot: '', link: '' },

  // 便利貼：只剩筆電上蓋右上角那一張，他寫給自己的，不是留給別人看的。貘窩上方和時鐘旁那兩張 12-10 晚拿掉了（使用者：牆上不要亂貼），tapir、clock 兩個欄位一起刪
  notes: { laptop: '【填：寫給自己的提醒，25 字內｜例：先問為什麼要，再問要什麼。】' },
  clockFast: 0,   // 12-10：時鐘走真實時間。原本故意調快 7 分鐘，使用者看不懂為什麼要快，拿掉了；欄位留 0 給還在讀它的程式

  // 三支鉛筆筆桿上刻的字；紅的削得最短（對到資料夾的紅圈）
  pencils: [['HB', '【填｜例：寫規格】'], ['2B', '【填｜例：畫流程】'], ['紅', '【填｜例：圈還沒決定的事】']],

  // 抽屜：名片背面一行手寫（他自己記的，不是給拿到名片的人看的）、備用鑰匙紙牌（一個待過的地方，不寫名字）
  cardBack: '【填：一行，他自己記的｜例：新版。舊的那盒電話印錯了。】',
  key: '【填：一個待過的地方，不寫名字，一句｜例：舊辦公室的後門。最後一個走的人要記得鎖。】',

  // ---- 軟木板：4 張便條，一張一個領域。draw：flow 流程圖／wiring 接線圖／ledger 帳本格／checklist 勾選清單
  // pin＝圖釘顏色（＝書架頂層工作筆記書背膠帶的顏色）；back＝背面一次實際的狀況（兩句、不寫公司名）；yellowed＝發黃的那張
  // 12-10：title、wire 先放 Notion 第 9 點的建議（從經歷整理），back 等他寫
  corkCards: [
    { id: 'card.1', title: '需求變成規格', draw: 'flow', pin: 'red', back: '【填：一次實際的狀況，兩句】' },
    { id: 'card.2', title: '系統串接', draw: 'wiring', wire: '醫療影像與病患資料', pin: 'blue', back: '【填：一次實際的狀況，兩句】' },
    { id: 'card.3', title: '營運系統', draw: 'ledger', pin: 'green', back: '【填：一次實際的狀況，兩句】', yellowed: true },
    { id: 'card.4', title: '自動化交付', draw: 'checklist', pin: 'yellow', back: '【填：一次實際的狀況，兩句】' },
  ],

  // ---- 書架 ----
  // 頂層 6 本工作筆記（經驗）：手寫書背＋一段布膠帶（顏色＝pin 指定那張便條的圖釘）。2～4 頁，每頁一段，不給固定頁名
  // 12-10：這六本改放知識卡（resume.notes，同 id）；pin 依序 紅、紅、藍、藍、綠、黃
  caseBooks: [
    { id: 'case.1', spine: '【填：書背】', pin: 'card.1', pages: ['【填：日期】', '【填：圖是什麼｜例：兩個方框中間一條斷掉的線】', '【填：卡住的地方，一句】', '【填：頁邊鉛筆，一句】'] },
    { id: 'case.2', spine: '【填：書背】', pin: 'card.1', pages: ['【填：日期】', '【填：卡住的地方，一句】', '【填：頁邊鉛筆，一句】'] },
    { id: 'case.3', spine: '【填：書背】', pin: 'card.2', pages: ['【填：日期】', '【填：圖是什麼】'] },
    { id: 'case.4', spine: '【填：書背】', pin: 'card.2', pages: ['【填：日期】', '【填：圖是什麼】', '【填：卡住的地方，一句】', '【填：頁邊鉛筆，一句】'] },
    { id: 'case.5', spine: '【填：書背】', pin: 'card.3', pages: ['【填：日期】', '【填：卡住的地方，一句】', '【填：頁邊鉛筆，一句】'] },
    { id: 'case.6', spine: '【填：書背】', pin: 'card.4', pages: ['【填：日期】', '【填：頁邊鉛筆，一句】'] },
  ],
  // 常讀的書（書背、內頁）。'' ＝書背的字磨掉了。book.NN 的編號＝在這個陣列裡的順序，所以換書要原位換，不要插隊（book.10 是夾蕨葉那本）。
  // 每本：{ t: '書背上的書名', a: '書背上的作者', cat: '分類', why: '扉頁後那一頁印的字', note: '頁邊鉛筆字（可省）', view: '檢視時的說明（可省）' }
  // 12-10 使用者：「書架別放中國書啊」「書架內容擺放請合理好看點」→ 全部西方書，書背一律用英文版書名與拉丁字母作者名（內頁與鉛筆字維持中文）。
  // cat：eng 工程與管理 14、lit 文學與詩 14、hist 歷史與傳記 10、phil 哲學科學數學 14、big 大開本工具書 6；world.js 照分類排層。作者年份都查證過。
  // 有 note 的三本，跟房間裡幾件東西有關：雕像（The Histories、Odes）、水仙（Metamorphoses）。
  // 之後使用者會自己在書裡寫專案經驗，所以內頁只放作者年份。
  shelfBooks: [
    { t: 'The Mythical Man-Month', a: 'Brooks', cat: 'eng', why: 'Frederick P. Brooks Jr.，一九七五年。' },
    { t: 'Designing Data-Intensive Applications', a: 'Kleppmann', cat: 'eng', why: 'Martin Kleppmann，二〇一七年。' },
    { t: 'Domain-Driven Design', a: 'Evans', cat: 'eng', why: 'Eric Evans，二〇〇三年。' },
    { t: 'Refactoring', a: 'Fowler', cat: 'eng', why: 'Martin Fowler，一九九九年。' },
    { t: 'Peopleware', a: 'DeMarco', cat: 'eng', why: 'Tom DeMarco、Timothy Lister，一九八七年。' },
    { t: 'Introduction to Algorithms', a: 'Cormen', cat: 'eng', why: 'Cormen、Leiserson、Rivest、Stein。初版一九九〇年。' },
    { t: 'The Iliad', a: 'Homer', cat: 'lit', why: '荷馬史詩，約西元前八世紀。' },
    { t: 'The Odyssey', a: 'Homer', cat: 'lit', why: '荷馬史詩，約西元前八世紀。' },
    { t: 'The Histories', a: 'Herodotus', cat: 'hist', why: '希羅多德，西元前五世紀。', note: '卷八，第七十七節。' },
    { t: 'On the Origin of Species', a: 'Darwin', cat: 'phil', why: '查爾斯．達爾文，一八五九年。', view: '書頁之間夾著一片壓乾的蕨葉，當作書籤。' },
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
    { t: 'Poetics', a: 'Aristotle', cat: 'phil', why: '亞里斯多德，西元前四世紀。' },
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
  // 地球儀上鉛筆圈起來的地方（想去還沒去），撥第三次會停在這裡。他自己寫的
  globeStop: '希臘',
  // 郵票冊三格：地名＋一行。郵票都是別人寄來的信上剪下來的，不假裝他去過。empty＝那一格還空著，地名是鉛筆寫的（跟地球儀圈的希臘對得上）
  stamps: [
    { place: '台中', line: '家裡寄來的。' },
    { place: '維也納', line: '巴別塔的原作在這裡。' },
    { place: '雅典', line: '還缺。', empty: 1 },
  ],
  // 底層紙箱：翻翻看時的字幕
  box: '底下壓著兩張鉛筆稿：一張流程圖，寫著「需求流程 v2」；一張列表頁的草圖。',   // 按「翻翻看」跳出的字幕：寫翻開才看得到的那兩張（world.js flowC、wireC 實際畫的）；最上面那張原始碼在 viewtext.js 的 box
  boxLabel: '',

  // ---- 矮櫃上的小冊：12-10 起改放心路歷程，內容在 resume.journey；作品搬到筆電（resume.works）。下面這個舊欄位留著，由讀取程式決定用不用 ----
  // shot：截圖檔名（放 a/，16:10，寬 1200），空＝那頁留白；link：空＝最後一頁只寫「完。」
  works: [
    { title: '【填：作品名】', shot: '', what: '【填：這是什麼，一句】', detail: '【填：一個細節】', link: '' },
    { title: '【填：作品名】', shot: '', what: '【填：這是什麼，一句】', detail: '【填：一個細節】', link: '' },
    { title: '【填：作品名】', shot: '', what: '【填：這是什麼，一句】', detail: '【填：一個細節】', link: '' },
    { title: '【填：作品名】', shot: '', what: '【填：這是什麼，一句】', detail: '【填：一個細節】', link: '' },
    { title: '【填：作品名】', shot: '', what: '【填：這是什麼，一句】', detail: '【填：一個細節】', link: '' },
  ],
  // 扶手椅上正在讀的書：輪換清單，每次進房間隨機一本（12-10 使用者：「標題(盡量看得出是該書)與一些簡介等，就像模擬真的原著」）。
  // title＝原文書名（封面照真的版本寫），author＝作者，about＝我們自己寫的簡介，兩三句、像書背文案，不抄書裡的句子。他之後會自己往下加
  readingList: [
    { title: 'The Moon and Sixpence', author: 'W. Somerset Maugham',
      about: '倫敦的證券經紀人史崔克蘭，四十歲那年丟下妻兒和安穩的日子，跑去巴黎畫畫，最後到了大溪地。故事由一個認識他的年輕作家來講，這個人始終沒有弄懂他。人物的原型是畫家高更；小說一九一九年出版。' },
    { title: 'The Wisdom of Insecurity: A Message for an Age of Anxiety', author: 'Alan Watts',
      about: '一九五一年出版的一本小書。艾倫．華茲認為，人越是想抓住確定和安全，就越焦慮；未來抓不住，能活的只有眼前這一刻。他借了東方思想的眼光，寫給一個信仰鬆動、人心不安的年代。' },
    { title: 'Im Westen nichts Neues', author: 'Erich Maria Remarque',
      about: '一次大戰的西線。保羅．博伊默和同班同學在老師的鼓動下從軍，進了戰壕以後，課堂上聽來的那些話一句也用不上。雷馬克自己上過前線；這本書一九二九年出版，寫的是戰壕裡的日常：飢餓、砲擊、休假回家時的格格不入，還有同學一個接一個不見。' },
  ],

  // 頻道表（收音機上方牆面）：三台台名沿用收音機，最下面一行鉛筆補寫
  radioNote: '【填：頻率】',
  // 壓花標本的標籤：地點，不寫日期（可空）
  herbarium: '',
  // 月曆：某一天旁邊鉛筆寫的事（不要寫生日）。12-10：每月圈同一號、跟相框背面日子對上的設計拿掉了，只留 note。月曆的旁白寫「記的是跟一隻貘的約」
  calendar: { note: `帶 ${TAPIR_NAME} 出門散步` },

  // 12-10：「門外連結」（CONTENT.links）拿掉了。使用者看不懂它是什麼，名片上有 GitHub、筆電裡有個人網站，夠了

  // ---- 履歷內容（12-10 新增）：個人檔案、專長、技術、經歷、知識卡、作品。只展示能力與經驗，不寫接案、求職（見檔頭定調）----
  // 正本在 Notion「3D 履歷｜房間文字填寫表」的「一、履歷內容」；他在 Notion 改了就以他的版本為準，再同步回這裡。
  // 來源分三種：已帶入＝照抄 2D 履歷（src/data/profile.ts、works.ts）；建議＝原本沒有、先擬的，等他確認；【填】＝只有他知道。
  // 欄位名有別的程式在讀，不要改。Email 不寫在這裡，讀的地方用 OWNER.phone()。
  resume: {
    // 名片（已帶入）。links＝其他想放的（LinkedIn、2D 履歷網址…），他還沒給
    card: {
      role: '系統分析・設計・開發與交付',
      location: '台中，可遠端',
      github: 'https://github.com/DHoper',
      links: [],
    },

    // 資料夾＝個人檔案，4 頁（12-10 使用者：「請設計改成個人檔案形式，不要用第一人稱」）。欄位＋短句，全部第三人稱。
    // 第 1 頁 概要＝這個物件；第 2 頁 專長＝stages；第 3 頁 技術＝skills；第 4 頁 做事的方式＝method。pages＝四頁的頁名
    profile: {
      name: OWNER.name,
      alias: OWNER.nick,
      role: '系統分析・設計・開發與交付',
      location: '台中，可遠端',
      years: '3 年',
      focus: '需求 → 交付',
      summary: '三年系統建置經歷，涵蓋 ERP、醫療系統、行動 App 與大型系統；工作範圍從需求釐清、系統分析與設計，到開發實作與上線推進。擅長將複雜需求拆成清楚的架構，落實為穩定、好維護的系統。',
      offwork: '【填：工作以外｜例：做自己想玩的小網站、讀歷史】',
      pages: ['概要', '專長', '技術', '做事的方式'],
    },

    // 2D 履歷的「關於我」原文（第一人稱）。留著備查，資料夾不再讀它，改讀 profile.summary
    about: {
      lead: '我擅長把複雜的需求，拆解成清楚的架構，再落實為穩定、好維護的系統。',
      paras: [
        '我是林廷一，專注於把業務需求變成能穩定交付的系統。3 年來參與 ERP、醫療系統、行動 App 與大型系統的建置，工作一路貫穿需求釐清、系統分析與設計、開發實作到上線推進。',
        '生成式 AI 讓寫程式的成本快速下降，真正決定成敗的，是需求有沒有被理解正確、設計能不能承受變化、專案能不能如期交付。',
      ],
    },

    // 資料夾第 2 頁：專長（已帶入，檔案口吻，不用第一人稱）
    stages: [
      { t: '需求分析', d: '從業務端的描述出發，釐清真正要解決的問題，整理成流程、需求規格與資料模型。' },
      { t: '系統設計', d: '以 C# / .NET Core 與 Node.js 設計模組化架構與資料庫；整合醫療 PACS 儀器、既有系統與 ERP。' },
      { t: '開發實作', d: 'Vue 3、Next.js 前後台到 API 與資料庫，可獨立開發並部署上線。' },
      { t: '交付推進', d: '建置 CI/CD、源碼掃描與 AI Agent 自動化測試；推動團隊導入生成式 AI 開發流程。' },
    ],

    // 資料夾第 3 頁：技術（已帶入）。core＝核心（2D 履歷上黑底實心那幾項），other＝其餘
    skills: [
      { g: '分析與交付', core: ['需求分析', '系統分析', '系統設計'], other: ['需求規格', '流程圖・ERD', '專案規劃', '技術文件'] },
      { g: '後端', core: ['C#', '.NET Core', 'Node.js', 'PostgreSQL'], other: ['SQL Server', 'Python', 'Odoo 17', 'Express', 'Prisma', 'MongoDB', 'IIS'] },
      { g: '前端', core: ['TypeScript', 'Vue 3', 'Next.js 14'], other: ['React', 'Pinia', 'Tailwind', 'PWA', 'Socket.io', 'Sass'] },
      { g: 'DevOps 與 AI', core: ['AI Agent', 'CI/CD', 'Git'], other: ['Linux', 'Docker', 'WSL2', 'Nginx', 'MQTT'] },
    ],

    // 資料夾第 4 頁：做事的方式（flow 是建議；checks＝動手前確認的事四項，等他寫；edu、eng 已帶入，報紙內頁的學歷也讀這裡）
    method: {
      flow: ['釐清問題', '規格與資料模型', '分階段交付、逐段驗收', '上線與維護'],
      checks: ['【填｜例：沒有它，現在怎麼辦】', '【填｜例：做完以後誰來顧】', '【填】', '【填】'],
      edu: '國立台中空中大學 資訊學系',
      eng: 'TOEIC 780',
    },

    // 報紙：工作經歷（已帶入）。[0]＝頭版（現職），其餘＝內頁。
    // headline＝寫成新聞口吻的標題，一則一行，等他寫；空＝用公司與職稱｜例：舊系統、PACS 儀器、資料庫，三路資料併成一個平台
    experience: [
      {
        period: '2025.06 – 現在', company: '耐特資訊', title: '資深系統開發工程師', headline: '',
        points: [
          '與 PM 協作，將業務需求轉化為系統規格與技術設計',
          '負責大型系統的架構設計與核心開發',
          '建置 CI/CD、源碼掃描與 AI Agent 自動化測試，提升交付速度與品質',
          '推動團隊導入生成式 AI 開發方式，建立新的協作流程',
        ],
      },
      {
        period: '2024.08 – 2025.04', company: '雄互聯科技', title: '網頁工程師（全端）', headline: '',
        points: [
          '依醫療院所需求規劃並開發新系統',
          '將舊有系統、PACS 醫療影像儀器與資料庫的資料整合到同一平台',
          '維護既有系統，依新需求擴充功能與修正錯誤',
        ],
      },
      {
        period: '2023.12 – 2024.06', company: '富錦未來', title: '軟體工程師', headline: '',
        points: [
          '獨立負責公司軟體開發，涵蓋需求釐清、系統規劃、開發到上線',
          '研讀 Odoo 原始碼，建置並客製公司專屬的 ERP 系統',
          '以 Next.js 開發補習班家長 App 與教務管理系統',
        ],
      },
    ],

    // 書架頂層六本工作筆記＝六張知識卡（12-10 使用者：「改成系統設計或專案流程的知識點等等，這之後也會改版到個人網站原版那，
    // 變成一張張卡片展示給人我所知的知識、概念、經驗等」）。題目和內容是先擬的建議，等他在 Notion 換題目、改內容。
    // 每張：title 標題、gist 一句話說清楚、points 三個要點、usedIn 實際用在哪裡；id 對 caseBooks，pin＝對到軟木板哪一張便條。
    notes: [
      {
        id: 'case.1', pin: 'card.1', title: '需求訪談：先問問題，再談解法',
        gist: '需求方說的常是他想到的解法，要往回問到他真正卡住的地方。',
        points: ['先問「沒有這個功能，現在怎麼處理」', '先畫流程，再談畫面', '範圍裡寫明「這次不做什麼」'],
        usedIn: '與 PM 把大型系統的業務需求轉成規格。',
      },
      {
        id: 'case.2', pin: 'card.1', title: '資料模型先行',
        gist: '畫面會一直改，資料結構改一次就很痛；先把實體和關係定清楚。',
        points: ['先列名詞（實體）再列動詞（流程）', '每個欄位問「誰會寫、誰會讀」', '狀態欄位畫成狀態圖'],
        usedIn: 'ERP、補習班教務系統的資料表設計。',
      },
      {
        id: 'case.3', pin: 'card.2', title: '異質系統串接',
        gist: '兩套系統接起來，呼叫 API 只是開頭；難在兩邊資料對不上的時候怎麼辦。',
        points: ['先定每筆資料的唯一來源', '介接要能重送、可以對帳', '記錄每一次進出'],
        usedIn: '醫療院所新系統串接 PACS 影像儀器與舊系統。',
      },
      {
        id: 'case.4', pin: 'card.2', title: '舊系統資料搬移',
        gist: '搬資料要經過一段新舊並行的時期，很少能一次複製完。',
        points: ['先盤點與欄位對照', '用真資料試轉、核對筆數與金額', '訂切換日，留回退方案'],
        usedIn: '把舊系統、儀器與資料庫的資料整合到同一平台。',
      },
      {
        id: 'case.5', pin: 'card.3', title: '套裝 ERP 導入',
        gist: '先貼著標準流程走，真的不合再客製；改越多，升級越痛。',
        points: ['讀懂模組的繼承機制再動手', '客製寫在獨立模組，不改原始碼', '先上核心流程，再逐步擴充'],
        usedIn: '獨立完成公司 Odoo 17 ERP 的架設、客製與上線。',
      },
      {
        id: 'case.6', pin: 'card.4', title: '持續整合與自動化測試',
        gist: '每次提交都自動建置、掃描、測試，問題在合併前就被擋下。',
        points: ['流程短到大家願意等', '源碼掃描擋在合併之前', 'AI Agent 補人工測不到的邊角'],
        usedIn: '建置團隊的 CI/CD、源碼掃描與 AI Agent 自動化測試。',
      },
    ],

    // 筆電「作品」資料夾：個人作品 11 件（已帶入，照 Notion 的順序；他還沒勾要放哪幾件）。12-10：從矮櫃小冊搬到筆電。
    // tag＝一句標語，what＝這是什麼，points＝亮點；shot＝public/works/ 底下的檔名（只有三件有圖），空＝沒有截圖；link 空＝沒有連結。
    // 最後一件「這個 3D 房間」2D 履歷上沒有，文字是先擬的。
    // 沒勾之前先放前 8 件。「投準」（評估職缺的工具）照網站定調排在最後、預設不放，等他勾。
    works: [
      {
        id: 'oracle-tarot', title: '神諭塔羅', tag: '走進德爾菲神殿，抽一副希臘神話塔羅',
        what: '以德爾菲神殿為舞台的塔羅占卜網站。撥開帷幕進殿、在火盆前選問題、選牌陣、洗牌翻牌到解讀，整段流程都做成有儀式感的互動。解讀由規則引擎產生，想再多問時才交給 AI。',
        points: ['規則式解讀引擎，不靠 AI 也能給完整解讀', '正位、逆位各有一張牌面，翻牌有專屬轉場', '以手機為主設計，桌機版同樣完整', '選用的 AI「叩問」經 Cloudflare Worker 呼叫 DeepSeek'],
        tech: ['JavaScript', 'ES Modules', 'CSS', 'Cloudflare Workers', 'DeepSeek API'],
        link: 'https://github.com/DHoper/delphi-oracle', shot: 'oracle-tarot.webp',
      },
      {
        id: 'wenmingtang', title: '問名堂', tag: '廟口算命攤風格的姓名解讀',
        what: '輸入姓名就能看名字解讀，也能替孩子取名；生辰可填可不填，填了解得更深。所有計算都在瀏覽器完成，老師傅的口吻照真正的廟口算命攤來寫，想聽細說時才接 DeepSeek。',
        points: ['姓名學規則引擎，有生辰時解讀更深入', '取名模式：竹籤候選名、兩名對照', '手繪風格素材，搭配音效與轉場', '解讀結果可以分享'],
        tech: ['JavaScript', 'CSS', 'Cloudflare Workers', 'DeepSeek API'],
        link: 'https://github.com/DHoper/wenmingtang', shot: 'wenmingtang.webp',
      },
      {
        id: 'wildlens', title: 'WildLens', tag: '野生動物攝影 × 觀察紀錄社群',
        what: '由前台、後台、API 三個 repo 組成的社群平台：照片牆、物種圖鑑、探索地圖、文章與社區討論。上傳照片時自動讀取 EXIF，並在瀏覽器裡先移除 GPS，敏感物種的位置一律模糊。2023 年做了第一版，2026 年整套重寫。',
        points: ['MapLibre 探索地圖：集群、依物種與月份篩選', '位置隱私：瀏覽器內移除 EXIF，可選精確／模糊／不公開', 'Express 5 + Prisma + PostgreSQL，JWT 搭配 Refresh Token', '整合測試自動啟動臨時 PostgreSQL'],
        tech: ['Vue 3', 'TypeScript', 'Tailwind 4', 'MapLibre', 'Express 5', 'Prisma', 'PostgreSQL', 'Next.js 14', 'Docker'],
        link: 'https://github.com/DHoper/WildLen-website', shot: '',
      },
      {
        id: 'vidscope', title: 'Vidscope', tag: '一個搜尋框，搜遍各平台的影片',
        what: '把 YouTube、Vimeo、Internet Archive、Wikimedia Commons、Pexels、Pixabay、Dailymotion 等來源的影片放在同一個地方搜尋、篩選、播放。網站是純前端，爬蟲排程跑在 GitHub Actions；裝上擴充功能後，還能即時搜 YouTube 和整個網路。',
        points: ['每個平台是一個 adapter，新增來源只要寫一個檔案', 'GitHub Actions 每 3 小時自動爬取一次', '擴充功能補上 YouTube 與全網即時搜尋', '只在來源允許時才顯示下載'],
        tech: ['JavaScript', 'GitHub Actions', 'Chrome Extension', 'Node.js', 'SearXNG'],
        link: 'https://github.com/DHoper/vidscope', shot: '',
      },
      {
        id: 'webpet', title: '點點生活', tag: '像素小動物住在你瀏覽的網頁上，從寶寶養到長大',
        what: 'Chrome 擴充功能。23 種像素動物會在網頁上散步、發呆、跳上圖片、追游標；按住搓揉、餵食、洗澡，從寶寶養到長大。家裡的動物會自己生產，還能釣魚、養魚缸、種田、挖寶、開小舖，加上番茄鐘和喝水提醒。（房間裡那隻馬來貘就是牠。）',
        points: ['23 種動物、每種都有寶寶和成年的逐格像素動畫', '在網頁上照顧：搓揉、餵食、洗澡、拖曳', '牧場系統：種田、釣魚、魚缸、挖掘、工坊、點點小舖', '番茄鐘與提醒、成就圖鑑、存檔匯出匯入'],
        tech: ['Chrome Extension', 'JavaScript', 'Pixel art (PixelLab)'],
        link: 'https://github.com/DHoper/webpet', shot: 'webpet.webp',
      },
      {
        id: 'workhelper', title: 'WorkHelper', tag: '護眼、上下班、待辦、會議錄音的桌面小幫手',
        what: 'Electron 桌面應用。同步 Google 日曆提醒會議、定時提醒休息、記錄上下班時間、管理待辦事項，還能錄下會議，用 Whisper 轉成文字並產生摘要。',
        points: ['Google 日曆同步，依關鍵字提醒會議', '護眼與下班提醒、工時統計', '任務分類與優先級', '會議錄音＋Whisper 轉錄與 AI 摘要'],
        tech: ['Electron', 'React 18', 'TypeScript', 'Tailwind', 'Google Calendar API', 'Whisper'],
        link: 'https://github.com/DHoper/WorkHelper', shot: '',
      },
      {
        id: 'lineconsole', title: 'LineConsole', tag: '一次管理多個 LINE 官方帳號的後台',
        what: '讓品牌綁定並管理多個 LINE 官方帳號，處理推播、圖文選單與行銷活動。後端用 .NET 8 Clean Architecture 分層，前端 Vue 3。仍在開發中。',
        points: ['註冊登入、多帳號綁定與切換', 'Rich Menu 圖文選單 CRUD', '規劃中：排程推播、預約、集點與抽獎', 'ASP.NET Identity + JWT'],
        tech: ['ASP.NET Core 8', 'Clean Architecture', 'EF Core', 'SQL Server', 'Vue 3', 'TypeScript', 'LINE Messaging API'],
        link: 'https://github.com/DHoper/LineConsole', shot: '',
      },
      {
        id: 'ai-chatbot', title: 'AI 語音聊天機器人', tag: '用說的跟 AI 聊天，它也會用說的回你',
        what: '語音轉文字、交給 OpenAI 回覆、再把回覆念出來。前端 React 19，後端 FastAPI，附 Docker Compose 與 AWS 部署設定。',
        points: ['語音 → 文字 → GPT → 語音的對話流程', 'Prompt 設定可替換', 'Docker Compose 一鍵啟動', 'AWS 部署範本'],
        tech: ['React 19', 'Tailwind', 'FastAPI', 'Python', 'OpenAI', 'Docker', 'AWS'],
        link: 'https://github.com/DHoper/ai_chatbot', shot: '',
      },
      {
        id: 'shopping-cart', title: '購物車結帳 API', tag: '促銷、優惠券都算進去的結帳金額計算',
        what: '解析文字格式的購物車（商品、促銷日、優惠券）並計算結帳金額的 ASP.NET Core Web API，以 xUnit 測試解析與計算邏輯。',
        points: ['促銷折扣與優惠券規則', '輸入解析與結帳邏輯分層', 'xUnit 單元測試', 'Swagger 測試介面'],
        tech: ['C#', 'ASP.NET Core', 'xUnit', 'Swagger'],
        link: 'https://github.com/DHoper/ShoppingCartExam', shot: '',
      },
      {
        id: 'desk3d', title: '這個 3D 房間', tag: '一間可以走進去的書房，經歷和作品放在裡面的東西上',
        what: '第一人稱的 3D 書房，用 three.js 做，直接在瀏覽器裡跑。經歷、知識和作品沒有排成一頁表格，分別放在報紙、書架上的筆記和矮櫃上的小冊裡，拿起來才讀得到。',
        points: ['桌上、書架上、牆上的東西都能拿起來檢視、翻開來讀', '打字機問答：訪客打字發問，照事先寫好的答案回覆', '窗外的時間和天氣可以切換，留聲機放的是一九一〇、二〇年代的公版錄音', '手機也能逛'],
        tech: ['three.js', 'JavaScript', 'WebGL'],
        link: '', shot: '',
      },
      {
        id: 'jobfit', title: '投準', tag: '在職缺頁按一下，看這份工作值不值得投',
        what: 'Chrome 擴充功能。對照你的經歷評估職缺，標出責任制、薪資面議、派遣等台灣職缺常見的地雷，並建議面試該問什麼、履歷該強調什麼。個人資料只存在自己的瀏覽器裡。',
        points: ['104 職缺頁自動出現評估按鈕，1111、Cake、LinkedIn 等也能用', '地雷偵測，碰到自訂底線條件直接建議跳過', '評估紀錄保留下來方便比較', 'AI 金鑰由 Cloudflare Worker 代管，使用者不用申請'],
        tech: ['Chrome Extension', 'JavaScript', 'Cloudflare Workers', 'DeepSeek API'],
        link: 'https://github.com/DHoper/jobfit', shot: '',
      },
    ],

    // 矮櫃小冊：心路歷程（12-10 使用者把作品搬去筆電，小冊改放這個）。一本記一段人生，是他自己留著的，可以用第一人稱；全部等他寫。
    // spine＝書背（年份或一個詞），body＝內容一兩段。幾本都可以，沒寫的那本不擺。
    journey: [
      { spine: '【填：書背｜例：開始】', body: '【填：怎麼走進這行，一兩段】' },
      { spine: '【填：書背｜例：一個人的公司】', body: '【填：獨自負責整間公司軟體的那半年，一兩段】' },
      { spine: '【填：書背｜例：醫院】', body: '【填：第一次碰到人命關天的資料，一兩段】' },
      { spine: '【填：書背｜例：現在】', body: '【填：現在在意什麼，一兩段】' },
    ],
  },

  // ---- 打字機問答：問的是「房間的主人」，用第三人稱回答，像一份關於他的檔案在作答（12-10 使用者：「請不要像是在問我本人，我本人又不在房間內」）。
  // 不放接案、求職題（見檔頭定調）。第一題的答案是他自己寫的；其餘是先擬的建議，等他在 Notion 改。k＝訪客可能打的詞（3～6 個）
  qa: [
    { q: '這是誰的房間？', k: ['誰', '名字', '主人', '自我介紹', '介紹'], a: ['房間的主人是 Koros（林廷一）。'] },
    { q: '他做什麼工作？', k: ['工作', '職業', '做什麼', '做過', '經歷', '系統'], a: ['系統分析、設計、開發與交付。', '做過 ERP、醫療系統、行動 App 與大型系統。', '經歷寫在桌上的報紙裡。'] },
    { q: '他擅長什麼？', k: ['擅長', '專長', '強項', '能力', '會什麼'], a: ['把複雜的需求拆成清楚的架構，再做成穩定、好維護的系統。', '書桌上那份個人檔案寫得更細。'] },
    { q: '他用什麼技術？', k: ['技術', '語言', '框架', '工具', 'stack'], a: ['後端 C#／.NET、Node.js，前端 Vue、Next.js，資料庫 PostgreSQL、SQL Server。'] },
    { q: '他最近在忙什麼？', k: ['在忙', '最近', '忙什麼'], a: ['【填：兩三行，講問題不講技術清單，第三人稱】'] },
    { q: '他下班都在做什麼？', k: ['下班', '興趣', '假日', '休閒'], a: ['做自己想玩的小網站。', '筆電裡有幾件。'] },
    { q: '他最近在讀什麼？', k: ['在讀', '讀什麼', '看什麼書', '閱讀'], a: ['【填：書名，第三人稱】'] },
    { q: '這隻馬來貘怎麼回事？', k: ['貘', '動物', '那隻'], a: ['牠比主人早住進來。'] },
    { q: '這個房間怎麼做的？', k: ['怎麼做', 'three', '網站', '房間'], a: ['用 three.js 做的，直接在瀏覽器裡跑。'] },
    { q: '怎麼聯絡他？', k: ['聯絡', '電話', '找他', '找你', '聯繫', '信箱', 'email'], a: ['名片在書桌抽屜裡，上面有信箱。'] },
  ],
  fallback: ['這題沒有答案。主人不在，沒人替他回答。'],
};
