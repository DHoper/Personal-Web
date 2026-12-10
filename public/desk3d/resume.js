/* Koros Studio 3D — 履歷內容接進房間物件（12-10）
   data.js 的 CONTENT.resume → 物件上的短字（畫布）＋右側閱讀欄的完整內容（HTML）。
   12-10 使用者定調：網站只展示能力與經驗，不寫明承接外部工作、也不寫明找工作；資料夾是「個人檔案」（卷宗樣式、不用第一人稱）；
   書架頂層六本工作筆記是知識卡（系統設計、專案流程的知識點）。
   規則：
   ・欄位空的、【填】開頭的、整個 resume 不存在都要能跑。沒填的小欄位直接略過；整塊都沒填就退回原本的內容。
   ・物件表面的字維持短，長內容只放閱讀欄；閱讀欄用標題（h4）、小標（h5）、欄位表、清單排出層次。
   ・這個檔只組字，不碰 three.js；world.js 在資料夾、報紙、便條、工作筆記、小冊、名片各呼叫一次。
   ・佔位字不上畫面（網站是公開的）：載入時把 CONTENT 裡所有以【開頭的字清掉，之後每個讀內容的地方看到的都是「沒填」，不必各自判斷。
   ・12-10 使用者：「房間是我的，我沒有要直接對來訪者說話的感覺」→ 這個檔產生的字一律是檔案、標籤、旁白口吻，不替主人對訪客說話。
   ・作品（resume.works 前 8 件）放在筆電的「作品」資料夾；矮櫃小冊讀 resume.journey。
   ・載入時另外整理：工作筆記的書背與圖釘顏色照對應的知識卡（resume.notes 的 title、pin）。要預載的圖片由 preload() 回報給 game.js。 */

/* 知識卡元件：獨立的函式，不依賴這個檔其他東西，可以整段搬去 2D 履歷用。
   吃一筆 { id, title, gist, points[], usedIn }，回傳一段自足的 HTML；class 一律 kcard 開頭，樣式另外寫（這裡的在 index.html「知識卡」那段）。
   結構：article.kcard > h4.kcard-title ＋ p.kcard-gist ＋ ol.kcard-points > li ＋ p.kcard-used > span.kcard-label ＋ 文字
   opts.heading：標題用的標籤（預設 h4）；opts.usedLabel：「實際用在」那個小標的字 */
function knowledgeCardHtml(note, opts) {
  const o = opts || {}, n = note || {};
  const e = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const has = s => s != null && typeof s !== 'object' && String(s).trim() !== '' && !/^【/.test(String(s).trim());
  const pts = (Array.isArray(n.points) ? n.points : n.points == null ? [] : [n.points]).filter(has);
  const used = (Array.isArray(n.usedIn) ? n.usedIn : [n.usedIn]).filter(has).join('、');
  if (!has(n.title) && !has(n.gist) && !pts.length) return '';
  const H = /^h[1-6]$/.test(o.heading || '') ? o.heading : 'h4';
  return `<article class="kcard"${has(n.id) ? ` data-id="${e(n.id)}"` : ''}>`
    + (has(n.title) ? `<${H} class="kcard-title">${e(n.title)}</${H}>` : '')
    + (has(n.gist) ? `<p class="kcard-gist">${e(n.gist)}</p>` : '')
    + (pts.length ? `<ol class="kcard-points">${pts.map(p => `<li>${e(p)}</li>`).join('')}</ol>` : '')
    + (used ? `<p class="kcard-used"><span class="kcard-label">${e(o.usedLabel || '實際用在')}</span>${e(used)}</p>` : '')
    + '</article>';
}

