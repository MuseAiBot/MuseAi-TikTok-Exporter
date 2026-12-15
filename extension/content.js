/* Isolated world collector. Checkpoints every captured page to local storage. */
(function () {
  'use strict';
  var Core = window.MuseAiExporterCore;
  var KEY = 'museai_tiktok_exporter_v1';
  var state = null;
  var scrolling = false;
  var scrollTimer = null;
  var staleCycles = 0;
  var lastCount = 0;

  function blank() {
    return { target: '', list: 'followers', headline: null, users: [], snapshots: {},
      stop_reason: '', running: false, updated_at: null, pages: 0 };
  }
  function load(cb) {
    chrome.storage.local.get(KEY, function (o) { state = (o && o[KEY]) || blank(); cb && cb(state); });
  }
  function save(cb) {
    state.updated_at = new Date().toISOString();
    var o = {}; o[KEY] = state;
    chrome.storage.local.set(o, function () { cb && cb(state); });
  }
  function targetFromUrl() {
    var m = location.pathname.match(/^\/@([^/]+)/);
    return m ? decodeURIComponent(m[1]) : '';
  }
  function ingest(payload, url) {
    if (!state) return;
    var list = (payload && (payload.userList || payload.user_list)) || null;
    if (Array.isArray(list)) {
      var before = state.users.length;
      state.users = Core.dedupe(state.users.concat(list.map(Core.normalizeRow).filter(Boolean)));
      state.pages += 1;
      if (payload.total) state.headline = Number(payload.total) || state.headline;
      if (payload.hasMore === false || payload.has_more === false) stopScroll('list_end');
      if (state.users.length > before) staleCycles = 0;
      save();
      return;
    }
    var info = payload && (payload.userInfo || payload.user_info);
    if (info && info.stats) {
      state.headline = state.list === 'following'
        ? Number(info.stats.followingCount) || state.headline
        : Number(info.stats.followerCount) || state.headline;
      if (info.user && info.user.uniqueId) state.target = info.user.uniqueId;
      save();
    }
  }
  window.addEventListener('message', function (ev) {
    if (ev.source !== window || !ev.data || ev.data.source !== 'museai-tiktok-exporter') return;
    if (!state) { load(function () { handle(ev.data); }); return; }
    handle(ev.data);
  });
  function handle(d) {
    if (d.kind === 'hard-stop') { stopScroll('hard_stop_' + (d.payload.status || 'empty')); return; }
    if (d.kind === 'api') ingest(d.payload, d.url);
  }
  function findScroller() {
    var els = Array.from(document.querySelectorAll('div'));
    var best = null;
    els.forEach(function (el) {
      var style = getComputedStyle(el);
      if ((style.overflowY === 'auto' || style.overflowY === 'scroll') &&
          el.scrollHeight > el.clientHeight + 100 &&
          el.querySelector('a[href^="/@"]')) {
        if (!best || el.scrollHeight > best.scrollHeight) best = el;
      }
    });
    return best;
  }
  function scrollStep() {
    if (!scrolling) return;
    var box = findScroller();
    if (!box) { stopScroll('no_list_open'); return; }
    box.scrollTop = box.scrollHeight;
    if (state.users.length === lastCount) staleCycles += 1; else { staleCycles = 0; lastCount = state.users.length; }
    if (staleCycles >= 10) { stopScroll('no_new_rows'); return; }
    // Slow jittered pace is the safety feature. Never hammer the list.
    scrollTimer = setTimeout(scrollStep, 1100 + Math.floor(Math.random() * 900));
  }
  function startScroll() {
    if (scrolling) return state;
    scrolling = true; staleCycles = 0; lastCount = state.users.length;
    state.running = true; state.stop_reason = '';
    if (!state.target) state.target = targetFromUrl();
    save(); scrollStep();
    return state;
  }
  function stopScroll(reason) {
    scrolling = false;
    if (scrollTimer) clearTimeout(scrollTimer);
    if (state) { state.running = false; if (reason) state.stop_reason = reason; save(); }
    return state;
  }
  chrome.runtime.onMessage.addListener(function (msg, sender, reply) {
    load(function () {
      if (msg.type === 'get-state') reply(state);
      else if (msg.type === 'start') { state.list = msg.list || state.list; state.target = targetFromUrl() || state.target; reply(startScroll()); }
      else if (msg.type === 'pause') reply(stopScroll('paused'));
      else if (msg.type === 'clear') { var snaps = state.snapshots; state = blank(); state.snapshots = snaps; save(function () { reply(state); }); }
      else if (msg.type === 'set-state') { state = Object.assign(blank(), msg.state); save(function () { reply(state); }); }
      else reply(state);
    });
    return true;
  });
  load();
})();
