// Procedural Pixel-Art Clockwork Enemies & 4 Progressive Trial Waves (M2)

window.WindingEnemies = (function () {
  const ENEMY_TYPES = {
    mouse: {
      id: 'mouse',
      name: '发条鼠',
      icon: '🐭',
      roleIcon: '⚔️',
      maxHp: 135,
      atk: 18,
      range: 92,
      radius: 21,
      agi: 74,
      attackKind: 'melee',
      shieldStart: 0,
      isBoss: false,
      palette: { main: '#8d99ae', dark: '#4a5568', accent: '#f472b6', eye: '#111827', key: '#fbbf24' },
    },
    block: {
      id: 'block',
      name: '积木守卫',
      icon: '🧱',
      roleIcon: '🛡️',
      maxHp: 265,
      atk: 19,
      range: 94,
      radius: 28, // chunky frontline blocker intercepts ranged shots!
      agi: 54,
      attackKind: 'heavy',
      shieldStart: 50,
      isBoss: false,
      palette: { main: '#d97706', dark: '#92400e', accent: '#ef4444', eye: '#fef08a', key: '#cbd5e1' },
    },
    roomba: {
      id: 'roomba',
      name: '暴走扫地机',
      icon: '🛸',
      roleIcon: '⚔️',
      maxHp: 195,
      atk: 26,
      range: 92,
      radius: 24,
      agi: 94,
      attackKind: 'melee',
      shieldStart: 0,
      isBoss: false,
      palette: { main: '#334155', dark: '#0f172a', accent: '#ef4444', eye: '#ff2e4c', key: '#94a3b8' },
    },
    yarn_turret: {
      id: 'yarn_turret',
      name: '毛线炮塔',
      icon: '🧶',
      roleIcon: '🎯',
      maxHp: 135,
      atk: 24,
      range: 340, // long non-piercing projectile!
      radius: 23,
      agi: 66,
      attackKind: 'ranged',
      shieldStart: 0,
      isBoss: false,
      palette: { main: '#ec4899', dark: '#9d174d', accent: '#fbcfe8', eye: '#ffffff', key: '#fde047' },
    },
    clock_knight: {
      id: 'clock_knight',
      name: '钟表骑士',
      icon: '⏰',
      roleIcon: '🛡️',
      maxHp: 380,
      atk: 34,
      range: 98,
      radius: 29,
      agi: 64,
      attackKind: 'heavy',
      shieldStart: 95,
      isBoss: false,
      isElite: true,
      palette: { main: '#ca8a04', dark: '#713f12', accent: '#fef08a', eye: '#38bdf8', key: '#e2e8f0' },
    },
    golden_hound: {
      id: 'golden_hound',
      name: '黄金发条恶犬',
      icon: '🐕',
      roleIcon: '👑',
      maxHp: 760,
      atk: 42,
      range: 108,
      radius: 34,
      agi: 96,
      attackKind: 'heavy',
      shieldStart: 120,
      isBoss: true,
      bossRoarEvery: 3, // Every 3rd action unleashes a piercing frontal shockwave!
      palette: { main: '#f59e0b', dark: '#92400e', accent: '#ff2e4c', eye: '#ff2e4c', key: '#fff3b0' },
    },
  };

  // 4 progressive waves in freeform tabletop coordinates (right half: x 495..810, y 145..385)
  const STAGES = [
    {
      stageNum: 1,
      name: '第 1 关 · 发条鼠骚动',
      subtitle: '热身试炼 · 体验自由摆位与前排挡弹道',
      isBossStage: false,
      enemies: [
        { type: 'block', x: 545, y: 262 },
        { type: 'mouse', x: 675, y: 185 },
        { type: 'yarn_turret', x: 755, y: 262 }, // directly behind block guard -> teaches flanking!
      ],
    },
    {
      stageNum: 2,
      name: '第 2 关 · 玩具盒防线',
      subtitle: '双盾护炮台 · 高敏绕侧或刺客切后破局！',
      isBossStage: false,
      enemies: [
        { type: 'block', x: 540, y: 190 },
        { type: 'block', x: 540, y: 330 },
        { type: 'roomba', x: 655, y: 262 },
        { type: 'yarn_turret', x: 775, y: 330 },
      ],
    },
    {
      stageNum: 3,
      name: '第 3 关 · 钟表骑士精英战',
      subtitle: '精英重盾 + 双炮台 · 善用走位与控场！',
      isBossStage: false,
      isEliteStage: true,
      enemies: [
        { type: 'clock_knight', x: 550, y: 262 },
        { type: 'roomba', x: 630, y: 348 },
        { type: 'yarn_turret', x: 765, y: 175 },
        { type: 'yarn_turret', x: 765, y: 345 },
      ],
    },
    {
      stageNum: 4,
      name: '第 4 关 · Boss 黄金发条恶犬',
      subtitle: '终极决战 · 恶犬每 3 动喷射宽幅咆哮冲击！',
      isBossStage: true,
      enemies: [
        { type: 'golden_hound', x: 675, y: 262 },
        { type: 'block', x: 535, y: 262 },
        { type: 'mouse', x: 610, y: 165 },
        { type: 'yarn_turret', x: 785, y: 355 },
      ],
    },
  ];

  function px(ctx, ox, oy, s, x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(ox + x * s), Math.round(oy + y * s), Math.round(w * s), Math.round(h * s));
  }

  /**
   * Procedural crisp 16x16 pixel-art enemy renderer (facing LEFT toward player cats).
   */
  function drawEnemy(ctx, cx, cy, scale, unit, now) {
    const type = ENEMY_TYPES[unit.enemyType] || ENEMY_TYPES.mouse;
    const p = type.palette;
    const s = type.isBoss ? scale * 1.24 : type.isElite ? scale * 1.1 : scale;
    const ox = -8 * s;
    const oy = -8 * s;

    const tensionRatio = Math.max(0.35, Math.min(1.2, (unit.tension ?? 100) / 100));
    const bob = unit.stunBeats > 0 ? 0 : Math.sin(now * 0.007 * tensionRatio + unit.id * 2.1) * 1.8;
    const hitShake = unit.hitFlash > 0 ? (Math.random() - 0.5) * 5 : 0;

    ctx.save();
    ctx.translate(cx + hitShake, cy + bob);

    // Ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
    ctx.beginPath();
    ctx.ellipse(0, 7.5 * s - bob * 0.4, 6.8 * s, 2.0 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    // Boss menacing crimson aura
    if (type.isBoss) {
      const aura = 0.2 + 0.12 * Math.sin(now * 0.01);
      ctx.fillStyle = `rgba(255, 46, 76, ${aura})`;
      ctx.beginPath();
      ctx.ellipse(0, 1 * s, 9.2 * s, 8.2 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    if (type.id === 'mouse') {
      // Round ears + pointy snout facing left + brass wind-up key on back
      px(ctx, ox, oy, s, 6, 3, 3, 3, p.dark);
      px(ctx, ox, oy, s, 7, 4, 1, 1, p.accent);
      px(ctx, ox, oy, s, 3, 6, 9, 6, p.main);
      px(ctx, ox, oy, s, 1, 8, 3, 3, p.main); // snout
      px(ctx, ox, oy, s, 1, 9, 1, 1, p.accent); // pink nose
      px(ctx, ox, oy, s, 4, 7, 2, 2, p.eye); // angry eye
      px(ctx, ox, oy, s, 4, 7, 1, 1, '#fff');
      // Spinning tiny key on back right (slows visibly when enemy spring is loosened!)
      const keyH = Math.max(1, Math.round(Math.abs(Math.cos(now * 0.008 * tensionRatio + unit.id)) * 3));
      px(ctx, ox, oy, s, 12, 8, 2, 1, p.key);
      px(ctx, ox, oy, s, 13, 8 - keyH, 2, keyH * 2 + 1, p.key);
      // Wheels/paws
      px(ctx, ox, oy, s, 4, 12, 2, 2, p.dark);
      px(ctx, ox, oy, s, 9, 12, 2, 2, p.dark);
    } else if (type.id === 'block') {
      // Chunky wooden toy block tower with painted visor & red crest
      px(ctx, ox, oy, s, 5, 1, 6, 2, p.accent);
      px(ctx, ox, oy, s, 3, 3, 10, 11, p.main);
      px(ctx, ox, oy, s, 3, 3, 10, 2, p.dark);
      px(ctx, ox, oy, s, 3, 12, 10, 2, p.dark);
      // Shield plate on front-left
      px(ctx, ox, oy, s, 2, 5, 3, 7, p.key);
      // Glowing visor eyes
      px(ctx, ox, oy, s, 6, 6, 2, 2, p.eye);
      px(ctx, ox, oy, s, 10, 6, 2, 2, p.eye);
    } else if (type.id === 'roomba') {
      // Flat furious spinning robot vacuum disc with glowing red scanner eye!
      px(ctx, ox, oy, s, 2, 7, 12, 5, p.main);
      px(ctx, ox, oy, s, 4, 5, 8, 2, p.dark);
      px(ctx, ox, oy, s, 1, 10, 14, 2, p.dark);
      // Flashing red angry LED
      const ledOn = Math.floor(now / 180) % 2 === 0;
      px(ctx, ox, oy, s, 3, 8, 4, 2, ledOn ? p.eye : '#991b1b');
      // Spinning bumper brush ticks
      const spin = Math.floor(now / 90) % 2;
      px(ctx, ox, oy, s, 2 + spin * 2, 12, 2, 1, '#facc15');
      px(ctx, ox, oy, s, 10 - spin * 2, 12, 2, 1, '#facc15');
    } else if (type.id === 'yarn_turret') {
      // Tangled pink yarn cannon with googly eyes + dark barrel pointing left!
      px(ctx, ox, oy, s, 4, 3, 9, 9, p.main);
      px(ctx, ox, oy, s, 5, 4, 7, 2, p.accent);
      px(ctx, ox, oy, s, 6, 8, 6, 2, p.dark);
      // Cannon barrel pointing left
      px(ctx, ox, oy, s, 0, 6, 5, 3, '#334155');
      px(ctx, ox, oy, s, 0, 5, 1, 5, '#64748b');
      // Googly eye
      px(ctx, ox, oy, s, 6, 5, 2, 2, p.eye);
      px(ctx, ox, oy, s, 6, 5, 1, 1, '#111');
      // Tripod stand
      px(ctx, ox, oy, s, 5, 12, 2, 2, '#475569');
      px(ctx, ox, oy, s, 10, 12, 2, 2, '#475569');
    } else if (type.id === 'clock_knight') {
      // Brass clockwork elite knight with white clock face chest & rotating hands!
      px(ctx, ox, oy, s, 4, 1, 8, 4, p.main);
      px(ctx, ox, oy, s, 5, 2, 5, 2, p.eye); // glowing cyan visor
      px(ctx, ox, oy, s, 3, 5, 10, 8, p.dark);
      px(ctx, ox, oy, s, 4, 6, 8, 6, '#f8fafc'); // clock face
      // Clock hands
      px(ctx, ox, oy, s, 7, 7, 1, 3, '#111');
      px(ctx, ox, oy, s, 7, 9, 3, 1, '#ef4444');
      // Heavy sword on left
      px(ctx, ox, oy, s, 1, 3, 2, 9, p.key);
      px(ctx, ox, oy, s, 4, 13, 3, 2, p.main);
      px(ctx, ox, oy, s, 9, 13, 3, 2, p.main);
    } else if (type.id === 'golden_hound') {
      // Giant Golden Clockwork Hound Boss! Crown, ruby eyes, fangs, massive key!
      px(ctx, ox, oy, s, 4, 0, 6, 2, '#fff3b0'); // brass crown
      px(ctx, ox, oy, s, 2, 2, 11, 6, p.main); // massive head
      px(ctx, ox, oy, s, 0, 5, 4, 4, p.dark); // heavy jaw facing left
      px(ctx, ox, oy, s, 1, 8, 1, 2, '#ffffff'); // fang!
      px(ctx, ox, oy, s, 3, 4, 2, 2, p.eye); // glowing ruby eye
      px(ctx, ox, oy, s, 7, 4, 2, 2, p.eye);
      // Armored golden torso
      px(ctx, ox, oy, s, 3, 8, 10, 5, p.main);
      px(ctx, ox, oy, s, 4, 8, 8, 2, p.accent); // crimson spiked collar
      // Massive spinning key on back (slows visibly when boss spring is loosened!)
      const kh = Math.max(1, Math.round(Math.abs(Math.cos(now * 0.01 * tensionRatio)) * 4));
      px(ctx, ox, oy, s, 13, 8, 2, 2, p.key);
      px(ctx, ox, oy, s, 14, 9 - kh, 2, kh * 2, p.key);
      // Paws
      px(ctx, ox, oy, s, 3, 13, 3, 2, p.dark);
      px(ctx, ox, oy, s, 10, 13, 3, 2, p.dark);
    }

    // White hit-flash overlay
    if (unit.hitFlash > 0) {
      ctx.globalAlpha = Math.min(0.75, unit.hitFlash * 2.5);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ox + 2 * s, oy + 2 * s, 12 * s, 12 * s);
      ctx.globalAlpha = 1;
    }

    // Stun stars orbiting overhead!
    if (unit.stunBeats > 0) {
      for (let i = 0; i < 3; i++) {
        const a = now * 0.008 + (i * Math.PI * 2) / 3;
        const sx = Math.cos(a) * 5.2 * s;
        const sy = oy - 1.2 * s + Math.sin(a) * 1.5 * s;
        ctx.fillStyle = '#fde047';
        ctx.fillRect(Math.round(sx - 2), Math.round(sy - 2), 4, 4);
      }
    }

    // Loosened enemy spring steam wisps (visual-first signal when enemy tension < 100%)!
    if ((unit.tension ?? 100) < 99) {
      const loosenAmt = Math.min(1, (100 - unit.tension) / 28);
      const puffs = loosenAmt > 0.5 ? 2 : 1;
      for (let i = 0; i < puffs; i++) {
        const ph = (now * 0.0016 + unit.id * 0.37 + i * 0.5) % 1;
        ctx.fillStyle = `rgba(203, 213, 225, ${(1 - ph) * (0.35 + loosenAmt * 0.35)})`;
        const pxX = Math.round(5.5 * s + Math.sin(ph * 5 + i) * 3.5);
        const pxY = Math.round(-2 * s - ph * 16);
        ctx.fillRect(pxX, pxY, 4, 4);
      }
    }

    ctx.restore();
  }

  function getStage(stageNum) {
    const idx = Math.max(0, Math.min(STAGES.length - 1, stageNum - 1));
    return STAGES[idx];
  }

  function getStagePreviewSummary(stageNum) {
    const st = getStage(stageNum);
    const counts = {};
    st.enemies.forEach((e) => {
      counts[e.type] = (counts[e.type] || 0) + 1;
    });
    return Object.entries(counts)
      .map(([typeKey, cnt]) => {
        const info = ENEMY_TYPES[typeKey];
        return `${info.icon}${info.roleIcon}×${cnt}`;
      })
      .join('  ');
  }

  return {
    ENEMY_TYPES,
    STAGES,
    drawEnemy,
    getStage,
    getStagePreviewSummary,
  };
})();
