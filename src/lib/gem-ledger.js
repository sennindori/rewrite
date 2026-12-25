(function (root) {
  'use strict';

  var STORAGE_KEY = 'rewrite_gem_ledger_v1';
  var MAX_CONVERT_PER_COPY = 100;

  var RANKS = [
    { level: 1, min: 0, title: '見習い細工師', icon: '💎' },
    { level: 2, min: 100, title: '研磨見習い', icon: '🔹' },
    { level: 3, min: 500, title: '座文細工師', icon: '💠' },
    { level: 4, min: 1000, title: '熟練セッター', icon: '✨' },
    { level: 5, min: 2500, title: '宝飾マイスター', icon: '🌟' },
    { level: 6, min: 10000, title: '伝説の宝飾師', icon: '👑' }
  ];

  var UNLOCKS = [
    {
      id: 'theme_white_red',
      threshold: 50,
      achievement: 'tutorial_complete',
      achievementLabel: '基本チュートリアル全8回完了',
      icon: '❤️',
      title: '鑑別書テーマ「慶兆紅白」',
      shortLabel: '慶兆紅白',
      desc: '純白台紙に深紅の二重枠が映える限定鑑別書テーマ（基本チュートリアル全8回完了 または 50💎で解放）'
    },
    {
      id: 'theme_white_black',
      threshold: 150,
      icon: '🖤',
      title: '鑑別書テーマ「古墨歌人」',
      shortLabel: '古墨歌人',
      desc: '純白と漆黒の端正なモノトーン公式鑑別書テーマをSNSスクショで選択可能'
    },
    {
      id: 'theme_sakura',
      threshold: 400,
      achievement: 'qr_used',
      achievementLabel: 'QR読取または単体QR生成を実行',
      icon: '🌸',
      title: '鑑別書テーマ「桜花絢爛」',
      shortLabel: '桜花絢爛',
      desc: '淡い桜パール台紙にローズゴールド箔が華やぐ限定鑑別書（QR読取/生成 または 400💎で解放）'
    },
    {
      id: 'phenomenon_boost_1',
      threshold: 500,
      icon: '🔍',
      title: 'ジェムルーペ Lv.+1（白銀トパーズ）',
      shortLabel: 'ルーペLv.+1',
      desc: '拡大ルーペが白銀トパーズ装飾（Lv.2）へ進化。座文の奥に潜む微細な輝きを見抜きやすくなる…かも？'
    },
    {
      id: 'theme_midnight',
      threshold: 1000,
      icon: '✨',
      title: '鑑別書テーマ「黒王装美」',
      shortLabel: '黒王装美',
      desc: '漆黒の台紙に純金箔が映える上位限定鑑別書テーマをSNSスクショで選択可能'
    },
    {
      id: 'theme_royal',
      threshold: 2500,
      icon: '💚',
      title: '鑑別書テーマ「皇龍翠玉」',
      shortLabel: '皇龍翠玉',
      desc: '深翠ベルベットとアンティーク金彩の特装鑑別書テーマをSNSスクショで選択可能'
    },
    {
      id: 'prism_chain_boost',
      threshold: 2500,
      icon: '🌈',
      title: 'プリズム連撃＆ジェムルーペ Lv.+1（金装飾）',
      shortLabel: 'プリズム連撃',
      desc: '連鎖ジェム化が黄金スパークル強化モードになり、拡大ルーペもロイヤルゴールド装飾（Lv.3）へ進化'
    },
    {
      id: 'secret_phenomenon',
      threshold: 10000,
      icon: '👑',
      title: '王冠称号＆ジェムルーペ Lv.+1（極・プリズム）',
      shortLabel: '王冠称号',
      desc: 'ヘッダーに王冠アイコンが授与され、拡大ルーペが最高峰の極・プリズム仕様（Lv.4）へ到達します'
    }
  ];

  var THEME_UNLOCK_MAP = {
    gem_white_red: 'theme_white_red',
    gem_white_black: 'theme_white_black',
    gem_sakura: 'theme_sakura',
    gem_midnight: 'theme_midnight',
    gem_royal: 'theme_royal'
  };

  function clampInt(v, minVal, maxVal) {
    var n = parseInt(v, 10);
    if (isNaN(n)) n = 0;
    if (n < minVal) n = minVal;
    if (typeof maxVal === 'number' && n > maxVal) n = maxVal;
    return n;
  }

  function createDefaultState() {
    return {
      version: 1,
      craftedTotal: 0,
      convertedTotal: 0,
      copySessions: 0,
      maxChain: 0,
      achievements: {},
      seenUnlocks: [],
      updatedAt: 0
    };
  }

  function normalizeState(raw) {
    var base = createDefaultState();
    if (!raw || typeof raw !== 'object') return base;
    base.craftedTotal = clampInt(raw.craftedTotal, 0, 9999999);
    base.convertedTotal = clampInt(raw.convertedTotal, 0, 9999999);
    base.copySessions = clampInt(raw.copySessions, 0, 9999999);
    base.maxChain = clampInt(raw.maxChain, 0, 9999);
    base.updatedAt = clampInt(raw.updatedAt, 0);
    if (raw.achievements && typeof raw.achievements === 'object' && !Array.isArray(raw.achievements)) {
      var aKeys = Object.keys(raw.achievements);
      for (var ak = 0; ak < aKeys.length; ak++) {
        var aid = String(aKeys[ak] || '').trim();
        if (aid && raw.achievements[aid]) {
          base.achievements[aid] = true;
        }
      }
    }
    if (Array.isArray(raw.seenUnlocks)) {
      var seen = {};
      for (var i = 0; i < raw.seenUnlocks.length; i++) {
        var id = String(raw.seenUnlocks[i] || '');
        if (id && !seen[id]) {
          seen[id] = true;
          base.seenUnlocks.push(id);
        }
      }
    }
    return base;
  }

  function load(storage) {
    if (!storage || typeof storage.get !== 'function') return createDefaultState();
    return normalizeState(storage.get(STORAGE_KEY, null));
  }

  function save(storage, state) {
    var norm = normalizeState(state);
    norm.updatedAt = Date.now();
    if (storage && typeof storage.set === 'function') {
      storage.set(STORAGE_KEY, norm);
    }
    return norm;
  }

  function reset(storage) {
    var fresh = createDefaultState();
    if (storage && typeof storage.remove === 'function') {
      storage.remove(STORAGE_KEY);
    }
    return fresh;
  }

  function getTotal(state) {
    if (!state) return 0;
    return clampInt(state.craftedTotal, 0) + clampInt(state.convertedTotal, 0);
  }

  function getUnlockById(unlockId) {
    for (var i = 0; i < UNLOCKS.length; i++) {
      if (UNLOCKS[i].id === unlockId) return UNLOCKS[i];
    }
    return null;
  }

  function hasAchievement(state, achievementId) {
    if (!state || !state.achievements || !achievementId) return false;
    return Boolean(state.achievements[achievementId]);
  }

  function isUnlockSatisfied(state, item) {
    if (!item) return false;
    if (item.achievement && hasAchievement(state, item.achievement)) return true;
    return getTotal(state) >= item.threshold;
  }

  function isUnlocked(state, unlockId) {
    var item = getUnlockById(unlockId);
    if (!item) return false;
    return isUnlockSatisfied(state, item);
  }

  function getUnlocks(state) {
    var total = getTotal(state);
    var list = [];
    for (var i = 0; i < UNLOCKS.length; i++) {
      var u = UNLOCKS[i];
      var unlocked = isUnlockSatisfied(state, u);
      var condLabel = u.achievementLabel
        ? (u.achievementLabel + ' または ' + u.threshold.toLocaleString() + '💎')
        : ('目標 ' + u.threshold.toLocaleString() + '💎');
      list.push({
        id: u.id,
        threshold: u.threshold,
        achievement: u.achievement || null,
        achievementLabel: u.achievementLabel || '',
        conditionLabel: condLabel,
        icon: u.icon,
        title: u.title,
        shortLabel: u.shortLabel,
        desc: u.desc,
        unlocked: unlocked,
        remaining: unlocked ? 0 : Math.max(0, u.threshold - total),
        progressPct: unlocked ? 100 : Math.min(99, Math.floor((total / u.threshold) * 100))
      });
    }
    return list;
  }

  function getNextUnlock(state) {
    var list = getUnlocks(state);
    for (var i = 0; i < list.length; i++) {
      if (!list[i].unlocked) return list[i];
    }
    return null;
  }

  function getRank(state) {
    var total = getTotal(state);
    var cur = RANKS[0];
    var next = null;
    for (var i = 0; i < RANKS.length; i++) {
      if (total >= RANKS[i].min) {
        cur = RANKS[i];
        next = RANKS[i + 1] || null;
      }
    }
    var progressPct = 100;
    if (next) {
      var span = Math.max(1, next.min - cur.min);
      progressPct = Math.min(100, Math.max(0, Math.floor(((total - cur.min) / span) * 100)));
    }
    return {
      level: cur.level,
      title: cur.title,
      icon: cur.icon,
      min: cur.min,
      nextMin: next ? next.min : null,
      nextTitle: next ? next.title : null,
      remainingToNext: next ? Math.max(0, next.min - total) : 0,
      progressPct: progressPct
    };
  }

  function collectNewUnlocks(nextState) {
    var seenMap = {};
    for (var s = 0; s < nextState.seenUnlocks.length; s++) {
      seenMap[nextState.seenUnlocks[s]] = true;
    }
    var newly = [];
    for (var i = 0; i < UNLOCKS.length; i++) {
      var u = UNLOCKS[i];
      if (isUnlockSatisfied(nextState, u) && !seenMap[u.id]) {
        nextState.seenUnlocks.push(u.id);
        seenMap[u.id] = true;
        newly.push(u);
      }
    }
    return newly;
  }

  function recordAchievement(state, achievementId) {
    var next = normalizeState(state);
    var id = String(achievementId || '').trim();
    if (!id) {
      return { state: next, newlyAchieved: false, newlyUnlocked: [] };
    }
    var newlyAchieved = !next.achievements[id];
    next.achievements[id] = true;
    var newlyUnlocked = collectNewUnlocks(next);
    next.updatedAt = Date.now();
    return {
      state: next,
      newlyAchieved: newlyAchieved,
      newlyUnlocked: newlyUnlocked
    };
  }

  function recordCraft(state, delta, opts) {
    var next = normalizeState(state);
    var d = parseInt(delta, 10) || 0;
    var before = next.craftedTotal;
    next.craftedTotal = Math.max(0, before + d);
    var actualDelta = next.craftedTotal - before;
    var chainCount = opts && opts.chainCount ? clampInt(opts.chainCount, 0, 9999) : 0;
    if (chainCount > next.maxChain) next.maxChain = chainCount;
    var newlyUnlocked = actualDelta > 0 ? collectNewUnlocks(next) : [];
    next.updatedAt = Date.now();
    return {
      state: next,
      delta: actualDelta,
      total: getTotal(next),
      newlyUnlocked: newlyUnlocked
    };
  }

  function recordConvert(state, count, opts) {
    var next = normalizeState(state);
    var c = clampInt(count, 0, MAX_CONVERT_PER_COPY);
    if (c <= 0) {
      return {
        state: next,
        delta: 0,
        total: getTotal(next),
        newlyUnlocked: []
      };
    }
    next.convertedTotal += c;
    if (!(opts && opts.isFill)) {
      next.copySessions += 1;
    }
    var newlyUnlocked = collectNewUnlocks(next);
    next.updatedAt = Date.now();
    return {
      state: next,
      delta: c,
      total: getTotal(next),
      newlyUnlocked: newlyUnlocked
    };
  }

  function countGemsInTemplate(templateText, tagEngine) {
    var src = String(templateText || '');
    if (!src || !tagEngine || typeof tagEngine.tokenizeTemplate !== 'function') return 0;
    var tokens = tagEngine.tokenizeTemplate(src);
    var count = 0;
    for (var i = 0; i < tokens.length; i++) {
      var t = tokens[i];
      if (t && t.type !== 'text' && t.type !== 'escape') {
        count++;
      }
    }
    return Math.min(MAX_CONVERT_PER_COPY, count);
  }

  var LOUPE_SPECS = [
    { level: 1, tierName: 'スタンダード', badgeText: 'ZOOM', className: 'craft-loupe-lv1' },
    { level: 2, tierName: '白銀トパーズ', badgeText: '🔍 Lv.2', className: 'craft-loupe-lv2' },
    { level: 3, tierName: 'ロイヤルゴールド', badgeText: '✦ Lv.3 GOLD', className: 'craft-loupe-lv3' },
    { level: 4, tierName: '極・プリズム', badgeText: '👑 Lv.4 極', className: 'craft-loupe-lv4' }
  ];

  function getLoupeLevel(state) {
    var lv = 1;
    if (isUnlocked(state, 'phenomenon_boost_1')) lv += 1;
    if (isUnlocked(state, 'prism_chain_boost')) lv += 1;
    if (isUnlocked(state, 'secret_phenomenon')) lv += 1;
    return lv;
  }

  function getLoupeSpec(state) {
    var lv = getLoupeLevel(state);
    return LOUPE_SPECS[lv - 1] || LOUPE_SPECS[0];
  }

  function getPhenomenonProbability(state) {
    if (isUnlocked(state, 'prism_chain_boost')) return 0.15;
    if (isUnlocked(state, 'phenomenon_boost_1')) return 0.10;
    return 0.05;
  }

  function hasSecretPhenomenon(state) {
    return isUnlocked(state, 'secret_phenomenon');
  }

  function hasPrismChainBoost(state) {
    return isUnlocked(state, 'prism_chain_boost');
  }

  function isThemeUnlocked(state, themeId) {
    var req = THEME_UNLOCK_MAP[themeId];
    if (!req) return true;
    return isUnlocked(state, req);
  }

  function getThemeRequirement(themeId) {
    var req = THEME_UNLOCK_MAP[themeId];
    return req ? getUnlockById(req) : null;
  }

  var api = {
    STORAGE_KEY: STORAGE_KEY,
    MAX_CONVERT_PER_COPY: MAX_CONVERT_PER_COPY,
    RANKS: RANKS,
    UNLOCKS: UNLOCKS,
    createDefaultState: createDefaultState,
    normalizeState: normalizeState,
    load: load,
    save: save,
    reset: reset,
    getTotal: getTotal,
    hasAchievement: hasAchievement,
    isUnlocked: isUnlocked,
    getUnlocks: getUnlocks,
    getNextUnlock: getNextUnlock,
    getRank: getRank,
    recordAchievement: recordAchievement,
    recordCraft: recordCraft,
    recordConvert: recordConvert,
    countGemsInTemplate: countGemsInTemplate,
    getLoupeLevel: getLoupeLevel,
    getLoupeSpec: getLoupeSpec,
    getPhenomenonProbability: getPhenomenonProbability,
    hasSecretPhenomenon: hasSecretPhenomenon,
    hasPrismChainBoost: hasPrismChainBoost,
    isThemeUnlocked: isThemeUnlocked,
    getThemeRequirement: getThemeRequirement
  };

  root.GemLedger = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
