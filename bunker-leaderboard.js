window.BunkerLeaderboard = (function () {
  'use strict';
  var CFG = window.BUNKER_CONFIG;
  var KEY = CFG.storage.boardKey, SIZE = CFG.storage.boardSize;
  var R = CFG.remote || {};
  var enabled = !!(R.url && /^https:\/\/script\.google\.com\//.test(R.url));
  var QUEUE = 'bunker13.queue.v2', DEVICE = 'bunker13.device';
  var board = { el: null, sub: null, mode: enabled ? 'global' : 'local' };

  function deviceId() {
    var id = null; try { id = localStorage.getItem(DEVICE); } catch (e) {}
    if (!id) { id = 'd-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10); try { localStorage.setItem(DEVICE, id); } catch (e) {} }
    return id;
  }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function medal(i) { return i === 0 ? '👑' : i === 1 ? '🥈' : i === 2 ? '🥉' : String(i + 1); }

  /* ---------- локальный топ ---------- */
  function load() { try { var l = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; } }
  function persist(l) { try { localStorage.setItem(KEY, JSON.stringify(l)); } catch (e) {} }
  function addLocal(run) {
    var l = load();
    l.push({ n: run.name, s: run.score | 0, w: run.wave | 0, v: !!run.victory, b: run.bosses | 0, t: Date.now() });
    l.sort(function (a, b) { return b.s - a.s || a.t - b.t; });
    l = l.slice(0, SIZE); persist(l); return l;
  }
  function best() { var l = load(); return l.length ? l[0].s : 0; }

  /* ---------- сеть ---------- */
  function queue() { try { return JSON.parse(localStorage.getItem(QUEUE) || '[]'); } catch (e) { return []; } }
  function saveQueue(q) { try { localStorage.setItem(QUEUE, JSON.stringify(q.slice(-20))); } catch (e) {} }
  function fetchJSON(url, opts, ms) {
    var ctl = ('AbortController' in window) ? new AbortController() : null;
    var to = setTimeout(function () { if (ctl) ctl.abort(); }, ms || 8000);
    var o = opts || {};
    if (ctl) o.signal = ctl.signal;
    return fetch(url, o).then(function (r) { clearTimeout(to); if (!r.ok) throw { code: 'http' + r.status }; return r.json(); })
      .catch(function (err) { clearTimeout(to); throw (err && err.code) ? err : { code: 'network' }; });
  }
  function submit(run) {
    if (!enabled) return Promise.resolve({ ok: false, error: 'disabled' });
    var payload = { secret: R.secret || '', season: R.season || 1, client: R.client || 'dev',
      name: run.name, score: run.score, wave: run.wave, bosses: run.bosses, victory: !!run.victory, duration: run.duration, device: deviceId() };
    return fetchJSON(R.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(payload) }, 9000)
      .then(function (j) { if (!j || j.ok !== true) throw { code: (j && j.error) || 'bad-response' }; return j; })
      .catch(function (err) { var q = queue(); q.push(payload); saveQueue(q); return { ok: false, error: err.code || 'network' }; });
  }
  function flush() {
    if (!enabled) return Promise.resolve();
    var q = queue(); if (!q.length) return Promise.resolve();
    saveQueue([]);
    return Promise.all(q.map(function (p) {
      return fetchJSON(R.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(p) }, 9000).catch(function () { return null; });
    })).then(function (res) {
      var dead = []; res.forEach(function (r, i) { if (!r) dead.push(q[i]); });
      if (dead.length) saveQueue(dead.concat(queue()));
      if (board.mode === 'global') renderGlobal();
    });
  }
  function fetchTop() {
    if (!enabled) return Promise.reject({ code: 'disabled' });
    return fetchJSON(R.url + '?action=top', null, 8000).then(function (j) { if (!j || j.ok !== true || !j.top) throw { code: 'bad-response' }; return j; });
  }

  /* ---------- отрисовка ---------- */
  function rowHtml(i, name, meta, score, win) {
    return '<li class="lb-row' + (i === 0 ? ' lb-top' : '') + '">' +
      '<span class="lb-rank">' + medal(i) + '</span>' +
      '<span class="lb-name">' + esc(name) + (win ? '<span class="lb-win">ПОБЕДА</span>' : '') + '</span>' +
      '<span class="lb-wave">' + esc(meta) + '</span>' +
      '<span class="lb-score">' + (score | 0) + '</span></li>';
  }
  function renderLocal() {
    var l = load();
    if (board.sub) board.sub.textContent = 'офлайн-копия · топ-' + SIZE;
    board.el.innerHTML = l.length ? l.map(function (r, i) { return rowHtml(i, r.n, r.v ? 'босс ' + (r.b || CFG.boss.victoryLevel) : 'боссов ' + (r.b || 0), r.s, r.v); }).join('')
      : '<li class="lb-empty">Локальный журнал пуст.</li>';
  }
  function renderGlobal() {
    if (!board.el) return;
    if (board.sub) board.sub.textContent = 'загрузка журнала сектора…';
    board.el.innerHTML = '<li class="lb-empty">⏳ связь с орбитой…</li>';
    fetchTop().then(function (res) {
      if (board.sub) board.sub.textContent = 'сезон ' + res.season + ' · топ-10 по лучшему забегу';
      board.el.innerHTML = res.top.length ? res.top.map(function (p) { return rowHtml(p.rank - 1, p.name, 'боссов ' + p.bosses + ' · забегов ' + p.runs, p.score, p.victory); }).join('')
        : '<li class="lb-empty">Журнал сектора пуст. Стань первым.</li>';
    }).catch(function (err) {
      if (board.sub) board.sub.textContent = 'ошибка: ' + (err && err.code ? err.code : 'offline') + ' · показан локальный топ';
      renderLocal();
    });
  }
  function render() { (board.mode === 'global' && enabled) ? renderGlobal() : renderLocal(); }
  function refreshGlobal() { if (board.el && board.mode === 'global') renderGlobal(); }

  function mountBoard(listEl, subEl) {
    board.el = listEl; board.sub = subEl || null;
    var tabs = document.querySelectorAll('[data-board]');
    tabs.forEach(function (t) {
      var isGlobal = t.getAttribute('data-board') === 'global';
      if (isGlobal && !enabled) { t.disabled = true; t.title = 'remote.url не настроен в bunker-config.js'; }
      t.classList.toggle('active', t.getAttribute('data-board') === board.mode);
      t.addEventListener('click', function () {
        if (t.disabled) return;
        board.mode = t.getAttribute('data-board');
        tabs.forEach(function (x) { x.classList.toggle('active', x === t); });
        render();
      });
    });
    if (!enabled && board.mode === 'global') board.mode = 'local';
    render();
  }

  function recordRun(run) {
    addLocal(run);
    return submit(run).then(function (info) { if (info && info.ok) refreshGlobal(); return info; });
  }

  window.addEventListener('online', flush);
  setTimeout(flush, 1500);
  if (enabled) setTimeout(function () { fetchJSON(R.url + '?action=ping', null, 6000).catch(function () {}); }, 800);

  return { best: best, addLocal: addLocal, add: addLocal, recordRun: recordRun, mountBoard: mountBoard, render: render, renderLocal: renderLocal, refreshGlobal: refreshGlobal, flush: flush, remoteEnabled: function () { return enabled; } };
})();