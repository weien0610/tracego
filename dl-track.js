/* 下載來源記錄（docs/specs/2026-12-07-traffic-attribution-design.md 的 ②）
 * 1. 進站時記下「第一次從哪裡來」（utm_source > 外站網域 > direct），存 30 天
 * 2. 點到 dl.tracego.tw 的連結時，用 sendBeacon 送 {src, page} 給 Worker
 * 下載連結本身不動、不轉址；這裡任何錯誤都不影響下載。
 */
(function () {
  var ENDPOINT = 'https://api.tracego.tw/api/dl-ping';
  var KEY = 'tg_src';
  var TTL = 30 * 86400000;
  var SELF = /(^|\.)tracego\.tw$/;

  // 同一個來源的不同網域統一成一個名字，後台才不會分成好幾列
  var ALIAS = [
    [/(^|\.)google\./, 'google'],
    [/(^|\.)bing\.com$/, 'bing'],
    [/(^|\.)yahoo\./, 'yahoo'],
    [/(^|\.)duckduckgo\.com$/, 'duckduckgo'],
    [/(^|\.)facebook\.com$/, 'facebook'],
    [/(^|\.)instagram\.com$/, 'instagram'],
    [/(^|\.)threads\.(net|com)$/, 'threads'],
    [/(^|\.)(t\.co|x\.com|twitter\.com)$/, 'x'],
    [/(^|\.)line\.me$/, 'line'],
    [/(^|\.)dcard\.tw$/, 'dcard'],
    [/(^|\.)ptt\.cc$/, 'ptt'],
    [/(^|\.)youtube\.com$|^youtu\.be$/, 'youtube'],
    [/(^|\.)qbaolife\.tw$/, 'qbaolife']  // 跟 QBaoLife 連結上的 utm_source=qbaolife 對齊
  ];

  function host(url) {
    try { return new URL(url).hostname.toLowerCase().replace(/^www\./, ''); } catch (e) { return ''; }
  }

  function detect() {
    var utm = '';
    try { utm = new URLSearchParams(location.search).get('utm_source') || ''; } catch (e) {}
    if (utm) return utm.toLowerCase();
    var h = host(document.referrer);
    if (!h) return 'direct';            // 直接輸入網址、書籤
    if (SELF.test(h)) return '';         // 站內換頁，不算新來源
    for (var i = 0; i < ALIAS.length; i++) if (ALIAS[i][0].test(h)) return ALIAS[i][1];
    return h;
  }

  function read() {
    try {
      var o = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (o && o.src && Date.now() - o.t < TTL) return o.src;
    } catch (e) {}
    return '';
  }

  var stored = read();
  var found = detect();
  if (!stored && found) {
    try { localStorage.setItem(KEY, JSON.stringify({ src: found, t: Date.now() })); } catch (e) {}
  }

  document.addEventListener('click', function (ev) {
    var a = ev.target && ev.target.closest ? ev.target.closest('a[href]') : null;
    if (!a || host(a.href) !== 'dl.tracego.tw' || !navigator.sendBeacon) return;
    try {
      var src = read() || found || 'direct';
      navigator.sendBeacon(ENDPOINT, JSON.stringify({ src: src, page: location.pathname }));
    } catch (e) {}
  }, true);
})();
