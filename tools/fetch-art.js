#!/usr/bin/env node
/*
 * TirthaKosha — build tool: fetch deity artwork from Wikimedia Commons
 * ---------------------------------------------------------------------
 * For every figure in PICK, this script
 *   1. asks the English Wikipedia API for the article's lead image,
 *   2. asks Wikimedia Commons for that file's licence, author and 720px thumbnail,
 *   3. refuses anything that is not public domain / CC0 / CC BY / CC BY-SA,
 *   4. downloads the thumbnail into  assets/img/art/<slug>.jpg
 *   5. writes  assets/art-data.js  (window.TIRTHA_ART) with the credit line.
 *
 * Usage:
 *   node tools/fetch-art.js            # fetch + write
 *   node tools/fetch-art.js --dry      # print the table only (no downloads)
 *   node tools/fetch-art.js --only=kali,tara
 *
 * The output files are committed so the site itself needs no network access.
 * Attribution (author + licence + link to the Commons file page) is stored per
 * image and shown in the site next to the picture. Re-run the script only when
 * the PICK list changes, and check the licence column before committing.
 */
'use strict';

var fs = require('fs');
var path = require('path');
var https = require('https');

var ROOT = path.resolve(__dirname, '..');
var OUT_DIR = path.join(ROOT, 'assets', 'img', 'art');
var OUT_JS = path.join(ROOT, 'assets', 'art-data.js');
var UA = 'TirthaKosha-site-build/1.0 (static study library; image credits stored alongside files)';

/* record key -> Wikipedia article title.
 * Only well-known, article-backed figures are listed; anything else keeps the
 * generated glyph plate instead of an image. */
var PICK = {
  /* curated study entries (home cards, wheel, study pages) */
  'deity:kali': 'Kali',
  'deity:tara': 'Tara (Mahavidya)',
  'deity:tripurasundari': 'Tripura Sundari',
  'deity:bhuvaneshvari': 'Bhuvaneshvari',
  'deity:chinnamasta': 'Chhinnamasta',
  'deity:bhairavi': 'Bhairavi',
  'deity:dhumavati': 'Dhumavati',
  'deity:bagalamukhi': 'Bagalamukhi',
  'deity:matangi': 'Matangi',
  'deity:kamala': 'Kamalatmika',

  /* Devi forms */
  'deity:lalita': 'Tripura Sundari',
  'deity:durga': 'Durga',
  'deity:sarasvati': 'Saraswati',
  'deity:lakshmi': 'Lakshmi',
  'deity:annapurna': 'Annapurna (goddess)',
  'deity:chandi': 'Chandi',
  'deity:bhadrakali': 'Bhadrakali',
  'deity:kamakhya': 'Kamakhya Temple',
  'deity:jvalamukhi': 'Jwalamukhi',
  'deity:mariamman': 'Mariamman',
  'deity:sitala': 'Sheetala',
  'deity:manasa-devi': 'Manasa',
  'deity:yellamma-renuka': 'Renuka',
  'deity:pratyangira': 'Pratyangira',
  'deity:ashtalakshmi': 'Ashtalakshmi',
  'deity:mahishasuramardini': 'Mahishasuramardini',

  /* Shiva family */
  'deity:shiva': 'Shiva',
  'deity:bhairava': 'Bhairava',
  'deity:shiva-form-nataraja': 'Nataraja',
  'deity:shiva-form-dakshinamurti': 'Dakshinamurthy',
  'deity:shiva-form-ardhanarishvara': 'Ardhanarishvara',
  'deity:shiva-form-harihara': 'Harihara',
  'deity:shiva-form-mahakala': 'Mahakala',
  'deity:skanda': 'Kartikeya',
  'deity:shiva-form-lingodbhava': 'Lingodbhava',
  'deity:sharabha': 'Sharabha',

  /* Ganapati */
  'deity:ganapati': 'Ganesha',
  'deity:ganapati-dvija': 'Dvija Ganapati',
  'deity:ganapati-dhundhi': 'Dhundhi Ganapati',

  /* Vaishnava */
  'deity:vishnu': 'Vishnu',
  'deity:avatar-matsya': 'Matsya',
  'deity:avatar-kurma': 'Kurma',
  'deity:avatar-varaha': 'Varaha',
  'deity:avatar-narasimha': 'Narasimha',
  'deity:avatar-vamana': 'Vamana',
  'deity:avatar-parashurama': 'Parashurama',
  'deity:avatar-rama': 'Rama',
  'deity:avatar-krishna': 'Krishna',
  'deity:avatar-kalki': 'Kalki',
  'deity:avatar-balarama': 'Balarama',
  'deity:hanuman': 'Hanuman',

  /* Devas, grahas and guardians */
  'deity:surya': 'Surya',
  'deity:graha-chandra': 'Chandra',
  'deity:graha-mangala': 'Mangala',
  'deity:graha-budha': 'Budha',
  'deity:graha-brihaspati': 'Brihaspati',
  'deity:graha-shukra': 'Shukra',
  'deity:graha-shani': 'Shani',
  'deity:graha-rahu': 'Rahu',
  'deity:graha-ketu': 'Ketu (mythology)',
  'deity:dattatreya': 'Dattatreya',
  'deity:ayyappa': 'Ayyappan',
  'deity:khandoba': 'Khandoba',
  'deity:garuda': 'Garuda',
  'deity:kubera': 'Kubera',
  'deity:brahma': 'Brahma',
  'deity:indra': 'Indra',
  'deity:agni': 'Agni',
  'deity:vayu': 'Vayu',
  'deity:varuna': 'Varuna',
  'deity:yama': 'Yama',
  /* roster figures with their own articles */
  'deity:matrika-varahi': 'Varahi',
  'deity:ashta-lakshmi-4-gaja-lakshmi': 'Gaja Lakshmi',
  'deity:navadurga-kalaratri': 'Kalaratri',
  'deity:navadurga-shailaputri': 'Shailaputri',
  'deity:navadurga-brahmacharini': 'Brahmacharini',
  'deity:navadurga-chandraghanta': 'Chandraghanta',
  'deity:navadurga-kushmanda': 'Kushmanda',
  'deity:navadurga-skandamata': 'Skandamata',
  'deity:navadurga-katyayani': 'Katyayani',
  'deity:navadurga-mahagauri': 'Mahagauri',
  'deity:navadurga-siddhidatri': 'Siddhidatri'
};

