# Devi Knowledge Portal — v2 rebuild

A static, no-build website (plain HTML, CSS and JavaScript) that rebuilds the
original single-file *Devi Knowledge Portal* from the ground up as a more
"premium" study library — new layout, new interactive components, real motion —
and expands its study data.

## Files

| Path | Purpose |
| --- | --- |
| `index.html` | App shell: fixed glass header with search + **language switcher**, hero with canvas + mandala, **interactive wheel**, **collections bento**, catalogue, ask band, detail view, guide view, **encyclopedia view**, **record view**, search overlay, **first-visit language gate**, toast. All static text carries `data-i18n` hooks |
| `assets/styles.css` | Design system v2 — deep indigo/aubergine palette with gold & rose accents, per-entry accent colours, motion keyframes, language switcher + gate, encyclopedia shelf + record styles, Devanagari typography for `html[lang="hi"]`, responsive + reduced-motion + print rules |
| `assets/data.js` | Curated study data (`window.DEVI_DATA`): 11 entries, 80 additional verified stotra links, research library (English source data — never translated in place) |
| `assets/atlas-data.js` | Generated encyclopedia data (`window.ATLAS_DATA`): 595 records in 13 collections — deities, texts, hymns, readings, glossary, books examined and source register, each with an evidence level and (where applicable) a practice-guidance level. Built file — edit the sources, then rebuild |
| `tools/build-atlas-data.js` | Node script that turns the research Atlas extract into `assets/atlas-data.js` (see *Rebuilding the encyclopedia data*) |
| `assets/i18n.js` | Interface string packs (`window.DEVI_I18N.strings.en` / `.hi`) and the `languages` list that drives the gate and the switcher |
| `assets/i18n-hi-content.js` | Hindi study content (`DEVI_I18N.content.hi`): entry subtitle / intro / overview / benefits / practice / safety / note, the study guide, research-library descriptions |
| `assets/app.js` | Hash router, i18n engine (`t()`, `tr()`, `locEntry()`, `applyLang()`), language gate + switcher, and all interactive components (wheel selector, search overlay, filters with sliding indicator, spotlight/tilt cards, animated tabs, reveals, count-up, particle canvas, study list, question generator) |

No dependencies, no build step. Open `index.html` in a browser, or host the
folder on any static host.

Source repository: <https://github.com/itripathiharsh/TirthaKosha> (the contents
of this folder are the repository root).

## Publish

- **Netlify (drag & drop):** go to app.netlify.com → *Add new site* → *Deploy
  manually* → drag this whole `devi-knowledge-portal` folder. It serves
  `index.html` at the root.
- **Any other static host:** upload the folder as-is.
- **Cloudflare Workers (static assets):** the folder includes `wrangler.jsonc`
  (assets-only Worker named `devi-knowledge-portal`, no build step). Run
  `npx wrangler login` once, then `npx wrangler deploy` from inside this folder
  to publish to `https://devi-knowledge-portal.<your-workers-subdomain>.workers.dev`.
  `.assetsignore` keeps the README and config files out of the upload.

## What is in the data

- **10 Mahāvidyās** in traditional order (Kālī → Kamalā) + **Maṅgala-Caṇḍikā
  Stotram** = 11 curated entries, each with: name and Devanāgarī, aliases,
  subtitle, intro, overview, books/Tantras, stotras, benefits, practice,
  safety note, original-language links and English/scholarship links. This is
  the original site's content, kept verbatim.
- **80 additional stotra links** from the Sanskrit Documents Daśamahāvidyā
  index (`https://sanskritdocuments.org/dashamahavidya`), grouped per goddess
  with IAST title + Devanāgarī title (e.g. Kālī: Ādyā Stotram, Kālī Tāṇḍava
  Stotram, Kālī Dhyānam…; Tripurasundarī: Lalitā Sahasranāma, Pañcaratna
  Stotram…). These are *original-language research leads*; recensions still
  need checking, as the site always advises.
- **Research library:** Sanskrit Documents Daśamahāvidyā index and Muktabodha
  Sanskrit Digital Library.

To edit or add entries, edit `assets/data.js` — entries follow the same field
names as the original site.

## What the v2 rebuild adds

**Home**
- Full-width **hero**: animated particle canvas, slow-rotating Śrī-yantra-style
  SVG mandala, floating Devanāgarī glyphs, glowing colour fields, shimmering
  headline, staggered entrance, scroll cue and **count-up statistics**.
