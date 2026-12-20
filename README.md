# TirthaKosha — a multilingual Devi & Tantra learning library

**TirthaKosha** (तीर्थकोश, "a treasury of sacred fords") is a static, no-build
website (plain HTML, CSS and JavaScript) built up from an earlier single-file
study site into a premium learning library — a warm ivory **Daylight** theme by
default (the original deep indigo/aubergine **Midnight** theme is one click
away), real motion, credited artwork for each deity, **ten languages** (English,
हिन्दी, বাংলা, मराठी, தமிழ், తెలుగు, ಕನ್ನಡ, മലയാളം, ગુજરાતી, ଓଡ଼ିଆ), a
595-record encyclopedia, a clear, safety-first **How to worship** page for
every entry (with a full, source-labelled study sheet of the Mātaṅgī sādhana),
and a **Library assistant** that answers questions from the bundled data with
no AI model.

The site was renamed from *Devi Knowledge Portal* to **TirthaKosha**. It is
published as the Cloudflare Pages project `tirthakosha` at
<https://tirthakosha.pages.dev> (the local folder keeps its historical name);
browser storage keys still start with `dkp-` (`dkp-lang-v1`, `dkp-saved-v1`,
`dkp-saved-atlas-v1`, `dkp-theme-v1`) so saved study lists keep working.

## Files

| Path | Purpose |
| --- | --- |
| `index.html` | App shell: fixed glass header with search + **colour-theme toggle** + **language switcher**, an inline `<head>` script that applies the saved theme before first paint, hero with canvas + mandala, **interactive wheel**, **collections bento**, catalogue, ask band, detail view, guide view, **encyclopedia view**, **record view**, search overlay, **first-visit language gate**, **Library assistant** launcher + drawer, toast. All static text carries `data-i18n` hooks |
| `assets/styles.css` | Design system v2 — all colours come from tokens in `:root` (the **Midnight** dark indigo/aubergine palette with gold & rose accents), per-entry accent colours, motion keyframes, theme toggle, language switcher + gate, encyclopedia shelf + record styles, script font stacks + typography for all ten languages (`html[data-lang]`), responsive + reduced-motion + print rules |
| `assets/theme-daylight.css` | The **Daylight** theme — loaded after `styles.css` and active through `html[data-theme="daylight"]`. Overrides the `:root` tokens (ivory paper, deep brown ink, saffron + rose accents, soft raised cards) and the few component rules whose values cannot come from tokens |
| `assets/data.js` | Curated study data (`window.DEVI_DATA`): 11 entries, 80 additional verified stotra links, research library (English source data — never translated in place). The Mātaṅgī entry also carries the `sadhana` study sheet (see *How to worship*) |
| `assets/atlas-data.js` | Generated encyclopedia data (`window.ATLAS_DATA`): 595 records in 13 collections — deities, texts, hymns, readings, glossary, books examined and source register, each with an evidence level and (where applicable) a practice-guidance level. Built file — edit the sources, then rebuild |
| `tools/build-atlas-data.js` | Node script that turns the research Atlas extract into `assets/atlas-data.js` (see *Rebuilding the encyclopedia data*) |
| `assets/art-data.js` | Generated artwork index (`window.TIRTHA_ART`): 78 deity entries, each with its local file, pixel size, Wikimedia Commons file page, artist and licence. Built file — write it with `tools/fetch-art.js` |
| `assets/img/art/` | Local copies of the artwork (76 files, ≈ 25 MB of 720px-wide images) so the site itself needs no network access for pictures |
| `tools/fetch-art.js` | Node script that looks up each figure's Wikipedia lead image, checks its Wikimedia Commons licence, downloads the thumbnail and writes `assets/art-data.js` |
| `assets/i18n.js` | Language registry (`window.DEVI_I18N.languages` — `en, hi, bn, mr, ta, te, kn, ml, gu, or`) that drives the gate and the switcher, the **English** and **Hindi** interface string packs (`strings.en` / `.hi`, 400 keys each), and the assistant-lexicon namespace |
| `assets/i18n-hi-content.js` | Hindi study content (`DEVI_I18N.content.hi`): entry subtitle / intro / overview / benefits / practice / safety / note, the Mātaṅgī sādhana sheet, the study guide, research-library descriptions |
| `assets/i18n-<code>.js` | Interface string pack and assistant lexicon for the other eight languages (`code` = `bn` Bengali, `mr` Marathi, `ta` Tamil, `te` Telugu, `kn` Kannada, `ml` Malayalam, `gu` Gujarati, `or` Odia): `DEVI_I18N.strings.<code>` (same 400 keys as English) and `DEVI_I18N.asLex.<code>` (native-script names, intent words, chip templates) |
| `assets/i18n-<code>-content.js` | Study content for those languages (`DEVI_I18N.content.<code> = { entries, guide, library, atlas }`): the same shape as the Hindi pack, plus `atlas` — the translated encyclopedia collection names/blurbs and evidence/practice labels/notes |
| `assets/assistant.js` | The Library assistant engine (`window.TirthaAssistant`): plain-JavaScript tokenizer, folding, intent detection and answer builder over the bundled data — no AI model, no network. Loaded before `assets/app.js` |
| `assets/app.js` | Hash router, i18n engine (`t()`, `tr()`, `locEntry()`, `applyLang()`), language gate + switcher, and all interactive components (wheel selector, search overlay, filters with sliding indicator, spotlight/tilt cards, animated tabs, reveals, count-up, particle canvas, study list, question generator, artwork helpers + credit lines, how-to-worship renderer, Mātaṅgī sādhana sheet renderer, Library assistant drawer and the Atlas record practice box) |

