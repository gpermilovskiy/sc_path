window.BunkerLeaderboard = (function () {
  'use strict';
  var CFG = window.BUNKER_CONFIG;
  var KEY = CFG.storage.boardKey, SIZE = CFG.storage.boardSize;
  var R = CFG.remote || {};
  var enabled = !!(R.url && /^https:\/\/script\.google\.com\//.test(R.url));
  var QUEUE = 'bunker13.queue.v1', DEVICE = 'bunker13.device';
  var board = { el: null, sub: null, mode: enabled ? 'global' : 'local' };

  function deviceId() {
    var id = null; try { id = localStorage.getItem(DEVICE); } catch (e) {}
    if (!id) {
      id = 'd-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
      try { localStorage.setItem(DEVICE, id); } catch (e) {}
    }
    return id;
  }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function medal(i) { return i === 0 ? '👑' : i === 1 ? '🥈' : i === 2 ? '🥉' : String(i + 1); }

  /* ---------- локальный топ (офлайн-fallback) ---------- */
  function load() { try { var l = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; } }
  function persist(l) { try { localStorage.setItem(KEY, JSON.stringify(l)); } catch (e) {} }
  function addLocal(run) {
    var l = load();
    l.push({ n: run.name, s: run.score | 0, w: run.wave | 0, v: !!run.victory, b: run.bosses | 0, t: Date.now() });
    l.sort(function (a, b) { return b.s - a.s || a.t - b.t; });
    l = l.slice(0, SIZE); persist(l); return l;
  }
  function best() { var l = load(); return l.length ? l[0].s : 0; }

  /* ---------- очередь и отправка ---------- */
  function queue() { try { return JSON.parse(localStorage.getItem(QUEUE) || '[]'); } catch (e) { return []; } }
  function saveQueue(q) { try { localStorage.setItem(QUEUE, JSON.stringify(q.slice(-20))); } catch (e) {} }
  function post(p) {
    return fetch(R.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(p) })
      .then(function (r) { return r.json(); });
  }
  function submit(run) {
    if (!enabled) return Promise.resolve({ ok: false, error: 'disabled' });
    var p = { secret: R.secret || '', season: R.season || 1, client: R.client || 'dev',
      name: run.name, score: run.score, wave: run.wave, bosses: run.bosses,
      victory: !!run.victory, duration: run.duration, device: deviceId() };
    return post(p).catch(function () { var q = queue(); q.push(p); saveQueue(q); return { ok: false, error: 'queued' }; });
  }
  function flush() {
    if (!enabled) return Promise.resolve();
    var q = queue(); if (!q.length) return Promise.resolve();
    saveQueue([]);
    return Promise.all(q.map(function (p) { return post(p).catch(function () { return null; }); }))
      .then(function (res) {
        var dead = [];
        res.forEach(function (r, i) { if (!r || (r.ok === false && r.error !== 'too-fast')) dead.push(q[i]); });
        if (dead.length) saveQueue(dead.concat(queue()).slice(-20));
        refreshGlobal();
      });
  }
  function fetchTop() {
    if (!enabled) return Promise.reject(new Error('disabled'));
    return fetch(R.url + '?action=top').then(function (r) { return r.json(); });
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
    board.el.innerHTML = l.length
      ? l.map(function (r, i) { return rowHtml(i, r.n, r.v ? 'босс ' + (r.b || CFG.boss.victoryLevel) : 'боссов ' + (r.b || 0), r.s, r.v); }).join('')
      : '<li class="lb-empty">Локальный журнал пуст.</li>';
  }
  function renderGlobal() {
    if (!board.el) return;
    if (board.sub) board.sub.textContent = 'загрузка журнала сектора…';
    board.el.innerHTML = '<li class="lb-empty">⏳ связь с орбитой…</li>';
    fetchTop().then(function (res) {
      if (!res || !res.ok || !res.top) throw new Error('bad-response');
      if (board.sub) board.sub.textContent = 'сезон ' + res.season + ' · топ-10 по лучшему забегу';
      board.el.innerHTML = res.top.length
        ? res.top.map(function (p) { return rowHtml(p.rank - 1, p.name, 'боссов ' + p.bosses + ' · забегов ' + p.runs, p.score, p.victory); }).join('')
        : '<li class="lb-empty">Журнал сектора пуст. Стань первым.</li>';
    }).catch(function () {
      if (board.sub) board.sub.textContent = 'нет связи · показан локальный топ';
      renderLocal();
    });
  }
  function render() { board.mode === 'global' && enabled ? renderGlobal() : renderLocal(); }
  function refreshGlobal() { if (board.el && board.mode === 'global') renderGlobal(); }

  function mountBoard(listEl, subEl) {
    board.el = listEl; board.sub = subEl || null;
    var tabs = document.querySelectorAll('[data-board]');
    tabs.forEach(function (t) {
      t.addEventListener('click', function () {
        board.mode = t.getAttribute('data-board');
        tabs.forEach(function (x) { x.classList.toggle('active', x === t); });
        render();
      });
      t.classList.toggle('active', t.getAttribute('data-board') === board.mode);
      if (t.getAttribute('data-board') === 'global' && !enabled) { t.disabled = true; t.title = 'Веб-приложение не настроено'; }
    });
    render();
  }

  /* ---------- единая точка записи забега ---------- */
  function recordRun(run) {
    addLocal(run);
    return submit(run).then(function (info) {
      if (info && info.ok) refreshGlobal();
      return info;
    });
  }

  window.addEventListener('online', flush);
  setTimeout(flush, 1500);

  return {
    best: best, addLocal: addLocal, recordRun: recordRun, mountBoard: mountBoard,
    refreshGlobal: refreshGlobal, flush: flush,
    remoteEnabled: function () { return enabled; }
  };
})();