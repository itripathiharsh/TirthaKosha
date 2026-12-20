# Devi Knowledge Portal — v2 rebuild

A static, no-build website (plain HTML, CSS and JavaScript) that rebuilds the
original single-file *Devi Knowledge Portal* from the ground up as a more
"premium" study library — new layout, new interactive components, real motion —
and expands its study data.

## Files

| Path | Purpose |
| --- | --- |
| `index.html` | App shell: fixed glass header with search + **language switcher**, hero with canvas + mandala, **interactive wheel**, catalogue, ask band, detail view, guide view, search overlay, **first-visit language gate**, toast. All static text carries `data-i18n` hooks |
| `assets/styles.css` | Design system v2 — deep indigo/aubergine palette with gold & rose accents, per-entry accent colours, motion keyframes, language switcher + gate, Devanagari typography for `html[lang="hi"]`, responsive + reduced-motion + print rules |
| `assets/data.js` | Curated study data (`window.DEVI_DATA`): 11 entries, 80 additional verified stotra links, research library (English source data — never translated in place) |
| `assets/i18n.js` | Interface string packs (`window.DEVI_I18N.strings.en` / `.hi`) and the `languages` list that drives the gate and the switcher |
| `assets/i18n-hi-content.js` | Hindi study content (`DEVI_I18N.content.hi`): entry subtitle / intro / overview / benefits / practice / safety / note, the study guide, research-library descriptions |
| `assets/app.js` | Hash router, i18n engine (`t()`, `tr()`, `locEntry()`, `applyLang()`), language gate + switcher, and all interactive components (wheel selector, search overlay, filters with sliding indicator, spotlight/tilt cards, animated tabs, reveals, count-up, particle canvas, study list, question generator) |

No dependencies, no build step. Open `index.html` in a browser, or host the
folder on any static host.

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
  `dkp-saved-v1`), deep-linkable URLs, focus-visible states, keyboard support,
  `prefers-reduced-motion` fallback and print styles.

**Study guide** (`#/guide`): where to start, the ten Mahāvidyās at a glance
table, how to read source labels, claims vs evidence, beginner safety, research
library — with an on-page table of contents.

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