No dependencies, no build step. Open `index.html` in a browser, or host the
folder on any static host.

Source repository: <https://github.com/itripathiharsh/TirthaKosha> (the contents
of this folder are the repository root).

## Publish

- **Netlify (drag & drop):** go to app.netlify.com → *Add new site* → *Deploy
  manually* → drag this whole `devi-knowledge-portal` folder. It serves
  `index.html` at the root.
- **Any other static host:** upload the folder as-is.
- **Cloudflare Pages (project `tirthakosha`, <https://tirthakosha.pages.dev>):**
  only `index.html` and `assets/` are the site. Copy those two into an empty
  folder, then run `npx wrangler login` once and
  `npx wrangler pages deploy <that-folder> --project-name tirthakosha --branch main`.
  Do not deploy this repo folder directly — a Pages upload includes every file
  in the folder, so `README.md` and `tools/` would become public.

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
  buttons or ← → keys) and the wheel turns to that goddess, the centre
  medallion and the panel medallion swap to her artwork, the halo takes her
  accent colour, and a detail preview slides in with quick facts, "Open study
  page" and save button.
- **Catalogue** with a search bar, a sliding-pill filter (All, Ten Mahāvidyās,
  Stotras, My study list) and **spotlight + 3D-tilt cards** in per-entry accent
  colours that stagger in. Cards with artwork carry the picture on top over a
  soft blurred backdrop; the one entry without artwork (Maṅgala-Caṇḍikā Stotram)
  keeps its glyph plate.
- **Ask band**: general study-question box with copy-to-clipboard, research
  library links, and a guide teaser card.

**Search overlay** (header button, catalogue bar, `Ctrl/⌘ K`, or `/`)
- Command-palette style dialog with diacritic-insensitive search across names,
  aliases, overview, books, stotras and the extra links; name matches rank
  first. `↑ ↓` to move, `Enter` to open, `Esc` to close (and apply what you
  typed to the catalogue).

**Study pages** (`#/kali`, `#/tara`, …)
- Split-word animated title, accent-coloured aura and a hero plate that shows
  the deity's **credited artwork** (or the glyph plate where no free image
  exists), with the artist, licence and a link to the Wikimedia Commons file
  page right beside it.
- Sticky tab bar with a **sliding underline indicator** and arrow-key support:
  Overview, Books & Tantras, Stotras & texts, Benefits & meaning, How to
  worship, Original language.
- Result rows fade up in sequence; prev/next pager; per-topic study-question
  box with a copy button and confirmation toast.
