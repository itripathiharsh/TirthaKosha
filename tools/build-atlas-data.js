/* Build assets/atlas-data.js for Devi Knowledge Portal from the extracted
   "Devi Atlas — Expanded Research Edition" zip + verification ledger, plus
   hand-written records for the two scanned books and the web lead.
   Run: node tools/build-atlas-data.js [atlas-extract-dir] [output-file]
   atlas-extract-dir is an unzipped copy of "Devi Atlas — Expanded Research Edition".
   Defaults: ./atlas-extract next to this script, output ../assets/atlas-data.js */
const fs = require('fs');
const vm = require('vm');
const path = require('path');

const SRC = process.argv[2] || process.env.ATLAS_SRC || path.join(__dirname, 'atlas-extract');
const OUT = process.argv[3] || process.env.ATLAS_OUT || path.join(__dirname, '..', 'assets', 'atlas-data.js');

/* ---------- 1. load atlas data (with the tags-as-string normalisation) ---------- */
const sb = { window: {} };
sb.globalThis = sb;
vm.createContext(sb);
vm.runInContext(fs.readFileSync(path.join(SRC, 'data.js'), 'utf8'), sb);
const raw = sb.window.ATLAS_DATA;
for (const k of ['deities', 'texts', 'hymns']) {
  raw[k].forEach(x => { if (typeof x.tags === 'string') x.tags = x.tags.split(/\s+/).filter(Boolean); });
}
vm.runInContext(fs.readFileSync(path.join(SRC, 'data', 'expansion.js'), 'utf8'), sb);
const A = sb.window.ATLAS_DATA;
const ledger = JSON.parse(fs.readFileSync(path.join(SRC, 'verification-ledger.json'), 'utf8'));
const L = {};
for (const e of ledger.entries) L[e.kind + ':' + e.id] = e;

