/* bunker-bot.js · автопилот БОТ-13 · сборка 5.1
   Очереди с учётом урона в полёте, альт вместо щита, приоритет красных залпов, отчёт о забеге. */
(function () {
  'use strict';
  if (window.BunkerBot) return;
  var $ = function (s) { return document.querySelector(s); };
  var cv = $('#cv'); if (!cv) return;
  var BUILD = '5.1', TAU = 6.2832;
  var COARSE = !!(window.matchMedia && window.matchMedia('(pointer:coarse)').matches);

  var css = '#bot-panel{position:fixed;top:70px;right:14px;z-index:90;width:300px;max-width:calc(100vw - 20px);' +
  'font-family:var(--body,sans-serif);color:var(--ink,#e9effc);background:linear-gradient(165deg,rgba(19,28,40,.97),rgba(10,15,22,.97));' +
  'border:1px solid var(--ln2,#2a3d55);border-radius:14px;box-shadow:0 18px 50px rgba(0,0,0,.62);backdrop-filter:blur(10px);overflow:hidden}' +
  '#bot-panel *{box-sizing:border-box}' +
  '#bot-head{display:flex;align-items:center;gap:8px;padding:10px 12px;cursor:pointer;user-select:none;' +
  'background:linear-gradient(90deg,rgba(67,200,255,.18),rgba(176,107,255,.1));border-bottom:1px solid var(--ln,#1e2c3e)}' +
  '#bot-head .dot{width:9px;height:9px;border-radius:50%;background:#5d6d90;flex-shrink:0;transition:.2s}' +
  '#bot-panel.on #bot-head .dot{background:#9bec3a;box-shadow:0 0 10px #9bec3a;animation:bpl 1.1s infinite}' +
  '#bot-head b{font-family:var(--disp,sans-serif);font-size:.7rem;letter-spacing:.07em}' +
  '#bot-head small{font-family:var(--mono,monospace);font-size:.5rem;color:var(--dim,#5d6d90);letter-spacing:.1em}' +
  '#bot-min{margin-left:auto;background:none;border:1px solid var(--ln2,#2a3d55);color:var(--mut,#93a3c4);width:24px;height:24px;' +
  'border-radius:8px;cursor:pointer;font-size:.78rem;line-height:1;flex-shrink:0;transition:.2s}' +
  '#bot-min:hover{color:#e9effc;border-color:#43c8ff}' +
  '#bot-body{padding:11px 12px 12px;display:flex;flex-direction:column;gap:9px}' +
  '#bot-panel.closed #bot-body{display:none}#bot-panel.closed #bot-min{transform:rotate(-90deg)}' +
  '#bot-status{font-family:var(--mono,monospace);font-size:.53rem;color:var(--mut,#93a3c4);display:grid;' +
  'grid-template-columns:1fr 1fr 1fr;gap:3px 8px;padding:7px 9px;border:1px solid var(--ln,#1e2c3e);border-radius:9px;background:rgba(6,10,16,.6)}' +
  '#bot-status b{color:var(--gold,#ffd75e)}' +
  '#bot-goal{grid-column:1/-1;color:var(--shield,#7fe9ff);border-top:1px dashed rgba(42,61,85,.8);margin-top:3px;padding-top:4px;' +
  'white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
  '#bot-power{width:100%;padding:11px;font-family:var(--disp,sans-serif);font-size:.72rem;letter-spacing:.07em;text-transform:uppercase;' +
  'border:none;border-radius:10px;cursor:pointer;transition:.2s;background:linear-gradient(120deg,#ff9e3d,#e0701f);color:#160b02}' +
  '#bot-panel.on #bot-power{background:linear-gradient(120deg,#ff4d61,#c22740);color:#fff}' +
  '#bot-power:hover{transform:translateY(-1px)}' +
  '.bot-row{display:flex;align-items:center;gap:8px}' +
  '.bot-row label{font-family:var(--mono,monospace);font-size:.51rem;font-weight:700;letter-spacing:.06em;text-transform:uppercase;' +
  'color:var(--mut,#93a3c4);width:72px;flex-shrink:0}' +
  '.bot-range{flex:1;appearance:none;height:5px;border-radius:3px;outline:none;cursor:pointer;background:linear-gradient(90deg,#43c8ff,#b06bff)}' +
  '.bot-range::-webkit-slider-thumb{appearance:none;width:15px;height:15px;border-radius:50%;background:#ffd75e;border:2px solid #0a0f16;' +
  'box-shadow:0 0 8px rgba(255,215,94,.6);cursor:pointer}' +
  '.bot-range::-moz-range-thumb{width:13px;height:13px;border-radius:50%;background:#ffd75e;border:2px solid #0a0f16;cursor:pointer}' +
  '.bot-val{font-family:var(--mono,monospace);font-size:.56rem;color:var(--gold,#ffd75e);min-width:44px;text-align:right}' +
  '#bot-bunker,#bot-strategy{flex:1;background:#080d16;border:1px solid var(--ln2,#2a3d55);color:#e9effc;font-family:var(--mono,monospace);' +
  'font-size:.56rem;font-weight:700;padding:7px 8px;border-radius:8px;cursor:pointer}' +
  '#bot-bunker:focus,#bot-strategy:focus{outline:none;border-color:#43c8ff}' +
  '.bot-toggles{display:grid;grid-template-columns:1fr 1fr;gap:5px}' +
  '.bot-tg{display:flex;align-items:center;gap:6px;padding:6px 7px;border:1px solid var(--ln2,#2a3d55);border-radius:9px;' +
  'background:rgba(8,13,20,.6);cursor:pointer;user-select:none;transition:.15s;font-family:var(--mono,monospace);font-size:.47rem;' +
  'font-weight:700;color:var(--mut,#93a3c4)}' +
  '.bot-tg:hover{border-color:#43c8ff}' +
  '.bot-tg .sw{width:20px;height:11px;border-radius:7px;background:#22304a;position:relative;flex-shrink:0;transition:.15s}' +
  '.bot-tg .sw::after{content:"";position:absolute;top:2px;left:2px;width:7px;height:7px;border-radius:50%;background:#5d6d90;transition:.15s}' +
  '.bot-tg.on{color:#e9effc;border-color:rgba(155,236,58,.5)}.bot-tg.on .sw{background:rgba(155,236,58,.35)}' +
  '.bot-tg.on .sw::after{left:11px;background:#9bec3a;box-shadow:0 0 6px #9bec3a}' +
  '#bot-stats{display:grid;grid-template-columns:repeat(4,1fr);gap:4px}' +
  '#bot-stats .st{text-align:center;padding:6px 2px;border:1px solid var(--ln,#1e2c3e);border-radius:8px;background:rgba(6,10,16,.55)}' +
  '#bot-stats .v{font-family:var(--disp,sans-serif);font-size:.68rem;color:var(--gold,#ffd75e)}' +
  '#bot-stats .k{font-family:var(--mono,monospace);font-size:.35rem;color:var(--dim,#5d6d90);text-transform:uppercase;letter-spacing:.03em}' +
  '#bot-warn{font-family:var(--mono,monospace);font-size:.5rem;line-height:1.5;color:#ffb020;border:1px dashed rgba(255,176,32,.5);' +
  'border-radius:8px;padding:7px 9px;background:rgba(255,176,32,.07)}' +
  '#bot-log{max-height:112px;overflow-y:auto;display:flex;flex-direction:column;gap:4px;padding-right:4px;scrollbar-width:thin;' +
  'scrollbar-color:#2a3d55 #080d16}' +
  '#bot-log::-webkit-scrollbar{width:7px}#bot-log::-webkit-scrollbar-track{background:#080d16;border-radius:4px}' +
  '#bot-log::-webkit-scrollbar-thumb{background:linear-gradient(180deg,#43c8ff,#2a3d55);border-radius:4px}' +
  '#bot-log::-webkit-scrollbar-thumb:hover{background:#7fe9ff}' +
  '.bl-item{display:flex;gap:7px;font-family:var(--mono,monospace);font-size:.51rem;padding:4px 7px;border-radius:6px;' +
  'background:rgba(8,13,20,.55);border-left:2px solid var(--bc,#43c8ff)}' +
  '.bl-item time{color:var(--dim,#5d6d90);flex-shrink:0}' +
  '.bot-foot{display:flex;justify-content:space-between;align-items:center}' +
  '.bot-foot button{background:none;border:none;color:var(--dim,#5d6d90);cursor:pointer;font-family:var(--mono,monospace);' +
  'font-size:.49rem;letter-spacing:.06em;text-transform:uppercase;padding:2px 4px}' +
  '.bot-foot button:hover{color:#7fe9ff}' +
  '@keyframes bpl{0%,100%{opacity:1}50%{opacity:.35}}' +
  '#bot-cursor{position:fixed;left:0;top:0;z-index:200;pointer-events:none;will-change:transform;transition:opacity .2s}' +
  '#bot-cursor .bc-core{position:relative;width:28px;height:28px;margin:-14px 0 0 -14px}' +
  '#bot-cursor svg{display:block;filter:drop-shadow(0 0 8px var(--bcc,#7fe9ff))}' +
  '#bot-cursor.hold .bc-core{animation:bh .55s infinite alternate}@keyframes bh{from{transform:scale(1)}to{transform:scale(1.15)}}' +
  '#bot-cursor .bc-label{position:absolute;left:50%;top:20px;transform:translateX(-50%);white-space:nowrap;' +
  'font-family:var(--mono,monospace);font-size:.48rem;font-weight:700;color:var(--bcc,#7fe9ff);background:rgba(6,9,14,.92);' +
  'border:1px solid var(--bcc,#7fe9ff);padding:2px 7px;border-radius:8px}' +
  '.bot-ripple{position:fixed;z-index:199;pointer-events:none;width:14px;height:14px;margin:-7px 0 0 -7px;' +
  'border:2px solid var(--bcc,#7fe9ff);border-radius:50%;animation:brp .5s ease-out forwards}' +
  '@keyframes brp{from{opacity:.95;transform:scale(.4)}to{opacity:0;transform:scale(3.4)}}' +
  '.bot-press{outline:2px solid #7fe9ff !important;outline-offset:2px;box-shadow:0 0 16px rgba(127,233,255,.6) !important}' +
  '@media (max-width:760px){#bot-panel{top:auto;bottom:12px;right:12px;width:min(298px,calc(100vw - 24px))}#bot-log{max-height:70px}}';
  var styleEl = document.createElement('style'); styleEl.textContent = css; document.head.appendChild(styleEl);

  var panel = document.createElement('div');
  panel.id = 'bot-panel'; panel.className = 'closed';
  panel.innerHTML =
    '<div id="bot-head"><span class="dot"></span><b>АВТОПИЛОТ · БОТ-13</b><small>v' + BUILD + '</small>' +
    '<button id="bot-min" title="Свернуть/развернуть">▾</button></div>' +
    '<div id="bot-body">' +
    '<div id="bot-status"><span>РЕЖИМ <b id="bs-mode">—</b></span><span>ВОЛНА <b id="bs-wave">—</b></span><span>ОЧКИ <b id="bs-score">—</b></span>' +
    '<span>ЭНЕРГИЯ <b id="bs-energy">—</b></span><span>КОМБО <b id="bs-combo">—</b></span><span>ЗАЛП <b id="bs-red">—</b></span>' +
    '<span id="bot-goal">ожидание</span></div>' +
    '<button id="bot-power">▶ Запустить бота</button>' +
    '<div class="bot-row"><label>Бункер</label><select id="bot-bunker"></select></div>' +
    '<div class="bot-row"><label>Тактика</label><select id="bot-strategy">' +
    '<option value="balanced" selected>Сбалансированная</option><option value="combo">На комбо</option>' +
    '<option value="aggressive">Агрессивная</option><option value="defensive">Оборонительная</option></select></div>' +
    '<div class="bot-row"><label>Точность</label><input id="bot-acc" class="bot-range" type="range" min="25" max="85" step="5" value="50">' +
    '<span class="bot-val" id="bot-accval">50%</span></div>' +
    '<div class="bot-row"><label>Ритм</label><input id="bot-rate" class="bot-range" type="range" min="3" max="12" step="1" value="7">' +
    '<span class="bot-val" id="bot-rateval">7 д/с</span></div>' +
    '<div class="bot-toggles">' +
    '<div class="bot-tg on" data-tg="alt"><span class="sw"></span>АЛЬТ-ОГОНЬ</div>' +
    '<div class="bot-tg on" data-tg="crates"><span class="sw"></span>ЯЩИКИ</div>' +
    '<div class="bot-tg on" data-tg="hold"><span class="sw"></span>ОЧЕРЕДЬ</div>' +
    '<div class="bot-tg on" data-tg="restart"><span class="sw"></span>РЕСТАРТ</div></div>' +
    '<div id="bot-stats">' +
    '<div class="st"><div class="v" id="bs-act">0</div><div class="k">действ</div></div>' +
    '<div class="st"><div class="v" id="bs-kpv">0</div><div class="k">уб/залп</div></div>' +
    '<div class="st"><div class="v" id="bs-reds">0</div><div class="k">залпов</div></div>' +
    '<div class="st"><div class="v" id="bs-mx">0</div><div class="k">комбо</div></div></div>' +
    '<div id="bot-warn" style="display:none"></div>' +
    '<div id="bot-log"></div>' +
    '<div class="bot-foot"><button id="bot-report">📄 отчёт</button><button id="bot-clear">очистить</button></div>' +
    '</div>';
  document.body.appendChild(panel);

  var cursor = document.createElement('div');
  cursor.id = 'bot-cursor'; cursor.style.opacity = '0';
  cursor.innerHTML = '<div class="bc-core"><svg width="28" height="28" viewBox="0 0 28 28">' +
    '<circle cx="14" cy="14" r="11" fill="none" stroke="var(--bcc,#7fe9ff)" stroke-width="1.4" stroke-dasharray="5 4" opacity=".8"/>' +
    '<path d="M14 4 L19 14 L14 24 L9 14 Z" fill="var(--bcc,#7fe9ff)" opacity=".9"/>' +
    '<circle cx="14" cy="14" r="3" fill="#0a0f16" stroke="var(--bcc,#7fe9ff)" stroke-width="1.5"/></svg>' +
    '<div class="bc-label">БОТ-13</div></div>';
  document.body.appendChild(cursor);
  var cLabel = cursor.querySelector('.bc-label');

  /* ---------------- состояние ---------------- */
  var running = false, rate = 7, acc = .5, strategy = 'balanced', preferBunker = '';
  var opts = { alt: true, crates: true, hold: true, restart: true };
  var cur = { x: innerWidth / 2, y: innerHeight / 2 }, anim = null, busy = false, nextAct = 0;
  var counts = { act: 0, volleys: 0, kills: 0, reds: 0, alts: 0 }, maxCombo = 0, goal = 'ожидание';
  var trig = { down: false, obj: null, since: 0, adj: 0 };
  var prev = null, lastState = 'menu', lastAlt = 0, againAt = 0, named = false, lastAttack = 0;
  var lastTap = { t: 0, x: 0, y: 0 }, warned = false;
  var repBuf = [], REP_N = 48;

  var PRIO = {
    combo: ['rate','dmg','homing','crit','resonance','tolerance','big','spd','pierce','afterburn','twin','splash','turret','magnet','energy','reactor','capacitor','hull','armor','boom','stim','regen','leech','crates','scan','chill','thorns','over'],
    balanced: ['dmg','rate','hull','energy','pierce','crit','reactor','splash','armor','twin','capacitor','tolerance','afterburn','boom','magnet','turret','resonance','homing','stim','regen','leech','crates','big','spd','chill','scan','thorns','over'],
    aggressive: ['dmg','crit','rate','twin','pierce','afterburn','splash','boom','capacitor','homing','big','resonance','spd','stim','turret','chill','hull','energy','reactor','armor','tolerance','magnet','crates','regen','leech','scan','thorns','over'],
    defensive: ['hull','armor','energy','reactor','regen','thorns','tolerance','leech','magnet','rate','dmg','turret','scan','crates','stim','pierce','splash','crit','twin','boom','resonance','homing','big','spd','chill','capacitor','afterburn','over']
  };
  var UNIQ_BIAS = { combo: -3, aggressive: -4, balanced: -1, defensive: 2 };
  var KW = { clinger: 3.4, queen: 2.7, hydra: 2.6, lurker: 2.1, bane: 1.9, muta: 2, roach: 1.6, drone: 1.8, zerg: 1.2, over: .5 };

  /* ---------------- журнал и отчёт ---------------- */
  var logEl = $('#bot-log');
  function log(t, c) {
    if (!logEl) return;
    var d = document.createElement('div'); d.className = 'bl-item'; d.style.setProperty('--bc', c || '#43c8ff');
    var n = new Date();
    d.innerHTML = '<time>' + String(n.getMinutes()).padStart(2, '0') + ':' + String(n.getSeconds()).padStart(2, '0') + '</time><span>' + t + '</span>';
    logEl.prepend(d); while (logEl.children.length > 30) logEl.lastChild.remove();
  }
  function note(label, t) {
    var G = t && t.G;
    repBuf.push({ t: G ? +G.t.toFixed(1) : 0, w: G ? G.wave : 0, a: label, hp: G ? G.hp : 0,
      en: G ? Math.round(G.energy) : 0, sc: G ? G.score : 0, cb: G ? G.combo : 0 });
    if (repBuf.length > REP_N) repBuf.shift();
  }
  function compile(win, t) {
    var G = t && t.G;
    var rep = { bot: BUILD, when: new Date().toISOString(), result: win ? 'ПОБЕДА' : 'ПОРАЖЕНИЕ',
      wave: G ? G.wave : 0, score: G ? G.score : 0, bosses: G ? G.bosses : 0, kills: G ? G.kills : 0,
      duration: G ? Math.round(G.t) : 0, maxCombo: maxCombo, strategy: strategy, accuracy: acc, rate: rate,
      bunker: G && G.bk ? G.bk.id : preferBunker,
      efficiency: { actions: counts.act, volleys: counts.volleys, kills: counts.kills,
        killsPerVolley: counts.volleys ? +(counts.kills / counts.volleys).toFixed(2) : 0,
        redsDestroyed: counts.reds, altUses: counts.alts,
        damageTaken: G && G.run ? G.run.dmg : 0, perks: G && G.run ? G.run.perks : 0 },
      lastActions: repBuf.slice() };
    var all = [];
    try { all = JSON.parse(localStorage.getItem('bunker13.bot.reports') || '[]'); } catch (e) {}
    all.push(rep); while (all.length > 8) all.shift();
    try { localStorage.setItem('bunker13.bot.reports', JSON.stringify(all)); } catch (e) {}
    console.groupCollapsed('%c[БОТ-13] ' + rep.result + ' · волна ' + rep.wave + ' · очки ' + rep.score, 'color:#7fe9ff;font-weight:bold');
    console.log('эффективность:', rep.efficiency); console.table(rep.lastActions); console.groupEnd();
    log('ОТЧЁТ · уб/залп ' + rep.efficiency.killsPerVolley + ' · залпов сбито ' + counts.reds, win ? '#9bec3a' : '#ff4d61');
    return rep;
  }
  function downloadLast() {
    var all = [];
    try { all = JSON.parse(localStorage.getItem('bunker13.bot.reports') || '[]'); } catch (e) {}
    if (!all.length) { log('Отчётов пока нет', '#ffb020'); return; }
    var blob = new Blob([JSON.stringify(all[all.length - 1], null, 2)], { type: 'application/json' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = 'bot13-report-' + Date.now() + '.json'; a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
    log('Отчёт выгружен (' + all.length + ' в архиве)', '#7fe9ff');
  }

  /* ---------------- телеметрия и ввод ---------------- */
  function T() { return window.BunkerTelemetry && window.BunkerTelemetry.get ? window.BunkerTelemetry.get() : null; }
  function cl(v, a, b) { return v < a ? a : v > b ? b : v; }
  function client(x, y, t) { return t && t.toClient ? t.toClient(x, y) : { x: x, y: y }; }
  function pev(type, cx, cy, btn) {
    var i = { bubbles: true, cancelable: true, composed: true, clientX: cx, clientY: cy,
      button: 0, buttons: btn, pointerId: 7, pointerType: 'mouse', isPrimary: true };
    return window.PointerEvent ? new PointerEvent(type, i) : new MouseEvent(type, i);
  }
  function move(x, y, t) { var c = client(x, y, t); cv.dispatchEvent(pev('pointermove', c.x, c.y, trig.down ? 1 : 0)); }
  function down(x, y, t) { var c = client(x, y, t); cv.dispatchEvent(pev('pointermove', c.x, c.y, 0)); cv.dispatchEvent(pev('pointerdown', c.x, c.y, 1)); }
  function up(x, y, t) { var c = client(x, y, t); cv.dispatchEvent(pev('pointerup', c.x, c.y, 0)); }
  function tapAt(x, y, t) { down(x, y, t); setTimeout(function () { up(x, y, t); }, 40); lastTap = { t: performance.now(), x: x, y: y }; }
  function click(el) { if (!el || el.disabled) return false; el.classList.add('bot-press'); setTimeout(function () { el.classList.remove('bot-press'); }, 220); el.click(); return true; }
  function ripple(x, y, c) { var r = document.createElement('div'); r.className = 'bot-ripple'; r.style.left = x + 'px'; r.style.top = y + 'px'; r.style.setProperty('--bcc', c); document.body.appendChild(r); r.addEventListener('animationend', function () { r.remove(); }); }
  function center(el) { var r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }
  function fillBunkers() {
    var sel = $('#bot-bunker'), t = T(); if (!sel || !t || !t.cfg) return;
    var meta = window.BunkerMeta;
    sel.innerHTML = t.cfg.bunkers.map(function (b, i) {
      var open = i < 2 || !b.unlock || (meta && meta.unlocked(b.unlock));
      return '<option value="' + b.id + '"' + (open ? '' : ' disabled') + '>' + b.name + (open ? '' : ' 🔒') + '</option>';
    }).join('');
    if (preferBunker) sel.value = preferBunker; else preferBunker = sel.value;
  }

  /* ---------------- прицел ---------------- */
  function velOf(t, o) {
    if (!o) return { vx: 0, vy: 0 };
    if (o.type && o.cfg && t.bossPath && t.bossRing) {
      var r = t.bossRing();
      if (r) {
        var du = .004, sh = o.sh || 1, p1 = t.bossPath(o.u, sh, r), p2 = t.bossPath((o.u + du) % 1, sh, r);
        var per = 2 * Math.PI * Math.sqrt((r.a * r.a + r.b * r.b) / 2) * 1.06 * Math.max(.3, sh);
        var B = t.cfg.boss, f = (o.p2 || o.p >= 2), sp = (f ? B.path.speedP2 : B.path.speed) * t.Z;
        if (o.type === 'cruiser') sp *= f ? (o.cfg.strafeMulP2 || 1.4) : (o.cfg.strafeMul || 1.1);
        if (o.type === 'brood') sp *= (o.cfg.orbitMul || .85);
        if (o.type === 'omega') sp *= f ? (o.cfg.speedMulP2 || 1.4) : (o.cfg.speedMul || 1.1);
        var dt = du * per / Math.max(1, sp);
        return { vx: (p2.x - p1.x) / dt, vy: (p2.y - p1.y) / dt };
      }
    }
    if (o.dir !== undefined && o.v0 !== undefined) {
      var d0 = Math.hypot(o.x - t.CX, o.y - t.CY), c0 = cl(1 - d0 / (o.acq || 300), 0, 1);
      var s0 = o.v0 + (o.v1 - o.v0) * c0 * c0;
      return { vx: Math.cos(o.dir) * s0, vy: Math.sin(o.dir) * s0 };
    }
    if (o.kind === 'over') return { vx: o.vx || 0, vy: 0 };
    var dx = t.CX - o.x, dy = t.CY - o.y, d = Math.hypot(dx, dy) || 1, sp2 = o.spd || 0;
    if (o.st === 'burrow') return { vx: 0, vy: 0 };
    if (o.kind === 'hydra' && d <= (o.stopRange || 0)) return { vx: 0, vy: 0 };
    if ((o.kind === 'drone' || o.kind === 'muta') && d <= (o.orbitR || 0) + 8)
      return { vx: -dy / d * sp2 * .8 * (o.orbitDir || 1), vy: dx / d * sp2 * .8 * (o.orbitDir || 1) };
    if (o.vx !== undefined && o.vy !== undefined && !o.kind) return { vx: o.vx, vy: o.vy };
    return { vx: dx / d * sp2, vy: dy / d * sp2 };
  }
  function lead(t, o, v) {
    var sp = t.bulletSpeed, t0 = Math.hypot(o.x - t.CX, o.y - t.CY) / sp, qx = o.x, qy = o.y;
    for (var i = 0; i < 4; i++) { qx = o.x + v.vx * t0; qy = o.y + v.vy * t0; t0 = Math.hypot(qx - t.CX, qy - t.CY) / sp; }
    return { x: cl(qx, 6, t.W - 6), y: cl(qy, 6, t.H - 6), d: Math.hypot(qx - o.x, qy - o.y) };
  }
  function conf(t, o, v) {
    var dx = o.x - t.CX, dy = o.y - t.CY, d = Math.hypot(dx, dy) || 1, tt = d / t.bulletSpeed;
    var vp = Math.abs(v.vx * -(dy / d) + v.vy * (dx / d)), err = vp * tt * .12 + 4, rad = (o.r || 12) + 5;
    return cl(rad / (err + rad * .3), 0, 1) * cl(1.2 - d / (t.gunRange * 1.2), .2, 1);
  }
  function reserved(t) {
    var m = new Map(), G = t.G, cands = [], i, j;
    for (i = 0; i < G.enemies.length; i++) if (G.enemies[i].st !== 'burrow') cands.push(G.enemies[i]);
    for (i = 0; i < G.reds.length; i++) cands.push(G.reds[i]);
    for (i = 0; i < G.mines.length; i++) cands.push(G.mines[i]);
    for (i = 0; i < G.eggs.length; i++) cands.push(G.eggs[i]);
    if (G.boss && !G.boss.dying) {
      cands.push(G.boss);
      for (i = 0; i < G.boss.guards.length; i++) cands.push(G.boss.guards[i]);
      for (i = 0; i < G.boss.crystals.length; i++) cands.push(G.boss.crystals[i]);
    }
    for (i = 0; i < G.bullets.length; i++) {
      var b = G.bullets[i], sp = Math.hypot(b.vx, b.vy) || 1, dx = b.vx / sp, dy = b.vy / sp, best = null, bt = 1e9;
      for (j = 0; j < cands.length; j++) {
        var c = cands[j], ox = c.x - b.x, oy = c.y - b.y, pr = ox * dx + oy * dy;
        if (pr < 0 || pr > sp * Math.min(b.life || 2, .8)) continue;
        if (Math.abs(ox * -dy + oy * dx) < (c.r || 10) + b.r + 2 && pr < bt) { bt = pr; best = c; }
      }
      if (best) m.set(best, (m.get(best) || 0) + b.dmg);
    }
    return m;
  }
  function candidates(t, now) {
    var G = t.G, res = reserved(t), out = [], floor = acc + (G.combo >= 16 ? .12 : 0);
    if (strategy === 'aggressive') floor -= .1;
    if (strategy === 'defensive') floor += .05;
    if (now - lastAttack > 2400) floor = .2;
    function push(o, kind, w) {
      if (!o || o.x === undefined || (o.hp !== undefined && o.hp <= 0)) return;
      if (o.x < 3 || o.x > t.W - 3 || o.y < 3 || o.y > t.H - 3) return;
      var v = velOf(t, o), c = conf(t, o, v);
      if (kind === 'over') c = Math.max(c, .55);
      if (kind === 'red') c = Math.max(c, .5);
      if (c < floor) return;
      var L = lead(t, o, v);
      if (Math.hypot(L.x - t.CX, L.y - t.CY) > t.gunRange) return;
      if (L.d > 240 && c < .72) return;
      var hp = Math.max(0, o.hp - (res.get(o) || 0)); if (hp <= 0) return;
      var per = G.bk.dmg + (G.perks.dmg || 0); if (G.stim > 0) per *= 2;
      if (G.boost === 'mjolnir') per += t.cfg.boosts.mjolnir.dmgBonus;
      if (kind === 'red') per = Math.max(1, per - (o.armor || 0));
      var shots = Math.max(1, Math.ceil(hp / Math.max(1, per)));
      var pts = o.pts || (kind === 'shot' ? 5 : 10);
      var sc = (pts * .05 + w * 2.1) / Math.pow(shots, .95) * Math.pow(c, 1.5) / (1 + L.d / 110);
      if (shots === 1) sc *= 2;
      out.push({ o: o, kind: kind, lead: L, conf: c, shots: shots, hp: hp, score: sc });
    }
    var i;
    for (i = 0; i < G.enemies.length; i++) {
      var e = G.enemies[i]; if (e.st === 'burrow') continue;
      push(e, e.kind === 'over' ? 'over' : 'enemy', (KW[e.kind] || 1) + e.dmg * .5 + (e.elite ? 1.4 : 0));
    }
    for (i = 0; i < G.reds.length; i++) {
      var r = G.reds[i], d = Math.hypot(r.x - t.CX, r.y - t.CY);
      push(r, 'red', (r.mini ? 5.5 : 7.5) + cl(520 / Math.max(60, d), 0, 6));
    }
    for (i = 0; i < G.mines.length; i++) push(G.mines[i], 'mine', 2.2);
    for (i = 0; i < G.eggs.length; i++) push(G.eggs[i], 'egg', 2.4);
    var b = G.boss;
    if (b && !b.dying && !(b.phaseT > 0)) {
      push(b, 'boss', 3.2);
      for (i = 0; i < b.guards.length; i++) push(b.guards[i], 'guard', 2.6);
      for (i = 0; i < b.crystals.length; i++) push(b.crystals[i], 'crystal', 2.8);
    }
    out.sort(function (a, c) { return c.score - a.score; });
    return out;
  }
  function redETA(t) {
    var G = t.G, best = 99;
    for (var i = 0; i < G.reds.length; i++) {
      var r = G.reds[i], d = Math.hypot(r.x - t.CX, r.y - t.CY);
      var c = cl(1 - d / (r.acq || 300), 0, 1), v = r.v0 + (r.v1 - r.v0) * c * c * .75;
      var e = Math.max(0, (d - t.BR - r.r) / Math.max(20, v));
      if (e < best) best = e;
    }
    return best;
  }
  function pressure(t) {
    var G = t.G, n = 0, sc = 0, i;
    for (i = 0; i < G.enemies.length; i++) {
      var e = G.enemies[i]; if (e.st === 'burrow' || e.kind === 'over' || !e.dmg) continue;
      if (Math.hypot(e.x - t.CX, e.y - t.CY) - e.r < 110) { n++; sc += (KW[e.kind] || 1) * 3 + e.dmg * 2; }
    }
    for (i = 0; i < G.mines.length; i++) if (Math.hypot(G.mines[i].x - t.CX, G.mines[i].y - t.CY) < 110) { n++; sc += 7; }
    for (i = 0; i < G.eshots.length; i++) if (Math.hypot(G.eshots[i].x - t.CX, G.eshots[i].y - t.CY) < 110) { n++; sc += 3; }
    return { n: n, sc: sc };
  }
  function release(why) {
    if (!trig.down) return;
    up(cl(cur.x, 4, innerWidth - 4), cl(cur.y, 4, innerHeight - 4), null);
    trig.down = false; trig.obj = null; cursor.classList.remove('hold');
    if (why) goal = why;
  }

  /* ---------------- решения ---------------- */
  function act(kind, label, col, data) { var a = data || {}; a.kind = kind; a.label = label; a.col = col; return a; }
  function vis(sel) { var e = $(sel); return e && !e.classList.contains('hidden'); }
  function decide(t, now) {
    var G = t.G, i;
    if (vis('#ov-start')) {
      var tiles = document.querySelectorAll('#tiles .tile:not(.lock)'), sel = document.querySelector('#tiles .tile.sel');
      if (!sel && tiles.length) {
        var want = null;
        for (i = 0; i < tiles.length; i++) if (tiles[i].getAttribute('data-bk') === preferBunker) { want = tiles[i]; break; }
        return act('btn', 'ВЫБОР БУНКЕРА', '#43c8ff', { el: want || tiles[0] });
      }
      var sb = $('#btn-start');
      if (sb && !sb.disabled) return act('btn', 'В БОЙ', '#ff9e3d', { el: sb });
      return null;
    }
    if (vis('#ov-bonus')) {
      var bs = Array.prototype.slice.call(document.querySelectorAll('#bonus-grid .bonus'));
      if (bs.length) {
        var prio = PRIO[strategy] || PRIO.balanced, bias = UNIQ_BIAS[strategy] || 0, best = bs[0], bestScore = 1e9;
        bs.forEach(function (b) {
          var id = b.getAttribute('data-bonus'), rank = prio.indexOf(id);
          if (rank < 0) rank = 14;
          if (b.classList.contains('uniq')) rank += bias;
          if (rank < bestScore) { bestScore = rank; best = b; }
        });
        return act('btn', 'АПГРЕЙД: ' + best.querySelector('.bn').textContent, '#ffd75e', { el: best });
      }
    }
    if (vis('#ov-over')) {
      var sv = $('#btn-save');
      if (!named && sv && !sv.disabled) {
        named = true;
        var ni = $('#player-name');
        if (ni) { ni.value = 'БОТ-13'; ni.dispatchEvent(new Event('input', { bubbles: true })); }
        return act('btn', 'СОХРАНИТЬ', '#9bec3a', { el: sv });
      }
      if (opts.restart) {
        if (!againAt) againAt = now + 1000;
        if (now >= againAt) { againAt = 0; named = false; return act('btn', 'НОВАЯ СМЕНА', '#43c8ff', { el: $('#btn-again') }); }
      }
      return null;
    }
    againAt = 0;
    if (!G || t.state !== 'play' || G.phase !== 'combat') return null;

    if (G.latched.length) {
      var L = G.latched[0], R = t.BR + 7 * t.Z;
      return act('tap', 'СРЫВАЮ КЛЕЩА', '#9bec3a', { x: t.CX + Math.cos(L.ang) * R, y: t.CY + Math.sin(L.ang) * R });
    }
    var b = G.boss;
    if (b && !b.dying && (b.weak > 0 || b.exposeT > 0 || b.beam))
      return act('tap', b.beam ? 'ПРЕРЫВАЮ ЛУЧ' : 'БЬЮ ЯДРО', '#ffd75e', { x: b.x, y: b.y });
    if (opts.crates && G.crates.length) {
      var bc = null, ba = 1e9;
      for (i = 0; i < G.crates.length; i++) {
        var c = G.crates[i];
        if (c.age < ba && Math.hypot(c.x - t.CX, c.y - t.CY) > t.BR * 1.35) { ba = c.age; bc = c; }
      }
      if (bc && ba < 3.4) return act('tap', 'ХВАТАЮ ЯЩИК', '#ffd75e', { x: bc.x, y: bc.y });
    }
    for (i = 0; i < G.enemies.length; i++) {
      var ge = G.enemies[i];
      if (ge.golden && Math.hypot(ge.x - t.CX, ge.y - t.CY) > t.BR * 1.35)
        return act('tap', 'ЛОВЛЮ ЗОЛОТО', '#ffd75e', { x: ge.x, y: ge.y });
    }
    for (i = 0; i < G.mines.length; i++) {
      var mn = G.mines[i], md = Math.hypot(mn.x - t.CX, mn.y - t.CY);
      if (md < 150 && md > t.BR * 1.35) return act('tap', 'СНИМАЮ МИНУ', '#ff9e3d', { x: mn.x, y: mn.y });
    }
    for (i = 0; i < G.eshots.length; i++) {
      var sh = G.eshots[i], sd = Math.hypot(sh.x - t.CX, sh.y - t.CY);
      if (sd < 130 && sd > t.BR * 1.35) return act('tap', 'СБИВАЮ ВЫСТРЕЛ', '#9bec3a', { x: sh.x, y: sh.y });
    }

    var eta = redETA(t), pr = pressure(t);
    if (opts.alt && t.altReady && now - lastAlt > 800) {
      var kind = t.altKind, ok = false, tgt = null, urgent = null;
      for (i = 0; i < G.reds.length; i++) {
        var rr = G.reds[i];
        if (Math.hypot(rr.x - t.CX, rr.y - t.CY) < 280 && (!urgent || rr.hp > urgent.hp)) urgent = rr;
      }
      if (kind === 'marines') ok = G.marines.length < t.marineMax;
      else if (kind === 'nova') ok = pr.n >= 3 || eta < 1.8;
      else if (kind === 'barrier') ok = pr.sc >= 16 || eta < 1.6 || G.hp <= 4;
      else if (kind === 'mortar') ok = G.enemies.length >= 3 || !!urgent;
      else if (kind === 'chain') ok = G.enemies.length >= 2 || !!urgent;
      else { tgt = urgent || (b && !b.dying ? b : null); ok = !!tgt; }
      if (kind === 'lance' && urgent) tgt = urgent;
      if (ok) {
        lastAlt = now;
        if (tgt) return act('aimalt', 'АЛЬТ · ' + String(kind).toUpperCase(), '#ff9e3d',
          { pt: { x: cl(tgt.x, 8, t.W - 8), y: cl(tgt.y, 8, t.H - 8) }, el: $('#btn-alt') });
        return act('btn', 'АЛЬТ · ' + String(kind).toUpperCase(), '#ff9e3d', { el: $('#btn-alt') });
      }
    }
    return null;
  }

  function controlTrigger(t, now) {
    var G = t.G;
    if (!running || !opts.hold || busy || now < nextAct || !G || t.state !== 'play' || G.phase !== 'combat') { release('триггер отпущен'); return; }
    var list = candidates(t, now);
    if (!list.length) { release('нет надёжной цели · берегу комбо'); return; }
    var c = list[0], i;
    if (trig.down && trig.obj && trig.obj !== c.o && now - trig.since < 300) {
      for (i = 0; i < list.length; i++) if (list[i].o === trig.obj) { c = list[i]; break; }
    }
    if (trig.down && trig.obj === c.o && (c.hp <= 0 || now - trig.since > 1700)) release('урон уже в полёте');
    var ang = Math.atan2(c.lead.y - t.CY, c.lead.x - t.CX), pref = Math.hypot(c.lead.x - t.CX, c.lead.y - t.CY);
    var dx = Math.cos(ang), dy = Math.sin(ang), maxR = pref;
    if (dx > 1e-6) maxR = Math.min(maxR, (t.W - 8 - t.CX) / dx); else if (dx < -1e-6) maxR = Math.min(maxR, (8 - t.CX) / dx);
    if (dy > 1e-6) maxR = Math.min(maxR, (t.H - 8 - t.CY) / dy); else if (dy < -1e-6) maxR = Math.min(maxR, (8 - t.CY) / dy);
    var minR = t.BR * 1.6, r = cl(pref, minR, Math.max(minR, maxR));
    var px = t.CX + dx * r, py = t.CY + dy * r;
    if (!trig.down || trig.obj !== c.o) {
      release(); down(px, py, t);
      trig.down = true; trig.obj = c.o; trig.since = now; trig.adj = now;
      cursor.classList.add('hold'); lastAttack = now; counts.act++;
      var cc = client(px, py, t); cur.x = cc.x; cur.y = cc.y;
      goal = 'ОЧЕРЕДЬ · ' + String(c.kind).toUpperCase() + ' ×' + c.shots;
      note('ОЧЕРЕДЬ ' + String(c.kind).toUpperCase() + ' ×' + c.shots, t);
      log('ОЧЕРЕДЬ ' + String(c.kind).toUpperCase() + ' ×' + c.shots, '#ff9e3d');
    } else if (now - trig.adj > 34) {
      move(c.lead.x, c.lead.y, t); trig.adj = now; lastAttack = now;
      var c2 = client(c.lead.x, c.lead.y, t); cur.x = c2.x; cur.y = c2.y;
    }
    goal = 'ОГОНЬ · ' + String(c.kind).toUpperCase() + ' · ' + c.hp + ' HP · ' + c.shots + ' ВЫСТР · ' + Math.round(c.conf * 100) + '%';
  }

  function execute(a, t) {
    if (!a) return;
    if (a.kind === 'btn' && !a.el) return;
    if (a.kind === 'tap' && COARSE) {
      var n = performance.now();
      if (n - lastTap.t < 330 && Math.hypot(a.x - lastTap.x, a.y - lastTap.y) < 46) { nextAct = n + 140; return; }
    }
    release('действие'); counts.act++;
    if (a.kind === 'aimalt' || (a.kind === 'btn' && a.el.id === 'btn-alt')) counts.alts++;
    var pt = a.kind === 'btn' ? center(a.el) : (a.kind === 'aimalt' ? client(a.pt.x, a.pt.y, t) : client(a.x, a.y, t));
    goal = a.label; note(a.label, t);
    cursor.style.setProperty('--bcc', a.col);
    cLabel.textContent = a.label.length > 26 ? a.label.slice(0, 25) + '…' : a.label;
    cLabel.style.setProperty('--bcc', a.col);
    busy = true;
    anim = { fx: cur.x, fy: cur.y, tx: pt.x, ty: pt.y, t0: performance.now(),
      dur: Math.max(80, Math.min(200, 800 / rate)), done: function () {
        var tt = T() || t; ripple(pt.x, pt.y, a.col);
        try {
          if (a.kind === 'btn') click(a.el);
          else if (a.kind === 'aimalt') { move(a.pt.x, a.pt.y, tt); click(a.el); }
          else tapAt(a.x, a.y, tt);
        } catch (e) {}
        log(a.label, a.col); busy = false; nextAct = performance.now() + 1000 / rate;
      } };
  }

  function watch(t) {
    if (!t || !t.G) { prev = null; return; }
    var G = t.G;
    if (G.combo > maxCombo) maxCombo = G.combo;
    if (prev) {
      var dv = (G.vseq || 0) - (prev.vseq || 0); if (dv > 0) counts.volleys += dv;
      var dk = G.kills - prev.kills; if (dk > 0) counts.kills += dk;
      if (G.run) counts.reds = G.run.reds || counts.reds;
    }
    prev = { vseq: G.vseq || 0, kills: G.kills };
  }

  /* ---------------- главный цикл ---------------- */
  function loop(now) {
    requestAnimationFrame(loop);
    var t = T();
    if (!t && !warned) {
      warned = true;
      var w = $('#bot-warn');
      if (w) { w.style.display = 'block'; w.innerHTML = '⚠ Телеметрия игры не найдена. Проверь, что <b>bunker-game.js</b> загружен без ошибок и содержит блок <b>window.BunkerTelemetry</b>.'; }
      log('Нет телеметрии — бот ждёт игру', '#ffb020');
    }
    if (anim) {
      var p = Math.min(1, (now - anim.t0) / anim.dur), e = p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      cur.x = anim.fx + (anim.tx - anim.fx) * e; cur.y = anim.fy + (anim.ty - anim.fy) * e;
      if (p >= 1) { var d = anim.done; anim = null; d(); }
    }
    cursor.style.transform = 'translate(' + cur.x + 'px,' + cur.y + 'px)';
    cursor.style.opacity = running ? '1' : '0';

    if (t && t.G) {
      var G = t.G, m = 1, tiers = t.cfg.combo.tiers;
      for (var i = 0; i < tiers.length; i++) if (G.combo >= tiers[i].at) m = tiers[i].mul;
      setText('#bs-mode', t.state === 'play' ? (G.bossWave ? 'БОСС' : 'БОЙ') : t.state.toUpperCase());
      setText('#bs-wave', G.wave); setText('#bs-score', G.score);
      setText('#bs-energy', Math.round(G.energy)); setText('#bs-combo', '×' + m);
      var eta = redETA(t); setText('#bs-red', eta < 90 ? eta.toFixed(1) + 'с' : '—');
    } else {
      ['#bs-mode', '#bs-wave', '#bs-score', '#bs-energy', '#bs-combo', '#bs-red'].forEach(function (s) { setText(s, '—'); });
    }
    setText('#bot-goal', running ? goal : 'ожидание');
    setText('#bs-act', counts.act);
    setText('#bs-kpv', counts.volleys ? (counts.kills / counts.volleys).toFixed(2) : '0');
    setText('#bs-reds', counts.reds); setText('#bs-mx', maxCombo);

    watch(t);
    if (t && t.state === 'over' && lastState === 'play') { release('итог'); compile(!!(t.G && t.G.victory), t); }
    if (t) lastState = t.state;
    if (!running) { release(); return; }
    if (!t) return;
    if (busy || now < nextAct) { if (t.G) controlTrigger(t, now); return; }
    var a = decide(t, now);
    if (a) execute(a, t);
    else if (t.G) { controlTrigger(t, now); nextAct = now + 60; }
    else nextAct = now + 200;
  }
  function setText(sel, v) { var e = $(sel); if (e && e.textContent !== String(v)) e.textContent = v; }
  requestAnimationFrame(loop);

  /* ---------------- управление панелью ---------------- */
  function toggle() { panel.classList.toggle('closed'); }
  $('#bot-head').addEventListener('click', function (e) { if (e.target.id !== 'bot-min') toggle(); });
  $('#bot-min').addEventListener('click', function (e) { e.stopPropagation(); toggle(); });
  $('#bot-power').addEventListener('click', function () {
    running = !running;
    panel.classList.toggle('on', running);
    this.textContent = running ? '⏹ Остановить бота' : '▶ Запустить бота';
    log(running ? 'Автопилот включён · ' + strategy : 'Автопилот выключен', running ? '#9bec3a' : '#ff4d61');
    if (running) {
      counts = { act: 0, volleys: 0, kills: 0, reds: 0, alts: 0 };
      maxCombo = 0; named = false; againAt = 0; lastAlt = 0; prev = null;
      repBuf.length = 0; lastAttack = performance.now(); fillBunkers();
    } else release('бот остановлен');
  });
  $('#bot-bunker').addEventListener('change', function () { preferBunker = this.value; log('Бункер: ' + this.options[this.selectedIndex].text, '#43c8ff'); });
  $('#bot-strategy').addEventListener('change', function () { strategy = this.value; log('Тактика: ' + this.options[this.selectedIndex].text, '#b06bff'); });
  $('#bot-acc').addEventListener('input', function () { acc = +this.value / 100; $('#bot-accval').textContent = this.value + '%'; });
  $('#bot-rate').addEventListener('input', function () { rate = +this.value; $('#bot-rateval').textContent = rate + ' д/с'; });
  document.querySelectorAll('.bot-tg').forEach(function (tg) {
    tg.addEventListener('click', function () {
      var k = tg.getAttribute('data-tg');
      opts[k] = !opts[k]; tg.classList.toggle('on', opts[k]);
      if (k === 'hold' && !opts.hold) release('очередь выключена');
      log((opts[k] ? 'Вкл: ' : 'Выкл: ') + tg.textContent.trim(), '#43c8ff');
    });
  });
  $('#bot-clear').addEventListener('click', function () { logEl.innerHTML = ''; });
  $('#bot-report').addEventListener('click', downloadLast);
  document.addEventListener('visibilitychange', function () { if (document.hidden) release('вкладка скрыта'); });
  window.addEventListener('blur', function () { release('окно неактивно'); });

  setTimeout(fillBunkers, 400);
  setTimeout(fillBunkers, 1400);

  window.BunkerBot = {
    version: BUILD,
    start: function () { if (!running) $('#bot-power').click(); },
    stop: function () { if (running) $('#bot-power').click(); },
    expand: function () { if (panel.classList.contains('closed')) toggle(); },
    collapse: function () { if (!panel.classList.contains('closed')) toggle(); },
    setBunker: function (id) { preferBunker = id; var s = $('#bot-bunker'); if (s) { s.value = id; } },
    setStrategy: function (v) { var s = $('#bot-strategy'); if (s) { s.value = v; s.dispatchEvent(new Event('change')); } },
    setAccuracy: function (v) { var s = $('#bot-acc'); s.value = Math.round(v * 100); s.dispatchEvent(new Event('input')); },
    setRate: function (v) { var s = $('#bot-rate'); s.value = v; s.dispatchEvent(new Event('input')); },
    reports: function () { try { return JSON.parse(localStorage.getItem('bunker13.bot.reports') || '[]'); } catch (e) { return []; } },
    downloadLastReport: downloadLast
  };
  log('БОТ-13 v' + BUILD + ' на связи. Панель свёрнута — нажми ▾.', '#7fe9ff');
})();