window.BunkerLeaderboard = (function () {
  'use strict';
  var CFG = window.BUNKER_CONFIG;
  var KEY = CFG.storage.boardKey, SIZE = CFG.storage.boardSize;

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      var list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch (e) { return []; }
  }
  function persist(list) {
    try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) {}
  }
  function add(name, score, wave, win, bossLevel) {
    var list = load();
    list.push({
      n: String(name || 'АНОНИМ').slice(0, CFG.storage.nameMax),
      s: score | 0, w: wave | 0, v: !!win, b: bossLevel | 0, t: Date.now()
    });
    list.sort(function (a, b) { return b.s - a.s || a.t - b.t; });
    list = list.slice(0, SIZE);
    persist(list);
    return list;
  }
  function best() { var l = load(); return l.length ? l[0].s : 0; }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function medal(i) { return i === 0 ? '👑' : i === 1 ? '🥈' : i === 2 ? '🥉' : String(i + 1); }
  function render(el) {
    if (!el) return;
    var list = load();
    if (!list.length) {
      el.innerHTML = '<li class="lb-empty">Журнал сектора пуст. Стань первым, кто впишет имя.</li>';
      return;
    }
    var html = '';
    list.forEach(function (r, i) {
      html += '<li class="lb-row' + (i === 0 ? ' lb-top' : '') + '">' +
        '<span class="lb-rank">' + medal(i) + '</span>' +
        '<span class="lb-name">' + esc(r.n) + (r.v ? '<span class="lb-win">ПОБЕДА</span>' : '') + '</span>' +
        '<span class="lb-wave">' + (r.v ? 'босс ' + (r.b || CFG.boss.victoryLevel) : 'волна ' + (r.w || 1)) + '</span>' +
        '<span class="lb-score">' + (r.s | 0) + '</span></li>';
    });
    el.innerHTML = html;
  }
  return { load: load, add: add, best: best, render: render };
})();