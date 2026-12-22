# Arrakis Reader

A dark, desert-themed reader for **your own copy** of Frank Herbert's Dune saga (books 1–6).

You open your PDF once, and the app turns it into clean, reflowing pages: real chapters, styled epigraphs, drop caps, adjustable type. It remembers exactly where you stopped and lets you highlight, take notes and search all six books. It all runs in your browser. **The book is never uploaded anywhere and is not part of this repository.**

## What's inside

**Reading**
- Book-like pages (two-page spreads on wide screens) or continuous scrolling
- Six themes: Arrakeen (default), Deep desert (true black for OLED), Sietch, Caladan, Giedi Prime and a parchment Day theme
- Four fonts (Literata, EB Garamond, Atkinson Hyperlegible for tired eyes, Sans), plus size, line spacing, line length, justification and hyphenation
- Comfort controls: **Dim** (goes darker than your screen's minimum) and **Warmth** (cuts blue light at night)
- Optional eye-rest reminder every 20 minutes and keep-screen-awake
- Tap the edges or swipe to turn pages; tap the middle to show the menus. On a keyboard: ← → / Space

**Never lose your place**
- Your position is saved to the exact paragraph every time you turn a page, per book
- Peek at the map, an appendix, a search result or another chapter, and a **Back to…** button returns you to your page. Peeking never moves your place or lifts the spoiler shield
- A "Continue reading" card, progress on every cover and minutes left in the chapter (based on your own reading speed)

**Notes**
- Select text to highlight it in four colours (spice, water, blood, Fremen green), attach a note, copy it or have it read aloud from there
- Bookmarks (ribbon icon or **B**)
- A notes panel for each book or the whole saga, with **Export to Markdown**

**Search & lookup**
- Full-text search in this book or all six books
- **Lexicon hints**: Dune terms are underlined the first time they appear in a chapter. Tap one for its definition (taken from the glossary in your copy of Dune), or select any word and choose *Look up*

**Codex** (with a Spoiler Shield that follows how far you've read)
- Characters: short original notes, grouped by house, revealed as you progress
- Family trees: Atreides, Harkonnen, Corrino and the Kynes line, with branches that grow as you read
- Lexicon: every term, searchable
- The map of Arrakis from your own PDF, redrawn larger with readable place names; drag, pinch or double-tap to zoom
- A timeline of the six books and the gaps between them

**Sound**
- A generated desert soundscape, so no files are needed: wind, sand hiss, a deep drone, a dripping sietch cave and a distant thumper (listen out for wormsign…)
- **Your music**: add your own MP3s and they play alongside it. Repeat, shuffle and a sleep timer are included
- **Read aloud** with your device's voices, which follows along page by page

**Journal**
- Minutes read today, daily streak, total time, words read, your words per minute, and time spent on each book

**Works offline and installs like an app** (Add to Home Screen on iPhone/Android, or Install in Chrome/Edge).

## Put it on GitHub Pages (5 minutes)

1. Create a new repository on GitHub (it can be public, because the repo contains no book text).
2. Upload everything in this folder (or `git push` it).
3. In the repo go to **Settings → Pages**. Under *Build and deployment*, choose **Deploy from a branch**, then branch `main` and folder `/ (root)`, and click **Save**.
4. After a minute your reader is live at `https://<your-username>.github.io/<repo-name>/`.
5. Open that link on each device you read on, and choose your Dune PDF once.

> ⚠️ Don't upload the PDF to the repository. `.gitignore` already blocks `*.pdf` and audio files.

### Run it on your own computer instead

It has to be served over http (ES modules don't load from `file://`):

```bash
cd arrakis-reader
python3 -m http.server 8000
# open http://localhost:8000
```

## Good to know

- **Each browser keeps its own copy.** Your progress, notes and music live in that browser's storage. To move between devices, go to **Settings → Download backup** and then **Restore backup** on the other device. The backup holds your notes and progress, not the book.
- **iPhone/iPad:** add the app to your Home Screen. Safari can clear data for websites you haven't opened in a few weeks, but Home Screen apps are exempt. Download a backup now and then anyway.
- **First open takes ~15–40 seconds** while it reads the 3,000+ page PDF. After that it opens instantly.
- The extractor is tuned for this calibre-made "Dune Saga Collection Books 1–6" PDF (it uses the PDF's bookmarks for chapters). Other PDFs that have bookmarks should mostly work.
- Italics in the original are lost in the PDF's text layer, so they can't be recovered.

## Keyboard

| Key | Action |
| --- | --- |
| ← → / Space / PgUp PgDn | Turn pages |
| T | Contents |
| / | Search |
| N | Notes & bookmarks |
| B | Bookmark this page |
| S | Reading settings |
| M | Soundscape & music |
| C | Codex |
| L | Read aloud |
| F | Full screen |
| Esc | Close / back to library |

## How it works

- `js/extract.js` reads the PDF with [pdf.js](https://mozilla.github.io/pdf.js/). It groups the text into lines and paragraphs, detects epigraphs (by their smaller type), drop caps and scene breaks, fixes ligatures, rebuilds the book's glossary into entries, and uses the PDF's bookmarks for the books and chapters.
- The result is stored in IndexedDB on your device, together with the PDF itself. The map and the book covers on the shelf are read from that PDF on your device; no artwork is in this repository.
- `js/map.js` enlarges the map picture and prints clean labels over the blurred ones.
- `js/app.js` is the reader, `js/audio.js` the Web Audio soundscape and music player, and `js/lore.js` the Codex notes and spoiler stages.
- There are no frameworks and no build step, just static files.

## Credits

- pdf.js, © Mozilla, Apache-2.0 (`vendor/pdfjs`)
- Fonts, bundled in `fonts/` so they work offline (Cinzel, Literata, EB Garamond, Atkinson Hyperlegible, Inter), SIL Open Font License
- The Codex notes, fallback cover art and soundscape were written for this app. This is an unofficial fan tool, not affiliated with the Herbert estate or any publisher. *Dune* is by Frank Herbert. Please buy the books.
