/* bunker-music.js · процедурный саундтрек WebAudio · сборка 3.0 */
window.BunkerMusic = (function () {
  'use strict';
  var VERSION = '3.0';
  var CFG = window.BUNKER_CONFIG || {};
  var MC = CFG.music || { volume:.5, tracks:[], credit:'' };
  var ctx=null,g=null,comp=null,dly=null,fb=null,drone=null,timer=null,nextT=0,step=0,bar=0;
  var on=false,synth=true,inten=1,duck=false,el=null,idx=0,fails=0;
  var pref=null;try{pref=localStorage.getItem('bunker13.music')}catch(e){}
  var TEMPO=92,S16=(60/TEMPO)/4,TAU=6.2832;
  var PROG=[{root:38,ch:[62,65,69]},{root:34,ch:[58,62,65]},{root:41,ch:[57,61,64]},{root:36,ch:[60,64,67]}];

  function allowed(){return pref===null?true:pref==='1'}
  function mf(m){return 440*Math.pow(2,(m-69)/12)}
  function ensure(){
    if(ctx)return ctx;
    var A=window.AudioContext||window.webkitAudioContext;if(!A)return null;
    ctx=new A();comp=ctx.createDynamicsCompressor();
    g=ctx.createGain();g.gain.value=duck?.1:(MC.volume||.5);
    g.connect(comp);comp.connect(ctx.destination);
    dly=ctx.createDelay(1);dly.delayTime.value=.27;fb=ctx.createGain();fb.gain.value=.3;
    dly.connect(fb);fb.connect(dly);dly.connect(g);
    return ctx;
  }
  function env(gg,t,a,d,p){gg.gain.setValueAtTime(.0001,t);gg.gain.linearRampToValueAtTime(p,t+a);
    gg.gain.exponentialRampToValueAtTime(.0001,t+a+d)}
  function osc(type,f,t,dur,p,lp,echo){
    var o=ctx.createOscillator(),gg=ctx.createGain(),node=o;o.type=type;o.frequency.value=f;
    if(lp){var fl=ctx.createBiquadFilter();fl.type='lowpass';fl.frequency.value=lp;o.connect(fl);node=fl}
    node.connect(gg);gg.connect(g);if(echo&&dly)gg.connect(dly);
    env(gg,t,.008,dur,p);o.start(t);o.stop(t+dur+.05);
  }
  var NB=null;
  function nb(){if(NB)return NB;var b=ctx.createBuffer(1,ctx.sampleRate*.5,ctx.sampleRate),d=b.getChannelData(0);
    for(var i=0;i<d.length;i++)d[i]=Math.random()*2-1;NB=b;return b}
  function nz(t,dur,p,type,f){
    var s=ctx.createBufferSource();s.buffer=nb();
    var fl=ctx.createBiquadFilter();fl.type=type||'highpass';fl.frequency.value=f||6000;
    var gg=ctx.createGain();s.connect(fl);fl.connect(gg);gg.connect(g);
    env(gg,t,.003,dur,p);s.start(t);s.stop(t+dur+.05);
  }
  function kick(t,p){
    var o=ctx.createOscillator(),gg=ctx.createGain();o.type='sine';
    o.frequency.setValueAtTime(150,t);o.frequency.exponentialRampToValueAtTime(44,t+.11);
    o.connect(gg);gg.connect(g);env(gg,t,.004,.16,p);o.start(t);o.stop(t+.25);
  }
  function schedule(s,t){
    var P=PROG[bar%4],I=inten;
    if(I>=1){
      if(s===0||s===8)kick(t,.45);
      if(I>=3&&s===10)kick(t,.3);
      if(s===4||s===12){nz(t,.14,.18,'bandpass',1800);nz(t,.08,.1,'highpass',5000)}
      if(I>=2)nz(t,.035,(s%4===2)?.11:.06,'highpass',7500);
      else if(s%4===0)nz(t,.035,.045,'highpass',7500);
      if(I>=3&&s%2===1)nz(t,.03,.04,'highpass',8000);
      if(s%2===0){var m=P.root+((s===6||s===14)?12:0);
        osc('sawtooth',mf(m),t,.22,I>=3?.21:.17,320);osc('sine',mf(m-12),t,.22,.12)}
    }
    if(s===0)for(var i=0;i<P.ch.length;i++){
      osc('sawtooth',mf(P.ch[i]),t,S16*16,.04,900);
      osc('sawtooth',mf(P.ch[i])*1.006,t,S16*16,.04,900);
    }
    if(I>=2&&s===8)for(var j=0;j<P.ch.length;j++)osc('sawtooth',mf(P.ch[j]+12),t,.35,.065,2400);
    if(I>=2){var arp=I>=3?[0,2,4,6,8,10,12,14]:[0,4,8,12];
      if(arp.indexOf(s)>=0)osc('triangle',mf(P.ch[(s>>1)%3]+12),t,.14,.05,3200,true)}
    if(I>=3){var mo=[0,3,6,8,11,14],k=mo.indexOf(s);
      if(k>=0)osc('square',mf([74,72,69,67,69,72][k]),t,.22,.045,2600,true)}
  }
  function tick(){
    if(!ctx||!on||!synth)return;
    while(nextT<ctx.currentTime+.25){schedule(step,nextT);nextT+=S16;step++;if(step>=16){step=0;bar++}}
  }
  function startDrone(){
    if(drone||!ctx)return;
    var gg=ctx.createGain();gg.gain.value=0;gg.connect(g);
    var f=ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=200;f.connect(gg);
    var o1=ctx.createOscillator();o1.type='sawtooth';o1.frequency.value=mf(26);
    var o2=ctx.createOscillator();o2.type='sawtooth';o2.frequency.value=mf(26)*1.007;
    var o3=ctx.createOscillator();o3.type='sine';o3.frequency.value=mf(38);
    o1.connect(f);o2.connect(f);o3.connect(f);
    var lfo=ctx.createOscillator();lfo.frequency.value=.06;
    var lg=ctx.createGain();lg.gain.value=90;lfo.connect(lg);lg.connect(f.frequency);
    o1.start();o2.start();o3.start();lfo.start();
    gg.gain.linearRampToValueAtTime(.09,ctx.currentTime+2);
    drone={g:gg,o:[o1,o2,o3,lfo]};
  }
  function stopDrone(){
    if(!drone)return;var d=drone;drone=null;
    d.g.gain.linearRampToValueAtTime(.0001,ctx.currentTime+.6);
    setTimeout(function(){d.o.forEach(function(o){try{o.stop()}catch(e){}})},900);
  }
  function startSynth(){synth=true;nextT=ctx.currentTime+.1;step=0;bar=0;
    if(!timer)timer=setInterval(tick,100);startDrone()}
  function playTrack(i){
    var list=MC.tracks||[];
    if(!list.length||fails>=list.length){startSynth();return}
    idx=((i%list.length)+list.length)%list.length;
    el.src=list[idx];el.play().catch(function(){fails++;playTrack(idx+1)});
  }
  function startTracks(){
    synth=false;el=new Audio();el.preload='auto';
    el.addEventListener('ended',function(){playTrack(idx+1)});
    el.addEventListener('error',function(){fails++;playTrack(idx+1)});
    try{var src=ctx.createMediaElementSource(el);src.connect(g)}catch(e){startSynth();return}
    playTrack(0);
  }
  function applyGain(){if(g&&ctx)g.gain.setTargetAtTime(duck?.1:(MC.volume||.5),ctx.currentTime,.2)}
  function start(){
    if(on||!allowed())return;
    if(!ensure())return;
    if(ctx.state==='suspended')ctx.resume();
    on=true;fails=0;
    if((MC.tracks||[]).length)startTracks();else startSynth();
    applyGain();
  }
  function stop(){on=false;if(timer){clearInterval(timer);timer=null}stopDrone();if(el){try{el.pause()}catch(e){}}}
  function toggle(){
    if(on){stop();pref='0'}else{pref='1';start()}
    try{localStorage.setItem('bunker13.music',pref)}catch(e){}
    return on;
  }
  return {version:VERSION,start:start,stop:stop,toggle:toggle,
    setIntensity:function(v){inten=Math.max(0,Math.min(3,v|0))},
    setDuck:function(d){duck=!!d;applyGain()},isOn:function(){return on},credit:MC.credit||''};
})();