/* ---------- 2. level dictionaries ---------- */
const EVIDENCE = {
  'primary-text-transcription': ['Primary-text transcription', 'मूल पाठ प्रतिलेखन', 'verified', 'The record rests on a transcription of the primary text itself.', 'यह प्रविष्टि मूल पाठ के प्रतिलेखन पर आधारित है।'],
  'text-transcription': ['Text transcription', 'पाठ प्रतिलेखन', 'verified', 'Names and verses follow a published text transcription.', 'नाम एवं श्लोक प्रकाशित पाठ-प्रतिलेखन के अनुसार हैं।'],
  'primary-text-collection': ['Primary-text collection', 'मूल पाठ संग्रह', 'verified', 'A collection of primary-text passages.', 'मूल पाठों का संग्रह।'],
  'user-scan-contents-verified': ['Scan contents verified', 'स्कैन से सत्यापित विषय-सूची', 'verified', 'The contents were checked directly against the uploaded scanned copy.', 'विषय-सूची अपलोड किए गए स्कैन से सीधे जाँची गई है।'],
  'temple-institution': ['Temple / institution source', 'मंदिर / संस्था स्रोत', 'verified', 'Information comes from a temple or institution.', 'सूचना किसी मंदिर या संस्था से है।'],
  'institutional-catalogue': ['Institutional catalogue', 'संस्थागत सूची', 'verified', 'Names follow an institutional catalogue record.', 'नाम एक संस्थागत सूची-अभिलेख के अनुसार हैं।'],
  'institutional-place-source': ['Institutional place source', 'संस्थागत स्थान-स्रोत', 'verified', 'A place or site is identified through an institutional source.', 'स्थान की पहचान एक संस्थागत स्रोत से है।'],
  'institutional-iconography-plus-textual-variants': ['Institutional iconography + textual variants', 'संस्थागत प्रतिमा-विज्ञान एवं पाठ-भेद', 'verified', 'Iconography and variants are documented by an institutional source.', 'प्रतिमा-विज्ञान एवं पाठ-भेद किसी संस्थागत स्रोत में प्रलेखित हैं।'],
  'scholarly-secondary-reproduction': ['Scholarly secondary reproduction', 'विद्वत् द्वितीयक (पुनरुत्पादन)', 'scholarly', 'Names and details follow a scholarly secondary work; check the edition it cites.', 'नाम एवं विवरण एक विद्वत् द्वितीयक ग्रंथ के अनुसार हैं; उसके उद्धृत संस्करण को देखें।'],
  'scholarly-secondary': ['Scholarly secondary', 'विद्वत् द्वितीयक', 'scholarly', 'Based on modern scholarly literature.', 'आधुनिक विद्वत् साहित्य पर आधारित।'],
  'scholarly-and-tradition-level': ['Scholarly + tradition-level', 'विद्वत् एवं परंपरा-स्तरीय', 'scholarly', 'Combines scholarly study with tradition-level description.', 'विद्वत् अध्ययन एवं परंपरा-स्तरीय विवरण का संयोजन।'],
  'scholarly-research-lead': ['Scholarly research lead', 'विद्वत् अनुसंधान सुराग', 'lead', 'A pointer into scholarship for further study.', 'अध्ययन के लिए विद्वत् साहित्य की ओर संकेत।'],
  'scholarly-reference-discovery': ['Scholarly reference discovery', 'विद्वत् संदर्भ-खोज', 'lead', 'A discovery route through scholarly references.', 'विद्वत् संदर्भों से आगे बढ़ने का मार्ग।'],
  'secondary-text-library': ['Secondary text library', 'द्वितीयक पाठ पुस्तकालय', 'scholarly', 'A secondary library or translation resource.', 'द्वितीयक ग्रंथालय या अनुवाद-स्रोत।'],
  'museum-collection-search': ['Museum collection search', 'संग्रहालय संग्रह खोज', 'scholarly', 'A museum or art-collection record.', 'संग्रहालय या कला-संग्रह का अभिलेख।'],
  'source-linked-scope-limited': ['Source-linked · scope-limited', 'स्रोत-लिंक · सीमित दायरा', 'limited', 'A named source is linked; it supports only the specific point it covers.', 'एक नामित स्रोत जुड़ा है; वह केवल उसी बिंदु का समर्थन करता है जिसके लिए दिया गया है।'],
  'tradition-level-summary': ['Tradition-level summary', 'परंपरा-स्तरीय सारांश', 'tradition', 'Describes what a tradition says, without independently verifying it.', 'परंपरा क्या कहती है, उसका वर्णन — स्वतंत्र सत्यापन नहीं।'],
  'research-lead': ['Research lead', 'अनुसंधान सुराग', 'lead', 'A lead for further study; not a verified statement.', 'आगे के अध्ययन का सुराग; सत्यापित कथन नहीं।'],
  'catalogue-research-lead': ['Catalogue research lead', 'सूची अनुसंधान सुराग', 'lead', 'A catalogue entry that needs further checking.', 'सूची-प्रविष्टि जिसकी आगे जाँच आवश्यक है।'],
  'catalogue-and-scholarly-reference': ['Catalogue + scholarly reference', 'सूची एवं विद्वत् संदर्भ', 'lead', 'Catalogue data together with a scholarly reference.', 'सूची-विवरण एवं विद्वत् संदर्भ।'],
  'scholarly-and-catalogue': ['Scholarly + catalogue', 'विद्वत् एवं सूची', 'scholarly', 'Scholarly references with catalogue data.', 'विद्वत् संदर्भ एवं सूची-विवरण।'],
  'bibliographic-research-lead': ['Bibliographic lead', 'ग्रंथ-सूची सुराग', 'lead', 'A book title or authorship lead that still needs verification.', 'पुस्तक या लेखक का सुराग जिसे अभी सत्यापित करना है।'],
  'screenshot-bibliographic-lead': ['Screenshot bibliographic lead', 'स्क्रीनशॉट ग्रंथ-सूची सुराग', 'lead', 'A book lead taken from a screenshot; not yet verified.', 'स्क्रीनशॉट से मिला पुस्तक-सुराग; अभी सत्यापित नहीं।'],
  'study-summary': ['Editorial study summary', 'संपादकीय अध्ययन-सारांश', 'scholarly', 'A short study definition written for this portal, not a quotation from a primary text.', 'इस पोर्टल के लिए लिखी गई संक्षिप्त अध्ययन-परिभाषा; किसी मूल ग्रंथ का उद्धरण नहीं।']
};
const PRACTICE = {
  'public-devotional': ['Public devotion', 'सार्वजनिक भक्ति', 'open', 'A public prayer, hymn or devotional reading is appropriate.', 'सार्वजनिक प्रार्थना, स्तोत्र या भक्ति-पाठ उपयुक्त है।'],
  'public-devotional-only': ['Public devotion only', 'केवल सार्वजनिक भक्ति', 'open', 'Only public devotional reading is indicated.', 'केवल सार्वजनिक भक्ति-पाठ संकेतित है।'],
  'public-devotional-and-study': ['Public devotion + study', 'सार्वजनिक भक्ति एवं अध्ययन', 'open', 'Devotional reading together with study notes.', 'भक्ति-पाठ एवं अध्ययन, दोनों।'],
  'study-and-public-devotion': ['Study + public devotion', 'अध्ययन एवं सार्वजनिक भक्ति', 'open', 'Read and study; simple public devotion is open to all.', 'अध्ययन करें; सरल सार्वजनिक भक्ति सबके लिए खुली है।'],
  'research-and-public-devotion': ['Research + public devotion', 'अनुसंधान एवं सार्वजनिक भक्ति', 'open', 'A research reference that also carries public devotional material.', 'अनुसंधान-संदर्भ, जिसमें सार्वजनिक भक्ति-सामग्री भी है।'],
  'study-only': ['Study only', 'केवल अध्ययन', 'open', 'An iconographic or textual reference for study; no practice procedure is given.', 'अध्ययन हेतु संदर्भ; कोई साधना-विधि नहीं दी गई है।'],
  'study-guide-only': ['Study guide only', 'केवल अध्ययन-मार्गदर्शिका', 'open', 'Use as a study guide, not as a ritual manual.', 'अध्ययन-मार्गदर्शिका के रूप में उपयोग करें, विधि-पुस्तिका के रूप में नहीं।'],
  'study-and-contemplation': ['Study + contemplation', 'अध्ययन एवं चिंतन', 'open', 'Read, reflect and contemplate.', 'पढ़ें, मनन करें और चिंतन करें।'],
  'study-and-basic-contemplation': ['Study + basic contemplation', 'अध्ययन एवं सरल चिंतन', 'open', 'Read and reflect simply.', 'पढ़ें और सरलता से मनन करें।'],
  'public-devotional-plus-lineage-bound': ['Public devotion; deeper practice needs a lineage', 'सार्वजनिक भक्ति; गहन साधना गुरु-परंपरा से', 'mixed', 'Simple public devotion is open; advanced mantra or ritual practice needs qualified lineage guidance.', 'सरल सार्वजनिक भक्ति खुली है; उन्नत मंत्र या कर्मकांड के लिए योग्य गुरु-परंपरा आवश्यक है।'],
  'public-stotra-plus-lineage-bound': ['Public stotra; advanced practice needs a lineage', 'सार्वजनिक स्तोत्र; उन्नत साधना गुरु-परंपरा से', 'mixed', 'The hymn is public; deeper practice is lineage-bound.', 'स्तोत्र सार्वजनिक है; गहन साधना गुरु-परंपरा से जुड़ी है।'],
  'research-only': ['Research only', 'केवल अनुसंधान', 'caution', 'A reference for research; not a practice guide.', 'अनुसंधान के लिए संदर्भ; साधना-मार्गदर्शिका नहीं।'],
  'review-needed': ['Review needed', 'समीक्षा आवश्यक', 'caution', 'No verified public practice procedure is supplied; check the named source and lineage first.', 'कोई सत्यापित सार्वजनिक साधना-विधि नहीं दी गई; पहले नामित स्रोत और परंपरा जाँचें।'],
  'lineage-bound': ['Lineage-bound', 'गुरु-परंपरा आवश्यक', 'closed', 'Advanced practice; learn only within a qualified living lineage.', 'उन्नत साधना; केवल योग्य जीवित गुरु-परंपरा में ही सीखें।'],
  'temple-guided': ['Temple-guided', 'मंदिर-निर्देशित', 'closed', 'Practice belongs to a temple setting and its guidance.', 'यह पद्धति मंदिर एवं उसके मार्गदर्शन से जुड़ी है।']
};
function humanize(code) {
  return String(code || '').replace(/[-_]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}
function evMeta(code) {
  if (!code) return null;
  if (EVIDENCE[code]) return code;
  return code;
}

/* ---------- 3. collections ---------- */
const COLLECTIONS = [
  { id: 'mahavidyas', glyph: '१०', en: 'Mahāvidyās & forms', hi: 'महाविद्याएँ एवं स्वरूप', blurb: 'The Ten Great Wisdoms and the forms that flow from them.', blurbHi: 'दस महाविद्याएँ और उनसे जुड़े स्वरूप।' },
  { id: 'devis', glyph: 'दे', en: 'Devī & goddess forms', hi: 'देवी एवं शक्ति-स्वरूप', blurb: 'Devī Māhātmya goddesses, regional Devīs and fierce protective forms.', blurbHi: 'देवीमाहात्म्य की देवियाँ, क्षेत्रीय देवियाँ और उग्र रक्षक स्वरूप।' },
  { id: 'shiva', glyph: 'शि', en: 'Śaiva & Bhairava', hi: 'शैव एवं भैरव', blurb: 'Śiva, the eight Bhairavas, the sixty-four Bhairavas and Murugan forms.', blurbHi: 'शिव, अष्टभैरव, चौंसठ भैरव एवं मुरुगन स्वरूप।' },
  { id: 'vaishnava', glyph: 'वि', en: 'Vaiṣṇava & avatāras', hi: 'वैष्णव एवं अवतार', blurb: 'Viṣṇu, the avatāras, Narasimha and Hanumān forms.', blurbHi: 'विष्णु, अवतार, नरसिंह एवं हनुमान स्वरूप।' },
  { id: 'ganapati', glyph: 'गं', en: 'Gaṇapati', hi: 'गणपति', blurb: 'Gaṇeśa and the thirty-two iconographic forms.', blurbHi: 'गणेश एवं बत्तीस स्वरूप।' },
  { id: 'devas', glyph: 'सु', en: 'Vedic devas & guardians', hi: 'वैदिक देव एवं रक्षक', blurb: 'Vedic devas, planetary grahas, solar deities, Dikpālas and regional deities.', blurbHi: 'वैदिक देव, नवग्रह, आदित्य, दिक्पाल एवं क्षेत्रीय देव।' },
  { id: 'rosters', glyph: '६४', en: 'Sacred rosters', hi: 'पवित्र सूचियाँ', blurb: 'Source-specific sacred lists: 64 Yoginīs, 64 Bhairavas, 51 Pithas, Mātṛkās, Navadurgā and more.', blurbHi: 'स्रोत-आधारित पवित्र सूचियाँ: ६४ योगिनी, ६४ भैरव, ५१ पीठ, मातृकाएँ, नवदुर्गा इत्यादि।' },
  { id: 'scriptures', glyph: 'ग्र', en: 'Scriptures & texts', hi: 'ग्रंथ एवं शास्त्र', blurb: 'Purāṇas, Tantras, Vedas, Itihāsa and study editions.', blurbHi: 'पुराण, तंत्र, वेद, इतिहास एवं अध्ययन-संस्करण।' },
  { id: 'hymns', glyph: 'स्तु', en: 'Hymns & stotras', hi: 'स्तोत्र एवं पाठ', blurb: 'Stotras, kavachas, hṛdaya texts and sahasranāmas.', blurbHi: 'स्तोत्र, कवच, हृदय एवं सहस्रनाम।' },
  { id: 'readings', glyph: 'पा', en: 'Reading passages', hi: 'पठन-अंश', blurb: 'Short passages with Sanskrit, transliteration and plain English.', blurbHi: 'संस्कृत, लिप्यंतरण एवं सरल अंग्रेज़ी के साथ छोटे अंश।' },
  { id: 'glossary', glyph: 'शब्द', en: 'Glossary', hi: 'शब्दावली', blurb: 'Key terms in Tantra and Śākta study.', blurbHi: 'तंत्र एवं शाक्त अध्ययन के प्रमुख शब्द।' },
  { id: 'library', glyph: 'पु', en: 'Library & leads', hi: 'पुस्तकालय एवं सुराग', blurb: 'Books and web leads examined for this portal — what they hold and how to use them.', blurbHi: 'इस पोर्टल के लिए जाँची गई पुस्तकें एवं वेब-सुराग — उनमें क्या है और उपयोग कैसे करें।' },
  { id: 'sources', glyph: 'स्रो', en: 'Source register', hi: 'स्रोत-सूची', blurb: 'Where names, texts and iconography come from.', blurbHi: 'नाम, ग्रंथ एवं प्रतिमा-विज्ञान के स्रोत।' }
];

function colForDeity(d) {
  const g = d.group || '';
  if (/^Ten Mahāvidyās$|^Mātaṅgī forms$|^Tara forms$|^Tara and Tripura forms$|^Sri Vidya forms$/.test(g)) return 'mahavidyas';
  if (/Yogini roster|Pitha roster|^Bhairava groups$|^64 Bhairavas - Group|^Saptamātṛkās$|^Navadurgā$|^Ashta Lakshmi roster$|^Sacred groups$/.test(g)) return 'rosters';
  if (/^Śaiva & Bhairava$|^Eight Bhairavas$|^Major Shiva forms$|^Shaiva fierce forms$|^Śaiva & Murugan$|^Skanda, Karttikeya and Murugan forms$/.test(g)) return 'shiva';
  if (/^Viṣṇu avatāras$|^Vaiṣṇava deities$|^Vishnu avatar traditions$|^Narasimha forms$|^Hanuman forms$/.test(g)) return 'vaishnava';
  if (/^Thirty-two Gaṇapati forms$/.test(g)) return 'ganapati';
  if (/^Durgā, Caṇḍī|^Other Devī traditions$|^Deity form groups$|^Regional Devī traditions$|^Regional Devi forms$|^Devi forms$|Shakta Pitha and regional Devi forms|Devi forms and Shakti Pitha traditions|Regional and Puranic Devi forms|^Shakta fierce forms$|^Matrika roster variants$/.test(g)) return 'devis';
  // individual-format groups
  if (/^Vedic|^Navagraha$|^Dvadasha Adityas$|^Ashta Dikpalas$|^Guru & regional traditions$|^Regional traditions$|^Guardian of wealth|^Vaishnava deity and vehicle$/.test(g)) return 'devas';
  return 'devas';
}
/* a few names that sit in catch-all groups need a better home */
const NAME_COL = {
  'gaṇapati-gaṇeśa': 'ganapati', 'ganapati': 'ganapati', 'ganesha': 'ganapati',
  'śiva': 'shiva', 'shiva': 'shiva',
  'sarasvatī': 'devis', 'sarasvati': 'devis', 'lakṣmī': 'devis', 'lakshmi': 'devis'
};

const records = [];
const seen = new Set();
function pushRec(r) {
  const key = r.kind + ':' + r.id;
  if (seen.has(key)) return;
  seen.add(key);
  records.push(r);
}
function clean(s) { return s == null ? '' : String(s); }

for (const d of A.deities) {
  const lg = L['deity:' + d.id] || {};
  const col = NAME_COL[d.id] || NAME_COL[String(d.name || '').toLowerCase()] || colForDeity(d);
  pushRec({
    id: d.id, kind: 'deity', col,
    name: clean(d.name), original: clean(d.original), subtitle: clean(d.subtitle),
    group: clean(d.group), tags: d.tags || [],
    intro: clean(d.intro), benefits: clean(d.benefits || lg.benefits || ''),
    practice: clean(d.practiceNote || lg.practiceNote),
    practiceLevel: clean(d.practiceLevel || lg.practiceLevel),
    evidence: clean(d.evidenceLevel || lg.evidenceLevel),
    sourceUrl: clean(d.sourceUrl || lg.sourceUrl), sourceNote: clean(d.sourceNote || lg.sourceNote),
    status: clean(d.status || d.verified), parentId: d.parentId || '', relatedIds: d.relatedIds || [],
    relatedTexts: clean(d.relatedTexts), order: d.order || 0
  });
}
for (const x of A.texts) {
  const lg = L['text:' + x.id] || {};
  pushRec({
    id: x.id, kind: 'text', col: /Private scan|Mantra Mahodadhi|Mātaṅgī evam/i.test((x.status || '') + ' ' + x.name) ? 'library' : 'scriptures',
    name: clean(x.name), original: clean(x.original), subtitle: clean(x.subtitle || x.description),
    group: clean(x.group), tags: x.tags || [],
    intro: clean(x.description || x.subtitle), benefits: clean(x.benefits || ''),
    practice: clean(x.practiceNote || lg.practiceNote),
    practiceLevel: clean(x.practiceLevel || lg.practiceLevel),
    evidence: clean(x.evidenceLevel || lg.evidenceLevel),
    sourceUrl: clean(x.sourceUrl || lg.sourceUrl), sourceNote: clean(x.sourceNote || lg.sourceNote),
    status: clean(x.status), parentId: '', relatedIds: [],
    chapters: Array.isArray(x.chapters) ? x.chapters : null
  });
}
for (const h of A.hymns) {
  const lg = L['hymn:' + h.id] || {};
  pushRec({
    id: h.id, kind: 'hymn', col: 'hymns',
    name: clean(h.name), original: clean(h.original), subtitle: clean(h.subtitle),
    group: clean(h.group), tags: h.tags || [],
    intro: clean(h.description || h.subtitle), benefits: clean(h.benefits || ''),
    practice: clean(h.practiceNote || lg.practiceNote),
    practiceLevel: clean(h.practiceLevel || lg.practiceLevel),
    evidence: clean(h.evidenceLevel || lg.evidenceLevel),
    sourceUrl: clean(h.sourceUrl || lg.sourceUrl), sourceNote: clean(h.sourceNote || lg.sourceNote),
    status: clean(h.status), deity: clean(h.deity), parentId: '', relatedIds: []
  });
}
for (const r of A.readings) {
  const lg = L['passage:' + r.id] || {};
  pushRec({
    id: r.id, kind: 'reading', col: 'readings',
    name: clean(r.name), original: clean(r.original), subtitle: clean(r.kind),
    group: clean(r.kind), tags: String(r.topics || '').split(/\s+/).filter(Boolean),
    intro: clean(r.english), benefits: '', practice: '', practiceLevel: 'study-and-contemplation', evidence: clean(r.evidenceLevel || lg.evidenceLevel || 'primary-text-transcription'),
    sourceUrl: clean(r.sourceUrl), sourceNote: clean(r.note), status: clean(r.citation),
    iast: clean(r.iast), citation: clean(r.citation), parentId: '', relatedIds: []
  });
}
for (const g of A.glossary) {
  pushRec({
    id: 'term-' + g[0], kind: 'term', col: 'glossary',
    name: clean(g[1]), original: clean(g[2]), subtitle: clean(g[0]),
    group: 'Glossary', tags: [g[0]], intro: clean(g[3]), benefits: '', practice: '', practiceLevel: '', evidence: 'study-summary',
    sourceUrl: '', sourceNote: '', status: '', parentId: '', relatedIds: []
  });
}
for (const s of A.sources) {
  const id = s.id || 'src-' + String(s.name || s.url).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
  pushRec({
    id, kind: 'source', col: 'sources',
    name: clean(s.name), original: '', subtitle: clean(s.url ? s.url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/.*$/, '') : ''),
    group: 'Source register', tags: [], intro: clean(s.note), benefits: '', practice: '', practiceLevel: '', evidence: '',
    sourceUrl: clean(s.url), sourceNote: '', status: '', parentId: '', relatedIds: []
  });
}

