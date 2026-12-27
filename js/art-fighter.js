(function () {
  'use strict';

  const SBKD = (window.SBKD = window.SBKD || {});
  const Art = (SBKD.Art = SBKD.Art || {});
  const TAU = Math.PI * 2;
  const OUTLINE = 4;

  const clamp01 = function (x) { return Math.max(0, Math.min(1, x)); };
  const smooth = function (x) { x = clamp01(x); return x * x * (3 - 2 * x); };
  const easeOutCubic = function (x) { x = clamp01(x); return 1 - Math.pow(1 - x, 3); };
  const hexA = Art.hexA || function (h, a) { return 'rgba(255,255,255,' + a + ')'; };

  function makePose(base, overrides) {
    return Object.assign({}, base, overrides);
  }

  function lerpPose(a, b, t) {
    const out = {};
    for (const k in a) {
      const av = a[k];
      const bv = b[k];
      if (typeof av === 'number' && typeof bv === 'number') {
        out[k] = av + (bv - av) * t;
      } else if (Array.isArray(av) && Array.isArray(bv)) {
        out[k] = [av[0] + (bv[0] - av[0]) * t, av[1] + (bv[1] - av[1]) * t];
      } else {
        out[k] = t < 0.5 ? av : bv;
      }
    }
    return out;
  }

  function phasePose(idle, coil, strike, frame, startup, active, recovery) {
    if (frame < startup) {
      const s = frame / Math.max(1, startup);
      if (s < 0.46) return lerpPose(idle, coil, easeOutCubic(s / 0.46));
      return lerpPose(coil, strike, easeOutCubic((s - 0.46) / 0.54));
    }
    if (frame < startup + active) return strike;
    const r = (frame - startup - active) / Math.max(1, recovery * 0.72);
    if (r >= 1) return idle;
    return lerpPose(strike, idle, smooth(r));
  }

  /* ------------------------------------------------------------------ */
  /*  POSES                                                              */
  /* ------------------------------------------------------------------ */

  function idlePose(f, t) {
    const c = f.char;
    const id = c.id;
    const speed = id === 'xia' ? 1.35 : id === 'shi' ? 0.78 : id === 'winfei' ? 1.12 : id === 'lixian' ? 1.05 : 1;
    const bob = Math.sin(t * 3.1 * speed + (id === 'xia' ? 0.7 : id === 'shi' ? 1.6 : 0)) * (id === 'xia' ? 2.2 : 1.8);
    const wide = id === 'shi' ? 1.14 : id === 'xia' ? 0.94 : id === 'su' ? 0.96 : 1;
    const low = id === 'su' ? -4 : 0;
    const happy = id === 'winfei' || id === 'lixian';
    return {
      bob: bob,
      hipX: 0,
      headX: id === 'su' ? 0 : 1,
      headY: 0,
      armFE: [36 * wide + 1 - bob * 0.4, -104 + bob + low],
      armFH: [33 * wide + 1 - bob * 0.8, -129 + bob + low],
      armBE: [-35 * wide - bob * 0.3, -101 + bob + low],
      armBH: [-24 * wide - bob * 0.5, -125 + bob + low],
      legFK: [14 * wide, -34],
      legFF: [25 * wide, 0],
      legBK: [-14 * wide, -34],
      legBF: [-26 * wide, 0],
      eye: happy ? 'happy' : 'normal',
      mouth: happy ? 'grin' : 'smile'
    };
  }

  function runPose(f, t) {
    const c = f.char;
    const id = c.id;
    const w = c.width;
    const rate = id === 'xia' ? 13 : id === 'shi' ? 8.5 : 11;
    const ph = t * rate + (id === 'xia' ? 1.1 : 0);
    const stride = Math.sin(ph);
    const bob = Math.abs(Math.cos(ph)) * 2.2 - 0.8;
    return {
      bob: bob,
      hipX: 3,
      headX: 3,
      headY: 0,
      armFE: [30 * w - stride * 11, -103 + bob],
      armFH: [30 * w - stride * 26, -109 - Math.abs(stride) * 5 + bob],
      armBE: [-28 * w + stride * 11, -101 + bob],
      armBH: [-26 * w + stride * 24, -107 - Math.abs(stride) * 5 + bob],
      legFK: [14 * w + stride * 10, -35],
      legFF: [24 * w + stride * 24, -Math.max(0, stride) * 12],
      legBK: [-14 * w - stride * 10, -35],
      legBF: [-24 * w - stride * 22, -Math.max(0, -stride) * 12],
      eye: 'focus',
      mouth: 'flat'
    };
  }

  function jumpPose(f, t) {
    const w = f.char.width;
    const rising = (f.vy || 0) < 0;
    if (rising) {
      return {
        bob: -2, hipX: 0, headX: 0, headY: -1,
        armFE: [34 * w, -127], armFH: [30 * w, -151],
        armBE: [-34 * w, -125], armBH: [-30 * w, -149],
        legFK: [20 * w, -56], legFF: [18 * w, -34],
        legBK: [-17 * w, -54], legBF: [-16 * w, -30],
        eye: 'focus', mouth: 'flat'
      };
    }
    return {
      bob: -1, hipX: 0, headX: 0, headY: 0,
      armFE: [40 * w, -116], armFH: [47 * w, -135],
      armBE: [-40 * w, -115], armBH: [-47 * w, -134],
      legFK: [15 * w, -38], legFF: [22 * w, -10],
      legBK: [-15 * w, -40], legBF: [-21 * w, -13],
      eye: 'focus', mouth: 'flat'
    };
  }

  function guardPose(f, t) {
    const w = f.char.width;
    return {
      bob: 7, hipX: -2, headX: 0, headY: 1,
      armFE: [20 * w, -108], armFH: [38 * w, -136],
      armBE: [-4 * w, -106], armBH: [24 * w, -122],
      legFK: [20 * w, -34], legFF: [30 * w, 0],
      legBK: [-18 * w, -34], legBF: [-30 * w, 0],
      eye: 'focus', mouth: 'flat'
    };
  }

  function hitPose(f, t) {
    const w = f.char.width;
    const dur = Math.max(1, f.stateDur || 18);
    const k = 1 - clamp01((f.stateFrame || 0) / dur);
    const intensity = clamp01(0.35 + k * 0.75);
    const jitter = (f.stateFrame || 0) < 3 ? Math.sin((f.stateFrame || 0) * 4.2) * 2.5 : 0;
    return {
      bob: -2, hipX: -4 * intensity, headX: -8 * intensity + jitter, headY: -2 * intensity,
      armFE: [24 * w, -124], armFH: [34 * w, -151 - intensity * 4],
      armBE: [-32 * w, -118], armBH: [-44 * w, -142],
      legFK: [18 * w, -36], legFF: [32 * w + 8 * intensity, 0],
      legBK: [-18 * w, -34], legBF: [-30 * w - 6 * intensity, 0],
      eye: 'hurt', mouth: 'open'
    };
  }

  function dashPose(f, t) {
    const w = f.char.width;
    return {
      bob: 4, hipX: 6, headX: 6, headY: 0,
      armFE: [10 * w, -106], armFH: [-6 * w, -114],
      armBE: [-28 * w, -100], armBH: [-47 * w, -108],
      legFK: [22 * w, -38], legFF: [32 * w, -20],
      legBK: [-18 * w, -34], legBF: [-30 * w, -10],
      eye: 'focus', mouth: 'flat'
    };
  }

  function koPose(f, t) {
    const w = f.char.width;
    return {
      bob: 0, hipX: 0, headX: -2, headY: 0,
      armFE: [30 * w, -98], armFH: [48 * w, -84],
      armBE: [-26 * w, -100], armBH: [-45 * w, -88],
      legFK: [20 * w, -34], legFF: [34 * w, 0],
      legBK: [-14 * w, -32], legBF: [-30 * w, 0],
      eye: 'ko', mouth: 'open'
    };
  }

  function singPose(f, t) {
    const w = f.char.width;
    const bob = Math.sin(t * 4.2) * 2.2;
    const sway = Math.sin(t * 2.1) * 2.2;
    const lift = Math.sin(t * 2.1 + 1.2) * 5;
    return {
      bob: bob,
      hipX: sway * 0.5,
      headX: 2 + sway * 0.5,
      headY: -1 + Math.sin(t * 4.2 + 1) * 1,
      armFE: [44 * w, -121 + bob],
      armFH: [30 * w, -146 + bob],
      armBE: [-33 * w, -114 + bob],
      armBH: [-48 * w - sway * 0.6, -140 + bob + lift],
      legFK: [15 * w, -34],
      legFF: [26 * w, 0],
      legBK: [-15 * w, -34],
      legBF: [-27 * w, 0],
      eye: 'happy',
      mouth: 'shout'
    };
  }

  function attackPose(f, t) {
    const c = f.char;
    const id = c.id;
    const w = c.width;
    const m = f.move || c.moves.light;
    const frame = f.stateFrame || 0;
    const idle = idlePose(f, t);

    if (id === 'lixian' && /^l_near/.test(m.anim)) {
      const kind = m.anim.slice(-1);
      const ice = kind === '1' || kind === '3';
      const burst = kind === '6';
      const coil = makePose(idle, {
        bob: -4, hipX: -3, headX: -2, headY: -2,
        armFE: [26 * w, -138], armFH: [10 * w, -166],
        armBE: [-28 * w, -134], armBH: [-12 * w, -162],
        legFK: [16 * w, -36], legFF: [24 * w, 0],
        legBK: [-18 * w, -36], legBF: [-30 * w, 0],
        eye: 'focus', mouth: 'flat'
      });
      const strike = makePose(idle, {
        bob: burst ? -8 : 8, hipX: burst ? 2 : 9, headX: burst ? 0 : 5, headY: burst ? -3 : 2,
        armFE: [burst ? 30 * w : 54 * w, burst ? -168 : -118],
        armFH: [burst ? 18 * w : 96 * w, burst ? -194 : -126],
        armBE: [burst ? -30 * w : -16 * w, burst ? -166 : -112],
        armBH: [burst ? -18 * w : 16 * w, burst ? -192 : -128],
        legFK: [22 * w, -34], legFF: [42 * w, 0],
        legBK: [-20 * w, -34], legBF: [-36 * w, 0],
        eye: 'angry', mouth: 'shout'
      });
      return phasePose(idle, coil, strike, frame, m.startup, m.active, m.recovery);
    }

    if (id === 'lixian' && (m.anim === 'l_far' || m.anim === 'l_downfar')) {
      const low = m.anim === 'l_downfar';
      const coil = makePose(idle, {
        bob: low ? 8 : 1, hipX: -4, headX: -2, headY: low ? 2 : 0,
        armFE: [20 * w, low ? -88 : -122], armFH: [4 * w, low ? -72 : -144],
        armBE: [-28 * w, -108], armBH: [-12 * w, -130],
        legFK: [16 * w, -35], legFF: [26 * w, 0],
        legBK: [-18 * w, -34], legBF: [-30 * w, 0],
        eye: 'focus', mouth: 'flat'
      });
      const strike = makePose(idle, {
        bob: low ? 12 : 0, hipX: 8, headX: 4, headY: low ? 3 : 0,
        armFE: [58 * w, low ? -78 : -122], armFH: [90 * w, low ? -62 : -124],
        armBE: [-24 * w, -108], armBH: [-10 * w, -128],
        legFK: [18 * w, -35], legFF: [36 * w, 0],
        legBK: [-18 * w, -34], legBF: [-34 * w, 0],
        eye: 'angry', mouth: 'shout'
      });
      return phasePose(idle, coil, strike, frame, m.startup, m.active, m.recovery);
    }

    if (id === 'winfei' && m.anim === 'near1') {
      const coil = makePose(idle, {
        bob: -5, hipX: -2, headX: -1, headY: -2,
        armFE: [28 * w, -138], armFH: [14 * w, -170],
        armBE: [-26 * w, -136], armBH: [-10 * w, -164],
        legFK: [16 * w, -36], legFF: [26 * w, 0],
        legBK: [-18 * w, -36], legBF: [-30 * w, 0],
        eye: 'focus', mouth: 'flat'
      });
      const strike = makePose(idle, {
        bob: 10, hipX: 6, headX: 2, headY: 3,
        armFE: [34 * w, -92], armFH: [42 * w, -26],
        armBE: [-12 * w, -92], armBH: [22 * w, -38],
        legFK: [24 * w, -32], legFF: [40 * w, 0],
        legBK: [-24 * w, -32], legBF: [-38 * w, 0],
        eye: 'angry', mouth: 'shout'
      });
      return phasePose(idle, coil, strike, frame, m.startup, m.active, m.recovery);
    }

    if (id === 'winfei' && m.anim === 'near2') {
      const windup = makePose(idle, {
        bob: 4, hipX: -2, headX: 0, headY: 1,
        armFE: [26 * w, -112], armFH: [10 * w, -128],
        armBE: [-26 * w, -110], armBH: [-12 * w, -126],
        legFK: [16 * w, -35], legFF: [25 * w, 0],
        legBK: [-16 * w, -34], legBF: [-28 * w, 0],
        eye: 'focus', mouth: 'flat'
      });
      const spin = makePose(idle, {
        bob: 0, hipX: 4, headX: 2, headY: 0,
        armFE: [42 * w, -124], armFH: [72 * w, -121],
        armBE: [-42 * w, -122], armBH: [-70 * w, -118],
        legFK: [16 * w, -34], legFF: [30 * w, 0],
        legBK: [-16 * w, -34], legBF: [-32 * w, 0],
        eye: 'focus', mouth: 'shout'
      });
      if (frame < m.startup) return lerpPose(idle, windup, smooth(frame / Math.max(1, m.startup)));
      if (frame < m.startup + m.active) return spin;
      const r = clamp01((frame - m.startup - m.active) / Math.max(1, m.recovery * 0.72));
      return lerpPose(spin, idle, smooth(r));
    }

    if (id === 'winfei' && m.anim === 'far') {
      const coil = makePose(idle, {
        bob: 2, hipX: -4, headX: -2, headY: 0,
        armFE: [24 * w, -114], armFH: [0, -138],
        armBE: [-28 * w, -104], armBH: [-10 * w, -124],
        legFK: [14 * w, -35], legFF: [26 * w, 0],
        legBK: [-16 * w, -34], legBF: [-32 * w, 0],
        eye: 'focus', mouth: 'flat'
      });
      const strike = makePose(idle, {
        bob: 0, hipX: 7, headX: 4, headY: 0,
        armFE: [58 * w, -122], armFH: [86 * w, -124],
        armBE: [-26 * w, -108], armBH: [-10 * w, -128],
        legFK: [16 * w, -35], legFF: [36 * w, 0],
        legBK: [-16 * w, -34], legBF: [-34 * w, 0],
        eye: 'angry', mouth: 'shout'
      });
      return phasePose(idle, coil, strike, frame, m.startup, m.active, m.recovery);
    }

    if (m.anim === 'light') {
      const coil = makePose(idle, {
        armFE: [30 * w, -108], armFH: [26 * w, -132], hipX: -1, headX: 0
      });
      const strike = makePose(idle, {
        bob: 0, hipX: 8, headX: 4, headY: 0,
        armFE: [50 * w, -116], armFH: [84 * w, -122],
        armBE: [-26 * w, -104], armBH: [-8 * w, -124],
        legFK: [16 * w, -35], legFF: [36 * w, 0],
        legBK: [-16 * w, -34], legBF: [-34 * w, 0],
        eye: 'angry', mouth: 'shout'
      });
      return phasePose(idle, coil, strike, frame, m.startup, m.active, m.recovery);
    }

    if (m.anim === 'heavy') {
      const coil = makePose(idle, {
        bob: 6, hipX: -2, headX: -1, headY: 1,
        armFE: [22 * w, -96], armFH: [8 * w, -88],
        armBE: [-34 * w, -104], armBH: [-22 * w, -126],
        legFK: [16 * w, -35], legFF: [25 * w, 0],
        legBK: [-16 * w, -34], legBF: [-27 * w, 0],
        eye: 'focus', mouth: 'flat'
      });
      const strike = makePose(idle, {
        bob: -5, hipX: 8, headX: 3, headY: -2,
        armFE: [48 * w, -130], armFH: [64 * w, -174],
        armBE: [-28 * w, -110], armBH: [-10 * w, -126],
        legFK: [16 * w, -35], legFF: [34 * w, 0],
        legBK: [-16 * w, -34], legBF: [-32 * w, 0],
        eye: 'angry', mouth: 'shout'
      });
      return phasePose(idle, coil, strike, frame, m.startup, m.active, m.recovery);
    }

    if (m.anim === 'airLight') {
      const air = jumpPose(f, t);
      const coil = makePose(air, {
        bob: -2, hipX: 0,
        armFE: [30 * w, -116], armFH: [14 * w, -140],
        armBE: [-30 * w, -120], armBH: [-42 * w, -108],
        legFK: [26 * w, -56], legFF: [22 * w, -36],
        legBK: [-16 * w, -48], legBF: [-18 * w, -30],
        eye: 'focus', mouth: 'flat'
      });
      const strike = makePose(air, {
        bob: 0, hipX: 6, headX: 4, headY: 0,
        armFE: [24 * w, -112], armFH: [10 * w, -140],
        armBE: [-30 * w, -116], armBH: [-44 * w, -106],
        legFK: [42 * w, -74], legFF: [86 * w, -72],
        legBK: [-16 * w, -42], legBF: [-30 * w, -26],
        eye: 'angry', mouth: 'shout'
      });
      return phasePose(air, coil, strike, frame, m.startup, m.active, m.recovery);
    }

    if (m.anim === 'airHeavy') {
      const air = jumpPose(f, t);
      const coil = makePose(air, {
        bob: -4, hipX: 0,
        armFE: [30 * w, -128], armFH: [22 * w, -152],
        armBE: [-30 * w, -126], armBH: [-22 * w, -150],
        legFK: [24 * w, -62], legFF: [20 * w, -44],
        legBK: [-18 * w, -54], legBF: [-20 * w, -36],
        eye: 'focus', mouth: 'flat'
      });
      const strike = makePose(air, {
        bob: 2, hipX: 8, headX: 4, headY: 2,
        armFE: [22 * w, -112], armFH: [12 * w, -138],
        armBE: [-28 * w, -120], armBH: [-40 * w, -146],
        legFK: [42 * w, -86], legFF: [78 * w, -54],
        legBK: [22 * w, -62], legBF: [58 * w, -30],
        eye: 'angry', mouth: 'shout'
      });
      return phasePose(air, coil, strike, frame, m.startup, m.active, m.recovery);
    }

    if (id === 'lin') {
      const coil = makePose(idle, {
        bob: 3, hipX: -4, headX: -2, headY: 0,
        armFE: [20 * w, -108], armFH: [6 * w, -122],
        armBE: [-40 * w, -112], armBH: [-62 * w, -124],
        legFK: [12 * w, -35], legFF: [24 * w, 0],
        legBK: [-16 * w, -34], legBF: [-32 * w, 0],
        eye: 'focus', mouth: 'flat'
      });
      const strike = makePose(idle, {
        bob: 0, hipX: 14, headX: 6, headY: 0,
        armFE: [62 * w, -119], armFH: [104 * w, -122],
        armBE: [-16 * w, -110], armBH: [6 * w, -124],
        legFK: [22 * w, -36], legFF: [46 * w, 0],
        legBK: [-18 * w, -34], legBF: [-40 * w, 0],
        eye: 'angry', mouth: 'shout'
      });
      return phasePose(idle, coil, strike, frame, m.startup, m.active, m.recovery);
    }

    if (id === 'su') {
      const coil = makePose(idle, {
        bob: 2, hipX: -3, headX: -1, headY: 0,
        armFE: [24 * w, -112], armFH: [14 * w, -128],
        armBE: [-10 * w, -112], armBH: [4 * w, -126],
        legFK: [14 * w, -35], legFF: [26 * w, 0],
        legBK: [-15 * w, -34], legBF: [-30 * w, 0],
        eye: 'focus', mouth: 'flat'
      });
      const strike = makePose(idle, {
        bob: 0, hipX: 5, headX: 4, headY: 0,
        armFE: [60 * w, -123], armFH: [88 * w, -124],
        armBE: [-28 * w, -118], armBH: [-20 * w, -138],
        legFK: [16 * w, -35], legFF: [34 * w, 0],
        legBK: [-16 * w, -34], legBF: [-32 * w, 0],
        eye: 'angry', mouth: 'shout'
      });
      return phasePose(idle, coil, strike, frame, m.startup, m.active, m.recovery);
    }

    if (id === 'shi') {
      const coil = makePose(idle, {
        bob: -6, hipX: 0, headX: 0, headY: -1,
        armFE: [26 * w, -136], armFH: [14 * w, -166],
        armBE: [-26 * w, -136], armBH: [-14 * w, -166],
        legFK: [18 * w, -36], legFF: [28 * w, 0],
        legBK: [-18 * w, -36], legBF: [-28 * w, 0],
        eye: 'focus', mouth: 'flat'
      });
      const strike = makePose(idle, {
        bob: 14, hipX: 4, headX: 2, headY: 3,
        armFE: [34 * w, -86], armFH: [38 * w, -16],
        armBE: [-28 * w, -86], armBH: [-32 * w, -16],
        legFK: [26 * w, -32], legFF: [40 * w, 0],
        legBK: [-24 * w, -32], legBF: [-38 * w, 0],
        eye: 'angry', mouth: 'shout'
      });
      return phasePose(idle, coil, strike, frame, m.startup, m.active, m.recovery);
    }

    // Xia: star flurry
    const coil = makePose(idle, {
      bob: 4, hipX: -2, headX: -1, headY: 0,
      armFE: [18 * w, -112], armFH: [6 * w, -126],
      armBE: [-18 * w, -112], armBH: [-6 * w, -126],
      legFK: [16 * w, -35], legFF: [25 * w, 0],
      legBK: [-16 * w, -34], legBF: [-27 * w, 0],
      eye: 'focus', mouth: 'flat'
    });
    const front = makePose(idle, {
      bob: 1, hipX: 8, headX: 5, headY: 0,
      armFE: [58 * w, -116], armFH: [86 * w, -122],
      armBE: [-26 * w, -106], armBH: [-8 * w, -124],
      legFK: [18 * w, -35], legFF: [34 * w, 0],
      legBK: [-16 * w, -34], legBF: [-30 * w, 0],
      eye: 'angry', mouth: 'shout'
    });
    const back = makePose(idle, {
      bob: 1, hipX: 8, headX: 4, headY: 0,
      armFE: [30 * w, -106], armFH: [18 * w, -124],
      armBE: [26 * w, -116], armBH: [64 * w, -122],
      legFK: [18 * w, -35], legFF: [30 * w, 0],
      legBK: [-16 * w, -34], legBF: [-34 * w, 0],
      eye: 'angry', mouth: 'shout'
    });
    if (frame < m.startup) {
      return lerpPose(idle, coil, smooth(frame / Math.max(1, m.startup)));
    }
    if (frame < m.startup + m.active) {
      const cyc = (frame - m.startup) % 4;
      return cyc < 2 ? front : back;
    }
    const r = clamp01((frame - m.startup - m.active) / Math.max(1, m.recovery * 0.72));
    return lerpPose(frame % 4 < 2 ? front : back, idle, smooth(r));
  }

  function computePose(f, t) {
    if (f.ultSinging && f.char.id === 'winfei') return singPose(f, t);
    switch (f.state) {
      case 'run': return runPose(f, t);
      case 'jump': return jumpPose(f, t);
      case 'guard': return guardPose(f, t);
      case 'guardSkill': return guardPose(f, t);
      case 'hit': return hitPose(f, t);
      case 'dash': return dashPose(f, t);
      case 'ko': return koPose(f, t);
      case 'attack': return attackPose(f, t);
      default: return idlePose(f, t);
    }
  }

  /* ------------------------------------------------------------------ */
  /*  DRAW HELPERS                                                       */
  /* ------------------------------------------------------------------ */

  function circle(ctx, x, y, r, fill, stroke, lw) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw || 3.5;
      ctx.stroke();
    }
  }

  function drawLimb(ctx, p0, p1, p2, width, color, outline) {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(p0[0], p0[1]);
    ctx.lineTo(p1[0], p1[1]);
    ctx.lineTo(p2[0], p2[1]);
    ctx.strokeStyle = outline;
    ctx.lineWidth = width + 7;
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }

  function drawCurve(ctx, pts, width, color, outline) {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    if (pts.length === 3) {
      ctx.quadraticCurveTo(pts[1][0], pts[1][1], pts[2][0], pts[2][1]);
    } else {
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    }
    ctx.strokeStyle = outline;
    ctx.lineWidth = width + 7;
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }

  function drawShoe(ctx, foot, col, outline) {
    ctx.save();
    ctx.translate(foot[0] + 4, foot[1] - 5);
    ctx.rotate(-0.07);
    ctx.beginPath();
    ctx.ellipse(0, 0, 15, 8.5, 0, 0, TAU);
    ctx.fillStyle = col.shoes;
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.strokeStyle = col.sole;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-10, 5.5);
    ctx.quadraticCurveTo(2, 8.5, 11, 3.5);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-6, -4);
    ctx.lineTo(3, -5);
    ctx.stroke();
    ctx.restore();
  }

  function drawHand(ctx, pos, col, outline, radius) {
    const r = radius || 8.6;
    circle(ctx, pos[0], pos[1], r, col.skin, outline, 3.5);
    ctx.strokeStyle = hexA(col.skinShade, 0.65);
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(pos[0] - 1, pos[1] + 1, r * 0.48, 0.15, 1.25);
    ctx.stroke();
  }

  function drawCuff(ctx, elbow, hand, color, outline) {
    const dx = hand[0] - elbow[0];
    const dy = hand[1] - elbow[1];
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const cx = hand[0] - ux * 12;
    const cy = hand[1] - uy * 12;
    const nx = -uy;
    const ny = ux;
    ctx.lineCap = 'round';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.moveTo(cx - nx * 6, cy - ny * 6);
    ctx.lineTo(cx + nx * 6, cy + ny * 6);
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(cx - nx * 6, cy - ny * 6);
    ctx.lineTo(cx + nx * 6, cy + ny * 6);
    ctx.stroke();
  }

  function drawBackAccessories(ctx, f, pose, t, outline) {
    const c = f.char;
    const col = c.colors;
    const w = c.width;
    const hx = 2 + pose.hipX * 0.55 + pose.headX;
    const hy = -150 + pose.bob + pose.headY;

    if (c.id === 'lin') {
      const sway = Math.sin(t * 4.1) * 6;
      const neckX = -22 * w + pose.hipX * 0.6;
      const neckY = -127 + pose.bob;
      drawCurve(ctx, [[neckX, neckY], [neckX - 26, neckY - 4 + sway * 0.3], [neckX - 52, neckY + 16 + sway]], 9, col.scarfDark, outline);
      drawCurve(ctx, [[neckX - 2, neckY + 2], [neckX - 26, neckY + 12 - sway * 0.2], [neckX - 46, neckY + 32 - sway * 0.6]], 7, col.scarf, outline);
    } else if (c.id === 'su') {
      const sway = Math.sin(t * 2.3) * 7;
      drawCurve(ctx, [[hx - 22, hy - 6], [hx - 48, hy + 4 + sway * 0.4], [hx - 56, hy + 42 + sway]], 15, col.hair, outline);
      drawCurve(ctx, [[hx - 26, hy + 16], [hx - 56, hy + 28 + sway * 0.5], [hx - 64, hy + 56 + sway * 1.2]], 9, col.hairDark, outline);
      circle(ctx, hx - 24, hy - 8, 6.5, col.accent, outline, 3);
    } else if (c.id === 'shi') {
      const sway = Math.sin(t * 3.1) * 4;
      const bx = -26 * w + pose.hipX * 0.5;
      const by = -128 + pose.bob;
      drawCurve(ctx, [[bx, by], [bx - 22, by - 2 + sway * 0.3], [bx - 42, by + 14 + sway]], 8, col.scarfDark, outline);
      drawCurve(ctx, [[bx - 2, by + 2], [bx - 22, by + 12 - sway * 0.2], [bx - 36, by + 26 - sway * 0.5]], 6, col.scarf, outline);
    } else if (c.id === 'xia') {
      const sway = Math.sin(t * 3.6 + 0.6) * 6;
      drawCurve(ctx, [[hx - 23, hy - 10], [hx - 42, hy + 4 + sway * 0.4], [hx - 40, hy + 28 + sway]], 12, col.hair, outline);
      circle(ctx, hx - 24, hy - 11, 6, col.accent2, outline, 3);
    }
  }

  function drawArm(ctx, shoulder, elbow, hand, col, outline, isBack, c) {
    const sleeve = isBack ? col.jacketDark : col.jacket;
    drawLimb(ctx, shoulder, elbow, hand, isBack ? 11.5 : 12.5, sleeve, outline);
    drawCuff(ctx, elbow, hand, col.trim, outline);
    // little sleeve highlight
    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(shoulder[0] * 0.72 + elbow[0] * 0.28, shoulder[1] * 0.72 + elbow[1] * 0.28 - 3);
    ctx.lineTo(shoulder[0] * 0.38 + elbow[0] * 0.62, shoulder[1] * 0.38 + elbow[1] * 0.62 - 3);
    ctx.stroke();
    ctx.restore();
    drawHand(ctx, hand, col, outline, isBack ? 8 : 8.6);
  }

  function drawTorso(ctx, f, pose, outline) {
    const c = f.char;
    const col = c.colors;
    const w = c.width;
    const bob = pose.bob;
    const tx = pose.hipX * 0.7;
    const top = -123 + bob;
    const waist = -68 + bob;

    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-25 * w + tx, top);
    ctx.quadraticCurveTo(-32 * w + tx, top + 14, -22 * w + pose.hipX, waist - 13);
    ctx.lineTo(-19 * w + pose.hipX, waist);
    ctx.quadraticCurveTo(pose.hipX, waist + 4, 19 * w + pose.hipX, waist);
    ctx.lineTo(22 * w + pose.hipX, waist - 13);
    ctx.quadraticCurveTo(32 * w + tx, top + 14, 25 * w + tx, top);
    ctx.quadraticCurveTo(tx, top - 7, -25 * w + tx, top);
    ctx.closePath();
    const grad = ctx.createLinearGradient(-26 * w, top, 26 * w, waist);
    grad.addColorStop(0, col.jacket);
    grad.addColorStop(0.72, col.jacket);
    grad.addColorStop(1, col.jacketDark);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = OUTLINE;
    ctx.stroke();

    if (c.id !== 'winfei' && c.id !== 'lixian') {
      // jacket opening
      ctx.strokeStyle = col.jacketDark;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(3 + tx, top + 5);
      ctx.quadraticCurveTo(4 + tx * 0.4, top + 32, 2 + pose.hipX, waist - 1);
      ctx.stroke();

      // hem / belt
      ctx.strokeStyle = col.jacketDark;
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.moveTo(-20 * w + pose.hipX, waist - 4);
      ctx.quadraticCurveTo(pose.hipX, waist, 21 * w + pose.hipX, waist - 4);
      ctx.stroke();
      ctx.fillStyle = col.trim;
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.rect(-5 + pose.hipX, waist - 9, 11, 8);
      ctx.fill();
      ctx.stroke();
    } else {
      // ribbed sweatshirt hem
      ctx.strokeStyle = col.jacketDark;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(-20 * w + pose.hipX, waist - 4);
      ctx.quadraticCurveTo(pose.hipX, waist + 1, 21 * w + pose.hipX, waist - 4);
      ctx.stroke();
      ctx.strokeStyle = hexA('#ffffff', 0.62);
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-18 * w + pose.hipX, waist - 6.5);
      ctx.quadraticCurveTo(pose.hipX, waist - 1.5, 19 * w + pose.hipX, waist - 6.5);
      ctx.stroke();
    }

    // shoulder folds
    ctx.strokeStyle = hexA(col.jacketDark, 0.85);
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-21 * w + tx, top + 10);
    ctx.quadraticCurveTo(-14 * w + tx, top + 19, -11 * w + tx, top + 27);
    ctx.moveTo(22 * w + tx, top + 12);
    ctx.quadraticCurveTo(16 * w + tx, top + 21, 13 * w + tx, top + 29);
    ctx.stroke();

    if (c.id === 'lin') {
      // orange racing trim
      ctx.strokeStyle = col.trim;
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-18 * w + tx, top + 18);
      ctx.lineTo(-8 * w + tx, top + 29);
      ctx.moveTo(18 * w + tx, top + 18);
      ctx.lineTo(10 * w + tx, top + 27);
      ctx.stroke();
      // collar
      ctx.fillStyle = col.jacketDark;
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-20 * w + tx, top + 1);
      ctx.lineTo(-4 + tx, top + 16);
      ctx.lineTo(-12 * w + tx, top + 24);
      ctx.lineTo(-25 * w + tx, top + 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (c.id === 'su') {
      // white shirt V + cyan tie
      ctx.fillStyle = '#f1ecff';
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-11 * w + tx, top + 1);
      ctx.lineTo(10 * w + tx, top + 1);
      ctx.lineTo(2 + tx, top + 21);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = col.trim;
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(1 + tx, top + 10);
      ctx.lineTo(7 + tx, top + 13);
      ctx.lineTo(3 + tx, top + 34);
      ctx.lineTo(-2 + tx, top + 15);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = col.accent2;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-17 * w + tx, top + 25);
      ctx.lineTo(-13 * w + tx, top + 37);
      ctx.stroke();
    } else if (c.id === 'shi') {
      // chest pocket + small utility tag
      ctx.strokeStyle = col.jacketDark;
      ctx.lineWidth = 3;
      ctx.strokeRect(-17 * w + tx, top + 22, 16, 15);
      ctx.fillStyle = col.trim;
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(8 * w + tx, top + 22);
      ctx.lineTo(19 * w + tx, top + 22);
      ctx.lineTo(17 * w + tx, top + 38);
      ctx.lineTo(6 * w + tx, top + 36);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = col.jacketDark;
      ctx.font = '900 11px "Arial Black", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('3', 12 * w + tx, top + 30);
    } else if (c.id === 'xia') {
      // star emblem + hoodie strings
      ctx.save();
      ctx.translate(7 * w + tx, top + 25);
      ctx.rotate(-0.15);
      starPath(ctx, 0, 0, 5, 9.5, 4.2, 0);
      ctx.fillStyle = col.accent;
      ctx.fill();
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2.3;
      ctx.stroke();
      ctx.restore();
      ctx.strokeStyle = col.accent;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-6 + tx, top + 14);
      ctx.quadraticCurveTo(-10 + tx, top + 30, -6 + tx, top + 42);
      ctx.moveTo(3 + tx, top + 15);
      ctx.quadraticCurveTo(6 + tx, top + 28, 10 + tx, top + 40);
      ctx.stroke();
      ctx.fillStyle = col.accent;
      circle(ctx, -6 + tx, top + 43, 2.6, col.accent, outline, 1.5);
      circle(ctx, 10 + tx, top + 41, 2.6, col.accent, outline, 1.5);
    } else if (c.id === 'lixian') {
      // open dual-element coat: ice-blue left lapel, fire-orange right lapel
      ctx.strokeStyle = col.ice || '#9df0ff';
      ctx.lineWidth = 3.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-8 * w + tx, top + 2);
      ctx.lineTo(-14 * w + tx, top + 33);
      ctx.lineTo(-10 * w + pose.hipX, waist - 2);
      ctx.stroke();
      ctx.strokeStyle = col.fire || '#ff7a3c';
      ctx.beginPath();
      ctx.moveTo(8 * w + tx, top + 2);
      ctx.lineTo(14 * w + tx, top + 33);
      ctx.lineTo(10 * w + pose.hipX, waist - 2);
      ctx.stroke();
      // dark inner shirt
      ctx.fillStyle = '#0d1222';
      ctx.beginPath();
      ctx.moveTo(-7 * w + tx, top + 1);
      ctx.lineTo(8 * w + tx, top + 1);
      ctx.lineTo(2 + pose.hipX, waist - 2);
      ctx.closePath();
      ctx.fill();
      // elemental chest emblem
      ctx.save();
      ctx.translate(tx + 2, top + 30);
      circle(ctx, -5, 0, 5.2, hexA(col.ice || '#9df0ff', 0.92), outline, 2);
      circle(ctx, 6, 0, 5.2, hexA(col.fire || '#ff7a3c', 0.92), outline, 2);
      ctx.restore();
      // belt
      ctx.strokeStyle = col.jacketDark;
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.moveTo(-20 * w + pose.hipX, waist - 4);
      ctx.quadraticCurveTo(pose.hipX, waist, 21 * w + pose.hipX, waist - 4);
      ctx.stroke();
      ctx.fillStyle = col.ice || '#9df0ff';
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.rect(-5 + pose.hipX, waist - 9, 11, 8);
      ctx.fill();
      ctx.stroke();
    } else if (c.id === 'winfei') {
      // crewneck collar
      ctx.strokeStyle = col.jacketDark;
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-12 * w + tx, top + 2);
      ctx.quadraticCurveTo(tx, top + 11, 13 * w + tx, top + 2);
      ctx.stroke();
      ctx.strokeStyle = hexA('#ffffff', 0.75);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-9 * w + tx, top + 2);
      ctx.quadraticCurveTo(tx, top + 8, 10 * w + tx, top + 2);
      ctx.stroke();

      // colorful "alo" chest logo
      ctx.save();
      ctx.font = '900 20px "Arial Black", "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      const letters = [['a', col.logoYellow], ['l', col.logoBlue], ['o', col.logoPink]];
      let total = 0;
      letters.forEach((item) => { total += ctx.measureText(item[0]).width + 0.4; });
      let lx = tx + 3 - total / 2;
      const ly = top + 27;
      letters.forEach((item) => {
        ctx.lineJoin = 'round';
        ctx.lineWidth = 3;
        ctx.strokeStyle = outline;
        ctx.strokeText(item[0], lx, ly);
        ctx.fillStyle = item[1];
        ctx.fillText(item[0], lx, ly);
        lx += ctx.measureText(item[0]).width + 0.4;
      });
      ctx.font = '800 4.6px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(55, 58, 84, 0.85)';
      ctx.fillText('WITH YOUR FREY GOOD', tx + 3, ly + 13);
      ctx.restore();

      // soft sweatshirt folds
      ctx.strokeStyle = hexA(col.jacketDark, 0.55);
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-21 * w + tx, top + 34);
      ctx.quadraticCurveTo(-14 * w + tx, top + 40, -10 * w + tx, top + 49);
      ctx.moveTo(20 * w + tx, top + 36);
      ctx.quadraticCurveTo(15 * w + tx, top + 43, 12 * w + tx, top + 51);
      ctx.stroke();
    }

    // belt highlight
    ctx.fillStyle = hexA('#ffffff', 0.16);
    ctx.beginPath();
    ctx.ellipse(0 + pose.hipX, waist - 19, 14 * w, 4, 0, 0, TAU);
    ctx.fill();
  }

  function starPath(ctx, cx, cy, spikes, outer, inner, rot) {
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? outer : inner;
      const a = (rot || 0) + (i * Math.PI) / spikes - Math.PI / 2;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }

  function drawScarf(ctx, f, pose, outline) {
    const c = f.char;
    const col = c.colors;
    const w = c.width;
    const bob = pose.bob;
    const tx = pose.hipX * 0.6;

    if (c.id === 'lin') {
      ctx.save();
      ctx.translate(tx, -128 + bob);
      ctx.rotate(-0.04);
      ctx.fillStyle = col.scarf;
      ctx.strokeStyle = outline;
      ctx.lineWidth = 3.5;
      rrPath(ctx, -23 * w, -6, 47 * w, 12, 6);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = col.scarfDark;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-14 * w, -1);
      ctx.quadraticCurveTo(0, 3, 15 * w, -2);
      ctx.stroke();
      // knot
      circle(ctx, 19 * w, -1, 5.5, col.scarfDark, outline, 3);
      ctx.restore();
    } else if (c.id === 'su') {
      ctx.save();
      ctx.translate(tx, -125 + bob);
      ctx.fillStyle = col.accent;
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-7, -5);
      ctx.lineTo(7, -5);
      ctx.lineTo(3, 4);
      ctx.lineTo(0, 0);
      ctx.lineTo(-3, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else if (c.id === 'shi') {
      // towel strip over one shoulder
      ctx.save();
      ctx.translate(12 * w + tx, -123 + bob);
      ctx.rotate(0.08);
      ctx.fillStyle = 'rgba(247, 240, 224, 0.95)';
      ctx.strokeStyle = outline;
      ctx.lineWidth = 3;
      rrPath(ctx, -6, 0, 12, 42, 4);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = col.accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-6, 34);
      ctx.lineTo(6, 34);
      ctx.stroke();
      ctx.restore();
    } else if (c.id === 'xia') {
      // headphones around the neck
      ctx.save();
      ctx.strokeStyle = outline;
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-23 * w + tx, -123 + bob);
      ctx.quadraticCurveTo(tx, -101 + bob, 23 * w + tx, -123 + bob);
      ctx.stroke();
      ctx.strokeStyle = col.accent2;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-23 * w + tx, -123 + bob);
      ctx.quadraticCurveTo(tx, -101 + bob, 23 * w + tx, -123 + bob);
      ctx.stroke();
      [-23, 23].forEach(function (sx) {
        ctx.save();
        ctx.translate(sx * w + tx, -119 + bob);
        ctx.rotate(sx < 0 ? 0.25 : -0.25);
        ctx.fillStyle = col.accent2;
        ctx.strokeStyle = outline;
        ctx.lineWidth = 3;
        rrPath(ctx, -7, -10, 14, 21, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fff7d0';
        ctx.beginPath();
        ctx.arc(0, 0, 3, 0, TAU);
        ctx.fill();
        ctx.restore();
      });
      ctx.restore();
    }
  }

  function rrPath(ctx, x, y, w, h, r) {
    const rad = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }

  function drawFace(ctx, c, hx, hy, pose, t) {
    const col = c.colors;
    const outline = col.outline;
    const eye = pose.eye || 'normal';
    const mouth = pose.mouth || 'smile';

    // ear
    circle(ctx, hx - 24, hy + 4, 7, col.skinShade, outline, 3.5);

    // head shape
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(hx, hy, 27, 28.5, 0, 0, TAU);
    ctx.fillStyle = col.skin;
    ctx.fill();
    ctx.clip();
    ctx.fillStyle = hexA(col.skinShade, 0.55);
    ctx.beginPath();
    ctx.ellipse(hx - 7, hy + 31, 34, 16, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = outline;
    ctx.lineWidth = OUTLINE;
    ctx.beginPath();
    ctx.ellipse(hx, hy, 27, 28.5, 0, 0, TAU);
    ctx.stroke();

    // cheek warmth
    ctx.save();
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = c.id === 'xia' ? '#ff8d9c' : '#f59b85';
    ctx.beginPath();
    ctx.ellipse(hx - 13, hy + 9, 5.2, 2.8, -0.1, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(hx + 19, hy + 9, 5.2, 2.8, 0.1, 0, TAU);
    ctx.fill();
    ctx.restore();

    const eyeY = hy - 2;
    const eyeXs = [hx - 5, hx + 11];

    // eyes
    if (eye === 'happy') {
      ctx.strokeStyle = outline;
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      eyeXs.forEach(function (ex) {
        ctx.beginPath();
        ctx.moveTo(ex - 6, eyeY + 2.5);
        ctx.quadraticCurveTo(ex, eyeY - 7, ex + 6, eyeY + 2.5);
        ctx.stroke();
      });
    } else if (eye === 'hurt' || eye === 'ko') {
      ctx.strokeStyle = outline;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      eyeXs.forEach(function (ex, i) {
        if (eye === 'ko') {
          ctx.beginPath();
          ctx.moveTo(ex - 5, eyeY - 5);
          ctx.lineTo(ex + 5, eyeY + 5);
          ctx.moveTo(ex + 5, eyeY - 5);
          ctx.lineTo(ex - 5, eyeY + 5);
          ctx.stroke();
        } else {
          const dir = i === 0 ? 1 : -1;
          ctx.beginPath();
          ctx.moveTo(ex - 5 * dir, eyeY - 5);
          ctx.lineTo(ex + 3 * dir, eyeY);
          ctx.lineTo(ex - 5 * dir, eyeY + 5);
          ctx.stroke();
        }
      });
    } else {
      eyeXs.forEach(function (ex, i) {
        const narrow = eye === 'angry' || eye === 'focus';
        const ry = narrow ? 5.9 : 6.8;
        ctx.beginPath();
        ctx.ellipse(ex, eyeY, 4.8, ry, 0, 0, TAU);
        ctx.fillStyle = '#fff8ef';
        ctx.fill();
        ctx.strokeStyle = outline;
        ctx.lineWidth = 2.1;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(ex + 0.8, eyeY + 0.5, 3.1, 0, TAU);
        ctx.fillStyle = col.eye;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(ex + 0.1, eyeY - 0.8, 1.15, 0, TAU);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        // upper lash
        ctx.strokeStyle = outline;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(ex - 5, eyeY - ry + 1);
        ctx.quadraticCurveTo(ex, eyeY - ry - 1.5, ex + 5, eyeY - ry + 1);
        ctx.stroke();
      });

      // eyebrows
      const browY = eyeY - 12;
      ctx.strokeStyle = col.hairDark;
      ctx.lineWidth = c.id === 'shi' ? 4 : (c.id === 'winfei' || c.id === 'lixian') ? 3.5 : 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      if (eye === 'angry') {
        ctx.moveTo(hx - 12, browY - 2);
        ctx.lineTo(hx + 2, browY + 2.5);
        ctx.moveTo(hx + 20, browY - 2);
        ctx.lineTo(hx + 7, browY + 2.5);
      } else if (eye === 'focus') {
        ctx.moveTo(hx - 11, browY);
        ctx.lineTo(hx + 1, browY + 1.5);
        ctx.moveTo(hx + 19, browY);
        ctx.lineTo(hx + 8, browY + 1.5);
      } else {
        ctx.moveTo(hx - 10, browY);
        ctx.quadraticCurveTo(hx - 4, browY - 2, hx + 1, browY);
        ctx.moveTo(hx + 18, browY);
        ctx.quadraticCurveTo(hx + 12, browY - 2, hx + 8, browY);
      }
      ctx.stroke();
    }

    // mouth
    const mx = hx + 4;
    const my = hy + 13;
    if (mouth === 'grin') {
      ctx.beginPath();
      ctx.moveTo(mx - 9, my - 2);
      ctx.quadraticCurveTo(mx, my + 9, mx + 9, my - 2);
      ctx.quadraticCurveTo(mx, my - 4.5, mx - 9, my - 2);
      ctx.closePath();
      ctx.fillStyle = '#fffaf0';
      ctx.fill();
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2.4;
      ctx.lineJoin = 'round';
      ctx.stroke();
      ctx.strokeStyle = hexA(outline, 0.45);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(mx - 6.5, my + 1.2);
      ctx.quadraticCurveTo(mx, my + 4.4, mx + 6.5, my + 1.2);
      ctx.stroke();
    } else if (mouth === 'shout') {
      ctx.beginPath();
      ctx.ellipse(mx, my, 6.5, 5, 0.05, 0, TAU);
      ctx.fillStyle = '#4a1c2a';
      ctx.fill();
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.fillStyle = '#e56a75';
      ctx.beginPath();
      ctx.ellipse(mx, my + 2.2, 3.4, 1.8, 0, 0, TAU);
      ctx.fill();
    } else if (mouth === 'open' || mouth === 'ko') {
      ctx.beginPath();
      ctx.ellipse(mx, my, 4.2, 4.3, 0, 0, TAU);
      ctx.fillStyle = '#4a1c2a';
      ctx.fill();
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (mouth === 'flat') {
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(mx - 5, my);
      ctx.lineTo(mx + 5, my + 0.5);
      ctx.stroke();
    } else {
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(mx, my - 3, 6.5, 0.18 * Math.PI, 0.82 * Math.PI);
      ctx.stroke();
    }

    // character-specific face marks
    if (c.id === 'shi') {
      // tiny band-aid on cheek
      ctx.save();
      ctx.translate(hx + 16, hy + 10);
      ctx.rotate(0.45);
      ctx.fillStyle = '#ffe6c2';
      ctx.strokeStyle = outline;
      ctx.lineWidth = 1.8;
      rrPath(ctx, -5, -2.2, 10, 4.4, 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else if (c.id === 'lixian') {
      // dual-element cheek mark (ice left / fire right)
      circle(ctx, hx - 15, hy + 8, 2.6, hexA(col.ice || '#9df0ff', 0.9), null, 0);
      circle(ctx, hx + 20, hy + 8, 2.6, hexA(col.fire || '#ff7a3c', 0.9), null, 0);
    } else if (c.id === 'lin') {
      // determined brow / small highlight
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(hx - 16, hy - 18);
      ctx.lineTo(hx - 8, hy - 21);
      ctx.stroke();
    }

    // Su's glasses
    if (c.id === 'su' && eye !== 'hurt' && eye !== 'ko') {
      ctx.strokeStyle = col.glasses;
      ctx.lineWidth = 2.1;
      ctx.globalAlpha = 0.95;
      [-5, 11].forEach(function (off) {
        ctx.beginPath();
        ctx.ellipse(hx + off, eyeY, 9.6, 9.4, 0, 0, TAU);
        ctx.stroke();
      });
      ctx.beginPath();
      ctx.moveTo(hx + 4.5, eyeY - 1);
      ctx.quadraticCurveTo(hx + 6, eyeY - 3, hx + 8, eyeY - 1);
      ctx.moveTo(hx - 14.5, eyeY - 1);
      ctx.lineTo(hx - 22, eyeY - 3);
      ctx.stroke();
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(hx - 9, eyeY - 5);
      ctx.lineTo(hx - 4, eyeY - 8);
      ctx.moveTo(hx + 7, eyeY - 5);
      ctx.lineTo(hx + 12, eyeY - 8);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  function drawHair(ctx, c, hx, hy, pose, t, outline) {
    const col = c.colors;
    const id = c.id;

    if (id === 'lin') {
      // flame spikes behind the cap
      ctx.beginPath();
      ctx.moveTo(hx - 27, hy - 8);
      ctx.lineTo(hx - 38, hy - 32);
      ctx.lineTo(hx - 22, hy - 26);
      ctx.lineTo(hx - 28, hy - 54);
      ctx.lineTo(hx - 8, hy - 35);
      ctx.lineTo(hx + 1, hy - 63);
      ctx.lineTo(hx + 13, hy - 37);
      ctx.lineTo(hx + 31, hy - 52);
      ctx.lineTo(hx + 26, hy - 27);
      ctx.lineTo(hx + 38, hy - 13);
      ctx.lineTo(hx + 24, hy - 14);
      ctx.closePath();
      ctx.fillStyle = col.hair;
      ctx.fill();
      ctx.strokeStyle = outline;
      ctx.lineWidth = OUTLINE;
      ctx.lineJoin = 'round';
      ctx.stroke();
      ctx.strokeStyle = col.hairDark;
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(hx - 10, hy - 42);
      ctx.lineTo(hx - 4, hy - 26);
      ctx.moveTo(hx + 12, hy - 47);
      ctx.lineTo(hx + 8, hy - 28);
      ctx.stroke();
    }

    if (id === 'winfei') {
      // short, messy black spikes behind the cap
      ctx.beginPath();
      ctx.moveTo(hx - 27, hy - 6);
      ctx.lineTo(hx - 35, hy - 26);
      ctx.lineTo(hx - 22, hy - 24);
      ctx.lineTo(hx - 25, hy - 47);
      ctx.lineTo(hx - 9, hy - 33);
      ctx.lineTo(hx - 2, hy - 55);
      ctx.lineTo(hx + 9, hy - 35);
      ctx.lineTo(hx + 23, hy - 49);
      ctx.lineTo(hx + 21, hy - 26);
      ctx.lineTo(hx + 34, hy - 22);
      ctx.lineTo(hx + 27, hy - 7);
      ctx.closePath();
      ctx.fillStyle = col.hair;
      ctx.fill();
      ctx.strokeStyle = outline;
      ctx.lineWidth = OUTLINE;
      ctx.lineJoin = 'round';
      ctx.stroke();
    }

    // common cap
    ctx.beginPath();
    ctx.moveTo(hx - 28, hy - 4);
    ctx.bezierCurveTo(hx - 34, hy - 25, hx - 19, hy - 36, hx - 5, hy - 34);
    ctx.bezierCurveTo(hx + 12, hy - 41, hx + 32, hy - 26, hx + 28, hy - 4);
    ctx.lineTo(hx + 23, hy - 8);
    ctx.quadraticCurveTo(hx + 18, hy - 19, hx + 8, hy - 16);
    ctx.quadraticCurveTo(hx + 2, hy - 9, hx - 7, hy - 15);
    ctx.quadraticCurveTo(hx - 17, hy - 10, hx - 28, hy - 4);
    ctx.closePath();
    ctx.fillStyle = id === 'shi' ? col.hair : col.hair;
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = OUTLINE;
    ctx.lineJoin = 'round';
    ctx.stroke();

    if (id === 'lin') {
      // hair shine
      ctx.strokeStyle = col.hairLight;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.moveTo(hx - 15, hy - 24);
      ctx.quadraticCurveTo(hx - 2, hy - 32, hx + 12, hy - 25);
      ctx.stroke();
      ctx.globalAlpha = 1;
      // headband
      ctx.save();
      ctx.fillStyle = col.scarf;
      ctx.strokeStyle = outline;
      ctx.lineWidth = 3.2;
      rrPath(ctx, hx - 30, hy - 19, 59, 11, 4);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = col.scarfDark;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(hx - 23, hy - 12);
      ctx.quadraticCurveTo(hx, hy - 9, hx + 22, hy - 12);
      ctx.stroke();
      ctx.restore();
    } else if (id === 'su') {
      // side locks
      drawCurve(ctx, [[hx - 25, hy - 8], [hx - 29, hy + 4], [hx - 26, hy + 20]], 7, col.hair, outline);
      drawCurve(ctx, [[hx + 25, hy - 8], [hx + 28, hy + 2], [hx + 25, hy + 17]], 6, col.hair, outline);
      ctx.strokeStyle = col.hairLight;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.globalAlpha = 0.8;
      ctx.beginPath();
      ctx.moveTo(hx - 16, hy - 24);
      ctx.quadraticCurveTo(hx - 2, hy - 33, hx + 13, hy - 26);
      ctx.stroke();
      ctx.globalAlpha = 1;
      // bangs
      ctx.fillStyle = col.hairDark;
      ctx.beginPath();
      ctx.moveTo(hx + 1, hy - 30);
      ctx.quadraticCurveTo(hx + 17, hy - 24, hx + 19, hy - 9);
      ctx.quadraticCurveTo(hx + 9, hy - 19, hx + 1, hy - 22);
      ctx.closePath();
      ctx.fill();
    } else if (id === 'shi') {
      // short textured cut
      ctx.strokeStyle = col.hairLight;
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.globalAlpha = 0.7;
      ctx.beginPath();
      ctx.moveTo(hx - 13, hy - 29);
      ctx.lineTo(hx - 8, hy - 24);
      ctx.moveTo(hx - 1, hy - 33);
      ctx.lineTo(hx + 3, hy - 26);
      ctx.moveTo(hx + 12, hy - 30);
      ctx.lineTo(hx + 13, hy - 23);
      ctx.stroke();
      ctx.globalAlpha = 1;
      // bandana
      ctx.save();
      ctx.fillStyle = col.scarf;
      ctx.strokeStyle = outline;
      ctx.lineWidth = 3.3;
      rrPath(ctx, hx - 30, hy - 20, 60, 13, 5);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = col.scarfDark;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(hx - 22, hy - 12);
      ctx.quadraticCurveTo(hx, hy - 9, hx + 22, hy - 12);
      ctx.stroke();
      // knot on the side
      circle(ctx, hx + 29, hy - 13, 6, col.scarf, outline, 3);
      ctx.restore();
    } else if (id === 'xia') {
      // ahoge
      drawCurve(ctx, [[hx - 2, hy - 33], [hx - 14, hy - 52], [hx + 7, hy - 47]], 5, col.hair, outline);
      // fluffy tufts
      ctx.fillStyle = col.hair;
      ctx.strokeStyle = outline;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(hx - 27, hy - 15);
      ctx.lineTo(hx - 37, hy - 9);
      ctx.lineTo(hx - 27, hy - 5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(hx + 27, hy - 16);
      ctx.lineTo(hx + 37, hy - 12);
      ctx.lineTo(hx + 26, hy - 5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // hair shine
      ctx.strokeStyle = col.hairLight;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.moveTo(hx - 14, hy - 25);
      ctx.quadraticCurveTo(hx, hy - 33, hx + 14, hy - 25);
      ctx.stroke();
      ctx.globalAlpha = 1;
      // star hairpin
      ctx.save();
      ctx.translate(hx + 21, hy - 23);
      ctx.rotate(0.25);
      starPath(ctx, 0, 0, 5, 9, 4, 0);
      ctx.fillStyle = col.accent;
      ctx.fill();
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2.4;
      ctx.lineJoin = 'round';
      ctx.stroke();
      ctx.restore();
    } else if (id === 'lixian') {
      // layered dark swept hair with ice-blue & fire-orange streaks
      drawCurve(ctx, [[hx - 26, hy - 10], [hx - 38, hy + 2], [hx - 30, hy + 24]], 8, col.hair, outline);
      drawCurve(ctx, [[hx + 25, hy - 10], [hx + 36, hy + 2], [hx + 29, hy + 20]], 7, col.hair, outline);
      ctx.fillStyle = col.hair;
      ctx.strokeStyle = outline;
      ctx.lineWidth = 3.2;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(hx - 25, hy - 10);
      ctx.lineTo(hx - 36, hy - 26);
      ctx.lineTo(hx - 15, hy - 38);
      ctx.lineTo(hx + 4, hy - 44);
      ctx.lineTo(hx + 26, hy - 35);
      ctx.lineTo(hx + 36, hy - 18);
      ctx.lineTo(hx + 25, hy - 8);
      ctx.lineTo(hx + 14, hy - 16);
      ctx.lineTo(hx + 4, hy - 8);
      ctx.lineTo(hx - 9, hy - 15);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = hexA(col.ice || '#9df0ff', 0.85);
      ctx.lineWidth = 2.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(hx - 18, hy - 30);
      ctx.quadraticCurveTo(hx - 12, hy - 25, hx - 6, hy - 18);
      ctx.stroke();
      ctx.strokeStyle = hexA(col.fire || '#ff7a3c', 0.9);
      ctx.beginPath();
      ctx.moveTo(hx + 10, hy - 34);
      ctx.quadraticCurveTo(hx + 18, hy - 26, hx + 20, hy - 16);
      ctx.stroke();
      ctx.strokeStyle = col.hairLight;
      ctx.lineWidth = 2.2;
      ctx.globalAlpha = 0.7;
      ctx.beginPath();
      ctx.moveTo(hx - 6, hy - 38);
      ctx.quadraticCurveTo(hx + 4, hy - 42, hx + 13, hy - 36);
      ctx.stroke();
      ctx.globalAlpha = 1;
    } else if (id === 'winfei') {
      // side tufts
      ctx.fillStyle = col.hair;
      ctx.strokeStyle = outline;
      ctx.lineWidth = 3.2;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(hx - 27, hy - 13);
      ctx.lineTo(hx - 35, hy - 6);
      ctx.lineTo(hx - 27, hy - 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(hx + 27, hy - 13);
      ctx.lineTo(hx + 34, hy - 7);
      ctx.lineTo(hx + 27, hy - 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // messy fringe accents
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(hx - 4, hy - 29);
      ctx.lineTo(hx + 1, hy - 18);
      ctx.moveTo(hx + 14, hy - 28);
      ctx.lineTo(hx + 10, hy - 18);
      ctx.stroke();
      // hair shine
      ctx.strokeStyle = col.hairLight;
      ctx.lineWidth = 2.8;
      ctx.lineCap = 'round';
      ctx.globalAlpha = 0.8;
      ctx.beginPath();
      ctx.moveTo(hx - 14, hy - 25);
      ctx.quadraticCurveTo(hx, hy - 32, hx + 14, hy - 24);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  function drawShield(ctx, f, pose, col, t) {
    const w = f.char.width;
    ctx.save();
    ctx.translate(43 * w, -106 + pose.bob * 0.5);
    ctx.globalCompositeOperation = 'lighter';
    const pulse = 0.88 + 0.12 * Math.sin(t * 12);
    const grad = ctx.createRadialGradient(0, 0, 6, 0, 0, 76);
    grad.addColorStop(0, hexA(col.aura, 0.02));
    grad.addColorStop(0.62, hexA(col.aura, 0.13));
    grad.addColorStop(0.9, hexA(col.aura, 0.25));
    grad.addColorStop(1, hexA(col.aura, 0));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(0, 0, 58 * pulse, 92 * pulse, 0, 0, TAU);
    ctx.fill();

    ctx.strokeStyle = hexA(col.aura, 0.85);
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    // hexagon-ish shield arc
    ctx.moveTo(2, -82);
    ctx.quadraticCurveTo(54, -66, 52, 0);
    ctx.quadraticCurveTo(54, 66, 2, 82);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(8, -68);
    ctx.quadraticCurveTo(44, -50, 45, -8);
    ctx.stroke();

    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath();
    ctx.arc(32, -42, 3.4, 0, TAU);
    ctx.arc(40, 24, 2.4, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function drawAura(ctx, f, pose, col, t) {
    const m = f.move;
    if (!m || !m.cost) return;
    const frame = f.stateFrame || 0;
    const total = m.startup + m.active;
    if (frame > total + 6) return;
    const w = f.char.width;
    const pulse = 1 + Math.sin(t * 17) * 0.06;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(pose.hipX, -100, 8, pose.hipX, -100, 128 * pulse);
    const isCharge = frame < m.startup;
    g.addColorStop(0, hexA(col.aura, isCharge ? 0.2 : 0.26));
    g.addColorStop(0.55, hexA(col.aura2, 0.1));
    g.addColorStop(1, hexA(col.aura, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(pose.hipX, -100, 92 * w * pulse, 128 * pulse, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function drawSwoosh(ctx, f, pose, col) {
    const m = f.move;
    if (!m) return;
    const s = m.startup;
    const e = m.startup + m.active;
    const frame = f.stateFrame || 0;
    let alpha = 0;
    if (frame >= s && frame < e) alpha = 1;
    else if (frame >= e && frame < e + 5) alpha = 1 - (frame - e) / 5;
    if (alpha <= 0) return;
    const w = f.char.width;

    function arc(cx, cy, r, a0, a1, width, color, a, extra) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = a;
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(cx, cy, r, a0, a1, !!extra);
      ctx.stroke();
      ctx.restore();
    }

    if (f.char.id === 'winfei' && m.anim === 'near1') {
      arc(42 * w, -120, 88, -1.15, 0.45, 14, col.aura, 0.45 * alpha);
      arc(42 * w, -120, 75, -1.05, 0.35, 4, '#fff6df', 0.8 * alpha);
    } else if (f.char.id === 'winfei' && m.anim === 'near2') {
      arc(14 * w, -112, 78, -0.4 + frame * 0.35, 2.1 + frame * 0.35, 11, col.aura2 || col.aura, 0.38 * alpha);
      arc(14 * w, -112, 64, frame * 0.35, 2.2 + frame * 0.35, 4, '#fff6df', 0.65 * alpha);
    } else if (m.anim === 'light') {
      arc(34 * w, -121, 52, -0.95, 0.38, 9, col.aura, 0.5 * alpha);
      arc(34 * w, -121, 44, -0.85, 0.25, 3, '#fff5df', 0.75 * alpha);
    } else if (m.anim === 'heavy') {
      arc(20 * w, -126, 86, -1.25, 0.1, 15, col.aura, 0.45 * alpha);
      arc(20 * w, -126, 77, -1.15, 0.0, 4, '#fff4db', 0.8 * alpha);
    } else if (m.anim === 'airLight') {
      arc(12 * w, -108, 68, -0.2, 1.2, 10, col.aura, 0.45 * alpha);
      arc(12 * w, -108, 59, -0.1, 1.1, 3.2, '#fff5df', 0.8 * alpha);
    } else if (m.anim === 'airHeavy') {
      arc(10 * w, -102, 88, -0.05, 1.35, 14, col.aura, 0.45 * alpha);
      arc(10 * w, -102, 78, 0.05, 1.25, 4, '#fff4db', 0.8 * alpha);
    } else if (m.anim === 'skill') {
      if (f.char.id === 'lin') {
        arc(42 * w, -122, 92, -1.12, 0.4, 18, col.aura, 0.5 * alpha);
        arc(42 * w, -122, 78, -1.02, 0.3, 6, '#fff5d8', 0.85 * alpha);
        arc(42 * w, -122, 60, -0.95, 0.25, 4, col.aura2, 0.55 * alpha);
        const g = ctx.createRadialGradient(102, -122, 0, 102, -122, 34);
        g.addColorStop(0, 'rgba(255, 247, 205, ' + 0.9 * alpha + ')');
        g.addColorStop(0.4, hexA(col.aura, 0.6 * alpha));
        g.addColorStop(1, hexA(col.aura, 0));
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(102, -122, 34, 0, TAU);
        ctx.fill();
        ctx.restore();
      } else if (f.char.id === 'su') {
        const jig = Math.sin(frame * 7.3) * 5;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        const ox = 88 * w;
        const oy = -124;
        const pts = [
          [ox, oy], [ox + 14, oy - 8 + jig], [ox + 24, oy + 4], [ox + 37, oy - 5 - jig * 0.6], [ox + 48, oy]
        ];
        ctx.globalAlpha = 0.8 * alpha;
        ctx.strokeStyle = '#66e8ff';
        ctx.lineWidth = 9;
        ctx.beginPath();
        pts.forEach(function (p, i) { if (i === 0) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]); });
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.stroke();
        const g = ctx.createRadialGradient(ox, oy, 0, ox, oy, 34);
        g.addColorStop(0, 'rgba(230, 253, 255, ' + 0.9 * alpha + ')');
        g.addColorStop(0.5, 'rgba(100, 230, 255, ' + 0.45 * alpha + ')');
        g.addColorStop(1, 'rgba(100, 230, 255, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(ox, oy, 34, 0, TAU);
        ctx.fill();
        ctx.restore();
      } else if (f.char.id === 'shi') {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.5 * alpha;
        ctx.strokeStyle = col.aura;
        ctx.lineWidth = 8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(40 * w, -4, 78, Math.PI * 1.04, Math.PI * 1.96);
        ctx.stroke();
        ctx.globalAlpha = 0.7 * alpha;
        ctx.strokeStyle = '#fff4c9';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(40 * w, -4, 64, Math.PI * 1.06, Math.PI * 1.94);
        ctx.stroke();
        ctx.restore();
      } else if (f.char.id === 'xia') {
        const cyc = (frame - s) % 4;
        if (cyc < 2) {
          arc(30 * w, -120, 52, -0.9, 0.4, 8, col.aura, 0.5 * alpha);
          arc(30 * w, -120, 44, -0.8, 0.3, 3, '#ffffff', 0.8 * alpha);
        } else {
          arc(20 * w, -120, 52, -0.8, 0.45, 8, col.aura, 0.5 * alpha);
          arc(20 * w, -120, 44, -0.7, 0.35, 3, '#ffffff', 0.8 * alpha);
        }
      }
    }
  }

  /* ------------------------------------------------------------------ */
  /*  WINFEI WEAPON / GAS / SWEATPANTS                                   */
  /* ------------------------------------------------------------------ */

  function attackSwingAmount(frame, m) {
    if (frame < m.startup) return smooth(frame / Math.max(1, m.startup));
    if (frame < m.startup + m.active) return 1;
    const r = clamp01((frame - m.startup - m.active) / Math.max(1, m.recovery * 0.72));
    return 1 - smooth(r);
  }

  function drawLiWeapon(ctx, f, pose, t, outline) {
    const state = f.state;
    const m = f.move;
    const hand = pose.armFH;
    const col = f.char.colors;
    const anim = m ? m.anim : '';
    const isIce = anim === 'l_far' || anim === 'l_downfar' || anim === 'l_near1' || anim === 'l_near3';
    const isBurst = anim === 'l_near6';
    const p = m ? attackSwingAmount(f.stateFrame || 0, m) : 0;
    let x = hand[0] + 12;
    let y = hand[1] + 6;
    let angle = -0.18 + Math.sin(t * 3) * 0.03;
    if (state === 'attack' && m) {
      if (/^l_near/.test(anim)) angle = -0.5 + p * 2.1;
      else if (anim === 'l_far' || anim === 'l_downfar') angle = anim === 'l_downfar' ? 0.75 - p * 0.5 : -0.6 + p * 0.6;
      else angle = -0.2 + p * 1.3;
    } else if (state === 'guard' || state === 'guardSkill') {
      angle = -0.45; x = hand[0] + 8; y = hand[1] + 8;
    }

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    const primary = isIce ? (col.ice || '#9df0ff') : (col.fire || '#ff7a3c');
    const secondary = isIce ? (col.iceLight || '#e8fbff') : (col.fireLight || '#ffe082');

    if (isBurst || f.frozen > 0) {
      // dual crystal gauntlet with both elements
      ctx.fillStyle = hexA(col.ice || '#9df0ff', 0.9);
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-4, -6); ctx.lineTo(-12, -34); ctx.lineTo(4, -18); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = hexA(col.fire || '#ff7a3c', 0.92);
      ctx.beginPath();
      ctx.moveTo(4, -6); ctx.lineTo(18, -32); ctx.lineTo(12, -12); ctx.closePath();
      ctx.fill(); ctx.stroke();
    } else {
      // ice/fire crystal blade gauntlet
      ctx.fillStyle = hexA(primary, 0.9);
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(-6, -4);
      ctx.lineTo(-4, -36);
      ctx.lineTo(6, -52);
      ctx.lineTo(14, -30);
      ctx.lineTo(8, -2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = secondary;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(2, -8);
      ctx.lineTo(5, -40);
      ctx.stroke();
      // opposite element spark at the hilt
      circle(ctx, -5, -2, 4.5, hexA(isIce ? (col.fire || '#ff7a3c') : (col.ice || '#9df0ff'), 0.9), outline, 1.8);
    }
    ctx.restore();
    return true;
  }

  function drawLiShell(ctx, f, pose, col, t) {
    const active = f.iceShell > 0;
    const strength = active ? 1 : 0.4;
    ctx.save();
    ctx.translate(0, -96);
    ctx.globalCompositeOperation = 'lighter';
    const pulse = 0.94 + 0.06 * Math.sin(t * 8);
    const ice = col.ice || '#9df0ff';
    const g = ctx.createRadialGradient(0, 0, 8, 0, 0, 108);
    g.addColorStop(0, hexA(ice, 0.12 * strength));
    g.addColorStop(0.62, hexA(ice, 0.16 * strength));
    g.addColorStop(1, hexA(ice, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, 78 * pulse, 110 * pulse, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = hexA(ice, (active ? 0.8 : 0.3) * strength);
    ctx.lineWidth = 3.4;
    for (let i = 0; i < 6; i++) {
      const a = t * 0.7 + i * TAU / 6;
      const cx = Math.cos(a) * 70 * pulse;
      const cy = Math.sin(a) * 98 * pulse;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a + 0.35) * 18, cy + Math.sin(a + 0.35) * 18 + 14);
      ctx.lineTo(cx + Math.cos(a - 0.35) * 12, cy + Math.sin(a - 0.35) * 12 + 24);
      ctx.closePath();
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawWinfeiWeapon(ctx, f, pose, t, outline) {
    if (f.weaponOut) return false;
    const state = f.state;
    if (state === 'ko') return false;
    const hand = pose.armFH;
    if (f.ultSinging) {
      Art.drawDabaoBottle(ctx, 35, -136, 0.76, -0.66, {});
      return true;
    }
    let x = hand[0] + 15;
    let y = hand[1] + 8;
    let angle = -0.05 + Math.sin(t * 3.1) * 0.02;
    const scale = 0.86;
    if (state === 'attack' && f.move) {
      const m = f.move;
      const p = attackSwingAmount(f.stateFrame || 0, m);
      switch (m.anim) {
        case 'light':
          angle = -0.12 + p * 1.22; x = hand[0] + 13; y = hand[1] + 7; break;
        case 'heavy':
          angle = 0.22 - p * 1.25; x = hand[0] + 10; y = hand[1] + 7; break;
        case 'airLight':
          angle = 0.62 + p * 0.55; x = hand[0] + 12; y = hand[1] + 6; break;
        case 'airHeavy':
          angle = -0.35 + p * 1.9; x = hand[0] + 9; y = hand[1] + 4; break;
        case 'near1':
          angle = -0.28 + p * 2.6; x = hand[0] + 8; y = hand[1] + 4; break;
        case 'near2':
          angle = 1.45; x = hand[0] + 7; y = hand[1]; break;
        case 'far':
          angle = -0.38 + p * 1.02; x = hand[0] + 8; y = hand[1] + 4; break;
        default: break;
      }
    } else if (state === 'guard' || state === 'guardSkill') {
      x = hand[0] + 10; y = hand[1] + 10; angle = -0.2;
    } else if (state === 'hit') {
      x = hand[0] + 13; y = hand[1] + 9; angle = 0.14;
    } else if (state === 'run') {
      x = hand[0] + 14; y = hand[1] + 7; angle = -0.15 + Math.sin(t * 11) * 0.05;
    } else if (state === 'dash') {
      x = hand[0] + 8; y = hand[1] + 3; angle = 0.95;
    } else if (state === 'jump') {
      x = hand[0] + 13; y = hand[1] + 6; angle = -0.25;
    }
    Art.drawDabaoBottle(ctx, x, y, scale, angle, {});
    return true;
  }

  function drawGasAura(ctx, f, pose, col, t) {
    const active = f.gasGuard > 0;
    const strength = active ? 1 : 0.45;
    ctx.save();
    ctx.translate(0, -94);
    ctx.globalCompositeOperation = 'lighter';
    const pulse = 0.92 + 0.08 * Math.sin(t * 9);
    const g = ctx.createRadialGradient(0, 0, 8, 0, 0, 100);
    g.addColorStop(0, hexA(col.gas || col.scent || '#9ff7e6', 0.15 * strength));
    g.addColorStop(0.6, hexA(col.scent || col.gas || '#8df5dd', 0.16 * strength));
    g.addColorStop(1, hexA(col.gas || col.scent || '#9ff7e6', 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, 72 * pulse, 102 * pulse, 0, 0, TAU);
    ctx.fill();
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const phase = t * 3.2 + i * 2.1;
      ctx.strokeStyle = hexA(i % 2 ? (col.accent2 || '#ff86b7') : (col.gas || col.scent || '#9ff7e6'), (active ? 0.55 : 0.24) * strength);
      ctx.lineWidth = 4.3 - i * 0.6;
      ctx.beginPath();
      ctx.ellipse(0, (i - 1) * 14, 58 * pulse, 88 * pulse, -0.18 + i * 0.2, phase, phase + Math.PI * 1.2);
      ctx.stroke();
    }
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? -1 : 1;
      const cy = -18 + i * 38 + Math.sin(t * 2.6 + i) * 6;
      ctx.strokeStyle = hexA(col.gas || col.scent || '#9ff7e6', (active ? 0.7 : 0.35) * strength);
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(side * (44 + Math.sin(t * 3 + i) * 4), cy, 12, t * 1.3 + i, t * 1.3 + i + 4.4);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawPantStripe(ctx, hip, knee, foot, color, alpha, dx) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(hip[0] + dx, hip[1] + 7);
    ctx.lineTo(knee[0] + dx, knee[1]);
    ctx.lineTo(foot[0] + dx + 1.5, foot[1] - 12);
    ctx.stroke();
    ctx.restore();
  }

  /* ------------------------------------------------------------------ */
  /*  FIGHTER                                                            */
  /* ------------------------------------------------------------------ */

  Art.drawFighter = function (ctx, f, opts) {
    opts = opts || {};
    const c = f.char;
    const col = c.colors;
    const t = opts.time != null ? opts.time : (f.animTime || 0);
    const charScale = opts.scale != null ? opts.scale : c.scale;
    const w = c.width;
    const ghost = !!opts.ghost;
    const outline = ghost ? col.aura : (f.flash > 0 ? '#fff6e8' : col.outline);

    // shadow on the rooftop
    if (opts.shadow !== false && !ghost) {
      const air = Math.max(0, SBKD.GROUND_Y - f.y);
      const k = Math.max(0.36, 1 - air / 520);
      ctx.save();
      ctx.globalAlpha = Math.max(0.08, 0.33 * k);
      ctx.fillStyle = '#09051b';
      ctx.beginPath();
      ctx.ellipse(f.x, SBKD.GROUND_Y + 4, 47 * c.scale * k, 10 * c.scale * k, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    const pose = computePose(f, t);

    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.scale(f.facing, 1);
    ctx.scale(charScale, charScale);
    ctx.globalAlpha = ghost ? (opts.alpha || 0.28) : (opts.alpha != null ? opts.alpha : 1);

    if (f.state === 'ko') {
      if (f.onGround || f.y >= SBKD.GROUND_Y - 2) {
        ctx.translate(0, -24);
        ctx.rotate(-1.22);
        ctx.translate(0, 20);
      } else {
        ctx.translate(0, -70);
        ctx.rotate(-0.7 * Math.min(1, (f.stateFrame || 0) / 18));
        ctx.translate(0, 70);
      }
    } else if (c.id === 'winfei' && f.state === 'attack' && f.moveId === 'near2' && f.move) {
      const m = f.move;
      if ((f.stateFrame || 0) > m.startup) {
        const prog = clamp01(((f.stateFrame || 0) - m.startup) / Math.max(1, m.active));
        ctx.translate(0, -96);
        ctx.rotate(prog * Math.PI * 4);
        ctx.translate(0, 96);
      }
    }

    const bob = pose.bob;
    const hipX = pose.hipX;
    const hx = 2 + hipX * 0.55 + pose.headX;
    const hy = -150 + bob + pose.headY;
    const shoulderF = [20 * w + hipX * 0.7, -116 + bob];
    const shoulderB = [-20 * w + hipX * 0.7, -116 + bob];
    const hipF = [10 * w + hipX, -66 + bob];
    const hipB = [-10 * w + hipX, -66 + bob];
    const headX = hx;
    const headY = hy;

    if (!ghost) drawAura(ctx, f, pose, col, t);

    drawBackAccessories(ctx, f, pose, t, outline);

    // back arm
    drawArm(ctx, shoulderB, pose.armBE, pose.armBH, col, outline, true, c);

    // legs
    drawLimb(ctx, hipB, pose.legBK, pose.legBF, 14, col.pants, outline);
    if (c.id === 'winfei') drawPantStripe(ctx, hipB, pose.legBK, pose.legBF, col.stripe || '#eef2ff', 0.55, -3.5);
    drawShoe(ctx, pose.legBF, col, outline);
    drawLimb(ctx, hipF, pose.legFK, pose.legFF, 14.5, col.pants, outline);
    if (c.id === 'winfei') drawPantStripe(ctx, hipF, pose.legFK, pose.legFF, col.stripe || '#eef2ff', 0.9, 3.5);
    drawShoe(ctx, pose.legFF, col, outline);

    // neck
    ctx.fillStyle = col.skinShade;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 3.5;
    rrPath(ctx, headX - 8, headY + 18, 16, 18, 6);
    ctx.fill();
    ctx.stroke();

    drawTorso(ctx, f, pose, outline);
    drawFace(ctx, c, headX, headY, pose, t);
    drawScarf(ctx, f, pose, outline);
    drawHair(ctx, c, headX, headY, pose, t, outline);

    // front arm
    drawArm(ctx, shoulderF, pose.armFE, pose.armFH, col, outline, false, c);

    if (c.id === 'winfei' && !opts.noWeapon) {
      const weaponDrawn = drawWinfeiWeapon(ctx, f, pose, t, outline);
      if (weaponDrawn) drawHand(ctx, pose.armFH, col, outline, 8.6);
      if (f.ultSinging || f.state === 'guardSkill' || f.gasGuard > 0) drawGasAura(ctx, f, pose, col, t);
    }

    if (c.id === 'lixian') {
      if (!opts.noWeapon) {
        drawLiWeapon(ctx, f, pose, t, outline);
        drawHand(ctx, pose.armFH, col, outline, 8.6);
      }
      if (f.frozen > 0 || f.iceShell > 0 || f.state === 'guardSkill') drawLiShell(ctx, f, pose, col, t);
    }

    if (f.state === 'guard') drawShield(ctx, f, pose, col, t);
    if (!ghost && !opts.noSwoosh) drawSwoosh(ctx, f, pose, col);

    ctx.restore();
  };

  /* ------------------------------------------------------------------ */
  /*  PORTRAITS                                                          */
  /* ------------------------------------------------------------------ */

  const PORTRAIT_POSE = {
    bob: 0, hipX: 0, headX: 1, headY: 0,
    armFE: [37, -104], armFH: [34, -129],
    armBE: [-36, -101], armBH: [-25, -125],
    legFK: [14, -34], legFF: [25, 0],
    legBK: [-14, -34], legBF: [-26, 0],
    eye: 'normal', mouth: 'smile'
  };

  function fakeFighter(char) {
    return {
      char: char, x: 0, y: 0, facing: 1, state: 'idle',
      stateFrame: 0, stateDur: 0, vy: 0, move: null, moveId: null, flash: 0,
      onGround: true, ultSinging: false, gasGuard: 0, weaponOut: false
    };
  }

  Art.drawPortrait = function (canvas, charId, opts) {
    opts = opts || {};
    const c = SBKD.CHARACTERS[charId];
    if (!c) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    const variant = opts.variant || 'preview';
    const idx = (SBKD.CHARACTER_IDS || []).indexOf(charId);

    ctx.save();
    ctx.clearRect(0, 0, w, h);
    const transparent = variant === 'cast' || !!opts.transparent;
    Art.drawPortraitBackground(ctx, w, h, c, { transparent: transparent });

    let scale = 1;
    let feetY = h;
    let x = w / 2;
    let targetHead = 0.45;

    if (variant === 'card') {
      scale = (h / 142) * 1.04;
      targetHead = 0.47;
      feetY = h * targetHead + 150 * scale;
    } else if (variant === 'face') {
      scale = (h / 90) * 0.72;
      targetHead = 0.5;
      feetY = h * targetHead + 150 * scale;
    } else if (variant === 'cast') {
      scale = Math.min(w / 190, h / 310) * 1.34;
      feetY = h - 10;
      x = w / 2 + 2;
    } else {
      // large preview
      scale = (Math.min(w, h) / 250) * 1.76;
      targetHead = 0.45;
      feetY = h * targetHead + 150 * scale;
      x = w / 2 + 2;
    }

    const fake = fakeFighter(c);
    fake.x = x;
    fake.y = feetY;
    Art.drawFighter(ctx, fake, {
      scale: scale,
      shadow: false,
      noSwoosh: true,
      time: opts.time != null ? opts.time : 0.8 + (idx >= 0 ? idx * 0.43 : 0)
    });

    if (variant === 'preview') {
      const g = ctx.createLinearGradient(0, h * 0.72, 0, h);
      g.addColorStop(0, 'rgba(12, 9, 30, 0)');
      g.addColorStop(1, 'rgba(12, 9, 30, 0.7)');
      ctx.fillStyle = g;
      ctx.fillRect(0, h * 0.72, w, h * 0.28);
    }
    ctx.restore();
  };

  // expose a couple of helpers that app/engine might use
  Art.computePose = computePose;
})();
