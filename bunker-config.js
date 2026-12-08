window.BUNKER_CONFIG = {
  storage: {
    muteKey: 'bunker13.mute',
    boardKey: 'bunker13.board.v3',
    nameKey: 'bunker13.lastname',
    boardSize: 10,
    nameMax: 16
  },
    remote: {
    url: 'https://script.google.com/macros/s/AKfycbxR53NCvejuFfir1LQ3yDWDaxdVV4EHgCfOoEDfMWMHNPdSrmYTSmIiqKwHGxJHIuWl/exec',
    secret: 'koprulu-13',   // то же значение, что в Code.gs
    season: 1,
    client: '1.7'
  },
  canvas: { dprCap: 2, coarseDprCap: 1.5, starCap: 130, coarseStarCap: 70 },
  bunker: { hp: 10, maxHp: 12, radiusMin: 16, radiusMax: 34, radiusFactor: 0.085, shieldTime: 3 },
  score: {
    damageTaken: -5,
    miss: -1,
    shieldUse: -50,
    enemyShot: 5,
    milestone: 1000
  },
  waves: {
    baseCount: 6, perWave: 2,
    intervalBase: 1.6, intervalPerWave: 0.08, intervalMin: 0.45,
    bossEvery: 3,
    hpStepEvery: 3, hpStep: 1,
    overlordAfterSec: 10, overlordInterval: [13, 21],
    crateInterval: [9, 14],
    unlocks: { zerg: 1, bane: 2, roach: 4, over: 5, hydra: 7, queen: 9, lurker: 11 }
  },
  enemyBuffs: {
    startWave: 4, chanceStart: 0.05, chanceMax: 0.25, lastWave: 90, ptsMul: 1.5,
    types: {
      rage:     { name: 'ЯРОСТЬ',  color: '#ff4d61', spdMul: 1.45 },
      carapace: { name: 'ПАНЦИРЬ', color: '#7fe9ff', hpBonus: 2 },
      acid:     { name: 'КИСЛОТА', color: '#9bec3a', dmgBonus: 1 },
      regen:    { name: 'РЕГЕН',   color: '#3ddc84', regenEvery: 2.4 },
      aegis:    { name: 'ЭГИДА',   color: '#b06bff', shield: 1 }
    }
  },
  enemies: {
    zerg:    { r: 15, hp: 1, spd: 56, dmg: 1, pts: 10, c1: '#5a2a9a', c2: '#b06bff', c3: '#9bec3a' },
    bane:    { r: 14, hp: 1, spd: 78, dmg: 3, pts: 20, c1: '#3a7a1a', c2: '#9bec3a', c3: '#2a5a10' },
    roach:   { r: 21, hp: 3, spd: 34, dmg: 2, pts: 30, c1: '#2a3a1a', c2: '#6a8a3a', c3: '#ff9e3d' },
    hydra:   { r: 18, hp: 3, spd: 40, dmg: 2, pts: 40, stopRange: 150, fireInt: 2.6, shotSpd: 70, shotDmg: 2, shotR: 7, c1: '#1f3d4d', c2: '#43c8ff', c3: '#9bec3a' },
    queen:   { r: 20, hp: 5, spd: 22, dmg: 2, pts: 60, auraR: 110, auraSpd: 1.35, auraDmg: 1, c1: '#4a2a6a', c2: '#ff6bff', c3: '#9bec3a' },
    clinger: { r: 12, hp: 2, spd: 62, dmg: 2, pts: 25, c1: '#2a4a1a', c2: '#9bec3a', c3: '#ff4d61' },
    lurker:  { r: 19, hp: 4, spd: 34, dmg: 2, pts: 70, c1: '#4a3a18', c2: '#c8a35a', c3: '#ff9e3d' },
    over:    { r: 25, hp: 1, spd: 26, dmg: 0, pts: 50, c1: '#3a2060', c2: '#b06bff', c3: '#5a2a9a' }
  },
  clinger: { unlockWave: 5, weight: 0.16, drain: 1, drainInt: 2.2, maxLatched: 4, tapRadius: 26 },
  lurker: {
    unlockWave: 11, weight: 0.15,
    stopRange: 165, burrowDur: 2.2, surfaceDur: 1.7,
    spikes: 8, spikeSpd: 105, spikeDmg: 1, spikeR: 6, cyclesBeforeAdvance: 2
  },
  crates: {
    pool: ['stim','stim','repair','repair','strike','buckshot','buckshot','mjolnir','mjolnir','squall','squall',
           'cyclone','cyclone','stasis','stasis','emp','emp','harvest','harvest'],
    ttl: 9, tapRadius: 30, margin: 56,
    tap: { max: 60, min: 10, decay: 10 },
    driftSpeed: [26, 44], orbitSpeed: [0.35, 0.7], orbitRadius: [0.30, 0.42], zigSpeed: [30, 50],
    chainWindow: 4, chainGoal: 3, chainBonus: 150,
    colors: { stim:'#ff9e3d', repair:'#9bec3a', strike:'#ff4d61', buckshot:'#ff7a30', mjolnir:'#ffd75e', squall:'#43c8ff',
              cyclone:'#3ddc84', stasis:'#7fe9ff', emp:'#b06bff', harvest:'#ffd75e' }
  },
  combo: { tiers: [{ at: 8, mul: 1.25 }, { at: 16, mul: 1.5 }, { at: 28, mul: 2 }], feverAt: 28, feverRate: 0.75 },
  golden: { chance: 0.14, pts: 150, crates: 2 },
  telegraph: { wave: 0.55, minion: 0.4 },
  hitstop: { rip: 0.07, weak: 0.09, shot: 0.04, golden: 0.06, core: 0.1, egg: 0.05 },
  boss: {
    victoryLevel: 30,
    hpBase: 60, hpPer: 20, r: 34, cornerMargin: 78,
    orbitSpeed: 0.55, orbitSpeedP2: 0.95,
    lapShrink: 0.16, lapShrinkP2Mul: 1.5,
    minRadiusFactor: 0.27, minRadiusPad: 26,
    phase2At: 0.3, contactDmg: 3, contactInt: 1.2,
    pts: 200, minionInt: 3.4, minionIntP2: 2.2,
    /* случайный порядок: перемешанный мешок из всех типов, первый босс — любой */
    randomOrder: true,
    rotation: ['warden', 'brood', 'cruiser', 'prism'],
    types: {
      warden: {
        name: 'СТРАЖ «ОКО»', short: 'СТРАЖ', icon: '◈', color: '#7fe9ff',
        hint: 'СБЕЙ СТРАЖЕЙ ИЛИ ТАПНИ ЯДРО',
        guardHp: 5, guardStart: 3, guardMax: 5, guardInt: 4, guardIntP2: 2.4,
        guardOrbitGap: 26, guardR: 11, guardSpin: 1.2, guardSpinP2: 1.8,
        guardPts: 15, shieldDownPts: 50,
        fireInt: 2.0, fireIntP2: 1.2, arcShots: 2, arcShotsP2: 3, arcOffset: 0.6,
        shotDur: 2.4, shotDurP2: 1.8, shotDmg: 2, shotR: 9,
        weakCd: [6, 9], weakDur: 2.4, weakDmg: 6, weakPts: 40
      },
      brood: {
        name: 'МАТКА «ГНЕЗДО»', short: 'МАТКА', icon: '❋', color: '#9bec3a',
        hint: 'РАЗБЕЙ КЛАДКИ — ОНА БРОНИРУЕТСЯ',
        orbitMul: 0.8, eggHp: 4, eggMax: 5, eggInt: 3.2, eggIntP2: 2.0,
        hatchTime: 5.5, hatchTimeP2: 4.0, hatchCount: 2, healOnHatch: 3,
        armoredWhileEggs: 1, eggPts: 12, eggR: 13, eggSpread: 74
      },
      cruiser: {
        name: 'КРЕЙСЕР «ГНЕВ»', short: 'КРЕЙСЕР', icon: '▰', color: '#ff9e3d',
        hint: 'ПРЕРВИ ЗАРЯД ЛУЧА УДАРОМ ПО ЯДРУ',
        strafeSpeed: 78, strafeSpeedP2: 112,
        beamCharge: 2.6, beamChargeP2: 1.9, beamCd: 5.5, beamCdP2: 4.0,
        beamDmg: 4, beamPts: 45, coreDmg: 7,
        mineInt: 3.4, mineIntP2: 2.4, mineHp: 2, mineR: 10, mineSpd: 34, mineDmg: 2, minePts: 10
      },
      prism: {
        name: 'ПРИЗМА «ЗАТМЕНИЕ»', short: 'ПРИЗМА', icon: '◆', color: '#b06bff',
        hint: 'СНИМИ КРИСТАЛЛЫ, БЕЙ ВНЕ ФАЗЫ',
        crystalHp: 6, crystals: 4, crystalGap: 30, crystalR: 10,
        crystalSpin: 1.5, crystalSpinP2: 2.2, crystalRespawn: 7, crystalPts: 18,
        blinkInt: 4.5, blinkIntP2: 3.2, phaseDur: 1.6, phaseCd: 6.0, phaseCdP2: 4.5,
        orbInt: 2.2, orbIntP2: 1.5, orbSpd: 62, orbDmg: 2, orbR: 8,
        approachSpd: 13, approachSpdP2: 21, shieldDownPts: 60
      }
    }
  },
  bossNames: {
    warden: {
      first: ['Аргус', 'Вигил', 'Окулус', 'Фалакс', 'Сентинель', 'Кастодий'],
      epithets: ['Недремлющее Око', 'Страж Порога', 'Взор Бездны', 'Хранитель Кольца']
    },
    brood: {
      roots: ['Зар', 'Кур', 'Вол', 'Гар', 'Мор', 'Шуш', 'Гхал'],
      suffixes: ["'ааш", "'иит", "'уул", "'эсс", "'орр"],
      epithets: ['Мать Кладок', 'Чрево Роя', 'Плетущая Гнёзда', 'Королева Вылупления']
    },
    cruiser: {
      first: ['«Гнев»', '«Кара»', '«Молот»', '«Возмездие»', '«Палач»', '«Судия»'],
      epithets: ['Флагман Легиона', 'Орудие Судного Дня', 'Стальной Арбитр', 'Гроза Орбиты']
    },
    prism: {
      first: ['Тэссера', 'Рефрактор', 'Монолит', 'Спектр', 'Люмен', 'Аксиома'],
      epithets: ['Преломлённый Свет', 'Тень Затмения', 'Осколок Вечности', 'Грань Небытия']
    }
  },
  weapons: { normal: { rate: 0.18, spd: 420, r: 4, life: 2.4, dmg: 1 }, stimDuration: 7 },
  boosts: {
    buckshot: { name: 'КАРТЕЧЬ «ГАРЬ»',   short: 'ГАРЬ',     color: '#ff7a30', ammo: 22, pellets: 7, spread: 0.40, range: 175, rate: 0.34 },
    mjolnir:  { name: 'ФУГАС «МЬЁЛЬНИР»', short: 'МЬЁЛЬНИР', color: '#ffd75e', ammo: 10, dmgBonus: 3, splash: 80, rate: 0.50 },
    squall:   { name: 'ВЕЕР «ШКВАЛ»',     short: 'ШКВАЛ',    color: '#43c8ff', ammo: 30, pellets: 3, spread: 0.13, rate: 0.17 },
    cyclone:  { name: 'ВИХРЬ «ЦИКЛОН»',   short: 'ЦИКЛОН',   color: '#3ddc84', ammo: 14, ring: 12, rate: 0.40 }
  },
  buffs: {
    stasis:  { name: 'СТАЗИС', dur: 6, slow: 0.4 },
    harvest: { name: 'ЖАТВА',  dur: 10, mul: 2 }
  },
  perks: [
    { id:'hull',      icon:'🛡', name:'Укреплённые стены',    desc:'+2 к максимальной прочности и сразу +2 прочности.', max:99 },
    { id:'rate',      icon:'⚙', name:'Быстропривод',         desc:'Темп стрельбы +15% (складывается).', max:5 },
    { id:'dmg',       icon:'💥', name:'Тяжёлые снаряды',      desc:'Урон снарядов +1.', max:6 },
    { id:'spd',       icon:'➤', name:'Длинный ствол',        desc:'Скорость снарядов +25% — проще брать упреждение.', max:3 },
    { id:'big',       icon:'◎', name:'Крупный калибр',       desc:'Радиус снарядов +40%: прощает ошибки прицеливания.', max:3 },
    { id:'pierce',    icon:'⤳', name:'Бронебойный сердечник', desc:'Снаряд пробивает +1 цель насквозь.', max:2 },
    { id:'splash',    icon:'✸', name:'Осколочный заряд',     desc:'Попадание снаряда взрывается: 1 урон врагам рядом.', max:3 },
    { id:'homing',    icon:'🎯', name:'Система наведения',    desc:'Снаряды слегка доворачивают на ближайшую цель.', max:3 },
    { id:'crates',    icon:'📦', name:'Контракт снабжения',   desc:'Ящики снабжения появляются на 20% чаще.', max:3 },
    { id:'stim',      icon:'⚡', name:'Формула стима',        desc:'Действие стимпака +3 секунды.', max:3 },
    { id:'regen',     icon:'✚', name:'Авторемонт',           desc:'Каждые 18 секунд восстанавливает 1 прочность.', max:3 },
    { id:'over',      icon:'🎈', name:'Приманка оверлордов',  desc:'Золотые оверлорды прилетают на 30% чаще.', max:3 },
    { id:'armor',     icon:'▣', name:'Композитная броня',    desc:'Каждый полученный урон снижается на 1 (минимум 1).', max:2 },
    { id:'magnet',    icon:'🧲', name:'Магнит снабжения',     desc:'Радиус тапа по ящикам +40%, ящики живут +2с.', max:3 },
    { id:'steady',    icon:'⊙', name:'Стабилизатор отдачи',  desc:'Промахи не штрафуются и не рвут комбо.', max:1 },
    { id:'scan',      icon:'📡', name:'Тактический анализ',   desc:'Телеграфы спауна длиннее на 60%, здоровье врагов видно всегда.', max:2 },
    { id:'thorns',    icon:'✷', name:'Осколочный щит',       desc:'При уроне бункер бьёт волной: 2 урона в радиусе 90 за уровень.', max:3 },
    { id:'turret',    icon:'🔫', name:'Авто-турель',          desc:'Автоогонь по ближайшей цели каждые 1.8с (−0.4с за уровень).', max:3 },
    { id:'chill',     icon:'❄', name:'Криоснаряды',          desc:'Попадания замедляют врагов на 25% на 1.5с.', max:2 },
    { id:'leech',     icon:'🩸', name:'Вампиризм',            desc:'Каждые 12 убийств восстанавливают 1 прочность.', max:2 },
    { id:'twin',      icon:'⋔', name:'Спаренный ствол',      desc:'+1 снаряд с малым разбросом к каждому залпу.', max:2 },
    { id:'resonance', icon:'∿', name:'Резонанс комбо',       desc:'Пороги комбо ниже на 25% за уровень.', max:2 },
    { id:'shieldcap', icon:'⛨', name:'Щит-конденсатор',      desc:'Щит +1.5с и перезаряжается после каждой волны.', max:2 },
    { id:'boom',      icon:'☢', name:'Разрывные снаряды',    desc:'Убитые враги взрываются: 1 урон в радиусе 55 за уровень.', max:3 }
  ],
  fx: { particleCap: 260, bulletCap: 420, coarseParticleMul: 0.7 },
  audio: { master: 0.5 }
};