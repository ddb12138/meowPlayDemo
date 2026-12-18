// M2 Freeform 2D Tabletop Tactical Arena + Agility Scrolling Intent Timeline + Physical Projectile Blocking
// Zero rigid grid!
// 1. Freeform placement anywhere on the left half of the vintage clockwork tabletop.
// 2. Top Scrolling Intent Timeline driven by Agility (high-agility cats easily act 2x~3x per enemy turn!).
// 3. On a player cat's turn, timeline pauses with Dual-Slot (1 Move + 1 Action in ANY order) + 1-Click Smart Move+Attack!
// 4. Non-piercing ranged projectiles physically collide with frontline units (body-blocking & flanking!).
// 5. Ultimate skills bypass the timeline completely & force-interrupt in Bullet-Time!

window.WindingBattle = (function () {
  // Vintage Felt & Walnut Tabletop Arena bounds inside 900x440 canvas
  const ARENA = {
    x: 42,
    y: 102,
    w: 816,
    h: 324,
    midX: 450,
    pad: 28,
  };

  // North apartment brick facade band for Midnight Residential Alley scene (calibrated to alley_backdrop.jpg!)
  const ALLEY_WALL_H = 100;
  // Pixel-calibrated 5 window glass rects inside 816x324 alley_backdrop.jpg
  const ALLEY_WINDOWS = [
    { x: 135, y: 31, w: 48, h: 50 },
    { x: 260, y: 31, w: 48, h: 50 },
    { x: 384, y: 31, w: 48, h: 50 },
    { x: 509, y: 31, w: 48, h: 50 },
    { x: 633, y: 31, w: 48, h: 50 },
  ];

  // Midnight Alley Full-Noise Micro-Cutscene choreography constants (2nd Floor Window 5 close-up!)
  const ALLEY_CUTSCENE_WIN_IDX = 4;
  const ALLEY_CUTSCENE_TOTAL_DUR = 2.30;
  // Exact brick building bounds inside 816x324 alley_backdrop.jpg (measured pixel-exact!)
  const ALLEY_BLDG_X = 67;
  const ALLEY_BLDG_W = 681; // x = 67..748
  const ALLEY_2F_SLICE_Y = 4;
  const ALLEY_2F_SLICE_H = 95;
  const ALLEY_2F_TOP_OFFSET = -95; // world Y = ARENA.y - 95
  const ALLEY_2F_WIN_Y_OFFSET = -68; // world Y of 2F windows = ARENA.y - 95 + (31 - 4) = ARENA.y - 68

  function _clamp01(v) {
    return v < 0 ? 0 : v > 1 ? 1 : v;
  }
  function _easeInOutCubic(t) {
    const p = _clamp01(t);
    return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
  }
  function _easeOutCubic(t) {
    const p = _clamp01(t);
    return 1 - Math.pow(1 - p, 3);
  }
  function _easeOutBack(t) {
    const p = _clamp01(t);
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2);
  }

  // Route-A HD-2D Battlefield Assets (Midnight Alley Backdrop + Tinplate Orange Cat miniature fighter!)
  const BATTLE_ART = {};
  if (typeof Image !== 'undefined') {
    const load = (src) => {
      const img = new Image();
      img.src = src;
      return img;
    };
    const isTutorialOnlyBuild = Boolean(
      typeof window !== 'undefined' &&
      ((window.WINDING_CAT_CONFIG && window.WINDING_CAT_CONFIG.tutorialOnly) ||
        window.TUTORIAL_ONLY_DEMO === true ||
        new URLSearchParams(window.location.search).get('mode') === 'tutorial')
    );
    BATTLE_ART.alleyBackdrop = load('./assets/alley_backdrop.jpg');
    if (!isTutorialOnlyBuild) {
      BATTLE_ART.livingRoomBackdrop = load('./assets/living_room_backdrop.jpg');
    }
    BATTLE_ART.orangeBody = load('./assets/orange_cat_body.png');
    BATTLE_ART.orangeSnapped = load('./assets/orange_cat_snapped.png');
  }

  // Pixel-calibrated Living Room Rug & Left Charging Dock geometry inside 816x324 living_room_backdrop.jpg
  const LIVING_WALL_H = 148;
  const LIVING_DOCK = { x: 266, y: 136 };
  const LIVING_RUG = {
    topY: 163,
    botY: 304,
    topLeftX: 84,
    topRightX: 732,
    botLeftX: 32,
    botRightX: 784,
  };
  const LIVING_RUG_MOVE_MULT = 0.80; // Plush rug reduces movement radius by 20% -> makes riding the Robot Vacuum strategic!

  // Top Scrolling Intent Timeline geometry
  const RAIL_X = ARENA.x + 24;
  const RAIL_W = ARENA.w - 58;
  const RAIL_Y = 30;
  const RAIL_H = 56;

  // Base combat, agility, attack range & default freeform positions for our 4 cats
  const CAT_COMBAT_BASE = {
    shadow: { baseHp: 175, baseAtk: 34, baseAgi: 78, range: 98,  radius: 22, isRanged: false, skillKind: 'assassin', defaultX: 165, defaultY: 168 },
    orange: { baseHp: 295, baseAtk: 22, baseAgi: 62, range: 96,  radius: 27, isRanged: false, skillKind: 'tank',     defaultX: 355, defaultY: 256 },
    sphynx: { baseHp: 165, baseAtk: 29, baseAgi: 72, range: 325, radius: 22, isRanged: true,  skillKind: 'mage',     defaultX: 155, defaultY: 318 },
    maine:  { baseHp: 250, baseAtk: 37, baseAgi: 56, range: 104, radius: 27, isRanged: false, skillKind: 'bruiser',  defaultX: 335, defaultY: 346 },
  };

  const GAUGE_MAX = 100;
  const BASE_FILL_RATE = 0.54; // gauge/sec per point of Agility at 1x speed
  const GEAR_MESH_RADIUS = 118; // Active ally gear-mesh transfer range
  const EMERGENCY_CRANK_MIN_STAMINA = 8;
  const EMERGENCY_CRANK_MAX_COST = 24;

  class BattleEngine {
    constructor(opts) {
      this.canvas = opts.canvas;
      this.ctx = opts.canvas.getContext('2d');
      this.audio = opts.audio;
      this.sprites = opts.sprites;
      this.enemies = opts.enemies;
      this.getTierInfo = opts.getTierInfo;
      this.onSkillBarChanged = opts.onSkillBarChanged || (() => {});
      this.onBattleEnded = opts.onBattleEnded || (() => {});
      this.onPhaseChanged = opts.onPhaseChanged || (() => {});
      this.hasRelic = opts.hasRelic || (() => false);
      this.onRelicTrigger = opts.onRelicTrigger || (() => {});
      this.getStamina = opts.getStamina || (() => 0);
      this.spendStamina = opts.spendStamina || (() => false);
      this.onBattleStateChanged = opts.onBattleStateChanged || (() => {});
      this.onTutorialProgress = opts.onTutorialProgress || (() => {});

      this.active = false;
      this.phase = 'prep'; // 'prep' | 'fighting' | 'ended'
      this.stageNum = 1;
      this.speedMult = 1;
      this.isTutorialBattle = false;
      this.tutorialSubStage = 0; // Legacy numeric mirror; Plan A uses this.tutTen state machine
      this.tutTen = null;

      // Persist player's freeform tabletop positions across stages!
      this.savedPositions = {};
      Object.entries(CAT_COMBAT_BASE).forEach(([id, cfg]) => {
        this.savedPositions[id] = { x: cfg.defaultX, y: cfg.defaultY };
      });

      this.units = [];
      this.nextUnitId = 1;

      // Freeform mouse & drag tracking
      this.mouseX = ARENA.midX;
      this.mouseY = ARENA.y + ARENA.h / 2;
      this.isMouseInArena = false;
      this.draggingUnit = null;
      this.hoverUnit = null;
      this.hoverTimelineUnit = null;

      // Active player turn state: Dual-Slot (1 Move + 1 Main Action in ANY order) + Smart Direct Controls!
      this.activePlayerTurnUnit = null;
      this.turnMoveLeft = 0;
      this.turnActionLeft = 0;
      this.turnDidMove = false;
      this.turnDidAction = false;
      this.turnLockUsed = false;
      this.pendingAutoAttack = null; // { unit, target, timer } for snappy 1-click Move+Attack dash-into-strike!
      this.playerTurnAction = null; // null (Smart Direct Move/Attack) | 'mesh' (Gear Mesh mode)
      this.hoverActionBtn = null; // null | 'mesh' | 'wait'
      this.isMouseOverActionBar = false;
      this.actionBarNudge = 0;

      // Bullet-time force-interrupt manual skill state (no timeline queue required!)
      this.aimingUnit = null;
      this.aimPoint = null;
      this.aimMode = 'drag';
      this.aimIsChainRecast = false;
      this.aimChainCount = 0;
      this.hoverAimCancelBtn = false;
      this.bulletTimeActive = false;
      // Permanent Orange Cat sky-drop slam animation state (shared across all battle scenes!)
      this.activeSkySlam = null;
      // Permanent Shadow Black Cat finalized Ultimate animation state (「暗影关灯 · 发条弹跳背刺」)
      this.activeShadowUlt = null;
      // Permanent Static Sphynx Cat finalized Ultimate animation state (「毛毯狂蹭 · 终极静电一指禅」)
      this.activeMageUlt = null;
      // Unified Anime Diagonal Cut-In Solo Banner state ('tank' | 'assassin' | 'mage') + Full-Screen Impact Flash!
      this.activeUltCutIn = null;
      this.screenFlash = null;

      // Mid-battle Emergency Crank state (1x per battle, consumes saved pre-battle stamina!)
      this.emergencyCrankLeft = 1;
      this.crankMode = 'idle'; // 'idle' | 'select' | 'winding'
      this.crankTarget = null;
      this.crankSession = null;

      // Tabletop collectible Golden Gears dropped when enemies break shield or are KO'd!
      this.goldGears = [];
      this.nextGearId = 1;

      // Pacing timers
      this.openingTimer = 0;
      this.turnPauseTimer = 0;

      // Active battle scene ('alley' = Midnight Alley | 'living_room' = Living Room Rug & Robot Vacuum | 'tabletop' = Vintage Felt Tabletop)
      this.sceneId = 'alley';
      this.nextHazardId = 1;
      this.hoverHazardId = null;
      this.alleyState = this._createFreshAlleyState();
      this.livingState = this._createFreshLivingState();

      // Active delayed effects & physical flying projectiles
      this.delayedZones = [];
      this.projectiles = []; // physical non-piercing projectiles that genuinely collide with blockers!
      this.effects = [];
      this.floatTexts = [];
      this.particles = [];
      this.shake = 0;
      this.hitstop = 0;
      this.beatFlash = 0;

      this.audio.onBeatCallbacks.push(() => {
        if (this.active && this.phase === 'fighting') {
          this.beatFlash = 1.0;
        }
      });
    }

    // --- Scene & Geometry Helpers ---

    _createFreshAlleyState() {
      return {
        noise: 0,
        litWindows: 0,
        angryTimer: 0,
        windowFlash: [0, 0, 0, 0, 0],
        lastNoiseX: ARENA.midX,
        lastNoiseY: ARENA.y + ALLEY_WALL_H + 120,
        noiseRipples: [],
        fallingHazards: [],
        landedDebris: [],
        incomingArcs: [],
        pendingThrow: null,
        cutscene: null,
      };
    }

    _createFreshLivingState() {
      const dockX = ARENA.x + LIVING_DOCK.x;
      const dockY = ARENA.y + LIVING_DOCK.y + 8;
      // Deterministic Scheme-D Deep-Pile 2.5D Y-Sorted Plush Rows calibrated inside the trapezoid rug!
      // Tall 16.5-21px chunky rounded indoor shag tufts that physically rise in front of cats' paws & ankles!
      const rugRows = [];
      const rugTufts = [];
      let seed = 4097;
      const rand = () => {
        seed = (seed + 0x6d2b79f5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
      const stepX = 13;
      const stepY = 10;
      for (let ly = LIVING_RUG.topY + 15; ly <= LIVING_RUG.botY - 5; ly += stepY) {
        const ratio = (ly - LIVING_RUG.topY) / Math.max(1, LIVING_RUG.botY - LIVING_RUG.topY);
        const minLx = LIVING_RUG.topLeftX + (LIVING_RUG.botLeftX - LIVING_RUG.topLeftX) * ratio + 10;
        const maxLx = LIVING_RUG.topRightX + (LIVING_RUG.botRightX - LIVING_RUG.topRightX) * ratio - 10;
        const rowOff = ((Math.round(ly / stepY) % 2) * stepX) * 0.5;
        const rowTufts = [];
        for (let lx = minLx + rowOff; lx <= maxLx; lx += stepX) {
          const restAng = (rand() - 0.5) * 0.24;
          const tf = {
            x: ARENA.x + lx + (rand() - 0.5) * 5.2,
            y: ARENA.y + ly + (rand() - 0.5) * 3.6,
            len: 12.5 + rand() * 4.0,
            thick: 3.6 + rand() * 1.1,
            restAngle: restAng,
            angle: restAng,
            angVel: 0,
            flatten: 0,
            tone: rand(),
            hasTwin: rand() > 0.35,
          };
          rowTufts.push(tf);
          rugTufts.push(tf);
        }
        rugRows.push({ y: ARENA.y + ly, tufts: rowTufts });
      }
      return {
        rugRows,
        rugTufts,
        rugTrails: [],
        rugPaws: [],
        rugFluffs: [],
        hoverVacuum: false,
        vacuum: {
          x: dockX,
          y: dockY,
          radius: 22,
          angle: Math.PI * 0.25,
          brushSpin: 0,
          gauge: 0,
          speedAgi: 66,
          state: 'docked', // 'docked' | 'undocking' | 'idle' | 'sweeping'
          sweepT: 0,
          sweepDur: 0.56,
          startX: dockX,
          startY: dockY,
          targetX: ARENA.x + 175,
          targetY: ARENA.y + 224,
          nextX: ARENA.x + 430,
          nextY: ARENA.y + 244,
          rider: null,
          hitUnitIds: new Set(),
          turboCharges: 0,
          gearsEaten: 0,
          bumpGlow: 0,
          trailAccum: 0,
        },
      };
    }

    getEffectiveSceneId() {
      return this.isTutorialBattle ? 'alley' : this.sceneId;
    }

    getScene() {
      return this.sceneId;
    }

    setScene(sceneId) {
      const next = sceneId === 'tabletop' ? 'tabletop' : sceneId === 'living_room' ? 'living_room' : 'alley';
      if (this.sceneId === next) return;
      this._clearAlleyCutscene();
      this.sceneId = next;
      this.hoverHazardId = null;
      this.alleyState = this._createFreshAlleyState();
      this.livingState = this._createFreshLivingState();
      // Gently re-clamp all living units into the new scene's walkable area & refresh rug move radius!
      if (this.units && this.units.length > 0) {
        this.units.forEach((u) => {
          if (!u.alive) return;
          const pt = this.resolveFreeformSpot(u.x, u.y, u.radius, u, this.phase === 'prep' && u.team === 'player');
          u.x = pt.x;
          u.y = pt.y;
          if (this.phase === 'prep') {
            u.renderX = pt.x;
            u.renderY = pt.y;
            if (u.team === 'player') {
              this.savedPositions[u.catId] = { x: pt.x, y: pt.y };
            }
          }
          this._syncUnitTensionStats(u);
        });
      }
      if (this.sceneId === 'living_room' && this.phase === 'fighting') {
        this._undockLivingVacuum();
      }
      this.onBattleStateChanged();
    }

    getPlayableMinY(radius = 0) {
      const sc = this.getEffectiveSceneId();
      if (sc === 'alley') {
        return ARENA.y + ALLEY_WALL_H + radius + 8;
      }
      if (sc === 'living_room') {
        return ARENA.y + LIVING_WALL_H + radius + 6;
      }
      return ARENA.y + radius + 12;
    }

    clampToArena(x, y, radius, leftSideOnly = false) {
      const minX = ARENA.x + radius + 8;
      const maxX = leftSideOnly ? ARENA.midX - radius - 10 : ARENA.x + ARENA.w - radius - 8;
      const minY = this.getPlayableMinY(radius);
      const maxY = ARENA.y + ARENA.h - radius - 10;
      return {
        x: Math.max(minX, Math.min(maxX, x)),
        y: Math.max(minY, Math.min(maxY, y)),
      };
    }

    isInsideArena(x, y) {
      return x >= ARENA.x && x <= ARENA.x + ARENA.w && y >= ARENA.y && y <= ARENA.y + ARENA.h;
    }

    getLogicalWidth() {
      return this.canvas._logicalWidth || this.canvas.width;
    }

    getLogicalHeight() {
      return this.canvas._logicalHeight || this.canvas.height;
    }

    getCanvasCoords(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      return {
        x: (clientX - rect.left) * (this.getLogicalWidth() / rect.width),
        y: (clientY - rect.top) * (this.getLogicalHeight() / rect.height),
      };
    }

    dist(a, b) {
      return Math.hypot(a.x - b.x, a.y - b.y);
    }

    // Soft circle push-out so no two units stack on top of each other on the freeform table
    resolveFreeformSpot(x, y, radius, excludeUnit = null, leftSideOnly = false) {
      let pt = this.clampToArena(x, y, radius, leftSideOnly);
      for (let iter = 0; iter < 6; iter++) {
        let moved = false;
        for (const other of this.units) {
          if (!other.alive || other === excludeUnit) continue;
          const dx = pt.x - other.x;
          const dy = pt.y - other.y;
          const d = Math.hypot(dx, dy);
          const minDist = radius + other.radius + 4;
          if (d < minDist) {
            const ang = d > 0.01 ? Math.atan2(dy, dx) : Math.random() * Math.PI * 2;
            pt.x = other.x + Math.cos(ang) * minDist;
            pt.y = other.y + Math.sin(ang) * minDist;
            pt = this.clampToArena(pt.x, pt.y, radius, leftSideOnly);
            moved = true;
          }
        }
        if (!moved) break;
      }
      return pt;
    }

    /**
     * Exact 2D ray-circle collision trace for non-piercing ranged projectiles!
     * Returns the FIRST living unit (friend or foe, excluding shooter) that blocks the straight line
     * from shooter to target! If blocker !== target, the shot will be physically intercepted!
     */
    traceProjectileRay(shooter, tx, ty, intendedTarget = null) {
      const sx = shooter.x;
      const sy = shooter.y;
      const dx = tx - sx;
      const dy = ty - sy;
      const segLen = Math.hypot(dx, dy);
      if (segLen < 1) return { hitUnit: intendedTarget, hitX: tx, hitY: ty, blocked: false };

      const ux = dx / segLen;
      const uy = dy / segLen;

      let closestT = segLen;
      let hitUnit = null;

      for (const u of this.units) {
        if (!u.alive || u === shooter) continue;
        // Friendly units do not block your own shot unless desired; enemy frontline tanks ALWAYS intercept!
        // Actually, for enemy ranged shots, player frontline tanks intercept! For player ranged shots, enemy frontline tanks intercept!
        if (u.team === shooter.team) continue;

        const fx = u.x - sx;
        const fy = u.y - sy;
        const proj = fx * ux + fy * uy;
        if (proj <= 0 || proj >= segLen + u.radius) continue;

        const perpDistSq = fx * fx + fy * fy - proj * proj;
        const hitR = u.radius + 4; // generous tactile body-block hitbox
        if (perpDistSq <= hitR * hitR) {
          const offset = Math.sqrt(Math.max(0, hitR * hitR - perpDistSq));
          const t = Math.max(0, proj - offset);
          if (t < closestT) {
            closestT = t;
            hitUnit = u;
          }
        }
      }

      if (hitUnit) {
        return {
          hitUnit,
          hitX: sx + ux * closestT,
          hitY: sy + uy * closestT,
          blocked: intendedTarget ? hitUnit !== intendedTarget : false,
        };
      }
      return { hitUnit: intendedTarget, hitX: tx, hitY: ty, blocked: false };
    }

    // --- Live Intent Prediction for Top Scrolling Timeline ---

    computeUnitIntent(u) {
      if (!u.alive) return { kind: 'dead', icon: '✕', label: '退场', color: '#64748b' };
      if (u.stunTurns > 0) {
        return { kind: 'incapacitated', icon: '💫', label: `无法行动(${u.stunTurns})`, color: '#94a3b8' };
      }
      if (u.team === 'enemy' && u.isBoss && u.bossRoarEvery > 0 && (u.actionCount + 1) % u.bossRoarEvery === 0) {
        return { kind: 'boss_roar', icon: '👑', label: '咆哮冲击!', color: '#ff2e4c' };
      }
      const foes = this.units.filter((t) => t.alive && t.team !== u.team);
      if (foes.length === 0) return { kind: 'idle', icon: '🐾', label: '待机', color: '#94a3b8' };
      const inRange = foes.some((f) => this.dist(u, f) <= u.range + f.radius);
      if (inRange) {
        return {
          kind: 'attack',
          icon: u.isRanged ? '🎯' : '⚔️',
          label: '攻击',
          color: u.team === 'player' ? '#ffd166' : '#f87171',
        };
      }
      // Dual-slot threat check: player cats & melee enemies can Move + Attack in the same turn!
      const canMoveAttack =
        (u.team === 'player' || !u.isRanged) &&
        foes.some((f) => this.dist(u, f) <= u.moveRadius + u.range + f.radius - 6);
      if (canMoveAttack) {
        return {
          kind: 'attack',
          icon: u.isRanged ? '🎯' : '⚔️',
          label: u.team === 'player' ? '走位可攻' : '突袭攻击',
          color: u.team === 'player' ? '#7dd3fc' : '#fb923c',
        };
      }
      return { kind: 'move', icon: '👟', label: '移动', color: '#38bdf8' };
    }

    // --- Setup & Lifecycle ---

    enterPrep(stageNum, rosterCats) {
      this.active = true;
      this.phase = 'prep';
      this.stageNum = stageNum;
      this.isTutorialBattle = false;
      this.tutorialSubStage = 0;
      this.tutTen = null;
      this.draggingUnit = null;
      this.hoverUnit = null;
      this.hoverTimelineUnit = null;
      this._clearActivePlayerTurn();
      this.cancelSkillAim(true);
      this.activeUltCutIn = null;
      this.screenFlash = null;
      this.activeSkySlam = null;
      this.activeShadowUlt = null;
      this.activeMageUlt = null;
      this._resetEmergencyCrank(true);
      this.emergencyCrankLeft = 1;
      this.goldGears = [];
      this.nextGearId = 1;
      this.openingTimer = 0;
      this.turnPauseTimer = 0;
      this.delayedZones = [];
      this.projectiles = [];
      this.effects = [];
      this.floatTexts = [];
      this.particles = [];
      this.hoverHazardId = null;
      this.alleyState = this._createFreshAlleyState();
      this.livingState = this._createFreshLivingState();
      this.shake = 0;
      this.hitstop = 0;
      this.units = [];
      this.nextUnitId = 1;

      // 1. Spawn player cats at their saved freeform tabletop coordinates!
      rosterCats.forEach((cat, idx) => {
        const computed = this.sprites.computeCatCombatStats(cat, this.hasRelic);
        const base = computed.base;
        const saved = this.savedPositions[cat.profile.id] || { x: base.defaultX, y: base.defaultY };

        const vit = computed.vit;
        const isSnapped = computed.isSnapped;
        const isBerserk = computed.isBerserk;
        const wasPerfect = cat.state === 'perfect';
        const tierInfo = this.getTierInfo(vit);
        const effectiveTier = computed.effectiveTier;
        const agi = computed.agi;
        const moveRadius = computed.moveRadius;
        const maxHp = computed.maxHp;
        const atk = computed.atk;
        const openShield = computed.openShield;

        let startEnergy = effectiveTier >= 3 ? 3 : 0; // Tier 3 Frenzy starts full energy!
        if (this.hasRelic('overload_capacitor') && effectiveTier >= 1) {
          startEnergy = Math.min(3, startEnergy + 1);
        }

        // Spark Ratchet Lock Relic: Perfect-stopped cats start with 2 decay-proof Golden Locks!
        const lockCharges = wasPerfect && this.hasRelic('spark_ratchet_lock') ? 2 : 0;

        const spot = this.resolveFreeformSpot(saved.x, saved.y, base.radius, null, true);

        this.units.push({
          id: this.nextUnitId++,
          team: 'player',
          catId: cat.profile.id,
          name: cat.profile.name,
          profile: cat.profile,
          roleIcon: this.sprites.ROLE_REGISTRY[cat.profile.roleKey]?.icon || '🐾',
          vitality: vit,
          isSnapped,
          isBerserk,
          wasPerfect,
          tierInfo,
          skillTier: effectiveTier,
          skillKind: base.skillKind,
          isRanged: base.isRanged,
          x: spot.x,
          y: spot.y,
          renderX: spot.x,
          renderY: spot.y,
          radius: base.radius,
          maxHp,
          hp: maxHp,
          shield: openShield,
          normAtk: computed.normAtk,
          normAgi: computed.normAgi,
          agiRelicBonus: computed.agiRelicBonus,
          startTension: computed.startTension,
          tension: computed.startTension,
          floorTension: computed.floorTension,
          decayMult: computed.decayMult,
          lockCharges,
          atk,
          agi,
          moveRadius,
          range: base.range,
          gauge: Math.min(45, Math.round((agi / 210) * 38) + (3 - idx) * 2),
          energy: startEnergy,
          maxEnergy: 3,
          stunTurns: 0,
          tauntTurns: 0,
          bleedTurns: 0,
          skillCharge: 0,
          slamSquashTimer: 0,
          alive: true,
          hitFlash: 0,
          lungeX: 0,
          lungeY: 0,
          actGlow: 0,
          damageDealt: 0,
          shieldGranted: openShield,
          keyAngle: 0,
          tailPhase: cat.index * 1.3,
        });
      });

      // 2. Spawn stage enemies on the right half of the tabletop (clockwork toys with 100% starting tension!)
      const stage = this.enemies.getStage(stageNum);
      stage.enemies.forEach((eCfg, idx) => {
        const info = this.enemies.ENEMY_TYPES[eCfg.type];
        if (!info) return;
        const agi = info.agi || 65;
        const spot = this.resolveFreeformSpot(eCfg.x, eCfg.y, info.radius || 24, null, false);
        this.units.push({
          id: this.nextUnitId++,
          team: 'enemy',
          enemyType: eCfg.type,
          name: info.name,
          icon: info.icon,
          roleIcon: info.roleIcon,
          isBoss: Boolean(info.isBoss),
          isElite: Boolean(info.isElite),
          isRanged: info.attackKind === 'ranged',
          bossRoarEvery: info.bossRoarEvery || 0,
          actionCount: 0,
          x: spot.x,
          y: spot.y,
          renderX: spot.x,
          renderY: spot.y,
          radius: info.radius || 24,
          maxHp: info.maxHp,
          hp: info.maxHp,
          shield: info.shieldStart || 0,
          baseAtkRaw: info.atk,
          baseAgiRaw: agi,
          startTension: 100,
          tension: 100,
          floorTension: info.isBoss ? 75 : 70,
          atk: info.atk,
          agi,
          moveRadius: Math.round(48 + agi * 0.64),
          range: info.range || 92,
          attackKind: info.attackKind,
          gauge: Math.min(35, Math.round((agi / 210) * 28) + idx * 3),
          energy: 0,
          maxEnergy: 0,
          stunTurns: 0,
          tauntTurns: 0,
          bleedTurns: 0,
          skillCharge: 0,
          slamSquashTimer: 0,
          alive: true,
          hitFlash: 0,
          lungeX: 0,
          lungeY: 0,
          actGlow: 0,
          damageDealt: 0,
        });
      });

      this.units.forEach((u) => this._syncUnitTensionStats(u));

      this.onPhaseChanged('prep');
      this.onSkillBarChanged(this.getPlayerUnits());
      this.onBattleStateChanged();
    }

    leaveBattle() {
      this._clearAlleyCutscene();
      this.cancelSkillAim(true);
      this.activeUltCutIn = null;
      this.screenFlash = null;
      this.activeSkySlam = null;
      this.activeShadowUlt = null;
      this.activeMageUlt = null;
      this._resetEmergencyCrank(true);
      this._clearActivePlayerTurn();
      this.active = false;
      this.isTutorialBattle = false;
      this.tutorialSubStage = 0;
      this.tutTen = null;
      this.phase = 'prep';
      this.onBattleStateChanged();
    }

    /**
     * Plan A Single-Cat Onboarding Battle — 「我要打十个！」 (Midnight Alley)
     * 1. Flaming 3-Tier Orange Cat arrives in Midnight Alley after shouting "喵！我要打十个！"
     * 2. Mice scurry in 1 -> 2 -> 3 -> ... 10! (1 lone front mouse + 9 clustered 3x3 swarm acting as 1 group).
     * 3. Orange Cat pops "!" & "……还真有十个？" -> Step 1 Gear -> Step 2 Slap KO -> Step 3 9-Mouse Charge & Slow-Mo ->
     *    Step 4 Drag Ult (Cat leaps sky-high, giant shadow engulfs swarm!) -> Step 5 Butt-Slam 10 HIT!! & Paw-Lick "就这？"
     */
    enterTutorialMiniBattle(starterCat) {
      this.active = true;
      this.phase = 'fighting';
      this.stageNum = 1;
      this.isTutorialBattle = true;
      this.tutorialSubStage = 1;
      this.draggingUnit = null;
      this.hoverUnit = null;
      this.hoverTimelineUnit = null;
      this._clearActivePlayerTurn();
      this.cancelSkillAim(true);
      this.activeUltCutIn = null;
      this.screenFlash = null;
      this.activeSkySlam = null;
      this.activeShadowUlt = null;
      this.activeMageUlt = null;
      this._resetEmergencyCrank(true);
      this.emergencyCrankLeft = 0;
      this.goldGears = [];
      this.nextGearId = 1;
      this.openingTimer = 0;
      this.turnPauseTimer = 0;
      this.delayedZones = [];
      this.projectiles = [];
      this.effects = [];
      this.floatTexts = [];
      this.particles = [];
      this.hoverHazardId = null;
      this.alleyState = this._createFreshAlleyState();
      this.livingState = this._createFreshLivingState();
      this.shake = 0;
      this.hitstop = 0;
      this.units = [];
      this.nextUnitId = 1;

      const boostedCat = {
        ...starterCat,
        state: 'perfect',
        vitality: Math.max(135, starterCat.vitality || 135),
      };
      const computed = this.sprites.computeCatCombatStats(boostedCat, this.hasRelic);
      const base = computed.base;
      const tierInfo = this.getTierInfo(computed.vit);

      // Start at FULL tension so the player clearly sees Move -> Sweat/Tension Drop (-12% ▼) -> Eat Gear Rebound (+15% ▲)!
      // Start at gauge = 58 (behind high-agility Mouse #1 at gauge = 84) so Mouse #1 acts Turn 1 & flees first, then Cat acts Turn 2!
      const startT = Math.max(140, computed.startTension);
      const catX = 168;
      const catY = 314;
      const catUnit = {
        id: this.nextUnitId++,
        team: 'player',
        catId: boostedCat.profile.id,
        name: boostedCat.profile.name,
        profile: boostedCat.profile,
        roleIcon: this.sprites.ROLE_REGISTRY[boostedCat.profile.roleKey]?.icon || '🛡️',
        vitality: computed.vit,
        isSnapped: false,
        isBerserk: false,
        wasPerfect: true,
        tierInfo,
        skillTier: 3,
        skillKind: base.skillKind,
        isRanged: base.isRanged,
        x: catX,
        y: catY,
        renderX: catX,
        renderY: catY,
        radius: base.radius,
        maxHp: computed.maxHp,
        hp: computed.maxHp,
        shield: Math.max(80, computed.openShield),
        normAtk: computed.normAtk,
        normAgi: computed.normAgi,
        agiRelicBonus: computed.agiRelicBonus,
        startTension: startT,
        tension: startT,
        floorTension: computed.floorTension,
        decayMult: computed.decayMult,
        lockCharges: 0,
        atk: computed.atk,
        agi: computed.agi,
        moveRadius: Math.max(136, computed.moveRadius),
        range: Math.max(98, base.range),
        gauge: 58,
        energy: 2,
        maxEnergy: 3,
        stunTurns: 0,
        tauntTurns: 0,
        bleedTurns: 0,
        skillCharge: 0,
        slamSquashTimer: 0,
        alive: true,
        hitFlash: 0,
        moveSweatTimer: 0,
        tensionDeltaCue: null,
        lungeX: 0,
        lungeY: 0,
        actGlow: 1.0,
        damageDealt: 0,
        shieldGranted: Math.max(80, computed.openShield),
        keyAngle: 0,
        tailPhase: 0,
      };
      this._syncUnitTensionStats(catUnit);
      catUnit.moveRadius = Math.max(136, catUnit.moveRadius);
      this.units.push(catUnit);

      // 10 Mini Clockwork Mice!
      // Mouse #1: High-agility fish-thief mouse starting VERY CLOSE right in front of Orange Cat (232, 314)!
      //           Its higher Agility hits the timeline gate FIRST (Turn 1), fleeing to (374, 314) and dropping a Golden Gear at (284, 314)!
      // Mice #2..#10: 9 clustered mice in 3x3 formation on the right (act as ONE synchronized group on the timeline!)
      const mouseInfo = this.enemies.ENEMY_TYPES.mouse;
      const offscreenX = ARENA.x + ARENA.w + 54;

      const makeTutorialMouse = (cfg) => ({
        id: this.nextUnitId++,
        team: 'enemy',
        enemyType: 'mouse',
        name: cfg.isSwarmLeader ? '发条鼠群 (×9)' : cfg.isLone ? '高敏发条鼠' : '迷你发条鼠',
        icon: mouseInfo.icon,
        roleIcon: mouseInfo.roleIcon,
        isBoss: false,
        isElite: false,
        isRanged: false,
        bossRoarEvery: 0,
        actionCount: 0,
        x: cfg.startVisible ? cfg.destX : offscreenX,
        y: cfg.destY,
        renderX: cfg.startVisible ? cfg.destX : offscreenX,
        renderY: cfg.destY,
        radius: cfg.isLone ? 18 : 16,
        maxHp: cfg.isLone ? 45 : 38,
        hp: cfg.isLone ? 45 : 38,
        shield: 0,
        baseAtkRaw: 6,
        baseAgiRaw: cfg.isLone ? 104 : 52,
        startTension: 100,
        tension: 100,
        floorTension: 70,
        atk: 6,
        agi: cfg.isLone ? 104 : 52,
        moveRadius: 150,
        range: 86,
        attackKind: 'melee',
        gauge: cfg.isLone ? 84 : 24,
        energy: 0,
        maxEnergy: 0,
        stunTurns: 0,
        tauntTurns: 0,
        bleedTurns: 0,
        skillCharge: 0,
        slamSquashTimer: 0,
        alive: true,
        hitFlash: 0,
        lungeX: 0,
        lungeY: 0,
        actGlow: 0,
        damageDealt: 0,
        // Plan A tutorial metadata
        isTutorialMouse: true,
        isTutorialLoneMouse: Boolean(cfg.isLone),
        isSwarmLeader: Boolean(cfg.isSwarmLeader),
        isSwarmFollower: Boolean(cfg.isSwarmFollower),
        swarmCount: cfg.isSwarmLeader ? 9 : 0,
        tutorialOrder: cfg.order,
        hiddenInIntro: !cfg.startVisible,
        introSpawnAt: cfg.spawnAt,
        introDestX: cfg.destX,
        introDestY: cfg.destY,
        fleeDestX: cfg.fleeX ?? cfg.destX,
        fleeDestY: cfg.fleeY ?? cfg.destY,
        chargeDestX: cfg.chargeX ?? cfg.destX,
        chargeDestY: cfg.chargeY ?? cfg.destY,
      });

      // #1 High-agility fish-thief mouse starts VERY CLOSE right in front of Orange Cat!
      this.units.push(
        makeTutorialMouse({
          order: 0,
          isLone: true,
          startVisible: true,
          spawnAt: 0,
          destX: 232,
          destY: 314,
          fleeX: 374,
          fleeY: 314,
        })
      );

      // #2..#10 Nine clustered mice in a lively 3x3 formation on Midnight Alley asphalt
      const cols = [586, 642, 698];
      const rows = [258, 314, 370];
      const spawnSchedule = [0.46, 0.76, 1.00, 1.13, 1.24, 1.35, 1.46, 1.56, 1.66];
      const jitterX = [-4, 3, -2, 5, 0, -5, 3, -3, 4];
      const jitterY = [2, -3, 3, -2, 0, 2, -2, 3, -1];
      let swarmIdx = 0;
      for (let c = 0; c < 3; c++) {
        for (let r = 0; r < 3; r++) {
          const destX = cols[c] + jitterX[swarmIdx];
          const destY = rows[r] + jitterY[swarmIdx];
          const isLeader = swarmIdx === 4; // Center mouse of the 3x3 cluster represents the ×9 group on timeline!
          this.units.push(
            makeTutorialMouse({
              order: swarmIdx + 1,
              isLone: false,
              startVisible: false,
              isSwarmLeader: isLeader,
              isSwarmFollower: !isLeader,
              spawnAt: spawnSchedule[swarmIdx],
              destX,
              destY,
              chargeX: destX - 116,
              chargeY: 314 + (destY - 314) * 0.86,
            })
          );
          swarmIdx++;
        }
      }

      // Golden Gear starts empty and pops out onto (284, 314) when high-agility Mouse #1 panics & flees on Turn 1!

      this.tutTen = {
        stage: 'intro', // 'intro' | 'mouse_flee' | 'gear' | 'chase_gear' | 'attack' | 'charge' | 'drag_ult' | 'slam_drop' | 'finale'
        timer: 0,
        hitCount: 0,
        maxHits: 10,
        exclaimShown: false,
        fleeTriggered: false,
        catExclaimTimer: 0,
        catBubbleText: '',
        catBubbleTimer: 0,
        catBubbleMax: 0,
        catBubblePinned: false,
        chaseStartX: catX,
        chaseStartY: catY,
        chaseDestX: 284,
        chaseDestY: 314,
        chaseTimer: 0,
        chaseDropApplied: false,
        chaseGearEaten: false,
        slowMo: 0,
        skyLift: 0,
        slamProgress: 0,
        slamStartX: 284,
        slamStartY: 314,
        slamTargetX: 526,
        slamTargetY: 314,
        squashTimer: 0,
        pawLickActive: false,
        pawLickTime: 0,
        bannerTime: 0,
        stampTenPlayed: false,
        stampDonePlayed: false,
        graduatedEmitted: false,
        swarmAlertPlayed: false,
        swarmChargeStarted: false,
        flyingMice: [],
        scatteredParts: [],
        pendingHits: [],
        squeakWords: [],
        squeak1Fired: false,
        squeakSwarmFired: false,
        dragHintPhase: 0,
      };

      this.onPhaseChanged('fighting');
      this.onSkillBarChanged(this.getPlayerUnits());
      this.onBattleStateChanged();
      this.onTutorialProgress('intro');
    }

    // --- Plan A Tutorial Choreography Engine (「我要打十个！」) ---

    _getTutorialCat() {
      return this.units.find((u) => u.team === 'player' && u.alive) || this.units.find((u) => u.team === 'player') || null;
    }

    _getTutorialSwarmMice() {
      return this.units.filter((u) => u.team === 'enemy' && u.alive && !u.isTutorialLoneMouse);
    }

    _getTutorialSwarmCenter() {
      const swarm = this._getTutorialSwarmMice();
      if (swarm.length === 0) return { x: 526, y: 314 };
      let sx = 0;
      let sy = 0;
      swarm.forEach((m) => {
        sx += m.renderX;
        sy += m.renderY;
      });
      return { x: sx / swarm.length, y: sy / swarm.length };
    }

    _setTutorialCatBubble(text, duration = 2.4, pinned = false) {
      const tt = this.tutTen;
      if (!tt) return;
      tt.catBubbleText = text || '';
      tt.catBubbleTimer = text ? duration : 0;
      tt.catBubbleMax = text ? duration : 0;
      tt.catBubblePinned = Boolean(pinned);
    }

    _spawnTutorialSqueakTrio(x, y, dirX = 1) {
      const tt = this.tutTen;
      if (!tt) return;
      const specs = [
        { text: '吱', delay: 0.0, ox: dirX * 10, oy: -14, baseSize: 13, color: '#fffbeb', rot: dirX * 0.14 },
        { text: '吱', delay: 0.18, ox: dirX * 28, oy: -30, baseSize: 19, color: '#fde047', rot: dirX * 0.08 },
        { text: '吱！', delay: 0.36, ox: dirX * 50, oy: -48, baseSize: 26, color: '#ffd166', rot: dirX * 0.02 },
      ];
      specs.forEach((sp) => {
        tt.squeakWords.push({
          text: sp.text,
          delay: sp.delay,
          x: x + sp.ox,
          y: y + sp.oy,
          vx: dirX * 26,
          vy: -34,
          baseSize: sp.baseSize,
          color: sp.color,
          rot: sp.rot,
          age: 0,
          maxLife: 1.05,
        });
      });
    }

    _launchFlyingMouse(m, originX, originY, power = 1) {
      const tt = this.tutTen;
      if (!tt || !m) return;
      const dx = m.renderX - originX;
      const dy = m.renderY - originY;
      const baseAng = Math.hypot(dx, dy) > 8 ? Math.atan2(dy, dx) : -0.45;
      const spreadAng = baseAng + (Math.random() - 0.5) * 0.55;
      const spd = (320 + Math.random() * 190) * power;
      tt.flyingMice.push({
        id: m.id,
        x: m.renderX,
        y: m.renderY,
        vx: Math.cos(spreadAng) * spd + (power > 1.05 ? 60 : 120),
        vy: Math.sin(spreadAng) * spd - (195 + Math.random() * 115) * power,
        angle: 0,
        spin: (Math.random() < 0.5 ? -1 : 1) * (10 + Math.random() * 9),
        scale: 1,
        life: 1.45,
        maxLife: 1.45,
      });
    }

    _spawnTutorialDebrisParts(cx, cy, count, spread = 95, settleOnGround = true) {
      const tt = this.tutTen;
      if (!tt) return;
      const kinds = ['gear', 'screw', 'spring', 'nut'];
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const distR = 16 + Math.random() * spread;
        const targetGroundY = Math.max(
          ARENA.y + ALLEY_WALL_H + 22,
          Math.min(ARENA.y + ARENA.h - 14, cy + Math.sin(ang) * distR * 0.52 + (Math.random() - 0.5) * 26)
        );
        const speed = 95 + Math.random() * 210;
        const kind = kinds[i % kinds.length];
        tt.scatteredParts.push({
          kind,
          x: cx + (Math.random() - 0.5) * 22,
          y: cy - 8 + (Math.random() - 0.5) * 14,
          vx: Math.cos(ang) * speed,
          vy: -(110 + Math.random() * 185),
          groundY: targetGroundY,
          angle: Math.random() * Math.PI * 2,
          spin: (Math.random() - 0.5) * 16,
          size: kind === 'gear' ? 6.5 + Math.random() * 3.5 : 4.5 + Math.random() * 2.5,
          settled: false,
          settleOnGround,
          bounces: 0,
          alpha: 1,
        });
      }
    }

    _enterTutorialMouseFleeStage() {
      const tt = this.tutTen;
      if (!tt || tt.stage !== 'intro') return;
      this.units.forEach((u) => {
        if (u.team === 'enemy' && u.isTutorialMouse) {
          u.hiddenInIntro = false;
          u.x = u.introDestX;
          u.y = u.introDestY;
          u.renderX = u.introDestX;
          u.renderY = u.introDestY;
        }
      });
      tt.stage = 'mouse_flee';
      tt.timer = 0;
      tt.fleeTriggered = false;
      if (tt.catBubbleTimer > 0.65) tt.catBubbleTimer = 0.65;
      this.onTutorialProgress('mouse_flee');
    }

    _enterTutorialGearStage() {
      const tt = this.tutTen;
      const cat = this._getTutorialCat();
      if (!tt || !cat || (tt.stage !== 'intro' && tt.stage !== 'mouse_flee')) return;
      // Ensure every mouse has settled (and Mouse #1 has fled & dropped the Golden Gear!)
      const loneMouse = this.units.find((u) => u.alive && u.isTutorialLoneMouse);
      this.units.forEach((u) => {
        if (u.team === 'enemy' && u.isTutorialMouse) {
          u.hiddenInIntro = false;
          const destX = u.isTutorialLoneMouse ? u.fleeDestX : u.introDestX;
          const destY = u.isTutorialLoneMouse ? u.fleeDestY : u.introDestY;
          u.x = destX;
          u.y = destY;
          u.renderX = destX;
          u.renderY = destY;
        }
      });
      if (this.goldGears.length === 0) {
        this.goldGears.push({
          id: this.nextGearId++,
          startX: 256,
          startY: 292,
          x: 284,
          y: 314,
          animT: 1,
          value: 15,
          spin: 0,
        });
      }
      if (loneMouse) loneMouse.gauge = 18;
      cat.gauge = 100;
      tt.stage = 'gear';
      tt.timer = 0;
      this.tutorialSubStage = 1;
      if (tt.catBubbleTimer > 0.5) tt.catBubbleTimer = 0.5;

      this.activePlayerTurnUnit = cat;
      this.turnMoveLeft = 1;
      this.turnActionLeft = 1;
      this.turnDidMove = false;
      this.turnDidAction = false;
      this.turnLockUsed = false;
      this.pendingAutoAttack = null;
      this.playerTurnAction = null;
      this.audio.playBattleMove();
      this.onSkillBarChanged(this.getPlayerUnits());
      this.onTutorialProgress('gear');
    }

    _launchTutorialSlamDrop(dropPt) {
      const tt = this.tutTen;
      const cat = this._getTutorialCat();
      if (!tt || !cat) return;
      const center = this._getTutorialSwarmCenter();
      // Gently blend player's drop point toward the swarm center so it feels responsive yet GUARANTEES all 9 mice get crushed!
      const tx = center.x + Math.max(-24, Math.min(24, (dropPt.x - center.x) * 0.28));
      const ty = center.y + Math.max(-18, Math.min(18, (dropPt.y - center.y) * 0.25));

      this.aimingUnit = null;
      this.aimPoint = null;
      this.bulletTimeActive = false;
      cat.energy = 0;
      cat.skillCharge = 0;

      // Crisp takeoff teleport flash & dust burst at Orange Cat's crouching origin spot!
      this._spawnTakeoffBurst(cat.renderX, cat.renderY, 3);
      this.audio.playBattleMove();

      tt.stage = 'slam_drop';
      tt.timer = 0;
      tt.slamProgress = 0;
      tt.slamStartX = cat.renderX;
      tt.slamStartY = cat.renderY;
      tt.slamTargetX = tx;
      tt.slamTargetY = ty;
      tt.skyLift = 1;
      this.onSkillBarChanged(this.getPlayerUnits());
      this.onTutorialProgress('slam_drop');
    }

    _triggerTutorialButtSlamImpact() {
      const tt = this.tutTen;
      const cat = this._getTutorialCat();
      if (!tt || !cat) return;

      const tx = tt.slamTargetX;
      const ty = tt.slamTargetY;
      cat.x = tx;
      cat.y = ty;
      cat.renderX = tx;
      cat.renderY = ty;
      cat.shield += 260;
      cat.shieldGranted += 260;
      cat.actGlow = 1.0;
      cat.slamSquashTimer = 0.62;

      tt.skyLift = 0;
      tt.slowMo = 0;
      tt.squashTimer = 0.62;
      tt.stage = 'finale';
      tt.timer = 0;
      tt.bannerTime = 0;

      this.audio.setBulletTime(false);
      this.audio.playButtSlamImpact();
      this.audio.playSkillCast('tank');
      this.hitstop = 0.145;
      this.shake = 18;

      // Concentric shockwaves & massive golden-crimson impact burst
      this._spawnEffect({ type: 'circleFlash', x: tx, y: ty, r: 148, color: '#ff2e4c', life: 0.52 });
      this._spawnEffect({ type: 'ring', x: tx, y: ty, maxR: 158, color: '#ffd166', life: 0.56 });
      this._spawnEffect({ type: 'ring', x: tx, y: ty, maxR: 112, color: '#ffffff', life: 0.42 });
      this._spawnParticles(tx, ty, 44, ['#ffd166', '#ff2e4c', '#fff3b0', '#7dd3fc', '#ffffff'], 2.4, 7.2, 5, 0.08);
      this._spawnTutorialDebrisParts(tx, ty, 34, 118, true);

      // Launch ALL 9 mice flying radially outward & queue staggered 2..10 HIT damage popups!
      const swarm = this._getTutorialSwarmMice();
      // Sort left-to-right / spiral so staggered damage numbers pop satisfyingly across the swarm
      swarm.sort((a, b) => a.renderX - b.renderX + (a.renderY - b.renderY) * 0.35);
      swarm.forEach((m, idx) => {
        const dmg = 138 + idx * 7 + Math.floor(Math.random() * 9);
        const mx = m.renderX;
        const my = m.renderY;
        m.hp = 0;
        m.alive = false;
        cat.damageDealt += dmg;
        this._launchFlyingMouse(m, tx, ty, 1.15);
        this._spawnParticles(mx, my, 8, ['#cbd5e1', '#fbbf24', '#ff4d6d'], 1.6, 4.6, 3.5, 0.09);
        tt.pendingHits.push({
          delay: 0.055 + idx * 0.068,
          x: mx,
          y: my - 10,
          dmg,
          hitNum: tt.hitCount + idx + 1,
        });
      });

      this.onSkillBarChanged(this.getPlayerUnits());
      this.onTutorialProgress('finale');
    }

    _handleTutorialPointerDown(x, y, e) {
      const tt = this.tutTen;
      if (!tt) return;
      if (e.button === 2) {
        if (this.aimingUnit && tt.stage === 'drag_ult') {
          this.cancelSkillAim(false);
        }
        return;
      }
      if (e.button !== 0) return;

      // Allow skipping remaining intro delay once "……还真有十个？" has popped
      if (tt.stage === 'intro') {
        if (tt.timer >= 1.55) {
          this._enterTutorialMouseFleeStage();
        }
        return;
      }
      if (tt.stage === 'mouse_flee' || tt.stage === 'chase_gear') return;

      if (!this.isInsideArena(x, y)) return;

      const cat = this._getTutorialCat();
      if (!cat) return;

      // STEP 1: Click Golden Gear -> Animated Chase Dash showing Sweat + Tension Drop (-12% ▼) -> Eat Gear Rebound (+15% ▲)!
      if (tt.stage === 'gear') {
        const gear = this.goldGears[0];
        if (!gear) return;
        const distGear = Math.hypot(x - gear.x, y - gear.y);
        const distCat = Math.hypot(x - cat.x, y - cat.y);
        const clickedValidSpot = distGear <= 76 || (distCat <= cat.moveRadius + 16 && x > cat.x + 36 && Math.abs(y - gear.y) <= 78);
        if (clickedValidSpot) {
          tt.stage = 'chase_gear';
          tt.timer = 0;
          tt.chaseStartX = cat.x;
          tt.chaseStartY = cat.y;
          tt.chaseDestX = gear.x;
          tt.chaseDestY = gear.y;
          tt.chaseTimer = 0;
          tt.chaseDropApplied = false;
          tt.chaseGearEaten = false;
          this.turnMoveLeft = 0;
          this.turnDidMove = true;
          this.audio.playBattleMove();
          this._spawnEffect({ type: 'dashLine', x1: cat.x, y1: cat.y, x2: gear.x, y2: gear.y, color: '#38bdf8', life: 0.32 });
          this.onTutorialProgress('chase_gear');
        } else {
          this._spawnFloatText(gear.x, gear.y - 34, '👇 点金齿轮追上去回弦！', '#ffd166', 14);
        }
        return;
      }

      // STEP 2: Click front lone mouse -> 1 giant slap sends it flying with exploding screws & gears!
      if (tt.stage === 'attack') {
        const loneMouse = this.units.find((u) => u.alive && u.isTutorialLoneMouse);
        if (!loneMouse) return;
        const distMouse = Math.hypot(x - loneMouse.renderX, y - loneMouse.renderY);
        if (distMouse <= 64) {
          const dx = loneMouse.x - cat.x;
          const dy = loneMouse.y - cat.y;
          const d = Math.max(1, Math.hypot(dx, dy));
          cat.lungeX = (dx / d) * 28;
          cat.lungeY = (dy / d) * 28;
          cat.actGlow = 1.0;

          this._spawnEffect({ type: 'clawArc', x: loneMouse.x, y: loneMouse.y, angle: Math.atan2(dy, dx), color: '#ffd166', life: 0.30 });
          this._spawnEffect({ type: 'ring', x: loneMouse.x, y: loneMouse.y, maxR: 58, color: '#ff9f1c', life: 0.34 });
          this.audio.playBattleAttack('heavy');
          this.audio.playUnitKo();
          this.audio.playComboHitTick(1);
          this.hitstop = 0.088;
          this.shake = 10;

          const slapDmg = Math.max(96, Math.round(cat.atk * 2.8));
          loneMouse.hp = 0;
          loneMouse.alive = false;
          cat.damageDealt += slapDmg;
          this._launchFlyingMouse(loneMouse, cat.x, cat.y, 1.05);
          this._spawnTutorialDebrisParts(loneMouse.x, loneMouse.y, 14, 72, true);
          this._spawnParticles(loneMouse.x, loneMouse.y, 24, ['#ffd166', '#e2e8f0', '#fb923c', '#ffffff'], 2.2, 6.2, 4.5, 0.09);
          this._spawnFloatText(loneMouse.x, loneMouse.y - 22, `💥 -${slapDmg}!`, '#ffd166', 20);
          this._spawnFloatText(loneMouse.x + 12, loneMouse.y - 46, '1 HIT!', '#fff3b0', 15);

          // Complete Turn 1 -> Energy reaches 3/3 FULL!
          this._decayPlayerTension(cat, Math.round(8 * cat.decayMult));
          cat.energy = cat.maxEnergy;
          this.audio.playSkillReady();
          this._spawnParticles(cat.x, cat.y - 12, 16, ['#ffd166', '#ff4d6d', '#fff3b0'], 1.6, 4.4, 4.5, 0.03);
          this._clearActivePlayerTurn();

          tt.hitCount = 1;
          tt.stage = 'charge';
          tt.timer = 0;
          this.onSkillBarChanged(this.getPlayerUnits());
          this.onTutorialProgress('charge');
        } else {
          this._spawnFloatText(loneMouse.renderX, loneMouse.renderY - 34, '👇 点面前的老鼠一巴掌拍飞！', '#fb923c', 14);
        }
        return;
      }

      // STEP 4: Drag (or click) Ult Card to Swarm -> Release Butt-Slam!
      if (tt.stage === 'drag_ult') {
        if (this.aimingUnit && this.aimMode === 'click') {
          this._launchTutorialSlamDrop({ x, y });
          return;
        }
        // Also allow dragging directly from Orange Cat on canvas
        const clickedCat = this._unitAtPixel(x, y, 'player');
        if (clickedCat && clickedCat.energy >= clickedCat.maxEnergy) {
          this.beginSkillAim(clickedCat, 'drag');
          this.aimPoint = this._getTutorialSwarmCenter();
        }
      }
    }

    _handleTutorialPointerUp(x, y) {
      const tt = this.tutTen;
      if (!tt || tt.stage !== 'drag_ult' || !this.aimingUnit) return;
      const inArena = this.isInsideArena(x, y);
      if (this.aimMode === 'click' && !inArena) {
        // Player clicked the bottom Ult card and released on the card -> stay in click-aim mode with cat hovering sky-high!
        return;
      }
      if (inArena) {
        const center = this._getTutorialSwarmCenter();
        const nearSwarm = x >= ARENA.x + 240 || Math.hypot(x - center.x, y - center.y) <= 220;
        if (nearSwarm) {
          this._launchTutorialSlamDrop({ x, y });
        } else {
          this.cancelSkillAim(false);
          this._spawnFloatText(center.x, center.y - 44, '👇 拖到右侧鼠群上空松手！', '#ffd166', 15);
        }
      } else {
        this.cancelSkillAim(false);
      }
    }

    _updateTutorialTen(dt) {
      const tt = this.tutTen;
      if (!tt) return;
      tt.timer += dt;
      tt.dragHintPhase += dt;

      if (tt.catExclaimTimer > 0) {
        tt.catExclaimTimer = Math.max(0, tt.catExclaimTimer - dt);
      }
      if (tt.catBubbleTimer > 0 && !tt.catBubblePinned) {
        tt.catBubbleTimer = Math.max(0, tt.catBubbleTimer - dt);
        if (tt.catBubbleTimer <= 0) tt.catBubbleText = '';
      }
      if (tt.squashTimer > 0) {
        tt.squashTimer = Math.max(0, tt.squashTimer - dt);
      }

      // Physics: Knocked-out flying spinning mice!
      for (let i = tt.flyingMice.length - 1; i >= 0; i--) {
        const fm = tt.flyingMice[i];
        fm.x += fm.vx * dt;
        fm.y += fm.vy * dt;
        fm.vy += 680 * dt;
        fm.angle += fm.spin * dt;
        fm.life -= dt;
        if (fm.life <= 0) tt.flyingMice.splice(i, 1);
      }

      // Physics: Scattered metallic gears, coiled springs & brass screws settling onto alley cobblestones!
      tt.scatteredParts.forEach((p) => {
        if (p.settled) return;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 760 * dt;
        p.angle += p.spin * dt;
        if (p.y >= p.groundY && p.vy > 0) {
          p.y = p.groundY;
          p.bounces++;
          if (p.bounces <= 2 && Math.abs(p.vy) > 65) {
            p.vy = -p.vy * 0.36;
            p.vx *= 0.52;
            p.spin *= 0.45;
          } else {
            p.vx = 0;
            p.vy = 0;
            p.spin = 0;
            p.settled = true;
          }
        }
      });

      // Physics: Diagonal ascending "吱 吱 吱！" comic onomatopoeia!
      for (let i = tt.squeakWords.length - 1; i >= 0; i--) {
        const sw = tt.squeakWords[i];
        if (sw.delay > 0) {
          sw.delay -= dt;
          continue;
        }
        sw.age += dt;
        sw.x += sw.vx * dt;
        sw.y += sw.vy * dt;
        if (sw.age >= sw.maxLife) tt.squeakWords.splice(i, 1);
      }

      const cat = this._getTutorialCat();

      // STAGE 0: INTRO — Mouse #1 starts right in front of Orange Cat ("吱 吱 吱!"), #2..#10 scurry in -> "……还真有十个？"
      if (tt.stage === 'intro') {
        if (!tt.squeak1Fired && tt.timer >= 0.08) {
          tt.squeak1Fired = true;
          this.audio.playMouseSqueak(0);
          this._spawnTutorialSqueakTrio(238, 304, 1);
        }
        this.units.forEach((u) => {
          if (u.team !== 'enemy' || !u.isTutorialMouse) return;
          if (u.hiddenInIntro && tt.timer >= u.introSpawnAt) {
            u.hiddenInIntro = false;
            u.x = u.introDestX;
            u.y = u.introDestY;
            this.audio.playMouseSqueak(u.tutorialOrder);
            this._spawnParticles(ARENA.x + ARENA.w - 8, u.introDestY, 5, ['#94a3b8', '#cbd5e1'], 0.8, 2.5, 3, 0.04);
            if (!tt.squeakSwarmFired && u.tutorialOrder === 2) {
              tt.squeakSwarmFired = true;
              this._spawnTutorialSqueakTrio(720, 290, -1);
            }
          }
        });
        if (!tt.exclaimShown && tt.timer >= 1.88) {
          tt.exclaimShown = true;
          tt.catExclaimTimer = 1.35;
          this._setTutorialCatBubble('……还真有十个？', 2.4, false);
          this.audio.playCatPoke();
          if (cat) {
            cat.lungeY = -10;
            cat.actGlow = 0.85;
          }
        }
        if (tt.timer >= 3.20) {
          this._enterTutorialMouseFleeStage();
        }
        return;
      }

      // STAGE 0B: TURN 1 — High-Agility Mouse #1 hits timeline gate FIRST, flees away & drops Golden Gear! Then Turn 2 -> Orange Cat!
      if (tt.stage === 'mouse_flee') {
        const loneMouse = this.units.find((u) => u.alive && u.isTutorialLoneMouse);
        if (!tt.fleeTriggered) {
          // Race both units clearly along the top scrolling intent timeline -> Mouse #1 (AGI 104) wins Turn 1!
          const p = Math.min(1, tt.timer / 0.60);
          if (loneMouse) loneMouse.gauge = 84 + p * 16;
          if (cat) cat.gauge = 58 + p * 16;
          if (p >= 1) {
            tt.fleeTriggered = true;
            if (loneMouse) {
              const fromX = loneMouse.x;
              const fromY = loneMouse.y;
              loneMouse.gauge = 0;
              loneMouse.actGlow = 1.0;
              loneMouse.x = loneMouse.fleeDestX;
              loneMouse.y = loneMouse.fleeDestY;
              this.audio.playBattleMove();
              this.audio.playMouseSqueak(7);
              this._spawnEffect({ type: 'dashLine', x1: fromX, y1: fromY, x2: loneMouse.x, y2: loneMouse.y, color: '#f87171', life: 0.42 });
              this._spawnParticles(fromX, fromY + 10, 10, ['#cbd5e1', '#fca5a5'], 1.0, 3.0, 3.5, 0.04);
              this._spawnFloatText(fromX + 36, fromY - 34, '💨 敏捷更高 · 先手逃跑!', '#fca5a5', 14);
            }
            // Drop gleaming Golden Gear right along the chase path at (284, 314)!
            if (this.goldGears.length === 0) {
              this.goldGears.push({
                id: this.nextGearId++,
                startX: 256,
                startY: 288,
                x: 284,
                y: 314,
                animT: 0,
                value: 15,
                spin: 0,
              });
            }
          }
        } else {
          // Continue timeline smoothly to Turn 2: Orange Cat reaches the ⚡ 动 gate!
          const postT = tt.timer - 0.60;
          const p2 = Math.min(1, postT / 0.94);
          if (cat) cat.gauge = 74 + p2 * 26;
          if (loneMouse) loneMouse.gauge = p2 * 18;
          if (p2 >= 1) {
            this._enterTutorialGearStage();
          }
        }
        return;
      }

      // STAGE 1B: CHASE DASH — Sweat + Visible Tension Drop (-12% ▼) while moving -> Eat Golden Gear Rebound (+15% ▲)!
      if (tt.stage === 'chase_gear') {
        tt.chaseTimer += dt;
        const dashDur = 0.54;
        const p = Math.min(1, tt.chaseTimer / dashDur);
        const ease = 1 - Math.pow(1 - p, 2);
        if (cat) {
          cat.x = tt.chaseStartX + (tt.chaseDestX - tt.chaseStartX) * ease;
          cat.y = tt.chaseStartY + (tt.chaseDestY - tt.chaseStartY) * ease;
          cat.renderX = cat.x;
          cat.renderY = cat.y;
        }
        // Beat A (mid-move): Orange Cat sweats slightly & tension clearly drops (-12% ▼)!
        if (!tt.chaseDropApplied && tt.chaseTimer >= 0.09 && cat) {
          tt.chaseDropApplied = true;
          cat.moveSweatTimer = 0.52;
          const dropAmt = 12;
          cat.tension = Math.max(cat.floorTension, cat.tension - dropAmt);
          this._syncUnitTensionStats(cat);
          cat.tensionDeltaCue = { sign: -1, amount: dropAmt, timer: 0.55, maxTimer: 0.55 };
          this.audio.playSpringLoosen();
          this._spawnFloatText(cat.x - 10, cat.y - 44, `💦 移动耗活力 -${dropAmt}% ▼`, '#fbbf24', 13);
        }
        // Beat B (reaches gear at 0.54s): Eats Golden Gear -> sweat clears, tension surges RIGHT BACK UP (+15% ▲)!
        if (!tt.chaseGearEaten && tt.chaseTimer >= dashDur && cat) {
          tt.chaseGearEaten = true;
          const gear = this.goldGears.shift();
          const gain = gear ? gear.value : 15;
          cat.moveSweatTimer = 0;
          const before = cat.tension;
          cat.tension = Math.min(cat.startTension + 6, cat.tension + gain);
          this._syncUnitTensionStats(cat);
          const actualGain = Math.max(1, Math.round(cat.tension - before));
          cat.tensionDeltaCue = { sign: 1, amount: actualGain, timer: 1.2, maxTimer: 1.2 };
          this.audio.playGearPickup();
          this._spawnParticles(cat.x, cat.y, 18, ['#ffd166', '#72efdd', '#ffffff'], 1.6, 4.6, 4, 0.04);
          this._spawnEffect({ type: 'ring', x: cat.x, y: cat.y, maxR: 48, color: '#72efdd', life: 0.36 });
          this._spawnFloatText(cat.x + 8, cat.y - 48, `⚙️ 吃齿轮活力回升 +${actualGain}% ▲`, '#4ade80', 14);
          this.onSkillBarChanged(this.getPlayerUnits());
        }
        if (tt.chaseTimer >= 0.90) {
          tt.stage = 'attack';
          tt.timer = 0;
          this.tutorialSubStage = 2;
          this.onSkillBarChanged(this.getPlayerUnits());
          this.onTutorialProgress('attack');
        }
        return;
      }

      // STAGE 3: 9-MOUSE SYNCHRONIZED CHARGE -> TIME SUDDENLY SLOWS DOWN!
      if (tt.stage === 'charge') {
        const swarm = this._getTutorialSwarmMice();
        if (!tt.swarmAlertPlayed && tt.timer >= 0.08) {
          tt.swarmAlertPlayed = true;
          this.audio.playResidentAngry();
          swarm.forEach((m, i) => {
            m.actGlow = 1.0;
            if (i % 3 === 0) this.audio.playMouseSqueak(6 + (i % 3));
          });
          const ctr = this._getTutorialSwarmCenter();
          this._spawnFloatText(ctr.x, ctr.y - 68, '💢 鼠群集体冲锋！', '#ff4d6d', 18);
        }
        if (!tt.swarmChargeStarted && tt.timer >= 0.36) {
          tt.swarmChargeStarted = true;
          this.audio.playBattleMove();
          swarm.forEach((m) => {
            m.x = m.chargeDestX;
            m.y = m.chargeDestY;
            this._spawnParticles(m.renderX + 10, m.renderY + 8, 4, ['#94a3b8', '#e2e8f0'], 0.8, 2.2, 3, 0.03);
          });
        }
        // Advance swarm leader dramatically on timeline during charge
        const leader = this.units.find((u) => u.isSwarmLeader && u.alive);
        if (leader) {
          leader.gauge = Math.min(92, 28 + (tt.timer / 1.02) * 64);
        }
        if (tt.timer >= 1.02) {
          tt.stage = 'drag_ult';
          tt.timer = 0;
          tt.slowMo = 0.25;
          this.audio.playSlowMoDrop();
          this.audio.setBulletTime(true);
          this._spawnFloatText(ARENA.midX, ARENA.y + 44, '⏱️ 时间突然放慢！', '#7dd3fc', 22);
          this.onSkillBarChanged(this.getPlayerUnits());
          this.onTutorialProgress('drag_ult');
        }
        return;
      }

      // STAGE 4: DRAMATIC SLOW-MO — 9 MICE CREEPING FORWARD, CAT CROUCHES IN PLACE READY TO LEAP!
      if (tt.stage === 'drag_ult') {
        tt.slowMo = Math.min(1, tt.slowMo + dt * 3.2);
        // Stay grounded in crouching charge pose while aiming; only teleport sky-high on release!
        tt.skyLift = 0;

        // Creeping ultra-slow-motion advance for cinematic tension (clamped safely away from Orange Cat!)
        const swarm = this._getTutorialSwarmMice();
        swarm.forEach((m) => {
          if (m.x > 406) {
            m.x -= 5.5 * dt;
            m.renderX = m.x;
          }
        });
        return;
      }

      // STAGE 5A: SKY-DROP PLUNGE!
      if (tt.stage === 'slam_drop') {
        tt.slowMo = Math.max(0, tt.slowMo - dt * 5);
        tt.slamProgress = Math.min(1, tt.slamProgress + dt / 0.23);
        if (tt.slamProgress >= 1) {
          this._triggerTutorialButtSlamImpact();
        }
        return;
      }

      // STAGE 5B: FINALE — STAGGERED 2..10 HIT!! -> "💥 全部搞定 💥" -> SMUG PAW-LICK "就这？"
      if (tt.stage === 'finale') {
        tt.bannerTime += dt;
        // Fire staggered damage popups & ascending combo ticks!
        for (let i = tt.pendingHits.length - 1; i >= 0; i--) {
          const ph = tt.pendingHits[i];
          ph.delay -= dt;
          if (ph.delay <= 0) {
            tt.pendingHits.splice(i, 1);
            tt.hitCount = Math.max(tt.hitCount, ph.hitNum);
            const isTenth = ph.hitNum >= 10;
            this.audio.playComboHitTick(ph.hitNum);
            this._spawnFloatText(
              ph.x,
              ph.y,
              isTenth ? `💥 -${ph.dmg}!!` : `-${ph.dmg}!`,
              isTenth ? '#ff4d6d' : '#ffd166',
              isTenth ? 22 : 16
            );
            if (isTenth && !tt.stampTenPlayed) {
              tt.stampTenPlayed = true;
              this.shake = Math.max(this.shake, 9);
              this._spawnParticles(ARENA.midX, ARENA.y + 92, 26, ['#ffd166', '#ff2e4c', '#ffffff'], 2.2, 6.2, 4.5, 0.05);
            }
          }
        }

        if (!tt.stampDonePlayed && tt.bannerTime >= 1.12) {
          tt.stampDonePlayed = true;
          this.audio.playBattleResult(true);
        }

        if (!tt.pawLickActive && tt.bannerTime >= 1.62) {
          tt.pawLickActive = true;
          tt.pawLickTime = 0;
          this._setTutorialCatBubble('就这？', 999, true);
          this.audio.playCatPoke();
        }
        if (tt.pawLickActive) {
          tt.pawLickTime += dt;
        }

        if (!tt.graduatedEmitted && tt.bannerTime >= 2.15) {
          tt.graduatedEmitted = true;
          this.phase = 'ended';
          this.onPhaseChanged('ended');
          this.onBattleStateChanged();
          this.onBattleEnded({
            won: true,
            stageNum: 1,
            isTutorial: true,
            residualStaminaBonus: 0,
            cats: this.getPlayerUnits().map((u) => ({
              catId: u.catId,
              name: u.name,
              roleIcon: u.roleIcon,
              vitality: u.vitality,
              tension: u.tension,
              startTension: u.startTension,
              floorTension: u.floorTension,
              isSnapped: u.isSnapped,
              tierInfo: u.tierInfo,
              damageDealt: u.damageDealt,
              alive: u.alive,
            })),
          });
        }
      }
    }

    // --- Live Clockwork Tension Engine (Decay, Floor, Gear Mesh, Gold Gears, Enemy Disruption, Emergency Crank) ---

    _syncUnitTensionStats(u) {
      if (!u) return;
      const factor = u.tension / 100;
      let baseMove = 80;
      if (u.team === 'player') {
        u.atk = Math.max(1, Math.round(u.normAtk * factor));
        u.agi = Math.max(20, Math.round(u.normAgi * factor) + (u.agiRelicBonus || 0));
        const rawMove = Math.round(54 + u.agi * 0.72);
        baseMove = this.hasRelic('windup_boots') ? Math.round(rawMove * 1.25) : rawMove;
      } else {
        u.atk = Math.max(1, Math.round(u.baseAtkRaw * factor));
        u.agi = Math.max(20, Math.round(u.baseAgiRaw * factor));
        baseMove = Math.round(48 + u.agi * 0.64);
      }
      u.baseMoveRadius = baseMove;
      const rugSlowed =
        this.getEffectiveSceneId() === 'living_room' &&
        this._isOnLivingRug(u.x, u.y) &&
        !this._isUnitRidingVacuum(u);
      u.isRugSlowed = rugSlowed;
      u.moveRadius = rugSlowed ? Math.round(baseMove * LIVING_RUG_MOVE_MULT) : baseMove;
    }

    _getTensionColor(tension) {
      if (tension >= 130) return '#ff4d6d';
      if (tension >= 118) return '#c084fc';
      if (tension >= 106) return '#4ade80';
      if (tension >= 98) return '#94a3b8';
      return '#f59e0b';
    }

    _decayPlayerTension(u, rawLoss) {
      if (!u || !u.alive || u.team !== 'player' || rawLoss <= 0) return 0;
      // Spark Ratchet Lock: 1 charge protects an ENTIRE dual-slot turn (Move + Attack) so Move+Attack never double-burns!
      if (this.activePlayerTurnUnit === u && this.turnLockUsed) {
        return 0;
      }
      if (u.lockCharges > 0) {
        u.lockCharges--;
        if (this.activePlayerTurnUnit === u) {
          this.turnLockUsed = true;
        }
        this.onRelicTrigger('spark_ratchet_lock');
        this._spawnFloatText(u.x, u.y - 46, `🔒 锁扣护弦 (剩${u.lockCharges})`, '#ffd166', 12);
        this._spawnParticles(u.x, u.y - 8, 8, ['#ffd166', '#fff3b0'], 1.0, 2.6, 3.5, 0.02);
        return 0;
      }
      const prev = u.tension;
      u.tension = Math.max(u.floorTension, u.tension - rawLoss);
      const actualDrop = prev - u.tension;
      if (actualDrop > 0) {
        this._syncUnitTensionStats(u);
        this._spawnFloatText(u.x + 14, u.y - 42, `⚙️ -${actualDrop}%`, '#cbd5e1', 11);
      }
      return actualDrop;
    }

    _gainPlayerTension(u, amount, cap) {
      if (!u || !u.alive || u.team !== 'player' || amount <= 0) return 0;
      const limit = cap != null ? cap : u.startTension;
      const prev = u.tension;
      u.tension = Math.min(limit, u.tension + amount);
      const gained = u.tension - prev;
      if (gained > 0) {
        this._syncUnitTensionStats(u);
      }
      return gained;
    }

    _loosenEnemySpring(enemy, dropAmount) {
      if (!enemy || !enemy.alive || enemy.team !== 'enemy' || dropAmount <= 0) return 0;
      const prev = enemy.tension;
      enemy.tension = Math.max(enemy.floorTension, enemy.tension - dropAmount);
      const actual = prev - enemy.tension;
      if (actual <= 0) return 0;

      this._syncUnitTensionStats(enemy);
      this.audio.playSpringLoosen();
      this._spawnParticles(enemy.x + 10, enemy.y - 6, 8, ['#cbd5e1', '#94a3b8', '#fde047'], 1.0, 2.8, 3.5, -0.04);

      // Boss Golden Hound roar wind-up disruption when hit hard!
      if (
        enemy.isBoss &&
        enemy.bossRoarEvery > 0 &&
        dropAmount >= 10 &&
        (enemy.actionCount + 1) % enemy.bossRoarEvery === 0
      ) {
        enemy.gauge = Math.max(0, enemy.gauge - 22);
        this._spawnFloatText(enemy.x, enemy.y - 52, `⚙️ 发条打松 -${actual}% · 咆哮延迟!`, '#7dd3fc', 13);
      } else {
        this._spawnFloatText(enemy.x, enemy.y - 46, `⚙️ 发条打松 -${actual}%`, '#cbd5e1', 12);
      }
      return actual;
    }

    // Active Gear Mesh Transfer eligibility (strictly: equalize max AND never exceed receiver's initial startTension!)
    _getMeshTransferInfo(giver, receiver) {
      if (!giver || !receiver || !giver.alive || !receiver.alive) return { valid: false, amount: 0 };
      if (giver === receiver || giver.team !== 'player' || receiver.team !== 'player') return { valid: false, amount: 0 };
      if (this.dist(giver, receiver) > GEAR_MESH_RADIUS + receiver.radius * 0.45) return { valid: false, amount: 0 };

      const maxGive = Math.max(0, giver.tension - giver.floorTension);
      const maxEqualize = Math.floor((giver.tension - receiver.tension) / 2);
      const maxRecvInitial = Math.max(0, receiver.startTension - receiver.tension);
      const amount = Math.min(maxGive, maxEqualize, maxRecvInitial);
      return {
        valid: amount >= 2,
        amount,
        giverAfter: giver.tension - amount,
        recvAfter: receiver.tension + amount,
      };
    }

    _countMeshableAllies(u) {
      let cnt = 0;
      for (const ally of this.units) {
        if (this._getMeshTransferInfo(u, ally).valid) cnt++;
      }
      return cnt;
    }

    _executeGearMeshTransfer(giver, receiver) {
      const info = this._getMeshTransferInfo(giver, receiver);
      if (!info.valid) return false;

      giver.tension -= info.amount;
      receiver.tension += info.amount;
      this._syncUnitTensionStats(giver);
      this._syncUnitTensionStats(receiver);

      giver.actGlow = 1.0;
      receiver.actGlow = 1.0;
      this.audio.playGearMesh();
      this._spawnEffect({
        type: 'gearLink',
        x1: giver.x,
        y1: giver.y,
        x2: receiver.x,
        y2: receiver.y,
        color: '#ffd166',
        life: 0.55,
      });
      this._spawnParticles((giver.x + receiver.x) / 2, (giver.y + receiver.y) / 2, 14, ['#ffd166', '#72efdd', '#ffffff'], 1.2, 3.8, 4, 0.03);
      this._spawnFloatText(giver.x, giver.y - 40, `⚙️ 传弦 -${info.amount}%`, '#fde68a', 13);
      this._spawnFloatText(receiver.x, receiver.y - 44, `⚙️ 接弦 +${info.amount}%!`, '#72efdd', 15);
      this._calmAlleyNoise(6, (giver.x + receiver.x) / 2, (giver.y + receiver.y) / 2);
      return true;
    }

    // --- Midnight Residential Alleyway Scene Mechanics (Noise Meter + Delayed Falling Hazards!) ---

    _isAlleyActive() {
      return this.getEffectiveSceneId() === 'alley' && this.phase === 'fighting';
    }

    isAlleyCutsceneActive() {
      return Boolean(this.alleyState && this.alleyState.cutscene);
    }

    _clearAlleyCutscene() {
      if (this.alleyState) {
        this.alleyState.pendingThrow = null;
        this.alleyState.cutscene = null;
      }
      if (this.audio && typeof this.audio.setCutsceneDuck === 'function') {
        this.audio.setCutsceneDuck(false);
      }
    }

    _addAlleyNoise(amount, x, y, style = 'normal') {
      if (this.isTutorialBattle) return;
      if (!this._isAlleyActive() || amount <= 0) return;
      if (this.isAlleyCutsceneActive()) return;
      const st = this.alleyState;
      const clamped = this.clampToArena(x, y, 22, false);
      st.lastNoiseX = clamped.x;
      st.lastNoiseY = clamped.y;

      const isUlt = style === 'ult';
      const isHeavy = style === 'heavy';
      st.noiseRipples.push({
        x: clamped.x,
        y: clamped.y,
        maxR: isUlt ? 94 : isHeavy ? 68 : 48,
        color: isUlt ? '#ffd166' : isHeavy ? '#fb923c' : '#e2e8f0',
        life: isUlt ? 0.65 : 0.48,
        maxLife: isUlt ? 0.65 : 0.48,
        big: isUlt || isHeavy,
      });

      const prevLit = st.litWindows;
      st.noise = Math.min(100, st.noise + amount);
      const newLit = Math.min(5, Math.floor(st.noise / 20));
      if (newLit > prevLit) {
        for (let i = prevLit; i < Math.min(5, newLit); i++) {
          st.windowFlash[i] = 1.0;
        }
        st.litWindows = newLit;
        this.audio.playWindowLightOn(newLit);
      }

      if (isUlt) {
        this._spawnFloatText(clamped.x, clamped.y - 54, `🔊 巨响 +${amount}!`, '#fde047', 13);
      }

      if (st.noise >= 100) {
        st.noise = 100;
        st.litWindows = 5;
        st.windowFlash[ALLEY_CUTSCENE_WIN_IDX] = 1.0;
        // Brief lead-in so attack hitstop / projectiles / win-check finish cleanly before camera pushes to Window 5!
        if (!st.pendingThrow) {
          st.pendingThrow = { isUlt, delay: 0.22, maxWait: 0.55 };
        } else {
          st.pendingThrow.isUlt = st.pendingThrow.isUlt || isUlt;
        }
      }
    }

    _calmAlleyNoise(amount, x, y) {
      if (!this._isAlleyActive() || amount <= 0) return;
      if (this.isAlleyCutsceneActive()) return;
      const st = this.alleyState;
      if (st.noise <= 0 || st.pendingThrow) return;
      const prev = st.noise;
      st.noise = Math.max(0, st.noise - amount);
      st.litWindows = Math.min(4, Math.floor(st.noise / 20));
      const dropped = Math.round(prev - st.noise);
      if (dropped > 0) {
        this._spawnFloatText(x, y - 52, `🤫 收声 -${dropped}`, '#93c5fd', 11);
      }
    }

    _buildAlleyHazardSpec(rawX, rawY, preferredKind = null) {
      const roll = Math.random();
      const kind = preferredKind || (roll < 0.62 ? 'slipper' : roll < 0.85 ? 'basin' : 'pot');
      const spec =
        kind === 'slipper'
          ? { icon: '🩴', name: '蓝白拖鞋', r: 52, dmg: 28, loosenSpring: 12, stunTurns: 0, speedAgi: 52 }
          : kind === 'basin'
          ? { icon: '🪣', name: '旧塑料盆', r: 60, dmg: 34, loosenSpring: 10, stunTurns: 1, speedAgi: 48 }
          : { icon: '🪴', name: '破花盆', r: 56, dmg: 40, loosenSpring: 14, stunTurns: 1, speedAgi: 46 };
      const pt = this.clampToArena(rawX, rawY, spec.r * 0.65, false);
      return {
        kind,
        icon: spec.icon,
        name: spec.name,
        x: pt.x,
        y: pt.y,
        r: spec.r,
        dmg: spec.dmg,
        loosenSpring: spec.loosenSpring,
        stunTurns: spec.stunTurns,
        speedAgi: spec.speedAgi,
        rotSeed: (Math.random() - 0.5) * 0.8,
      };
    }

    _planAlleyHazards(isUlt = false) {
      const st = this.alleyState;
      const dropCount = isUlt ? 2 : 1;
      const baseX = st.lastNoiseX;
      const baseY = st.lastNoiseY;
      const planned = [];
      for (let i = 0; i < dropCount; i++) {
        let tx = baseX + (Math.random() - 0.5) * 52;
        let ty = baseY + (Math.random() - 0.5) * 44;
        if (i > 0) {
          const ang = Math.random() * Math.PI * 2;
          const dist = 70 + Math.random() * 26;
          tx = baseX + Math.cos(ang) * dist;
          ty = baseY + Math.sin(ang) * dist;
        }
        planned.push(this._buildAlleyHazardSpec(tx, ty, i === 0 ? null : 'slipper'));
      }
      return planned;
    }

    _startAlleyCutscene(isUlt = false) {
      if (!this._isAlleyActive()) return false;
      const alivePlayers = this.units.filter((u) => u.alive && u.team === 'player');
      const aliveEnemies = this.units.filter((u) => u.alive && u.team === 'enemy');
      if (alivePlayers.length === 0 || aliveEnemies.length === 0) return false;

      const st = this.alleyState;
      st.pendingThrow = null;
      st.noise = 100;
      st.litWindows = 5;
      st.windowFlash[ALLEY_CUTSCENE_WIN_IDX] = 1.0;

      const plannedHazards = this._planAlleyHazards(isUlt);
      st.cutscene = {
        elapsed: 0,
        totalDur: ALLEY_CUTSCENE_TOTAL_DUR,
        winIdx: ALLEY_CUTSCENE_WIN_IDX,
        isUlt,
        plannedHazards,
        hazardsSpawned: false,
        sashSfxPlayed: false,
        throw1Played: false,
        throw2Played: false,
        skipping: false,
        skipStartZoom: 1,
        skipStartFx: this.getLogicalWidth() / 2,
        skipStartFy: this.getLogicalHeight() / 2,
        skipStartCinema: 0,
        skipT: 0,
        thrownProps: [],
        steamPuffs: [],
        nextSteamAt: 0.94,
      };

      if (this.audio && typeof this.audio.setCutsceneDuck === 'function') {
        this.audio.setCutsceneDuck(true);
      }
      if (this.audio && typeof this.audio.playCutsceneZoomCue === 'function') {
        this.audio.playCutsceneZoomCue();
      }
      this.onBattleStateChanged();
      return true;
    }

    /**
     * Debug / preview helper: immediately triggers the full-noise Window 5 micro-cutscene!
     */
    triggerAlleyCutscenePreview(isUlt = false) {
      if (!this._isAlleyActive() || this.isAlleyCutsceneActive()) return false;
      this.cancelSkillAim(false);
      if (this.crankMode !== 'idle') this._resetEmergencyCrank(false);
      const st = this.alleyState;
      const living = this.units.filter((u) => u.alive);
      if (living.length > 0) {
        const pick = living[Math.floor(Math.random() * living.length)];
        st.lastNoiseX = pick.x;
        st.lastNoiseY = pick.y;
      }
      this.audio.playWindowLightOn(5);
      return this._startAlleyCutscene(isUlt);
    }

    skipAlleyCutscene() {
      const st = this.alleyState;
      const cs = st && st.cutscene;
      if (!cs || cs.skipping || cs.elapsed < 0.22) return false;
      const cam = this._getAlleyCutsceneCamera(this.getLogicalWidth(), this.getLogicalHeight());
      cs.skipping = true;
      cs.skipStartZoom = cam.zoom;
      cs.skipStartFx = cam.focusX;
      cs.skipStartFy = cam.focusY;
      cs.skipStartCinema = cam.cinemaAmt;
      cs.skipT = 0;
      this._handoffCutsceneHazards(cs);
      return true;
    }

    _handoffCutsceneHazards(cs) {
      if (!cs || cs.hazardsSpawned) return;
      cs.hazardsSpawned = true;
      const st = this.alleyState;
      st.noise = 0;
      st.litWindows = 0;
      st.angryTimer = 1.45;
      st.windowFlash[cs.winIdx] = 0.85;

      const win = ALLEY_WINDOWS[cs.winIdx];
      // Origin of incoming sky-arc is high at the 2nd-floor ledge above Window 5!
      const srcX = ARENA.x + win.x + win.w * 0.5;
      const srcY = ARENA.y - 12;

      cs.plannedHazards.forEach((spec) => {
        st.fallingHazards.push({
          id: this.nextHazardId++,
          ...spec,
          gauge: 0,
          whistlePlayed: false,
          spawnAnim: 0,
        });
        st.incomingArcs.push({
          x1: srcX,
          y1: srcY,
          x2: spec.x,
          y2: spec.y,
          kind: spec.kind,
          life: 0.78,
          maxLife: 0.78,
        });
      });

      if (this.audio && typeof this.audio.playHazardLockOn === 'function') {
        this.audio.playHazardLockOn();
      }
      if (this.audio && typeof this.audio.setCutsceneDuck === 'function') {
        this.audio.setCutsceneDuck(false);
      }

      const first = cs.plannedHazards[0];
      const itemLabel = first ? first.name : '拖鞋';
      this._spawnFloatText(ARENA.x + win.x + win.w * 0.5 - 36, ARENA.y + 56, `💢 2F 吵死了!! 接${itemLabel}!`, '#ff4d6d', 14);
    }

    _spawnCutsceneThrownProp(cs, hazardSpec, idx = 0) {
      const win = ALLEY_WINDOWS[cs.winIdx];
      const wx = ARENA.x + win.x;
      const wy = ARENA.y + ALLEY_2F_WIN_Y_OFFSET;
      // Launch cleanly outward over the 2nd-floor railing & plummet past the 1st floor!
      const dirBias = hazardSpec && hazardSpec.x < wx ? -1 : 0.45;
      cs.thrownProps.push({
        kind: hazardSpec ? hazardSpec.kind : 'slipper',
        x: wx + win.w * (idx === 0 ? 0.36 : 0.62),
        y: wy + win.h * 0.72,
        vx: dirBias * (24 + idx * 14) + (Math.random() - 0.5) * 8,
        vy: 82 + idx * 14,
        rot: (Math.random() - 0.5) * 0.6,
        vrot: (dirBias < 0 ? -1 : 1) * (13 + Math.random() * 4),
        scale: 0.42,
        age: 0,
      });
    }

    _updateAlleyCutscene(dt) {
      const st = this.alleyState;
      const cs = st && st.cutscene;
      if (!cs) return;

      const csDt = Math.min(0.05, dt) * (this.speedMult === 2 ? 1.24 : 1.0);
      this.shake = Math.max(0, this.shake - dt * 26);

      // Keep window flash decaying smoothly during cutscene
      for (let i = 0; i < st.windowFlash.length; i++) {
        if (st.windowFlash[i] > 0) st.windowFlash[i] = Math.max(0, st.windowFlash[i] - dt * 2.8);
      }

      if (cs.skipping) {
        cs.skipT = Math.min(1, cs.skipT + dt / 0.20);
        // Step newly spawned hazard bloom & incoming arc even while skipping out
        this._stepAlleyHandoffVisuals(dt);
        if (cs.skipT >= 1) {
          st.cutscene = null;
          if (this.audio && typeof this.audio.setCutsceneDuck === 'function') {
            this.audio.setCutsceneDuck(false);
          }
          this.onBattleStateChanged();
        }
        return;
      }

      cs.elapsed += csDt;
      const t = cs.elapsed;

      // Beat 2: 2nd-floor window sash slides UP + angry woman's exasperated huff!
      if (!cs.sashSfxPlayed && t >= 0.80) {
        cs.sashSfxPlayed = true;
        this.shake = Math.max(this.shake, 2.5);
        if (this.audio && typeof this.audio.playResidentWindowSlide === 'function') {
          this.audio.playResidentWindowSlide();
        } else {
          this.audio.playResidentAngry();
        }
      }

      // Comical rising pixel steam puffs while she fumes at the 2F window!
      if (t >= 0.96 && t <= 1.32 && t >= cs.nextSteamAt) {
        cs.nextSteamAt = t + 0.085;
        const win = ALLEY_WINDOWS[cs.winIdx];
        cs.steamPuffs.push({
          x: ARENA.x + win.x + win.w * 0.5 + (Math.random() - 0.5) * 14,
          y: ARENA.y + ALLEY_2F_WIN_Y_OFFSET + 13 + (Math.random() - 0.5) * 4,
          vx: (Math.random() - 0.5) * 8,
          vy: -16 - Math.random() * 10,
          r: 2.2 + Math.random() * 1.4,
          life: 0.36,
          maxLife: 0.36,
        });
      }

      // Beat 3: She whips her arm downward and hurls the 1st item out of the 2nd-floor window!
      if (!cs.throw1Played && t >= 1.28) {
        cs.throw1Played = true;
        this.shake = Math.max(this.shake, 4.4);
        const firstSpec = cs.plannedHazards[0];
        this._spawnCutsceneThrownProp(cs, firstSpec, 0);
        if (this.audio && typeof this.audio.playResidentThrow === 'function') {
          this.audio.playResidentThrow(firstSpec ? firstSpec.kind : 'slipper');
        }
      }

      // Optional 2nd rapid toss when triggered by an Ultimate!
      if (!cs.throw2Played && cs.plannedHazards.length > 1 && t >= 1.42) {
        cs.throw2Played = true;
        this.shake = Math.max(this.shake, 3.2);
        const secondSpec = cs.plannedHazards[1];
        this._spawnCutsceneThrownProp(cs, secondSpec, 1);
        if (this.audio && typeof this.audio.playResidentThrow === 'function') {
          this.audio.playResidentThrow(secondSpec ? secondSpec.kind : 'slipper');
        }
      }

      // Beat 4: Seamless handoff — spawn battlefield falling hazards + 2F sky arcs right as camera pulls back!
      if (!cs.hazardsSpawned && t >= 1.78) {
        this._handoffCutsceneHazards(cs);
      }

      // Step close-up thrown props plummeting from 2nd floor past 1st floor toward the alley!
      for (let i = cs.thrownProps.length - 1; i >= 0; i--) {
        const p = cs.thrownProps[i];
        p.age += csDt;
        p.x += p.vx * csDt;
        p.y += p.vy * csDt;
        p.vy += 520 * csDt;
        p.rot += p.vrot * csDt;
        p.scale = Math.min(0.95, p.scale + csDt * 1.10);
      }

      for (let i = cs.steamPuffs.length - 1; i >= 0; i--) {
        const sp = cs.steamPuffs[i];
        sp.life -= csDt;
        sp.x += sp.vx * csDt;
        sp.y += sp.vy * csDt;
        if (sp.life <= 0) cs.steamPuffs.splice(i, 1);
      }

      if (cs.hazardsSpawned) {
        this._stepAlleyHandoffVisuals(dt);
      }

      if (t >= cs.totalDur) {
        st.cutscene = null;
        if (this.audio && typeof this.audio.setCutsceneDuck === 'function') {
          this.audio.setCutsceneDuck(false);
        }
        this.onBattleStateChanged();
      }
    }

    _stepAlleyHandoffVisuals(dt) {
      const st = this.alleyState;
      st.fallingHazards.forEach((h) => {
        if (h.spawnAnim !== undefined && h.spawnAnim < 1) {
          h.spawnAnim = Math.min(1, h.spawnAnim + dt * 3.1);
        }
      });
      for (let i = st.incomingArcs.length - 1; i >= 0; i--) {
        st.incomingArcs[i].life -= dt;
        if (st.incomingArcs[i].life <= 0) st.incomingArcs.splice(i, 1);
      }
    }

    _getAlleyCutsceneCamera(logicalW, logicalH) {
      const baseX = logicalW / 2;
      const baseY = logicalH / 2;
      const cs = this.alleyState && this.alleyState.cutscene;
      if (!cs) {
        return { active: false, zoom: 1, focusX: baseX, focusY: baseY, cinemaAmt: 0, letterboxH: 0 };
      }

      if (cs.skipping) {
        const p = _easeOutCubic(cs.skipT);
        const zoom = cs.skipStartZoom + (1 - cs.skipStartZoom) * p;
        const focusX = cs.skipStartFx + (baseX - cs.skipStartFx) * p;
        const focusY = cs.skipStartFy + (baseY - cs.skipStartFy) * p;
        const cinemaAmt = cs.skipStartCinema * (1 - p);
        return { active: true, zoom, focusX, focusY, cinemaAmt, letterboxH: Math.round(38 * cinemaAmt) };
      }

      const win = ALLEY_WINDOWS[cs.winIdx];
      // Focus on the 2ND FLOOR window above Window 5 (showing 2F cornice & 1F top edge below for true 2-story height!)
      const targetX = ARENA.x + win.x + win.w * 0.5 - 12;
      const targetY = ARENA.y + ALLEY_2F_WIN_Y_OFFSET + win.h * 0.5 + 14; // ~73
      const t = cs.elapsed;

      let zoom = 1;
      let focusX = baseX;
      let focusY = baseY;
      let cinemaAmt = 0;

      if (t < 0.04) {
        const p = _clamp01(t / 0.04);
        cinemaAmt = p * 0.14;
      } else if (t < 0.62) {
        // Phase 1: Pan UPWARD past the 1F windows & 2F cornice straight to the glowing 2nd-floor window!
        const p = _easeInOutCubic((t - 0.04) / 0.58);
        zoom = 1 + (2.70 - 1) * p;
        focusX = baseX + (targetX - baseX) * p;
        focusY = baseY + (targetY - baseY) * p;
        cinemaAmt = 0.14 + 0.86 * p;
      } else if (t < 1.22) {
        // Phase 2: Gradual dramatic zoom-in ("逐渐放大") onto the 2nd-floor window as she appears & pushes sash up!
        const p = _clamp01((t - 0.62) / 0.60);
        const ep = _easeOutCubic(p);
        zoom = 2.70 + (3.12 - 2.70) * ep;
        focusX = targetX + 7 * ep;
        focusY = targetY - 8 * ep;
        cinemaAmt = 1;
      } else if (t < 1.72) {
        // Phase 3: Wind-up punch, then track DOWNWARD as the thrown item drops from 2F past 1F into the alley!
        if (t < 1.29) {
          const p = _easeOutCubic((t - 1.22) / 0.07);
          zoom = 3.12 + 0.10 * p;
          focusX = targetX + 7;
          focusY = targetY - 8 - 2.5 * p;
        } else {
          const p = _easeInOutCubic((t - 1.29) / 0.43);
          zoom = 3.22 - 0.68 * p;
          focusX = targetX + 7 - 12 * p;
          focusY = targetY - 10.5 + 74 * p; // tracks down past 2F cornice & 1F windows!
        }
        cinemaAmt = 1;
      } else {
        // Phase 4: Smooth ease back out to full battlefield to reveal blooming high-altitude danger zones!
        const p = _easeInOutCubic((t - 1.72) / (cs.totalDur - 1.72));
        const endX = targetX - 5;
        const endY = targetY + 63.5;
        zoom = 2.54 + (1 - 2.54) * p;
        focusX = endX + (baseX - endX) * p;
        focusY = endY + (baseY - endY) * p;
        cinemaAmt = 1 - p;
      }

      return {
        active: true,
        zoom,
        focusX,
        focusY,
        cinemaAmt,
        letterboxH: Math.round(38 * cinemaAmt),
      };
    }

    _triggerAlleyResidentThrow(isUlt = false) {
      this._startAlleyCutscene(isUlt);
    }

    _spawnAlleyFallingHazard(rawX, rawY, preferredKind = null) {
      const spec = this._buildAlleyHazardSpec(rawX, rawY, preferredKind);
      this.alleyState.fallingHazards.push({
        id: this.nextHazardId++,
        ...spec,
        gauge: 0,
        whistlePlayed: false,
        spawnAnim: 0,
      });
    }

    _impactAlleyHazard(h) {
      this.audio.playSlipperImpact(h.kind);
      this.hitstop = Math.max(this.hitstop, 0.055);
      this.shake = Math.max(this.shake, h.kind === 'slipper' ? 7 : 10);

      this._spawnEffect({
        type: 'ring',
        x: h.x,
        y: h.y,
        maxR: h.r + 12,
        color: h.kind === 'slipper' ? '#60a5fa' : '#fb923c',
        life: 0.34,
      });
      this._spawnEffect({
        type: 'circleFlash',
        x: h.x,
        y: h.y,
        r: h.r,
        color: '#ef4444',
        life: 0.30,
      });
      const debrisCols =
        h.kind === 'slipper'
          ? ['#ffffff', '#38bdf8', '#fde047']
          : h.kind === 'basin'
          ? ['#f87171', '#fca5a5', '#ffffff']
          : ['#ea580c', '#4ade80', '#92400e', '#fde047'];
      this._spawnParticles(h.x, h.y, 18, debrisCols, 1.8, 5.2, 4.5, 0.12);

      // Spawn a bouncing landed prop that hops & fades out on the alley floor
      this.alleyState.landedDebris.push({
        kind: h.kind,
        x: h.x,
        y: h.y,
        vx: (Math.random() - 0.5) * 46,
        vy: -14 - Math.random() * 14,
        rot: (Math.random() - 0.5) * 1.4,
        vrot: (Math.random() - 0.5) * 5,
        life: 1.15,
        maxLife: 1.15,
      });

      // Friendly-fire AoE impact: hits BOTH players and enemies inside the drop zone!
      let hitCount = 0;
      this.units.forEach((u) => {
        if (!u.alive) return;
        if (this.dist(u, h) <= h.r + u.radius * 0.65) {
          hitCount++;
          const killed = this._applyDamage(null, u, h.dmg, '#fb923c', true);
          if (!killed && u.alive) {
            if (u.team === 'enemy') {
              this._loosenEnemySpring(u, h.loosenSpring);
            } else {
              this._decayPlayerTension(u, h.loosenSpring);
            }
            if (h.stunTurns > 0) {
              u.stunTurns = Math.max(u.stunTurns, h.stunTurns);
              this._spawnFloatText(u.x, u.y - 54, `${h.icon} 砸晕!`, '#fde047', 14);
            } else {
              this._spawnFloatText(u.x, u.y - 50, `${h.icon} 拍脸!`, '#fb923c', 13);
            }
          }
        }
      });

      if (hitCount === 0) {
        this._spawnFloatText(h.x, h.y - 20, `${h.icon} 躲开了!`, '#7dd3fc', 14);
      }

      this._checkWinLoss();
      this.onSkillBarChanged(this.getPlayerUnits());
    }

    _stepAlleyTimeline(dt, speed) {
      if (!this._isAlleyActive()) return;
      const hazards = this.alleyState.fallingHazards;
      for (let i = hazards.length - 1; i >= 0; i--) {
        const h = hazards[i];
        h.gauge += h.speedAgi * BASE_FILL_RATE * dt * speed;
        if (h.gauge >= 80 && !h.whistlePlayed) {
          h.whistlePlayed = true;
          this.audio.playSlipperWhistle();
        }
        if (h.gauge >= GAUGE_MAX) {
          hazards.splice(i, 1);
          if (this.hoverHazardId === h.id) this.hoverHazardId = null;
          this._impactAlleyHazard(h);
          if (this.phase !== 'fighting') return;
        }
      }
    }

    _updateAlleyVisuals(simDt) {
      if (this.getEffectiveSceneId() !== 'alley') return;
      const st = this.alleyState;
      if (st.angryTimer > 0) {
        st.angryTimer = Math.max(0, st.angryTimer - simDt);
      }
      for (let i = 0; i < st.windowFlash.length; i++) {
        if (st.windowFlash[i] > 0) st.windowFlash[i] = Math.max(0, st.windowFlash[i] - simDt * 3.2);
      }
      for (let i = st.noiseRipples.length - 1; i >= 0; i--) {
        st.noiseRipples[i].life -= simDt;
        if (st.noiseRipples[i].life <= 0) st.noiseRipples.splice(i, 1);
      }
      for (let i = st.landedDebris.length - 1; i >= 0; i--) {
        const d = st.landedDebris[i];
        d.life -= simDt;
        d.x += d.vx * simDt;
        d.y += d.vy * simDt;
        d.vy += 45 * simDt;
        if (d.vy > 12) d.vy *= -0.35;
        d.vx *= Math.pow(0.08, simDt);
        d.rot += d.vrot * simDt;
        d.vrot *= Math.pow(0.15, simDt);
        if (d.life <= 0) st.landedDebris.splice(i, 1);
      }
      this._stepAlleyHandoffVisuals(simDt);
    }

    _getTimelineHazardAt(px, py) {
      if (!this._isAlleyActive()) return null;
      const midY = RAIL_Y + RAIL_H / 2;
      if (Math.abs(py - midY) > 16) return null;
      for (const h of this.alleyState.fallingHazards) {
        const tx = RAIL_X + Math.max(0, Math.min(1, h.gauge / GAUGE_MAX)) * RAIL_W;
        if (Math.abs(px - tx) <= 15) return h;
      }
      return null;
    }

    // --- Living Room Rug (-20% Plush Move Drag + Scheme-4 Fiber Parting) & Patrol Robot Vacuum! ---

    _isLivingActive() {
      return this.getEffectiveSceneId() === 'living_room' && this.phase === 'fighting';
    }

    _isOnLivingRug(x, y) {
      const ly = y - ARENA.y;
      const lx = x - ARENA.x;
      if (ly < LIVING_RUG.topY || ly > LIVING_RUG.botY) return false;
      const ratio = (ly - LIVING_RUG.topY) / Math.max(1, LIVING_RUG.botY - LIVING_RUG.topY);
      const minLx = LIVING_RUG.topLeftX + (LIVING_RUG.botLeftX - LIVING_RUG.topLeftX) * ratio;
      const maxLx = LIVING_RUG.topRightX + (LIVING_RUG.botRightX - LIVING_RUG.topRightX) * ratio;
      return lx >= minLx && lx <= maxLx;
    }

    _isUnitRidingVacuum(u) {
      return Boolean(
        u &&
          this.getEffectiveSceneId() === 'living_room' &&
          this.livingState &&
          this.livingState.vacuum &&
          this.livingState.vacuum.rider === u
      );
    }

    _isLivingVacuumBusy() {
      if (!this._isLivingActive() || !this.livingState) return false;
      const st = this.livingState.vacuum.state;
      return st === 'sweeping' || st === 'undocking';
    }

    _undockLivingVacuum() {
      if (!this.livingState) return;
      const vac = this.livingState.vacuum;
      const dockX = ARENA.x + LIVING_DOCK.x;
      const dockY = ARENA.y + LIVING_DOCK.y + 8;
      vac.x = dockX;
      vac.y = dockY;
      vac.startX = dockX;
      vac.startY = dockY;
      vac.targetX = ARENA.x + 215;
      vac.targetY = ARENA.y + 226;
      vac.angle = Math.atan2(vac.targetY - vac.startY, vac.targetX - vac.startX);
      vac.state = 'undocking';
      vac.sweepT = 0;
      vac.sweepDur = 0.50;
      vac.gauge = 22;
      vac.rider = null;
      vac.hitUnitIds = new Set();
      this._planNextVacuumTarget(vac.targetX, vac.targetY);
      if (this.audio && typeof this.audio.playVacuumStart === 'function') {
        this.audio.playVacuumStart();
      }
    }

    _planNextVacuumTarget(fromX = null, fromY = null) {
      if (!this.livingState) return;
      const vac = this.livingState.vacuum;
      const fx = fromX !== null ? fromX : vac.x;
      const fy = fromY !== null ? fromY : vac.y;
      const minX = ARENA.x + 92;
      const maxX = ARENA.x + ARENA.w - 92;
      const minY = ARENA.y + LIVING_RUG.topY + 24;
      const maxY = ARENA.y + LIVING_RUG.botY - 24;

      // Priority 1: Gently steer toward a dropped Golden Gear on the rug if within reach!
      if (this.goldGears.length > 0) {
        let bestGear = null;
        let bestD = Infinity;
        this.goldGears.forEach((g) => {
          const d = Math.hypot(g.x - fx, g.y - fy);
          if (d >= 55 && d <= 310 && d < bestD) {
            bestD = d;
            bestGear = g;
          }
        });
        if (bestGear) {
          // Overshoot slightly past the gear so the vacuum cleanly sweeps through it!
          const dx = bestGear.x - fx;
          const dy = bestGear.y - fy;
          const len = Math.max(1, Math.hypot(dx, dy));
          const sweepLen = Math.min(285, Math.max(185, len + 55));
          vac.nextX = Math.max(minX, Math.min(maxX, fx + (dx / len) * sweepLen));
          vac.nextY = Math.max(minY, Math.min(maxY, fy + (dy / len) * sweepLen));
          return;
        }
      }

      // Priority 2: Classic zig-zag cross-rug patrol (sweeps across opposite horizontal side & weaves vertically!)
      const goRight = fx < ARENA.midX;
      const stepX = 215 + Math.random() * 95;
      let nx = goRight ? fx + stepX : fx - stepX;
      if (nx > maxX) nx = maxX - 18 - Math.random() * 42;
      if (nx < minX) nx = minX + 18 + Math.random() * 42;

      const midRugY = (minY + maxY) * 0.5;
      const goDown = fy < midRugY;
      let ny = goDown ? midRugY + 14 + Math.random() * 34 : midRugY - 14 - Math.random() * 34;
      ny = Math.max(minY, Math.min(maxY, ny));

      vac.nextX = Math.round(nx);
      vac.nextY = Math.round(ny);
    }

    _canUnitBoardVacuum(u) {
      if (!this._isLivingActive() || !u || !u.alive || u.team !== 'player') return false;
      const vac = this.livingState.vacuum;
      if (vac.state !== 'idle' || vac.rider) return false;
      return Math.hypot(vac.x - u.x, vac.y - u.y) <= u.moveRadius + vac.radius + 14;
    }

    _boardLivingVacuum(u) {
      if (!this._canUnitBoardVacuum(u)) return false;
      const vac = this.livingState.vacuum;
      const startX = u.x;
      const startY = u.y;
      vac.rider = u;
      u.x = vac.x;
      u.y = vac.y;
      this._syncUnitTensionStats(u);
      if (this.audio && typeof this.audio.playVacuumBoard === 'function') {
        this.audio.playVacuumBoard();
      } else {
        this.audio.playBattleMove();
      }
      this._spawnEffect({ type: 'dashLine', x1: startX, y1: startY, x2: vac.x, y2: vac.y, color: '#38bdf8', life: 0.28 });
      this._spawnEffect({ type: 'ring', x: vac.x, y: vac.y, maxR: 38, color: '#4ade80', life: 0.30 });
      this._spawnParticles(vac.x, vac.y, 12, ['#4ade80', '#7dd3fc', '#fef08a'], 1.2, 3.4, 3.5, 0.04);
      this._spawnFloatText(vac.x, vac.y - 44, '🤖 上车搭便车!', '#4ade80', 14);
      this._collectGoldGearsAlongPath(u, startX, startY, vac.x, vac.y);
      this.turnMoveLeft = 0;
      this.turnDidMove = true;
      return true;
    }

    _dismountLivingVacuum(u) {
      if (!this.livingState || !this.livingState.vacuum) return;
      if (this.livingState.vacuum.rider === u) {
        this.livingState.vacuum.rider = null;
      }
    }

    _stepLivingTimeline(dt, speed) {
      if (!this._isLivingActive() || !this.livingState) return;
      const vac = this.livingState.vacuum;
      if (vac.rider && !vac.rider.alive) vac.rider = null;
      if (vac.state !== 'idle') return;

      const turboMult = vac.turboCharges > 0 ? 1.24 : 1.0;
      vac.gauge += vac.speedAgi * turboMult * BASE_FILL_RATE * dt * speed;
      if (vac.gauge >= GAUGE_MAX) {
        vac.gauge = 0;
        vac.startX = vac.x;
        vac.startY = vac.y;
        vac.targetX = vac.nextX;
        vac.targetY = vac.nextY;
        vac.angle = Math.atan2(vac.targetY - vac.startY, vac.targetX - vac.startX);
        vac.state = 'sweeping';
        vac.sweepT = 0;
        vac.sweepWasTurbo = vac.turboCharges > 0;
        vac.sweepDur = vac.sweepWasTurbo ? 0.44 : 0.56;
        vac.hitUnitIds = new Set();
        vac.trailAccum = 0;
        if (this.audio && typeof this.audio.playVacuumSweep === 'function') {
          this.audio.playVacuumSweep(vac.sweepWasTurbo);
        }
      }
    }

    _disturbLivingRug(x, y, dx, dy, speed, isVac = false) {
      if (this.getEffectiveSceneId() !== 'living_room' || !this.livingState) return;
      const st = this.livingState;
      if (!this._isOnLivingRug(x, y + 6)) return;
      const stepDist = Math.hypot(dx, dy);
      if (stepDist < 0.25) return;

      const mvNormX = dx / stepDist;
      const mvNormY = dy / stepDist;
      const interactR = isVac ? 40 : 34;
      const ay = y + 11;

      // 1. Push tall Scheme-D plush tufts outward LEFT & RIGHT into a dramatic parted channel!
      for (let i = 0; i < st.rugTufts.length; i++) {
        const tf = st.rugTufts[i];
        const rx = tf.x - x;
        const ry = tf.y - ay;
        const d = Math.hypot(rx, ry * 1.32);
        if (d < interactR) {
          const closeness = 1 - d / interactR;
          let pushSign;
          if (Math.abs(rx) > 2.5) {
            pushSign = rx >= 0 ? 1 : -1;
          } else {
            const cross = mvNormX * ry - mvNormY * rx;
            pushSign = cross >= 0 ? 1 : -1;
          }
          const maxBend = isVac ? 1.34 : 1.24;
          const targetBend = pushSign * maxBend * (0.52 + 0.48 * closeness);
          tf.angVel += (targetBend - tf.angle) * (0.34 + Math.min(0.48, speed * 0.0016));
          if (speed > 38) {
            tf.angVel += pushSign * closeness * 0.22;
          }
          tf.flatten = Math.min(isVac ? 0.84 : 0.46, tf.flatten + (isVac ? 0.48 : 0.20) * closeness);
        }
      }

      // 2. Drop deep shadowed parted-pile canyon trench OR flat combed Robot Vacuum highway!
      const ang = Math.atan2(dy, dx);
      if (st.rugTrails.length < 180) {
        st.rugTrails.push({
          x,
          y: ay,
          angle: ang,
          r: isVac ? 25 : 17,
          isVac,
          life: isVac ? 4.8 : 3.8,
          maxLife: isVac ? 4.8 : 3.8,
        });
      }

      // 3. Kick up tiny floating plush fluff specks when wading/dashing through tall shag!
      if (!isVac && speed > 28 && Math.random() < 0.36) {
        if (st.rugFluffs.length < 40 && Math.random() < 0.6) {
          st.rugFluffs.push({
            x: x + (Math.random() - 0.5) * 18,
            y: ay + (Math.random() - 0.5) * 6,
            vx: -mvNormX * 16 + (Math.random() - 0.5) * 26,
            vy: -16 - Math.random() * 18,
            size: 2.2 + Math.random() * 1.4,
            life: 0.72,
            maxLife: 0.72,
          });
        }
      }
    }

    _updateLivingRoom(dt, simDt) {
      if (this.getEffectiveSceneId() !== 'living_room' || !this.livingState) return;
      const st = this.livingState;
      const vac = st.vacuum;
      if (vac.rider && !vac.rider.alive) vac.rider = null;

      // Spin Robot Vacuum side sweeper brushes continuously during fight
      vac.brushSpin += simDt * (vac.state === 'sweeping' ? 16 : vac.state === 'docked' ? 0 : 4.2);
      vac.bumpGlow = Math.max(0, (vac.bumpGlow || 0) - dt * 3.5);

      // Step Robot Vacuum undocking / cross-rug sweeping!
      if (this.phase === 'fighting' && (vac.state === 'undocking' || vac.state === 'sweeping') && !this.bulletTimeActive && !this._isUltAnimActive() && this.crankMode === 'idle') {
        const speed = this.speedMult;
        const prevX = vac.x;
        const prevY = vac.y;
        vac.sweepT = Math.min(1, vac.sweepT + (dt * speed) / Math.max(0.15, vac.sweepDur));
        const ease = _easeInOutCubic(vac.sweepT);
        vac.x = vac.startX + (vac.targetX - vac.startX) * ease;
        vac.y = vac.startY + (vac.targetY - vac.startY) * ease;

        const mdx = vac.x - prevX;
        const mdy = vac.y - prevY;
        const mDist = Math.hypot(mdx, mdy);
        const mSpd = mDist / Math.max(0.001, dt);

        // Carry riding cat effortlessly across the rug (0 tension loss!)
        if (vac.rider && vac.rider.alive) {
          vac.rider.x = vac.x;
          vac.rider.y = vac.y;
          vac.rider.renderX = vac.x;
          vac.rider.renderY = vac.y;
        }

        // Brush crisp wide combed vacuum stripe & part plush rug tufts!
        vac.trailAccum += mDist;
        if (vac.trailAccum >= 7) {
          vac.trailAccum = 0;
          this._disturbLivingRug(vac.x, vac.y, mdx, mdy, mSpd, true);
        }

        if (vac.state === 'sweeping') {
          // 1) Sweep or scoop dropped Golden Gears along the path!
          for (let i = this.goldGears.length - 1; i >= 0; i--) {
            const g = this.goldGears[i];
            if (Math.hypot(g.x - vac.x, g.y - vac.y) <= vac.radius + 18) {
              if (vac.rider && vac.rider.alive) {
                // Riding cat grabs the Golden Gear right off the intake!
                this._collectGoldGearsAlongPath(vac.rider, prevX, prevY, vac.x, vac.y);
              } else {
                // Empty vacuum sucks up the Golden Gear & gains Turbo Boost!
                this.goldGears.splice(i, 1);
                vac.turboCharges = Math.min(2, vac.turboCharges + 1);
                vac.gearsEaten++;
                vac.bumpGlow = 1.0;
                if (this.audio && typeof this.audio.playVacuumSuck === 'function') {
                  this.audio.playVacuumSuck();
                }
                this._spawnParticles(g.x, g.y, 14, ['#38bdf8', '#ffd166', '#ffffff'], 1.4, 4.0, 3.5, 0.03);
                this._spawnFloatText(vac.x, vac.y - 38, '🌪️ 吸走金齿轮! 涡轮+1', '#38bdf8', 13);
              }
            }
          }

          // 2) Lateral Ramming & Sideways Knockback for any unmounted unit in the sweep lane!
          const dirLen = Math.max(1, Math.hypot(vac.targetX - vac.startX, vac.targetY - vac.startY));
          const dirX = (vac.targetX - vac.startX) / dirLen;
          const dirY = (vac.targetY - vac.startY) / dirLen;

          this.units.forEach((u) => {
            if (!u.alive || u === vac.rider || vac.hitUnitIds.has(u.id)) return;
            if (Math.hypot(u.x - vac.x, u.y - vac.y) <= vac.radius + u.radius * 0.72) {
              vac.hitUnitIds.add(u.id);
              vac.bumpGlow = 1.0;

              // Determine left vs right offset from Vacuum centerline -> force lateral sideways knockback!
              const cross = dirX * (u.y - vac.y) - dirY * (u.x - vac.x);
              const side = cross >= 0 ? 1 : -1;
              const perpX = -dirY * side;
              const perpY = dirX * side;
              const rawKbX = u.x + perpX * 62 + dirX * 18;
              const rawKbY = u.y + perpY * 62 + dirY * 18;
              const landed = this.resolveFreeformSpot(rawKbX, rawKbY, u.radius, u, false);

              const fromX = u.x;
              const fromY = u.y;
              u.x = landed.x;
              u.y = landed.y;
              this._syncUnitTensionStats(u);

              const hasRider = Boolean(vac.rider && vac.rider.alive);
              const isTurbo = vac.turboCharges > 0;
              const ramDmg = 22 + (hasRider ? 12 : 0) + (isTurbo ? 10 : 0);
              const killed = this._applyDamage(hasRider ? vac.rider : null, u, ramDmg, isTurbo ? '#fb923c' : '#38bdf8', hasRider || isTurbo);
              if (!killed && u.alive && (hasRider || isTurbo)) {
                if (u.team === 'enemy') {
                  this._loosenEnemySpring(u, 10);
                } else {
                  this._decayPlayerTension(u, 8);
                }
              }

              if (this.audio && typeof this.audio.playVacuumBump === 'function') {
                this.audio.playVacuumBump(hasRider || isTurbo);
              }
              this.hitstop = Math.max(this.hitstop, 0.045);
              this.shake = Math.max(this.shake, hasRider || isTurbo ? 7.5 : 5.0);
              this._spawnEffect({ type: 'dashLine', x1: fromX, y1: fromY, x2: landed.x, y2: landed.y, color: '#38bdf8', life: 0.28 });
              this._spawnEffect({ type: 'ring', x: vac.x, y: vac.y, maxR: 46, color: isTurbo ? '#fb923c' : '#38bdf8', life: 0.28 });
              this._spawnParticles(landed.x, landed.y + 8, 12, ['#88b4c4', '#7dd3fc', '#fef08a'], 1.4, 4.2, 3.5, 0.08);
              this._spawnFloatText(
                landed.x,
                landed.y - 42,
                hasRider ? '🤖+🐾 骑车撞飞!' : isTurbo ? '🔥 涡轮撞飞!' : '💥 扫地机撞飞!',
                isTurbo ? '#fb923c' : '#7dd3fc',
                14
              );
              this._checkWinLoss();
              this.onSkillBarChanged(this.getPlayerUnits());
            }
          });
        }

        if (vac.sweepT >= 1) {
          const wasTurboSweep = vac.state === 'sweeping' && vac.sweepWasTurbo;
          vac.state = 'idle';
          vac.sweepWasTurbo = false;
          if (wasTurboSweep && vac.turboCharges > 0) {
            vac.turboCharges--;
          }
          this._planNextVacuumTarget(vac.x, vac.y);
          if (vac.rider && vac.rider.alive) {
            this._syncUnitTensionStats(vac.rider);
          }
        }
      }

      // Subtle standing-nest footprint: units resting on the deep shag gently part the tufts right around their paws!
      const standingBodies = [];
      for (let i = 0; i < this.units.length; i++) {
        const u = this.units[i];
        if (!u.alive || u === vac.rider || !this._isOnLivingRug(u.renderX, u.renderY + 11)) continue;
        standingBodies.push({ x: u.renderX, y: u.renderY + 11, r: 22, isVac: false });
      }
      if (vac.state !== 'docked' && this._isOnLivingRug(vac.x, vac.y + 8)) {
        standingBodies.push({ x: vac.x, y: vac.y + 8, r: 29, isVac: true });
      }

      // Step harmonic spring recovery + standing nest displacement for all Scheme-D deep-pile tufts!
      const stiffness = 24;
      const damping = 3.8;
      for (let i = 0; i < st.rugTufts.length; i++) {
        const tf = st.rugTufts[i];
        let pushed = false;
        for (let b = 0; b < standingBodies.length; b++) {
          const sb = standingBodies[b];
          const rx = tf.x - sb.x;
          const ry = tf.y - sb.y;
          const d = Math.hypot(rx, ry * 1.35);
          if (d < sb.r) {
            pushed = true;
            const closeness = 1 - d / sb.r;
            const pushSign = rx >= 0 ? 1 : -1;
            const targetAng = pushSign * (sb.isVac ? 1.28 : 0.92) * (0.45 + 0.55 * closeness);
            tf.angVel += (targetAng - tf.angle) * 14 * simDt;
            tf.flatten = Math.min(sb.isVac ? 0.84 : 0.34, tf.flatten + (sb.isVac ? 8 : 3.2) * closeness * simDt);
          }
        }
        if (!pushed) {
          const diff = tf.angle - tf.restAngle;
          if (Math.abs(diff) > 0.002 || Math.abs(tf.angVel) > 0.002) {
            const acc = -stiffness * diff - damping * tf.angVel;
            tf.angVel += acc * simDt;
          } else {
            tf.angle = tf.restAngle;
            tf.angVel = 0;
          }
          if (tf.flatten > 0) {
            tf.flatten = Math.max(0, tf.flatten - simDt * 0.36);
          }
        }
        tf.angle += tf.angVel * simDt;
        if (tf.angle > 1.38) { tf.angle = 1.38; tf.angVel *= -0.32; }
        if (tf.angle < -1.38) { tf.angle = -1.38; tf.angVel *= -0.32; }
      }

      for (let i = st.rugTrails.length - 1; i >= 0; i--) {
        st.rugTrails[i].life -= simDt;
        if (st.rugTrails[i].life <= 0) st.rugTrails.splice(i, 1);
      }
      for (let i = st.rugPaws.length - 1; i >= 0; i--) {
        st.rugPaws[i].life -= simDt;
        if (st.rugPaws[i].life <= 0) st.rugPaws.splice(i, 1);
      }
      for (let i = st.rugFluffs.length - 1; i >= 0; i--) {
        const f = st.rugFluffs[i];
        f.life -= simDt;
        f.x += f.vx * simDt;
        f.y += f.vy * simDt;
        f.vy += 32 * simDt;
        if (f.life <= 0) st.rugFluffs.splice(i, 1);
      }
    }

    _isTimelineVacuumHovered(px, py) {
      if (!this._isLivingActive() || !this.livingState) return false;
      const vac = this.livingState.vacuum;
      const midY = RAIL_Y + RAIL_H / 2;
      if (Math.abs(py - midY) <= 16) {
        const tx = RAIL_X + Math.max(0, Math.min(1, vac.gauge / GAUGE_MAX)) * RAIL_W;
        if (Math.abs(px - tx) <= 16) return true;
      }
      if (Math.hypot(px - vac.x, py - vac.y) <= vac.radius + 8) return true;
      return false;
    }

    /**
     * Debug quick preview: jump directly into Living Room Rug fighting + drop a Golden Gear on the rug!
     */
    setupLivingRoomDemoGear() {
      if (!this._isLivingActive()) return;
      if (this.goldGears.length === 0) {
        this._spawnGoldGear(ARENA.midX, ARENA.y + 235, 1);
      }
    }

    // Tabletop Golden Gears dropped when enemies lose shields or are KO'd!
    _spawnGoldGear(ox, oy, count = 1) {
      for (let i = 0; i < count; i++) {
        const ang = Math.PI * 0.72 + Math.random() * Math.PI * 0.6 + i * 1.1; // gently biased toward player side
        const dist = 36 + Math.random() * 34;
        const rawX = ox + Math.cos(ang) * dist;
        const rawY = oy + Math.sin(ang) * dist;
        const pt = this.clampToArena(rawX, rawY, 18, false);
        this.goldGears.push({
          id: this.nextGearId++,
          startX: ox,
          startY: oy,
          x: pt.x,
          y: pt.y,
          animT: 0,
          value: 15,
          spin: Math.random() * Math.PI * 2,
        });
      }
    }

    _pointToSegDist(px, py, x1, y1, x2, y2) {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const lenSq = dx * dx + dy * dy;
      if (lenSq < 0.001) return Math.hypot(px - x1, py - y1);
      const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
      return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
    }

    _collectGoldGearsAlongPath(u, x1, y1, x2, y2) {
      if (!u || !u.alive || u.team !== 'player' || this.goldGears.length === 0) return 0;
      let picked = 0;
      for (let i = this.goldGears.length - 1; i >= 0; i--) {
        const g = this.goldGears[i];
        if (this._pointToSegDist(g.x, g.y, x1, y1, x2, y2) <= u.radius + 18) {
          this.goldGears.splice(i, 1);
          picked++;
          const gained = this._gainPlayerTension(u, g.value, u.startTension);
          this.audio.playGearPickup();
          this._spawnParticles(g.x, g.y, 14, ['#ffd166', '#fff3b0', '#f59e0b'], 1.4, 4.2, 4, 0.04);
          if (gained > 0) {
            this._spawnFloatText(u.x, u.y - 46, `⚙️ 金齿轮 +${gained}%!`, '#ffd166', 15);
          } else if (u.skillTier >= 1 && u.energy < u.maxEnergy) {
            u.energy++;
            if (u.energy === u.maxEnergy) this.audio.playSkillReady();
            this._spawnFloatText(u.x, u.y - 46, '⚙️ 满弦转能 +1⚡!', '#ffd166', 14);
          } else {
            u.shield += 28;
            u.shieldGranted += 28;
            this._spawnFloatText(u.x, u.y - 46, '⚙️ 满弦护盾 +28🛡️!', '#7dd3fc', 14);
          }
        }
      }
      return picked;
    }

    // --- Mid-Battle Emergency Crank (战中应急摇把 · 消耗战前余气) ---

    canUseEmergencyCrank() {
      return (
        this.active &&
        this.phase === 'fighting' &&
        !this.isAlleyCutsceneActive() &&
        this.emergencyCrankLeft > 0 &&
        !this.pendingAutoAttack &&
        !this.bulletTimeActive &&
        !this._isUltAnimActive() &&
        this.projectiles.length === 0 &&
        this.getStamina() >= EMERGENCY_CRANK_MIN_STAMINA
      );
    }

    isEmergencyCrankActive() {
      return this.crankMode !== 'idle';
    }

    toggleEmergencyCrank() {
      if (this.crankMode === 'winding') return;
      if (this.crankMode === 'select') {
        this._resetEmergencyCrank(false);
        return;
      }
      if (!this.canUseEmergencyCrank()) return;
      this.cancelSkillAim(false);
      this.playerTurnAction = null;
      this.crankMode = 'select';
      this.crankTarget = null;
      this.crankSession = null;
      this.audio.playBattleMove();
      this.onBattleStateChanged();
    }

    _resetEmergencyCrank(silent = false) {
      const wasWinding = this.crankMode === 'winding';
      this.crankMode = 'idle';
      this.crankTarget = null;
      this.crankSession = null;
      if (wasWinding && !silent) {
        this.audio.setBulletTime(false);
      }
      if (!silent) this.onBattleStateChanged();
    }

    _beginEmergencyCrankWinding(unit) {
      if (!unit || !unit.alive || unit.team !== 'player') return;
      const avail = Math.max(0, this.getStamina());
      if (avail < EMERGENCY_CRANK_MIN_STAMINA) {
        this._resetEmergencyCrank(false);
        return;
      }
      const maxCost = Math.min(EMERGENCY_CRANK_MAX_COST, avail);
      const windowBonus = this.hasRelic('felt_pad') ? 80 : 0;
      this.crankMode = 'winding';
      this.crankTarget = unit;
      this.crankSession = {
        startTime: performance.now(),
        clickAtMs: 1500,
        windowMs: 340 + windowBonus,
        maxCost,
        progress: 0,
        lastTickStep: -1,
        clickTriggered: false,
      };
      this.audio.setBulletTime(true);
      this.audio.playEmergencyCrankTick(0);
      this.onBattleStateChanged();
    }

    releaseEmergencyCrank() {
      if (this.crankMode !== 'winding' || !this.crankTarget || !this.crankSession) return;
      const u = this.crankTarget;
      const s = this.crankSession;
      const elapsed = performance.now() - s.startTime;
      const deltaMs = elapsed - s.clickAtMs;
      const p = Math.max(0.08, Math.min(1, elapsed / s.clickAtMs));
      const cost = Math.max(4, Math.min(s.maxCost, Math.round(s.maxCost * Math.pow(p, 1.55))));

      this.spendStamina(cost);
      this.emergencyCrankLeft = Math.max(0, this.emergencyCrankLeft - 1);
      this.crankMode = 'idle';
      this.crankTarget = null;
      this.crankSession = null;
      this.audio.setBulletTime(false);

      if (deltaMs < -30) {
        // Safe early emergency stop!
        const gain = Math.max(10, Math.round(p * 32));
        const newCap = Math.max(u.startTension, 132);
        const before = u.tension;
        u.tension = Math.min(newCap, u.tension + gain);
        u.startTension = Math.max(u.startTension, u.tension);
        if (u.isSnapped && u.tension >= 110) u.isSnapped = false;
        this._syncUnitTensionStats(u);
        this.audio.playSafeLock();
        this._spawnParticles(u.x, u.y, 18, ['#4ade80', '#ffd166', '#ffffff'], 1.6, 4.4, 4.5, 0.05);
        this._spawnFloatText(u.x, u.y - 46, `🔧 应急补弦 +${u.tension - before}% (-${cost}气)`, '#4ade80', 15);
      } else if (deltaMs <= s.windowMs) {
        // Perfect CLICK Emergency Stop!
        const targetT = Math.max(u.startTension, 140, u.tension + 28);
        const before = u.tension;
        u.tension = Math.min(148, targetT);
        u.startTension = Math.max(u.startTension, u.tension);
        u.floorTension = Math.max(u.floorTension, 112);
        u.isSnapped = false;
        u.stunTurns = 0;
        if (u.skillTier < 1) {
          u.skillTier = 1;
          u.tierInfo = this.getTierInfo(60);
        }
        if (u.energy < u.maxEnergy) u.energy = Math.min(u.maxEnergy, u.energy + 1);
        this._syncUnitTensionStats(u);
        this.audio.playPerfectStop();
        this.hitstop = 0.095;
        this.shake = 9;
        this._spawnEffect({ type: 'ring', x: u.x, y: u.y, maxR: 72, color: '#ff2e4c', life: 0.45 });
        this._spawnParticles(u.x, u.y, 34, ['#ff2e4c', '#ffd166', '#fff3b0', '#ffffff'], 2.2, 6.2, 5.5, 0.07);
        this._spawnFloatText(u.x, u.y - 50, `🔥 应急咔嚓! +${u.tension - before}% & +1⚡`, '#ffd166', 17);
      } else {
        // Overwind snap in emergency!
        u.tension = u.floorTension;
        this._syncUnitTensionStats(u);
        this.audio.playOverwindSnap();
        this.shake = 7;
        this._spawnParticles(u.x, u.y, 18, ['#eab308', '#94a3b8', '#64748b'], 1.5, 4.2, 5, -0.05);
        this._spawnFloatText(u.x, u.y - 46, `⚠️ 应急滑牙! (-${cost}气)`, '#f59e0b', 15);
      }

      this.onSkillBarChanged(this.getPlayerUnits());
      this.onBattleStateChanged();
    }

    setSpeed(mult) {
      this.speedMult = mult === 2 ? 2 : 1;
    }

    getPlayerUnits() {
      return this.units.filter((u) => u.team === 'player');
    }

    startFight() {
      if (!this.active || this.phase !== 'prep') return;
      this.draggingUnit = null;
      this.phase = 'fighting';
      this.openingTimer = 0.52;
      this.turnPauseTimer = 0;
      this._clearActivePlayerTurn();

      this.getPlayerUnits().forEach((u) => {
        this.savedPositions[u.catId] = { x: u.x, y: u.y };
      });

      this._spawnFloatText(ARENA.midX, ARENA.y + ARENA.h / 2 - 12, '⚔️ 战斗开始!', '#ffd166', 32);

      if (this.hasRelic('windup_boots')) this.onRelicTrigger('windup_boots');
      if (this.hasRelic('overload_capacitor')) this.onRelicTrigger('overload_capacitor');
      if (this.hasRelic('spark_ratchet_lock') && this.getPlayerUnits().some((u) => u.lockCharges > 0)) {
        this.onRelicTrigger('spark_ratchet_lock');
      }

      // Opening Special: 🥷 Assassin leaps cleanly behind enemy lines!
      this.getPlayerUnits().forEach((u) => {
        if (u.alive && u.skillKind === 'assassin') {
          const fromX = u.x;
          const fromY = u.y;
          const dest = this.resolveFreeformSpot(ARENA.x + ARENA.w - 75, u.y, u.radius, u, false);
          u.x = dest.x;
          u.y = dest.y;
          this._syncUnitTensionStats(u);
          this._spawnEffect({ type: 'dashLine', x1: fromX, y1: fromY, x2: dest.x, y2: dest.y, color: '#ffd166', life: 0.48 });
          this._spawnParticles(dest.x, dest.y, 14, ['#ffd166', '#a5b4fc', '#ffffff'], 1.5, 4.2, 4, 0.05);
          this.audio.playBattleMove();
        }
        if (u.energy >= u.maxEnergy && u.skillTier >= 1) {
          this.audio.playSkillReady();
        }
      });

      if (this.getEffectiveSceneId() === 'living_room') {
        this._undockLivingVacuum();
      }

      this.onPhaseChanged('fighting');
      this.onSkillBarChanged(this.getPlayerUnits());
      this.onBattleStateChanged();
    }

    // --- Agility Scrolling Timeline + Turn Handoff ---

    _stepTimeline(dt) {
      if (this.openingTimer > 0) {
        this.openingTimer = Math.max(0, this.openingTimer - dt);
        return;
      }
      if (this.turnPauseTimer > 0) {
        this.turnPauseTimer = Math.max(0, this.turnPauseTimer - dt);
        return;
      }
      // Pause timeline whenever waiting for player's manual choice, pending auto-attack dash, Emergency Crank, Robot Vacuum sweep, OR while projectiles fly!
      if (this.activePlayerTurnUnit || this.pendingAutoAttack || this._isUltAnimActive() || this.crankMode !== 'idle' || this.projectiles.length > 0 || this._isLivingVacuumBusy()) return;

      const speed = this.speedMult;

      for (let i = this.delayedZones.length - 1; i >= 0; i--) {
        const dz = this.delayedZones[i];
        dz.timeLeft -= dt * speed;
        if (dz.timeLeft <= 0) {
          this._triggerDelayedZone(dz);
          this.delayedZones.splice(i, 1);
          this._checkWinLoss();
          if (this.phase !== 'fighting') return;
        }
      }

      this._stepAlleyTimeline(dt, speed);
      if (this.phase !== 'fighting') return;

      this._stepLivingTimeline(dt, speed);
      if (this.phase !== 'fighting' || this._isLivingVacuumBusy()) return;

      let readyUnit = null;
      let highestGauge = GAUGE_MAX;

      this.units.forEach((u) => {
        if (!u.alive) return;
        const rateMult = u.stunTurns > 0 ? 0.65 : 1.0;
        u.gauge += u.agi * BASE_FILL_RATE * rateMult * dt * speed;
        if (u.gauge >= highestGauge) {
          highestGauge = u.gauge;
          readyUnit = u;
        }
      });

      if (readyUnit) {
        readyUnit.gauge = Math.max(0, readyUnit.gauge - GAUGE_MAX);
        this._beginUnitTurn(readyUnit);
      }
    }

    _beginUnitTurn(u) {
      if (!u.alive || this.phase !== 'fighting') return;

      // Bleed tick at start of turn
      if (u.bleedTurns > 0) {
        u.bleedTurns--;
        this._applyDamage(u.bleedSource, u, Math.max(8, Math.round(u.bleedDmg || 14)), '#fb7185', false);
        if (!u.alive) {
          this._checkWinLoss();
          return;
        }
      }
      if (u.tauntTurns > 0) u.tauntTurns--;

      // State 3: 无法行动 (Stunned) -> auto-skip cleanly!
      if (u.stunTurns > 0) {
        u.stunTurns--;
        u.actGlow = 0.85;
        this._spawnFloatText(u.x, u.y - 34, '💫 无法行动!', '#cbd5e1', 15);
        this.turnPauseTimer = this.speedMult === 2 ? 0.16 : 0.28;
        this.onSkillBarChanged(this.getPlayerUnits());
        return;
      }

      if (u.team === 'player') {
        // Berserk Ratchet self-burn tick on each turn (min 1 HP so it feels fierce without cheap self-KO)
        if (u.isBerserk && u.hp > 1) {
          const burn = Math.max(4, Math.round(u.maxHp * 0.08));
          const actualBurn = Math.min(u.hp - 1, burn);
          if (actualBurn > 0) {
            u.hp -= actualBurn;
            this._spawnFloatText(u.x, u.y - 44, `🔥 暴走 -${actualBurn}`, '#fb923c', 13);
            this._spawnParticles(u.x, u.y - 8, 8, ['#ff2e4c', '#fb923c', '#ffd166'], 1.0, 2.8, 4, -0.04);
            this.onRelicTrigger('berserk_ratchet');
          }
        }
        // HAND CONTROL TO PLAYER! Dual-Slot Turn (1 Move + 1 Action in ANY order) + Smart Direct Controls!
        this.activePlayerTurnUnit = u;
        this.turnMoveLeft = 1;
        this.turnActionLeft = 1;
        this.turnDidMove = false;
        this.turnDidAction = false;
        this.turnLockUsed = false;
        this.pendingAutoAttack = null;
        this.playerTurnAction = null;
        this.hoverActionBtn = null;
        this.isMouseOverActionBar = false;
        this.actionBarNudge = 0;
        u.actGlow = 1.0;
        this.audio.playBattleMove();
        this.onSkillBarChanged(this.getPlayerUnits());
      } else {
        // Enemy turn executes automatically
        this._executeEnemyTurn(u);
        this._checkWinLoss();
        this.onSkillBarChanged(this.getPlayerUnits());
        this.turnPauseTimer = this.speedMult === 2 ? 0.16 : 0.30;
      }
    }

    _clearActivePlayerTurn() {
      this.activePlayerTurnUnit = null;
      this.turnMoveLeft = 0;
      this.turnActionLeft = 0;
      this.turnDidMove = false;
      this.turnDidAction = false;
      this.turnLockUsed = false;
      this.pendingAutoAttack = null;
      this.playerTurnAction = null;
      this.hoverActionBtn = null;
      this.isMouseOverActionBar = false;
      this.actionBarNudge = 0;
    }

    cancelPlayerTurnAction() {
      if (!this.activePlayerTurnUnit || !this.playerTurnAction) return false;
      this.playerTurnAction = null;
      return true;
    }

    _countAttackableEnemies(u) {
      let count = 0;
      for (const f of this.units) {
        if (f.alive && f.team === 'enemy' && this.dist(u, f) <= u.range + f.radius) {
          count++;
        }
      }
      return count;
    }

    /**
     * Smart 1-Click Move + Attack landing spot solver!
     * Finds the shortest valid landing spot inside u.moveRadius from which u can attack `target`.
     * For ranged units, automatically prefers an unblocked LOS flank if reachable!
     */
    _computeAutoMoveAttackSpot(u, target) {
      if (!u || !target || !u.alive || !target.alive) return { valid: false };
      const atkReach = u.range + target.radius;
      const d = this.dist(u, target);
      if (d <= atkReach) {
        return { valid: true, needsMove: false, dest: { x: u.x, y: u.y }, moveDist: 0, blocked: false };
      }
      if (this.turnMoveLeft <= 0 || d > u.moveRadius + atkReach + 12) {
        return { valid: false };
      }

      const rawCandidates = [];
      if (!u.isRanged) {
        const standOff = Math.min(atkReach - 10, Math.max(u.radius + target.radius + 10, u.range * 0.78));
        const baseAng = Math.atan2(u.y - target.y, u.x - target.x);
        const angleOffsets = [0, 0.35, -0.35, 0.72, -0.72, 1.15, -1.15];
        angleOffsets.forEach((off) => {
          const a = baseAng + off;
          rawCandidates.push({
            x: target.x + Math.cos(a) * standOff,
            y: target.y + Math.sin(a) * standOff,
          });
        });
        // Direct max-radius step toward target as fallback
        const ux = (target.x - u.x) / Math.max(1, d);
        const uy = (target.y - u.y) / Math.max(1, d);
        rawCandidates.push({ x: u.x + ux * u.moveRadius, y: u.y + uy * u.moveRadius });
      } else {
        const standOff = Math.min(atkReach - 14, Math.max(u.radius + target.radius + 42, u.range * 0.88));
        const needDist = Math.min(u.moveRadius, Math.max(14, d - standOff));
        const dirAng = Math.atan2(target.y - u.y, target.x - u.x);
        // Straight step into range + flanking arcs to look for clear non-blocked LOS!
        rawCandidates.push({
          x: u.x + Math.cos(dirAng) * needDist,
          y: u.y + Math.sin(dirAng) * needDist,
        });
        const flankDists = [Math.min(u.moveRadius, Math.max(54, needDist + 26)), u.moveRadius];
        const flankAngles = [0.42, -0.42, 0.85, -0.85, 1.25, -1.25];
        flankDists.forEach((fd) => {
          flankAngles.forEach((off) => {
            rawCandidates.push({
              x: u.x + Math.cos(dirAng + off) * fd,
              y: u.y + Math.sin(dirAng + off) * fd,
            });
          });
        });
      }

      let bestUnblocked = null;
      let bestAny = null;
      const tryCandidate = (cand) => {
        const cdx = cand.x - u.x;
        const cdy = cand.y - u.y;
        const cd = Math.hypot(cdx, cdy);
        const step = Math.min(cd, u.moveRadius);
        const clampedX = cd > 0.01 ? u.x + (cdx / cd) * step : u.x;
        const clampedY = cd > 0.01 ? u.y + (cdy / cd) * step : u.y;
        const dest = this.resolveFreeformSpot(clampedX, clampedY, u.radius, u, false);
        const actualMove = Math.hypot(dest.x - u.x, dest.y - u.y);
        if (actualMove > u.moveRadius + 16) return;
        if (Math.hypot(dest.x - target.x, dest.y - target.y) > atkReach) return;

        // Slight bonus for paths that scoop up a dropped Golden Gear along the way!
        let gearBonus = 0;
        for (const g of this.goldGears) {
          if (this._pointToSegDist(g.x, g.y, u.x, u.y, dest.x, dest.y) <= u.radius + 18) {
            gearBonus += 42;
          }
        }
        const score = actualMove - gearBonus;
        let blocked = false;
        let ray = null;
        if (u.isRanged) {
          ray = this.traceProjectileRay({ ...u, x: dest.x, y: dest.y }, target.x, target.y, target);
          blocked = ray.blocked;
        }
        const entry = { valid: true, needsMove: true, dest, moveDist: actualMove, score, blocked, ray };
        if (!bestAny || entry.score < bestAny.score) bestAny = entry;
        if (!blocked && (!bestUnblocked || entry.score < bestUnblocked.score)) bestUnblocked = entry;
      };

      rawCandidates.forEach(tryCandidate);
      return bestUnblocked || bestAny || { valid: false };
    }

    _getOverheadActionLayout(u) {
      const pipW = 24;
      const pipGap = 3;
      const slotAreaW = pipW * 2 + pipGap + 6;
      const btnW = 58;
      const btnH = 24;
      const gap = 4;
      const padX = 6;
      const padY = 5;
      const totalW = padX * 2 + slotAreaW + btnW * 2 + gap;
      const totalH = btnH + padY * 2;

      const barX = Math.max(
        ARENA.x + 6,
        Math.min(ARENA.x + ARENA.w - totalW - 6, Math.round(u.renderX - totalW / 2))
      );
      let barY = Math.round(u.renderY - 38 - totalH - 10);
      let flipped = false;
      if (barY < ARENA.y + 4) {
        flipped = true;
        barY = Math.min(ARENA.y + ARENA.h - totalH - 4, Math.round(u.renderY + 32));
      }
      const arrowX = Math.max(barX + 14, Math.min(barX + totalW - 14, Math.round(u.renderX)));
      const attackableCount = this._countAttackableEnemies(u);
      const meshableCount = this._countMeshableAllies(u);
      const y = barY + padY;
      const btnStartX = barX + padX + slotAreaW;

      return {
        barX,
        barY,
        totalW,
        totalH,
        flipped,
        arrowX,
        attackableCount,
        meshableCount,
        slots: [
          {
            id: 'slot_move',
            icon: '👟',
            active: this.turnMoveLeft > 0,
            x: barX + padX,
            y,
            w: pipW,
            h: btnH,
          },
          {
            id: 'slot_action',
            icon: u.isRanged ? '🎯' : '⚔️',
            active: this.turnActionLeft > 0,
            x: barX + padX + pipW + pipGap,
            y,
            w: pipW,
            h: btnH,
          },
        ],
        buttons: [
          {
            id: 'mesh',
            label: '⚙️ 传弦',
            x: btnStartX,
            y,
            w: btnW,
            h: btnH,
            enabled: this.turnActionLeft > 0,
            hasTargets: this.turnActionLeft > 0 && meshableCount > 0,
          },
          {
            id: 'wait',
            label: this.turnDidAction ? '⏭ 结束' : '⏭ 蓄势',
            x: btnStartX + btnW + gap,
            y,
            w: btnW,
            h: btnH,
            enabled: true,
          },
        ],
      };
    }

    _hitTestOverheadActionBar(x, y) {
      if (
        this.phase !== 'fighting' ||
        !this.activePlayerTurnUnit ||
        this.pendingAutoAttack ||
        this._isUltAnimActive() ||
        this.bulletTimeActive ||
        this.crankMode !== 'idle'
      ) {
        return { btnId: null, inBar: false };
      }
      const layout = this._getOverheadActionLayout(this.activePlayerTurnUnit);
      for (const b of layout.buttons) {
        if (b.enabled !== false && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
          return { btnId: b.id, inBar: true };
        }
      }
      const inBar =
        x >= layout.barX &&
        x <= layout.barX + layout.totalW &&
        y >= layout.barY &&
        y <= layout.barY + layout.totalH;
      return { btnId: null, inBar };
    }

    // Complete player's dual-slot turn and resume the timeline!
    _completePlayerTurn(u) {
      if (!u) return;
      if (u.skillTier >= 1 && u.energy < u.maxEnergy) {
        u.energy++;
        if (u.energy === u.maxEnergy) {
          this.audio.playSkillReady();
          this._spawnParticles(u.x, u.y - 12, 12, ['#ffd166', '#fff3b0'], 1.4, 3.6, 4, 0.03);
        }
      }
      this._clearActivePlayerTurn();
      this.turnPauseTimer = this.speedMult === 2 ? 0.12 : 0.20;
      if (this.isTutorialBattle && this.tutorialSubStage === 1) {
        this.tutorialSubStage = 2;
        this.onTutorialProgress(2);
      }
      this._checkWinLoss();
      this.onSkillBarChanged(this.getPlayerUnits());
    }

    _grantWaitTensionAndCalm(u, calmAmt = 8) {
      const gained = this._gainPlayerTension(u, 6, u.startTension);
      if (gained > 0) {
        this.audio.playGearPickup();
        this._spawnParticles(u.x, u.y - 6, 8, ['#72efdd', '#ffd166', '#ffffff'], 1.0, 2.6, 3.5, 0.02);
        this._spawnFloatText(u.x, u.y - 36, `⚙️ 蓄势回弦 +${gained}%`, '#72efdd', 13);
      } else if (!this.turnDidMove) {
        this._spawnFloatText(u.x, u.y - 34, '⏭ 待机蓄能', '#a5b4fc', 13);
      }
      this._calmAlleyNoise(calmAmt, u.x, u.y);
    }

    skipActivePlayerTurn() {
      if (this.isAlleyCutsceneActive()) return;
      if (!this.activePlayerTurnUnit || this.pendingAutoAttack || this._isUltAnimActive()) return;
      const u = this.activePlayerTurnUnit;
      if (!this.turnDidAction) {
        // Did not attack/mesh -> Wait ratchets +6% tension (capped at initial startTension)!
        this._grantWaitTensionAndCalm(u, this.turnDidMove ? 4 : 8);
      } else {
        // Already attacked/meshed & skipping optional reposition -> clean hold-position finish!
        this._spawnFloatText(u.x, u.y - 34, '⏭ 稳态收尾', '#a5b4fc', 12);
      }
      this._completePlayerTurn(u);
    }

    _executePlayerMoveStep(activeU, dest, moveDist, calmNoise = true) {
      const startX = activeU.x;
      const startY = activeU.y;
      const distRatio = moveDist / Math.max(1, activeU.moveRadius);
      this._dismountLivingVacuum(activeU);
      activeU.x = dest.x;
      activeU.y = dest.y;
      this._syncUnitTensionStats(activeU);
      this.audio.playBattleMove();
      this._spawnEffect({ type: 'dashLine', x1: startX, y1: startY, x2: dest.x, y2: dest.y, color: '#38bdf8', life: 0.24 });
      this._spawnParticles(dest.x, dest.y + 12, 8, ['#38bdf8', '#ffffff'], 0.8, 2.4, 3.5, 0.04);
      // Lighter move decay scaled by distance ratio & spring type (with cute sweat drop + downward tension cue!)
      const moveDecay = Math.max(2, Math.round(4 * activeU.decayMult * (0.45 + 0.55 * distRatio)));
      const lost = this._decayPlayerTension(activeU, moveDecay);
      if (lost > 0) {
        activeU.moveSweatTimer = 0.52;
        activeU.tensionDeltaCue = { sign: -1, amount: lost, timer: 0.78, maxTimer: 0.78 };
      }
      // Collect any dropped Golden Gears touched along the movement path (overrides cue with bright ▲ rebound!)
      const beforeGearT = activeU.tension;
      this._collectGoldGearsAlongPath(activeU, startX, startY, dest.x, dest.y);
      if (activeU.tension > beforeGearT) {
        activeU.moveSweatTimer = 0;
        const gained = Math.round(activeU.tension - beforeGearT);
        activeU.tensionDeltaCue = { sign: 1, amount: gained, timer: 0.9, maxTimer: 0.9 };
      }
      if (calmNoise) {
        this._calmAlleyNoise(5, dest.x, dest.y);
      }
      this.turnMoveLeft = 0;
      this.turnDidMove = true;
    }

    _executeUnitBasicAttack(attacker, target) {
      const dx = target.x - attacker.x;
      const dy = target.y - attacker.y;
      const len = Math.max(1, Math.hypot(dx, dy));
      attacker.lungeX = (dx / len) * 18;
      attacker.lungeY = (dy / len) * 14;
      attacker.actGlow = 1.0;

      if (attacker.isRanged) {
        // Launch real physical non-piercing projectile! Checks collision along path!
        const ray = this.traceProjectileRay(attacker, target.x, target.y, target);
        this.projectiles.push({
          attacker,
          intendedTarget: target,
          x: attacker.x,
          y: attacker.y,
          vx: (dx / len) * 560,
          vy: (dy / len) * 560,
          maxDist: Math.min(attacker.range + 40, len + 30),
          traveled: 0,
          dmg: attacker.atk,
          attackerTension: attacker.tension || 100,
          color: attacker.team === 'player' ? '#72efdd' : '#f472b6',
          size: 9,
          preBlocked: ray.blocked,
        });
        this.audio.playBattleAttack(attacker.team === 'player' ? 'mage' : 'ranged');
        this._addAlleyNoise(12, attacker.x, attacker.y, 'normal');
      } else {
        // Crisp melee strike!
        if (attacker.attackKind === 'heavy' || attacker.skillKind === 'bruiser') {
          this._spawnEffect({ type: 'ring', x: target.x, y: target.y, maxR: 48, color: attacker.team === 'player' ? '#ffd166' : '#f87171', life: 0.26 });
          this.shake = Math.max(this.shake, 3.5);
          this.audio.playBattleAttack('heavy');
        } else {
          this._spawnEffect({ type: 'clawArc', x: target.x, y: target.y, angle: Math.atan2(dy, dx), color: attacker.team === 'player' ? '#fff3b0' : '#fca5a5', life: 0.22 });
          this.audio.playBattleAttack('melee');
        }
        const killed = this._applyDamage(attacker, target, attacker.atk, attacker.team === 'player' ? '#f8fafc' : '#fca5a5', false);
        // Plan D: High-tension melee hits (>=125%) knock enemy clockwork spring loose!
        if (!killed && attacker.team === 'player' && target.team === 'enemy' && target.alive && attacker.tension >= 125) {
          this._loosenEnemySpring(target, 6);
        }
        const isHeavyHit = attacker.attackKind === 'heavy' || attacker.skillKind === 'bruiser';
        this._addAlleyNoise(
          isHeavyHit ? 18 : 12,
          attacker.x,
          attacker.y,
          isHeavyHit ? 'heavy' : 'normal'
        );
      }
    }

    _executeEnemyTurn(u) {
      const foes = this.units.filter((t) => t.alive && t.team !== u.team);
      if (foes.length === 0) return;

      // Boss Golden Hound frontal shockwave every 3rd turn!
      if (u.isBoss && u.bossRoarEvery > 0) {
        u.actionCount++;
        if (u.actionCount % u.bossRoarEvery === 0) {
          this._executeBossRoar(u);
          return;
        }
      }

      const target = this._pickTarget(u, foes);
      if (!target) return;

      const d = this.dist(u, target);
      if (d <= u.range + target.radius) {
        this._executeUnitBasicAttack(u, target);
      } else {
        // Move up to enemy's moveRadius toward target!
        const startX = u.x;
        const startY = u.y;
        const dx = target.x - u.x;
        const dy = target.y - u.y;
        const standOff = u.isRanged ? u.range * 0.78 : Math.min(u.range * 0.78, u.radius + target.radius + 14);
        const stepDist = Math.min(u.moveRadius, Math.max(0, d - standOff));
        const dest = this.resolveFreeformSpot(
          u.x + (dx / Math.max(1, d)) * stepDist,
          u.y + (dy / Math.max(1, d)) * stepDist,
          u.radius,
          u,
          false
        );
        u.x = dest.x;
        u.y = dest.y;
        this._syncUnitTensionStats(u);
        u.actGlow = 0.85;
        this.audio.playBattleMove();

        // Dual-slot parity: Melee & Heavy enemies follow up immediately if they closed into range!
        // Ranged turrets keep their "deploy-or-fire" identity so flanking & body-blocking stay tactical.
        if (!u.isRanged && this.dist(u, target) <= u.range + target.radius) {
          this._spawnEffect({ type: 'dashLine', x1: startX, y1: startY, x2: dest.x, y2: dest.y, color: '#f87171', life: 0.28 });
          this._executeUnitBasicAttack(u, target);
        }
      }
    }

    _executeBossRoar(boss) {
      this.audio.playSkillCast('boss');
      this.shake = 11;
      boss.actGlow = 1.0;
      const bandH = 92;
      this._spawnEffect({ type: 'bandBeam', y: boss.y, h: bandH, color: '#ff2e4c', life: 0.48 });
      this._spawnFloatText(boss.x, boss.y - 44, '👑 咆哮冲击!', '#ffd166', 16);

      const hits = this.units.filter((t) => t.alive && t.team === 'player' && Math.abs(t.y - boss.y) <= bandH * 0.6);
      const targets = hits.length > 0 ? hits : this.units.filter((t) => t.alive && t.team === 'player').slice(0, 2);
      targets.forEach((t) => {
        this._applyDamage(boss, t, Math.round(boss.atk * 1.25), '#ff4d6d', true);
      });
      this._addAlleyNoise(36, boss.x, boss.y, 'ult');
    }

    _pickTarget(u, foes) {
      const taunters = foes.filter((f) => f.tauntTurns > 0 && this.dist(u, f) <= 220);
      const pool = taunters.length > 0 ? taunters : foes;
      let best = null;
      let bestDist = Infinity;
      pool.forEach((f) => {
        const d = this.dist(u, f);
        if (d < bestDist) {
          bestDist = d;
          best = f;
        }
      });
      return best;
    }

    _unitAtPixel(px, py, teamFilter = null) {
      let best = null;
      let bestDist = Infinity;
      for (const u of this.units) {
        if (!u.alive) continue;
        if (teamFilter && u.team !== teamFilter) continue;
        const d = Math.hypot(px - u.renderX, py - u.renderY);
        if (d <= u.radius + 10 && d < bestDist) {
          bestDist = d;
          best = u;
        }
      }
      return best;
    }

    _applyDamage(attacker, target, rawDmg, color = '#fff', isBig = false) {
      if (!target || !target.alive) return false;
      let dmg = Math.max(1, Math.round(rawDmg));
      const totalDealt = dmg;
      const hadShield = target.shield > 0;
      if (target.shield > 0) {
        const absorbed = Math.min(target.shield, dmg);
        target.shield -= absorbed;
        dmg -= absorbed;
      }
      target.hp = Math.max(0, target.hp - dmg);
      target.hitFlash = 1.0;

      if (attacker && attacker.team === 'player') {
        attacker.damageDealt += totalDealt;
      }

      this._spawnFloatText(target.x + (Math.random() - 0.5) * 18, target.y - 28, `-${totalDealt}`, color, isBig ? 18 : 14);
      this._spawnParticles(target.x, target.y, isBig ? 12 : 5, [color, '#ffd166', '#ffffff'], 1.2, isBig ? 4.8 : 2.8, isBig ? 5 : 3.5, 0.08);

      // Permanent Mechanic: Breaking an enemy's shield drops a collectible Golden Gear onto the tabletop!
      if (target.team === 'enemy' && hadShield && target.shield <= 0 && target.hp > 0) {
        this._spawnGoldGear(target.x, target.y, 1);
        this._spawnFloatText(target.x, target.y - 48, '⚙️ 破盾掉金齿轮!', '#ffd166', 13);
      }

      if (target.hp <= 0) {
        target.alive = false;
        if (this.activePlayerTurnUnit === target) this._clearActivePlayerTurn();
        this.audio.playUnitKo();
        this._spawnParticles(target.x, target.y, 20, ['#ffd166', '#ff4d6d', '#94a3b8', '#ffffff'], 2.0, 5.8, 5, 0.1);
        // Permanent Mechanic: KO'ing an enemy drops 1 Golden Gear (2 for Elite/Boss)!
        if (target.team === 'enemy') {
          this._spawnGoldGear(target.x, target.y, target.isBoss || target.isElite ? 2 : 1);
        }
        return true;
      }
      return false;
    }

    // --- Force-Interrupt Ultimate Skills (Freeform 2D AoE, NO Timeline Queue!) ---

    beginSkillAim(unit, mode = 'drag', opts = null) {
      if (!this.active || this.phase !== 'fighting') return false;
      if (this.isAlleyCutsceneActive()) return false;
      if (this.pendingAutoAttack || this._isUltAnimActive()) return false;
      if (!unit || !unit.alive || unit.team !== 'player') return false;
      const isChainRecast = Boolean(opts && opts.isChainRecast);
      if (!isChainRecast && (unit.skillTier < 1 || unit.energy < unit.maxEnergy)) return false;
      if (this.crankMode === 'winding') return false;
      if (this.crankMode === 'select') this._resetEmergencyCrank(false);
      if (this.isTutorialBattle && this.tutTen && this.tutTen.stage !== 'drag_ult') {
        return false;
      }

      this.aimingUnit = unit;
      this.aimMode = mode;
      this.aimIsChainRecast = isChainRecast;
      this.aimChainCount = isChainRecast ? (opts && opts.chainCount ? opts.chainCount : 2) : 1;
      this.hoverAimCancelBtn = false;
      const foes = this.units.filter((f) => f.alive && f.team === 'enemy');
      if (this.isTutorialBattle && this.tutTen) {
        this.aimPoint = this._getTutorialSwarmCenter();
        this.audio.playBattleMove();
      } else {
        const pref = opts && opts.preferredTarget && opts.preferredTarget.alive ? opts.preferredTarget : null;
        if (pref) {
          this.aimPoint = { x: pref.x, y: pref.y };
        } else if (foes.length > 0) {
          this.aimPoint = { x: foes[0].x, y: foes[0].y };
        } else if (unit.skillKind === 'tank') {
          this.aimPoint = { x: unit.x, y: unit.y };
        } else {
          this.aimPoint = { x: ARENA.midX + 120, y: ARENA.y + ARENA.h / 2 };
        }
        if (unit.skillKind === 'tank' || unit.skillKind === 'assassin') {
          this.audio.playBattleMove();
        } else if (unit.skillKind === 'mage') {
          if (this.audio.playMageUltCue) {
            this.audio.playMageUltCue('aim');
          } else {
            this.audio.playBattleMove();
          }
        }
      }
      this.bulletTimeActive = true;
      this.audio.setBulletTime(true);
      this.onSkillBarChanged(this.getPlayerUnits());
      return true;
    }

    beginSkillAimByCatId(catId, mode = 'click') {
      const u = this.units.find((x) => x.team === 'player' && x.catId === catId && x.alive);
      if (this.aimingUnit && u && this.aimingUnit === u && mode === 'click') {
        this.cancelSkillAim(false);
        return false;
      }
      return this.beginSkillAim(u, mode);
    }

    _getAimCancelBtnRect() {
      const w = 186;
      const h = 28;
      return {
        x: Math.round(ARENA.midX - w / 2),
        y: Math.round(ARENA.y + ARENA.h - h - 8),
        w,
        h,
      };
    }

    _isPointInAimCancelBtn(x, y) {
      if (!this.bulletTimeActive || !this.aimingUnit || !this.aimIsChainRecast) return false;
      const r = this._getAimCancelBtnRect();
      return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
    }

    cancelSkillAim(silent = false) {
      if (!this.aimingUnit && !this.bulletTimeActive) return;
      const wasChainRecast = this.aimIsChainRecast;
      const prevUnit = this.aimingUnit;
      this.aimingUnit = null;
      this.aimPoint = null;
      this.aimMode = 'drag';
      this.aimIsChainRecast = false;
      this.aimChainCount = 0;
      this.hoverAimCancelBtn = false;
      this.bulletTimeActive = false;
      const keepSlowMoAudio = this.isTutorialBattle && this.tutTen && this.tutTen.stage === 'drag_ult';
      if (!silent && !keepSlowMoAudio) this.audio.setBulletTime(false);
      if (!silent && wasChainRecast && prevUnit && prevUnit.alive) {
        this._spawnFloatText(prevUnit.x, prevUnit.y - 42, '⏭ 取消连斩', '#94a3b8', 13);
      }
      this.onSkillBarChanged(this.getPlayerUnits());
    }

    getSkillAoERadius(unit) {
      if (!unit) return 60;
      if (this.isTutorialBattle) return 134;
      if (unit.skillKind === 'assassin') return 42;
      if (unit.skillKind === 'tank') return 118;
      if (unit.skillKind === 'mage') return unit.skillTier >= 3 ? 98 : 65;
      if (unit.skillKind === 'bruiser') return unit.skillTier >= 3 ? 138 : 96;
      return 80;
    }

    _spawnTakeoffBurst(x, y, tier = 3) {
      const col = tier >= 3 ? '#ff4d6d' : tier === 2 ? '#ff9f1c' : '#4ade80';
      this._spawnEffect({
        type: 'takeoffBurst',
        x,
        y,
        color: col,
        life: 0.24,
        realTime: true,
      });
      this._spawnEffect({
        type: 'ring',
        x,
        y: y + 10,
        maxR: 48,
        color: '#ffd166',
        life: 0.28,
        realTime: true,
      });
      for (let i = 0; i < 16; i++) {
        const ang = -Math.PI * (0.12 + Math.random() * 0.76);
        const spd = 2.0 + Math.random() * 4.2;
        this.particles.push({
          x: x + (Math.random() - 0.5) * 22,
          y: y + 8 + (Math.random() - 0.5) * 8,
          vx: Math.cos(ang) * spd * 0.85,
          vy: Math.sin(ang) * spd - 1.8,
          life: 1,
          decay: 0.045 + Math.random() * 0.03,
          size: 3 + Math.random() * 2.5,
          color: i % 3 === 0 ? '#ffffff' : i % 2 === 0 ? '#ffd166' : col,
          gravity: 0.08,
        });
      }
    }

    _launchSkySlam(unit, pt) {
      if (!unit || !unit.alive || !pt) return;
      const clamped = this.clampToArena(pt.x, pt.y, unit.radius, false);
      this._dismountLivingVacuum(unit);

      unit.energy = 0;
      unit.skillCharge = 0;
      unit.actGlow = 1.0;

      this.bulletTimeActive = false;
      this.audio.setBulletTime(false);
      this._spawnTakeoffBurst(unit.renderX, unit.renderY, unit.skillTier);
      this.audio.playBattleMove();

      this.activeSkySlam = {
        unit,
        originX: unit.renderX,
        originY: unit.renderY,
        targetX: clamped.x,
        targetY: clamped.y,
        aoeR: this.getSkillAoERadius(unit),
        tier: unit.skillTier,
        progress: 0,
        duration: 0.25,
      };
      this.onSkillBarChanged(this.getPlayerUnits());
      this.onBattleStateChanged();
    }

    _resolveSkySlamImpact(slam) {
      if (!slam || !slam.unit || !slam.unit.alive || this.phase !== 'fighting') return;
      const { unit, targetX, targetY, aoeR, tier } = slam;
      const pt = { x: targetX, y: targetY };
      const preTension = unit.tension;
      const preAtk = unit.atk;

      // 1. Permanent Mechanic — Overdrive Unwind (过载放弦)
      const availExcess = Math.max(0, unit.tension - unit.floorTension);
      let overdriveBurst = 0;
      let overdriveMult = 1.0;
      if (availExcess > 0) {
        const desiredDump = Math.min(15, availExcess);
        if (unit.lockCharges > 0) {
          unit.lockCharges--;
          overdriveBurst = desiredDump;
          this.onRelicTrigger('spark_ratchet_lock');
          this._spawnFloatText(targetX, targetY - 68, `🔒 锁扣白嫖过载 +${Math.round(desiredDump * 2)}%!`, '#ffd166', 13);
        } else {
          unit.tension = Math.max(unit.floorTension, unit.tension - desiredDump);
          overdriveBurst = desiredDump;
          this._spawnFloatText(targetX, targetY - 68, `💥 过载放弦 -${desiredDump}% (+${Math.round(desiredDump * 2)}%威)`, '#ff9f1c', 13);
        }
        overdriveMult = 1 + overdriveBurst * 0.02;
      }

      // 2. Relic — Peak Torque Amp (趁紧放大扭矩仪)
      let torqueMult = 1.0;
      if (this.hasRelic('peak_torque_amp')) {
        torqueMult = Math.max(1.0, preTension / 100);
        this.onRelicTrigger('peak_torque_amp');
        this._spawnFloatText(targetX, targetY - 84, `🎚️ 趁紧 ×${torqueMult.toFixed(2)}!`, '#c084fc', 13);
      }

      // 3. Relic — Overload Capacitor (+35%)
      const hasOverload = this.hasRelic('overload_capacitor');
      const overloadMult = hasOverload ? 1.35 : 1.0;
      if (hasOverload) {
        this.onRelicTrigger('overload_capacitor');
        this._spawnFloatText(targetX, targetY - 54, '⚡ 过载 +35%!', '#ffd166', 13);
      }

      const skillMult = overloadMult * overdriveMult * torqueMult;
      const ultSpringLoosen = overdriveBurst >= 8 ? 10 : preTension >= 125 ? 6 : 0;

      // Hit all enemies inside the slam circle FIRST so KO'd enemies clear space for Orange Cat's landing spot!
      const foes = this.units.filter((f) => f.alive && f.team === 'enemy' && this.dist(f, pt) <= aoeR + f.radius);
      foes.forEach((f) => {
        if (tier >= 2) this._applyDamage(unit, f, preAtk * (tier >= 3 ? 1.8 : 1.35) * skillMult, '#7dd3fc', true);
        if (tier >= 3 && f.alive) {
          f.stunTurns = Math.max(f.stunTurns, 2);
          this._spawnFloatText(f.x, f.y - 42, '💫 无法行动!', '#fde047', 14);
          this._loosenEnemySpring(f, 12);
        } else if (f.alive && ultSpringLoosen > 0) {
          this._loosenEnemySpring(f, ultSpringLoosen);
        }
      });

      // Land Orange Cat directly on the impact point (safely resolved against surviving bodies!)
      const land = this.resolveFreeformSpot(targetX, targetY, unit.radius, unit, false);
      unit.x = land.x;
      unit.y = land.y;
      unit.renderX = land.x;
      unit.renderY = land.y;
      unit.slamSquashTimer = 0.62;
      unit.actGlow = 1.0;

      const shieldGain = Math.round((tier >= 3 ? 260 : tier === 2 ? 195 : 115) * skillMult);
      unit.shield += shieldGain;
      unit.shieldGranted += shieldGain;
      unit.tauntTurns = tier >= 3 ? 4 : 3;
      this._spawnFloatText(unit.x, unit.y - 38, `🛡️ +${shieldGain}`, '#7dd3fc', 16);

      // Heavy sky-drop impact audio, hitstop, camera shake, full-screen impact flash, concentric shockwaves & ground cracks!
      this.audio.playButtSlamImpact();
      this.audio.playSkillCast('tank');
      this.hitstop = tier >= 3 || overdriveBurst >= 10 ? 0.14 : 0.10;
      this.shake = tier >= 3 || overdriveBurst >= 10 ? 19 : 13;
      this._triggerScreenFlash('#fffbeb', 0.54, 6.2);

      const primaryCol = tier >= 3 ? '#ff2e4c' : tier === 2 ? '#ff9f1c' : '#4ade80';
      this._spawnEffect({ type: 'groundCracks', x: targetX, y: targetY + 8, r: aoeR * 1.15, color: '#ffd166', life: 0.92, realTime: true });
      this._spawnEffect({ type: 'circleFlash', x: targetX, y: targetY, r: aoeR * 1.24, color: primaryCol, life: 0.54, realTime: true });
      this._spawnEffect({ type: 'ring', x: targetX, y: targetY, maxR: aoeR * 1.38, color: '#ffd166', life: 0.58, realTime: true });
      this._spawnEffect({ type: 'ring', x: targetX, y: targetY, maxR: aoeR * 0.92, color: '#ffffff', life: 0.44, realTime: true });
      this._spawnParticles(
        targetX,
        targetY,
        tier >= 3 ? 48 : 36,
        ['#ffd166', primaryCol, '#fff3b0', '#7dd3fc', '#ffffff'],
        2.6,
        7.8,
        5.4,
        0.08
      );

      // Living Room plush rug radial disturbance on slam impact!
      if (this.getEffectiveSceneId() === 'living_room') {
        for (let i = 0; i < 8; i++) {
          const ang = (i * Math.PI * 2) / 8;
          this._disturbLivingRug(
            targetX + Math.cos(ang) * 26,
            targetY + Math.sin(ang) * 18,
            Math.cos(ang) * 18,
            Math.sin(ang) * 14,
            260,
            true
          );
        }
      }

      // Midnight Alley: Big ultimate slam generates major noise right at the landing crater!
      this._addAlleyNoise(34, unit.x, unit.y, 'ult');

      this._syncUnitTensionStats(unit);
      this._checkWinLoss();
      this.onSkillBarChanged(this.getPlayerUnits());
      this.onBattleStateChanged();
    }

    _isUltAnimActive() {
      return Boolean(this.activeUltCutIn || this.activeSkySlam || this.activeShadowUlt || this.activeMageUlt);
    }

    _triggerScreenFlash(color = '#ffffff', alpha = 0.55, decay = 6.0) {
      this.screenFlash = { color, alpha, decay };
    }

    /**
     * Unified Diagonal Anime Cut-In Solo Banner (方案 1):
     * Magnifies the casting cat to 5.5~6x crisp pixel close-up with speedlines, rotating gears & a signature Solo Riff,
     * then seamlessly launches the exaggerated large-scale battlefield impact!
     */
    _launchUltCutIn(kind, unit, pt, chainCount = 1) {
      if (!unit || !unit.alive || !pt) return;
      unit.energy = 0;
      unit.skillCharge = 0;
      unit.actGlow = 1.0;

      this.aimIsChainRecast = false;
      this.aimChainCount = 0;
      this.hoverAimCancelBtn = false;
      this.bulletTimeActive = false;
      this.audio.setBulletTime(false);

      const isFastChain = kind === 'assassin' && chainCount >= 2;
      const duration = isFastChain ? 0.20 : 0.54;

      this.activeUltCutIn = {
        kind,
        unit,
        pt: { x: pt.x, y: pt.y },
        chainCount: Math.max(1, chainCount || 1),
        isFastChain,
        elapsed: 0,
        duration,
      };

      if (this.audio.playUltCutInSolo) {
        this.audio.playUltCutInSolo(kind, chainCount);
      }

      this.onSkillBarChanged(this.getPlayerUnits());
      this.onBattleStateChanged();
    }

    _updateUltCutIn(dt) {
      const cut = this.activeUltCutIn;
      if (!cut) return;
      cut.elapsed += dt;
      if (cut.elapsed >= cut.duration) {
        this.activeUltCutIn = null;
        if (!cut.unit || !cut.unit.alive || this.phase !== 'fighting') return;
        if (cut.kind === 'tank') {
          this._launchSkySlam(cut.unit, cut.pt);
        } else if (cut.kind === 'assassin') {
          this._launchShadowUlt(cut.unit, cut.pt, cut.chainCount, true);
        } else if (cut.kind === 'mage') {
          this._launchMageUlt(cut.unit, cut.pt, true);
        }
      }
    }

    /**
     * Debug showcase helper: power up Tinplate Orange Cat to Tier 3 full energy with 4 clustered enemies
     * so the player can immediately preview the Taiko/Gong Cut-In Solo + Giant 1.75x Sky-Slam & Ground Cracks!
     */
    setupTankUltSandbox(autoAim = false) {
      this._clearAlleyCutscene();
      if (this.alleyState) {
        this.alleyState.noise = 0;
        this.alleyState.litWindows = 0;
        this.alleyState.pendingThrow = null;
      }
      this.activeUltCutIn = null;
      this.activeSkySlam = null;
      this.activeShadowUlt = null;
      this.activeMageUlt = null;
      this.delayedZones = [];
      this.cancelSkillAim(true);
      this._clearActivePlayerTurn();
      this.pendingAutoAttack = null;

      let orange = this.units.find((u) => u.team === 'player' && u.catId === 'orange');
      if (!orange) return false;

      orange.alive = true;
      orange.isSnapped = false;
      orange.vitality = 135;
      orange.tierInfo = this.getTierInfo(135);
      orange.skillTier = 3;
      orange.maxHp = Math.max(380, orange.maxHp);
      orange.hp = orange.maxHp;
      orange.startTension = 140;
      orange.tension = 140;
      orange.floorTension = 115;
      orange.energy = orange.maxEnergy;
      orange.stunTurns = 0;
      orange.x = 248;
      orange.y = 290;
      orange.renderX = 248;
      orange.renderY = 290;
      this._syncUnitTensionStats(orange);

      this.units = this.units.filter((u) => u.team === 'player');
      const presets = [
        { type: 'mouse', x: 560, y: 245, hpOverride: 160 },
        { type: 'mouse', x: 632, y: 278, hpOverride: 160 },
        { type: 'yarn_turret', x: 682, y: 248, hpOverride: 185 },
        { type: 'block', x: 590, y: 318, hpOverride: 280 },
      ];
      presets.forEach((cfg, idx) => {
        const info = this.enemies.ENEMY_TYPES[cfg.type];
        if (!info) return;
        const agi = info.agi || 56;
        const spot = this.resolveFreeformSpot(cfg.x, cfg.y, info.radius || 24, null, false);
        const u = {
          id: this.nextUnitId++,
          team: 'enemy',
          enemyType: cfg.type,
          name: info.name,
          icon: info.icon,
          roleIcon: info.roleIcon,
          isBoss: false,
          isElite: false,
          isRanged: info.attackKind === 'ranged',
          bossRoarEvery: 0,
          actionCount: 0,
          x: spot.x,
          y: spot.y,
          renderX: spot.x,
          renderY: spot.y,
          radius: info.radius || 24,
          maxHp: cfg.hpOverride || info.maxHp,
          hp: cfg.hpOverride || info.maxHp,
          shield: cfg.type === 'block' ? 40 : 0,
          baseAtkRaw: info.atk,
          baseAgiRaw: agi,
          startTension: 100,
          tension: 100,
          floorTension: 70,
          atk: info.atk,
          agi,
          moveRadius: Math.round(48 + agi * 0.64),
          range: info.range || 92,
          attackKind: info.attackKind,
          gauge: 20 + idx * 6,
          energy: 0,
          maxEnergy: 0,
          stunTurns: 0,
          tauntTurns: 0,
          bleedTurns: 0,
          xrayTimer: 0,
          alive: true,
          hitFlash: 0,
          lungeX: 0,
          lungeY: 0,
          actGlow: 0,
          damageDealt: 0,
          skillCharge: 0,
          slamSquashTimer: 0,
        };
        this._syncUnitTensionStats(u);
        this.units.push(u);
      });

      if (autoAim) {
        this.beginSkillAim(orange, 'click');
        this.aimPoint = { x: 616, y: 274 };
      }
      this.onSkillBarChanged(this.getPlayerUnits());
      this.onBattleStateChanged();
      return true;
    }

    _getMagePreviewTargets(unit, pt) {
      if (!unit || !pt) return [];
      const foes = this.units.filter((f) => f.alive && f.team === 'enemy');
      if (foes.length === 0) return [];
      if (unit.skillTier >= 3) {
        const aoeR = this.getSkillAoERadius(unit);
        const inZone = foes.filter((f) => this.dist(f, pt) <= aoeR + f.radius);
        inZone.sort((a, b) => this.dist(a, pt) - this.dist(b, pt));
        return inZone;
      }
      const maxJumps = unit.skillTier === 2 ? 4 : 2;
      foes.sort((a, b) => this.dist(a, pt) - this.dist(b, pt));
      return foes.slice(0, maxJumps);
    }

    /**
     * Launch finalized Static Sphynx Cat Ultimate — 「毛毯狂蹭 · 终极静电一指禅」!
     * Aiming: Frantically rubs on pink plaid fleece blanket charging up like a glowing static bulb.
     * Cast: Serious enlarged pink toe-bean paw "Boop! ⚡" -> massive branching lightning tree + cartoon X-ray skeletons!
     * Tier 3: Leaves bubbling pink-bristle Static Fur Cloud that strikes a 2nd X-ray thunderbolt 0.85s later!
     */
    _launchMageUlt(unit, pt, fromCutIn = false) {
      if (!unit || !unit.alive || !pt) return;
      const clamped = this.clampToArena(pt.x, pt.y, 24, false);
      const tier = unit.skillTier;
      const aoeR = this.getSkillAoERadius(unit);
      const targets = this._getMagePreviewTargets(unit, clamped);

      unit.energy = 0;
      unit.skillCharge = 0;
      unit.actGlow = 1.0;

      this.bulletTimeActive = false;
      this.audio.setBulletTime(false);

      // When launched right out of the giant-paw "BOOP!" Cut-In, detonate almost immediately (0.03s) for instant punch!
      this.activeMageUlt = {
        unit,
        targetX: clamped.x,
        targetY: clamped.y,
        aoeR,
        tier,
        targets,
        fromCutIn: Boolean(fromCutIn),
        elapsed: 0,
        duration: fromCutIn ? 0.56 : 0.78,
        impactAt: fromCutIn ? 0.03 : 0.24,
        impactResolved: false,
      };

      if (!fromCutIn && this.audio.playMageUltCue) {
        this.audio.playMageUltCue('boop');
      }

      this.onSkillBarChanged(this.getPlayerUnits());
      this.onBattleStateChanged();
    }

    _updateMageUlt(dt) {
      const ult = this.activeMageUlt;
      if (!ult) return;
      ult.elapsed += dt;

      if (!ult.impactResolved && ult.elapsed >= ult.impactAt) {
        ult.impactResolved = true;
        this._resolveMageUltImpact(ult);
      }

      if (ult.elapsed >= ult.duration) {
        this.activeMageUlt = null;
        this._checkWinLoss();
        this.onSkillBarChanged(this.getPlayerUnits());
        this.onBattleStateChanged();
      }
    }

    _resolveMageUltImpact(ult) {
      if (!ult || !ult.unit || !ult.unit.alive || this.phase !== 'fighting') return;
      const { unit, targetX, targetY, aoeR, tier } = ult;
      const pt = { x: targetX, y: targetY };
      const preTension = unit.tension;
      const preAtk = unit.atk;

      // 1. Overdrive Unwind (过载放弦)
      const availExcess = Math.max(0, unit.tension - unit.floorTension);
      let overdriveBurst = 0;
      let overdriveMult = 1.0;
      if (availExcess > 0) {
        const desiredDump = Math.min(15, availExcess);
        if (unit.lockCharges > 0) {
          unit.lockCharges--;
          overdriveBurst = desiredDump;
          this.onRelicTrigger('spark_ratchet_lock');
          this._spawnFloatText(unit.x, unit.y - 68, `🔒 锁扣白嫖过载 +${Math.round(desiredDump * 2)}%!`, '#ffd166', 13);
        } else {
          unit.tension = Math.max(unit.floorTension, unit.tension - desiredDump);
          overdriveBurst = desiredDump;
          this._spawnFloatText(unit.x, unit.y - 68, `💥 过载放弦 -${desiredDump}% (+${Math.round(desiredDump * 2)}%威)`, '#ff9f1c', 13);
        }
        overdriveMult = 1 + overdriveBurst * 0.02;
      }

      // 2. Peak Torque Amp Relic
      let torqueMult = 1.0;
      if (this.hasRelic('peak_torque_amp')) {
        torqueMult = Math.max(1.0, preTension / 100);
        this.onRelicTrigger('peak_torque_amp');
        this._spawnFloatText(unit.x, unit.y - 84, `🎚️ 趁紧 ×${torqueMult.toFixed(2)}!`, '#c084fc', 13);
      }

      // 3. Overload Capacitor Relic
      const hasOverload = this.hasRelic('overload_capacitor');
      const overloadMult = hasOverload ? 1.35 : 1.0;
      if (hasOverload) {
        this.onRelicTrigger('overload_capacitor');
        this._spawnFloatText(unit.x, unit.y - 54, '⚡ 过载 +35%!', '#ffd166', 13);
      }

      const skillMult = overloadMult * overdriveMult * torqueMult;
      const ultSpringLoosen = overdriveBurst >= 8 ? 10 : preTension >= 125 ? 6 : 0;

      if (this.audio.playMageUltCue) {
        this.audio.playMageUltCue('impact');
      } else {
        this.audio.playSkillCast('mage');
      }
      this.hitstop = tier >= 3 || overdriveBurst >= 10 ? 0.12 : 0.085;
      this.shake = tier >= 3 ? 13 : 9;
      this._triggerScreenFlash('#cffafe', 0.64, 5.8);

      const hitList = this._getMagePreviewTargets(unit, pt);
      ult.targets = hitList;

      if (tier >= 3) {
        this._spawnEffect({ type: 'circleFlash', x: targetX, y: targetY, r: aoeR, color: '#72efdd', life: 0.52, realTime: true });
        this._spawnEffect({ type: 'ring', x: targetX, y: targetY, maxR: aoeR * 1.08, color: '#72efdd', life: 0.48, realTime: true });

        hitList.forEach((f) => {
          this._spawnEffect({ type: 'bolt', x1: f.x, y1: ARENA.y, x2: f.x, y2: f.y, color: '#72efdd', life: 0.42, realTime: true });
          this._applyDamage(unit, f, preAtk * 2.25 * skillMult, '#72efdd', true);
          f.xrayTimer = 0.46;
          if (f.alive) {
            f.gauge = Math.max(0, f.gauge - 35);
            this._loosenEnemySpring(f, 10);
          }
        });

        // Queue delayed 0.85s Static Fur Cloud for a 2nd X-Ray thunderbolt!
        this.delayedZones.push({
          attacker: unit,
          x: targetX,
          y: targetY,
          r: aoeR,
          timeLeft: 0.85,
          maxTime: 0.85,
          dmg: Math.round(preAtk * 1.65 * skillMult),
        });
        this._spawnFloatText(targetX, targetY - 46, '☁️ 静电毛毛云!', '#c084fc', 16);
      } else {
        let prev = { x: unit.renderX, y: unit.renderY - 8 };
        hitList.forEach((f) => {
          this._spawnEffect({ type: 'bolt', x1: prev.x, y1: prev.y, x2: f.x, y2: f.y, color: '#c084fc', life: 0.46, realTime: true });
          this._applyDamage(unit, f, preAtk * (tier === 2 ? 2.1 : 1.75) * skillMult, '#e9d5ff', true);
          f.xrayTimer = 0.46;
          if (tier === 2 && f.alive) {
            f.gauge = Math.max(0, f.gauge - 45);
            this._spawnFloatText(f.x, f.y - 42, '⏪ 推条!', '#c084fc', 13);
            this._loosenEnemySpring(f, 10);
          } else if (f.alive && ultSpringLoosen > 0) {
            this._loosenEnemySpring(f, ultSpringLoosen);
          }
          prev = { x: f.x, y: f.y };
        });
      }

      this._spawnParticles(targetX, targetY, 34, ['#72efdd', '#ffffff', '#f472b6', '#c084fc'], 2.0, 6.4, 4.4, 0.04);

      this._addAlleyNoise(34, unit.x, unit.y, 'ult');
      this._syncUnitTensionStats(unit);
      this.onSkillBarChanged(this.getPlayerUnits());
      this.onBattleStateChanged();
    }

    /**
     * Debug showcase helper: power up Static Sphynx to Tier 3 (or Tier 2 chain!) with 4 clustered targets
     * so the player can inspect Blanket Rub -> Boop! X-Ray Zap -> 0.85s Static Fur Cloud 2nd strike!
     */
    setupMageUltSandbox(autoAim = false, tier = 3) {
      this._clearAlleyCutscene();
      if (this.alleyState) {
        this.alleyState.noise = 0;
        this.alleyState.litWindows = 0;
        this.alleyState.pendingThrow = null;
      }
      this.activeMageUlt = null;
      this.activeShadowUlt = null;
      this.activeSkySlam = null;
      this.delayedZones = [];
      this.cancelSkillAim(true);
      this._clearActivePlayerTurn();
      this.pendingAutoAttack = null;

      let sphynx = this.units.find((u) => u.team === 'player' && u.catId === 'sphynx');
      if (!sphynx) return false;

      const targetVit = tier >= 3 ? 135 : 90;
      sphynx.alive = true;
      sphynx.isSnapped = false;
      sphynx.vitality = targetVit;
      sphynx.tierInfo = this.getTierInfo(targetVit);
      sphynx.skillTier = tier >= 3 ? 3 : 2;
      sphynx.maxHp = Math.max(220, sphynx.maxHp);
      sphynx.hp = sphynx.maxHp;
      sphynx.startTension = tier >= 3 ? 140 : 126;
      sphynx.tension = sphynx.startTension;
      sphynx.floorTension = tier >= 3 ? 116 : 110;
      sphynx.energy = sphynx.maxEnergy;
      sphynx.stunTurns = 0;
      sphynx.x = 228;
      sphynx.y = 286;
      sphynx.renderX = 228;
      sphynx.renderY = 286;
      this._syncUnitTensionStats(sphynx);

      // Keep 4 clustered enemies right in the right-center zone (durable enough to show BOTH Hit 1 + 1.0s Cloud Hit 2!)
      this.units = this.units.filter((u) => u.team === 'player');
      // Reset player gauges to 0 so after Sphynx casts, the timeline ticks cleanly and the 0.85s Thunder Cloud detonates right on cue!
      this.units.forEach((p) => {
        if (p.alive) p.gauge = 0;
      });
      const presets = [
        { type: 'mouse', x: 585, y: 242, hpOverride: 210 },
        { type: 'mouse', x: 642, y: 274, hpOverride: 210 },
        { type: 'yarn_turret', x: 696, y: 248, hpOverride: 230 },
        { type: 'block', x: 605, y: 318, hpOverride: 290 },
      ];
      presets.forEach((cfg, idx) => {
        const info = this.enemies.ENEMY_TYPES[cfg.type];
        if (!info) return;
        const agi = info.agi || 56;
        const spot = this.resolveFreeformSpot(cfg.x, cfg.y, info.radius || 24, null, false);
        const u = {
          id: this.nextUnitId++,
          team: 'enemy',
          enemyType: cfg.type,
          name: info.name,
          icon: info.icon,
          roleIcon: info.roleIcon,
          isBoss: false,
          isElite: false,
          isRanged: info.attackKind === 'ranged',
          bossRoarEvery: 0,
          actionCount: 0,
          x: spot.x,
          y: spot.y,
          renderX: spot.x,
          renderY: spot.y,
          radius: info.radius || 24,
          maxHp: cfg.hpOverride || info.maxHp,
          hp: cfg.hpOverride || info.maxHp,
          shield: cfg.type === 'block' ? 35 : 0,
          baseAtkRaw: info.atk,
          baseAgiRaw: agi,
          startTension: 100,
          tension: 100,
          floorTension: 70,
          atk: info.atk,
          agi,
          moveRadius: Math.round(48 + agi * 0.64),
          range: info.range || 92,
          attackKind: info.attackKind,
          gauge: 58 + idx * 6, // high gauge so Pushback (-35/-45) is visibly obvious!
          energy: 0,
          maxEnergy: 0,
          stunTurns: 0,
          tauntTurns: 0,
          bleedTurns: 0,
          xrayTimer: 0,
          alive: true,
          hitFlash: 0,
          lungeX: 0,
          lungeY: 0,
          actGlow: 0,
          damageDealt: 0,
          skillCharge: 0,
          slamSquashTimer: 0,
        };
        this._syncUnitTensionStats(u);
        this.units.push(u);
      });

      if (autoAim) {
        this.beginSkillAim(sphynx, 'click');
        this.aimPoint = { x: 632, y: 274 }; // centered nicely over the 4-enemy cluster!
      }
      this.onSkillBarChanged(this.getPlayerUnits());
      this.onBattleStateChanged();
      return true;
    }

    _getShadowAimTarget(pt) {
      const foes = this.units.filter((f) => f.alive && f.team === 'enemy');
      if (foes.length === 0) return null;
      if (!pt) return foes[0];
      foes.sort((a, b) => this.dist(a, pt) - this.dist(b, pt));
      return foes[0];
    }

    /**
     * Launch finalized Shadow Black Cat Ultimate — 「暗影关灯 · 发条弹跳背刺」!
     * Beat 1 (0.00..0.24s): Full-screen lights-out blackout + blazing crimson cat eyes snapping open in the dark!
     * Beat 2 (0.19..0.34s): Brass clockwork spring golden glow + rotating gear halo emerging beneath the ink pool!
     * Beat 3 (0.34..0.56s): High-speed short-spring "Zilala!" jack-in-the-box pop + 360° mid-air flip razor-claw backstab!
     * Beat 4 (0.56..0.86s): Impact hitstop + splashing ink wave & crimson claw rift + elastic landing (Tier 3 kill -> instant chain recast!).
     */
    _launchShadowUlt(unit, pt, chainCount = 1, fromCutIn = false) {
      if (!unit || !unit.alive || !pt) return;
      const target = this._getShadowAimTarget(pt);
      if (!target) return;

      this._dismountLivingVacuum(unit);
      const fromX = unit.renderX;
      const fromY = unit.renderY;
      const behind = this.resolveFreeformSpot(
        target.x + target.radius + unit.radius + 10,
        target.y,
        unit.radius,
        unit,
        false
      );

      unit.energy = 0;
      unit.skillCharge = 0;
      unit.actGlow = 1.0;

      this.aimIsChainRecast = false;
      this.aimChainCount = 0;
      this.hoverAimCancelBtn = false;
      this.bulletTimeActive = false;
      this.audio.setBulletTime(false);

      // When launched seamlessly out of the Lights-Out Crimson-Eyes Cut-In, jump straight into Brass Pool Glow -> Spring Flip!
      this.activeShadowUlt = {
        unit,
        target,
        originX: fromX,
        originY: fromY,
        targetX: target.renderX,
        targetY: target.renderY,
        behindX: behind.x,
        behindY: behind.y,
        tier: unit.skillTier,
        chainCount: Math.max(1, chainCount || 1),
        fromCutIn: Boolean(fromCutIn),
        elapsed: 0,
        chargeAt: fromCutIn ? 0.0 : 0.19,
        popAt: fromCutIn ? 0.16 : 0.34,
        impactAt: fromCutIn ? 0.38 : 0.56,
        duration: fromCutIn ? 0.68 : 0.86,
        chargeFired: false,
        popFired: false,
        impactResolved: false,
        killed: false,
        pendingChainRecast: false,
        nextTarget: null,
      };

      if (!fromCutIn && this.audio.playShadowUltCue) {
        this.audio.playShadowUltCue('lights_out');
      }
      this._spawnParticles(fromX, fromY + 12, 16, ['#141226', '#4c1d95', '#ff2e4c'], 1.4, 3.8, 4.5, 0.04);

      this.onSkillBarChanged(this.getPlayerUnits());
      this.onBattleStateChanged();
    }

    _updateShadowUlt(dt) {
      const ult = this.activeShadowUlt;
      if (!ult) return;
      ult.elapsed += dt;

      // Beat 2: Brass clockwork spring golden glow building beneath ink pool!
      if (!ult.chargeFired && ult.elapsed >= ult.chargeAt) {
        ult.chargeFired = true;
        if (this.audio.playShadowUltCue) {
          this.audio.playShadowUltCue('spring_charge');
        }
        this._spawnParticles(
          ult.behindX,
          ult.behindY + 10,
          10,
          ['#ffd166', '#f59e0b', '#a855f7'],
          1.2,
          3.2,
          3.5,
          -0.02
        );
      }

      // Beat 3: High-speed short-spring "Zilala!" jack-in-the-box pop launch!
      if (!ult.popFired && ult.elapsed >= ult.popAt) {
        ult.popFired = true;
        if (this.audio.playShadowUltCue) {
          this.audio.playShadowUltCue('pop');
        }
        this.shake = Math.max(this.shake, 5.5);
        this._spawnParticles(
          ult.behindX,
          ult.behindY + 6,
          20,
          ['#141226', '#7c3aed', '#ffd166', '#ff2e4c', '#fff3b0'],
          2.2,
          5.6,
          4.2,
          0.06
        );
      }

      // Beat 4: Main razor-claw backstab impact & ink splash resolution!
      if (!ult.impactResolved && ult.elapsed >= ult.impactAt) {
        ult.impactResolved = true;
        this._resolveShadowUltImpact(ult);
      }

      if (ult.elapsed >= ult.duration) {
        const finished = this.activeShadowUlt;
        this.activeShadowUlt = null;
        const aliveEnemies = this.units.filter((f) => f.alive && f.team === 'enemy');
        if (
          finished.pendingChainRecast &&
          finished.unit &&
          finished.unit.alive &&
          this.phase === 'fighting' &&
          aliveEnemies.length > 0
        ) {
          const nextPref =
            finished.nextTarget && finished.nextTarget.alive ? finished.nextTarget : aliveEnemies[0];
          this.beginSkillAim(finished.unit, 'click', {
            isChainRecast: true,
            chainCount: (finished.chainCount || 1) + 1,
            preferredTarget: nextPref,
          });
          this.onBattleStateChanged();
          return;
        }
        this._checkWinLoss();
        this.onSkillBarChanged(this.getPlayerUnits());
        this.onBattleStateChanged();
      }
    }

    _resolveShadowUltImpact(ult) {
      if (!ult || !ult.unit || !ult.unit.alive || this.phase !== 'fighting') return;
      const { unit, target, behindX, behindY, targetX, targetY, tier } = ult;
      const preTension = unit.tension;
      const preAtk = unit.atk;

      // 1. Overdrive Unwind (过载放弦)
      const availExcess = Math.max(0, unit.tension - unit.floorTension);
      let overdriveBurst = 0;
      let overdriveMult = 1.0;
      if (availExcess > 0) {
        const desiredDump = Math.min(15, availExcess);
        if (unit.lockCharges > 0) {
          unit.lockCharges--;
          overdriveBurst = desiredDump;
          this.onRelicTrigger('spark_ratchet_lock');
          this._spawnFloatText(behindX, behindY - 68, `🔒 锁扣白嫖过载 +${Math.round(desiredDump * 2)}%!`, '#ffd166', 13);
        } else {
          unit.tension = Math.max(unit.floorTension, unit.tension - desiredDump);
          overdriveBurst = desiredDump;
          this._spawnFloatText(behindX, behindY - 68, `💥 过载放弦 -${desiredDump}% (+${Math.round(desiredDump * 2)}%威)`, '#ff9f1c', 13);
        }
        overdriveMult = 1 + overdriveBurst * 0.02;
      }

      // 2. Peak Torque Amp Relic
      let torqueMult = 1.0;
      if (this.hasRelic('peak_torque_amp')) {
        torqueMult = Math.max(1.0, preTension / 100);
        this.onRelicTrigger('peak_torque_amp');
        this._spawnFloatText(behindX, behindY - 84, `🎚️ 趁紧 ×${torqueMult.toFixed(2)}!`, '#c084fc', 13);
      }

      // 3. Overload Capacitor Relic
      const hasOverload = this.hasRelic('overload_capacitor');
      const overloadMult = hasOverload ? 1.35 : 1.0;
      if (hasOverload) {
        this.onRelicTrigger('overload_capacitor');
        this._spawnFloatText(behindX, behindY - 54, '⚡ 过载 +35%!', '#ffd166', 13);
      }

      const skillMult = overloadMult * overdriveMult * torqueMult;
      const ultSpringLoosen = overdriveBurst >= 8 ? 10 : preTension >= 125 ? 6 : 0;

      // Land Shadow Cat cleanly behind target with liquid ink bounce!
      unit.x = behindX;
      unit.y = behindY;
      unit.renderX = behindX;
      unit.renderY = behindY;
      unit.actGlow = 1.0;
      unit.slamSquashTimer = 0.44;

      if (this.audio.playShadowUltCue) {
        this.audio.playShadowUltCue('impact');
      } else {
        this.audio.playSkillCast('assassin');
      }
      this.hitstop = tier >= 3 || overdriveBurst >= 10 ? 0.125 : 0.095;
      this.shake = 15;
      this._triggerScreenFlash('#ffe4e6', 0.38, 6.5);

      this._spawnEffect({ type: 'ring', x: targetX, y: targetY, maxR: 112, color: '#a855f7', life: 0.50, realTime: true });
      this._spawnEffect({ type: 'ring', x: targetX, y: targetY, maxR: 76, color: '#ff2e4c', life: 0.40, realTime: true });
      this._spawnParticles(targetX, targetY, 44, ['#141226', '#7c3aed', '#ff2e4c', '#ffd166', '#ffffff'], 2.6, 7.4, 5.2, 0.08);

      if (target && target.alive) {
        const mult = (tier >= 3 ? 3.2 : tier === 2 ? 2.6 : 2.1) * skillMult;
        const killed = this._applyDamage(unit, target, preAtk * mult, tier >= 3 ? '#ff2e4c' : '#ffd166', true);
        ult.killed = Boolean(killed);
        if (!killed && target.alive) {
          if (ultSpringLoosen > 0) this._loosenEnemySpring(target, ultSpringLoosen);
          if (tier >= 2) {
            target.bleedTurns = 3;
            target.bleedDmg = Math.round(preAtk * 0.55 * skillMult);
            target.bleedSource = unit;
            this._spawnFloatText(target.x, target.y - 54, '🩸 爪痕流血!', '#fb7185', 13);
          }
        }
        if (tier >= 3 && killed) {
          const remaining = this.units.filter((f) => f.alive && f.team === 'enemy');
          if (remaining.length > 0) {
            remaining.sort((a, b) => this.dist(a, unit) - this.dist(b, unit));
            ult.nextTarget = remaining[0];
            ult.pendingChainRecast = true;
            const nextNum = (ult.chainCount || 1) + 1;
            this._spawnFloatText(targetX, targetY - 46, `🔥 击杀连斩 ×${nextNum}! 选敌再放`, '#ffd166', 16);
            this.audio.playSkillReady();
          } else {
            this._spawnFloatText(targetX, targetY - 46, '🔥 斩杀清场!', '#ffd166', 16);
            this.audio.playSkillReady();
          }
        }
      }

      this._addAlleyNoise(28, unit.x, unit.y, 'ult');
      this._syncUnitTensionStats(unit);
      this.onSkillBarChanged(this.getPlayerUnits());
      this.onBattleStateChanged();
    }

    /**
     * Debug showcase helper: power up Shadow Cat to Tier 3 full energy and ensure lively targets
     * (2 fragile mice + 1 turret for 3-tier chain recast showcase + 1 armored block for bleed showcase)!
     */
    setupShadowUltSandbox(autoAim = false) {
      this._clearAlleyCutscene();
      if (this.alleyState) {
        this.alleyState.noise = 0;
        this.alleyState.litWindows = 0;
        this.alleyState.pendingThrow = null;
      }
      this.activeShadowUlt = null;
      this.activeSkySlam = null;
      this.cancelSkillAim(true);
      this._clearActivePlayerTurn();
      this.pendingAutoAttack = null;

      let shadow = this.units.find((u) => u.team === 'player' && u.catId === 'shadow');
      if (!shadow) return false;

      // Revive & supercharge Shadow Cat to Tier 3 Frenzy with full energy & clean stage spot
      shadow.alive = true;
      shadow.isSnapped = false;
      shadow.vitality = Math.max(135, shadow.vitality || 135);
      shadow.tierInfo = this.getTierInfo(shadow.vitality);
      shadow.skillTier = 3;
      shadow.maxHp = Math.max(240, shadow.maxHp);
      shadow.hp = shadow.maxHp;
      shadow.startTension = Math.max(140, shadow.startTension || 140);
      shadow.tension = shadow.startTension;
      shadow.floorTension = Math.max(115, shadow.floorTension || 115);
      shadow.energy = shadow.maxEnergy;
      shadow.stunTurns = 0;
      shadow.x = 246;
      shadow.y = 292;
      shadow.renderX = 246;
      shadow.renderY = 292;
      this._syncUnitTensionStats(shadow);

      // Keep at least 3 fresh targets so the user can test BOTH kill-reset chains AND bleed!
      const aliveFoes = this.units.filter((u) => u.alive && u.team === 'enemy');
      if (aliveFoes.length < 2) {
        this.units = this.units.filter((u) => u.team === 'player');
        const presets = [
          { type: 'mouse', x: 565, y: 248, hpOverride: 95 },
          { type: 'mouse', x: 642, y: 334, hpOverride: 95 },
          { type: 'yarn_turret', x: 745, y: 274, hpOverride: 110 },
          { type: 'block', x: 525, y: 356, hpOverride: 340 },
        ];
        presets.forEach((cfg, idx) => {
          const info = this.enemies.ENEMY_TYPES[cfg.type];
          if (!info) return;
          const agi = info.agi || 60;
          const spot = this.resolveFreeformSpot(cfg.x, cfg.y, info.radius || 24, null, false);
          const u = {
            id: this.nextUnitId++,
            team: 'enemy',
            enemyType: cfg.type,
            name: info.name,
            icon: info.icon,
            roleIcon: info.roleIcon,
            isBoss: false,
            isElite: false,
            isRanged: info.attackKind === 'ranged',
            bossRoarEvery: 0,
            actionCount: 0,
            x: spot.x,
            y: spot.y,
            renderX: spot.x,
            renderY: spot.y,
            radius: info.radius || 24,
            maxHp: cfg.hpOverride || info.maxHp,
            hp: cfg.hpOverride || info.maxHp,
            shield: cfg.type === 'block' ? 50 : 0,
            baseAtkRaw: info.atk,
            baseAgiRaw: agi,
            startTension: 100,
            tension: 100,
            floorTension: 70,
            atk: info.atk,
            agi,
            moveRadius: Math.round(48 + agi * 0.64),
            range: info.range || 92,
            attackKind: info.attackKind,
            gauge: 10 + idx * 5,
            energy: 0,
            maxEnergy: 0,
            stunTurns: 0,
            tauntTurns: 0,
            bleedTurns: 0,
            alive: true,
            hitFlash: 0,
            lungeX: 0,
            lungeY: 0,
            actGlow: 0,
            damageDealt: 0,
            skillCharge: 0,
            slamSquashTimer: 0,
          };
          this._syncUnitTensionStats(u);
          this.units.push(u);
        });
      }

      if (autoAim) {
        this.beginSkillAim(shadow, 'click');
      }
      this.onSkillBarChanged(this.getPlayerUnits());
      this.onBattleStateChanged();
      return true;
    }

    _executeAimedSkill(unit, pt, chainCount = 1) {
      if (!unit || !unit.alive || !pt) return;

      // Orange Cat / Tank: Diagonal Cut-In Gong Solo -> Giant Sky-Drop Slam!
      if (unit.skillKind === 'tank') {
        this._launchUltCutIn('tank', unit, pt, 1);
        return;
      }

      // Shadow Black Cat: Lights-Out Diagonal Cut-In Shamisen Solo -> Brass Pool Spring Flip Backstab!
      if (unit.skillKind === 'assassin') {
        this._launchUltCutIn('assassin', unit, pt, chainCount);
        return;
      }

      // Static Sphynx Cat: Blanket Synth Solo + Giant Paw "BOOP!" Cut-In -> Full-Screen Lightning & X-Ray!
      if (unit.skillKind === 'mage') {
        this._launchUltCutIn('mage', unit, pt, 1);
        return;
      }

      unit.energy = 0;
      unit.actGlow = 1.0;
      const tier = unit.skillTier;
      const aoeR = this.getSkillAoERadius(unit);
      const preTension = unit.tension;
      const preAtk = unit.atk;

      // 1. Permanent Mechanic — Overdrive Unwind (过载放弦):
      // Actively dumps up to 15% excess tension above floor for +2% Ult power per 1% (up to +30%)!
      const availExcess = Math.max(0, unit.tension - unit.floorTension);
      let overdriveBurst = 0;
      let overdriveMult = 1.0;
      if (availExcess > 0) {
        const desiredDump = Math.min(15, availExcess);
        if (unit.lockCharges > 0) {
          unit.lockCharges--;
          overdriveBurst = desiredDump;
          this.onRelicTrigger('spark_ratchet_lock');
          this._spawnFloatText(unit.x, unit.y - 68, `🔒 锁扣白嫖过载 +${Math.round(desiredDump * 2)}%!`, '#ffd166', 13);
        } else {
          unit.tension = Math.max(unit.floorTension, unit.tension - desiredDump);
          overdriveBurst = desiredDump;
          this._spawnFloatText(unit.x, unit.y - 68, `💥 过载放弦 -${desiredDump}% (+${Math.round(desiredDump * 2)}%威)`, '#ff9f1c', 13);
        }
        overdriveMult = 1 + overdriveBurst * 0.02;
      }

      // 2. Relic — Peak Torque Amp (趁紧放大扭矩仪): multiplies Ult directly by live tension % (e.g. 140% -> ×1.40)!
      let torqueMult = 1.0;
      if (this.hasRelic('peak_torque_amp')) {
        torqueMult = Math.max(1.0, preTension / 100);
        this.onRelicTrigger('peak_torque_amp');
        this._spawnFloatText(unit.x, unit.y - 84, `🎚️ 趁紧 ×${torqueMult.toFixed(2)}!`, '#c084fc', 13);
      }

      // 3. Relic — Overload Capacitor (+35%)
      const hasOverload = this.hasRelic('overload_capacitor');
      const overloadMult = hasOverload ? 1.35 : 1.0;
      if (hasOverload) {
        this.onRelicTrigger('overload_capacitor');
        this._spawnFloatText(unit.x, unit.y - 54, '⚡ 过载 +35%!', '#ffd166', 13);
      }

      const skillMult = overloadMult * overdriveMult * torqueMult;
      const ultSpringLoosen = overdriveBurst >= 8 ? 10 : preTension >= 125 ? 6 : 0;

      this.audio.setBulletTime(false);
      this.audio.playSkillCast(unit.skillKind);
      this.hitstop = tier >= 3 || overdriveBurst >= 10 ? 0.115 : 0.075;
      this.shake = tier >= 3 || overdriveBurst >= 10 ? 12 : 7;

      const foesInCircle = () =>
        this.units.filter((f) => f.alive && f.team === 'enemy' && this.dist(f, pt) <= aoeR + f.radius);

      if (unit.skillKind === 'assassin') {
        // Bypasses frontline blockers! Teleports behind closest enemy to click point!
        const foes = this.units.filter((f) => f.alive && f.team === 'enemy');
        foes.sort((a, b) => this.dist(a, pt) - this.dist(b, pt));
        const target = foes[0] || null;
        if (target) {
          const fromX = unit.x;
          const fromY = unit.y;
          const behind = this.resolveFreeformSpot(target.x + target.radius + unit.radius + 8, target.y, unit.radius, unit, false);
          unit.x = behind.x;
          unit.y = behind.y;

          this._spawnEffect({ type: 'dashLine', x1: fromX, y1: fromY, x2: target.x, y2: target.y, color: '#ff2e4c', life: 0.42 });
          this._spawnEffect({ type: 'slashX', x: target.x, y: target.y, color: tier >= 3 ? '#ff2e4c' : '#ffd166', life: 0.42 });

          const mult = (tier >= 3 ? 3.2 : tier === 2 ? 2.6 : 2.1) * skillMult;
          const killed = this._applyDamage(unit, target, preAtk * mult, tier >= 3 ? '#ff2e4c' : '#ffd166', true);
          if (!killed && target.alive) {
            if (ultSpringLoosen > 0) this._loosenEnemySpring(target, ultSpringLoosen);
            if (tier >= 2) {
              target.bleedTurns = 3;
              target.bleedDmg = Math.round(preAtk * 0.55 * skillMult);
              target.bleedSource = unit;
            }
          }
          if (tier >= 3 && killed) {
            unit.energy = unit.maxEnergy;
            this._spawnFloatText(target.x, target.y - 46, '🔥 连斩刷新!', '#ffd166', 16);
            this.audio.playSkillReady();
          }
        }
      } else if (unit.skillKind === 'tank') {
        // Shield slam shockwave around chosen area (or self)
        const shieldGain = Math.round((tier >= 3 ? 260 : tier === 2 ? 195 : 115) * skillMult);
        unit.shield += shieldGain;
        unit.shieldGranted += shieldGain;
        unit.tauntTurns = tier >= 3 ? 4 : 3;

        this._spawnEffect({ type: 'ring', x: pt.x, y: pt.y, maxR: aoeR, color: tier >= 3 ? '#ff2e4c' : '#4ade80', life: 0.5 });
        this._spawnFloatText(unit.x, unit.y - 38, `🛡️ +${shieldGain}`, '#7dd3fc', 16);

        foesInCircle().forEach((f) => {
          if (tier >= 2) this._applyDamage(unit, f, preAtk * (tier >= 3 ? 1.8 : 1.35) * skillMult, '#7dd3fc', true);
          if (tier >= 3 && f.alive) {
            f.stunTurns = Math.max(f.stunTurns, 2);
            this._spawnFloatText(f.x, f.y - 42, '💫 无法行动!', '#fde047', 14);
            this._loosenEnemySpring(f, 12);
          } else if (f.alive && ultSpringLoosen > 0) {
            this._loosenEnemySpring(f, ultSpringLoosen);
          }
        });
      } else if (unit.skillKind === 'mage') {
        // Magic lightning arcs OVER frontline blockers!
        if (tier >= 3) {
          this._spawnEffect({ type: 'circleFlash', x: pt.x, y: pt.y, r: aoeR, color: '#ff2e4c', life: 0.55 });
          foesInCircle().forEach((f) => {
            this._spawnEffect({ type: 'bolt', x1: f.x, y1: ARENA.y, x2: f.x, y2: f.y, color: '#72efdd', life: 0.38 });
            this._applyDamage(unit, f, preAtk * 2.25 * skillMult, '#72efdd', true);
            if (f.alive) {
              f.gauge = Math.max(0, f.gauge - 35);
              this._loosenEnemySpring(f, 10);
            }
          });
          this.delayedZones.push({
            attacker: unit,
            x: pt.x,
            y: pt.y,
            r: aoeR,
            timeLeft: 1.0,
            dmg: Math.round(preAtk * 1.65 * skillMult),
          });
          this._spawnFloatText(pt.x, pt.y - 44, '⚡ 过载雷云!', '#c084fc', 16);
        } else {
          const maxJumps = tier === 2 ? 4 : 2;
          const foes = this.units.filter((f) => f.alive && f.team === 'enemy');
          foes.sort((a, b) => this.dist(a, pt) - this.dist(b, pt));
          const chain = foes.slice(0, maxJumps);
          let prev = { x: unit.x, y: unit.y };
          chain.forEach((f) => {
            this._spawnEffect({ type: 'bolt', x1: prev.x, y1: prev.y, x2: f.x, y2: f.y, color: '#c084fc', life: 0.42 });
            this._applyDamage(unit, f, preAtk * (tier === 2 ? 2.1 : 1.75) * skillMult, '#e9d5ff', true);
            if (tier === 2 && f.alive) {
              f.gauge = Math.max(0, f.gauge - 45);
              this._spawnFloatText(f.x, f.y - 42, '⏪ 推条!', '#c084fc', 13);
              this._loosenEnemySpring(f, 10);
            } else if (f.alive && ultSpringLoosen > 0) {
              this._loosenEnemySpring(f, ultSpringLoosen);
            }
            prev = { x: f.x, y: f.y };
          });
        }
      } else if (unit.skillKind === 'bruiser') {
        this._spawnEffect({ type: 'circleFlash', x: pt.x, y: pt.y, r: aoeR, color: tier >= 3 ? '#ff2e4c' : '#fbbf24', life: 0.56 });
        this._spawnEffect({ type: 'ring', x: pt.x, y: pt.y, maxR: aoeR * 1.12, color: '#ffd166', life: 0.52 });
        this._spawnEffect({ type: 'ring', x: pt.x, y: pt.y, maxR: aoeR * 0.78, color: tier >= 3 ? '#ff2e4c' : '#fff3b0', life: 0.4 });
        this._spawnFloatText(unit.x, unit.y - 54, tier >= 3 ? '🦁 百兽狮王吼!' : '🔊 狮吼震波!', tier >= 3 ? '#ff2e4c' : '#ffd166', 16);
        const mult = (tier >= 3 ? 3.1 : tier === 2 ? 2.6 : 2.1) * skillMult;
        const stunLen = tier >= 3 ? 2 : tier === 2 ? 1 : 0;
        foesInCircle().forEach((f) => {
          this._applyDamage(unit, f, preAtk * mult, '#ffd166', true);
          if (stunLen > 0 && f.alive) {
            f.stunTurns = Math.max(f.stunTurns, stunLen);
            this._spawnFloatText(f.x, f.y - 42, '💫 震晕无法行动!', '#fde047', 14);
            this._loosenEnemySpring(f, 12);
          } else if (f.alive && ultSpringLoosen > 0) {
            this._loosenEnemySpring(f, ultSpringLoosen);
          }
        });
      }

      // Midnight Alley: Big ultimate cast generates major noise right at the caster's feet!
      const ultNoiseAmt = unit.skillKind === 'bruiser' ? 38 : unit.skillKind === 'assassin' ? 28 : 34;
      this._addAlleyNoise(ultNoiseAmt, unit.x, unit.y, 'ult');

      // Sync stats after Overdrive tension unwind
      this._syncUnitTensionStats(unit);
      this._checkWinLoss();
      this.onSkillBarChanged(this.getPlayerUnits());
      this.onBattleStateChanged();
    }

    _triggerDelayedZone(dz) {
      if (this.audio.playMageUltCue) {
        this.audio.playMageUltCue('impact');
      } else {
        this.audio.playSkillCast('mage');
      }
      this.shake = 10;
      this.hitstop = 0.075;
      this._triggerScreenFlash('#cffafe', 0.56, 5.8);
      this._spawnEffect({ type: 'circleFlash', x: dz.x, y: dz.y, r: dz.r * 1.18, color: '#72efdd', life: 0.52 });
      this._spawnEffect({ type: 'ring', x: dz.x, y: dz.y, maxR: dz.r * 1.12, color: '#ffd166', life: 0.44 });
      this._spawnParticles(dz.x, dz.y, 26, ['#72efdd', '#c084fc', '#ffffff', '#f472b6'], 2.0, 6.0, 4.2, 0.04);
      this.units
        .filter((f) => f.alive && f.team === 'enemy' && this.dist(f, dz) <= dz.r + f.radius)
        .forEach((f) => {
          this._spawnEffect({ type: 'bolt', x1: f.x, y1: ARENA.y, x2: f.x, y2: f.y, color: '#ffd166', life: 0.38 });
          this._applyDamage(dz.attacker, f, dz.dmg, '#72efdd', true);
          f.xrayTimer = 0.44;
        });
      const srcX = dz.attacker && dz.attacker.alive ? dz.attacker.x : dz.x;
      const srcY = dz.attacker && dz.attacker.alive ? dz.attacker.y : dz.y;
      this._addAlleyNoise(16, srcX, srcY, 'heavy');
      this._checkWinLoss();
    }

    _checkWinLoss() {
      if (this.phase !== 'fighting') return;
      const alivePlayers = this.units.filter((u) => u.alive && u.team === 'player');
      const aliveEnemies = this.units.filter((u) => u.alive && u.team === 'enemy');
      if (aliveEnemies.length === 0 || alivePlayers.length === 0) {
        this._clearAlleyCutscene();
        this.cancelSkillAim(false);
        this.activeUltCutIn = null;
        this.screenFlash = null;
        this.activeSkySlam = null;
        this.activeShadowUlt = null;
        this.activeMageUlt = null;
        this._resetEmergencyCrank(false);
        this._clearActivePlayerTurn();
        this.phase = 'ended';
        const won = aliveEnemies.length === 0;
        // Plan D: Swift-clear Residual Tension Stamina Refund (速通余弦返气)!
        const excessSum = won
          ? alivePlayers.reduce((sum, u) => sum + Math.max(0, u.tension - 100), 0)
          : 0;
        const residualStaminaBonus = won ? Math.min(25, Math.round(excessSum * 0.16)) : 0;

        this.audio.playBattleResult(won);
        this.onPhaseChanged('ended');
        this.onBattleStateChanged();
        setTimeout(() => {
          if (this.active && this.phase === 'ended') {
            this.onBattleEnded({
              won,
              stageNum: this.stageNum,
              isTutorial: this.isTutorialBattle,
              residualStaminaBonus,
              cats: this.getPlayerUnits().map((u) => ({
                catId: u.catId,
                name: u.name,
                roleIcon: u.roleIcon,
                vitality: u.vitality,
                tension: u.tension,
                startTension: u.startTension,
                floorTension: u.floorTension,
                isSnapped: u.isSnapped,
                tierInfo: u.tierInfo,
                damageDealt: u.damageDealt,
                alive: u.alive,
              })),
            });
          }
        }, 620);
      }
    }

    // --- Pointer Input (Freeform Placement + Manual Move/Attack + Bullet-Time Interrupt!) ---

    _getTimelineUnitAt(px, py) {
      if (py < RAIL_Y - 6 || py > RAIL_Y + RAIL_H + 8) return null;
      let hit = null;
      let bestDist = 24;
      this.units.forEach((u) => {
        if (!u.alive) return;
        const tx = RAIL_X + Math.max(0, Math.min(1, u.gauge / GAUGE_MAX)) * RAIL_W;
        const ty = u.team === 'player' ? RAIL_Y + 15 : RAIL_Y + 41;
        const d = Math.hypot(px - tx, py - ty);
        if (d < bestDist) {
          bestDist = d;
          hit = u;
        }
      });
      return hit;
    }

    handlePointerDown(e) {
      if (!this.active) return;
      if (this.isAlleyCutsceneActive()) {
        this.skipAlleyCutscene();
        return;
      }
      if (this._isUltAnimActive()) return;
      if (e.button === 2) {
        if (this.crankMode === 'select') {
          this._resetEmergencyCrank(false);
        } else if (this.bulletTimeActive) {
          this.cancelSkillAim(false);
        } else if (this.activePlayerTurnUnit && this.playerTurnAction) {
          this.cancelPlayerTurnAction();
        }
        return;
      }
      const { x, y } = this.getCanvasCoords(e.clientX, e.clientY);
      this.mouseX = x;
      this.mouseY = y;

      // Dedicated single-focus Plan A 「我要打十个！」 tutorial input router
      if (this.isTutorialBattle && this.tutTen) {
        this._handleTutorialPointerDown(x, y, e);
        return;
      }

      // -1. Mid-battle Emergency Crank target selection & hold-to-wind!
      if (this.phase === 'fighting' && this.crankMode === 'select') {
        if (e.button !== 0) return;
        const targetCat = this._unitAtPixel(x, y, 'player');
        if (targetCat) {
          this._beginEmergencyCrankWinding(targetCat);
        } else if (!this.isInsideArena(x, y)) {
          this._resetEmergencyCrank(false);
        }
        return;
      }
      if (this.crankMode === 'winding') return;

      // 0. Compact Dual-Slot Overhead Dock (Gear Mesh / End-Wait) — highest click priority!
      if (this.phase === 'fighting' && this.activePlayerTurnUnit && !this.pendingAutoAttack && !this.bulletTimeActive) {
        const hit = this._hitTestOverheadActionBar(x, y);
        if (hit.btnId === 'mesh' && this.turnActionLeft > 0) {
          this.playerTurnAction = this.playerTurnAction === 'mesh' ? null : 'mesh';
          this.audio.playBattleMove();
          return;
        }
        if (hit.btnId === 'wait') {
          this.skipActivePlayerTurn();
          return;
        }
        if (hit.inBar) return;
      }

      if (!this.isInsideArena(x, y)) return;

      // 1. Freeform Prep Deployment anywhere on left half!
      if (this.phase === 'prep') {
        const u = this._unitAtPixel(x, y, 'player');
        if (u) {
          this.draggingUnit = u;
        }
        return;
      }

      if (this.phase !== 'fighting') return;

      // 2. Force-Interrupt Skill Casting (Click mode)
      if (this.aimingUnit && this.aimMode === 'click') {
        if (this._isPointInAimCancelBtn(x, y)) {
          this.cancelSkillAim(false);
          return;
        }
        const u = this.aimingUnit;
        const chainCount = this.aimIsChainRecast ? Math.max(2, this.aimChainCount || 2) : 1;
        this.aimingUnit = null;
        this.aimPoint = null;
        this.aimIsChainRecast = false;
        this.aimChainCount = 0;
        this.hoverAimCancelBtn = false;
        this.bulletTimeActive = false;
        this._executeAimedSkill(u, { x, y }, chainCount);
        return;
      }

      // 3. Player's Active Dual-Slot Turn: Smart Direct Controls (Click Ground = Move, Click Enemy = Direct Attack or 1-Click Move+Attack!)
      if (this.activePlayerTurnUnit) {
        if (e.button !== 0 || this.pendingAutoAttack) return;
        const activeU = this.activePlayerTurnUnit;

        // 3a. Explicit Gear Mesh targeting mode
        if (this.playerTurnAction === 'mesh') {
          const clickedAlly = this._unitAtPixel(x, y, 'player');
          if (clickedAlly && clickedAlly !== activeU) {
            const info = this._getMeshTransferInfo(activeU, clickedAlly);
            if (info.valid) {
              this._executeGearMeshTransfer(activeU, clickedAlly);
              this.turnActionLeft = 0;
              this.turnDidAction = true;
              this.playerTurnAction = null;
              if (this.turnMoveLeft <= 0) {
                this._completePlayerTurn(activeU);
              } else {
                this.onSkillBarChanged(this.getPlayerUnits());
              }
            } else if (this.dist(activeU, clickedAlly) > GEAR_MESH_RADIUS + clickedAlly.radius * 0.45) {
              this._spawnFloatText(clickedAlly.x, clickedAlly.y - 36, '❌ 距离过远无法啮合', '#f87171', 12);
            } else if (clickedAlly.tension >= clickedAlly.startTension) {
              this._spawnFloatText(clickedAlly.x, clickedAlly.y - 36, '⚙️ 友猫已达初始满弦', '#fde68a', 12);
            } else {
              this._spawnFloatText(clickedAlly.x, clickedAlly.y - 36, '⚙️ 需更高张力才能传导', '#94a3b8', 12);
            }
          } else {
            // Clicking empty ground exits mesh mode cleanly back to Smart Direct Controls
            this.playerTurnAction = null;
          }
          return;
        }

        // 3b. Clicked an enemy -> Direct Attack (if in range) OR Smart 1-Click Move + Attack!
        const clickedEnemy = this._unitAtPixel(x, y, 'enemy');
        if (clickedEnemy) {
          if (this.turnActionLeft <= 0) {
            this._spawnFloatText(clickedEnemy.x, clickedEnemy.y - 36, '本轮已出招 · 可走位或点结束', '#94a3b8', 12);
            this.actionBarNudge = 0.85;
            return;
          }
          const inRange = this.dist(activeU, clickedEnemy) <= activeU.range + clickedEnemy.radius;
          if (inRange) {
            this._executeUnitBasicAttack(activeU, clickedEnemy);
            this._decayPlayerTension(activeU, Math.round(9 * activeU.decayMult));
            this.turnActionLeft = 0;
            this.turnDidAction = true;
            this._checkWinLoss();
            if (this.phase !== 'fighting') return;
            if (this.turnMoveLeft <= 0) {
              this._completePlayerTurn(activeU);
            } else {
              this.onSkillBarChanged(this.getPlayerUnits());
            }
            return;
          }
          // Out of immediate range: attempt Smart 1-Click Move + Attack if Move slot is available!
          if (this.turnMoveLeft > 0) {
            const plan = this._computeAutoMoveAttackSpot(activeU, clickedEnemy);
            if (plan.valid && plan.needsMove) {
              this._executePlayerMoveStep(activeU, plan.dest, plan.moveDist, false);
              this.turnActionLeft = 0;
              this.turnDidAction = true;
              this.pendingAutoAttack = {
                unit: activeU,
                target: clickedEnemy,
                timer: this.speedMult === 2 ? 0.08 : 0.13,
              };
              return;
            }
            this._spawnFloatText(clickedEnemy.x, clickedEnemy.y - 36, '❌ 超出走位射程', '#f87171', 12);
          } else {
            this._spawnFloatText(clickedEnemy.x, clickedEnemy.y - 36, '❌ 超出射程', '#f87171', 12);
          }
          return;
        }

        // 3c. Clicked ground (or Robot Vacuum to board!) -> Board Vacuum OR Direct Move if Move slot is available!
        if (this.turnMoveLeft > 0) {
          // Living Room: clicking the Robot Vacuum within Move reach hops right on for a free ride!
          if (this._canUnitBoardVacuum(activeU)) {
            const vac = this.livingState.vacuum;
            if (Math.hypot(x - vac.x, y - vac.y) <= vac.radius + 14) {
              this._boardLivingVacuum(activeU);
              if (this.turnActionLeft <= 0) {
                this._completePlayerTurn(activeU);
              } else {
                const canAct = this._countAttackableEnemies(activeU) > 0 || this._countMeshableAllies(activeU) > 0;
                if (!canAct) {
                  this._completePlayerTurn(activeU);
                } else {
                  this.onSkillBarChanged(this.getPlayerUnits());
                }
              }
              return;
            }
          }

          const dx = x - activeU.x;
          const dy = y - activeU.y;
          const d = Math.hypot(dx, dy);
          if (d >= 10) {
            const moveDist = Math.min(d, activeU.moveRadius);
            const rawX = activeU.x + (dx / d) * moveDist;
            const rawY = activeU.y + (dy / d) * moveDist;
            const dest = this.resolveFreeformSpot(rawX, rawY, activeU.radius, activeU, false);
            this._executePlayerMoveStep(activeU, dest, moveDist, true);

            // Check if any follow-up action remains; auto-complete cleanly when nothing left to do!
            if (this.turnActionLeft <= 0) {
              this._completePlayerTurn(activeU);
            } else {
              const canAct = this._countAttackableEnemies(activeU) > 0 || this._countMeshableAllies(activeU) > 0;
              if (!canAct) {
                this._grantWaitTensionAndCalm(activeU, 4);
                this._completePlayerTurn(activeU);
              } else {
                this.onSkillBarChanged(this.getPlayerUnits());
              }
            }
          }
          return;
        }

        // Move already spent, clicked empty ground -> gently nudge overhead dock
        this.actionBarNudge = 0.85;
        return;
      }

      // 4. Outside active turn: dragging directly from a full-energy cat on the tabletop enters Bullet-Time!
      const u = this._unitAtPixel(x, y, 'player');
      if (u && u.skillTier >= 1 && u.energy >= u.maxEnergy) {
        this.beginSkillAim(u, 'drag');
        this.aimPoint = { x, y };
      }
    }

    handlePointerMove(e) {
      if (!this.active) return;
      const { x, y } = this.getCanvasCoords(e.clientX, e.clientY);
      this.mouseX = x;
      this.mouseY = y;

      // Dedicated single-focus Plan A 「我要打十个！」 tutorial input router
      if (this.isTutorialBattle && this.tutTen) {
        this.isMouseInArena = this.isInsideArena(x, y);
        if (this.aimingUnit && this.isMouseInArena) {
          this.aimPoint = { x, y };
        }
        return;
      }
      this.isMouseInArena = this.isInsideArena(x, y);
      this.hoverTimelineUnit = this._getTimelineUnitAt(x, y);
      const hoverHz = this._getTimelineHazardAt(x, y);
      this.hoverHazardId = hoverHz ? hoverHz.id : null;
      if (this.livingState) {
        this.livingState.hoverVacuum = this._isTimelineVacuumHovered(x, y);
      }

      const barHit = this._hitTestOverheadActionBar(x, y);
      this.hoverActionBtn = barHit.btnId;
      this.isMouseOverActionBar = barHit.inBar;

      this.hoverUnit = this.isMouseInArena && !barHit.inBar ? this._unitAtPixel(x, y) : null;

      if (this.draggingUnit && this.phase === 'prep') {
        const clamped = this.clampToArena(x, y, this.draggingUnit.radius, true);
        this.draggingUnit.x = clamped.x;
        this.draggingUnit.y = clamped.y;
        this.draggingUnit.renderX = clamped.x;
        this.draggingUnit.renderY = clamped.y;
      }
      if (this.aimingUnit && this.isMouseInArena) {
        this.hoverAimCancelBtn = this._isPointInAimCancelBtn(x, y);
        if (!this.hoverAimCancelBtn) {
          this.aimPoint = { x, y };
        }
      } else {
        this.hoverAimCancelBtn = false;
      }
    }

    handlePointerUp(e) {
      if (!this.active) return;
      if (this.crankMode === 'winding') {
        this.releaseEmergencyCrank();
        return;
      }
      if (this._isUltAnimActive()) return;
      const { x, y } = this.getCanvasCoords(e.clientX, e.clientY);

      if (this.isTutorialBattle && this.tutTen) {
        this._handleTutorialPointerUp(x, y, e);
        return;
      }

      if (this.draggingUnit && this.phase === 'prep') {
        const u = this.draggingUnit;
        this.draggingUnit = null;
        const settled = this.resolveFreeformSpot(u.x, u.y, u.radius, u, true);
        u.x = settled.x;
        u.y = settled.y;
        this.savedPositions[u.catId] = { x: u.x, y: u.y };
        this.audio.playBattleMove();
      }

      if (this.aimingUnit && this.phase === 'fighting') {
        const inArena = this.isInsideArena(x, y);
        if (this.aimMode === 'click' && !inArena) return;
        const u = this.aimingUnit;
        this.aimingUnit = null;
        this.aimPoint = null;
        this.bulletTimeActive = false;

        if (inArena) {
          this._executeAimedSkill(u, { x, y });
        } else {
          this.audio.setBulletTime(false);
          this.onSkillBarChanged(this.getPlayerUnits());
        }
      }
    }

    // --- Frame Update (Physical Non-Piercing Projectile Collisions!) ---

    _spawnEffect(ef) {
      this.effects.push({ ...ef, maxLife: ef.life });
    }

    _spawnFloatText(x, y, text, color, size = 15) {
      this.floatTexts.push({ x, y, text, color, size, life: 1, vy: -0.95 });
    }

    _spawnParticles(x, y, count, colors, speedMin, speedMax, size, gravity) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = speedMin + Math.random() * (speedMax - speedMin);
        this.particles.push({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 1.2,
          life: 1,
          decay: 0.022 + Math.random() * 0.022,
          size: size + Math.random() * 2,
          color: colors[Math.floor(Math.random() * colors.length)],
          gravity,
        });
      }
    }

    update(dt) {
      if (!this.active) return;

      // Step Midnight Alley full-noise Window 5 micro-cutscene exclusively (pauses combat cleanly!)
      if (this.alleyState && this.alleyState.cutscene) {
        if (this.phase !== 'fighting') {
          this._clearAlleyCutscene();
        } else {
          this._updateAlleyCutscene(dt);
          return;
        }
      }

      if (this.hitstop > 0) {
        this.hitstop = Math.max(0, this.hitstop - dt);
        return;
      }

      // Trigger queued Midnight Alley full-noise cutscene right after hitstop & flying projectiles settle!
      if (this.alleyState && this.alleyState.pendingThrow) {
        if (!this._isAlleyActive()) {
          this.alleyState.pendingThrow = null;
        } else if (!this.bulletTimeActive && !this._isUltAnimActive() && this.crankMode === 'idle') {
          const pend = this.alleyState.pendingThrow;
          pend.delay -= dt;
          pend.maxWait -= dt;
          const settled = this.projectiles.length === 0 && !this.pendingAutoAttack && !this._isUltAnimActive();
          if ((pend.delay <= 0 && settled) || pend.maxWait <= 0) {
            const isUlt = pend.isUlt;
            this.alleyState.pendingThrow = null;
            if (this._startAlleyCutscene(isUlt)) {
              return;
            }
          }
        }
      }

      if (this.isTutorialBattle && this.tutTen) {
        this._updateTutorialTen(dt);
      } else if (this.phase === 'fighting' && !this.bulletTimeActive && this.crankMode === 'idle') {
        if (this.activeUltCutIn) {
          this._updateUltCutIn(dt);
        } else if (this.activeUltCutIn) {
          const cut = this.activeUltCutIn;
          const cutTitles = {
            tank: '🥁🔥 必杀独奏 · 铁皮橘猫「圆肚敲锣 · 泰山压顶」！！',
            assassin: cut.isFastChain
              ? `🌙🔥 极速连斩 ×${cut.chainCount} · 猩红猫眼一闪！！`
              : '🌙🎵 必杀独奏 · 影爪黑猫「关灯棘轮 · 暗影背刺」！！',
            mage: '🧶⚡ 必杀独奏 · 静电无毛猫「毛毯电音 · 巨掌一指禅」！！',
          };
          ctx.fillStyle = cut.kind === 'mage' ? '#72efdd' : cut.kind === 'assassin' ? '#ff4d6d' : '#ffd166';
          ctx.fillText(cutTitles[cut.kind] || '🔥 必杀独奏！！', logicalW / 2, 18);
        } else if (this.activeSkySlam) {
          const slam = this.activeSkySlam;
          slam.progress = Math.min(1, slam.progress + dt / slam.duration);
          if (slam.progress >= 1) {
            this.activeSkySlam = null;
            this._resolveSkySlamImpact(slam);
          }
        } else if (this.activeShadowUlt) {
          this._updateShadowUlt(dt);
        } else if (this.activeMageUlt) {
          this._updateMageUlt(dt);
        } else {
          // Resolve queued Smart 1-Click Move + Attack strike right as the cat lands!
          if (this.pendingAutoAttack) {
            this.pendingAutoAttack.timer -= dt;
            if (this.pendingAutoAttack.timer <= 0) {
              const { unit, target } = this.pendingAutoAttack;
              this.pendingAutoAttack = null;
              if (unit && unit.alive && target && target.alive && this.phase === 'fighting') {
                this._executeUnitBasicAttack(unit, target);
                this._decayPlayerTension(unit, Math.round(9 * unit.decayMult));
              }
              if (this.phase === 'fighting' && unit && unit.alive) {
                this._completePlayerTurn(unit);
              }
            }
          }
          this._stepTimeline(dt);
        }
      }

      // Step active Mid-Battle Emergency Crank winding session!
      if (this.crankMode === 'winding' && this.crankSession && this.crankTarget) {
        const s = this.crankSession;
        const elapsed = performance.now() - s.startTime;
        s.progress = Math.min(1, elapsed / s.clickAtMs);

        const tickStep = Math.floor(elapsed / 165);
        if (tickStep > s.lastTickStep && elapsed < s.clickAtMs) {
          s.lastTickStep = tickStep;
          this.audio.playEmergencyCrankTick(s.progress);
        }
        if (!s.clickTriggered && elapsed >= s.clickAtMs) {
          s.clickTriggered = true;
          this.audio.playSkillReady();
          this._spawnParticles(this.crankTarget.x, this.crankTarget.y - 10, 14, ['#ffffff', '#ffd166', '#ff2e4c'], 1.8, 4.8, 4.5, 0.03);
        }
        if (elapsed > s.clickAtMs + s.windowMs) {
          this.releaseEmergencyCrank();
        }
      }

      const isTutSlowMo = this.isTutorialBattle && this.tutTen && this.tutTen.stage === 'drag_ult';
      const simDt = isTutSlowMo
        ? dt * 0.08
        : this.bulletTimeActive || this.crankMode === 'winding'
        ? dt * 0.15
        : this.activeSkySlam
        ? dt * 0.25
        : this.activeUltCutIn
        ? dt * 0.04
        : this.activeShadowUlt || this.activeMageUlt
        ? dt * 0.14
        : dt;
      if (this.screenFlash) {
        this.screenFlash.alpha -= dt * this.screenFlash.decay;
        if (this.screenFlash.alpha <= 0) this.screenFlash = null;
      }
      this.shake = Math.max(0, this.shake - dt * 26);
      this.beatFlash = Math.max(0, this.beatFlash - dt * 5);
      this.actionBarNudge = Math.max(0, this.actionBarNudge - dt * 3.8);
      this._updateAlleyVisuals(simDt);
      this._updateLivingRoom(dt, simDt);

      // Animate dropped Golden Gears on tabletop
      this.goldGears.forEach((g) => {
        if (g.animT < 1) g.animT = Math.min(1, g.animT + dt * 3.2);
        g.spin += simDt * 3.4;
      });

      // Smooth unit motion & live tension-coupled clockwork animation (+ Scheme-4 Living Room rug fiber parting!)
      const isLivingRug = this.getEffectiveSceneId() === 'living_room';
      this.units.forEach((u) => {
        if (!u.alive) return;
        const prevRx = u.renderX;
        const prevRy = u.renderY;
        if (u !== this.draggingUnit) {
          u.renderX += (u.x - u.renderX) * Math.min(1, simDt * 15);
          u.renderY += (u.y - u.renderY) * Math.min(1, simDt * 15);
        }
        if (isLivingRug && !this._isUnitRidingVacuum(u)) {
          const rdx = u.renderX - prevRx;
          const rdy = u.renderY - prevRy;
          const rDist = Math.hypot(rdx, rdy);
          if (rDist > 0.35) {
            this._disturbLivingRug(u.renderX, u.renderY, rdx, rdy, rDist / Math.max(0.001, simDt), false);
          }
        }
        u.lungeX *= Math.pow(0.001, simDt);
        u.lungeY *= Math.pow(0.001, simDt);
        u.hitFlash = Math.max(0, u.hitFlash - simDt * 5);
        u.xrayTimer = Math.max(0, (u.xrayTimer || 0) - dt);
        u.moveSweatTimer = Math.max(0, (u.moveSweatTimer || 0) - dt);
        u.slamSquashTimer = Math.max(0, (u.slamSquashTimer || 0) - dt);
        if (u.tensionDeltaCue) {
          u.tensionDeltaCue.timer -= dt;
          if (u.tensionDeltaCue.timer <= 0) u.tensionDeltaCue = null;
        }
        u.actGlow = Math.max(0, (u.actGlow || 0) - simDt * 3.0);
        if (u.team === 'player') {
          const isTankAiming = this.aimingUnit === u && u.skillKind === 'tank';
          const isShadowAiming = this.aimingUnit === u && u.skillKind === 'assassin';
          const isMageAiming = this.aimingUnit === u && u.skillKind === 'mage';
          if (isTankAiming || isShadowAiming || isMageAiming) {
            u.skillCharge = Math.min(1, (u.skillCharge || 0) + dt * 7.5);
            u.keyAngle += dt * (isMageAiming ? 26 : isShadowAiming ? 20 : 15);
            u.tailPhase += dt * (isShadowAiming || isMageAiming ? 22 : 18);
          } else {
            if ((u.skillCharge || 0) > 0) {
              u.skillCharge = Math.max(0, u.skillCharge - dt * 9.5);
            }
            const tensionBoost = Math.max(0, (u.tension - 95) / 45);
            const spin = u.isSnapped ? 1.0 : 1.6 + tensionBoost * 7.8;
            u.keyAngle += simDt * spin;
            u.tailPhase += simDt * (3.0 + tensionBoost * 13);
          }
        }
      });

      // Physical non-piercing projectile step & live body-block interception!
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const pr = this.projectiles[i];
        const stepX = pr.vx * simDt;
        const stepY = pr.vy * simDt;
        pr.x += stepX;
        pr.y += stepY;
        pr.traveled += Math.hypot(stepX, stepY);

        // Check collision against ALL opposing living units -> frontline physically intercepts!
        let collided = null;
        for (const u of this.units) {
          if (!u.alive || u.team === pr.attacker.team) continue;
          if (Math.hypot(pr.x - u.x, pr.y - u.y) <= u.radius + 5) {
            collided = u;
            break;
          }
        }

        if (collided) {
          const wasIntercepted = pr.intendedTarget && collided !== pr.intendedTarget;
          this._spawnEffect({ type: 'ring', x: pr.x, y: pr.y, maxR: 34, color: wasIntercepted ? '#7dd3fc' : pr.color, life: 0.24 });
          if (wasIntercepted) {
            this._spawnFloatText(collided.x, collided.y - 44, '🛡️ 挡下弹道!', '#7dd3fc', 13);
          }
          // Brass Buckler Relic: blocking or tanking an enemy projectile grants +28 shield & reflects 60% damage!
          if (collided.team === 'player' && this.hasRelic('brass_buckler')) {
            collided.shield += 28;
            collided.shieldGranted += 28;
            this._spawnFloatText(collided.x, collided.y - 58, '🛡️ +28盾 反弹!', '#ffd166', 13);
            if (pr.attacker && pr.attacker.alive) {
              const reflDmg = Math.max(8, Math.round(pr.dmg * 0.6));
              this._spawnEffect({ type: 'bolt', x1: collided.x, y1: collided.y, x2: pr.attacker.x, y2: pr.attacker.y, color: '#ffd166', life: 0.34 });
              this._applyDamage(collided, pr.attacker, reflDmg, '#ffd166', true);
            }
            this.onRelicTrigger('brass_buckler');
          }
          const killed = this._applyDamage(pr.attacker, collided, pr.dmg, pr.attacker.team === 'player' ? '#f8fafc' : '#fca5a5', false);
          // Plan D: High-tension ranged shots (>=125%) also loosen enemy clockwork springs!
          if (!killed && pr.attacker && pr.attacker.team === 'player' && collided.team === 'enemy' && collided.alive && (pr.attackerTension || 100) >= 125) {
            this._loosenEnemySpring(collided, 6);
          }
          this.projectiles.splice(i, 1);
          this._checkWinLoss();
          this.onSkillBarChanged(this.getPlayerUnits());
        } else if (pr.traveled >= pr.maxDist || !this.isInsideArena(pr.x, pr.y)) {
          this.projectiles.splice(i, 1);
        }
      }

      for (let i = this.effects.length - 1; i >= 0; i--) {
        const ef = this.effects[i];
        ef.life -= ef.realTime ? dt : simDt;
        if (ef.life <= 0) this.effects.splice(i, 1);
      }

      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.x += pt.vx * (this.bulletTimeActive ? 0.15 : 1);
        pt.y += pt.vy * (this.bulletTimeActive ? 0.15 : 1);
        pt.vy += pt.gravity * (this.bulletTimeActive ? 0.15 : 1);
        pt.life -= pt.decay * (this.bulletTimeActive ? 0.15 : 1);
        if (pt.life <= 0) this.particles.splice(i, 1);
      }

      for (let i = this.floatTexts.length - 1; i >= 0; i--) {
        const ft = this.floatTexts[i];
        ft.y += ft.vy * (this.bulletTimeActive ? 0.15 : 1);
        ft.life -= 0.018 * (this.bulletTimeActive ? 0.15 : 1);
        if (ft.life <= 0) this.floatTexts.splice(i, 1);
      }
    }

    // --- Canvas Renderer (Vintage Wooden Felt Clockwork Tabletop!) ---

    render(now) {
      if (!this.active) return;
      const ctx = this.ctx;
      const dpr = this.canvas._dpr || 1;
      const logicalW = this.getLogicalWidth();
      const logicalH = this.getLogicalHeight();
      const cam = this._getAlleyCutsceneCamera(logicalW, logicalH);
      this._cutsceneCinemaAmt = cam.active ? cam.cinemaAmt : 0;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.save();

      // Outer dark workbench background
      ctx.fillStyle = '#141222';
      ctx.fillRect(0, 0, logicalW, logicalH);

      // Apply Midnight Alley full-noise cutscene camera zoom + screen shake!
      ctx.save();
      if (this.shake > 0.2) {
        ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
      }
      if (cam.active) {
        ctx.translate(logicalW / 2, logicalH / 2);
        ctx.scale(cam.zoom, cam.zoom);
        ctx.translate(-cam.focusX, -cam.focusY);
      }

      // Compact 1-line dynamic header & top timeline (fade smoothly out during Window 5 close-up!)
      const hudAlpha = cam.active ? Math.max(0, 1 - cam.cinemaAmt * 1.85) : 1;
      if (hudAlpha > 0.02) {
        ctx.save();
        ctx.globalAlpha = hudAlpha;
        const stage = this.enemies.getStage(this.stageNum);
        ctx.textAlign = 'center';
        ctx.font = 'bold 13px "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif';
        if (this.isTutorialBattle && this.tutTen) {
          const tt = this.tutTen;
          const stageMsg =
            tt.stage === 'intro'
              ? '🌙 深夜巷道 · 实战教学「我要打十个！」'
              : tt.stage === 'mouse_flee'
              ? '💨 第 1 回合：面前老鼠敏捷更高，先手溜走了！（第 2 回合轮到橘猫！）'
              : tt.stage === 'gear'
              ? '🌙 深夜巷道 · 第 2 回合：点击金齿轮，追上去顺手补回移动耗掉的活力！'
              : tt.stage === 'chase_gear'
              ? '💦 移动耗活力 ▼ → ⚙️ 吃齿轮活力回升 ▲！'
              : tt.stage === 'attack'
              ? '🌙 深夜巷道 · 点击面前老鼠，一巴掌拍飞！'
              : tt.stage === 'charge'
              ? '⚠️ 剩下的九只老鼠集体冲锋了！！'
              : tt.stage === 'drag_ult'
              ? this.aimingUnit
                ? '🔥 橘猫蓄力待发！瞄准鼠群——松手瞬移腾空一屁股坐下去！'
                : '⏱️ 时间放慢！拖动下方【橘猫大招】到鼠群上空！'
              : tt.stage === 'slam_drop'
              ? '🔥 泰山压顶！！'
              : '💥 10 HIT!! 全 部 搞 定 · 实战毕业！';
          ctx.fillStyle = tt.stage === 'drag_ult' || tt.stage === 'finale' ? '#ffd166' : '#e2e8f0';
          ctx.fillText(stageMsg, logicalW / 2, 18);
        } else if (this.activeUltCutIn) {
          const cut = this.activeUltCutIn;
          const cutTitles = {
            tank: '🥁🔥 必杀独奏 · 铁皮橘猫「圆肚敲锣 · 泰山压顶」！！',
            assassin: cut.isFastChain
              ? `🌙🔥 极速连斩 ×${cut.chainCount} · 猩红猫眼一闪！！`
              : '🌙🎵 必杀独奏 · 影爪黑猫「关灯棘轮 · 暗影背刺」！！',
            mage: '🧶⚡ 必杀独奏 · 静电无毛猫「毛毯电音 · 巨掌一指禅」！！',
          };
          ctx.fillStyle = cut.kind === 'mage' ? '#72efdd' : cut.kind === 'assassin' ? '#ff4d6d' : '#ffd166';
          ctx.fillText(cutTitles[cut.kind] || '🔥 必杀独奏！！', logicalW / 2, 18);
        } else if (this.activeSkySlam) {
          ctx.fillStyle = '#ffd166';
          ctx.fillText(`🔥 泰山压顶！！【${this.activeSkySlam.unit.name}】从天而降！`, logicalW / 2, 18);
        } else if (this.activeShadowUlt) {
          const cnt = this.activeShadowUlt.chainCount || 1;
          ctx.fillStyle = '#ff4d6d';
          ctx.fillText(
            cnt > 1
              ? `🌙🔥 暗影关灯 · 连斩 ×${cnt} · 发条弹跳背刺！！`
              : '🌙🕳️ 暗影关灯 · 发条弹跳背刺！！',
            logicalW / 2,
            18
          );
        } else if (this.activeMageUlt) {
          ctx.fillStyle = '#72efdd';
          ctx.fillText('🧶⚡ 毛毯狂蹭 · 终极静电一指禅！！', logicalW / 2, 18);
        } else if (this.crankMode === 'winding' && this.crankTarget) {
          ctx.fillStyle = this.crankSession?.clickTriggered ? '#ff4d6d' : '#ffd166';
          ctx.fillText(
            this.crankSession?.clickTriggered
              ? `🔥 咔嚓!! 立刻松手完成【${this.crankTarget.name}】应急爆发补弦!`
              : `🔧 正在给【${this.crankTarget.name}】应急补弦：按住蓄力，听/见咔嚓瞬间松手！`,
            logicalW / 2,
            18
          );
        } else if (this.crankMode === 'select') {
          ctx.fillStyle = '#ffd166';
          ctx.fillText(
            `🔧 应急摇把就绪（余气 ${Math.round(this.getStamina())}）：按住任意我方猫猫不放开始现场补弦 ｜ 右键/ESC 取消`,
            logicalW / 2,
            18
          );
        } else if (this.bulletTimeActive && this.aimingUnit) {
          const au = this.aimingUnit;
          if (this.aimIsChainRecast) {
            ctx.fillStyle = '#ff4d6d';
            ctx.fillText(
              `🔥 【${au.name}】击杀连斩 ×${this.aimChainCount}！点击任意敌人立刻再释放 ｜ 点下方取消 / 右键 / ESC`,
              logicalW / 2,
              18
            );
          } else {
            const availExcess = Math.max(0, au.tension - au.floorTension);
            const dump = Math.min(15, availExcess);
            const odTxt =
              dump > 0
                ? au.lockCharges > 0
                  ? ` ｜ 🔒锁扣白嫖过载 +${Math.round(dump * 2)}%威`
                  : ` ｜ 💥过载放弦 -${dump}% → +${Math.round(dump * 2)}%威`
                : '';
            const tqTxt = this.hasRelic('peak_torque_amp')
              ? ` ｜ 🎚️趁紧×${Math.max(1.0, au.tension / 100).toFixed(2)}`
              : '';
            ctx.fillStyle = '#ffd166';
            ctx.fillText(`⏱ 插队大招【${au.name}】⚙️${au.tension}%${odTxt}${tqTxt}（右键/ESC取消）`, logicalW / 2, 18);
          }
        } else if (this.activePlayerTurnUnit) {
          const u = this.activePlayerTurnUnit;
          const atkIcon = u.isRanged ? '🎯' : '⚔️';
          if (this.playerTurnAction === 'mesh') {
            ctx.fillStyle = '#72efdd';
            ctx.fillText(
              `⚙️ 【${u.roleIcon} ${u.name}】齿轮传弦（⚙️${u.tension}%）：点金圈友猫传导张力（不超对方初始张力）｜ 右键/ESC 返回`,
              logicalW / 2,
              18
            );
          } else if (this.turnMoveLeft > 0 && this.turnActionLeft > 0) {
            ctx.fillStyle = '#e2e8f0';
            ctx.fillText(
              `🎯 【${u.roleIcon} ${u.name}】双槽就绪（👟+${atkIcon} · ⚙️${u.tension}%）：点空地走位 ｜ 点敌人直击或一键走A ｜ 空格蓄势`,
              logicalW / 2,
              18
            );
          } else if (this.turnActionLeft > 0) {
            ctx.fillStyle = '#ffd166';
            ctx.fillText(
              `${atkIcon} 【${u.roleIcon} ${u.name}】可继续出招（攻${u.atk} · ⚙️${u.tension}%）：点橙圈敌人攻击 / ⚙️传弦 ｜ 空格蓄势回弦`,
              logicalW / 2,
              18
            );
          } else {
            ctx.fillStyle = '#7dd3fc';
            ctx.fillText(
              `👟 【${u.roleIcon} ${u.name}】已出招 · 还可走位（⚙️${u.tension}%）：点蓝圈拉扯/捡齿轮/躲拖鞋，或点【⏭ 结束】/空格`,
              logicalW / 2,
              18
            );
          }
        } else if (this.phase === 'prep') {
          ctx.fillStyle = '#fde68a';
          const sc = this.getEffectiveSceneId();
          ctx.fillText(
            sc === 'alley'
              ? `${stage.name} · 深夜巷道：攻/技累计噪音点亮 5 扇窗，满噪二楼落物（可走位躲避或诱敌吃砸）`
              : sc === 'living_room'
              ? `${stage.name} · 客厅地毯：踩毛绒毯移距 -20%，点扫地机可免费搭便车，路径敌怪将被横冲撞飞`
              : `${stage.name} · 左侧自由拖放摆位（战前省气可留作战斗中「应急摇把」现场补弦）`,
            logicalW / 2,
            18
          );
        } else {
          ctx.fillStyle = stage.isBossStage ? '#ff4d6d' : '#cbd5e1';
          const sc = this.getEffectiveSceneId();
          const vacTurbo = sc === 'living_room' && this.livingState?.vacuum?.turboCharges > 0;
          ctx.fillText(
            sc === 'alley'
              ? `${stage.name} · 深夜巷道：噪音 ${Math.round(this.alleyState.noise)}%（移动/传弦/待机可收声 ｜ 满噪按顶部预警躲避）`
              : sc === 'living_room'
              ? vacTurbo
                ? `${stage.name} · 客厅地毯：扫地机涡轮充能 ×${this.livingState.vacuum.turboCharges}（高速撞飞 +10 伤，点扫地机搭便车无视减速）`
                : `${stage.name} · 客厅地毯：踩毯移距 -20% ｜ 点扫地机免费搭便车绕后 ｜ 抢先拾取金齿轮`
              : `${stage.name} · 行动松弦保底 ｜ 破盾/击杀掉金齿轮 ｜ 速通高余弦返气力`,
            logicalW / 2,
            18
          );
        }

        // 1. Top Scrolling Intent Timeline
        this._renderIntentTimeline(ctx, now);
        ctx.restore();
      }

      // 2. Arena Backdrop (Midnight Residential Alleyway OR Vintage Walnut & Felt Tabletop!)
      this._renderArenaBackdrop(ctx, now);

      // 2b. Collectible Dropped Golden Gears on the ground (drawn AFTER deep shag pile in Living Room so always gleaming!)
      const isLivingLayout = this.getEffectiveSceneId() === 'living_room';
      if (this.goldGears.length > 0 && !isLivingLayout) {
        this._renderGoldGears(ctx, now);
      }

      // 2b2. Plan A Tutorial: Scattered gears, coiled springs & brass screws resting on alley ground!
      if (this.isTutorialBattle && this.tutTen && this.tutTen.scatteredParts.length > 0) {
        this._renderTutorialScatteredParts(ctx);
      }

      // 2c. Scene-specific ground layer (Midnight Alley noise/hazards OR Living Room under-pile shadow trenches!)
      if (this.getEffectiveSceneId() === 'alley') {
        this._renderAlleyGroundLayer(ctx, now);
      } else if (isLivingLayout) {
        this._renderLivingRugLayer(ctx, now);
      }

      // 3. Active Player Turn Interactive Overlay (in Living Room, drawn cleanly AFTER deep carpet tufts so move/attack rings are crystal clear!)
      if (
        !isLivingLayout &&
        !cam.active &&
        this.phase === 'fighting' &&
        this.activePlayerTurnUnit &&
        !this.pendingAutoAttack &&
        !this.bulletTimeActive &&
        !this._isUltAnimActive() &&
        this.crankMode === 'idle'
      ) {
        this._renderPlayerTurnOverlay(ctx, this.activePlayerTurnUnit, now);
      }

      // 4. Delayed Static Fur Cloud zones (ground footprint) & ground flashes
      this.delayedZones.forEach((dz) => {
        const pulse = 0.5 + 0.5 * Math.sin(now * 0.018);
        ctx.fillStyle = `rgba(114, 239, 221, ${0.18 + 0.10 * pulse})`;
        ctx.beginPath();
        ctx.arc(dz.x, dz.y, dz.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#72efdd';
        ctx.lineWidth = 2.4;
        ctx.setLineDash([7, 5]);
        ctx.lineDashOffset = -(now * 0.05);
        ctx.stroke();
        ctx.setLineDash([]);
      });

      this.effects.forEach((ef) => {
        const alpha = Math.max(0, ef.life / ef.maxLife);
        if (ef.type === 'circleFlash') {
          ctx.fillStyle = ef.color;
          ctx.globalAlpha = alpha * 0.36;
          ctx.beginPath();
          ctx.arc(ef.x, ef.y, ef.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        } else if (ef.type === 'bandBeam') {
          ctx.fillStyle = ef.color;
          ctx.globalAlpha = alpha * 0.4;
          ctx.fillRect(ARENA.x, ef.y - ef.h / 2, ARENA.w, ef.h);
          ctx.globalAlpha = 1;
        } else if (ef.type === 'groundCracks') {
          // Exaggerated radial ground tremor fracture lines under Tinplate Orange Cat's giant slam!
          ctx.save();
          ctx.translate(ef.x, ef.y);
          ctx.globalAlpha = Math.min(1, alpha * 1.45);
          const rad = ef.r || 120;
          for (let i = 0; i < 8; i++) {
            const ang = (i * Math.PI * 2) / 8 + (i % 2) * 0.16;
            const len = rad * (0.68 + (i % 3) * 0.16);
            const mx = Math.cos(ang) * len * 0.48 + Math.cos(ang + 1.4) * 10;
            const my = (Math.sin(ang) * len * 0.48 + Math.sin(ang + 1.4) * 6) * 0.46;
            const ex = Math.cos(ang) * len;
            const ey = Math.sin(ang) * len * 0.46;
            ctx.strokeStyle = '#0c0a18';
            ctx.lineWidth = 5.5;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(mx, my);
            ctx.lineTo(ex, ey);
            ctx.stroke();
            ctx.strokeStyle = ef.color || '#ffd166';
            ctx.lineWidth = 2.2;
            ctx.stroke();
          }
          ctx.restore();
        }
      });

      // 5. Bullet-Time Freeform Circular AoE Aiming Overlay (or Plan A Slow-Mo / Permanent Orange Cat Sky-Slam Shadow!)
      if (this.isTutorialBattle && this.tutTen && (this.tutTen.slowMo > 0.02 || this.tutTen.stage === 'slam_drop')) {
        this._renderTutorialSlowMoAndShadow(ctx, now);
      } else if (this.activeSkySlam) {
        const slam = this.activeSkySlam;
        // Subtle dramatic contrast darkening as Orange Cat plummets from the sky!
        const dim = 0.24 * (1 - slam.progress * 0.45);
        ctx.fillStyle = `rgba(10, 12, 30, ${dim})`;
        ctx.fillRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
        this._renderSkySlamGroundShadow(
          ctx,
          { x: slam.targetX, y: slam.targetY },
          slam.aoeR,
          slam.progress,
          true,
          false,
          slam.unit,
          now
        );
      } else if (this.activeShadowUlt) {
        this._renderShadowUltGround(ctx, this.activeShadowUlt, now);
      } else if (this.bulletTimeActive && this.aimingUnit) {
        ctx.fillStyle = 'rgba(10, 9, 26, 0.48)';
        ctx.fillRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);

        if (this.aimPoint) {
          if (this.aimingUnit.skillKind === 'tank') {
            this._renderSkySlamGroundShadow(
              ctx,
              this.aimPoint,
              this.getSkillAoERadius(this.aimingUnit),
              0,
              false,
              true,
              this.aimingUnit,
              now
            );
          } else if (this.aimingUnit.skillKind === 'assassin') {
            this._renderShadowAimGround(ctx, this.aimingUnit, now);
          } else if (this.aimingUnit.skillKind === 'mage') {
            this._renderMageAimGround(ctx, this.aimingUnit, now);
          } else {
            const r = this.getSkillAoERadius(this.aimingUnit);
            const col = this.aimingUnit.skillTier >= 3 ? '#ff2e4c' : '#ffd166';
            ctx.fillStyle = this.aimingUnit.skillTier >= 3 ? 'rgba(255, 46, 76, 0.26)' : 'rgba(255, 209, 102, 0.24)';
            ctx.beginPath();
            ctx.arc(this.aimPoint.x, this.aimPoint.y, r, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = col;
            ctx.lineWidth = 3;
            ctx.stroke();

            ctx.strokeStyle = col;
            ctx.lineWidth = 2.5;
            ctx.setLineDash([7, 5]);
            ctx.beginPath();
            ctx.moveTo(this.aimingUnit.renderX, this.aimingUnit.renderY);
            ctx.lineTo(this.aimPoint.x, this.aimPoint.y);
            ctx.stroke();
            ctx.setLineDash([]);
          }
        }
      }

      // 6. Draw all living units sorted by Y depth (In Living Room: TRUE 2.5D Y-interleaved with tall Scheme-D rug rows so foreground shag occludes paws & ankles!)
      const tutSkyAirborne = this.isTutorialBattle && this.tutTen && this.tutTen.stage === 'slam_drop';
      const regularSkyUnit = this.activeSkySlam ? this.activeSkySlam.unit : null;
      const hiddenShadowUltUnit =
        this.activeShadowUlt && !this.activeShadowUlt.impactResolved ? this.activeShadowUlt.unit : null;
      const isLivingScene = this.getEffectiveSceneId() === 'living_room' && this.livingState;
      const vac = isLivingScene ? this.livingState.vacuum : null;
      const sorted = this.units
        .filter(
          (u) =>
            u.alive &&
            !u.hiddenInIntro &&
            !(tutSkyAirborne && u.team === 'player') &&
            u !== regularSkyUnit &&
            u !== hiddenShadowUltUnit
        )
        .sort((a, b) => a.renderY - b.renderY);

      if (isLivingScene) {
        this._renderLivingInterleavedEntitiesAndPile(ctx, sorted, vac, now);
        // Render Living Room Vacuum patrol lane, Golden Gears & active player tactical rings crisply above the deep shag pile!
        this._renderLivingVacuumPathOverlay(ctx, now);
        if (this.goldGears.length > 0) {
          this._renderGoldGears(ctx, now);
        }
        if (
          !cam.active &&
          this.phase === 'fighting' &&
          this.activePlayerTurnUnit &&
          !this.pendingAutoAttack &&
          !this.bulletTimeActive &&
          !this._isUltAnimActive() &&
          this.crankMode === 'idle'
        ) {
          this._renderPlayerTurnOverlay(ctx, this.activePlayerTurnUnit, now);
        }
      } else {
        sorted.forEach((u) => {
          if (u === this.draggingUnit) return;
          this._drawUnit(ctx, u, u.renderX + u.lungeX, u.renderY + u.lungeY, now);
        });
      }
      if (this.draggingUnit) {
        this._drawUnit(ctx, this.draggingUnit, this.draggingUnit.renderX, this.draggingUnit.renderY, now);
      }

      // 6b. Permanent Sky-Drop Plunging Orange Cat & Shadow Cat 4-Proposal Ultimate Foreground VFX!
      if (this.activeSkySlam) {
        const slam = this.activeSkySlam;
        this._renderSkySlamCat(ctx, slam.unit, slam.targetX, slam.targetY, slam.progress, now);
      }
      if (this.bulletTimeActive && this.aimingUnit && this.aimingUnit.skillKind === 'assassin' && this.aimPoint) {
        this._renderShadowAimForeground(ctx, this.aimingUnit, now);
      }
      if (this.activeShadowUlt) {
        this._renderShadowUltForeground(ctx, this.activeShadowUlt, now);
      }
      if (this.bulletTimeActive && this.aimingUnit && this.aimingUnit.skillKind === 'mage' && this.aimPoint) {
        this._renderMageAimForeground(ctx, this.aimingUnit, now);
      }
      if (this.activeMageUlt) {
        this._renderMageUltForeground(ctx, this.activeMageUlt, now);
      }
      if (this.delayedZones.length > 0) {
        this._renderMageDelayedZonesForeground(ctx, now);
      }
      if (this.isTutorialBattle && this.tutTen) {
        if (tutSkyAirborne) {
          this._renderTutorialSkyCat(ctx, now);
        }
        if (this.tutTen.flyingMice.length > 0) {
          this._renderTutorialFlyingMice(ctx, now);
        }
      }

      // 7. Physical Projectiles & Foreground VFX
      this.projectiles.forEach((pr) => {
        ctx.fillStyle = pr.color;
        ctx.beginPath();
        ctx.arc(pr.x, pr.y, pr.size * 0.65, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(pr.x, pr.y, pr.size * 0.3, 0, Math.PI * 2);
        ctx.fill();
      });

      this.effects.forEach((ef) => {
        const alpha = Math.max(0, ef.life / ef.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        if (ef.type === 'bolt') {
          ctx.strokeStyle = ef.color;
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(ef.x1, ef.y1);
          ctx.lineTo((ef.x1 + ef.x2) / 2 + (Math.random() - 0.5) * 24, (ef.y1 + ef.y2) / 2 + (Math.random() - 0.5) * 24);
          ctx.lineTo(ef.x2, ef.y2);
          ctx.stroke();
        } else if (ef.type === 'dashLine') {
          ctx.strokeStyle = ef.color;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(ef.x1, ef.y1);
          ctx.lineTo(ef.x2, ef.y2);
          ctx.stroke();
        } else if (ef.type === 'clawArc') {
          ctx.translate(ef.x, ef.y);
          ctx.rotate(ef.angle || 0);
          ctx.strokeStyle = ef.color;
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(-8, 0, 24, -0.95, 0.95);
          ctx.stroke();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(-4, 0, 19, -0.75, 0.75);
          ctx.stroke();
        } else if (ef.type === 'slashX') {
          ctx.strokeStyle = ef.color;
          ctx.lineWidth = 5;
          const sz = 24;
          ctx.beginPath();
          ctx.moveTo(ef.x - sz, ef.y - sz);
          ctx.lineTo(ef.x + sz, ef.y + sz);
          ctx.moveTo(ef.x + sz, ef.y - sz);
          ctx.lineTo(ef.x - sz, ef.y + sz);
          ctx.stroke();
        } else if (ef.type === 'ring') {
          const r = ef.maxR * (1 - alpha * 0.65);
          ctx.strokeStyle = ef.color;
          ctx.lineWidth = 5 * alpha + 1;
          ctx.beginPath();
          ctx.arc(ef.x, ef.y, r, 0, Math.PI * 2);
          ctx.stroke();
        } else if (ef.type === 'takeoffBurst') {
          // Massive dramatic sky-piercing golden launch column where Orange Cat rockets skyward!
          const topY = ARENA.y;
          const colW = 34 + alpha * 38;
          const grad = ctx.createLinearGradient(ef.x, ef.y + 16, ef.x, topY);
          grad.addColorStop(0, 'rgba(255, 252, 224, 0.96)');
          grad.addColorStop(0.42, ef.color || '#ffd166');
          grad.addColorStop(1, 'rgba(255, 209, 102, 0.08)');
          ctx.fillStyle = grad;
          ctx.globalAlpha = alpha * 0.85;
          ctx.fillRect(ef.x - colW / 2, topY, colW, Math.max(20, ef.y + 16 - topY));

          // Crisp upward anime launch speedlines
          ctx.globalAlpha = alpha;
          ctx.strokeStyle = '#fffbeb';
          ctx.lineWidth = 3.2;
          for (let i = -3; i <= 3; i++) {
            const sx = ef.x + i * 10;
            const rise = (1 - alpha) * 130;
            ctx.beginPath();
            ctx.moveTo(sx, ef.y + 10 - rise);
            ctx.lineTo(sx, Math.max(topY, ef.y - 72 - rise));
            ctx.stroke();
          }
        } else if (ef.type === 'gearLink') {
          // Meshing golden gear bridge between two ally cats!
          ctx.strokeStyle = ef.color;
          ctx.lineWidth = 4 * alpha + 1;
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          ctx.moveTo(ef.x1, ef.y1);
          ctx.lineTo(ef.x2, ef.y2);
          ctx.stroke();
          ctx.setLineDash([]);
          const mx = (ef.x1 + ef.x2) / 2;
          const my = (ef.y1 + ef.y2) / 2;
          ctx.strokeStyle = '#72efdd';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(mx, my, 12 + (1 - alpha) * 14, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      });

      this.particles.forEach((pt) => {
        ctx.globalAlpha = Math.max(0, pt.life);
        ctx.fillStyle = pt.color;
        ctx.fillRect(Math.round(pt.x), Math.round(pt.y), Math.round(pt.size), Math.round(pt.size));
      });
      ctx.globalAlpha = 1;

      this.floatTexts.forEach((ft) => {
        ctx.globalAlpha = Math.max(0, ft.life);
        ctx.textAlign = 'center';
        ctx.font = `900 ${ft.size}px "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif`;
        ctx.fillStyle = '#090812';
        ctx.fillText(ft.text, ft.x + 2, ft.y + 2);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
      });
      ctx.globalAlpha = 1;

      // 7b. Midnight Alley airborne plunging slipper/debris layer (rendered over units & projectiles!)
      if (this.getEffectiveSceneId() === 'alley') {
        this._renderAlleyAirLayer(ctx, now);
        if (cam.active && this.alleyState.cutscene) {
          this._renderAlleyCutsceneForeground(ctx, this.alleyState.cutscene, now);
        }
      }

      // 7c. Full-Screen Impact Flash (high-contrast 1-2 frame punch on giant slams & lightning!)
      if (this.screenFlash && this.screenFlash.alpha > 0.01) {
        ctx.save();
        ctx.fillStyle = this.screenFlash.color || '#ffffff';
        ctx.globalAlpha = Math.min(0.75, this.screenFlash.alpha);
        ctx.fillRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
        ctx.restore();
      }

      // 7d. Unified Diagonal Anime Cut-In Solo Banner (方案 1: 6x magnified caster + signature Solo Riff!)
      if (this.activeUltCutIn) {
        this._renderUltCutIn(ctx, this.activeUltCutIn, now);
      }

      // 8. Floating Overhead Dual-Slot Command Dock (hidden in single-focus tutorial battle so zero clutter!)
      if (
        !cam.active &&
        !this.isTutorialBattle &&
        this.phase === 'fighting' &&
        this.activePlayerTurnUnit &&
        !this.pendingAutoAttack &&
        !this.bulletTimeActive &&
        !this._isUltAnimActive() &&
        this.crankMode === 'idle'
      ) {
        this._renderOverheadActionBar(ctx, this.activePlayerTurnUnit, now);
      }

      // 8b. Mid-Battle Emergency Crank Target Selection / Winding Overlay
      if (!cam.active && this.phase === 'fighting' && this.crankMode !== 'idle') {
        this._renderEmergencyCrankOverlay(ctx, now);
      }

      // 8c. Diegetic In-Canvas Onboarding Spotlights, Speech Bubbles & Finale for Plan A 「我要打十个！」!
      if (!cam.active && this.isTutorialBattle && this.tutTen) {
        this._renderTutorialSpotlight(ctx, now);
      }

      // Hover micro-tooltip on timeline tokens OR tabletop units during prep/fighting
      const inspectUnit = !cam.active
        ? this.hoverTimelineUnit || (this.phase === 'prep' && this.hoverUnit && !this.draggingUnit ? this.hoverUnit : null)
        : null;
      const inspectHazard = !cam.active && !inspectUnit && this.hoverHazardId
        ? this.alleyState.fallingHazards.find((h) => h.id === this.hoverHazardId) || null
        : null;
      if (inspectUnit) {
        const intent = this.computeUnitIntent(inspectUnit);
        const tensionTxt =
          inspectUnit.team === 'player'
            ? `⚙️${inspectUnit.tension}%(底${inspectUnit.floorTension}%)`
            : `⚙️${inspectUnit.tension}%`;
        const label = `${inspectUnit.roleIcon} ${inspectUnit.name} · HP ${inspectUnit.hp}/${inspectUnit.maxHp} · 攻${inspectUnit.atk} · 敏${inspectUnit.agi} · ${tensionTxt} · 下次：${intent.icon}${intent.label}`;
        ctx.font = 'bold 12px "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif';
        const tw = ctx.measureText(label).width + 18;
        const bx = Math.round(logicalW / 2 - tw / 2);
        const by = ARENA.y - 12;
        ctx.fillStyle = 'rgba(12, 11, 24, 0.96)';
        ctx.fillRect(bx, by, tw, 24);
        ctx.strokeStyle = inspectUnit.team === 'enemy' ? '#ef4444' : '#ffd166';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(bx, by, tw, 24);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#f8fafc';
        ctx.fillText(label, bx + tw / 2, by + 16);
      } else if (inspectHazard) {
        const stunNote = inspectHazard.stunTurns > 0 ? ' · 砸晕1回合' : '';
        const label = `${inspectHazard.icon} ${inspectHazard.name}高空坠落 · 伤害 ${inspectHazard.dmg} · 松弦-${inspectHazard.loosenSpring}%${stunNote} · 敌我不分（点 👟 移动躲避！）`;
        ctx.font = 'bold 12px "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif';
        const tw = ctx.measureText(label).width + 18;
        const bx = Math.round(logicalW / 2 - tw / 2);
        const by = ARENA.y - 12;
        ctx.fillStyle = 'rgba(28, 10, 18, 0.96)';
        ctx.fillRect(bx, by, tw, 24);
        ctx.strokeStyle = '#ff4d6d';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(bx, by, tw, 24);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fecdd3';
        ctx.fillText(label, bx + tw / 2, by + 16);
      } else if (!cam.active && !inspectUnit && this.getEffectiveSceneId() === 'living_room' && this.livingState?.hoverVacuum) {
        const vac = this.livingState.vacuum;
        const riderTxt = vac.rider && vac.rider.alive ? `正载着【${vac.rider.name}】免费巡航` : '空闲（走上去可免费搭便车！）';
        const turboTxt = vac.turboCharges > 0 ? ` · 🔥涡轮×${vac.turboCharges}(+10撞伤)` : '';
        const label = `🤖 巡逻扫地机器人 · ${riderTxt}${turboTxt} · 撞飞路径单位(22~44伤) · 空车会吸走金齿轮`;
        ctx.font = 'bold 12px "PingFang SC", "Microsoft YaHei", sans-serif';
        const tw = ctx.measureText(label).width + 18;
        const bx = Math.round(logicalW / 2 - tw / 2);
        const by = ARENA.y - 12;
        ctx.fillStyle = 'rgba(10, 22, 34, 0.96)';
        ctx.fillRect(bx, by, tw, 24);
        ctx.strokeStyle = vac.turboCharges > 0 ? '#fb923c' : '#38bdf8';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(bx, by, tw, 24);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#e0f2fe';
        ctx.fillText(label, bx + tw / 2, by + 16);
      }

      // Restore world camera transform before drawing screen-space cinema overlay!
      ctx.restore();

      if (cam.active) {
        this._renderAlleyCutsceneCinemaOverlay(ctx, logicalW, logicalH, cam, now);
      }

      ctx.restore();
    }

    _renderArenaBackdrop(ctx, now) {
      const sc = this.getEffectiveSceneId();
      if (sc === 'alley') {
        this._renderAlleyArena(ctx, now);
      } else if (sc === 'living_room') {
        this._renderLivingRoomArena(ctx, now);
      } else {
        this._renderTabletopArena(ctx, now);
      }
    }

    _renderLivingRoomArena(ctx, now) {
      const st = this.livingState;
      const vac = st ? st.vacuum : null;
      const floorY = ARENA.y + LIVING_WALL_H;
      const floorH = ARENA.h - LIVING_WALL_H;

      // 1. Cozy twilight wooden outer frame
      ctx.fillStyle = '#251e2c';
      ctx.fillRect(ARENA.x - 10, ARENA.y - 8, ARENA.w + 20, ARENA.h + 16);
      ctx.strokeStyle = '#6c5a75';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(ARENA.x - 10, ARENA.y - 8, ARENA.w + 20, ARENA.h + 16);

      // 2. Route-A HD-2D Twilight Cat-Lover Living Room Backdrop (Style D v2 calibrated 816x324!)
      const bgImg = BATTLE_ART.livingRoomBackdrop;
      if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
        ctx.drawImage(bgImg, ARENA.x, ARENA.y, ARENA.w, ARENA.h);
      } else {
        ctx.fillStyle = '#4c4660';
        ctx.fillRect(ARENA.x, ARENA.y, ARENA.w, LIVING_WALL_H);
        ctx.fillStyle = '#6e4e38';
        ctx.fillRect(ARENA.x, floorY, ARENA.w, floorH);
        ctx.fillStyle = '#4f6f7b';
        ctx.fillRect(ARENA.x + 60, ARENA.y + LIVING_RUG.topY, ARENA.w - 120, LIVING_RUG.botY - LIVING_RUG.topY);
      }

      // 3. Subtle pulsing cyan LED on the left Robot Vacuum Charging Dock!
      const dockLedX = ARENA.x + LIVING_DOCK.x - 10;
      const dockLedY = ARENA.y + LIVING_DOCK.y - 8;
      const ledPulse = 0.55 + 0.45 * Math.sin(now * 0.008);
      ctx.save();
      const ledColor = vac && vac.state === 'docked' ? `rgba(74, 222, 128, ${ledPulse})` : `rgba(56, 189, 248, ${ledPulse * 0.85})`;
      ctx.fillStyle = ledColor;
      ctx.beginPath();
      ctx.arc(dockLedX, dockLedY, 2.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 4. Compact Diegetic Status Pill tucked cleanly at top-right corner
      const pillX = ARENA.x + ARENA.w - 104;
      const pillY = ARENA.y + 6;
      const hasTurbo = vac && vac.turboCharges > 0;
      ctx.save();
      ctx.fillStyle = 'rgba(14, 16, 30, 0.82)';
      ctx.fillRect(pillX, pillY, 96, 22);
      ctx.strokeStyle = hasTurbo ? '#fb923c' : '#5e8896';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(pillX, pillY, 96, 22);
      ctx.textAlign = 'center';
      ctx.font = 'bold 11px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.fillStyle = hasTurbo ? '#fdba74' : '#bae6fd';
      ctx.fillText(hasTurbo ? `🔥 涡轮扫地机×${vac.turboCharges}` : '🧶 厚绒 -20%移距', pillX + 48, pillY + 15);
      ctx.restore();

      // 5. Subtle left/right territory tint during freeform Prep
      if (this.phase === 'prep') {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
        ctx.fillRect(ARENA.x, floorY + 8, ARENA.w / 2, floorH - 8);
        ctx.fillStyle = 'rgba(239, 68, 68, 0.06)';
        ctx.fillRect(ARENA.midX, floorY + 8, ARENA.w / 2, floorH - 8);

        ctx.strokeStyle = 'rgba(255, 209, 102, 0.44)';
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(ARENA.midX, floorY + 10);
        ctx.lineTo(ARENA.midX, ARENA.y + ARENA.h - 8);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.textAlign = 'left';
        ctx.font = 'bold 11px "PingFang SC", "Microsoft YaHei", sans-serif';
        ctx.fillStyle = 'rgba(186, 230, 253, 0.92)';
        ctx.fillText('我方客厅布阵区（踩毯 -20% 移距 · 可搭扫地机！）', ARENA.x + 14, floorY + 24);
        ctx.textAlign = 'right';
        ctx.fillStyle = 'rgba(252, 165, 165, 0.90)';
        ctx.fillText('敌方阵地', ARENA.x + ARENA.w - 14, floorY + 24);
      } else if (this.beatFlash > 0.05) {
        ctx.strokeStyle = `rgba(125, 211, 252, ${this.beatFlash * 0.14})`;
        ctx.lineWidth = 2;
        ctx.strokeRect(ARENA.x + 2, ARENA.y + 2, ARENA.w - 4, ARENA.h - 4);
      }

      ctx.strokeStyle = hasTurbo ? '#fb923c' : '#52657a';
      ctx.lineWidth = 2;
      ctx.strokeRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
    }

    /**
     * Scheme-D Deep-Pile Rug Base Layer (underneath units & interleaved tall shag rows!):
     * Draws subtle deep under-weave tint, deep parted shadow canyons / combed flat Robot Vacuum highway,
     * and the Robot Vacuum cyan dashed patrol preview corridor!
     */
    _renderLivingRugLayer(ctx, now) {
      const st = this.livingState;
      if (!st) return;

      // 1. Clipped Under-Pile Base & Deep Parted Canyon Trails
      ctx.save();
      this._clipLivingRugTrapezoid(ctx);

      // Subtle deep under-weave darkening so tall 17-21px lit plush tips pop with lush 3D depth!
      ctx.fillStyle = 'rgba(26, 44, 54, 0.24)';
      ctx.fillRect(ARENA.x, ARENA.y + LIVING_RUG.topY, ARENA.w, LIVING_RUG.botY - LIVING_RUG.topY);

      // 1a. Deep parted shadow canyons (cat wading) & crisp combed flat vacuum highways!
      st.rugTrails.forEach((tr) => {
        const a = _clamp01(tr.life / tr.maxLife);
        ctx.save();
        ctx.translate(tr.x, tr.y);
        ctx.rotate(tr.angle);
        if (tr.isVac) {
          ctx.fillStyle = `rgba(128, 174, 188, ${a * 0.42})`;
          ctx.fillRect(-5, -tr.r * 0.78, 10, tr.r * 1.56);
          ctx.fillStyle = `rgba(30, 50, 60, ${a * 0.36})`;
          ctx.fillRect(-5, -tr.r * 0.84, 10, 2.4);
          ctx.fillRect(-5, tr.r * 0.78, 10, 2.4);
        } else {
          // Deep dark shadow trench carved through the tall shag pile!
          ctx.fillStyle = `rgba(22, 38, 48, ${a * 0.54})`;
          ctx.beginPath();
          ctx.ellipse(0, 0, 10, tr.r * 0.62, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      });

      ctx.restore(); // end trapezoid rug clip
    }

    /**
     * Robot Vacuum Next Patrol Lane Preview (rendered crisply above the deep shag tufts!)
     */
    _renderLivingVacuumPathOverlay(ctx, now) {
      const st = this.livingState;
      if (!st) return;
      const vac = st.vacuum;
      if (this.phase === 'fighting' && vac && (vac.state === 'idle' || vac.state === 'sweeping')) {
        const tx = vac.state === 'sweeping' ? vac.targetX : vac.nextX;
        const ty = vac.state === 'sweeping' ? vac.targetY : vac.nextY;
        const dx = tx - vac.x;
        const dy = ty - vac.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 14) {
          const isTurbo = vac.turboCharges > 0;
          const baseCol = isTurbo ? '251, 146, 60' : '56, 189, 248';
          const ratio = vac.state === 'sweeping' ? 1 : _clamp01(vac.gauge / GAUGE_MAX);
          const ang = Math.atan2(dy, dx);

          ctx.save();
          // Faint sweep corridor band showing exact lateral ram width!
          ctx.strokeStyle = `rgba(${baseCol}, ${0.11 + ratio * 0.08})`;
          ctx.lineWidth = vac.radius * 1.75;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(vac.x, vac.y);
          ctx.lineTo(tx, ty);
          ctx.stroke();

          // Crisp animated dashed center line
          ctx.strokeStyle = `rgba(${baseCol}, ${0.62 + ratio * 0.34})`;
          ctx.lineWidth = st.hoverVacuum || ratio > 0.75 ? 2.8 : 2.2;
          ctx.setLineDash([7, 5]);
          ctx.lineDashOffset = -(now * 0.045);
          ctx.beginPath();
          ctx.moveTo(vac.x, vac.y);
          ctx.lineTo(tx, ty);
          ctx.stroke();
          ctx.setLineDash([]);

          // Subtle directional chevron midway along path
          const mx = (vac.x + tx) * 0.5;
          const my = (vac.y + ty) * 0.5;
          ctx.save();
          ctx.translate(mx, my);
          ctx.rotate(ang);
          ctx.strokeStyle = isTurbo ? '#fde047' : '#bae6fd';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(-6, -6);
          ctx.lineTo(3, 0);
          ctx.lineTo(-6, 6);
          ctx.stroke();
          ctx.restore();

          // Destination ring
          ctx.strokeStyle = `rgba(${baseCol}, ${0.65 + ratio * 0.32})`;
          ctx.lineWidth = 2.0;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.arc(tx, ty, 13, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        }
      }
    }

    _clipLivingRugTrapezoid(ctx) {
      ctx.beginPath();
      ctx.moveTo(ARENA.x + LIVING_RUG.topLeftX - 2, ARENA.y + LIVING_RUG.topY - 2);
      ctx.lineTo(ARENA.x + LIVING_RUG.topRightX + 2, ARENA.y + LIVING_RUG.topY - 2);
      ctx.lineTo(ARENA.x + LIVING_RUG.botRightX + 2, ARENA.y + LIVING_RUG.botY + 2);
      ctx.lineTo(ARENA.x + LIVING_RUG.botLeftX - 2, ARENA.y + LIVING_RUG.botY + 2);
      ctx.closePath();
      ctx.clip();
    }

    _drawSchemeDPlushTuft(ctx, tf, now = 0) {
      const bendAbs = Math.abs(tf.angle - tf.restAngle);
      const isParted = bendAbs > 0.24 || tf.flatten > 0.22;
      // Gentle cozy ambient breathing wave when resting (dims smoothly where Robot Vacuum flattens the pile!)
      const calm = Math.max(0, 1 - tf.flatten * 1.15);
      const wavePhase = now * 0.0021 + tf.x * 0.014 + tf.y * 0.020 + tf.tone * 1.4;
      const breathSway = Math.sin(wavePhase) * 0.085 * calm;
      const breathPuff = 1 + Math.sin(wavePhase * 0.85 + 0.9) * 0.055 * calm;

      const len = tf.len * breathPuff * (1 - tf.flatten * 0.60);
      const ang = tf.angle + breathSway;
      const tipX = tf.x + Math.sin(ang) * len;
      const tipY = tf.y - Math.cos(ang) * len;
      const ctrlX = (tf.x + tipX) * 0.5 + Math.sin(ang) * 2.8;
      const ctrlY = (tf.y + tipY) * 0.5 + 1.8;

      // Harmonious cozy Style D v2 slate-teal shag palette (soft plush when idle; brightens cleanly when parted!)
      const rootCol = '#35505b';
      const midCol = tf.tone > 0.5 ? '#4f707d' : '#466572';
      const tipCol = isParted ? '#8fc3d2' : tf.tone > 0.5 ? '#668997' : '#5b7d8b';

      ctx.globalAlpha = isParted ? 0.96 : 0.84;
      ctx.lineCap = 'round';
      // 1. Soft root depth shadow
      ctx.strokeStyle = rootCol;
      ctx.lineWidth = tf.thick + 0.9;
      ctx.beginPath();
      ctx.moveTo(tf.x, tf.y + 1.2);
      ctx.quadraticCurveTo(ctrlX, ctrlY + 1.2, tipX, tipY + 1.2);
      ctx.stroke();
      // 2. Plush curved indoor shag stalk
      ctx.strokeStyle = midCol;
      ctx.lineWidth = tf.thick * 0.92;
      ctx.beginPath();
      ctx.moveTo(tf.x, tf.y);
      ctx.quadraticCurveTo(ctrlX, ctrlY, tipX, tipY);
      ctx.stroke();
      // 3. Soft rounded plush crown (catches bright highlight when parted!)
      ctx.fillStyle = tipCol;
      ctx.beginPath();
      ctx.arc(tipX, tipY, tf.thick * 0.46, 0, Math.PI * 2);
      ctx.fill();
      // 4. Secondary overlapping plush tuft for full cozy shag carpet volume
      if (tf.hasTwin) {
        const ang2 = ang + (tf.tone > 0.5 ? 0.28 : -0.28);
        const len2 = len * 0.74;
        ctx.strokeStyle = isParted ? '#7eb3c2' : '#537583';
        ctx.lineWidth = tf.thick * 0.68;
        ctx.beginPath();
        ctx.moveTo(tf.x + 2.0, tf.y);
        ctx.lineTo(tf.x + 2.0 + Math.sin(ang2) * len2, tf.y - Math.cos(ang2) * len2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    /**
     * True 2.5D Y-Depth Interleaved Render Pass:
     * Renders carpet rows BEHIND each cat/enemy -> renders the cat/enemy (sunk slightly into the rug!) ->
     * renders carpet rows IN FRONT OF their feet so tall 17-21px plush tufts physically wrap around & occlude paws/ankles!
     */
    _renderLivingInterleavedEntitiesAndPile(ctx, sortedUnits, vac, now) {
      const st = this.livingState;
      const rows = st.rugRows || [];

      // Build unified Y-sorted queue of Robot Vacuum + all living units (excluding draggingUnit)
      const entities = [];
      if (vac) {
        entities.push({ kind: 'vac', footY: vac.y + 7 });
      }
      sortedUnits.forEach((u) => {
        if (u === this.draggingUnit) return;
        const isRiding = Boolean(vac && vac.rider === u);
        // Rider sorts strictly just AFTER the Vacuum so it always sits cleanly on top!
        const footY = isRiding ? vac.y + 7.5 : u.renderY + 11;
        entities.push({ kind: 'unit', u, isRiding, footY });
      });
      entities.sort((a, b) => a.footY - b.footY);

      let entIdx = 0;
      let rowIdx = 0;

      const drawEntity = (ent) => {
        if (ent.kind === 'vac') {
          this._renderLivingVacuum(ctx, now);
        } else {
          const u = ent.u;
          const onRug = !ent.isRiding && this._isOnLivingRug(u.renderX, u.renderY + 11);
          // Sunk +3px deeper into the tall shag pile when walking; lifted -13px high & dry atop the Robot Vacuum!
          const yOffset = ent.isRiding ? -13 + Math.sin(now * 0.012) * 1.4 : onRug ? 3 : 0;
          this._drawUnit(ctx, u, u.renderX + u.lungeX, u.renderY + u.lungeY + yOffset, now);
        }
      };

      while (rowIdx < rows.length || entIdx < entities.length) {
        // 1. Draw all entities standing above the next carpet row
        const nextRowY = rowIdx < rows.length ? rows[rowIdx].y : Infinity;
        while (entIdx < entities.length && entities[entIdx].footY <= nextRowY) {
          drawEntity(entities[entIdx]);
          entIdx++;
        }

        // 2. Batch-draw all contiguous carpet rows before the next entity (single trapezoid clip per batch!)
        const nextEntY = entIdx < entities.length ? entities[entIdx].footY : Infinity;
        if (rowIdx < rows.length && rows[rowIdx].y < nextEntY) {
          ctx.save();
          this._clipLivingRugTrapezoid(ctx);
          while (rowIdx < rows.length && rows[rowIdx].y < nextEntY) {
            const tufts = rows[rowIdx].tufts;
            for (let i = 0; i < tufts.length; i++) {
              this._drawSchemeDPlushTuft(ctx, tufts[i], now);
            }
            rowIdx++;
          }
          ctx.restore();
        }
      }

      // 3. Draw floating plush fluff specks above the tall pile!
      if (st.rugFluffs.length > 0) {
        ctx.save();
        st.rugFluffs.forEach((f) => {
          const a = _clamp01(f.life / f.maxLife);
          ctx.fillStyle = `rgba(202, 236, 246, ${a * 0.9})`;
          ctx.fillRect(Math.round(f.x), Math.round(f.y), Math.round(f.size), Math.round(f.size));
        });
        ctx.restore();
      }
    }

    /**
     * Crisp 32-bit HD-2D Pixel Robot Vacuum Figurine (with dual spinning side brushes, cyan/turbo LED ring & bumper)!
     */
    _renderLivingVacuum(ctx, now) {
      const st = this.livingState;
      if (!st || !st.vacuum) return;
      const vac = st.vacuum;
      const isTurbo = vac.turboCharges > 0;
      const isSweeping = vac.state === 'sweeping' || vac.state === 'undocking';
      const bob = isSweeping ? Math.sin(now * 0.03) * 0.8 : 0;

      ctx.save();
      ctx.translate(Math.round(vac.x), Math.round(vac.y + bob));

      // 1. Soft dark contact shadow on the plush rug
      ctx.fillStyle = 'rgba(12, 20, 30, 0.44)';
      ctx.beginPath();
      ctx.ellipse(0, 7, vac.radius + 2, 12, 0, 0, Math.PI * 2);
      ctx.fill();

      // 2. Dual spinning pixel side-sweeper whiskers poking out from the front edge!
      const frontCos = Math.cos(vac.angle);
      const frontSin = Math.sin(vac.angle);
      const perpX = -frontSin;
      const perpY = frontCos;
      [-1, 1].forEach((side) => {
        const bx = frontCos * 12 + perpX * side * 14;
        const by = (frontSin * 12 + perpY * side * 14) * 0.62 + 3;
        ctx.save();
        ctx.translate(bx, by);
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1.4;
        for (let arm = 0; arm < 3; arm++) {
          const a = vac.brushSpin * side + (arm * Math.PI * 2) / 3;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a) * 6.5, Math.sin(a) * 4.2);
          ctx.stroke();
        }
        ctx.restore();
      });

      // 3. Lower dark slate bumper skirt
      ctx.fillStyle = '#141626';
      ctx.beginPath();
      ctx.ellipse(0, 3.5, vac.radius + 1, 12.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2d3748';
      ctx.beginPath();
      ctx.ellipse(0, 2.5, vac.radius - 0.5, 11.2, 0, 0, Math.PI * 2);
      ctx.fill();

      // 4. Brushed silver-white top deck
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.ellipse(0, -1, vac.radius - 2, 10.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.ellipse(0, 0, vac.radius - 6, 7.6, 0, 0, Math.PI * 2);
      ctx.fill();

      // 5. Glowing center lidar / status LED ring (cyan normal, crimson-amber when Turbo-charged!)
      const pulse = 0.72 + 0.28 * Math.sin(now * (isTurbo ? 0.024 : 0.01));
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.ellipse(0, -1.5, 7.2, 4.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isTurbo
        ? `rgba(251, 146, 60, ${pulse})`
        : vac.rider
        ? `rgba(74, 222, 128, ${pulse})`
        : `rgba(56, 189, 248, ${pulse})`;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.ellipse(0, -1.5, 5.2, 3.0, 0, 0, Math.PI * 2);
      ctx.stroke();

      // 6. Front bumper directional headlight dot
      const hx = frontCos * (vac.radius - 5);
      const hy = frontSin * 7 - 1;
      ctx.fillStyle = isTurbo ? '#ff4d6d' : '#38bdf8';
      ctx.beginPath();
      ctx.arc(hx, hy, 2.4, 0, Math.PI * 2);
      ctx.fill();

      // Bump / Turbo impact flash halo
      if (vac.bumpGlow > 0.05) {
        ctx.strokeStyle = `rgba(254, 240, 138, ${vac.bumpGlow * 0.9})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(0, 0, vac.radius + 5, 15, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Prep label when docked at left charger
      if (this.phase === 'prep' && vac.state === 'docked') {
        ctx.textAlign = 'center';
        ctx.font = 'bold 10.5px "PingFang SC", "Microsoft YaHei", sans-serif';
        ctx.fillStyle = '#090812';
        ctx.fillText('🤖 充电待机', 1, -15);
        ctx.fillStyle = '#7dd3fc';
        ctx.fillText('🤖 充电待机', 0, -16);
      }

      ctx.restore();
    }

    _renderAlleyArena(ctx, now) {
      const st = this.alleyState;
      const wallY = ARENA.y;
      const roadY = ARENA.y + ALLEY_WALL_H;
      const roadH = ARENA.h - ALLEY_WALL_H;
      const litCount = Math.min(5, Math.floor(st.noise / 20));
      const isAngry = st.angryTimer > 0;
      const cinemaAmt = this._cutsceneCinemaAmt || 0;
      const activeCs = st.cutscene;

      // 1. Outer midnight concrete/iron frame (fades cleanly during 2F upward camera pan!)
      if (cinemaAmt < 0.95) {
        ctx.save();
        ctx.globalAlpha = 1 - _clamp01(cinemaAmt * 1.4);
        ctx.fillStyle = '#181c2c';
        ctx.fillRect(ARENA.x - 10, ARENA.y - 8, ARENA.w + 20, ARENA.h + 16);
        ctx.strokeStyle = '#3b4563';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(ARENA.x - 10, ARENA.y - 8, ARENA.w + 20, ARENA.h + 16);
        ctx.restore();
      }

      // 2. Route-A HD-2D Midnight Residential Alleyway Backdrop (1st Floor + Alleyway!)
      const bgImg = BATTLE_ART.alleyBackdrop;
      if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
        ctx.drawImage(bgImg, ARENA.x, ARENA.y, ARENA.w, ARENA.h);
      } else {
        // Procedural fallback while image loads or in headless Node harness
        ctx.fillStyle = '#2a1d24';
        ctx.fillRect(ARENA.x, wallY, ARENA.w, ALLEY_WALL_H);
        ctx.fillStyle = '#182032';
        ctx.fillRect(ARENA.x, roadY, ARENA.w, roadH);
      }

      // 3. Pixel-Calibrated Live Dynamic 1st-Floor 5-Window Noise Meter Overlays!
      ALLEY_WINDOWS.forEach((win, i) => {
        const wx = ARENA.x + win.x;
        const wy = ARENA.y + win.y;
        const ww = win.w;
        const wh = win.h;
        const isLit = i < litCount;
        const isWarningWin = i === 3 && litCount >= 4 && !isAngry && !activeCs;
        const flash = st.windowFlash[i] || 0;

        if (!isLit) return;

        ctx.save();
        // Warm glowing amber / warning orange lit 1st-floor apartment window!
        const halo = ctx.createRadialGradient(wx + ww / 2, wy + wh / 2, 6, wx + ww / 2, wy + wh / 2, 46);
        halo.addColorStop(0, isWarningWin ? 'rgba(251, 146, 60, 0.44)' : 'rgba(253, 224, 71, 0.36)');
        halo.addColorStop(1, 'rgba(253, 224, 71, 0)');
        ctx.fillStyle = halo;
        ctx.fillRect(wx - 24, wy - 20, ww + 48, wh + 40);

        const paneGrad = ctx.createLinearGradient(wx, wy, wx, wy + wh);
        if (isWarningWin || (activeCs && i === 4)) {
          paneGrad.addColorStop(0, 'rgba(254, 215, 170, 0.92)');
          paneGrad.addColorStop(1, 'rgba(249, 115, 22, 0.88)');
        } else {
          paneGrad.addColorStop(0, 'rgba(254, 249, 195, 0.92)');
          paneGrad.addColorStop(1, 'rgba(234, 179, 8, 0.86)');
        }
        ctx.fillStyle = paneGrad;
        ctx.fillRect(wx + 2, wy + 2, ww - 4, wh - 4);

        // Crisp 4-pane window mullion bars matching the painted window frame
        ctx.fillStyle = 'rgba(42, 26, 22, 0.88)';
        ctx.fillRect(wx + Math.round(ww / 2) - 2, wy + 2, 4, wh - 4);
        ctx.fillRect(wx + 2, wy + Math.round(wh / 2) - 2, ww - 4, 4);

        // Switch-on bright flash pop!
        if (flash > 0.05) {
          ctx.fillStyle = `rgba(255, 255, 255, ${flash * 0.72})`;
          ctx.fillRect(wx - 3, wy - 3, ww + 6, wh + 6);
        }

        // Warm amber light spill onto the sidewalk below!
        const spill = ctx.createRadialGradient(wx + ww / 2, ARENA.y + 118, 4, wx + ww / 2, ARENA.y + 128, 56);
        spill.addColorStop(0, isWarningWin ? 'rgba(251, 146, 60, 0.24)' : 'rgba(250, 204, 21, 0.20)');
        spill.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = spill;
        ctx.fillRect(wx - 36, ARENA.y + 92, ww + 72, 64);

        // Blinking "!?" warning icon above 4th lit window!
        if (isWarningWin && Math.sin(now * 0.015) > -0.2) {
          ctx.textAlign = 'center';
          ctx.font = 'bold 12px "PingFang SC", sans-serif';
          ctx.fillStyle = '#090812';
          ctx.fillText('!?', wx + ww / 2 + 1, wy - 5);
          ctx.fillStyle = '#fef08a';
          ctx.fillText('!?', wx + ww / 2, wy - 6);
        }
        ctx.restore();
      });

      // 3b. Seamless 2nd-Floor Apartment Facade revealed above 1F during the upward cutscene pan!
      if (activeCs && cinemaAmt > 0.01) {
        this._renderAlleySecondFloor(ctx, bgImg, activeCs, cinemaAmt, now);
      } else if (isAngry) {
        // Post-cutscene lingering crimson light spill pouring DOWN from the 2nd floor above Window 5!
        const win5 = ALLEY_WINDOWS[ALLEY_CUTSCENE_WIN_IDX];
        const w5Cx = ARENA.x + win5.x + win5.w * 0.5;
        const pulse = 0.78 + 0.22 * Math.sin(now * 0.03);
        ctx.save();
        const topSpill = ctx.createRadialGradient(w5Cx, ARENA.y + 2, 6, w5Cx, ARENA.y + 10, 68);
        topSpill.addColorStop(0, `rgba(251, 146, 60, ${pulse * 0.52})`);
        topSpill.addColorStop(0.55, `rgba(239, 68, 68, ${pulse * 0.26})`);
        topSpill.addColorStop(1, 'rgba(239, 68, 68, 0)');
        ctx.fillStyle = topSpill;
        ctx.fillRect(w5Cx - 72, ARENA.y, 144, 72);

        // Crisp 2F comic anger badge peeking cleanly under the 2nd-floor cornice (left of the noise LED pill!)
        const bx = w5Cx - 19;
        const by = ARENA.y + 6 + Math.round(Math.sin(now * 0.028) * 1.5);
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(bx, by, 38, 19);
        ctx.strokeStyle = '#141626';
        ctx.lineWidth = 1.8;
        ctx.strokeRect(bx, by, 38, 19);
        ctx.textAlign = 'center';
        ctx.font = 'bold 11px "PingFang SC", "Microsoft YaHei", sans-serif';
        ctx.fillStyle = '#dc2626';
        ctx.fillText('2F 💢', bx + 19, by + 13);
        ctx.restore();
      }

      // 4. Compact Diegetic Noise LED Pill tucked cleanly at top-right corner (fades out cleanly during close-up!)
      const ledAlpha = 1 - _clamp01((this._cutsceneCinemaAmt || 0) * 2.2);
      if (ledAlpha > 0.02) {
        ctx.save();
        ctx.globalAlpha = ledAlpha;
        const meterX = ARENA.x + ARENA.w - 86;
        const meterY = wallY + 6;
        ctx.fillStyle = 'rgba(10, 12, 22, 0.84)';
        ctx.fillRect(meterX, meterY, 78, 22);
        ctx.strokeStyle = isAngry ? '#ff4d6d' : st.noise >= 70 ? '#fb923c' : '#475569';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(meterX, meterY, 78, 22);
        // Crisp pixel speaker / alert icon (replaces OS emoji 🔊 / 💢)
        const ix = meterX + 6;
        const iy = meterY + 5;
        if (isAngry) {
          ctx.fillStyle = '#ff4d6d';
          ctx.fillRect(ix + 2, iy, 2, 5);
          ctx.fillRect(ix + 2, iy + 7, 2, 2);
        } else {
          ctx.fillStyle = st.noise >= 70 ? '#fdba74' : '#cbd5e1';
          ctx.fillRect(ix, iy + 3, 2, 3);
          ctx.fillRect(ix + 2, iy + 2, 2, 5);
          ctx.fillRect(ix + 4, iy + 1, 1, 7);
          ctx.fillStyle = st.noise >= 70 ? '#fb923c' : '#7dd3fc';
          ctx.fillRect(ix + 7, iy + 2, 1, 5);
          if (st.noise >= 40) ctx.fillRect(ix + 9, iy + 1, 1, 7);
        }
        ctx.textAlign = 'left';
        ctx.font = isAngry
          ? 'bold 11px "PingFang SC", "Microsoft YaHei", sans-serif'
          : 'bold 11px "Silkscreen", "SF Mono", monospace';
        ctx.fillStyle = isAngry ? '#ff4d6d' : st.noise >= 70 ? '#fdba74' : '#e2e8f0';
        ctx.fillText(isAngry ? '满噪!' : `${Math.round(st.noise)}%`, meterX + 20, meterY + 13);
        for (let b = 0; b < 5; b++) {
          const segLit = isAngry || st.noise >= (b + 1) * 20;
          const segPart = !segLit && st.noise > b * 20;
          ctx.fillStyle = isAngry
            ? '#ff4d6d'
            : segLit
            ? b >= 3
              ? '#fb923c'
              : '#facc15'
            : segPart
            ? 'rgba(250, 204, 21, 0.38)'
            : '#1e293b';
          ctx.fillRect(meterX + 6 + b * 13, meterY + 17, 11, 3);
        }
        ctx.restore();
      }

      // 5. Subtle left/right territory tint during freeform Prep
      if (this.phase === 'prep') {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
        ctx.fillRect(ARENA.x, roadY + 16, ARENA.w / 2, roadH - 16);
        ctx.fillStyle = 'rgba(239, 68, 68, 0.06)';
        ctx.fillRect(ARENA.midX, roadY + 16, ARENA.w / 2, roadH - 16);

        ctx.strokeStyle = 'rgba(255, 209, 102, 0.42)';
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(ARENA.midX, roadY + 20);
        ctx.lineTo(ARENA.midX, ARENA.y + ARENA.h - 8);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.textAlign = 'left';
        ctx.font = 'bold 11px "PingFang SC", "Microsoft YaHei", sans-serif';
        ctx.fillStyle = 'rgba(125, 211, 252, 0.85)';
        ctx.fillText('我方巷道布阵区（随意拖放）', ARENA.x + 14, roadY + 34);
        ctx.textAlign = 'right';
        ctx.fillStyle = 'rgba(252, 165, 165, 0.85)';
        ctx.fillText('敌方阵地', ARENA.x + ARENA.w - 14, roadY + 34);
      } else if (this.beatFlash > 0.05) {
        ctx.strokeStyle = `rgba(250, 204, 21, ${this.beatFlash * 0.14})`;
        ctx.lineWidth = 2;
        ctx.strokeRect(ARENA.x + 2, ARENA.y + 2, ARENA.w - 4, ARENA.h - 4);
      }

      // Clean dark-slate inner border (fades out cleanly during 2F upward camera pan!)
      if (cinemaAmt < 0.75) {
        ctx.save();
        ctx.globalAlpha = 1 - _clamp01(cinemaAmt * 1.5);
        ctx.strokeStyle = isAngry ? '#ef4444' : '#475569';
        ctx.lineWidth = 2;
        ctx.strokeRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
        ctx.restore();
      }
    }

    /**
     * Seamless 2nd-Floor Apartment Facade composed directly above 1F during the upward cutscene pan:
     * Uses the exact painted brick & rainwater downpipe texture from alley_backdrop.jpg, framed by
     * starry midnight sky, rooftop eaves, a stone 2F floor-divider cornice, iron balcony guardrails,
     * a vintage 2F wall plaque, and the glowing 2F Window #5 with the angry woman's back silhouette!
     */
    _renderAlleySecondFloor(ctx, bgImg, cs, cinemaAmt, now) {
      const bldgX = ARENA.x + ALLEY_BLDG_X;
      const bldgW = ALLEY_BLDG_W;
      const top2F = ARENA.y + ALLEY_2F_TOP_OFFSET; // y = 7
      const win2FY = ARENA.y + ALLEY_2F_WIN_Y_OFFSET; // y = 34
      const alpha = _clamp01(cinemaAmt * 1.75);

      ctx.save();
      ctx.globalAlpha = alpha;

      // 1. Deep nocturnal starry midnight sky above the 2nd-floor roofline & flanking both building edges!
      const skyTop = top2F - 76;
      const skyGrad = ctx.createLinearGradient(0, skyTop, 0, ARENA.y + 4);
      skyGrad.addColorStop(0, '#0a0f1e');
      skyGrad.addColorStop(0.55, '#131c31');
      skyGrad.addColorStop(1, '#18233a');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(ARENA.x - 140, skyTop, ARENA.w + 280, ARENA.y - skyTop + 2);

      // Subtle twinkling nocturnal stars in the sky above the 2F roof & right alley gap
      const stars = [
        [540, -14, 1.4], [588, -6, 1.1], [642, -18, 1.5], [706, -9, 1.2],
        [774, -15, 1.4], [810, 18, 1.3], [830, 44, 1.1], [802, 62, 1.4],
        [462, -11, 1.2], [510, -20, 1.0], [755, -22, 1.2], [822, -4, 1.5],
      ];
      stars.forEach(([sx, sy, sr], idx) => {
        const tw = 0.45 + 0.55 * Math.sin(now * 0.004 + idx * 1.7);
        ctx.fillStyle = `rgba(226, 232, 240, ${tw * 0.65})`;
        ctx.fillRect(sx, sy, sr, sr);
      });

      // Distant dark silhouette neighboring rooftop on the far right alley sky
      ctx.fillStyle = '#0e1526';
      ctx.fillRect(bldgX + bldgW + 24, top2F + 28, 92, ARENA.y - (top2F + 28));
      ctx.fillStyle = '#1d2740';
      ctx.fillRect(bldgX + bldgW + 24, top2F + 28, 92, 2.5);

      // 2. Hand-painted 2nd-floor red-brick facade slice directly from alley_backdrop.jpg (x=67..748 only -> zero streetlamp duplication!)
      if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
        ctx.drawImage(
          bgImg,
          ALLEY_BLDG_X,
          ALLEY_2F_SLICE_Y,
          ALLEY_BLDG_W,
          ALLEY_2F_SLICE_H,
          bldgX,
          top2F,
          bldgW,
          ALLEY_2F_SLICE_H
        );
        // Subtle cool-nocturnal moonlight tint so 2F naturally reads as 1 story higher than the warm 1F streetlamp!
        ctx.fillStyle = 'rgba(12, 20, 38, 0.16)';
        ctx.fillRect(bldgX, top2F, bldgW, ALLEY_2F_SLICE_H);
      } else {
        ctx.fillStyle = '#2d1f26';
        ctx.fillRect(bldgX, top2F, bldgW, ALLEY_2F_SLICE_H);
      }

      // 3. Weathered concrete rooftop parapet / eaves ledge along the top of the 2nd floor!
      ctx.fillStyle = '#10131c';
      ctx.fillRect(bldgX - 5, top2F - 9, bldgW + 10, 11);
      ctx.fillStyle = '#495058';
      ctx.fillRect(bldgX - 4, top2F - 8, bldgW + 8, 7);
      ctx.fillStyle = '#687684';
      ctx.fillRect(bldgX - 4, top2F - 8, bldgW + 8, 2);
      // Soft dark eave overhang shadow cast onto upper 2F bricks
      ctx.fillStyle = 'rgba(9, 12, 20, 0.45)';
      ctx.fillRect(bldgX, top2F + 2, bldgW, 4);

      // Cute rooftop TV antenna silhouette above the 2nd-floor roof (instant residential height cue!)
      const antX = bldgX + bldgW - 122;
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(antX, top2F - 8);
      ctx.lineTo(antX, top2F - 24);
      ctx.moveTo(antX - 8, top2F - 20);
      ctx.lineTo(antX + 8, top2F - 20);
      ctx.moveTo(antX - 5, top2F - 15);
      ctx.lineTo(antX + 5, top2F - 15);
      ctx.stroke();

      // 4. Weathered stone 2F floor-divider slab / cornice separating 2nd Floor and 1st Floor seamlessly!
      const slabY = ARENA.y - 3;
      ctx.fillStyle = '#12151f';
      ctx.fillRect(bldgX - 4, slabY - 1, bldgW + 8, 10);
      ctx.fillStyle = '#4c5561';
      ctx.fillRect(bldgX - 3, slabY, bldgW + 6, 6);
      ctx.fillStyle = '#6e7c8a';
      ctx.fillRect(bldgX - 3, slabY, bldgW + 6, 1.8);
      ctx.fillStyle = 'rgba(10, 12, 20, 0.55)';
      ctx.fillRect(bldgX - 2, slabY + 6, bldgW + 4, 4);

      // 5. Charming 2nd-floor residential props (laundry drying pole beside 2F Window #4 + vintage "2F" plaque!)
      const win4X = ARENA.x + ALLEY_WINDOWS[3].x;
      // Laundry pole + softly swaying hanging towel outside 2F Window #4
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(win4X + 46, win2FY + 39);
      ctx.lineTo(win4X + 76, win2FY + 37);
      ctx.stroke();
      const sway = Math.sin(now * 0.004) * 1.2;
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(win4X + 54, win2FY + 38, 13, 15);
      ctx.fillStyle = '#93c5fd';
      ctx.beginPath();
      ctx.moveTo(win4X + 55, win2FY + 38);
      ctx.lineTo(win4X + 66, win2FY + 38);
      ctx.lineTo(win4X + 66 + sway, win2FY + 52);
      ctx.lineTo(win4X + 55 + sway, win2FY + 52);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(win4X + 55, win2FY + 43, 11, 2.2);

      // Tiny vintage blue-and-white metal "2F" floor plaque right beside the right rainwater downpipe!
      const plX = ARENA.x + ALLEY_WINDOWS[4].x + 56;
      const plY = ARENA.y - 24;
      ctx.fillStyle = '#1e3a8a';
      ctx.fillRect(plX, plY, 17, 11);
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 0.9;
      ctx.strokeRect(plX, plY, 17, 11);
      ctx.textAlign = 'center';
      ctx.font = '900 7.5px "PingFang SC", "Segoe UI", sans-serif';
      ctx.fillStyle = '#f8fafc';
      ctx.fillText('2F', plX + 8.5, plY + 8.3);

      // 6. Hero 2nd-Floor Lit Window #5 + Angry Woman Back-View Silhouette!
      const win5 = ALLEY_WINDOWS[cs.winIdx];
      const w5x = ARENA.x + win5.x;
      const w5y = win2FY;
      const flash = this.alleyState.windowFlash[cs.winIdx] || 0;
      this._renderAlleyCutsceneWindow(ctx, w5x, w5y, win5.w, win5.h, cs, flash, now);

      // 7. 2nd-Floor Iron Window Safety Guardrail / Mini Balcony Rail across the bottom of 2F Windows #4 & #5!
      const draw2FRailing = (rx, ry, rw, rh, isLitWin) => {
        const railTop = ry + rh - 10;
        const railBot = ry + rh + 1;
        ctx.save();
        // Dark wrought-iron vertical balusters
        ctx.fillStyle = '#171c2b';
        for (let bx = rx - 2; bx <= rx + rw + 2; bx += 6) {
          ctx.fillRect(bx, railTop, 1.5, railBot - railTop);
        }
        // Horizontal top & bottom iron bars with subtle moonlight/window highlight
        ctx.fillStyle = '#141926';
        ctx.fillRect(rx - 3, railTop - 0.6, rw + 6, 2.2);
        ctx.fillRect(rx - 3, railBot - 1.4, rw + 6, 2.0);
        ctx.fillStyle = isLitWin ? 'rgba(254, 240, 138, 0.52)' : 'rgba(148, 163, 184, 0.35)';
        ctx.fillRect(rx - 3, railTop - 0.6, rw + 6, 0.7);
        ctx.restore();
      };
      draw2FRailing(win4X, win2FY, ALLEY_WINDOWS[3].w, ALLEY_WINDOWS[3].h, false);
      draw2FRailing(w5x, w5y, win5.w, win5.h, true);

      ctx.restore();
    }

    _renderAlleyGroundLayer(ctx, now) {
      const st = this.alleyState;

      // 1. Expanding concentric acoustic soundwave ripples!
      st.noiseRipples.forEach((rp) => {
        const p = 1 - Math.max(0, rp.life / rp.maxLife);
        const alpha = Math.max(0, rp.life / rp.maxLife);
        ctx.save();
        ctx.strokeStyle = rp.color;
        ctx.globalAlpha = alpha * 0.65;
        ctx.lineWidth = rp.big ? 2.5 : 1.8;
        ctx.beginPath();
        ctx.ellipse(rp.x, rp.y + 4, rp.maxR * (0.28 + p * 0.72), rp.maxR * 0.62 * (0.28 + p * 0.72), 0, 0, Math.PI * 2);
        ctx.stroke();

        // Inner second concentric ring
        ctx.globalAlpha = alpha * 0.38;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(rp.x, rp.y + 4, rp.maxR * (0.14 + p * 0.52), rp.maxR * 0.62 * (0.14 + p * 0.52), 0, 0, Math.PI * 2);
        ctx.stroke();

        if (p < 0.55) {
          ctx.globalAlpha = (1 - p / 0.55) * 0.9;
          ctx.textAlign = 'center';
          ctx.font = 'bold 12px "PingFang SC", sans-serif';
          ctx.fillStyle = rp.color;
          ctx.fillText('🔊', rp.x + 24, rp.y - 6);
        }
        ctx.restore();
      });

      // 2. Bounced landed debris fading out on alley floor
      st.landedDebris.forEach((d) => {
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, d.life / 0.45));
        this._drawPixelDebrisSprite(ctx, d.kind, d.x, d.y, 0.95, d.rot);
        ctx.restore();
      });

      // 2b. Incoming parabolic trajectory arcs linking Window 5 sill to newly spawned danger zones!
      if (st.incomingArcs && st.incomingArcs.length > 0) {
        st.incomingArcs.forEach((arc) => {
          const alpha = _clamp01(arc.life / arc.maxLife);
          const progress = 1 - alpha;
          const ctrlX = (arc.x1 + arc.x2) * 0.5;
          const ctrlY = Math.min(arc.y1, arc.y2) - 44;

          ctx.save();
          ctx.strokeStyle = arc.kind === 'slipper' ? `rgba(125, 211, 252, ${alpha * 0.72})` : `rgba(251, 146, 60, ${alpha * 0.78})`;
          ctx.lineWidth = 2.2;
          ctx.setLineDash([6, 5]);
          ctx.lineDashOffset = -(now * 0.08);
          ctx.beginPath();
          ctx.moveTo(arc.x1, arc.y1);
          ctx.quadraticCurveTo(ctrlX, ctrlY, arc.x2, arc.y2);
          ctx.stroke();
          ctx.setLineDash([]);

          // Crisp glowing tracer bead gliding down the arc toward the warning zone!
          const u = _easeOutCubic(Math.min(1, progress * 1.45));
          const inv = 1 - u;
          const bx = inv * inv * arc.x1 + 2 * inv * u * ctrlX + u * u * arc.x2;
          const by = inv * inv * arc.y1 + 2 * inv * u * ctrlY + u * u * arc.y2;
          ctx.fillStyle = `rgba(254, 240, 138, ${alpha * 0.95})`;
          ctx.beginPath();
          ctx.arc(bx, by, 3.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });
      }

      // 3. Falling Hazard Red-Orange Warning Circles + Growing Drop Shadows!
      const hideOldZonesInCloseup = Boolean(st.cutscene && !st.cutscene.hazardsSpawned && (this._cutsceneCinemaAmt || 0) > 0.35);
      st.fallingHazards.forEach((h) => {
        if (hideOldZonesInCloseup) return;
        const ratio = Math.max(0, Math.min(1, h.gauge / GAUGE_MAX));
        const spawnP = h.spawnAnim !== undefined ? _clamp01(h.spawnAnim) : 1;
        const bloomScale = spawnP < 1 ? 0.2 + 0.8 * _easeOutBack(spawnP) : 1;
        const drawR = Math.max(6, h.r * bloomScale);
        const isHovered = this.hoverHazardId === h.id;
        const pulse = 0.75 + 0.25 * Math.sin(now * (ratio > 0.72 ? 0.028 : 0.014));

        ctx.save();
        // Initial lock-on shockwave ring as hazard spawns from cutscene handoff!
        if (spawnP < 1) {
          ctx.strokeStyle = `rgba(254, 240, 138, ${(1 - spawnP) * 0.9})`;
          ctx.lineWidth = 3.5 * (1 - spawnP) + 1;
          ctx.beginPath();
          ctx.arc(h.x, h.y, h.r * (0.55 + spawnP * 0.72), 0, Math.PI * 2);
          ctx.stroke();
        }

        // Outer translucent danger zone
        ctx.fillStyle = isHovered
          ? `rgba(255, 77, 109, ${0.26 + ratio * 0.16})`
          : `rgba(239, 68, 68, ${0.14 + ratio * 0.14})`;
        ctx.beginPath();
        ctx.arc(h.x, h.y, drawR, 0, Math.PI * 2);
        ctx.fill();

        // Expanding inner countdown fill disk (shows exact remaining time visually!)
        ctx.fillStyle = `rgba(249, 115, 22, ${0.16 + ratio * 0.24})`;
        ctx.beginPath();
        ctx.arc(h.x, h.y, Math.max(6, drawR * ratio), 0, Math.PI * 2);
        ctx.fill();

        // Crisp rotating red-orange dashed outer warning ring
        ctx.strokeStyle = isHovered ? '#fde047' : ratio > 0.75 ? '#ff4d6d' : `rgba(248, 113, 113, ${pulse})`;
        ctx.lineWidth = isHovered ? 3.5 : ratio > 0.75 ? 3 : 2.2;
        ctx.setLineDash([8, 5]);
        ctx.lineDashOffset = -(now * 0.04);
        ctx.beginPath();
        ctx.arc(h.x, h.y, drawR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Growing dark oval drop shadow in the center (classic cartoon falling-object cue!)
        const shRx = (7 + ratio * 16) * Math.min(1, bloomScale);
        const shRy = (4 + ratio * 8) * Math.min(1, bloomScale);
        ctx.fillStyle = `rgba(8, 6, 16, ${0.32 + ratio * 0.45})`;
        ctx.beginPath();
        ctx.ellipse(h.x, h.y + 2, shRx, shRy, 0, 0, Math.PI * 2);
        ctx.fill();

        // Small warning indicator badge at bottom edge of the danger ring
        ctx.textAlign = 'center';
        ctx.font = 'bold 11px "PingFang SC", "Microsoft YaHei", sans-serif';
        ctx.fillStyle = '#090812';
        ctx.fillText(`⬇ ${h.icon}`, h.x + 1, h.y + drawR + 13);
        ctx.fillStyle = ratio > 0.75 ? '#fde047' : '#fecdd3';
        ctx.fillText(`⬇ ${h.icon}`, h.x, h.y + drawR + 12);
        ctx.restore();
      });
    }

    /**
     * High-craft HD-2D close-up renderer for Window 5 during the Full-Noise micro-cutscene:
     * Warm tungsten bedroom interior + parted curtains + animated angry woman's back-view silhouette (背影)
     * + rising glass sash + wind-up holding the exact projectile!
     */
    _renderAlleyCutsceneWindow(ctx, wx, wy, ww, wh, cs, flash, now) {
      const t = cs.elapsed;
      const ix = wx + 3;
      const iy = wy + 3;
      const iw = ww - 6;
      const ih = wh - 6;
      const cx = ix + iw * 0.5;
      const botY = iy + ih;

      // Key animation progress values (synced to 2nd-floor upward pan & downward throw tracking!)
      const appearP = _easeOutCubic((t - 0.40) / 0.38);
      const sashOpen = _easeOutCubic((t - 0.80) / 0.18);
      const angerAmt = _clamp01((t - 0.96) / 0.16) * (1 - _clamp01((t - 1.72) / 0.44));
      const windupP = _easeOutCubic((t - 1.02) / 0.24);
      const throw1P = _easeOutCubic((t - 1.28) / 0.16);
      const hasSecond = cs.plannedHazards && cs.plannedHazards.length > 1;
      const windup2P = hasSecond ? _easeOutCubic((t - 1.36) / 0.06) : 0;
      const throw2P = hasSecond ? _easeOutCubic((t - 1.42) / 0.16) : 0;

      ctx.save();

      // 1. Rich warm ambient glow radiating onto the surrounding 2nd-floor brick facade!
      const haloR = 56 + angerAmt * 14;
      const halo = ctx.createRadialGradient(wx + ww / 2, wy + wh / 2, 6, wx + ww / 2, wy + wh / 2, haloR);
      if (angerAmt > 0.15) {
        halo.addColorStop(0, `rgba(251, 146, 60, ${0.45 + angerAmt * 0.24})`);
        halo.addColorStop(0.55, `rgba(239, 68, 68, ${angerAmt * 0.28})`);
        halo.addColorStop(1, 'rgba(239, 68, 68, 0)');
      } else {
        halo.addColorStop(0, 'rgba(254, 240, 138, 0.52)');
        halo.addColorStop(0.55, 'rgba(245, 158, 11, 0.22)');
        halo.addColorStop(1, 'rgba(245, 158, 11, 0)');
      }
      ctx.fillStyle = halo;
      ctx.fillRect(wx - 44, wy - 36, ww + 88, wh + 74);

      // Warm light spill casting down across the 2F concrete cornice onto the top of 1F!
      const spill = ctx.createRadialGradient(wx + ww / 2, ARENA.y + 4, 4, wx + ww / 2, ARENA.y + 14, 62);
      spill.addColorStop(0, angerAmt > 0.25 ? 'rgba(251, 146, 60, 0.34)' : 'rgba(253, 224, 71, 0.28)');
      spill.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = spill;
      ctx.fillRect(wx - 44, ARENA.y - 16, ww + 88, 64);

      // 2. Clipped Interior Bedroom + Angry Woman's Back-View Silhouette (背影)!
      ctx.save();
      ctx.beginPath();
      ctx.rect(ix, iy, iw, ih);
      ctx.clip();

      // Warm incandescent bedroom interior glow
      const roomGrad = ctx.createRadialGradient(cx, iy + 8, 3, cx, iy + 22, 34);
      roomGrad.addColorStop(0, '#fefce8');
      roomGrad.addColorStop(0.42, angerAmt > 0.2 ? '#fdba74' : '#fde047');
      roomGrad.addColorStop(0.82, angerAmt > 0.2 ? '#ea580c' : '#d97706');
      roomGrad.addColorStop(1, angerAmt > 0.2 ? '#9a3412' : '#92400e');
      ctx.fillStyle = roomGrad;
      ctx.fillRect(ix, iy, iw, ih);

      // Subtle cozy vertical apartment wallpaper stripes
      ctx.fillStyle = 'rgba(120, 53, 15, 0.11)';
      for (let sx = ix + 4; sx < ix + iw; sx += 5) {
        ctx.fillRect(sx, iy, 1.4, ih);
      }

      // Crimson-amber anger heat pulse around the room perimeter!
      if (angerAmt > 0.05) {
        const pulse = 0.8 + 0.2 * Math.sin(now * 0.045);
        const furyGrad = ctx.createRadialGradient(cx, iy + ih * 0.45, 6, cx, iy + ih * 0.45, 30);
        furyGrad.addColorStop(0, 'rgba(239, 68, 68, 0)');
        furyGrad.addColorStop(1, `rgba(220, 38, 38, ${angerAmt * pulse * 0.56})`);
        ctx.fillStyle = furyGrad;
        ctx.fillRect(ix, iy, iw, ih);
      }

      // Cozy hanging bedroom ceiling lamp & warm incandescent bulb at top center
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx, iy);
      ctx.lineTo(cx, iy + 4.5);
      ctx.stroke();
      ctx.fillStyle = '#7c2d12';
      ctx.beginPath();
      ctx.moveTo(cx - 5.5, iy + 7.2);
      ctx.lineTo(cx - 2.4, iy + 4);
      ctx.lineTo(cx + 2.4, iy + 4);
      ctx.lineTo(cx + 5.5, iy + 7.2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx, iy + 7.6, 1.8, 0, Math.PI * 2);
      ctx.fill();

      // Parted deep-plum window curtains on left & right sides (adds rich home depth!)
      const drawCurtain = (side) => {
        const edgeX = side < 0 ? ix : ix + iw;
        ctx.fillStyle = '#3b1530';
        ctx.beginPath();
        ctx.moveTo(edgeX, iy);
        ctx.lineTo(edgeX - side * 8.2, iy);
        ctx.quadraticCurveTo(edgeX - side * 5.0, iy + ih * 0.46, edgeX - side * 7.6, botY);
        ctx.lineTo(edgeX, botY);
        ctx.closePath();
        ctx.fill();

        // Warm amber inner fold rim-light
        ctx.strokeStyle = 'rgba(254, 240, 138, 0.55)';
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.moveTo(edgeX - side * 8.0, iy);
        ctx.quadraticCurveTo(edgeX - side * 4.8, iy + ih * 0.46, edgeX - side * 7.4, botY);
        ctx.stroke();
      };
      drawCurtain(-1);
      drawCurtain(1);

      // --- ANGRY WOMAN'S BACK-VIEW SILHOUETTE (生气的女人背影) ---
      if (t >= 0.40) {
        const alpha = _clamp01(appearP * 1.45);
        const stepBob = t < 0.78 ? -Math.abs(Math.sin(appearP * Math.PI * 2.5)) * 1.5 : 0;
        const approachX = (1 - appearP) * 11;
        const approachY = (1 - appearP) * 9.5 + stepBob;
        const baseScale = 0.74 + appearP * 0.26;

        // Boiling anger shiver + forward throw lean!
        const shiverAmp = t >= 0.96 && t < 1.28 ? angerAmt : angerAmt * 0.25;
        const shiverX = Math.sin(t * 78) * 0.65 * shiverAmp;
        const shiverY = Math.cos(t * 62) * 0.45 * shiverAmp;
        const leanForwardY = throw1P * 2.4 - windupP * 1.1;
        const hunchY = angerAmt * -1.0;

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(cx + 0.5 + approachX + shiverX, botY + 1 + approachY + shiverY + leanForwardY);
        ctx.scale(baseScale, baseScale);

        const silBase = '#150b1f'; // Deep nocturnal plum-indigo (never harsh #000000!)
        const silBackShade = '#29173d'; // Subtle back-hair / nightrobe fold volume
        const rimCol = angerAmt > 0.25 ? '#fde047' : '#fef9c3';

        // 1) Left arm (reaches up for sash, then rests firmly on hip/sill!)
        ctx.strokeStyle = silBase;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        if (t >= 0.78 && t < 1.00) {
          // Both hands gripping & pushing the sliding window sash UP!
          const sashYLocal = -(ih * (0.50 + sashOpen * 0.40)) + 2;
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.moveTo(-7.2, -12 + hunchY);
          ctx.lineTo(-10.2, -16);
          ctx.lineTo(-6.6, Math.max(-33, sashYLocal));
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(7.2, -12 + hunchY);
          ctx.lineTo(10.2, -16);
          ctx.lineTo(6.6, Math.max(-33, sashYLocal));
          ctx.stroke();
        } else {
          // Classic exasperated hand-on-hip left silhouette!
          ctx.lineWidth = 3.1;
          ctx.beginPath();
          ctx.moveTo(-7.2, -11.5 + hunchY);
          ctx.lineTo(-12.2, -7.2 + hunchY * 0.5);
          ctx.lineTo(-8.4, -2.0);
          ctx.stroke();
        }

        // 2) Right throwing arm (behind-the-back wind-up -> overhand downward whip!)
        let rightHandX = 9.5;
        let rightHandY = -5.5;
        let holdingKind = null;
        if (t < 0.78) {
          // Approaching with right hand on hip/side
          ctx.lineWidth = 3.1;
          ctx.beginPath();
          ctx.moveTo(7.2, -11.5);
          ctx.lineTo(11.6, -7.0);
          ctx.lineTo(8.5, -2.0);
          ctx.stroke();
        } else if (t >= 1.00) {
          // Compute arm swing angle & hand position for wind-up & throw!
          let elbowX = 11.5;
          let elbowY = -12.5;
          if (t < 1.28) {
            // Winding up HIGH & BACK holding the exact item!
            elbowX = 9.2 + windupP * 4.0;
            elbowY = -11.0 - windupP * 8.5;
            rightHandX = 8.4 + windupP * 4.8;
            rightHandY = -13.5 - windupP * 16.5;
            holdingKind = cs.plannedHazards[0] ? cs.plannedHazards[0].kind : 'slipper';
          } else if (hasSecond && t >= 1.35 && t < 1.42) {
            // Rapid 2nd wind-up for Ultimate double-throw!
            elbowX = 11.0 + windup2P * 2.4;
            elbowY = -14.0 - windup2P * 5.0;
            rightHandX = 10.0 + windup2P * 3.0;
            rightHandY = -18.0 - windup2P * 10.5;
            holdingKind = cs.plannedHazards[1] ? cs.plannedHazards[1].kind : 'slipper';
          } else {
            // Whipping sharply FORWARD & DOWNWARD over the 2F windowsill & railing!
            const tp = hasSecond && t >= 1.42 ? throw2P : throw1P;
            elbowX = 13.2 - tp * 8.5;
            elbowY = -19.5 + tp * 13.5;
            rightHandX = 13.2 - tp * 15.5;
            rightHandY = -30.0 + tp * 29.5;
          }

          // Golden backlight rim along raised throwing arm
          ctx.strokeStyle = rimCol;
          ctx.lineWidth = 4.4;
          ctx.beginPath();
          ctx.moveTo(7.0, -12.2 + hunchY);
          ctx.lineTo(elbowX, elbowY);
          ctx.lineTo(rightHandX, rightHandY);
          ctx.stroke();

          ctx.strokeStyle = silBase;
          ctx.lineWidth = 3.1;
          ctx.beginPath();
          ctx.moveTo(7.0, -12.2 + hunchY);
          ctx.lineTo(elbowX, elbowY);
          ctx.lineTo(rightHandX, rightHandY);
          ctx.stroke();

          // Exact pixel projectile held high in her hand right before release!
          if (holdingKind) {
            ctx.save();
            ctx.shadowColor = '#fef08a';
            ctx.shadowBlur = 4;
            this._drawPixelDebrisSprite(ctx, holdingKind, rightHandX + 0.5, rightHandY - 2.2, 0.42, -0.65 + windupP * 0.25);
            ctx.restore();
          }
        }

        // 3) Sloping feminine shoulders + draped midnight pajama/cardigan BACK silhouette!
        ctx.fillStyle = silBase;
        ctx.beginPath();
        ctx.moveTo(-10.5, 2);
        ctx.lineTo(-9.6, -9.2 + hunchY);
        ctx.quadraticCurveTo(-8.8, -14.0 + hunchY, -2.4, -14.8 + hunchY);
        ctx.lineTo(2.4, -14.8 + hunchY);
        ctx.quadraticCurveTo(8.8, -14.0 + hunchY, 9.6, -9.2 + hunchY);
        ctx.lineTo(10.5, 2);
        ctx.closePath();
        ctx.fill();

        // Warm golden backlight rim tracing top of shoulders & neck!
        ctx.strokeStyle = rimCol;
        ctx.lineWidth = 0.95;
        ctx.beginPath();
        ctx.moveTo(-9.6, -9.2 + hunchY);
        ctx.quadraticCurveTo(-8.6, -14.0 + hunchY, -2.2, -14.9 + hunchY);
        ctx.moveTo(2.2, -14.9 + hunchY);
        ctx.quadraticCurveTo(8.6, -14.0 + hunchY, 9.6, -9.2 + hunchY);
        ctx.stroke();

        // Subtle pajama back-collar V-seam & center drape fold (unmistakably reads as 背影!)
        ctx.strokeStyle = silBackShade;
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.moveTo(-4.8, -13.6 + hunchY);
        ctx.quadraticCurveTo(0, -10.0 + hunchY, 4.8, -13.6 + hunchY);
        ctx.moveTo(-0.3, -10.5 + hunchY);
        ctx.lineTo(-0.6, 0);
        ctx.moveTo(2.4, -11.2 + hunchY);
        ctx.lineTo(3.4, 0);
        ctx.stroke();

        // 4) Slender neck (slightly angled forward during throw)
        ctx.fillStyle = silBase;
        ctx.fillRect(-2.2, -18.6 + hunchY * 0.6, 4.4, 4.6);

        // 5) Back of Head + Iconic Messy Midnight High Hair Bun (丸子头背影)!
        const headY = -22.2 + hunchY * 0.5 + throw1P * 0.9;
        const bunBob = throw1P * 1.4 - windupP * 0.5;

        // Golden backlight rim halo around fuller feminine back-hair & messy bun
        ctx.fillStyle = rimCol;
        ctx.beginPath();
        ctx.ellipse(0, headY + 0.4, 6.9, 6.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(0.6, headY - 6.1 + bunBob, 4.9, 3.9, -0.14, 0, Math.PI * 2);
        ctx.fill();

        // Main dark back-of-head silhouette with soft feminine nape taper (ZERO facial features -> pure 背影!)
        ctx.fillStyle = silBase;
        ctx.beginPath();
        ctx.ellipse(0, headY + 0.4, 6.1, 5.5, 0, 0, Math.PI * 2);
        ctx.fill();
        // Soft curved lower back-hair volume hugging the nape
        ctx.beginPath();
        ctx.moveTo(-5.8, headY + 1.0);
        ctx.quadraticCurveTo(-5.2, headY + 6.4, 0, headY + 5.8);
        ctx.quadraticCurveTo(5.2, headY + 6.4, 5.8, headY + 1.0);
        ctx.closePath();
        ctx.fill();

        // High messy hair bun perched on the back crown
        ctx.beginPath();
        ctx.ellipse(0.6, headY - 6.0 + bunBob, 4.3, 3.4, -0.14, 0, Math.PI * 2);
        ctx.fill();

        // Choppy stray woken-up-at-midnight hair tufts around bun & nape!
        ctx.strokeStyle = silBase;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(-5.2, headY - 0.8);
        ctx.quadraticCurveTo(-8.2, headY - 2.2, -7.8, headY + 1.2);
        ctx.moveTo(5.2, headY - 1.0);
        ctx.quadraticCurveTo(8.0, headY - 2.4, 7.4, headY + 1.0);
        ctx.moveTo(-2.8, headY - 7.8 + bunBob);
        ctx.lineTo(-5.2, headY - 9.9 + bunBob);
        ctx.moveTo(3.6, headY - 7.2 + bunBob);
        ctx.lineTo(6.1, headY - 9.0 + bunBob);
        ctx.stroke();

        // Diagonal crimson-pink hairpin stick piercing the messy bun (instant feminine cue!)
        ctx.strokeStyle = '#fb7185';
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.moveTo(-3.6, headY - 4.4 + bunBob);
        ctx.lineTo(5.4, headY - 8.5 + bunBob);
        ctx.stroke();
        ctx.fillStyle = '#fecdd3';
        ctx.beginPath();
        ctx.arc(5.6, headY - 8.6 + bunBob, 1.2, 0, Math.PI * 2);
        ctx.fill();

        // Subtle curved hair-bun swirl highlight on the back of her head (depth & back-view texture!)
        ctx.strokeStyle = silBackShade;
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.arc(0.4, headY - 5.7 + bunBob, 2.3, 0.3, 2.5);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, headY + 0.5, 4.0, -2.3, -0.8);
        ctx.stroke();

        ctx.restore();
      }

      // 3. Sliding Wooden Window Sashes & Translucent Glass Glint (rises high so her silhouette is crystal clear!)
      const midY = iy + ih * 0.44;
      const upperH = ih * 0.44;
      // Upper fixed glass sash
      ctx.fillStyle = 'rgba(255, 253, 235, 0.12)';
      ctx.fillRect(ix, iy, iw, upperH);
      // Crisp diagonal glass sheen lines on upper sash
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(ix + 5, iy + 12);
      ctx.lineTo(ix + 14, iy + 3);
      ctx.moveTo(ix + 26, iy + 13);
      ctx.lineTo(ix + 35, iy + 4);
      ctx.stroke();
      // Upper thin center vertical mullion (fades slightly once open so it never bisects her head!)
      ctx.fillStyle = `rgba(45, 28, 25, ${0.82 - sashOpen * 0.45})`;
      ctx.fillRect(cx - 1.0, iy, 2.0, upperH * (1 - sashOpen * 0.48));

      // Lower sliding sash (slides high UP into the upper frame to open a generous clear view!)
      const lowerH = ih * 0.48;
      const lowerTop = midY - sashOpen * (ih * 0.58);
      ctx.fillStyle = `rgba(255, 251, 235, ${0.18 - sashOpen * 0.08})`;
      ctx.fillRect(ix, lowerTop, iw, lowerH);
      // Thin vertical mullion ONLY while still mostly closed
      if (sashOpen < 0.85) {
        ctx.fillStyle = `rgba(51, 32, 28, ${(1 - sashOpen) * 0.72})`;
        ctx.fillRect(cx - 1.0, lowerTop, 2.0, lowerH);
      }
      // Top & bottom horizontal wood rails of the sliding sash
      ctx.fillStyle = '#3d251e';
      ctx.fillRect(ix, lowerTop - 1.4, iw, 2.6);
      ctx.fillRect(ix, lowerTop + lowerH - 2.4, iw, 2.6);
      ctx.fillStyle = 'rgba(254, 240, 138, 0.34)';
      ctx.fillRect(ix + 1, lowerTop + lowerH - 2.2, iw - 2, 0.8);

      // Light-switch initial bright flash pop!
      if (flash > 0.04) {
        ctx.fillStyle = `rgba(255, 255, 255, ${flash * 0.78})`;
        ctx.fillRect(ix, iy, iw, ih);
      }

      ctx.restore(); // end interior window clip

      // 4. Crisp Outer Window Frame & Stone Sill Highlight (keeps frame razor-sharp at 3.5x zoom!)
      ctx.strokeStyle = '#1e1620';
      ctx.lineWidth = 2.2;
      ctx.strokeRect(wx + 1.5, wy + 1.5, ww - 3, wh - 3);
      // Warm light edge bouncing off the top of the stone windowsill
      ctx.fillStyle = angerAmt > 0.2 ? 'rgba(253, 186, 116, 0.72)' : 'rgba(254, 240, 138, 0.65)';
      ctx.fillRect(wx - 2, wy + wh - 0.5, ww + 4, 2.2);

      // 5. Crisp Bouncing Comic Anger Emblem (💢) right beside her hair bun!
      if (t >= 0.96 && t < 1.80) {
        const popP = _easeOutBack((t - 0.96) / 0.14);
        const fadeOut = 1 - _clamp01((t - 1.62) / 0.18);
        const pulse = 1 + 0.08 * Math.sin(now * 0.055);
        const vx = ix + iw * 0.5 - 9.5;
        const vy = iy + 13.5;

        ctx.save();
        ctx.globalAlpha = fadeOut;
        ctx.translate(vx, vy);
        ctx.scale(popP * pulse, popP * pulse);
        // Clean pixel white halo + crimson 4-corner comic anger vein!
        ctx.strokeStyle = '#fefce8';
        ctx.lineWidth = 3.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-4, -1.5); ctx.lineTo(-1.5, -1.5); ctx.lineTo(-1.5, -4);
        ctx.moveTo(4, -1.5);  ctx.lineTo(1.5, -1.5);  ctx.lineTo(1.5, -4);
        ctx.moveTo(-4, 1.5);  ctx.lineTo(-1.5, 1.5);  ctx.lineTo(-1.5, 4);
        ctx.moveTo(4, 1.5);   ctx.lineTo(1.5, 1.5);   ctx.lineTo(1.5, 4);
        ctx.stroke();

        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-4, -1.5); ctx.lineTo(-1.5, -1.5); ctx.lineTo(-1.5, -4);
        ctx.moveTo(4, -1.5);  ctx.lineTo(1.5, -1.5);  ctx.lineTo(1.5, -4);
        ctx.moveTo(-4, 1.5);  ctx.lineTo(-1.5, 1.5);  ctx.lineTo(-1.5, 4);
        ctx.moveTo(4, 1.5);   ctx.lineTo(1.5, 1.5);   ctx.lineTo(1.5, 4);
        ctx.stroke();
        ctx.restore();
      }

      ctx.restore();
    }

    /**
     * World-space foreground layer rendered OVER the brick wall & window sill during cutscene:
     * Steam puffs, exterior comic shout bubble, and the thrown slipper/basin/pot plunging down!
     */
    _renderAlleyCutsceneForeground(ctx, cs, now) {
      const win = ALLEY_WINDOWS[cs.winIdx];
      const wx = ARENA.x + win.x;
      const wy = ARENA.y + ALLEY_2F_WIN_Y_OFFSET;
      const ww = win.w;

      // 1. Rising comic steam puffs off the angry woman's head
      cs.steamPuffs.forEach((sp) => {
        const a = _clamp01(sp.life / sp.maxLife);
        ctx.save();
        ctx.globalAlpha = a * 0.85;
        ctx.fillStyle = '#fefce8';
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.r * (0.7 + (1 - a) * 0.65), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      // 2. Crisp comic pixel shout bubble popping outside 2F Window #5 right on throw!
      if (cs.elapsed >= 1.22 && cs.elapsed < 1.88) {
        const popP = _easeOutBack((cs.elapsed - 1.22) / 0.12);
        const fade = 1 - _clamp01((cs.elapsed - 1.68) / 0.20);
        const bx = wx + ww + 6;
        const by = wy + 12 + Math.sin(now * 0.04) * 0.8;

        ctx.save();
        ctx.globalAlpha = fade;
        ctx.translate(bx, by);
        ctx.scale(popP, popP);
        // Pixel speech bubble tail + crisp white card
        ctx.fillStyle = '#f8fafc';
        ctx.strokeStyle = '#141626';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.rect(0, -8, 41, 17);
        ctx.fill();
        ctx.stroke();
        // Little left pointer triangle
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.moveTo(0.8, -1.5);
        ctx.lineTo(-4.2, 0.5);
        ctx.lineTo(0.8, 2.8);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#141626';
        ctx.beginPath();
        ctx.moveTo(0, -1.8);
        ctx.lineTo(-4.2, 0.5);
        ctx.lineTo(0, 3.0);
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.font = '900 7.5px "PingFang SC", "Microsoft YaHei", sans-serif';
        ctx.fillStyle = '#dc2626';
        ctx.fillText('💢吵死了!', 20.5, 3);
        ctx.restore();
      }

      // 3. Thrown slipper / washbasin / flower pot plummeting OUT over the windowsill with speed lines!
      cs.thrownProps.forEach((p) => {
        const fade = p.y > ARENA.y + ARENA.h ? 0 : 1 - _clamp01((p.age - 0.52) / 0.22);
        if (fade <= 0.01) return;
        ctx.save();
        ctx.globalAlpha = fade;

        // Crisp white cartoon speed lines trailing above the hurled object!
        ctx.strokeStyle = 'rgba(254, 249, 195, 0.86)';
        ctx.lineWidth = 1.3;
        [-6, 0, 6].forEach((ox, idx) => {
          const len = 10 + (idx === 1 ? 8 : 2) + Math.min(10, p.age * 28);
          ctx.beginPath();
          ctx.moveTo(p.x + ox, p.y - 7 - len);
          ctx.lineTo(p.x + ox, p.y - 7);
          ctx.stroke();
        });

        this._drawPixelDebrisSprite(ctx, p.kind, p.x, p.y, p.scale, p.rot);
        ctx.restore();
      });
    }

    /**
     * Screen-space cinema framing overlay during the Window 5 micro-cutscene:
     * Soft depth-of-field nocturnal vignette + top/bottom letterbox bars + subtle skip cue!
     */
    _renderAlleyCutsceneCinemaOverlay(ctx, logicalW, logicalH, cam, now) {
      const a = _clamp01(cam.cinemaAmt);
      if (a <= 0.01) return;

      ctx.save();

      // 1. Soft nocturnal focus vignette (keeps the glowing window center bright while gently framing outer brick!)
      const vig = ctx.createRadialGradient(
        logicalW * 0.5,
        logicalH * 0.48,
        Math.min(logicalW, logicalH) * 0.24,
        logicalW * 0.5,
        logicalH * 0.5,
        logicalW * 0.58
      );
      vig.addColorStop(0, 'rgba(8, 10, 22, 0)');
      vig.addColorStop(0.68, `rgba(8, 10, 22, ${0.22 * a})`);
      vig.addColorStop(1, `rgba(6, 7, 16, ${0.68 * a})`);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, logicalW, logicalH);

      // 2. Smooth cinema letterbox bars (top & bottom) with warm brass hairline trim
      const barH = cam.letterboxH;
      if (barH > 0) {
        ctx.fillStyle = '#090a14';
        ctx.fillRect(0, 0, logicalW, barH);
        ctx.fillRect(0, logicalH - barH, logicalW, barH);

        ctx.fillStyle = `rgba(251, 191, 36, ${0.38 * a})`;
        ctx.fillRect(0, barH - 1, logicalW, 1.5);
        ctx.fillRect(0, logicalH - barH, logicalW, 1.5);

        // Subtle scene beat caption in top-left letterbox bar & skip prompt in bottom-right!
        const cs = this.alleyState && this.alleyState.cutscene;
        if (cs && barH >= 22) {
          ctx.textAlign = 'left';
          ctx.font = 'bold 12px "PingFang SC", "Microsoft YaHei", sans-serif';
          ctx.fillStyle = `rgba(254, 240, 138, ${0.92 * a})`;
          const beatLabel =
            cs.elapsed < 0.80
              ? '🌙 深夜巷道 · 杂音满格!! 二楼亮灯了…'
              : cs.elapsed < 1.28
              ? '💢 二楼住户被吵醒了!!'
              : '⚠️ 二楼高空坠物来袭!! 准备躲避!';
          ctx.fillText(beatLabel, 18, Math.round(barH * 0.65));

          if (cs.elapsed >= 0.32 && !cs.skipping) {
            ctx.textAlign = 'right';
            ctx.font = '600 11px "PingFang SC", "Microsoft YaHei", sans-serif';
            const pulse = 0.62 + 0.25 * Math.sin(now * 0.01);
            ctx.fillStyle = `rgba(203, 213, 225, ${pulse * a})`;
            ctx.fillText('点击画面 / Space 跳过 ⏭', logicalW - 18, logicalH - Math.round(barH * 0.34));
          }
        }
      }

      ctx.restore();
    }

    _renderAlleyAirLayer(ctx, now) {
      const st = this.alleyState;
      if (!st.fallingHazards.length) return;

      st.fallingHazards.forEach((h) => {
        const ratio = Math.max(0, Math.min(1, h.gauge / GAUGE_MAX));
        // Visible high-altitude plunging animation during final 32% of countdown!
        if (ratio < 0.68) return;
        const dropP = Math.min(1, (ratio - 0.68) / 0.32);
        const eased = dropP * dropP; // accelerating gravity fall!
        const startY = Math.max(ARENA.y - 26, h.y - 210);
        const curY = startY + (h.y - startY) * eased;
        const spin = h.rotSeed + dropP * 5.2;

        ctx.save();
        // Crisp cartoon speed lines trailing above the plunging object
        ctx.strokeStyle = 'rgba(248, 250, 252, 0.75)';
        ctx.lineWidth = 2;
        [-10, 0, 10].forEach((ox, idx) => {
          const lineLen = 16 + (idx === 1 ? 12 : 4);
          ctx.beginPath();
          ctx.moveTo(h.x + ox, curY - 14 - lineLen);
          ctx.lineTo(h.x + ox, curY - 14);
          ctx.stroke();
        });

        this._drawPixelDebrisSprite(ctx, h.kind, h.x, curY, 1.05 + eased * 0.2, spin);
        ctx.restore();
      });
    }

    _drawPixelDebrisSprite(ctx, kind, x, y, scale = 1, rot = 0) {
      ctx.save();
      ctx.translate(Math.round(x), Math.round(y));
      ctx.rotate(rot);
      ctx.scale(scale, scale);

      if (kind === 'slipper') {
        // Classic Blue & White Pixel Flip-Flop Slipper!
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(-10, -16, 20, 32);
        ctx.fillRect(-12, -12, 24, 24);
        // White sole
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(-8, -14, 16, 28);
        ctx.fillRect(-10, -10, 20, 20);
        // Subtle blue sole rim shadow
        ctx.fillStyle = '#bae6fd';
        ctx.fillRect(-8, 10, 16, 4);
        // Iconic blue Y-strap
        ctx.fillStyle = '#2563eb';
        ctx.fillRect(-2, -10, 4, 8);
        ctx.fillRect(-7, -4, 6, 4);
        ctx.fillRect(1, -4, 6, 4);
        ctx.fillRect(-9, 0, 4, 5);
        ctx.fillRect(5, 0, 4, 5);
        // Strap highlight pixel
        ctx.fillStyle = '#60a5fa';
        ctx.fillRect(-1, -9, 2, 5);
      } else if (kind === 'basin') {
        // Retro Red Plastic Washbasin
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(-15, -10, 30, 20);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(-13, -8, 26, 16);
        ctx.fillStyle = '#fca5a5';
        ctx.fillRect(-14, -9, 28, 4);
        ctx.fillStyle = '#991b1b';
        ctx.fillRect(-9, -3, 18, 8);
      } else {
        // Terracotta Flower Pot + tiny green sprout!
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(-12, -10, 24, 22);
        ctx.fillStyle = '#ea580c';
        ctx.fillRect(-10, -6, 20, 16);
        ctx.fillStyle = '#fb923c';
        ctx.fillRect(-12, -10, 24, 5);
        ctx.fillStyle = '#9a3412';
        ctx.fillRect(-8, 6, 16, 4);
        // Little green leaf poking out
        ctx.fillStyle = '#4ade80';
        ctx.fillRect(-5, -16, 4, 6);
        ctx.fillRect(1, -18, 4, 8);
      }
      ctx.restore();
    }

    _renderTabletopArena(ctx, now) {
      // Outer walnut wood frame
      ctx.fillStyle = '#3b2416';
      ctx.fillRect(ARENA.x - 10, ARENA.y - 8, ARENA.w + 20, ARENA.h + 16);
      ctx.strokeStyle = '#8c5a3c';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(ARENA.x - 10, ARENA.y - 8, ARENA.w + 20, ARENA.h + 16);

      // Inner deep emerald-midnight velvet felt mat (radial spotlight depth!)
      const feltGrad = ctx.createRadialGradient(ARENA.midX, ARENA.y + ARENA.h / 2, 40, ARENA.midX, ARENA.y + ARENA.h / 2, 480);
      feltGrad.addColorStop(0, '#22383a');
      feltGrad.addColorStop(0.65, '#192930');
      feltGrad.addColorStop(1, '#121b24');
      ctx.fillStyle = feltGrad;
      ctx.fillRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);

      // Subtle decorative brass tabletop ring & compass lines (toy diorama feel!)
      ctx.strokeStyle = 'rgba(255, 209, 102, 0.08)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(ARENA.midX, ARENA.y + ARENA.h / 2, 112, 0, Math.PI * 2);
      ctx.stroke();

      // Subtle left/right territory tint during freeform Prep
      if (this.phase === 'prep') {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.06)';
        ctx.fillRect(ARENA.x, ARENA.y, ARENA.w / 2, ARENA.h);
        ctx.fillStyle = 'rgba(239, 68, 68, 0.05)';
        ctx.fillRect(ARENA.midX, ARENA.y, ARENA.w / 2, ARENA.h);

        ctx.strokeStyle = 'rgba(255, 209, 102, 0.42)';
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(ARENA.midX, ARENA.y + 8);
        ctx.lineTo(ARENA.midX, ARENA.y + ARENA.h - 8);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.textAlign = 'left';
        ctx.font = 'bold 11px "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif';
        ctx.fillStyle = 'rgba(125, 211, 252, 0.65)';
        ctx.fillText('我方自由布阵区（随意拖放）', ARENA.x + 12, ARENA.y + 20);
        ctx.textAlign = 'right';
        ctx.fillStyle = 'rgba(252, 165, 165, 0.65)';
        ctx.fillText('敌方阵地', ARENA.x + ARENA.w - 12, ARENA.y + 20);
      } else if (this.beatFlash > 0.05) {
        ctx.strokeStyle = `rgba(255, 209, 102, ${this.beatFlash * 0.14})`;
        ctx.lineWidth = 2;
        ctx.strokeRect(ARENA.x + 3, ARENA.y + 3, ARENA.w - 6, ARENA.h - 6);
      }

      // Inner brass trim + 4 corner rivets
      ctx.strokeStyle = '#c9963b';
      ctx.lineWidth = 2;
      ctx.strokeRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);

      [
        [ARENA.x - 5, ARENA.y - 3],
        [ARENA.x + ARENA.w + 1, ARENA.y - 3],
        [ARENA.x - 5, ARENA.y + ARENA.h + 1],
        [ARENA.x + ARENA.w + 1, ARENA.y + ARENA.h + 1],
      ].forEach(([rx, ry]) => {
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(rx, ry, 5, 5);
      });
    }

    _renderGoldGears(ctx, now) {
      const canPreviewMove =
        this.phase === 'fighting' &&
        this.activePlayerTurnUnit &&
        !this.pendingAutoAttack &&
        !this.bulletTimeActive &&
        !this.activeSkySlam &&
        this.crankMode === 'idle' &&
        this.turnMoveLeft > 0 &&
        this.playerTurnAction !== 'mesh' &&
        this.isMouseInArena &&
        !this.isMouseOverActionBar;
      let moveDest = null;
      if (canPreviewMove) {
        const u = this.activePlayerTurnUnit;
        const hoveredEnemy = this.turnActionLeft > 0 ? this._unitAtPixel(this.mouseX, this.mouseY, 'enemy') : null;
        if (hoveredEnemy) {
          const plan = this._computeAutoMoveAttackSpot(u, hoveredEnemy);
          if (plan.valid && plan.needsMove) {
            moveDest = plan.dest;
          }
        } else {
          const dx = this.mouseX - u.x;
          const dy = this.mouseY - u.y;
          const d = Math.hypot(dx, dy);
          if (d >= 10) {
            const md = Math.min(d, u.moveRadius);
            moveDest = this.clampToArena(u.x + (dx / d) * md, u.y + (dy / d) * md, u.radius, false);
          }
        }
      }

      this.goldGears.forEach((g) => {
        const t = g.animT;
        const ease = 1 - Math.pow(1 - t, 3);
        const gx = g.startX + (g.x - g.startX) * ease;
        const gy = g.startY + (g.y - g.startY) * ease - Math.sin(t * Math.PI) * 24;
        const hoverPick =
          moveDest &&
          this._pointToSegDist(g.x, g.y, this.activePlayerTurnUnit.x, this.activePlayerTurnUnit.y, moveDest.x, moveDest.y) <=
            this.activePlayerTurnUnit.radius + 18;

        ctx.save();
        ctx.translate(gx, gy);

        // Pulsing golden tabletop halo
        const pulse = 0.3 + 0.25 * Math.sin(now * 0.01 + g.id);
        ctx.fillStyle = hoverPick ? 'rgba(114, 239, 221, 0.42)' : `rgba(255, 209, 102, ${pulse})`;
        ctx.beginPath();
        ctx.arc(0, 0, hoverPick ? 17 : 13, 0, Math.PI * 2);
        ctx.fill();

        // Crisp rotating pixel brass gear!
        ctx.save();
        ctx.rotate(g.spin);
        ctx.fillStyle = '#b45309';
        for (let i = 0; i < 6; i++) {
          ctx.rotate(Math.PI / 3);
          ctx.fillRect(-2.5, -10.5, 5, 21);
        }
        ctx.fillStyle = hoverPick ? '#fff3b0' : '#ffd166';
        for (let i = 0; i < 6; i++) {
          ctx.rotate(Math.PI / 3);
          ctx.fillRect(-1.8, -9.2, 3.6, 18.4);
        }
        ctx.beginPath();
        ctx.arc(0, 0, 6.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#192930';
        ctx.beginPath();
        ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        if (hoverPick) {
          ctx.textAlign = 'center';
          ctx.font = '900 11px "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif';
          ctx.fillStyle = '#72efdd';
          ctx.fillText(`+${g.value}%⚙️`, 0, -15);
        }
        ctx.restore();
      });
    }

    _renderTutorialScatteredParts(ctx) {
      const tt = this.tutTen;
      if (!tt || tt.scatteredParts.length === 0) return;
      tt.scatteredParts.forEach((p) => {
        ctx.save();
        ctx.translate(p.x, p.y);
        // Ground contact shadow when resting on cobblestones
        if (p.settled) {
          ctx.fillStyle = 'rgba(6, 8, 18, 0.42)';
          ctx.beginPath();
          ctx.ellipse(0, 3, p.size * 0.85, p.size * 0.35, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.rotate(p.angle);
        if (p.kind === 'gear') {
          const r = p.size;
          ctx.fillStyle = '#92400e';
          for (let i = 0; i < 6; i++) {
            ctx.rotate(Math.PI / 3);
            ctx.fillRect(-1.5, -r, 3, r * 2);
          }
          ctx.fillStyle = '#fbbf24';
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.65, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#1e293b';
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.kind === 'spring') {
          ctx.strokeStyle = '#cbd5e1';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-p.size, 0);
          ctx.lineTo(-p.size * 0.45, -3.5);
          ctx.lineTo(0, 3.5);
          ctx.lineTo(p.size * 0.45, -3.5);
          ctx.lineTo(p.size, 0);
          ctx.stroke();
        } else if (p.kind === 'screw') {
          ctx.fillStyle = '#e2e8f0';
          ctx.fillRect(-p.size, -1.6, p.size * 1.4, 3.2);
          ctx.fillStyle = '#94a3b8';
          ctx.fillRect(p.size * 0.2, -3.4, 3.2, 6.8);
          ctx.fillStyle = '#475569';
          ctx.fillRect(p.size * 0.35, -1, 2, 2);
        } else {
          // Brass hex nut
          ctx.fillStyle = '#f59e0b';
          ctx.fillRect(-3.5, -3.5, 7, 7);
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(-1.4, -1.4, 2.8, 2.8);
        }
        ctx.restore();
      });
    }

    _renderSkySlamGroundShadow(ctx, pt, aoeR, progress, isPlunging, isAiming, caster, now, tutorialLabel = null) {
      if (!pt) return;
      const pulse = 0.65 + 0.35 * Math.sin(now * 0.014);
      const tier = caster ? caster.skillTier : 3;
      const isTut = Boolean(tutorialLabel);

      ctx.save();

      if (isPlunging) {
        // Exaggerated massive ominous elliptical shadow rapidly darkening beneath the giant plummeting Orange Cat!
        const liftFactor = 0.62 + progress * 0.64;
        const rx = Math.max(106, aoeR * 1.22) * liftFactor;
        const ry = Math.max(48, aoeR * 0.52) * liftFactor;

        const shadowGrad = ctx.createRadialGradient(pt.x, pt.y + 8, rx * 0.12, pt.x, pt.y + 8, rx);
        shadowGrad.addColorStop(0, 'rgba(4, 5, 14, 0.86)');
        shadowGrad.addColorStop(0.68, 'rgba(6, 8, 22, 0.64)');
        shadowGrad.addColorStop(1, 'rgba(6, 8, 22, 0.0)');
        ctx.fillStyle = shadowGrad;
        ctx.beginPath();
        ctx.ellipse(pt.x, pt.y + 8, rx * 1.08, ry * 1.15, 0, 0, Math.PI * 2);
        ctx.fill();

        // Crisp blazing gold impact landing ring
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.ellipse(pt.x, pt.y + 8, rx * 0.94, ry * 0.94, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Inner impact bullseye glow
        ctx.fillStyle = `rgba(255, 209, 102, ${0.18 + progress * 0.16})`;
        ctx.beginPath();
        ctx.ellipse(pt.x, pt.y + 8, rx * 0.44, ry * 0.44, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (isAiming) {
        const ringCol = tier >= 3 ? '#ff2e4c' : tier === 2 ? '#ff9f1c' : '#4ade80';

        // 1. High-arc dashed leap trajectory from crouching Orange Cat -> sky above target -> straight down!
        if (caster) {
          const sx = caster.renderX;
          const sy = caster.renderY - 12;
          const apexX = sx + (pt.x - sx) * 0.68;
          const apexY = Math.max(ARENA.y + 18, Math.min(sy, pt.y) - 145);

          ctx.save();
          ctx.strokeStyle = 'rgba(255, 209, 102, 0.85)';
          ctx.lineWidth = 2.8;
          ctx.setLineDash([8, 6]);
          ctx.lineDashOffset = -(now * 0.055);
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.quadraticCurveTo(apexX, apexY, pt.x, pt.y - 14);
          ctx.stroke();
          ctx.setLineDash([]);

          // Downward slam-drop chevron arrow pointing straight onto target center
          const bob = Math.sin(now * 0.016) * 4;
          const ay = pt.y - 14 + bob;
          ctx.fillStyle = '#ffd166';
          ctx.strokeStyle = '#141626';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(pt.x, ay + 12);
          ctx.lineTo(pt.x - 8, ay);
          ctx.lineTo(pt.x + 8, ay);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }

        // 2. Ground AoE landing zone preview
        if (isTut) {
          const rx = 122;
          const ry = 54;
          const shadowGrad = ctx.createRadialGradient(pt.x, pt.y + 8, rx * 0.14, pt.x, pt.y + 8, rx);
          shadowGrad.addColorStop(0, 'rgba(255, 46, 76, 0.30)');
          shadowGrad.addColorStop(0.65, 'rgba(10, 12, 28, 0.42)');
          shadowGrad.addColorStop(1, 'rgba(10, 12, 28, 0.0)');
          ctx.fillStyle = shadowGrad;
          ctx.beginPath();
          ctx.ellipse(pt.x, pt.y + 8, rx * 1.04, ry * 1.08, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = `rgba(255, 46, 76, ${0.72 + pulse * 0.28})`;
          ctx.lineWidth = 3.2;
          ctx.setLineDash([8, 5]);
          ctx.lineDashOffset = -(now * 0.03);
          ctx.beginPath();
          ctx.ellipse(pt.x, pt.y + 8, rx * 0.94, ry * 0.94, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.fillStyle = `rgba(255, 209, 102, ${0.14 + pulse * 0.1})`;
          ctx.beginPath();
          ctx.ellipse(pt.x, pt.y + 8, rx * 0.42, ry * 0.42, 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Regular battle: faithful circular AoE footprint + ominous center drop-zone shadow!
          ctx.fillStyle = tier >= 3 ? 'rgba(255, 46, 76, 0.22)' : tier === 2 ? 'rgba(255, 159, 28, 0.20)' : 'rgba(74, 222, 128, 0.18)';
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, aoeR, 0, Math.PI * 2);
          ctx.fill();

          const shadowGrad = ctx.createRadialGradient(pt.x, pt.y + 6, aoeR * 0.08, pt.x, pt.y + 6, aoeR * 0.72);
          shadowGrad.addColorStop(0, 'rgba(6, 8, 22, 0.56)');
          shadowGrad.addColorStop(0.7, 'rgba(6, 8, 22, 0.24)');
          shadowGrad.addColorStop(1, 'rgba(6, 8, 22, 0)');
          ctx.fillStyle = shadowGrad;
          ctx.beginPath();
          ctx.ellipse(pt.x, pt.y + 6, aoeR * 0.74, aoeR * 0.36, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = ringCol;
          ctx.lineWidth = 3;
          ctx.setLineDash([9, 5]);
          ctx.lineDashOffset = -(now * 0.03);
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, aoeR, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.fillStyle = `rgba(255, 209, 102, ${0.16 + pulse * 0.10})`;
          ctx.beginPath();
          ctx.ellipse(pt.x, pt.y + 6, aoeR * 0.34, aoeR * 0.17, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 3. Panicked "!!" / sweat drops on all living enemies caught inside the slam radius!
      const foes = this.units.filter((u) => u.alive && u.team === 'enemy' && !u.hiddenInIntro);
      foes.forEach((m) => {
        let inZone = false;
        if (isTut) {
          const rx = isPlunging ? 132 * (0.55 + progress * 0.55) : 124;
          const ry = isPlunging ? 58 * (0.55 + progress * 0.55) : 56;
          const dx = (m.renderX - pt.x) / Math.max(1, rx);
          const dy = (m.renderY - (pt.y + 8)) / Math.max(1, ry);
          inZone = dx * dx + dy * dy <= 1.25;
        } else {
          inZone = Math.hypot(m.renderX - pt.x, m.renderY - pt.y) <= aoeR + m.radius;
        }
        if (inZone) {
          const jitter = Math.sin(now * 0.04 + m.id * 3.1) * 2.5;
          ctx.textAlign = 'center';
          ctx.font = '900 13px "PingFang SC", "Microsoft YaHei", sans-serif';
          ctx.fillStyle = '#fef08a';
          ctx.fillText(m.id % 2 === 0 ? '💦' : '!!', m.renderX + jitter, m.renderY - 22);
        }
      });

      if (isAiming && tutorialLabel) {
        ctx.textAlign = 'center';
        ctx.font = '900 15px "PingFang SC", "Microsoft YaHei", sans-serif';
        const tw = ctx.measureText(tutorialLabel).width + 24;
        const py = Math.max(ARENA.y + 26, pt.y - 74);
        ctx.fillStyle = 'rgba(18, 8, 22, 0.92)';
        this._roundRectPath(ctx, pt.x - tw / 2, py - 16, tw, 26, 999);
        ctx.fill();
        ctx.strokeStyle = '#ff4d6d';
        ctx.lineWidth = 2.2;
        this._roundRectPath(ctx, pt.x - tw / 2, py - 16, tw, 26, 999);
        ctx.stroke();
        ctx.fillStyle = '#ffd166';
        ctx.fillText(tutorialLabel, pt.x, py + 2);
      }
      ctx.restore();
    }

    _renderSkySlamCat(ctx, unit, targetX, targetY, progress, now) {
      if (!unit) return;
      const p = Math.pow(Math.max(0, Math.min(1, progress)), 2.2); // accelerating heavy gravity slam!
      const startY = Math.min(ARENA.y + 28, targetY - 195);
      const skyX = targetX;
      const skyY = startY + (targetY - startY) * p;
      const skyScale = 1.92 - p * 0.24; // Exaggerated 1.75x giant plummeting Orange Cat!
      const tier = unit.skillTier || 3;

      ctx.save();
      // Full-screen dramatic vertical fiery speedlines rushing past the giant plummeting cat!
      ctx.strokeStyle = tier >= 3 ? 'rgba(255, 209, 102, 0.92)' : 'rgba(255, 224, 130, 0.88)';
      ctx.lineWidth = 4;
      for (let i = -4; i <= 4; i++) {
        const lx = skyX + i * 24;
        const len = 110 + (Math.abs(i) % 2) * 32;
        ctx.beginPath();
        ctx.moveTo(lx, skyY - 10);
        ctx.lineTo(lx, Math.max(ARENA.y, skyY - (10 + len)));
        ctx.stroke();
      }

      // Flaming radiant halo behind giant plummeting Orange Cat
      const aura = ctx.createRadialGradient(skyX, skyY - 14, 10, skyX, skyY - 14, 66 * skyScale);
      aura.addColorStop(0, 'rgba(255, 232, 128, 0.82)');
      aura.addColorStop(
        0.5,
        tier >= 3 ? 'rgba(255, 68, 76, 0.48)' : tier === 2 ? 'rgba(255, 146, 43, 0.42)' : 'rgba(74, 222, 128, 0.36)'
      );
      aura.addColorStop(1, 'rgba(255, 46, 76, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(skyX, skyY - 14, 66 * skyScale, 0, Math.PI * 2);
      ctx.fill();

      // Draw enlarged airborne pixel-art Orange Cat plunging from the sky!
      ctx.translate(skyX, skyY);
      ctx.scale(skyScale, skyScale * 1.08);
      const mockCat = {
        index: unit.id,
        profile: unit.profile,
        state: unit.isSnapped ? 'snapped' : tier >= 3 ? 'perfect' : 'locked',
        progress: 1,
        vitality: unit.vitality,
        keyAngle: unit.keyAngle,
        keyJitterAngle: 0,
        keyJitterX: 0,
        keyJitterY: 0,
        tailPhase: unit.tailPhase,
        clickFlash: 0,
        showVisualClick: false,
      };
      this.sprites.drawCat(ctx, 0, -4, 2.75, mockCat, now);
      ctx.restore();
    }

    // =========================================================================
    // 🥷 SHADOW BLACK CAT — FINALIZED ULTIMATE VFX (「暗影关灯 · 发条弹跳背刺」)
    // =========================================================================

    _drawCrimsonEyesPair(ctx, cx, cy, scale, glowColor, coreColor, trailLen = 36) {
      ctx.save();
      ctx.translate(cx, cy);
      [-1, 1].forEach((side) => {
        const ex = side * 14 * scale;
        // Blazing horizontal anime eye-trail flare
        const grad = ctx.createLinearGradient(ex, 0, ex + side * trailLen * scale, -4 * scale);
        grad.addColorStop(0, glowColor);
        grad.addColorStop(1, 'rgba(255, 46, 76, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(ex - side * 4 * scale, -2.5 * scale);
        ctx.lineTo(ex + side * trailLen * scale, -5.5 * scale);
        ctx.lineTo(ex + side * (trailLen * 0.72) * scale, 2.2 * scale);
        ctx.lineTo(ex - side * 4 * scale, 3.0 * scale);
        ctx.closePath();
        ctx.fill();

        // Sharp feline almond eye outline + glowing core
        ctx.fillStyle = glowColor;
        ctx.beginPath();
        ctx.moveTo(ex - 7 * scale, 0);
        ctx.lineTo(ex, -4.5 * scale);
        ctx.lineTo(ex + 7 * scale, 0);
        ctx.lineTo(ex, 4.0 * scale);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = coreColor;
        ctx.beginPath();
        ctx.moveTo(ex - 4.2 * scale, 0);
        ctx.lineTo(ex, -2.5 * scale);
        ctx.lineTo(ex + 4.2 * scale, 0);
        ctx.lineTo(ex, 2.2 * scale);
        ctx.closePath();
        ctx.fill();

        // Slit cat pupil
        ctx.fillStyle = '#090812';
        ctx.fillRect(Math.round(ex - 0.9 * scale), Math.round(-2.6 * scale), Math.max(2, Math.round(1.8 * scale)), Math.round(5.2 * scale));
      });
      ctx.restore();
    }

    _drawDemonCatInkPool(ctx, x, y, rx, ry, now, accentCol = '#a855f7', angryPulse = 0) {
      ctx.save();
      ctx.translate(x, y);
      const wobble = Math.sin(now * 0.012) * 2.5;
      // Outer ink ripple
      ctx.fillStyle = 'rgba(11, 9, 24, 0.88)';
      ctx.beginPath();
      ctx.ellipse(0, 0, rx + wobble, ry + wobble * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();

      // Menacing pointed shadow cat ears rising out of the ink pool!
      ctx.beginPath();
      ctx.moveTo(-rx * 0.56, -ry * 0.4);
      ctx.lineTo(-rx * 0.74, -ry * 1.48 - angryPulse * 5);
      ctx.lineTo(-rx * 0.14, -ry * 0.75);
      ctx.moveTo(rx * 0.56, -ry * 0.4);
      ctx.lineTo(rx * 0.74, -ry * 1.48 - angryPulse * 5);
      ctx.lineTo(rx * 0.14, -ry * 0.75);
      ctx.fill();

      // Subtle purple-crimson rim stroke
      ctx.strokeStyle = accentCol;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx * 0.94 + wobble, ry * 0.92 + wobble * 0.35, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Mischievous glowing shadow eyes & jagged grin inside the ink pool!
      const eyeGlow = 0.75 + 0.25 * Math.sin(now * 0.02);
      ctx.globalAlpha = eyeGlow;
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(Math.round(-rx * 0.34), Math.round(-ry * 0.34), 7, 3);
      ctx.fillRect(Math.round(rx * 0.34 - 7), Math.round(-ry * 0.34), 7, 3);
      ctx.fillStyle = '#ff2e4c';
      ctx.fillRect(Math.round(-rx * 0.34 + 2), Math.round(-ry * 0.34), 3, 3);
      ctx.fillRect(Math.round(rx * 0.34 - 5), Math.round(-ry * 0.34), 3, 3);

      // Grinning toothy crescent
      ctx.strokeStyle = '#ff4d6d';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, ry * 0.05, rx * 0.32, 0.18 * Math.PI, 0.82 * Math.PI);
      ctx.stroke();
      ctx.restore();
    }

    _renderShadowAimGround(ctx, unit, now) {
      const target = this._getShadowAimTarget(this.aimPoint);
      const tx = target ? target.renderX : this.aimPoint.x;
      const ty = target ? target.renderY : this.aimPoint.y;
      const pulse = 0.55 + 0.45 * Math.sin(now * 0.014);

      ctx.save();
      // Finalized Shadow Cat aiming: Melted black-ink shadow trail slithering across ground + demon cat shadow pool under target!
      const sx = unit.renderX;
      const sy = unit.renderY + 14;
      const ex = tx;
      const ey = ty + 14;
      const dx = ex - sx;
      const dy = ey - sy;
      const dist = Math.max(1, Math.hypot(dx, dy));
      const nx = -dy / dist;
      const ny = dx / dist;

      // Caster's melted ink puddle
      ctx.fillStyle = 'rgba(12, 10, 26, 0.90)';
      ctx.beginPath();
      ctx.ellipse(sx, sy, 35, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(168, 85, 247, 0.55)';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Flowing dark ink river connecting caster puddle to target puddle
      ctx.strokeStyle = 'rgba(14, 11, 30, 0.88)';
      ctx.lineWidth = 16;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = 0; i <= 18; i++) {
        const t = i / 18;
        const wv = Math.sin(t * 8 - now * 0.012) * 8 * Math.sin(t * Math.PI);
        const px = sx + dx * t + nx * wv;
        const py = sy + dy * t + ny * wv;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      // Sneaky glowing crimson-gold cat eyes sliding along the ink stream toward the target!
      const eyeT = (now * 0.0014) % 1;
      const exEye = sx + dx * eyeT;
      const eyEye = sy + dy * eyeT;
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(Math.round(exEye - 6), Math.round(eyEye - 2), 4, 2.5);
      ctx.fillRect(Math.round(exEye + 2), Math.round(eyEye - 2), 4, 2.5);
      ctx.fillStyle = '#ff2e4c';
      ctx.fillRect(Math.round(exEye - 5), Math.round(eyEye - 2), 2, 2.5);
      ctx.fillRect(Math.round(exEye + 3), Math.round(eyEye - 2), 2, 2.5);

      // Menacing demon-cat ink pool engulfing the target's feet!
      this._drawDemonCatInkPool(ctx, ex, ey, 45, 20, now, this.aimIsChainRecast ? '#ff2e4c' : '#a855f7', pulse);
      ctx.restore();
    }

    _renderShadowAimForeground(ctx, unit, now) {
      const target = this._getShadowAimTarget(this.aimPoint);
      const tx = target ? target.renderX : this.aimPoint.x;
      const ty = target ? target.renderY : this.aimPoint.y;

      ctx.save();
      // Panicked slipping enemy over demon ink pool!
      if (target) {
        ctx.textAlign = 'center';
        ctx.font = '900 14px "PingFang SC", "Microsoft YaHei", sans-serif';
        ctx.fillStyle = '#e9d5ff';
        ctx.fillText('💦!!', tx + Math.sin(now * 0.055) * 3, ty - 34);
      }

      // Crisp floating instruction pill above target!
      const label = this.aimIsChainRecast
        ? `🔥 连斩 ×${this.aimChainCount} · 点击此敌立刻再斩！`
        : '🌙 点击释放 · 暗影关灯弹跳背刺！';
      ctx.textAlign = 'center';
      ctx.font = '900 13.5px "PingFang SC", "Microsoft YaHei", sans-serif';
      const tw = ctx.measureText(label).width + 22;
      const py = Math.max(ARENA.y + 24, ty - 62);
      const px = Math.max(ARENA.x + tw / 2 + 8, Math.min(ARENA.x + ARENA.w - tw / 2 - 8, tx));
      ctx.fillStyle = this.aimIsChainRecast ? 'rgba(69, 10, 26, 0.94)' : 'rgba(16, 10, 26, 0.92)';
      this._roundRectPath(ctx, px - tw / 2, py - 14, tw, 24, 999);
      ctx.fill();
      ctx.strokeStyle = this.aimIsChainRecast ? '#ffd166' : '#ff2e4c';
      ctx.lineWidth = 2;
      this._roundRectPath(ctx, px - tw / 2, py - 14, tw, 24, 999);
      ctx.stroke();
      ctx.fillStyle = '#ffd166';
      ctx.fillText(label, px, py + 3);

      // Explicit clickable in-canvas "Cancel Chain Recast" button for one-hand / trackpad play!
      if (this.aimIsChainRecast) {
        const r = this._getAimCancelBtnRect();
        ctx.fillStyle = this.hoverAimCancelBtn ? 'rgba(225, 29, 72, 0.94)' : 'rgba(20, 18, 38, 0.92)';
        this._roundRectPath(ctx, r.x, r.y, r.w, r.h, 999);
        ctx.fill();
        ctx.strokeStyle = this.hoverAimCancelBtn ? '#ffd166' : '#94a3b8';
        ctx.lineWidth = 2;
        this._roundRectPath(ctx, r.x, r.y, r.w, r.h, 999);
        ctx.stroke();
        ctx.font = '800 12.5px "PingFang SC", "Microsoft YaHei", sans-serif';
        ctx.fillStyle = this.hoverAimCancelBtn ? '#fffbeb' : '#e2e8f0';
        ctx.fillText('✕ 取消连斩  [右键 / ESC]', r.x + r.w / 2, r.y + 18);
      }
      ctx.restore();
    }

    _renderShadowUltGround(ctx, ult, now) {
      const { elapsed, popAt, impactAt, duration, targetX, targetY, behindX, behindY, killed, tier } = ult;
      ctx.save();
      // Persistent demon shadow ink pool under target & behind landing spot!
      const poolFade =
        elapsed < impactAt ? 1 : Math.max(killed && tier >= 3 ? 0.84 : 0, 1 - (elapsed - impactAt) / Math.max(0.01, duration - impactAt));
      ctx.globalAlpha = poolFade;
      const boil = elapsed < popAt ? 1 + Math.sin(now * 0.065) * 0.14 : 1;
      this._drawDemonCatInkPool(
        ctx,
        behindX,
        behindY + 14,
        44 * boil,
        19 * boil,
        now,
        killed && tier >= 3 ? '#ff2e4c' : elapsed >= ult.chargeAt && elapsed < impactAt ? '#ffd166' : '#a855f7',
        0.85
      );
      // Subtle dark ink link smudge back under target
      ctx.fillStyle = 'rgba(15, 11, 30, 0.74)';
      ctx.beginPath();
      ctx.ellipse((targetX + behindX) * 0.5, (targetY + behindY) * 0.5 + 14, 40, 15, 0, 0, Math.PI * 2);
      ctx.fill();

      // 3-Tier kill-reset crimson shadow ripples pulsing out for seamless next strike!
      if (elapsed >= impactAt && killed && tier >= 3) {
        for (let rIdx = 0; rIdx < 2; rIdx++) {
          const ph = ((elapsed - impactAt) * 2.5 + rIdx * 0.5) % 1;
          ctx.strokeStyle = `rgba(255, 46, 76, ${(1 - ph) * 0.92})`;
          ctx.lineWidth = 2.8;
          ctx.beginPath();
          ctx.ellipse(behindX, behindY + 14, 34 + ph * 48, 14 + ph * 20, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    _renderShadowUltForeground(ctx, ult, now) {
      const { unit, elapsed, chargeAt, popAt, impactAt, duration, targetX, targetY, behindX, behindY, tier } = ult;
      ctx.save();

      // =====================================================================
      // BEAT 1 (0.00..0.24s) + TRANSITION TO BEAT 2 (0.19..0.34s):
      // Lights-Out Blackout + Blazing Crimson Cat Eyes
      // smoothly revealing the Brass Clockwork Golden Glow in the Ink Pool!
      // =====================================================================
      if (elapsed < impactAt) {
        // 1. Dynamic lights-out curtain: starts already dark when seamlessly chained from Cut-In!
        let darkAlpha = 0;
        if (ult.fromCutIn) {
          if (elapsed < popAt) {
            const cp = _clamp01(elapsed / Math.max(0.01, popAt));
            darkAlpha = 0.88 - cp * 0.14;
          } else {
            const jp = _clamp01((elapsed - popAt) / Math.max(0.01, impactAt - popAt));
            darkAlpha = Math.max(0, 0.74 * (1 - jp * 0.88));
          }
        } else if (elapsed < 0.045) {
          darkAlpha = (elapsed / 0.045) * 0.92;
        } else if (elapsed < chargeAt) {
          darkAlpha = 0.92;
        } else if (elapsed < popAt) {
          const cp = _clamp01((elapsed - chargeAt) / Math.max(0.01, popAt - chargeAt));
          darkAlpha = 0.92 - cp * 0.16;
        } else {
          const jp = _clamp01((elapsed - popAt) / Math.max(0.01, impactAt - popAt));
          darkAlpha = Math.max(0, 0.76 * (1 - jp * 0.85));
        }
        if (darkAlpha > 0.01) {
          ctx.fillStyle = `rgba(4, 3, 12, ${darkAlpha})`;
          ctx.fillRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
        }

        // 2. Blazing sharp crimson-gold cat eyes (shown when not already handled by Cut-In!)
        if (!ult.fromCutIn && elapsed >= 0.03 && elapsed < popAt + 0.04) {
          const eyeIn = _clamp01((elapsed - 0.03) / 0.12);
          const eyeOut = elapsed < chargeAt + 0.04 ? 1 : Math.max(0, 1 - (elapsed - (chargeAt + 0.04)) / 0.14);
          const eyeScale = 0.88 + _easeOutBack(eyeIn) * 0.72;
          const eyeY = targetY - 52 + (1 - eyeOut) * 18;
          ctx.save();
          ctx.globalAlpha = eyeOut;
          this._drawCrimsonEyesPair(ctx, (targetX + behindX) * 0.5, eyeY, eyeScale, "#ff2e4c", "#fff3b0", 48);
          ctx.restore();
        }

        // 3. Beat 2 (chargeAt..popAt): Exaggerated large brass clockwork golden glow + dual spinning gear halo in the ink pool!
        if (elapsed >= chargeAt && elapsed < popAt) {
          const cp = _clamp01((elapsed - chargeAt) / Math.max(0.01, popAt - chargeAt));
          const poolX = behindX;
          const poolY = behindY + 14;

          this._drawDemonCatInkPool(ctx, poolX, poolY, 54 * (1 - cp * 0.10), 23 * (1 - cp * 0.10), now, "#ffd166", 1);

          const glowR = 28 + cp * 58;
          const g = ctx.createRadialGradient(poolX, poolY, 3, poolX, poolY, glowR);
          g.addColorStop(0, `rgba(255, 250, 205, ${0.98 * cp})`);
          g.addColorStop(0.42, `rgba(255, 209, 102, ${0.84 * cp})`);
          g.addColorStop(0.75, `rgba(168, 85, 247, ${0.48 * cp})`);
          g.addColorStop(1, "rgba(168, 85, 247, 0)");
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.ellipse(poolX, poolY, glowR, glowR * 0.48, 0, 0, Math.PI * 2);
          ctx.fill();

          // Dual counter-rotating brass gear halos charging up inside the ink pool!
          [-1, 1].forEach((dir, idx) => {
            ctx.save();
            ctx.translate(poolX, poolY);
            ctx.scale(1, 0.44);
            ctx.rotate(dir * cp * Math.PI * 2.6);
            ctx.strokeStyle = idx === 0 ? "#ffd166" : "#ff4d6d";
            ctx.lineWidth = idx === 0 ? 4 : 2.6;
            ctx.setLineDash([10, 5]);
            ctx.beginPath();
            ctx.arc(0, 0, (idx === 0 ? 44 : 26) - cp * 8, 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.restore();
          });
        }

        // 4. Beat 3 (popAt..impactAt): Exaggerated giant 360° crimson-violet Full-Moon Claw Wheel Flip!
        if (elapsed >= popAt) {
          const jp = _clamp01((elapsed - popAt) / Math.max(0.01, impactAt - popAt));

          ctx.save();
          ctx.strokeStyle = `rgba(255, 209, 102, ${(1 - jp) * 0.96})`;
          ctx.lineWidth = 4.8;
          ctx.setLineDash([10, 5]);
          ctx.beginPath();
          ctx.ellipse(behindX, behindY + 14, 28 + jp * 58, 12 + jp * 24, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();

          const arcLift = Math.sin(jp * Math.PI) * 112;
          const sx = behindX + (targetX - behindX) * Math.sin(jp * Math.PI) * 0.52;
          const sy = behindY - arcLift;
          const flipAngle = -jp * Math.PI * 2;

          // Exaggerated giant 360° Full-Moon Violet-Crimson Claw Wheel spinning around airborne Shadow Cat!
          ctx.save();
          ctx.translate(sx, sy);
          ctx.rotate(flipAngle);
          ctx.strokeStyle = "rgba(124, 58, 237, 0.72)";
          ctx.lineWidth = 14;
          ctx.beginPath();
          ctx.arc(0, 0, 48, -0.4, Math.PI * 1.45);
          ctx.stroke();
          ctx.strokeStyle = "#ff2e4c";
          ctx.lineWidth = 7;
          ctx.beginPath();
          ctx.arc(0, 0, 42, -0.2, Math.PI * 1.25);
          ctx.stroke();
          ctx.strokeStyle = "#fff3b0";
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.arc(0, 0, 38, 0, Math.PI * 1.05);
          ctx.stroke();

          const mockCat = {
            index: unit.id,
            profile: unit.profile,
            state: tier >= 3 ? "perfect" : "locked",
            progress: 1,
            vitality: unit.vitality,
            keyAngle: unit.keyAngle + jp * 36,
            keyJitterAngle: 0,
            keyJitterX: 0,
            keyJitterY: 0,
            tailPhase: unit.tailPhase + jp * 24,
            clickFlash: 0,
            showVisualClick: false,
          };
          this.sprites.drawCat(ctx, 0, -4, 3.25, mockCat, now);
          ctx.restore();

          // Giant triple downward razor-claw arcs slashing across target!
          if (jp > 0.45) {
            const cp = _clamp01((jp - 0.45) / 0.55);
            ctx.save();
            ctx.translate(targetX, targetY - 6);
            [-12, 0, 12].forEach((rOff, idx) => {
              ctx.strokeStyle = idx === 1 ? "#ff2e4c" : "#ef476f";
              ctx.lineWidth = idx === 1 ? 8 : 5;
              ctx.beginPath();
              ctx.arc(0, 0, 46 + rOff, -1.4, -1.4 + cp * 2.75);
              ctx.stroke();
              ctx.strokeStyle = "#fff3b0";
              ctx.lineWidth = idx === 1 ? 3 : 1.6;
              ctx.beginPath();
              ctx.arc(0, 0, 44 + rOff, -1.25, -1.25 + cp * 2.5);
              ctx.stroke();
            });
            ctx.restore();
          }
        }
      } else {
        // BEAT 4: Giant Splashing Ink Wave Crown (14 droplets) + 112px Wide Triple Crimson Claw Rift!
        const postT = _clamp01((elapsed - impactAt) / Math.max(0.01, duration - impactAt));

        const splashAlpha = Math.max(0, 1 - postT * 1.22);
        if (splashAlpha > 0.02) {
          ctx.save();
          ctx.globalAlpha = splashAlpha;
          for (let i = 0; i < 14; i++) {
            const ang = (i * Math.PI * 2) / 14 + 0.25;
            const dist = 20 + postT * 78;
            const dx = targetX + Math.cos(ang) * dist;
            const dy = targetY + 6 + Math.sin(ang) * dist * 0.48 - Math.sin(postT * Math.PI) * 28;
            ctx.fillStyle = i % 3 === 0 ? "#141226" : i % 3 === 1 ? "#7c3aed" : "#ff2e4c";
            ctx.beginPath();
            ctx.arc(dx, dy, 6.8 * (1 - postT * 0.42), 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }

        const scarAlpha = Math.max(0, 1 - postT * 1.25);
        if (scarAlpha > 0.02) {
          ctx.save();
          ctx.translate(targetX, targetY - 4);
          ctx.rotate(-0.52);
          ctx.globalAlpha = scarAlpha;
          ctx.lineCap = "round";
          [-15, 0, 15].forEach((off, idx) => {
            const halfL = idx === 1 ? 58 : 46;
            ctx.strokeStyle = "#ff2e4c";
            ctx.lineWidth = idx === 1 ? 8.5 : 6;
            ctx.beginPath();
            ctx.moveTo(-halfL, off);
            ctx.lineTo(halfL, off);
            ctx.stroke();
            ctx.strokeStyle = "#ffffff";
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            ctx.moveTo(-halfL * 0.82, off);
            ctx.lineTo(halfL * 0.82, off);
            ctx.stroke();
          });
          ctx.restore();
        }
      }
      ctx.restore();
    }

    // =========================================================================
    // 🧙 STATIC SPHYNX CAT — FINALIZED ULTIMATE VFX (「毛毯狂蹭 · 终极静电一指禅」)
    // =========================================================================

    _drawJaggedBolt(ctx, x1, y1, x2, y2, mainCol, coreCol, width, segs = 7, jitter = 18, seed = 0, withBranch = false) {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const len = Math.max(1, Math.hypot(dx, dy));
      const nx = -dy / len;
      const ny = dx / len;
      const pts = [{ x: x1, y: y1 }];
      for (let i = 1; i < segs; i++) {
        const t = i / segs;
        const n = Math.sin(seed * 1.7 + i * 4.3) * 0.65 + Math.cos(seed * 2.9 + i * 7.1) * 0.35;
        const off = n * jitter * Math.sin(t * Math.PI);
        pts.push({ x: x1 + dx * t + nx * off, y: y1 + dy * t + ny * off });
      }
      pts.push({ x: x2, y: y2 });

      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'miter';
      ctx.strokeStyle = mainCol;
      ctx.lineWidth = width;
      ctx.beginPath();
      pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.stroke();

      ctx.strokeStyle = coreCol;
      ctx.lineWidth = Math.max(1.5, width * 0.38);
      ctx.beginPath();
      pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.stroke();

      if (withBranch && pts.length >= 4) {
        const mid = pts[Math.floor(pts.length * 0.48)];
        const bDir = seed % 2 === 0 ? 1 : -1;
        const bx1 = mid.x + dx * 0.14 + nx * bDir * 20;
        const by1 = mid.y + dy * 0.14 + ny * bDir * 20;
        const bx2 = bx1 + dx * 0.12 + nx * bDir * 16;
        const by2 = by1 + dy * 0.12 + ny * bDir * 16;
        ctx.strokeStyle = mainCol;
        ctx.lineWidth = Math.max(2, width * 0.52);
        ctx.beginPath();
        ctx.moveTo(mid.x, mid.y);
        ctx.lineTo(bx1, by1);
        ctx.lineTo(bx2, by2);
        ctx.stroke();
        ctx.strokeStyle = coreCol;
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawEnemyXraySkeleton(ctx, cx, cy, u, now) {
      ctx.save();
      ctx.translate(cx, cy);
      // Exaggerated 1.35x jolting X-ray silhouette so it reads with instant comedic punch even at low pixel resolution!
      ctx.scale(1.35, 1.35);
      const r = Math.max(19, u.radius || 22);
      // Outer neon electric shock halo
      ctx.fillStyle = 'rgba(114, 239, 221, 0.34)';
      ctx.beginPath();
      ctx.ellipse(0, 2, r * 1.18, r * 1.12, 0, 0, Math.PI * 2);
      ctx.fill();

      // High-contrast jet-black X-ray silhouette plate with bright cyan border!
      ctx.fillStyle = '#050712';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(0, 2, r * 0.94, r * 0.88, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Bold comic pixel skull + wide shocked eye sockets
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-11, -15, 22, 12);
      ctx.fillRect(-8, -18, 16, 4);
      ctx.fillStyle = '#050712';
      ctx.fillRect(-8, -12, 6, 6);
      ctx.fillRect(2, -12, 6, 6);
      ctx.fillStyle = '#72efdd';
      ctx.fillRect(-6, -10, 2.5, 2.5);
      ctx.fillRect(4, -10, 2.5, 2.5);

      // Bold pixel spine & 3 ribs + spinning brass gear heart inside!
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(-2, -3, 4, 16);
      [-1, 4, 9].forEach((ry) => {
        ctx.fillRect(-10, ry, 20, 2.5);
      });
      ctx.save();
      ctx.translate(0, 5);
      ctx.rotate(now * 0.036);
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(-4.5, -1.8, 9, 3.6);
      ctx.fillRect(-1.8, -4.5, 3.6, 9);
      ctx.restore();

      // Crackling bolts snapping outward around the oversized X-ray skeleton!
      ctx.strokeStyle = '#72efdd';
      ctx.lineWidth = 2;
      for (let i = 0; i < 4; i++) {
        const ang = (now * 0.024 + i * 1.57) % (Math.PI * 2);
        const sx = Math.cos(ang) * (r + 1);
        const sy = Math.sin(ang) * (r * 0.86);
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + Math.cos(ang + 0.5) * 10, sy + Math.sin(ang + 0.5) * 10);
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawMagePoseCat(ctx, cx, cy, mockCat, isAiming, ult, now) {
      const elapsed = ult ? ult.elapsed : 0;
      const impactAt = ult ? ult.impactAt : 0.24;
      const postCast = Boolean(ult && elapsed >= impactAt);

      if (isAiming) {
        // Warm pink plaid fleece blanket underneath Sphynx!
        ctx.save();
        ctx.fillStyle = "#fbcfe8";
        ctx.strokeStyle = "#ec4899";
        ctx.lineWidth = 2;
        this._roundRectPath(ctx, cx - 32, cy + 5, 64, 20, 8);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = "rgba(244, 114, 182, 0.55)";
        ctx.lineWidth = 2;
        for (let x = cx - 22; x <= cx + 22; x += 11) {
          ctx.beginPath();
          ctx.moveTo(x, cy + 6);
          ctx.lineTo(x, cy + 24);
          ctx.stroke();
        }

        // Brightening lightbulb static glow around frantically rubbing hairless cat!
        const bulb = 0.55 + 0.45 * Math.sin(now * 0.028);
        const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, 38 + bulb * 10);
        g.addColorStop(0, `rgba(255, 255, 255, ${0.55 + bulb * 0.25})`);
        g.addColorStop(0.5, `rgba(114, 239, 221, ${0.42 + bulb * 0.2})`);
        g.addColorStop(1, "rgba(192, 132, 252, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, 38 + bulb * 10, 0, Math.PI * 2);
        ctx.fill();

        // Frantic side-to-side belly rub roll on the blanket!
        const rub = Math.sin(now * 0.048);
        const rx = cx + rub * 9;
        ctx.translate(rx, cy + 12);
        ctx.rotate(rub * 0.34);
        ctx.scale(1.12, 0.88);
        ctx.translate(-rx, -(cy + 12));
        this.sprites.drawCat(ctx, rx - 3, cy - 1, 2.75, mockCat, now);
        ctx.restore();

        // Crackling static arcs popping off the blanket!
        for (let i = 0; i < 4; i++) {
          const ang = now * 0.015 + i * 1.57;
          this._drawJaggedBolt(
            ctx,
            cx + Math.cos(ang) * 10,
            cy + Math.sin(ang) * 8,
            cx + Math.cos(ang) * 32,
            cy + Math.sin(ang) * 24,
            i % 2 === 0 ? "#72efdd" : "#c084fc",
            "#ffffff",
            2.2,
            4,
            7,
            now * 0.05 + i
          );
        }
        return;
      }

      // Post-cast: tiny shock recoil shiver shaking numb paw!
      const recoilX = postCast ? Math.sin(now * 0.09) * 3.2 : 0;
      this.sprites.drawCat(ctx, cx - 3 + recoilX, cy - 3, 2.75, mockCat, now);
      if (postCast && elapsed < ult.duration - 0.04) {
        ctx.save();
        ctx.textAlign = "center";
        ctx.font = "900 12px \"PingFang SC\", \"Microsoft YaHei\", sans-serif";
        ctx.fillStyle = "#72efdd";
        ctx.fillText("⚡嘶~", cx - 18, cy - 22);
        ctx.restore();
      }
    }

    _renderMageAimGround(ctx, unit, now) {
      const pt = this.aimPoint;
      if (!pt) return;
      const r = this.getSkillAoERadius(unit);
      const pulse = 0.55 + 0.45 * Math.sin(now * 0.016);
      const targets = this._getMagePreviewTargets(unit, pt);

      ctx.save();
      ctx.fillStyle = `rgba(114, 239, 221, ${0.18 + pulse * 0.08})`;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "#72efdd";
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 5]);
      ctx.lineDashOffset = -(now * 0.05);
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      if (targets.length > 0) {
        let prev = { x: unit.renderX, y: unit.renderY - 12 };
        targets.forEach((f, idx) => {
          if (unit.skillTier < 3) {
            this._drawJaggedBolt(
              ctx,
              prev.x,
              prev.y,
              f.renderX,
              f.renderY - 4,
              "rgba(192, 132, 252, 0.65)",
              "#ffffff",
              2.4,
              6,
              10,
              Math.floor(now / 90) + idx * 3
            );
          }
          ctx.strokeStyle = "#ffd166";
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.ellipse(f.renderX, f.renderY + 14, f.radius + 7, 11, 0, 0, Math.PI * 2);
          ctx.stroke();
          prev = { x: f.renderX, y: f.renderY - 4 };
        });
      }
      ctx.restore();
    }

    _renderMageAimForeground(ctx, unit, now) {
      const pt = this.aimPoint;
      if (!pt) return;
      const r = this.getSkillAoERadius(unit);
      const targets = this._getMagePreviewTargets(unit, pt);

      ctx.save();
      targets.forEach((f) => {
        const jx = Math.sin(now * 0.05 + f.id * 2.1) * 2.6;
        ctx.textAlign = "center";
        ctx.font = "900 13.5px \"PingFang SC\", \"Microsoft YaHei\", sans-serif";
        ctx.fillStyle = "#72efdd";
        ctx.fillText("⚡?", f.renderX + jx, f.renderY - 34);
      });

      const label =
        unit.skillTier >= 3
          ? "🧶 点击释放 · 静电一指禅 + 静电毛毛云！"
          : "🧶 点击释放 · 静电一指禅高压链电！";
      ctx.textAlign = "center";
      ctx.font = "900 13.5px \"PingFang SC\", \"Microsoft YaHei\", sans-serif";
      const tw = ctx.measureText(label).width + 22;
      const py = Math.max(ARENA.y + 24, pt.y - r - 18);
      const px = Math.max(ARENA.x + tw / 2 + 8, Math.min(ARENA.x + ARENA.w - tw / 2 - 8, pt.x));
      ctx.fillStyle = "rgba(14, 14, 34, 0.92)";
      this._roundRectPath(ctx, px - tw / 2, py - 14, tw, 24, 999);
      ctx.fill();
      ctx.strokeStyle = "#72efdd";
      ctx.lineWidth = 2;
      this._roundRectPath(ctx, px - tw / 2, py - 14, tw, 24, 999);
      ctx.stroke();
      ctx.fillStyle = "#ffd166";
      ctx.fillText(label, px, py + 3);
      ctx.restore();
    }

    _renderMageUltForeground(ctx, ult, now) {
      const { unit, targetX, targetY, targets, elapsed, impactAt, duration } = ult;
      const ux = unit.renderX;
      const uy = unit.renderY;
      ctx.save();

      if (elapsed < impactAt) {
        if (ult.fromCutIn) {
          ctx.restore();
          return;
        }
        const p = _clamp01(elapsed / impactAt);
        // Enlarged serious pink toe-bean paw reaching out to "BOOP!" with sparking fingertip!
        const pawX = ux + 18 + _easeOutBack(p) * 32;
        const pawY = uy - 6;
        ctx.fillStyle = "#f9c5d1";
        ctx.strokeStyle = "#141626";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.ellipse(pawX, pawY, 13, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#fb7185";
        ctx.beginPath();
        ctx.ellipse(pawX - 2, pawY + 1, 5, 4, 0, 0, Math.PI * 2);
        ctx.fill();
        [
          [6, -5],
          [9, 0],
          [6, 5],
        ].forEach(([ox, oy]) => {
          ctx.beginPath();
          ctx.arc(pawX + ox, pawY + oy, 2.5, 0, Math.PI * 2);
          ctx.fill();
        });

        const sg = ctx.createRadialGradient(pawX + 12, pawY, 1, pawX + 12, pawY, 12 + p * 10);
        sg.addColorStop(0, "#ffffff");
        sg.addColorStop(0.5, "#72efdd");
        sg.addColorStop(1, "rgba(114, 239, 221, 0)");
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(pawX + 12, pawY, 12 + p * 10, 0, Math.PI * 2);
        ctx.fill();

        ctx.textAlign = "center";
        ctx.font = "900 15px \"PingFang SC\", \"Microsoft YaHei\", sans-serif";
        ctx.fillStyle = "#090812";
        ctx.fillText("Boop! ⚡", pawX + 12, pawY - 17);
        ctx.fillStyle = "#ffd166";
        ctx.fillText("Boop! ⚡", pawX + 10, pawY - 19);
      } else {
        const postT = _clamp01((elapsed - impactAt) / Math.max(0.01, duration - impactAt));
        const boltAlpha = Math.max(0, 1 - postT * 1.35);
        if (boltAlpha > 0.02) {
          ctx.globalAlpha = boltAlpha;
          const pawTipX = ux + 18;
          const pawTipY = uy - 6;
          const mainTarget = targets[0] || { renderX: targetX, renderY: targetY };
          // Screen-spanning ultra-thick branching high-voltage lightning tree!
          this._drawJaggedBolt(ctx, pawTipX, pawTipY, mainTarget.renderX, mainTarget.renderY - 4, "#72efdd", "#ffffff", 13.5, 9, 30, Math.floor(now / 42), true);
          this._drawJaggedBolt(ctx, pawTipX, pawTipY, mainTarget.renderX, mainTarget.renderY - 4, "#c084fc", "#ffffff", 6.5, 8, 36, Math.floor(now / 42) + 7, true);
          let prev = mainTarget;
          targets.slice(1).forEach((f, idx) => {
            this._drawJaggedBolt(ctx, prev.renderX, prev.renderY - 4, f.renderX, f.renderY - 4, "#72efdd", "#ffffff", 9.5, 7, 22, Math.floor(now / 42) + idx * 5, true);
            prev = f;
          });
          // Wide ground electric corona engulfing the entire target AoE!
          const corona = ctx.createRadialGradient(targetX, targetY, 8, targetX, targetY, (ult.aoeR || 98) * 1.28);
          corona.addColorStop(0, "rgba(255, 255, 255, 0.45)");
          corona.addColorStop(0.55, "rgba(114, 239, 221, 0.28)");
          corona.addColorStop(1, "rgba(192, 132, 252, 0)");
          ctx.fillStyle = corona;
          ctx.beginPath();
          ctx.arc(targetX, targetY, (ult.aoeR || 98) * 1.28, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    _renderMageDelayedZonesForeground(ctx, now) {
      this.delayedZones.forEach((dz) => {
        const maxT = dz.maxTime || 0.85;
        const p = _clamp01(1 - dz.timeLeft / maxT);
        const pulse = 0.5 + 0.5 * Math.sin(now * (0.018 + p * 0.03));

        ctx.save();
        // Oversized exaggerated 1.32x Fluffy Bubbling "Static Fur Cloud" with bold pink static bristles!
        const cy = dz.y - 68 + Math.sin(now * 0.012) * 5;
        const sc = 1.32 + p * 0.22;
        ctx.translate(dz.x, cy);
        ctx.scale(sc, sc);
        [
          [-28, 4, 20],
          [28, 4, 20],
          [-13, -9, 24],
          [15, -8, 22],
          [0, 6, 22],
        ].forEach(([ox, oy, rad], i) => {
          ctx.fillStyle = i % 2 === 0 ? "rgba(139, 92, 246, 0.94)" : "rgba(99, 102, 241, 0.95)";
          ctx.beginPath();
          ctx.arc(ox, oy, rad, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.strokeStyle = "#f9a8d4";
        ctx.lineWidth = 3.2;
        for (let i = -2; i <= 2; i++) {
          ctx.beginPath();
          ctx.moveTo(i * 13, -20);
          ctx.lineTo(i * 16 + Math.sin(now * 0.03 + i) * 4, -36);
          ctx.stroke();
        }
        if (pulse > 0.40) {
          this._drawJaggedBolt(ctx, 0, 14, (Math.random() - 0.5) * 40, 56, "#72efdd", "#ffffff", 4, 5, 12, Math.floor(now / 55));
        }
        ctx.restore();
      });
    }

    // =========================================================================
    // 🎬 UNIFIED DIAGONAL ANIME CUT-IN SOLO BANNER (方案 1: 6× 像素怼脸 + 专属独奏)
    // =========================================================================

    _drawCutInGear(ctx, x, y, r, teeth, rot, color) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.fillStyle = color;
      ctx.strokeStyle = color;
      const outerR = r;
      const rimR = r * 0.62;
      const toothLen = r * 0.34;
      const toothW = r * 0.24;
      for (let i = 0; i < teeth; i++) {
        ctx.rotate((Math.PI * 2) / teeth);
        ctx.fillRect(-toothW * 0.5, -outerR, toothW, toothLen);
      }
      ctx.lineWidth = r * 0.28;
      ctx.beginPath();
      ctx.arc(0, 0, rimR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    _renderUltCutIn(ctx, cut, now) {
      const { kind, unit, elapsed, duration, isFastChain, chainCount } = cut;
      const p = _clamp01(elapsed / Math.max(0.01, duration));
      const openP = _easeOutCubic(_clamp01(elapsed / 0.065));
      const closeP = _clamp01((duration - elapsed) / 0.065);
      const env = Math.min(openP, closeP);
      if (env <= 0.01) return;

      const cx = ARENA.x + ARENA.w * 0.5;
      const cy = ARENA.y + ARENA.h * 0.50;
      const stripH = (isFastChain ? 116 : 162) * env;
      const stripW = ARENA.w + 90;

      ctx.save();
      // Clip cleanly inside the battlefield arena so top ATB timeline stays tidy!
      ctx.beginPath();
      ctx.rect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
      ctx.clip();

      // 1. Dramatic outer contrast dim (Shadow Cat snaps straight to pitch-black lights-out!)
      ctx.fillStyle =
        kind === 'assassin'
          ? `rgba(4, 3, 12, ${0.93 * openP})`
          : `rgba(8, 7, 22, ${0.64 * env})`;
      ctx.fillRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);

      // 2. Diagonal anime Cut-In strip transform (-3.8° sleek slant!)
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(kind === 'assassin' ? -0.072 : -0.058);

      // Strip clipping rect
      ctx.save();
      ctx.beginPath();
      ctx.rect(-stripW / 2, -stripH / 2, stripW, stripH);
      ctx.clip();

      // 2a. Archetype gradient backdrop
      const bgGrad = ctx.createLinearGradient(-stripW / 2, 0, stripW / 2, 0);
      if (kind === 'tank') {
        bgGrad.addColorStop(0, '#451a03');
        bgGrad.addColorStop(0.45, '#b45309');
        bgGrad.addColorStop(0.75, '#dc2626');
        bgGrad.addColorStop(1, '#1e1024');
      } else if (kind === 'assassin') {
        bgGrad.addColorStop(0, '#070510');
        bgGrad.addColorStop(0.5, '#2b091c');
        bgGrad.addColorStop(1, '#090714');
      } else {
        bgGrad.addColorStop(0, '#0f172a');
        bgGrad.addColorStop(0.45, '#1e3a8a');
        bgGrad.addColorStop(0.78, '#581c87');
        bgGrad.addColorStop(1, '#0f172a');
      }
      ctx.fillStyle = bgGrad;
      ctx.fillRect(-stripW / 2, -stripH / 2, stripW, stripH);

      // 2b. Subtle giant rotating clockwork gear silhouettes & high-speed horizontal anime speedlines!
      ctx.save();
      ctx.globalAlpha = 0.16;
      const gearCol = kind === 'mage' ? '#72efdd' : kind === 'assassin' ? '#ff2e4c' : '#ffd166';
      this._drawCutInGear(ctx, -260, 12, 92, 10, now * 0.0016, gearCol);
      this._drawCutInGear(ctx, 285, -18, 76, 8, -now * 0.0022, gearCol);
      ctx.restore();

      const lineCol =
        kind === 'tank'
          ? 'rgba(255, 232, 128, 0.34)'
          : kind === 'assassin'
          ? 'rgba(255, 46, 76, 0.38)'
          : 'rgba(114, 239, 221, 0.34)';
      ctx.fillStyle = lineCol;
      for (let i = 0; i < 16; i++) {
        const yOff = -stripH / 2 + ((i * 23 + 9) % Math.max(10, stripH));
        const speed = 780 + (i % 4) * 260;
        const xOff = (((now * 0.001 * speed + i * 137) % (stripW + 260)) - stripW / 2 - 180);
        const lw = 70 + (i % 5) * 42;
        const lh = i % 3 === 0 ? 4 : 2;
        ctx.fillRect(xOff, yOff, lw, lh);
      }

      // Build crisp high-scale mockCat for 5.8x close-up portrait!
      const closeMock = {
        index: unit.id,
        profile: unit.profile,
        state: unit.skillTier >= 3 ? 'perfect' : 'locked',
        progress: 1,
        vitality: Math.max(115, unit.vitality || 115),
        keyAngle: unit.keyAngle + elapsed * 26,
        keyJitterAngle: 0,
        keyJitterX: 0,
        keyJitterY: 0,
        tailPhase: unit.tailPhase + elapsed * 22,
        clickFlash: 0,
        showVisualClick: false,
      };

      // 2c. Per-cat signature 6× close-up + solo instrument choreography!
      if (kind === 'tank') {
        // === 🛡️ TINPLATE ORANGE CAT: 6x CHONK BELLY + GIANT BRASS GONG SOLO! ===
        const hit1 = elapsed >= 0.22 && elapsed < 0.34;
        const hit2 = elapsed >= 0.33;
        const gongShake = hit2 ? Math.sin(now * 0.11) * 7 * Math.max(0, 1 - (elapsed - 0.33) / 0.21) : hit1 ? Math.sin(now * 0.09) * 4 : 0;

        // Giant vintage brass gong on right side of Cut-In!
        const gx = 128 + gongShake;
        const gy = 4;
        if (hit1 || hit2) {
          const rp = hit2 ? _clamp01((elapsed - 0.33) / 0.20) : _clamp01((elapsed - 0.22) / 0.12);
          for (let r = 0; r < 2; r++) {
            const rad = 52 + (rp * 95 + r * 28);
            ctx.strokeStyle = r === 0 ? `rgba(255, 243, 176, ${(1 - rp) * 0.95})` : `rgba(255, 77, 109, ${(1 - rp) * 0.85})`;
            ctx.lineWidth = 5 - r * 1.5;
            ctx.beginPath();
            ctx.arc(gx, gy, rad, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
        // Gong bronze body & boss center
        const gongGrad = ctx.createRadialGradient(gx - 14, gy - 14, 6, gx, gy, 58);
        gongGrad.addColorStop(0, '#fef08a');
        gongGrad.addColorStop(0.55, '#d97706');
        gongGrad.addColorStop(1, '#78350f');
        ctx.fillStyle = gongGrad;
        ctx.strokeStyle = '#fff3b0';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(gx, gy, 56, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(gx, gy, 18, 0, Math.PI * 2);
        ctx.fill();

        // 5.8x Giant Chonky Orange Cat jumping enthusiastically while slamming the gong!
        const catX = -110 + (hit2 ? 22 : hit1 ? 10 : 0);
        const catY = 12 - (hit2 ? 12 : hit1 ? 6 : 0);
        this.sprites.drawCat(ctx, catX, catY, 5.8, closeMock, now);

        // Bold manga callout & bouncing musical notes
        ctx.textAlign = 'left';
        ctx.font = '900 32px "PingFang SC", "Microsoft YaHei", sans-serif';
        const txt = hit2 ? '哐——!! ♫' : hit1 ? '咚! ♪' : '🥁 泰山压顶!!';
        ctx.fillStyle = '#090812';
        ctx.fillText(txt, -365, -24);
        ctx.fillStyle = '#ffd166';
        ctx.fillText(txt, -368, -27);
      } else if (kind === 'assassin') {
        // === 🥷 SHADOW BLACK CAT: LIGHTS-OUT BLAZING CRIMSON EYES + SPINNING BRASS SHORT-SPRING CLOSE-UP ===
        // Oversized shadowy silhouette cat on left-center with blazing full-strip crimson eye trails!
        const catX = isFastChain ? -60 : -118;
        ctx.save();
        ctx.globalAlpha = 0.88;
        this.sprites.drawCat(ctx, catX, 16, isFastChain ? 5.2 : 6.0, closeMock, now);
        ctx.restore();

        // Huge fierce blazing crimson feline eyes spanning across the dark Cut-In!
        const eyeScale = (isFastChain ? 1.55 : 1.78) * (0.86 + _easeOutBack(_clamp01(p / 0.35)) * 0.22);
        this._drawCrimsonEyesPair(ctx, catX + 6, -12, eyeScale, '#ff2e4c', '#fff3b0', 76);

        // Flowing wide crimson ninja scarf ribbons whipping across the strip!
        ctx.strokeStyle = '#ff2e4c';
        ctx.lineWidth = 10;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(catX - 24, 18);
        ctx.bezierCurveTo(catX - 120, 4 + Math.sin(now * 0.04) * 18, -280, 38, -420, 12);
        ctx.stroke();
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 2.5;
        ctx.stroke();

        // Right-side close-up of wildly spinning brass butterfly wind-up key throwing sparks!
        if (!isFastChain) {
          const kx = 175;
          const ky = 4;
          const keySpin = elapsed * 24;
          const wing = 0.25 + 0.75 * Math.abs(Math.cos(keySpin));
          ctx.save();
          ctx.translate(kx, ky);
          ctx.rotate(-0.35);
          // Sparking aura behind key
          const kg = ctx.createRadialGradient(0, 0, 4, 0, 0, 58);
          kg.addColorStop(0, 'rgba(255, 243, 176, 0.78)');
          kg.addColorStop(0.5, 'rgba(255, 46, 76, 0.38)');
          kg.addColorStop(1, 'rgba(255, 46, 76, 0)');
          ctx.fillStyle = kg;
          ctx.beginPath();
          ctx.arc(0, 0, 58, 0, Math.PI * 2);
          ctx.fill();
          // Oversized brass key shaft & twin butterfly rings
          ctx.fillStyle = '#ffd166';
          ctx.strokeStyle = '#141626';
          ctx.lineWidth = 4;
          ctx.fillRect(-38, -7, 44, 14);
          ctx.strokeRect(-38, -7, 44, 14);
          [-1, 1].forEach((dir) => {
            ctx.beginPath();
            ctx.ellipse(22, dir * 24 * wing, 22, Math.max(8, 22 * wing), 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#2b091c';
            ctx.beginPath();
            ctx.ellipse(22, dir * 24 * wing, 9, Math.max(3, 9 * wing), 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#ffd166';
          });
          ctx.restore();
        }

        ctx.textAlign = 'right';
        ctx.font = `900 ${isFastChain ? 34 : 28}px "PingFang SC", "Microsoft YaHei", sans-serif`;
        const tag = isFastChain ? `🔥 CHAIN ×${chainCount}!!` : '🌙 关灯 · 暗影背刺 ♬';
        ctx.fillStyle = '#090812';
        ctx.fillText(tag, 378, -28);
        ctx.fillStyle = isFastChain ? '#ffd166' : '#ff4d6d';
        ctx.fillText(tag, 375, -31);
      } else if (kind === 'mage') {
        // === 🧙 STATIC SPHYNX CAT: FLEECE BLANKET RUB -> DEADPAN GIANT 1/3-STRIP PINK PAW "BOOP! ⚡" ===
        const isBoopPhase = p >= 0.54;

        // Large pink plaid fleece blanket swatch covering left & center floor of Cut-In!
        ctx.fillStyle = 'rgba(251, 207, 232, 0.28)';
        ctx.fillRect(-stripW / 2, 16, stripW, stripH / 2);
        ctx.strokeStyle = 'rgba(244, 114, 182, 0.48)';
        ctx.lineWidth = 3;
        for (let bx = -380; bx <= 380; bx += 36) {
          ctx.beginPath();
          ctx.moveTo(bx, 16);
          ctx.lineTo(bx - 18, stripH / 2);
          ctx.stroke();
        }

        if (!isBoopPhase) {
          // Half 1: Frantic high-speed rolling & rubbing on the blanket charging into a glowing static bulb!
          const rub = Math.sin(now * 0.068);
          const rx = -70 + rub * 36;
          const bg = ctx.createRadialGradient(rx, 4, 12, rx, 4, 118);
          bg.addColorStop(0, 'rgba(255, 255, 255, 0.78)');
          bg.addColorStop(0.5, 'rgba(114, 239, 221, 0.45)');
          bg.addColorStop(1, 'rgba(192, 132, 252, 0)');
          ctx.fillStyle = bg;
          ctx.beginPath();
          ctx.arc(rx, 4, 118, 0, Math.PI * 2);
          ctx.fill();

          ctx.save();
          ctx.translate(rx, 18);
          ctx.rotate(rub * 0.36);
          ctx.scale(1.14, 0.86);
          ctx.translate(-rx, -18);
          this.sprites.drawCat(ctx, rx, 10, 5.8, closeMock, now);
          ctx.restore();

          // Wild zigzag static arcs tearing across the whole Cut-In!
          for (let i = 0; i < 4; i++) {
            this._drawJaggedBolt(ctx, rx, 0, rx + (i % 2 === 0 ? 1 : -1) * 210, -48 + i * 32, i % 2 === 0 ? '#72efdd' : '#c084fc', '#ffffff', 5, 6, 16, Math.floor(now / 36) + i * 5);
          }

          ctx.textAlign = 'right';
          ctx.font = '900 28px "PingFang SC", "Microsoft YaHei", sans-serif';
          ctx.fillStyle = '#090812';
          ctx.fillText('⚡ 滋滋滋狂蹭蓄电 ♪', 376, -24);
          ctx.fillStyle = '#72efdd';
          ctx.fillText('⚡ 滋滋滋狂蹭蓄电 ♪', 373, -27);
        } else {
          // Half 2: Instant deadpan stop + GIANT PINK PIXEL PAW filling ~1/3 of Cut-In + "BOOP! ⚡"!
          const bp = _easeOutBack(_clamp01((p - 0.54) / 0.24));
          // Serious deadpan Sphynx on left
          this.sprites.drawCat(ctx, -188, 14, 5.6, closeMock, now);
          // Serious deadpan flat pixel eyelids overlay!
          ctx.fillStyle = '#141626';
          ctx.fillRect(-214, -18, 16, 4);
          ctx.fillRect(-178, -18, 16, 4);

          // GIANT GLOWING PINK PIXEL CAT PAW lunging forward across right-center!
          const pawX = 36 + bp * 54;
          const pawY = 4;
          const pawScale = 0.65 + bp * 0.45;
          ctx.save();
          ctx.translate(pawX, pawY);
          ctx.scale(pawScale, pawScale);
          // Giant forearm & paw silhouette
          ctx.fillStyle = '#f9c5d1';
          ctx.strokeStyle = '#141626';
          ctx.lineWidth = 6;
          this._roundRectPath(ctx, -140, -34, 150, 68, 34);
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.ellipse(24, 0, 56, 52, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          // Big adorable pink main pad & 4 bright toe beans!
          ctx.fillStyle = '#fb7185';
          ctx.beginPath();
          ctx.ellipse(14, 4, 24, 20, 0, 0, Math.PI * 2);
          ctx.fill();
          [
            [44, -26],
            [56, -8],
            [56, 12],
            [42, 28],
          ].forEach(([tx, ty]) => {
            ctx.beginPath();
            ctx.arc(tx, ty, 11, 0, Math.PI * 2);
            ctx.fill();
          });
          // Blinding white-cyan high-voltage spark orb right on the giant paw tip!
          const tipG = ctx.createRadialGradient(64, 0, 4, 64, 0, 46);
          tipG.addColorStop(0, '#ffffff');
          tipG.addColorStop(0.45, '#72efdd');
          tipG.addColorStop(1, 'rgba(114, 239, 221, 0)');
          ctx.fillStyle = tipG;
          ctx.beginPath();
          ctx.arc(64, 0, 46, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          // Giant bold comic "BOOP! ⚡" callout!
          ctx.textAlign = 'right';
          ctx.font = '900 44px "PingFang SC", "Microsoft YaHei", sans-serif';
          ctx.fillStyle = '#090812';
          ctx.fillText('BOOP! ⚡', 378, -16);
          ctx.fillStyle = '#ffd166';
          ctx.fillText('BOOP! ⚡', 374, -20);
        }
      }

      // 2d. Rhythmic floating pixel music notes drifting along the Cut-In!
      const notes = ['♪', '♫', '♬'];
      ctx.textAlign = 'center';
      ctx.font = '900 22px "PingFang SC", "Microsoft YaHei", sans-serif';
      for (let i = 0; i < 5; i++) {
        const nx = -320 + i * 165 + Math.sin(now * 0.015 + i * 2) * 14;
        const ny = (i % 2 === 0 ? -44 : 52) - p * 18;
        ctx.fillStyle = '#090812';
        ctx.fillText(notes[i % notes.length], nx + 2, ny + 2);
        ctx.fillStyle = kind === 'mage' ? '#72efdd' : kind === 'assassin' ? '#ff4d6d' : '#ffd166';
        ctx.fillText(notes[i % notes.length], nx, ny);
      }

      ctx.restore(); // end strip clip

      // 3. Crisp double vintage brass + neon glowing pixel trim along top & bottom of the Cut-In strip!
      const trimCol = kind === 'mage' ? '#72efdd' : kind === 'assassin' ? '#ff2e4c' : '#ffd166';
      ctx.strokeStyle = '#090812';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(-stripW / 2, -stripH / 2);
      ctx.lineTo(stripW / 2, -stripH / 2);
      ctx.moveTo(-stripW / 2, stripH / 2);
      ctx.lineTo(stripW / 2, stripH / 2);
      ctx.stroke();

      ctx.strokeStyle = trimCol;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-stripW / 2, -stripH / 2);
      ctx.lineTo(stripW / 2, -stripH / 2);
      ctx.moveTo(-stripW / 2, stripH / 2);
      ctx.lineTo(stripW / 2, stripH / 2);
      ctx.stroke();

      ctx.restore(); // end diagonal transform
      ctx.restore(); // end arena clip
    }

    _renderTutorialSlowMoAndShadow(ctx, now) {
      const tt = this.tutTen;
      if (!tt) return;

      // 1. Dramatic cool slow-mo vignette over Midnight Alley
      if (tt.slowMo > 0.01) {
        ctx.save();
        ctx.fillStyle = `rgba(12, 16, 42, ${tt.slowMo * 0.46})`;
        ctx.fillRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);

        // Subtle sweeping slow-motion time-warp edge lines
        const grad = ctx.createRadialGradient(
          ARENA.midX,
          ARENA.y + ARENA.h * 0.56,
          ARENA.w * 0.22,
          ARENA.midX,
          ARENA.y + ARENA.h * 0.56,
          ARENA.w * 0.62
        );
        grad.addColorStop(0, 'rgba(56, 189, 248, 0)');
        grad.addColorStop(1, `rgba(56, 189, 248, ${tt.slowMo * 0.22})`);
        ctx.fillStyle = grad;
        ctx.fillRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
        ctx.restore();
      }

      // 2. Shared target preview (while crouching in place) OR giant plummeting shadow (during slam_drop)!
      const isAiming = Boolean(this.aimingUnit && this.aimPoint && tt.stage === 'drag_ult');
      const isPlunging = tt.stage === 'slam_drop';
      if (!isAiming && !isPlunging) return;

      const cat = this._getTutorialCat();
      const pt = isPlunging ? { x: tt.slamTargetX, y: tt.slamTargetY } : this.aimPoint;
      this._renderSkySlamGroundShadow(
        ctx,
        pt,
        134,
        tt.slamProgress,
        isPlunging,
        isAiming,
        cat,
        now,
        '💥 松手！腾空一屁股坐下去！'
      );
    }

    _renderTutorialSkyCat(ctx, now) {
      const tt = this.tutTen;
      const cat = this._getTutorialCat();
      if (!tt || !cat || tt.stage !== 'slam_drop') return;
      this._renderSkySlamCat(ctx, cat, tt.slamTargetX, tt.slamTargetY, tt.slamProgress, now);
    }

    _renderTutorialFlyingMice(ctx, now) {
      const tt = this.tutTen;
      if (!tt || tt.flyingMice.length === 0) return;
      tt.flyingMice.forEach((fm) => {
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, fm.life / 0.35));
        ctx.translate(fm.x, fm.y);
        ctx.rotate(fm.angle);
        this.enemies.drawEnemy(
          ctx,
          0,
          0,
          2.45,
          { id: fm.id, enemyType: 'mouse', tension: 70, stunBeats: 1, hitFlash: 0.4 },
          now
        );
        // Comedic dizzy swirl stars
        ctx.font = 'bold 12px "PingFang SC", sans-serif';
        ctx.fillStyle = '#fef08a';
        ctx.fillText('✦', -14, -14);
        ctx.fillText('✦', 12, 10);
        ctx.restore();
      });
    }

    _renderTutorialCatBubble(ctx, now) {
      const tt = this.tutTen;
      const cat = this._getTutorialCat();
      if (!tt || !cat) return;

      const cx = cat.renderX;
      const cy = cat.renderY;

      // Little comic "!" pop right above Orange Cat when the 10th mouse finishes running in!
      if (tt.catExclaimTimer > 0) {
        const p = Math.min(1, (1.25 - tt.catExclaimTimer) / 0.16);
        const popScale = _easeOutBack(p);
        ctx.save();
        ctx.translate(cx + 28, cy - 52);
        ctx.scale(popScale, popScale);
        ctx.fillStyle = '#ff2e4c';
        ctx.strokeStyle = '#fffbeb';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '900 15px "PingFang SC", "Microsoft YaHei", sans-serif';
        ctx.fillStyle = '#ffffff';
        ctx.fillText('!', 0, 1);
        ctx.restore();
      }

      // Crisp pixel-comic speech bubble ("……还真有十个？" or "就这？")
      if (tt.catBubbleText && (tt.catBubblePinned || tt.catBubbleTimer > 0)) {
        const bMax = Math.max(0.4, tt.catBubbleMax || 1);
        const bAge = tt.catBubblePinned ? Math.min(1, tt.pawLickTime) : Math.max(0, bMax - tt.catBubbleTimer);
        const popScale = _easeOutBack(Math.min(1, bAge / 0.18));
        const alpha = tt.catBubblePinned ? 1 : Math.min(1, tt.catBubbleTimer / 0.35);

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(cx, cy - 54);
        ctx.scale(popScale, popScale);
        ctx.font = '900 13.5px "PingFang SC", "Microsoft YaHei", sans-serif';
        const tw = ctx.measureText(tt.catBubbleText).width;
        const bw = Math.max(66, Math.ceil(tw) + 24);
        const bh = 30;
        const bx = -bw / 2;
        const by = -bh - 8;

        // Soft drop shadow
        ctx.fillStyle = 'rgba(8, 10, 22, 0.45)';
        this._roundRectPath(ctx, bx + 3, by + 4, bw, bh, 10);
        ctx.fill();

        // White comic bubble card
        ctx.fillStyle = '#fffbeb';
        ctx.strokeStyle = '#141626';
        ctx.lineWidth = 2.5;
        this._roundRectPath(ctx, bx, by, bw, bh, 10);
        ctx.fill();
        ctx.stroke();

        // Downward speech tail
        ctx.beginPath();
        ctx.moveTo(-6, by + bh - 1);
        ctx.lineTo(0, by + bh + 8);
        ctx.lineTo(6, by + bh - 1);
        ctx.closePath();
        ctx.fillStyle = '#fffbeb';
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-6, by + bh);
        ctx.lineTo(0, by + bh + 8);
        ctx.lineTo(6, by + bh);
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#141626';
        ctx.fillText(tt.catBubbleText, 0, by + bh / 2 + 1);
        ctx.restore();
      }
    }

    _drawTutorialPixelHand(ctx, targetX, targetY, now, mode = 'tap', cueLabel = '') {
      const cycle = (now * 0.0014) % 1;
      let pressDepth = 0;
      let rippleT = -1;
      if (mode === 'tap') {
        if (cycle < 0.34) {
          pressDepth = Math.sin((cycle / 0.34) * Math.PI * 0.5);
        } else if (cycle < 0.54) {
          pressDepth = 1 - ((cycle - 0.34) / 0.2) * 0.15;
          rippleT = (cycle - 0.34) / 0.52;
        } else {
          pressDepth = Math.max(0, 0.85 * (1 - (cycle - 0.54) / 0.32));
          if (cycle < 0.86) rippleT = (cycle - 0.34) / 0.52;
        }
      } else {
        pressDepth = 0.85;
        rippleT = cycle;
      }

      ctx.save();
      if (rippleT >= 0 && rippleT <= 1) {
        const r = 8 + rippleT * 26;
        ctx.strokeStyle = mode === 'drag' ? '#ff4d6d' : '#ffd166';
        ctx.lineWidth = 2.6;
        ctx.globalAlpha = (1 - rippleT) * 0.9;
        ctx.beginPath();
        ctx.arc(targetX, targetY, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      const hoverOff = (1 - pressDepth) * 10;
      const hx = targetX + hoverOff * 0.8;
      const hy = targetY + hoverOff * 1.05;

      ctx.save();
      ctx.translate(hx, hy);
      ctx.rotate(-0.38 + pressDepth * 0.08);
      const s = 2.6;
      const handMap = [
        '0110000000',
        '1221000000',
        '1221000000',
        '1221110000',
        '1221221100',
        '1221221210',
        '1222222221',
        '0122222221',
        '0122222321',
        '0012223310',
        '0014444410',
        '0001111100',
      ];
      const palette = {
        '1': '#141626',
        '2': '#fffbeb',
        '3': '#cbd5e1',
        '4': mode === 'drag' ? '#ff4d6d' : '#facc15',
      };
      ctx.fillStyle = 'rgba(8, 10, 22, 0.42)';
      ctx.fillRect(Math.round(-1 * s + 3), Math.round(5), Math.round(9 * s), Math.round(11 * s));
      const ox = -1.5 * s;
      for (let r = 0; r < handMap.length; r++) {
        const row = handMap[r];
        for (let c = 0; c < row.length; c++) {
          const ch = row[c];
          if (ch === '0') continue;
          ctx.fillStyle = palette[ch];
          ctx.fillRect(Math.round(ox + c * s), Math.round(r * s), Math.ceil(s), Math.ceil(s));
        }
      }
      ctx.restore();

      if (cueLabel) {
        ctx.font = '900 12px "PingFang SC", "Microsoft YaHei", sans-serif';
        const tw = ctx.measureText(cueLabel).width + 20;
        const bh = 24;
        const bx = Math.round(targetX - tw / 2);
        const by = Math.round(targetY - 46);
        ctx.fillStyle = 'rgba(15, 14, 30, 0.92)';
        this._roundRectPath(ctx, bx, by, tw, bh, 999);
        ctx.fill();
        ctx.strokeStyle = mode === 'drag' ? '#ff4d6d' : '#ffd166';
        ctx.lineWidth = 2;
        this._roundRectPath(ctx, bx, by, tw, bh, 999);
        ctx.stroke();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#fffbeb';
        ctx.fillText(cueLabel, targetX, by + bh / 2 + 0.5);
        ctx.textBaseline = 'alphabetic';
      }
      ctx.restore();
    }

    _renderTutorialFinaleBanner(ctx, now) {
      const tt = this.tutTen;
      if (!tt || tt.stage !== 'finale') return;

      const cx = ARENA.midX;
      const topY = ARENA.y + 64;
      const hitNum = tt.hitCount;
      if (hitNum < 2) return;

      // Gently tuck the banner higher once paw-licking begins so Orange Cat + "就这？" shine center-stage!
      const tuck = tt.pawLickActive ? Math.min(1, tt.pawLickTime / 0.45) : 0;
      const bannerY = topY - tuck * 16;
      const bannerScale = 1 - tuck * 0.14;

      ctx.save();
      ctx.translate(cx, bannerY);
      ctx.scale(bannerScale, bannerScale);
      ctx.textAlign = 'center';

      // 1. Live escalating "2 HIT" -> "10 HIT!!" stamp!
      const isTen = hitNum >= 10;
      const tenAge = isTen ? Math.max(0, tt.bannerTime - 0.65) : 0.15;
      const pop = isTen ? _easeOutBack(Math.min(1, tenAge / 0.24)) : 1 + Math.sin(now * 0.03) * 0.06;
      ctx.save();
      ctx.scale(pop, pop);
      ctx.font = `900 ${isTen ? 36 : 28}px "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif`;
      const hitText = isTen ? '10 HIT!!' : `${hitNum} HIT!`;
      ctx.lineWidth = 7;
      ctx.strokeStyle = '#140c1c';
      ctx.strokeText(hitText, 0, 0);
      ctx.fillStyle = isTen ? '#ffd166' : '#fff3b0';
      ctx.fillText(hitText, 0, 0);
      ctx.restore();

      // 2. "💥 全 部 搞 定 💥" grand stamp right beneath 10 HIT!!
      if (tt.bannerTime >= 1.12) {
        const doneAge = tt.bannerTime - 1.12;
        const donePop = _easeOutBack(Math.min(1, doneAge / 0.25));
        ctx.save();
        ctx.translate(0, 40);
        ctx.scale(donePop, donePop);
        const txt = '💥 全 部 搞 定 💥';
        ctx.font = '900 22px "PingFang SC", "Microsoft YaHei", sans-serif';
        const tw = ctx.measureText(txt).width + 38;
        ctx.fillStyle = 'rgba(20, 10, 26, 0.90)';
        this._roundRectPath(ctx, -tw / 2, -20, tw, 36, 999);
        ctx.fill();
        ctx.strokeStyle = '#ff4d6d';
        ctx.lineWidth = 2.6;
        this._roundRectPath(ctx, -tw / 2, -20, tw, 36, 999);
        ctx.stroke();
        ctx.fillStyle = '#fff3b0';
        ctx.fillText(txt, 0, 6);
        ctx.restore();
      }
      ctx.restore();
    }

    _renderTutorialSpotlight(ctx, now) {
      const tt = this.tutTen;
      if (!tt) return;
      const bob = Math.sin(now * 0.008) * 4;
      const pulse = 0.65 + 0.35 * Math.sin(now * 0.01);

      ctx.save();
      // Step 1: Pixel white-gloved hand tapping Golden Gear
      if (tt.stage === 'gear') {
        const gear = this.goldGears[0];
        if (gear) {
          ctx.strokeStyle = `rgba(255, 209, 102, ${pulse})`;
          ctx.lineWidth = 3;
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          ctx.arc(gear.x, gear.y, 24 + bob * 0.4, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          this._drawTutorialPixelHand(ctx, gear.x, gear.y, now, 'tap', '点击金齿轮 · 发条回弦!');
        }
      } else if (tt.stage === 'attack') {
        // Step 2: Pixel white-gloved hand tapping the lone front mouse
        const loneMouse = this.units.find((u) => u.alive && u.isTutorialLoneMouse);
        if (loneMouse) {
          ctx.strokeStyle = `rgba(251, 146, 60, ${pulse})`;
          ctx.lineWidth = 3.2;
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          ctx.arc(loneMouse.renderX, loneMouse.renderY, loneMouse.radius + 12 + bob * 0.35, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          this._drawTutorialPixelHand(ctx, loneMouse.renderX, loneMouse.renderY, now, 'tap', '一巴掌拍飞它!');
        }
      } else if (tt.stage === 'drag_ult' && !this.aimingUnit) {
        // Step 4 (before grab): Curved animated drag arrow from bottom Ult card -> 9-mouse swarm center!
        const swarmCtr = this._getTutorialSwarmCenter();
        const startX = ARENA.midX;
        const startY = ARENA.y + ARENA.h - 10;
        const ctrlX = (startX + swarmCtr.x) * 0.5 - 32;
        const ctrlY = Math.min(startY, swarmCtr.y) - 36;

        // Pulsing crimson landing target around the 9-mouse swarm
        ctx.strokeStyle = `rgba(255, 77, 109, ${0.55 + pulse * 0.4})`;
        ctx.lineWidth = 3;
        ctx.setLineDash([8, 5]);
        ctx.beginPath();
        ctx.ellipse(swarmCtr.x, swarmCtr.y + 6, 98, 52, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Curved glowing drag path from bottom Ult card up to swarm!
        ctx.strokeStyle = `rgba(255, 209, 102, ${0.68 + pulse * 0.25})`;
        ctx.lineWidth = 4;
        ctx.setLineDash([9, 7]);
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.quadraticCurveTo(ctrlX, ctrlY, swarmCtr.x, swarmCtr.y);
        ctx.stroke();
        ctx.setLineDash([]);

        // Animated pixel hand gliding repeatedly from bottom card -> swarm center!
        const rawT = (tt.dragHintPhase * 0.72) % 1;
        const t = rawT < 0.78 ? _easeInOutCubic(rawT / 0.78) : 1;
        const inv = 1 - t;
        const hx = inv * inv * startX + 2 * inv * t * ctrlX + t * t * swarmCtr.x;
        const hy = inv * inv * startY + 2 * inv * t * ctrlY + t * t * swarmCtr.y;
        this._drawTutorialPixelHand(ctx, hx, hy, now, 'drag', '');

        // Crisp pill right above bottom Ult Card
        const pillTxt = '👆 按住下方【橘猫大招】拖到鼠群上空！';
        ctx.font = '900 13.5px "PingFang SC", "Microsoft YaHei", sans-serif';
        const tw = ctx.measureText(pillTxt).width + 26;
        const py = ARENA.y + ARENA.h - 24 + bob * 0.5;
        ctx.fillStyle = 'rgba(18, 10, 26, 0.94)';
        this._roundRectPath(ctx, ARENA.midX - tw / 2, py - 15, tw, 28, 999);
        ctx.fill();
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 2.2;
        this._roundRectPath(ctx, ARENA.midX - tw / 2, py - 15, tw, 28, 999);
        ctx.stroke();
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ffd166';
        ctx.fillText(pillTxt, ARENA.midX, py + 4);
      }

      // Diagonal ascending & progressively enlarging "吱 吱 吱！" comic onomatopoeia beside arriving mice!
      if (tt.squeakWords && tt.squeakWords.length > 0) {
        tt.squeakWords.forEach((sw) => {
          if (sw.delay > 0) return;
          const p = Math.min(1, sw.age / sw.maxLife);
          const pop = sw.age < 0.16 ? 0.55 + (sw.age / 0.16) * 0.62 : 1.17 - Math.min(0.17, (sw.age - 0.16) * 0.5);
          const grow = 1 + p * 0.28;
          const alpha = p < 0.72 ? 1 : Math.max(0, 1 - (p - 0.72) / 0.28);
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.translate(sw.x, sw.y);
          ctx.rotate(sw.rot);
          ctx.scale(pop * grow, pop * grow);
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.font = `900 ${sw.baseSize}px "PingFang SC", "Microsoft YaHei", sans-serif`;
          ctx.lineWidth = Math.max(3, sw.baseSize * 0.22);
          ctx.strokeStyle = '#141626';
          ctx.strokeText(sw.text, 0, 0);
          ctx.fillStyle = sw.color;
          ctx.fillText(sw.text, 0, 0);
          ctx.restore();
        });
      }

      // Speech bubbles ("……还真有十个？" / "就这？") & comic "!"
      this._renderTutorialCatBubble(ctx, now);

      // Finale stamp ("10 HIT!!" + "💥 全部搞定 💥")
      if (tt.stage === 'finale') {
        this._renderTutorialFinaleBanner(ctx, now);
      }
      ctx.restore();
    }

    _renderEmergencyCrankOverlay(ctx, now) {
      ctx.save();
      if (this.crankMode === 'select') {
        ctx.fillStyle = 'rgba(10, 9, 24, 0.34)';
        ctx.fillRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
        const pulse = 0.65 + 0.35 * Math.sin(now * 0.012);
        this.getPlayerUnits().forEach((u) => {
          if (!u.alive) return;
          const isHover = this.hoverUnit === u;
          ctx.strokeStyle = isHover ? '#fff3b0' : `rgba(255, 209, 102, ${pulse})`;
          ctx.lineWidth = isHover ? 4 : 2.8;
          ctx.beginPath();
          ctx.arc(u.renderX, u.renderY, u.radius + (isHover ? 12 : 9), 0, Math.PI * 2);
          ctx.stroke();

          ctx.textAlign = 'center';
          ctx.font = '800 11px "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif';
          ctx.fillStyle = '#ffd166';
          ctx.fillText(`🔧 按住补弦 (${u.tension}%)`, u.renderX, u.renderY - 46);
        });
      } else if (this.crankMode === 'winding' && this.crankTarget && this.crankSession) {
        const u = this.crankTarget;
        const s = this.crankSession;
        const p = s.progress;
        ctx.fillStyle = 'rgba(8, 7, 18, 0.62)';
        ctx.fillRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);

        // Spotlight ring around the target cat
        const ringR = 54 - p * 12;
        ctx.strokeStyle = s.clickTriggered ? '#ff2e4c' : p > 0.72 ? '#ff9f1c' : '#ffd166';
        ctx.lineWidth = s.clickTriggered ? 6 : 4;
        ctx.beginPath();
        ctx.arc(u.renderX, u.renderY, ringR, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, p));
        ctx.stroke();

        // Faint outer reference circle
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(u.renderX, u.renderY, ringR, 0, Math.PI * 2);
        ctx.stroke();

        // Re-draw target cat crisply on top of vignette
        this._drawUnit(ctx, u, u.renderX + (Math.random() - 0.5) * p * 5, u.renderY + (Math.random() - 0.5) * p * 3, now);

        ctx.textAlign = 'center';
        ctx.font = '900 16px "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif';
        ctx.fillStyle = s.clickTriggered ? '#fff3b0' : '#ffd166';
        ctx.fillText(
          s.clickTriggered ? '💥 咔嚓!! 快松手!' : `🔧 应急上弦中...`,
          u.renderX,
          u.renderY - 60
        );
      }
      ctx.restore();
    }

    /**
     * Helper to draw a crisp attack preview line / ranged LOS ray from (fromX, fromY) to targetEnemy.
     */
    _drawAttackPreviewRay(ctx, u, fromX, fromY, targetEnemy, labelPrefix = '') {
      if (u.isRanged) {
        const ray = this.traceProjectileRay({ ...u, x: fromX, y: fromY }, targetEnemy.x, targetEnemy.y, targetEnemy);
        if (ray.blocked && ray.hitUnit) {
          ctx.strokeStyle = '#f59e0b';
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.moveTo(fromX, fromY);
          ctx.lineTo(ray.hitX, ray.hitY);
          ctx.stroke();

          ctx.strokeStyle = 'rgba(248, 113, 113, 0.35)';
          ctx.lineWidth = 2;
          ctx.setLineDash([5, 5]);
          ctx.beginPath();
          ctx.moveTo(ray.hitX, ray.hitY);
          ctx.lineTo(targetEnemy.x, targetEnemy.y);
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.fillStyle = 'rgba(15, 14, 28, 0.92)';
          const msg = `🛡️ ${labelPrefix}被【${ray.hitUnit.name}】挡住弹道!`;
          ctx.font = 'bold 12px "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif';
          const mw = ctx.measureText(msg).width + 14;
          ctx.fillRect(ray.hitX - mw / 2, ray.hitY - 52, mw, 22);
          ctx.strokeStyle = '#f59e0b';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(ray.hitX - mw / 2, ray.hitY - 52, mw, 22);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#fde68a';
          ctx.fillText(msg, ray.hitX, ray.hitY - 37);
        } else {
          ctx.strokeStyle = '#72efdd';
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.moveTo(fromX, fromY);
          ctx.lineTo(targetEnemy.x, targetEnemy.y);
          ctx.stroke();

          const msg = labelPrefix ? `👟+🎯 ${labelPrefix}直击!` : '🎯 直击命中!';
          ctx.textAlign = 'center';
          ctx.font = 'bold 12px "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif';
          ctx.fillStyle = '#72efdd';
          ctx.fillText(msg, targetEnemy.x, targetEnemy.y - 42);
        }
      } else {
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(fromX, fromY);
        ctx.lineTo(targetEnemy.x, targetEnemy.y);
        ctx.stroke();

        if (labelPrefix) {
          const msg = `👟+⚔️ ${labelPrefix}`;
          ctx.font = 'bold 12px "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif';
          const mw = ctx.measureText(msg).width + 14;
          ctx.fillStyle = 'rgba(15, 14, 30, 0.92)';
          ctx.fillRect(targetEnemy.x - mw / 2, targetEnemy.y - 54, mw, 21);
          ctx.strokeStyle = '#ffd166';
          ctx.lineWidth = 1.4;
          ctx.strokeRect(targetEnemy.x - mw / 2, targetEnemy.y - 54, mw, 21);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#fef08a';
          ctx.fillText(msg, targetEnemy.x, targetEnemy.y - 39);
        }
      }
    }

    /**
     * Smart Dual-Slot Turn Overlay:
     * - Gear Mesh mode ('mesh' or hovering Gear Mesh btn): Golden Gear Mesh Ring + ally equalization previews
     * - Default Smart Direct Mode:
     *   * Simultaneously displays available Blue Move Circle + Orange Attack Range Circle!
     *   * Hovering an in-range enemy previews direct Attack / LOS Ray
     *   * Hovering a reachable out-of-range enemy previews 1-Click Move + Attack path & LOS Ray!
     *   * Hovering empty ground previews Move path + ghost Orange Attack Range from the landing spot!
     */
    _renderPlayerTurnOverlay(ctx, u, now) {
      const showMesh =
        this.turnActionLeft > 0 && (this.playerTurnAction === 'mesh' || this.hoverActionBtn === 'mesh');
      const isMeshPreviewOnly = showMesh && this.playerTurnAction !== 'mesh';
      const isInteractive = this.isMouseInArena && !this.isMouseOverActionBar;

      ctx.save();
      // Clip ranges cleanly to tabletop interior
      ctx.beginPath();
      ctx.rect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
      ctx.clip();

      if (showMesh) {
        // Golden Active Gear Mesh Transfer Range Circle!
        ctx.fillStyle = isMeshPreviewOnly ? 'rgba(114, 239, 221, 0.06)' : 'rgba(114, 239, 221, 0.11)';
        ctx.beginPath();
        ctx.arc(u.x, u.y, GEAR_MESH_RADIUS, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = isMeshPreviewOnly ? 'rgba(255, 209, 102, 0.55)' : 'rgba(114, 239, 221, 0.90)';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([6, 4]);
        ctx.stroke();
        ctx.setLineDash([]);

        const pulse = 0.6 + 0.4 * Math.sin(now * 0.012);
        this.units.forEach((ally) => {
          const info = this._getMeshTransferInfo(u, ally);
          if (!info.valid) return;
          ctx.strokeStyle = `rgba(114, 239, 221, ${pulse})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(ally.x, ally.y, ally.radius + 8, 0, Math.PI * 2);
          ctx.stroke();

          ctx.textAlign = 'center';
          ctx.font = '800 11px "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif';
          ctx.fillStyle = '#72efdd';
          ctx.fillText(`+${info.amount}%⚙️`, ally.x, ally.y - 46);
        });

        if (!isMeshPreviewOnly && isInteractive) {
          const hoveredAlly = this._unitAtPixel(this.mouseX, this.mouseY, 'player');
          if (hoveredAlly && hoveredAlly !== u) {
            const info = this._getMeshTransferInfo(u, hoveredAlly);
            if (info.valid) {
              ctx.strokeStyle = '#ffd166';
              ctx.lineWidth = 3;
              ctx.setLineDash([5, 4]);
              ctx.beginPath();
              ctx.moveTo(u.x, u.y);
              ctx.lineTo(hoveredAlly.x, hoveredAlly.y);
              ctx.stroke();
              ctx.setLineDash([]);

              const msg = `⚙️ ${u.tension}%→${info.giverAfter}%  ⇄  ${hoveredAlly.tension}%→${info.recvAfter}%`;
              ctx.font = 'bold 11.5px "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif';
              const mw = ctx.measureText(msg).width + 14;
              ctx.fillStyle = 'rgba(12, 16, 28, 0.94)';
              ctx.fillRect(hoveredAlly.x - mw / 2, hoveredAlly.y - 68, mw, 22);
              ctx.strokeStyle = '#72efdd';
              ctx.lineWidth = 1.4;
              ctx.strokeRect(hoveredAlly.x - mw / 2, hoveredAlly.y - 68, mw, 22);
              ctx.textAlign = 'center';
              ctx.fillStyle = '#fef08a';
              ctx.fillText(msg, hoveredAlly.x, hoveredAlly.y - 53);
            }
          }
        }
        ctx.restore();
        return;
      }

      const pulse = 0.58 + 0.42 * Math.sin(now * 0.012);

      // 1. Blue Move Radius Circle (whenever Move slot is available!)
      if (this.turnMoveLeft > 0) {
        // Living Room Rug -20% visual contrast: show faint ghost 100% radius outside the sunken 80% blue circle!
        if (u.isRugSlowed && u.baseMoveRadius > u.moveRadius) {
          ctx.strokeStyle = 'rgba(203, 213, 225, 0.24)';
          ctx.lineWidth = 1.4;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.arc(u.x, u.y, u.baseMoveRadius, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.textAlign = 'center';
          ctx.font = 'bold 10.5px "PingFang SC", "Microsoft YaHei", sans-serif';
          ctx.fillStyle = 'rgba(254, 240, 138, 0.88)';
          ctx.fillText('🧶 踩毯 -20%移距', u.x, u.y + u.moveRadius + 14);
        }

        ctx.fillStyle = 'rgba(56, 189, 248, 0.10)';
        ctx.beginPath();
        ctx.arc(u.x, u.y, u.moveRadius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.78)';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Living Room: Highlight Robot Vacuum with inviting emerald boarding halo when reachable!
        if (this._canUnitBoardVacuum(u)) {
          const vac = this.livingState.vacuum;
          const vacHover = isInteractive && Math.hypot(this.mouseX - vac.x, this.mouseY - vac.y) <= vac.radius + 14;
          ctx.save();
          ctx.fillStyle = vacHover ? 'rgba(74, 222, 128, 0.24)' : 'rgba(74, 222, 128, 0.12)';
          ctx.beginPath();
          ctx.arc(vac.x, vac.y, vac.radius + 9, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = vacHover ? '#fef08a' : `rgba(74, 222, 128, ${pulse})`;
          ctx.lineWidth = vacHover ? 3 : 2.2;
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          ctx.arc(vac.x, vac.y, vac.radius + 9, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.textAlign = 'center';
          ctx.font = 'bold 11px "PingFang SC", "Microsoft YaHei", sans-serif';
          ctx.fillStyle = '#090812';
          ctx.fillText('🤖 点此搭便车!', vac.x + 1, vac.y - vac.radius - 11);
          ctx.fillStyle = vacHover ? '#fef08a' : '#86efac';
          ctx.fillText('🤖 点此搭便车!', vac.x, vac.y - vac.radius - 12);
          ctx.restore();
        }
      }

      // 2. Warm Orange Attack Range Circle (whenever Main Action slot is available!)
      if (this.turnActionLeft > 0) {
        ctx.fillStyle = 'rgba(255, 170, 80, 0.07)';
        ctx.beginPath();
        ctx.arc(u.x, u.y, u.range, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 180, 75, 0.85)';
        ctx.lineWidth = 2;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.arc(u.x, u.y, u.range, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Highlight every enemy currently in attack range (solid gold pulse) OR reachable via 1-Click Move+Attack (dashed cyan-amber)!
        this.units.forEach((f) => {
          if (!f.alive || f.team !== 'enemy') return;
          const d = this.dist(u, f);
          if (d <= u.range + f.radius) {
            ctx.strokeStyle = `rgba(255, 209, 102, ${pulse})`;
            ctx.lineWidth = 2.8;
            ctx.beginPath();
            ctx.arc(f.x, f.y, f.radius + 7, 0, Math.PI * 2);
            ctx.stroke();
          } else if (this.turnMoveLeft > 0 && d <= u.moveRadius + u.range + f.radius - 4) {
            ctx.strokeStyle = `rgba(125, 211, 252, ${0.42 + 0.3 * Math.sin(now * 0.01)})`;
            ctx.lineWidth = 2.2;
            ctx.setLineDash([5, 4]);
            ctx.beginPath();
            ctx.arc(f.x, f.y, f.radius + 7, 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);
          }
        });
      }

      // 3. Context-Aware Live Cursor Preview!
      if (isInteractive) {
        const hoveredEnemy = this._unitAtPixel(this.mouseX, this.mouseY, 'enemy');
        if (hoveredEnemy && this.turnActionLeft > 0) {
          const inRange = this.dist(u, hoveredEnemy) <= u.range + hoveredEnemy.radius;
          if (inRange) {
            // Direct attack preview from current position!
            this._drawAttackPreviewRay(ctx, u, u.x, u.y, hoveredEnemy, '');
          } else if (this.turnMoveLeft > 0) {
            // Smart 1-Click Move + Attack preview!
            const plan = this._computeAutoMoveAttackSpot(u, hoveredEnemy);
            if (plan.valid && plan.needsMove) {
              ctx.strokeStyle = 'rgba(125, 211, 252, 0.90)';
              ctx.lineWidth = 2.6;
              ctx.setLineDash([6, 4]);
              ctx.beginPath();
              ctx.moveTo(u.x, u.y);
              ctx.lineTo(plan.dest.x, plan.dest.y);
              ctx.stroke();
              ctx.setLineDash([]);

              ctx.fillStyle = 'rgba(56, 189, 248, 0.26)';
              ctx.beginPath();
              ctx.arc(plan.dest.x, plan.dest.y, u.radius * 0.78, 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = '#7dd3fc';
              ctx.lineWidth = 2;
              ctx.stroke();

              this._drawAttackPreviewRay(ctx, u, plan.dest.x, plan.dest.y, hoveredEnemy, '一键走A!');
            } else {
              // Unreachable even with Move + Attack
              ctx.strokeStyle = 'rgba(248, 113, 113, 0.55)';
              ctx.lineWidth = 2;
              ctx.setLineDash([5, 5]);
              ctx.beginPath();
              ctx.moveTo(u.x, u.y);
              ctx.lineTo(hoveredEnemy.x, hoveredEnemy.y);
              ctx.stroke();
              ctx.setLineDash([]);

              const msg = '❌ 超出走位射程';
              ctx.font = 'bold 11px "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif';
              const mw = ctx.measureText(msg).width + 12;
              ctx.fillStyle = 'rgba(20, 12, 22, 0.92)';
              ctx.fillRect(hoveredEnemy.x - mw / 2, hoveredEnemy.y - 54, mw, 20);
              ctx.strokeStyle = '#ef4444';
              ctx.lineWidth = 1.2;
              ctx.strokeRect(hoveredEnemy.x - mw / 2, hoveredEnemy.y - 54, mw, 20);
              ctx.textAlign = 'center';
              ctx.fillStyle = '#fca5a5';
              ctx.fillText(msg, hoveredEnemy.x, hoveredEnemy.y - 40);
            }
          } else {
            // Move already spent & enemy out of range
            ctx.strokeStyle = 'rgba(248, 113, 113, 0.55)';
            ctx.lineWidth = 2;
            ctx.setLineDash([5, 5]);
            ctx.beginPath();
            ctx.moveTo(u.x, u.y);
            ctx.lineTo(hoveredEnemy.x, hoveredEnemy.y);
            ctx.stroke();
            ctx.setLineDash([]);

            const msg = '❌ 超出射程';
            ctx.font = 'bold 11px "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif';
            const mw = ctx.measureText(msg).width + 12;
            ctx.fillStyle = 'rgba(20, 12, 22, 0.92)';
            ctx.fillRect(hoveredEnemy.x - mw / 2, hoveredEnemy.y - 54, mw, 20);
            ctx.strokeStyle = '#ef4444';
            ctx.lineWidth = 1.2;
            ctx.strokeRect(hoveredEnemy.x - mw / 2, hoveredEnemy.y - 54, mw, 20);
            ctx.textAlign = 'center';
            ctx.fillStyle = '#fca5a5';
            ctx.fillText(msg, hoveredEnemy.x, hoveredEnemy.y - 40);
          }
        } else if (!hoveredEnemy && this.turnMoveLeft > 0) {
          // Hovering ground -> Direct Move destination preview + ghost attack range from landing spot!
          const dx = this.mouseX - u.x;
          const dy = this.mouseY - u.y;
          const d = Math.hypot(dx, dy);
          if (d >= 10) {
            const md = Math.min(d, u.moveRadius);
            const tx = u.x + (dx / d) * md;
            const ty = u.y + (dy / d) * md;
            const dest = this.clampToArena(tx, ty, u.radius, false);

            // Ghost orange attack range from landing spot so player sees exact post-move reach!
            if (this.turnActionLeft > 0) {
              ctx.strokeStyle = 'rgba(255, 195, 95, 0.42)';
              ctx.lineWidth = 1.6;
              ctx.setLineDash([4, 5]);
              ctx.beginPath();
              ctx.arc(dest.x, dest.y, u.range, 0, Math.PI * 2);
              ctx.stroke();
              ctx.setLineDash([]);

              this.units.forEach((f) => {
                if (!f.alive || f.team !== 'enemy') return;
                if (Math.hypot(dest.x - f.x, dest.y - f.y) <= u.range + f.radius) {
                  ctx.strokeStyle = 'rgba(255, 209, 102, 0.85)';
                  ctx.lineWidth = 2.4;
                  ctx.beginPath();
                  ctx.arc(f.x, f.y, f.radius + 11, 0, Math.PI * 2);
                  ctx.stroke();
                }
              });
            }

            ctx.strokeStyle = 'rgba(125, 211, 252, 0.88)';
            ctx.lineWidth = 2.5;
            ctx.setLineDash([6, 4]);
            ctx.beginPath();
            ctx.moveTo(u.x, u.y);
            ctx.lineTo(dest.x, dest.y);
            ctx.stroke();
            ctx.setLineDash([]);

            ctx.fillStyle = 'rgba(56, 189, 248, 0.28)';
            ctx.beginPath();
            ctx.arc(dest.x, dest.y, u.radius * 0.78, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#7dd3fc';
            ctx.lineWidth = 2;
            ctx.stroke();
          }
        }
      }

      ctx.restore();
    }

    _roundRectPath(ctx, x, y, w, h, r) {
      const rr = Math.min(r, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + rr, y);
      ctx.lineTo(x + w - rr, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
      ctx.lineTo(x + w, y + h - rr);
      ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
      ctx.lineTo(x + rr, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
      ctx.lineTo(x, y + rr);
      ctx.quadraticCurveTo(x, y, x + rr, y);
      ctx.closePath();
    }

    _renderOverheadActionBar(ctx, u, now) {
      const layout = this._getOverheadActionLayout(u);
      const { barX, barY, totalW, totalH, flipped, arrowX, slots, buttons } = layout;

      ctx.save();
      const nudgeGlow = this.actionBarNudge > 0 ? this.actionBarNudge : 0;
      const shakeY = nudgeGlow > 0 ? -Math.sin(nudgeGlow * Math.PI * 3) * 3 : 0;
      ctx.translate(0, shakeY);

      // Drop shadow & sleek compact pill dock
      ctx.fillStyle = 'rgba(0, 0, 0, 0.44)';
      this._roundRectPath(ctx, barX + 1, barY + 3, totalW, totalH, 9);
      ctx.fill();

      ctx.fillStyle = 'rgba(15, 14, 30, 0.95)';
      this._roundRectPath(ctx, barX, barY, totalW, totalH, 9);
      ctx.fill();

      ctx.strokeStyle =
        nudgeGlow > 0.05
          ? `rgba(255, 209, 102, ${0.6 + nudgeGlow * 0.4})`
          : this.playerTurnAction === 'mesh'
          ? '#72efdd'
          : this.turnMoveLeft > 0 && this.turnActionLeft > 0
          ? '#7dd3fc'
          : this.turnActionLeft > 0
          ? '#ffd166'
          : '#38bdf8';
      ctx.lineWidth = nudgeGlow > 0.05 ? 2.4 : 1.6;
      this._roundRectPath(ctx, barX, barY, totalW, totalH, 9);
      ctx.stroke();

      // Connector pointer triangle toward the active cat
      ctx.fillStyle = 'rgba(15, 14, 30, 0.95)';
      ctx.beginPath();
      if (!flipped) {
        ctx.moveTo(arrowX - 6, barY + totalH - 1);
        ctx.lineTo(arrowX + 6, barY + totalH - 1);
        ctx.lineTo(arrowX, barY + totalH + 6);
      } else {
        ctx.moveTo(arrowX - 6, barY + 1);
        ctx.lineTo(arrowX + 6, barY + 1);
        ctx.lineTo(arrowX, barY - 6);
      }
      ctx.closePath();
      ctx.fill();

      // Left: 2 Dual-Slot Status Pips (👟 Move + ⚔️/🎯 Action)
      slots.forEach((s) => {
        const isMove = s.id === 'slot_move';
        ctx.fillStyle = s.active
          ? isMove
            ? 'rgba(14, 116, 144, 0.55)'
            : 'rgba(180, 83, 9, 0.55)'
          : 'rgba(30, 28, 48, 0.72)';
        this._roundRectPath(ctx, s.x, s.y, s.w, s.h, 6);
        ctx.fill();

        ctx.strokeStyle = s.active ? (isMove ? '#38bdf8' : '#fbbf24') : '#334155';
        ctx.lineWidth = s.active ? 1.5 : 1;
        this._roundRectPath(ctx, s.x, s.y, s.w, s.h, 6);
        ctx.stroke();

        ctx.save();
        ctx.globalAlpha = s.active ? 1 : 0.28;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '12px "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif';
        ctx.fillText(s.icon, s.x + s.w / 2, s.y + s.h / 2 + 0.5);
        ctx.restore();
      });

      // Right: Compact Action Buttons (Gear Mesh | End/Wait)
      buttons.forEach((b) => {
        const isSelected = this.playerTurnAction === b.id;
        const isHovered = this.hoverActionBtn === b.id && b.enabled !== false;
        const isDisabled = b.enabled === false;

        let bg = '#23213e';
        let border = '#464370';
        let textCol = '#e2e8f0';

        if (b.id === 'mesh') {
          if (isDisabled) {
            bg = '#171628';
            border = '#2c2a44';
            textCol = '#64748b';
          } else if (isSelected) {
            bg = '#0f766e';
            border = '#72efdd';
            textCol = '#ffffff';
          } else if (isHovered) {
            bg = '#153e42';
            border = '#2dd4bf';
            textCol = '#ccfbf1';
          } else if (!b.hasTargets) {
            bg = '#1c1b30';
            border = '#353355';
            textCol = '#94a3b8';
          }
        } else if (b.id === 'wait') {
          if (isHovered) {
            bg = '#3730a3';
            border = '#a5b4fc';
            textCol = '#ffffff';
          }
        }

        ctx.fillStyle = bg;
        this._roundRectPath(ctx, b.x, b.y, b.w, b.h, 6);
        ctx.fill();

        ctx.strokeStyle = border;
        ctx.lineWidth = isSelected ? 1.8 : 1.2;
        this._roundRectPath(ctx, b.x, b.y, b.w, b.h, 6);
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `${isSelected ? '800' : '700'} 11px "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif`;
        ctx.fillStyle = textCol;
        ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 0.5);

        if (b.id === 'mesh' && b.hasTargets && !isSelected) {
          const dotPulse = 0.65 + 0.35 * Math.sin(now * 0.01);
          ctx.fillStyle = `rgba(114, 239, 221, ${dotPulse})`;
          ctx.beginPath();
          ctx.arc(b.x + b.w - 5, b.y + 5, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      });

      ctx.textBaseline = 'alphabetic';
      ctx.restore();
    }

    _drawPixelIntentIcon(ctx, cx, cy, kind, color, isRanged) {
      ctx.save();
      const ox = Math.round(cx - 5);
      const oy = Math.round(cy - 5);
      const p = (x, y, w, h, c) => {
        ctx.fillStyle = c;
        ctx.fillRect(ox + x, oy + y, w, h);
      };
      if (kind === 'boss_roar') {
        // Golden pixel crown with crimson gem
        p(1, 3, 2, 5, '#facc15');
        p(4, 2, 2, 6, '#facc15');
        p(7, 3, 2, 5, '#facc15');
        p(1, 6, 8, 2, '#f59e0b');
        p(4, 6, 2, 1, '#ff2e4c');
      } else if (kind === 'incapacitated') {
        // Pixel stun X / dizzy spark
        p(2, 2, 2, 2, '#94a3b8');
        p(6, 2, 2, 2, '#94a3b8');
        p(4, 4, 2, 2, '#fde047');
        p(2, 6, 2, 2, '#94a3b8');
        p(6, 6, 2, 2, '#94a3b8');
      } else if (kind === 'attack' || kind === 'move_attack') {
        if (isRanged) {
          // Crisp crimson pixel crosshair reticle
          p(3, 1, 4, 1, '#fb7185');
          p(3, 8, 4, 1, '#fb7185');
          p(1, 3, 1, 4, '#fb7185');
          p(8, 3, 1, 4, '#fb7185');
          p(4, 4, 2, 2, '#fef08a');
          p(4, 0, 2, 2, '#f43f5e');
          p(4, 8, 2, 2, '#f43f5e');
          p(0, 4, 2, 2, '#f43f5e');
          p(8, 4, 2, 2, '#f43f5e');
        } else {
          // Crisp diagonal pixel sword
          p(7, 1, 2, 2, '#f8fafc');
          p(5, 3, 2, 2, '#e2e8f0');
          p(3, 5, 2, 2, '#cbd5e1');
          p(2, 5, 1, 1, '#f5d078');
          p(4, 7, 1, 1, '#f5d078');
          p(3, 6, 2, 2, '#f5d078');
          p(1, 8, 2, 2, '#b45309');
        }
      } else if (kind === 'move') {
        // Crisp cyan pixel double-chevron movement indicator
        p(1, 3, 2, 4, '#38bdf8');
        p(3, 2, 2, 6, '#7dd3fc');
        p(5, 3, 2, 4, '#38bdf8');
        p(7, 4, 2, 2, '#e0f2fe');
      } else {
        // Idle brass pixel dot
        p(3, 3, 4, 4, color || '#94a3b8');
      }
      ctx.restore();
    }

    _drawPixelGateBolt(ctx, cx, cy) {
      const ox = Math.round(cx - 4);
      const oy = Math.round(cy - 6);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(ox + 4, oy, 3, 2);
      ctx.fillRect(ox + 2, oy + 2, 4, 2);
      ctx.fillRect(ox + 1, oy + 4, 7, 2);
      ctx.fillRect(ox + 3, oy + 6, 4, 2);
      ctx.fillRect(ox + 2, oy + 8, 3, 2);
      ctx.fillRect(ox + 1, oy + 10, 2, 2);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(ox + 4, oy + 1, 1, 3);
      ctx.fillRect(ox + 2, oy + 4, 2, 1);
    }

    _renderIntentTimeline(ctx, now) {
      ctx.fillStyle = '#131b2b';
      ctx.fillRect(ARENA.x, RAIL_Y, ARENA.w, RAIL_H);
      ctx.strokeStyle = this.bulletTimeActive ? '#ffd166' : this.activePlayerTurnUnit ? '#38bdf8' : '#354868';
      ctx.lineWidth = 2;
      ctx.strokeRect(ARENA.x, RAIL_Y, ARENA.w, RAIL_H);

      const midY = RAIL_Y + RAIL_H / 2;
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(RAIL_X, midY);
      ctx.lineTo(RAIL_X + RAIL_W, midY);
      ctx.stroke();

      [0.25, 0.5, 0.75].forEach((p) => {
        const tx = Math.round(RAIL_X + p * RAIL_W);
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
        ctx.beginPath();
        ctx.moveTo(tx, RAIL_Y + 4);
        ctx.lineTo(tx, RAIL_Y + RAIL_H - 4);
        ctx.stroke();
      });

      const gateX = RAIL_X + RAIL_W;
      const gateGlow = this.bulletTimeActive || this.activePlayerTurnUnit ? 0.9 : 0.45 + 0.25 * Math.sin(now * 0.008);
      ctx.fillStyle = `rgba(255, 209, 102, ${gateGlow * 0.24})`;
      ctx.fillRect(gateX - 4, RAIL_Y + 2, 34, RAIL_H - 4);
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(gateX, RAIL_Y + 2);
      ctx.lineTo(gateX, RAIL_Y + RAIL_H - 2);
      ctx.stroke();

      this._drawPixelGateBolt(ctx, gateX + 14, RAIL_Y + 18);
      ctx.textAlign = 'center';
      ctx.font = '800 11px "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif';
      ctx.fillStyle = '#fde68a';
      ctx.fillText('动', gateX + 14, RAIL_Y + 43);

      ctx.textAlign = 'left';
      ctx.font = 'bold 10px "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif';
      ctx.fillStyle = '#7dd3fc';
      ctx.fillText('我', ARENA.x + 6, RAIL_Y + 19);
      ctx.fillStyle = '#fda4af';
      ctx.fillText('敌', ARENA.x + 6, RAIL_Y + 45);

      const living = this.units
        .filter((u) => u.alive && !u.isSwarmFollower && !u.hiddenInIntro)
        .sort((a, b) => a.gauge - b.gauge);
      living.forEach((u) => {
        const isCurrentTurn = this.activePlayerTurnUnit === u;
        const ratio = isCurrentTurn ? 1.0 : Math.max(0, Math.min(1, u.gauge / GAUGE_MAX));
        const tx = Math.round(RAIL_X + ratio * RAIL_W);
        const ty = u.team === 'player' ? RAIL_Y + 15 : RAIL_Y + 41;
        const intent = this.computeUnitIntent(u);
        const isStunned = intent.kind === 'incapacitated';
        const isHovered = this.hoverTimelineUnit === u;
        const isActing = u.actGlow > 0.25 || isCurrentTurn;

        const w = 38;
        const h = 22;
        const rx = tx - w / 2;
        const ry = ty - h / 2;

        if (isActing || isHovered || ratio > 0.85) {
          ctx.fillStyle = isCurrentTurn
            ? 'rgba(56, 189, 248, 0.42)'
            : u.team === 'player'
            ? 'rgba(255, 209, 102, 0.28)'
            : 'rgba(255, 77, 109, 0.28)';
          ctx.fillRect(rx - 3, ry - 3, w + 6, h + 6);
        }

        ctx.fillStyle = isStunned
          ? '#222836'
          : u.team === 'player'
          ? u.tierInfo.tier >= 3
            ? '#5c1428'
            : '#1b2842'
          : u.isBoss
          ? '#5c141d'
          : '#2d1c2b';
        ctx.fillRect(rx, ry, w, h);

        // Divider between pixel portrait slot (left 20px) and pixel intent slot (right 18px)
        ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
        ctx.fillRect(rx + 20, ry + 2, 1, h - 4);

        ctx.strokeStyle = isCurrentTurn
          ? '#7dd3fc'
          : isStunned
          ? '#64748b'
          : u.team === 'player'
          ? u.isSnapped
            ? '#d97706'
            : u.tierInfo.color
          : u.isBoss
          ? '#ffd166'
          : '#e1495d';
        ctx.lineWidth = isHovered || isActing ? 2.4 : 1.5;
        ctx.strokeRect(rx, ry, w, h);

        // Left slot: real mini pixel cat / enemy sprite (zero OS emojis!)
        ctx.save();
        ctx.beginPath();
        ctx.rect(rx + 1, ry + 1, 19, h - 2);
        ctx.clip();
        if (u.team === 'player' && u.profile) {
          const miniCat = {
            index: u.id,
            profile: u.profile,
            state: u.isSnapped ? 'snapped' : u.tierInfo.tier >= 3 ? 'perfect' : 'locked',
            progress: Math.min(1, u.vitality / 100),
            vitality: u.vitality,
            keyAngle: 0,
            keyJitterAngle: 0,
            keyJitterX: 0,
            keyJitterY: 0,
            tailPhase: 0,
            clickFlash: 0,
            showVisualClick: false,
            skillCharge: 0,
            skillAimDx: 0,
          };
          this.sprites.drawCat(ctx, rx + 9, ty + 1, 0.88, miniCat, 0);
        } else {
          const eScale = u.isBoss ? 0.86 : u.isElite ? 0.96 : 1.05;
          this.enemies.drawEnemy(
            ctx,
            rx + 10,
            ty + 1,
            eScale,
            { id: u.id, enemyType: u.enemyType, tension: 100, stunBeats: 1, hitFlash: 0 },
            0
          );
        }
        ctx.restore();

        // Right slot: crisp procedural pixel intent icon
        this._drawPixelIntentIcon(ctx, rx + 29, ty, intent.kind, intent.color, u.isRanged);

        // Plan A Swarm Leader badge ("×9") so 9 rear mice share 1 crisp timeline avatar!
        if (u.isSwarmLeader) {
          const aliveSwarm = this._getTutorialSwarmMice().length;
          if (aliveSwarm > 1) {
            ctx.save();
            ctx.fillStyle = '#ff2e4c';
            this._roundRectPath(ctx, rx + w - 11, ry - 8, 22, 14, 7);
            ctx.fill();
            ctx.strokeStyle = '#fffbeb';
            ctx.lineWidth = 1.2;
            this._roundRectPath(ctx, rx + w - 11, ry - 8, 22, 14, 7);
            ctx.stroke();
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.font = '900 9.5px "PingFang SC", "Microsoft YaHei", sans-serif';
            ctx.fillStyle = '#ffffff';
            ctx.fillText(`×${aliveSwarm}`, rx + w, ry - 1);
            ctx.restore();
          }
        }
      });

      // Render Midnight Alley incoming falling hazards as crimson badges on the centerline!
      if (this._isAlleyActive() && this.alleyState.fallingHazards.length > 0) {
        this.alleyState.fallingHazards.forEach((h) => {
          const ratio = Math.max(0, Math.min(1, h.gauge / GAUGE_MAX));
          const tx = Math.round(RAIL_X + ratio * RAIL_W);
          const isHovered = this.hoverHazardId === h.id;
          const pulse = 0.6 + 0.4 * Math.sin(now * 0.02);

          ctx.save();
          // Outer danger glow halo
          ctx.fillStyle = isHovered
            ? 'rgba(253, 224, 71, 0.45)'
            : `rgba(255, 77, 109, ${0.28 + pulse * 0.25})`;
          ctx.beginPath();
          ctx.arc(tx, midY, 16, 0, Math.PI * 2);
          ctx.fill();

          // Crimson badge body
          ctx.fillStyle = '#b91c1c';
          ctx.beginPath();
          ctx.arc(tx, midY, 12, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = isHovered ? '#fde047' : '#fecdd3';
          ctx.lineWidth = isHovered ? 2.5 : 1.8;
          ctx.stroke();

          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.font = '13px "PingFang SC", "Microsoft YaHei", sans-serif';
          ctx.fillText(h.icon, tx, midY + 1);
          ctx.restore();
        });
      }

      // Render Living Room Patrol Robot Vacuum as a glowing cyan/turbo badge on the timeline centerline!
      if (this._isLivingActive() && this.livingState && this.livingState.vacuum) {
        const vac = this.livingState.vacuum;
        if (vac.state === 'idle' || vac.state === 'sweeping') {
          const ratio = vac.state === 'sweeping' ? 1 : Math.max(0, Math.min(1, vac.gauge / GAUGE_MAX));
          const tx = Math.round(RAIL_X + ratio * RAIL_W);
          const isHovered = this.livingState.hoverVacuum;
          const isTurbo = vac.turboCharges > 0;
          const pulse = 0.6 + 0.4 * Math.sin(now * 0.018);

          ctx.save();
          ctx.fillStyle = isHovered
            ? 'rgba(253, 224, 71, 0.45)'
            : isTurbo
            ? `rgba(251, 146, 60, ${0.30 + pulse * 0.25})`
            : `rgba(56, 189, 248, ${0.26 + pulse * 0.24})`;
          ctx.beginPath();
          ctx.arc(tx, midY, 16, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = isTurbo ? '#c2410c' : vac.rider ? '#15803d' : '#0369a1';
          ctx.beginPath();
          ctx.arc(tx, midY, 12, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = isHovered ? '#fde047' : isTurbo ? '#fed7aa' : '#bae6fd';
          ctx.lineWidth = isHovered ? 2.5 : 1.8;
          ctx.stroke();

          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.font = '13px "PingFang SC", "Microsoft YaHei", sans-serif';
          ctx.fillText(isTurbo ? '🔥' : '🤖', tx, midY + 1);
          ctx.restore();
        }
      }
    }

    _drawRouteAOrangeBattlePiece(ctx, u, cx, cy, now, img) {
      const size = 66;
      const footY = cy + 16;
      const moveDist = Math.hypot((u.x || 0) - (u.renderX || 0), (u.y || 0) - (u.renderY || 0));
      const hopY = moveDist > 3 ? -Math.abs(Math.sin(now * 0.028)) * Math.min(10, moveDist * 0.32) : 0;

      // Tension-coupled lively miniature bounce
      const tensionRate = u.isSnapped ? 0.003 : 0.0045 + Math.max(0, (u.tension - 95) / 50) * 0.005;
      const b = Math.sin(now * tensionRate + u.id * 1.3);
      const hitSquash = u.hitFlash > 0 ? 0.12 * u.hitFlash : 0;
      const slamSquash =
        this.isTutorialBattle && this.tutTen && this.tutTen.squashTimer > 0
          ? Math.sin((this.tutTen.squashTimer / 0.62) * Math.PI * 3) * 0.24 * (this.tutTen.squashTimer / 0.62)
          : 0;
      const scaleX = (u.isSnapped ? 1.0 : 1 - b * 0.03) + hitSquash + slamSquash;
      const scaleY = (u.isSnapped ? 1.0 : 1 + b * 0.035) - hitSquash * 0.9 - slamSquash * 0.85;

      // 1. Soft dark contact shadow on alley asphalt
      ctx.save();
      ctx.fillStyle = 'rgba(8, 10, 20, 0.52)';
      ctx.beginPath();
      ctx.ellipse(cx, footY, 20 * scaleX, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 2. Independent miniature 3D-spinning brass wind-up key behind upper-left back!
      const keyX = cx - 9;
      const keyY = footY + hopY - (u.isSnapped ? 14 : 26) * scaleY;
      const wingSpan = u.isSnapped ? 0.85 : 0.25 + 0.75 * Math.abs(Math.cos(u.keyAngle || 0));
      ctx.save();
      ctx.translate(Math.round(keyX), Math.round(keyY));
      ctx.rotate(u.isSnapped ? -2.85 : -2.35);
      // Dark outline
      ctx.fillStyle = '#141626';
      ctx.fillRect(-1, -3, 14, 6);
      [-1, 1].forEach((dir) => {
        ctx.beginPath();
        ctx.ellipse(15, dir * 5.5 * wingSpan, 5.5, Math.max(2.5, 5.5 * wingSpan), 0, 0, Math.PI * 2);
        ctx.fill();
      });
      // Brass shaft & twin loops
      ctx.fillStyle = u.isSnapped ? '#786a58' : '#e6b14a';
      ctx.fillRect(0, -2, 13, 4);
      ctx.fillStyle = u.isSnapped ? '#a69682' : '#fef08a';
      ctx.fillRect(1, -1.5, 10, 1.5);
      [-1, 1].forEach((dir) => {
        const ly = dir * 5.5 * wingSpan;
        ctx.fillStyle = u.isSnapped ? '#786a58' : '#f5c469';
        ctx.beginPath();
        ctx.ellipse(15, ly, 4.2, Math.max(2, 4.2 * wingSpan), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1b2335';
        ctx.beginPath();
        ctx.ellipse(15, ly, 1.8, Math.max(1, 1.8 * wingSpan), 0, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();

      // 3. Transparent Route-A Tinplate Orange Cat miniature piece!
      ctx.save();
      ctx.translate(cx, footY + hopY);
      ctx.scale(scaleX, scaleY);
      ctx.drawImage(img, -size * 0.5, -size * 0.83, size, size);

      // Translucent shield shimmer hugging belly whenever shield > 0!
      if (u.shield > 0 && !u.isSnapped) {
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.72)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(3, -15, 16, -0.35, Math.PI * 0.82);
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawUnit(ctx, u, cx, cy, now) {
      const isReady = u.team === 'player' && u.skillTier >= 1 && u.energy >= u.maxEnergy;
      const isActiveTurn = this.activePlayerTurnUnit === u;
      const isHighlighted = this.hoverTimelineUnit === u;

      // Tabletop miniature pedestal base! (makes units look like real clockwork figurines on felt!)
      if (u.team === 'player') {
        const auraColor = u.isSnapped
          ? 'rgba(217, 119, 6, 0.36)'
          : u.tierInfo.tier >= 3
          ? `rgba(255, 46, 76, ${0.34 + 0.16 * Math.sin(now * 0.01)})`
          : u.tierInfo.tier === 2
          ? 'rgba(192, 132, 252, 0.30)'
          : u.tierInfo.tier === 1
          ? 'rgba(74, 222, 128, 0.25)'
          : 'rgba(148, 163, 184, 0.16)';
        ctx.fillStyle = auraColor;
        ctx.beginPath();
        ctx.ellipse(cx, cy + 15, u.radius + 7, 12, 0, 0, Math.PI * 2);
        ctx.fill();

        if (isActiveTurn) {
          const p = 0.65 + 0.35 * Math.sin(now * 0.014);
          ctx.strokeStyle = `rgba(125, 211, 252, ${p})`;
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.ellipse(cx, cy + 15, u.radius + 11, 15, 0, 0, Math.PI * 2);
          ctx.stroke();
        } else if (isReady) {
          const p = 0.55 + 0.45 * Math.sin(now * 0.014);
          ctx.strokeStyle = `rgba(255, 209, 102, ${p})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.ellipse(cx, cy + 15, u.radius + 10, 14, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else {
        ctx.fillStyle = u.isBoss ? 'rgba(255, 46, 76, 0.32)' : 'rgba(239, 68, 68, 0.18)';
        ctx.beginPath();
        ctx.ellipse(cx, cy + 15, u.radius + 6, 11, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      if (u.actGlow > 0.05 || isHighlighted) {
        const alpha = isHighlighted ? 0.95 : u.actGlow * 0.85;
        ctx.strokeStyle = u.team === 'player'
          ? `rgba(255, 243, 176, ${alpha})`
          : `rgba(255, 95, 109, ${alpha})`;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.ellipse(cx, cy + 15, u.radius + 10, 14, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Draw pixel-art figurine for all player cats (consistent procedural pixel style across the whole squad!)
      if (u.team === 'player') {
        const chargeAmt = u.skillCharge || 0;
        const skillAimDx = this.aimPoint ? this.aimPoint.x - u.renderX : 1;
        const isShadowAimingHere = this.bulletTimeActive && this.aimingUnit === u && u.skillKind === 'assassin';
        const isMageAimingHere = this.bulletTimeActive && this.aimingUnit === u && u.skillKind === 'mage';
        const isMageCastingHere = this.activeMageUlt && this.activeMageUlt.unit === u;
        const suppressOrangeCharge = isShadowAimingHere || isMageAimingHere;

        // Ground kinetic crouch-charge VFX under & behind Orange Cat when aiming skill in place!
        if (chargeAmt > 0.05 && !suppressOrangeCharge) {
          ctx.save();
          // Warm pulsing launch aura around crouching body
          const glowR = 32 + chargeAmt * 14 + Math.sin(now * 0.022) * 3;
          const aura = ctx.createRadialGradient(cx, cy + 4, 4, cx, cy + 4, glowR);
          aura.addColorStop(0, `rgba(255, 224, 102, ${0.46 * chargeAmt})`);
          aura.addColorStop(0.55, `rgba(255, 110, 48, ${0.26 * chargeAmt})`);
          aura.addColorStop(1, 'rgba(255, 68, 76, 0)');
          ctx.fillStyle = aura;
          ctx.beginPath();
          ctx.arc(cx, cy + 4, glowR, 0, Math.PI * 2);
          ctx.fill();

          // Two contracting kinetic compression rings gathering energy into Orange Cat's paws!
          for (let rIdx = 0; rIdx < 2; rIdx++) {
            const ph = (now * 0.0028 + rIdx * 0.5) % 1;
            const rx = (1 - ph) * 34 + 14;
            const ry = rx * 0.42;
            ctx.globalAlpha = Math.sin(ph * Math.PI) * 0.85 * chargeAmt;
            ctx.strokeStyle = rIdx === 0 ? '#ffd166' : '#ff6b35';
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.ellipse(cx, cy + 16, rx, ry, 0, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.restore();
        }

        const mockCat = {
          index: u.id,
          profile: u.profile,
          state: u.isSnapped ? 'snapped' : u.tierInfo.tier >= 3 ? 'perfect' : u.vitality > 0 ? 'locked' : 'idle',
          progress: Math.min(1, u.vitality / 100),
          vitality: u.vitality,
          keyAngle: u.keyAngle,
          keyJitterAngle: 0,
          keyJitterX: 0,
          keyJitterY: 0,
          tailPhase: u.tailPhase,
          clickFlash: 0,
          showVisualClick: false,
          skillCharge: suppressOrangeCharge ? 0 : chargeAmt,
          skillAimDx,
        };
        const squashT = Math.max(
          u.slamSquashTimer || 0,
          this.isTutorialBattle && this.tutTen && u.catId === 'orange' ? this.tutTen.squashTimer || 0 : 0
        );
        const slamSquash =
          squashT > 0 ? Math.sin((squashT / 0.62) * Math.PI * 3) * 0.24 * (squashT / 0.62) : 0;

        if (isShadowAimingHere) {
          // Finalized Shadow Cat aiming posture: melted flat into black-ink puddle with glowing crimson-gold eyes!
          ctx.save();
          ctx.translate(cx, cy + 16);
          ctx.scale(1.42, 0.28);
          ctx.globalAlpha = 0.52;
          ctx.translate(-cx, -(cy + 16));
          this.sprites.drawCat(ctx, cx - 3, cy - 3, 2.75, mockCat, now);
          ctx.restore();
          ctx.save();
          ctx.fillStyle = '#ffd166';
          ctx.fillRect(Math.round(cx - 10), Math.round(cy + 7), 6, 3);
          ctx.fillRect(Math.round(cx + 3), Math.round(cy + 7), 6, 3);
          ctx.fillStyle = '#ff2e4c';
          ctx.fillRect(Math.round(cx - 8), Math.round(cy + 7), 2, 3);
          ctx.fillRect(Math.round(cx + 5), Math.round(cy + 7), 2, 3);
          ctx.restore();
        } else if (isMageAimingHere || isMageCastingHere) {
          this._drawMagePoseCat(ctx, cx, cy, mockCat, isMageAimingHere, this.activeMageUlt, now);
        } else if (Math.abs(slamSquash) > 0.002) {
          ctx.save();
          ctx.translate(cx, cy + 16);
          ctx.scale(1 + slamSquash, 1 - slamSquash * 0.85);
          ctx.translate(-cx, -(cy + 16));
          this.sprites.drawCat(ctx, cx - 3, cy - 3, 2.75, mockCat, now);
          ctx.restore();
        } else {
          this.sprites.drawCat(ctx, cx - 3, cy - 3, 2.75, mockCat, now);
        }

        // Rising fiery charge sparks & paw-crouch dust puffs while holding ready-to-jump pose!
        if (chargeAmt > 0.12 && !suppressOrangeCharge) {
          ctx.save();
          for (let i = 0; i < 5; i++) {
            const ph = (now * 0.0036 + i * 0.2) % 1;
            const side = i % 2 === 0 ? -1 : 1;
            const sx = cx + side * (14 + (i % 3) * 6) + Math.sin(now * 0.01 + i * 2) * 3;
            const sy = cy + 16 - ph * 34;
            const sz = (1 - ph) * 5.2 * chargeAmt;
            ctx.globalAlpha = Math.sin(ph * Math.PI) * 0.9 * chargeAmt;
            ctx.fillStyle = i % 2 === 0 ? '#ffd166' : '#ff6b35';
            ctx.fillRect(Math.round(sx - sz / 2), Math.round(sy - sz / 2), Math.ceil(sz), Math.ceil(sz));
          }
          ctx.restore();
        }

        if (u.isSnapped) {
          const ph = (now * 0.0014 + u.id) % 1;
          ctx.fillStyle = `rgba(176, 186, 200, ${(1 - ph) * 0.45})`;
          ctx.fillRect(Math.round(cx + 8 + Math.sin(ph * 6) * 5), Math.round(cy - 10 - ph * 22), 5, 5);
        }
        if (u.hitFlash > 0) {
          ctx.fillStyle = `rgba(255, 255, 255, ${u.hitFlash * 0.65})`;
          ctx.fillRect(cx - 22, cy - 22, 44, 42);
        }

        // Cute pixel sweat-drops when moving & losing clockwork tension!
        if ((u.moveSweatTimer || 0) > 0) {
          const swP = Math.min(1, u.moveSweatTimer / 0.35);
          const dropOff = (1 - swP) * 10;
          ctx.save();
          ctx.globalAlpha = Math.min(1, swP * 1.2);
          [
            [cx - 18, cy - 18 + dropOff],
            [cx + 16, cy - 22 + dropOff * 0.7],
          ].forEach(([sx, sy]) => {
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(Math.round(sx - 2), Math.round(sy - 3), 5, 7);
            ctx.fillStyle = '#38bdf8';
            ctx.fillRect(Math.round(sx - 1), Math.round(sy - 2), 3, 5);
            ctx.fillStyle = '#e0f2fe';
            ctx.fillRect(Math.round(sx - 1), Math.round(sy - 1), 1.5, 2);
          });
          ctx.restore();
        }

        // Plan A Tutorial: Fiery "猫力全开" flame wisps around Orange Cat before victory epilogue!
        if (this.isTutorialBattle && this.tutTen && !this.tutTen.pawLickActive) {
          ctx.save();
          for (let i = 0; i < 6; i++) {
            const ph = (now * 0.0028 + i * 0.17) % 1;
            const ang = i * 1.12 + now * 0.003;
            const fx = cx + Math.cos(ang) * (16 + ph * 8);
            const fy = cy + 6 - ph * 44;
            const sz = (1 - ph) * 7.5;
            ctx.globalAlpha = (1 - ph) * 0.85;
            ctx.fillStyle = i % 2 === 0 ? '#ff4d6d' : '#ffd166';
            ctx.fillRect(Math.round(fx - sz / 2), Math.round(fy - sz / 2), Math.ceil(sz), Math.ceil(sz));
          }
          ctx.restore();
        }

        // Plan A Tutorial Victory Epilogue: Orange Cat sits in gears/screws smugly licking its paw with ✨ sparkles!
        if (this.isTutorialBattle && this.tutTen && this.tutTen.pawLickActive) {
          const lt = this.tutTen.pawLickTime;
          const lickCycle = Math.sin(lt * 7.5);
          ctx.save();
          // Cute animated orange paw bobbing rhythmically up to muzzle to lick!
          const pawX = cx + 10 + Math.sin(lt * 3.8) * 1.5;
          const pawY = cy - 6 - Math.max(0, lickCycle) * 7.5;
          ctx.fillStyle = '#141626';
          ctx.beginPath();
          ctx.ellipse(pawX, pawY, 7.5, 6, -0.35, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fb923c';
          ctx.beginPath();
          ctx.ellipse(pawX, pawY, 5.8, 4.5, -0.35, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fffbeb';
          ctx.beginPath();
          ctx.arc(pawX + 2.2, pawY - 1.2, 2.2, 0, Math.PI * 2);
          ctx.fill();
          // Tiny pink tongue flick on upward lick peak!
          if (lickCycle > 0.55) {
            ctx.fillStyle = '#f472b6';
            ctx.fillRect(Math.round(cx + 4), Math.round(cy - 15), 4, 3);
          }
          // Orbiting smug golden ✨ sparkles!
          for (let s = 0; s < 4; s++) {
            const sp = (lt * 1.4 + s * 0.25) % 1;
            const sx = cx + Math.cos(s * 1.65 + lt * 1.2) * 30;
            const sy = cy - 12 - sp * 22;
            const sc = Math.sin(sp * Math.PI);
            if (sc > 0.1) {
              ctx.globalAlpha = sc * 0.95;
              ctx.fillStyle = s % 2 === 0 ? '#ffd166' : '#fffbeb';
              ctx.fillRect(Math.round(sx - 3 * sc), Math.round(sy - 1), Math.ceil(6 * sc), 2);
              ctx.fillRect(Math.round(sx - 1), Math.round(sy - 3 * sc), 2, Math.ceil(6 * sc));
            }
          }
          ctx.restore();
        }
      } else {
        // Cartoon X-Ray Skeleton Flicker on electrified mechanical enemies (Static Sphynx Ultimate)!
        const showXray = (u.xrayTimer || 0) > 0 && Math.floor(now / 52) % 2 === 0;
        if (showXray) {
          this._drawEnemyXraySkeleton(ctx, cx + (Math.random() - 0.5) * 4, cy - 3 + (Math.random() - 0.5) * 3, u, now);
        } else {
          this.enemies.drawEnemy(ctx, cx, cy - 3, u.isTutorialMouse && !u.isTutorialLoneMouse ? 2.35 : 2.75, { ...u, stunBeats: u.stunTurns }, now);
        }
      }

      // Overhead sleek HP (+ Shield) bar (smoothly hidden during Midnight Alley Window 5 close-up or finale paw-lick!)
      if ((this._cutsceneCinemaAmt || 0) > 0.35) return;
      if (this.isTutorialBattle && this.tutTen && (this.tutTen.pawLickActive || (u.isTutorialMouse && !u.isTutorialLoneMouse))) {
        return;
      }
      const barW = 58;
      const barH = 7;
      const bx = Math.round(cx - barW / 2);
      const by = Math.round(cy - 34);

      ctx.fillStyle = '#0c0b18';
      ctx.fillRect(bx - 1, by - 1, barW + 2, barH + 2);

      const hpRatio = Math.max(0, Math.min(1, u.hp / u.maxHp));
      ctx.fillStyle = u.team === 'player' ? '#4ade80' : u.isBoss ? '#ff2e4c' : '#f87171';
      ctx.fillRect(bx, by, Math.round(barW * hpRatio), barH);

      if (u.shield > 0) {
        const shRatio = Math.min(1, u.shield / u.maxHp);
        ctx.fillStyle = 'rgba(125, 211, 252, 0.85)';
        ctx.fillRect(bx, by, Math.round(barW * shRatio), 3);
      }

      // Live Clockwork Tension Mini-Bar right beneath HP bar (with Ratchet Floor notch!)
      if (u.team === 'player' || (u.team === 'enemy' && u.tension < 100)) {
        const ty = by + barH + 2;
        const th = 3;
        ctx.fillStyle = '#0c0b18';
        ctx.fillRect(bx - 1, ty - 1, barW + 2, th + 2);
        const minScale = u.team === 'player' ? 90 : 70;
        const maxScale = u.team === 'player' ? Math.max(145, u.startTension) : 100;
        const tRatio = Math.max(0.05, Math.min(1, (u.tension - minScale) / Math.max(1, maxScale - minScale)));
        ctx.fillStyle = this._getTensionColor(u.tension);
        ctx.fillRect(bx, ty, Math.round(barW * tRatio), th);

        if (u.team === 'player') {
          // Bright ratchet floor notch showing where tension locks & never drops below!
          const floorRatio = Math.max(0, Math.min(1, (u.floorTension - minScale) / Math.max(1, maxScale - minScale)));
          const fx = bx + Math.round(barW * floorRatio);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(fx, ty - 1, 1.5, th + 2);

          // Tiny lock indicator if Spark Ratchet Lock charges remain
          if (u.lockCharges > 0) {
            ctx.textAlign = 'left';
            ctx.font = 'bold 10px "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif';
            ctx.fillStyle = '#ffd166';
            ctx.fillText(`🔒${u.lockCharges}`, bx + barW + 3, by + barH + 3);
          }

          // Crisp visual Vitality/Tension Drop (▼) or Gear Rebound (▲) mini-marker right beside the tension bar!
          if (u.tensionDeltaCue && u.tensionDeltaCue.timer > 0) {
            const cue = u.tensionDeltaCue;
            const alpha = Math.min(1, cue.timer / 0.25);
            const isUp = cue.sign > 0;
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.textAlign = 'left';
            ctx.font = '900 10.5px "PingFang SC", "Microsoft YaHei", sans-serif';
            const tag = isUp ? `▲+${cue.amount}%` : `▼-${cue.amount}%`;
            const tx = bx + barW + (u.lockCharges > 0 ? 28 : 4);
            const tyPos = by + barH + 5 - (1 - alpha) * 3;
            ctx.fillStyle = '#090812';
            ctx.fillText(tag, tx + 1, tyPos + 1);
            ctx.fillStyle = isUp ? '#4ade80' : '#fbbf24';
            ctx.fillText(tag, tx, tyPos);
            ctx.restore();
          }
        }
      }

      if (isActiveTurn && this.bulletTimeActive) {
        ctx.textAlign = 'center';
        ctx.font = '900 11px "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif';
        ctx.fillStyle = '#7dd3fc';
        ctx.fillText('▼ 行动!', cx, by - 4);
      } else if (!isActiveTurn && isReady) {
        ctx.textAlign = 'center';
        ctx.font = '900 11px "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif';
        ctx.fillStyle = '#ffd166';
        ctx.fillText('⚡满!', cx, by - 4);
      }
    }
  }

  return {
    BattleEngine,
  };
})();
