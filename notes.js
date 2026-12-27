/* The notes, laid out and worked the way mail is. Boxes and labels on the left; a list, or one open note, beside them; a
   window to compose in. A reply is a new note linked to the one it answers, and the notes linked to an open one stand
   under it like the rest of a conversation.

   The inbox is the zibaldone: whatever was caught, as it came. Filing a note is the Zettelkasten's part: it is put in
   one sentence and behind the idea it follows, which gives it its number (1, 1a, 1b, 1a1, 2 …). Ideas shows those as
   threads. Nobody picks a number.

   A note, in notes.json:  { id, when, line, body, mine, where | src + at, tags, asks: [{ q, done }],
     pic: { steps: [text], ink: [[x, y, x, y …]] }, links: [{ to, why }], no, hub, star, wip, arch, gone }
     line: the subject; body: what was found; mine: what one thinks; src: a key in the library; tags: its labels;
     ink: strokes on a 600 × 300 sheet; no: its place among the ideas, once filed; wip: kept in Drafts (out of the inbox); arch: out of the inbox without being filed (from before there was filing); gone: when it was put in the trash

   ZibNotes.mount(el, api) → { draw(), nav(), open(id), add(line), by(id), tidy(), row(note), name(note), list(words) }, with
     api = { data(), changed(), where() the view shown, go(view), esc, uid, grow, tell, remember, suggest, sugKeys, sourceName(key), place(notes, title), usedIn(note), openPiece(id) } */
