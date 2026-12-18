// M3 Clockwork Roguelike Relics Pool & Run Relic Manager
// 10 rule-bending relics spanning Winding Feel & Freeform Tabletop Battle!
// Follows core philosophy: Show Don't Tell (compact icon + 1-line bold badge + hover "?" details).

window.WindingRelics = (function () {
  const RARITY_META = {
    common: {
      id: 'common',
      label: '普通',
      color: '#4ade80',
      border: '#22c55e',
      bgTop: 'rgba(20, 62, 42, 0.90)',
      bgBot: 'rgba(14, 24, 22, 0.96)',
      glow: 'rgba(74, 222, 128, 0.32)',
    },
    rare: {
      id: 'rare',
      label: '稀有',
      color: '#c084fc',
      border: '#a855f7',
      bgTop: 'rgba(64, 24, 96, 0.92)',
      bgBot: 'rgba(20, 14, 34, 0.96)',
      glow: 'rgba(192, 132, 252, 0.42)',
    },
    legendary: {
      id: 'legendary',
      label: '传说',
      color: '#ffd166',
      border: '#ff2e4c',
      bgTop: 'rgba(116, 22, 48, 0.94)',
      bgBot: 'rgba(28, 13, 24, 0.97)',
      glow: 'rgba(255, 46, 76, 0.55)',
    },
  };

  const RELIC_POOL = [
    {
      id: 'pressure_gauge',
      name: '精密发条压力表',
      icon: '🔧',
      rarity: 'rare',
      category: 'winding',
      shortEffect: '特写解锁实时三角压力表',
      detail: '打破无进度条盲扭限制！特写界面右侧解锁 13 阶稀有度直角三角表，且扭发条途中直接显示精确气力与活力值。',
    },
    {
      id: 'lubricant',
      name: '特级润滑油',
      icon: '🛢️',
      rarity: 'rare',
      category: 'winding',
      shortEffect: '气力边际指数 2.0 → 1.65',
      detail: '发条阻力大幅润滑，中后段蓄力省气显著（Cost = 满弦耗气 × p^1.65），更易多猫冲上 2 档以上！',
    },
    {
      id: 'felt_pad',
      name: '静音毛毡垫',
      icon: '🧶',
      rarity: 'common',
      category: 'winding',
      shortEffect: '咔嚓急停窗口 +80ms',
      detail: '棘爪贴上缓冲毛毡，每只猫的「咔嚓」急停反应窗口额外延长 80ms，稳定打出破格绯红卡！',
    },
    {
      id: 'gear_bearing',
      name: '齿轮联动轴承',
      icon: '⚙️',
      rarity: 'rare',
      category: 'winding',
      shortEffect: '灵光一线 → 邻猫 +15 活力',
      detail: '任意猫猫触发「咔嚓急停」时，左右相邻的猫猫立刻免费获得 +15 联动活力（未上弦猫也会保留加成叠加上弦！）。',
    },
    {
      id: 'berserk_ratchet',
      name: '暴走棘轮',
      icon: '🔥',
      rarity: 'legendary',
      category: 'both',
      shortEffect: '滑牙反转 → 120 狂暴(+35%敏)',
      detail: '高风险规则改写！拧过头不再跌至 45 故障，而是反转为「过载狂暴」：锁定 120 活力 + 敏捷暴涨 35%，代价是战中每次行动自损 8% 最大血量。',
    },
    {
      id: 'mega_barrel',
      name: '大号储能发条盒',
      icon: '🔋',
      rarity: 'common',
      category: 'winding',
      shortEffect: '气力结转 30% → 60%(上限+60)',
      detail: '省气运营神装！每关剩余气力的 60% 结转到下一关（上限提高至 +60），轻松囤出 160 气力碾压 Boss！',
    },
    {
      id: 'metronome_charm',
      name: '节拍器挂坠',
      icon: '⏱️',
      rarity: 'common',
      category: 'winding',
      shortEffect: '每关首猫 · 咔嚓倒数准星',
      detail: '每关第一只上弦的猫在「咔嚓」到来前 1.2 秒浮现黄铜收缩准星（3·2·1），双环重合瞬间松手稳拿红卡！',
    },
    {
      id: 'windup_boots',
      name: '发条弹跳靴',
      icon: '👟',
      rarity: 'common',
      category: 'battle',
      shortEffect: '全猫敏捷 +15 · 移动圈 +25%',
      detail: '自由桌面机动强化！全队时间轴更快超车套圈，蓝色移动半径扩大 25%，一步绕开前排坦克侧翼包抄！',
    },
    {
      id: 'brass_buckler',
      name: '黄铜反弹盾',
      icon: '🛡️',
      rarity: 'rare',
      category: 'battle',
      shortEffect: '挡弹道 → +28盾 并弹回 60%伤',
      detail: '物理弹道截胡核心！我方猫猫挡下或承受敌方远程飞弹时，立刻获得 +28 护盾并将 60% 伤害反震回炮台！',
    },
    {
      id: 'overload_capacitor',
      name: '过载电容',
      icon: '⚡',
      rarity: 'legendary',
      category: 'battle',
      shortEffect: '全猫开局 +1 能 · 大招 +35%',
      detail: '手控大招狂轰核心！战斗开局所有解锁技能的猫直接 +1 能量豆，且所有插队大招伤害与护盾提升 35%！',
    },
    {
      id: 'spark_ratchet_lock',
      name: '灵光棘爪锁扣',
      icon: '🔒',
      rarity: 'rare',
      category: 'both',
      shortEffect: '灵光一线猫 · 前 2 动锁死不松弦',
      detail: '战前触发「咔嚓急停」的猫开局自带 2 层黄金棘爪锁：前 2 次行动（含过载大招）完全不消耗发条张力，巅峰状态连打爆发！',
    },
    {
      id: 'peak_torque_amp',
      name: '趁紧放大扭矩仪',
      icon: '🎚️',
      rarity: 'rare',
      category: 'battle',
      shortEffect: '大招直吃当前发条张力倍率（如 140% → ×1.40）',
      detail: '强力张力乘区！插队大招伤害与护盾直接乘以当前发条张力百分比（如 140% 张力即 ×1.40，松弦后随张力回落），鼓励趁发条最紧时抢先爆发！',
    },
  ];

  const RELIC_MAP = {};
  RELIC_POOL.forEach((r) => {
    RELIC_MAP[r.id] = r;
  });

  function getById(id) {
    return RELIC_MAP[id] || null;
  }

  /**
   * Draw `count` distinct unowned relics weighted gently by stage progression.
   * Stage 1 leans common/rare; Stage 2 & 3 boost rare/legendary excitement!
   */
  function rollDraftChoices(ownedIds, stageNum = 1, count = 3, excludeIds = []) {
    const ownedSet = new Set(ownedIds || []);
    const excludeSet = new Set(excludeIds || []);
    let candidates = RELIC_POOL.filter((r) => !ownedSet.has(r.id) && !excludeSet.has(r.id));
    if (candidates.length < count) {
      // Fallback if reroll exhausted excluded pool
      candidates = RELIC_POOL.filter((r) => !ownedSet.has(r.id));
    }

    const weightFor = (r) => {
      if (stageNum <= 1) {
        return r.rarity === 'common' ? 3.2 : r.rarity === 'rare' ? 2.4 : 1.1;
      }
      if (stageNum === 2) {
        return r.rarity === 'common' ? 2.0 : r.rarity === 'rare' ? 3.0 : 2.2;
      }
      return r.rarity === 'common' ? 1.4 : r.rarity === 'rare' ? 2.8 : 3.2;
    };

    const picks = [];
    const pool = [...candidates];
    while (picks.length < count && pool.length > 0) {
      const totalW = pool.reduce((sum, r) => sum + weightFor(r), 0);
      let roll = Math.random() * totalW;
      let chosenIdx = 0;
      for (let i = 0; i < pool.length; i++) {
        roll -= weightFor(pool[i]);
        if (roll <= 0) {
          chosenIdx = i;
          break;
        }
      }
      picks.push(pool.splice(chosenIdx, 1)[0]);
    }
    return picks;
  }

  return {
    RARITY_META,
    RELIC_POOL,
    getById,
    rollDraftChoices,
  };
})();
