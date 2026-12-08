(function () {
  'use strict';
  var CFG = window.BUNKER_CONFIG, LB = window.BunkerLeaderboard;
  var $ = function (s) { return document.querySelector(s); };
  var cv = $('#cv'), ctx = cv.getContext('2d'), stage = $('#stage'), frame = $('#frame');
  var W = 0, H = 0, CX = 0, CY = 0, DPR = 1, BR = 34;
  var COARSE = window.matchMedia && window.matchMedia('(pointer:coarse)').matches;
  var state = 'menu', G = null, pointers = {};
  var muted = false; try { muted = localStorage.getItem(CFG.storage.muteKey) === '1'; } catch (e) {}
  $('#btn-mute').textContent = muted ? '🔇' : '🔊';
  $('#hud-best').textContent = LB.best();
  LB.render($('#board-list'));
  var toastT = null;
  function toast(m) { var t = $('#toast'); t.textContent = m; t.style.transform = 'translate(-50%,0)'; clearTimeout(toastT); toastT = setTimeout(function () { t.style.transform = 'translate(-50%,90px)'; }, 2400); }
  function angDiff(a, b) { var d = a - b; while (d > Math.PI) d -= 6.2832; while (d < -Math.PI) d += 6.2832; return Math.abs(d); }

  /* ---------- audio ---------- */
  var AC = null, master = null;
  function audio() { if (AC) return AC; try { AC = new (window.AudioContext || window.webkitAudioContext)(); master = AC.createGain(); master.gain.value = muted ? 0 : CFG.audio.master; master.connect(AC.destination); } catch (e) {} return AC; }
  function unlockAudio() { var a = audio(); if (a && a.state === 'suspended') a.resume().catch(function () {}); }
  function tone(f0, f1, dur, type, vol) { var a = audio(); if (!a || muted) return; var o = a.createOscillator(), g = a.createGain(); o.type = type || 'square'; o.frequency.setValueAtTime(f0, a.currentTime); o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), a.currentTime + dur); g.gain.setValueAtTime(vol || .15, a.currentTime); g.gain.exponentialRampToValueAtTime(.001, a.currentTime + dur); o.connect(g); g.connect(master); o.start(); o.stop(a.currentTime + dur + .02); }
  function noise(dur, vol, fc) { var a = audio(); if (!a || muted) return; var n = a.createBufferSource(), b = a.createBuffer(1, a.sampleRate * dur, a.sampleRate), d = b.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length); n.buffer = b; var f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = fc || 900; var g = a.createGain(); g.gain.value = vol || .2; n.connect(f); f.connect(g); g.connect(master); n.start(); }
  var sfx = {
    shoot: function () { tone(300, 90, .07, 'square', .08); noise(.04, .06, 2600); },
    rocket: function () { tone(600, 140, .16, 'square', .1); noise(.22, .22, 900); },
    flame: function () { noise(.14, .14, 700); tone(150, 70, .12, 'sawtooth', .07); },
    hit: function () { tone(500, 260, .05, 'square', .07); },
    miss: function () { tone(150, 110, .05, 'triangle', .05); },
    kill: function () { noise(.12, .18, 1200); tone(220, 60, .12, 'sawtooth', .1); },
    hurt: function () { tone(120, 50, .3, 'sawtooth', .22); noise(.25, .2, 500); },
    power: function () { tone(660, 660, .08, 'square', .12); setTimeout(function () { tone(990, 990, .1, 'square', .12); }, 90); },
    strike: function () { noise(.5, .3, 700); tone(90, 30, .5, 'sawtooth', .25); },
    guardHit: function () { tone(880, 520, .06, 'square', .08); },
    guardBreak: function () { tone(1100, 260, .2, 'sawtooth', .14); noise(.22, .2, 2600); },
    guardSpawn: function () { tone(420, 860, .12, 'triangle', .09); },
    shieldDown: function () { tone(900, 180, .3, 'sawtooth', .18); noise(.35, .26, 2200); },
    bshot: function () { tone(220, 80, .15, 'sawtooth', .1); },
    wave: function () { tone(440, 880, .14, 'triangle', .1); },
    clear: function () { tone(523, 523, .1, 'triangle', .12); setTimeout(function () { tone(659, 659, .1, 'triangle', .12); }, 110); setTimeout(function () { tone(784, 784, .16, 'triangle', .12); }, 220); },
    dump: function () { tone(420, 120, .12, 'square', .1); noise(.09, .12, 1600); },
    empty: function () { tone(260, 90, .16, 'triangle', .11); noise(.06, .08, 1200); },
    penalty: function () { tone(200, 130, .1, 'triangle', .07); },
    win: function () { [523, 659, 784, 1046].forEach(function (f, i) { setTimeout(function () { tone(f, f, .22, 'triangle', .16); }, i * 150); }); setTimeout(function () { noise(.5, .2, 1800); }, 620); },
    over: function () { tone(330, 330, .16, 'triangle', .15); setTimeout(function () { tone(262, 262, .16, 'triangle', .15); }, 170); setTimeout(function () { tone(196, 196, .3, 'triangle', .15); }, 340); }
  };
  function buzz(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {} }

  /* ---------- helpers ---------- */
  function perkL(id) { return G.perks[id] || 0; }
  function waveCount(w) { return CFG.waves.baseCount + w * CFG.waves.perWave; }
  function spawnInterval(w) { return Math.max(CFG.waves.intervalMin, CFG.waves.intervalBase - w * CFG.waves.intervalPerWave); }
  function hpBonus() { return Math.floor((G.wave - 1) / CFG.waves.hpStepEvery) * CFG.waves.hpStep; }
  function bossLevel() { return Math.max(1, Math.round(G.wave / CFG.waves.bossEvery)); }
  function mult() { return Math.min(2.2, 1 + G.wave * 0.06 + (G.bossWave ? 0.15 : 0)); }
  function clearPointers() { pointers = {}; }
  function fresh() {
    return { t: 0, score: 0, kills: 0, hp: CFG.bunker.hp, maxHp: CFG.bunker.maxHp, wave: 1, bossWave: false, phase: 'combat',
      toSpawn: waveCount(1), spawnT: .9, stim: 0, flash: 0, shake: 0, aim: -Math.PI / 2,
      weapon: 'normal', weaponAmmo: 0, shieldReady: true, shieldT: 0, regenT: 0,
      boss: null, bossesKilled: 0, victory: false, choices: [],
      enemies: [], bullets: [], eshots: [], flames: [], crates: [], parts: [], floats: [], rings: [], creep: [],
      cT: 7, oT: 10, over: false, perks: {} };
  }
  function resetCreep(g) { g.creep = []; for (var i = 0; i < 9; i++) g.creep.push({ x: Math.random() * W, y: Math.random() * H, r: 30 + Math.random() * 70, a: .05 + Math.random() * .06 }); }
  function resize() {
    var r = cv.getBoundingClientRect(); if (r.width < 10) return;
    DPR = Math.min(window.devicePixelRatio || 1, COARSE ? CFG.canvas.coarseDprCap : CFG.canvas.dprCap);
    W = r.width; H = r.height; cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0); CX = W / 2; CY = H / 2;
    BR = Math.round(Math.max(CFG.bunker.radiusMin, Math.min(CFG.bunker.radiusMax, Math.min(W, H) * CFG.bunker.radiusFactor)));
    if (G) resetCreep(G);
  }
  window.addEventListener('resize', resize);
  function burst(x, y, col, n, spd) {
    if (G.parts.length > CFG.fx.particleCap) return;
    n = Math.round(n * (COARSE ? CFG.fx.coarseParticleMul : 1));
    for (var i = 0; i < n; i++) { var a = Math.random() * 6.283, v = (spd || 90) * (.4 + Math.random() * .8); G.parts.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: .5 + Math.random() * .3, max: .8, col: col, r: 1.5 + Math.random() * 2.5 }); }
  }
  function floater(x, y, txt, col, big) { G.floats.push({ x: x, y: y, txt: txt, col: col, life: big ? 1.4 : .9, max: big ? 1.4 : .9, big: !!big }); }
  function addScore(d, x, y, label, col) {
    G.score += d;
    if (label) floater(x, y, label, col || (d < 0 ? '#ff4d61' : '#ffd75e'));
    if (d < 0) sfx.penalty();
  }

  /* ---------- spawns ---------- */
  function makeEnemy(kind, x, y) {
    var d = CFG.enemies[kind], bonus = hpBonus(), hp = d.hp + bonus;
    return { kind: kind, x: x, y: y, ph: Math.random() * 6.28, flash: 0, buffed: false, r: d.r, hp: hp, maxHp: hp,
      spd: d.spd, dmg: d.dmg, pts: d.pts, fireT: (d.fireInt || 0) * Math.random(), stopRange: d.stopRange || 0,
      fireInt: d.fireInt || 0, shotSpd: d.shotSpd || 0, shotDmg: d.shotDmg || 0, shotR: d.shotR || 0 };
  }
  function unlockedKinds() { var u = CFG.waves.unlocks, out = []; for (var k in u) { if (k !== 'over' && G.wave >= u[k]) out.push(k); } return out; }
  function spawnEnemyForWave() {
    var kinds = unlockedKinds(); if (!kinds.length) kinds = ['zerg'];
    var kind = kinds[Math.floor(Math.random() * kinds.length)];
    var a = Math.random() * 6.283, rad = Math.max(W, H) * .62 + 40;
    G.enemies.push(makeEnemy(kind, CX + Math.cos(a) * rad, CY + Math.sin(a) * rad));
  }
  function spawnOverlord() {
    var fromLeft = Math.random() < .5, y = 40 + Math.random() * (H - 80), e = makeEnemy('over', fromLeft ? -40 : W + 40, y);
    e.baseY = y; e.vx = (fromLeft ? 1 : -1) * CFG.enemies.over.spd; e.spd = 0;
    G.enemies.push(e);
  }
  function spawnCrate() {
    var k = CFG.crates.pool[Math.floor(Math.random() * CFG.crates.pool.length)];
    for (var t = 0; t < 12; t++) {
      var m = CFG.crates.margin, x = m + Math.random() * (W - 2 * m), y = m + Math.random() * (H - 2 * m);
      if (Math.hypot(x - CX, y - CY) < BR + CFG.crates.avoidBunker) continue;
      if (G.boss && Math.hypot(x - G.boss.x, y - G.boss.y) < G.boss.r + CFG.boss.guardOrbitGap + CFG.boss.guardR + CFG.crates.avoidBoss) continue;
      G.crates.push({ kind: k, x: x, y: y, ttl: CFG.waves.crateTtl, ph: Math.random() * 6.28 });
      return;
    }
  }
  function spawnEnemyShot(x, y, spd, dmg, r) {
    var a = Math.atan2(CY - y, CX - x);
    G.eshots.push({ arc: false, x: x, y: y, px: x, py: y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, r: r, dmg: dmg });
    sfx.bshot();
  }
  /* дуговой снаряд босса: квадратичная кривая Безье от босса к бункеру */
  function spawnArcShot(x, y, off, dur, dmg, r) {
    var tx = CX, ty = CY;
    var mx = (x + tx) / 2, my = (y + ty) / 2;
    var dx = tx - x, dy = ty - y, dist = Math.hypot(dx, dy) || 1;
    var px = -dy / dist, py = dx / dist;
    G.eshots.push({ arc: true, x: x, y: y, px: x, py: y, x0: x, y0: y,
      cx: mx + px * off * dist, cy: my + py * off * dist, tx: tx, ty: ty,
      t: 0, dur: dur, r: r, dmg: dmg, vx: 0, vy: 0 });
  }
  function spawnBossVolley(b) {
    var B = CFG.boss, n = b.p2 ? B.arcShotsP2 : B.arcShots, dur = b.p2 ? B.shotDurP2 : B.shotDur;
    for (var k = 0; k < n; k++) {
      var off = (k - (n - 1) / 2) * B.arcOffset;
      spawnArcShot(b.x, b.y, off, dur, B.shotDmg, B.shotR);
    }
    sfx.bshot();
  }
  function destroyEnemyShot(i) {
    var s = G.eshots[i]; G.eshots.splice(i, 1);
    addScore(CFG.score.enemyShot, s.x, s.y - 10, '+' + CFG.score.enemyShot, '#43c8ff');
    burst(s.x, s.y, '#9bec3a', 8, 90); sfx.hit();
  }

  /* ---------- boss: стражи щита ---------- */
  function makeGuard(a) {
    var B = CFG.boss;
    return { angle: a, hp: B.guardHp, maxHp: B.guardHp, r: B.guardR, flash: 0, x: 0, y: 0 };
  }
  function guardOrbitR(b) { return b.r + CFG.boss.guardOrbitGap; }
  function placeGuard(b, g) {
    var R = guardOrbitR(b);
    g.x = b.x + Math.cos(g.angle) * R;
    g.y = b.y + Math.sin(g.angle) * R;
  }
  function spawnBoss() {
    var idx = bossLevel(), B = CFG.boss;
    var hp = B.hpBase + B.hpPer * (idx - 1);
    var m = B.cornerMargin;
    var corners = [[m, m], [W - m, m], [W - m, H - m], [m, H - m]];
    var c = corners[Math.floor(Math.random() * corners.length)];
    var dx = c[0] - CX, dy = c[1] - CY;
    var startR = Math.hypot(dx, dy), startA = Math.atan2(dy, dx);
    var b = { level: idx, startAngle: startA, totalAngle: 0, angle: startA,
      startRadius: startR, radius: startR, x: c[0], y: c[1],
      hp: hp, maxHp: hp, r: B.r, flash: 0, fireT: 2.2, minionT: 3, guardT: B.guardInt,
      contactT: B.contactInt, atContact: false, p2: false, ph: 0, guards: [], shieldDown: false };
    for (var i = 0; i < B.guardStart; i++) {
      var g = makeGuard(i * (6.2832 / B.guardStart));
      placeGuard(b, g); b.guards.push(g);
    }
    G.boss = b;
    floater(CX, CY - 70, 'БОСС УР. ' + idx, '#ff4d61', true);
    floater(CX, CY + BR + 34, 'СБЕЙ СТРАЖЕЙ ИЛИ ЦЕЛЬСЯ В ПРОМЕЖУТКИ', '#7fe9ff');
    sfx.strike(); buzz(60); G.shake = Math.max(G.shake, 8);
  }
  function updateBoss(dt) {
    var b = G.boss; if (!b) return; var B = CFG.boss;
    b.ph += dt * 4; if (b.flash > 0) b.flash -= dt;
    if (!b.p2 && b.hp <= b.maxHp * B.phase2At) {
      b.p2 = true;
      floater(b.x, b.y - guardOrbitR(b) - 20, 'ФАЗА 2', '#ff4d61', true);
      G.rings.push({ x: b.x, y: b.y, r: 12, life: .5, max: .5, col: '#ff4d61' });
      sfx.strike(); buzz(50); G.shake = Math.max(G.shake, 10);
    }
    /* спираль: каждый полный круг радиус уменьшается на lapShrink */
    b.totalAngle += (b.p2 ? B.orbitSpeedP2 : B.orbitSpeed) * dt;
    b.angle = b.startAngle + b.totalAngle;
    var shrink = B.lapShrink * (b.p2 ? B.lapShrinkP2Mul : 1);
    var minR = Math.max(BR + b.r + B.minRadiusPad, Math.min(W, H) * B.minRadiusFactor);
    b.radius = Math.max(minR, b.startRadius * (1 - (b.totalAngle / 6.2832) * shrink));
    b.x = CX + Math.cos(b.angle) * b.radius;
    b.y = CY + Math.sin(b.angle) * b.radius;
    /* стражи на орбите */
    var gspin = b.p2 ? B.guardSpinP2 : B.guardSpin, i, g;
    for (i = 0; i < b.guards.length; i++) {
      g = b.guards[i];
      g.angle += gspin * dt; if (g.flash > 0) g.flash -= dt;
      placeGuard(b, g);
    }
    /* периодический призыв новых стражей */
    b.guardT -= dt;
    if (b.guardT <= 0) {
      b.guardT = b.p2 ? B.guardIntP2 : B.guardInt;
      if (b.guards.length < B.guardMax) {
        g = makeGuard(Math.random() * 6.2832);
        placeGuard(b, g); b.guards.push(g);
        b.shieldDown = false;
        burst(g.x, g.y, '#7fe9ff', 8, 70); sfx.guardSpawn();
      }
    }
    var d = Math.hypot(CX - b.x, CY - b.y);
    if (d < BR + b.r * .5) { b.atContact = true; b.contactT -= dt; if (b.contactT <= 0) { b.contactT = B.contactInt; damageBunker(B.contactDmg, b.x, b.y); } }
    else b.atContact = false;
    b.fireT -= dt;
    if (b.fireT <= 0) { b.fireT = b.p2 ? B.fireIntP2 : B.fireInt; spawnBossVolley(b); }
    b.minionT -= dt;
    if (b.minionT <= 0) {
      b.minionT = b.p2 ? B.minionIntP2 : B.minionInt;
      var kinds = unlockedKinds(), k = kinds.length ? kinds[Math.floor(Math.random() * kinds.length)] : 'zerg';
      if (k === 'queen' || k === 'hydra') k = Math.random() < .5 ? 'zerg' : 'bane';
      G.enemies.push(makeEnemy(k, b.x + (Math.random() * 44 - 22), b.y + (Math.random() * 44 - 22)));
      burst(b.x, b.y, '#b06bff', 8, 80);
    }
  }
  function damageGuard(b, i, d, hx, hy) {
    var g = b.guards[i]; if (!g) return;
    g.hp -= d; g.flash = .12; sfx.guardHit();
    burst(hx, hy, '#7fe9ff', 5, 70);
    if (g.hp <= 0) {
      b.guards.splice(i, 1);
      addScore(CFG.boss.guardPts, hx, hy - 12, '+' + CFG.boss.guardPts + ' СТРАЖ', '#7fe9ff');
      burst(hx, hy, '#7fe9ff', 16, 130); sfx.guardBreak(); buzz(25);
      if (b.guards.length === 0 && !b.shieldDown) {
        b.shieldDown = true;
        addScore(CFG.boss.shieldDownPts, b.x, b.y - guardOrbitR(b) - 18, 'ЩИТ ПАЛ +' + CFG.boss.shieldDownPts, '#7fe9ff');
        G.rings.push({ x: b.x, y: b.y, r: guardOrbitR(b), life: .5, max: .5, col: '#7fe9ff' });
        sfx.shieldDown(); buzz([30, 20, 30]); G.shake = Math.max(G.shake, 8);
      }
    }
  }
  function damageBoss(d, hx, hy) {
    var b = G.boss; if (!b) return;
    b.hp -= d; b.flash = .12; sfx.hit();
    burst(hx, hy, '#ff6bff', 5, 80);
    if (b.hp <= 0) killBoss();
  }
  function killBoss() {
    var b = G.boss; if (!b) return;
    var lvl = b.level;
    G.boss = null; G.bossesKilled++;
    addScore(CFG.boss.pts, b.x, b.y - 20, '+' + CFG.boss.pts, '#ffd75e');
    G.kills++;
    burst(b.x, b.y, '#b06bff', 26, 160); burst(b.x, b.y, '#ffd75e', 18, 120);
    G.rings.push({ x: b.x, y: b.y, r: 10, life: .5, max: .5, col: '#ff4d61' });
    G.shake = 13; sfx.strike(); buzz([60, 40, 60]);
    G.shieldReady = true;
    if (lvl >= CFG.boss.victoryLevel) { victory(); return; }
    floater(CX, CY - BR - 26, 'ЩИТ ⛨ ВОССТАНОВЛЕН', '#43c8ff');
  }
  /* столкновение снаряда с боссом: сначала стражи, затем корпус */
  function bossHitTest(bo, bl) {
    var outer = guardOrbitR(bo) + CFG.boss.guardR + bl.r + 4;
    if (Math.hypot(bl.x - bo.x, bl.y - bo.y) > outer && Math.hypot(bl.px - bo.x, bl.py - bo.y) > outer) return null;
    var dx = bl.x - bl.px, dy = bl.y - bl.py, len = Math.hypot(dx, dy);
    var steps = Math.max(1, Math.ceil(len / 4));
    for (var s = 0; s <= steps; s++) {
      var t = s / steps, x = bl.px + dx * t, y = bl.py + dy * t;
      for (var i = 0; i < bo.guards.length; i++) {
        var g = bo.guards[i];
        if (Math.hypot(g.x - x, g.y - y) < g.r + bl.r) return { type: 'guard', idx: i, x: x, y: y };
      }
      if (Math.hypot(x - bo.x, y - bo.y) < bo.r + bl.r * .6) return { type: 'body', x: x, y: y };
    }
    return null;
  }

  /* ---------- waves ---------- */
  function startWave(n, isBoss) {
    G.wave = n; G.bossWave = isBoss; G.phase = 'combat';
    if (isBoss) { G.toSpawn = 0; spawnBoss(); } else { G.toSpawn = waveCount(n); G.spawnT = .9; }
    floater(CX, CY - BR - 30, isBoss ? ('ВОЛНА ' + n + ' · БОСС') : ('ВОЛНА ' + n), isBoss ? '#ff4d61' : '#43c8ff', true);
    if (!isBoss && (n - 1) % CFG.waves.hpStepEvery === 0 && n > 1) floater(CX, CY + BR + 34, 'РОЙ ПОКРЕПЧАЛ +' + hpBonus() + ' HP', '#9bec3a');
    $('#hud-wave').textContent = isBoss ? (n + '·БОСС') : n;
    $('#hud-wave-wrap').classList.toggle('boss', isBoss);
    sfx.wave();
  }
  function groundAlive() { for (var i = 0; i < G.enemies.length; i++) if (G.enemies[i].kind !== 'over') return true; return false; }
  function openBonus() {
    G.phase = 'inter'; clearPointers();
    $('#bonus-kick').textContent = 'Босс уровня ' + G.bossesKilled + ' уничтожен';
    var avail = CFG.perks.filter(function (b) { return perkL(b.id) < b.max; });
    for (var i = avail.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = avail[i]; avail[i] = avail[j]; avail[j] = t; }
    var ch = avail.slice(0, 3);
    while (ch.length < 3) { var hull = CFG.perks[0]; if (ch.indexOf(hull) < 0) ch.push(hull); else ch.push(CFG.perks[1]); }
    G.choices = ch;
    var html = '';
    ch.forEach(function (b) {
      var lv = perkL(b.id);
      html += '<button class="bonus" data-bonus="' + b.id + '"><span class="bi">' + b.icon + '</span><span class="bn">' + b.name + '</span><i class="b-sep"></i><span class="bd">' + b.desc + '</span>' + (lv ? '<span class="bl">уровень ' + lv + ' → ' + (lv + 1) + '</span>' : '') + '</button>';
    });
    $('#bonus-grid').innerHTML = html;
    show('#ov-bonus'); sfx.clear();
  }
  $('#bonus-grid').addEventListener('click', function (e) {
    var b = e.target.closest('.bonus'); if (!b) return;
    var id = b.getAttribute('data-bonus');
    G.perks[id] = perkL(id) + 1;
    if (id === 'hull') { G.maxHp += 2; G.hp = Math.min(G.maxHp, G.hp + 2); $('#hpbar').classList.toggle('low', G.hp <= 4); }
    hideAll(); startWave(G.wave + 1, false);
  });

  /* ---------- weapons ---------- */
  var WNAME = { flame: 'ОГНЕМЁТ', rocket: 'РАКЕТНИЦА', mg3: 'ТРОЙНОЙ ПУЛЕМЁТ' };
  var WCOL = { flame: '#ff5533', rocket: '#ffd75e', mg3: '#43c8ff' };
  function rateFor(w) { var base = w === 'flame' ? CFG.weapons.flame.rate : w === 'rocket' ? CFG.weapons.rocket.rate : w === 'mg3' ? CFG.weapons.mg3.rate : CFG.weapons.normal.rate; return base * Math.pow(.85, perkL('rate')); }
  function bulletStats(kind) {
    var base = CFG.weapons.normal.dmg + perkL('dmg'); if (G.stim > 0) base *= 2;
    var spdMul = 1 + .25 * perkL('spd'), rMul = 1 + .4 * perkL('big');
    if (kind === 'rocket') { var R = CFG.weapons.rocket; return { dmg: base + R.dmgBonus, spd: R.spd * spdMul, r: R.r * rMul, life: R.life, splashR: R.splash, splashDmg: base + R.dmgBonus, pierce: 0, hom: perkL('homing') * .8, col: '#ff9e3d', rocket: true }; }
    var N = CFG.weapons.normal;
    return { dmg: base, spd: N.spd * spdMul, r: N.r * rMul, life: N.life, splashR: perkL('splash') ? 28 + 8 * perkL('splash') : 0, splashDmg: 1, pierce: perkL('pierce'), hom: perkL('homing') * 1.1, col: kind === 'mg3' ? '#43c8ff' : '#ffd75e', rocket: false };
  }
  function spawnBullet(ang, st) {
    var md = BR * .95, x = CX + Math.cos(ang) * md, y = CY + Math.sin(ang) * md;
    G.bullets.push({ x: x, y: y, px: x, py: y, vx: Math.cos(ang) * st.spd, vy: Math.sin(ang) * st.spd, spd: st.spd,
      dmg: st.dmg, r: st.r, life: st.life, splashR: st.splashR, splashDmg: st.splashDmg, pierce: st.pierce, hom: st.hom,
      col: st.col, rocket: st.rocket, touched: false });
  }
  function inSector(x, y, r, ang, range, half) {
    var dx = x - CX, dy = y - CY, d = Math.hypot(dx, dy);
    if (d > range + r) return false;
    return angDiff(Math.atan2(dy, dx), ang) <= half + Math.atan2(r, Math.max(d, 1));
  }
  function flameSector(ang) {
    var F = CFG.weapons.flame, dmg = (F.dmg + perkL('dmg')) * (G.stim > 0 ? 2 : 1), touched = false;
    G.flames.push({ ang: ang, life: F.life, max: F.life, range: F.range, half: F.halfAngle });
    var i;
    for (i = G.enemies.length - 1; i >= 0; i--) { var e = G.enemies[i]; if (inSector(e.x, e.y, e.r, ang, F.range, F.halfAngle)) { damage(e, dmg, e.x, e.y); touched = true; } }
    for (i = G.eshots.length - 1; i >= 0; i--) { var s = G.eshots[i]; if (inSector(s.x, s.y, s.r, ang, F.range, F.halfAngle)) { destroyEnemyShot(i); touched = true; } }
    for (i = G.crates.length - 1; i >= 0; i--) { var c = G.crates[i]; if (inSector(c.x, c.y, 20, ang, F.range, F.halfAngle)) { activate(c); G.crates.splice(i, 1); touched = true; } }
    var b = G.boss;
    if (b && Math.hypot(b.x - CX, b.y - CY) <= F.range + guardOrbitR(b) + CFG.boss.guardR) {
      for (i = b.guards.length - 1; i >= 0; i--) { var g = b.guards[i]; if (inSector(g.x, g.y, g.r, ang, F.range, F.halfAngle)) { damageGuard(b, i, dmg, g.x, g.y); touched = true; } }
      if (inSector(b.x, b.y, b.r, ang, F.range, F.halfAngle)) { damageBoss(dmg, b.x, b.y); touched = true; }
    }
    for (i = 0; i < 6; i++) { var a = ang + (Math.random() * 2 - 1) * F.halfAngle, d = Math.random() * F.range; burst(CX + Math.cos(a) * d, CY + Math.sin(a) * d, '#ff7a30', 2, 60); }
    sfx.flame();
    if (!touched) addScore(CFG.score.miss, CX + Math.cos(ang) * F.range * .6, CY + Math.sin(ang) * F.range * .6, CFG.score.miss + ' МИМО');
  }
  function fireAt(x, y) {
    if (state !== 'play' || G.phase !== 'combat') return;
    var ang = Math.atan2(y - CY, x - CX); G.aim = ang;
    var w = G.weapon;
    if (w === 'flame') { flameSector(ang); G.weaponAmmo--; }
    else if (w === 'rocket') { spawnBullet(ang, bulletStats('rocket')); G.weaponAmmo--; sfx.rocket(); }
    else if (w === 'mg3') { var M = CFG.weapons.mg3; for (var k = 0; k < M.count; k++) spawnBullet(ang + (k - (M.count - 1) / 2) * M.spread, bulletStats('mg3')); G.weaponAmmo--; sfx.shoot(); }
    else { spawnBullet(ang, bulletStats('n')); sfx.shoot(); }
    if (w !== 'normal' && G.weaponAmmo <= 0) { var col = WCOL[w]; G.weapon = 'normal'; G.weaponAmmo = 0; floater(CX, CY - BR - 24, 'БОЕЗАПАС ПУСТ', col); sfx.empty(); buzz(12); }
    burst(CX + Math.cos(ang) * BR, CY + Math.sin(ang) * BR, '#ffd75e', 3, 60);
    updateWeaponHud();
  }
  function splashEnemies(b, x, y, skip) {
    if (!b.splashR) return;
    for (var i = G.enemies.length - 1; i >= 0; i--) { var e = G.enemies[i]; if (e === skip) continue; if (Math.hypot(e.x - x, e.y - y) <= b.splashR + e.r) damage(e, b.splashDmg, x, y); }
  }
  function splashBoss(b, x, y, hitBody) {
    var bo = G.boss; if (!bo || !b.splashR) return false;
    var touched = false;
    for (var i = bo.guards.length - 1; i >= 0; i--) {
      var g = bo.guards[i];
      if (Math.hypot(g.x - x, g.y - y) <= b.splashR) { damageGuard(bo, i, b.splashDmg, g.x, g.y); touched = true; }
    }
    if (hitBody && Math.hypot(bo.x - x, bo.y - y) <= b.splashR + bo.r) { damageBoss(b.splashDmg, bo.x, bo.y); touched = true; }
    return touched;
  }
  function updateBullets(dt) {
    for (var i = G.bullets.length - 1; i >= 0; i--) {
      var b = G.bullets[i]; b.px = b.x; b.py = b.y;
      if (b.hom) {
        var tx = null, td = 1e9, j;
        for (j = 0; j < G.enemies.length; j++) { var e0 = G.enemies[j]; var d0 = Math.hypot(e0.x - b.x, e0.y - b.y); if (d0 < td) { td = d0; tx = e0; } }
        if (G.boss) { var d1 = Math.hypot(G.boss.x - b.x, G.boss.y - b.y); if (d1 < td) { td = d1; tx = G.boss; } }
        if (tx && td < 260) { var want = Math.atan2(tx.y - b.y, tx.x - b.x), cur = Math.atan2(b.vy, b.vx), diff = want - cur; while (diff > Math.PI) diff -= 6.2832; while (diff < -Math.PI) diff += 6.2832; var mx = b.hom * dt; diff = Math.max(-mx, Math.min(mx, diff)); cur += diff; b.vx = Math.cos(cur) * b.spd; b.vy = Math.sin(cur) * b.spd; }
      }
      b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      if (b.life <= 0 || b.x < -30 || b.x > W + 30 || b.y < -30 || b.y > H + 30) {
        if (!b.touched) addScore(CFG.score.miss, Math.max(14, Math.min(W - 14, b.x)), Math.max(14, Math.min(H - 14, b.y)), CFG.score.miss + ' МИМО');
        G.bullets.splice(i, 1); continue;
      }
      var hit = false, k;
      for (k = G.crates.length - 1; k >= 0; k--) { var c = G.crates[k]; if (Math.hypot(c.x - b.x, c.y - b.y) < 24 + b.r) { activate(c); G.crates.splice(k, 1); b.touched = true; hit = true; break; } }
      if (!hit) { for (k = G.eshots.length - 1; k >= 0; k--) { var s = G.eshots[k]; if (Math.hypot(s.x - b.x, s.y - b.y) < s.r + b.r) { destroyEnemyShot(k); b.touched = true; break; } } }
      if (!hit) {
        for (k = G.enemies.length - 1; k >= 0; k--) {
          var e = G.enemies[k];
          if (Math.hypot(e.x - b.x, e.y - b.y) < e.r + b.r) {
            damage(e, b.dmg, b.x, b.y); b.touched = true;
            if (b.splashR) { G.rings.push({ x: b.x, y: b.y, r: 6, life: .3, max: .3, col: b.col }); splashEnemies(b, b.x, b.y, e); splashBoss(b, b.x, b.y, false); }
            if (b.pierce > 0) b.pierce--; else hit = true;
            break;
          }
        }
      }
      if (!hit && G.boss) {
        var hres = bossHitTest(G.boss, b);
        if (hres) {
          b.touched = true;
          if (hres.type === 'guard') {
            var gObj = G.boss.guards[hres.idx];
            damageGuard(G.boss, hres.idx, b.dmg, hres.x, hres.y);
            if (b.splashR) { G.rings.push({ x: hres.x, y: hres.y, r: 6, life: .3, max: .3, col: b.col }); splashEnemies(b, hres.x, hres.y, null); splashBoss(b, hres.x, hres.y, false); }
            var died = !gObj || gObj.hp <= 0;
            if (b.pierce > 0 && died) b.pierce--; else hit = true;
          } else {
            damageBoss(b.dmg, hres.x, hres.y);
            if (b.splashR) { G.rings.push({ x: hres.x, y: hres.y, r: 6, life: .3, max: .3, col: b.col }); splashEnemies(b, hres.x, hres.y, null); splashBoss(b, hres.x, hres.y, true); }
            if (b.pierce > 0) b.pierce--; else hit = true;
          }
        }
      }
      if (hit) G.bullets.splice(i, 1);
    }
  }

  /* ---------- damage / crates ---------- */
  function damageBunker(d, x, y) {
    if (G.shieldT > 0) { floater(CX, CY - BR - 12, 'БЛОК', '#43c8ff'); burst(x, y, '#43c8ff', 8, 90); sfx.hit(); return; }
    G.hp = Math.max(0, G.hp - d); G.shake = 11; sfx.hurt(); buzz(50);
    floater(CX, CY - BR - 12, '-' + d + ' ПРОЧН.', '#ff4d61');
    addScore(CFG.score.damageTaken, CX, CY - BR - 32, CFG.score.damageTaken + ' ОЧКОВ');
    burst(x, y, '#ff9e3d', 16, 120);
    $('#hpbar').classList.toggle('low', G.hp <= 4);
  }
  function damage(e, d, x, y) {
    e.hp -= d; e.flash = .12;
    if (e.hp <= 0) {
      G.kills++;
      addScore(e.pts, e.x, e.y - 14, '+' + e.pts, '#ffd75e');
      burst(e.x, e.y, e.kind === 'over' ? '#d3b3ff' : CFG.enemies[e.kind].c2, e.kind === 'roach' ? 16 : 10, 110);
      sfx.kill();
      var idx = G.enemies.indexOf(e); if (idx >= 0) G.enemies.splice(idx, 1);
    } else { sfx.hit(); burst(x, y, '#9bec3a', 4, 70); }
  }
  function activate(c) {
    sfx.power(); buzz(20); burst(c.x, c.y, '#ffd75e', 14, 120);
    addScore(CFG.score.bonusUse, c.x, c.y - 32, CFG.score.bonusUse + ' БОНУС');
    if (c.kind === 'stim') { G.stim = CFG.weapons.stimDuration + 3 * perkL('stim'); floater(c.x, c.y - 16, 'СТИМПАК!', '#ff9e3d'); }
    else if (c.kind === 'repair') { G.hp = Math.min(G.maxHp, G.hp + 2); floater(c.x, c.y - 16, '+2 ПРОЧН.', '#9bec3a'); $('#hpbar').classList.toggle('low', G.hp <= 4); }
    else if (c.kind === 'strike') {
      G.flash = 1; G.shake = 14; sfx.strike(); buzz([40, 30, 40]);
      floater(CX, CY - BR - 36, 'ОРБИТАЛЬНЫЙ УДАР', '#ff4d61', true);
      for (var i = G.enemies.length - 1; i >= 0; i--) { var e = G.enemies[i]; if (e.kind === 'over') continue; G.kills++; addScore(e.pts, e.x, e.y, '+' + e.pts, '#ffd75e'); burst(e.x, e.y, '#ff9e3d', 12, 130); G.enemies.splice(i, 1); }
      for (var j = G.eshots.length - 1; j >= 0; j--) destroyEnemyShot(j);
    }
    else { var same = (G.weapon === c.kind); G.weapon = c.kind; G.weaponAmmo = CFG.weapons[c.kind].ammo; floater(c.x, c.y - 16, (same ? 'ПЕРЕЗАРЯДКА · ' : '') + WNAME[c.kind] + ' ' + CFG.weapons[c.kind].ammo, WCOL[c.kind]); updateWeaponHud(); }
  }

  /* ---------- update ---------- */
  function update(dt) {
    G.t += dt;
    if (G.phase === 'inter') { updateBullets(dt); stepFx(dt); return; }
    var m = mult(), i, e;
    if (!G.bossWave && G.toSpawn > 0) { G.spawnT -= dt; if (G.spawnT <= 0) { spawnEnemyForWave(); G.toSpawn--; G.spawnT = spawnInterval(G.wave) * (.75 + Math.random() * .5); } }
    if (!G.bossWave && G.t > CFG.waves.overlordAfterSec) { G.oT -= dt; if (G.oT <= 0) { spawnOverlord(); G.oT = (CFG.waves.overlordInterval[0] + Math.random() * (CFG.waves.overlordInterval[1] - CFG.waves.overlordInterval[0])) * Math.pow(.7, perkL('over')); } }
    G.cT -= dt; if (G.cT <= 0) { spawnCrate(); G.cT = (CFG.waves.crateInterval[0] + Math.random() * (CFG.waves.crateInterval[1] - CFG.waves.crateInterval[0])) * Math.pow(.8, perkL('crates')); }
    if (perkL('regen')) { G.regenT += dt; if (G.regenT >= 18) { G.regenT = 0; if (G.hp < G.maxHp) { G.hp++; $('#hpbar').classList.toggle('low', G.hp <= 4); floater(CX, CY - BR - 12, '+1', '#9bec3a'); } } }
    if (G.stim > 0) G.stim = Math.max(0, G.stim - dt);
    $('#hud-stim').classList.toggle('on', G.stim > 0);
    updateWeaponHud();
    if (G.shieldT > 0) G.shieldT = Math.max(0, G.shieldT - dt);
    updateShieldBtn();
    updateBoss(dt);
    var ids = Object.keys(pointers);
    for (var pi = 0; pi < ids.length; pi++) { var pp = pointers[ids[pi]]; pp.cd -= dt; if (pp.cd <= 0) { fireAt(pp.x, pp.y); pp.cd = rateFor(G.weapon); } }
    var queens = [];
    for (i = 0; i < G.enemies.length; i++) if (G.enemies[i].kind === 'queen') queens.push(G.enemies[i]);
    for (i = G.enemies.length - 1; i >= 0; i--) {
      e = G.enemies[i]; e.ph += dt * 6; if (e.flash > 0) e.flash -= dt;
      if (e.kind === 'over') { e.x += e.vx * m * .8 * dt; e.y = e.baseY + Math.sin(e.ph * .4) * 14; if (e.x < -60 || e.x > W + 60) G.enemies.splice(i, 1); continue; }
      var buff = false;
      if (e.kind !== 'queen') { for (var q = 0; q < queens.length; q++) { if (Math.hypot(queens[q].x - e.x, queens[q].y - e.y) < CFG.enemies.queen.auraR) { buff = true; break; } } }
      e.buffed = buff;
      var sp = e.spd * m * (buff ? CFG.enemies.queen.auraSpd : 1), dmgAdd = buff ? CFG.enemies.queen.auraDmg : 0;
      var dx = CX - e.x, dy = CY - e.y, d = Math.hypot(dx, dy) || 1;
      if (e.kind === 'hydra') {
        if (d > e.stopRange) { e.x += dx / d * sp * dt; e.y += dy / d * sp * dt; }
        else { e.fireT -= dt; if (e.fireT <= 0) { e.fireT = e.fireInt; spawnEnemyShot(e.x, e.y, e.shotSpd, e.shotDmg + dmgAdd, e.shotR); } }
      } else { e.x += dx / d * sp * dt; e.y += dy / d * sp * dt; }
      if (d < BR + e.r * .5) { damageBunker(e.dmg + dmgAdd, e.x, e.y); G.enemies.splice(i, 1); }
    }
    for (i = G.eshots.length - 1; i >= 0; i--) {
      var s = G.eshots[i]; s.px = s.x; s.py = s.y;
      if (s.arc) {
        s.t += dt / s.dur;
        var t = Math.min(1, s.t), u = 1 - t;
        s.x = u * u * s.x0 + 2 * u * t * s.cx + t * t * s.tx;
        s.y = u * u * s.y0 + 2 * u * t * s.cy + t * t * s.ty;
      } else { s.x += s.vx * dt; s.y += s.vy * dt; }
      if (Math.hypot(s.x - CX, s.y - CY) < BR + 4 || (s.arc && s.t >= 1)) { damageBunker(s.dmg, s.x, s.y); burst(s.x, s.y, '#9bec3a', 10, 100); G.eshots.splice(i, 1); continue; }
      if (!s.arc && (s.x < -30 || s.x > W + 30 || s.y < -30 || s.y > H + 30)) G.eshots.splice(i, 1);
    }
    updateBullets(dt);
    for (i = G.crates.length - 1; i >= 0; i--) { G.crates[i].ttl -= dt; G.crates[i].ph += dt * 4; if (G.crates[i].ttl <= 0) G.crates.splice(i, 1); }
    for (i = G.flames.length - 1; i >= 0; i--) { G.flames[i].life -= dt; if (G.flames[i].life <= 0) G.flames.splice(i, 1); }
    stepFx(dt);
    if (G.hp <= 0 && !G.over) { G.over = true; gameOver(); return; }
    if (!G.bossWave && G.toSpawn === 0 && !groundAlive()) {
      if (G.wave % CFG.waves.bossEvery === 0) startWave(G.wave, true);
      else startWave(G.wave + 1, false);
    }
    else if (G.bossWave && !G.boss && !groundAlive() && state === 'play') openBonus();
  }
  function stepFx(dt) {
    var i;
    for (i = G.parts.length - 1; i >= 0; i--) { var p = G.parts[i]; p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= .94; p.vy *= .94; if (p.life <= 0) G.parts.splice(i, 1); }
    for (i = G.floats.length - 1; i >= 0; i--) { var f = G.floats[i]; f.life -= dt; f.y -= 28 * dt; if (f.life <= 0) G.floats.splice(i, 1); }
    for (i = G.rings.length - 1; i >= 0; i--) { G.rings[i].life -= dt; if (G.rings[i].life <= 0) G.rings.splice(i, 1); }
    if (G.flash > 0) G.flash -= dt * 2.2;
    if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 26);
  }

  /* ---------- render ---------- */
  function render() {
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    if (G && G.shake > 0) ctx.translate((Math.random() - .5) * G.shake, (Math.random() - .5) * G.shake);
    if (G) {
      var i;
      for (i = 0; i < G.creep.length; i++) { var c = G.creep[i]; var g = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, c.r); g.addColorStop(0, 'rgba(176,107,255,' + c.a + ')'); g.addColorStop(1, 'rgba(176,107,255,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, 6.283); ctx.fill(); }
      for (i = 0; i < G.flames.length; i++) drawFlame(G.flames[i]);
      for (i = 0; i < G.crates.length; i++) drawCrate(G.crates[i]);
      for (i = 0; i < G.enemies.length; i++) drawEnemy(G.enemies[i]);
      for (i = 0; i < G.eshots.length; i++) drawShot(G.eshots[i]);
      drawBunker();
      if (G.shieldT > 0) { ctx.save(); ctx.globalAlpha = .3 + .15 * Math.sin(Date.now() / 80); ctx.strokeStyle = '#43c8ff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(CX, CY, BR + 12, 0, 6.283); ctx.stroke(); ctx.fillStyle = 'rgba(67,200,255,.08)'; ctx.fill(); ctx.restore(); }
      if (G.boss) drawBoss(G.boss);
      for (i = 0; i < G.bullets.length; i++) drawBullet(G.bullets[i]);
      for (i = 0; i < G.rings.length; i++) { var rg = G.rings[i]; var t2 = 1 - rg.life / rg.max; ctx.globalAlpha = rg.life / rg.max; ctx.strokeStyle = rg.col; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(rg.x, rg.y, rg.r + t2 * 46, 0, 6.283); ctx.stroke(); ctx.globalAlpha = 1; }
      for (i = 0; i < G.parts.length; i++) { var p = G.parts[i]; ctx.globalAlpha = Math.max(0, p.life / p.max); ctx.fillStyle = p.col; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill(); ctx.globalAlpha = 1; }
      for (i = 0; i < G.floats.length; i++) { var f = G.floats[i]; ctx.globalAlpha = Math.max(0, f.life / f.max); ctx.font = (f.big ? '700 26px ' : '700 14px ') + '"JetBrains Mono",monospace'; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(5,7,13,.8)'; ctx.strokeText(f.txt, f.x, f.y); ctx.fillStyle = f.col; ctx.fillText(f.txt, f.x, f.y); ctx.globalAlpha = 1; }
      if (G.flash > 0) { ctx.fillStyle = 'rgba(255,240,220,' + (G.flash * .5) + ')'; ctx.fillRect(0, 0, W, H); }
    }
    ctx.restore();
  }
  function drawFlame(fl) {
    ctx.save(); ctx.translate(CX, CY); ctx.rotate(fl.ang);
    var a = fl.life / fl.max;
    var g = ctx.createRadialGradient(0, 0, BR * .5, 0, 0, fl.range);
    g.addColorStop(0, 'rgba(255,220,120,' + (.55 * a) + ')');
    g.addColorStop(.5, 'rgba(255,110,40,' + (.4 * a) + ')');
    g.addColorStop(1, 'rgba(255,60,20,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, fl.range, -fl.half, fl.half); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  function drawBullet(b) {
    ctx.strokeStyle = b.col; ctx.globalAlpha = .55; ctx.lineWidth = b.r * .8;
    ctx.beginPath(); ctx.moveTo(b.px, b.py); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.globalAlpha = 1;
    var g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r + 3);
    g.addColorStop(0, '#fff'); g.addColorStop(.4, b.col); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(b.x, b.y, b.r + 3, 0, 6.283); ctx.fill();
  }
  function drawBunker() {
    ctx.save(); ctx.translate(CX, CY);
    ctx.fillStyle = '#1a2438'; ctx.strokeStyle = '#3d557f'; ctx.lineWidth = 2;
    ctx.beginPath(); for (var i = 0; i < 8; i++) { var a = i * Math.PI / 4 + Math.PI / 8; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * BR, Math.sin(a) * BR); } ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#22304a'; ctx.beginPath(); ctx.arc(0, 0, BR * .6, 0, 6.283); ctx.fill(); ctx.strokeStyle = '#43c8ff'; ctx.stroke();
    ctx.rotate(G ? G.aim : -Math.PI / 2);
    var barrel = G && G.weapon !== 'normal' ? WCOL[G.weapon] : (G && G.stim > 0 ? '#ff9e3d' : '#93a3c4');
    ctx.fillStyle = barrel; ctx.fillRect(BR * .25, -BR * .12, BR * .8, BR * .24);
    ctx.restore();
    if (G && G.stim > 0) { ctx.save(); ctx.globalAlpha = .25 + Math.sin(Date.now() / 90) * .1; ctx.strokeStyle = '#ff9e3d'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(CX, CY, BR + 8, 0, 6.283); ctx.stroke(); ctx.restore(); }
    if (G && G.weapon !== 'normal') { var frac = G.weaponAmmo / CFG.weapons[G.weapon].ammo; ctx.save(); ctx.strokeStyle = WCOL[G.weapon]; ctx.globalAlpha = .75; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(CX, CY, BR + 6, -Math.PI / 2, -Math.PI / 2 + 6.2832 * frac); ctx.stroke(); ctx.restore(); }
  }
  function drawEnemy(e) {
    var C = CFG.enemies[e.kind];
    if (e.kind === 'queen') { ctx.save(); ctx.globalAlpha = .22; ctx.strokeStyle = C.c2; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(e.x, e.y, CFG.enemies.queen.auraR, 0, 6.283); ctx.stroke(); ctx.globalAlpha = .06; ctx.fillStyle = C.c2; ctx.fill(); ctx.restore(); }
    ctx.save(); ctx.translate(e.x, e.y);
    var ang = e.kind === 'over' ? 0 : Math.atan2(CY - e.y, CX - e.x);
    ctx.rotate(ang);
    if (e.kind === 'zerg') {
      ctx.fillStyle = C.c1; ctx.beginPath(); ctx.ellipse(0, 0, e.r, e.r * .75, 0, 0, 6.283); ctx.fill();
      ctx.fillStyle = C.c2; ctx.beginPath(); ctx.ellipse(-2, 0, e.r * .7, e.r * .5, 0, 0, 6.283); ctx.fill();
      ctx.strokeStyle = C.c3; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(e.r * .6, -e.r * .4); ctx.lineTo(e.r * 1.2, -e.r * .7); ctx.moveTo(e.r * .6, e.r * .4); ctx.lineTo(e.r * 1.2, e.r * .7); ctx.stroke();
      ctx.fillStyle = C.c3; ctx.beginPath(); ctx.arc(e.r * .35, -3, 2, 0, 6.283); ctx.arc(e.r * .35, 3, 2, 0, 6.283); ctx.fill();
    } else if (e.kind === 'bane') {
      var pu = 1 + Math.sin(e.ph * 2) * .12;
      ctx.fillStyle = C.c1; ctx.beginPath(); ctx.arc(0, 0, e.r * pu, 0, 6.283); ctx.fill();
      ctx.fillStyle = C.c2; ctx.beginPath(); ctx.arc(0, 0, e.r * .55 * pu, 0, 6.283); ctx.fill();
      ctx.strokeStyle = C.c3; ctx.lineWidth = 2; for (var s = 0; s < 6; s++) { var a2 = s * 1.047; ctx.beginPath(); ctx.moveTo(Math.cos(a2) * e.r * .8, Math.sin(a2) * e.r * .8); ctx.lineTo(Math.cos(a2) * e.r * 1.15, Math.sin(a2) * e.r * 1.15); ctx.stroke(); }
    } else if (e.kind === 'roach') {
      ctx.fillStyle = C.c1; ctx.beginPath(); ctx.ellipse(0, 0, e.r, e.r * .7, 0, 0, 6.283); ctx.fill();
      ctx.fillStyle = C.c2; ctx.beginPath(); ctx.ellipse(-3, 0, e.r * .75, e.r * .5, 0, 0, 6.283); ctx.fill();
      ctx.strokeStyle = '#4a5a2a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(-4, 0, e.r * .5, -1.2, 1.2); ctx.stroke();
      ctx.fillStyle = C.c3; ctx.beginPath(); ctx.arc(e.r * .5, -4, 2.4, 0, 6.283); ctx.arc(e.r * .5, 4, 2.4, 0, 6.283); ctx.fill();
    } else if (e.kind === 'hydra') {
      ctx.fillStyle = C.c1; ctx.beginPath(); ctx.ellipse(0, 0, e.r * 1.15, e.r * .6, 0, 0, 6.283); ctx.fill();
      ctx.fillStyle = C.c2; ctx.beginPath(); ctx.ellipse(e.r * .3, 0, e.r * .6, e.r * .42, 0, 0, 6.283); ctx.fill();
      ctx.strokeStyle = C.c3; ctx.lineWidth = 2; for (var sp = 0; sp < 4; sp++) { var sx = -e.r * .8 + sp * e.r * .45; ctx.beginPath(); ctx.moveTo(sx, -e.r * .4); ctx.lineTo(sx + e.r * .2, -e.r * .95); ctx.stroke(); }
      ctx.fillStyle = C.c3; ctx.beginPath(); ctx.arc(e.r * .7, -2, 2, 0, 6.283); ctx.arc(e.r * .7, 2, 2, 0, 6.283); ctx.fill();
    } else if (e.kind === 'queen') {
      ctx.fillStyle = C.c1; ctx.beginPath(); ctx.ellipse(0, 0, e.r, e.r * .8, 0, 0, 6.283); ctx.fill();
      ctx.fillStyle = C.c2; ctx.beginPath(); ctx.ellipse(-3, -2, e.r * .62, e.r * .5, 0, 0, 6.283); ctx.fill();
      ctx.strokeStyle = C.c2; ctx.lineWidth = 2.5; for (var cr = 0; cr < 3; cr++) { var ca = -1.2 + cr * .6; ctx.beginPath(); ctx.moveTo(Math.cos(ca) * e.r * .6, Math.sin(ca) * e.r * .6 - e.r * .3); ctx.lineTo(Math.cos(ca) * e.r * 1.1, Math.sin(ca) * e.r * 1.1 - e.r * .6); ctx.stroke(); }
      ctx.fillStyle = C.c3; ctx.beginPath(); ctx.arc(e.r * .4, -3, 2.4, 0, 6.283); ctx.arc(e.r * .4, 3, 2.4, 0, 6.283); ctx.fill();
    } else {
      ctx.fillStyle = C.c1; ctx.beginPath(); ctx.ellipse(0, 0, e.r, e.r * .8, 0, 0, 6.283); ctx.fill();
      ctx.fillStyle = C.c2; ctx.beginPath(); ctx.ellipse(-3, -3, e.r * .6, e.r * .45, 0, 0, 6.283); ctx.fill();
      ctx.strokeStyle = C.c3; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-6, e.r * .7); ctx.quadraticCurveTo(-10, e.r * 1.2, -14, e.r * 1.1); ctx.moveTo(4, e.r * .7); ctx.quadraticCurveTo(2, e.r * 1.3, -2, e.r * 1.2); ctx.stroke();
    }
    ctx.restore();
    if (e.buffed) { ctx.save(); ctx.globalAlpha = .8; ctx.strokeStyle = CFG.enemies.queen.c2; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 4, 0, 6.283); ctx.stroke(); ctx.restore(); }
    if (e.flash > 0) { ctx.save(); ctx.globalAlpha = e.flash / .12 * .8; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 3, 0, 6.283); ctx.fill(); ctx.restore(); }
    if (e.maxHp > 1) {
      var pips = Math.min(e.maxHp, 8), per = e.maxHp / pips;
      for (var h = 0; h < pips; h++) { ctx.fillStyle = (h + 1) * per <= e.hp ? '#9bec3a' : 'rgba(147,163,196,.3)'; ctx.beginPath(); ctx.arc(e.x - (pips - 1) * 4 + h * 8, e.y - e.r - 7, 2.6, 0, 6.283); ctx.fill(); }
    }
  }
  function drawShot(s) {
    ctx.strokeStyle = s.arc ? 'rgba(255,158,61,.55)' : 'rgba(155,236,58,.5)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(s.px, s.py); ctx.lineTo(s.x, s.y); ctx.stroke();
    var g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.r + 4);
    if (s.arc) { g.addColorStop(0, '#ffe0b0'); g.addColorStop(.5, '#ff9e3d'); g.addColorStop(1, 'rgba(255,158,61,0)'); }
    else { g.addColorStop(0, '#eaffb0'); g.addColorStop(.5, '#9bec3a'); g.addColorStop(1, 'rgba(155,236,58,0)'); }
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(s.x, s.y, s.r + 4, 0, 6.283); ctx.fill();
  }
  function drawBoss(b) {
    var B = CFG.boss, orbitR = guardOrbitR(b);
    /* орбита стражей */
    ctx.save(); ctx.strokeStyle = 'rgba(127,233,255,.16)'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 6]);
    ctx.beginPath(); ctx.arc(b.x, b.y, orbitR, 0, 6.283); ctx.stroke(); ctx.setLineDash([]); ctx.restore();
    /* корпус */
    ctx.save(); ctx.translate(b.x, b.y);
    var pu = 1 + Math.sin(b.ph) * .06;
    ctx.fillStyle = b.p2 ? '#40104a' : '#2a1040'; ctx.beginPath(); ctx.ellipse(0, 0, b.r * pu, b.r * .8 * pu, 0, 0, 6.283); ctx.fill();
    ctx.fillStyle = b.p2 ? '#ff6bff' : '#b06bff'; ctx.beginPath(); ctx.ellipse(-4, -4, b.r * .6, b.r * .45, 0, 0, 6.283); ctx.fill();
    ctx.strokeStyle = '#5a2a9a'; ctx.lineWidth = 3;
    for (var i = 0; i < 4; i++) { var a = i * 1.57 + .6; ctx.beginPath(); ctx.moveTo(Math.cos(a) * b.r * .7, Math.sin(a) * b.r * .7); ctx.quadraticCurveTo(Math.cos(a) * b.r * 1.5, Math.sin(a) * b.r * 1.5 + 6, Math.cos(a) * b.r * 1.8, Math.sin(a) * b.r * 1.8); ctx.stroke(); }
    ctx.fillStyle = '#ff4d61'; ctx.beginPath(); ctx.arc(b.r * .25, -4, 3.4, 0, 6.283); ctx.arc(b.r * .25, 6, 3.4, 0, 6.283); ctx.fill();
    ctx.fillStyle = b.p2 ? '#ff4d61' : '#9bec3a'; ctx.beginPath(); ctx.arc(0, 0, b.r * .28 * pu, 0, 6.283); ctx.fill();
    if (b.flash > 0) { ctx.globalAlpha = b.flash / .12 * .8; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, b.r + 4, 0, 6.283); ctx.fill(); ctx.globalAlpha = 1; }
    ctx.restore();
    /* стражи щита */
    for (i = 0; i < b.guards.length; i++) {
      var g = b.guards[i], frac = g.hp / g.maxHp;
      ctx.save(); ctx.translate(g.x, g.y); ctx.rotate(g.angle + Math.PI / 2);
      ctx.beginPath();
      for (var k = 0; k < 6; k++) { var a3 = k * 1.0472; ctx[k ? 'lineTo' : 'moveTo'](Math.cos(a3) * g.r, Math.sin(a3) * g.r); }
      ctx.closePath();
      ctx.fillStyle = g.flash > 0 ? '#ffffff' : 'rgba(127,233,255,' + (0.30 + 0.45 * frac).toFixed(2) + ')';
      ctx.fill();
      ctx.strokeStyle = 'rgba(233,239,252,.65)'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = '#0b3a4a'; ctx.beginPath(); ctx.arc(0, 0, g.r * .35, 0, 6.283); ctx.fill();
      ctx.restore();
      var gw = 18, gx = g.x - gw / 2, gy = g.y - g.r - 7;
      ctx.fillStyle = 'rgba(8,13,24,.85)'; ctx.fillRect(gx, gy, gw, 3);
      ctx.fillStyle = '#7fe9ff'; ctx.fillRect(gx, gy, gw * frac, 3);
    }
    /* полосы босса */
    var bw = 74, bx = b.x - bw / 2, by = b.y - orbitR - B.guardR - 16;
    ctx.fillStyle = 'rgba(8,13,24,.85)'; ctx.fillRect(bx, by, bw, 5);
    ctx.fillStyle = b.p2 ? '#ff6bff' : '#ff4d61'; ctx.fillRect(bx, by, bw * Math.max(0, b.hp / b.maxHp), 5);
    ctx.strokeStyle = 'rgba(255,77,97,.5)'; ctx.lineWidth = 1; ctx.strokeRect(bx, by, bw, 5);
    ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.fillRect(bx + bw * B.phase2At - .5, by - 1, 1, 7);
    ctx.font = '700 9px "JetBrains Mono",monospace'; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(233,239,252,.75)';
    ctx.fillText('УР. ' + b.level + ' · СТРАЖИ ' + b.guards.length, b.x, by - 6);
  }
  var CCOL = CFG.crates.colors;
  function drawCrate(c) {
    var col = CCOL[c.kind] || '#ffd75e';
    ctx.save(); ctx.translate(c.x, c.y);
    ctx.globalAlpha = c.ttl < 2 ? (.4 + Math.abs(Math.sin(c.ph * 3)) * .6) : 1;
    ctx.fillStyle = '#131c31'; ctx.strokeStyle = col; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.rect(-13, -13, 26, 26); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = 2.4; ctx.beginPath();
    if (c.kind === 'stim') { ctx.moveTo(2, -8); ctx.lineTo(-4, 1); ctx.lineTo(1, 1); ctx.lineTo(-2, 8); ctx.lineTo(5, -2); ctx.lineTo(0, -2); ctx.closePath(); }
    else if (c.kind === 'repair') { ctx.moveTo(0, -8); ctx.lineTo(0, 8); ctx.moveTo(-8, 0); ctx.lineTo(8, 0); }
    else if (c.kind === 'strike') { ctx.arc(0, 0, 7, 0, 6.283); ctx.moveTo(-10, 0); ctx.lineTo(10, 0); ctx.moveTo(0, -10); ctx.lineTo(0, 10); }
    else if (c.kind === 'flame') { ctx.moveTo(0, -8); ctx.quadraticCurveTo(8, 0, 0, 8); ctx.quadraticCurveTo(-8, 0, 0, -8); }
    else if (c.kind === 'rocket') { ctx.moveTo(0, -9); ctx.lineTo(4, -3); ctx.lineTo(4, 5); ctx.lineTo(-4, 5); ctx.lineTo(-4, -3); ctx.closePath(); ctx.moveTo(-4, 5); ctx.lineTo(-7, 9); ctx.moveTo(4, 5); ctx.lineTo(7, 9); }
    else { ctx.moveTo(-5, -7); ctx.lineTo(-5, 7); ctx.moveTo(0, -7); ctx.lineTo(0, 7); ctx.moveTo(5, -7); ctx.lineTo(5, 7); }
    ctx.stroke();
    ctx.globalAlpha = .8; ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 18, -Math.PI / 2, -Math.PI / 2 + 6.283 * (c.ttl / CFG.waves.crateTtl)); ctx.stroke();
    ctx.globalAlpha = .9; ctx.font = '700 8px "JetBrains Mono",monospace'; ctx.textAlign = 'center'; ctx.fillStyle = col; ctx.fillText('−50', 0, 26);
    ctx.restore(); ctx.globalAlpha = 1;
  }

  /* ---------- loop ---------- */
  var last = 0;
  function loop(ts) {
    requestAnimationFrame(loop);
    var dt = Math.min(.05, (ts - last) / 1000 || 0); last = ts;
    if (state === 'play') update(dt);
    render();
    if (G) {
      var sc = $('#hud-score'); sc.textContent = G.score; sc.classList.toggle('neg', G.score < 0);
      $('#hp-fill').style.width = (G.hp / G.maxHp * 100) + '%';
    }
  }
  requestAnimationFrame(loop);

  /* ---------- weapon hud / dump ---------- */
  var dumpBtn = $('#btn-dump'), wBadge = $('#hud-weapon'), hwName = $('#hw-name'), hwCount = $('#hw-count'), hwFill = $('#hw-bar-fill'), hwCache = '';
  function updateWeaponHud() {
    if (!G) return;
    var w = G.weapon;
    if (w === 'normal') { if (hwCache !== 'normal') { wBadge.style.display = 'none'; dumpBtn.disabled = true; dumpBtn.style.borderColor = ''; dumpBtn.style.color = ''; hwCache = 'normal'; } return; }
    var max = CFG.weapons[w].ammo, key = w + ':' + G.weaponAmmo;
    wBadge.style.display = 'inline-flex';
    if (hwCache !== key) { hwName.textContent = WNAME[w]; hwCount.textContent = G.weaponAmmo + '/' + max; hwFill.style.width = (100 * G.weaponAmmo / max) + '%'; wBadge.style.color = WCOL[w]; wBadge.style.borderColor = WCOL[w]; hwFill.style.background = WCOL[w]; dumpBtn.disabled = false; dumpBtn.style.borderColor = WCOL[w]; dumpBtn.style.color = WCOL[w]; hwCache = key; }
  }
  function dumpWeapon() {
    if (state !== 'play' || !G || G.weapon === 'normal') return;
    var w = G.weapon, left = G.weaponAmmo;
    G.weapon = 'normal'; G.weaponAmmo = 0;
    floater(CX, CY - BR - 24, 'СБРОС · ' + left + ' ЗАРЯДОВ', WCOL[w]);
    burst(CX, CY - BR, '#93a3c4', 9, 80); sfx.dump(); buzz(15); updateWeaponHud();
  }
  dumpBtn.addEventListener('click', dumpWeapon);

  /* ---------- shield ---------- */
  var shieldBtn = $('#btn-shield');
  function updateShieldBtn() {
    if (G.shieldT > 0) { shieldBtn.disabled = false; shieldBtn.classList.add('active'); shieldBtn.classList.remove('ready'); shieldBtn.textContent = '⛨' + Math.ceil(G.shieldT); }
    else if (G.shieldReady) { shieldBtn.disabled = false; shieldBtn.classList.add('ready'); shieldBtn.classList.remove('active'); shieldBtn.textContent = '⛨'; }
    else { shieldBtn.disabled = true; shieldBtn.classList.remove('ready', 'active'); shieldBtn.textContent = '⛨'; }
  }
  shieldBtn.addEventListener('click', function () {
    if (state !== 'play' || G.phase !== 'combat' || !G || !G.shieldReady || G.shieldT > 0) return;
    G.shieldReady = false; G.shieldT = CFG.bunker.shieldTime;
    sfx.power(); buzz(20); floater(CX, CY - BR - 14, 'ЩИТ!', '#43c8ff');
    addScore(CFG.score.shieldUse, CX, CY - BR - 34, CFG.score.shieldUse + ' ЩИТ');
    updateShieldBtn();
  });

  /* ---------- ui / overlays ---------- */
  function show(sel) { ['#ov-start', '#ov-pause', '#ov-over', '#ov-bonus'].forEach(function (s) { $(s).classList.toggle('hidden', s !== sel); }); }
  function hideAll() { ['#ov-start', '#ov-pause', '#ov-over', '#ov-bonus'].forEach(function (s) { $(s).classList.add('hidden'); }); }
  function start() {
    unlockAudio(); clearPointers();
    G = fresh(); resetCreep(G); resize(); updateShieldBtn();
    hwCache = ''; updateWeaponHud();
    $('#hpbar').classList.remove('low'); $('#hp-fill').style.width = '100%';
    state = 'play'; hideAll(); startWave(1, false);
  }
  function pause() { if (state !== 'play' || G.phase === 'inter') return; clearPointers(); state = 'pause'; show('#ov-pause'); }
  function resume() { if (state !== 'pause') return; unlockAudio(); state = 'play'; hideAll(); }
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
    else if (e.code === 'KeyS' && state === 'play') shieldBtn.click();
    else if (e.code === 'KeyQ' && state === 'play') dumpWeapon();
  });
  document.addEventListener('visibilitychange', function () { if (document.hidden && state === 'play' && G && G.phase === 'combat') pause(); });
  window.addEventListener('orientationchange', function () { setTimeout(function () { resize(); if (state === 'play' && G && G.phase === 'combat') { pause(); toast('Пауза: телефон повернут'); } }, 280); });

  /* ---------- end of run ---------- */
  var QUOTES = [
    '«Держались дольше, чем снабжение обещало. Уже легенда.» — штаб Мар-Сары',
    '«Рой съел бункер, но подавился дисциплиной.» — сержант Дейвис',
    '«Периметр пал. Кофе — нет.» — журнал поста 13',
    '«Оверлорды кружили до последнего. Уважаю.» — неизвестный наводчик',
    '«Запиши в рапорт: стрелял метко, ругался громко.» — лейтенант Хоук'
  ];
  var WIN_QUOTES = [
    '«Тридцать боссов. Сектор чист. Смена закрыта.» — штаб Мар-Сары',
    '«Страж за стражем, волна за волной — и всё-таки выстоял.» — сержант Дейвис',
    '«Рой отступил за орбиту. Записываю в журнал сектора.» — лейтенант Хоук'
  ];
  function finishRun(win) {
    state = 'over'; clearPointers();
    G.victory = !!win;
    var rec = G.score > LB.best();
    $('#ov-record').style.display = rec ? '' : 'none';
    var kick = $('#ov-kick'), title = $('#ov-title');
    if (win) {
      kick.textContent = 'Босс уровня ' + CFG.boss.victoryLevel + ' уничтожен · сектор очищен';
      title.textContent = 'ПОБЕДА'; title.className = 'ov-title win';
      $('#st-quote').textContent = WIN_QUOTES[Math.floor(Math.random() * WIN_QUOTES.length)];
      sfx.win(); buzz([80, 40, 80, 40, 120]);
      G.flash = 1; G.shake = 10;
      for (var i = 0; i < 6; i++) burst(CX + (Math.random() * 2 - 1) * W * .3, CY + (Math.random() * 2 - 1) * H * .3, ['#ffd75e', '#9bec3a', '#43c8ff'][i % 3], 18, 170);
    } else {
      kick.textContent = 'Связь с постом потеряна';
      title.textContent = 'Бункер пал'; title.className = 'ov-title red';
      $('#st-quote').textContent = QUOTES[Math.floor(Math.random() * QUOTES.length)];
      sfx.over(); buzz([90, 50, 90]);
    }
    $('#st-score').textContent = G.score; $('#st-kills').textContent = G.kills;
    $('#st-wave').textContent = G.bossWave ? (G.wave + '·БОСС') : G.wave;
    $('#st-boss').textContent = G.bossesKilled;
    var mm = Math.floor(G.t / 60), ss = Math.floor(G.t % 60); $('#st-time').textContent = mm + ':' + (ss < 10 ? '0' : '') + ss;
    var nameInput = $('#player-name'), saveBtn = $('#btn-save');
    nameInput.disabled = false; saveBtn.disabled = false; saveBtn.textContent = '💾 Сохранить';
    try { nameInput.value = localStorage.getItem(CFG.storage.nameKey) || ''; } catch (e) {}
    nameInput.maxLength = CFG.storage.nameMax;
    show('#ov-over');
    setTimeout(function () { nameInput.focus(); }, 60);
  }
  function gameOver() { finishRun(false); }
  function victory() { G.enemies.length = 0; G.eshots.length = 0; finishRun(true); }
  function saveScore() {
    if (state !== 'over' || !G) return;
    var nameInput = $('#player-name'), saveBtn = $('#btn-save');
    var name = (nameInput.value || '').trim().slice(0, CFG.storage.nameMax) || 'АНОНИМ';
    try { localStorage.setItem(CFG.storage.nameKey, name); } catch (e) {}
    LB.add(name, G.score, G.wave, G.victory, G.bossesKilled);
    LB.render($('#board-list'));
    $('#hud-best').textContent = LB.best();
    nameInput.disabled = true; saveBtn.disabled = true; saveBtn.textContent = '✓ Сохранено';
    toast(G.victory ? 'Победа в журнале сектора' : 'Результат в журнале сектора');
    sfx.power();
  }
  $('#btn-save').addEventListener('click', saveScore);
  $('#player-name').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); saveScore(); } });

  /* ---------- fullscreen ---------- */
  var fsBtn = $('#btn-fs');
  function nativeCap() { return !!(frame.requestFullscreen || frame.webkitRequestFullscreen); }
  function inNative() { return !!(document.fullscreenElement || document.webkitFullscreenElement); }
  function inFake() { return document.body.classList.contains('fake-fs'); }
  function setFsIcon() { var on = inNative() || inFake(); fsBtn.textContent = on ? '✖' : '⛶'; }
  function fakeOn() { document.body.classList.add('fake-fs'); setTimeout(function () { resize(); setFsIcon(); }, 80); }
  function fakeOff() { document.body.classList.remove('fake-fs'); setTimeout(function () { resize(); setFsIcon(); }, 80); }
  function enterFS() {
    if (nativeCap()) { var p = frame.requestFullscreen ? frame.requestFullscreen() : frame.webkitRequestFullscreen(); if (p && p.catch) p.catch(function () { fakeOn(); }); }
    else fakeOn();
    try { if (screen.orientation && screen.orientation.lock) { var q = screen.orientation.lock('landscape'); if (q && q.catch) q.catch(function () {}); } } catch (e) {}
  }
  function exitFS() { if (inNative()) { if (document.exitFullscreen) document.exitFullscreen(); else if (document.webkitExitFullscreen) document.webkitExitFullscreen(); } if (inFake()) fakeOff(); }
  fsBtn.addEventListener('click', function () { unlockAudio(); if (inNative() || inFake()) exitFS(); else enterFS(); });
  ['fullscreenchange', 'webkitfullscreenchange'].forEach(function (ev) { document.addEventListener(ev, function () { setTimeout(function () { resize(); setFsIcon(); }, 80); }); });
  setFsIcon();

  /* ---------- input ---------- */
  function ptrPos(e) { var r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  cv.addEventListener('pointerdown', function (e) {
    if (state !== 'play' || G.phase !== 'combat') return;
    e.preventDefault(); unlockAudio();
    var p = ptrPos(e);
    pointers[e.pointerId] = { x: p.x, y: p.y, cd: rateFor(G.weapon) };
    fireAt(p.x, p.y);
    try { cv.setPointerCapture(e.pointerId); } catch (err) {}
  });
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
  function smk() { st = []; var n = Math.min(COARSE ? CFG.canvas.coarseStarCap : CFG.canvas.starCap, Math.floor(SW * SH / 11000)); for (var i = 0; i < n; i++) { var r = Math.random(); st.push({ x: Math.random() * SW, y: Math.random() * SH, r: r < .85 ? Math.random() * 1.1 + .3 : Math.random() * 1.6 + .8, s: Math.random() * .05 + .012, p: Math.random() * 6.28, c: r < .75 ? '233,239,252' : (r < .88 ? '255,158,61' : '176,107,255') }); } }
  function sdr(t) { sx.clearRect(0, 0, SW, SH); for (var i = 0; i < st.length; i++) { var s = st[i]; var a = .3 + .4 * Math.abs(Math.sin(s.p + t * .0006)); sx.beginPath(); sx.arc(s.x, s.y, s.r, 0, 6.283); sx.fillStyle = 'rgba(' + s.c + ',' + a.toFixed(2) + ')'; sx.fill(); s.y -= s.s; if (s.y < -3) { s.y = SH + 3; s.x = Math.random() * SW; } } }
  function slp(t) { sdr(t); if (run && !rm) raf = requestAnimationFrame(slp); }
  ssz(); smk(); if (rm) sdr(0); else raf = requestAnimationFrame(slp);
  addEventListener('resize', function () { ssz(); smk(); if (rm) sdr(0); });
  document.addEventListener('visibilitychange', function () { if (rm) return; if (document.hidden) { run = false; cancelAnimationFrame(raf); } else { run = true; raf = requestAnimationFrame(slp); } });

  resize();
})();