/* ==========================================================================
   TirthaKosha — library assistant (assets/assistant.js)

   A deterministic, fully client-side question answerer over the site's own
   data: the study entries (window.DEVI_DATA, localised via the language pack),
   all encyclopedia records (window.ATLAS_DATA) and the interface strings.

   There is NO language model here and nothing leaves the browser. The engine
   folds queries (diacritics, Devanāgarī → Latin, spelling variants), finds the
   deity / text / term being asked about, detects the kind of question
   (overview, how to worship, sādhana sheet, books, stotras, benefits, safety,
   encyclopedia record, or plain search), then assembles the answer from
   sentences the library itself already contains. If nothing matches it says so.

   Usage:
     TirthaAssistant.answer(query, ctx)  -> plain object (see empty() in answer)
     ctx = {
       t: function (key, vars) -> string,   // interface string in the active language
       lang: 'en' | 'hi' | 'bn' | 'mr' | 'ta' | 'te' | 'kn' | 'ml' | 'gu' | 'or',
       entries: [ ...localised study entries... ],
       more: DEVI_DATA.more,
       records: ATLAS_DATA.records,
       collections: ATLAS_DATA.collections,
       evidence: ATLAS_DATA.evidence,
       practice: ATLAS_DATA.practice,
       lex: DEVI_I18N.asLex[lang] || null,  // native-script names, stop/intent words, chip templates
       labels: contentPack().atlas || null, // translated atlas collection / badge labels
       cacheKey: 'anything that changes when the data/language changes'
     }
     English and Hindi intent words are built in; every other language supplies
     its own word lists through ctx.lex (see assets/i18n-<code>.js). Names in
     any script are matched as native-script tokens, so no transliteration of
     Tamil, Bengali, etc. is needed.
   The result contains plain strings only; app.js renders it with esc().
   ========================================================================== */
