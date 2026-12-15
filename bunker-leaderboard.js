/* bunker-leaderboard.js · журнал сектора: адрес берётся из конфига, страница его не спрашивает */
window.BunkerLeaderboard = (function () {
  'use strict';
  var VERSION = '4.0';
  var CFG = window.BUNKER_CONFIG || {};
  var R = CFG.remote || {};
  var KEY='bunker13.journal.v7', NM='bunker13.name', DV='bunker13.device', Q='bunker13.queue.v6';
  var SEED=[
    {n:'ЛЕЙТ. ХОУК',s:9240,w:27,b:9},{n:'СЕРЖ. ДЕЙВИС',s:7180,w:24,b:8},{n:'НАВОДЧИК РОУ',s:5610,w:21,b:7},
    {n:'КАПРАЛ ВЕЙЛ',s:4120,w:18,b:6},{n:'ТЕХ. МОРРО',s:2880,w:15,b:5},{n:'РЕКРУТ ШЕН',s:1640,w:12,b:4}
  ];

  function endpoint(){
    var u = String(R.url || '').trim();
    if (!u) return '';
    if (u.indexOf('REPLACE_WITH') >= 0 || u.indexOf('ВАШ_ID') >= 0) return '';
    if (!/^https:\/\/script\.google\.com\/macros\/s\/.+\/exec$/.test(u)) return '';
    return u;
  }
  function configured(){ return !!endpoint(); }

  function load(){
    try{var l=JSON.parse(localStorage.getItem(KEY));if(Array.isArray(l))return l}catch(e){}
    var s=SEED.map(function(r,i){return{n:r.n,s:r.s,w:r.w,b:r.b,v:false,t:Date.now()-(i+1)*86400000,seed:true}});
    persist(s);return s;
  }
  function persist(l){try{localStorage.setItem(KEY,JSON.stringify(l.slice(-400)))}catch(e){}}
  function device(){
    var d=null;try{d=localStorage.getItem(DV)}catch(e){}
    if(!d){d='d-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10);try{localStorage.setItem(DV,d)}catch(e){}}
    return d;
  }
  function name(){try{return localStorage.getItem(NM)||''}catch(e){return''}}
  function setName(v){try{localStorage.setItem(NM,v)}catch(e){}}
  function add(r){
    var l=load();
    l.push({n:r.name,s:r.score|0,w:r.wave|0,b:r.bosses|0,v:!!r.victory,t:Date.now(),d:device(),dur:r.duration|0});
    persist(l);return l;
  }
  function best(){var l=load(),m=0;l.forEach(function(r){if(r.s>m)m=r.s});return m}
  function top(){
    var l=load(),by={};
    l.forEach(function(r){
      var k=String(r.n).toLowerCase(),c=by[k];
      if(!c||r.s>c.s||(r.s===c.s&&r.t<c.t))by[k]={n:r.n,s:r.s,w:r.w,b:r.b,v:r.v,t:r.t,d:r.d,runs:(c?c.runs:0)+1};
      else c.runs++;
    });
    var a=[];for(var k in by)a.push(by[k]);
    a.sort(function(x,y){return y.s-x.s||x.t-y.t});
    return a.slice(0,10);
  }
  function mine(){return load().filter(function(r){return r.d===device()}).sort(function(a,b){return b.t-a.t}).slice(0,12)}
  function queue(){try{return JSON.parse(localStorage.getItem(Q)||'[]')}catch(e){return[]}}
  function setQueue(q){try{localStorage.setItem(Q,JSON.stringify(q.slice(-25)))}catch(e){}}
  function queueLen(){return queue().length}

  function req(url,opts){
    var ms = R.timeoutMs || 9000;
    var ctl=('AbortController'in window)?new AbortController():null;
    var to=setTimeout(function(){if(ctl)ctl.abort()},ms);
    var o=opts||{};if(ctl)o.signal=ctl.signal;
    return fetch(url,o).then(function(r){clearTimeout(to);if(!r.ok)throw{code:'http'+r.status};return r.json()})
      .catch(function(e){clearTimeout(to);throw (e&&e.code)?e:{code:'network'}});
  }
  function payload(r){
    return{name:r.name,score:r.score,wave:r.wave,bosses:r.bosses,victory:!!r.victory,duration:r.duration|0,
      device:device(),season:R.season||1,client:R.client||VERSION,secret:R.secret||''};
  }
  function post(p){return req(endpoint(),{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(p)})}
  function submit(r){
    if(!configured())return Promise.resolve({ok:false,error:'local'});
    return post(payload(r)).then(function(j){if(!j||j.ok!==true)throw{code:(j&&j.error)||'bad-response'};return j})
      .catch(function(e){var q=queue();q.push(payload(r));setQueue(q);return{ok:false,error:e.code||'network'}});
  }
  function flush(){
    var q=queue();if(!configured()||!q.length)return Promise.resolve(0);
    setQueue([]);
    return Promise.all(q.map(function(p){return post(p).then(function(){return 1}).catch(function(){return 0})}))
      .then(function(res){var ok=0,dead=[];res.forEach(function(v,i){if(v)ok++;else dead.push(q[i])});
        if(dead.length)setQueue(dead);return ok});
  }
  function fetchTop(){
    if(!configured())return Promise.reject({code:'local'});
    return req(endpoint()+'?action=top').then(function(j){
      if(!j||j.ok!==true||!j.top)throw{code:'bad-response'};return j});
  }
  function exportJson(){
    var blob=new Blob([JSON.stringify(load(),null,2)],{type:'application/json'});
    var a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='bunker13-journal.json';a.click();
    setTimeout(function(){URL.revokeObjectURL(a.href)},2000);
  }
  return {version:VERSION,load:load,add:add,best:best,top:top,mine:mine,submit:submit,flush:flush,
    fetchTop:fetchTop,configured:configured,endpoint:endpoint,pollSec:R.pollSec||45,
    name:name,setName:setName,device:device,exportJson:exportJson,queueLen:queueLen};
})();