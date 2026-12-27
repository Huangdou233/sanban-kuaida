(function () {
  'use strict';

  const SBKD = (window.SBKD = window.SBKD || {});

  SBKD.WIDTH = 1280;
  SBKD.HEIGHT = 720;
  SBKD.GROUND_Y = 600;
  SBKD.BOUNDS = { left: 64, right: 1216 };
  SBKD.ROUND_TIME = 60;
  SBKD.ROUNDS_TO_WIN = 2;

  const BASE_MOVES = {
    light: {
      anim: 'light', name: '轻拳', startup: 4, active: 3, recovery: 9,
      damage: 34, hitstun: 16, blockstun: 9, hitstop: 4,
      knockback: 150, launch: 0, meterGain: 5,
      hitbox: { x: 20, y: -142, w: 86, h: 48 },
      cancel: ['heavy', 'skill'], sfxHit: 'hitLight', spark: 'small'
    },
    heavy: {
      anim: 'heavy', name: '重击', startup: 9, active: 4, recovery: 19,
      damage: 76, hitstun: 26, blockstun: 12, hitstop: 7,
      knockback: 360, launch: -520, meterGain: 9,
      hitbox: { x: 16, y: -168, w: 94, h: 86 },
      cancel: ['skill'], sfxHit: 'hitHeavy', spark: 'big', swingSfx: 'swingHeavy'
    },
    airLight: {
      anim: 'airLight', name: '空中踢', startup: 5, active: 5, recovery: 10,
      damage: 38, hitstun: 18, blockstun: 9, hitstop: 4,
      knockback: 210, launch: -60, meterGain: 5, air: true,
      hitbox: { x: 16, y: -130, w: 92, h: 72 },
      cancel: [], sfxHit: 'hitLight', spark: 'small'
    },
    airHeavy: {
      anim: 'airHeavy', name: '坠击', startup: 8, active: 6, recovery: 14,
      damage: 70, hitstun: 24, blockstun: 12, hitstop: 6,
      knockback: 340, launch: -360, meterGain: 9, air: true,
      hitbox: { x: 14, y: -122, w: 98, h: 88 },
      cancel: [], sfxHit: 'hitHeavy', spark: 'big', swingSfx: 'swingHeavy'
    }
  };

  const LIN_SKILL = {
    anim: 'skill', name: '炎拳', startup: 11, active: 6, recovery: 26,
    damage: 142, hitstun: 34, blockstun: 16, hitstop: 10,
    knockback: 560, launch: -540, meterGain: 0, cost: 40,
    hitbox: { x: 14, y: -168, w: 134, h: 98 },
    lunge: { start: 9, duration: 10, speed: 700 },
    cancel: [], sfxHit: 'hitSkill', spark: 'fire', swingSfx: 'charge', chargeFrame: 3
  };

  const SU_SKILL = {
    anim: 'skill', name: '雷矢', startup: 14, active: 3, recovery: 24,
    damage: 0, hitstun: 0, blockstun: 0, hitstop: 0,
    knockback: 0, launch: 0, meterGain: 0, cost: 40,
    hitbox: null, cancel: [], spawnFrame: 14, chargeFrame: 2, swingSfx: 'charge',
    projectile: {
      type: 'bolt', speed: 930, y: -124, w: 100, h: 40, life: 102,
      damage: 130, hitstun: 28, blockstun: 14, hitstop: 8,
      knockback: 460, launch: -300, spark: 'electric', sfxHit: 'hitSkill'
    }
  };

  const SHI_SKILL = {
    anim: 'skill', name: '震地', startup: 18, active: 7, recovery: 28,
    damage: 138, hitstun: 34, blockstun: 18, hitstop: 12,
    knockback: 480, launch: -620, meterGain: 0, cost: 40,
    hitbox: { centered: true, x: -142, y: -104, w: 284, h: 118 },
    impactFrame: 18, chargeFrame: 4, cancel: [], sfxHit: 'hitSkill', spark: 'quake', swingSfx: 'charge'
  };

  const XIA_SKILL = {
    anim: 'skill', name: '星闪', startup: 7, active: 26, recovery: 24,
    damage: 24, finalDamage: 58, hitCount: 5, hitInterval: 5,
    hitstun: 14, finalHitstun: 30, blockstun: 7,
    hitstop: 3, finalHitstop: 10,
    knockback: 35, finalKnockback: 490,
    launch: 0, finalLaunch: -500, meterGain: 0, cost: 40,
    hitbox: { x: 18, y: -144, w: 108, h: 78 },
    lunge: { start: 7, duration: 26, speed: 118 },
    chargeFrame: 2, cancel: [], sfxHit: 'hitLight', finalSfxHit: 'hitSkill', spark: 'star'
  };

  /* ------------------------- win飞 · 专属招式 ------------------------- */

  const WIN_LIGHT = Object.assign({}, BASE_MOVES.light, {
    name: '右拍', spark: 'lotion', cancel: ['heavy', 'skill', 'near']
  });

  const WIN_HEAVY = Object.assign({}, BASE_MOVES.heavy, {
    name: '大宝上挑', spark: 'lotion', cancel: ['skill']
  });

  const WIN_AIR_LIGHT = Object.assign({}, BASE_MOVES.airLight, {
    name: '空中拍', spark: 'lotion'
  });

  const WIN_AIR_HEAVY = Object.assign({}, BASE_MOVES.airHeavy, {
    name: '大宝砸', spark: 'lotion', damage: 74,
    hitbox: { x: 14, y: -122, w: 104, h: 96 }
  });

  const WIN_NEAR1 = {
    anim: 'near1', name: '大宝破开', startup: 13, active: 6, recovery: 20,
    damage: 54, hitstun: 22, blockstun: 12, hitstop: 8,
    knockback: 230, launch: -120, meterGain: 8,
    hitbox: { x: 12, y: -170, w: 122, h: 120 },
    cancel: ['near'], cd: 150, cooldown: 150,
    lunge: { start: 8, duration: 7, speed: 340 },
    sfxHit: 'hitHeavy', spark: 'lotion'
  };

  const WIN_NEAR2 = {
    anim: 'near2', name: '转击', startup: 9, active: 18, recovery: 20,
    damage: 20, finalDamage: 50, hitCount: 3, hitInterval: 6,
    hitstun: 14, finalHitstun: 32, blockstun: 6,
    hitstop: 3, finalHitstop: 10,
    knockback: 20, finalKnockback: 460, launch: 0, finalLaunch: -540,
    meterGain: 0, hitbox: { centered: true, x: -96, y: -164, w: 192, h: 146 },
    lunge: { start: 9, duration: 18, speed: 270 },
    cancel: [], sfxHit: 'hitLight', finalSfxHit: 'hitSkill', spark: 'lotion'
  };

  const WIN_FAR = {
    anim: 'far', name: '大宝回旋', startup: 12, active: 3, recovery: 19,
    damage: 0, hitstun: 0, blockstun: 0, hitstop: 0, knockback: 0, launch: 0,
    meterGain: 0, cost: 0, hitbox: null, cancel: [],
    spawnFrame: 12, cd: 180, cooldown: 180, chargeFrame: 3, swingSfx: 'swingHeavy',
    projectile: {
      type: 'bottle', name: '大宝回旋', speed: 780, range: 520, y: -128, w: 72, h: 86, life: 160,
      damage: 62, hitstun: 22, blockstun: 10, hitstop: 7, knockback: 260, launch: -200,
      meterGain: 0, sfxHit: 'hitHeavy', spark: 'lotion', hitOnce: true,
      scent: {
        type: 'scent', name: '神秘气味', speed: 410, y: -46, w: 150, h: 78, life: 58,
        damage: 24, hitstun: 16, blockstun: 6, hitstop: 4, knockback: 140, launch: -70,
        meterGain: 0, sfxHit: 'hitLight', spark: 'scent'
      }
    }
  };

  const WIN_GUARD = {
    anim: 'guardSkill', name: '神秘气体', startup: 0, active: 30, recovery: 24,
    stateDur: 54, activeFrames: 30, cd: 270, cooldown: 270,
    damage: 0, hitstun: 0, blockstun: 0, hitstop: 0, knockback: 0, launch: 0,
    meterGain: 0, hitbox: null, cancel: []
  };

  const WIN_GAS_BURST = {
    anim: 'burst', name: '神秘气体', startup: 1, active: 1, recovery: 1,
    damage: 28, hitstun: 28, blockstun: 10, hitstop: 6, knockback: 360, launch: -320,
    meterGain: 6, hitbox: null, cancel: [], sfxHit: 'hitLight', spark: 'gas', cost: 0
  };

  const WIN_ULT = {
    anim: 'sing', name: '海屿你', isUltimate: true, cost: 100,
    startup: 0, active: 0, recovery: 0,
    damage: 0, hitstun: 0, blockstun: 0, hitstop: 0, knockback: 0, launch: 0,
    meterGain: 0, hitbox: null, cancel: [], sfxHit: 'hitSkill', spark: 'ultfinal',
    duration: 13.05,
    audio: 'audio/haiyuni.wav',
    audioVolume: 0.82,
    lyrics: [
      { text: '这回忆的漩涡', start: 1.35, end: 3.65, y: 238 },
      { text: '快要把我吞没', start: 3.85, end: 5.95, y: 344 },
      { text: '求你别离开我', start: 6.55, end: 10.15, y: 432 }
    ],
    hits: [
      { time: 1.55, damage: 14 }, { time: 2.95, damage: 14 }, { time: 4.25, damage: 14 },
      { time: 5.55, damage: 14 }, { time: 6.85, damage: 14 }, { time: 8.15, damage: 14 },
      { time: 9.45, damage: 14 }, { time: 10.75, damage: 14 }, { time: 11.95, damage: 14 }
    ],
    finalTime: 12.92, finalDamage: 124, finalHitstun: 40,
    finalKnockback: 560, finalLaunch: -560, finalHitstop: 10
  };

  SBKD.BASE_MOVES = BASE_MOVES;

  SBKD.CHARACTERS = {
    lin: {
      id: 'lin', name: '林焰', title: '三班 · 体委', role: '近战爆发', special: '炎拳',
      quote: '热身结束，开打！', maxHp: 1000, speed: 318, jump: 940, weight: 1.0,
      damageScale: 1.02, scale: 1.0, width: 1.0,
      stats: { power: 4, speed: 3, technique: 3 },
      ai: { range: 108, zoner: false, preferDash: 0.25 },
      colors: {
        skin: '#ffd1aa', skinShade: '#e9a47e', hair: '#ff6b2c', hairDark: '#b83218',
        hairLight: '#ffba52', jacket: '#222b55', jacketDark: '#151c3b', trim: '#ff8a3d',
        pants: '#2f3556', shoes: '#fff4e3', sole: '#ff7a2e', accent: '#ff8a3d',
        accent2: '#ffd166', aura: '#ff7a2e', aura2: '#ffe08a', outline: '#171229',
        eye: '#3f1d13', scarf: '#e63946', scarfDark: '#b3202c'
      },
      moves: Object.assign({}, BASE_MOVES, { skill: LIN_SKILL })
    },
    su: {
      id: 'su', name: '苏岚', title: '三班 · 学霸', role: '远程控场', special: '雷矢',
      quote: '这题，超纲了。', maxHp: 970, speed: 304, jump: 925, weight: 0.95,
      damageScale: 0.98, scale: 0.985, width: 0.95,
      stats: { power: 3, speed: 3, technique: 5 },
      ai: { range: 330, zoner: true, preferDash: 0.12 },
      colors: {
        skin: '#ffe0c2', skinShade: '#eeb18e', hair: '#7a86ff', hairDark: '#464fb8',
        hairLight: '#c2ceff', jacket: '#3c2b63', jacketDark: '#281c47', trim: '#6fe9ff',
        pants: '#24233f', shoes: '#e9f4ff', sole: '#6fe9ff', accent: '#6fe9ff',
        accent2: '#b8a5ff', aura: '#6fe9ff', aura2: '#b3a1ff', outline: '#141026',
        eye: '#2b2d6b', scarf: '#6fe9ff', scarfDark: '#3a9dba', glasses: '#d7f7ff'
      },
      moves: Object.assign({}, BASE_MOVES, { skill: SU_SKILL })
    },
    shi: {
      id: 'shi', name: '石磊', title: '三班 · 劳动委员', role: '重装强攻', special: '震地',
      quote: '站稳了，别摔。', maxHp: 1080, speed: 258, jump: 870, weight: 1.18,
      damageScale: 1.1, scale: 1.06, width: 1.12,
      stats: { power: 5, speed: 2, technique: 2 },
      ai: { range: 106, zoner: false, preferDash: 0.1 },
      colors: {
        skin: '#e8b587', skinShade: '#c98b60', hair: '#3a2b22', hairDark: '#231912',
        hairLight: '#5b4434', jacket: '#4e6b3e', jacketDark: '#33492b', trim: '#f4c14e',
        pants: '#2f3140', shoes: '#d3a05a', sole: '#f4c14e', accent: '#f4c14e',
        accent2: '#ffdf8a', aura: '#ffd166', aura2: '#ff9c3f', outline: '#17121a',
        eye: '#3a2315', scarf: '#f4c14e', scarfDark: '#b78520'
      },
      moves: Object.assign({}, BASE_MOVES, { skill: SHI_SKILL })
    },
    xia: {
      id: 'xia', name: '夏星', title: '三班 · 转校生', role: '高速连击', special: '星闪',
      quote: '你眨眼的功夫，结束了。', maxHp: 950, speed: 352, jump: 985, weight: 0.9,
      damageScale: 0.93, scale: 0.975, width: 0.94,
      stats: { power: 3, speed: 5, technique: 4 },
      ai: { range: 104, zoner: false, preferDash: 0.32 },
      colors: {
        skin: '#ffe3cc', skinShade: '#efb397', hair: '#c8d7ff', hairDark: '#7e91c7',
        hairLight: '#ffffff', jacket: '#1d8f93', jacketDark: '#116367', trim: '#ffe45e',
        pants: '#2c2a49', shoes: '#f7f2ff', sole: '#ff8fd8', accent: '#ffe45e',
        accent2: '#ff8fd8', aura: '#79f7ff', aura2: '#ff8fd8', outline: '#131026',
        eye: '#2560a8', scarf: '#ff8fd8', scarfDark: '#b84b96'
      },
      moves: Object.assign({}, BASE_MOVES, { skill: XIA_SKILL })
    },
    winfei: {
      id: 'winfei', name: 'win飞', title: '三班 · 主唱', role: '音波主唱', special: '海屿你',
      quote: '这首歌，唱给你听！', maxHp: 1000, speed: 298, jump: 930, weight: 1.0,
      damageScale: 1.0, scale: 1.0, width: 1.0,
      stats: { power: 4, speed: 3, technique: 4 },
      ai: { range: 108, zoner: false, preferDash: 0.16 },
      colors: {
        skin: '#eeb98d', skinShade: '#c98f66', hair: '#20212f', hairDark: '#0e0f1a',
        hairLight: '#4d506d', jacket: '#f4f1ea', jacketDark: '#c8c5d1', trim: '#c9c7d5',
        pants: '#1f2844', shoes: '#f4eddc', sole: '#c9b896', accent: '#ffd23f',
        accent2: '#ff5b8a', aura: '#ffd95e', aura2: '#ff86b7', outline: '#151226',
        eye: '#3b2416', scarf: '#2f9bd8', scarfDark: '#1d6f9f',
        logoYellow: '#f7c600', logoBlue: '#2b9bd8', logoPink: '#f23e7d',
        scent: '#8df5dd', scentDark: '#3db8b0', gas: '#9ff7e6', gasDark: '#4cc9c0',
        note: '#ffe27a', stripe: '#eef2ff'
      },
      moves: Object.assign({}, BASE_MOVES, {
        light: WIN_LIGHT,
        heavy: WIN_HEAVY,
        airLight: WIN_AIR_LIGHT,
        airHeavy: WIN_AIR_HEAVY,
        skill: WIN_ULT,
        near1: WIN_NEAR1,
        near2: WIN_NEAR2,
        far: WIN_FAR,
        guardSkill: WIN_GUARD,
        gasBurst: WIN_GAS_BURST
      })
    }
  };

  SBKD.CHARACTER_IDS = ['lin', 'su', 'shi', 'xia', 'winfei', 'lixian'];

  SBKD.DIFFICULTIES = {
    easy: {
      label: '简单', hint: '适合第一次上手',
      thinkDelay: 22, block: 0.22, aggression: 0.46, combo: 0.18,
      skill: 0.28, dash: 0.18, antiAir: 0.12, punish: 0.15
    },
    normal: {
      label: '普通', hint: '会防御，也会连招',
      thinkDelay: 11, block: 0.56, aggression: 0.68, combo: 0.62,
      skill: 0.55, dash: 0.35, antiAir: 0.4, punish: 0.4
    },
    hard: {
      label: '困难', hint: '反应快，抓住破绽就反打',
      thinkDelay: 5, block: 0.84, aggression: 0.86, combo: 0.92,
      skill: 0.8, dash: 0.55, antiAir: 0.72, punish: 0.78
    }
  };

  SBKD.CONTROLS = {
    p1: {
      left: 'KeyA', right: 'KeyD', jump: 'KeyW', guard: 'KeyS', light: 'KeyF', heavy: 'KeyG',
      near: 'KeyR', far: 'KeyE', guardSkill: 'KeyQ', skill: 'KeyH', dash: 'KeyT'
    },
    p2: {
      left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', guard: 'ArrowDown', light: 'KeyJ', heavy: 'KeyK',
      near: 'KeyU', far: 'KeyO', guardSkill: 'KeyP', skill: 'KeyL', dash: 'KeyI'
    }
  };

  SBKD.STAT_LABELS = { power: '力量', speed: '速度', technique: '技巧' };
})();