(function () {
  'use strict';
  var STOP = ' about after also because been before being between both could does each from have into just like made make many more most much must only other over same should some such than that their them then there these they this those through very want were what when where which while will with would your anything come comes different every everything feel find found going good keep know long maybe never nothing often once people perhaps really said same says seem someone something sometimes still take thing think thought time used ways without word work ';
  /* = marks a view of draft.js; WRITING stands under its own heading; the rest are under More */
  var BOXES = [['inbox', 'Inbox', 'inbox'], ['ideas', 'Ideas', 'lightbulb'], ['asks', 'Questions', 'circle-help'], ['wip', 'Drafts', 'file-text'], ['map', 'Map of links', 'share-2']];
  var WRITING = [['=drafts', 'Article drafts', 'file-pen-line'], ['=refs', 'Sources', 'book-open']];
  var REST = [['star', 'Starred', 'star'], ['all', 'All notes', 'mail'], ['trash', 'Trash', 'trash-2']];
  var KEYS = { back: 'U', file: 'E', drop: '#', label: 'L', link: 'Ctrl K', reply: 'R', star: 'S', wip: 'W', open: 'J' };   /* shown beside a button's name */
  var icon = window.ZibIcon;

  /* ---- numbers: digits and letters by turns */
  function parts(no) { return String(no || '').match(/\d+|[a-z]+/g) || []; }
  function step(p) {   /* the next one: 3 → 4, b → c, z → aa */
    if (/\d/.test(p)) return String(+p + 1);
    var a = p.split(''), i = a.length - 1;
    while (i >= 0 && a[i] === 'z') a[i--] = 'a';
    if (i < 0) return 'a' + a.join('');
    a[i] = String.fromCharCode(a[i].charCodeAt(0) + 1); return a.join('');
  }
  function order(x, y) {
    var a = parts(x.no), b = parts(y.no);
    for (var i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) return /\d/.test(a[i]) ? a[i] - b[i] : a[i].length - b[i].length || (a[i] < b[i] ? -1 : 1);
    return a.length - b.length;
  }
  function under(no, top) { var p = parts(no), t = parts(top); return p.length > t.length && t.every(function (x, i) { return x === p[i]; }); }

  function mount(el, A) {
    /* box: a name in BOXES or a label as '#name'; id: the open note; comp: the note in the compose window; prev: the note to go back to after it */
    var V = { box: 'inbox', id: null, comp: null, prev: null, size: '', find: '', show: {}, q: '', picked: [], more: false, menu: null }, G = null, esc = A.esc;
    var $ = function (id) { return document.getElementById(id); };
    function raw() { return A.data().notes; }
    function all() { return raw().filter(function (n) { return !n.gone; }); }
    function by(id) { return raw().filter(function (n) { return n.id === id; })[0] || null; }
    function live(id) { var n = by(id); return n && !n.gone ? n : null; }
    function cur() { return by(V.comp || V.id); }
    function when(n) { return n.when ? new Date(n.when) : new Date(0); }
    function newest(l) { return l.filter(function (n) { return !blank(n); }).sort(function (a, b) { return when(b) - when(a); }); }
    function dated() { return newest(all()); }
    function filed() { return all().filter(function (n) { return n.no; }).sort(order); }
    function taken(no) { return all().some(function (n) { return n.no === no; }); }
    function free(no) { while (taken(no)) { var p = parts(no); p.push(step(p.pop())); no = p.join(''); } return no; }
    function fresh() { return String(filed().reduce(function (m, n) { return Math.max(m, +parts(n.no)[0]); }, 0) + 1); }
    function behind(no) {   /* the place for what follows an entry: next in its line, or a branch off it when that is taken */
      var p = parts(no), next = p.slice(0, -1).concat(step(p[p.length - 1])).join('');
      return p.length > 1 && !taken(next) ? next : free(no + (/\d$/.test(no) ? 'a' : '1'));
    }
    function fileAt(n, up) {   /* a place behind up, or a thread of its own; what already stood behind it comes along */
      var kids = n.no ? filed().filter(function (x) { return under(x.no, n.no); }) : [], old = kids.map(function (k) { return k.no; }), now = {};
      n.no = ''; kids.forEach(function (k) { k.no = ''; });
      n.no = up ? behind(up.no) : fresh(); n.arch = false;
      kids.forEach(function (k, i) { var p = parts(old[i]), to; p.pop(); to = now[p.join('')] || n.no; k.no = now[old[i]] = free(to + (/\d$/.test(to) ? 'a' : '1')); });
      if (up && !linked(n, up)) n.links.push({ to: up.id, why: '' });
    }
    function toFollow(n) { return filed().filter(function (x) { return x !== n && linked(n, x) && !(n.no && under(x.no, n.no)); })[0] || null; }   /* an idea it is already linked to */
    function raw_(n) { return !n.arch && !n.no && !n.wip; }   /* still in the inbox */
    function tidy() {   /* two devices can give out one number: the later entry moves on to the next free one */
      var seen = {}; all().forEach(function (n) { if (n.no && seen[n.no]) n.no = free(n.no); if (n.no) seen[n.no] = 1; });
    }
    function cut(s, k) { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > k ? s.slice(0, k - 1) + '…' : s; }
    function name(n) { return cut(n.line, 200) || cut(n.body, 70) || cut(n.mine, 70) || 'Untitled'; }
    function row(n) { return (n.no ? '<b>' + esc(n.no) + '</b> ' : '') + '<span>' + esc(name(n)) + '</span>'; }
    function from(n) { return n.src ? A.sourceName(n.src) : n.where || ''; }
    function tags(n) { return n.tags || []; }
    function asks(n) { return n.asks || []; }
    function hit(n, q) { return !q || [n.no, n.line, n.body, n.mine, from(n), tags(n).join(' ')].concat(asks(n).map(function (a) { return a.q; })).join(' ').toLowerCase().indexOf(q.trim().toLowerCase()) > -1; }
    function headings() { var o = {}; all().forEach(function (n) { tags(n).forEach(function (t) { o[t] = (o[t] || 0) + 1; }); }); return Object.keys(o).sort(function (a, b) { return a.localeCompare(b); }).map(function (t) { return [t, o[t]]; }); }
    function open_() { return all().reduce(function (s, n) { return s + asks(n).filter(function (a) { return a.q && !a.done; }).length; }, 0); }
    function blank(n) { return !n.line && !n.body && !n.mine && !n.where && !n.src && !tags(n).length && !asks(n).length && !n.links.length && !n.pic && !n.no; }
    function joined(n) { return newest(all().filter(function (x) { return x !== n && linked(n, x); })).reverse(); }   /* oldest first, as a conversation runs */

    /* ---- entries that may belong together: they share a heading or the less common words */
    function words(n) { var o = {}; ((name(n) + ' ' + n.body + ' ' + (n.mine || '') + ' ' + tags(n).join(' ')).toLowerCase().match(/[\p{L}\p{M}]{4,}/gu) || []).forEach(function (w) { if (STOP.indexOf(' ' + w + ' ') < 0) o[w.replace(/s$/, '')] = 1; }); return o; }
    function linked(a, b) { return a.links.some(function (l) { return l.to === b.id; }) || b.links.some(function (l) { return l.to === a.id; }); }
    function rank(n, pool) {   /* [note, how close, the words they share]; a word few notes have counts for more */
      var mine = Object.keys(words(n)), list = pool.map(function (x) { return [x, words(x)]; }), k = {};
      mine.forEach(function (w) { k[w] = list.reduce(function (c, y) { return c + (y[1][w] ? 1 : 0); }, 0); });
      return list.map(function (x) { var both = mine.filter(function (w) { return x[1][w]; }); return [x[0], both.reduce(function (t, w) { return t + 1 / k[w]; }, 0), both]; })
        .filter(function (x) { return x[1] > 0; }).sort(function (a, b) { return b[1] - a[1]; });
    }
    function near(n, pool) { return rank(n, pool).slice(0, 4).map(function (x) { return x[0]; }); }

    function ib(k, ic, say, id, more) { return '<button type="button" class="ib" data-n="' + k + '"' + (id ? ' data-id="' + esc(id) + '"' : '') + ' ' + (/disabled/.test(more) ? 'title' : 'data-tip') + '="' + say + '"' + (KEYS[k] ? ' data-key="' + (k === 'open' ? (/Newer/.test(say) ? 'K' : 'J') : KEYS[k]) + '"' : '') + ' aria-label="' + say + '"' + (more || '') + '>' + icon(ic) + '</button>'; }
    function act(k, id, say, cls, ic) { return '<button type="button" class="' + (cls || 'link') + '" data-n="' + k + '"' + (id ? ' data-id="' + esc(id) + '"' : '') + '>' + (ic ? icon(ic) : '') + say + '</button>'; }
    function face(n) { return '<span class="face" aria-hidden="true">' + esc((from(n) || 'me').charAt(0).toUpperCase()) + '</span>'; }
    function star(n) { return ib('star', 'star', n.star ? 'Starred' : 'Not starred', n.id, ' aria-pressed="' + !!n.star + '"'); }
    function wipBtn(n) { return ib('wip', 'file-text', n.wip ? 'Remove from drafts' : 'Move to drafts', n.id, ' aria-pressed="' + !!n.wip + '"'); }
    function chips(n, off) { return tags(n).map(function (t) { return '<span class="chip">' + esc(t) + (off ? '<button type="button" data-n="untag" data-id="' + esc(t) + '" aria-label="Remove label ' + esc(t) + '">×</button>' : '') + '</span>'; }).join(''); }
    function date(d, long) {
      if (!+d) return '';
      var now = new Date(), t = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
      if (long) return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric' }) + ', ' + t;
      return d.toDateString() === now.toDateString() ? t : d.getFullYear() === now.getFullYear() ? d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : d.toLocaleDateString('en-US', { month: 'numeric', day: 'numeric', year: '2-digit' });
    }

    function draw() {
      if (V.comp && !by(V.comp)) V.comp = null;
      if (V.id && !by(V.id)) V.id = null;
      if (V.box[0] === '#' && !headings().some(function (h) { return '#' + h[0] === V.box; }) && !cur()) V.box = 'inbox';
      V.picked = V.picked.filter(by);
      drawNav(); drawComp();
      if (V.id) drawEntry(); else if (V.box === 'map' && !V.find) drawMap(); else drawBox();
    }
    function drawNav() {
      var at = A.where(), h = headings(), count = { inbox: all().filter(function (n) { return raw_(n) && !blank(n); }).length, ideas: filed().length, asks: open_(), wip: all().filter(function (n) { return n.wip && !blank(n); }).length, '=drafts': A.data().articles.length };
      function b(box, say, ic, k) { var v = box[0] === '=' ? box.slice(1) : '', on = v ? v === at || (v === 'drafts' && (at === 'write' || at === 'export')) : at === 'notes' && V.box === box; return '<button type="button" ' + (v ? 'data-v="' + v + '"' : 'data-box="' + esc(box) + '"') + ' aria-current="' + on + '" data-tip-slim="' + esc(say) + '">' + icon(ic) + '<span>' + esc(say) + '</span>' + (k ? '<small>' + k + '</small>' : '') + '</button>'; }
      function row_(x) { return b(x[0], x[1], x[2], count[x[0]]); }
      var out = V.more || REST.some(function (x) { return x[0] === (at === 'notes' ? V.box : '=' + at); });
      $('n-nav').innerHTML = act('compose', '', '<span>Compose</span>', 'n-write', 'pencil') + '<div class="n-boxes">' + BOXES.map(row_).join('') +
        '<h2>Writing</h2>' + WRITING.map(row_).join('') +
        '<button type="button" data-n="rest" aria-expanded="' + !!out + '" data-tip-slim="' + (out ? 'Less' : 'More') + '">' + icon(out ? 'chevron-up' : 'chevron-down') + '<span>' + (out ? 'Less' : 'More') + '</span></button>' + (out ? REST.map(row_).join('') : '') +
        (h.length ? '<h2>Labels</h2>' + h.map(function (x) { return b('#' + x[0], x[0], 'tag', x[1]); }).join('') : '') + '</div>';
    }

    /* ---- the lists */
    function mailRow(n) {
      var more = cut([n.line ? n.body : '', n.mine].filter(Boolean).join(' '), 200), q = asks(n).filter(function (a) { return !a.done; }).length, l = joined(n).length, id = esc(n.id);
      return '<div class="n-mail" data-row="' + id + '"><label class="n-pick">' + face(n) + '<input type="checkbox" data-pick="' + id + '" aria-label="Select ' + esc(name(n)) + '"' + (V.picked.indexOf(n.id) > -1 ? ' checked' : '') + '></label>' + star(n) +
        '<button type="button" class="open" data-n="open" data-id="' + id + '"><span class="who">' + esc(from(n) || 'me') + (l ? ' <small title="' + l + ' linked">' + (l + 1) + '</small>' : '') + '</span><span class="sub">' + chips(n) + '<b>' + esc(name(n)) + '</b>' + (more ? '<i> - ' + esc(more) + '</i>' : '') + '</span>' + (n.wip && V.box !== 'wip' ? '<span class="wip" title="Draft">Draft</span>' : '') + (q ? '<span class="ask" title="Open question">?</span>' : '') + '<span class="date">' + date(when(n)) + '</span></button>' +
        '<span class="n-quick">' + (n.gone ? ib('restore', 'archive-restore', 'Restore', n.id) : n.wip ? ib('post', 'inbox', 'Post to inbox', n.id) + ib('drop', 'trash-2', 'Delete', n.id) : wipBtn(n) + (raw_(n) ? ib('file', 'archive', 'File', n.id) : ib('restore', 'inbox', 'Move to inbox', n.id)) + ib('drop', 'trash-2', 'Delete', n.id)) + '</span></div>';
    }
    function shown() {
      if (V.find.trim()) return dated().filter(function (n) { return hit(n, V.find); });   /* a search looks everywhere but the trash */
      var k = V.box; if (k === 'trash') return newest(raw().filter(function (n) { return n.gone; }));
      if (k === 'ideas') return filed();
      return dated().filter(function (n) { return k === 'inbox' ? raw_(n) : k === 'star' ? n.star : k === 'wip' ? n.wip : k[0] === '#' ? tags(n).indexOf(k.slice(1)) > -1 : true; });
    }
    function drawBulk() {
      var b = $('n-bulk'); if (!b) return;
      var p = V.picked.length, l = shown(), h = V.box[0] === '#' && !V.find ? V.box.slice(1) : '', bin = V.box === 'trash' && !V.find;
      b.innerHTML = '<input type="checkbox" id="n-every" aria-label="Select all"' + (p && p === l.length ? ' checked' : '') + (l.length ? '' : ' disabled') + '>' +
        (p && bin ? ib('restore', 'archive-restore', 'Restore') + act('forever', '', 'Delete forever', 'text') :
          p ? (V.picked.some(function (x) { return raw_(by(x)); }) ? ib('file', 'archive', 'File') : ib('restore', 'inbox', 'Move to inbox')) + ib('drop', 'trash-2', 'Delete') + ib('label', 'tag', 'Labels') + ib('wip', 'file-text', V.picked.every(function (x) { return by(x).wip; }) ? 'Remove from drafts' : 'Move to drafts') + ib('pair', 'link', p < 2 ? 'Select two or more to link them' : 'Link these together', '', p < 2 ? ' disabled' : '') + ib('place', 'forward', 'Forward to a draft') :
          h && l.length ? act('piece', '', 'Start a draft from this label', 'text') : '') +
        '<span class="grow"></span><span class="n-count">' + (p ? p + ' selected' : l.length ? '1–' + l.length + ' of ' + l.length : '') + '</span>';
    }
    function drawBox() {
      var m = $('n-main'), k = V.find.trim() ? 'find' : V.box; G = null;
      if (k === 'asks') {
        var o = [], d = []; dated().forEach(function (n) { asks(n).forEach(function (a, i) { if (a.q) (a.done ? d : o).push('<div class="n-ask"><input type="checkbox" data-done="' + i + '" data-id="' + esc(n.id) + '"' + (a.done ? ' checked' : '') + ' aria-label="Answered"><button type="button" class="n-row" data-n="open" data-id="' + esc(n.id) + '"><b>' + esc(a.q) + '</b> <i>- ' + esc(name(n)) + '</i></button></div>'); }); });
        m.innerHTML = (o.join('') || empty('No open questions', 'Add one to a note with the question mark button.')) + (d.length ? '<h2 class="n-h">Answered</h2><div class="n-done">' + d.join('') + '</div>' : ''); return;
      }
      if (k === 'ideas') {
        m.innerHTML = filed().map(function (n) { var top = parts(n.no).length === 1; return '<div class="n-idea' + (top ? ' top' : '') + '" data-row="' + esc(n.id) + '" style="--deep:' + (parts(n.no).length - 1) + '"><button type="button" class="n-row open" data-n="open" data-id="' + esc(n.id) + '"><small>' + esc(n.no) + '</small> ' + (n.hub ? '<b>' + esc(name(n)) + '</b>' : esc(name(n))) + '</button>' + (top ? ib('placeall', 'forward', 'Start a draft from this thread', n.id) : '') + '</div>'; }).join('') || empty('No ideas yet', 'When a note in your inbox has something in it, press File. Put it in one sentence, say what it follows, and it takes its place here.'); return;
      }
      m.innerHTML = '<div class="n-bar" id="n-bulk"></div>' + (k === 'inbox' ? again() : '') + '<div id="n-list"></div>'; drawList();
    }
    /* one older note a day, the same on every device: the day and the note's id decide, so writing more does not change it */
    function again() {
      var day = new Date().toDateString(), week = Date.now() - 6048e5; if (localGet('zib.day') === day) return '';
      function draw_(n) { var h = 7, t = day + n.id; for (var i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619) >>> 0; return h; }
      var n = dated().filter(function (x) { return +when(x) && +when(x) < week; }).sort(function (a, b) { return draw_(b) - draw_(a); })[0]; if (!n) return '';
      return '<div class="n-day"><button type="button" class="open" data-n="open" data-id="' + esc(n.id) + '"><small>From ' + date(when(n)) + '</small><span><b>' + esc(name(n)) + '</b>' + (n.line && (n.body || n.mine) ? ' - ' + esc(cut(n.body || n.mine, 200)) : '') + '</span></button>' + ib('notoday', 'x', 'Hide until tomorrow') + '</div>';
    }
    function localGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
    function empty(a, b) { return '<div class="n-start"><h2>' + a + '</h2><p>' + b + '</p></div>'; }
    function drawList() {
      var k = V.find.trim() ? 'find' : V.box;
      $('n-list').innerHTML = shown().map(mailRow).join('') || (k === 'find' ? empty('No notes matched your search', '') : k === 'trash' ? empty('Nothing in Trash', 'A deleted note stays here until you delete it forever.') : k === 'star' ? empty('No starred notes', 'Press the star beside a note to find it here.') : k === 'wip' ? empty('No drafts', 'When you close a new note without posting it, it is saved here.') :
        all().length ? empty('Your inbox is empty', 'What you filed is under Ideas.') : empty('Your Zibaldone is empty', 'Press Compose and write down whatever caught your mind: a line from a book, something a friend said, a thought on a walk.'));
      drawBulk();
    }
    function drawMap() {
      var f = all().filter(function (n) { return n.no || all().some(function (x) { return x !== n && linked(n, x); }); }), links = [], say = f.length ? 'Each dot is a note, joined to those it links and to the one it follows. Press one to open it.' : 'Nothing to show until two notes are linked, or one has a number.';
      if (!G || !$('n-graph')) { $('n-main').innerHTML = '<div id="n-graph"></div><p class="n-say" id="n-gsay"></p>';
        G = window.KhyalGraph.mount($('n-graph'), { roam: true, say: function (p) { $('n-gsay').textContent = p ? p.name : say; }, pick: function (p) { open(p.id); return false; } }); }
      var num = filed();
      f.forEach(function (n) {
        n.links.forEach(function (l) { if (by(l.to)) links.push([n.id, l.to]); });
        var p = parts(n.no), last = p.pop(), up = last && num.filter(function (x) { return x !== n && order(x, n) < 0 && p.length && (x.no === p.join('') || (parts(x.no).length === p.length + 1 && under(x.no, p.join('')))); }).pop();   /* the one before it in its line, or the one it branches from */
        if (up && !linked(up, n)) links.push([up.id, n.id]);
      });
      G.set(f.map(function (n) { return { id: n.id, name: cut(name(n), 60), named: !!n.hub || f.length < 25 }; }), links);
      $('n-gsay').textContent = say;
    }

    /* ---- pictures */
    function strokes(ink) { return ink.map(function (s) { var d = 'M' + s[0] + ' ' + s[1]; for (var i = 2; i < s.length; i += 2) d += 'L' + s[i] + ' ' + s[i + 1]; return '<path d="' + d + (s.length === 2 ? 'h.1' : '') + '"/>'; }).join(''); }
    function pen(svg, n) {   /* drawing with a finger or the mouse */
      var s = null;
      function at(ev) { var r = svg.getBoundingClientRect(); return [Math.round((ev.clientX - r.left) / r.width * 600), Math.round((ev.clientY - r.top) / r.height * 300)]; }
      svg.addEventListener('pointerdown', function (ev) { ev.preventDefault(); svg.setPointerCapture(ev.pointerId); s = at(ev); n = by(n.id); n.pic = n.pic || {}; (n.pic.ink = n.pic.ink || []).push(s); svg.innerHTML = strokes(n.pic.ink); });
      svg.addEventListener('pointermove', function (ev) { if (!s) return; var p = at(ev), k = s.length; if (Math.abs(p[0] - s[k - 2]) + Math.abs(p[1] - s[k - 1]) < 4) return; s.push(p[0], p[1]); svg.lastChild.outerHTML = strokes([s]); });
      ['pointerup', 'pointercancel'].forEach(function (e) { svg.addEventListener(e, function () { if (s) { s = null; A.changed(); } }); });
    }

    /* ---- one note */
    function where(n) {
      var R = A.data().refs;
      return '<input type="text" id="n-where" list="n-srcs" autocomplete="off" placeholder="' + (V.comp ? 'a book, a friend, a walk; blank means you' : 'me') + '" aria-label="From" value="' + esc(from(n)) + '"><datalist id="n-srcs">' + R.map(function (r) { return '<option value="' + esc(A.sourceName(r.id)) + '">' + esc(r.title || '') + '</option>'; }).join('') + '</datalist><span id="n-pg"' + (n.src ? '' : ' hidden') + '><label for="n-at">page</label><input type="text" id="n-at" value="' + esc(n.at) + '" autocomplete="off"></span>';
    }
    function words_(n) {
      return '<label class="sr" for="n-body">Note</label><textarea id="n-body" rows="1" placeholder="' + (V.comp ? 'What did you find? Type # for a label, [[ for a link.' : 'What did you find?') + '">' + esc(n.body) + '</textarea>' +
        '<label class="sr" for="n-mine">What you think</label><textarea id="n-mine" rows="1" placeholder="What do you think? (optional)">' + esc(n.mine) + '</textarea>';
    }
    function extras(n) {   /* the picture and the questions, when there are any */
      var S = V.show, steps = (n.pic && n.pic.steps) || [], ink = S.ink || (n.pic && n.pic.ink && n.pic.ink.length), pic = S.pic || steps.length || ink;
      return (pic ? '<section class="n-pic">' + (ink ? '<svg class="n-ink" id="n-pen" viewBox="0 0 600 300" role="img" aria-label="Sketch: draw here">' + strokes((n.pic && n.pic.ink) || []) + '</svg><p>' + act('inkback', '', 'Undo a stroke') + ' ' + act('inkclear', '', 'Clear the sketch') + '</p>' : '') +
          '<div class="n-chain">' + steps.map(function (s, i) { return '<input type="text" data-step="' + i + '" value="' + esc(s) + '" size="' + Math.max(4, s.length) + '" aria-label="Step ' + (i + 1) + '"><i aria-hidden="true">→</i>'; }).join('') + '<input type="text" id="n-step" size="14" placeholder="' + (steps.length ? 'then…' : 'first step…') + '" aria-label="Add a step" enterkeyhint="next" autocomplete="off"></div>' + (ink ? '' : act('ink', '', 'Draw it instead')) + '</section>' : '') +
        asks(n).map(function (a, i) { return '<div class="n-ask"><input type="checkbox" data-done="' + i + '" data-id="' + esc(n.id) + '"' + (a.done ? ' checked' : '') + ' aria-label="Answered"><textarea rows="1" data-ask="' + i + '" placeholder="What is still open?" aria-label="Question ' + (i + 1) + '">' + esc(a.q) + '</textarea></div>'; }).join('');
    }
    function thread(n) {
      return joined(n).map(function (x) {
        var o = n.links.some(function (l) { return l.to === x.id; }) ? n : x, i = o.links.map(function (l) { return l.to; }).indexOf(o === n ? x.id : n.id);
        return '<div class="n-link"><button type="button" class="open" data-n="open" data-id="' + esc(x.id) + '">' + face(x) + '<span><b>' + esc(from(x) || 'me') + '</b><span class="date">' + date(when(x)) + '</span><br>' + esc(cut([x.line, x.body, x.mine].filter(Boolean).join(' - '), 220)) + '</span></button>' + ib('unlink', 'x', 'Unlink', x.id) +
          '<textarea rows="1" class="why" data-why="' + i + '" data-of="' + esc(o.id) + '" placeholder="Why do these belong together?" aria-label="Why it links to ' + esc(name(x)) + '">' + esc(o.links[i].why) + '</textarea></div>';
      }).join('');
    }
    function finder(say) { return '<div class="n-finder"><label class="sr" for="n-q">' + say + '</label><input type="text" id="n-q" placeholder="' + say + '" autocomplete="off" value="' + esc(V.q) + '"><div id="n-hits"></div></div>'; }
    function ready(box, n) { [].forEach.call(box.querySelectorAll('textarea'), A.grow); hits(); strip(); if ($('n-pen')) pen($('n-pen'), n); }
    function filing(n) {   /* two questions, and either can be left as it is */
      var S = V.show, some = filed().some(function (x) { return x !== n; });
      return '<div class="n-panel" id="n-file"><h2>' + (n.no ? 'Move this idea' : 'File this note') + '</h2><label for="n-idea">What does it say, in one sentence of your own?</label><textarea id="n-idea" rows="1" placeholder="You can leave this empty">' + esc(S.idea) + '</textarea>' +
        (some ? '<p>Which idea does it follow, answer or argue with?</p><label class="mi"><input type="radio" name="n-after" data-after=""' + (S.after ? '' : ' checked') + '>None yet, it starts a new thread</label>' + finder('Search your ideas') : '<p>It will be your first idea. Later ones can follow it.</p>') +
        '<div class="n-send">' + act('filego', '', n.no ? 'Move' : 'File', 'go') + act('unfile', '', 'Cancel', 'text') + '</div></div>';
    }
    function drawEntry() {
      var n = by(V.id), S = V.show, m = $('n-main'), l = shown(), i = l.indexOf(n), used = A.usedIn(n), t = thread(n); G = null;
      if (n.gone) S.reply = S.link = S.file = undefined;
      m.innerHTML = '<div class="n-bar">' + ib('back', 'arrow-left', 'Back') + (n.gone ? ib('restore', 'archive-restore', 'Restore') + act('forever', '', 'Delete forever', 'text') :
          (n.wip ? ib('post', 'inbox', 'Post to inbox', n.id) : (raw_(n) ? ib('file', 'archive', 'File') : ib('restore', 'inbox', 'Move to inbox'))) + ib('drop', 'trash-2', 'Delete') + ib('label', 'tag', 'Labels') + ib('link', 'link', 'Link a note') + ib('ask', 'circle-help', 'Add a question') + (n.wip ? '' : wipBtn(n)) + ib('more', 'ellipsis-vertical', 'More')) +
          '<span class="grow"></span>' + (i > -1 ? '<span class="n-count">' + (i + 1) + ' of ' + l.length + '</span>' + ib('open', 'chevron-left', 'Newer', i ? l[i - 1].id : '', i ? '' : ' disabled') + ib('open', 'chevron-right', 'Older', l[i + 1] ? l[i + 1].id : '', l[i + 1] ? '' : ' disabled') : '') + '</div>' +
        '<article class="n-open"><div class="n-subj"><label class="sr" for="n-line">Subject</label><textarea id="n-line" rows="1" placeholder="(no subject)">' + esc(n.line) + '</textarea>' + chips(n, true) + '</div>' +
        '<div class="n-msg">' + face(n) + '<div><div class="n-head">' + where(n) + '<span class="grow"></span><span class="date">' + (n.no ? 'Idea ' + esc(n.no) + (n.hub ? ', a starting point' : '') + ', ' : '') + (n.wip ? 'Draft, ' : '') + date(when(n), true) + '</span>' + star(n) + (n.gone ? '' : ib('reply', 'reply', 'Reply')) + '</div>' + words_(n) + extras(n) + '<div id="n-sug" role="group" aria-label="Suggestions"></div></div></div>' +
        (S.file ? filing(n) : '') +
        '<div id="n-links">' + t + '</div>' +
        (S.link ? '<div class="n-panel"><h2>Link a note</h2>' + finder('Search notes') + '</div>' : '') +
        (S.reply !== undefined ? '<div class="n-reply">' + icon('reply') + '<div><label class="sr" for="n-reply">Reply</label><textarea id="n-reply" rows="3" placeholder="Your reply becomes a new note, linked to this one">' + esc(S.reply) + '</textarea><div class="n-send">' + act('send', '', 'Save', 'go') + '<span class="grow"></span>' + ib('unreply', 'trash-2', 'Discard reply') + '</div></div></div>' :
          n.gone ? '' : '<div class="n-acts">' + (n.wip ? act('post', n.id, 'Post to inbox', 'go') : '') + act('reply', '', 'Reply', 'pill', 'reply') + act('link', '', 'Link a note', 'pill', 'link') + act('place1', '', 'Forward to a draft', 'pill', 'forward') + '</div>') +
        (used.length ? '<p class="n-used">Used in ' + used.map(function (a) { return act('used', a.id, esc(a.title || 'Untitled')); }).join(', ') + '</p>' : '') + '</article>';
      ready(m, n);
    }
    function drawComp() {
      var c = $('n-comp'), n = by(V.comp), S = V.show; c.hidden = !n; c.className = V.size; if (!n) { c.innerHTML = ''; return; }
      c.innerHTML = '<div class="c-top"><button type="button" class="c-name" data-n="mini">New note</button>' + ib('mini', 'minus', 'Minimize') + ib('full', 'maximize-2', 'Full screen') + ib('close', 'x', 'Save draft and close') + '</div><div class="c-form">' +
        '<div class="n-f"><label for="n-where">From</label>' + where(n) + '</div><div class="n-f"><label for="n-line">Subject</label><textarea id="n-line" rows="1">' + esc(n.line) + '</textarea></div>' +
        '<div class="n-f"><label for="n-tags">Labels</label><input type="text" id="n-tags" autocomplete="off" value="' + esc(tags(n).join(', ')) + '"></div><div id="n-offer" class="n-offer"></div>' + words_(n) + extras(n) +
        '<div id="n-links">' + thread(n) + '</div>' + (S.link ? '<div class="n-panel">' + finder('Search notes to link') + '</div>' : '') + '</div>' +
        '<div id="n-sug" role="group" aria-label="Suggestions"></div><div class="n-send">' + act('post', '', 'Post', 'go') + ib('link', 'link', 'Link a note') + ib('ask', 'circle-help', 'Add a question') + ib('pic', 'image', 'Add a picture') + '<span class="grow"></span>' + ib('discard', 'trash-2', 'Discard') + '</div>';
      ready(c, n); offer(n);
    }
    /* ---- suggestions that come with writing: labels that fit the words, and notes that share them */
    function strip() {
      var box = $('n-sug'), n = cur(); if (!box || !n || n.gone) return;
      var w = words(n), has = tags(n), all_ = rank(n, dated().filter(function (x) { return x !== n; })), close = all_.filter(function (x) { return x[1] >= .5 || x[2].length > 1; });
      var lab = headings().filter(function (h) { return has.indexOf(h[0]) < 0; }).map(function (h) {
        var said = (h[0].toLowerCase().match(/[\p{L}\p{M}]+/gu) || []), hit_ = said.length && said.every(function (x) { return w[x.replace(/s$/, '')]; });
        return [h[0], (hit_ ? 9 : 0) + close.slice(0, 3).filter(function (x) { return tags(x[0]).indexOf(h[0]) > -1; }).length];
      }).filter(function (x) { return x[1]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 3);
      var rel = close.filter(function (x) { return !linked(n, x[0]); }).slice(0, 3);
      var html = lab.map(function (x) { return '<button type="button" class="sg" data-n="sglabel" data-id="' + esc(x[0]) + '" aria-label="Add label ' + esc(x[0]) + '">' + icon('tag') + '<span>' + esc(x[0]) + '</span></button>'; }).join('') +
        rel.map(function (x) { return '<button type="button" class="sg" data-n="sglink" data-id="' + esc(x[0].id) + '" data-tip="Both mention ' + esc(x[2].slice(0, 3).join(', ')) + '" aria-label="Link ' + esc(name(x[0])) + '">' + icon('link') + '<span>' + esc(cut(name(x[0]), 60)) + '</span></button>'; }).join('');
      if (box.innerHTML !== html) box.innerHTML = html;
    }
    var pause = 0; function soon() { clearTimeout(pause); pause = setTimeout(strip, 250); }
    function hold(f) {   /* redraw without taking the caret from someone who is writing */
      var e = document.activeElement, id = e && e.id, a = id && e.selectionStart, b = id && e.selectionEnd, c = $('n-comp').querySelector('.c-form'), top = c && c.scrollTop;
      f(); redo(); c = $('n-comp').querySelector('.c-form'); if (c) c.scrollTop = top;
      e = id && $(id); if (e && e !== document.activeElement) { e.focus({ preventScroll: true }); if (a != null && e.setSelectionRange) e.setSelectionRange(a, b); }
    }
    function addLabel(t) { var n = cur(); hold(function () { if (tags(n).indexOf(t) < 0) n.tags = tags(n).concat(t); A.changed(); drawNav(); }); }
    function addLink(id) { var n = cur(); hold(function () { if (!linked(n, by(id))) n.links.push({ to: id, why: '' }); A.changed(); }); }

    function redo() { if (V.comp) drawComp(); else drawEntry(); }
    function hits() {   /* what the search in the open note finds; with nothing typed, the notes nearest in words */
      var box = $('n-hits'), n = cur(); if (!box) return;
      var S = V.show, q = V.q.trim(), other = (S.file ? filed() : dated()).filter(function (x) { return x !== n && (S.file ? !(n.no && under(x.no, n.no)) : !linked(n, x)); }), like = q ? [] : near(n, other);
      var list = q ? other.filter(function (x) { return hit(x, q); }).slice(0, 8) : like.length ? like : S.file ? newest(other).slice(0, 4) : other.slice(0, 4);
      if (S.file) {
        var on = S.after && by(S.after); if (on && list.indexOf(on) < 0) list.unshift(on);
        box.innerHTML = list.map(function (x) { return '<label class="mi"><input type="radio" name="n-after" data-after="' + esc(x.id) + '"' + (x === on ? ' checked' : '') + '>' + esc(name(x)) + '</label>'; }).join('') + (q && !list.length ? '<p>No idea has those words.</p>' : ''); return;
      }
      box.innerHTML = (like.length ? '<p>These share words with it:</p>' : '') + list.map(function (x) { return '<button type="button" class="n-row" data-n="join" data-id="' + esc(x.id) + '">' + esc(name(x)) + '</button>'; }).join('') + (q && !list.length ? '<p>Nothing has those words.</p>' : '');
    }
    function offer(n) {   /* labels already in use, a tap away; while one is being typed, those that match it */
      var typed = $('n-tags').value.split(',').pop().trim().toLowerCase(), has = tags(n), part = typed && has.every(function (t) { return t.toLowerCase() !== typed || !headings().some(function (h) { return h[0] === t && h[1] > 1; }); }) ? typed : '';
      $('n-offer').innerHTML = headings().filter(function (h) { return has.indexOf(h[0]) < 0 && (!part || h[0].toLowerCase().indexOf(part) === 0); }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 8).map(function (h) { return act('tag', h[0], esc(h[0]), 'chip'); }).join('');
    }
    function readTags(v) {   /* one spelling per heading: the one already in use */
      var known = {}, out = []; all().forEach(function (n) { if (n !== cur()) tags(n).forEach(function (t) { known[t.toLowerCase()] = t; }); });
      v.split(',').forEach(function (t) { t = t.trim().replace(/^#/, ''); t = known[t.toLowerCase()] || t; if (t && !out.some(function (x) { return x.toLowerCase() === t.toLowerCase(); })) out.push(t); });
      return out;
    }


    /* ---- the menus: labels for the selected notes or the open one, and what else can be done with a note */
    function aimed() { return V.id ? [by(V.id)] : V.picked.map(by).filter(Boolean); }
    function menu(kind, b) {
      var m = $('n-menu'); V.menu = V.menu === kind ? null : kind; m.hidden = !V.menu; if (!V.menu) return;
      drawMenu(''); var r = b.getBoundingClientRect(); m.style.top = r.bottom + 4 + 'px'; m.style.left = Math.max(8, Math.min(r.left, innerWidth - m.offsetWidth - 8)) + 'px'; m.style.transformOrigin = r.left + r.width / 2 - m.offsetLeft + 'px 0';
      if (kind === 'label') $('n-lab').focus();
    }
    function shut() { V.menu = null; $('n-menu').hidden = true; }
    function drawMenu(typed) {
      var m = $('n-menu'), n = by(V.id), ns = aimed();
      if (V.menu === 'more') { m.innerHTML = act('pic', '', 'Add a picture', 'mi') + (n.no ? act('follow', '', 'Write the next idea', 'mi') + act('file', '', 'Move to another thread', 'mi') + act('placeall', '', 'Start a draft from here on', 'mi') + act('hub', '', n.hub ? 'Not a starting point' : 'Mark as a starting point', 'mi') : ''); return; }
      if (!$('n-lab')) m.innerHTML = '<label for="n-lab">Label as:</label><input type="text" id="n-lab" autocomplete="off" placeholder="Search or create"><div id="n-labs"></div>';
      var q = typed.trim().toLowerCase(), h = headings().filter(function (x) { return x[0].toLowerCase().indexOf(q) > -1; });
      $('n-labs').innerHTML = h.map(function (x) { return '<label class="mi"><input type="checkbox" data-label="' + esc(x[0]) + '"' + (ns.every(function (y) { return tags(y).indexOf(x[0]) > -1; }) ? ' checked' : '') + '>' + esc(x[0]) + '</label>'; }).join('') + (q && !h.some(function (x) { return x[0].toLowerCase() === q; }) ? act('newlabel', typed.trim(), 'Create “' + esc(typed.trim()) + '”', 'mi') : '');
    }
    function setLabel(t, on) { aimed().forEach(function (n) { n.tags = tags(n).filter(function (x) { return x !== t; }).concat(on ? t : []); }); A.changed(); drawNav(); if (V.id) drawEntry(); else if ($('n-list')) drawList(); }

    /* ---- getting about */
    function mark() { history.pushState({ v: A.where(), box: V.box, id: V.id }, ''); }   /* so that Back goes back, here as in mail; the address stays, since a phone's holds its code */
    window.addEventListener('popstate', function (ev) { if (!A.data() || el.hidden) return; var s = ev.state || { v: 'notes', box: 'inbox' }; leave(); V.comp = null; V.box = s.box; V.id = s.id; V.show = {}; V.q = ''; V.picked = []; setFind(''); A.go(s.v); });
    function setFind(t) { V.find = t; if ($('n-find').value !== t) $('n-find').value = t; }
    function leave() {   /* a reply that was begun is kept; a note with nothing in it is not */
      var n = cur(), t = (V.show.reply || '').trim(), bare = n && n.no && !n.line && !n.body && !n.mine && !n.pic; shut();
      if (t) { V.show.reply = undefined; answer(n, t); }
      if (n && (blank(n) || bare)) { A.data().notes = raw().filter(function (x) { return x !== n; }); A.changed(); }
    }
    function go(box, id) { leave(); V.box = box; V.id = id; V.comp = null; V.prev = null; V.show = {}; V.q = ''; A.go('notes'); mark(); document.getElementById('app').scrollTop = 0; scrollTo(0, 0); }
    function open(id) { if (id && by(id).gone && V.box !== 'trash') V.box = 'trash'; go(V.box, id); }
    function make(line, no) { var n = { id: A.uid('n'), when: new Date().toISOString(), no: no || '', line: line, body: '', links: [] }; raw().unshift(n); A.changed(); return n; }
    function answer(n, t) { var r = make(''); r.body = t; r.tags = tags(n).slice(); r.links = [{ to: n.id, why: '' }]; return r; }
    function compose() {
      leave(); var n = make(''); n.wip = true; if (A.where() === 'notes' && V.box[0] === '#') n.tags = [V.box.slice(1)]; if (!V.comp) V.prev = V.id; V.id = null; V.comp = n.id; V.size = ''; V.show = {}; V.q = '';
      if (A.where() === 'notes') draw(); else { drawNav(); drawComp(); }
      $('n-body').focus();
    }
    function close() { var n = cur(), kept = n && !blank(n); leave(); V.comp = null; V.id = V.prev; V.prev = null; V.show = {}; V.q = ''; if (A.where() === 'notes') draw(); else { drawNav(); drawComp(); A.go(A.where()); } if (kept) A.tell('Draft saved.'); }
    function post() { var n = cur(), kept = n && !blank(n); if (kept) { delete n.wip; A.changed(); } leave(); V.comp = null; V.id = V.prev; V.prev = null; V.show = {}; V.q = ''; if (A.where() === 'notes') draw(); else { drawNav(); drawComp(); A.go(A.where()); } if (kept) A.tell('Posted to Inbox.'); }
    function done(msg) { A.changed(); V.q = ''; draw(); if (msg) A.tell(msg, true); }
    function last(sel) { var e = el.querySelectorAll(sel); e = e[e.length - 1]; if (e) e.focus(); }
    function many(ns, one, more) { return ns.length > 1 ? ns.length + ' notes ' + more : 'Note ' + one; }

    el.addEventListener('mousedown', function (ev) { if (ev.target.closest('#n-sug, #n-offer')) ev.preventDefault(); });   /* keep the caret where it is */
    el.addEventListener('click', function (ev) {
      el.classList.toggle('by-key', !ev.detail);   /* what the keyboard opens comes at once */
      takeStep();   /* a step typed but not entered */
      var g = ev.target.closest('[data-box]'), v = ev.target.closest('#n-nav [data-v]');
      if (g || v || ev.target.id === 'n-scrim') el.classList.remove('nav-open');
      if (g) { V.picked = []; setFind(''); return go(g.getAttribute('data-box'), null); }
      if (v) { leave(); V.comp = V.id = null; drawComp(); A.go(v.getAttribute('data-v')); return mark(); }
      var b = ev.target.closest('[data-n]'); if (!b) { if (V.menu && !ev.target.closest('#n-menu')) shut(); return; }
      var k = b.getAttribute('data-n'), id = b.getAttribute('data-id'), x = id && by(id), S = V.show, n = cur(), ns = x ? [x] : aimed();
      if (k === 'label' || k === 'more') return menu(k, b);
      if (k !== 'newlabel') shut();
      if (k === 'sglabel') return addLabel(id);
      if (k === 'sglink') return addLink(id);
      if (k === 'compose') { el.classList.remove('nav-open'); return compose(); }
      if (k === 'open') return open(id);
      if (k === 'back') return go(V.box, null);
      if (k === 'close') return close();
      if (k === 'post' && V.comp) return post();
      if (k === 'mini' || k === 'full') { V.size = V.size === k ? '' : k; $('n-comp').className = V.size; return; }
      if (k === 'used') return A.openPiece(id);
      if (k === 'rest') { V.more = b.getAttribute('aria-expanded') !== 'true'; drawNav(); $('n-nav').querySelector('[data-n="rest"]').focus(); return; }
      if (k === 'notoday') { try { localStorage.setItem('zib.day', new Date().toDateString()); } catch (e) {} return drawBox(); }
      if (k === 'file' && ns.length === 1) {
        if (V.id !== ns[0].id) { V.picked = []; open(ns[0].id); S = V.show; n = cur(); }
        var up = toFollow(n); S.file = true; S.link = false; S.idea = n.line; S.after = up ? up.id : ''; V.q = ''; drawEntry(); $('n-idea').focus(); $('n-file').scrollIntoView({ block: 'nearest' }); return;
      }
      if (k === 'unfile') { S.file = false; return drawEntry(); }
      if (k === 'place') { var p = shownOrder(V.picked); V.picked = []; return A.place(p); }
      if (k === 'piece') return A.place(shown().slice().reverse(), V.box.slice(1).replace(/^./, function (c) { return c.toUpperCase(); }));
      if (k === 'place1') return A.place([n]);
      if (k === 'placeall') { n = x || n; return A.place([n].concat(filed().filter(function (y) { return under(y.no, n.no); })), cut(name(n), 80)); }
      if (k === 'pic') { S.pic = true; redo(); return $('n-step').focus(); }
      if (k === 'ink') { S.pic = S.ink = true; return redo(); }
      if (k === 'link') { S.link = true; S.file = false; V.q = ''; redo(); return $('n-q').focus(); }
      if (k === 'ask') { (n.asks = asks(n)).push({ q: '' }); redo(); return last('[data-ask]'); }
      if (k === 'reply') { if (S.reply === undefined) S.reply = ''; drawEntry(); return $('n-reply').focus(); }
      if (k === 'unreply') { S.reply = undefined; return drawEntry(); }
      if (k === 'tag') { n.tags = tags(n).filter(function (t) { return headings().some(function (h) { return h[0] === t && h[1] > 1; }) || $('n-tags').value.split(',').pop().trim().toLowerCase() !== t.toLowerCase(); }).concat(id); $('n-tags').value = n.tags.join(', ') + ', '; A.changed(); drawNav(); offer(n); return $('n-tags').focus(); }
      if (k === 'star') { x.star = !x.star; A.changed(); [].forEach.call(el.querySelectorAll('[data-n="star"][data-id="' + id + '"]'), function (e) { e.setAttribute('aria-pressed', x.star); }); return; }
      if (k === 'wip' || k === 'post') { ns = ns.filter(function (y) { return !y.gone && (k === 'wip' || y.wip); }); if (!ns.length) return; }
      if (k === 'inkback' || k === 'inkclear') { if (n.pic && n.pic.ink) { if (k === 'inkback') n.pic.ink.pop(); else { A.remember(); n.pic.ink = []; A.tell('Sketch cleared.', true); } S.pic = S.ink = true; A.changed(); redo(); } return; }
      A.remember();
      if (k === 'newlabel') { setLabel(id, true); $('n-lab').value = ''; drawMenu(''); return $('n-lab').focus(); }
      if (k === 'untag') { n.tags = tags(n).filter(function (t) { return t !== id; }); return done('Label removed.'); }
      if (k === 'send') { if (!(S.reply || '').trim()) return $('n-reply').focus(); answer(n, S.reply.trim()); S.reply = undefined; return done('Saved as a new note, linked to this one.'); }
      if (k === 'follow') { var f = make('', behind(n.no)); f.tags = tags(n).slice(); f.links = [{ to: n.id, why: '' }]; V.box = 'ideas'; open(f.id); return $('n-body').focus(); }
      if (k === 'filego') {
        var moved = n.no, to = S.after && by(S.after); if ((S.idea || '').trim()) n.line = S.idea.trim(); fileAt(n, to); S.file = false; if (!moved) V.id = null;
        return done((moved ? 'Moved' : 'Filed') + (to ? ' behind “' + cut(name(to), 50) + '”.' : moved ? ' to a thread of its own.' : ' as a new thread.'));
      }
      if (k === 'post') { var filedSome = ns.some(function (y) { return y.no; }); ns.forEach(function (y) { delete y.wip; }); if (V.box === 'wip') V.id = null; V.picked = []; return done(filedSome ? many(ns, 'removed from Drafts.', 'removed from Drafts.') : many(ns, 'posted to Inbox.', 'posted to Inbox.')); }
      if (k === 'wip') { var on = ns.some(function (y) { return !y.wip; }); ns.forEach(function (y) { if (on) y.wip = true; else delete y.wip; }); V.picked = []; return done(on ? many(ns, 'moved to Drafts.', 'moved to Drafts.') : many(ns, 'removed from Drafts.', 'removed from Drafts.')); }
      if (k === 'file') { ns = shownOrder(ns.map(function (y) { return y.id; })).filter(raw_); ns.forEach(function (y) { fileAt(y, toFollow(y)); }); V.picked = []; return done(ns.length + ' notes filed under Ideas.'); }
      if (k === 'drop' || k === 'restore') { ns.forEach(function (y) { if (k === 'drop') y.gone = new Date().toISOString(); else if (y.gone) delete y.gone; else { y.arch = false; y.no = ''; delete y.hub; delete y.wip; } }); tidy(); V.id = null; V.picked = []; return done(k === 'drop' ? many(ns, 'moved to Trash.', 'moved to Trash.') : V.box === 'trash' ? many(ns, 'restored.', 'restored.') : many(ns, 'moved to the inbox.', 'moved to the inbox.')); }
      if (k === 'forever' || k === 'discard') {
        var out = (k === 'discard' ? [n] : ns).map(function (y) { return y.id; }), was = k === 'discard' && blank(n);
        A.data().notes = raw().filter(function (y) { return out.indexOf(y.id) < 0; }); raw().forEach(function (y) { y.links = y.links.filter(function (l) { return out.indexOf(l.to) < 0; }); });
        V.picked = []; if (k === 'discard') { V.comp = null; V.id = V.prev; } else V.id = null;
        A.changed(); if (A.where() === 'notes') draw(); else { drawNav(); drawComp(); } if (!was) A.tell(k === 'discard' ? 'Note discarded.' : 'Deleted forever.', true); return;
      }
      if (k === 'pair') { var o = shownOrder(V.picked), first = o[0]; o.slice(1).forEach(function (y) { if (!linked(first, y)) first.links.push({ to: y.id, why: '' }); }); V.picked = []; A.changed(); open(first.id); last('.why'); return A.tell('Linked.', true); }
      if (k === 'hub') { n.hub = !n.hub; return done(); }
      if (k === 'join') return join(id);
      if (k === 'unlink') { n.links = n.links.filter(function (l) { return l.to !== id; }); x.links = x.links.filter(function (l) { return l.to !== n.id; }); A.changed(); redo(); return A.tell('Unlinked.', true); }
    });
    function join(id) { var n = cur(); if (!linked(n, by(id))) n.links.push({ to: id, why: '' }); V.show.link = false; V.q = ''; A.changed(); redo(); var e = el.querySelector('.why[data-of="' + n.id + '"][data-why="' + (n.links.length - 1) + '"]'); if (e) e.focus(); }
    function shownOrder(ids) { return newest(raw()).reverse().filter(function (n) { return ids.indexOf(n.id) > -1; }); }
    el.addEventListener('change', function (ev) {
      var e = ev.target, p = e.getAttribute('data-pick'), d = e.getAttribute('data-done'), s = e.getAttribute('data-step'), t = e.getAttribute('data-label');
      if (p) { V.picked = V.picked.filter(function (x) { return x !== p; }); if (e.checked) V.picked.push(p); drawBulk(); }
      else if (e.name === 'n-after') V.show.after = e.getAttribute('data-after');
      else if (e.id === 'n-every') { V.picked = e.checked ? shown().map(function (n) { return n.id; }) : []; drawList(); }
      else if (t) { A.remember(); setLabel(t, e.checked); }
      else if (d) { by(e.getAttribute('data-id')).asks[+d].done = e.checked; A.changed(); drawNav(); if (V.box === 'asks' && !cur()) drawBox(); }
      else if (s && !e.value.trim()) { cur().pic.steps.splice(+s, 1); V.show.pic = true; A.changed(); redo(); }
    });
    function takeStep() { var e = $('n-step'), n = cur(), t = e && e.value.trim(); if (!t || !n) return false; n.pic = n.pic || {}; (n.pic.steps = n.pic.steps || []).push(t); e.value = ''; A.changed(); return true; }
    $('n-find').addEventListener('input', function () {
      var v = this.value, on = A.where() === 'notes' && !cur() && $('n-list') && V.find; if (!on) leave();
      V.find = v; V.picked = []; if (on && v.trim()) return drawList();
      V.id = V.comp = null; V.show = {}; A.go('notes');
    });
    $('menu').addEventListener('click', function () { el.classList.toggle(innerWidth <= 800 ? 'nav-open' : 'nav-slim'); });
    function typing(e) {   /* [[ offers the other notes and # the labels; the one picked is added, and the caret stays */
      var n = cur(), c = e.selectionStart, t = e.value.slice(0, c), m = /\[\[([^\[\]\n]*)$/.exec(t), h = /(^|\s)#([\p{L}\p{N}][\p{L}\p{M}\p{N}-]*)?$/u.exec(t), q;
      if (m) {
        var other = dated().filter(function (x) { return x !== n && !linked(n, x); }); q = m[1].trim();
        return A.suggest(e, { start: c - m[0].length, items: (q ? other.filter(function (x) { return hit(x, q); }) : near(n, other).concat(other).filter(function (x, i, l) { return l.indexOf(x) === i; })).slice(0, 8).map(function (x) { return { say: name(x), small: from(x) || 'me', put: '', take: function () { addLink(x.id); } }; }) });
      }
      if (!h) return A.suggest(e);
      q = (h[2] || '').toLowerCase();
      var l = headings().filter(function (x) { return tags(n).indexOf(x[0]) < 0 && x[0].toLowerCase().indexOf(q) === 0; }).slice(0, 7).map(function (x) { return { say: x[0], small: x[1] + (x[1] === 1 ? ' note' : ' notes'), put: '', take: function () { addLabel(x[0]); } }; });
      if (/^\p{L}/u.test(q) && !headings().some(function (x) { return x[0].toLowerCase() === q; })) l.push({ say: h[2], small: 'new label', put: '', take: function () { addLabel(h[2]); } });
      A.suggest(e, { start: c - q.length - 1, items: l });
    }
    el.addEventListener('input', function (ev) {
      var e = ev.target, n = cur(), at = function (k) { return e.getAttribute(k); };
      if (e.id === 'n-lab') return drawMenu(e.value);
      if (e.id === 'n-q') { V.q = e.value; return hits(); }
      if (!n || !/^n-|^$/.test(e.id) || e.type === 'checkbox' || e.id === 'n-step') return;
      if (e.tagName === 'TEXTAREA') A.grow(e);
      if (e.id === 'n-idea') { V.show.idea = e.value.replace(/\n/g, ' '); return; }
      if (e.id === 'n-reply') { V.show.reply = e.value; return; }
      if (e.id === 'n-line') n.line = e.value.replace(/\n/g, ' '), soon(); else if (e.id === 'n-body') { n.body = e.value; typing(e); soon(); } else if (e.id === 'n-mine') { n.mine = e.value; typing(e); soon(); } else if (e.id === 'n-at') n.at = e.value;
      else if (e.id === 'n-tags') { n.tags = readTags(e.value); offer(n); soon(); }
      else if (e.id === 'n-where') { var r = A.data().refs.filter(function (x) { return A.sourceName(x.id).toLowerCase() === e.value.trim().toLowerCase(); })[0]; if (r) { n.src = r.id; delete n.where; } else { n.where = e.value.trim(); delete n.src; delete n.at; } $('n-pg').hidden = !r; }
      else if (at('data-why')) by(at('data-of')).links[+at('data-why')].why = e.value; else if (at('data-ask')) n.asks[+at('data-ask')].q = e.value; else if (at('data-step')) { n.pic.steps[+at('data-step')] = e.value; e.size = Math.max(4, e.value.length); } else return;
      A.changed();
    });
    el.addEventListener('keydown', function (ev) {
      var e = ev.target; if (ev.isComposing) return;
      A.sugKeys(ev); if (ev.defaultPrevented) return;
      var cmd = ev.ctrlKey || ev.metaKey;
      if (ev.key === 'Escape' && V.show.file && e.closest('#n-file')) { ev.preventDefault(); return el.querySelector('[data-n="unfile"]').click(); }
      if (ev.key === 'Escape' && V.menu) { ev.preventDefault(); return shut(); }
      if (cmd && ev.key === 'Enter' && e.id === 'n-reply') { ev.preventDefault(); return el.querySelector('[data-n="send"]').click(); }
      if (V.comp && ev.key === 'Escape') { ev.preventDefault(); return close(); }
      if (V.comp && ev.key === 'Enter' && cmd) { ev.preventDefault(); return post(); }
      if (ev.key !== 'Enter' || ev.shiftKey) return;
      if (e.id === 'n-step') { ev.preventDefault(); if (takeStep()) { redo(); $('n-step').focus(); } }
      else if (e.id === 'n-idea' || e.name === 'n-after') { ev.preventDefault(); el.querySelector('[data-n="filego"]').click(); }
      else if (e.id === 'n-lab') { ev.preventDefault(); var b = $('n-labs').querySelector('[data-n]') || $('n-labs').querySelector('input'); if (b && e.value.trim()) b.click(); }
      else if (V.comp && /^n-(where|at|tags|line)$/.test(e.id)) { ev.preventDefault(); $({ 'n-where': 'n-line', 'n-at': 'n-line', 'n-line': 'n-tags', 'n-tags': 'n-body' }[e.id]).focus(); }
      else if (e.id === 'n-line') { ev.preventDefault(); $('n-body').focus(); }
      else if (e.id === 'n-q') ev.preventDefault();
    });
    document.addEventListener('keydown', function (ev) {   /* the keys mail uses */
      if (ev.defaultPrevented || ev.altKey || !el.offsetParent) return;
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k' && cur() && !cur().gone) { ev.preventDefault(); V.show.link = true; V.show.file = false; redo(); return $('n-q').focus(); }
      var f = document.activeElement; if (ev.ctrlKey || ev.metaKey || /^(TEXTAREA|SELECT)$/.test(f.tagName) || (f.tagName === 'INPUT' && f.type !== 'checkbox')) return;
      var k = ev.key, r = f.closest && f.closest('[data-row]'), rows = [].slice.call(el.querySelectorAll('#n-main [data-row]')), press = function (n) { var b = (r || $('n-main')).querySelector('[data-n="' + n + '"]'); if (b) b.click(); return !!b; };
      el.classList.add('by-key');
      if (k === 'z' && $('w-undo') && !$('w-told').hidden) $('w-undo').click(); else if (k === 'c') compose(); else if (k === '/') $('n-find').focus();
      else if (A.where() !== 'notes' || V.comp) return;
      else if ((k === 'j' || k === 'k') && !V.id) { var i = rows.indexOf(r) + (k === 'j' ? 1 : -1), to = rows[Math.max(0, Math.min(rows.length - 1, i))]; if (to) to.querySelector('.open').focus(); }
      else if (k === 'j' || k === 'k') { var bs = el.querySelectorAll('.n-bar [data-n="open"]'); if (bs.length) bs[k === 'j' ? 1 : 0].click(); }
      else if (k === 'x' && r) r.querySelector('input').click();
      else if (k === 's') press('star'); else if (k === 'w' && (V.id || r || V.picked.length)) { if (!press('wip')) press('post'); } else if (k === 'e' || k === '#') { var at = rows.indexOf(r); press(k === 'e' ? 'file' : 'drop'); if (k === 'e') { ev.preventDefault(); return; } rows = el.querySelectorAll('#n-main [data-row] .open'); if (r && rows.length) rows[Math.min(at, rows.length - 1)].focus(); }
      else if (k === 'l') press('label'); else if (V.id && k === 'r') press('reply'); else if (V.id && k === 'u') press('back'); else return;
      ev.preventDefault();
    });
    window.addEventListener('resize', function () { [].forEach.call(el.querySelectorAll('#n-main textarea, #n-comp textarea'), A.grow); });

    return { draw: draw, nav: drawNav, open: open, mark: mark, add: make, by: by, tidy: tidy, row: row, name: name, list: function (q) { return dated().filter(function (n) { return hit(n, q); }); } };
  }
  window.ZibNotes = { mount: mount };
})();
