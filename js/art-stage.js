(function () {
  'use strict';

  const SBKD = (window.SBKD = window.SBKD || {});
  const Art = (SBKD.Art = SBKD.Art || {});
  const W = SBKD.WIDTH;
  const H = SBKD.HEIGHT;
  const TAU = Math.PI * 2;

  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  function rr(ctx, x, y, w, h, r) {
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

  function seeded(seed) {
    let s = seed >>> 0;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function star(ctx, cx, cy, spikes, outer, inner, rot) {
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

  Art.helpers = { rr, star };

  /* ------------------------------------------------------------------ */
  /*  STAGE                                                              */
  /* ------------------------------------------------------------------ */

  function drawSkyBase(ctx) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#0d1033');
    g.addColorStop(0.24, '#271b54');
    g.addColorStop(0.43, '#59295f');
    g.addColorStop(0.58, '#a33e61');
    g.addColorStop(0.7, '#ef6f58');
    g.addColorStop(0.8, '#ff9d5e');
    g.addColorStop(0.9, '#ffc477');
    g.addColorStop(1, '#ffd18b');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    const rnd = seeded(41);
    for (let i = 0; i < 90; i++) {
      const x = rnd() * W;
      const y = rnd() * 280;
      const r = 0.5 + rnd() * 1.5;
      ctx.globalAlpha = 0.12 + rnd() * 0.6 * (1 - y / 360);
      ctx.fillStyle = i % 5 === 0 ? '#ffe2b0' : '#fff7e7';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // thin, still evening clouds
    ctx.save();
    ctx.fillStyle = 'rgba(255, 188, 144, 0.22)';
    rr(ctx, 80, 248, 320, 9, 5);
    ctx.fill();
    rr(ctx, 180, 252, 180, 6, 3);
    ctx.fill();
    rr(ctx, 520, 184, 250, 7, 4);
    ctx.fill();
    rr(ctx, 640, 190, 140, 5, 3);
    ctx.fill();
    rr(ctx, 1010, 264, 250, 8, 4);
    ctx.fill();
    ctx.restore();

    // the evening sun
    const sx = 956;
    const sy = 404;
    const sg = ctx.createRadialGradient(sx, sy, 10, sx, sy, 330);
    sg.addColorStop(0, 'rgba(255, 247, 208, 0.95)');
    sg.addColorStop(0.22, 'rgba(255, 220, 145, 0.7)');
    sg.addColorStop(0.52, 'rgba(255, 145, 95, 0.24)');
    sg.addColorStop(1, 'rgba(255, 120, 90, 0)');
    ctx.fillStyle = sg;
    ctx.fillRect(sx - 340, sy - 340, 680, 680);

    ctx.save();
    ctx.beginPath();
    ctx.arc(sx, sy, 113, 0, TAU);
    ctx.clip();
    const disk = ctx.createLinearGradient(0, sy - 113, 0, sy + 113);
    disk.addColorStop(0, '#fffbe2');
    disk.addColorStop(0.5, '#ffeaa8');
    disk.addColorStop(1, '#ffc273');
    ctx.fillStyle = disk;
    ctx.fillRect(sx - 120, sy - 120, 240, 240);
    ctx.fillStyle = 'rgba(205, 84, 102, 0.52)';
    const bands = [
      [-36, 5], [-12, 8], [16, 5], [38, 10], [60, 7]
    ];
    bands.forEach(function (b) {
      ctx.fillRect(sx - 120, sy + b[0], 240, b[1]);
    });
    ctx.restore();

    ctx.strokeStyle = 'rgba(255, 240, 196, 0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx, sy, 114, 0, TAU);
    ctx.stroke();

    // warm horizon haze
    const haze = ctx.createLinearGradient(0, 440, 0, 600);
    haze.addColorStop(0, 'rgba(255, 168, 105, 0)');
    haze.addColorStop(0.6, 'rgba(255, 161, 104, 0.12)');
    haze.addColorStop(1, 'rgba(70, 33, 80, 0.25)');
    ctx.fillStyle = haze;
    ctx.fillRect(0, 440, W, 160);
  }

  function drawSkyline(ctx) {
    const rnd = seeded(90210);
    const base = 600;

    // far row
    let x = -24;
    while (x < W + 30) {
      const bw = 44 + rnd() * 76;
      const bh = 58 + rnd() * 128;
      const by = base - bh;
      ctx.fillStyle = rnd() > 0.5 ? '#4c2c5f' : '#573064';
      ctx.globalAlpha = 0.86;
      ctx.fillRect(x, by, bw, bh);
      ctx.globalAlpha = 1;
      if (rnd() > 0.55) {
        ctx.fillStyle = 'rgba(43, 24, 68, 0.95)';
        ctx.fillRect(x + bw * 0.5 - 1, by - 14 - rnd() * 18, 2, 30);
      }
      for (let wy = by + 12; wy < base - 14; wy += 17) {
        for (let wx = x + 8; wx < x + bw - 8; wx += 13) {
          if (rnd() > 0.55) {
            ctx.fillStyle = rnd() > 0.4 ? 'rgba(255, 198, 128, 0.55)' : 'rgba(143, 223, 255, 0.42)';
            ctx.fillRect(wx, wy, 5, 7);
          }
        }
      }
      x += bw + 5 + rnd() * 12;
    }

    // near row
    const rnd2 = seeded(7731);
    x = -30;
    while (x < W + 40) {
      const bw = 64 + rnd2() * 96;
      const bh = 86 + rnd2() * 140;
      const by = base - bh;
      const grad = ctx.createLinearGradient(0, by, 0, base);
      grad.addColorStop(0, '#35214c');
      grad.addColorStop(1, '#221637');
      ctx.fillStyle = grad;
      ctx.fillRect(x, by, bw, bh);
      ctx.fillStyle = 'rgba(255, 156, 108, 0.15)';
      ctx.fillRect(x, by, bw, 2);
      for (let wy = by + 13; wy < base - 16; wy += 20) {
        for (let wx = x + 9; wx < x + bw - 9; wx += 16) {
          const lit = rnd2() > 0.58;
          ctx.fillStyle = lit
            ? (rnd2() > 0.35 ? 'rgba(255, 195, 122, 0.62)' : 'rgba(255, 231, 178, 0.48)')
            : 'rgba(19, 13, 39, 0.55)';
          ctx.fillRect(wx, wy, 7, 9);
        }
      }
      if (rnd2() > 0.7) {
        ctx.strokeStyle = 'rgba(255, 186, 128, 0.25)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x + bw * 0.3, by);
        ctx.lineTo(x + bw * 0.3, by - 26);
        ctx.lineTo(x + bw * 0.3 + 22, by - 26);
        ctx.stroke();
      }
      x += bw + 3 + rnd2() * 15;
    }

    // school building on the left
    const sg = ctx.createLinearGradient(0, 330, 0, 600);
    sg.addColorStop(0, '#3b254f');
    sg.addColorStop(1, '#241737');
    ctx.fillStyle = sg;
    ctx.fillRect(0, 338, 196, 262);
    ctx.fillStyle = 'rgba(255, 170, 115, 0.22)';
    ctx.fillRect(0, 334, 206, 7);
    ctx.fillStyle = '#1b1233';
    ctx.fillRect(0, 338, 196, 8);
    // rooftop stairwell
    ctx.fillStyle = '#2d1d44';
    ctx.fillRect(118, 280, 78, 58);
    ctx.fillStyle = 'rgba(255, 171, 116, 0.25)';
    ctx.fillRect(116, 278, 82, 5);
    // school windows
    const sr = seeded(313);
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col < 4; col++) {
        const wx = 20 + col * 43;
        const wy = 364 + row * 42;
        const lit = sr() > 0.42;
        ctx.fillStyle = lit ? 'rgba(255, 203, 134, 0.62)' : 'rgba(20, 14, 43, 0.66)';
        rr(ctx, wx, wy, 28, 27, 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(15, 10, 35, 0.5)';
        ctx.fillRect(wx + 13, wy, 2, 27);
        ctx.fillRect(wx, wy + 13, 28, 2);
      }
    }
    // a tiny school emblem
    ctx.save();
    ctx.translate(74, 556);
    ctx.fillStyle = 'rgba(255, 210, 150, 0.28)';
    ctx.font = '900 22px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('三班', 0, 0);
    ctx.restore();

    // horizon shadow
    const hg = ctx.createLinearGradient(0, 480, 0, 600);
    hg.addColorStop(0, 'rgba(20, 13, 43, 0)');
    hg.addColorStop(1, 'rgba(20, 13, 43, 0.86)');
    ctx.fillStyle = hg;
    ctx.fillRect(0, 480, W, 120);
  }

  function drawWaterTank(ctx, x, y, w, h) {
    ctx.save();
    ctx.strokeStyle = '#1a1433';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x + 22, y + h - 8);
    ctx.lineTo(x + 8, y + h + 120);
    ctx.moveTo(x + w - 22, y + h - 8);
    ctx.lineTo(x + w - 8, y + h + 120);
    ctx.moveTo(x + 22, y + h - 8);
    ctx.lineTo(x + w - 8, y + h + 120);
    ctx.moveTo(x + w - 22, y + h - 8);
    ctx.lineTo(x + 8, y + h + 120);
    ctx.stroke();

    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, '#33264f');
    g.addColorStop(0.42, '#4b365f');
    g.addColorStop(0.7, '#2c2047');
    g.addColorStop(1, '#18142f');
    rr(ctx, x, y, w, h, 16);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#15102b';
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(x + w / 2, y + 4, w / 2, 16, 0, 0, TAU);
    ctx.fillStyle = '#211737';
    ctx.fill();
    ctx.strokeStyle = '#120e26';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 171, 124, 0.24)';
    ctx.lineWidth = 3;
    for (let yy = y + 32; yy < y + h - 12; yy += 24) {
      ctx.beginPath();
      ctx.moveTo(x + 9, yy);
      ctx.lineTo(x + w - 9, yy);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255, 169, 115, 0.24)';
    rr(ctx, x + 12, y + 22, 9, h - 42, 5);
    ctx.fill();
    ctx.font = '900 26px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255, 226, 184, 0.42)';
    ctx.fillText('3', x + w / 2, y + h / 2 + 16);
    ctx.restore();
  }

  function drawAC(ctx, x, y, w, h) {
    ctx.save();
    ctx.fillStyle = 'rgba(10, 7, 25, 0.35)';
    rr(ctx, x + 6, y + 8, w, h, 9);
    ctx.fill();
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, '#4b3a62');
    g.addColorStop(1, '#2b2045');
    rr(ctx, x, y, w, h, 9);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = '#17112d';
    ctx.lineWidth = 4;
    ctx.stroke();

    // fan grill
    ctx.save();
    ctx.beginPath();
    ctx.arc(x + 33, y + h / 2, 23, 0, TAU);
    ctx.fillStyle = '#1b1433';
    ctx.fill();
    ctx.strokeStyle = '#0e0b21';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.clip();
    ctx.strokeStyle = 'rgba(255, 184, 130, 0.26)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.arc(x + 33, y + h / 2, 6 + i * 5, 0, TAU);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(x + 10, y + h / 2);
    ctx.lineTo(x + 56, y + h / 2);
    ctx.moveTo(x + 33, y + h / 2 - 23);
    ctx.lineTo(x + 33, y + h / 2 + 23);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = 'rgba(255, 185, 130, 0.28)';
    for (let i = 0; i < 4; i++) {
      rr(ctx, x + 65, y + 19 + i * 9, 22, 4, 2);
      ctx.fill();
    }
    ctx.fillStyle = '#1a1433';
    ctx.fillRect(x + 20, y + h, 5, 18);
    ctx.fillRect(x + w - 28, y + h, 5, 18);
    ctx.restore();
  }

  function drawBanner(ctx) {
    ctx.save();
    ctx.translate(238, 512);
    ctx.rotate(-0.024);
    ctx.strokeStyle = '#18122d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-106, -45);
    ctx.lineTo(-92, -69);
    ctx.moveTo(106, -45);
    ctx.lineTo(92, -69);
    ctx.stroke();

    ctx.fillStyle = 'rgba(9, 6, 23, 0.35)';
    rr(ctx, -112, -46, 224, 92, 6);
    ctx.fill();

    const g = ctx.createLinearGradient(0, -50, 0, 46);
    g.addColorStop(0, '#f15a54');
    g.addColorStop(0.5, '#cf3549');
    g.addColorStop(1, '#a7253d');
    rr(ctx, -112, -50, 224, 92, 6);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#6f1830';
    ctx.stroke();

    // cloth folds
    ctx.strokeStyle = 'rgba(70, 12, 35, 0.24)';
    ctx.lineWidth = 5;
    [-72, -24, 24, 72].forEach(function (x) {
      ctx.beginPath();
      ctx.moveTo(x, -45);
      ctx.quadraticCurveTo(x + 6, 0, x, 37);
      ctx.stroke();
    });

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 38px "Microsoft YaHei", "PingFang SC", "Noto Sans SC", sans-serif';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(82, 16, 34, 0.8)';
    ctx.strokeText('三班必胜', 0, -7);
    const tg = ctx.createLinearGradient(0, -28, 0, 18);
    tg.addColorStop(0, '#fff3b0');
    tg.addColorStop(1, '#ffc453');
    ctx.fillStyle = tg;
    ctx.fillText('三班必胜', 0, -7);
    ctx.font = '700 11px Verdana, sans-serif';
    ctx.fillStyle = 'rgba(255, 232, 176, 0.85)';
    ctx.fillText('CLASS 3  ·  NEVER GIVE UP', 0, 26);

    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255, 224, 150, 0.5)';
    rr(ctx, -105, -43, 210, 78, 4);
    ctx.stroke();
    ctx.restore();
  }

  function drawFloor(ctx) {
    const top = 588;
    const fg = ctx.createLinearGradient(0, top, 0, H);
    fg.addColorStop(0, '#40294b');
    fg.addColorStop(0.3, '#2c1e42');
    fg.addColorStop(1, '#151127');
    ctx.fillStyle = fg;
    ctx.fillRect(0, top, W, H - top);

    ctx.fillStyle = 'rgba(255, 188, 125, 0.5)';
    ctx.fillRect(0, top, W, 3);
    ctx.fillStyle = 'rgba(10, 7, 23, 0.55)';
    ctx.fillRect(0, top + 3, W, 4);

    // perspective seams
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 186, 134, 0.08)';
    ctx.lineWidth = 2;
    for (let k = -7; k <= 7; k++) {
      ctx.beginPath();
      ctx.moveTo(640 + k * 82, top + 4);
      ctx.lineTo(640 + k * 225, H);
      ctx.stroke();
    }
    [622, 660, 708].forEach(function (y) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    });

    // floor emblem
    ctx.save();
    ctx.translate(640, 660);
    ctx.transform(1, 0, -0.26, 0.55, 0, 0);
    ctx.font = '900 92px "Arial Black", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255, 199, 139, 0.075)';
    ctx.fillText('CLASS 3', 0, 0);
    ctx.restore();

    // cracks
    ctx.strokeStyle = 'rgba(8, 6, 22, 0.42)';
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(86, 646);
    ctx.lineTo(120, 652);
    ctx.lineTo(136, 664);
    ctx.lineTo(172, 668);
    ctx.moveTo(1082, 618);
    ctx.lineTo(1050, 626);
    ctx.lineTo(1040, 640);
    ctx.lineTo(1002, 648);
    ctx.moveTo(760, 680);
    ctx.lineTo(792, 688);
    ctx.lineTo(800, 700);
    ctx.lineTo(832, 706);
    ctx.stroke();

    // soft reflection puddle
    ctx.globalAlpha = 0.12;
    ctx.fillStyle = '#8ed9ff';
    ctx.beginPath();
    ctx.ellipse(288, 672, 118, 18, -0.05, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#ffab74';
    ctx.beginPath();
    ctx.ellipse(992, 690, 96, 14, 0.04, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function drawRailing(ctx) {
    const topY = 438;
    const bottomY = 588;
    ctx.save();

    // chain-link mesh, low contrast
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, topY + 22, W, bottomY - topY - 22);
    ctx.clip();
    ctx.strokeStyle = 'rgba(255, 220, 192, 0.055)';
    ctx.lineWidth = 1.5;
    for (let x = -160; x < W + 160; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x, topY + 20);
      ctx.lineTo(x + 130, bottomY);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x, bottomY);
      ctx.lineTo(x - 130, topY + 20);
      ctx.stroke();
    }
    ctx.restore();

    // horizontal rails
    [topY + 24, topY + 62, topY + 104].forEach(function (y, i) {
      ctx.strokeStyle = i === 0 ? '#231a3c' : 'rgba(26, 20, 48, 0.8)';
      ctx.lineWidth = i === 0 ? 5 : 3;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 181, 126, 0.18)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, y - 2);
      ctx.lineTo(W, y - 2);
      ctx.stroke();
    });

    // posts
    for (let x = 36; x <= W - 20; x += 164) {
      const g = ctx.createLinearGradient(x - 5, 0, x + 5, 0);
      g.addColorStop(0, '#1a1432');
      g.addColorStop(0.55, '#2e2249');
      g.addColorStop(1, '#130f27');
      ctx.fillStyle = g;
      ctx.fillRect(x - 5, topY, 10, bottomY - topY);
      ctx.fillStyle = 'rgba(255, 181, 130, 0.2)';
      ctx.fillRect(x - 4, topY, 2, bottomY - topY);
      // base plate
      ctx.fillStyle = '#17122d';
      rr(ctx, x - 12, bottomY - 5, 24, 6, 2);
      ctx.fill();
    }

    // top rail
    ctx.fillStyle = 'rgba(9, 6, 22, 0.4)';
    rr(ctx, 0, topY - 4, W, 16, 7);
    ctx.fill();
    const g = ctx.createLinearGradient(0, topY - 8, 0, topY + 8);
    g.addColorStop(0, '#4a3760');
    g.addColorStop(0.45, '#2a1f46');
    g.addColorStop(1, '#17112d');
    rr(ctx, 0, topY - 8, W, 14, 6);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = '#100c24';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 193, 137, 0.33)';
    ctx.fillRect(0, topY - 6, W, 2);

    ctx.restore();
  }

  function drawFront(ctx) {
    drawWaterTank(ctx, 1082, 306, 122, 112);
    drawAC(ctx, 52, 516, 108, 72);
    drawFloor(ctx);
    drawRailing(ctx);
    drawBanner(ctx);

    // tiny chalk marks / tape on the floor
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 226, 151, 0.2)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(386, 598);
    ctx.lineTo(438, 598);
    ctx.moveTo(1184, 598);
    ctx.lineTo(1228, 598);
    ctx.stroke();
    ctx.restore();
  }

  function drawVignette(ctx) {
    const g = ctx.createRadialGradient(W / 2, H * 0.48, H * 0.32, W / 2, H * 0.5, W * 0.72);
    g.addColorStop(0, 'rgba(8, 5, 22, 0)');
    g.addColorStop(0.72, 'rgba(8, 5, 22, 0.12)');
    g.addColorStop(1, 'rgba(8, 5, 22, 0.55)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    const tg = ctx.createLinearGradient(0, 0, 0, 170);
    tg.addColorStop(0, 'rgba(8, 6, 24, 0.68)');
    tg.addColorStop(1, 'rgba(8, 6, 24, 0)');
    ctx.fillStyle = tg;
    ctx.fillRect(0, 0, W, 170);
    const bg = ctx.createLinearGradient(0, H - 90, 0, H);
    bg.addColorStop(0, 'rgba(8, 5, 20, 0)');
    bg.addColorStop(1, 'rgba(8, 5, 20, 0.48)');
    ctx.fillStyle = bg;
    ctx.fillRect(0, H - 90, W, 90);
  }

  function drawCloud(ctx, x, y, scale, color, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(-90, 0, 80, 22, 0, 0, TAU);
    ctx.ellipse(-30, -18, 66, 34, 0, 0, TAU);
    ctx.ellipse(42, -8, 74, 28, 0, 0, TAU);
    ctx.ellipse(112, 4, 72, 18, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 194, 145, 0.35)';
    ctx.beginPath();
    ctx.ellipse(-20, 12, 150, 10, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  Art.prepareStage = function () {
    if (Art._stage) return;
    const sky = makeCanvas(W, H);
    drawSkyBase(sky.getContext('2d'));
    const skyline = makeCanvas(W, H);
    drawSkyline(skyline.getContext('2d'));
    const front = makeCanvas(W, H);
    drawFront(front.getContext('2d'));
    Art._stage = { sky: sky, skyline: skyline, front: front };
  };

  Art.drawStage = function (ctx, time) {
    Art.prepareStage();
    const s = Art._stage;
    ctx.drawImage(s.sky, 0, 0);

    // breathing sun glow
    const pulse = 0.5 + 0.5 * Math.sin(time * 0.55);
    const sx = 956;
    const sy = 404;
    const glow = ctx.createRadialGradient(sx, sy, 90, sx, sy, 300 + pulse * 30);
    glow.addColorStop(0, 'rgba(255, 226, 154, ' + (0.18 + pulse * 0.07) + ')');
    glow.addColorStop(0.5, 'rgba(255, 150, 98, 0.1)');
    glow.addColorStop(1, 'rgba(255, 120, 90, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sx - 360, sy - 360, 720, 720);

    // drifting clouds
    const clouds = [
      { x: 110, y: 196, s: 1.25, c: '#ff9d86', a: 0.5, v: 7 },
      { x: 590, y: 132, s: 0.8, c: '#ffbd99', a: 0.34, v: 4 },
      { x: 850, y: 250, s: 1.08, c: '#ff8c8c', a: 0.3, v: 10 },
      { x: 300, y: 324, s: 0.7, c: '#ffd2a4', a: 0.28, v: 14 }
    ];
    for (let i = 0; i < clouds.length; i++) {
      const c = clouds[i];
      const x = ((c.x + time * c.v) % (W + 600)) - 300;
      drawCloud(ctx, x, c.y + Math.sin(time * 0.4 + i) * 4, c.s, c.c, c.a);
    }

    // birds
    ctx.save();
    ctx.strokeStyle = 'rgba(42, 22, 58, 0.62)';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const bx = ((time * (20 + i * 5) + 420 + i * 90) % (W + 260)) - 130;
      const by = 236 + i * 24 + Math.sin(time * 1.1 + i) * 6;
      const wing = 8 + Math.sin(time * 5 + i * 2) * 2;
      ctx.beginPath();
      ctx.moveTo(bx - wing, by);
      ctx.quadraticCurveTo(bx - wing * 0.4, by - wing * 0.7, bx, by);
      ctx.quadraticCurveTo(bx + wing * 0.4, by - wing * 0.7, bx + wing, by);
      ctx.stroke();
    }
    ctx.restore();

    ctx.drawImage(s.skyline, 0, 0);
    ctx.drawImage(s.front, 0, 0);

    // dust motes catching the sunset
    ctx.save();
    for (let i = 0; i < 24; i++) {
      const x = ((i * 191 + Math.sin(time * 0.5 + i) * 26 + W) % W);
      const y = 350 + ((i * 67 + time * (7 + (i % 4) * 2)) % 260);
      const a = 0.08 + 0.16 * (0.5 + 0.5 * Math.sin(time * 1.4 + i * 1.7));
      ctx.globalAlpha = a;
      ctx.fillStyle = i % 3 === 0 ? '#ffe7b6' : '#ffb780';
      ctx.beginPath();
      ctx.arc(x, y, 1 + (i % 3) * 0.7, 0, TAU);
      ctx.fill();
    }
    ctx.restore();

    // drifting warm petals
    ctx.save();
    for (let i = 0; i < 9; i++) {
      const x = ((i * 163 + time * (12 + (i % 3) * 5)) % (W + 160)) - 80;
      const y = 330 + ((i * 97 + time * (24 + (i % 4) * 7)) % 330);
      const sway = Math.sin(time * 1.2 + i * 1.4) * 22;
      ctx.save();
      ctx.translate(x + sway, y);
      ctx.rotate(time * (0.5 + (i % 3) * 0.25) + i);
      ctx.globalAlpha = 0.22 + 0.14 * Math.sin(time * 1.8 + i);
      ctx.fillStyle = i % 2 ? '#ffcf95' : '#ff9a7c';
      ctx.beginPath();
      ctx.ellipse(0, 0, 8, 3.2, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    drawVignette(ctx);
  };

  /* ------------------------------------------------------------------ */
  /*  PORTRAIT BACKGROUND                                                */
  /* ------------------------------------------------------------------ */

  Art.drawPortraitBackground = function (ctx, w, h, char, opts) {
    opts = opts || {};
    const col = char.colors;
    if (opts.transparent) {
      ctx.clearRect(0, 0, w, h);
      const g = ctx.createRadialGradient(w * 0.5, h * 0.52, 4, w * 0.5, h * 0.52, w * 0.7);
      g.addColorStop(0, hexA(col.aura, 0.34));
      g.addColorStop(0.55, hexA(col.accent, 0.12));
      g.addColorStop(1, hexA(col.accent, 0));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      // slashes
      ctx.save();
      ctx.globalAlpha = 0.22;
      ctx.fillStyle = col.accent;
      ctx.beginPath();
      ctx.moveTo(w * 0.04, h * 0.9);
      ctx.lineTo(w * 0.2, h * 0.9);
      ctx.lineTo(w * 0.38, h * 0.5);
      ctx.lineTo(w * 0.22, h * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      return;
    }

    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#1b1638');
    g.addColorStop(0.55, col.jacketDark);
    g.addColorStop(1, col.jacket);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // sunburst
    ctx.save();
    ctx.translate(w * 0.55, h * 0.6);
    ctx.rotate(-0.45);
    const r = Math.max(w, h) * 1.5;
    for (let i = -8; i < 8; i += 2) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, r, i * 0.22, (i + 1) * 0.22);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // big class number
    ctx.save();
    ctx.font = 'italic 900 ' + Math.floor(h * 0.86) + 'px "Arial Black", Impact, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
    ctx.fillText('3', w * 1.04, h * 0.9);
    ctx.restore();

    // accent diagonal
    ctx.save();
    ctx.globalAlpha = 0.26;
    ctx.fillStyle = col.accent;
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(w * 0.32, h);
    ctx.lineTo(w * 0.1, 0);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // halftone corner
    ctx.save();
    ctx.fillStyle = hexA(col.accent2, 0.2);
    const cols = Math.ceil(w / 14);
    const rows = Math.ceil(h / 14);
    for (let yy = 0; yy < rows; yy++) {
      for (let xx = 0; xx < cols; xx++) {
        const px = xx * 14 + 5;
        const py = yy * 14 + 5;
        const inCorner = px > w * 0.62 || py > h * 0.7;
        if (!inCorner) continue;
        const fade = (px / w) * 0.5 + (py / h) * 0.5;
        if (fade < 0.8) continue;
        ctx.beginPath();
        ctx.arc(px, py, 1.8, 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();

    // top-left / inner frame
    ctx.strokeStyle = hexA(col.accent, 0.45);
    ctx.lineWidth = 3;
    rr(ctx, 8, 8, w - 16, h - 16, 10);
    ctx.stroke();
  };

  function hexA(hex, a) {
    if (!hex) return 'rgba(255,255,255,' + a + ')';
    let h = hex.replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    const n = parseInt(h, 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }
  Art.hexA = hexA;

  /* ------------------------------------------------------------------ */
  /*  DABAO SOD BOTTLE (win飞's weapon)                                  */
  /* ------------------------------------------------------------------ */

  Art.drawDabaoBottle = function (ctx, x, y, scale, angle, opts) {
    opts = opts || {};
    const s = scale == null ? 0.9 : scale;
    const OUT = '#161226';
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle || 0);
    ctx.scale(s, s);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // red pump stem and head
    ctx.fillStyle = '#d9232e';
    ctx.strokeStyle = OUT;
    ctx.lineWidth = 3;
    rr(ctx, -7, -43, 14, 10, 2);
    ctx.fill();
    ctx.stroke();
    rr(ctx, -23, -53, 37, 12, 5);
    ctx.fill();
    ctx.stroke();
    rr(ctx, -27, -50, 8, 6, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    rr(ctx, -18, -50, 23, 2.4, 1.2);
    ctx.fill();

    // white bottle body with shoulders
    ctx.beginPath();
    ctx.moveTo(-15, -23);
    ctx.quadraticCurveTo(-22, -20, -21, -1);
    ctx.lineTo(-20, 24);
    ctx.quadraticCurveTo(-19, 35, -8, 35);
    ctx.lineTo(8, 35);
    ctx.quadraticCurveTo(19, 35, 20, 24);
    ctx.lineTo(21, -1);
    ctx.quadraticCurveTo(22, -20, 15, -23);
    ctx.quadraticCurveTo(10, -25, 8, -31);
    ctx.lineTo(8, -37);
    ctx.lineTo(-8, -37);
    ctx.lineTo(-8, -31);
    ctx.quadraticCurveTo(-10, -25, -15, -23);
    ctx.closePath();
    const g = ctx.createLinearGradient(-24, 0, 24, 0);
    g.addColorStop(0, '#d9dce9');
    g.addColorStop(0.24, '#ffffff');
    g.addColorStop(0.62, '#f6f4f1');
    g.addColorStop(1, '#c8ccdd');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = OUT;
    ctx.lineWidth = 3.2;
    ctx.stroke();

    // label
    ctx.save();
    ctx.beginPath();
    rr(ctx, -19, 2, 38, 28, 5);
    ctx.clip();
    const lg = ctx.createLinearGradient(0, 2, 0, 30);
    lg.addColorStop(0, '#fff9e7');
    lg.addColorStop(0.48, '#ffe8ab');
    lg.addColorStop(1, '#f3a431');
    ctx.fillStyle = lg;
    ctx.fillRect(-20, 2, 40, 29);
    ctx.fillStyle = '#d9232e';
    ctx.fillRect(-20, 24, 40, 6);
    ctx.beginPath();
    ctx.arc(0, 11, 7.2, 0, TAU);
    ctx.fillStyle = '#d9232e';
    ctx.fill();
    ctx.strokeStyle = '#fff2d2';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#fff4dc';
    ctx.font = '900 6px "Microsoft YaHei", "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('大宝', 0, 11.5);
    ctx.fillStyle = '#762715';
    ctx.font = '900 5px "Arial Black", "Microsoft YaHei", sans-serif';
    ctx.fillText('SOD蜜', 0, 20.5);
    ctx.restore();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-15, -17);
    ctx.quadraticCurveTo(-18, -3, -16, 13);
    ctx.stroke();
    ctx.restore();
  };

  /* ------------------------------------------------------------------ */
  /*  PROJECTILES + PARTICLES                                            */
  /* ------------------------------------------------------------------ */

  Art.drawProjectile = function (ctx, p, time) {
    if (!p) return;
    if (p.type === 'iceShard') {
      const dir = p.dir || 1;
      const col = (p.owner && p.owner.char && p.owner.char.colors) || {};
      const ice = col.ice || '#9df0ff';
      const light = col.iceLight || '#e8fbff';
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.scale(dir, 1);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 70);
      g.addColorStop(0, 'rgba(220, 250, 255, 0.45)');
      g.addColorStop(0.5, 'rgba(125, 230, 255, 0.2)');
      g.addColorStop(1, 'rgba(125, 230, 255, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(-80, -70, 160, 140);
      ctx.restore();
      // trailing frost needles
      ctx.strokeStyle = hexA(ice, 0.65);
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(-28 - i * 14, -10 + i * 7);
        ctx.lineTo(-58 - i * 16, -14 + i * 9);
        ctx.stroke();
      }
      // main crystal spear
      ctx.fillStyle = light;
      ctx.strokeStyle = '#2d6fa8';
      ctx.lineWidth = 2.6;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-48, -6);
      ctx.lineTo(8, -22);
      ctx.lineTo(54, 0);
      ctx.lineTo(8, 20);
      ctx.lineTo(-48, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = hexA(ice, 0.9);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-42, 1);
      ctx.lineTo(44, 0);
      ctx.stroke();
      ctx.restore();
      return;
    }
    if (p.type === 'iceChain') {
      const dir = p.dir || 1;
      const col = (p.owner && p.owner.char && p.owner.char.colors) || {};
      const ice = col.ice || '#9df0ff';
      const water = col.water || '#4fc4ff';
      const thunder = col.thunder || '#b9a3ff';
      const tick = time * 8 + (p.seed || 0);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.scale(dir, 1);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(0, -70, 4, 0, -70, 120);
      g.addColorStop(0, 'rgba(180, 235, 255, 0.32)');
      g.addColorStop(0.6, 'rgba(120, 190, 255, 0.14)');
      g.addColorStop(1, 'rgba(120, 190, 255, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(-120, -190, 240, 200);
      ctx.restore();
      // jagged ice spikes rising from the ground
      ctx.fillStyle = hexA(ice, 0.82);
      ctx.strokeStyle = '#2d6fa8';
      ctx.lineWidth = 2.4;
      for (let i = -2; i <= 2; i++) {
        const bx = i * 22;
        const h = 88 - Math.abs(i) * 16 + Math.sin(tick + i) * 6;
        ctx.beginPath();
        ctx.moveTo(bx - 12, 26);
        ctx.lineTo(bx, -h);
        ctx.lineTo(bx + 13, 26);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      // binding chain of frost and thunder
      ctx.strokeStyle = water;
      ctx.lineWidth = 4.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let x = -56; x <= 56; x += 8) {
        const y = -8 + Math.sin(x * 0.12 - tick) * 14;
        if (x === -56) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.strokeStyle = thunder;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-18, -16); ctx.lineTo(-4, -52 + Math.sin(tick) * 8); ctx.lineTo(14, -24); ctx.lineTo(26, -64);
      ctx.stroke();
      ctx.restore();
      return;
    }
    if (p.type === 'bottle') {
      const ac = (p.owner && p.owner.char && p.owner.char.colors) || {};
      const moveDir = p.vx >= 0 ? 1 : -1;
      ctx.save();
      ctx.translate(p.x, p.y);
      const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 64);
      glow.addColorStop(0, 'rgba(255, 247, 214, 0.35)');
      glow.addColorStop(0.48, 'rgba(141, 245, 221, 0.20)');
      glow.addColorStop(1, 'rgba(141, 245, 221, 0)');
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = glow;
      ctx.fillRect(-72, -72, 144, 144);
      ctx.restore();

      // motion streaks / scent spiral behind the spinning bottle
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (let i = 0; i < 4; i++) {
        const y = -20 + i * 13;
        ctx.strokeStyle = 'rgba(141, 245, 221, ' + (0.5 - i * 0.08) + ')';
        ctx.lineWidth = 3.5 - i * 0.5;
        ctx.beginPath();
        ctx.moveTo(-moveDir * (22 + i * 5), y);
        ctx.bezierCurveTo(-moveDir * 48, y - 14, -moveDir * 68, y + 12, -moveDir * (88 + i * 9), y - 4);
        ctx.stroke();
      }
      ctx.restore();

      ctx.save();
      ctx.rotate(p.spin || 0);
      Art.drawDabaoBottle(ctx, 0, 0, 0.88, 0);
      ctx.restore();

      ctx.strokeStyle = 'rgba(141, 245, 221, 0.45)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 46, 0.2 + (p.spin || 0), 2.5 + (p.spin || 0));
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (p.type === 'scent') {
      const dir = p.dir || 1;
      const tick = time * 3.2 + (p.seed || 0);
      const col = (p.owner && p.owner.char && p.owner.char.colors.scent) || '#8df5dd';
      const col2 = (p.owner && p.owner.char && p.owner.char.colors.accent2) || '#ff86b7';
      const half = (p.w || 150) / 2;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.scale(dir, 1);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 92);
      glow.addColorStop(0, 'rgba(168, 255, 239, 0.25)');
      glow.addColorStop(0.55, 'rgba(111, 232, 255, 0.12)');
      glow.addColorStop(1, 'rgba(111, 232, 255, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(-100, -64, 200, 128);
      ctx.restore();

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let s = 0; s < 4; s++) {
        const y0 = -24 + s * 15;
        ctx.strokeStyle = s % 2 === 0 ? hexA(col, 0.68) : hexA(col2, 0.52);
        ctx.lineWidth = 5.2 - s * 0.7;
        ctx.beginPath();
        for (let x = -half + 12; x <= half - 12; x += 8) {
          const t = (x + half) / (half * 2);
          const y = y0 + Math.sin(t * 9.5 - tick * 1.3 + s * 1.4) * 7 + Math.sin(t * 4.2 + tick * 0.6 + s) * 4;
          if (x === -half + 12) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      // spiral curls on the leading edge
      for (let s = 0; s < 2; s++) {
        const cx = half - 22 + s * 4;
        const cy = -26 + s * 30;
        ctx.strokeStyle = hexA(col, 0.7);
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.arc(cx, cy, 11 + Math.sin(tick + s) * 1.5, tick * 0.6 + s * 2, tick * 0.6 + s * 2 + 4.8);
        ctx.stroke();
      }
      ctx.restore();
      ctx.restore();
      return;
    }

    if (p.type === 'bolt') {
      const dir = p.dir || 1;
      const seed = p.seed || 1;
      const tick = Math.floor(time * 34);
      const j1 = Math.sin((tick + seed) * 2.37) * 7;
      const j2 = Math.cos((tick + seed) * 1.91) * 8;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.scale(dir, 1);

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const glow = ctx.createRadialGradient(0, 4, 4, 0, 4, 88);
      glow.addColorStop(0, 'rgba(169, 250, 255, 0.55)');
      glow.addColorStop(0.45, 'rgba(80, 207, 255, 0.22)');
      glow.addColorStop(1, 'rgba(80, 170, 255, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(-96, -84, 192, 168);
      ctx.restore();

      // trailing speed lines
      ctx.lineCap = 'round';
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 5; i++) {
        ctx.strokeStyle = 'rgba(125, 236, 255, ' + (0.5 - i * 0.07) + ')';
        ctx.lineWidth = 3 - i * 0.3;
        ctx.beginPath();
        ctx.moveTo(-34 - i * 12, -12 + i * 6 + Math.sin(tick * 0.7 + i) * 3);
        ctx.lineTo(-76 - i * 17, -8 + i * 5 + Math.cos(tick * 0.5 + i) * 4);
        ctx.stroke();
      }
      ctx.restore();

      // main lightning arrow
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      const drawPath = function () {
        ctx.beginPath();
        ctx.moveTo(-58, 2 + j1);
        ctx.lineTo(-32, -12 + j2 * 0.4);
        ctx.lineTo(-16, 6 + j1 * 0.3);
        ctx.lineTo(4, -8 + j2 * 0.5);
        ctx.lineTo(22, 5 + j1 * 0.3);
        ctx.lineTo(44, -2);
        ctx.lineTo(62, 0);
      };
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = 'rgba(72, 208, 255, 0.55)';
      ctx.lineWidth = 15;
      drawPath();
      ctx.stroke();
      ctx.strokeStyle = '#67e6ff';
      ctx.lineWidth = 8;
      drawPath();
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      drawPath();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(48, -15);
      ctx.lineTo(78, 0);
      ctx.lineTo(48, 15);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#8df1ff';
      ctx.beginPath();
      ctx.moveTo(44, -7);
      ctx.lineTo(63, 0);
      ctx.lineTo(44, 7);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // crackle arcs around the head
      ctx.strokeStyle = 'rgba(216, 252, 255, 0.85)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 2; i++) {
        const a = tick * 0.9 + i * 2.1;
        ctx.beginPath();
        ctx.moveTo(12 + i * 18, 0);
        ctx.lineTo(18 + Math.cos(a) * 24, Math.sin(a) * 26);
        ctx.lineTo(10 + Math.cos(a + 0.8) * 34, Math.sin(a + 0.8) * 36);
        ctx.stroke();
      }
      ctx.restore();
    }
  };

  function particleRatio(p) {
    return Math.max(0, Math.min(1, p.life / p.maxLife));
  }

  Art.drawParticle = function (ctx, p) {
    const k = particleRatio(p);
    switch (p.type) {
      case 'spark': {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = Math.min(1, k * 1.3);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1, p.size * (0.4 + k * 0.6));
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.045, p.y - p.vy * 0.045);
        ctx.stroke();
        ctx.restore();
        break;
      }
      case 'ring': {
        const r = p.size + (1 - k) * p.grow;
        ctx.save();
        ctx.globalAlpha = Math.min(1, k) * (p.alpha == null ? 0.8 : p.alpha);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(0.6, (p.lineWidth || 4) * (0.25 + k * 0.75));
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(0.1, r), 0, TAU);
        ctx.stroke();
        if (p.glow) {
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha *= 0.35;
          ctx.lineWidth = (p.lineWidth || 4) * 2.4;
          ctx.beginPath();
          ctx.arc(p.x, p.y, Math.max(0.1, r), 0, TAU);
          ctx.stroke();
        }
        ctx.restore();
        break;
      }
      case 'glow': {
        const r = p.size * (0.7 + (1 - k) * 0.6);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = k * (p.alpha == null ? 0.7 : p.alpha);
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, Math.max(1, r));
        g.addColorStop(0, p.color);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(1, r), 0, TAU);
        ctx.fill();
        ctx.restore();
        break;
      }
      case 'ember': {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = Math.min(1, k * 1.4);
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size * 2.2);
        g.addColorStop(0, p.color);
        g.addColorStop(0.45, hexA(p.color, 0.55));
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 2.2, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#fff3cf';
        ctx.globalAlpha *= 0.8;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(0.4, p.size * 0.5), 0, TAU);
        ctx.fill();
        ctx.restore();
        break;
      }
      case 'circle': {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = k * (p.alpha == null ? 0.8 : p.alpha);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(0.2, p.size * (0.4 + k * 0.6)), 0, TAU);
        ctx.fill();
        ctx.restore();
        break;
      }
      case 'bolt': {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = Math.min(1, k * 1.5);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.size || 3;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        const seed = p.seed || 1;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        let px = p.x;
        let py = p.y;
        const steps = 4;
        for (let i = 1; i <= steps; i++) {
          const f = i / steps;
          const nx = p.x + Math.sin((seed + i * 7.3) * 1.7) * (p.len || 34) * f;
          const ny = p.y + Math.cos((seed + i * 4.1) * 2.1) * (p.len || 34) * f;
          ctx.lineTo(nx, ny);
          px = nx;
          py = ny;
        }
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.8)';
        ctx.lineWidth = Math.max(1, (p.size || 3) * 0.35);
        ctx.stroke();
        ctx.restore();
        break;
      }
      case 'star': {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = Math.min(1, k * 1.4);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot || 0);
        ctx.fillStyle = p.color;
        star(ctx, 0, 0, 4, p.size * (0.5 + k * 0.8), p.size * 0.22, 0);
        ctx.fill();
        ctx.restore();
        break;
      }
      case 'shard': {
        ctx.save();
        ctx.globalAlpha = Math.min(1, k * 1.2);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot || 0);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(-p.size, p.size * 0.6);
        ctx.lineTo(p.size * 0.3, -p.size);
        ctx.lineTo(p.size, p.size * 0.4);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        break;
      }
      case 'dust': {
        ctx.save();
        ctx.globalAlpha = k * 0.35;
        ctx.fillStyle = p.color || '#ffcc99';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1.3 - k * 0.5), 0, TAU);
        ctx.fill();
        ctx.restore();
        break;
      }
      case 'streak': {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = k * 0.7;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.size;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.08, p.y - p.vy * 0.08);
        ctx.stroke();
        ctx.restore();
        break;
      }
      case 'petal': {
        ctx.save();
        ctx.globalAlpha = k * 0.8;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot || 0);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size, p.size * 0.42, 0, 0, TAU);
        ctx.fill();
        ctx.restore();
        break;
      }
      case 'note': {
        ctx.save();
        ctx.globalAlpha = Math.min(1, k * 1.35) * (p.alpha == null ? 1 : p.alpha);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot || 0);
        const size = Math.max(12, p.size || 22);
        ctx.font = '900 ' + Math.round(size) + 'px "Segoe UI Symbol", "Arial Unicode MS", "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round';
        ctx.lineWidth = Math.max(3, size * 0.17);
        ctx.strokeStyle = 'rgba(22, 14, 48, 0.82)';
        ctx.strokeText(p.glyph || '♪', 0, 0);
        ctx.fillStyle = p.color || '#ffe27a';
        ctx.fillText(p.glyph || '♪', 0, 0);
        ctx.restore();
        break;
      }
      case 'wisp': {
        const size = p.size || 30;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = Math.min(1, k * 1.2) * (p.alpha == null ? 0.7 : p.alpha);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot || 0);
        ctx.strokeStyle = p.color || '#8df5dd';
        ctx.lineWidth = Math.max(1.6, size * 0.105);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        for (let i = 0; i <= 14; i++) {
          const t = i / 14;
          const x = (t - 0.5) * size;
          const y = Math.sin(t * Math.PI * 2 + (p.seed || 0)) * size * 0.26 + Math.sin(t * Math.PI * 4.2 + (p.seed || 0) * 1.7) * size * 0.1;
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
        ctx.lineWidth = Math.max(1, size * 0.035);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(size * 0.5, Math.sin(2 * Math.PI + (p.seed || 0)) * size * 0.26, size * 0.12, 0.6, 5.1);
        ctx.stroke();
        ctx.restore();
        break;
      }
      default:
        break;
    }
  };

  Art.hexA = hexA;
})();
