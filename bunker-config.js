/* bunker-config.js · параметры игры и интеграции · сборка 4.1 */
window.BUNKER_CONFIG = {
  version: '4.1',

  /* ---- ЖУРНАЛ СЕКТОРА (Google Sheets + Apps Script) ----
     Адрес берётся ТОЛЬКО отсюда, страница его не запрашивает.
     Получить: Google-таблица → Расширения → Apps Script → вставить Code.gs →
     Развернуть → Новая реализация → Веб-приложение → «Выполнять как: я»,
     «Доступ: все» → скопировать URL, оканчивающийся на /exec, и вписать ниже.
     Пока стоит шаблон REPLACE_WITH_DEPLOYMENT_ID, журнал работает локально. */
  remote: {
    url: 'https://script.google.com/macros/s/AKfycbxR53NCvejuFfir1LQ3yDWDaxdVV4EHgCfOoEDfMWMHNPdSrmYTSmIiqKwHGxJHIuWl/exec',
    secret: 'koprulu-13', season: 1, client: '4.1', pollSec: 45, timeoutMs: 9000
  },

  base: {
    floor:'#0a0f16', plate:'#111a26', plateAlt:'#0d141d', plateWarm:'#151a22',
    seam:'#1b2735', bolt:'#2b3d55', grate:'#080d13', hazard:'#ffb020',
    line:'#43c8ff', stencil:'#4a5c7a', pipe:'#18222f', pipeRim:'#2a3d55',
    tank:'#141d29', stain:'#04070c', acid:'#9bec3a', glow:'#7fe9ff', amber:'#ff9e3d',
    plateSize:92, padRings:true, containers:7, tanks:3, pipeRuns:4, dust:46, steamEvery:1.9
  },

  view: { zoom:.66, tapPadCoarse:15, tapPadFine:8 },
  bunker: { hp:10, maxHp:12, rMin:14, rMax:30, rFactor:.075 },
  shield: { energyMax:100, drain:16, regen:8, minStart:15, arc:Math.PI, gap:14, pushBack:.05 },

  /* ---- ЖЕСТЫ: одинарный тап — действие, двойной — тяжёлое вооружение ---- */
  gestures: {
    doubleMs: 300,        // окно второго тапа
    doubleRadius: 38,     // допустимое смещение второго тапа, px
    maxFirstHold: 260,    // если первый тап был удержанием — двойной не считается
    minGap: 45,           // защита от синтетических дублей
    hint: true            // подсказка-кольцо после первого тапа
  },

  /* ---- красный залп: намеренно медленный, ускорения НЕТ ---- */
  red: {
    startWave:4, interval:[16,23], bossInterval:[11,16],
    telegraph:1.7, speed:34, r:15, dmg:10, max:2, bossMax:3, absorbCost:12, absorbPts:25
  },
  alt: {
    lance:{ cost:22, cd:.85, dmg:5, width:18 },
    nova:{ cost:40, cd:2.4, dmg:3, radius:155, push:30 }
  },

  score: { damageTaken:-5, miss:-1, enemyShot:5 },
  milestones: { first:1000, step:400 },

  waves: {
    baseCount:6, perWave:2, intBase:1.6, intPerWave:.08, intMin:.45,
    bossEvery:3, hpStepEvery:3, hpStep:1,
    overAfter:10, overInt:[13,21], crateInt:[9,14],
    unlocks:{ zerg:1, bane:2, roach:4, over:5, hydra:7, queen:9, lurker:11, muta:12 }
  },

  buffs: {
    startWave:4, chanceStart:.05, chanceMax:.25, lastWave:30, ptsMul:1.5,
    types:{
      rage:{name:'ЯРОСТЬ',color:'#ff4d61',spdMul:1.45},
      carapace:{name:'ПАНЦИРЬ',color:'#7fe9ff',hpBonus:2},
      acid:{name:'КИСЛОТА',color:'#9bec3a',dmgBonus:1},
      regen:{name:'РЕГЕН',color:'#3ddc84',regenEvery:2.4},
      aegis:{name:'ЭГИДА',color:'#b06bff',shield:1}
    }
  },

  enemies: {
    zerg:{r:15,hp:1,spd:56,dmg:1,pts:10,c1:'#5a2a9a',c2:'#b06bff',c3:'#9bec3a'},
    bane:{r:14,hp:1,spd:78,dmg:3,pts:20,c1:'#3a7a1a',c2:'#9bec3a',c3:'#2a5a10'},
    roach:{r:21,hp:3,spd:34,dmg:2,pts:30,c1:'#2a3a1a',c2:'#6a8a3a',c3:'#ff9e3d'},
    hydra:{r:18,hp:3,spd:40,dmg:2,pts:40,stopRange:210,fireInt:2.6,shotSpd:70,shotDmg:2,shotR:7,c1:'#1f3d4d',c2:'#43c8ff',c3:'#9bec3a'},
    queen:{r:20,hp:5,spd:22,dmg:2,pts:60,auraR:110,auraSpd:1.35,auraDmg:1,broodInt:6,broodMax:4,c1:'#4a2a6a',c2:'#ff6bff',c3:'#9bec3a'},
    clinger:{r:12,hp:2,spd:62,dmg:2,pts:25,c1:'#2a4a1a',c2:'#9bec3a',c3:'#ff4d61'},
    lurker:{r:19,hp:4,spd:34,dmg:2,pts:70,c1:'#4a3a18',c2:'#c8a35a',c3:'#ff9e3d'},
    muta:{r:14,hp:3,spd:60,dmg:0,pts:45,orbitR:150,fireInt:2.4,shotSpd:90,shotDmg:1,shotR:7,c1:'#2a4a6a',c2:'#9bec3a',c3:'#b06bff'},
    drone:{r:10,hp:2,spd:70,dmg:0,pts:15,orbitR:120,fireInt:3,shotSpd:80,shotDmg:1,shotR:6,c1:'#33424f',c2:'#ff9e3d',c3:'#43c8ff'},
    over:{r:25,hp:1,spd:26,dmg:0,pts:50,c1:'#3a2060',c2:'#b06bff',c3:'#5a2a9a'}
  },
  clinger:{ unlock:5, weight:.16, drain:1, drainInt:2.2, max:4, tapR:26 },
  lurker:{ unlock:11, weight:.15, stopRange:165, burrow:2.2, surface:1.7, spikes:8, spikeSpd:105, spikeDmg:1, spikeR:6, cycles:2 },

  crates: {
    pool:['stim','stim','repair','repair','strike','buckshot','buckshot','mjolnir','mjolnir','squall','squall',
          'cyclone','cyclone','stasis','stasis','emp','emp','harvest','harvest','pulsar','pulsar'],
    ttl:9, tapR:32, margin:56, tap:{max:60,min:10,decay:10},
    drift:[26,44], orbitSpd:[.35,.7], orbitR:[.30,.42], zig:[30,50],
    chainWindow:4, chainGoal:3, chainBonus:150,
    colors:{stim:'#ff9e3d',repair:'#9bec3a',strike:'#ff4d61',buckshot:'#ff7a30',mjolnir:'#ffd75e',
            squall:'#43c8ff',cyclone:'#3ddc84',stasis:'#7fe9ff',emp:'#b06bff',harvest:'#ffd75e',pulsar:'#7fe9ff'}
  },

  combo:{ tiers:[{at:8,mul:1.25},{at:16,mul:1.5},{at:28,mul:2},{at:44,mul:3}], feverAt:28, feverRate:.72 },
  golden:{ chance:.14, pts:150, crates:2 },
  telegraph:{ wave:.55, minion:.4 },
  hitstop:{ rip:.07, weak:.09, shot:.04, golden:.06, core:.1, egg:.05, shield:.05, red:.08, nova:.06, lance:.05 },

  boss: {
    victoryLevel:10, hpBase:60, hpPer:20, r:34,
    path:{ exponent:4, margin:16, minGap:34, speed:52, speedP2:78, lapShrink:.085, shrinkFloor:.34 },
    /* дуговые снаряды разгоняются к концу траектории */
    arcAccel: .85,
    phase2At:.5, omegaP2:.5, omegaP3:.25, p2Resist:.8,
    contactDmg:3, contactInt:1.2, pts:200, minionInt:3.4, minionIntP2:2.2,
    hpWaveScale:.03, tierWaves:[9,18], tierMul:[1,1.15,1.3],
    approach:2.6, death:1.6, choiceDelay:.9,
    droneInt:5.5, droneIntP2:4, droneMax:3, randomOrder:true,
    rotation:['warden','brood','cruiser','prism'],
    supers:{ interval:12, tel:1.4, names:['СПИРАЛЬ','ЗАЛП С КРАЁВ','СХОЖДЕНИЕ'] },
    types:{
      warden:{ name:'СТРАЖ «ОКО»', short:'СТРАЖ', icon:'◈', color:'#7fe9ff', hpMul:1,
        hint:'СБЕЙ СТРАЖЕЙ ИЛИ ТАПНИ ЯДРО',
        guardHp:5, guardStart:3, guardMax:5, guardInt:4, guardIntP2:2.4, guardGap:26, guardR:11,
        guardSpin:1.2, guardSpinP2:1.8, guardPts:15, downPts:50,
        fireInt:2, fireIntP2:1.2, arcShots:2, arcShotsP2:3, arcOff:.6, shotDur:2.4, shotDurP2:1.8, shotDmg:2, shotR:9,
        weakCd:[6,9], weakDur:2.4, weakDmg:6, weakPts:40 },
      brood:{ name:'МАТКА «ГНЕЗДО»', short:'МАТКА', icon:'❋', color:'#9bec3a', hpMul:1.05,
        hint:'РАЗБЕЙ КЛАДКИ — ОНА БРОНИРУЕТСЯ',
        orbitMul:.85, eggHp:4, eggMax:5, eggInt:3.2, eggIntP2:2, hatch:5.5, hatchP2:4, hatchCount:2,
        healOnHatch:3, armorEggs:1, eggPts:12, eggR:13, eggSpread:74, bileInt:7,
        hatchBuff:{hp:3,spdMul:1.35,dmg:1,ptsMul:2} },
      cruiser:{ name:'КРЕЙСЕР «ГНЕВ»', short:'КРЕЙСЕР', icon:'▰', color:'#ff9e3d', hpMul:1.35,
        hint:'БРОНЯ ДЕРЖИТ УРОН — БЕЙ В ОКНО И СНИМАЙ ДРОНОВ',
        strafeMul:1.15, strafeMulP2:1.5, beamCharge:2.6, beamChargeP2:1.9, beamCd:5.5, beamCdP2:4,
        beamDmg:4, beamPts:45, coreDmg:7, armor:1, armorT2:2, expose:2,
        mineInt:3.4, mineIntP2:2.4, mineHp:2, mineR:10, mineSpd:34, mineDmg:2, minePts:10,
        /* мины — ракеты: разгоняются на подлёте к бункеру */
        mineAccel:105, mineSpdMax:132, mineAcquire:270,
        broadInt:5, broadIntP2:4, broadSpd:80, broadDmg:1 },
      prism:{ name:'ПРИЗМА «ЗАТМЕНИЕ»', short:'ПРИЗМА', icon:'◆', color:'#b06bff', hpMul:1.1,
        hint:'СНИМИ КРИСТАЛЛЫ, БЕЙ ВНЕ ФАЗЫ',
        crHp:6, crCount:4, crGap:30, crR:10, crSpin:1.5, crSpinP2:2.2, crRespawn:7, crPts:18,
        blinkInt:4.5, blinkIntP2:3.2, phaseDur:1.6, phaseCd:6, phaseCdP2:4.5,
        orbInt:2.2, orbIntP2:1.5, orbSpd:62, orbDmg:2, orbR:8, downPts:60, stun:1.6 },
      omega:{ name:'ОМЕГА «КОНЕЦ СМЕНЫ»', short:'ОМЕГА', icon:'✦', color:'#ffd75e', hpMul:1.6,
        hint:'ТРИ ФАЗЫ · СУПЕРПРИЁМЫ · ОКНА УЯЗВИМОСТИ',
        guardHp:7, guards:4, guardGap:30, guardR:12, guardSpin:1.4, guardPts:20, downPts:60,
        arcShots:3, arcOff:.5, fireInt:1.8, shotDur:2, shotDmg:2, shotR:9,
        beamCharge:2.2, beamCd:4.5, beamDmg:5, beamPts:50, coreDmg:10, armor:2, expose:2,
        mineInt:3, mineHp:3, mineR:10, mineSpd:40, mineDmg:2, minePts:12,
        mineAccel:120, mineSpdMax:148, mineAcquire:280,
        broadInt:4.5, broadSpd:85, broadDmg:1,
        blinkInt:3.6, orbInt:1.8, orbSpd:70, orbDmg:2, orbR:8, phaseDur:2, phaseCd:6, stun:1.6,
        speedMul:1.1, speedMulP2:1.45 }
    }
  },

  bossNames: {
    warden:{ first:['Аргус','Вигил','Окулус','Фалакс','Сентинель','Кастодий'],
             ep:['Недремлющее Око','Страж Порога','Взор Бездны','Хранитель Кольца'] },
    brood:{ roots:['Зар','Кур','Вол','Гар','Мор','Шуш','Гхал'], suf:["'ааш","'иит","'уул","'эсс","'орр"],
            ep:['Мать Кладок','Чрево Роя','Плетущая Гнёзда','Королева Вылупления'] },
    cruiser:{ first:['«Гнев»','«Кара»','«Молот»','«Возмездие»','«Палач»','«Судия»'],
              ep:['Флагман Легиона','Орудие Судного Дня','Стальной Арбитр','Гроза Орбиты'] },
    prism:{ first:['Тэссера','Рефрактор','Монолит','Спектр','Люмен','Аксиома'],
            ep:['Преломлённый Свет','Тень Затмения','Осколок Вечности','Грань Небытия'] }
  },

  weapons: {
    normal:{rate:.18,spd:420,r:4,life:2.4,dmg:1},
    stimDur:7,
    /* разгон ракеты: чем ближе цель, тем сильнее тяга */
    rocket:{ accel:560, spdMax:940, acquire:330, turn:2.4, turnClose:3.6, trail:8, puff:.03 }
  },
  boosts: {
    buckshot:{name:'КАРТЕЧЬ «ГАРЬ»',short:'ГАРЬ',color:'#ff7a30',ammo:22,pellets:7,spread:.4,range:200,rate:.34},
    mjolnir:{name:'ФУГАС «МЬЁЛЬНИР»',short:'МЬЁЛЬНИР',color:'#ffd75e',ammo:10,dmgBonus:3,splash:80,rate:.5,spd:300},
    squall:{name:'ВЕЕР «ШКВАЛ»',short:'ШКВАЛ',color:'#43c8ff',ammo:30,pellets:3,spread:.13,rate:.17},
    cyclone:{name:'ВИХРЬ «ЦИКЛОН»',short:'ЦИКЛОН',color:'#3ddc84',ammo:14,ring:12,rate:.4}
  },
  timed:{ stasis:{dur:6,slow:.4}, harvest:{dur:10,mul:2}, pulsar:{dur:8} },

  perks: [
    {id:'hull',icon:'🛡',name:'Укреплённые стены',desc:'+2 к максимальной прочности и сразу +2 прочности.',max:99},
    {id:'rate',icon:'⚙',name:'Быстропривод',desc:'Темп стрельбы +15% (складывается).',max:5},
    {id:'dmg',icon:'💥',name:'Тяжёлые снаряды',desc:'Урон снарядов +1.',max:6},
    {id:'spd',icon:'➤',name:'Длинный ствол',desc:'Скорость снарядов +25%.',max:3},
    {id:'big',icon:'◎',name:'Крупный калибр',desc:'Радиус снарядов +40%.',max:3},
    {id:'pierce',icon:'⤳',name:'Бронебойный сердечник',desc:'Снаряд пробивает +1 цель насквозь.',max:2},
    {id:'splash',icon:'✸',name:'Осколочный заряд',desc:'Попадание взрывается: 1 урон врагам рядом.',max:3},
    {id:'homing',icon:'🎯',name:'Система наведения',desc:'Снаряды доворачивают на ближайшую цель.',max:3},
    {id:'crates',icon:'📦',name:'Контракт снабжения',desc:'Ящики появляются на 20% чаще.',max:3},
    {id:'stim',icon:'⚡',name:'Формула стима',desc:'Действие стимпака +3 секунды.',max:3},
    {id:'regen',icon:'✚',name:'Авторемонт',desc:'Каждые 18 секунд +1 прочность.',max:3},
    {id:'over',icon:'🎈',name:'Приманка оверлордов',desc:'Золотые оверлорды на 30% чаще.',max:3},
    {id:'armor',icon:'▣',name:'Композитная броня',desc:'Получаемый урон −1 (минимум 1). Не спасает от красного залпа.',max:2},
    {id:'magnet',icon:'🧲',name:'Магнит снабжения',desc:'Радиус тапа по ящикам +40%, ящики живут +2с.',max:3},
    {id:'tolerance',icon:'⊙',name:'Гаситель отдачи',desc:'+1 промах подряд, который не трогает комбо.',max:3},
    {id:'scan',icon:'📡',name:'Тактический анализ',desc:'Телеграфы длиннее на 60%, здоровье врагов видно всегда.',max:2},
    {id:'thorns',icon:'✷',name:'Осколочный щит',desc:'При уроне бункер бьёт волной: 2 урона в радиусе 90.',max:3},
    {id:'turret',icon:'🔫',name:'Авто-турель',desc:'Автоогонь по ближайшей цели каждые 1.8с (−0.4с за уровень).',max:3},
    {id:'chill',icon:'❄',name:'Криоснаряды',desc:'Попадания замедляют врагов на 25% на 1.5с.',max:2},
    {id:'leech',icon:'🩸',name:'Вампиризм',desc:'Каждые 12 убийств +1 прочность.',max:2},
    {id:'twin',icon:'⋔',name:'Спаренный ствол',desc:'+1 снаряд с малым разбросом к залпу.',max:2},
    {id:'resonance',icon:'∿',name:'Резонанс комбо',desc:'Пороги комбо ниже на 25% за уровень.',max:2},
    {id:'shieldcap',icon:'⛨',name:'Щит-конденсатор',desc:'Расход энергии щитом −15% за уровень.',max:2},
    {id:'boom',icon:'☢',name:'Разрывные снаряды',desc:'Убитые враги взрываются: 1 урон в радиусе 55.',max:3},
    {id:'energy',icon:'🔋',name:'Ионный аккумулятор',desc:'+25 к максимальной энергии щита.',max:3},
    {id:'reactor',icon:'♻',name:'Реакторный контур',desc:'Восстановление энергии +25% за уровень.',max:3},
    {id:'emitter',icon:'📐',name:'Веерный эмиттер',desc:'Сектор щита шире на 12° за уровень.',max:3},
    {id:'vamp',icon:'🩹',name:'Полевой вампир',desc:'+2 энергии за каждого убитого щитом (за уровень).',max:2},
    {id:'crit',icon:'✦',name:'Разрывной детонатор',desc:'15% шанс двойного урона снаряда за уровень.',max:3},
    {id:'capacitor',icon:'⌁',name:'Разгонный конденсатор',desc:'Копьё и нова дешевле на 15% за уровень.',max:2},
    {id:'afterburn',icon:'🚀',name:'Форсажная камера',desc:'Разгон ракет +30% и дальше захват цели за уровень.',max:3}
  ],

  fx:{ partCap:300, bulletCap:420, coarseMul:.7 },
  audio:{ master:.5 },
  music:{ volume:.5, tracks:[], credit:'' }
};