/* Devi Knowledge Portal — app v2 */
(function () {
  'use strict';

  var DATA = window.DEVI_DATA || { entries: [], more: {}, library: [] };
  var entries = DATA.entries.slice().sort(function (a, b) { return a.order - b.order; });
  var more = DATA.more || {};
  var byId = {};
  entries.forEach(function (e) { byId[e.id] = e; });
  var MAHAS = entries.filter(function (e) { return e.cat === 'mahavidya'; });

  var SAVED_KEY = 'dkp-saved-v1';
  var LANG_KEY = 'dkp-lang-v1';

  /* ---------------------------------------------------------------- i18n core
     Language packs live in assets/i18n.js (interface strings) and
     assets/i18n-*.js (study content). Anything missing falls back to English. */
  var I18N = window.DEVI_I18N || { languages: [], strings: {}, content: {} };
  var LANGS = (I18N.languages && I18N.languages.length)
    ? I18N.languages
    : [{ code: 'en', native: 'English', english: 'English', short: 'EN', htmlLang: 'en' }];
  var DEFAULT_LANG = 'en';

  function langInfo(code) {
    for (var i = 0; i < LANGS.length; i++) if (LANGS[i].code === code) return LANGS[i];
    return LANGS[0];
  }
  function isLang(code) { return LANGS.some(function (l) { return l.code === code; }); }
  function savedLang() {
    try { var v = localStorage.getItem(LANG_KEY); return v && isLang(v) ? v : null; } catch (e) { return null; }
  }
  /* Saved choice first, otherwise the browser's preferred language (hi* → Hindi) */
  function detectLang() {
    var saved = savedLang();
    if (saved) return saved;
    var prefs = (navigator.languages && navigator.languages.length) ? navigator.languages : [navigator.language || ''];
    for (var i = 0; i < prefs.length; i++) {
      var p = String(prefs[i] || '').toLowerCase();
      if (!p) continue;
      if (p.indexOf('hi') === 0) return isLang('hi') ? 'hi' : DEFAULT_LANG;
      if (p.indexOf('en') === 0) return DEFAULT_LANG;
    }
    return DEFAULT_LANG;
  }
  var lang = detectLang();
  /* true once a language has been chosen (or skipped) on this device */
  var langChosen = !!savedLang();

  function tr(code, key, vars) {
    var packs = I18N.strings || {};
    var s = packs[code] && packs[code][key];
    if (s == null) s = packs[DEFAULT_LANG] && packs[DEFAULT_LANG][key];
    if (s == null) return key;
    if (vars) s = s.replace(/\{(\w+)\}/g, function (m, k) { return vars[k] != null ? vars[k] : m; });
    return s;
  }
  /* t(key[, vars]) — interface string in the active language */
  function t(key, vars) { return tr(lang, key, vars); }

  var ENTRY_TEXT_FIELDS = ['subtitle', 'intro', 'overview', 'benefits', 'practice', 'safety', 'note'];
  function contentPack() { return (I18N.content && I18N.content[lang]) || {}; }
  /* Entry with its study text overlaid by the active language pack.
     Names, Devanāgarī, book/stotra titles and links stay in the source data. */
  function locEntry(e) {
    var pack = contentPack().entries;
    var o = pack && pack[e.id];
    if (!o) return e;
    var out = {};
    for (var k in e) out[k] = e[k];
    ENTRY_TEXT_FIELDS.forEach(function (k) { if (o[k] != null) out[k] = o[k]; });
    return out;
  }
  function locLibrary() {
    var base = DATA.library || [];
    var over = contentPack().library;
    return base.map(function (l, i) {
      var o = over && over[i];
      return o ? { t: o.t || l.t, d: o.d || l.d, u: l.u } : l;
    });
  }
  function mergeInto(base, over) {
    if (!over) return base;
    var out = {}, k;
    for (k in base) out[k] = base[k];
    for (k in over) {
      if (over[k] && typeof over[k] === 'object' && !Array.isArray(over[k]) && base[k] && typeof base[k] === 'object') out[k] = mergeInto(base[k], over[k]);
      else if (over[k] != null) out[k] = over[k];
    }
    return out;
  }

  /* Per-entry accent colours used by cards, wheel nodes and detail pages */
  var ACCENTS = {
    'kali': '#8e9bf2',
    'tara': '#7fc4e8',
    'tripurasundari': '#f08fb8',
    'bhuvaneshwari': '#8fd9c4',
    'chinnamasta': '#f29a7a',
    'bhairavi': '#e8b35c',
    'dhumavati': '#a9a3c4',
    'bagalamukhi': '#f2d06b',
    'matangi': '#a6d98a',
    'kamala': '#f5b98a',
    'mangala-chandika': '#e08fa8'
  };
  function accentFor(e) {
    if (!e) return '#e8b35c';
    return ACCENTS[e.id] || (e.cat === 'stotra' ? '#e08fa8' : '#e8b35c');
  }

  var state = {
    lang: lang,
    filter: 'all',
    query: '',
    saved: loadSaved(),
    detailId: null,
    tab: 'overview',
    wheelId: MAHAS.length ? MAHAS[0].id : null,
    wheelRot: 0,
    searchSel: 0,
    searchItems: []
  };

  /* ---------------------------------------------------------------- helpers */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function norm(s) {
    return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }
  /* First Devanagari grapheme cluster (consonant + its vowel signs) */
  function firstCluster(s) {
    var a = Array.from(String(s || ''));
    if (!a.length) return '';
    var out = a[0];
    for (var i = 1; i < a.length; i++) {
      var c = a[i].codePointAt(0);
      if ((c >= 0x093e && c <= 0x094d) || c === 0x0902 || c === 0x0903 || (c >= 0x0951 && c <= 0x0954)) out += a[i];
      else break;
    }
    return out;
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  /* terminate a fragment as a sentence, using the active language's full stop */
  function sentence(s) {
    s = String(s == null ? '' : s).trim();
    if (/[.!?।॥]$/.test(s)) return s;
    return s + (lang === 'hi' ? '।' : '.');
  }

  var REDUCED = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  function motionOff() {
    return REDUCED || document.documentElement.classList.contains('no-motion');
  }

  function loadSaved() {
    try {
      var raw = localStorage.getItem(SAVED_KEY);
      var arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr.filter(function (id) { return !!byId[id]; }) : [];
    } catch (e) { return []; }
  }
  function persistSaved() {
    try { localStorage.setItem(SAVED_KEY, JSON.stringify(state.saved)); } catch (e) {}
  }
  function isSaved(id) { return state.saved.indexOf(id) !== -1; }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(function () { return true; }).catch(function () { return legacyCopy(text); });
    }
    return Promise.resolve(legacyCopy(text));
  }
  function legacyCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }

  var toastTimer = null;
  function showToast(msg) {
    var el = $('#toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2400);
  }
  function flash(el, msg, ok) {
    if (!el) return;
    el.textContent = msg;
    el.style.color = ok === false ? 'var(--red)' : '';
    clearTimeout(el._t);
    el._t = setTimeout(function () { el.textContent = ''; }, 2600);
  }

  var ICON = {
    arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    bookmark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="M7 4h10v16l-5-3.6L7 20z"/></svg>',
    bookmarkOn: '<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="M7 4h10v16l-5-3.6L7 20z"/></svg>',
    ext: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 16 16 8M9 8h7v7"/></svg>',
    copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a1 1 0 0 1 1-1h10"/></svg>',
    chevL: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 6l-6 6 6 6"/></svg>',
    chevR: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 6l6 6-6 6"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.6 4.6L19 7.5"/></svg>'
  };

  /* ---------------------------------------------------------------- mandala */
  function mandalaSVG() {
    var s = '<svg viewBox="0 0 400 400" fill="none" stroke="currentColor" aria-hidden="true">';
    s += '<g class="spin-slow">';
    s += '<circle cx="200" cy="200" r="196" stroke-width="1" opacity=".5"/>';
    s += '<circle cx="200" cy="200" r="186" stroke-width="1.6" opacity=".4" stroke-dasharray="1 8" stroke-linecap="round"/>';
    var p = '', i, a;
    for (i = 0; i < 24; i++) {
      a = i * 15;
      p += '<path d="M200 174 C 186 138, 187 106, 200 84 C 213 106, 214 138, 200 174 Z" transform="rotate(' + a + ' 200 200)"/>';
    }
    s += '<g stroke-width="1" opacity=".5">' + p + '</g>';
    s += '</g><g class="spin-rev">';
    p = '';
    for (i = 0; i < 16; i++) {
      a = i * 22.5 + 11.25;
      p += '<path d="M200 188 C 189 162, 190 140, 200 124 C 210 140, 211 162, 200 188 Z" transform="rotate(' + a + ' 200 200)"/>';
    }
    s += '<g stroke-width="1" opacity=".65">' + p + '</g>';
    s += '<circle cx="200" cy="200" r="132" stroke-width="1.4" opacity=".5" stroke-dasharray="2 9" stroke-linecap="round"/>';
    s += '</g>';
    s += '<g class="pulse-ring">';
    s += '<circle cx="200" cy="200" r="112" stroke-width="1" opacity=".55"/>';
    s += '<circle cx="200" cy="200" r="104" stroke-width="2.4" opacity=".28"/>';
    s += '</g>';
    s += '<g stroke-width="1.2" opacity=".9"><path d="M200 74 L 310 272 L 90 272 Z"/><path d="M200 326 L 310 128 L 90 128 Z"/></g>';
    s += '<circle cx="200" cy="200" r="76" stroke-width="1" opacity=".45"/>';
    s += '<g stroke-width="1" opacity=".7"><path d="M200 108 L 280 240 L 120 240 Z"/><path d="M200 292 L 280 160 L 120 160 Z"/></g>';
    s += '<circle cx="200" cy="200" r="38" stroke-width="1" opacity=".6"/>';
    s += '<circle cx="200" cy="200" r="5" fill="currentColor" stroke="none"/>';
    s += '</svg>';
    return s;
  }

  /* ---------------------------------------------------------------- stats */
  function computeStats() {
    var books = 0, stotras = 0, mahas = 0;
    entries.forEach(function (e) {
      books += e.books.length;
      stotras += e.stotras.length + (more[e.id] || []).length;
      if (e.cat === 'mahavidya') mahas += 1;
    });
    return { mahas: mahas, entries: entries.length, books: books, stotras: stotras };
  }
  function setCount(key, v) { var el = $('[data-count="' + key + '"]'); if (el) el.textContent = v; }

  /* ---------------------------------------------------------------- chrome */
  var searchOpenLabel = null;

  function initChrome() {
    var mandala = $('#heroMandala');
    if (mandala) mandala.innerHTML = mandalaSVG();
    var yearEl = $('#footerYear');
    if (yearEl) yearEl.textContent = new Date().getFullYear();

    // stats (final values; the hero animates them up from zero)
    var st = computeStats();
    ['mahas', 'entries', 'books', 'stotras'].forEach(function (k) {
      var el = $('[data-stat="' + k + '"]');
      if (el) {
        el.textContent = st[k];
        el.setAttribute('data-count-to', st[k]);
      }
    });

    // filter counts
    setCount('all', entries.length);
    setCount('mahavidya', entries.filter(function (e) { return e.cat === 'mahavidya'; }).length);
    setCount('stotra', entries.filter(function (e) { return e.cat === 'stotra'; }).length);

    // library links
    renderLibraryLinks();

    // search shortcut hint
    var kbd = $('#searchKbd');
    if (kbd) {
      var isMac = /Mac|iPhone|iPad|iPod/i.test((navigator.platform || '') + ' ' + (navigator.userAgent || ''));
      kbd.textContent = isMac ? '⌘K' : 'Ctrl K';
    }
    var openBtn = $('#searchOpen');
    if (openBtn) searchOpenLabel = $('span', openBtn);

    updateSavedUI();
  }

  function renderLibraryLinks() {
    var lib = $('#libraryLinks');
    if (!lib) return;
    lib.innerHTML = locLibrary().map(function (l) {
      return '<a href="' + esc(l.u) + '" target="_blank" rel="noopener">' + esc(l.t) + ' <span aria-hidden="true">↗</span></a>';
    }).join('');
  }

  /* The study-question prompts stay in English so AI assistants and teachers
     get consistent topic and source names. */
  function defaultPrompt() { return tr(DEFAULT_LANG, 'ask.prompt'); }
  function syncHomePrompt() {
    var p = $('#prompt');
    if (!p) return;
    var d = defaultPrompt();
    // untouched boxes follow the language; anything typed by the visitor is left alone
    if (p._dkpDefault == null) p._dkpDefault = p.value;
    if (!p.value.trim() || p.value === p._dkpDefault || p.value === d) p.value = d;
    p._dkpDefault = d;
  }

  function updateSearchLabel() {
    if (!searchOpenLabel) return;
    searchOpenLabel.textContent = state.query ? t('search.change', { q: state.query }) : t('search.placeholder');
  }

  function updateSavedUI() {
    setCount('saved', state.saved.length);
    var badge = $('#savedNavCount');
    if (badge) {
      badge.textContent = state.saved.length;
      badge.hidden = state.saved.length === 0;
    }
    $$('[data-save]').forEach(function (b) {
      var on = isSaved(b.getAttribute('data-save'));
      var wide = b.classList.contains('btn');
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.innerHTML = wide
        ? (on ? ICON.bookmarkOn + ' ' + esc(t('save.savedLong')) : ICON.bookmark + ' ' + esc(t('save.long')))
        : (on ? ICON.bookmarkOn : ICON.bookmark);
      if (!wide) b.title = t(on ? 'save.titleRemove' : 'save.titleSave');
      b.setAttribute('aria-label', t(on ? 'save.ariaRemove' : 'save.ariaSave', { name: b.getAttribute('data-name') || 'entry' }));
    });
  }

  /* ---------------------------------------------------------------- search index */
  /* Search index: source data (English + IAST + Devanāgarī) plus the study text
     of the active language, so a query in either language finds the entry. */
  function searchText(e) {
    if (e._hay && e._hayLang === lang) return e._hay;
    var le = locEntry(e);
    var parts = [e.name, e.native, e.subtitle, e.intro, e.safety, e.note].concat(e.aliases || [], e.overview || [], e.benefits || [], e.practice || []);
    parts.push(le.subtitle, le.intro, le.safety, le.note);
    parts = parts.concat(le.overview || [], le.benefits || [], le.practice || []);
    e.books.forEach(function (b) { parts.push(b[0], b[1], b[2], b[4]); });
    e.stotras.forEach(function (s) { parts.push(s[0], s[1]); });
    (more[e.id] || []).forEach(function (m) { parts.push(m.t, m.d); });
    e._hay = norm(parts.filter(Boolean).join(' \n '));
    e._hayLang = lang;
    return e._hay;
  }
  function matchesQuery(e, q) {
    if (!q) return true;
    var words = norm(q).split(/\s+/).filter(Boolean);
    var hay = searchText(e);
    return words.every(function (w) { return hay.indexOf(w) !== -1; });
  }

  function filteredEntries() {
    return entries.filter(function (e) {
      if (state.filter === 'saved' && !isSaved(e.id)) return false;
      if (state.filter === 'mahavidya' || state.filter === 'stotra') { if (e.cat !== state.filter) return false; }
      return matchesQuery(e, state.query);
    });
  }

  /* ---------------------------------------------------------------- wheel */
  var wheelStage = null, wheelRing = null, wheelPanel = null, wheelGlyph = null;

  function wheelNodeRadius() {
    var w = wheelStage ? wheelStage.clientWidth : 0;
    if (!w) w = 520;
    return Math.round(w * 0.386);
  }
  function layoutWheelNodes() {
    if (!wheelStage || !wheelRing) return;
    var R = wheelNodeRadius();
    $$('.wheel-node', wheelRing).forEach(function (node, i) {
      var a = (-90 + i * 36) * Math.PI / 180;
      node.style.setProperty('--nx', (Math.cos(a) * R).toFixed(1) + 'px');
      node.style.setProperty('--ny', (Math.sin(a) * R).toFixed(1) + 'px');
    });
  }
  function initWheel() {
    wheelStage = $('#wheelStage');
    wheelRing = $('#wheelRing');
    wheelPanel = $('#wheelPanel');
    wheelGlyph = $('#wheelCenterGlyph');
    if (!wheelRing || !wheelPanel || !MAHAS.length) return;

    // decorative ticks
    var ticks = $('#wheelTicks');
    if (ticks) {
      var html = '', i, a, r1, r2, x1, y1, x2, y2;
      for (i = 0; i < 60; i++) {
        a = i * 6 * Math.PI / 180;
        r1 = 258; r2 = (i % 5 === 0) ? 246 : 253;
        x1 = 280 + Math.cos(a) * r1; y1 = 280 + Math.sin(a) * r1;
        x2 = 280 + Math.cos(a) * r2; y2 = 280 + Math.sin(a) * r2;
        html += '<line x1="' + x1.toFixed(1) + '" y1="' + y1.toFixed(1) + '" x2="' + x2.toFixed(1) + '" y2="' + y2.toFixed(1) + '"' + (i % 5 === 0 ? '' : ' opacity=".45"') + '/>';
      }
      ticks.innerHTML = html;
    }

    // nodes
    wheelRing.innerHTML = MAHAS.map(function (e) {
      return '<button class="wheel-node" type="button" role="option" data-wheel-id="' + esc(e.id) + '" aria-selected="false" ' +
        'aria-label="' + esc(e.name) + ' — ' + esc(locEntry(e).subtitle) + '" style="--node-accent:' + accentFor(e) + '">' +
        '<span class="wheel-node-inner">' +
          '<span class="wn-glyph" lang="sa">' + esc(firstCluster(e.native)) + '</span>' +
          '<span class="wn-name">' + esc(e.name.split(/\s*\/\s*/)[0]) + '</span>' +
        '</span></button>';
    }).join('');

    layoutWheelNodes();
    selectWheel(state.wheelId, { silent: true });
    renderWheelPanel(byId[state.wheelId]);
  }

  function selectWheel(id, opts) {
    opts = opts || {};
    var k = -1;
    MAHAS.forEach(function (m, i) { if (m.id === id) k = i; });
    if (k === -1) { k = 0; id = MAHAS[0].id; }
    state.wheelId = id;

    // shortest rotation to bring node k to the top
    var base = -k * 36;
    var cur = state.wheelRot || 0;
    var diff = (((base - cur) % 360) + 540) % 360 - 180;
    state.wheelRot = cur + diff;

    var e = byId[id];
    var accent = accentFor(e);
    if (wheelStage) {
      wheelStage.style.setProperty('--ring-rot', state.wheelRot + 'deg');
      wheelStage.style.setProperty('--accent', accent);
    }
    if (wheelRing) {
      $$('.wheel-node', wheelRing).forEach(function (n) {
        var on = n.getAttribute('data-wheel-id') === id;
        n.classList.toggle('is-active', on);
        n.setAttribute('aria-selected', on ? 'true' : 'false');
      });
    }
    if (wheelGlyph) {
      var cluster = firstCluster(e.native);
      var swap = wheelGlyph.textContent !== cluster && !motionOff();
      wheelGlyph.textContent = cluster;
      wheelGlyph.style.fontSize = cluster.length > 2 ? '38px' : '';
      if (swap) {
        wheelGlyph.classList.remove('swap');
        void wheelGlyph.offsetWidth;
        wheelGlyph.classList.add('swap');
      }
    }
    if (!opts.silent) renderWheelPanel(e);
  }

  function wheelPanelHTML(e) {
    var accent = accentFor(e);
    var le = locEntry(e);
    var extra = (more[e.id] || []).length;
    var code = e.native;
    var codeLen = Array.from(code).length;
    var glyphSize = codeLen > 7 ? 'clamp(26px, 3vw, 38px)' : (codeLen > 4 ? 'clamp(34px, 4vw, 50px)' : '');
    var on = isSaved(e.id);
    return '<div class="wp-inner" style="--accent:' + accent + '">' +
      '<p class="wp-order">' + t('wheel.order', { n: '<b>' + pad2(e.order) + '</b>', total: pad2(MAHAS.length) }) + '</p>' +
      '<div class="wp-glyph" lang="sa" aria-hidden="true"' + (glyphSize ? ' style="font-size:' + glyphSize + '"' : '') + '>' + esc(code) + '</div>' +
      '<h3 class="wp-name">' + esc(e.name) + '</h3>' +
      '<p class="wp-native" lang="sa">' + esc(e.native) + '</p>' +
      '<p class="wp-sub">' + esc(sentence(le.subtitle)) + '</p>' +
      '<div class="wp-stats">' +
        '<span class="chip"><b>' + e.books.length + '</b> ' + t('chip.books') + '</span>' +
        '<span class="chip"><b>' + (e.stotras.length + extra) + '</b> ' + t('chip.textLinks') + '</span>' +
        '<span class="chip"><b>' + (e.original.length + e.english.length) + '</b> ' + t('chip.sourceLinks') + '</span>' +
      '</div>' +
      '<div class="wp-actions">' +
        '<a class="btn btn-gold" href="#/' + esc(e.id) + '">' + t('wheel.openStudy') + ' ' + ICON.arrow + '</a>' +
        '<button class="btn" type="button" data-save="' + esc(e.id) + '" data-name="' + esc(e.name) + '" aria-pressed="' + on + '">' + (on ? ICON.bookmarkOn + ' ' + esc(t('save.saved')) : ICON.bookmark + ' ' + esc(t('save.save'))) + '</button>' +
      '</div>' +
      '<div class="wp-nav">' +
        '<button class="wp-nav-btn" type="button" data-wheel-step="-1" aria-label="' + esc(t('wheel.prev')) + '">' + ICON.chevL + '</button>' +
        '<button class="wp-nav-btn" type="button" data-wheel-step="1" aria-label="' + esc(t('wheel.next')) + '">' + ICON.chevR + '</button>' +
        '<span class="wp-nav-hint">' + esc(t('wheel.hint')) + '</span>' +
      '</div>' +
      '<div class="wheel-dots" role="group" aria-label="' + esc(t('wheel.dotsAria')) + '">' +
        MAHAS.map(function (m, i) {
          return '<button class="wheel-dot' + (m.id === e.id ? ' is-active' : '') + '" type="button" data-wheel-id="' + esc(m.id) + '" aria-label="' + esc(m.name) + '"' + (m.id === e.id ? ' aria-current="true"' : '') + '></button>';
        }).join('') +
      '</div>' +
      '<p class="wp-alt">' + t('wheel.alt') + '</p>' +
    '</div>';
  }
  function renderWheelPanel(e) {
    if (!wheelPanel) return;
    wheelPanel.innerHTML = wheelPanelHTML(e);
  }
  function stepWheel(dir) {
    var i = 0;
    MAHAS.forEach(function (m, idx) { if (m.id === state.wheelId) i = idx; });
    var next = MAHAS[(i + dir + MAHAS.length) % MAHAS.length];
    selectWheel(next.id);
  }

  /* ---------------------------------------------------------------- hero canvas */
  var canvasApi = null;
  function initCanvas() {
    var canvas = $('#heroCanvas');
    if (!canvas || !canvas.getContext) return;
    var ctx = null;
    try { ctx = canvas.getContext('2d'); } catch (e) { ctx = null; }
    if (!ctx) return;

    var COLORS = ['232,179,92', '224,143,168', '169,200,240'];
    var dpr = 1, W = 0, H = 0, parts = [], raf = 0, active = true, inView = true;
    var pointer = { x: -9999, y: -9999 };

    function resize() {
      var r = canvas.getBoundingClientRect ? canvas.getBoundingClientRect() : null;
      var w = (r && r.width) || canvas.clientWidth || (canvas.parentNode && canvas.parentNode.clientWidth) || 0;
      var h = (r && r.height) || canvas.clientHeight || (canvas.parentNode && canvas.parentNode.clientHeight) || 0;
      if (!w || !h) return false;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      W = w; H = h;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seed();
      return true;
    }
    function seed() {
      var n = Math.max(22, Math.min(58, Math.round(W / 24)));
      parts = [];
      for (var i = 0; i < n; i++) {
        parts.push({
          x: Math.random() * W,
          y: Math.random() * H,
          vx: (Math.random() - 0.5) * 0.22,
          vy: -0.08 - Math.random() * 0.24,
          r: 0.7 + Math.random() * 1.9,
          a: 0.18 + Math.random() * 0.5,
          c: COLORS[i % COLORS.length],
          ph: Math.random() * Math.PI * 2,
          sp: 0.006 + Math.random() * 0.012
        });
      }
    }
    function draw(t) {
      ctx.clearRect(0, 0, W, H);
      var i, j, a, b, dx, dy, d2, lim;
      // soft links
      for (i = 0; i < parts.length; i++) {
        a = parts[i];
        for (j = i + 1; j < parts.length; j++) {
          b = parts[j];
          dx = a.x - b.x; dy = a.y - b.y; d2 = dx * dx + dy * dy;
          lim = 112;
          if (d2 < lim * lim) {
            ctx.strokeStyle = 'rgba(232,179,92,' + ((1 - Math.sqrt(d2) / lim) * 0.11).toFixed(3) + ')';
            ctx.lineWidth = 0.6;
            ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
          }
        }
      }
      // motes
      for (i = 0; i < parts.length; i++) {
        a = parts[i];
        if (!motionOff()) {
          a.x += a.vx + Math.sin((t || 0) * a.sp + a.ph) * 0.12;
          a.y += a.vy;
          // gentle pointer repulsion
          dx = a.x - pointer.x; dy = a.y - pointer.y; d2 = dx * dx + dy * dy;
          if (d2 < 13000 && d2 > 0.01) {
            var f = (1 - d2 / 13000) * 0.9;
            a.x += (dx / Math.sqrt(d2)) * f;
            a.y += (dy / Math.sqrt(d2)) * f;
          }
          if (a.y < -12) { a.y = H + 10; a.x = Math.random() * W; }
          if (a.x < -12) a.x = W + 10; else if (a.x > W + 12) a.x = -10;
        }
        var tw = 0.72 + 0.28 * Math.sin((t || 0) * a.sp * 3 + a.ph);
        ctx.fillStyle = 'rgba(' + a.c + ',' + (a.a * tw).toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2); ctx.fill();
      }
    }
    function loop(t) {
      raf = 0;
      if (!active) return;
      if (inView && !document.hidden) draw(t);
      if (inView && !document.hidden && !motionOff()) raf = requestAnimationFrame(loop);
    }
    function kick() {
      if (raf || motionOff()) return;
      if (inView && !document.hidden) raf = requestAnimationFrame(loop);
    }

    if (!resize()) {
      // not laid out yet (hidden view) — try again shortly
      setTimeout(function () { if (resize()) { draw(0); kick(); } }, 80);
    }
    if (motionOff()) {
      draw(0);
    } else {
      kick();
    }

    window.addEventListener('resize', function () {
      clearTimeout(resize._t);
      resize._t = setTimeout(function () {
        if (resize()) { pointer.x = pointer.y = -9999; draw(0); kick(); }
      }, 140);
    });
    if ('IntersectionObserver' in window) {
      try {
        new IntersectionObserver(function (ents) {
          inView = ents[0].isIntersecting;
          if (inView) kick();
        }, { threshold: 0.02 }).observe(canvas);
      } catch (e) {}
    }
    document.addEventListener('visibilitychange', function () { if (!document.hidden) kick(); });
    window.addEventListener('pointermove', function (ev) {
      var r = canvas.getBoundingClientRect ? canvas.getBoundingClientRect() : null;
      if (!r) return;
      pointer.x = ev.clientX - r.left;
      pointer.y = ev.clientY - r.top;
    }, { passive: true });
    window.addEventListener('pointerleave', function () { pointer.x = pointer.y = -9999; });
    canvasApi = { resize: function () { if (resize()) { draw(0); kick(); } } };
  }

  /* ---------------------------------------------------------------- reveals + count-up */
  var revealIO = null;
  function observeReveals(root) {
    var els = $$('[data-reveal]:not(.is-revealed)', root || document);
    if (!els.length) return;
    if (motionOff() || !('IntersectionObserver' in window)) {
      els.forEach(function (el) { el.classList.add('is-revealed'); });
      return;
    }
    if (!revealIO) {
      revealIO = new IntersectionObserver(function (ents) {
        ents.forEach(function (en) {
          if (en.isIntersecting) {
            en.target.classList.add('is-revealed');
            revealIO.unobserve(en.target);
          }
        });
      }, { rootMargin: '0px 0px -6% 0px', threshold: 0.06 });
    }
    els.forEach(function (el) { revealIO.observe(el); });
  }

  function countUp() {
    $$('[data-count-to]').forEach(function (el) {
      var to = parseInt(el.getAttribute('data-count-to'), 10) || 0;
      if (motionOff()) { el.textContent = to; return; }
      if (el._countRaf) cancelAnimationFrame(el._countRaf);
      var start = null, dur = 1300;
      function step(ts) {
        if (start === null) start = ts;
        var p = Math.min(1, (ts - start) / dur);
        var eased = 1 - Math.pow(1 - p, 3);
        el.textContent = Math.round(to * eased);
        if (p < 1) el._countRaf = requestAnimationFrame(step);
        else el.textContent = to;
      }
      el.textContent = '0';
      el._countRaf = requestAnimationFrame(step);
    });
  }

  /* ---------------------------------------------------------------- home */
  function catLabel(cat) { return t(cat === 'stotra' ? 'cat.stotra' : 'cat.mahavidya'); }

  function cardHTML(e, i) {
    var saved = isSaved(e.id);
    var le = locEntry(e);
    var extra = (more[e.id] || []).length;
    var accent = accentFor(e);
    return '' +
      '<article class="card" style="--card-accent:' + accent + ';--ci:' + i + '">' +
        '<div class="card-glow" aria-hidden="true"></div>' +
        '<div class="card-symbol" lang="sa" aria-hidden="true">' + esc(firstCluster(e.native)) + '</div>' +
        '<div class="card-top">' +
          '<span class="card-num">' + esc(t('card.no', { n: pad2(e.order) })) + '</span>' +
          '<span class="tag' + (e.cat === 'stotra' ? ' rose' : ' accent') + '">' + esc(catLabel(e.cat)) + '</span>' +
        '</div>' +
        '<h3>' + esc(e.name) + '</h3>' +
        '<p>' + esc(le.subtitle) + '</p>' +
        '<div class="card-meta">' +
          '<span><b>' + e.books.length + '</b> ' + esc(t('chip.booksShort')) + '</span>' +
          '<span><b>' + (e.stotras.length + extra) + '</b> ' + esc(t('chip.textShort')) + '</span>' +
          '<span><b>' + (e.original.length + e.english.length) + '</b> ' + esc(t('chip.sourcesShort')) + '</span>' +
        '</div>' +
        '<div class="card-foot">' +
          '<a class="card-link" href="#/' + esc(e.id) + '">' + esc(t('wheel.openStudy')) + ' <span class="arrow">' + ICON.arrow + '</span></a>' +
          '<button class="save-btn" type="button" data-save="' + esc(e.id) + '" data-name="' + esc(e.name) + '" aria-pressed="' + saved + '" title="' + esc(t(saved ? 'save.titleRemove' : 'save.titleSave')) + '">' + (saved ? ICON.bookmarkOn : ICON.bookmark) + '</button>' +
        '</div>' +
      '</article>';
  }

  function renderCards() {
    var list = filteredEntries();
    var cards = $('#cards'), count = $('#resultCount'), empty = $('#empty');
    if (!cards) return;
    cards.innerHTML = list.map(cardHTML).join('');
    // re-trigger entrance animations
    void cards.offsetWidth;
    $$('.filter').forEach(function (b) {
      var active = b.getAttribute('data-filter') === state.filter;
      b.classList.toggle('active', active);
      b.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    moveFilterIndicator();
    var total = entries.length;
    if (count) {
      count.innerHTML = t('count.showing', { n: list.length, total: total, word: t(total === 1 ? 'count.entryOne' : 'count.entryMany') }) +
        (state.query ? t('count.forQuery', { q: esc(state.query) }) : '');
    }
    if (empty) {
      empty.hidden = list.length !== 0;
      var et = $('#emptyText');
      if (et) {
        if (state.filter === 'saved' && state.saved.length === 0) {
          et.textContent = t('empty.textSavedNone');
        } else if (state.filter === 'saved') {
          et.textContent = t('empty.textSavedNoMatch');
        } else {
          et.textContent = t('empty.text');
        }
      }
    }
  }

  /* ---------------------------------------------------------------- moving indicators */
  function moveFilterIndicator(instant) {
    var box = $('#filters'), ind = $('#filterIndicator');
    if (!box || !ind) return;
    var active = $('.filter.active', box);
    if (!active || !active.offsetWidth) return;
    if (instant) ind.classList.add('no-anim');
    ind.style.width = active.offsetWidth + 'px';
    ind.style.transform = 'translateX(' + active.offsetLeft + 'px)';
    if (instant) {
      void ind.offsetWidth;
      ind.classList.remove('no-anim');
    }
  }
  function moveTabIndicator(tab, instant) {
    var ind = $('#tabIndicator');
    if (!ind || !tab) return;
    var pos = function () {
      if (!tab.offsetWidth) return;
      ind.style.width = tab.offsetWidth + 'px';
      ind.style.transform = 'translateX(' + tab.offsetLeft + 'px)';
    };
    pos();
    if (instant) { ind.style.transition = 'none'; }
    // fonts can change widths after first paint
    setTimeout(function () {
      pos();
      if (instant) ind.style.transition = '';
    }, 60);
  }

  /* ---------------------------------------------------------------- search overlay */
  var overlay = null, overlayInput = null, overlayResults = null, lastFocus = null;

  function overlayOpen() { return overlay && !overlay.hidden; }

  function openSearch(prefill) {
    if (!overlay) return;
    lastFocus = document.activeElement;
    overlay.hidden = false;
    if (overlayInput) {
      overlayInput.value = prefill != null ? prefill : state.query;
      overlayInput.focus();
      overlayInput.select();
    }
    state.searchSel = 0;
    renderSearchResults();
  }
  function closeSearch(applyQuery) {
    if (!overlay || overlay.hidden) return;
    overlay.hidden = true;
    if (applyQuery && overlayInput) {
      state.query = overlayInput.value.trim();
      updateSearchLabel();
      if ($('#view-home') && !$('#view-home').hidden) renderCards();
    }
    if (lastFocus && lastFocus.focus) { try { lastFocus.focus(); } catch (e) {} }
  }

  /* 0 = exact name/alias, 1 = name/alias starts with the query, 2 = name contains it, 3 = body match */
  function searchRank(e, nq) {
    var name = norm(e.name);
    var aliases = (e.aliases || []).map(norm);
    if (name === nq || aliases.indexOf(nq) !== -1) return 0;
    if (name.indexOf(nq) === 0 || aliases.some(function (a) { return a.indexOf(nq) === 0; })) return 1;
    if (name.indexOf(nq) !== -1 || aliases.some(function (a) { return a.indexOf(nq) !== -1; })) return 2;
    return 3;
  }
  function searchResultsFor(q) {
    var list = q ? entries.filter(function (e) { return matchesQuery(e, q); }) : entries.slice();
    if (!q) return list;
    var nq = norm(q).trim();
    return list
      .map(function (e, i) { return { e: e, s: searchRank(e, nq), i: i }; })
      .sort(function (a, b) { return a.s - b.s || a.i - b.i; })
      .map(function (x) { return x.e; });
  }

  function renderSearchResults() {
    if (!overlayResults) return;
    var q = overlayInput ? overlayInput.value.trim() : '';
    var list = searchResultsFor(q);
    state.searchItems = list;
    if (state.searchSel >= list.length) state.searchSel = Math.max(0, list.length - 1);
    if (!list.length) {
      overlayResults.innerHTML = '<div class="sr-empty">' + t('search.noResults', { q: esc(q) }) + '</div>';
      return;
    }
    overlayResults.innerHTML = list.map(function (e, i) {
      return '<button class="sr-item' + (i === state.searchSel ? ' is-sel' : '') + '" type="button" role="option" aria-selected="' + (i === state.searchSel ? 'true' : 'false') + '" data-open="' + esc(e.id) + '">' +
        '<span class="sr-sym" lang="sa" aria-hidden="true">' + esc(firstCluster(e.native)) + '</span>' +
        '<span class="sr-body"><span class="sr-name">' + esc(e.name) + '</span><span class="sr-sub">' + esc(locEntry(e).subtitle) + '</span></span>' +
        '<span class="sr-kind">' + esc(catLabel(e.cat)) + '</span>' +
      '</button>';
    }).join('');
  }
  function moveSearchSel(delta) {
    var n = state.searchItems.length;
    if (!n) return;
    state.searchSel = (state.searchSel + delta + n) % n;
    var items = $$('.sr-item', overlayResults);
    items.forEach(function (it, i) {
      var on = i === state.searchSel;
      it.classList.toggle('is-sel', on);
      it.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    var sel = items[state.searchSel];
    if (sel && sel.scrollIntoView) { try { sel.scrollIntoView({ block: 'nearest' }); } catch (e) {} }
  }
  function openSearchResult(id) {
    var e = byId[id];
    if (!e) return;
    if (overlayInput) state.query = overlayInput.value.trim();
    updateSearchLabel();
    overlay.hidden = true;
    if (location.hash === '#/' + id) route(); else location.hash = '#/' + id;
  }

  function initSearch() {
    overlay = $('#searchOverlay');
    overlayInput = $('#searchInput');
    overlayResults = $('#searchResults');
    if (!overlay || !overlayInput || !overlayResults) return;

    overlayInput.addEventListener('input', function () {
      state.searchSel = 0;
      renderSearchResults();
    });
    overlayInput.addEventListener('keydown', function (ev) {
      if (ev.key === 'ArrowDown') { ev.preventDefault(); moveSearchSel(1); }
      else if (ev.key === 'ArrowUp') { ev.preventDefault(); moveSearchSel(-1); }
      else if (ev.key === 'Enter') {
        ev.preventDefault();
        var pick = state.searchItems[state.searchSel];
        if (pick) openSearchResult(pick.id);
      } else if (ev.key === 'Escape') {
        ev.preventDefault();
        ev.stopPropagation();
        closeSearch(true);
      }
    });
    overlayResults.addEventListener('click', function (ev) {
      var item = ev.target.closest ? ev.target.closest('[data-open]') : null;
      if (item) openSearchResult(item.getAttribute('data-open'));
    });
    overlay.addEventListener('click', function (ev) {
      var tgt = ev.target;
      if (tgt && tgt.getAttribute && tgt.getAttribute('data-search-close') !== null) closeSearch(true);
    });
    // keep tab focus inside the dialog
    overlay.addEventListener('keydown', function (ev) {
      if (ev.key !== 'Tab') return;
      var f = $$('button, input', overlay).filter(function (el) { return !el.disabled && el.offsetParent !== null || el === overlayInput; });
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (ev.shiftKey && document.activeElement === first) { ev.preventDefault(); last.focus(); }
      else if (!ev.shiftKey && document.activeElement === last) { ev.preventDefault(); first.focus(); }
    });
  }

  /* ---------------------------------------------------------------- guide */
  var GUIDE_EN = {
    glanceH2: 'The ten Mahāvidyās at a glance',
    glanceSub: 'Each entry opens its own study page.',
    start: {
      h2: 'Where to start',
      steps: [
        '<strong>Choose one goddess or text</strong> and open its study page. Each page is a self-contained reading: overview, books, stotras, meaning, practice and original-language links.',
        '<strong>Read the Overview first.</strong> It sets out the traditional associations and warns where names, forms and recensions differ.',
        '<strong>Open a public stotra in the original language</strong> from the Stotras &amp; texts tab, then compare it with the English explanations and scholarship listed on the page.',
        '<strong>Prepare a focused question.</strong> Every page has a study-question box that carries the topic and its source names; copy it into your own AI assistant or bring it to a teacher.'
      ]
    },
    sources: {
      h2: 'Reading the sources',
      p1: 'Every link on a study page carries a label so you know what kind of evidence it is. <strong>Primary texts</strong> are the Sanskrit hymns and Tantras themselves. <strong>Academic studies</strong> are modern scholarship — useful for context, but secondary. <strong>Library catalogue</strong> records prove an edition exists; they are not full-text scans. <strong>Edition or translation leads</strong> and <strong>research leads</strong> point at material that still needs verification.',
      p2: 'Where a complete text is not verified, the page says so. Treat a lead as a place to start checking, not as a settled authority.',
      calloutTitle: 'Scope',
      calloutText: 'Search and study pages cover the curated entries in this library. They do not automatically search every page of every online book.'
    },
    claims: {
      h2: 'Claims &amp; evidence',
      p1: 'Many stotras contain a <em>phala-śruti</em> — verses describing the traditional benefits of reciting them. These are devotional claims made by the tradition. This library reports them as such: it does not promise or verify outcomes.',
      p2: 'Alongside them, each page notes practical, evidence-aware value such as regular reading, reflection and a steady routine. That is offered as a reasonable, non-supernatural benefit without claiming that it proves anything more.'
    },
    safety: {
      h2: 'Safety for beginners',
      p1: 'Begin with a simple, non-initiatory devotional reading routine: a clean, quiet place, a comfortable seat, a flower or water if appropriate, a publicly available stotra you can pronounce, and a few minutes of reflection on its meaning.',
      p2: 'Advanced practices — bīja-mantra initiation, nyāsa, yantra-prayoga, homa and other lineage-specific procedures — should be learned only from a qualified teacher in the relevant tradition. This library gives source discovery and safe devotional study, not instructions for those practices.',
      p3: 'Texts, translations and ritual instructions vary by recension and lineage. Verify the edition before relying on details, and compare the Sanskrit text, its commentary and modern scholarship rather than treating online summaries as authoritative.',
      calloutTitle: 'Remember',
      calloutText: 'This site does not claim to contain every book or a complete translation of every Tantra.'
    },
    library: { h2: 'Research library' }
  };
  function guideContent() { return mergeInto(GUIDE_EN, contentPack().guide); }

  function guideHTML() {
    var g = guideContent();
    var rows = entries.map(function (e) {
      return '<tr>' +
        '<td><a href="#/' + esc(e.id) + '">' + esc(e.name) + '</a></td>' +
        '<td class="deva" lang="sa">' + esc(e.native) + '</td>' +
        '<td>' + esc(locEntry(e).subtitle) + '</td>' +
      '</tr>';
    }).join('');
    var lib = locLibrary().map(function (l) {
      return '<li class="res is-in">' +
        '<span class="res-index" aria-hidden="true">↗</span>' +
        '<div class="res-main"><h3 class="res-title">' + esc(l.t) + '</h3><p class="res-desc">' + esc(l.d) + '</p></div>' +
        '<a class="res-link" href="' + esc(l.u) + '" target="_blank" rel="noopener">' + esc(t('guide.linkOpen')) + ' ' + ICON.ext + '</a>' +
      '</li>';
    }).join('');
    var steps = (g.start.steps || []).map(function (s) { return '<li>' + s + '</li>'; }).join('');
    var toc = [['g-start', 'guide.toc.start'], ['g-glance', 'guide.toc.glance'], ['g-sources', 'guide.toc.sources'], ['g-claims', 'guide.toc.claims'], ['g-safety', 'guide.toc.safety'], ['g-library', 'guide.toc.library']]
      .map(function (a) { return '<a href="#' + a[0] + '" data-anchor="' + a[0] + '">' + t(a[1]) + '</a>'; }).join('');

    return '' +
    '<div class="guide-head"><div class="wrap">' +
      '<p class="kicker">' + t('guide.title') + '</p>' +
      '<h1>' + t('guide.h1') + '</h1>' +
      '<p>' + t('guide.lead') + '</p>' +
    '</div></div>' +
    '<div class="guide-body">' +
      '<nav class="toc" aria-label="' + esc(t('guide.tocAria')) + '">' + toc + '</nav>' +

      '<div class="panel" id="g-start" data-reveal><h2>' + g.start.h2 + '</h2>' +
        '<ol class="steps">' + steps + '</ol>' +
      '</div>' +

      '<div class="panel" id="g-glance" data-reveal><h2>' + g.glanceH2 + '</h2>' +
        '<p class="sub">' + g.glanceSub + '</p>' +
        '<div style="overflow-x:auto"><table class="at-a-glance"><thead><tr><th>' + t('guide.th.name') + '</th><th>' + t('guide.th.deva') + '</th><th>' + t('guide.th.theme') + '</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '</div>' +

      '<div class="panel" id="g-sources" data-reveal><h2>' + g.sources.h2 + '</h2>' +
        '<div class="prose">' +
          '<p>' + g.sources.p1 + '</p>' +
          '<p>' + g.sources.p2 + '</p>' +
        '</div>' +
        '<div class="callout"><div><strong>' + g.sources.calloutTitle + '</strong>' + g.sources.calloutText + '</div></div>' +
      '</div>' +

      '<div class="panel" id="g-claims" data-reveal><h2>' + g.claims.h2 + '</h2>' +
        '<div class="prose">' +
          '<p>' + g.claims.p1 + '</p>' +
          '<p>' + g.claims.p2 + '</p>' +
        '</div>' +
      '</div>' +

      '<div class="panel" id="g-safety" data-reveal><h2>' + g.safety.h2 + '</h2>' +
        '<div class="prose">' +
          '<p>' + g.safety.p1 + '</p>' +
          '<p>' + g.safety.p2 + '</p>' +
          '<p>' + g.safety.p3 + '</p>' +
        '</div>' +
        '<div class="callout safety"><div><strong>' + g.safety.calloutTitle + '</strong>' + g.safety.calloutText + '</div></div>' +
      '</div>' +

      '<div class="panel" id="g-library" data-reveal><h2>' + g.library.h2 + '</h2>' +
        '<p class="sub">' + t('guide.libSub') + '</p>' +
        '<ul class="res-list">' + lib + '</ul>' +
      '</div>' +
    '</div>';
  }

  /* ---------------------------------------------------------------- detail */
  function promptFor(e) {
    var names = e.stotras.map(function (s) { return s[0]; }).slice(0, 4);
    var books = e.books.map(function (b) { return b[0]; }).slice(0, 3);
    return 'Study topic: ' + e.name + ' (' + e.native + ') — ' + e.subtitle + '.\n\n' +
      'Explain this topic in simple English, then give deeper Sanskrit and philosophical explanations. Distinguish the primary source from commentary and modern scholarship. ' +
      'Include edition and page references, traditional benefits versus evidence, and safety considerations.\n\n' +
      (books.length ? 'Sources named on this page: ' + books.join('; ') + '.\n' : '') +
      (names.length ? 'Texts to reference: ' + names.join('; ') + '.' : '');
  }

  function resRow(i, title, meta, desc, url, linkLabel, extra) {
    return '<li class="res">' +
      '<span class="res-index" aria-hidden="true">' + pad2(i + 1) + '</span>' +
      '<div class="res-main">' +
        '<h3 class="res-title">' + esc(title) + '</h3>' +
        (extra || '') +
        (meta ? '<div class="res-meta">' + meta + '</div>' : '') +
        (desc ? '<p class="res-desc">' + esc(desc) + '</p>' : '') +
      '</div>' +
      '<a class="res-link" href="' + esc(url) + '" target="_blank" rel="noopener">' + esc(linkLabel || t('link.openText')) + ' ' + ICON.ext + '</a>' +
    '</li>';
  }

  function listOrEmpty(html, msg) {
    return html ? '<ul class="res-list">' + html + '</ul>' : '<p class="small">' + esc(msg) + '</p>';
  }

  function splitName(name) {
    return String(name || '').split(/\s+/).filter(Boolean).map(function (w, i) {
      return '<span class="split-word" style="--wi:' + i + '">' + esc(w) + '</span>';
    }).join(' ');
  }

  function detailHTML(e) {
    var idx = entries.indexOf(e);
    var prev = entries[idx - 1], next = entries[idx + 1];
    var le = locEntry(e);
    var extra = more[e.id] || [];
    var saved = isSaved(e.id);
    var cat = catLabel(e.cat);

    var overview = (le.overview || []).map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('');

    var booksHTML = (e.books || []).map(function (b, i) {
      var meta = esc(b[1]) + ' <span class="src">' + esc(b[4] || t('link.sourceDefault')) + '</span>';
      var label = /private/i.test(b[4] || '') ? t('link.privateSource') : t('link.openSource');
      return resRow(i, b[0], meta, b[2], b[3], label);
    }).join('');

    var stotrasHTML = (e.stotras || []).map(function (s, i) {
      return resRow(i, s[0], '', s[1], s[2], t('link.readText'));
    }).join('');
    var moreHTML = extra.map(function (m, i) {
      return resRow(i, m.t, '', '', m.u, t('link.sanskritText'), '<p class="res-deva" lang="sa">' + esc(m.d) + '</p>');
    }).join('');

    var benefits = (le.benefits || []).map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('');
    var practice = (le.practice || []).map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('');

    var origHTML = (e.original || []).map(function (o, i) { return resRow(i, o[0], '', o[1], o[2], t('link.openText')); }).join('');
    var engHTML = (e.english || []).map(function (o, i) { return resRow(i, o[0], '', o[1], o[2], t('link.openSource')); }).join('');

    var tabs = [
      ['overview', t('tab.overview')],
      ['books', t('tab.books'), (e.books || []).length],
      ['stotras', t('tab.stotras'), (e.stotras || []).length + extra.length],
      ['benefits', t('tab.benefits')],
      ['practice', t('tab.practice')],
      ['original', t('tab.original'), (e.original || []).length + (e.english || []).length]
    ];
    var safetyCallout = le.safety
      ? '<div class="callout safety"><div><strong>' + t('callout.safety') + '</strong>' + esc(le.safety) + '</div></div>'
      : '';

    return '' +
    '<div class="detail-hero">' +
      '<div class="detail-orb" aria-hidden="true"></div>' +
      '<div class="detail-hero-inner">' +
        '<div class="detail-copy">' +
          '<nav class="crumb" aria-label="' + esc(t('detail.crumbAria')) + '"><a href="#/">' + esc(t('detail.crumbLibrary')) + '</a><span class="sep">/</span><span class="current">' + esc(e.name) + '</span></nav>' +
          '<span class="tag' + (e.cat === 'stotra' ? ' rose' : ' accent') + '">' + esc(cat) + ' · ' + esc(t('detail.tag', { n: pad2(e.order) })) + '</span>' +
          '<h1><span class="line">' + splitName(e.name) + '</span></h1>' +
          '<p class="detail-native" lang="sa">' + esc(e.native) + '</p>' +
          '<p class="detail-intro">' + esc(le.intro) + '</p>' +
          '<div class="detail-actions">' +
            '<button class="btn btn-gold" type="button" data-copy-prompt>' + ICON.copy + ' ' + esc(t('detail.copyPrompt')) + '</button>' +
            '<button class="btn" type="button" data-save="' + esc(e.id) + '" data-name="' + esc(e.name) + '" aria-pressed="' + saved + '">' + (saved ? ICON.bookmarkOn + ' ' + esc(t('save.savedLong')) : ICON.bookmark + ' ' + esc(t('save.long'))) + '</button>' +
          '</div>' +
          '<div class="detail-chips">' +
            '<span class="chip"><b>' + e.books.length + '</b> ' + t('detail.chipBooks') + '</span>' +
            '<span class="chip"><b>' + (e.stotras.length + extra.length) + '</b> ' + t('chip.textLinks') + '</span>' +
            '<span class="chip"><b>' + (e.original.length + e.english.length) + '</b> ' + t('chip.sourceLinks') + '</span>' +
          '</div>' +
        '</div>' +
        '<div class="detail-plate" aria-hidden="true"><span class="detail-symbol' + (Array.from(e.native).length > 6 ? ' long' : '') + '" lang="sa">' + esc(e.native) + '</span></div>' +
      '</div>' +
    '</div>' +

    '<div class="tabs-wrap"><div class="tabs" role="tablist" aria-label="' + esc(t('tabs.aria', { name: e.name })) + '">' +
      '<span class="tab-indicator" id="tabIndicator" aria-hidden="true"></span>' +
      tabs.map(function (t) {
        return '<button class="tab" type="button" role="tab" id="tab-' + t[0] + '" aria-controls="panel-' + t[0] + '" aria-selected="false" data-tab="' + t[0] + '">' + t[1] + (t[2] != null ? '<span class="n">' + t[2] + '</span>' : '') + '</button>';
      }).join('') +
    '</div></div>' +

    '<div class="detail-body">' +
      '<section class="tab-panel" id="panel-overview" role="tabpanel" aria-labelledby="tab-overview">' +
        '<div class="panel"><h2>' + t('panel.overview.h2') + '</h2><p class="sub">' + t('panel.overview.sub') + '</p>' +
          '<div class="prose">' + overview + '</div>' +
          safetyCallout +
        '</div>' +
        (le.note ? '<div class="panel"><div class="callout" style="margin:0"><div><strong>' + t('callout.note') + '</strong>' + esc(le.note) + '</div></div></div>' : '') +
      '</section>' +

      '<section class="tab-panel" id="panel-books" role="tabpanel" aria-labelledby="tab-books" hidden>' +
        '<div class="panel"><h2>' + t('panel.books.h2') + '</h2><p class="sub">' + t('panel.books.sub') + '</p>' +
          listOrEmpty(booksHTML, t('emptyMsg.books')) +
        '</div>' +
      '</section>' +

      '<section class="tab-panel" id="panel-stotras" role="tabpanel" aria-labelledby="tab-stotras" hidden>' +
        '<div class="panel"><h2>' + t('panel.stotras.h2') + '</h2><p class="sub">' + t('panel.stotras.sub') + '</p>' +
          listOrEmpty(stotrasHTML, t('emptyMsg.stotras')) +
        '</div>' +
        (extra.length ? '<div class="panel"><h2>' + t('panel.more.h2') + '</h2><p class="sub">' + t('panel.more.sub') + '</p>' + listOrEmpty(moreHTML, '') + '</div>' : '') +
      '</section>' +

      '<section class="tab-panel" id="panel-benefits" role="tabpanel" aria-labelledby="tab-benefits" hidden>' +
        '<div class="panel"><h2>' + t('panel.benefits.h2') + '</h2><p class="sub">' + t('panel.benefits.sub') + '</p>' +
          (benefits ? '<ol class="point-list">' + benefits + '</ol>' : '<p class="small">' + esc(t('emptyMsg.benefits')) + '</p>') +
          '<div class="callout"><div><strong>' + t('callout.howToRead') + '</strong>' + t('callout.howToReadText') + '</div></div>' +
        '</div>' +
      '</section>' +

      '<section class="tab-panel" id="panel-practice" role="tabpanel" aria-labelledby="tab-practice" hidden>' +
        '<div class="panel"><h2>' + t('panel.practice.h2') + '</h2><p class="sub">' + t('panel.practice.sub') + '</p>' +
          (practice ? '<ol class="steps">' + practice + '</ol>' : '<p class="small">' + esc(t('emptyMsg.practice')) + '</p>') +
          safetyCallout +
        '</div>' +
      '</section>' +

      '<section class="tab-panel" id="panel-original" role="tabpanel" aria-labelledby="tab-original" hidden>' +
        '<div class="panel"><h2>' + t('panel.original.h2') + '</h2><p class="sub">' + t('panel.original.sub') + '</p>' +
          listOrEmpty(origHTML, t('emptyMsg.original')) +
        '</div>' +
        '<div class="panel"><h2>' + t('panel.english.h2') + '</h2><p class="sub">' + t('panel.english.sub') + '</p>' +
          listOrEmpty(engHTML, t('emptyMsg.english')) +
        '</div>' +
      '</section>' +

      '<div class="pager">' +
        (prev ? '<a class="prev" href="#/' + esc(prev.id) + '"><span class="dir">' + esc(t('pager.prev')) + '</span><span class="pname">' + esc(prev.name) + '</span></a>' : '<span class="spacer"></span>') +
        (next ? '<a class="next" href="#/' + esc(next.id) + '"><span class="dir">' + esc(t('pager.next')) + '</span><span class="pname">' + esc(next.name) + '</span></a>' : '<span class="spacer"></span>') +
      '</div>' +

      '<div class="panel prompt-panel" style="margin-top:16px">' +
        '<p class="kicker">' + t('prompt.kicker') + '</p>' +
        '<h2>' + t('prompt.h2') + '</h2>' +
        '<p class="sub">' + t('prompt.sub') + '</p>' +
        '<textarea id="detailPrompt" rows="6" spellcheck="false" lang="en" aria-label="' + esc(t('prompt.aria', { name: e.name })) + '">' + esc(promptFor(e)) + '</textarea>' +
        '<div class="row">' +
          '<button class="btn btn-gold" type="button" data-copy-detail>' + ICON.copy + ' ' + esc(t('prompt.copy')) + '</button>' +
          '<span class="copy-status" id="detailCopyStatus" aria-live="polite"></span>' +
        '</div>' +
      '</div>' +
    '</div>';
  }

  function staggerRows(panel) {
    if (!panel) return;
    var rows = $$('.res', panel);
    rows.forEach(function (r, i) {
      r.classList.remove('is-in');
      if (motionOff()) { r.classList.add('is-in'); return; }
      setTimeout(function () { r.classList.add('is-in'); }, 70 + i * 55);
    });
  }

  function selectTab(name, instant) {
    state.tab = name;
    $$('.tab').forEach(function (t) {
      var on = t.getAttribute('data-tab') === name;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
      if (on) moveTabIndicator(t, instant);
    });
    $$('.tab-panel').forEach(function (p) {
      var on = p.id === 'panel-' + name;
      p.hidden = !on;
      p.classList.remove('is-entering');
      if (on && !motionOff()) {
        void p.offsetWidth;
        p.classList.add('is-entering');
      }
      if (on) staggerRows(p);
    });
  }

  /* ---------------------------------------------------------------- routing */
  function parseHash() {
    var h = location.hash || '';
    if (h && h.indexOf('#/') !== 0) return null; // in-page anchor, not a route
    return decodeURIComponent(h.replace(/^#\/?/, '')).replace(/\/+$/, '');
  }

  function showView(name) {
    ['home', 'detail', 'guide'].forEach(function (v) {
      var el = $('#view-' + v);
      if (el) el.hidden = v !== name;
    });
  }

  function setNavActive(key) {
    $$('.main-nav a').forEach(function (a) {
      var on = a.getAttribute('data-nav') === key;
      a.classList.toggle('active', on);
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
  }

  function closeMenu() {
    var nav = $('#mainNav'), btn = $('#navToggle');
    if (!nav || !btn) return;
    nav.classList.remove('open');
    btn.setAttribute('aria-expanded', 'false');
  }

  function scrollTop() {
    try { window.scrollTo({ top: 0, left: 0, behavior: 'auto' }); } catch (e) { window.scrollTo(0, 0); }
  }

  function route() {
    closeMenu();
    var id = parseHash();
    if (id === null) return; // ignore plain #anchors
    var first = route._first;
    route._first = false;
    var goLibrary = false;

    if (id === 'guide') {
      var g = $('#view-guide');
      if (g && g.getAttribute('data-rendered') !== '1') {
        g.innerHTML = guideHTML();
        g.setAttribute('data-rendered', '1');
        observeReveals(g);
      }
      showView('guide');
      setNavActive('guide');
      document.title = t('meta.guideTitle');
    } else if (id === 'mahas' || id === 'saved' || id === 'stotras') {
      enterHome();
      state.filter = id === 'mahas' ? 'mahavidya' : id === 'saved' ? 'saved' : 'stotra';
      renderCards();
      setNavActive(id === 'mahas' ? 'mahas' : id === 'saved' ? 'saved' : 'home');
      document.title = t(id === 'mahas' ? 'meta.mahasTitle' : id === 'saved' ? 'meta.savedTitle' : 'meta.stotrasTitle');
      // arriving from another route: bring the catalogue into view
      if (!first) goLibrary = true;
    } else if (id && byId[id]) {
      enterDetail(byId[id]);
      setNavActive('home');
      document.title = t('meta.detailTitle', { name: byId[id].name });
    } else {
      enterHome();
      state.filter = 'all';
      renderCards();
      setNavActive('home');
      document.title = t('meta.homeTitle');
    }
    scrollTop();
    if (goLibrary) {
      var lib = $('#library');
      if (lib) setTimeout(function () { scrollToEl(lib, motionOff() ? false : true); }, 90);
    }
    updateSearchLabel();
    onScroll();
  }

  function scrollToEl(target, smooth) {
    if (!target) return;
    try { target.scrollIntoView({ behavior: (smooth === false || motionOff()) ? 'auto' : 'smooth', block: 'start' }); }
    catch (e) { target.scrollIntoView(); }
  }

  function enterHome() {
    var wasHidden = $('#view-home') ? $('#view-home').hidden : false;
    showView('home');
    state.detailId = null;
    // the wheel stage only has a real width once the home view is visible
    requestAnimationFrame(function () { layoutWheelNodes(); });
    if (wasHidden) {
      // replay hero entrance + count-up
      document.body.classList.remove('hero-ready');
      void document.body.offsetWidth;
      requestAnimationFrame(function () { document.body.classList.add('hero-ready'); });
      countUp();
      if (canvasApi) canvasApi.resize();
    }
    observeReveals($('#view-home'));
    moveFilterIndicator();
  }

  function enterDetail(e, keepTab) {
    var view = $('#view-detail');
    var tab = keepTab && state.tab ? state.tab : 'overview';
    view.style.setProperty('--accent', accentFor(e));
    view.innerHTML = detailHTML(e);
    state.detailId = e.id;
    state.tab = tab;
    showView('detail');
    updateSavedUI();
    selectTab(tab, true);
  }

  /* ---------------------------------------------------------------- language UI */
  var langBtn = null, langMenu = null, gate = null, gateShown = false;

  function updateLangBtn() {
    if (!langBtn) return;
    var info = langInfo(lang);
    var code = $('#langBtnCode');
    if (code) {
      code.textContent = info.short || String(info.code).toUpperCase();
      code.setAttribute('lang', info.htmlLang || info.code);
    }
  }
  function langMenuHTML() {
    return LANGS.map(function (l) {
      var on = l.code === lang;
      return '<button class="lang-item' + (on ? ' is-current' : '') + '" type="button" role="menuitemradio" aria-checked="' + on + '" data-lang="' + esc(l.code) + '" lang="' + esc(l.htmlLang || l.code) + '" tabindex="' + (on ? '0' : '-1') + '">' +
        '<span class="lang-item-text">' +
          '<span class="lang-native">' + esc(l.native) + '</span>' +
          (l.english && l.english !== l.native ? '<span class="lang-english">' + esc(l.english) + '</span>' : '') +
        '</span>' +
        '<span class="lang-check" aria-hidden="true">' + ICON.check + '</span>' +
      '</button>';
    }).join('');
  }
  function renderLangMenu() {
    if (langMenu) langMenu.innerHTML = langMenuHTML();
  }
  function langMenuOpen() { return !!(langMenu && !langMenu.hidden); }
  function openLangMenu() {
    if (!langMenu || !langBtn) return;
    closeMenu();
    renderLangMenu();
    langMenu.hidden = false;
    langBtn.setAttribute('aria-expanded', 'true');
    var wrap = $('#langWrap');
    if (wrap) wrap.classList.add('open');
    var cur = $('.lang-item.is-current', langMenu) || $('.lang-item', langMenu);
    if (cur && cur.focus) { try { cur.focus(); } catch (e) {} }
  }
  function closeLangMenu(refocus) {
    if (!langMenuOpen()) return;
    langMenu.hidden = true;
    if (langBtn) {
      langBtn.setAttribute('aria-expanded', 'false');
      if (refocus && langBtn.focus) { try { langBtn.focus(); } catch (e) {} }
    }
    var wrap = $('#langWrap');
    if (wrap) wrap.classList.remove('open');
  }
  function toggleLangMenu() { if (langMenuOpen()) closeLangMenu(); else openLangMenu(); }

  /* First-visit language gate */
  function gateOptionHTML(l) {
    var on = l.code === lang;
    return '<button class="gate-opt' + (on ? ' is-current' : '') + '" type="button" data-lang="' + esc(l.code) + '" lang="' + esc(l.htmlLang || l.code) + '"' + (on ? ' aria-current="true"' : '') + '>' +
      '<span class="gate-opt-native">' + esc(l.native) + '</span>' +
      '<span class="gate-opt-desc">' + esc(l.desc || l.english || '') + '</span>' +
      '<span class="gate-opt-go" aria-hidden="true">' + ICON.arrow + '</span>' +
    '</button>';
  }
  function renderGate() {
    if (!gate) return;
    var opts = $('#gateOptions');
    if (opts) opts.innerHTML = LANGS.map(gateOptionHTML).join('');
    var alt = $('#gateAlt');
    if (alt) {
      var other = LANGS.filter(function (l) { return l.code !== lang; })[0];
      alt.textContent = other ? tr(other.code, 'gate.title') : '';
      alt.setAttribute('lang', other ? (other.htmlLang || other.code) : 'en');
      alt.hidden = !other;
    }
    var skip = $('#gateSkip');
    if (skip) skip.textContent = tr('en', 'gate.skip');
  }
  function gateOpen() { return !!(gate && !gate.hidden); }
  function openGate() {
    if (!gate || gateOpen()) return;
    gateShown = true;
    renderGate();
    gate.hidden = false;
    document.body.classList.add('gate-open');
    var cur = $('.gate-opt.is-current', gate) || $('.gate-opt', gate);
    if (cur && cur.focus) { try { cur.focus(); } catch (e) {} }
  }
  function closeGate() {
    if (!gateOpen()) return;
    gate.hidden = true;
    document.body.classList.remove('gate-open');
    if (langBtn && langBtn.focus) { try { langBtn.focus(); } catch (e) {} }
  }

  /* Persist a choice and re-render everything that carries text */
  function chooseLang(code, opts) {
    opts = opts || {};
    var next = isLang(code) ? code : DEFAULT_LANG;
    var changed = next !== lang;
    lang = next;
    state.lang = lang;
    langChosen = true;
    try { localStorage.setItem(LANG_KEY, lang); } catch (e) {}
    applyLang();
    if (opts.fromGate) closeGate();
    if (changed) showToast(t('lang.changed', { name: langInfo(lang).native }));
  }

  function applyLang() {
    var info = langInfo(lang);
    var htmlLang = info.htmlLang || info.code;
    document.documentElement.lang = htmlLang;
    document.documentElement.setAttribute('data-lang', info.code);

    // static text, placeholders and aria labels
    $$('[data-i18n]').forEach(function (el) { el.innerHTML = t(el.getAttribute('data-i18n')); });
    $$('[data-i18n-ph]').forEach(function (el) { el.setAttribute('placeholder', t(el.getAttribute('data-i18n-ph'))); });
    $$('[data-i18n-aria]').forEach(function (el) { el.setAttribute('aria-label', t(el.getAttribute('data-i18n-aria'))); });
    var md = $('meta[name="description"]');
    if (md) md.setAttribute('content', t('meta.description'));

    updateLangBtn();
    renderLangMenu();
    renderGate();

    // home
    renderLibraryLinks();
    syncHomePrompt();
    updateSearchLabel();
    updateSavedUI();
    if (wheelPanel && state.wheelId && byId[state.wheelId]) renderWheelPanel(byId[state.wheelId]);
    if ($('#view-home') && !$('#view-home').hidden) renderCards();

    // search overlay
    if (overlayOpen()) renderSearchResults();

    // guide + detail views, if they have already been rendered
    var g = $('#view-guide');
    if (g && g.getAttribute('data-rendered') === '1') {
      g.innerHTML = guideHTML();
      if (!g.hidden) observeReveals(g);
    }
    var d = $('#view-detail');
    var inDetail = !!(d && !d.hidden && state.detailId && byId[state.detailId]);
    if (inDetail) enterDetail(byId[state.detailId], true);

    // document title follows the visible view
    if (inDetail) document.title = t('meta.detailTitle', { name: byId[state.detailId].name });
    else if (g && !g.hidden) document.title = t('meta.guideTitle');
    else if (state.filter === 'mahavidya') document.title = t('meta.mahasTitle');
    else if (state.filter === 'saved') document.title = t('meta.savedTitle');
    else if (state.filter === 'stotra') document.title = t('meta.stotrasTitle');
    else document.title = t('meta.homeTitle');

    // label widths changed with the language
    moveFilterIndicator(true);
    var at = $('.tab[aria-selected="true"]');
    if (inDetail && at) moveTabIndicator(at, true);
  }

  function initLang() {
    langBtn = $('#langBtn');
    langMenu = $('#langMenu');
    gate = $('#langGate');
    if (langBtn) langBtn.addEventListener('click', function (ev) { ev.stopPropagation(); toggleLangMenu(); });
    if (langMenu) {
      langMenu.addEventListener('click', function (ev) {
        var item = ev.target.closest ? ev.target.closest('[data-lang]') : null;
        if (!item) return;
        closeLangMenu(true);
        chooseLang(item.getAttribute('data-lang'));
      });
      langMenu.addEventListener('keydown', function (ev) {
        var items = $$('.lang-item', langMenu);
        var i = items.indexOf(document.activeElement);
        if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp' || ev.key === 'Home' || ev.key === 'End') {
          ev.preventDefault();
          var n = ev.key === 'Home' ? 0 : ev.key === 'End' ? items.length - 1 : (i + (ev.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
          if (items[n]) items[n].focus();
        } else if (ev.key === 'Tab') {
          closeLangMenu();
        }
      });
    }
    if (gate) {
      gate.addEventListener('click', function (ev) {
        var tgt = ev.target;
        if (!tgt || !tgt.closest) return;
        var opt = tgt.closest('.gate-opt[data-lang]');
        if (opt) { chooseLang(opt.getAttribute('data-lang'), { fromGate: true }); return; }
        if (tgt.closest('#gateSkip')) chooseLang(DEFAULT_LANG, { fromGate: true });
      });
      gate.addEventListener('keydown', function (ev) {
        if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); closeGate(); return; }
        var f = $$('button', gate);
        if (!f.length) return;
        if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp' || ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') {
          var i = f.indexOf(document.activeElement);
          if (i === -1) return;
          ev.preventDefault();
          var d = (ev.key === 'ArrowDown' || ev.key === 'ArrowRight') ? 1 : -1;
          f[(i + d + f.length) % f.length].focus();
        } else if (ev.key === 'Tab') {
          // keep focus inside the dialog
          var first = f[0], last = f[f.length - 1];
          if (ev.shiftKey && (document.activeElement === first || !gate.contains(document.activeElement))) { ev.preventDefault(); last.focus(); }
          else if (!ev.shiftKey && document.activeElement === last) { ev.preventDefault(); first.focus(); }
        }
      });
    }
    // clicking anywhere outside the language menu closes it
    document.addEventListener('click', function (ev) {
      if (!langMenuOpen()) return;
      var tgt = ev.target;
      if (tgt && tgt.closest && tgt.closest('#langWrap')) return;
      closeLangMenu();
    });
  }

  /* ---------------------------------------------------------------- copy helpers */
  function copyDetailPrompt(btn) {
    var ta = $('#detailPrompt');
    if (!ta) return;
    copyText(ta.value).then(function (ok) {
      flash($('#detailCopyStatus'), ok ? t('copy.ok') : t('copy.fail'), ok);
      if (ok) {
        btn.classList.remove('pop'); void btn.offsetWidth; btn.classList.add('pop');
        showToast(t('toast.promptCopied'));
      }
    });
  }

  /* ---------------------------------------------------------------- events */
  function bind() {
    window.addEventListener('hashchange', route);

    // mobile nav
    var navToggle = $('#navToggle');
    if (navToggle) {
      navToggle.addEventListener('click', function () {
        var nav = $('#mainNav');
        var open = !nav.classList.contains('open');
        nav.classList.toggle('open', open);
        navToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
    }

    // search triggers
    var st = $('#searchTrigger'), so = $('#searchOpen');
    if (st) st.addEventListener('click', function () { openSearch(); });
    if (so) so.addEventListener('click', function () { openSearch(state.query || ''); });

    // filter chips
    $$('.filter').forEach(function (b) {
      b.addEventListener('click', function () {
        var f = b.getAttribute('data-filter');
        if (['all', 'mahavidya', 'stotra', 'saved'].indexOf(f) === -1) return;
        state.filter = f;
        renderCards();
      });
    });

    // clearing search with the empty-state button
    var emptyReset = $('#emptyReset');
    if (emptyReset) {
      emptyReset.addEventListener('click', function () {
        state.query = '';
        state.filter = 'all';
        updateSearchLabel();
        renderCards();
      });
    }

    // wheel interactions
    if (wheelRing) {
      wheelRing.addEventListener('click', function (ev) {
        var n = ev.target.closest ? ev.target.closest('[data-wheel-id]') : null;
        if (n) selectWheel(n.getAttribute('data-wheel-id'));
      });
      wheelRing.addEventListener('keydown', function (ev) {
        if (ev.key === 'ArrowRight' || ev.key === 'ArrowDown') { ev.preventDefault(); stepWheel(1); focusWheelActive(); }
        else if (ev.key === 'ArrowLeft' || ev.key === 'ArrowUp') { ev.preventDefault(); stepWheel(-1); focusWheelActive(); }
      });
    }
    if (wheelPanel) {
      wheelPanel.addEventListener('click', function (ev) {
        var step = ev.target.closest ? ev.target.closest('[data-wheel-step]') : null;
        if (step) { stepWheel(parseInt(step.getAttribute('data-wheel-step'), 10) || 1); return; }
        var dot = ev.target.closest ? ev.target.closest('.wheel-dot[data-wheel-id]') : null;
        if (dot) selectWheel(dot.getAttribute('data-wheel-id'));
      });
    }

    // keyboard shortcuts
    document.addEventListener('keydown', function (ev) {
      var tag = (document.activeElement && document.activeElement.tagName) || '';
      var typing = /^(INPUT|TEXTAREA|SELECT)$/.test(tag) || (document.activeElement && document.activeElement.isContentEditable);
      if ((ev.metaKey || ev.ctrlKey) && (ev.key === 'k' || ev.key === 'K')) {
        ev.preventDefault();
        if (gateOpen()) return;
        if (overlayOpen()) closeSearch(false); else openSearch(state.query || '');
        return;
      }
      if (ev.key === '/' && !typing && !overlayOpen() && !gateOpen()) {
        ev.preventDefault();
        openSearch(state.query || '');
        return;
      }
      if (ev.key === 'Escape') {
        if (overlayOpen()) closeSearch(true);
        else if (langMenuOpen()) closeLangMenu(true);
        else closeMenu();
      }
    });

    // home prompt copy
    var copyPromptBtn = $('#copyPrompt');
    if (copyPromptBtn) {
      copyPromptBtn.addEventListener('click', function () {
        var ta = $('#prompt');
        copyText(ta.value).then(function (ok) {
          if (ok) { showToast(t('toast.questionCopied')); flash($('#promptStatus'), t('copy.ok'), true); }
          else { showToast(t('toast.copyManual')); flash($('#promptStatus'), t('copy.fail'), false); }
        });
      });
    }

    // card spotlight + tilt (pointer devices only)
    var cardsEl = $('#cards');
    if (cardsEl) {
      cardsEl.addEventListener('pointermove', function (ev) {
        if (motionOff() || (ev.pointerType && ev.pointerType !== 'mouse' && ev.pointerType !== 'pen')) return;
        var card = ev.target.closest ? ev.target.closest('.card') : null;
        if (!card) return;
        var r = card.getBoundingClientRect();
        if (!r.width || !r.height) return;
        var px = (ev.clientX - r.left) / r.width, py = (ev.clientY - r.top) / r.height;
        card.style.setProperty('--mx', (px * 100).toFixed(1) + '%');
        card.style.setProperty('--my', (py * 100).toFixed(1) + '%');
        card.style.setProperty('--ry', ((px - 0.5) * 6).toFixed(2) + 'deg');
        card.style.setProperty('--rx', ((0.5 - py) * 6).toFixed(2) + 'deg');
      });
      cardsEl.addEventListener('pointerout', function (ev) {
        var card = ev.target.closest ? ev.target.closest('.card') : null;
        if (!card) return;
        if (ev.relatedTarget && card.contains(ev.relatedTarget)) return;
        card.style.removeProperty('--rx');
        card.style.removeProperty('--ry');
        card.style.removeProperty('--mx');
        card.style.removeProperty('--my');
      });
    }

    // delegated clicks
    document.addEventListener('click', function (ev) {
      var tgt = ev.target;
      if (!tgt || !tgt.closest) return;

      var saveBtn = tgt.closest('[data-save]');
      if (saveBtn) {
        ev.preventDefault();
        ev.stopPropagation();
        var id = saveBtn.getAttribute('data-save');
        var i = state.saved.indexOf(id);
        var added = i === -1;
        if (added) state.saved.push(id); else state.saved.splice(i, 1);
        persistSaved();
        updateSavedUI();
        saveBtn.classList.remove('pop');
        void saveBtn.offsetWidth;
        saveBtn.classList.add('pop');
        showToast(t(added ? 'toast.saved' : 'toast.removed'));
        if (state.filter === 'saved' && $('#view-home') && !$('#view-home').hidden) renderCards();
        return;
      }

      var anchor = tgt.closest('[data-anchor]');
      if (anchor) {
        ev.preventDefault();
        closeMenu();
        scrollToEl(document.getElementById(anchor.getAttribute('data-anchor')), true);
        return;
      }

      var navHome = tgt.closest('.main-nav a[data-nav="home"], .brand');
      if (navHome) {
        // "Library" always returns to the full, unfiltered catalogue
        state.query = '';
        updateSearchLabel();
        closeMenu();
        if (parseHash() === '' && $('#view-home') && !$('#view-home').hidden) {
          state.filter = 'all';
          renderCards();
        }
        return;
      }
      if (tgt.closest('.main-nav a')) { closeMenu(); return; }

      var tabBtn = tgt.closest('.tab[data-tab]');
      if (tabBtn) {
        selectTab(tabBtn.getAttribute('data-tab'));
        if (tabBtn.scrollIntoView) {
          // keep the sticky tab strip in a comfortable position when the page was scrolled down
          var wrap = $('.tabs-wrap');
          if (wrap && wrap.getBoundingClientRect) {
            var top = wrap.getBoundingClientRect().top;
            var hh = 80;
            if (top < hh) {
              var y = window.scrollY + top - (parseInt(getComputedStyle(document.documentElement).getPropertyValue('--header-h'), 10) || 74);
              try { window.scrollTo({ top: Math.max(0, y), behavior: motionOff() ? 'auto' : 'smooth' }); } catch (e) {}
            }
          }
        }
        return;
      }

      var cp = tgt.closest('[data-copy-prompt], [data-copy-detail]');
      if (cp) { copyDetailPrompt(cp); return; }
    });

    // tab keyboard arrows
    document.addEventListener('keydown', function (ev) {
      if (!ev.target || !ev.target.classList || !ev.target.classList.contains('tab')) return;
      var tabs = $$('.tab');
      var i = tabs.indexOf(ev.target);
      if (i === -1) return;
      var n = -1;
      if (ev.key === 'ArrowRight') n = (i + 1) % tabs.length;
      else if (ev.key === 'ArrowLeft') n = (i - 1 + tabs.length) % tabs.length;
      else if (ev.key === 'Home') n = 0;
      else if (ev.key === 'End') n = tabs.length - 1;
      if (n === -1) return;
      ev.preventDefault();
      tabs[n].focus();
      selectTab(tabs[n].getAttribute('data-tab'));
    });

    // scroll chrome
    window.addEventListener('scroll', onScroll, { passive: true });
    var toTop = $('#toTop');
    if (toTop) toTop.addEventListener('click', function () {
      try { window.scrollTo({ top: 0, behavior: motionOff() ? 'auto' : 'smooth' }); } catch (e) { window.scrollTo(0, 0); }
    });

    // reposition indicators when layout changes
    window.addEventListener('resize', function () {
      clearTimeout(bind._rt);
      bind._rt = setTimeout(function () {
        layoutWheelNodes();
        moveFilterIndicator(true);
        var at = $('.tab[aria-selected="true"]');
        if (at && !$('#view-detail').hidden) moveTabIndicator(at, true);
      }, 120);
    });
    if (document.fonts && document.fonts.ready && document.fonts.ready.then) {
      document.fonts.ready.then(function () {
        moveFilterIndicator(true);
        var at = $('.tab[aria-selected="true"]');
        if (at && !$('#view-detail').hidden) moveTabIndicator(at, true);
      });
    }

    // cursor light
    initCursorLight();
  }

  var focusWheelActive = function () {
    if (!wheelRing) return;
    var n = $('.wheel-node.is-active', wheelRing);
    if (n && n.focus) n.focus();
  };

  function initCursorLight() {
    var light = $('#cursorLight');
    if (!light || motionOff()) return;
    var tx = 0, ty = 0, queued = false;
    window.addEventListener('pointermove', function (ev) {
      if (ev.pointerType && ev.pointerType !== 'mouse') return;
      tx = ev.clientX; ty = ev.clientY;
      if (queued) return;
      queued = true;
      requestAnimationFrame(function () {
        queued = false;
        light.style.transform = 'translate3d(' + tx + 'px,' + ty + 'px,0)';
        light.style.opacity = '1';
      });
    }, { passive: true });
    document.addEventListener('pointerleave', function () { light.style.opacity = '0'; });
  }

  /* ---------------------------------------------------------------- scroll */
  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      ticking = false;
      var y = window.scrollY || document.documentElement.scrollTop || 0;
      var docH = document.documentElement.scrollHeight - window.innerHeight;
      var bar = $('#progressBar');
      if (bar) bar.style.transform = 'scaleX(' + (docH > 0 ? Math.max(0, Math.min(1, y / docH)) : 0) + ')';
      var header = $('#siteHeader');
      if (header) header.classList.toggle('scrolled', y > 8);
      var toTop = $('#toTop');
      if (toTop) toTop.classList.toggle('show', y > 700);
    });
  }

  /* ---------------------------------------------------------------- go */
  if (REDUCED) document.documentElement.classList.add('no-motion');
  route._first = true;
  initChrome();
  initWheel();
  initSearch();
  initLang();
  bind();
  applyLang();
  initCanvas();
  observeReveals(document);
  route();
  // first visit: let visitors pick a language before they start reading
  if (!langChosen) setTimeout(openGate, motionOff() ? 0 : 600);
})();