const RESUME = (() => {
  const C = typeof CONTENT !== 'undefined' ? CONTENT : {}, OW = typeof OWNER !== 'undefined' ? OWNER : {};
  /* ---------- 佔位字：以【開頭就當沒填（全站共用這一個判斷） ---------- */
  // 物件欄位清成空字串；陣列裡的直接拿掉那一項（少一行、少一點，不留空行）。data.js 檔案本身不動，【填】照樣留著給本人看
  const unfilled = v => typeof v === 'string' && /^\s*【/.test(v);
  const scrub = v => {
    if (Array.isArray(v)) { for (let i = v.length - 1; i >= 0; i--) { if (unfilled(v[i])) v.splice(i, 1); else scrub(v[i]); } }
    else if (v && typeof v === 'object') Object.keys(v).forEach(k => { if (unfilled(v[k])) v[k] = ''; else scrub(v[k]); });
  };
  scrub(C);
  // 打字機問答：答案還沒寫的題目不列出來（不然點了只會得到一片空白）
  if (Array.isArray(C.qa)) C.qa = C.qa.filter(x => x && Array.isArray(x.a) && x.a.some(s => String(s).trim()));
  const R = C.resume && typeof C.resume === 'object' ? C.resume : null;
  const ok = s => s != null && typeof s !== 'object' && String(s).trim() !== '' && !/^【/.test(String(s).trim());
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const list = a => (Array.isArray(a) ? a : a == null ? [] : [a]).filter(x => x != null && (typeof x === 'object' || ok(x)));
  const strs = a => list(a).filter(ok).map(x => String(x).trim());                 // 只留有填的字串
  const one = v => strs(v).join('、');                                              // 字串或陣列都收成一行
  const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  const clip = (s, n) => { s = String(s || '').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
  // 畫布用的短句：取第一個子句（到第一個「，；。」為止），還是太長才截斷
  const brief = (s, n) => { s = String(s || '').trim(); const m = s.search(/[，；。]/); return clip(m > 0 ? s.slice(0, m) : s, n); };
  // 畫布用的整句：一句一句收（到「。；」為止），收到快超過 n 個字就停；第一句就太長才截斷
  const sent = (s, n) => { const parts = String(s || '').trim().match(/[^。；]+[。；]?/g) || []; let out = ''; for (const x of parts) { if (out && (out + x).length > n) break; out += x; } return clip(out.replace(/[；]$/, ''), n); };
  // 閱讀欄的積木
  const h4 = t => ok(t) ? `<h4>${esc(t)}</h4>` : '';
  const h5 = t => `<h5>${esc(t)}</h5>`;
  const ps = (v, cls) => strs(v).map(x => `<p${cls ? ` class="${cls}"` : ''}>${esc(x)}</p>`).join('');
  const ul = v => { const a = strs(v); return a.length ? `<ul>${a.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''; };
  const ol = v => { const a = strs(v); return a.length ? `<ol>${a.map(x => `<li>${esc(x)}</li>`).join('')}</ol>` : ''; };
  const chips = (v, cls) => { const a = strs(v); return a.length ? `<p class="chips${cls ? ' ' + cls : ''}">${a.map(x => `<span>${esc(x)}</span>`).join('')}</p>` : ''; };
  const sec = (title, html) => html ? h5(title) + html : '';                        // 有內容才出小標
  // 連結：只收 http(s)／mailto；沒寫協定的補 https
  const href = u => { u = String(u || '').trim(); if (!ok(u)) return ''; if (/^(https?:|mailto:)/i.test(u)) return u; return /^[\w.-]+\.[a-z]{2,}(\/|$)/i.test(u) ? 'https://' + u : ''; };
  const bare = u => String(u).replace(/^https?:\/\//i, '').replace(/^mailto:/i, '').replace(/\/$/, '');
  const a = (u, t) => { const h = href(u); return h ? `<a href="${esc(h)}" target="_blank" rel="noopener">${esc(ok(t) ? t : bare(h))} ↗</a>` : ''; };
  const linkP = (u, t) => { const x = a(u, t); return x ? `<p class="lk">${x}</p>` : ''; };

  /* ---------- 資料夾＝個人檔案（卷宗樣式）：概要、專長、技術、做事的方式 ---------- */
  // 一頁＝{ h, rows:[{ k 欄位名, short 畫布上的短字, html 閱讀欄右欄 }], html 閱讀欄整頁 }；world.js 的 dossierPage 照 rows 畫「左欄欄位名、右欄值、細線分隔」
  const row = (k, short, html) => (short || html) ? { k, short: String(short || ''), html: html || `<p>${esc(short)}</p>` } : null;
  const pageOf = (h, rows) => { rows = rows.filter(Boolean); return { h, rows, html: h4(h) + (rows.length ? `<dl class="file">${rows.map(r => `<dt>${esc(r.k)}</dt><dd>${r.html}</dd>`).join('')}</dl>` : '') }; };
  const P = () => obj(R && R.profile), K = () => obj(R && R.card);
  const fullName = () => { const p = P(), nm = ok(p.name) ? p.name : OW.name || '', al = ok(p.alias) ? p.alias : OW.nick || ''; return nm && al ? `${nm}（${al}）` : nm || al; };
  const PAGES = {
    summary: () => { const p = P(), k = K(), sm = strs(p.summary), off = strs(p.offwork), fc = strs(p.focus);
      return pageOf('概要', [
        row('姓名', fullName()),
        row('職稱', ok(p.role) ? p.role : ok(k.role) ? k.role : ''),
        row('所在地', ok(p.location) ? p.location : ok(k.location) ? k.location : ''),
        row('年資', one(p.years)),
        row('專注', fc.map(x => clip(x, 30)).join('\n'), fc.length > 1 ? ul(fc) : ps(fc)),
        row('概要', sent(sm[0] || '', 100), ps(sm)),
        row('工作以外', sent(off[0] || '', 56), ps(off)),
      ]); },
    stages: () => pageOf('專長', list(R.stages).filter(s => s && ok(s.t)).map(s => row(String(s.t), sent(s.d, 40), ok(s.d) ? `<p>${esc(s.d)}</p>` : `<p>${esc(s.t)}</p>`))),
    skills: () => pageOf('技術', list(R.skills).filter(s => s && (strs(s.core).length || strs(s.other).length)).map((s, i) =>
      row(ok(s.g) ? String(s.g) : `第 ${i + 1} 類`, strs(s.core).slice(0, 5).join('、') || strs(s.other).slice(0, 5).join('、'), chips(s.core) + chips(s.other, 'o')))),
    method: () => { const m = obj(R.method), fl = strs(m.flow), ck = strs(m.checks);
      return pageOf('做事的方式', [
        row('流程', fl.map((x, i) => `${i + 1}. ${clip(x, 26)}`).join('\n'), ol(fl)),
        row('動手前確認', ck.map(x => `・${clip(x, 26)}`).join('\n'), ul(ck)),
        row('學歷', one(m.edu)),
        row('英文', one(m.eng)),
      ]); },
  };
  const PAGE_KEYS = ['summary', 'stages', 'skills', 'method'], PAGE_ALIAS = { 概要: 'summary', 專長: 'stages', 技術: 'skills', 做事的方式: 'method', profile: 'summary' };
  // profile.pages：數字＝只放前幾頁；陣列＝照寫的順序放（頁名或 summary／stages／skills／method）；沒寫＝四頁都放
  const pageKeys = () => { const pg = P().pages;
    if (Array.isArray(pg)) { const ks = pg.map(x => PAGE_ALIAS[String(x).trim()] || String(x).trim()).filter(k => PAGES[k]); if (ks.length) return ks; }
    const n = +pg; return n >= 1 ? PAGE_KEYS.slice(0, Math.min(4, Math.round(n))) : PAGE_KEYS; };
  // def＝CONTENT.folder（舊的頁面）。resume 裡這四塊都沒有就整份用舊的
  function folder(def) {
    def = Array.isArray(def) ? def : [];
    if (!R || !(R.profile || R.stages || R.skills || R.method)) return def;
    return pageKeys().map(k => PAGES[k]());
  }
  const folderCover = () => ({ title: '個人檔案', name: fullName() });

  /* ---------- 報紙：頭版＝最近一段經歷，內頁＝其餘經歷＋學歷 ---------- */
  const expList = () => list(R && R.experience).filter(e => e && (ok(e.company) || ok(e.title) || ok(e.headline) || strs(e.points).length));
  // 有新聞標題：標題下那行帶期間、公司、職稱；沒有：標題就是公司與職稱，下面那行只放期間（不重複）
  const expHead = e => ok(e.headline) ? String(e.headline) : [e.company, e.title].filter(ok).join('　');
  const expMeta = e => (ok(e.headline) ? [e.period, e.company, e.title] : [e.period]).filter(ok).join('・');
  const expHtml = e => `<p class="q">${esc(expHead(e))}</p>` + (expMeta(e) ? `<p class="tag">${esc(expMeta(e))}</p>` : '') + ul(e.points);
  // 回傳 { lead:{title,body}, items:[{title,body}], html }；沒有任何經歷回傳 null（報紙照舊）
  function news() {
    const E = expList(); if (!E.length) return null;
    const M = obj(R && R.method), edu = one(M.edu), eng = one(M.eng), rest = E.slice(1);
    const short = e => ({ title: clip(expHead(e), 22), body: [expMeta(e)].concat(strs(e.points).slice(0, 2)).filter(Boolean).join('\n') });
    const lead = { title: expHead(E[0]), body: [expMeta(E[0])].concat(strs(E[0].points).slice(0, 4)).filter(Boolean).join('\n') };
    const items = rest.map(short); if (edu) items.push({ title: '學歷', body: edu + (eng ? '\n' + eng : '') });
    const html = h4('頭版') + expHtml(E[0]) + (rest.length || edu ? h4('內頁') + rest.map(expHtml).join('') + sec('學歷', ps(edu)) + sec('英文', ps(eng)) : '');
    return { lead, items, html };
  }

  /* ---------- 工作筆記（書架頂層）＝知識卡 ↔ resume.notes（id 對 caseBooks 的 id） ---------- */
  const NOTES = list(R && R.notes).filter(n => n && typeof n === 'object');
  const noteFilled = n => !!n && (ok(n.title) || ok(n.gist) || strs(n.points).length > 0);
  const noteAt = id => { const byId = NOTES.find(n => n.id === id); if (byId) return byId; const i = (C.caseBooks || []).findIndex(b => b && b.id === id); return i >= 0 && NOTES[i] && !ok(NOTES[i].id) ? NOTES[i] : null; };
  // 閱讀欄：一張知識卡（標題、一句話、要點、實際用在哪裡）
  function noteCard(id) {
    const n = noteAt(id); if (!noteFilled(n)) return null;
    return { t: '知識卡', sub: '', body: knowledgeCardHtml(n) };
  }
  // 筆記本的手寫頁：一句話一頁，要點各一頁（短版）
  function noteShort(id) {
    const n = noteAt(id); if (!noteFilled(n)) return null;
    const out = [ok(n.gist) ? clip(n.gist, 60) : ''].concat(strs(n.points).map((p, i) => `${i + 1}. ${clip(p, 54)}`)).filter(Boolean);
    return out.length ? out : null;
  }

  /* ---------- 軟木板便條：正面標題、背面實例，照圖釘列出書架上對應的知識卡 ---------- */
  function cork(cd) {
    const rel = NOTES.filter(n => noteFilled(n) && ok(n.title) && (ok(n.pin) ? n.pin === cd.id : (C.caseBooks || []).some(b => b && b.id === n.id && b.pin === cd.id)));
    return h4(cd.title || '便條') + (ok(cd.wire) ? `<p class="tag">${esc(cd.wire)}</p>` : '') + (ok(cd.back) ? h5('背面') + `<p class="hand">${esc(cd.back)}</p>` : '')
      + (rel.length ? h5('書架頂層對應的知識卡') + `<ul class="items">${rel.map(n => `<li><b>${esc(n.title)}</b>${ok(n.gist) ? `<span>${esc(n.gist)}</span>` : ''}</li>`).join('')}</ul>` : '');
  }

  /* ---------- 筆電「作品」資料夾 ↔ resume.works 前 8 件 ---------- */
  const WORKS = list(R && R.works).filter(w => w && typeof w === 'object');
  function workCard(i) {
    const w = WORKS[i]; if (!w || !(ok(w.title) || ok(w.what) || strs(w.points).length)) return null;
    const shot = ok(w.shot) && typeof G !== 'undefined' && G.hasImg && G.hasImg(w.shot) ? `<img src="a/${esc(w.shot)}" alt="${esc(ok(w.title) ? w.title : '')} 的畫面" loading="lazy">` : '';
    return { t: ok(w.title) ? w.title : '小冊', sub: ok(w.tag) ? String(w.tag) : '',
      body: (ok(w.what) ? `<p class="lead">${esc(w.what)}</p>` : '') + shot + sec('亮點', ul(w.points)) + sec('技術', chips(w.tech)) + linkP(w.link) };
  }

  const WK8 = () => WORKS.slice(0, 8).map((w, i) => ({ w, i })).filter(x => ok(x.w.title) || ok(x.w.what) || strs(x.w.points).length);
  // 螢幕上的清單（標題、一句標語）
  const worksList = () => WK8().map(x => ({ i: x.i, title: ok(x.w.title) ? String(x.w.title) : '', tag: ok(x.w.tag) ? String(x.w.tag) : '' }));
  // 閱讀欄：一件一張卡（截圖、這是什麼、亮點、技術、連結）；id＝wk-序號，螢幕上點哪一件就捲到那一張
  const worksHtml = () => WK8().map(x => { const c = workCard(x.i); return c ? `<article class="wcard" id="wk-${x.i}"><h4>${esc(c.t)}</h4>${c.sub ? `<p class="tag">${esc(c.sub)}</p>` : ''}${c.body}</article>` : ''; }).join('');
  // 「個人網站」：2D 履歷的網址。12-10：預設不帶截圖（首屏截圖上有跟這裡定調不合的字樣，還沒決定），筆電視窗改放一張頁面卡；data.js 的 laptop.siteShot 有寫才放截圖
  const site = () => { const lp = obj(C.laptop), url = href(lp.site) || href(lp.link) || 'https://dhoper.github.io/Personal-Web/'; return { url, label: bare(url), shot: ok(lp.siteShot) ? String(lp.siteShot) : '' }; };

  /* ---------- 矮櫃小冊 ↔ resume.journey[{ spine, body }]：本數照有填的筆數；全部沒填＝三本素面小冊（拿起來只有旁白，沒有內容） ---------- */
  function journey() {
    const J = list(R && R.journey).filter(j => j && typeof j === 'object' && (ok(j.spine) || strs(j.body).length));
    if (!J.length) return [0, 1, 2].map(() => ({ blank: 1, spine: '', paras: [], card: { t: '小冊', sub: '', body: '<p class="tag">內頁是空白的。</p>' } }));
    return J.slice(0, 8).map(j => { const sp = ok(j.spine) ? String(j.spine).trim() : '', paras = strs(j.body).reduce((a, s) => a.concat(s.split(/\n+/).map(x => x.trim()).filter(Boolean)), []);
      return { spine: sp, paras, card: { t: sp || '小冊', sub: '', body: paras.length ? paras.map(p => `<p>${esc(p)}</p>`).join('') : '<p class="tag">內頁是空白的。</p>' } }; });
  }
  // 明信片署名：寄件人寫在資料裡（postcardFrom），沒寫就不署名
  const postcardFrom = () => ok(C.postcardFrom) ? String(C.postcardFrom) : ok(R && R.postcardFrom) ? String(R.postcardFrom) : '';

  /* ---------- 名片：正面職稱；閱讀欄聯絡方式與連結 ---------- */
  function card() {
    const k = K(), p = P(), role = ok(k.role) ? String(k.role) : ok(p.role) ? String(p.role) : '', loc = ok(k.location) ? String(k.location) : ok(p.location) ? String(p.location) : '';
    const gh = ok(k.github) ? (href(k.github) || 'https://github.com/' + String(k.github).replace(/^@/, '')) : '';
    const links = list(k.links).map(l => typeof l === 'object' ? linkP(l.href || l.url, l.t || l.label || l.title) : linkP(l)).join('');
    return { role, location: loc, top: (role ? `<p class="lead">${esc(role)}</p>` : '') + (loc ? `<p class="tag">${esc(loc)}</p>` : ''), links: (gh ? `<p class="lk">GitHub　${a(gh)}</p>` : '') + links };
  }

  /* ---------- 載入時的整理 ---------- */
  // 預載圖片：個人網站截圖＋作品截圖的檔名（game.js 載圖時問這裡；不再把作品寫回 CONTENT.works）
  const preload = () => [site().shot].concat(WORKS.slice(0, 8).map(w => w.shot), list(C.readingList).map(b => b && b.cover)).filter(ok).map(String);
  // 工作筆記：書背用知識卡標題（直排手寫，只寫冒號前那一段，完整標題在知識卡上）、圖釘顏色照知識卡的 pin（書背膠帶跟便條圖釘同色）
  (C.caseBooks || []).forEach(b => { if (!b) return; const n = noteAt(b.id); if (!noteFilled(n)) return; if (ok(n.title)) b.spine = clip(String(n.title).split(/[：:]/)[0], 14); if (ok(n.pin)) b.pin = n.pin; });
  // 畫布上會用到的固定字：放進 CONTENT，game.js 載字型子集時一起算進去
  C.resumeGlyphs = '轉門把扶手椅上的書抽出明信片收回空格旁邊鉛筆寫著開啟網站問關於房間主人回答都是先寫好個人網站作品件內頁空白小冊個人檔案概要專長技術做事的方式姓名職稱所在地年資注工作以外流程動手前確認學歷英文頁次類第頭版內一二三四五六七八九十（）／：、…．・';

  return { has: !!R, filled: ok, folder, folderCover, news, noteCard, noteShort, noteCardHtml: knowledgeCardHtml, cork, workCard, worksList, worksHtml, site, preload, journey, postcardFrom, card };
})();
