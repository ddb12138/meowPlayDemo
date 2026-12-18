// Core Feel Prototype Controller: Winding Interaction, Stamina Diminishing Returns,
// Beat-Synced "Click!" Stop Judge, Pixel Particle Juice & Live Tuning Panel

(function () {
  const audio = window.WindingAudio;
  const { ROLE_REGISTRY, CAT_PROFILES, computeCatCombatStats, drawCat } = window.WindingSprites;
  const enemiesLib = window.WindingEnemies;
  const relicsLib = window.WindingRelics;
  const { BattleEngine } = window.WindingBattle;

  const canvas = document.getElementById('stage');
  const ctx = canvas.getContext('2d');
  const curveCanvas = document.getElementById('curveCanvas');
  const curveCtx = curveCanvas.getContext('2d');

  // Logical CSS-pixel dimensions (backing buffer scales automatically by devicePixelRatio for 2K/3K/4K crispness!)
  const STAGE_W = 900;
  const STAGE_H = 440;
  const GUIDE_W = 720;
  const GUIDE_H = 230;
  const CUE_W = 320;
  const CUE_H = 150;
  const ZOOM_W = 580;
  const ZOOM_H = 310;
  const CURVE_H = 148;

  function syncHiDpiCanvas(cv, logicalW, logicalH) {
    const dpr = Math.min(Math.max(window.devicePixelRatio || 1, 1), 3);
    const targetW = Math.round(logicalW * dpr);
    const targetH = Math.round(logicalH * dpr);
    cv._logicalWidth = logicalW;
    cv._logicalHeight = logicalH;
    cv._dpr = dpr;
    if (cv.width !== targetW || cv.height !== targetH) {
      cv.width = targetW;
      cv.height = targetH;
    }
    const c = cv.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    return c;
  }

  // UI elements
  const hudBarEl = document.getElementById('hudBar');
  const staminaValueEl = document.getElementById('staminaValue');
  const staminaBarFillEl = document.getElementById('staminaBarFill');
  const staminaGhostEl = document.getElementById('staminaGhost');
  const staminaTrackWrapEl = document.getElementById('staminaTrackWrap');
  const staminaTrackEl = document.getElementById('staminaTrack');
  const staminaSpentChipEl = document.getElementById('staminaSpentChip');
  const siphonBridgeCanvas = document.getElementById('siphonBridgeCanvas');
  const carryoverBadgeEl = document.getElementById('carryoverBadge');
  const roundLabelEl = document.getElementById('roundLabel');
  const heartsDisplayEl = document.getElementById('heartsDisplay');
  const timingReadoutEl = document.getElementById('timingReadout');
  const beatDots = Array.from(document.querySelectorAll('.beat-dot'));
  const btnAudioToggle = document.getElementById('btnAudioToggle');
  const btnNextRound = document.getElementById('btnNextRound');
  const btnResetRound = document.getElementById('btnResetRound');
  const btnBackToSelect = document.getElementById('btnBackToSelect');
  const btnPreviewSnapped = document.getElementById('btnPreviewSnapped');
  const enemyPreviewPillEl = document.getElementById('enemyPreviewPill');
  const btnGoToBoard = document.getElementById('btnGoToBoard');
  const btnReturnToWinding = document.getElementById('btnReturnToWinding');
  const btnToggleScene = document.getElementById('btnToggleScene');
  const btnStartFight = document.getElementById('btnStartFight');
  const btnToggleSpeed = document.getElementById('btnToggleSpeed');
  const btnEmergencyCrank = document.getElementById('btnEmergencyCrank');
  const stageFlowBarEl = document.getElementById('stageFlowBar');
  const skillDockEl = document.getElementById('skillDock');
  const battleResultModalEl = document.getElementById('battleResultModal');
  const battleResultTitleEl = document.getElementById('battleResultTitle');
  const battleResultHeartsEl = document.getElementById('battleResultHearts');
  const battleResultSubEl = document.getElementById('battleResultSub');
  const battleDmgListEl = document.getElementById('battleDmgList');
  const battleResultActionsEl = document.getElementById('battleResultActions');
  const btnStartTutorial = document.getElementById('btnStartTutorial');
  const btnOpenGuide = document.getElementById('btnOpenGuide');
  const btnExitTutorial = document.getElementById('btnExitTutorial');
  const tutorialBarEl = document.getElementById('tutorialBar');
  const tutBodyEl = document.getElementById('tutBody');
  const tutActionsEl = document.getElementById('tutActions');
  const tutStepPills = Array.from(document.querySelectorAll('.tut-pill'));
  const guideModalEl = document.getElementById('guideModal');
  const guidePage1El = document.getElementById('guidePage1');
  const guidePage2El = document.getElementById('guidePage2');
  const guidePage3El = document.getElementById('guidePage3');
  const guideTabs = Array.from(document.querySelectorAll('[data-guide-tab]'));
  const btnGuidePrev = document.getElementById('btnGuidePrev');
  const btnGuideNext = document.getElementById('btnGuideNext');
  const guideStaminaCanvas = document.getElementById('guideStaminaCanvas');
  const guideStaminaCtx = guideStaminaCanvas.getContext('2d');
  const guideBattleCanvas = document.getElementById('guideBattleCanvas');
  const welcomeOverlayEl = document.getElementById('welcomeOverlay');
  const welcomeCanvas = document.getElementById('welcomeCanvas');
  const btnWelcomeTutorial = document.getElementById('btnWelcomeTutorial');
  const btnWelcomeStart = document.getElementById('btnWelcomeStart');
  const btnWelcomeGuide = document.getElementById('btnWelcomeGuide');
  const cardTutorialOverlayEl = document.getElementById('cardTutorialOverlay');
  const cardOnboardingCanvas = document.getElementById('cardOnboardingCanvas');
  const cardTutStepLabelEl = document.getElementById('cardTutStepLabel');
  const btnCardTutSkip = document.getElementById('btnCardTutSkip');
  const btnCardTutPrev = document.getElementById('btnCardTutPrev');
  const btnCardTutNext = document.getElementById('btnCardTutNext');
  const btnCardTutRetry = document.getElementById('btnCardTutRetry');
  const btnCardTutPractice = document.getElementById('btnCardTutPractice');
  const btnCardTutPlayNow = document.getElementById('btnCardTutPlayNow');
  const cardTutHoldHintEl = document.getElementById('cardTutHoldHint');
  const cardGearDots = Array.from(document.querySelectorAll('[data-card-step]'));
  const btnModePlay = document.getElementById('btnModePlay');
  const btnModeDebug = document.getElementById('btnModeDebug');
  const btnCornerDebug = document.getElementById('btnCornerDebug');
  const debugStageButtons = Array.from(document.querySelectorAll('[data-debug-stage]'));
  const btnDebugAddStamina = document.getElementById('btnDebugAddStamina');
  const btnDebugFullStamina = document.getElementById('btnDebugFullStamina');
  const btnDebugAlleyCutscene = document.getElementById('btnDebugAlleyCutscene');
  const btnDebugLivingRoom = document.getElementById('btnDebugLivingRoom');
  const btnDebugCardBreakout = document.getElementById('btnDebugCardBreakout');
  const btnDebugTenMouseTutorial = document.getElementById('btnDebugTenMouseTutorial');
  const btnDebugTankShowcase = document.getElementById('btnDebugTankShowcase');
  const btnDebugShadowShowcase = document.getElementById('btnDebugShadowShowcase');
  const btnDebugMageShowcase = document.getElementById('btnDebugMageShowcase');
  const btnCloseGuide = document.getElementById('btnCloseGuide');
  const btnCloseGuideBottom = document.getElementById('btnCloseGuideBottom');
  const btnGuideStartTut = document.getElementById('btnGuideStartTut');
  const previewSfxButtons = Array.from(document.querySelectorAll('[data-preview-sfx]'));
  const cueCanvases = Array.from(document.querySelectorAll('[data-cue-canvas]'));
  const cueZoomTriggers = Array.from(document.querySelectorAll('[data-zoom-cue]'));
  const zoomModalEl = document.getElementById('zoomModal');
  const zoomTitleEl = document.getElementById('zoomTitle');
  const zoomCanvas = document.getElementById('zoomCanvas');
  const zoomCtx = zoomCanvas.getContext('2d');
  const btnZoomPlaySfx = document.getElementById('btnZoomPlaySfx');
  const btnCloseZoom = document.getElementById('btnCloseZoom');
  const trackBarEl = document.getElementById('trackBar');
  const trackBarHintEl = document.getElementById('trackBarHint');
  const currentTrackChipEl = document.getElementById('currentTrackChip');
  const btnToggleTracks = document.getElementById('btnToggleTracks');
  const btnExpandAllSchemes = document.getElementById('btnExpandAllSchemes');

  // Tuning controls
  const sliderBpm = document.getElementById('sliderBpm');
  const valBpm = document.getElementById('valBpm');
  const sliderWindow = document.getElementById('sliderWindow');
  const valWindow = document.getElementById('valWindow');
  const sliderOffset = document.getElementById('sliderOffset');
  const valOffset = document.getElementById('valOffset');
  const selectCueMode = document.getElementById('selectCueMode');
  const debugCatLabelEl = document.getElementById('debugCatLabel');
  const debugCatRowEl = document.getElementById('debugCatRow');
  const debugTierButtons = Array.from(document.querySelectorAll('[data-debug-tier]'));
  const relicTrayEl = document.getElementById('relicTray');
  const relicSandboxGridEl = document.getElementById('relicSandboxGrid');
  const btnClearRelics = document.getElementById('btnClearRelics');
  const relicDraftModalEl = document.getElementById('relicDraftModal');
  const relicDraftTitleEl = document.getElementById('relicDraftTitle');
  const relicDraftSubEl = document.getElementById('relicDraftSub');
  const relicDraftGridEl = document.getElementById('relicDraftGrid');
  const btnRerollRelics = document.getElementById('btnRerollRelics');

  // 4 candidate non-red failure palettes for "拧过头滑牙" (avoids clashing with Mythic Crimson!)
  const SNAPPED_THEMES = {
    charcoal: {
      name: '① 焦炭铁锈（熄火烧焦感）',
      badge: '💨 焦黑滑牙',
      bgTop: 'rgba(42, 31, 26, 0.86)',
      bgBot: 'rgba(17, 14, 14, 0.95)',
      border: '#8c5a3c',
      crack: 'rgba(166, 123, 91, 0.65)',
      pyramidFill: '#785a46',
      pyramidGlow: '#b5947e',
      textColor: '#d4a373',
      bannerColor: '#c89b7b',
      bannerAccent: '#ede0d4',
      flashColor: 'rgba(140, 90, 60, 0.28)',
      particles: ['#785a46', '#6b7280', '#4b5563', '#b5947e'],
      effect: 'smoke',
    },
    hazard: {
      name: '② 故障黄黑 + 袅袅灰烟（机械故障感）',
      badge: '⚠️ 过载故障',
      bgTop: 'rgba(54, 42, 16, 0.80)',
      bgBot: 'rgba(20, 17, 12, 0.94)',
      border: '#d97706',
      crack: 'rgba(234, 179, 8, 0.62)',
      pyramidFill: '#b4690e',
      pyramidGlow: '#f59e0b',
      textColor: '#f59e0b',
      bannerColor: '#eab308',
      bannerAccent: '#fef08a',
      flashColor: 'rgba(217, 119, 6, 0.25)',
      particles: ['#eab308', '#d97706', '#94a3b8', '#64748b'],
      effect: 'hazard-smoke',
    },
    ash: {
      name: '③ 燃尽苍白（动漫燃尽变白灰）',
      badge: '👻 燃尽滑牙',
      bgTop: 'rgba(71, 76, 88, 0.78)',
      bgBot: 'rgba(26, 28, 36, 0.94)',
      border: '#cbd5e1',
      crack: 'rgba(226, 232, 240, 0.70)',
      pyramidFill: '#94a3b8',
      pyramidGlow: '#f8fafc',
      textColor: '#e2e8f0',
      bannerColor: '#cbd5e1',
      bannerAccent: '#ffffff',
      flashColor: 'rgba(226, 232, 240, 0.25)',
      particles: ['#f8fafc', '#cbd5e1', '#94a3b8', '#64748b'],
      effect: 'ash',
    },
    olive: {
      name: '④ 暗浊橄榄（晕头转向状态）',
      badge: '💫 晕眩滑牙',
      bgTop: 'rgba(46, 56, 26, 0.80)',
      bgBot: 'rgba(18, 22, 13, 0.94)',
      border: '#849b4f',
      crack: 'rgba(163, 184, 108, 0.65)',
      pyramidFill: '#748844',
      pyramidGlow: '#b8cc7a',
      textColor: '#b5cc72',
      bannerColor: '#a3b86c',
      bannerAccent: '#e2f0b6',
      flashColor: 'rgba(132, 155, 79, 0.25)',
      particles: ['#a3b86c', '#748844', '#525e36', '#d9e8a7'],
      effect: 'dizzy',
    },
  };
  let snappedThemeKey = 'hazard';

  function getSnappedTheme() {
    return SNAPPED_THEMES[snappedThemeKey] || SNAPPED_THEMES.hazard;
  }

  // Demo & M2 4-Stage Run State
  const BASE_STAMINA = 100;
  const MAX_HEARTS = 3;
  const TOTAL_STAGES = enemiesLib.STAGES.length;
  let roundNum = 1; // Current stage 1..4
  let hearts = MAX_HEARTS;
  let carryoverBonus = 0;
  let lastResidualBonus = 0; // Plan D: Swift-clear residual tension stamina refund!
  let maxStamina = BASE_STAMINA;
  let stamina = BASE_STAMINA;
  let selectedCatIdx = 0;
  let hoveredCatIdx = -1;

  // Top-level page mode: 'winding' (Page 1: 4 cards / zoom winding) | 'battle' (Page 2: 4x6 beat battle)
  let pageMode = 'winding';
  // View state inside Page 1: 'select' (4-cat roster) | 'focus' (zoomed-in single cat winding arena)
  let viewMode = 'select';
  let focusZoom = 0; // smooth 0..1 entry animation for focused cat

  // Interface Mode ('play' = Pure Indie Game UI | 'debug' = Full Developer Tuning & Sandbox Workbench)
  const urlParams = new URLSearchParams(window.location.search);
  const initialModeParam = urlParams.get('mode');
  const playtestConfig = (window.WINDING_CAT_CONFIG && typeof window.WINDING_CAT_CONFIG === 'object')
    ? window.WINDING_CAT_CONFIG
    : {};
  // Standalone playtest build: always locked to tutorial-only mode regardless of URL or cache
  const tutorialOnlyMode = true;
  const playtestFeedbackUrl = typeof playtestConfig.feedbackUrl === 'string'
    ? playtestConfig.feedbackUrl.trim()
    : '';
  let appMode = !tutorialOnlyMode && initialModeParam === 'debug' ? 'debug' : 'play';
  let welcomeActive = tutorialOnlyMode || appMode !== 'debug';
  document.body.classList.toggle('mode-tutorial-only', tutorialOnlyMode);
  if (tutorialOnlyMode) {
    const welcomeHeroSpan = btnWelcomeTutorial && btnWelcomeTutorial.querySelector('span');
    if (welcomeHeroSpan) welcomeHeroSpan.textContent = '开始新手试玩';
    const hudTutSpan = btnStartTutorial && btnStartTutorial.querySelector('span');
    if (hudTutSpan) hudTutSpan.textContent = '重玩引导';
  }
  [canvas, cardOnboardingCanvas].forEach((c) => {
    if (c) c.addEventListener('contextmenu', (e) => e.preventDefault());
  });

  const tutorial = {
    active: false,
    step: 0, // 1: Early Stop (Single Cat), 2: Click Reflex (Single Cat), 3: Single-Cat Mini Tabletop Battle!
    stepDone: false,
    retryTimer: null,
    starterCat: null,
  };

  // Plan C + B Interactive 3-Card Flip Onboarding State
  const cardDeck = {
    active: false,
    step: 1, // 1: Stamina Card | 2: Sleepy Orange Cat Card | 3: Dual-Card Linked Interactive Winding
    maxVisited: 1,
    hoverTarget: null, // 'stamina' | 'cat' | null
    // Step 1 Empty -> 100 Charge Intro Animation
    staminaChargeState: 'empty', // 'empty' | 'charging' | 'full'
    staminaIntroVal: 0,
    staminaChargeTimer: 0,
    staminaPeakBurstFired: false,
    catAdvancePending: false,
    catAwake: false,
    catWakeAnim: 0, // 0 = sleeping curled loaf -> 1 = standing alert cat
    catWakeTimer: 0,
    autoAdvanceTimer: null,
    // Smooth animated card transforms (Plan C spatial continuity)
    staminaCard: { x: 450, y: 214, scale: 1.04, rot: 0, alpha: 1, pulse: 0 },
    catCard: {
      x: 512,
      y: 222,
      scale: 0.88,
      rot: 0.085,
      alpha: 0.34,
      flipPhase: 0, // 0 = card back, 1 = face up
      pokeBounce: 0,
      pokeCount: 0,
      bubbleText: '',
      bubbleTimer: 0,
      bubbleMaxTimer: 0,
    },
    bridgeAlpha: 0,
    transferGearAngle: 0,
    // Step 3 Live Interactive Winding State (Plan B)
    winding: false,
    completed: false,
    resultKind: null, // 'early' | 'perfect' | 'snapped' | null
    holdSec: 0,
    progress: 0,
    stamina: 100,
    ghostStamina: 100,
    spentStamina: 0,
    vitality: 0,
    keyAngle: 0,
    tailPhase: 0,
    clickFlash: 0,
    ratchetAccum: 0,
    tier1Hit: false,
    tier2Hit: false,
    clickTriggered: false,
    clickElapsed: 0,
    hitstop: 0,
    shake: 0,
    orbSpawnAccum: 0,
    orbs: [],
    sparks: [],
    rings: [],
    floatCues: [],
    retryTimer: null,
    praisePending: false,
    praiseTimer: 0,
    breakout: null, // 4th-wall Card 3 -> Midnight Alley seamless breakout cutscene state!
  };

  // Preload Midnight Alley backdrop so the Card 3 breakout unfolds 1:1 into the real battle arena!
  const breakoutAlleyImg = typeof Image !== 'undefined' ? new Image() : null;
  if (breakoutAlleyImg) {
    breakoutAlleyImg.src = './assets/alley_backdrop.jpg';
  }

  // Feel parameters & M3 Clockwork Relic State
  let baseWindowMs = 300;
  let audioLatencyOffsetMs = 0; // Bluetooth compensation
  let cueMode = 'both'; // 'both' | 'audio' | 'visual'
  const ownedRelics = new Set(); // Run relics earned via post-battle 3-pick-1 (or sandbox test!)
  let roundWoundCount = 0; // Tracks first cat wound each round for Metronome Charm!
  let draftRerollsLeft = 1;
  let currentDraftChoices = [];
  let pendingDraftStageNum = 1;
  let isTrackBarExpanded = false;
  let staminaGhostTimer = null;
  let staminaAfterSpendTimer = null;
  let staminaChipTimer = null;

  // Live Spliced Stamina-Bar-to-Cat Siphon Stream state (Pixel hand temporarily disabled)
  const siphonParticles = [];
  const drainTipHistory = []; // recent viewport X positions of receding stamina tip for speed-blur trail
  let lastDrainRate = 0;
  let bridgeCanvasWasDrawn = false;

  function clearSiphonBridgeCanvas() {
    if (!siphonBridgeCanvas || !bridgeCanvasWasDrawn) return;
    const bCtx = siphonBridgeCanvas.getContext('2d');
    bCtx.setTransform(1, 0, 0, 1, 0, 0);
    bCtx.clearRect(0, 0, siphonBridgeCanvas.width, siphonBridgeCanvas.height);
    bridgeCanvasWasDrawn = false;
  }

  function clearSiphonVisuals() {
    siphonParticles.length = 0;
    drainTipHistory.length = 0;
    lastDrainRate = 0;
    hudBarEl.classList.remove('siphon-active', 'siphon-heavy');
    hudBarEl.style.setProperty('--drain-rate', '0');
    clearSiphonBridgeCanvas();
  }

  function hasRelic(id) {
    return ownedRelics.has(id);
  }
  function hasGaugeRelic() {
    return hasRelic('pressure_gauge');
  }
  function getCostExponent() {
    return hasRelic('lubricant') ? 1.65 : 2.0;
  }
  function getCarryoverConfig() {
    return hasRelic('mega_barrel') ? { rate: 0.6, max: 60 } : { rate: 0.3, max: 30 };
  }
  function computeCarryover(remStamina) {
    const cfg = getCarryoverConfig();
    return Math.min(cfg.max, Math.floor(Math.max(0, remStamina) * cfg.rate));
  }

  // Unified 16x16 Pixel-Art SVG Icon Helper + Cached Pixel Enemy Portrait Renderer (Step 3)
  function pxIcon(id, extraClass = '') {
    return `<svg class="px-ico${extraClass ? ' ' + extraClass : ''}" aria-hidden="true"><use href="#${id}"/></svg>`;
  }

  const enemyPortraitCache = {};
  function getEnemyPortraitDataUrl(typeKey) {
    if (enemyPortraitCache[typeKey]) return enemyPortraitCache[typeKey];
    const off = document.createElement('canvas');
    off.width = 32;
    off.height = 32;
    const octx = off.getContext('2d');
    octx.imageSmoothingEnabled = false;
    const info = enemiesLib.ENEMY_TYPES[typeKey] || enemiesLib.ENEMY_TYPES.mouse;
    const scale = info.isBoss ? 1.45 : info.isElite ? 1.62 : 1.78;
    enemiesLib.drawEnemy(
      octx,
      16,
      17,
      scale,
      { id: 1, enemyType: typeKey, tension: 100, stunBeats: 1, hitFlash: 0 },
      0
    );
    const url = off.toDataURL('image/png');
    enemyPortraitCache[typeKey] = url;
    return url;
  }

  let lastRenderedEnemyStage = -1;
  function renderEnemyPreview(stageNum) {
    if (!enemyPreviewPillEl || lastRenderedEnemyStage === stageNum) return;
    lastRenderedEnemyStage = stageNum;
    const st = enemiesLib.getStage(stageNum);
    const counts = {};
    st.enemies.forEach((e) => {
      counts[e.type] = (counts[e.type] || 0) + 1;
    });
    const roleLabelMap = { melee: '近战', heavy: '重装', ranged: '远程' };
    const chipsHtml = Object.entries(counts)
      .map(([typeKey, cnt]) => {
        const info = enemiesLib.ENEMY_TYPES[typeKey] || enemiesLib.ENEMY_TYPES.mouse;
        const url = getEnemyPortraitDataUrl(typeKey);
        const tierCls = info.isBoss ? ' is-boss' : info.isElite ? ' is-elite' : '';
        const roleTxt = info.isBoss ? 'Boss' : info.isElite ? '精英' : (roleLabelMap[info.attackKind] || '敌怪');
        const tip = `${info.name}（${roleTxt} · HP ${info.maxHp}${info.shieldStart ? ' + 护盾 ' + info.shieldStart : ''}）`;
        return `
          <span class="enemy-unit-chip" title="${tip}">
            <span class="enemy-avatar-box${tierCls}"><img src="${url}" alt="${info.name}" /></span>
            <span class="enemy-count-badge">×${cnt}</span>
          </span>`;
      })
      .join('');
    enemyPreviewPillEl.innerHTML = `
      <span class="enemy-preview-label">${pxIcon('px-enemy', 'px-ico-sm')}<span>第 <span class="px-num">${stageNum}</span> 关敌阵</span></span>
      <span class="enemy-unit-list">${chipsHtml}</span>
    `;
  }

  function renderRelicTray() {
    if (!relicTrayEl) return;
    relicTrayEl.classList.toggle('is-empty', ownedRelics.size === 0);
    relicTrayEl.innerHTML = `<span class="relic-tray-label">${pxIcon('px-gear', 'px-ico-sm')} 发条遗物：</span>`;
    if (ownedRelics.size === 0) {
      const empty = document.createElement('span');
      empty.className = 'relic-empty-hint';
      empty.textContent =
        appMode === 'debug'
          ? '暂无（过关后 3 选 1 获取，或于下方试玩遗物箱直接装卸）'
          : '暂无（击败敌人过关后可 3 选 1 抽取发条遗物）';
      relicTrayEl.appendChild(empty);
      return;
    }
    ownedRelics.forEach((id) => {
      const r = relicsLib.getById(id);
      if (!r) return;
      const meta = relicsLib.RARITY_META[r.rarity] || relicsLib.RARITY_META.common;
      const chip = document.createElement('div');
      chip.className = 'relic-chip';
      chip.dataset.relicId = r.id;
      chip.style.borderColor = meta.border;
      chip.style.background = `linear-gradient(180deg, ${meta.bgTop}, ${meta.bgBot})`;
      chip.innerHTML = `
        <span>${r.icon}</span>
        <span style="color:${meta.color};">${r.name}</span>
        <div class="relic-pop">
          <strong style="color:${meta.color};">${r.icon} ${r.name}（${meta.label}）</strong><br />
          <span style="color:#fde68a;font-weight:700;">${r.shortEffect}</span><br />
          <span style="color:#cbd5e1;">${r.detail}</span>
        </div>
      `;
      relicTrayEl.appendChild(chip);
    });
  }

  function triggerRelicPulse(relicId) {
    if (!relicTrayEl || !ownedRelics.has(relicId)) return;
    const chip = relicTrayEl.querySelector(`[data-relic-id="${relicId}"]`);
    if (chip) {
      chip.classList.remove('triggered');
      void chip.offsetWidth;
      chip.classList.add('triggered');
    }
    audio.playRelicTrigger();
  }

  function renderRelicSandbox() {
    if (!relicSandboxGridEl) return;
    relicSandboxGridEl.innerHTML = '';
    relicsLib.RELIC_POOL.forEach((r) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `relic-toggle-btn${ownedRelics.has(r.id) ? ' active' : ''}`;
      btn.title = `${r.shortEffect} — ${r.detail}`;
      btn.textContent = `${r.icon} ${r.name}`;
      btn.addEventListener('click', () => {
        if (ownedRelics.has(r.id)) {
          ownedRelics.delete(r.id);
          setTimingReadout(`已卸下遗物【${r.icon} ${r.name}】`, '#94a3b8');
        } else {
          ownedRelics.add(r.id);
          audio.playRelicPickup();
          setTimingReadout(`✨ 已装备遗物【${r.icon} ${r.name}】：${r.shortEffect}`, '#ffd166');
        }
        renderRelicTray();
        renderRelicSandbox();
        updateHud();
        if (ownedRelics.has(r.id)) triggerRelicPulse(r.id);
      });
      relicSandboxGridEl.appendChild(btn);
    });
  }

  function openRelicDraft(clearedStageNum) {
    pendingDraftStageNum = clearedStageNum;
    draftRerollsLeft = 1;
    const choices = relicsLib.rollDraftChoices([...ownedRelics], clearedStageNum, 3, []);
    if (choices.length === 0) {
      // All relics already collected -> advance directly!
      resetRound(true, false);
      return;
    }
    currentDraftChoices = choices;
    renderRelicDraftModal();
    relicDraftModalEl.classList.remove('hidden');
  }

  function renderRelicDraftModal() {
    relicDraftTitleEl.textContent = `🎁 第 ${pendingDraftStageNum} 关战利品 · 发条遗物三选一`;
    relicDraftSubEl.textContent = `挑 1 件遗物带入第 ${pendingDraftStageNum + 1} 关（悬停 ? 查看精确规则）`;
    btnRerollRelics.textContent = `🎲 换一批 (${draftRerollsLeft})`;
    btnRerollRelics.disabled = draftRerollsLeft <= 0;

    relicDraftGridEl.innerHTML = '';
    currentDraftChoices.forEach((r) => {
      const meta = relicsLib.RARITY_META[r.rarity] || relicsLib.RARITY_META.common;
      const card = document.createElement('div');
      card.className = 'relic-draft-card';
      card.style.borderColor = meta.border;
      card.style.background = `linear-gradient(180deg, ${meta.bgTop}, ${meta.bgBot})`;
      card.style.boxShadow = `0 0 22px ${meta.glow}`;

      card.innerHTML = `
        <div style="width:100%;display:flex;justify-content:space-between;align-items:center;">
          <span class="relic-rarity-pill" style="background:${meta.border};color:#100f1c;">${meta.label}</span>
          <span class="tip-wrap" onclick="event.stopPropagation()">
            <button type="button" class="tip-btn" style="width:22px;height:22px;font-size:12px;" aria-label="遗物说明">?</button>
            <span class="tip-pop" style="right:0;left:auto;text-align:left;"><strong>${r.icon} ${r.name}</strong><br />${r.detail}</span>
          </span>
        </div>
        <div class="relic-medallion" style="border-color:${meta.border};box-shadow:0 0 18px ${meta.glow}, inset 0 0 14px rgba(0,0,0,0.55);">${r.icon}</div>
        <div class="relic-draft-name" style="color:${meta.color};">${r.name}</div>
        <div class="relic-draft-effect">${r.shortEffect}</div>
        <button type="button" class="primary relic-pick-btn">✨ 收入囊中</button>
      `;

      const selectThis = () => {
        ownedRelics.add(r.id);
        audio.playRelicPickup();
        relicDraftModalEl.classList.add('hidden');
        renderRelicTray();
        renderRelicSandbox();
        resetRound(true, false);
        triggerRelicPulse(r.id);
        setTimingReadout(
          `✨ 获得遗物【${r.icon} ${r.name}】(${r.shortEffect})！已携 +${carryoverBonus} 结转气力进入第 ${roundNum} 关！`,
          '#ffd166'
        );
      };

      card.addEventListener('click', selectThis);
      relicDraftGridEl.appendChild(card);
    });
  }

  if (btnRerollRelics) {
    btnRerollRelics.addEventListener('click', () => {
      if (draftRerollsLeft <= 0) return;
      draftRerollsLeft--;
      const prevIds = currentDraftChoices.map((c) => c.id);
      currentDraftChoices = relicsLib.rollDraftChoices([...ownedRelics], pendingDraftStageNum, 3, prevIds);
      audio.playBattleMove();
      renderRelicDraftModal();
    });
  }

  if (btnClearRelics) {
    btnClearRelics.addEventListener('click', () => {
      ownedRelics.clear();
      renderRelicTray();
      renderRelicSandbox();
      updateHud();
      setTimingReadout('🧹 已清空全部试玩遗物，恢复纯原生无遗物手感。', '#94a3b8');
    });
  }

  // Screen juice & Hitstop (顿帧) + Grade Impact Popup
  let screenShake = 0;
  let beatPulse = 0;
  let lastBeatIndex = 0;
  let hitstopTimer = 0; // seconds remaining in freeze-frame
  let hitstopFlashColor = null;
  let pendingImpact = null; // fires the exact frame hitstop ends!
  let impactBanner = null; // big elastic grade stamp

  // Particles, Diegetic Tier Pulse Rings & Floating Texts
  const particles = [];
  const tierRings = [];
  const floatTexts = [];

  // Cats on stage
  let cats = [];
  let activeCat = null;

  function createCats() {
    const slotW = STAGE_W / CAT_PROFILES.length;
    cats = CAT_PROFILES.map((profile, i) => ({
      index: i,
      profile,
      x: slotW * (i + 0.5),
      y: 222,
      state: 'idle', // 'idle' | 'winding' | 'locked' | 'perfect' | 'snapped'
      progress: 0, // 0..1
      vitality: 0,
      wakeProgress: 0, // 0 = sleeping loaf (打盹) -> 1 = standing awake (0档+)
      wakeTarget: 0,
      bonusVitality: 0, // Free bonus vitality granted by Gear Bearing relic!
      isBerserk: false, // Flipped from Overwind by Berserk Ratchet relic!
      spentStamina: 0,
      keyAngle: 0,
      keyJitterAngle: 0,
      keyJitterX: 0,
      keyJitterY: 0,
      tailPhase: i * 1.3,
      clickFlash: 0,
      showVisualClick: true,
      session: null,
      resultLabel: '',
      resultColor: '#fff',
    }));
  }

  function resetRound(withCarryover, restartRun = false) {
    stopActiveWindingSilently();
    battle.leaveBattle();
    battleResultModalEl.classList.add('hidden');
    relicDraftModalEl.classList.add('hidden');
    pageMode = 'winding';
    roundWoundCount = 0;
    if (restartRun) {
      roundNum = 1;
      hearts = MAX_HEARTS;
      carryoverBonus = 0;
      lastResidualBonus = 0;
      ownedRelics.clear();
      renderRelicTray();
      renderRelicSandbox();
    } else if (withCarryover) {
      const baseCarry = computeCarryover(stamina);
      const resCarry = lastResidualBonus || 0;
      carryoverBonus = baseCarry + resCarry;
      lastResidualBonus = 0;
      roundNum = roundNum >= TOTAL_STAGES ? 1 : roundNum + 1;
    } else {
      carryoverBonus = 0;
      lastResidualBonus = 0;
    }
    maxStamina = BASE_STAMINA + carryoverBonus;
    stamina = maxStamina;
    viewMode = 'select';
    focusZoom = 0;
    impactBanner = null;
    hitstopTimer = 0;
    pendingImpact = null;
    createCats();
    syncBackButton();
    syncPageFlowUI();
    syncGhostToCurrent(true);
    updateHud();
    if (restartRun) {
      setTimingReadout('🐾 新一局开始！第 1 关已备好，先给猫猫扭发条，过关可抽取发条遗物三选一！', '#ffd166');
    } else if (withCarryover) {
      setTimingReadout(
        carryoverBonus > 0
          ? `进入第 ${roundNum} 关！上关省下的气力转化为 +${carryoverBonus} 额外蓄能气力，准备上弦！`
          : `进入第 ${roundNum} 关！本关基础气力 100，准备上弦！`,
        '#ffd166'
      );
    } else {
      setTimingReadout('先点击任意一只猫（或按 1~4 键）进入放大特写界面，扭完后点击下方「⚔️ 前往桌面布阵」！', '#a5b4fc');
    }
  }

  function syncBackButton() {
    if (pageMode === 'winding' && viewMode === 'focus' && !tutorial.active) {
      btnBackToSelect.classList.remove('hidden');
      btnBackToSelect.disabled = Boolean(activeCat);
    } else {
      btnBackToSelect.classList.add('hidden');
      btnBackToSelect.disabled = false;
    }
  }

  function syncEmergencyCrankButton() {
    if (!btnEmergencyCrank) return;
    const isFighting = pageMode === 'battle' && battle.phase === 'fighting';
    btnEmergencyCrank.classList.toggle('hidden', !isFighting);
    if (!isFighting) return;

    const avail = Math.round(stamina);
    const isSelect = battle.crankMode === 'select';
    const isWinding = battle.crankMode === 'winding';
    btnEmergencyCrank.classList.toggle('crank-active', isSelect || isWinding);

    if (isWinding) {
      btnEmergencyCrank.innerHTML = `${pxIcon('px-key')}<span>应急补弦中...</span>`;
      btnEmergencyCrank.disabled = true;
    } else if (isSelect) {
      btnEmergencyCrank.innerHTML = `<span>✕ 取消摇把</span>`;
      btnEmergencyCrank.disabled = false;
    } else if (battle.emergencyCrankLeft <= 0) {
      btnEmergencyCrank.innerHTML = `${pxIcon('px-key')}<span>应急摇把 (已用)</span>`;
      btnEmergencyCrank.disabled = true;
    } else if (avail < 8) {
      btnEmergencyCrank.innerHTML = `${pxIcon('px-key')}<span>应急摇把 (<span class="px-num">${avail}</span>&lt;8)</span>`;
      btnEmergencyCrank.disabled = true;
    } else {
      btnEmergencyCrank.innerHTML = `${pxIcon('px-key')}<span>应急摇把 (<span class="px-num">${avail}</span>气)</span>`;
      btnEmergencyCrank.disabled = !battle.canUseEmergencyCrank();
    }
  }

  function dismissWelcomeScreen() {
    if (!welcomeActive) return;
    welcomeActive = false;
    if (welcomeOverlayEl) welcomeOverlayEl.classList.add('hidden');
    syncPageFlowUI();
  }

  function returnToWelcomeScreen() {
    stopActiveWindingSilently();
    clearTutorialRetryTimer();
    clearCardDeckAutoAdvance();
    clearCardDeckRetryTimer();
    closeGuideModal();
    battle.leaveBattle();
    battleResultModalEl.classList.add('hidden');
    tutorial.active = false;
    tutorial.step = 0;
    tutorial.stepDone = false;
    tutorial.starterCat = null;
    hudBarEl.classList.remove('tut-spotlight');
    tutorialBarEl.classList.add('hidden');
    cardDeck.active = false;
    cardDeck.winding = false;
    cardDeck.breakout = null;
    if (cardTutorialOverlayEl) {
      cardTutorialOverlayEl.classList.add('hidden');
      cardTutorialOverlayEl.classList.remove('is-breakout');
    }
    pageMode = 'winding';
    viewMode = 'select';
    welcomeActive = true;
    if (welcomeOverlayEl) welcomeOverlayEl.classList.remove('hidden');
    syncPageFlowUI();
  }

  function syncSceneToggleButton() {
    if (!btnToggleScene || !battle) return;
    const sc = battle.getScene();
    btnToggleScene.innerHTML =
      sc === 'alley'
        ? `${pxIcon('px-moon')}<span>深夜巷道</span>`
        : sc === 'living_room'
        ? `${pxIcon('px-rug')}<span>客厅地毯</span>`
        : `${pxIcon('px-wood')}<span>复古木桌</span>`;
    btnToggleScene.classList.toggle('is-tabletop', sc === 'tabletop');
  }

  function syncPageFlowUI() {
    renderEnemyPreview(roundNum);

    // Keep text clutter minimal: hide secondary readout banner during Welcome, Card Onboarding or Interactive Tutorial!
    const overlayOpen = welcomeActive || cardDeck.active;
    document.body.classList.toggle('is-overlay-open', overlayOpen);
    timingReadoutEl.classList.toggle('hidden', overlayOpen || tutorial.active);
    if (relicTrayEl) relicTrayEl.classList.toggle('hidden', overlayOpen || tutorial.active);
    if (stageFlowBarEl) stageFlowBarEl.classList.toggle('hidden', overlayOpen || tutorial.active);

    if (overlayOpen) {
      enemyPreviewPillEl.classList.add('hidden');
      btnGoToBoard.classList.add('hidden');
      btnReturnToWinding.classList.add('hidden');
      if (btnToggleScene) btnToggleScene.classList.add('hidden');
      btnStartFight.classList.add('hidden');
      btnToggleSpeed.classList.add('hidden');
      if (btnEmergencyCrank) btnEmergencyCrank.classList.add('hidden');
      skillDockEl.classList.add('hidden');
      return;
    }

    if (pageMode === 'winding') {
      enemyPreviewPillEl.classList.toggle('hidden', tutorial.active);
      btnGoToBoard.classList.toggle('hidden', tutorial.active);
      btnReturnToWinding.classList.add('hidden');
      if (btnToggleScene) btnToggleScene.classList.add('hidden');
      btnStartFight.classList.add('hidden');
      btnToggleSpeed.classList.add('hidden');
      if (btnEmergencyCrank) btnEmergencyCrank.classList.add('hidden');
      skillDockEl.classList.add('hidden');
    } else {
      enemyPreviewPillEl.classList.add('hidden');
      btnGoToBoard.classList.add('hidden');
      const isPrep = battle.phase === 'prep';
      const isFighting = battle.phase === 'fighting';
      btnReturnToWinding.classList.toggle('hidden', !isPrep || tutorial.active);
      if (btnToggleScene) {
        btnToggleScene.classList.toggle('hidden', (!isPrep && !isFighting) || tutorial.active);
        syncSceneToggleButton();
      }
      btnStartFight.classList.toggle('hidden', !isPrep || tutorial.active);
      btnToggleSpeed.classList.toggle('hidden', (!isPrep && !isFighting) || tutorial.active);
      if (tutorial.active) {
        if (btnEmergencyCrank) btnEmergencyCrank.classList.add('hidden');
      } else {
        syncEmergencyCrankButton();
      }
      skillDockEl.classList.toggle('hidden', !isFighting);
    }
  }

  // --- M2 Battle Engine Instance & Skill Dock Wiring ---

  const SKILL_DETAIL_DESC = {
    assassin: {
      1: { title: '瞬移背刺', desc: '瞬移至目标旁打出 2.1× 爆发背刺。' },
      2: { title: '暴击流血', desc: '瞬移 2.6× 必暴背刺，并附加 3 回合流血！' },
      3: { title: '击杀连斩!', desc: '3.2× 处决斩杀，击杀后立刻再释放一次（可选敌继续连斩或手动取消）！' },
    },
    tank: {
      1: { title: '九宫盾嘲', desc: '获得 +115 厚盾并嘲讽 3×3 范围敌人。' },
      2: { title: '厚盾震伤', desc: '+195 护盾并震击 3×3 范围造成 1.35× 伤害。' },
      3: { title: '九宫全晕!', desc: '+260 巨盾 + 1.8× 震伤 + 3×3 全员无法行动 2 次！' },
    },
    mage: {
      1: { title: '2连链电', desc: '连锁雷电弹射 2 名敌人（1.75× 伤害）。' },
      2: { title: '4连推条', desc: '弹射 4 名敌人（2.1×）并把其意图条震退 45%！' },
      3: { title: '2×2 雷云!', desc: '召唤过载雷云连劈 2 次并震退敌人意图条！' },
    },
    bruiser: {
      1: { title: '狮吼震波', desc: '发出重低音狮吼震荡大范围敌人（2.1× 伤害）。' },
      2: { title: '震耳眩晕', desc: '狂暴狮吼 2.6× 重击并令敌人震晕无法行动 1 次！' },
      3: { title: '百兽狮王吼!', desc: '升级超大范围百兽狮王吼（3.1×）并震晕无法行动 2 次！' },
    },
  };

  // Persistent poker-hand card nodes keyed by catId so hover expansion, ready hop,
  // and SVG perimeter energy border transitions NEVER flicker or reset during combat!
  let skillDockCardMap = {};

  function renderSkillDock(playerUnits) {
    // Rebuild card shells only when roster changes (e.g. entering a new battle)
    const idsKey = playerUnits.map((u) => u.catId).join(',');
    if (skillDockEl.dataset.rosterKey !== idsKey) {
      skillDockEl.innerHTML = '';
      skillDockEl.dataset.rosterKey = idsKey;
      skillDockCardMap = {};

      playerUnits.forEach((u) => {
        const card = document.createElement('div');
        card.className = 'skill-card';
        card.innerHTML = `
          <svg class="skill-perimeter-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <rect class="skill-perimeter-track" x="2" y="2" width="96" height="96" rx="8" ry="8" pathLength="1" />
            <rect class="skill-perimeter-fill" x="2" y="2" width="96" height="96" rx="8" ry="8" pathLength="1"
                  stroke-dasharray="1" stroke-dashoffset="1" />
          </svg>
          <div class="skill-card-head">
            <span class="js-name"></span>
            <span class="js-status"></span>
          </div>
          <div class="skill-hp-track">
            <div class="skill-hp-fill js-hp"></div>
            <div class="skill-shield-fill js-shield" style="width:0%"></div>
          </div>
          <div class="skill-pips">
            <div class="skill-pip js-pip-1"></div>
            <div class="skill-pip js-pip-2"></div>
            <div class="skill-pip js-pip-3"></div>
          </div>
          <div class="skill-detail-drawer">
            <div style="display:flex;justify-content:space-between;color:#f8fafc;font-weight:700;margin-bottom:2px;">
              <span class="js-hp-text"></span>
              <span class="js-en-text" style="color:#ffd166;"></span>
            </div>
            <div class="js-sk-title" style="font-weight:700;"></div>
            <div class="js-sk-desc"></div>
          </div>
        `;
        card.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          battle.beginSkillAimByCatId(u.catId, 'click');
        });
        skillDockEl.appendChild(card);
        skillDockCardMap[u.catId] = {
          card,
          perimeter: card.querySelector('.skill-perimeter-fill'),
          nameEl: card.querySelector('.js-name'),
          statusEl: card.querySelector('.js-status'),
          hpFill: card.querySelector('.js-hp'),
          shFill: card.querySelector('.js-shield'),
          pips: [
            card.querySelector('.js-pip-1'),
            card.querySelector('.js-pip-2'),
            card.querySelector('.js-pip-3'),
          ],
          hpText: card.querySelector('.js-hp-text'),
          enText: card.querySelector('.js-en-text'),
          skTitle: card.querySelector('.js-sk-title'),
          skDesc: card.querySelector('.js-sk-desc'),
        };
      });
    }

    // Smooth in-place updates (preserves CSS hover expansion, hop animation & SVG border sweep!)
    playerUnits.forEach((u) => {
      const refs = skillDockCardMap[u.catId];
      if (!refs) return;
      const isReady = u.alive && u.skillTier >= 1 && u.energy >= u.maxEnergy;
      const isAiming = battle.aimingUnit === u;

      refs.card.classList.toggle('ready', isReady);
      refs.card.classList.toggle('aiming', isAiming);
      refs.card.classList.toggle('dead', !u.alive);

      const tierKey = Math.min(3, Math.max(1, u.skillTier));
      const detail =
        u.skillTier >= 1
          ? SKILL_DETAIL_DESC[u.skillKind]?.[tierKey] || { title: '发条技能', desc: '点击或拖向棋盘释放。' }
          : { title: '未解锁技能', desc: '上弦达 1 档（绿）即可解锁专属技能。' };

      const hpPct = Math.max(0, Math.min(100, Math.round((u.hp / u.maxHp) * 100)));
      const shPct = Math.max(0, Math.min(100, Math.round((u.shield / u.maxHp) * 100)));
      const energyRatio = u.skillTier >= 1 ? Math.max(0, Math.min(1, u.energy / u.maxEnergy)) : 0;
      const strokeCol = isReady ? '#ffd166' : u.isSnapped ? '#f59e0b' : u.tierInfo.color;

      refs.perimeter.setAttribute('stroke-dashoffset', (1 - energyRatio).toFixed(3));
      refs.perimeter.style.stroke = strokeCol;

      refs.nameEl.textContent = `${u.roleIcon} ${u.name}`;
      refs.nameEl.style.color = u.isSnapped ? '#f59e0b' : u.tierInfo.accent;

      if (!u.alive) {
        refs.statusEl.innerHTML = '<span style="font-size:11px;color:#64748b;">退场</span>';
      } else if (isAiming) {
        refs.statusEl.innerHTML =
          battle.isTutorialBattle && battle.tutTen && battle.tutTen.stage === 'drag_ult'
            ? '<span class="skill-ready-pill">💥 松手坐扁!</span>'
            : battle.aimIsChainRecast
            ? `<span class="skill-ready-pill">🔥 连斩×${battle.aimChainCount}</span>`
            : '<span class="skill-ready-pill">瞄准中</span>';
      } else if (isReady) {
        refs.statusEl.innerHTML =
          battle.isTutorialBattle && battle.tutTen && battle.tutTen.stage === 'drag_ult'
            ? '<span class="skill-ready-pill">🔥 拖向鼠群!</span>'
            : `<span class="skill-ready-pill">⚡${u.tension}%</span>`;
      } else {
        const lockStr = u.lockCharges > 0 ? `🔒${u.lockCharges} ` : '';
        refs.statusEl.innerHTML = `<span style="font-size:11px;color:#fde68a;">${lockStr}⚙️${u.tension}%</span>`;
      }

      refs.hpFill.style.width = `${hpPct}%`;
      refs.shFill.style.width = `${shPct}%`;

      refs.pips.forEach((p, idx) => p.classList.toggle('lit', u.energy >= idx + 1));

      refs.hpText.textContent = `HP ${u.hp}/${u.maxHp}${u.shield > 0 ? ` (+${u.shield}盾)` : ''}`;
      refs.enText.textContent = `⚙️${u.tension}%(底${u.floorTension}%) · 敏${u.agi}`;
      refs.skTitle.textContent = `${detail.title}（攻${u.atk}）`;
      refs.skTitle.style.color = u.isSnapped ? '#fbbf24' : u.tierInfo.accent;
      refs.skDesc.textContent = detail.desc;
    });
  }

  function showBattleResultModal(summary) {
    // Plan A Single-Cat Onboarding Graduation: keep smug paw-lick "就这？" alive on canvas while celebrating in tutorial bar!
    if (summary.isTutorial && tutorial.active) {
      tutorial.step = 4;
      tutorial.stepDone = true;
      if (tutorialOnlyMode) {
        const finaleActions = [
          { label: '↺ 从头再玩一遍', primary: true, onClick: () => openCardOnboarding() },
          { label: '⚔️ 再打一次十个', onClick: () => startTenMouseTutorialBattle(135) },
          { label: '🏠 返回封面', onClick: () => returnToWelcomeScreen() },
        ];
        if (playtestFeedbackUrl) {
          finaleActions.push({
            label: '📝 提点反馈',
            onClick: () => window.open(playtestFeedbackUrl, '_blank', 'noopener,noreferrer'),
          });
        }
        renderTutorialBar(
          '🎉 <strong>10 HIT!! 新手序章通关！</strong>完美上弦 × 走A吃齿轮 × 拖大招清场全部搞定！感谢试玩《发条猫猫》序章体验版，正式版敬请期待～',
          finaleActions
        );
        return;
      }
      renderTutorialBar(
        '💥 <strong>10 HIT!! 全部搞定！</strong>「就这？」——完美上弦 × 走A回弦 × 插队大招全已掌握，集结全部 <strong>4 只发条猫</strong> 开启第 1 关！',
        [
          { label: '🚀 集结 4 猫 · 开启第 1 关！', primary: true, onClick: () => exitTutorial(true) },
          { label: '↺ 再打一次十个', onClick: () => startTenMouseTutorialBattle(135) },
        ]
      );
      return;
    }

    const { won, stageNum, cats: catStats, residualStaminaBonus = 0 } = summary;
    lastResidualBonus = won ? residualStaminaBonus : 0;
    if (!won) {
      hearts = Math.max(0, hearts - 1);
    }
    const heartStr = '❤️'.repeat(hearts) + '🖤'.repeat(MAX_HEARTS - hearts);
    battleResultHeartsEl.textContent = heartStr;
    updateHud();

    const isRunCleared = won && stageNum >= TOTAL_STAGES;
    const isGameOver = !won && hearts <= 0;

    if (isRunCleared) {
      battleResultTitleEl.textContent = '👑 恭喜通关全 4 关！！';
      battleResultTitleEl.style.color = '#ffd166';
      battleResultSubEl.textContent = '你率领发条猫猫击败了黄金发条恶犬！';
    } else if (won) {
      const nextCarry = computeCarryover(stamina);
      const totalNext = nextCarry + residualStaminaBonus;
      battleResultTitleEl.textContent = `🏆 第 ${stageNum} 关胜利！`;
      battleResultTitleEl.style.color = '#4ade80';
      battleResultSubEl.textContent =
        residualStaminaBonus > 0
          ? `⚡ 剩余气力结转 +${nextCarry} ＋ ⚙️ 速通余弦返气 +${residualStaminaBonus} ＝ 下关 +${totalNext} 气力！先挑一件遗物吧！`
          : `⚡ 本关剩余 ${Math.round(stamina)} 气力 → 下关结转 +${nextCarry} 气力 · 先挑一件发条遗物强化卡组！`;
    } else if (isGameOver) {
      battleResultTitleEl.textContent = '😿 毛线球耗尽 · 本局结束';
      battleResultTitleEl.style.color = '#f87171';
      battleResultSubEl.textContent = '别灰心，重新调整气力分配与站位再来一局！';
    } else {
      battleResultTitleEl.textContent = `💥 第 ${stageNum} 关战败（-1 ❤️）`;
      battleResultTitleEl.style.color = '#f59e0b';
      battleResultSubEl.textContent = `还剩 ${hearts} 颗容错心，可重新调整站位或重新上弦再战！`;
    }

    // Visual-first rarity-colored damage bar chart + remaining tension badge!
    const sorted = [...catStats].sort((a, b) => b.damageDealt - a.damageDealt);
    const maxDmg = Math.max(1, sorted[0]?.damageDealt || 1);
    battleDmgListEl.innerHTML = '';
    sorted.forEach((cs) => {
      const barColor = cs.isSnapped ? '#d97706' : cs.tierInfo.color;
      const pct = Math.max(4, Math.round((cs.damageDealt / maxDmg) * 100));
      const tensionTag = cs.alive && cs.tension != null ? ` · ⚙️${cs.tension}%` : '';
      const row = document.createElement('div');
      row.className = 'dmg-row';
      row.innerHTML = `
        <span style="color:${cs.isSnapped ? '#f59e0b' : cs.tierInfo.accent};font-weight:700;white-space:nowrap;">${cs.roleIcon} ${cs.name}<small style="color:#94a3b8;font-weight:600;">${tensionTag}</small></span>
        <div class="dmg-track"><div class="dmg-fill" style="width:${pct}%;background:${barColor};"></div></div>
        <strong style="text-align:right;color:#f8fafc;">${cs.damageDealt}</strong>
      `;
      battleDmgListEl.appendChild(row);
    });

    battleResultActionsEl.innerHTML = '';
    const addBtn = (label, primary, onClick) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      if (primary) b.className = 'primary';
      b.addEventListener('click', () => {
        battleResultModalEl.classList.add('hidden');
        onClick();
      });
      battleResultActionsEl.appendChild(b);
    };

    if (isRunCleared || isGameOver) {
      addBtn('🔄 开启新一局（第 1 关）', true, () => resetRound(false, true));
    } else if (won) {
      addBtn(`🎁 抽取发条遗物（3 选 1）➡`, true, () => openRelicDraft(stageNum));
    } else {
      addBtn('⚔️ 保持活力 · 重调站位再打', true, () => {
        pageMode = 'battle';
        battle.enterPrep(roundNum, cats);
        syncPageFlowUI();
      });
      addBtn('↺ 返回第 1 页重新上弦', false, () => resetRound(false, false));
    }

    battleResultModalEl.classList.remove('hidden');
  }

  const battle = new BattleEngine({
    canvas,
    audio,
    sprites: window.WindingSprites,
    enemies: enemiesLib,
    getTierInfo,
    hasRelic,
    onRelicTrigger: triggerRelicPulse,
    getStamina: () => stamina,
    spendStamina: (cost) => {
      const actual = Math.max(0, Math.min(stamina, cost));
      stamina = Math.max(0, stamina - actual);
      updateHud();
      syncEmergencyCrankButton();
      return actual;
    },
    onBattleStateChanged: syncEmergencyCrankButton,
    onTutorialProgress: (stage) => {
      if (!tutorial.active) return;
      const replayBtn = { label: '↺ 重来一遍', onClick: () => startTenMouseTutorialBattle(135) };
      if (stage === 'intro') {
        tutorial.step = 1;
        tutorial.stepDone = false;
        renderTutorialBar(
          '🌙 <strong>深夜巷道</strong>：小偷老鼠就在眼前——等一下，后面怎么又跑出来 <strong>9 只</strong>？！',
          [replayBtn]
        );
      } else if (stage === 'mouse_flee') {
        tutorial.step = 1;
        tutorial.stepDone = false;
        renderTutorialBar(
          '💨 <strong>第 1 回合（敌方高敏先手）</strong>：前面老鼠敏捷更高，先跑一步躲开并震落一颗<strong>金齿轮 ⚙️</strong>！',
          [replayBtn]
        );
      } else if (stage === 'gear') {
        tutorial.step = 1;
        tutorial.stepDone = false;
        renderTutorialBar(
          '<strong>第 2 回合 · 追击吃齿轮</strong>：轮到橘猫！点击<strong>金齿轮 ⚙️</strong>追上去，把移动耗掉的活力立刻补满！',
          [replayBtn]
        );
      } else if (stage === 'chase_gear') {
        tutorial.step = 1;
        tutorial.stepDone = false;
        renderTutorialBar(
          '💦 <strong>移动会消耗活力 ▼</strong> → 踩过<strong>金齿轮 ⚙️</strong>瞬间活力回升 <strong>▲</strong>！',
          [replayBtn]
        );
      } else if (stage === 'attack') {
        tutorial.step = 2;
        tutorial.stepDone = false;
        renderTutorialBar(
          '<strong>第二步 · 一巴掌拍飞</strong>：同一回合双槽继续！点击面前的<strong>落单发条鼠</strong>！',
          [replayBtn]
        );
      } else if (stage === 'charge') {
        tutorial.step = 3;
        tutorial.stepDone = false;
        renderTutorialBar(
          '⚠️ <strong>后面 9 只老鼠集体冲锋了！</strong>橘猫大招已蓄满 3/3……',
          [replayBtn]
        );
      } else if (stage === 'drag_ult') {
        tutorial.step = 3;
        tutorial.stepDone = false;
        renderTutorialBar(
          '<strong>第三步 · 拖动大招清场</strong>：时间突然放慢！按住下方<strong>【橘猫大招】</strong>拖到鼠群上空，松手一屁股坐下去！',
          [replayBtn]
        );
      } else if (stage === 'slam_drop' || stage === 'finale') {
        tutorial.step = 4;
        tutorial.stepDone = false;
        renderTutorialBar(
          '💥 <strong>泰山压顶！！</strong>看橘猫一屁股把九只老鼠全部坐飞！',
          [replayBtn]
        );
      }
    },
    onSkillBarChanged: renderSkillDock,
    onPhaseChanged: () => syncPageFlowUI(),
    onBattleEnded: showBattleResultModal,
  });

  function enterFocusMode(cat) {
    if (!cat) return;
    selectedCatIdx = cat.index;
    viewMode = 'focus';
    focusZoom = 0;
    impactBanner = null;
    syncBackButton();
    syncDebugInspectorUI();

    if (cat.state === 'idle') {
      setTimingReadout(
        `已聚焦【${cat.profile.name}】（⚡ 扭满需 ${cat.profile.baseCost} 气）—— 按住画面任意处或长按空格键开始扭发条！`,
        '#fde68a'
      );
    } else {
      setTimingReadout(
        `【${cat.profile.name}】本回合已完成上弦（${cat.resultLabel}），点击左上角「返回选猫」或按 ESC 切换其他猫。`,
        '#cbd5e1'
      );
    }
  }

  function exitFocusMode() {
    if (activeCat || hitstopTimer > 0) return; // never interrupt an active wind or hitstop
    viewMode = 'select';
    impactBanner = null;
    syncBackButton();
    setTimingReadout('已返回选猫界面：点击下一只待上弦的猫（或按 1~4 键）进入特写界面。', '#a5b4fc');
  }

  // Returns screen anchor & scale for a cat depending on current mode (used by particles & renderer)
  function getCatRenderMetrics(cat) {
    const ks = cat.profile.keyScale || 1.0;
    if (viewMode === 'focus') {
      const cx = STAGE_W / 2 - 16;
      const cy = 212;
      const scale = 9.6 * (0.68 + 0.32 * focusZoom);
      return {
        x: cx,
        y: cy,
        scale,
        keyX: cx + (5.5 + 2.4 * ks) * scale,
        keyY: cy - 0.5 * scale,
      };
    }
    return {
      x: cat.x - 6,
      y: cat.y - 24,
      scale: 5,
      keyX: cat.x + 22 + 12 * ks,
      keyY: cat.y - 26,
    };
  }

  function stopActiveWindingSilently() {
    if (activeCat) {
      audio.endWinding();
      activeCat = null;
    }
    hudBarEl.classList.remove('is-winding');
    clearSiphonVisuals();
  }

  // Nonlinear diminishing-returns cost curve: Cost(p) = C_base * p^exp (2.0 default, 1.65 with 特级润滑油!)
  function getCostAtProgress(profile, p) {
    return profile.baseCost * Math.pow(Math.max(0, Math.min(1, p)), getCostExponent());
  }

  // Unified 6-state system: 打盹(0) / 0档苏醒(灰) / 1档活跃(绿) / 2档亢奋(史诗紫) / 3档狂热(破格绯红) + 拧过头滑牙(故障黄黑+灰烟)
  function getTierInfo(vitality) {
    if (vitality >= 110) {
      return { tier: 3, name: '3档·狂热', badge: '🔥 猫力全开', color: '#ff2e4c', accent: '#ffd166', badgeBg: '#ff2e4c', badgeText: '#fff3b0', rarity: 'mythic' };
    }
    if (vitality >= 75) {
      return { tier: 2, name: '2档·亢奋', badge: '⚡ 极度亢奋', color: '#c084fc', accent: '#e9d5ff', badgeBg: 'rgba(88, 28, 135, 0.92)', badgeText: '#f3e8ff', rarity: 'epic' };
    }
    if (vitality >= 35) {
      return { tier: 1, name: '1档·活跃', badge: '✨ 精神抖擞', color: '#4ade80', accent: '#bbf7d0', badgeBg: 'rgba(20, 83, 45, 0.90)', badgeText: '#dcfce7', rarity: 'uncommon' };
    }
    if (vitality > 0) {
      return { tier: 0, name: '0档·苏醒', badge: '🐾 伸个懒腰', color: '#94a3b8', accent: '#cbd5e1', badgeBg: 'rgba(51, 65, 85, 0.90)', badgeText: '#e2e8f0', rarity: 'common' };
    }
    return { tier: -1, name: '打盹', badge: '💤 呼呼大睡', color: '#64748b', accent: '#94a3b8', badgeBg: 'rgba(22, 21, 38, 0.90)', badgeText: '#94a3b8', rarity: 'none' };
  }

  function spawnParticles(x, y, count, colors, speedMin, speedMax, size, gravity) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = speedMin + Math.random() * (speedMax - speedMin);
      particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - (gravity > 0 ? 1.5 : 0),
        life: 1,
        decay: 0.018 + Math.random() * 0.022,
        size: size + Math.random() * 2.5,
        color: colors[Math.floor(Math.random() * colors.length)],
        gravity,
      });
    }
  }

  function spawnFloatText(x, y, text, color, size = 16) {
    floatTexts.push({ x, y, text, color, size, life: 1, vy: -0.9 });
  }

  // Diegetic Monster-Hunter-style pulse ring when crossing Tier 1 (35) or Tier 2 (75)!
  function spawnTierRing(x, y, color, isDouble) {
    tierRings.push({ x, y, radius: 24, maxRadius: isDouble ? 175 : 135, color, life: 1, lineWidth: isDouble ? 6 : 4 });
    if (isDouble) {
      tierRings.push({ x, y, radius: 10, maxRadius: 125, color: '#ffffff', life: 1, lineWidth: 3 });
    }
  }

  /**
   * Queue a punchy Hitstop (顿帧) followed immediately by particles, shake,
   * and an oversized arcade grade stamp banner!
   */
  function triggerHitstopImpact(cfg) {
    hitstopTimer = cfg.hitstopSec;
    hitstopFlashColor = cfg.flashColor;
    pendingImpact = cfg;
    // Clear previous banner immediately during the freeze so the new one pops cleanly
    impactBanner = null;
  }

  function flushPendingImpact() {
    if (!pendingImpact) return;
    const cfg = pendingImpact;
    pendingImpact = null;
    hitstopFlashColor = null;

    screenShake = cfg.shake || 0;
    if (cfg.particles) {
      spawnParticles(
        cfg.particles.x,
        cfg.particles.y,
        cfg.particles.count,
        cfg.particles.colors,
        cfg.particles.speedMin,
        cfg.particles.speedMax,
        cfg.particles.size,
        cfg.particles.gravity
      );
    }

    impactBanner = {
      title: cfg.title,
      subtitle: cfg.subtitle,
      color: cfg.color,
      accent: cfg.accent || '#ffffff',
      age: 0,
      duration: cfg.duration || 1.35,
    };
  }

  function setTimingReadout(text, color = '#e2e8f0') {
    // Strip leading OS emoji glyphs in the floating stage toast so it stays crisp with our pixel diamond bullet
    const cleanText = String(text || '').replace(/^[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F\u200D]+\s*/u, '');
    timingReadoutEl.textContent = cleanText;
    timingReadoutEl.style.color = color;
  }

  // --- Winding Lifecycle ---

  function startWinding(cat) {
    if (!cat || cat.state !== 'idle') return;
    if (viewMode !== 'focus') return;
    if (activeCat) return;
    if (stamina <= 0.5) {
      const m = getCatRenderMetrics(cat);
      audio.playStaminaEmpty();
      spawnFloatText(m.x, m.y - 90, '气力已耗尽!', '#ff6b6b', 18);
      setTimingReadout('本回合气力已用完！可返回选猫后点击「下一回合」或「重置本回合」继续试玩。', '#ff6b6b');
      return;
    }

    // Ensure BGM starts on first interaction
    if (!audio.isPlaying) {
      audio.start();
      updateAudioButton();
    }

    selectedCatIdx = cat.index;
    activeCat = cat;
    cat.state = 'winding';
    cat.wakeTarget = 1;
    cat.progress = 0;
    cat.spentStamina = 0;
    cat.clickFlash = 0;
    cat.showVisualClick = cueMode !== 'audio';
    // Lock ghost bar at pre-wind stamina so the entire spent chunk glows cleanly after release!
    syncGhostToCurrent(true);
    clearSiphonVisuals();
    hudBarEl.classList.add('is-winding');
    syncBackButton();
    updateHud(); // Immediately mask x/100 digits while letting the bar visually drain in real time!

    const session = audio.beginWinding(cat.profile);
    // In tutorial Step 2, widen reaction window by +100ms; Felt Pad relic adds +80ms!
    const tutWindowBonus = tutorial.active && tutorial.step === 2 ? 100 : 0;
    const feltPadBonus = !tutorial.active && hasRelic('felt_pad') ? 80 : 0;
    const hasMetronomeCue =
      (tutorial.active && tutorial.step === 2) || (!tutorial.active && hasRelic('metronome_charm') && roundWoundCount === 0);
    if (!tutorial.active && hasRelic('metronome_charm') && roundWoundCount === 0) triggerRelicPulse('metronome_charm');
    if (hasRelic('lubricant') && !tutorial.active) triggerRelicPulse('lubricant');
    cat.session = {
      ...session,
      staminaAtStart: stamina,
      clickHeard: false,
      tier1Triggered: false,
      tier2Triggered: false,
      hasMetronomeCue,
      windowMs: Math.round(baseWindowMs * cat.profile.windowScale) + tutWindowBonus + feltPadBonus,
    };

    audio.onClickScheduled = (exactClickTime) => {
      if (activeCat && activeCat.session) {
        activeCat.session.clickAudioTime = exactClickTime;
      }
    };

    setTimingReadout(
      `正在为【${cat.profile.name}】上弦（${cat.profile.springName}）... 随时可松手省气力，或等“咔嚓”瞬间急停！`,
      '#fde68a'
    );
  }

  function releaseWinding() {
    if (!activeCat || activeCat.state !== 'winding') return;
    const cat = activeCat;
    const s = cat.session;
    const nowAudio = audio.getCurrentTime();
    const clickTime = s.clickAudioTime;
    const deltaMs = (nowAudio - clickTime) * 1000 - audioLatencyOffsetMs;

    audio.endWinding();
    activeCat = null;
    hudBarEl.classList.remove('is-winding');
    clearSiphonVisuals();
    syncBackButton();
    const m = getCatRenderMetrics(cat);

    // Case 1: Released BEFORE click (Safe Early Lock)
    if (deltaMs < -25) {
      const vit = Math.max(5, Math.round(cat.progress * 100)) + (cat.bonusVitality || 0);
      cat.state = 'locked';
      cat.vitality = vit;
      roundWoundCount++;
      cat.keyJitterAngle = 0;
      cat.keyJitterX = 0;
      cat.keyJitterY = 0;
      const tier = getTierInfo(vit);
      cat.resultLabel = `见好就收 · ${vit} 活力`;
      cat.resultColor = tier.color;

      const gradeTitle =
        vit >= 75 ? '⚡ 极度亢奋!' : vit >= 35 ? '✨ 精神抖擞!' : '🐾 伸个懒腰';

      audio.playSafeLock();
      triggerHitstopImpact({
        hitstopSec: 0.068,
        flashColor: 'rgba(128, 237, 153, 0.14)',
        shake: 3.5,
        title: gradeTitle,
        subtitle: `${cat.profile.name} · 活力 ${vit}（${tier.name}）`,
        color: tier.color,
        accent: '#ffffff',
        duration: 1.15,
        particles: {
          x: m.x,
          y: m.y,
          count: 18,
          colors: [tier.color, '#ffffff', '#c7f9cc'],
          speedMin: 2.0,
          speedMax: 4.8,
          size: 5,
          gravity: 0.06,
        },
      });
      setTimingReadout(
        `【${cat.profile.name}】主动提前停手！消耗 ${cat.spentStamina.toFixed(1)} 气力 → 获得 ${vit} 活力（${tier.name}）· 点击「返回选猫」继续`,
        '#80ed99'
      );
      updateHud();
      playStaminaSpendFeedback(cat.spentStamina, s.staminaAtStart, cat.profile, cat.progress);
      handleTutorialOutcome('early', vit, cat);
      return;
    }

    // Case 2: Released INSIDE reaction window after CLICK (灵光一线!)
    if (deltaMs <= s.windowMs) {
      const vit = 100 + cat.profile.perfectBonus + (cat.bonusVitality || 0);
      cat.state = 'perfect';
      cat.progress = 1;
      cat.vitality = vit;
      roundWoundCount++;
      cat.keyJitterAngle = 0;
      cat.keyJitterX = 0;
      cat.keyJitterY = 0;
      const clampedDelta = Math.max(0, Math.round(deltaMs));
      const isUltra = clampedDelta <= 165;
      const praise = isUltra ? '🔥 极致猫力全开!!' : '🔥 猫力全开!';
      cat.resultLabel = `${praise} ${vit}`;
      cat.resultColor = '#ff4d6d';

      // Gear Bearing Relic: pass +15 free vitality to left & right neighbor cats!
      let gearNote = '';
      if (!tutorial.active && hasRelic('gear_bearing')) {
        const neighbors = [cats[cat.index - 1], cats[cat.index + 1]].filter(Boolean);
        neighbors.forEach((nb) => {
          if (nb.state === 'idle') {
            nb.bonusVitality = (nb.bonusVitality || 0) + 15;
            nb.vitality = nb.bonusVitality;
          } else {
            nb.vitality += 15;
          }
        });
        if (neighbors.length > 0) {
          triggerRelicPulse('gear_bearing');
          gearNote = ` ｜ ⚙️ 齿轮联动：邻猫 +15 活力!`;
          spawnFloatText(m.x, m.y - 110, '⚙️ 邻猫 +15 活力!', '#c084fc', 18);
        }
      }

      if (!tutorial.active && hasRelic('felt_pad')) {
        triggerRelicPulse('felt_pad');
      }

      audio.playPerfectStop();
      const cid = cat.profile.id;
      audio.playCatTierFx(cid, 3);
      const perfectFlashMap = {
        sphynx: 'rgba(114, 239, 221, 0.28)',
        shadow: 'rgba(168, 85, 247, 0.28)',
        orange: 'rgba(255, 209, 102, 0.30)',
        maine:  'rgba(255, 69, 0, 0.32)',
      };
      const perfectColorMap = {
        sphynx: ['#72efdd', '#c084fc', '#ff2e4c', '#ffd166', '#ffffff'],
        shadow: ['#ff2e4c', '#a855f7', '#ffd166', '#1e1b4b', '#ffffff'],
        orange: ['#ffd166', '#7dd3fc', '#ff2e4c', '#fff3b0', '#ffffff'],
        maine:  ['#ff2e4c', '#f97316', '#ffd166', '#fff3b0', '#78350f'],
      };
      triggerHitstopImpact({
        hitstopSec: 0.135,
        flashColor: perfectFlashMap[cid] || 'rgba(255, 62, 92, 0.26)',
        shake: cid === 'maine' ? 14 : 10,
        title: praise,
        subtitle: `${cat.profile.name} · 活力 ${vit}（3档·狂热 破格！） · 反应 +${clampedDelta}ms${gearNote}`,
        color: '#ff2e4c',
        accent: isUltra ? '#ffd166' : '#ffe5ec',
        duration: 1.55,
        particles: {
          x: m.x,
          y: m.y - 6,
          count: 60,
          colors: perfectColorMap[cid] || ['#ff2e4c', '#ff6b6b', '#ffd166', '#ff9f1c', '#ffffff'],
          speedMin: 3.0,
          speedMax: 8.8,
          size: cid === 'maine' ? 7 : 6,
          gravity: cid === 'maine' ? 0.16 : 0.11,
        },
      });
      setTimingReadout(
        `${praise} 反应耗时 +${clampedDelta}ms（窗口 ${s.windowMs}ms）！消耗 ${cat.spentStamina.toFixed(1)} 气力 → 爆发 ${vit} 狂热活力！`,
        '#ffd166'
      );
      updateHud();
      playStaminaSpendFeedback(cat.spentStamina, s.staminaAtStart, cat.profile, 1.0);
      handleTutorialOutcome('perfect', vit, cat);
      return;
    }

    // Case 3: Too slow -> Overwind Snap!
    triggerOverwind(cat, Math.round(deltaMs));
  }

  function triggerOverwind(cat, lateMs) {
    audio.endWinding();
    if (activeCat === cat) activeCat = null;
    hudBarEl.classList.remove('is-winding');
    clearSiphonVisuals();
    syncBackButton();
    const m = getCatRenderMetrics(cat);
    const st = getSnappedTheme();
    roundWoundCount++;

    // Berserk Ratchet Legendary Relic: Overwinding flips into 120 Vitality BERSERK (+35% Agility, 8% HP burn/turn)!
    if (!tutorial.active && hasRelic('berserk_ratchet')) {
      const vit = 120 + (cat.bonusVitality || 0);
      cat.state = 'perfect';
      cat.isBerserk = true;
      cat.vitality = vit;
      cat.progress = 1;
      cat.keyJitterAngle = 0;
      cat.keyJitterX = 0;
      cat.keyJitterY = 0;
      cat.resultLabel = `🔥 暴走过载! ${vit}`;
      cat.resultColor = '#ff4d6d';

      audio.playPerfectStop();
      triggerRelicPulse('berserk_ratchet');
      triggerHitstopImpact({
        hitstopSec: 0.14,
        flashColor: 'rgba(255, 69, 0, 0.30)',
        shake: 14,
        title: '🔥 暴走棘轮发动!!',
        subtitle: `${cat.profile.name} · 滑牙反转 → 120 狂暴活力（战中敏捷 +35%，每动自损 8% 血）`,
        color: '#ff2e4c',
        accent: '#ffd166',
        duration: 1.55,
        particles: {
          x: m.x,
          y: m.y - 6,
          count: 58,
          colors: ['#ff2e4c', '#fb923c', '#ffd166', '#ffffff'],
          speedMin: 3.2,
          speedMax: 9.0,
          size: 6,
          gravity: 0.1,
        },
      });
      setTimingReadout(
        `🔥【暴走棘轮】发动！【${cat.profile.name}】拧过头反转为 120 暴走狂热（+35% 敏捷，每次行动自损 8% HP）！`,
        '#ffd166'
      );
      updateHud();
      playStaminaSpendFeedback(cat.spentStamina, cat.session ? cat.session.staminaAtStart : stamina + cat.spentStamina, cat.profile, 1.0);
      return;
    }

    const reachedProgressBeforeSnap = Math.max(cat.progress, 1.0);
    const vit = 45; // Spring snaps back heavily!
    cat.state = 'snapped';
    cat.vitality = vit;
    cat.progress = 0.45;
    cat.keyJitterAngle = 0;
    cat.keyJitterX = 0;
    cat.keyJitterY = 0;
    cat.resultLabel = `拧过头滑牙! 跌至 ${vit}`;
    cat.resultColor = st.textColor;

    audio.playOverwindSnap();
    triggerHitstopImpact({
      hitstopSec: 0.12,
      flashColor: st.flashColor,
      shake: 13,
      title: '⚠️ 过载故障!',
      subtitle: `${cat.profile.name} · 发条滑牙跌至 45（超出窗口 +${lateMs}ms）`,
      color: st.bannerColor,
      accent: st.bannerAccent,
      duration: 1.45,
      particles: {
        x: m.keyX,
        y: m.keyY,
        count: 30,
        colors: st.particles,
        speedMin: 2.0,
        speedMax: 5.8,
        size: 7,
        gravity: -0.06,
      },
    });
    setTimingReadout(
      `💥【${cat.profile.name}】没停住（超出窗口 +${lateMs}ms）！发条崩弹滑牙，活力暴跌至 45，${cat.spentStamina.toFixed(1)} 气力打水漂！`,
      st.textColor
    );
    updateHud();
    playStaminaSpendFeedback(cat.spentStamina, cat.session ? cat.session.staminaAtStart : stamina + cat.spentStamina, cat.profile, reachedProgressBeforeSnap);
    handleTutorialOutcome('snapped', vit, cat);
  }

  function triggerStaminaDepleted(cat) {
    audio.endWinding();
    if (activeCat === cat) activeCat = null;
    hudBarEl.classList.remove('is-winding');
    clearSiphonVisuals();
    syncBackButton();
    const m = getCatRenderMetrics(cat);
    const prevStamina = cat.session ? cat.session.staminaAtStart : cat.spentStamina;

    const vit = Math.max(5, Math.round(cat.progress * 100)) + (cat.bonusVitality || 0);
    const tier = getTierInfo(vit);
    cat.state = 'locked';
    cat.vitality = vit;
    roundWoundCount++;
    cat.keyJitterAngle = 0;
    cat.keyJitterX = 0;
    cat.keyJitterY = 0;
    cat.resultLabel = `气力耗尽 · ${vit} 活力`;
    cat.resultColor = '#f4a261';

    audio.playStaminaEmpty();
    triggerHitstopImpact({
      hitstopSec: 0.08,
      flashColor: 'rgba(244, 162, 97, 0.18)',
      shake: 4.5,
      title: '💨 气力见底锁止',
      subtitle: `${cat.profile.name} · 活力 ${vit}（${tier.name}）`,
      color: '#f4a261',
      accent: '#fff1d6',
      duration: 1.25,
      particles: {
        x: m.x,
        y: m.y,
        count: 16,
        colors: ['#f4a261', '#e9c46a', '#ffffff'],
        speedMin: 1.4,
        speedMax: 3.6,
        size: 5,
        gravity: 0.04,
      },
    });
    setTimingReadout(
      `【${cat.profile.name}】上弦途中气力耗尽，自动锁定当前 ${vit} 活力（${tier.name}）`,
      '#f4a261'
    );
    updateHud();
    playStaminaSpendFeedback(cat.spentStamina, prevStamina, cat.profile, cat.progress);
  }

  // --- Beat Sync Callback ---
  audio.onBeatCallbacks.push((beatInBar) => {
    beatPulse = 1;
    lastBeatIndex = beatInBar;
    beatDots.forEach((dot, idx) => {
      dot.classList.toggle('active', idx === beatInBar);
    });
  });

  // --- Input Handling (Mouse + Touch + Spacebar) ---

  function getCatAtCanvasPos(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = STAGE_W / rect.width;
    const scaleY = STAGE_H / rect.height;
    const x = (clientX - rect.left) * scaleX;
    const y = (clientY - rect.top) * scaleY;

    // Match the 4 pedestal cards cleanly
    const cardW = 198;
    const cardH = 310;
    const cardY = 48;
    for (let i = 0; i < cats.length; i++) {
      const cat = cats[i];
      const cardX = cat.x - cardW / 2;
      if (x >= cardX && x <= cardX + cardW && y >= cardY && y <= cardY + cardH) {
        return cat;
      }
    }
    return null;
  }

  canvas.addEventListener('contextmenu', (e) => {
    if (welcomeActive) return;
    if (pageMode === 'battle') {
      if (battle.crankMode === 'select') {
        e.preventDefault();
        battle.toggleEmergencyCrank();
      } else if (battle.bulletTimeActive) {
        e.preventDefault();
        battle.cancelSkillAim(false);
      } else if (battle.activePlayerTurnUnit) {
        e.preventDefault();
        battle.cancelPlayerTurnAction();
      }
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (welcomeActive) return;
    if (pageMode === 'battle') {
      battle.handlePointerMove(e);
      return;
    }
    if (viewMode !== 'select') {
      hoveredCatIdx = -1;
      return;
    }
    const cat = getCatAtCanvasPos(e.clientX, e.clientY);
    hoveredCatIdx = cat ? cat.index : -1;
  });

  window.addEventListener('pointermove', (e) => {
    if (pageMode === 'battle' && (battle.aimingUnit || battle.draggingUnit)) {
      battle.handlePointerMove(e);
    }
  });

  canvas.addEventListener('pointerleave', () => {
    hoveredCatIdx = -1;
  });

  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (welcomeActive) return;
    if (pageMode === 'battle') {
      battle.handlePointerDown(e);
      return;
    }
    if (hitstopTimer > 0) return;

    if (viewMode === 'select') {
      // Step 1: Clicking a cat ONLY zooms into Focus Mode (never mis-triggers winding!)
      const cat = getCatAtCanvasPos(e.clientX, e.clientY);
      if (cat) {
        if (!audio.isPlaying) {
          audio.start();
          updateAudioButton();
        }
        enterFocusMode(cat);
      }
      return;
    }

    // Step 2: Inside Focus Mode, pressing anywhere on the stage winds the focused cat!
    const focused = cats[selectedCatIdx];
    if (focused && focused.state === 'idle') {
      startWinding(focused);
    } else if (focused && !impactBanner) {
      // Already finished & banner faded -> gentle hint
      setTimingReadout(
        `【${focused.profile.name}】本回合已锁定（一锤定音制不可补扭），请点击左上角「返回选猫」或按 ESC 切换其他猫。`,
        '#cbd5e1'
      );
    }
  });

  btnBackToSelect.addEventListener('click', (e) => {
    e.stopPropagation();
    exitFocusMode();
  });

  window.addEventListener('pointerup', (e) => {
    if (welcomeActive) return;
    if (pageMode === 'battle') {
      battle.handlePointerUp(e);
      return;
    }
    if (activeCat) releaseWinding();
  });

  window.addEventListener('pointercancel', () => {
    if (welcomeActive) return;
    if (pageMode === 'battle') {
      if (battle.crankMode === 'winding') {
        battle.releaseEmergencyCrank();
      } else {
        battle.cancelSkillAim(false);
      }
      return;
    }
    if (activeCat) releaseWinding();
  });

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (!battleResultModalEl.classList.contains('hidden')) return;
    if (relicDraftModalEl && !relicDraftModalEl.classList.contains('hidden')) return;
    if (!zoomModalEl.classList.contains('hidden')) {
      if (e.code === 'Escape') {
        e.preventDefault();
        closeZoomModal();
      }
      return;
    }
    if (!guideModalEl.classList.contains('hidden')) {
      if (e.code === 'Escape') {
        e.preventDefault();
        closeGuideModal();
      }
      return;
    }
    if (cardDeck.active) {
      if (cardDeck.breakout && cardDeck.breakout.active) {
        if (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape') {
          e.preventDefault();
          if (cardDeck.breakout.timer >= 0.45) {
            finishCardBreakoutCutscene();
          }
        }
        return;
      }
      if (e.code === 'Escape') {
        e.preventDefault();
        if (!tutorialOnlyMode) {
          closeCardOnboarding('play');
        }
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        if (cardDeck.step > 1) setCardOnboardingStep(cardDeck.step - 1);
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        if (cardDeck.step < 3) setCardOnboardingStep(cardDeck.step + 1);
      } else if (e.code === 'Space') {
        e.preventDefault();
        if (cardDeck.step === 3) {
          if (cardDeck.completed) {
            praiseCardDeckCat();
          } else {
            startCardDeckWinding();
          }
        } else if (cardDeck.step === 2) {
          pokeCardDeckCat();
        } else {
          pulseCardDeckStamina();
        }
      } else if (e.code === 'Enter') {
        e.preventDefault();
        if (cardDeck.step < 3) {
          setCardOnboardingStep(cardDeck.step + 1);
        } else if (cardDeck.completed) {
          praiseCardDeckCat();
        }
      }
      return;
    }
    if (welcomeActive) {
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        dismissWelcomeScreen();
        openCardOnboarding();
      }
      return;
    }
    if (pageMode === 'battle') {
      if (e.code === 'Escape') {
        if (battle.isAlleyCutsceneActive()) {
          e.preventDefault();
          battle.skipAlleyCutscene();
        } else if (battle.crankMode === 'select') {
          e.preventDefault();
          battle.toggleEmergencyCrank();
        } else if (battle.bulletTimeActive) {
          e.preventDefault();
          battle.cancelSkillAim(false);
        } else if (battle.activePlayerTurnUnit && battle.playerTurnAction) {
          e.preventDefault();
          battle.cancelPlayerTurnAction();
        }
      } else if (e.code === 'Space') {
        if (battle.isAlleyCutsceneActive()) {
          e.preventDefault();
          battle.skipAlleyCutscene();
        } else if (
          battle.phase === 'fighting' &&
          battle.activePlayerTurnUnit &&
          !battle.pendingAutoAttack &&
          !battle.activeSkySlam &&
          !battle.bulletTimeActive &&
          battle.crankMode === 'idle'
        ) {
          e.preventDefault();
          battle.skipActivePlayerTurn();
        }
      }
      return;
    }
    if (e.code === 'Escape') {
      if (tutorial.active) {
        e.preventDefault();
        if (!tutorialOnlyMode) {
          exitTutorial(false);
        }
      } else if (viewMode === 'focus') {
        e.preventDefault();
        exitFocusMode();
      }
    } else if (e.code === 'Space') {
      e.preventDefault();
      if (viewMode === 'focus') {
        const focused = cats[selectedCatIdx];
        if (focused && focused.state === 'idle') {
          startWinding(focused);
        } else if (!tutorial.active && focused && !activeCat && hitstopTimer <= 0 && !impactBanner) {
          // Convenient keyboard loop: Space after finishing returns to cat selection
          exitFocusMode();
        }
      } else if (!tutorial.active) {
        // In select mode, Space zooms into currently selected (or first idle) cat
        let target = cats[selectedCatIdx];
        if (!target || target.state !== 'idle') {
          target = cats.find((c) => c.state === 'idle') || cats[0];
        }
        if (target) enterFocusMode(target);
      }
    } else if (e.key >= '1' && e.key <= '4') {
      if (!tutorial.active && !activeCat && hitstopTimer <= 0) {
        const idx = parseInt(e.key, 10) - 1;
        if (cats[idx]) enterFocusMode(cats[idx]);
      }
    } else if (e.code === 'KeyR') {
      if (!tutorial.active) resetRound(false);
    }
  });

  window.addEventListener('keyup', (e) => {
    if (e.code === 'Space' && cardDeck.active && cardDeck.winding) {
      e.preventDefault();
      releaseCardDeckWinding();
      return;
    }
    if (e.code === 'Space' && activeCat) {
      e.preventDefault();
      releaseWinding();
    }
  });

  // --- Controls ---

  function updateAudioButton() {
    if (!audio.isPlaying) {
      btnAudioToggle.innerHTML = `${pxIcon('px-play')}<span>音乐</span>`;
      btnAudioToggle.title = '点击启动 BGM';
    } else if (audio.isMuted) {
      btnAudioToggle.innerHTML = `${pxIcon('px-sound-off')}<span>静音</span>`;
      btnAudioToggle.title = '已静音（点击开启声音）';
    } else {
      btnAudioToggle.innerHTML = `${pxIcon('px-sound-on')}<span>音乐</span>`;
      btnAudioToggle.title = 'BGM 播放中（点击静音）';
    }
  }

  // --- BGM Expandable Scheme Tree (方案展开树 — collapsed drawer by default) ---
  let trackButtonsByIndex = new Map();
  let schemeNodeRefs = new Map();
  const expandedSchemes = new Set();

  function syncExpandAllButton() {
    if (!btnExpandAllSchemes) return;
    btnExpandAllSchemes.classList.toggle('hidden', !isTrackBarExpanded);
    const allOpen = audio.schemeGroups.every((g) => expandedSchemes.has(g.id));
    btnExpandAllSchemes.textContent = allOpen ? '收起全部' : '展开全部';
  }

  function syncSchemeNodeVisuals() {
    const activeSchemeId = audio.currentTrack ? audio.currentTrack.schemeId : null;
    schemeNodeRefs.forEach((ref, schemeId) => {
      const isOpen = expandedSchemes.has(schemeId);
      const isActiveScheme = schemeId === activeSchemeId;
      ref.node.classList.toggle('open', isOpen);
      ref.node.classList.toggle('has-active', isActiveScheme);
      ref.arrow.textContent = isOpen ? '▾' : '▸';
      ref.childrenWrap.classList.toggle('hidden', !isOpen);
      ref.playingPill.classList.toggle('hidden', !isActiveScheme);
    });
    trackButtonsByIndex.forEach((btn, idx) => {
      btn.classList.toggle('active', idx === audio.currentTrackIndex);
    });
    syncExpandAllButton();
  }

  function syncTrackDrawer() {
    trackBarEl.classList.toggle('hidden', !isTrackBarExpanded);
    btnToggleTracks.textContent = isTrackBarExpanded
      ? '▴ 收起曲库'
      : `▾ 展开曲库 (${audio.schemeGroups.length}套方案)`;
    syncExpandAllButton();
  }

  function updateCurrentTrackChip() {
    const tr = audio.currentTrack;
    if (currentTrackChipEl && tr) {
      const scheme = audio.getSchemeForTrack(tr);
      const schemeShort = scheme ? scheme.name.split('·')[0].trim() : '';
      currentTrackChipEl.textContent = `🎵 ${tr.name}（${schemeShort} · ${tr.bpm} BPM）`;
    }
  }

  btnToggleTracks.addEventListener('click', () => {
    isTrackBarExpanded = !isTrackBarExpanded;
    syncTrackDrawer();
  });

  if (btnExpandAllSchemes) {
    btnExpandAllSchemes.addEventListener('click', () => {
      const allOpen = audio.schemeGroups.every((g) => expandedSchemes.has(g.id));
      if (allOpen) {
        expandedSchemes.clear();
      } else {
        audio.schemeGroups.forEach((g) => expandedSchemes.add(g.id));
      }
      syncSchemeNodeVisuals();
    });
  }

  function initTrackSelector() {
    trackBarEl.innerHTML = '';
    trackButtonsByIndex = new Map();
    schemeNodeRefs = new Map();

    if (trackBarHintEl) {
      trackBarHintEl.textContent = `共 ${audio.schemeGroups.length} 套方案 · ${audio.tracks.length} 首`;
    }

    audio.schemeGroups.forEach((group) => {
      const groupItems = [];
      audio.tracks.forEach((tr, idx) => {
        if (tr.schemeId === group.id) {
          groupItems.push({ tr, idx });
        }
      });
      if (!groupItems.length) return;

      const node = document.createElement('div');
      node.className = 'scheme-node';

      const toggleBtn = document.createElement('button');
      toggleBtn.type = 'button';
      toggleBtn.className = 'scheme-toggle';

      const left = document.createElement('span');
      left.className = 'scheme-left';

      const arrow = document.createElement('span');
      arrow.className = 'scheme-arrow';
      arrow.textContent = '▸';

      const title = document.createElement('span');
      title.className = 'scheme-title';
      title.textContent = `🎧 ${group.name}`;

      const desc = document.createElement('span');
      desc.className = 'scheme-desc';
      desc.textContent = group.desc;

      left.appendChild(arrow);
      left.appendChild(title);
      left.appendChild(desc);

      const right = document.createElement('span');
      right.className = 'scheme-right';

      const playingPill = document.createElement('span');
      playingPill.className = 'scheme-playing-pill hidden';
      playingPill.textContent = '🎵 播放中';

      const countPill = document.createElement('span');
      countPill.className = 'scheme-count';
      countPill.textContent = `${groupItems.length} 首`;

      right.appendChild(playingPill);
      right.appendChild(countPill);

      toggleBtn.appendChild(left);
      toggleBtn.appendChild(right);

      toggleBtn.addEventListener('click', () => {
        if (expandedSchemes.has(group.id)) {
          expandedSchemes.delete(group.id);
        } else {
          expandedSchemes.add(group.id);
        }
        syncSchemeNodeVisuals();
      });

      const childrenWrap = document.createElement('div');
      childrenWrap.className = 'scheme-children hidden';

      const grid = document.createElement('div');
      grid.className = 'scheme-track-grid';

      groupItems.forEach(({ tr, idx }, localIdx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'track-btn';
        btn.innerHTML = `<span class="t-name">🎵 ${localIdx + 1}. ${tr.name}</span><span class="t-tag">${tr.tag}</span>`;
        btn.addEventListener('click', () => {
          if (activeCat) return; // avoid switching mid-wind
          const chosen = audio.selectTrack(idx);
          sliderBpm.value = chosen.bpm;
          valBpm.textContent = `${chosen.bpm} BPM`;
          if (!audio.isPlaying) {
            audio.start();
          }
          if (audio.isMuted && cueMode !== 'visual') {
            audio.setMuted(false);
          }
          updateAudioButton();
          updateCurrentTrackChip();
          syncSchemeNodeVisuals();
          setTimingReadout(`已切换 BGM：🎧【${group.name}】→ 🎵 ${chosen.name}（${chosen.tag}），发条爬升音阶已同步换调！`, '#ffd166');
        });
        grid.appendChild(btn);
        trackButtonsByIndex.set(idx, btn);
      });

      childrenWrap.appendChild(grid);
      node.appendChild(toggleBtn);
      node.appendChild(childrenWrap);
      trackBarEl.appendChild(node);

      schemeNodeRefs.set(group.id, { node, arrow, childrenWrap, playingPill });
    });

    updateCurrentTrackChip();
    syncSchemeNodeVisuals();
    syncTrackDrawer();
  }

  btnAudioToggle.addEventListener('click', () => {
    if (!audio.isPlaying) {
      audio.start();
      audio.setMuted(false);
    } else {
      audio.setMuted(!audio.isMuted);
    }
    updateAudioButton();
  });

  btnNextRound.addEventListener('click', () => {
    dismissWelcomeScreen();
    resetRound(true);
  });
  btnResetRound.addEventListener('click', () => {
    dismissWelcomeScreen();
    resetRound(false);
  });

  // Page 1 <-> Page 2 Battle Transitions!
  btnGoToBoard.addEventListener('click', () => {
    if (activeCat || hitstopTimer > 0) return;
    if (!audio.isPlaying) {
      audio.start();
      audio.setMuted(false);
      updateAudioButton();
    }
    pageMode = 'battle';
    viewMode = 'select';
    clearSiphonVisuals();
    battle.enterPrep(roundNum, cats);
    syncBackButton();
    syncPageFlowUI();
    setTimingReadout(
      `⚔️ 第 ${roundNum} 关布阵：在左侧毛毡桌面上自由拖放猫猫（无格子限制 · 前排可帮后排挡弹道！），摆好点「⚔️ 开始战斗！」`,
      '#ffd166'
    );
  });

  btnReturnToWinding.addEventListener('click', () => {
    if (pageMode !== 'battle' || battle.phase !== 'prep') return;
    battle.leaveBattle();
    pageMode = 'winding';
    viewMode = 'select';
    syncBackButton();
    syncPageFlowUI();
    setTimingReadout('已返回上弦页：未上弦的猫猫还可以继续分配剩余气力！', '#a5b4fc');
  });

  btnStartFight.addEventListener('click', () => {
    if (pageMode !== 'battle' || battle.phase !== 'prep') return;
    if (!audio.isPlaying) {
      audio.start();
      audio.setMuted(false);
      updateAudioButton();
    }
    battle.startFight();
    syncPageFlowUI();
    const curScene = battle.getScene();
    setTimingReadout(
      curScene === 'alley'
        ? `🌙 第 ${roundNum} 关·深夜居民区巷道：每轮双槽【👟走位 + ⚔️出招】任意顺序，支持一键走A！满噪二楼落拖鞋可打完就闪！`
        : curScene === 'living_room'
        ? `🛋️ 第 ${roundNum} 关·客厅地毯：踩毛绒毯移距 -20%（走过会拨开摇晃绒毛！），点 🤖 扫地机免费搭便车并撞飞路径敌怪！`
        : '🎯 自由桌面战棋开战！每轮双槽【👟移动 + ⚔️攻击】任意顺序，点空地直移、点敌人直击或一键走A；满能卡随时插队放大招！',
      '#4ade80'
    );
  });

  if (btnToggleScene) {
    btnToggleScene.addEventListener('click', () => {
      if (pageMode !== 'battle' || tutorial.active) return;
      const cur = battle.getScene();
      const next = cur === 'alley' ? 'living_room' : cur === 'living_room' ? 'tabletop' : 'alley';
      battle.setScene(next);
      syncSceneToggleButton();
      setTimingReadout(
        next === 'alley'
          ? '🌙 已切至「深夜居民区巷道」：攻击/释放技能累计噪音点亮 5 扇窗，满噪触发二楼高空坠物延迟砸落！'
          : next === 'living_room'
          ? '🛋️ 已切至「客厅地毯」：厚绒毯使全员移距 -20% 并实时拨毛摇晃；点 🤖 扫地机器人可免费搭便车，路径单位将被横冲撞飞，空车还会吸走金齿轮！'
          : '🪵 已切回「复古木桌沙盘」：纯净无环境干扰经典微缩战棋模式。',
        next === 'alley' ? '#fde047' : next === 'living_room' ? '#7dd3fc' : '#a5b4fc'
      );
    });
  }

  btnToggleSpeed.addEventListener('click', () => {
    const next = battle.speedMult === 1 ? 2 : 1;
    battle.setSpeed(next);
    btnToggleSpeed.innerHTML = `${pxIcon('px-ff', 'px-ico-sm')}<span>倍速 <span class="px-num">${next}×</span></span>`;
  });

  if (btnEmergencyCrank) {
    btnEmergencyCrank.addEventListener('click', () => {
      battle.toggleEmergencyCrank();
    });
  }

  // Showcase button: puts Cat #1 into Overwind Failure + Cats #2/#3/#4 into Green / Purple / Mythic Crimson!
  function applySnappedShowcase() {
    dismissWelcomeScreen();
    stopActiveWindingSilently();
    battle.leaveBattle();
    battleResultModalEl.classList.add('hidden');
    pageMode = 'winding';
    viewMode = 'select';
    impactBanner = null;
    hitstopTimer = 0;
    pendingImpact = null;
    syncBackButton();
    syncPageFlowUI();

    const st = getSnappedTheme();
    createCats();

    // Cat 1: Snapped failure!
    cats[0].state = 'snapped';
    cats[0].vitality = 45;
    cats[0].progress = 0.45;
    cats[0].resultLabel = '⚠️ 过载故障 · 跌至 45';
    cats[0].resultColor = st.textColor;

    // Cat 2: Tier 1 Active (Green)
    cats[1].state = 'locked';
    cats[1].vitality = 56;
    cats[1].progress = 0.56;
    cats[1].resultLabel = '✨ 精神抖擞 · 56 活力';
    cats[1].resultColor = '#4ade80';

    // Cat 3: Tier 2 Hyper (Unified Epic Purple)
    cats[2].state = 'locked';
    cats[2].vitality = 90;
    cats[2].progress = 0.90;
    cats[2].resultLabel = '⚡ 极度亢奋 · 90 活力';
    cats[2].resultColor = '#c084fc';

    // Cat 4: Tier 3 Frenzy (Break-frame Mythic Crimson!)
    cats[3].state = 'perfect';
    cats[3].vitality = 145;
    cats[3].progress = 1;
    cats[3].resultLabel = '🔥 猫力全开 · 145 活力';
    cats[3].resultColor = '#ff4d6d';

    selectedCatIdx = 0;
    stamina = 18;
    updateHud();
    setTimingReadout(
      '👀 卡片状态预览中：1号【⚠️ 过载故障（黄黑警戒+灰烟）】｜ 2号【✨ 精神抖擞】｜ 3号【⚡ 极度亢奋】｜ 4号【🔥 猫力全开（破格绯红）】',
      '#ffd166'
    );
  }

  btnPreviewSnapped.addEventListener('click', applySnappedShowcase);

  // --- Visual-First Cue Guide Modal + Live Animated Thumbnails + Zoom Lightbox ---

  const CUE_META = {
    tier1: { title: '✨ 1档 · 活跃（绿圈 + 叮~）', sfx: 'tier1' },
    tier2: { title: '⚡ 2档 · 亢奋（紫双圈 + 星点 + 叮咚!）', sfx: 'tier2' },
    click: { title: '🔥 3档 · 咔嚓急停（炸毛冒烟 → 竖耳星芒!）', sfx: 'click' },
    overwind: { title: '⚠️ 过载故障（黄黑警戒 + 晕眼 + 袅袅灰烟）', sfx: 'overwind' },
  };
  let activeZoomCue = null;
  let guidePage = 1; // 1 = Stamina -> Vitality, 2 = Cat 4 Winding States, 3 = Tabletop x Clockwork Tension

  function setGuidePage(page) {
    guidePage = Math.max(1, Math.min(3, page || 1));
    guidePage1El.classList.toggle('hidden', guidePage !== 1);
    guidePage2El.classList.toggle('hidden', guidePage !== 2);
    if (guidePage3El) guidePage3El.classList.toggle('hidden', guidePage !== 3);
    btnGuidePrev.classList.toggle('hidden', guidePage === 1);
    btnGuideNext.classList.toggle('hidden', guidePage === 3);
    guideTabs.forEach((t) => {
      t.classList.toggle('active', parseInt(t.dataset.guideTab, 10) === guidePage);
    });
  }

  function playPreviewSfx(kind) {
    if (kind === 'tier1') audio.previewTierChime(1);
    else if (kind === 'tier2') audio.previewTierChime(2);
    else if (kind === 'click') audio.previewClickSnap();
    else if (kind === 'overwind') audio.previewOverwind();
  }

  function openGuideModal() {
    setGuidePage(1);
    guideModalEl.classList.remove('hidden');
  }

  function closeGuideModal() {
    closeZoomModal();
    guideModalEl.classList.add('hidden');
  }

  guideTabs.forEach((tab) => {
    tab.addEventListener('click', () => setGuidePage(parseInt(tab.dataset.guideTab, 10)));
  });
  btnGuidePrev.addEventListener('click', () => setGuidePage(guidePage - 1));
  btnGuideNext.addEventListener('click', () => setGuidePage(guidePage + 1));

  function setAppMode(mode) {
    appMode = !tutorialOnlyMode && mode === 'debug' ? 'debug' : 'play';
    const isDebug = appMode === 'debug';
    document.body.classList.toggle('mode-debug', isDebug);
    document.body.classList.toggle('mode-play', !isDebug);

    if (btnModePlay) {
      btnModePlay.classList.toggle('active', !isDebug);
      btnModePlay.setAttribute('aria-selected', String(!isDebug));
    }
    if (btnModeDebug) {
      btnModeDebug.classList.toggle('active', isDebug);
      btnModeDebug.setAttribute('aria-selected', String(isDebug));
    }

    if (isDebug) {
      // Entering Debug Workbench automatically clears Welcome Screen for immediate testing
      dismissWelcomeScreen();
      if (tutorial.active) {
        exitTutorial(false);
      }
      renderCurveChart();
    } else {
      isTrackBarExpanded = false;
      syncTrackDrawer();
    }

    if (!tutorialOnlyMode) {
      try {
        const url = new URL(window.location.href);
        if (isDebug) url.searchParams.set('mode', 'debug');
        else url.searchParams.delete('mode');
        window.history.replaceState({}, '', url.toString());
      } catch (_) {
        // Ignore on restricted file:// origins
      }
    }

    renderRelicTray();
    syncPageFlowUI();
  }

  // Welcome Screen & Play/Debug Interface Mode Switcher wiring
  if (btnWelcomeTutorial) {
    btnWelcomeTutorial.addEventListener('click', () => {
      dismissWelcomeScreen();
      openCardOnboarding();
    });
  }
  if (btnWelcomeStart) {
    btnWelcomeStart.addEventListener('click', () => {
      if (tutorialOnlyMode) {
        dismissWelcomeScreen();
        openCardOnboarding();
        return;
      }
      dismissWelcomeScreen();
      if (!audio.isPlaying) {
        audio.start();
        audio.setMuted(false);
        updateAudioButton();
      }
      resetRound(false, true);
    });
  }
  if (btnWelcomeGuide) {
    btnWelcomeGuide.addEventListener('click', openGuideModal);
  }
  if (btnModePlay) {
    btnModePlay.addEventListener('click', () => setAppMode('play'));
  }
  if (btnModeDebug) {
    btnModeDebug.addEventListener('click', () => setAppMode('debug'));
  }
  if (btnCornerDebug) {
    btnCornerDebug.addEventListener('click', () => {
      if (!tutorialOnlyMode) setAppMode('debug');
    });
  }
  window.addEventListener('keydown', (e) => {
    if (e.key === 'F9' && !tutorialOnlyMode) {
      e.preventDefault();
      setAppMode(appMode === 'debug' ? 'play' : 'debug');
    }
  });

  // Quick Debug Controls (Stage Jump 1..4 + Instant Stamina Injection)
  debugStageButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetStage = parseInt(btn.dataset.debugStage, 10) || 1;
      dismissWelcomeScreen();
      roundNum = Math.max(1, Math.min(TOTAL_STAGES, targetStage));
      resetRound(false, false);
      setTimingReadout(`🛠️ 已直跳至第 ${roundNum} 关（保留当前已装备的 ${ownedRelics.size} 件试玩遗物）`, '#a5b4fc');
    });
  });
  if (btnDebugAddStamina) {
    btnDebugAddStamina.addEventListener('click', () => {
      stamina = Math.min(200, stamina + 50);
      maxStamina = Math.max(maxStamina, Math.round(stamina));
      syncGhostToCurrent(true);
      updateHud();
      syncEmergencyCrankButton();
      setTimingReadout(`🛠️ 调试注入 +50 气力（当前 ${Math.round(stamina)} / ${maxStamina}）`, '#72efdd');
    });
  }
  if (btnDebugFullStamina) {
    btnDebugFullStamina.addEventListener('click', () => {
      maxStamina = Math.max(BASE_STAMINA, maxStamina);
      stamina = maxStamina;
      syncGhostToCurrent(true);
      updateHud();
      syncEmergencyCrankButton();
      setTimingReadout(`🛠️ 调试回满气力（当前 ${Math.round(stamina)} / ${maxStamina}）`, '#4ade80');
    });
  }
    if (btnDebugCardBreakout) {
      btnDebugCardBreakout.addEventListener('click', () => {
        previewCardBreakoutCutscene();
      });
    }
    if (btnDebugTenMouseTutorial) {
      btnDebugTenMouseTutorial.addEventListener('click', () => {
        startTenMouseTutorialBattle(135);
      });
    }
    if (btnDebugAlleyCutscene) {
    btnDebugAlleyCutscene.addEventListener('click', () => {
      if (!audio.isPlaying) {
        audio.start();
        audio.setMuted(false);
        updateAudioButton();
      }
      if (welcomeOverlayEl && !welcomeOverlayEl.classList.contains('hidden')) {
        welcomeOverlayEl.classList.add('hidden');
      }
      if (cardTutorialOverlayEl && !cardTutorialOverlayEl.classList.contains('hidden')) {
        cardTutorialOverlayEl.classList.add('hidden');
      }
      if (tutorial.active) {
        exitTutorial(true);
      }
      if (pageMode !== 'battle') {
        pageMode = 'battle';
        viewMode = 'select';
        clearSiphonVisuals();
        battle.setScene('alley');
        battle.enterPrep(roundNum, cats);
        battle.startFight();
      } else {
        if (battle.getScene() !== 'alley') {
          battle.setScene('alley');
        }
        if (battle.phase !== 'fighting') {
          battle.startFight();
        }
      }
      syncBackButton();
      syncPageFlowUI();
      battle.triggerAlleyCutscenePreview(false);
      setTimingReadout('🪟 调试预览：深夜巷道「杂音满格」微过场（拉窗放大 → 生气女人背影 → 往下丢物 → 高空坠物预警）', '#fca5a5');
    });
  }
  if (btnDebugLivingRoom) {
    btnDebugLivingRoom.addEventListener('click', () => {
      if (!audio.isPlaying) {
        audio.start();
        audio.setMuted(false);
        updateAudioButton();
      }
      if (welcomeOverlayEl && !welcomeOverlayEl.classList.contains('hidden')) {
        welcomeOverlayEl.classList.add('hidden');
      }
      if (cardTutorialOverlayEl && !cardTutorialOverlayEl.classList.contains('hidden')) {
        cardTutorialOverlayEl.classList.add('hidden');
      }
      if (tutorial.active) {
        exitTutorial(true);
      }
      if (pageMode !== 'battle') {
        pageMode = 'battle';
        viewMode = 'select';
        clearSiphonVisuals();
        battle.setScene('living_room');
        battle.enterPrep(roundNum, cats);
        battle.startFight();
      } else {
        battle.setScene('living_room');
        if (battle.phase !== 'fighting') {
          battle.startFight();
        }
      }
      battle.setupLivingRoomDemoGear();
      syncBackButton();
      syncPageFlowUI();
      setTimingReadout('🛋️ 调试预览：客厅地毯（踩毯 -20% 移距 + 方案4拨毛摇晃 + 点 🤖 扫地机免费搭便车 / 撞飞敌怪 / 吸金齿轮）', '#7dd3fc');
    });
  }

  function launchShadowUltShowcase(autoAim = true) {
    if (!audio.isPlaying) {
      audio.start();
      audio.setMuted(false);
      updateAudioButton();
    }
    if (welcomeOverlayEl && !welcomeOverlayEl.classList.contains('hidden')) {
      welcomeOverlayEl.classList.add('hidden');
    }
    if (cardTutorialOverlayEl && !cardTutorialOverlayEl.classList.contains('hidden')) {
      cardTutorialOverlayEl.classList.add('hidden');
    }
    if (tutorial.active) {
      exitTutorial(true);
    }
    if (battleResultModalEl && !battleResultModalEl.classList.contains('hidden')) {
      battleResultModalEl.classList.add('hidden');
    }
    if (relicDraftModalEl && !relicDraftModalEl.classList.contains('hidden')) {
      relicDraftModalEl.classList.add('hidden');
    }

    // Ensure Shadow Cat is Tier 3 Frenzy in roster too so prep & battle stay aligned
    const shadowRoster = cats.find((c) => c.profile && c.profile.id === 'shadow');
    if (shadowRoster) {
      shadowRoster.state = 'perfect';
      shadowRoster.vitality = Math.max(135, shadowRoster.vitality || 135);
      shadowRoster.progress = 1;
      shadowRoster.wakeProgress = 1;
    }

    if (pageMode !== 'battle' || battle.phase !== 'fighting' || battle.isTutorialBattle) {
      pageMode = 'battle';
      viewMode = 'select';
      clearSiphonVisuals();
      battle.setScene('alley');
      battle.enterPrep(roundNum, cats);
      battle.startFight();
    }
    battle.setupShadowUltSandbox(autoAim);
    syncBackButton();
    syncPageFlowUI();
    setTimingReadout('🥷 影爪黑猫大招（定案）：暗影融墨瞄准 → 关灯猩红猫眼 → 池底发条金光 → 滋啦啦360°空翻背刺！（击杀自动连斩，可右键/ESC/点下方取消）', '#ff4d6d');
  }

  function launchTankUltShowcase() {
    if (!audio.isPlaying) {
      audio.start();
      audio.setMuted(false);
      updateAudioButton();
    }
    if (welcomeOverlayEl && !welcomeOverlayEl.classList.contains('hidden')) {
      welcomeOverlayEl.classList.add('hidden');
    }
    if (cardTutorialOverlayEl && !cardTutorialOverlayEl.classList.contains('hidden')) {
      cardTutorialOverlayEl.classList.add('hidden');
    }
    if (tutorial.active) {
      exitTutorial(true);
    }
    if (battleResultModalEl && !battleResultModalEl.classList.contains('hidden')) {
      battleResultModalEl.classList.add('hidden');
    }
    if (relicDraftModalEl && !relicDraftModalEl.classList.contains('hidden')) {
      relicDraftModalEl.classList.add('hidden');
    }

    const orangeRoster = cats.find((c) => c.profile && c.profile.id === 'orange');
    if (orangeRoster) {
      orangeRoster.state = 'perfect';
      orangeRoster.vitality = 135;
      orangeRoster.progress = 1;
      orangeRoster.wakeProgress = 1;
    }

    if (pageMode !== 'battle' || battle.phase !== 'fighting' || battle.isTutorialBattle) {
      pageMode = 'battle';
      viewMode = 'select';
      clearSiphonVisuals();
      battle.setScene('alley');
      battle.enterPrep(roundNum, cats);
      battle.startFight();
    }
    battle.setupTankUltSandbox(true);
    syncBackButton();
    syncPageFlowUI();
    setTimingReadout('🛡️ 铁皮橘猫大招（Cut-In 独奏版）：斜切6×大肥橘敲黄铜大锣独奏 → 通天光柱 → 1.75×巨化泰山压顶 + 地面龟裂！', '#ffd166');
  }

  if (btnDebugTankShowcase) {
    btnDebugTankShowcase.addEventListener('click', () => {
      launchTankUltShowcase();
    });
  }

  if (btnDebugShadowShowcase) {
    btnDebugShadowShowcase.addEventListener('click', () => {
      launchShadowUltShowcase(true);
    });
  }

  function launchMageUltShowcase(tier = 3) {
    if (!audio.isPlaying) {
      audio.start();
      audio.setMuted(false);
      updateAudioButton();
    }
    if (welcomeOverlayEl && !welcomeOverlayEl.classList.contains('hidden')) {
      welcomeOverlayEl.classList.add('hidden');
    }
    if (cardTutorialOverlayEl && !cardTutorialOverlayEl.classList.contains('hidden')) {
      cardTutorialOverlayEl.classList.add('hidden');
    }
    if (tutorial.active) {
      exitTutorial(true);
    }
    if (battleResultModalEl && !battleResultModalEl.classList.contains('hidden')) {
      battleResultModalEl.classList.add('hidden');
    }
    if (relicDraftModalEl && !relicDraftModalEl.classList.contains('hidden')) {
      relicDraftModalEl.classList.add('hidden');
    }

    const sphynxRoster = cats.find((c) => c.profile && c.profile.id === 'sphynx');
    if (sphynxRoster) {
      sphynxRoster.state = tier >= 3 ? 'perfect' : 'locked';
      sphynxRoster.vitality = tier >= 3 ? 135 : 90;
      sphynxRoster.progress = tier >= 3 ? 1 : 0.9;
      sphynxRoster.wakeProgress = 1;
    }

    if (pageMode !== 'battle' || battle.phase !== 'fighting' || battle.isTutorialBattle) {
      pageMode = 'battle';
      viewMode = 'select';
      clearSiphonVisuals();
      battle.setScene('alley');
      battle.enterPrep(roundNum, cats);
      battle.startFight();
    }
    battle.setupMageUltSandbox(true, tier);
    syncBackButton();
    syncPageFlowUI();
    setTimingReadout('🧙 静电无毛猫大招（定案）：毛毯狂蹭起电 → 粉肉垫 Boop! → 树状高压闪电 + 卡通 X 光骨架 → 静电毛毛云二段再电！', '#72efdd');
  }

  if (btnDebugMageShowcase) {
    btnDebugMageShowcase.addEventListener('click', () => {
      launchMageUltShowcase(3);
    });
  }

  /**
   * Live Indie-Game Title Screen Backdrop:
   * Animated spotlight, gently rotating brass clockwork gears, floating sparks & our cheerful starter cat!
   */
  function renderWelcomeScreen(wCtx, w, h, now) {
    wCtx.clearRect(0, 0, w, h);

    // Subtle rotating brass silhouette gears in background
    const drawBgGear = (gx, gy, r, teeth, speed, alpha) => {
      wCtx.save();
      wCtx.translate(gx, gy);
      wCtx.rotate(now * speed);
      wCtx.strokeStyle = `rgba(255, 209, 102, ${alpha})`;
      wCtx.fillStyle = `rgba(255, 209, 102, ${alpha * 0.45})`;
      wCtx.lineWidth = 3;
      for (let i = 0; i < teeth; i++) {
        wCtx.rotate((Math.PI * 2) / teeth);
        wCtx.fillRect(-5, -r - 8, 10, 14);
      }
      wCtx.beginPath();
      wCtx.arc(0, 0, r, 0, Math.PI * 2);
      wCtx.stroke();
      wCtx.beginPath();
      wCtx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
      wCtx.stroke();
      wCtx.restore();
    };
    drawBgGear(130, 110, 56, 10, 0.00028, 0.14);
    drawBgGear(780, 130, 68, 12, -0.00022, 0.12);
    drawBgGear(225, 340, 38, 8, -0.0004, 0.09);

    // Warm stage spotlight behind our starter Orange Cat
    const cx = w / 2;
    const cy = 128;
    const spot = wCtx.createRadialGradient(cx, cy, 12, cx, cy, 185);
    spot.addColorStop(0, 'rgba(255, 209, 102, 0.30)');
    spot.addColorStop(0.55, 'rgba(192, 132, 252, 0.10)');
    spot.addColorStop(1, 'rgba(11, 10, 22, 0)');
    wCtx.fillStyle = spot;
    wCtx.fillRect(0, 0, w, h);

    // Floating energy sparkles
    for (let i = 0; i < 12; i++) {
      const ph = (now * 0.0004 + i * 0.09) % 1;
      const sx = cx + Math.sin(ph * 5 + i * 1.9) * 145;
      const sy = 195 - ph * 145;
      wCtx.fillStyle = i % 3 === 0 ? '#ffd166' : i % 3 === 1 ? '#72efdd' : '#c084fc';
      wCtx.globalAlpha = Math.sin(ph * Math.PI) * 0.72;
      wCtx.fillRect(Math.round(sx), Math.round(sy), 4, 4);
    }
    wCtx.globalAlpha = 1;

    // Cheerful animated single starter cat (铁皮橘猫!) gently breathing & spinning key
    const mockStarter = {
      index: 1,
      profile: CAT_PROFILES[1],
      state: 'locked',
      progress: 0.78,
      vitality: 88,
      keyAngle: now * 0.0055,
      keyJitterAngle: 0,
      keyJitterX: 0,
      keyJitterY: 0,
      tailPhase: now * 0.009,
      clickFlash: 0,
      showVisualClick: false,
    };
    drawCat(wCtx, cx - 6, cy + 4, 6.2, mockStarter, now);
  }

  /**
   * Guide Page 3 Live Animation: 3 side-by-side mini dioramas demonstrating:
   * 1) Dynamic Tension Decay & Ratchet Floor + Golden Gear refill
   * 2) Active Ally Gear Mesh Transfer (equalize max & cap at initial tension)
   * 3) Overdrive Ult loosening Enemy Clockwork Spring + dropping Golden Gear!
   */
  function renderGuideBattleDemo(targetCtx, w, h, now) {
    targetCtx.fillStyle = '#0e0d1a';
    targetCtx.fillRect(0, 0, w, h);

    const pad = 12;
    const colW = (w - pad * 4) / 3;
    const panelH = h - pad * 2;
    const cycle = (now * 0.00026) % 1;

    const drawPanelFrame = (x, title, borderCol) => {
      targetCtx.fillStyle = '#16242b';
      targetCtx.fillRect(x, pad, colW, panelH);
      targetCtx.strokeStyle = borderCol;
      targetCtx.lineWidth = 1.6;
      targetCtx.strokeRect(x, pad, colW, panelH);
      targetCtx.textAlign = 'center';
      targetCtx.font = 'bold 12px "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif';
      targetCtx.fillStyle = borderCol;
      targetCtx.fillText(title, x + colW / 2, pad + 18);
    };

    // --- Scene 1: Dynamic Tension Decay -> Floor Notch -> Gold Gear Pickup ---
    const x1 = pad;
    drawPanelFrame(x1, '① 行动松弦保底 + 踩金齿轮', '#38bdf8');
    const c1x = x1 + colW * 0.45;
    const c1y = pad + 112;
    // Tension drops 140 -> 115 (floor), then picks up gear back to 130!
    const t1 = cycle < 0.65 ? Math.round(140 - (cycle / 0.65) * 25) : 130;
    const moveR = 26 + ((t1 - 100) / 40) * 26;
    targetCtx.fillStyle = 'rgba(56, 189, 248, 0.13)';
    targetCtx.beginPath();
    targetCtx.arc(c1x, c1y, moveR, 0, Math.PI * 2);
    targetCtx.fill();
    targetCtx.strokeStyle = '#38bdf8';
    targetCtx.lineWidth = 1.6;
    targetCtx.stroke();

    drawCat(targetCtx, c1x - 2, c1y, 3.0, {
      index: 0, profile: CAT_PROFILES[0], state: 'locked', progress: 0.9, vitality: 115,
      keyAngle: now * (0.002 + (t1 - 100) * 0.00018), keyJitterAngle: 0, keyJitterX: 0, keyJitterY: 0,
      tailPhase: now * 0.01, clickFlash: 0, showVisualClick: false,
    }, now);

    // Spinning mini gold gear on right of Scene 1 (disappears briefly when collected!)
    if (cycle < 0.65) {
      const gx = x1 + colW - 34;
      const gy = c1y + 4;
      targetCtx.save();
      targetCtx.translate(gx, gy);
      targetCtx.rotate(now * 0.004);
      targetCtx.fillStyle = '#ffd166';
      for (let i = 0; i < 6; i++) {
        targetCtx.rotate(Math.PI / 3);
        targetCtx.fillRect(-1.8, -8, 3.6, 16);
      }
      targetCtx.beginPath();
      targetCtx.arc(0, 0, 5, 0, Math.PI * 2);
      targetCtx.fill();
      targetCtx.restore();
    } else {
      targetCtx.fillStyle = '#ffd166';
      targetCtx.font = 'bold 11px "PingFang SC", sans-serif';
      targetCtx.fillText('⚙️ +15%!', c1x + 36, c1y - 24);
    }

    // Mini Tension Bar + white ratchet floor notch
    const tbW = 116;
    const tbX = x1 + (colW - tbW) / 2;
    const tbY = pad + panelH - 36;
    targetCtx.fillStyle = '#0c0b18';
    targetCtx.fillRect(tbX, tbY, tbW, 8);
    targetCtx.fillStyle = t1 >= 130 ? '#ff4d6d' : t1 >= 118 ? '#c084fc' : '#4ade80';
    targetCtx.fillRect(tbX, tbY, Math.round(tbW * ((t1 - 95) / 50)), 8);
    // White floor notch at 115%
    const notchX = tbX + Math.round(tbW * ((115 - 95) / 50));
    targetCtx.fillStyle = '#ffffff';
    targetCtx.fillRect(notchX, tbY - 2, 2, 12);
    targetCtx.fillStyle = '#cbd5e1';
    targetCtx.font = 'bold 11px "PingFang SC", sans-serif';
    targetCtx.fillText(`⚙️ 张力 ${t1}%（白线保底 115%）`, x1 + colW / 2, tbY + 23);

    // --- Scene 2: Active Ally Gear Mesh Transfer ---
    const x2 = pad * 2 + colW;
    drawPanelFrame(x2, '② 主动齿轮啮合传弦（最多持平）', '#72efdd');
    const aX = x2 + 54;
    const bX = x2 + colW - 54;
    const abY = pad + 114;
    const transferred = cycle >= 0.45;
    const aT = transferred ? 125 : 135;
    const bT = transferred ? 125 : 115;

    // Dashed mesh link
    targetCtx.strokeStyle = transferred ? '#ffd166' : 'rgba(114, 239, 221, 0.55)';
    targetCtx.lineWidth = transferred ? 3 : 2;
    targetCtx.setLineDash([5, 4]);
    targetCtx.beginPath();
    targetCtx.moveTo(aX + 18, abY);
    targetCtx.lineTo(bX - 18, abY);
    targetCtx.stroke();
    targetCtx.setLineDash([]);

    // Meshing gear icon at midpoint
    targetCtx.save();
    targetCtx.translate((aX + bX) / 2, abY);
    targetCtx.rotate(now * 0.005);
    targetCtx.fillStyle = '#ffd166';
    for (let i = 0; i < 6; i++) {
      targetCtx.rotate(Math.PI / 3);
      targetCtx.fillRect(-1.5, -7, 3, 14);
    }
    targetCtx.restore();

    drawCat(targetCtx, aX, abY, 2.7, {
      index: 1, profile: CAT_PROFILES[1], state: 'locked', progress: 0.9, vitality: 110,
      keyAngle: now * 0.007, keyJitterAngle: 0, keyJitterX: 0, keyJitterY: 0,
      tailPhase: now * 0.01, clickFlash: 0, showVisualClick: false,
    }, now);
    drawCat(targetCtx, bX, abY, 2.7, {
      index: 2, profile: CAT_PROFILES[2], state: 'locked', progress: 0.7, vitality: 85,
      keyAngle: now * 0.005, keyJitterAngle: 0, keyJitterX: 0, keyJitterY: 0,
      tailPhase: now * 0.009, clickFlash: 0, showVisualClick: false,
    }, now);

    targetCtx.font = 'bold 11px "PingFang SC", sans-serif';
    targetCtx.fillStyle = '#fde68a';
    targetCtx.fillText(`${aT}%`, aX, abY - 34);
    targetCtx.fillStyle = '#72efdd';
    targetCtx.fillText(`${bT}%`, bX, abY - 34);
    targetCtx.fillStyle = '#cbd5e1';
    targetCtx.fillText(transferred ? '⚙️ 135→125 ⇄ 115→125（持平）' : '点【⚙️传弦】主动传导给邻猫', x2 + colW / 2, pad + panelH - 13);

    // --- Scene 3: Overdrive Ult loosens Enemy Spring + Steam Puffs ---
    const x3 = pad * 3 + colW * 2;
    drawPanelFrame(x3, '③ 过载大招 · 打松敌方发条', '#ff4d6d');
    const eX = x3 + colW / 2;
    const eY = pad + 114;
    const hitNow = cycle >= 0.45;

    if (hitNow && cycle < 0.62) {
      targetCtx.strokeStyle = '#ffd166';
      targetCtx.lineWidth = 3;
      targetCtx.beginPath();
      targetCtx.moveTo(eX, pad + 32);
      targetCtx.lineTo(eX - 10, eY - 22);
      targetCtx.lineTo(eX + 8, eY - 10);
      targetCtx.lineTo(eX, eY);
      targetCtx.stroke();
    }

    enemiesLib.drawEnemy(targetCtx, eX, eY, 3.2, {
      id: 99,
      enemyType: 'mouse',
      tension: hitNow ? 82 : 100,
      stunBeats: hitNow ? 1 : 0,
      hitFlash: hitNow && cycle < 0.56 ? 1 : 0,
    }, now);

    targetCtx.font = 'bold 11px "PingFang SC", sans-serif';
    targetCtx.fillStyle = hitNow ? '#7dd3fc' : '#fca5a5';
    targetCtx.fillText(hitNow ? '⚙️ 敌发条打松 82% · 降速降攻!' : '💥 过载放弦 / 眩晕 / 推条', x3 + colW / 2, pad + panelH - 13);
  }

  /**
   * Guide Page 1 Live Animation: Visually demonstrates "Stamina Bar drains -> energy flows into
   * the cat's spinning clockwork key -> cat's Vitality Pyramid climbs through rarity tiers!"
   */
  function renderGuideStaminaDemo(targetCtx, w, h, now) {
    targetCtx.fillStyle = '#0e0d1a';
    targetCtx.fillRect(0, 0, w, h);

    // 4.5s smooth visual cycle: 0..0.75 winding flow, 0.75..1.0 hold & admire burst!
    const cycle = (now * 0.00022) % 1;
    const windP = Math.min(1, cycle / 0.75);
    const isBurst = cycle >= 0.75;

    const staminaPct = Math.max(12, 100 - Math.pow(windP, 1.8) * 82);
    const vitality = isBurst ? 135 : Math.round(windP * 100);

    // --- Left: Breathing 4-Tier Color Stamina Bar ---
    const barX = 34;
    const barY = 92;
    const barW = 248;
    const barH = 26;

    targetCtx.textAlign = 'left';
    targetCtx.font = 'bold 14px "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif';
    targetCtx.fillStyle = '#ffd166';
    targetCtx.fillText('⚡ 玩家气力条', barX, barY - 14);

    // Track
    targetCtx.fillStyle = '#151428';
    targetCtx.fillRect(barX, barY, barW, barH);
    targetCtx.strokeStyle = '#524f7d';
    targetCtx.lineWidth = 2;
    targetCtx.strokeRect(barX, barY, barW, barH);

    // Dynamic 4-tier color gradient matching real HUD!
    const fillW = Math.round((staminaPct / 100) * barW);
    const fillGrad = targetCtx.createLinearGradient(barX, 0, barX + barW, 0);
    if (staminaPct >= 75) {
      fillGrad.addColorStop(0, '#38bdf8');
      fillGrad.addColorStop(0.28, '#4ade80');
      fillGrad.addColorStop(0.55, '#facc15');
      fillGrad.addColorStop(0.8, '#fb7185');
      fillGrad.addColorStop(1, '#c084fc');
    } else if (staminaPct >= 50) {
      fillGrad.addColorStop(0, '#22d3ee');
      fillGrad.addColorStop(0.6, '#4ade80');
      fillGrad.addColorStop(1, '#a3e635');
    } else if (staminaPct >= 25) {
      fillGrad.addColorStop(0, '#d97706');
      fillGrad.addColorStop(0.6, '#f59e0b');
      fillGrad.addColorStop(1, '#fde047');
    } else {
      fillGrad.addColorStop(0, '#b91c1c');
      fillGrad.addColorStop(0.6, '#ef4444');
      fillGrad.addColorStop(1, '#f97316');
    }
    targetCtx.fillStyle = fillGrad;
    targetCtx.fillRect(barX + 1, barY + 1, Math.max(0, fillW - 2), barH - 2);

    // 25 / 50 / 75 tick marks
    [0.25, 0.5, 0.75].forEach((mk) => {
      targetCtx.fillStyle = 'rgba(16, 15, 28, 0.6)';
      targetCtx.fillRect(Math.round(barX + barW * mk), barY, 2, barH);
    });

    // Subtle label under bar
    targetCtx.font = '12px "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif';
    targetCtx.fillStyle = '#94a3b8';
    targetCtx.fillText('按住扭发条消耗气力', barX, barY + 46);

    // --- Center: Animated Flowing Energy Stream (Stamina -> Cat) ---
    const streamStartX = barX + barW + 14;
    const streamEndX = 418;
    const streamY = barY + barH / 2;

    // Dashed flow guide line
    targetCtx.strokeStyle = 'rgba(255, 209, 102, 0.25)';
    targetCtx.lineWidth = 2;
    targetCtx.setLineDash([5, 5]);
    targetCtx.beginPath();
    targetCtx.moveTo(streamStartX, streamY);
    targetCtx.lineTo(streamEndX, streamY);
    targetCtx.stroke();
    targetCtx.setLineDash([]);

    // Flowing glowing pixel energy orbs traveling left -> right!
    for (let i = 0; i < 6; i++) {
      const ph = ((now * 0.0014 + i / 6) % 1);
      const px = streamStartX + ph * (streamEndX - streamStartX);
      const py = streamY + Math.sin(ph * Math.PI * 2 + i) * 7;
      targetCtx.fillStyle = isBurst ? '#ff4d6d' : i % 2 === 0 ? '#ffd166' : '#4ade80';
      targetCtx.fillRect(Math.round(px - 3), Math.round(py - 3), 7, 7);
    }

    targetCtx.textAlign = 'center';
    targetCtx.font = 'bold 12px "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif';
    targetCtx.fillStyle = '#fde68a';
    targetCtx.fillText('转化活力 ➡', (streamStartX + streamEndX) / 2, streamY - 16);

    // --- Right: Pixel Cat + Rising Rarity Vitality Pyramid! ---
    const catX = 486;
    const catY = 128;
    const mockCat = {
      index: 1,
      profile: CAT_PROFILES[1],
      state: isBurst ? 'perfect' : 'winding',
      progress: windP,
      vitality,
      keyAngle: now * (isBurst ? 0.004 : 0.012 - windP * 0.009),
      keyJitterAngle: !isBurst && windP > 0.5 ? Math.sin(now * 0.07) * 0.2 : 0,
      keyJitterX: 0,
      keyJitterY: 0,
      tailPhase: now * (0.005 + Math.pow(windP, 2) * 0.024),
      clickFlash: isBurst && cycle < 0.84 ? 1 : 0,
      showVisualClick: true,
    };
    drawCat(targetCtx, catX, catY, 5.2, mockCat, now);

    // Matching Stepped Rarity Right-Triangle Pyramid rising beside the cat!
    drawRarityPyramid(targetCtx, 676, 198, 66, 134, vitality, false, now, 1);

    const tier = getTierInfo(vitality);
    targetCtx.textAlign = 'center';
    targetCtx.font = 'bold 13px "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif';
    targetCtx.fillStyle = tier.accent;
    targetCtx.fillText(`活力 ${vitality} · ${tier.badge}`, 560, 218);
  }

  function openZoomModal(cueKey) {
    const meta = CUE_META[cueKey];
    if (!meta) return;
    activeZoomCue = cueKey;
    zoomTitleEl.textContent = meta.title;
    zoomModalEl.classList.remove('hidden');
    playPreviewSfx(meta.sfx);
  }

  function closeZoomModal() {
    activeZoomCue = null;
    zoomModalEl.classList.add('hidden');
  }

  if (btnOpenGuide) btnOpenGuide.addEventListener('click', openGuideModal);
  btnCloseGuide.addEventListener('click', closeGuideModal);
  btnCloseGuideBottom.addEventListener('click', closeGuideModal);
  guideModalEl.addEventListener('click', (e) => {
    if (e.target === guideModalEl) closeGuideModal();
  });
  btnGuideStartTut.addEventListener('click', () => {
    closeGuideModal();
    dismissWelcomeScreen();
    openCardOnboarding();
  });

  btnCloseZoom.addEventListener('click', closeZoomModal);
  zoomModalEl.addEventListener('click', (e) => {
    if (e.target === zoomModalEl) closeZoomModal();
  });
  btnZoomPlaySfx.addEventListener('click', () => {
    if (activeZoomCue && CUE_META[activeZoomCue]) {
      playPreviewSfx(CUE_META[activeZoomCue].sfx);
    }
  });

  cueZoomTriggers.forEach((el) => {
    el.addEventListener('click', () => openZoomModal(el.dataset.zoomCue));
  });

  previewSfxButtons.forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      playPreviewSfx(btn.dataset.previewSfx);
    });
  });

  /**
   * Renders a LIVE animated pixel preview of each visual cue (both for the 2x2 thumbnails
   * and for the 2x zoomed-in lightbox!) using the exact same pixel cat & effect renderer.
   */
  function renderCuePreview(targetCtx, w, h, cueKey, now, isZoomed) {
    targetCtx.clearRect(0, 0, w, h);

    const cx = w * 0.48;
    const cy = h * 0.56;
    const scale = isZoomed ? 7.6 : 4.2;

    // 1. Background & spotlight mood per state
    targetCtx.fillStyle = '#121122';
    targetCtx.fillRect(0, 0, w, h);

    if (cueKey === 'tier1') {
      const grad = targetCtx.createRadialGradient(cx, cy, 10, cx, cy, w * 0.55);
      grad.addColorStop(0, 'rgba(74, 222, 128, 0.22)');
      grad.addColorStop(1, 'rgba(12, 11, 24, 0.92)');
      targetCtx.fillStyle = grad;
      targetCtx.fillRect(0, 0, w, h);

      // Repeating Mint Green pulse ring!
      const cycle = (now * 0.00075) % 1;
      const r = (16 + cycle * (isZoomed ? 125 : 68));
      targetCtx.save();
      targetCtx.globalAlpha = Math.max(0, 1 - cycle);
      targetCtx.strokeStyle = '#4ade80';
      targetCtx.lineWidth = (isZoomed ? 6 : 4) * (1 - cycle) + 1.5;
      targetCtx.beginPath();
      targetCtx.arc(cx, cy, r, 0, Math.PI * 2);
      targetCtx.stroke();
      targetCtx.restore();

      const mockCat = {
        index: 1,
        profile: CAT_PROFILES[1],
        state: 'winding',
        progress: 0.42,
        vitality: 42,
        keyAngle: now * 0.006,
        keyJitterAngle: 0,
        keyJitterX: 0,
        keyJitterY: 0,
        tailPhase: now * 0.0065,
        clickFlash: 0,
        showVisualClick: true,
      };
      drawCat(targetCtx, cx, cy, scale, mockCat, now);

      // Floating visual music cue "♪ 叮~"
      const noteY = cy - (isZoomed ? 82 : 44) - Math.sin(cycle * Math.PI) * 10;
      targetCtx.fillStyle = '#86efac';
      targetCtx.font = `bold ${isZoomed ? 18 : 13}px "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif`;
      targetCtx.textAlign = 'left';
      targetCtx.fillText('♪ 叮~', cx + (isZoomed ? 84 : 46), noteY);
    } else if (cueKey === 'tier2') {
      const grad = targetCtx.createRadialGradient(cx, cy, 10, cx, cy, w * 0.55);
      grad.addColorStop(0, 'rgba(192, 132, 252, 0.25)');
      grad.addColorStop(1, 'rgba(12, 11, 24, 0.92)');
      targetCtx.fillStyle = grad;
      targetCtx.fillRect(0, 0, w, h);

      // Repeating Epic Purple DOUBLE pulse ring!
      const cycle = (now * 0.00085) % 1;
      [0, 0.14].forEach((offset, idx) => {
        const c = (cycle - offset + 1) % 1;
        const r = 14 + c * (isZoomed ? 138 : 74);
        targetCtx.save();
        targetCtx.globalAlpha = Math.max(0, 1 - c);
        targetCtx.strokeStyle = idx === 0 ? '#c084fc' : '#ffffff';
        targetCtx.lineWidth = (idx === 0 ? (isZoomed ? 6 : 4) : (isZoomed ? 3 : 2)) * (1 - c) + 1;
        targetCtx.beginPath();
        targetCtx.arc(cx, cy, r, 0, Math.PI * 2);
        targetCtx.stroke();
        targetCtx.restore();
      });

      const mockCat = {
        index: 2,
        profile: CAT_PROFILES[2],
        state: 'winding',
        progress: 0.78,
        vitality: 78,
        keyAngle: now * 0.0025,
        keyJitterAngle: Math.sin(now * 0.04) * 0.14,
        keyJitterX: Math.sin(now * 0.06) * 0.35,
        keyJitterY: Math.cos(now * 0.05) * 0.4,
        tailPhase: now * 0.018,
        clickFlash: 0,
        showVisualClick: true,
      };
      drawCat(targetCtx, cx, cy, scale, mockCat, now);

      const noteY = cy - (isZoomed ? 84 : 45) - Math.sin(cycle * Math.PI) * 10;
      targetCtx.fillStyle = '#e9d5ff';
      targetCtx.font = `bold ${isZoomed ? 18 : 13}px "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif`;
      targetCtx.textAlign = 'left';
      targetCtx.fillText('♫ 叮咚!', cx + (isZoomed ? 82 : 44), noteY);
    } else if (cueKey === 'click') {
      // Cycles smoothly: 0..0.72 critical tension -> 0.72..1.0 CLICK! starburst + popped ears!
      const cycle = (now * 0.00058) % 1;
      const isClickNow = cycle >= 0.72;
      const flash = isClickNow ? Math.max(0, 1 - (cycle - 0.72) / 0.28) : 0;

      const grad = targetCtx.createRadialGradient(cx, cy, 12, cx, cy, isClickNow ? w * 0.6 : w * 0.44);
      grad.addColorStop(0, isClickNow ? 'rgba(255, 243, 176, 0.42)' : 'rgba(255, 110, 75, 0.28)');
      grad.addColorStop(1, 'rgba(6, 5, 14, 0.94)');
      targetCtx.fillStyle = grad;
      targetCtx.fillRect(0, 0, w, h);

      // Converging pixel speed-lines!
      const lineCount = isZoomed ? 26 : 16;
      targetCtx.save();
      targetCtx.translate(cx, cy);
      for (let i = 0; i < lineCount; i++) {
        const a = (i / lineCount) * Math.PI * 2;
        const inner = (isZoomed ? 105 : 54) + ((i * 19 + Math.floor(now / 55) * 11) % 22);
        const outer = Math.max(w, h);
        targetCtx.strokeStyle = isClickNow ? 'rgba(255, 243, 176, 0.42)' : 'rgba(255, 165, 80, 0.28)';
        targetCtx.lineWidth = isZoomed ? 2.5 : 1.5;
        targetCtx.beginPath();
        targetCtx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
        targetCtx.lineTo(Math.cos(a) * outer, Math.sin(a) * outer);
        targetCtx.stroke();
      }
      targetCtx.restore();

      const mockCat = {
        index: 3,
        profile: CAT_PROFILES[3],
        state: 'winding',
        progress: 0.94,
        vitality: 94,
        keyAngle: now * 0.0009,
        keyJitterAngle: Math.sin(now * 0.08) * 0.26,
        keyJitterX: Math.sin(now * 0.09) * 0.55,
        keyJitterY: Math.cos(now * 0.11) * 0.65,
        tailPhase: now * 0.036,
        clickFlash: flash,
        showVisualClick: true,
      };
      drawCat(targetCtx, cx - (isZoomed ? 12 : 6), cy + (isZoomed ? 14 : 6), scale, mockCat, now);

      // Hot steam puffs off the red-hot key
      for (let i = 0; i < 3; i++) {
        const ph = ((now * 0.0018 + i * 0.33) % 1);
        const sx = cx + (isZoomed ? 74 : 38) + Math.sin(ph * 8 + i) * 7;
        const sy = cy - ph * (isZoomed ? 62 : 34);
        targetCtx.fillStyle = `rgba(248, 250, 252, ${(1 - ph) * 0.55})`;
        const sz = isZoomed ? 7 : 4;
        targetCtx.fillRect(Math.round(sx), Math.round(sy), sz, sz);
      }

      if (isClickNow) {
        targetCtx.fillStyle = '#fff3b0';
        targetCtx.font = `900 ${isZoomed ? 22 : 14}px "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif`;
        targetCtx.textAlign = 'left';
        targetCtx.fillText('咔嚓! 松手!', cx + (isZoomed ? 86 : 46), cy - (isZoomed ? 74 : 38));
      }
    } else if (cueKey === 'overwind') {
      const st = getSnappedTheme();
      const grad = targetCtx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, st.bgTop);
      grad.addColorStop(1, st.bgBot);
      targetCtx.fillStyle = grad;
      targetCtx.fillRect(0, 0, w, h);

      // Industrial black/amber warning stripes across top trim!
      targetCtx.fillStyle = 'rgba(234, 179, 8, 0.30)';
      const stripeH = isZoomed ? 18 : 11;
      for (let sx = -24; sx < w + 32; sx += isZoomed ? 24 : 16) {
        targetCtx.beginPath();
        targetCtx.moveTo(sx, 0);
        targetCtx.lineTo(sx + (isZoomed ? 11 : 7), 0);
        targetCtx.lineTo(sx - (isZoomed ? 6 : 4), stripeH);
        targetCtx.lineTo(sx - (isZoomed ? 17 : 11), stripeH);
        targetCtx.closePath();
        targetCtx.fill();
      }

      // Cracks on top-right
      targetCtx.strokeStyle = st.crack;
      targetCtx.lineWidth = isZoomed ? 3 : 2;
      targetCtx.beginPath();
      targetCtx.moveTo(w, h * 0.22);
      targetCtx.lineTo(w - (isZoomed ? 46 : 24), h * 0.38);
      targetCtx.lineTo(w - (isZoomed ? 32 : 16), h * 0.54);
      targetCtx.lineTo(w - (isZoomed ? 74 : 38), h * 0.7);
      targetCtx.stroke();

      // Rising pixel gray smoke wisps!
      for (let i = 0; i < 4; i++) {
        const ph = ((now * 0.0012 + i * 0.25) % 1);
        const sx = cx + (i % 2 === 0 ? (isZoomed ? 36 : 18) : -(isZoomed ? 14 : 6)) + Math.sin(ph * 6.5 + i) * 11;
        const sy = cy - ph * (isZoomed ? 110 : 58);
        const sz = Math.round((isZoomed ? 11 : 6) + ph * (isZoomed ? 12 : 6));
        targetCtx.fillStyle = `rgba(176, 186, 200, ${(1 - ph) * 0.45})`;
        targetCtx.fillRect(Math.round(sx), Math.round(sy), sz, sz);
      }

      const mockCat = {
        index: 0,
        profile: CAT_PROFILES[0],
        state: 'snapped',
        progress: 0.45,
        vitality: 45,
        keyAngle: -now * 0.008,
        keyJitterAngle: 0,
        keyJitterX: 0,
        keyJitterY: 0,
        tailPhase: now * 0.0015,
        clickFlash: 0,
        showVisualClick: false,
      };
      drawCat(targetCtx, cx, cy + (isZoomed ? 8 : 4), scale, mockCat, now);

      targetCtx.fillStyle = '#fbbf24';
      targetCtx.font = `bold ${isZoomed ? 18 : 12}px "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif`;
      targetCtx.textAlign = 'left';
      targetCtx.fillText('⚠️ 活力→45', cx + (isZoomed ? 82 : 42), cy - (isZoomed ? 52 : 26));
    }
  }

  // --- Plan C + B Interactive 3-Card Flip Onboarding (气力牌 → 橘猫牌 → 双卡并排亲手扭发条) ---

  const CARD_DECK_W = 228;
  const CARD_DECK_H = 300;
  const CARD_DECK_CY = 214;
  const CARD_DECK_WAKE_STAND_SEC = 0.58;
  const CARD_DECK_WAKE_HOLD_SEC = 1.18;
  const CARD_DECK_STEP_TITLES = {
    1: '1/3 · 点击注入气力',
    2: '2/3 · 点击唤醒打盹猫猫',
    3: '3/3 · 长按右卡扭发条',
  };

  function setCardDeckBubble(text, duration = 1.8) {
    cardDeck.catCard.bubbleText = text || '';
    cardDeck.catCard.bubbleTimer = text ? duration : 0;
    cardDeck.catCard.bubbleMaxTimer = text ? duration : 0;
  }

  function clearCardDeckAutoAdvance() {
    if (cardDeck.autoAdvanceTimer) {
      clearTimeout(cardDeck.autoAdvanceTimer);
      cardDeck.autoAdvanceTimer = null;
    }
    cardDeck.catAdvancePending = false;
    cardDeck.catWakeTimer = 0;
  }

  function clearCardDeckRetryTimer() {
    if (cardDeck.retryTimer) {
      clearTimeout(cardDeck.retryTimer);
      cardDeck.retryTimer = null;
    }
  }

  function resetCardDeckWindingState(options = {}) {
    const keepBubble = Boolean(options && options.keepBubble);
    clearCardDeckRetryTimer();
    cardDeck.winding = false;
    cardDeck.completed = false;
    cardDeck.resultKind = null;
    cardDeck.holdSec = 0;
    cardDeck.progress = 0;
    cardDeck.stamina = 100;
    cardDeck.ghostStamina = 100;
    cardDeck.spentStamina = 0;
    cardDeck.vitality = 0;
    cardDeck.clickFlash = 0;
    cardDeck.ratchetAccum = 0;
    cardDeck.tier1Hit = false;
    cardDeck.tier2Hit = false;
    cardDeck.clickTriggered = false;
    cardDeck.clickElapsed = 0;
    cardDeck.hitstop = 0;
    cardDeck.shake = 0;
    cardDeck.orbSpawnAccum = 0;
    cardDeck.orbs = [];
    cardDeck.rings = [];
    cardDeck.floatCues = [];
    if (!keepBubble) {
      setCardDeckBubble('', 0);
    }
    syncCardOnboardingUI();
  }

  function spawnCardSparks(x, y, color, count = 12, speed = 135) {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const spd = speed * (0.45 + Math.random() * 0.85);
      cardDeck.sparks.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 24,
        size: 3 + Math.floor(Math.random() * 4),
        color,
        life: 1,
      });
    }
  }

  function spawnCardRing(x, y, color, maxRadius = 112) {
    cardDeck.rings.push({ x, y, radius: 16, maxRadius, color, life: 1 });
  }

  function spawnCardFloatCue(x, y, text, color, fontSize = 16) {
    cardDeck.floatCues.push({ x, y, vy: -34, text, color, fontSize, life: 1.35, maxLife: 1.35 });
  }

  function syncCardOnboardingUI() {
    if (!cardTutorialOverlayEl) return;
    const step = cardDeck.step;
    if (cardTutStepLabelEl) {
      if (step === 3 && cardDeck.completed) {
        const tier = getTierInfo(cardDeck.vitality);
        cardTutStepLabelEl.textContent = `3/3 · 上弦成功！${tier.badge} (${cardDeck.vitality} 活力)`;
      } else if (step === 2 && cardDeck.catAdvancePending) {
        cardTutStepLabelEl.textContent = '2/3 · 橘猫醒啦！准备扭发条…';
      } else {
        cardTutStepLabelEl.textContent = CARD_DECK_STEP_TITLES[step] || '';
      }
    }
    cardGearDots.forEach((dot) => {
      const ds = parseInt(dot.dataset.cardStep, 10);
      dot.classList.toggle('active', ds === step);
      dot.classList.toggle('done', ds < step || (ds === 3 && cardDeck.completed));
    });
    if (btnCardTutPrev) {
      btnCardTutPrev.classList.toggle('soft-hidden', step <= 1);
    }
    if (btnCardTutNext) {
      btnCardTutNext.classList.toggle('hidden', step >= 3);
    }
    const isStep3Done = step === 3 && cardDeck.completed;
    const isStep3Waiting = step === 3 && !cardDeck.completed;
    if (cardTutHoldHintEl) {
      const showGuidePill = isStep3Waiting && cardDeck.resultKind !== 'snapped';
      cardTutHoldHintEl.classList.toggle('hidden', !showGuidePill);
      const isReleaseNow = cardDeck.winding && cardDeck.clickTriggered;
      const isHoldingNow = cardDeck.winding && !cardDeck.clickTriggered;
      cardTutHoldHintEl.classList.toggle('is-holding', isHoldingNow);
      cardTutHoldHintEl.classList.toggle('is-release', isReleaseNow);
      // Keep text & width 100% static so the footer never shifts layout mid-hold!
      cardTutHoldHintEl.textContent = '长按右卡 / 空格 · 变红松手';
    }
    if (btnCardTutRetry) {
      btnCardTutRetry.classList.toggle('hidden', !isStep3Done || cardDeck.praisePending);
    }
    if (btnCardTutPractice) {
      // Seamless praise-to-breakout flow: player taps the flaming cat with 👍 directly instead of hunting a footer button!
      btnCardTutPractice.classList.add('hidden');
    }
    if (btnCardTutPlayNow) {
      btnCardTutPlayNow.classList.toggle('hidden', !isStep3Done || cardDeck.praisePending || tutorialOnlyMode);
    }
  }

  function openCardOnboarding() {
    dismissWelcomeScreen();
    stopActiveWindingSilently();
    clearTutorialRetryTimer();
    closeGuideModal();
    battle.leaveBattle();
    battleResultModalEl.classList.add('hidden');
    tutorial.active = false;
    tutorialBarEl.classList.add('hidden');
    pageMode = 'winding';
    viewMode = 'select';

    cardDeck.active = true;
    cardDeck.step = 1;
    cardDeck.maxVisited = 1;
    cardDeck.hoverTarget = null;
    clearCardDeckAutoAdvance();
    cardDeck.catAwake = false;
    cardDeck.catWakeAnim = 0;
    cardDeck.staminaChargeState = 'empty';
    cardDeck.staminaIntroVal = 0;
    cardDeck.staminaChargeTimer = 0;
    cardDeck.staminaPeakBurstFired = false;
    cardDeck.staminaCard = { x: 450, y: CARD_DECK_CY, scale: 0.92, rot: 0, alpha: 1, pulse: 0 };
    cardDeck.catCard = {
      x: 514,
      y: CARD_DECK_CY + 8,
      scale: 0.88,
      rot: 0.085,
      alpha: 0.34,
      flipPhase: 0,
      pokeBounce: 0,
      pokeCount: 0,
      bubbleText: '',
      bubbleTimer: 0,
      bubbleMaxTimer: 0,
    };
    cardDeck.bridgeAlpha = 0;
    cardDeck.sparks = [];
    cardDeck.praisePending = false;
    cardDeck.praiseTimer = 0;
    cardDeck.breakout = null;
    resetCardDeckWindingState();

    if (cardTutorialOverlayEl) {
      cardTutorialOverlayEl.classList.remove('hidden');
      cardTutorialOverlayEl.classList.remove('is-breakout');
    }
    audio.playCardFlip(1);
    syncCardOnboardingUI();
    syncPageFlowUI();
  }

  function closeCardOnboarding(destination = 'play') {
    if (!cardDeck.active) return;
    if (destination === 'practice' && !(cardDeck.breakout && cardDeck.breakout.active)) {
      startCardBreakoutCutscene(cardDeck.vitality || 135);
      return;
    }
    clearCardDeckAutoAdvance();
    clearCardDeckRetryTimer();
    cardDeck.active = false;
    cardDeck.winding = false;
    cardDeck.breakout = null;
    if (cardTutorialOverlayEl) {
      cardTutorialOverlayEl.classList.add('hidden');
      cardTutorialOverlayEl.classList.remove('is-breakout');
    }

    if (destination === 'practice') {
      startTenMouseTutorialBattle(cardDeck.vitality || 135);
      return;
    }

    if (tutorialOnlyMode) {
      returnToWelcomeScreen();
      return;
    }

    if (!audio.isPlaying) {
      audio.start();
      audio.setMuted(false);
      updateAudioButton();
    }
    resetRound(false, true);
    syncPageFlowUI();
    setTimingReadout('🎉 卡牌上手完成！点击任意一只猫（或按 1~4）放大上弦，开始第 1 关！', '#4ade80');
  }

  function setCardOnboardingStep(nextStep, options = {}) {
    const keepBubble = Boolean(options && options.keepBubble);
    const clamped = Math.max(1, Math.min(3, nextStep));
    if (clamped === cardDeck.step) return;
    clearCardDeckAutoAdvance();
    const dir = clamped > cardDeck.step ? 1 : -1;
    cardDeck.step = clamped;
    cardDeck.maxVisited = Math.max(cardDeck.maxVisited, clamped);
    cardDeck.winding = false;
    if (!keepBubble) {
      setCardDeckBubble('', 0);
    } else if (cardDeck.catCard.bubbleText) {
      // Let the wake-up meow fade smoothly as the card glides into Step 3 instead of hard-cutting
      cardDeck.catCard.bubbleTimer = Math.min(cardDeck.catCard.bubbleTimer, 0.65);
    }

    if (clamped === 1) {
      // If returning to Page 1 manually, reset to empty dark bar so the player can replay the fill!
      cardDeck.staminaChargeState = 'empty';
      cardDeck.staminaIntroVal = 0;
      cardDeck.staminaChargeTimer = 0;
      cardDeck.staminaPeakBurstFired = false;
      cardDeck.staminaCard.pulse = 0.5;
      cardDeck.catAwake = false;
      cardDeck.catWakeAnim = 0;
    } else if (clamped === 2) {
      // Ensure Card 1 shows full 100 rainbow bar once parked on the left
      cardDeck.staminaChargeState = 'full';
      cardDeck.staminaIntroVal = 100;
      // Reset to sleeping loaf so the player can wake the orange cat up cleanly!
      cardDeck.catAwake = false;
      cardDeck.catWakeAnim = 0;
      // Trigger dramatic 3D card flip reveal if coming from step 1!
      if (dir > 0) cardDeck.catCard.flipPhase = 0;
    } else if (clamped === 3) {
      cardDeck.staminaChargeState = 'full';
      cardDeck.staminaIntroVal = 100;
      cardDeck.catCard.flipPhase = 1;
      // Keep the cat awake & standing continuously from Step 2 -> Step 3 (if skipped straight from Step 2, smoothly stand up!)
      cardDeck.catAwake = true;
      resetCardDeckWindingState({ keepBubble });
      // Subtle celebratory spark when the two cards lock into the workbench!
      spawnCardSparks(450, CARD_DECK_CY, '#ffd166', 14, 120);
    }

    audio.playCardFlip(dir);
    syncCardOnboardingUI();
  }

  function pulseCardDeckStamina() {
    if (cardDeck.step === 1) {
      if (cardDeck.staminaChargeState === 'charging') return;
      clearCardDeckAutoAdvance();
      cardDeck.staminaChargeState = 'charging';
      cardDeck.staminaIntroVal = 0;
      cardDeck.staminaChargeTimer = 0;
      cardDeck.staminaPeakBurstFired = false;
      cardDeck.staminaCard.pulse = 0.65;
      audio.playStaminaChargeFill();
      spawnCardSparks(cardDeck.staminaCard.x - 68, cardDeck.staminaCard.y - 2, '#38bdf8', 10, 115);
      syncCardOnboardingUI();
      return;
    }
    cardDeck.staminaCard.pulse = 1;
    audio.playStaminaPulse();
    spawnCardSparks(cardDeck.staminaCard.x, cardDeck.staminaCard.y - 6, '#ffd166', 12, 130);
    spawnCardFloatCue(cardDeck.staminaCard.x, cardDeck.staminaCard.y - 166, '⚡ 100 气力就绪!', '#7dd3fc', 15);
  }

  function pokeCardDeckCat() {
    if (cardDeck.step === 2 && cardDeck.catAdvancePending) {
      // Deliberate second click after stand-up animation (>0.72s) advances immediately; rapid double-clicks are ignored
      if (cardDeck.catWakeTimer >= 0.72) {
        setCardOnboardingStep(3, { keepBubble: true });
      }
      return;
    }
    // Gentle card tap feedback on Step 2 so the cat's own sleep->stretch->stand-up animation reads crystal-clear!
    cardDeck.catCard.pokeBounce = cardDeck.step === 2 ? 0.28 : 1;
    cardDeck.catCard.pokeCount += 1;
    setCardDeckBubble('喵！快给我上发条！', 2.15);
    audio.playCatPoke();
    spawnCardRing(cardDeck.catCard.x, cardDeck.catCard.y - 6, '#ffd166', 112);
    spawnCardSparks(cardDeck.catCard.x - 40, cardDeck.catCard.y - 8, '#ffd166', 16, 138);

    // Click sleeping cat -> 4-beat wake-up stretch & stand-up (0.83s) + readable meow bubble (1.68s) -> glide to Step 3!
    if (cardDeck.step === 2) {
      clearCardDeckAutoAdvance();
      cardDeck.catAwake = true;
      cardDeck.catAdvancePending = true;
      cardDeck.catWakeTimer = 0;
      syncCardOnboardingUI();
    }
  }

  function praiseCardDeckCat() {
    if (
      !cardDeck.active ||
      cardDeck.step !== 3 ||
      !cardDeck.completed ||
      cardDeck.resultKind !== 'perfect' ||
      cardDeck.praisePending
    ) {
      return;
    }
    clearCardDeckRetryTimer();
    cardDeck.praisePending = true;
    cardDeck.praiseTimer = 0;
    cardDeck.catCard.pokeBounce = 1.0;
    setCardDeckBubble('哼哼~ 看我的！', 1.4);
    audio.playCatPoke();
    audio.playSkillReady();
    spawnCardRing(cardDeck.catCard.x, cardDeck.catCard.y - 8, '#ffd166', 136);
    spawnCardRing(cardDeck.catCard.x, cardDeck.catCard.y - 8, '#ff4d6d', 98);
    spawnCardSparks(cardDeck.catCard.x, cardDeck.catCard.y - 12, '#ffd166', 22, 185);
    spawnCardSparks(cardDeck.catCard.x, cardDeck.catCard.y - 12, '#f472b6', 14, 155);
    spawnCardFloatCue(cardDeck.catCard.x, cardDeck.catCard.y - 154, '👍 干得漂亮！❤️', '#ffd166', 19);
    syncCardOnboardingUI();
  }

  function startCardDeckWinding() {
    if (!cardDeck.active || cardDeck.step !== 3 || cardDeck.winding || cardDeck.praisePending) return;
    if (cardDeck.completed || cardDeck.resultKind === 'snapped' || cardDeck.resultKind === 'early') {
      resetCardDeckWindingState();
    }
    cardDeck.praisePending = false;
    cardDeck.praiseTimer = 0;
    clearCardDeckRetryTimer();
    cardDeck.winding = true;
    cardDeck.resultKind = null;
    cardDeck.holdSec = 0;
    cardDeck.progress = 0;
    cardDeck.stamina = 100;
    cardDeck.ghostStamina = 100;
    cardDeck.spentStamina = 0;
    cardDeck.vitality = 0;
    cardDeck.tier1Hit = false;
    cardDeck.tier2Hit = false;
    cardDeck.clickTriggered = false;
    cardDeck.clickElapsed = 0;
    cardDeck.ratchetAccum = 0;
    setCardDeckBubble('', 0);
    audio.playOnboardingRatchet(0);
    syncCardOnboardingUI();
  }

  function triggerCardDeckOverwind() {
    cardDeck.winding = false;
    cardDeck.resultKind = 'snapped';
    cardDeck.vitality = 45;
    cardDeck.hitstop = 0.085;
    cardDeck.shake = 12;
    setCardDeckBubble('哎呀拧滑牙啦！再试一次~', 2.4);
    audio.previewOverwind();
    spawnCardSparks(cardDeck.catCard.x, cardDeck.catCard.y - 10, '#f59e0b', 22, 190);
    spawnCardFloatCue(cardDeck.staminaCard.x, cardDeck.staminaCard.y - 82, `-${cardDeck.spentStamina} 气`, '#ff6b6b', 18);
    spawnCardFloatCue(cardDeck.catCard.x, cardDeck.catCard.y - 96, '⚠️ 过载滑牙！', '#fbbf24', 18);
    syncCardOnboardingUI();
    cardDeck.retryTimer = setTimeout(() => {
      if (cardDeck.active && cardDeck.step === 3 && cardDeck.resultKind === 'snapped') {
        resetCardDeckWindingState();
      }
    }, 1850);
  }

  function releaseCardDeckWinding() {
    if (!cardDeck.winding) return;
    cardDeck.winding = false;

    // Quick accidental tap (<0.22s): friendly nudge to hold down!
    if (cardDeck.holdSec < 0.22) {
      cardDeck.catCard.pokeBounce = 0.85;
      setCardDeckBubble('要长按住不放哦！', 1.6);
      cardDeck.stamina = 100;
      cardDeck.ghostStamina = 100;
      cardDeck.spentStamina = 0;
      cardDeck.vitality = 0;
      cardDeck.progress = 0;
      audio.playCatPoke();
      syncCardOnboardingUI();
      return;
    }

    const isPerfect = cardDeck.clickTriggered && cardDeck.clickElapsed <= 0.95;
    if (isPerfect) {
      cardDeck.resultKind = 'perfect';
      cardDeck.vitality = 135;
      cardDeck.clickFlash = 1.0;
      cardDeck.hitstop = 0.11;
      cardDeck.shake = 14;
      cardDeck.completed = true;
      setCardDeckBubble('喵！我要打十个！', 4.2);
      audio.playPerfectStop();
      spawnCardRing(cardDeck.catCard.x, cardDeck.catCard.y - 10, '#ff2e4c', 148);
      spawnCardRing(cardDeck.catCard.x, cardDeck.catCard.y - 10, '#ffd166', 112);
      spawnCardSparks(cardDeck.catCard.x, cardDeck.catCard.y - 10, '#ff2e4c', 26, 220);
      spawnCardSparks(cardDeck.catCard.x, cardDeck.catCard.y - 10, '#ffd166', 18, 175);
      spawnCardFloatCue(cardDeck.staminaCard.x, cardDeck.staminaCard.y - 68, `-${cardDeck.spentStamina} 气`, '#ffd166', 19);
      spawnCardFloatCue(cardDeck.catCard.x, cardDeck.catCard.y - 166, '🔥 咔嚓爆发 · 135 活力!', '#ff4d6d', 18);
    } else {
      // Early release (did NOT reach 🔥 猫力全开): do NOT complete Step 3 — encourage & let player retry!
      cardDeck.resultKind = 'early';
      cardDeck.vitality = Math.max(24, Math.round(cardDeck.progress * 100));
      cardDeck.hitstop = 0.065;
      cardDeck.shake = 7;
      cardDeck.completed = false;
      const tier = getTierInfo(cardDeck.vitality);
      audio.playSafeLock();
      spawnCardRing(cardDeck.catCard.x, cardDeck.catCard.y - 10, tier.accent, 118);
      spawnCardSparks(cardDeck.catCard.x, cardDeck.catCard.y - 10, tier.accent, 18, 165);
      spawnCardFloatCue(cardDeck.staminaCard.x, cardDeck.staminaCard.y - 68, `-${cardDeck.spentStamina} 气`, '#ffd166', 18);
      spawnCardFloatCue(cardDeck.catCard.x, cardDeck.catCard.y - 166, '✨ 松早啦！按到变红再松手！', '#fde68a', 17);
      setCardDeckBubble('差一点就火力全开啦！一直按到变红再松手~', 2.4);
      cardDeck.retryTimer = setTimeout(() => {
        if (cardDeck.active && cardDeck.step === 3 && cardDeck.resultKind === 'early') {
          resetCardDeckWindingState();
        }
      }, 1600);
    }

    syncCardOnboardingUI();
  }

  function updateCardOnboarding(dt, now) {
    if (!cardDeck.active) return;

    if (cardDeck.hitstop > 0) {
      cardDeck.hitstop = Math.max(0, cardDeck.hitstop - dt);
      return;
    }

    if (cardDeck.breakout && cardDeck.breakout.active) {
      updateCardBreakoutCutscene(dt, now);
      return;
    }

    cardDeck.shake = Math.max(0, cardDeck.shake - dt * 32);

    // Smooth target transforms per step (Plan C spatial continuity)
    let stTarget = { x: 450, y: CARD_DECK_CY, scale: 1.04, rot: 0, alpha: 1 };
    let catTarget = { x: 514, y: CARD_DECK_CY + 8, scale: 0.88, rot: 0.085, alpha: 0.34, flip: 0 };
    let bridgeTarget = 0;

    if (cardDeck.step === 2) {
      stTarget = { x: 196, y: CARD_DECK_CY + 8, scale: 0.78, rot: -0.075, alpha: 0.42 };
      catTarget = { x: 450, y: CARD_DECK_CY, scale: 1.04, rot: 0, alpha: 1, flip: 1 };
      bridgeTarget = 0;
    } else if (cardDeck.step === 3) {
      stTarget = { x: 214, y: CARD_DECK_CY, scale: 0.98, rot: 0, alpha: 1 };
      catTarget = { x: 686, y: CARD_DECK_CY, scale: 0.98, rot: 0, alpha: 1, flip: 1 };
      bridgeTarget = 1;
    }

    const ease = Math.min(1, dt * 10.5);
    const sCard = cardDeck.staminaCard;
    const cCard = cardDeck.catCard;

    sCard.x += (stTarget.x - sCard.x) * ease;
    sCard.y += (stTarget.y - sCard.y) * ease;
    sCard.scale += (stTarget.scale - sCard.scale) * ease;
    sCard.rot += (stTarget.rot - sCard.rot) * ease;
    sCard.alpha += (stTarget.alpha - sCard.alpha) * ease;
    sCard.pulse = Math.max(0, sCard.pulse - dt * 2.4);

    cCard.x += (catTarget.x - cCard.x) * ease;
    cCard.y += (catTarget.y - cCard.y) * ease;
    cCard.scale += (catTarget.scale - cCard.scale) * ease;
    cCard.rot += (catTarget.rot - cCard.rot) * ease;
    cCard.alpha += (catTarget.alpha - cCard.alpha) * ease;
    cCard.flipPhase += (catTarget.flip - cCard.flipPhase) * Math.min(1, dt * 15.5);
    cCard.pokeBounce = Math.max(0, cCard.pokeBounce - dt * 3.2);
    if (cCard.bubbleTimer > 0) {
      cCard.bubbleTimer = Math.max(0, cCard.bubbleTimer - dt);
      if (cCard.bubbleTimer <= 0) cCard.bubbleText = '';
    }

    cardDeck.bridgeAlpha += (bridgeTarget - cardDeck.bridgeAlpha) * ease;

    // Spin bridge transfer gears (idle slow creep -> high-speed whirr while winding!)
    const gearSpeed = cardDeck.winding ? 2.8 + cardDeck.progress * 9.5 : cardDeck.completed ? 1.8 : 0.7;
    cardDeck.transferGearAngle += dt * gearSpeed;

    // Step 1: 0 -> 100 Stamina Charge-Up Animation & Auto-Advance to Step 2!
    if (cardDeck.step === 1 && cardDeck.staminaChargeState === 'charging') {
      cardDeck.staminaChargeTimer += dt;
      const fillDur = 0.78;
      const holdAfterFill = 0.38;
      const t = Math.min(1, cardDeck.staminaChargeTimer / fillDur);
      const eased = 1 - Math.pow(1 - t, 1.5);
      cardDeck.staminaIntroVal = eased * 100;

      // Emit shimmering sparks from the advancing stamina bar leading edge!
      if (t < 1 && Math.random() < dt * 28) {
        const barW = 178 * sCard.scale;
        const tipX = sCard.x - barW / 2 + (cardDeck.staminaIntroVal / 100) * barW;
        const tipY = sCard.y - 2 * sCard.scale + (Math.random() - 0.5) * 26;
        spawnCardSparks(tipX, tipY, getStaminaEdgeColor(cardDeck.staminaIntroVal), 2, 78);
      }

      // Celebratory burst when reaching 100!
      if (t >= 1 && !cardDeck.staminaPeakBurstFired) {
        cardDeck.staminaPeakBurstFired = true;
        cardDeck.staminaIntroVal = 100;
        sCard.pulse = 1;
        spawnCardRing(sCard.x, sCard.y - 2, '#ffd166', 132);
        spawnCardSparks(sCard.x, sCard.y - 2, '#ffd166', 20, 175);
        spawnCardSparks(sCard.x, sCard.y - 2, '#4ade80', 12, 140);
        spawnCardFloatCue(sCard.x, sCard.y - 166, '⚡ 气力满格 100!', '#80ed99', 18);
      }

      // Auto-flip to Page 2 (Sleepy Cat) right after full glow!
      if (cardDeck.staminaChargeTimer >= fillDur + holdAfterFill) {
        cardDeck.staminaChargeState = 'full';
        setCardOnboardingStep(2);
      }
    }

    // Smoothly animate sleeping loaf -> standing alert cat transition!
    if (cardDeck.catAwake && cardDeck.catWakeAnim < 1) {
      cardDeck.catWakeAnim = Math.min(1, cardDeck.catWakeAnim + dt / CARD_DECK_WAKE_STAND_SEC);
    } else if (!cardDeck.catAwake && cardDeck.catWakeAnim > 0) {
      cardDeck.catWakeAnim = Math.max(0, cardDeck.catWakeAnim - dt / 0.32);
    }

    // Step 2: Cat Wake-Up Beat -> hold long enough to watch stand-up + read "喵！快给我上发条！" before gliding into Step 3
    if (cardDeck.step === 2 && cardDeck.catAdvancePending) {
      cardDeck.catWakeTimer += dt;
      if (cardDeck.catWakeTimer >= CARD_DECK_WAKE_HOLD_SEC) {
        setCardOnboardingStep(3, { keepBubble: true });
      }
    }

    // Step 3 Praise Beat: after clicking 👍 to encourage the flaming cat, flow seamlessly into 4th-wall Breakout!
    if (cardDeck.step === 3 && cardDeck.praisePending) {
      cardDeck.praiseTimer += dt;
      if (cardDeck.praiseTimer >= 0.48) {
        cardDeck.praisePending = false;
        cardDeck.praiseTimer = 0;
        startCardBreakoutCutscene(cardDeck.vitality || 135);
        return;
      }
    }

    // Step 3 Live Interactive Winding physics
    if (cardDeck.winding) {
      cardDeck.holdSec += dt;
      // Smooth 2.35s ramp to click sweet spot so players clearly savor Tier 1 -> Tier 2 -> Click!
      const rampDur = 2.35;
      const p = Math.min(1, cardDeck.holdSec / rampDur);
      cardDeck.progress = p;

      // Marginal cost curve: early cheap -> late faster drain (max ~58 stamina)
      const spent = Math.round(58 * Math.pow(p, 1.8));
      cardDeck.spentStamina = spent;
      cardDeck.stamina = Math.max(12, 100 - spent);
      cardDeck.vitality = Math.round(p * 100);

      // Key spins fast early, slows with torque near peak; tail accelerates exponentially
      const keySpin = Math.max(1.2, 14 - p * 11.2);
      cardDeck.keyAngle += dt * keySpin;
      cardDeck.tailPhase += dt * (4 + Math.pow(p, 2.2) * 26);

      // Rhythmic ascending clockwork ratchet ticks
      const tickInterval = Math.max(0.085, 0.21 - p * 0.11);
      cardDeck.ratchetAccum += dt;
      if (cardDeck.ratchetAccum >= tickInterval) {
        cardDeck.ratchetAccum -= tickInterval;
        audio.playOnboardingRatchet(p);
      }

      // Milestone bursts: Tier 1 (35) -> Tier 2 (75) -> Click! (1.0)
      if (!cardDeck.tier1Hit && cardDeck.vitality >= 35) {
        cardDeck.tier1Hit = true;
        audio.previewTierChime(1);
        spawnCardRing(cCard.x, cCard.y - 10, '#4ade80', 102);
        spawnCardSparks(cCard.x, cCard.y - 10, '#4ade80', 12, 130);
      }
      if (!cardDeck.tier2Hit && cardDeck.vitality >= 75) {
        cardDeck.tier2Hit = true;
        audio.previewTierChime(2);
        spawnCardRing(cCard.x, cCard.y - 10, '#c084fc', 124);
        spawnCardSparks(cCard.x, cCard.y - 10, '#c084fc', 16, 155);
      }
      if (!cardDeck.clickTriggered && p >= 0.995) {
        cardDeck.clickTriggered = true;
        cardDeck.clickElapsed = 0;
        cardDeck.clickFlash = 1;
        cardDeck.shake = 6;
        audio.previewClickSnap();
        spawnCardRing(cCard.x, cCard.y - 10, '#ff2e4c', 142);
        spawnCardRing(cCard.x, cCard.y - 10, '#fff3b0', 118);
        spawnCardSparks(cCard.x, cCard.y - 10, '#ff4d6d', 20, 175);
        syncCardOnboardingUI();
      }

      if (cardDeck.clickTriggered) {
        cardDeck.clickElapsed += dt;
        // Generous 0.95s red release window for newcomers; holding past triggers humorous snapped easter egg!
        if (cardDeck.clickElapsed > 0.95) {
          triggerCardDeckOverwind();
        }
      }

      // Spawn cross-card siphon orbs peeling off Left Card stamina bar -> Right Card cat key!
      const spawnRate = 18 + Math.pow(p, 1.8) * 34;
      cardDeck.orbSpawnAccum += dt * spawnRate;
      while (cardDeck.orbSpawnAccum >= 1) {
        cardDeck.orbSpawnAccum -= 1;
        cardDeck.orbs.push({
          t: 0,
          speed: 1.55 + p * 1.15 + Math.random() * 0.45,
          arcY: (Math.random() - 0.5) * 44,
          size: 4 + Math.floor(Math.random() * 4),
          color: p > 0.78 ? '#ff4d6d' : getStaminaEdgeColor(cardDeck.stamina),
        });
      }
    } else {
      // Smooth ghost stamina chase after release
      cardDeck.ghostStamina += (cardDeck.stamina - cardDeck.ghostStamina) * Math.min(1, dt * 4.5);
      cardDeck.clickFlash = Math.max(0, cardDeck.clickFlash - dt * 2.2);
      // Gentle idle animations
      if (cardDeck.resultKind === 'perfect') {
        cardDeck.keyAngle += dt * 4.2;
        cardDeck.tailPhase += dt * 11;
      } else if (cardDeck.resultKind === 'early') {
        cardDeck.keyAngle += dt * 2.2;
        cardDeck.tailPhase += dt * 6;
      } else if (cCard.pokeBounce > 0.01) {
        cardDeck.keyAngle += Math.sin(now * 0.04) * dt * 16 * cCard.pokeBounce;
        cardDeck.tailPhase += dt * 3.2;
      } else {
        cardDeck.tailPhase += dt * (cardDeck.catAwake ? 3.2 : 1.4);
      }

      // Subtle ambient guide motes across the bridge before the player holds on Step 3
      if (cardDeck.step === 3 && !cardDeck.completed && cardDeck.resultKind !== 'snapped') {
        cardDeck.orbSpawnAccum += dt * 3.2;
        while (cardDeck.orbSpawnAccum >= 1) {
          cardDeck.orbSpawnAccum -= 1;
          cardDeck.orbs.push({
            t: 0,
            speed: 0.72,
            arcY: (Math.random() - 0.5) * 16,
            size: 3.5,
            color: '#ffd166',
            ambient: true,
          });
        }
      }
    }

    // Update siphon orbs
    for (let i = cardDeck.orbs.length - 1; i >= 0; i--) {
      const o = cardDeck.orbs[i];
      o.t += dt * o.speed * (0.7 + o.t * 1.1);
      if (o.t >= 1) cardDeck.orbs.splice(i, 1);
    }

    // Update burst sparks
    for (let i = cardDeck.sparks.length - 1; i >= 0; i--) {
      const sp = cardDeck.sparks[i];
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vy += 240 * dt;
      sp.life -= dt * 2.1;
      if (sp.life <= 0) cardDeck.sparks.splice(i, 1);
    }

    // Update expanding rings
    for (let i = cardDeck.rings.length - 1; i >= 0; i--) {
      const r = cardDeck.rings[i];
      r.radius += (r.maxRadius - r.radius) * Math.min(1, dt * 9.5);
      r.life -= dt * 2.1;
      if (r.life <= 0) cardDeck.rings.splice(i, 1);
    }

    // Update floating cues
    for (let i = cardDeck.floatCues.length - 1; i >= 0; i--) {
      const fc = cardDeck.floatCues[i];
      fc.y += fc.vy * dt;
      fc.vy *= 0.96;
      fc.life -= dt;
      if (fc.life <= 0) cardDeck.floatCues.splice(i, 1);
    }
  }

  /**
   * Draws a collectible beveled indigo-and-brass card shell matching ART_STYLE.md Mother Plate B.
   */
  function drawOnboardingCardShell(cCtx, w, h, opts) {
    const {
      borderColor = '#d4a33a',
      outerGlow = 'rgba(255, 209, 102, 0.16)',
      spotlightColor = 'rgba(253, 230, 138, 0.16)',
      gearRot = 0,
      isMythic = false,
      isHovered = false,
    } = opts;
    const hw = w / 2;
    const hh = h / 2;
    const bevel = 12;

    // Soft drop shadow & tier aura
    cCtx.save();
    cCtx.shadowColor = isHovered ? 'rgba(255, 209, 102, 0.45)' : outerGlow;
    cCtx.shadowBlur = isMythic ? 28 : isHovered ? 22 : 16;
    cCtx.beginPath();
    cCtx.moveTo(-hw + bevel, -hh);
    cCtx.lineTo(hw - bevel, -hh);
    cCtx.lineTo(hw, -hh + bevel);
    cCtx.lineTo(hw, hh - bevel);
    cCtx.lineTo(hw - bevel, hh);
    cCtx.lineTo(-hw + bevel, hh);
    cCtx.lineTo(-hw, hh - bevel);
    cCtx.lineTo(-hw, -hh + bevel);
    cCtx.closePath();

    const bgGrad = cCtx.createLinearGradient(0, -hh, 0, hh);
    bgGrad.addColorStop(0, isMythic ? '#2d1428' : '#1b2038');
    bgGrad.addColorStop(0.55, isMythic ? '#201122' : '#15192e');
    bgGrad.addColorStop(1, '#101324');
    cCtx.fillStyle = bgGrad;
    cCtx.fill();
    cCtx.restore();

    // Clipped interior decorative layer (faint clockwork gear watermark + warm overhead spotlight cone)
    cCtx.save();
    cCtx.beginPath();
    cCtx.moveTo(-hw + bevel, -hh);
    cCtx.lineTo(hw - bevel, -hh);
    cCtx.lineTo(hw, -hh + bevel);
    cCtx.lineTo(hw, hh - bevel);
    cCtx.lineTo(hw - bevel, hh);
    cCtx.lineTo(-hw + bevel, hh);
    cCtx.lineTo(-hw, hh - bevel);
    cCtx.lineTo(-hw, -hh + bevel);
    cCtx.closePath();
    cCtx.clip();

    // Faint large clockwork gear watermark
    cCtx.globalAlpha = 0.08;
    drawPixelGear(cCtx, 0, -6, 66, 12, gearRot, '#94a3b8', '#15192e');
    cCtx.globalAlpha = 1;

    // Overhead warm spotlight cone
    const coneGrad = cCtx.createRadialGradient(0, -hh + 18, 6, 0, -10, h * 0.65);
    coneGrad.addColorStop(0, spotlightColor);
    coneGrad.addColorStop(1, 'rgba(0,0,0,0)');
    cCtx.fillStyle = coneGrad;
    cCtx.fillRect(-hw, -hh, w, h);
    cCtx.restore();

    // Outer beveled iron-box frame + inner brass double trim
    cCtx.beginPath();
    cCtx.moveTo(-hw + bevel, -hh);
    cCtx.lineTo(hw - bevel, -hh);
    cCtx.lineTo(hw, -hh + bevel);
    cCtx.lineTo(hw, hh - bevel);
    cCtx.lineTo(hw - bevel, hh);
    cCtx.lineTo(-hw + bevel, hh);
    cCtx.lineTo(-hw, hh - bevel);
    cCtx.lineTo(-hw, -hh + bevel);
    cCtx.closePath();
    cCtx.strokeStyle = borderColor;
    cCtx.lineWidth = isMythic || isHovered ? 3 : 2.4;
    cCtx.stroke();

    // Inner recessed hairline
    const pad = 5;
    cCtx.strokeStyle = 'rgba(255, 224, 130, 0.32)';
    cCtx.lineWidth = 1;
    cCtx.strokeRect(-hw + pad, -hh + pad, w - pad * 2, h - pad * 2);

    // Four corner brass rivets
    const rivets = [
      [-hw + 11, -hh + 11],
      [hw - 11, -hh + 11],
      [-hw + 11, hh - 11],
      [hw - 11, hh - 11],
    ];
    rivets.forEach(([rx, ry]) => {
      cCtx.fillStyle = '#0f1222';
      cCtx.fillRect(rx - 3, ry - 3, 6, 6);
      cCtx.fillStyle = '#facc15';
      cCtx.fillRect(rx - 2, ry - 2, 4, 4);
    });
  }

  function drawOnboardingCardBack(cCtx, w, h, now) {
    drawOnboardingCardShell(cCtx, w, h, {
      borderColor: '#7c6533',
      outerGlow: 'rgba(15, 23, 42, 0.5)',
      spotlightColor: 'rgba(250, 204, 21, 0.08)',
      gearRot: now * 0.00025,
    });
    // Central ornate brass gear emblem
    drawPixelGear(cCtx, 0, -4, 34, 10, now * 0.0005, '#b88a32', '#171b30');
    drawPixelGear(cCtx, 0, -4, 15, 6, -now * 0.0009, '#ffd166', '#171b30');
    cCtx.textAlign = 'center';
    cCtx.font = 'bold 12px "PingFang SC", "Microsoft YaHei", sans-serif';
    cCtx.fillStyle = 'rgba(255, 209, 102, 0.65)';
    cCtx.fillText('🐾 WINDING CAT', 0, 74);
  }

  function drawStaminaOnboardingCard(cCtx, now) {
    const sCard = cardDeck.staminaCard;
    const isStep1 = cardDeck.step === 1;
    const isStep3 = cardDeck.step === 3;
    const isHovered = isStep1 && cardDeck.hoverTarget === 'stamina';
    const isIntroEmpty = isStep1 && cardDeck.staminaChargeState === 'empty';
    const isIntroCharging = isStep1 && cardDeck.staminaChargeState === 'charging';
    const staminaPct = isStep3 ? cardDeck.stamina : isStep1 ? cardDeck.staminaIntroVal : 100;
    const ghostPct = isStep3 ? cardDeck.ghostStamina : staminaPct;
    const drainIntensity = cardDeck.winding ? cardDeck.progress : 0;

    cCtx.save();
    cCtx.globalAlpha = sCard.alpha;
    const jitterX = cardDeck.winding && drainIntensity > 0.5 ? (Math.random() - 0.5) * 3.5 * drainIntensity : 0;
    const jitterY = cardDeck.winding && drainIntensity > 0.5 ? (Math.random() - 0.5) * 2.5 * drainIntensity : 0;
    const liftY = isHovered ? -4 : 0;
    const pulseScale = 1 + Math.sin(sCard.pulse * Math.PI) * 0.045;
    cCtx.translate(sCard.x + jitterX, sCard.y + liftY + jitterY);
    cCtx.rotate(sCard.rot);
    cCtx.scale(sCard.scale * pulseScale, sCard.scale * pulseScale);

    const borderCol = cardDeck.winding
      ? (drainIntensity > 0.72 ? '#ff4d6d' : '#ffd166')
      : isIntroCharging
      ? '#ffd166'
      : isIntroEmpty
      ? (isHovered ? '#ffd166' : '#64748b')
      : isStep3 && cardDeck.completed
      ? '#4ade80'
      : '#d4a33a';

    drawOnboardingCardShell(cCtx, CARD_DECK_W, CARD_DECK_H, {
      borderColor: borderCol,
      outerGlow: cardDeck.winding || isIntroCharging
        ? 'rgba(255, 196, 66, 0.45)'
        : isIntroEmpty
        ? 'rgba(148, 163, 184, 0.16)'
        : 'rgba(56, 189, 248, 0.24)',
      spotlightColor: isIntroEmpty ? 'rgba(148, 163, 184, 0.08)' : 'rgba(125, 211, 252, 0.16)',
      gearRot: now * (isIntroCharging ? 0.0022 : 0.00035),
      isHovered,
    });

    const hw = CARD_DECK_W / 2;
    const hh = CARD_DECK_H / 2;

    // Top Header
    cCtx.textAlign = 'left';
    cCtx.font = 'bold 14px "PingFang SC", "Microsoft YaHei", sans-serif';
    cCtx.fillStyle = isIntroEmpty ? '#cbd5e1' : '#ffd166';
    cCtx.fillText('⚡ 气力牌', -hw + 18, -hh + 30);

    // Live numeric readout pill
    cCtx.textAlign = 'right';
    cCtx.font = '900 18px "PingFang SC", "Microsoft YaHei", sans-serif';
    cCtx.fillStyle =
      staminaPct <= 0.5
        ? '#64748b'
        : staminaPct >= 50
        ? '#80ed99'
        : staminaPct >= 25
        ? '#fde047'
        : '#ff6b6b';
    cCtx.fillText(`${Math.round(staminaPct)}`, hw - 18, -hh + 31);

    // Sculptural Breathing 4-Tier Stamina Chamber (centered hero bar)
    const barW = 178;
    const barH = 44;
    const barX = -barW / 2;
    const barY = -24;
    const breathY = cardDeck.winding || isIntroEmpty ? 1 : 1 + Math.sin(now * 0.004) * 0.045;

    cCtx.save();
    cCtx.translate(0, barY + barH / 2);
    cCtx.scale(1, breathY);

    // Outer recessed dark/black metal track
    cCtx.fillStyle = isIntroEmpty ? '#07070f' : '#0c0d1b';
    cCtx.fillRect(-barW / 2 - 4, -barH / 2 - 4, barW + 8, barH + 8);
    cCtx.strokeStyle = cardDeck.winding || isIntroCharging ? '#ffd166' : isIntroEmpty ? '#475569' : '#525982';
    cCtx.lineWidth = 2;
    cCtx.strokeRect(-barW / 2 - 4, -barH / 2 - 4, barW + 8, barH + 8);

    // Ghost receding trail
    const ghostW = Math.round((ghostPct / 100) * barW);
    if (ghostW > 0 && isStep3) {
      cCtx.fillStyle = 'rgba(255, 190, 92, 0.55)';
      cCtx.fillRect(-barW / 2, -barH / 2, ghostW, barH);
    }

    // Active 4-tier color gradient fill
    const fillW = Math.round((staminaPct / 100) * barW);
    const fillGrad = cCtx.createLinearGradient(-barW / 2, 0, barW / 2, 0);
    if (staminaPct >= 75) {
      fillGrad.addColorStop(0, '#38bdf8');
      fillGrad.addColorStop(0.28, '#4ade80');
      fillGrad.addColorStop(0.55, '#facc15');
      fillGrad.addColorStop(0.8, '#fb7185');
      fillGrad.addColorStop(1, '#c084fc');
    } else if (staminaPct >= 50) {
      fillGrad.addColorStop(0, '#22d3ee');
      fillGrad.addColorStop(0.6, '#4ade80');
      fillGrad.addColorStop(1, '#a3e635');
    } else if (staminaPct >= 25) {
      fillGrad.addColorStop(0, '#d97706');
      fillGrad.addColorStop(0.6, '#f59e0b');
      fillGrad.addColorStop(1, '#fde047');
    } else {
      fillGrad.addColorStop(0, '#b91c1c');
      fillGrad.addColorStop(0.6, '#ef4444');
      fillGrad.addColorStop(1, '#f97316');
    }
    if (fillW > 0) {
      cCtx.fillStyle = fillGrad;
      cCtx.fillRect(-barW / 2, -barH / 2, fillW, barH);

      // Animated glossy pixel sheen sweeping across the bar
      cCtx.save();
      cCtx.beginPath();
      cCtx.rect(-barW / 2, -barH / 2, fillW, barH);
      cCtx.clip();
      const sheenX = -barW / 2 - 40 + (((now * (cardDeck.winding || isIntroCharging ? 0.24 : 0.09)) % 1) * (barW + 80));
      const sheenGrad = cCtx.createLinearGradient(sheenX, 0, sheenX + 36, 0);
      sheenGrad.addColorStop(0, 'rgba(255,255,255,0)');
      sheenGrad.addColorStop(0.5, 'rgba(255,255,255,0.42)');
      sheenGrad.addColorStop(1, 'rgba(255,255,255,0)');
      cCtx.fillStyle = sheenGrad;
      cCtx.fillRect(sheenX, -barH / 2, 36, barH);

      // Top highlight strip
      cCtx.fillStyle = 'rgba(255,255,255,0.28)';
      cCtx.fillRect(-barW / 2, -barH / 2, fillW, 5);
      cCtx.restore();

      // Glowing active tip when draining or charging!
      if (cardDeck.winding || (isIntroCharging && staminaPct < 99.5)) {
        cCtx.fillStyle = '#fff3b0';
        cCtx.fillRect(-barW / 2 + fillW - 3, -barH / 2 - 2, 5, barH + 4);
      }
    }

    // 25 / 50 / 75 segment ticks
    [0.25, 0.5, 0.75].forEach((mk) => {
      cCtx.fillStyle = isIntroEmpty ? 'rgba(71, 85, 105, 0.45)' : 'rgba(12, 13, 27, 0.65)';
      cCtx.fillRect(Math.round(-barW / 2 + barW * mk), -barH / 2, 2, barH);
    });
    cCtx.restore();

    // Spent / Intro status label under bar
    cCtx.textAlign = 'center';
    if (isStep3 && cardDeck.spentStamina > 0) {
      cCtx.font = 'bold 13px "PingFang SC", "Microsoft YaHei", sans-serif';
      cCtx.fillStyle = '#ffd166';
      cCtx.fillText(`⚡ 已消耗 -${cardDeck.spentStamina} 气力`, 0, 48);
    } else if (isIntroEmpty) {
      cCtx.font = 'bold 12.5px "PingFang SC", "Microsoft YaHei", sans-serif';
      cCtx.fillStyle = '#94a3b8';
      cCtx.fillText('当前气力为空 · 点击充能', 0, 48);
    } else if (isIntroCharging) {
      cCtx.font = 'bold 13px "PingFang SC", "Microsoft YaHei", sans-serif';
      cCtx.fillStyle = '#ffd166';
      cCtx.fillText(staminaPct >= 99.5 ? '✨ 气力满格！' : '⚡ 正在蓄满气力…', 0, 48);
    } else {
      cCtx.font = 'bold 12.5px "PingFang SC", "Microsoft YaHei", sans-serif';
      cCtx.fillStyle = '#cbd5e1';
      cCtx.fillText('每回合全队共享燃料', 0, 48);
    }

    // Bottom tactile hint (kept calm & static during Step 3 winding so player focus stays locked on Right Cat Card!)
    cCtx.font = 'bold 11.5px "PingFang SC", "Microsoft YaHei", sans-serif';
    cCtx.fillStyle = isStep1 ? '#fde68a' : '#94a3b8';
    cCtx.fillText(
      isStep1
        ? isIntroEmpty
          ? '👆 点击卡牌 · 蓄满 100 气力'
          : '✨ 气力已就绪 · 即将翻页…'
        : isStep3
        ? cardDeck.completed
          ? '✨ 气力已送达猫猫！'
          : '耗气注入右卡 ➡'
        : '待连接燃料',
      0,
      hh - 20
    );

    cCtx.restore();
  }


  function drawCatOnboardingCard(cCtx, now) {
    const cCard = cardDeck.catCard;
    const isStep2 = cardDeck.step === 2;
    const isStep3 = cardDeck.step === 3;
    const isHovered = (isStep2 || isStep3) && cardDeck.hoverTarget === 'cat';

    // 3D horizontal card-flip squash! flipPhase 0 -> 0.5 shows card back, 0.5 -> 1 shows face up!
    const flipCos = Math.cos((1 - cCard.flipPhase) * Math.PI);
    const showingBack = flipCos < 0;
    const scaleX = Math.max(0.04, Math.abs(flipCos));

    const isSnapped = isStep3 && cardDeck.resultKind === 'snapped';
    const isStep2Awake = isStep2 && cardDeck.catAdvancePending;
    const isCardCatAwake = cardDeck.catAwake && cardDeck.catWakeAnim > 0.15;
    const isStep3Ready = isStep3 && !isSnapped && !cardDeck.winding && !cardDeck.completed && cardDeck.catAwake;
    const isRedPeak = isStep3 && cardDeck.winding && cardDeck.clickTriggered;
    const vit = isStep3 ? cardDeck.vitality : 0;
    const pyramidVit = isRedPeak ? 135 : vit;
    const tier = getTierInfo(vit);
    const isMythic = !isSnapped && (vit >= 110 || isRedPeak);
    const borderCol = isSnapped
      ? '#f59e0b'
      : isMythic
      ? '#ff2e4c'
      : vit >= 75
      ? '#c084fc'
      : vit >= 35
      ? '#4ade80'
      : isStep2Awake || isStep3Ready || isHovered
      ? '#ffd166'
      : '#9b7b38';

    cCtx.save();
    cCtx.globalAlpha = cCard.alpha;
    const liftY = isHovered && !cardDeck.winding ? -5 : 0;
    const pokeScaleX = 1 + Math.sin(cCard.pokeBounce * Math.PI * 2) * 0.08 * cCard.pokeBounce;
    const pokeScaleY = 1 - Math.sin(cCard.pokeBounce * Math.PI * 2) * 0.08 * cCard.pokeBounce;
    const windJitterX = cardDeck.winding && cardDeck.progress > 0.55 ? (Math.random() - 0.5) * 4 * cardDeck.progress : 0;
    const windJitterY = cardDeck.winding && cardDeck.progress > 0.55 ? (Math.random() - 0.5) * 3 * cardDeck.progress : 0;

    cCtx.translate(cCard.x + windJitterX, cCard.y + liftY + windJitterY);
    cCtx.rotate(cCard.rot);
    cCtx.scale(cCard.scale * scaleX * pokeScaleX, cCard.scale * pokeScaleY);

    if (showingBack) {
      drawOnboardingCardBack(cCtx, CARD_DECK_W, CARD_DECK_H, now);
      cCtx.restore();
      return;
    }

    const isCatSleeping = !isSnapped && vit <= 0 && !isCardCatAwake && !(isStep3 && cardDeck.winding);
    drawOnboardingCardShell(cCtx, CARD_DECK_W, CARD_DECK_H, {
      borderColor: borderCol,
      outerGlow: isMythic
        ? 'rgba(255, 46, 76, 0.55)'
        : vit >= 75
        ? 'rgba(192, 132, 252, 0.42)'
        : vit >= 35
        ? 'rgba(74, 222, 128, 0.35)'
        : isStep2Awake
        ? 'rgba(255, 209, 102, 0.36)'
        : isStep3Ready
        ? 'rgba(255, 209, 102, 0.28)'
        : isCatSleeping
        ? 'rgba(147, 197, 253, 0.16)'
        : 'rgba(255, 209, 102, 0.22)',
      spotlightColor: isMythic
        ? 'rgba(255, 77, 109, 0.28)'
        : isStep2Awake || isStep3Ready
        ? 'rgba(253, 230, 138, 0.26)'
        : isCatSleeping
        ? 'rgba(147, 197, 253, 0.14)'
        : 'rgba(253, 230, 138, 0.22)',
      gearRot: now * (cardDeck.winding ? 0.0022 : isCatSleeping ? 0.00012 : 0.00035),
      isMythic,
      isHovered,
    });

    const hw = CARD_DECK_W / 2;
    const hh = CARD_DECK_H / 2;

    // Top-left tank badge + cat name
    cCtx.textAlign = 'left';
    cCtx.font = 'bold 13.5px "PingFang SC", "Microsoft YaHei", sans-serif';
    cCtx.fillStyle = '#f8fafc';
    cCtx.fillText('🛡️ 铁皮橘猫', -hw + 16, -hh + 29);

    // Top-right state pill
    const badgeText = isSnapped
      ? '⚠️ 过载故障'
      : isRedPeak
      ? '🔴 变红！松手！'
      : isStep2Awake
      ? cardDeck.catWakeAnim < 0.85
        ? '🐾 伸个懒腰…'
        : '🐾 0档·苏醒'
      : isStep3Ready
      ? '🐾 0档·待上弦'
      : tier.badge;
    const badgeColor = isSnapped
      ? '#fbbf24'
      : isRedPeak
      ? '#ff4d6d'
      : isStep2Awake || isStep3Ready
      ? '#ffd166'
      : vit > 0
      ? tier.accent
      : '#94a3b8';
    cCtx.textAlign = 'right';
    cCtx.font = 'bold 11.5px "PingFang SC", "Microsoft YaHei", sans-serif';
    cCtx.fillStyle = badgeColor;
    cCtx.fillText(badgeText, hw - 16, -hh + 29);

    // Miniature Wooden Pedestal & Contact Shadow
    cCtx.fillStyle = '#3b261d';
    cCtx.fillRect(-74, 28, 118, 13);
    cCtx.fillStyle = '#5c3b2c';
    cCtx.fillRect(-72, 28, 114, 4);
    cCtx.fillStyle = 'rgba(10, 12, 26, 0.55)';
    cCtx.beginPath();
    cCtx.ellipse(-15, 28, 40, 8, 0, 0, Math.PI * 2);
    cCtx.fill();

    // Live Pixel Orange Cat
    const catState = !isStep3
      ? 'idle'
      : cardDeck.winding
      ? 'winding'
      : cardDeck.resultKind === 'perfect'
      ? 'perfect'
      : cardDeck.resultKind === 'snapped'
      ? 'snapped'
      : cardDeck.completed
      ? 'locked'
      : 'idle';

    const mockCat = {
      index: 1,
      profile: CAT_PROFILES[1], // 铁皮橘猫
      state: catState,
      progress: isStep3 ? cardDeck.progress : 0,
      vitality: vit,
      wakeProgress: cardDeck.catWakeAnim,
      alreadyAwake: cardDeck.catAwake,
      keyAngle: cardDeck.keyAngle,
      keyJitterAngle:
        cardDeck.winding && cardDeck.progress > 0.5
          ? Math.sin(now * 0.08) * 0.24
          : cCard.pokeBounce > 0.01
          ? Math.sin(now * 0.05) * 0.35 * cCard.pokeBounce
          : 0,
      keyJitterX: 0,
      keyJitterY: 0,
      tailPhase: cardDeck.tailPhase,
      clickFlash: cardDeck.clickFlash,
      showVisualClick: true,
    };

    const catDrawX = -16;
    const catDrawY = -2;
    drawCat(cCtx, catDrawX, catDrawY, 4.75, mockCat, now);

    // Step 2 Special Visuals: Sleepy floating Zzz above cat head (disappears immediately when woken!)
    if (isStep2 && !isStep2Awake) {
      for (let i = 0; i < 3; i++) {
        const zPh = ((now * 0.00055 + i * 0.33) % 1);
        const zx = catDrawX + 18 + Math.sin(zPh * 5 + i) * 7 + i * 6;
        const zy = catDrawY - 46 - zPh * 26;
        cCtx.globalAlpha = cCard.alpha * (1 - zPh) * 0.85;
        cCtx.fillStyle = '#93c5fd';
        cCtx.font = `bold ${10 + i * 2}px monospace`;
        cCtx.textAlign = 'center';
        cCtx.fillText('Z', zx, zy);
      }
      cCtx.globalAlpha = cCard.alpha;
    }

    // Right-side 13-Step Crescendo Rarity Pyramid (Mother Plate B signature! Lights up crimson RED at peak!)
    drawRarityPyramid(cCtx, hw - 18, 44, 46, 114, pyramidVit, isSnapped, now, 1);

    // Vitality Numeral & 3 Interlocking Pixel Gear Sockets at bottom!
    cCtx.textAlign = 'center';
    cCtx.font = '900 22px "PingFang SC", "Microsoft YaHei", sans-serif';
    cCtx.fillStyle = isSnapped ? '#fbbf24' : vit > 0 ? tier.accent : '#64748b';
    cCtx.fillText(`${vit}`, 0, 78);

    drawGearSockets(cCtx, 0, 106, vit, isSnapped, now);

    // Bottom contextual prompt on card face
    cCtx.font = 'bold 11.5px "PingFang SC", "Microsoft YaHei", sans-serif';
    if (isStep2) {
      if (isStep2Awake) {
        cCtx.fillStyle = '#86efac';
        cCtx.fillText('✨ 醒啦！即将开始扭发条…', 0, hh - 16);
        const wakeP = Math.max(0, Math.min(1, cardDeck.catWakeTimer / CARD_DECK_WAKE_HOLD_SEC));
        const progW = CARD_DECK_W - 44;
        cCtx.fillStyle = 'rgba(148, 163, 184, 0.24)';
        cCtx.fillRect(-progW / 2, hh - 7, progW, 3);
        cCtx.fillStyle = '#ffd166';
        cCtx.fillRect(-progW / 2, hh - 7, progW * wakeP, 3);
      } else {
        cCtx.fillStyle = '#fde68a';
        cCtx.fillText('点击打盹橘猫', 0, hh - 16);
      }
    } else if (isStep3) {
      if (!cardDeck.completed) {
        // Single fixed-position, fixed-width action directive pill right at the bottom of the cat card:
        // Zero layout shift between Waiting -> Holding -> RED Release!
        const pillW = CARD_DECK_W - 28;
        const pillH = 24;
        const pillX = -pillW / 2;
        const pillY = hh - 31;
        const relPulse = isRedPeak ? 1 + Math.sin(now * 0.025) * 0.035 : 1;

        cCtx.save();
        cCtx.translate(0, pillY + pillH / 2);
        cCtx.scale(relPulse, relPulse);
        cCtx.translate(0, -(pillY + pillH / 2));

        cCtx.fillStyle = isRedPeak
          ? 'rgba(190, 18, 60, 0.96)'
          : cardDeck.winding
          ? 'rgba(18, 56, 36, 0.92)'
          : 'rgba(42, 34, 18, 0.88)';
        cCtx.fillRect(pillX, pillY, pillW, pillH);
        cCtx.strokeStyle = isRedPeak ? '#fff3b0' : cardDeck.winding ? '#4ade80' : '#ffd166';
        cCtx.lineWidth = isRedPeak ? 2 : 1.5;
        cCtx.strokeRect(pillX, pillY, pillW, pillH);

        cCtx.font = 'bold 11.5px "PingFang SC", "Microsoft YaHei", sans-serif';
        cCtx.fillStyle = isRedPeak ? '#fff3b0' : cardDeck.winding ? '#bbf7d0' : '#fde68a';
        const directiveText = isRedPeak
          ? '🖐️ 变红了！立刻松手！'
          : cardDeck.winding
          ? '✊ 一直按紧！不要松手'
          : cardDeck.resultKind === 'early'
          ? '✊ 松早啦！按到变红再松手'
          : isSnapped
          ? '⚠️ 晚松滑牙！变红立刻松手'
          : '✊ 一直按紧 · 变红松手';
        cCtx.fillText(directiveText, 0, pillY + 16);
        cCtx.restore();
      } else {
        // Step 3 completed -> Single-focus glowing Praise CTA right in the card bottom slot!
        const pillW = CARD_DECK_W - 24;
        const pillH = 24;
        const pillX = -pillW / 2;
        const pillY = hh - 30;
        const praisePulse = cardDeck.praisePending ? 1.06 : 1 + Math.sin(now * 0.01) * 0.03;
        cCtx.save();
        cCtx.translate(0, pillY + pillH / 2);
        cCtx.scale(praisePulse, praisePulse);
        cCtx.translate(0, -(pillY + pillH / 2));
        cCtx.fillStyle = cardDeck.praisePending ? 'rgba(190, 18, 60, 0.94)' : 'rgba(54, 34, 14, 0.92)';
        cCtx.fillRect(pillX, pillY, pillW, pillH);
        cCtx.strokeStyle = cardDeck.praisePending ? '#fff3b0' : '#ffd166';
        cCtx.lineWidth = 1.8;
        cCtx.strokeRect(pillX, pillY, pillW, pillH);
        cCtx.font = 'bold 11.5px "PingFang SC", "Microsoft YaHei", sans-serif';
        cCtx.fillStyle = '#fff3b0';
        cCtx.fillText(cardDeck.praisePending ? '❤️ 猫猫干劲爆棚！' : '👍 点击给猫猫点赞鼓励！', 0, pillY + 16);
        cCtx.restore();
      }
    }

    // Cute pixel comic speech bubble when poked or nudged!
    if (cCard.bubbleText && cCard.bubbleTimer > 0) {
      const bMax = Math.max(0.5, cCard.bubbleMaxTimer || cCard.bubbleTimer);
      const bAge = Math.max(0, bMax - cCard.bubbleTimer);
      let popScale = 1;
      if (bAge < 0.18) {
        const t = bAge / 0.18;
        const c1 = 1.70158;
        const c3 = c1 + 1;
        const eased = 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
        popScale = 0.55 + 0.45 * eased;
      }
      const bAlpha = Math.min(1, cCard.bubbleTimer / 0.4);
      cCtx.save();
      cCtx.globalAlpha = cCard.alpha * bAlpha;
      const fontSize = cCard.bubbleText.length > 12 ? 11 : 12;
      cCtx.font = `bold ${fontSize}px "PingFang SC", "Microsoft YaHei", sans-serif`;
      const textW = cCtx.measureText(cCard.bubbleText).width;
      const bw = Math.min(CARD_DECK_W - 20, Math.max(108, Math.ceil(textW) + 24));
      const bh = 30;
      const bx = -bw / 2;
      const by = -hh + 42;
      const tailX = -16;
      const anchorY = by + bh;

      cCtx.translate(tailX, anchorY);
      cCtx.scale(popScale, popScale);
      cCtx.translate(-tailX, -anchorY);

      // Subtle comic drop shadow
      cCtx.fillStyle = 'rgba(10, 12, 26, 0.36)';
      cCtx.fillRect(bx + 2, by + 3, bw, bh);

      // Speech bubble body
      cCtx.fillStyle = '#fffbeb';
      cCtx.fillRect(bx, by, bw, bh);
      cCtx.strokeStyle = '#141626';
      cCtx.lineWidth = 2;
      cCtx.strokeRect(bx, by, bw, bh);

      // Downward speech tail pointing cleanly at the cat's head
      cCtx.fillStyle = '#fffbeb';
      cCtx.beginPath();
      cCtx.moveTo(tailX - 5, by + bh - 1);
      cCtx.lineTo(tailX + 5, by + bh - 1);
      cCtx.lineTo(tailX, by + bh + 7);
      cCtx.closePath();
      cCtx.fill();
      cCtx.strokeStyle = '#141626';
      cCtx.lineWidth = 2;
      cCtx.beginPath();
      cCtx.moveTo(tailX - 5, by + bh);
      cCtx.lineTo(tailX, by + bh + 7);
      cCtx.lineTo(tailX + 5, by + bh);
      cCtx.stroke();

      cCtx.fillStyle = '#141626';
      cCtx.textAlign = 'center';
      cCtx.fillText(cCard.bubbleText, 0, by + 19);
      cCtx.restore();
    }

    cCtx.restore();
  }


  function drawCrossCardEnergyBridge(cCtx, now) {
    if (cardDeck.bridgeAlpha <= 0.02) return;
    const sCard = cardDeck.staminaCard;
    const cCard = cardDeck.catCard;
    const bAlpha = cardDeck.bridgeAlpha;

    // Start anchor: live receding right edge of Left Card's stamina bar!
    const barW = 178 * sCard.scale;
    const barLeft = sCard.x - barW / 2;
    const liveTipX = barLeft + (cardDeck.stamina / 100) * barW;
    const startX = cardDeck.winding ? liveTipX : sCard.x + (CARD_DECK_W * sCard.scale) / 2 - 4;
    const startY = sCard.y - 2 * sCard.scale;

    // End anchor: orange cat's brass wind-up key on Right Card!
    const endX = cCard.x - 50 * cCard.scale;
    const endY = cCard.y + 2 * cCard.scale;

    const midX = (startX + endX) / 2;
    const midY = (startY + endY) / 2 - 12;

    cCtx.save();
    cCtx.globalAlpha = bAlpha;

    // 1. Dashed brass mechanical guide conduit connecting the two cards
    const pipeX1 = sCard.x + (CARD_DECK_W * sCard.scale) / 2 + 6;
    const pipeX2 = cCard.x - (CARD_DECK_W * cCard.scale) / 2 - 6;
    const pipeY = CARD_DECK_CY;

    cCtx.strokeStyle = cardDeck.winding ? 'rgba(255, 209, 102, 0.72)' : 'rgba(148, 163, 184, 0.35)';
    cCtx.lineWidth = cardDeck.winding ? 3 : 2;
    cCtx.setLineDash([7, 6]);
    cCtx.lineDashOffset = -now * (cardDeck.winding ? 0.16 : 0.035);
    cCtx.beginPath();
    cCtx.moveTo(pipeX1, pipeY);
    cCtx.lineTo(pipeX2, pipeY);
    cCtx.stroke();
    cCtx.setLineDash([]);

    // 2. Interlocked center brass transfer gears spinning between the cards!
    const gCol1 = cardDeck.winding ? '#ffd166' : '#8b733b';
    const gCol2 = cardDeck.winding ? '#4ade80' : '#525982';
    drawPixelGear(cCtx, 434, pipeY - 4, 18, 8, cardDeck.transferGearAngle, gCol1, '#141626');
    drawPixelGear(cCtx, 466, pipeY + 8, 13, 6, -cardDeck.transferGearAngle * 1.33 + 0.4, gCol2, '#141626');

    // 3. Live glowing ribbon when winding!
    if (cardDeck.winding) {
      const streamGrad = cCtx.createLinearGradient(startX, startY, endX, endY);
      streamGrad.addColorStop(0, getStaminaEdgeColor(cardDeck.stamina));
      streamGrad.addColorStop(0.55, '#ffd166');
      streamGrad.addColorStop(1, cardDeck.progress > 0.75 ? '#ff4d6d' : '#4ade80');
      cCtx.strokeStyle = streamGrad;
      cCtx.lineWidth = 4 + cardDeck.progress * 5;
      cCtx.globalAlpha = bAlpha * 0.45;
      cCtx.beginPath();
      cCtx.moveTo(startX, startY);
      cCtx.quadraticCurveTo(midX, midY - 22, endX, endY);
      cCtx.stroke();
      cCtx.globalAlpha = bAlpha;
    }

    // 4. Pixel energy orbs streaming across the gap from Left Card -> Right Card!
    cardDeck.orbs.forEach((o) => {
      const t = o.t;
      const inv = 1 - t;
      const cx = midX;
      const cy = midY + o.arcY;
      const px = inv * inv * startX + 2 * inv * t * cx + t * t * endX;
      const py = inv * inv * startY + 2 * inv * t * cy + t * t * endY;
      cCtx.fillStyle = o.color;
      cCtx.globalAlpha = bAlpha * (o.ambient ? 0.58 : 0.96);
      cCtx.fillRect(Math.round(px - o.size / 2), Math.round(py - o.size / 2), o.size, o.size);
    });
    cCtx.globalAlpha = bAlpha;

    // 5. Ultra-concise center bridge pill label (stays calm & stable while winding so eyes stay locked on Right Cat Card!)
    let pillText = '耗气 ➡ 增强';
    let pillCol = '#fde68a';
    let pillBg = 'rgba(22, 21, 42, 0.92)';
    if (cardDeck.winding) {
      pillText = '⚡ 气力注入中 ➡';
      pillCol = cardDeck.clickTriggered ? '#ff8fa3' : '#86efac';
      pillBg = cardDeck.clickTriggered ? 'rgba(136, 19, 55, 0.92)' : 'rgba(20, 48, 34, 0.92)';
    } else if (cardDeck.completed) {
      pillText = `-${cardDeck.spentStamina} 气 ➡ +${cardDeck.vitality} 活力`;
      pillCol = '#86efac';
    } else if (cardDeck.resultKind === 'snapped') {
      pillText = '⚠️ 晚松滑牙 · 再试';
      pillCol = '#fbbf24';
    }

    const pw = Math.max(118, pillText.length * 10.5 + 22);
    const ph = 26;
    const px = 450 - pw / 2;
    const py = pipeY - 62;
    cCtx.fillStyle = pillBg;
    cCtx.fillRect(px, py, pw, ph);
    cCtx.strokeStyle = pillCol;
    cCtx.lineWidth = 1.5;
    cCtx.strokeRect(px, py, pw, ph);
    cCtx.textAlign = 'center';
    cCtx.font = 'bold 12px "PingFang SC", "Microsoft YaHei", sans-serif';
    cCtx.fillStyle = pillCol;
    cCtx.fillText(pillText, 450, py + 17);

    cCtx.restore();
  }


  function renderCardOnboarding(cCtx, w, h, now) {
    cCtx.save();
    if (cardDeck.shake > 0.2) {
      cCtx.translate((Math.random() - 0.5) * cardDeck.shake, (Math.random() - 0.5) * cardDeck.shake);
    }

    if (cardDeck.breakout && cardDeck.breakout.active) {
      renderCardBreakoutCutscene(cCtx, w, h, now);
      cCtx.restore();
      return;
    }

    // Cozy nocturnal workbench table background
    const bgGrad = cCtx.createRadialGradient(w / 2, h * 0.44, 30, w / 2, h * 0.5, w * 0.65);
    bgGrad.addColorStop(0, '#221f42');
    bgGrad.addColorStop(0.65, '#131226');
    bgGrad.addColorStop(1, '#0b0a18');
    cCtx.fillStyle = bgGrad;
    cCtx.fillRect(0, 0, w, h);

    // Subtle pixel workbench grid lines
    cCtx.fillStyle = 'rgba(148, 163, 184, 0.035)';
    for (let gx = 0; gx < w; gx += 36) {
      cCtx.fillRect(gx, 0, 1, h);
    }
    for (let gy = 0; gy < h; gy += 36) {
      cCtx.fillRect(0, gy, w, 1);
    }

    // Draw cards in proper z-order (back card first!)
    if (cardDeck.step === 1) {
      drawCatOnboardingCard(cCtx, now);
      drawStaminaOnboardingCard(cCtx, now);
    } else {
      drawStaminaOnboardingCard(cCtx, now);
      drawCatOnboardingCard(cCtx, now);
    }

    // Draw Cross-Card Energy Conduit & Orbs over cards on Step 3!
    drawCrossCardEnergyBridge(cCtx, now);

    // Expanding tier halo rings
    cardDeck.rings.forEach((r) => {
      cCtx.save();
      cCtx.globalAlpha = Math.max(0, r.life);
      cCtx.strokeStyle = r.color;
      cCtx.lineWidth = 3 * r.life + 1;
      cCtx.beginPath();
      cCtx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      cCtx.stroke();
      cCtx.restore();
    });

    // Pixel burst sparks
    cardDeck.sparks.forEach((sp) => {
      cCtx.globalAlpha = Math.max(0, sp.life);
      cCtx.fillStyle = sp.color;
      cCtx.fillRect(Math.round(sp.x), Math.round(sp.y), sp.size, sp.size);
    });
    cCtx.globalAlpha = 1;

    // Floating delta cues (-N 气 / +V 活力)
    cardDeck.floatCues.forEach((fc) => {
      const alpha = Math.min(1, fc.life / (fc.maxLife * 0.45));
      cCtx.save();
      cCtx.globalAlpha = Math.max(0, alpha);
      cCtx.textAlign = 'center';
      cCtx.font = `900 ${fc.fontSize}px "PingFang SC", "Microsoft YaHei", sans-serif`;
      cCtx.fillStyle = '#090812';
      cCtx.fillText(fc.text, fc.x + 2, fc.y + 2);
      cCtx.fillStyle = fc.color;
      cCtx.fillText(fc.text, fc.x, fc.y);
      cCtx.restore();
    });

    // Guided animated pointing finger cursor (diegetic "click here" / "hold tight" / "release on red!" cue!)
    // On Step 3, hand anchor is 100% FIXED across Waiting / Holding / Release so the player's eyes never hunt!
    if (cardDeck.step === 1 && cardDeck.staminaChargeState === 'empty') {
      drawPixelPointerHand(cCtx, cardDeck.staminaCard.x + 18, cardDeck.staminaCard.y + 4, now, 'tap');
    } else if (cardDeck.step === 2 && !cardDeck.catAdvancePending && cardDeck.catCard.flipPhase > 0.72) {
      drawPixelPointerHand(cCtx, cardDeck.catCard.x - 10, cardDeck.catCard.y + 8, now, 'tap');
    } else if (cardDeck.step === 3 && !cardDeck.completed && cardDeck.resultKind !== 'snapped') {
      const handX = cardDeck.catCard.x + 12;
      const handY = cardDeck.catCard.y + 12;
      if (cardDeck.winding && cardDeck.clickTriggered) {
        // Reached RED zone -> in-place lift-off gesture (no moving text!)
        drawPixelPointerHand(cCtx, handX, handY, now, 'release');
      } else if (cardDeck.winding) {
        // Winding before RED -> locked pressed-down gesture in the exact same spot!
        drawPixelPointerHand(cCtx, handX, handY, now, 'holding');
      } else {
        // Waiting to start -> steady press-and-hold gesture in the exact same spot!
        drawPixelPointerHand(cCtx, handX, handY, now, 'hold');
      }
    } else if (cardDeck.step === 3 && cardDeck.completed && cardDeck.resultKind === 'perfect' && !cardDeck.praisePending) {
      // Flaming cat ready! Swap pointing finger for a joyful pixel white-gloved THUMBS-UP encouragement hand!
      drawPixelThumbsUpHand(cCtx, cardDeck.catCard.x + 18, cardDeck.catCard.y + 8, now);
    }

    cCtx.restore();
  }

  // --- 4th-Wall Signature Opening: Card 3 -> Mouse Steals Dried Fish -> 3-Hit Card Breakout -> Midnight Alley! ---

  // Finalized 1+2+3+4 Full-Fusion Card Breakout VFX (Portal Breach + Physical Debris + Hitstop/Paw Impact + Shaking Fish Bowl)
  function startCardBreakoutCutscene(carryVitality = 135) {
    clearCardDeckAutoAdvance();
    clearCardDeckRetryTimer();
    cardDeck.winding = false;
    cardDeck.orbs = [];
    cardDeck.floatCues = [];
    if (!audio.isPlaying) {
      audio.start();
      audio.setMuted(false);
      updateAudioButton();
    }
    if (cardTutorialOverlayEl) {
      cardTutorialOverlayEl.classList.add('is-breakout');
    }

    cardDeck.breakout = {
      active: true,
      timer: 0,
      carryVitality: Math.max(135, carryVitality || 135),
      // Starting snapshot of Card 3 layout
      staminaStartX: cardDeck.staminaCard.x,
      staminaStartY: cardDeck.staminaCard.y,
      catStartX: cardDeck.catCard.x,
      catStartY: cardDeck.catCard.y,
      catStartScale: cardDeck.catCard.scale,
      // Live animated cutscene state
      staminaX: cardDeck.staminaCard.x,
      staminaY: cardDeck.staminaCard.y,
      staminaScaleX: cardDeck.staminaCard.scale,
      staminaScaleY: cardDeck.staminaCard.scale,
      staminaAlpha: 1,
      staminaFlipCameo: 0,
      cardX: cardDeck.catCard.x,
      cardY: cardDeck.catCard.y,
      cardScale: cardDeck.catCard.scale,
      depthAmt: 0,
      fishCount: 4,
      // Environment reaction: bouncing fish bowl, askew dried fish & outer shockwave ripples!
      bowlBounce: 0,
      bowlTilt: 0,
      fishHop: 0,
      fishAskew: false,
      outerRipples: [],
      // Full-fusion Hit 1 / 2 / 3 Shatter VFX state
      cardWobble: 0,
      cardWobbleDir: 1,
      cardImpactTilt: 0,
      catTurned: false,
      catSurprisedTimer: 0,
      catFury: false,
      catHitLunge: 0,
      catCrouchAmt: 0,
      crackLevel: 0, // 0 -> 1 -> 2 -> 3
      frameBend: 0,
      rightRivetsPopped: false,
      stressAccum: 0,
      impactFrameTimer: 0,
      hitStarTimer: 0,
      hitStarLevel: 1,
      pawPrintTimer: 0,
      pawPrintLevel: 1,
      comicStamp: null,
      shattered: false,
      boomFlash: 0,
      boomStampTimer: 0,
      battleUnfold: 0,
      leapProgress: 0,
      catWorldX: 418,
      catWorldY: 226,
      mouse: {
        visible: false,
        x: 915,
        y: 196,
        halfIn: false,
        hasFish: false,
        grimace: false,
        facingRight: false,
        seamPulse: 0,
      },
      shards: [],
      floorDebris: [],
      dustPuffs: [],
      squeakWords: [],
      fired: {},
    };
  }

  function spawnBreakoutSqueakTrio(x, y, dirX = -1) {
    const bo = cardDeck.breakout;
    if (!bo) return;
    const specs = [
      { text: '吱', delay: 0.0, ox: dirX * 8, oy: -12, baseSize: 13, color: '#fffbeb', rot: dirX * 0.14 },
      { text: '吱', delay: 0.18, ox: dirX * 26, oy: -28, baseSize: 19, color: '#fde047', rot: dirX * 0.08 },
      { text: '吱！', delay: 0.36, ox: dirX * 48, oy: -46, baseSize: 26, color: '#ffd166', rot: dirX * 0.02 },
    ];
    specs.forEach((sp) => {
      bo.squeakWords.push({
        text: sp.text,
        delay: sp.delay,
        x: x + sp.ox,
        y: y + sp.oy,
        vx: dirX * 28,
        vy: -36,
        baseSize: sp.baseSize,
        color: sp.color,
        rot: sp.rot,
        age: 0,
        maxLife: 1.05,
      });
    });
  }

  function previewCardBreakoutCutscene() {
    openCardOnboarding();
    cardDeck.step = 3;
    cardDeck.maxVisited = 3;
    cardDeck.staminaChargeState = 'full';
    cardDeck.staminaIntroVal = 100;
    cardDeck.catAwake = true;
    cardDeck.catWakeAnim = 1;
    cardDeck.completed = true;
    cardDeck.resultKind = 'perfect';
    cardDeck.vitality = 135;
    cardDeck.progress = 1;
    cardDeck.stamina = 42;
    cardDeck.ghostStamina = 42;
    cardDeck.spentStamina = 58;
    cardDeck.staminaCard = { x: 245, y: 224, scale: 0.94, rot: -0.025, alpha: 1, pulse: 0 };
    cardDeck.catCard = {
      x: 655,
      y: 224,
      scale: 0.98,
      rot: 0.025,
      alpha: 1,
      flipPhase: 1,
      pokeBounce: 0,
      pokeCount: 1,
      bubbleText: '喵！我要打十个！',
      bubbleTimer: 0.85,
      bubbleMaxTimer: 0.85,
    };
    cardDeck.bridgeAlpha = 1;
    syncCardOnboardingUI();
    startCardBreakoutCutscene(135);
  }

  function spawnBreakoutPartialDebris(cardRight, hitY, level = 1) {
    const bo = cardDeck.breakout;
    if (!bo) return;
    const outCount = level === 1 ? 8 : 16;
    const floorCount = level === 1 ? 5 : 8;
    const kinds = level === 1 ? ['glass', 'glass', 'brass', 'frame'] : ['frame', 'brass', 'glass', 'brass', 'glass'];
    // Outward flying glass/brass/frame chips
    for (let i = 0; i < outCount; i++) {
      const kind = kinds[i % kinds.length];
      const ang = (Math.random() - 0.5) * 1.45;
      const spd = (level === 1 ? 160 : 230) + Math.random() * 260;
      bo.shards.push({
        kind,
        x: cardRight + (Math.random() - 0.5) * 10,
        y: hitY + (Math.random() - 0.5) * (level === 1 ? 36 : 72),
        vx: Math.cos(ang) * spd + 85,
        vy: Math.sin(ang) * spd - (95 + Math.random() * 110),
        w: kind === 'brass' ? 14 + Math.random() * 14 : 9 + Math.random() * 14,
        h: kind === 'brass' ? 5 + Math.random() * 3 : 8 + Math.random() * 12,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 16,
        tumble: Math.random() * Math.PI * 2,
        vtumble: 7 + Math.random() * 10,
        life: 0.95 + Math.random() * 0.4,
        maxLife: 1.25,
      });
    }
    // Style ②: Right-side brass corner rivets physically pop flying off on Hit 2!
    if (level >= 2 && !bo.rightRivetsPopped) {
      bo.rightRivetsPopped = true;
      const hhScaled = (CARD_DECK_H * bo.cardScale) / 2;
      [-1, 1].forEach((dirY) => {
        bo.shards.push({
          kind: 'rivet',
          x: cardRight - 14,
          y: bo.cardY + dirY * (hhScaled - 16),
          vx: 190 + Math.random() * 90,
          vy: dirY * 110 - 150,
          w: 8,
          h: 8,
          rot: 0,
          vrot: 18 * dirY,
          tumble: 0,
          vtumble: 12,
          life: 1.25,
          maxLife: 1.25,
        });
      });
    }
    // Indoor glass & paint chips bouncing onto the wooden floor inside the card!
    const hw = CARD_DECK_W / 2;
    for (let i = 0; i < floorCount; i++) {
      const kind = i % 3 === 0 ? 'brass' : 'glass';
      bo.floorDebris.push({
        kind,
        x: hw - 10 - Math.random() * 14,
        y: -8 + (Math.random() - 0.5) * 38,
        vx: -(40 + Math.random() * 110),
        vy: -(55 + Math.random() * 95),
        groundY: 42 + Math.random() * 58,
        size: kind === 'brass' ? 5 + Math.random() * 3 : 4 + Math.random() * 4.5,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 14,
        bounces: 0,
        settled: false,
      });
    }
  }

  function finishCardBreakoutCutscene() {
    const bo = cardDeck.breakout;
    const vit = bo ? bo.carryVitality : cardDeck.vitality || 135;
    cardDeck.breakout = null;
    cardDeck.active = false;
    cardDeck.winding = false;
    if (cardTutorialOverlayEl) {
      cardTutorialOverlayEl.classList.add('hidden');
      cardTutorialOverlayEl.classList.remove('is-breakout');
    }
    startTenMouseTutorialBattle(vit);
  }

  function spawnCardBreakoutShards(cx, cy, cardW, cardH, scale) {
    const bo = cardDeck.breakout;
    if (!bo) return;
    const hw = (cardW * scale) / 2;
    const hh = (cardH * scale) / 2;
    const kinds = ['frame', 'brass', 'glass', 'rivet', 'frame', 'brass'];
    for (let i = 0; i < 36; i++) {
      const kind = kinds[i % kinds.length];
      // Place brass/rivet shards along perimeter, frame/glass shards across interior
      let sx;
      let sy;
      if (kind === 'brass' || kind === 'rivet') {
        const side = i % 4;
        if (side === 0) {
          sx = cx + hw;
          sy = cy + (Math.random() - 0.5) * hh * 2;
        } else if (side === 1) {
          sx = cx - hw;
          sy = cy + (Math.random() - 0.5) * hh * 2;
        } else if (side === 2) {
          sx = cx + (Math.random() - 0.5) * hw * 2;
          sy = cy - hh;
        } else {
          sx = cx + (Math.random() - 0.5) * hw * 2;
          sy = cy + hh;
        }
      } else {
        sx = cx + (Math.random() - 0.5) * hw * 1.75;
        sy = cy + (Math.random() - 0.5) * hh * 1.75;
      }
      const dx = sx - cx;
      const dy = sy - cy;
      const ang = Math.atan2(dy, dx) + (Math.random() - 0.5) * 0.5;
      const spd = 240 + Math.random() * 420;
      bo.shards.push({
        kind,
        x: sx,
        y: sy,
        vx: Math.cos(ang) * spd + 75,
        vy: Math.sin(ang) * spd - 140,
        w: kind === 'brass' ? 22 + Math.random() * 20 : kind === 'rivet' ? 7 : 14 + Math.random() * 22,
        h: kind === 'brass' ? 7 + Math.random() * 4 : kind === 'rivet' ? 7 : 12 + Math.random() * 20,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 14,
        tumble: Math.random() * Math.PI * 2,
        vtumble: 6 + Math.random() * 10,
        life: 1.25 + Math.random() * 0.45,
        maxLife: 1.45,
      });
    }
  }

  function updateCardBreakoutCutscene(dt, now) {
    const bo = cardDeck.breakout;
    if (!bo || !bo.active) return;

    bo.timer += dt;
    const t = bo.timer;

    cardDeck.shake = Math.max(0, cardDeck.shake - dt * 32);
    cardDeck.keyAngle += dt * (bo.catFury ? 8.5 : 4.2);
    cardDeck.tailPhase += dt * (bo.catFury ? 20 : 10);
    cardDeck.bridgeAlpha = Math.max(0, cardDeck.bridgeAlpha - dt * 3.8);
    if (cardDeck.catCard.bubbleTimer > 0) {
      cardDeck.catCard.bubbleTimer = Math.max(0, cardDeck.catCard.bubbleTimer - dt);
      if (cardDeck.catCard.bubbleTimer <= 0) cardDeck.catCard.bubbleText = '';
    }
    bo.cardWobble = Math.max(0, bo.cardWobble - dt * 2.9);
    bo.cardImpactTilt *= Math.pow(0.008, dt);
    bo.bowlBounce = Math.max(0, bo.bowlBounce - dt * 2.8);
    bo.bowlTilt *= Math.pow(0.015, dt);
    bo.fishHop = Math.max(0, bo.fishHop - dt * 3.0);
    bo.catHitLunge = Math.max(0, bo.catHitLunge - dt * 4.2);
    bo.catSurprisedTimer = Math.max(0, bo.catSurprisedTimer - dt);
    bo.impactFrameTimer = Math.max(0, bo.impactFrameTimer - dt);
    bo.hitStarTimer = Math.max(0, bo.hitStarTimer - dt);
    bo.pawPrintTimer = Math.max(0, bo.pawPrintTimer - dt);
    if (bo.comicStamp) {
      bo.comicStamp.timer -= dt;
      if (bo.comicStamp.timer <= 0) bo.comicStamp = null;
    }
    bo.boomFlash = Math.max(0, bo.boomFlash - dt * 3.4);
    bo.boomStampTimer = Math.max(0, bo.boomStampTimer - dt);

    // Update ④ outer shockwave ripples & ② indoor floor debris physics
    for (let i = bo.outerRipples.length - 1; i >= 0; i--) {
      const rp = bo.outerRipples[i];
      rp.r += (rp.maxR - rp.r) * Math.min(1, dt * 6.5);
      rp.life -= dt * 1.65;
      if (rp.life <= 0) bo.outerRipples.splice(i, 1);
    }
    bo.floorDebris.forEach((fd) => {
      if (fd.settled) return;
      fd.x += fd.vx * dt;
      fd.y += fd.vy * dt;
      fd.vy += 520 * dt;
      fd.rot += fd.vrot * dt;
      if (fd.y >= fd.groundY && fd.vy > 0) {
        fd.y = fd.groundY;
        fd.bounces++;
        if (fd.bounces <= 2 && Math.abs(fd.vy) > 45) {
          fd.vy = -fd.vy * 0.38;
          fd.vx *= 0.55;
          fd.vrot *= 0.5;
        } else {
          fd.vx = 0;
          fd.vy = 0;
          fd.vrot = 0;
          fd.settled = true;
        }
      }
    });

    // Update rings, sparks, dust & tumbling card shards
    for (let i = cardDeck.rings.length - 1; i >= 0; i--) {
      const r = cardDeck.rings[i];
      r.radius += (r.maxRadius - r.radius) * Math.min(1, dt * 8);
      r.life -= dt * 1.9;
      if (r.life <= 0) cardDeck.rings.splice(i, 1);
    }
    for (let i = cardDeck.sparks.length - 1; i >= 0; i--) {
      const sp = cardDeck.sparks[i];
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vy += 320 * dt;
      sp.life -= dt * 1.65;
      if (sp.life <= 0) cardDeck.sparks.splice(i, 1);
    }
    for (let i = bo.dustPuffs.length - 1; i >= 0; i--) {
      const dp = bo.dustPuffs[i];
      dp.x += dp.vx * dt;
      dp.y += dp.vy * dt;
      dp.r += dt * 14;
      dp.life -= dt * 2.1;
      if (dp.life <= 0) bo.dustPuffs.splice(i, 1);
    }
    for (let i = bo.shards.length - 1; i >= 0; i--) {
      const sh = bo.shards[i];
      sh.x += sh.vx * dt;
      sh.y += sh.vy * dt;
      sh.vy += 620 * dt;
      sh.rot += sh.vrot * dt;
      sh.tumble += sh.vtumble * dt;
      sh.life -= dt;
      if (sh.life <= 0) bo.shards.splice(i, 1);
    }
    for (let i = bo.squeakWords.length - 1; i >= 0; i--) {
      const sw = bo.squeakWords[i];
      if (sw.delay > 0) {
        sw.delay -= dt;
        continue;
      }
      sw.age += dt;
      sw.x += sw.vx * dt;
      sw.y += sw.vy * dt;
      if (sw.age >= sw.maxLife) bo.squeakWords.splice(i, 1);
    }

    const easeOut3 = (p) => 1 - Math.pow(1 - Math.max(0, Math.min(1, p)), 3);
    const easeInOut3 = (p) => {
      const x = Math.max(0, Math.min(1, p));
      return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
    };

    // BEAT 1 (0.00 -> 1.25s): Stamina Card slides left + fades out; Camera zooms into Orange Cat Card with 3D depth & fish bowl!
    const zP = easeInOut3(t / 1.12);
    bo.cardX = bo.catStartX + (414 - bo.catStartX) * zP;
    bo.cardY = bo.catStartY + (226 - bo.catStartY) * zP;
    bo.cardScale = bo.catStartScale + (1.34 - bo.catStartScale) * zP;
    bo.depthAmt = easeOut3((t - 0.18) / 0.92);

    const sP = easeInOut3(t / 0.84);
    bo.staminaX = bo.staminaStartX - sP * 390;
    bo.staminaY = bo.staminaStartY - sP * 14;
    bo.staminaScaleX = Math.max(0.08, (1 - sP * 0.72) * 0.94);
    bo.staminaScaleY = 0.94 * (1 - sP * 0.15);
    bo.staminaAlpha = Math.max(0, 1 - sP * 1.15);

    if (!bo.fired.zoomCue && t >= 0.04) {
      bo.fired.zoomCue = true;
      audio.playCardFlip(1);
    }

    // Card right edge in world canvas coordinates (once zoomed at x=414, scale=1.34 -> cardRight ≈ 575)
    const cardRight = bo.cardX + (CARD_DECK_W * bo.cardScale) / 2;
    const bowlWorldY = bo.cardY - 34 * bo.cardScale;

    // BEAT 2 (1.25 -> 4.62s): Sneaky mouse peeks ("吱 吱 吱!") -> nudges card -> sticks HALF body in -> steals dried fish -> cheeky face -> bolts!
    const m = bo.mouse;
    if (t >= 1.25 && t < 4.66) {
      m.visible = true;
      if (t < 2.05) {
        // Sneaking in slowly & clearly from screen right edge with diagonal growing "吱 吱 吱！"
        if (!bo.fired.mousePeek) {
          bo.fired.mousePeek = true;
          audio.playMouseSqueak(0);
          spawnBreakoutSqueakTrio(842, bowlWorldY + 4, -1);
        }
        const p = easeOut3((t - 1.25) / 0.80);
        m.x = 918 + (cardRight + 24 - 918) * p;
        m.y = bowlWorldY + 12 + Math.sin(t * 16) * 2.5;
        m.halfIn = false;
        m.facingRight = false;
      } else if (t < 2.78) {
        // Quietly nudges card border & slips ONLY HALF its body inside the card world!
        if (!bo.fired.mouseNudge) {
          bo.fired.mouseNudge = true;
          bo.cardWobble = 1.0;
          bo.cardWobbleDir = -1;
          audio.playCardFlip(-1);
          audio.playMouseSqueak(2);
          spawnCardSparks(cardRight, bowlWorldY + 8, '#ffd166', 10, 110);
        }
        const p = easeOut3((t - 2.05) / 0.54);
        m.x = cardRight + 24 - p * 34; // straddles right across cardRight!
        m.y = bowlWorldY + 10;
        m.halfIn = true;
        m.seamPulse = 0.65 + 0.35 * Math.sin(now * 0.022);
        m.facingRight = false;
      } else if (t < 3.45) {
        // Orange Cat turns its head ("?!") and catches mouse clamping a dried fish right out of the bowl!
        if (!bo.fired.catSpotMouse) {
          bo.fired.catSpotMouse = true;
          bo.catTurned = true;
          bo.catSurprisedTimer = 0.95;
          bo.fishCount = 3;
          m.hasFish = true;
          audio.playCatPoke();
          audio.playMouseSqueak(5);
          setCardDeckBubble('?! 我的小鱼干!!', 1.25);
        }
        m.x = cardRight - 10;
        m.y = bowlWorldY + 10 + Math.sin(t * 22) * 1.5;
        m.halfIn = true;
        m.seamPulse = 0.8;
      } else if (t < 4.10) {
        // Pulls out of the card border & holds a hilarious cheeky blep grimace long enough to savor!
        if (!bo.fired.mouseGrimace) {
          bo.fired.mouseGrimace = true;
          m.halfIn = false;
          m.grimace = true;
          audio.playMouseTaunt();
        }
        const p = easeOut3((t - 3.45) / 0.22);
        m.x = cardRight - 10 + p * 56;
        m.y = bowlWorldY + 12;
        m.facingRight = false;
      } else {
        // Spins around & bolts off the right edge of the screen with pixel dust!
        if (!bo.fired.mouseBolt) {
          bo.fired.mouseBolt = true;
          m.grimace = false;
          m.facingRight = true;
          bo.catFury = true;
          audio.playBattleMove();
          setCardDeckBubble('站住！！💢', 1.15);
        }
        const p = (t - 4.10) / 0.52;
        m.x = cardRight + 46 + p * p * 360;
        m.y = bowlWorldY + 14 + Math.sin(t * 32) * 3;
        if (Math.random() < dt * 26) {
          bo.dustPuffs.push({ x: m.x - 16, y: m.y + 8, vx: -55, vy: -14, r: 4, life: 0.5 });
        }
      }
    } else {
      m.visible = false;
    }

    // BEAT 3 (4.62 -> 6.20s): Full-Fusion 3-Hit Card Breakout (Portal Breach + Physical Debris + Hitstop/Paw Impact + Shaking Bowl!)
    if (t >= 4.72 && !bo.fired.hit1) {
      bo.fired.hit1 = true;
      bo.catFury = true;
      bo.crackLevel = 1;
      bo.catHitLunge = 1.0;
      bo.cardWobble = 0.95;
      bo.cardWobbleDir = 1;
      cardDeck.shake = 12;
      cardDeck.hitstop = 0.045;
      audio.playCardCrack(1);
      // Shaking fish bowl & outer shockwave ripple
      bo.bowlBounce = 0.72;
      bo.bowlTilt = -0.22;
      bo.fishHop = 0.78;
      bo.outerRipples.push({ x: cardRight, y: bo.cardY - 4, r: 24, maxR: 170, color: '#7dd3fc', life: 1 });
      // Outward + indoor floor debris chips
      spawnBreakoutPartialDebris(cardRight, bo.cardY - 4, 1);
      // Squashed paw print + starburst + "咔！" comic stamp + snap-tilt
      bo.cardImpactTilt = 0.145;
      bo.hitStarTimer = 0.24;
      bo.hitStarLevel = 1;
      bo.pawPrintTimer = 0.34;
      bo.pawPrintLevel = 1;
      bo.comicStamp = {
        text: '咔！',
        timer: 0.56,
        maxTimer: 0.56,
        x: cardRight + 38,
        y: bo.cardY - 46,
        size: 34,
        color: '#fffbeb',
        rot: -0.14,
      };
      spawnCardSparks(cardRight, bo.cardY - 4, '#ffffff', 16, 180);
      spawnCardSparks(cardRight, bo.cardY - 4, '#ffd166', 12, 150);
      spawnCardRing(cardRight, bo.cardY - 4, '#fffbeb', 74);
    }

    if (t >= 5.40 && !bo.fired.hit2) {
      bo.fired.hit2 = true;
      bo.crackLevel = 2;
      bo.catHitLunge = 1.0;
      bo.cardWobble = 1.15;
      bo.cardWobbleDir = 1;
      cardDeck.shake = 16;
      cardDeck.hitstop = 0.075;
      audio.playCardCrack(2);
      // Stronger fish bowl hop (knocks a dried fish askew!) + double outer ripple
      bo.bowlBounce = 1.0;
      bo.bowlTilt = -0.38;
      bo.fishHop = 1.0;
      bo.fishAskew = true;
      bo.outerRipples.push({ x: cardRight + 8, y: bo.cardY - 4, r: 28, maxR: 255, color: '#ffd166', life: 1 });
      bo.outerRipples.push({ x: cardRight + 8, y: bo.cardY - 4, r: 16, maxR: 185, color: '#ff4d6d', life: 0.9 });
      // Right-side rivets pop off + 16 chunks + indoor debris
      spawnBreakoutPartialDebris(cardRight + 8, bo.cardY - 4, 2);
      // High-contrast Impact Frame + double paw/claw + "咔嚓!!" stamp + +14° jolt
      bo.cardImpactTilt = 0.24;
      bo.impactFrameTimer = 0.072;
      bo.hitStarTimer = 0.30;
      bo.hitStarLevel = 2;
      bo.pawPrintTimer = 0.38;
      bo.pawPrintLevel = 2;
      bo.comicStamp = {
        text: '咔嚓!!',
        timer: 0.62,
        maxTimer: 0.62,
        x: cardRight + 52,
        y: bo.cardY - 56,
        size: 46,
        color: '#ffd166',
        rot: 0.12,
      };
      spawnCardSparks(cardRight + 8, bo.cardY - 4, '#ff4d6d', 20, 220);
      spawnCardSparks(cardRight + 8, bo.cardY - 4, '#ffd166', 18, 195);
      spawnCardRing(cardRight + 6, bo.cardY - 4, '#ffd166', 105);
    }
    if (bo.crackLevel >= 2 && !bo.shattered) {
      bo.frameBend = Math.min(1, bo.frameBend + dt * 7.5);
      // High-pressure continuous crumbling crumbs & sputtering sparks along the bent crack!
      bo.stressAccum += dt;
      if (bo.stressAccum >= 0.065) {
        bo.stressAccum = 0;
        bo.shards.push({
          kind: Math.random() < 0.65 ? 'glass' : 'brass',
          x: cardRight + 10 + (Math.random() - 0.5) * 14,
          y: bo.cardY + (Math.random() - 0.5) * 110,
          vx: 35 + Math.random() * 85,
          vy: -35 + Math.random() * 40,
          w: 6 + Math.random() * 6,
          h: 5 + Math.random() * 5,
          rot: Math.random() * 6,
          vrot: (Math.random() - 0.5) * 12,
          tumble: 0,
          vtumble: 8,
          life: 0.72,
          maxLife: 0.72,
        });
        spawnCardSparks(cardRight + 10, bo.cardY + (Math.random() - 0.5) * 70, '#ffd166', 2, 110);
      }
    }

    // Tense charge crouch right before Hit 3 BOOM!
    if (t >= 5.90 && t < 6.20) {
      bo.catCrouchAmt = Math.min(1, (t - 5.90) / 0.25);
    } else {
      bo.catCrouchAmt = Math.max(0, bo.catCrouchAmt - dt * 8);
    }

    // HIT 3: BOOM!! Card shatters into 36+ flying shards, Stamina Card flips away, Midnight Alley unfolds!
    if (t >= 6.20 && !bo.fired.hit3) {
      bo.fired.hit3 = true;
      bo.crackLevel = 3;
      bo.shattered = true;
      bo.boomFlash = 1.0;
      bo.boomStampTimer = 0.85;
      bo.impactFrameTimer = 0.085;
      cardDeck.hitstop = 0.11;
      cardDeck.shake = 20;
      audio.playCardCrack(3);
      audio.playPerfectStop();
      spawnCardBreakoutShards(bo.cardX, bo.cardY, CARD_DECK_W, CARD_DECK_H, bo.cardScale);
      bo.outerRipples.push({ x: bo.cardX + 35, y: bo.cardY, r: 40, maxR: 380, color: '#ffd166', life: 1 });
      spawnCardRing(bo.cardX + 35, bo.cardY, '#ff2e4c', 260);
      spawnCardRing(bo.cardX + 35, bo.cardY, '#ffd166', 195);
      spawnCardSparks(bo.cardX + 35, bo.cardY, '#ffd166', 32, 320);
      spawnCardSparks(bo.cardX + 35, bo.cardY, '#ff4d6d', 26, 290);
    }

    // BEAT 4 (6.20 -> 7.60s): Midnight Alley unfolds 1:1 + Stamina card flips away + Orange Cat leaps straight onto (168, 314)!
    if (bo.shattered) {
      const postT = t - 6.20;
      bo.battleUnfold = easeOut3(postT / 1.02);
      bo.staminaFlipCameo = Math.min(1, postT / 0.78);
      bo.leapProgress = Math.min(1, postT / 1.14);
      const lp = easeInOut3(bo.leapProgress);
      const startX = bo.cardX - 18;
      const startY = bo.cardY - 2;
      // Lands on EXACT pixel coordinate (168, 314) where Plan A Midnight Alley Battle spawns Orange Cat!
      const destX = 168;
      const destY = 314;
      bo.catWorldX = startX + (destX - startX) * lp;
      bo.catWorldY = startY + (destY - startY) * lp - Math.sin(bo.leapProgress * Math.PI) * 96;

      if (!bo.fired.catLanded && bo.leapProgress >= 1) {
        bo.fired.catLanded = true;
        audio.playBattleMove();
        spawnCardSparks(destX, destY + 14, '#ffd166', 14, 130);
      }

      if (t >= 7.60) {
        finishCardBreakoutCutscene();
      }
    }
  }

  function drawPixelDriedFish(cCtx, x, y, s = 2, angle = 0) {
    cCtx.save();
    cCtx.translate(x, y);
    cCtx.rotate(angle);
    // Dark outline
    cCtx.fillStyle = '#141626';
    cCtx.fillRect(-5 * s, -2.5 * s, 9 * s, 5 * s);
    cCtx.fillRect(3.5 * s, -3.5 * s, 2.5 * s, 7 * s);
    // Crispy golden-silver dried fish body
    cCtx.fillStyle = '#e2e8f0';
    cCtx.fillRect(-4 * s, -1.5 * s, 7 * s, 3 * s);
    cCtx.fillStyle = '#fbbf24';
    cCtx.fillRect(-3.5 * s, -1.5 * s, 6 * s, 1.3 * s);
    // Forked tail fin
    cCtx.fillStyle = '#cbd5e1';
    cCtx.fillRect(3.5 * s, -2.5 * s, 1.8 * s, 2 * s);
    cCtx.fillRect(3.5 * s, 0.5 * s, 1.8 * s, 2 * s);
    // Tiny eye dot
    cCtx.fillStyle = '#141626';
    cCtx.fillRect(-3 * s, -0.8 * s, 1.2 * s, 1.2 * s);
    cCtx.restore();
  }

  function drawPixelFishBowl(cCtx, bx, by, fishCount, scale = 1, anim = null) {
    const bounceY = anim && anim.bowlBounce > 0 ? -Math.abs(Math.sin(anim.bowlBounce * Math.PI * 2.5)) * 12 * anim.bowlBounce : 0;
    const tilt = anim ? anim.bowlTilt || 0 : 0;
    const fishHop = anim && anim.fishHop > 0 ? Math.sin(anim.fishHop * Math.PI) * 15 * anim.fishHop : 0;
    const fishAskew = Boolean(anim && anim.fishAskew);

    cCtx.save();
    cCtx.translate(bx, by);
    cCtx.scale(scale, scale);

    // Contact shadow stays planted on wooden floor (shrinks slightly as bowl hops!)
    const shScale = Math.max(0.65, 1 + bounceY * 0.02);
    cCtx.fillStyle = 'rgba(8, 10, 22, 0.48)';
    cCtx.beginPath();
    cCtx.ellipse(0, 12, 24 * shScale, 6.5 * shScale, 0, 0, Math.PI * 2);
    cCtx.fill();

    // Apply bowl impact hop & tilt (④ Fused Environment Reaction!)
    cCtx.translate(0, bounceY);
    cCtx.rotate(tilt);

    // Dried fish poking appetizingly out of the bowl (jumping & knocked askew on Hit 1/2!)
    const fishSlots = [
      { dx: -10, dy: -6, ang: -0.62 },
      { dx: 1, dy: -9, ang: -0.18 },
      { dx: 10, dy: -6, ang: 0.48 },
      { dx: -2, dy: -5, ang: 0.15 },
    ];
    for (let i = 0; i < Math.min(fishCount, fishSlots.length); i++) {
      const f = fishSlots[i];
      const extraHop = fishHop * (0.7 + (i % 3) * 0.25);
      const askewDx = fishAskew && i === 0 ? -7 : 0;
      const askewDy = fishAskew && i === 0 ? -4 : 0;
      const askewAng = fishAskew && i === 0 ? -0.55 : 0;
      drawPixelDriedFish(cCtx, f.dx + askewDx, f.dy - extraHop + askewDy, 1.65, f.ang + askewAng);
    }

    // Back rim interior of ceramic cat bowl
    cCtx.fillStyle = '#1e293b';
    cCtx.beginPath();
    cCtx.ellipse(0, -2, 20, 6.5, 0, 0, Math.PI * 2);
    cCtx.fill();

    // Cute cream-and-sky-blue ceramic bowl body
    cCtx.fillStyle = '#141626';
    cCtx.beginPath();
    cCtx.moveTo(-21, -2);
    cCtx.lineTo(-17, 11);
    cCtx.quadraticCurveTo(0, 16, 17, 11);
    cCtx.lineTo(21, -2);
    cCtx.closePath();
    cCtx.fill();

    cCtx.fillStyle = '#fef3c7';
    cCtx.beginPath();
    cCtx.moveTo(-19, -1);
    cCtx.lineTo(-15.5, 9.5);
    cCtx.quadraticCurveTo(0, 14, 15.5, 9.5);
    cCtx.lineTo(19, -1);
    cCtx.closePath();
    cCtx.fill();

    // Decorative sky-blue band + mini fish emblem on bowl
    cCtx.fillStyle = '#38bdf8';
    cCtx.fillRect(-16, 2, 32, 4);
    cCtx.fillStyle = '#f59e0b';
    cCtx.fillRect(-3, 3, 6, 2.5);

    // Glossy ceramic rim highlight
    cCtx.strokeStyle = '#ffffff';
    cCtx.lineWidth = 1.6;
    cCtx.beginPath();
    cCtx.ellipse(0, -2, 18.5, 5.2, 0, Math.PI * 0.12, Math.PI * 0.88);
    cCtx.stroke();

    cCtx.restore();
  }

  function drawBreakoutMouse(cCtx, mx, my, m, now, part = 'full') {
    cCtx.save();
    cCtx.translate(mx, my);
    if (m.facingRight) {
      cCtx.scale(-1, 1);
    }

    // Clip to left (front half) or right (back half) when half-body is inside the 4th-wall card edge!
    if (part === 'front') {
      cCtx.beginPath();
      cCtx.rect(-60, -45, 62, 90);
      cCtx.clip();
    } else if (part === 'back') {
      cCtx.beginPath();
      cCtx.rect(0, -45, 65, 90);
      cCtx.clip();
    }

    const s = 3.0;
    const bob = Math.sin(now * 0.022) * 1.4;
    cCtx.translate(0, bob);

    // Soft shadow
    cCtx.fillStyle = 'rgba(8, 10, 22, 0.42)';
    cCtx.beginPath();
    cCtx.ellipse(0, 14, 19, 5.5, 0, 0, Math.PI * 2);
    cCtx.fill();

    // Curled pink tail on back right
    cCtx.strokeStyle = '#141626';
    cCtx.lineWidth = 5;
    cCtx.beginPath();
    cCtx.moveTo(14, 6);
    cCtx.quadraticCurveTo(26, 2, 24, -8);
    cCtx.stroke();
    cCtx.strokeStyle = '#f472b6';
    cCtx.lineWidth = 2.6;
    cCtx.beginPath();
    cCtx.moveTo(14, 6);
    cCtx.quadraticCurveTo(26, 2, 24, -8);
    cCtx.stroke();

    // Spinning brass wind-up key on mouse's back!
    const keyFlap = 0.35 + 0.65 * Math.abs(Math.cos(now * 0.015));
    cCtx.fillStyle = '#141626';
    cCtx.fillRect(5, -18, 4, 10);
    cCtx.fillStyle = '#fbbf24';
    cCtx.fillRect(6, -17, 2.2, 8);
    cCtx.beginPath();
    cCtx.ellipse(7, -20, 7 * keyFlap, 3.8, 0, 0, Math.PI * 2);
    cCtx.fill();
    cCtx.strokeStyle = '#141626';
    cCtx.lineWidth = 1.6;
    cCtx.stroke();

    // Steel-gray rounded pixel mouse body
    cCtx.fillStyle = '#141626';
    cCtx.fillRect(-16, -9, 32, 20);
    cCtx.fillRect(-20, -4, 6, 12);
    cCtx.fillStyle = '#8d99ae';
    cCtx.fillRect(-14, -7, 28, 16);
    cCtx.fillRect(-18, -2, 6, 9);
    cCtx.fillStyle = '#64748b';
    cCtx.fillRect(-14, 3, 28, 6);

    // Round pink-lined mouse ears
    cCtx.fillStyle = '#141626';
    cCtx.fillRect(-8, -16, 10, 10);
    cCtx.fillStyle = '#8d99ae';
    cCtx.fillRect(-6.5, -14.5, 7, 7);
    cCtx.fillStyle = '#f472b6';
    cCtx.fillRect(-5, -13, 4.2, 4.2);

    // Little stretching front paws reaching toward the fish bowl!
    cCtx.fillStyle = '#f472b6';
    cCtx.fillRect(-21, 5, 6, 3.5);
    cCtx.fillRect(-16, 8, 5, 3.5);

    // Eyes & expression (sneaky vs cheeky tongue-out grimace!)
    if (m.grimace) {
      // Winking cheeky eye (>) + sticking out pink blep tongue!
      cCtx.strokeStyle = '#141626';
      cCtx.lineWidth = 2.2;
      cCtx.beginPath();
      cCtx.moveTo(-12, -4);
      cCtx.lineTo(-8, -2);
      cCtx.lineTo(-12, 0);
      cCtx.stroke();
      // Pink blep tongue!
      cCtx.fillStyle = '#ff4d6d';
      cCtx.fillRect(-21, 1, 6, 5);
      cCtx.fillStyle = '#fda4af';
      cCtx.fillRect(-20, 2, 4, 2);
    } else {
      // Glowing crimson clockwork eye + pink twitching nose
      cCtx.fillStyle = '#ff2e4c';
      cCtx.fillRect(-12, -4, 4, 4);
      cCtx.fillStyle = '#ffffff';
      cCtx.fillRect(-11.5, -3.5, 1.5, 1.5);
      cCtx.fillStyle = '#f472b6';
      cCtx.fillRect(-20, -1, 3.5, 3.5);
    }

    // Stolen dried fish clamped in mouth / raised paw!
    if (m.hasFish) {
      drawPixelDriedFish(cCtx, m.grimace ? -22 : -24, m.grimace ? -7 : 1, 1.75, m.grimace ? -0.38 : 0.14);
    }

    // Cheeky comic taunt bubble ("略略略~ 😜")
    if (m.grimace && part !== 'front') {
      cCtx.save();
      if (m.facingRight) cCtx.scale(-1, 1);
      cCtx.font = '900 12px "PingFang SC", "Microsoft YaHei", sans-serif';
      const txt = '略略略~ 😜';
      const tw = cCtx.measureText(txt).width + 18;
      cCtx.fillStyle = '#fffbeb';
      cCtx.strokeStyle = '#141626';
      cCtx.lineWidth = 2;
      cCtx.beginPath();
      cCtx.roundRect(-tw / 2, -48, tw, 24, 8);
      cCtx.fill();
      cCtx.stroke();
      cCtx.textAlign = 'center';
      cCtx.textBaseline = 'middle';
      cCtx.fillStyle = '#141626';
      cCtx.fillText(txt, 0, -35.5);
      cCtx.restore();
    }

    cCtx.restore();
  }

  function drawBreakoutUnfoldingAlley(cCtx, w, h, unfoldAmt, now) {
    if (unfoldAmt <= 0.01) return;
    const ARENA_X = 42;
    const ARENA_Y = 102;
    const ARENA_W = 816;
    const ARENA_H = 324;

    cCtx.save();
    // Circular dramatic reveal expanding from the shattered card center!
    const maxR = Math.hypot(w, h) * 0.72;
    cCtx.beginPath();
    cCtx.arc(445, 240, maxR * unfoldAmt, 0, Math.PI * 2);
    cCtx.clip();

    // Base dark canvas frame matching battle.js
    cCtx.fillStyle = '#0e0e1c';
    cCtx.fillRect(0, 0, w, h);

    // Top timeline bar shell (fading in cleanly)
    cCtx.save();
    cCtx.globalAlpha = Math.min(1, unfoldAmt * 1.15);
    cCtx.fillStyle = '#100f1e';
    cCtx.fillRect(ARENA_X, 30, ARENA_W, 56);
    cCtx.strokeStyle = '#3d3b66';
    cCtx.lineWidth = 2;
    cCtx.strokeRect(ARENA_X, 30, ARENA_W, 56);
    cCtx.restore();

    // Exact Midnight Alley backdrop inside ARENA bounds!
    if (breakoutAlleyImg && breakoutAlleyImg.complete && breakoutAlleyImg.naturalWidth > 0) {
      cCtx.drawImage(breakoutAlleyImg, ARENA_X, ARENA_Y, ARENA_W, ARENA_H);
    } else {
      cCtx.fillStyle = '#1b2333';
      cCtx.fillRect(ARENA_X, ARENA_Y, ARENA_W, ARENA_H);
    }
    cCtx.strokeStyle = '#2a344c';
    cCtx.lineWidth = 3;
    cCtx.strokeRect(ARENA_X, ARENA_Y, ARENA_W, ARENA_H);

    // Thief Mouse #1 already standing close at (232, 314) ready to high-AGI flee on Turn 1!
    if (unfoldAmt > 0.45 && window.WindingEnemies) {
      const ma = Math.min(1, (unfoldAmt - 0.45) / 0.45);
      cCtx.save();
      cCtx.globalAlpha = ma;
      window.WindingEnemies.drawEnemy(
        cCtx,
        232,
        311,
        2.75,
        { id: 99, enemyType: 'mouse', tension: 100, stunBeats: 0, hitFlash: 0 },
        now
      );
      cCtx.restore();
    }

    cCtx.restore();
  }

  function drawBreakoutOrangeCard(cCtx, bo, now) {
    const hw = CARD_DECK_W / 2;
    const hh = CARD_DECK_H / 2;
    const stressJitterX = bo.crackLevel >= 2 && !bo.shattered ? (Math.random() - 0.5) * 4.5 : 0;
    const stressJitterY = bo.crackLevel >= 2 && !bo.shattered ? (Math.random() - 0.5) * 3.5 : 0;
    const wobbleRot =
      Math.sin(bo.cardWobble * Math.PI * 5) * 0.065 * bo.cardWobble * bo.cardWobbleDir +
      bo.cardImpactTilt;
    const wobbleX = Math.sin(bo.cardWobble * Math.PI * 4) * 9 * bo.cardWobble * bo.cardWobbleDir + stressJitterX;
    const bendPx = bo.frameBend * 22;

    cCtx.save();
    cCtx.translate(bo.cardX + wobbleX, bo.cardY + stressJitterY);
    cCtx.rotate(wobbleRot);
    cCtx.scale(bo.cardScale, bo.cardScale);

    // Helper path for card silhouette (bows outward on right edge once Hit 2 bends the brass frame!)
    const traceCardPath = (pad = 0) => {
      const l = -hw + pad;
      const r = hw - pad;
      const t = -hh + pad;
      const b = hh - pad;
      const rad = 14;
      cCtx.beginPath();
      cCtx.moveTo(l + rad, t);
      cCtx.lineTo(r - rad, t);
      cCtx.quadraticCurveTo(r, t, r, t + rad);
      if (bendPx > 0.5) {
        cCtx.quadraticCurveTo(r + bendPx, 0, r, b - rad);
      } else {
        cCtx.lineTo(r, b - rad);
      }
      cCtx.quadraticCurveTo(r, b, r - rad, b);
      cCtx.lineTo(l + rad, b);
      cCtx.quadraticCurveTo(l, b, l, b - rad);
      cCtx.lineTo(l, t + rad);
      cCtx.quadraticCurveTo(l, t, l + rad, t);
      cCtx.closePath();
    };

    // Outer fiery crimson glow
    cCtx.save();
    cCtx.shadowColor = bo.catFury ? 'rgba(255, 46, 76, 0.78)' : 'rgba(255, 46, 76, 0.52)';
    cCtx.shadowBlur = bo.catFury ? 34 : 24;
    traceCardPath(0);
    cCtx.fillStyle = '#151428';
    cCtx.fill();
    cCtx.restore();

    // --- CLIPPED INNER CARD WORLD (Foreground/Background Depth + Fish Bowl + Orange Cat + Mouse Front Half!) ---
    cCtx.save();
    traceCardPath(4);
    cCtx.clip();

    // Deep indigo card backdrop
    const bg = cCtx.createLinearGradient(0, -hh, 0, hh);
    bg.addColorStop(0, '#1e1b3a');
    bg.addColorStop(0.55, '#19162e');
    bg.addColorStop(1, '#121022');
    cCtx.fillStyle = bg;
    cCtx.fillRect(-hw, -hh, CARD_DECK_W + bendPx + 10, CARD_DECK_H);

    // Warm overhead spotlight cone
    const spot = cCtx.createRadialGradient(-8, -28, 12, -8, -10, 148);
    spot.addColorStop(0, bo.catFury ? 'rgba(255, 110, 80, 0.34)' : 'rgba(253, 230, 138, 0.28)');
    spot.addColorStop(1, 'rgba(255, 77, 109, 0)');
    cCtx.fillStyle = spot;
    cCtx.fillRect(-hw, -hh, CARD_DECK_W + bendPx + 10, CARD_DECK_H);

    // 3D Perspective Depth Wooden Floor receding toward the fish bowl!
    if (bo.depthAmt > 0.02) {
      cCtx.save();
      cCtx.globalAlpha = bo.depthAmt;
      const horizonY = -58;
      // Soft atmospheric depth backdrop wall behind the wooden tabletop
      const wallGrad = cCtx.createLinearGradient(0, -hh, 0, horizonY + 12);
      wallGrad.addColorStop(0, '#13162b');
      wallGrad.addColorStop(1, '#262344');
      cCtx.fillStyle = wallGrad;
      cCtx.fillRect(-hw, -hh, CARD_DECK_W + bendPx + 10, horizonY + hh + 12);

      // Perspective wooden floor trapezoid
      const floorGrad = cCtx.createLinearGradient(0, horizonY, 0, hh);
      floorGrad.addColorStop(0, '#3a251d');
      floorGrad.addColorStop(0.45, '#523426');
      floorGrad.addColorStop(1, '#2d1c16');
      cCtx.fillStyle = floorGrad;
      cCtx.fillRect(-hw, horizonY, CARD_DECK_W + bendPx + 10, hh - horizonY);

      // Receding perspective plank lines (creates instant foreground/background depth!)
      cCtx.strokeStyle = 'rgba(20, 12, 10, 0.36)';
      cCtx.lineWidth = 1.4;
      for (let p = -3; p <= 3; p++) {
        cCtx.beginPath();
        cCtx.moveTo(p * 26, horizonY);
        cCtx.lineTo(p * 64, hh);
        cCtx.stroke();
      }
      // Horizontal depth plank seams
      [-32, 4, 48, 98].forEach((py) => {
        cCtx.beginPath();
        cCtx.moveTo(-hw, py);
        cCtx.lineTo(hw + bendPx, py);
        cCtx.stroke();
      });

      // Background plane: Ceramic cat bowl with dried fish ("小鱼干") behind Orange Cat — bounces & shakes on Hit 1/2 (④)!
      drawPixelFishBowl(cCtx, 52, -32, bo.fishCount, 0.92, bo);

      // Physical glass & brass chips bouncing and resting right on the card's wooden floor!
      if (bo.floorDebris.length > 0) {
        bo.floorDebris.forEach((fd) => {
          cCtx.save();
          cCtx.translate(fd.x, fd.y);
          cCtx.rotate(fd.rot);
          if (fd.kind === 'brass') {
            cCtx.fillStyle = '#fbbf24';
            cCtx.fillRect(-fd.size * 0.6, -fd.size * 0.35, fd.size * 1.2, fd.size * 0.7);
          } else {
            cCtx.fillStyle = 'rgba(224, 242, 254, 0.85)';
            cCtx.beginPath();
            cCtx.moveTo(-fd.size * 0.6, -fd.size * 0.5);
            cCtx.lineTo(fd.size * 0.65, 0);
            cCtx.lineTo(-fd.size * 0.2, fd.size * 0.55);
            cCtx.closePath();
            cCtx.fill();
          }
          cCtx.restore();
        });
      }
      cCtx.restore();
    }

    // 4th-Wall Magic: Mouse FRONT HALF inside the clipped card world reaching straight into the fish bowl!
    if (bo.mouse.visible && bo.mouse.halfIn) {
      const localMx = (bo.mouse.x - (bo.cardX + wobbleX)) / bo.cardScale;
      const localMy = (bo.mouse.y - bo.cardY) / bo.cardScale;
      cCtx.save();
      cCtx.scale(1 / bo.cardScale, 1 / bo.cardScale);
      drawBreakoutMouse(cCtx, localMx * bo.cardScale, localMy * bo.cardScale, bo.mouse, now, 'front');
      cCtx.restore();
    }

    // Foreground Orange Cat (stands proudly in foreground, turns around on wobble, bashes right border 3x!)
    const catLungeX = bo.catHitLunge * 58;
    const catBaseX = -26 + catLungeX;
    const catBaseY = 20 + bo.catCrouchAmt * 10;

    // Foreground contact shadow
    cCtx.fillStyle = 'rgba(10, 12, 26, 0.56)';
    cCtx.beginPath();
    cCtx.ellipse(catBaseX, catBaseY + 34, 42, 9, 0, 0, Math.PI * 2);
    cCtx.fill();

    // Fiery aura behind flaming Orange Cat
    for (let i = 0; i < 6; i++) {
      const ph = (now * 0.0032 + i * 0.17) % 1;
      const fx = catBaseX + Math.cos(i * 1.15 + now * 0.004) * (24 + ph * 10);
      const fy = catBaseY + 14 - ph * 64;
      const sz = (1 - ph) * (bo.catFury ? 10 : 7);
      cCtx.fillStyle = i % 2 === 0 ? '#ff4d6d' : '#ffd166';
      cCtx.globalAlpha = (1 - ph) * 0.85;
      cCtx.fillRect(fx - sz / 2, fy - sz / 2, sz, sz);
    }
    cCtx.globalAlpha = 1;

    const mockCat = {
      index: 1,
      profile: CAT_PROFILES[1],
      state: 'perfect',
      progress: 1,
      vitality: bo.carryVitality,
      wakeProgress: 1,
      alreadyAwake: true,
      keyAngle: cardDeck.keyAngle,
      keyJitterAngle: bo.catFury ? Math.sin(now * 0.07) * 0.25 : 0,
      keyJitterX: 0,
      keyJitterY: 0,
      tailPhase: cardDeck.tailPhase,
      clickFlash: bo.catCrouchAmt * 0.65,
      showVisualClick: false,
    };

    cCtx.save();
    const turnHop = bo.catSurprisedTimer > 0.55 ? -Math.sin(((bo.catSurprisedTimer - 0.55) / 0.23) * Math.PI) * 14 : 0;
    cCtx.translate(catBaseX, catBaseY + turnHop);
    const facingDir = bo.catTurned ? 1 : -1;
    const crouchSX = (1 + bo.catCrouchAmt * 0.16) * facingDir;
    const crouchSY = 1 - bo.catCrouchAmt * 0.16;
    cCtx.scale(crouchSX, crouchSY);
    drawCat(cCtx, 0, -4, 4.95, mockCat, now);
    cCtx.restore();

    // Paw-slam impact visual right on inner right border: squashed paw pad + 3 fiery claw slash arcs!
    if (bo.pawPrintTimer > 0) {
      const pa = Math.min(1, bo.pawPrintTimer / 0.16);
      const px = hw - 13 + bendPx * 0.55;
      const py = -4;
      const pSc = bo.pawPrintLevel >= 2 ? 1.28 : 1.02;
      cCtx.save();
      cCtx.globalAlpha = pa;
      cCtx.translate(px, py);
      cCtx.scale(pSc, pSc);
      cCtx.strokeStyle = bo.pawPrintLevel >= 2 ? '#ff2e4c' : '#ffd166';
      cCtx.lineWidth = bo.pawPrintLevel >= 2 ? 4 : 3;
      [-14, 0, 14].forEach((dy, idx) => {
        cCtx.beginPath();
        cCtx.moveTo(-26, dy - 10);
        cCtx.quadraticCurveTo(-8, dy + (idx - 1) * 4, 8, dy + 6);
        cCtx.stroke();
      });
      cCtx.fillStyle = '#fb923c';
      cCtx.strokeStyle = '#141626';
      cCtx.lineWidth = 2;
      cCtx.beginPath();
      cCtx.ellipse(0, 2, 13, 15, 0.15, 0, Math.PI * 2);
      cCtx.fill();
      cCtx.stroke();
      cCtx.fillStyle = '#f472b6';
      cCtx.beginPath();
      cCtx.ellipse(-1, 5, 6.5, 6, 0, 0, Math.PI * 2);
      cCtx.fill();
      [
        [-8, -5],
        [-3, -9],
        [3, -9],
        [7, -4],
      ].forEach(([tx, ty]) => {
        cCtx.beginPath();
        cCtx.arc(tx, ty, 3, 0, Math.PI * 2);
        cCtx.fill();
      });
      cCtx.restore();
    }

    // Startled "?!" OR Angry "💢" icon above Orange Cat!
    if (bo.catSurprisedTimer > 0) {
      cCtx.save();
      cCtx.font = '900 22px "PingFang SC", "Microsoft YaHei", sans-serif';
      cCtx.textAlign = 'center';
      cCtx.fillStyle = '#141626';
      cCtx.fillText('?!', catBaseX + 34, catBaseY - 56);
      cCtx.fillStyle = '#ffd166';
      cCtx.fillText('?!', catBaseX + 32, catBaseY - 58);
      cCtx.restore();
    } else if (bo.catFury) {
      const pulse = 1 + Math.sin(now * 0.025) * 0.14;
      cCtx.save();
      cCtx.translate(catBaseX + 32, catBaseY - 56);
      cCtx.scale(pulse, pulse);
      cCtx.font = '900 20px "PingFang SC", sans-serif';
      cCtx.textAlign = 'center';
      cCtx.fillText('💢', 0, 0);
      cCtx.restore();
    }

    // Header label (fades gently as camera goes deep into the card world)
    cCtx.save();
    cCtx.globalAlpha = Math.max(0.2, 1 - bo.depthAmt * 0.65);
    cCtx.textAlign = 'left';
    cCtx.font = 'bold 13px "PingFang SC", "Microsoft YaHei", sans-serif';
    cCtx.fillStyle = '#f8fafc';
    cCtx.fillText('🛡️ 铁皮橘猫', -hw + 16, -hh + 28);
    cCtx.textAlign = 'right';
    cCtx.fillStyle = '#ff4d6d';
    cCtx.fillText('🔥 猫力全开', hw - 16, -hh + 28);
    cCtx.restore();

    // --- FULL-FUSION SHATTER & CRACK VISUALS ON HIT 1 & HIT 2 ---
    if (bo.crackLevel >= 1) {
      cCtx.save();
      const ox = hw - 3 + bendPx * 0.72;
      const oy = -4;

      // 1. Translucent polygonal glass shatter facets with diagonal specular sheen!
      const facets1 = [
        { pts: [[0, 0], [-28, -16], [-18, -42], [2, -26]], fill: 'rgba(224, 242, 254, 0.22)' },
        { pts: [[0, 0], [-26, 14], [-14, 38], [2, 24]], fill: 'rgba(255, 251, 235, 0.18)' },
        { pts: [[-28, -16], [-52, -32], [-44, -6], [-22, 4]], fill: 'rgba(186, 230, 253, 0.16)' },
        { pts: [[-26, 14], [-48, 34], [-58, 10], [-24, 0]], fill: 'rgba(254, 240, 138, 0.15)' },
      ];
      facets1.forEach((f) => {
        cCtx.fillStyle = f.fill;
        cCtx.beginPath();
        f.pts.forEach(([px, py], i) => (i === 0 ? cCtx.moveTo(ox + px, oy + py) : cCtx.lineTo(ox + px, oy + py)));
        cCtx.closePath();
        cCtx.fill();
        cCtx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
        cCtx.lineWidth = 1.1;
        cCtx.stroke();
      });

      // 2. Jagged punched-out breach leaking the real Midnight Alley outside world!
      cCtx.save();
      cCtx.beginPath();
      if (bo.crackLevel === 1) {
        cCtx.moveTo(ox + 6, oy - 22);
        cCtx.lineTo(ox - 18, oy - 8);
        cCtx.lineTo(ox - 11, oy + 4);
        cCtx.lineTo(ox - 20, oy + 16);
        cCtx.lineTo(ox + 6, oy + 26);
      } else {
        cCtx.moveTo(ox + 12, oy - 68);
        cCtx.lineTo(ox - 24, oy - 48);
        cCtx.lineTo(ox - 14, oy - 24);
        cCtx.lineTo(ox - 52, oy - 8);
        cCtx.lineTo(ox - 30, oy + 14);
        cCtx.lineTo(ox - 46, oy + 42);
        cCtx.lineTo(ox - 16, oy + 62);
        cCtx.lineTo(ox + 12, oy + 76);
      }
      cCtx.closePath();
      cCtx.save();
      cCtx.clip();
      if (breakoutAlleyImg && breakoutAlleyImg.complete && breakoutAlleyImg.naturalWidth > 0) {
        cCtx.drawImage(breakoutAlleyImg, -hw - 40, -hh - 20, CARD_DECK_W * 1.9, CARD_DECK_H * 1.35);
        cCtx.fillStyle = bo.crackLevel >= 2 ? 'rgba(56, 189, 248, 0.16)' : 'rgba(254, 240, 138, 0.35)';
        cCtx.fillRect(-hw, -hh, CARD_DECK_W + 60, CARD_DECK_H);
      } else {
        const leakGrad = cCtx.createLinearGradient(ox - 50, oy, ox + 10, oy);
        leakGrad.addColorStop(0, '#1e3a5f');
        leakGrad.addColorStop(1, '#38bdf8');
        cCtx.fillStyle = leakGrad;
        cCtx.fillRect(ox - 60, oy - 80, 80, 160);
      }
      cCtx.restore();
      cCtx.strokeStyle = bo.crackLevel >= 2 ? '#7dd3fc' : '#fef08a';
      cCtx.lineWidth = bo.crackLevel >= 2 ? 3.2 : 2.2;
      cCtx.stroke();
      cCtx.restore();

      // Hit 2: Shifted / displaced shattered mirror chunks along the right half!
      if (bo.crackLevel >= 2) {
        const shifted = [
          { pts: [[-52, -8], [-86, -48], [-58, -76], [-24, -48]], dx: 4, dy: -3 },
          { pts: [[-30, 14], [-82, 46], [-56, 78], [-16, 62]], dx: 5, dy: 4 },
          { pts: [[-52, -8], [-98, 4], [-82, 46], [-30, 14]], dx: 3, dy: 1 },
        ];
        shifted.forEach((ch) => {
          cCtx.save();
          cCtx.translate(ch.dx, ch.dy);
          cCtx.fillStyle = 'rgba(186, 230, 253, 0.20)';
          cCtx.beginPath();
          ch.pts.forEach(([px, py], i) => (i === 0 ? cCtx.moveTo(ox + px, oy + py) : cCtx.lineTo(ox + px, oy + py)));
          cCtx.closePath();
          cCtx.fill();
          cCtx.strokeStyle = '#e0f2fe';
          cCtx.lineWidth = 1.6;
          cCtx.stroke();
          cCtx.restore();
        });
      }

      // Charge crouch light rays blasting outward through cracks right before Hit 3!
      if (bo.catCrouchAmt > 0.05) {
        cCtx.save();
        cCtx.globalAlpha = bo.catCrouchAmt * 0.85;
        const beam = cCtx.createRadialGradient(ox - 12, oy, 6, ox - 12, oy, 130);
        beam.addColorStop(0, '#ffffff');
        beam.addColorStop(0.4, 'rgba(125, 211, 252, 0.72)');
        beam.addColorStop(1, 'rgba(255, 209, 102, 0)');
        cCtx.fillStyle = beam;
        cCtx.beginPath();
        cCtx.arc(ox - 12, oy, 130, 0, Math.PI * 2);
        cCtx.fill();
        cCtx.restore();
      }

      // Crisp branching fracture spiderweb (blazes incandescent white-gold during charge crouch!)
      const blaze = bo.catCrouchAmt > 0.05;
      const drawCrackBranch = (pts, width, color) => {
        cCtx.strokeStyle = color;
        cCtx.lineWidth = width;
        cCtx.beginPath();
        pts.forEach(([px, py], idx) => {
          if (idx === 0) cCtx.moveTo(ox + px, oy + py);
          else cCtx.lineTo(ox + px, oy + py);
        });
        cCtx.stroke();
      };
      const cracks1 = [
        [[0, 0], [-26, -14], [-48, -32], [-66, -24]],
        [[0, 0], [-22, 12], [-44, 34]],
        [[-26, -14], [-34, -46]],
      ];
      cracks1.forEach((pts) => {
        drawCrackBranch(pts, blaze ? 6.5 : 4.2, blaze ? 'rgba(255, 209, 102, 0.9)' : 'rgba(20, 14, 28, 0.85)');
        drawCrackBranch(pts, blaze ? 3.2 : 2.0, '#fffbeb');
      });
      if (bo.crackLevel >= 2) {
        const cracks2 = [
          [[0, -6], [-42, -52], [-88, -86], [-126, -72]],
          [[0, 6], [-38, 42], [-84, 78], [-128, 66]],
          [[-44, 34], [-72, 18], [-108, 28]],
          [[-48, -32], [-86, -12], [-118, -22]],
        ];
        cracks2.forEach((pts) => {
          drawCrackBranch(pts, blaze ? 7.5 : 4.8, blaze ? 'rgba(255, 77, 109, 0.92)' : 'rgba(20, 14, 28, 0.9)');
          drawCrackBranch(pts, blaze ? 3.6 : 2.4, blaze ? '#ffffff' : '#ffd166');
        });
      }

      // Jagged chipped dark paint/glass scar along the damaged right rim!
      cCtx.fillStyle = '#090814';
      cCtx.beginPath();
      cCtx.moveTo(ox + 3, oy - (bo.crackLevel >= 2 ? 42 : 18));
      cCtx.lineTo(ox - (bo.crackLevel >= 2 ? 16 : 9), oy - 6);
      cCtx.lineTo(ox - (bo.crackLevel >= 2 ? 10 : 5), oy + 6);
      cCtx.lineTo(ox - (bo.crackLevel >= 2 ? 18 : 8), oy + 16);
      cCtx.lineTo(ox + 3, oy + (bo.crackLevel >= 2 ? 46 : 20));
      cCtx.closePath();
      cCtx.fill();
      cCtx.restore();
    }

    // Converging anime speedlines during tense charge crouch right before Hit 3!
    if (bo.catCrouchAmt > 0.08) {
      cCtx.save();
      cCtx.globalAlpha = bo.catCrouchAmt * 0.72;
      cCtx.strokeStyle = '#fffbeb';
      cCtx.lineWidth = 2;
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 + now * 0.012;
        cCtx.beginPath();
        cCtx.moveTo(catBaseX + Math.cos(a) * 115, catBaseY + Math.sin(a) * 115);
        cCtx.lineTo(catBaseX + Math.cos(a) * 56, catBaseY + Math.sin(a) * 56);
        cCtx.stroke();
      }
      cCtx.restore();
    }

    cCtx.restore(); // end inner card clip

    // --- OUTER BRASS & CRIMSON DOUBLE FRAME (visibly bows outward & snaps open on Hit 2!) ---
    traceCardPath(0);
    cCtx.strokeStyle = bo.catFury ? '#ff2e4c' : '#ffd166';
    cCtx.lineWidth = 4.5;
    cCtx.stroke();

    traceCardPath(5);
    cCtx.strokeStyle = 'rgba(255, 243, 176, 0.65)';
    cCtx.lineWidth = 1.6;
    cCtx.stroke();

    // Visible snapped glowing gap right through the bent right brass rim on Hit 2!
    if (bo.crackLevel >= 2) {
      cCtx.save();
      cCtx.fillStyle = '#7dd3fc';
      cCtx.beginPath();
      cCtx.moveTo(hw + bendPx * 0.55 - 4, -18);
      cCtx.lineTo(hw + bendPx * 0.55 + 7, -6);
      cCtx.lineTo(hw + bendPx * 0.55 - 2, 12);
      cCtx.lineTo(hw + bendPx * 0.55 - 9, 2);
      cCtx.closePath();
      cCtx.fill();
      cCtx.restore();
    }

    // Corner brass rivets (Right rivets physically missing once popped off on Hit 2!)
    [
      [-hw + 12, -hh + 12, false],
      [hw - 12, -hh + 12, true],
      [-hw + 12, hh - 12, false],
      [hw - 12, hh - 12, true],
    ].forEach(([rx, ry, isRight]) => {
      if (isRight && bo.rightRivetsPopped) {
        cCtx.fillStyle = '#0b0a18';
        cCtx.beginPath();
        cCtx.arc(rx, ry, 3.2, 0, Math.PI * 2);
        cCtx.fill();
        return;
      }
      cCtx.fillStyle = '#ffd166';
      cCtx.beginPath();
      cCtx.arc(rx, ry, 3.2, 0, Math.PI * 2);
      cCtx.fill();
    });

    // Speech bubble above Orange Cat inside card ("喵！我要打十个！" -> "?! 我的小鱼干!!" -> "站住！！💢")
    if (cardDeck.catCard.bubbleText && cardDeck.catCard.bubbleTimer > 0) {
      const txt = cardDeck.catCard.bubbleText;
      const alpha = Math.min(1, cardDeck.catCard.bubbleTimer / 0.25);
      cCtx.save();
      cCtx.globalAlpha = alpha;
      cCtx.font = '900 12.5px "PingFang SC", "Microsoft YaHei", sans-serif';
      const tw = cCtx.measureText(txt).width + 20;
      const bx = catBaseX - tw / 2;
      const by = catBaseY - 94;
      cCtx.fillStyle = '#fffbeb';
      cCtx.strokeStyle = '#141626';
      cCtx.lineWidth = 2.2;
      cCtx.beginPath();
      cCtx.roundRect(bx, by, tw, 26, 8);
      cCtx.fill();
      cCtx.stroke();
      cCtx.textAlign = 'center';
      cCtx.textBaseline = 'middle';
      cCtx.fillStyle = '#141626';
      cCtx.fillText(txt, catBaseX, by + 13.5);
      cCtx.restore();
    }

    cCtx.restore();
  }

  function renderCardBreakoutCutscene(cCtx, w, h, now) {
    const bo = cardDeck.breakout;
    if (!bo || !bo.active) return;

    // 1. Dark workbench backdrop (fades seamlessly into Midnight Alley once shattered!)
    const bgGrad = cCtx.createRadialGradient(w / 2, h * 0.44, 30, w / 2, h * 0.5, w * 0.65);
    bgGrad.addColorStop(0, '#221f42');
    bgGrad.addColorStop(0.65, '#131226');
    bgGrad.addColorStop(1, '#0b0a18');
    cCtx.fillStyle = bgGrad;
    cCtx.fillRect(0, 0, w, h);

    // 2. Unfolding Midnight Alley Battlefield (expands smoothly once Hit 3 shatters the card!)
    if (bo.battleUnfold > 0.01) {
      drawBreakoutUnfoldingAlley(cCtx, w, h, bo.battleUnfold, now);
    }

    // 3. Sliding-out Left Stamina Card (Beat 1)
    if (bo.staminaAlpha > 0.02) {
      const origS = { ...cardDeck.staminaCard };
      cardDeck.staminaCard.x = bo.staminaX;
      cardDeck.staminaCard.y = bo.staminaY;
      cardDeck.staminaCard.scale = bo.staminaScaleY;
      cardDeck.staminaCard.alpha = bo.staminaAlpha;
      cCtx.save();
      cCtx.translate(bo.staminaX, bo.staminaY);
      cCtx.scale(bo.staminaScaleX / Math.max(0.05, bo.staminaScaleY), 1);
      cCtx.translate(-bo.staminaX, -bo.staminaY);
      drawStaminaOnboardingCard(cCtx, now);
      cCtx.restore();
      cardDeck.staminaCard = origS;
    }

    // 3b. Cameo 3D Flip-Tuck of Stamina Card into Top HUD as Battlefield Unfolds ("气力卡翻转收起")
    if (bo.shattered && bo.staminaFlipCameo < 1) {
      const fp = bo.staminaFlipCameo;
      const flipCos = Math.cos(fp * Math.PI);
      const sx = Math.max(0.04, Math.abs(flipCos));
      const tuckX = 110 + fp * 140;
      const tuckY = 148 - fp * 135;
      const tuckScale = 0.44 * (1 - fp * 0.65);
      cCtx.save();
      cCtx.globalAlpha = Math.max(0, 1 - fp * 1.15);
      cCtx.translate(tuckX, tuckY);
      cCtx.rotate(-0.12 - fp * 0.28);
      cCtx.scale(tuckScale * sx, tuckScale);
      drawOnboardingCardBack(cCtx, CARD_DECK_W, CARD_DECK_H, now);
      cCtx.restore();
    }

    // 4. Zoomed Orange Cat Card (until Hit 3 shatters it!)
    if (!bo.shattered) {
      drawBreakoutOrangeCard(cCtx, bo, now);

      // 4th-Wall Seam Sparkle + Mouse BACK HALF sticking out into the outer dark void!
      if (bo.mouse.visible) {
        const cardRight = bo.cardX + (CARD_DECK_W * bo.cardScale) / 2;
        if (bo.mouse.halfIn) {
          // Glowing 4th-wall portal seam right on the right brass border!
          cCtx.save();
          cCtx.strokeStyle = `rgba(255, 236, 153, ${bo.mouse.seamPulse})`;
          cCtx.lineWidth = 3;
          cCtx.beginPath();
          cCtx.moveTo(cardRight, bo.mouse.y - 22);
          cCtx.lineTo(cardRight, bo.mouse.y + 22);
          cCtx.stroke();
          cCtx.restore();
          drawBreakoutMouse(cCtx, bo.mouse.x, bo.mouse.y, bo.mouse, now, 'back');
        } else {
          drawBreakoutMouse(cCtx, bo.mouse.x, bo.mouse.y, bo.mouse, now, 'full');
        }
      }
    } else {
      // 5. Shattered Card -> Orange Cat leaps heroically out of the card straight onto (168, 314)!
      const catScale = 4.95 + (2.75 - 4.95) * Math.min(1, bo.leapProgress * 1.05);
      const mockCat = {
        index: 1,
        profile: CAT_PROFILES[1],
        state: 'perfect',
        progress: 1,
        vitality: bo.carryVitality,
        wakeProgress: 1,
        alreadyAwake: true,
        keyAngle: cardDeck.keyAngle,
        keyJitterAngle: 0,
        keyJitterX: 0,
        keyJitterY: 0,
        tailPhase: cardDeck.tailPhase,
        clickFlash: 0,
        showVisualClick: false,
      };
      // Fiery trail behind leaping Orange Cat
      if (bo.leapProgress < 0.96) {
        cCtx.save();
        cCtx.fillStyle = 'rgba(255, 77, 109, 0.34)';
        cCtx.beginPath();
        cCtx.arc(bo.catWorldX + 12, bo.catWorldY - 4, 34, 0, Math.PI * 2);
        cCtx.fill();
        cCtx.restore();
      }
      drawCat(cCtx, bo.catWorldX - 3, bo.catWorldY - 3, catScale, mockCat, now);
    }

    // 6. Mouse run-away dust puffs
    bo.dustPuffs.forEach((dp) => {
      cCtx.save();
      cCtx.globalAlpha = Math.max(0, dp.life);
      cCtx.fillStyle = '#cbd5e1';
      cCtx.beginPath();
      cCtx.arc(dp.x, dp.y, dp.r, 0, Math.PI * 2);
      cCtx.fill();
      cCtx.restore();
    });

    // 7. Exploding 3D Tumbling Card Shards!
    bo.shards.forEach((sh) => {
      cCtx.save();
      cCtx.globalAlpha = Math.max(0, Math.min(1, sh.life / 0.45));
      cCtx.translate(sh.x, sh.y);
      cCtx.rotate(sh.rot);
      cCtx.scale(1, Math.max(0.18, Math.abs(Math.cos(sh.tumble))));
      if (sh.kind === 'brass') {
        cCtx.fillStyle = '#ffd166';
        cCtx.strokeStyle = '#92400e';
        cCtx.lineWidth = 1.5;
        cCtx.fillRect(-sh.w / 2, -sh.h / 2, sh.w, sh.h);
        cCtx.strokeRect(-sh.w / 2, -sh.h / 2, sh.w, sh.h);
      } else if (sh.kind === 'rivet') {
        cCtx.fillStyle = '#ff4d6d';
        cCtx.beginPath();
        cCtx.arc(0, 0, 4, 0, Math.PI * 2);
        cCtx.fill();
      } else if (sh.kind === 'glass') {
        cCtx.fillStyle = 'rgba(255, 251, 235, 0.82)';
        cCtx.beginPath();
        cCtx.moveTo(-sh.w / 2, -sh.h / 2);
        cCtx.lineTo(sh.w / 2, -sh.h * 0.15);
        cCtx.lineTo(-sh.w * 0.1, sh.h / 2);
        cCtx.closePath();
        cCtx.fill();
      } else {
        cCtx.fillStyle = '#1b1834';
        cCtx.strokeStyle = '#ff2e4c';
        cCtx.lineWidth = 1.8;
        cCtx.fillRect(-sh.w / 2, -sh.h / 2, sh.w, sh.h);
        cCtx.strokeRect(-sh.w / 2, -sh.h / 2, sh.w, sh.h);
      }
      cCtx.restore();
    });

    // 8. Expanding shockwave rings & burst sparks
    cardDeck.rings.forEach((r) => {
      cCtx.save();
      cCtx.globalAlpha = Math.max(0, r.life);
      cCtx.strokeStyle = r.color;
      cCtx.lineWidth = 4 * r.life + 1;
      cCtx.beginPath();
      cCtx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      cCtx.stroke();
      cCtx.restore();
    });
    cardDeck.sparks.forEach((sp) => {
      cCtx.globalAlpha = Math.max(0, sp.life);
      cCtx.fillStyle = sp.color;
      cCtx.fillRect(Math.round(sp.x), Math.round(sp.y), sp.size, sp.size);
    });
    cCtx.globalAlpha = 1;

    // 8b. Diagonal ascending & progressively enlarging "吱 吱 吱！" beside arriving mouse!
    if (bo.squeakWords && bo.squeakWords.length > 0) {
      bo.squeakWords.forEach((sw) => {
        if (sw.delay > 0) return;
        const p = Math.min(1, sw.age / sw.maxLife);
        const pop = sw.age < 0.16 ? 0.55 + (sw.age / 0.16) * 0.62 : 1.17 - Math.min(0.17, (sw.age - 0.16) * 0.5);
        const grow = 1 + p * 0.28;
        const alpha = p < 0.72 ? 1 : Math.max(0, 1 - (p - 0.72) / 0.28);
        cCtx.save();
        cCtx.globalAlpha = alpha;
        cCtx.translate(sw.x, sw.y);
        cCtx.rotate(sw.rot);
        cCtx.scale(pop * grow, pop * grow);
        cCtx.textAlign = 'center';
        cCtx.textBaseline = 'middle';
        cCtx.font = `900 ${sw.baseSize}px "PingFang SC", "Microsoft YaHei", sans-serif`;
        cCtx.lineWidth = Math.max(3, sw.baseSize * 0.22);
        cCtx.strokeStyle = '#141626';
        cCtx.strokeText(sw.text, 0, 0);
        cCtx.fillStyle = sw.color;
        cCtx.fillText(sw.text, 0, 0);
        cCtx.restore();
      });
    }

    // 8c. Shared ④: Outer Void Shockwave Ripples shaking the space outside the 4th-wall card!
    if (bo.outerRipples && bo.outerRipples.length > 0) {
      bo.outerRipples.forEach((rp) => {
        cCtx.save();
        cCtx.globalAlpha = Math.max(0, rp.life * 0.72);
        cCtx.strokeStyle = rp.color;
        cCtx.lineWidth = 3.2 * rp.life + 1;
        cCtx.setLineDash([10, 6]);
        cCtx.beginPath();
        cCtx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
        cCtx.stroke();
        cCtx.setLineDash([]);
        cCtx.restore();
      });
    }

    // 9. Style ③: Sharp 4/8-Point Starburst, High-Contrast Impact Frame & Comic Stamps ("咔！" / "咔嚓!!")!
    if (bo.hitStarTimer > 0) {
      const cardRight = bo.cardX + (CARD_DECK_W * bo.cardScale) / 2 + bo.frameBend * 14;
      const sx = cardRight;
      const sy = bo.cardY - 4;
      const p = bo.hitStarTimer / (bo.hitStarLevel >= 2 ? 0.30 : 0.24);
      const spikes = bo.hitStarLevel >= 2 ? 8 : 4;
      const outerR = (bo.hitStarLevel >= 2 ? 78 : 54) * (1.15 - p * 0.25);
      const innerR = outerR * 0.20;
      cCtx.save();
      cCtx.globalAlpha = Math.min(1, p * 1.4);
      cCtx.translate(sx, sy);
      cCtx.rotate(bo.hitStarLevel >= 2 ? 0.25 : 0.08);
      cCtx.fillStyle = '#ffffff';
      cCtx.strokeStyle = bo.hitStarLevel >= 2 ? '#ff4d6d' : '#ffd166';
      cCtx.lineWidth = 2.5;
      cCtx.beginPath();
      for (let i = 0; i < spikes * 2; i++) {
        const a = (i * Math.PI) / spikes;
        const r = i % 2 === 0 ? outerR : innerR;
        if (i === 0) cCtx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else cCtx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      cCtx.closePath();
      cCtx.fill();
      cCtx.stroke();
      cCtx.restore();
    }

    if (bo.impactFrameTimer > 0) {
      cCtx.save();
      const ia = Math.min(1, bo.impactFrameTimer / 0.04);
      cCtx.fillStyle = `rgba(255, 255, 255, ${ia * 0.32})`;
      cCtx.fillRect(0, 0, w, h);
      cCtx.strokeStyle = `rgba(255, 46, 76, ${ia * 0.85})`;
      cCtx.lineWidth = 14;
      cCtx.strokeRect(7, 7, w - 14, h - 14);
      cCtx.restore();
    }

    if (bo.comicStamp) {
      const cs = bo.comicStamp;
      const age = cs.maxTimer - cs.timer;
      const sc = age < 0.10 ? 0.55 + (age / 0.10) * 0.72 : 1.27 - Math.min(0.27, (age - 0.10) * 0.9);
      const jx = age < 0.16 ? (Math.random() - 0.5) * 6 : 0;
      const jy = age < 0.16 ? (Math.random() - 0.5) * 6 : 0;
      cCtx.save();
      cCtx.globalAlpha = Math.min(1, cs.timer / 0.18);
      cCtx.translate(cs.x + jx, cs.y + jy);
      cCtx.rotate(cs.rot);
      cCtx.scale(sc, sc);
      cCtx.textAlign = 'center';
      cCtx.textBaseline = 'middle';
      cCtx.font = `900 ${cs.size}px "PingFang SC", "Microsoft YaHei", sans-serif`;
      cCtx.lineWidth = Math.max(6, cs.size * 0.20);
      cCtx.strokeStyle = '#140b1c';
      cCtx.strokeText(cs.text, 0, 0);
      cCtx.fillStyle = cs.color;
      cCtx.fillText(cs.text, 0, 0);
      cCtx.restore();
    }

    // 9b. Giant Comic "砰!!" Impact Stamp & White-Gold Flash!
    if (bo.boomFlash > 0.02) {
      cCtx.fillStyle = `rgba(255, 248, 220, ${bo.boomFlash * 0.58})`;
      cCtx.fillRect(0, 0, w, h);
    }
    if (bo.boomStampTimer > 0) {
      const p = 1 - bo.boomStampTimer / 0.85;
      const sc = p < 0.25 ? 0.65 + (p / 0.25) * 0.65 : 1.3 - (p - 0.25) * 0.25;
      cCtx.save();
      cCtx.globalAlpha = Math.min(1, bo.boomStampTimer / 0.22);
      cCtx.translate(bo.cardX + 42, bo.cardY - 14);
      cCtx.rotate(-0.12);
      cCtx.scale(sc, sc);
      cCtx.textAlign = 'center';
      cCtx.font = '900 62px "PingFang SC", "Microsoft YaHei", sans-serif';
      cCtx.lineWidth = 10;
      cCtx.strokeStyle = '#140b1c';
      cCtx.strokeText('砰!!', 0, 18);
      cCtx.fillStyle = '#ffd166';
      cCtx.fillText('砰!!', 0, 18);
      cCtx.restore();
    }

    // 10. Subtle unobtrusive skip hint after 0.7s
    if (bo.timer >= 0.7 && bo.timer < 7.2) {
      cCtx.save();
      cCtx.textAlign = 'right';
      cCtx.font = 'bold 11.5px "PingFang SC", "Microsoft YaHei", sans-serif';
      cCtx.fillStyle = 'rgba(203, 213, 225, 0.58)';
      cCtx.fillText('点击画面 / 空格 跳过过场 ⏭', w - 16, h - 14);
      cCtx.restore();
    }
  }

  /**
   * Draws a charming 32-bit pixel white-gloved pointing finger cursor + click/hold/release ripple ring & cue tag!
   * Tip of the index finger points directly at (targetX, targetY).
   * Modes: 'tap' | 'hold' (press & hold) | 'holding' (locked pressed down) | 'release' (lift up off card on RED!)
   */
  function drawPixelPointerHand(cCtx, targetX, targetY, now, mode = 'tap', cueLabel = '') {
    const cycle =
      mode === 'release'
        ? (now * 0.0028) % 1
        : mode === 'holding'
        ? (now * 0.0016) % 1
        : mode === 'hold'
        ? (now * 0.00072) % 1
        : (now * 0.00125) % 1;
    let pressDepth = 0; // 0 = hovering up, 1 = pressed down on target, <0 = lifting off (release!)
    let rippleT = -1;

    if (mode === 'tap') {
      // Smooth bob down -> crisp click press -> spring back up
      if (cycle < 0.34) {
        pressDepth = Math.sin((cycle / 0.34) * Math.PI * 0.5);
      } else if (cycle < 0.54) {
        pressDepth = 1 - ((cycle - 0.34) / 0.2) * 0.15;
        rippleT = (cycle - 0.34) / 0.52;
      } else {
        pressDepth = Math.max(0, 0.85 * (1 - (cycle - 0.54) / 0.32));
        if (cycle < 0.86) rippleT = (cycle - 0.34) / 0.52;
      }
    } else if (mode === 'holding') {
      // Locked pressed down tightly with steady rhythmic grip pulse!
      pressDepth = 1 + Math.sin(cycle * Math.PI * 2) * 0.08;
      rippleT = cycle;
    } else if (mode === 'release') {
      // Rapid spring upward lift-off cue ("松手!")
      const liftEase = 1 - Math.pow(1 - cycle, 2);
      pressDepth = 0.2 - liftEase * 1.9;
      rippleT = cycle;
    } else {
      // Hold mode: press firmly down and STAY pressed for almost the entire cycle (reinforces "一直按紧")
      if (cycle < 0.14) {
        pressDepth = cycle / 0.14;
      } else if (cycle < 0.88) {
        pressDepth = 1;
        rippleT = (cycle - 0.14) / 0.74;
      } else {
        pressDepth = Math.max(0, 1 - (cycle - 0.88) / 0.12);
      }
    }

    cCtx.save();

    // 1. Expanding click / hold / release ripple ring right under fingertip
    if (rippleT >= 0 && rippleT <= 1) {
      const isHoldStyle = mode === 'hold' || mode === 'holding';
      const isReleaseStyle = mode === 'release';
      const r = isReleaseStyle ? 12 + rippleT * 34 : isHoldStyle ? 10 + rippleT * 26 : 8 + rippleT * 24;
      cCtx.save();
      cCtx.strokeStyle = isReleaseStyle ? '#ff2e4c' : isHoldStyle ? '#4ade80' : '#ffd166';
      cCtx.lineWidth = isReleaseStyle ? 3.5 : isHoldStyle ? 3 : 2.5;
      cCtx.globalAlpha = isReleaseStyle
        ? (1 - rippleT * 0.7) * 0.96
        : isHoldStyle
        ? 0.88 * (1 - rippleT * 0.55)
        : (1 - rippleT) * 0.92;
      cCtx.beginPath();
      cCtx.arc(targetX, targetY, r, 0, Math.PI * 2);
      cCtx.stroke();

      // Inner crisp grip / burst flash dot
      cCtx.fillStyle = isReleaseStyle ? '#fff3b0' : isHoldStyle ? '#86efac' : '#fff3b0';
      cCtx.globalAlpha = isHoldStyle ? 0.45 + 0.35 * Math.sin(rippleT * Math.PI) : (1 - rippleT) * 0.78;
      cCtx.beginPath();
      cCtx.arc(targetX, targetY, isHoldStyle ? 5 : 4 + (1 - rippleT) * 3, 0, Math.PI * 2);
      cCtx.fill();

      // Upward release chevrons ("▲ ▲") shooting up when RED release cue is active!
      if (isReleaseStyle) {
        cCtx.textAlign = 'center';
        cCtx.font = '900 14px "PingFang SC", "Microsoft YaHei", sans-serif';
        cCtx.fillStyle = '#fff3b0';
        cCtx.globalAlpha = Math.max(0.25, 1 - rippleT * 0.75);
        cCtx.fillText('▲', targetX + 8, targetY - 12 - rippleT * 22);
        cCtx.fillStyle = '#ff4d6d';
        cCtx.fillText('▲', targetX + 8, targetY - 2 - rippleT * 22);
      }
      cCtx.restore();
    }

    // 2. Pixel white-gloved pointing hand (angled diagonally up-left toward targetX, targetY)
    const hoverOff = (1 - pressDepth) * 11;
    const hx = targetX + hoverOff * 0.85;
    const hy = targetY + (mode === 'release' ? -Math.abs(hoverOff) * 0.95 : hoverOff * 1.1);

    cCtx.save();
    cCtx.translate(hx, hy);
    cCtx.rotate(-0.38 + Math.max(-0.25, Math.min(0.15, pressDepth * 0.1)));
    const s = 3; // crisp 3px pixel unit

    // Soft drop shadow on card surface
    cCtx.save();
    cCtx.translate(4, 6 + Math.max(0, 1 - pressDepth) * 4);
    cCtx.fillStyle = 'rgba(8, 10, 22, 0.45)';
    cCtx.fillRect(-1 * s, 0, 9 * s, 11 * s);
    cCtx.restore();

    // 12x13 pixel hand grid (0=empty, 1=dark outline #141626, 2=warm ivory glove #fffbeb, 3=soft shadow #cbd5e1, 4=brass cuff #facc15)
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
      '4': mode === 'release' ? '#ff2e4c' : '#facc15',
    };
    // Offset so the fingertip ('1221' at col 1..2, row 0) sits right on (0, 0)
    const ox = -1.5 * s;
    const oy = 0;
    for (let r = 0; r < handMap.length; r++) {
      const row = handMap[r];
      for (let c = 0; c < row.length; c++) {
        const ch = row[c];
        if (ch === '0') continue;
        cCtx.fillStyle = palette[ch];
        cCtx.fillRect(Math.round(ox + c * s), Math.round(oy + r * s), s, s);
      }
    }
    cCtx.restore();

    // 3. Crisp floating diegetic action pill attached right beside the hand ("一直按紧!" vs "变红！快松手！")
    if (cueLabel) {
      const isRel = mode === 'release';
      cCtx.save();
      cCtx.font = 'bold 11.5px "PingFang SC", "Microsoft YaHei", sans-serif';
      const tw = cCtx.measureText(cueLabel).width;
      const bw = Math.ceil(tw) + 18;
      const bh = 24;
      const bx = Math.round(hx - bw * 0.25);
      const by = Math.round(isRel ? hy - 34 : hy + 38);
      cCtx.fillStyle = isRel ? 'rgba(190, 18, 60, 0.96)' : 'rgba(16, 48, 32, 0.94)';
      cCtx.fillRect(bx, by, bw, bh);
      cCtx.strokeStyle = isRel ? '#fff3b0' : '#4ade80';
      cCtx.lineWidth = 2;
      cCtx.strokeRect(bx, by, bw, bh);
      cCtx.fillStyle = isRel ? '#fff3b0' : '#bbf7d0';
      cCtx.textAlign = 'center';
      cCtx.fillText(cueLabel, bx + bw / 2, by + 16);
      cCtx.restore();
    }

    cCtx.restore();
  }

  /**
   * Draws a charming 32-bit pixel white-gloved THUMBS-UP (👍) encouragement cursor over the flaming Orange Cat!
   */
  function drawPixelThumbsUpHand(cCtx, targetX, targetY, now) {
    const cycle = (now * 0.0016) % 1;
    const bounce = Math.sin(cycle * Math.PI * 2);
    const popScale = 1 + Math.max(0, bounce) * 0.14;
    const bobY = -Math.max(0, bounce) * 9;

    cCtx.save();

    // 1. Warm golden-rose encouragement ripple halo
    const r = 14 + cycle * 30;
    cCtx.strokeStyle = '#ffd166';
    cCtx.lineWidth = 2.8;
    cCtx.globalAlpha = (1 - cycle) * 0.88;
    cCtx.beginPath();
    cCtx.arc(targetX, targetY + 4, r, 0, Math.PI * 2);
    cCtx.stroke();
    cCtx.globalAlpha = 1;

    // Tiny floating sparkles around thumbs-up!
    const sparkOffs = [
      [-24, -22, '#ffd166'],
      [24, -18, '#ff4d6d'],
      [20, 14, '#fffbeb'],
    ];
    sparkOffs.forEach(([sx, sy, col], idx) => {
      const sp = ((now * 0.0022 + idx * 0.33) % 1);
      const a = Math.sin(sp * Math.PI);
      if (a > 0.1) {
        cCtx.globalAlpha = a * 0.9;
        cCtx.fillStyle = col;
        const px = Math.round(targetX + sx);
        const py = Math.round(targetY + sy - sp * 10);
        cCtx.fillRect(px - 3, py, 7, 2);
        cCtx.fillRect(px, py - 3, 2, 7);
      }
    });
    cCtx.globalAlpha = 1;

    // 2. Crisp 12x12 pixel white-gloved THUMBS-UP bitmap (1=outline, 2=ivory glove, 3=shadow, 4=golden cuff)
    cCtx.translate(targetX, targetY + bobY);
    cCtx.rotate(-0.14 + bounce * 0.08);
    cCtx.scale(popScale, popScale);
    const s = 3;
    const thumbMap = [
      '000011000000',
      '000122100000',
      '000122100000',
      '001222100000',
      '012222111100',
      '144122222210',
      '144122222310',
      '144122222210',
      '144122222310',
      '144122223310',
      '011122333100',
      '000011111000',
    ];
    const palette = {
      '1': '#141626',
      '2': '#fffbeb',
      '3': '#cbd5e1',
      '4': '#facc15',
    };
    const ox = -6 * s;
    const oy = -6 * s;
    // Soft drop shadow
    cCtx.fillStyle = 'rgba(8, 10, 22, 0.44)';
    cCtx.fillRect(Math.round(ox + 5), Math.round(oy + 12), 10 * s, 8 * s);
    for (let r = 0; r < thumbMap.length; r++) {
      const row = thumbMap[r];
      for (let c = 0; c < row.length; c++) {
        const ch = row[c];
        if (ch === '0') continue;
        cCtx.fillStyle = palette[ch];
        cCtx.fillRect(Math.round(ox + c * s), Math.round(oy + r * s), s, s);
      }
    }
    cCtx.restore();
  }


  function getCardOnboardingPoint(e) {
    const rect = cardOnboardingCanvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * STAGE_W,
      y: ((e.clientY - rect.top) / rect.height) * STAGE_H,
    };
  }

  function hitTestCardTransform(pt, cardTf) {
    const hw = (CARD_DECK_W * cardTf.scale) / 2;
    const hh = (CARD_DECK_H * cardTf.scale) / 2;
    return Math.abs(pt.x - cardTf.x) <= hw && Math.abs(pt.y - cardTf.y) <= hh;
  }

  if (cardOnboardingCanvas) {
    cardOnboardingCanvas.addEventListener('pointermove', (e) => {
      if (!cardDeck.active) return;
      const pt = getCardOnboardingPoint(e);
      if (cardDeck.step === 1 && hitTestCardTransform(pt, cardDeck.staminaCard)) {
        cardDeck.hoverTarget = 'stamina';
      } else if ((cardDeck.step === 2 || cardDeck.step === 3) && hitTestCardTransform(pt, cardDeck.catCard)) {
        cardDeck.hoverTarget = 'cat';
      } else {
        cardDeck.hoverTarget = null;
      }
      cardOnboardingCanvas.style.cursor = cardDeck.hoverTarget ? 'pointer' : 'default';
    });

    cardOnboardingCanvas.addEventListener('pointerdown', (e) => {
      if (!cardDeck.active) return;
      e.preventDefault();
      if (cardDeck.breakout && cardDeck.breakout.active) {
        if (cardDeck.breakout.timer >= 0.65) {
          finishCardBreakoutCutscene();
        }
        return;
      }
      const pt = getCardOnboardingPoint(e);
      if (cardDeck.step === 1) {
        if (hitTestCardTransform(pt, cardDeck.staminaCard)) {
          pulseCardDeckStamina();
        } else if (pt.x > cardDeck.staminaCard.x + CARD_DECK_W * 0.45) {
          // Clicking the peeking next card flips straight to Page 2!
          setCardOnboardingStep(2);
        }
      } else if (cardDeck.step === 2) {
        if (hitTestCardTransform(pt, cardDeck.catCard)) {
          pokeCardDeckCat();
        } else if (hitTestCardTransform(pt, cardDeck.staminaCard)) {
          setCardOnboardingStep(1);
        }
      } else if (cardDeck.step === 3) {
        if (hitTestCardTransform(pt, cardDeck.catCard)) {
          if (cardDeck.completed && cardDeck.resultKind === 'perfect') {
            // Praise the flaming Orange Cat (👍) -> seamlessly flows into 4th-wall Breakout!
            praiseCardDeckCat();
          } else {
            try {
              cardOnboardingCanvas.setPointerCapture(e.pointerId);
            } catch (_) {
              // ignore
            }
            startCardDeckWinding();
          }
        } else if (hitTestCardTransform(pt, cardDeck.staminaCard)) {
          pulseCardDeckStamina();
        }
      }
    });

    cardOnboardingCanvas.addEventListener('pointerup', () => {
      if (cardDeck.active && cardDeck.winding) releaseCardDeckWinding();
    });
    cardOnboardingCanvas.addEventListener('pointercancel', () => {
      if (cardDeck.active && cardDeck.winding) releaseCardDeckWinding();
    });
  }

  if (btnCardTutSkip) {
    btnCardTutSkip.addEventListener('click', () => closeCardOnboarding('play'));
  }
  if (btnCardTutPrev) {
    btnCardTutPrev.addEventListener('click', () => setCardOnboardingStep(cardDeck.step - 1));
  }
  if (btnCardTutNext) {
    btnCardTutNext.addEventListener('click', () => setCardOnboardingStep(cardDeck.step + 1));
  }
  if (btnCardTutRetry) {
    btnCardTutRetry.addEventListener('click', () => {
      audio.playCardFlip(-1);
      resetCardDeckWindingState();
    });
  }
  if (btnCardTutPractice) {
    btnCardTutPractice.addEventListener('click', () => closeCardOnboarding('practice'));
  }
  if (btnCardTutPlayNow) {
    btnCardTutPlayNow.addEventListener('click', () => closeCardOnboarding('play'));
  }
  cardGearDots.forEach((dot) => {
    dot.addEventListener('click', () => {
      const targetStep = parseInt(dot.dataset.cardStep, 10);
      if (targetStep >= 1 && targetStep <= 3) setCardOnboardingStep(targetStep);
    });
  });

  // --- Interactive 3-Step Zero-Penalty Winding Tutorial ---

  function clearTutorialRetryTimer() {
    if (tutorial.retryTimer) {
      clearTimeout(tutorial.retryTimer);
      tutorial.retryTimer = null;
    }
  }

  function renderTutorialBar(htmlBody, actions) {
    tutStepPills.forEach((pill) => {
      const s = parseInt(pill.dataset.step, 10);
      pill.classList.toggle('active', s === tutorial.step);
      pill.classList.toggle('done', s < tutorial.step || (s === tutorial.step && tutorial.stepDone));
    });
    tutBodyEl.innerHTML = htmlBody;
    tutActionsEl.innerHTML = '';
    actions.forEach((act) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = act.label;
      if (act.primary) b.className = 'primary';
      b.addEventListener('click', act.onClick);
      tutActionsEl.appendChild(b);
    });
  }

  // Creates ONLY 1 starter cat (铁皮橘猫 with brisk tutorial spring) so newcomers stay 100% focused!
  function createSingleTutorialCat() {
    const starterProfile = {
      ...CAT_PROFILES[1], // 🛡️ 铁皮橘猫 — adorable mascot & clear pear-belly growth!
      minBeats: 3.5,
      maxBeats: 4.5,
      subdivision: 2,
      windowScale: 1.08,
    };
    return {
      index: 0,
      profile: starterProfile,
      x: STAGE_W / 2,
      y: 222,
      state: 'idle',
      progress: 0,
      vitality: 0,
      bonusVitality: 0,
      isBerserk: false,
      spentStamina: 0,
      keyAngle: 0,
      keyJitterAngle: 0,
      keyJitterX: 0,
      keyJitterY: 0,
      tailPhase: 0,
      clickFlash: 0,
      showVisualClick: true,
      session: null,
      resultLabel: '',
      resultColor: '#fff',
    };
  }

  function prepareTrainingCat() {
    stopActiveWindingSilently();
    clearTutorialRetryTimer();
    battle.leaveBattle();
    pageMode = 'winding';
    cats = [createSingleTutorialCat()];
    stamina = BASE_STAMINA;
    maxStamina = BASE_STAMINA;
    syncGhostToCurrent(true);
    updateHud();
    syncPageFlowUI();
    enterFocusMode(cats[0]);
  }

  function startTenMouseTutorialBattle(carryVitality = 135) {
    dismissWelcomeScreen();
    stopActiveWindingSilently();
    clearTutorialRetryTimer();
    closeGuideModal();
    if (cardTutorialOverlayEl) cardTutorialOverlayEl.classList.add('hidden');
    cardDeck.active = false;
    cardDeck.winding = false;
    battle.leaveBattle();
    battleResultModalEl.classList.add('hidden');
    if (!audio.isPlaying) {
      audio.start();
      audio.setMuted(false);
      updateAudioButton();
    }
    tutorial.active = true;
    tutorial.step = 1;
    tutorial.stepDone = false;
    const starter = createSingleTutorialCat();
    starter.state = 'perfect';
    starter.vitality = Math.max(135, carryVitality || 135);
    tutorial.starterCat = starter;
    hudBarEl.classList.remove('tut-spotlight');
    tutorialBarEl.classList.remove('hidden');

    pageMode = 'battle';
    viewMode = 'select';
    clearSiphonVisuals();
    battle.enterTutorialMiniBattle(starter);
    syncBackButton();
    syncPageFlowUI();
  }

  function startTutorial() {
    startTenMouseTutorialBattle(135);
  }

  function exitTutorial(graduated = false) {
    if (tutorialOnlyMode) {
      returnToWelcomeScreen();
      return;
    }
    clearTutorialRetryTimer();
    tutorial.active = false;
    tutorial.step = 0;
    tutorial.stepDone = false;
    tutorial.starterCat = null;
    hudBarEl.classList.remove('tut-spotlight');
    tutorialBarEl.classList.add('hidden');
    resetRound(false, true);
    if (graduated) {
      setTimingReadout('🎉 单猫教学毕业！全队 4 只发条猫已集结（100 气力），点击任意猫猫开始第 1 关！', '#4ade80');
    }
  }

  function enterTutorialStep(step) {
    clearTutorialRetryTimer();
    tutorial.step = step;
    tutorial.stepDone = false;

    if (step === 1) {
      prepareTrainingCat();
      hudBarEl.classList.add('tut-spotlight');
      renderTutorialBar(
        '<strong>1/3 · 轻拧见好就收</strong>：长按画布/空格 → 见<span style="color:#4ade80;">绿圈「叮~」</span>或<span style="color:#c084fc;">紫圈「叮咚!」</span>立刻松手！',
        [
          { label: '▶ 听“叮~”', onClick: () => audio.previewTierChime(1) },
          { label: '▶ 听“叮咚!”', onClick: () => audio.previewTierChime(2) },
        ]
      );
    } else if (step === 2) {
      prepareTrainingCat();
      hudBarEl.classList.remove('tut-spotlight');
      renderTutorialBar(
        '<strong>2/3 · 咔嚓急停</strong>：顶过绿紫圈别松 → 黄铜准星重合、听见<strong>「咔嚓!」+ 星芒</strong>瞬间松手！',
        [
          { label: '▶ 听“咔嚓!”', onClick: () => audio.previewClickSnap() },
        ]
      );
    } else if (step === 3) {
      stopActiveWindingSilently();
      hudBarEl.classList.remove('tut-spotlight');
      const starter = tutorial.starterCat || createSingleTutorialCat();
      pageMode = 'battle';
      viewMode = 'select';
      clearSiphonVisuals();
      battle.enterTutorialMiniBattle(starter);
      syncBackButton();
      syncPageFlowUI();
    }
  }

  function handleTutorialOutcome(kind, vit, cat) {
    if (!tutorial.active) return;

    if (tutorial.step === 1) {
      if (kind === 'early' && vit >= 35) {
        tutorial.stepDone = true;
        renderTutorialBar(
          `✨ <strong>稳稳锁住 ${vit} 活力！</strong>前段超省气——接下来挑战 3 档破格「咔嚓急停」！`,
          [
            { label: '➡ 下一步：挑战咔嚓急停', primary: true, onClick: () => enterTutorialStep(2) },
            { label: '↺ 再练一次', onClick: () => enterTutorialStep(1) },
          ]
        );
      } else if (kind === 'early' && vit < 35) {
        renderTutorialBar(
          '🐾 松得稍早了一点！<strong>1.2 秒后重试</strong>，看到<span style="color:#4ade80;">绿圈「叮~」</span>再松手！',
          [{ label: '↺ 立即重试', onClick: () => enterTutorialStep(1) }]
        );
        tutorial.retryTimer = setTimeout(() => enterTutorialStep(1), 1250);
      } else {
        renderTutorialBar(
          '😆 胆子超大一路冲到底了！<strong>1.4 秒后重试</strong>，这步先见绿/紫圈就松手！',
          [{ label: '↺ 立即重试', onClick: () => enterTutorialStep(1) }]
        );
        tutorial.retryTimer = setTimeout(() => enterTutorialStep(1), 1400);
      }
    } else if (tutorial.step === 2) {
      if (kind === 'perfect') {
        tutorial.stepDone = true;
        tutorial.starterCat = { ...cat };
        renderTutorialBar(
          `🔥 <strong>猫力全开（${vit} 活力 · 3档满能）！</strong>现在带这只猫进桌面体验 30 秒单猫实战！`,
          [
            { label: '⚔️ 下一步：带它进单猫实战 ➡', primary: true, onClick: () => enterTutorialStep(3) },
            { label: '↺ 再抓一次咔嚓', onClick: () => enterTutorialStep(2) },
          ]
        );
      } else if (kind === 'snapped') {
        renderTutorialBar(
          '⚠️ <strong>晚松半拍滑牙了！</strong>记住刚那声清脆「咔嚓」，<strong>1.6 秒后自动重试！</strong>',
          [
            { label: '▶ 听“咔嚓!”', onClick: () => audio.previewClickSnap() },
            { label: '↺ 立即重试', primary: true, onClick: () => enterTutorialStep(2) },
          ]
        );
        tutorial.retryTimer = setTimeout(() => enterTutorialStep(2), 1600);
      } else {
        renderTutorialBar(
          '✨ 稍微提前松手啦~ <strong>1.4 秒后重试</strong>，盯着准星重合 + 咔嚓星芒瞬间再松！',
          [
            { label: '▶ 听“咔嚓!”', onClick: () => audio.previewClickSnap() },
            { label: '↺ 立即重试', primary: true, onClick: () => enterTutorialStep(2) },
          ]
        );
        tutorial.retryTimer = setTimeout(() => enterTutorialStep(2), 1400);
      }
    }
  }

  btnStartTutorial.addEventListener('click', openCardOnboarding);
  if (btnExitTutorial) btnExitTutorial.addEventListener('click', () => exitTutorial(false));

  sliderBpm.addEventListener('input', () => {
    const v = parseInt(sliderBpm.value, 10);
    valBpm.textContent = `${v} BPM`;
    audio.setBpm(v);
  });

  sliderWindow.addEventListener('input', () => {
    baseWindowMs = parseInt(sliderWindow.value, 10);
    valWindow.textContent = `${baseWindowMs} ms`;
  });

  sliderOffset.addEventListener('input', () => {
    audioLatencyOffsetMs = parseInt(sliderOffset.value, 10);
    valOffset.textContent = `${audioLatencyOffsetMs} ms`;
  });

  selectCueMode.addEventListener('change', () => {
    cueMode = selectCueMode.value;
    if (cueMode === 'visual') {
      audio.setMuted(true);
      updateAudioButton();
    } else if (audio.isMuted) {
      audio.setMuted(false);
      updateAudioButton();
    }
  });

  // Universal Cat Tier Jump Debugger (switch any cat & jump directly to any of the 6 states in Focus Mode!)
  function syncDebugInspectorUI() {
    const cur = cats[selectedCatIdx] || cats[0];
    if (!cur) return;
    const roleInfo = ROLE_REGISTRY[cur.profile.roleKey];
    if (debugCatLabelEl) {
      debugCatLabelEl.textContent = `当前：${roleInfo ? roleInfo.icon + ' ' : ''}${cur.profile.name}`;
    }
    if (debugCatRowEl) {
      Array.from(debugCatRowEl.children).forEach((btn, idx) => {
        btn.classList.toggle('active', idx === selectedCatIdx);
      });
    }
    const activeTierKey =
      cur.state === 'snapped'
        ? 'snapped'
        : cur.state === 'perfect' || cur.vitality >= 110
        ? 't3'
        : cur.vitality >= 75
        ? 't2'
        : cur.vitality >= 35
        ? 't1'
        : cur.vitality > 0
        ? 't0'
        : 'idle';
    debugTierButtons.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.debugTier === activeTierKey);
    });
  }

  function initDebugInspector() {
    if (!debugCatRowEl) return;
    debugCatRowEl.innerHTML = '';
    CAT_PROFILES.forEach((prof, idx) => {
      const roleInfo = ROLE_REGISTRY[prof.roleKey];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'relic-toggle-btn';
      btn.textContent = `${roleInfo ? roleInfo.icon : '🐾'} ${prof.name}`;
      btn.addEventListener('click', () => {
        stopActiveWindingSilently();
        battle.leaveBattle();
        pageMode = 'winding';
        syncPageFlowUI();
        if (cats[idx]) enterFocusMode(cats[idx]);
        syncDebugInspectorUI();
      });
      debugCatRowEl.appendChild(btn);
    });
  }

  function applyDebugTierToSelectedCat(tierKey) {
    dismissWelcomeScreen();
    stopActiveWindingSilently();
    battle.leaveBattle();
    battleResultModalEl.classList.add('hidden');
    pageMode = 'winding';
    const cat = cats[selectedCatIdx] || cats[0];
    if (!cat) return;

    const st = getSnappedTheme();
    cat.isBerserk = false;
    cat.keyJitterAngle = 0;
    cat.keyJitterX = 0;
    cat.keyJitterY = 0;
    cat.clickFlash = 0;

    if (tierKey === 'idle') {
      cat.state = 'idle';
      cat.vitality = 0;
      cat.progress = 0;
      cat.wakeTarget = 0;
      cat.wakeProgress = 0;
      cat.resultLabel = '';
      cat.resultColor = '#cbd5e1';
    } else if (tierKey === 't0') {
      const wasSleeping = cat.state === 'idle' && (cat.vitality || 0) <= 0;
      cat.state = 'locked';
      cat.vitality = 20;
      cat.progress = 0.2;
      cat.wakeTarget = 1;
      if (wasSleeping) {
        // Play the full 打盹0态 -> 0档 wake-up stretch & stand-up animation!
        cat.wakeProgress = 0;
      } else {
        cat.wakeProgress = 1;
      }
      cat.resultLabel = '🐾 伸个懒腰 · 20';
      cat.resultColor = '#94a3b8';
    } else if (tierKey === 't1') {
      cat.state = 'locked';
      cat.vitality = 55;
      cat.progress = 0.55;
      cat.wakeTarget = 1;
      cat.wakeProgress = 1;
      cat.resultLabel = '✨ 精神抖擞 · 55';
      cat.resultColor = '#4ade80';
    } else if (tierKey === 't2') {
      cat.state = 'locked';
      cat.vitality = 90;
      cat.progress = 0.9;
      cat.wakeTarget = 1;
      cat.wakeProgress = 1;
      cat.resultLabel = '⚡ 极度亢奋 · 90';
      cat.resultColor = '#c084fc';
    } else if (tierKey === 't3') {
      const vit = 100 + cat.profile.perfectBonus;
      cat.state = 'perfect';
      cat.vitality = vit;
      cat.progress = 1;
      cat.wakeTarget = 1;
      cat.wakeProgress = 1;
      cat.resultLabel = `🔥 猫力全开 · ${vit}`;
      cat.resultColor = '#ff4d6d';
    } else if (tierKey === 'snapped') {
      cat.state = 'snapped';
      cat.vitality = 45;
      cat.progress = 0.45;
      cat.wakeTarget = 1;
      cat.wakeProgress = 1;
      cat.resultLabel = '⚠️ 过载故障 · 跌至 45';
      cat.resultColor = st.textColor;
    }

    syncPageFlowUI();
    enterFocusMode(cat);
    syncDebugInspectorUI();
    setTimingReadout(`🔍 调试直跳：【${cat.profile.name}】已切换至 ${cat.resultLabel || '💤 呼呼大睡 (0)'}，可直接查看特写表现或返回总览看卡片！`, '#7dd3fc');
  }

  debugTierButtons.forEach((btn) => {
    btn.addEventListener('click', () => applyDebugTierToSelectedCat(btn.dataset.debugTier));
  });

  function syncGhostToCurrent(instant) {
    const pct = `${Math.max(0, Math.min(100, (stamina / maxStamina) * 100))}%`;
    if (instant) {
      staminaGhostEl.classList.add('instant');
      staminaGhostEl.style.width = pct;
      // Force reflow so subsequent animated transitions work cleanly
      void staminaGhostEl.offsetWidth;
      staminaGhostEl.classList.remove('instant');
    } else {
      staminaGhostEl.style.width = pct;
    }
  }

  /**
   * Highlights the remaining stamina value with a strong eye-catching bar surge,
   * fighting-game ghost trail retraction, and crisp floating "-N 气" cost text!
   */
  function playStaminaSpendFeedback(spentAmount, staminaBefore) {
    const spent = Math.max(1, Math.round(spentAmount));
    const currentPct = Math.max(0, Math.min(100, (stamina / maxStamina) * 100));
    const beforePct = Math.max(currentPct, Math.min(100, (staminaBefore / maxStamina) * 100));

    // 1. Pop-highlight remaining stamina number + strong bar scale surge (much bolder than idle breath!)
    staminaValueEl.classList.remove('pop');
    hudBarEl.classList.remove('after-spend');
    void staminaValueEl.offsetWidth;
    staminaValueEl.classList.add('pop');
    hudBarEl.classList.add('after-spend');

    if (staminaAfterSpendTimer) clearTimeout(staminaAfterSpendTimer);
    staminaAfterSpendTimer = setTimeout(() => hudBarEl.classList.remove('after-spend'), 900);

    // 2. Fighting-game ghost trail pauses briefly then sweeps smoothly back!
    if (staminaGhostTimer) clearTimeout(staminaGhostTimer);
    staminaGhostEl.classList.add('instant');
    staminaGhostEl.style.width = `${beforePct}%`;
    void staminaGhostEl.offsetWidth;
    staminaGhostEl.classList.remove('instant');
    staminaGhostTimer = setTimeout(() => {
      staminaGhostEl.style.width = `${currentPct}%`;
      staminaGhostTimer = null;
    }, 460);

    // 3. Crisp floating "-N 气" at cut edge + brief spent chip beside remaining value!
    if (staminaChipTimer) clearTimeout(staminaChipTimer);
    const floatEl = document.createElement('div');
    floatEl.className = 'stamina-float-cost';
    floatEl.textContent = `-${spent} 气`;
    const midPct = Math.max(8, Math.min(92, (currentPct + beforePct) / 2));
    floatEl.style.left = `${midPct}%`;
    staminaTrackWrapEl.appendChild(floatEl);
    setTimeout(() => floatEl.remove(), 1100);

    staminaSpentChipEl.textContent = `本次 -${spent}`;
    staminaSpentChipEl.classList.add('show');
    staminaChipTimer = setTimeout(() => staminaSpentChipEl.classList.remove('show'), 1900);
  }

  function applyStaminaColorTier(ratioPct) {
    hudBarEl.classList.remove('tier-rainbow', 'tier-green', 'tier-amber', 'tier-red', 'low-stamina');
    if (ratioPct >= 75) {
      hudBarEl.classList.add('tier-rainbow');
    } else if (ratioPct >= 50) {
      hudBarEl.classList.add('tier-green');
    } else if (ratioPct >= 25) {
      hudBarEl.classList.add('tier-amber');
    } else {
      hudBarEl.classList.add('tier-red');
      if (!activeCat) hudBarEl.classList.add('low-stamina');
    }
  }

  function updateHud() {
    const shown = Math.max(0, Math.round(stamina));
    const ratioPct = Math.max(0, Math.min(100, (stamina / maxStamina) * 100));
    const pct = `${ratioPct}%`;

    // Live-draining stamina bar always tracks true quadratic cost in real time so players
    // directly feel the receding edge accelerate leftward as winding gets heavier!
    staminaBarFillEl.style.width = pct;
    applyStaminaColorTier(ratioPct);

    // Keep exact numeric readout masked while actively winding (unless Pressure Gauge relic is owned)
    const hideLiveNumbers = Boolean(activeCat) && !hasGaugeRelic();
    if (hideLiveNumbers) {
      staminaValueEl.textContent = '蓄力中...';
      carryoverBadgeEl.textContent = '听声上弦…';
      return;
    }

    staminaValueEl.textContent = `${shown} / ${maxStamina}`;
    if (!activeCat && !staminaGhostTimer) {
      // Keep ghost synced cleanly when not actively winding or animating a trail
      staminaGhostEl.style.width = pct;
    }
    roundLabelEl.innerHTML = tutorialOnlyMode
      ? '序章 · 新手试玩'
      : `STAGE <span class="px-num">${roundNum}/${TOTAL_STAGES}</span>`;
    let heartsHtml = '';
    for (let i = 0; i < MAX_HEARTS; i++) {
      heartsHtml += pxIcon(i < hearts ? 'px-heart-full' : 'px-heart-empty', 'px-ico-heart');
    }
    heartsDisplayEl.innerHTML = heartsHtml;
    const nextCarry = computeCarryover(stamina);
    const carryCfg = getCarryoverConfig();
    const rateTxt = hasRelic('mega_barrel') ? '60%结转' : '下关';
    carryoverBadgeEl.innerHTML =
      carryoverBonus > 0
        ? `含<span class="px-num">+${carryoverBonus}</span> · ${rateTxt} <span class="px-num">+${nextCarry}</span>`
        : `${rateTxt} <span class="px-num">+${nextCarry}</span>`;
  }

  // --- Frame Update & Render ---

  function update(dt, now) {
    if (cardDeck.active) {
      updateCardOnboarding(dt, now);
      return;
    }
    if (welcomeActive) return;
    if (pageMode === 'battle') {
      battle.update(dt);
      return;
    }

    // Hitstop (顿帧): freeze stage animations briefly on release for crisp impact!
    if (hitstopTimer > 0) {
      hitstopTimer -= dt;
      if (hitstopTimer <= 0) {
        hitstopTimer = 0;
        flushPendingImpact();
      }
      return;
    }

    beatPulse = Math.max(0, beatPulse - dt * 4.5);
    screenShake = Math.max(0, screenShake - dt * 28);

    // Smooth camera zoom-in easing for focus mode
    if (viewMode === 'focus' && focusZoom < 1) {
      focusZoom = Math.min(1, focusZoom + dt * 7.5);
    }

    // Update impact grade banner animation
    if (impactBanner) {
      impactBanner.age += dt;
      if (impactBanner.age >= impactBanner.duration) {
        impactBanner = null;
      }
    }

    // Update active winding cat
    if (activeCat && activeCat.state === 'winding') {
      const cat = activeCat;
      const s = cat.session;
      const nowAudio = audio.getCurrentTime();
      const elapsed = Math.max(0, nowAudio - s.startTime);
      const totalDur = Math.max(0.2, s.clickAudioTime - s.startTime);
      const rawP = elapsed / totalDur;
      cat.progress = Math.min(1, rawP);

      // Update stamina drain using quadratic marginal-cost curve!
      const neededCost = getCostAtProgress(cat.profile, cat.progress);
      if (s.staminaAtStart - neededCost <= 0) {
        cat.spentStamina = s.staminaAtStart;
        stamina = 0;
        // Compute exact progress affordable by remaining stamina under active cost exponent
        cat.progress = Math.pow(s.staminaAtStart / cat.profile.baseCost, 1 / getCostExponent());
        updateHud();
        triggerStaminaDepleted(cat);
      } else {
        cat.spentStamina = neededCost;
        stamina = s.staminaAtStart - neededCost;
        updateHud();

        // 2. Clockwork key spin: FAST & effortless early -> dramatically SLOW + struggling cog stutter late!
        const rateMult = cat.profile.ratchetRate === 4 ? 1.35 : 1.0;
        const baseSpin = (0.65 + 21.5 * Math.pow(1 - cat.progress, 2.3)) * rateMult;
        // Mechanical cog-tooth struggle: pauses & pushes awkwardly as spring nears max tension
        const struggleGate =
          cat.progress > 0.4
            ? 0.32 + 0.68 * Math.pow(Math.max(0, Math.sin(now * 0.022)), 2)
            : 1.0;
        cat.keyAngle += dt * baseSpin * struggleGate;

        // Visible strain vibration on the key itself (builds strongly after 40%)
        const strain = Math.max(0, (cat.progress - 0.35) / 0.65);
        const strainPow = Math.pow(strain, 2.1);
        cat.keyJitterAngle = (Math.random() - 0.5) * strainPow * 0.55;
        cat.keyJitterX = (Math.random() - 0.5) * strainPow * 1.1;
        cat.keyJitterY = (Math.random() - 0.5) * strainPow * 1.3;

        // Update continuous metallic spring tension audio riser!
        audio.updateWindingTension(cat.progress);

        // Diegetic Tier Breakpoint Pulses (Tier 1 = 0.35, Tier 2 = 0.75)
        const m = getCatRenderMetrics(cat);

        // Live Spliced Stamina-Bar-to-Cat Siphon Stream: follows real receding stamina edge!
        const exp = getCostExponent();
        const rawSlope = exp * cat.profile.baseCost * Math.pow(Math.max(0.01, cat.progress), exp - 1);
        const drainRate = Math.min(1, Math.pow(cat.progress, 1.65) * 0.65 + (rawSlope / 136) * 0.50);
        lastDrainRate = drainRate;

        hudBarEl.classList.add('siphon-active');
        hudBarEl.classList.toggle('siphon-heavy', drainRate > 0.56);
        hudBarEl.style.setProperty('--drain-rate', drainRate.toFixed(3));

        // Spawn pixel energy chunks peeling right off the moving stamina tip & riding down to the key!
        const spawnExpected = 0.22 + Math.pow(drainRate, 1.35) * 4.2;
        const whole = Math.floor(spawnExpected);
        const count = whole + (Math.random() < spawnExpected - whole ? 1 : 0);
        for (let sp = 0; sp < count; sp++) {
          const colorPool =
            cat.progress >= 0.75
              ? ['#ff2e4c', '#ff6b6b', '#ffd166', '#fff3b0']
              : cat.progress >= 0.35
              ? ['#ffd166', '#c084fc', '#4ade80']
              : ['#86efac', '#7dd3fc', '#fde68a'];
          siphonParticles.push({
            t: 0,
            speed: 1.05 + drainRate * 1.55 + Math.random() * 0.45,
            lateralOffset: (Math.random() - 0.5) * (5 + drainRate * 16),
            size: 3 + drainRate * 4.8 + Math.random() * 1.6,
            color: colorPool[Math.floor(Math.random() * colorPool.length)],
            wobblePhase: Math.random() * Math.PI * 2,
          });
        }
        const cid = cat.profile.id;
        if (!s.tier1Triggered && cat.progress >= 0.35) {
          s.tier1Triggered = true;
          audio.playTierChime(1);
          audio.playCatTierFx(cid, 1);
          spawnTierRing(m.x, m.y, '#80ed99', false);
          spawnParticles(m.x, m.y, 10, ['#80ed99', '#ffffff'], 1.8, 4.0, 4, 0.03);
          if (cid === 'sphynx') {
            spawnTierRing(m.x, m.y, '#72efdd', false);
            spawnParticles(m.x, m.y - 12, 12, ['#72efdd', '#38bdf8', '#ffffff'], 2.4, 5.5, 4, 0.01);
          } else if (cid === 'shadow') {
            spawnParticles(m.x, m.y, 12, ['#a855f7', '#e2e8f0', '#1e1b4b'], 2.2, 5.2, 4, 0.02);
          } else if (cid === 'orange') {
            spawnTierRing(m.x, m.y, '#7dd3fc', false);
            spawnParticles(m.x, m.y, 10, ['#7dd3fc', '#fde68a', '#ffffff'], 1.6, 3.8, 4.5, -0.02);
          } else if (cid === 'maine') {
            screenShake = Math.max(screenShake, 4.2);
            spawnTierRing(m.x, m.y, '#fbbf24', false);
            spawnParticles(m.x, m.y, 14, ['#ffd166', '#fbbf24', '#fff3b0'], 2.0, 4.8, 4.5, 0.02);
          }
        }
        if (!s.tier2Triggered && cat.progress >= 0.75) {
          s.tier2Triggered = true;
          audio.playTierChime(2);
          audio.playCatTierFx(cid, 2);
          spawnTierRing(m.x, m.y, '#c084fc', true);
          spawnParticles(m.x, m.y, 18, ['#c084fc', '#e9d5ff', '#ffffff'], 2.4, 5.4, 5, 0.03);
          screenShake = Math.max(screenShake, 2.8);
          if (cid === 'sphynx') {
            spawnTierRing(m.x, m.y, '#72efdd', true);
            spawnParticles(m.x, m.y - 14, 22, ['#72efdd', '#c084fc', '#ffd166', '#ffffff'], 3.0, 7.2, 5, 0.01);
            screenShake = Math.max(screenShake, 4.5);
          } else if (cid === 'shadow') {
            spawnTierRing(m.x, m.y, '#ff2e4c', false);
            spawnParticles(m.x, m.y, 20, ['#a855f7', '#ff2e4c', '#ffffff'], 3.2, 7.0, 4.5, 0.01);
            screenShake = Math.max(screenShake, 4.2);
          } else if (cid === 'orange') {
            spawnTierRing(m.x, m.y, '#38bdf8', true);
            spawnParticles(m.x, m.y, 18, ['#7dd3fc', '#ffd166', '#ffffff'], 2.2, 5.2, 5, -0.03);
          } else if (cid === 'maine') {
            spawnTierRing(m.x, m.y, '#f59e0b', true);
            spawnTierRing(m.x, m.y, '#ff2e4c', false);
            spawnParticles(m.x, m.y, 26, ['#ff2e4c', '#fbbf24', '#fde047', '#ffffff'], 2.8, 7.0, 5.5, 0.01);
            screenShake = Math.max(screenShake, 6.8);
          }
        }

        // Character-signature continuous ambient winding particles past Tier 1!
        if (cat.progress >= 0.35) {
          const evoIntensity = (cat.progress - 0.35) / 0.65;
          if (cid === 'sphynx' && Math.random() < 0.18 + Math.pow(evoIntensity, 1.5) * 0.72) {
            const ang = Math.random() * Math.PI * 2;
            const furR = (54 + evoIntensity * 28) * (m.scale / 9.6);
            const sx = m.x + Math.cos(ang) * furR;
            const sy = m.y - 8 + Math.sin(ang) * (furR * 0.85);
            const cols =
              cat.progress >= 0.82
                ? ['#72efdd', '#ffffff', '#ffd166', '#ff2e4c']
                : cat.progress >= 0.75
                ? ['#72efdd', '#c084fc', '#ffffff']
                : ['#72efdd', '#ffffff'];
            spawnParticles(sx, sy, cat.progress >= 0.75 ? 2 : 1, cols, 1.4, 3.8 + evoIntensity * 2.4, 3.5, -0.02);
          } else if (cid === 'shadow' && Math.random() < 0.16 + Math.pow(evoIntensity, 1.4) * 0.55) {
            // Rising dark-violet & crimson shadow smoke wisps!
            const sx = m.x + (Math.random() - 0.5) * 125;
            const sy = m.y + 25 + (Math.random() - 0.5) * 40;
            const cols = cat.progress >= 0.75 ? ['#7c3aed', '#ff2e4c', '#1e1b4b'] : ['#6d28d9', '#4c1d95', '#a78bfa'];
            spawnParticles(sx, sy, 1, cols, 0.8, 2.4, 4.5, -0.06);
          } else if (cid === 'orange' && Math.random() < 0.14 + Math.pow(evoIntensity, 1.4) * 0.45) {
            // Glossy buoyant shield bubbles & rebounding golden sparks!
            const ang = Math.random() * Math.PI * 2;
            const rad = 72 + evoIntensity * 34;
            const sx = m.x + Math.cos(ang) * rad;
            const sy = m.y + Math.sin(ang) * (rad * 0.85);
            const cols = cat.progress >= 0.82 ? ['#ffd166', '#ff2e4c', '#fff3b0'] : ['#7dd3fc', '#bae6fd', '#ffffff'];
            spawnParticles(sx, sy, 1, cols, 1.0, 2.8, 4.5, -0.04);
          } else if (cid === 'maine' && Math.random() < 0.18 + Math.pow(evoIntensity, 1.4) * 0.65) {
            // Radiating golden sonic dust & acoustic lion-roar sparks shaking off the mane!
            const ang = Math.random() * Math.PI * 2;
            const rad = 58 + evoIntensity * 46;
            const sx = m.x + Math.cos(ang) * rad;
            const sy = m.y - 6 + Math.sin(ang) * (rad * 0.72);
            const cols = cat.progress >= 0.75 ? ['#ff2e4c', '#ffd166', '#fde047', '#ffffff'] : ['#fbbf24', '#fde68a'];
            spawnParticles(sx, sy, cat.progress >= 0.75 ? 2 : 1, cols, 1.4, 3.8 + evoIntensity * 2.4, 4, -0.02);
          }
        }

        // Emit escalating friction sparks & hot white steam wisps off the overheating key!
        if (cat.progress > 0.55 && Math.random() < 0.22 + strain * 0.55) {
          const sparkColors = cat.progress > 0.82 ? ['#ff595e', '#ffd166', '#ffffff'] : ['#ffd166', '#ff9f1c'];
          spawnParticles(m.keyX, m.keyY, 1, sparkColors, 1.3, 3.6, 4, 0.09);
        }
        if (cat.progress > 0.78 && Math.random() < 0.4) {
          // Rising hot pixel steam puffs!
          spawnParticles(m.keyX, m.keyY - 8, 1, ['#f8fafc', '#cbd5e1', '#94a3b8'], 0.6, 1.9, 5, -0.07);
        }

        // Check if CLICK moment has arrived!
        const deltaMs = (nowAudio - s.clickAudioTime) * 1000 - audioLatencyOffsetMs;
        if (deltaMs >= 0 && !s.clickHeard) {
          s.clickHeard = true;
          cat.clickFlash = 1.0;
          if (cueMode !== 'audio') {
            screenShake = 5.5;
            spawnParticles(m.keyX, m.keyY, 14, ['#ffffff', '#ffd166'], 2.2, 5.2, 5, 0.02);
          }
        }

        // Auto-fail if player kept holding past the reaction window!
        if (deltaMs > s.windowMs) {
          triggerOverwind(cat, Math.round(deltaMs));
        }
      }
    }

    // Update all cats animations (including smooth sleep->stand-up wakeProgress & accumulated tail phase!)
    cats.forEach((cat) => {
      if (cat.clickFlash > 0) {
        cat.clickFlash = Math.max(0, cat.clickFlash - dt * 3.8);
      }

      // Smooth 打盹(0) -> 0档苏醒 stand-up transition across Focus winding & Debug tier switches!
      const wantAwake = (cat.wakeTarget || 0) > 0.5 || cat.state !== 'idle' || (cat.vitality || 0) > 0;
      if (wantAwake && (cat.wakeProgress || 0) < 1) {
        const wakeDur = cat.state === 'winding' ? 0.68 : 1.08;
        cat.wakeProgress = Math.min(1, (cat.wakeProgress || 0) + dt / wakeDur);
      } else if (!wantAwake && (cat.wakeProgress || 0) > 0) {
        cat.wakeProgress = Math.max(0, (cat.wakeProgress || 0) - dt / 0.35);
      }

      // 1. Tail wag frequency: relaxed early, ramps exponentially to intense rapid twitching!
      let tailFreq = 2.8;
      if (cat.state === 'winding') {
        // p=0..0.4 stays relaxed (3.0..5.2), p=0.7..1.0 spikes violently up to 44 rad/s!
        tailFreq = 3.0 + Math.pow(cat.progress, 2.8) * 41.0;
      } else if (cat.state === 'perfect') {
        tailFreq = 16.5;
      } else if (cat.state === 'locked') {
        tailFreq = 4.0 + (cat.vitality / 100) * 9.5;
      } else if (cat.state === 'snapped') {
        tailFreq = 1.4;
      }
      cat.tailPhase += dt * tailFreq;

      if (cat.state === 'perfect') {
        cat.keyAngle += dt * 4.5; // happy gentle spin
      } else if (cat.state === 'snapped') {
        cat.keyAngle -= dt * 16 * Math.max(0, cat.clickFlash + 0.15); // unwinding recoil
      }
    });

    // Update particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.x += pt.vx;
      pt.y += pt.vy;
      pt.vy += pt.gravity;
      pt.life -= pt.decay;
      if (pt.life <= 0) particles.splice(i, 1);
    }

    // Update tier pulse rings
    for (let i = tierRings.length - 1; i >= 0; i--) {
      const r = tierRings[i];
      r.radius += (r.maxRadius - r.radius) * Math.min(1, dt * 11);
      r.life -= dt * 2.4;
      if (r.life <= 0) tierRings.splice(i, 1);
    }

    // Update float texts
    for (let i = floatTexts.length - 1; i >= 0; i--) {
      const ft = floatTexts[i];
      ft.y += ft.vy;
      ft.life -= 0.015;
      if (ft.life <= 0) floatTexts.splice(i, 1);
    }

    // Update live siphon particles riding the spliced stamina conduit
    for (let i = siphonParticles.length - 1; i >= 0; i--) {
      const sp = siphonParticles[i];
      sp.t += dt * sp.speed * (0.65 + sp.t * 1.45); // accelerates as sucked into the key!
      if (sp.t >= 1) siphonParticles.splice(i, 1);
    }
  }

  function renderLiveModalCanvases(now) {
    if (cardDeck.active && cardOnboardingCanvas && cardTutorialOverlayEl && !cardTutorialOverlayEl.classList.contains('hidden')) {
      const cCtx = syncHiDpiCanvas(cardOnboardingCanvas, STAGE_W, STAGE_H);
      renderCardOnboarding(cCtx, STAGE_W, STAGE_H, now);
    }
    if (welcomeActive && welcomeCanvas && !welcomeOverlayEl.classList.contains('hidden')) {
      const wCtx = syncHiDpiCanvas(welcomeCanvas, STAGE_W, STAGE_H);
      renderWelcomeScreen(wCtx, STAGE_W, STAGE_H, now);
    }
    if (!guideModalEl.classList.contains('hidden')) {
      if (guidePage === 1) {
        const gCtx = syncHiDpiCanvas(guideStaminaCanvas, GUIDE_W, GUIDE_H);
        renderGuideStaminaDemo(gCtx, GUIDE_W, GUIDE_H, now);
      } else if (guidePage === 2) {
        cueCanvases.forEach((cv) => {
          const cCtx = syncHiDpiCanvas(cv, CUE_W, CUE_H);
          renderCuePreview(cCtx, CUE_W, CUE_H, cv.dataset.cueCanvas, now, false);
        });
      } else if (guidePage === 3 && guideBattleCanvas) {
        const bCtx = syncHiDpiCanvas(guideBattleCanvas, GUIDE_W, GUIDE_H);
        renderGuideBattleDemo(bCtx, GUIDE_W, GUIDE_H, now);
      }
    }
    if (activeZoomCue && !zoomModalEl.classList.contains('hidden')) {
      const zCtx = syncHiDpiCanvas(zoomCanvas, ZOOM_W, ZOOM_H);
      renderCuePreview(zCtx, ZOOM_W, ZOOM_H, activeZoomCue, now, true);
    }
  }

  function render(now) {
    syncHiDpiCanvas(canvas, STAGE_W, STAGE_H);

    if (welcomeActive || cardDeck.active) {
      renderLiveModalCanvases(now);
      return;
    }
    if (pageMode === 'battle') {
      battle.render(now);
      renderCurveChart();
      // Keep guide/zoom modals live if opened during battle
      renderLiveModalCanvases(now);
      return;
    }

    ctx.save();

    if (screenShake > 0.2) {
      ctx.translate((Math.random() - 0.5) * screenShake, (Math.random() - 0.5) * screenShake);
    }

    // Background cozy pixel workbench / board floor
    ctx.fillStyle = '#1b1a2e';
    ctx.fillRect(0, 0, STAGE_W, STAGE_H);

    // Subtle checkerboard pixel tiles on stage floor
    const tile = 32;
    for (let gx = 0; gx < STAGE_W / tile; gx++) {
      for (let gy = 5; gy < 12; gy++) {
        ctx.fillStyle = (gx + gy) % 2 === 0 ? '#24223d' : '#2a2847';
        ctx.fillRect(gx * tile, gy * tile, tile, tile);
      }
    }

    // Subtle beat pulse border
    if (beatPulse > 0.05 && audio.isPlaying) {
      ctx.strokeStyle = `rgba(255, 209, 102, ${beatPulse * 0.22})`;
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, STAGE_W - 4, STAGE_H - 4);
    }

    if (viewMode === 'select') {
      renderSelectRoster(now);
    } else {
      renderFocusedWindingArena(now);
    }

    // Draw diegetic tier pulse rings
    tierRings.forEach((r) => {
      ctx.save();
      ctx.globalAlpha = Math.max(0, r.life);
      ctx.strokeStyle = r.color;
      ctx.lineWidth = r.lineWidth * r.life + 1;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    });

    // Draw particles
    particles.forEach((pt) => {
      ctx.globalAlpha = Math.max(0, pt.life);
      ctx.fillStyle = pt.color;
      ctx.fillRect(Math.round(pt.x), Math.round(pt.y), Math.round(pt.size), Math.round(pt.size));
    });
    ctx.globalAlpha = 1;

    // Draw floating texts
    floatTexts.forEach((ft) => {
      ctx.globalAlpha = Math.max(0, ft.life);
      ctx.textAlign = 'center';
      ctx.font = `bold ${ft.size}px "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif`;
      ctx.fillStyle = '#000';
      ctx.fillText(ft.text, ft.x + 2, ft.y + 2);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    });
    ctx.globalAlpha = 1;

    // Hitstop freeze flash overlay
    if (hitstopTimer > 0 && hitstopFlashColor) {
      ctx.fillStyle = hitstopFlashColor;
      ctx.fillRect(0, 0, STAGE_W, STAGE_H);
    }

    // Big elastic Grade Impact Banner (pops right AFTER Hitstop ends!)
    if (impactBanner) {
      const b = impactBanner;
      const t = b.age;
      // Snappy elastic pop-in: 0..0.14s overshoots 1.9 -> 0.94 -> 1.0
      let scale = 1.0;
      let alpha = 1.0;
      let slideY = 0;

      if (t < 0.09) {
        const k = t / 0.09;
        scale = 1.85 - 0.93 * k; // slams in from large!
        alpha = Math.min(1, k * 2.2);
      } else if (t < 0.17) {
        const k = (t - 0.09) / 0.08;
        scale = 0.92 + 0.1 * Math.sin(k * Math.PI); // crisp bounce settle
      } else if (t > b.duration - 0.28) {
        const k = (t - (b.duration - 0.28)) / 0.28;
        alpha = Math.max(0, 1 - k);
        slideY = -k * 18;
      }

      const cx = STAGE_W / 2;
      const cy = 152 + slideY;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(cx, cy);
      ctx.scale(scale, scale);

      // Bold translucent ribbon backing so large grade text reads instantaneously
      ctx.fillStyle = 'rgba(13, 12, 26, 0.84)';
      ctx.fillRect(-260, -44, 520, 88);
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 3;
      ctx.strokeRect(-260, -44, 520, 88);

      // Huge Grade Title
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 40px "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif';
      ctx.lineWidth = 7;
      ctx.strokeStyle = '#090812';
      ctx.strokeText(b.title, 0, -9);
      ctx.fillStyle = b.color;
      ctx.fillText(b.title, 0, -9);

      // Crisp Subtitle with vitality & tier
      ctx.font = 'bold 16px "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif';
      ctx.fillStyle = b.accent;
      ctx.fillText(b.subtitle, 0, 26);

      ctx.restore();
    }

    ctx.restore();

    // Render seamless viewport-level siphon bridge splicing receding stamina bar -> cat's clockwork key!
    renderSiphonBridge(now);

    // Render live marginal diminishing-returns curve panel
    renderCurveChart();

    // Render live animated guide visuals ONLY when visible (zero idle overhead!)
    renderLiveModalCanvases(now);
  }

  function renderSelectRoster(now) {
    // Stage header hint
    ctx.textAlign = 'center';
    ctx.font = 'bold 13px "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('【选猫阶段】点击任意猫猫放大进入专属扭发条界面 · 右侧三角按稀有度攀升（灰→绿→蓝→紫→破格绯红！）', STAGE_W / 2, 24);

    cats.forEach((cat) => {
      const isHovered = cat.index === hoveredCatIdx;
      const isSelected = cat.index === selectedCatIdx;
      const tier = getTierInfo(cat.vitality);
      const isSnapped = cat.state === 'snapped';
      const isMythic = !isSnapped && tier.tier >= 3;
      const isEpicOrRare = !isSnapped && tier.tier === 2;
      const isUncommon = !isSnapped && tier.tier === 1;

      const cardW = 198;
      const cardH = 310;
      const cardX = cat.x - cardW / 2;
      const hoverLift = isHovered && cat.state === 'idle' ? -4 : 0;
      const cardY = 48 + hoverLift;

      ctx.save();

      // --- Scheme C: Full-Card Rarity Evolution (Glow, Backdrop, Sweeping Sheen & Giant Background Gear) ---
      if (isMythic) {
        // Mythic Crimson outer aura pulsing behind the entire card!
        const pulse = 0.22 + 0.14 * Math.sin(now * 0.008 + cat.index);
        ctx.fillStyle = `rgba(255, 46, 76, ${pulse})`;
        ctx.fillRect(cardX - 6, cardY - 6, cardW + 12, cardH + 12);
      } else if (isEpicOrRare) {
        ctx.fillStyle = 'rgba(192, 132, 252, 0.14)';
        ctx.fillRect(cardX - 3, cardY - 3, cardW + 6, cardH + 6);
      }

      // Card vertical gradient fill matching rarity tier
      const st = getSnappedTheme();
      const bgGrad = ctx.createLinearGradient(cardX, cardY, cardX, cardY + cardH);
      if (isSnapped) {
        bgGrad.addColorStop(0, st.bgTop);
        bgGrad.addColorStop(1, st.bgBot);
      } else if (isMythic) {
        bgGrad.addColorStop(0, 'rgba(128, 15, 47, 0.78)');
        bgGrad.addColorStop(0.55, 'rgba(56, 14, 34, 0.88)');
        bgGrad.addColorStop(1, 'rgba(28, 10, 22, 0.95)');
      } else if (isEpicOrRare) {
        bgGrad.addColorStop(0, 'rgba(88, 28, 135, 0.52)');
        bgGrad.addColorStop(1, 'rgba(20, 19, 38, 0.90)');
      } else if (isUncommon) {
        bgGrad.addColorStop(0, 'rgba(20, 83, 45, 0.42)');
        bgGrad.addColorStop(1, 'rgba(20, 20, 36, 0.88)');
      } else if (tier.tier === 0) {
        bgGrad.addColorStop(0, 'rgba(71, 85, 105, 0.30)');
        bgGrad.addColorStop(1, 'rgba(20, 20, 34, 0.85)');
      } else {
        bgGrad.addColorStop(0, isHovered ? 'rgba(255, 209, 102, 0.11)' : 'rgba(255, 255, 255, 0.04)');
        bgGrad.addColorStop(1, 'rgba(18, 17, 32, 0.82)');
      }
      ctx.fillStyle = bgGrad;
      ctx.fillRect(cardX, cardY, cardW, cardH);

      // Clip interior effects (giant spinning mythic gear + holographic diagonal sheen + snapped cracks)
      ctx.save();
      ctx.beginPath();
      ctx.rect(cardX, cardY, cardW, cardH);
      ctx.clip();

      if (isMythic) {
        // Giant spinning crimson clockwork gear watermark behind the cat!
        drawPixelGear(ctx, cardX + 70, cardY + 150, 56, 10, now * 0.0022, 'rgba(255, 46, 76, 0.22)', 'rgba(255, 209, 102, 0.14)');
        // Animated molten-gold diagonal sheen sweeping across the card
        const sheenX = ((now * 0.14 + cat.index * 90) % (cardW + 180)) - 90;
        ctx.fillStyle = 'rgba(255, 224, 130, 0.12)';
        ctx.beginPath();
        ctx.moveTo(cardX + sheenX, cardY);
        ctx.lineTo(cardX + sheenX + 34, cardY);
        ctx.lineTo(cardX + sheenX - 48, cardY + cardH);
        ctx.lineTo(cardX + sheenX - 82, cardY + cardH);
        ctx.closePath();
        ctx.fill();
      } else if (isEpicOrRare) {
        // Subtle holographic sheen for Tier 2
        const sheenX = ((now * 0.09 + cat.index * 110) % (cardW + 220)) - 110;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
        ctx.beginPath();
        ctx.moveTo(cardX + sheenX, cardY);
        ctx.lineTo(cardX + sheenX + 24, cardY);
        ctx.lineTo(cardX + sheenX - 42, cardY + cardH);
        ctx.lineTo(cardX + sheenX - 66, cardY + cardH);
        ctx.closePath();
        ctx.fill();
      } else if (isSnapped) {
        // Distinct non-red visual damage motif per selected failure palette!
        if (st.effect === 'hazard' || st.effect === 'hazard-smoke') {
          // Industrial diagonal black/amber warning stripes across top trim!
          ctx.fillStyle = 'rgba(234, 179, 8, 0.24)';
          for (let sx = -20; sx < cardW + 30; sx += 18) {
            ctx.beginPath();
            ctx.moveTo(cardX + sx, cardY);
            ctx.lineTo(cardX + sx + 8, cardY);
            ctx.lineTo(cardX + sx - 4, cardY + 12);
            ctx.lineTo(cardX + sx - 12, cardY + 12);
            ctx.closePath();
            ctx.fill();
          }
        }
        if (st.effect === 'smoke' || st.effect === 'ash' || st.effect === 'hazard-smoke') {
          // Rising pixel gray smoke / burnout wisps curling up from the jammed cat & key!
          const count = st.effect === 'hazard-smoke' ? 4 : 3;
          for (let i = 0; i < count; i++) {
            const ph = ((now * 0.0012 + i * (1 / count) + cat.index) % 1);
            const originX = i % 2 === 0 ? cardX + 86 : cardX + 56;
            const wx = originX + Math.sin(ph * 6.5 + i * 2.1) * 12;
            const wy = cardY + 142 - ph * 76;
            const alpha = (1 - ph) * (st.effect === 'ash' ? 0.42 : 0.36);
            ctx.fillStyle = st.effect === 'ash' ? `rgba(241, 245, 249, ${alpha})` : `rgba(168, 178, 192, ${alpha})`;
            const sz = Math.round(7 + ph * 8);
            ctx.fillRect(Math.round(wx), Math.round(wy), sz, sz);
          }
        }
        if (st.effect === 'dizzy') {
          // Orbiting dizzy olive bubbles above the cat
          for (let i = 0; i < 3; i++) {
            const a = now * 0.004 + (i * Math.PI * 2) / 3;
            const dx = cardX + 64 + Math.cos(a) * 26;
            const dy = cardY + 96 + Math.sin(a) * 8;
            ctx.strokeStyle = 'rgba(181, 204, 114, 0.65)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(dx, dy, 4, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
        // Cracked damage lines on corner
        ctx.strokeStyle = st.crack;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cardX + cardW, cardY + 34);
        ctx.lineTo(cardX + cardW - 22, cardY + 52);
        ctx.lineTo(cardX + cardW - 14, cardY + 72);
        ctx.lineTo(cardX + cardW - 36, cardY + 90);
        ctx.stroke();
      }
      ctx.restore();

      // Upgraded Card Border (evolves by rarity!)
      const borderColor = isHovered
        ? '#ffd166'
        : isSnapped
        ? st.border
        : isMythic
        ? '#ff2e4c'
        : isEpicOrRare
        ? tier.color
        : isUncommon
        ? '#4ade80'
        : tier.tier === 0
        ? '#94a3b8'
        : isSelected
        ? '#818cf8'
        : '#383659';

      ctx.strokeStyle = borderColor;
      ctx.lineWidth = isMythic || isHovered ? 3.5 : tier.tier >= 1 ? 2.5 : 2;
      ctx.strokeRect(cardX, cardY, cardW, cardH);

      // Inner accent trim for Tier 2+ cards
      if (isMythic) {
        ctx.strokeStyle = 'rgba(255, 209, 102, 0.65)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(cardX + 4, cardY + 4, cardW - 8, cardH - 8);
      } else if (isEpicOrRare) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.lineWidth = 1;
        ctx.strokeRect(cardX + 4, cardY + 4, cardW - 8, cardH - 8);
      }

      // Corner metallic rivets (toy-box card charm)
      const rivetColor = isMythic ? '#ffd166' : isEpicOrRare ? tier.accent : isUncommon ? '#86efac' : '#4f4d73';
      [
        [cardX + 6, cardY + 6],
        [cardX + cardW - 10, cardY + 6],
        [cardX + 6, cardY + cardH - 10],
        [cardX + cardW - 10, cardY + cardH - 10],
      ].forEach(([rx, ry]) => {
        ctx.fillStyle = rivetColor;
        ctx.fillRect(rx, ry, 4, 4);
      });

      // Clean decluttered header: Role Icon + Cat Name + concise "⚡ 32气" (spring weight shown visually via key size!)
      const roleInfo = ROLE_REGISTRY[cat.profile.roleKey];
      ctx.textAlign = 'left';
      ctx.font = 'bold 15px "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif';
      ctx.fillStyle = isMythic ? '#fff3b0' : '#f8fafc';
      ctx.fillText(`${roleInfo ? roleInfo.icon + ' ' : ''}${cat.profile.name}`, cardX + 14, cardY + 26);

      ctx.font = 'bold 12px "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif';
      ctx.fillStyle = isMythic ? '#ffd166' : '#a5b4fc';
      ctx.fillText(`⚡ ${cat.profile.baseCost}气`, cardX + 14, cardY + 45);

      // Status Badge Pill for ALL 6 states neatly tucked under stamina cost!
      const badgeLabel = cat.isBerserk ? '🔥 暴走过载' : isSnapped ? st.badge : tier.badge;
      const badgeBg = isSnapped ? 'rgba(18, 16, 14, 0.90)' : tier.badgeBg;
      const badgeBorder = isSnapped ? st.border : isMythic ? '#ffd166' : tier.color;
      const badgeText = isSnapped ? st.textColor : tier.badgeText;

      ctx.font = isMythic ? '900 11px "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif' : 'bold 11px "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif';
      const badgeW = Math.max(74, Math.ceil(ctx.measureText(badgeLabel).width) + 14);
      const badgeX = cardX + 14;
      const badgeY = cardY + 54;
      const badgeH = 19;

      ctx.fillStyle = badgeBg;
      ctx.fillRect(badgeX, badgeY, badgeW, badgeH);
      ctx.strokeStyle = badgeBorder;
      ctx.lineWidth = isMythic ? 1.8 : 1.3;
      ctx.strokeRect(badgeX, badgeY, badgeW, badgeH);

      ctx.textAlign = 'center';
      ctx.fillStyle = badgeText;
      ctx.fillText(badgeLabel, badgeX + badgeW / 2, badgeY + 13.5);

      // Draw pixel cat slightly larger with its spring-sized clockwork key!
      drawCat(ctx, cardX + 60, cardY + 160, 4.9, cat, now);

      // Gentle drifting sleep Zzz above unwound napping cats (Maine renders its own bold golden snore Zs!)
      if (cat.state === 'idle' && (cat.vitality || 0) <= 0 && cat.profile.id !== 'maine') {
        ctx.save();
        for (let i = 0; i < 2; i++) {
          const zPh = ((now * 0.0005 + i * 0.48 + cat.index * 0.23) % 1);
          const zx = cardX + 76 + i * 10 + Math.sin(zPh * 4.5 + i) * 5;
          const zy = cardY + 118 - zPh * 24;
          ctx.globalAlpha = Math.sin(zPh * Math.PI) * 0.78;
          ctx.fillStyle = cat.profile.id === 'sphynx' ? '#72efdd' : '#93c5fd';
          ctx.font = `bold ${10 + i * 2}px monospace`;
          ctx.textAlign = 'center';
          ctx.fillText('Z', zx, zy);
        }
        ctx.restore();
      }

      // --- Scheme A: Stepped Right-Triangle Rarity Pyramid beside the cat (bottom-wide -> razor crimson apex!) ---
      drawRarityPyramid(
        ctx,
        cardX + cardW - 14, // right vertical edge
        cardY + 228,        // wide base Y (more vertical breathing room!)
        52,                 // base width (wide!)
        178,                // normal height (0 -> 100 vitality; >110 LITERALLY PIERCES cardY!)
        cat.vitality,
        isSnapped,
        now,
        cat.index
      );

      // Pure exact Vitality number (zero redundant state text!)
      ctx.textAlign = 'center';
      ctx.font = 'bold 14px "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif';
      ctx.fillStyle = isSnapped ? st.textColor : tier.tier >= 1 ? tier.accent : '#cbd5e1';
      ctx.fillText(`活力 ${cat.vitality}`, cat.x, cardY + 256);

      // --- Scheme C: 3 Mechanical Spinning Gear-Gem Sockets running cleanly at the VERY BOTTOM of the card! ---
      drawGearSockets(ctx, cat.x, cardY + 286, cat.vitality, isSnapped, now);

      ctx.restore();
    });

    // Scheme A × B Hover Side-Popover: reveals exact per-source stat breakdown & growth bars on hover!
    if (hoveredCatIdx >= 0 && cats[hoveredCatIdx] && !tutorial.active) {
      const hCat = cats[hoveredCatIdx];
      const hStats = computeCatCombatStats(hCat, hasRelic);
      const hTier = getTierInfo(hCat.vitality);
      const hSnapped = hCat.state === 'snapped';
      const popW = 248;
      const popH = 264;
      // Place cleanly on the right of cards 0..1, or left of cards 2..3 so it NEVER clips off stage!
      const popX = hCat.index <= 1 ? hCat.x + 105 : hCat.x - 105 - popW;
      const popY = 76;
      drawStatBreakdownCard(ctx, hCat, popX, popY, popW, popH, hStats, hTier, hSnapped, now, true);
    }

    // Highlight callout comparison during Tutorial Step 3!
    if (tutorial.active && tutorial.step === 3 && cats.length >= 4) {
      const pulse = 0.55 + 0.45 * Math.sin(now * 0.008);
      const c1 = cats[0];
      const c4 = cats[3];
      ctx.save();
      ctx.strokeStyle = `rgba(255, 209, 102, ${pulse})`;
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(c1.x - 103, 44, 206, 318);
      ctx.strokeRect(c4.x - 103, 44, 206, 318);
      ctx.setLineDash([]);

      ctx.textAlign = 'center';
      ctx.font = 'bold 12px "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif';
      ctx.fillStyle = '#ffd166';
      ctx.fillText('▲ 小发条省气(32气) · 晚松变故障冒烟', c1.x, 382);
      ctx.fillText('▲ 巨发条高耗(68气) · 咔嚓直冲破格红卡!', c4.x, 382);
      ctx.restore();
    }
  }

  /**
   * Scheme A × B Stat Breakdown Card:
   * Visual stacked growth bars (base gray + vitality/tier/relic colored gains) + exact source tags
   * + mini tabletop blue move-circle / orange range preview!
   * Used BOTH as Hover Side-Popover on Select Overview AND as Left Dashboard in Focus Mode (when not blind-winding).
   */
  function drawStatBreakdownCard(ctx, cat, x, y, w, h, stats, tier, isSnapped, now, isHoverPopover) {
    const roleInfo = ROLE_REGISTRY[cat.profile.roleKey];
    const isMythic = !isSnapped && tier.tier >= 3;
    const borderCol = isSnapped ? '#d97706' : isMythic ? '#ff2e4c' : tier.tier >= 1 ? tier.color : '#ffd166';

    ctx.save();

    // Soft drop shadow so hover popover lifts crisply above neighboring cards
    ctx.fillStyle = isHoverPopover ? 'rgba(0, 0, 0, 0.58)' : 'rgba(0, 0, 0, 0.34)';
    ctx.fillRect(x + 5, y + 6, w, h);

    // Panel backdrop
    const bg = ctx.createLinearGradient(x, y, x, y + h);
    bg.addColorStop(0, 'rgba(19, 18, 38, 0.97)');
    bg.addColorStop(1, 'rgba(11, 10, 24, 0.98)');
    ctx.fillStyle = bg;
    ctx.fillRect(x, y, w, h);

    ctx.strokeStyle = borderCol;
    ctx.lineWidth = isHoverPopover ? 2.2 : 1.6;
    ctx.strokeRect(x, y, w, h);

    // Header strip
    ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.fillRect(x + 1, y + 1, w - 2, 30);
    ctx.textAlign = 'left';
    ctx.font = 'bold 12.5px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillStyle = '#ffd166';
    ctx.fillText(`📊 ${roleInfo ? roleInfo.icon + ' ' : ''}${cat.profile.name}`, x + 10, y + 20);

    ctx.textAlign = 'right';
    ctx.font = 'bold 11px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillStyle = stats.isRanged ? '#fdba74' : '#94a3b8';
    ctx.fillText(stats.isRanged ? '🎯 远程 · 非穿透' : '🗡️ 近战贴身', x + w - 10, y + 20);

    // Helper to draw a stacked growth bar + source formula line!
    const drawGrowthRow = (rowY, iconLabel, totalVal, totalCol, sourceText, segments, maxRef) => {
      ctx.textAlign = 'left';
      ctx.font = 'bold 11.5px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText(iconLabel, x + 10, rowY);

      ctx.textAlign = 'right';
      ctx.font = 'bold 13px "PingFang SC", monospace';
      ctx.fillStyle = totalCol;
      ctx.fillText(`${totalVal}`, x + w - 10, rowY);

      // Stacked horizontal bar
      const bx = x + 10;
      const by = rowY + 5;
      const bw = w - 20;
      const bh = 7;
      ctx.fillStyle = '#1e1d36';
      ctx.fillRect(bx, by, bw, bh);

      let cursor = bx;
      segments.forEach((seg) => {
        if (seg.val <= 0) return;
        const sw = Math.min(bx + bw - cursor, Math.max(2, Math.round((seg.val / maxRef) * bw)));
        ctx.fillStyle = seg.color;
        ctx.fillRect(cursor, by, sw, bh);
        cursor += sw;
      });
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
      ctx.lineWidth = 1;
      ctx.strokeRect(bx, by, bw, bh);

      // Crisp compact source breakdown line
      ctx.textAlign = 'left';
      ctx.font = '10.5px "PingFang SC", "Microsoft YaHei", monospace';
      ctx.fillStyle = '#94a3b8';
      ctx.fillText(sourceText, x + 10, rowY + 24);
    };

    // Row 1: ❤️ HP
    const hpSrc = stats.hpVitBonus > 0
      ? `基础 ${stats.base.baseHp}  + 活力 ${stats.hpVitBonus}`
      : `基础 ${stats.base.baseHp}（上弦每10活力 +4%）`;
    drawGrowthRow(
      y + 49,
      '❤️ 体力',
      stats.maxHp,
      stats.hpVitBonus > 0 ? '#6ee7b7' : '#f8fafc',
      hpSrc,
      [
        { val: stats.base.baseHp, color: '#64748b' },
        { val: stats.hpVitBonus, color: '#4ade80' },
      ],
      480
    );

    // Row 2: ⚔️ ATK
    const atkSrc = stats.atkVitBonus > 0
      ? `基础 ${stats.base.baseAtk}  + 活力 ${stats.atkVitBonus}`
      : `基础 ${stats.base.baseAtk}（上弦每10活力 +6%）`;
    drawGrowthRow(
      y + 94,
      '⚔️ 攻击',
      stats.atk,
      stats.atkVitBonus > 0 ? '#fde047' : '#f8fafc',
      atkSrc,
      [
        { val: stats.base.baseAtk, color: '#64748b' },
        { val: stats.atkVitBonus, color: '#f59e0b' },
      ],
      75
    );

    // Row 3: 💨 AGI (with multi-source breakdown: base + vit + tier + berserk + relic / snapped!)
    const agiParts = [`基础 ${stats.base.baseAgi}`];
    if (stats.agiSnapPenalty < 0) agiParts.push(`滑牙 ${stats.agiSnapPenalty}`);
    if (stats.agiVitBonus > 0) agiParts.push(`活力 +${stats.agiVitBonus}`);
    if (stats.agiTierBonus > 0) agiParts.push(`档位 +${stats.agiTierBonus}`);
    if (stats.agiBerserkBonus > 0) agiParts.push(`暴走 +${stats.agiBerserkBonus}`);
    if (stats.agiRelicBonus > 0) agiParts.push(`弹跳靴 +${stats.agiRelicBonus}`);

    const agiSegs = stats.agiSnapPenalty < 0
      ? [{ val: Math.max(0, stats.base.baseAgi + stats.agiSnapPenalty), color: '#d97706' }]
      : [
          { val: stats.base.baseAgi, color: '#64748b' },
          { val: stats.agiVitBonus, color: '#38bdf8' },
          { val: stats.agiTierBonus, color: stats.effectiveTier >= 3 ? '#ff2e4c' : '#c084fc' },
          { val: stats.agiBerserkBonus + stats.agiRelicBonus, color: '#ffd166' },
        ];
    drawGrowthRow(
      y + 139,
      '💨 敏捷',
      stats.agi,
      stats.agiSnapPenalty < 0 ? '#f59e0b' : stats.agi > stats.base.baseAgi ? '#7dd3fc' : '#f8fafc',
      agiParts.join(' '),
      agiSegs,
      260
    );

    // Divider before spatial & opening shield section
    ctx.fillStyle = 'rgba(148, 163, 184, 0.2)';
    ctx.fillRect(x + 10, y + 174, w - 20, 1);

    // Opening Shield + Move Radius + Attack Range summary
    const shieldTxt = stats.openShield > 0 ? `🛡️ 开局盾 +${stats.openShield}` : '🛡️ 开局盾 +0（上弦获盾）';
    ctx.textAlign = 'left';
    ctx.font = 'bold 11px "PingFang SC", "Microsoft YaHei", monospace';
    ctx.fillStyle = stats.openShield > 0 ? '#7dd3fc' : '#64748b';
    ctx.fillText(shieldTxt, x + 10, y + 192);

    const moveTxt = stats.moveRelicBonus > 0
      ? `👟 移距 ${stats.moveRadius} (靴+${stats.moveRelicBonus})`
      : `👟 移距 ${stats.moveRadius}（随敏捷扩大）`;
    ctx.fillStyle = '#38bdf8';
    ctx.fillText(moveTxt, x + 10, y + 209);

    ctx.fillStyle = '#fdba74';
    ctx.fillText(`🎯 射程 ${stats.range}（${stats.isRanged ? '远程射线' : '近战范围'}）`, x + 10, y + 226);

    // Mini Visual Tabletop Diagram at bottom showing Blue Move Circle vs Orange Attack Range!
    const mapX = x + 10;
    const mapY = y + 234;
    const mapW = w - 20;
    const mapH = 22;
    ctx.fillStyle = '#123228';
    ctx.fillRect(mapX, mapY, mapW, mapH);
    ctx.strokeStyle = '#6b4423';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(mapX, mapY, mapW, mapH);

    const originX = mapX + 16;
    const originY = mapY + mapH / 2;
    // Orange attack reach bar
    const atkPx = Math.min(mapW - 24, Math.round((stats.range / 360) * (mapW - 24)));
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(originX, originY);
    ctx.lineTo(originX + atkPx, originY);
    ctx.stroke();
    ctx.setLineDash([]);
    // Blue move reach bar
    const movPx = Math.min(mapW - 24, Math.round((stats.moveRadius / 360) * (mapW - 24)));
    ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.fillRect(originX, originY - 5, movPx, 10);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(originX, originY - 5, movPx, 10);
    // Cat origin dot
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(originX, originY, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  /**
   * Scheme A: Stepped Right-Triangle Rarity Pyramid!
   * Wide at bottom (cheap/common Gray) -> narrows upward through Green -> Blue -> Epic Purple ->
   * Blazing Mythic Crimson apex that LITERALLY BREAKS OUT of the card frame at 3档·爆弦!
   */
  function drawRarityPyramid(ctx, rightX, bottomY, baseW, normalH, vitality, isSnapped, now, seed = 0) {
    // 10 normal slices (0..100 vitality) + 3 overflow break-frame crimson tip slices (100..150)!
    const slices = [
      { min: 1,   color: '#94a3b8', glow: '#cbd5e1' }, // 0档 铁灰
      { min: 14,  color: '#94a3b8', glow: '#e2e8f0' },
      { min: 26,  color: '#94a3b8', glow: '#e2e8f0' },
      { min: 35,  color: '#4ade80', glow: '#86efac' }, // 1档 翡翠绿
      { min: 48,  color: '#22c55e', glow: '#86efac' },
      { min: 62,  color: '#10b981', glow: '#6ee7b7' },
      { min: 75,  color: '#38bdf8', glow: '#7dd3fc' }, // 2档 宝蓝
      { min: 85,  color: '#0ea5e9', glow: '#bae6fd' },
      { min: 93,  color: '#a855f7', glow: '#d8b4fe' }, // 2档高段 史诗紫
      { min: 100, color: '#c084fc', glow: '#f3e8ff' },
      // Break-frame Mythic Crimson Tip! (>100 vitality, bursts out past the top!)
      { min: 110, color: '#ff2e4c', glow: '#ff8fa3', overflow: true },
      { min: 125, color: '#ff1e42', glow: '#ffd166', overflow: true },
      { min: 135, color: '#ff0a33', glow: '#fff3b0', overflow: true },
    ];

    const normalCount = 10;
    const stepH = normalH / normalCount;
    const gap = 2;

    // 1. Subtle recessed right-triangle track silhouette (shows the climbable tower up to 100)
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(rightX - baseW - 2, bottomY + 2);
    ctx.lineTo(rightX + 2, bottomY + 2);
    ctx.lineTo(rightX + 2, bottomY - normalH - 2);
    ctx.lineTo(rightX - 10, bottomY - normalH - 2);
    ctx.closePath();
    ctx.fillStyle = 'rgba(8, 8, 18, 0.72)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(100, 116, 139, 0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // 2. Render each stepped horizontal slice narrowing toward the top-right apex!
    slices.forEach((sl, idx) => {
      const filled = vitality >= sl.min;
      if (sl.overflow && !filled) {
        // Show a faint tantalizing crimson ghost peak above the frame as a dare!
        const t = idx / (slices.length - 1);
        const w = Math.max(5, Math.round(baseW * (1 - t * 0.90)));
        const y = Math.round(bottomY - (idx + 1) * stepH);
        ctx.fillStyle = 'rgba(255, 46, 76, 0.14)';
        ctx.fillRect(rightX - w, y, w, Math.max(4, Math.round(stepH - gap)));
        return;
      }

      const t = idx / (slices.length - 1);
      // Wide at bottom (baseW), tapers dramatically toward razor tip at top!
      const w = Math.max(6, Math.round(baseW * (1 - t * 0.88)));
      const h = Math.max(4, Math.round(stepH - gap));
      const y = Math.round(bottomY - (idx + 1) * stepH);
      const x = rightX - w;

      if (!filled) {
        // Unfilled step slot with faint rarity hint tick on the right edge
        ctx.fillStyle = 'rgba(30, 29, 52, 0.78)';
        ctx.fillRect(x, y, w, h);
        ctx.fillStyle = sl.color;
        ctx.globalAlpha = 0.25;
        ctx.fillRect(rightX - 3, y, 3, h);
        ctx.globalAlpha = 1;
      } else {
        // Filled step!
        const st = getSnappedTheme();
        const isOverflow = Boolean(sl.overflow);
        const jitterX = isOverflow && !isSnapped ? Math.round((Math.random() - 0.5) * 2.2) : 0;
        const fillCol = isSnapped ? st.pyramidFill : sl.color;

        if (isOverflow && !isSnapped) {
          // Blazing crimson glow around break-frame tip!
          ctx.fillStyle = 'rgba(255, 46, 76, 0.42)';
          ctx.fillRect(x - 3 + jitterX, y - 2, w + 6, h + 4);
        }

        ctx.fillStyle = fillCol;
        ctx.fillRect(x + jitterX, y, w, h);

        // Crisp top-edge pixel highlight for jewel-like depth
        ctx.fillStyle = isSnapped ? st.pyramidGlow : sl.glow;
        ctx.globalAlpha = isOverflow ? 0.85 : 0.5;
        ctx.fillRect(x + jitterX, y, w, 2);
        ctx.globalAlpha = 1;
      }
    });

    // 3. BREAK-FRAME CRIMSON APEX FLAME & SPARKS when vitality >= 110 (3档·爆弦!)
    if (vitality >= 110 && !isSnapped) {
      const tipX = rightX - 3;
      const tipY = Math.round(bottomY - slices.length * stepH) - 4;
      const flick = Math.sin(now * 0.025 + seed * 2) * 3;

      // Piercing crimson-gold pixel spire bursting past the card top!
      ctx.fillStyle = '#ff2e4c';
      ctx.beginPath();
      ctx.moveTo(tipX - 9, tipY + 12);
      ctx.lineTo(tipX + 6, tipY + 12);
      ctx.lineTo(tipX + 1, tipY - 12 - Math.abs(flick));
      ctx.closePath();
      ctx.fill();

      // White-hot inner core
      ctx.fillStyle = '#fff3b0';
      ctx.fillRect(tipX - 2, tipY - 4 - Math.abs(flick * 0.5), 4, 12);

      // Rising pixel flame sparks breaking out above the card!
      for (let i = 0; i < 3; i++) {
        const phase = ((now * 0.004 + i * 0.37 + seed) % 1);
        const sx = tipX - 5 + Math.sin(phase * 9 + i) * 7;
        const sy = tipY - 6 - phase * 22;
        ctx.globalAlpha = 1 - phase;
        ctx.fillStyle = i === 0 ? '#fff3b0' : '#ff2e4c';
        ctx.fillRect(Math.round(sx), Math.round(sy), 4, 4);
      }
      ctx.globalAlpha = 1;
    }

    ctx.restore();
  }

  /**
   * Draw a crisp mechanical pixel-style clockwork gear at (cx, cy).
   */
  function drawPixelGear(ctx, cx, cy, radius, teeth, angle, fillColor, holeColor) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.fillStyle = fillColor;

    // Gear teeth
    for (let i = 0; i < teeth; i++) {
      const a = (i / teeth) * Math.PI * 2;
      ctx.save();
      ctx.rotate(a);
      ctx.fillRect(-radius * 0.17, -radius * 1.18, radius * 0.34, radius * 0.42);
      ctx.restore();
    }

    // Main wheel body
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.88, 0, Math.PI * 2);
    ctx.fill();

    // Inner spindle hole
    ctx.fillStyle = holeColor;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /**
   * Scheme C: 3 Mechanical Gear-Gem Sockets at the bottom of the card!
   * Socket 1 -> 1档·绷紧 (Green)
   * Socket 2 -> 2档·亢奋 (Epic Purple)
   * Socket 3 -> 3档·爆弦 (Blazing Crimson-Gold)
   */
  function drawGearSockets(ctx, cx, cy, vitality, isSnapped, now) {
    const tier = getTierInfo(vitality);
    const sockets = [
      { req: 35,  color: '#4ade80', speed: 0.0022 },
      { req: 75,  color: '#c084fc', speed: 0.0038 },
      { req: 110, color: '#ff2e4c', speed: 0.0068 },
    ];
    const spacing = 34;

    // Connecting brass conduit line behind the 3 gear sockets
    ctx.fillStyle = 'rgba(100, 116, 139, 0.35)';
    ctx.fillRect(cx - spacing, cy - 2, spacing * 2, 4);

    sockets.forEach((sk, i) => {
      const gx = cx + (i - 1) * spacing;
      const lit = vitality >= sk.req && !isSnapped;

      // Socket bezel
      ctx.fillStyle = '#0e0d1c';
      ctx.beginPath();
      ctx.arc(gx, cy, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = lit ? sk.color : '#383659';
      ctx.lineWidth = lit ? 2 : 1.5;
      ctx.stroke();

      if (lit) {
        // Subtle glow under lit gear
        ctx.fillStyle = i === 2 ? 'rgba(255, 46, 76, 0.32)' : 'rgba(255, 255, 255, 0.12)';
        ctx.beginPath();
        ctx.arc(gx, cy, 14, 0, Math.PI * 2);
        ctx.fill();

        const rot = now * sk.speed * (i % 2 === 0 ? 1 : -1);
        drawPixelGear(ctx, gx, cy, 7.5, 6, rot, sk.color, i === 2 ? '#ffd166' : '#121122');
      } else {
        // Dormant unlit socket gear
        drawPixelGear(ctx, gx, cy, 6.5, 6, i * 0.4, '#2a2845', '#121122');
      }
    });
  }

  /**
   * Sample a vibrant edge color matching the stamina bar's current receding tip!
   */
  function getStaminaEdgeColor(ratioPct) {
    if (ratioPct >= 75) {
      // Rainbow bar right-to-left: purple -> pink -> gold -> green
      if (ratioPct >= 92) return '#c084fc';
      if (ratioPct >= 84) return '#fb7185';
      return '#facc15';
    }
    if (ratioPct >= 50) return '#4ade80';
    if (ratioPct >= 25) return '#f59e0b';
    return '#ff4d6d';
  }

  /**
   * Seamless Stamina-Bar-to-Cat Splice Bridge (full-viewport overlay canvas):
   * Visually peels the shrinking stamina bar straight downward from its LIVE receding right edge
   * into the cat's spinning clockwork key, with a horizontal speed-trail on the bar so players
   * directly feel the slow early crawl accelerate into a blistering leftward vacuum sprint!
   */
  function renderSiphonBridge(now) {
    if (!siphonBridgeCanvas || !staminaTrackEl) return;
    const isActive =
      pageMode === 'winding' &&
      viewMode === 'focus' &&
      activeCat &&
      activeCat.state === 'winding';

    if (!isActive) {
      clearSiphonBridgeCanvas();
      return;
    }

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const bCtx = syncHiDpiCanvas(siphonBridgeCanvas, vw, vh);
    bCtx.clearRect(0, 0, vw, vh);
    bridgeCanvasWasDrawn = true;

    const trackRect = staminaTrackEl.getBoundingClientRect();
    const stageRect = canvas.getBoundingClientRect();
    if (trackRect.width <= 0 || stageRect.width <= 0) return;

    const cat = activeCat;
    const m = getCatRenderMetrics(cat);
    const ratio = Math.max(0, Math.min(1, stamina / maxStamina));
    const ratioPct = ratio * 100;
    const rate = lastDrainRate;

    // Anchor A: Exact LIVE receding right edge of the stamina bar!
    const sx = trackRect.left + trackRect.width * ratio;
    const barTop = trackRect.top + 2;
    const barBot = trackRect.bottom - 2;
    const barMidY = (barTop + barBot) * 0.5;
    const barH = Math.max(10, barBot - barTop);

    // Anchor B: Exact viewport center of the cat's spinning clockwork key!
    const ex = stageRect.left + m.keyX * (stageRect.width / STAGE_W);
    const ey = stageRect.top + m.keyY * (stageRect.height / STAGE_H);

    // Track recent tip X positions over last 160ms to visualize real leftward velocity!
    drainTipHistory.push({ x: sx, t: now });
    while (drainTipHistory.length > 1 && now - drainTipHistory[0].t > 160) {
      drainTipHistory.shift();
    }
    const oldestX = drainTipHistory.length > 0 ? drainTipHistory[0].x : sx;
    const trailSpan = Math.max(0, Math.min(trackRect.right - sx, oldestX - sx));

    const barCol = getStaminaEdgeColor(ratioPct);
    const hotCol = cat.progress >= 0.75 ? '#ff2e4c' : cat.progress >= 0.35 ? '#ffd166' : barCol;
    const coreCol = cat.progress >= 0.75 ? '#fff3b0' : '#ffffff';

    // S-curve control points: drops VERTICALLY out of the moving stamina tip first so
    // the entire vertical leg visibly sweeps leftward as stamina drains faster!
    const dropY = barBot + (ey - barBot) * 0.48;
    const cp1x = sx;
    const cp1y = dropY;
    const cp2x = ex + (sx - ex) * 0.14;
    const cp2y = ey - (ey - barBot) * 0.18;

    const evalCubic = (t) => {
      const inv = 1 - t;
      const inv2 = inv * inv;
      const t2 = t * t;
      return {
        x: inv2 * inv * sx + 3 * inv2 * t * cp1x + 3 * inv * t2 * cp2x + t2 * t * ex,
        y: inv2 * inv * barMidY + 3 * inv2 * t * cp1y + 3 * inv * t2 * cp2y + t2 * t * ey,
      };
    };

    bCtx.save();

    // 1. Horizontal leftward speed-blur / vacuum-tear comet tail inside the stamina bar!
    if (trailSpan > 1.5) {
      const trailGrad = bCtx.createLinearGradient(sx, 0, sx + trailSpan, 0);
      trailGrad.addColorStop(0, coreCol);
      trailGrad.addColorStop(0.32, hotCol);
      trailGrad.addColorStop(1, 'rgba(255, 77, 109, 0)');
      bCtx.fillStyle = trailGrad;
      bCtx.globalAlpha = Math.min(0.95, 0.35 + rate * 0.65);
      bCtx.fillRect(sx, barTop, trailSpan, barH);

      // Crisp bright horizontal motion lines streaking leftward off the receding edge!
      bCtx.strokeStyle = '#ffffff';
      bCtx.lineWidth = 1.6;
      bCtx.globalAlpha = Math.min(0.85, rate * 0.9);
      [0.24, 0.5, 0.76].forEach((f, idx) => {
        const ly = barTop + barH * f;
        const len = trailSpan * (0.55 + ((idx * 37 + Math.floor(now / 40)) % 45) / 100);
        bCtx.beginPath();
        bCtx.moveTo(sx + 1, ly);
        bCtx.lineTo(sx + Math.min(trailSpan, len), ly);
        bCtx.stroke();
      });
      bCtx.globalAlpha = 1;
    }

    // 2. Glowing "peel-off" elbow joint directly spliced onto the stamina bar's receding tip!
    const ribbonW = Math.min(barH * 0.96, 3.2 + Math.pow(rate, 1.35) * (barH * 0.78));
    const auraW = ribbonW * (2.2 + rate * 0.9);

    // Outer luminous aura ribbon from inside the bar -> straight down -> into the clockwork key
    const streamGrad = bCtx.createLinearGradient(sx, barMidY, ex, ey);
    streamGrad.addColorStop(0, barCol);
    streamGrad.addColorStop(0.5, hotCol);
    streamGrad.addColorStop(1, cat.progress >= 0.75 ? '#ff2e4c' : '#ffd166');

    bCtx.lineCap = 'round';
    bCtx.lineJoin = 'round';

    // Outer glow conduit
    bCtx.save();
    bCtx.globalAlpha = 0.24 + rate * 0.36;
    bCtx.strokeStyle = streamGrad;
    bCtx.lineWidth = auraW;
    bCtx.beginPath();
    bCtx.moveTo(Math.max(trackRect.left + 4, sx - 12), barMidY);
    bCtx.quadraticCurveTo(sx, barMidY, sx, barBot + 6);
    bCtx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, ex, ey);
    bCtx.stroke();
    bCtx.restore();

    // Solid spliced bar-ribbon body (looks physically peeled off the stamina bar!)
    bCtx.save();
    bCtx.globalAlpha = 0.52 + rate * 0.44;
    bCtx.strokeStyle = streamGrad;
    bCtx.lineWidth = ribbonW;
    bCtx.beginPath();
    bCtx.moveTo(Math.max(trackRect.left + 4, sx - 10), barMidY);
    bCtx.quadraticCurveTo(sx, barMidY, sx, barBot + 4);
    bCtx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, ex, ey);
    bCtx.stroke();
    bCtx.restore();

    // High-speed flowing inner core pulses rushing downward into the key!
    bCtx.save();
    bCtx.globalAlpha = 0.55 + rate * 0.45;
    bCtx.strokeStyle = coreCol;
    bCtx.lineWidth = Math.max(1.6, ribbonW * 0.36);
    bCtx.setLineDash([10 + rate * 10, 12 - rate * 4]);
    bCtx.lineDashOffset = -(now * (0.12 + rate * 0.34));
    bCtx.beginPath();
    bCtx.moveTo(sx, barMidY);
    bCtx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, ex, ey);
    bCtx.stroke();
    bCtx.setLineDash([]);
    bCtx.restore();

    // High-drain twin crackling suction filaments flanking the main spliced ribbon!
    if (rate > 0.52) {
      const arcAlpha = Math.min(0.8, (rate - 0.48) * 1.45);
      [-1, 1].forEach((side) => {
        bCtx.save();
        bCtx.globalAlpha = arcAlpha;
        bCtx.strokeStyle = side > 0 ? '#ffd166' : '#ff4d6d';
        bCtx.lineWidth = 2.0;
        bCtx.beginPath();
        bCtx.moveTo(sx + side * (4 + rate * 8), barBot);
        bCtx.bezierCurveTo(
          cp1x + side * (16 + Math.sin(now * 0.025 + side) * 10),
          cp1y,
          cp2x + side * 14,
          cp2y,
          ex,
          ey
        );
        bCtx.stroke();
        bCtx.restore();
      });
    }

    // 3. Bright glowing peel-off tear node anchored squarely on the moving bar edge (sx, barMidY)!
    const nodeR = 6 + rate * 12;
    const tipGlow = bCtx.createRadialGradient(sx, barMidY, 1, sx, barMidY, nodeR * 1.9);
    tipGlow.addColorStop(0, '#ffffff');
    tipGlow.addColorStop(0.35, hotCol);
    tipGlow.addColorStop(1, 'rgba(255, 209, 102, 0)');
    bCtx.fillStyle = tipGlow;
    bCtx.beginPath();
    bCtx.arc(sx, barMidY, nodeR * 1.9, 0, Math.PI * 2);
    bCtx.fill();

    // Crisp vertical slice flash at the exact moving edge of the bar
    bCtx.fillStyle = '#ffffff';
    bCtx.fillRect(Math.round(sx - 1.5), Math.round(barTop - 1), 3, Math.round(barH + 2));

    // 4. Pixel energy chunks peeled off the stamina bar racing down the moving curve into the key!
    siphonParticles.forEach((sp) => {
      const pt = evalCubic(sp.t);
      const spread = (1 - sp.t) * sp.lateralOffset + Math.sin(sp.t * 11 + sp.wobblePhase) * (1 - sp.t) * 5;
      const px = pt.x + spread;
      const py = pt.y;
      const sz = Math.max(2, Math.round(sp.size * (0.7 + 0.5 * (1 - sp.t))));

      bCtx.save();
      bCtx.globalAlpha = Math.min(1, Math.sin(sp.t * Math.PI) * 1.55);
      bCtx.fillStyle = sp.color;
      bCtx.fillRect(Math.round(px - sz / 2), Math.round(py - sz / 2), sz, sz);
      if (sz >= 5) {
        bCtx.fillStyle = '#ffffff';
        bCtx.fillRect(Math.round(px - 1), Math.round(py - 1), 2, 2);
      }
      bCtx.restore();
    });

    // 5. Swirling intake vortex right on the cat's clockwork key where the spliced ribbon lands!
    if (rate > 0.22) {
      const ringCount = rate > 0.65 ? 3 : 2;
      for (let r = 0; r < ringCount; r++) {
        const ph = ((now * (0.002 + rate * 0.003) + r / ringCount) % 1);
        const rad = (1 - ph) * (20 + rate * 34);
        const startAng = now * 0.01 + r * 2.1;
        bCtx.strokeStyle =
          cat.progress >= 0.75
            ? `rgba(255, 209, 102, ${ph * 0.85})`
            : `rgba(192, 132, 252, ${ph * 0.6})`;
        bCtx.lineWidth = 2 + rate * 2;
        bCtx.beginPath();
        bCtx.arc(ex, ey, rad, startAng, startAng + Math.PI * 0.85);
        bCtx.stroke();
      }
    }

    bCtx.restore();
  }

  function renderFocusedWindingArena(now) {
    const cat = cats[selectedCatIdx] || cats[0];
    const isWinding = cat.state === 'winding';
    const m = getCatRenderMetrics(cat);

    // Cozy radial spotlight isolating the focused cat — tightens & intensifies dramatically as spring nears max!
    const innerR = isWinding ? Math.max(22, 65 - cat.progress * 38) : 52;
    const outerR = isWinding ? Math.max(195, 420 - Math.pow(cat.progress, 1.6) * 210) : 420;
    const grad = ctx.createRadialGradient(STAGE_W / 2, 195, innerR, STAGE_W / 2, 195, outerR);
    if (cat.clickFlash > 0 && cueMode !== 'audio') {
      grad.addColorStop(0, 'rgba(255, 243, 176, 0.42)');
      grad.addColorStop(1, 'rgba(8, 7, 18, 0.85)');
    } else if (isWinding) {
      const hotGlow = cat.progress > 0.75 ? '255, 130, 80' : '255, 209, 102';
      grad.addColorStop(0, `rgba(${hotGlow}, ${0.12 + cat.progress * 0.2})`);
      grad.addColorStop(1, `rgba(6, 5, 14, ${0.72 + cat.progress * 0.22})`);
    } else {
      grad.addColorStop(0, 'rgba(129, 140, 248, 0.14)');
      grad.addColorStop(1, 'rgba(12, 11, 24, 0.72)');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, STAGE_W, STAGE_H);

    // Converging manga/pixel tension speed-lines around the perimeter in the critical zone (> 68%)!
    if (isWinding && cat.progress > 0.68) {
      const intensity = (cat.progress - 0.68) / 0.32;
      const lineCount = Math.floor(14 + intensity * 22);
      ctx.save();
      ctx.translate(STAGE_W / 2, 198);
      for (let i = 0; i < lineCount; i++) {
        const angle = (i / lineCount) * Math.PI * 2 + Math.sin(now * 0.015 + i * 3.1) * 0.03;
        const innerDist = 175 - intensity * 45 + ((i * 29 + Math.floor(now / 45) * 17) % 38);
        const outerDist = 520;
        ctx.strokeStyle =
          intensity > 0.6
            ? `rgba(255, 190, 92, ${0.14 + intensity * 0.3})`
            : `rgba(255, 243, 176, ${0.08 + intensity * 0.2})`;
        ctx.lineWidth = intensity > 0.65 && i % 3 === 0 ? 3 : 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(angle) * innerDist, Math.sin(angle) * innerDist);
        ctx.lineTo(Math.cos(angle) * outerDist, Math.sin(angle) * outerDist);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Top-center cat title & spring spec
    ctx.textAlign = 'center';
    ctx.font = 'bold 20px "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(`${cat.profile.name}  ·  ${cat.profile.springName}`, STAGE_W / 2, 34);

    ctx.font = '13px "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif';
    ctx.fillStyle = '#a5b4fc';
    ctx.fillText(
      `${cat.profile.role}  ｜  ⚡ 扭满需 ${cat.profile.baseCost} 气  ｜  🔥 咔嚓 +${cat.profile.perfectBonus}%`,
      STAGE_W / 2,
      56
    );

    // GIANT ZOOMED-IN PIXEL CAT occupying center stage!
    drawCat(ctx, m.x, m.y, m.scale, cat, now);

    // Gentle floating Zzz in Focus Arena while cat is still napping before player winds!
    if (cat.state === 'idle' && (cat.vitality || 0) <= 0 && cat.profile.id !== 'maine') {
      ctx.save();
      for (let i = 0; i < 3; i++) {
        const zPh = ((now * 0.00048 + i * 0.33) % 1);
        const zx = m.x + 38 + i * 14 + Math.sin(zPh * 4 + i) * 8;
        const zy = m.y - 68 - zPh * 36;
        ctx.globalAlpha = Math.sin(zPh * Math.PI) * 0.82;
        ctx.fillStyle = cat.profile.id === 'sphynx' ? '#72efdd' : '#93c5fd';
        ctx.font = `bold ${13 + i * 3}px monospace`;
        ctx.textAlign = 'center';
        ctx.fillText('Z', zx, zy);
      }
      ctx.restore();
    }

    // Sphynx-exclusive Focus Arena High-Voltage Discharge Arcs leaping off her bristled fur into the air!
    if (cat.profile.id === 'sphynx' && cat.state !== 'snapped') {
      const spVit = isWinding ? cat.progress * 100 : cat.vitality;
      const isFrenzyStatic = cat.state === 'perfect' || spVit >= 110 || (isWinding && cat.progress >= 0.85);
      const isHyperStatic = !isFrenzyStatic && spVit >= 75;
      const isActiveStatic = !isFrenzyStatic && !isHyperStatic && spVit >= 35;

      if (isActiveStatic || isHyperStatic || isFrenzyStatic) {
        const boltCount = isFrenzyStatic ? 6 : isHyperStatic ? 3 : 1;
        const rateMs = isFrenzyStatic ? 55 : isHyperStatic ? 90 : 160;
        const tick = Math.floor(now / rateMs);
        ctx.save();
        ctx.lineCap = 'square';
        for (let b = 0; b < boltCount; b++) {
          const seed = tick * 13 + b * 29;
          const baseAng = ((seed * 1.618) % 1) * Math.PI * 2;
          const startR = 66 + (isFrenzyStatic ? 16 : 8);
          const reachR = startR + (isFrenzyStatic ? 78 : isHyperStatic ? 46 : 24) + ((seed * 17) % 24);
          const x1 = m.x + Math.cos(baseAng) * startR;
          const y1 = m.y - 6 + Math.sin(baseAng) * (startR * 0.82);
          const x2 = m.x + Math.cos(baseAng + Math.sin(seed) * 0.35) * reachR;
          const y2 = m.y - 6 + Math.sin(baseAng + Math.sin(seed) * 0.35) * (reachR * 0.82);

          const segs = isFrenzyStatic ? 5 : 4;
          const pts = [];
          for (let i = 0; i <= segs; i++) {
            const t = i / segs;
            let px = x1 + (x2 - x1) * t;
            let py = y1 + (y2 - y1) * t;
            if (i > 0 && i < segs) {
              const j = Math.sin(seed * 7.1 + i * 5.3) * (isFrenzyStatic ? 18 : 11);
              px += -Math.sin(baseAng) * j;
              py += Math.cos(baseAng) * j;
            }
            pts.push({ x: px, y: py });
          }

          const outerCol = isFrenzyStatic
            ? b % 3 === 0 ? '#ff2e4c' : b % 3 === 1 ? '#ffd166' : '#72efdd'
            : isHyperStatic
            ? b % 2 === 0 ? '#c084fc' : '#72efdd'
            : '#72efdd';

          ctx.strokeStyle = outerCol;
          ctx.globalAlpha = isFrenzyStatic ? 0.88 : isHyperStatic ? 0.72 : 0.52;
          ctx.lineWidth = isFrenzyStatic ? 3.5 : 2.6;
          ctx.beginPath();
          pts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
          ctx.stroke();

          ctx.strokeStyle = '#ffffff';
          ctx.globalAlpha = isFrenzyStatic ? 0.95 : 0.8;
          ctx.lineWidth = isFrenzyStatic ? 1.5 : 1.1;
          ctx.beginPath();
          pts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
          ctx.stroke();
        }
        ctx.restore();
      }
    } else if (cat.profile.id === 'shadow' && cat.state !== 'snapped') {
      // Shadow Cat Focus Arena: razor cross-slash flashes tearing across the spotlight!
      const sVit = isWinding ? cat.progress * 100 : cat.vitality;
      const isFrenzy = cat.state === 'perfect' || sVit >= 110 || (isWinding && cat.progress >= 0.85);
      const isHyper = !isFrenzy && sVit >= 75;
      if (isHyper || isFrenzy) {
        const rate = isFrenzy ? 95 : 185;
        const tick = Math.floor(now / rate);
        const slashes = isFrenzy ? 3 : 1;
        ctx.save();
        for (let i = 0; i < slashes; i++) {
          const seed = tick * 19 + i * 37;
          const ang = (((seed * 1.37) % 1) - 0.5) * 1.4 + (i % 2 === 0 ? -0.45 : 0.45);
          const offX = (Math.sin(seed * 3.1) * 90);
          const offY = (Math.cos(seed * 2.3) * 56);
          const len = isFrenzy ? 105 : 70;
          ctx.save();
          ctx.translate(m.x + offX, m.y - 4 + offY);
          ctx.rotate(ang);
          ctx.globalAlpha = isFrenzy ? 0.8 : 0.52;
          ctx.strokeStyle = isFrenzy && i === 0 ? '#ff2e4c' : '#c084fc';
          ctx.lineWidth = isFrenzy ? 4.2 : 2.8;
          ctx.beginPath();
          ctx.moveTo(-len / 2, 0);
          ctx.lineTo(len / 2, 0);
          ctx.stroke();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(-len * 0.42, 0);
          ctx.lineTo(len * 0.42, 0);
          ctx.stroke();
          ctx.restore();
        }
        ctx.restore();
      }
    } else if (cat.profile.id === 'orange' && cat.state !== 'snapped') {
      // Orange Tabby Focus Arena: expanding bouncy protective shock-ripples!
      const oVit = isWinding ? cat.progress * 100 : cat.vitality;
      const isFrenzy = cat.state === 'perfect' || oVit >= 110 || (isWinding && cat.progress >= 0.85);
      const isHyper = !isFrenzy && oVit >= 75;
      if (isHyper || isFrenzy) {
        const ringCnt = isFrenzy ? 2 : 1;
        ctx.save();
        for (let i = 0; i < ringCnt; i++) {
          const ph = ((now * (isFrenzy ? 0.0018 : 0.0011) + i * 0.5) % 1);
          const rx = 128 + ph * (isFrenzy ? 95 : 55);
          const ry = 108 + ph * (isFrenzy ? 78 : 44);
          ctx.globalAlpha = (1 - ph) * (isFrenzy ? 0.65 : 0.45);
          ctx.strokeStyle = isFrenzy ? (i === 0 ? '#ffd166' : '#ff2e4c') : '#7dd3fc';
          ctx.lineWidth = isFrenzy ? 3.5 : 2.4;
          ctx.beginPath();
          ctx.ellipse(m.x, m.y + 4, rx, ry, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }
    } else if (cat.profile.id === 'maine' && cat.state !== 'snapped') {
      // Lion-Roar Maine Coon Focus Arena: expanding bass sonic roar waves pulsing across the spotlight!
      const mVit = isWinding ? cat.progress * 100 : cat.vitality;
      const isFrenzy = cat.state === 'perfect' || mVit >= 110 || (isWinding && cat.progress >= 0.85);
      const isHyper = !isFrenzy && mVit >= 75;
      if (isHyper || isFrenzy) {
        const ringN = isFrenzy ? 2 : 1;
        ctx.save();
        for (let i = 0; i < ringN; i++) {
          const ph = (now * (isFrenzy ? 0.0024 : 0.0014) + i * 0.5) % 1;
          ctx.globalAlpha = (1 - ph) * (isFrenzy ? 0.76 : 0.48);
          ctx.strokeStyle = isFrenzy ? (i === 0 ? '#ff2e4c' : '#ffd166') : '#fbbf24';
          ctx.lineWidth = isFrenzy ? 4.2 : 2.8;
          // Radial roaring sonic ring around Maine's mane
          ctx.beginPath();
          ctx.arc(m.x, m.y - 6, 84 + ph * 145, 0, Math.PI * 2);
          ctx.stroke();
          // Ground bass tremor echo ellipse
          ctx.lineWidth = isFrenzy ? 3.2 : 2.0;
          ctx.beginPath();
          ctx.ellipse(m.x, m.y + 74, 100 + ph * 125, 22 + ph * 26, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // Metronome Charm Relic: contracting golden brass reticle 3·2·1 countdown before CLICK on Stage's 1st cat!
    if (isWinding && cat.session && cat.session.hasMetronomeCue) {
      const timeToClick = cat.session.clickAudioTime - audio.getCurrentTime();
      if (timeToClick <= 1.25 && timeToClick >= -0.22) {
        const clamped = Math.max(0, timeToClick);
        const ratio = clamped / 1.25; // 1 -> 0 as CLICK approaches!
        const targetR = 76;
        const shrinkR = targetR + ratio * 110;
        const isNow = timeToClick <= 0.04;

        ctx.save();
        // Fixed inner target brass ring
        ctx.strokeStyle = isNow ? '#fff3b0' : 'rgba(255, 209, 102, 0.55)';
        ctx.lineWidth = isNow ? 4.5 : 2.5;
        ctx.setLineDash(isNow ? [] : [6, 5]);
        ctx.beginPath();
        ctx.arc(m.x, m.y, targetR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Contracting outer timing ring converging onto targetR at exact CLICK!
        if (!isNow) {
          ctx.strokeStyle = ratio < 0.28 ? '#ff4d6d' : '#ffd166';
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.arc(m.x, m.y, shrinkR, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Bold 3 · 2 · 1 · 咔嚓! badge above reticle
        const cueNum = isNow ? '咔嚓!! 松手!' : timeToClick <= 0.42 ? '1' : timeToClick <= 0.84 ? '2' : '3';
        ctx.textAlign = 'center';
        ctx.font = isNow ? '900 26px "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif' : '900 24px "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif';
        ctx.fillStyle = isNow ? '#fff3b0' : '#ffd166';
        ctx.fillText(`⏱️ ${cueNum}`, m.x, m.y - targetR - 18);
        ctx.restore();
      }
    }

    // Scheme B Left-Side Stat Growth Dashboard in Focus Arena!
    // Respects pure-feel anti-cheat rule: hides during blind winding unless rare Pressure Gauge is equipped!
    if ((!isWinding || hasGaugeRelic()) && !tutorial.active) {
      const previewCat = isWinding ? { ...cat, vitality: Math.round(cat.progress * 100) } : cat;
      const fStats = computeCatCombatStats(previewCat, hasRelic);
      const fTier = getTierInfo(previewCat.vitality);
      drawStatBreakdownCard(ctx, previewCat, 18, 74, 232, 264, fStats, fTier, cat.state === 'snapped', now, false);
    }

    const shownVitality = isWinding ? Math.round(cat.progress * 100) : cat.vitality;
    const tier = getTierInfo(shownVitality);

    // Only show the visual Rarity Pyramid Gauge in Focus Mode if player equipped the rare relic "精密发条压力表"!
    if (hasGaugeRelic()) {
      // Giant matching right-triangle rarity pyramid beside the focused cat!
      drawRarityPyramid(
        ctx,
        STAGE_W - 96,
        304,
        104,
        190,
        shownVitality,
        cat.state === 'snapped',
        now,
        cat.index
      );
      ctx.textAlign = 'right';
      ctx.font = 'bold 12px "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif';
      ctx.fillStyle = '#ffd166';
      ctx.fillText('🔧 精密发条压力表', STAGE_W - 92, 326);
      ctx.font = '11px "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif';
      ctx.fillStyle = '#cbd5e1';
      ctx.fillText(`活力 ${shownVitality} · ${tier.name}`, STAGE_W - 92, 344);

      ctx.textAlign = 'center';
      ctx.font = 'bold 15px "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif';
      if (cat.state === 'idle') {
        ctx.fillStyle = '#ffd166';
        ctx.fillText('👇 按住画面任意处 或 长按【空格键】开始扭发条（右侧稀有度三角实时显示！）', STAGE_W / 2, 368);
      } else if (isWinding) {
        ctx.fillStyle = '#fde68a';
        ctx.fillText(
          `⚡ 正在上弦... 当前活力 ${shownVitality}（${tier.name}）｜ 已耗气力 ${cat.spentStamina.toFixed(1)}`,
          STAGE_W / 2,
          368
        );
      } else {
        ctx.fillStyle = cat.resultColor;
        ctx.fillText(
          `${cat.resultLabel}（${tier.name}）  ·  点击左上角「返回选猫」或按 ESC / 空格切换下一只`,
          STAGE_W / 2,
          368
        );
      }
    } else {
      // Pure Diegetic Mode (NO progress bar!): rely on animation, pulse rings, overheating key & audio!
      if (tutorial.active && !isWinding && cat.state === 'idle') {
        // Diegetic pulsing hold-gesture prompt directly on canvas for newcomers!
        const pulse = 0.65 + 0.35 * Math.sin(now * 0.009);
        const bob = Math.sin(now * 0.007) * 4;
        ctx.save();
        ctx.strokeStyle = `rgba(255, 209, 102, ${pulse})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(STAGE_W / 2, 344 + bob, 16 + (1 - pulse) * 8, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(22, 20, 40, 0.92)';
        ctx.fillRect(STAGE_W / 2 - 145, 326 + bob, 290, 34);
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 2;
        ctx.strokeRect(STAGE_W / 2 - 145, 326 + bob, 290, 34);
        ctx.textAlign = 'center';
        ctx.font = '900 15px "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif';
        ctx.fillStyle = '#ffd166';
        ctx.fillText(
          tutorial.step === 1 ? '👇 按住此处 / 空格 · 见绿圈松手' : '👇 按住此处 / 空格 · 听咔嚓松手!',
          STAGE_W / 2,
          348 + bob
        );
        ctx.restore();
      } else if (tutorial.active && isWinding) {
        // Ultra-clean 1-line dynamic cue while holding during tutorial!
        ctx.textAlign = 'center';
        ctx.font = 'bold 14px "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif';
        ctx.fillStyle = tutorial.step === 1 ? '#86efac' : '#fde68a';
        ctx.fillText(
          tutorial.step === 1 ? '✨ 见绿圈 / 听叮声即松手！' : '🔥 顶过绿紫圈 · 等准星重合咔嚓松手！',
          STAGE_W / 2,
          364
        );
      } else {
        ctx.font = 'bold 15px "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif';
        if (cat.state === 'idle') {
          ctx.fillStyle = '#ffd166';
          ctx.fillText('👇 按住画面任意处 或 长按【空格键】上弦 — 感受光环、发条过热与“咔嚓”声！', STAGE_W / 2, 344);
          ctx.font = '12px "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif';
          ctx.fillStyle = '#94a3b8';
          ctx.fillText('（提示：绿圈叮=1档·活跃，紫圈叮咚=2档·亢奋，发条发红冒烟+炸毛=临近咔嚓！）', STAGE_W / 2, 368);
        } else if (isWinding) {
          // Pure visual + audio immersion while winding: NO progress bar, NO text spoilers!
        } else if (!tutorial.active) {
          // Reveal exact vitality & tier ONLY AFTER release!
          ctx.fillStyle = cat.resultColor;
          ctx.fillText(
            `${cat.resultLabel}（${tier.name}）  ·  点击左上角「返回选猫」或按 ESC / 空格切换下一只`,
            STAGE_W / 2,
            352
          );
        }
      }
    }
  }

  function drawVitalityGauge(barX, barY, barW, barH, shownVitality, isSnapped) {
    ctx.fillStyle = '#121122';
    ctx.fillRect(barX, barY, barW, barH);

    const maxBarVit = 150;
    const fillW = Math.min(barW, (shownVitality / maxBarVit) * barW);
    const tier = getTierInfo(shownVitality);

    ctx.fillStyle = isSnapped ? '#ff6b6b' : tier.color;
    ctx.fillRect(barX, barY, fillW, barH);

    // Tier tick marks at 35, 75, 110
    [35, 75, 110].forEach((t) => {
      const tx = barX + (t / maxBarVit) * barW;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(tx), barY - 2, 2, barH + 4);
    });

    ctx.strokeStyle = '#4f4d73';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(barX, barY, barW, barH);
  }

  function renderCurveChart() {
    if (appMode !== 'debug') return;
    const w = Math.max(300, Math.round(curveCanvas.clientWidth || 460));
    const h = Math.max(120, Math.round(curveCanvas.clientHeight || CURVE_H));
    syncHiDpiCanvas(curveCanvas, w, h);
    const padL = 36;
    const padR = 16;
    const padT = 16;
    const padB = 24;
    const pw = w - padL - padR;
    const ph = h - padT - padB;

    curveCtx.fillStyle = '#141326';
    curveCtx.fillRect(0, 0, w, h);

    // Axes
    curveCtx.strokeStyle = '#383659';
    curveCtx.lineWidth = 1;
    curveCtx.beginPath();
    curveCtx.moveTo(padL, padT);
    curveCtx.lineTo(padL, h - padB);
    curveCtx.lineTo(w - padR, h - padB);
    curveCtx.stroke();

    const targetCat = activeCat || cats[selectedCatIdx] || cats[0];
    const prof = targetCat.profile;

    const exp = getCostExponent();
    // Plot curve: X = Stamina Spent (0..baseCost), Y = Vitality Gained (0..100)
    // Cost = C_base * p^exp -> Vitality(cost) = 100 * (cost / C_base)^(1/exp)
    curveCtx.strokeStyle = hasRelic('lubricant') ? '#c084fc' : '#4cc9f0';
    curveCtx.lineWidth = 2.5;
    curveCtx.beginPath();
    for (let i = 0; i <= 50; i++) {
      const ratio = i / 50; // cost / baseCost
      const vitRatio = Math.pow(ratio, 1 / exp);
      const px = padL + ratio * pw;
      const py = h - padB - vitRatio * (ph * 0.72);
      if (i === 0) curveCtx.moveTo(px, py);
      else curveCtx.lineTo(px, py);
    }
    curveCtx.stroke();

    // Dashed jump up at the end for "灵光一线!" bonus
    const endX = padL + pw;
    const endY = h - padB - ph * 0.72;
    const bonusY = h - padB - ph * 0.96;
    curveCtx.setLineDash([4, 3]);
    curveCtx.strokeStyle = '#ffd166';
    curveCtx.beginPath();
    curveCtx.moveTo(endX, endY);
    curveCtx.lineTo(endX, bonusY);
    curveCtx.stroke();
    curveCtx.setLineDash([]);

    // Star dot at bonus peak
    curveCtx.fillStyle = '#ffd166';
    curveCtx.beginPath();
    curveCtx.arc(endX, bonusY, 4, 0, Math.PI * 2);
    curveCtx.fill();

    // Live dot showing current cat's position on the curve
    // (hidden mid-wind unless the rare "精密发条压力表" relic is equipped!)
    const hideLiveDot = !hasGaugeRelic() && targetCat.state === 'winding';
    if (!hideLiveDot) {
      const p = targetCat.state === 'winding' ? targetCat.progress : Math.min(1, targetCat.vitality / 100);
      const costRatio = Math.pow(p, exp);
      const dotX = padL + costRatio * pw;
      const dotY =
        targetCat.state === 'perfect'
          ? bonusY
          : h - padB - p * (ph * 0.72);

      curveCtx.fillStyle = targetCat.state === 'snapped' ? '#ff6b6b' : '#ffffff';
      curveCtx.beginPath();
      curveCtx.arc(dotX, dotY, 5, 0, Math.PI * 2);
      curveCtx.fill();
    }

    // Labels
    curveCtx.fillStyle = hasRelic('lubricant') ? '#e9d5ff' : '#94a3b8';
    curveCtx.font = '11px "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif';
    curveCtx.textAlign = 'left';
    curveCtx.fillText(
      hasRelic('lubricant')
        ? `🛢️ 润滑曲线(p^1.65)：${prof.name}`
        : `边际递减曲线：${prof.name} (${prof.springName})`,
      padL + 6,
      14
    );
    curveCtx.fillStyle = '#ffd166';
    curveCtx.textAlign = 'right';
    curveCtx.fillText(`咔嚓爆发 +${prof.perfectBonus}%`, w - padR - 6, bonusY + 4);
    curveCtx.fillStyle = '#64748b';
    curveCtx.textAlign = 'center';
    curveCtx.fillText(`消耗气力 (0 → ${prof.baseCost})`, padL + pw / 2, h - 6);
  }

  // Main animation loop
  let lastTime = performance.now();
  let renderNow = lastTime;
  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    const wasHitstop = hitstopTimer > 0;
    update(dt, now);
    // Freeze animation clock during Hitstop so the frame locks dead-still before bursting!
    if (!wasHitstop || hitstopTimer <= 0) {
      renderNow = now;
    }
    render(renderNow);
    requestAnimationFrame(loop);
  }

  // Initialize
  syncHiDpiCanvas(canvas, STAGE_W, STAGE_H);
  initTrackSelector();
  initDebugInspector();
  renderRelicTray();
  renderRelicSandbox();
  createCats();
  syncDebugInspectorUI();
  setAppMode(appMode);
  if (welcomeActive && welcomeOverlayEl) {
    welcomeOverlayEl.classList.remove('hidden');
  } else if (welcomeOverlayEl) {
    welcomeOverlayEl.classList.add('hidden');
  }
  updateHud();
  updateAudioButton();
  requestAnimationFrame(loop);
})();
