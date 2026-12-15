/* MAIN world hook. TikTok signs its own requests; we only read the list
   responses the page already requested. No forged signatures, no extra calls. */
(function () {
  'use strict';
  if (window.__museaiExporterHook) return;
  window.__museaiExporterHook = true;
  function send(kind, url, payload) {
    try { window.postMessage({ source: 'museai-tiktok-exporter', kind: kind, url: String(url || ''), payload: payload }, window.location.origin); } catch (e) {}
  }
  function interesting(url) {
    return /\/api\/user\/list\//.test(url) || /\/api\/user\/detail\//.test(url);
  }
  var origFetch = window.fetch;
  window.fetch = function () {
    var args = arguments;
    var url = args[0] && args[0].url ? args[0].url : args[0];
    var p = origFetch.apply(this, args);
    if (interesting(String(url || ''))) {
      p.then(function (res) {
        var clone = res.clone();
        if (res.status === 429 || res.status === 403) { send('hard-stop', url, { status: res.status }); return; }
        clone.text().then(function (t) {
          if (!t || t.trim() === '{}') { send('hard-stop', url, { status: res.status, empty: true }); return; }
          try { send('api', url, JSON.parse(t)); } catch (e) {}
        }).catch(function () {});
      }).catch(function () {});
    }
    return p;
  };
  var origOpen = XMLHttpRequest.prototype.open;
  var origSend = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function (method, url) { this.__museaiUrl = url; return origOpen.apply(this, arguments); };
  XMLHttpRequest.prototype.send = function () {
    var xhr = this;
    if (interesting(String(xhr.__museaiUrl || ''))) {
      xhr.addEventListener('load', function () {
        if (xhr.status === 429 || xhr.status === 403) { send('hard-stop', xhr.__museaiUrl, { status: xhr.status }); return; }
        try { send('api', xhr.__museaiUrl, JSON.parse(xhr.responseText)); } catch (e) {}
      });
    }
    return origSend.apply(this, arguments);
  };
})();
