# Zibaldone

A running notebook to think and write in, at https://kabirsinghji.github.io/zibaldone/. A static page: this repository is
the app and holds no notes. Those save themselves to `notes.json` in a private repository, `zibaldone-notes`, with a
GitHub token kept on the device.

- **Zibaldone.** One running book, laid out like mail. Compose writes an entry: what was found and where, what one thinks
  of it, a picture (a chain of steps or a sketch), open questions, and other entries to see. Headings work as labels.
  Entries can be picked to link them or put them on a page, and Flick through shows three from anywhere. An idea worth
  developing can be given a number behind another, as in Luhmann's Zettelkasten (1, 1a, 1b, 1a1, 2).
- **Write.** Put entries, or all those under a heading, on the page of a piece. Outline shows one point a line; Draft
  opens a paragraph under each, and a place for the sentence that connects two; Read shows the finished text. A point
  keeps its own copy of the entry's words, one's own thought first, then what was found with its source cited.
- **Several devices.** Each keeps a copy, so writing works without a signal (`sw.js` opens the page), and changes from
  several devices are put together; an entry changed on two at once is kept twice. Settings, On your phone, makes a code
  that sets a phone up: the access token, locked with the password.
- **Citing.** Cite, or typing `@`, offers the sources.
- **Sources.** The library. A DOI or ISBN fills in the details itself (from Crossref and Open Library); BibTeX or
  RIS from EndNote, Zotero or Google Scholar can be pasted or imported as a file, and the whole library downloads as
  BibTeX. Cite a source as `[@key]`, with a page as `[@key, 45]` or `[@key, p. 45]`, with words before it as
  `[see @key, chap. 2]`, several at once as `[@a; @b]`. `^[words]` is a footnote of one's own.
- **Styles.** Chicago notes and bibliography, Chicago author-date, APA 7, MLA 9, Harvard and Vancouver are kept in
  `vendor/csl/`; any other style in the Citation Style Language's list can be named and is fetched when first used.
  Citations are set by citeproc-js (`vendor/citeproc.js`). In a notes style each citation becomes a footnote.
- **Export.** Substack (copies the article to paste into a new post; notes come at the end), a Word document with real
  footnotes, PDF (a page to print, notes at the end), Markdown with a .bib for Pandoc or Obsidian, LaTeX with a .bib
  for Overleaf, or publish it on Khyal as a piece in a chosen section with margin notes and a bibliography. Publishing
  the same title again updates that piece.