(function (root) {
  'use strict';

  /* ---------------------------------------------------------------- folding
     fold(s) turns any spelling of a name into one comparable ASCII form:
       "Mātaṅgī" / "matangi" / "मातंगी" / "मातङ्गी"  -> "matangi"
       "Kālī" / "kali" / "काली"                     -> "kali"
       "Dīkṣā" / "diksha" / "दीक्षा"               -> "diksa"
     Latin diacritics are stripped, Devanāgarī is transliterated, and a few
     spelling equivalences are applied to BOTH the query and the data:
       chh/ch -> c, sh -> s, w -> v, aa -> a, ii/ee -> i, uu/oo -> u. */
  var DEV_C = {
    'क': 'k', 'ख': 'kh', 'ग': 'g', 'घ': 'gh', 'ङ': 'n',
    'च': 'c', 'छ': 'c', 'ज': 'j', 'झ': 'jh', 'ञ': 'n',
    'ट': 't', 'ठ': 'th', 'ड': 'd', 'ढ': 'dh', 'ण': 'n',
    'त': 't', 'थ': 'th', 'द': 'd', 'ध': 'dh', 'न': 'n',
    'प': 'p', 'फ': 'ph', 'ब': 'b', 'भ': 'bh', 'म': 'm',
    'य': 'y', 'र': 'r', 'ल': 'l', 'व': 'v', 'श': 's', 'ष': 's', 'स': 's', 'ह': 'h', 'ळ': 'l',
    'क़': 'k', 'ख़': 'kh', 'ग़': 'g', 'ज़': 'z', 'ड़': 'r', 'ढ़': 'rh', 'फ़': 'f', 'य़': 'y'
  };
  var DEV_V = {
    'अ': 'a', 'आ': 'a', 'इ': 'i', 'ई': 'i', 'उ': 'u', 'ऊ': 'u', 'ऋ': 'ri', 'ॠ': 'ri', 'ऌ': 'li',
    'ए': 'e', 'ऐ': 'ai', 'ओ': 'o', 'औ': 'au', 'ऍ': 'e', 'ऑ': 'o'
  };
  var DEV_M = {
    'ा': 'a', 'ि': 'i', 'ी': 'i', 'ु': 'u', 'ू': 'u', 'ृ': 'ri', 'ॄ': 'ri', 'ॢ': 'li',
    'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au', 'ॉ': 'o', 'ॅ': 'e', 'ऑ': 'o', 'ॆ': 'e', 'ॊ': 'o'
  };
  var DEVA_RE = /[\u0900-\u097F]/;

  function devToLatin(s) {
    var out = '', chars = String(s).split(''), i, c, nx;
    for (i = 0; i < chars.length; i++) {
      c = chars[i];
      if (c === '\u0950') { out += 'om'; continue; }              // ॐ
      if (DEV_C[c] != null) {
        out += DEV_C[c];
        nx = chars[i + 1];
        if (nx === '\u094D') { i++; }                              // virama: bare consonant
        else if (DEV_M[nx] != null) { out += DEV_M[nx]; i++; }     // dependent vowel sign
        else if (nx === '\u093C') { /* nukta before vowel sign: handled by loop below */ out += 'a'; }
        else { out += 'a'; }                                       // inherent vowel
        continue;
      }
      if (DEV_V[c] != null) { out += DEV_V[c]; continue; }
      if (c === '\u0902' || c === '\u0901') {                      // anusvāra / candrabindu
        nx = chars[i + 1];
        while (nx === '\u093C') { i++; nx = chars[i + 1]; }
        out += (nx == null || !DEV_C[nx] || /[पफबभम]/.test(nx)) ? 'm' : 'n';
        continue;
      }
      if (c === '\u0903') { out += 'h'; continue; }                // visarga
      if (c >= '\u0966' && c <= '\u096F') { out += String(c.charCodeAt(0) - 0x0966); continue; }
      if (c === '\u093C' || c === '\u094D' || c === '\u200C' || c === '\u200D') continue;
      out += ' ';
    }
    return out;
  }

  function fold(s) {
    s = String(s == null ? '' : s);
    if (s.normalize) s = s.normalize('NFC');
    if (DEVA_RE.test(s)) s = devToLatin(s);
    if (s.normalize) s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC');
    s = s.toLowerCase();
    /* zero-width joiners/non-joiners are not part of a word */
    s = s.replace(/[\u200c\u200d]/g, '');
    s = s.replace(/chh/g, 'c').replace(/ch/g, 'c').replace(/sh/g, 's').replace(/w/g, 'v');
    s = s.replace(/aa/g, 'a').replace(/ii/g, 'i').replace(/ee/g, 'i').replace(/oo/g, 'u').replace(/uu/g, 'u');
    return s;
  }
  /* Letters, combining marks (vowel signs) and digits of any script are kept. */
  function tokensOf(s, keepShort) {
    var parts = fold(s).split(/[^\p{L}\p{M}\p{N}]+/u), out = [], i;
    for (i = 0; i < parts.length; i++) if (keepShort ? parts[i].length > 0 : parts[i].length >= 2) out.push(parts[i]);
    return out;
  }

  /* Words that carry no topical meaning in a question. They are stored in
     folded form, because query tokens are folded before lookup. */
  var STOP = {};
  function stopWords(str) {
    String(Array.isArray(str) ? str.join(' ') : (str || '')).split(/\s+/).forEach(function (w) { if (w) STOP[fold(w)] = 1; });
  }
  /* a folded word list from a language lexicon (string or array) */
  function lexWords(lex, key) {
    if (!lex || !lex[key]) return [];
    return words(Array.isArray(lex[key]) ? lex[key].join(' ') : String(lex[key]));
  }
  stopWords('a an the is are am was were be been being of to in on for with about and or but what which who whom whose how do does did ' +
   'can could should would will shall may might must i me my mine we our us you your yours it its this that these those there here ' +
   'please tell give show find explain describe list some any from by at as into than then so if not no yes ok okay hey hi hello namaste ' +
   'have has had get got need needs want wants know more also just only very really much many');
  /* romanised Hindi question words */
  stopWords('kya kyaa hai hain hoon hu ho ka ki ke ko se me mein mai par aur ya ye yeh is iska iski iske isme us uski uska uske un unka unki ' +
   'koi kuch batao bataiye bataen bata bataye kaise kaisa kaisi karen kare kijiye karo karne karna karun karu ' +
   'kaun kon kaunse kaunsi kahan kab kitne kitni kitna mujhe mera meri hamara hamari apna apni wala wali wale liye bare baare ' +
   'jankari jaankari janana jaanne chahiye hota hoti hote hone tha thi the bhi toh na nahi nahin haan ji ek sab sabhi ' +
   'bare baare liye');
  /* the same question words typed in Devanāgarī (folded: क्या → kya, कैसे → kaise …) */
  stopWords('क्या कौन कैसे कैसा कैसी कहाँ कब कितने कितनी कितना किस किसे किसका किसकी मुझे मेरा मेरी हमारा हमारी अपना अपनी वाला वाली वाले ' +
   'लिए बारे में और या यह वह ये वो इस उस इन उन को से का की के ने पर तक भी तो ना नहीं हाँ जी एक सब सभी बताओ बताइए बताएं कुछ कोई ' +
   'करें करे करो करने करना हैं है हूँ हूं हो था थी थे हुआ हुई हुए चाहिए होता होती होते होने जानकारी जानना जानने');

  function contentTokens(s) {
    var t = tokensOf(s), out = [], i;
    for (i = 0; i < t.length; i++) if (!STOP[t[i]]) out.push(t[i]);
    return out;
  }
  /* a folded word list for intent signals ("worship" is stored as "vorship") */
  function words(str) {
    var a = str.split(' '), out = [], i;
    for (i = 0; i < a.length; i++) if (a[i]) out.push(fold(a[i]));
    return out;
  }
  /* lower-cased, diacritic-free copy of the question with plain spacing, for
     English/Hindi phrase tests that must not be affected by fold() */
  function plainOf(s) {
    s = String(s == null ? '' : s);
    if (s.normalize) s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return ' ' + s.toLowerCase().replace(/[^a-z0-9\u0900-\u097F]+/g, ' ').replace(/^\s+|\s+$/g, '') + ' ';
  }
  function uniq(arr) {
    var seen = {}, out = [], i;
    for (i = 0; i < arr.length; i++) if (!seen[arr[i]]) { seen[arr[i]] = 1; out.push(arr[i]); }
    return out;
  }

  function skel(t) { return t.replace(/[aeiou]/g, ''); }

  /* bounded Levenshtein distance: returns the distance (<= max) or -1 */
  function lev(a, b, max) {
    var la = a.length, lb = b.length, prev = [], cur = [], i, j, cost, v;
    if (Math.abs(la - lb) > max) return -1;
    for (j = 0; j <= lb; j++) prev[j] = j;
    for (i = 1; i <= la; i++) {
      cur[0] = i;
      v = max + 1;
      for (j = 1; j <= lb; j++) {
        cost = a.charCodeAt(i - 1) === b.charCodeAt(j - 1) ? 0 : 1;
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
        if (cur[j] < v) v = cur[j];
      }
      if (v > max) return -1;
      for (j = 0; j <= lb; j++) prev[j] = cur[j];
    }
    return prev[lb] <= max ? prev[lb] : -1;
  }

  /* how well a query token matches a data token: 0 (no) … 1 (identical) */
  function matchScore(a, b) {
    if (a === b) return 1;
    var la = a.length, lb = b.length, sa, sb, mx, d;
    if (la >= 4 && lb >= 4) {
      if (la < lb && b.lastIndexOf(a, 0) === 0) return 0.85;   // query token is a prefix ("matangis" vs "matangi")
      if (lb < la && a.lastIndexOf(b, 0) === 0) return 0.8;    // data token is a prefix ("matangi" vs "matangidevi")
    }
    if (la >= 4 && lb >= 4) {
      sa = skel(a); sb = skel(b);
      if (sa.length >= 4 && sa === sb) return 0.72;            // same consonant skeleton ("prithvi" ~ "prthvi")
    }
    mx = la > lb ? la : lb;
    if ((la < lb ? la : lb) >= 5 && mx >= 6) {
      d = lev(a, b, mx >= 9 ? 2 : 1);
      if (d === 0) return 1;
      if (d > 0) return 0.66;                                  // one or two typos
    }
    return 0;
  }

  /* ---------------------------------------------------------------- corpus index
     Built once per cacheKey. Each doc holds a token → weight map (highest
     weight wins when a token appears in several fields). */
  var CACHE = { key: null, idx: null };
  var KINDS = ['deity', 'text', 'hymn', 'reading', 'book', 'term', 'source'];

  function addText(map, text, w) {
    var t = tokensOf(text), i;
    for (i = 0; i < t.length; i++) if (!(map[t[i]] >= w)) map[t[i]] = w;
  }
  function addList(map, text, w) {
    var t = contentTokens(text), i;
    for (i = 0; i < t.length; i++) if (!(map[t[i]] >= w)) map[t[i]] = w;
  }

  function entryDoc(e, more) {
    var map = {}, i, k;
    addText(map, e.name, 6);
    addText(map, e.native, 3.5);
    for (i = 0; i < (e.aliases || []).length; i++) addText(map, e.aliases[i], 5.5);
    addText(map, String(e.id).replace(/-/g, ' '), 5);
    addText(map, e.subtitle, 2);
    addText(map, e.intro, 1.2);
    for (i = 0; i < (e.overview || []).length; i++) addText(map, e.overview[i], 0.8);
    for (i = 0; i < (e.benefits || []).length; i++) addText(map, e.benefits[i], 0.8);
    for (i = 0; i < (e.practice || []).length; i++) addText(map, e.practice[i], 0.5);
    addText(map, e.safety, 0.35);
    for (i = 0; i < (e.books || []).length; i++) {
      for (k = 0; k < e.books[i].length; k++) addText(map, e.books[i][k], k === 0 || k === 1 ? 1.3 : 0.6);
    }
    for (i = 0; i < (e.stotras || []).length; i++) {
      for (k = 0; k < e.stotras[i].length; k++) addText(map, e.stotras[i][k], k === 0 || k === 1 ? 1.3 : 0.6);
    }
    for (i = 0; i < (e.original || []).length; i++) for (k = 0; k < e.original[i].length; k++) addText(map, e.original[i][k], 1.1);
    for (i = 0; i < (e.english || []).length; i++) for (k = 0; k < e.english[i].length; k++) addText(map, e.english[i][k], 1.1);
    for (i = 0; i < ((more && more[e.id]) || []).length; i++) {
      addText(map, more[e.id][i].t, 1.2);
      addText(map, more[e.id][i].d, 1.0);
    }
    if (e.sadhana) {
      var s = e.sadhana, b, j;
      addText(map, s.source, 1);
      addText(map, s.lead, 0.8);
      for (i = 0; i < (s.blocks || []).length; i++) {
        b = s.blocks[i];
        addText(map, b.title, 1.5);
        addText(map, b.sub, 0.8);
        if (b.deva) addText(map, b.deva, 1.4);
        if (b.iast) addText(map, b.iast, 1.4);
        for (j = 0; j < (b.paras || []).length; j++) addText(map, b.paras[j], 0.9);
        for (j = 0; j < (b.points || []).length; j++) addText(map, b.points[j], 0.8);
        for (j = 0; j < (b.items || []).length; j++) {
          if (typeof b.items[j] === 'string') addText(map, b.items[j], 0.8);
          else { addText(map, b.items[j].deva, 1.3); addText(map, b.items[j].iast, 1.2); }
        }
        for (j = 0; j < (b.lines || []).length; j++) addText(map, b.lines[j], 0.9);
        for (j = 0; j < (b.rows || []).length; j++) addText(map, b.rows[j].v, 0.7);
        for (j = 0; j < (b.groups || []).length; j++) {
          addText(map, b.groups[j].label, 0.8);
          for (k = 0; k < (b.groups[j].items || []).length; k++) {
            if (typeof b.groups[j].items[k] === 'string') addText(map, b.groups[j].items[k], 0.8);
            else { addText(map, b.groups[j].items[k].deva, 1.3); addText(map, b.groups[j].items[k].iast, 1.2); }
          }
        }
        for (j = 0; j < (b.steps || []).length; j++) { addText(map, b.steps[j].t, 1.0); addText(map, b.steps[j].d, 0.6); }
        for (j = 0; j < (b.deva && b.deva.join ? 0 : 0); j++) {}
      }
    }
    return map;
  }

  function recordDoc(r) {
    var map = {}, i, idt;
    addText(map, r.name, 5);
    addText(map, r.original, 3.5);
    addText(map, r.subtitle, 2.4);
    addText(map, r.group, 1.1);
    if (r.tags && r.tags.join) addText(map, r.tags.join(' '), 2.4);
    addText(map, r.intro, 1.0);
    addText(map, r.benefits, 0.5);
    addText(map, r.practice, 0.35);
    addText(map, r.sourceNote, 0.35);
    idt = String(r.id).split(/[-_]/);
    for (i = 0; i < idt.length; i++) addText(map, idt[i], 2.2);
    return map;
  }

  function buildIndex(ctx) {
    var entries = ctx.entries || [], records = ctx.records || [], more = ctx.more || {}, lex = ctx.lex || {};
    var idx = { entries: [], docs: [], byId: {}, recById: {}, colName: {}, labels: ctx.labels || {}, lex: lex };
    var i, j;
    if (lex.stop) stopWords(lex.stop);
    if (lex.greet) stopWords(lex.greet);
    for (i = 0; i < entries.length; i++) {
      var e = entries[i];
      var variants = [], seen = {};
      function addVariant(v, primary) {
        if (!v) return;
        var t = tokensOf(v);
        if (!t.length) return;
        var key = t.join(' ');
        if (seen[key]) { if (primary) seen[key].primary = true; return; }
        var o = { tokens: t, key: key, primary: !!primary, text: v };
        seen[key] = o; variants.push(o);
      }
      addVariant(e.name, true);
      addVariant(e.native, true);
      addVariant(String(e.id).replace(/-/g, ' '), true);
      for (j = 0; j < (e.aliases || []).length; j++) addVariant(e.aliases[j], false);
      /* native-script names from the language pack, e.g. asLex.bn.names.kali = ['কালী', 'কালিকা'] */
      var nativeNames = lex.names && lex.names[e.id];
      if (nativeNames) {
        if (!Array.isArray(nativeNames)) nativeNames = [nativeNames];
        for (j = 0; j < nativeNames.length; j++) addVariant(nativeNames[j], true);
      }
      var ed = { ref: e, type: 'entry', tokens: entryDoc(e, more), variants: variants, nameFold: ' ' + tokensOf(e.name).join(' ') + ' ' };
      idx.entries.push(ed);
      idx.docs.push(ed);
      idx.byId[e.id] = e;
    }
    for (i = 0; i < records.length; i++) {
      var r = records[i];
      var rd = { ref: r, type: 'record', tokens: recordDoc(r), nameFold: ' ' + tokensOf(r.name).join(' ') + ' ', key: r.kind + ':' + r.id };
      idx.docs.push(rd);
      if (!idx.recById[r.id]) idx.recById[r.id] = r;
    }
    var cols = ctx.collections || [];
    for (i = 0; i < cols.length; i++) idx.colName[cols[i].id] = cols[i];
    idx.hasEvidence = ctx.evidence || {};
    idx.hasPractice = ctx.practice || {};
    return idx;
  }
  function getIndex(ctx) {
    var key = ctx.cacheKey || ('k' + ((ctx.entries && ctx.entries.length) || 0) + 'x' + ((ctx.records && ctx.records.length) || 0));
    if (CACHE.key !== key || !CACHE.idx) { CACHE.idx = buildIndex(ctx); CACHE.key = key; }
    return CACHE.idx;
  }

  /* ---------------------------------------------------------------- matching
     Name matching is stricter than document matching: a name token must be the
     same word, a simple plural/derivative ("matangis", "kalika"), the same
     consonant skeleton, or one typo away. That keeps "kalighat" from being
     read as "Kālī". */
  function nameScore(v, q) {
    if (v === q) return 1;
    if (v.length >= 4 && q.lastIndexOf(v, 0) === 0) {
      var rest = q.slice(v.length);
      /* "matangidevi", "kalimata", "tarama", "kalis" — name with a common suffix */
      if (rest === 'devi' || rest === 'dewi' || rest === 'mata' || rest === 'ma' || rest === 's' || rest === 'es') return 0.9;
    }
    /* native scripts add case/possessive suffixes to names ("মাতঙ্গীর", "மாதங்கியின்");
       allow a slightly longer suffix there than for Latin spellings */
    var native = /[^\x00-\x7f]/.test(v);
    if (v.length >= (native ? 3 : 4) && q.length > v.length && q.length - v.length <= (native ? 5 : 2) && q.lastIndexOf(v, 0) === 0) return 0.88;
    if (v.length >= 5 && q.length >= 5) {
      var sv = skel(v), sq = skel(q);
      if (sv.length >= 4 && sv === sq) return 0.78;
      if (lev(v, q, 1) > 0) return 0.7;
    }
    return 0;
  }
  function matchVariant(vt, qTokens) {
    /* all tokens of the variant must be matched by some query token */
    var sum = 0, i, j, best, m;
    for (i = 0; i < vt.length; i++) {
      best = 0;
      for (j = 0; j < qTokens.length; j++) {
        m = nameScore(vt[i], qTokens[j]);
        if (m > best) best = m;
      }
      if (!best) return 0;
      sum += best;
    }
    return sum / vt.length;
  }

  /* Best study entry for a question, or null. A variant matches when every one
     of its tokens is present in the question; exact name equality scores
     highest, primary names beat aliases. */
  function findEntry(qTokens, qKey, idx) {
    var best = null, i, j, v, m, score, exact, full;
    if (!qTokens.length) return null;
    for (i = 0; i < idx.entries.length; i++) {
      var ed = idx.entries[i];
      for (j = 0; j < ed.variants.length; j++) {
        v = ed.variants[j];
        exact = v.key === qKey;
        if (exact) m = 1;
        else {
          m = matchVariant(v.tokens, qTokens);
          if (!m) continue;
        }
        full = v.tokens.length === qTokens.length;
        score = (exact ? 4 : 1.6 * m) + (full ? 0.8 : 0) + (v.primary ? 0.7 : 0) + (v.tokens.length > 1 ? 0.3 : 0);
        if (!best || score > best.score) best = { entry: ed.ref, doc: ed, score: score, exact: exact, variant: v };
      }
    }
    if (!best) return null;
    /* very short queries must match cleanly: a 3-letter token that only matches
       by typo or skeleton is probably noise, not a deity name */
    if (!best.exact && qTokens.length === 1 && qTokens[0].length <= 3 && matchVariant(best.variant.tokens, qTokens) < 1) return null;
    return best;
  }

  function scoreDocs(qTokens, ctx, idx) {
    var scored = [], i, d, j, k, best, m, raw, sum, hits, qKey, phrase, lf;
    if (!qTokens.length) return scored;
    qKey = qTokens.join(' ');
    for (i = 0; i < idx.docs.length; i++) {
      d = idx.docs[i];
      sum = 0; hits = 0;
      for (j = 0; j < qTokens.length; j++) {
        best = 0; raw = 0;
        for (k in d.tokens) {
          m = matchScore(qTokens[j], k);
          if (m) {
            if (m > raw) raw = m;
            m *= d.tokens[k];
            if (m > best) best = m;
          }
        }
        /* an exact word counts wherever it appears; a fuzzy match must clear a
           weighted 1.0, i.e. it must land on a name, tag or heading (weight ≥ 2),
           not on body text — otherwise “thanks” matches half the encyclopedia */
        if (raw >= 0.99 || best >= 1.0) { hits++; sum += best; }
      }
      if (!hits) continue;
      if (hits < qTokens.length && qTokens.length > 1 && hits / qTokens.length < 0.5) {
        /* a single weak hit for a multi-word question: keep only if strong */
        if (sum < 3) continue;
      }
      phrase = qTokens.length > 1 && d.nameFold.indexOf(' ' + qKey + ' ') !== -1;
      scored.push({ doc: d, score: sum + hits * 2.2 + (phrase ? 7 : 0), hits: hits });
    }
    scored.sort(function (a, b) { return b.score - a.score; });
    return scored;
  }

  /* name variants of a record: "Gaṇapati / Gaṇeśa" → [ganapati] [ganesa] [ganapati ganesa] */
  function nameVariants(name) {
    var parts = String(name || '').split(/\s+[\/|]\s+|\s*\/\s*/), out = [], seen = {}, i, t, key;
    for (i = 0; i < parts.length; i++) {
      t = tokensOf(parts[i]);
      if (!t.length) continue;
      key = t.join(' ');
      if (!seen[key]) { seen[key] = 1; out.push(t); }
    }
    t = tokensOf(name);
    if (t.length && !seen[t.join(' ')]) { seen[t.join(' ')] = 1; out.push(t); }
    return out;
  }
  function findRecord(qTokens, qKey, idx) {
    /* three tiers: (1) the whole name equals the question, (2) the question is a
       phrase inside the name, (3) a single-token name or simple variant. */
    var best = null, second = null, i, j, r, vs, v, vk, m, sc, full;
    if (!qTokens.length) return null;
    for (i = 0; i < idx.docs.length; i++) {
      var d = idx.docs[i];
      if (d.type !== 'record') continue;
      r = d.ref;
      vs = nameVariants(r.name);
      for (j = 0; j < vs.length; j++) {
        v = vs[j]; vk = v.join(' ');
        if (vk === qKey) {
          sc = 20 + (v.length > 1 ? 0.5 : 0) - v.join('').length * 0.001;
          if (!best || sc > best.score) best = { rec: r, exact: true, score: sc };
          continue;
        }
        if (qTokens.length > 1 && v.length <= 5 && (' ' + vk + ' ').indexOf(' ' + qKey + ' ') !== -1) {
          /* “kakaraadi kali sahasranama” for the question “kali sahasranama”;
             long descriptive titles (blog posts, sources) are left to search */
          sc = 9 - v.join('').length * 0.001;
          if (!second || sc > second.score) second = { rec: r, exact: false, score: sc };
          continue;
        }
        if (v.length > 4) continue;
        m = matchVariant(v, qTokens);
        if (!m) continue;
        full = v.length === qTokens.length;
        if (!full && qTokens.length > 1) continue;     // partial multi-token names are too loose
        sc = 1.6 * m + (full ? 1.2 : 0) + (v.length > 1 ? 0.5 : 0);
        if (!second || sc > second.score) second = { rec: r, exact: false, score: sc };
      }
    }
    if (best) return best;
    /* a single fuzzy word must not jump to a record unless the match is close
       (plural or consonant skeleton); typos on lone short words are too loose */
    if (second && qTokens.length === 1 && second.score < 2.4) return null;
    return second;
  }

  /* ---------------------------------------------------------------- helpers for answers */
  function link(href, label, kind, meta, external) {
    return { href: href, label: label, meta: meta || '', kind: kind || 'study', external: !!external };
  }
  function recordHref(r) { return '#/record/' + r.kind + '/' + r.id; }
  function hostOf(u) { var m = /^https?:\/\/([^/]+)/i.exec(u || ''); return m ? m[1].replace(/^www\./, '') : ''; }
  function firstGlyph(s, fallback) {
    s = String(s || '').trim();
    if (!s) return fallback || 'ॐ';
    var m = /^[\u0900-\u097F]+/.exec(s);
    if (m) return m[0].slice(0, 1);
    return s.slice(0, 1).toUpperCase();
  }
  var KIND_GLYPH = { deity: 'ॐ', text: 'ग्र', hymn: 'स्तो', term: 'श', source: 'स्रो', book: 'पु', reading: 'पा' };
  function kindLabel(T, k) { return T('kind.' + k); }
  function colName(idx, lang, id) {
    var c = idx.colName[id];
    if (!c) return '';
    var ov = idx.labels && idx.labels.collections && idx.labels.collections[id];
    if (ov && ov.name) return ov.name;
    return (lang === 'hi' && c.hi) ? c.hi : c.en;
  }
  function badgeOf(idx, map, code, lang, group) {
    var v = code && map && map[code];
    if (!v) return null;
    var ov = idx.labels && idx.labels[group] && idx.labels[group][code];
    return {
      label: (ov && ov.label) || ((lang === 'hi' && v[1]) ? v[1] : v[0]),
      tone: v[2] || '',
      note: (ov && ov.note) || ((lang === 'hi' && v[4]) ? v[4] : (v[3] || ''))
    };
  }
  function badgesFor(r, ctx, idx, lang) {
    var out = [], ev, pr;
    ev = badgeOf(idx, ctx.evidence, r.evidence, lang, 'evidence');
    pr = badgeOf(idx, ctx.practice, r.practiceLevel, lang, 'practice');
    if (ev) out.push({ heading: ctx.t('as.a.evidence'), label: ev.label, tone: ev.tone, note: ev.note });
    if (pr) out.push({ heading: ctx.t('as.a.practice'), label: pr.label, tone: pr.tone, note: pr.note });
    return out;
  }

  /* suggestion chips (queries, not links) */
  function starters(T, lang, lex) {
    if (lex && Array.isArray(lex.starters) && lex.starters.length) return lex.starters.slice();
    if (lang === 'hi') {
      return ['मातंगी कौन हैं?', 'काली की उपासना कैसे करें?', 'मातंगी मंत्र साधना', 'तारा के स्त्रोत', 'दीक्षा क्या है?'];
    }
    return ['Who is Mataṅgī?', 'How to worship Kālī?', 'Mātaṅgī mantra sādhanā', 'Stotras for Tārā', 'What is dīkṣā?'];
  }
  function entrySuggestions(e, T, lang, lex) {
    var n = String(e.name || '').split(' / ')[0], out = [];
    /* use the native-script form of the name in chips when the pack provides it */
    var nm = lex && lex.names && e.id && lex.names[e.id];
    if (Array.isArray(nm) && nm.length) n = nm[0];
    else if (typeof nm === 'string' && nm) n = nm.split(/\s*\/\s*/)[0];
    function fill(s) { return String(s).replace(/\{n\}/g, n); }
    if (lex && (lex.worshipT || lex.who)) {
      out.push(fill(lex.worshipT || '{n}'));
      if (e.sadhana) out.push(fill(lex.sadhanaT || '{n}'));
      out.push(fill(lex.booksT || '{n}'));
      out.push(fill(lex.textsT || '{n}'));
      if (!e.sadhana) out.push(fill(lex.who || '{n}'));
    } else if (lang === 'hi') {
      out.push(n + ' की उपासना कैसे करें?');
      if (e.sadhana) out.push(n + ' मंत्र साधना');
      out.push(n + ' की पुस्तकें');
      out.push(n + ' के स्तोत्र');
      if (!e.sadhana) out.push(n + ' कौन हैं?');
    } else {
      out.push('How to worship ' + n + '?');
      if (e.sadhana) out.push(n + ' mantra sādhanā');
      out.push('Books for ' + n);
      out.push('Stotras for ' + n);
      if (!e.sadhana) out.push('Who is ' + n + '?');
    }
    return out;
  }
  function entryLinks(e, idx, T, kinds) {
    var out = [], k = kinds || {}, r = idx.recById[e.id];
    if (k.study !== false) out.push(link('#/' + e.id, e.name, 'study', T('as.linkStudy')));
    if (e.sadhana && k.sheet !== false) out.push(link('#/' + e.id + '/sadhana', T('as.linkSheet'), 'sheet', e.name));
    if (k.practice !== false) out.push(link('#/' + e.id + '/practice', T('tab.practice'), 'practice', e.name));
    if (k.record !== false && r && r.kind === 'deity') out.push(link(recordHref(r), r.name, 'record', T('as.linkRecord')));
    return out;
  }

  /* ---------------------------------------------------------------- intent signals */
  var GREET = {};
  words('hello hi hey namaste namaskar pranam pranaam salam vanakkam greetings good morning evening jai om').forEach(function (w) { GREET[w] = 1; });
  /* each list holds English, romanised Hindi and Devanāgarī words; words() folds
     them all, so “पुस्तकें” and “pustakein” reduce to the same key */
  var SAFETY = words('safe safety suraksha suraksit danger dangerous risk risks harm harmful harming hurt initiate initiated initiation initiatory diksha deeksha diksa guru lineage parampara permission allowed allow black magic vashikaran vasikaran ucchatan uchchatan maran marana shatkarma shatkarm curse scary wrong सुरक्षा दीक्षा गुरु खतरा नुकसान परंपरा अनुमति');
  var WORSHIP = words('worship worshipping worshipped puja pooja pujan poojan upasana pray prayer prayers praying ritual rituals routine beginner beginners begin beginning start starting devotion bhakti bhajan archana seva daily nitya practice sadhana sadhna पूजा पूजन उपासना अर्चना भक्ति भजन साधना नित्य सेवा');
  var SADHANA = words('sadhana sadhna prayog prayoga vidhi procedure steps step krama order materials samagri viniyog viniyoga nyasa nyas dhyana dhyan mantra mantras sheet detailed detail full puri poori complete mala rosary yantra yantras rangoli place kalash sankalpa साधना प्रयोग विधि सामग्री विनियोग न्यास ध्यान मंत्र मंत्रों यंत्र माला फूल');
  var BOOKS = words('book books pustak kitab kitabe edition editions reference references catalogue catalog granth grantha library manual study reading पुस्तक पुस्तकें पुस्तकों किताब किताबें ग्रंथ ग्रंथों');
  var TEXTS = words('stotra stotras stotram hymn hymns text texts path paath recite recitation reciting shloka shlokas chalisa kavacha kavach sahasranama shatanama shatnama namavali ashtakam sanskrit scripture scriptures original dhyanam hridaya hridyam mantra mantras स्तोत्र स्तोत्रों स्तोत्रम् स्तुति पाठ मंत्र मंत्रों कवच सहस्रनाम ध्यान');
  var BENEFITS = words('benefit benefits labh fayda falah phal result results blessing blessings boon boons meaning matlab arth significance symbolism symbolise symbolize represent represents association associations gain power powers siddhi siddhis लाभ फायदा फल परिणाम अर्थ मतलब महत्व प्रतीक');
  var ABOUT = words('help about method llm ai chatbot bot tirthakosha work works made built data source sources');

  function hasAny(tokens, list) {
    var i, j;
    for (i = 0; i < tokens.length; i++) for (j = 0; j < list.length; j++) if (tokens[i] === list[j]) return true;
    return false;
  }

  function empty(ctx) {
    var T = ctx.t;
    return {
      kind: 'fallback', glyph: 'ॐ', title: '', sub: '',
      lead: '', paras: [], bullets: [], links: [], suggestions: starters(T, ctx.lang || 'en', ctx.lex),
      badges: [], note: '', warn: ''
    };
  }

  /* ---------------------------------------------------------------- answer builders */
  function entryName(e) { return e.name; }

  function entryAnswer(e, ctx, idx, opts) {
    var T = ctx.t, out = empty(ctx), r = idx.recById[e.id];
    out.kind = 'entry';
    out.glyph = firstGlyph(e.native, 'ॐ');
    out.title = e.name;
    out.sub = e.subtitle || '';
    out.lead = e.intro || '';
    if (e.overview && e.overview.length) out.paras = e.overview.slice(0, 2);
    out.warn = e.safety || '';
    out.links = entryLinks(e, idx, T, { study: false });
    out.links.unshift(link('#/' + e.id, e.name, 'study', T('as.linkStudy')));
    if (e.books && e.books.length) out.links.push(link('#/' + e.id + '/books', T('as.linkBooks'), 'books', e.name + ' · ' + e.books.length));
    if (e.stotras && e.stotras.length) out.links.push(link('#/' + e.id + '/stotras', T('as.linkTexts'), 'texts', e.name + ' · ' + (e.stotras.length + ((ctx.more && ctx.more[e.id]) || []).length)));
    out.note = T('as.a.entry', { name: e.name });
    out.suggestions = entrySuggestions(e, T, ctx.lang || 'en', ctx.lex);
    return out;
  }

  function worshipAnswer(e, ctx, idx) {
    var T = ctx.t, out = empty(ctx);
    out.kind = 'worship';
    out.glyph = firstGlyph(e.native, 'ॐ');
    out.title = e.name;
    out.sub = T('tab.practice');
    out.lead = T('as.a.worship', { name: e.name });
    out.paras = (e.practice || []).slice(0, 4);
    out.warn = e.safety || '';
    out.links = entryLinks(e, idx, T, { study: false, record: false });
    out.links.unshift(link('#/' + e.id + '/practice', T('tab.practice'), 'practice', e.name));
    if (e.sadhana) out.links.push(link('#/' + e.id + '/sadhana', T('as.linkSheet'), 'sheet', e.name));
    out.links.push(link('#/guide', T('as.linkGuide'), 'guide', ''));
    out.suggestions = entrySuggestions(e, T, ctx.lang || 'en', ctx.lex);
    return out;
  }

  function sadhanaAnswer(e, ctx, idx) {
    var T = ctx.t, out = empty(ctx), s = e.sadhana, i, b;
    out.kind = 'sadhana';
    out.glyph = firstGlyph(e.native, 'ॐ');
    out.title = e.name + ' — ' + T('as.linkSheet');
    out.sub = s.sourceShort || '';
    out.lead = T('as.a.sadhana', { name: e.name, src: s.sourceShort || s.source || '' });
    /* list the sheet's sections, each with its first line of substance */
    out.bullets = [];
    for (i = 0; i < (s.blocks || []).length; i++) {
      b = s.blocks[i];
      out.bullets.push(b.title + (b.sub ? ' — ' + b.sub : ''));
    }
    if (e.safety) out.warn = e.safety;
    out.links = [
      link('#/' + e.id + '/sadhana', T('as.linkSheet'), 'sheet', e.name),
      link('#/' + e.id + '/practice', T('tab.practice'), 'practice', e.name)
    ];
    if (s.sourceUrl) out.links.push(link(s.sourceUrl, s.sourceShort || hostOf(s.sourceUrl), 'ext', T('worship.sadhanaSource') + ' · ' + (s.source || ''), true));
    out.note = s.lead || '';
    out.suggestions = entrySuggestions(e, T, ctx.lang || 'en', ctx.lex);
    return out;
  }

  function booksAnswer(e, ctx, idx) {
    var T = ctx.t, out = empty(ctx), i, b;
    out.kind = 'books';
    out.glyph = firstGlyph(e.native, 'ॐ');
    out.title = e.name + ' — ' + T('as.linkBooks');
    out.sub = T('as.a.books', { name: e.name, n: (e.books || []).length });
    out.lead = '';
    out.bullets = [];
    for (i = 0; i < (e.books || []).length; i++) {
      b = e.books[i];
      out.bullets.push(b[0] + ' — ' + b[1] + (b[2] ? '. ' + b[2] : ''));
    }
    out.links = [link('#/' + e.id + '/books', T('as.linkBooks'), 'books', e.name + ' · ' + (e.books || []).length)];
    for (i = 0; i < (e.books || []).length && i < 3; i++) {
      b = e.books[i];
      if (/^https:\/\//.test(b[3] || '')) out.links.push(link(b[3], b[0], 'ext', b[4] || hostOf(b[3]), true));
    }
    out.links.push(link('#/' + e.id, e.name, 'study', T('as.linkStudy')));
    out.note = e.note || '';
    out.suggestions = entrySuggestions(e, T, ctx.lang || 'en', ctx.lex);
    return out;
  }

  function textsAnswer(e, ctx, idx) {
    var T = ctx.t, out = empty(ctx), i, s, extra = (ctx.more && ctx.more[e.id]) || [];
    out.kind = 'texts';
    out.glyph = firstGlyph(e.native, 'ॐ');
    out.title = e.name + ' — ' + T('as.linkTexts');
    out.sub = T('as.a.texts', { name: e.name, n: (e.stotras || []).length + extra.length });
    out.lead = '';
    out.bullets = [];
    for (i = 0; i < (e.stotras || []).length; i++) {
      s = e.stotras[i];
      out.bullets.push(s[0] + ' — ' + s[1]);
    }
    for (i = 0; i < extra.length && i < 6; i++) out.bullets.push(extra[i].t + (extra[i].d ? ' — ' + extra[i].d : ''));
    if (extra.length > 6) out.bullets.push('+ ' + (extra.length - 6) + ' …');
    out.links = [link('#/' + e.id + '/stotras', T('as.linkTexts'), 'texts', e.name + ' · ' + ((e.stotras || []).length + extra.length))];
    for (i = 0; i < (e.stotras || []).length && i < 3; i++) {
      s = e.stotras[i];
      if (/^https:\/\//.test(s[2] || '')) out.links.push(link(s[2], s[0], 'ext', hostOf(s[2]), true));
    }
    out.links.push(link('#/' + e.id, e.name, 'study', T('as.linkStudy')));
    out.suggestions = entrySuggestions(e, T, ctx.lang || 'en', ctx.lex);
    return out;
  }

  function benefitsAnswer(e, ctx, idx) {
    var T = ctx.t, out = empty(ctx);
    out.kind = 'benefits';
    out.glyph = firstGlyph(e.native, 'ॐ');
    out.title = e.name + ' — ' + T('as.linkBenefits');
    out.sub = T('as.a.benefits', { name: e.name });
    out.bullets = (e.benefits || []).slice(0, 5);
    out.links = [
      link('#/' + e.id + '/benefits', T('as.linkBenefits'), 'study', e.name),
      link('#/' + e.id, e.name, 'study', T('as.linkStudy'))
    ];
    out.suggestions = entrySuggestions(e, T, ctx.lang || 'en', ctx.lex);
    return out;
  }

  function entrySafetyAnswer(e, ctx, idx) {
    var T = ctx.t, out = empty(ctx);
    out.kind = 'safety';
    out.glyph = '⛨';
    out.title = e.name;
    out.sub = T('as.linkSafety');
    out.lead = T('as.a.safety', { name: e.name });
    out.paras = [e.safety || ''];
    out.warn = e.safety || '';
    out.links = [
      link('#/' + e.id + '/practice', T('tab.practice'), 'practice', e.name),
      link('#/' + e.id, e.name, 'study', T('as.linkStudy')),
      link('#/guide', T('as.linkGuide'), 'guide', '')
    ];
    out.suggestions = entrySuggestions(e, T, ctx.lang || 'en', ctx.lex);
    return out;
  }

  function generalSafety(ctx, idx, entry) {
    var T = ctx.t, out = empty(ctx);
    out.kind = 'safety';
    out.glyph = '⛨';
    out.title = T('as.linkSafety');
    out.sub = '';
    out.lead = T('as.a.safetyQ');
    out.bullets = [T('as.a.safe1'), T('as.a.safe2'), T('as.a.safe3')];
    out.links = [link('#/guide', T('as.linkGuide'), 'guide', ''), link('#/encyclopedia', T('as.linkEncy'), 'ency', '')];
    if (entry) {
      out.paras = [entry.safety || ''];
      out.links.unshift(link('#/' + entry.id + '/practice', T('tab.practice'), 'practice', entry.name));
    } else {
      out.links.push(link('#/kali/practice', T('tab.practice'), 'practice', idx.entries.length ? idx.entries[0].ref.name : ''));
    }
    return out;
  }

  function recordAnswer(r, ctx, idx, opts) {
    var T = ctx.t, out = empty(ctx), lang = ctx.lang || 'en', col = colName(idx, lang, r.col);
    out.kind = 'record';
    out.glyph = firstGlyph(r.original, KIND_GLYPH[r.kind] || 'ॐ');
    out.title = r.name;
    out.sub = [r.original && r.original !== r.name ? r.original : '', kindLabel(T, r.kind), col && col !== kindLabel(T, r.kind) ? col : ''].filter(Boolean).join(' · ');
    out.lead = r.intro || r.subtitle || '';
    if (r.benefits && r.benefits !== r.intro) out.paras.push(r.benefits);
    if (r.practice && !/^No verified/i.test(r.practice)) out.paras.push(r.practice);
    out.badges = badgesFor(r, ctx, idx, lang);
    out.note = r.sourceNote || '';
    out.links = [link(recordHref(r), r.name, 'record', T('as.linkRecord'))];
    var e = idx.byId[r.id];
    if (e) out.links.push(link('#/' + e.id, e.name, 'study', T('as.linkStudy')));
    if (r.sourceUrl && /^https?:\/\//.test(r.sourceUrl) && !e) out.links.push(link(r.sourceUrl, hostOf(r.sourceUrl), 'ext', T('link.sourceDefault'), true));
    (r.relatedIds || []).slice(0, 3).forEach(function (id) {
      var rr = idx.recById[id];
      if (rr && rr !== r) out.links.push(link(recordHref(rr), rr.name, 'record', kindLabel(T, rr.kind)));
    });
    if (opts && opts.entry) {
      out.suggestions = entrySuggestions(opts.entry, T, lang, ctx.lex);
    } else if (lang === 'hi') {
      out.suggestions = r.kind === 'deity' ? ['किसी देवी की उपासना कैसे करें?', 'सुरक्षा-नोट', 'काली कौन हैं?'] : out.suggestions;
    } else if (ctx.lex && Array.isArray(ctx.lex.recordChips) && ctx.lex.recordChips.length) {
      out.suggestions = ctx.lex.recordChips.slice();
    } else if (r.kind === 'deity') {
      out.suggestions = ['How to worship a deity safely?', 'Safety notes', 'What is in the encyclopedia?'];
    }
    return out;
  }

  function searchAnswer(raw, qTokens, ctx, idx, entry) {
    var T = ctx.t, out = empty(ctx), lang = ctx.lang || 'en', i, sc, recs = [], shown = 0;
    out.kind = 'search';
    out.glyph = 'अ';
    out.title = '“' + raw + '”';
    out.sub = T('as.linkEncy');
    sc = scoreDocs(qTokens, ctx, idx);
    for (i = 0; i < sc.length; i++) if (sc[i].doc.type === 'record') recs.push(sc[i]);
    if (!recs.length) {
      out.lead = T('as.a.recordNone', { q: raw });
    } else {
      out.lead = T('as.a.records', { n: recs.length, q: raw });
    }
    /* mixed results: entries first, then encyclopedia records */
    if (entry) {
      out.links.push(link('#/' + entry.id, entry.name, 'study', T('as.linkStudy')));
      shown++;
    }
    for (i = 0; i < recs.length && shown < 6; i++) {
      var r = recs[i].doc.ref;
      out.links.push(link(recordHref(r), r.name, 'record', kindLabel(T, r.kind) + (r.subtitle ? ' · ' + r.subtitle.slice(0, 56) : '')));
      shown++;
    }
    if (!shown) {
      out.kind = 'fallback';
      out.lead = T('as.a.fallback', { q: raw });
      out.glyph = 'ॐ';
      out.title = '';
      out.sub = '';
      return out;
    }
    out.links.push(link('#/encyclopedia', T('as.linkEncy'), 'ency', ''));
    if (entry) out.suggestions = entrySuggestions(entry, T, lang, ctx.lex);
    return out;
  }

  function greetingAnswer(ctx) {
    var T = ctx.t, out = empty(ctx);
    out.kind = 'greeting';
    out.glyph = 'ॐ';
    out.title = T('as.title');
    out.sub = T('as.sub');
    out.lead = T('as.a.greeting');
    out.links = [link('#/guide', T('as.linkGuide'), 'guide', ''), link('#/encyclopedia', T('as.linkEncy'), 'ency', '')];
    return out;
  }

  function counts(ctx) {
    var nRec = (ctx.records || []).length, nEnt = (ctx.entries || []).length, nText = 0, i;
    for (i = 0; i < (ctx.entries || []).length; i++) nText += (ctx.entries[i].stotras || []).length + (((ctx.more || {})[ctx.entries[i].id]) || []).length;
    return { entries: nEnt, records: nRec, texts: nText };
  }

  function helpAnswer(ctx, idx) {
    var T = ctx.t, out = empty(ctx), c = counts(ctx);
    out.kind = 'help';
    out.glyph = 'ॐ';
    out.title = T('as.title');
    out.sub = T('as.sub');
    out.lead = T('as.a.help', { n: c.records });
    out.paras = [T('as.a.counts', c)];
    out.links = [link('#/guide', T('as.linkGuide'), 'guide', ''), link('#/encyclopedia', T('as.linkEncy'), 'ency', '')];
    return out;
  }

  function aboutAnswer(ctx, idx, qTokens, forceMethod) {
    var T = ctx.t, out = empty(ctx);
    var methodWords = words('llm ai chatbot bot method work works').concat(lexWords(ctx.lex, 'aboutMethod'));
    var method = forceMethod || !qTokens.length || hasAny(qTokens, methodWords);
    out.kind = 'about';
    out.glyph = 'ॐ';
    out.title = method ? T('as.title') : T('as.a.about');
    out.sub = T('as.sub');
    out.lead = method ? T('as.a.method') : T('as.a.aboutText');
    out.paras = [T('as.a.aboutText'), T('as.a.counts', counts(ctx))];
    out.links = [link('#/guide', T('as.linkGuide'), 'guide', '')];
    if (!method) out.links.push(link('#/encyclopedia', T('as.linkEncy'), 'ency', ''));
    return out;
  }

  /* is the raw question a request about the assistant / the site itself?
     `plain` is the lower-cased, diacritic-free question with plain spacing;
     `rawFold` is the folded token stream (for romanised Hindi). */
  function isAboutRaw(plain, rawFold) {
    if (/ (who|what) are you /.test(plain) || / what can you do /.test(plain) || / how (do|does) (you|this|it) work /.test(plain)) return true;
    if (/ who (made|built|created) (you|this|it) /.test(plain)) return true;
    if (/ are you (a |an |really |just )?(bot|robot|ai|human|person|chatbot|llm|program|model) /.test(plain)) return true;
    if (/ (do|does) (you|this|it) (use|need|run) (a |an )?(llm|ai|chatbot|bot|model|gpt) /.test(plain)) return true;
    if (/ is (this|it) (a |an )?(llm|ai|chatbot|bot|robot) /.test(plain)) return true;
    if (/ (what|who) (is|was) (this (site|website|app|tool|assistant|chatbot|bot|thing)|tirthakosha) *$/.test(plain)) return true;
    /* Hindi in Devanāgarī */
    if (/(तुम|तू|आप) (कौन|क्या) /.test(plain)) return true;
    if (/(तुम|तू|आप) /.test(plain) && / (कौन|क्या) (हो|हैं|है) /.test(plain)) return true;
    if (/ (क्या|कौन) (कर सकते|कर सकती|कर सकता|करते) /.test(plain)) return true;
    if (/ (तुम|तू|आप) (क्या )?(कर सकते|कर सकती) /.test(plain)) return true;
    /* romanised Hindi, folded */
    if (/ (tum|tu|aap|ap) (kaun|kon) /.test(rawFold) || / (kaun|kon) ho /.test(rawFold)) return true;
    if (/ (kya|kyaa) (kar sakte|kar sakti|kar sakta|karte) /.test(rawFold)) return true;
    return false;
  }

  /* “How do I worship?” with no deity named: the library’s general position */
  function generalWorship(ctx, idx) {
    var T = ctx.t, out = empty(ctx);
    out.kind = 'worship';
    out.glyph = 'ॐ';
    out.title = T('tab.practice');
    out.sub = T('as.linkGuide');
    var lex = ctx.lex || {};
    out.lead = T('as.a.worship', { name: lex.mahas || (ctx.lang === 'hi' ? T('nav.mahas') : 'the Mahāvidyās') });
    out.bullets = [T('as.a.safe2'), T('as.a.safe1')];
    out.links = [link('#/guide', T('as.linkGuide'), 'guide', ''), link('#/encyclopedia', T('as.linkEncy'), 'ency', '')];
    var e0 = idx.entries.length ? idx.entries[0].ref : null;
    for (var i = 0; i < idx.entries.length && i < 4; i++) {
      var en = idx.entries[i].ref;
      out.links.push(link('#/' + en.id + '/practice', en.name, 'practice', T('tab.practice')));
    }
    out.suggestions = entrySuggestions(e0 || { id: 'kali', name: 'Kālī' }, T, ctx.lang || 'en', lex);
    return out;
  }

  var HELP_ONLY = words('help');
  var ABOUT_HARD = words('llm ai chatbot bot method tirthakosha about help work works made built data source sources');
  var SAFETY_Q = words('safety safe suraksha initiation diksha deeksha diksa guru lineage permission allowed');
  var WORSHIP_Q = words('worship puja pooja pujan poojan upasana prayer pray bhakti devotion beginner beginners begin start starting newcomer how to worship how to do puja puja vidhi worship vidhi daily practice beginner practice');

  /* ---------------------------------------------------------------- main */
  /* public entry point: runs the intent chain, then removes repeated links */
  function answer(query, ctx) {
    var res = answerInner(query, ctx), seen = {}, out = [], i, l;
    if (res && res.links && res.links.length > 1) {
      for (i = 0; i < res.links.length; i++) {
        l = res.links[i];
        if (!l || !l.href || seen[l.href]) continue;
        seen[l.href] = 1;
        out.push(l);
      }
      res.links = out;
    }
    return res;
  }

  function answerInner(query, ctx) {
    if (!ctx) ctx = {};
    if (!ctx.t) ctx.t = function (k) { return k; };
    var T = ctx.t, lang = ctx.lang || 'en';
    ctx.lang = lang;
    var raw = String(query == null ? '' : query).replace(/\s+/g, ' ').trim();
    var idx = getIndex(ctx);
    var qTokens, qKey, rawToks, rawFold, plain, entry, best, e, g;
    /* native-language word lists from the active lexicon, added to the built-in English/Hindi ones */
    var lex = ctx.lex || {};
    var LA = {
      greet: lexWords(lex, 'greet'), safety: lexWords(lex, 'safety'), worship: lexWords(lex, 'worship'),
      sadhana: lexWords(lex, 'sadhana'), books: lexWords(lex, 'books'), texts: lexWords(lex, 'texts'),
      benefits: lexWords(lex, 'benefits'), about: lexWords(lex, 'about'), aboutHard: lexWords(lex, 'aboutHard'),
      help: lexWords(lex, 'help'), safetyQ: lexWords(lex, 'safetyQ'), worshipQ: lexWords(lex, 'worshipQ')
    };
    var HARD_BASE = words('llm ai chatbot bot method data source sources tirthakosha');
    var aboutHardAll = ABOUT_HARD.concat(LA.aboutHard, HARD_BASE);

    if (!raw) return helpAnswer(ctx, idx);

    rawToks = tokensOf(raw, true);
    rawFold = ' ' + rawToks.join(' ') + ' ';
    plain = plainOf(raw);
    qTokens = uniq(contentTokens(raw));
    qKey = qTokens.join(' ');

    /* 1. about the assistant / the library itself */
    if (isAboutRaw(plain, rawFold) || hasAny(qTokens, ABOUT.concat(LA.about, LA.aboutHard, LA.help))) {
      e = findEntry(qTokens, qKey, idx);
      if (!e || hasAny(qTokens, aboutHardAll)) {
        if (qTokens.length && hasAny(qTokens, HELP_ONLY.concat(LA.help)) && !hasAny(qTokens, HARD_BASE.concat(LA.aboutMethod))) return helpAnswer(ctx, idx);
        return aboutAnswer(ctx, idx, qTokens);
      }
    }

    /* 2. pure greeting / no usable words */
    if (!qTokens.length) {
      for (g = 0; g < rawToks.length; g++) if (GREET[rawToks[g]] || hasAny([rawToks[g]], LA.greet)) return greetingAnswer(ctx);
      return helpAnswer(ctx, idx);
    }

    entry = findEntry(qTokens, qKey, idx);

    /* 3. safety questions */
    var safetyHit = hasAny(qTokens, SAFETY.concat(LA.safety))
      || / (is it|is this|is that) (ok|okay|safe|allowed|fine) /.test(plain)
      || / safe to /.test(plain)
      || / (can|should) i (chant|worship|do|read|recite|practice|keep|use|say|perform) /.test(plain)
      || / am i allowed /.test(plain)
      || / needs? (initiation|diksha|diksa|guru) /.test(plain)
      || / without (diksha|diksa|initiation|guru|a guru) /.test(plain);
    if (safetyHit) {
      if (entry) return entrySafetyAnswer(entry.entry, ctx, idx);
      return generalSafety(ctx, idx, null);
    }

    /* 4. entry-specific intents */
    if (entry) {
      e = entry.entry;
      /* a partial name match (“matangi kavacha”, “kakaraadi kali sahasranama”,
         “lalita sahasranama”) must not swallow an encyclopedia record whose own
         name covers the whole question */
      if (!entry.exact) {
        best = findRecord(qTokens, qKey, idx);
        if (best) return recordAnswer(best.rec, ctx, idx, { entry: idx.byId[best.rec.id] || null });
      }
      if (e.sadhana && hasAny(qTokens, SADHANA.concat(LA.sadhana))) return sadhanaAnswer(e, ctx, idx);
      if (hasAny(qTokens, WORSHIP.concat(LA.worship))) return worshipAnswer(e, ctx, idx);
      if (hasAny(qTokens, BOOKS.concat(LA.books))) return booksAnswer(e, ctx, idx);
      if (hasAny(qTokens, TEXTS.concat(LA.texts))) return textsAnswer(e, ctx, idx);
      if (hasAny(qTokens, BENEFITS.concat(LA.benefits))) return benefitsAnswer(e, ctx, idx);
      return entryAnswer(e, ctx, idx, { record: idx.recById[e.id] });
    }

    /* 5. a specific encyclopedia record by name */
    best = findRecord(qTokens, qKey, idx);
    if (best) return recordAnswer(best.rec, ctx, idx, { entry: idx.byId[best.rec.id] || null });

    /* 6. general facet questions with no entry named */
    if (hasAny(qTokens, SAFETY_Q.concat(LA.safetyQ))) return generalSafety(ctx, idx, null);
    if (/ (can|should) i (chant|worship|do|read|recite|practice|keep|use|say) /.test(plain)) return generalSafety(ctx, idx, null);
    if (hasAny(qTokens, WORSHIP_Q.concat(LA.worshipQ))) return generalWorship(ctx, idx);

    /* 7. ranked search over everything */
    return searchAnswer(raw, qTokens, ctx, idx, null);
  }

  root.TirthaAssistant = {
    answer: answer,
    fold: fold,
    tokens: function (s) { return contentTokens(s); },
    suggestions: function (ctx) { return starters((ctx && ctx.t) || function (k) { return k; }, (ctx && ctx.lang) || 'en', ctx && ctx.lex); }
  };
})(typeof window !== 'undefined' ? window : this);
