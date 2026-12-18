// Procedural pixel-art cat & clockwork animation renderer
// Keeps art charmingly rough & crisp (16x16 logical pixel grid scaled up)

window.WindingSprites = (function () {
  // Canonical Role Registry (locked in GDD.md — any future role MUST define icon, name, lane, desc
  // and avoid colliding with energy/tier icons: ⚡ 🔥 ✨ ⚠️ 💤 🐾)
  const ROLE_REGISTRY = {
    tank:     { id: 'tank',     icon: '🛡️', name: '前排坦克', lane: '前排',   desc: '吸收火力、套盾嘲讽与反伤' },
    bruiser:  { id: 'bruiser',  icon: '⚔️', name: '重装战士', lane: '前排',   desc: '半肉近战、重锤范围压制与核心近战输出' },
    assassin: { id: 'assassin', icon: '🥷', name: '后排刺客', lane: '切后',   desc: '开局跃向敌方后排精准斩杀' },
    marksman: { id: 'marksman', icon: '🎯', name: '远程射手', lane: '后排',   desc: '远程持续普攻、叠速或弹幕输出' },
    mage:     { id: 'mage',     icon: '🧙', name: '技能法师', lane: '后排',   desc: '依赖高档发条技能打连锁/范围法伤' },
    support:  { id: 'support',  icon: '🧚', name: '辅助治疗', lane: '后排',   desc: '治疗友猫、套盾加攻速或传递活力' },
    control:  { id: 'control',  icon: '🧲', name: '控场干扰', lane: '中/前排', desc: '吸附、眩晕、减速或卡住敌方发条' },
    summoner: { id: 'summoner', icon: '🤖', name: '机械召唤', lane: '后排',   desc: '召唤迷你发条玩具/齿轮炮台以多打少' },
  };

  // 4 cat archetypes matching GDD v0.2
  const CAT_PROFILES = [
    {
      id: 'shadow',
      name: '影爪黑猫',
      roleKey: 'assassin',
      role: '🥷 后排刺客',
      springName: '轻型短发条',
      springTag: '省气·快拍',
      baseCost: 32,
      minBeats: 3,
      maxBeats: 4.5, // clicks on beat 3, 3.5, 4, or 4.5
      subdivision: 2, // eighth-note click grid
      ratchetRate: 2, // ticks per beat
      windowScale: 1.08, // slightly friendlier
      perfectBonus: 35,
      keyScale: 0.76, // tiny nimble short-spring key!
      decayMult: 1.25, // short spring unwinds quicker
      floorBonus: 0,
      palette: {
        body: '#2b2d42',
        dark: '#181a28',
        belly: '#4a4e69',
        earInner: '#e07a9a',
        eye: '#ffd166',
        collar: '#ef476f',
        key: '#ffd166',
        keyDark: '#d49a2a',
      },
    },
    {
      id: 'orange',
      name: '铁皮橘猫',
      roleKey: 'tank',
      role: '🛡️ 前排坦克',
      springName: '标准发条',
      springTag: '均衡·稳健',
      baseCost: 48,
      minBeats: 5,
      maxBeats: 7,
      subdivision: 1, // quarter-note click grid
      ratchetRate: 2,
      windowScale: 1.0,
      perfectBonus: 35,
      keyScale: 1.0, // classic standard clockwork key
      decayMult: 1.0, // balanced unwind rate
      floorBonus: 0,
      palette: {
        body: '#f4a261',
        dark: '#c96f32',
        belly: '#fff1d6',
        earInner: '#f28482',
        eye: '#264653',
        collar: '#2a9d8f',
        key: '#ffd166',
        keyDark: '#c98a1e',
      },
    },
    {
      id: 'sphynx',
      name: '静电无毛猫',
      roleKey: 'mage',
      role: '🧙 技能法师',
      springName: '高频精密发条',
      springTag: '双倍拍·+50%爆发',
      baseCost: 42,
      minBeats: 4,
      maxBeats: 6,
      subdivision: 2, // crisp eighth-note suspense
      ratchetRate: 4, // fast 16th-note high-precision ticks!
      windowScale: 0.82, // tighter window, higher reward
      perfectBonus: 50,
      keyScale: 0.9, // sleek compact precision key
      decayMult: 0.95, // crisp precision spring
      floorBonus: 1,
      palette: {
        body: '#e8c5c5',
        dark: '#b88d94',
        belly: '#f7e1e1',
        earInner: '#ff8fab',
        eye: '#4cc9f0',
        collar: '#7209b7',
        key: '#72efdd',
        keyDark: '#2ec4b6',
      },
    },
    {
      id: 'maine',
      name: '狮吼缅因',
      roleKey: 'bruiser',
      role: '⚔️ 重装战士',
      springName: '重型大发条',
      springTag: '巨耗气·核爆',
      baseCost: 68,
      minBeats: 7,
      maxBeats: 9,
      subdivision: 1,
      ratchetRate: 2,
      windowScale: 0.95,
      perfectBonus: 45,
      keyScale: 1.34, // massive chunky heavy-duty spring key!
      decayMult: 0.72, // heavy barrel unwinds slowly & holds torque!
      floorBonus: 3,
      palette: {
        body: '#8d6e63',
        dark: '#5d4037',
        belly: '#efebe9',
        earInner: '#e5989b',
        eye: '#ffbe0b',
        collar: '#d62828',
        key: '#ff9f1c',
        keyDark: '#b86200',
      },
    },
  ];

  // Canonical base combat stats for all cats (single source of truth shared by Prep UI & BattleEngine!)
  const CAT_COMBAT_BASE = {
    shadow: { baseHp: 175, baseAtk: 34, baseAgi: 78, range: 98,  radius: 22, isRanged: false, skillKind: 'assassin', defaultX: 165, defaultY: 168 },
    orange: { baseHp: 295, baseAtk: 22, baseAgi: 62, range: 96,  radius: 27, isRanged: false, skillKind: 'tank',     defaultX: 355, defaultY: 256 },
    sphynx: { baseHp: 165, baseAtk: 29, baseAgi: 72, range: 325, radius: 22, isRanged: true,  skillKind: 'mage',     defaultX: 155, defaultY: 318 },
    maine:  { baseHp: 250, baseAtk: 37, baseAgi: 56, range: 104, radius: 27, isRanged: false, skillKind: 'bruiser',  defaultX: 335, defaultY: 346 },
  };

  /**
   * Compute dynamic battle tension profile (initial tension %, ratchet floor %, spring decay mult)
   * shared cleanly between Page 1 Prep UI and Page 2 Tabletop BattleEngine!
   */
  function computeTensionProfile(cat) {
    const profile = (cat && cat.profile) || CAT_PROFILES[1];
    const vit = Math.max(0, Math.round(cat ? cat.vitality || 0 : 0));
    const isSnapped = Boolean(cat && cat.state === 'snapped');
    const rawTier = vit >= 110 ? 3 : vit >= 75 ? 2 : vit >= 35 ? 1 : vit > 0 ? 0 : -1;
    const effectiveTier = isSnapped ? 1 : rawTier;
    const decayMult = profile.decayMult || 1.0;
    const floorBonus = profile.floorBonus || 0;

    let startTension = 100;
    let floorTension = 100;
    if (isSnapped) {
      startTension = 95;
      floorTension = 90;
    } else if (vit > 0) {
      startTension = Math.round(100 + Math.min(165, vit) * 0.30);
      const rawFloor =
        effectiveTier >= 3
          ? 115 + floorBonus
          : effectiveTier === 2
          ? 109 + floorBonus
          : effectiveTier === 1
          ? 104 + Math.min(2, floorBonus)
          : 100;
      floorTension = Math.min(startTension, rawFloor);
    }

    return {
      startTension,
      floorTension,
      decayMult,
      floorBonus,
      effectiveTier,
    };
  }

  /**
   * Compute full battle stats AND exact per-source breakdown (base / vitality / tier / berserk / relic)
   * so Prep cards, hover popovers, focus arena & live BattleEngine stay 100% identical!
   */
  function computeCatCombatStats(cat, hasRelicFn) {
    const id = cat && cat.profile ? cat.profile.id : 'orange';
    const base = CAT_COMBAT_BASE[id] || CAT_COMBAT_BASE.orange;
    const hasRelic = typeof hasRelicFn === 'function' ? hasRelicFn : () => false;

    const vit = Math.max(0, Math.round(cat ? cat.vitality || 0 : 0));
    const isSnapped = Boolean(cat && cat.state === 'snapped');
    const isBerserk = Boolean(cat && cat.isBerserk);
    const tProf = computeTensionProfile(cat);
    const effectiveTier = tProf.effectiveTier;
    const tensionFactor = tProf.startTension / 100;

    // 1. HP breakdown (+4% per 10 vitality — static, never decays in battle!)
    const maxHp = Math.round(base.baseHp * (1 + (vit / 10) * 0.04));
    const hpVitBonus = maxHp - base.baseHp;

    // 2. ATK breakdown (baseNormAtk × live tensionFactor)
    const normAtk = base.baseAtk * (1 + (vit / 10) * 0.025);
    const atk = Math.round(normAtk * tensionFactor);
    const atkVitBonus = atk - base.baseAtk;

    // 3. Open Shield (+1.8% baseHp per 10 vitality — static, never decays!)
    const openShield = Math.round(base.baseHp * (vit / 10) * 0.018);

    // 4. Agility breakdown (baseNormAgi × live tensionFactor + Windup Boots flat +15)
    let agiVitBonus = 0;
    let agiTierBonus = 0;
    let agiSnapPenalty = 0;
    let agiBerserkBonus = 0;
    let agiRelicBonus = 0;
    let normAgi = base.baseAgi;
    let agi = base.baseAgi;

    if (isSnapped) {
      normAgi = base.baseAgi * 0.88;
      agi = Math.round(normAgi * tensionFactor);
      agiSnapPenalty = agi - base.baseAgi; // negative
    } else {
      const afterVit = base.baseAgi * (1 + (vit / 100) * 0.25);
      const tierAdd = effectiveTier >= 3 ? 28 : effectiveTier === 2 ? 12 : 0;
      normAgi = afterVit + tierAdd;
      if (isBerserk) {
        normAgi *= 1.35;
      }
      const preRelicAgi = Math.round(normAgi * tensionFactor);
      agiTierBonus = Math.round(tierAdd * tensionFactor);
      if (isBerserk) {
        const nonBerserk = Math.round((afterVit + tierAdd) * tensionFactor);
        agiBerserkBonus = preRelicAgi - nonBerserk;
        agiVitBonus = nonBerserk - base.baseAgi - agiTierBonus;
      } else {
        agiVitBonus = preRelicAgi - base.baseAgi - agiTierBonus;
      }
      agi = preRelicAgi;
    }

    if (hasRelic('windup_boots')) {
      agiRelicBonus = 15;
      agi += 15;
    }

    // 5. Move Radius (scaled directly by live Agility + Windup Boots +25%, tuned for Dual-Slot Move+Action!)
    const baseMoveRadius = Math.round(54 + base.baseAgi * 0.72);
    const rawMoveRadius = Math.round(54 + agi * 0.72);
    const moveRadius = hasRelic('windup_boots') ? Math.round(rawMoveRadius * 1.25) : rawMoveRadius;
    const moveRelicBonus = moveRadius - rawMoveRadius;

    return {
      base,
      vit,
      isSnapped,
      isBerserk,
      effectiveTier,
      startTension: tProf.startTension,
      floorTension: tProf.floorTension,
      decayMult: tProf.decayMult,
      normAtk,
      normAgi,
      maxHp,
      hpVitBonus,
      atk,
      atkVitBonus,
      openShield,
      agi,
      agiVitBonus,
      agiTierBonus,
      agiSnapPenalty,
      agiBerserkBonus,
      agiRelicBonus,
      baseMoveRadius,
      moveRadius,
      moveRelicBonus,
      range: base.range,
      isRanged: base.isRanged,
    };
  }

  // Helper to draw a pixel block on a virtual pixel grid
  function px(ctx, ox, oy, s, x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(ox + x * s), Math.round(oy + y * s), Math.round(w * s), Math.round(h * s));
  }

  /**
   * Draw a rough pixel-art clockwork cat with animated ears, eyes, tail, squash/stretch,
   * and spinning mechanical wind-up key on its back.
   */
  function drawCat(ctx, cx, cy, scale, cat, now) {
    const p = cat.profile.palette;
    const state = cat.state; // 'idle' | 'winding' | 'locked' | 'perfect' | 'snapped'
    const progress = cat.progress; // 0..1
    const isClickActive = cat.clickFlash > 0;
    const hasWakeProgress =
      (state === 'idle' || state === 'locked' || state === 'winding') &&
      typeof cat.wakeProgress === 'number';
    const standT = hasWakeProgress
      ? Math.max(0, Math.min(1, cat.wakeProgress))
      : state === 'idle' && (cat.vitality || 0) <= 0
      ? 0
      : 1;
    const sleepT = 1 - standT;
    const easeStand = standT * standT * (3 - 2 * standT);
    const isSleeping = sleepT >= 0.999;
    const isWakingTransition = standT > 0.001 && standT < 0.999;
    const isWakingPop = !cat.alreadyAwake && !isWakingTransition && state === 'winding' && progress > 0 && progress < 0.12;
    const sleepPhase = now * 0.0022 + (cat.index || 0) * 1.7;
    const sleepBreath = Math.sin(sleepPhase); // -1..1 slow cozy deep breathing
    const catId = cat.profile ? cat.profile.id : '';
    const skillCharge =
      !isSleeping && !isWakingTransition && state !== 'snapped'
        ? Math.max(0, Math.min(1, cat.skillCharge || 0))
        : 0;
    const chargeEase = skillCharge > 0 ? 1 - Math.pow(1 - skillCharge, 2.2) : 0;

    // 4-beat wake-up choreography curves (0..1):
    // Beat 1 (0.00..0.18): startle jolt & bubble pop
    // Beat 2 (0.18..0.62): iconic low cat stretch ("伸大懒腰") with 2 cozy left-right rocking sways!
    // Beat 3 (0.62..0.86): push-up hop to standing
    // Beat 4 (0.86..1.00): crisp landing squash & settle into Tier 0 standing!
    const wakeB1 = isWakingTransition && standT < 0.18 ? Math.sin((standT / 0.18) * Math.PI) : 0;
    const wakeStretchT = isWakingTransition && standT >= 0.18 && standT < 0.62 ? (standT - 0.18) / 0.44 : 0;
    const wakeStretch = wakeStretchT > 0 ? Math.sin(wakeStretchT * Math.PI) : 0;
    // Two soft, cozy left-right rocking sways while stretching shoulders & back ("晃动两下伸懒腰")
    const wakeSway = wakeStretch > 0 ? Math.sin(wakeStretchT * Math.PI * 4) * wakeStretch : 0;
    const wakeHop = isWakingTransition && standT >= 0.62 && standT < 0.86 ? Math.sin(((standT - 0.62) / 0.24) * Math.PI) : 0;
    const wakeLand = isWakingTransition && standT >= 0.86 ? Math.sin(((standT - 0.86) / 0.14) * Math.PI) : 0;
    // Posture progress ramps cleanly from sleeping loaf -> standing mainly across Beat 2..3 (0.18..0.84)
    const postureRaw = isSleeping ? 0 : standT <= 0.18 ? 0 : standT >= 0.84 ? 1 : (standT - 0.18) / 0.66;
    const postureT = postureRaw * postureRaw * (3 - 2 * postureRaw);

    // Breathing / vitality bounce
    let bounceY = 0;
    let scaleX = 1;
    let scaleY = 1;
    let shakeX = 0;
    let shakeY = 0;
    let extraTilt = 0;

    if (sleepT > 0.001) {
      // Cozy curled loaf pose with slow deep breathing -> 4-beat wake-up stretch & stand-up!
      const breathAmp = catId === 'maine' ? 0.05 : 0.032;
      let sleepScaleX = 1.12 + sleepBreath * breathAmp;
      let sleepScaleY = 0.84 - sleepBreath * (breathAmp * 0.85);
      const sleepBounceY = 1.6 * scale * 0.22;
      let sleepTilt = 0;

      if (catId === 'orange') {
        // Plump orange tabby toast-loaf!
        sleepScaleX *= 1.07;
        sleepScaleY *= 0.94;
      } else if (catId === 'shadow') {
        // Ninja nodding off every ~2.6s -> droops forward then tiny startle snap-back!
        const nodCycle = ((now * 0.00038 + (cat.index || 0) * 0.37) % 1);
        if (nodCycle < 0.72) {
          sleepTilt = -Math.pow(nodCycle / 0.72, 1.8) * 0.13;
        } else if (nodCycle < 0.84) {
          const snapT = (nodCycle - 0.72) / 0.12;
          sleepTilt = -0.13 * (1 - snapT) + 0.03 * Math.sin(snapT * Math.PI);
        }
      } else if (catId === 'sphynx') {
        // Chilly hairless cat curls tighter & shivers gently every ~2.4s!
        sleepScaleX *= 0.93;
        sleepScaleY *= 0.95;
        const shiverCycle = ((now * 0.00042 + (cat.index || 0) * 0.5) % 1);
        if (shiverCycle < 0.15) {
          shakeX = Math.sin(now * 0.09) * 1.25 * (scale / 4.5) * sleepT;
        }
      }

      // Target standing pose at standT = 1 (matches idle / locked / early winding seamlessly!)
      let targetBounceY = Math.sin(now * 0.004 + (cat.index || 0)) * 1.5;
      if (state === 'locked') {
        const spd = 0.004 + (cat.vitality / 100) * 0.006;
        const amp = 1.5 + (cat.vitality / 100) * 3.5;
        targetBounceY = -Math.abs(Math.sin(now * spd + (cat.index || 0))) * amp;
      } else if (state === 'winding') {
        const crouch = Math.max(0, (progress - 0.22) / 0.78);
        targetBounceY = crouch * 2.5;
      }

      const unitScale = scale / 5;
      scaleX = sleepScaleX + (1 - sleepScaleX) * postureT;
      scaleY = sleepScaleY + (1 - sleepScaleY) * postureT;
      bounceY = sleepBounceY + (targetBounceY - sleepBounceY) * postureT;
      extraTilt = sleepTilt * (1 - postureT);

      if (isWakingTransition) {
        // Beat 1: crisp startle shiver + tiny surprise pop
        if (wakeB1 > 0) {
          shakeX += Math.sin(standT * 110) * 1.6 * unitScale * wakeB1;
          scaleX -= wakeB1 * 0.05;
          scaleY += wakeB1 * 0.06;
          bounceY -= wakeB1 * 1.8 * unitScale;
        }
        // Beat 2: unmistakable cat yoga stretch ("伸大懒腰") — stretches wide & low, gently sways left-right twice!
        if (wakeStretch > 0) {
          scaleX += wakeStretch * 0.18 + Math.abs(wakeSway) * 0.045;
          scaleY -= wakeStretch * 0.11 + Math.abs(wakeSway) * 0.03;
          bounceY += wakeStretch * 1.3 * unitScale;
          shakeX += wakeSway * 2.2 * unitScale;
          extraTilt += wakeStretch * 0.09 + wakeSway * 0.095;
        }
        // Beat 3: joyful push-up hop off the pedestal into upright standing!
        if (wakeHop > 0) {
          scaleX -= wakeHop * 0.13;
          scaleY += wakeHop * 0.17;
          bounceY -= wakeHop * 8.2 * unitScale;
          extraTilt -= wakeHop * 0.045;
        }
        // Beat 4: juicy landing squash & settle into Tier 0 standing!
        if (wakeLand > 0) {
          scaleX += wakeLand * 0.095;
          scaleY -= wakeLand * 0.09;
          bounceY += wakeLand * 1.6 * unitScale;
        }
      }
    } else if (state === 'idle') {
      bounceY = Math.sin(now * 0.004 + (cat.index || 0)) * 1.5;
    } else if (state === 'winding') {
      // 3-stage crouch & tremor: relaxed early -> crouching pounce mid -> intense jitter in red zone!
      const jitter = Math.pow(progress, 2.5) * 4.4;
      shakeX = (Math.random() - 0.5) * jitter * 2;
      shakeY = (Math.random() - 0.5) * jitter * 1.5;
      if (cat.alreadyAwake) {
        // Seamless standing-idle -> gear-engage dip -> pounce crouch (zero frame-1 posture snap!)
        const windBlend = Math.min(1, progress / 0.14);
        const idleFade = (1 - windBlend) * Math.sin(now * 0.004 + (cat.index || 0)) * 1.5;
        const engageDip = Math.sin(windBlend * Math.PI);
        const crouch = Math.max(0, (progress - 0.18) / 0.82);
        scaleX = 1 + engageDip * 0.035 + crouch * 0.13;
        scaleY = 1 - engageDip * 0.035 - crouch * 0.12;
        bounceY = idleFade + engageDip * 0.9 + crouch * 2.5;
      } else if (isWakingPop) {
        // Subtle wake-up jolt right as key begins turning (0..12%)
        const wakeT = 1 - progress / 0.12;
        scaleX = 0.94 + (1 - wakeT) * 0.06;
        scaleY = 1.08 - (1 - wakeT) * 0.08;
        bounceY = -wakeT * 3.5;
      } else {
        // Subtle pounce crouch builds after 35%
        const crouch = Math.max(0, (progress - 0.25) / 0.75);
        scaleX = 1 + crouch * 0.13;
        scaleY = 1 - crouch * 0.12;
        bounceY = crouch * 2.5;
      }
      if (isClickActive) {
        // Sudden upward pop on CLICK!
        scaleX = 0.88;
        scaleY = 1.18;
        bounceY = -7;
      }
    } else if (state === 'perfect') {
      // Energetic happy bounce!
      const b = Math.abs(Math.sin(now * 0.011 + cat.index));
      bounceY = -b * 8;
      scaleX = 1 - b * 0.06;
      scaleY = 1 + b * 0.07;
    } else if (state === 'locked') {
      // Steady rhythmic bob proportional to vitality
      const speed = 0.004 + (cat.vitality / 100) * 0.006;
      const amp = 1.5 + (cat.vitality / 100) * 3.5;
      bounceY = -Math.abs(Math.sin(now * speed + cat.index)) * amp;
    } else if (state === 'snapped') {
      // Slumped & wobbly dizzy
      scaleX = 1.1;
      scaleY = 0.86;
      bounceY = 3;
      shakeX = Math.sin(now * 0.025) * 1.5;
    }

    const evo = getCatEvoProfile(cat);

    // Continuous chonkiness factor (0..1.05) for Orange Tabby's real-cat pear belly & floor-dragging primordial pouch!
    let orangeFat = 0;
    if (catId === 'orange' && !evo.snapped) {
      if (state === 'winding') {
        orangeFat = Math.max(0, Math.min(1.0, (progress - 0.14) / 0.80));
      } else if (state === 'perfect') {
        orangeFat = 1.05;
      } else if (cat.vitality > 18) {
        orangeFat = Math.min(1.05, Math.max(0, (cat.vitality - 18) / 96));
      }
      if (sleepT > 0.001) orangeFat *= postureT;
    }

    // Character-specific body morphing
    if (catId === 'orange') {
      if (evo.snapped) {
        // Deflated paper-thin orange cat fluttering sadly in the breeze!
        scaleX *= 0.44;
        scaleY *= 1.06;
        extraTilt = Math.sin(now * 0.007) * 0.14;
      } else if (orangeFat > 0.05) {
        // Keep the head adorable & proportional (NO ugly wide-head stretch!) — only gentle breathing bounce;
        // all the real chonkiness expands in the pear torso & sagging floor-dragging primordial pouch below!
        const breath = Math.sin(now * 0.0055) * (0.012 + orangeFat * 0.012);
        scaleX *= 1 + orangeFat * 0.06 + breath;
        scaleY *= 1 + orangeFat * 0.02 - breath * 0.4;
        // Heavy chonker stays slightly more grounded as belly approaches floor!
        if (state === 'perfect' || state === 'locked') {
          bounceY *= Math.max(0.45, 1 - orangeFat * 0.45);
        }
      }
    } else if (catId === 'shadow' && evo.snapped) {
      // Clones collided -> squashed flat into a black ink puddle cat!
      scaleX *= 1.38;
      scaleY *= 0.44;
      bounceY += 4.5;
    }

    // Skill-aim pounce crouch ("蓄力准备起跳"): low spring-loaded squat, hunter lean & butt-wiggle tremor!
    if (chargeEase > 0.001) {
      const aimSign = (cat.skillAimDx || 1) >= 0 ? 1 : -1;
      const unitS = scale / 2.75;
      bounceY *= 1 - chargeEase;
      bounceY += chargeEase * 2.8 * unitS;
      scaleX *= 1 + chargeEase * 0.25;
      scaleY *= 1 - chargeEase * 0.24;
      const wiggle = Math.sin(now * 0.038) * 0.055 * chargeEase;
      extraTilt += aimSign * 0.11 * chargeEase + wiggle;
      shakeX += Math.sin(now * 0.095) * 1.1 * chargeEase * unitS;
      shakeY += Math.cos(now * 0.082) * 0.55 * chargeEase * unitS;
    }

    ctx.save();
    ctx.translate(cx + shakeX, cy + bounceY + shakeY);

    // Ground shadow (widens generously under Orange's floor-dragging primordial pouch or loafing/stretching pose, narrows cleanly during hop!)
    const sleepShadowBase = catId === 'orange' ? 9.4 : catId === 'sphynx' ? 7.6 : 8.5;
    const shadowW =
      (catId === 'orange' && orangeFat > 0.05
        ? (7.5 + orangeFat * 5.8) * scale
        : sleepT > 0.001
        ? (sleepShadowBase + (7.5 - sleepShadowBase) * postureT + wakeStretch * 1.3 - wakeHop * 1.6) * scale
        : 7.5 * scale) *
      (1 + chargeEase * 0.16);
    const shadowH =
      catId === 'orange' && orangeFat > 0.5
        ? (2.2 + (orangeFat - 0.5) * 1.4) * scale
        : 2.2 * scale;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 8 * scale - bounceY * 0.4, shadowW, shadowH, 0, 0, Math.PI * 2);
    ctx.fill();

    // Pre-body World-Space Signature Effects (grounded sonic bass ripples, flanking shadow clones!)
    if (catId === 'maine') {
      drawMaineGroundUnder(ctx, scale, evo, now);
    } else if (catId === 'shadow') {
      drawShadowClonesUnder(ctx, scale, cat, evo, now);
    }

    // Perfect golden aura
    if (state === 'perfect') {
      const auraPulse = 0.25 + 0.12 * Math.sin(now * 0.012);
      ctx.fillStyle = `rgba(255, 214, 102, ${auraPulse})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, 10.5 * scale, 9.5 * scale, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Tier 2+ orbiting pixel energy motes (diegetic visual indicator of crossing Tier 2!)
    const activeVit = state === 'winding' ? progress * 100 : cat.vitality;
    if ((state === 'winding' && progress >= 0.75) || state === 'perfect' || (state === 'locked' && activeVit >= 75)) {
      const isHot = state === 'winding' && progress >= 0.86;
      const moteCount = state === 'perfect' ? 6 : 4;
      const orbitSpeed = state === 'perfect' ? 0.005 : isHot ? 0.01 : 0.006;
      for (let i = 0; i < moteCount; i++) {
        const a = now * orbitSpeed + (i * Math.PI * 2) / moteCount;
        const mx = Math.cos(a) * 9.8 * scale;
        const my = Math.sin(a) * 5.2 * scale + 0.5 * scale;
        ctx.fillStyle = state === 'perfect' ? '#ff2e4c' : isHot ? '#ff9f1c' : '#c084fc';
        ctx.fillRect(Math.round(mx - 0.6 * scale), Math.round(my - 0.6 * scale), Math.round(1.2 * scale), Math.round(1.2 * scale));
      }
    }

    // Apply squash & stretch anchored at feet (saved separately so world-space overlays stay crisp!)
    ctx.save();
    ctx.translate(0, 7 * scale);
    if (extraTilt) ctx.rotate(extraTilt);
    ctx.scale(scaleX, scaleY);
    ctx.translate(0, -7 * scale);

    const ox = -8 * scale;
    const oy = -8 * scale;

    // 1. Animated Clockwork Key sticking out the right/back side (slides outward neatly as Orange's belly swells!)
    const keyOutX = orangeFat > 0.05 ? orangeFat * 2.4 : 0;
    drawClockworkKey(ctx, ox + (13.5 + keyOutX) * scale, oy + 7.5 * scale, scale, cat, now);

    const isSphynx = catId === 'sphynx';

    // 1a. Sphynx-exclusive UNDER-LAYER: escalating static fur bristles & electric halo!
    // (Behind body silhouette so spiky hairs radiate cleanly out of head, cheeks, back & tail!)
    if (isSphynx) {
      drawSphynxStaticUnder(ctx, ox, oy, scale, cat, now);
    }

    // 1b. Generic bristling pixel fur spikes when nearing max tension (> 72%)!
    if (!isSphynx && catId !== 'orange' && state === 'winding' && progress > 0.72) {
      const spikeFlicker = Math.floor(now / 55) % 2;
      const spikeColor = progress > 0.88 && spikeFlicker ? '#fff3b0' : p.dark;
      // Back & cheek fur spikes standing on end!
      px(ctx, ox, oy, scale, 2, 3 + spikeFlicker * 0.4, 1, 1, spikeColor);
      px(ctx, ox, oy, scale, 2, 5, 1, 1, spikeColor);
      px(ctx, ox, oy, scale, 13, 3, 1, 1, spikeColor);
      px(ctx, ox, oy, scale, 6, 0, 1, 1, spikeColor);
      px(ctx, ox, oy, scale, 9, 0, 1, 1, spikeColor);
    }

    // 2. Tail (left side, shifts neatly outside Orange's plump lower flanks; curls quietly low when napping!)
    const tailPhase = cat.tailPhase || 0;
    const tensionAmp = state === 'winding' ? 1.1 + Math.pow(progress, 2.0) * 1.15 : 1.3;
    const sleepWag = Math.round(Math.sin(sleepPhase * 0.7) * 0.45);
    const standWag = Math.round(Math.sin(tailPhase) * tensionAmp);
    const wagOffset = isSleeping
      ? sleepWag
      : chargeEase > 0.05
      ? Math.round(Math.sin(now * 0.032) * 2.1 * chargeEase) + Math.round(standWag * (1 - chargeEase))
      : standWag;
    const tailLift =
      chargeEase > 0.05
        ? Math.round(chargeEase * 1.8)
        : state === 'winding' && progress > 0.55
        ? -Math.round((progress - 0.55) * 3.5)
        : state === 'snapped'
        ? 1
        : 0;
    const tipJitter =
      chargeEase > 0.35 || (state === 'winding' && progress > 0.72)
        ? Math.round((Math.random() - 0.5) * 1.6)
        : 0;
    const tailOutX = orangeFat > 0.05 ? -orangeFat * 2.6 : 0;
    if (isSleeping) {
      // Soft curled sleeping tail resting gently on the ground
      px(ctx, ox, oy, scale, 0.5, 12.2 + sleepWag * 0.4, 2.2, 1.8, p.dark);
      px(ctx, ox, oy, scale, 2.0, 12.6, 2.2, 1.6, p.body);
    } else if (isWakingTransition) {
      // Smoothly uncurl tail from curled resting -> high arched stretch tail (counter-swaying softly!) -> upright lively wag!
      const lerp = (a, b, t) => a + (b - a) * t;
      const tailStretchLift = -wakeStretch * 3.8 - wakeHop * 1.4;
      const tailSwayX = -wakeSway * 0.85;
      px(
        ctx,
        ox,
        oy,
        scale,
        lerp(0.5, 0, postureT) - wakeStretch * 0.6 + tailSwayX,
        lerp(12.2 + sleepWag * 0.4, 8 + standWag, postureT) + tailStretchLift,
        lerp(2.2, 2, postureT),
        lerp(1.8, 2, postureT),
        p.dark
      );
      px(
        ctx,
        ox,
        oy,
        scale,
        lerp(2.0, 1, postureT) - wakeStretch * 0.3 + tailSwayX * 0.5,
        lerp(12.6, 10 + Math.round(standWag * 0.5), postureT) + tailStretchLift * 0.55,
        lerp(2.2, 2, postureT),
        lerp(1.6, 2, postureT),
        p.body
      );
      px(ctx, ox, oy, scale, lerp(2.2, 2, postureT), lerp(12.0, 11, postureT) + tailStretchLift * 0.25, 2, lerp(1.6, 2, postureT), p.body);
    } else {
      px(ctx, ox, oy, scale, 0 + tailOutX, 8 + wagOffset + tailLift + tipJitter, 2, 2, p.dark);
      px(ctx, ox, oy, scale, 1 + tailOutX, 10 + Math.round(wagOffset * 0.5) + Math.round(tailLift * 0.5), 2, 2, p.body);
      px(ctx, ox, oy, scale, 2 + tailOutX * 0.7, 11, 2, 2, p.body);
    }

    // 3. Body & Torso + 4. Paws
    if (catId === 'orange' && orangeFat > 0.05) {
      drawOrangeChonkyTorso(ctx, ox, oy, scale, p, orangeFat, evo, now);
    } else if (sleepT > 0.001) {
      // Smooth morph from cozy loafed sleeping torso (tucked paws) -> front/back paw yoga stretch -> upright standing torso!
      const lerp = (a, b, t) => a + (b - a) * t;
      const loafPad = catId === 'orange' ? 1 : 0;
      const bodyX = lerp(2.5 - loafPad * 0.6, 3, postureT) - wakeStretch * 0.5;
      const bodyY = lerp(7.5, 7, postureT) + wakeStretch * 0.4;
      const bodyW = lerp(11 + loafPad * 1.2, 10, postureT) + wakeStretch * 1.0;
      const bodyH = lerp(6.5, 7, postureT) - wakeStretch * 0.4;
      px(ctx, ox, oy, scale, bodyX, bodyY, bodyW, bodyH, p.body);
      px(ctx, ox, oy, scale, lerp(3.5, 4, postureT), lerp(6.5, 6, postureT) + wakeStretch * 0.3, lerp(9, 8, postureT), lerp(1.2, 1, postureT), p.body);
      // Belly smoothly lifts & narrows as cat stands up
      px(
        ctx,
        ox,
        oy,
        scale,
        lerp(4.5 - loafPad * 0.4, 5, postureT),
        lerp(9.5, 9, postureT) + wakeStretch * 0.3,
        lerp(7 + loafPad * 0.8, 6, postureT),
        lerp(4.2, 4, postureT),
        p.belly
      );
      // Side shading
      px(ctx, ox, oy, scale, bodyX, bodyY, 1, 6, p.dark);
      px(ctx, ox, oy, scale, bodyX + bodyW - 1, bodyY, 1, 6, p.dark);
      // Collar + golden bell
      px(ctx, ox, oy, scale, 4, lerp(7.2, 7, postureT) + wakeStretch * 0.3, 8, 1, p.collar);
      px(ctx, ox, oy, scale, 7, lerp(8.2, 8, postureT) + wakeStretch * 0.3, 2, 1, '#ffd166');
      // Paws visibly stretch far forward & back during Beat 2 ("伸懒腰"), tuck briefly on hop, then plant firmly on ground!
      const leftPawX = lerp(4.8, 4, postureT) - wakeStretch * 2.1 + wakeHop * 0.4;
      const rightPawX = lerp(9.0, 10, postureT) + wakeStretch * 1.5 - wakeHop * 0.4;
      const pawY = lerp(13.4, 14, postureT) + wakeStretch * 0.2 - wakeHop * 0.4;
      px(ctx, ox, oy, scale, leftPawX, pawY, lerp(2.2, 2, postureT) + wakeStretch * 0.6, lerp(1.1, 1, postureT), p.dark);
      px(ctx, ox, oy, scale, rightPawX, pawY, lerp(2.2, 2, postureT) + wakeStretch * 0.4, lerp(1.1, 1, postureT), p.dark);
    } else {
      px(ctx, ox, oy, scale, 3, 7, 10, 7, p.body);
      px(ctx, ox, oy, scale, 4, 6, 8, 1, p.body);
      // Belly patch
      px(ctx, ox, oy, scale, 5, 9, 6, 4, p.belly);
      // Back stripes / shading
      px(ctx, ox, oy, scale, 3, 7, 1, 6, p.dark);
      px(ctx, ox, oy, scale, 12, 7, 1, 6, p.dark);
      // Collar + golden bell
      px(ctx, ox, oy, scale, 4, 7, 8, 1, p.collar);
      px(ctx, ox, oy, scale, 7, 8, 2, 1, '#ffd166');
      // 4. Paws
      px(ctx, ox, oy, scale, 4, 14, 2, 1, p.dark);
      px(ctx, ox, oy, scale, 10, 14, 2, 1, p.dark);
    }

    // 5. Head (settles slightly lower into the shoulders when napping, stretching, or crouching to pounce!)
    const headDrop = 0.9 * (1 - postureT) + wakeStretch * 0.45 + chargeEase * 1.1;
    px(ctx, ox, oy, scale, 3, 2 + headDrop, 10, 5, p.body);
    px(ctx, ox, oy, scale, 4, 1 + headDrop, 8, 1, p.body);
    // Forehead stripes (cute tabby marks)
    px(ctx, ox, oy, scale, 7, 1 + headDrop, 2, 2, p.dark);
    px(ctx, ox, oy, scale, 5, 2 + headDrop, 1, 1, p.dark);
    px(ctx, ox, oy, scale, 10, 2 + headDrop, 1, 1, p.dark);

    // 6. Ears (CRITICAL VISUAL CUE! Flattened airplane hunter ears during pounce crouch!)
    const earLift =
      (isClickActive
        ? -2
        : isWakingPop
        ? -1
        : state === 'winding' && progress > 0.65
        ? -1
        : state === 'winding' && cat.alreadyAwake && progress > 0.45
        ? -((progress - 0.45) / 0.2)
        : sleepT > 0.001
        ? 1.15 * (1 - postureT) - wakeB1 * 0.95 + wakeStretch * 0.35 - wakeHop * 0.9
        : state === 'snapped'
        ? 1
        : 0) +
      chargeEase * 1.35;
    const earOut = 0.55 * (1 - postureT) * (1 - wakeB1 * 0.7) + chargeEase * 1.15;
    // Left ear
    px(ctx, ox, oy, scale, 3 - earOut, 0 + earLift, 3, 2, p.body);
    px(ctx, ox, oy, scale, 3 - earOut, -1 + earLift, 2, 1, p.dark);
    px(ctx, ox, oy, scale, 4 - earOut, 0 + earLift, 1, 1, p.earInner);
    // Right ear
    px(ctx, ox, oy, scale, 10 + earOut, 0 + earLift, 3, 2, p.body);
    px(ctx, ox, oy, scale, 11 + earOut, -1 + earLift, 2, 1, p.dark);
    px(ctx, ox, oy, scale, 11 + earOut, 0 + earLift, 1, 1, p.earInner);

    // 7. Face / Eyes
    if (isSleeping || (isWakingTransition && standT < 0.18)) {
      // Peaceful closed curved sleeping eyes (`u u` / `- -`) & startle blink right at wake start!
      const eyeY = 4.2 + headDrop;
      px(ctx, ox, oy, scale, 4.4, eyeY, 2.6, 0.85, '#181825');
      px(ctx, ox, oy, scale, 4.8, eyeY + 0.55, 1.8, 0.55, p.dark);
      px(ctx, ox, oy, scale, 9.0, eyeY, 2.6, 0.85, '#181825');
      px(ctx, ox, oy, scale, 9.4, eyeY + 0.55, 1.8, 0.55, p.dark);
      // Soft tiny pink nose & peaceful sleeping cheek tint
      px(ctx, ox, oy, scale, 7.2, 5.2 + headDrop, 1.6, 0.85, '#ff9ebb');
      if (catId === 'orange' || catId === 'sphynx') {
        px(ctx, ox, oy, scale, 3.6, 5.0 + headDrop, 1.2, 0.75, 'rgba(255, 143, 171, 0.65)');
        px(ctx, ox, oy, scale, 11.2, 5.0 + headDrop, 1.2, 0.75, 'rgba(255, 143, 171, 0.65)');
      }
    } else if (isWakingTransition && standT < 0.52) {
      // Beat 2: Blissful happy squinting "^ ^" eyes while doing the swaying cat stretch!
      const eyeY = 3.7 + headDrop;
      px(ctx, ox, oy, scale, 4.3, eyeY + 0.55, 1.0, 0.75, '#181825');
      px(ctx, ox, oy, scale, 5.0, eyeY, 1.4, 0.75, '#181825');
      px(ctx, ox, oy, scale, 6.1, eyeY + 0.55, 1.0, 0.75, '#181825');
      px(ctx, ox, oy, scale, 8.9, eyeY + 0.55, 1.0, 0.75, '#181825');
      px(ctx, ox, oy, scale, 9.6, eyeY, 1.4, 0.75, '#181825');
      px(ctx, ox, oy, scale, 10.7, eyeY + 0.55, 1.0, 0.75, '#181825');
      // Cozy yawning / stretching little pink mouth!
      px(ctx, ox, oy, scale, 7.0, 5.0 + headDrop, 2.0, 1.25, '#ff7aa2');
    } else if (isWakingTransition && standT < 0.64) {
      // Groggy half-open blink right before hopping onto paws!
      const eyeY = 3.8 + headDrop;
      px(ctx, ox, oy, scale, 4.4, eyeY, 2.8, 1.15, p.dark);
      px(ctx, ox, oy, scale, 5.1, eyeY + 0.2, 1.4, 0.9, p.eye);
      px(ctx, ox, oy, scale, 8.8, eyeY, 2.8, 1.15, p.dark);
      px(ctx, ox, oy, scale, 9.5, eyeY + 0.2, 1.4, 0.9, p.eye);
      px(ctx, ox, oy, scale, 7, 5 + headDrop, 2, 1, '#ff9ebb');
    } else if (state === 'snapped') {
      // Dizzy X_X / @_@ eyes
      px(ctx, ox, oy, scale, 4, 3, 1, 1, '#111');
      px(ctx, ox, oy, scale, 6, 3, 1, 1, '#111');
      px(ctx, ox, oy, scale, 5, 4, 1, 1, '#111');
      px(ctx, ox, oy, scale, 9, 3, 1, 1, '#111');
      px(ctx, ox, oy, scale, 11, 3, 1, 1, '#111');
      px(ctx, ox, oy, scale, 10, 4, 1, 1, '#111');
      // Wobbly mouth
      px(ctx, ox, oy, scale, 7, 5, 2, 1, '#e63946');
    } else if (chargeEase > 0.25) {
      // Laser-focused hunter eyes locked onto target before leaping!
      const eyeShift = (cat.skillAimDx || 1) >= 0 ? 0.55 : -0.55;
      const ey = 3 + headDrop;
      px(ctx, ox, oy, scale, 4, ey, 3, 2, '#fff3b0');
      px(ctx, ox, oy, scale, 5 + eyeShift * 0.7, ey, 1.2, 2, '#111');
      px(ctx, ox, oy, scale, 9, ey, 3, 2, '#fff3b0');
      px(ctx, ox, oy, scale, 10 + eyeShift * 0.7, ey, 1.2, 2, '#111');
      // Fierce slanted hunter brows
      px(ctx, ox, oy, scale, 4.3, ey - 0.5, 2.5, 0.7, p.dark);
      px(ctx, ox, oy, scale, 9.2, ey - 0.5, 2.5, 0.7, p.dark);
      // Gritted tense mouth
      px(ctx, ox, oy, scale, 6.4, 5.1 + headDrop, 3.2, 0.9, '#ff595e');
    } else if (state === 'perfect') {
      // Sparkling star-eyes!
      px(ctx, ox, oy, scale, 5, 3, 2, 2, '#fff');
      px(ctx, ox, oy, scale, 5, 3, 1, 1, '#ffd166');
      px(ctx, ox, oy, scale, 9, 3, 2, 2, '#fff');
      px(ctx, ox, oy, scale, 10, 3, 1, 1, '#ffd166');
      // Happy smile
      px(ctx, ox, oy, scale, 7, 5, 2, 1, '#ff5d8f');
    } else if (isClickActive) {
      // Wide-eyed alert flash!
      px(ctx, ox, oy, scale, 4, 3, 3, 2, '#ffffff');
      px(ctx, ox, oy, scale, 5, 3, 1, 2, '#111');
      px(ctx, ox, oy, scale, 9, 3, 3, 2, '#ffffff');
      px(ctx, ox, oy, scale, 10, 3, 1, 2, '#111');
      px(ctx, ox, oy, scale, 7, 5, 2, 1, '#ff5d8f');
    } else if (state === 'winding' && !cat.alreadyAwake && !isWakingTransition && progress < 0.35) {
      // Stage 1 (0~35%): Cozy relaxed half-lidded eyes (effortless start!)
      px(ctx, ox, oy, scale, 4, 4, 3, 1, p.dark);
      px(ctx, ox, oy, scale, 5, 4, 1, 1, p.eye);
      px(ctx, ox, oy, scale, 9, 4, 3, 1, p.dark);
      px(ctx, ox, oy, scale, 10, 4, 1, 1, p.eye);
      px(ctx, ox, oy, scale, 7, 5, 2, 1, '#ff9ebb');
    } else if (state === 'winding' && progress >= 0.75) {
      // Stage 3 (75%+): Laser-focused intense wide eyes with bright gleaming highlight!
      px(ctx, ox, oy, scale, 4, 3, 3, 2, '#fff3b0');
      px(ctx, ox, oy, scale, 5, 3, 1, 2, '#111');
      px(ctx, ox, oy, scale, 9, 3, 3, 2, '#fff3b0');
      px(ctx, ox, oy, scale, 10, 3, 1, 2, '#111');
      // Gritted tense mouth
      px(ctx, ox, oy, scale, 6, 5, 4, 1, '#ff595e');
    } else {
      // Normal / awake / Stage 2 focused eyes
      const blink = state === 'idle' && !isWakingTransition && Math.sin(now * 0.002 + cat.index * 3) > 0.96;
      if (blink) {
        px(ctx, ox, oy, scale, 5, 4 + headDrop, 2, 1, '#111');
        px(ctx, ox, oy, scale, 9, 4 + headDrop, 2, 1, '#111');
      } else {
        px(ctx, ox, oy, scale, 5, 3 + headDrop, 2, 2, p.eye);
        px(ctx, ox, oy, scale, 5, 3 + headDrop, 1, 1, '#fff');
        px(ctx, ox, oy, scale, 9, 3 + headDrop, 2, 2, p.eye);
        px(ctx, ox, oy, scale, 9, 3 + headDrop, 1, 1, '#fff');
      }
      // Cute nose (or happy little meow mouth right as it hops up awake!)
      if (isWakingTransition && standT >= 0.60) {
        px(ctx, ox, oy, scale, 7, 5 + headDrop, 2, 1.2, '#ff5d8f');
      } else {
        px(ctx, ox, oy, scale, 7, 5 + headDrop, 2, 1, '#ff9ebb');
      }
    }

    // 7b. Character-exclusive BODY-SPACE OVER-LAYERS (Sleeping Personas | Wake-up Pop | Winding Evo!)
    if (isSleeping) {
      drawSleepingCatBodyOver(ctx, ox, oy, scale, cat, sleepBreath, now);
    } else if (isWakingTransition && standT < 0.24) {
      if (catId === 'orange') {
        drawOrangeBubblePop(ctx, ox, oy, scale, (standT / 0.24) * 0.11);
      } else if (catId === 'shadow') {
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - standT / 0.24);
        drawSleepingCatBodyOver(ctx, ox, oy, scale, cat, sleepBreath, now);
        ctx.restore();
      }
    } else if (isWakingPop && catId === 'orange') {
      drawOrangeBubblePop(ctx, ox, oy, scale, progress);
    }
    if (isSphynx) {
      drawSphynxStaticOver(ctx, ox, oy, scale, cat, now);
    } else if (catId === 'shadow') {
      drawShadowBodyOver(ctx, ox, oy, scale, cat, evo, now);
    } else if (catId === 'orange') {
      drawOrangeBodyOver(ctx, ox, oy, scale, cat, evo, now);
    } else if (catId === 'maine') {
      drawMaineBodyOver(ctx, ox, oy, scale, cat, evo, now, isSleeping);
    }

    // Restore body squash/stretch so world-space barriers, sonic waves & slash arcs stay crisp & undistorted!
    ctx.restore();

    // 7c. Character-exclusive WORLD-SPACE OVER-LAYERS (Sleeping Props | Wake-Up Stretch/Hop VFX | Orange Shield | Maine Lion Roar | Shadow Slash!)
    if (isSleeping) {
      drawSleepingCatWorldOver(ctx, scale, cat, sleepBreath, now);
    } else if (isWakingTransition) {
      if (standT < 0.24 && catId === 'maine') {
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - standT / 0.24);
        drawSleepingCatWorldOver(ctx, scale, cat, sleepBreath, now);
        ctx.restore();
      }
      drawCatWakeUpVfx(ctx, scale, standT, bounceY);
    }
    if (catId === 'orange') {
      drawOrangeShieldOver(ctx, scale, evo, now);
    } else if (catId === 'maine') {
      drawMaineRoarOver(ctx, scale, cat, evo, now);
    } else if (catId === 'shadow') {
      drawShadowSlashOver(ctx, scale, evo, now);
    }

    // 8. Visual "!" alert above ears when CLICK triggers (if visual hints enabled)
    if (isClickActive && cat.showVisualClick) {
      const flashAlpha = Math.min(1, cat.clickFlash * 1.4);
      ctx.save();
      ctx.globalAlpha = flashAlpha;
      // Bright pixel exclamation mark above head
      px(ctx, ox, oy, scale, 7, -7, 2, 4, '#fff3b0');
      px(ctx, ox, oy, scale, 7, -2, 2, 1, '#ff595e');
      // Four-point pixel starburst on the key!
      const kx = ox + 15.5 * scale;
      const ky = oy + 7.5 * scale;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(kx - 1.5 * scale, ky - 5.5 * scale, 3 * scale, 11 * scale);
      ctx.fillRect(kx - 5.5 * scale, ky - 1.5 * scale, 11 * scale, 3 * scale);
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(kx - 1 * scale, ky - 4 * scale, 2 * scale, 8 * scale);
      ctx.fillRect(kx - 4 * scale, ky - 1 * scale, 8 * scale, 2 * scale);
      ctx.restore();
    }

    ctx.restore();
  }

  // =========================================================================
  // 0. 💤 SLEEPING / UNWOUND PERSONAS (4 Cat-Specific Cozy Napping Details!)
  // =========================================================================

  function drawSleepingCatBodyOver(ctx, ox, oy, s, cat, sleepBreath, now) {
    const catId = cat.profile ? cat.profile.id : '';

    if (catId === 'shadow') {
      // 🥷 Shadow Cat: Crimson ninja scarf pulled HIGH over chin, mouth & nose while nodding off!
      px(ctx, ox, oy, s, 2.8, 6.2, 10.4, 2.5, '#ef476f');
      px(ctx, ox, oy, s, 3.3, 6.0, 9.4, 0.8, '#ff758f'); // crisp top fold highlight
      px(ctx, ox, oy, s, 3.0, 8.1, 10.0, 0.8, '#b5173e'); // lower fold shadow
      // Lazy resting scarf tail draped softly down the left shoulder
      const sway = Math.sin(now * 0.002) * 0.25;
      px(ctx, ox, oy, s, 1.5, 7.6 + sway, 1.8, 2.4, '#d90429');
      px(ctx, ox, oy, s, 1.0, 9.6 + sway, 1.6, 1.8, '#ef476f');
    } else if (catId === 'orange') {
      // 🛡️ Orange Tabby: Breathing translucent pixel snot bubble right on the nose!
      const bNorm = (sleepBreath + 1) * 0.5; // 0..1 smooth inflate/deflate
      const br = (1.15 + bNorm * 1.45) * s;
      const bx = ox + 8.6 * s + br * 0.45;
      const by = oy + 6.4 * s + br * 0.25;
      ctx.save();
      ctx.fillStyle = 'rgba(186, 230, 253, 0.72)';
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.95)';
      ctx.lineWidth = Math.max(1, s * 0.24);
      ctx.stroke();
      // Gleaming crisp pixel specular dot on upper-left of bubble
      ctx.fillStyle = '#ffffff';
      const dotSz = Math.max(1.5, s * 0.42);
      ctx.fillRect(Math.round(bx - br * 0.45), Math.round(by - br * 0.45), Math.round(dotSz), Math.round(dotSz));
      ctx.restore();
    }
  }

  function drawCatWakeUpVfx(ctx, s, standT, bounceY) {
    // 1. Beat 1 (0.02..0.28): Crisp golden pixel "!" startle mark right above head!
    if (standT > 0.02 && standT < 0.28) {
      const t = (standT - 0.02) / 0.26;
      const pop = t < 0.35 ? 0.65 + (t / 0.35) * 0.45 : 1.1 - ((t - 0.35) / 0.65) * 0.12;
      const alpha = t > 0.72 ? Math.max(0, 1 - (t - 0.72) / 0.28) : 1;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(0, -10.2 * s - t * 1.4 * s);
      ctx.scale(pop, pop);
      ctx.fillStyle = '#141626';
      ctx.fillRect(Math.round(-1.1 * s), Math.round(-3.1 * s), Math.round(2.2 * s), Math.round(3.6 * s));
      ctx.fillRect(Math.round(-1.1 * s), Math.round(0.9 * s), Math.round(2.2 * s), Math.round(1.6 * s));
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(Math.round(-0.65 * s), Math.round(-2.6 * s), Math.round(1.3 * s), Math.round(2.7 * s));
      ctx.fillRect(Math.round(-0.65 * s), Math.round(1.25 * s), Math.round(1.3 * s), Math.round(0.95 * s));
      ctx.restore();
    }

    // 2. Beat 2 (0.20..0.60): Cute golden stretch shimmer lines swaying gently along with the 2 stretch wiggles!
    if (standT > 0.20 && standT < 0.60) {
      const t = (standT - 0.20) / 0.40;
      const alpha = Math.sin(t * Math.PI) * 0.9;
      const swayOff = Math.sin(t * Math.PI * 4) * 1.1 * s;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = Math.max(1.5, s * 0.28);
      ctx.lineCap = 'round';
      // Left stretch arc
      ctx.beginPath();
      ctx.arc(-8.6 * s - t * 1.1 * s + swayOff, 2.8 * s, 1.8 * s, Math.PI * 0.65, Math.PI * 1.35);
      ctx.stroke();
      // Right stretch arc
      ctx.beginPath();
      ctx.arc(8.6 * s + t * 1.1 * s + swayOff, 2.8 * s, 1.8 * s, -Math.PI * 0.35, Math.PI * 0.35);
      ctx.stroke();
      ctx.restore();
    }

    // 3. Beat 3 takeoff (0.62..0.78) & Beat 4 landing (0.86..0.995): Crisp pixel paw dust puffs on the ground!
    const drawDustBurst = (t, spread) => {
      const alpha = Math.max(0, 1 - t) * 0.82;
      const sz = Math.max(2, s * (0.95 - t * 0.35));
      const gy = 7.4 * s - bounceY;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(Math.round((-4.6 - t * spread) * s - sz / 2), Math.round(gy - t * 1.4 * s), Math.round(sz), Math.round(sz));
      ctx.fillRect(Math.round((4.6 + t * spread) * s - sz / 2), Math.round(gy - t * 1.4 * s), Math.round(sz), Math.round(sz));
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(Math.round((-2.6 - t * spread * 0.7) * s - sz * 0.35), Math.round(gy - t * 0.7 * s), Math.round(sz * 0.7), Math.round(sz * 0.7));
      ctx.fillRect(Math.round((2.6 + t * spread * 0.7) * s - sz * 0.35), Math.round(gy - t * 0.7 * s), Math.round(sz * 0.7), Math.round(sz * 0.7));
      ctx.restore();
    };
    if (standT >= 0.62 && standT < 0.78) {
      drawDustBurst((standT - 0.62) / 0.16, 2.8);
    } else if (standT >= 0.86 && standT < 0.995) {
      drawDustBurst((standT - 0.86) / 0.135, 3.6);
    }
  }

  function drawOrangeBubblePop(ctx, ox, oy, s, progress) {
    // Crisp "*pop!*" burst of 4 sparkling ice-blue droplets as Orange wakes up!
    const t = Math.min(1, progress / 0.11);
    const cx = ox + 9.2 * s;
    const cy = oy + 6.0 * s;
    const dirs = [
      [-1, -0.8],
      [1.1, -0.6],
      [-0.8, 0.9],
      [1.0, 0.85],
    ];
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - t);
    dirs.forEach(([dx, dy], idx) => {
      const dist = (1.2 + t * 3.6) * s;
      ctx.fillStyle = idx % 2 === 0 ? '#ffffff' : '#7dd3fc';
      const sz = Math.max(2, s * 0.55 * (1 - t * 0.4));
      ctx.fillRect(Math.round(cx + dx * dist), Math.round(cy + dy * dist), Math.round(sz), Math.round(sz));
    });
    ctx.restore();
  }

  function drawSleepingCatWorldOver(ctx, s, cat, sleepBreath, now) {
    const catId = cat.profile ? cat.profile.id : '';

    if (catId === 'maine') {
      // ⚔️ Lion-Roar Maine Coon: Cozy curled-up giant fluffy ruff & deep rumbling bass snore ripples + bold golden Zs!
      ctx.save();
      // Subtle bass snore soundwave arc pulsing out in sync with deep chest breathing
      const snorePulse = (now * 0.0011) % 1;
      ctx.globalAlpha = Math.sin(snorePulse * Math.PI) * 0.55;
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = Math.max(1.2, s * 0.26);
      ctx.beginPath();
      ctx.arc(0, 1.8 * s, (7.6 + snorePulse * 5.2) * s, -Math.PI * 0.36, Math.PI * 0.14);
      ctx.stroke();

      // Bold golden pixel snore Zs drifting up from Maine's thunderous bass purr-snore!
      for (let i = 0; i < 2; i++) {
        const zPh = ((now * 0.0005 + i * 0.5) % 1);
        const zx = 3.8 * s + i * 2.2 * s + Math.sin(zPh * 4 + i) * 1.4 * s;
        const zy = -5.6 * s - zPh * 5.2 * s;
        ctx.globalAlpha = Math.sin(zPh * Math.PI) * 0.92;
        ctx.fillStyle = '#ffd166';
        ctx.font = `900 ${Math.round((2.6 + i * 0.65) * s)}px monospace`;
        ctx.textAlign = 'center';
        ctx.fillText('Z', zx, zy);
      }
      ctx.restore();
    } else if (catId === 'sphynx') {
      // 🧙 Sphynx Cat: Chilly tucked-in hairless cat emitting tiny crackling cyan-white static sparks!
      const shiverCycle = ((now * 0.00042 + (cat.index || 0) * 0.5) % 1);
      const isShivering = shiverCycle < 0.24;
      const sparkCount = isShivering ? 4 : 2;
      ctx.save();
      for (let i = 0; i < sparkCount; i++) {
        const ph = ((now * (isShivering ? 0.0024 : 0.0011) + i * 0.29) % 1);
        const ang = -Math.PI * 0.82 + (i / Math.max(1, sparkCount - 1)) * Math.PI * 0.64;
        const dist = (5.4 + ph * 3.4) * s;
        const sx = Math.cos(ang) * dist;
        const sy = -1.6 * s + Math.sin(ang) * dist;
        ctx.globalAlpha = Math.sin(ph * Math.PI) * (isShivering ? 0.95 : 0.6);
        ctx.fillStyle = i % 2 === 0 ? '#72efdd' : '#ffffff';
        const sz = Math.max(2, Math.round(0.85 * s));
        ctx.fillRect(Math.round(sx - sz / 2), Math.round(sy - sz / 2), sz, sz);
        if (isShivering && i % 2 === 0) {
          // Tiny cross-glint on shiver static spark
          ctx.fillRect(Math.round(sx - sz * 1.1), Math.round(sy - sz * 0.2), Math.round(sz * 2.2), Math.max(1, Math.round(sz * 0.45)));
        }
      }
      ctx.restore();
    }
  }

  /**
   * Unified per-cat evolution profile across all 4 cats!
   * level 0 (<13) | 0.5 (13..34) | 1 (Tier 1: 35..74) | 2 (Tier 2: 75..109) | 3 (Tier 3 / near-max >=88% / perfect) | snapped
   */
  function getCatEvoProfile(cat) {
    const state = cat.state;
    if (state === 'snapped') {
      return { level: -1, charge: 0.4, snapped: true };
    }
    const vit = state === 'winding' ? cat.progress * 100 : (cat.vitality || 0);
    if (state === 'perfect' || vit >= 110 || (state === 'winding' && cat.progress >= 0.88)) {
      return { level: 3, charge: 1.0, snapped: false };
    }
    if (vit >= 75) {
      const sub = Math.min(1, (vit - 75) / 35);
      return { level: 2, charge: 0.58 + sub * 0.34, snapped: false };
    }
    if (vit >= 35) {
      const sub = Math.min(1, (vit - 35) / 40);
      return { level: 1, charge: 0.24 + sub * 0.32, snapped: false };
    }
    if (vit > 12) {
      return { level: 0.5, charge: 0.12, snapped: false };
    }
    return { level: 0, charge: 0, snapped: false };
  }

  // =========================================================================
  // 1. 🥷 SHADOW CAT (方案 A: 暗影分身 + 寒光利爪 | 滑牙: 扁扁墨水猫)
  // =========================================================================

  function drawShadowClonesUnder(ctx, s, cat, evo, now) {
    // Snapped: dark ink puddle spreading under the flattened black cat!
    if (evo.snapped) {
      ctx.save();
      ctx.fillStyle = 'rgba(18, 20, 34, 0.85)';
      ctx.beginPath();
      ctx.ellipse(0, 7.6 * s, 11.2 * s, 2.8 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2b2d42';
      ctx.beginPath();
      ctx.ellipse(-6.5 * s, 8.2 * s, 2.4 * s, 1.0 * s, 0, 0, Math.PI * 2);
      ctx.ellipse(7.2 * s, 7.2 * s, 1.9 * s, 0.8 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (evo.level < 1) return;

    // Level 1+: Rising dark-violet shadow wisps behind the assassin
    const wispCount = evo.level >= 3 ? 6 : evo.level >= 2 ? 4 : 2;
    ctx.save();
    for (let i = 0; i < wispCount; i++) {
      const ph = ((now * 0.0018 + i / wispCount) % 1);
      const wx = Math.sin(ph * 6 + i * 2.1) * (4 + evo.level * 1.6) * s;
      const wy = (5 - ph * 14) * s;
      const sz = (1.6 - ph * 0.8) * s;
      ctx.globalAlpha = (1 - ph) * (evo.level >= 3 ? 0.55 : 0.36);
      ctx.fillStyle = evo.level >= 3 && i % 2 === 0 ? '#ff2e4c' : '#7c3aed';
      ctx.fillRect(Math.round(wx - sz / 2), Math.round(wy - sz / 2), Math.round(sz), Math.round(sz));
    }
    ctx.restore();

    // Level 2 & 3: Flanking Semi-Transparent Shadow Afterimage Clones swaying left & right!
    if (evo.level >= 2) {
      const sway = Math.sin(now * (evo.level >= 3 ? 0.014 : 0.008)) * 1.4 * s;
      const spread = (evo.level >= 3 ? 8.2 : 5.8) * s;
      const cloneAlpha = evo.level >= 3 ? 0.48 : 0.30;
      const rimCol = evo.level >= 3 ? '#ff2e4c' : '#a855f7';

      [-1, 1].forEach((side) => {
        ctx.save();
        ctx.translate(side * spread + sway * side, (evo.level >= 3 ? -0.8 : 0.4) * s);
        ctx.globalAlpha = cloneAlpha;
        const cox = -8 * s;
        const coy = -8 * s;
        // Crisp dark shadow-cat silhouette (ears + head + body + glowing eyes!)
        px(ctx, cox, coy, s, 3, 0, 3, 2, '#141226');
        px(ctx, cox, coy, s, 10, 0, 3, 2, '#141226');
        px(ctx, cox, coy, s, 3, 2, 10, 5, '#1b1836');
        px(ctx, cox, coy, s, 3, 7, 10, 7, '#141226');
        // Colored assassin aura edge
        px(ctx, cox, coy, s, side < 0 ? 2 : 13, 2, 1, 11, rimCol);
        // Piercing clone eyes!
        const eyeCol = evo.level >= 3 ? '#ff2e4c' : '#ffd166';
        px(ctx, cox, coy, s, 5, 3, 2, 1, eyeCol);
        px(ctx, cox, coy, s, 9, 3, 2, 1, eyeCol);
        ctx.restore();
      });
    }
  }

  function drawShadowBodyOver(ctx, ox, oy, s, cat, evo, now) {
    // Snapped: crooked knotted crimson scarf draped clumsily over the flattened ink-cat's ear!
    if (evo.snapped) {
      px(ctx, ox, oy, s, 2, 1, 4, 1.5, '#ef476f');
      px(ctx, ox, oy, s, 1, 2.5, 2, 3, '#d90429');
      px(ctx, ox, oy, s, 10, 5, 4, 1.5, '#ef476f');
      return;
    }

    if (evo.level < 1) return;

    // 1. Wind-whipped crimson ninja scarf streaming leftward behind the collar (Tier 2+)!
    if (evo.level >= 2) {
      const wave1 = Math.sin(now * 0.018) * 1.0;
      const wave2 = Math.sin(now * 0.018 - 1.4) * 1.4;
      const scarfLen = evo.level >= 3 ? 6 : 4;
      for (let i = 0; i < scarfLen; i++) {
        const t = i / scarfLen;
        const sx = 3.2 - i * 1.05;
        const sy = 6.8 + wave1 * t + (i > 2 ? wave2 * 0.5 : 0);
        const col = evo.level >= 3 && i >= scarfLen - 2 ? '#ffd166' : i % 2 === 0 ? '#ff2e4c' : '#ef476f';
        px(ctx, ox, oy, s, sx, sy, 1.3, 1.1, col);
      }
    }

    // 2. Gleaming Pixel Assassin Claws extending from paws!
    const clawLen = evo.level >= 3 ? 2.6 : evo.level >= 2 ? 1.9 : 1.3;
    const clawCol = evo.level >= 3 ? '#fff3b0' : evo.level >= 2 ? '#e9d5ff' : '#f8fafc';
    const clawRim = evo.level >= 3 ? '#ff2e4c' : evo.level >= 2 ? '#c084fc' : '#94a3b8';
    const glint = Math.floor(now / 120) % 2 === 0;
    // Left front claws (3 sharp blades angling down-left)
    [0, 1, 2].forEach((c) => {
      px(ctx, ox, oy, s, 2.2 - clawLen * 0.6 + c * 0.5, 11.4 + c * 0.8, clawLen, 0.7, glint && c === 1 ? '#ffffff' : clawCol);
      px(ctx, ox, oy, s, 2.6 - clawLen * 0.5 + c * 0.5, 12.0 + c * 0.8, clawLen * 0.7, 0.45, clawRim);
    });
    // Right front claws
    [0, 1, 2].forEach((c) => {
      px(ctx, ox, oy, s, 11.5 + c * 0.4, 11.4 + c * 0.8, clawLen, 0.7, glint && c === 1 ? '#ffffff' : clawCol);
      px(ctx, ox, oy, s, 11.7 + c * 0.4, 12.0 + c * 0.8, clawLen * 0.7, 0.45, clawRim);
    });

    // 3. Tier 3 Frenzy: Anime Crimson Eye-Trail Streaks blazing from both eyes!
    if (evo.level >= 3) {
      const trailPulse = 0.75 + 0.25 * Math.sin(now * 0.025);
      ctx.save();
      ctx.globalAlpha = trailPulse;
      // Left eye blazing crimson streak
      ctx.fillStyle = '#ff2e4c';
      ctx.beginPath();
      ctx.moveTo(ox + 5.2 * s, oy + 3.2 * s);
      ctx.lineTo(ox + 5.2 * s, oy + 4.8 * s);
      ctx.lineTo(ox - 1.2 * s, oy + 2.2 * s);
      ctx.closePath();
      ctx.fill();
      // Right eye blazing crimson streak
      ctx.beginPath();
      ctx.moveTo(ox + 10.6 * s, oy + 3.2 * s);
      ctx.lineTo(ox + 10.6 * s, oy + 4.8 * s);
      ctx.lineTo(ox + 16.5 * s, oy + 1.8 * s);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  function drawShadowSlashOver(ctx, s, evo, now) {
    if (evo.snapped || evo.level < 2) return;
    // High-speed translucent razor slash crescents flashing around Shadow Cat!
    const rate = evo.level >= 3 ? 110 : 210;
    const tick = Math.floor(now / rate);
    const arcCount = evo.level >= 3 ? 2 : 1;

    ctx.save();
    for (let i = 0; i < arcCount; i++) {
      const phase = ((now / rate) + i * 0.5) % 1;
      if (evo.level === 2 && (tick + i) % 2 !== 0) continue;
      const seed = tick * 17 + i * 31;
      const ang = ((seed * 1.414) % 1) * Math.PI * 2;
      const r = (8.8 + evo.level * 1.2) * s;
      ctx.save();
      ctx.rotate(ang);
      ctx.globalAlpha = Math.sin(phase * Math.PI) * (evo.level >= 3 ? 0.9 : 0.62);
      ctx.strokeStyle = evo.level >= 3 ? (i === 0 ? '#ff2e4c' : '#ffd166') : '#c084fc';
      ctx.lineWidth = Math.max(1.8, s * 0.42);
      ctx.beginPath();
      ctx.arc(0, 0, r, -0.75, 0.75);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(0.9, s * 0.16);
      ctx.beginPath();
      ctx.arc(0, 0, r, -0.6, 0.6);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  // =========================================================================
  // 2. 🛡️ ORANGE TABBY (方案 C: 真实梨形肥橘 + 垂坠拖地原始袋盾 | 滑牙: 泄气纸片橘猫)
  // =========================================================================

  /**
   * Authentic real-chonker pear-shaped torso & floor-dragging primordial pouch (原始袋)!
   * Head stays cute & proportional while lower belly balloons sideways AND sags downward
   * toward the floor with gravitational jelly jiggle, squeezing stubby paws out to the sides!
   */
  function drawOrangeChonkyTorso(ctx, ox, oy, s, p, fat, evo, now) {
    // Locked tuned breathing & primordial pouch wobble (swayX 0.30, swayY 0.65, freq 0.55, flapMult 1.20)
    const jigX = Math.sin(now * 0.008 * 0.55) * (0.26 + fat * 0.48) * 0.30;
    const jigY = Math.sin(now * 0.0092 * 0.55) * (0.16 + fat * 0.30) * 0.65;

    const shoulderEx = fat * 1.1;  // slight plump shoulders
    const midEx = fat * 3.1;       // wide pear waist / love handles
    const pouchEx = fat * 3.9;     // widest chubby lower hips & primordial pouch!
    const sag = fat * 2.15;        // droops downward from y=14 all the way to floor at y≈16.1!

    // 1. Neck & upper shoulders (connects cleanly under cute normal-sized head!)
    px(ctx, ox, oy, s, 4, 6, 8, 1.2, p.body);
    px(ctx, ox, oy, s, 3 - shoulderEx, 7, 10 + shoulderEx * 2, 2.2, p.body);

    // 2. Plump pear-shaped mid-torso (flares outward dramatically below collar!)
    px(ctx, ox, oy, s, 3 - midEx, 9, 10 + midEx * 2, 2.6, p.body);
    // Warm tabby side stripes curving on the plump outer hips
    px(ctx, ox, oy, s, 3 - midEx, 9.2, 1.3, 2.2, p.dark);
    px(ctx, ox, oy, s, 11.7 + midEx, 9.2, 1.3, 2.2, p.dark);

    // 3. Lower swollen hips & floor-dragging belly mass (sways gently with jelly inertia!)
    const lowerX = 3 - pouchEx + jigX * 0.55;
    const lowerW = 10 + pouchEx * 2;
    px(ctx, ox, oy, s, lowerX, 11.2, lowerW, 2.6 + sag * 0.65, p.body);
    // Outer flank shading
    px(ctx, ox, oy, s, lowerX, 11.4, 1.3, 2.2 + sag * 0.55, p.dark);
    px(ctx, ox, oy, s, lowerX + lowerW - 1.3, 11.4, 1.3, 2.2 + sag * 0.55, p.dark);

    // 4. Little stubby paws squeezed outward to the sides by the giant belly!
    const pawOut = fat * 2.55;
    px(ctx, ox, oy, s, 3.6 - pawOut, 14.1, 2.1, 1.2, p.dark);
    px(ctx, ox, oy, s, 10.3 + pawOut, 14.1, 2.1, 1.2, p.dark);
    // Tiny pink toe-bean hint peeking out at Lv2+
    if (fat >= 0.55) {
      px(ctx, ox, oy, s, 3.9 - pawOut, 14.6, 0.9, 0.6, '#ff8fab');
      px(ctx, ox, oy, s, 11.2 + pawOut, 14.6, 0.9, 0.6, '#ff8fab');
    }

    // 5. THE GLORIOUS PRIMORDIAL POUCH (原始袋)!
    // Sags lower & rounder with cream fur + soft gravity fold crease right onto the floor!
    const pouchW = 6.2 + fat * 6.4;
    const pouchX = 8 - pouchW / 2 + jigX;
    const pouchTopY = 9.0;
    const pouchBottomY = 13.4 + sag + jigY * 0.6;
    const pouchH = pouchBottomY - pouchTopY;

    // Upper cream belly expanding downward
    px(ctx, ox, oy, s, 8 - (pouchW * 0.84) / 2 + jigX * 0.4, pouchTopY, pouchW * 0.84, 2.4, p.belly);
    // Bulging lower primordial pouch core (widest near the bottom, teardrop silhouette!)
    px(ctx, ox, oy, s, pouchX, 11.0, pouchW, Math.max(1.8, pouchH - 2.4), p.belly);

    // Drooping rounded bottom belly flap (gets wider & squishes flat against floor at high fat!)
    const flapW = pouchW * (fat >= 0.82 ? 0.92 : 0.78);
    const flapX = 8 - flapW / 2 + jigX * 1.20;
    const flapY = pouchBottomY - 0.8;
    // Soft warm belly-fold shadow crease underneath the pouch (sells the heavy dangling weight!)
    px(ctx, ox, oy, s, flapX - 0.4, flapY + 0.35, flapW + 0.8, 1.15, p.dark);
    // Soft cream hanging flap overlapping the shadow crease
    px(ctx, ox, oy, s, flapX, flapY - 0.35, flapW, 1.15, p.belly);

    // Cute pixel "×" belly button right on the plump cream primordial pouch!
    if (fat >= 0.25) {
      const ncx = 7.75 + jigX * 0.7;
      const ncy = 12.1 + sag * 0.42 + jigY * 0.4;
      const arm = fat >= 0.75 ? 0.58 : 0.46;
      const dot = fat >= 0.75 ? 0.56 : 0.46;
      const navelCol = '#d48c54';
      px(ctx, ox, oy, s, ncx, ncy, dot, dot, navelCol);
      px(ctx, ox, oy, s, ncx - arm, ncy - arm, dot, dot, navelCol);
      px(ctx, ox, oy, s, ncx + arm, ncy - arm, dot, dot, navelCol);
      px(ctx, ox, oy, s, ncx - arm, ncy + arm, dot, dot, navelCol);
      px(ctx, ox, oy, s, ncx + arm, ncy + arm, dot, dot, navelCol);
    }

    // At Tier 3 (floor-dragging sploot!): subtle floor-contact cushion squish & cozy dust puff!
    if (fat >= 0.85) {
      px(ctx, ox, oy, s, flapX - 0.9, flapY + 1.15, flapW + 1.8, 0.65, '#f4a261');
      px(ctx, ox, oy, s, flapX - 0.3, flapY + 1.45, flapW + 0.6, 0.45, p.dark);
    }

    // 6. Snug teal collar + golden bell sitting high above the exploding belly!
    px(ctx, ox, oy, s, 4 - shoulderEx * 0.4, 7.1, 8 + shoulderEx * 0.8, 1.0, p.collar);
    px(ctx, ox, oy, s, 7, 8.1, 2, 1.0, '#ffd166');

    // 7. Glossy taut belly sheen on Tier 2+!
    if (evo.level >= 2) {
      const sheen = Math.floor(now / 170) % 2 === 0 ? '#ffffff' : '#fff3b0';
      px(ctx, ox, oy, s, pouchX + 1.2, 11.4, 2.2, 0.9, sheen);
      px(ctx, ox, oy, s, pouchX + 0.9, 12.3, 1.0, 1.2, sheen);
    }
  }

  function drawOrangeBodyOver(ctx, ox, oy, s, cat, evo, now) {
    if (evo.snapped || evo.level < 1) return;
    // Cute puffed chubby cheek blush as Orange holds his breath to puff up!
    px(ctx, ox, oy, s, 3.4, 4.7, 1.5, 0.95, '#ff8fab');
    px(ctx, ox, oy, s, 11.1, 4.7, 1.5, 0.95, '#ff8fab');
  }

  function drawOrangeShieldOver(ctx, s, evo, now) {
    // Snapped: comedic hissing deflation steam puffs drifting off the paper-thin cat!
    if (evo.snapped) {
      ctx.save();
      for (let i = 0; i < 3; i++) {
        const ph = ((now * 0.0022 + i * 0.33) % 1);
        const dir = i % 2 === 0 ? -1 : 1;
        const pxX = dir * (2.5 + ph * 8.5) * s;
        const pxY = (-1 - ph * 5) * s;
        ctx.globalAlpha = (1 - ph) * 0.65;
        ctx.fillStyle = '#cbd5e1';
        const r = (1.1 + ph * 1.4) * s;
        ctx.fillRect(Math.round(pxX - r / 2), Math.round(pxY - r / 2), Math.round(r), Math.round(r));
      }
      ctx.restore();
      return;
    }

    if (evo.level < 1) return;

    ctx.save();
    if (evo.level === 1) {
      // Level 1: Gentle expanding cyan protective ripple ring centered around the newly puffed belly
      const ph = (now * 0.0018) % 1;
      const r = (9.2 + ph * 3.4) * s;
      ctx.strokeStyle = `rgba(125, 211, 252, ${(1 - ph) * 0.65})`;
      ctx.lineWidth = Math.max(1.5, s * 0.32);
      ctx.beginPath();
      ctx.ellipse(0, 1.8 * s, r, r * 0.84, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      return;
    }

    // Level 2 (Glossy Q-Elastic Cyan Bubble) & Level 3 (Massive Golden-Crimson Boss-Orange Barrier!)
    // Shifted slightly lower to cradle the glorious floor-dragging pear belly!
    const isBossBubble = evo.level >= 3;
    const bounce = Math.sin(now * (isBossBubble ? 0.012 : 0.009)) * 0.45 * s;
    const rx = (isBossBubble ? 14.2 : 11.8) * s + bounce;
    const ry = (isBossBubble ? 11.8 : 10.2) * s - bounce * 0.45;
    const cyOff = 1.4 * s;

    // Translucent glossy bubble fill
    const bubGrad = ctx.createRadialGradient(-rx * 0.3, cyOff - ry * 0.3, rx * 0.12, 0, cyOff, rx);
    if (isBossBubble) {
      bubGrad.addColorStop(0, 'rgba(255, 243, 176, 0.22)');
      bubGrad.addColorStop(0.65, 'rgba(255, 190, 80, 0.12)');
      bubGrad.addColorStop(1, 'rgba(255, 46, 76, 0.36)');
    } else {
      bubGrad.addColorStop(0, 'rgba(224, 242, 254, 0.20)');
      bubGrad.addColorStop(0.68, 'rgba(56, 189, 248, 0.11)');
      bubGrad.addColorStop(1, 'rgba(56, 189, 248, 0.34)');
    }
    ctx.fillStyle = bubGrad;
    ctx.beginPath();
    ctx.ellipse(0, cyOff, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    // Crisp rim stroke
    ctx.strokeStyle = isBossBubble ? '#ffd166' : '#7dd3fc';
    ctx.lineWidth = Math.max(1.8, s * (isBossBubble ? 0.44 : 0.34));
    ctx.beginPath();
    ctx.ellipse(0, cyOff, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Glossy white top-left bubble specular reflection arc!
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = Math.max(1.4, s * 0.32);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.ellipse(0, cyOff, rx * 0.82, ry * 0.82, 0, -Math.PI * 0.82, -Math.PI * 0.52);
    ctx.stroke();

    // Level 3 Boss-Orange: Rotating golden hexagon shield ring + sparks deflecting off the bubble!
    if (isBossBubble) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 46, 76, 0.72)';
      ctx.lineWidth = Math.max(1.4, s * 0.28);
      ctx.setLineDash([Math.max(4, s * 1.1), Math.max(3, s * 0.7)]);
      ctx.lineDashOffset = -(now * 0.05);
      ctx.beginPath();
      ctx.ellipse(0, cyOff, rx + 1.4 * s, ry + 1.2 * s, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Deflecting pixel sparks bouncing outward off the bubble surface!
      for (let i = 0; i < 4; i++) {
        const ph = ((now * 0.003 + i * 0.25) % 1);
        const ang = i * 1.57 + Math.floor(now / 360) * 0.7;
        const bx = Math.cos(ang) * (rx + ph * 4.5 * s);
        const by = cyOff + Math.sin(ang) * (ry + ph * 3.8 * s);
        ctx.globalAlpha = 1 - ph;
        ctx.fillStyle = i % 2 === 0 ? '#fff3b0' : '#ff2e4c';
        const sz = Math.max(2, Math.round(1.1 * s));
        ctx.fillRect(Math.round(bx - sz / 2), Math.round(by - sz / 2), sz, sz);
      }
    }

    ctx.restore();
  }

  // =========================================================================
  // 3. ⚔️ LION-ROAR MAINE COON (狮吼缅因: 蓬松狮王大围脖 + 重低音震荡声波 | 滑牙: 呛咳吐毛球+破音哑嗓)
  // =========================================================================

  function drawMaineBodyOver(ctx, ox, oy, s, cat, evo, now, isSleeping) {
    // Iconic Maine Coon lynx ear tufts (always visible, perked up as roar tension rises!)
    if (!evo.snapped) {
      const tuftColor = evo.level >= 3 ? '#ffd166' : evo.level >= 2 ? '#fde68a' : '#5d4037';
      px(ctx, ox, oy, s, 2.7, -1.7, 1.1, 1.1, tuftColor);
      px(ctx, ox, oy, s, 12.2, -1.7, 1.1, 1.1, tuftColor);
    }

    // Lush Lion-King Neck Mane Ruff! Puffs wider & glows golden-amber -> solar crimson as tension builds!
    if (evo.snapped) {
      // Snapped: Deflated messy flat ruff + tiny open coughing mouth!
      px(ctx, ox, oy, s, 3.8, 6.8, 8.4, 1.6, '#d6ccc2');
      px(ctx, ox, oy, s, 5.2, 7.6, 5.6, 1.2, '#b0a69c');
      // Coughing mouth "o"
      px(ctx, ox, oy, s, 7.0, 4.9, 2.0, 1.5, '#7f1d1d');
      px(ctx, ox, oy, s, 7.4, 5.3, 1.2, 0.7, '#fca5a5');
      return;
    }

    const lv = isSleeping ? 0 : evo.level;
    const puff = lv >= 3 ? 1.45 : lv === 2 ? 1.2 : lv === 1 ? 1.05 : 0.85;
    const tremble = lv >= 2 ? Math.sin(now * (lv >= 3 ? 0.038 : 0.022)) * 0.25 : 0;
    const outerCol = lv >= 3 ? '#f59e0b' : lv === 2 ? '#fbbf24' : '#d6b48c';
    const midCol = lv >= 3 ? '#fde68a' : lv === 2 ? '#fef08a' : '#efebe9';
    const tipCol = lv >= 3 ? '#ff2e4c' : lv === 2 ? '#f97316' : '#a1887f';

    // Fluffy spiky mane collar flaring around cheeks & chest
    const rw = 10.6 + puff * 2.4;
    const rx = 8 - rw / 2;
    const ry = isSleeping ? 6.6 : 6.1;
    // Outer jagged mane petals
    px(ctx, ox, oy, s, rx - 0.6 + tremble, ry + 0.4, rw + 1.2, 2.6 + puff * 0.7, outerCol);
    px(ctx, ox, oy, s, rx + 0.4, ry + 2.4, rw - 0.8, 1.8 + puff * 0.5, outerCol);
    // Side lion-mane spikes flaring outward at Lv1+!
    if (lv >= 1) {
      const spk = lv >= 3 ? 2.1 : lv === 2 ? 1.45 : 0.9;
      // Left mane spikes
      px(ctx, ox, oy, s, 2.2 - spk + tremble, 3.6, spk + 1.1, 1.4, tipCol);
      px(ctx, ox, oy, s, 1.7 - spk - tremble, 5.4, spk + 1.4, 1.6, outerCol);
      px(ctx, ox, oy, s, 2.3 - spk * 0.8 + tremble, 7.2, spk + 1.0, 1.5, tipCol);
      // Right mane spikes
      px(ctx, ox, oy, s, 12.7 - tremble, 3.6, spk + 1.1, 1.4, tipCol);
      px(ctx, ox, oy, s, 12.9 + tremble, 5.4, spk + 1.4, 1.6, outerCol);
      px(ctx, ox, oy, s, 12.6 - tremble, 7.2, spk + 1.0, 1.5, tipCol);
      // Top-of-head crown tuft at Lv2+
      if (lv >= 2) {
        px(ctx, ox, oy, s, 6.2, 0.2 - (lv >= 3 ? 0.6 : 0.2), 3.6, 1.3, outerCol);
        px(ctx, ox, oy, s, 7.0, -0.5 - (lv >= 3 ? 0.5 : 0), 2.0, 1.0, tipCol);
      }
    }
    // Bright plush inner chest fluff
    px(ctx, ox, oy, s, rx + 1.3, ry + 0.7, rw - 2.6, 2.2 + puff * 0.45, midCol);
    px(ctx, ox, oy, s, 6.4, ry + 2.7, 3.2, 1.2 + puff * 0.3, '#fffbeb');

    // Roaring open mouth when winding at Lv2+ or Tier 3 Frenzy!
    const isRoarMouth = !isSleeping && (lv >= 3 || (lv === 2 && cat.state === 'winding'));
    if (isRoarMouth) {
      const openH = lv >= 3 ? 2.1 : 1.5;
      px(ctx, ox, oy, s, 6.4, 4.9, 3.2, openH, '#7f1d1d');
      px(ctx, ox, oy, s, 6.9, 5.2, 2.2, openH * 0.55, '#fb7185');
      // Tiny fierce pixel fangs!
      px(ctx, ox, oy, s, 6.6, 4.9, 0.6, 0.6, '#ffffff');
      px(ctx, ox, oy, s, 8.8, 4.9, 0.6, 0.6, '#ffffff');
    }
  }

  function drawMaineGroundUnder(ctx, s, evo, now) {
    // Snapped: Small dusty spot beneath the coughed-up hairball!
    if (evo.snapped) {
      ctx.save();
      ctx.fillStyle = 'rgba(120, 113, 108, 0.35)';
      ctx.beginPath();
      ctx.ellipse(-6.8 * s, 7.8 * s, 3.4 * s, 1.2 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (evo.level < 1) return;

    // Level 1..3: Expanding concentric bass sonic tremor ripples shaking the floor!
    const isKing = evo.level >= 3;
    const isRoar = evo.level >= 2;
    const ringCount = isKing ? 3 : isRoar ? 2 : 1;
    const speed = isKing ? 0.0026 : isRoar ? 0.0017 : 0.0011;

    ctx.save();
    // Warm golden acoustic pressure glow under Maine's feet
    if (isRoar) {
      const pulse = 0.65 + 0.35 * Math.sin(now * (isKing ? 0.02 : 0.012));
      const poolGrad = ctx.createRadialGradient(0, 7.8 * s, 1 * s, 0, 7.8 * s, (isKing ? 14.5 : 10.5) * s);
      poolGrad.addColorStop(
        0,
        isKing ? `rgba(255, 190, 11, ${0.42 * pulse})` : `rgba(251, 191, 36, ${0.26 * pulse})`
      );
      poolGrad.addColorStop(1, 'rgba(255, 69, 0, 0)');
      ctx.fillStyle = poolGrad;
      ctx.beginPath();
      ctx.ellipse(0, 7.8 * s, (isKing ? 14.5 : 10.5) * s, (isKing ? 3.8 : 2.6) * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Concentric bass tremor ellipses radiating across the ground
    for (let i = 0; i < ringCount; i++) {
      const ph = (now * speed + i / ringCount) % 1;
      const rx = (5.5 + ph * (isKing ? 11.5 : isRoar ? 8.5 : 5.5)) * s;
      const ry = (1.6 + ph * (isKing ? 3.2 : isRoar ? 2.4 : 1.5)) * s;
      ctx.globalAlpha = (1 - ph) * (isKing ? 0.85 : isRoar ? 0.65 : 0.42);
      ctx.strokeStyle = isKing ? (i % 2 === 0 ? '#ff2e4c' : '#ffd166') : '#fbbf24';
      ctx.lineWidth = Math.max(1.2, s * (isKing ? 0.38 : 0.26));
      ctx.beginPath();
      ctx.ellipse(0, 7.8 * s, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawMaineRoarOver(ctx, s, cat, evo, now) {
    // Snapped: Coughed-up fuzzy pixel hairball on the floor + pathetic voice-crack squeak bubbles + dizzy stars!
    if (evo.snapped) {
      ctx.save();
      // Fuzzy grey-brown coughed-up hairball lying on the floor in front-left!
      const hx = -6.8 * s;
      const hy = 6.2 * s;
      ctx.fillStyle = '#57534e';
      ctx.fillRect(Math.round(hx - 2.3 * s), Math.round(hy - 1.1 * s), Math.round(4.6 * s), Math.round(2.8 * s));
      ctx.fillStyle = '#78716c';
      ctx.fillRect(Math.round(hx - 1.7 * s), Math.round(hy - 1.7 * s), Math.round(3.4 * s), Math.round(3.2 * s));
      // Messy stray pixel fur hairs sticking out of the hairball
      ctx.fillStyle = '#a8a29e';
      ctx.fillRect(Math.round(hx - 2.7 * s), Math.round(hy - 0.5 * s), Math.round(0.9 * s), Math.round(0.7 * s));
      ctx.fillRect(Math.round(hx + 2.0 * s), Math.round(hy - 1.3 * s), Math.round(0.8 * s), Math.round(0.8 * s));
      ctx.fillRect(Math.round(hx - 0.5 * s), Math.round(hy - 2.3 * s), Math.round(0.8 * s), Math.round(0.8 * s));

      // Pathetic little cracked voice-squeak puffs ("咳~") drifting away from mouth
      for (let i = 0; i < 2; i++) {
        const ph = (now * 0.0014 + i * 0.5) % 1;
        const pxX = (-2.2 - ph * 5.2) * s;
        const pxY = (-1.6 - ph * 3.8 + Math.sin(ph * 6) * 0.6) * s;
        ctx.globalAlpha = Math.sin(ph * Math.PI) * 0.85;
        ctx.strokeStyle = i === 0 ? '#cbd5e1' : '#fca5a5';
        ctx.lineWidth = Math.max(1, s * 0.22);
        ctx.beginPath();
        ctx.arc(pxX, pxY, (0.8 + ph * 0.7) * s, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Orbiting dizzy gold stars over Maine's coughing head
      ctx.globalAlpha = 1;
      for (let i = 0; i < 3; i++) {
        const a = now * 0.007 + (i * Math.PI * 2) / 3;
        const sx = Math.cos(a) * 5.4 * s;
        const sy = -9.0 * s + Math.sin(a) * 1.5 * s;
        const sz = Math.max(2, Math.round(1.1 * s));
        ctx.fillStyle = i % 2 === 0 ? '#ffd166' : '#fff3b0';
        ctx.fillRect(Math.round(sx - sz / 2), Math.round(sy - sz / 2), sz, sz);
      }
      ctx.restore();
      return;
    }

    if (evo.level < 1) return;

    const isKing = evo.level >= 3;
    const isRoar = evo.level >= 2;

    // 1. Escalating radiating sonic roar arcs bursting from Maine's roaring chest/mane!
    ctx.save();
    const arcCount = isKing ? 3 : isRoar ? 2 : 1;
    const waveSpeed = isKing ? 0.0034 : isRoar ? 0.0022 : 0.0014;
    for (let i = 0; i < arcCount; i++) {
      const ph = (now * waveSpeed + i / arcCount) % 1;
      const rad = (7.2 + ph * (isKing ? 8.8 : isRoar ? 6.2 : 3.8)) * s;
      const alpha = (1 - ph) * (isKing ? 0.9 : isRoar ? 0.68 : 0.45);
      const col = isKing
        ? i === 0 ? '#ff2e4c' : i === 1 ? '#ffd166' : '#fff3b0'
        : isRoar
        ? i === 0 ? '#f97316' : '#fde047'
        : '#fde68a';

      ctx.globalAlpha = alpha;
      ctx.strokeStyle = col;
      ctx.lineWidth = Math.max(1.4, s * (isKing ? 0.44 : isRoar ? 0.34 : 0.24));
      ctx.lineCap = 'square';

      // Left & right symmetric sonic roar brackets `( (  🦁  ) )`
      ctx.beginPath();
      ctx.arc(0, -0.5 * s, rad, -Math.PI * 0.32, Math.PI * 0.28);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, -0.5 * s, rad, Math.PI * 0.72, Math.PI * 1.32);
      ctx.stroke();

      // Overhead lion-king acoustic crown wave at Tier 3!
      if (isKing) {
        ctx.beginPath();
        ctx.arc(0, -1.5 * s, rad * 0.92, -Math.PI * 0.78, -Math.PI * 0.22);
        ctx.stroke();
      }
    }
    ctx.restore();

    // 2. Level 2+: Tiny pixel soundwave sparks & bouncing bass dust flecks quivering in the air!
    if (isRoar) {
      ctx.save();
      const specks = isKing
        ? [
            { x: -11.6, y: 4.8, ph: 0 },
            { x: 11.4, y: 4.4, ph: 1.7 },
            { x: -9.8, y: -5.4, ph: 2.9 },
            { x: 9.8, y: -5.0, ph: 4.2 },
          ]
        : [
            { x: -10.2, y: 5.0, ph: 0.6 },
            { x: 10.2, y: 4.8, ph: 2.4 },
          ];
      specks.forEach((sp, i) => {
        const bounce = Math.abs(Math.sin(now * (isKing ? 0.011 : 0.007) + sp.ph)) * 3.2 * s;
        const rx = sp.x * s;
        const ry = sp.y * s - bounce;
        const sz = Math.max(2, Math.round((isKing ? 1.15 : 0.95) * s));
        ctx.fillStyle = isKing ? (i % 2 === 0 ? '#ffd166' : '#ff2e4c') : '#fde047';
        ctx.fillRect(Math.round(rx), Math.round(ry), sz, sz);
      });
      ctx.restore();
    }
  }

  /**
   * Compute Sphynx's escalating static charge tier & continuous intensity:
   * - level 0: idle / low (<35)
   * - level 1: Tier 1 Active (35..74) -> cute bristled fuzz + gentle cyan static sparks
   * - level 2: Tier 2 Hyper (75..109) -> puffy dandelion fur spikes + jumping zigzag arcs
   * - level 3: Near-max winding (>=86%) or Tier 3 Frenzy (>=110 / perfect) -> full Super-Static spiky crown + wild lightning storm!
   * - snapped: hilarious charred frizzy afro + occasional short-circuit zap!
   */
  function getSphynxStaticProfile(cat) {
    return getCatEvoProfile(cat);
  }

  /**
   * Draw a crisp pixel-stepped zigzag lightning bolt between (x1, y1) and (x2, y2) in virtual grid units!
   */
  function drawPixelBolt(ctx, ox, oy, s, x1, y1, x2, y2, segs, jitter, seed, outerCol, coreCol) {
    const pts = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      let gx = x1 + (x2 - x1) * t;
      let gy = y1 + (y2 - y1) * t;
      if (i > 0 && i < segs) {
        const perpX = -(y2 - y1);
        const perpY = x2 - x1;
        const len = Math.max(0.01, Math.hypot(perpX, perpY));
        const h = Math.sin(seed * 19.7 + i * 7.3) * jitter;
        gx += (perpX / len) * h;
        gy += (perpY / len) * h;
      }
      pts.push({ x: ox + gx * s, y: oy + gy * s });
    }

    ctx.save();
    ctx.lineCap = 'square';
    ctx.lineJoin = 'miter';
    ctx.strokeStyle = outerCol;
    ctx.lineWidth = Math.max(1.6, s * 0.42);
    ctx.beginPath();
    pts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
    ctx.stroke();

    ctx.strokeStyle = coreCol;
    ctx.lineWidth = Math.max(0.9, s * 0.19);
    ctx.beginPath();
    pts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
    ctx.stroke();
    ctx.restore();
  }

  /**
   * Draw a radiating pixel fur tuft shooting outward from (bx, by) in direction (dx, dy) for `len` grid units!
   */
  function drawFurTuft(ctx, ox, oy, s, bx, by, dx, dy, len, baseCol, tipCol, tremor) {
    const steps = Math.max(1, Math.round(len));
    for (let i = 0; i < steps; i++) {
      const frac = i / Math.max(1, steps - 1);
      const tx = bx + dx * (i + 0.5) + tremor * frac * 0.45;
      const ty = by + dy * (i + 0.5) - Math.abs(tremor) * frac * 0.2;
      const col = i === steps - 1 && tipCol ? tipCol : baseCol;
      const sz = i === steps - 1 ? 0.85 : 1.0;
      px(ctx, ox, oy, s, tx, ty, sz, sz, col);
    }
  }

  function drawSphynxStaticUnder(ctx, ox, oy, s, cat, now) {
    const st = getSphynxStaticProfile(cat);
    const p = cat.profile.palette;

    // Hilarious charred frizzy afro when snapped!
    if (st.snapped) {
      const afroSpots = [
        [2, 1], [4, -1], [7, -2], [10, -1], [12, 1],
        [1, 4], [13, 4], [1, 8], [13, 8], [2, 11],
      ];
      afroSpots.forEach(([ax, ay], i) => {
        const wob = Math.sin(now * 0.014 + i) * 0.3;
        px(ctx, ox, oy, s, ax + wob, ay, 2, 2, i % 2 === 0 ? '#3f3b4a' : '#272433');
      });
      return;
    }

    if (st.level <= 0) return;

    // 1. Escalating Static Electric Aura behind the cat
    if (st.level >= 1) {
      const pulse = 0.78 + 0.22 * Math.sin(now * (0.012 + st.level * 0.008));
      const rX = (8.4 + st.level * 1.9) * s;
      const rY = (8.0 + st.level * 1.7) * s;
      const auraGrad = ctx.createRadialGradient(ox + 8 * s, oy + 7 * s, 2 * s, ox + 8 * s, oy + 7 * s, rX);
      if (st.level >= 3) {
        auraGrad.addColorStop(0, `rgba(114, 239, 221, ${0.42 * pulse})`);
        auraGrad.addColorStop(0.55, `rgba(192, 132, 252, ${0.28 * pulse})`);
        auraGrad.addColorStop(1, 'rgba(255, 46, 76, 0)');
      } else if (st.level >= 2) {
        auraGrad.addColorStop(0, `rgba(114, 239, 221, ${0.30 * pulse})`);
        auraGrad.addColorStop(0.65, `rgba(168, 85, 247, ${0.18 * pulse})`);
        auraGrad.addColorStop(1, 'rgba(114, 239, 221, 0)');
      } else {
        auraGrad.addColorStop(0, `rgba(114, 239, 221, ${0.18 * pulse})`);
        auraGrad.addColorStop(1, 'rgba(114, 239, 221, 0)');
      }
      ctx.fillStyle = auraGrad;
      ctx.beginPath();
      ctx.ellipse(ox + 8 * s, oy + 7 * s, rX, rY, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Escalating Bristling Static Cat Fur!
    const flicker = Math.floor(now / (st.level >= 3 ? 45 : 75));
    const tremorSpeed = 0.022 + st.level * 0.018;

    const tufts = [
      // Crown & head spikes (appear first at Tier 0.5 / Tier 1!)
      { minLv: 0.5, bx: 7.5, by: 0.6,  dx: 0,     dy: -1,    baseLen: 1.4 },
      { minLv: 0.5, bx: 6.2, by: 0.8,  dx: -0.45, dy: -0.9,  baseLen: 1.2 },
      { minLv: 1,   bx: 8.8, by: 0.8,  dx: 0.45,  dy: -0.9,  baseLen: 1.3 },
      { minLv: 1,   bx: 2.6, by: 3.0,  dx: -1.0,  dy: -0.35, baseLen: 1.3 },
      { minLv: 1,   bx: 12.6, by: 3.0, dx: 1.0,   dy: -0.35, baseLen: 1.3 },
      { minLv: 1,   bx: 2.5, by: 5.2,  dx: -1.0,  dy: 0.1,   baseLen: 1.2 },
      // Tier 2: fuller cheek, torso & puffed-tail dandelion bristles!
      { minLv: 2,   bx: 12.6, by: 5.2, dx: 1.0,   dy: 0.1,   baseLen: 1.5 },
      { minLv: 2,   bx: 2.6, by: 7.8,  dx: -1.0,  dy: -0.15, baseLen: 1.6 },
      { minLv: 2,   bx: 2.6, by: 10.6, dx: -0.95, dy: 0.25,  baseLen: 1.5 },
      { minLv: 2,   bx: 12.4, by: 10.5, dx: 0.95, dy: 0.25,  baseLen: 1.5 },
      { minLv: 2,   bx: 4.5, by: 0.2,  dx: -0.65, dy: -0.8,  baseLen: 1.5 },
      { minLv: 2,   bx: 10.8, by: 0.2, dx: 0.65,  dy: -0.8,  baseLen: 1.5 },
      // Tier 3: extreme outer Super-Static crown + wild tail puff!
      { minLv: 3,   bx: 7.5, by: 0.2,  dx: -0.18, dy: -1.05, baseLen: 2.6 },
      { minLv: 3,   bx: 8.1, by: 0.2,  dx: 0.22,  dy: -1.05, baseLen: 2.6 },
      { minLv: 3,   bx: 1.8, by: 4.0,  dx: -1.05, dy: -0.6,  baseLen: 2.2 },
      { minLv: 3,   bx: 13.4, by: 4.0, dx: 1.05,  dy: -0.6,  baseLen: 2.2 },
    ];

    tufts.forEach((tf, idx) => {
      if (st.level < tf.minLv) return;
      const tierGrow = st.level >= 3 ? 1.85 : st.level >= 2 ? 1.38 : 1.0;
      const len = Math.max(1, Math.round(tf.baseLen * tierGrow));
      const tremor = Math.sin(now * tremorSpeed + idx * 2.3) * (st.level >= 3 ? 1.25 : st.level >= 2 ? 0.75 : 0.35);

      const isTipLit =
        st.level >= 3
          ? (flicker + idx) % 2 === 0
          : st.level >= 2
          ? (flicker + idx) % 3 === 0
          : (flicker + idx) % 5 === 0;

      const baseCol = st.level >= 3 && (flicker + idx) % 4 === 0 ? '#f7e1e1' : p.body;
      const tipCol = isTipLit
        ? st.level >= 3
          ? (idx % 3 === 0 ? '#ffd166' : '#ffffff')
          : '#72efdd'
        : p.belly;

      drawFurTuft(ctx, ox, oy, s, tf.bx, tf.by, tf.dx, tf.dy, len, baseCol, tipCol, tremor);
    });

    // Puffed electrified tail-tip pom-pom at Tier 2+!
    if (st.level >= 2) {
      const tailPhase = cat.tailPhase || 0;
      const wagOffset = Math.round(Math.sin(tailPhase) * 1.4);
      const tx = -0.6;
      const ty = 7.6 + wagOffset;
      const puffSpikes = st.level >= 3 ? 5 : 3;
      for (let i = 0; i < puffSpikes; i++) {
        const a = (i / puffSpikes) * Math.PI * 2 + now * 0.004;
        const dist = st.level >= 3 ? 2.1 : 1.4;
        const col = (flicker + i) % 2 === 0 ? '#72efdd' : p.belly;
        px(ctx, ox, oy, s, tx + Math.cos(a) * dist, ty + Math.sin(a) * dist, 1, 1, col);
      }
    }
  }

  function drawSphynxStaticOver(ctx, ox, oy, s, cat, now) {
    const st = getSphynxStaticProfile(cat);

    // Snapped short-circuit sputter: tiny sporadic yellow-cyan spark every ~0.8s!
    if (st.snapped) {
      const slot = Math.floor(now / 140);
      if (slot % 6 === 0) {
        drawPixelBolt(ctx, ox, oy, s, 4, 0, 10, -1, 3, 1.0, slot, '#f59e0b', '#fef08a');
      }
      return;
    }

    if (st.level < 1) return;

    // 1. Subtle electric eye-gleam when Tier 2+ (non-snapped, non-perfect)
    if (st.level >= 2 && cat.state !== 'perfect' && cat.clickFlash <= 0) {
      const eyeFlick = Math.floor(now / 110) % 2 === 0;
      if (eyeFlick) {
        px(ctx, ox, oy, s, 5, 3, 1, 1, '#ffffff');
        px(ctx, ox, oy, s, 9, 3, 1, 1, '#ffffff');
      }
    }

    // 2. Crackling Pixel Static Lightning Arcs jumping around the bristled fur!
    const tickRate = st.level >= 3 ? 55 : st.level >= 2 ? 85 : 135;
    const tick = Math.floor(now / tickRate);

    if (st.level >= 1) {
      // Arc 1: Ear-to-ear crown static crackle!
      if (st.level >= 2 || tick % 2 === 0) {
        const earJitter = st.level >= 3 ? 1.85 : st.level >= 2 ? 1.35 : 0.85;
        const arcOuter = st.level >= 3 ? '#72efdd' : '#38bdf8';
        drawPixelBolt(ctx, ox, oy, s, 3.2, -1.8, 12.2, -1.8, st.level >= 3 ? 5 : 4, earJitter, tick + 1, arcOuter, '#ffffff');
      }

      // Tiny popping static '+' pixel sparks right next to the bristled fur tips!
      const sparkCount = st.level >= 3 ? 9 : st.level >= 2 ? 5 : 2;
      for (let i = 0; i < sparkCount; i++) {
        const phase = Math.floor(now / (st.level >= 3 ? 60 : 105)) + i * 7;
        const ang = (phase * 2.399) % (Math.PI * 2);
        const rad = (7.4 + (phase % 3) * 1.15 + st.level * 0.9);
        const gx = 8 + Math.cos(ang) * rad;
        const gy = 6.2 + Math.sin(ang) * (rad * 0.84);
        const col =
          st.level >= 3 && i % 3 === 0
            ? '#ffd166'
            : i % 2 === 0
            ? '#72efdd'
            : '#c084fc';
        px(ctx, ox, oy, s, gx, gy, 0.9, 0.9, '#ffffff');
        if (st.level >= 2 || i === 0) {
          px(ctx, ox, oy, s, gx - 0.8, gy, 0.7, 0.7, col);
          px(ctx, ox, oy, s, gx + 0.8, gy, 0.7, 0.7, col);
          px(ctx, ox, oy, s, gx, gy - 0.8, 0.7, 0.7, col);
          px(ctx, ox, oy, s, gx, gy + 0.8, 0.7, 0.7, col);
        }
      }
    }

    if (st.level >= 2) {
      // Arc 2: Left bristled cheek -> electrified tail!
      if (tick % 3 !== 0 || st.level >= 3) {
        drawPixelBolt(
          ctx, ox, oy, s,
          1.2, 2.2,
          -0.8, 10.2,
          4,
          st.level >= 3 ? 1.8 : 1.25,
          tick + 11,
          '#c084fc',
          '#ffffff'
        );
      }
      // Arc 3: Right ear / crown -> spinning clockwork key!
      if ((tick + 1) % 3 !== 0 || st.level >= 3) {
        drawPixelBolt(
          ctx, ox, oy, s,
          12.4, 0.6,
          15.4, 7.6,
          4,
          st.level >= 3 ? 1.8 : 1.2,
          tick + 23,
          '#72efdd',
          '#ffffff'
        );
      }
    }

    if (st.level >= 3) {
      // Arc 4 & 5: High-voltage crisscrossing storm arcs bursting far outside the silhouette!
      const stormPairs = [
        [2.0, -3.4, 14.5, 2.4, '#ff2e4c'],
        [13.6, -3.2, 0.4, 6.2, '#ffd166'],
        [0.6, 12.6, 14.4, 11.4, '#72efdd'],
      ];
      stormPairs.forEach(([x1, y1, x2, y2, outerCol], idx) => {
        if ((tick + idx) % 2 === 0) {
          drawPixelBolt(ctx, ox, oy, s, x1, y1, x2, y2, 5, 2.1, tick * 3 + idx * 17, outerCol, '#ffffff');
        }
      });

      // Crackling electric ground ring around paws!
      const groundAlpha = 0.42 + 0.32 * Math.sin(now * 0.028);
      ctx.save();
      ctx.strokeStyle = `rgba(114, 239, 221, ${groundAlpha})`;
      ctx.lineWidth = Math.max(1.5, s * 0.28);
      ctx.setLineDash([Math.max(3, s * 0.8), Math.max(2, s * 0.5)]);
      ctx.lineDashOffset = -(now * 0.08);
      ctx.beginPath();
      ctx.ellipse(ox + 8 * s, oy + 14.8 * s, 9.2 * s, 2.4 * s, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
  }

  function drawClockworkKey(ctx, kx, ky, scale, cat, now) {
    const p = cat.profile.palette;
    const ks = cat.profile.keyScale || 1.0; // physical key size communicates spring weight visually!
    const kScale = scale * ks;
    const angle = (cat.keyAngle || 0) + (cat.keyJitterAngle || 0);
    // Perspective rotation simulation: vertical bow height squashes by cos(angle)
    const squash = Math.cos(angle);
    const bowHalfH = Math.max(0.7, Math.abs(squash) * 3.4);
    const isEdgeOn = Math.abs(squash) < 0.25;

    // Physical strain vibration on the key shaft as resistance climbs
    const jx = (cat.keyJitterX || 0) * scale;
    const jy = (cat.keyJitterY || 0) * scale;

    const keySleepT =
      typeof cat.wakeProgress === 'number' && (cat.state === 'idle' || cat.state === 'locked' || cat.state === 'winding')
        ? 1 - Math.max(0, Math.min(1, cat.wakeProgress))
        : cat.state === 'idle' && (cat.vitality || 0) <= 0
        ? 1
        : 0;
    const isSleepingKey = keySleepT > 0.45;
    ctx.save();
    ctx.translate(kx + jx, ky + jy);
    if (keySleepT > 0.001) {
      // Lazy tilted dormant brass key smoothly straightens as the cat wakes up!
      ctx.rotate(0.24 * keySleepT + (cat.keyJitterAngle || 0) * 0.35 * keySleepT);
    }

    // Stem connecting to cat back (thicker on heavy springs!)
    ctx.fillStyle = isSleepingKey ? '#8a6d33' : p.keyDark;
    ctx.fillRect(-1.5 * scale, -0.8 * kScale, 3.2 * kScale, 1.6 * kScale);

    // Overheating metal glow on key as spring nears max tension!
    if (cat.state === 'winding' && cat.progress > 0.4) {
      const glow = (cat.progress - 0.4) / 0.6;
      ctx.fillStyle =
        glow > 0.62
          ? `rgba(255, 89, 94, ${0.32 + glow * 0.55})`
          : `rgba(255, 190, 80, ${0.18 + glow * 0.45})`;
      ctx.beginPath();
      ctx.arc(2.5 * kScale, 0, (2.8 + glow * 3.0) * kScale, 0, Math.PI * 2);
      ctx.fill();
    }

    // Wind-up key bow (classic T-loop) — shifts from cool gold -> warm amber -> red-hot white!
    const pWinding = cat.state === 'winding' ? cat.progress : 0;
    let colorMain = isSleepingKey ? '#caa34d' : p.key;
    let colorEdge = isSleepingKey ? '#8a6d33' : p.keyDark;
    if (cat.clickFlash > 0) {
      colorMain = '#ffffff';
      colorEdge = '#ffe066';
    } else if (cat.state === 'snapped') {
      colorMain = '#999';
      colorEdge = '#666';
    } else if (pWinding > 0.82) {
      // Incandescent red-hot flashing white!
      colorMain = Math.floor(now / 55) % 2 === 0 ? '#fff3b0' : '#ff595e';
      colorEdge = '#d62828';
    } else if (pWinding > 0.55) {
      // Warming up amber-orange
      colorMain = '#ff9f1c';
      colorEdge = '#c95f12';
    }

    if (isEdgeOn) {
      // Side profile bar when key spins 90 degrees
      ctx.fillStyle = colorEdge;
      ctx.fillRect(1.3 * kScale, -1.2 * kScale, 2.6 * kScale, 2.4 * kScale);
      ctx.fillStyle = colorMain;
      ctx.fillRect(1.6 * kScale, -0.7 * kScale, 2.0 * kScale, 1.4 * kScale);
    } else {
      // Top & bottom loops of key
      ctx.fillStyle = colorEdge;
      ctx.fillRect(1.1 * kScale, -bowHalfH * kScale, 3.0 * kScale, bowHalfH * 2 * kScale);
      ctx.fillStyle = colorMain;
      ctx.fillRect(1.5 * kScale, -(bowHalfH - 0.4) * kScale, 2.2 * kScale, Math.max(0.6, (bowHalfH - 0.4) * 2) * kScale);
      // Hollow holes inside loops when facing camera
      if (bowHalfH > 1.8) {
        ctx.fillStyle = '#1d1b2a';
        ctx.fillRect(2.0 * kScale, -(bowHalfH - 1.0) * kScale, 1.1 * kScale, (bowHalfH - 1.5) * kScale);
        ctx.fillRect(2.0 * kScale, 0.5 * kScale, 1.1 * kScale, (bowHalfH - 1.5) * kScale);
      }
    }

    ctx.restore();
  }

  /**
   * Direction 2: Diegetic Pixel Winding Hand gripping the cat's clockwork key!
   * Visually communicates escalating mechanical torque resistance without a single word:
   * - idle: relaxed hovering hand inviting the player to wind
   * - Stage 1 (p < 0.35): effortless 2-finger pinch gliding along with the fast spin
   * - Stage 2 (0.35..0.75): clenched single fist leaning back + pixel sweat drop
   * - Stage 3 (p >= 0.75): BOTH hands clamped on, flushed red, pixel vein mark,
   *   intense tremor & spring counter-torque kickback!
   */
  function drawWindingHand(ctx, keyX, keyY, scale, cat, now, handState = {}) {
    const state = cat.state;
    const p = state === 'winding' ? cat.progress : 0;
    const ks = cat.profile.keyScale || 1.0;
    const ps = Math.max(2, scale * 0.52); // crisp pixel unit harmonizing with cat grid
    const recoilOffset = handState.recoilOffset || 0;
    const releaseRecoil = handState.releaseRecoil || 0;
    const releaseIsSnap = Boolean(handState.releaseIsSnap);

    // Show hand when idle (ready invite), winding (3-stage effort), or briefly recoiling after release
    const isIdle = state === 'idle';
    const isWinding = state === 'winding';
    const isReleasing = !isIdle && !isWinding && releaseRecoil > 0.02;
    if (!isIdle && !isWinding && !isReleasing) return;

    const pxl = (x, y, w, h, col) => {
      ctx.fillStyle = col;
      ctx.fillRect(Math.round(x * ps), Math.round(y * ps), Math.round(w * ps), Math.round(h * ps));
    };

    const skinMain = p >= 0.75 ? '#ffab8c' : p >= 0.35 ? '#ffc49b' : '#ffd8b8';
    const skinShade = p >= 0.75 ? '#e06d53' : p >= 0.35 ? '#df956c' : '#e4ac84';
    const outline = '#261a26';
    const cuffMain = '#6366f1';
    const cuffDark = '#4338ca';
    const cuffGold = '#ffd166';

    ctx.save();

    if (isIdle) {
      // Gentle inviting floating hand slightly right of the key
      const bobX = Math.sin(now * 0.0055) * 4.5;
      const bobY = Math.cos(now * 0.0055) * 2.5;
      ctx.globalAlpha = 0.86;
      ctx.translate(keyX + (14 + ks * 8) + bobX, keyY + 2 + bobY);

      // Cute open pixel hand reaching gently left toward the key
      pxl(0, -3, 1, 6, outline);
      pxl(1, -4, 6, 1, outline);
      pxl(1, 3, 6, 1, outline);
      pxl(7, -3, 1, 6, outline);
      // Fingers reaching left
      pxl(-3, -3, 4, 2, skinMain);
      pxl(-3, -3, 4, 1, outline);
      pxl(-4, -1, 5, 2, skinMain);
      pxl(-2, 1, 3, 2, skinShade);
      // Palm
      pxl(1, -3, 6, 6, skinMain);
      pxl(1, 1, 6, 2, skinShade);
      // Cuff
      pxl(7, -4, 4, 8, cuffMain);
      pxl(7, 2, 4, 2, cuffDark);
      pxl(8, -1, 2, 2, cuffGold);

      ctx.restore();
      return;
    }

    if (isReleasing) {
      // Crisp recoil pop when letting go (or flung backward on overwind snap!)
      const kickDist = (1 - releaseRecoil) * (releaseIsSnap ? 68 : 34);
      const kickY = releaseIsSnap ? -(1 - releaseRecoil) * 26 : (1 - releaseRecoil) * 10;
      const spin = releaseIsSnap ? (1 - releaseRecoil) * 0.7 : 0.14;
      ctx.globalAlpha = Math.max(0, Math.min(1, releaseRecoil * 1.4));
      ctx.translate(keyX + 16 + kickDist, keyY + kickY);
      ctx.rotate(spin);

      // Open sprung hand
      pxl(-2, -4, 3, 2, skinMain);
      pxl(-3, -1, 4, 2, skinMain);
      pxl(-2, 2, 3, 2, skinShade);
      pxl(1, -3, 6, 6, skinMain);
      pxl(7, -4, 4, 8, cuffMain);
      pxl(8, -1, 2, 2, cuffGold);

      ctx.restore();
      return;
    }

    // --- Active Winding: 3 escalating physical effort stages! ---
    const angle = (cat.keyAngle || 0) + (cat.keyJitterAngle || 0);
    const orbitY = Math.sin(angle) * (2.6 * ks * scale * 0.25);

    // Stage 1: Effortless 2-finger pinch gliding lightly
    if (p < 0.35) {
      const glideX = Math.cos(angle) * 3;
      ctx.translate(keyX + (6 + ks * 5) + glideX, keyY + orbitY);
      ctx.rotate(Math.sin(angle) * 0.14);

      // Light thumb + index pinch around key bow (pinky slightly lifted!)
      pxl(-3, -3, 4, 2, skinMain); // index tip
      pxl(-3, 1, 4, 2, skinShade); // thumb tip
      pxl(1, -3, 6, 6, skinMain);
      pxl(1, 2, 6, 1, skinShade);
      // Cute lifted pinky
      pxl(3, -5, 3, 2, skinMain);
      // Outline touches
      pxl(1, -4, 6, 1, outline);
      pxl(1, 3, 6, 1, outline);
      // Wrist cuff
      pxl(7, -3, 4, 6, cuffMain);
      pxl(7, 1, 4, 2, cuffDark);
      pxl(8, -1, 1, 2, cuffGold);

      ctx.restore();
      return;
    }

    // Stage 2 (0.35..0.75) & Stage 3 (>= 0.75): Heavy torque struggle!
    const strain = Math.min(1, (p - 0.35) / 0.65);
    const tremorMag = p >= 0.75 ? 2.4 + strain * 3.8 : 0.7 + strain * 1.6;
    const jx = (Math.random() - 0.5) * tremorMag * 2 + recoilOffset * 1.4;
    const jy = (Math.random() - 0.5) * tremorMag * 2 - recoilOffset * 1.9;
    const leanBack = (p >= 0.75 ? 0.22 : 0.10) + strain * 0.14 - recoilOffset * 0.045;

    ctx.translate(keyX + (4 + ks * 4) + jx, keyY + orbitY * 0.45 + jy);
    ctx.rotate(leanBack);

    // Primary clenched fist gripping the key shaft hard!
    // Outer dark silhouette
    pxl(-4, -5, 11, 10, outline);
    // Clenched fingers wrapped tightly over key
    pxl(-3, -4, 4, 8, skinMain);
    // Finger knuckle grooves
    pxl(-3, -2, 4, 1, skinShade);
    pxl(-3, 0, 4, 1, skinShade);
    pxl(-3, 2, 4, 1, skinShade);
    // White-knuckle tension highlights in Stage 3!
    if (p >= 0.75) {
      pxl(-2, -3, 2, 1, '#fff3e6');
      pxl(-2, -1, 2, 1, '#fff3e6');
      pxl(-2, 1, 2, 1, '#fff3e6');
    }
    // Palm & strained wrist
    pxl(1, -4, 5, 8, skinMain);
    pxl(1, 2, 5, 2, skinShade);
    // Forearm cuff pulling back
    pxl(6, -5, 5, 10, cuffMain);
    pxl(6, 2, 5, 3, cuffDark);
    pxl(8, -1, 2, 2, cuffGold);

    // Stage 2+: Visible wobbling pixel sweat drop on the wrist!
    const sweatBob = Math.sin(now * 0.016) * 0.6;
    pxl(4, -8 + sweatBob, 2, 3, '#38bdf8');
    pxl(4.5, -9 + sweatBob, 1, 1, '#bae6fd');

    // Stage 3 (>= 0.75): SECOND HAND CLAMPS IN + POPPING ANGER VEIN + EFFORT LINES!
    if (p >= 0.75) {
      const h2ShakeX = (Math.random() - 0.5) * 3.5;
      const h2ShakeY = (Math.random() - 0.5) * 3.5;
      ctx.save();
      ctx.translate(-2 * ps + h2ShakeX, -11.5 * ps + h2ShakeY);
      ctx.rotate(-0.42 - recoilOffset * 0.05);

      // Second fist clamping from top-right onto the key!
      pxl(-3, -4, 10, 9, outline);
      pxl(-2, -3, 4, 7, skinMain);
      pxl(-2, -1, 4, 1, skinShade);
      pxl(-2, 1, 4, 1, skinShade);
      pxl(-1, -2, 2, 1, '#fff3e6');
      pxl(2, -3, 4, 7, skinMain);
      pxl(2, 2, 4, 2, skinShade);
      // Second sleeve cuff
      pxl(6, -4, 5, 9, '#ec4899');
      pxl(6, 2, 5, 3, '#be185d');
      pxl(8, -1, 2, 2, cuffGold);

      // Popping crimson manga pixel vein (💢) pulsing above upper hand!
      const veinOn = Math.floor(now / 95) % 2 === 0;
      const vCol = veinOn ? '#ff2e4c' : '#fff3b0';
      pxl(1, -9, 1, 2, vCol);
      pxl(0, -8, 1, 1, vCol);
      pxl(4, -9, 1, 2, vCol);
      pxl(5, -8, 1, 1, vCol);
      pxl(1, -6, 1, 2, vCol);
      pxl(0, -6, 1, 1, vCol);
      pxl(4, -6, 1, 2, vCol);
      pxl(5, -6, 1, 1, vCol);
      ctx.restore();

      // Radiating effort strain ticks around clenched knuckles!
      const tickFlick = Math.floor(now / 65) % 2;
      ctx.strokeStyle = tickFlick ? '#ffd166' : '#ff595e';
      ctx.lineWidth = 2.5;
      [
        [-8, -7, -11, -10],
        [-9, 6, -12, 9],
        [9, -8, 12, -11],
        [10, 7, 13, 10],
      ].forEach(([x1, y1, x2, y2]) => {
        ctx.beginPath();
        ctx.moveTo(x1 * ps, y1 * ps);
        ctx.lineTo(x2 * ps, y2 * ps);
        ctx.stroke();
      });
    }

    ctx.restore();
  }

  return {
    ROLE_REGISTRY,
    CAT_PROFILES,
    CAT_COMBAT_BASE,
    computeTensionProfile,
    computeCatCombatStats,
    drawCat,
    drawWindingHand,
  };
})();
