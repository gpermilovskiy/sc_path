/* bunker-game.js · сборка 6.1 · фиксированный мир, выбор бункера, быстрые залпы, мини-залпы боссов */
(function () {
  'use strict';
  var BUILD = '6.1', $ = function (s) { return document.querySelector(s); };
  var cv = $('#cv'), ctx = cv && cv.getContext('2d'), stage = $('#stage'), frame = $('#frame');
  if (!cv || !ctx) return;
  function setText(s, v) { var e = $(s); if (e && e.textContent !== String(v)) e.textContent = v; }
  function setWidth(s, v) { var e = $(s); if (e) e.style.width = Math.max(0, Math.min(100, v)) + '%'; }
  function fatal(t, h) { var o = $('#ov-fatal'); if (!o) return; o.classList.remove('hidden'); setText('#fatal-title', t); var b = $('#fatal-body'); if (b) b.innerHTML = h; }
  var CFG = window.BUNKER_CONFIG;
  if (!CFG || !CFG.world || !CFG.bunkers || !CFG.boss || !CFG.red || !CFG.red.mini || !CFG.perks || !CFG.marine || !CFG.barrier) {
    fatal('Конфиг не согласован', 'Нужен <b>bunker-config.js</b> сборки 6.1 рядом с игрой.'); return;
  }
  var META = window.BunkerMeta || null, BM = window.BunkerMusic || null;
  var LB = window.BunkerLeaderboard || { best: function () { return 0; }, add: function () {}, submit: function () { return Promise.resolve({ ok: false, error: 'local' }); },
    top: function () { return []; }, mine: function () { return []; }, fetchTop: function () { return Promise.reject({ code: 'local' }); },
    flush: function () { return Promise.resolve(0); }, configured: function () { return false; }, name: function () { return ''; }, setName: function () {},
    device: function () { return 'local'; }, exportJson: function () {}, queueLen: function () { return 0; }, pollSec: 45 };

  /* ---------- мир и вывод ---------- */
  var TAU = 6.2832, Z = CFG.view.zoom, PAD = CFG.view.tapPad;
  var W = CFG.world.w, H = CFG.world.h, CX = W / 2, CY = H / 2, BR = CFG.bunker.r;
  var view = { scale: 1, ox: 0, oy: 0, dpr: 1 };
  var COARSE = !!(window.matchMedia && window.matchMedia('(pointer:coarse)').matches);
  var state = 'menu', G = null, pointers = {}, chosen = null;
  var bg = null, bgTier = 0, feat = null, dust = [], steam = [], steamT = 0, hints = [];
  var tap = { t: 0, x: 0, y: 0, down: 0, held: 0 };
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function cl(v, a, b) { return v < a ? a : v > b ? b : v; }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function shuf(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function wrap(d) { while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return d; }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function lcg(s) { var x = s >>> 0; return function () { x = (x * 1664525 + 1013904223) >>> 0; return x / 4294967296; }; }
  function seg(px, py, x1, y1, x2, y2) { var dx = x2 - x1, dy = y2 - y1, l = dx * dx + dy * dy; if (l < 1e-6) return Math.hypot(px - x1, py - y1); var t = cl(((px - x1) * dx + (py - y1) * dy) / l, 0, 1); return Math.hypot(px - (x1 + dx * t), py - (y1 + dy * t)); }
  var toastT = null;
  function toast(m) { var t = $('#toast'); if (!t) return; t.textContent = m; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove('show'); }, 2600); }
  function resize() { var r = cv.getBoundingClientRect(); if (r.width < 4) return;
    view.dpr = Math.min(window.devicePixelRatio || 1, COARSE ? 1.5 : 2);
    cv.width = Math.round(r.width * view.dpr); cv.height = Math.round(r.height * view.dpr);
    view.scale = Math.min(r.width / W, r.height / H); view.ox = (r.width - W * view.scale) / 2; view.oy = (r.height - H * view.scale) / 2; buildBg(); }
  function applyView() { var s = view.dpr * view.scale; ctx.setTransform(s, 0, 0, s, view.dpr * view.ox, view.dpr * view.oy); }
  function toWorld(cx, cy) { var r = cv.getBoundingClientRect(); return { x: (cx - r.left - view.ox) / view.scale, y: (cy - r.top - view.oy) / view.scale }; }
  function toClient(x, y) { var r = cv.getBoundingClientRect(); return { x: r.left + view.ox + x * view.scale, y: r.top + view.oy + y * view.scale }; }
  window.addEventListener('resize', resize);
  function ell(x, y, rx, ry, rot) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot || 0, 0, TAU); ctx.fill(); }
  function dot(x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
  function ln(x1, y1, x2, y2) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
  function circ(x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke(); }

  /* ---------- звук ---------- */
  var AC = null, master = null, muted = false;
  try { muted = localStorage.getItem('bunker13.mute') === '1'; } catch (e) {}
  function ac() { if (AC) return AC; try { AC = new (window.AudioContext || window.webkitAudioContext)(); master = AC.createGain(); master.gain.value = muted ? 0 : CFG.audio.master; master.connect(AC.destination); } catch (e) {} return AC; }
  function unlock() { var a = ac(); if (a && a.state === 'suspended') a.resume().catch(function () {}); }
  function tn(f0, f1, d, ty, v) { var a = ac(); if (!a || muted) return; var o = a.createOscillator(), g = a.createGain(); o.type = ty || 'square';
    o.frequency.setValueAtTime(f0, a.currentTime); o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), a.currentTime + d);
    g.gain.setValueAtTime(v || .14, a.currentTime); g.gain.exponentialRampToValueAtTime(.001, a.currentTime + d);
    o.connect(g); g.connect(master); o.start(); o.stop(a.currentTime + d + .02); }
  function nz(d, v, fc, ty) { var a = ac(); if (!a || muted) return; var n = a.createBufferSource(), b = a.createBuffer(1, Math.max(1, a.sampleRate * d), a.sampleRate), ch = b.getChannelData(0);
    for (var i = 0; i < ch.length; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / ch.length);
    n.buffer = b; var f = a.createBiquadFilter(); f.type = ty || 'lowpass'; f.frequency.value = fc || 900; var g = a.createGain(); g.gain.value = v || .18;
    n.connect(f); f.connect(g); g.connect(master); n.start(); }
  function seq(fs, d, ty, v, st) { fs.forEach(function (f, i) { setTimeout(function () { tn(f, f, d, ty, v); }, i * (st || 90)); }); }
  var S = { shoot: function () { tn(300, 90, .07, 'square', .07); nz(.04, .05, 2600); }, mshot: function () { tn(430, 160, .05, 'square', .05); },
    buck: function () { nz(.13, .15, 1800); tn(240, 70, .1, 'square', .08); }, rocket: function () { tn(180, 520, .22, 'sawtooth', .1); nz(.24, .18, 1100); },
    burn: function () { nz(.07, .05, 2400, 'highpass'); }, cyc: function () { nz(.18, .15, 1400); tn(180, 520, .18, 'sawtooth', .08); },
    turret: function () { tn(420, 180, .05, 'square', .04); }, lance: function () { tn(1400, 220, .24, 'sawtooth', .14); nz(.2, .16, 3200, 'highpass'); },
    nova: function () { tn(180, 900, .3, 'sine', .16); nz(.34, .2, 1200); }, echo: function () { tn(300, 700, .22, 'sine', .1); nz(.24, .12, 1400); },
    mortar: function () { tn(160, 60, .24, 'square', .12); nz(.2, .16, 700); }, chain: function () { tn(2200, 600, .18, 'sawtooth', .12); nz(.16, .14, 4000, 'highpass'); },
    call: function () { seq([440, 554, 659], .14, 'square', .1, 80); }, dome: function () { tn(300, 1200, .35, 'sine', .14); nz(.3, .14, 1800, 'highpass'); },
    absorb: function () { tn(1500, 800, .07, 'triangle', .09); nz(.06, .08, 3200, 'highpass'); }, deny: function () { tn(220, 140, .12, 'triangle', .08); },
    redWarn: function () { tn(760, 420, .3, 'square', .11); setTimeout(function () { tn(760, 420, .3, 'square', .1); }, 330); },
    redGo: function () { tn(140, 60, .4, 'sawtooth', .16); nz(.32, .16, 420); }, miniGo: function () { tn(520, 220, .2, 'sawtooth', .1); nz(.16, .1, 900); },
    redHit: function () { tn(600, 300, .06, 'square', .07); }, redDown: function () { nz(.4, .26, 900); tn(300, 80, .35, 'sawtooth', .18); },
    redBoom: function () { nz(.6, .34, 320); tn(90, 32, .6, 'sawtooth', .26); }, hit: function () { tn(500, 260, .05, 'square', .06); },
    crit: function () { tn(900, 420, .07, 'square', .08); }, kill: function () { nz(.12, .16, 1200); tn(220, 60, .12, 'sawtooth', .09); },
    boom: function () { nz(.16, .15, 800); tn(160, 50, .14, 'sawtooth', .08); }, shatter: function () { nz(.2, .18, 3200, 'highpass'); tn(1600, 500, .14, 'triangle', .1); },
    hurt: function () { tn(120, 50, .3, 'sawtooth', .2); nz(.25, .18, 500); }, mhurt: function () { tn(300, 120, .14, 'square', .09); },
    mdown: function () { nz(.2, .18, 700); tn(200, 60, .24, 'sawtooth', .12); }, thorns: function () { tn(700, 200, .18, 'triangle', .1); nz(.16, .12, 2000); },
    power: function () { tn(660, 660, .08, 'square', .1); setTimeout(function () { tn(990, 990, .1, 'square', .1); }, 90); },
    strike: function () { nz(.5, .28, 700); tn(90, 30, .5, 'sawtooth', .22); }, ghit: function () { tn(880, 520, .06, 'square', .07); },
    gbreak: function () { tn(1100, 260, .2, 'sawtooth', .12); nz(.22, .18, 2600); }, gspawn: function () { tn(420, 860, .12, 'triangle', .08); },
    sdown: function () { tn(900, 180, .3, 'sawtooth', .16); nz(.35, .24, 2200); }, bshot: function () { tn(220, 80, .15, 'sawtooth', .09); },
    egg: function () { tn(160, 320, .16, 'sine', .09); }, hatch: function () { nz(.2, .16, 1000); tn(300, 90, .18, 'sawtooth', .09); },
    eggBreak: function () { nz(.14, .14, 1600); tn(520, 160, .12, 'square', .08); }, charge: function () { tn(120, 900, .5, 'sawtooth', .07); },
    beam: function () { nz(.4, .28, 2400); tn(1200, 120, .4, 'sawtooth', .18); }, mine: function () { tn(300, 140, .1, 'square', .06); },
    blink: function () { tn(1000, 300, .12, 'sine', .09); }, phase: function () { tn(400, 1200, .2, 'sine', .07); },
    burrow: function () { nz(.22, .14, 500); tn(180, 70, .2, 'sawtooth', .07); }, spike: function () { tn(700, 200, .1, 'sawtooth', .08); nz(.08, .09, 2200); },
    stasis: function () { tn(1200, 400, .5, 'sine', .12); nz(.4, .09, 900); }, emp: function () { nz(.35, .24, 3000, 'highpass'); tn(1400, 200, .3, 'square', .12); },
    pulsar: function () { seq([520, 780, 1040, 1560], .14, 'sine', .1, 70); }, harvest: function () { seq([700, 900, 1200], .1, 'triangle', .1, 70); },
    tier: function () { seq([440, 554, 659], .2, 'triangle', .12, 120); }, wave: function () { tn(440, 880, .14, 'triangle', .09); },
    clear: function () { seq([523, 659, 784], .12, 'triangle', .11, 110); }, dump: function () { tn(420, 120, .12, 'square', .09); },
    empty: function () { tn(260, 90, .16, 'triangle', .1); }, pen: function () { tn(200, 130, .1, 'triangle', .06); },
    halve: function () { tn(420, 210, .12, 'triangle', .07); }, mile: function () { seq([660, 880, 1100], .12, 'triangle', .11, 80); },
    ach: function () { seq([784, 988, 1175, 1568], .18, 'triangle', .13, 90); }, superTel: function () { tn(200, 1400, .9, 'sawtooth', .09); },
    tap: function () { tn(760, 980, .06, 'triangle', .09); }, rip: function () { nz(.14, .18, 1500); tn(320, 90, .12, 'sawtooth', .1); },
    latch: function () { tn(180, 260, .1, 'sawtooth', .09); }, chainB: function () { seq([660, 880, 1100], .09, 'triangle', .11, 70); },
    weak: function () { tn(1200, 300, .2, 'sawtooth', .14); nz(.2, .18, 2800); }, gold: function () { seq([880, 1100, 1320, 1760], .1, 'triangle', .11, 60); },
    cbreak: function () { tn(300, 120, .16, 'triangle', .08); }, fever: function () { tn(440, 880, .2, 'sawtooth', .11); setTimeout(function () { tn(660, 1320, .2, 'sawtooth', .09); }, 120); },
    cmax: function () { seq([880, 1174, 1568], .18, 'square', .12, 90); }, win: function () { seq([523, 659, 784, 1046], .22, 'triangle', .15, 150); },
    over: function () { seq([330, 262, 196], .2, 'triangle', .14, 175); } };
  function buzz(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {} }

  /* ---------- производные ---------- */
  function bk() { return G ? G.bk : chosen; }
  function pk(id) { return (G && G.perks[id]) || 0; }
  function waveN(w) { return CFG.waves.baseCount + w * CFG.waves.perWave; }
  function spawnI(w) { return Math.max(CFG.waves.intMin, CFG.waves.intBase - w * CFG.waves.intPerWave); }
  function hpB() { return Math.floor((G.wave - 1) / CFG.waves.hpStepEvery) * CFG.waves.hpStep; }
  function bLvl() { return Math.max(1, Math.round(G.wave / CFG.waves.bossEvery)); }
  function bTier(w) { return w >= CFG.boss.tierWaves[1] ? 3 : w >= CFG.boss.tierWaves[0] ? 2 : 1; }
  function mul() { return Math.min(2.2, 1 + G.wave * .06 + (G.bossWave ? .15 : 0)); }
  function stasis() { return G.timed.stasis > 0; }
  function harvest() { return G.timed.harvest > 0; }
  function freeAlt() { return G.timed.pulsar > 0; }
  function msT(k) { var f = CFG.milestones.first, s = CFG.milestones.step; return k * f + s * k * (k - 1) / 2; }
  function maxE() { return bk().energy + 25 * pk('energy'); }
  function regen() { return CFG.energy.regen * (1 + .25 * pk('reactor')); }
  function altCost() { return freeAlt() ? 0 : Math.max(4, Math.round(bk().alt.cost * (1 - .15 * pk('capacitor')))); }
  function domeR() { return CFG.barrier.radius; }
  function gRange() { return G.boost === 'buckshot' ? CFG.boosts.buckshot.range * Z : bk().range; }
  function gSpd() { return (G.boost === 'mjolnir' ? CFG.boosts.mjolnir.spd : bk().spd) * (1 + .25 * pk('spd')); }
  function gRate(b) { var r = (b ? CFG.boosts[b].rate : bk().rate) * Math.pow(.85, pk('rate')); if (fever()) r *= CFG.combo.feverRate; return r; }
  function redHP() { return Math.round(CFG.red.hp + CFG.red.hpPerWave * Math.max(0, G.wave - CFG.red.startWave)); }
  function redAR() { return CFG.red.armor + Math.floor(Math.max(0, G.wave - CFG.red.startWave) / CFG.red.armorPerWaves); }
  function marineMax() { return CFG.marine.max + pk('marine_squad'); }
  function buffCh() { var B = CFG.buffs; if (G.wave < B.startWave) return 0; var t = Math.min(1, (G.wave - B.startWave) / Math.max(1, B.lastWave - B.startWave)); return Math.min(B.chanceMax, B.chanceStart + (B.chanceMax - B.chanceStart) * t); }
  function tAt(i) { return Math.max(2, Math.round(CFG.combo.tiers[i].at * (1 - .25 * pk('resonance')))); }
  function cMaxAt() { return tAt(CFG.combo.tiers.length - 1); }
  function fAt() { return Math.max(6, Math.round(CFG.combo.feverAt * (1 - .25 * pk('resonance')))); }
  function cTier() { var x = -1; for (var i = 0; i < CFG.combo.tiers.length; i++) if (G.combo >= tAt(i)) x = i; return x; }
  function cMul() { var m = 1; for (var i = 0; i < CFG.combo.tiers.length; i++) if (G.combo >= tAt(i)) m = CFG.combo.tiers[i].mul; return m; }
  function fever() { return G.combo >= fAt(); }
  function metaOK(kind, id) { if (!META || !id) return true; return kind === 'bunker' ? META.open('bunker', id) : META.unlocked(id); }
  function bunkerOpen(b, i) { return i < 2 || !b.unlock || (META && META.unlocked(b.unlock)); }
  function addCombo() { G.combo++; if (G.combo > G.run.bestCombo) G.run.bestCombo = G.combo; var i = cTier();
    if (i > G.comboTier) { G.comboTier = i; var m = CFG.combo.tiers[i].mul; if (m > G.run.maxMul) G.run.maxMul = m;
      fl(CX, CY - BR - 42, 'КОМБО ×' + m, '#ffd75e', 1);
      if (m >= 3) { S.cmax(); fl(CX, CY - BR - 64, 'МАКСИМУМ ×3', '#ff2d4f', 1); ring(CX, CY, BR + 14, '#ff2d4f', .55); buzz([25, 20, 45]); }
      else if (m >= 2) S.fever(); else S.power(); buzz(20); } }
  function flashB(c) { var e = $('#bd-combo'); if (!e) return; e.classList.remove(c); void e.offsetWidth; e.classList.add(c); }
  function halveC() { if (G.combo <= 0) return; G.combo = Math.floor(G.combo / 2); G.comboTier = cTier(); S.halve(); flashB('halved'); }
  function breakC() { if (G.combo > 0) { G.combo = 0; G.comboTier = -1; S.cbreak(); flashB('broken'); } }
  function clearPtr() { pointers = {}; }
  function uiTier() { return G ? (G.wave >= CFG.base.tierWaves[1] ? 2 : G.wave >= CFG.base.tierWaves[0] ? 1 : 0) : 0; }
  function pal() { return CFG.base.palettes[cl(bgTier, 0, 2)]; }
  function fresh(b) { return { bk: b, t: 0, score: 0, kills: 0, hp: b.hull, maxHp: b.maxHull, wave: 1, bossWave: false, phase: 'combat',
    toSpawn: waveN(1), spawnT: .9, stim: 0, flash: 0, shake: 0, aim: -Math.PI / 2, stop: 0, energy: b.energy, altCd: 0,
    redT: rnd(CFG.red.interval[0], CFG.red.interval[1]), mile: 0, pending: 0, after: 'resume', approach: 0, postT: 0, bag: [], lastB: null,
    boost: null, ammo: 0, volleys: {}, vseq: 0, combo: 0, comboTier: -1, chain: { n: 0, t: 0 }, timed: { stasis: 0, harvest: 0, pulsar: 0 },
    turretT: 1.8, leech: 0, regenT: 0, cT: 7, oT: 10, muzzle: null, recoil: 0, tierNow: 0, boss: null, bosses: 0, victory: false, dome: null,
    run: { reds: 0, absorbs: 0, alts: 0, marines: 0, bestCombo: 0, maxMul: 1, perks: 0, dmg: 0 },
    enemies: [], marines: [], bullets: [], mbul: [], eshots: [], reds: [], redTel: [], lances: [], novas: [], echoes: [], fires: [],
    mortars: [], chains: [], mines: [], eggs: [], beams: [], crates: [], latched: [], queue: [], parts: [], floats: [], rings: [], decals: [], perks: {} }; }

  /* ---------- траектория босса ---------- */
  function bExt(b) { var e = b.r; if (b.gc) e = Math.max(e, b.r + b.gc.gap + b.gc.r); if (b.type === 'prism') { var T = CFG.boss.types.prism; e = Math.max(e, b.r + T.crGap * Z + T.crR * Z); } return e + CFG.boss.path.margin; }
  function bRing(b) { var e = bExt(b); return { a: Math.max(28, W / 2 - e), b: Math.max(24, H / 2 - e) }; }
  function perim(r) { return 2 * Math.PI * Math.sqrt((r.a * r.a + r.b * r.b) / 2) * 1.06; }
  function pathAt(r, u, s) { var p = 2 / CFG.boss.path.exponent, t = u * TAU, c = Math.cos(t), n = Math.sin(t);
    return { x: CX + (c < 0 ? -1 : 1) * Math.pow(Math.abs(c), p) * r.a * s, y: CY + (n < 0 ? -1 : 1) * Math.pow(Math.abs(n), p) * r.b * s }; }
  function placeB(b, dt) { var r = bRing(b); b.ring = r;
    b.minSh = cl((BR + b.r + CFG.boss.path.minGap) / Math.max(1, Math.min(r.a, r.b)), CFG.boss.path.shrinkFloor, .92);
    b.sh = Math.max(b.minSh, 1 - b.lap * CFG.boss.path.lapShrink);
    var p = pathAt(r, b.u, b.sh), px = b.x, py = b.y; b.x = p.x; b.y = p.y;
    if (dt > 0) { b.vx = (b.x - px) / dt; b.vy = (b.y - py) / dt; }
    b.radius = Math.hypot(b.x - CX, b.y - CY); b.angle = Math.atan2(b.y - CY, b.x - CX); }
  function bSpeed(b) { var B = CFG.boss, T = b.cfg, f = (b.p2 || b.p >= 2), s = f ? B.path.speedP2 : B.path.speed;
    if (b.type === 'cruiser') s *= f ? (T.strafeMulP2 || 1.4) : (T.strafeMul || 1.1);
    if (b.type === 'brood') s *= (T.orbitMul || .85);
    if (b.type === 'omega') s *= f ? (T.speedMulP2 || 1.4) : (T.speedMul || 1.1); return s * Z; }
  function advB(b, dt) { var r = bRing(b), p = Math.max(120, perim(r) * b.sh), was = b.u; b.u += bSpeed(b) * dt / p; if (Math.floor(b.u) > Math.floor(was)) b.lap++; b.u %= 1; placeB(b, dt); }

  /* ---------- фон ---------- */
  function buildBg() {
    var P = CFG.base, p = pal(); bg = document.createElement('canvas'); bg.width = W; bg.height = H;
    var b = bg.getContext('2d'), R = lcg(20260713); feat = { beacons: [], vents: [], radar: null, reactor: null };
    b.fillStyle = p.floor; b.fillRect(0, 0, W, H);
    for (var m = 0; m < 220; m++) { var mx = R() * W, my = R() * H, mr = 18 + R() * 90, a = .02 + R() * .05, g = b.createRadialGradient(mx, my, 0, mx, my, mr);
      g.addColorStop(0, R() < .62 ? 'rgba(3,6,10,' + a + ')' : 'rgba(60,84,116,' + (a * .7) + ')'); g.addColorStop(1, 'rgba(0,0,0,0)');
      b.fillStyle = g; b.beginPath(); b.arc(mx, my, mr, 0, TAU); b.fill(); }
    var cell = P.plateSize;
    for (var ry = 0; ry <= Math.ceil(H / cell); ry++) for (var rx = 0; rx <= Math.ceil(W / cell); rx++) {
      var x = rx * cell, y = ry * cell, v = R();
      b.fillStyle = v < .16 ? p.plateAlt : (v < .3 ? p.plateWarm : p.plate);
      b.globalAlpha = .55 + R() * .35; b.fillRect(x + 1, y + 1, cell - 2, cell - 2); b.globalAlpha = 1;
      b.strokeStyle = p.seam; b.lineWidth = 1; b.strokeRect(x + .5, y + .5, cell - 1, cell - 1); b.fillStyle = p.bolt;
      [[7, 7], [cell - 7, 7], [7, cell - 7], [cell - 7, cell - 7]].forEach(function (o) { b.globalAlpha = .5; b.beginPath(); b.arc(x + o[0], y + o[1], 1.5, 0, TAU); b.fill(); b.globalAlpha = 1; });
      var k = R();
      if (k < .1) { b.fillStyle = p.grate; b.fillRect(x + 10, y + 10, cell - 20, cell - 20); b.strokeStyle = 'rgba(90,120,155,.2)';
        for (var s = 14; s < cell - 12; s += 6) { b.beginPath(); b.moveTo(x + 11, y + s); b.lineTo(x + cell - 11, y + s); b.stroke(); }
        b.strokeStyle = p.seam; b.strokeRect(x + 10.5, y + 10.5, cell - 21, cell - 21);
        if (R() < .5) feat.vents.push({ x: x + cell / 2, y: y + cell / 2, r: cell * .32 }); }
      else if (k < .16) { b.save(); b.beginPath(); b.rect(x + 8, y + 8, cell - 16, cell - 16); b.clip();
        for (var d = -cell; d < cell * 2; d += 14) { b.fillStyle = (d / 14) % 2 ? 'rgba(255,176,32,.16)' : 'rgba(12,18,26,.5)';
          b.beginPath(); b.moveTo(x + d, y + cell); b.lineTo(x + d + 8, y); b.lineTo(x + d + 16, y); b.lineTo(x + d + 8, y + cell); b.closePath(); b.fill(); }
        b.restore(); b.strokeStyle = 'rgba(255,176,32,.22)'; b.strokeRect(x + 8.5, y + 8.5, cell - 17, cell - 17); }
      else if (k < .22) { b.strokeStyle = 'rgba(67,200,255,.16)'; b.lineWidth = 1.4; b.beginPath(); b.arc(x + cell / 2, y + cell / 2, cell * .26, 0, TAU); b.stroke();
        b.beginPath(); b.moveTo(x + cell / 2 - cell * .34, y + cell / 2); b.lineTo(x + cell / 2 + cell * .34, y + cell / 2);
        b.moveTo(x + cell / 2, y + cell / 2 - cell * .34); b.lineTo(x + cell / 2, y + cell / 2 + cell * .34); b.stroke(); }
      else if (k < .27) { b.save(); b.translate(x + cell / 2, y + cell / 2); b.rotate(Math.floor(R() * 4) * Math.PI / 2);
        b.fillStyle = p.stencil; b.globalAlpha = .4; b.font = '700 ' + Math.round(cell * .26) + 'px "JetBrains Mono",monospace';
        b.textAlign = 'center'; b.textBaseline = 'middle'; b.fillText(pick(['13', 'B-7', 'A2', '04', 'C-9', '▲']), 0, 0); b.restore(); b.globalAlpha = 1; } }
    function pipe(x1, y1, x2, y2, w) { var an = Math.atan2(y2 - y1, x2 - x1), L = Math.hypot(x2 - x1, y2 - y1);
      b.save(); b.translate(x1, y1); b.rotate(an); b.fillStyle = 'rgba(2,4,8,.5)'; b.fillRect(0, -w / 2 + 4, L, w);
      var pg = b.createLinearGradient(0, -w / 2, 0, w / 2); pg.addColorStop(0, p.pipeRim); pg.addColorStop(.42, p.pipe); pg.addColorStop(1, '#0a1017');
      b.fillStyle = pg; b.fillRect(0, -w / 2, L, w); b.strokeStyle = 'rgba(120,155,195,.14)'; b.lineWidth = 1; b.strokeRect(.5, -w / 2 + .5, L - 1, w - 1);
      for (var j = 26; j < L; j += 64) { b.fillStyle = p.pipeRim; b.globalAlpha = .75; b.fillRect(j, -w / 2 - 2, 7, w + 4); b.globalAlpha = 1; }
      var vx = L * (.3 + R() * .4); b.fillStyle = '#1d2836'; b.beginPath(); b.arc(vx, 0, w * .72, 0, TAU); b.fill();
      b.strokeStyle = 'rgba(255,158,61,.35)'; b.lineWidth = 1.6; b.beginPath(); b.arc(vx, 0, w * .5, 0, TAU); b.stroke(); b.restore(); }
    for (var pi = 0; pi < P.pipeRuns; pi++) { var hz = R() < .5, off = .12 + R() * .76;
      if (hz) { var yy = Math.round(H * off); pipe(-10, yy, W + 10, yy, 10 + R() * 8); } else { var xx = Math.round(W * off); pipe(xx, -10, xx, H + 10, 10 + R() * 8); } }
    for (var c = 0; c < P.containers; c++) { var cw = 34 + R() * 46, ch = 26 + R() * 34, cx = 20 + R() * Math.max(1, W - cw - 40), cy = 20 + R() * Math.max(1, H - ch - 40);
      if (Math.hypot(cx + cw / 2 - CX, cy + ch / 2 - CY) < BR * 4.2) continue;
      b.save(); b.translate(cx, cy); b.rotate(Math.floor(R() * 4) * Math.PI / 2);
      b.fillStyle = 'rgba(2,4,8,.55)'; b.fillRect(5, 6, cw, ch); b.fillStyle = R() < .5 ? '#16202c' : '#1a2130'; b.fillRect(0, 0, cw, ch);
      b.strokeStyle = 'rgba(120,155,195,.18)'; b.lineWidth = 1; b.strokeRect(.5, .5, cw - 1, ch - 1); b.strokeStyle = 'rgba(120,155,195,.1)';
      for (var r2 = 6; r2 < cw - 4; r2 += 7) { b.beginPath(); b.moveTo(r2, 3); b.lineTo(r2, ch - 3); b.stroke(); }
      b.fillStyle = 'rgba(255,158,61,.18)'; b.fillRect(cw * .3, ch * .34, cw * .4, ch * .32); b.restore();
      if (R() < .5) feat.beacons.push({ x: cx + cw * .5, y: cy + ch * .5, c: R() < .5 ? p.beaconA : p.beaconB, ph: R() * TAU }); }
    for (var t2 = 0; t2 < P.tanks; t2++) { var tr = 18 + R() * 20, tx = tr + 16 + R() * Math.max(1, W - 2 * tr - 32), ty = tr + 16 + R() * Math.max(1, H - 2 * tr - 32);
      if (Math.hypot(tx - CX, ty - CY) < BR * 4.6) continue;
      b.fillStyle = 'rgba(2,4,8,.55)'; b.beginPath(); b.arc(tx + 5, ty + 6, tr, 0, TAU); b.fill();
      var tg = b.createRadialGradient(tx - tr * .35, ty - tr * .35, tr * .1, tx, ty, tr); tg.addColorStop(0, '#22303f'); tg.addColorStop(1, p.tank);
      b.fillStyle = tg; b.beginPath(); b.arc(tx, ty, tr, 0, TAU); b.fill();
      b.strokeStyle = 'rgba(120,155,195,.2)'; b.lineWidth = 1.4; b.beginPath(); b.arc(tx, ty, tr - 1, 0, TAU); b.stroke();
      b.strokeStyle = 'rgba(155,236,58,.25)'; b.beginPath(); b.arc(tx, ty, tr * .26, 0, TAU); b.stroke(); }
    var rr = Math.min(W, H) * .11; feat.reactor = { x: W * .14, y: H * .82, r: rr };
    b.fillStyle = '#0f1823'; b.beginPath(); b.arc(W * .14, H * .82, rr, 0, TAU); b.fill();
    b.strokeStyle = 'rgba(127,233,255,.22)'; b.lineWidth = 2; b.beginPath(); b.arc(W * .14, H * .82, rr * .86, 0, TAU); b.stroke();
    b.beginPath(); b.arc(W * .14, H * .82, rr * .5, 0, TAU); b.stroke();
    var dr = Math.min(W, H) * .1; feat.radar = { x: W * .87, y: H * .17, r: dr };
    b.fillStyle = '#101a25'; b.beginPath(); b.arc(W * .87, H * .17, dr, 0, TAU); b.fill();
    b.strokeStyle = 'rgba(67,200,255,.2)'; b.lineWidth = 1.4; for (var q = 1; q <= 3; q++) { b.beginPath(); b.arc(W * .87, H * .17, dr * q / 3, 0, TAU); b.stroke(); }
    feat.beacons.push({ x: W * .87, y: H * .17, c: p.beaconB, ph: .4 });
    b.strokeStyle = 'rgba(255,215,94,.13)'; b.lineWidth = 3; b.beginPath(); b.arc(CX, CY, BR * 4.6, 0, TAU); b.stroke();
    b.strokeStyle = 'rgba(67,200,255,.12)'; b.lineWidth = 1.6; b.beginPath(); b.arc(CX, CY, BR * 3.2, 0, TAU); b.stroke();
    b.setLineDash([10, 12]); b.strokeStyle = 'rgba(255,215,94,.1)'; b.beginPath(); b.arc(CX, CY, BR * 6.1, 0, TAU); b.stroke(); b.setLineDash([]);
    for (var tk = 0; tk < 24; tk++) { var ta = tk * TAU / 24, r1 = BR * 4.6, r2 = r1 + (tk % 6 === 0 ? 12 : 6);
      b.strokeStyle = tk % 6 === 0 ? 'rgba(255,215,94,.28)' : 'rgba(255,215,94,.13)'; b.lineWidth = tk % 6 === 0 ? 2.4 : 1.2;
      b.beginPath(); b.moveTo(CX + Math.cos(ta) * r1, CY + Math.sin(ta) * r1); b.lineTo(CX + Math.cos(ta) * r2, CY + Math.sin(ta) * r2); b.stroke(); }
    b.fillStyle = 'rgba(255,215,94,.16)'; b.font = '700 ' + Math.round(BR * .9) + 'px "JetBrains Mono",monospace'; b.textAlign = 'center';
    b.fillText('PAD 13', CX, CY - BR * 5.4); b.fillText('KEEP CLEAR', CX, CY + BR * 6);
    for (var st = 0; st < 16; st++) { var sx = R() * W, sy = R() * H, sr = 10 + R() * 34, sg = b.createRadialGradient(sx, sy, 0, sx, sy, sr);
      sg.addColorStop(0, 'rgba(2,4,8,.5)'); sg.addColorStop(1, 'rgba(2,4,8,0)'); b.fillStyle = sg; b.beginPath(); b.arc(sx, sy, sr, 0, TAU); b.fill(); }
    for (var a2 = 0; a2 < (bgTier >= 2 ? 10 : 6); a2++) { var ax = R() * W, ay = R() * H, ar = 12 + R() * 26; if (Math.hypot(ax - CX, ay - CY) < BR * 4) continue;
      var ag = b.createRadialGradient(ax, ay, 0, ax, ay, ar); ag.addColorStop(0, 'rgba(155,236,58,.09)'); ag.addColorStop(1, 'rgba(155,236,58,0)');
      b.fillStyle = ag; b.beginPath(); b.arc(ax, ay, ar, 0, TAU); b.fill(); }
    var vg = b.createRadialGradient(CX, CY, Math.min(W, H) * .24, CX, CY, Math.max(W, H) * .8);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, p.vig); b.fillStyle = vg; b.fillRect(0, 0, W, H);
    dust = []; for (var dd = 0; dd < P.dust; dd++) dust.push({ x: Math.random() * W, y: Math.random() * H, r: .6 + Math.random() * 1.5, vx: 6 + Math.random() * 14, vy: -4 - Math.random() * 10, a: .06 + Math.random() * .16 });
    steam = []; steamT = 0;
  }
  function applyTier() { var t = uiTier(); if (!G) { bgTier = t; return; }
    if (t !== G.tierNow) { G.tierNow = t; bgTier = t; buildBg(); if (BM && BM.setTier) BM.setTier(t);
      var P = CFG.base.palettes[t]; fl(CX, CY - BR - 66, 'АКТ ' + (t + 1) + ' · ' + P.name, t === 2 ? '#ff4d61' : t === 1 ? '#7fe9ff' : '#ffd75e', 1);
      ring(CX, CY, Math.min(W, H) * .42, t === 2 ? '#ff4d61' : '#7fe9ff', .8); G.flash = Math.max(G.flash, .5); S.tier(); buzz([30, 20, 40]); } }
  function liveBg(now, dt) { if (!feat) return; var p = pal(), tier = bgTier;
    if (feat.reactor) { var rp = .4 + .28 * Math.sin(now / (tier === 2 ? 480 : 720)); ctx.save(); ctx.globalAlpha = rp * .5; ctx.strokeStyle = p.glow; ctx.lineWidth = 2;
      circ(feat.reactor.x, feat.reactor.y, feat.reactor.r * .68); ctx.globalAlpha = rp * .14; ctx.fillStyle = p.glow; dot(feat.reactor.x, feat.reactor.y, feat.reactor.r * .46); ctx.restore(); }
    if (feat.radar) { ctx.save(); ctx.translate(feat.radar.x, feat.radar.y); ctx.rotate((now / (tier === 2 ? 1800 : 2800)) % TAU);
      var g = ctx.createLinearGradient(0, 0, feat.radar.r, 0); g.addColorStop(0, tier === 2 ? 'rgba(255,45,79,.22)' : 'rgba(127,233,255,.22)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, feat.radar.r, -.24, .24); ctx.closePath(); ctx.fill(); ctx.restore(); }
    for (var i = 0; i < feat.beacons.length; i++) { var b = feat.beacons[i], a = .28 + .5 * Math.abs(Math.sin(now / (tier === 2 ? 300 : 430) + b.ph));
      ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = b.c; dot(b.x, b.y, 2.2); ctx.globalAlpha = a * .22; dot(b.x, b.y, 7.5); ctx.restore(); }
    steamT -= dt;
    if (steamT <= 0 && feat.vents.length) { steamT = CFG.base.steamEvery * (tier === 2 ? .7 : 1); var v = pick(feat.vents); steam.push({ x: v.x + rnd(-6, 6), y: v.y + rnd(-6, 6), r: v.r * .4, life: 1.5, max: 1.5 }); }
    for (var s = steam.length - 1; s >= 0; s--) { var st = steam[s]; st.life -= dt; st.r += dt * 16; if (st.life <= 0) { steam.splice(s, 1); continue; }
      ctx.save(); ctx.globalAlpha = (st.life / st.max) * .13; var sg = ctx.createRadialGradient(st.x, st.y, 0, st.x, st.y, st.r);
      sg.addColorStop(0, 'rgba(200,225,255,.9)'); sg.addColorStop(1, 'rgba(200,225,255,0)'); ctx.fillStyle = sg; dot(st.x, st.y, st.r); ctx.restore(); }
    ctx.save(); for (var d = 0; d < dust.length; d++) { var u = dust[d]; u.x += u.vx * dt; u.y += u.vy * dt; if (u.x > W + 4) u.x = -4; if (u.y < -4) u.y = H + 4;
      ctx.globalAlpha = u.a; ctx.fillStyle = tier === 2 ? '#ffcfda' : '#cfe4ff'; dot(u.x, u.y, u.r); } ctx.restore();
    if (p.fog) { ctx.save(); ctx.fillStyle = p.fog; ctx.fillRect(0, 0, W, H); ctx.restore(); }
    if (tier === 2) { var av = .05 + .045 * Math.abs(Math.sin(now / 640)), g2 = ctx.createRadialGradient(CX, CY, Math.min(W, H) * .3, CX, CY, Math.max(W, H) * .75);
      g2.addColorStop(0, 'rgba(255,45,79,0)'); g2.addColorStop(1, 'rgba(255,45,79,' + av.toFixed(3) + ')'); ctx.save(); ctx.fillStyle = g2; ctx.fillRect(0, 0, W, H); ctx.restore(); } }

  /* ---------- эффекты ---------- */
  function burst(x, y, col, n, spd) { if (G.parts.length > CFG.fx.partCap) return; n = Math.round(n * (COARSE ? CFG.fx.coarseMul : 1));
    for (var i = 0; i < n; i++) { var a = Math.random() * TAU, v = (spd || 90) * (.4 + Math.random() * .8);
      G.parts.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: .5 + Math.random() * .3, max: .8, col: col, r: 1.4 + Math.random() * 2.4, sh: 0 }); } }
  function sparks(x, y, col, n, spd) { if (G.parts.length > CFG.fx.partCap) return;
    for (var i = 0; i < n; i++) { var a = Math.random() * TAU, v = (spd || 160) * (.5 + Math.random() * .9);
      G.parts.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: .2 + Math.random() * .22, max: .42, col: col, r: 1.2, sh: 1 }); } }
  function shards(x, y, col, n, spd) { if (G.parts.length > CFG.fx.partCap) return;
    for (var i = 0; i < n; i++) { var a = Math.random() * TAU, v = (spd || 140) * (.4 + Math.random() * .9);
      G.parts.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: .4 + Math.random() * .3, max: .7, col: col, r: 2 + Math.random() * 3, sh: 2, rot: Math.random() * TAU, vr: rnd(-8, 8) }); } }
  function puff(x, y, col, ang, spread, speed) { if (G.parts.length > CFG.fx.partCap) return; var a = ang + rnd(-spread, spread), v = speed * (.5 + Math.random() * .7);
    G.parts.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: .22 + Math.random() * .2, max: .42, col: col, r: 1 + Math.random() * 1.8, sh: 0 }); }
  function decal(x, y, r, col, kind) { if (G.decals.length > CFG.fx.decalCap) G.decals.shift(); var l = kind === 'acid' ? 9 : 6; G.decals.push({ x: x, y: y, r: r, col: col, kind: kind, life: l, max: l }); }
  function fl(x, y, txt, col, big) { G.floats.push({ x: x, y: y, txt: txt, col: col, life: big ? 1.4 : .9, max: big ? 1.4 : .9, big: !!big }); }
  function ring(x, y, r, col, life) { G.rings.push({ x: x, y: y, r: r, life: life || .4, max: life || .4, col: col }); }
  function addScore(d, x, y, label, col) { G.score += d; if (label) fl(x, y, label, col || (d < 0 ? '#ff4d61' : '#ffd75e')); if (d < 0) S.pen();
    if (d > 0 && state === 'play') while (G.score >= msT(G.mile + 1)) { G.mile++; G.pending++; fl(CX, CY - BR - 58, 'ТРОФЕЙ ЗА ' + msT(G.mile) + ' ОЧКОВ', '#ffd75e', 1); ring(CX, CY, BR + 6, '#ffd75e', .5); S.mile(); buzz(25); } }
  function kScore(base, x, y, tag) { var m = cMul() * (harvest() ? CFG.timed.harvest.mul : 1), v = Math.round(base * m); addScore(v, x, y, '+' + v + (tag ? ' ' + tag : ''), '#ffd75e'); return v; }
  function stop(t) { G.stop = Math.max(G.stop, t); }

  /* ---------- купол ---------- */
  function domeAbsorb(x, y) { G.run.absorbs++; sparks(x, y, '#9bec3a', 8, 190); ring(x, y, 8, '#7fe9ff', .3); S.absorb(); stop(CFG.hitstop.absorb);
    var rf = pk('barrier_reflect'); if (!rf) return; var R = CFG.barrier.reflectR, dmg = CFG.barrier.reflectDmg * rf;
    for (var i = G.enemies.length - 1; i >= 0; i--) { var e = G.enemies[i]; if (e.st === 'burrow') continue; if (Math.hypot(e.x - x, e.y - y) <= R + e.r) dmgEnemy(e, dmg, e.x, e.y); }
    shards(x, y, '#9bec3a', 6, 150); }
  function upDome(dt) { var D = G.dome; if (!D) return; D.life -= dt; D.ph += dt * 2;
    if (D.life <= 0) { G.dome = null; ring(CX, CY, D.R, '#7fe9ff', .4); return; } var R = D.R, i;
    for (i = G.enemies.length - 1; i >= 0; i--) { var e = G.enemies[i]; if (e.st === 'burrow' || e.kind === 'over') continue;
      if (Math.hypot(e.x - CX, e.y - CY) < R + e.r * .5) { domeAbsorb(e.x, e.y); kScore(e.pts, e.x, e.y - 12, 'КУПОЛ'); addCombo(); G.kills++; deathFx(e); G.enemies.splice(i, 1); } }
    for (i = G.reds.length - 1; i >= 0; i--) if (Math.hypot(G.reds[i].x - CX, G.reds[i].y - CY) < R + G.reds[i].r) { domeAbsorb(G.reds[i].x, G.reds[i].y); redDown(i, 'КУПОЛ'); }
    for (i = G.eshots.length - 1; i >= 0; i--) if (Math.hypot(G.eshots[i].x - CX, G.eshots[i].y - CY) < R) { domeAbsorb(G.eshots[i].x, G.eshots[i].y); killShot(i); }
    for (i = G.mines.length - 1; i >= 0; i--) if (Math.hypot(G.mines[i].x - CX, G.mines[i].y - CY) < R) { domeAbsorb(G.mines[i].x, G.mines[i].y); killMine(i, false); }
    var b = G.boss; if (b && !b.dying && Math.hypot(b.x - CX, b.y - CY) < R + b.r * .6) { D.tick = (D.tick || 0) - dt; if (D.tick <= 0) { D.tick = .7; dmgBoss(3 + pk('dmg'), b.x, b.y); domeAbsorb(b.x, b.y); } } }

  /* ---------- красные залпы ---------- */
  function redCap() { return G.bossWave ? CFG.red.bossMax : CFG.red.max; }
  function redInt() { var r = G.bossWave ? CFG.red.bossInterval : CFG.red.interval; return rnd(r[0], r[1]); }
  function redSpd(s) { var d = Math.hypot(s.x - CX, s.y - CY), c = cl(1 - d / s.acq, 0, 1); return s.v0 + (s.v1 - s.v0) * c * c; }
  function redTell() { var p = edge(); G.redTel.push({ x: p.x, y: p.y, t: CFG.red.telegraph, dur: CFG.red.telegraph }); fl(CX, CY - BR - 52, '⚠ КРАСНЫЙ ЗАЛП', '#ff2d4f', 1); S.redWarn(); buzz([40, 30, 40]); }
  function spawnRed(x, y, mini) { var M = CFG.red.mini, hp = mini ? Math.max(6, Math.round(redHP() * M.hpMul)) : redHP();
    G.reds.push({ x: x, y: y, px: x, py: y, dir: Math.atan2(CY - y, CX - x), r: (mini ? M.r : CFG.red.r) * Z, ph: Math.random() * TAU, heat: 0,
      hp: hp, maxHp: hp, armor: mini ? Math.floor(redAR() * M.armorMul) : redAR(), flash: 0, mini: !!mini,
      dmg: mini ? M.dmg : CFG.red.dmg, pts: mini ? M.pts : CFG.red.pts,
      v0: CFG.red.speed * (mini ? M.speedMul : 1), v1: CFG.red.spdMax * (mini ? M.speedMul : 1), acq: CFG.red.acquire });
    if (mini) S.miniGo(); else S.redGo(); }
  function redDown(i, how) { var s = G.reds[i]; if (!s) return; G.reds.splice(i, 1); G.run.reds++;
    kScore(s.pts, s.x, s.y - 14, how || 'ЗАЛП СБИТ'); addCombo();
    burst(s.x, s.y, '#ff2d4f', s.mini ? 16 : 26, 190); sparks(s.x, s.y, '#ffd75e', s.mini ? 8 : 14, 240); ring(s.x, s.y, s.mini ? 9 : 14, '#ff9e3d', .5);
    decal(s.x, s.y, s.r * 2.2, 'rgba(20,8,10,.55)', 'scorch'); S.redDown(); stop(CFG.hitstop.red); buzz(35); G.shake = Math.max(G.shake, s.mini ? 4 : 6); }
  function redDmg(i, d, pierce) { var s = G.reds[i]; if (!s) return; s.hp -= pierce ? d : Math.max(1, d - s.armor); s.flash = .12; sparks(s.x, s.y, '#ff8095', 4, 150); S.redHit(); if (s.hp <= 0) redDown(i); }
  function redImpact(i) { var s = G.reds[i]; G.reds.splice(i, 1); G.flash = Math.max(G.flash, s.mini ? .5 : .95); G.shake = s.mini ? 11 : 18;
    burst(s.x, s.y, '#ff2d4f', s.mini ? 18 : 34, 220); sparks(s.x, s.y, '#ffd75e', 12, 260); decal(s.x, s.y, s.r * 2.4, 'rgba(20,8,10,.6)', 'scorch');
    ring(CX, CY, BR, '#ff2d4f', .6); hurtBunker(s.dmg, CX, CY, true);
    fl(CX, CY - BR - 76, (s.mini ? 'МИНИ-ПРОБОЙ −' : 'ПРОБОЙ СТЕНЫ −') + s.dmg, '#ff2d4f', 1); S.redBoom(); buzz(s.mini ? [60, 30] : [120, 60, 140]); }
  function upReds(dt) { var i;
    for (i = G.redTel.length - 1; i >= 0; i--) { var T = G.redTel[i]; T.t -= dt; if (T.t <= 0) { spawnRed(T.x, T.y, false); G.redTel.splice(i, 1); } }
    for (i = G.reds.length - 1; i >= 0; i--) { var s = G.reds[i]; s.px = s.x; s.py = s.y; s.ph += dt * 3; if (s.flash > 0) s.flash -= dt;
      var sp = redSpd(s); s.heat = cl((sp - s.v0) / Math.max(1, s.v1 - s.v0), 0, 1);
      s.x += Math.cos(s.dir) * sp * dt; s.y += Math.sin(s.dir) * sp * dt;
      var d = Math.hypot(s.x - CX, s.y - CY);
      if (d < BR + s.r * .55) { redImpact(i); continue; }
      if (d > Math.max(W, H) * 1.4) G.reds.splice(i, 1); } }

  /* ---------- спавн ---------- */
  function makeEnemy(kind, x, y) { var d = CFG.enemies[kind], hp = d.hp + hpB();
    var e = { kind: kind, x: x, y: y, ph: Math.random() * TAU, flash: 0, buffed: false, r: d.r * Z, hp: hp, maxHp: hp, spd: d.spd * Z, dmg: d.dmg, pts: d.pts,
      fireT: (d.fireInt || 0) * Math.random(), stopRange: (d.stopRange || 0) * Z, fireInt: d.fireInt || 0, shotSpd: (d.shotSpd || 0) * Z, shotDmg: d.shotDmg || 0,
      shotR: (d.shotR || 0) * Z, orbitR: (d.orbitR || 0) * Z, orbitDir: Math.random() < .5 ? -1 : 1, target: null, stunT: 0, buff: null, shield: 0,
      regenT: 0, slow: 0, golden: false, elite: false, st: 'walk', stT: 0, cycles: 0, broodT: d.broodInt || 0, broodLeft: d.broodMax || 0 };
    if (kind !== 'over' && kind !== 'clinger' && kind !== 'drone' && kind !== 'muta' && G.wave >= CFG.buffs.startWave && Math.random() < buffCh()) {
      var k = pick(Object.keys(CFG.buffs.types)), t = CFG.buffs.types[k]; e.buff = k;
      if (t.spdMul) e.spd *= t.spdMul; if (t.hpBonus) { e.maxHp += t.hpBonus; e.hp += t.hpBonus; }
      if (t.dmgBonus) e.dmg += t.dmgBonus; if (t.shield) e.shield = t.shield; e.pts = Math.round(e.pts * CFG.buffs.ptsMul); }
    return e; }
  function kinds() { var u = CFG.waves.unlocks, o = []; for (var k in u) { if (k === 'over' || G.wave < u[k]) continue; var m = CFG.enemies[k] && CFG.enemies[k].meta; if (m && !metaOK('enemy', m)) continue; o.push(k); } return o.length ? o : ['zerg']; }
  function edge() { var a = Math.random() * TAU, r = Math.max(W, H) * .62 + 40; return { x: CX + Math.cos(a) * r, y: CY + Math.sin(a) * r }; }
  function spawnWave() { var ks = kinds(), kind, roll = Math.random();
    if (G.wave >= CFG.clinger.unlock && roll < CFG.clinger.weight) kind = 'clinger';
    else if (ks.indexOf('lurker') >= 0 && roll < CFG.clinger.weight + CFG.lurker.weight) kind = 'lurker'; else kind = pick(ks);
    var p = edge(), dur = CFG.telegraph.wave * (1 + .6 * pk('scan')); G.queue.push({ t: dur, dur: dur, x: p.x, y: p.y, kind: kind }); }
  function spawnOver() { var left = Math.random() < .5, y = 40 + Math.random() * Math.max(60, H - 80), e = makeEnemy('over', left ? -40 : W + 40, y);
    e.baseY = y; e.vx = (left ? 1 : -1) * CFG.enemies.over.spd * Z; e.spd = 0; if (Math.random() < CFG.golden.chance) { e.golden = true; e.vx *= 1.25; } G.enemies.push(e); }
  function spawnDrone(b) { var e = makeEnemy('drone', cl(b.x + rnd(-30, 30), 12, W - 12), cl(b.y + rnd(-30, 30), 12, H - 12)); G.enemies.push(e); burst(e.x, e.y, '#43c8ff', 8, 80); S.mine(); }
  function nDrones() { var n = 0; for (var i = 0; i < G.enemies.length; i++) if (G.enemies[i].kind === 'drone') n++; return n; }
  function spawnCrate(x, y, force) { var k = pick(CFG.crates.pool), c = { kind: k, ttl: CFG.crates.ttl + 2 * pk('magnet'), age: 0, ph: Math.random() * TAU, px: 0, py: 0, mode: 'drift' }, m = CFG.crates.margin;
    if (x !== undefined) { c.mode = 'orbit'; c.ang = Math.atan2(y - CY, x - CX); c.rad = Math.max(60, Math.hypot(x - CX, y - CY)); c.av = rnd(CFG.crates.orbitSpd[0], CFG.crates.orbitSpd[1]) * (Math.random() < .5 ? -1 : 1); }
    else { var roll = Math.random();
      if (roll < .4) { c.mode = 'drift'; var side = Math.floor(Math.random() * 4), sp = rnd(CFG.crates.drift[0], CFG.crates.drift[1]);
        if (side === 0) { c.x = -20; c.y = rnd(m, H - m); c.vx = sp; c.vy = rnd(-12, 12); }
        else if (side === 1) { c.x = W + 20; c.y = rnd(m, H - m); c.vx = -sp; c.vy = rnd(-12, 12); }
        else if (side === 2) { c.x = rnd(m, W - m); c.y = -20; c.vx = rnd(-12, 12); c.vy = sp; }
        else { c.x = rnd(m, W - m); c.y = H + 20; c.vx = rnd(-12, 12); c.vy = -sp; } }
      else if (roll < .72 || force) { c.mode = 'orbit'; c.ang = Math.random() * TAU; c.rad = Math.min(W, H) * rnd(CFG.crates.orbitR[0], CFG.crates.orbitR[1]); c.av = rnd(CFG.crates.orbitSpd[0], CFG.crates.orbitSpd[1]) * (Math.random() < .5 ? -1 : 1); }
      else { c.mode = 'zig'; c.x = rnd(m, W - m); c.y = rnd(m, H - m); var za = Math.random() * TAU, zs = rnd(CFG.crates.zig[0], CFG.crates.zig[1]); c.vx = Math.cos(za) * zs; c.vy = Math.sin(za) * zs; } }
    if (c.mode === 'orbit') { c.x = CX + Math.cos(c.ang) * c.rad; c.y = CY + Math.sin(c.ang) * c.rad; } c.px = c.x; c.py = c.y; G.crates.push(c); }
  function shotAng(x, y, a, sp, dmg, r, kind) { G.eshots.push({ arc: false, kind: kind || 'spit', x: x, y: y, px: x, py: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: r, dmg: dmg }); S.bshot(); }
  function shotAt(x, y, tx, ty, sp, dmg, r, kind) { shotAng(x, y, Math.atan2(ty - y, tx - x), sp, dmg, r, kind); }
  function arcShot(x, y, off, dur, dmg, r) { var mx = (x + CX) / 2, my = (y + CY) / 2, dx = CX - x, dy = CY - y, d = Math.hypot(dx, dy) || 1;
    G.eshots.push({ arc: true, kind: 'arc', x: x, y: y, px: x, py: y, x0: x, y0: y, cx: mx - dy / d * off * d, cy: my + dx / d * off * d, t: 0, dur: dur, r: r, dmg: dmg, vx: 0, vy: 0 }); }
  function orb(x, y, sp, dmg, r) { var a = Math.atan2(CY - y, CX - x); G.eshots.push({ arc: false, kind: 'orb', homing: true, x: x, y: y, px: x, py: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, spd: sp, r: r, dmg: dmg }); S.bshot(); }
  function spikes(x, y, n, sp, dmg, rot) { for (var i = 0; i < n; i++) shotAng(x, y, i / n * TAU + (rot || 0), sp, dmg, CFG.lurker.spikeR * Z, 'spike'); S.spike(); }
  function killShot(i) { var s = G.eshots[i]; G.eshots.splice(i, 1); kScore(CFG.score.enemyShot, s.x, s.y - 10); addCombo(); burst(s.x, s.y, '#9bec3a', 8, 90); sparks(s.x, s.y, '#e9effc', 4, 140); S.hit(); }
  function mCfg(b) { return (b && b.type === 'omega') ? CFG.boss.types.omega : CFG.boss.types.cruiser; }
  function spawnMine(b) { var T = mCfg(b), a = Math.atan2(CY - b.y, CX - b.x) + rnd(-.5, .5), sp = T.mineSpd * Z;
    G.mines.push({ x: b.x, y: b.y, px: b.x, py: b.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, spd: sp, hp: T.mineHp, maxHp: T.mineHp, r: T.mineR * Z, flash: 0,
      ph: Math.random() * TAU, heat: 0, puffT: 0, accel: (T.mineAccel || 0) * Z, max: (T.mineSpdMax || T.mineSpd * 2) * Z, acq: (T.mineAcquire || 260) * Z }); S.mine(); }
  function killMine(i, tapped) { var m = G.mines[i], pts = mCfg(G.boss).minePts; G.mines.splice(i, 1); kScore(pts, m.x, m.y - 12, 'МИНА'); addCombo();
    burst(m.x, m.y, '#ff9e3d', 12, 110); sparks(m.x, m.y, '#ffd75e', 6, 160); decal(m.x, m.y, m.r * 2.2, 'rgba(12,10,8,.55)', 'scorch'); S.gbreak(); if (tapped) { stop(CFG.hitstop.shot); buzz(12); } }
  function spawnEgg(b) { var T = CFG.boss.types.brood, hp = T.eggHp + (b.tier >= 2 ? 2 : 0);
    for (var k = 0; k < 10; k++) { var a = Math.random() * TAU, d = rnd(34, T.eggSpread * Z), x = cl(b.x + Math.cos(a) * d, 22, W - 22), y = cl(b.y + Math.sin(a) * d, 22, H - 22);
      if (Math.hypot(x - CX, y - CY) < BR + 40) continue;
      G.eggs.push({ x: x, y: y, hp: hp, maxHp: hp, r: T.eggR * Z, t: 0, dur: b.p2 ? T.hatchP2 : T.hatch, flash: 0, ph: Math.random() * TAU }); S.egg(); burst(x, y, '#9bec3a', 6, 60); return; } }
  function killEgg(i) { var e = G.eggs[i]; G.eggs.splice(i, 1); kScore(CFG.boss.types.brood.eggPts, e.x, e.y - 12, 'КЛАДКА'); addCombo();
    burst(e.x, e.y, '#9bec3a', 14, 120); shards(e.x, e.y, '#6a8a3a', 6, 110); decal(e.x, e.y, e.r * 2.4, 'rgba(155,236,58,.16)', 'acid'); S.eggBreak(); stop(CFG.hitstop.egg); buzz(18); }
  function hatch(i) { var e = G.eggs[i], T = CFG.boss.types.brood, HB = T.hatchBuff; G.eggs.splice(i, 1); var n = (G.boss && G.boss.tier >= 2) ? 3 : T.hatchCount;
    for (var k = 0; k < n; k++) { var kind = (G.wave >= 4 && Math.random() < .4) ? 'bane' : 'zerg', c = makeEnemy(kind, e.x + rnd(-12, 12), e.y + rnd(-12, 12));
      c.hp += HB.hp; c.maxHp += HB.hp; c.spd *= HB.spdMul; c.dmg += HB.dmg; c.pts = Math.round(c.pts * HB.ptsMul); c.elite = true; G.enemies.push(c); }
    fl(e.x, e.y - 14, 'ЭЛИТНЫЙ ВЫВОДОК', '#ff4d61');
    if (G.boss && G.boss.type === 'brood') { G.boss.hp = Math.min(G.boss.maxHp, G.boss.hp + T.healOnHatch); fl(G.boss.x, G.boss.y - G.boss.r - 14, '+' + T.healOnHatch + ' МАТКЕ', '#9bec3a'); }
    burst(e.x, e.y, '#9bec3a', 14, 120); S.hatch(); }

  /* ---------- морпехи ---------- */
  function slots() { var n = marineMax(), o = []; for (var i = 0; i < n; i++) { var a = -Math.PI / 2 + i * (TAU / n) + .4; o.push({ x: CX + Math.cos(a) * (BR + 52), y: CY + Math.sin(a) * (BR + 52), ang: a }); } return o; }
  function callMarines(count) { var sl = slots(), M = CFG.marine, vet = pk('marine_vet'), made = 0, cap = marineMax();
    for (var i = 0; i < sl.length && made < count; i++) { var s = sl[i], busy = false;
      for (var j = 0; j < G.marines.length; j++) if (Math.hypot(G.marines[j].hx - s.x, G.marines[j].hy - s.y) < 8) { busy = true; break; }
      if (busy || G.marines.length >= cap) continue;
      G.marines.push({ x: CX + Math.cos(s.ang) * BR, y: CY + Math.sin(s.ang) * BR, hx: s.x, hy: s.y, ang: s.ang, hp: M.hp + 2 * vet, maxHp: M.hp + 2 * vet,
        fireT: .3 + Math.random() * .3, life: M.life, ph: Math.random() * TAU, flash: 0, aim: s.ang });
      made++; G.run.marines++; burst(s.x, s.y, '#ffd75e', 10, 90); }
    if (made) { S.call(); fl(CX, CY - BR - 40, 'МОРПЕХИ ×' + made, '#ffd75e', 1); buzz([20, 20, 30]); } else fl(CX, CY - BR - 40, 'ПОЗИЦИИ ЗАНЯТЫ', '#ffb020'); return made; }
  function nearestTo(x, y, range) { var best = null, bd = range, i, d;
    for (i = 0; i < G.enemies.length; i++) { var e = G.enemies[i]; if (e.st === 'burrow' || e.kind === 'over') continue; d = Math.hypot(e.x - x, e.y - y); if (d < bd) { bd = d; best = e; } }
    for (i = 0; i < G.mines.length; i++) { d = Math.hypot(G.mines[i].x - x, G.mines[i].y - y); if (d < bd) { bd = d; best = G.mines[i]; } }
    for (i = 0; i < G.eggs.length; i++) { d = Math.hypot(G.eggs[i].x - x, G.eggs[i].y - y); if (d < bd) { bd = d; best = G.eggs[i]; } }
    for (i = 0; i < G.reds.length; i++) { d = Math.hypot(G.reds[i].x - x, G.reds[i].y - y); if (d < bd * .85) { bd = d; best = G.reds[i]; } }
    if (G.boss && !G.boss.dying) { d = Math.hypot(G.boss.x - x, G.boss.y - y); if (d < bd) best = G.boss; } return best; }
  function upMarines(dt) { var M = CFG.marine, vet = pk('marine_vet');
    for (var i = G.marines.length - 1; i >= 0; i--) { var u = G.marines[i]; u.ph += dt * 6; u.life -= dt; if (u.flash > 0) u.flash -= dt;
      var dx = u.hx - u.x, dy = u.hy - u.y, d = Math.hypot(dx, dy); if (d > 2) { var st = Math.min(d, M.spd * dt); u.x += dx / d * st; u.y += dy / d * st; }
      u.fireT -= dt * (1 + .2 * vet); var t = nearestTo(u.x, u.y, M.range * (1 + .15 * vet));
      if (t) { u.aim = Math.atan2(t.y - u.y, t.x - u.x);
        if (u.fireT <= 0) { u.fireT = M.rate; G.mbul.push({ x: u.x, y: u.y, px: u.x, py: u.y, vx: Math.cos(u.aim) * M.bulletSpd, vy: Math.sin(u.aim) * M.bulletSpd, r: 3, dmg: M.dmg + Math.floor(pk('dmg') / 2), life: 1.4 });
          S.mshot(); puff(u.x + Math.cos(u.aim) * 8, u.y + Math.sin(u.aim) * 8, '#ffd75e', u.aim, .4, 70); } }
      if (u.life <= 0) { G.marines.splice(i, 1); burst(u.x, u.y, '#93a3c4', 8, 70); } } }
  function hurtMarine(u, d) { u.hp -= d; u.flash = .14; S.mhurt(); sparks(u.x, u.y, '#ff9e3d', 5, 140);
    if (u.hp <= 0) { var i = G.marines.indexOf(u); if (i >= 0) G.marines.splice(i, 1); burst(u.x, u.y, '#ff4d61', 14, 130); decal(u.x, u.y, 16, 'rgba(16,8,6,.5)', 'scorch'); fl(u.x, u.y - 16, 'МОРПЕХ ПАЛ', '#ff4d61'); S.mdown(); } }
  function marineFor(e) { var best = null, bd = CFG.marine.aggro; for (var i = 0; i < G.marines.length; i++) { var u = G.marines[i], d = Math.hypot(u.x - e.x, u.y - e.y); if (d < bd) { bd = d; best = u; } } return best; }

  /* ---------- боссы ---------- */
  function bName(t) { var N = CFG.bossNames[t] || CFG.bossNames.warden; return { p: N.roots ? (pick(N.roots) + pick(N.suf)) : pick(N.first), e: pick(N.ep) }; }
  function bPool() { var o = [], rot = ['warden', 'brood', 'cruiser', 'prism']; for (var i = 0; i < rot.length; i++) { var T = CFG.boss.types[rot[i]]; if (!T.meta || metaOK('boss', T.meta)) o.push(rot[i]); } return o.length ? o : ['warden']; }
  function nextBoss() { if (bLvl() >= CFG.boss.victoryLevel) return 'omega'; var pool = bPool();
    if (!G.bag.length) { G.bag = shuf(pool); if (G.lastB && G.bag.length > 1 && G.bag[0] === G.lastB) { var t = G.bag[0]; G.bag[0] = G.bag[1]; G.bag[1] = t; } }
    var ty = G.bag.shift(); G.lastB = ty; return ty; }
  function bHP(l, w, t) { var B = CFG.boss, T = B.types[t]; return Math.round((B.hpBase + B.hpPer * (l - 1)) * (T.hpMul || 1) * B.tierMul[bTier(w) - 1] * (1 + B.hpWaveScale * Math.max(0, w - 3))); }
  function gR(b) { return b.r + b.gc.gap; }
  function putG(b, g) { var R = gR(b); g.x = b.x + Math.cos(g.angle) * R; g.y = b.y + Math.sin(g.angle) * R; }
  function mkG(b, a) { return { angle: a, hp: b.gc.hp, maxHp: b.gc.hp, r: b.gc.r, flash: 0, x: 0, y: 0 }; }
  function cR(b) { return b.r + CFG.boss.types.prism.crGap * Z; }
  function putC(b, c) { var R = cR(b); c.x = b.x + Math.cos(c.angle) * R; c.y = b.y + Math.sin(c.angle) * R; }
  function spawnBoss() {
    var B = CFG.boss, idx = bLvl(), type = nextBoss(), T = B.types[type], hp = bHP(idx, G.wave, type), nm = bName(type === 'omega' ? 'prism' : type);
    var b = { type: type, cfg: T, level: idx, tier: bTier(G.wave), color: T.color, name: type === 'omega' ? 'ОМЕГА' : nm.p, epithet: type === 'omega' ? 'Конец Смены' : nm.e,
      u: Math.random(), lap: 0, sh: 1, minSh: .4, ring: null, x: CX, y: CY, vx: 0, vy: 0, radius: 0, angle: 0, hp: hp, maxHp: hp, r: B.r * Z, flash: 0,
      p2: false, p: 1, ph: 0, stunT: 0, exposeT: 0, dying: false, deathT: 0, deathFx: 0, final: false, spawnT: .5, contactT: B.contactInt, minionT: B.minionInt,
      shieldDown: false, droneT: B.droneInt, guards: [], crystals: [], gc: null, volleyN: 0, broadT: T.broadInt || 5, bileT: T.bileInt || 7, beam: null,
      beamsLeft: 0, beamCd: 2.4, mineT: T.mineInt || 3.4, core: 0, weak: 0, weakCd: 6, eggT: 1.6, crT: T.crRespawn || 7, blinkT: T.blinkInt || 4.5,
      phaseT: 0, phaseCd: T.phaseCd || 6, orbT: 1.6, superT: 8, superTel: 0, superKind: 0, superIdx: 0, spiral2: 0, miniT: rnd(CFG.red.mini.first[0], CFG.red.mini.first[1]) };
    if (type === 'warden') { b.gc = { hp: T.guardHp, r: T.guardR * Z, gap: T.guardGap * Z, spin: T.guardSpin, pts: T.guardPts }; for (var i = 0; i < T.guardStart; i++) b.guards.push(mkG(b, i * (TAU / T.guardStart))); }
    else if (type === 'omega') { b.gc = { hp: T.guardHp, r: T.guardR * Z, gap: T.guardGap * Z, spin: T.guardSpin, pts: T.guardPts }; for (var j = 0; j < T.guards; j++) b.guards.push(mkG(b, j * (TAU / T.guards))); }
    else if (type === 'prism') { var chp = T.crHp + (b.tier >= 2 ? 3 : 0); for (var k = 0; k < T.crCount; k++) b.crystals.push({ angle: k * (TAU / T.crCount), hp: chp, maxHp: chp, r: T.crR * Z, flash: 0, x: 0, y: 0 }); }
    G.boss = b; placeB(b, 0);
    for (i = 0; i < b.guards.length; i++) putG(b, b.guards[i]);
    for (i = 0; i < b.crystals.length; i++) putC(b, b.crystals[i]);
    fl(CX, CY - 70, (type === 'omega' ? 'ОМЕГА · Конец Смены' : nm.p + ' · ' + nm.e).toUpperCase(), T.color, 1);
    fl(CX, CY + BR + 34, T.hint + (b.tier > 1 ? ' · ТИР ' + b.tier : ''), T.color);
    ring(b.x, b.y, b.r * .4, b.color, .6); S.strike(); buzz(60); G.shake = Math.max(G.shake, 8); hudBoss(true);
  }
  function spawnBossSafe() { try { spawnBoss(); } catch (err) { console.error('[bunker13]', err);
    var B = CFG.boss, T = B.types.warden, hp = B.hpBase + B.hpPer * (bLvl() - 1);
    G.boss = { type: 'warden', cfg: T, level: bLvl(), tier: 1, color: T.color, name: 'СТРАЖ', epithet: 'резерв', u: 0, lap: 0, sh: 1, minSh: .4, ring: null,
      x: CX, y: CY, vx: 0, vy: 0, radius: 0, angle: 0, hp: hp, maxHp: hp, r: B.r * Z, flash: 0, p2: false, p: 1, ph: 0, stunT: 0, exposeT: 0, dying: false,
      deathT: 0, deathFx: 0, final: false, spawnT: .5, contactT: B.contactInt, minionT: B.minionInt, shieldDown: false, droneT: 99, guards: [], crystals: [],
      gc: { hp: T.guardHp, r: T.guardR * Z, gap: T.guardGap * Z, spin: T.guardSpin, pts: T.guardPts }, volleyN: 0, broadT: 5, bileT: 7, beam: null, beamsLeft: 0,
      beamCd: 2.4, mineT: 3.4, core: 0, weak: 0, weakCd: 6, eggT: 1.6, crT: 7, blinkT: 4.5, phaseT: 0, phaseCd: 6, orbT: 1.6, superT: 8, superTel: 0,
      superKind: 0, superIdx: 0, spiral2: 0, miniT: 5 };
    placeB(G.boss, 0); for (var i = 0; i < T.guardStart; i++) { var g = mkG(G.boss, i * (TAU / T.guardStart)); putG(G.boss, g); G.boss.guards.push(g); } hudBoss(true); } }
  function volley(b, T) { var n = (b.p2 || b.p === 3) ? (T.arcShotsP2 || T.arcShots) : T.arcShots, dur = (b.p2 || b.p === 3) ? (T.shotDurP2 || T.shotDur) : T.shotDur, sp = (b.type === 'warden' && b.tier >= 3) ? b.volleyN * .35 : 0;
    for (var k = 0; k < n; k++) arcShot(b.x, b.y, (k - (n - 1) / 2) * T.arcOff + sp, dur, T.shotDmg, T.shotR * Z); b.volleyN++; S.bshot(); }
  function broad(b, T) { var base = Math.atan2(CY - b.y, CX - b.x); for (var k = -1; k <= 1; k++) shotAng(b.x, b.y, base + k * .28, (T.broadSpd || 80) * Z, T.broadDmg || 1, 7 * Z, 'spit'); }
  function beamStart(b, T, m) { b.beam = { t: 0, dur: ((b.p2 || b.p === 3) ? (T.beamChargeP2 || T.beamCharge) : T.beamCharge) * (m || 1) }; S.charge(); fl(b.x, b.y - b.r - 18, 'ЗАРЯД ЛУЧА', '#ff9e3d'); }
  function beamFire(b, T) { G.beams.push({ x1: b.x, y1: b.y, x2: CX, y2: CY, life: .32, max: .32, col: '#ff9e3d' }); hurtBunker(T.beamDmg, CX, CY);
    S.beam(); G.shake = Math.max(G.shake, 12); buzz([40, 30, 60]); b.beam = null; b.core = 0;
    if (b.beamsLeft > 0) { b.beamsLeft--; beamStart(b, T, .6); }
    else { b.beamCd = (b.p2 || b.p === 3) ? (T.beamCdP2 || T.beamCd) : T.beamCd;
      if ((b.tier >= 3 || b.type === 'omega') && T.expose) { b.exposeT = T.expose; fl(b.x, b.y - b.r - 30, 'ЯДРО ОТКРЫТО', '#ffd75e'); } } }
  function superMove(b, k) { if (k === 0) { spikes(b.x, b.y, 8, 95 * Z, 1, 0); b.spiral2 = .4; }
    else if (k === 1) { for (var i = 0; i < 5; i++) { var p = edge(); arcShot(p.x, p.y, rnd(-.3, .3), 2.2, 2, 9 * Z); } }
    else { for (var j = 0; j < 6; j++) { var q = edge(); shotAng(q.x, q.y, Math.atan2(CY - q.y, CX - q.x), 130 * Z, 2, 8 * Z, 'spit'); } G.flash = Math.max(G.flash, .5); }
    G.shake = Math.max(G.shake, 9); S.strike(); buzz(40); fl(CX, CY - BR - 72, 'SUPER: ' + CFG.boss.supers.names[k], '#ff4d61', 1); }
  function omegaPhase(b, p) { b.p = p; for (var i = 0; i < b.guards.length; i++) spikes(b.guards[i].x, b.guards[i].y, 6, 80 * Z, 1);
    b.guards.length = 0; b.beam = null; b.core = 0; ring(b.x, b.y, b.r, '#ffd75e', .6); ring(b.x, b.y, b.r * .4, '#ff2d4f', .8);
    fl(b.x, b.y - b.r - 28, 'ФАЗА ' + p, '#ff4d61', 1); S.strike(); buzz(50); G.shake = Math.max(G.shake, 12); G.flash = Math.max(G.flash, .6); stop(.12);
    if (p === 2) { b.beamCd = 1.6; b.mineT = 2; b.droneT = 2; } if (p === 3) { b.blinkT = 2; b.orbT = 1; b.phaseCd = 4; } }
  function upBoss(dt) {
    var b = G.boss; if (!b) return; var B = CFG.boss, T = b.cfg, i;
    if (b.dying) { b.deathT -= dt; b.ph += dt * 10; b.deathFx -= dt;
      if (b.deathFx <= 0) { b.deathFx = .12; burst(b.x + rnd(-b.r, b.r), b.y + rnd(-b.r, b.r), pick([b.color, '#ffd75e', '#ff4d61']), 10, 130);
        shards(b.x, b.y, b.color, 5, 150); ring(b.x, b.y, b.r * (.3 + Math.random() * .7), b.color, .3); G.shake = Math.max(G.shake, 4); S.boom(); }
      if (b.deathT <= 0) { burst(b.x, b.y, b.color, 30, 190); burst(b.x, b.y, '#ffd75e', 24, 150); shards(b.x, b.y, '#ffd75e', 14, 200); sparks(b.x, b.y, '#fff', 16, 260);
        ring(b.x, b.y, b.r, '#ffd75e', .6); decal(b.x, b.y, b.r * 1.6, 'rgba(18,12,6,.5)', 'scorch'); G.shake = 14; G.flash = Math.max(G.flash, .8); S.strike(); buzz(80);
        var fin = b.final; G.boss = null; G.postT = B.choiceDelay; hudBoss(true); if (fin) victory(); } return; }
    if (b.spawnT > 0) { b.spawnT -= dt; placeB(b, 0); for (i = 0; i < b.guards.length; i++) putG(b, b.guards[i]); for (i = 0; i < b.crystals.length; i++) putC(b, b.crystals[i]); return; }
    b.ph += dt * 4; if (b.flash > 0) b.flash -= dt; if (b.exposeT > 0) b.exposeT = Math.max(0, b.exposeT - dt);
    if (b.stunT > 0) { b.stunT -= dt; if (b.stunT < 0) b.stunT = 0; placeB(b, 0); for (i = 0; i < b.guards.length; i++) putG(b, b.guards[i]); for (i = 0; i < b.crystals.length; i++) putC(b, b.crystals[i]); return; }
    if (b.type !== 'omega' && !b.p2 && b.hp <= b.maxHp * B.phase2At) { b.p2 = true; fl(b.x, b.y - b.r - 28, 'ФАЗА 2 · МИНИ-ЗАЛПЫ', '#ff4d61', 1);
      ring(b.x, b.y, 12, '#ff4d61', .5); G.flash = Math.max(G.flash, .45); stop(.1); S.strike(); buzz(50); G.shake = Math.max(G.shake, 10); b.miniT = rnd(CFG.red.mini.first[0], CFG.red.mini.first[1]); }
    if (b.type === 'omega') { if (b.p === 1 && b.hp <= b.maxHp * B.omegaP2) omegaPhase(b, 2); else if (b.p === 2 && b.hp <= b.maxHp * B.omegaP3) omegaPhase(b, 3);
      b.superT -= dt;
      if (b.superT <= 0 && b.superTel <= 0) { b.superTel = B.supers.tel; b.superKind = b.superIdx % 3; b.superIdx++; S.superTel(); fl(b.x, b.y - b.r - 42, '⚠ ' + B.supers.names[b.superKind], '#ff4d61', 1); }
      if (b.superTel > 0) { b.superTel -= dt; if (b.superTel <= 0) { superMove(b, b.superKind); b.superT = B.supers.interval; } }
      if (b.spiral2 > 0) { b.spiral2 -= dt; if (b.spiral2 <= 0) spikes(b.x, b.y, 8, 95 * Z, 1, .39); } }
    /* мини-залп второй фазы */
    if (b.p2 || b.p >= 2) { b.miniT -= dt;
      if (b.miniT <= 0) { b.miniT = rnd(CFG.red.mini.interval[0], CFG.red.mini.interval[1]);
        if (G.reds.length < redCap() + 2) { spawnRed(b.x, b.y, true); ring(b.x, b.y, b.r * .7, '#ff2d4f', .35); fl(b.x, b.y - b.r - 16, 'МИНИ-ЗАЛП', '#ff8095'); } } }
    advB(b, dt);
    if (b.type === 'warden' || (b.type === 'omega' && b.p === 1)) {
      var Tw = b.type === 'omega' ? B.types.omega : T, spin = (b.p2 || b.p === 3) ? (Tw.guardSpinP2 || Tw.guardSpin) : Tw.guardSpin;
      for (i = 0; i < b.guards.length; i++) { var g = b.guards[i]; g.angle += spin * dt; if (g.flash > 0) g.flash -= dt; putG(b, g); }
      b.guardT = (b.guardT || Tw.guardInt || 4) - dt;
      if (b.guardT <= 0) { b.guardT = b.p2 ? (Tw.guardIntP2 || Tw.guardInt || 4) : (Tw.guardInt || 4);
        if (b.guards.length < (Tw.guardMax || Tw.guards || 5)) { var ng = mkG(b, Math.random() * TAU); putG(b, ng); b.guards.push(ng); b.shieldDown = false; burst(ng.x, ng.y, '#7fe9ff', 8, 70); S.gspawn(); } }
      if (b.type === 'warden') { if (b.weak > 0) { b.weak -= dt; if (b.weak < 0) b.weak = 0; }
        else { b.weakCd -= dt; if (b.weakCd <= 0) { b.weak = b.tier >= 3 ? 1.6 : Tw.weakDur; b.weakCd = rnd(Tw.weakCd[0], Tw.weakCd[1]); S.gspawn(); fl(b.x, b.y - gR(b) - 12, 'ЯДРО ОТКРЫТО', '#7fe9ff'); } } }
      b.fireT = (b.fireT || 2) - dt; if (b.fireT <= 0) { b.fireT = (b.p2 || b.p === 3) ? (Tw.fireIntP2 || Tw.fireInt) : Tw.fireInt; volley(b, Tw); } }
    else if (b.type === 'brood') { b.eggT -= dt; if (b.eggT <= 0) { b.eggT = b.p2 ? T.eggIntP2 : T.eggInt; if (G.eggs.length < T.eggMax) spawnEgg(b); }
      if (b.tier >= 3) { b.bileT -= dt; if (b.bileT <= 0) { b.bileT = T.bileInt; spikes(b.x, b.y, 8, 85 * Z, 1); fl(b.x, b.y - b.r - 16, 'ЖЁЛЧНЫЙ ЗАЛП', '#9bec3a'); } } }
    else if (b.type === 'cruiser' || (b.type === 'omega' && b.p === 2)) { var Tc = b.type === 'omega' ? B.types.omega : T;
      if (b.beam) { b.beam.t += dt; b.core = 1; if (b.beam.t >= b.beam.dur) beamFire(b, Tc); }
      else { b.core = 0; b.beamCd -= dt; if (b.beamCd <= 0) { b.beamsLeft = (b.tier >= 3 || b.type === 'omega') ? 1 : 0; beamStart(b, Tc, 1); } }
      b.mineT -= dt; if (b.mineT <= 0) { b.mineT = (b.p2 || b.p === 3) ? (Tc.mineIntP2 || Tc.mineInt) : Tc.mineInt; spawnMine(b); if (b.tier >= 2 || b.type === 'omega') spawnMine(b); }
      b.broadT -= dt; if (b.broadT <= 0) { b.broadT = (b.p2 || b.p === 3) ? (Tc.broadIntP2 || Tc.broadInt) : Tc.broadInt; broad(b, Tc); }
      b.droneT -= dt; if (b.droneT <= 0) { b.droneT = (b.p2 || b.p === 3) ? B.droneIntP2 : B.droneInt; if (nDrones() < B.droneMax) spawnDrone(b); } }
    else if (b.type === 'prism' || (b.type === 'omega' && b.p === 3)) { var Tp = b.type === 'omega' ? B.types.omega : T, cs = (b.p2 || b.p === 3) ? (Tp.crSpinP2 || Tp.crSpin || 1.5) : (Tp.crSpin || 1.5);
      for (i = 0; i < b.crystals.length; i++) { var cr = b.crystals[i]; cr.angle += cs * dt; if (cr.flash > 0) cr.flash -= dt; putC(b, cr); }
      if (b.crystals.length) { b.crT -= dt; if (b.crT <= 0) { b.crT = Tp.crRespawn || 7;
        if (b.crystals.length < (Tp.crCount || 4)) { var chp = Tp.crHp + (b.tier >= 2 ? 3 : 0), nc = { angle: Math.random() * TAU, hp: chp, maxHp: chp, r: Tp.crR * Z, flash: 0, x: 0, y: 0 };
          putC(b, nc); b.crystals.push(nc); b.shieldDown = false; burst(nc.x, nc.y, '#b06bff', 8, 70); S.gspawn(); } } }
      b.blinkT -= dt;
      if (b.blinkT <= 0) { b.blinkT = (b.p2 || b.p === 3) ? (Tp.blinkIntP2 || Tp.blinkInt) : Tp.blinkInt; ring(b.x, b.y, b.r, '#b06bff', .4); b.u = Math.random(); placeB(b, 0);
        for (i = 0; i < b.crystals.length; i++) putC(b, b.crystals[i]); ring(b.x, b.y, 8, '#b06bff', .4); S.blink();
        if (b.tier >= 2 || b.type === 'omega') { orb(b.x, b.y, Tp.orbSpd * Z, Tp.orbDmg, Tp.orbR * Z); orb(b.x, b.y, Tp.orbSpd * Z, Tp.orbDmg, Tp.orbR * Z); } }
      if (b.phaseT > 0) { b.phaseT -= dt; if (b.phaseT <= 0) { b.phaseT = 0; if (b.tier >= 3 || b.type === 'omega') { b.stunT = Tp.stun; fl(b.x, b.y - b.r - 20, 'ОГЛУШЕНА', '#ffd75e'); } } }
      else { b.phaseCd -= dt; if (b.phaseCd <= 0) { b.phaseT = (b.p2 || b.p === 3) ? (Tp.phaseDur + (b.tier >= 3 ? .6 : 0)) : Tp.phaseDur;
        b.phaseCd = (b.p2 || b.p === 3) ? (Tp.phaseCdP2 || Tp.phaseCd) : Tp.phaseCd; S.phase(); fl(b.x, b.y - b.r - 20, 'ФАЗА', '#b06bff'); } }
      b.orbT -= dt; if (b.orbT <= 0) { b.orbT = (b.p2 || b.p === 3) ? (Tp.orbIntP2 || Tp.orbInt) : Tp.orbInt; orb(b.x, b.y, Tp.orbSpd * Z, Tp.orbDmg, Tp.orbR * Z); } }
    b.minionT -= dt;
    if (b.minionT <= 0) { b.minionT = (b.p2 || b.p === 3) ? B.minionIntP2 : B.minionInt; var ks = kinds(), k2 = pick(ks), hard = (b.type === 'brood' && b.tier >= 3) || b.type === 'omega';
      if (k2 === 'muta' || k2 === 'drone' || (!hard && (k2 === 'queen' || k2 === 'hydra' || k2 === 'lurker'))) k2 = Math.random() < .5 ? 'zerg' : 'bane';
      var du = CFG.telegraph.minion * (1 + .6 * pk('scan')); G.queue.push({ t: du, dur: du, x: cl(b.x + rnd(-26, 26), 12, W - 12), y: cl(b.y + rnd(-26, 26), 12, H - 12), kind: k2 }); }
  }
  function dmgGuard(b, i, d, hx, hy) { var g = b.guards[i]; if (!g) return; g.hp -= d; g.flash = .12; S.ghit(); sparks(hx, hy, '#7fe9ff', 5, 160);
    if (g.hp <= 0) { b.guards.splice(i, 1); if ((b.type === 'warden' && b.tier >= 2) || b.type === 'omega') spikes(hx, hy, 6, 80 * Z, 1);
      kScore(b.gc.pts, hx, hy - 12, 'СТРАЖ'); addCombo(); shards(hx, hy, '#7fe9ff', 8, 150); burst(hx, hy, '#7fe9ff', 12, 130); S.gbreak(); buzz(25);
      if (!b.guards.length && !b.shieldDown) { b.shieldDown = true; var bo = b.type === 'omega' ? CFG.boss.types.omega.downPts : CFG.boss.types.warden.downPts;
        addScore(bo, b.x, b.y - gR(b) - 16, 'ЩИТ ПАЛ +' + bo, '#7fe9ff'); ring(b.x, b.y, gR(b), '#7fe9ff', .5); S.sdown(); buzz([30, 20, 30]); G.shake = Math.max(G.shake, 8); } } }
  function dmgCr(b, i, d, hx, hy) { var c = b.crystals[i]; if (!c) return; c.hp -= d; c.flash = .12; S.ghit(); sparks(hx, hy, '#b06bff', 5, 160);
    if (c.hp <= 0) { b.crystals.splice(i, 1); if (b.tier >= 2) spikes(hx, hy, 6, 80 * Z, 1); kScore(CFG.boss.types.prism.crPts, hx, hy - 12, 'КРИСТАЛЛ'); addCombo();
      shards(hx, hy, '#b06bff', 8, 150); S.shatter(); buzz(25);
      if (!b.crystals.length && !b.shieldDown) { b.shieldDown = true; var pts = CFG.boss.types.prism.downPts; addScore(pts, b.x, b.y - cR(b) - 16, 'ПРИЗМА ОТКРЫТА +' + pts, '#b06bff');
        ring(b.x, b.y, cR(b), '#b06bff', .5); S.sdown(); G.shake = Math.max(G.shake, 8); } } }
  function armored(b) { if (!b || b.dying) return false; if (b.type === 'cruiser' || (b.type === 'omega' && b.p === 2)) { if (b.exposeT > 0) return false; if (b.beam && !b.p2 && b.p === 1) return false; return true; } return false; }
  function dmgBoss(d, hx, hy) { var b = G.boss; if (!b || b.dying) return;
    if ((b.type === 'prism' || (b.type === 'omega' && b.p === 3)) && b.phaseT > 0) { fl(b.x, b.y - b.r - 12, 'ФАЗА', '#b06bff'); S.ghit(); return; }
    if (b.type === 'brood' && G.eggs.length > 0) d = Math.min(d, b.cfg.armorEggs);
    if (armored(b)) { d = Math.max(1, d - (b.tier >= 2 ? (b.cfg.armorT2 || b.cfg.armor || 2) : (b.cfg.armor || 1))); sparks(hx, hy, '#ff9e3d', 5, 170); }
    if (b.p2 || b.p >= 2) d = Math.max(1, Math.round(d * CFG.boss.p2Resist));
    b.hp -= d; b.flash = .12; S.hit(); burst(hx, hy, b.color, 5, 80); if (b.hp <= 0) killBoss(); }
  function killBoss() { var b = G.boss; if (!b || b.dying) return; b.dying = true; b.deathT = CFG.boss.death; b.deathFx = 0; b.beam = null; b.core = 0; b.phaseT = 0; b.stunT = 0;
    if (b.level >= CFG.boss.victoryLevel) b.final = true; G.bosses++; G.kills++; kScore(CFG.boss.pts, b.x, b.y - 18); addCombo(); fl(b.x, b.y - b.r - 24, 'БОСС УНИЧТОЖЕН', '#ffd75e', 1);
    for (var i = G.eggs.length - 1; i >= 0; i--) burst(G.eggs[i].x, G.eggs[i].y, '#9bec3a', 8, 90);
    for (var j = G.mines.length - 1; j >= 0; j--) burst(G.mines[j].x, G.mines[j].y, '#ff9e3d', 8, 90);
    for (var k = G.enemies.length - 1; k >= 0; k--) if (G.enemies[k].kind === 'drone') { burst(G.enemies[k].x, G.enemies[k].y, '#43c8ff', 8, 90); G.enemies.splice(k, 1); }
    G.eggs.length = 0; G.mines.length = 0; S.strike(); buzz([60, 40, 60]); G.shake = Math.max(G.shake, 10); hudBoss(true); }
  function bossHit(bo, bl) { if (bo.dying) return null; var outer = bo.r + 46 * Z + bl.r;
    if (Math.hypot(bl.x - bo.x, bl.y - bo.y) > outer && Math.hypot(bl.px - bo.x, bl.py - bo.y) > outer) return null;
    var dx = bl.x - bl.px, dy = bl.y - bl.py, steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 4));
    for (var s = 0; s <= steps; s++) { var t = s / steps, x = bl.px + dx * t, y = bl.py + dy * t, i;
      if (bo.guards.length && (bo.type === 'warden' || (bo.type === 'omega' && bo.p === 1))) for (i = 0; i < bo.guards.length; i++) if (Math.hypot(bo.guards[i].x - x, bo.guards[i].y - y) < bo.guards[i].r + bl.r) return { type: 'guard', idx: i, x: x, y: y };
      if (bo.crystals.length && bo.type === 'prism') for (i = 0; i < bo.crystals.length; i++) if (Math.hypot(bo.crystals[i].x - x, bo.crystals[i].y - y) < bo.crystals[i].r + bl.r) return { type: 'cr', idx: i, x: x, y: y };
      if (Math.hypot(x - bo.x, y - bo.y) < bo.r + bl.r * .6) return { type: 'body', x: x, y: y }; } return null; }
  function coreTap(b) { if (b.dying) return false;
    if ((b.type === 'warden' || (b.type === 'omega' && b.p === 1)) && b.weak > 0) { var Tw = b.type === 'omega' ? CFG.boss.types.omega : b.cfg; b.weak = 0;
      b.hp -= Tw.weakDmg + pk('dmg') * 2; b.flash = .14; kScore(Tw.weakPts, b.x, b.y - b.r - 14, 'ЯДРО'); addCombo(); ring(b.x, b.y, b.r, '#7fe9ff', .45);
      burst(b.x, b.y, '#7fe9ff', 20, 150); stop(CFG.hitstop.weak); S.weak(); buzz(35); if (b.hp <= 0) killBoss(); return true; }
    if (b.type === 'cruiser' || (b.type === 'omega' && b.p === 2)) { var Tc = b.type === 'omega' ? CFG.boss.types.omega : b.cfg;
      if (b.beam) { b.beam = null; b.beamsLeft = 0; b.core = 0; b.beamCd = ((b.p2 || b.p === 3) ? (Tc.beamCdP2 || Tc.beamCd) : Tc.beamCd) * .7;
        b.hp -= Tc.coreDmg + pk('dmg') * 2; b.flash = .14; kScore(Tc.beamPts, b.x, b.y - b.r - 14, 'ЛУЧ ПРЕРВАН'); addCombo(); ring(b.x, b.y, b.r, '#ff9e3d', .45);
        burst(b.x, b.y, '#ff9e3d', 22, 160); stop(CFG.hitstop.core); S.weak(); buzz(40); if (b.hp <= 0) killBoss(); return true; }
      if (b.exposeT > 0) { b.hp -= Tc.coreDmg + pk('dmg') * 2; b.flash = .14; kScore(Math.round(Tc.beamPts / 2), b.x, b.y - b.r - 14, 'ЯДРО'); addCombo();
        burst(b.x, b.y, '#ffd75e', 18, 140); stop(CFG.hitstop.core); S.weak(); if (b.hp <= 0) killBoss(); return true; } } return false; }

  /* ---------- волны и перки ---------- */
  function startWave(n) { G.wave = n; G.bossWave = false; G.phase = 'combat'; G.toSpawn = waveN(n); G.spawnT = .9; applyTier();
    fl(CX, CY - BR - 30, 'ВОЛНА ' + n, '#43c8ff', 1);
    if ((n - 1) % CFG.waves.hpStepEvery === 0 && n > 1) fl(CX, CY + BR + 34, 'РОЙ ПОКРЕПЧАЛ +' + hpB() + ' HP', '#9bec3a');
    if (n === CFG.red.startWave) fl(CX, CY + BR + 54, '⚠ КРАСНЫЕ ЗАЛПЫ: ' + redHP() + ' HP · БРОНЯ ' + redAR(), '#ff2d4f', 1);
    setText('#hud-wave', n); var w = $('#hud-wave-wrap'); if (w) w.classList.remove('boss'); S.wave(); hudBoss(true); }
  function groundAlive() { for (var i = 0; i < G.enemies.length; i++) if (G.enemies[i].kind !== 'over') return true; return false; }
  function cleared() { return G.toSpawn === 0 && G.queue.length === 0 && !groundAlive() && G.latched.length === 0; }
  function perkPool() { var id = bk().id; return CFG.perks.filter(function (p) { if (p.bk && p.bk !== id) return false; if (p.meta && !metaOK('perk', p.meta)) return false; return pk(p.id) < p.max; }); }
  function openChoice(kind) { G.phase = 'inter'; clearPtr(); if (kind === 'mile') G.pending = Math.max(0, G.pending - 1);
    setText('#bonus-kick', kind === 'boss' ? ('Боссов уничтожено: ' + G.bosses + ' из ' + CFG.boss.victoryLevel) : ('Рубеж ' + msT(G.mile) + ' очков' + (G.pending > 0 ? ' · в очереди ' + G.pending : '')));
    setText('#bonus-title', kind === 'boss' ? 'Трофеи босса: выбери усовершенствование' : 'Трофей снабжения: выбери усовершенствование');
    var av = perkPool(); if (!av.length) av = [CFG.perks[0]];
    var uniq = shuf(av.filter(function (p) { return !!p.bk; })), gen = shuf(av.filter(function (p) { return !p.bk; })), ch = [];
    if (uniq.length) ch.push(uniq[0]);
    for (var i = 0; i < gen.length && ch.length < 3; i++) ch.push(gen[i]);
    for (i = 1; i < uniq.length && ch.length < 3; i++) ch.push(uniq[i]);
    while (ch.length < 3) { var h = CFG.perks[0]; if (ch.indexOf(h) < 0) ch.push(h); else ch.push(CFG.perks[1] || h); }
    var html = ''; ch.forEach(function (p) { var lv = pk(p.id);
      html += '<button class="bonus' + (p.bk ? ' uniq' : '') + '" data-bonus="' + p.id + '"><span class="bi">' + p.icon + '</span><span class="bn">' + p.name + '</span><i class="b-sep"></i><span class="bd">' + p.desc + '</span>' +
        (lv ? '<span class="bl">уровень ' + lv + ' → ' + (lv + 1) + '</span>' : '') + (p.bk ? '<span class="btag">⌁ уникальное · ' + bk().name + '</span>' : '') + '</button>'; });
    var g = $('#bonus-grid'); if (g) g.innerHTML = html; show('#ov-bonus'); S.clear(); }
  var bg0 = $('#bonus-grid');
  if (bg0) bg0.addEventListener('click', function (e) { var b = e.target.closest('.bonus'); if (!b || state !== 'play') return;
    var id = b.getAttribute('data-bonus'); G.perks[id] = pk(id) + 1; G.run.perks++;
    if (id === 'hull') { G.maxHp += 2; G.hp = Math.min(G.maxHp, G.hp + 2); }
    if (id === 'energy') G.energy = Math.min(maxE(), G.energy + 25); if (id === 'turret') G.turretT = .4;
    S.power(); buzz(18);
    if (G.pending > 0) { openChoice('mile'); return; }
    if (G.after === 'nextWave') { hideAll(); startWave(G.wave + 1); } else { G.phase = 'combat'; hideAll(); } hudAlt(); });

  /* ---------- оружие ---------- */
  function bulletBase() { var base = bk().dmg + pk('dmg'); if (G.stim > 0) base *= 2; var crit = pk('crit') && Math.random() < .15 * pk('crit'), sp = gSpd(), rg = gRange();
    return { dmg: crit ? base * 2 : base, crit: crit, spd: sp, r: bk().br * (1 + .4 * pk('big')), life: rg / sp, splashR: pk('splash') ? (28 + 8 * pk('splash')) * Z : 0, splashDmg: 1, pierce: pk('pierce'), hom: pk('homing') * 1.1, col: crit ? '#fff' : '#ffd75e' }; }
  function spawnBullet(ang, s, vid) { if (G.bullets.length > CFG.fx.bulletCap) return; var md = BR * .95, x = CX + Math.cos(ang) * md, y = CY + Math.sin(ang) * md;
    var b = { x: x, y: y, px: x, py: y, vx: Math.cos(ang) * s.spd, vy: Math.sin(ang) * s.spd, spd: s.spd, dmg: s.dmg, r: s.r, life: s.life, splashR: s.splashR,
      splashDmg: s.splashDmg, pierce: s.pierce, hom: s.hom, col: s.col, crit: s.crit, volley: vid, touched: false, rocket: !!s.rocket, heat: 0, trail: [], trailMax: s.rocket ? CFG.rocket.trail : 4, puffT: 0 };
    if (b.rocket) { var R = CFG.rocket; b.accel = R.accel * Z * (1 + .3 * pk('afterburn')); b.spdMax = R.spdMax * Z; b.acquire = R.acquire * Z * (1 + .18 * pk('afterburn')); b.turn = R.turn; b.turnClose = R.turnClose; }
    G.bullets.push(b); var v = G.volleys[vid]; if (v) v.pending++; }
  function rocketTarget(b) { var best = null, bd = 1e9, i, d;
    for (i = 0; i < G.enemies.length; i++) { var e = G.enemies[i]; if (e.st === 'burrow') continue; d = Math.hypot(e.x - b.x, e.y - b.y); if (d < bd) { bd = d; best = e; } }
    if (G.boss && !G.boss.dying) { d = Math.hypot(G.boss.x - b.x, G.boss.y - b.y); if (d < bd) { bd = d; best = G.boss; } }
    for (i = 0; i < G.mines.length; i++) { d = Math.hypot(G.mines[i].x - b.x, G.mines[i].y - b.y); if (d < bd) { bd = d; best = G.mines[i]; } }
    for (i = 0; i < G.reds.length; i++) { d = Math.hypot(G.reds[i].x - b.x, G.reds[i].y - b.y); if (d < bd) { bd = d; best = G.reds[i]; } } return best ? { o: best, d: bd } : null; }
  function upRocket(b, dt) { var rt = rocketTarget(b), close = 0, sp = Math.hypot(b.vx, b.vy), cur = Math.atan2(b.vy, b.vx);
    if (rt && rt.d < b.acquire) { close = cl(1 - rt.d / b.acquire, 0, 1); var want = Math.atan2(rt.o.y - b.y, rt.o.x - b.x), df = wrap(want - cur), turn = (b.turn + b.turnClose * close) * dt;
      cur += cl(df, -turn, turn); sp = Math.min(b.spdMax, sp + b.accel * (.3 + 1.7 * close) * dt); } else sp = Math.min(b.spdMax, sp + b.accel * .28 * dt);
    b.vx = Math.cos(cur) * sp; b.vy = Math.sin(cur) * sp; b.spd = sp; b.heat = close;
    b.trail.push({ x: b.x, y: b.y }); if (b.trail.length > b.trailMax) b.trail.shift();
    b.puffT -= dt; if (b.puffT <= 0) { b.puffT = CFG.rocket.puff; puff(b.x - Math.cos(cur) * b.r, b.y - Math.sin(cur) * b.r, close > .55 ? '#fff2c0' : '#ff9e3d', cur + Math.PI, .5, 60 + 140 * close); if (close > .7 && Math.random() < .35) S.burn(); } }
  function volleyEnd(b) { var v = G.volleys[b.volley]; if (!v) return; v.pending--;
    if (v.pending <= 0) { if (!v.touched && !v.pen && !v.noPen && !harvest()) { v.pen = true; addScore(CFG.score.miss, cl(b.x, 14, W - 14), cl(b.y, 14, H - 14), CFG.score.miss); halveC(); } delete G.volleys[b.volley]; } }
  function fireAt(x, y) { if (state !== 'play' || G.phase !== 'combat') return; var ang = Math.atan2(y - CY, x - CX); G.aim = ang;
    var st = bulletBase(), boost = G.boost, B = boost ? CFG.boosts[boost] : null, vid = ++G.vseq;
    G.volleys[vid] = { touched: false, pen: false, pending: 0, noPen: false };
    function shoot(a, mods) { var s = { dmg: st.dmg, crit: st.crit, spd: st.spd, r: st.r, life: st.life, splashR: st.splashR, splashDmg: st.splashDmg, pierce: st.pierce, hom: st.hom, col: st.col, rocket: false };
      if (mods) for (var k in mods) s[k] = mods[k]; if (s.range) s.life = s.range / s.spd; spawnBullet(a, s, vid); }
    if (boost === 'buckshot') { var n = B.pellets; for (var i = 0; i < n; i++) shoot(ang + (i - (n - 1) / 2) * (B.spread * 2 / (n - 1)) + (Math.random() - .5) * .05, { r: Math.max(2.2, st.r * .7), col: B.color, range: B.range * Z }); S.buck(); }
    else if (boost === 'mjolnir') { shoot(ang, { dmg: st.dmg + B.dmgBonus, r: st.r * 1.7, col: B.color, splashR: B.splash * Z, splashDmg: st.dmg + B.dmgBonus, rocket: true, spd: B.spd * (1 + .25 * pk('spd')), life: 3.2 }); S.rocket(); }
    else if (boost === 'squall') { var n2 = B.pellets; for (var j = 0; j < n2; j++) shoot(ang + (j - (n2 - 1) / 2) * B.spread, { col: B.color }); S.shoot(); }
    else if (boost === 'cyclone') { shoot(ang, { col: B.color }); for (var k2 = 0; k2 < B.ring; k2++) shoot(k2 * (TAU / B.ring), { col: B.color, r: Math.max(2.4, st.r * .8), life: st.life * .75 }); S.cyc(); }
    else { shoot(ang, null); if (st.crit) S.crit(); else S.shoot(); }
    var tw = pk('twin'); for (var t = 0; t < tw; t++) shoot(ang + (t % 2 ? 1 : -1) * (.07 + .03 * t), null);
    G.muzzle = { ang: ang, t: .09 }; G.recoil = 1;
    if (boost) { G.ammo--; if (G.ammo <= 0) { var col = B.color; G.boost = null; G.ammo = 0; fl(CX, CY - BR - 24, 'БОЕЗАПАС ПУСТ', col); S.empty(); buzz(12); } }
    burst(CX + Math.cos(ang) * BR, CY + Math.sin(ang) * BR, '#ffd75e', 3, 60); hudWeapon(); }
  function splashE(b, x, y, skip) { if (!b.splashR) return; for (var i = G.enemies.length - 1; i >= 0; i--) { var e = G.enemies[i]; if (e === skip || e.st === 'burrow') continue; if (Math.hypot(e.x - x, e.y - y) <= b.splashR + e.r) dmgEnemy(e, b.splashDmg, x, y); } }
  function splashB(b, x, y, body) { var bo = G.boss; if (!bo || bo.dying || !b.splashR) return; var i;
    if (bo.guards.length) for (i = bo.guards.length - 1; i >= 0; i--) if (Math.hypot(bo.guards[i].x - x, bo.guards[i].y - y) <= b.splashR) dmgGuard(bo, i, b.splashDmg, bo.guards[i].x, bo.guards[i].y);
    if (bo.crystals.length) for (i = bo.crystals.length - 1; i >= 0; i--) if (Math.hypot(bo.crystals[i].x - x, bo.crystals[i].y - y) <= b.splashR) dmgCr(bo, i, b.splashDmg, bo.crystals[i].x, bo.crystals[i].y);
    if (body && Math.hypot(bo.x - x, bo.y - y) <= b.splashR + bo.r) dmgBoss(b.splashDmg, bo.x, bo.y); }
  function hitScan(b, x, y) { var i;
    for (i = G.reds.length - 1; i >= 0; i--) if (Math.hypot(G.reds[i].x - x, G.reds[i].y - y) < G.reds[i].r + b.r) { redDmg(i, b.dmg, b.crit); return 'red'; }
    for (i = G.eshots.length - 1; i >= 0; i--) if (Math.hypot(G.eshots[i].x - x, G.eshots[i].y - y) < G.eshots[i].r + b.r) { killShot(i); return 'shot'; }
    for (i = G.mines.length - 1; i >= 0; i--) { var m = G.mines[i]; if (Math.hypot(m.x - x, m.y - y) < m.r + b.r) { m.hp -= b.dmg; m.flash = .12; if (m.hp <= 0) killMine(i, false); else { S.ghit(); sparks(x, y, '#ff9e3d', 3, 120); } return 'mine'; } }
    for (i = G.eggs.length - 1; i >= 0; i--) { var g = G.eggs[i]; if (Math.hypot(g.x - x, g.y - y) < g.r + b.r) { g.hp -= b.dmg; g.flash = .12; if (g.hp <= 0) killEgg(i); else { S.ghit(); burst(x, y, '#9bec3a', 4, 60); } return 'egg'; } }
    for (i = G.enemies.length - 1; i >= 0; i--) { var e = G.enemies[i]; if (e.st === 'burrow') continue; if (Math.hypot(e.x - x, e.y - y) < e.r + b.r) { dmgEnemy(e, b.dmg, x, y); return 'enemy'; } }
    if (G.boss && !G.boss.dying) { var hr = bossHit(G.boss, b);
      if (hr) { if (hr.type === 'guard') dmgGuard(G.boss, hr.idx, b.dmg, hr.x, hr.y); else if (hr.type === 'cr') dmgCr(G.boss, hr.idx, b.dmg, hr.x, hr.y);
        else { var bo = G.boss, bonus = 0;
          if ((bo.type === 'cruiser' || (bo.type === 'omega' && bo.p === 2)) && bo.beam) { var Tc = bo.type === 'omega' ? CFG.boss.types.omega : bo.cfg; bonus = Tc.coreDmg;
            bo.beam = null; bo.beamsLeft = 0; bo.core = 0; bo.beamCd = ((bo.p2 || bo.p === 3) ? (Tc.beamCdP2 || Tc.beamCd) : Tc.beamCd) * .7;
            kScore(Tc.beamPts, bo.x, bo.y - bo.r - 14, 'ЛУЧ ПРЕРВАН'); S.weak(); stop(CFG.hitstop.core); }
          if (bo.type === 'warden' && bo.weak > 0) { bonus += bo.cfg.weakDmg; bo.weak = 0; kScore(bo.cfg.weakPts, bo.x, bo.y - bo.r - 14, 'ЯДРО'); S.weak(); }
          dmgBoss(b.dmg + bonus, hr.x, hr.y); } return 'boss'; } } return false; }
  function upBullets(dt) { for (var i = G.bullets.length - 1; i >= 0; i--) { var b = G.bullets[i]; b.px = b.x; b.py = b.y;
      if (b.rocket) upRocket(b, dt);
      else { if (b.hom) { var tx = null, td = 1e9, j;
          for (j = 0; j < G.enemies.length; j++) { var e0 = G.enemies[j]; if (e0.st === 'burrow') continue; var d0 = Math.hypot(e0.x - b.x, e0.y - b.y); if (d0 < td) { td = d0; tx = e0; } }
          if (G.boss && !G.boss.dying) { var d1 = Math.hypot(G.boss.x - b.x, G.boss.y - b.y); if (d1 < td) { td = d1; tx = G.boss; } }
          if (tx && td < 260) { var want = Math.atan2(tx.y - b.y, tx.x - b.x), cur = Math.atan2(b.vy, b.vx), df = wrap(want - cur), mx = b.hom * dt; df = cl(df, -mx, mx); cur += df; b.vx = Math.cos(cur) * b.spd; b.vy = Math.sin(cur) * b.spd; } }
        b.trail.push({ x: b.x, y: b.y }); if (b.trail.length > b.trailMax) b.trail.shift(); }
      b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      if (b.life <= 0 || b.x < -40 || b.x > W + 40 || b.y < -40 || b.y > H + 40) { if (b.rocket) burst(b.x, b.y, '#ff9e3d', 6, 80); volleyEnd(b); G.bullets.splice(i, 1); continue; }
      var res = hitScan(b, b.x, b.y);
      if (res) { b.touched = true; if (b.splashR) { ring(b.x, b.y, 6, b.col, .3); splashE(b, b.x, b.y, null); splashB(b, b.x, b.y, res === 'boss'); }
        if (b.rocket) { burst(b.x, b.y, '#ffd75e', 14, 150); sparks(b.x, b.y, '#fff', 8, 220); ring(b.x, b.y, 8, '#ff9e3d', .3); decal(b.x, b.y, b.r * 4, 'rgba(14,10,6,.45)', 'scorch'); G.shake = Math.max(G.shake, 3); }
        var vv = G.volleys[b.volley]; if (vv) vv.touched = true;
        if (b.pierce > 0 && !b.rocket && res !== 'boss') b.pierce--; else { volleyEnd(b); G.bullets.splice(i, 1); continue; } }
      if (b.touched) { var v2 = G.volleys[b.volley]; if (v2) v2.touched = true; } } }
  function upMBul(dt) { for (var i = G.mbul.length - 1; i >= 0; i--) { var b = G.mbul[i]; b.px = b.x; b.py = b.y; b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
    if (b.life <= 0 || b.x < 0 || b.x > W || b.y < 0 || b.y > H) { G.mbul.splice(i, 1); continue; }
    if (hitScan({ x: b.x, y: b.y, px: b.px, py: b.py, r: b.r, dmg: b.dmg, crit: false, splashR: 0, pierce: 0 }, b.x, b.y)) { sparks(b.x, b.y, '#ffd75e', 3, 110); G.mbul.splice(i, 1); } } }
  function upTurret(dt) { var lv = pk('turret'); if (!lv) return; G.turretT -= dt; if (G.turretT > 0) return; G.turretT = Math.max(.5, 1.8 - .4 * (lv - 1));
    var tx = null, td = 1e9, i; for (i = 0; i < G.enemies.length; i++) { var e = G.enemies[i]; if (e.st === 'burrow' || e.kind === 'over') continue; var d = Math.hypot(e.x - CX, e.y - CY); if (d < td) { td = d; tx = e; } }
    if (!tx && G.boss && !G.boss.dying) tx = G.boss; if (!tx) return;
    var ang = Math.atan2(tx.y - CY, tx.x - CX), st = bulletBase(), vid = ++G.vseq; G.volleys[vid] = { touched: false, pen: false, pending: 0, noPen: true };
    spawnBullet(ang, { dmg: Math.max(1, st.dmg), spd: st.spd, r: st.r * .85, life: st.life, splashR: 0, splashDmg: 1, pierce: 0, hom: 1.6, col: '#3ddc84' }, vid); S.turret(); }

  /* ---------- альтернативный огонь ---------- */
  function altReady() { return state === 'play' && G.phase === 'combat' && G.altCd <= 0 && G.energy >= altCost(); }
  function useAlt(x, y) { if (state !== 'play' || G.phase !== 'combat') return; if (G.altCd > 0) { S.deny(); return; }
    var cost = altCost(); if (G.energy < cost) { fl(CX, CY - BR - 40, 'МАЛО ЭНЕРГИИ', '#ffb020'); S.deny(); return; }
    var A = bk().alt, ang = (x === undefined) ? G.aim : Math.atan2(y - CY, x - CX); G.aim = ang; G.energy -= cost; G.altCd = A.cd; G.run.alts++;
    if (A.kind === 'nova') altNova(A); else if (A.kind === 'lance') altLance(A, ang); else if (A.kind === 'mortar') altMortar(A);
    else if (A.kind === 'marines') callMarines(A.count + pk('marine_squad')); else if (A.kind === 'chain') altChain(A, ang); else if (A.kind === 'barrier') altDome(A);
    if (cost > 0) fl(CX + Math.cos(ang) * (BR + 24), CY + Math.sin(ang) * (BR + 24), '−' + cost, '#ff9e3d'); stop(CFG.hitstop.alt); hudAlt(); }
  function redsIn(x, y, r) { for (var i = G.reds.length - 1; i >= 0; i--) if (Math.hypot(G.reds[i].x - x, G.reds[i].y - y) <= r) redDown(i, 'АЛЬТ'); }
  function novaWave(R, dmg, push, quiet) { G.novas.push({ life: .55, max: .55, R: R }); ring(CX, CY, BR + 4, '#b06bff', .5);
    for (var i = G.enemies.length - 1; i >= 0; i--) { var e = G.enemies[i]; if (e.st === 'burrow') continue; var d = Math.hypot(e.x - CX, e.y - CY);
      if (d < R + e.r) { var a = Math.atan2(e.y - CY, e.x - CX); e.x += Math.cos(a) * push; e.y += Math.sin(a) * push; dmgEnemy(e, dmg, e.x, e.y); } }
    for (i = G.eshots.length - 1; i >= 0; i--) if (Math.hypot(G.eshots[i].x - CX, G.eshots[i].y - CY) < R) killShot(i);
    for (i = G.mines.length - 1; i >= 0; i--) if (Math.hypot(G.mines[i].x - CX, G.mines[i].y - CY) < R) killMine(i, false);
    redsIn(CX, CY, R); var b = G.boss;
    if (b && !b.dying) { if (b.guards.length) for (i = b.guards.length - 1; i >= 0; i--) if (Math.hypot(b.guards[i].x - CX, b.guards[i].y - CY) < R) dmgGuard(b, i, dmg, b.guards[i].x, b.guards[i].y);
      if (b.crystals.length) for (i = b.crystals.length - 1; i >= 0; i--) if (Math.hypot(b.crystals[i].x - CX, b.crystals[i].y - CY) < R) dmgCr(b, i, dmg, b.crystals[i].x, b.crystals[i].y);
      if (G.boss && Math.hypot(b.x - CX, b.y - CY) < R + b.r) dmgBoss(dmg, b.x, b.y); }
    burst(CX, CY, '#b06bff', quiet ? 14 : 26, quiet ? 150 : 220); sparks(CX, CY, '#e9effc', quiet ? 6 : 14, 260);
    if (quiet) S.echo(); else { S.nova(); G.shake = Math.max(G.shake, 8); buzz([25, 15, 35]); } }
  function altNova(A) { var R = A.radius * (1 + .18 * pk('nova_radius')), dmg = A.dmg + pk('dmg'), echo = pk('nova_echo');
    novaWave(R, dmg, A.push, false); fl(CX, CY - BR - 40, 'УДАРНАЯ ВОЛНА' + (echo ? ' ×' + (echo + 1) : ''), '#b06bff', 1);
    for (var k = 1; k <= echo; k++) G.echoes.push({ t: .35 * k, R: R, dmg: Math.max(1, Math.round(dmg * .6)), push: A.push * .6 }); }
  function upEchoes(dt) { for (var i = G.echoes.length - 1; i >= 0; i--) { var e = G.echoes[i]; e.t -= dt; if (e.t <= 0) { G.echoes.splice(i, 1); novaWave(e.R, e.dmg, e.push, true); } } }
  function lanceBeam(A, ang, dmg) { var len = Math.max(W, H) * 1.3, x2 = CX + Math.cos(ang) * len, y2 = CY + Math.sin(ang) * len,
      x1 = CX + Math.cos(ang) * BR * .9, y1 = CY + Math.sin(ang) * BR * .9, w = A.width * (1 + .3 * pk('lance_width')), i;
    G.lances.push({ x1: x1, y1: y1, x2: x2, y2: y2, life: .3, max: .3, w: w });
    for (i = G.enemies.length - 1; i >= 0; i--) { var e = G.enemies[i]; if (e.st === 'burrow') continue; if (seg(e.x, e.y, x1, y1, x2, y2) < w / 2 + e.r) dmgEnemy(e, dmg, e.x, e.y); }
    for (i = G.eshots.length - 1; i >= 0; i--) if (seg(G.eshots[i].x, G.eshots[i].y, x1, y1, x2, y2) < w / 2 + G.eshots[i].r) killShot(i);
    for (i = G.mines.length - 1; i >= 0; i--) if (seg(G.mines[i].x, G.mines[i].y, x1, y1, x2, y2) < w / 2 + G.mines[i].r) killMine(i, false);
    for (i = G.eggs.length - 1; i >= 0; i--) if (seg(G.eggs[i].x, G.eggs[i].y, x1, y1, x2, y2) < w / 2 + G.eggs[i].r) killEgg(i);
    for (i = G.reds.length - 1; i >= 0; i--) if (seg(G.reds[i].x, G.reds[i].y, x1, y1, x2, y2) < w / 2 + G.reds[i].r) redDown(i, 'КОПЬЁ');
    var b = G.boss; if (b && !b.dying) { if (b.guards.length) for (i = b.guards.length - 1; i >= 0; i--) if (seg(b.guards[i].x, b.guards[i].y, x1, y1, x2, y2) < w / 2 + b.guards[i].r) dmgGuard(b, i, dmg, b.guards[i].x, b.guards[i].y);
      if (b.crystals.length) for (i = b.crystals.length - 1; i >= 0; i--) if (seg(b.crystals[i].x, b.crystals[i].y, x1, y1, x2, y2) < w / 2 + b.crystals[i].r) dmgCr(b, i, dmg, b.crystals[i].x, b.crystals[i].y);
      if (G.boss && seg(b.x, b.y, x1, y1, x2, y2) < w / 2 + b.r) dmgBoss(dmg, b.x, b.y); }
    for (i = 0; i < 10; i++) { var t = i / 10; sparks(x1 + (x2 - x1) * t * .5, y1 + (y2 - y1) * t * .5, '#ffd9a0', 2, 120); } }
  function altLance(A, ang) { var dmg = A.dmg + pk('dmg'), extra = pk('lance_twin'); lanceBeam(A, ang, dmg);
    for (var k = 1; k <= extra; k++) { var off = .18 * k; lanceBeam(A, ang + off, dmg); lanceBeam(A, ang - off, dmg); }
    fl(CX, CY - BR - 40, 'КОПЬЁ' + (extra ? ' ×' + (1 + extra * 2) : ''), '#ff9e3d', 1); S.lance(); G.shake = Math.max(G.shake, 5); buzz(20); }
  function altMortar(A) { var tg = [], i, shells = A.shells + pk('mortar_shells');
    for (i = 0; i < G.enemies.length; i++) { var e = G.enemies[i]; if (e.st === 'burrow' || e.kind === 'over') continue; tg.push(e); }
    if (G.boss && !G.boss.dying) tg.push(G.boss); for (i = 0; i < G.reds.length; i++) tg.push(G.reds[i]);
    tg.sort(function (a, b) { return Math.hypot(a.x - CX, a.y - CY) - Math.hypot(b.x - CX, b.y - CY); });
    for (i = 0; i < shells; i++) { var t = tg[i % Math.max(1, tg.length)], tx = t ? t.x + rnd(-16, 16) : CX + rnd(-160, 160), ty = t ? t.y + rnd(-16, 16) : CY + rnd(-120, 120);
      G.mortars.push({ x: CX, y: CY, sx: CX, sy: CY, tx: cl(tx, 20, W - 20), ty: cl(ty, 20, H - 20), t: 0, dur: .55 + i * .1, dmg: A.dmg + pk('dmg'), R: A.radius }); }
    fl(CX, CY - BR - 40, 'ЗАЛП ×' + shells, '#9bec3a', 1); S.mortar(); G.shake = Math.max(G.shake, 4); buzz(20); }
  function upMortars(dt) { for (var i = G.mortars.length - 1; i >= 0; i--) { var m = G.mortars[i]; m.t += dt; var p = Math.min(1, m.t / m.dur);
      m.x = m.sx + (m.tx - m.sx) * p; m.y = m.sy + (m.ty - m.sy) * p - Math.sin(p * Math.PI) * 70;
      if (p >= 1) { G.mortars.splice(i, 1); burst(m.tx, m.ty, '#ff9e3d', 20, 170); sparks(m.tx, m.ty, '#ffd75e', 10, 220); ring(m.tx, m.ty, 10, '#ff9e3d', .4);
        decal(m.tx, m.ty, m.R * .6, 'rgba(16,10,6,.5)', 'scorch');
        for (var j = G.enemies.length - 1; j >= 0; j--) { var e = G.enemies[j]; if (e.st === 'burrow') continue; if (Math.hypot(e.x - m.tx, e.y - m.ty) <= m.R + e.r) dmgEnemy(e, m.dmg, e.x, e.y); }
        for (j = G.eshots.length - 1; j >= 0; j--) if (Math.hypot(G.eshots[j].x - m.tx, G.eshots[j].y - m.ty) < m.R) killShot(j);
        for (j = G.mines.length - 1; j >= 0; j--) if (Math.hypot(G.mines[j].x - m.tx, G.mines[j].y - m.ty) < m.R) killMine(j, false);
        redsIn(m.tx, m.ty, m.R); var b = G.boss; if (b && !b.dying && Math.hypot(b.x - m.tx, b.y - m.ty) < m.R + b.r) dmgBoss(m.dmg, b.x, b.y);
        var burn = pk('mortar_burn'); if (burn) G.fires.push({ x: m.tx, y: m.ty, R: m.R * .8, life: 3, max: 3, dps: 1 + burn, tick: 0 });
        S.boom(); G.shake = Math.max(G.shake, 6); } } }
  function upFires(dt) { for (var i = G.fires.length - 1; i >= 0; i--) { var f = G.fires[i]; f.life -= dt; f.tick -= dt; if (f.life <= 0) { G.fires.splice(i, 1); continue; }
      if (f.tick <= 0) { f.tick = .45; for (var j = G.enemies.length - 1; j >= 0; j--) { var e = G.enemies[j]; if (e.st === 'burrow') continue; if (Math.hypot(e.x - f.x, e.y - f.y) <= f.R + e.r) dmgEnemy(e, f.dps, e.x, e.y); }
        var b = G.boss; if (b && !b.dying && Math.hypot(b.x - f.x, b.y - f.y) < f.R + b.r) dmgBoss(f.dps, b.x, b.y); }
      if (Math.random() < .5) puff(f.x + rnd(-f.R * .6, f.R * .6), f.y + rnd(-f.R * .6, f.R * .6), '#ff9e3d', -Math.PI / 2, .6, 40); } }
  function altChain(A, ang) { var pool = [], i, jumps = A.jumps + 2 * pk('chain_jumps'), st = pk('chain_stun');
    for (i = 0; i < G.enemies.length; i++) { var e = G.enemies[i]; if (e.st === 'burrow') continue; pool.push(e); }
    for (i = 0; i < G.mines.length; i++) pool.push(G.mines[i]); for (i = 0; i < G.reds.length; i++) pool.push(G.reds[i]);
    if (G.boss && !G.boss.dying) pool.push(G.boss);
    var start = null, bd = 1e9; for (i = 0; i < pool.length; i++) { var o = pool[i], sc = Math.hypot(o.x - CX, o.y - CY) + Math.abs(wrap(Math.atan2(o.y - CY, o.x - CX) - ang)) * 160; if (sc < bd) { bd = sc; start = o; } }
    var pts = [{ x: CX, y: CY }], cur = start, used = [], dmg = A.dmg + pk('dmg') + st;
    for (var j = 0; j < jumps && cur; j++) { pts.push({ x: cur.x, y: cur.y }); used.push(cur);
      var ri = G.reds.indexOf(cur); if (ri >= 0) redDown(ri, 'МОЛНИЯ');
      else { var mi = G.mines.indexOf(cur); if (mi >= 0) killMine(mi, false); else if (G.enemies.indexOf(cur) >= 0) { dmgEnemy(cur, dmg, cur.x, cur.y); cur.stunT = (A.stun || .5) + .6 * st; } else if (cur === G.boss) dmgBoss(dmg, cur.x, cur.y); }
      var next = null, nd = A.reach; for (i = 0; i < pool.length; i++) { var c2 = pool[i]; if (used.indexOf(c2) >= 0) continue; if (c2.hp !== undefined && c2.hp <= 0) continue; var d = Math.hypot(c2.x - cur.x, c2.y - cur.y); if (d < nd) { nd = d; next = c2; } } cur = next; }
    if (pts.length > 1) { G.chains.push({ pts: pts, life: .3, max: .3 }); S.chain(); G.shake = Math.max(G.shake, 5); buzz(25); fl(CX, CY - BR - 40, 'МОЛНИЯ ×' + (pts.length - 1), '#ff6bff', 1); }
    else { fl(CX, CY - BR - 40, 'НЕТ ЦЕПИ', '#ffb020'); S.deny(); } }
  function altDome(A) { var dur = A.dur + 1.5 * pk('barrier_dur'); G.dome = { life: dur, max: dur, R: domeR(), ph: 0, tick: 0 };
    S.dome(); ring(CX, CY, domeR(), '#9bec3a', .6); burst(CX, CY, '#9bec3a', 24, 200); fl(CX, CY - BR - 40, 'КУПОЛ ' + dur.toFixed(1) + 'С', '#9bec3a', 1); buzz([25, 20, 40]); }

  /* ---------- тапы ---------- */
  function latchedPos(L) { var R = BR + 7 * Z; return { x: CX + Math.cos(L.ang) * R, y: CY + Math.sin(L.ang) * R }; }
  function collect(i) { var c = G.crates[i]; G.crates.splice(i, 1); var tb = CFG.crates.tap, pts = Math.round(cl(tb.max - c.age * tb.decay, tb.min, tb.max));
    addScore(pts, c.x, c.y - 26, '+' + pts, CFG.crates.colors[c.kind] || '#ffd75e'); activate(c); S.tap(); buzz(15); ring(c.x, c.y, 10, CFG.crates.colors[c.kind] || '#ffd75e', .35);
    if (G.chain.t > 0) G.chain.n++; else G.chain.n = 1; G.chain.t = CFG.crates.chainWindow;
    if (G.chain.n >= CFG.crates.chainGoal) { G.chain.n = 0; G.chain.t = 0; addScore(CFG.crates.chainBonus, CX, CY - BR - 50, '+' + CFG.crates.chainBonus, '#ffd75e'); burst(CX, CY - BR, '#ffd75e', 18, 130); S.chainB(); buzz([20, 20, 40]); } }
  function rip(i) { var L = G.latched[i], p = latchedPos(L); G.latched.splice(i, 1); kScore(CFG.enemies.clinger.pts, p.x, p.y - 12, 'СОРВАН'); addCombo(); G.kills++;
    burst(p.x, p.y, '#9bec3a', 14, 130); sparks(p.x, p.y, '#9bec3a', 6, 160); stop(CFG.hitstop.rip); S.rip(); buzz(30); G.shake = Math.max(G.shake, 5); }
  function golden(i) { var e = G.enemies[i]; G.enemies.splice(i, 1); kScore(CFG.golden.pts, e.x, e.y - 14, 'ЗОЛОТО'); addCombo(); G.kills++;
    for (var k = 0; k < CFG.golden.crates; k++) spawnCrate(e.x + rnd(-26, 26), e.y + rnd(-26, 26), true);
    burst(e.x, e.y, '#ffd75e', 24, 160); ring(e.x, e.y, 12, '#ffd75e', .5); stop(CFG.hitstop.golden); S.gold(); buzz([25, 20, 25]); }
  function isBunker(x, y) { return Math.hypot(x - CX, y - CY) <= BR * 1.2 + PAD * .5; }
  function handleTap(x, y) { var i;
    for (i = G.latched.length - 1; i >= 0; i--) { var p = latchedPos(G.latched[i]); if (Math.hypot(p.x - x, p.y - y) <= CFG.clinger.tapR * Z + PAD) { rip(i); return true; } }
    if (isBunker(x, y)) { useAlt(); return true; }
    var cr = CFG.crates.tapR * Z * (1 + .4 * pk('magnet')) + PAD;
    for (i = G.crates.length - 1; i >= 0; i--) if (Math.hypot(G.crates[i].x - x, G.crates[i].y - y) <= cr) { collect(i); return true; }
    for (i = G.enemies.length - 1; i >= 0; i--) { var e = G.enemies[i]; if (e.golden && Math.hypot(e.x - x, e.y - y) <= e.r + 12 * Z + PAD) { golden(i); return true; } }
    for (i = G.mines.length - 1; i >= 0; i--) if (Math.hypot(G.mines[i].x - x, G.mines[i].y - y) <= G.mines[i].r + 12 * Z + PAD) { killMine(i, true); return true; }
    for (i = G.eshots.length - 1; i >= 0; i--) if (Math.hypot(G.eshots[i].x - x, G.eshots[i].y - y) <= G.eshots[i].r + 10 * Z + PAD) { killShot(i); stop(CFG.hitstop.shot); S.tap(); buzz(12); return true; }
    var b = G.boss; if (b && !b.dying && Math.hypot(b.x - x, b.y - y) <= b.r * 1.05 + PAD && coreTap(b)) return true; return false; }
  function hint(x, y, col, dbl) { hints.push({ x: x, y: y, life: dbl ? .42 : .3, max: dbl ? .42 : .3, col: col, dbl: !!dbl }); if (hints.length > 10) hints.shift(); }
  function isDouble(x, y, now) { if (!tap.t) return false; var dt = now - tap.t; if (dt > 300 || dt < 45 || tap.held > 260) return false; return Math.hypot(x - tap.x, y - tap.y) <= 44; }

  /* ---------- урон ---------- */
  function deathFx(e) { var C = CFG.enemies[e.kind];
    if (e.kind === 'bane') { burst(e.x, e.y, C.c2, 16, 150); sparks(e.x, e.y, '#d6ff9b', 8, 180); decal(e.x, e.y, e.r * 2.6, 'rgba(155,236,58,.18)', 'acid'); }
    else if (e.kind === 'roach') { burst(e.x, e.y, C.c2, 12, 120); shards(e.x, e.y, '#6a8a3a', 8, 140); decal(e.x, e.y, e.r * 2, 'rgba(10,14,8,.5)', 'scorch'); }
    else if (e.kind === 'hydra') { burst(e.x, e.y, C.c2, 12, 130); sparks(e.x, e.y, C.c2, 8, 200); }
    else burst(e.x, e.y, e.kind === 'over' ? '#d3b3ff' : (C ? C.c2 : '#b06bff'), 10, 110); }
  function hurtBunker(d, x, y, pierce) { var ar = pk('armor'); if (ar && !pierce) d = Math.max(1, d - ar);
    G.hp = Math.max(0, G.hp - d); G.run.dmg += d; G.shake = Math.max(G.shake, 11); S.hurt(); buzz(50);
    fl(CX, CY - BR - 12, '-' + d + ' ПРОЧН.', '#ff4d61'); addScore(CFG.score.damageTaken, CX, CY - BR - 30, CFG.score.damageTaken);
    breakC(); burst(x, y, '#ff9e3d', 16, 120); sparks(x, y, '#ffd75e', 8, 200); decal(x, y, 18 * Z + 8, 'rgba(16,8,6,.5)', 'scorch');
    var th = pk('thorns'); if (th) { ring(CX, CY, BR + 10, '#7fe9ff', .4); S.thorns();
      for (var i = G.enemies.length - 1; i >= 0; i--) { var e = G.enemies[i]; if (e.st === 'burrow') continue; if (Math.hypot(e.x - CX, e.y - CY) <= 90 * Z + e.r) dmgEnemy(e, 2 * th, e.x, e.y); } } }
  function dmgEnemy(e, d, x, y) { if (e.st === 'burrow') return;
    if (e.shield > 0) { e.shield--; e.flash = .12; S.ghit(); sparks(x, y, '#b06bff', 6, 170); fl(e.x, e.y - e.r - 10, 'ЭГИДА', '#b06bff'); return; }
    if (pk('chill')) e.slow = 1.5; e.hp -= d; e.flash = .12;
    if (e.hp <= 0) { G.kills++; kScore(e.pts, e.x, e.y - 12); addCombo(); deathFx(e); S.kill(); var idx = G.enemies.indexOf(e); if (idx >= 0) G.enemies.splice(idx, 1);
      var boom = pk('boom'); if (boom) { ring(e.x, e.y, 8, '#ff9e3d', .3); S.boom();
        for (var i = G.enemies.length - 1; i >= 0; i--) { var o = G.enemies[i]; if (o.st === 'burrow') continue; if (Math.hypot(o.x - e.x, o.y - e.y) <= 55 * Z + o.r) dmgEnemy(o, boom, o.x, o.y); } }
      var lc = pk('leech'); if (lc) { G.leech++; var need = Math.max(6, 12 - 4 * (lc - 1)); if (G.leech >= need) { G.leech = 0; if (G.hp < G.maxHp) { G.hp++; fl(CX, CY - BR - 12, '+1 ВАМПИР', '#ff4d61'); } } } }
    else { S.hit(); sparks(x, y, '#ffd75e', 3, 140); } }
  function activate(c) { S.power(); buzz(20); burst(c.x, c.y, '#ffd75e', 14, 120);
    if (c.kind === 'stim') { G.stim = CFG.stimDur + 3 * pk('stim'); fl(c.x, c.y - 14, 'СТИМПАК!', '#ff9e3d'); }
    else if (c.kind === 'repair') { G.hp = Math.min(G.maxHp, G.hp + 2); fl(c.x, c.y - 14, '+2 ПРОЧН.', '#9bec3a'); }
    else if (c.kind === 'strike') { G.flash = 1; G.shake = 14; S.strike(); buzz([40, 30, 40]); fl(CX, CY - BR - 36, 'ОРБИТАЛЬНЫЙ УДАР', '#ff4d61', 1);
      for (var i = G.enemies.length - 1; i >= 0; i--) { var e = G.enemies[i]; if (e.kind === 'over') continue; G.kills++; kScore(e.pts, e.x, e.y); addCombo(); deathFx(e); G.enemies.splice(i, 1); }
      for (var j = G.eshots.length - 1; j >= 0; j--) killShot(j); for (var k = G.mines.length - 1; k >= 0; k--) killMine(k, false); for (var q = G.reds.length - 1; q >= 0; q--) redDown(q, 'ОРБИТА'); }
    else if (c.kind === 'stasis') { G.timed.stasis = CFG.timed.stasis.dur; ring(CX, CY, Math.max(W, H) * .4, '#7fe9ff', .6); fl(CX, CY - BR - 36, 'СТАЗИС · РОЙ ЗАМЕДЛЕН', '#7fe9ff', 1); S.stasis(); }
    else if (c.kind === 'emp') { for (var m = G.latched.length - 1; m >= 0; m--) { var p = latchedPos(G.latched[m]); burst(p.x, p.y, '#b06bff', 10, 110); kScore(CFG.enemies.clinger.pts, p.x, p.y - 10, 'СОРВАН'); G.kills++; }
      G.latched.length = 0; for (var n = G.eshots.length - 1; n >= 0; n--) killShot(n); for (var q2 = G.mines.length - 1; q2 >= 0; q2--) killMine(q2, false);
      for (var r = 0; r < G.enemies.length; r++) if (G.enemies[r].st === 'burrow') { G.enemies[r].st = 'surface'; G.enemies[r].stT = CFG.lurker.surface; }
      G.hp = Math.min(G.maxHp, G.hp + 1); G.flash = .7; G.shake = 10; ring(CX, CY, Math.max(W, H) * .45, '#b06bff', .5); fl(CX, CY - BR - 36, 'ЭМИ-СБРОС', '#b06bff', 1); S.emp(); buzz([30, 20, 30]); }
    else if (c.kind === 'harvest') { G.timed.harvest = CFG.timed.harvest.dur; fl(CX, CY - BR - 36, 'ЖАТВА ×2 · ПРОМАХИ ПРОЩЕНЫ', '#ffd75e', 1); S.harvest(); }
    else if (c.kind === 'pulsar') { G.energy = maxE(); G.timed.pulsar = CFG.timed.pulsar.dur; ring(CX, CY, BR + 30, '#7fe9ff', .6); fl(CX, CY - BR - 36, 'ПУЛЬСАР · АЛЬТ БЕСПЛАТНО', '#7fe9ff', 1); S.pulsar(); hudAlt(); }
    else if (CFG.boosts[c.kind]) { var B = CFG.boosts[c.kind], same = (G.boost === c.kind); G.boost = c.kind; G.ammo = B.ammo; fl(c.x, c.y - 14, (same ? 'ПЕРЕЗАРЯДКА · ' : '') + B.name + ' ' + B.ammo, B.color); hudWeapon(); } }

  /* ---------- подсистемы ---------- */
  function upCrates(dt) { var m = CFG.crates.margin;
    for (var i = G.crates.length - 1; i >= 0; i--) { var c = G.crates[i]; c.px = c.x; c.py = c.y; c.age += dt; c.ttl -= dt; c.ph += dt * 4;
      if (c.mode === 'drift') { c.x += c.vx * dt; c.y += c.vy * dt + Math.sin(c.ph) * 8 * dt; if (c.x < -40 || c.x > W + 40 || c.y < -40 || c.y > H + 40) { G.crates.splice(i, 1); continue; } }
      else if (c.mode === 'orbit') { c.ang += c.av * dt; var rad = c.rad + Math.sin(c.ph * .7) * 8; c.x = CX + Math.cos(c.ang) * rad; c.y = CY + Math.sin(c.ang) * rad; }
      else { c.x += c.vx * dt; c.y += c.vy * dt; if (c.x < m) { c.x = m; c.vx = Math.abs(c.vx); } if (c.x > W - m) { c.x = W - m; c.vx = -Math.abs(c.vx); }
        if (c.y < m) { c.y = m; c.vy = Math.abs(c.vy); } if (c.y > H - m) { c.y = H - m; c.vy = -Math.abs(c.vy); } }
      if (c.ttl <= 0) { burst(c.x, c.y, '#5d6d90', 5, 50); G.crates.splice(i, 1); } } }
  function upLatched(dt) { for (var i = 0; i < G.latched.length; i++) { var L = G.latched[i]; L.ph += dt * 7; L.drainT -= dt;
    if (L.drainT <= 0) { L.drainT = CFG.clinger.drainInt; var p = latchedPos(L); hurtBunker(CFG.clinger.drain, p.x, p.y); } } }
  function upEggs(dt) { for (var i = G.eggs.length - 1; i >= 0; i--) { var e = G.eggs[i]; e.ph += dt * 3; if (e.flash > 0) e.flash -= dt; e.t += dt; if (e.t >= e.dur) hatch(i); } }
  function upMines(dt) { for (var i = G.mines.length - 1; i >= 0; i--) { var m = G.mines[i]; m.px = m.x; m.py = m.y; m.ph += dt * 5; if (m.flash > 0) m.flash -= dt;
      var tg = marineFor(m), tx = tg ? tg.x : CX, ty = tg ? tg.y : CY, dx = tx - m.x, dy = ty - m.y, d = Math.hypot(dx, dy) || 1, close = m.acq ? cl(1 - d / m.acq, 0, 1) : 0; m.heat = close;
      if (m.accel) { m.spd = Math.min(m.max, (m.spd || Math.hypot(m.vx, m.vy)) + m.accel * (.3 + 1.7 * close) * dt); m.puffT -= dt;
        if (m.puffT <= 0) { m.puffT = .06; var ca = Math.atan2(m.vy, m.vx); puff(m.x - Math.cos(ca) * m.r, m.y - Math.sin(ca) * m.r, close > .5 ? '#ffd9a0' : '#ff9e3d', ca + Math.PI, .6, 40 + 90 * close); } }
      var a = Math.atan2(dy, dx), want = m.spd || Math.hypot(m.vx, m.vy);
      m.vx += (Math.cos(a) * want - m.vx) * Math.min(1, dt * 1.6); m.vy += (Math.sin(a) * want - m.vy) * Math.min(1, dt * 1.6); m.x += m.vx * dt; m.y += m.vy * dt;
      if (tg && Math.hypot(m.x - tg.x, m.y - tg.y) < CFG.marine.r + m.r * .6) { hurtMarine(tg, mCfg(G.boss).mineDmg); burst(m.x, m.y, '#ff9e3d', 12, 110); G.mines.splice(i, 1); continue; }
      if (Math.hypot(m.x - CX, m.y - CY) < BR + m.r * .6) { hurtBunker(mCfg(G.boss).mineDmg, m.x, m.y); burst(m.x, m.y, '#ff9e3d', 14, 120); G.mines.splice(i, 1); } } }
  function update(dt) {
    G.t += dt; if (G.phase === 'inter') { upBullets(dt); upMBul(dt); stepFx(dt); return; }
    var edt = dt * (stasis() ? CFG.timed.stasis.slow : 1), m = mul(), i, e; applyTier();
    G.energy = Math.min(maxE(), G.energy + regen() * dt);
    if (G.altCd > 0) G.altCd = Math.max(0, G.altCd - dt);
    if (G.muzzle) { G.muzzle.t -= dt; if (G.muzzle.t <= 0) G.muzzle = null; }
    if (G.recoil > 0) G.recoil = Math.max(0, G.recoil - dt * 6);
    if (G.wave >= CFG.red.startWave) { G.redT -= dt; if (G.redT <= 0) { G.redT = redInt(); if (G.reds.length + G.redTel.length < redCap()) redTell(); } }
    upReds(edt); upDome(dt); upMortars(dt); upEchoes(dt); upFires(dt); upMarines(dt);
    for (i = G.queue.length - 1; i >= 0; i--) { var P = G.queue[i]; P.t -= edt; if (P.t <= 0) { G.enemies.push(makeEnemy(P.kind, P.x, P.y)); G.queue.splice(i, 1); } }
    if (!G.bossWave && G.toSpawn > 0) { G.spawnT -= edt; if (G.spawnT <= 0) { spawnWave(); G.toSpawn--; G.spawnT = spawnI(G.wave) * (.75 + Math.random() * .5); } }
    if (!G.bossWave && G.t > CFG.waves.overAfter) { G.oT -= edt; if (G.oT <= 0) { spawnOver(); G.oT = rnd(CFG.waves.overInt[0], CFG.waves.overInt[1]) * Math.pow(.7, pk('over')); } }
    G.cT -= dt; if (G.cT <= 0) { spawnCrate(); G.cT = rnd(CFG.waves.crateInt[0], CFG.waves.crateInt[1]) * Math.pow(.8, pk('crates')); }
    if (G.chain.t > 0) { G.chain.t -= dt; if (G.chain.t <= 0) G.chain.n = 0; }
    for (var tk in G.timed) if (G.timed[tk] > 0) G.timed[tk] = Math.max(0, G.timed[tk] - dt);
    if (G.stim > 0) G.stim = Math.max(0, G.stim - dt);
    if (pk('regen')) { G.regenT += dt; if (G.regenT >= 18) { G.regenT = 0; if (G.hp < G.maxHp) { G.hp++; fl(CX, CY - BR - 12, '+1', '#9bec3a'); } } }
    hud(); upTurret(dt); upBoss(edt); upLatched(edt); upCrates(dt); upEggs(edt); upMines(edt);
    var ids = Object.keys(pointers); for (var pi = 0; pi < ids.length; pi++) { var pp = pointers[ids[pi]]; pp.cd -= dt; if (pp.cd <= 0) { fireAt(pp.x, pp.y); pp.cd = gRate(G.boost); } }
    var queens = []; for (i = 0; i < G.enemies.length; i++) if (G.enemies[i].kind === 'queen') queens.push(G.enemies[i]);
    for (i = G.enemies.length - 1; i >= 0; i--) {
      e = G.enemies[i]; e.ph += edt * 6; if (e.flash > 0) e.flash -= dt;
      if (e.stunT > 0) { e.stunT -= dt; continue; } if (e.slow > 0) e.slow = Math.max(0, e.slow - dt);
      if (e.buff === 'regen' && e.hp < e.maxHp) { e.regenT += edt; if (e.regenT >= CFG.buffs.types.regen.regenEvery) { e.regenT = 0; e.hp++; burst(e.x, e.y, '#3ddc84', 4, 50); } }
      if (e.kind === 'over') { e.x += e.vx * m * .8 * edt; e.y = e.baseY + Math.sin(e.ph * .4) * 14; if (e.x < -60 || e.x > W + 60) G.enemies.splice(i, 1); continue; }
      var buff = false; if (e.kind !== 'queen' && e.kind !== 'clinger') for (var q = 0; q < queens.length; q++) if (Math.hypot(queens[q].x - e.x, queens[q].y - e.y) < CFG.enemies.queen.auraR * Z) { buff = true; break; }
      e.buffed = buff;
      if (e.kind === 'queen' && e.broodLeft > 0) { e.broodT -= edt; if (e.broodT <= 0) { e.broodT = CFG.enemies.queen.broodInt; e.broodLeft--;
        var ch = makeEnemy('zerg', e.x + rnd(-14, 14), e.y + rnd(-14, 14)); ch.spd *= 1.15; G.enemies.push(ch); burst(e.x, e.y, '#ff6bff', 8, 80); S.egg(); fl(e.x, e.y - e.r - 10, 'ВЫВОДОК', '#ff6bff'); } }
      var mt = (e.kind === 'drone' || e.kind === 'muta' || e.kind === 'hydra' || e.kind === 'over') ? null : marineFor(e); e.target = mt;
      var TX = mt ? mt.x : CX, TY = mt ? mt.y : CY, slowMul = e.slow > 0 ? Math.max(.5, 1 - .25 * pk('chill')) : 1;
      var sp = e.spd * m * slowMul * (buff ? CFG.enemies.queen.auraSpd : 1), dAdd = buff ? CFG.enemies.queen.auraDmg : 0;
      var dx = TX - e.x, dy = TY - e.y, d = Math.hypot(dx, dy) || 1;
      if (e.kind === 'drone' || e.kind === 'muta') { var oc = mt ? { x: mt.x, y: mt.y, r: e.orbitR * .7 } : { x: CX, y: CY, r: e.orbitR }, od = Math.hypot(e.x - oc.x, e.y - oc.y) || 1;
        if (od > oc.r + 6) { e.x += (oc.x - e.x) / od * sp * edt; e.y += (oc.y - e.y) / od * sp * edt; }
        else { var px = -(e.y - oc.y) / od, py = (e.x - oc.x) / od; e.x += px * sp * .8 * edt * e.orbitDir; e.y += py * sp * .8 * edt * e.orbitDir;
          e.fireT -= edt; if (e.fireT <= 0) { e.fireT = e.fireInt; shotAt(e.x, e.y, TX, TY, e.shotSpd, e.shotDmg + dAdd, e.shotR, 'spit'); } } }
      else if (e.kind === 'hydra') { if (d > e.stopRange) { e.x += dx / d * sp * edt; e.y += dy / d * sp * edt; }
        else { e.fireT -= edt; if (e.fireT <= 0) { e.fireT = e.fireInt; shotAt(e.x, e.y, TX, TY, e.shotSpd, e.shotDmg + dAdd, e.shotR, 'spit'); } } }
      else if (e.kind === 'lurker') { var L = CFG.lurker;
        if (e.st === 'walk') { if (d > L.stopRange * Z) { e.x += dx / d * sp * edt; e.y += dy / d * sp * edt; }
          else { e.st = 'burrow'; e.stT = L.burrow; S.burrow(); burst(e.x, e.y, '#c8a35a', 8, 70); decal(e.x, e.y, e.r * 2, 'rgba(120,90,40,.3)', 'dirt'); } }
        else if (e.st === 'burrow') { e.stT -= edt; if (e.stT <= 0) { e.st = 'surface'; e.stT = L.surface; spikes(e.x, e.y, L.spikes, L.spikeSpd * Z, L.spikeDmg, Math.random() * .5); burst(e.x, e.y, '#c8a35a', 12, 110); e.cycles++; } }
        else { e.stT -= edt; if (e.stT <= 0) { if (e.cycles >= L.cycles) { e.st = 'walk'; e.cycles = 0; } else { e.st = 'burrow'; e.stT = L.burrow; S.burrow(); } } } }
      else { e.x += dx / d * sp * edt; e.y += dy / d * sp * edt; }
      if (e.st === 'burrow') continue;
      if (mt && e.dmg > 0 && Math.hypot(e.x - mt.x, e.y - mt.y) < CFG.marine.r + e.r * .5) { hurtMarine(mt, e.dmg + dAdd); deathFx(e); G.enemies.splice(i, 1); continue; }
      if (e.dmg > 0 && Math.hypot(e.x - CX, e.y - CY) < BR + e.r * .5) {
        if (e.kind === 'clinger') { if (G.latched.length < CFG.clinger.max) { G.latched.push({ ang: Math.atan2(e.y - CY, e.x - CX), drainT: CFG.clinger.drainInt * .6, ph: Math.random() * TAU });
            S.latch(); buzz(30); G.shake = Math.max(G.shake, 5); fl(CX, CY - BR - 20, 'КЛЕЩ НА СТЕНЕ!', '#ff4d61'); G.enemies.splice(i, 1); continue; }
          hurtBunker(2, e.x, e.y); G.enemies.splice(i, 1); continue; }
        hurtBunker(e.dmg + dAdd, e.x, e.y); G.enemies.splice(i, 1); } }
    for (i = G.eshots.length - 1; i >= 0; i--) { var s = G.eshots[i]; s.px = s.x; s.py = s.y;
      var aimU = null, ad = 1e9; for (var mi = 0; mi < G.marines.length; mi++) { var uu = G.marines[mi], ud = Math.hypot(uu.x - s.x, uu.y - s.y); if (ud < ad && ud < 200) { ad = ud; aimU = uu; } }
      var TX2 = aimU ? aimU.x : CX, TY2 = aimU ? aimU.y : CY;
      if (s.arc) { s.t += edt / s.dur * (1 + CFG.boss.arcAccel * s.t); var t = Math.min(1, s.t), u = 1 - t; s.x = u * u * s.x0 + 2 * u * t * s.cx + t * t * TX2; s.y = u * u * s.y0 + 2 * u * t * s.cy + t * t * TY2; }
      else { if (s.homing) { var wa = Math.atan2(TY2 - s.y, TX2 - s.x), ca2 = Math.atan2(s.vy, s.vx), df2 = wrap(wa - ca2); ca2 += cl(df2, -1.1 * edt, 1.1 * edt); s.vx = Math.cos(ca2) * s.spd; s.vy = Math.sin(ca2) * s.spd; }
        s.x += s.vx * edt; s.y += s.vy * edt; }
      var hitU = null; for (mi = 0; mi < G.marines.length; mi++) { var u2 = G.marines[mi]; if (Math.hypot(s.x - u2.x, s.y - u2.y) < CFG.marine.r + s.r) { hitU = u2; break; } }
      if (hitU) { hurtMarine(hitU, s.dmg); burst(s.x, s.y, '#ff9e3d', 8, 90); G.eshots.splice(i, 1); continue; }
      if (Math.hypot(s.x - CX, s.y - CY) < BR + 4 || (s.arc && s.t >= 1)) { hurtBunker(s.dmg, s.x, s.y); burst(s.x, s.y, '#9bec3a', 10, 100); G.eshots.splice(i, 1); continue; }
      if (!s.arc && (s.x < -40 || s.x > W + 40 || s.y < -40 || s.y > H + 40)) G.eshots.splice(i, 1); }
    upBullets(dt); upMBul(dt);
    for (i = G.beams.length - 1; i >= 0; i--) { G.beams[i].life -= dt; if (G.beams[i].life <= 0) G.beams.splice(i, 1); }
    for (i = G.lances.length - 1; i >= 0; i--) { G.lances[i].life -= dt; if (G.lances[i].life <= 0) G.lances.splice(i, 1); }
    for (i = G.novas.length - 1; i >= 0; i--) { G.novas[i].life -= dt; if (G.novas[i].life <= 0) G.novas.splice(i, 1); }
    for (i = G.chains.length - 1; i >= 0; i--) { G.chains[i].life -= dt; if (G.chains[i].life <= 0) G.chains.splice(i, 1); }
    for (i = hints.length - 1; i >= 0; i--) { hints[i].life -= dt; if (hints[i].life <= 0) hints.splice(i, 1); }
    stepFx(dt); if (G.hp <= 0) { gameOver(); return; } if (state !== 'play') return;
    if (G.approach > 0) { G.approach -= dt; if (G.approach <= 0) { G.approach = 0; spawnBossSafe(); } }
    else if (!G.bossWave && cleared()) { if (G.wave % CFG.waves.bossEvery === 0) { G.bossWave = true; G.toSpawn = 0; G.approach = CFG.boss.approach;
        fl(CX, CY - BR - 40, '⚠ СИГНАТУРА БОССА НА ПРИБЛИЖЕНИИ', '#ff4d61', 1); S.superTel(); buzz(40); setText('#hud-wave', G.wave + '·БОСС');
        var ww = $('#hud-wave-wrap'); if (ww) ww.classList.add('boss'); hudBoss(true); } else startWave(G.wave + 1); }
    else if (G.bossWave && !G.boss && G.approach <= 0 && cleared()) { if (G.postT > 0) G.postT -= dt; else { G.after = 'nextWave'; openChoice('boss'); } }
    if (G.phase === 'combat' && G.pending > 0) { G.after = 'resume'; openChoice('mile'); }
  }
  function stepFx(dt) { var i;
    for (i = G.parts.length - 1; i >= 0; i--) { var p = G.parts[i]; p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= .94; p.vy *= .94; if (p.sh === 2) p.rot += p.vr * dt; if (p.life <= 0) G.parts.splice(i, 1); }
    for (i = G.floats.length - 1; i >= 0; i--) { var f = G.floats[i]; f.life -= dt; f.y -= 28 * dt; if (f.life <= 0) G.floats.splice(i, 1); }
    for (i = G.rings.length - 1; i >= 0; i--) { G.rings[i].life -= dt; if (G.rings[i].life <= 0) G.rings.splice(i, 1); }
    for (i = G.decals.length - 1; i >= 0; i--) { G.decals[i].life -= dt; if (G.decals[i].life <= 0) G.decals.splice(i, 1); }
    if (G.flash > 0) G.flash -= dt * 2.2; if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 26); }

  /* ---------- отрисовка ---------- */
  var ICON = { stim: 'M2 -8 L-4 1 L1 1 L-2 8 L5 -2 L0 -2 Z', repair: 'M0 -8 L0 8 M-8 0 L8 0',
    strike: 'M-10 0 L10 0 M0 -10 L0 10 M7 0 A7 7 0 1 1 -7 0 A7 7 0 1 1 7 0', buckshot: 'M-1 7 L-7 -6 M-1 7 L-1 -7 M-1 7 L5 -6',
    mjolnir: 'M0 -9 L3 -3 L3 3 L-3 3 L-3 -3 Z M-7 8 L-4 5 M7 8 L4 5 M0 9 L0 5', squall: 'M-3 -7 L-3 7 M0 -7 L0 7 M3 -7 L3 7',
    cyclone: 'M0 0 L8 0 M0 0 L4 6.9 M0 0 L-4 6.9 M0 0 L-8 0 M0 0 L-4 -6.9 M0 0 L4 -6.9 M4 0 A4 4 0 1 1 -4 0 A4 4 0 1 1 4 0',
    stasis: 'M-8 0 L8 0 M-4 -6.9 L4 6.9 M4 -6.9 L-4 6.9', emp: 'M3 0 A3 3 0 1 1 -3 0 A3 3 0 1 1 3 0 M-8 0 A8 8 0 0 1 2.5 -7.6 M8 0 A8 8 0 0 1 -2.5 7.6',
    pulsar: 'M3.5 0 A3.5 3.5 0 1 1 -3.5 0 A3.5 3.5 0 1 1 3.5 0 M0 -9 L0 -5 M0 9 L0 5 M-9 0 L-5 0 M9 0 L5 0',
    harvest: 'M0 -8 L2.4 -2.4 L8 0 L2.4 2.4 L0 8 L-2.4 2.4 L-8 0 L-2.4 -2.4 Z' }, iconCache = {};
  function iconPath(k) { if (iconCache[k] !== undefined) return iconCache[k]; var p = null;
    try { if (window.Path2D && ICON[k]) p = new Path2D(ICON[k]); } catch (e) { p = null; } iconCache[k] = p; return p; }
  function render(now, dt) {
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); ctx.fillStyle = '#05080e'; ctx.fillRect(0, 0, cv.width, cv.height);
    applyView(); ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
    if (bg) ctx.drawImage(bg, 0, 0); else { ctx.fillStyle = '#0a0f16'; ctx.fillRect(0, 0, W, H); }
    liveBg(now, dt);
    if (G) { ctx.save(); if (G.shake > 0) ctx.translate((Math.random() - .5) * G.shake, (Math.random() - .5) * G.shake); var i;
      for (i = 0; i < G.decals.length; i++) drawDecal(G.decals[i]);
      for (i = 0; i < G.fires.length; i++) drawFire(G.fires[i], now);
      if (stasis()) { ctx.save(); ctx.globalAlpha = .09 + .04 * Math.sin(now / 200); ctx.fillStyle = '#7fe9ff'; ctx.fillRect(0, 0, W, H); ctx.restore(); }
      for (i = 0; i < G.queue.length; i++) drawTel(G.queue[i], now);
      for (i = 0; i < G.redTel.length; i++) drawRedTel(G.redTel[i], now);
      for (i = 0; i < G.eggs.length; i++) drawEgg(G.eggs[i]);
      for (i = 0; i < G.crates.length; i++) drawCrate(G.crates[i]);
      for (i = 0; i < G.enemies.length; i++) drawEnemy(G.enemies[i], now);
      for (i = 0; i < G.marines.length; i++) drawMarine(G.marines[i], now);
      for (i = 0; i < G.mines.length; i++) drawMine(G.mines[i]);
      for (i = 0; i < G.eshots.length; i++) drawShot(G.eshots[i]);
      for (i = 0; i < G.beams.length; i++) drawBeam(G.beams[i]);
      if (G.boss && G.boss.beam) drawCharge(G.boss);
      drawBunker(now); if (G.dome) drawDome(G.dome, now);
      for (i = 0; i < G.mortars.length; i++) drawMortar(G.mortars[i]);
      for (i = 0; i < G.lances.length; i++) drawLance(G.lances[i]);
      for (i = 0; i < G.novas.length; i++) drawNova(G.novas[i]);
      for (i = 0; i < G.chains.length; i++) drawChain(G.chains[i]);
      for (i = 0; i < G.latched.length; i++) drawLatched(G.latched[i], now);
      for (i = 0; i < hints.length; i++) drawHint(hints[i]);
      if (G.boost === 'buckshot') { ctx.save(); ctx.strokeStyle = 'rgba(255,122,48,.3)'; ctx.lineWidth = 1.5; ctx.setLineDash([5, 7]); circ(CX, CY, CFG.boosts.buckshot.range * Z); ctx.setLineDash([]); ctx.restore(); }
      if (fever()) { ctx.save(); ctx.globalAlpha = .1 + .05 * Math.sin(now / 120); var fg = ctx.createRadialGradient(CX, CY, Math.min(W, H) * .3, CX, CY, Math.max(W, H) * .7);
        fg.addColorStop(0, 'rgba(255,215,94,0)'); fg.addColorStop(1, 'rgba(255,158,61,.5)'); ctx.fillStyle = fg; ctx.fillRect(0, 0, W, H); ctx.restore(); }
      if (G.boss) drawBoss(G.boss, now);
      for (i = 0; i < G.mbul.length; i++) drawMB(G.mbul[i]);
      for (i = 0; i < G.bullets.length; i++) drawBullet(G.bullets[i]);
      for (i = 0; i < G.reds.length; i++) drawRed(G.reds[i], now);
      for (i = 0; i < G.rings.length; i++) { var rg = G.rings[i], t2 = 1 - rg.life / rg.max; ctx.globalAlpha = rg.life / rg.max; ctx.strokeStyle = rg.col; ctx.lineWidth = 3; circ(rg.x, rg.y, rg.r + t2 * 46); ctx.globalAlpha = 1; }
      for (i = 0; i < G.parts.length; i++) drawPart(G.parts[i]);
      for (i = 0; i < G.floats.length; i++) { var f = G.floats[i]; ctx.globalAlpha = Math.max(0, f.life / f.max);
        ctx.font = (f.big ? '700 20px ' : '700 12px ') + '"JetBrains Mono",monospace'; ctx.textAlign = 'center'; ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(5,8,12,.85)'; ctx.strokeText(f.txt, f.x, f.y); ctx.fillStyle = f.col; ctx.fillText(f.txt, f.x, f.y); ctx.globalAlpha = 1; }
      if (G.flash > 0) { ctx.fillStyle = 'rgba(255,240,220,' + (G.flash * .5) + ')'; ctx.fillRect(0, 0, W, H); } ctx.restore(); }
    ctx.restore();
  }
  function drawDecal(d) { var a = cl(d.life / d.max, 0, 1); ctx.save(); ctx.globalAlpha = a * .9;
    if (d.kind === 'dirt') { ctx.fillStyle = d.col; for (var i = 0; i < 5; i++) { var an = i * 1.2566; dot(d.x + Math.cos(an) * d.r * .4, d.y + Math.sin(an) * d.r * .4, d.r * .3); } }
    else { var g = ctx.createRadialGradient(d.x, d.y, 0, d.x, d.y, d.r); g.addColorStop(0, d.col); g.addColorStop(1, d.kind === 'acid' ? 'rgba(155,236,58,0)' : 'rgba(0,0,0,0)'); ctx.fillStyle = g; dot(d.x, d.y, d.r); }
    ctx.restore(); }
  function drawFire(f, now) { var a = cl(f.life / f.max, 0, 1); ctx.save(); ctx.globalAlpha = a * .5;
    var g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.R); g.addColorStop(0, 'rgba(255,158,61,.5)'); g.addColorStop(.6, 'rgba(255,77,97,.22)'); g.addColorStop(1, 'rgba(255,77,97,0)');
    ctx.fillStyle = g; dot(f.x, f.y, f.R); ctx.globalAlpha = a * .6; ctx.strokeStyle = '#ff9e3d'; ctx.lineWidth = 1.4; ctx.setLineDash([5, 6]);
    circ(f.x, f.y, f.R * (.9 + .06 * Math.sin(now / 160))); ctx.setLineDash([]); ctx.restore(); }
  function drawPart(p) { var a = Math.max(0, p.life / p.max); ctx.globalAlpha = a;
    if (p.sh === 1) { ctx.strokeStyle = p.col; ctx.lineWidth = 1.2; ln(p.x, p.y, p.x - p.vx * .03, p.y - p.vy * .03); }
    else if (p.sh === 2) { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot || 0); ctx.fillStyle = p.col; ctx.beginPath(); ctx.moveTo(p.r, 0); ctx.lineTo(-p.r * .6, -p.r * .7); ctx.lineTo(-p.r * .6, p.r * .7); ctx.closePath(); ctx.fill(); ctx.restore(); }
    else { ctx.fillStyle = p.col; dot(p.x, p.y, p.r); } ctx.globalAlpha = 1; }
  function drawHint(h) { var pr = 1 - h.life / h.max, a = h.life / h.max; ctx.save(); ctx.translate(h.x, h.y); ctx.globalAlpha = a * (h.dbl ? .9 : .5);
    ctx.strokeStyle = h.col; ctx.lineWidth = h.dbl ? 3 : 1.6; if (!h.dbl) ctx.setLineDash([4, 5]); circ(0, 0, (h.dbl ? 10 : 18) + pr * (h.dbl ? 34 : 22)); ctx.setLineDash([]); ctx.restore(); }
  function drawTel(P, now) { var a = Math.atan2(CY - P.y, CX - P.x), pr = 1 - P.t / P.dur; ctx.save(); ctx.translate(P.x, P.y); ctx.rotate(a);
    ctx.globalAlpha = .35 + .4 * Math.abs(Math.sin(now / 90)); ctx.fillStyle = P.kind === 'clinger' ? '#9bec3a' : P.kind === 'lurker' ? '#c8a35a' : '#ff4d61';
    ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(-7, -8); ctx.lineTo(-3, 0); ctx.lineTo(-7, 8); ctx.closePath(); ctx.fill(); ctx.restore();
    ctx.save(); ctx.globalAlpha = .3; ctx.strokeStyle = '#ff4d61'; ctx.lineWidth = 1.5; circ(P.x, P.y, 14 * (1 - pr) + 4); ctx.restore(); }
  function drawRedTel(T, now) { var px = cl(T.x, 26, W - 26), py = cl(T.y, 26, H - 26), pr = 1 - T.t / T.dur, a = Math.atan2(CY - T.y, CX - T.x);
    ctx.save(); ctx.translate(px, py); ctx.globalAlpha = .45 + .45 * Math.abs(Math.sin(now / 110)); ctx.strokeStyle = '#ff2d4f'; ctx.lineWidth = 2.4; ctx.setLineDash([6, 5]);
    circ(0, 0, 26 * (1 - pr) + 10); ctx.setLineDash([]); ctx.rotate(a); ctx.fillStyle = '#ff2d4f'; ctx.beginPath(); ctx.moveTo(15, 0); ctx.lineTo(-9, -10); ctx.lineTo(-4, 0); ctx.lineTo(-9, 10); ctx.closePath(); ctx.fill(); ctx.restore();
    ctx.save(); ctx.font = '700 10px "JetBrains Mono",monospace'; ctx.textAlign = 'center'; ctx.fillStyle = '#ff2d4f'; ctx.globalAlpha = .85; ctx.fillText('КРАСНЫЙ', px, py - 32); ctx.restore(); }
  function drawRed(s, now) { var heat = s.heat || 0, pulse = .6 + .4 * Math.abs(Math.sin(now / (s.mini ? 110 : 160 - 90 * heat)));
    ctx.save(); ctx.strokeStyle = s.mini ? 'rgba(255,45,79,.16)' : 'rgba(255,45,79,.22)'; ctx.lineWidth = s.mini ? 1.2 : 2; ctx.setLineDash([9, 9]);
    ln(s.x, s.y, CX, CY); ctx.setLineDash([]); ctx.restore();
    if (heat > .08) { var fl2 = s.r * (1.2 + 3.4 * heat); ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.dir + Math.PI);
      var fg = ctx.createLinearGradient(0, 0, fl2, 0); fg.addColorStop(0, 'rgba(255,122,48,' + (.5 + .4 * heat).toFixed(2) + ')'); fg.addColorStop(1, 'rgba(255,45,79,0)');
      ctx.fillStyle = fg; ctx.beginPath(); ctx.moveTo(0, -s.r * .6); ctx.lineTo(fl2, 0); ctx.lineTo(0, s.r * .6); ctx.closePath(); ctx.fill(); ctx.restore(); }
    ctx.save(); ctx.translate(s.x, s.y);
    var halo = ctx.createRadialGradient(0, 0, 0, 0, 0, s.r * 3.1); halo.addColorStop(0, 'rgba(255,45,79,' + (.5 * pulse + .2 * heat).toFixed(3) + ')');
    halo.addColorStop(.45, 'rgba(255,45,79,.18)'); halo.addColorStop(1, 'rgba(255,45,79,0)'); ctx.fillStyle = halo; dot(0, 0, s.r * 3.1);
    ctx.save(); ctx.rotate(now / (s.mini ? 260 : 420 - 220 * heat)); ctx.strokeStyle = 'rgba(255,45,79,' + (.55 + .35 * pulse).toFixed(3) + ')';
    ctx.lineWidth = s.mini ? 1.6 : 2.2; ctx.setLineDash([7, 6]); circ(0, 0, s.r * 1.85); ctx.setLineDash([]); ctx.restore();
    var core = ctx.createRadialGradient(0, 0, 0, 0, 0, s.r); core.addColorStop(0, '#fff'); core.addColorStop(.35, s.mini ? '#ffb0c0' : '#ff8095');
    core.addColorStop(.75, '#ff2d4f'); core.addColorStop(1, '#7a0418'); ctx.fillStyle = s.flash > 0 ? '#fff' : core; dot(0, 0, s.r);
    ctx.strokeStyle = '#ffb020'; ctx.lineWidth = s.mini ? 2 : 3; ctx.beginPath(); ctx.arc(0, 0, s.r + 4, -Math.PI / 2, -Math.PI / 2 + TAU * (s.hp / s.maxHp)); ctx.stroke(); ctx.restore();
    ctx.save(); ctx.font = '700 9px "JetBrains Mono",monospace'; ctx.textAlign = 'center'; ctx.fillStyle = s.mini ? '#ffb0c0' : '#ff8095'; ctx.globalAlpha = .9;
    ctx.fillText((s.mini ? 'МИНИ · ' : '') + s.hp + ' HP · БР ' + s.armor, cl(s.x, 56, W - 56), cl(s.y - s.r * 2.6 - 8, 14, H - 8)); ctx.restore(); }
  function drawMortar(m) { ctx.save(); ctx.globalAlpha = .9; ctx.strokeStyle = 'rgba(255,158,61,.3)'; ctx.lineWidth = 1; ctx.setLineDash([4, 4]); ln(m.sx, m.sy, m.tx, m.ty); ctx.setLineDash([]);
    ctx.fillStyle = '#ffd75e'; dot(m.x, m.y, 5); ctx.strokeStyle = 'rgba(255,158,61,.5)'; ctx.lineWidth = 1.5; circ(m.tx, m.ty, m.R * (m.t / m.dur)); ctx.restore(); }
  function drawLance(L) { var a = L.life / L.max; ctx.save(); ctx.globalAlpha = a;
    ctx.strokeStyle = 'rgba(176,107,255,.35)'; ctx.lineWidth = L.w * 2 * a; ln(L.x1, L.y1, L.x2, L.y2);
    ctx.strokeStyle = 'rgba(255,158,61,.55)'; ctx.lineWidth = L.w * 1.3 * a; ln(L.x1, L.y1, L.x2, L.y2);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(1.5, L.w * .35 * a); ln(L.x1, L.y1, L.x2, L.y2); ctx.restore(); }
  function drawNova(N) { var t = 1 - N.life / N.max, r = BR + (N.R - BR) * t, a = N.life / N.max; ctx.save(); ctx.globalAlpha = a * .85;
    var g = ctx.createRadialGradient(CX, CY, r * .72, CX, CY, r); g.addColorStop(0, 'rgba(176,107,255,0)'); g.addColorStop(.7, 'rgba(176,107,255,.28)'); g.addColorStop(1, 'rgba(233,239,252,.6)');
    ctx.fillStyle = g; dot(CX, CY, r); ctx.strokeStyle = '#e9effc'; ctx.lineWidth = 3 * a + 1; circ(CX, CY, r); ctx.restore(); }
  function drawChain(C) { var a = C.life / C.max; ctx.save(); ctx.globalAlpha = a; ctx.strokeStyle = 'rgba(176,107,255,.5)'; ctx.lineWidth = 7; ctx.beginPath();
    for (var i = 0; i < C.pts.length; i++) { var p = C.pts[i]; if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x + rnd(-4, 4), p.y + rnd(-4, 4)); }
    ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
    for (i = 1; i < C.pts.length; i++) { ctx.fillStyle = '#ff6bff'; dot(C.pts[i].x, C.pts[i].y, 5); } ctx.restore(); }
  function drawMB(b) { ctx.strokeStyle = '#ffd75e'; ctx.globalAlpha = .6; ctx.lineWidth = 2; ln(b.px, b.py, b.x, b.y); ctx.globalAlpha = 1; ctx.fillStyle = '#fff2c0'; dot(b.x, b.y, b.r); }
  function drawBullet(b) {
    if (b.rocket) { var heat = b.heat || 0, n = b.trail.length;
      for (var i = 1; i < n; i++) { var t = i / n; ctx.strokeStyle = heat > .5 ? 'rgba(255,242,192,' + (.5 * t).toFixed(3) + ')' : 'rgba(255,158,61,' + (.45 * t).toFixed(3) + ')';
        ctx.lineWidth = Math.max(1, b.r * (.4 + 1.5 * t)); ln(b.trail[i - 1].x, b.trail[i - 1].y, b.trail[i].x, b.trail[i].y); }
      var ang = Math.atan2(b.vy, b.vx), glow = b.r * (2.6 + 2.4 * heat), hg = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, glow);
      hg.addColorStop(0, 'rgba(255,255,255,.95)'); hg.addColorStop(.35, 'rgba(255,215,94,' + (.6 + .3 * heat).toFixed(3) + ')'); hg.addColorStop(1, 'rgba(255,122,48,0)');
      ctx.fillStyle = hg; dot(b.x, b.y, glow); ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(ang); ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.moveTo(b.r * 1.9, 0); ctx.lineTo(-b.r * .8, -b.r * .85); ctx.lineTo(-b.r * 1.5, 0); ctx.lineTo(-b.r * .8, b.r * .85); ctx.closePath(); ctx.fill();
      ctx.fillStyle = heat > .5 ? '#fff2c0' : '#ff9e3d'; var fm = b.r * (1.4 + 3.2 * heat);
      ctx.beginPath(); ctx.moveTo(-b.r * 1.3, -b.r * .5); ctx.lineTo(-b.r * 1.3 - fm, 0); ctx.lineTo(-b.r * 1.3, b.r * .5); ctx.closePath(); ctx.fill(); ctx.restore(); return; }
    var m = b.trail.length; if (m > 1) { ctx.strokeStyle = b.col; ctx.globalAlpha = .28; ctx.lineWidth = Math.max(1, b.r * .7); ctx.beginPath(); ctx.moveTo(b.trail[0].x, b.trail[0].y);
      for (var j = 1; j < m; j++) ctx.lineTo(b.trail[j].x, b.trail[j].y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.globalAlpha = 1; }
    var g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r + 3); g.addColorStop(0, '#fff'); g.addColorStop(.4, b.col); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; dot(b.x, b.y, b.r + 3); }
  function glyph(c, id, r, col) { c.save(); c.strokeStyle = col; c.lineWidth = 1.6; c.globalAlpha = .9; c.beginPath();
    if (id === 'bastion') { for (var i = 0; i < 6; i++) { var a = i * 1.0472; c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r * .7, Math.sin(a) * r * .7); } c.closePath(); }
    else if (id === 'lance') { c.moveTo(-r * .7, 0); c.lineTo(r * .7, 0); c.moveTo(r * .3, -r * .35); c.lineTo(r * .7, 0); c.lineTo(r * .3, r * .35); }
    else if (id === 'mortar') { c.arc(0, r * .2, r * .5, Math.PI, 0); c.moveTo(0, r * .2); c.lineTo(0, -r * .6); }
    else if (id === 'marine') { c.arc(0, -r * .3, r * .28, 0, TAU); c.moveTo(-r * .5, r * .5); c.lineTo(0, r * .05); c.lineTo(r * .5, r * .5); }
    else if (id === 'tesla') { c.moveTo(r * .2, -r * .7); c.lineTo(-r * .25, 0); c.lineTo(r * .1, 0); c.lineTo(-r * .2, r * .7); }
    else { c.moveTo(0, -r * .75); c.lineTo(r * .6, -r * .3); c.lineTo(r * .6, r * .25); c.lineTo(0, r * .75); c.lineTo(-r * .6, r * .25); c.lineTo(-r * .6, -r * .3); c.closePath(); }
    c.stroke(); c.restore(); }
  function drawBunker(now) { var B = bk(); ctx.save(); ctx.globalAlpha = .25;
    var pg = ctx.createRadialGradient(CX, CY, BR * .4, CX, CY, BR * 2.4); pg.addColorStop(0, 'rgba(67,200,255,.35)'); pg.addColorStop(1, 'rgba(67,200,255,0)');
    ctx.fillStyle = pg; dot(CX, CY, BR * 2.4); ctx.restore();
    ctx.save(); ctx.translate(CX, CY); ctx.fillStyle = 'rgba(2,4,8,.55)'; dot(3, 4, BR);
    ctx.fillStyle = '#1a2438'; ctx.strokeStyle = B.color; ctx.lineWidth = 2; ctx.beginPath();
    for (var i = 0; i < 8; i++) { var a = i * Math.PI / 4 + Math.PI / 8; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * BR, Math.sin(a) * BR); } ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#22304a'; dot(0, 0, BR * .6); ctx.strokeStyle = B.accent; circ(0, 0, BR * .6); glyph(ctx, B.id, BR * .5, B.accent);
    ctx.rotate(G.aim); var rec = G.recoil * BR * .14;
    ctx.fillStyle = G.boost ? CFG.boosts[G.boost].color : (G.stim > 0 ? '#ff9e3d' : (fever() ? '#ffd75e' : B.accent));
    ctx.fillRect(BR * .25 - rec, -BR * .12, BR * .8, BR * .24);
    if (G.muzzle && G.muzzle.t > 0) { var ma = G.muzzle.t / .09, mx = BR * 1.05; ctx.save(); ctx.globalAlpha = ma;
      var mg = ctx.createRadialGradient(mx, 0, 0, mx, 0, BR * .9); mg.addColorStop(0, '#fff'); mg.addColorStop(.4, '#ffd75e'); mg.addColorStop(1, 'rgba(255,158,61,0)');
      ctx.fillStyle = mg; dot(mx, 0, BR * .9); ctx.strokeStyle = '#fff2c0'; ctx.lineWidth = 2;
      for (var k = 0; k < 4; k++) { var ka = (k - 1.5) * .4; ln(mx, 0, mx + Math.cos(ka) * BR * .8, Math.sin(ka) * BR * .8); } ctx.restore(); }
    ctx.restore();
    if (pk('turret')) { ctx.save(); ctx.strokeStyle = '#3ddc84'; ctx.globalAlpha = .5; ctx.lineWidth = 1.5; circ(CX, CY, BR + 3); ctx.restore(); }
    if (G.stim > 0) { ctx.save(); ctx.globalAlpha = .25 + Math.sin(now / 90) * .1; ctx.strokeStyle = '#ff9e3d'; ctx.lineWidth = 3; circ(CX, CY, BR + 8); ctx.restore(); }
    if (G.boost) { var fr = G.ammo / CFG.boosts[G.boost].ammo; ctx.save(); ctx.strokeStyle = CFG.boosts[G.boost].color; ctx.globalAlpha = .75; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(CX, CY, BR + 6, -Math.PI / 2, -Math.PI / 2 + TAU * fr); ctx.stroke(); ctx.restore(); }
    var ef = G.energy / maxE(); ctx.save(); ctx.globalAlpha = .55; ctx.strokeStyle = freeAlt() ? '#ffd75e' : '#43c8ff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(CX, CY, BR + 11, -Math.PI / 2, -Math.PI / 2 + TAU * ef); ctx.stroke(); ctx.restore();
    if (altReady()) { var pu = .4 + .3 * Math.abs(Math.sin(now / 300)); ctx.save(); ctx.globalAlpha = pu; ctx.strokeStyle = B.accent; ctx.lineWidth = 1.6; ctx.setLineDash([4, 6]);
      circ(CX, CY, BR + 16); ctx.setLineDash([]); ctx.restore(); } }
  function drawDome(D, now) { var a = cl(D.life / D.max, 0, 1), fade = D.life < 1 ? (.4 + .6 * Math.abs(Math.sin(now / 110))) : 1;
    ctx.save(); ctx.globalAlpha = (.16 + .1 * a) * fade; var g = ctx.createRadialGradient(CX, CY, D.R * .55, CX, CY, D.R);
    g.addColorStop(0, 'rgba(155,236,58,0)'); g.addColorStop(.75, 'rgba(127,233,255,.16)'); g.addColorStop(1, 'rgba(155,236,58,.4)'); ctx.fillStyle = g; dot(CX, CY, D.R);
    ctx.globalAlpha = (.55 + .3 * a) * fade; ctx.strokeStyle = '#9bec3a'; ctx.lineWidth = 2.6; circ(CX, CY, D.R);
    ctx.globalAlpha = .3 * fade; ctx.strokeStyle = '#7fe9ff'; ctx.lineWidth = 1.2;
    for (var k = 0; k < 12; k++) { var an = k * TAU / 12 + D.ph * .3; ln(CX + Math.cos(an) * D.R * .82, CY + Math.sin(an) * D.R * .82, CX + Math.cos(an) * D.R, CY + Math.sin(an) * D.R); }
    ctx.globalAlpha = .8 * fade; ctx.strokeStyle = '#e9effc'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(CX, CY, D.R + 5, -Math.PI / 2, -Math.PI / 2 + TAU * a); ctx.stroke(); ctx.restore();
    ctx.save(); ctx.font = '700 10px "JetBrains Mono",monospace'; ctx.textAlign = 'center'; ctx.fillStyle = '#9bec3a'; ctx.globalAlpha = .9;
    ctx.fillText('КУПОЛ ' + D.life.toFixed(1) + 'С', CX, CY + D.R + 20); ctx.restore(); }
  function drawMarine(u, now) { var M = CFG.marine; ctx.save(); ctx.translate(u.x, u.y); ctx.fillStyle = 'rgba(2,4,8,.5)'; ell(2, 3, M.r, M.r * .7);
    ctx.rotate(u.aim); ctx.fillStyle = u.flash > 0 ? '#fff' : '#3a4a2a'; ell(0, 0, M.r, M.r * .8); ctx.fillStyle = '#ffd75e'; dot(0, 0, M.r * .5);
    ctx.fillStyle = '#93a3c4'; ctx.fillRect(M.r * .3, -1.6, M.r * .9, 3.2); ctx.restore();
    ctx.save(); ctx.globalAlpha = .5; ctx.strokeStyle = '#ffd75e'; ctx.lineWidth = 1; circ(u.x, u.y, M.r + 3); ctx.restore();
    var w = 18, x = u.x - w / 2, y = u.y - M.r - 7; ctx.fillStyle = 'rgba(8,13,20,.85)'; ctx.fillRect(x, y, w, 3); ctx.fillStyle = '#ffd75e'; ctx.fillRect(x, y, w * (u.hp / u.maxHp), 3);
    if (u.life < 5) { ctx.save(); ctx.globalAlpha = .5 + .4 * Math.sin(now / 120); ctx.strokeStyle = '#ffb020'; ctx.lineWidth = 1; circ(u.x, u.y, M.r + 6); ctx.restore(); } }
  function drawLatched(L, now) { var p = latchedPos(L); ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(L.ang + Math.PI / 2 + Math.sin(L.ph) * .12); ctx.scale(Z, Z);
    ctx.fillStyle = '#2a4a1a'; ell(0, 0, 11, 8); ctx.fillStyle = '#9bec3a'; ell(0, -2, 7, 5); ctx.strokeStyle = '#9bec3a'; ctx.lineWidth = 1.6;
    for (var k = 0; k < 4; k++) { var la = -1.2 + k * .8; ln(Math.cos(la) * 8, Math.sin(la) * 6, Math.cos(la) * 14, Math.sin(la) * 11); }
    ctx.fillStyle = '#ff4d61'; dot(-3, -3, 1.8); dot(3, -3, 1.8); ctx.restore();
    var dg = L.drainT < .6; ctx.save(); ctx.globalAlpha = dg ? .8 : .45; ctx.strokeStyle = dg ? '#ff4d61' : '#9bec3a'; ctx.lineWidth = 1.6; ctx.setLineDash([3, 4]);
    circ(p.x, p.y, (17 + Math.sin(now / 140) * 2) * Z); ctx.setLineDash([]); ctx.restore(); }
  function drawEnemy(e, now) { var C = CFG.enemies[e.kind], r = e.r;
    if (e.kind === 'lurker' && e.st === 'burrow') { ctx.save(); ctx.translate(e.x, e.y); ctx.fillStyle = 'rgba(74,58,24,.85)'; ell(0, 0, r * 1.1, r * .5);
      ctx.strokeStyle = '#c8a35a'; ctx.globalAlpha = .5 + .3 * Math.sin(now / 160); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.ellipse(0, 0, r * 1.25, r * .62, 0, 0, TAU); ctx.stroke(); ctx.restore(); return; }
    if (e.kind === 'queen') { ctx.save(); ctx.globalAlpha = .18; ctx.strokeStyle = C.c2; ctx.lineWidth = 2; circ(e.x, e.y, CFG.enemies.queen.auraR * Z);
      ctx.globalAlpha = .05; ctx.fillStyle = C.c2; dot(e.x, e.y, CFG.enemies.queen.auraR * Z); ctx.restore(); }
    ctx.save(); ctx.translate(e.x, e.y); var tg = e.target;
    ctx.rotate((e.kind === 'over' || e.kind === 'drone' || e.kind === 'muta') ? 0 : Math.atan2((tg ? tg.y : CY) - e.y, (tg ? tg.x : CX) - e.x));
    if (e.golden) { ctx.shadowColor = '#ffd75e'; ctx.shadowBlur = 14; }
    ctx.fillStyle = e.golden ? '#6a4a10' : C.c1;
    if (e.kind === 'zerg') { ell(0, 0, r, r * .75); ctx.fillStyle = C.c2; ell(-2, 0, r * .7, r * .5); ctx.strokeStyle = C.c3; ctx.lineWidth = 2;
      ln(r * .6, -r * .4, r * 1.2, -r * .7); ln(r * .6, r * .4, r * 1.2, r * .7); ctx.fillStyle = C.c3; dot(r * .35, -3, 2); dot(r * .35, 3, 2); }
    else if (e.kind === 'bane') { var pu = 1 + Math.sin(e.ph * 2) * .12; ell(0, 0, r * pu, r * pu); ctx.fillStyle = C.c2; dot(0, 0, r * .55 * pu);
      ctx.strokeStyle = C.c3; ctx.lineWidth = 2; for (var s2 = 0; s2 < 6; s2++) { var a2 = s2 * 1.047; ln(Math.cos(a2) * r * .8, Math.sin(a2) * r * .8, Math.cos(a2) * r * 1.15, Math.sin(a2) * r * 1.15); } }
    else if (e.kind === 'roach') { ell(0, 0, r, r * .7); ctx.fillStyle = C.c2; ell(-3, 0, r * .75, r * .5); ctx.strokeStyle = '#4a5a2a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(-4, 0, r * .5, -1.2, 1.2); ctx.stroke(); ctx.fillStyle = C.c3; dot(r * .5, -4, 2.4); dot(r * .5, 4, 2.4); }
    else if (e.kind === 'hydra') { ell(0, 0, r * 1.15, r * .6); ctx.fillStyle = C.c2; ell(r * .3, 0, r * .6, r * .42); ctx.strokeStyle = C.c3; ctx.lineWidth = 2;
      for (var sp = 0; sp < 4; sp++) { var sx = -r * .8 + sp * r * .45; ln(sx, -r * .4, sx + r * .2, -r * .95); } ctx.fillStyle = C.c3; dot(r * .7, -2, 2); dot(r * .7, 2, 2); }
    else if (e.kind === 'queen') { ell(0, 0, r, r * .8); ctx.fillStyle = C.c2; ell(-3, -2, r * .62, r * .5); ctx.strokeStyle = C.c2; ctx.lineWidth = 2.5;
      for (var cr = 0; cr < 3; cr++) { var ca = -1.2 + cr * .6; ln(Math.cos(ca) * r * .6, Math.sin(ca) * r * .6 - r * .3, Math.cos(ca) * r * 1.1, Math.sin(ca) * r * 1.1 - r * .6); }
      ctx.fillStyle = C.c3; dot(r * .4, -3, 2.4); dot(r * .4, 3, 2.4); }
    else if (e.kind === 'clinger') { ell(0, 0, r, r * .72); ctx.fillStyle = C.c2; ell(-1, -1, r * .6, r * .45); ctx.strokeStyle = C.c2; ctx.lineWidth = 1.6;
      for (var lg = 0; lg < 4; lg++) { var la2 = -1 + lg * .7; ln(Math.cos(la2) * r * .7, Math.sin(la2) * r * .6, Math.cos(la2) * r * 1.4, Math.sin(la2) * r * 1.1); }
      ctx.fillStyle = C.c3; dot(r * .4, -2, 1.8); dot(r * .4, 2, 1.8); }
    else if (e.kind === 'lurker') { ell(0, 0, r * 1.1, r * .68); ctx.fillStyle = C.c2; ell(-2, 0, r * .7, r * .46); ctx.strokeStyle = C.c3; ctx.lineWidth = 2.2;
      for (var lk = 0; lk < 5; lk++) { var la3 = -1.1 + lk * .55; ln(Math.cos(la3) * r * .5, Math.sin(la3) * r * .5, Math.cos(la3) * r * 1.35, Math.sin(la3) * r * 1.35); }
      ctx.fillStyle = '#ff4d61'; dot(r * .55, -3, 2.2); dot(r * .55, 3, 2.2); }
    else if (e.kind === 'drone') { ctx.beginPath(); for (var d6 = 0; d6 < 6; d6++) { var da = d6 * 1.0472; ctx[d6 ? 'lineTo' : 'moveTo'](Math.cos(da) * r, Math.sin(da) * r); } ctx.closePath(); ctx.fill();
      ctx.strokeStyle = C.c3; ctx.lineWidth = 1.5; ctx.stroke(); ctx.fillStyle = C.c2; dot(0, 0, r * .4); ctx.strokeStyle = 'rgba(67,200,255,.5)'; ctx.lineWidth = 1.2;
      for (var rt = 0; rt < 4; rt++) { var ra = rt * 1.5708 + e.ph; circ(Math.cos(ra) * r * .9, Math.sin(ra) * r * .9, r * .45); } }
    else if (e.kind === 'muta') { ell(0, 0, r * .9, r * .6); ctx.fillStyle = C.c2; ell(-2, 0, r * .55, r * .4); var wf = Math.sin(e.ph * 3) * .3;
      ctx.strokeStyle = C.c3; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-2, -r * .3); ctx.quadraticCurveTo(-r * 1.2, -r * (1 + wf), -r * 1.7, -r * .4);
      ctx.moveTo(-2, r * .3); ctx.quadraticCurveTo(-r * 1.2, r * (1 + wf), -r * 1.7, r * .4); ctx.moveTo(r * .4, 0); ctx.quadraticCurveTo(r * 1.3, -r * .6 * (1 + wf), r * 1.8, 0); ctx.stroke();
      ctx.fillStyle = C.c3; dot(r * .45, -2, 1.8); dot(r * .45, 2, 1.8); }
    else { ell(0, 0, r, r * .8); ctx.fillStyle = e.golden ? '#ffd75e' : C.c2; ell(-3, -3, r * .6, r * .45); ctx.strokeStyle = e.golden ? '#ffe9a0' : C.c3; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-6, r * .7); ctx.quadraticCurveTo(-10, r * 1.2, -14, r * 1.1); ctx.moveTo(4, r * .7); ctx.quadraticCurveTo(2, r * 1.3, -2, r * 1.2); ctx.stroke(); }
    ctx.restore();
    if (e.elite) { ctx.save(); ctx.globalAlpha = .55 + .25 * Math.sin(now / 120); ctx.strokeStyle = '#ff4d61'; ctx.lineWidth = 2; circ(e.x, e.y, r + 5); ctx.restore(); }
    if (e.stunT > 0) { ctx.save(); ctx.globalAlpha = .7; ctx.strokeStyle = '#ff6bff'; ctx.lineWidth = 1.6; ctx.setLineDash([3, 4]); circ(e.x, e.y, r + 7); ctx.setLineDash([]); ctx.restore(); }
    if (e.golden) { ctx.save(); ctx.globalAlpha = .8; ctx.strokeStyle = '#ffd75e'; ctx.lineWidth = 1.6; ctx.setLineDash([4, 5]); circ(e.x, e.y, r + 8 + Math.sin(now / 130) * 2); ctx.setLineDash([]);
      ctx.font = '700 10px "JetBrains Mono",monospace'; ctx.textAlign = 'center'; ctx.fillStyle = '#ffd75e'; ctx.fillText('ТАП', e.x, e.y - r - 12); ctx.restore(); }
    if (e.target) { ctx.save(); ctx.globalAlpha = .25; ctx.strokeStyle = '#ffd75e'; ctx.lineWidth = 1; ctx.setLineDash([3, 5]); ln(e.x, e.y, e.target.x, e.target.y); ctx.setLineDash([]); ctx.restore(); }
    if (e.slow > 0) { ctx.save(); ctx.globalAlpha = .5; ctx.strokeStyle = '#7fe9ff'; ctx.lineWidth = 1.4; circ(e.x, e.y, r + 6); ctx.restore(); }
    if (e.buff) { var bt = CFG.buffs.types[e.buff]; if (bt) { ctx.save(); ctx.globalAlpha = .55; ctx.strokeStyle = bt.color; ctx.lineWidth = 1.5; circ(e.x, e.y, r + 3); ctx.restore(); } }
    if (e.shield > 0) { ctx.save(); ctx.globalAlpha = .5 + .2 * Math.sin(now / 110); ctx.strokeStyle = '#b06bff'; ctx.lineWidth = 1.6; ctx.beginPath();
      for (var h = 0; h < 6; h++) { var ah = h * 1.0472 + .5; ctx[h ? 'lineTo' : 'moveTo'](e.x + Math.cos(ah) * (r + 6), e.y + Math.sin(ah) * (r + 6)); } ctx.closePath(); ctx.stroke(); ctx.restore(); }
    if (e.flash > 0) { ctx.save(); ctx.globalAlpha = e.flash / .12 * .8; ctx.fillStyle = '#fff'; dot(e.x, e.y, r + 3); ctx.restore(); }
    if (e.maxHp > 1 || pk('scan')) { var pips = Math.min(Math.max(1, e.maxHp), 8), per = Math.max(1, e.maxHp) / pips;
      for (var hh = 0; hh < pips; hh++) { ctx.fillStyle = (hh + 1) * per <= e.hp ? '#9bec3a' : 'rgba(147,163,196,.3)'; dot(e.x - (pips - 1) * 3.5 + hh * 7, e.y - r - 7, 2.4); } } }
  function drawShot(s) { var col = s.kind === 'arc' ? '#ff9e3d' : s.kind === 'orb' ? '#b06bff' : s.kind === 'spike' ? '#c8a35a' : '#9bec3a';
    ctx.strokeStyle = col; ctx.globalAlpha = .5; ctx.lineWidth = 2; ln(s.px, s.py, s.x, s.y); ctx.globalAlpha = 1;
    var g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.r + 4); g.addColorStop(0, '#fff'); g.addColorStop(.45, col); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; dot(s.x, s.y, s.r + 4);
    if (s.kind === 'spike') { ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(Math.atan2(s.vy, s.vx)); ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(7, 0); ctx.lineTo(-4, -3); ctx.lineTo(-4, 3); ctx.closePath(); ctx.fill(); ctx.restore(); } }
  function drawMine(m) { var heat = m.heat || 0;
    if (heat > .35) { var ang = Math.atan2(m.vy, m.vx), fl2 = m.r * (1.2 + 2.6 * heat); ctx.save(); ctx.translate(m.x, m.y); ctx.rotate(ang);
      ctx.fillStyle = heat > .6 ? 'rgba(255,242,192,.8)' : 'rgba(255,158,61,.7)'; ctx.beginPath(); ctx.moveTo(-m.r * .9, -m.r * .45); ctx.lineTo(-m.r * .9 - fl2, 0); ctx.lineTo(-m.r * .9, m.r * .45); ctx.closePath(); ctx.fill(); ctx.restore(); }
    ctx.save(); ctx.translate(m.x, m.y); ctx.rotate(m.ph * .5); ctx.fillStyle = m.flash > 0 ? '#fff' : '#4a2a10'; dot(0, 0, m.r); ctx.strokeStyle = '#ff9e3d'; ctx.lineWidth = 1.8;
    for (var i = 0; i < 6; i++) { var a = i * 1.047; ln(Math.cos(a) * m.r, Math.sin(a) * m.r, Math.cos(a) * (m.r + 5), Math.sin(a) * (m.r + 5)); }
    ctx.fillStyle = '#ff4d61'; ctx.globalAlpha = .6 + .4 * Math.sin(m.ph * (2 + 6 * heat)); dot(0, 0, m.r * .4); ctx.restore(); }
  function drawEgg(e) { var pr = e.t / e.dur; ctx.save(); ctx.translate(e.x, e.y); var pu = 1 + Math.sin(e.ph * 2) * .06;
    ctx.fillStyle = e.flash > 0 ? '#fff' : '#2f4a18'; ell(0, 0, e.r * pu, e.r * 1.15 * pu); ctx.fillStyle = '#9bec3a'; ctx.globalAlpha = .55 + .35 * pr; ell(0, 1, e.r * .55, e.r * .75);
    ctx.globalAlpha = 1; ctx.strokeStyle = '#ff4d61'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, e.r + 5, -Math.PI / 2, -Math.PI / 2 + TAU * pr); ctx.stroke(); ctx.restore();
    var w = 22, x = e.x - w / 2, y = e.y - e.r - 10; ctx.fillStyle = 'rgba(8,13,20,.85)'; ctx.fillRect(x, y, w, 3); ctx.fillStyle = '#9bec3a'; ctx.fillRect(x, y, w * (e.hp / e.maxHp), 3); }
  function drawCharge(b) { var pr = b.beam.t / b.beam.dur; ctx.save(); ctx.strokeStyle = 'rgba(255,158,61,' + (.25 + .45 * pr) + ')'; ctx.lineWidth = 2 + 5 * pr; ctx.setLineDash([9, 7]); ln(b.x, b.y, CX, CY); ctx.setLineDash([]); ctx.restore(); }
  function drawBeam(bm) { var a = bm.life / bm.max; ctx.save(); ctx.globalAlpha = a; ctx.strokeStyle = 'rgba(255,158,61,.4)'; ctx.lineWidth = 16 * a; ln(bm.x1, bm.y1, bm.x2, bm.y2);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 3 + 9 * a; ln(bm.x1, bm.y1, bm.x2, bm.y2); ctx.restore(); }
  function drawGuards(b, col) { for (var i = 0; i < b.guards.length; i++) { var g = b.guards[i], gf = g.hp / g.maxHp; ctx.save(); ctx.translate(g.x, g.y); ctx.rotate(g.angle + Math.PI / 2);
      ctx.beginPath(); for (var k = 0; k < 6; k++) { var a3 = k * 1.0472; ctx[k ? 'lineTo' : 'moveTo'](Math.cos(a3) * g.r, Math.sin(a3) * g.r); } ctx.closePath();
      ctx.fillStyle = g.flash > 0 ? '#fff' : 'rgba(127,233,255,' + (.3 + .45 * gf).toFixed(2) + ')'; ctx.fill(); ctx.strokeStyle = 'rgba(233,239,252,.65)'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = '#0b3a4a'; dot(0, 0, g.r * .35); ctx.restore();
      var gw = 16, gx = g.x - gw / 2, gy = g.y - g.r - 6; ctx.fillStyle = 'rgba(8,13,20,.85)'; ctx.fillRect(gx, gy, gw, 3); ctx.fillStyle = col; ctx.fillRect(gx, gy, gw * gf, 3); } }
  function drawCrystals(b) { for (var i = 0; i < b.crystals.length; i++) { var c = b.crystals[i], cf = c.hp / c.maxHp; ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.angle);
      ctx.beginPath(); ctx.moveTo(0, -c.r); ctx.lineTo(c.r * .7, 0); ctx.lineTo(0, c.r); ctx.lineTo(-c.r * .7, 0); ctx.closePath();
      ctx.fillStyle = c.flash > 0 ? '#fff' : 'rgba(176,107,255,' + (.32 + .45 * cf).toFixed(2) + ')'; ctx.fill(); ctx.strokeStyle = 'rgba(233,239,252,.6)'; ctx.lineWidth = 1.4; ctx.stroke(); ctx.restore();
      var cw = 16, cx = c.x - cw / 2, cy = c.y - c.r - 6; ctx.fillStyle = 'rgba(8,13,20,.85)'; ctx.fillRect(cx, cy, cw, 3); ctx.fillStyle = '#b06bff'; ctx.fillRect(cx, cy, cw * cf, 3); } }
  function drawBoss(b, now) { var i, fade = b.dying ? cl(b.deathT / CFG.boss.death, 0, 1) : 1, sc = b.dying ? 1 + (1 - fade) * .22 : 1;
    if (b.spawnT > 0) { var pr = 1 - b.spawnT / .5; sc *= .5 + .5 * pr; fade *= Math.min(1, pr * 1.4); }
    if (b.guards.length && !b.dying) { ctx.save(); ctx.strokeStyle = 'rgba(127,233,255,.16)'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 6]); circ(b.x, b.y, gR(b)); ctx.setLineDash([]); ctx.restore(); }
    if (b.crystals.length && !b.dying) { ctx.save(); ctx.strokeStyle = 'rgba(176,107,255,.16)'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 6]); circ(b.x, b.y, cR(b)); ctx.setLineDash([]); ctx.restore(); }
    var pc = b.type === 'omega' ? (b.p === 1 ? '#7fe9ff' : b.p === 2 ? '#ff9e3d' : '#b06bff') : null, ph2 = b.p2 || b.p >= 2;
    if (ph2 && !b.dying) { ctx.save(); ctx.globalAlpha = .12 + .08 * Math.abs(Math.sin(now / 260)); ctx.strokeStyle = '#ff2d4f'; ctx.lineWidth = 2; ctx.setLineDash([6, 8]); circ(b.x, b.y, b.r * 1.5); ctx.setLineDash([]); ctx.restore(); }
    ctx.save(); ctx.translate(b.x, b.y); ctx.scale(sc, sc); ctx.globalAlpha = fade;
    if ((b.type === 'prism' || (b.type === 'omega' && b.p === 3)) && b.phaseT > 0) ctx.globalAlpha = fade * .38;
    var pu = 1 + Math.sin(b.ph) * .06;
    if (b.type === 'cruiser' || (b.type === 'omega' && b.p === 2)) { ctx.rotate(Math.atan2(CY - b.y, CX - b.x)); ctx.fillStyle = ph2 ? '#5a2a08' : '#3a2410';
      ctx.beginPath(); ctx.moveTo(b.r * 1.3, 0); ctx.lineTo(b.r * .5, -b.r * .62); ctx.lineTo(-b.r * 1.1, -b.r * .5); ctx.lineTo(-b.r * 1.3, 0); ctx.lineTo(-b.r * 1.1, b.r * .5); ctx.lineTo(b.r * .5, b.r * .62); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#ff9e3d'; ctx.lineWidth = 2; ctx.stroke();
      if (armored(b)) { ctx.strokeStyle = 'rgba(255,158,61,.55)'; ctx.lineWidth = 3; circ(0, 0, b.r * 1.15); }
      ctx.fillStyle = b.beam ? '#fff' : '#ffd75e'; dot(b.r * .55, 0, b.beam ? b.r * .34 * (1 + .2 * Math.sin(b.ph * 6)) : b.r * .2);
      if (b.beam) { ctx.strokeStyle = '#ff4d61'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(b.r * .55, 0, b.r * .5, -Math.PI / 2, -Math.PI / 2 + TAU * (b.beam.t / b.beam.dur)); ctx.stroke(); } }
    else if (b.type === 'brood') { ctx.fillStyle = b.p2 ? '#2f5a12' : '#26400f'; ell(0, 0, b.r * 1.15 * pu, b.r * .95 * pu); ctx.fillStyle = '#9bec3a'; ctx.globalAlpha = fade * .8;
      for (i = 0; i < 5; i++) { var sa = i * 1.2566 + b.ph * .2; ell(Math.cos(sa) * b.r * .55, Math.sin(sa) * b.r * .45, b.r * .22, b.r * .17, sa); }
      ctx.globalAlpha = fade; ctx.strokeStyle = '#6a8a3a'; ctx.lineWidth = 3;
      for (i = 0; i < 6; i++) { var ta = i * 1.047 + .3; ctx.beginPath(); ctx.moveTo(Math.cos(ta) * b.r * .9, Math.sin(ta) * b.r * .8);
        ctx.quadraticCurveTo(Math.cos(ta) * b.r * 1.5, Math.sin(ta) * b.r * 1.4, Math.cos(ta) * b.r * 1.7, Math.sin(ta) * b.r * 1.6); ctx.stroke(); }
      ctx.fillStyle = G.eggs.length ? '#ff4d61' : '#ffd75e'; dot(0, 0, b.r * .26 * pu); }
    else { var body = pc || (b.p2 ? '#40104a' : '#2a1040'), glow = pc || (b.p2 ? '#ff6bff' : '#b06bff');
      if (b.type === 'prism' || b.type === 'omega') { ctx.rotate(b.ph * .3); ctx.fillStyle = body; ctx.beginPath(); ctx.moveTo(0, -b.r * 1.15); ctx.lineTo(b.r * .85, 0); ctx.lineTo(0, b.r * 1.15); ctx.lineTo(-b.r * .85, 0); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = glow; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = '#ff6bff'; ctx.globalAlpha = fade * .75; ctx.beginPath();
        ctx.moveTo(0, -b.r * .5); ctx.lineTo(b.r * .36, 0); ctx.lineTo(0, b.r * .5); ctx.lineTo(-b.r * .36, 0); ctx.closePath(); ctx.fill(); ctx.globalAlpha = fade; }
      else { ctx.fillStyle = body; ell(0, 0, b.r * pu, b.r * .8 * pu); ctx.fillStyle = glow; ell(-4, -4, b.r * .6, b.r * .45); ctx.strokeStyle = '#5a2a9a'; ctx.lineWidth = 3;
        for (i = 0; i < 4; i++) { var a = i * 1.57 + .6; ctx.beginPath(); ctx.moveTo(Math.cos(a) * b.r * .7, Math.sin(a) * b.r * .7);
          ctx.quadraticCurveTo(Math.cos(a) * b.r * 1.5, Math.sin(a) * b.r * 1.5 + 6, Math.cos(a) * b.r * 1.8, Math.sin(a) * b.r * 1.8); ctx.stroke(); }
        ctx.fillStyle = '#ff4d61'; dot(b.r * .25, -4, 3.4); dot(b.r * .25, 6, 3.4);
        if (b.weak > 0) { var wp = .6 + .4 * Math.abs(Math.sin(now / 100)); ctx.fillStyle = 'rgba(127,233,255,' + wp + ')'; dot(0, 0, b.r * .42);
          ctx.strokeStyle = '#ffd75e'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, b.r * .8, -Math.PI / 2, -Math.PI / 2 + TAU * (b.weak / (b.tier >= 3 ? 1.6 : b.cfg.weakDur))); ctx.stroke(); }
        else { ctx.fillStyle = b.p2 ? '#ff4d61' : '#9bec3a'; dot(0, 0, b.r * .28 * pu); } } }
    if (b.stunT > 0) { ctx.strokeStyle = '#ffd75e'; ctx.lineWidth = 2; ctx.setLineDash([3, 4]); circ(0, 0, b.r + 10); ctx.setLineDash([]); }
    if (b.flash > 0 && !b.dying) { ctx.globalAlpha = fade * (b.flash / .12) * .8; ctx.fillStyle = '#fff'; dot(0, 0, b.r + 4); } ctx.restore();
    if (!b.dying) { if (b.guards.length) drawGuards(b, b.type === 'omega' ? '#ffd75e' : '#7fe9ff'); if (b.crystals.length) drawCrystals(b); }
    ctx.save(); ctx.font = '700 10px "JetBrains Mono",monospace'; ctx.textAlign = 'center'; var lx = cl(b.x, 62, W - 62), ly = cl(b.y + b.r + 16, 14, H - 6);
    if (b.dying) { ctx.fillStyle = '#ffd75e'; ctx.globalAlpha = .6 + .4 * Math.sin(now / 90); ctx.fillText('ДЕТОНАЦИЯ…', lx, cl(b.y - b.r - 18, 14, H - 6)); ctx.restore(); return; }
    if (b.type === 'omega') { ctx.fillStyle = pc; ctx.fillText('ФАЗА ' + b.p + '/3', lx, cl(b.y - b.r - 22, 14, H - 6)); }
    else if (b.type === 'warden' && b.weak > 0) { ctx.fillStyle = '#7fe9ff'; ctx.fillText('ТАПАЙ ЯДРО', lx, ly); }
    else if (b.type === 'prism' && b.phaseT > 0) { ctx.fillStyle = '#b06bff'; ctx.fillText('НЕУЯЗВИМА', lx, ly); }
    else if (b.type === 'cruiser' && b.beam) { ctx.fillStyle = '#ff9e3d'; ctx.fillText('ТАПАЙ ЯДРО — ПРЕРВИ ЛУЧ', lx, ly); }
    else if (b.type === 'cruiser' && b.exposeT > 0) { ctx.fillStyle = '#ffd75e'; ctx.fillText('ЯДРО ОТКРЫТО — ТАП', lx, ly); }
    else if (b.type === 'brood' && G.eggs.length) { ctx.fillStyle = '#9bec3a'; ctx.fillText('БРОНЯ ОТ КЛАДОК: ' + G.eggs.length, lx, ly); }
    ctx.restore(); }
  function drawCrate(c) { var col = CFG.crates.colors[c.kind] || '#ffd75e'; ctx.save(); ctx.globalAlpha = .3; ctx.strokeStyle = col; ctx.lineWidth = 2; ln(c.px, c.py, c.x, c.y); ctx.restore();
    ctx.save(); ctx.translate(c.x, c.y); ctx.scale(Z, Z); var blink = c.ttl < 2.5 ? (.4 + Math.abs(Math.sin(c.ph * 3)) * .6) : 1; ctx.globalAlpha = blink;
    ctx.strokeStyle = col; ctx.lineWidth = 1.6; ctx.setLineDash([5, 5]); ctx.save(); ctx.rotate(c.ph * .4); circ(0, 0, 24 + Math.sin(c.ph * 1.5) * 3); ctx.restore(); ctx.setLineDash([]);
    ctx.fillStyle = '#131c28'; ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.beginPath(); ctx.rect(-13, -13, 26, 26); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = 2.2; var p = iconPath(c.kind);
    if (p) ctx.stroke(p); else { ctx.beginPath(); ctx.moveTo(-6, -6); ctx.lineTo(6, 6); ctx.moveTo(6, -6); ctx.lineTo(-6, 6); ctx.stroke(); }
    ctx.globalAlpha = .8 * blink; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 18, -Math.PI / 2, -Math.PI / 2 + TAU * (c.ttl / (CFG.crates.ttl + 2 * pk('magnet')))); ctx.stroke();
    if (c.age < 2.2) { ctx.globalAlpha = .9; ctx.font = '700 9px "JetBrains Mono",monospace'; ctx.textAlign = 'center'; ctx.fillStyle = col; ctx.fillText('ТАП', 0, 30); }
    ctx.restore(); ctx.globalAlpha = 1; }

  /* ---------- HUD ---------- */
  var hc = {};
  function badge(id, on) { var e = $(id); if (e) e.classList.toggle('off', !on); }
  function hudWeapon() { if (!G) return; var w = G.boost, name, col, count, frac, key;
    if (!w) { name = 'GAUSS'; count = '∞'; frac = 1; col = '#93a3c4'; key = 'gauss'; }
    else { var B = CFG.boosts[w]; name = B.short; count = G.ammo + '/' + B.ammo; frac = G.ammo / B.ammo; col = B.color; key = w + ':' + G.ammo; }
    if (hc.w === key) return; hc.w = key; setText('#hw-name', name); setText('#hw-count', count); setWidth('#hw-bar-fill', frac * 100);
    var wb = $('#bd-weapon'); if (wb) { wb.style.borderColor = col; wb.style.color = col; }
    var f = $('#hw-bar-fill'); if (f) f.style.background = col; var nm = $('#hw-name'); if (nm) nm.style.color = col;
    var d = $('#btn-dump'); if (d) { d.disabled = !w; d.style.borderColor = w ? col : ''; d.style.color = w ? col : ''; } }
  function hudAlt() { if (!G) return; var A = bk().alt, cost = altCost(), ok = altReady();
    var frac = G.altCd > 0 ? 1 - G.altCd / A.cd : (cost === 0 ? 1 : Math.min(1, G.energy / cost));
    var txt = G.altCd > 0 ? G.altCd.toFixed(1) + 'с' : (cost === 0 ? 'БЕСПЛАТНО' : cost + '⚡');
    if (A.kind === 'marines') txt += ' · ' + G.marines.length + '/' + marineMax();
    if (A.kind === 'barrier' && G.dome) txt = 'КУПОЛ ' + G.dome.life.toFixed(1) + 'с';
    setText('#bg-alt', txt); setWidth('#alt-fill', frac * 100);
    var e = $('#bd-alt'); if (e) { e.classList.toggle('ready', ok); e.classList.toggle('active', ok && freeAlt()); }
    var f = $('#alt-fill'); if (f) f.style.background = bk().accent;
    var b = $('#btn-alt'); if (b) { b.disabled = !ok; b.classList.toggle('ready', ok); b.title = A.name + ' · ' + cost + ' энергии · ПКМ, E или тап по бункеру'; } }
  function hud() { if (!G) return; var sc = $('#hud-score'); if (sc) { sc.textContent = G.score; sc.classList.toggle('neg', G.score < 0); }
    setWidth('#hp-fill', G.hp / G.maxHp * 100); setText('#hp-num', G.hp + '/' + G.maxHp);
    var hb = $('#hpbar'); if (hb) hb.classList.toggle('low', G.hp <= 4);
    var ef = G.energy / maxE(); setWidth('#en-fill', ef * 100); setText('#en-num', Math.round(G.energy));
    var eb = $('#enbar'); if (eb) eb.classList.toggle('low', ef < .25);
    setText('#bg-bunker', bk().name); var bb = $('#bd-bunker'); if (bb) { bb.style.borderColor = bk().color; bb.style.color = bk().color; }
    hudWeapon(); hudAlt();
    setText('#bg-stim', G.stim > 0 ? Math.ceil(G.stim) + 'с' : '—'); badge('#bd-stim', G.stim > 0);
    var st = $('#bd-stim'); if (st) st.classList.toggle('on', G.stim > 0);
    setText('#bg-stasis', G.timed.stasis > 0 ? Math.ceil(G.timed.stasis) + 'с' : '—'); badge('#bd-stasis', G.timed.stasis > 0);
    var sa = $('#bd-stasis'); if (sa) sa.classList.toggle('on', G.timed.stasis > 0);
    setText('#bg-harvest', harvest() ? '×2 ' + Math.ceil(G.timed.harvest) + 'с' : '—'); badge('#bd-harvest', harvest());
    var ha = $('#bd-harvest'); if (ha) ha.classList.toggle('on', harvest());
    var m = cMul(), fv = fever(), mx = cMaxAt(), ck = G.combo + ':' + m + ':' + fv;
    if (hc.c !== ck) { hc.c = ck; setWidth('#combo-fill', Math.min(100, G.combo / mx * 100)); setText('#bg-combo', '×' + m + (m >= 3 ? ' 🔥' : (fv ? ' ⚡' : '')));
      var ce = $('#bd-combo'); if (ce) { ce.classList.toggle('fever', fv && m < 3); ce.classList.toggle('max', m >= 3); }
      var cf = $('#combo-fill'); if (cf) cf.style.background = m >= 3 ? 'linear-gradient(90deg,#ff9e3d,#ff2d4f)' : (fv ? 'linear-gradient(90deg,#ff9e3d,#ffd75e)' : 'linear-gradient(90deg,#43c8ff,#9bec3a)'); }
    var cur = msT(G.mile), next = msT(G.mile + 1), prog = cl((G.score - cur) / (next - cur), 0, 1), mk = Math.round(prog * 40) + ':' + G.pending;
    if (hc.ms !== mk) { hc.ms = mk; setWidth('#ms-fill', prog * 100); setText('#ms-label', G.pending > 0 ? ('★' + G.pending) : ('→' + next));
      var me = $('#bd-trophy'); if (me) me.classList.toggle('ready', G.pending > 0); } hudBoss(false); }
  function hudBoss(force) { var bar = $('#bossbar'); if (!bar) return; var b = G && G.boss;
    if (!b) { var ik = 'idle:' + (G ? G.wave : 1) + ':' + (G && G.approach > 0 ? 1 : 0) + ':' + (G ? G.bosses : 0); if (hc.bb === ik && !force) return; hc.bb = ik;
      bar.classList.add('is-idle'); bar.style.setProperty('--bb', '#2a3d55'); setText('#bb-icon', '◈');
      setText('#bb-name', G && G.approach > 0 ? 'СИГНАТУРА' : 'СЕКТОР ЧИСТ');
      setText('#bb-title', G && G.approach > 0 ? 'босс выходит на периметр' : 'сигнатура босса не обнаружена'); setText('#bb-phase', '—');
      var p0 = $('#bb-phase'); if (p0) p0.classList.remove('p2'); setText('#bb-lvl', (G ? G.bosses : 0) + '/' + CFG.boss.victoryLevel); setWidth('#bb-fill', 0);
      setText('#bb-sub', G && G.approach > 0 ? 'ПРИБЛИЖЕНИЕ · ' + Math.max(0, G.approach).toFixed(1) + 'С' : 'ОЖИДАНИЕ · ВОЛНА ' + (G ? G.wave : 1));
      var z0 = $('#bb-zone'), m0 = $('#bb-mark'); if (z0) z0.style.width = '0%'; if (m0) m0.style.left = '50%'; return; }
    bar.classList.remove('is-idle'); var sub;
    if (b.dying) sub = 'ДЕТОНАЦИЯ…';
    else if (b.type === 'omega') sub = 'ФАЗА ' + b.p + '/3' + (b.superTel > 0 ? ' · ⚠ СУПЕР' : '') + (armored(b) ? ' · БРОНЯ' : '') + ' · ДРОНЫ ' + nDrones();
    else if (b.type === 'warden') sub = 'СТРАЖИ ' + b.guards.length + (b.weak > 0 ? ' · ЯДРО ОТКРЫТО' : '');
    else if (b.type === 'brood') sub = 'КЛАДКИ ' + G.eggs.length + (G.eggs.length ? ' · БРОНЯ' : ' · УЯЗВИМА');
    else if (b.type === 'cruiser') sub = (b.beam ? 'ЗАРЯД ' + Math.round(100 * b.beam.t / b.beam.dur) + '%' : b.exposeT > 0 ? 'ЯДРО ОТКРЫТО' : 'БРОНЯ') + ' · МИНЫ ' + G.mines.length;
    else sub = 'КРИСТАЛЛЫ ' + b.crystals.length + (b.phaseT > 0 ? ' · ФАЗА' : b.stunT > 0 ? ' · ОГЛУШЕНА' : ' · УЯЗВИМА');
    if ((b.p2 || b.p >= 2) && !b.dying) sub += ' · МИНИ-ЗАЛП ' + Math.max(0, b.miniT).toFixed(0) + 'С';
    var key = b.name + b.level + b.p + (b.dying ? 'D' : Math.round(b.hp)) + sub; if (!force && hc.bb === key) return; hc.bb = key;
    bar.style.setProperty('--bb', b.color); setText('#bb-icon', b.cfg.icon); setText('#bb-name', b.name); setText('#bb-title', b.epithet);
    setText('#bb-lvl', b.level + '/' + CFG.boss.victoryLevel);
    var ph = $('#bb-phase'); if (ph) { ph.textContent = b.dying ? 'СМЕРТЬ' : (b.type === 'omega' ? ('ФАЗА ' + b.p + '/3') : (b.p2 ? 'ФАЗА 2' : 'ФАЗА 1')); ph.classList.toggle('p2', b.dying || b.p2 || b.p >= 2); }
    setWidth('#bb-fill', Math.max(0, 100 * (b.dying ? 0 : b.hp / b.maxHp))); setText('#bb-sub', b.cfg.short + ' · ' + sub);
    var pz = (b.type === 'omega' ? CFG.boss.omegaP3 * 100 : CFG.boss.phase2At * 100) + '%';
    var z = $('#bb-zone'), mk = $('#bb-mark'); if (z) z.style.width = pz; if (mk) mk.style.left = pz; }

  /* ---------- поток ---------- */
  function show(sel) { ['#ov-start', '#ov-pause', '#ov-over', '#ov-bonus'].forEach(function (s) { var e = $(s); if (e) e.classList.toggle('hidden', s !== sel); }); }
  function hideAll() { ['#ov-start', '#ov-pause', '#ov-over', '#ov-bonus'].forEach(function (s) { var e = $(s); if (e) e.classList.add('hidden'); }); }
  function syncMusic() { var b = $('#btn-music'); if (!b) return; if (!BM) { b.disabled = true; b.classList.add('off'); return; } b.classList.toggle('off', !BM.isOn()); }
  function start() { if (!chosen) { toast('Сначала выбери бункер'); return; } unlock(); clearPtr(); hints.length = 0; tap.t = 0;
    if (BM) { BM.start(); BM.setIntensity(0); if (BM.setTier) BM.setTier(0); } syncMusic();
    G = fresh(chosen); bgTier = 0; buildBg(); hc = {}; hud(); hudBoss(true); state = 'play'; hideAll(); startWave(1);
    fl(CX, CY + BR + 58, 'ПКМ / ТАП ПО БУНКЕРУ — ' + chosen.alt.name, '#7fe9ff', 1); }
  function toMenu() { state = 'menu'; G = null; clearPtr(); hideAll(); show('#ov-start'); renderTiles(); updateStartBtn(); if (BM) BM.setIntensity(0); }
  function pause() { if (state !== 'play' || G.phase === 'inter') return; clearPtr(); state = 'pause'; show('#ov-pause'); if (BM) BM.setDuck(true); }
  function resume() { if (state !== 'pause') return; unlock(); state = 'play'; hideAll(); if (BM) BM.setDuck(false); }
  function dumpBoost() { if (state !== 'play' || !G || !G.boost) return; var B = CFG.boosts[G.boost], left = G.ammo; G.boost = null; G.ammo = 0;
    fl(CX, CY - BR - 24, 'СБРОС · ' + left + ' ЗАРЯДОВ', B.color); burst(CX, CY - BR, '#93a3c4', 9, 80); S.dump(); buzz(15); hudWeapon(); }
  var QUOTES = ['«Держались дольше, чем снабжение обещало. Уже легенда.» — штаб Мар-Сары', '«Рой съел бункер, но подавился дисциплиной.» — сержант Дейвис',
    '«Периметр пал. Кофе — нет.» — журнал поста 13', '«Мини-залп дошёл до стены. Альт был на перезарядке.» — техник Морро'];
  var WINQ = ['«Десять боссов, тридцать волн. Сектор чист. Смена закрыта.» — штаб Мар-Сары', '«Страж, матка, крейсер, призма и сама Омега — все легли.» — сержант Дейвис'];
  function finishRun(win) { if (state === 'over') return; state = 'over'; clearPtr(); G.victory = !!win; if (BM) { BM.setIntensity(0); BM.setDuck(false); }
    var fr = []; if (META) fr = META.bump({ kills: G.kills, bosses: G.bosses, bestWave: G.wave, reds: G.run.reds, bestCombo: G.run.bestCombo,
      maxMul: G.run.maxMul >= 3 ? 1 : 0, alts: G.run.alts, marines: G.run.marines, bestScore: G.score, bestTime: Math.round(G.t), wins: win ? 1 : 0, runs: 1 });
    var rec = G.score > LB.best(), re = $('#ov-record'); if (re) re.style.display = rec ? '' : 'none';
    if (win) { setText('#ov-kick', 'ОМЕГА уничтожена на волне 30 · сектор очищен'); var t = $('#ov-title'); if (t) { t.textContent = 'ПОБЕДА'; t.className = 'ov-title win'; }
      setText('#st-quote', pick(WINQ)); S.win(); buzz([80, 40, 80, 40, 120]); G.flash = 1; G.shake = 10;
      for (var i = 0; i < 6; i++) burst(CX + (Math.random() * 2 - 1) * W * .3, CY + (Math.random() * 2 - 1) * H * .3, ['#ffd75e', '#9bec3a', '#43c8ff'][i % 3], 18, 170); }
    else { setText('#ov-kick', 'Связь с постом потеряна'); var t2 = $('#ov-title'); if (t2) { t2.textContent = 'Бункер пал'; t2.className = 'ov-title red'; }
      setText('#st-quote', pick(QUOTES)); S.over(); buzz([90, 50, 90]); }
    setText('#st-score', G.score); setText('#st-kills', G.kills); setText('#st-wave', G.bossWave ? (G.wave + '·БОСС') : G.wave);
    setText('#st-boss', G.bosses + '/' + CFG.boss.victoryLevel);
    var mm = Math.floor(G.t / 60), ss = Math.floor(G.t % 60); setText('#st-time', mm + ':' + (ss < 10 ? '0' : '') + ss);
    var ul = $('#ov-unlocks'); if (ul) ul.innerHTML = fr.map(function (a) { return '<div class="unlock"><i>' + a.icon + '</i><div><b>' + esc(a.name) + '</b><span>' + esc(a.unlocks) + '</span></div></div>'; }).join('');
    fr.forEach(function (a, i) { setTimeout(function () { achPop(a); }, i * 600); }); if (fr.length) { renderMeta(); renderTiles(); }
    var ni = $('#player-name'), sb = $('#btn-save'); if (ni && sb) { ni.disabled = false; sb.disabled = false; sb.textContent = '💾 Сохранить'; ni.value = LB.name(); }
    show('#ov-over'); setTimeout(function () { if (ni) ni.focus(); }, 60); }
  function gameOver() { finishRun(false); }
  function victory() { G.enemies.length = 0; G.eshots.length = 0; G.latched.length = 0; G.queue.length = 0; G.eggs.length = 0; G.mines.length = 0;
    G.beams.length = 0; G.reds.length = 0; G.redTel.length = 0; G.pending = 0; hudBoss(true); finishRun(true); }
  function saveScore() { if (state !== 'over' || !G) return; var ni = $('#player-name'), sb = $('#btn-save'); if (!ni || !sb) return;
    var name = (ni.value || '').trim().slice(0, 16) || 'АНОНИМ'; LB.setName(name); ni.disabled = true; sb.disabled = true; sb.textContent = '⏳ Запись…';
    var run = { name: name, score: G.score, wave: G.wave, victory: G.victory, bosses: G.bosses, duration: Math.round(G.t) };
    LB.add(run); renderBoard(); setText('#hud-best', LB.best());
    LB.submit(run).then(function (info) { if (info && info.ok) { sb.textContent = '✓ В журнале сектора'; toast('Место в секторе: #' + (info.rank || '?')); }
      else if (info && info.error === 'local') { sb.textContent = '✓ Сохранено локально'; toast('Записано в журнал этого браузера'); }
      else { sb.textContent = '✓ В очереди'; toast('Нет связи: уйдёт автоматически'); } renderBoard(); S.power(); }); }

  /* ---------- плитки бункеров ---------- */
  function bunkerSVG(b) { var c = b.accent, inner = '';
    if (b.id === 'bastion') inner = '<path d="M17 5 L28 11 L28 23 L17 29 L6 23 L6 11 Z" fill="none" stroke="' + c + '" stroke-width="2"/><circle cx="17" cy="17" r="4" fill="' + c + '"/>';
    else if (b.id === 'lance') inner = '<path d="M6 17 H26 M21 11 L28 17 L21 23" fill="none" stroke="' + c + '" stroke-width="2.4"/><rect x="4" y="13" width="7" height="8" rx="2" fill="' + c + '"/>';
    else if (b.id === 'mortar') inner = '<path d="M7 26 A10 10 0 0 1 27 26" fill="none" stroke="' + c + '" stroke-width="2.4"/><path d="M17 24 L17 7 M13 11 L17 6 L21 11" fill="none" stroke="' + c + '" stroke-width="2.4"/>';
    else if (b.id === 'marine') inner = '<circle cx="17" cy="10" r="4.5" fill="none" stroke="' + c + '" stroke-width="2"/><path d="M8 28 L17 17 L26 28" fill="none" stroke="' + c + '" stroke-width="2.4"/><path d="M20 15 L29 12" stroke="' + c + '" stroke-width="2"/>';
    else if (b.id === 'tesla') inner = '<path d="M20 4 L10 17 H17 L13 30 L25 15 H18 Z" fill="' + c + '"/>';
    else inner = '<path d="M17 4 L28 10 V20 L17 30 L6 20 V10 Z" fill="none" stroke="' + c + '" stroke-width="2"/><path d="M17 11 L22 14 V19 L17 23 L12 19 V14 Z" fill="' + c + '"/>';
    return '<svg viewBox="0 0 34 34" aria-hidden="true">' + inner + '</svg>'; }
  function bars(b) { var rows = [['Дальн.', b.range / 700], ['Темп', (1 / b.rate) / 6.7], ['Урон', b.dmg / 2], ['Прочн.', b.hull / 14], ['Энерг.', b.energy / 140]];
    return rows.map(function (r) { return '<div class="tb"><em>' + r[0] + '</em><i><u style="width:' + Math.round(cl(r[1], .08, 1) * 100) + '%"></u></i></div>'; }).join(''); }
  function renderTiles() { var host = $('#tiles'); if (!host) return;
    host.innerHTML = CFG.bunkers.map(function (b, i) { var open = bunkerOpen(b, i), ach = b.unlock && META ? META.achById(b.unlock) : null;
      return '<button class="tile' + (chosen && chosen.id === b.id ? ' sel' : '') + (open ? '' : ' lock') + '" data-bk="' + b.id + '"' + (open ? '' : ' disabled') + ' style="--tc:' + b.color + '">' +
        '<div class="tile-top"><span class="tile-art">' + bunkerSVG(b) + '</span><span class="tile-id"><b>' + esc(b.name) + '</b><span>' + esc(b.role) + '</span></span></div>' +
        '<div class="tile-bars">' + bars(b) + '</div><div class="tile-alt"><b>⌁ ' + esc(b.alt.name) + ' · ' + b.alt.cost + '⚡</b>' + esc(b.alt.desc) + '</div>' +
        (open ? '' : '<div class="tile-lock">🔒 ' + (ach ? esc(ach.name) : 'достижение') + '</div>') + '</button>'; }).join('');
    host.querySelectorAll('.tile').forEach(function (t) { t.addEventListener('click', function () { if (t.classList.contains('lock')) return;
      var id = t.getAttribute('data-bk'); chosen = CFG.bunkers.filter(function (b) { return b.id === id; })[0];
      host.querySelectorAll('.tile').forEach(function (x) { x.classList.toggle('sel', x === t); }); updateStartBtn(); unlock(); S.tap(); }); }); }
  function updateStartBtn() { var b = $('#btn-start'); if (!b) return; b.disabled = !chosen; b.textContent = chosen ? ('⚔ В бой · ' + chosen.name) : '⚔ Выбери бункер';
    setText('#pick-hint', chosen ? chosen.alt.name + ' · ' + chosen.alt.cost + ' энергии' : 'плитка задаёт ТТХ и альтернативный огонь'); }

  /* ---------- мета ---------- */
  function achPop(a) { var host = $('#ach-pop'); if (!host) return; var d = document.createElement('div'); d.className = 'apop';
    d.innerHTML = '<i>' + a.icon + '</i><div><b>' + esc(a.name) + '</b><span>' + esc(a.unlocks) + '</span></div>';
    host.appendChild(d); S.ach(); buzz([30, 20, 40]); setTimeout(function () { d.remove(); }, 5200); }
  function renderMeta() { if (!META) return; var done = 0; META.achievements.forEach(function (a) { if (META.unlocked(a.id)) done++; });
    setText('#meta-count', done + ' / ' + META.achievements.length);
    var S2 = META.stats, cells = [['Убито', S2.kills], ['Боссов', S2.bosses], ['Волна', S2.bestWave], ['Залпов', S2.reds], ['Комбо', S2.bestCombo], ['Очки', S2.bestScore]];
    var ms = $('#meta-stats'); if (ms) ms.innerHTML = cells.map(function (c) { return '<div class="ms"><b>' + (c[1] || 0) + '</b><em>' + c[0] + '</em></div>'; }).join('');
    var grid = $('#ach-grid'); if (!grid) return;
    grid.innerHTML = META.achievements.map(function (a) { var ok = META.unlocked(a.id), pr = META.progress(a), cur = Math.min(S2[a.stat] || 0, a.goal);
      return '<div class="ach' + (ok ? ' done' : '') + '"><div class="ach-ico">' + a.icon + '</div><div><b>' + esc(a.name) + '</b><p>' + esc(a.desc) + '</p>' +
        '<div class="bar"><u style="width:' + Math.round(pr * 100) + '%"></u></div><span class="num">' + cur + ' / ' + a.goal + (ok ? ' · ОТКРЫТО' : '') + '</span>' +
        '<span class="rew">🔓 ' + esc(a.unlocks) + '</span></div></div>'; }).join(''); }

  /* ---------- журнал ---------- */
  var boardMode = 'top';
  function netState(t, c) { var e = $('#net-state'); if (!e) return; e.textContent = t; e.className = 'net' + (c ? ' ' + c : ''); }
  function rowHtml(i, name, meta, score, tags) { return '<li class="lb-row' + (i === 0 ? ' lb-top' : '') + '"><span class="lb-rank">' +
    (i === 0 ? '👑' : i === 1 ? '🥈' : i === 2 ? '🥉' : (i + 1)) + '</span><span class="lb-name">' + esc(name) + tags + '</span><span class="lb-meta">' + esc(meta) + '</span><span class="lb-score">' + (score | 0) + '</span></li>'; }
  function renderBoard() { var list = $('#board-list'), sub = $('#board-sub'); if (!list) return;
    if (boardMode === 'mine') { var mine = LB.mine(); if (sub) sub.textContent = 'мои забеги · ' + mine.length + ' записей';
      list.innerHTML = mine.length ? mine.map(function (r, i) { return rowHtml(i, r.n, (r.v ? 'ПОБЕДА · ' : '') + 'волна ' + r.w + ' · боссов ' + r.b, r.s, r.v ? '<span class="lb-tag win">WIN</span>' : ''); }).join('') : '<li class="lb-empty">Здесь появятся твои забеги.</li>';
      netState(LB.configured() ? 'онлайн · очередь ' + LB.queueLen() : 'локальный журнал', LB.configured() ? 'ok' : ''); return; }
    var lt = LB.top();
    function paint(note, cls) { if (sub) sub.textContent = note;
      list.innerHTML = lt.length ? lt.map(function (p, i) { var tags = (p.v ? '<span class="lb-tag win">WIN</span>' : '') + (p.d === LB.device() ? '<span class="lb-tag me">ТЫ</span>' : '');
        return rowHtml(i, p.n, 'боссов ' + p.b + ' · забегов ' + (p.runs || 1), p.s, tags); }).join('') : '<li class="lb-empty">Журнал пуст. Стань первым.</li>';
      netState(LB.configured() ? 'нет связи · локальная копия' : 'локальный журнал', LB.configured() ? 'warn' : ''); }
    if (!LB.configured()) { paint('локальный журнал · топ-10 по лучшему забегу', ''); return; }
    if (sub) sub.textContent = 'загрузка журнала сектора…'; list.innerHTML = '<li class="lb-empty">⏳ связь с орбитой…</li>';
    LB.fetchTop().then(function (res) { if (sub) sub.textContent = 'онлайн-журнал · сезон ' + (res.season || 1) + ' · топ-10';
      list.innerHTML = res.top.length ? res.top.map(function (p, i) { return rowHtml(i, p.name || p.n, 'боссов ' + (p.bosses || p.b || 0), p.score || p.s, (p.victory || p.v) ? '<span class="lb-tag win">WIN</span>' : ''); }).join('') : '<li class="lb-empty">Онлайн-журнал пуст.</li>';
      netState('онлайн · очередь ' + LB.queueLen(), 'ok'); }).catch(function () { paint('нет связи · показан локальный топ', 'warn'); }); }

  /* ---------- управление ---------- */
  $('#btn-start').addEventListener('click', start);
  $('#btn-again').addEventListener('click', start);
  $('#btn-restart-p').addEventListener('click', start);
  $('#btn-restart-b').addEventListener('click', start);
  $('#btn-menu-p').addEventListener('click', toMenu);
  $('#btn-menu-o').addEventListener('click', toMenu);
  $('#btn-resume').addEventListener('click', resume);
  $('#btn-pause').addEventListener('click', function () { state === 'play' ? pause() : resume(); });
  $('#btn-alt').addEventListener('click', function () { useAlt(); });
  $('#btn-dump').addEventListener('click', dumpBoost);
  $('#btn-save').addEventListener('click', saveScore);
  $('#player-name').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); saveScore(); } });
  $('#btn-music').addEventListener('click', function () { if (BM) { BM.toggle(); syncMusic(); } });
  $('#btn-mute').addEventListener('click', function () { muted = !muted; try { localStorage.setItem('bunker13.mute', muted ? '1' : '0'); } catch (e) {}
    $('#btn-mute').textContent = muted ? '🔇' : '🔊'; if (master) master.gain.value = muted ? 0 : CFG.audio.master; });
  $('#btn-mute').textContent = muted ? '🔇' : '🔊';
  document.querySelectorAll('[data-board]').forEach(function (t) { t.addEventListener('click', function () { boardMode = t.getAttribute('data-board');
    document.querySelectorAll('[data-board]').forEach(function (x) { x.classList.toggle('active', x === t); }); renderBoard(); }); });
  var rf = $('#btn-refresh'); if (rf) rf.addEventListener('click', function () { if (!LB.configured()) { renderBoard(); toast('Журнал работает локально'); return; }
    netState('проверка связи…', 'warn'); LB.flush().then(function (n) { renderBoard(); if (n) toast('Отправлено из очереди: ' + n); }); });
  var ex = $('#btn-export'); if (ex) ex.addEventListener('click', function () { LB.exportJson(); toast('Журнал выгружен в JSON'); });
  var msBtn = $('#meta-sync'); if (msBtn) msBtn.addEventListener('click', function () { if (!META || !META.configured()) { toast('Адрес Apps Script не заполнен — прогресс хранится локально'); return; }
    toast('Синхронизация…'); META.pull().then(function (ch) { return META.flush().then(function () { if (ch) { renderMeta(); renderTiles(); } toast(ch ? 'Прогресс обновлён с сервера' : 'Прогресс отправлен'); }); }); });
  var meBtn = $('#meta-export'); if (meBtn) meBtn.addEventListener('click', function () { if (META) { META.exportJson(); toast('Метапрогресс выгружен'); } });
  var mrBtn = $('#meta-reset'); if (mrBtn) mrBtn.addEventListener('click', function () { if (!META) return;
    if (!confirm('Сбросить весь метапрогресс и достижения? Журнал забегов останется.')) return;
    META.reset(); chosen = null; renderMeta(); renderTiles(); updateStartBtn(); toast('Метапрогресс сброшен'); });
  document.addEventListener('keydown', function (e) { if (e.target && e.target.tagName === 'INPUT') return;
    if (e.code === 'KeyP') { state === 'play' ? pause() : resume(); }
    else if (e.code === 'KeyM') $('#btn-mute').click();
    else if (e.code === 'KeyU') { if (BM) { BM.toggle(); syncMusic(); } }
    else if (e.code === 'KeyF') $('#btn-fs').click();
    else if (e.code === 'KeyR' && (state === 'over' || state === 'pause')) start();
    else if (e.code === 'KeyQ' && state === 'play') dumpBoost();
    else if ((e.code === 'KeyE' || e.code === 'Space') && state === 'play') { e.preventDefault(); useAlt(); } });
  document.addEventListener('visibilitychange', function () { if (document.hidden && state === 'play' && G && G.phase === 'combat') pause(); });
  window.addEventListener('orientationchange', function () { setTimeout(function () { resize(); if (state === 'play' && G && G.phase === 'combat') { pause(); toast('Пауза: телефон повёрнут'); } }, 280); });
  window.addEventListener('online', function () { LB.flush().then(function (n) { if (n) { toast('Отправлено из очереди: ' + n); renderBoard(); } }); if (META) META.flush(); });
  setInterval(function () { if (LB.configured() && boardMode === 'top' && !document.hidden) renderBoard(); }, (LB.pollSec || 45) * 1000);
  var fsBtn = $('#btn-fs');
  function nativeCap() { return !!(frame.requestFullscreen || frame.webkitRequestFullscreen); }
  function inNative() { return !!(document.fullscreenElement || document.webkitFullscreenElement); }
  function inFake() { return document.body.classList.contains('fake-fs'); }
  function setFsIcon() { var on = inNative() || inFake(); if (fsBtn) fsBtn.textContent = on ? '✖' : '⛶'; }
  function fakeOn() { document.body.classList.add('fake-fs'); setTimeout(function () { resize(); setFsIcon(); }, 80); }
  function fakeOff() { document.body.classList.remove('fake-fs'); setTimeout(function () { resize(); setFsIcon(); }, 80); }
  if (fsBtn) fsBtn.addEventListener('click', function () { unlock();
    if (inNative() || inFake()) { if (inNative()) { if (document.exitFullscreen) document.exitFullscreen(); else if (document.webkitExitFullscreen) document.webkitExitFullscreen(); } if (inFake()) fakeOff(); return; }
    if (nativeCap()) { var p = frame.requestFullscreen ? frame.requestFullscreen() : frame.webkitRequestFullscreen(); if (p && p.catch) p.catch(fakeOn); } else fakeOn();
    try { if (screen.orientation && screen.orientation.lock) { var q = screen.orientation.lock('landscape'); if (q && q.catch) q.catch(function () {}); } } catch (e) {} });
  ['fullscreenchange', 'webkitfullscreenchange'].forEach(function (ev) { document.addEventListener(ev, function () { setTimeout(function () { resize(); setFsIcon(); }, 80); }); });
  setFsIcon();

  /* ---------- ввод ---------- */
  cv.addEventListener('pointerdown', function (e) { if (state !== 'play' || G.phase !== 'combat') return; e.preventDefault(); unlock();
    var p = toWorld(e.clientX, e.clientY), now = performance.now(); if (p.x < 0 || p.x > W || p.y < 0 || p.y > H) return;
    if (e.button === 2 || e.buttons === 2) { tap.t = 0; useAlt(p.x, p.y); return; }
    if (COARSE && isDouble(p.x, p.y, now)) { tap.t = 0; clearPtr(); useAlt(p.x, p.y); hint(p.x, p.y, '#ff9e3d', true); return; }
    tap = { t: now, x: p.x, y: p.y, down: now, held: 0 };
    if (handleTap(p.x, p.y)) { if (isBunker(p.x, p.y)) hint(CX, CY, '#ff9e3d', false); return; }
    G.aim = Math.atan2(p.y - CY, p.x - CX); pointers[e.pointerId] = { x: p.x, y: p.y, cd: gRate(G.boost) }; fireAt(p.x, p.y); hint(p.x, p.y, '#ffd75e', false);
    try { cv.setPointerCapture(e.pointerId); } catch (err) {} });
  cv.addEventListener('pointermove', function (e) { if (state !== 'play' || !G) return; var c = toWorld(e.clientX, e.clientY), p = pointers[e.pointerId];
    if (p) { p.x = c.x; p.y = c.y; } if (c.x < 0 || c.x > W || c.y < 0 || c.y > H) return; if (!COARSE || p) G.aim = Math.atan2(c.y - CY, c.x - CX); });
  function endPtr(e) { if (tap.t && tap.down) tap.held = performance.now() - tap.down; delete pointers[e.pointerId]; }
  cv.addEventListener('pointerup', endPtr);
  cv.addEventListener('pointercancel', function (e) { tap.t = 0; delete pointers[e.pointerId]; });
  cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  stage.addEventListener('dblclick', function (e) { e.preventDefault(); });
  stage.addEventListener('gesturestart', function (e) { e.preventDefault(); });

  /* ---------- звёзды ---------- */
  var sc = $('#stars'), sx = sc && sc.getContext('2d'), stars = [], SW = 0, SH = 0, raf = null, run = true;
  var rm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function ssz() { if (!sx) return; var d = Math.min(window.devicePixelRatio || 1, 1.5); SW = innerWidth; SH = innerHeight;
    sc.width = SW * d; sc.height = SH * d; sc.style.width = SW + 'px'; sc.style.height = SH + 'px'; sx.setTransform(d, 0, 0, d, 0, 0); }
  function smk() { stars = []; var n = Math.min(COARSE ? 70 : 130, Math.floor(SW * SH / 11000));
    for (var i = 0; i < n; i++) { var r = Math.random(); stars.push({ x: Math.random() * SW, y: Math.random() * SH, r: r < .85 ? Math.random() * 1.1 + .3 : Math.random() * 1.6 + .8,
      s: Math.random() * .05 + .012, p: Math.random() * TAU, c: r < .75 ? '233,239,252' : (r < .88 ? '255,158,61' : '176,107,255') }); } }
  function sdr(t) { if (!sx) return; sx.clearRect(0, 0, SW, SH);
    for (var i = 0; i < stars.length; i++) { var s = stars[i], a = .3 + .4 * Math.abs(Math.sin(s.p + t * .0006));
      sx.beginPath(); sx.arc(s.x, s.y, s.r, 0, TAU); sx.fillStyle = 'rgba(' + s.c + ',' + a.toFixed(2) + ')'; sx.fill();
      s.y -= s.s; if (s.y < -3) { s.y = SH + 3; s.x = Math.random() * SW; } } }
  function slp(t) { sdr(t); if (run && !rm) raf = requestAnimationFrame(slp); }
  ssz(); smk(); if (rm) sdr(0); else raf = requestAnimationFrame(slp);
  window.addEventListener('resize', function () { ssz(); smk(); if (rm) sdr(0); });
  document.addEventListener('visibilitychange', function () { if (rm || !sx) return; if (document.hidden) { run = false; cancelAnimationFrame(raf); } else { run = true; raf = requestAnimationFrame(slp); } });

  /* ---------- цикл и телеметрия ---------- */
  var last = 0;
  function loop(ts) { requestAnimationFrame(loop); var dt = Math.min(.05, (ts - last) / 1000 || 0); last = ts;
    if (state === 'play' && G) { if (G.stop > 0) G.stop -= dt; else update(dt);
      if (BM) BM.setIntensity(G.bossWave ? ((G.boss && (G.boss.p2 || G.boss.p >= 2 || G.boss.dying)) ? 3 : 2) : ((fever() || G.wave >= 10) ? 2 : 1)); }
    render(ts, dt); }
  window.BunkerTelemetry = { version: BUILD, get: function () { return { state: state, G: G, W: W, H: H, CX: CX, CY: CY, BR: BR, Z: Z, chosen: chosen,
    maxEnergy: G ? maxE() : (chosen ? chosen.energy : 100), altCost: G ? altCost() : (chosen ? chosen.alt.cost : 0), altReady: G ? altReady() : false,
    altKind: bk() ? bk().alt.kind : null, marineCount: G ? G.marines.length : 0, marineMax: G ? marineMax() : CFG.marine.max, domeR: domeR(),
    bulletSpeed: G ? gSpd() : 460, gunRange: G ? gRange() : 620, redHP: G ? redHP() : CFG.red.hp, redArmor: G ? redAR() : CFG.red.armor,
    toClient: toClient, bossPath: function (u, sh, r) { return pathAt(r || bRing(G.boss), u, sh); }, bossRing: function () { return G && G.boss ? bRing(G.boss) : null; }, cfg: CFG }; } };

  /* ---------- запуск ---------- */
  resize(); renderTiles(); updateStartBtn(); renderMeta(); renderBoard(); syncMusic(); setText('#hud-best', LB.best());
  if (META) { META.pull().then(function (ch) { if (ch) { renderMeta(); renderTiles(); } }); META.flush(); }
  LB.flush().then(function (n) { if (n) renderBoard(); });
  requestAnimationFrame(loop);
})();