/* ---------- 4. curated records: the two scanned books + the web lead ---------- */
const SHRIMALI_CHAPTERS = [
  [1, 'प्रस्तावना', 'Introduction', 7],
  [2, 'क्या है तांत्रिक साधना?', 'What is Tāntrika sādhanā?', 10],
  [3, 'तंत्र, योग और ध्यान', 'Tantra, Yoga and meditation', 13],
  [4, 'आगम–निगम–रहस्य', 'Āgama, Nigama and their secrets', 24],
  [5, 'साधना–शब्द–रहस्य', 'The meaning of the word sādhanā', 29],
  [6, 'तांत्रिक साधनाओं का वैज्ञानिक रहस्य', 'The "scientific" rationale claimed for Tāntrika sādhanā', 37],
  [7, 'मातंग शिव की महाशक्ति मातंगी', 'Mātaṅgī, the great power of Mātaṅga Śiva', 42],
  [8, 'सदाशिव पुरुष की महाशक्ति कमला', 'Kamalā, the great power of Sadāśiva', 49],
  [9, 'भारत वर्ष के प्रधान शक्ति–पीठ', 'The principal Śakti Pīṭhas of India', 56],
  [10, 'तांत्रिक साधना में अनिवार्य है', 'What is essential in Tāntrika sādhanā', 62],
  [11, 'साधना को गुप्त रखने का महत्त्व', 'Why sādhanā is kept secret', 69],
  [12, 'शक्ति–रहस्य', 'The mystery of Śakti', 79],
  [13, 'सिद्धि मिले तो कैसे?', 'How is success (siddhi) attained?', 85],
  [14, 'साधना पद्धति में हवन विधान', 'Homa rules in the sādhanā method', 87],
  [15, 'मुद्रा तंत्र', 'Mudrā Tantra', 90],
  [16, 'मंत्र योग', 'Mantra Yoga', 103],
  [17, 'मातंगी की तांत्रिक साधनाएँ', 'Tāntrika sādhanās of Mātaṅgī', 107],
  [18, 'कमला की तांत्रिक साधनाएँ', 'Tāntrika sādhanās of Kamalā', 131]
];
pushRec({
  id: 'book-shrimali-matangi-kamala', kind: 'book', col: 'library',
  name: 'मातंगी एवं कमला तांत्रिक साधनाएँ', original: 'मातंगी एवं कमला तांत्रिक साधनाएँ',
  subtitle: 'Mātaṅgī evam Kamalā Tāntrika Sādhanāeṃ — a Hindi sādhanā manual by Pt. Radhakrishna Shrimali',
  subtitleHi: 'मातंगी एवं कमला तांत्रिक साधनाएँ — पं. राधाकृष्ण श्रीमाली की हिंदी साधना पुस्तक',
  group: 'Private study copy · Hindi', tags: ['matangi', 'kamala', 'shrimali', 'hindi', 'sadhana', 'book'],
  intro: 'A modern Hindi book by Pt. Radhakrishna Shrimali on Tāntrika sādhanā, with dedicated chapters on Mātaṅgī and Kamalā followed by a sequence of ritual methods. The copy examined for this portal is a 132-page image scan of the printed book (no text layer). Only a chapter guide and study notes are kept here — the book itself is not republished.',
  benefits: 'The book presents sādhanā as a disciplined path and links Mātaṅgī with speech, arts and wisdom, and Kamalā with abundance and grace. Its promises of results are traditional claims, not verified outcomes.',
  practice: 'Chapters 1–16 are study material on tantra, mantra and ritual context. Chapters 17–18 contain ritual procedures — these are lineage-bound practices and should never be attempted from a book alone.',
  practiceLevel: 'lineage-bound', evidence: 'user-scan-contents-verified',
  sourceUrl: '', sourceNote: 'Private copy: 132-page image scan (watermarked "Copyrighted material"), no text layer. Chapter list checked on image page 2. Modern copyrighted book — not republished.',
  status: 'Scanned book · chapter guide', parentId: '', relatedIds: ['matangi', 'kamala', 'matangi-kamala'],
  chapters: SHRIMALI_CHAPTERS.map(c => ({ number: c[0], title: c[1], titleEn: c[2], page: c[3] })),
  book: {
    author: 'पं. राधाकृष्ण श्रीमाली (Pt. Radhakrishna Shrimali)', language: 'Hindi', scanPages: 132, printedPages: '132+',
    rights: 'Modern copyrighted book. Not republished; chapter titles, page numbers and original study notes only.',
    companion: ['धूमावती एवं बगलामुखी तांत्रिक साधनाएँ', 'छिन्नमस्ता एवं त्रिपुरभैरवी तांत्रिक साधनाएँ', 'षोडशी एवं भुवनेश्वरी तांत्रिक साधनाएँ', 'महाकाली एवं तारा तांत्रिक साधनाएँ']
  }
});

