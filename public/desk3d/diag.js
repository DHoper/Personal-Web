/* 診斷（只有網址加 ?diag=1 才載入）：手機打不開時，畫面上方列出走到哪一步；頁面整個當掉、自動重新載入之後，會把「上一次」停在哪裡也列出來。資料只留在這支手機上 */
(() => {
  const KEY = 'koros3d-diag', t0 = Date.now(); let last = [], prev = null;
  try { prev = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { }
  const box = document.createElement('pre');
  box.style.cssText = 'position:fixed;left:0;right:0;top:0;z-index:99999;margin:0;padding:calc(env(safe-area-inset-top) + 6px) 8px 6px;background:rgba(0,0,0,.82);color:#9fe8a0;font:11px/1.35 ui-monospace,Menlo,monospace;white-space:pre-wrap;word-break:break-all;pointer-events:none;max-height:62vh;overflow:hidden';
  const put = () => { if (!box.parentNode && document.body) document.body.appendChild(box); box.textContent = head + '\n' + (prev ? '── 上一次（' + (prev.bye ? '正常離開' : '中途當掉') + '）\n' + prev.log.slice(-8).join('\n') + '\n' : '') + '── 這一次\n' + last.slice(-16).join('\n'); };
  const ua = navigator.userAgent, ios = (/OS (\d+[_\d]*) like Mac/.exec(ua) || [])[1];
  const head = (ios ? 'iOS ' + ios.replace(/_/g, '.') : ua.slice(0, 60)) + '  ' + screen.width + '×' + screen.height + ' @' + devicePixelRatio + (ua.match(/CriOS|FxiOS|Line|FBAN|Instagram/) ? '  ' + ua.match(/CriOS|FxiOS|Line|FBAN|Instagram/)[0] : '');
  const save = bye => { try { localStorage.setItem(KEY, JSON.stringify({ log: last.slice(-30), bye: !!bye })); } catch (e) { } };
  let lastKey = '';
  window.__diag = (msg, key) => { const line = ((Date.now() - t0) / 1000).toFixed(1) + 's ' + msg; if (key && key === lastKey) last[last.length - 1] = line; else last.push(line); lastKey = key || ''; save(); put(); };
  addEventListener('error', e => __diag('錯誤：' + (e.message || (e.target && (e.target.src || e.target.href)) || '?') + (e.filename ? ' @' + e.filename.split('/').pop() + ':' + e.lineno : '')), true);
  addEventListener('unhandledrejection', e => __diag('錯誤：' + String(e.reason && (e.reason.message || e.reason)).slice(0, 160)));
  ['error', 'warn'].forEach(n => { const o = console[n]; console[n] = function (...a) { __diag((n === 'error' ? '錯誤：' : '注意：') + a.map(x => String(x && x.message || x)).join(' ').slice(0, 160)); return o.apply(this, a); }; });
  document.addEventListener('webglcontextlost', e => __diag('顯示卡畫面中斷 ' + (e.statusMessage || '')), true);
  document.addEventListener('webglcontextrestored', () => __diag('顯示卡畫面恢復'), true);
  addEventListener('pagehide', () => save(true));
  document.addEventListener('DOMContentLoaded', put);
  const c2 = HTMLCanvasElement.prototype.getContext; let fails = 0;
  HTMLCanvasElement.prototype.getContext = function (...a) { const r = c2.apply(this, a); if (!r && fails++ < 3) __diag('錯誤：畫布開不起來 ' + a[0] + ' ' + this.width + '×' + this.height); return r; };
  __diag('開始');
})();