- The **How to worship** tab is described in its own section below.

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

## How to worship (the "How to worship" tab)

Every study page opens the practice tab with the same four panels. Nothing in
them invents a ritual: the routine is general devotional guidance, and every
warning in the library's own practice text is shown, not hidden.

1. **Hero panel** — the library's own guidance line in full, set as a serif
   quote card labelled *"The library's own words for Kālī"*, the safety
   callout, and two lists beside it: **Not without lineage guidance** (lines
   that warn — advanced mantra, nyāsa, homa, initiation, "should not be
   improvised"…) and **Worth knowing** (any remaining note that is not a
   warning, e.g. on Maṅgala-Caṇḍikā Stotram and Mātaṅgī). Entries whose single
   guidance line contains both the beginner advice and the warning show just
   the quote card; nothing is repeated as a "step".
2. **Six-step beginner routine** — *Find a clean, quiet place · Sit
   comfortably · Offer a flower or water · Recite a hymn you can pronounce ·
   Reflect on its meaning · Close with a personal prayer.* Each step is a card
   with its own icon and one sentence of plain description, followed by a
   source line: *"Steps summarised from the library's beginner guidance for
   each study page."*
3. **Measures for a beginner** — five tiles: **Where** (a clean, quiet place),
   **How long** (as long as you are comfortable; no fixed duration is
   recorded), **What is enough** (a flower or water where customary, and a
   publicly available hymn with its meaning), **What not to do** (red-tinted:
   do not improvise bīja-mantras, nyāsa, yantra-prayoga or homa from a web
   page), and **What this library records** — the linked Atlas record's
   practice-guidance + evidence badges (e.g. *Review needed · Research lead*)
   with a link to the full record (`#/record/deity/<id>`).
4. **Where to read more** — one row per stotra on the page (title, short
   description, *Read text*), then two buttons that jump to the other tabs:
   *All N texts on this page* and *Books & Tantras (N)*.

### Mātaṅgī sādhana study sheet

Mātaṅgī's page also has a fifth panel, `#wSadhana`, between the steps and the
measures column (also reachable at `#/matangi/sadhana`). It gathers the full
"Matangi Devi Mantra Sadhana Meditation" post from
`matangidevi.wordpress.com` (13 February 2023) into one study sheet, in the
order the post gives it:

1. **The prayog (practice)** — who may take it up, the post's one discipline
   (steadiness), what the post does not say (no count, day or duration).
2. **Material for the worship** — all 35 items the post lists, grouped as
   offerings & food (12), substances, grains & water (12), puja requisites
   (6) and yantras, rosary & murti (5); the post's own terms are kept with
   short glosses.
3. **Place to worship** — where to sit and how to prepare the spot.
4. **Setting up the seat** — the nine steps from the bare platform to the last
   preliminary rite before japa, plus the opening verse the post prints.
5. **Viniyog** — the mantra's formal dedication as printed (romanised), with
   its parts broken out into a table.
6. **Mātaṅgī mantra** — the bīja-mantra in Devanagari and IAST with a copy
   button and a note that bīja-mantras are normally received through dīkṣā.
7. **Nyāsa (normalised)** — the two generalised placements the post gives —
   kara-nyāsa (hands and fingers) and aṅga-nyāsa (the body) — in Devanagari
   and IAST.
8. **Dhyāna** — the four-line meditation verse in Devanagari and IAST, taken
   from the proofread *Śrī Mātaṅgī Dhyānam* (verse 4) at Sanskrit Documents
   and credited there, because the post's romanised copy runs words together.
9. **What this sheet leaves out** — the ṣaṭkarma (harm/control) claims, the
   vaśīkaraṇa nyāsa line, instant-result promises, product links and any claim
   to authority.

