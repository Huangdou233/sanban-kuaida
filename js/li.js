/* 李现 · 冰火双属性技能模块（独立文件，不改动既有角色数值） */
(function () {
  'use strict';
  const SBKD = (window.SBKD = window.SBKD || {});

  /* ---------- 招式帧数据 ---------- */
  const L_NEAR1 = {
    anim: 'l_near1', name: '露珠·霜起', startup: 9, active: 5, recovery: 16,
    damage: 48, hitstun: 22, blockstun: 11, hitstop: 7,
    knockback: 190, launch: -90, meterGain: 8,
    hitbox: { x: 12, y: -166, w: 126, h: 118 },
    lunge: { start: 6, duration: 8, speed: 320 },
    cancel: ['near'], cd: 150, cooldown: 150,
    sfxHit: 'hitHeavy', spark: 'ice'
  };
  const L_NEAR2 = {
    anim: 'l_near2', name: '风车·双打', startup: 8, active: 5, recovery: 17,
    damage: 52, hitstun: 24, blockstun: 12, hitstop: 8,
    knockback: 140, launch: -60, meterGain: 8,
    hitbox: { x: 12, y: -170, w: 134, h: 126 },
    lunge: { start: 5, duration: 9, speed: 360 },
    cancel: ['near'], cd: 150, cooldown: 150,
    sfxHit: 'hitHeavy', spark: 'wind'
  };
  const L_NEAR3 = {
    anim: 'l_near3', name: '冰轮·霜斩', startup: 10, active: 5, recovery: 17,
    damage: 56, hitstun: 26, blockstun: 13, hitstop: 8,
    knockback: 270, launch: -160, meterGain: 9,
    hitbox: { x: 12, y: -174, w: 140, h: 132 },
    lunge: { start: 7, duration: 8, speed: 380 },
    cancel: ['near'], cd: 150, cooldown: 150,
    sfxHit: 'hitSkill', spark: 'ice'
  };
  const L_NEAR4 = {
    anim: 'l_near4', name: '风车·炎踢', startup: 8, active: 5, recovery: 16,
    damage: 60, hitstun: 26, blockstun: 13, hitstop: 9,
    knockback: 150, launch: -70, meterGain: 9,
    hitbox: { x: 12, y: -176, w: 146, h: 138 },
    lunge: { start: 5, duration: 9, speed: 400 },
    cancel: ['near'], cd: 150, cooldown: 150,
    sfxHit: 'hitHeavy', spark: 'fire'
  };
  const L_NEAR5 = {
    anim: 'l_near5', name: '贴箭·风袭', startup: 9, active: 18, recovery: 18,
    damage: 18, finalDamage: 48, hitCount: 3, hitInterval: 5,
    hitstun: 14, finalHitstun: 30, blockstun: 6,
    hitstop: 3, finalHitstop: 9,
    knockback: 25, finalKnockback: 420, launch: 0, finalLaunch: -340,
    meterGain: 0, hitbox: { x: 14, y: -166, w: 132, h: 126 },
    lunge: { start: 8, duration: 18, speed: 250 },
    cancel: ['near'], cd: 150, cooldown: 150,
    sfxHit: 'hitLight', finalSfxHit: 'hitSkill', spark: 'wind'
  };
  const L_NEAR6 = {
    anim: 'l_near6', name: '爆燃·炎爆', startup: 13, active: 6, recovery: 25,
    damage: 105, hitstun: 36, blockstun: 18, hitstop: 12,
    knockback: 520, launch: -580, meterGain: 0,
    hitbox: { centered: true, x: -115, y: -184, w: 230, h: 172 },
    impactFrame: 13, cd: 150, cooldown: 150, cancel: [],
    sfxHit: 'hitSkill', spark: 'fire', swingSfx: 'fire'
  };

  const L_FAR = {
    anim: 'l_far', name: '冰锥', startup: 12, active: 3, recovery: 20,
    damage: 0, hitstun: 0, blockstun: 0, hitstop: 0, knockback: 0, launch: 0,
    meterGain: 5, cost: 0, hitbox: null, cancel: [],
    spawnFrame: 12, cd: 135, cooldown: 135, chargeFrame: 3, swingSfx: 'iceCast',
    projectile: {
      type: 'iceShard', name: '冰锥', speed: 860, y: -126, w: 92, h: 66, life: 110,
      damage: 86, hitstun: 30, blockstun: 14, hitstop: 9,
      knockback: 250, launch: -140, freeze: 56, meterGain: 0,
      sfxHit: 'iceHit', spark: 'ice', hitOnce: true
    }
  };

  const L_DOWN_FAR = {
    anim: 'l_downfar', name: '冰棱锁链', startup: 15, active: 3, recovery: 24,
    damage: 0, hitstun: 0, blockstun: 0, hitstop: 0, knockback: 0, launch: 0,
    meterGain: 5, cost: 0, hitbox: null, cancel: [],
    spawnFrame: 15, cd: 210, cooldown: 210, chargeFrame: 4, swingSfx: 'iceCast',
    projectile: {
      type: 'iceChain', name: '冰棱锁链', speed: 670, y: -66, w: 100, h: 92, life: 115,
      damage: 54, hitstun: 32, blockstun: 12, hitstop: 6,
      knockback: 90, launch: 0, freeze: 70, chain: true, meterGain: 0,
      sfxHit: 'iceHit', spark: 'ice', hitOnce: true
    }
  };

  const L_GUARD = {
    anim: 'l_guard', name: '冰壳', startup: 0, active: 32, recovery: 22,
    stateDur: 54, activeFrames: 32, cd: 240, cooldown: 240,
    freezeOnBlock: 34, damage: 0, hitstun: 0, blockstun: 0, hitstop: 0,
    knockback: 0, launch: 0, meterGain: 0, hitbox: null, cancel: []
  };

  const L_GUARD_BURST = {
    anim: 'l_burst', name: '冰壳反击', startup: 1, active: 1, recovery: 1,
    damage: 32, hitstun: 28, blockstun: 10, hitstop: 6,
    knockback: 330, launch: -260, freeze: 36,
    meterGain: 6, hitbox: null, cancel: [], sfxHit: 'iceHit', spark: 'ice', cost: 0
  };

  const L_SKILL_A = {
    anim: 'l_ultfire', name: '火加风', isUltimate: true, isLiUlt: true, ultKind: 'fire',
    cost: 100, startup: 0, active: 0, recovery: 0,
    damage: 0, hitstun: 0, blockstun: 0, hitstop: 0, knockback: 0, launch: 0,
    meterGain: 0, hitbox: null, cancel: [], sfxHit: 'hitSkill', spark: 'fire',
    duration: 5.4, audio: 'li/firewind.wav', audioVolume: 0.86,
    title: '火加风', subtitle: '李现 · 焚风',
    banner: '火 加 风',
    hits: [
      { time: 0.45, damage: 16 }, { time: 1.05, damage: 16 },
      { time: 1.65, damage: 16 }, { time: 2.25, damage: 16 },
      { time: 2.85, damage: 16 }, { time: 3.45, damage: 16 },
      { time: 4.05, damage: 16 }, { time: 4.65, damage: 16 }
    ],
    finalTime: 5.15, finalDamage: 130, finalHitstun: 42,
    finalKnockback: 620, finalLaunch: -620, finalHitstop: 12
  };

  const L_SKILL_B = {
    anim: 'l_ultwater', name: '水加雷', isUltimate: true, isLiUlt: true, ultKind: 'water',
    cost: 100, startup: 0, active: 0, recovery: 0,
    damage: 0, hitstun: 0, blockstun: 0, hitstop: 0, knockback: 0, launch: 0,
    meterGain: 0, hitbox: null, cancel: [], sfxHit: 'hitSkill', spark: 'electric',
    duration: 5.4, audio: 'li/waterthunder.wav', audioVolume: 0.86,
    title: '水加雷', subtitle: '李现 · 雷涛',
    banner: '水 加 雷',
    hits: [
      { time: 0.45, damage: 16 }, { time: 1.05, damage: 16 },
      { time: 1.65, damage: 16 }, { time: 2.25, damage: 16 },
      { time: 2.85, damage: 16 }, { time: 3.45, damage: 16 },
      { time: 4.05, damage: 16 }, { time: 4.65, damage: 16 }
    ],
    finalTime: 5.15, finalDamage: 130, finalHitstun: 42,
    finalKnockback: 620, finalLaunch: -620, finalHitstop: 12
  };

  SBKD.LI_MOVES = {
    light: Object.assign({}, SBKD.BASE_MOVES.light, { name: '冰拳', spark: 'ice' }),
    heavy: Object.assign({}, SBKD.BASE_MOVES.heavy, { name: '炎踢', spark: 'fire' }),
    airLight: Object.assign({}, SBKD.BASE_MOVES.airLight, { name: '霜空踢', spark: 'ice' }),
    airHeavy: Object.assign({}, SBKD.BASE_MOVES.airHeavy, { name: '炎空坠', spark: 'fire' }),
    near1: L_NEAR1, near2: L_NEAR2, near3: L_NEAR3,
    near4: L_NEAR4, near5: L_NEAR5, near6: L_NEAR6,
    far: L_FAR, downFar: L_DOWN_FAR,
    guardSkill: L_GUARD, guardBurst: L_GUARD_BURST,
    skill: L_SKILL_A, skillAlt: L_SKILL_B
  };

  SBKD.LI_CHAR = {
    id: 'lixian', name: '李现', title: '三班 · 风火冰雷', role: '双属性连击',
    special: '火加风 / 水加雷', quote: '冰火风雷，一起上。',
    maxHp: 1000, speed: 312, jump: 940, weight: 1.0,
    damageScale: 1.0, scale: 1.0, width: 1.0,
    stats: { power: 4, speed: 4, technique: 5 },
    ai: { range: 110, zoner: false, preferDash: 0.2 },
    colors: {
      skin: '#f7d4b6', skinShade: '#d8a07d',
      hair: '#191b2c', hairDark: '#0d0e19', hairLight: '#4b5178',
      jacket: '#182238', jacketDark: '#101729', trim: '#8de9ff',
      pants: '#252b46', shoes: '#f2f5ff', sole: '#7fe6ff',
      accent: '#7ee8ff', accent2: '#ff7d4d',
      aura: '#8de9ff', aura2: '#ff8a4c', outline: '#121022',
      eye: '#24335c',
      ice: '#9df0ff', iceDark: '#3f9ed8', iceLight: '#e8fbff',
      fire: '#ff7a3c', fireDark: '#d6381f', fireLight: '#ffe082',
      thunder: '#b9a3ff', thunderDark: '#6f5cf0', water: '#4fc4ff',
      scarf: '#8de9ff', scarfDark: '#3f9ed8'
    },
    moves: SBKD.LI_MOVES
  };
  SBKD.CHARACTERS.lixian = SBKD.LI_CHAR;
})();
