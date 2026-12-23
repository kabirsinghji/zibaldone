(function () {
  var FILE = 'notes.json', DEFAULT_REPO = 'kabirsinghji/zibaldone-notes', KHYAL = 'kabirsinghji/khyalee', PIECES = 'data/khyal.json';
  var $ = function (id) { return document.getElementById(id); };
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} return null; }
  function sstore(k, v) { try { if (v === undefined) return sessionStorage.getItem(k); if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) {} return null; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function json(d) { return JSON.stringify(d, null, 2) + '\n'; }
  function slug(s) { return String(s).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'piece'; }

  /* ---------------------------------------------------------------- GitHub -- */
  function gh(path, opts) {
    var c = cfg(); opts = opts || {};
    var headers = { 'Accept': 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' };
    if (c.token) headers.Authorization = 'Bearer ' + c.token;
    if (opts.body) headers['Content-Type'] = 'application/json';
    return fetch('https://api.github.com' + path, { method: opts.method || 'GET', headers: headers, body: opts.body ? JSON.stringify(opts.body) : undefined, cache: 'no-store' })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) { var e = new Error(j.message || 'GitHub answered ' + r.status); e.status = r.status; throw e; } return j; }); });
  }
  function b64decode(b) { var bin = atob(b.replace(/\s/g, '')), bytes = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i); return new TextDecoder().decode(bytes); }
  function b64encode(s) { var bytes = new TextEncoder().encode(s), bin = ''; for (var i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(bin); }


  var S = { data: null, saved: '', sha: null, khyal: null };   /* data: notes.json; saved: its text as GitHub last had it; khyal: what Khyal publishes */
  /* its own token, or failing that the one the admin pages of the main site and Khyal keep, since all are on kabirsinghji.github.io */
  function own() { return sstore('zib.token') || store('zib.token') || ''; }
  function cfg() { return { token: own() || sstore('adm.token') || store('adm.token') || '', repo: store('zib.repo') || DEFAULT_REPO }; }
  function note(kind, text) { $('note').className = 'note' + (kind === 'err' ? ' err' : ''); $('note').textContent = text; }

  /* ---------------------------------------------------------------- the notes --
     notes.json in a private repository of its own. It saves itself a few seconds after a change and looks for changes from other devices whenever the page is come back to. A copy is kept on this device, so
     nothing is lost without a connection; what was written meanwhile is put together with what is on GitHub. */
  var timer = 0, busy = false, again = false;
  function whole(d) { return { notes: d.notes || [], articles: d.articles || [], refs: d.refs || [], style: d.style || 'chicago-notes-bibliography' }; }   /* always in this order, so that two copies can be compared as text */
  function parse(t) { return whole(t ? JSON.parse(t) : {}); }
  function merge(base, mine, theirs) {   /* both sides' changes since base; one thing changed on both is kept twice */
    var out = { style: mine.style !== base.style ? mine.style : theirs.style };
    ['notes', 'articles', 'refs'].forEach(function (k) {
      function map(l) { var o = {}; l.forEach(function (x) { o[x.id] = x; }); return o; }
      function same(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
      var b = map(base[k]), m = map(mine[k]), t = map(theirs[k]), list = [];
      mine[k].forEach(function (x) {
        var y = t[x.id], was = b[x.id];
        if (!y) { if (!was || !same(x, was)) list.push(x); return; }
        if (same(x, y) || same(y, was)) { list.push(x); return; }
        if (same(x, was)) { list.push(y); return; }
        list.push(x);
        if (k !== 'refs') { var twin = JSON.parse(JSON.stringify(y)), f = k === 'notes' ? 'line' : 'title'; twin.id += 'x' + Date.now().toString(36); twin[f] = (twin[f] || '') + ' (from another device)'; list.push(twin); }
      });
      theirs[k].forEach(function (y) { if (!m[y.id] && !(b[y.id] && same(y, b[y.id]))) list.push(y); });
      out[k] = list;
    });
    return whole(out);
  }
  function keep() { store('zib.notes', JSON.stringify({ base: S.saved, text: json(S.data) })); }
  function status(t) {
    ZibDraft.status(t || (!cfg().token ? 'Only on this device: connect under Settings' : json(S.data) === S.saved ? 'Saved' : 'Saving…'));
  }
  function fetchNotes() {
    var c = cfg();
    return gh('/repos/' + c.repo + '/contents/' + FILE + '?ref=main').then(function (f) { return { text: b64decode(f.content), sha: f.sha }; }, function (e) { if (e.status === 404) return { text: null, sha: null }; throw e; });
  }
  function pull() {   /* bring in what other devices saved */
    return fetchNotes().then(function (r) {
      if (r.sha === S.sha) return;
      var theirs = parse(r.text), now = json(S.data); S.data = merge(parse(S.saved), S.data, theirs);
      S.saved = json(theirs); S.sha = r.sha; if (json(S.data) !== now) ZibDraft.reload(); keep();
    });
  }
  function away(e) { status(e.status === 401 || e.status === 403 || e.status === 404 ? 'Kept on this device: the token cannot reach ' + cfg().repo + ' yet, see Settings' : e.status ? 'Not saved to GitHub: ' + e.message : 'No connection: kept on this device'); clearTimeout(timer); timer = setTimeout(push, 30000); }
  function push(tries) {
    clearTimeout(timer);
    if (!S.data || !cfg().token) return;
    if (busy) { again = true; return; }
    busy = true; tries = tries || 0;
    (S.sha === undefined ? pull() : Promise.resolve()).then(function () {
      var text = json(S.data); if (text === S.saved) return;
      var body = { message: 'Update the Zibaldone', content: b64encode(text), branch: 'main' }; if (S.sha) body.sha = S.sha;
      status();
      return gh('/repos/' + cfg().repo + '/contents/' + FILE, { method: 'PUT', body: body }).then(function (r) { S.sha = r.content.sha; S.saved = text; keep(); });
    }).then(function () { busy = false; status(); if (again) { again = false; push(); } }, function (e) {
      busy = false;
      if ((e.status === 409 || e.status === 422) && tries < 3) return pull().then(function () { push(tries + 1); }).catch(away);   /* another device saved first */
      away(e);
    });
  }
  function notesChanged() { keep(); status(); clearTimeout(timer); timer = setTimeout(push, 3000); }
  function loadNotes() {   /* start from this device's copy; sha undefined: GitHub has not been asked yet */
    var k = JSON.parse(store('zib.notes') || 'null'), old = k ? null : JSON.parse(store('khy.drafts') || 'null');
    if (old) k = { base: json(parse(null)), text: old.text };   /* what was written on this device while this was part of Khyal's admin page */
    S.data = parse(k && k.text); S.saved = k ? k.base : json(parse(null)); S.sha = undefined;
    ZibDraft.reload(); status();
    if (!cfg().token) return;
    status('Loading…'); pull().then(function () { status(); push(); }, away);
  }
  document.addEventListener('visibilitychange', function () {
    if (!S.data || !cfg().token) return;
    if (document.hidden) push(); else if (!busy) pull().then(function () { push(); status(); }).catch(away);
  });
  window.addEventListener('online', function () { push(); });

  /* ---------------------------------------------------------------- publishing on Khyal -- */
  function khyalFile() { return gh('/repos/' + KHYAL + '/contents/' + PIECES).then(function (f) { return { data: JSON.parse(b64decode(f.content)), sha: f.sha }; }); }
  function loadKhyal() { return khyalFile().then(function (f) { S.khyal = f.data; }); }
  function publish(title, section, body) {   /* onto the file as it is now: the piece of that title, or a new one */
    if (!cfg().token) return Promise.reject(new Error('Connect under Settings first'));
    return khyalFile().then(function (f) {
      var d = f.data, t = title.trim(), p = d.pieces.filter(function (x) { return x.title.trim().toLowerCase() === t.toLowerCase(); })[0], isNew = !p;
      if (!p) { var base = slug(t), id = base, n = 2; while (d.pieces.some(function (x) { return x.id === id; })) id = base + '-' + n++; p = { id: id, section: section, title: t, date: new Date().toISOString().slice(0, 10) }; d.pieces.unshift(p); }
      p.section = section; p.body = body;
      return gh('/repos/' + KHYAL + '/contents/' + PIECES, { method: 'PUT', body: { message: (isNew ? 'Publish ' : 'Update ') + t + ' from the Zibaldone', content: b64encode(json(d)), sha: f.sha, branch: 'main' } }).then(function () { S.khyal = d; return { isNew: isNew, id: p.id }; });
    });
  }

  /* -------------------------------------------------------------- settings -- */
  function fillSettings() { var c = cfg(); $('token').value = own(); $('token').placeholder = c.token && !own() ? 'Using the one the admin pages keep here' : 'github_pat_…'; $('repo').value = c.repo; $('remember').checked = true; }
  $('connect').onclick = function () {
    var t = $('token').value.trim() || own(), repo = $('repo').value.trim() || DEFAULT_REPO;
    store('zib.repo', repo === DEFAULT_REPO ? null : repo);
    if ($('remember').checked) { store('zib.token', t); sstore('zib.token', null); } else { sstore('zib.token', t); store('zib.token', null); }
    fillSettings(); note('', 'Checking the token…');
    gh('/repos/' + repo).then(function (r) {
      if (!r.permissions || !r.permissions.push) throw new Error('the token can read ' + repo + ' but cannot write to it. Give it Contents: Read and write');
      loadNotes(); note('', 'Connected to ' + repo + (r.private ? ', which is private.' : '. That repository is public: anyone can read what you write.'));
    }).catch(function (e) { note('err', 'Could not connect: ' + e.message + (e.status === 404 ? '. Add ' + repo + ' to the token on GitHub' : '') + '.'); });
  };
  $('forget').onclick = function () { store('zib.token', null); sstore('zib.token', null); fillSettings(); status(); note('', 'The Zibaldone’s own token was removed from this device.' + (cfg().token ? ' It now uses the one the admin pages keep here.' : '')); };
  $('settings').onclick = function () { var on = $('set').hidden; $('set').hidden = !on; $('app').hidden = on; $('settings').setAttribute('aria-pressed', on); if (!on) { note('', ''); ZibDraft.show(); } };
  $('set-back').onclick = function () { $('settings').click(); };
  $('home').onclick = function () { if (!$('set').hidden) $('settings').click(); document.querySelector('#n-nav [data-box="inbox"]').click(); };
  $('n-find').addEventListener('focus', function () { if (!$('set').hidden) { $('settings').click(); this.focus(); } });
  [].forEach.call(document.querySelectorAll('[data-icon]'), function (e) { e.insertAdjacentHTML('afterbegin', ZibIcon(e.getAttribute('data-icon'))); });

  ZibDraft.mount({ el: $('app'), data: function () { return S.data; }, changed: notesChanged, slug: slug, khyal: function () { return S.khyal; }, loadKhyal: loadKhyal, publish: publish });

  /* ------------------------------------------------------------------ lock --
     The lock is the SHA-256 (lowercase hex) of the password, the same lock as the admin pages of the main site and
     Khyal, so one password opens all three. To change it:  printf %s 'the-password' | shasum -a 256
     This only keeps casual visitors out: the page is public. What protects the notes is that they are in a private
     repository, which nothing reads without the token. */
  var LOCK = 'e2768b52d33e87d7709986ff90a50a65ec7a186bd8dc0d1d5dc8a07afd3f3ac8';
  function start() { document.querySelector('.wrap').classList.remove('locked'); fillSettings(); loadNotes(); ZibDraft.show(); }
  function digest(pw) { return crypto.subtle.digest('SHA-256', new TextEncoder().encode(pw)).then(function (buf) { return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); }); }
  $('gate').addEventListener('submit', function (ev) {
    ev.preventDefault(); var pw = $('gate-pw').value.trim();
    digest(pw).then(function (h) {
      if (h !== LOCK) { $('gate-err').hidden = false; $('gate-pw').select(); return; }
      if ($('gate-stay').checked) store('khy.open', '1'); else sstore('khy.open', '1');   /* open until this tab is closed, unless asked to stay */
      return accept(pw).then(start);
    });
  });

  /* A phone is set up by a code made under Settings: this page's address with the access token after the #, locked with the
     password (PBKDF2, then AES-GCM). The part after # is never sent to a server, and without the password it is of no use. */
  function invite() { return (/^#phone=([\w-]+)$/.exec(location.hash) || [])[1]; }
  function fresh() { return invite() && invite() !== store('zib.phone'); }   /* a code this device has not taken yet */
  function lockKey(pw, salt) {
    return crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveKey'])
      .then(function (k) { return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: salt, iterations: 600000 }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); });
  }
  function accept(pw) {
    var code = invite(); if (!fresh()) return Promise.resolve();
    var b = Uint8Array.from(atob(code.replace(/-/g, '+').replace(/_/g, '/')), function (c) { return c.charCodeAt(0); });
    return lockKey(pw, b.slice(0, 16)).then(function (k) { return crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(16, 28) }, k, b.slice(28)); })
      .then(function (t) { store('zib.token', new TextDecoder().decode(t)); store('zib.phone', code); }, function () { alert('This phone code is no longer good. Make a new one on your computer, under Settings.'); });
  }
  $('ph-make').onclick = function () {
    var pw = $('ph-pw').value.trim(), t = own(); $('ph-pw').value = ''; $('ph-out').innerHTML = '';
    function say(x) { $('ph-note').textContent = x; }
    if (!t) return say('First connect with a token of its own, above. The one the admin pages use can change every repository you have, so it should not travel to a phone.');
    digest(pw).then(function (h) {
      if (h !== LOCK) return say('That is not the password.');
      var salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
      return Promise.all([lockKey(pw, salt).then(function (k) { return crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, k, new TextEncoder().encode(t)); }), window.qrcode || new Promise(function (ok, no) { var s = document.createElement('script'); s.src = 'vendor/qrcode.js'; s.onload = ok; s.onerror = no; document.head.appendChild(s); })]).then(function (r) {
        var code = btoa(String.fromCharCode.apply(null, Array.from(salt).concat(Array.from(iv), Array.from(new Uint8Array(r[0]))))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
        var q = window.qrcode(0, 'L'); q.addData(location.href.split('#')[0] + '#phone=' + code); q.make();
        $('ph-out').innerHTML = q.createSvgTag({ cellSize: 4, margin: 16, scalable: true });
        say('Point your phone’s camera at it and open the link.');
      });
    });
  };

  if (navigator.serviceWorker) navigator.serviceWorker.register('sw.js').catch(function () {});
  if ((store('khy.open') || sstore('khy.open')) && !fresh()) start(); else $('gate-pw').focus();
})();