The sheet is headed by a source card linking the post and by a *How to read
this sheet* lead, and closes with the library's verdict: a tradition-level web
lead — uncited, sells yantras and rosaries, not to be followed as ritual
instruction. The full translations of the sheet live in each language's content
pack (`assets/i18n-hi-content.js`, `assets/i18n-<code>-content.js` →
`entries.matangi.sadhana`); in every language the Sanskrit verses, the
transliteration lines, the printed viniyog, the dhyāna verse and all links stay
in their source form, and only the headings and explanations are translated.
The data shape is `entries[].sadhana = { source,
sourceShort, sourceUrl, leadTitle, lead, tocTitle, blocks[], footer }`, where
each block has `id`, `kind` (`text`, `chips`, `flow`, `viniyog`, `mantra`,
`nyasa`, `dhyana`, `note`), `icon`, `title`, `sub` and its own content fields
(`paras`/`points`, `groups`, `steps`/`verse`, `lines`/`rows`, `deva`/`iast`,
`items`, optional `note`).
The sheet is rendered only for entries that have a `sadhana` object; Kālī and
the others keep the four-panel layout.

The **record page** (`#/record/deity/kali`) carries a compact version: a
practice-guidance box with an icon by tone (open / mixed / caution / closed),
the badge and the library's line; then, for deities, *How a beginner can
approach this deity* — the same six titles as a numbered list with a note that
no deity-specific procedure is recorded — and a gold **Open the how-to-worship
page** link. Books, hymns and other non-deity records keep the compact box
only.

## Library assistant (no AI model)

Every page has an **Ask the library** button (bottom right of the screen, above
the back-to-top button). It opens a drawer on desktop and a bottom sheet on
phones, in any of the ten interface languages. Nothing is sent anywhere: there
is no API call, no key and no cost, and answers are identical offline.

- **How it answers:** `assets/assistant.js` is a plain-JavaScript engine, not a
  language model. It folds the question and the data into one comparable form
  (`Mātaṅgī` / `matangi` / `मातंगी` / `मातङ्गी` all become `matangi`), finds the
  deity, text, term or book being asked about, and detects what is being asked:
  *overview · how to worship · sādhana sheet · books & Tantras · stotras &
  texts · benefits · safety / dīkṣā · encyclopedia record · plain search ·
  greeting · help*. It then assembles the answer only from text the library
  already contains, with links to the matching pages and up to four follow-up
  chips.
- **Other languages:** English and Hindi word lists are built into the engine;
  for Bengali, Marathi, Tamil, Telugu, Kannada, Malayalam, Gujarati and Odia
  each language pack carries its own lexicon (`DEVI_I18N.asLex.<code>`) with
  the native-script forms of the deity names, question words, intent words and
  chip templates. Those languages are matched in their **own script** (no
  romanisation): typing `காளி` / `কালী` / `કાળી` finds Kālī, and the starter
  chips, entry chips and follow-up chips are generated from the lexicon. The
  Devanāgarī languages (Hindi, Marathi) are additionally folded to Latin
  internally, so romanised Hindi/Marathi spellings also work there.
- **What answers carry where they apply:** the library's safety warning, the
  evidence / practice-guidance badges on record answers, a note
  saying what the library does or does not record, and links marked internal
  (study page, sādhana sheet, practice tab, encyclopedia record…) or external
  (source posts with `target="_blank"`).
- **When nothing matches:** it says so plainly, offers the starter questions
  and a button that opens the normal search overlay pre-filled with the query.
- **Conversation:** answers replay in the active language when you switch
  language, the **reset** button clears the conversation, `Esc` closes the
  drawer and returns focus to the launcher. Each new question scrolls to the
  top of its answer, so long answers are read from their start.
- **One answer to "do we need an LLM?":** no. For a closed, curated library
  like this, retrieval plus extractive answers is more accurate — it cannot
  invent a mantra, a source or a practice line, runs for free and keeps every
  question in the browser. An LLM would only add value for free-form
  explanation or translation, and should sit behind a small server-side proxy
  if it is ever added, so no key is shipped to the browser.
- **Scripting hook:** `window.TirthaKosha.ask('Who is Matangi?')` posts a
  question into the drawer and returns the answer object (used by tests).
- **Accessibility:** the drawer is a `role="dialog"` labelled by its title,
  question chips are real buttons, the log is a `role="log"`, focus moves to
  the input on open, `/` is ignored while the assistant is open, and print
  styles hide the launcher and drawer.