var LICENSE_OK = /^(public domain|pd|cc0|cc[ -]?by(-sa)?[ -]?\d?(\.\d)?|cc[ -]?by(-sa)?)$/i;

function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

/* GET JSON with polite back-off: honours Retry-After on 429/503 and retries. */
async function getJSON(url) {
  for (var attempt = 0; attempt < 8; attempt++) {
    var res = await new Promise(function (resolve, reject) {
      var req = https.get(url, { headers: { 'User-Agent': UA, 'Accept': 'application/json' } }, function (r) {
        if (r.statusCode >= 300 && r.statusCode < 400 && r.headers.location) { r.resume(); return resolve({ redirect: r.headers.location }); }
        var chunks = [];
        r.on('data', function (c) { chunks.push(c); });
        r.on('end', function () { resolve({ status: r.statusCode, text: Buffer.concat(chunks).toString('utf8'), retryAfter: r.headers['retry-after'] }); });
      });
      req.on('error', reject);
      req.setTimeout(40000, function () { req.destroy(new Error('timeout ' + url)); });
    });
    if (res.redirect) return getJSON(res.redirect);
    if (res.status === 429 || res.status === 503) {
      var wait = Math.max(3, parseInt(res.retryAfter, 10) || 0) + 1 + attempt * 2;
      console.log('  (rate limited, waiting ' + wait + 's…)');
      await sleep(wait * 1000);
      continue;
    }
    if (res.status !== 200) throw new Error('HTTP ' + res.status + ' for ' + url);
    return JSON.parse(res.text);
  }
  throw new Error('still rate limited: ' + url);
}

/* Download with polite back-off on 429/503 (upload.wikimedia.org rate-limits bursts). */
async function download(url, dest) {
  for (var attempt = 0; attempt < 9; attempt++) {
    var res = await new Promise(function (resolve, reject) {
      var req = https.get(url, { headers: { 'User-Agent': UA } }, function (r) {
        if (r.statusCode >= 300 && r.statusCode < 400 && r.headers.location) { r.resume(); return resolve({ redirect: r.headers.location }); }
        if (r.statusCode !== 200) { r.resume(); return resolve({ status: r.statusCode, retryAfter: r.headers['retry-after'] }); }
        var chunks = [];
        r.on('data', function (c) { chunks.push(c); });
        r.on('end', function () { resolve({ status: 200, buf: Buffer.concat(chunks) }); });
      });
      req.on('error', reject);
      req.setTimeout(60000, function () { req.destroy(new Error('timeout ' + url)); });
    });
    if (res.redirect) return download(res.redirect, dest);
    if (res.status === 429 || res.status === 503) {
      var wait = Math.max(5, parseInt(res.retryAfter, 10) || 0) + 2 + attempt * 3;
      console.log('  (download rate limited, waiting ' + wait + 's…)');
      await sleep(wait * 1000);
      continue;
    }
    if (res.status !== 200) throw new Error('HTTP ' + res.status + ' for ' + url);
    fs.writeFileSync(dest, res.buf);
    return res.buf.length;
  }
  throw new Error('still rate limited: ' + url);
}

