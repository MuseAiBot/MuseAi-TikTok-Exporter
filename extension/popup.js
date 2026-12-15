(function () {
  'use strict';
  var Core = window.MuseAiExporterCore;
  var state = null;
  var $ = function (id) { return document.getElementById(id); };
  function log(s) { $('log').textContent = s; }
  function render() {
    if (!state) return;
    var users = Core.dedupe(state.users || []);
    $('count').textContent = users.length.toLocaleString();
    $('list').value = state.list || 'followers';
    var v = Core.verdict(users.length, state.headline);
    var el = $('verdict');
    el.className = 'verdict ' + v.status;
    el.textContent = v.status === 'complete'
      ? 'Complete: ' + v.exported + ' of ' + v.headline + ' claimed.'
      : v.status === 'within_tolerance'
        ? 'Within tolerance: ' + v.exported + ' of ' + v.headline + ', shortfall ' + v.shortfall + '.'
        : v.status === 'partial'
          ? 'Partial: ' + v.exported + ' of ' + v.headline + ', shortfall ' + v.shortfall + '. TikTok may cap deep lists near 10,000.'
          : 'Unverified count. Exported rows are still saved locally.';
    if (state.stop_reason) log('Stop reason: ' + state.stop_reason + '\nPages captured: ' + (state.pages || 0) + '\nTarget: @' + (state.target || 'unknown') + '\nUpdated: ' + (state.updated_at || ''));
  }
  function send(type, extra) {
    return new Promise(function (resolve) {
      chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
        if (!tabs[0] || !/tiktok\.com/.test(tabs[0].url || '')) {
          // Fall back to stored checkpoint so exports work off TikTok too.
          chrome.storage.local.get('museai_tiktok_exporter_v1', function (o) {
            state = o.museai_tiktok_exporter_v1 || state; render();
            log('Open tiktok.com in this tab to collect. Stored checkpoint still exports.');
            resolve(state);
          });
          return;
        }
        chrome.tabs.sendMessage(tabs[0].id, Object.assign({ type: type }, extra || {}), function (res) {
          if (chrome.runtime.lastError) { log('Reload the TikTok tab once after installing, then try again.'); resolve(null); return; }
          state = res; render(); resolve(res);
        });
      });
    });
  }
  function download(name, blob) {
    var url = URL.createObjectURL(blob);
    chrome.downloads.download({ url: url, filename: name, saveAs: true });
  }
  function base() { return 'museai-tiktok-' + (state.list || 'followers') + '-' + (state.target || 'export') + '-' + new Date().toISOString().slice(0, 10); }
  $('start').onclick = function () { send('start', { list: $('list').value }); log('Scrolling slowly. Keep the follower list open. Pause any time, checkpoint is saved.'); };
  $('pause').onclick = function () { send('pause'); };
  $('clear').onclick = function () { send('clear'); };
  $('csv').onclick = function () { download(base() + '.csv', new Blob([Core.toCSV(state.users)], { type: 'text/csv' })); };
  $('json').onclick = function () { download(base() + '.json', new Blob([Core.toJSON(state.users, { target: state.target, list: state.list, headline: state.headline, stop_reason: state.stop_reason })], { type: 'application/json' })); };
  $('xlsx').onclick = function () { download(base() + '.xlsx', new Blob([Core.toXLSX(state.users)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })); };
  $('snapshot').onclick = function () {
    state.snapshots = state.snapshots || {};
    state.snapshots[(state.target || 'export') + ':' + state.list] = { at: new Date().toISOString(), users: Core.dedupe(state.users) };
    send('set-state', { state: state }).then(function () { log('Snapshot saved locally. Next run, Diff shows gained and lost.'); });
  };
  $('diff').onclick = function () {
    var snap = (state.snapshots || {})[(state.target || 'export') + ':' + state.list];
    if (!snap) { log('No snapshot for this target and list yet. Save one first.'); return; }
    var d = Core.diffSnapshots(snap.users, state.users);
    log('Since ' + snap.at + '\nGained: ' + d.gained.length + '\nLost: ' + d.lost.length + '\nKept: ' + d.kept.length +
      '\nGained sample: ' + d.gained.slice(0, 10).map(function (u) { return '@' + u.username; }).join(' ') +
      '\nLost sample: ' + d.lost.slice(0, 10).map(function (u) { return '@' + u.username; }).join(' '));
  };
  $('official').onchange = function (ev) {
    var file = ev.target.files[0]; if (!file) return;
    file.text().then(function (t) {
      var rows = Core.parseOfficialExport(JSON.parse(t), $('list').value);
      state.users = Core.dedupe((state.users || []).concat(rows));
      state.list = $('list').value;
      send('set-state', { state: state }).then(function () { log('Merged ' + rows.length + ' rows from official TikTok JSON. Total now ' + state.users.length + '.'); render(); });
    }).catch(function (e) { log('Could not parse that file: ' + e.message); });
  };
  send('get-state');
  setInterval(function () { send('get-state'); }, 2000);
})();