- **Interactive wheel of the ten Mahāvidyās** — a rotating 10-node wheel with
  ornamental SVG rings and tick marks. Pick a node (click, dot, prev/next
  buttons or ← → keys) and the wheel turns to that goddess, the centre glyph
  swaps, the halo takes her accent colour, and a detail preview slides in with
  quick facts, "Open study page" and save button.
- **Catalogue** with a search bar, a sliding-pill filter (All, Ten Mahāvidyās,
  Stotras, My study list) and **spotlight + 3D-tilt cards** in per-entry accent
  colours that stagger in.
- **Ask band**: general study-question box with copy-to-clipboard, research
  library links, and a guide teaser card.

**Search overlay** (header button, catalogue bar, `Ctrl/⌘ K`, or `/`)
- Command-palette style dialog with diacritic-insensitive search across names,
  aliases, overview, books, stotras and the extra links; name matches rank
  first. `↑ ↓` to move, `Enter` to open, `Esc` to close (and apply what you
  typed to the catalogue).

**Study pages** (`#/kali`, `#/tara`, …)
- Split-word animated title, accent-coloured aura and rotating symbol plate.
- Sticky tab bar with a **sliding underline indicator** and arrow-key support:
  Overview, Books & Tantras, Stotras & texts, Benefits & meaning, How to
  worship, Original language.
- Result rows fade up in sequence; prev/next pager; per-topic study-question
  box with a copy button and confirmation toast.

**Global**
- Scroll-progress bar, cursor light, reveal-on-scroll, glass header on scroll,
  back-to-top button, animated mobile menu, toast notifications, bookmark pop
  animation, **My study list** saved in the browser (`localStorage` key
  `dkp-saved-v1`; saved encyclopedia records use `dkp-saved-atlas-v1`),
  deep-linkable URLs (`#/encyclopedia/mahavidyas`, `#/record/deity/kali`),
  focus-visible states, keyboard support,
  `prefers-reduced-motion` fallback and print styles.

**Study guide** (`#/guide`): where to start, the ten Mahāvidyās at a glance
table, how to read source labels, claims vs evidence, beginner safety, research
library — with an on-page table of contents.

## Encyclopedia (595 records, 13 collections)

The research Atlas supplied for this portal is merged into the site as a
source-labelled reference shelf that sits alongside the 11 curated study
entries.

- **Home → collections bento:** 13 tiles (Mahāvidyās 19, Deities & forms 39,
  Śiva 34, Viṣṇu & Kṛṣṇa 24, Gaṇapati 33, Devas 42, Sacred rosters 206,
  Scriptures 56, Hymns 24, Readings 9, Glossary 40, Books examined 2, Source
  register 64) and a fifth hero statistic. Each tile opens
  `#/encyclopedia/<collection>`.
- **Encyclopedia shelf** (`#/encyclopedia`): search box (diacritic-insensitive,
  so `matangi` finds *Mātaṅgī*), sort (curated order / A–Z / by group), kind
  filter (deity, text, hymn, reading, glossary, source, book guide),
  horizontally scrolling collection chips, a **Saved** toggle and a
  *Load more* button (48 records per page). Filters update the URL with
  `replaceState`, so the back button is not flooded.
- **Every record card** shows its kind, Devanāgarī name where the record has
  one, a one-line subtitle, and up to two badges — **evidence level**
  (verified · scholarly · lead · limited · tradition) and **practice guidance**
  (open · mixed · caution · closed). Records that have no practice guidance in
  the source data (most hymns, glossary terms and sources, several texts) show
  no practice badge rather than an invented one.
- **Record page** (`#/record/<kind>/<id>`): hero with accent plate, the
  original-language line, evidence + practice explanations, about /
  traditional associations, edition details and a chapter guide for the two
  examined books, practice & safety callout, evidence & source, related
  records (linked deities, child forms, hymns addressed to the deity),
  curated study-page link where the topic has one (Kālī, Tārā…), and a
  ready-to-copy study question. Marks from the scanned books are shown
  honestly: the Śrimali *Mātaṅgī–Kamalā* guide lists all 18 chapters with page
  numbers; the *Mantramahodadhi* guide marks tarangas 1–10 as *in the scanned
  copy* and 11–25 as *not in this scan*.
- **Search overlay:** results now list curated study entries first, then an
  *Encyclopedia* section (up to 24 matches) with a *more matches* footer that
  opens the encyclopedia pre-filtered to the query. With an empty query the
  overlay still lists only the 11 curated entries.
- **Saving:** cards and record pages have a bookmark button that saves into
  `dkp-saved-atlas-v1` (separate from the curated `dkp-saved-v1`). The study
  list (`#/saved`) counts both and links to `#/encyclopedia/saved`.
