/* bunker-bot.js · автопилот БОТ-13 · сборка 2.0
   Переработан под эффективный огонь и набор комбо:
   · вместо спама тапами — удержание триггера с ведением прицела: темп задаёт сама игра,
     лишних снарядов не рождается
   · резерв урона: снаряды в полёте бронируют HP цели; как только урона хватает — триггер
     отпускается, добивания «в труп» (главный источник промахов) больше нет
   · адаптивная дисциплина: после промаха порог уверенности растёт, после убийств — падает
   · комбо-фарм без риска: тапы по снарядам, минам, клещам и золоту дают +1 комбо без промаха
   · копьё и нова не создают залпов → не ломают комбо, бот применяет их охотнее
   · упреждение учитывает кривизну орбиты, боковой снаряд не выбирается на высоком комбо */
(function () {
  'use strict';
  if (window.BunkerBot) return;
  var $ = function (s) { return document.querySelector(s); };
  var cv = $('#cv'), stage = $('#stage');
  if (!cv || !stage) return;

  var BUILD = '2.0';
  var TAU = 6.2832;
  var COARSE = !!(window.matchMedia && window.matchMedia('(pointer:coarse)').matches);

  /* ============================== стили ============================== */
  var css = '' +
  '#bot-panel{position:fixed;top:70px;right:14px;z-index:90;width:336px;max-width:calc(100vw - 20px);' +
  'font-family:var(--body,"Inter",sans-serif);color:var(--ink,#e9effc);' +
  'background:linear-gradient(165deg,rgba(19,28,40,.96),rgba(10,15,22,.96));' +
  'border:1px solid var(--ln2,#2a3d55);border-radius:14px;box-shadow:0 18px 50px rgba(0,0,0,.62);' +
  'backdrop-filter:blur(10px);overflow:hidden}' +
  '#bot-panel *{box-sizing:border-box}' +
  '#bot-head{display:flex;align-items:center;gap:9px;padding:10px 12px;cursor:pointer;user-select:none;' +
  'background:linear-gradient(90deg,rgba(67,200,255,.16),rgba(176,107,255,.10));border-bottom:1px solid var(--ln,#1e2c3e)}' +
  '#bot-head .dot{width:9px;height:9px;border-radius:50%;background:#5d6d90;flex-shrink:0;transition:.2s}' +
  '#bot-panel.on #bot-head .dot{background:#9bec3a;box-shadow:0 0 10px #9bec3a;animation:botPulse 1.1s infinite}' +
  '#bot-head b{font-family:var(--disp,"Russo One",sans-serif);font-size:.72rem;letter-spacing:.08em}' +
  '#bot-head small{font-family:var(--mono,monospace);font-size:.55rem;color:var(--mut,#93a3c4);letter-spacing:.12em}' +
  '#bot-head .chev{margin-left:auto;color:var(--mut,#93a3c4);font-size:.8rem;transition:.2s}' +
  '#bot-panel.closed .chev{transform:rotate(-90deg)}' +
  '#bot-body{padding:11px 12px 12px;display:flex;flex-direction:column;gap:9px}' +
  '#bot-panel.closed #bot-body{display:none}' +
  '#bot-status{font-family:var(--mono,monospace);font-size:.55rem;letter-spacing:.03em;color:var(--mut,#93a3c4);' +
  'display:grid;grid-template-columns:1fr 1fr 1fr;gap:3px 9px;padding:7px 9px;border:1px solid var(--ln,#1e2c3e);' +
  'border-radius:9px;background:rgba(6,10,16,.6)}' +
  '#bot-status b{color:var(--gold,#ffd75e)}' +
  '#bot-status .sh b{color:var(--shield,#7fe9ff)}' +
  '#bot-status .cb b{color:#ff9e3d}' +
  '#bot-trigger{grid-column:1/-1;display:flex;align-items:center;gap:8px;border-top:1px dashed rgba(42,61,85,.8);' +
  'margin-top:3px;padding-top:5px}' +
  '#bot-trigger .lamp{width:8px;height:8px;border-radius:50%;background:#3a4a63;flex-shrink:0;transition:.15s}' +
  '#bot-trigger.hold .lamp{background:#ff9e3d;box-shadow:0 0 10px #ff9e3d}' +
  '#bot-trigger.safe .lamp{background:#9bec3a;box-shadow:0 0 10px #9bec3a}' +
  '#bot-trigger span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--shield,#7fe9ff)}' +
  '#bot-target{grid-column:1/-1;color:var(--mut,#93a3c4);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:.53rem}' +
  '#bot-power{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;padding:11px;' +
  'font-family:var(--disp,"Russo One",sans-serif);font-size:.74rem;letter-spacing:.08em;text-transform:uppercase;' +
  'border:none;border-radius:10px;cursor:pointer;transition:.2s;' +
  'background:linear-gradient(120deg,#ff9e3d,#e0701f);color:#160b02;box-shadow:0 6px 20px rgba(224,112,31,.35)}' +
  '#bot-panel.on #bot-power{background:linear-gradient(120deg,#ff4d61,#c22740);color:#fff;box-shadow:0 6px 20px rgba(255,77,97,.35)}' +
  '#bot-power:hover{transform:translateY(-1px)}' +
  '.bot-row{display:flex;align-items:center;gap:8px}' +
  '.bot-row label{font-family:var(--mono,monospace);font-size:.53rem;font-weight:700;letter-spacing:.07em;' +
  'text-transform:uppercase;color:var(--mut,#93a3c4);flex-shrink:0;width:86px}' +
  '.bot-range{flex:1;appearance:none;height:5px;border-radius:3px;outline:none;cursor:pointer;' +
  'background:linear-gradient(90deg,#43c8ff,#b06bff)}' +
  '.bot-range.lead{background:linear-gradient(90deg,#5d6d90,#ffd75e)}' +
  '.bot-range.acc{background:linear-gradient(90deg,#5d6d90,#9bec3a)}' +
  '.bot-range::-webkit-slider-thumb{appearance:none;width:15px;height:15px;border-radius:50%;background:#ffd75e;' +
  'border:2px solid #0a0f16;box-shadow:0 0 8px rgba(255,215,94,.6);cursor:pointer}' +
  '.bot-range::-moz-range-thumb{width:13px;height:13px;border-radius:50%;background:#ffd75e;border:2px solid #0a0f16;cursor:pointer}' +
  '.bot-val{font-family:var(--mono,monospace);font-size:.58rem;color:var(--gold,#ffd75e);min-width:52px;text-align:right}' +
  '#bot-strategy{flex:1;background:#080d16;border:1px solid var(--ln2,#2a3d55);color:var(--ink,#e9effc);' +
  'font-family:var(--mono,monospace);font-size:.58rem;font-weight:700;padding:7px 8px;border-radius:8px;cursor:pointer}' +
  '#bot-strategy:focus{outline:none;border-color:#43c8ff}' +
  '.bot-toggles{display:grid;grid-template-columns:1fr 1fr 1fr;gap:5px}' +
  '.bot-tg{display:flex;align-items:center;gap:6px;padding:6px 7px;border:1px solid var(--ln2,#2a3d55);border-radius:9px;' +
  'background:rgba(8,13,20,.6);cursor:pointer;user-select:none;transition:.15s;' +
  'font-family:var(--mono,monospace);font-size:.48rem;font-weight:700;letter-spacing:.02em;color:var(--mut,#93a3c4)}' +
  '.bot-tg:hover{border-color:#43c8ff}' +
  '.bot-tg .sw{width:20px;height:11px;border-radius:7px;background:#22304a;position:relative;flex-shrink:0;transition:.15s}' +
  '.bot-tg .sw::after{content:"";position:absolute;top:2px;left:2px;width:7px;height:7px;border-radius:50%;background:#5d6d90;transition:.15s}' +
  '.bot-tg.on{color:var(--ink,#e9effc);border-color:rgba(155,236,58,.5)}' +
  '.bot-tg.on .sw{background:rgba(155,236,58,.35)}' +
  '.bot-tg.on .sw::after{left:11px;background:#9bec3a;box-shadow:0 0 6px #9bec3a}' +
  '#bot-stats{display:grid;grid-template-columns:repeat(6,1fr);gap:4px}' +
  '#bot-stats .st{text-align:center;padding:6px 2px;border:1px solid var(--ln,#1e2c3e);border-radius:8px;background:rgba(6,10,16,.55)}' +
  '#bot-stats .v{font-family:var(--disp,"Russo One",sans-serif);font-size:.7rem;color:var(--gold,#ffd75e)}' +
  '#bot-stats .k{font-family:var(--mono,monospace);font-size:.38rem;letter-spacing:.02em;color:var(--dim,#5d6d90);text-transform:uppercase}' +
  '#bot-warn{font-family:var(--mono,monospace);font-size:.52rem;line-height:1.5;color:#ffb020;' +
  'border:1px dashed rgba(255,176,32,.5);border-radius:8px;padding:7px 9px;background:rgba(255,176,32,.07)}' +
  '#bot-log{max-height:128px;overflow-y:auto;display:flex;flex-direction:column;gap:4px;padding-right:4px;' +
  'scrollbar-width:thin;scrollbar-color:#2a3d55 #080d16}' +
  '#bot-log::-webkit-scrollbar{width:7px}' +
  '#bot-log::-webkit-scrollbar-track{background:#080d16;border-radius:4px}' +
  '#bot-log::-webkit-scrollbar-thumb{background:linear-gradient(180deg,#43c8ff,#2a3d55);border-radius:4px}' +
  '#bot-log::-webkit-scrollbar-thumb:hover{background:#7fe9ff}' +
  '.bl-item{display:flex;gap:7px;align-items:baseline;font-family:var(--mono,monospace);font-size:.53rem;' +
  'padding:4px 7px;border-radius:6px;background:rgba(8,13,20,.55);border-left:2px solid var(--bc,#43c8ff);animation:blIn .25s}' +
  '.bl-item time{color:var(--dim,#5d6d90);flex-shrink:0}' +
  '.bl-item span{color:var(--ink,#e9effc)}' +
  '@keyframes blIn{from{opacity:0;transform:translateX(8px)}to{opacity:1;transform:none}}' +
  '@keyframes botPulse{0%,100%{opacity:1}50%{opacity:.4}}' +
  '.bot-foot{display:flex;justify-content:space-between;align-items:center;gap:6px}' +
  '.bot-foot button{background:none;border:none;color:var(--dim,#5d6d90);cursor:pointer;' +
  'font-family:var(--mono,monospace);font-size:.5rem;letter-spacing:.06em;text-transform:uppercase;padding:2px 4px}' +
  '.bot-foot button:hover{color:#7fe9ff}' +
  '#bot-cursor{position:fixed;left:0;top:0;z-index:200;pointer-events:none;will-change:transform;transition:opacity .2s}' +
  '#bot-cursor .bc-core{position:relative;width:30px;height:30px;margin:-15px 0 0 -15px}' +
  '#bot-cursor svg{display:block;filter:drop-shadow(0 0 8px var(--bcc,#7fe9ff))}' +
  '#bot-cursor.hold .bc-core{animation:botHold .55s infinite alternate}' +
  '@keyframes botHold{from{transform:scale(1)}to{transform:scale(1.14)}}' +
  '#bot-cursor .bc-label{position:absolute;left:50%;top:22px;transform:translateX(-50%);white-space:nowrap;' +
  'font-family:var(--mono,monospace);font-size:.5rem;font-weight:700;letter-spacing:.08em;' +
  'color:var(--bcc,#7fe9ff);background:rgba(6,9,14,.9);border:1px solid var(--bcc,#7fe9ff);' +
  'padding:2px 7px;border-radius:8px;text-shadow:0 0 8px var(--bcc,#7fe9ff)}' +
  '.bot-ripple{position:fixed;z-index:199;pointer-events:none;width:14px;height:14px;margin:-7px 0 0 -7px;' +
  'border:2px solid var(--bcc,#7fe9ff);border-radius:50%;animation:botRip .5s ease-out forwards}' +
  '@keyframes botRip{from{opacity:.95;transform:scale(.4)}to{opacity:0;transform:scale(3.4)}}' +
  '.bot-press{outline:2px solid #7fe9ff !important;outline-offset:2px;box-shadow:0 0 18px rgba(127,233,255,.7) !important}' +
  '#bot-viz{position:fixed;inset:0;z-index:198;pointer-events:none;width:100vw;height:100vh}' +
  '#bot-viz text{font-family:var(--mono,monospace);font-weight:700;paint-order:stroke;stroke:rgba(5,8,12,.9);stroke-width:3px}' +
  '@media (max-width:760px){#bot-panel{top:auto;bottom:12px;right:12px;width:min(324px,calc(100vw - 24px))}' +
  '#bot-log{max-height:76px}.bot-toggles{grid-template-columns:1fr 1fr}#bot-stats .k{font-size:.34rem}}';
  var styleEl = document.createElement('style'); styleEl.textContent = css; document.head.appendChild(styleEl);

  /* ============================== панель ============================== */
  var panel = document.createElement('div');
  panel.id = 'bot-panel';
  panel.innerHTML =
    '<div id="bot-head"><span class="dot"></span><b>АВТОПИЛОТ · БОТ-13</b><small>v' + BUILD + '</small><span class="chev">▾</span></div>' +
    '<div id="bot-body">' +
      '<div id="bot-status">' +
        '<span>РЕЖИМ <b id="bs-mode">—</b></span><span>ВОЛНА <b id="bs-wave">—</b></span><span>ОЧКИ <b id="bs-score">—</b></span>' +
        '<span>ЭНЕРГИЯ <b id="bs-energy">—</b></span><span class="cb">КОМБО <b id="bs-combo">—</b></span><span class="sh">ЩИТ <b id="bs-shield">—</b></span>' +
        '<span id="bot-trigger"><i class="lamp"></i><span id="bt-text">триггер отпущен</span></span>' +
        '<span id="bot-target">цель не выбрана</span>' +
      '</div>' +
      '<button id="bot-power">▶ Запустить бота</button>' +
      '<div class="bot-row"><label>Точность</label><input id="bot-acc" class="bot-range acc" type="range" min="20" max="90" step="5" value="55"><span class="bot-val" id="bot-accval">55%</span></div>' +
      '<div class="bot-row"><label>Упреждение</label><input id="bot-lead" class="bot-range lead" type="range" min="0" max="150" step="10" value="100"><span class="bot-val" id="bot-leadval">100%</span></div>' +
      '<div class="bot-row"><label>Ритм тапов</label><input id="bot-speed" class="bot-range" type="range" min="2" max="12" step="1" value="6"><span class="bot-val" id="bot-aps">6 д/с</span></div>' +
      '<div class="bot-row"><label>Тактика</label><select id="bot-strategy">' +
        '<option value="combo" selected>На комбо</option><option value="balanced">Сбалансированная</option>' +
        '<option value="aggressive">Агрессивная</option><option value="defensive">Оборонительная</option></select></div>' +
      '<div class="bot-toggles">' +
        '<div class="bot-tg on" data-tg="hold"><span class="sw"></span>УДЕРЖАНИЕ</div>' +
        '<div class="bot-tg on" data-tg="reserve"><span class="sw"></span>РЕЗЕРВ УРОНА</div>' +
        '<div class="bot-tg on" data-tg="farm"><span class="sw"></span>КОМБО-ФАРМ</div>' +
        '<div class="bot-tg on" data-tg="shield"><span class="sw"></span>ЩИТ</div>' +
        '<div class="bot-tg on" data-tg="lance"><span class="sw"></span>КОПЬЁ</div>' +
        '<div class="bot-tg on" data-tg="nova"><span class="sw"></span>НОВА</div>' +
        '<div class="bot-tg on" data-tg="over"><span class="sw"></span>ОВЕРЛОРДЫ</div>' +
        '<div class="bot-tg on" data-tg="crates"><span class="sw"></span>ЯЩИКИ</div>' +
        '<div class="bot-tg on" data-tg="dump"><span class="sw"></span>СБРОС</div>' +
        '<div class="bot-tg on" data-tg="viz"><span class="sw"></span>РАСЧЁТ</div>' +
        '<div class="bot-tg on" data-tg="restart"><span class="sw"></span>РЕСТАРТ</div>' +
      '</div>' +
      '<div id="bot-stats">' +
        '<div class="st"><div class="v" id="bs-vol">0</div><div class="k">залпов</div></div>' +
        '<div class="st"><div class="v" id="bs-kpv">0</div><div class="k">уб/залп</div></div>' +
        '<div class="st"><div class="v" id="bs-miss">0</div><div class="k">промах</div></div>' +
        '<div class="st"><div class="v" id="bs-save">0</div><div class="k">сэкон</div></div>' +
        '<div class="st"><div class="v" id="bs-mx">0</div><div class="k">комбо</div></div>' +
        '<div class="st"><div class="v" id="bs-farm">0</div><div class="k">фарм</div></div>' +
      '</div>' +
      '<div id="bot-warn" style="display:none"></div>' +
      '<div id="bot-log"></div>' +
      '<div class="bot-foot"><button id="bot-report">📄 отчёт</button><button id="bot-clear">очистить журнал</button></div>' +
    '</div>';
  document.body.appendChild(panel);

  var cursor = document.createElement('div');
  cursor.id = 'bot-cursor'; cursor.style.opacity = '0';
  cursor.innerHTML =
    '<div class="bc-core"><svg width="30" height="30" viewBox="0 0 30 30">' +
    '<circle cx="15" cy="15" r="12" fill="none" stroke="var(--bcc,#7fe9ff)" stroke-width="1.4" stroke-dasharray="5 4" opacity=".8"/>' +
    '<path d="M15 4 L20 15 L15 26 L10 15 Z" fill="var(--bcc,#7fe9ff)" opacity=".9"/>' +
    '<circle cx="15" cy="15" r="3.2" fill="#0a0f16" stroke="var(--bcc,#7fe9ff)" stroke-width="1.6"/>' +
    '</svg><div class="bc-label">БОТ-13</div></div>';
  document.body.appendChild(cursor);
  var cursorLabel = cursor.querySelector('.bc-label');

  var viz = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  viz.id = 'bot-viz';
  viz.innerHTML =
    '<path id="bv-arc" fill="none" stroke="#7fe9ff" stroke-width="2.5" opacity="0" stroke-linecap="round"/>' +
    '<line id="bv-aim" stroke="#ffd75e" stroke-width="1.2" stroke-dasharray="6 6" opacity="0"/>' +
    '<line id="bv-link" stroke="#ff9e3d" stroke-width="1.4" stroke-dasharray="3 4" opacity="0"/>' +
    '<circle id="bv-ring" fill="none" stroke="#ffd75e" stroke-width="1.4" stroke-dasharray="4 4" opacity="0"/>' +
    '<path id="bv-res" fill="none" stroke="#9bec3a" stroke-width="3" opacity="0" stroke-linecap="round"/>' +
    '<circle id="bv-lead" fill="none" stroke="#ff9e3d" stroke-width="2" opacity="0"/>' +
    '<path id="bv-cross" stroke="#ff9e3d" stroke-width="1.6" opacity="0"/>' +
    '<g id="bv-marks"></g>';
  document.body.appendChild(viz);
  var Vz = {
    arc: viz.querySelector('#bv-arc'), aim: viz.querySelector('#bv-aim'), link: viz.querySelector('#bv-link'),
    ring: viz.querySelector('#bv-ring'), res: viz.querySelector('#bv-res'), lead: viz.querySelector('#bv-lead'),
    cross: viz.querySelector('#bv-cross'), marks: viz.querySelector('#bv-marks')
  };
  var markPool = [];
  for (var mp0 = 0; mp0 < 8; mp0++) {
    var gg = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    gg.setAttribute('opacity', '0');
    var cc = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    cc.setAttribute('fill', 'none'); cc.setAttribute('stroke-width', '1.3'); cc.setAttribute('stroke-dasharray', '3 3');
    var tt = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    tt.setAttribute('font-size', '10'); tt.setAttribute('text-anchor', 'middle');
    gg.appendChild(cc); gg.appendChild(tt); Vz.marks.appendChild(gg);
    markPool.push({ g: gg, c: cc, t: tt });
  }

  /* ============================== состояние ============================== */
  var running = false, aps = 6, leadK = 1, accBase = .55, strategy = 'combo';
  var opts = { hold: true, reserve: true, farm: true, shield: true, lance: true, nova: true, over: true, crates: true, dump: true, viz: true, restart: true };
  var cur = { x: innerWidth / 2, y: innerHeight / 2 }, anim = null, busy = false, nextAct = 0;
  var counts = { act: 0, volleys: 0, kills: 0, miss: 0, save: 0, farm: 0, int: 0, blk: 0, lance: 0, nova: 0, watchdog: 0, breaks: 0 };
  var goal = 'ожидание', targetInfo = 'цель не выбрана', triggerText = 'триггер отпущен';
  var againAt = 0, named = false, blindTick = 0;
  var lastAttackAt = 0, lastMoveAt = 0, dumpSince = 0, lastBoost = null, missPauseUntil = 0;
  var discipline = 0, confSum = 0, confN = 0;
  var sticky = null, maxCombo = 0, lastState = 'menu', prev = null;
  var aimLock = null, shieldReason = '', forceFire = false;
  var shieldCtl = { changedAt: 0, upSince: 0, uptime: 0 };
  var trigger = { down: false, obj: null, since: 0, lastAdjust: 0, volleysAtStart: 0 };
  var mark = { target: null, lead: null, ring: 0, resFrac: 0, arc: null, urgent: false, cands: [] };
  var REPORT_N = 80, repBuf = [], dmgLog = [], dmgBySource = {}, missLog = [];

  var SH_MIN_UP = 700, SH_MIN_DOWN = 1100, SH_MAX_UP = 2600, IDLE_MS = 1400, HOLD_MAX = 1500;

  var PRIO = {
    combo: ['rate','dmg','homing','crit','resonance','tolerance','big','spd','pierce','twin','splash','turret','magnet','energy','reactor','shieldcap','emitter','vamp','hull','armor','boom','stim','regen','leech','crates','scan','chill','capacitor','thorns','over'],
    balanced: ['dmg','rate','hull','energy','pierce','crit','reactor','splash','armor','twin','shieldcap','tolerance','boom','magnet','turret','resonance','homing','emitter','capacitor','stim','regen','leech','vamp','crates','big','spd','chill','scan','thorns','over'],
    aggressive: ['dmg','crit','rate','twin','pierce','splash','boom','capacitor','homing','big','resonance','spd','stim','turret','chill','hull','energy','reactor','armor','shieldcap','emitter','tolerance','magnet','crates','regen','leech','vamp','scan','thorns','over'],
    defensive: ['hull','armor','energy','reactor','shieldcap','emitter','regen','thorns','tolerance','leech','vamp','magnet','rate','dmg','turret','scan','crates','stim','pierce','splash','crit','twin','boom','resonance','homing','big','spd','chill','capacitor','over']
  };
  var KIND_W = { clinger: 3.4, queen: 2.7, hydra: 2.6, lurker: 2.1, bane: 1.9, muta: 2.0, roach: 1.6, drone: 1.8, zerg: 1.2, over: 0 };

  /* ============================== журнал ============================== */
  var logEl = $('#bot-log');
  function log(txt, col) {
    if (!logEl) return;
    var d = document.createElement('div');
    d.className = 'bl-item'; d.style.setProperty('--bc', col || '#43c8ff');
    var t = new Date();
    d.innerHTML = '<time>' + String(t.getMinutes()).padStart(2, '0') + ':' + String(t.getSeconds()).padStart(2, '0') + '</time><span>' + txt + '</span>';
    logEl.prepend(d);
    while (logEl.children.length > 34) logEl.lastChild.remove();
  }
  function repNote(label, T) {
    var G = T && T.G;
    repBuf.push({
      t: G ? +G.t.toFixed(1) : 0, w: G ? G.wave : 0, a: label,
      hp: G ? G.hp : 0, en: G ? Math.round(G.energy) : 0, sc: G ? G.score : 0,
      cb: G ? G.combo : 0, sh: G && G.shield ? 1 : 0, dc: +discipline.toFixed(2)
    });
    if (repBuf.length > REPORT_N) repBuf.shift();
  }
  function downloadJSON(obj, name) {
    var blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name; a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  }
  function compileReport(win, T) {
    var G = T && T.G;
    var rep = {
      bot: BUILD, when: new Date().toISOString(),
      result: win ? 'ПОБЕДА' : 'ПОРАЖЕНИЕ',
      wave: G ? G.wave : 0, score: G ? G.score : 0, bosses: G ? G.bossesKilled : 0,
      kills: G ? G.kills : 0, duration: G ? Math.round(G.t) : 0,
      maxCombo: maxCombo, strategy: strategy, lead: leadK, accuracyFloor: accBase, tapRate: aps,
      efficiency: {
        volleys: counts.volleys, kills: counts.kills,
        killsPerVolley: counts.volleys ? +(counts.kills / counts.volleys).toFixed(2) : 0,
        misses: counts.miss, missRate: counts.volleys ? +(counts.miss / counts.volleys).toFixed(2) : 0,
        overkillAvoided: counts.save, comboFarmed: counts.farm, comboBreaks: counts.breaks,
        avgConfidence: confN ? +(confSum / confN).toFixed(2) : 0,
        redIntercepts: counts.int, shotsBlocked: counts.blk,
        lanceUses: counts.lance, novaUses: counts.nova,
        shieldUptimeSec: +shieldCtl.uptime.toFixed(1), watchdogFires: counts.watchdog
      },
      damageBySource: dmgBySource,
      recentMisses: missLog.slice(-12),
      recentDamage: dmgLog.slice(-10),
      lastActions: repBuf.slice()
    };
    var all = [];
    try { all = JSON.parse(localStorage.getItem('bunker13.bot.reports') || '[]'); } catch (e) {}
    all.push(rep); while (all.length > 10) all.shift();
    try { localStorage.setItem('bunker13.bot.reports', JSON.stringify(all)); } catch (e) {}
    console.groupCollapsed('%c[БОТ-13] ' + rep.result + ' · волна ' + rep.wave + ' · очки ' + rep.score, 'color:#7fe9ff;font-weight:bold');
    console.log('эффективность:', rep.efficiency);
    console.log('урон по источникам:', dmgBySource);
    console.log('промахи:', rep.recentMisses);
    console.table(rep.lastActions);
    console.groupEnd();
    log('ОТЧЁТ · уб/залп ' + rep.efficiency.killsPerVolley + ' · промахов ' + counts.miss, win ? '#9bec3a' : '#ff4d61');
    return rep;
  }

  /* ============================== телеметрия ============================== */
  function telem() {
    var T = window.BunkerTelemetry && window.BunkerTelemetry.get ? window.BunkerTelemetry.get() : null;
    if (!T || !T.G || !T.cfg) return T || null;
    var G = T.G, P = G.perks || {}, cfg = T.cfg;
    if (!T.bulletSpeed) T.bulletSpeed = cfg.weapons.normal.spd * T.Z * (1 + .25 * (P.spd || 0));
    if (!T.gunRange) T.gunRange = G.boost === 'buckshot' ? cfg.boosts.buckshot.range * T.Z : Math.max(T.W, T.H) * 1.1;
    if (!T.maxEnergy) T.maxEnergy = cfg.shield.energyMax + 25 * (P.energy || 0);
    if (!T.shieldHalf) T.shieldHalf = cfg.shield.arc / 2 + .209 * (P.emitter || 0);
    if (!T.altCost) T.altCost = {
      lance: Math.max(4, Math.round(cfg.alt.lance.cost * (1 - .15 * (P.capacitor || 0)))),
      nova: Math.max(4, Math.round(cfg.alt.nova.cost * (1 - .15 * (P.capacitor || 0))))
    };
    return T;
  }

  /* ============================== физический ввод ============================== */
  function rect() { return cv.getBoundingClientRect(); }
  function clientOf(x, y) { var r = rect(); return { x: r.left + x, y: r.top + y }; }
  function pev(type, cx, cy, buttons) {
    var init = { bubbles: true, cancelable: true, composed: true, clientX: cx, clientY: cy,
      button: 0, buttons: buttons, pointerId: 7, pointerType: 'mouse', isPrimary: true };
    if (window.PointerEvent) return new PointerEvent(type, init);
    return new MouseEvent(type, init);
  }
  function moveMouse(x, y) { var c = clientOf(x, y); cv.dispatchEvent(pev('pointermove', c.x, c.y, trigger.down ? 1 : 0)); }
  function pressDown(x, y) { var c = clientOf(x, y); cv.dispatchEvent(pev('pointermove', c.x, c.y, 0)); cv.dispatchEvent(pev('pointerdown', c.x, c.y, 1)); }
  function pressUp(x, y) { var c = clientOf(x, y); cv.dispatchEvent(pev('pointerup', c.x, c.y, 0)); }
  function physicalTap(x, y) {
    var c = clientOf(x, y);
    cv.dispatchEvent(pev('pointermove', c.x, c.y, 0));
    cv.dispatchEvent(pev('pointerdown', c.x, c.y, 1));
    setTimeout(function () { cv.dispatchEvent(pev('pointerup', c.x, c.y, 0)); }, 40);
  }
  function physicalClick(el) {
    if (!el || el.disabled) return false;
    el.classList.add('bot-press');
    setTimeout(function () { el.classList.remove('bot-press'); }, 240);
    el.click();
    return true;
  }
  function ripple(cx, cy, col) {
    var r = document.createElement('div');
    r.className = 'bot-ripple'; r.style.left = cx + 'px'; r.style.top = cy + 'px';
    r.style.setProperty('--bcc', col); document.body.appendChild(r);
    r.addEventListener('animationend', function () { r.remove(); });
  }
  function btnCenter(el) { var r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }

  /* ============================== геометрия ============================== */
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function angDiff(a, b) { var d = a - b; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return Math.abs(d); }
  function inside(T, x, y, m) { m = m || 6; return x >= m && x <= T.W - m && y >= m && y <= T.H - m; }
  function clampField(T, x, y) { return { x: clamp(x, 6, T.W - 6), y: clamp(y, 6, T.H - 6) }; }
  function rayMax(T, ang) {
    var dx = Math.cos(ang), dy = Math.sin(ang), max = Math.max(T.W, T.H);
    if (dx > 1e-6) max = Math.min(max, (T.W - 8 - T.CX) / dx);
    else if (dx < -1e-6) max = Math.min(max, (8 - T.CX) / dx);
    if (dy > 1e-6) max = Math.min(max, (T.H - 8 - T.CY) / dy);
    else if (dy < -1e-6) max = Math.min(max, (8 - T.CY) / dy);
    return Math.max(max, T.BR + 16);
  }
  function safePoint(T, ang, r) {
    var m = rayMax(T, ang), rr = Math.min(r, m);
    return { x: T.CX + Math.cos(ang) * rr, y: T.CY + Math.sin(ang) * rr };
  }
  function tapZones(T) {
    var G = T.G, cfg = T.cfg, pad = COARSE ? 12 : 6, z = [], i;
    z.push({ x: T.CX, y: T.CY, r: T.BR * 1.05 + pad });
    for (i = 0; i < G.latched.length; i++) {
      var R = T.BR + 7 * T.Z;
      z.push({ x: T.CX + Math.cos(G.latched[i].ang) * R, y: T.CY + Math.sin(G.latched[i].ang) * R, r: cfg.clinger.tapR * T.Z + pad });
    }
    var cr = cfg.crates.tapR * T.Z * (1 + .4 * (G.perks.magnet || 0)) + pad;
    for (i = 0; i < G.crates.length; i++) z.push({ x: G.crates[i].x, y: G.crates[i].y, r: cr });
    for (i = 0; i < G.mines.length; i++) z.push({ x: G.mines[i].x, y: G.mines[i].y, r: G.mines[i].r + 12 * T.Z + pad });
    for (i = 0; i < G.eshots.length; i++) z.push({ x: G.eshots[i].x, y: G.eshots[i].y, r: G.eshots[i].r + 10 * T.Z + pad });
    for (i = 0; i < G.enemies.length; i++) if (G.enemies[i].golden) z.push({ x: G.enemies[i].x, y: G.enemies[i].y, r: G.enemies[i].r + 12 * T.Z + pad });
    var b = G.boss;
    if (b && !b.dying && (b.weak > 0 || b.exposeT > 0 || b.beam)) z.push({ x: b.x, y: b.y, r: b.r * 1.05 + pad });
    return z;
  }
  function firePointFor(T, ang, preferred) {
    var zones = tapZones(T), maxR = rayMax(T, ang), minR = T.BR * 1.45;
    var base = clamp(preferred, minR, maxR);
    var tries = [base, base * 1.22, base * 1.5, base * 1.85, maxR * .96, maxR];
    for (var i = 0; i < tries.length; i++) {
      var r = tries[i];
      if (r < minR || r > maxR) continue;
      var x = T.CX + Math.cos(ang) * r, y = T.CY + Math.sin(ang) * r, ok = true;
      for (var j = 0; j < zones.length; j++) {
        if (Math.hypot(x - zones[j].x, y - zones[j].y) <= zones[j].r) { ok = false; break; }
      }
      if (ok) return { x: x, y: y };
    }
    return null;
  }
  function tappable(T, o) { return Math.hypot(o.x - T.CX, o.y - T.CY) > T.BR * 1.2 && inside(T, o.x, o.y, 4); }
  function latchedPos(L, T) { var R = T.BR + 7 * T.Z; return { x: T.CX + Math.cos(L.ang) * R, y: T.CY + Math.sin(L.ang) * R }; }
  function etaRed(T, r) {
    var d = Math.hypot(r.x - T.CX, r.y - T.CY);
    var sp = Math.hypot(r.vx || 0, r.vy || 0) || (T.cfg.red.speed * T.Z);
    return Math.max(0, (d - T.SR - (r.r || 0)) / sp);
  }
  function etaShot(T, s) {
    if (s.arc) return Math.max(0, (1 - s.t) * s.dur);
    var dx = s.x - T.CX, dy = s.y - T.CY, d = Math.hypot(dx, dy) || 1;
    var sp = Math.hypot(s.vx, s.vy) || 60;
    var closing = s.homing ? sp : -((s.vx * dx + s.vy * dy) / d);
    if (closing <= 2) return 99;
    return Math.max(0, (d - T.SR) / closing);
  }
  function etaEnemy(T, e, v) {
    var dx = e.x - T.CX, dy = e.y - T.CY, dd = Math.hypot(dx, dy) || 1, d = dd - (e.r || 10);
    var closing = -((v.vx * dx + v.vy * dy) / dd);
    if (closing <= 2) {
      if ((e.kind === 'drone' || e.kind === 'muta' || e.kind === 'hydra') && d < 260) return 2.2;
      return 99;
    }
    return Math.max(0, (d - T.SR) / closing);
  }

  /* ============================== скорости и упреждение ============================== */
  var track = new WeakMap();
  function multOf(T) { var G = T.G; return Math.min(2.2, 1 + G.wave * .06 + (G.bossWave ? .15 : 0)); }
  function orbitOmega(T, o) {
    var G = T.G, cfg = T.cfg;
    if (o.type && o.cfg) {
      var sp = (o.p2 || o.p >= 2) ? cfg.boss.orbitP2 : cfg.boss.orbit;
      if (o.type === 'omega') sp = (o.p >= 2) ? (o.cfg.orbitP2 || sp) : (o.cfg.orbit || sp);
      return sp;
    }
    if (o.kind === 'muta' || o.kind === 'drone') {
      var d = Math.hypot(o.x - T.CX, o.y - T.CY);
      if (d <= (o.orbitR || 0) + 12) return (o.spd * multOf(T) * .8) / Math.max(40, o.orbitR || 120);
    }
    if (o.angle !== undefined && !o.kind) return 1.3;
    return 0;
  }
  function analyticVel(T, o) {
    var G = T.G, cfg = T.cfg, m = multOf(T);
    if (o.kind === 'over') return { vx: (o.vx || 0) * m * .8, vy: 0 };
    var dx = T.CX - o.x, dy = T.CY - o.y, d = Math.hypot(dx, dy) || 1;
    if (o.type && o.cfg) return { vx: -dy / d * (o.radius || d) * orbitOmega(T, o), vy: dx / d * (o.radius || d) * orbitOmega(T, o) };
    if (o.st === 'burrow' || o.st === 'surface') return { vx: 0, vy: 0 };
    if (o.angle !== undefined && !o.kind) {
      var orb = (G.boss ? G.boss.r : 30) + 26 * T.Z;
      return { vx: -dy / d * orb * 1.3, vy: dx / d * orb * 1.3 };
    }
    if (o.kind && o.spd !== undefined) {
      var slow = o.slow > 0 ? Math.max(.5, 1 - .25 * (G.perks.chill || 0)) : 1;
      var stz = G.timed.stasis > 0 ? cfg.timed.stasis.slow : 1;
      var sp2 = o.spd * m * slow * stz * (o.buffed ? cfg.enemies.queen.auraSpd : 1);
      if (o.kind === 'drone' || o.kind === 'muta') {
        if (d > (o.orbitR || 0) + 6) return { vx: dx / d * sp2, vy: dy / d * sp2 };
        return { vx: -dy / d * sp2 * .8 * (o.orbitDir || 1), vy: dx / d * sp2 * .8 * (o.orbitDir || 1) };
      }
      if (o.kind === 'hydra' && d <= (o.stopRange || 0)) return { vx: 0, vy: 0 };
      return { vx: dx / d * sp2, vy: dy / d * sp2 };
    }
    if (o.vx !== undefined && o.vy !== undefined) return { vx: o.vx, vy: o.vy };
    return { vx: 0, vy: 0 };
  }
  function velOf(T, o, now) {
    if (!o || typeof o !== 'object') return { vx: 0, vy: 0 };
    var r = track.get(o);
    if (!r) {
      var a = analyticVel(T, o);
      track.set(o, { x: o.x, y: o.y, t: now, vx: a.vx, vy: a.vy });
      return a;
    }
    var dt = (now - r.t) / 1000;
    if (dt > .02) {
      var nvx = (o.x - r.x) / dt, nvy = (o.y - r.y) / dt;
      var mag = Math.hypot(nvx, nvy);
      if (mag > 460) { nvx *= 460 / mag; nvy *= 460 / mag; }
      var k = Math.min(1, dt * 7);
      r.vx += (nvx - r.vx) * k; r.vy += (nvy - r.vy) * k;
      r.x = o.x; r.y = o.y; r.t = now;
    }
    return { vx: r.vx, vy: r.vy };
  }
  function intercept(T, o, v, speed) {
    var t = Math.hypot(o.x - T.CX, o.y - T.CY) / speed, qx = o.x, qy = o.y;
    for (var i = 0; i < 4; i++) {
      qx = o.x + v.vx * leadK * t; qy = o.y + v.vy * leadK * t;
      t = Math.hypot(qx - T.CX, qy - T.CY) / speed;
    }
    var p = clampField(T, qx, qy);
    return { x: p.x, y: p.y, t: t };
  }
  function confidence(T, o, v, speed) {
    var dx = o.x - T.CX, dy = o.y - T.CY, d = Math.hypot(dx, dy) || 1;
    var t = d / speed, rx = dx / d, ry = dy / d;
    var vperp = Math.abs(v.vx * -ry + v.vy * rx);
    var err = vperp * t * Math.abs(1.02 - leadK) + vperp * t * .07 + 3;
    var om = orbitOmega(T, o);
    if (om > 0) err += .5 * Math.hypot(v.vx, v.vy) * om * t * t;
    var radius = (o.r || 12) + T.cfg.weapons.normal.r * T.Z * (1 + .4 * (T.G.perks.big || 0)) + 2;
    var conf = clamp(radius / (err + radius * .3), 0, 1);
    conf *= clamp(1.2 - d / (T.gunRange * 1.2), .2, 1);
    if (o.st === 'burrow') conf = 0;
    return conf;
  }

  /* ============================== урон и резерв ============================== */
  function weaponProfile(T) {
    var G = T.G, P = G.perks || {}, cfg = T.cfg;
    var per = cfg.weapons.normal.dmg + (P.dmg || 0);
    if (G.stim > 0) per *= 2;
    var pellets = 1, spread = 0;
    if (G.boost === 'buckshot') { pellets = cfg.boosts.buckshot.pellets; spread = cfg.boosts.buckshot.spread * 2; }
    else if (G.boost === 'squall') { pellets = cfg.boosts.squall.pellets; spread = cfg.boosts.squall.spread * 2; }
    else if (G.boost === 'mjolnir') per += cfg.boosts.mjolnir.dmgBonus;
    pellets += (P.twin || 0);
    return { per: per, pellets: pellets, spread: spread };
  }
  function bossResist(T, b, per) {
    if (!b) return per;
    var d = per;
    if (b.type === 'brood' && T.G.eggs.length) d = Math.min(d, b.cfg.armorEggs);
    var armored = (b.type === 'cruiser' || (b.type === 'omega' && b.p === 2)) &&
      !(b.exposeT > 0) && !(b.beam && !b.p2 && b.p === 1);
    if (armored) d = Math.max(1, d - (b.tier >= 2 ? (b.cfg.armorT2 || b.cfg.armor || 2) : (b.cfg.armor || 1)));
    if (b.p2 || b.p >= 2) d = Math.max(1, Math.round(d * T.cfg.boss.p2Resist));
    return d;
  }
  function allTargets(T) {
    var G = T.G, out = [], i;
    for (i = 0; i < G.enemies.length; i++) if (G.enemies[i].st !== 'burrow') out.push(G.enemies[i]);
    if (G.boss && !G.boss.dying) {
      out.push(G.boss);
      for (i = 0; i < G.boss.guards.length; i++) out.push(G.boss.guards[i]);
      for (i = 0; i < G.boss.crystals.length; i++) out.push(G.boss.crystals[i]);
    }
    for (i = 0; i < G.eggs.length; i++) out.push(G.eggs[i]);
    for (i = 0; i < G.mines.length; i++) out.push(G.mines[i]);
    return out;
  }
  function committedMap(T) {
    var G = T.G, map = new Map(), cands = allTargets(T), i, j;
    for (i = 0; i < G.bullets.length; i++) {
      var b = G.bullets[i];
      var sp = Math.hypot(b.vx, b.vy) || 1, dx = b.vx / sp, dy = b.vy / sp;
      var reach = sp * Math.max(.05, b.life || 2), best = null, bt = 1e9;
      for (j = 0; j < cands.length; j++) {
        var c = cands[j], ox = c.x - b.x, oy = c.y - b.y;
        var t = ox * dx + oy * dy;
        if (t < 0 || t > reach) continue;
        if (Math.abs(ox * -dy + oy * dx) < (c.r || 10) + b.r + 2 && t < bt) { bt = t; best = c; }
      }
      if (best) map.set(best, (map.get(best) || 0) + b.dmg);
    }
    return map;
  }
  function planShot(T, c, committed, wp) {
    var res = committed ? (committed.get(c.obj) || 0) : 0;
    var hpLeft = Math.max(0, c.hp - res);
    if (hpLeft <= 0) return null;
    var d = Math.hypot(c.obj.x - T.CX, c.obj.y - T.CY) || 1;
    var per = wp.per;
    if (c.isBoss) per = bossResist(T, c.obj, per);
    if (per <= 0) return null;
    var hits = 1;
    if (wp.pellets > 1) {
      var ang = Math.atan2((c.obj.r || 10), d) * 2;
      hits = Math.max(1, Math.round(wp.pellets * clamp(ang / Math.max(.08, wp.spread), .18, 1) * (.55 + .45 * c.conf)));
    }
    var volley = Math.max(1, per * hits);
    var eff = hpLeft + (c.obj.shield > 0 ? per : 0);
    return { hpLeft: hpLeft, reserved: res, perVolley: volley, shots: Math.max(1, Math.ceil(eff / volley)), util: clamp(hpLeft / volley, 0, 1) };
  }

  /* ============================== кандидаты ============================== */
  function minConfidence(T) {
    var G = T.G, tier = 0, tiers = T.cfg.combo.tiers;
    for (var i = 0; i < tiers.length; i++) if (G.combo >= tiers[i].at) tier = i;
    var base = accBase + discipline * .3 + tier * .05;
    if (strategy === 'aggressive') base -= .12;
    if (strategy === 'defensive') base += .05;
    if (forceFire) base = .12;
    return clamp(base, .1, .92);
  }
  function buildCandidates(T, now, useReserve, relaxed) {
    var G = T.G, cfg = T.cfg, wp = weaponProfile(T);
    var committed = useReserve ? committedMap(T) : null;
    var speed = T.bulletSpeed, range = T.gunRange, out = [], i;
    var floor = relaxed ? .1 : minConfidence(T);

    function push(o, kind, weight, isBoss) {
      if (!o || o.x === undefined || !inside(T, o.x, o.y, 3)) return;
      if (o.hp !== undefined && o.hp <= 0) return;
      var v = velOf(T, o, now);
      var conf = kind === 'shot' ? clamp(.6 + .4 * (1 - Math.hypot(o.x - T.CX, o.y - T.CY) / 400), .35, 1) : confidence(T, o, v, speed);
      if (kind === 'over') conf = Math.max(conf, .55);
      if (isBoss) conf = Math.max(conf, relaxed ? .25 : .3);
      if (conf < floor) return;
      var p = intercept(T, o, v, speed);
      if (Math.hypot(p.x - T.CX, p.y - T.CY) > range) return;
      var c = { obj: o, kind: kind, w: weight, conf: conf, lead: p, vel: v, hp: o.hp !== undefined ? o.hp : 1, isBoss: !!isBoss };
      var plan = planShot(T, c, committed, wp);
      if (!plan) { counts.save++; return; }
      c.plan = plan;
      out.push(c);
    }

    for (i = 0; i < G.enemies.length; i++) {
      var e = G.enemies[i];
      if (e.st === 'burrow') continue;
      if (e.kind === 'over') {
        if (!opts.over || e.golden) continue;
        var exitT = e.vx > 0 ? (T.W + 40 - e.x) / Math.max(1, Math.abs(e.vx)) : (e.x + 40) / Math.max(1, Math.abs(e.vx));
        push(e, 'over', 1.6 + clamp(50 / Math.max(4, exitT), 0, 2));
        continue;
      }
      var v2 = velOf(T, e, now), eta = etaEnemy(T, e, v2);
      var shooter = (e.kind === 'hydra' || e.kind === 'muta' || e.kind === 'drone') ? 1.5 : 0;
      push(e, 'enemy', (KIND_W[e.kind] || 1) + e.dmg * .5 + (e.elite ? 1.4 : 0) + shooter + clamp(3 / Math.max(.6, eta), 0, 3));
    }
    var b = G.boss;
    if (b && !b.dying) {
      var immune = (b.type === 'prism' || (b.type === 'omega' && b.p === 3)) && b.phaseT > 0;
      if (!immune) {
        push(b, 'boss', 3.2 * ((b.p2 || b.p >= 2) ? 1.2 : 1), true);
        for (i = 0; i < b.guards.length; i++) push(b.guards[i], 'guard', 2.6);
        for (i = 0; i < b.crystals.length; i++) push(b.crystals[i], 'crystal', 2.8);
      }
    }
    for (i = 0; i < G.eggs.length; i++) push(G.eggs[i], 'egg', 2.4);
    for (i = 0; i < G.mines.length; i++) push(G.mines[i], 'mine', 1.8);
    for (i = 0; i < G.eshots.length; i++) {
      var s = G.eshots[i], se = etaShot(T, s);
      if (se > 4) continue;
      push(s, 'shot', 2 + clamp(4 / Math.max(.5, se), 0, 4));
    }

    var comboHeavy = strategy === 'combo' || G.combo >= 12;
    for (i = 0; i < out.length; i++) {
      var c2 = out[i], pl = c2.plan;
      var pts = c2.obj.pts || (c2.kind === 'shot' ? cfg.score.enemyShot :
        c2.kind === 'guard' ? (b && b.gc ? b.gc.pts : 15) :
        c2.kind === 'crystal' ? cfg.boss.types.prism.crPts :
        c2.kind === 'egg' ? cfg.boss.types.brood.eggPts :
        c2.kind === 'mine' ? cfg.boss.types.cruiser.minePts : 10);
      var s2 = (pts * .05 + c2.w * 2.1) / Math.pow(pl.shots, .95);
      s2 *= comboHeavy ? Math.pow(c2.conf, 1.7) : (.4 + .6 * c2.conf);
      if (pl.shots === 1) s2 *= 2.1;
      if (pl.shots > 4 && c2.kind !== 'boss') s2 *= .28;
      if (c2.kind === 'boss' && pl.perVolley <= 1) s2 *= .5;
      s2 *= (.6 + .4 * pl.util);
      if (sticky && sticky.obj === c2.obj) s2 *= 1.35;
      if (relaxed) s2 += 4 / Math.max(30, Math.hypot(c2.obj.x - T.CX, c2.obj.y - T.CY));
      c2.score = s2; c2.pts = pts;
    }
    out.sort(function (a, b2) { return b2.score - a.score; });
    return out;
  }
  function pickTarget(T, now) {
    var reserve = opts.reserve;
    var c = buildCandidates(T, now, reserve, false);
    if (c.length) return { list: c, mode: 'opt' };
    c = buildCandidates(T, now, false, false);
    if (c.length) return { list: c, mode: 'free' };
    if (forceFire) { c = buildCandidates(T, now, false, true); return { list: c, mode: 'force' }; }
    return { list: [], mode: 'hold' };
  }

  /* ============================== щит ============================== */
  function shieldPressure(T, now) {
    var G = T.G, i;
    var red = null, redEta = 99;
    for (i = 0; i < G.reds.length; i++) { var e1 = etaRed(T, G.reds[i]); if (e1 < redEta) { redEta = e1; red = G.reds[i]; } }
    var score = 0, nearEta = 99, n = 0;
    for (i = 0; i < G.enemies.length; i++) {
      var e = G.enemies[i]; if (e.st === 'burrow' || e.kind === 'over') continue;
      var et = etaEnemy(T, e, velOf(T, e, now));
      if (et <= 1.4) { score += (KIND_W[e.kind] || 1) * 3 + e.dmg * 2 + (e.elite ? 4 : 0); nearEta = Math.min(nearEta, et); n++; }
    }
    for (i = 0; i < G.eshots.length; i++) { var es = etaShot(T, G.eshots[i]); if (es <= 1.2) { score += 3.2; nearEta = Math.min(nearEta, es); n++; } }
    for (i = 0; i < G.mines.length; i++) {
      var md = Math.hypot(G.mines[i].x - T.CX, G.mines[i].y - T.CY), me = (md - T.SR) / 28;
      if (me <= 1.2) { score += 7; nearEta = Math.min(nearEta, me); n++; }
    }
    return { red: red, redEta: redEta, score: score, nearEta: nearEta, n: n, latch: G.latched.length };
  }
  function bestAngle(T, now) {
    var G = T.G, i, list = [];
    for (i = 0; i < G.enemies.length; i++) {
      var e = G.enemies[i]; if (e.st === 'burrow' || e.kind === 'over') continue;
      if (etaEnemy(T, e, velOf(T, e, now)) <= 1.6) list.push(Math.atan2(e.y - T.CY, e.x - T.CX));
    }
    for (i = 0; i < G.eshots.length; i++) if (etaShot(T, G.eshots[i]) <= 1.4) list.push(Math.atan2(G.eshots[i].y - T.CY, G.eshots[i].x - T.CX));
    for (i = 0; i < G.mines.length; i++) if (Math.hypot(G.mines[i].x - T.CX, G.mines[i].y - T.CY) < T.SR + 80) list.push(Math.atan2(G.mines[i].y - T.CY, G.mines[i].x - T.CX));
    for (i = 0; i < G.latched.length; i++) list.push(G.latched[i].ang);
    if (!list.length) return G.aim;
    var best = list[0], bs = -1;
    for (i = 0; i < 48; i++) {
      var a = i / 48 * TAU, s = 0;
      for (var j = 0; j < list.length; j++) if (angDiff(list[j], a) <= T.shieldHalf * .9) s++;
      if (s > bs) { bs = s; best = a; }
    }
    return best;
  }
  function shieldDecision(T, now, p) {
    var G = T.G, cfg = T.cfg;
    var drain = G.timed.pulsar > 0 ? 0 : cfg.shield.drain * (1 - .15 * (G.perks.shieldcap || 0));
    var raiseTh = strategy === 'defensive' ? 11 : strategy === 'aggressive' ? 21 : 17;
    var redSoon = p.red && p.redEta <= 1.6, redHold = p.red && p.redEta <= 2.6;
    var want = G.shield, reason = shieldReason || '';
    var upFor = G.shield ? now - shieldCtl.upSince : 0;
    var downFor = G.shield ? 0 : now - shieldCtl.changedAt;
    if (G.shield) {
      var keep = false;
      if (redHold && G.energy > cfg.red.absorbCost * .6) { keep = true; reason = 'ЖДЁМ ЗАЛП ' + p.redEta.toFixed(1) + 'С'; }
      else if (p.score >= raiseTh * .45 && p.nearEta <= 1.6 && G.energy > 12) { keep = true; reason = 'БЛИЖНИЙ БОЙ ×' + p.n; }
      else if (p.latch > 0 && G.energy > 26) { keep = true; reason = 'КЛЕЩИ НА СТЕНЕ'; }
      if (upFor < SH_MIN_UP && G.energy > 8) keep = true;
      if (G.energy < 10 && !(p.red && p.redEta < .8)) { keep = false; reason = 'ЭНЕРГИЯ НА НУЛЕ'; }
      if (upFor > SH_MAX_UP && !redHold) { keep = false; reason = 'ЛИМИТ УДЕРЖАНИЯ'; }
      if (forceFire && !redHold && p.score < raiseTh) { keep = false; reason = 'ПРОСТОЙ ОГНЯ'; }
      want = keep;
      if (!keep && !reason) reason = 'ЭКОНОМИЯ ЭНЕРГИИ';
    } else {
      if (downFor < SH_MIN_DOWN && !redSoon) { want = false; reason = 'ПАУЗА ПОСЛЕ ЩИТА'; }
      else if (redSoon && G.energy >= Math.max(cfg.shield.minStart, cfg.red.absorbCost + 5)) { want = true; reason = 'ПЕРЕХВАТ ' + p.redEta.toFixed(1) + 'С'; }
      else if (G.hp <= 3 && p.n > 0 && p.nearEta <= 1.5 && G.energy >= 28) { want = true; reason = 'КРИТ. ПРОЧНОСТЬ'; }
      else if (p.score >= raiseTh && p.nearEta <= 1.1 && G.energy >= 18 + p.nearEta * drain) { want = true; reason = 'ДАВЛЕНИЕ ×' + p.n; }
      else if (p.latch >= 2 && G.energy >= 26) { want = true; reason = 'КЛЕЩИ НА СТЕНЕ'; }
      else { want = false; reason = ''; }
      if (forceFire && !redSoon) { want = false; reason = 'НУЖЕН ОГОНЬ'; }
    }
    if (!opts.shield) { want = false; reason = ''; }
    if (!G.shield && G.energy < cfg.shield.minStart) { want = false; reason = ''; }
    var ang = p.red ? Math.atan2(p.red.y - T.CY, p.red.x - T.CX) : bestAngle(T, now);
    shieldReason = reason;
    aimLock = (G.shield || want) ? ang : null;
    mark.arc = ang; mark.urgent = !!(p.red && p.redEta <= 2);
    return { want: want, reason: reason, ang: ang };
  }
  function energyReserve(T) {
    var G = T.G, cfg = T.cfg, worst = 99;
    for (var i = 0; i < G.reds.length; i++) worst = Math.min(worst, etaRed(T, G.reds[i]));
    var r = 0;
    if (worst < 8) r = Math.min(worst, 3.5) * cfg.shield.drain * (1 - .15 * (G.perks.shieldcap || 0)) + cfg.red.absorbCost + 8;
    if (G.hp <= 4) r = Math.max(r, 26);
    return r;
  }
  function dumpReason(T, now) {
    var G = T.G;
    if (!opts.dump || !G.boost) { dumpSince = 0; return null; }
    if (G.boost !== lastBoost) { lastBoost = G.boost; dumpSince = 0; }
    if (G.boost !== 'buckshot') return null;
    var range = T.gunRange, best = 1e9, closing = 0, i;
    function probe(o, r) {
      var dx = T.CX - o.x, dy = T.CY - o.y, dd = Math.hypot(dx, dy) || 1, d = dd - (r || 0);
      if (d < best) { best = d; var v = velOf(T, o, now); closing = (v.vx * dx + v.vy * dy) / dd; }
    }
    for (i = 0; i < G.enemies.length; i++) { var e = G.enemies[i]; if (e.st !== 'burrow') probe(e, e.r); }
    if (G.boss && !G.boss.dying) probe(G.boss, G.boss.r);
    for (i = 0; i < G.eggs.length; i++) probe(G.eggs[i], G.eggs[i].r);
    if (best <= range) { dumpSince = 0; return null; }
    var eta = closing > 5 ? (best - range) / closing : 99;
    if (eta < 1.2) { dumpSince = 0; return null; }
    if (!dumpSince) dumpSince = now;
    if (now - dumpSince > 500) return 'НЕТ ЦЕЛЕЙ В РАДИУСЕ ' + Math.round(range);
    return null;
  }

  /* ============================== дискретные действия ============================== */
  function visible(sel) { var el = $(sel); return el && !el.classList.contains('hidden'); }
  function A(kind, label, col, data) { var a = data || {}; a.kind = kind; a.label = label; a.col = col; return a; }

  function decideDiscrete(T, now) {
    var G = T.G, cfg = T.cfg, i;
    if (visible('#ov-start')) { named = false; return A('btn', 'В БОЙ', '#ff9e3d', { el: $('#btn-start') }); }
    if (visible('#ov-bonus')) {
      var btns = Array.prototype.slice.call(document.querySelectorAll('#bonus-grid .bonus'));
      if (btns.length) {
        var prio = PRIO[strategy] || PRIO.combo, pickEl = btns[0];
        for (i = 0; i < prio.length; i++) {
          var f = btns.find(function (b) { return b.getAttribute('data-bonus') === prio[i]; });
          if (f) { pickEl = f; break; }
        }
        return A('btn', 'АПГРЕЙД: ' + pickEl.querySelector('.bn').textContent, '#ffd75e', { el: pickEl });
      }
    }
    if (visible('#ov-over')) {
      var save = $('#btn-save');
      if (!named && save && !save.disabled) {
        named = true;
        var ni = $('#player-name');
        if (ni) { ni.value = 'БОТ-13'; ni.dispatchEvent(new Event('input', { bubbles: true })); }
        return A('btn', 'СОХРАНИТЬ РЕЗУЛЬТАТ', '#9bec3a', { el: save });
      }
      if (opts.restart) {
        if (!againAt) againAt = now + 900;
        if (now >= againAt) { againAt = 0; named = false; return A('btn', 'НОВАЯ СМЕНА', '#43c8ff', { el: $('#btn-again') }); }
      }
      return null;
    }
    againAt = 0;
    if (!G || T.state !== 'play' || G.phase !== 'combat') return null;

    var p = shieldPressure(T, now);
    var sd = shieldDecision(T, now, p);
    var sb = $('#btn-shield');
    if (sd.want !== G.shield && sb && !sb.disabled) {
      if (sd.want) return A('shield', 'ЩИТ ↑ ' + sd.reason, '#7fe9ff', { ang: sd.ang, on: true });
      return A('shield', 'ЩИТ ↓ ' + (sd.reason || 'ЭКОНОМИЯ'), '#93a3c4', { on: false });
    }
    if (G.shield && p.red && p.redEta <= 2.6 && angDiff(G.aim, sd.ang) > .1)
      return A('aim', 'НАВОДКА НА ЗАЛП', '#ff2d4f', { ang: sd.ang });

    if (G.latched.length) {
      var lp = latchedPos(G.latched[0], T);
      return A('tap', 'СРЫВАЮ КЛЕЩА +КОМБО', '#9bec3a', { x: lp.x, y: lp.y, farm: true, restore: G.shield ? sd.ang : null });
    }
    var b = G.boss;
    if (b && !b.dying && (b.weak > 0 || b.exposeT > 0 || b.beam) && tappable(T, b))
      return A('tap', b.beam ? 'ПРЕРЫВАЮ ЛУЧ +КОМБО' : 'БЬЮ ЯДРО +КОМБО', '#ffd75e', { obj: b, farm: true, restore: G.shield ? sd.ang : null });

    var bestShot = null, bestEta = 99;
    for (i = 0; i < G.eshots.length; i++) {
      var s = G.eshots[i], se = etaShot(T, s);
      if (se < bestEta && se < (opts.farm ? 3.2 : 1.7) && tappable(T, s)) { bestEta = se; bestShot = s; }
    }
    if (bestShot) return A('tap', 'СБИВАЮ ВЫСТРЕЛ +КОМБО', '#9bec3a', { obj: bestShot, farm: true, restore: G.shield ? sd.ang : null });

    for (i = 0; i < G.mines.length; i++) {
      var mn = G.mines[i];
      if (tappable(T, mn) && Math.hypot(mn.x - T.CX, mn.y - T.CY) < (opts.farm ? 300 : 220))
        return A('tap', 'СНИМАЮ МИНУ +КОМБО', '#ff9e3d', { obj: mn, farm: true, restore: G.shield ? sd.ang : null });
    }
    if (opts.crates && G.crates.length) {
      var bc = null, ba = 1e9;
      for (i = 0; i < G.crates.length; i++) { var c = G.crates[i]; if (c.age < ba && tappable(T, c)) { ba = c.age; bc = c; } }
      if (bc && ba < 3.6) return A('tap', 'ХВАТАЮ ЯЩИК +' + Math.max(10, Math.round(60 - ba * 10)), '#ffd75e', { obj: bc, restore: G.shield ? sd.ang : null });
    }
    for (i = 0; i < G.enemies.length; i++) {
      var ge = G.enemies[i];
      if (ge.golden && tappable(T, ge)) return A('tap', 'ЛОВЛЮ ЗОЛОТО +КОМБО', '#ffd75e', { obj: ge, farm: true, restore: G.shield ? sd.ang : null });
    }
    if (G.shield) return null;

    var dr = dumpReason(T, now), db = $('#btn-dump');
    if (dr && db && !db.disabled) { dumpSince = 0; return A('btn', 'СБРОС: ' + dr, '#ffb020', { el: db }); }

    var reserve = energyReserve(T);
    var novaR = cfg.alt.nova.radius * T.Z, near = 0;
    for (i = 0; i < G.enemies.length; i++) {
      var e2 = G.enemies[i];
      if (e2.st !== 'burrow' && e2.kind !== 'over' && Math.hypot(e2.x - T.CX, e2.y - T.CY) < novaR + e2.r) near++;
    }
    var nb = $('#btn-nova');
    if (opts.nova && near >= 4 && G.novaCd <= 0 && G.energy >= T.altCost.nova + reserve + 4 && nb && !nb.disabled)
      return A('nova', 'НОВА ×' + near + ' · БЕЗ ПРОМАХА', '#b06bff', { el: nb });

    var lb = $('#btn-lance');
    if (opts.lance && b && !b.dying && inside(T, b.x, b.y, 4) && G.altCd <= 0 &&
        G.energy >= T.altCost.lance + reserve + (strategy === 'aggressive' ? 2 : 10) && lb && !lb.disabled)
      return A('lance', 'КОПЬЁ · БЕЗ ПРОМАХА', '#ff9e3d', { obj: b, el: lb });

    return null;
  }

  /* ============================== триггер ============================== */
  function releaseTrigger(reason) {
    if (!trigger.down) return;
    var r = rect();
    pressUp(clamp(cur.x - r.left, 4, r.width - 4), clamp(cur.y - r.top, 4, r.height - 4));
    trigger.down = false; trigger.obj = null;
    cursor.classList.remove('hold');
    if (reason) triggerText = reason;
  }
  function controlTrigger(T, now) {
    var G = T.G;
    if (!running || !opts.hold || busy || now < nextAct || G.shield || T.state !== 'play' || G.phase !== 'combat' || now < missPauseUntil) {
      releaseTrigger(G.shield ? 'щит глушит ствол' : 'триггер отпущен');
      return;
    }
    var pick = pickTarget(T, now);
    mark.cands = pick.list.slice(0, 7);
    if (!pick.list.length) {
      releaseTrigger('нет надёжной цели · берегу комбо');
      targetInfo = 'порог точности ' + Math.round(minConfidence(T) * 100) + '% · жду выгодную цель';
      sticky = null;
      return;
    }
    var c = pick.list[0];
    if (trigger.down && trigger.obj && trigger.obj !== c.obj && now - trigger.since < 260) {
      var still = null;
      for (var i = 0; i < pick.list.length; i++) if (pick.list[i].obj === trigger.obj) { still = pick.list[i]; break; }
      if (still) c = still;
    }
    if (trigger.down && trigger.obj === c.obj && now - trigger.since > HOLD_MAX) { releaseTrigger('смена цели'); }
    if (trigger.down && trigger.obj === c.obj && c.plan.hpLeft <= 0) { releaseTrigger('урон уже в полёте'); return; }

    var ang = Math.atan2(c.lead.y - T.CY, c.lead.x - T.CX);
    var pref = Math.hypot(c.lead.x - T.CX, c.lead.y - T.CY);
    if (!trigger.down || trigger.obj !== c.obj) {
      var fp = firePointFor(T, ang, pref);
      if (!fp) { releaseTrigger('нет чистой линии'); return; }
      releaseTrigger();
      pressDown(fp.x, fp.y);
      trigger.down = true; trigger.obj = c.obj; trigger.since = now; trigger.lastAdjust = now;
      trigger.volleysAtStart = G.vseq || 0;
      cursor.classList.add('hold');
      cur.x = rect().left + fp.x; cur.y = rect().top + fp.y;
      lastAttackAt = now;
      counts.act++;
      repNote('ЗАЖАЛ ' + String(c.kind).toUpperCase(), T);
      log('ЗАЖАЛ ' + String(c.kind).toUpperCase() + ' ×' + c.plan.shots, '#ff9e3d');
    } else if (now - trigger.lastAdjust > 32) {
      var lp = clampField(T, c.lead.x, c.lead.y);
      moveMouse(lp.x, lp.y);
      trigger.lastAdjust = now;
      cur.x = rect().left + lp.x; cur.y = rect().top + lp.y;
      lastAttackAt = now;
    }
    confSum += c.conf; confN++;
    sticky = { obj: c.obj };
    mark.target = c.obj; mark.lead = c.lead; mark.ring = c.obj.r || 12;
    mark.resFrac = clamp(c.plan.reserved / Math.max(1, c.hp), 0, 1);
    var nm = c.kind === 'over' ? 'ОВЕРЛОРД' : c.kind === 'boss' ? 'БОСС' : c.kind === 'shot' ? 'ВЫСТРЕЛ' :
      c.kind === 'guard' ? 'СТРАЖ' : c.kind === 'crystal' ? 'КРИСТАЛЛ' : c.kind === 'egg' ? 'КЛАДКА' :
      c.kind === 'mine' ? 'МИНА' : String(c.obj.kind || '').toUpperCase();
    targetInfo = nm + ' · HP ' + c.plan.hpLeft + '/' + c.hp + ' · УРОН ' + c.plan.perVolley + ' → ' + c.plan.shots +
      ' ВЫСТР. · ' + Math.round(c.conf * 100) + '%';
    triggerText = 'УДЕРЖАНИЕ · ' + nm + ' · резерв ' + Math.round(c.plan.reserved);
    goal = 'ОГОНЬ ' + nm + ' ×' + c.plan.shots;
  }

  /* ============================== исполнение дискретных ============================== */
  function execute(a, T) {
    if (!a) return;
    if (a.kind === 'btn' && !a.el) return;
    releaseTrigger('действие');
    counts.act++;
    if (a.farm) counts.farm++;
    if (a.kind === 'lance') { counts.lance++; lastAttackAt = performance.now(); }
    if (a.kind === 'nova') { counts.nova++; lastAttackAt = performance.now(); }
    if (a.kind === 'shield') { shieldCtl.changedAt = performance.now(); if (a.on) shieldCtl.upSince = performance.now(); }
    goal = a.label;
    repNote(a.label, T);
    cursor.style.setProperty('--bcc', a.col);
    cursorLabel.textContent = a.label.length > 28 ? a.label.slice(0, 27) + '…' : a.label;
    cursorLabel.style.setProperty('--bcc', a.col);
    var rr = rect(), tx, ty;
    if (a.kind === 'btn' || a.kind === 'nova') { var bc = btnCenter(a.el); tx = bc.x; ty = bc.y; }
    else if (a.kind === 'shield' && !a.on) { var sb = $('#btn-shield'); var c2 = sb ? btnCenter(sb) : { x: cur.x, y: cur.y }; tx = c2.x; ty = c2.y; }
    else if (a.kind === 'aim' || (a.kind === 'shield' && a.on)) { var pa = safePoint(T, a.ang, T.SR + 46); tx = rr.left + pa.x; ty = rr.top + pa.y; }
    else {
      var ox = a.obj ? a.obj.x : a.x, oy = a.obj ? a.obj.y : a.y;
      tx = rr.left + clamp(ox, 6, rr.width - 6); ty = rr.top + clamp(oy, 6, rr.height - 6);
    }
    var dur = Math.max(80, Math.min(200, 800 / aps));
    busy = true;
    anim = {
      fx: cur.x, fy: cur.y, tx: tx, ty: ty, t0: performance.now(), dur: dur,
      lock: aimLock !== null && a.kind !== 'aim' && a.kind !== 'shield',
      done: function () {
        var TT = telem() || T, r2 = rect();
        ripple(tx, ty, a.col);
        try {
          if (a.kind === 'btn' || a.kind === 'nova') physicalClick(a.el);
          else if (a.kind === 'aim') { var p1 = safePoint(TT, a.ang, TT.SR + 46); moveMouse(p1.x, p1.y); }
          else if (a.kind === 'shield') {
            var sb2 = $('#btn-shield');
            if (a.on) { var p2 = safePoint(TT, a.ang, TT.SR + 46); moveMouse(p2.x, p2.y); }
            if (sb2) physicalClick(sb2);
          } else if (a.kind === 'lance') {
            var o = a.obj;
            if (o && o.x !== undefined) { var pl = clampField(TT, o.x, o.y); moveMouse(pl.x, pl.y); if (COARSE) physicalTap(pl.x, pl.y); }
            physicalClick(a.el);
          } else {
            if (a.obj && a.obj.x === undefined) { busy = false; nextAct = performance.now() + 50; return; }
            var px = a.obj ? a.obj.x : a.x, py = a.obj ? a.obj.y : a.y;
            physicalTap(clamp(px, 6, r2.width - 6), clamp(py, 6, r2.height - 6));
            if (a.restore !== null && a.restore !== undefined) { var rp = safePoint(TT, a.restore, TT.SR + 46); moveMouse(rp.x, rp.y); }
          }
        } catch (err) { console.warn('[БОТ-13] действие не выполнено:', err); }
        log(a.label, a.col);
        busy = false;
        nextAct = performance.now() + 1000 / aps;
      }
    };
  }

  /* ============================== визуализация ============================== */
  function drawViz(T) {
    var show = running && T && T.G && T.state === 'play';
    if (!show) {
      for (var k in Vz) if (Vz[k] && Vz[k].setAttribute) Vz[k].setAttribute('opacity', '0');
      for (var m0 = 0; m0 < markPool.length; m0++) markPool[m0].g.setAttribute('opacity', '0');
      return;
    }
    var r = rect(), G = T.G, sx = r.width / Math.max(1, T.W);
    var bc = { x: r.left + T.CX, y: r.top + T.CY };
    Vz.aim.setAttribute('x1', bc.x); Vz.aim.setAttribute('y1', bc.y);
    Vz.aim.setAttribute('x2', cur.x); Vz.aim.setAttribute('y2', cur.y);
    Vz.aim.setAttribute('stroke', G.shield ? '#7fe9ff' : (trigger.down ? '#ff9e3d' : '#ffd75e'));
    Vz.aim.setAttribute('opacity', trigger.down ? '.5' : '.28');
    if (mark.arc != null && (G.shield || aimLock !== null)) {
      var half = T.shieldHalf, rad = (T.SR + 6) * sx, a0 = mark.arc - half, a1 = mark.arc + half;
      Vz.arc.setAttribute('d', 'M' + (bc.x + Math.cos(a0) * rad) + ' ' + (bc.y + Math.sin(a0) * rad) +
        ' A' + rad + ' ' + rad + ' 0 0 1 ' + (bc.x + Math.cos(a1) * rad) + ' ' + (bc.y + Math.sin(a1) * rad));
      Vz.arc.setAttribute('stroke', mark.urgent ? '#ff2d4f' : '#7fe9ff');
      Vz.arc.setAttribute('stroke-dasharray', G.shield ? '' : '7 6');
      Vz.arc.setAttribute('opacity', G.shield ? '.75' : '.4');
    } else Vz.arc.setAttribute('opacity', '0');

    if (mark.target && mark.lead && !G.shield) {
      var t = { x: r.left + mark.target.x, y: r.top + mark.target.y };
      var l = { x: r.left + mark.lead.x, y: r.top + mark.lead.y };
      var rr2 = Math.max(9, mark.ring * sx + 5);
      Vz.ring.setAttribute('cx', t.x); Vz.ring.setAttribute('cy', t.y); Vz.ring.setAttribute('r', rr2);
      Vz.ring.setAttribute('opacity', '.5');
      if (mark.resFrac > .02) {
        var a0r = -Math.PI / 2, a1r = a0r + TAU * mark.resFrac;
        var large = mark.resFrac > .5 ? 1 : 0;
        Vz.res.setAttribute('d', 'M' + (t.x + Math.cos(a0r) * (rr2 + 4)) + ' ' + (t.y + Math.sin(a0r) * (rr2 + 4)) +
          ' A' + (rr2 + 4) + ' ' + (rr2 + 4) + ' 0 ' + large + ' 1 ' + (t.x + Math.cos(a1r) * (rr2 + 4)) + ' ' + (t.y + Math.sin(a1r) * (rr2 + 4)));
        Vz.res.setAttribute('opacity', '.85');
      } else Vz.res.setAttribute('opacity', '0');
      Vz.lead.setAttribute('cx', l.x); Vz.lead.setAttribute('cy', l.y); Vz.lead.setAttribute('r', 7); Vz.lead.setAttribute('opacity', '.9');
      Vz.cross.setAttribute('d', 'M' + (l.x - 11) + ' ' + l.y + 'H' + (l.x - 3) + 'M' + (l.x + 3) + ' ' + l.y + 'H' + (l.x + 11) +
        'M' + l.x + ' ' + (l.y - 11) + 'V' + (l.y - 3) + 'M' + l.x + ' ' + (l.y + 3) + 'V' + (l.y + 11));
      Vz.cross.setAttribute('opacity', '.9');
      Vz.link.setAttribute('x1', t.x); Vz.link.setAttribute('y1', t.y);
      Vz.link.setAttribute('x2', l.x); Vz.link.setAttribute('y2', l.y);
      Vz.link.setAttribute('opacity', Math.hypot(l.x - t.x, l.y - t.y) > 6 ? '.7' : '0');
    } else {
      Vz.ring.setAttribute('opacity', '0'); Vz.res.setAttribute('opacity', '0');
      Vz.lead.setAttribute('opacity', '0'); Vz.cross.setAttribute('opacity', '0'); Vz.link.setAttribute('opacity', '0');
    }
    var list = opts.viz ? mark.cands : [];
    for (var i = 0; i < markPool.length; i++) {
      var m = markPool[i], c = list[i];
      if (!c || !c.obj || c.obj.x === undefined) { m.g.setAttribute('opacity', '0'); continue; }
      var x = r.left + c.obj.x, y = r.top + c.obj.y, rad2 = Math.max(10, (c.obj.r || 10) * sx + 6);
      var col = c.plan.shots === 1 ? '#9bec3a' : c.plan.shots <= 3 ? '#ffd75e' : '#ff8095';
      m.c.setAttribute('cx', x); m.c.setAttribute('cy', y); m.c.setAttribute('r', rad2); m.c.setAttribute('stroke', col);
      m.t.setAttribute('x', x); m.t.setAttribute('y', y - rad2 - 4); m.t.setAttribute('fill', col);
      m.t.textContent = c.plan.shots + (c.kind === 'over' ? '★' : '');
      m.g.setAttribute('opacity', i === 0 ? '.95' : '.5');
    }
  }

  /* ============================== наблюдение ============================== */
  function snapshot(T) {
    var G = T.G, s = { shots: [], mines: 0, contacts: [], latch: G.latched.length, boss: false, red: 0, beam: false }, i;
    for (i = 0; i < G.eshots.length; i++) {
      var sh = G.eshots[i];
      if (Math.hypot(sh.x - T.CX, sh.y - T.CY) < T.SR + 80) s.shots.push({ kind: sh.kind, dmg: sh.dmg });
    }
    for (i = 0; i < G.mines.length; i++) if (Math.hypot(G.mines[i].x - T.CX, G.mines[i].y - T.CY) < T.SR + 60) s.mines++;
    for (i = 0; i < G.enemies.length; i++) {
      var e = G.enemies[i]; if (e.st === 'burrow' || !e.dmg) continue;
      if (Math.hypot(e.x - T.CX, e.y - T.CY) - e.r < T.BR + 26) s.contacts.push({ kind: e.kind, dmg: e.dmg });
    }
    if (G.boss && !G.boss.dying) {
      if (Math.hypot(G.boss.x - T.CX, G.boss.y - T.CY) - G.boss.r < T.BR + 26) s.boss = true;
      if (G.boss.beam) s.beam = true;
    }
    for (i = 0; i < G.reds.length; i++) if (etaRed(T, G.reds[i]) < .5) s.red++;
    for (i = 0; i < G.beams.length; i++) s.beam = true;
    return s;
  }
  function attribute(T, dmg, snap) {
    var cfg = T.cfg;
    if (!snap) return 'НЕОПОЗНАНО (' + dmg + ')';
    if (snap.red > 0 && dmg >= cfg.red.dmg) return 'КРАСНЫЙ ЗАЛП';
    if (snap.beam && (dmg === cfg.boss.types.cruiser.beamDmg || dmg === cfg.boss.types.omega.beamDmg)) return 'ЛУЧ';
    var i;
    for (i = 0; i < snap.shots.length; i++) if (snap.shots[i].dmg === dmg) return 'ВЫСТРЕЛ ' + String(snap.shots[i].kind).toUpperCase();
    if (snap.mines && dmg === cfg.boss.types.cruiser.mineDmg) return 'МИНА';
    if (snap.latch > 0 && dmg === cfg.clinger.drain) return 'КЛЕЩ';
    for (i = 0; i < snap.contacts.length; i++) if (snap.contacts[i].dmg === dmg) return 'ТАРАН ' + String(snap.contacts[i].kind).toUpperCase();
    if (snap.boss && dmg === cfg.boss.contactDmg) return 'КОНТАКТ БОССА';
    return 'НЕОПОЗНАНО (' + dmg + ')';
  }
  function watch(T, now, dt) {
    if (!T || !T.G) { prev = null; return; }
    var G = T.G;
    if (G.combo > maxCombo) maxCombo = G.combo;
    if (G.shield) shieldCtl.uptime += dt;
    if (prev) {
      var dHp = prev.hp - G.hp, dKills = G.kills - prev.kills, dV = (G.vseq || 0) - (prev.vseq || 0), dScore = G.score - prev.score;
      if (dV > 0) counts.volleys += dV;
      if (dKills > 0) { counts.kills += dKills; discipline = Math.max(0, discipline - .035 * dKills); }
      var halved = prev.combo > 1 && G.combo === Math.floor(prev.combo / 2);
      var broke = prev.combo > 0 && G.combo === 0;
      if (halved || (broke && dHp === 0)) {
        counts.miss++; counts.breaks += broke ? 1 : 0;
        discipline = Math.min(1, discipline + .14);
        missPauseUntil = now + 260;
        releaseTrigger('промах · пересчёт');
        missLog.push({ t: +G.t.toFixed(1), combo: prev.combo + '→' + G.combo, wave: G.wave, discipline: +discipline.toFixed(2), last: repBuf.length ? repBuf[repBuf.length - 1].a : '' });
        if (missLog.length > 24) missLog.shift();
      } else if (dScore <= -1 && dHp === 0 && dV > 0) {
        counts.miss++; discipline = Math.min(1, discipline + .1); missPauseUntil = now + 200;
      }
      if (dHp > 0) {
        var src = attribute(T, dHp, prev.snap);
        dmgBySource[src] = (dmgBySource[src] || 0) + dHp;
        dmgLog.push({ t: +G.t.toFixed(1), dmg: dHp, wave: G.wave, hpLeft: G.hp, source: src, shield: prev.shield ? 1 : 0 });
        if (dmgLog.length > 30) dmgLog.shift();
        discipline = Math.min(1, discipline + .05);
      }
      if (prev.reds > G.reds.length && prev.shield) counts.int += (prev.reds - G.reds.length);
      if (prev.eshots > G.eshots.length && prev.shield) counts.blk += Math.min(4, prev.eshots - G.eshots.length);
    }
    discipline = Math.max(0, discipline - dt * .05);
    prev = { hp: G.hp, kills: G.kills, vseq: G.vseq || 0, combo: G.combo, shield: G.shield, score: G.score,
      energy: G.energy, reds: G.reds.length, eshots: G.eshots.length, snap: snapshot(T) };
  }

  /* ============================== главный цикл ============================== */
  var lastTs = 0;
  function botLoop(now) {
    requestAnimationFrame(botLoop);
    var dt = Math.min(.05, (now - lastTs) / 1000 || 0); lastTs = now;
    var T = telem();

    if (anim) {
      var t = Math.min(1, (now - anim.t0) / anim.dur);
      var e = t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      cur.x = anim.fx + (anim.tx - anim.fx) * e;
      cur.y = anim.fy + (anim.ty - anim.fy) * e;
      if (!anim.lock && now - lastMoveAt > 40 && T && T.G) {
        var r0 = rect(), lx = cur.x - r0.left, ly = cur.y - r0.top;
        if (inside(T, lx, ly, 4) && Math.hypot(lx - T.CX, ly - T.CY) > T.BR * 1.25) { moveMouse(lx, ly); lastMoveAt = now; }
      }
      if (t >= 1) { var d = anim.done; anim = null; d(); }
    } else if (running && T && T.G && aimLock !== null && !trigger.down && angDiff(T.G.aim, aimLock) > .05) {
      var p = safePoint(T, aimLock, T.SR + 46), rr = rect();
      cur.x += (rr.left + p.x - cur.x) * .34; cur.y += (rr.top + p.y - cur.y) * .34;
      if (now - lastMoveAt > 30) { moveMouse(cur.x - rr.left, cur.y - rr.top); lastMoveAt = now; }
    }
    cursor.style.transform = 'translate(' + cur.x + 'px,' + cur.y + 'px)';
    cursor.style.opacity = running ? '1' : '0';

    if (T && T.G) {
      var G = T.G, m = 1, tiers = T.cfg.combo.tiers;
      for (var i = 0; i < tiers.length; i++) if (G.combo >= tiers[i].at) m = tiers[i].mul;
      $('#bs-mode').textContent = T.state === 'play' ? (G.bossWave ? 'БОСС' : 'БОЙ') : (T.state === 'over' ? 'ИТОГ' : T.state.toUpperCase());
      $('#bs-wave').textContent = G.wave;
      $('#bs-score').textContent = G.score;
      $('#bs-energy').textContent = Math.round(G.energy);
      $('#bs-combo').textContent = '×' + m + ' (' + G.combo + ')';
      $('#bs-shield').textContent = G.shield ? Math.round(T.shieldHalf * 2 * 180 / Math.PI) + '°' : 'ВЫКЛ';
      var hasTargets = G.enemies.length > 0 || (G.boss && !G.boss.dying) || G.eggs.length > 0 || G.mines.length > 0;
      forceFire = hasTargets && (now - lastAttackAt > IDLE_MS);
      if (forceFire && running) counts.watchdog++;
    } else {
      ['#bs-mode', '#bs-wave', '#bs-score', '#bs-energy', '#bs-combo', '#bs-shield'].forEach(function (s) { var el = $(s); if (el) el.textContent = '—'; });
      forceFire = false;
    }
    var trg = $('#bot-trigger');
    if (trg) { trg.classList.toggle('hold', trigger.down); trg.classList.toggle('safe', !trigger.down && running); }
    $('#bt-text').textContent = running ? triggerText : 'триггер отпущен';
    $('#bot-target').textContent = running ? targetInfo : 'цель не выбрана';
    $('#bs-vol').textContent = counts.volleys;
    $('#bs-kpv').textContent = counts.volleys ? (counts.kills / counts.volleys).toFixed(2) : '0';
    $('#bs-miss').textContent = counts.miss;
    $('#bs-save').textContent = counts.save;
    $('#bs-mx').textContent = maxCombo;
    $('#bs-farm').textContent = counts.farm;

    drawViz(T);
    watch(T, now, dt);

    if (T && T.state === 'over' && lastState === 'play') { releaseTrigger('итог'); compileReport(!!(T.G && T.G.victory), T); sticky = null; }
    if (T) lastState = T.state;
    if (!running) releaseTrigger();

    if (!running || busy || now < nextAct) { if (running && T && T.G) controlTrigger(T, now); return; }
    mark.target = null; mark.lead = null; mark.resFrac = 0; mark.cands = [];
    var a = null;
    if (!T || !T.G) {
      releaseTrigger();
      if (visible('#ov-start')) a = A('btn', 'В БОЙ', '#ff9e3d', { el: $('#btn-start') });
      else if (visible('#ov-bonus')) { var fb = document.querySelector('#bonus-grid .bonus'); a = fb ? A('btn', 'АПГРЕЙД', '#ffd75e', { el: fb }) : null; }
      else if (visible('#ov-over')) {
        var sv = $('#btn-save');
        if (!named && sv && !sv.disabled) {
          named = true; var ni2 = $('#player-name');
          if (ni2) { ni2.value = 'БОТ-13'; ni2.dispatchEvent(new Event('input', { bubbles: true })); }
          a = A('btn', 'СОХРАНИТЬ', '#9bec3a', { el: sv });
        } else if (opts.restart) {
          if (!againAt) againAt = now + 900;
          if (now >= againAt) { againAt = 0; named = false; a = A('btn', 'РЕСТАРТ', '#43c8ff', { el: $('#btn-again') }); }
        }
      } else {
        blindTick++;
        var r = rect();
        if (blindTick % 26 === 0) { var sb0 = $('#btn-shield'); if (sb0 && !sb0.disabled) a = A('btn', 'ЩИТ (вслепую)', '#7fe9ff', { el: sb0 }); }
        if (!a) {
          var ang = Math.random() * TAU, rad = 90 + Math.random() * 130;
          a = A('tap', 'ОГОНЬ (вслепую)', '#93a3c4', {
            x: clamp(r.width / 2 + Math.cos(ang) * rad, 8, r.width - 8),
            y: clamp(r.height / 2 + Math.sin(ang) * rad, 8, r.height - 8)
          });
        }
      }
    } else {
      a = decideDiscrete(T, now);
      if (!a) { controlTrigger(T, now); nextAct = now + 60; }
    }
    if (a) execute(a, T || { W: rect().width, H: rect().height, CX: rect().width / 2, CY: rect().height / 2, BR: 28, SR: 42, Z: .8, G: null });
  }
  requestAnimationFrame(botLoop);

  /* ============================== управление ============================== */
  $('#bot-head').addEventListener('click', function () { panel.classList.toggle('closed'); });
  $('#bot-power').addEventListener('click', function () {
    running = !running;
    panel.classList.toggle('on', running);
    this.textContent = running ? '⏹ Остановить бота' : '▶ Запустить бота';
    log(running ? 'Автопилот включён · ' + strategy : 'Автопилот выключен', running ? '#9bec3a' : '#ff4d61');
    if (running) {
      counts = { act: 0, volleys: 0, kills: 0, miss: 0, save: 0, farm: 0, int: 0, blk: 0, lance: 0, nova: 0, watchdog: 0, breaks: 0 };
      maxCombo = 0; named = false; againAt = 0; dumpSince = 0; sticky = null; forceFire = false;
      discipline = 0; confSum = 0; confN = 0; missPauseUntil = 0;
      repBuf.length = 0; dmgLog.length = 0; missLog.length = 0; dmgBySource = {}; prev = null;
      shieldCtl = { changedAt: 0, upSince: 0, uptime: 0 };
      lastAttackAt = performance.now();
    } else releaseTrigger('бот остановлен');
  });
  $('#bot-acc').addEventListener('input', function () { accBase = +this.value / 100; $('#bot-accval').textContent = this.value + '%'; });
  $('#bot-lead').addEventListener('input', function () { leadK = +this.value / 100; $('#bot-leadval').textContent = this.value + '%'; });
  $('#bot-speed').addEventListener('input', function () { aps = +this.value; $('#bot-aps').textContent = aps + ' д/с'; });
  $('#bot-strategy').addEventListener('change', function () { strategy = this.value; log('Тактика: ' + this.options[this.selectedIndex].text, '#b06bff'); });
  document.querySelectorAll('.bot-tg').forEach(function (tg) {
    tg.addEventListener('click', function () {
      var k = tg.getAttribute('data-tg');
      opts[k] = !opts[k]; tg.classList.toggle('on', opts[k]);
      if (k === 'hold' && !opts.hold) releaseTrigger('удержание выключено');
      log((opts[k] ? 'Вкл: ' : 'Выкл: ') + tg.textContent.trim(), '#43c8ff');
    });
  });
  $('#bot-clear').addEventListener('click', function () { logEl.innerHTML = ''; });
  $('#bot-report').addEventListener('click', function () {
    var all = [];
    try { all = JSON.parse(localStorage.getItem('bunker13.bot.reports') || '[]'); } catch (e) {}
    if (!all.length) { log('Отчётов пока нет', '#ffb020'); return; }
    downloadJSON(all[all.length - 1], 'bot13-report-' + Date.now() + '.json');
    log('Выгружен отчёт (' + all.length + ' в архиве)', '#7fe9ff');
  });
  document.addEventListener('visibilitychange', function () { if (document.hidden) releaseTrigger('вкладка скрыта'); });
  window.addEventListener('blur', function () { releaseTrigger('окно неактивно'); });

  if (!window.BunkerTelemetry) {
    var w = $('#bot-warn');
    w.style.display = 'block';
    w.innerHTML = '⚠ Телеметрия игры не найдена — бот играет вслепую.<br>Добавьте блок <b>window.BunkerTelemetry</b> в конец bunker-game.js: резерв урона, упреждение и комбо-фарм работают только с ней.';
  }
  if (COARSE) panel.classList.add('closed');

  window.BunkerBot = {
    version: BUILD,
    start: function () { if (!running) $('#bot-power').click(); },
    stop: function () { if (running) $('#bot-power').click(); },
    setAccuracy: function (v) { var el = $('#bot-acc'); el.value = Math.round(v * 100); el.dispatchEvent(new Event('input')); },
    setLead: function (v) { var el = $('#bot-lead'); el.value = Math.round(v * 100); el.dispatchEvent(new Event('input')); },
    setTapRate: function (v) { var el = $('#bot-speed'); el.value = v; el.dispatchEvent(new Event('input')); },
    reports: function () { try { return JSON.parse(localStorage.getItem('bunker13.bot.reports') || '[]'); } catch (e) { return []; } },
    downloadLastReport: function () { var a = window.BunkerBot.reports(); if (a.length) downloadJSON(a[a.length - 1], 'bot13-report-' + Date.now() + '.json'); }
  };
  log('БОТ-13 v' + BUILD + ': удержание триггера, резерв урона, комбо-фарм.', '#7fe9ff');
})();