/* Top Manage search: reads stored xlsx/csv inside the browser. Nothing leaves the device. */
(function () {
  "use strict";
  var AR_DIG = "٠١٢٣٤٥٦٧٨٩";
  function norm(s) {
    s = String(s == null ? "" : s).toLowerCase();
    s = s.replace(/[\u064B-\u065F\u0670\u0640]/g, "")
      .replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/ؤ/g, "و").replace(/ئ/g, "ي")
      .replace(/[٠-٩]/g, function (c) { return AR_DIG.indexOf(c); });
    return s;
  }
  function u16(d, o) { return d[o] | (d[o + 1] << 8); }
  function u32(d, o) { return (d[o] | (d[o + 1] << 8) | (d[o + 2] << 16) | (d[o + 3] << 24)) >>> 0; }
  function inflate(bytes) {
    var ds = new DecompressionStream("deflate-raw");
    var st = new Blob([bytes]).stream().pipeThrough(ds);
    return new Response(st).arrayBuffer().then(function (b) { return new Uint8Array(b); });
  }
  function unzip(buf) {
    var d = new Uint8Array(buf), n = d.length, e = -1, i;
    for (i = n - 22; i >= Math.max(0, n - 65558); i--) if (u32(d, i) === 0x06054b50) { e = i; break; }
    if (e < 0) throw new Error("zip");
    var cnt = u16(d, e + 10), off = u32(d, e + 16), files = {};
    for (i = 0; i < cnt; i++) {
      if (u32(d, off) !== 0x02014b50) break;
      var meth = u16(d, off + 10), csz = u32(d, off + 20), nl = u16(d, off + 28), el = u16(d, off + 30), cl = u16(d, off + 32), lh = u32(d, off + 42);
      var name = new TextDecoder().decode(d.subarray(off + 46, off + 46 + nl)).replace(/^\/+/, "");
      files[name] = { meth: meth, csz: csz, lh: lh };
      off += 46 + nl + el + cl;
    }
    var low = {}, kk;
    for (kk in files) low[kk.toLowerCase()] = kk;
    /* tolerate case, leading slashes, percent-encoding and parts stored under a folder */
    function resolve(name) {
      var q = String(name == null ? "" : name).replace(/^\/+/, "");
      if (!q) return null;
      if (files[q]) return q;
      var lq = q.toLowerCase(), i2;
      if (low[lq]) return low[lq];
      try { var dec = decodeURIComponent(q); if (files[dec]) return dec; if (low[dec.toLowerCase()]) return low[dec.toLowerCase()]; } catch (er) {}
      var parts = lq.split("/"), t, hit;
      for (t = 1; t < parts.length; t++) {
        var suf = parts.slice(t).join("/"); hit = null;
        for (i2 in low) { if (i2 === suf || i2.slice(-(suf.length + 1)) === "/" + suf) { if (hit) { hit = null; break; } hit = low[i2]; } }
        if (hit) return hit;
      }
      return null;
    }
    function get(name) {
      var r = resolve(name); if (!r) return Promise.resolve(null);
      var f = files[r], p = f.lh, dataStart = p + 30 + u16(d, p + 26) + u16(d, p + 28), raw = d.subarray(dataStart, dataStart + f.csz);
      var pr = f.meth === 0 ? Promise.resolve(raw) : inflate(raw);
      return pr.then(function (b) { return new TextDecoder("utf-8").decode(b); });
    }
    return { has: function (nm) { return !!resolve(nm); }, get: get, names: Object.keys(files), resolve: resolve };
  }
  function decodeXml(s) {
    return s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'")
      .replace(/&#(\d+);/g, function (m, c) { return String.fromCharCode(+c); })
      .replace(/&#x([0-9a-f]+);/gi, function (m, c) { return String.fromCharCode(parseInt(c, 16)); })
      .replace(/&amp;/g, "&");
  }
  function texts(x) {
    var out = "", re = /<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g, m;
    while ((m = re.exec(x))) out += m[1];
    return decodeXml(out);
  }
  function colIdx(ref) {
    var m = /^([A-Z]+)/.exec(ref), c = 0, i;
    if (!m) return 0;
    for (i = 0; i < m[1].length; i++) c = c * 26 + (m[1].charCodeAt(i) - 64);
    return c - 1;
  }
  function parseSheet(xml, sst) {
    var rows = [], rre = /<row\b[^>]*?(?:\/>|>([\s\S]*?)<\/row>)/g, rm;
    while ((rm = rre.exec(xml))) {
      if (!rm[1]) continue;
      var cre = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g, cm, row = [], any = false;
      while ((cm = cre.exec(rm[1]))) {
        var at = cm[1], body = cm[2] || "", ref = /\br="([A-Z]+\d+)"/.exec(at), t = /\bt="(\w+)"/.exec(at), v = "";
        if (t && t[1] === "s") { var vv = /<v>(\d+)<\/v>/.exec(body); v = vv ? (sst[+vv[1]] || "") : ""; }
        else if (t && t[1] === "inlineStr") v = texts(body);
        else { var v2 = /<v>([\s\S]*?)<\/v>/.exec(body); v = v2 ? decodeXml(v2[1]) : ""; }
        if (v !== "") { row[ref ? colIdx(ref[1]) : row.length] = v; any = true; }
      }
      if (any) { for (var k = 0; k < row.length; k++) if (row[k] === undefined) row[k] = ""; rows.push(row); }
      if (rows.length > 300000) break;
    }
    return rows;
  }
  function basePrefix(z) {
    var ns = z.names, i;
    for (i = 0; i < ns.length; i++) if (/^xl\/workbook\.xml$/i.test(ns[i])) return "";
    for (i = 0; i < ns.length; i++) if (/\/xl\/workbook\.xml$/i.test(ns[i])) return ns[i].slice(0, ns[i].length - "xl/workbook.xml".length);
    return null;
  }
  /* what is inside the zip: a real xlsb, an ods, or an xml workbook */
  function zipKind(z) {
    var bin = 0, xml = 0, ods = 0, i, n;
    for (i = 0; i < z.names.length; i++) {
      n = z.names[i].toLowerCase();
      if (/(^|\/)xl\/workbook\.bin$/.test(n) || /(^|\/)xl\/worksheets\/[^\/]+\.bin$/.test(n)) bin++;
      if (/(^|\/)xl\/workbook\.xml$/.test(n)) xml++;
      if (n === "content.xml" || n === "mimetype") ods++;
    }
    if (bin) return "xlsb";
    if (xml) return "xlsx";
    if (ods) return "ods";
    return "zip";
  }
  function joinPath(base, tg) {
    var t = String(tg == null ? "" : tg).replace(/^\/+/, "");
    return /^xl\//i.test(t) ? base + t : base + "xl/" + t;
  }
  function readXlsx(buf, z0) {
    var z = z0 || unzip(buf), base = basePrefix(z);
    if (base === null) return Promise.resolve(null); /* xlsb, ods or a zip that is not a workbook */
    var sst = [], pos = [], targets = {};
    return z.get(base + "xl/sharedStrings.xml").then(function (x) {
      if (x) { var re = /<si\b[^>]*>([\s\S]*?)<\/si>/g, m; while ((m = re.exec(x))) sst.push(texts(m[1])); }
      return z.get(base + "xl/_rels/workbook.xml.rels");
    }).then(function (x) {
      if (x) { var re = /<Relationship\b[^>]*>/g, m; while ((m = re.exec(x))) { var id = /\bId="([^"]+)"/.exec(m[0]), tg = /\bTarget="([^"]+)"/.exec(m[0]); if (id && tg) targets[id[1]] = decodeXml(tg[1]); } }
      return z.get(base + "xl/workbook.xml");
    }).then(function (x) {
      var re = /<sheet\b[^>]*>/g, m;
      while (x && (m = re.exec(x))) {
        var nm = /\bname="([^"]*)"/.exec(m[0]), id = /\br:id="([^"]+)"/.exec(m[0]), tg = id && targets[id[1]] ? targets[id[1]] : "";
        pos.push({ name: nm ? decodeXml(nm[1]) : "", path: tg ? joinPath(base, tg) : "" });
      }
      /* whatever worksheet parts really exist, in workbook order */
      var pre = (base + "xl/worksheets/").toLowerCase();
      var loose = z.names.filter(function (k) {
        var lk = k.toLowerCase();
        return lk.indexOf(pre) === 0 && lk.slice(-4) === ".xml" && lk.indexOf("/", pre.length) < 0;
      }).sort();
      if (!pos.length) pos = loose.map(function (k, i) { return { name: "Sheet" + (i + 1), path: k }; });
      pos.forEach(function (s, i) { if ((!s.path || !z.has(s.path)) && loose[i]) s.path = loose[i]; });
      var used = {};
      var out = [], p = Promise.resolve();
      pos.forEach(function (s, i) {
        var path = s.path; if (!path) return;
        p = p.then(function () { return z.get(path); }).then(function (sx) {
          if (sx) { used[z.resolve(path) || path] = 1; out.push({ name: s.name || ("Sheet" + (i + 1)), rows: parseSheet(sx, sst) }); }
        });
      });
      /* any worksheet part nothing pointed at still gets read, so data is never silently dropped */
      return p.then(function () {
        var q = Promise.resolve();
        loose.forEach(function (k) {
          if (used[k]) return;
          q = q.then(function () { return z.get(k); }).then(function (sx) {
            if (sx) out.push({ name: k.split("/").pop().replace(/\.xml$/i, ""), rows: parseSheet(sx, sst) });
          });
        });
        return q.then(function () { return out; });
      });
    });
  }
  function parseCsv(text) {
    var rows = [], row = [], cur = "", q = false, i, c;
    if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
    var delim = (text.split("\n")[0].split(";").length > text.split("\n")[0].split(",").length) ? ";" : ",";
    for (i = 0; i < text.length; i++) {
      c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
      else if (c === '"') q = true;
      else if (c === delim) { row.push(cur); cur = ""; }
      else if (c === "\n") { row.push(cur); if (row.some(function (x) { return x !== ""; })) rows.push(row); row = []; cur = ""; }
      else if (c !== "\r") cur += c;
    }
    row.push(cur); if (row.some(function (x) { return x !== ""; })) rows.push(row);
    return rows;
  }
  var cache = {}, LAST = {};
  function loadSheetJs() {
    return new Promise(function (res, rej) {
      if (window.XLSX) return res(window.XLSX);
      var sc = document.createElement("script"); sc.src = "lib/xlsx.core.min.js?v=1";
      sc.onload = function () { window.XLSX ? res(window.XLSX) : rej(new Error("sheetjs")); };
      sc.onerror = function () { rej(new Error("sheetjs-load")); };
      document.head.appendChild(sc);
    });
  }
  function realRef(X, ws) {
    var minR = 1e9, minC = 1e9, maxR = -1, maxC = -1, k, n = 0;
    for (k in ws) {
      if (k.charAt(0) === "!") continue;
      var c; try { c = X.utils.decode_cell(k); } catch (e) { continue; }
      n++; if (c.r < minR) minR = c.r; if (c.r > maxR) maxR = c.r; if (c.c < minC) minC = c.c; if (c.c > maxC) maxC = c.c;
    }
    return n ? { ref: X.utils.encode_range({ s: { r: minR, c: minC }, e: { r: maxR, c: maxC } }), cells: n } : { ref: "", cells: 0 };
  }
  function viaSheetJs(buf) {
    return loadSheetJs().then(function (X) {
      var wb = X.read(new Uint8Array(buf), { type: "array", cellDates: false, dense: false });
      var out = [], missing = 0;
      (wb.SheetNames || []).forEach(function (nm) {
        var ws = wb.Sheets ? wb.Sheets[nm] : null;
        if (!ws) { missing++; return; }
        var orig = ws["!ref"] || "", fixed = "";
        function conv() {
          var rows = X.utils.sheet_to_json(ws, { header: 1, raw: true, defval: "", blankrows: false });
          return rows.map(function (r) { return r.map(function (v) { return v == null ? "" : v; }); });
        }
        var rows = conv(), cells = -1;
        if (!orig || rows.length === 0) {
        var rr = realRef(X, ws); cells = rr.cells;
        if (rr.cells && (rows.length === 0 || orig !== rr.ref)) {
          var big = rr.ref; ws["!ref"] = big; var rows2 = conv();
          if (rows2.length > rows.length) { rows = rows2; fixed = big; }
        }
        }
        out.push({ name: nm, rows: rows, ref: orig, fixed: fixed, cells: cells });
      });
      if (!out.length) throw new Error(missing ? "no data part for " + missing + " listed sheet(s)" : "no sheets in workbook");
      return out;
    });
  }
  function sniff(buf) {
    var u = new Uint8Array(buf.slice(0, 8));
    if (u[0] === 0x50 && u[1] === 0x4B) return "zip";
    if (u[0] === 0xD0 && u[1] === 0xCF && u[2] === 0x11) return "ole";
    return "text";
  }
  function totalRows(sh) { var n = 0; (sh || []).forEach(function (s) { n += s.rows.length; }); return n; }
  function load(file) {
    var key = file.name + "|" + file.size + "|" + file.lastModified;
    if (cache[key]) return cache[key];
    var low = file.name.toLowerCase(), info = { name: file.name, fmt: "", err: "" };
    LAST[file.name] = info;
    var p = file.arrayBuffer().then(function (buf) {
      var kind = sniff(buf); info.fmt = kind + (/\.[a-z0-9]+$/.test(low) ? " (" + low.split(".").pop() + ")" : "");
      if (kind === "zip") {
        var z = null, zk = "zip";
        try { z = unzip(buf); zk = zipKind(z); } catch (e) {}
        info.kind = zk;
        if (zk === "xlsb" || zk === "ods") {
          return viaSheetJs(buf).then(function (s2) { info.how = zk; return s2; }, function (e) {
            info.how = zk; info.err = String(e && e.message || e); return null;
          });
        }
        var native = null;
        try { native = readXlsx(buf, z); } catch (e) { native = Promise.resolve(null); }
        return native.then(function (sh) {
          if (sh && sh.length) { info.how = "xlsx"; return sh; }
          return viaSheetJs(buf).then(function (s2) { info.how = "sheetjs"; return s2; }, function (e) {
            info.how = "sheetjs"; info.err = String(e && e.message || e); return null;
          });
        });
      }
      if (kind === "ole") { info.kind = "xls"; info.how = "sheetjs"; return viaSheetJs(buf); }
      var head = new TextDecoder("utf-8").decode(new Uint8Array(buf.slice(0, 400))).trim().toLowerCase();
      if (/^<(\?xml|html|!doctype|table|meta)/.test(head)) { info.how = "sheetjs-html"; return viaSheetJs(buf); }
      info.how = "csv";
      return [{ name: "", rows: parseCsv(new TextDecoder("utf-8").decode(new Uint8Array(buf))) }];
    }).then(function (sheets) {
      if (!sheets) return null;
      sheets.forEach(function (s) { s.norm = null; });
      return sheets;
    }).catch(function (e) { info.err = String(e && e.message || e); return null; });
    cache[key] = p;
    return p;
  }
  function search(query, files, shown) {
    var toks = norm(query).trim().split(/\s+/).filter(Boolean);
    if (!toks.length) return Promise.resolve({ groups: [], unread: [] });
    var groups = [], unread = [], p = Promise.resolve();
    files.forEach(function (f) {
      p = p.then(function () { return load(f); }).then(function (sheets) {
        if (!sheets) { unread.push(f.name); return; }
        sheets.forEach(function (s) {
          if (!s.norm) { var hd = (s.rows[0] || []).join(" "); s.norm = s.rows.map(function (r, ri) { return norm((ri ? hd + " " : "") + r.join(" \u0001 ")); }); }
          var hits = [], total = 0, head = s.rows[0] || [];
          for (var i = 1; i < s.rows.length; i++) {
            var t = s.norm[i], ok = true;
            for (var k = 0; k < toks.length; k++) if (t.indexOf(toks[k]) < 0) { ok = false; break; }
            if (!ok) continue;
            total++;
            if (hits.length < (shown || 8)) {
              var cells = [];
              s.rows[i].forEach(function (v, c) {
                if (v === "" || v == null) return;
                var nv = norm(v), hit = toks.some(function (tk) { return nv.indexOf(tk) >= 0; });
                cells.push({ h: head[c] || "", v: String(v), hit: hit });
              });
              hits.push({ row: i + 1, cells: cells });
            }
          }
          if (total) groups.push({ file: f.name, sheet: s.name, total: total, hits: hits });
        });
      });
    });
    return p.then(function () { return { groups: groups, unread: unread }; });
  }
  window.TMS = { norm: norm, search: search, load: load, last: LAST };
})();
