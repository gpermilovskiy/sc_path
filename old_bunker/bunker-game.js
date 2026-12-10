(function () {
  'use strict';
  var CFG = window.BUNKER_CONFIG, LB = window.BunkerLeaderboard;
  var GAME_VERSION = '1.12';
  var $ = function (s) { return document.querySelector(s); };
  var cv = $('#cv'), ctx = cv.getContext('2d'), stage = $('#stage'), frame = $('#frame');
  var W = 0, H = 0, CX = 0, CY = 0, DPR = 1, BR = 34, TAU = 6.2832;
  var Z = (CFG.view && CFG.view.zoom) || 1;
  var COARSE = window.matchMedia && window.matchMedia('(pointer:coarse)').matches;
  var state = 'menu', G = null, pointers = {};
  if (!CFG.boss || !CFG.boss.types || !CFG.boss.types.warden || !CFG.milestones || !CFG.view) console.error('[bunker13] bunker-config.js устарел.');
  else if (CFG.gameVersion !== GAME_VERSION) console.warn('[bunker13] рассинхрон версий: config=' + CFG.gameVersion + ', game=' + GAME_VERSION);
  var muted = false; try { muted = localStorage.getItem(CFG.storage.muteKey) === '1'; } catch (e) {}
  $('#btn-mute').textContent = muted ? '🔇' : '🔊';
  $('#hud-best').textContent = LB.best();
  LB.mountBoard($('#board-list'), $('#board-sub'));

  /* ---------- музыка ---------- */
  var BM = window.BunkerMusic || null;
  var musicBtn = $('#btn-music');
  function syncMusicBtn() {
    if (!musicBtn) return;
    musicBtn.classList.toggle('off', !(BM && BM.isOn()));
    musicBtn.title = 'Музыка (U)' + (BM && BM.credit ? ' · ' + BM.credit : '');
  }
  if (musicBtn) musicBtn.addEventListener('click', function () { if (BM) { BM.toggle(); syncMusicBtn(); } });

  var toastT = null;
  function toast(m) { var t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove('show'); }, 2400); }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function shuffled(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  /* ---------- audio ---------- */
  var AC = null, master = null;
  function audio() { if (AC) return AC; try { AC = new (window.AudioContext || window.webkitAudioContext)(); master = AC.createGain(); master.gain.value = muted ? 0 : CFG.audio.master; master.connect(AC.destination); } catch (e) {} return AC; }
  function unlockAudio() { var a = audio(); if (a && a.state === 'suspended') a.resume().catch(function () {}); }
  function tone(f0, f1, dur, type, vol) { var a = audio(); if (!a || muted) return; var o = a.createOscillator(), g = a.createGain(); o.type = type || 'square'; o.frequency.setValueAtTime(f0, a.currentTime); o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), a.currentTime + dur); g.gain.setValueAtTime(vol || .15, a.currentTime); g.gain.exponentialRampToValueAtTime(.001, a.currentTime + dur); o.connect(g); g.connect(master); o.start(); o.stop(a.currentTime + dur + .02); }
  function noise(dur, vol, fc) { var a = audio(); if (!a || muted) return; var n = a.createBufferSource(), b = a.createBuffer(1, Math.max(1, a.sampleRate * dur), a.sampleRate), d = b.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length); n.buffer = b; var f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = fc || 900; var g = a.createGain(); g.gain.value = vol || .2; n.connect(f); f.connect(g); g.connect(master); n.start(); }
  var sfx = {
    shoot:function(){tone(300,90,.07,'square',.08);noise(.04,.06,2600);},
    buckshot:function(){noise(.13,.16,1800);tone(240,70,.1,'square',.09);},
    rocket:function(){tone(600,140,.16,'square',.1);noise(.22,.22,900);},
    cyclone:function(){noise(.18,.16,1400);tone(180,520,.18,'sawtooth',.09);},
    turret:function(){tone(420,180,.05,'square',.05);},
    hit:function(){tone(500,260,.05,'square',.07);},
    kill:function(){noise(.12,.18,1200);tone(220,60,.12,'sawtooth',.1);},
    boom:function(){noise(.16,.16,800);tone(160,50,.14,'sawtooth',.09);},
    hurt:function(){tone(120,50,.3,'sawtooth',.22);noise(.25,.2,500);},
    thorns:function(){tone(700,200,.18,'triangle',.12);noise(.16,.14,2000);},
    power:function(){tone(660,660,.08,'square',.12);setTimeout(function(){tone(990,990,.1,'square',.12);},90);},
    strike:function(){noise(.5,.3,700);tone(90,30,.5,'sawtooth',.25);},
    guardHit:function(){tone(880,520,.06,'square',.08);},
    guardBreak:function(){tone(1100,260,.2,'sawtooth',.14);noise(.22,.2,2600);},
    guardSpawn:function(){tone(420,860,.12,'triangle',.09);},
    shieldDown:function(){tone(900,180,.3,'sawtooth',.18);noise(.35,.26,2200);},
    bshot:function(){tone(220,80,.15,'sawtooth',.1);},
    eggLay:function(){tone(160,320,.16,'sine',.1);noise(.1,.08,600);},
    hatch:function(){noise(.2,.18,1000);tone(300,90,.18,'sawtooth',.1);},
    eggBreak:function(){noise(.14,.16,1600);tone(520,160,.12,'square',.09);},
    beamCharge:function(){tone(120,900,.5,'sawtooth',.08);},
    beamFire:function(){noise(.4,.3,2400);tone(1200,120,.4,'sawtooth',.2);},
    mine:function(){tone(300,140,.1,'square',.07);},
    blink:function(){tone(1000,300,.12,'sine',.1);noise(.08,.08,3000);},
    phase:function(){tone(400,1200,.2,'sine',.08);},
    burrow:function(){noise(.22,.16,500);tone(180,70,.2,'sawtooth',.08);},
    spike:function(){tone(700,200,.1,'sawtooth',.09);noise(.08,.1,2200);},
    stasis:function(){tone(1200,400,.5,'sine',.14);noise(.4,.1,900);},
    emp:function(){noise(.35,.26,3000);tone(1400,200,.3,'square',.14);},
    harvest:function(){[700,900,1200].forEach(function(f,i){setTimeout(function(){tone(f,f,.1,'triangle',.11);},i*70);});},
    wave:function(){tone(440,880,.14,'triangle',.1);},
    clear:function(){tone(523,523,.1,'triangle',.12);setTimeout(function(){tone(659,659,.1,'triangle',.12);},110);setTimeout(function(){tone(784,784,.16,'triangle',.12);},220);},
    dump:function(){tone(420,120,.12,'square',.1);noise(.09,.12,1600);},
    empty:function(){tone(260,90,.16,'triangle',.11);noise(.06,.08,1200);},
    penalty:function(){tone(200,130,.1,'triangle',.07);},
    halve:function(){tone(420,210,.12,'triangle',.08);},
    milestone:function(){[660,880,1100].forEach(function(f,i){setTimeout(function(){tone(f,f,.12,'triangle',.12);},i*80);});},
    superTel:function(){tone(200,1400,.9,'sawtooth',.1);},
    tap:function(){tone(760,980,.06,'triangle',.1);noise(.03,.05,3200);},
    rip:function(){noise(.14,.2,1500);tone(320,90,.12,'sawtooth',.12);},
    latch:function(){tone(180,260,.1,'sawtooth',.1);noise(.08,.1,800);},
    chain:function(){[660,880,1100].forEach(function(f,i){setTimeout(function(){tone(f,f,.09,'triangle',.12);},i*70);});},
    weak:function(){tone(1200,300,.2,'sawtooth',.16);noise(.2,.2,2800);},
    golden:function(){[880,1100,1320,1760].forEach(function(f,i){setTimeout(function(){tone(f,f,.1,'triangle',.12);},i*60);});},
    comboBreak:function(){tone(300,120,.16,'triangle',.09);},
    fever:function(){tone(440,880,.2,'sawtooth',.12);setTimeout(function(){tone(660,1320,.2,'sawtooth',.1);},120);},
    win:function(){[523,659,784,1046].forEach(function(f,i){setTimeout(function(){tone(f,f,.22,'triangle',.16);},i*150);});setTimeout(function(){noise(.5,.2,1800);},620);},
    over:function(){tone(330,330,.16,'triangle',.15);setTimeout(function(){tone(262,262,.16,'triangle',.15);},170);setTimeout(function(){tone(196,196,.3,'triangle',.15);},340);}
  };
  function buzz(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {} }

  /* ---------- helpers ---------- */
  function perkL(id) { return (G && G.perks[id]) || 0; }
  function waveCount(w) { return CFG.waves.baseCount + w * CFG.waves.perWave; }
  function spawnInterval(w) { return Math.max(CFG.waves.intervalMin, CFG.waves.intervalBase - w * CFG.waves.intervalPerWave); }
  function hpBonus() { return Math.floor((G.wave - 1) / CFG.waves.hpStepEvery) * CFG.waves.hpStep; }
  function bossLevel() { return Math.max(1, Math.round(G.wave / CFG.waves.bossEvery)); }
  function tierOf(w) { return w >= CFG.boss.tierWaves[1] ? 3 : w >= CFG.boss.tierWaves[0] ? 2 : 1; }
  function mult() { return Math.min(2.2, 1 + G.wave * 0.06 + (G.bossWave ? 0.15 : 0)); }
  function stasisOn() { return G.buffs.stasis > 0; }
  function harvestOn() { return G.buffs.harvest > 0; }
  function milestoneThreshold(k) { var f = CFG.milestones.first, s = CFG.milestones.step; return k * f + s * k * (k - 1) / 2; }
  function buffChance() { var B = CFG.enemyBuffs; if (G.wave < B.startWave) return 0; var last = Math.max(B.lastWave, B.startWave + 1); var t = Math.min(1, (G.wave - B.startWave) / (last - B.startWave)); return Math.min(B.chanceMax, B.chanceStart + (B.chanceMax - B.chanceStart) * t); }
  function tierAt(i) { return Math.max(2, Math.round(CFG.combo.tiers[i].at * (1 - .25 * perkL('resonance')))); }
  function feverAt() { return Math.max(6, Math.round(CFG.combo.feverAt * (1 - .25 * perkL('resonance')))); }
  function comboTierIdx() { var idx = -1; for (var i = 0; i < CFG.combo.tiers.length; i++) if (G.combo >= tierAt(i)) idx = i; return idx; }
  function comboMul() { var m = 1; for (var i = 0; i < CFG.combo.tiers.length; i++) if (G.combo >= tierAt(i)) m = CFG.combo.tiers[i].mul; return m; }
  function feverOn() { return G.combo >= feverAt(); }
  function addCombo() { G.combo++; var idx = comboTierIdx(); if (idx > G.comboTier) { G.comboTier = idx; floater(CX, CY - BR - 44, 'КОМБО ×' + CFG.combo.tiers[idx].mul, '#ffd75e', true); if (CFG.combo.tiers[idx].mul >= 2) sfx.fever(); else sfx.power(); buzz(20); } }
  function halveCombo() { if (G.combo <= 0) return; G.combo = Math.floor(G.combo / 2); G.comboTier = comboTierIdx(); sfx.halve(); var el = $('#hud-combo'); if (!el) return; el.classList.remove('halved'); void el.offsetWidth; el.classList.add('halved'); }
  function breakCombo() { if (G.combo > 0) { G.combo = 0; G.comboTier = -1; sfx.comboBreak(); var el = $('#hud-combo'); if (!el) return; el.classList.remove('broken'); void el.offsetWidth; el.classList.add('broken'); } }
  function clearPointers() { pointers = {}; }
  function fresh() {
    return { t:0, score:0, kills:0, hp:CFG.bunker.hp, maxHp:CFG.bunker.maxHp, wave:1, bossWave:false, phase:'combat',
      toSpawn:waveCount(1), spawnT:.9, stim:0, flash:0, shake:0, aim:-Math.PI/2, hitstop:0,
      milestone:0, pendingChoices:0, choiceKind:null, afterChoice:'resume',
      bossApproach:0, postBossT:0, bossBag:[], lastBossType:null,
      boost:null, boostAmmo:0, volleys:{}, volleySeq:0,
      combo:0, comboTier:-1, chain:{n:0,t:0},
      buffs:{stasis:0,harvest:0}, turretT:1.8, leechKills:0,
      shieldReady:true, shieldT:0, regenT:0,
      boss:null, bossesKilled:0, victory:false,
      enemies:[], bullets:[], eshots:[], mines:[], eggs:[], beams:[], crates:[], latched:[], pending:[],
      parts:[], floats:[], rings:[], creep:[], cT:7, oT:10, over:false, perks:{} };
  }
  function resetCreep(g) { g.creep = []; for (var i = 0; i < 9; i++) g.creep.push({ x: Math.random() * W, y: Math.random() * H, r: 30 + Math.random() * 70, a: .05 + Math.random() * .06 }); }
  function resize() {
    var r = cv.getBoundingClientRect(); if (r.width < 10) return;
    DPR = Math.min(window.devicePixelRatio || 1, COARSE ? CFG.canvas.coarseDprCap : CFG.canvas.dprCap);
    W = r.width; H = r.height; cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0); CX = W / 2; CY = H / 2;
    BR = Math.round(Math.max(CFG.bunker.radiusMin, Math.min(CFG.bunker.radiusMax, Math.min(W, H) * CFG.bunker.radiusFactor)) * Z);
    if (G) resetCreep(G);
  }
  window.addEventListener('resize', resize);
  function burst(x, y, col, n, spd) { if (G.parts.length > CFG.fx.particleCap) return; n = Math.round(n * (COARSE ? CFG.fx.coarseParticleMul : 1)); for (var i = 0; i < n; i++) { var a = Math.random() * TAU, v = (spd || 90) * (.4 + Math.random() * .8); G.parts.push({ x:x, y:y, vx:Math.cos(a)*v, vy:Math.sin(a)*v, life:.5+Math.random()*.3, max:.8, col:col, r:1.5+Math.random()*2.5 }); } }
  function floater(x, y, txt, col, big) { G.floats.push({ x:x, y:y, txt:txt, col:col, life:big?1.4:.9, max:big?1.4:.9, big:!!big }); }
  function addScore(d, x, y, label, col) {
    G.score += d;
    if (label) floater(x, y, label, col || (d < 0 ? '#ff4d61' : '#ffd75e'));
    if (d < 0) sfx.penalty();
    if (d > 0 && state === 'play') { while (G.score >= milestoneThreshold(G.milestone + 1)) { G.milestone++; G.pendingChoices++; floater(CX, CY - BR - 58, 'ТРОФЕЙ ЗА ' + milestoneThreshold(G.milestone) + ' ОЧКОВ', '#ffd75e', true); G.rings.push({ x: CX, y: CY, r: BR + 6, life: .5, max: .5, col: '#ffd75e' }); sfx.milestone(); buzz(25); } }
  }
  function killScore(base, x, y, tag) { var m = comboMul() * (harvestOn() ? CFG.buffs.harvest.mul : 1); var v = Math.round(base * m); addScore(v, x, y, '+' + v + (tag ? ' ' + tag : ''), '#ffd75e'); return v; }
  function hitstop(t) { G.hitstop = Math.max(G.hitstop, t); }

  /* ---------- boss names / order / hp ---------- */
  function makeBossName(type) { var N = CFG.bossNames[type] || CFG.bossNames.warden; var personal = N.roots ? (pick(N.roots) + pick(N.suffixes)) : pick(N.first); return { personal: personal, epithet: pick(N.epithets) }; }
  function nextBossType() {
    var B = CFG.boss, lvl = bossLevel();
    if (lvl >= (B.victoryLevel || 10)) return B.types.omega ? 'omega' : 'warden';
    var pool = (B.rotation && B.rotation.length) ? B.rotation : ['warden','brood','cruiser','prism'];
    if (!B.randomOrder) return pool[(lvl - 1) % pool.length];
    if (!G.bossBag || !G.bossBag.length) { G.bossBag = shuffled(pool); if (G.lastBossType && G.bossBag.length > 1 && G.bossBag[0] === G.lastBossType) { var t = G.bossBag[0]; G.bossBag[0] = G.bossBag[1]; G.bossBag[1] = t; } }
    var type = G.bossBag.shift(); G.lastBossType = type; return type;
  }
  function bossHP(level, wave, type) { var B = CFG.boss, T = B.types[type]; var base = B.hpBase + B.hpPer * (level - 1); var mul = (T.hpMul || 1) * B.tierMul[tierOf(wave) - 1] * (1 + B.hpWaveScale * Math.max(0, wave - 3)); return Math.round(base * mul); }

  /* ---------- spawns ---------- */
  function makeEnemy(kind, x, y) {
    var d = CFG.enemies[kind], hp = d.hp + hpBonus();
    var e = { kind:kind, x:x, y:y, ph:Math.random()*TAU, flash:0, buffed:false, r:d.r*Z, hp:hp, maxHp:hp,
      spd:d.spd*Z, dmg:d.dmg, pts:d.pts, fireT:(d.fireInt||0)*Math.random(), stopRange:(d.stopRange||0)*Z,
      fireInt:d.fireInt||0, shotSpd:(d.shotSpd||0)*Z, shotDmg:d.shotDmg||0, shotR:(d.shotR||0)*Z,
      orbitR:(d.orbitR||0)*Z, orbitDir:Math.random()<.5?-1:1,
      buff:null, shield:0, regenT:0, slow:0, golden:false, elite:false, st:'walk', stT:0, cycles:0,
      broodT:d.broodInt||0, broodLeft:d.broodMax||0 };
    if (kind !== 'over' && kind !== 'clinger' && kind !== 'drone' && kind !== 'muta' && G.wave >= CFG.enemyBuffs.startWave && Math.random() < buffChance()) {
      var k = pick(Object.keys(CFG.enemyBuffs.types)), t = CFG.enemyBuffs.types[k];
      e.buff = k;
      if (t.spdMul) e.spd *= t.spdMul;
      if (t.hpBonus) { e.maxHp += t.hpBonus; e.hp += t.hpBonus; }
      if (t.dmgBonus) e.dmg += t.dmgBonus;
      if (t.shield) e.shield = t.shield;
      e.pts = Math.round(e.pts * CFG.enemyBuffs.ptsMul);
    }
    return e;
  }
  function unlockedKinds() { var u = CFG.waves.unlocks, out = []; for (var k in u) { if (k !== 'over' && G.wave >= u[k]) out.push(k); } return out; }
  function edgePoint() { var a = Math.random() * TAU, rad = Math.max(W, H) * .62 + 40; return { x: CX + Math.cos(a) * rad, y: CY + Math.sin(a) * rad }; }
  function spawnEnemyForWave() {
    var kind, roll = Math.random();
    if (G.wave >= CFG.clinger.unlockWave && roll < CFG.clinger.weight) kind = 'clinger';
    else if (G.wave >= CFG.lurker.unlockWave && roll < CFG.clinger.weight + CFG.lurker.weight) kind = 'lurker';
    else { var kinds = unlockedKinds(); kind = kinds.length ? pick(kinds) : 'zerg'; }
    var p = edgePoint(), dur = CFG.telegraph.wave * (1 + .6 * perkL('scan'));
    G.pending.push({ t: dur, dur: dur, x: p.x, y: p.y, kind: kind });
  }
  function spawnOverlord() { var fromLeft = Math.random() < .5, y = 40 + Math.random() * Math.max(60, H - 80), e = makeEnemy('over', fromLeft ? -40 : W + 40, y); e.baseY = y; e.vx = (fromLeft ? 1 : -1) * CFG.enemies.over.spd * Z; e.spd = 0; if (Math.random() < CFG.golden.chance) { e.golden = true; e.vx *= 1.25; } G.enemies.push(e); }
  function spawnDrone(b) { var e = makeEnemy('drone', b.x + rnd(-34, 34), b.y + rnd(-34, 34)); G.enemies.push(e); burst(e.x, e.y, '#43c8ff', 8, 80); sfx.mine(); }
  function countDrones() { var n = 0; for (var i = 0; i < G.enemies.length; i++) if (G.enemies[i].kind === 'drone') n++; return n; }
  function spawnCrate(x, y, forceOrbit) {
    var k = pick(CFG.crates.pool);
    var c = { kind:k, ttl:CFG.crates.ttl + 2*perkL('magnet'), age:0, ph:Math.random()*TAU, px:0, py:0, mode:'drift' };
    var m = CFG.crates.margin;
    if (x !== undefined) { c.mode = 'orbit'; c.ang = Math.atan2(y - CY, x - CX); c.rad = Math.max(70, Math.hypot(x - CX, y - CY)); c.av = rnd(CFG.crates.orbitSpeed[0], CFG.crates.orbitSpeed[1]) * (Math.random() < .5 ? -1 : 1); }
    else {
      var roll = Math.random();
      if (roll < .4) { c.mode = 'drift'; var side = Math.floor(Math.random() * 4), sp = rnd(CFG.crates.driftSpeed[0], CFG.crates.driftSpeed[1]);
        if (side === 0) { c.x = -20; c.y = rnd(m, H - m); c.vx = sp; c.vy = rnd(-12, 12); }
        else if (side === 1) { c.x = W + 20; c.y = rnd(m, H - m); c.vx = -sp; c.vy = rnd(-12, 12); }
        else if (side === 2) { c.x = rnd(m, W - m); c.y = -20; c.vx = rnd(-12, 12); c.vy = sp; }
        else { c.x = rnd(m, W - m); c.y = H + 20; c.vx = rnd(-12, 12); c.vy = -sp; } }
      else if (roll < .72 || forceOrbit) { c.mode = 'orbit'; c.ang = Math.random() * TAU; c.rad = Math.min(W, H) * rnd(CFG.crates.orbitRadius[0], CFG.crates.orbitRadius[1]); c.av = rnd(CFG.crates.orbitSpeed[0], CFG.crates.orbitSpeed[1]) * (Math.random() < .5 ? -1 : 1); }
      else { c.mode = 'zig'; c.x = rnd(m, W - m); c.y = rnd(m, H - m); var za = Math.random() * TAU, zs = rnd(CFG.crates.zigSpeed[0], CFG.crates.zigSpeed[1]); c.vx = Math.cos(za) * zs; c.vy = Math.sin(za) * zs; }
    }
    if (c.mode === 'orbit') { c.x = CX + Math.cos(c.ang) * c.rad; c.y = CY + Math.sin(c.ang) * c.rad; }
    c.px = c.x; c.py = c.y; G.crates.push(c);
  }
  function spawnEnemyShotAng(x, y, ang, spd, dmg, r, kind) { G.eshots.push({ arc:false, kind:kind||'spit', x:x, y:y, px:x, py:y, vx:Math.cos(ang)*spd, vy:Math.sin(ang)*spd, r:r, dmg:dmg }); sfx.bshot(); }
  function spawnEnemyShot(x, y, spd, dmg, r, kind) { spawnEnemyShotAng(x, y, Math.atan2(CY - y, CX - x), spd, dmg, r, kind); }
  function spawnArcShot(x, y, off, dur, dmg, r) { var tx = CX, ty = CY, mx = (x + tx) / 2, my = (y + ty) / 2, dx = tx - x, dy = ty - y, dist = Math.hypot(dx, dy) || 1; var px = -dy / dist, py = dx / dist; G.eshots.push({ arc:true, kind:'arc', x:x, y:y, px:x, py:y, x0:x, y0:y, cx:mx + px*off*dist, cy:my + py*off*dist, tx:tx, ty:ty, t:0, dur:dur, r:r, dmg:dmg, vx:0, vy:0 }); }
  function spawnOrb(x, y, spd, dmg, r) { var a = Math.atan2(CY - y, CX - x); G.eshots.push({ arc:false, kind:'orb', homing:true, x:x, y:y, px:x, py:y, vx:Math.cos(a)*spd, vy:Math.sin(a)*spd, spd:spd, r:r, dmg:dmg }); sfx.bshot(); }
  function spawnSpikeRing(x, y, n, spd, dmg, rot) { for (var i = 0; i < n; i++) { var a = (i / n) * TAU + (rot || 0); spawnEnemyShotAng(x, y, a, spd, dmg, CFG.lurker.spikeR * Z, 'spike'); } sfx.spike(); }
  function spawnSpikes(x, y) { spawnSpikeRing(x, y, CFG.lurker.spikes, CFG.lurker.spikeSpd * Z, CFG.lurker.spikeDmg, Math.random() * .5); }
  function destroyEnemyShot(i) { var s = G.eshots[i]; G.eshots.splice(i, 1); killScore(CFG.score.enemyShot, s.x, s.y - 10); addCombo(); burst(s.x, s.y, '#9bec3a', 8, 90); sfx.hit(); }
  function spawnMine(b) { var T = b.type === 'omega' ? CFG.boss.types.omega : CFG.boss.types.cruiser; var a = Math.atan2(CY - b.y, CX - b.x) + rnd(-.5, .5); G.mines.push({ x:b.x, y:b.y, px:b.x, py:b.y, vx:Math.cos(a)*T.mineSpd*Z, vy:Math.sin(a)*T.mineSpd*Z, hp:T.mineHp, maxHp:T.mineHp, r:T.mineR*Z, flash:0, ph:Math.random()*TAU }); sfx.mine(); }
  function killMine(i, tapped) { var m = G.mines[i], pts = (G.boss && G.boss.type === 'omega') ? CFG.boss.types.omega.minePts : CFG.boss.types.cruiser.minePts; G.mines.splice(i, 1); killScore(pts, m.x, m.y - 12, 'МИНА'); addCombo(); burst(m.x, m.y, '#ff9e3d', 12, 110); sfx.guardBreak(); if (tapped) { hitstop(CFG.hitstop.shot); buzz(12); } }
  function spawnEgg(b) { var T = CFG.boss.types.brood, hp = T.eggHp + (b.tier >= 2 ? 2 : 0); for (var tries = 0; tries < 10; tries++) { var a = Math.random() * TAU, d = rnd(38, T.eggSpread * Z); var x = clamp(b.x + Math.cos(a) * d, 26, W - 26), y = clamp(b.y + Math.sin(a) * d, 26, H - 26); if (Math.hypot(x - CX, y - CY) < BR + 40) continue; G.eggs.push({ x:x, y:y, hp:hp, maxHp:hp, r:T.eggR*Z, t:0, dur:b.p2 ? T.hatchTimeP2 : T.hatchTime, flash:0, ph:Math.random()*TAU }); sfx.eggLay(); burst(x, y, '#9bec3a', 6, 60); return; } }
  function killEgg(i) { var e = G.eggs[i]; G.eggs.splice(i, 1); killScore(CFG.boss.types.brood.eggPts, e.x, e.y - 12, 'КЛАДКА'); addCombo(); burst(e.x, e.y, '#9bec3a', 14, 120); sfx.eggBreak(); hitstop(CFG.hitstop.egg); buzz(18); }
  function hatchEgg(i) {
    var e = G.eggs[i], T = CFG.boss.types.brood, HB = T.hatchBuff || { hp:2, spdMul:1.2, dmg:1, ptsMul:1.5 };
    G.eggs.splice(i, 1);
    var n = G.boss && G.boss.tier >= 2 ? 3 : T.hatchCount;
    for (var k = 0; k < n; k++) {
      var kind = (G.wave >= 4 && Math.random() < .4) ? 'bane' : 'zerg';
      var child = makeEnemy(kind, e.x + rnd(-14, 14), e.y + rnd(-14, 14));
      child.hp += HB.hp; child.maxHp += HB.hp; child.spd *= HB.spdMul; child.dmg += HB.dmg;
      child.pts = Math.round(child.pts * HB.ptsMul); child.elite = true;
      G.enemies.push(child);
    }
    floater(e.x, e.y - 16, 'ЭЛИТНЫЙ ВЫВОДОК', '#ff4d61');
    if (G.boss && G.boss.type === 'brood') { G.boss.hp = Math.min(G.boss.maxHp, G.boss.hp + T.healOnHatch); floater(G.boss.x, G.boss.y - G.boss.r - 16, '+' + T.healOnHatch + ' МАТКЕ', '#9bec3a'); }
    burst(e.x, e.y, '#9bec3a', 14, 120); sfx.hatch();
  }

  /* ---------- boss ---------- */
  function makeGuardFor(b, a) { var gc = b.gc; return { angle:a, hp:gc.hp, maxHp:gc.hp, r:gc.r, flash:0, x:0, y:0 }; }
  function guardOrbitR(b) { return b.r + b.gc.gap; }
  function placeGuard(b, g) { var R = guardOrbitR(b); g.x = b.x + Math.cos(g.angle) * R; g.y = b.y + Math.sin(g.angle) * R; }
  function makeCrystal(b, a) { var T = CFG.boss.types.prism, hp = T.crystalHp + (b.tier >= 2 ? 3 : 0); return { angle:a, hp:hp, maxHp:hp, r:T.crystalR*Z, flash:0, x:0, y:0 }; }
  function crystalOrbitR(b) { return b.r + CFG.boss.types.prism.crystalGap * Z; }
  function placeCrystal(b, c) { var R = crystalOrbitR(b); c.x = b.x + Math.cos(c.angle) * R; c.y = b.y + Math.sin(c.angle) * R; }
  function minBossR(b) { return Math.max(BR + b.r + CFG.boss.minRadiusPad * Z, Math.min(W, H) * CFG.boss.minRadiusFactor); }
  function squarePos(R, u) { var s = (((u % 1) + 1) % 1) * 4, side = Math.floor(s), f = s - side, x, y; if (side === 0) { x = -R + 2*R*f; y = -R; } else if (side === 1) { x = R; y = -R + 2*R*f; } else if (side === 2) { x = R - 2*R*f; y = R; } else { x = -R; y = R - 2*R*f; } return { x: CX + x, y: CY + y }; }
  function spawnBoss() {
    var B = CFG.boss, idx = bossLevel(), wave = G.wave;
    var type = nextBossType(), T = B.types[type];
    var hp = bossHP(idx, wave, type);
    var m = B.cornerMargin;
    var corners = [[m, m], [W - m, m], [W - m, H - m], [m, H - m]];
    var c = pick(corners), dx = c[0] - CX, dy = c[1] - CY;
    var nm = makeBossName(type === 'omega' ? 'prism' : type);
    var b = { type:type, cfg:T, level:idx, tier:tierOf(wave), color:T.color, name:type === 'omega' ? 'ОМЕГА' : nm.personal, epithet:type === 'omega' ? 'Конец Смены' : nm.epithet,
      startAngle:Math.atan2(dy, dx), totalAngle:0, angle:Math.atan2(dy, dx),
      startRadius:Math.hypot(dx, dy), radius:Math.hypot(dx, dy), x:c[0], y:c[1],
      hp:hp, maxHp:hp, r:B.r*Z, flash:0, p2:false, p:1, ph:0, stunT:0, exposeT:0, dying:false, deathT:0, deathFx:0, final:false,
      contactT:B.contactInt, atContact:false, minionT:B.minionInt, shieldDown:false, droneT:B.droneInt || 5.5,
      guards:[], crystals:[], gc:null, volleyN:0, broadT:T.broadInt || 5, bileT:T.bileInt || 7,
      beam:null, beamsLeft:0, beamCd:2.4, mineT:T.mineInt || 3.4, core:0,
      weak:0, weakCd:6, eggT:1.6, crystalT:T.crystalRespawn || 7, blinkT:T.blinkInt || 4.5, phaseT:0, phaseCd:T.phaseCd || 6, orbT:1.6,
      superT:8, superTel:0, superKind:0, superIdx:0, spiralSecond:0 };
    if (type === 'warden') { b.gc = { hp:T.guardHp, r:T.guardR*Z, gap:T.guardOrbitGap*Z, spin:T.guardSpin, pts:T.guardPts }; for (var i = 0; i < T.guardStart; i++) { var g = makeGuardFor(b, i * (TAU / T.guardStart)); placeGuard(b, g); b.guards.push(g); } }
    else if (type === 'omega') { b.gc = { hp:T.guardHp, r:T.guardR*Z, gap:T.guardOrbitGap*Z, spin:T.guardSpin, pts:T.guardPts }; for (var j = 0; j < T.guards; j++) { var g2 = makeGuardFor(b, j * (TAU / T.guards)); placeGuard(b, g2); b.guards.push(g2); } }
    else if (type === 'prism') { for (var k = 0; k < T.crystals; k++) { var cr = makeCrystal(b, k * (TAU / T.crystals)); placeCrystal(b, cr); b.crystals.push(cr); } }
    else if (type === 'cruiser') { b.startRadius = Math.max(90 * Z, Math.min(W, H) * .5 - 46 * Z); b.radius = b.startRadius; b.u = 0; var p0 = squarePos(b.radius, 0); b.x = clamp(p0.x, 34, W - 34); b.y = clamp(p0.y, 34, H - 34); }
    G.boss = b;
    floater(CX, CY - 74, ((type === 'omega' ? 'ОМЕГА · ' : nm.personal + ' · ') + nm.epithet).toUpperCase(), T.color, true);
    floater(CX, CY + BR + 36, T.hint + (b.tier > 1 ? ' · ТИР ' + b.tier : ''), T.color);
    sfx.strike(); buzz(60); G.shake = Math.max(G.shake, 8);
    updateBossBar(true);
  }
  function spawnBossSafe() {
    try { spawnBoss(); }
    catch (err) {
      console.error('[bunker13] spawnBoss упал, поднят резервный профиль:', err);
      var B = CFG.boss, T = B.types.warden, hp = B.hpBase + B.hpPer * (bossLevel() - 1), R = Math.min(W, H) * .42;
      G.boss = { type:'warden', cfg:T, level:bossLevel(), tier:tierOf(G.wave), color:T.color, name:'СТРАЖ', epithet:'резервный профиль',
        startAngle:0, totalAngle:0, angle:0, startRadius:R, radius:R, x:CX+R, y:CY,
        hp:hp, maxHp:hp, r:B.r*Z, flash:0, p2:false, p:1, ph:0, stunT:0, exposeT:0, dying:false, deathT:0, deathFx:0, final:false,
        contactT:B.contactInt, atContact:false, minionT:B.minionInt, shieldDown:false, droneT:99,
        guards:[], crystals:[], volleyN:0, broadT:5, bileT:7, beam:null, beamsLeft:0, beamCd:2.4, mineT:3.4, core:0,
        weak:0, weakCd:6, eggT:1.6, crystalT:7, blinkT:4.5, phaseT:0, phaseCd:6, orbT:1.6,
        superT:8, superTel:0, superKind:0, superIdx:0, spiralSecond:0,
        gc:{ hp:T.guardHp, r:T.guardR*Z, gap:T.guardOrbitGap*Z, spin:T.guardSpin, pts:T.guardPts } };
      for (var i = 0; i < T.guardStart; i++) { var g = makeGuardFor(G.boss, i * (TAU / T.guardStart)); placeGuard(G.boss, g); G.boss.guards.push(g); }
      floater(CX, CY - 60, 'БОСС: РЕЗЕРВНЫЙ ПРОФИЛЬ', '#ff4d61', true);
      updateBossBar(true);
    }
  }
  function advanceOrbit(b, dt, mul, spdOverride) { var B = CFG.boss, sp = spdOverride || (b.p2 || b.p === 3 ? B.orbitSpeedP2 : B.orbitSpeed); b.totalAngle += sp * (mul || 1) * dt; b.angle = b.startAngle + b.totalAngle; var shrink = B.lapShrink * (b.p2 ? B.lapShrinkP2Mul : 1); b.radius = Math.max(minBossR(b), b.startRadius * (1 - (b.totalAngle / TAU) * shrink)); b.x = CX + Math.cos(b.angle) * b.radius; b.y = CY + Math.sin(b.angle) * b.radius; }
  function fireArcVolley(b, T) { var n = (b.p2 || b.p === 3) ? (T.arcShotsP2 || T.arcShots) : T.arcShots; var dur = (b.p2 || b.p === 3) ? (T.shotDurP2 || T.shotDur) : T.shotDur; var spiral = (b.type === 'warden' && b.tier >= 3) ? b.volleyN * 0.35 : 0; for (var k = 0; k < n; k++) spawnArcShot(b.x, b.y, (k - (n - 1) / 2) * T.arcOffset + spiral, dur, T.shotDmg, T.shotR * Z); b.volleyN++; sfx.bshot(); }
  function fireBroadside(b, T) { var base = Math.atan2(CY - b.y, CX - b.x); for (var k = -1; k <= 1; k++) spawnEnemyShotAng(b.x, b.y, base + k * 0.28, (T.broadSpd || 80) * Z, T.broadDmg || 1, 7 * Z, 'spit'); }
  function startBeam(b, T, durMul) { b.beam = { t: 0, dur: ((b.p2 || b.p === 3) ? (T.beamChargeP2 || T.beamCharge) : T.beamCharge) * (durMul || 1) }; sfx.beamCharge(); floater(b.x, b.y - b.r - 20, 'ЗАРЯД ЛУЧА', '#ff9e3d'); }
  function resolveBeam(b, T) {
    G.beams.push({ x1:b.x, y1:b.y, x2:CX, y2:CY, life:.32, max:.32, col:'#ff9e3d' });
    damageBunker(T.beamDmg, CX, CY);
    sfx.beamFire(); G.shake = Math.max(G.shake, 12); buzz([40, 30, 60]);
    b.beam = null; b.core = 0;
    if (b.beamsLeft > 0) { b.beamsLeft--; startBeam(b, T, 0.6); }
    else { b.beamCd = (b.p2 || b.p === 3) ? (T.beamCdP2 || T.beamCd) : T.beamCd; if ((b.tier >= 3 || b.type === 'omega') && T.exposeDur) { b.exposeT = T.exposeDur; floater(b.x, b.y - b.r - 34, 'ЯДРО ОТКРЫТО', '#ffd75e'); } }
  }
  function executeSuper(b, kind) {
    var S = CFG.boss.supers;
    if (kind === 0) { spawnSpikeRing(b.x, b.y, 8, 95 * Z, 1, 0); b.spiralSecond = 0.4; }
    else if (kind === 1) { for (var i = 0; i < 5; i++) { var p = edgePoint(); spawnArcShot(p.x, p.y, rnd(-.3, .3), 2.2, 2, 9 * Z); } }
    else { for (var j = 0; j < 6; j++) { var q = edgePoint(); spawnEnemyShotAng(q.x, q.y, Math.atan2(CY - q.y, CX - q.x), 130 * Z, 2, 8 * Z, 'spit'); } G.flash = Math.max(G.flash, .5); }
    G.shake = Math.max(G.shake, 9); sfx.strike(); buzz(40);
    floater(CX, CY - BR - 74, 'SUPER: ' + S.names[kind], '#ff4d61', true);
  }
  function toOmegaPhase(b, p) {
    b.p = p;
    for (var i = 0; i < b.guards.length; i++) spawnSpikeRing(b.guards[i].x, b.guards[i].y, 6, 80 * Z, 1);
    b.guards.length = 0; b.beam = null; b.core = 0;
    G.rings.push({ x:b.x, y:b.y, r:b.r, life:.6, max:.6, col:'#ffd75e' });
    floater(b.x, b.y - b.r - 30, 'ФАЗА ' + p, '#ff4d61', true);
    sfx.strike(); buzz(50); G.shake = Math.max(G.shake, 10);
    if (p === 2) { b.beamCd = 1.6; b.mineT = 2; b.droneT = 2; }
    if (p === 3) { b.blinkT = 2; b.orbT = 1; b.phaseCd = 4; }
  }
  function updateBoss(dt) {
    var b = G.boss; if (!b) return;
    var B = CFG.boss, T = b.cfg, i;
    if (b.dying) {
      b.deathT -= dt; b.ph += dt * 10; b.deathFx -= dt;
      if (b.deathFx <= 0) { b.deathFx = 0.12; burst(b.x + rnd(-b.r, b.r), b.y + rnd(-b.r, b.r), pick([b.color, '#ffd75e', '#ff4d61']), 10, 130); G.rings.push({ x:b.x, y:b.y, r:b.r * (0.3 + Math.random() * 0.7), life:.3, max:.3, col:b.color }); G.shake = Math.max(G.shake, 4); sfx.boom(); }
      if (b.deathT <= 0) {
        burst(b.x, b.y, b.color, 30, 190); burst(b.x, b.y, '#ffd75e', 24, 150);
        G.rings.push({ x:b.x, y:b.y, r:b.r, life:.6, max:.6, col:'#ffd75e' });
        G.shake = 14; sfx.strike(); buzz(80);
        var wasFinal = b.final;
        G.boss = null; G.postBossT = CFG.boss.choiceDelay;
        updateBossBar(true);
        if (wasFinal) victory();
      }
      return;
    }
    b.ph += dt * 4; if (b.flash > 0) b.flash -= dt;
    if (b.exposeT > 0) b.exposeT = Math.max(0, b.exposeT - dt);
    if (b.stunT > 0) { b.stunT -= dt; if (b.stunT < 0) b.stunT = 0; return; }
    if (b.type !== 'omega' && !b.p2 && b.hp <= b.maxHp * B.phase2At) { b.p2 = true; floater(b.x, b.y - b.r - 30, 'ФАЗА 2', '#ff4d61', true); G.rings.push({ x:b.x, y:b.y, r:12, life:.5, max:.5, col:'#ff4d61' }); sfx.strike(); buzz(50); G.shake = Math.max(G.shake, 10); }
    if (b.type === 'omega') {
      if (b.p === 1 && b.hp <= b.maxHp * (B.omegaP2 || 0.5)) toOmegaPhase(b, 2);
      else if (b.p === 2 && b.hp <= b.maxHp * (B.omegaP3 || 0.25)) toOmegaPhase(b, 3);
      b.superT -= dt;
      if (b.superT <= 0 && b.superTel <= 0) { b.superTel = B.supers.tel; b.superKind = b.superIdx % 3; b.superIdx++; sfx.superTel(); floater(b.x, b.y - b.r - 44, '⚠ ' + B.supers.names[b.superKind], '#ff4d61', true); }
      if (b.superTel > 0) { b.superTel -= dt; if (b.superTel <= 0) { executeSuper(b, b.superKind); b.superT = B.supers.interval; } }
      if (b.spiralSecond > 0) { b.spiralSecond -= dt; if (b.spiralSecond <= 0) spawnSpikeRing(b.x, b.y, 8, 95 * Z, 1, 0.39); }
    }
    if (b.type === 'warden' || (b.type === 'omega' && b.p === 1)) {
      var Tw = b.type === 'omega' ? B.types.omega : T;
      if (b.type === 'warden') advanceOrbit(b, dt, 1); else advanceOrbit(b, dt, 1, Tw.orbitSpeed);
      var spin = (b.p2 || b.p === 3) ? (Tw.guardSpinP2 || Tw.guardSpin) : Tw.guardSpin;
      for (i = 0; i < b.guards.length; i++) { var g = b.guards[i]; g.angle += spin * dt; if (g.flash > 0) g.flash -= dt; placeGuard(b, g); }
      b.guardT = (b.guardT || Tw.guardInt || 4) - dt;
      if (b.guardT <= 0) { b.guardT = (b.p2 ? (Tw.guardIntP2 || Tw.guardInt) : (Tw.guardInt || 4)); if (b.guards.length < (Tw.guardMax || Tw.guards || 5)) { var ng = makeGuardFor(b, Math.random() * TAU); placeGuard(b, ng); b.guards.push(ng); b.shieldDown = false; burst(ng.x, ng.y, '#7fe9ff', 8, 70); sfx.guardSpawn(); } }
      if (b.type === 'warden') { if (b.weak > 0) { b.weak -= dt; if (b.weak < 0) b.weak = 0; } else { b.weakCd -= dt; if (b.weakCd <= 0) { b.weak = b.tier >= 3 ? 1.6 : Tw.weakDur; b.weakCd = rnd(Tw.weakCd[0], Tw.weakCd[1]); sfx.guardSpawn(); floater(b.x, b.y - guardOrbitR(b) - 14, 'ЯДРО ОТКРЫТО', '#7fe9ff'); } } }
      b.fireT = (b.fireT || 2) - dt;
      if (b.fireT <= 0) { b.fireT = (b.p2 || b.p === 3) ? (Tw.fireIntP2 || Tw.fireInt) : Tw.fireInt; fireArcVolley(b, Tw); }
    } else if (b.type === 'brood') {
      advanceOrbit(b, dt, T.orbitMul);
      b.eggT -= dt; if (b.eggT <= 0) { b.eggT = b.p2 ? T.eggIntP2 : T.eggInt; if (G.eggs.length < T.eggMax) spawnEgg(b); }
      if (b.tier >= 3) { b.bileT -= dt; if (b.bileT <= 0) { b.bileT = T.bileInt; spawnSpikeRing(b.x, b.y, 8, 85 * Z, 1); floater(b.x, b.y - b.r - 18, 'ЖЁЛЧНЫЙ ЗАЛП', '#9bec3a'); } }
    } else if (b.type === 'cruiser' || (b.type === 'omega' && b.p === 2)) {
      var Tc = b.type === 'omega' ? B.types.omega : T;
      if (b.type === 'cruiser') { var sp = (b.p2 ? Tc.strafeSpeedP2 : Tc.strafeSpeed) * Z; b.u += sp * dt / (8 * Math.max(70 * Z, b.radius)); b.radius = Math.max(minBossR(b), b.startRadius * (1 - b.u * B.lapShrink * (b.p2 ? B.lapShrinkP2Mul : 1))); var p = squarePos(b.radius, b.u); b.x = clamp(p.x, 34, W - 34); b.y = clamp(p.y, 34, H - 34); }
      else advanceOrbit(b, dt, 1, Tc.orbitSpeed);
      if (b.beam) { b.beam.t += dt; b.core = 1; if (b.beam.t >= b.beam.dur) resolveBeam(b, Tc); }
      else { b.core = 0; b.beamCd -= dt; if (b.beamCd <= 0) { b.beamsLeft = (b.tier >= 3 || b.type === 'omega') ? 1 : 0; startBeam(b, Tc, 1); } }
      b.mineT -= dt; if (b.mineT <= 0) { b.mineT = (b.p2 || b.p === 3) ? (Tc.mineIntP2 || Tc.mineInt) : Tc.mineInt; spawnMine(b); if (b.tier >= 2 || b.type === 'omega') spawnMine(b); }
      b.broadT -= dt; if (b.broadT <= 0) { b.broadT = (b.p2 || b.p === 3) ? (Tc.broadIntP2 || Tc.broadInt) : Tc.broadInt; fireBroadside(b, Tc); }
      b.droneT -= dt; if (b.droneT <= 0) { b.droneT = (b.p2 || b.p === 3) ? (B.droneIntP2 || 4) : (B.droneInt || 5.5); if (countDrones() < (B.droneMax || 3)) spawnDrone(b); }
    } else if (b.type === 'prism' || (b.type === 'omega' && b.p === 3)) {
      var Tp = b.type === 'omega' ? B.types.omega : T;
      b.radius = Math.max(minBossR(b), b.radius - ((b.p2 || b.p === 3) ? (Tp.approachSpdP2 || 21) : (Tp.approachSpd || 13)) * Z * dt);
      b.angle += dt * .2; b.x = CX + Math.cos(b.angle) * b.radius; b.y = CY + Math.sin(b.angle) * b.radius;
      b.blinkT -= dt;
      if (b.blinkT <= 0) { b.blinkT = (b.p2 || b.p === 3) ? (Tp.blinkIntP2 || Tp.blinkInt) : Tp.blinkInt; G.rings.push({ x:b.x, y:b.y, r:b.r, life:.4, max:.4, col:'#b06bff' }); b.angle = Math.random() * TAU; b.x = CX + Math.cos(b.angle) * b.radius; b.y = CY + Math.sin(b.angle) * b.radius; for (i = 0; i < b.crystals.length; i++) placeCrystal(b, b.crystals[i]); G.rings.push({ x:b.x, y:b.y, r:8, life:.4, max:.4, col:'#b06bff' }); sfx.blink(); if (b.tier >= 2 || b.type === 'omega') { spawnOrb(b.x, b.y, (Tp.orbSpd || 62) * Z, Tp.orbDmg || 2, (Tp.orbR || 8) * Z); spawnOrb(b.x, b.y, (Tp.orbSpd || 62) * Z, Tp.orbDmg || 2, (Tp.orbR || 8) * Z); } }
      if (b.phaseT > 0) { b.phaseT -= dt; if (b.phaseT <= 0) { b.phaseT = 0; if (b.tier >= 3 || b.type === 'omega') { b.stunT = Tp.stunDur || 1.6; floater(b.x, b.y - b.r - 22, 'ОГЛУШЕНА', '#ffd75e'); } } }
      else { b.phaseCd -= dt; if (b.phaseCd <= 0) { b.phaseT = (b.p2 || b.p === 3) ? ((Tp.phaseDur || 1.6) + (b.tier >= 3 ? .6 : 0)) : Tp.phaseDur; b.phaseCd = (b.p2 || b.p === 3) ? (Tp.phaseCdP2 || Tp.phaseCd) : Tp.phaseCd; sfx.phase(); floater(b.x, b.y - b.r - 22, 'ФАЗА', '#b06bff'); } }
      b.orbT -= dt; if (b.orbT <= 0) { b.orbT = (b.p2 || b.p === 3) ? (Tp.orbIntP2 || Tp.orbInt) : Tp.orbInt; spawnOrb(b.x, b.y, (Tp.orbSpd || 62) * Z, Tp.orbDmg || 2, (Tp.orbR || 8) * Z); }
    }
    var d = Math.hypot(CX - b.x, CY - b.y);
    if (d < BR + b.r * .5) { b.atContact = true; b.contactT -= dt; if (b.contactT <= 0) { b.contactT = B.contactInt; damageBunker(B.contactDmg, b.x, b.y); } }
    else b.atContact = false;
    b.minionT -= dt;
    if (b.minionT <= 0) {
      b.minionT = (b.p2 || b.p === 3) ? B.minionIntP2 : B.minionInt;
      var kinds = unlockedKinds(), k2 = kinds.length ? pick(kinds) : 'zerg';
      var allowHard = (b.type === 'brood' && b.tier >= 3) || b.type === 'omega';
      if (k2 === 'muta' || k2 === 'drone' || (!allowHard && (k2 === 'queen' || k2 === 'hydra' || k2 === 'lurker'))) k2 = Math.random() < .5 ? 'zerg' : 'bane';
      var dur2 = CFG.telegraph.minion * (1 + .6 * perkL('scan'));
      G.pending.push({ t:dur2, dur:dur2, x:b.x + rnd(-30, 30), y:b.y + rnd(-30, 30), kind:k2 });
    }
  }
  function damageGuard(b, i, d, hx, hy) { var g = b.guards[i]; if (!g) return; g.hp -= d; g.flash = .12; sfx.guardHit(); burst(hx, hy, '#7fe9ff', 5, 70); if (g.hp <= 0) { b.guards.splice(i, 1); if ((b.type === 'warden' && b.tier >= 2) || b.type === 'omega') spawnSpikeRing(hx, hy, 6, 80 * Z, 1); killScore(b.gc.pts, hx, hy - 12, 'СТРАЖ'); addCombo(); burst(hx, hy, '#7fe9ff', 16, 130); sfx.guardBreak(); buzz(25); if (!b.guards.length && !b.shieldDown) { b.shieldDown = true; var bonus = b.type === 'omega' ? CFG.boss.types.omega.shieldDownPts : CFG.boss.types.warden.shieldDownPts; addScore(bonus, b.x, b.y - guardOrbitR(b) - 18, 'ЩИТ ПАЛ +' + bonus, '#7fe9ff'); G.rings.push({ x:b.x, y:b.y, r:guardOrbitR(b), life:.5, max:.5, col:'#7fe9ff' }); sfx.shieldDown(); buzz([30, 20, 30]); G.shake = Math.max(G.shake, 8); } } }
  function damageCrystal(b, i, d, hx, hy) { var c = b.crystals[i]; if (!c) return; c.hp -= d; c.flash = .12; sfx.guardHit(); burst(hx, hy, '#b06bff', 5, 70); if (c.hp <= 0) { b.crystals.splice(i, 1); if (b.tier >= 2) spawnSpikeRing(hx, hy, 6, 80 * Z, 1); killScore(CFG.boss.types.prism.crystalPts, hx, hy - 12, 'КРИСТАЛЛ'); addCombo(); burst(hx, hy, '#b06bff', 16, 130); sfx.guardBreak(); buzz(25); if (!b.crystals.length && !b.shieldDown) { b.shieldDown = true; addScore(CFG.boss.types.prism.shieldDownPts, b.x, b.y - crystalOrbitR(b) - 18, 'ПРИЗМА ОТКРЫТА +' + CFG.boss.types.prism.shieldDownPts, '#b06bff'); G.rings.push({ x:b.x, y:b.y, r:crystalOrbitR(b), life:.5, max:.5, col:'#b06bff' }); sfx.shieldDown(); G.shake = Math.max(G.shake, 8); } } }
  function bossArmored(b) { if (!b || b.dying) return false; if (b.type === 'cruiser' || (b.type === 'omega' && b.p === 2)) return !b.beam && b.exposeT <= 0; return false; }
  function damageBoss(d, hx, hy) { var b = G.boss; if (!b || b.dying) return; if ((b.type === 'prism' || (b.type === 'omega' && b.p === 3)) && b.phaseT > 0) { floater(b.x, b.y - b.r - 14, 'ФАЗА', '#b06bff'); sfx.guardHit(); return; } if (b.type === 'brood' && G.eggs.length > 0) d = Math.min(d, b.cfg.armoredWhileEggs); if (bossArmored(b)) d = Math.max(1, d - (b.tier >= 2 ? (b.cfg.armorT2 || 2) : (b.cfg.armor || 1))); if (b.stunT > 0) d += 2; b.hp -= d; b.flash = .12; sfx.hit(); burst(hx, hy, b.color, 5, 80); if (b.hp <= 0) killBoss(); }
  function killBoss() {
    var b = G.boss; if (!b || b.dying) return;
    b.dying = true; b.deathT = CFG.boss.deathDur; b.deathFx = 0; b.beam = null; b.core = 0; b.phaseT = 0; b.stunT = 0;
    if (b.level >= CFG.boss.victoryLevel) b.final = true;
    G.bossesKilled++; G.kills++;
    killScore(CFG.boss.pts, b.x, b.y - 20); addCombo();
    floater(b.x, b.y - b.r - 24, 'БОСС УНИЧТОЖЕН', '#ffd75e', true);
    for (var i = G.eggs.length - 1; i >= 0; i--) burst(G.eggs[i].x, G.eggs[i].y, '#9bec3a', 8, 90);
    for (var j = G.mines.length - 1; j >= 0; j--) burst(G.mines[j].x, G.mines[j].y, '#ff9e3d', 8, 90);
    for (var k = G.enemies.length - 1; k >= 0; k--) if (G.enemies[k].kind === 'drone') { burst(G.enemies[k].x, G.enemies[k].y, '#43c8ff', 8, 90); G.enemies.splice(k, 1); }
    G.eggs.length = 0; G.mines.length = 0;
    G.shieldReady = true;
    sfx.strike(); buzz([60, 40, 60]); G.shake = Math.max(G.shake, 10);
    updateBossBar(true);
  }
  function bossHitTest(bo, bl) { if (bo.dying) return null; var outer = bo.r + 46 * Z + bl.r; if (Math.hypot(bl.x - bo.x, bl.y - bo.y) > outer && Math.hypot(bl.px - bo.x, bl.py - bo.y) > outer) return null; var dx = bl.x - bl.px, dy = bl.y - bl.py, len = Math.hypot(dx, dy), steps = Math.max(1, Math.ceil(len / 4)); for (var s = 0; s <= steps; s++) { var t = s / steps, x = bl.px + dx * t, y = bl.py + dy * t, i; if (bo.guards.length && (bo.type === 'warden' || (bo.type === 'omega' && bo.p === 1))) { for (i = 0; i < bo.guards.length; i++) { var g = bo.guards[i]; if (Math.hypot(g.x - x, g.y - y) < g.r + bl.r) return { type:'guard', idx:i, x:x, y:y }; } } if (bo.crystals.length && bo.type === 'prism') { for (i = 0; i < bo.crystals.length; i++) { var c = bo.crystals[i]; if (Math.hypot(c.x - x, c.y - y) < c.r + bl.r) return { type:'crystal', idx:i, x:x, y:y }; } } if (Math.hypot(x - bo.x, y - bo.y) < bo.r + bl.r * .6) return { type:'body', x:x, y:y }; } return null; }
  function coreTap(b) {
    if (b.dying) return false;
    if ((b.type === 'warden' || (b.type === 'omega' && b.p === 1)) && b.weak > 0) { var Tw = b.type === 'omega' ? CFG.boss.types.omega : b.cfg; b.weak = 0; b.hp -= Tw.weakDmg + perkL('dmg') * 2; b.flash = .14; killScore(Tw.weakPts, b.x, b.y - b.r - 16, 'ЯДРО'); addCombo(); G.rings.push({ x:b.x, y:b.y, r:b.r, life:.45, max:.45, col:'#7fe9ff' }); burst(b.x, b.y, '#7fe9ff', 20, 150); hitstop(CFG.hitstop.weak); sfx.weak(); buzz(35); G.shake = Math.max(G.shake, 6); if (b.hp <= 0) killBoss(); return true; }
    if (b.type === 'cruiser' || (b.type === 'omega' && b.p === 2)) { var Tc = b.type === 'omega' ? CFG.boss.types.omega : b.cfg;
      if (b.beam) { b.beam = null; b.beamsLeft = 0; b.core = 0; b.beamCd = ((b.p2 || b.p === 3) ? (Tc.beamCdP2 || Tc.beamCd) : Tc.beamCd) * .7; b.hp -= Tc.coreDmg + perkL('dmg') * 2; b.flash = .14; killScore(Tc.beamPts, b.x, b.y - b.r - 16, 'ЛУЧ ПРЕРВАН'); addCombo(); G.rings.push({ x:b.x, y:b.y, r:b.r, life:.45, max:.45, col:'#ff9e3d' }); burst(b.x, b.y, '#ff9e3d', 22, 160); hitstop(CFG.hitstop.core); sfx.weak(); buzz(40); G.shake = Math.max(G.shake, 7); if (b.hp <= 0) killBoss(); return true; }
      if (b.exposeT > 0) { b.hp -= Tc.coreDmg + perkL('dmg') * 2; b.flash = .14; killScore(Math.round(Tc.beamPts / 2), b.x, b.y - b.r - 16, 'ЯДРО'); addCombo(); burst(b.x, b.y, '#ffd75e', 18, 140); hitstop(CFG.hitstop.core); sfx.weak(); buzz(30); if (b.hp <= 0) killBoss(); return true; } }
    return false;
  }

  /* ---------- waves & choice ---------- */
  function startWave(n) {
    G.wave = n; G.bossWave = false; G.phase = 'combat';
    G.toSpawn = waveCount(n); G.spawnT = .9;
    floater(CX, CY - BR - 30, 'ВОЛНА ' + n, '#43c8ff', true);
    if ((n - 1) % CFG.waves.hpStepEvery === 0 && n > 1) floater(CX, CY + BR + 34, 'РОЙ ПОКРЕПЧАЛ +' + hpBonus() + ' HP', '#9bec3a');
    $('#hud-wave').textContent = n;
    $('#hud-wave-wrap').classList.remove('boss');
    sfx.wave();
  }
  function groundAlive() { for (var i = 0; i < G.enemies.length; i++) if (G.enemies[i].kind !== 'over') return true; return false; }
  function cleared() { return G.toSpawn === 0 && G.pending.length === 0 && !groundAlive() && G.latched.length === 0; }
  function openChoice(kind) {
    G.phase = 'inter'; clearPointers(); G.choiceKind = kind;
    if (kind === 'milestone') G.pendingChoices = Math.max(0, G.pendingChoices - 1);
    $('#bonus-kick').textContent = kind === 'boss' ? ('Боссов уничтожено: ' + G.bossesKilled + ' из ' + CFG.boss.victoryLevel) : ('Рубеж ' + milestoneThreshold(G.milestone) + ' очков' + (G.pendingChoices > 0 ? ' · в очереди ' + G.pendingChoices : ''));
    $('#bonus-title').textContent = kind === 'boss' ? 'Трофеи босса: выбери усовершенствование' : 'Трофей снабжения: выбери усовершенствование';
    var avail = CFG.perks.filter(function (b) { return perkL(b.id) < b.max; });
    if (!avail.length) avail = [CFG.perks[0]];
    var ch = shuffled(avail).slice(0, 3);
    while (ch.length < 3) { var hull = CFG.perks[0]; if (ch.indexOf(hull) < 0) ch.push(hull); else ch.push(CFG.perks[1] || hull); }
    var html = '';
    ch.forEach(function (b) { var lv = perkL(b.id); html += '<button class="bonus" data-bonus="' + b.id + '"><span class="bi">' + b.icon + '</span><span class="bn">' + b.name + '</span><i class="b-sep"></i><span class="bd">' + b.desc + '</span>' + (lv ? '<span class="bl">уровень ' + lv + ' → ' + (lv + 1) + '</span>' : '') + '</button>'; });
    $('#bonus-grid').innerHTML = html;
    show('#ov-bonus'); sfx.clear();
  }
  $('#bonus-grid').addEventListener('click', function (e) {
    var b = e.target.closest('.bonus'); if (!b || state !== 'play') return;
    var id = b.getAttribute('data-bonus');
    G.perks[id] = perkL(id) + 1;
    if (id === 'hull') { G.maxHp += 2; G.hp = Math.min(G.maxHp, G.hp + 2); $('#hpbar').classList.toggle('low', G.hp <= 4); }
    if (id === 'turret') G.turretT = .4;
    sfx.power(); buzz(18);
    if (G.pendingChoices > 0) { openChoice('milestone'); return; }
    if (G.afterChoice === 'nextWave') { hideAll(); startWave(G.wave + 1); }
    else { G.phase = 'combat'; hideAll(); }
  });

  /* ---------- weapons ---------- */
  function rateFor(boost) { var base = boost ? CFG.boosts[boost].rate : CFG.weapons.normal.rate; var r = base * Math.pow(.85, perkL('rate')); if (feverOn()) r *= CFG.combo.feverRate; return r; }
  function bulletBase() { var base = CFG.weapons.normal.dmg + perkL('dmg'); if (G.stim > 0) base *= 2; var N = CFG.weapons.normal; return { dmg:base, spd:N.spd*Z*(1+.25*perkL('spd')), r:N.r*Z*(1+.4*perkL('big')), life:N.life, splashR:perkL('splash') ? (28+8*perkL('splash'))*Z : 0, splashDmg:1, pierce:perkL('pierce'), hom:perkL('homing')*1.1, col:'#ffd75e' }; }
  function spawnBullet(ang, s, vid) { if (G.bullets.length > CFG.fx.bulletCap) return; var md = BR * .95, x = CX + Math.cos(ang) * md, y = CY + Math.sin(ang) * md; G.bullets.push({ x:x, y:y, px:x, py:y, vx:Math.cos(ang)*s.spd, vy:Math.sin(ang)*s.spd, spd:s.spd, dmg:s.dmg, r:s.r, life:s.life, splashR:s.splashR, splashDmg:s.splashDmg, pierce:s.pierce, hom:s.hom, col:s.col, volley:vid, touched:false }); var v = G.volleys[vid]; if (v) v.pending++; }
  function volleyEnd(b) { var v = G.volleys[b.volley]; if (!v) return; v.pending--; if (v.pending <= 0) { if (!v.touched && !v.penalized && !v.noPenalty && !perkL('steady') && !harvestOn()) { addScore(CFG.score.miss, clamp(b.x, 14, W - 14), clamp(b.y, 14, H - 14), CFG.score.miss + ' МИМО'); halveCombo(); } delete G.volleys[b.volley]; } }
  function fireAt(x, y) {
    if (state !== 'play' || G.phase !== 'combat') return;
    var ang = Math.atan2(y - CY, x - CX); G.aim = ang;
    var st = bulletBase(), boost = G.boost, B = boost ? CFG.boosts[boost] : null;
    var vid = ++G.volleySeq;
    G.volleys[vid] = { touched:false, penalized:false, pending:0, noPenalty:false };
    function shoot(a, mods) { var s = { dmg:st.dmg, spd:st.spd, r:st.r, life:st.life, splashR:st.splashR, splashDmg:st.splashDmg, pierce:st.pierce, hom:st.hom, col:st.col }; if (mods) for (var k in mods) s[k] = mods[k]; if (s.range) s.life = s.range / s.spd; spawnBullet(a, s, vid); }
    if (boost === 'buckshot') { var n = B.pellets; for (var i = 0; i < n; i++) shoot(ang + (i - (n-1)/2) * (B.spread*2/(n-1)) + (Math.random()-.5)*.05, { r:Math.max(2.4*Z, st.r*.7), col:B.color, range:B.range*Z }); sfx.buckshot(); }
    else if (boost === 'mjolnir') { shoot(ang, { dmg:st.dmg + B.dmgBonus, r:st.r*1.7, col:B.color, splashR:B.splash*Z, splashDmg:st.dmg + B.dmgBonus }); sfx.rocket(); }
    else if (boost === 'squall') { var n2 = B.pellets; for (var j = 0; j < n2; j++) shoot(ang + (j - (n2-1)/2) * B.spread, { col:B.color }); sfx.shoot(); }
    else if (boost === 'cyclone') { shoot(ang, { col:B.color }); for (var k2 = 0; k2 < B.ring; k2++) shoot(k2 * (TAU / B.ring), { col:B.color, r:Math.max(2.6*Z, st.r*.8), life:st.life*.75 }); sfx.cyclone(); }
    else { shoot(ang, null); sfx.shoot(); }
    var twin = perkL('twin');
    for (var t = 0; t < twin; t++) shoot(ang + (t % 2 ? 1 : -1) * (.07 + .03 * t), null);
    if (boost) { G.boostAmmo--; if (G.boostAmmo <= 0) { var col = B.color; G.boost = null; G.boostAmmo = 0; floater(CX, CY - BR - 24, 'БОЕЗАПАС ПУСТ', col); sfx.empty(); buzz(12); } }
    burst(CX + Math.cos(ang) * BR, CY + Math.sin(ang) * BR, '#ffd75e', 3, 60);
    updateBoostHud();
  }
  function splashEnemies(b, x, y, skip) { if (!b.splashR) return; for (var i = G.enemies.length - 1; i >= 0; i--) { var e = G.enemies[i]; if (e === skip || e.st === 'burrow') continue; if (Math.hypot(e.x - x, e.y - y) <= b.splashR + e.r) damage(e, b.splashDmg, x, y); } }
  function splashBoss(b, x, y, hitBody) { var bo = G.boss; if (!bo || bo.dying || !b.splashR) return; var i; if (bo.guards.length) for (i = bo.guards.length - 1; i >= 0; i--) { var g = bo.guards[i]; if (Math.hypot(g.x - x, g.y - y) <= b.splashR) damageGuard(bo, i, b.splashDmg, g.x, g.y); } if (bo.crystals.length) for (i = bo.crystals.length - 1; i >= 0; i--) { var c = bo.crystals[i]; if (Math.hypot(c.x - x, c.y - y) <= b.splashR) damageCrystal(bo, i, b.splashDmg, c.x, c.y); } if (hitBody && Math.hypot(bo.x - x, bo.y - y) <= b.splashR + bo.r) damageBoss(b.splashDmg, bo.x, bo.y); }
  function updateBullets(dt) {
    for (var i = G.bullets.length - 1; i >= 0; i--) {
      var b = G.bullets[i]; b.px = b.x; b.py = b.y;
      if (b.hom) { var tx = null, td = 1e9, j; for (j = 0; j < G.enemies.length; j++) { var e0 = G.enemies[j]; if (e0.st === 'burrow') continue; var d0 = Math.hypot(e0.x - b.x, e0.y - b.y); if (d0 < td) { td = d0; tx = e0; } } if (G.boss && !G.boss.dying) { var d1 = Math.hypot(G.boss.x - b.x, G.boss.y - b.y); if (d1 < td) { td = d1; tx = G.boss; } } if (tx && td < 260 * Z) { var want = Math.atan2(tx.y - b.y, tx.x - b.x), cur = Math.atan2(b.vy, b.vx), diff = want - cur; while (diff > Math.PI) diff -= TAU; while (diff < -Math.PI) diff += TAU; var mx = b.hom * dt; diff = clamp(diff, -mx, mx); cur += diff; b.vx = Math.cos(cur) * b.spd; b.vy = Math.sin(cur) * b.spd; } }
      b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      if (b.life <= 0 || b.x < -30 || b.x > W + 30 || b.y < -30 || b.y > H + 30) { volleyEnd(b); G.bullets.splice(i, 1); continue; }
      var hit = false, k;
      for (k = G.eshots.length - 1; k >= 0; k--) { var s = G.eshots[k]; if (Math.hypot(s.x - b.x, s.y - b.y) < s.r + b.r) { destroyEnemyShot(k); b.touched = true; break; } }
      if (!hit) for (k = G.mines.length - 1; k >= 0; k--) { var mn = G.mines[k]; if (Math.hypot(mn.x - b.x, mn.y - b.y) < mn.r + b.r) { mn.hp -= b.dmg; mn.flash = .12; b.touched = true; if (mn.hp <= 0) killMine(k, false); else sfx.guardHit(); hit = true; break; } }
      if (!hit) for (k = G.eggs.length - 1; k >= 0; k--) { var eg = G.eggs[k]; if (Math.hypot(eg.x - b.x, eg.y - b.y) < eg.r + b.r) { eg.hp -= b.dmg; eg.flash = .12; b.touched = true; if (eg.hp <= 0) killEgg(k); else { sfx.guardHit(); burst(b.x, b.y, '#9bec3a', 4, 60); } hit = true; break; } }
      if (!hit) { for (k = G.enemies.length - 1; k >= 0; k--) { var e = G.enemies[k]; if (e.st === 'burrow') continue; if (Math.hypot(e.x - b.x, e.y - b.y) < e.r + b.r) { damage(e, b.dmg, b.x, b.y); b.touched = true; if (b.splashR) { G.rings.push({ x:b.x, y:b.y, r:6, life:.3, max:.3, col:b.col }); splashEnemies(b, b.x, b.y, e); splashBoss(b, b.x, b.y, false); } if (b.pierce > 0) b.pierce--; else hit = true; break; } } }
      if (!hit && G.boss && !G.boss.dying) {
        var hres = bossHitTest(G.boss, b);
        if (hres) { b.touched = true;
          if (hres.type === 'guard') { var gO = G.boss.guards[hres.idx]; damageGuard(G.boss, hres.idx, b.dmg, hres.x, hres.y); if (b.splashR) { splashEnemies(b, hres.x, hres.y, null); splashBoss(b, hres.x, hres.y, false); } if (b.pierce > 0 && (!gO || gO.hp <= 0)) b.pierce--; else hit = true; }
          else if (hres.type === 'crystal') { var cO = G.boss.crystals[hres.idx]; damageCrystal(G.boss, hres.idx, b.dmg, hres.x, hres.y); if (b.splashR) { splashEnemies(b, hres.x, hres.y, null); splashBoss(b, hres.x, hres.y, false); } if (b.pierce > 0 && (!cO || cO.hp <= 0)) b.pierce--; else hit = true; }
          else { var bo = G.boss, bonus = 0;
            if ((bo.type === 'cruiser' || (bo.type === 'omega' && bo.p === 2)) && bo.beam) { var Tc = bo.type === 'omega' ? CFG.boss.types.omega : bo.cfg; bonus = Tc.coreDmg; bo.beam = null; bo.beamsLeft = 0; bo.core = 0; bo.beamCd = ((bo.p2 || bo.p === 3) ? (Tc.beamCdP2 || Tc.beamCd) : Tc.beamCd) * .7; killScore(Tc.beamPts, bo.x, bo.y - bo.r - 16, 'ЛУЧ ПРЕРВАН'); sfx.weak(); hitstop(CFG.hitstop.core); }
            if (bo.type === 'warden' && bo.weak > 0) { bonus += bo.cfg.weakDmg; bo.weak = 0; killScore(bo.cfg.weakPts, bo.x, bo.y - bo.r - 16, 'ЯДРО'); sfx.weak(); }
            damageBoss(b.dmg + bonus, hres.x, hres.y);
            if (b.splashR) { splashEnemies(b, hres.x, hres.y, null); splashBoss(b, hres.x, hres.y, true); }
            if (b.pierce > 0) b.pierce--; else hit = true; } }
      }
      if (b.touched) { var vv = G.volleys[b.volley]; if (vv) vv.touched = true; }
      if (hit) { volleyEnd(b); G.bullets.splice(i, 1); }
    }
  }
  function updateTurret(dt) { var lv = perkL('turret'); if (!lv) return; G.turretT -= dt; if (G.turretT > 0) return; G.turretT = Math.max(.5, 1.8 - .4 * (lv - 1)); var tx = null, td = 1e9, i; for (i = 0; i < G.enemies.length; i++) { var e = G.enemies[i]; if (e.st === 'burrow' || e.kind === 'over') continue; var d = Math.hypot(e.x - CX, e.y - CY); if (d < td) { td = d; tx = e; } } if (!tx && G.boss && !G.boss.dying) tx = G.boss; if (!tx) return; var ang = Math.atan2(tx.y - CY, tx.x - CX), st = bulletBase(), vid = ++G.volleySeq; G.volleys[vid] = { touched:false, penalized:false, pending:0, noPenalty:true }; spawnBullet(ang, { dmg:Math.max(1, st.dmg), spd:st.spd, r:st.r*.85, life:st.life, splashR:0, splashDmg:1, pierce:0, hom:1.6, col:'#3ddc84' }, vid); sfx.turret(); }

  /* ---------- tap ---------- */
  function latchedPos(L) { var R = BR + 7 * Z; return { x: CX + Math.cos(L.ang) * R, y: CY + Math.sin(L.ang) * R }; }
  function collectCrate(i) { var c = G.crates[i]; G.crates.splice(i, 1); var tb = CFG.crates.tap, pts = Math.round(clamp(tb.max - c.age * tb.decay, tb.min, tb.max)); addScore(pts, c.x, c.y - 30, '+' + pts + ' ЗА СКОРОСТЬ', CFG.crates.colors[c.kind] || '#ffd75e'); activate(c); sfx.tap(); buzz(15); G.rings.push({ x:c.x, y:c.y, r:10, life:.35, max:.35, col:CFG.crates.colors[c.kind] || '#ffd75e' }); if (G.chain.t > 0) G.chain.n++; else G.chain.n = 1; G.chain.t = CFG.crates.chainWindow; if (G.chain.n >= CFG.crates.chainGoal) { G.chain.n = 0; G.chain.t = 0; addScore(CFG.crates.chainBonus, CX, CY - BR - 52, 'ЦЕПОЧКА СНАБЖЕНИЯ +' + CFG.crates.chainBonus, '#ffd75e'); burst(CX, CY - BR, '#ffd75e', 18, 130); sfx.chain(); buzz([20, 20, 40]); } }
  function ripLatched(i) { var L = G.latched[i], p = latchedPos(L); G.latched.splice(i, 1); killScore(CFG.enemies.clinger.pts, p.x, p.y - 14, 'СОРВАН'); addCombo(); G.kills++; burst(p.x, p.y, '#9bec3a', 14, 130); G.rings.push({ x:p.x, y:p.y, r:8, life:.3, max:.3, col:'#9bec3a' }); hitstop(CFG.hitstop.rip); sfx.rip(); buzz(30); G.shake = Math.max(G.shake, 5); }
  function popGolden(i) { var e = G.enemies[i]; G.enemies.splice(i, 1); killScore(CFG.golden.pts, e.x, e.y - 16, 'ЗОЛОТО'); addCombo(); G.kills++; for (var k = 0; k < CFG.golden.crates; k++) spawnCrate(e.x + rnd(-30, 30), e.y + rnd(-30, 30), true); burst(e.x, e.y, '#ffd75e', 24, 160); G.rings.push({ x:e.x, y:e.y, r:12, life:.5, max:.5, col:'#ffd75e' }); hitstop(CFG.hitstop.golden); sfx.golden(); buzz([25, 20, 25]); }
  function handleTap(x, y) {
    var pad = COARSE ? 12 : 6, i;
    var crateR = CFG.crates.tapRadius * Z * (1 + .4 * perkL('magnet')) + pad;
    for (i = G.crates.length - 1; i >= 0; i--) { var c = G.crates[i]; if (Math.hypot(c.x - x, c.y - y) <= crateR) { collectCrate(i); return true; } }
    for (i = G.latched.length - 1; i >= 0; i--) { var p = latchedPos(G.latched[i]); if (Math.hypot(p.x - x, p.y - y) <= CFG.clinger.tapRadius * Z + pad) { ripLatched(i); return true; } }
    for (i = G.enemies.length - 1; i >= 0; i--) { var e = G.enemies[i]; if (e.golden && Math.hypot(e.x - x, e.y - y) <= e.r + 12 * Z + pad) { popGolden(i); return true; } }
    for (i = G.mines.length - 1; i >= 0; i--) { var m = G.mines[i]; if (Math.hypot(m.x - x, m.y - y) <= m.r + 12 * Z + pad) { killMine(i, true); return true; } }
    for (i = G.eshots.length - 1; i >= 0; i--) { var s = G.eshots[i]; if (Math.hypot(s.x - x, s.y - y) <= s.r + 10 * Z + pad) { destroyEnemyShot(i); hitstop(CFG.hitstop.shot); sfx.tap(); buzz(12); return true; } }
    var b = G.boss;
    if (b && !b.dying && Math.hypot(b.x - x, b.y - y) <= b.r * 1.05 + pad && coreTap(b)) return true;
    return false;
  }

  /* ---------- damage / crates ---------- */
  function damageBunker(d, x, y) { if (G.shieldT > 0) { floater(CX, CY - BR - 12, 'БЛОК', '#43c8ff'); burst(x, y, '#43c8ff', 8, 90); sfx.hit(); return; } var armor = perkL('armor'); if (armor) d = Math.max(1, d - armor); G.hp = Math.max(0, G.hp - d); G.shake = 11; sfx.hurt(); buzz(50); floater(CX, CY - BR - 12, '-' + d + ' ПРОЧН.', '#ff4d61'); addScore(CFG.score.damageTaken, CX, CY - BR - 32, CFG.score.damageTaken + ' ОЧКОВ'); breakCombo(); burst(x, y, '#ff9e3d', 16, 120); var bar = $('#hpbar'); if (bar) bar.classList.toggle('low', G.hp <= 4); var th = perkL('thorns'); if (th) { G.rings.push({ x:CX, y:CY, r:BR + 10, life:.4, max:.4, col:'#7fe9ff' }); sfx.thorns(); for (var i = G.enemies.length - 1; i >= 0; i--) { var e = G.enemies[i]; if (e.st === 'burrow') continue; if (Math.hypot(e.x - CX, e.y - CY) <= 90 * Z + e.r) damage(e, 2 * th, e.x, e.y); } } }
  function damage(e, d, x, y) {
    if (e.st === 'burrow') return;
    if (e.shield > 0) { e.shield--; e.flash = .12; sfx.guardHit(); burst(x, y, '#b06bff', 8, 90); floater(e.x, e.y - e.r - 10, 'ЭГИДА', '#b06bff'); return; }
    if (perkL('chill')) e.slow = 1.5;
    e.hp -= d; e.flash = .12;
    if (e.hp <= 0) {
      G.kills++; killScore(e.pts, e.x, e.y - 14); addCombo();
      burst(e.x, e.y, e.kind === 'over' ? '#d3b3ff' : CFG.enemies[e.kind].c2, e.kind === 'roach' ? 16 : 10, 110); sfx.kill();
      var idx = G.enemies.indexOf(e); if (idx >= 0) G.enemies.splice(idx, 1);
      var boom = perkL('boom');
      if (boom) { G.rings.push({ x:e.x, y:e.y, r:8, life:.3, max:.3, col:'#ff9e3d' }); sfx.boom(); for (var i = G.enemies.length - 1; i >= 0; i--) { var o = G.enemies[i]; if (o.st === 'burrow') continue; if (Math.hypot(o.x - e.x, o.y - e.y) <= 55 * Z + o.r) damage(o, boom, o.x, o.y); } }
      var leech = perkL('leech');
      if (leech) { G.leechKills++; var need = Math.max(6, 12 - 4 * (leech - 1)); if (G.leechKills >= need) { G.leechKills = 0; if (G.hp < G.maxHp) { G.hp++; var bar = $('#hpbar'); if (bar) bar.classList.toggle('low', G.hp <= 4); floater(CX, CY - BR - 12, '+1 ВАМПИР', '#ff4d61'); } } }
    } else { sfx.hit(); burst(x, y, '#9bec3a', 4, 70); }
  }
  function activate(c) {
    sfx.power(); buzz(20); burst(c.x, c.y, '#ffd75e', 14, 120);
    if (c.kind === 'stim') { G.stim = CFG.weapons.stimDuration + 3 * perkL('stim'); floater(c.x, c.y - 16, 'СТИМПАК!', '#ff9e3d'); }
    else if (c.kind === 'repair') { G.hp = Math.min(G.maxHp, G.hp + 2); floater(c.x, c.y - 16, '+2 ПРОЧН.', '#9bec3a'); var bar = $('#hpbar'); if (bar) bar.classList.toggle('low', G.hp <= 4); }
    else if (c.kind === 'strike') { G.flash = 1; G.shake = 14; sfx.strike(); buzz([40, 30, 40]); floater(CX, CY - BR - 36, 'ОРБИТАЛЬНЫЙ УДАР', '#ff4d61', true); for (var i = G.enemies.length - 1; i >= 0; i--) { var e = G.enemies[i]; if (e.kind === 'over') continue; G.kills++; killScore(e.pts, e.x, e.y); addCombo(); burst(e.x, e.y, '#ff9e3d', 12, 130); G.enemies.splice(i, 1); } for (var j = G.eshots.length - 1; j >= 0; j--) destroyEnemyShot(j); for (var k = G.mines.length - 1; k >= 0; k--) killMine(k, false); }
    else if (c.kind === 'stasis') { G.buffs.stasis = CFG.buffs.stasis.dur; G.rings.push({ x:CX, y:CY, r:Math.max(W, H)*.4, life:.6, max:.6, col:'#7fe9ff' }); floater(CX, CY - BR - 36, 'СТАЗИС · РОЙ ЗАМЕДЛЕН', '#7fe9ff', true); sfx.stasis(); }
    else if (c.kind === 'emp') { for (var m = G.latched.length - 1; m >= 0; m--) { var p = latchedPos(G.latched[m]); burst(p.x, p.y, '#b06bff', 10, 110); killScore(CFG.enemies.clinger.pts, p.x, p.y - 12, 'СОРВАН'); G.kills++; } G.latched.length = 0; for (var n = G.eshots.length - 1; n >= 0; n--) destroyEnemyShot(n); for (var q = G.mines.length - 1; q >= 0; q--) killMine(q, false); for (var r = 0; r < G.enemies.length; r++) if (G.enemies[r].st === 'burrow') { G.enemies[r].st = 'surface'; G.enemies[r].stT = CFG.lurker.surfaceDur; } G.hp = Math.min(G.maxHp, G.hp + 1); var bar2 = $('#hpbar'); if (bar2) bar2.classList.toggle('low', G.hp <= 4); G.flash = .7; G.shake = 10; G.rings.push({ x:CX, y:CY, r:Math.max(W, H)*.45, life:.5, max:.5, col:'#b06bff' }); floater(CX, CY - BR - 36, 'ЭМИ-СБРОС', '#b06bff', true); sfx.emp(); buzz([30, 20, 30]); }
    else if (c.kind === 'harvest') { G.buffs.harvest = CFG.buffs.harvest.dur; floater(CX, CY - BR - 36, 'ЖАТВА ×2 · ПРОМАХИ ПРОЩЕНЫ', '#ffd75e', true); sfx.harvest(); }
    else if (CFG.boosts[c.kind]) { var B = CFG.boosts[c.kind], same = (G.boost === c.kind); G.boost = c.kind; G.boostAmmo = B.ammo; floater(c.x, c.y - 16, (same ? 'ПЕРЕЗАРЯДКА · ' : '') + B.name + ' ' + B.ammo, B.color); updateBoostHud(); }
  }

  /* ---------- update ---------- */
  function updateCrates(dt) { var m = CFG.crates.margin; for (var i = G.crates.length - 1; i >= 0; i--) { var c = G.crates[i]; c.px = c.x; c.py = c.y; c.age += dt; c.ttl -= dt; c.ph += dt * 4; if (c.mode === 'drift') { c.x += c.vx * dt; c.y += c.vy * dt + Math.sin(c.ph) * 8 * dt; if (c.x < -40 || c.x > W + 40 || c.y < -40 || c.y > H + 40) { G.crates.splice(i, 1); continue; } } else if (c.mode === 'orbit') { c.ang += c.av * dt; var rad = c.rad + Math.sin(c.ph * .7) * 8; c.x = CX + Math.cos(c.ang) * rad; c.y = CY + Math.sin(c.ang) * rad; } else { c.x += c.vx * dt; c.y += c.vy * dt; if (c.x < m) { c.x = m; c.vx = Math.abs(c.vx); } if (c.x > W - m) { c.x = W - m; c.vx = -Math.abs(c.vx); } if (c.y < m) { c.y = m; c.vy = Math.abs(c.vy); } if (c.y > H - m) { c.y = H - m; c.vy = -Math.abs(c.vy); } } if (c.ttl <= 0) { burst(c.x, c.y, '#5d6d90', 5, 50); G.crates.splice(i, 1); } } }
  function updateLatched(dt) { for (var i = 0; i < G.latched.length; i++) { var L = G.latched[i]; L.ph += dt * 7; L.drainT -= dt; if (L.drainT <= 0) { L.drainT = CFG.clinger.drainInt; var p = latchedPos(L); damageBunker(CFG.clinger.drain, p.x, p.y); } } }
  function updateEggs(edt) { for (var i = G.eggs.length - 1; i >= 0; i--) { var e = G.eggs[i]; e.ph += edt * 3; if (e.flash > 0) e.flash -= edt; e.t += edt; if (e.t >= e.dur) hatchEgg(i); } }
  function updateMines(edt) { for (var i = G.mines.length - 1; i >= 0; i--) { var m = G.mines[i]; m.px = m.x; m.py = m.y; m.ph += edt * 5; if (m.flash > 0) m.flash -= edt; var a = Math.atan2(CY - m.y, CX - m.x), sp = ((G.boss && G.boss.type === 'omega') ? CFG.boss.types.omega.mineSpd : CFG.boss.types.cruiser.mineSpd) * Z; m.vx += (Math.cos(a) * sp - m.vx) * Math.min(1, edt * 1.2); m.vy += (Math.sin(a) * sp - m.vy) * Math.min(1, edt * 1.2); m.x += m.vx * edt; m.y += m.vy * edt; if (Math.hypot(m.x - CX, m.y - CY) < BR + m.r * .6) { damageBunker(((G.boss && G.boss.type === 'omega') ? CFG.boss.types.omega.mineDmg : CFG.boss.types.cruiser.mineDmg), m.x, m.y); if (G.boss && (G.boss.tier >= 2 || G.boss.type === 'omega')) spawnSpikeRing(CX, CY, 4, 70 * Z, 1); burst(m.x, m.y, '#ff9e3d', 14, 120); G.mines.splice(i, 1); } } }
  function update(dt) {
    G.t += dt;
    if (G.phase === 'inter') { updateBullets(dt); stepFx(dt); return; }
    var edt = dt * (stasisOn() ? CFG.buffs.stasis.slow : 1);
    var m = mult(), i, e;
    for (i = G.pending.length - 1; i >= 0; i--) { var P = G.pending[i]; P.t -= edt; if (P.t <= 0) { G.enemies.push(makeEnemy(P.kind, P.x, P.y)); G.pending.splice(i, 1); } }
    if (!G.bossWave && G.toSpawn > 0) { G.spawnT -= edt; if (G.spawnT <= 0) { spawnEnemyForWave(); G.toSpawn--; G.spawnT = spawnInterval(G.wave) * (.75 + Math.random() * .5); } }
    if (!G.bossWave && G.t > CFG.waves.overlordAfterSec) { G.oT -= edt; if (G.oT <= 0) { spawnOverlord(); G.oT = (CFG.waves.overlordInterval[0] + Math.random() * (CFG.waves.overlordInterval[1] - CFG.waves.overlordInterval[0])) * Math.pow(.7, perkL('over')); } }
    G.cT -= dt; if (G.cT <= 0) { spawnCrate(); G.cT = (CFG.waves.crateInterval[0] + Math.random() * (CFG.waves.crateInterval[1] - CFG.waves.crateInterval[0])) * Math.pow(.8, perkL('crates')); }
    if (G.chain.t > 0) { G.chain.t -= dt; if (G.chain.t <= 0) G.chain.n = 0; }
    if (G.buffs.stasis > 0) G.buffs.stasis = Math.max(0, G.buffs.stasis - dt);
    if (G.buffs.harvest > 0) G.buffs.harvest = Math.max(0, G.buffs.harvest - dt);
    if (perkL('regen')) { G.regenT += dt; if (G.regenT >= 18) { G.regenT = 0; if (G.hp < G.maxHp) { G.hp++; var hb = $('#hpbar'); if (hb) hb.classList.toggle('low', G.hp <= 4); floater(CX, CY - BR - 12, '+1', '#9bec3a'); } } }
    if (G.stim > 0) G.stim = Math.max(0, G.stim - dt);
    updateBoostHud(); updateBuffHud(); updateComboHud(); updateMilestoneHud(); updateShieldBtn(); updateBossBar(false);
    if (BM) BM.setIntensity(G.bossWave ? (G.boss && (G.boss.p2 || G.boss.dying) ? 3 : 2) : (feverOn() || G.wave >= 10 ? 2 : 1));
    if (G.shieldT > 0) G.shieldT = Math.max(0, G.shieldT - dt);
    updateTurret(dt); updateBoss(edt); updateLatched(edt); updateCrates(dt); updateEggs(edt); updateMines(edt);
    var ids = Object.keys(pointers);
    for (var pi = 0; pi < ids.length; pi++) { var pp = pointers[ids[pi]]; pp.cd -= dt; if (pp.cd <= 0) { fireAt(pp.x, pp.y); pp.cd = rateFor(G.boost); } }
    var queens = [];
    for (i = 0; i < G.enemies.length; i++) if (G.enemies[i].kind === 'queen') queens.push(G.enemies[i]);
    for (i = G.enemies.length - 1; i >= 0; i--) {
      e = G.enemies[i]; e.ph += edt * 6; if (e.flash > 0) e.flash -= edt;
      if (e.slow > 0) e.slow = Math.max(0, e.slow - dt);
      if (e.buff === 'regen' && e.hp < e.maxHp) { e.regenT += edt; if (e.regenT >= CFG.enemyBuffs.types.regen.regenEvery) { e.regenT = 0; e.hp++; burst(e.x, e.y, '#3ddc84', 4, 50); } }
      if (e.kind === 'over') { e.x += e.vx * m * .8 * edt; e.y = e.baseY + Math.sin(e.ph * .4) * 14; if (e.x < -60 || e.x > W + 60) G.enemies.splice(i, 1); continue; }
      var buff = false;
      if (e.kind !== 'queen' && e.kind !== 'clinger') { for (var q = 0; q < queens.length; q++) { if (Math.hypot(queens[q].x - e.x, queens[q].y - e.y) < CFG.enemies.queen.auraR * Z) { buff = true; break; } } }
      e.buffed = buff;
      if (e.kind === 'queen' && e.broodLeft > 0) { e.broodT -= edt; if (e.broodT <= 0) { e.broodT = CFG.enemies.queen.broodInt; e.broodLeft--; var child = makeEnemy('zerg', e.x + rnd(-16, 16), e.y + rnd(-16, 16)); child.spd *= 1.15; G.enemies.push(child); burst(e.x, e.y, '#ff6bff', 8, 80); sfx.eggLay(); floater(e.x, e.y - e.r - 10, 'ВЫВОДОК', '#ff6bff'); } }
      var slowMul = e.slow > 0 ? Math.max(.5, 1 - .25 * perkL('chill')) : 1;
      var sp = e.spd * m * slowMul * (buff ? CFG.enemies.queen.auraSpd : 1), dmgAdd = buff ? CFG.enemies.queen.auraDmg : 0;
      var dx = CX - e.x, dy = CY - e.y, d = Math.hypot(dx, dy) || 1;
      if (e.kind === 'drone' || e.kind === 'muta') {
        if (d > e.orbitR + 6) { e.x += dx / d * sp * edt; e.y += dy / d * sp * edt; }
        else {
          var px = -dy / d, py = dx / d;
          e.x += px * sp * .8 * edt * e.orbitDir; e.y += py * sp * .8 * edt * e.orbitDir;
          var rd = d - e.orbitR; e.x -= dx / d * rd * edt * 1.6; e.y -= dy / d * rd * edt * 1.6;
          e.fireT -= edt;
          if (e.fireT <= 0) { e.fireT = e.fireInt; spawnEnemyShot(e.x, e.y, e.shotSpd, e.shotDmg + dmgAdd, e.shotR, 'spit'); }
        }
      }
      else if (e.kind === 'hydra') { if (d > e.stopRange) { e.x += dx / d * sp * edt; e.y += dy / d * sp * edt; } else { e.fireT -= edt; if (e.fireT <= 0) { e.fireT = e.fireInt; spawnEnemyShot(e.x, e.y, e.shotSpd, e.shotDmg + dmgAdd, e.shotR, 'spit'); } } }
      else if (e.kind === 'lurker') { var L = CFG.lurker; if (e.st === 'walk') { if (d > L.stopRange * Z) { e.x += dx / d * sp * edt; e.y += dy / d * sp * edt; } else { e.st = 'burrow'; e.stT = L.burrowDur; sfx.burrow(); burst(e.x, e.y, '#c8a35a', 8, 70); } } else if (e.st === 'burrow') { e.stT -= edt; if (e.stT <= 0) { e.st = 'surface'; e.stT = L.surfaceDur; spawnSpikes(e.x, e.y); burst(e.x, e.y, '#c8a35a', 12, 110); e.cycles++; } } else { e.stT -= edt; if (e.stT <= 0) { if (e.cycles >= L.cyclesBeforeAdvance) { e.st = 'walk'; e.cycles = 0; } else { e.st = 'burrow'; e.stT = L.burrowDur; sfx.burrow(); } } } }
      else { e.x += dx / d * sp * edt; e.y += dy / d * sp * edt; }
      if (e.st !== 'burrow' && e.dmg > 0 && d < BR + e.r * .5) {
        if (e.kind === 'clinger') { if (G.shieldT > 0) { floater(CX, CY - BR - 12, 'БЛОК', '#43c8ff'); burst(e.x, e.y, '#43c8ff', 8, 90); G.enemies.splice(i, 1); continue; } if (G.latched.length < CFG.clinger.maxLatched) { G.latched.push({ ang:Math.atan2(e.y - CY, e.x - CX), drainT:CFG.clinger.drainInt * .6, ph:Math.random() * TAU }); sfx.latch(); buzz(30); G.shake = Math.max(G.shake, 5); floater(CX, CY - BR - 20, 'КЛЕЩ НА СТЕНЕ!', '#ff4d61'); G.enemies.splice(i, 1); continue; } damageBunker(2, e.x, e.y); G.enemies.splice(i, 1); continue; }
        damageBunker(e.dmg + dmgAdd, e.x, e.y); G.enemies.splice(i, 1);
      }
    }
    for (i = G.eshots.length - 1; i >= 0; i--) {
      var s = G.eshots[i]; s.px = s.x; s.py = s.y;
      if (s.arc) { s.t += edt / s.dur; var t = Math.min(1, s.t), u = 1 - t; s.x = u*u*s.x0 + 2*u*t*s.cx + t*t*s.tx; s.y = u*u*s.y0 + 2*u*t*s.cy + t*t*s.ty; }
      else { if (s.homing) { var wa = Math.atan2(CY - s.y, CX - s.x), ca = Math.atan2(s.vy, s.vx), df = wa - ca; while (df > Math.PI) df -= TAU; while (df < -Math.PI) df += TAU; ca += clamp(df, -1.1 * edt, 1.1 * edt); s.vx = Math.cos(ca) * s.spd; s.vy = Math.sin(ca) * s.spd; } s.x += s.vx * edt; s.y += s.vy * edt; }
      if (Math.hypot(s.x - CX, s.y - CY) < BR + 4 || (s.arc && s.t >= 1)) { damageBunker(s.dmg, s.x, s.y); burst(s.x, s.y, '#9bec3a', 10, 100); G.eshots.splice(i, 1); continue; }
      if (!s.arc && (s.x < -40 || s.x > W + 40 || s.y < -40 || s.y > H + 40)) G.eshots.splice(i, 1);
    }
    updateBullets(dt);
    for (i = G.beams.length - 1; i >= 0; i--) { G.beams[i].life -= dt; if (G.beams[i].life <= 0) G.beams.splice(i, 1); }
    stepFx(dt);
    if (G.hp <= 0 && !G.over) { G.over = true; gameOver(); return; }
    if (state !== 'play') return;
    if (G.bossApproach > 0) { G.bossApproach -= dt; if (G.bossApproach <= 0) { G.bossApproach = 0; spawnBossSafe(); } }
    else if (!G.bossWave && cleared()) { if (G.wave % CFG.waves.bossEvery === 0) { G.bossWave = true; G.toSpawn = 0; G.bossApproach = CFG.boss.approachDur; floater(CX, CY - BR - 40, '⚠ СИГНАТУРА БОССА НА ПРИБЛИЖЕНИИ', '#ff4d61', true); sfx.superTel(); buzz(40); $('#hud-wave').textContent = G.wave + '·БОСС'; $('#hud-wave-wrap').classList.add('boss'); } else { if (perkL('shieldcap')) G.shieldReady = true; startWave(G.wave + 1); } }
    else if (G.bossWave && !G.boss && G.bossApproach <= 0 && cleared()) { if (G.postBossT > 0) G.postBossT -= dt; else { G.afterChoice = 'nextWave'; openChoice('boss'); } }
    if (G.phase === 'combat' && G.pendingChoices > 0) { G.afterChoice = 'resume'; openChoice('milestone'); }
  }
  function stepFx(dt) { var i; for (i = G.parts.length - 1; i >= 0; i--) { var p = G.parts[i]; p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= .94; p.vy *= .94; if (p.life <= 0) G.parts.splice(i, 1); } for (i = G.floats.length - 1; i >= 0; i--) { var f = G.floats[i]; f.life -= dt; f.y -= 28 * dt; if (f.life <= 0) G.floats.splice(i, 1); } for (i = G.rings.length - 1; i >= 0; i--) { G.rings[i].life -= dt; if (G.rings[i].life <= 0) G.rings.splice(i, 1); } if (G.flash > 0) G.flash -= dt * 2.2; if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 26); }

  /* ---------- render ---------- */
  function render() {
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    if (G && G.shake > 0) ctx.translate((Math.random() - .5) * G.shake, (Math.random() - .5) * G.shake);
    if (G) {
      var i;
      for (i = 0; i < G.creep.length; i++) { var c = G.creep[i]; var g = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, c.r); g.addColorStop(0, 'rgba(176,107,255,' + c.a + ')'); g.addColorStop(1, 'rgba(176,107,255,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, TAU); ctx.fill(); }
      if (stasisOn()) { ctx.save(); ctx.globalAlpha = .1 + .04 * Math.sin(Date.now() / 200); ctx.fillStyle = '#7fe9ff'; ctx.fillRect(0, 0, W, H); ctx.restore(); }
      for (i = 0; i < G.pending.length; i++) drawTelegraph(G.pending[i]);
      for (i = 0; i < G.eggs.length; i++) drawEgg(G.eggs[i]);
      for (i = 0; i < G.crates.length; i++) drawCrate(G.crates[i]);
      for (i = 0; i < G.enemies.length; i++) drawEnemy(G.enemies[i]);
      for (i = 0; i < G.mines.length; i++) drawMine(G.mines[i]);
      for (i = 0; i < G.eshots.length; i++) drawShot(G.eshots[i]);
      for (i = 0; i < G.beams.length; i++) drawBeam(G.beams[i]);
      if (G.boss && G.boss.beam) drawBeamCharge(G.boss);
      drawBunker();
      for (i = 0; i < G.latched.length; i++) drawLatched(G.latched[i]);
      if (G.boost === 'buckshot') { ctx.save(); ctx.strokeStyle = 'rgba(255,122,48,.35)'; ctx.lineWidth = 1.5; ctx.setLineDash([5, 7]); ctx.beginPath(); ctx.arc(CX, CY, CFG.boosts.buckshot.range * Z, 0, TAU); ctx.stroke(); ctx.setLineDash([]); ctx.restore(); }
      if (G.shieldT > 0) { ctx.save(); ctx.globalAlpha = .3 + .15 * Math.sin(Date.now() / 80); ctx.strokeStyle = '#43c8ff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(CX, CY, BR + 12, 0, TAU); ctx.stroke(); ctx.fillStyle = 'rgba(67,200,255,.08)'; ctx.fill(); ctx.restore(); }
      if (feverOn()) { ctx.save(); ctx.globalAlpha = .12 + .06 * Math.sin(Date.now() / 120); var fg = ctx.createRadialGradient(CX, CY, Math.min(W, H) * .3, CX, CY, Math.max(W, H) * .7); fg.addColorStop(0, 'rgba(255,215,94,0)'); fg.addColorStop(1, 'rgba(255,158,61,.5)'); ctx.fillStyle = fg; ctx.fillRect(0, 0, W, H); ctx.restore(); }
      if (G.boss) { drawBoss(G.boss); drawBossPointer(G.boss); }
      for (i = 0; i < G.bullets.length; i++) drawBullet(G.bullets[i]);
      for (i = 0; i < G.rings.length; i++) { var rg = G.rings[i]; var t2 = 1 - rg.life / rg.max; ctx.globalAlpha = rg.life / rg.max; ctx.strokeStyle = rg.col; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(rg.x, rg.y, rg.r + t2 * 46, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; }
      for (i = 0; i < G.parts.length; i++) { var p = G.parts[i]; ctx.globalAlpha = Math.max(0, p.life / p.max); ctx.fillStyle = p.col; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
      for (i = 0; i < G.floats.length; i++) { var f = G.floats[i]; ctx.globalAlpha = Math.max(0, f.life / f.max); ctx.font = (f.big ? '700 24px ' : '700 13px ') + '"JetBrains Mono",monospace'; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(5,7,13,.85)'; ctx.strokeText(f.txt, f.x, f.y); ctx.fillStyle = f.col; ctx.fillText(f.txt, f.x, f.y); ctx.globalAlpha = 1; }
      if (G.flash > 0) { ctx.fillStyle = 'rgba(255,240,220,' + (G.flash * .5) + ')'; ctx.fillRect(0, 0, W, H); }
    }
    ctx.restore();
  }
  function drawTelegraph(P) { var a = Math.atan2(CY - P.y, CX - P.x), pr = 1 - P.t / P.dur; ctx.save(); ctx.translate(P.x, P.y); ctx.rotate(a); ctx.globalAlpha = .35 + .4 * Math.abs(Math.sin(Date.now() / 90)); ctx.fillStyle = P.kind === 'clinger' ? '#9bec3a' : P.kind === 'lurker' ? '#c8a35a' : '#ff4d61'; ctx.beginPath(); ctx.moveTo(12 * Z, 0); ctx.lineTo(-7 * Z, -8 * Z); ctx.lineTo(-3 * Z, 0); ctx.lineTo(-7 * Z, 8 * Z); ctx.closePath(); ctx.fill(); ctx.restore(); ctx.save(); ctx.globalAlpha = .3; ctx.strokeStyle = '#ff4d61'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(P.x, P.y, 14 * Z * (1 - pr) + 4, 0, TAU); ctx.stroke(); ctx.restore(); }
  function drawBullet(b) { ctx.strokeStyle = b.col; ctx.globalAlpha = .55; ctx.lineWidth = b.r * .8; ctx.beginPath(); ctx.moveTo(b.px, b.py); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.globalAlpha = 1; var g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r + 3); g.addColorStop(0, '#fff'); g.addColorStop(.4, b.col); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(b.x, b.y, b.r + 3, 0, TAU); ctx.fill(); }
  function drawBunker() { ctx.save(); ctx.translate(CX, CY); ctx.fillStyle = '#1a2438'; ctx.strokeStyle = '#3d557f'; ctx.lineWidth = 2; ctx.beginPath(); for (var i = 0; i < 8; i++) { var a = i * Math.PI / 4 + Math.PI / 8; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * BR, Math.sin(a) * BR); } ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#22304a'; ctx.beginPath(); ctx.arc(0, 0, BR * .6, 0, TAU); ctx.fill(); ctx.strokeStyle = '#43c8ff'; ctx.stroke(); ctx.rotate(G ? G.aim : -Math.PI / 2); var barrel = G && G.boost ? CFG.boosts[G.boost].color : (G && G.stim > 0 ? '#ff9e3d' : (feverOn() ? '#ffd75e' : '#93a3c4')); ctx.fillStyle = barrel; ctx.fillRect(BR * .25, -BR * .12, BR * .8, BR * .24); ctx.restore(); if (perkL('turret')) { ctx.save(); ctx.strokeStyle = '#3ddc84'; ctx.globalAlpha = .5; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(CX, CY, BR + 3, 0, TAU); ctx.stroke(); ctx.restore(); } if (G && G.stim > 0) { ctx.save(); ctx.globalAlpha = .25 + Math.sin(Date.now() / 90) * .1; ctx.strokeStyle = '#ff9e3d'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(CX, CY, BR + 8, 0, TAU); ctx.stroke(); ctx.restore(); } if (G && G.boost) { var frac = G.boostAmmo / CFG.boosts[G.boost].ammo; ctx.save(); ctx.strokeStyle = CFG.boosts[G.boost].color; ctx.globalAlpha = .75; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(CX, CY, BR + 6, -Math.PI / 2, -Math.PI / 2 + TAU * frac); ctx.stroke(); ctx.restore(); } }
  function drawLatched(L) { var p = latchedPos(L); ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(L.ang + Math.PI / 2 + Math.sin(L.ph) * .12); ctx.scale(Z, Z); ctx.fillStyle = '#2a4a1a'; ctx.beginPath(); ctx.ellipse(0, 0, 11, 8, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#9bec3a'; ctx.beginPath(); ctx.ellipse(0, -2, 7, 5, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = '#9bec3a'; ctx.lineWidth = 1.6; for (var k = 0; k < 4; k++) { var la = -1.2 + k * .8; ctx.beginPath(); ctx.moveTo(Math.cos(la) * 8, Math.sin(la) * 6); ctx.lineTo(Math.cos(la) * 14, Math.sin(la) * 11); ctx.stroke(); } ctx.fillStyle = '#ff4d61'; ctx.beginPath(); ctx.arc(-3, -3, 1.8, 0, TAU); ctx.arc(3, -3, 1.8, 0, TAU); ctx.fill(); ctx.restore(); var danger = L.drainT < .6; ctx.save(); ctx.globalAlpha = danger ? .8 : .45; ctx.strokeStyle = danger ? '#ff4d61' : '#9bec3a'; ctx.lineWidth = 1.6; ctx.setLineDash([3, 4]); ctx.beginPath(); ctx.arc(p.x, p.y, (17 + Math.sin(Date.now() / 140) * 2) * Z, 0, TAU); ctx.stroke(); ctx.setLineDash([]); ctx.restore(); }
  function drawBuffMark(e) { var t = CFG.enemyBuffs.types[e.buff]; if (!t) return; ctx.save(); ctx.globalAlpha = .55; ctx.strokeStyle = t.color; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 3, 0, TAU); ctx.stroke(); ctx.restore(); var y = e.y + e.r + 9; ctx.save(); ctx.translate(e.x, y); ctx.scale(Math.max(.8, Z), Math.max(.8, Z)); ctx.fillStyle = 'rgba(8,13,24,.88)'; ctx.beginPath(); ctx.arc(0, 0, 6, 0, TAU); ctx.fill(); ctx.strokeStyle = t.color; ctx.lineWidth = 1.2; ctx.stroke(); ctx.strokeStyle = t.color; ctx.fillStyle = t.color; ctx.lineWidth = 1.4; ctx.beginPath(); if (e.buff === 'rage') { ctx.moveTo(1, -4); ctx.lineTo(-2, 0); ctx.lineTo(0, 0); ctx.lineTo(-1, 4); ctx.lineTo(2, 0); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill(); } else if (e.buff === 'carapace') { for (var k = 0; k < 6; k++) { var a = k * 1.0472; ctx[k ? 'lineTo' : 'moveTo'](Math.cos(a) * 3.4, Math.sin(a) * 3.4); } ctx.closePath(); ctx.stroke(); } else if (e.buff === 'acid') { ctx.moveTo(0, -4); ctx.quadraticCurveTo(3.4, 0, 0, 3.6); ctx.quadraticCurveTo(-3.4, 0, 0, -4); ctx.closePath(); ctx.fill(); } else if (e.buff === 'regen') { ctx.moveTo(0, -3.6); ctx.lineTo(0, 3.6); ctx.moveTo(-3.6, 0); ctx.lineTo(3.6, 0); ctx.stroke(); } else { ctx.moveTo(0, -4); ctx.lineTo(3.2, 0); ctx.lineTo(0, 4); ctx.lineTo(-3.2, 0); ctx.closePath(); ctx.stroke(); } ctx.restore(); if (e.shield > 0) { ctx.save(); ctx.globalAlpha = .5 + .2 * Math.sin(Date.now() / 110); ctx.strokeStyle = '#b06bff'; ctx.lineWidth = 1.6; ctx.beginPath(); for (var h = 0; h < 6; h++) { var ah = h * 1.0472 + .5; ctx[h ? 'lineTo' : 'moveTo'](e.x + Math.cos(ah) * (e.r + 6), e.y + Math.sin(ah) * (e.r + 6)); } ctx.closePath(); ctx.stroke(); ctx.restore(); } }
  function drawEnemy(e) {
    var C = CFG.enemies[e.kind];
    if (e.kind === 'lurker' && e.st === 'burrow') { ctx.save(); ctx.translate(e.x, e.y); ctx.fillStyle = 'rgba(74,58,24,.85)'; ctx.beginPath(); ctx.ellipse(0, 0, e.r * 1.1, e.r * .5, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = '#c8a35a'; ctx.globalAlpha = .5 + .3 * Math.sin(Date.now() / 160); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.ellipse(0, 0, e.r * 1.25, e.r * .62, 0, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; ctx.fillStyle = '#c8a35a'; for (var s0 = 0; s0 < 3; s0++) { ctx.beginPath(); ctx.arc(-8 * Z + s0 * 8 * Z, -2, 1.8, 0, TAU); ctx.fill(); } ctx.restore(); return; }
    if (e.kind === 'queen') { ctx.save(); ctx.globalAlpha = .22; ctx.strokeStyle = C.c2; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(e.x, e.y, CFG.enemies.queen.auraR * Z, 0, TAU); ctx.stroke(); ctx.globalAlpha = .06; ctx.fillStyle = C.c2; ctx.fill(); ctx.restore(); }
    ctx.save(); ctx.translate(e.x, e.y);
    var ang = (e.kind === 'over' || e.kind === 'drone' || e.kind === 'muta') ? 0 : Math.atan2(CY - e.y, CX - e.x);
    ctx.rotate(ang);
    if (e.golden) { ctx.shadowColor = '#ffd75e'; ctx.shadowBlur = 14; }
    if (e.kind === 'zerg') { ctx.fillStyle = C.c1; ctx.beginPath(); ctx.ellipse(0, 0, e.r, e.r * .75, 0, 0, TAU); ctx.fill(); ctx.fillStyle = C.c2; ctx.beginPath(); ctx.ellipse(-2, 0, e.r * .7, e.r * .5, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = C.c3; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(e.r * .6, -e.r * .4); ctx.lineTo(e.r * 1.2, -e.r * .7); ctx.moveTo(e.r * .6, e.r * .4); ctx.lineTo(e.r * 1.2, e.r * .7); ctx.stroke(); ctx.fillStyle = C.c3; ctx.beginPath(); ctx.arc(e.r * .35, -3, 2, 0, TAU); ctx.arc(e.r * .35, 3, 2, 0, TAU); ctx.fill(); }
    else if (e.kind === 'bane') { var pu = 1 + Math.sin(e.ph * 2) * .12; ctx.fillStyle = C.c1; ctx.beginPath(); ctx.arc(0, 0, e.r * pu, 0, TAU); ctx.fill(); ctx.fillStyle = C.c2; ctx.beginPath(); ctx.arc(0, 0, e.r * .55 * pu, 0, TAU); ctx.fill(); ctx.strokeStyle = C.c3; ctx.lineWidth = 2; for (var s2 = 0; s2 < 6; s2++) { var a2 = s2 * 1.047; ctx.beginPath(); ctx.moveTo(Math.cos(a2) * e.r * .8, Math.sin(a2) * e.r * .8); ctx.lineTo(Math.cos(a2) * e.r * 1.15, Math.sin(a2) * e.r * 1.15); ctx.stroke(); } }
    else if (e.kind === 'roach') { ctx.fillStyle = C.c1; ctx.beginPath(); ctx.ellipse(0, 0, e.r, e.r * .7, 0, 0, TAU); ctx.fill(); ctx.fillStyle = C.c2; ctx.beginPath(); ctx.ellipse(-3, 0, e.r * .75, e.r * .5, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = '#4a5a2a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(-4, 0, e.r * .5, -1.2, 1.2); ctx.stroke(); ctx.fillStyle = C.c3; ctx.beginPath(); ctx.arc(e.r * .5, -4, 2.4, 0, TAU); ctx.arc(e.r * .5, 4, 2.4, 0, TAU); ctx.fill(); }
    else if (e.kind === 'hydra') { ctx.fillStyle = C.c1; ctx.beginPath(); ctx.ellipse(0, 0, e.r * 1.15, e.r * .6, 0, 0, TAU); ctx.fill(); ctx.fillStyle = C.c2; ctx.beginPath(); ctx.ellipse(e.r * .3, 0, e.r * .6, e.r * .42, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = C.c3; ctx.lineWidth = 2; for (var sp = 0; sp < 4; sp++) { var sx = -e.r * .8 + sp * e.r * .45; ctx.beginPath(); ctx.moveTo(sx, -e.r * .4); ctx.lineTo(sx + e.r * .2, -e.r * .95); ctx.stroke(); } ctx.fillStyle = C.c3; ctx.beginPath(); ctx.arc(e.r * .7, -2, 2, 0, TAU); ctx.arc(e.r * .7, 2, 2, 0, TAU); ctx.fill(); }
    else if (e.kind === 'queen') { ctx.fillStyle = C.c1; ctx.beginPath(); ctx.ellipse(0, 0, e.r, e.r * .8, 0, 0, TAU); ctx.fill(); ctx.fillStyle = C.c2; ctx.beginPath(); ctx.ellipse(-3, -2, e.r * .62, e.r * .5, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = C.c2; ctx.lineWidth = 2.5; for (var cr = 0; cr < 3; cr++) { var ca = -1.2 + cr * .6; ctx.beginPath(); ctx.moveTo(Math.cos(ca) * e.r * .6, Math.sin(ca) * e.r * .6 - e.r * .3); ctx.lineTo(Math.cos(ca) * e.r * 1.1, Math.sin(ca) * e.r * 1.1 - e.r * .6); ctx.stroke(); } ctx.fillStyle = C.c3; ctx.beginPath(); ctx.arc(e.r * .4, -3, 2.4, 0, TAU); ctx.arc(e.r * .4, 3, 2.4, 0, TAU); ctx.fill(); }
    else if (e.kind === 'clinger') { ctx.fillStyle = C.c1; ctx.beginPath(); ctx.ellipse(0, 0, e.r, e.r * .72, 0, 0, TAU); ctx.fill(); ctx.fillStyle = C.c2; ctx.beginPath(); ctx.ellipse(-1, -1, e.r * .6, e.r * .45, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = C.c2; ctx.lineWidth = 1.6; for (var lg = 0; lg < 4; lg++) { var la2 = -1 + lg * .7; ctx.beginPath(); ctx.moveTo(Math.cos(la2) * e.r * .7, Math.sin(la2) * e.r * .6); ctx.lineTo(Math.cos(la2) * e.r * 1.4, Math.sin(la2) * e.r * 1.1); ctx.stroke(); } ctx.fillStyle = C.c3; ctx.beginPath(); ctx.arc(e.r * .4, -2, 1.8, 0, TAU); ctx.arc(e.r * .4, 2, 1.8, 0, TAU); ctx.fill(); }
    else if (e.kind === 'lurker') { ctx.fillStyle = C.c1; ctx.beginPath(); ctx.ellipse(0, 0, e.r * 1.1, e.r * .68, 0, 0, TAU); ctx.fill(); ctx.fillStyle = C.c2; ctx.beginPath(); ctx.ellipse(-2, 0, e.r * .7, e.r * .46, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = C.c3; ctx.lineWidth = 2.2; for (var lk = 0; lk < 5; lk++) { var la3 = -1.1 + lk * .55; ctx.beginPath(); ctx.moveTo(Math.cos(la3) * e.r * .5, Math.sin(la3) * e.r * .5); ctx.lineTo(Math.cos(la3) * e.r * 1.35, Math.sin(la3) * e.r * 1.35); ctx.stroke(); } ctx.fillStyle = '#ff4d61'; ctx.beginPath(); ctx.arc(e.r * .55, -3, 2.2, 0, TAU); ctx.arc(e.r * .55, 3, 2.2, 0, TAU); ctx.fill(); }
    else if (e.kind === 'drone') { ctx.fillStyle = C.c1; ctx.beginPath(); for (var d6 = 0; d6 < 6; d6++) { var da = d6 * 1.0472; ctx[d6 ? 'lineTo' : 'moveTo'](Math.cos(da) * e.r, Math.sin(da) * e.r); } ctx.closePath(); ctx.fill(); ctx.strokeStyle = C.c3; ctx.lineWidth = 1.5; ctx.stroke(); ctx.fillStyle = C.c2; ctx.beginPath(); ctx.arc(0, 0, e.r * .4, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(67,200,255,.5)'; ctx.lineWidth = 1.2; for (var rt = 0; rt < 4; rt++) { var ra = rt * 1.5708 + e.ph; ctx.beginPath(); ctx.arc(Math.cos(ra) * e.r * .9, Math.sin(ra) * e.r * .9, e.r * .45, 0, TAU); ctx.stroke(); } }
    else if (e.kind === 'muta') { ctx.fillStyle = C.c1; ctx.beginPath(); ctx.ellipse(0, 0, e.r * .9, e.r * .6, 0, 0, TAU); ctx.fill(); ctx.fillStyle = C.c2; ctx.beginPath(); ctx.ellipse(-2, 0, e.r * .55, e.r * .4, 0, 0, TAU); ctx.fill(); var wf = Math.sin(e.ph * 3) * .3; ctx.strokeStyle = C.c3; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-2, -e.r * .3); ctx.quadraticCurveTo(-e.r * 1.2, -e.r * (1 + wf), -e.r * 1.7, -e.r * .4); ctx.moveTo(-2, e.r * .3); ctx.quadraticCurveTo(-e.r * 1.2, e.r * (1 + wf), -e.r * 1.7, e.r * .4); ctx.moveTo(e.r * .4, 0); ctx.quadraticCurveTo(e.r * 1.3, -e.r * .6 * (1 + wf), e.r * 1.8, 0); ctx.stroke(); ctx.fillStyle = C.c3; ctx.beginPath(); ctx.arc(e.r * .45, -2, 1.8, 0, TAU); ctx.arc(e.r * .45, 2, 1.8, 0, TAU); ctx.fill(); }
    else { ctx.fillStyle = e.golden ? '#6a4a10' : C.c1; ctx.beginPath(); ctx.ellipse(0, 0, e.r, e.r * .8, 0, 0, TAU); ctx.fill(); ctx.fillStyle = e.golden ? '#ffd75e' : C.c2; ctx.beginPath(); ctx.ellipse(-3, -3, e.r * .6, e.r * .45, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = e.golden ? '#ffe9a0' : C.c3; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-6, e.r * .7); ctx.quadraticCurveTo(-10, e.r * 1.2, -14, e.r * 1.1); ctx.moveTo(4, e.r * .7); ctx.quadraticCurveTo(2, e.r * 1.3, -2, e.r * 1.2); ctx.stroke(); }
    ctx.restore();
    if (e.elite) { ctx.save(); ctx.globalAlpha = .55 + .25 * Math.sin(Date.now() / 120); ctx.strokeStyle = '#ff4d61'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 5, 0, TAU); ctx.stroke(); ctx.strokeStyle = '#ffd75e'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 8, 0, TAU); ctx.stroke(); ctx.restore(); }
    if (e.golden) { ctx.save(); ctx.globalAlpha = .8; ctx.strokeStyle = '#ffd75e'; ctx.lineWidth = 1.6; ctx.setLineDash([4, 5]); ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 8 + Math.sin(Date.now() / 130) * 2, 0, TAU); ctx.stroke(); ctx.setLineDash([]); ctx.font = '700 10px "JetBrains Mono",monospace'; ctx.textAlign = 'center'; ctx.fillStyle = '#ffd75e'; ctx.fillText('ТАП', e.x, e.y - e.r - 12); ctx.restore(); }
    if (e.slow > 0) { ctx.save(); ctx.globalAlpha = .5; ctx.strokeStyle = '#7fe9ff'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 6, 0, TAU); ctx.stroke(); ctx.restore(); }
    if (e.buffed) { ctx.save(); ctx.globalAlpha = .8; ctx.strokeStyle = CFG.enemies.queen.c2; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 4, 0, TAU); ctx.stroke(); ctx.restore(); }
    if (e.buff) drawBuffMark(e);
    if (e.flash > 0) { ctx.save(); ctx.globalAlpha = e.flash / .12 * .8; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 3, 0, TAU); ctx.fill(); ctx.restore(); }
    if (e.maxHp > 1 || perkL('scan')) { var pips = Math.min(Math.max(1, e.maxHp), 8), per = Math.max(1, e.maxHp) / pips; for (var h = 0; h < pips; h++) { ctx.fillStyle = (h + 1) * per <= e.hp ? '#9bec3a' : 'rgba(147,163,196,.3)'; ctx.beginPath(); ctx.arc(e.x - (pips - 1) * 4 + h * 8, e.y - e.r - 7, 2.6, 0, TAU); ctx.fill(); } }
  }
  function drawShot(s) { var col = s.kind === 'arc' ? '#ff9e3d' : s.kind === 'orb' ? '#b06bff' : s.kind === 'spike' ? '#c8a35a' : '#9bec3a'; ctx.strokeStyle = col; ctx.globalAlpha = .5; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(s.px, s.py); ctx.lineTo(s.x, s.y); ctx.stroke(); ctx.globalAlpha = 1; var g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.r + 4); g.addColorStop(0, '#fff'); g.addColorStop(.45, col); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(s.x, s.y, s.r + 4, 0, TAU); ctx.fill(); if (s.kind === 'spike') { ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(Math.atan2(s.vy, s.vx)); ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(7, 0); ctx.lineTo(-4, -3); ctx.lineTo(-4, 3); ctx.closePath(); ctx.fill(); ctx.restore(); } }
  function drawMine(m) { ctx.save(); ctx.translate(m.x, m.y); ctx.rotate(m.ph * .5); ctx.fillStyle = m.flash > 0 ? '#fff' : '#4a2a10'; ctx.beginPath(); ctx.arc(0, 0, m.r, 0, TAU); ctx.fill(); ctx.strokeStyle = '#ff9e3d'; ctx.lineWidth = 1.8; for (var i = 0; i < 6; i++) { var a = i * 1.047; ctx.beginPath(); ctx.moveTo(Math.cos(a) * m.r, Math.sin(a) * m.r); ctx.lineTo(Math.cos(a) * (m.r + 5), Math.sin(a) * (m.r + 5)); ctx.stroke(); } ctx.fillStyle = '#ff4d61'; ctx.globalAlpha = .6 + .4 * Math.sin(m.ph * 2); ctx.beginPath(); ctx.arc(0, 0, m.r * .4, 0, TAU); ctx.fill(); ctx.restore(); }
  function drawEgg(e) { var pr = e.t / e.dur; ctx.save(); ctx.translate(e.x, e.y); var pu = 1 + Math.sin(e.ph * 2) * .06; ctx.fillStyle = e.flash > 0 ? '#fff' : '#2f4a18'; ctx.beginPath(); ctx.ellipse(0, 0, e.r * pu, e.r * 1.15 * pu, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#9bec3a'; ctx.globalAlpha = .55 + .35 * pr; ctx.beginPath(); ctx.ellipse(0, 1, e.r * .55, e.r * .75, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; ctx.strokeStyle = '#ff4d61'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, e.r + 5, -Math.PI / 2, -Math.PI / 2 + TAU * pr); ctx.stroke(); ctx.restore(); var w = 22, x = e.x - w / 2, y = e.y - e.r - 10; ctx.fillStyle = 'rgba(8,13,24,.85)'; ctx.fillRect(x, y, w, 3); ctx.fillStyle = '#9bec3a'; ctx.fillRect(x, y, w * (e.hp / e.maxHp), 3); }
  function drawBeamCharge(b) { var pr = b.beam.t / b.beam.dur; ctx.save(); ctx.strokeStyle = 'rgba(255,158,61,' + (.25 + .45 * pr) + ')'; ctx.lineWidth = 2 + 5 * pr; ctx.setLineDash([9, 7]); ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(CX, CY); ctx.stroke(); ctx.setLineDash([]); ctx.restore(); }
  function drawBeam(bm) { var a = bm.life / bm.max; ctx.save(); ctx.globalAlpha = a; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3 + 9 * a; ctx.beginPath(); ctx.moveTo(bm.x1, bm.y1); ctx.lineTo(bm.x2, bm.y2); ctx.stroke(); ctx.strokeStyle = bm.col; ctx.lineWidth = 12 * a; ctx.globalAlpha = a * .5; ctx.beginPath(); ctx.moveTo(bm.x1, bm.y1); ctx.lineTo(bm.x2, bm.y2); ctx.stroke(); ctx.restore(); }
  function drawBossPointer(b) { if (b.dying) return; if (b.x >= -b.r && b.x <= W + b.r && b.y >= -b.r && b.y <= H + b.r) return; var ang = Math.atan2(b.y - CY, b.x - CX), m = 22; var px = clamp(b.x, m, W - m), py = clamp(b.y, m, H - m); ctx.save(); ctx.translate(px, py); ctx.rotate(ang); ctx.globalAlpha = .55 + .3 * Math.sin(Date.now() / 140); ctx.fillStyle = b.color; ctx.beginPath(); ctx.moveTo(13, 0); ctx.lineTo(-8, -9); ctx.lineTo(-4, 0); ctx.lineTo(-8, 9); ctx.closePath(); ctx.fill(); ctx.restore(); }
  function drawGuards(b, col) { for (var i = 0; i < b.guards.length; i++) { var g = b.guards[i], gf = g.hp / g.maxHp; ctx.save(); ctx.translate(g.x, g.y); ctx.rotate(g.angle + Math.PI / 2); ctx.beginPath(); for (var k = 0; k < 6; k++) { var a3 = k * 1.0472; ctx[k ? 'lineTo' : 'moveTo'](Math.cos(a3) * g.r, Math.sin(a3) * g.r); } ctx.closePath(); ctx.fillStyle = g.flash > 0 ? '#fff' : 'rgba(127,233,255,' + (.3 + .45 * gf).toFixed(2) + ')'; ctx.fill(); ctx.strokeStyle = 'rgba(233,239,252,.65)'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.fillStyle = '#0b3a4a'; ctx.beginPath(); ctx.arc(0, 0, g.r * .35, 0, TAU); ctx.fill(); ctx.restore(); var gw = 18, gx = g.x - gw / 2, gy = g.y - g.r - 7; ctx.fillStyle = 'rgba(8,13,24,.85)'; ctx.fillRect(gx, gy, gw, 3); ctx.fillStyle = col; ctx.fillRect(gx, gy, gw * gf, 3); } }
  function drawCrystals(b) { for (var i = 0; i < b.crystals.length; i++) { var c = b.crystals[i], cf = c.hp / c.maxHp; ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.angle); ctx.beginPath(); ctx.moveTo(0, -c.r); ctx.lineTo(c.r * .7, 0); ctx.lineTo(0, c.r); ctx.lineTo(-c.r * .7, 0); ctx.closePath(); ctx.fillStyle = c.flash > 0 ? '#fff' : 'rgba(176,107,255,' + (.32 + .45 * cf).toFixed(2) + ')'; ctx.fill(); ctx.strokeStyle = 'rgba(233,239,252,.6)'; ctx.lineWidth = 1.4; ctx.stroke(); ctx.restore(); var cw = 18, cx2 = c.x - cw / 2, cy2 = c.y - c.r - 7; ctx.fillStyle = 'rgba(8,13,24,.85)'; ctx.fillRect(cx2, cy2, cw, 3); ctx.fillStyle = '#b06bff'; ctx.fillRect(cx2, cy2, cw * cf, 3); } }
  function drawBoss(b) {
    var i;
    var fade = b.dying ? clamp(b.deathT / CFG.boss.deathDur, 0, 1) : 1;
    var scale = b.dying ? 1 + (1 - fade) * 0.22 : 1;
    if (b.gc && b.guards.length && !b.dying) { ctx.save(); ctx.strokeStyle = 'rgba(127,233,255,.16)'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 6]); ctx.beginPath(); ctx.arc(b.x, b.y, guardOrbitR(b), 0, TAU); ctx.stroke(); ctx.setLineDash([]); ctx.restore(); }
    if (b.crystals.length && !b.dying) { ctx.save(); ctx.strokeStyle = 'rgba(176,107,255,.16)'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 6]); ctx.beginPath(); ctx.arc(b.x, b.y, crystalOrbitR(b), 0, TAU); ctx.stroke(); ctx.setLineDash([]); ctx.restore(); }
    var phaseCol = b.type === 'omega' ? (b.p === 1 ? '#7fe9ff' : b.p === 2 ? '#ff9e3d' : '#b06bff') : null;
    ctx.save(); ctx.translate(b.x, b.y); ctx.scale(scale, scale); ctx.globalAlpha = fade;
    if ((b.type === 'prism' || (b.type === 'omega' && b.p === 3)) && b.phaseT > 0) ctx.globalAlpha = fade * .38;
    var pu = 1 + Math.sin(b.ph) * .06;
    if (b.type === 'cruiser' || (b.type === 'omega' && b.p === 2)) { ctx.rotate(Math.atan2(CY - b.y, CX - b.x)); ctx.fillStyle = b.p2 || b.p === 2 ? '#5a2a08' : '#3a2410'; ctx.beginPath(); ctx.moveTo(b.r * 1.3, 0); ctx.lineTo(b.r * .5, -b.r * .62); ctx.lineTo(-b.r * 1.1, -b.r * .5); ctx.lineTo(-b.r * 1.3, 0); ctx.lineTo(-b.r * 1.1, b.r * .5); ctx.lineTo(b.r * .5, b.r * .62); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#ff9e3d'; ctx.lineWidth = 2; ctx.stroke(); if (bossArmored(b)) { ctx.strokeStyle = 'rgba(255,158,61,.5)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, b.r * 1.15, 0, TAU); ctx.stroke(); } ctx.fillStyle = b.beam ? '#fff' : '#ffd75e'; ctx.beginPath(); ctx.arc(b.r * .55, 0, b.beam ? b.r * .34 * (1 + .2 * Math.sin(b.ph * 6)) : b.r * .2, 0, TAU); ctx.fill(); if (b.beam) { ctx.strokeStyle = '#ff4d61'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(b.r * .55, 0, b.r * .5, -Math.PI / 2, -Math.PI / 2 + TAU * (b.beam.t / b.beam.dur)); ctx.stroke(); } }
    else if (b.type === 'brood') { ctx.fillStyle = b.p2 ? '#2f5a12' : '#26400f'; ctx.beginPath(); ctx.ellipse(0, 0, b.r * 1.15 * pu, b.r * .95 * pu, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#9bec3a'; ctx.globalAlpha = fade * .8; for (i = 0; i < 5; i++) { var sa = i * 1.2566 + b.ph * .2; ctx.beginPath(); ctx.ellipse(Math.cos(sa) * b.r * .55, Math.sin(sa) * b.r * .45, b.r * .22, b.r * .17, sa, 0, TAU); ctx.fill(); } ctx.globalAlpha = fade; ctx.strokeStyle = '#6a8a3a'; ctx.lineWidth = 3; for (i = 0; i < 6; i++) { var ta = i * 1.047 + .3; ctx.beginPath(); ctx.moveTo(Math.cos(ta) * b.r * .9, Math.sin(ta) * b.r * .8); ctx.quadraticCurveTo(Math.cos(ta) * b.r * 1.5, Math.sin(ta) * b.r * 1.4, Math.cos(ta) * b.r * 1.7, Math.sin(ta) * b.r * 1.6); ctx.stroke(); } ctx.fillStyle = G.eggs.length ? '#ff4d61' : '#ffd75e'; ctx.beginPath(); ctx.arc(0, 0, b.r * .26 * pu, 0, TAU); ctx.fill(); }
    else { var bodyCol = phaseCol || (b.p2 ? '#40104a' : '#2a1040'); var glowCol = phaseCol || (b.p2 ? '#ff6bff' : '#b06bff'); if (b.type === 'prism' || b.type === 'omega') { ctx.rotate(b.ph * .3); ctx.fillStyle = bodyCol; ctx.beginPath(); ctx.moveTo(0, -b.r * 1.15); ctx.lineTo(b.r * .85, 0); ctx.lineTo(0, b.r * 1.15); ctx.lineTo(-b.r * .85, 0); ctx.closePath(); ctx.fill(); ctx.strokeStyle = glowCol; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = '#ff6bff'; ctx.globalAlpha = fade * .75; ctx.beginPath(); ctx.moveTo(0, -b.r * .5); ctx.lineTo(b.r * .36, 0); ctx.lineTo(0, b.r * .5); ctx.lineTo(-b.r * .36, 0); ctx.closePath(); ctx.fill(); ctx.globalAlpha = fade; } else { ctx.fillStyle = bodyCol; ctx.beginPath(); ctx.ellipse(0, 0, b.r * pu, b.r * .8 * pu, 0, 0, TAU); ctx.fill(); ctx.fillStyle = glowCol; ctx.beginPath(); ctx.ellipse(-4, -4, b.r * .6, b.r * .45, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = '#5a2a9a'; ctx.lineWidth = 3; for (i = 0; i < 4; i++) { var a = i * 1.57 + .6; ctx.beginPath(); ctx.moveTo(Math.cos(a) * b.r * .7, Math.sin(a) * b.r * .7); ctx.quadraticCurveTo(Math.cos(a) * b.r * 1.5, Math.sin(a) * b.r * 1.5 + 6, Math.cos(a) * b.r * 1.8, Math.sin(a) * b.r * 1.8); ctx.stroke(); } ctx.fillStyle = '#ff4d61'; ctx.beginPath(); ctx.arc(b.r * .25, -4, 3.4, 0, TAU); ctx.arc(b.r * .25, 6, 3.4, 0, TAU); ctx.fill(); if (b.weak > 0) { var wp = .6 + .4 * Math.abs(Math.sin(Date.now() / 100)); ctx.fillStyle = 'rgba(127,233,255,' + wp + ')'; ctx.beginPath(); ctx.arc(0, 0, b.r * .42, 0, TAU); ctx.fill(); ctx.strokeStyle = '#7fe9ff'; ctx.lineWidth = 2.5; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.arc(0, 0, b.r * .8, Date.now() / 300, Date.now() / 300 + TAU); ctx.stroke(); ctx.setLineDash([]); ctx.strokeStyle = '#ffd75e'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, b.r * .8, -Math.PI / 2, -Math.PI / 2 + TAU * (b.weak / (b.tier >= 3 ? 1.6 : b.cfg.weakDur))); ctx.stroke(); } else { ctx.fillStyle = b.p2 ? '#ff4d61' : '#9bec3a'; ctx.beginPath(); ctx.arc(0, 0, b.r * .28 * pu, 0, TAU); ctx.fill(); } } }
    if (b.stunT > 0) { ctx.strokeStyle = '#ffd75e'; ctx.lineWidth = 2; ctx.setLineDash([3, 4]); ctx.beginPath(); ctx.arc(0, 0, b.r + 10, Date.now() / 200, Date.now() / 200 + TAU); ctx.stroke(); ctx.setLineDash([]); }
    if (b.flash > 0 && !b.dying) { ctx.globalAlpha = fade * (b.flash / .12) * .8; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, b.r + 4, 0, TAU); ctx.fill(); ctx.globalAlpha = fade; }
    ctx.restore();
    if (!b.dying) { if (b.guards.length) drawGuards(b, b.type === 'omega' ? '#ffd75e' : '#7fe9ff'); if (b.crystals.length) drawCrystals(b); }
    if (b.dying) { ctx.save(); ctx.font = '700 12px "JetBrains Mono",monospace'; ctx.textAlign = 'center'; ctx.fillStyle = '#ffd75e'; ctx.globalAlpha = .6 + .4 * Math.sin(Date.now() / 90); ctx.fillText('ДЕТОНАЦИЯ…', b.x, b.y - b.r - 22); ctx.restore(); return; }
    if (b.type === 'omega') { ctx.save(); ctx.font = '700 10px "JetBrains Mono",monospace'; ctx.textAlign = 'center'; ctx.fillStyle = phaseCol || '#ffd75e'; ctx.fillText('ФАЗА ' + b.p + '/3', b.x, b.y - b.r - 26); ctx.restore(); }
    if (b.type === 'warden' && b.weak > 0) { ctx.save(); ctx.font = '700 11px "JetBrains Mono",monospace'; ctx.textAlign = 'center'; ctx.fillStyle = '#7fe9ff'; ctx.fillText('ТАПАЙ ЯДРО', b.x, b.y + b.r + 18); ctx.restore(); }
    if (b.type === 'prism' && b.phaseT > 0) { ctx.save(); ctx.font = '700 11px "JetBrains Mono",monospace'; ctx.textAlign = 'center'; ctx.fillStyle = '#b06bff'; ctx.fillText('НЕУЯЗВИМА', b.x, b.y + b.r + 20); ctx.restore(); }
    if (b.type === 'cruiser' && b.beam) { ctx.save(); ctx.font = '700 11px "JetBrains Mono",monospace'; ctx.textAlign = 'center'; ctx.fillStyle = '#ff9e3d'; ctx.fillText('ТАПАЙ ЯДРО — ПРЕРВИ ЛУЧ', b.x, b.y + b.r + 22); ctx.restore(); }
    if (b.type === 'cruiser' && b.exposeT > 0) { ctx.save(); ctx.font = '700 11px "JetBrains Mono",monospace'; ctx.textAlign = 'center'; ctx.fillStyle = '#ffd75e'; ctx.fillText('ЯДРО ОТКРЫТО — ТАП', b.x, b.y + b.r + 22); ctx.restore(); }
    if (b.type === 'brood' && G.eggs.length) { ctx.save(); ctx.font = '700 11px "JetBrains Mono",monospace'; ctx.textAlign = 'center'; ctx.fillStyle = '#9bec3a'; ctx.fillText('БРОНЯ ОТ КЛАДОК: ' + G.eggs.length, b.x, b.y + b.r + 22); ctx.restore(); }
    if (bossArmored(b)) { ctx.save(); ctx.font = '700 10px "JetBrains Mono",monospace'; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,158,61,.85)'; ctx.fillText('БРОНЯ −' + (b.tier >= 2 ? 2 : 1) + ' · ДРОНЫ ' + countDrones(), b.x, b.y + b.r + 34); ctx.restore(); }
  }
  var CCOL = CFG.crates.colors;
  function drawCrate(c) { var col = CCOL[c.kind] || '#ffd75e'; ctx.save(); ctx.globalAlpha = .3; ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(c.px, c.py); ctx.lineTo(c.x, c.y); ctx.stroke(); ctx.restore(); ctx.save(); ctx.translate(c.x, c.y); ctx.scale(Z, Z); var blink = c.ttl < 2.5 ? (.4 + Math.abs(Math.sin(c.ph * 3)) * .6) : 1; ctx.globalAlpha = blink; var halo = 24 + Math.sin(c.ph * 1.5) * 3; ctx.strokeStyle = col; ctx.lineWidth = 1.6; ctx.setLineDash([5, 5]); ctx.save(); ctx.rotate(c.ph * .4); ctx.beginPath(); ctx.arc(0, 0, halo, 0, TAU); ctx.stroke(); ctx.restore(); ctx.setLineDash([]); ctx.fillStyle = '#131c31'; ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.beginPath(); ctx.rect(-13, -13, 26, 26); ctx.fill(); ctx.stroke(); ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 2.2; ctx.beginPath(); if (c.kind === 'stim') { ctx.moveTo(2, -8); ctx.lineTo(-4, 1); ctx.lineTo(1, 1); ctx.lineTo(-2, 8); ctx.lineTo(5, -2); ctx.lineTo(0, -2); ctx.closePath(); } else if (c.kind === 'repair') { ctx.moveTo(0, -8); ctx.lineTo(0, 8); ctx.moveTo(-8, 0); ctx.lineTo(8, 0); } else if (c.kind === 'strike') { ctx.arc(0, 0, 7, 0, TAU); ctx.moveTo(-10, 0); ctx.lineTo(10, 0); ctx.moveTo(0, -10); ctx.lineTo(0, 10); } else if (c.kind === 'buckshot') { ctx.moveTo(-1, 7); ctx.lineTo(-7, -6); ctx.moveTo(-1, 7); ctx.lineTo(-1, -7); ctx.moveTo(-1, 7); ctx.lineTo(5, -6); } else if (c.kind === 'mjolnir') { ctx.moveTo(0, -9); ctx.lineTo(3, -3); ctx.lineTo(3, 3); ctx.lineTo(-3, 3); ctx.lineTo(-3, -3); ctx.closePath(); ctx.moveTo(-7, 8); ctx.lineTo(-4, 5); ctx.moveTo(7, 8); ctx.lineTo(4, 5); ctx.moveTo(0, 9); ctx.lineTo(0, 5); } else if (c.kind === 'squall') { ctx.moveTo(-3, -7); ctx.lineTo(-3, 7); ctx.moveTo(0, -7); ctx.lineTo(0, 7); ctx.moveTo(3, -7); ctx.lineTo(3, 7); } else if (c.kind === 'cyclone') { for (var i = 0; i < 6; i++) { var a = i * 1.047; ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * 8, Math.sin(a) * 8); } ctx.moveTo(4, 0); ctx.arc(0, 0, 4, 0, TAU); } else if (c.kind === 'stasis') { for (var j = 0; j < 3; j++) { var aj = j * 1.047; ctx.moveTo(-Math.cos(aj) * 8, -Math.sin(aj) * 8); ctx.lineTo(Math.cos(aj) * 8, Math.sin(aj) * 8); } } else if (c.kind === 'emp') { ctx.arc(0, 0, 3, 0, TAU); ctx.moveTo(-8, 0); ctx.arc(0, 0, 8, Math.PI, Math.PI * 1.6); ctx.moveTo(8, 0); ctx.arc(0, 0, 8, 0, Math.PI * .6); } else { ctx.moveTo(0, -8); ctx.lineTo(2.4, -2.4); ctx.lineTo(8, 0); ctx.lineTo(2.4, 2.4); ctx.lineTo(0, 8); ctx.lineTo(-2.4, 2.4); ctx.lineTo(-8, 0); ctx.lineTo(-2.4, -2.4); ctx.closePath(); } ctx.stroke(); ctx.globalAlpha = .8 * blink; ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 18, -Math.PI / 2, -Math.PI / 2 + TAU * (c.ttl / (CFG.crates.ttl + 2 * perkL('magnet')))); ctx.stroke(); if (c.age < 2.2) { ctx.globalAlpha = .9; ctx.font = '700 9px "JetBrains Mono",monospace'; ctx.textAlign = 'center'; ctx.fillStyle = col; ctx.fillText('ТАП', 0, 30); } ctx.restore(); ctx.globalAlpha = 1; }

  /* ---------- loop ---------- */
  var last = 0;
  function loop(ts) { requestAnimationFrame(loop); var dt = Math.min(.05, (ts - last) / 1000 || 0); last = ts; if (state === 'play') { if (G.hitstop > 0) G.hitstop -= dt; else update(dt); } render(); if (G) { var sc = $('#hud-score'); if (sc) { sc.textContent = G.score; sc.classList.toggle('neg', G.score < 0); } var hf = $('#hp-fill'); if (hf) hf.style.width = (G.hp / G.maxHp * 100) + '%'; } }
  requestAnimationFrame(loop);

  /* ---------- HUD (все апдейтеры защищены от отсутствующих элементов) ---------- */
  var dumpBtn = $('#btn-dump'), wBadge = $('#hud-weapon'), hwName = $('#hw-name'), hwCount = $('#hw-count'), hwFill = $('#hw-bar-fill'), hwCache = '';
  function updateBoostHud() { if (!G || !wBadge || !hwName || !hwCount || !hwFill) return; var w = G.boost, key, col, name, count, frac; if (!w) { key = 'gauss'; name = 'GAUSS'; count = '∞'; frac = 1; col = '#93a3c4'; } else { var B = CFG.boosts[w]; key = w + ':' + G.boostAmmo; name = B.short; count = G.boostAmmo + '/' + B.ammo; frac = G.boostAmmo / B.ammo; col = B.color; } wBadge.style.display = 'inline-flex'; if (hwCache === key) return; hwCache = key; hwName.textContent = name; hwCount.textContent = count; hwFill.style.width = (frac * 100) + '%'; wBadge.style.color = col; wBadge.style.borderColor = col; hwFill.style.background = col; if (dumpBtn) { dumpBtn.disabled = !w; dumpBtn.style.borderColor = w ? col : ''; dumpBtn.style.color = w ? col : ''; } }
  function dumpBoost() { if (state !== 'play' || !G || !G.boost) return; var B = CFG.boosts[G.boost], left = G.boostAmmo; G.boost = null; G.boostAmmo = 0; floater(CX, CY - BR - 24, 'СБРОС · ' + left + ' ЗАРЯДОВ', B.color); burst(CX, CY - BR, '#93a3c4', 9, 80); sfx.dump(); buzz(15); updateBoostHud(); }
  if (dumpBtn) dumpBtn.addEventListener('click', dumpBoost);
  function updateBuffHud() { if (!G) return; var s = $('#hud-stasis'), h = $('#hud-harvest'); if (s) { if (G.buffs.stasis > 0) { s.textContent = 'СТАЗИС ' + Math.ceil(G.buffs.stasis); s.classList.add('on'); } else s.classList.remove('on'); } if (h) { if (G.buffs.harvest > 0) { h.textContent = 'ЖАТВА ×2 ' + Math.ceil(G.buffs.harvest); h.classList.add('on'); } else h.classList.remove('on'); } }
  var comboCache = '';
  function updateComboHud() { if (!G) return; var el = $('#hud-combo'), fill = $('#combo-fill'), label = $('#combo-label'); if (!el || !fill || !label) return; var m = comboMul(), fev = feverOn(), key = G.combo + ':' + m + ':' + fev; if (key !== comboCache) { comboCache = key; fill.style.width = Math.min(100, G.combo / feverAt() * 100) + '%'; label.textContent = '×' + m + (fev ? ' 🔥' : ''); el.classList.toggle('fever', fev); } var chain = $('#hud-chain'); if (chain) { if (G.chain.n > 0) { chain.textContent = 'ЦЕПЬ ' + G.chain.n + '/' + CFG.crates.chainGoal; chain.classList.add('on'); } else chain.classList.remove('on'); } }
  var msCache = '';
  function updateMilestoneHud() { if (!G) return; var wrap = $('#hud-milestone'), fill = $('#ms-fill'), lab = $('#ms-label'); if (!wrap || !fill || !lab) return; var cur = milestoneThreshold(G.milestone), next = milestoneThreshold(G.milestone + 1); var prog = clamp((G.score - cur) / (next - cur), 0, 1); var key = Math.round(prog * 40) + ':' + G.pendingChoices; if (key === msCache) return; msCache = key; fill.style.width = (prog * 100) + '%'; lab.textContent = G.pendingChoices > 0 ? ('★' + G.pendingChoices) : ('→' + next); wrap.classList.toggle('ready', G.pendingChoices > 0); }
  var bbCache = '';
  function updateBossBar(force) {
    var bar = $('#bossbar'), b = G.boss;
    if (!bar) return;
    if (!b) { if (bbCache !== 'off') { bar.classList.add('hidden'); bbCache = 'off'; } return; }
    bar.classList.remove('hidden');
    var sub = '';
    if (b.dying) sub = 'ДЕТОНАЦИЯ…';
    else if (b.type === 'omega') sub = 'ФАЗА ' + b.p + '/3' + (b.superTel > 0 ? ' · ⚠ СУПЕРПРИЁМ' : '') + (bossArmored(b) ? ' · БРОНЯ' : '') + ' · дроны ' + countDrones();
    else if (b.type === 'warden') sub = 'стражи ' + b.guards.length + (b.weak > 0 ? ' · ЯДРО ОТКРЫТО' : '') + (b.tier > 1 ? ' · ТИР ' + b.tier : '');
    else if (b.type === 'brood') sub = 'кладки ' + G.eggs.length + (G.eggs.length ? ' · БРОНЯ' : ' · УЯЗВИМА') + (b.tier > 1 ? ' · ТИР ' + b.tier : '');
    else if (b.type === 'cruiser') sub = (b.beam ? 'ЗАРЯД ЛУЧА ' + Math.round(100 * b.beam.t / b.beam.dur) + '%' : b.exposeT > 0 ? 'ЯДРО ОТКРЫТО' : 'БРОНЯ −' + (b.tier >= 2 ? 2 : 1)) + ' · мины ' + G.mines.length + ' · дроны ' + countDrones();
    else sub = 'кристаллы ' + b.crystals.length + (b.phaseT > 0 ? ' · ФАЗА' : b.stunT > 0 ? ' · ОГЛУШЕНА' : ' · УЯЗВИМА') + (b.tier > 1 ? ' · ТИР ' + b.tier : '');
    var key = b.name + b.level + b.p + (b.dying ? 'D' : Math.round(b.hp)) + sub;
    if (!force && key === bbCache) return;
    bbCache = key;
    bar.style.setProperty('--bb', b.color);
    var elIcon = $('#bb-icon'), elName = $('#bb-name'), elTitle = $('#bb-title'), elPhase = $('#bb-phase'), elLvl = $('#bb-lvl'), elFill = $('#bb-fill'), elSub = $('#bb-sub');
    if (elIcon) elIcon.textContent = b.cfg.icon;
    if (elName) elName.textContent = b.name;
    if (elTitle) elTitle.textContent = b.epithet;
    if (elPhase) { if (b.dying) { elPhase.textContent = 'СМЕРТЬ'; elPhase.classList.add('p2'); } else if (b.type === 'omega') { elPhase.textContent = 'ФАЗА ' + b.p + '/3'; elPhase.classList.toggle('p2', b.p >= 2); } else { elPhase.textContent = b.p2 ? 'ФАЗА 2' : 'ФАЗА 1'; elPhase.classList.toggle('p2', b.p2); } }
    if (elLvl) elLvl.textContent = 'УР.' + b.level + '/' + CFG.boss.victoryLevel;
    if (elFill) elFill.style.width = Math.max(0, 100 * (b.dying ? 0 : b.hp / b.maxHp)) + '%';
    if (elSub) elSub.textContent = b.cfg.short + ' · ' + sub;
    if (force) { var pz = (b.type === 'omega' ? (CFG.boss.omegaP2 * 100) : (CFG.boss.phase2At * 100)) + '%'; var zone = $('#bb-zone'), mark = $('#bb-mark'); if (zone) zone.style.width = pz; if (mark) mark.style.left = pz; }
  }
  var shieldBtn = $('#btn-shield');
  function updateShieldBtn() { if (!G || !shieldBtn) return; if (G.shieldT > 0) { shieldBtn.disabled = false; shieldBtn.classList.add('active'); shieldBtn.classList.remove('ready'); shieldBtn.textContent = '⛨' + Math.ceil(G.shieldT); } else if (G.shieldReady) { shieldBtn.disabled = false; shieldBtn.classList.add('ready'); shieldBtn.classList.remove('active'); shieldBtn.textContent = '⛨'; } else { shieldBtn.disabled = true; shieldBtn.classList.remove('ready', 'active'); shieldBtn.textContent = '⛨'; } }
  if (shieldBtn) shieldBtn.addEventListener('click', function () { if (state !== 'play' || G.phase !== 'combat' || !G || !G.shieldReady || G.shieldT > 0) return; G.shieldReady = false; G.shieldT = CFG.bunker.shieldTime + 1.5 * perkL('shieldcap'); sfx.power(); buzz(20); floater(CX, CY - BR - 14, 'ЩИТ!', '#43c8ff'); addScore(CFG.score.shieldUse, CX, CY - BR - 34, CFG.score.shieldUse + ' ЩИТ'); updateShieldBtn(); });

  /* ---------- ui ---------- */
  function show(sel) { ['#ov-start', '#ov-pause', '#ov-over', '#ov-bonus'].forEach(function (s) { var el = $(s); if (el) el.classList.toggle('hidden', s !== sel); }); }
  function hideAll() { ['#ov-start', '#ov-pause', '#ov-over', '#ov-bonus'].forEach(function (s) { var el = $(s); if (el) el.classList.add('hidden'); }); }
  function start() {
    unlockAudio(); clearPointers();
    if (BM) { BM.start(); BM.setIntensity(1); }
    syncMusicBtn();
    G = fresh(); resetCreep(G); resize(); updateShieldBtn();
    hwCache = ''; comboCache = ''; bbCache = ''; msCache = '';
    updateBoostHud(); updateBuffHud(); updateComboHud(); updateMilestoneHud(); updateBossBar(true);
    var bar = $('#hpbar'); if (bar) bar.classList.remove('low');
    var hf = $('#hp-fill'); if (hf) hf.style.width = '100%';
    state = 'play'; hideAll(); startWave(1);
  }
  function pause() { if (state !== 'play' || G.phase === 'inter') return; clearPointers(); state = 'pause'; show('#ov-pause'); if (BM) BM.setDuck(true); }
  function resume() { if (state !== 'pause') return; unlockAudio(); state = 'play'; hideAll(); if (BM) BM.setDuck(false); }
  $('#btn-start').addEventListener('click', start);
  $('#btn-again').addEventListener('click', start);
  $('#btn-restart-p').addEventListener('click', start);
  $('#btn-restart-b').addEventListener('click', start);
  $('#btn-resume').addEventListener('click', resume);
  $('#btn-pause').addEventListener('click', function () { state === 'play' ? pause() : resume(); });
  $('#btn-mute').addEventListener('click', function () { muted = !muted; try { localStorage.setItem(CFG.storage.muteKey, muted ? '1' : '0'); } catch (e) {} $('#btn-mute').textContent = muted ? '🔇' : '🔊'; if (master) master.gain.value = muted ? 0 : CFG.audio.master; });
  document.addEventListener('keydown', function (e) {
    if (e.target && e.target.tagName === 'INPUT') return;
    if (e.code === 'KeyP') { state === 'play' ? pause() : resume(); }
    else if (e.code === 'KeyM') $('#btn-mute').click();
    else if (e.code === 'KeyR' && state === 'over') start();
    else if (e.code === 'KeyS' && state === 'play' && shieldBtn) shieldBtn.click();
    else if (e.code === 'KeyQ' && state === 'play') dumpBoost();
    else if (e.code === 'KeyU' && BM) { BM.toggle(); syncMusicBtn(); }
  });
  document.addEventListener('visibilitychange', function () { if (document.hidden && state === 'play' && G && G.phase === 'combat') pause(); });
  window.addEventListener('orientationchange', function () { setTimeout(function () { resize(); if (state === 'play' && G && G.phase === 'combat') { pause(); toast('Пауза: телефон повернут'); } }, 280); });

  /* ---------- end of run ---------- */
  var QUOTES = [
    '«Держались дольше, чем снабжение обещало. Уже легенда.» — штаб Мар-Сары',
    '«Рой съел бункер, но подавился дисциплиной.» — сержант Дейвис',
    '«Периметр пал. Кофе — нет.» — журнал поста 13',
    '«Клещи пили стену, а он пил их тапами. Уважаю.» — неизвестный наводчик',
    '«Запиши в рапорт: стрелял метко, тапал ещё метче.» — лейтенант Хоук'
  ];
  var WIN_QUOTES = [
    '«Десять боссов, тридцать волн. Сектор чист. Смена закрыта.» — штаб Мар-Сары',
    '«Страж, матка, крейсер, призма и сама Омега — все легли.» — сержант Дейвис',
    '«Рой отступил за орбиту. Записываю в журнал сектора.» — лейтенант Хоук'
  ];
  function finishRun(win) {
    if (BM) { BM.setIntensity(0); BM.setDuck(false); }
    state = 'over'; clearPointers(); G.victory = !!win;
    var rec = G.score > LB.best();
    var recEl = $('#ov-record'); if (recEl) recEl.style.display = rec ? '' : 'none';
    var kick = $('#ov-kick'), title = $('#ov-title');
    if (win) { if (kick) kick.textContent = 'ОМЕГА уничтожена на волне 30 · сектор очищен'; if (title) { title.textContent = 'ПОБЕДА'; title.className = 'ov-title win'; } $('#st-quote').textContent = pick(WIN_QUOTES); sfx.win(); buzz([80, 40, 80, 40, 120]); G.flash = 1; G.shake = 10; for (var i = 0; i < 6; i++) burst(CX + (Math.random() * 2 - 1) * W * .3, CY + (Math.random() * 2 - 1) * H * .3, ['#ffd75e', '#9bec3a', '#43c8ff'][i % 3], 18, 170); }
    else { if (kick) kick.textContent = 'Связь с постом потеряна'; if (title) { title.textContent = 'Бункер пал'; title.className = 'ov-title red'; } $('#st-quote').textContent = pick(QUOTES); sfx.over(); buzz([90, 50, 90]); }
    $('#st-score').textContent = G.score; $('#st-kills').textContent = G.kills;
    $('#st-wave').textContent = G.bossWave ? (G.wave + '·БОСС') : G.wave;
    $('#st-boss').textContent = G.bossesKilled + '/' + CFG.boss.victoryLevel;
    var mm = Math.floor(G.t / 60), ss = Math.floor(G.t % 60); $('#st-time').textContent = mm + ':' + (ss < 10 ? '0' : '') + ss;
    var nameInput = $('#player-name'), saveBtn = $('#btn-save');
    if (nameInput && saveBtn) { nameInput.disabled = false; saveBtn.disabled = false; saveBtn.textContent = '💾 Сохранить'; try { nameInput.value = localStorage.getItem(CFG.storage.nameKey) || ''; } catch (e) {} nameInput.maxLength = CFG.storage.nameMax; }
    show('#ov-over'); setTimeout(function () { if (nameInput) nameInput.focus(); }, 60);
  }
  function gameOver() { finishRun(false); }
  function victory() { G.enemies.length = 0; G.eshots.length = 0; G.latched.length = 0; G.pending.length = 0; G.eggs.length = 0; G.mines.length = 0; G.beams.length = 0; G.pendingChoices = 0; updateBossBar(true); finishRun(true); }
  function saveScore() {
    if (state !== 'over' || !G) return;
    var nameInput = $('#player-name'), saveBtn = $('#btn-save');
    if (!nameInput || !saveBtn) return;
    var name = (nameInput.value || '').trim().slice(0, CFG.storage.nameMax) || 'АНОНИМ';
    try { localStorage.setItem(CFG.storage.nameKey, name); } catch (e) {}
    nameInput.disabled = true; saveBtn.disabled = true; saveBtn.textContent = ' Отправка…';
    var run = { name: name, score: G.score, wave: G.wave, victory: G.victory, bosses: G.bossesKilled, duration: Math.round(G.t) };
    var done = function (info) {
      $('#hud-best').textContent = LB.best();
      if (info && info.ok) { saveBtn.textContent = '✓ В журнале'; toast('Место в секторе: #' + info.rank + ' из ' + info.totalPlayers); }
      else if (info && info.error === 'queued') { saveBtn.textContent = '✓ В очереди'; toast('Нет связи с орбитой: уйдёт автоматически'); }
      else if (info && info.error === 'disabled') { saveBtn.textContent = '✓ Локально'; toast('Онлайн-журнал не настроен: записано локально'); }
      else { saveBtn.textContent = '✓ Локально'; toast('Результат записан в этот браузер'); }
      sfx.power();
    };
    if (LB.recordRun) LB.recordRun(run).then(done);
    else { LB.add(run); LB.render($('#board-list')); done(null); }
  }
  $('#btn-save').addEventListener('click', saveScore);
  $('#player-name').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); saveScore(); } });

  /* ---------- fullscreen ---------- */
  var fsBtn = $('#btn-fs');
  function nativeCap() { return !!(frame.requestFullscreen || frame.webkitRequestFullscreen); }
  function inNative() { return !!(document.fullscreenElement || document.webkitFullscreenElement); }
  function inFake() { return document.body.classList.contains('fake-fs'); }
  function setFsIcon() { var on = inNative() || inFake(); if (fsBtn) fsBtn.textContent = on ? '✖' : '⛶'; }
  function fakeOn() { document.body.classList.add('fake-fs'); setTimeout(function () { resize(); setFsIcon(); }, 80); }
  function fakeOff() { document.body.classList.remove('fake-fs'); setTimeout(function () { resize(); setFsIcon(); }, 80); }
  function enterFS() { if (nativeCap()) { var p = frame.requestFullscreen ? frame.requestFullscreen() : frame.webkitRequestFullscreen(); if (p && p.catch) p.catch(function () { fakeOn(); }); } else fakeOn(); try { if (screen.orientation && screen.orientation.lock) { var q = screen.orientation.lock('landscape'); if (q && q.catch) q.catch(function () {}); } } catch (e) {} }
  function exitFS() { if (inNative()) { if (document.exitFullscreen) document.exitFullscreen(); else if (document.webkitExitFullscreen) document.webkitExitFullscreen(); } if (inFake()) fakeOff(); }
  if (fsBtn) fsBtn.addEventListener('click', function () { unlockAudio(); if (inNative() || inFake()) exitFS(); else enterFS(); });
  ['fullscreenchange', 'webkitfullscreenchange'].forEach(function (ev) { document.addEventListener(ev, function () { setTimeout(function () { resize(); setFsIcon(); }, 80); }); });
  setFsIcon();

  /* ---------- input ---------- */
  function ptrPos(e) { var r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  cv.addEventListener('pointerdown', function (e) { if (state !== 'play' || G.phase !== 'combat') return; e.preventDefault(); unlockAudio(); var p = ptrPos(e); if (handleTap(p.x, p.y)) return; pointers[e.pointerId] = { x: p.x, y: p.y, cd: rateFor(G.boost) }; fireAt(p.x, p.y); try { cv.setPointerCapture(e.pointerId); } catch (err) {} });
  cv.addEventListener('pointermove', function (e) { var p = pointers[e.pointerId]; if (!p) return; var c = ptrPos(e); p.x = c.x; p.y = c.y; });
  function endPtr(e) { delete pointers[e.pointerId]; }
  cv.addEventListener('pointerup', endPtr);
  cv.addEventListener('pointercancel', endPtr);
  cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  stage.addEventListener('dblclick', function (e) { e.preventDefault(); });
  stage.addEventListener('gesturestart', function (e) { e.preventDefault(); });

  /* ---------- starfield ---------- */
  var sc = $('#stars'), sx = sc.getContext('2d'), st = [], SW = 0, SH = 0, raf = null, run = true;
  var rm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function ssz() { var d = Math.min(window.devicePixelRatio || 1, 1.5); SW = innerWidth; SH = innerHeight; sc.width = SW * d; sc.height = SH * d; sc.style.width = SW + 'px'; sc.style.height = SH + 'px'; sx.setTransform(d, 0, 0, d, 0, 0); }
  function smk() { st = []; var n = Math.min(COARSE ? CFG.canvas.coarseStarCap : CFG.canvas.starCap, Math.floor(SW * SH / 11000)); for (var i = 0; i < n; i++) { var r = Math.random(); st.push({ x: Math.random() * SW, y: Math.random() * SH, r: r < .85 ? Math.random() * 1.1 + .3 : Math.random() * 1.6 + .8, s: Math.random() * .05 + .012, p: Math.random() * TAU, c: r < .75 ? '233,239,252' : (r < .88 ? '255,158,61' : '176,107,255') }); } }
  function sdr(t) { sx.clearRect(0, 0, SW, SH); for (var i = 0; i < st.length; i++) { var s = st[i]; var a = .3 + .4 * Math.abs(Math.sin(s.p + t * .0006)); sx.beginPath(); sx.arc(s.x, s.y, s.r, 0, TAU); sx.fillStyle = 'rgba(' + s.c + ',' + a.toFixed(2) + ')'; sx.fill(); s.y -= s.s; if (s.y < -3) { s.y = SH + 3; s.x = Math.random() * SW; } } }
  function slp(t) { sdr(t); if (run && !rm) raf = requestAnimationFrame(slp); }
  ssz(); smk(); if (rm) sdr(0); else raf = requestAnimationFrame(slp);
  addEventListener('resize', function () { ssz(); smk(); if (rm) sdr(0); });
  document.addEventListener('visibilitychange', function () { if (rm) return; if (document.hidden) { run = false; cancelAnimationFrame(raf); } else { run = true; raf = requestAnimationFrame(slp); } });

  resize();
})();