## Artwork (Wikimedia Commons, credited)

- **78 deity entries** carry a locally stored image under `assets/img/art/`
  (76 files, ≈ 25 MB of 720px-wide thumbnails; a few entries share one file
  where the same museum piece illustrates several forms). All ten wheel
  Mahāvidyās have art, so the wheel centre and side panel always show a
  picture.
- **Where images appear:** home catalogue cards, the wheel centre medallion and
  wheel side panel, encyclopedia cards (only on deity records that have art),
  the study-page hero plate, and the deity record hero.
- **Credit is always visible next to the image:** *Artwork: {artist} ·
  {licence} · Wikimedia Commons* — the Commons link opens the original file
  page in a new tab. The data lives in `assets/art-data.js`.
- **Free licences only:** the fetch tool accepts public domain, CC0, CC BY and
  CC BY-SA files and refuses everything else. It also tidies messy Commons
  author fields (duplicated "Unknown author", image URLs, "derivative work"
  notes, "(talk)" suffixes) before writing the credit line.
- **What has no image:** only figures whose Wikipedia article has no lead image
  or whose lead image is not free. Kāmākhyā uses the Kāmākhyā Temple article
  photo; Maṅgala-Caṇḍikā Stotram and four encyclopedia-only forms (Jvālāmukhī,
  Aṣṭalakṣmī, Gaṇapati Dvija, Gaṇapati Dhundhi) keep the glyph plate.