function stripHTML(s) {
  return String(s || '').replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
}

/* Commons artist fields are free text: HTML leftovers, duplicated "Unknown author",
   image URLs and "derivative work" notes all occur. Tidy them for the credit line. */
function cleanArtist(raw) {
  var s = stripHTML(raw).replace(/\s*\(\s*talk\s*\)/gi, '').replace(/\s+([,;:])/g, '$1').replace(/\s+/g, ' ').trim();
  if (!s) return 'Unknown author';
  var words = s.split(' ');
  if (words.length % 2 === 0) {
    var half = words.length / 2;
    if (words.slice(0, half).join(' ') === words.slice(half).join(' ')) s = words.slice(0, half).join(' ');
  }
  var m = /^(?:Image:\s*)?https?:\/\/([^\/\s,]+)/i.exec(s);
  if (m) {
    var host = m[1].toLowerCase().replace(/^www\./, '');
    if (/(^|\.)lacma\.org$/.test(host)) return 'Los Angeles County Museum of Art (LACMA)';
    if (/(^|\.)clevelandart\.org$/.test(host)) return 'Cleveland Museum of Art';
    return host;
  }
  var d = /derivative work:\s*(.+)$/i.exec(s);
  if (d) {
    var cand = d[1].replace(/^[A-Za-z0-9_ -]+\.(?:jpg|jpeg|png)\s*:\s*/i, '').trim();
    var ph = /photographed by (?:the )?([A-Za-z0-9 ]+)/i.exec(s);
    if (/…$/.test(cand) && ph) s = ph[1].trim();
    else if (/…$/.test(cand)) s = 'Unknown author';
    else s = cand;
  }
  if (/name illegible/i.test(s) && /signed/i.test(s)) s = 'Unknown artist (signature illegible)';
  if (s.length > 90) s = s.slice(0, 87).trim() + '…';
  return s;
}

function slugFor(key) { return key.replace(':', '-').replace(/[^a-z0-9-]/gi, '').toLowerCase(); }

/* entries: [{key, title}]  ->  array of results (same order) */
async function lookupBatch(entries) {
  var out = entries.map(function (e) { return { key: e.key, title: e.title }; });
  if (!entries.length) return out;
  var u1 = 'https://en.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&redirects=1&prop=pageimages&piprop=name&titles=' +
    encodeURIComponent(entries.map(function (e) { return e.title; }).join('|'));
  var j1 = await getJSON(u1);
  var q1 = j1.query || {};
  var toNormal = {}, toFinal = {};
  (q1.normalized || []).forEach(function (n) { toNormal[n.from] = n.to; });
  (q1.redirects || []).forEach(function (n) { toFinal[n.from] = n.to; });
  var byTitle = {};
  (q1.pages || []).forEach(function (p) { byTitle[p.title] = p; });
  function resolveTitle(t) { var n = toNormal[t] || t; return toFinal[n] || n; }
  out.forEach(function (r) {
    var p = byTitle[resolveTitle(r.title)];
    if (!p) { r.skip = 'article not found'; return; }
    r.article = p.title;
    if (!p.pageimage) { r.skip = 'no lead image on Wikipedia'; return; }
    r.file = p.pageimage;
  });

  /* Commons metadata in batches of 40 files */
  var need = out.filter(function (r) { return r.file; });
  for (var i = 0; i < need.length; i += 40) {
    var chunk = need.slice(i, i + 40);
    var u2 = 'https://commons.wikimedia.org/w/api.php?action=query&format=json&formatversion=2&prop=imageinfo&iiprop=url|size|mime|extmetadata&iiurlwidth=720&titles=' +
      encodeURIComponent(chunk.map(function (r) { return 'File:' + r.file; }).join('|'));
    var j2 = await getJSON(u2);
    var pages = (j2.query && j2.query.pages) || [];
    var norm = {};
    ((j2.query && j2.query.normalized) || []).forEach(function (n) { norm[n.from] = n.to; });
    var byFile = {};
    pages.forEach(function (p) { byFile[p.title] = p; });
    chunk.forEach(function (r) {
      var want = 'File:' + r.file;
      var p = byFile[want] || byFile[norm[want]] || byFile[(norm[want] || want).replace(/_/g, ' ')];
      var ii = p && p.imageinfo && p.imageinfo[0];
      if (!ii) { r.skip = 'not on Commons (' + r.file + ')'; return; }
      var em = ii.extmetadata || {};
      var val = function (k) { return em[k] ? stripHTML(em[k].value) : ''; };
      r.thumb = ii.thumburl; r.width = ii.width; r.height = ii.height; r.mime = ii.mime;
      r.tw = ii.thumbwidth || 720; r.th = ii.thumbheight || Math.round(720 * (ii.height / ii.width));
      r.page = ii.descriptionurl; r.lic = val('LicenseShortName') || val('License'); r.licUrl = val('LicenseUrl');
      r.artist = cleanArtist(val('Artist') || val('Credit') || 'Unknown author');
      r.ok = LICENSE_OK.test(r.lic || '');
    });
    await sleep(600);
  }
  return out;
}

