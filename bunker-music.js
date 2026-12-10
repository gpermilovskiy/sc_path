window.BunkerMusic = (function () {
  'use strict';
  var CFG = window.BUNKER_CONFIG || {};
  var MC = CFG.music || { enabledByDefault: true, volume: 0.55, tracks: [], credit: '' };
  var ctx = null, master = null, comp = null, delay = null, fb = null, drone = null;
  var schedTimer = null, nextT = 0, step = 0, bar = 0;
  var on = false, synth = true, intensity = 1, ducked = false;
  var el = null, elSrc = null, trackIdx = 0, trackFails = 0;
  var pref = null; try { pref = localStorage.getItem('bunker13.music'); } catch (e) {}
  var TEMPO = 92, S16 = (60 / TEMPO) / 4;

  function enabledByPref() { return pref === null ? (MC.enabledByDefault !== false) : pref === '1'; }
  function mf(m) { return 440 * Math.pow(2, (m - 69) / 12); }

  /* Dm — Bb — F — C, эпичная минорная петля */
  var PROG = [
    { root: 38, chord: [62, 65, 69] },
    { root: 34, chord: [58, 62, 65] },
    { root: 41, chord: [57, 61, 64] },
    { root: 36, chord: [60, 64, 67] }
  ];

  function ensureCtx() {
    if (ctx) return ctx;
    var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    ctx = new AC();
    comp = ctx.createDynamicsCompressor();
    master = ctx.createGain(); master.gain.value = ducked ? 0.12 : (MC.volume || 0.55);
    master.connect(comp); comp.connect(ctx.destination);
    delay = ctx.createDelay(1); delay.delayTime.value = 0.27;
    fb = ctx.createGain(); fb.gain.value = 0.3;
    delay.connect(fb); fb.connect(delay); delay.connect(master);
    return ctx;
  }
  function env(g, t, a, d, peak) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  function osc(type, f, t, dur, peak, filterF, echo) {
    var o = ctx.createOscillator(), g = ctx.createGain(), node = o;
    o.type = type; o.frequency.value = f;
    if (filterF) { var fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = filterF; o.connect(fl); node = fl; }
    node.connect(g); g.connect(master);
    if (echo && delay) g.connect(delay);
    env(g, t, 0.008, dur, peak);
    o.start(t); o.stop(t + dur + 0.05);
    return g;
  }
  var NB = null;
  function noiseBuf() { if (NB) return NB; var b = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate), d = b.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; NB = b; return b; }
  function noise(t, dur, peak, type, freq, q) {
    var s = ctx.createBufferSource(); s.buffer = noiseBuf();
    var f = ctx.createBiquadFilter(); f.type = type || 'highpass'; f.frequency.value = freq || 6000; if (q) f.Q.value = q;
    var g = ctx.createGain(); s.connect(f); f.connect(g); g.connect(master);
    env(g, t, 0.003, dur, peak); s.start(t); s.stop(t + dur + 0.05);
  }
  function kick(t, p) { var o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(44, t + 0.11); o.connect(g); g.connect(master); env(g, t, 0.004, 0.16, p || 0.5); o.start(t); o.stop(t + 0.25); }
  function snare(t, p) { noise(t, 0.14, p || 0.22, 'bandpass', 1800, 0.8); noise(t, 0.08, (p || 0.22) * 0.6, 'highpass', 5000); }
  function hat(t, p) { noise(t, 0.035, p || 0.1, 'highpass', 7500); }
  function bassN(t, m, dur, p) { osc('sawtooth', mf(m), t, dur, p || 0.2, 320); osc('sine', mf(m - 12), t, dur, 0.14); }
  function pad(t, ms, dur, p) { for (var i = 0; i < ms.length; i++) { osc('sawtooth', mf(ms[i]), t, dur, p || 0.045, 900); osc('sawtooth', mf(ms[i]) * 1.006, t, dur, p || 0.045, 900); } }
  function stab(t, ms, dur, p) { for (var i = 0; i < ms.length; i++) osc('sawtooth', mf(ms[i] + 12), t, dur, p || 0.08, 2400); }
  function leadN(t, m, dur, p) { osc('square', mf(m), t, dur, p || 0.06, 2600, true); }

  function scheduleStep(s, t) {
    var P = PROG[bar % 4], I = intensity;
    if (I >= 1) {
      if (s === 0 || s === 8) kick(t, 0.5);
      if (I >= 3 && s === 10) kick(t, 0.34);
      if (s === 4 || s === 12) snare(t, 0.2);
      if (I >= 3 && s === 15) snare(t, 0.09);
      if (I >= 2) hat(t, (s % 4 === 2) ? 0.13 : 0.07);
      else if (s % 4 === 0) hat(t, 0.05);
      if (I >= 3 && s % 2 === 1) hat(t, 0.045);
      if (s % 2 === 0) bassN(t, P.root + ((s === 6 || s === 14) ? 12 : 0), 0.22, I >= 3 ? 0.23 : 0.19);
    }
    if (s === 0) pad(t, P.chord, S16 * 16, 0.045);
    if (I >= 2 && s === 8) stab(t, P.chord, 0.35, 0.075);
    if (I >= 2) {
      var arp = I >= 3 ? [0, 2, 4, 6, 8, 10, 12, 14] : [0, 4, 8, 12];
      if (arp.indexOf(s) >= 0) osc('triangle', mf(P.chord[(s >> 1) % 3] + 12), t, 0.14, 0.06, 3200, true);
    }
    if (I >= 3) {
      var motif = [0, 3, 6, 8, 11, 14], mi = motif.indexOf(s);
      if (mi >= 0) leadN(t, [74, 72, 69, 67, 69, 72][mi], 0.22, 0.055);
    }
  }
  function tick() {
    if (!ctx || !on || !synth) return;
    while (nextT < ctx.currentTime + 0.25) {
      scheduleStep(step, nextT);
      nextT += S16; step++; if (step >= 16) { step = 0; bar++; }
    }
  }
  function startDrone() {
    if (drone || !ctx) return;
    var g = ctx.createGain(); g.gain.value = 0; g.connect(master);
    var f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 200; f.connect(g);
    var o1 = ctx.createOscillator(); o1.type = 'sawtooth'; o1.frequency.value = mf(26);
    var o2 = ctx.createOscillator(); o2.type = 'sawtooth'; o2.frequency.value = mf(26) * 1.007;
    var o3 = ctx.createOscillator(); o3.type = 'sine'; o3.frequency.value = mf(38);
    o1.connect(f); o2.connect(f); o3.connect(f);
    var lfo = ctx.createOscillator(); lfo.frequency.value = 0.06;
    var lg = ctx.createGain(); lg.gain.value = 90; lfo.connect(lg); lg.connect(f.frequency);
    o1.start(); o2.start(); o3.start(); lfo.start();
    g.gain.linearRampToValueAtTime(0.1, ctx.currentTime + 2);
    drone = { g: g, o: [o1, o2, o3, lfo] };
  }
  function stopDrone() {
    if (!drone) return; var d = drone; drone = null;
    d.g.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + 0.6);
    setTimeout(function () { d.o.forEach(function (o) { try { o.stop(); } catch (e) {} }); }, 900);
  }
  function startSynth() {
    synth = true; nextT = ctx.currentTime + 0.1; step = 0; bar = 0;
    if (!schedTimer) schedTimer = setInterval(tick, 100);
    startDrone();
  }
  function playTrack(i) {
    var list = MC.tracks || [];
    if (!list.length || trackFails >= list.length) { startSynth(); return; }
    trackIdx = ((i % list.length) + list.length) % list.length;
    el.src = list[trackIdx];
    el.play().catch(function () { trackFails++; playTrack(trackIdx + 1); });
  }
  function startTracks() {
    synth = false;
    el = new Audio(); el.preload = 'auto';
    el.addEventListener('ended', function () { playTrack(trackIdx + 1); });
    el.addEventListener('error', function () { trackFails++; playTrack(trackIdx + 1); });
    try { elSrc = ctx.createMediaElementSource(el); elSrc.connect(master); } catch (e) { startSynth(); return; }
    playTrack(0);
  }
  function applyGain() { if (master && ctx) master.gain.setTargetAtTime(ducked ? 0.1 : (MC.volume || 0.55), ctx.currentTime, 0.2); }

  function start() {
    if (on || !enabledByPref()) return;
    if (!ensureCtx()) return;
    if (ctx.state === 'suspended') ctx.resume();
    on = true; trackFails = 0;
    if ((MC.tracks || []).length) startTracks(); else startSynth();
    applyGain();
  }
  function stop() {
    on = false;
    if (schedTimer) { clearInterval(schedTimer); schedTimer = null; }
    stopDrone();
    if (el) { try { el.pause(); } catch (e) {} }
  }
  function toggle() {
    if (on) { stop(); pref = '0'; } else { pref = '1'; start(); }
    try { localStorage.setItem('bunker13.music', pref); } catch (e) {}
    return on;
  }
  return {
    start: start, stop: stop, toggle: toggle,
    setIntensity: function (v) { intensity = Math.max(0, Math.min(3, v | 0)); },
    setDuck: function (d) { ducked = !!d; applyGain(); },
    isOn: function () { return on; },
    credit: MC.credit || ''
  };
})();