/* bunker-game.js · движок обороны, вид сверху · сборка 4.1
   Новое: форсаж ракет (разгон на подлёте), жесты двойного тапа, ускорение мин и дуговых снарядов. */
(function () {
  'use strict';
  var BUILD = '4.1';
  var $ = function (s) { return document.querySelector(s); };
  var cv = $('#cv'), ctx = cv && cv.getContext('2d'), stage = $('#stage'), frame = $('#frame');
  if (!cv || !ctx) return;

  function fatal(title, html) {
    var ov = $('#ov-fatal'); if (!ov) return;
    ov.classList.remove('hidden');
    var t = $('#fatal-title'), b = $('#fatal-body');
    if (t) t.textContent = title;
    if (b) b.innerHTML = html;
  }

  var CFG = window.BUNKER_CONFIG;
  if (!CFG || !CFG.boss || !CFG.boss.types || !CFG.boss.path || !CFG.enemies || !CFG.perks ||
      !CFG.milestones || !CFG.base || !CFG.red || !CFG.alt || !CFG.gestures || !CFG.weapons.rocket) {
    fatal('Конфиг не согласован', 'Файл <b>bunker-config.js</b> отсутствует или относится к другой сборке.<br>Нужна сборка <b>' + BUILD + '</b>.');
    return;
  }
  if (CFG.version !== BUILD) console.warn('[bunker13] версии: config=' + CFG.version + ', game=' + BUILD);

  var LB = window.BunkerLeaderboard;
  if (!LB || !LB.top) {
    console.warn('[bunker13] журнал недоступен — локальный режим');
    LB = (function () {
      var K = 'bunker13.fallback';
      function l(){try{var a=JSON.parse(localStorage.getItem(K)||'[]');return Array.isArray(a)?a:[]}catch(e){return[]}}
      function p(a){try{localStorage.setItem(K,JSON.stringify(a.slice(-200)))}catch(e){}}
      return {version:'fallback',configured:function(){return false},pollSec:45,
        add:function(r){var a=l();a.push({n:r.name,s:r.score|0,w:r.wave|0,b:r.bosses|0,v:!!r.victory,t:Date.now(),d:'local'});p(a);return a},
        best:function(){var m=0;l().forEach(function(r){if(r.s>m)m=r.s});return m},
        top:function(){var by={};l().forEach(function(r){var k=r.n.toLowerCase();if(!by[k]||r.s>by[k].s)by[k]={n:r.n,s:r.s,b:r.b,v:r.v,runs:1,d:'local'}});
          var a=[];for(var k in by)a.push(by[k]);a.sort(function(x,y){return y.s-x.s});return a.slice(0,10)},
        mine:function(){return l().slice(-12).reverse()},
        submit:function(){return Promise.resolve({ok:false,error:'local'})},
        flush:function(){return Promise.resolve(0)},fetchTop:function(){return Promise.reject({code:'local'})},
        name:function(){return''},setName:function(){},device:function(){return'local'},
        exportJson:function(){},queueLen:function(){return 0}};
    })();
  }
  var BM = window.BunkerMusic || null;

  /* ============================ helpers ============================ */
  var TAU = 6.2832, Z = CFG.view.zoom;
  var W = 0, H = 0, CX = 0, CY = 0, DPR = 1, BR = 24, SR = 36;
  var COARSE = !!(window.matchMedia && window.matchMedia('(pointer:coarse)').matches);
  var PAD = COARSE ? CFG.view.tapPadCoarse : CFG.view.tapPadFine;
  var state = 'menu', G = null, pointers = {};
  var bg = null, feat = null, dust = [], steam = [], steamT = 0;
  var gHints = [], tapMem = { t:0, x:0, y:0, bunker:false, downAt:0, held:0 };

  function rnd(a,b){return a+Math.random()*(b-a)}
  function clamp(v,a,b){return v<a?a:v>b?b:v}
  function pick(a){return a[Math.floor(Math.random()*a.length)]}
  function shuffled(a){a=a.slice();for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),t=a[i];a[i]=a[j];a[j]=t}return a}
  function angDiff(a,b){var d=a-b;while(d>Math.PI)d-=TAU;while(d<-Math.PI)d+=TAU;return Math.abs(d)}
  function wrapAng(d){while(d>Math.PI)d-=TAU;while(d<-Math.PI)d+=TAU;return d}
  function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')}
  function lcg(seed){var s=seed>>>0;return function(){s=(s*1664525+1013904223)>>>0;return s/4294967296}}
  var toastT=null;
  function toast(m){var t=$('#toast');if(!t)return;t.textContent=m;t.classList.add('show');clearTimeout(toastT);toastT=setTimeout(function(){t.classList.remove('show')},2500)}
  function setText(sel,v){var el=$(sel);if(el&&el.textContent!==String(v))el.textContent=v}
  function setWidth(sel,v){var el=$(sel);if(el)el.style.width=clamp(v,0,100)+'%'}

  /* ============================ audio ============================ */
  var AC=null,master=null,muted=false;
  try{muted=localStorage.getItem('bunker13.mute')==='1'}catch(e){}
  function audio(){if(AC)return AC;try{AC=new(window.AudioContext||window.webkitAudioContext)();
    master=AC.createGain();master.gain.value=muted?0:CFG.audio.master;master.connect(AC.destination)}catch(e){}return AC}
  function unlockAudio(){var a=audio();if(a&&a.state==='suspended')a.resume().catch(function(){})}
  function tone(f0,f1,dur,type,vol){
    var a=audio();if(!a||muted)return;
    var o=a.createOscillator(),g=a.createGain();o.type=type||'square';
    o.frequency.setValueAtTime(f0,a.currentTime);
    o.frequency.exponentialRampToValueAtTime(Math.max(30,f1),a.currentTime+dur);
    g.gain.setValueAtTime(vol||.15,a.currentTime);g.gain.exponentialRampToValueAtTime(.001,a.currentTime+dur);
    o.connect(g);g.connect(master);o.start();o.stop(a.currentTime+dur+.02);
  }
  function noise(dur,vol,fc,type){
    var a=audio();if(!a||muted)return;
    var n=a.createBufferSource(),b=a.createBuffer(1,Math.max(1,a.sampleRate*dur),a.sampleRate),d=b.getChannelData(0);
    for(var i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*(1-i/d.length);
    n.buffer=b;var f=a.createBiquadFilter();f.type=type||'lowpass';f.frequency.value=fc||900;
    var g=a.createGain();g.gain.value=vol||.2;n.connect(f);f.connect(g);g.connect(master);n.start();
  }
  var sfx={
    shoot:function(){tone(300,90,.07,'square',.07);noise(.04,.05,2600)},
    buckshot:function(){noise(.13,.15,1800);tone(240,70,.1,'square',.08)},
    rocket:function(){tone(180,520,.22,'sawtooth',.1);noise(.24,.18,1100)},
    rocketBurn:function(){noise(.07,.05,2400,'highpass')},
    cyclone:function(){noise(.18,.15,1400);tone(180,520,.18,'sawtooth',.08)},
    turret:function(){tone(420,180,.05,'square',.04)},
    lance:function(){tone(1400,220,.24,'sawtooth',.14);noise(.2,.16,3200,'highpass')},
    nova:function(){tone(180,900,.3,'sine',.16);noise(.34,.2,1200)},
    gesture:function(){tone(1200,1600,.06,'triangle',.09);setTimeout(function(){tone(1600,2100,.07,'triangle',.08)},60)},
    deny:function(){tone(220,140,.12,'triangle',.08)},
    redWarn:function(){tone(760,420,.34,'square',.11);setTimeout(function(){tone(760,420,.34,'square',.1)},380)},
    redLaunch:function(){tone(120,60,.5,'sawtooth',.16);noise(.4,.16,420)},
    redImpact:function(){noise(.6,.34,320);tone(90,32,.6,'sawtooth',.26)},
    hit:function(){tone(500,260,.05,'square',.06)},
    crit:function(){tone(900,420,.07,'square',.08)},
    kill:function(){noise(.12,.16,1200);tone(220,60,.12,'sawtooth',.09)},
    boom:function(){noise(.16,.15,800);tone(160,50,.14,'sawtooth',.08)},
    hurt:function(){tone(120,50,.3,'sawtooth',.2);noise(.25,.18,500)},
    thorns:function(){tone(700,200,.18,'triangle',.1);noise(.16,.12,2000)},
    power:function(){tone(660,660,.08,'square',.1);setTimeout(function(){tone(990,990,.1,'square',.1)},90)},
    strike:function(){noise(.5,.28,700);tone(90,30,.5,'sawtooth',.22)},
    guardHit:function(){tone(880,520,.06,'square',.07)},
    guardBreak:function(){tone(1100,260,.2,'sawtooth',.12);noise(.22,.18,2600)},
    guardSpawn:function(){tone(420,860,.12,'triangle',.08)},
    shieldDown:function(){tone(900,180,.3,'sawtooth',.16);noise(.35,.24,2200)},
    shieldOn:function(){tone(300,900,.22,'sine',.13);noise(.2,.1,1600,'highpass')},
    shieldOff:function(){tone(880,240,.18,'sine',.1)},
    shieldBlock:function(){tone(1300,700,.07,'triangle',.09);noise(.06,.08,3000,'highpass')},
    bshot:function(){tone(220,80,.15,'sawtooth',.09)},
    eggLay:function(){tone(160,320,.16,'sine',.09)},
    hatch:function(){noise(.2,.16,1000);tone(300,90,.18,'sawtooth',.09)},
    eggBreak:function(){noise(.14,.14,1600);tone(520,160,.12,'square',.08)},
    beamCharge:function(){tone(120,900,.5,'sawtooth',.07)},
    beamFire:function(){noise(.4,.28,2400);tone(1200,120,.4,'sawtooth',.18)},
    mine:function(){tone(300,140,.1,'square',.06)},
    mineBurn:function(){tone(520,900,.09,'sawtooth',.05)},
    blink:function(){tone(1000,300,.12,'sine',.09)},
    phase:function(){tone(400,1200,.2,'sine',.07)},
    burrow:function(){noise(.22,.14,500);tone(180,70,.2,'sawtooth',.07)},
    spike:function(){tone(700,200,.1,'sawtooth',.08);noise(.08,.09,2200)},
    stasis:function(){tone(1200,400,.5,'sine',.12);noise(.4,.09,900)},
    emp:function(){noise(.35,.24,3000,'highpass');tone(1400,200,.3,'square',.12)},
    pulsar:function(){[520,780,1040,1560].forEach(function(f,i){setTimeout(function(){tone(f,f*1.4,.14,'sine',.1)},i*70)})},
    harvest:function(){[700,900,1200].forEach(function(f,i){setTimeout(function(){tone(f,f,.1,'triangle',.1)},i*70)})},
    wave:function(){tone(440,880,.14,'triangle',.09)},
    clear:function(){[523,659,784].forEach(function(f,i){setTimeout(function(){tone(f,f,.12,'triangle',.11)},i*110)})},
    dump:function(){tone(420,120,.12,'square',.09)},
    empty:function(){tone(260,90,.16,'triangle',.1)},
    penalty:function(){tone(200,130,.1,'triangle',.06)},
    halve:function(){tone(420,210,.12,'triangle',.07)},
    milestone:function(){[660,880,1100].forEach(function(f,i){setTimeout(function(){tone(f,f,.12,'triangle',.11)},i*80)})},
    superTel:function(){tone(200,1400,.9,'sawtooth',.09)},
    tap:function(){tone(760,980,.06,'triangle',.09)},
    rip:function(){noise(.14,.18,1500);tone(320,90,.12,'sawtooth',.1)},
    latch:function(){tone(180,260,.1,'sawtooth',.09)},
    chain:function(){[660,880,1100].forEach(function(f,i){setTimeout(function(){tone(f,f,.09,'triangle',.11)},i*70)})},
    weak:function(){tone(1200,300,.2,'sawtooth',.14);noise(.2,.18,2800)},
    golden:function(){[880,1100,1320,1760].forEach(function(f,i){setTimeout(function(){tone(f,f,.1,'triangle',.11)},i*60)})},
    comboBreak:function(){tone(300,120,.16,'triangle',.08)},
    fever:function(){tone(440,880,.2,'sawtooth',.11);setTimeout(function(){tone(660,1320,.2,'sawtooth',.09)},120)},
    comboMax:function(){[880,1174,1568].forEach(function(f,i){setTimeout(function(){tone(f,f,.18,'square',.12)},i*90)})},
    win:function(){[523,659,784,1046].forEach(function(f,i){setTimeout(function(){tone(f,f,.22,'triangle',.15)},i*150)})},
    over:function(){[330,262,196].forEach(function(f,i){setTimeout(function(){tone(f,f,.2,'triangle',.14)},i*175)})}
  };
  function buzz(p){try{if(navigator.vibrate)navigator.vibrate(p)}catch(e){}}

  /* ============================ derived ============================ */
  function perkL(id){return (G&&G.perks[id])||0}
  function waveCount(w){return CFG.waves.baseCount+w*CFG.waves.perWave}
  function spawnInt(w){return Math.max(CFG.waves.intMin,CFG.waves.intBase-w*CFG.waves.intPerWave)}
  function hpBonus(){return Math.floor((G.wave-1)/CFG.waves.hpStepEvery)*CFG.waves.hpStep}
  function bossLevel(){return Math.max(1,Math.round(G.wave/CFG.waves.bossEvery))}
  function tierOf(w){return w>=CFG.boss.tierWaves[1]?3:w>=CFG.boss.tierWaves[0]?2:1}
  function mult(){return Math.min(2.2,1+G.wave*.06+(G.bossWave?.15:0))}
  function stasisOn(){return G.timed.stasis>0}
  function harvestOn(){return G.timed.harvest>0}
  function freeShield(){return G.timed.pulsar>0}
  function msThreshold(k){var f=CFG.milestones.first,s=CFG.milestones.step;return k*f+s*k*(k-1)/2}
  function maxEnergy(){return CFG.shield.energyMax+25*perkL('energy')}
  function regenRate(){return CFG.shield.regen*(1+.25*perkL('reactor'))}
  function drainRate(){return freeShield()?0:CFG.shield.drain*(1-.15*perkL('shieldcap'))}
  function shieldHalf(){return CFG.shield.arc/2+.209*perkL('emitter')}
  function inArc(a){return angDiff(a,G.aim)<=shieldHalf()}
  function altCost(k){return Math.max(4,Math.round(CFG.alt[k].cost*(1-.15*perkL('capacitor'))))}
  function rocketAccel(){return CFG.weapons.rocket.accel*Z*(1+.3*perkL('afterburn'))}
  function rocketAcquire(){return CFG.weapons.rocket.acquire*Z*(1+.18*perkL('afterburn'))}
  function buffChance(){
    var B=CFG.buffs;if(G.wave<B.startWave)return 0;
    var t=Math.min(1,(G.wave-B.startWave)/Math.max(1,B.lastWave-B.startWave));
    return Math.min(B.chanceMax,B.chanceStart+(B.chanceMax-B.chanceStart)*t);
  }
  function tierAt(i){return Math.max(2,Math.round(CFG.combo.tiers[i].at*(1-.25*perkL('resonance'))))}
  function comboMax(){return tierAt(CFG.combo.tiers.length-1)}
  function feverAt(){return Math.max(6,Math.round(CFG.combo.feverAt*(1-.25*perkL('resonance'))))}
  function comboTier(){var x=-1;for(var i=0;i<CFG.combo.tiers.length;i++)if(G.combo>=tierAt(i))x=i;return x}
  function comboMul(){var m=1;for(var i=0;i<CFG.combo.tiers.length;i++)if(G.combo>=tierAt(i))m=CFG.combo.tiers[i].mul;return m}
  function feverOn(){return G.combo>=feverAt()}
  function addCombo(){
    G.combo++;var i=comboTier();
    if(i>G.comboTier){
      G.comboTier=i;var m=CFG.combo.tiers[i].mul;
      floater(CX,CY-BR-42,'КОМБО ×'+m,'#ffd75e',true);
      if(m>=3){sfx.comboMax();floater(CX,CY-BR-64,'МАКСИМУМ ×3','#ff2d4f',true);
        G.rings.push({x:CX,y:CY,r:BR+14,life:.55,max:.55,col:'#ff2d4f'});buzz([25,20,45])}
      else if(m>=2)sfx.fever();else sfx.power();
      buzz(20);
    }
  }
  function flashBadge(cls){var el=$('#bd-combo');if(!el)return;el.classList.remove(cls);void el.offsetWidth;el.classList.add(cls)}
  function halveCombo(){if(G.combo<=0)return;G.combo=Math.floor(G.combo/2);G.comboTier=comboTier();sfx.halve();flashBadge('halved')}
  function breakCombo(){if(G.combo>0){G.combo=0;G.comboTier=-1;sfx.comboBreak();flashBadge('broken')}}
  function clearPointers(){pointers={}}

  function fresh(){
    return {t:0,score:0,kills:0,hp:CFG.bunker.hp,maxHp:CFG.bunker.maxHp,wave:1,bossWave:false,phase:'combat',
      toSpawn:waveCount(1),spawnT:.9,stim:0,flash:0,shake:0,aim:-Math.PI/2,hitstop:0,
      energy:CFG.shield.energyMax,shield:false,altCd:0,novaCd:0,redT:rnd(CFG.red.interval[0],CFG.red.interval[1]),
      milestone:0,pendingChoices:0,afterChoice:'resume',bossApproach:0,postBossT:0,bossBag:[],lastBoss:null,
      boost:null,boostAmmo:0,volleys:{},vseq:0,combo:0,comboTier:-1,chain:{n:0,t:0},
      timed:{stasis:0,harvest:0,pulsar:0},turretT:1.8,leechKills:0,regenT:0,cT:7,oT:10,
      boss:null,bossesKilled:0,victory:false,
      enemies:[],bullets:[],eshots:[],reds:[],redTel:[],lances:[],novas:[],mines:[],eggs:[],beams:[],
      crates:[],latched:[],pending:[],parts:[],floats:[],rings:[],perks:{}};
  }

  /* ==================== периметр поля для босса ==================== */
  function bossExtent(b){
    var e=b.r;
    if(b.gc)e=Math.max(e,b.r+b.gc.gap+b.gc.r);
    if(b.type==='prism'){var T=CFG.boss.types.prism;e=Math.max(e,b.r+T.crGap*Z+T.crR*Z)}
    return e+CFG.boss.path.margin;
  }
  function bossRing(b){var ext=bossExtent(b);return{a:Math.max(28,W/2-ext),b:Math.max(24,H/2-ext)}}
  function ringPerimeter(ring){return 2*Math.PI*Math.sqrt((ring.a*ring.a+ring.b*ring.b)/2)*1.06}
  function pathPoint(ring,u,shrink){
    var p=2/CFG.boss.path.exponent,t=u*TAU,ct=Math.cos(t),st=Math.sin(t);
    var sx=ct<0?-1:1,sy=st<0?-1:1;
    return {x:CX+sx*Math.pow(Math.abs(ct),p)*ring.a*shrink,y:CY+sy*Math.pow(Math.abs(st),p)*ring.b*shrink};
  }
  function minShrink(b,ring){
    var need=BR+b.r+CFG.boss.path.minGap;
    return clamp(need/Math.max(1,Math.min(ring.a,ring.b)),CFG.boss.path.shrinkFloor,.92);
  }
  function placeBoss(b,dt){
    var ring=bossRing(b);b.ring=ring;b.minShrink=minShrink(b,ring);
    b.shrink=Math.max(b.minShrink,1-b.lap*CFG.boss.path.lapShrink);
    var p=pathPoint(ring,b.u,b.shrink),px=b.x,py=b.y;
    b.x=p.x;b.y=p.y;
    if(dt>0){b.vx=(b.x-px)/dt;b.vy=(b.y-py)/dt}
    b.radius=Math.hypot(b.x-CX,b.y-CY);b.angle=Math.atan2(b.y-CY,b.x-CX);
  }
  function bossSpeed(b){
    var B=CFG.boss,T=b.cfg,fast=(b.p2||b.p>=2);
    var sp=fast?B.path.speedP2:B.path.speed;
    if(b.type==='cruiser')sp*=fast?(T.strafeMulP2||1.4):(T.strafeMul||1.1);
    if(b.type==='brood')sp*=(T.orbitMul||.85);
    if(b.type==='omega')sp*=fast?(T.speedMulP2||1.4):(T.speedMul||1.1);
    return sp*Z;
  }
  function advanceBoss(b,dt){
    var ring=bossRing(b),perim=Math.max(120,ringPerimeter(ring)*b.shrink);
    var before=b.u;
    b.u+=bossSpeed(b)*dt/perim;
    if(Math.floor(b.u)>Math.floor(before))b.lap+=1;
    b.u=b.u%1;placeBoss(b,dt);
  }

  /* ==================== фон: база сверху ==================== */
  function buildBackdrop(){
    var P=CFG.base;
    bg=document.createElement('canvas');
    bg.width=Math.max(1,Math.round(W));bg.height=Math.max(1,Math.round(H));
    var b=bg.getContext('2d'),R=lcg(20260713);
    feat={beacons:[],vents:[],radar:null,reactor:null};
    b.fillStyle=P.floor;b.fillRect(0,0,W,H);
    for(var m=0;m<240;m++){
      var mx=R()*W,my=R()*H,mr=18+R()*90,a=.02+R()*.05;
      var mg=b.createRadialGradient(mx,my,0,mx,my,mr),dark=R()<.62;
      mg.addColorStop(0,dark?'rgba(3,6,10,'+a+')':'rgba(60,84,116,'+(a*.7)+')');
      mg.addColorStop(1,'rgba(0,0,0,0)');
      b.fillStyle=mg;b.beginPath();b.arc(mx,my,mr,0,TAU);b.fill();
    }
    var cell=P.plateSize,cols=Math.ceil(W/cell)+1,rows=Math.ceil(H/cell)+1;
    for(var ry=0;ry<rows;ry++)for(var rx=0;rx<cols;rx++){
      var x=rx*cell,y=ry*cell,v=R();
      b.fillStyle=v<.16?P.plateAlt:(v<.3?P.plateWarm:P.plate);
      b.globalAlpha=.55+R()*.35;b.fillRect(x+1,y+1,cell-2,cell-2);b.globalAlpha=1;
      b.strokeStyle=P.seam;b.lineWidth=1;b.strokeRect(x+.5,y+.5,cell-1,cell-1);
      b.fillStyle=P.bolt;
      [[7,7],[cell-7,7],[7,cell-7],[cell-7,cell-7]].forEach(function(o){
        b.globalAlpha=.5;b.beginPath();b.arc(x+o[0],y+o[1],1.5,0,TAU);b.fill();b.globalAlpha=1});
      var kind=R();
      if(kind<.10){
        b.fillStyle=P.grate;b.fillRect(x+10,y+10,cell-20,cell-20);
        b.strokeStyle='rgba(90,120,155,.20)';b.lineWidth=1;
        for(var s=14;s<cell-12;s+=6){b.beginPath();b.moveTo(x+11,y+s);b.lineTo(x+cell-11,y+s);b.stroke()}
        b.strokeStyle=P.seam;b.strokeRect(x+10.5,y+10.5,cell-21,cell-21);
        if(R()<.5)feat.vents.push({x:x+cell/2,y:y+cell/2,r:cell*.32});
      } else if(kind<.16){
        b.save();b.beginPath();b.rect(x+8,y+8,cell-16,cell-16);b.clip();
        for(var d=-cell;d<cell*2;d+=14){
          b.fillStyle=(d/14)%2?'rgba(255,176,32,.16)':'rgba(12,18,26,.5)';
          b.beginPath();b.moveTo(x+d,y+cell);b.lineTo(x+d+8,y);b.lineTo(x+d+16,y);b.lineTo(x+d+8,y+cell);b.closePath();b.fill()}
        b.restore();
        b.strokeStyle='rgba(255,176,32,.22)';b.lineWidth=1;b.strokeRect(x+8.5,y+8.5,cell-17,cell-17);
      } else if(kind<.22){
        b.strokeStyle='rgba(67,200,255,.16)';b.lineWidth=1.4;
        b.beginPath();b.arc(x+cell/2,y+cell/2,cell*.26,0,TAU);b.stroke();
        b.beginPath();b.moveTo(x+cell/2-cell*.34,y+cell/2);b.lineTo(x+cell/2+cell*.34,y+cell/2);
        b.moveTo(x+cell/2,y+cell/2-cell*.34);b.lineTo(x+cell/2,y+cell/2+cell*.34);b.stroke();
      } else if(kind<.27){
        b.save();b.translate(x+cell/2,y+cell/2);b.rotate(Math.floor(R()*4)*Math.PI/2);
        b.fillStyle=P.stencil;b.globalAlpha=.4;
        b.font='700 '+Math.round(cell*.26)+'px "JetBrains Mono",monospace';b.textAlign='center';b.textBaseline='middle';
        b.fillText(pick(['13','B-7','A2','04','C-9','▲','⌁']),0,0);b.restore();b.globalAlpha=1;
      }
    }
    function pipe(x1,y1,x2,y2,w){
      var ang=Math.atan2(y2-y1,x2-x1),len=Math.hypot(x2-x1,y2-y1);
      b.save();b.translate(x1,y1);b.rotate(ang);
      b.fillStyle='rgba(2,4,8,.5)';b.fillRect(0,-w/2+4,len,w);
      var pg=b.createLinearGradient(0,-w/2,0,w/2);
      pg.addColorStop(0,P.pipeRim);pg.addColorStop(.42,P.pipe);pg.addColorStop(1,'#0a1017');
      b.fillStyle=pg;b.fillRect(0,-w/2,len,w);
      b.strokeStyle='rgba(120,155,195,.14)';b.lineWidth=1;b.strokeRect(.5,-w/2+.5,len-1,w-1);
      for(var j=26;j<len;j+=64){b.fillStyle=P.pipeRim;b.globalAlpha=.75;b.fillRect(j,-w/2-2,7,w+4);b.globalAlpha=1}
      var vx=len*(.3+R()*.4);
      b.fillStyle='#1d2836';b.beginPath();b.arc(vx,0,w*.72,0,TAU);b.fill();
      b.strokeStyle='rgba(255,158,61,.35)';b.lineWidth=1.6;b.beginPath();b.arc(vx,0,w*.5,0,TAU);b.stroke();
      for(var k=0;k<4;k++){var ka=k*Math.PI/2;b.beginPath();b.moveTo(vx,0);
        b.lineTo(vx+Math.cos(ka)*w*.5,Math.sin(ka)*w*.5);b.stroke()}
      b.restore();
    }
    for(var p=0;p<P.pipeRuns;p++){
      var horiz=R()<.5,off=(.12+R()*.76);
      if(horiz){var yy=Math.round(H*off);pipe(-10,yy,W+10,yy+(R()<.5?0:18),10+R()*8)}
      else{var xx=Math.round(W*off);pipe(xx,-10,xx+(R()<.5?0:18),H+10,10+R()*8)}
    }
    for(var c=0;c<P.containers;c++){
      var cw=34+R()*46,ch=26+R()*34,cx2=20+R()*Math.max(1,W-cw-40),cy2=20+R()*Math.max(1,H-ch-40);
      if(Math.hypot(cx2+cw/2-CX,cy2+ch/2-CY)<BR*4.2)continue;
      b.save();b.translate(cx2,cy2);b.rotate(Math.floor(R()*4)*Math.PI/2);
      b.fillStyle='rgba(2,4,8,.55)';b.fillRect(5,6,cw,ch);
      b.fillStyle=R()<.5?'#16202c':'#1a2130';b.fillRect(0,0,cw,ch);
      b.strokeStyle='rgba(120,155,195,.18)';b.lineWidth=1;b.strokeRect(.5,.5,cw-1,ch-1);
      b.strokeStyle='rgba(120,155,195,.10)';
      for(var r2=6;r2<cw-4;r2+=7){b.beginPath();b.moveTo(r2,3);b.lineTo(r2,ch-3);b.stroke()}
      b.fillStyle='rgba(255,158,61,.18)';b.fillRect(cw*.3,ch*.34,cw*.4,ch*.32);
      b.strokeStyle='rgba(255,176,32,.3)';b.strokeRect(cw*.3,ch*.34,cw*.4,ch*.32);
      b.restore();
      if(R()<.5)feat.beacons.push({x:cx2+cw*.5,y:cy2+ch*.5,c:R()<.5?'#ff4d61':'#ffb020',p:R()*TAU});
    }
    for(var t2=0;t2<P.tanks;t2++){
      var tr=18+R()*20,tx=tr+16+R()*Math.max(1,W-2*tr-32),ty=tr+16+R()*Math.max(1,H-2*tr-32);
      if(Math.hypot(tx-CX,ty-CY)<BR*4.6)continue;
      b.fillStyle='rgba(2,4,8,.55)';b.beginPath();b.arc(tx+5,ty+6,tr,0,TAU);b.fill();
      var tg=b.createRadialGradient(tx-tr*.35,ty-tr*.35,tr*.1,tx,ty,tr);
      tg.addColorStop(0,'#22303f');tg.addColorStop(1,P.tank);
      b.fillStyle=tg;b.beginPath();b.arc(tx,ty,tr,0,TAU);b.fill();
      b.strokeStyle='rgba(120,155,195,.2)';b.lineWidth=1.4;b.beginPath();b.arc(tx,ty,tr-1,0,TAU);b.stroke();
      b.strokeStyle='rgba(120,155,195,.12)';b.beginPath();b.arc(tx,ty,tr*.62,0,TAU);b.stroke();
      b.fillStyle='#0e1620';b.beginPath();b.arc(tx,ty,tr*.26,0,TAU);b.fill();
      b.strokeStyle='rgba(155,236,58,.25)';b.beginPath();b.arc(tx,ty,tr*.26,0,TAU);b.stroke();
    }
    var rr=Math.min(W,H)*.11;
    feat.reactor={x:W*.14,y:H*.82,r:rr};
    b.fillStyle='rgba(2,4,8,.5)';b.beginPath();b.arc(W*.14+4,H*.82+5,rr,0,TAU);b.fill();
    b.fillStyle='#0f1823';b.beginPath();b.arc(W*.14,H*.82,rr,0,TAU);b.fill();
    b.strokeStyle='rgba(127,233,255,.22)';b.lineWidth=2;
    b.beginPath();b.arc(W*.14,H*.82,rr*.86,0,TAU);b.stroke();
    b.beginPath();b.arc(W*.14,H*.82,rr*.5,0,TAU);b.stroke();
    b.strokeStyle='rgba(127,233,255,.14)';b.lineWidth=1.4;
    for(var sp2=0;sp2<8;sp2++){var sa=sp2*TAU/8;
      b.beginPath();b.moveTo(W*.14+Math.cos(sa)*rr*.5,H*.82+Math.sin(sa)*rr*.5);
      b.lineTo(W*.14+Math.cos(sa)*rr*.86,H*.82+Math.sin(sa)*rr*.86);b.stroke()}
    var dr=Math.min(W,H)*.10;
    feat.radar={x:W*.87,y:H*.17,r:dr};
    b.fillStyle='rgba(2,4,8,.5)';b.beginPath();b.arc(W*.87+4,H*.17+5,dr,0,TAU);b.fill();
    b.fillStyle='#101a25';b.beginPath();b.arc(W*.87,H*.17,dr,0,TAU);b.fill();
    b.strokeStyle='rgba(67,200,255,.20)';b.lineWidth=1.4;
    for(var q=1;q<=3;q++){b.beginPath();b.arc(W*.87,H*.17,dr*q/3,0,TAU);b.stroke()}
    b.beginPath();b.moveTo(W*.87-dr,H*.17);b.lineTo(W*.87+dr,H*.17);
    b.moveTo(W*.87,H*.17-dr);b.lineTo(W*.87,H*.17+dr);b.stroke();
    feat.beacons.push({x:W*.87,y:H*.17,c:'#7fe9ff',p:.4});
    if(P.padRings){
      b.save();
      b.strokeStyle='rgba(255,215,94,.13)';b.lineWidth=3;b.beginPath();b.arc(CX,CY,BR*4.6,0,TAU);b.stroke();
      b.strokeStyle='rgba(67,200,255,.12)';b.lineWidth=1.6;b.beginPath();b.arc(CX,CY,BR*3.2,0,TAU);b.stroke();
      b.setLineDash([10,12]);b.strokeStyle='rgba(255,215,94,.10)';
      b.beginPath();b.arc(CX,CY,BR*6.1,0,TAU);b.stroke();b.setLineDash([]);
      for(var tk=0;tk<24;tk++){
        var ta=tk*TAU/24,r1=BR*4.6,r2=r1+(tk%6===0?12:6);
        b.strokeStyle=tk%6===0?'rgba(255,215,94,.28)':'rgba(255,215,94,.13)';b.lineWidth=tk%6===0?2.4:1.2;
        b.beginPath();b.moveTo(CX+Math.cos(ta)*r1,CY+Math.sin(ta)*r1);
        b.lineTo(CX+Math.cos(ta)*r2,CY+Math.sin(ta)*r2);b.stroke();
      }
      b.fillStyle='rgba(255,215,94,.16)';
      b.font='700 '+Math.round(BR*.9)+'px "JetBrains Mono",monospace';b.textAlign='center';
      b.fillText('PAD 13',CX,CY-BR*5.4);b.fillText('KEEP CLEAR',CX,CY+BR*6.0);
      b.restore();
    }
    for(var st2=0;st2<16;st2++){
      var sx2=R()*W,sy2=R()*H,sr2=10+R()*34;
      var sg=b.createRadialGradient(sx2,sy2,0,sx2,sy2,sr2);
      sg.addColorStop(0,'rgba(2,4,8,.5)');sg.addColorStop(1,'rgba(2,4,8,0)');
      b.fillStyle=sg;b.beginPath();b.arc(sx2,sy2,sr2,0,TAU);b.fill();
    }
    for(var ac=0;ac<7;ac++){
      var ax=R()*W,ay=R()*H,ar=12+R()*26;
      if(Math.hypot(ax-CX,ay-CY)<BR*4)continue;
      var ag=b.createRadialGradient(ax,ay,0,ax,ay,ar);
      ag.addColorStop(0,'rgba(155,236,58,.09)');ag.addColorStop(1,'rgba(155,236,58,0)');
      b.fillStyle=ag;b.beginPath();b.arc(ax,ay,ar,0,TAU);b.fill();
    }
    var vg=b.createRadialGradient(CX,CY,Math.min(W,H)*.24,CX,CY,Math.max(W,H)*.8);
    vg.addColorStop(0,'rgba(0,0,0,0)');vg.addColorStop(1,'rgba(0,0,0,.74)');
    b.fillStyle=vg;b.fillRect(0,0,W,H);
    dust=[];
    for(var dd=0;dd<CFG.base.dust;dd++)dust.push({x:Math.random()*W,y:Math.random()*H,
      r:.6+Math.random()*1.5,vx:6+Math.random()*14,vy:-4-Math.random()*10,a:.06+Math.random()*.16});
    steam=[];steamT=0;
  }
  function resize(){
    var r=cv.getBoundingClientRect();if(r.width<10)return;
    DPR=Math.min(window.devicePixelRatio||1,COARSE?1.5:2);
    W=r.width;H=r.height;cv.width=Math.round(W*DPR);cv.height=Math.round(H*DPR);
    ctx.setTransform(DPR,0,0,DPR,0,0);CX=W/2;CY=H/2;
    BR=Math.round(clamp(Math.min(W,H)*CFG.bunker.rFactor,CFG.bunker.rMin,CFG.bunker.rMax)*Z);
    SR=BR+CFG.shield.gap*Z;
    buildBackdrop();
    if(G&&G.boss){G.boss.ring=bossRing(G.boss);placeBoss(G.boss,0)}
  }
  window.addEventListener('resize',resize);
  function drawBaseLive(now,dt){
    if(!feat)return;
    var P=CFG.base;
    if(feat.reactor){
      var rp=.4+.28*Math.sin(now/720);
      ctx.save();ctx.globalAlpha=rp*.5;ctx.strokeStyle=P.glow;ctx.lineWidth=2;
      ctx.beginPath();ctx.arc(feat.reactor.x,feat.reactor.y,feat.reactor.r*.68,0,TAU);ctx.stroke();
      ctx.globalAlpha=rp*.14;ctx.fillStyle=P.glow;
      ctx.beginPath();ctx.arc(feat.reactor.x,feat.reactor.y,feat.reactor.r*.46,0,TAU);ctx.fill();ctx.restore();
    }
    if(feat.radar){
      ctx.save();ctx.translate(feat.radar.x,feat.radar.y);ctx.rotate((now/2800)%TAU);
      var rg=ctx.createLinearGradient(0,0,feat.radar.r,0);
      rg.addColorStop(0,'rgba(127,233,255,.22)');rg.addColorStop(1,'rgba(127,233,255,0)');
      ctx.fillStyle=rg;ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,feat.radar.r,-.24,.24);ctx.closePath();ctx.fill();
      ctx.restore();
    }
    for(var i=0;i<feat.beacons.length;i++){
      var bc=feat.beacons[i],a=.28+.5*Math.abs(Math.sin(now/430+bc.p));
      ctx.save();ctx.globalAlpha=a;ctx.fillStyle=bc.c;
      ctx.beginPath();ctx.arc(bc.x,bc.y,2.2,0,TAU);ctx.fill();
      ctx.globalAlpha=a*.22;ctx.beginPath();ctx.arc(bc.x,bc.y,7.5,0,TAU);ctx.fill();ctx.restore();
    }
    steamT-=dt;
    if(steamT<=0&&feat.vents.length){steamT=CFG.base.steamEvery;
      var v=pick(feat.vents);steam.push({x:v.x+rnd(-6,6),y:v.y+rnd(-6,6),r:v.r*.4,life:1.5,max:1.5})}
    for(var s=steam.length-1;s>=0;s--){
      var st=steam[s];st.life-=dt;st.r+=dt*16;
      if(st.life<=0){steam.splice(s,1);continue}
      ctx.save();ctx.globalAlpha=(st.life/st.max)*.13;
      var sg=ctx.createRadialGradient(st.x,st.y,0,st.x,st.y,st.r);
      sg.addColorStop(0,'rgba(200,225,255,.9)');sg.addColorStop(1,'rgba(200,225,255,0)');
      ctx.fillStyle=sg;ctx.beginPath();ctx.arc(st.x,st.y,st.r,0,TAU);ctx.fill();ctx.restore();
    }
    ctx.save();
    for(var d=0;d<dust.length;d++){
      var du=dust[d];du.x+=du.vx*dt;du.y+=du.vy*dt;
      if(du.x>W+4)du.x=-4;if(du.y<-4)du.y=H+4;
      ctx.globalAlpha=du.a;ctx.fillStyle='#cfe4ff';
      ctx.beginPath();ctx.arc(du.x,du.y,du.r,0,TAU);ctx.fill();
    }
    ctx.restore();
  }

  /* ============================ fx & score ============================ */
  function burst(x,y,col,n,spd){
    if(G.parts.length>CFG.fx.partCap)return;
    n=Math.round(n*(COARSE?CFG.fx.coarseMul:1));
    for(var i=0;i<n;i++){var a=Math.random()*TAU,v=(spd||90)*(.4+Math.random()*.8);
      G.parts.push({x:x,y:y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:.5+Math.random()*.3,max:.8,col:col,r:1.4+Math.random()*2.4})}
  }
  function puff(x,y,col,ang,spread,speed){
    if(G.parts.length>CFG.fx.partCap)return;
    var a=ang+rnd(-spread,spread),v=speed*(.5+Math.random()*.7);
    G.parts.push({x:x,y:y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:.22+Math.random()*.2,max:.42,col:col,r:1+Math.random()*1.8});
  }
  function floater(x,y,txt,col,big){G.floats.push({x:x,y:y,txt:txt,col:col,life:big?1.4:.9,max:big?1.4:.9,big:!!big})}
  function addScore(d,x,y,label,col){
    G.score+=d;
    if(label)floater(x,y,label,col||(d<0?'#ff4d61':'#ffd75e'));
    if(d<0)sfx.penalty();
    if(d>0&&state==='play'){
      while(G.score>=msThreshold(G.milestone+1)){
        G.milestone++;G.pendingChoices++;
        floater(CX,CY-BR-58,'ТРОФЕЙ ЗА '+msThreshold(G.milestone)+' ОЧКОВ','#ffd75e',true);
        G.rings.push({x:CX,y:CY,r:BR+6,life:.5,max:.5,col:'#ffd75e'});sfx.milestone();buzz(25);
      }
    }
  }
  function killScore(base,x,y,tag){
    var m=comboMul()*(harvestOn()?CFG.timed.harvest.mul:1),v=Math.round(base*m);
    addScore(v,x,y,'+'+v+(tag?' '+tag:''),'#ffd75e');return v;
  }
  function hitstop(t){G.hitstop=Math.max(G.hitstop,t)}
  function segDist(px,py,x1,y1,x2,y2){
    var dx=x2-x1,dy=y2-y1,l2=dx*dx+dy*dy;
    if(l2<1e-6)return Math.hypot(px-x1,py-y1);
    var t=clamp(((px-x1)*dx+(py-y1)*dy)/l2,0,1);
    return Math.hypot(px-(x1+dx*t),py-(y1+dy*t));
  }

  /* ============================ щит ============================ */
  function setShield(on,quiet){
    if(G.shield===on)return;
    G.shield=on;
    if(on){clearPointers();if(!quiet){sfx.shieldOn();buzz(25);
      G.rings.push({x:CX,y:CY,r:SR,life:.4,max:.4,col:'#7fe9ff'});
      floater(CX,CY-SR-12,'ЩИТ '+Math.round(shieldHalf()*2*180/Math.PI)+'°','#7fe9ff')}}
    else if(!quiet){sfx.shieldOff();floater(CX,CY-SR-12,'ЩИТ ОПУЩЕН','#93a3c4')}
    updateShieldHud();updateActionHud();
  }
  function toggleShield(){
    if(state!=='play'||G.phase!=='combat')return;
    if(G.shield){setShield(false);return}
    if(G.energy<CFG.shield.minStart){floater(CX,CY-SR-12,'МАЛО ЭНЕРГИИ','#ffb020');sfx.deny();return}
    setShield(true);
  }
  function shieldKill(e){
    killScore(e.pts,e.x,e.y-12,'ЩИТ');addCombo();G.kills++;
    if(perkL('vamp'))G.energy=Math.min(maxEnergy(),G.energy+2*perkL('vamp'));
    burst(e.x,e.y,'#7fe9ff',12,120);G.rings.push({x:e.x,y:e.y,r:6,life:.25,max:.25,col:'#7fe9ff'});
    sfx.shieldBlock();hitstop(CFG.hitstop.shield);
    var i=G.enemies.indexOf(e);if(i>=0)G.enemies.splice(i,1);
  }

  /* ============================ альт-огонь ============================ */
  function canSpend(cost){
    if(state!=='play'||G.phase!=='combat')return false;
    if(G.shield){floater(CX,CY-SR-12,'ЩИТ ГЛУШИТ ОГОНЬ','#ffb020');sfx.deny();return false}
    if(G.energy<cost){floater(CX,CY-SR-12,'МАЛО ЭНЕРГИИ','#ffb020');sfx.deny();return false}
    return true;
  }
  function fireLance(x,y){
    if(state!=='play'||G.phase!=='combat')return;
    var cost=altCost('lance');
    if(G.altCd>0||!canSpend(cost))return;
    var ang=Math.atan2(y-CY,x-CX);G.aim=ang;
    G.energy-=cost;G.altCd=CFG.alt.lance.cd;
    var len=Math.max(W,H)*1.3,x2=CX+Math.cos(ang)*len,y2=CY+Math.sin(ang)*len;
    var x1=CX+Math.cos(ang)*BR*.9,y1=CY+Math.sin(ang)*BR*.9;
    G.lances.push({x1:x1,y1:y1,x2:x2,y2:y2,life:.3,max:.3,w:CFG.alt.lance.width*Z});
    var w=CFG.alt.lance.width*Z,dmg=CFG.alt.lance.dmg+perkL('dmg'),i;
    for(i=G.enemies.length-1;i>=0;i--){var e=G.enemies[i];if(e.st==='burrow')continue;
      if(segDist(e.x,e.y,x1,y1,x2,y2)<w/2+e.r)damage(e,dmg,e.x,e.y)}
    for(i=G.eshots.length-1;i>=0;i--){var s=G.eshots[i];if(segDist(s.x,s.y,x1,y1,x2,y2)<w/2+s.r)destroyShot(i)}
    for(i=G.mines.length-1;i>=0;i--){var mn=G.mines[i];if(segDist(mn.x,mn.y,x1,y1,x2,y2)<w/2+mn.r)killMine(i,false)}
    for(i=G.eggs.length-1;i>=0;i--){var eg=G.eggs[i];if(segDist(eg.x,eg.y,x1,y1,x2,y2)<w/2+eg.r)killEgg(i)}
    var b=G.boss;
    if(b&&!b.dying){
      if(b.guards.length)for(i=b.guards.length-1;i>=0;i--){var g=b.guards[i];
        if(segDist(g.x,g.y,x1,y1,x2,y2)<w/2+g.r)damageGuard(b,i,dmg,g.x,g.y)}
      if(b.crystals.length)for(i=b.crystals.length-1;i>=0;i--){var cr=b.crystals[i];
        if(segDist(cr.x,cr.y,x1,y1,x2,y2)<w/2+cr.r)damageCr(b,i,dmg,cr.x,cr.y)}
      if(G.boss&&segDist(b.x,b.y,x1,y1,x2,y2)<w/2+b.r)damageBoss(dmg,b.x,b.y);
    }
    for(i=0;i<10;i++){var t=i/10;burst(x1+(x2-x1)*t*.5,y1+(y2-y1)*t*.5,'#ffd9a0',2,90)}
    floater(CX+Math.cos(ang)*(BR+22),CY+Math.sin(ang)*(BR+22),'−'+cost,'#ff9e3d');
    sfx.lance();G.shake=Math.max(G.shake,5);hitstop(CFG.hitstop.lance);buzz(20);updateActionHud();
  }
  function fireNova(){
    if(state!=='play'||G.phase!=='combat')return;
    var cost=altCost('nova');
    if(G.novaCd>0)return;
    if(G.shield)setShield(false,true);
    if(!canSpend(cost))return;
    G.energy-=cost;G.novaCd=CFG.alt.nova.cd;
    var R=CFG.alt.nova.radius*Z,dmg=CFG.alt.nova.dmg+perkL('dmg'),push=CFG.alt.nova.push*Z,i;
    G.novas.push({life:.55,max:.55,R:R});
    for(i=G.enemies.length-1;i>=0;i--){
      var e=G.enemies[i];if(e.st==='burrow')continue;
      var d=Math.hypot(e.x-CX,e.y-CY);
      if(d<R+e.r){var a=Math.atan2(e.y-CY,e.x-CX);e.x+=Math.cos(a)*push;e.y+=Math.sin(a)*push;damage(e,dmg,e.x,e.y)}
    }
    for(i=G.eshots.length-1;i>=0;i--){var s=G.eshots[i];if(Math.hypot(s.x-CX,s.y-CY)<R+s.r)destroyShot(i)}
    for(i=G.mines.length-1;i>=0;i--){var mn=G.mines[i];if(Math.hypot(mn.x-CX,mn.y-CY)<R+mn.r)killMine(i,false)}
    var b=G.boss;
    if(b&&!b.dying){
      if(b.guards.length)for(i=b.guards.length-1;i>=0;i--){var g=b.guards[i];
        if(Math.hypot(g.x-CX,g.y-CY)<R+g.r)damageGuard(b,i,dmg,g.x,g.y)}
      if(b.crystals.length)for(i=b.crystals.length-1;i>=0;i--){var cr=b.crystals[i];
        if(Math.hypot(cr.x-CX,cr.y-CY)<R+cr.r)damageCr(b,i,dmg,cr.x,cr.y)}
      if(G.boss&&Math.hypot(b.x-CX,b.y-CY)<R+b.r)damageBoss(dmg,b.x,b.y);
    }
    burst(CX,CY,'#b06bff',26,220);
    floater(CX,CY-SR-14,'НОВА −'+cost,'#b06bff',true);
    sfx.nova();G.shake=Math.max(G.shake,8);hitstop(CFG.hitstop.nova);buzz([25,15,35]);updateActionHud();
  }

  /* ============================ красные снаряды ============================ */
  function redCap(){return G.bossWave?CFG.red.bossMax:CFG.red.max}
  function redInterval(){var r=G.bossWave?CFG.red.bossInterval:CFG.red.interval;return rnd(r[0],r[1])}
  function spawnRedTell(){
    var p=edgePoint();
    G.redTel.push({x:p.x,y:p.y,t:CFG.red.telegraph,dur:CFG.red.telegraph});
    floater(CX,CY-BR-52,'⚠ КРАСНЫЙ ЗАЛП','#ff2d4f',true);
    sfx.redWarn();buzz([40,30,40]);
  }
  function spawnRed(x,y){
    var a=Math.atan2(CY-y,CX-x);
    G.reds.push({x:x,y:y,px:x,py:y,vx:Math.cos(a)*CFG.red.speed*Z,vy:Math.sin(a)*CFG.red.speed*Z,
      r:CFG.red.r*Z,ph:Math.random()*TAU});
    sfx.redLaunch();
  }
  function absorbRed(i){
    var s=G.reds[i];G.reds.splice(i,1);
    G.energy=Math.max(0,G.energy-CFG.red.absorbCost);
    killScore(CFG.red.absorbPts,s.x,s.y-14,'ПЕРЕХВАТ');addCombo();
    burst(s.x,s.y,'#7fe9ff',24,180);burst(s.x,s.y,'#ff2d4f',12,120);
    G.rings.push({x:s.x,y:s.y,r:12,life:.5,max:.5,col:'#7fe9ff'});
    floater(s.x,s.y-30,'ЩИТ ПОГЛОТИЛ','#7fe9ff');
    sfx.shieldDown();hitstop(CFG.hitstop.red);buzz(35);G.shake=Math.max(G.shake,7);
  }
  function redImpact(i){
    var s=G.reds[i];G.reds.splice(i,1);
    G.flash=Math.max(G.flash,.95);G.shake=18;
    burst(s.x,s.y,'#ff2d4f',34,220);burst(CX,CY,'#ff9e3d',20,160);
    G.rings.push({x:CX,y:CY,r:BR,life:.6,max:.6,col:'#ff2d4f'});
    damageBunker(CFG.red.dmg,CX,CY,true);
    floater(CX,CY-BR-76,'ПРОБОЙ СТЕНЫ −'+CFG.red.dmg,'#ff2d4f',true);
    sfx.redImpact();buzz([120,60,140]);
  }
  function updateReds(dt){
    var i;
    for(i=G.redTel.length-1;i>=0;i--){var T=G.redTel[i];T.t-=dt;if(T.t<=0){spawnRed(T.x,T.y);G.redTel.splice(i,1)}}
    for(i=G.reds.length-1;i>=0;i--){
      var s=G.reds[i];s.px=s.x;s.py=s.y;s.ph+=dt*3;
      s.x+=s.vx*dt;s.y+=s.vy*dt;
      var d=Math.hypot(s.x-CX,s.y-CY),a=Math.atan2(s.y-CY,s.x-CX);
      if(G.shield&&inArc(a)&&d<SR+s.r){absorbRed(i);continue}
      if(d<BR+s.r*.55){redImpact(i);continue}
      if(d>Math.max(W,H)*1.4)G.reds.splice(i,1);
    }
  }

  /* ============================ spawns ============================ */
  function makeEnemy(kind,x,y){
    var d=CFG.enemies[kind],hp=d.hp+hpBonus();
    var e={kind:kind,x:x,y:y,ph:Math.random()*TAU,flash:0,buffed:false,r:d.r*Z,hp:hp,maxHp:hp,
      spd:d.spd*Z,dmg:d.dmg,pts:d.pts,fireT:(d.fireInt||0)*Math.random(),stopRange:(d.stopRange||0)*Z,
      fireInt:d.fireInt||0,shotSpd:(d.shotSpd||0)*Z,shotDmg:d.shotDmg||0,shotR:(d.shotR||0)*Z,
      orbitR:(d.orbitR||0)*Z,orbitDir:Math.random()<.5?-1:1,
      buff:null,shield:0,regenT:0,slow:0,golden:false,elite:false,st:'walk',stT:0,cycles:0,
      broodT:d.broodInt||0,broodLeft:d.broodMax||0};
    if(kind!=='over'&&kind!=='clinger'&&kind!=='drone'&&kind!=='muta'&&G.wave>=CFG.buffs.startWave&&Math.random()<buffChance()){
      var k=pick(Object.keys(CFG.buffs.types)),t=CFG.buffs.types[k];e.buff=k;
      if(t.spdMul)e.spd*=t.spdMul;
      if(t.hpBonus){e.maxHp+=t.hpBonus;e.hp+=t.hpBonus}
      if(t.dmgBonus)e.dmg+=t.dmgBonus;
      if(t.shield)e.shield=t.shield;
      e.pts=Math.round(e.pts*CFG.buffs.ptsMul);
    }
    return e;
  }
  function unlocked(){var u=CFG.waves.unlocks,o=[];for(var k in u)if(k!=='over'&&G.wave>=u[k])o.push(k);return o}
  function edgePoint(){var a=Math.random()*TAU,rad=Math.max(W,H)*.62+40;return{x:CX+Math.cos(a)*rad,y:CY+Math.sin(a)*rad}}
  function spawnForWave(){
    var kind,roll=Math.random();
    if(G.wave>=CFG.clinger.unlock&&roll<CFG.clinger.weight)kind='clinger';
    else if(G.wave>=CFG.lurker.unlock&&roll<CFG.clinger.weight+CFG.lurker.weight)kind='lurker';
    else{var ks=unlocked();kind=ks.length?pick(ks):'zerg'}
    var p=edgePoint(),dur=CFG.telegraph.wave*(1+.6*perkL('scan'));
    G.pending.push({t:dur,dur:dur,x:p.x,y:p.y,kind:kind});
  }
  function spawnOverlord(){
    var left=Math.random()<.5,y=40+Math.random()*Math.max(60,H-80),e=makeEnemy('over',left?-40:W+40,y);
    e.baseY=y;e.vx=(left?1:-1)*CFG.enemies.over.spd*Z;e.spd=0;
    if(Math.random()<CFG.golden.chance){e.golden=true;e.vx*=1.25}
    G.enemies.push(e);
  }
  function spawnDrone(b){
    var e=makeEnemy('drone',clamp(b.x+rnd(-30,30),12,W-12),clamp(b.y+rnd(-30,30),12,H-12));
    G.enemies.push(e);burst(e.x,e.y,'#43c8ff',8,80);sfx.mine();
  }
  function countDrones(){var n=0;for(var i=0;i<G.enemies.length;i++)if(G.enemies[i].kind==='drone')n++;return n}
  function spawnCrate(x,y,forceOrbit){
    var k=pick(CFG.crates.pool),c={kind:k,ttl:CFG.crates.ttl+2*perkL('magnet'),age:0,ph:Math.random()*TAU,px:0,py:0,mode:'drift'},m=CFG.crates.margin;
    if(x!==undefined){c.mode='orbit';c.ang=Math.atan2(y-CY,x-CX);c.rad=Math.max(60,Math.hypot(x-CX,y-CY));
      c.av=rnd(CFG.crates.orbitSpd[0],CFG.crates.orbitSpd[1])*(Math.random()<.5?-1:1)}
    else{
      var roll=Math.random();
      if(roll<.4){c.mode='drift';var side=Math.floor(Math.random()*4),sp=rnd(CFG.crates.drift[0],CFG.crates.drift[1]);
        if(side===0){c.x=-20;c.y=rnd(m,Math.max(m+1,H-m));c.vx=sp;c.vy=rnd(-12,12)}
        else if(side===1){c.x=W+20;c.y=rnd(m,Math.max(m+1,H-m));c.vx=-sp;c.vy=rnd(-12,12)}
        else if(side===2){c.x=rnd(m,Math.max(m+1,W-m));c.y=-20;c.vx=rnd(-12,12);c.vy=sp}
        else{c.x=rnd(m,Math.max(m+1,W-m));c.y=H+20;c.vx=rnd(-12,12);c.vy=-sp}}
      else if(roll<.72||forceOrbit){c.mode='orbit';c.ang=Math.random()*TAU;
        c.rad=Math.min(W,H)*rnd(CFG.crates.orbitR[0],CFG.crates.orbitR[1]);
        c.av=rnd(CFG.crates.orbitSpd[0],CFG.crates.orbitSpd[1])*(Math.random()<.5?-1:1)}
      else{c.mode='zig';c.x=rnd(m,Math.max(m+1,W-m));c.y=rnd(m,Math.max(m+1,H-m));
        var za=Math.random()*TAU,zs=rnd(CFG.crates.zig[0],CFG.crates.zig[1]);
        c.vx=Math.cos(za)*zs;c.vy=Math.sin(za)*zs}
    }
    if(c.mode==='orbit'){c.x=CX+Math.cos(c.ang)*c.rad;c.y=CY+Math.sin(c.ang)*c.rad}
    c.px=c.x;c.py=c.y;G.crates.push(c);
  }
  function shotAng(x,y,ang,spd,dmg,r,kind){
    G.eshots.push({arc:false,kind:kind||'spit',x:x,y:y,px:x,py:y,vx:Math.cos(ang)*spd,vy:Math.sin(ang)*spd,r:r,dmg:dmg});sfx.bshot()}
  function shotAt(x,y,spd,dmg,r,kind){shotAng(x,y,Math.atan2(CY-y,CX-x),spd,dmg,r,kind)}
  function arcShot(x,y,off,dur,dmg,r){
    var mx=(x+CX)/2,my=(y+CY)/2,dx=CX-x,dy=CY-y,d=Math.hypot(dx,dy)||1;
    G.eshots.push({arc:true,kind:'arc',x:x,y:y,px:x,py:y,x0:x,y0:y,cx:mx-dy/d*off*d,cy:my+dx/d*off*d,
      t:0,dur:dur,r:r,dmg:dmg,vx:0,vy:0});
  }
  function orbShot(x,y,spd,dmg,r){
    var a=Math.atan2(CY-y,CX-x);
    G.eshots.push({arc:false,kind:'orb',homing:true,x:x,y:y,px:x,py:y,vx:Math.cos(a)*spd,vy:Math.sin(a)*spd,spd:spd,r:r,dmg:dmg});sfx.bshot()}
  function spikeRing(x,y,n,spd,dmg,rot){
    for(var i=0;i<n;i++)shotAng(x,y,i/n*TAU+(rot||0),spd,dmg,CFG.lurker.spikeR*Z,'spike');sfx.spike()}
  function destroyShot(i){var s=G.eshots[i];G.eshots.splice(i,1);
    killScore(CFG.score.enemyShot,s.x,s.y-10);addCombo();burst(s.x,s.y,'#9bec3a',8,90);sfx.hit()}
  function mineCfg(b){return (b&&b.type==='omega')?CFG.boss.types.omega:CFG.boss.types.cruiser}
  function spawnMine(b){
    var T=mineCfg(b),a=Math.atan2(CY-b.y,CX-b.x)+rnd(-.5,.5),sp=T.mineSpd*Z;
    G.mines.push({x:b.x,y:b.y,px:b.x,py:b.y,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp,spd:sp,
      hp:T.mineHp,maxHp:T.mineHp,r:T.mineR*Z,flash:0,ph:Math.random()*TAU,heat:0,puffT:0,
      accel:(T.mineAccel||0)*Z,max:(T.mineSpdMax||T.mineSpd*2)*Z,acq:(T.mineAcquire||260)*Z});
    sfx.mine();
  }
  function killMine(i,tapped){
    var m=G.mines[i],pts=mineCfg(G.boss).minePts;
    G.mines.splice(i,1);killScore(pts,m.x,m.y-12,'МИНА');addCombo();burst(m.x,m.y,'#ff9e3d',12,110);sfx.guardBreak();
    if(tapped){hitstop(CFG.hitstop.shot);buzz(12)}
  }
  function spawnEgg(b){
    var T=CFG.boss.types.brood,hp=T.eggHp+(b.tier>=2?2:0);
    for(var k=0;k<10;k++){
      var a=Math.random()*TAU,d=rnd(34,T.eggSpread*Z),x=clamp(b.x+Math.cos(a)*d,22,W-22),y=clamp(b.y+Math.sin(a)*d,22,H-22);
      if(Math.hypot(x-CX,y-CY)<BR+40)continue;
      G.eggs.push({x:x,y:y,hp:hp,maxHp:hp,r:T.eggR*Z,t:0,dur:b.p2?T.hatchP2:T.hatch,flash:0,ph:Math.random()*TAU});
      sfx.eggLay();burst(x,y,'#9bec3a',6,60);return;
    }
  }
  function killEgg(i){var e=G.eggs[i];G.eggs.splice(i,1);
    killScore(CFG.boss.types.brood.eggPts,e.x,e.y-12,'КЛАДКА');addCombo();
    burst(e.x,e.y,'#9bec3a',14,120);sfx.eggBreak();hitstop(CFG.hitstop.egg);buzz(18)}
  function hatchEgg(i){
    var e=G.eggs[i],T=CFG.boss.types.brood,HB=T.hatchBuff;G.eggs.splice(i,1);
    var n=(G.boss&&G.boss.tier>=2)?3:T.hatchCount;
    for(var k=0;k<n;k++){
      var kind=(G.wave>=4&&Math.random()<.4)?'bane':'zerg',c=makeEnemy(kind,e.x+rnd(-12,12),e.y+rnd(-12,12));
      c.hp+=HB.hp;c.maxHp+=HB.hp;c.spd*=HB.spdMul;c.dmg+=HB.dmg;c.pts=Math.round(c.pts*HB.ptsMul);c.elite=true;
      G.enemies.push(c);
    }
    floater(e.x,e.y-14,'ЭЛИТНЫЙ ВЫВОДОК','#ff4d61');
    if(G.boss&&G.boss.type==='brood'){G.boss.hp=Math.min(G.boss.maxHp,G.boss.hp+T.healOnHatch);
      floater(G.boss.x,G.boss.y-G.boss.r-14,'+'+T.healOnHatch+' МАТКЕ','#9bec3a')}
    burst(e.x,e.y,'#9bec3a',14,120);sfx.hatch();
  }

  /* ============================ боссы ============================ */
  function bossName(type){
    var N=CFG.bossNames[type]||CFG.bossNames.warden;
    return{p:N.roots?(pick(N.roots)+pick(N.suf)):pick(N.first),e:pick(N.ep)};
  }
  function nextBossType(){
    var B=CFG.boss,lvl=bossLevel();
    if(lvl>=B.victoryLevel)return B.types.omega?'omega':'warden';
    var pool=B.rotation;
    if(!B.randomOrder)return pool[(lvl-1)%pool.length];
    if(!G.bossBag.length){
      G.bossBag=shuffled(pool);
      if(G.lastBoss&&G.bossBag.length>1&&G.bossBag[0]===G.lastBoss){var t=G.bossBag[0];G.bossBag[0]=G.bossBag[1];G.bossBag[1]=t}
    }
    var ty=G.bossBag.shift();G.lastBoss=ty;return ty;
  }
  function bossHP(lvl,wave,type){
    var B=CFG.boss,T=B.types[type];
    return Math.round((B.hpBase+B.hpPer*(lvl-1))*(T.hpMul||1)*B.tierMul[tierOf(wave)-1]*(1+B.hpWaveScale*Math.max(0,wave-3)));
  }
  function guardR(b){return b.r+b.gc.gap}
  function placeGuard(b,g){var R=guardR(b);g.x=b.x+Math.cos(g.angle)*R;g.y=b.y+Math.sin(g.angle)*R}
  function makeGuard(b,a){return{angle:a,hp:b.gc.hp,maxHp:b.gc.hp,r:b.gc.r,flash:0,x:0,y:0}}
  function crR(b){return b.r+CFG.boss.types.prism.crGap*Z}
  function placeCr(b,c){var R=crR(b);c.x=b.x+Math.cos(c.angle)*R;c.y=b.y+Math.sin(c.angle)*R}

  function spawnBoss(){
    var B=CFG.boss,idx=bossLevel(),type=nextBossType(),T=B.types[type],hp=bossHP(idx,G.wave,type);
    var nm=bossName(type==='omega'?'prism':type);
    var b={type:type,cfg:T,level:idx,tier:tierOf(G.wave),color:T.color,
      name:type==='omega'?'ОМЕГА':nm.p,epithet:type==='omega'?'Конец Смены':nm.e,
      u:Math.random(),lap:0,shrink:1,minShrink:.4,ring:null,x:CX,y:CY,vx:0,vy:0,radius:0,angle:0,
      hp:hp,maxHp:hp,r:B.r*Z,flash:0,p2:false,p:1,ph:0,stunT:0,exposeT:0,dying:false,deathT:0,deathFx:0,final:false,
      contactT:B.contactInt,minionT:B.minionInt,shieldDown:false,droneT:B.droneInt,
      guards:[],crystals:[],gc:null,volleyN:0,broadT:T.broadInt||5,bileT:T.bileInt||7,
      beam:null,beamsLeft:0,beamCd:2.4,mineT:T.mineInt||3.4,core:0,
      weak:0,weakCd:6,eggT:1.6,crT:T.crRespawn||7,blinkT:T.blinkInt||4.5,phaseT:0,phaseCd:T.phaseCd||6,orbT:1.6,
      superT:8,superTel:0,superKind:0,superIdx:0,spiral2:0};
    if(type==='warden'){
      b.gc={hp:T.guardHp,r:T.guardR*Z,gap:T.guardGap*Z,spin:T.guardSpin,pts:T.guardPts};
      for(var i=0;i<T.guardStart;i++)b.guards.push(makeGuard(b,i*(TAU/T.guardStart)));
    } else if(type==='omega'){
      b.gc={hp:T.guardHp,r:T.guardR*Z,gap:T.guardGap*Z,spin:T.guardSpin,pts:T.guardPts};
      for(var j=0;j<T.guards;j++)b.guards.push(makeGuard(b,j*(TAU/T.guards)));
    } else if(type==='prism'){
      var chp=T.crHp+(b.tier>=2?3:0);
      for(var k=0;k<T.crCount;k++)b.crystals.push({angle:k*(TAU/T.crCount),hp:chp,maxHp:chp,r:T.crR*Z,flash:0,x:0,y:0});
    }
    G.boss=b;placeBoss(b,0);
    for(i=0;i<b.guards.length;i++)placeGuard(b,b.guards[i]);
    for(i=0;i<b.crystals.length;i++)placeCr(b,b.crystals[i]);
    floater(CX,CY-70,(type==='omega'?'ОМЕГА · Конец Смены':nm.p+' · '+nm.e).toUpperCase(),T.color,true);
    floater(CX,CY+BR+34,T.hint+(b.tier>1?' · ТИР '+b.tier:''),T.color);
    sfx.strike();buzz(60);G.shake=Math.max(G.shake,8);updateBossBar(true);
  }
  function spawnBossSafe(){
    try{spawnBoss()}
    catch(err){
      console.error('[bunker13] spawnBoss:',err);
      var B=CFG.boss,T=B.types.warden,hp=B.hpBase+B.hpPer*(bossLevel()-1);
      G.boss={type:'warden',cfg:T,level:bossLevel(),tier:1,color:T.color,name:'СТРАЖ',epithet:'резервный профиль',
        u:0,lap:0,shrink:1,minShrink:.4,ring:null,x:CX,y:CY,vx:0,vy:0,radius:0,angle:0,
        hp:hp,maxHp:hp,r:B.r*Z,flash:0,p2:false,p:1,ph:0,stunT:0,exposeT:0,dying:false,deathT:0,deathFx:0,final:false,
        contactT:B.contactInt,minionT:B.minionInt,shieldDown:false,droneT:99,guards:[],crystals:[],volleyN:0,
        broadT:5,bileT:7,beam:null,beamsLeft:0,beamCd:2.4,mineT:3.4,core:0,weak:0,weakCd:6,eggT:1.6,crT:7,
        blinkT:4.5,phaseT:0,phaseCd:6,orbT:1.6,superT:8,superTel:0,superKind:0,superIdx:0,spiral2:0,
        gc:{hp:T.guardHp,r:T.guardR*Z,gap:T.guardGap*Z,spin:T.guardSpin,pts:T.guardPts}};
      placeBoss(G.boss,0);
      for(var i=0;i<T.guardStart;i++){var g=makeGuard(G.boss,i*(TAU/T.guardStart));placeGuard(G.boss,g);G.boss.guards.push(g)}
      updateBossBar(true);
    }
  }
  function arcVolley(b,T){
    var n=(b.p2||b.p===3)?(T.arcShotsP2||T.arcShots):T.arcShots,
        dur=(b.p2||b.p===3)?(T.shotDurP2||T.shotDur):T.shotDur,
        spiral=(b.type==='warden'&&b.tier>=3)?b.volleyN*.35:0;
    for(var k=0;k<n;k++)arcShot(b.x,b.y,(k-(n-1)/2)*T.arcOff+spiral,dur,T.shotDmg,T.shotR*Z);
    b.volleyN++;sfx.bshot();
  }
  function broadside(b,T){
    var base=Math.atan2(CY-b.y,CX-b.x);
    for(var k=-1;k<=1;k++)shotAng(b.x,b.y,base+k*.28,(T.broadSpd||80)*Z,T.broadDmg||1,7*Z,'spit');
  }
  function startBeam(b,T,mul){
    b.beam={t:0,dur:((b.p2||b.p===3)?(T.beamChargeP2||T.beamCharge):T.beamCharge)*(mul||1)};
    sfx.beamCharge();floater(b.x,b.y-b.r-18,'ЗАРЯД ЛУЧА','#ff9e3d');
  }
  function resolveBeam(b,T){
    var ang=Math.atan2(b.y-CY,b.x-CX);
    G.beams.push({x1:b.x,y1:b.y,x2:CX,y2:CY,life:.32,max:.32,col:'#ff9e3d'});
    if(G.shield&&inArc(ang)){
      floater(CX,CY-SR-14,'ЛУЧ ПОГЛОЩЁН','#7fe9ff');
      burst(CX+Math.cos(ang)*SR,CY+Math.sin(ang)*SR,'#7fe9ff',16,140);
      sfx.shieldDown();G.energy=Math.max(0,G.energy-12);
    } else damageBunker(T.beamDmg,CX,CY);
    sfx.beamFire();G.shake=Math.max(G.shake,12);buzz([40,30,60]);
    b.beam=null;b.core=0;
    if(b.beamsLeft>0){b.beamsLeft--;startBeam(b,T,.6)}
    else{b.beamCd=(b.p2||b.p===3)?(T.beamCdP2||T.beamCd):T.beamCd;
      if((b.tier>=3||b.type==='omega')&&T.expose){b.exposeT=T.expose;floater(b.x,b.y-b.r-30,'ЯДРО ОТКРЫТО','#ffd75e')}}
  }
  function execSuper(b,kind){
    if(kind===0){spikeRing(b.x,b.y,8,95*Z,1,0);b.spiral2=.4}
    else if(kind===1){for(var i=0;i<5;i++){var p=edgePoint();arcShot(p.x,p.y,rnd(-.3,.3),2.2,2,9*Z)}}
    else{for(var j=0;j<6;j++){var q=edgePoint();shotAng(q.x,q.y,Math.atan2(CY-q.y,CX-q.x),130*Z,2,8*Z,'spit')}
      G.flash=Math.max(G.flash,.5)}
    G.shake=Math.max(G.shake,9);sfx.strike();buzz(40);
    floater(CX,CY-BR-72,'SUPER: '+CFG.boss.supers.names[kind],'#ff4d61',true);
  }
  function omegaPhase(b,p){
    b.p=p;
    for(var i=0;i<b.guards.length;i++)spikeRing(b.guards[i].x,b.guards[i].y,6,80*Z,1);
    b.guards.length=0;b.beam=null;b.core=0;
    G.rings.push({x:b.x,y:b.y,r:b.r,life:.6,max:.6,col:'#ffd75e'});
    floater(b.x,b.y-b.r-28,'ФАЗА '+p,'#ff4d61',true);sfx.strike();buzz(50);G.shake=Math.max(G.shake,10);
    if(p===2){b.beamCd=1.6;b.mineT=2;b.droneT=2}
    if(p===3){b.blinkT=2;b.orbT=1;b.phaseCd=4}
  }
  function updateBoss(dt){
    var b=G.boss;if(!b)return;
    var B=CFG.boss,T=b.cfg,i;
    if(b.dying){
      b.deathT-=dt;b.ph+=dt*10;b.deathFx-=dt;
      if(b.deathFx<=0){
        b.deathFx=.12;
        burst(b.x+rnd(-b.r,b.r),b.y+rnd(-b.r,b.r),pick([b.color,'#ffd75e','#ff4d61']),10,130);
        G.rings.push({x:b.x,y:b.y,r:b.r*(.3+Math.random()*.7),life:.3,max:.3,col:b.color});
        G.shake=Math.max(G.shake,4);sfx.boom();
      }
      if(b.deathT<=0){
        burst(b.x,b.y,b.color,30,190);burst(b.x,b.y,'#ffd75e',24,150);
        G.rings.push({x:b.x,y:b.y,r:b.r,life:.6,max:.6,col:'#ffd75e'});
        G.shake=14;sfx.strike();buzz(80);
        var fin=b.final;G.boss=null;G.postBossT=B.choiceDelay;updateBossBar(true);
        if(fin)victory();
      }
      return;
    }
    b.ph+=dt*4;if(b.flash>0)b.flash-=dt;
    if(b.exposeT>0)b.exposeT=Math.max(0,b.exposeT-dt);
    if(b.stunT>0){b.stunT-=dt;if(b.stunT<0)b.stunT=0;placeBoss(b,0);
      for(i=0;i<b.guards.length;i++)placeGuard(b,b.guards[i]);
      for(i=0;i<b.crystals.length;i++)placeCr(b,b.crystals[i]);return}
    if(b.type!=='omega'&&!b.p2&&b.hp<=b.maxHp*B.phase2At){
      b.p2=true;floater(b.x,b.y-b.r-28,'ФАЗА 2 · БРОНЯ УКРЕПЛЕНА','#ff4d61',true);
      G.rings.push({x:b.x,y:b.y,r:12,life:.5,max:.5,col:'#ff4d61'});sfx.strike();buzz(50);G.shake=Math.max(G.shake,10);
    }
    if(b.type==='omega'){
      if(b.p===1&&b.hp<=b.maxHp*B.omegaP2)omegaPhase(b,2);
      else if(b.p===2&&b.hp<=b.maxHp*B.omegaP3)omegaPhase(b,3);
      b.superT-=dt;
      if(b.superT<=0&&b.superTel<=0){b.superTel=B.supers.tel;b.superKind=b.superIdx%3;b.superIdx++;
        sfx.superTel();floater(b.x,b.y-b.r-42,'⚠ '+B.supers.names[b.superKind],'#ff4d61',true)}
      if(b.superTel>0){b.superTel-=dt;if(b.superTel<=0){execSuper(b,b.superKind);b.superT=B.supers.interval}}
      if(b.spiral2>0){b.spiral2-=dt;if(b.spiral2<=0)spikeRing(b.x,b.y,8,95*Z,1,.39)}
    }
    advanceBoss(b,dt);
    if(b.type==='warden'||(b.type==='omega'&&b.p===1)){
      var Tw=b.type==='omega'?B.types.omega:T;
      var spin=(b.p2||b.p===3)?(Tw.guardSpinP2||Tw.guardSpin):Tw.guardSpin;
      for(i=0;i<b.guards.length;i++){var g=b.guards[i];g.angle+=spin*dt;if(g.flash>0)g.flash-=dt;placeGuard(b,g)}
      b.guardT=(b.guardT||Tw.guardInt||4)-dt;
      if(b.guardT<=0){
        b.guardT=b.p2?(Tw.guardIntP2||Tw.guardInt||4):(Tw.guardInt||4);
        if(b.guards.length<(Tw.guardMax||Tw.guards||5)){
          var ng=makeGuard(b,Math.random()*TAU);placeGuard(b,ng);b.guards.push(ng);b.shieldDown=false;
          burst(ng.x,ng.y,'#7fe9ff',8,70);sfx.guardSpawn();
        }
      }
      if(b.type==='warden'){
        if(b.weak>0){b.weak-=dt;if(b.weak<0)b.weak=0}
        else{b.weakCd-=dt;if(b.weakCd<=0){b.weak=b.tier>=3?1.6:Tw.weakDur;b.weakCd=rnd(Tw.weakCd[0],Tw.weakCd[1]);
          sfx.guardSpawn();floater(b.x,b.y-guardR(b)-12,'ЯДРО ОТКРЫТО','#7fe9ff')}}
      }
      b.fireT=(b.fireT||2)-dt;
      if(b.fireT<=0){b.fireT=(b.p2||b.p===3)?(Tw.fireIntP2||Tw.fireInt):Tw.fireInt;arcVolley(b,Tw)}
    } else if(b.type==='brood'){
      b.eggT-=dt;if(b.eggT<=0){b.eggT=b.p2?T.eggIntP2:T.eggInt;if(G.eggs.length<T.eggMax)spawnEgg(b)}
      if(b.tier>=3){b.bileT-=dt;if(b.bileT<=0){b.bileT=T.bileInt;spikeRing(b.x,b.y,8,85*Z,1);
        floater(b.x,b.y-b.r-16,'ЖЁЛЧНЫЙ ЗАЛП','#9bec3a')}}
    } else if(b.type==='cruiser'||(b.type==='omega'&&b.p===2)){
      var Tc=b.type==='omega'?B.types.omega:T;
      if(b.beam){b.beam.t+=dt;b.core=1;if(b.beam.t>=b.beam.dur)resolveBeam(b,Tc)}
      else{b.core=0;b.beamCd-=dt;if(b.beamCd<=0){b.beamsLeft=(b.tier>=3||b.type==='omega')?1:0;startBeam(b,Tc,1)}}
      b.mineT-=dt;
      if(b.mineT<=0){b.mineT=(b.p2||b.p===3)?(Tc.mineIntP2||Tc.mineInt):Tc.mineInt;
        spawnMine(b);if(b.tier>=2||b.type==='omega')spawnMine(b)}
      b.broadT-=dt;if(b.broadT<=0){b.broadT=(b.p2||b.p===3)?(Tc.broadIntP2||Tc.broadInt):Tc.broadInt;broadside(b,Tc)}
      b.droneT-=dt;if(b.droneT<=0){b.droneT=(b.p2||b.p===3)?B.droneIntP2:B.droneInt;if(countDrones()<B.droneMax)spawnDrone(b)}
    } else if(b.type==='prism'||(b.type==='omega'&&b.p===3)){
      var Tp=b.type==='omega'?B.types.omega:T;
      var cs=(b.p2||b.p===3)?(Tp.crSpinP2||Tp.crSpin||1.5):(Tp.crSpin||1.5);
      for(i=0;i<b.crystals.length;i++){var cr=b.crystals[i];cr.angle+=cs*dt;if(cr.flash>0)cr.flash-=dt;placeCr(b,cr)}
      if(b.crystals.length){
        b.crT-=dt;
        if(b.crT<=0){
          b.crT=Tp.crRespawn||7;
          if(b.crystals.length<(Tp.crCount||4)){
            var chp=Tp.crHp+(b.tier>=2?3:0);
            var nc={angle:Math.random()*TAU,hp:chp,maxHp:chp,r:Tp.crR*Z,flash:0,x:0,y:0};
            placeCr(b,nc);b.crystals.push(nc);b.shieldDown=false;burst(nc.x,nc.y,'#b06bff',8,70);sfx.guardSpawn();
          }
        }
      }
      b.blinkT-=dt;
      if(b.blinkT<=0){
        b.blinkT=(b.p2||b.p===3)?(Tp.blinkIntP2||Tp.blinkInt):Tp.blinkInt;
        G.rings.push({x:b.x,y:b.y,r:b.r,life:.4,max:.4,col:'#b06bff'});
        b.u=Math.random();placeBoss(b,0);
        for(i=0;i<b.crystals.length;i++)placeCr(b,b.crystals[i]);
        G.rings.push({x:b.x,y:b.y,r:8,life:.4,max:.4,col:'#b06bff'});sfx.blink();
        if(b.tier>=2||b.type==='omega'){orbShot(b.x,b.y,Tp.orbSpd*Z,Tp.orbDmg,Tp.orbR*Z);orbShot(b.x,b.y,Tp.orbSpd*Z,Tp.orbDmg,Tp.orbR*Z)}
      }
      if(b.phaseT>0){b.phaseT-=dt;if(b.phaseT<=0){b.phaseT=0;
        if(b.tier>=3||b.type==='omega'){b.stunT=Tp.stun;floater(b.x,b.y-b.r-20,'ОГЛУШЕНА','#ffd75e')}}}
      else{b.phaseCd-=dt;if(b.phaseCd<=0){
        b.phaseT=(b.p2||b.p===3)?(Tp.phaseDur+(b.tier>=3?.6:0)):Tp.phaseDur;
        b.phaseCd=(b.p2||b.p===3)?(Tp.phaseCdP2||Tp.phaseCd):Tp.phaseCd;
        sfx.phase();floater(b.x,b.y-b.r-20,'ФАЗА','#b06bff')}}
      b.orbT-=dt;if(b.orbT<=0){b.orbT=(b.p2||b.p===3)?(Tp.orbIntP2||Tp.orbInt):Tp.orbInt;
        orbShot(b.x,b.y,Tp.orbSpd*Z,Tp.orbDmg,Tp.orbR*Z)}
    }
    var d=Math.hypot(CX-b.x,CY-b.y),ang=Math.atan2(b.y-CY,b.x-CX);
    if(G.shield&&inArc(ang)&&d<SR+b.r*.6){
      b.contactT-=dt;
      if(b.contactT<=0){
        b.contactT=B.contactInt;damageBoss(2,b.x,b.y);
        b.lap=Math.max(0,b.lap-CFG.shield.pushBack*10);placeBoss(b,0);
        G.energy=Math.max(0,G.energy-6);
        burst(CX+Math.cos(ang)*SR,CY+Math.sin(ang)*SR,'#7fe9ff',12,120);sfx.shieldBlock();
      }
    } else b.contactT=Math.min(b.contactT,B.contactInt);
    b.minionT-=dt;
    if(b.minionT<=0){
      b.minionT=(b.p2||b.p===3)?B.minionIntP2:B.minionInt;
      var ks=unlocked(),k2=ks.length?pick(ks):'zerg',hard=(b.type==='brood'&&b.tier>=3)||b.type==='omega';
      if(k2==='muta'||k2==='drone'||(!hard&&(k2==='queen'||k2==='hydra'||k2==='lurker')))k2=Math.random()<.5?'zerg':'bane';
      var du=CFG.telegraph.minion*(1+.6*perkL('scan'));
      G.pending.push({t:du,dur:du,x:clamp(b.x+rnd(-26,26),12,W-12),y:clamp(b.y+rnd(-26,26),12,H-12),kind:k2});
    }
  }
  function damageGuard(b,i,d,hx,hy){
    var g=b.guards[i];if(!g)return;
    g.hp-=d;g.flash=.12;sfx.guardHit();burst(hx,hy,'#7fe9ff',5,70);
    if(g.hp<=0){
      b.guards.splice(i,1);
      if((b.type==='warden'&&b.tier>=2)||b.type==='omega')spikeRing(hx,hy,6,80*Z,1);
      killScore(b.gc.pts,hx,hy-12,'СТРАЖ');addCombo();burst(hx,hy,'#7fe9ff',16,130);sfx.guardBreak();buzz(25);
      if(!b.guards.length&&!b.shieldDown){
        b.shieldDown=true;
        var bonus=b.type==='omega'?CFG.boss.types.omega.downPts:CFG.boss.types.warden.downPts;
        addScore(bonus,b.x,b.y-guardR(b)-16,'ЩИТ ПАЛ +'+bonus,'#7fe9ff');
        G.rings.push({x:b.x,y:b.y,r:guardR(b),life:.5,max:.5,col:'#7fe9ff'});
        sfx.shieldDown();buzz([30,20,30]);G.shake=Math.max(G.shake,8);
      }
    }
  }
  function damageCr(b,i,d,hx,hy){
    var c=b.crystals[i];if(!c)return;
    c.hp-=d;c.flash=.12;sfx.guardHit();burst(hx,hy,'#b06bff',5,70);
    if(c.hp<=0){
      b.crystals.splice(i,1);if(b.tier>=2)spikeRing(hx,hy,6,80*Z,1);
      killScore(CFG.boss.types.prism.crPts,hx,hy-12,'КРИСТАЛЛ');addCombo();
      burst(hx,hy,'#b06bff',16,130);sfx.guardBreak();buzz(25);
      if(!b.crystals.length&&!b.shieldDown){
        b.shieldDown=true;var pts=CFG.boss.types.prism.downPts;
        addScore(pts,b.x,b.y-crR(b)-16,'ПРИЗМА ОТКРЫТА +'+pts,'#b06bff');
        G.rings.push({x:b.x,y:b.y,r:crR(b),life:.5,max:.5,col:'#b06bff'});sfx.shieldDown();G.shake=Math.max(G.shake,8);
      }
    }
  }
  function bossArmored(b){
    if(!b||b.dying)return false;
    if(b.type==='cruiser'||(b.type==='omega'&&b.p===2)){
      if(b.exposeT>0)return false;
      if(b.beam&&!b.p2&&b.p===1)return false;
      return true;
    }
    return false;
  }
  function damageBoss(d,hx,hy){
    var b=G.boss;if(!b||b.dying)return;
    if((b.type==='prism'||(b.type==='omega'&&b.p===3))&&b.phaseT>0){floater(b.x,b.y-b.r-12,'ФАЗА','#b06bff');sfx.guardHit();return}
    if(b.type==='brood'&&G.eggs.length>0)d=Math.min(d,b.cfg.armorEggs);
    if(bossArmored(b))d=Math.max(1,d-(b.tier>=2?(b.cfg.armorT2||b.cfg.armor||2):(b.cfg.armor||1)));
    if(b.p2||b.p>=2)d=Math.max(1,Math.round(d*CFG.boss.p2Resist));
    b.hp-=d;b.flash=.12;sfx.hit();burst(hx,hy,b.color,5,80);
    if(b.hp<=0)killBoss();
  }
  function killBoss(){
    var b=G.boss;if(!b||b.dying)return;
    b.dying=true;b.deathT=CFG.boss.death;b.deathFx=0;b.beam=null;b.core=0;b.phaseT=0;b.stunT=0;
    if(b.level>=CFG.boss.victoryLevel)b.final=true;
    G.bossesKilled++;G.kills++;killScore(CFG.boss.pts,b.x,b.y-18);addCombo();
    floater(b.x,b.y-b.r-24,'БОСС УНИЧТОЖЕН','#ffd75e',true);
    for(var i=G.eggs.length-1;i>=0;i--)burst(G.eggs[i].x,G.eggs[i].y,'#9bec3a',8,90);
    for(var j=G.mines.length-1;j>=0;j--)burst(G.mines[j].x,G.mines[j].y,'#ff9e3d',8,90);
    for(var k=G.enemies.length-1;k>=0;k--)if(G.enemies[k].kind==='drone'){burst(G.enemies[k].x,G.enemies[k].y,'#43c8ff',8,90);G.enemies.splice(k,1)}
    G.eggs.length=0;G.mines.length=0;
    sfx.strike();buzz([60,40,60]);G.shake=Math.max(G.shake,10);updateBossBar(true);
  }
  function bossHit(bo,bl){
    if(bo.dying)return null;
    var outer=bo.r+46*Z+bl.r;
    if(Math.hypot(bl.x-bo.x,bl.y-bo.y)>outer&&Math.hypot(bl.px-bo.x,bl.py-bo.y)>outer)return null;
    var dx=bl.x-bl.px,dy=bl.y-bl.py,steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)/4));
    for(var s=0;s<=steps;s++){
      var t=s/steps,x=bl.px+dx*t,y=bl.py+dy*t,i;
      if(bo.guards.length&&(bo.type==='warden'||(bo.type==='omega'&&bo.p===1)))
        for(i=0;i<bo.guards.length;i++){var g=bo.guards[i];if(Math.hypot(g.x-x,g.y-y)<g.r+bl.r)return{type:'guard',idx:i,x:x,y:y}}
      if(bo.crystals.length&&bo.type==='prism')
        for(i=0;i<bo.crystals.length;i++){var c=bo.crystals[i];if(Math.hypot(c.x-x,c.y-y)<c.r+bl.r)return{type:'cr',idx:i,x:x,y:y}}
      if(Math.hypot(x-bo.x,y-bo.y)<bo.r+bl.r*.6)return{type:'body',x:x,y:y};
    }
    return null;
  }
  function coreTap(b){
    if(b.dying)return false;
    if((b.type==='warden'||(b.type==='omega'&&b.p===1))&&b.weak>0){
      var Tw=b.type==='omega'?CFG.boss.types.omega:b.cfg;b.weak=0;
      b.hp-=Tw.weakDmg+perkL('dmg')*2;b.flash=.14;
      killScore(Tw.weakPts,b.x,b.y-b.r-14,'ЯДРО');addCombo();
      G.rings.push({x:b.x,y:b.y,r:b.r,life:.45,max:.45,col:'#7fe9ff'});burst(b.x,b.y,'#7fe9ff',20,150);
      hitstop(CFG.hitstop.weak);sfx.weak();buzz(35);G.shake=Math.max(G.shake,6);
      if(b.hp<=0)killBoss();return true;
    }
    if(b.type==='cruiser'||(b.type==='omega'&&b.p===2)){
      var Tc=b.type==='omega'?CFG.boss.types.omega:b.cfg;
      if(b.beam){
        b.beam=null;b.beamsLeft=0;b.core=0;
        b.beamCd=((b.p2||b.p===3)?(Tc.beamCdP2||Tc.beamCd):Tc.beamCd)*.7;
        b.hp-=Tc.coreDmg+perkL('dmg')*2;b.flash=.14;
        killScore(Tc.beamPts,b.x,b.y-b.r-14,'ЛУЧ ПРЕРВАН');addCombo();
        G.rings.push({x:b.x,y:b.y,r:b.r,life:.45,max:.45,col:'#ff9e3d'});burst(b.x,b.y,'#ff9e3d',22,160);
        hitstop(CFG.hitstop.core);sfx.weak();buzz(40);G.shake=Math.max(G.shake,7);
        if(b.hp<=0)killBoss();return true;
      }
      if(b.exposeT>0){
        b.hp-=Tc.coreDmg+perkL('dmg')*2;b.flash=.14;
        killScore(Math.round(Tc.beamPts/2),b.x,b.y-b.r-14,'ЯДРО');addCombo();
        burst(b.x,b.y,'#ffd75e',18,140);hitstop(CFG.hitstop.core);sfx.weak();buzz(30);
        if(b.hp<=0)killBoss();return true;
      }
    }
    return false;
  }

  /* ============================ волны и выбор ============================ */
  function startWave(n){
    G.wave=n;G.bossWave=false;G.phase='combat';G.toSpawn=waveCount(n);G.spawnT=.9;
    floater(CX,CY-BR-30,'ВОЛНА '+n,'#43c8ff',true);
    if((n-1)%CFG.waves.hpStepEvery===0&&n>1)floater(CX,CY+BR+34,'РОЙ ПОКРЕПЧАЛ +'+hpBonus()+' HP','#9bec3a');
    if(n===CFG.red.startWave)floater(CX,CY+BR+54,'⚠ В СЕКТОРЕ КРАСНЫЕ ЗАЛПЫ','#ff2d4f',true);
    setText('#hud-wave',n);
    var ww=$('#hud-wave-wrap');if(ww)ww.classList.remove('boss');
    sfx.wave();updateBossBar(true);
  }
  function groundAlive(){for(var i=0;i<G.enemies.length;i++)if(G.enemies[i].kind!=='over')return true;return false}
  function cleared(){return G.toSpawn===0&&G.pending.length===0&&!groundAlive()&&G.latched.length===0}
  function openChoice(kind){
    G.phase='inter';clearPointers();
    if(kind==='milestone')G.pendingChoices=Math.max(0,G.pendingChoices-1);
    setText('#bonus-kick',kind==='boss'
      ?('Боссов уничтожено: '+G.bossesKilled+' из '+CFG.boss.victoryLevel)
      :('Рубеж '+msThreshold(G.milestone)+' очков'+(G.pendingChoices>0?' · в очереди '+G.pendingChoices:'')));
    setText('#bonus-title',kind==='boss'?'Трофеи босса: выбери усовершенствование':'Трофей снабжения: выбери усовершенствование');
    var avail=CFG.perks.filter(function(p){return perkL(p.id)<p.max});
    if(!avail.length)avail=[CFG.perks[0]];
    var ch=shuffled(avail).slice(0,3);
    while(ch.length<3){var h=CFG.perks[0];if(ch.indexOf(h)<0)ch.push(h);else ch.push(CFG.perks[1]||h)}
    var html='';
    ch.forEach(function(p){
      var lv=perkL(p.id);
      html+='<button class="bonus" data-bonus="'+p.id+'"><span class="bi">'+p.icon+'</span><span class="bn">'+p.name+
        '</span><i class="b-sep"></i><span class="bd">'+p.desc+'</span>'+
        (lv?'<span class="bl">уровень '+lv+' → '+(lv+1)+'</span>':'')+'</button>';
    });
    var grid=$('#bonus-grid');if(grid)grid.innerHTML=html;
    show('#ov-bonus');sfx.clear();
  }
  var bonusGrid=$('#bonus-grid');
  if(bonusGrid)bonusGrid.addEventListener('click',function(e){
    var b=e.target.closest('.bonus');if(!b||state!=='play')return;
    var id=b.getAttribute('data-bonus');G.perks[id]=perkL(id)+1;
    if(id==='hull'){G.maxHp+=2;G.hp=Math.min(G.maxHp,G.hp+2)}
    if(id==='energy')G.energy=Math.min(maxEnergy(),G.energy+25);
    if(id==='turret')G.turretT=.4;
    sfx.power();buzz(18);
    if(G.pendingChoices>0){openChoice('milestone');return}
    if(G.afterChoice==='nextWave'){hideAll();startWave(G.wave+1)}
    else{G.phase='combat';hideAll()}
    updateActionHud();
  });

  /* ============================ оружие ============================ */
  function rateFor(boost){
    var base=boost?CFG.boosts[boost].rate:CFG.weapons.normal.rate,r=base*Math.pow(.85,perkL('rate'));
    if(feverOn())r*=CFG.combo.feverRate;return r;
  }
  function bulletBase(){
    var base=CFG.weapons.normal.dmg+perkL('dmg');if(G.stim>0)base*=2;
    var N=CFG.weapons.normal,crit=perkL('crit')&&Math.random()<.15*perkL('crit');
    return{dmg:crit?base*2:base,crit:crit,spd:N.spd*Z*(1+.25*perkL('spd')),r:N.r*Z*(1+.4*perkL('big')),life:N.life,
      splashR:perkL('splash')?(28+8*perkL('splash'))*Z:0,splashDmg:1,pierce:perkL('pierce'),
      hom:perkL('homing')*1.1,col:crit?'#ffffff':'#ffd75e'};
  }
  function spawnBullet(ang,s,vid){
    if(G.bullets.length>CFG.fx.bulletCap)return;
    var md=BR*.95,x=CX+Math.cos(ang)*md,y=CY+Math.sin(ang)*md;
    var b={x:x,y:y,px:x,py:y,vx:Math.cos(ang)*s.spd,vy:Math.sin(ang)*s.spd,spd:s.spd,dmg:s.dmg,r:s.r,
      life:s.life,splashR:s.splashR,splashDmg:s.splashDmg,pierce:s.pierce,hom:s.hom,col:s.col,crit:s.crit,
      volley:vid,touched:false,rocket:!!s.rocket,heat:0};
    if(b.rocket){
      var RK=CFG.weapons.rocket;
      b.accel=rocketAccel();b.spdMax=RK.spdMax*Z;b.acquire=rocketAcquire();
      b.turn=RK.turn;b.turnClose=RK.turnClose;b.trail=[];b.trailMax=RK.trail;b.puffT=0;
    }
    G.bullets.push(b);
    var v=G.volleys[vid];if(v)v.pending++;
  }
  function rocketTarget(b){
    var best=null,bd=1e9,i,d;
    for(i=0;i<G.enemies.length;i++){var e=G.enemies[i];if(e.st==='burrow')continue;
      d=Math.hypot(e.x-b.x,e.y-b.y);if(d<bd){bd=d;best=e}}
    if(G.boss&&!G.boss.dying){d=Math.hypot(G.boss.x-b.x,G.boss.y-b.y);if(d<bd){bd=d;best=G.boss}}
    for(i=0;i<G.mines.length;i++){d=Math.hypot(G.mines[i].x-b.x,G.mines[i].y-b.y);if(d<bd){bd=d;best=G.mines[i]}}
    for(i=0;i<G.eggs.length;i++){d=Math.hypot(G.eggs[i].x-b.x,G.eggs[i].y-b.y);if(d<bd){bd=d;best=G.eggs[i]}}
    return best?{o:best,d:bd}:null;
  }
  function updateRocket(b,dt){
    var rt=rocketTarget(b),close=0,sp=Math.hypot(b.vx,b.vy),cur=Math.atan2(b.vy,b.vx);
    if(rt&&rt.d<b.acquire){
      close=clamp(1-rt.d/b.acquire,0,1);
      var want=Math.atan2(rt.o.y-b.y,rt.o.x-b.x);
      var df=wrapAng(want-cur),turn=(b.turn+b.turnClose*close)*dt;
      cur+=clamp(df,-turn,turn);
      sp=Math.min(b.spdMax,sp+b.accel*(.3+1.7*close)*dt);
    } else {
      sp=Math.min(b.spdMax,sp+b.accel*.28*dt);
    }
    b.vx=Math.cos(cur)*sp;b.vy=Math.sin(cur)*sp;b.spd=sp;b.heat=close;
    b.trail.push({x:b.x,y:b.y});
    if(b.trail.length>b.trailMax)b.trail.shift();
    b.puffT-=dt;
    if(b.puffT<=0){
      b.puffT=CFG.weapons.rocket.puff;
      puff(b.x-Math.cos(cur)*b.r,b.y-Math.sin(cur)*b.r,close>.55?'#fff2c0':'#ff9e3d',cur+Math.PI,.5,60+140*close);
      if(close>.7&&Math.random()<.35)sfx.rocketBurn();
    }
  }
  function volleyEnd(b){
    var v=G.volleys[b.volley];if(!v)return;
    v.pending--;
    if(v.pending<=0){
      if(!v.touched&&!v.penalized&&!v.noPenalty&&!harvestOn()){
        v.penalized=true;
        addScore(CFG.score.miss,clamp(b.x,14,W-14),clamp(b.y,14,H-14),CFG.score.miss);
        halveCombo();
      }
      delete G.volleys[b.volley];
    }
  }
  function fireAt(x,y){
    if(state!=='play'||G.phase!=='combat'||G.shield)return;
    var ang=Math.atan2(y-CY,x-CX);G.aim=ang;
    var st=bulletBase(),boost=G.boost,B=boost?CFG.boosts[boost]:null,vid=++G.vseq;
    G.volleys[vid]={touched:false,penalized:false,pending:0,noPenalty:false};
    function shoot(a,mods){
      var s={dmg:st.dmg,crit:st.crit,spd:st.spd,r:st.r,life:st.life,splashR:st.splashR,splashDmg:st.splashDmg,
        pierce:st.pierce,hom:st.hom,col:st.col,rocket:false};
      if(mods)for(var k in mods)s[k]=mods[k];
      if(s.range)s.life=s.range/s.spd;
      spawnBullet(a,s,vid);
    }
    if(boost==='buckshot'){
      var n=B.pellets;
      for(var i=0;i<n;i++)shoot(ang+(i-(n-1)/2)*(B.spread*2/(n-1))+(Math.random()-.5)*.05,
        {r:Math.max(2.2*Z,st.r*.7),col:B.color,range:B.range*Z});
      sfx.buckshot();
    } else if(boost==='mjolnir'){
      shoot(ang,{dmg:st.dmg+B.dmgBonus,r:st.r*1.7,col:B.color,splashR:B.splash*Z,splashDmg:st.dmg+B.dmgBonus,
        rocket:true,spd:(B.spd||300)*Z*(1+.25*perkL('spd')),life:3.2});
      sfx.rocket();
    } else if(boost==='squall'){
      var n2=B.pellets;for(var j=0;j<n2;j++)shoot(ang+(j-(n2-1)/2)*B.spread,{col:B.color});sfx.shoot();
    } else if(boost==='cyclone'){
      shoot(ang,{col:B.color});
      for(var k2=0;k2<B.ring;k2++)shoot(k2*(TAU/B.ring),{col:B.color,r:Math.max(2.4*Z,st.r*.8),life:st.life*.75});
      sfx.cyclone();
    } else {shoot(ang,null);if(st.crit)sfx.crit();else sfx.shoot()}
    var twin=perkL('twin');
    for(var t=0;t<twin;t++)shoot(ang+(t%2?1:-1)*(.07+.03*t),null);
    if(boost){
      G.boostAmmo--;
      if(G.boostAmmo<=0){var col=B.color;G.boost=null;G.boostAmmo=0;
        floater(CX,CY-BR-24,'БОЕЗАПАС ПУСТ',col);sfx.empty();buzz(12)}
    }
    burst(CX+Math.cos(ang)*BR,CY+Math.sin(ang)*BR,'#ffd75e',3,60);updateWeaponHud();
  }
  function splashEnemies(b,x,y,skip){
    if(!b.splashR)return;
    for(var i=G.enemies.length-1;i>=0;i--){var e=G.enemies[i];if(e===skip||e.st==='burrow')continue;
      if(Math.hypot(e.x-x,e.y-y)<=b.splashR+e.r)damage(e,b.splashDmg,x,y)}
  }
  function splashBoss(b,x,y,body){
    var bo=G.boss;if(!bo||bo.dying||!b.splashR)return;var i;
    if(bo.guards.length)for(i=bo.guards.length-1;i>=0;i--){var g=bo.guards[i];
      if(Math.hypot(g.x-x,g.y-y)<=b.splashR)damageGuard(bo,i,b.splashDmg,g.x,g.y)}
    if(bo.crystals.length)for(i=bo.crystals.length-1;i>=0;i--){var c=bo.crystals[i];
      if(Math.hypot(c.x-x,c.y-y)<=b.splashR)damageCr(bo,i,b.splashDmg,c.x,c.y)}
    if(body&&Math.hypot(bo.x-x,bo.y-y)<=b.splashR+bo.r)damageBoss(b.splashDmg,bo.x,bo.y);
  }
  function updateBullets(dt){
    for(var i=G.bullets.length-1;i>=0;i--){
      var b=G.bullets[i];b.px=b.x;b.py=b.y;
      if(b.rocket)updateRocket(b,dt);
      else if(b.hom){
        var tx=null,td=1e9,j;
        for(j=0;j<G.enemies.length;j++){var e0=G.enemies[j];if(e0.st==='burrow')continue;
          var d0=Math.hypot(e0.x-b.x,e0.y-b.y);if(d0<td){td=d0;tx=e0}}
        if(G.boss&&!G.boss.dying){var d1=Math.hypot(G.boss.x-b.x,G.boss.y-b.y);if(d1<td){td=d1;tx=G.boss}}
        if(tx&&td<260*Z){
          var want=Math.atan2(tx.y-b.y,tx.x-b.x),cur=Math.atan2(b.vy,b.vx),diff=wrapAng(want-cur);
          var mx=b.hom*dt;diff=clamp(diff,-mx,mx);cur+=diff;
          b.vx=Math.cos(cur)*b.spd;b.vy=Math.sin(cur)*b.spd;
        }
      }
      b.x+=b.vx*dt;b.y+=b.vy*dt;b.life-=dt;
      if(b.life<=0||b.x<-40||b.x>W+40||b.y<-40||b.y>H+40){
        if(b.rocket)burst(b.x,b.y,'#ff9e3d',6,80);
        volleyEnd(b);G.bullets.splice(i,1);continue;
      }
      var hit=false,k;
      for(k=G.eshots.length-1;k>=0;k--){var s=G.eshots[k];
        if(Math.hypot(s.x-b.x,s.y-b.y)<s.r+b.r){destroyShot(k);b.touched=true;break}}
      if(!hit)for(k=G.mines.length-1;k>=0;k--){var mn=G.mines[k];
        if(Math.hypot(mn.x-b.x,mn.y-b.y)<mn.r+b.r){mn.hp-=b.dmg;mn.flash=.12;b.touched=true;
          if(mn.hp<=0)killMine(k,false);else sfx.guardHit();hit=true;break}}
      if(!hit)for(k=G.eggs.length-1;k>=0;k--){var eg=G.eggs[k];
        if(Math.hypot(eg.x-b.x,eg.y-b.y)<eg.r+b.r){eg.hp-=b.dmg;eg.flash=.12;b.touched=true;
          if(eg.hp<=0)killEgg(k);else{sfx.guardHit();burst(b.x,b.y,'#9bec3a',4,60)}hit=true;break}}
      if(!hit)for(k=G.enemies.length-1;k>=0;k--){var e=G.enemies[k];if(e.st==='burrow')continue;
        if(Math.hypot(e.x-b.x,e.y-b.y)<e.r+b.r){
          damage(e,b.dmg,b.x,b.y);b.touched=true;
          if(b.splashR){G.rings.push({x:b.x,y:b.y,r:6,life:.3,max:.3,col:b.col});
            splashEnemies(b,b.x,b.y,e);splashBoss(b,b.x,b.y,false)}
          if(b.pierce>0&&!b.rocket)b.pierce--;else hit=true;break;
        }}
      if(!hit&&G.boss&&!G.boss.dying){
        var hr=bossHit(G.boss,b);
        if(hr){
          b.touched=true;
          if(hr.type==='guard'){
            var gO=G.boss.guards[hr.idx];damageGuard(G.boss,hr.idx,b.dmg,hr.x,hr.y);
            if(b.splashR){splashEnemies(b,hr.x,hr.y,null);splashBoss(b,hr.x,hr.y,false)}
            if(b.pierce>0&&!b.rocket&&(!gO||gO.hp<=0))b.pierce--;else hit=true;
          } else if(hr.type==='cr'){
            var cO=G.boss.crystals[hr.idx];damageCr(G.boss,hr.idx,b.dmg,hr.x,hr.y);
            if(b.splashR){splashEnemies(b,hr.x,hr.y,null);splashBoss(b,hr.x,hr.y,false)}
            if(b.pierce>0&&!b.rocket&&(!cO||cO.hp<=0))b.pierce--;else hit=true;
          } else {
            var bo=G.boss,bonus=0;
            if((bo.type==='cruiser'||(bo.type==='omega'&&bo.p===2))&&bo.beam){
              var Tc=bo.type==='omega'?CFG.boss.types.omega:bo.cfg;bonus=Tc.coreDmg;
              bo.beam=null;bo.beamsLeft=0;bo.core=0;
              bo.beamCd=((bo.p2||bo.p===3)?(Tc.beamCdP2||Tc.beamCd):Tc.beamCd)*.7;
              killScore(Tc.beamPts,bo.x,bo.y-bo.r-14,'ЛУЧ ПРЕРВАН');sfx.weak();hitstop(CFG.hitstop.core);
            }
            if(bo.type==='warden'&&bo.weak>0){bonus+=bo.cfg.weakDmg;bo.weak=0;
              killScore(bo.cfg.weakPts,bo.x,bo.y-bo.r-14,'ЯДРО');sfx.weak()}
            damageBoss(b.dmg+bonus,hr.x,hr.y);
            if(b.splashR){splashEnemies(b,hr.x,hr.y,null);splashBoss(b,hr.x,hr.y,true)}
            if(b.pierce>0&&!b.rocket)b.pierce--;else hit=true;
          }
        }
      }
      if(b.rocket&&hit){
        burst(b.x,b.y,'#ffd75e',14,150);burst(b.x,b.y,'#ff7a30',10,110);
        G.rings.push({x:b.x,y:b.y,r:8,life:.3,max:.3,col:'#ff9e3d'});
        G.shake=Math.max(G.shake,3);
      }
      if(b.touched){var vv=G.volleys[b.volley];if(vv)vv.touched=true}
      if(hit){volleyEnd(b);G.bullets.splice(i,1)}
    }
  }
  function updateTurret(dt){
    var lv=perkL('turret');if(!lv||G.shield)return;
    G.turretT-=dt;if(G.turretT>0)return;
    G.turretT=Math.max(.5,1.8-.4*(lv-1));
    var tx=null,td=1e9,i;
    for(i=0;i<G.enemies.length;i++){var e=G.enemies[i];if(e.st==='burrow'||e.kind==='over')continue;
      var d=Math.hypot(e.x-CX,e.y-CY);if(d<td){td=d;tx=e}}
    if(!tx&&G.boss&&!G.boss.dying)tx=G.boss;
    if(!tx)return;
    var ang=Math.atan2(tx.y-CY,tx.x-CX),st=bulletBase(),vid=++G.vseq;
    G.volleys[vid]={touched:false,penalized:false,pending:0,noPenalty:true};
    spawnBullet(ang,{dmg:Math.max(1,st.dmg),spd:st.spd,r:st.r*.85,life:st.life,splashR:0,splashDmg:1,pierce:0,hom:1.6,col:'#3ddc84'},vid);
    sfx.turret();
  }

  /* ============================ тапы и жесты ============================ */
  function latchedPos(L){var R=BR+7*Z;return{x:CX+Math.cos(L.ang)*R,y:CY+Math.sin(L.ang)*R}}
  function collectCrate(i){
    var c=G.crates[i];G.crates.splice(i,1);
    var tb=CFG.crates.tap,pts=Math.round(clamp(tb.max-c.age*tb.decay,tb.min,tb.max));
    addScore(pts,c.x,c.y-26,'+'+pts,CFG.crates.colors[c.kind]||'#ffd75e');
    activate(c);sfx.tap();buzz(15);
    G.rings.push({x:c.x,y:c.y,r:10,life:.35,max:.35,col:CFG.crates.colors[c.kind]||'#ffd75e'});
    if(G.chain.t>0)G.chain.n++;else G.chain.n=1;
    G.chain.t=CFG.crates.chainWindow;
    if(G.chain.n>=CFG.crates.chainGoal){
      G.chain.n=0;G.chain.t=0;
      addScore(CFG.crates.chainBonus,CX,CY-BR-50,'+'+CFG.crates.chainBonus,'#ffd75e');
      burst(CX,CY-BR,'#ffd75e',18,130);sfx.chain();buzz([20,20,40]);
    }
  }
  function ripLatched(i){
    var L=G.latched[i],p=latchedPos(L);G.latched.splice(i,1);
    killScore(CFG.enemies.clinger.pts,p.x,p.y-12,'СОРВАН');addCombo();G.kills++;
    burst(p.x,p.y,'#9bec3a',14,130);G.rings.push({x:p.x,y:p.y,r:8,life:.3,max:.3,col:'#9bec3a'});
    hitstop(CFG.hitstop.rip);sfx.rip();buzz(30);G.shake=Math.max(G.shake,5);
  }
  function popGolden(i){
    var e=G.enemies[i];G.enemies.splice(i,1);
    killScore(CFG.golden.pts,e.x,e.y-14,'ЗОЛОТО');addCombo();G.kills++;
    for(var k=0;k<CFG.golden.crates;k++)spawnCrate(e.x+rnd(-26,26),e.y+rnd(-26,26),true);
    burst(e.x,e.y,'#ffd75e',24,160);G.rings.push({x:e.x,y:e.y,r:12,life:.5,max:.5,col:'#ffd75e'});
    hitstop(CFG.hitstop.golden);sfx.golden();buzz([25,20,25]);
  }
  function handleTap(x,y){
    var i;
    for(i=G.latched.length-1;i>=0;i--){var p=latchedPos(G.latched[i]);
      if(Math.hypot(p.x-x,p.y-y)<=CFG.clinger.tapR*Z+PAD){ripLatched(i);return true}}
    if(isBunkerPoint(x,y)){toggleShield();return true}
    var crateR=CFG.crates.tapR*Z*(1+.4*perkL('magnet'))+PAD;
    for(i=G.crates.length-1;i>=0;i--){var c=G.crates[i];if(Math.hypot(c.x-x,c.y-y)<=crateR){collectCrate(i);return true}}
    for(i=G.reds.length-1;i>=0;i--){var rs=G.reds[i];
      if(Math.hypot(rs.x-x,rs.y-y)<=rs.r+14+PAD){floater(rs.x,rs.y-rs.r-14,'ТОЛЬКО ЩИТ','#ff2d4f');sfx.deny();return true}}
    for(i=G.enemies.length-1;i>=0;i--){var e=G.enemies[i];
      if(e.golden&&Math.hypot(e.x-x,e.y-y)<=e.r+12*Z+PAD){popGolden(i);return true}}
    for(i=G.mines.length-1;i>=0;i--){var m=G.mines[i];if(Math.hypot(m.x-x,m.y-y)<=m.r+12*Z+PAD){killMine(i,true);return true}}
    for(i=G.eshots.length-1;i>=0;i--){var s=G.eshots[i];
      if(Math.hypot(s.x-x,s.y-y)<=s.r+10*Z+PAD){destroyShot(i);hitstop(CFG.hitstop.shot);sfx.tap();buzz(12);return true}}
    var b=G.boss;
    if(b&&!b.dying&&Math.hypot(b.x-x,b.y-y)<=b.r*1.05+PAD&&coreTap(b))return true;
    return false;
  }
  function isBunkerPoint(x,y){return Math.hypot(x-CX,y-CY)<=BR*1.15+PAD*.5}
  function hint(x,y,col,dbl){
    if(!CFG.gestures.hint)return;
    gHints.push({x:x,y:y,life:dbl?.42:CFG.gestures.doubleMs/1000,max:dbl?.42:CFG.gestures.doubleMs/1000,col:col,dbl:!!dbl});
    if(gHints.length>10)gHints.shift();
  }
  function isDoubleTap(x,y,bunker,now){
    var g=CFG.gestures;
    if(!tapMem.t)return false;
    var dt=now-tapMem.t;
    if(dt>g.doubleMs||dt<g.minGap)return false;
    if(tapMem.bunker!==bunker)return false;
    if(tapMem.held>g.maxFirstHold)return false;
    if(Math.hypot(x-tapMem.x,y-tapMem.y)>g.doubleRadius)return false;
    return true;
  }

  /* ============================ урон и ящики ============================ */
  function damageBunker(d,x,y,pierceArmor){
    var armor=perkL('armor');
    if(armor&&!pierceArmor)d=Math.max(1,d-armor);
    G.hp=Math.max(0,G.hp-d);G.shake=Math.max(G.shake,11);sfx.hurt();buzz(50);
    floater(CX,CY-BR-12,'-'+d+' ПРОЧН.','#ff4d61');
    addScore(CFG.score.damageTaken,CX,CY-BR-30,CFG.score.damageTaken);
    breakCombo();burst(x,y,'#ff9e3d',16,120);
    var th=perkL('thorns');
    if(th){
      G.rings.push({x:CX,y:CY,r:BR+10,life:.4,max:.4,col:'#7fe9ff'});sfx.thorns();
      for(var i=G.enemies.length-1;i>=0;i--){var e=G.enemies[i];if(e.st==='burrow')continue;
        if(Math.hypot(e.x-CX,e.y-CY)<=90*Z+e.r)damage(e,2*th,e.x,e.y)}
    }
  }
  function damage(e,d,x,y){
    if(e.st==='burrow')return;
    if(e.shield>0){e.shield--;e.flash=.12;sfx.guardHit();burst(x,y,'#b06bff',8,90);
      floater(e.x,e.y-e.r-10,'ЭГИДА','#b06bff');return}
    if(perkL('chill'))e.slow=1.5;
    e.hp-=d;e.flash=.12;
    if(e.hp<=0){
      G.kills++;killScore(e.pts,e.x,e.y-12);addCombo();
      burst(e.x,e.y,e.kind==='over'?'#d3b3ff':CFG.enemies[e.kind].c2,e.kind==='roach'?16:10,110);sfx.kill();
      var idx=G.enemies.indexOf(e);if(idx>=0)G.enemies.splice(idx,1);
      var boom=perkL('boom');
      if(boom){
        G.rings.push({x:e.x,y:e.y,r:8,life:.3,max:.3,col:'#ff9e3d'});sfx.boom();
        for(var i=G.enemies.length-1;i>=0;i--){var o=G.enemies[i];if(o.st==='burrow')continue;
          if(Math.hypot(o.x-e.x,o.y-e.y)<=55*Z+o.r)damage(o,boom,o.x,o.y)}
      }
      var leech=perkL('leech');
      if(leech){
        G.leechKills++;var need=Math.max(6,12-4*(leech-1));
        if(G.leechKills>=need){G.leechKills=0;
          if(G.hp<G.maxHp){G.hp++;floater(CX,CY-BR-12,'+1 ВАМПИР','#ff4d61')}}
      }
    } else {sfx.hit();burst(x,y,'#9bec3a',4,70)}
  }
  function activate(c){
    sfx.power();buzz(20);burst(c.x,c.y,'#ffd75e',14,120);
    if(c.kind==='stim'){G.stim=CFG.weapons.stimDur+3*perkL('stim');floater(c.x,c.y-14,'СТИМПАК!','#ff9e3d')}
    else if(c.kind==='repair'){G.hp=Math.min(G.maxHp,G.hp+2);floater(c.x,c.y-14,'+2 ПРОЧН.','#9bec3a')}
    else if(c.kind==='strike'){
      G.flash=1;G.shake=14;sfx.strike();buzz([40,30,40]);
      floater(CX,CY-BR-36,'ОРБИТАЛЬНЫЙ УДАР','#ff4d61',true);
      for(var i=G.enemies.length-1;i>=0;i--){var e=G.enemies[i];if(e.kind==='over')continue;
        G.kills++;killScore(e.pts,e.x,e.y);addCombo();burst(e.x,e.y,'#ff9e3d',12,130);G.enemies.splice(i,1)}
      for(var j=G.eshots.length-1;j>=0;j--)destroyShot(j);
      for(var k=G.mines.length-1;k>=0;k--)killMine(k,false);
    }
    else if(c.kind==='stasis'){
      G.timed.stasis=CFG.timed.stasis.dur;
      G.rings.push({x:CX,y:CY,r:Math.max(W,H)*.4,life:.6,max:.6,col:'#7fe9ff'});
      floater(CX,CY-BR-36,'СТАЗИС · РОЙ ЗАМЕДЛЕН','#7fe9ff',true);sfx.stasis();
    }
    else if(c.kind==='emp'){
      for(var m=G.latched.length-1;m>=0;m--){var p=latchedPos(G.latched[m]);
        burst(p.x,p.y,'#b06bff',10,110);killScore(CFG.enemies.clinger.pts,p.x,p.y-10,'СОРВАН');G.kills++}
      G.latched.length=0;
      for(var n=G.eshots.length-1;n>=0;n--)destroyShot(n);
      for(var q=G.mines.length-1;q>=0;q--)killMine(q,false);
      for(var r=0;r<G.enemies.length;r++)if(G.enemies[r].st==='burrow'){G.enemies[r].st='surface';G.enemies[r].stT=CFG.lurker.surface}
      G.hp=Math.min(G.maxHp,G.hp+1);G.flash=.7;G.shake=10;
      G.rings.push({x:CX,y:CY,r:Math.max(W,H)*.45,life:.5,max:.5,col:'#b06bff'});
      floater(CX,CY-BR-36,'ЭМИ-СБРОС','#b06bff',true);sfx.emp();buzz([30,20,30]);
    }
    else if(c.kind==='harvest'){
      G.timed.harvest=CFG.timed.harvest.dur;
      floater(CX,CY-BR-36,'ЖАТВА ×2 · ПРОМАХИ ПРОЩЕНЫ','#ffd75e',true);sfx.harvest();
    }
    else if(c.kind==='pulsar'){
      G.energy=maxEnergy();G.timed.pulsar=CFG.timed.pulsar.dur;
      G.rings.push({x:CX,y:CY,r:SR+18,life:.6,max:.6,col:'#7fe9ff'});
      floater(CX,CY-BR-36,'ПУЛЬСАР · ЩИТ БЕЗ РАСХОДА','#7fe9ff',true);sfx.pulsar();buzz([25,20,25]);
      updateActionHud();
    }
    else if(CFG.boosts[c.kind]){
      var B=CFG.boosts[c.kind],same=(G.boost===c.kind);
      G.boost=c.kind;G.boostAmmo=B.ammo;
      floater(c.x,c.y-14,(same?'ПЕРЕЗАРЯДКА · ':'')+B.name+' '+B.ammo,B.color);updateWeaponHud();
    }
  }

  /* ============================ подсистемы ============================ */
  function updateCrates(dt){
    var m=CFG.crates.margin;
    for(var i=G.crates.length-1;i>=0;i--){
      var c=G.crates[i];c.px=c.x;c.py=c.y;c.age+=dt;c.ttl-=dt;c.ph+=dt*4;
      if(c.mode==='drift'){
        c.x+=c.vx*dt;c.y+=c.vy*dt+Math.sin(c.ph)*8*dt;
        if(c.x<-40||c.x>W+40||c.y<-40||c.y>H+40){G.crates.splice(i,1);continue}
      } else if(c.mode==='orbit'){
        c.ang+=c.av*dt;var rad=c.rad+Math.sin(c.ph*.7)*8;
        c.x=CX+Math.cos(c.ang)*rad;c.y=CY+Math.sin(c.ang)*rad;
      } else {
        c.x+=c.vx*dt;c.y+=c.vy*dt;
        if(c.x<m){c.x=m;c.vx=Math.abs(c.vx)}if(c.x>W-m){c.x=W-m;c.vx=-Math.abs(c.vx)}
        if(c.y<m){c.y=m;c.vy=Math.abs(c.vy)}if(c.y>H-m){c.y=H-m;c.vy=-Math.abs(c.vy)}
      }
      if(c.ttl<=0){burst(c.x,c.y,'#5d6d90',5,50);G.crates.splice(i,1)}
    }
  }
  function updateLatched(dt){
    for(var i=0;i<G.latched.length;i++){
      var L=G.latched[i];L.ph+=dt*7;L.drainT-=dt;
      if(L.drainT<=0){
        L.drainT=CFG.clinger.drainInt;var p=latchedPos(L),ang=Math.atan2(p.y-CY,p.x-CX);
        if(G.shield&&inArc(ang)){
          G.latched.splice(i,1);killScore(CFG.enemies.clinger.pts,p.x,p.y-10,'ЩИТ');addCombo();
          burst(p.x,p.y,'#7fe9ff',12,120);sfx.shieldBlock();i--;continue;
        }
        damageBunker(CFG.clinger.drain,p.x,p.y);
      }
    }
  }
  function updateEggs(dt){
    for(var i=G.eggs.length-1;i>=0;i--){var e=G.eggs[i];e.ph+=dt*3;if(e.flash>0)e.flash-=dt;
      e.t+=dt;if(e.t>=e.dur)hatchEgg(i)}
  }
  function updateMines(dt){
    for(var i=G.mines.length-1;i>=0;i--){
      var m=G.mines[i];m.px=m.x;m.py=m.y;m.ph+=dt*5;if(m.flash>0)m.flash-=dt;
      var dx=CX-m.x,dy=CY-m.y,d=Math.hypot(dx,dy)||1;
      var close=m.acq?clamp(1-d/m.acq,0,1):0;
      m.heat=close;
      if(m.accel){
        m.spd=Math.min(m.max,(m.spd||Math.hypot(m.vx,m.vy))+m.accel*(.3+1.7*close)*dt);
        m.puffT-=dt;
        if(m.puffT<=0){m.puffT=.06;
          var ca=Math.atan2(m.vy,m.vx);
          puff(m.x-Math.cos(ca)*m.r,m.y-Math.sin(ca)*m.r,close>.5?'#ffd9a0':'#ff9e3d',ca+Math.PI,.6,40+90*close);
          if(close>.75&&Math.random()<.25)sfx.mineBurn();
        }
      }
      var a=Math.atan2(dy,dx),want=m.spd||Math.hypot(m.vx,m.vy);
      m.vx+=(Math.cos(a)*want-m.vx)*Math.min(1,dt*1.6);
      m.vy+=(Math.sin(a)*want-m.vy)*Math.min(1,dt*1.6);
      m.x+=m.vx*dt;m.y+=m.vy*dt;
      var nd=Math.hypot(m.x-CX,m.y-CY);
      if(G.shield&&inArc(Math.atan2(m.y-CY,m.x-CX))&&nd<SR+m.r){
        killMine(i,false);G.energy=Math.max(0,G.energy-3);burst(m.x,m.y,'#7fe9ff',10,110);sfx.shieldBlock();continue}
      if(nd<BR+m.r*.6){
        damageBunker(mineCfg(G.boss).mineDmg,m.x,m.y);
        if(G.boss&&(G.boss.tier>=2||G.boss.type==='omega'))spikeRing(CX,CY,4,70*Z,1);
        burst(m.x,m.y,'#ff9e3d',14,120);G.mines.splice(i,1);
      }
    }
  }
  function update(dt){
    G.t+=dt;
    if(G.phase==='inter'){updateBullets(dt);stepFx(dt);return}
    var edt=dt*(stasisOn()?CFG.timed.stasis.slow:1),m=mult(),i,e;
    if(G.shield){
      G.energy-=drainRate()*dt;
      if(G.energy<=0){G.energy=0;setShield(false,true);sfx.shieldOff();floater(CX,CY-SR-12,'ЭНЕРГИЯ ИССЯКЛА','#ffb020')}
    } else G.energy=Math.min(maxEnergy(),G.energy+regenRate()*dt);
    if(G.altCd>0)G.altCd=Math.max(0,G.altCd-dt);
    if(G.novaCd>0)G.novaCd=Math.max(0,G.novaCd-dt);
    if(G.wave>=CFG.red.startWave){
      G.redT-=dt;
      if(G.redT<=0){G.redT=redInterval();if(G.reds.length+G.redTel.length<redCap())spawnRedTell()}
    }
    updateReds(edt);
    for(i=G.pending.length-1;i>=0;i--){var P=G.pending[i];P.t-=edt;
      if(P.t<=0){G.enemies.push(makeEnemy(P.kind,P.x,P.y));G.pending.splice(i,1)}}
    if(!G.bossWave&&G.toSpawn>0){G.spawnT-=edt;
      if(G.spawnT<=0){spawnForWave();G.toSpawn--;G.spawnT=spawnInt(G.wave)*(.75+Math.random()*.5)}}
    if(!G.bossWave&&G.t>CFG.waves.overAfter){G.oT-=edt;
      if(G.oT<=0){spawnOverlord();G.oT=rnd(CFG.waves.overInt[0],CFG.waves.overInt[1])*Math.pow(.7,perkL('over'))}}
    G.cT-=dt;if(G.cT<=0){spawnCrate();G.cT=rnd(CFG.waves.crateInt[0],CFG.waves.crateInt[1])*Math.pow(.8,perkL('crates'))}
    if(G.chain.t>0){G.chain.t-=dt;if(G.chain.t<=0)G.chain.n=0}
    for(var tk in G.timed)if(G.timed[tk]>0)G.timed[tk]=Math.max(0,G.timed[tk]-dt);
    if(G.stim>0)G.stim=Math.max(0,G.stim-dt);
    if(perkL('regen')){G.regenT+=dt;if(G.regenT>=18){G.regenT=0;
      if(G.hp<G.maxHp){G.hp++;floater(CX,CY-BR-12,'+1','#9bec3a')}}}
    updateHud();
    updateTurret(dt);updateBoss(edt);updateLatched(edt);updateCrates(dt);updateEggs(edt);updateMines(edt);
    if(!G.shield){
      var ids=Object.keys(pointers);
      for(var pi=0;pi<ids.length;pi++){var pp=pointers[ids[pi]];pp.cd-=dt;
        if(pp.cd<=0){fireAt(pp.x,pp.y);pp.cd=rateFor(G.boost)}}
    }
    var queens=[];for(i=0;i<G.enemies.length;i++)if(G.enemies[i].kind==='queen')queens.push(G.enemies[i]);
    for(i=G.enemies.length-1;i>=0;i--){
      e=G.enemies[i];e.ph+=edt*6;if(e.flash>0)e.flash-=edt;
      if(e.slow>0)e.slow=Math.max(0,e.slow-dt);
      if(e.buff==='regen'&&e.hp<e.maxHp){e.regenT+=edt;
        if(e.regenT>=CFG.buffs.types.regen.regenEvery){e.regenT=0;e.hp++;burst(e.x,e.y,'#3ddc84',4,50)}}
      if(e.kind==='over'){e.x+=e.vx*m*.8*edt;e.y=e.baseY+Math.sin(e.ph*.4)*14;
        if(e.x<-60||e.x>W+60)G.enemies.splice(i,1);continue}
      var buff=false;
      if(e.kind!=='queen'&&e.kind!=='clinger')
        for(var q=0;q<queens.length;q++)
          if(Math.hypot(queens[q].x-e.x,queens[q].y-e.y)<CFG.enemies.queen.auraR*Z){buff=true;break}
      e.buffed=buff;
      if(e.kind==='queen'&&e.broodLeft>0){
        e.broodT-=edt;
        if(e.broodT<=0){
          e.broodT=CFG.enemies.queen.broodInt;e.broodLeft--;
          var child=makeEnemy('zerg',e.x+rnd(-14,14),e.y+rnd(-14,14));child.spd*=1.15;G.enemies.push(child);
          burst(e.x,e.y,'#ff6bff',8,80);sfx.eggLay();floater(e.x,e.y-e.r-10,'ВЫВОДОК','#ff6bff');
        }
      }
      var slowMul=e.slow>0?Math.max(.5,1-.25*perkL('chill')):1;
      var sp=e.spd*m*slowMul*(buff?CFG.enemies.queen.auraSpd:1),dmgAdd=buff?CFG.enemies.queen.auraDmg:0;
      var dx=CX-e.x,dy=CY-e.y,d=Math.hypot(dx,dy)||1,ang=Math.atan2(e.y-CY,e.x-CX);
      if(e.kind==='drone'||e.kind==='muta'){
        if(d>e.orbitR+6){e.x+=dx/d*sp*edt;e.y+=dy/d*sp*edt}
        else{
          var px=-dy/d,py=dx/d;
          e.x+=px*sp*.8*edt*e.orbitDir;e.y+=py*sp*.8*edt*e.orbitDir;
          var rd=d-e.orbitR;e.x-=dx/d*rd*edt*1.6;e.y-=dy/d*rd*edt*1.6;
          e.fireT-=edt;if(e.fireT<=0){e.fireT=e.fireInt;shotAt(e.x,e.y,e.shotSpd,e.shotDmg+dmgAdd,e.shotR,'spit')}
        }
      } else if(e.kind==='hydra'){
        if(d>e.stopRange){e.x+=dx/d*sp*edt;e.y+=dy/d*sp*edt}
        else{e.fireT-=edt;if(e.fireT<=0){e.fireT=e.fireInt;shotAt(e.x,e.y,e.shotSpd,e.shotDmg+dmgAdd,e.shotR,'spit')}}
      } else if(e.kind==='lurker'){
        var L=CFG.lurker;
        if(e.st==='walk'){
          if(d>L.stopRange*Z){e.x+=dx/d*sp*edt;e.y+=dy/d*sp*edt}
          else{e.st='burrow';e.stT=L.burrow;sfx.burrow();burst(e.x,e.y,'#c8a35a',8,70)}
        } else if(e.st==='burrow'){
          e.stT-=edt;
          if(e.stT<=0){e.st='surface';e.stT=L.surface;
            spikeRing(e.x,e.y,L.spikes,L.spikeSpd*Z,L.spikeDmg,Math.random()*.5);
            burst(e.x,e.y,'#c8a35a',12,110);e.cycles++}
        } else {
          e.stT-=edt;
          if(e.stT<=0){if(e.cycles>=L.cycles){e.st='walk';e.cycles=0}else{e.st='burrow';e.stT=L.burrow;sfx.burrow()}}
        }
      } else {e.x+=dx/d*sp*edt;e.y+=dy/d*sp*edt}
      if(e.st==='burrow')continue;
      if(G.shield&&inArc(ang)&&d<SR+e.r*.6){shieldKill(e);continue}
      if(e.dmg>0&&d<BR+e.r*.5){
        if(e.kind==='clinger'){
          if(G.latched.length<CFG.clinger.max){
            G.latched.push({ang:ang,drainT:CFG.clinger.drainInt*.6,ph:Math.random()*TAU});
            sfx.latch();buzz(30);G.shake=Math.max(G.shake,5);
            floater(CX,CY-BR-20,'КЛЕЩ НА СТЕНЕ!','#ff4d61');G.enemies.splice(i,1);continue;
          }
          damageBunker(2,e.x,e.y);G.enemies.splice(i,1);continue;
        }
        damageBunker(e.dmg+dmgAdd,e.x,e.y);G.enemies.splice(i,1);
      }
    }
    for(i=G.eshots.length-1;i>=0;i--){
      var s=G.eshots[i];s.px=s.x;s.py=s.y;
      if(s.arc){
        /* разгон по мере приближения к бункеру */
        s.t+=edt/s.dur*(1+CFG.boss.arcAccel*s.t);
        var t=Math.min(1,s.t),u=1-t;
        s.x=u*u*s.x0+2*u*t*s.cx+t*t*CX;s.y=u*u*s.y0+2*u*t*s.cy+t*t*CY;
      } else {
        if(s.homing){
          var wa=Math.atan2(CY-s.y,CX-s.x),ca=Math.atan2(s.vy,s.vx),df=wrapAng(wa-ca);
          ca+=clamp(df,-1.1*edt,1.1*edt);s.vx=Math.cos(ca)*s.spd;s.vy=Math.sin(ca)*s.spd;
        }
        s.x+=s.vx*edt;s.y+=s.vy*edt;
      }
      var sd=Math.hypot(s.x-CX,s.y-CY);
      if(G.shield&&inArc(Math.atan2(s.y-CY,s.x-CX))&&sd<SR+s.r){
        destroyShot(i);G.energy=Math.max(0,G.energy-1.5);burst(s.x,s.y,'#7fe9ff',8,100);sfx.shieldBlock();continue}
      if(sd<BR+4||(s.arc&&s.t>=1)){damageBunker(s.dmg,s.x,s.y);burst(s.x,s.y,'#9bec3a',10,100);G.eshots.splice(i,1);continue}
      if(!s.arc&&(s.x<-40||s.x>W+40||s.y<-40||s.y>H+40))G.eshots.splice(i,1);
    }
    updateBullets(dt);
    for(i=G.beams.length-1;i>=0;i--){G.beams[i].life-=dt;if(G.beams[i].life<=0)G.beams.splice(i,1)}
    for(i=G.lances.length-1;i>=0;i--){G.lances[i].life-=dt;if(G.lances[i].life<=0)G.lances.splice(i,1)}
    for(i=G.novas.length-1;i>=0;i--){G.novas[i].life-=dt;if(G.novas[i].life<=0)G.novas.splice(i,1)}
    for(i=gHints.length-1;i>=0;i--){gHints[i].life-=dt;if(gHints[i].life<=0)gHints.splice(i,1)}
    stepFx(dt);
    if(G.hp<=0){gameOver();return}
    if(state!=='play')return;
    if(G.bossApproach>0){G.bossApproach-=dt;if(G.bossApproach<=0){G.bossApproach=0;spawnBossSafe()}}
    else if(!G.bossWave&&cleared()){
      if(G.wave%CFG.waves.bossEvery===0){
        G.bossWave=true;G.toSpawn=0;G.bossApproach=CFG.boss.approach;
        floater(CX,CY-BR-40,'⚠ СИГНАТУРА БОССА НА ПРИБЛИЖЕНИИ','#ff4d61',true);sfx.superTel();buzz(40);
        setText('#hud-wave',G.wave+'·БОСС');
        var ww=$('#hud-wave-wrap');if(ww)ww.classList.add('boss');
        updateBossBar(true);
      } else startWave(G.wave+1);
    }
    else if(G.bossWave&&!G.boss&&G.bossApproach<=0&&cleared()){
      if(G.postBossT>0)G.postBossT-=dt;
      else{G.afterChoice='nextWave';openChoice('boss')}
    }
    if(G.phase==='combat'&&G.pendingChoices>0){G.afterChoice='resume';openChoice('milestone')}
  }
  function stepFx(dt){
    var i;
    for(i=G.parts.length-1;i>=0;i--){var p=G.parts[i];p.life-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vx*=.94;p.vy*=.94;
      if(p.life<=0)G.parts.splice(i,1)}
    for(i=G.floats.length-1;i>=0;i--){var f=G.floats[i];f.life-=dt;f.y-=28*dt;if(f.life<=0)G.floats.splice(i,1)}
    for(i=G.rings.length-1;i>=0;i--){G.rings[i].life-=dt;if(G.rings[i].life<=0)G.rings.splice(i,1)}
    if(G.flash>0)G.flash-=dt*2.2;
    if(G.shake>0)G.shake=Math.max(0,G.shake-dt*26);
  }

  /* ============================ отрисовка ============================ */
  function render(now,dt){
    ctx.clearRect(0,0,W,H);
    if(bg)ctx.drawImage(bg,0,0,W,H);else{ctx.fillStyle='#0a0f16';ctx.fillRect(0,0,W,H)}
    drawBaseLive(now,dt);
    if(!G)return;
    ctx.save();
    if(G.shake>0)ctx.translate((Math.random()-.5)*G.shake,(Math.random()-.5)*G.shake);
    var i;
    if(stasisOn()){ctx.save();ctx.globalAlpha=.09+.04*Math.sin(now/200);ctx.fillStyle='#7fe9ff';ctx.fillRect(0,0,W,H);ctx.restore()}
    if(G.reds.length||G.redTel.length){
      ctx.save();
      var pulse=.16+.12*Math.abs(Math.sin(now/300));
      var vg=ctx.createRadialGradient(CX,CY,Math.min(W,H)*.34,CX,CY,Math.max(W,H)*.72);
      vg.addColorStop(0,'rgba(255,45,79,0)');vg.addColorStop(1,'rgba(255,45,79,'+pulse.toFixed(3)+')');
      ctx.fillStyle=vg;ctx.fillRect(0,0,W,H);ctx.restore();
    }
    for(i=0;i<G.pending.length;i++)drawTelegraph(G.pending[i],now);
    for(i=0;i<G.redTel.length;i++)drawRedTell(G.redTel[i],now);
    for(i=0;i<G.eggs.length;i++)drawEgg(G.eggs[i]);
    for(i=0;i<G.crates.length;i++)drawCrate(G.crates[i]);
    for(i=0;i<G.enemies.length;i++)drawEnemy(G.enemies[i],now);
    for(i=0;i<G.mines.length;i++)drawMine(G.mines[i],now);
    for(i=0;i<G.eshots.length;i++)drawShot(G.eshots[i]);
    for(i=0;i<G.beams.length;i++)drawBeam(G.beams[i]);
    if(G.boss&&G.boss.beam)drawBeamCharge(G.boss);
    drawBunker(now);
    for(i=0;i<G.lances.length;i++)drawLance(G.lances[i]);
    for(i=0;i<G.novas.length;i++)drawNova(G.novas[i]);
    for(i=0;i<G.latched.length;i++)drawLatched(G.latched[i],now);
    for(i=0;i<gHints.length;i++)drawHint(gHints[i]);
    if(G.boost==='buckshot'&&!G.shield){
      ctx.save();ctx.strokeStyle='rgba(255,122,48,.3)';ctx.lineWidth=1.5;ctx.setLineDash([5,7]);
      ctx.beginPath();ctx.arc(CX,CY,CFG.boosts.buckshot.range*Z,0,TAU);ctx.stroke();ctx.setLineDash([]);ctx.restore();
    }
    if(feverOn()){
      ctx.save();ctx.globalAlpha=.1+.05*Math.sin(now/120);
      var fg=ctx.createRadialGradient(CX,CY,Math.min(W,H)*.3,CX,CY,Math.max(W,H)*.7);
      fg.addColorStop(0,'rgba(255,215,94,0)');fg.addColorStop(1,'rgba(255,158,61,.5)');
      ctx.fillStyle=fg;ctx.fillRect(0,0,W,H);ctx.restore();
    }
    if(G.boss)drawBoss(G.boss,now);
    for(i=0;i<G.bullets.length;i++)drawBullet(G.bullets[i]);
    for(i=0;i<G.reds.length;i++)drawRed(G.reds[i],now);
    for(i=0;i<G.rings.length;i++){
      var rg=G.rings[i],t2=1-rg.life/rg.max;
      ctx.globalAlpha=rg.life/rg.max;ctx.strokeStyle=rg.col;ctx.lineWidth=3;
      ctx.beginPath();ctx.arc(rg.x,rg.y,rg.r+t2*46,0,TAU);ctx.stroke();ctx.globalAlpha=1;
    }
    for(i=0;i<G.parts.length;i++){var p=G.parts[i];ctx.globalAlpha=Math.max(0,p.life/p.max);
      ctx.fillStyle=p.col;ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,TAU);ctx.fill();ctx.globalAlpha=1}
    for(i=0;i<G.floats.length;i++){
      var f=G.floats[i];ctx.globalAlpha=Math.max(0,f.life/f.max);
      ctx.font=(f.big?'700 20px ':'700 12px ')+'"JetBrains Mono",monospace';ctx.textAlign='center';
      ctx.lineWidth=3;ctx.strokeStyle='rgba(5,8,12,.85)';ctx.strokeText(f.txt,f.x,f.y);
      ctx.fillStyle=f.col;ctx.fillText(f.txt,f.x,f.y);ctx.globalAlpha=1;
    }
    if(G.flash>0){ctx.fillStyle='rgba(255,240,220,'+(G.flash*.5)+')';ctx.fillRect(0,0,W,H)}
    ctx.restore();
  }
  function drawHint(h){
    var pr=1-h.life/h.max,a=h.life/h.max;
    ctx.save();ctx.translate(h.x,h.y);
    if(h.dbl){
      ctx.globalAlpha=a*.9;ctx.strokeStyle=h.col;ctx.lineWidth=3;
      ctx.beginPath();ctx.arc(0,0,10+pr*34,0,TAU);ctx.stroke();
      ctx.globalAlpha=a*.5;ctx.lineWidth=1.5;
      ctx.beginPath();ctx.arc(0,0,4+pr*20,0,TAU);ctx.stroke();
    } else {
      ctx.globalAlpha=a*.55;ctx.strokeStyle=h.col;ctx.lineWidth=1.6;ctx.setLineDash([4,5]);
      ctx.beginPath();ctx.arc(0,0,CFG.gestures.doubleRadius*(.5+.5*pr),0,TAU);ctx.stroke();ctx.setLineDash([]);
      ctx.globalAlpha=a*.75;ctx.fillStyle=h.col;
      ctx.font='700 8px "JetBrains Mono",monospace';ctx.textAlign='center';
      ctx.fillText('×2',0,-CFG.gestures.doubleRadius*.62);
    }
    ctx.restore();
  }
  function drawTelegraph(P,now){
    var a=Math.atan2(CY-P.y,CX-P.x),pr=1-P.t/P.dur;
    ctx.save();ctx.translate(P.x,P.y);ctx.rotate(a);
    ctx.globalAlpha=.35+.4*Math.abs(Math.sin(now/90));
    ctx.fillStyle=P.kind==='clinger'?'#9bec3a':P.kind==='lurker'?'#c8a35a':'#ff4d61';
    ctx.beginPath();ctx.moveTo(12*Z,0);ctx.lineTo(-7*Z,-8*Z);ctx.lineTo(-3*Z,0);ctx.lineTo(-7*Z,8*Z);ctx.closePath();ctx.fill();
    ctx.restore();
    ctx.save();ctx.globalAlpha=.3;ctx.strokeStyle='#ff4d61';ctx.lineWidth=1.5;
    ctx.beginPath();ctx.arc(P.x,P.y,14*Z*(1-pr)+4,0,TAU);ctx.stroke();ctx.restore();
  }
  function drawRedTell(T,now){
    var px=clamp(T.x,26,W-26),py=clamp(T.y,26,H-26),pr=1-T.t/T.dur;
    var a=Math.atan2(CY-T.y,CX-T.x);
    ctx.save();ctx.translate(px,py);
    ctx.globalAlpha=.45+.45*Math.abs(Math.sin(now/110));
    ctx.strokeStyle='#ff2d4f';ctx.lineWidth=2.4;ctx.setLineDash([6,5]);
    ctx.beginPath();ctx.arc(0,0,26*(1-pr)+10,0,TAU);ctx.stroke();ctx.setLineDash([]);
    ctx.rotate(a);ctx.fillStyle='#ff2d4f';
    ctx.beginPath();ctx.moveTo(15,0);ctx.lineTo(-9,-10);ctx.lineTo(-4,0);ctx.lineTo(-9,10);ctx.closePath();ctx.fill();
    ctx.restore();
    ctx.save();ctx.font='700 10px "JetBrains Mono",monospace';ctx.textAlign='center';
    ctx.fillStyle='#ff2d4f';ctx.globalAlpha=.85;ctx.fillText('КРАСНЫЙ',px,py-32);ctx.restore();
  }
  function drawRed(s,now){
    var pulse=.6+.4*Math.abs(Math.sin(now/160));
    ctx.save();
    ctx.strokeStyle='rgba(255,45,79,.22)';ctx.lineWidth=2;ctx.setLineDash([9,9]);
    ctx.beginPath();ctx.moveTo(s.x,s.y);ctx.lineTo(CX,CY);ctx.stroke();ctx.setLineDash([]);
    ctx.restore();
    ctx.save();ctx.translate(s.x,s.y);
    var halo=ctx.createRadialGradient(0,0,0,0,0,s.r*3.1);
    halo.addColorStop(0,'rgba(255,45,79,'+(.5*pulse).toFixed(3)+')');
    halo.addColorStop(.45,'rgba(255,45,79,.18)');halo.addColorStop(1,'rgba(255,45,79,0)');
    ctx.fillStyle=halo;ctx.beginPath();ctx.arc(0,0,s.r*3.1,0,TAU);ctx.fill();
    ctx.save();ctx.rotate(now/420);
    ctx.strokeStyle='rgba(255,45,79,'+(.55+.35*pulse).toFixed(3)+')';ctx.lineWidth=2.2;ctx.setLineDash([7,6]);
    ctx.beginPath();ctx.arc(0,0,s.r*1.85,0,TAU);ctx.stroke();ctx.setLineDash([]);ctx.restore();
    ctx.save();ctx.rotate(-now/620);
    ctx.strokeStyle='rgba(255,215,94,.5)';ctx.lineWidth=1.4;
    for(var k=0;k<4;k++){var ka=k*Math.PI/2;
      ctx.beginPath();ctx.moveTo(Math.cos(ka)*s.r*1.3,Math.sin(ka)*s.r*1.3);
      ctx.lineTo(Math.cos(ka)*s.r*2.2,Math.sin(ka)*s.r*2.2);ctx.stroke()}
    ctx.restore();
    var core=ctx.createRadialGradient(0,0,0,0,0,s.r);
    core.addColorStop(0,'#fff');core.addColorStop(.35,'#ff8095');core.addColorStop(.75,'#ff2d4f');core.addColorStop(1,'#7a0418');
    ctx.fillStyle=core;ctx.beginPath();ctx.arc(0,0,s.r,0,TAU);ctx.fill();
    ctx.strokeStyle='rgba(255,255,255,'+(.4+.4*pulse).toFixed(3)+')';ctx.lineWidth=1.6;
    ctx.beginPath();ctx.arc(0,0,s.r,0,TAU);ctx.stroke();
    ctx.restore();
    if(s.x<0||s.x>W||s.y<0||s.y>H){
      var px=clamp(s.x,22,W-22),py=clamp(s.y,22,H-22),a=Math.atan2(s.y-CY,s.x-CX);
      ctx.save();ctx.translate(px,py);ctx.rotate(a);
      ctx.globalAlpha=.6+.35*Math.sin(now/130);ctx.fillStyle='#ff2d4f';
      ctx.beginPath();ctx.moveTo(14,0);ctx.lineTo(-9,-10);ctx.lineTo(-4,0);ctx.lineTo(-9,10);ctx.closePath();ctx.fill();
      ctx.restore();
    }
    ctx.save();ctx.font='700 10px "JetBrains Mono",monospace';ctx.textAlign='center';
    ctx.fillStyle='#ff8095';ctx.globalAlpha=.9;
    ctx.fillText('ТОЛЬКО ЩИТ · −'+CFG.red.dmg,clamp(s.x,54,W-54),clamp(s.y-s.r*2.6-8,16,H-8));
    ctx.restore();
  }
  function drawLance(L){
    var a=L.life/L.max;
    ctx.save();ctx.globalAlpha=a;
    ctx.strokeStyle='rgba(255,158,61,.55)';ctx.lineWidth=L.w*1.5*a;
    ctx.beginPath();ctx.moveTo(L.x1,L.y1);ctx.lineTo(L.x2,L.y2);ctx.stroke();
    ctx.strokeStyle='#fff';ctx.lineWidth=Math.max(1.5,L.w*.35*a);
    ctx.beginPath();ctx.moveTo(L.x1,L.y1);ctx.lineTo(L.x2,L.y2);ctx.stroke();
    ctx.restore();
  }
  function drawNova(N){
    var t=1-N.life/N.max,r=BR+(N.R-BR)*t,a=N.life/N.max;
    ctx.save();ctx.globalAlpha=a*.85;
    var g=ctx.createRadialGradient(CX,CY,r*.72,CX,CY,r);
    g.addColorStop(0,'rgba(176,107,255,0)');g.addColorStop(.7,'rgba(176,107,255,.28)');g.addColorStop(1,'rgba(233,239,252,.6)');
    ctx.fillStyle=g;ctx.beginPath();ctx.arc(CX,CY,r,0,TAU);ctx.fill();
    ctx.strokeStyle='#e9effc';ctx.lineWidth=3*a+1;ctx.beginPath();ctx.arc(CX,CY,r,0,TAU);ctx.stroke();
    ctx.restore();
  }
  function drawBullet(b){
    if(b.rocket){
      var heat=b.heat||0,n=b.trail.length;
      for(var i=1;i<n;i++){
        var t=i/n;
        ctx.strokeStyle=heat>.5?'rgba(255,242,192,'+(.5*t).toFixed(3)+')':'rgba(255,158,61,'+(.45*t).toFixed(3)+')';
        ctx.lineWidth=Math.max(1,b.r*(.4+1.5*t));
        ctx.beginPath();ctx.moveTo(b.trail[i-1].x,b.trail[i-1].y);ctx.lineTo(b.trail[i].x,b.trail[i].y);ctx.stroke();
      }
      var ang=Math.atan2(b.vy,b.vx),glow=b.r*(2.6+2.4*heat);
      var hg=ctx.createRadialGradient(b.x,b.y,0,b.x,b.y,glow);
      hg.addColorStop(0,'rgba(255,255,255,.95)');
      hg.addColorStop(.35,'rgba(255,215,94,'+(.6+.3*heat).toFixed(3)+')');
      hg.addColorStop(1,'rgba(255,122,48,0)');
      ctx.fillStyle=hg;ctx.beginPath();ctx.arc(b.x,b.y,glow,0,TAU);ctx.fill();
      ctx.save();ctx.translate(b.x,b.y);ctx.rotate(ang);
      ctx.fillStyle='#fff';ctx.beginPath();
      ctx.moveTo(b.r*1.9,0);ctx.lineTo(-b.r*.8,-b.r*.85);ctx.lineTo(-b.r*1.5,0);ctx.lineTo(-b.r*.8,b.r*.85);
      ctx.closePath();ctx.fill();
      ctx.fillStyle=heat>.5?'#fff2c0':'#ff9e3d';
      var flame=b.r*(1.4+3.2*heat);
      ctx.beginPath();ctx.moveTo(-b.r*1.3,-b.r*.5);ctx.lineTo(-b.r*1.3-flame,0);ctx.lineTo(-b.r*1.3,b.r*.5);ctx.closePath();ctx.fill();
      ctx.restore();
      return;
    }
    ctx.strokeStyle=b.col;ctx.globalAlpha=.55;ctx.lineWidth=Math.max(1,b.r*.8);
    ctx.beginPath();ctx.moveTo(b.px,b.py);ctx.lineTo(b.x,b.y);ctx.stroke();ctx.globalAlpha=1;
    var g=ctx.createRadialGradient(b.x,b.y,0,b.x,b.y,b.r+3);
    g.addColorStop(0,'#fff');g.addColorStop(.4,b.col);g.addColorStop(1,'rgba(0,0,0,0)');
    ctx.fillStyle=g;ctx.beginPath();ctx.arc(b.x,b.y,b.r+3,0,TAU);ctx.fill();
  }
  function drawBunker(now){
    ctx.save();ctx.globalAlpha=.25;
    var pg=ctx.createRadialGradient(CX,CY,BR*.4,CX,CY,BR*2.4);
    pg.addColorStop(0,'rgba(67,200,255,.35)');pg.addColorStop(1,'rgba(67,200,255,0)');
    ctx.fillStyle=pg;ctx.beginPath();ctx.arc(CX,CY,BR*2.4,0,TAU);ctx.fill();ctx.restore();
    ctx.save();ctx.translate(CX,CY);
    ctx.fillStyle='rgba(2,4,8,.55)';ctx.beginPath();ctx.arc(3,4,BR,0,TAU);ctx.fill();
    ctx.fillStyle='#1a2438';ctx.strokeStyle='#3d557f';ctx.lineWidth=2;
    ctx.beginPath();for(var i=0;i<8;i++){var a=i*Math.PI/4+Math.PI/8;ctx[i?'lineTo':'moveTo'](Math.cos(a)*BR,Math.sin(a)*BR)}
    ctx.closePath();ctx.fill();ctx.stroke();
    ctx.fillStyle='#22304a';ctx.beginPath();ctx.arc(0,0,BR*.6,0,TAU);ctx.fill();
    ctx.strokeStyle=G.shield?'#7fe9ff':'#43c8ff';ctx.stroke();
    ctx.rotate(G.aim);
    var barrel=G.shield?'#5d6d90':(G.boost?CFG.boosts[G.boost].color:(G.stim>0?'#ff9e3d':(feverOn()?'#ffd75e':'#93a3c4')));
    ctx.fillStyle=barrel;ctx.fillRect(BR*.25,-BR*.12,BR*.8,BR*.24);
    ctx.restore();
    if(perkL('turret')){ctx.save();ctx.strokeStyle='#3ddc84';ctx.globalAlpha=.5;ctx.lineWidth=1.5;
      ctx.beginPath();ctx.arc(CX,CY,BR+3,0,TAU);ctx.stroke();ctx.restore()}
    if(G.stim>0){ctx.save();ctx.globalAlpha=.25+Math.sin(now/90)*.1;ctx.strokeStyle='#ff9e3d';ctx.lineWidth=3;
      ctx.beginPath();ctx.arc(CX,CY,BR+8,0,TAU);ctx.stroke();ctx.restore()}
    if(G.boost){
      var frac=G.boostAmmo/CFG.boosts[G.boost].ammo;
      ctx.save();ctx.strokeStyle=CFG.boosts[G.boost].color;ctx.globalAlpha=.75;ctx.lineWidth=2.5;
      ctx.beginPath();ctx.arc(CX,CY,BR+6,-Math.PI/2,-Math.PI/2+TAU*frac);ctx.stroke();ctx.restore();
    }
    var ef=G.energy/maxEnergy();
    ctx.save();ctx.globalAlpha=.5;ctx.strokeStyle=freeShield()?'#ffd75e':'#43c8ff';ctx.lineWidth=2;
    ctx.beginPath();ctx.arc(CX,CY,BR+11,-Math.PI/2,-Math.PI/2+TAU*ef);ctx.stroke();ctx.restore();
    if(G.shield){
      var half=shieldHalf(),pulse=.55+.2*Math.sin(now/140);
      ctx.save();ctx.translate(CX,CY);ctx.rotate(G.aim);
      var sg=ctx.createRadialGradient(0,0,BR*.7,0,0,SR+6);
      sg.addColorStop(0,'rgba(127,233,255,'+(.10*pulse)+')');
      sg.addColorStop(.75,'rgba(67,200,255,'+(.22*pulse)+')');
      sg.addColorStop(1,'rgba(127,233,255,'+(.42*pulse)+')');
      ctx.fillStyle=sg;ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,SR+6,-half,half);ctx.closePath();ctx.fill();
      ctx.strokeStyle=freeShield()?'rgba(255,215,94,.9)':'rgba(127,233,255,.9)';ctx.lineWidth=3;
      ctx.beginPath();ctx.arc(0,0,SR+6,-half,half);ctx.stroke();
      ctx.strokeStyle='rgba(233,239,252,.45)';ctx.lineWidth=1.4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(-half)*BR,Math.sin(-half)*BR);ctx.lineTo(Math.cos(-half)*(SR+6),Math.sin(-half)*(SR+6));
      ctx.moveTo(Math.cos(half)*BR,Math.sin(half)*BR);ctx.lineTo(Math.cos(half)*(SR+6),Math.sin(half)*(SR+6));
      ctx.stroke();
      for(var s=0;s<5;s++){
        var aa=-half+((now/700+s/5)%1)*(half*2);
        ctx.globalAlpha=.35;ctx.strokeStyle='#e9effc';ctx.lineWidth=1;
        ctx.beginPath();ctx.arc(0,0,BR+8+((now/9+s*13)%Math.max(1,SR-BR)),aa-.06,aa+.06);ctx.stroke();
      }
      ctx.restore();
      ctx.save();ctx.font='700 10px "JetBrains Mono",monospace';ctx.textAlign='center';
      ctx.fillStyle=freeShield()?'#ffd75e':'#7fe9ff';ctx.globalAlpha=.85;
      ctx.fillText(freeShield()?'ЩИТ · ПУЛЬСАР':'ЩИТ '+Math.round(half*2*180/Math.PI)+'°',CX,CY+SR+20);ctx.restore();
    }
  }
  function drawLatched(L,now){
    var p=latchedPos(L);
    ctx.save();ctx.translate(p.x,p.y);ctx.rotate(L.ang+Math.PI/2+Math.sin(L.ph)*.12);ctx.scale(Z,Z);
    ctx.fillStyle='#2a4a1a';ctx.beginPath();ctx.ellipse(0,0,11,8,0,0,TAU);ctx.fill();
    ctx.fillStyle='#9bec3a';ctx.beginPath();ctx.ellipse(0,-2,7,5,0,0,TAU);ctx.fill();
    ctx.strokeStyle='#9bec3a';ctx.lineWidth=1.6;
    for(var k=0;k<4;k++){var la=-1.2+k*.8;ctx.beginPath();ctx.moveTo(Math.cos(la)*8,Math.sin(la)*6);
      ctx.lineTo(Math.cos(la)*14,Math.sin(la)*11);ctx.stroke()}
    ctx.fillStyle='#ff4d61';ctx.beginPath();ctx.arc(-3,-3,1.8,0,TAU);ctx.arc(3,-3,1.8,0,TAU);ctx.fill();
    ctx.restore();
    var danger=L.drainT<.6;
    ctx.save();ctx.globalAlpha=danger?.8:.45;ctx.strokeStyle=danger?'#ff4d61':'#9bec3a';ctx.lineWidth=1.6;ctx.setLineDash([3,4]);
    ctx.beginPath();ctx.arc(p.x,p.y,(17+Math.sin(now/140)*2)*Z,0,TAU);ctx.stroke();ctx.setLineDash([]);ctx.restore();
  }
  function drawBuffMark(e,now){
    var t=CFG.buffs.types[e.buff];if(!t)return;
    ctx.save();ctx.globalAlpha=.55;ctx.strokeStyle=t.color;ctx.lineWidth=1.5;
    ctx.beginPath();ctx.arc(e.x,e.y,e.r+3,0,TAU);ctx.stroke();ctx.restore();
    ctx.save();ctx.translate(e.x,e.y+e.r+9);ctx.scale(Math.max(.8,Z),Math.max(.8,Z));
    ctx.fillStyle='rgba(8,13,20,.88)';ctx.beginPath();ctx.arc(0,0,6,0,TAU);ctx.fill();
    ctx.strokeStyle=t.color;ctx.lineWidth=1.2;ctx.stroke();ctx.fillStyle=t.color;ctx.lineWidth=1.4;ctx.beginPath();
    if(e.buff==='rage'){ctx.moveTo(1,-4);ctx.lineTo(-2,0);ctx.lineTo(0,0);ctx.lineTo(-1,4);ctx.lineTo(2,0);ctx.lineTo(0,0);ctx.closePath();ctx.fill()}
    else if(e.buff==='carapace'){for(var k=0;k<6;k++){var a=k*1.0472;ctx[k?'lineTo':'moveTo'](Math.cos(a)*3.4,Math.sin(a)*3.4)}ctx.closePath();ctx.stroke()}
    else if(e.buff==='acid'){ctx.moveTo(0,-4);ctx.quadraticCurveTo(3.4,0,0,3.6);ctx.quadraticCurveTo(-3.4,0,0,-4);ctx.closePath();ctx.fill()}
    else if(e.buff==='regen'){ctx.moveTo(0,-3.6);ctx.lineTo(0,3.6);ctx.moveTo(-3.6,0);ctx.lineTo(3.6,0);ctx.stroke()}
    else{ctx.moveTo(0,-4);ctx.lineTo(3.2,0);ctx.lineTo(0,4);ctx.lineTo(-3.2,0);ctx.closePath();ctx.stroke()}
    ctx.restore();
    if(e.shield>0){
      ctx.save();ctx.globalAlpha=.5+.2*Math.sin(now/110);ctx.strokeStyle='#b06bff';ctx.lineWidth=1.6;
      ctx.beginPath();for(var h=0;h<6;h++){var ah=h*1.0472+.5;
        ctx[h?'lineTo':'moveTo'](e.x+Math.cos(ah)*(e.r+6),e.y+Math.sin(ah)*(e.r+6))}
      ctx.closePath();ctx.stroke();ctx.restore();
    }
  }
  function drawEnemy(e,now){
    var C=CFG.enemies[e.kind];
    if(e.kind==='lurker'&&e.st==='burrow'){
      ctx.save();ctx.translate(e.x,e.y);
      ctx.fillStyle='rgba(74,58,24,.85)';ctx.beginPath();ctx.ellipse(0,0,e.r*1.1,e.r*.5,0,0,TAU);ctx.fill();
      ctx.strokeStyle='#c8a35a';ctx.globalAlpha=.5+.3*Math.sin(now/160);ctx.lineWidth=1.6;
      ctx.beginPath();ctx.ellipse(0,0,e.r*1.25,e.r*.62,0,0,TAU);ctx.stroke();ctx.restore();return;
    }
    if(e.kind==='queen'){
      ctx.save();ctx.globalAlpha=.2;ctx.strokeStyle=C.c2;ctx.lineWidth=2;
      ctx.beginPath();ctx.arc(e.x,e.y,CFG.enemies.queen.auraR*Z,0,TAU);ctx.stroke();
      ctx.globalAlpha=.05;ctx.fillStyle=C.c2;ctx.fill();ctx.restore();
    }
    ctx.save();ctx.translate(e.x,e.y);
    var ang=(e.kind==='over'||e.kind==='drone'||e.kind==='muta')?0:Math.atan2(CY-e.y,CX-e.x);
    ctx.rotate(ang);
    if(e.golden){ctx.shadowColor='#ffd75e';ctx.shadowBlur=14}
    if(e.kind==='zerg'){
      ctx.fillStyle=C.c1;ctx.beginPath();ctx.ellipse(0,0,e.r,e.r*.75,0,0,TAU);ctx.fill();
      ctx.fillStyle=C.c2;ctx.beginPath();ctx.ellipse(-2,0,e.r*.7,e.r*.5,0,0,TAU);ctx.fill();
      ctx.strokeStyle=C.c3;ctx.lineWidth=2;ctx.beginPath();
      ctx.moveTo(e.r*.6,-e.r*.4);ctx.lineTo(e.r*1.2,-e.r*.7);ctx.moveTo(e.r*.6,e.r*.4);ctx.lineTo(e.r*1.2,e.r*.7);ctx.stroke();
      ctx.fillStyle=C.c3;ctx.beginPath();ctx.arc(e.r*.35,-3,2,0,TAU);ctx.arc(e.r*.35,3,2,0,TAU);ctx.fill();
    } else if(e.kind==='bane'){
      var pu=1+Math.sin(e.ph*2)*.12;
      ctx.fillStyle=C.c1;ctx.beginPath();ctx.arc(0,0,e.r*pu,0,TAU);ctx.fill();
      ctx.fillStyle=C.c2;ctx.beginPath();ctx.arc(0,0,e.r*.55*pu,0,TAU);ctx.fill();
      ctx.strokeStyle=C.c3;ctx.lineWidth=2;
      for(var s2=0;s2<6;s2++){var a2=s2*1.047;ctx.beginPath();
        ctx.moveTo(Math.cos(a2)*e.r*.8,Math.sin(a2)*e.r*.8);ctx.lineTo(Math.cos(a2)*e.r*1.15,Math.sin(a2)*e.r*1.15);ctx.stroke()}
    } else if(e.kind==='roach'){
      ctx.fillStyle=C.c1;ctx.beginPath();ctx.ellipse(0,0,e.r,e.r*.7,0,0,TAU);ctx.fill();
      ctx.fillStyle=C.c2;ctx.beginPath();ctx.ellipse(-3,0,e.r*.75,e.r*.5,0,0,TAU);ctx.fill();
      ctx.strokeStyle='#4a5a2a';ctx.lineWidth=2;ctx.beginPath();ctx.arc(-4,0,e.r*.5,-1.2,1.2);ctx.stroke();
      ctx.fillStyle=C.c3;ctx.beginPath();ctx.arc(e.r*.5,-4,2.4,0,TAU);ctx.arc(e.r*.5,4,2.4,0,TAU);ctx.fill();
    } else if(e.kind==='hydra'){
      ctx.fillStyle=C.c1;ctx.beginPath();ctx.ellipse(0,0,e.r*1.15,e.r*.6,0,0,TAU);ctx.fill();
      ctx.fillStyle=C.c2;ctx.beginPath();ctx.ellipse(e.r*.3,0,e.r*.6,e.r*.42,0,0,TAU);ctx.fill();
      ctx.strokeStyle=C.c3;ctx.lineWidth=2;
      for(var sp=0;sp<4;sp++){var sx=-e.r*.8+sp*e.r*.45;ctx.beginPath();ctx.moveTo(sx,-e.r*.4);ctx.lineTo(sx+e.r*.2,-e.r*.95);ctx.stroke()}
      ctx.fillStyle=C.c3;ctx.beginPath();ctx.arc(e.r*.7,-2,2,0,TAU);ctx.arc(e.r*.7,2,2,0,TAU);ctx.fill();
    } else if(e.kind==='queen'){
      ctx.fillStyle=C.c1;ctx.beginPath();ctx.ellipse(0,0,e.r,e.r*.8,0,0,TAU);ctx.fill();
      ctx.fillStyle=C.c2;ctx.beginPath();ctx.ellipse(-3,-2,e.r*.62,e.r*.5,0,0,TAU);ctx.fill();
      ctx.strokeStyle=C.c2;ctx.lineWidth=2.5;
      for(var cr=0;cr<3;cr++){var ca=-1.2+cr*.6;ctx.beginPath();
        ctx.moveTo(Math.cos(ca)*e.r*.6,Math.sin(ca)*e.r*.6-e.r*.3);
        ctx.lineTo(Math.cos(ca)*e.r*1.1,Math.sin(ca)*e.r*1.1-e.r*.6);ctx.stroke()}
      ctx.fillStyle=C.c3;ctx.beginPath();ctx.arc(e.r*.4,-3,2.4,0,TAU);ctx.arc(e.r*.4,3,2.4,0,TAU);ctx.fill();
    } else if(e.kind==='clinger'){
      ctx.fillStyle=C.c1;ctx.beginPath();ctx.ellipse(0,0,e.r,e.r*.72,0,0,TAU);ctx.fill();
      ctx.fillStyle=C.c2;ctx.beginPath();ctx.ellipse(-1,-1,e.r*.6,e.r*.45,0,0,TAU);ctx.fill();
      ctx.strokeStyle=C.c2;ctx.lineWidth=1.6;
      for(var lg=0;lg<4;lg++){var la2=-1+lg*.7;ctx.beginPath();
        ctx.moveTo(Math.cos(la2)*e.r*.7,Math.sin(la2)*e.r*.6);ctx.lineTo(Math.cos(la2)*e.r*1.4,Math.sin(la2)*e.r*1.1);ctx.stroke()}
      ctx.fillStyle=C.c3;ctx.beginPath();ctx.arc(e.r*.4,-2,1.8,0,TAU);ctx.arc(e.r*.4,2,1.8,0,TAU);ctx.fill();
    } else if(e.kind==='lurker'){
      ctx.fillStyle=C.c1;ctx.beginPath();ctx.ellipse(0,0,e.r*1.1,e.r*.68,0,0,TAU);ctx.fill();
      ctx.fillStyle=C.c2;ctx.beginPath();ctx.ellipse(-2,0,e.r*.7,e.r*.46,0,0,TAU);ctx.fill();
      ctx.strokeStyle=C.c3;ctx.lineWidth=2.2;
      for(var lk=0;lk<5;lk++){var la3=-1.1+lk*.55;ctx.beginPath();
        ctx.moveTo(Math.cos(la3)*e.r*.5,Math.sin(la3)*e.r*.5);ctx.lineTo(Math.cos(la3)*e.r*1.35,Math.sin(la3)*e.r*1.35);ctx.stroke()}
      ctx.fillStyle='#ff4d61';ctx.beginPath();ctx.arc(e.r*.55,-3,2.2,0,TAU);ctx.arc(e.r*.55,3,2.2,0,TAU);ctx.fill();
    } else if(e.kind==='drone'){
      ctx.fillStyle=C.c1;ctx.beginPath();
      for(var d6=0;d6<6;d6++){var da=d6*1.0472;ctx[d6?'lineTo':'moveTo'](Math.cos(da)*e.r,Math.sin(da)*e.r)}
      ctx.closePath();ctx.fill();ctx.strokeStyle=C.c3;ctx.lineWidth=1.5;ctx.stroke();
      ctx.fillStyle=C.c2;ctx.beginPath();ctx.arc(0,0,e.r*.4,0,TAU);ctx.fill();
      ctx.strokeStyle='rgba(67,200,255,.5)';ctx.lineWidth=1.2;
      for(var rt=0;rt<4;rt++){var ra=rt*1.5708+e.ph;
        ctx.beginPath();ctx.arc(Math.cos(ra)*e.r*.9,Math.sin(ra)*e.r*.9,e.r*.45,0,TAU);ctx.stroke()}
    } else if(e.kind==='muta'){
      ctx.fillStyle=C.c1;ctx.beginPath();ctx.ellipse(0,0,e.r*.9,e.r*.6,0,0,TAU);ctx.fill();
      ctx.fillStyle=C.c2;ctx.beginPath();ctx.ellipse(-2,0,e.r*.55,e.r*.4,0,0,TAU);ctx.fill();
      var wf=Math.sin(e.ph*3)*.3;ctx.strokeStyle=C.c3;ctx.lineWidth=2;ctx.beginPath();
      ctx.moveTo(-2,-e.r*.3);ctx.quadraticCurveTo(-e.r*1.2,-e.r*(1+wf),-e.r*1.7,-e.r*.4);
      ctx.moveTo(-2,e.r*.3);ctx.quadraticCurveTo(-e.r*1.2,e.r*(1+wf),-e.r*1.7,e.r*.4);
      ctx.moveTo(e.r*.4,0);ctx.quadraticCurveTo(e.r*1.3,-e.r*.6*(1+wf),e.r*1.8,0);ctx.stroke();
      ctx.fillStyle=C.c3;ctx.beginPath();ctx.arc(e.r*.45,-2,1.8,0,TAU);ctx.arc(e.r*.45,2,1.8,0,TAU);ctx.fill();
    } else {
      ctx.fillStyle=e.golden?'#6a4a10':C.c1;ctx.beginPath();ctx.ellipse(0,0,e.r,e.r*.8,0,0,TAU);ctx.fill();
      ctx.fillStyle=e.golden?'#ffd75e':C.c2;ctx.beginPath();ctx.ellipse(-3,-3,e.r*.6,e.r*.45,0,0,TAU);ctx.fill();
      ctx.strokeStyle=e.golden?'#ffe9a0':C.c3;ctx.lineWidth=2;ctx.beginPath();
      ctx.moveTo(-6,e.r*.7);ctx.quadraticCurveTo(-10,e.r*1.2,-14,e.r*1.1);
      ctx.moveTo(4,e.r*.7);ctx.quadraticCurveTo(2,e.r*1.3,-2,e.r*1.2);ctx.stroke();
    }
    ctx.restore();
    if(e.elite){
      ctx.save();ctx.globalAlpha=.55+.25*Math.sin(now/120);
      ctx.strokeStyle='#ff4d61';ctx.lineWidth=2;ctx.beginPath();ctx.arc(e.x,e.y,e.r+5,0,TAU);ctx.stroke();
      ctx.strokeStyle='#ffd75e';ctx.lineWidth=1;ctx.beginPath();ctx.arc(e.x,e.y,e.r+8,0,TAU);ctx.stroke();ctx.restore();
    }
    if(e.golden){
      ctx.save();ctx.globalAlpha=.8;ctx.strokeStyle='#ffd75e';ctx.lineWidth=1.6;ctx.setLineDash([4,5]);
      ctx.beginPath();ctx.arc(e.x,e.y,e.r+8+Math.sin(now/130)*2,0,TAU);ctx.stroke();ctx.setLineDash([]);
      ctx.font='700 10px "JetBrains Mono",monospace';ctx.textAlign='center';ctx.fillStyle='#ffd75e';
      ctx.fillText('ТАП',e.x,e.y-e.r-12);ctx.restore();
    }
    if(e.slow>0){ctx.save();ctx.globalAlpha=.5;ctx.strokeStyle='#7fe9ff';ctx.lineWidth=1.4;
      ctx.beginPath();ctx.arc(e.x,e.y,e.r+6,0,TAU);ctx.stroke();ctx.restore()}
    if(e.buffed){ctx.save();ctx.globalAlpha=.8;ctx.strokeStyle=CFG.enemies.queen.c2;ctx.lineWidth=1.5;
      ctx.beginPath();ctx.arc(e.x,e.y,e.r+4,0,TAU);ctx.stroke();ctx.restore()}
    if(e.buff)drawBuffMark(e,now);
    if(e.flash>0){ctx.save();ctx.globalAlpha=e.flash/.12*.8;ctx.fillStyle='#fff';
      ctx.beginPath();ctx.arc(e.x,e.y,e.r+3,0,TAU);ctx.fill();ctx.restore()}
    if(e.maxHp>1||perkL('scan')){
      var pips=Math.min(Math.max(1,e.maxHp),8),per=Math.max(1,e.maxHp)/pips;
      for(var h=0;h<pips;h++){
        ctx.fillStyle=(h+1)*per<=e.hp?'#9bec3a':'rgba(147,163,196,.3)';
        ctx.beginPath();ctx.arc(e.x-(pips-1)*3.5+h*7,e.y-e.r-7,2.4,0,TAU);ctx.fill();
      }
    }
  }
  function drawShot(s){
    var col=s.kind==='arc'?'#ff9e3d':s.kind==='orb'?'#b06bff':s.kind==='spike'?'#c8a35a':'#9bec3a';
    ctx.strokeStyle=col;ctx.globalAlpha=.5;ctx.lineWidth=2;
    ctx.beginPath();ctx.moveTo(s.px,s.py);ctx.lineTo(s.x,s.y);ctx.stroke();ctx.globalAlpha=1;
    var g=ctx.createRadialGradient(s.x,s.y,0,s.x,s.y,s.r+4);
    g.addColorStop(0,'#fff');g.addColorStop(.45,col);g.addColorStop(1,'rgba(0,0,0,0)');
    ctx.fillStyle=g;ctx.beginPath();ctx.arc(s.x,s.y,s.r+4,0,TAU);ctx.fill();
    if(s.kind==='spike'){
      ctx.save();ctx.translate(s.x,s.y);ctx.rotate(Math.atan2(s.vy,s.vx));ctx.fillStyle=col;
      ctx.beginPath();ctx.moveTo(7,0);ctx.lineTo(-4,-3);ctx.lineTo(-4,3);ctx.closePath();ctx.fill();ctx.restore();
    }
    if(s.arc&&s.t>.55){
      ctx.save();ctx.globalAlpha=(s.t-.55)*1.4;ctx.strokeStyle='#ffd9a0';ctx.lineWidth=1.4;
      ctx.beginPath();ctx.arc(s.x,s.y,s.r+7,0,TAU);ctx.stroke();ctx.restore();
    }
  }
  function drawMine(m,now){
    var heat=m.heat||0;
    if(heat>.35){
      var ang=Math.atan2(m.vy,m.vx),fl=m.r*(1.2+2.6*heat);
      ctx.save();ctx.translate(m.x,m.y);ctx.rotate(ang);
      ctx.fillStyle=heat>.6?'rgba(255,242,192,.8)':'rgba(255,158,61,.7)';
      ctx.beginPath();ctx.moveTo(-m.r*.9,-m.r*.45);ctx.lineTo(-m.r*.9-fl,0);ctx.lineTo(-m.r*.9,m.r*.45);ctx.closePath();ctx.fill();
      ctx.restore();
    }
    ctx.save();ctx.translate(m.x,m.y);ctx.rotate(m.ph*.5);
    ctx.fillStyle=m.flash>0?'#fff':'#4a2a10';ctx.beginPath();ctx.arc(0,0,m.r,0,TAU);ctx.fill();
    ctx.strokeStyle='#ff9e3d';ctx.lineWidth=1.8;
    for(var i=0;i<6;i++){var a=i*1.047;ctx.beginPath();ctx.moveTo(Math.cos(a)*m.r,Math.sin(a)*m.r);
      ctx.lineTo(Math.cos(a)*(m.r+5),Math.sin(a)*(m.r+5));ctx.stroke()}
    ctx.fillStyle='#ff4d61';ctx.globalAlpha=.6+.4*Math.sin(m.ph*(2+6*heat));
    ctx.beginPath();ctx.arc(0,0,m.r*.4,0,TAU);ctx.fill();ctx.restore();
  }
  function drawEgg(e){
    var pr=e.t/e.dur;
    ctx.save();ctx.translate(e.x,e.y);
    var pu=1+Math.sin(e.ph*2)*.06;
    ctx.fillStyle=e.flash>0?'#fff':'#2f4a18';ctx.beginPath();ctx.ellipse(0,0,e.r*pu,e.r*1.15*pu,0,0,TAU);ctx.fill();
    ctx.fillStyle='#9bec3a';ctx.globalAlpha=.55+.35*pr;ctx.beginPath();ctx.ellipse(0,1,e.r*.55,e.r*.75,0,0,TAU);ctx.fill();
    ctx.globalAlpha=1;ctx.strokeStyle='#ff4d61';ctx.lineWidth=2;
    ctx.beginPath();ctx.arc(0,0,e.r+5,-Math.PI/2,-Math.PI/2+TAU*pr);ctx.stroke();ctx.restore();
    var w=22,x=e.x-w/2,y=e.y-e.r-10;
    ctx.fillStyle='rgba(8,13,20,.85)';ctx.fillRect(x,y,w,3);
    ctx.fillStyle='#9bec3a';ctx.fillRect(x,y,w*(e.hp/e.maxHp),3);
  }
  function drawBeamCharge(b){
    var pr=b.beam.t/b.beam.dur;
    ctx.save();ctx.strokeStyle='rgba(255,158,61,'+(.25+.45*pr)+')';ctx.lineWidth=2+5*pr;ctx.setLineDash([9,7]);
    ctx.beginPath();ctx.moveTo(b.x,b.y);ctx.lineTo(CX,CY);ctx.stroke();ctx.setLineDash([]);ctx.restore();
  }
  function drawBeam(bm){
    var a=bm.life/bm.max;
    ctx.save();ctx.globalAlpha=a;ctx.strokeStyle='#fff';ctx.lineWidth=3+9*a;
    ctx.beginPath();ctx.moveTo(bm.x1,bm.y1);ctx.lineTo(bm.x2,bm.y2);ctx.stroke();
    ctx.strokeStyle=bm.col;ctx.lineWidth=12*a;ctx.globalAlpha=a*.5;
    ctx.beginPath();ctx.moveTo(bm.x1,bm.y1);ctx.lineTo(bm.x2,bm.y2);ctx.stroke();ctx.restore();
  }
  function drawGuards(b,col){
    for(var i=0;i<b.guards.length;i++){
      var g=b.guards[i],gf=g.hp/g.maxHp;
      ctx.save();ctx.translate(g.x,g.y);ctx.rotate(g.angle+Math.PI/2);
      ctx.beginPath();for(var k=0;k<6;k++){var a3=k*1.0472;ctx[k?'lineTo':'moveTo'](Math.cos(a3)*g.r,Math.sin(a3)*g.r)}ctx.closePath();
      ctx.fillStyle=g.flash>0?'#fff':'rgba(127,233,255,'+(.3+.45*gf).toFixed(2)+')';ctx.fill();
      ctx.strokeStyle='rgba(233,239,252,.65)';ctx.lineWidth=1.5;ctx.stroke();
      ctx.fillStyle='#0b3a4a';ctx.beginPath();ctx.arc(0,0,g.r*.35,0,TAU);ctx.fill();ctx.restore();
      var gw=16,gx=g.x-gw/2,gy=g.y-g.r-6;
      ctx.fillStyle='rgba(8,13,20,.85)';ctx.fillRect(gx,gy,gw,3);
      ctx.fillStyle=col;ctx.fillRect(gx,gy,gw*gf,3);
    }
  }
  function drawCrystals(b){
    for(var i=0;i<b.crystals.length;i++){
      var c=b.crystals[i],cf=c.hp/c.maxHp;
      ctx.save();ctx.translate(c.x,c.y);ctx.rotate(c.angle);
      ctx.beginPath();ctx.moveTo(0,-c.r);ctx.lineTo(c.r*.7,0);ctx.lineTo(0,c.r);ctx.lineTo(-c.r*.7,0);ctx.closePath();
      ctx.fillStyle=c.flash>0?'#fff':'rgba(176,107,255,'+(.32+.45*cf).toFixed(2)+')';ctx.fill();
      ctx.strokeStyle='rgba(233,239,252,.6)';ctx.lineWidth=1.4;ctx.stroke();ctx.restore();
      var cw=16,cx2=c.x-cw/2,cy2=c.y-c.r-6;
      ctx.fillStyle='rgba(8,13,20,.85)';ctx.fillRect(cx2,cy2,cw,3);
      ctx.fillStyle='#b06bff';ctx.fillRect(cx2,cy2,cw*cf,3);
    }
  }
  function drawBoss(b,now){
    var i,fade=b.dying?clamp(b.deathT/CFG.boss.death,0,1):1,scale=b.dying?1+(1-fade)*.22:1;
    if(b.guards.length&&!b.dying){
      ctx.save();ctx.strokeStyle='rgba(127,233,255,.16)';ctx.lineWidth=1.5;ctx.setLineDash([4,6]);
      ctx.beginPath();ctx.arc(b.x,b.y,guardR(b),0,TAU);ctx.stroke();ctx.setLineDash([]);ctx.restore();
    }
    if(b.crystals.length&&!b.dying){
      ctx.save();ctx.strokeStyle='rgba(176,107,255,.16)';ctx.lineWidth=1.5;ctx.setLineDash([4,6]);
      ctx.beginPath();ctx.arc(b.x,b.y,crR(b),0,TAU);ctx.stroke();ctx.setLineDash([]);ctx.restore();
    }
    var phaseCol=b.type==='omega'?(b.p===1?'#7fe9ff':b.p===2?'#ff9e3d':'#b06bff'):null;
    ctx.save();ctx.translate(b.x,b.y);ctx.scale(scale,scale);ctx.globalAlpha=fade;
    if((b.type==='prism'||(b.type==='omega'&&b.p===3))&&b.phaseT>0)ctx.globalAlpha=fade*.38;
    var pu=1+Math.sin(b.ph)*.06;
    if(b.type==='cruiser'||(b.type==='omega'&&b.p===2)){
      ctx.rotate(Math.atan2(CY-b.y,CX-b.x));
      ctx.fillStyle=(b.p2||b.p===2)?'#5a2a08':'#3a2410';
      ctx.beginPath();ctx.moveTo(b.r*1.3,0);ctx.lineTo(b.r*.5,-b.r*.62);ctx.lineTo(-b.r*1.1,-b.r*.5);
      ctx.lineTo(-b.r*1.3,0);ctx.lineTo(-b.r*1.1,b.r*.5);ctx.lineTo(b.r*.5,b.r*.62);ctx.closePath();ctx.fill();
      ctx.strokeStyle='#ff9e3d';ctx.lineWidth=2;ctx.stroke();
      if(bossArmored(b)){ctx.strokeStyle='rgba(255,158,61,.55)';ctx.lineWidth=3;
        ctx.beginPath();ctx.arc(0,0,b.r*1.15,0,TAU);ctx.stroke()}
      ctx.fillStyle=b.beam?'#fff':'#ffd75e';ctx.beginPath();
      ctx.arc(b.r*.55,0,b.beam?b.r*.34*(1+.2*Math.sin(b.ph*6)):b.r*.2,0,TAU);ctx.fill();
      if(b.beam){ctx.strokeStyle='#ff4d61';ctx.lineWidth=2.5;ctx.beginPath();
        ctx.arc(b.r*.55,0,b.r*.5,-Math.PI/2,-Math.PI/2+TAU*(b.beam.t/b.beam.dur));ctx.stroke()}
    } else if(b.type==='brood'){
      ctx.fillStyle=b.p2?'#2f5a12':'#26400f';
      ctx.beginPath();ctx.ellipse(0,0,b.r*1.15*pu,b.r*.95*pu,0,0,TAU);ctx.fill();
      ctx.fillStyle='#9bec3a';ctx.globalAlpha=fade*.8;
      for(i=0;i<5;i++){var sa=i*1.2566+b.ph*.2;ctx.beginPath();
        ctx.ellipse(Math.cos(sa)*b.r*.55,Math.sin(sa)*b.r*.45,b.r*.22,b.r*.17,sa,0,TAU);ctx.fill()}
      ctx.globalAlpha=fade;ctx.strokeStyle='#6a8a3a';ctx.lineWidth=3;
      for(i=0;i<6;i++){var ta=i*1.047+.3;ctx.beginPath();
        ctx.moveTo(Math.cos(ta)*b.r*.9,Math.sin(ta)*b.r*.8);
        ctx.quadraticCurveTo(Math.cos(ta)*b.r*1.5,Math.sin(ta)*b.r*1.4,Math.cos(ta)*b.r*1.7,Math.sin(ta)*b.r*1.6);ctx.stroke()}
      ctx.fillStyle=G.eggs.length?'#ff4d61':'#ffd75e';ctx.beginPath();ctx.arc(0,0,b.r*.26*pu,0,TAU);ctx.fill();
    } else {
      var body=phaseCol||(b.p2?'#40104a':'#2a1040'),glow=phaseCol||(b.p2?'#ff6bff':'#b06bff');
      if(b.type==='prism'||b.type==='omega'){
        ctx.rotate(b.ph*.3);ctx.fillStyle=body;ctx.beginPath();
        ctx.moveTo(0,-b.r*1.15);ctx.lineTo(b.r*.85,0);ctx.lineTo(0,b.r*1.15);ctx.lineTo(-b.r*.85,0);ctx.closePath();ctx.fill();
        ctx.strokeStyle=glow;ctx.lineWidth=2;ctx.stroke();
        ctx.fillStyle='#ff6bff';ctx.globalAlpha=fade*.75;ctx.beginPath();
        ctx.moveTo(0,-b.r*.5);ctx.lineTo(b.r*.36,0);ctx.lineTo(0,b.r*.5);ctx.lineTo(-b.r*.36,0);ctx.closePath();ctx.fill();
        ctx.globalAlpha=fade;
      } else {
        ctx.fillStyle=body;ctx.beginPath();ctx.ellipse(0,0,b.r*pu,b.r*.8*pu,0,0,TAU);ctx.fill();
        ctx.fillStyle=glow;ctx.beginPath();ctx.ellipse(-4,-4,b.r*.6,b.r*.45,0,0,TAU);ctx.fill();
        ctx.strokeStyle='#5a2a9a';ctx.lineWidth=3;
        for(i=0;i<4;i++){var a=i*1.57+.6;ctx.beginPath();
          ctx.moveTo(Math.cos(a)*b.r*.7,Math.sin(a)*b.r*.7);
          ctx.quadraticCurveTo(Math.cos(a)*b.r*1.5,Math.sin(a)*b.r*1.5+6,Math.cos(a)*b.r*1.8,Math.sin(a)*b.r*1.8);ctx.stroke()}
        ctx.fillStyle='#ff4d61';ctx.beginPath();ctx.arc(b.r*.25,-4,3.4,0,TAU);ctx.arc(b.r*.25,6,3.4,0,TAU);ctx.fill();
        if(b.weak>0){
          var wp=.6+.4*Math.abs(Math.sin(now/100));
          ctx.fillStyle='rgba(127,233,255,'+wp+')';ctx.beginPath();ctx.arc(0,0,b.r*.42,0,TAU);ctx.fill();
          ctx.strokeStyle='#7fe9ff';ctx.lineWidth=2.5;ctx.setLineDash([5,4]);
          ctx.beginPath();ctx.arc(0,0,b.r*.8,now/300,now/300+TAU);ctx.stroke();ctx.setLineDash([]);
          ctx.strokeStyle='#ffd75e';ctx.lineWidth=3;ctx.beginPath();
          ctx.arc(0,0,b.r*.8,-Math.PI/2,-Math.PI/2+TAU*(b.weak/(b.tier>=3?1.6:b.cfg.weakDur)));ctx.stroke();
        } else {ctx.fillStyle=b.p2?'#ff4d61':'#9bec3a';ctx.beginPath();ctx.arc(0,0,b.r*.28*pu,0,TAU);ctx.fill()}
      }
    }
    if(b.stunT>0){ctx.strokeStyle='#ffd75e';ctx.lineWidth=2;ctx.setLineDash([3,4]);
      ctx.beginPath();ctx.arc(0,0,b.r+10,now/200,now/200+TAU);ctx.stroke();ctx.setLineDash([])}
    if(b.flash>0&&!b.dying){ctx.globalAlpha=fade*(b.flash/.12)*.8;ctx.fillStyle='#fff';
      ctx.beginPath();ctx.arc(0,0,b.r+4,0,TAU);ctx.fill();ctx.globalAlpha=fade}
    ctx.restore();
    if(!b.dying){if(b.guards.length)drawGuards(b,b.type==='omega'?'#ffd75e':'#7fe9ff');if(b.crystals.length)drawCrystals(b)}
    ctx.save();ctx.font='700 10px "JetBrains Mono",monospace';ctx.textAlign='center';
    var lx=clamp(b.x,54,W-54),ly=clamp(b.y+b.r+16,14,H-6);
    if(b.dying){ctx.fillStyle='#ffd75e';ctx.globalAlpha=.6+.4*Math.sin(now/90);
      ctx.fillText('ДЕТОНАЦИЯ…',lx,clamp(b.y-b.r-18,14,H-6));ctx.restore();return}
    if(b.type==='omega'){ctx.fillStyle=phaseCol;ctx.fillText('ФАЗА '+b.p+'/3',lx,clamp(b.y-b.r-22,14,H-6))}
    else if(b.type==='warden'&&b.weak>0){ctx.fillStyle='#7fe9ff';ctx.fillText('ТАПАЙ ЯДРО',lx,ly)}
    else if(b.type==='prism'&&b.phaseT>0){ctx.fillStyle='#b06bff';ctx.fillText('НЕУЯЗВИМА',lx,ly)}
    else if(b.type==='cruiser'&&b.beam){ctx.fillStyle='#ff9e3d';ctx.fillText('ТАПАЙ ЯДРО — ПРЕРВИ ЛУЧ',lx,ly)}
    else if(b.type==='cruiser'&&b.exposeT>0){ctx.fillStyle='#ffd75e';ctx.fillText('ЯДРО ОТКРЫТО — ТАП',lx,ly)}
    else if(b.type==='brood'&&G.eggs.length){ctx.fillStyle='#9bec3a';ctx.fillText('БРОНЯ ОТ КЛАДОК: '+G.eggs.length,lx,ly)}
    if(bossArmored(b)){ctx.fillStyle='rgba(255,158,61,.85)';
      ctx.fillText('БРОНЯ −'+(b.tier>=2?2:1)+' · ДРОНЫ '+countDrones(),lx,clamp(ly+13,14,H-4))}
    ctx.restore();
  }
  function drawCrate(c){
    var col=CFG.crates.colors[c.kind]||'#ffd75e';
    ctx.save();ctx.globalAlpha=.3;ctx.strokeStyle=col;ctx.lineWidth=2;
    ctx.beginPath();ctx.moveTo(c.px,c.py);ctx.lineTo(c.x,c.y);ctx.stroke();ctx.restore();
    ctx.save();ctx.translate(c.x,c.y);ctx.scale(Z,Z);
    var blink=c.ttl<2.5?(.4+Math.abs(Math.sin(c.ph*3))*.6):1;
    ctx.globalAlpha=blink;
    ctx.strokeStyle=col;ctx.lineWidth=1.6;ctx.setLineDash([5,5]);
    ctx.save();ctx.rotate(c.ph*.4);ctx.beginPath();ctx.arc(0,0,24+Math.sin(c.ph*1.5)*3,0,TAU);ctx.stroke();ctx.restore();
    ctx.setLineDash([]);
    ctx.fillStyle='#131c28';ctx.strokeStyle=col;ctx.lineWidth=2;
    ctx.beginPath();ctx.rect(-13,-13,26,26);ctx.fill();ctx.stroke();
    ctx.strokeStyle=col;ctx.fillStyle=col;ctx.lineWidth=2.2;ctx.beginPath();
    if(c.kind==='stim'){ctx.moveTo(2,-8);ctx.lineTo(-4,1);ctx.lineTo(1,1);ctx.lineTo(-2,8);ctx.lineTo(5,-2);ctx.lineTo(0,-2);ctx.closePath()}
    else if(c.kind==='repair'){ctx.moveTo(0,-8);ctx.lineTo(0,8);ctx.moveTo(-8,0);ctx.lineTo(8,0)}
    else if(c.kind==='strike'){ctx.arc(0,0,7,0,TAU);ctx.moveTo(-10,0);ctx.lineTo(10,0);ctx.moveTo(0,-10);ctx.lineTo(0,10)}
    else if(c.kind==='buckshot'){ctx.moveTo(-1,7);ctx.lineTo(-7,-6);ctx.moveTo(-1,7);ctx.lineTo(-1,-7);ctx.moveTo(-1,7);ctx.lineTo(5,-6)}
    else if(c.kind==='mjolnir'){ctx.moveTo(0,-9);ctx.lineTo(3,-3);ctx.lineTo(3,3);ctx.lineTo(-3,3);ctx.lineTo(-3,-3);ctx.closePath();
      ctx.moveTo(-7,8);ctx.lineTo(-4,5);ctx.moveTo(7,8);ctx.lineTo(4,5);ctx.moveTo(0,9);ctx.lineTo(0,5)}
    else if(c.kind==='squall'){ctx.moveTo(-3,-7);ctx.lineTo(-3,7);ctx.moveTo(0,-7);ctx.lineTo(0,7);ctx.moveTo(3,-7);ctx.lineTo(3,7)}
    else if(c.kind==='cyclone'){for(var i=0;i<6;i++){var a=i*1.047;ctx.moveTo(0,0);ctx.lineTo(Math.cos(a)*8,Math.sin(a)*8)}
      ctx.moveTo(4,0);ctx.arc(0,0,4,0,TAU)}
    else if(c.kind==='stasis'){for(var j=0;j<3;j++){var aj=j*1.047;
      ctx.moveTo(-Math.cos(aj)*8,-Math.sin(aj)*8);ctx.lineTo(Math.cos(aj)*8,Math.sin(aj)*8)}}
    else if(c.kind==='emp'){ctx.arc(0,0,3,0,TAU);ctx.moveTo(-8,0);ctx.arc(0,0,8,Math.PI,Math.PI*1.6);
      ctx.moveTo(8,0);ctx.arc(0,0,8,0,Math.PI*.6)}
    else if(c.kind==='pulsar'){ctx.arc(0,0,3.5,0,TAU);ctx.moveTo(0,-9);ctx.lineTo(0,-5);ctx.moveTo(0,9);ctx.lineTo(0,5);
      ctx.moveTo(-9,0);ctx.lineTo(-5,0);ctx.moveTo(9,0);ctx.lineTo(5,0);
      ctx.moveTo(-6.4,-6.4);ctx.lineTo(-3.6,-3.6);ctx.moveTo(6.4,6.4);ctx.lineTo(3.6,3.6);
      ctx.moveTo(6.4,-6.4);ctx.lineTo(3.6,-3.6);ctx.moveTo(-6.4,6.4);ctx.lineTo(-3.6,3.6)}
    else{ctx.moveTo(0,-8);ctx.lineTo(2.4,-2.4);ctx.lineTo(8,0);ctx.lineTo(2.4,2.4);ctx.lineTo(0,8);
      ctx.lineTo(-2.4,2.4);ctx.lineTo(-8,0);ctx.lineTo(-2.4,-2.4);ctx.closePath()}
    ctx.stroke();
    ctx.globalAlpha=.8*blink;ctx.strokeStyle=col;ctx.lineWidth=2;
    ctx.beginPath();ctx.arc(0,0,18,-Math.PI/2,-Math.PI/2+TAU*(c.ttl/(CFG.crates.ttl+2*perkL('magnet'))));ctx.stroke();
    if(c.age<2.2){ctx.globalAlpha=.9;ctx.font='700 9px "JetBrains Mono",monospace';ctx.textAlign='center';
      ctx.fillStyle=col;ctx.fillText('ТАП',0,30)}
    ctx.restore();ctx.globalAlpha=1;
  }

  /* ============================ HUD ============================ */
  var hudCache={};
  function badge(id,on){var el=$(id);if(el)el.classList.toggle('off',!on)}
  function updateWeaponHud(){
    if(!G)return;
    var w=G.boost,name,col,count,frac,key;
    if(!w){name='GAUSS';count='∞';frac=1;col='#93a3c4';key='gauss'}
    else{var B=CFG.boosts[w];name=B.short;count=G.boostAmmo+'/'+B.ammo;frac=G.boostAmmo/B.ammo;col=B.color;key=w+':'+G.boostAmmo}
    if(hudCache.w===key)return;hudCache.w=key;
    setText('#hw-name',name);setText('#hw-count',count);setWidth('#hw-bar-fill',frac*100);
    var wb=$('#bd-weapon');if(wb){wb.style.borderColor=col;wb.style.color=col}
    var f=$('#hw-bar-fill');if(f)f.style.background=col;
    var nm=$('#hw-name');if(nm)nm.style.color=col;
    var d=$('#btn-dump');if(d){d.disabled=!w;d.style.borderColor=w?col:'';d.style.color=w?col:''}
  }
  function updateShieldHud(){
    if(!G)return;
    var deg=Math.round(shieldHalf()*2*180/Math.PI);
    setText('#bg-shield',G.shield?deg+'°':'ВЫКЛ');
    var el=$('#bd-shield');if(el)el.classList.toggle('on',G.shield);
    var btn=$('#btn-shield');
    if(btn){btn.classList.toggle('active',G.shield);
      btn.classList.toggle('ready',!G.shield&&G.energy>=CFG.shield.minStart);
      btn.disabled=!G.shield&&G.energy<CFG.shield.minStart}
  }
  function updateActionHud(){
    if(!G)return;
    var lc=altCost('lance'),nc=altCost('nova');
    var lOk=!G.shield&&G.altCd<=0&&G.energy>=lc;
    var nOk=G.novaCd<=0&&G.energy>=nc;
    var lb=$('#btn-lance'),nb=$('#btn-nova');
    if(lb){lb.disabled=!lOk;lb.classList.toggle('ready',lOk);lb.title='Копьё · двойной тап по полю, ПКМ или E · '+lc+' энергии'}
    if(nb){nb.disabled=!nOk;nb.classList.toggle('ready',nOk);nb.title='Нова · двойной тап по бункеру или Пробел · '+nc+' энергии'}
  }
  function updateHud(){
    if(!G)return;
    var sc=$('#hud-score');if(sc){sc.textContent=G.score;sc.classList.toggle('neg',G.score<0)}
    setWidth('#hp-fill',G.hp/G.maxHp*100);setText('#hp-num',G.hp+'/'+G.maxHp);
    var hb=$('#hpbar');if(hb)hb.classList.toggle('low',G.hp<=4);
    var ef=G.energy/maxEnergy();
    setWidth('#en-fill',ef*100);setText('#en-num',Math.round(G.energy));
    var eb=$('#enbar');if(eb)eb.classList.toggle('low',ef<.25);
    updateWeaponHud();updateShieldHud();updateActionHud();
    setText('#bg-stim',G.stim>0?Math.ceil(G.stim)+'с':'—');badge('#bd-stim',G.stim>0);
    var st=$('#bd-stim');if(st)st.classList.toggle('on',G.stim>0);
    setText('#bg-stasis',G.timed.stasis>0?Math.ceil(G.timed.stasis)+'с':'—');badge('#bd-stasis',G.timed.stasis>0);
    var sa=$('#bd-stasis');if(sa)sa.classList.toggle('on',G.timed.stasis>0);
    setText('#bg-harvest',G.timed.harvest>0?'×2 '+Math.ceil(G.timed.harvest)+'с':'—');badge('#bd-harvest',G.timed.harvest>0);
    var ha=$('#bd-harvest');if(ha)ha.classList.toggle('on',G.timed.harvest>0);
    setText('#bg-pulsar',G.timed.pulsar>0?Math.ceil(G.timed.pulsar)+'с':'—');badge('#bd-pulsar',G.timed.pulsar>0);
    var pu=$('#bd-pulsar');if(pu)pu.classList.toggle('on',G.timed.pulsar>0);
    var m=comboMul(),fev=feverOn(),mx=comboMax(),ck=G.combo+':'+m+':'+fev;
    if(hudCache.c!==ck){
      hudCache.c=ck;
      setWidth('#combo-fill',Math.min(100,G.combo/mx*100));
      setText('#bg-combo','×'+m+(m>=3?' 🔥':(fev?' ⚡':'')));
      var ce=$('#bd-combo');
      if(ce){ce.classList.toggle('fever',fev&&m<3);ce.classList.toggle('max',m>=3)}
      var cf=$('#combo-fill');if(cf)cf.style.background=m>=3?'linear-gradient(90deg,#ff9e3d,#ff2d4f)':(fev?'linear-gradient(90deg,#ff9e3d,#ffd75e)':'linear-gradient(90deg,#43c8ff,#9bec3a)');
    }
    var cur=msThreshold(G.milestone),next=msThreshold(G.milestone+1),
        prog=clamp((G.score-cur)/(next-cur),0,1),msk=Math.round(prog*40)+':'+G.pendingChoices;
    if(hudCache.ms!==msk){
      hudCache.ms=msk;setWidth('#ms-fill',prog*100);
      setText('#ms-label',G.pendingChoices>0?('★'+G.pendingChoices):('→'+next));
      var me=$('#bd-trophy');if(me)me.classList.toggle('ready',G.pendingChoices>0);
    }
    updateBossBar(false);
  }
  function updateBossBar(force){
    var bar=$('#bossbar');if(!bar)return;
    var b=G&&G.boss;
    if(!b){
      var idleKey='idle:'+(G?G.wave:1)+':'+(G&&G.bossApproach>0?1:0)+':'+(G?G.bossesKilled:0);
      if(hudCache.bb===idleKey&&!force)return;
      hudCache.bb=idleKey;
      bar.classList.add('is-idle');bar.style.setProperty('--bb','#2a3d55');
      setText('#bb-icon','◈');
      setText('#bb-name',G&&G.bossApproach>0?'СИГНАТУРА':'СЕКТОР ЧИСТ');
      setText('#bb-title',G&&G.bossApproach>0?'босс выходит на периметр':'сигнатура босса не обнаружена');
      setText('#bb-phase','—');
      var ph0=$('#bb-phase');if(ph0)ph0.classList.remove('p2');
      setText('#bb-lvl',(G?G.bossesKilled:0)+'/'+CFG.boss.victoryLevel);
      setWidth('#bb-fill',0);
      setText('#bb-sub',G&&G.bossApproach>0?'ПРИБЛИЖЕНИЕ · '+Math.max(0,G.bossApproach).toFixed(1)+'С':'ОЖИДАНИЕ · ВОЛНА '+(G?G.wave:1));
      var z0=$('#bb-zone'),m0=$('#bb-mark');
      if(z0)z0.style.width='0%';if(m0)m0.style.left='50%';
      return;
    }
    bar.classList.remove('is-idle');
    var sub;
    if(b.dying)sub='ДЕТОНАЦИЯ…';
    else if(b.type==='omega')sub='ФАЗА '+b.p+'/3'+(b.superTel>0?' · ⚠ СУПЕРПРИЁМ':'')+(bossArmored(b)?' · БРОНЯ':'')+' · ДРОНЫ '+countDrones();
    else if(b.type==='warden')sub='СТРАЖИ '+b.guards.length+(b.weak>0?' · ЯДРО ОТКРЫТО':'')+(b.tier>1?' · ТИР '+b.tier:'');
    else if(b.type==='brood')sub='КЛАДКИ '+G.eggs.length+(G.eggs.length?' · БРОНЯ':' · УЯЗВИМА')+(b.tier>1?' · ТИР '+b.tier:'');
    else if(b.type==='cruiser')sub=(b.beam?'ЗАРЯД ЛУЧА '+Math.round(100*b.beam.t/b.beam.dur)+'%':b.exposeT>0?'ЯДРО ОТКРЫТО':'БРОНЯ −'+(b.tier>=2?2:1))+' · МИНЫ '+G.mines.length+' · ДРОНЫ '+countDrones();
    else sub='КРИСТАЛЛЫ '+b.crystals.length+(b.phaseT>0?' · ФАЗА':b.stunT>0?' · ОГЛУШЕНА':' · УЯЗВИМА')+(b.tier>1?' · ТИР '+b.tier:'');
    var key=b.name+b.level+b.p+(b.dying?'D':Math.round(b.hp))+sub;
    if(!force&&hudCache.bb===key)return;
    hudCache.bb=key;
    bar.style.setProperty('--bb',b.color);
    setText('#bb-icon',b.cfg.icon);setText('#bb-name',b.name);setText('#bb-title',b.epithet);
    setText('#bb-lvl',b.level+'/'+CFG.boss.victoryLevel);
    var ph=$('#bb-phase');
    if(ph){
      ph.textContent=b.dying?'СМЕРТЬ':(b.type==='omega'?('ФАЗА '+b.p+'/3'):(b.p2?'ФАЗА 2':'ФАЗА 1'));
      ph.classList.toggle('p2',b.dying||b.p2||b.p>=2);
    }
    setWidth('#bb-fill',Math.max(0,100*(b.dying?0:b.hp/b.maxHp)));
    setText('#bb-sub',b.cfg.short+' · '+sub);
    var pz=(b.type==='omega'?CFG.boss.omegaP3*100:CFG.boss.phase2At*100)+'%';
    var z=$('#bb-zone'),mk=$('#bb-mark');
    if(z)z.style.width=pz;if(mk)mk.style.left=pz;
  }

  /* ============================ поток игры ============================ */
  function show(sel){['#ov-start','#ov-pause','#ov-over','#ov-bonus'].forEach(function(s){
    var el=$(s);if(el)el.classList.toggle('hidden',s!==sel)})}
  function hideAll(){['#ov-start','#ov-pause','#ov-over','#ov-bonus'].forEach(function(s){
    var el=$(s);if(el)el.classList.add('hidden')})}
  function syncMusic(){
    var b=$('#btn-music');if(!b)return;
    if(!BM){b.disabled=true;b.classList.add('off');b.title='Музыкальный модуль не загружен';return}
    b.classList.toggle('off',!BM.isOn());
    b.title='Музыка (U)'+(BM.credit?' · '+BM.credit:'');
  }
  function start(){
    unlockAudio();clearPointers();gHints.length=0;tapMem.t=0;
    if(BM){BM.start();BM.setIntensity(1)}
    syncMusic();
    G=fresh();resize();hudCache={};updateHud();updateBossBar(true);
    state='play';hideAll();startWave(1);
    floater(CX,CY+BR+58,COARSE?'ДВОЙНОЙ ТАП: ПОЛЕ — КОПЬЁ · БУНКЕР — НОВА':'ПКМ — КОПЬЁ · ПРОБЕЛ — НОВА','#7fe9ff',true);
  }
  function pause(){if(state!=='play'||G.phase==='inter')return;clearPointers();state='pause';show('#ov-pause');if(BM)BM.setDuck(true)}
  function resume(){if(state!=='pause')return;unlockAudio();state='play';hideAll();if(BM)BM.setDuck(false)}
  function dumpBoost(){
    if(state!=='play'||!G||!G.boost)return;
    var B=CFG.boosts[G.boost],left=G.boostAmmo;G.boost=null;G.boostAmmo=0;
    floater(CX,CY-BR-24,'СБРОС · '+left+' ЗАРЯДОВ',B.color);
    burst(CX,CY-BR,'#93a3c4',9,80);sfx.dump();buzz(15);updateWeaponHud();
  }
  var QUOTES=[
    '«Держались дольше, чем снабжение обещало. Уже легенда.» — штаб Мар-Сары',
    '«Рой съел бункер, но подавился дисциплиной.» — сержант Дейвис',
    '«Периметр пал. Кофе — нет.» — журнал поста 13',
    '«Красный залп прошёл сквозь щит. Щита не было.» — техник Морро',
    '«Запиши в рапорт: стрелял метко, тапал ещё метче.» — лейтенант Хоук'
  ];
  var WINQ=[
    '«Десять боссов, тридцать волн. Сектор чист. Смена закрыта.» — штаб Мар-Сары',
    '«Страж, матка, крейсер, призма и сама Омега — все легли.» — сержант Дейвис',
    '«Рой отступил за орбиту. Записываю в журнал сектора.» — лейтенант Хоук'
  ];
  function finishRun(win){
    if(state==='over')return;
    state='over';clearPointers();G.victory=!!win;
    if(BM){BM.setIntensity(0);BM.setDuck(false)}
    var rec=G.score>LB.best(),re=$('#ov-record');if(re)re.style.display=rec?'':'none';
    if(win){
      setText('#ov-kick','ОМЕГА уничтожена на волне 30 · сектор очищен');
      var t=$('#ov-title');if(t){t.textContent='ПОБЕДА';t.className='ov-title win'}
      setText('#st-quote',pick(WINQ));sfx.win();buzz([80,40,80,40,120]);G.flash=1;G.shake=10;
      for(var i=0;i<6;i++)burst(CX+(Math.random()*2-1)*W*.3,CY+(Math.random()*2-1)*H*.3,['#ffd75e','#9bec3a','#43c8ff'][i%3],18,170);
    } else {
      setText('#ov-kick','Связь с постом потеряна');
      var t2=$('#ov-title');if(t2){t2.textContent='Бункер пал';t2.className='ov-title red'}
      setText('#st-quote',pick(QUOTES));sfx.over();buzz([90,50,90]);
    }
    setText('#st-score',G.score);setText('#st-kills',G.kills);
    setText('#st-wave',G.bossWave?(G.wave+'·БОСС'):G.wave);
    setText('#st-boss',G.bossesKilled+'/'+CFG.boss.victoryLevel);
    var mm=Math.floor(G.t/60),ss=Math.floor(G.t%60);
    setText('#st-time',mm+':'+(ss<10?'0':'')+ss);
    var ni=$('#player-name'),sb=$('#btn-save');
    if(ni&&sb){ni.disabled=false;sb.disabled=false;sb.textContent='💾 Сохранить';ni.value=LB.name()}
    show('#ov-over');setTimeout(function(){if(ni)ni.focus()},60);
  }
  function gameOver(){finishRun(false)}
  function victory(){
    G.enemies.length=0;G.eshots.length=0;G.latched.length=0;G.pending.length=0;
    G.eggs.length=0;G.mines.length=0;G.beams.length=0;G.reds.length=0;G.redTel.length=0;G.pendingChoices=0;
    updateBossBar(true);finishRun(true);
  }
  function saveScore(){
    if(state!=='over'||!G)return;
    var ni=$('#player-name'),sb=$('#btn-save');if(!ni||!sb)return;
    var name=(ni.value||'').trim().slice(0,16)||'АНОНИМ';LB.setName(name);
    ni.disabled=true;sb.disabled=true;sb.textContent='⏳ Запись…';
    var run={name:name,score:G.score,wave:G.wave,victory:G.victory,bosses:G.bossesKilled,duration:Math.round(G.t)};
    LB.add(run);renderBoard();setText('#hud-best',LB.best());
    LB.submit(run).then(function(info){
      if(info&&info.ok){sb.textContent='✓ В журнале сектора';toast('Место в секторе: #'+(info.rank||'?')+(info.totalPlayers?' из '+info.totalPlayers:''))}
      else if(info&&info.error==='local'){sb.textContent='✓ Сохранено локально';toast('Записано в журнал этого браузера')}
      else{sb.textContent='✓ В очереди';toast('Нет связи: уйдёт автоматически при подключении')}
      renderBoard();sfx.power();
    });
  }

  /* ============================ журнал ============================ */
  var boardMode='top';
  function netState(txt,cls){var el=$('#net-state');if(!el)return;el.textContent=txt;el.className='net'+(cls?' '+cls:'')}
  function rowHtml(i,name,meta,score,tags){
    return '<li class="lb-row'+(i===0?' lb-top':'')+'"><span class="lb-rank">'+
      (i===0?'👑':i===1?'🥈':i===2?'🥉':(i+1))+'</span>'+
      '<span class="lb-name">'+esc(name)+tags+'</span><span class="lb-meta">'+esc(meta)+'</span>'+
      '<span class="lb-score">'+(score|0)+'</span></li>';
  }
  function renderBoard(){
    var list=$('#board-list'),sub=$('#board-sub');if(!list)return;
    if(boardMode==='mine'){
      var mine=LB.mine();
      if(sub)sub.textContent='мои забеги · '+mine.length+' записей · устройство '+String(LB.device()).slice(0,6);
      list.innerHTML=mine.length?mine.map(function(r,i){
        return rowHtml(i,r.n,(r.v?'ПОБЕДА · ':'')+'волна '+r.w+' · боссов '+r.b,r.s,r.v?'<span class="lb-tag win">WIN</span>':'');
      }).join(''):'<li class="lb-empty">Здесь появятся твои забеги. Сыграй и сохрани результат.</li>';
      netState(LB.configured()?'онлайн · очередь '+LB.queueLen():'локальный журнал',LB.configured()?'ok':'');
      return;
    }
    var localTop=LB.top();
    function paintLocal(note,cls){
      if(sub)sub.textContent=note;
      list.innerHTML=localTop.length?localTop.map(function(p,i){
        var tags=(p.v?'<span class="lb-tag win">WIN</span>':'')+(p.d===LB.device()?'<span class="lb-tag me">ТЫ</span>':'');
        return rowHtml(i,p.n,'боссов '+p.b+' · забегов '+(p.runs||1),p.s,tags);
      }).join(''):'<li class="lb-empty">Журнал пуст. Стань первым.</li>';
      netState(LB.configured()?'нет связи · локальная копия':'локальный журнал',LB.configured()?'warn':'');
    }
    if(!LB.configured()){paintLocal('локальный журнал · топ-10 по лучшему забегу','');return}
    if(sub)sub.textContent='загрузка журнала сектора…';
    list.innerHTML='<li class="lb-empty">⏳ связь с орбитой…</li>';
    LB.fetchTop().then(function(res){
      if(sub)sub.textContent='онлайн-журнал · сезон '+(res.season||1)+' · топ-10';
      list.innerHTML=res.top.length?res.top.map(function(p,i){
        return rowHtml(i,p.name||p.n,'боссов '+(p.bosses||p.b||0)+' · забегов '+(p.runs||1),p.score||p.s,
          (p.victory||p.v)?'<span class="lb-tag win">WIN</span>':'');
      }).join(''):'<li class="lb-empty">Онлайн-журнал пуст.</li>';
      netState('онлайн · очередь '+LB.queueLen(),'ok');
    }).catch(function(){paintLocal('нет связи · показан локальный топ','warn')});
  }
  var tabs=document.querySelectorAll('[data-board]');
  tabs.forEach(function(t){t.addEventListener('click',function(){
    boardMode=t.getAttribute('data-board');
    tabs.forEach(function(x){x.classList.toggle('active',x===t)});
    renderBoard();
  })});
  var rfBtn=$('#btn-refresh');
  if(rfBtn)rfBtn.addEventListener('click',function(){
    if(!LB.configured()){renderBoard();toast('Журнал работает локально');return}
    netState('проверка связи…','warn');
    LB.flush().then(function(n){renderBoard();if(n)toast('Отправлено из очереди: '+n)});
  });
  var expBtn=$('#btn-export');
  if(expBtn)expBtn.addEventListener('click',function(){LB.exportJson();toast('Журнал выгружен в JSON')});
  setInterval(function(){if(LB.configured()&&boardMode==='top'&&!document.hidden)renderBoard()},(LB.pollSec||45)*1000);

  /* ============================ управление ============================ */
  $('#btn-start').addEventListener('click',start);
  $('#btn-again').addEventListener('click',start);
  $('#btn-restart-p').addEventListener('click',start);
  $('#btn-restart-b').addEventListener('click',start);
  $('#btn-resume').addEventListener('click',resume);
  $('#btn-pause').addEventListener('click',function(){state==='play'?pause():resume()});
  $('#btn-shield').addEventListener('click',toggleShield);
  $('#btn-dump').addEventListener('click',dumpBoost);
  $('#btn-save').addEventListener('click',saveScore);
  $('#btn-lance').addEventListener('click',function(){
    if(state!=='play'||!G)return;fireLance(CX+Math.cos(G.aim)*200,CY+Math.sin(G.aim)*200);
  });
  $('#btn-nova').addEventListener('click',fireNova);
  $('#player-name').addEventListener('keydown',function(e){if(e.key==='Enter'){e.preventDefault();saveScore()}});
  $('#btn-music').addEventListener('click',function(){if(BM){BM.toggle();syncMusic()}});
  $('#btn-mute').addEventListener('click',function(){
    muted=!muted;try{localStorage.setItem('bunker13.mute',muted?'1':'0')}catch(e){}
    $('#btn-mute').textContent=muted?'🔇':'🔊';
    if(master)master.gain.value=muted?0:CFG.audio.master;
  });
  $('#btn-mute').textContent=muted?'🔇':'🔊';
  document.addEventListener('keydown',function(e){
    if(e.target&&e.target.tagName==='INPUT')return;
    if(e.code==='KeyP'){state==='play'?pause():resume()}
    else if(e.code==='KeyM')$('#btn-mute').click();
    else if(e.code==='KeyU'){if(BM){BM.toggle();syncMusic()}}
    else if(e.code==='KeyR'&&state==='over')start();
    else if(e.code==='KeyS'&&state==='play')toggleShield();
    else if(e.code==='KeyQ'&&state==='play')dumpBoost();
    else if(e.code==='KeyE'&&state==='play'&&G){e.preventDefault();fireLance(CX+Math.cos(G.aim)*200,CY+Math.sin(G.aim)*200)}
    else if(e.code==='Space'&&state==='play'){e.preventDefault();fireNova()}
  });
  document.addEventListener('visibilitychange',function(){if(document.hidden&&state==='play'&&G&&G.phase==='combat')pause()});
  window.addEventListener('orientationchange',function(){
    setTimeout(function(){resize();if(state==='play'&&G&&G.phase==='combat'){pause();toast('Пауза: телефон повёрнут')}},280);
  });
  window.addEventListener('online',function(){LB.flush().then(function(n){if(n){toast('Отправлено из очереди: '+n);renderBoard()}})});

  var fsBtn=$('#btn-fs');
  function nativeCap(){return !!(frame.requestFullscreen||frame.webkitRequestFullscreen)}
  function inNative(){return !!(document.fullscreenElement||document.webkitFullscreenElement)}
  function inFake(){return document.body.classList.contains('fake-fs')}
  function setFsIcon(){var on=inNative()||inFake();if(fsBtn)fsBtn.textContent=on?'✖':'⛶'}
  function fakeOn(){document.body.classList.add('fake-fs');setTimeout(function(){resize();setFsIcon()},80)}
  function fakeOff(){document.body.classList.remove('fake-fs');setTimeout(function(){resize();setFsIcon()},80)}
  if(fsBtn)fsBtn.addEventListener('click',function(){
    unlockAudio();
    if(inNative()||inFake()){
      if(inNative()){if(document.exitFullscreen)document.exitFullscreen();else if(document.webkitExitFullscreen)document.webkitExitFullscreen()}
      if(inFake())fakeOff();return;
    }
    if(nativeCap()){var p=frame.requestFullscreen?frame.requestFullscreen():frame.webkitRequestFullscreen();
      if(p&&p.catch)p.catch(fakeOn)}else fakeOn();
    try{if(screen.orientation&&screen.orientation.lock){var q=screen.orientation.lock('landscape');if(q&&q.catch)q.catch(function(){})}}catch(e){}
  });
  ['fullscreenchange','webkitfullscreenchange'].forEach(function(ev){
    document.addEventListener(ev,function(){setTimeout(function(){resize();setFsIcon()},80)})});
  setFsIcon();

  /* ============================ ввод: жесты ============================ */
  function ptrPos(e){var r=cv.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top}}
  cv.addEventListener('pointerdown',function(e){
    if(state!=='play'||G.phase!=='combat')return;
    e.preventDefault();unlockAudio();
    var p=ptrPos(e),now=performance.now();
    if(e.button===2||e.buttons===2){
      tapMem.t=0;G.aim=Math.atan2(p.y-CY,p.x-CX);fireLance(p.x,p.y);return;
    }
    var bunker=isBunkerPoint(p.x,p.y);
    if(isDoubleTap(p.x,p.y,bunker,now)){
      tapMem.t=0;clearPointers();
      if(bunker){hint(CX,CY,'#b06bff',true);fireNova();sfx.gesture();}
      else{hint(p.x,p.y,'#ff9e3d',true);G.aim=Math.atan2(p.y-CY,p.x-CX);fireLance(p.x,p.y);sfx.gesture();}
      return;
    }
    tapMem={t:now,x:p.x,y:p.y,bunker:bunker,downAt:now,held:0};
    if(handleTap(p.x,p.y)){
      if(bunker)hint(CX,CY,'#7fe9ff',false);
      return;
    }
    G.aim=Math.atan2(p.y-CY,p.x-CX);
    if(G.shield)return;
    pointers[e.pointerId]={x:p.x,y:p.y,cd:rateFor(G.boost)};
    fireAt(p.x,p.y);
    hint(p.x,p.y,'#ffd75e',false);
    try{cv.setPointerCapture(e.pointerId)}catch(err){}
  });
  cv.addEventListener('pointermove',function(e){
    if(state!=='play'||!G)return;
    var c=ptrPos(e),p=pointers[e.pointerId];
    if(p){p.x=c.x;p.y=c.y}
    if(G.shield&&(p||!COARSE))G.aim=Math.atan2(c.y-CY,c.x-CX);
    else if(!COARSE&&!p)G.aim=Math.atan2(c.y-CY,c.x-CX);
  });
  function endPtr(e){
    if(tapMem.t&&tapMem.downAt)tapMem.held=performance.now()-tapMem.downAt;
    delete pointers[e.pointerId];
  }
  cv.addEventListener('pointerup',endPtr);
  cv.addEventListener('pointercancel',function(e){tapMem.t=0;delete pointers[e.pointerId]});
  cv.addEventListener('contextmenu',function(e){e.preventDefault()});
  stage.addEventListener('dblclick',function(e){e.preventDefault()});
  stage.addEventListener('gesturestart',function(e){e.preventDefault()});

  /* ============================ звёзды ============================ */
  var sc=$('#stars'),sx=sc&&sc.getContext('2d'),stars=[],SW=0,SH=0,raf=null,run=true;
  var rm=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function ssz(){
    if(!sx)return;
    var d=Math.min(window.devicePixelRatio||1,1.5);SW=innerWidth;SH=innerHeight;
    sc.width=SW*d;sc.height=SH*d;sc.style.width=SW+'px';sc.style.height=SH+'px';sx.setTransform(d,0,0,d,0,0);
  }
  function smk(){
    stars=[];var n=Math.min(COARSE?70:130,Math.floor(SW*SH/11000));
    for(var i=0;i<n;i++){var r=Math.random();
      stars.push({x:Math.random()*SW,y:Math.random()*SH,r:r<.85?Math.random()*1.1+.3:Math.random()*1.6+.8,
        s:Math.random()*.05+.012,p:Math.random()*TAU,c:r<.75?'233,239,252':(r<.88?'255,158,61':'176,107,255')})}
  }
  function sdr(t){
    if(!sx)return;sx.clearRect(0,0,SW,SH);
    for(var i=0;i<stars.length;i++){var s=stars[i],a=.3+.4*Math.abs(Math.sin(s.p+t*.0006));
      sx.beginPath();sx.arc(s.x,s.y,s.r,0,TAU);sx.fillStyle='rgba('+s.c+','+a.toFixed(2)+')';sx.fill();
      s.y-=s.s;if(s.y<-3){s.y=SH+3;s.x=Math.random()*SW}}
  }
  function slp(t){sdr(t);if(run&&!rm)raf=requestAnimationFrame(slp)}
  ssz();smk();if(rm)sdr(0);else raf=requestAnimationFrame(slp);
  window.addEventListener('resize',function(){ssz();smk();if(rm)sdr(0)});
  document.addEventListener('visibilitychange',function(){
    if(rm||!sx)return;
    if(document.hidden){run=false;cancelAnimationFrame(raf)}else{run=true;raf=requestAnimationFrame(slp)}
  });

  /* ============================ цикл и телеметрия ============================ */
  var last=0;
  function loop(ts){
    requestAnimationFrame(loop);
    var dt=Math.min(.05,(ts-last)/1000||0);last=ts;
    if(state==='play'&&G){
      if(G.hitstop>0)G.hitstop-=dt;else update(dt);
      if(BM)BM.setIntensity(G.bossWave?((G.boss&&(G.boss.p2||G.boss.p>=2||G.boss.dying))?3:2):((feverOn()||G.wave>=10)?2:1));
    }
    render(ts,dt);
  }
  window.BunkerTelemetry = {
    version: BUILD,
    get: function () {
      return {
        state: state, G: G, W: W, H: H, CX: CX, CY: CY, BR: BR, SR: SR, Z: Z,
        shieldHalf: shieldHalf(), maxEnergy: maxEnergy(),
        altCost: { lance: altCost('lance'), nova: altCost('nova') },
        bulletSpeed: CFG.weapons.normal.spd * Z * (1 + .25 * perkL('spd')),
        rocketSpeed: G && G.boost === 'mjolnir' ? (CFG.boosts.mjolnir.spd || 300) * Z * (1 + .25 * perkL('spd')) : 0,
        rocketMax: CFG.weapons.rocket.spdMax * Z,
        gunRange: G && G.boost === 'buckshot' ? CFG.boosts.buckshot.range * Z : Math.max(W, H) * 1.1,
        bossPath: function (u, shrink, ring) { return pathPoint(ring || bossRing(G.boss), u, shrink); },
        bossRing: function () { return G && G.boss ? bossRing(G.boss) : null; },
        cfg: CFG
      };
    }
  };
  resize();renderBoard();syncMusic();
  setText('#hud-best',LB.best());
  LB.flush().then(function(n){if(n)renderBoard()});
  requestAnimationFrame(loop);
})();