- **Refreshing the art:**

  ```
  node tools/fetch-art.js                       # fetch everything + rewrite assets/art-data.js
  node tools/fetch-art.js --dry                 # print the table only, no downloads
  node tools/fetch-art.js --only=deity:kali,deity:tara   # patch single entries, keep the rest
  ```

  Re-run it only when the figure list changes, and check the licence column
  before committing. The downloaded images and `assets/art-data.js` are
  committed so the site needs no network access for pictures.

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
- **Record page** (`#/record/<kind>/<id>`): hero with accent plate (the
  credited artwork for deities that have one, otherwise the glyph plate), the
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
  are translated into all ten languages (Hindi inline in `assets/atlas-data.js`;
  the other eight through the `atlas` overlay in each language's content pack).
  The record text itself (introductions, associations, source notes, chapter
  titles) stays in English, and a note on the shelf says so when the interface
  is not English.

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
- **A commercial WordPress blog post** about Mātaṅgī
  (`matangidevi.wordpress.com`, 13 February 2023) is kept as a
  `tradition-level-summary` **lead only** (marked *research only* / caution).
  Its printed sādhana — prayog, materials, place, order, viniyog, mantra,
  nyāsa and dhyāna — is presented on Mātaṅgī's page as a study sheet under a
  visible *web lead, uncited, not ritual instruction* label. What it leaves
  out: the ṣaṭkarma (harm/control) claims, the vaśīkaraṇa nyāsa line,
  instant-result promises, all yantra/rosary product links and any claim to
  authority. The dhyāna verse is taken from the proofread *Śrī Mātaṅgī
  Dhyānam* (verse 4) at Sanskrit Documents instead of the post's garbled
  transliteration. Bīja-mantra and nyāsa are flagged as normally received
  through dīkṣā.
- Evidence and practice codes come from the Atlas verification ledger; the
  build script fails if a record references an unknown code.

## Colour themes (Daylight + Midnight)

The site ships with two colour themes built from the same stylesheet:

- **Daylight (default)** — warm ivory paper, deep brown ink, saffron-gold and
  rose accents, soft raised cards and light glass bars. Meant to read like a
  printed study edition.
- **Midnight** — the original dark indigo/aubergine design with gold and rose
  accents and glowing wheel, unchanged.

How it works:

- **Switching:** the sun / moon button in the header (next to the language
  button) toggles the theme instantly and shows a short toast. Its
  `aria-label` / `title` say what the click will do, in the active language.
- **Remembered:** the choice is saved in `localStorage` under `dkp-theme-v1`
  (`'daylight'` or `'midnight'`). With nothing saved — or an unknown value —
  the site opens in Daylight. It does not follow the operating system's
  `prefers-color-scheme`.
- **No flash:** a tiny inline script in `<head>` sets
  `<html data-theme="…">` from storage before the stylesheet paints.
- **Tokens, not duplicates:** `assets/styles.css` defines every colour in
  `:root` with the Midnight values; `assets/theme-daylight.css` only overrides
  tokens under `html[data-theme="daylight"]` plus the handful of rules that
  need a per-theme value. Hard-coded colours in components are the thing to
  avoid — add a token instead.
- `meta[name="theme-color"]` and `color-scheme` follow the active theme, and
  printing always uses black text on white.

## Languages (ten)

The whole interface and the study content are available in **ten languages**,
in this order in the gate and the switcher:

| Code | Language | Script | Pack files |
| --- | --- | --- | --- |
| `en` | English | Latin | `assets/i18n.js` (source of truth, `strings.en`) + `assets/data.js` |
| `hi` | हिन्दी · Hindi | Devanāgarī | `assets/i18n.js` (`strings.hi`) + `assets/i18n-hi-content.js` |
| `bn` | বাংলা · Bengali | Bengali | `assets/i18n-bn.js` + `assets/i18n-bn-content.js` |
| `mr` | मराठी · Marathi | Devanāgarī | `assets/i18n-mr.js` + `assets/i18n-mr-content.js` |
| `ta` | தமிழ் · Tamil | Tamil | `assets/i18n-ta.js` + `assets/i18n-ta-content.js` |
| `te` | తెలుగు · Telugu | Telugu | `assets/i18n-te.js` + `assets/i18n-te-content.js` |
| `kn` | ಕನ್ನಡ · Kannada | Kannada | `assets/i18n-kn.js` + `assets/i18n-kn-content.js` |
| `ml` | മലയാളം · Malayalam | Malayalam | `assets/i18n-ml.js` + `assets/i18n-ml-content.js` |
| `gu` | ગુજરાતી · Gujarati | Gujarati | `assets/i18n-gu.js` + `assets/i18n-gu-content.js` |
| `or` | ଓଡ଼ିଆ · Odia | Odia | `assets/i18n-or.js` + `assets/i18n-or-content.js` |

The registry of languages lives in `assets/i18n.js` (`I18N.languages`); Hindi and
Odia, Bengali and Marathi use the danda `।`.

**What is translated in every language:** all 400 interface strings (navigation,
hero, filters, tabs, labels, aria-labels, toasts, prompts, encyclopedia chrome,
assistant chrome); the full study content — the 11 entries (subtitle, intro,
overview, benefits, practice, safety, note), the Mātaṅgī sādhana sheet
(headings and explanations; verses, transliteration lines and links stay in
source form), the study guide and the research-library descriptions; the
encyclopedia collection names/blurbs and the Atlas evidence/practice labels and
notes (the `atlas` overlay); and the assistant lexicon.

**What stays in English or source form in every language:** the encyclopedia
record text (introductions, associations, source notes, chapter titles) and the
search index over it; study questions (the home question box, every study page's
*Study question* and the record question are generated in English on purpose so
they can be pasted into any AI assistant or given to a teacher — only the
surrounding labels are translated); deity names (Kālī, Tārā…), Devanāgarī
titles, book and stotra titles, Sanskrit verses/mantras/transliteration, URLs
and quoted source titles. The brand name **TirthaKosha** stays Latin in every
language.

- **First visit:** a language gate opens over the page — *Choose your language /
  अपनी भाषा चुनें* — with one card per language (native name + short
  description in that language; the card list scrolls on short screens). The
  browser's preferred language (`navigator.languages`) is pre-selected, so a
  Bengali browser sees Bengali immediately and an English browser sees English.
  Choosing a card (or *Continue in English*) stores the choice and closes the
  gate; `Esc` closes it without storing anything.
- **Any time after:** the globe button in the header (showing the active
  language code, e.g. **EN**, **हिं**, **বাং**, **த**) opens a scrolling menu of
  all ten languages. Switching re-renders the visible page in place — it keeps
  you on the same study page and even on the same tab — and shows a short toast.
- **Remembered:** the choice is saved in `localStorage` under `dkp-lang-v1`, so
  the gate only appears once per device. `<html lang>` and the meta description
  follow the active language, and search matches text in the active language
  (e.g. searching "रूपांतरण" finds Kālī in Hindi, or "রূপান্তর" in Bengali).
- **Assistant in your language:** every starter chip, entry chip and follow-up
  chip comes from the language pack, and the assistant understands the
  native-script names and question words listed in the pack (see *Library
  assistant*).
- **Fonts:** each language gets its own font stack — body text uses Noto Sans
  \<script\> and headings use Noto Serif \<script\> for Bengali, Devanāgarī
  (Hindi, Marathi), Gujarati, Kannada, Malayalam, Odia, Tamil and Telugu, all
  loaded from Google Fonts with local fallbacks (Nirmala UI, Latha, Gautami,
  Tunga, Kartika, Shruti, Kalinga, Vrinda; Nirmala UI / Mangal for Devanāgarī).

### Adding or editing a language

Each non-English language is two files plus one registry line:

1. `assets/i18n-<code>.js` — `I18N.strings.<code>` (the same keys as
   `strings.en`) and `I18N.asLex.<code>` (the assistant lexicon).
2. `assets/i18n-<code>-content.js` — `I18N.content.<code> = { entries, guide,
   library, atlas }` (same shape as the Hindi pack; `atlas` holds the
   encyclopedia label overlay: `collections{id:{name,blurb}}`,
   `evidence{code:{label,note}}`, `practice{code:{label,note}}`).
3. Register the language in `I18N.languages` in `assets/i18n.js` (`code`,
   `native`, `english`, `short`, `htmlLang`, `desc`, optional `danda: true`) and
   load both files in `index.html` after `assets/i18n.js` and before
   `assets/assistant.js` / `assets/app.js`.
4. The script's font stack goes in `assets/styles.css`
   (`html[data-lang="<code>"]` sets `--script-serif` / `--script-sans`) and the
   Noto families are added to the Google Fonts link in `index.html`.

A pack can be checked against the English source with the validator
(`translation/validate-lang.js <code>`, kept with the translation work, not in
the repository): it checks key parity, placeholders, HTML tags, script
presence, the must-stay-identical Sanskrit/ASCII fields, the atlas overlay
codes, and the assistant behaviour (starter kinds, entry chips, native names,
record chips).

To revise an existing translation, edit that language's two pack files — or
Hindi, edit `assets/i18n.js` (`strings.hi`) and `assets/i18n-hi-content.js`.
`assets/data.js` stays the English source of truth and is never translated in
place.

## Notes

- The "Private source catalogue" link in the original data points to a private
  ChatGPT space; it is kept as a private source lead and labelled accordingly.
- Fonts (Cormorant Garamond, Inter and Noto Sans/Serif for Bengali, Devanāgarī,
  Gujarati, Kannada, Malayalam, Oriya/Odia, Tamil and Telugu) load from Google
  Fonts; the site falls back to Georgia / system sans and the operating
  system's script fonts (Nirmala UI, Latha, Gautami, Tunga, Kartika, Shruti,
  Kalinga, Vrinda) offline.
- All content remains a curated learning resource; it does not claim to
  contain every book or a complete translation of every Tantra.
- Traditional claims are labelled as tradition, not as guarantees; advanced or
  initiation-bound practices are flagged and are never presented as do-it-yourself
  instructions. Primary texts, scholarship and tradition-level summaries are
  kept distinct on every encyclopedia record.
- Uploaded PDF scans and the Atlas extract stay out of the repository
  (`.gitignore` excludes `*.pdf` and `uploads/`).
- Artwork belongs to its makers: every file under `assets/img/art/` is a
  Wikimedia Commons image under a free licence (public domain, CC0, CC BY or
  CC BY-SA), stored locally with its author, licence and source page shown
  beside it. Replace or remove an image only together with its
  `assets/art-data.js` entry.
