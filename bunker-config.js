/* bunker-config.js · сборка 6.1 · быстрые красные залпы + мини-залпы боссов */
window.BUNKER_CONFIG = {
  version: '6.1',
  world: { w: 960, h: 600 },
  view: { zoom: .66, tapPad: 14 },

  remote: {
    url: 'https://script.google.com/macros/s/AKfycbxR53NCvejuFfir1LQ3yDWDaxdVV4EHgCfOoEDfMWMHNPdSrmYTSmIiqKwHGxJHIuWl/exec',
    secret: 'koprulu-13', season: 1, client: '6.1', pollSec: 45, timeoutMs: 9000, metaSync: true
  },

  base: {
    plateSize: 92, containers: 7, tanks: 3, pipeRuns: 4, dust: 46, steamEvery: 1.9, tierWaves: [10, 19],
    palettes: [
      { name:'РАССВЕТ', floor:'#0b1017', plate:'#131d2a', plateAlt:'#0e1520', plateWarm:'#171c26', seam:'#20303f',
        bolt:'#2e4257', grate:'#090e15', stencil:'#51648a', pipe:'#1a2532', pipeRim:'#2e4257', tank:'#152031',
        glow:'#7fe9ff', beaconA:'#ffb020', beaconB:'#43c8ff', fog:'rgba(255,158,61,.05)', vig:'rgba(0,0,0,.7)' },
      { name:'СУМЕРКИ БАЗЫ', floor:'#080c13', plate:'#101724', plateAlt:'#0b111c', plateWarm:'#131722', seam:'#1c2a3c',
        bolt:'#2a3d55', grate:'#070b12', stencil:'#4a5c7a', pipe:'#18222f', pipeRim:'#2a3d55', tank:'#121a27',
        glow:'#7fe9ff', beaconA:'#7fe9ff', beaconB:'#b06bff', fog:'rgba(67,200,255,.05)', vig:'rgba(0,0,0,.76)' },
      { name:'НОЧНАЯ ТРЕВОГА', floor:'#07080d', plate:'#0e1119', plateAlt:'#0a0d14', plateWarm:'#121218', seam:'#1a1f2e',
        bolt:'#28304a', grate:'#060810', stencil:'#46507a', pipe:'#141a26', pipeRim:'#26304a', tank:'#10141f',
        glow:'#ff8095', beaconA:'#ff2d4f', beaconB:'#ffb020', fog:'rgba(255,45,79,.06)', vig:'rgba(20,0,6,.82)' }
    ]
  },

  bunker: { r: 26 },
  barrier: { radius: 118, reflectR: 74, reflectDmg: 2 },
  energy: { regen: 9 },

  bunkers: [
    { id:'bastion', name:'БАСТИОН', role:'Универсальный', color:'#43c8ff', accent:'#7fe9ff',
      hull:10, maxHull:12, energy:100, dmg:1, rate:.17, spd:460, range:620, br:4,
      alt:{ kind:'nova', name:'УДАРНАЯ ВОЛНА', cost:34, cd:2.2, dmg:3, radius:150, push:34,
        desc:'Круговой импульс: урон и отброс по периметру, сносит снаряды и красные залпы.' }, unlock:null },
    { id:'lance', name:'ПРОБОЙ', role:'Дальний пробой', color:'#ff9e3d', accent:'#ffd75e',
      hull:8, maxHull:10, energy:120, dmg:1, rate:.20, spd:520, range:700, br:3.6,
      alt:{ kind:'lance', name:'КОПЬЁ', cost:22, cd:.8, dmg:6, width:20,
        desc:'Пробивающий луч через весь строй. Мгновенно уничтожает красный залп на линии.' }, unlock:'boss3' },
    { id:'mortar', name:'МОРО', role:'Площадной урон', color:'#9bec3a', accent:'#3ddc84',
      hull:12, maxHull:14, energy:90, dmg:2, rate:.34, spd:380, range:560, br:5,
      alt:{ kind:'mortar', name:'МИНМЁТНЫЙ ЗАЛП', cost:34, cd:3, dmg:4, radius:74, shells:3,
        desc:'Мины по скоплениям врага. Каждая взрывается по площади и добивает подранков.' }, unlock:'wave10' },
    { id:'marine', name:'КАЗАРМА', role:'Союзная пехота', color:'#ffd75e', accent:'#ff9e3d',
      hull:11, maxHull:13, energy:110, dmg:1, rate:.19, spd:440, range:580, br:4,
      alt:{ kind:'marines', name:'ВЫЗОВ МОРПЕХОВ', cost:30, cd:6, count:2,
        desc:'Морпехи занимают позиции у периметра и бьют по ближайшей цели. Рой переключается на них.' }, unlock:'red15' },
    { id:'tesla', name:'РАЗРЯД', role:'Цепной урон', color:'#b06bff', accent:'#ff6bff',
      hull:9, maxHull:11, energy:130, dmg:1, rate:.15, spd:500, range:600, br:3.4,
      alt:{ kind:'chain', name:'ЦЕПНАЯ МОЛНИЯ', cost:26, cd:1.6, dmg:3, jumps:5, reach:170, stun:.5,
        desc:'Разряд перепрыгивает между целями и оглушает их. Красный залп на пути гасится целиком.' }, unlock:'combo3' },
    { id:'aegis', name:'ЭГИДА', role:'Купол обороны', color:'#7fe9ff', accent:'#9bec3a',
      hull:14, maxHull:16, energy:140, dmg:1, rate:.22, spd:420, range:540, br:4.4,
      alt:{ kind:'barrier', name:'ЗАЩИТНЫЙ КУПОЛ', cost:32, cd:6, dur:4.5,
        desc:'Купол испепеляет всё, что пересекает кромку, и гасит залпы. Ствол при этом работает.' }, unlock:'win' }
  ],

  marine: { hp:6, dmg:1, rate:.55, spd:70, range:230, life:22, max:4, aggro:210, r:9, bulletSpd:520 },

  /* скорости в мировых единицах в секунду — залпы стали заметно быстрее */
  red: {
    startWave:4, interval:[13,19], bossInterval:[9,14], telegraph:1.3,
    speed:76, spdMax:200, acquire:300, r:15, dmg:10, max:2, bossMax:3,
    hp:30, armor:2, hpPerWave:6, armorPerWaves:6, pts:60,
    mini:{ r:9, dmg:4, hpMul:.45, armorMul:.5, speedMul:1.3, pts:30, interval:[7,12], first:[3.5,6] }
  },

  score: { damageTaken:-5, miss:-1, enemyShot:5 },
  milestones: { first:1000, step:400 },
  combo: { tiers:[{at:8,mul:1.25},{at:16,mul:1.5},{at:28,mul:2},{at:44,mul:3}], feverAt:28, feverRate:.72 },

  waves: {
    baseCount:6, perWave:2, intBase:1.6, intPerWave:.08, intMin:.45, bossEvery:3, hpStepEvery:3, hpStep:1,
    overAfter:10, overInt:[13,21], crateInt:[9,14],
    unlocks:{ zerg:1, bane:2, roach:4, over:5, hydra:7, queen:9, lurker:11, muta:12 }
  },

  buffs: {
    startWave:4, chanceStart:.05, chanceMax:.25, lastWave:30, ptsMul:1.5,
    types:{ rage:{name:'ЯРОСТЬ',color:'#ff4d61',spdMul:1.45}, carapace:{name:'ПАНЦИРЬ',color:'#7fe9ff',hpBonus:2},
      acid:{name:'КИСЛОТА',color:'#9bec3a',dmgBonus:1}, regen:{name:'РЕГЕН',color:'#3ddc84',regenEvery:2.4},
      aegis:{name:'ЭГИДА',color:'#b06bff',shield:1} }
  },

  enemies: {
    zerg:{r:15,hp:1,spd:56,dmg:1,pts:10,c1:'#5a2a9a',c2:'#b06bff',c3:'#9bec3a'},
    bane:{r:14,hp:1,spd:78,dmg:3,pts:20,c1:'#3a7a1a',c2:'#9bec3a',c3:'#2a5a10'},
    roach:{r:21,hp:3,spd:34,dmg:2,pts:30,c1:'#2a3a1a',c2:'#6a8a3a',c3:'#ff9e3d'},
    hydra:{r:18,hp:3,spd:40,dmg:2,pts:40,stopRange:210,fireInt:2.6,shotSpd:70,shotDmg:2,shotR:7,c1:'#1f3d4d',c2:'#43c8ff',c3:'#9bec3a'},
    queen:{r:20,hp:5,spd:22,dmg:2,pts:60,auraR:110,auraSpd:1.35,auraDmg:1,broodInt:6,broodMax:4,c1:'#4a2a6a',c2:'#ff6bff',c3:'#9bec3a'},
    clinger:{r:12,hp:2,spd:62,dmg:2,pts:25,c1:'#2a4a1a',c2:'#9bec3a',c3:'#ff4d61'},
    lurker:{r:19,hp:4,spd:34,dmg:2,pts:70,c1:'#4a3a18',c2:'#c8a35a',c3:'#ff9e3d',meta:'boss3'},
    muta:{r:14,hp:3,spd:60,dmg:0,pts:45,orbitR:150,fireInt:2.4,shotSpd:90,shotDmg:1,shotR:7,c1:'#2a4a6a',c2:'#9bec3a',c3:'#b06bff',meta:'wave10'},
    drone:{r:10,hp:2,spd:70,dmg:0,pts:15,orbitR:120,fireInt:3,shotSpd:80,shotDmg:1,shotR:6,c1:'#33424f',c2:'#ff9e3d',c3:'#43c8ff'},
    over:{r:25,hp:1,spd:26,dmg:0,pts:50,c1:'#3a2060',c2:'#b06bff',c3:'#5a2a9a'}
  },
  clinger:{ unlock:5, weight:.16, drain:1, drainInt:2.2, max:4, tapR:26 },
  lurker:{ unlock:11, weight:.15, stopRange:165, burrow:2.2, surface:1.7, spikes:8, spikeSpd:105, spikeDmg:1, spikeR:6, cycles:2 },

  crates: {
    pool:['stim','stim','repair','repair','strike','buckshot','buckshot','mjolnir','mjolnir','squall','squall',
          'cyclone','cyclone','stasis','stasis','emp','emp','harvest','harvest','pulsar','pulsar'],
    ttl:9, tapR:32, margin:56, tap:{max:60,min:10,decay:10},
    drift:[26,44], orbitSpd:[.35,.7], orbitR:[.30,.42], zig:[30,50], chainWindow:4, chainGoal:3, chainBonus:150,
    colors:{stim:'#ff9e3d',repair:'#9bec3a',strike:'#ff4d61',buckshot:'#ff7a30',mjolnir:'#ffd75e',
            squall:'#43c8ff',cyclone:'#3ddc84',stasis:'#7fe9ff',emp:'#b06bff',harvest:'#ffd75e',pulsar:'#7fe9ff'}
  },

  golden:{ chance:.14, pts:150, crates:2 },
  telegraph:{ wave:.55, minion:.4 },
  hitstop:{ rip:.07, weak:.09, shot:.04, golden:.06, core:.1, egg:.05, absorb:.05, red:.08, alt:.06 },

  boss: {
    victoryLevel:10, hpBase:60, hpPer:20, r:34,
    path:{ exponent:4, margin:16, minGap:34, speed:52, speedP2:78, lapShrink:.085, shrinkFloor:.34 },
    arcAccel:.85, phase2At:.5, omegaP2:.5, omegaP3:.25, p2Resist:.8,
    contactDmg:3, contactInt:1.2, pts:200, minionInt:3.4, minionIntP2:2.2,
    hpWaveScale:.03, tierWaves:[9,18], tierMul:[1,1.15,1.3],
    approach:2.6, death:1.6, choiceDelay:.9, droneInt:5.5, droneIntP2:4, droneMax:3,
    supers:{ interval:12, tel:1.4, names:['СПИРАЛЬ','ЗАЛП С КРАЁВ','СХОЖДЕНИЕ'] },
    types:{
      warden:{ name:'СТРАЖ «ОКО»', short:'СТРАЖ', icon:'◈', color:'#7fe9ff', hpMul:1, meta:null,
        hint:'СБЕЙ СТРАЖЕЙ ИЛИ ТАПНИ ЯДРО', guardHp:5, guardStart:3, guardMax:5, guardInt:4, guardIntP2:2.4,
        guardGap:26, guardR:11, guardSpin:1.2, guardSpinP2:1.8, guardPts:15, downPts:50,
        fireInt:2, fireIntP2:1.2, arcShots:2, arcShotsP2:3, arcOff:.6, shotDur:2.4, shotDurP2:1.8, shotDmg:2, shotR:9,
        weakCd:[6,9], weakDur:2.4, weakDmg:6, weakPts:40 },
      brood:{ name:'МАТКА «ГНЕЗДО»', short:'МАТКА', icon:'❋', color:'#9bec3a', hpMul:1.05, meta:'kills25',
        hint:'РАЗБЕЙ КЛАДКИ — ОНА БРОНИРУЕТСЯ', orbitMul:.85, eggHp:4, eggMax:5, eggInt:3.2, eggIntP2:2,
        hatch:5.5, hatchP2:4, hatchCount:2, healOnHatch:3, armorEggs:1, eggPts:12, eggR:13, eggSpread:74, bileInt:7,
        hatchBuff:{hp:3,spdMul:1.35,dmg:1,ptsMul:2} },
      cruiser:{ name:'КРЕЙСЕР «ГНЕВ»', short:'КРЕЙСЕР', icon:'▰', color:'#ff9e3d', hpMul:1.35, meta:'wave10',
        hint:'БРОНЯ ДЕРЖИТ УРОН — БЕЙ В ОКНО И СНИМАЙ ДРОНОВ', strafeMul:1.15, strafeMulP2:1.5,
        beamCharge:2.6, beamChargeP2:1.9, beamCd:5.5, beamCdP2:4, beamDmg:4, beamPts:45, coreDmg:7,
        armor:1, armorT2:2, expose:2, mineInt:3.4, mineIntP2:2.4, mineHp:2, mineR:10, mineSpd:34, mineDmg:2,
        minePts:10, mineAccel:105, mineSpdMax:132, mineAcquire:270, broadInt:5, broadIntP2:4, broadSpd:80, broadDmg:1 },
      prism:{ name:'ПРИЗМА «ЗАТМЕНИЕ»', short:'ПРИЗМА', icon:'◆', color:'#b06bff', hpMul:1.1, meta:'boss3',
        hint:'СНИМИ КРИСТАЛЛЫ, БЕЙ ВНЕ ФАЗЫ', crHp:6, crCount:4, crGap:30, crR:10, crSpin:1.5, crSpinP2:2.2,
        crRespawn:7, crPts:18, blinkInt:4.5, blinkIntP2:3.2, phaseDur:1.6, phaseCd:6, phaseCdP2:4.5,
        orbInt:2.2, orbIntP2:1.5, orbSpd:62, orbDmg:2, orbR:8, downPts:60, stun:1.6 },
      omega:{ name:'ОМЕГА «КОНЕЦ СМЕНЫ»', short:'ОМЕГА', icon:'✦', color:'#ffd75e', hpMul:1.6, meta:null,
        hint:'ТРИ ФАЗЫ · СУПЕРПРИЁМЫ · ОКНА УЯЗВИМОСТИ', guardHp:7, guards:4, guardGap:30, guardR:12,
        guardSpin:1.4, guardPts:20, downPts:60, arcShots:3, arcOff:.5, fireInt:1.8, shotDur:2, shotDmg:2, shotR:9,
        beamCharge:2.2, beamCd:4.5, beamDmg:5, beamPts:50, coreDmg:10, armor:2, expose:2,
        mineInt:3, mineHp:3, mineR:10, mineSpd:40, mineDmg:2, minePts:12, mineAccel:120, mineSpdMax:148,
        mineAcquire:280, broadInt:4.5, broadSpd:85, broadDmg:1, blinkInt:3.6, orbInt:1.8, orbSpd:70, orbDmg:2,
        orbR:8, phaseDur:2, phaseCd:6, stun:1.6, speedMul:1.1, speedMulP2:1.45 }
    }
  },

  bossNames: {
    warden:{ first:['Аргус','Вигил','Окулус','Фалакс','Сентинель'], ep:['Недремлющее Око','Страж Порога','Взор Бездны'] },
    brood:{ roots:['Зар','Кур','Вол','Гар','Мор','Шуш'], suf:["'ааш","'иит","'уул","'эсс"], ep:['Мать Кладок','Чрево Роя','Плетущая Гнёзда'] },
    cruiser:{ first:['«Гнев»','«Кара»','«Молот»','«Возмездие»','«Палач»'], ep:['Флагман Легиона','Орудие Судного Дня','Гроза Орбиты'] },
    prism:{ first:['Тэссера','Рефрактор','Монолит','Спектр','Люмен'], ep:['Преломлённый Свет','Тень Затмения','Грань Небытия'] }
  },

  boosts: {
    buckshot:{name:'КАРТЕЧЬ «ГАРЬ»',short:'ГАРЬ',color:'#ff7a30',ammo:22,pellets:7,spread:.4,range:210,rate:.34},
    mjolnir:{name:'ФУГАС «МЬЁЛЬНИР»',short:'МЬЁЛЬНИР',color:'#ffd75e',ammo:10,dmgBonus:3,splash:80,rate:.5,spd:300},
    squall:{name:'ВЕЕР «ШКВАЛ»',short:'ШКВАЛ',color:'#43c8ff',ammo:30,pellets:3,spread:.13,rate:.17},
    cyclone:{name:'ВИХРЬ «ЦИКЛОН»',short:'ЦИКЛОН',color:'#3ddc84',ammo:14,ring:12,rate:.4}
  },
  rocket:{ accel:560, spdMax:940, acquire:330, turn:2.4, turnClose:3.6, trail:8, puff:.03 },
  stimDur:7,
  timed:{ stasis:{dur:6,slow:.4}, harvest:{dur:10,mul:2}, pulsar:{dur:8} },

  perks: [
    {id:'hull',icon:'🛡',name:'Укреплённые стены',desc:'+2 к максимальной прочности и сразу +2.',max:99},
    {id:'rate',icon:'⚙',name:'Быстропривод',desc:'Темп стрельбы +15%.',max:5},
    {id:'dmg',icon:'💥',name:'Тяжёлые снаряды',desc:'Урон снарядов +1.',max:6},
    {id:'spd',icon:'➤',name:'Длинный ствол',desc:'Скорость снарядов +25%.',max:3},
    {id:'big',icon:'◎',name:'Крупный калибр',desc:'Радиус снарядов +40%.',max:3},
    {id:'pierce',icon:'⤳',name:'Бронебойный сердечник',desc:'Снаряд пробивает +1 цель.',max:2},
    {id:'splash',icon:'✸',name:'Осколочный заряд',desc:'Попадание взрывается: 1 урон рядом.',max:3},
    {id:'homing',icon:'🎯',name:'Система наведения',desc:'Снаряды доворачивают на цель.',max:3},
    {id:'crates',icon:'📦',name:'Контракт снабжения',desc:'Ящики на 20% чаще.',max:3},
    {id:'stim',icon:'⚡',name:'Формула стима',desc:'Стимпак +3 секунды.',max:3},
    {id:'regen',icon:'✚',name:'Авторемонт',desc:'Каждые 18 секунд +1 прочность.',max:3},
    {id:'over',icon:'🎈',name:'Приманка оверлордов',desc:'Золотые оверлорды на 30% чаще.',max:3},
    {id:'armor',icon:'▣',name:'Композитная броня',desc:'Получаемый урон −1 (минимум 1).',max:2},
    {id:'magnet',icon:'🧲',name:'Магнит снабжения',desc:'Радиус тапа +40%, ящики живут +2с.',max:3},
    {id:'tolerance',icon:'⊙',name:'Гаситель отдачи',desc:'+1 промах подряд без потери комбо.',max:3},
    {id:'scan',icon:'📡',name:'Тактический анализ',desc:'Телеграфы длиннее, здоровье видно всегда.',max:2},
    {id:'thorns',icon:'✷',name:'Реактивная броня',desc:'При уроне волна: 2 урона в радиусе 90.',max:3},
    {id:'turret',icon:'🔫',name:'Авто-турель',desc:'Автоогонь каждые 1.8с (−0.4с за уровень).',max:3},
    {id:'chill',icon:'❄',name:'Криоснаряды',desc:'Попадания замедляют на 25%.',max:2},
    {id:'leech',icon:'🩸',name:'Вампиризм',desc:'Каждые 12 убийств +1 прочность.',max:2},
    {id:'twin',icon:'⋔',name:'Спаренный ствол',desc:'+1 снаряд к залпу.',max:2},
    {id:'resonance',icon:'∿',name:'Резонанс комбо',desc:'Пороги комбо ниже на 25%.',max:2,meta:'combo20'},
    {id:'boom',icon:'☢',name:'Разрывные снаряды',desc:'Убитые враги взрываются.',max:3,meta:'kills100'},
    {id:'energy',icon:'🔋',name:'Ионный аккумулятор',desc:'+25 к максимальной энергии.',max:3},
    {id:'reactor',icon:'♻',name:'Реакторный контур',desc:'Восстановление энергии +25%.',max:3},
    {id:'crit',icon:'✦',name:'Разрывной детонатор',desc:'15% шанс двойного урона.',max:3,meta:'combo20'},
    {id:'capacitor',icon:'⌁',name:'Разгонный конденсатор',desc:'Альт-огонь дешевле на 15%.',max:3,meta:'alt30'},
    {id:'afterburn',icon:'🚀',name:'Форсажная камера',desc:'Разгон ракет +30%, захват дальше.',max:3,meta:'red15'},
    {id:'nova_radius',bk:'bastion',icon:'◉',name:'Расширенный фронт',desc:'Радиус ударной волны +18%.',max:3},
    {id:'nova_echo',bk:'bastion',icon:'≈',name:'Эхо-импульс',desc:'Волна повторяется ещё раз с 60% урона.',max:2},
    {id:'lance_width',bk:'lance',icon:'▬',name:'Расщеплённый луч',desc:'Ширина копья +30%.',max:3},
    {id:'lance_twin',bk:'lance',icon:'⋀',name:'Двойной прокол',desc:'+1 дополнительный луч веером.',max:2},
    {id:'mortar_shells',bk:'mortar',icon:'⁙',name:'Кассетный барабан',desc:'+1 мина к залпу.',max:3},
    {id:'mortar_burn',bk:'mortar',icon:'🔥',name:'Зажигательная смесь',desc:'Взрыв оставляет горящую зону на 3с.',max:2},
    {id:'marine_squad',bk:'marine',icon:'👥',name:'Расширенный состав',desc:'+1 морпех за вызов и +1 к лимиту.',max:2},
    {id:'marine_vet',bk:'marine',icon:'🎖',name:'Боевой опыт',desc:'Морпехи: +2 HP, +20% темп, +15% дальность.',max:3,meta:'marines20'},
    {id:'chain_jumps',bk:'tesla',icon:'⚡',name:'Дополнительный разряд',desc:'+2 прыжка молнии.',max:3},
    {id:'chain_stun',bk:'tesla',icon:'✜',name:'Паралич',desc:'Оглушение +0.6с и +1 урон разряда.',max:2},
    {id:'barrier_dur',bk:'aegis',icon:'⏣',name:'Стабильный контур',desc:'Купол держится +1.5 секунды.',max:3},
    {id:'barrier_reflect',bk:'aegis',icon:'✧',name:'Отражающая кромка',desc:'Поглощение выбрасывает осколки: 2 урона вокруг.',max:2}
  ],

  achievements: [
    { id:'kills25', icon:'🩸', name:'Первая кровь', desc:'25 уничтоженных целей за всё время', goal:25, stat:'kills', unlocks:'Босс: МАТКА «ГНЕЗДО»' },
    { id:'kills100', icon:'💀', name:'Чистильщик', desc:'100 уничтоженных целей', goal:100, stat:'kills', unlocks:'Улучшение: Разрывные снаряды' },
    { id:'boss3', icon:'◈', name:'Охотник на боссов', desc:'Победить 3 боссов', goal:3, stat:'bosses', unlocks:'Бункер ПРОБОЙ · босс ПРИЗМА · враг ЛУРКЕР' },
    { id:'wave10', icon:'🌊', name:'Десятый вал', desc:'Дойти до 10 волны', goal:10, stat:'bestWave', unlocks:'Бункер МОРО · босс КРЕЙСЕР · враг МУТАЛИСК' },
    { id:'wave20', icon:'🌪', name:'Двадцатый вал', desc:'Дойти до 20 волны', goal:20, stat:'bestWave', unlocks:'Титул «Ветеран поста 13»' },
    { id:'red15', icon:'🎯', name:'Перехватчик', desc:'Уничтожить 15 красных залпов', goal:15, stat:'reds', unlocks:'Бункер КАЗАРМА · Форсажная камера' },
    { id:'reds40', icon:'🛡', name:'Гроза залпов', desc:'Уничтожить 40 красных залпов', goal:40, stat:'reds', unlocks:'Титул «Мастер перехвата»' },
    { id:'combo20', icon:'⚡', name:'Серия', desc:'Комбо 20 подряд', goal:20, stat:'bestCombo', unlocks:'Резонанс комбо · Разрывной детонатор' },
    { id:'combo3', icon:'🔥', name:'На максимуме', desc:'Достичь множителя ×3', goal:1, stat:'maxMul', unlocks:'Бункер РАЗРЯД' },
    { id:'alt30', icon:'⌁', name:'Тяжёлая рука', desc:'30 применений альт-огня', goal:30, stat:'alts', unlocks:'Улучшение: Разгонный конденсатор' },
    { id:'marines20', icon:'🪖', name:'Командир роты', desc:'Вызвать 20 морпехов', goal:20, stat:'marines', unlocks:'Улучшение: Боевой опыт' },
    { id:'score15k', icon:'🏅', name:'Пятнадцать тысяч', desc:'15 000 очков за забег', goal:15000, stat:'bestScore', unlocks:'Титул «Ас наводки»' },
    { id:'survive300', icon:'⏱', name:'Пять минут', desc:'Продержаться 300 секунд', goal:300, stat:'bestTime', unlocks:'Титул «Долгая смена»' },
    { id:'win', icon:'👑', name:'Смена закрыта', desc:'Уничтожить ОМЕГУ на 30 волне', goal:1, stat:'wins', unlocks:'Бункер ЭГИДА' }
  ],

  fx:{ partCap:340, bulletCap:420, decalCap:42, coarseMul:.7 },
  audio:{ master:.5 },
  music:{ volume:.5, tracks:[], credit:'' }
};