(async function main() {
  var args = process.argv.slice(2);
  var dry = args.indexOf('--dry') !== -1;
  var onlyArg = args.filter(function (a) { return a.indexOf('--only=') === 0; })[0];
  var only = onlyArg ? onlyArg.slice(7).split(',').map(function (s) { return s.trim(); }).filter(Boolean) : null;

  var keys = Object.keys(PICK).filter(function (k) { return !only || only.indexOf(k) !== -1 || only.indexOf(k.split(':')[1]) !== -1; });
  var results = [];
  for (var off = 0; off < keys.length; off += 35) {
    var batch = keys.slice(off, off + 35).map(function (k) { return { key: k, title: PICK[k] }; });
    try {
      var got = await lookupBatch(batch);
      got.forEach(function (r) {
        results.push(r);
        console.log((r.ok === false ? 'LICENSE? ' : r.skip ? 'skip     ' : 'ok       ') + r.key + '  ->  ' + (r.file || r.skip) + (r.lic ? '  [' + r.lic + ']  ' + r.artist : ''));
      });
    } catch (e) {
      batch.forEach(function (e2) { results.push({ key: e2.key, title: e2.title, skip: 'error: ' + e.message }); });
      console.log('ERROR    batch ' + off + '  ' + e.message);
    }
    await sleep(700);
  }
  if (dry) { console.log('\n--dry: ' + results.filter(function (r) { return r.ok; }).length + ' usable of ' + keys.length); return; }

  fs.mkdirSync(OUT_DIR, { recursive: true });
  var out = {};
  var reused = {};
  if (only && fs.existsSync(OUT_JS)) {
    try { var prev = fs.readFileSync(OUT_JS, 'utf8'); var win = {}; new Function('window', prev)(win); if (win.TIRTHA_ART && win.TIRTHA_ART.art) { out = win.TIRTHA_ART.art; results.forEach(function (r) { delete out[r.key]; }); } } catch (e) {}
  }
  var total = 0;
  for (var n = 0; n < results.length; n++) {
    var x = results[n];
    if (!x.ok || !x.thumb) continue;
    if (reused[x.file]) { out[x.key] = reused[x.file]; console.log('same artwork reused -> ' + x.key); continue; }
    var extMatch = String(x.thumb).split('?')[0].match(/\.(jpe?g|png|webp)$/i);
    if (!extMatch) { console.log('skip format ' + x.key + ' ' + x.mime + ' ' + x.thumb); continue; }
    var ext = '.' + extMatch[1].toLowerCase().replace('jpeg', 'jpg');
    var slug = slugFor(x.key);
    var rel = 'assets/img/art/' + slug + ext;
    try {
      var bytes = await download(x.thumb, path.join(OUT_DIR, slug + ext));
      total += bytes;
      out[x.key] = {
        src: rel,
        w: x.tw,
        h: x.th,
        article: x.article,
        file: x.file,
        page: x.page,
        artist: x.artist,
        license: x.lic,
        licenseUrl: x.licUrl || ''
      };
      reused[x.file] = out[x.key];
      console.log('saved ' + rel + ' (' + Math.round(bytes / 1024) + ' KB)');
    } catch (e) {
      console.log('download failed ' + x.key + ': ' + e.message);
    }
    await sleep(120);
  }

  var banner = '/* Generated by tools/fetch-art.js — artwork from Wikimedia Commons.\n' +
    ' * Each entry keeps its author + licence; the site shows the credit next to the image.\n' +
    ' * Re-run the tool to refresh; do not edit by hand. */\n';
  fs.writeFileSync(OUT_JS, banner + 'window.TIRTHA_ART = ' + JSON.stringify({ source: 'Wikimedia Commons', art: out }, null, 1) + ';\n');
  console.log('\nwrote ' + Object.keys(out).length + ' images, ' + Math.round(total / 1024) + ' KB total -> ' + path.relative(ROOT, OUT_JS));
})();
