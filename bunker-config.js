window.BUNKER_CONFIG = {
  storage: {
    muteKey: 'bunker13.mute',
    boardKey: 'bunker13.board.v2',
    nameKey: 'bunker13.lastname',
    boardSize: 10,
    nameMax: 16
  },
  canvas: { dprCap: 2, coarseDprCap: 1.5, starCap: 130, coarseStarCap: 70 },
  bunker: {
    hp: 10, maxHp: 12,
    radiusMin: 16, radiusMax: 34, radiusFactor: 0.085,
    shieldTime: 3
  },
  score: {
    damageTaken: -5,
    miss: -1,
    shieldUse: -50,
    bonusUse: -50,
    enemyShot: 5
  },
  waves: {
    baseCount: 6, perWave: 2,
    intervalBase: 1.6, intervalPerWave: 0.08, intervalMin: 0.45,
    bossEvery: 3,
    hpStepEvery: 3, hpStep: 1,
    overlordAfterSec: 10, overlordInterval: [13, 21],
    crateInterval: [9, 14], crateTtl: 7,
    unlocks: { zerg: 1, bane: 2, roach: 4, over: 5, hydra: 7, queen: 9 }
  },
  enemies: {
    zerg:  { r: 15, hp: 1, spd: 56, dmg: 1, pts: 10, c1: '#5a2a9a', c2: '#b06bff', c3: '#9bec3a' },
    bane:  { r: 14, hp: 1, spd: 78, dmg: 3, pts: 20, c1: '#3a7a1a', c2: '#9bec3a', c3: '#2a5a10' },
    roach: { r: 21, hp: 3, spd: 34, dmg: 2, pts: 30, c1: '#2a3a1a', c2: '#6a8a3a', c3: '#ff9e3d' },
    hydra: { r: 18, hp: 3, spd: 40, dmg: 2, pts: 40, stopRange: 150, fireInt: 2.6, shotSpd: 70, shotDmg: 2, shotR: 7, c1: '#1f3d4d', c2: '#43c8ff', c3: '#9bec3a' },
    queen: { r: 20, hp: 5, spd: 22, dmg: 2, pts: 60, auraR: 110, auraSpd: 1.35, auraDmg: 1, c1: '#4a2a6a', c2: '#ff6bff', c3: '#9bec3a' },
    over:  { r: 25, hp: 1, spd: 26, dmg: 0, pts: 50, c1: '#3a2060', c2: '#b06bff', c3: '#5a2a9a' }
  },
  boss: {
    victoryLevel: 30,
    hpBase: 60, hpPer: 20,
    r: 34,
    /* появление из угла и спиральное сближение */
    cornerMargin: 78,
    orbitSpeed: 0.55, orbitSpeedP2: 0.95,
    lapShrink: 0.16,          // доля стартового радиуса, теряемая за каждый полный круг
    lapShrinkP2Mul: 1.5,
    minRadiusFactor: 0.27, minRadiusPad: 26,
    /* стражи щита вместо секторов */
    guardHp: 5, guardStart: 3, guardMax: 5,
    guardInt: 4, guardIntP2: 2.4,
    guardOrbitGap: 26, guardR: 11,
    guardSpin: 1.2, guardSpinP2: 1.8,
    guardPts: 15, shieldDownPts: 50,
    /* дуговые снаряды */
    fireInt: 2.0, fireIntP2: 1.2,
    arcShots: 2, arcShotsP2: 3,
    arcOffset: 0.6,           // кривизна дуги (доля расстояния до бункера)
    shotDur: 2.4, shotDurP2: 1.8,
    shotDmg: 2, shotR: 9,
    minionInt: 3.4, minionIntP2: 2.2,
    contactDmg: 3, contactInt: 1.2,
    phase2At: 0.3,
    pts: 200
  },
  weapons: {
    normal: { rate: .18, spd: 420, r: 4, life: 2.4, dmg: 1 },
    flame:  { rate: .10, range: 150, halfAngle: .42, dmg: 1, ammo: 60, life: .16 },
    rocket: { rate: .50, spd: 300, r: 6, life: 2.6, dmgBonus: 2, splash: 80, ammo: 12 },
    mg3:    { rate: .16, spread: .16, count: 3, ammo: 36 },
    stimDuration: 7
  },
  crates: {
    pool: ['stim','stim','repair','repair','strike','flame','flame','rocket','rocket','mg3','mg3'],
    avoidBunker: 50, avoidBoss: 60, margin: 60,
    colors: { stim:'#ff9e3d', repair:'#9bec3a', strike:'#ff4d61', flame:'#ff5533', rocket:'#ffd75e', mg3:'#43c8ff' }
  },
  perks: [
    { id:'hull',   icon:'🛡', name:'Укреплённые стены',   desc:'+2 к максимальной прочности и сразу +2 прочности.', max:99 },
    { id:'rate',   icon:'⚙', name:'Быстропривод',        desc:'Темп стрельбы +15% (складывается).', max:5 },
    { id:'dmg',    icon:'💥', name:'Тяжёлые снаряды',     desc:'Урон снарядов +1.', max:6 },
    { id:'spd',    icon:'➤', name:'Длинный ствол',       desc:'Скорость снарядов +25% — проще брать упреждение.', max:3 },
    { id:'big',    icon:'◎', name:'Крупный калибр',      desc:'Радиус снарядов +40%: прощает ошибки прицеливания.', max:3 },
    { id:'pierce', icon:'⤳', name:'Бронебойный сердечник',desc:'Снаряд пробивает +1 цель насквозь.', max:2 },
    { id:'splash', icon:'✸', name:'Осколочный заряд',    desc:'Попадание снаряда взрывается: 1 урон врагам рядом.', max:3 },
    { id:'homing', icon:'🎯', name:'Система наведения',   desc:'Снаряды слегка доворачивают на ближайшую цель.', max:3 },
    { id:'crates', icon:'📦', name:'Контракт снабжения',  desc:'Ящики снабжения появляются на 20% чаще.', max:3 },
    { id:'stim',   icon:'⚡', name:'Формула стима',       desc:'Действие стимпака +3 секунды.', max:3 },
    { id:'regen',  icon:'✚', name:'Авторемонт',          desc:'Каждые 18 секунд восстанавливает 1 прочность.', max:3 },
    { id:'over',   icon:'🎈', name:'Приманка оверлордов', desc:'Оверлорды (+50) прилетают на 30% чаще.', max:3 }
  ],
  fx: { particleCap: 240, coarseParticleMul: .7 },
  audio: { master: .5 }
};