- **Languages:** the encyclopedia *interface* (headings, buttons, badges,
  collection names, kind labels, notes) and the Atlas evidence/practice labels
  are translated into Hindi. The record text itself (introductions,
  associations, source notes, chapter titles) stays in English, and a note on
  the shelf says so when the interface is not English.

### Rebuilding the encyclopedia data

`assets/atlas-data.js` is generated; do not edit it by hand. With the research
Atlas extract (its `data.js`, `data/expansion.js`, `data/library.js`) in a
folder, run from this directory:

```
node tools/build-atlas-data.js "<path to atlas-extract>" "assets/atlas-data.js"
```

Both arguments are optional (defaults: `./atlas-extract` and
`../assets/atlas-data.js`; the environment variables `ATLAS_SRC` and
`ATLAS_OUT` override them too).

### Source handling

- **Two private book scans** (Śrimali, *Śrī Mātaṅgī–Kamalā* companion volume;
  *Mantramahodadhi* of Mahīdhara) are **not** in this repository and are not
  republished. The site carries a rights note, edition details and a
  chapter/taranga guide only — no page text, no translations.
- **A commercial WordPress blog post** about Mātaṅgī is kept as a
  `tradition-level-summary` **lead only** (marked *research only* / caution).
  Its ritual instructions and claims (vashikaran-style framing, yantra/mala
  sales) are not imported.
- Evidence and practice codes come from the Atlas verification ledger; the
  build script fails if a record references an unknown code.

## Languages (English + हिन्दी)

The whole interface and the study content are available in **English** and
**Hindi**. Names (Kālī, Tārā…), Devanāgarī titles, book and stotra titles and
all links always stay in their source form.

- **First visit:** a language gate opens over the page — *Choose your language /
  अपनी भाषा चुनें* — with one card per language (native name + short
  description in that language). The browser's preferred language
  (`navigator.languages`) is pre-selected, so a Hindi browser sees Hindi
  immediately and an English browser sees English. Choosing a card (or
  *Continue in English*) stores the choice and closes the gate; `Esc` closes it
  without storing anything.
- **Any time after:** the globe button in the header (**EN / हिं**) opens a menu
  of languages. Switching re-renders the visible page in place — it keeps you
  on the same study page and even on the same tab — and shows a short toast.
- **Remembered:** the choice is saved in `localStorage` under `dkp-lang-v1`, so
  the gate only appears once per device. `<html lang>` and the meta description
  follow the active language, and search matches text in the active language
  (e.g. searching "रूपांतरण" finds Kālī).
- **Study questions stay English.** The home question box and every study
  page's *Study question* are generated in English on purpose, so the text can
  be pasted into any AI assistant or given to a teacher. Only the surrounding
  labels are translated.
- **Fonts:** Hindi body text uses Noto Sans Devanagari and headings use Noto
  Serif Devanagari (both loaded from Google Fonts, falling back to Nirmala UI
  / Mangal offline).

### Adding or editing a language

1. Add an entry to `languages` in `assets/i18n.js` (e.g.
   `{ code: 'mr', native: 'मराठी', english: 'Marathi', short: 'MR', htmlLang: 'mr', desc: '…' }`).
2. Add a matching string pack `strings.<code>` with the same keys as
   `strings.en` — anything missing falls back to English automatically.
3. Optional: add study content in `assets/i18n-<code>-content.js`
   (`DEVI_I18N.content.<code> = { entries, guide, library }`, same shape as
   `assets/i18n-hi-content.js`) and load that file in `index.html` before
   `assets/app.js`.

To revise the Hindi translation, edit `assets/i18n.js` (interface strings) or
`assets/i18n-hi-content.js` (study text) — `assets/data.js` stays the English
source of truth.

## Notes

- The "Private source catalogue" link in the original data points to a private
  ChatGPT space; it is kept as a private source lead and labelled accordingly.
- Fonts (Cormorant Garamond, Inter, Noto Serif Devanāgarī, Noto Sans/Serif
  Devanagari) load from Google Fonts; the site falls back to Georgia / system
  sans / Nirmala UI offline.
- All content remains a curated learning resource; it does not claim to
  contain every book or a complete translation of every Tantra.
- Traditional claims are labelled as tradition, not as guarantees; advanced or
  initiation-bound practices are flagged and are never presented as do-it-yourself
  instructions. Primary texts, scholarship and tradition-level summaries are
  kept distinct on every encyclopedia record.
- Uploaded PDF scans and the Atlas extract stay out of the repository
  (`.gitignore` excludes `*.pdf` and `uploads/`).