const mmRec = A.texts.find(x => x.id === 'mantramahodadhi');
const MM_CHAPTERS = (mmRec && mmRec.chapters ? mmRec.chapters : []).map(c => ({
  number: c.number, title: c.title, summary: c.summary, covered: c.number <= 10
}));
pushRec({
  id: 'book-mantramahodadhi', kind: 'book', col: 'library',
  name: 'मन्त्रमहोदधिः — Mantramahodadhi', original: 'मन्त्रमहोदधिः',
  subtitle: "Mahīdhara's mantra compendium with the Naukā commentary and Aritra Hindi exposition, ed. Dr. Sudhakar Malaviya",
  subtitleHi: 'महीधर विरचित मन्त्रमहोदधिः — \'नौका\' संस्कृत टीका एवं \'अरित्र\' हिंदी व्याख्या सहित',
  group: 'Private study copy · Sanskrit + Hindi', tags: ['mahidhara', 'mantra', 'tantra', 'nyasa', 'yantra', 'book'],
  intro: "Mantramahodadhi ('Ocean of Mantras') is a classical Sanskrit compendium of mantras, nyāsa, yantra and ritual arranged in 25 tarangas (waves). This portal examined the Chaukhamba Sanskrit Pratishthan edition edited by Dr. Sudhakar Malaviya, with Mahīdhara's own Naukā commentary and the Aritra Hindi exposition. The 465-page image scan holds tarangas 1–10 (ending with the Bagalāmukhī mantra on printed p. 390); tarangas 11–25 are not part of the scan.",
  benefits: 'A classical reference work for mantra study. Its promised results belong to the text\u2019s own tradition and are not established effects.',
  practice: 'Use as a reference for textual study. Nyāsa, prayoga and shatkarma procedures (taranga 25) are not public how-to material and require qualified lineage guidance.',
  practiceLevel: 'lineage-bound', evidence: 'user-scan-contents-verified',
  sourceUrl: '', sourceNote: 'Private copy: 465-page image scan, Adobe Acrobat 9 (2012), no text layer. Title page and contents verified by rendering the pages. Modern copyrighted edition (reprint 2009) — not republished.',
  status: 'Scanned book · taranga map (scan covers 1–10 of 25)', parentId: '', relatedIds: ['mantramahodadhi', 'kali', 'tara', 'bagalamukhi'],
  chapters: MM_CHAPTERS,
  book: {
    author: 'महीधर (Mahīdhara)', editor: 'डॉ. सुधाकर मालवीय (Dr. Sudhakar Malaviya), Banaras Hindu University',
    commentary: 'Naukā (Sanskrit, by the author) + Aritra (Hindi exposition)',
    publisher: 'Chaukhamba Sanskrit Pratishthan, Delhi', series: 'Vrajajivan Prachyabharati Granthamala 83',
    edition: 'Reprint 2009 · ₹500', language: 'Sanskrit + Hindi', scanPages: 465, printedThrough: 390,
    rights: 'Modern copyrighted edition. Not republished; chapter topics and original study notes only.'
  }
});
pushRec({
  id: 'lead-matangi-wordpress', kind: 'source', col: 'library',
  name: 'Matangi Devi — "Matangi Mantra Sadhana Meditation" (WordPress)',
  subtitle: 'matangidevi.wordpress.com · devotional blog post, 13 Feb 2023 (updated 27 Jan 2026)',
  group: 'Web lead · use with caution', tags: ['matangi', 'mantra', 'sadhana', 'web lead'],
  intro: 'A blog post on the "Matangi Devi" WordPress site by "10 Maha Mahavidhya 10 Great Goddess". It introduces Mātaṅgī as goddess of speech, music and the arts, then gives a popular-level sadhana procedure (materials, mula mantra "Om Hreem klim hum matangai phat swaha", nyāsa and dhyāna verses) and repeats it as a second version.',
  benefits: 'The post makes strong claims — shatkarma powers such as Vashikaran, Uchatan and Maran, "ashtasiddhi", and worldly attraction. These conflict with this portal\u2019s safety stance and are not repeated as instruction.',
  practice: 'Do not follow ritual instructions from this post. Vashikaran, uchatan and maran rites are harmful practices; the site has no sources and sells yantras and malas.',
  practiceLevel: 'research-only', evidence: 'tradition-level-summary',
  sourceUrl: 'https://matangidevi.wordpress.com/2023/02/13/matangi-devi-mantra-sadhana-meditation/',
  sourceNote: 'Commercial devotional blog; no citations; affiliate links to its own yantra and mala products; comments closed. Logged as a tradition-level lead only — its procedure is summarised critically on the Mātaṅgī study page (How to worship → sādhana sheet), with coercive rites and product links left out; nothing in it is treated as verified instruction.',
  status: 'Web lead · caution', parentId: '', relatedIds: ['matangi']
});

