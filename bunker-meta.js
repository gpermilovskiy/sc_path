/* bunker-meta.js · локальная метапрогрессия + синхронизация с Apps Script · сборка 5.1 */
window.BunkerMeta = (function () {
  'use strict';
  var CFG = window.BUNKER_CONFIG || {}, R = CFG.remote || {};
  var KEY = 'bunker13.meta.v1', DEV = 'bunker13.device', ACH = CFG.achievements || [];

  function device() { var d = null; try { d = localStorage.getItem(DEV); } catch (e) {}
    if (!d) { d = 'd-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10); try { localStorage.setItem(DEV, d); } catch (e) {} } return d; }
  function blank() { return { v: 1, device: device(), updated: Date.now(),
    stats: { kills: 0, bosses: 0, bestWave: 0, reds: 0, blocks: 0, bestCombo: 0, maxMul: 0, alts: 0, marines: 0, bestScore: 0, bestTime: 0, wins: 0, runs: 0 },
    ach: {} }; }
  var state = blank();
  try { var raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (raw && raw.stats) { state = raw; state.device = device(); state.ach = state.ach || {};
      var b = blank(); for (var k in b.stats) if (typeof state.stats[k] !== 'number') state.stats[k] = 0; } } catch (e) {}

  function save() { state.updated = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} push(); }
  function endpoint() { var u = String(R.url || '').trim();
    if (!u || u.indexOf('REPLACE_WITH') >= 0) return '';
    if (!/^https:\/\/script\.google\.com\/macros\/s\/.+\/exec$/.test(u)) return ''; return u; }
  function configured() { return !!(R.metaSync && endpoint()); }
  var pushT = null, pending = false;
  function push() { if (!configured()) return; pending = true; clearTimeout(pushT); pushT = setTimeout(flush, 1200); }
  function flush() { if (!configured() || !pending) return Promise.resolve(false); pending = false;
    var ctl = ('AbortController' in window) ? new AbortController() : null;
    var to = setTimeout(function () { if (ctl) ctl.abort(); }, R.timeoutMs || 9000);
    var o = { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'meta', secret: R.secret || '', device: state.device, meta: state }) };
    if (ctl) o.signal = ctl.signal;
    return fetch(endpoint(), o).then(function (r) { clearTimeout(to); return r.ok; }).catch(function () { clearTimeout(to); pending = true; return false; }); }
  function pull() { if (!configured()) return Promise.resolve(false);
    var ctl = ('AbortController' in window) ? new AbortController() : null;
    var to = setTimeout(function () { if (ctl) ctl.abort(); }, R.timeoutMs || 9000);
    var o = ctl ? { signal: ctl.signal } : {};
    return fetch(endpoint() + '?action=meta&device=' + encodeURIComponent(state.device), o)
      .then(function (r) { clearTimeout(to); if (!r.ok) throw 0; return r.json(); })
      .then(function (j) { if (!j || j.ok !== true || !j.meta || !j.meta.stats) return false;
        var rem = j.meta;
        if ((rem.updated || 0) > (state.updated || 0)) {
          var b = blank(); for (var k in b.stats) state.stats[k] = Math.max(state.stats[k] || 0, rem.stats[k] || 0);
          for (var a in (rem.ach || {})) state.ach[a] = true;
          state.updated = rem.updated; try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
          return true; }
        return false; }).catch(function () { clearTimeout(to); return false; }); }
  function unlocked(id) { return !!state.ach[id]; }
  function findBunker(id) { var l = CFG.bunkers || []; for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i]; return null; }
  function open(kind, id) { if (!id) return true;
    if (kind === 'bunker') { var b = findBunker(id); return !b || !b.unlock || unlocked(b.unlock); } return unlocked(id); }
  function achById(id) { for (var i = 0; i < ACH.length; i++) if (ACH[i].id === id) return ACH[i]; return null; }
  var SUM = { kills: 1, bosses: 1, reds: 1, blocks: 1, alts: 1, marines: 1, wins: 1, runs: 1 };
  function bump(stats) { var fresh = [];
    for (var k in stats) { var v = stats[k]; if (SUM[k]) state.stats[k] = (state.stats[k] || 0) + v; else state.stats[k] = Math.max(state.stats[k] || 0, v); }
    ACH.forEach(function (a) { if (!state.ach[a.id] && (state.stats[a.stat] || 0) >= a.goal) { state.ach[a.id] = Date.now(); fresh.push(a); } });
    save(); return fresh; }
  function progress(a) { return Math.min(1, (state.stats[a.stat] || 0) / a.goal); }
  function reset() { state = blank(); save(); }
  function exportJson() { var blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'bunker13-meta.json'; a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000); }
  return { version: '5.1', state: state, stats: state.stats, achievements: ACH, unlocked: unlocked, open: open,
    bump: bump, progress: progress, achById: achById, configured: configured, pull: pull, flush: flush,
    save: save, reset: reset, exportJson: exportJson, device: device };
})();