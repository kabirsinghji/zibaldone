# Zibaldone

A running notebook to think and write in, at https://kabirsinghji.github.io/zibaldone/. A static page: this repository is
the app and holds no notes. Those save themselves to `notes.json` in a private repository, `zibaldone-notes`, with a
GitHub token kept on the device.

- **Notes.** Laid out and worked like mail: an inbox, stars, labels, trash, search, a compose window and mail's keyboard
  shortcuts (listed under Settings). A note can hold what one thinks of it, a picture (a chain of steps or a sketch) and
  open questions, which are gathered under Questions. One older note comes back at the top of the inbox each day.
- **Drafts.** Works like email drafts: closing a new note (`×` or `Esc`) without pressing **Post** (`Ctrl+Enter`)
  saves it here, out of your inbox. Press the draft button or `w` on any note to move it in or out.
- **Ideas.** The inbox is the zibaldone, whatever was caught as it came. Filing a note is the Zettelkasten's part: it is
  put in one sentence and behind the idea it follows, and gets its number from that (1, 1a, 1b, 1a1, 2). Ideas shows
  them as threads, and a thread can start a draft.
- **Links.** A reply is a new note linked to the one it answers. Typing `[[` or Ctrl+K links one that exists, and notes
  selected in a list can be linked together. Linked notes stand under each other as a conversation, and all together in
  Map of links.
- **Article drafts.** Under **Writing** alongside **Sources**, separate from notes and drafts. Forward notes,
  or all those under a label, to a draft. Outline shows one point a line; Draft opens a
  paragraph under each, and a place for the sentence that connects two; Read shows the finished text. A point keeps its
  own copy of the note's words, one's own thought first, then what was found with its source cited.
- **Several devices.** Each keeps a copy, so writing works without a signal (`sw.js` opens the page), and changes from
  several devices are put together; a note changed on two at once is kept twice. Settings, On your phone, makes a code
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

Icons are from Lucide (ISC licence); the type is Roboto and, for drafts as they read, EB Garamond (SIL Open Font Licence).
