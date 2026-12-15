/* MuseAi TikTok Exporter core. Local only. No network calls in this file. */
(function (root) {
  'use strict';
  var FIELDS = ['id','username','nickname','followers','following','friends','likes_received','likes_given','videos','verified','private','bio','homepage','avatar_url','sec_uid','followed_date'];
  function num(v){ var n = Number(v); return Number.isFinite(n) ? n : 0; }
  function str(v){ return v == null ? '' : String(v); }
  function normalizeRow(row) {
    if (!row) return null;
    var u = row.user || row;
    var s = row.stats || row.statsV2 || u.stats || {};
    var username = str(u.uniqueId || u.username || u.UserName || '');
    var id = str(u.id || u.userId || u.UserId || username);
    if (!id && !username) return null;
    return {
      id: id, username: username,
      nickname: str(u.nickname || u.NickName || ''),
      followers: num(s.followerCount != null ? s.followerCount : u.followerCount),
      following: num(s.followingCount != null ? s.followingCount : u.followingCount),
      friends: num(s.friendCount != null ? s.friendCount : u.friendCount),
      likes_received: num(s.heartCount != null ? s.heartCount : (s.heart != null ? s.heart : u.heartCount)),
      likes_given: num(s.diggCount != null ? s.diggCount : u.diggCount),
      videos: num(s.videoCount != null ? s.videoCount : u.videoCount),
      verified: !!(u.verified || u.isVerified),
      private: !!(u.privateAccount || u.isPrivate || u.secret),
      bio: str(u.signature || u.bio || ''),
      homepage: username ? 'https://www.tiktok.com/@' + username : '',
      avatar_url: str(u.avatarLarger || u.avatarMedium || u.avatarThumb || u.avatar_url || ''),
      sec_uid: str(u.secUid || u.sec_uid || ''),
      followed_date: str(row.Date || row.date || u.followed_date || '')
    };
  }
  function dedupe(rows) {
    var byId = new Map();
    (rows || []).forEach(function (r) {
      var n = r && r.username !== undefined && r.id !== undefined && r.homepage !== undefined ? r : normalizeRow(r);
      if (!n) return;
      var key = n.id || n.username.toLowerCase();
      var prev = byId.get(key);
      if (!prev) { byId.set(key, n); return; }
      // Merge rule: newer non-empty fields win, older fills the gaps.
      var merged = Object.assign({}, prev);
      FIELDS.forEach(function (f) {
        if (n[f] !== '' && n[f] !== 0 && n[f] !== false) merged[f] = n[f];
      });
      byId.set(key, merged);
    });
    return Array.from(byId.values());
  }
  function filled(r){ return FIELDS.reduce(function(a,f){ return a + (r[f] !== '' && r[f] !== 0 && r[f] !== false ? 1 : 0); }, 0); }
  function csvCell(v) {
    var s = str(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // formula injection guard
    if (/[",\n\r]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
    return s;
  }
  function toCSV(rows) {
    var lines = [FIELDS.join(',')];
    dedupe(rows).forEach(function (r) { lines.push(FIELDS.map(function(f){ return csvCell(r[f]); }).join(',')); });
    return '\ufeff' + lines.join('\r\n') + '\r\n';
  }
  function verdict(exported, headline) {
    if (!headline || headline <= 0) return { status: 'unverified', exported: exported, headline: headline || null, shortfall: null };
    var tol = Math.max(2, Math.round(headline * 0.005));
    if (exported >= headline) return { status: 'complete', exported: exported, headline: headline, shortfall: 0 };
    if (headline - exported <= tol) return { status: 'within_tolerance', exported: exported, headline: headline, shortfall: headline - exported };
    return { status: 'partial', exported: exported, headline: headline, shortfall: headline - exported };
  }
  function toJSON(rows, meta) {
    var clean = dedupe(rows); meta = meta || {};
    return JSON.stringify({ tool: 'MuseAi TikTok Exporter', version: '0.1.0',
      exported_at: meta.exported_at || new Date().toISOString(), target: meta.target || '',
      list: meta.list || 'followers', stop_reason: meta.stop_reason || '',
      count: verdict(clean.length, meta.headline), fields: FIELDS, users: clean }, null, 2);
  }
  function diffSnapshots(before, after) {
    var b = new Map(dedupe(before).map(function(r){ return [r.id || r.username.toLowerCase(), r]; }));
    var a = new Map(dedupe(after).map(function(r){ return [r.id || r.username.toLowerCase(), r]; }));
    return {
      gained: Array.from(a.values()).filter(function(r){ return !b.has(r.id || r.username.toLowerCase()); }),
      lost: Array.from(b.values()).filter(function(r){ return !a.has(r.id || r.username.toLowerCase()); }),
      kept: Array.from(a.values()).filter(function(r){ return b.has(r.id || r.username.toLowerCase()); })
    };
  }
  function followBack(followers, following) {
    var f = new Set(dedupe(followers).map(function(r){ return r.id || r.username.toLowerCase(); }));
    var g = new Set(dedupe(following).map(function(r){ return r.id || r.username.toLowerCase(); }));
    return {
      mutual: dedupe(followers).filter(function(r){ return g.has(r.id || r.username.toLowerCase()); }),
      followers_not_followed_back: dedupe(followers).filter(function(r){ return !g.has(r.id || r.username.toLowerCase()); }),
      following_not_following_back: dedupe(following).filter(function(r){ return !f.has(r.id || r.username.toLowerCase()); })
    };
  }
  function parseOfficialExport(obj, list) {
    // TikTok Download-your-data JSON: FansList / Following arrays of {Date, UserName}
    var found = [];
    function walk(o) {
      if (!o || typeof o !== 'object') return;
      Object.keys(o).forEach(function (k) {
        var v = o[k];
        var want = list === 'following' ? /following/i : /(fans|follower)/i;
        if (Array.isArray(v) && want.test(k)) found = found.concat(v);
        else walk(v);
      });
    }
    walk(obj);
    return dedupe(found.map(function (e) {
      return normalizeRow({ user: { id: e.UserName || e.username, uniqueId: e.UserName || e.username }, Date: e.Date || e.date });
    }).filter(Boolean));
  }
  // Minimal XLSX writer: stored (uncompressed) ZIP with CRC32, inline strings.
  var CRC_TABLE = null;
  function crc32(bytes) {
    if (!CRC_TABLE) { CRC_TABLE = []; for (var n=0;n<256;n++){ var c=n; for(var k=0;k<8;k++) c = c & 1 ? 0xEDB88320 ^ (c>>>1) : c>>>1; CRC_TABLE[n]=c>>>0; } }
    var crc = 0xFFFFFFFF;
    for (var i=0;i<bytes.length;i++) crc = CRC_TABLE[(crc ^ bytes[i]) & 0xFF] ^ (crc>>>8);
    return (crc ^ 0xFFFFFFFF)>>>0;
  }
  function xmlEsc(s){ return str(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
  function colName(i){ var s=''; i++; while(i>0){ var m=(i-1)%26; s=String.fromCharCode(65+m)+s; i=Math.floor((i-1)/26);} return s; }
  function sheetXML(rows) {
    var clean = dedupe(rows);
    var out = ['<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">',
      '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetData>'];
    function rowXML(cells, r) {
      return '<row r="'+r+'">' + cells.map(function (v, i) {
        var ref = colName(i)+r;
        if (typeof v === 'number') return '<c r="'+ref+'"><v>'+v+'</v></c>';
        var s = str(v); if (/^[=+\-@]/.test(s)) s = "'" + s;
        return '<c r="'+ref+'" t="inlineStr"><is><t xml:space="preserve">'+xmlEsc(s)+'</t></is></c>';
      }).join('') + '</row>';
    }
    out.push(rowXML(FIELDS, 1));
    clean.forEach(function (r, i) { out.push(rowXML(FIELDS.map(function(f){ return typeof r[f]==='boolean' ? String(r[f]) : r[f]; }), i+2)); });
    out.push('</sheetData></worksheet>');
    return out.join('');
  }
  function zipStore(files) {
    var enc = new TextEncoder(); var chunks=[]; var central=[]; var offset=0;
    files.forEach(function (f) {
      var name = enc.encode(f.name); var data = typeof f.data === 'string' ? enc.encode(f.data) : f.data;
      var crc = crc32(data);
      var head = new DataView(new ArrayBuffer(30));
      head.setUint32(0,0x04034b50,true); head.setUint16(4,20,true); head.setUint16(6,0x0800,true);
      head.setUint32(14,crc,true); head.setUint32(18,data.length,true); head.setUint32(22,data.length,true);
      head.setUint16(26,name.length,true);
      chunks.push(new Uint8Array(head.buffer), name, data);
      var cen = new DataView(new ArrayBuffer(46));
      cen.setUint32(0,0x02014b50,true); cen.setUint16(4,20,true); cen.setUint16(6,20,true); cen.setUint16(8,0x0800,true);
      cen.setUint32(16,crc,true); cen.setUint32(20,data.length,true); cen.setUint32(24,data.length,true);
      cen.setUint16(28,name.length,true); cen.setUint32(42,offset,true);
      central.push(new Uint8Array(cen.buffer), name);
      offset += 30 + name.length + data.length;
    });
    var centralSize = central.reduce(function(a,c){return a+c.length;},0);
    var end = new DataView(new ArrayBuffer(22));
    end.setUint32(0,0x06054b50,true); end.setUint16(8,files.length,true); end.setUint16(10,files.length,true);
    end.setUint32(12,centralSize,true); end.setUint32(16,offset,true);
    var all = chunks.concat(central,[new Uint8Array(end.buffer)]);
    var total = all.reduce(function(a,c){return a+c.length;},0); var out = new Uint8Array(total); var pos=0;
    all.forEach(function(c){ out.set(c,pos); pos+=c.length; });
    return out;
  }
  function toXLSX(rows) {
    return zipStore([
      { name:'[Content_Types].xml', data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>' },
      { name:'_rels/.rels', data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
      { name:'xl/workbook.xml', data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="TikTok Export" sheetId="1" r:id="rId1"/></sheets></workbook>' },
      { name:'xl/_rels/workbook.xml.rels', data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>' },
      { name:'xl/worksheets/sheet1.xml', data: sheetXML(rows) }
    ]);
  }
  var api = { FIELDS:FIELDS, normalizeRow:normalizeRow, dedupe:dedupe, toCSV:toCSV, toJSON:toJSON,
    toXLSX:toXLSX, verdict:verdict, diffSnapshots:diffSnapshots, followBack:followBack,
    parseOfficialExport:parseOfficialExport, crc32:crc32 };
  root.MuseAiExporterCore = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