/* ---------- 5. compact + write ---------- */
const out = {
  meta: {
    built: new Date().toISOString().slice(0, 10),
    source: 'Devi Atlas — Expanded Research Edition v0.9.0-research, normalised and merged for Devi Knowledge Portal',
    counts: {}
  },
  collections: COLLECTIONS,
  evidence: EVIDENCE,
  practice: PRACTICE,
  records
};
const kinds = {};
for (const r of records) { kinds[r.kind] = (kinds[r.kind] || 0) + 1; }
for (const c of COLLECTIONS) out.meta.counts[c.id] = records.filter(r => r.col === c.id).length;
out.meta.counts.total = records.length;
out.meta.counts.kinds = kinds;

const js = '/* Devi Knowledge Portal — encyclopedia data (generated).\n   Source: "Devi Atlas — Expanded Research Edition" v0.9.0-research (normalised),\n   plus curated records for the two scanned books and the web lead.\n   Do not edit by hand; rebuild with tools/build-atlas-data.js. */\nwindow.ATLAS_DATA = ' + JSON.stringify(out) + ';\n';
fs.writeFileSync(OUT, js, 'utf8');
console.log('records:', records.length, '| kinds:', JSON.stringify(kinds));
console.log('collections:', JSON.stringify(out.meta.counts));
console.log('size KB:', Math.round(js.length / 1024));
// sanity: missing evidence/practice among deities etc.
const noEv = records.filter(r => ['deity', 'text', 'hymn', 'reading'].includes(r.kind) && !r.evidence);
const noPr = records.filter(r => ['deity', 'text', 'hymn'].includes(r.kind) && !r.practiceLevel);
const unknownEv = [...new Set(records.map(r => r.evidence).filter(c => c && !EVIDENCE[c]))];
const unknownPr = [...new Set(records.map(r => r.practiceLevel).filter(c => c && !PRACTICE[c]))];
console.log('missing evidence:', noEv.length, noEv.slice(0, 8).map(r => r.kind + ':' + r.id + '=' + r.group).join(' | '));
console.log('missing practice:', noPr.length, noPr.slice(0, 8).map(r => r.kind + ':' + r.id).join(' | '));
console.log('unknown evidence codes:', unknownEv.join(', '), '| unknown practice codes:', unknownPr.join(', '));
