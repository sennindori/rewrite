(function (root) {
  'use strict';

  var CANVAS_WIDTH = 1080;
  var MIN_HEIGHT = 440;
  var MAX_HEIGHT = 4096;
  var FONT_SIZE = 30;
  var PILL_FONT_SIZE = 25;
  var LINE_HEIGHT = 56;
  var PILL_PAD_X = 16;
  var PILL_MARGIN_X = 4;
  var PILL_HEIGHT = 40;
  var PILL_RADIUS = 20;
  var FOOTER_HEIGHT = 60;
  var PHENOMENON_PROBABILITY = 0.05;
  var USER_ID_STORAGE_KEY = 'ht_cert_user_id_v1';
  var USER_ID_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

  var SIZE_PRESETS = {
    sns_4_5: {
      id: 'sns_4_5',
      label: '4:5 SNS最適',
      desc: 'X・Instagram共通の推奨縦長（1080×1350）',
      width: 1080,
      fixedHeight: 1350,
      outerPad: 56,
      cardPadX: 64,
      cardPadTop: 60,
      cardPadBottom: 56,
      footerHeight: 60
    },
    square_1_1: {
      id: 'square_1_1',
      label: '1:1 正方形',
      desc: 'SNS汎用スクエア（1080×1080）',
      width: 1080,
      fixedHeight: 1080,
      outerPad: 56,
      cardPadX: 64,
      cardPadTop: 58,
      cardPadBottom: 52,
      footerHeight: 60
    },
    wide_16_9: {
      id: 'wide_16_9',
      label: '16:9 横長',
      desc: 'X短文・横長カード（1200×675）',
      width: 1200,
      fixedHeight: 675,
      outerPad: 40,
      cardPadX: 56,
      cardPadTop: 48,
      cardPadBottom: 44,
      footerHeight: 54
    },
    auto: {
      id: 'auto',
      label: '全文(自動)',
      desc: '長文も切らずに全文を収める自動高さ',
      width: 1080,
      fixedHeight: null,
      outerPad: 56,
      cardPadX: 64,
      cardPadTop: 60,
      cardPadBottom: 56,
      footerHeight: 60
    }
  };

  var SIZE_PRESET_LIST = [
    SIZE_PRESETS.sns_4_5,
    SIZE_PRESETS.square_1_1,
    SIZE_PRESETS.wide_16_9,
    SIZE_PRESETS.auto
  ];

  // 4 Faceted Jewel-like Pill Color Profiles (no real mineral/gemstone names printed)
  var GEM_SPECS = {
    ruby: {
      id: 'ruby',
      colorNote: '深紅',
      roleLabel: '@ペルソナ',
      base: '#B8183D',
      table: '#D92B54',
      light: '#F784A0',
      dark: '#6F0A22',
      rim: '#FDB6C7',
      shiftA: '#0EA5E9',
      shiftB: '#1D4ED8',
      text: '#FFFFFF'
    },
    topaz: {
      id: 'topaz',
      colorNote: '清藍',
      roleLabel: '#自由入力',
      base: '#1576B3',
      table: '#2498D9',
      light: '#7ED7FC',
      dark: '#0A4B75',
      rim: '#BCEBFF',
      shiftA: '#D946EF',
      shiftB: '#7E22CE',
      text: '#FFFFFF'
    },
    emerald: {
      id: 'emerald',
      colorNote: '翠緑',
      roleLabel: '#計算',
      base: '#0E7B53',
      table: '#17A16F',
      light: '#64E3B0',
      dark: '#064B32',
      rim: '#B3F5DA',
      shiftA: '#E11D48',
      shiftB: '#7E22CE',
      text: '#FFFFFF'
    },
    amethyst: {
      id: 'amethyst',
      colorNote: '紫晶',
      roleLabel: '#選択',
      base: '#6E299E',
      table: '#8E41C4',
      light: '#CE98F5',
      dark: '#411463',
      rim: '#E7CCFA',
      shiftA: '#14B8A6',
      shiftB: '#0284C7',
      text: '#FFFFFF'
    }
  };

  var GEM_ORDER = ['ruby', 'topaz', 'emerald', 'amethyst'];

  // 6 Optical Phenomena (~5% rare occurrence) — authentic gemological lab literary prose
  var PHENOMENA = [
    {
      id: 'asterism',
      code: 'ASTERISM (STAR EFFECT)',
      jaName: 'アステリズム（6条星彩）',
      commentSuffix: 'にアステリズム（星彩効果）を認む。内部反射に起因する6条の放射状光条を観察す。'
    },
    {
      id: 'chatoyancy',
      code: 'CHATOYANCY (CAT\'S EYE)',
      jaName: 'シャトヤンシー（猫目効果）',
      commentSuffix: 'にシャトヤンシー（猫目効果）を認む。平行繊維状組織に起因する単一の光条を呈す。'
    },
    {
      id: 'iridescence',
      code: 'PLAY OF COLOR (IRIDESCENCE)',
      jaName: '遊色効果（虹彩閃光）',
      commentSuffix: 'に遊色効果（プレイ・オブ・カラー）を認む。光の回折干渉に起因する多色性の変彩を呈す。'
    },
    {
      id: 'adularescence',
      code: 'ADULARESCENCE (MOONLIGHT)',
      jaName: 'アデュラレッセンス（月光彩）',
      commentSuffix: 'にアデュラレッセンス（月光効果）を認む。内部構造の散乱に起因する青白色の光彩を呈す。'
    },
    {
      id: 'aventurescence',
      code: 'AVENTURESCENCE (GLITTER)',
      jaName: 'アベンチュレッセンス（砂金閃光）',
      commentSuffix: 'にアベンチュレッセンス（閃光効果）を認む。微細な金色結晶片の含有および反射閃光を観察す。'
    },
    {
      id: 'color_change',
      code: 'COLOR CHANGE (SHIFT EFFECT)',
      jaName: 'カラーチェンジ（変彩効果）',
      commentSuffix: 'にカラーチェンジ（変彩効果）を認む。光源波長の違いに起因する顕著な色相変化を呈す。'
    }
  ];

  var SECRET_PHENOMENON = {
    id: 'prismatic_halo',
    code: 'PRISMATIC HALO (ROYAL AURA)',
    jaName: 'プリズマティック・ハロー（極彩光輪）',
    commentSuffix: 'にプリズマティック・ハロー（極彩光輪）を認む。多色スペクトル干渉および外周光輪の形成を観察す。'
  };

  // Unified 4-color capsule pill palette matching 鑑別書 (深紅 / 清藍 / 翠緑 / 紫晶)
  var STD_PILLS = {
    ruby: { bg: '#B8183D', border: '#8A102C', text: '#FFFFFF' },
    topaz: { bg: '#1576B3', border: '#0E5887', text: '#FFFFFF' },
    emerald: { bg: '#0E7B53', border: '#09593B', text: '#FFFFFF' },
    amethyst: { bg: '#6E299E', border: '#4F1B73', text: '#FFFFFF' }
  };
  var DARK_PILLS = {
    ruby: { bg: '#C81E47', border: '#F784A0', text: '#FFFFFF' },
    topaz: { bg: '#1880C0', border: '#7ED7FC', text: '#FFFFFF' },
    emerald: { bg: '#128B5F', border: '#64E3B0', text: '#FFFFFF' },
    amethyst: { bg: '#7E35B3', border: '#CE98F5', text: '#FFFFFF' }
  };

  var THEMES = {
    gem: {
      id: 'gem',
      label: '鑑別書',
      isGemReport: true,
      outerBg: '#F6EEDB',
      outerGradient: null,
      cardBg: '#FFFDF7',
      cardBorder: '#BFA163',
      accentTop: '#9E7D3E',
      textColor: '#241E17',
      mutedColor: '#6E5B3B',
      dividerColor: '#D8C59B',
      shadowColor: 'rgba(110, 86, 40, 0.14)',
      pills: STD_PILLS
    },
    gem_white_red: {
      id: 'gem_white_red',
      label: '白紅',
      isGemReport: true,
      unlockId: 'theme_white_red',
      outerBg: '#FDF2F4',
      outerGradient: null,
      cardBg: '#FFFFFF',
      cardBorder: '#B91C1C',
      accentTop: '#B91C1C',
      textColor: '#1F171A',
      mutedColor: '#7F1D1D',
      dividerColor: '#FECACA',
      shadowColor: 'rgba(185, 28, 28, 0.12)',
      pills: STD_PILLS,
      cert: {
        bgIn: '#FFFFFF',
        bgOut: '#FDF2F4',
        gold: '#B91C1C',
        goldSoft: '#DC2626',
        goldPale: '#F5C2C7',
        ink: '#1F171A',
        subInk: '#6B2128',
        zeroInk: '#A88286',
        frameBg: '#FFFFFF',
        phenBg: '#FFF5F5',
        phenBgHit: '#FEF2F2',
        phenBorderHit: '#DC2626',
        phenHeadHit: '#991B1B',
        phenBody: '#4A1D24',
        diamondFill: '#FCA5A5',
        waveStrokeA: 'rgba(185, 28, 28, 0.055)',
        waveStrokeB: 'rgba(185, 28, 28, 0.032)',
        microFill: 'rgba(185, 28, 28, 0.22)',
        rosetteStroke: 'rgba(185, 28, 28, 0.075)',
        rosetteInner: 'rgba(185, 28, 28, 0.05)'
      }
    },
    gem_white_black: {
      id: 'gem_white_black',
      label: '白墨',
      isGemReport: true,
      unlockId: 'theme_white_black',
      outerBg: '#F1F5F9',
      outerGradient: null,
      cardBg: '#FFFFFF',
      cardBorder: '#111827',
      accentTop: '#111827',
      textColor: '#0F172A',
      mutedColor: '#475569',
      dividerColor: '#CBD5E1',
      shadowColor: 'rgba(15, 23, 42, 0.12)',
      pills: STD_PILLS,
      cert: {
        bgIn: '#FFFFFF',
        bgOut: '#F1F5F9',
        gold: '#111827',
        goldSoft: '#334155',
        goldPale: '#CBD5E1',
        ink: '#0F172A',
        subInk: '#475569',
        zeroInk: '#94A3B8',
        frameBg: '#FFFFFF',
        phenBg: '#F8FAFC',
        phenBgHit: '#F1F5F9',
        phenBorderHit: '#111827',
        phenHeadHit: '#0F172A',
        phenBody: '#334155',
        diamondFill: '#CBD5E1',
        waveStrokeA: 'rgba(15, 23, 42, 0.055)',
        waveStrokeB: 'rgba(15, 23, 42, 0.032)',
        microFill: 'rgba(15, 23, 42, 0.22)',
        rosetteStroke: 'rgba(15, 23, 42, 0.07)',
        rosetteInner: 'rgba(15, 23, 42, 0.048)'
      }
    },
    gem_sakura: {
      id: 'gem_sakura',
      label: '桜ローズゴールド',
      isGemReport: true,
      unlockId: 'theme_sakura',
      outerBg: '#FCE7F3',
      outerGradient: null,
      cardBg: '#FFFBFD',
      cardBorder: '#C06C84',
      accentTop: '#B55D77',
      textColor: '#3B1D2A',
      mutedColor: '#8C4A62',
      dividerColor: '#F5C6D6',
      shadowColor: 'rgba(181, 93, 119, 0.14)',
      pills: STD_PILLS,
      cert: {
        bgIn: '#FFFBFD',
        bgOut: '#FCE8F1',
        gold: '#B55D77',
        goldSoft: '#D988A1',
        goldPale: '#F3C6D6',
        ink: '#3B1D2A',
        subInk: '#7D4258',
        zeroInk: '#B58999',
        frameBg: '#FFFCFE',
        phenBg: '#FFF5F9',
        phenBgHit: '#FDF2F8',
        phenBorderHit: '#C06C84',
        phenHeadHit: '#9D174D',
        phenBody: '#5E2C41',
        diamondFill: '#F9A8D4',
        waveStrokeA: 'rgba(181, 93, 119, 0.068)',
        waveStrokeB: 'rgba(181, 93, 119, 0.04)',
        microFill: 'rgba(181, 93, 119, 0.24)',
        rosetteStroke: 'rgba(181, 93, 119, 0.085)',
        rosetteInner: 'rgba(181, 93, 119, 0.055)'
      }
    },
    gem_midnight: {
      id: 'gem_midnight',
      label: '黒金箔',
      isGemReport: true,
      unlockId: 'theme_midnight',
      outerBg: '#0B0E14',
      outerGradient: null,
      cardBg: '#111622',
      cardBorder: '#D4AF37',
      accentTop: '#E8C56B',
      textColor: '#F5EFE0',
      mutedColor: '#B8A782',
      dividerColor: '#3B321E',
      shadowColor: 'rgba(0, 0, 0, 0.5)',
      pills: DARK_PILLS,
      cert: {
        bgIn: '#181E2C',
        bgOut: '#090C12',
        gold: '#E8C56B',
        goldSoft: '#B99543',
        goldPale: '#5A4A27',
        ink: '#F6F0E1',
        subInk: '#C4B694',
        zeroInk: '#776D59',
        frameBg: '#101520',
        phenBg: '#141B29',
        phenBgHit: '#261F0E',
        phenBorderHit: '#F2C94C',
        phenHeadHit: '#FDE047',
        phenBody: '#DDD3BC',
        diamondFill: '#D4AF37',
        sealStroke: 'rgba(232, 197, 107, 0.6)',
        sealFill: 'rgba(232, 197, 107, 0.82)'
      }
    },
    gem_royal: {
      id: 'gem_royal',
      label: '翠玉ロイヤル',
      isGemReport: true,
      unlockId: 'theme_royal',
      outerBg: '#09241B',
      outerGradient: null,
      cardBg: '#0D2F24',
      cardBorder: '#D9B45A',
      accentTop: '#E5C675',
      textColor: '#F1F7F3',
      mutedColor: '#A9C4B6',
      dividerColor: '#255644',
      shadowColor: 'rgba(0, 0, 0, 0.45)',
      pills: DARK_PILLS,
      cert: {
        bgIn: '#124031',
        bgOut: '#071E16',
        gold: '#E5C675',
        goldSoft: '#B7974A',
        goldPale: '#2E624E',
        ink: '#F2F8F4',
        subInk: '#B8D0C2',
        zeroInk: '#6B8B7B',
        frameBg: '#0B2B20',
        phenBg: '#0F3629',
        phenBgHit: '#233316',
        phenBorderHit: '#E8C56B',
        phenHeadHit: '#FEF08A',
        phenBody: '#D6E7DD',
        diamondFill: '#DFBC67',
        sealStroke: 'rgba(229, 198, 117, 0.6)',
        sealFill: 'rgba(229, 198, 117, 0.84)'
      }
    },
    light: {
      id: 'light',
      label: 'ホワイト',
      outerBg: '#eef2f6',
      outerGradient: null,
      cardBg: '#ffffff',
      cardBorder: '#dbe4ef',
      accentTop: '#2563eb',
      textColor: '#0f172a',
      mutedColor: '#64748b',
      dividerColor: '#e2e8f0',
      shadowColor: 'rgba(15, 23, 42, 0.09)',
      pills: STD_PILLS
    },
    dark: {
      id: 'dark',
      label: 'ダーク',
      outerBg: '#020617',
      outerGradient: ['#0b1120', '#111827'],
      cardBg: '#0f172a',
      cardBorder: '#1e293b',
      accentTop: '#818cf8',
      textColor: '#f1f5f9',
      mutedColor: '#94a3b8',
      dividerColor: '#1e293b',
      shadowColor: 'rgba(0, 0, 0, 0.45)',
      pills: DARK_PILLS
    },
    terminal: {
      id: 'terminal',
      label: 'ターミナル',
      isTerminal: true,
      outerBg: '#020804',
      outerGradient: ['#020804', '#041208'],
      cardBg: '#050d08',
      cardBorder: 'rgba(34, 197, 94, 0.38)',
      accentTop: '#22c55e',
      textColor: '#4ade80',
      mutedColor: '#22c55e',
      dividerColor: 'rgba(34, 197, 94, 0.26)',
      shadowColor: 'rgba(0, 0, 0, 0.62)',
      pills: DARK_PILLS
    },
    gradient: {
      id: 'gradient',
      label: 'グラデ',
      outerBg: '#4f46e5',
      outerGradient: ['#4f46e5', '#7c3aed', '#ec4899'],
      cardBg: 'rgba(255, 255, 255, 0.97)',
      cardBorder: 'rgba(255, 255, 255, 0.55)',
      accentTop: '#7c3aed',
      textColor: '#0f172a',
      mutedColor: '#64748b',
      dividerColor: '#e2e8f0',
      shadowColor: 'rgba(15, 23, 42, 0.22)',
      pills: STD_PILLS
    }
  };

  var THEME_LIST = [
    THEMES.gem,
    THEMES.gem_white_red,
    THEMES.gem_white_black,
    THEMES.gem_sakura,
    THEMES.gem_midnight,
    THEMES.gem_royal,
    THEMES.light,
    THEMES.dark,
    THEMES.terminal,
    THEMES.gradient
  ];

  function getTheme(themeId) {
    return THEMES[themeId] || THEMES.gem;
  }

  function getSizePreset(sizeId) {
    return SIZE_PRESETS[sizeId] || SIZE_PRESETS.sns_4_5;
  }

  function calcPerGemProbability(totalProb, gemCount) {
    var n = Math.max(0, parseInt(gemCount, 10) || 0);
    if (n <= 0) return 0;
    var pTotal = Math.max(0, Math.min(1, Number(totalProb) || 0));
    if (pTotal <= 0) return 0;
    if (pTotal >= 1) return 1;
    if (n === 1) return pTotal;
    return 1 - Math.pow(1 - pTotal, 1 / n);
  }

  function createSeededRng(seed) {
    var a = (seed >>> 0) || 0x6d2b79f5;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      var t = Math.imul ? Math.imul(a ^ (a >>> 15), 1 | a) : ((a ^ (a >>> 15)) * (1 | a));
      t = (t + (Math.imul ? Math.imul(t ^ (t >>> 7), 61 | t) : ((t ^ (t >>> 7)) * (61 | t)))) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function createPhenomenonRoll() {
    return {
      seed: (Math.floor(Math.random() * 0x7ffffffe) + 1) >>> 0,
      serial: Math.floor(Math.random() * 90) + 10
    };
  }

  function generateUserId() {
    var partA = '';
    var partB = '';
    var len = USER_ID_ALPHABET.length;
    for (var i = 0; i < 4; i++) {
      partA += USER_ID_ALPHABET[Math.floor(Math.random() * len)];
      partB += USER_ID_ALPHABET[Math.floor(Math.random() * len)];
    }
    return 'RWID-' + partA + '-' + partB;
  }

  function formatUserId(raw) {
    var cleaned = String(raw || '').toUpperCase().replace(/[^A-Z0-9-]/g, '').trim();
    if (/^RWID-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(cleaned)) return cleaned;
    return generateUserId();
  }

  function getOrCreateUserId(storage) {
    if (storage && typeof storage.getRaw === 'function') {
      var existing = String(storage.getRaw(USER_ID_STORAGE_KEY, '') || '').replace(/^"|"$/g, '').trim();
      if (/^RWID-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(existing)) {
        return existing;
      }
      var created = generateUserId();
      if (typeof storage.setRaw === 'function') {
        storage.setRaw(USER_ID_STORAGE_KEY, created);
      } else if (typeof storage.set === 'function') {
        storage.set(USER_ID_STORAGE_KEY, created);
      }
      return created;
    }
    return generateUserId();
  }

  function classifyTokenGem(tok) {
    if (tok.type === 'calc' || tok.kind === 'tax') return 'emerald';
    if (tok.kind === 'persona') return 'ruby';
    if (tok.kind === 'choice' || tok.kind === 'multi' || tok.kind === 'corp') return 'amethyst';
    return 'topaz';
  }

  function splitCodePoints(str) {
    if (typeof Array.from === 'function') {
      return Array.from(String(str || ''));
    }
    return String(str || '').split('');
  }

  function estimateCharWidth(ch, fontSize) {
    var code = ch.charCodeAt(0);
    if (code <= 0x007f) {
      if (ch === ' ' || ch === 'i' || ch === 'l' || ch === 'I' || ch === '.' || ch === ',' || ch === ':' || ch === ';') {
        return fontSize * 0.36;
      }
      return fontSize * 0.58;
    }
    return fontSize * 1.0;
  }

  function createFallbackMeasure(fontSize) {
    return function (str) {
      var chars = splitCodePoints(str);
      var total = 0;
      for (var i = 0; i < chars.length; i++) {
        total += estimateCharWidth(chars[i], fontSize);
      }
      return total;
    };
  }

  function wrapTextLines(text, maxWidth, measureFn, fontSize) {
    var measure = typeof measureFn === 'function' ? measureFn : createFallbackMeasure(fontSize || FONT_SIZE);
    var normalized = String(text || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    var paragraphs = normalized.split('\n');
    var outLines = [];
    for (var p = 0; p < paragraphs.length; p++) {
      var para = paragraphs[p];
      if (para === '') {
        outLines.push('');
        continue;
      }
      var chars = splitCodePoints(para);
      var current = '';
      for (var c = 0; c < chars.length; c++) {
        var next = current + chars[c];
        if (current !== '' && measure(next) > maxWidth) {
          outLines.push(current);
          current = chars[c];
        } else {
          current = next;
        }
      }
      if (current !== '') outLines.push(current);
    }
    if (outLines.length === 0) outLines.push('');
    return outLines;
  }

  function tokenizeRawRuns(paragraph, counterRef, allowedKeys) {
    if (!paragraph) return [];
    if (!root.TagEngine || typeof root.TagEngine.tokenizeTemplate !== 'function') {
      return [{ type: 'text', text: paragraph }];
    }
    var tokens = root.TagEngine.tokenizeTemplate(paragraph);
    var runs = [];
    for (var i = 0; i < tokens.length; i++) {
      var tok = tokens[i];
      var isOverflowPlain = false;
      if (allowedKeys && tok.type === 'tag' && tok.kind !== 'tax' && !allowedKeys[tok.key]) {
        isOverflowPlain = true;
      } else if (allowedKeys && tok.type === 'date_shift' && tok.baseInfo && !allowedKeys[tok.baseInfo.key]) {
        isOverflowPlain = true;
      }
      if (tok.type === 'text' || isOverflowPlain) {
        var txt = tok.sourceRaw !== undefined ? tok.sourceRaw : tok.raw;
        if (txt) {
          if (runs.length > 0 && runs[runs.length - 1].type === 'text') {
            runs[runs.length - 1].text += txt;
          } else {
            runs.push({ type: 'text', text: txt });
          }
        }
      } else {
        var gemId = classifyTokenGem(tok);
        var pid = counterRef.count;
        counterRef.count += 1;
        counterRef.counts[gemId] += 1;
        counterRef.pills.push({ id: pid, gem: gemId, raw: tok.raw });
        runs.push({
          type: 'pill',
          pillId: pid,
          style: gemId,
          text: tok.raw
        });
      }
    }
    return runs;
  }

  function buildPhenomenonHit(target, eff) {
    var shortTag = target.raw.length > 18 ? target.raw.slice(0, 17) + '…' : target.raw;
    return {
      effectId: eff.id,
      code: eff.code,
      jaName: eff.jaName,
      targetPillId: target.id,
      targetGem: target.gem,
      targetRaw: target.raw,
      comment: '[' + shortTag + ']' + eff.commentSuffix
    };
  }

  function resolvePhenomena(pills, roll, opts) {
    if (!pills || pills.length === 0) return [];
    var r = roll && typeof roll === 'object' ? roll : null;
    if (!r) return [];
    var prob = opts && typeof opts.probability === 'number' && opts.probability > 0 ? opts.probability : PHENOMENON_PROBABILITY;
    var pool = opts && opts.includeSecret ? PHENOMENA.concat([SECRET_PHENOMENON]) : PHENOMENA;
    var hits = [];

    if (Array.isArray(r.gemRolls)) {
      var perGemExplicit = calcPerGemProbability(prob, pills.length);
      for (var i = 0; i < pills.length; i++) {
        var gr = r.gemRolls[i];
        if (!gr || typeof gr.trigger !== 'number' || gr.trigger >= perGemExplicit) continue;
        var effVal = Math.max(0, Math.min(0.999999, typeof gr.effect === 'number' ? gr.effect : 0));
        hits.push(buildPhenomenonHit(pills[i], pool[Math.floor(effVal * pool.length)]));
      }
      return hits;
    }

    if (typeof r.seed === 'number') {
      var perGemSeeded = calcPerGemProbability(prob, pills.length);
      var rng = createSeededRng(r.seed);
      for (var j = 0; j < pills.length; j++) {
        var trig = rng();
        var effDraw = rng();
        if (trig < perGemSeeded) {
          hits.push(buildPhenomenonHit(pills[j], pool[Math.floor(effDraw * pool.length)]));
        }
      }
      return hits;
    }

    if (typeof r.trigger === 'number') {
      if (r.trigger >= prob) return [];
      var pickVal = Math.max(0, Math.min(0.999999, typeof r.pick === 'number' ? r.pick : 0));
      var legEffVal = Math.max(0, Math.min(0.999999, typeof r.effect === 'number' ? r.effect : 0));
      hits.push(buildPhenomenonHit(pills[Math.floor(pickVal * pills.length)], pool[Math.floor(legEffVal * pool.length)]));
    }

    return hits;
  }

  function wrapRichLines(text, maxWidth, measureTextFn, measurePillFn) {
    var normalized = String(text || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    var paragraphs = normalized.split('\n');
    var outLines = [];
    var pillExtra = PILL_PAD_X * 2 + PILL_MARGIN_X * 2;
    var counterRef = {
      count: 0,
      counts: { ruby: 0, topaz: 0, emerald: 0, amethyst: 0 },
      pills: []
    };

    var allowedKeys =
      root.TagEngine && typeof root.TagEngine.extractFields === 'function'
        ? root.TagEngine.extractFields(normalized).allowedKeys
        : null;

    for (var p = 0; p < paragraphs.length; p++) {
      var para = paragraphs[p];
      if (para === '') {
        outLines.push([]);
        continue;
      }
      var runs = tokenizeRawRuns(para, counterRef, allowedKeys);
      var curLine = [];
      var curWidth = 0;

      function flushLine() {
        outLines.push(curLine);
        curLine = [];
        curWidth = 0;
      }

      for (var r = 0; r < runs.length; r++) {
        var run = runs[r];
        if (run.type === 'text') {
          var chars = splitCodePoints(run.text);
          var buf = '';
          for (var c = 0; c < chars.length; c++) {
            var ch = chars[c];
            var nextBuf = buf + ch;
            var nextW = measureTextFn(nextBuf);
            if (curWidth + nextW > maxWidth && (buf !== '' || curLine.length > 0)) {
              if (buf !== '') {
                curLine.push({ type: 'text', text: buf, width: measureTextFn(buf) });
                buf = '';
              }
              flushLine();
              buf = ch;
            } else {
              buf = nextBuf;
            }
          }
          if (buf !== '') {
            var bw = measureTextFn(buf);
            curLine.push({ type: 'text', text: buf, width: bw });
            curWidth += bw;
          }
        } else {
          var pillTextW = measurePillFn(run.text);
          var fullPillW = pillTextW + pillExtra;
          if (fullPillW <= maxWidth) {
            if (curLine.length > 0 && curWidth + fullPillW > maxWidth) {
              flushLine();
            }
            curLine.push({
              type: 'pill',
              pillId: run.pillId,
              style: run.style,
              text: run.text,
              textWidth: pillTextW,
              width: fullPillW
            });
            curWidth += fullPillW;
          } else {
            if (curLine.length > 0) flushLine();
            var pChars = splitCodePoints(run.text);
            var pBuf = '';
            var maxInnerW = Math.max(40, maxWidth - pillExtra);
            for (var pc = 0; pc < pChars.length; pc++) {
              var pNext = pBuf + pChars[pc];
              if (pBuf !== '' && measurePillFn(pNext) > maxInnerW) {
                var chunkTw = measurePillFn(pBuf);
                curLine.push({
                  type: 'pill',
                  pillId: run.pillId,
                  style: run.style,
                  text: pBuf,
                  textWidth: chunkTw,
                  width: chunkTw + pillExtra
                });
                flushLine();
                pBuf = pChars[pc];
              } else {
                pBuf = pNext;
              }
            }
            if (pBuf !== '') {
              var lastTw = measurePillFn(pBuf);
              var lastW = lastTw + pillExtra;
              curLine.push({
                type: 'pill',
                pillId: run.pillId,
                style: run.style,
                text: pBuf,
                textWidth: lastTw,
                width: lastW
              });
              curWidth += lastW;
            }
          }
        }
      }
      if (curLine.length > 0) flushLine();
    }

    if (outLines.length === 0) outLines.push([]);
    return {
      lines: outLines,
      gemCounts: counterRef.counts,
      totalGems: counterRef.count,
      pills: counterRef.pills
    };
  }

  function truncateRichLineWithEllipsis(lineRuns, maxWidth, measureTextFn, measurePillFn) {
    var suffix = '...';
    var suffixW = measureTextFn(suffix);
    var pillExtra = PILL_PAD_X * 2 + PILL_MARGIN_X * 2;
    var runs = lineRuns.map(function (r) {
      return {
        type: r.type,
        pillId: r.pillId,
        style: r.style,
        text: r.text,
        textWidth: r.textWidth,
        width: r.width
      };
    });

    function totalWidth() {
      var w = 0;
      for (var i = 0; i < runs.length; i++) w += runs[i].width;
      return w;
    }

    while (runs.length > 0 && totalWidth() + suffixW > maxWidth) {
      var last = runs[runs.length - 1];
      var chars = splitCodePoints(last.text);
      if (chars.length <= 1) {
        runs.pop();
        continue;
      }
      chars.pop();
      last.text = chars.join('');
      if (last.type === 'pill') {
        last.textWidth = measurePillFn(last.text);
        last.width = last.textWidth + pillExtra;
      } else {
        last.width = measureTextFn(last.text);
      }
    }

    runs.push({ type: 'text', text: suffix, width: suffixW });
    return runs;
  }

  function richLineToPlainString(lineRuns) {
    var out = '';
    for (var i = 0; i < lineRuns.length; i++) out += lineRuns[i].text;
    return out;
  }

  function computeLayout(text, options, measureFn, measurePillFn) {
    var opts = options || {};
    var theme = getTheme(opts.themeId || 'light');
    var preset = getSizePreset(opts.sizeId || 'sns_4_5');
    var width = opts.width || preset.width || CANVAS_WIDTH;
    var isGem = Boolean(theme.isGemReport);
    var isWide = preset.id === 'wide_16_9';
    var isSquare = preset.id === 'square_1_1';

    var fontSize = opts.fontSize || (isGem ? (isWide ? 24 : 27) : FONT_SIZE);
    var pillFontSize = opts.pillFontSize || (isGem ? (isWide ? 21 : 23) : PILL_FONT_SIZE);
    var lineHeight = opts.lineHeight || (isGem ? (isWide ? 44 : 50) : LINE_HEIGHT);

    var outerPad = isGem ? (isWide ? 24 : 40) : (opts.outerPad !== undefined ? opts.outerPad : preset.outerPad);
    var cardPadX = isGem ? (isWide ? 44 : 52) : (opts.cardPadX !== undefined ? opts.cardPadX : preset.cardPadX);
    var cardPadTop = opts.cardPadTop !== undefined ? opts.cardPadTop : preset.cardPadTop;
    var cardPadBottom = opts.cardPadBottom !== undefined ? opts.cardPadBottom : preset.cardPadBottom;
    var showWatermark = opts.showWatermark !== false;
    var footerH = showWatermark ? (preset.footerHeight || FOOTER_HEIGHT) : 0;

    var gemHeaderH = isGem ? (isWide ? 136 : (isSquare ? 240 : 264)) : 0;
    var gemFooterH = isGem ? (isWide ? 136 : (isSquare ? 206 : 212)) : 0;
    var gemBoxPadY = isGem ? (isWide ? 18 : 26) : 0;

    var measureText = typeof measureFn === 'function' ? measureFn : createFallbackMeasure(fontSize);
    var measurePill = typeof measurePillFn === 'function' ? measurePillFn : createFallbackMeasure(pillFontSize);

    var cardWidth = width - outerPad * 2;
    var textMaxWidth = isGem ? (cardWidth - cardPadX * 2 - 44) : (cardWidth - cardPadX * 2);
    var wrapped = wrapRichLines(text, textMaxWidth, measureText, measurePill);
    var allRichLines = wrapped.lines;

    var targetMaxHeight = preset.fixedHeight ? preset.fixedHeight : MAX_HEIGHT;
    var maxBodyHeight = isGem
      ? (targetMaxHeight - outerPad * 2 - gemHeaderH - gemFooterH - gemBoxPadY * 2 - 20)
      : (targetMaxHeight - outerPad * 2 - cardPadTop - cardPadBottom - footerH);
    var maxLines = Math.max(1, Math.floor(maxBodyHeight / lineHeight));

    var truncated = false;
    var richLines = allRichLines;
    if (allRichLines.length > maxLines) {
      richLines = allRichLines.slice(0, maxLines);
      richLines[richLines.length - 1] = truncateRichLineWithEllipsis(
        richLines[richLines.length - 1],
        textMaxWidth,
        measureText,
        measurePill
      );
      truncated = true;
    }

    // Roll independently per gem across the certificate so total >=1-hit odds equal P_total and multiple gems can glow
    var phenomena = resolvePhenomena(wrapped.pills, opts.phenomenonRoll, {
      probability: opts.phenomenonProbability,
      includeSecret: !!opts.includeSecretPhenomenon
    });
    var phenomenonByPillId = Object.create(null);
    for (var pi = 0; pi < phenomena.length; pi++) {
      phenomenonByPillId[phenomena[pi].targetPillId] = phenomena[pi];
    }
    var phenomenon = phenomena.length > 0 ? phenomena[0] : null;

    var lines = richLines.map(richLineToPlainString);

    var totalHeight;
    if (preset.fixedHeight) {
      totalHeight = preset.fixedHeight;
    } else if (isGem) {
      var gemBodyH = Math.max(180, richLines.length * lineHeight + gemBoxPadY * 2 + 24);
      totalHeight = Math.max(MIN_HEIGHT, Math.min(MAX_HEIGHT, outerPad * 2 + gemHeaderH + gemBodyH + gemFooterH));
    } else {
      var bodyHeight = richLines.length * lineHeight;
      var rawCardHeight = cardPadTop + bodyHeight + cardPadBottom + footerH;
      totalHeight = Math.max(MIN_HEIGHT, Math.min(MAX_HEIGHT, rawCardHeight + outerPad * 2));
    }
    var cardHeight = totalHeight - outerPad * 2;

    return {
      isGemReport: isGem,
      isWide: isWide,
      isSquare: isSquare,
      sizeId: preset.id,
      sizeLabel: preset.label,
      width: width,
      height: totalHeight,
      outerPad: outerPad,
      cardX: outerPad,
      cardY: outerPad,
      cardWidth: cardWidth,
      cardHeight: cardHeight,
      cardPadX: cardPadX,
      cardPadTop: cardPadTop,
      cardPadBottom: cardPadBottom,
      gemHeaderH: gemHeaderH,
      gemFooterH: gemFooterH,
      gemBoxPadY: gemBoxPadY,
      textMaxWidth: textMaxWidth,
      fontSize: fontSize,
      pillFontSize: pillFontSize,
      lineHeight: lineHeight,
      showWatermark: showWatermark,
      footerHeight: footerH,
      lines: lines,
      richLines: richLines,
      lineCount: richLines.length,
      totalLines: allRichLines.length,
      hiddenLines: Math.max(0, allRichLines.length - richLines.length),
      truncated: truncated,
      gemCounts: wrapped.gemCounts,
      totalGems: wrapped.totalGems,
      charCount: String(text || '').length,
      phenomenon: phenomenon,
      phenomena: phenomena,
      phenomenonByPillId: phenomenonByPillId
    };
  }

  function buildFilename(nowDate) {
    var d = nowDate || new Date();
    function p2(n) { return n < 10 ? '0' + n : String(n); }
    return 'rewrite-sns-' + d.getFullYear() + p2(d.getMonth() + 1) + p2(d.getDate()) + '-' + p2(d.getHours()) + p2(d.getMinutes()) + '.png';
  }

  function buildQrFilename(nowDate) {
    var d = nowDate || new Date();
    function p2(n) { return n < 10 ? '0' + n : String(n); }
    return 'rewrite-qr-' + d.getFullYear() + p2(d.getMonth() + 1) + p2(d.getDate()) + '-' + p2(d.getHours()) + p2(d.getMinutes()) + '.png';
  }

  function traceRoundedRect(ctx, x, y, w, h, r) {
    var radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  }

  var GEM_GLASS_RGB = {
    ruby: { fill: '244, 63, 94', activeDark: '#FB7185', activeLight: '#E11D48' },
    topaz: { fill: '56, 189, 248', activeDark: '#38BDF8', activeLight: '#0284C7' },
    emerald: { fill: '16, 185, 129', activeDark: '#34D399', activeLight: '#059669' },
    amethyst: { fill: '168, 85, 247', activeDark: '#C084FC', activeLight: '#9333EA' }
  };

  function drawCrossGlint(ctx, cx, cy, r, color, lineWidth) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth || 1.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - r, cy);
    ctx.lineTo(cx + r, cy);
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx, cy + r);
    ctx.stroke();
    var diag = r * 0.48;
    ctx.lineWidth = (lineWidth || 1.8) * 0.65;
    ctx.beginPath();
    ctx.moveTo(cx - diag, cy - diag);
    ctx.lineTo(cx + diag, cy + diag);
    ctx.moveTo(cx + diag, cy - diag);
    ctx.lineTo(cx - diag, cy + diag);
    ctx.stroke();
    ctx.restore();
  }

  // Pass 1 (drawn behind body text): High-impact multi-layer overflow bloom clamped safely to avoid adjacent lines
  function drawPhenomenonOuterAura(ctx, x, y, w, h, gemId, phenomenon, isDarkSurface, maxOutY) {
    if (!phenomenon) return;
    var eff = phenomenon.effectId;
    var r = Math.min(h / 2, w / 2);
    var outY = typeof maxOutY === 'number' && maxOutY > 0 ? maxOutY : 10;
    var spreadX = Math.round(outY * 1.35);
    var spreadY = Math.round(outY * 0.42);
    var blurWide = Math.round(outY * 1.55);
    var blurCore = Math.round(outY * 0.95);

    ctx.save();
    if (isDarkSurface) {
      ctx.globalCompositeOperation = 'lighter';
    }

    // Layer 1: Wide atmospheric overflow aura (respects vertical clearance)
    if (eff === 'iridescence' || eff === 'prismatic_halo' || eff === 'color_change') {
      var grad = ctx.createLinearGradient(x - spreadX, y - spreadY, x + w + spreadX, y + h + spreadY);
      if (eff === 'color_change') {
        grad.addColorStop(0, isDarkSurface ? 'rgba(14, 165, 233, 0.78)' : 'rgba(2, 132, 199, 0.52)');
        grad.addColorStop(0.5, isDarkSurface ? 'rgba(255, 255, 255, 0.48)' : 'rgba(192, 132, 252, 0.34)');
        grad.addColorStop(1, isDarkSurface ? 'rgba(168, 85, 247, 0.82)' : 'rgba(126, 34, 206, 0.56)');
      } else {
        grad.addColorStop(0, isDarkSurface ? 'rgba(244, 114, 182, 0.80)' : 'rgba(219, 39, 119, 0.52)');
        grad.addColorStop(0.34, isDarkSurface ? 'rgba(250, 204, 21, 0.76)' : 'rgba(217, 119, 6, 0.48)');
        grad.addColorStop(0.68, isDarkSurface ? 'rgba(56, 189, 248, 0.80)' : 'rgba(2, 132, 199, 0.52)');
        grad.addColorStop(1, isDarkSurface ? 'rgba(192, 132, 252, 0.80)' : 'rgba(124, 58, 237, 0.52)');
      }
      ctx.save();
      traceRoundedRect(ctx, x - 3, y - 2, w + 6, h + 4, r + 3);
      ctx.shadowColor = eff === 'color_change'
        ? (isDarkSurface ? 'rgba(168, 85, 247, 0.90)' : 'rgba(126, 34, 206, 0.62)')
        : (isDarkSurface ? 'rgba(244, 114, 182, 0.88)' : 'rgba(219, 39, 119, 0.58)');
      ctx.shadowBlur = blurWide;
      ctx.lineWidth = Math.max(6, Math.round(outY * 0.78));
      ctx.strokeStyle = grad;
      ctx.stroke();

      // Secondary opposing-side shadow for balanced left/right rainbow spread
      ctx.shadowColor = eff === 'color_change'
        ? (isDarkSurface ? 'rgba(14, 165, 233, 0.90)' : 'rgba(2, 132, 199, 0.62)')
        : (isDarkSurface ? 'rgba(56, 189, 248, 0.88)' : 'rgba(2, 132, 199, 0.58)');
      ctx.shadowBlur = blurCore;
      ctx.lineWidth = Math.max(4, Math.round(outY * 0.5));
      ctx.stroke();
      ctx.restore();
    } else {
      var auraRgb = '250, 204, 21';
      var coreRgb = '245, 158, 11';
      if (eff === 'adularescence') {
        auraRgb = isDarkSurface ? '125, 211, 252' : '14, 165, 233';
        coreRgb = isDarkSurface ? '186, 230, 253' : '2, 132, 199';
      } else if (eff === 'chatoyancy') {
        auraRgb = isDarkSurface ? '253, 224, 71' : '217, 119, 6';
        coreRgb = isDarkSurface ? '110, 231, 183' : '16, 185, 129';
      } else if (eff === 'aventurescence') {
        auraRgb = isDarkSurface ? '253, 224, 71' : '217, 119, 6';
        coreRgb = isDarkSurface ? '251, 191, 36' : '245, 158, 11';
      }

      ctx.save();
      traceRoundedRect(ctx, x - 3, y - 2, w + 6, h + 4, r + 3);
      ctx.shadowColor = 'rgba(' + auraRgb + ', ' + (isDarkSurface ? '0.96' : '0.72') + ')';
      ctx.shadowBlur = blurWide;
      ctx.lineWidth = Math.max(6, Math.round(outY * 0.82));
      ctx.strokeStyle = 'rgba(' + auraRgb + ', ' + (isDarkSurface ? '0.52' : '0.38') + ')';
      ctx.stroke();

      traceRoundedRect(ctx, x, y, w, h, r);
      ctx.shadowColor = 'rgba(' + coreRgb + ', ' + (isDarkSurface ? '0.95' : '0.70') + ')';
      ctx.shadowBlur = blurCore;
      ctx.lineWidth = Math.max(4, Math.round(outY * 0.52));
      ctx.strokeStyle = 'rgba(' + coreRgb + ', ' + (isDarkSurface ? '0.62' : '0.46') + ')';
      ctx.stroke();
      ctx.restore();
    }

    // Layer 2: Prismatic Halo dedicated luminous outer ring (stays safely inside ±maxOutY)
    if (eff === 'prismatic_halo') {
      var ringPadY = Math.min(5, Math.max(3, Math.round(outY * 0.45)));
      var ringPadX = ringPadY + 3;
      var ringGrad = ctx.createLinearGradient(x - ringPadX, y - ringPadY, x + w + ringPadX, y + h + ringPadY);
      ringGrad.addColorStop(0, isDarkSurface ? 'rgba(254, 240, 138, 0.95)' : 'rgba(217, 119, 6, 0.85)');
      ringGrad.addColorStop(0.34, isDarkSurface ? 'rgba(244, 114, 182, 0.95)' : 'rgba(219, 39, 119, 0.85)');
      ringGrad.addColorStop(0.68, isDarkSurface ? 'rgba(56, 189, 248, 0.95)' : 'rgba(2, 132, 199, 0.85)');
      ringGrad.addColorStop(1, isDarkSurface ? 'rgba(52, 211, 153, 0.95)' : 'rgba(5, 150, 105, 0.85)');
      ctx.save();
      traceRoundedRect(ctx, x - ringPadX, y - ringPadY, w + ringPadX * 2, h + ringPadY * 2, r + ringPadY);
      ctx.shadowColor = isDarkSurface ? 'rgba(255, 255, 255, 0.85)' : 'rgba(219, 39, 119, 0.45)';
      ctx.shadowBlur = 8;
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = ringGrad;
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  function drawLiquidGlassGemPill(ctx, x, y, w, h, gemId, text, pillFont, phenomenon, isDarkSurface, maxOutY) {
    var g = GEM_SPECS[gemId] || GEM_SPECS.topaz;
    var gl = GEM_GLASS_RGB[gemId] || GEM_GLASS_RGB.topaz;
    var radius = Math.min(h / 2, w / 2);
    var outY = typeof maxOutY === 'number' && maxOutY > 0 ? maxOutY : 10;

    // 1. Standard outer soft halo ring (non-phenomenon gems; phenomenon aura is drawn in Pass 1 behind text)
    if (!phenomenon) {
      ctx.save();
      traceRoundedRect(ctx, x, y, w, h, radius);
      ctx.shadowColor = 'rgba(' + gl.fill + ', ' + (isDarkSurface ? '0.46' : '0.32') + ')';
      ctx.shadowBlur = isDarkSurface ? 18 : 13;
      ctx.lineWidth = 5.5;
      ctx.strokeStyle = 'rgba(' + gl.fill + ', ' + (isDarkSurface ? '0.24' : '0.18') + ')';
      ctx.stroke();
      ctx.restore();
    }

    // 2. Translucent luminous glass body (richer jewel backing on light themes when phenomenon uses white text)
    ctx.save();
    traceRoundedRect(ctx, x, y, w, h, radius);
    var bodyGrad = ctx.createLinearGradient(x, y, x, y + h);
    if (!isDarkSurface && phenomenon) {
      bodyGrad.addColorStop(0, g.table || ('rgba(' + gl.fill + ', 0.86)'));
      bodyGrad.addColorStop(1, g.base || ('rgba(' + gl.fill + ', 0.94)'));
      ctx.globalAlpha = 0.88;
    } else {
      var fillAlpha = isDarkSurface ? (phenomenon ? 0.38 : 0.28) : 0.18;
      bodyGrad.addColorStop(0, 'rgba(' + gl.fill + ', ' + (fillAlpha + 0.06).toFixed(2) + ')');
      bodyGrad.addColorStop(1, 'rgba(' + gl.fill + ', ' + fillAlpha.toFixed(2) + ')');
    }
    ctx.fillStyle = bodyGrad;
    ctx.fill();
    ctx.restore();

    // 3. Clipped subtle top glass sheen + inner Rare Optical Phenomena body wash
    ctx.save();
    traceRoundedRect(ctx, x, y, w, h, radius);
    ctx.clip();

    // Whisper-thin top liquid glass reflection
    var sheenGrad = ctx.createLinearGradient(x, y, x, y + h * 0.44);
    sheenGrad.addColorStop(0, isDarkSurface ? 'rgba(255, 255, 255, 0.28)' : 'rgba(255, 255, 255, 0.60)');
    sheenGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = sheenGrad;
    ctx.fillRect(x, y, w, h * 0.44);

    if (phenomenon) {
      var cx = x + w * 0.78;
      var cy = y + h * 0.38;
      if (phenomenon.effectId === 'asterism') {
        ctx.save();
        var starWash = ctx.createRadialGradient(cx, cy, 1, cx, cy, Math.max(w * 0.42, h));
        starWash.addColorStop(0, 'rgba(255,255,255,0.65)');
        starWash.addColorStop(0.5, 'rgba(253,224,71,0.34)');
        starWash.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = starWash;
        ctx.fillRect(x, y, w, h);
        ctx.restore();
      } else if (phenomenon.effectId === 'chatoyancy') {
        var bandX = x + w * 0.52;
        var bandGrad = ctx.createLinearGradient(bandX - 22, y, bandX + 22, y);
        bandGrad.addColorStop(0, 'rgba(255,255,255,0)');
        bandGrad.addColorStop(0.5, isDarkSurface ? 'rgba(255,253,235,0.90)' : 'rgba(255,244,180,0.92)');
        bandGrad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = bandGrad;
        ctx.fillRect(bandX - 22, y, 44, h);
      } else if (phenomenon.effectId === 'iridescence') {
        var iriGrad = ctx.createLinearGradient(x, y, x + w, y + h);
        iriGrad.addColorStop(0, 'rgba(255, 110, 199, 0.44)');
        iriGrad.addColorStop(0.35, 'rgba(253, 224, 71, 0.42)');
        iriGrad.addColorStop(0.68, 'rgba(56, 189, 248, 0.46)');
        iriGrad.addColorStop(1, 'rgba(192, 132, 252, 0.44)');
        ctx.fillStyle = iriGrad;
        ctx.fillRect(x, y, w, h);
      } else if (phenomenon.effectId === 'adularescence') {
        var moonGrad = ctx.createRadialGradient(x + w * 0.35, y + h * 0.3, 2, x + w * 0.5, y + h * 0.5, w * 0.7);
        moonGrad.addColorStop(0, 'rgba(224, 242, 254, 0.78)');
        moonGrad.addColorStop(0.55, 'rgba(56, 189, 248, 0.36)');
        moonGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = moonGrad;
        ctx.fillRect(x, y, w, h);
      } else if (phenomenon.effectId === 'aventurescence') {
        var aveWash = ctx.createLinearGradient(x, y, x + w, y + h);
        aveWash.addColorStop(0, 'rgba(254, 240, 138, 0.32)');
        aveWash.addColorStop(0.5, 'rgba(250, 204, 21, 0.18)');
        aveWash.addColorStop(1, 'rgba(245, 158, 11, 0.34)');
        ctx.fillStyle = aveWash;
        ctx.fillRect(x, y, w, h);

        var spangles = [
          [0.12, 0.26, 2.5, 0.96], [0.22, 0.76, 2.0, 0.88], [0.33, 0.22, 1.8, 0.92],
          [0.44, 0.80, 2.2, 0.90], [0.56, 0.24, 2.6, 0.98], [0.67, 0.74, 1.9, 0.88],
          [0.77, 0.28, 2.4, 0.96], [0.87, 0.68, 2.7, 0.98], [0.92, 0.32, 1.8, 0.88],
          [0.18, 0.52, 1.6, 0.78], [0.62, 0.50, 1.9, 0.82], [0.82, 0.48, 2.1, 0.88]
        ];
        ctx.save();
        for (var sp = 0; sp < spangles.length; sp++) {
          var sx = x + w * spangles[sp][0];
          var sy = y + h * spangles[sp][1];
          var sr = spangles[sp][2];
          var sa = spangles[sp][3];
          ctx.fillStyle = sp % 2 === 0 ? 'rgba(255, 249, 196, ' + sa + ')' : 'rgba(245, 158, 11, ' + sa + ')';
          ctx.beginPath();
          ctx.moveTo(sx, sy - sr);
          ctx.lineTo(sx + sr * 0.85, sy);
          ctx.lineTo(sx, sy + sr);
          ctx.lineTo(sx - sr * 0.85, sy);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      } else if (phenomenon.effectId === 'color_change') {
        var shiftGrad = ctx.createLinearGradient(x, y + h, x + w, y);
        shiftGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
        shiftGrad.addColorStop(0.36, 'rgba(255, 255, 255, 0.08)');
        shiftGrad.addColorStop(0.50, 'rgba(255, 255, 255, 0.48)');
        shiftGrad.addColorStop(0.58, g.shiftA || '#0EA5E9');
        shiftGrad.addColorStop(1, g.shiftB || '#7E22CE');
        ctx.save();
        ctx.globalAlpha = 0.68;
        ctx.fillStyle = shiftGrad;
        ctx.fillRect(x, y, w, h);
        ctx.restore();
      } else if (phenomenon.effectId === 'prismatic_halo') {
        var phGrad = ctx.createLinearGradient(x, y, x + w, y + h);
        phGrad.addColorStop(0, 'rgba(254, 240, 138, 0.58)');
        phGrad.addColorStop(0.28, 'rgba(244, 114, 182, 0.44)');
        phGrad.addColorStop(0.55, 'rgba(56, 189, 248, 0.46)');
        phGrad.addColorStop(0.82, 'rgba(52, 211, 153, 0.44)');
        phGrad.addColorStop(1, 'rgba(250, 204, 21, 0.62)');
        ctx.save();
        ctx.fillStyle = phGrad;
        ctx.fillRect(x, y, w, h);
        ctx.restore();
      }
    }

    // Crisp inner top specular rim line
    traceRoundedRect(ctx, x + 1, y + 1, Math.max(2, w - 2), Math.max(2, h - 2), Math.max(1, radius - 1));
    var innerRimGrad = ctx.createLinearGradient(x, y, x, y + h * 0.48);
    innerRimGrad.addColorStop(0, isDarkSurface ? 'rgba(255, 255, 255, 0.46)' : 'rgba(255, 255, 255, 0.82)');
    innerRimGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.strokeStyle = innerRimGrad;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();

    // 4. Crisp active jewel border stroke (gold/moonlight/prism highlight on rare hit)
    ctx.save();
    traceRoundedRect(ctx, x, y, w, h, radius);
    ctx.lineWidth = phenomenon ? 2.4 : 1.7;
    if (phenomenon) {
      if (phenomenon.effectId === 'adularescence') {
        ctx.strokeStyle = isDarkSurface ? '#BAE6FD' : '#0284C7';
      } else if (phenomenon.effectId === 'iridescence' || phenomenon.effectId === 'prismatic_halo') {
        var bGrad = ctx.createLinearGradient(x, y, x + w, y + h);
        bGrad.addColorStop(0, isDarkSurface ? '#FDE047' : '#D97706');
        bGrad.addColorStop(0.5, isDarkSurface ? '#F472B6' : '#DB2777');
        bGrad.addColorStop(1, isDarkSurface ? '#38BDF8' : '#0284C7');
        ctx.strokeStyle = bGrad;
      } else if (phenomenon.effectId === 'color_change') {
        var ccGrad = ctx.createLinearGradient(x, y, x + w, y);
        ccGrad.addColorStop(0, isDarkSurface ? '#38BDF8' : '#0284C7');
        ccGrad.addColorStop(1, isDarkSurface ? '#C084FC' : '#7E22CE');
        ctx.strokeStyle = ccGrad;
      } else {
        ctx.strokeStyle = isDarkSurface ? '#FDE047' : '#D97706';
      }
    } else {
      ctx.strokeStyle = isDarkSurface ? gl.activeDark : gl.activeLight;
    }
    ctx.stroke();
    ctx.restore();

    // 5. Unclipped signature overflow effects (clamped strictly within ±maxOutY so adjacent lines stay untouched)
    if (phenomenon) {
      var eff = phenomenon.effectId;
      ctx.save();
      if (isDarkSurface) {
        ctx.globalCompositeOperation = 'lighter';
      }

      if (eff === 'asterism') {
        // 6-ray starlight piercing out of the contour (vertical reach strictly within y - outY .. y + h + outY)
        var starX = x + w * 0.80;
        var starY = y + h * 0.36;
        var maxRayY = Math.min(starY - (y - outY), (y + h + outY) - starY);
        var diagReach = Math.max(18, Math.round(maxRayY / Math.sin(Math.PI / 3)));
        var horizReach = Math.max(26, Math.round(diagReach * 1.45));
        var raySpecs = [
          { ang: 0, len: horizReach },
          { ang: Math.PI / 3, len: diagReach },
          { ang: (2 * Math.PI) / 3, len: diagReach }
        ];
        for (var a = 0; a < raySpecs.length; a++) {
          var dx = Math.cos(raySpecs[a].ang) * raySpecs[a].len;
          var dy = Math.sin(raySpecs[a].ang) * raySpecs[a].len;
          var rGrad = ctx.createLinearGradient(starX - dx, starY - dy, starX + dx, starY + dy);
          rGrad.addColorStop(0, 'rgba(255, 250, 210, 0)');
          rGrad.addColorStop(0.32, isDarkSurface ? 'rgba(253, 224, 71, 0.85)' : 'rgba(217, 119, 6, 0.78)');
          rGrad.addColorStop(0.5, isDarkSurface ? 'rgba(255, 255, 245, 1)' : 'rgba(255, 248, 200, 0.98)');
          rGrad.addColorStop(0.68, isDarkSurface ? 'rgba(253, 224, 71, 0.85)' : 'rgba(217, 119, 6, 0.78)');
          rGrad.addColorStop(1, 'rgba(255, 250, 210, 0)');
          ctx.strokeStyle = rGrad;
          ctx.lineWidth = a === 0 ? 2.6 : 2.3;
          ctx.beginPath();
          ctx.moveTo(starX - dx, starY - dy);
          ctx.lineTo(starX + dx, starY + dy);
          ctx.stroke();
        }
        var sCore = ctx.createRadialGradient(starX, starY, 1, starX, starY, Math.min(18, maxRayY));
        sCore.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
        sCore.addColorStop(0.45, isDarkSurface ? 'rgba(253, 224, 71, 0.75)' : 'rgba(245, 158, 11, 0.56)');
        sCore.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = sCore;
        ctx.beginPath();
        ctx.arc(starX, starY, Math.min(18, maxRayY), 0, Math.PI * 2);
        ctx.fill();
      } else if (eff === 'chatoyancy') {
        // Luminous vertical cat's-eye slit piercing cleanly above & below up to ±outY
        var bx = x + w * 0.52;
        var extY = Math.max(7, outY - 1);
        var vBeam = ctx.createLinearGradient(bx, y - extY, bx, y + h + extY);
        vBeam.addColorStop(0, 'rgba(255, 251, 215, 0)');
        vBeam.addColorStop(0.22, isDarkSurface ? 'rgba(253, 224, 71, 0.88)' : 'rgba(217, 119, 6, 0.78)');
        vBeam.addColorStop(0.5, isDarkSurface ? 'rgba(255, 255, 255, 0.98)' : 'rgba(255, 252, 220, 0.95)');
        vBeam.addColorStop(0.78, isDarkSurface ? 'rgba(253, 224, 71, 0.88)' : 'rgba(217, 119, 6, 0.78)');
        vBeam.addColorStop(1, 'rgba(255, 251, 215, 0)');
        ctx.save();
        ctx.shadowColor = isDarkSurface ? 'rgba(253, 224, 71, 0.95)' : 'rgba(217, 119, 6, 0.75)';
        ctx.shadowBlur = 10;
        ctx.fillStyle = vBeam;
        ctx.fillRect(bx - 3.5, y - extY, 7, h + extY * 2);
        ctx.restore();
        ctx.fillStyle = vBeam;
        ctx.fillRect(bx - 1.5, y - extY, 3, h + extY * 2);
      } else if (eff === 'iridescence') {
        var iriOrbs = [
          [x - 7, y - Math.min(4, outY * 0.4), Math.min(10, outY), isDarkSurface ? 'rgba(244, 114, 182, 0.84)' : 'rgba(219, 39, 119, 0.65)'],
          [x + w + 8, y + h * 0.25, Math.min(11, outY), isDarkSurface ? 'rgba(56, 189, 248, 0.84)' : 'rgba(2, 132, 199, 0.65)'],
          [x + w * 0.30, y - Math.min(5, outY * 0.5), Math.min(9, outY), isDarkSurface ? 'rgba(250, 204, 21, 0.80)' : 'rgba(217, 119, 6, 0.62)'],
          [x + w * 0.74, y + h + Math.min(4, outY * 0.4), Math.min(10, outY), isDarkSurface ? 'rgba(192, 132, 252, 0.84)' : 'rgba(124, 58, 237, 0.65)']
        ];
        for (var oi = 0; oi < iriOrbs.length; oi++) {
          var o = iriOrbs[oi];
          var og = ctx.createRadialGradient(o[0], o[1], 0.5, o[0], o[1], o[2]);
          og.addColorStop(0, o[3]);
          og.addColorStop(1, 'rgba(255, 255, 255, 0)');
          ctx.fillStyle = og;
          ctx.beginPath();
          ctx.arc(o[0], o[1], o[2], 0, Math.PI * 2);
          ctx.fill();
        }
        drawCrossGlint(ctx, x + w + 5, y - Math.min(2, outY * 0.2), Math.min(8, outY - 1), isDarkSurface ? '#FFFFFF' : '#DB2777', 1.8);
        drawCrossGlint(ctx, x - 5, y + h + Math.min(2, outY * 0.2), Math.min(6.5, outY - 2), isDarkSurface ? '#7DD3FC' : '#0284C7', 1.5);
      } else if (eff === 'adularescence') {
        var mR = Math.min(outY + 4, 14);
        var mTop = ctx.createRadialGradient(x + w * 0.22, y, 1, x + w * 0.22, y, mR);
        mTop.addColorStop(0, isDarkSurface ? 'rgba(224, 242, 254, 0.92)' : 'rgba(14, 165, 233, 0.62)');
        mTop.addColorStop(1, 'rgba(125, 211, 252, 0)');
        ctx.fillStyle = mTop;
        ctx.beginPath();
        ctx.arc(x + w * 0.22, y, mR, 0, Math.PI * 2);
        ctx.fill();
        drawCrossGlint(ctx, x + 5, y - Math.min(2, outY * 0.2), Math.min(8.5, outY - 1), isDarkSurface ? '#E0F2FE' : '#0284C7', 1.7);
        drawCrossGlint(ctx, x + w - 4, y + h + Math.min(2, outY * 0.2), Math.min(7, outY - 2), isDarkSurface ? '#BAE6FD' : '#0369A1', 1.5);
      } else if (eff === 'aventurescence') {
        var edgeY = Math.min(6.5, outY * 0.65);
        var dust = [
          [x - 10, y - edgeY * 0.4, 3.4],
          [x + w * 0.16, y - edgeY, 2.7],
          [x + w * 0.84, y - edgeY * 0.9, 3.6],
          [x + w + 11, y + h * 0.34, 3.2],
          [x + w + 7, y + h + edgeY * 0.6, 2.8],
          [x + w * 0.34, y + h + edgeY * 0.85, 2.6],
          [x - 8, y + h + edgeY * 0.45, 3.0]
        ];
        for (var di = 0; di < dust.length; di++) {
          var d = dust[di];
          ctx.fillStyle = di % 2 === 0
            ? (isDarkSurface ? 'rgba(254, 240, 138, 0.98)' : 'rgba(217, 119, 6, 0.94)')
            : (isDarkSurface ? 'rgba(255, 255, 255, 0.96)' : 'rgba(245, 158, 11, 0.92)');
          ctx.beginPath();
          ctx.moveTo(d[0], d[1] - d[2]);
          ctx.lineTo(d[0] + d[2] * 0.8, d[1]);
          ctx.lineTo(d[0], d[1] + d[2]);
          ctx.lineTo(d[0] - d[2] * 0.8, d[1]);
          ctx.closePath();
          ctx.fill();
        }
        drawCrossGlint(ctx, x + w + 8, y - Math.min(2, outY * 0.2), Math.min(8.5, outY - 1), isDarkSurface ? '#FEF08A' : '#D97706', 1.8);
        drawCrossGlint(ctx, x - 6, y + h + Math.min(2, outY * 0.2), Math.min(7, outY - 2), isDarkSurface ? '#FFFBEB' : '#B45309', 1.5);
      } else if (eff === 'color_change') {
        var ccExtY = Math.max(6, outY - 2);
        var slashGrad = ctx.createLinearGradient(x + w * 0.28, y + h + ccExtY, x + w * 0.72, y - ccExtY);
        slashGrad.addColorStop(0, 'rgba(14, 165, 233, 0)');
        slashGrad.addColorStop(0.32, isDarkSurface ? 'rgba(56, 189, 248, 0.92)' : 'rgba(2, 132, 199, 0.85)');
        slashGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.98)');
        slashGrad.addColorStop(0.68, isDarkSurface ? 'rgba(192, 132, 252, 0.92)' : 'rgba(126, 34, 206, 0.85)');
        slashGrad.addColorStop(1, 'rgba(168, 85, 247, 0)');
        ctx.strokeStyle = slashGrad;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(x + w * 0.28, y + h + ccExtY);
        ctx.lineTo(x + w * 0.72, y - ccExtY);
        ctx.stroke();
        drawCrossGlint(ctx, x + w * 0.70, y - Math.min(3, outY * 0.3), Math.min(7.5, outY - 2), isDarkSurface ? '#E9D5FF' : '#9333EA', 1.7);
        drawCrossGlint(ctx, x + w * 0.30, y + h + Math.min(3, outY * 0.3), Math.min(7, outY - 2), isDarkSurface ? '#BAE6FD' : '#0284C7', 1.6);
      } else if (eff === 'prismatic_halo') {
        var phY = Math.min(3.5, outY * 0.35);
        var phR = Math.min(9, outY - 1);
        drawCrossGlint(ctx, x - 6, y - phY, phR, isDarkSurface ? '#FEF08A' : '#D97706', 2.0);
        drawCrossGlint(ctx, x + w + 8, y - phY, phR + 1, isDarkSurface ? '#F9A8D4' : '#DB2777', 2.0);
        drawCrossGlint(ctx, x + w + 6, y + h + phY, phR - 1, isDarkSurface ? '#7DD3FC' : '#0284C7', 1.8);
        drawCrossGlint(ctx, x + w * 0.48, y - phY - 1, Math.min(7.5, outY - 2), isDarkSurface ? '#FFFFFF' : '#7C3AED', 1.7);
      }

      ctx.restore();
    }

    // 6. Crisp text (always #FFFFFF when optical phenomenon is active or on dark surface; deep jewel-ink on standard light)
    ctx.save();
    ctx.font = pillFont;
    var useWhiteText = isDarkSurface || Boolean(phenomenon);
    ctx.fillStyle = useWhiteText ? '#FFFFFF' : g.dark;
    ctx.shadowColor = useWhiteText ? 'rgba(0, 0, 0, 0.62)' : 'rgba(255, 255, 255, 0.90)';
    ctx.shadowBlur = useWhiteText ? 3.5 : 3.5;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(text, x + PILL_PAD_X, y + h / 2 + 1);
    ctx.restore();
  }

  function drawAntiCounterfeitPattern(ctx, layout, theme) {
    var w = layout.width;
    var h = layout.height;
    var pad = layout.outerPad;
    var cp = (theme && theme.cert) || {};
    var isDark = theme && (theme.id === 'gem_midnight' || theme.id === 'gem_royal');
    var waveStrokeA = cp.waveStrokeA || (isDark ? 'rgba(232, 197, 107, 0.068)' : 'rgba(158, 125, 62, 0.062)');
    var waveStrokeB = cp.waveStrokeB || (isDark ? 'rgba(125, 211, 252, 0.042)' : 'rgba(120, 92, 42, 0.042)');
    var microFill = cp.microFill || (isDark ? 'rgba(232, 197, 107, 0.24)' : 'rgba(130, 100, 46, 0.28)');

    // 1. Fine interlocking guilloche sine-wave mesh across the certificate field
    ctx.save();
    ctx.beginPath();
    ctx.rect(pad + 2, pad + 2, w - (pad + 2) * 2, h - (pad + 2) * 2);
    ctx.clip();

    var stepY = 18;
    var amp = 7.5;
    var freq = 0.022;
    ctx.lineWidth = 0.7;
    for (var y = pad - 10; y < h - pad + 20; y += stepY) {
      ctx.strokeStyle = waveStrokeA;
      ctx.beginPath();
      for (var x = pad; x <= w - pad; x += 14) {
        var wy = y + Math.sin(x * freq + y * 0.045) * amp;
        if (x === pad) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.stroke();

      ctx.strokeStyle = waveStrokeB;
      ctx.beginPath();
      for (var x2 = pad; x2 <= w - pad; x2 += 14) {
        var wy2 = y + Math.cos(x2 * (freq * 1.15) - y * 0.035) * (amp * 0.75);
        if (x2 === pad) ctx.moveTo(x2, wy2);
        else ctx.lineTo(x2, wy2);
      }
      ctx.stroke();
    }

    // 2. Microprint security border lines (top & bottom inside inner border)
    var microUnit = '• SENNINDORI GEM LABORATORY(SGL) AUTHENTIC ZABUN REPORT • VERIFIED ORIGINAL ';
    var microLine = microUnit + microUnit + microUnit + microUnit + microUnit;
    ctx.font = '600 7px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillStyle = microFill;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(microLine, pad + 18, pad + 7);
    ctx.fillText(microLine, pad + 18, h - pad - 7);
    ctx.restore();
  }

  function drawCertificateWatermarkRosette(ctx, boxX, boxY, boxW, boxH, theme) {
    var cx = boxX + boxW / 2;
    var cy = boxY + boxH / 2;
    var maxR = Math.min(boxW, boxH) * 0.38;
    var cp = (theme && theme.cert) || {};
    var isDark = theme && (theme.id === 'gem_midnight' || theme.id === 'gem_royal');
    var rosetteStroke = cp.rosetteStroke || (isDark ? 'rgba(232, 197, 107, 0.075)' : 'rgba(158, 125, 62, 0.075)');
    var rosetteInner = cp.rosetteInner || (isDark ? 'rgba(232, 197, 107, 0.055)' : 'rgba(158, 125, 62, 0.055)');

    ctx.save();
    ctx.beginPath();
    ctx.rect(boxX + 8, boxY + 8, boxW - 16, boxH - 16);
    ctx.clip();

    // Fine 16-petal guilloche spirograph rosette watermark
    ctx.strokeStyle = rosetteStroke;
    ctx.lineWidth = 0.85;
    var petals = 16;
    ctx.beginPath();
    for (var deg = 0; deg <= 360; deg += 1.5) {
      var rad = (deg * Math.PI) / 180;
      var r = maxR * (0.72 + 0.24 * Math.cos(petals * rad));
      var px = cx + Math.cos(rad) * r;
      var py = cy + Math.sin(rad) * r;
      if (deg === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();

    ctx.strokeStyle = rosetteInner;
    ctx.beginPath();
    for (var deg2 = 0; deg2 <= 360; deg2 += 1.5) {
      var rad2 = (deg2 * Math.PI) / 180;
      var r2 = maxR * (0.52 + 0.2 * Math.sin(petals * rad2));
      var px2 = cx + Math.cos(rad2) * r2;
      var py2 = cy + Math.sin(rad2) * r2;
      if (deg2 === 0) ctx.moveTo(px2, py2);
      else ctx.lineTo(px2, py2);
    }
    ctx.closePath();
    ctx.stroke();

    // Fine concentric security rings
    ctx.beginPath();
    ctx.arc(cx, cy, maxR * 0.98, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, maxR * 0.34, 0, Math.PI * 2);
    ctx.stroke();

    // Subtle central watermark typography
    ctx.font = '700 ' + Math.max(16, Math.round(maxR * 0.19)) + 'px "Hiragino Mincho ProN", Georgia, serif';
    ctx.fillStyle = rosetteStroke;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SGL', cx, cy - maxR * 0.08);
    ctx.font = '600 ' + Math.max(8, Math.round(maxR * 0.072)) + 'px ui-monospace, Menlo, monospace';
    ctx.fillText('SENNINDORI GEM LABORATORY', cx, cy + maxR * 0.12);
    ctx.restore();
  }

  function drawHologramUserId(ctx, x, y, w, h, userId, theme, isWide) {
    var monoFont = 'ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace';
    var r = 6;
    var isDark = theme && (theme.id === 'gem_midnight' || theme.id === 'gem_royal');

    ctx.save();
    // 1. Prismatic metallic holographic base foil
    traceRoundedRect(ctx, x, y, w, h, r);
    var holoGrad = ctx.createLinearGradient(x, y, x + w, y + h);
    holoGrad.addColorStop(0.00, '#93E5F8');
    holoGrad.addColorStop(0.18, '#C8B6FF');
    holoGrad.addColorStop(0.36, '#FBC2EB');
    holoGrad.addColorStop(0.54, '#FEF08A');
    holoGrad.addColorStop(0.72, '#86EFAC');
    holoGrad.addColorStop(0.88, '#7DD3FC');
    holoGrad.addColorStop(1.00, '#DDD6FE');
    ctx.fillStyle = holoGrad;
    ctx.fill();

    // 2. Clip inside badge for diffraction micro-lines & angled spectral glares
    ctx.save();
    traceRoundedRect(ctx, x, y, w, h, r);
    ctx.clip();

    // Fine 45-degree diffraction grating lines
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = 0.8;
    for (var gx = x - h; gx < x + w + h; gx += 4.5) {
      ctx.beginPath();
      ctx.moveTo(gx, y + h);
      ctx.lineTo(gx + h, y);
      ctx.stroke();
    }

    // Two sharp holographic light-refraction shimmer bands
    var band1 = ctx.createLinearGradient(x + w * 0.18, y, x + w * 0.42, y + h);
    band1.addColorStop(0, 'rgba(255, 255, 255, 0)');
    band1.addColorStop(0.5, 'rgba(255, 255, 255, 0.58)');
    band1.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = band1;
    ctx.fillRect(x, y, w, h);

    var band2 = ctx.createLinearGradient(x + w * 0.66, y, x + w * 0.84, y + h);
    band2.addColorStop(0, 'rgba(255, 255, 255, 0)');
    band2.addColorStop(0.5, 'rgba(255, 255, 255, 0.45)');
    band2.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = band2;
    ctx.fillRect(x, y, w, h);

    // Subtle security prism emblem on left
    var ex = x + 15;
    var ey = y + h / 2;
    var er = isWide ? 6.5 : 7.5;
    ctx.beginPath();
    ctx.moveTo(ex, ey - er);
    ctx.lineTo(ex + er * 0.82, ey);
    ctx.lineTo(ex, ey + er);
    ctx.lineTo(ex - er * 0.82, ey);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(30, 41, 59, 0.62)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Inner iridescent bevel highlight
    traceRoundedRect(ctx, x + 1.5, y + 1.5, w - 3, h - 3, r - 1);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 0.9;
    ctx.stroke();
    ctx.restore();

    // 3. Crisp metallic outer security border
    traceRoundedRect(ctx, x, y, w, h, r);
    ctx.strokeStyle = isDark ? 'rgba(248, 250, 252, 0.55)' : 'rgba(100, 116, 139, 0.52)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // 4. High-contrast embossed User ID text only (no label)
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    var textCenterX = x + 24 + (w - 28) / 2;
    ctx.font = '800 ' + (isWide ? 12.5 : 14) + 'px ' + monoFont;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.74)';
    ctx.fillText(userId, textCenterX + 0.6, y + h / 2 + 1.1);
    ctx.fillStyle = '#0F172A';
    ctx.fillText(userId, textCenterX, y + h / 2 + 0.5);
    ctx.restore();
  }

  function drawGoldFoilStamp(ctx, cx, cy, radius, isDarkSurface) {
    var sansFont = '-apple-system, BlinkMacSystemFont, "Hiragino Sans", "Yu Gothic", sans-serif';
    var teeth = 28;
    var outerR = radius;
    var innerToothR = radius * 0.91;
    var ringCutR = radius * 0.79;

    function createFoilGradient() {
      var g = ctx.createLinearGradient(cx - outerR, cy - outerR * 0.85, cx + outerR, cy + outerR * 0.85);
      if (isDarkSurface) {
        g.addColorStop(0.00, '#FFF8CC');
        g.addColorStop(0.18, '#EBC55E');
        g.addColorStop(0.36, '#A67818');
        g.addColorStop(0.50, '#FFF4B8');
        g.addColorStop(0.68, '#8D610E');
        g.addColorStop(0.85, '#E4B94B');
        g.addColorStop(1.00, '#FFF5BC');
      } else {
        g.addColorStop(0.00, '#F6DF89');
        g.addColorStop(0.18, '#C8992E');
        g.addColorStop(0.35, '#865D0E');
        g.addColorStop(0.49, '#FCE99B');
        g.addColorStop(0.66, '#7C530A');
        g.addColorStop(0.84, '#CFA034');
        g.addColorStop(1.00, '#F5DC82');
      }
      return g;
    }

    function traceSerratedRingPath() {
      ctx.beginPath();
      for (var i = 0; i < teeth * 2; i++) {
        var r = i % 2 === 0 ? outerR : innerToothR;
        var a = (i * Math.PI) / teeth - Math.PI / 2;
        var px = cx + Math.cos(a) * r;
        var py = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      // Cut out interior circle (evenodd) so paper grain & guilloche show through
      ctx.moveTo(cx + ringCutR, cy);
      ctx.arc(cx, cy, ringCutR, 0, Math.PI * 2, true);
      ctx.closePath();
    }

    var foilGrad = createFoilGradient();
    var debossShadow = isDarkSurface ? 'rgba(0, 0, 0, 0.55)' : 'rgba(92, 62, 10, 0.28)';
    var foilEdge = isDarkSurface ? 'rgba(120, 82, 12, 0.65)' : 'rgba(110, 74, 10, 0.55)';
    var highlightBevel = isDarkSurface ? 'rgba(255, 252, 224, 0.55)' : 'rgba(255, 250, 215, 0.72)';

    ctx.save();

    // 1. Subtle recessed foil impression (flush into paper, NOT a floating sticker shadow)
    ctx.save();
    ctx.translate(0.5, 0.7);
    traceSerratedRingPath();
    ctx.fillStyle = debossShadow;
    ctx.fill('evenodd');
    ctx.restore();

    // 2. Outer serrated hot-stamped gold foil wreath (hollow interior = transparent!)
    traceSerratedRingPath();
    ctx.fillStyle = foilGrad;
    ctx.fill('evenodd');

    // Specular metallic sheen clipped strictly to the outer gold foil ring
    ctx.save();
    traceSerratedRingPath();
    ctx.clip('evenodd');
    var glare = ctx.createLinearGradient(cx - outerR * 0.9, cy - outerR * 0.35, cx + outerR * 0.55, cy + outerR * 0.8);
    glare.addColorStop(0.0, 'rgba(255, 255, 255, 0)');
    glare.addColorStop(0.42, 'rgba(255, 255, 255, 0)');
    glare.addColorStop(0.50, 'rgba(255, 255, 255, 0.52)');
    glare.addColorStop(0.58, 'rgba(255, 255, 255, 0)');
    glare.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = glare;
    ctx.fillRect(cx - outerR, cy - outerR, outerR * 2, outerR * 2);
    ctx.restore();

    // Crisp hairline foil edge on outer & inner ring borders
    ctx.beginPath();
    for (var t = 0; t < teeth * 2; t++) {
      var tr = t % 2 === 0 ? outerR : innerToothR;
      var ta = (t * Math.PI) / teeth - Math.PI / 2;
      var tx = cx + Math.cos(ta) * tr;
      var ty = cy + Math.sin(ta) * tr;
      if (t === 0) ctx.moveTo(tx, ty);
      else ctx.lineTo(tx, ty);
    }
    ctx.closePath();
    ctx.strokeStyle = foilEdge;
    ctx.lineWidth = 0.75;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, ringCutR, 0, Math.PI * 2);
    ctx.strokeStyle = foilEdge;
    ctx.lineWidth = 0.85;
    ctx.stroke();

    // 3. Very faint translucent golden luster veil inside (12% opacity so paper stays clearly visible)
    var innerVeil = ctx.createRadialGradient(cx - outerR * 0.2, cy - outerR * 0.2, outerR * 0.06, cx, cy, ringCutR);
    innerVeil.addColorStop(0, isDarkSurface ? 'rgba(255, 240, 175, 0.08)' : 'rgba(232, 195, 96, 0.10)');
    innerVeil.addColorStop(0.72, isDarkSurface ? 'rgba(218, 170, 56, 0.04)' : 'rgba(212, 168, 58, 0.05)');
    innerVeil.addColorStop(1, isDarkSurface ? 'rgba(250, 215, 110, 0.14)' : 'rgba(184, 134, 24, 0.14)');
    ctx.beginPath();
    ctx.arc(cx, cy, ringCutR, 0, Math.PI * 2);
    ctx.fillStyle = innerVeil;
    ctx.fill();

    // 4. Open concentric hot-stamped gold foil inner rings (paper visible between rings)
    ctx.beginPath();
    ctx.arc(cx, cy, outerR * 0.72, 0, Math.PI * 2);
    ctx.strokeStyle = foilGrad;
    ctx.lineWidth = 1.25;
    ctx.stroke();

    ctx.beginPath();
    ctx.setLineDash([2.0, 2.4]);
    ctx.arc(cx, cy, outerR * 0.64, 0, Math.PI * 2);
    ctx.strokeStyle = foilGrad;
    ctx.lineWidth = 0.95;
    ctx.stroke();
    ctx.setLineDash([]);

    // 5. Open-cut faceted diamond crest stamped in gold foil (transparent center)
    var dSize = outerR * 0.135;
    var dy = cy - outerR * 0.40;
    ctx.beginPath();
    ctx.moveTo(cx, dy - dSize);
    ctx.lineTo(cx + dSize * 0.85, dy);
    ctx.lineTo(cx, dy + dSize);
    ctx.lineTo(cx - dSize * 0.85, dy);
    ctx.closePath();
    ctx.strokeStyle = foilGrad;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Tiny foil star glint at diamond center
    ctx.beginPath();
    ctx.arc(cx, dy, Math.max(1.2, outerR * 0.03), 0, Math.PI * 2);
    ctx.fillStyle = foilGrad;
    ctx.fill();

    // 6. Hot-stamped gold foil typography directly on paper (with crisp micro-deboss relief)
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    var mainSize = Math.max(8, Math.round(outerR * 0.245));
    var subSize = Math.max(6.5, Math.round(outerR * 0.17));
    var microSize = Math.max(5.5, Math.round(outerR * 0.125));

    function drawFoilText(label, yPos, fontSpec) {
      ctx.font = fontSpec;
      ctx.fillStyle = debossShadow;
      ctx.fillText(label, cx + 0.55, yPos + 0.7);
      ctx.fillStyle = highlightBevel;
      ctx.fillText(label, cx - 0.3, yPos - 0.35);
      ctx.fillStyle = foilGrad;
      ctx.fillText(label, cx, yPos);
    }

    drawFoilText('SGL', cy - outerR * 0.05, '800 ' + Math.round(mainSize * 1.35) + 'px ' + sansFont);
    drawFoilText('CERTIFIED', cy + outerR * 0.22, '800 ' + subSize + 'px ' + sansFont);
    drawFoilText('★ AUTHENTIC ★', cy + outerR * 0.44, '700 ' + microSize + 'px ' + sansFont);

    ctx.restore();
  }

  function drawGemReportBackground(ctx, layout, nowDate, serialNum, theme, userId) {
    var w = layout.width;
    var h = layout.height;
    var pad = layout.outerPad;
    var cp = (theme && theme.cert) || {};
    var gold = cp.gold || '#9E7D3E';
    var goldSoft = cp.goldSoft || '#C9AE74';
    var goldPale = cp.goldPale || '#E2D2AC';
    var ink = cp.ink || '#241E17';
    var subInk = cp.subInk || '#574B3A';
    var zeroInk = cp.zeroInk || '#9A8B74';
    var serifFont = '"Hiragino Mincho ProN", "Yu Mincho", Georgia, "Times New Roman", serif';
    var sansFont = '-apple-system, BlinkMacSystemFont, "Hiragino Sans", "Hiragino Kaku Gothic ProN", "Yu Gothic", sans-serif';

    // 1. Certificate background gradient
    var bgGrad = ctx.createRadialGradient(w * 0.5, h * 0.42, 60, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
    bgGrad.addColorStop(0, cp.bgIn || '#FFFDF7');
    bgGrad.addColorStop(1, cp.bgOut || '#F2E7CE');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // 1b. Anti-counterfeit micro-guilloche wave mesh & microprint security lines
    drawAntiCounterfeitPattern(ctx, layout, theme);

    // 2. Ornate Guilloché-inspired double frame
    ctx.strokeStyle = goldSoft;
    ctx.lineWidth = 3;
    ctx.strokeRect(pad - 14, pad - 14, w - (pad - 14) * 2, h - (pad - 14) * 2);

    ctx.strokeStyle = goldPale;
    ctx.lineWidth = 1.2;
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(pad - 7, pad - 7, w - (pad - 7) * 2, h - (pad - 7) * 2);
    ctx.setLineDash([]);

    ctx.strokeStyle = gold;
    ctx.lineWidth = 1.6;
    ctx.strokeRect(pad, pad, w - pad * 2, h - pad * 2);

    // Corner filigree rings
    var corners = [
      [pad + 10, pad + 10],
      [w - pad - 10, pad + 10],
      [pad + 10, h - pad - 10],
      [w - pad - 10, h - pad - 10]
    ];
    ctx.strokeStyle = goldSoft;
    ctx.lineWidth = 1.3;
    for (var ci = 0; ci < corners.length; ci++) {
      ctx.beginPath();
      ctx.arc(corners[ci][0], corners[ci][1], 8, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 3. Header Crest & Title
    var innerL = pad + 34;
    var innerR = w - pad - 34;
    var innerW = innerR - innerL;
    var curY = pad + (layout.isWide ? 18 : 26);

    if (!layout.isWide) {
      // Golden diamond emblem + laurel arcs
      var cx = w / 2;
      var cy = curY + (layout.isSquare ? 26 : 36);
      var rCrest = layout.isSquare ? 22 : 28;
      ctx.save();
      ctx.strokeStyle = gold;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, rCrest, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, rCrest - 5, 0, Math.PI * 2);
      ctx.strokeStyle = goldSoft;
      ctx.lineWidth = 1;
      ctx.stroke();
      // Faceted diamond icon inside crest
      ctx.beginPath();
      ctx.moveTo(cx, cy - rCrest * 0.56);
      ctx.lineTo(cx + rCrest * 0.52, cy);
      ctx.lineTo(cx, cy + rCrest * 0.56);
      ctx.lineTo(cx - rCrest * 0.52, cy);
      ctx.closePath();
      ctx.fillStyle = cp.diamondFill || '#E8D29B';
      ctx.fill();
      ctx.strokeStyle = gold;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      // Side laurel flourishes
      ctx.strokeStyle = goldSoft;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(cx - rCrest - 8, cy + 2, 18, -Math.PI * 0.4, Math.PI * 0.45);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx + rCrest + 8, cy + 2, 18, Math.PI * 0.55, Math.PI * 1.4);
      ctx.stroke();
      ctx.restore();

      curY = cy + rCrest + (layout.isSquare ? 18 : 26);
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = gold;
    ctx.font = '700 ' + (layout.isWide ? 24 : (layout.isSquare ? 30 : 34)) + 'px ' + serifFont;
    ctx.fillText('ZABUN IDENTIFICATION REPORT', w / 2, curY);

    curY += layout.isWide ? 26 : 34;
    ctx.fillStyle = ink;
    ctx.font = '700 ' + (layout.isWide ? 16 : 21) + 'px ' + sansFont;
    ctx.fillText('座文鑑別書', w / 2, curY);

    // 4. Metadata Strip (Report No, Date, Classification, Decorative Barcode)
    var d = nowDate || new Date();
    function p2(n) { return n < 10 ? '0' + n : String(n); }
    var dateCode = d.getFullYear() + '-' + p2(d.getMonth() + 1) + p2(d.getDate()) + '-' + p2(serialNum || 14);
    var reportNo = 'RW-' + dateCode;
    var dateStr = d.getFullYear() + '.' + p2(d.getMonth() + 1) + '.' + p2(d.getDate());

    var metaTop = curY + (layout.isWide ? 16 : 24);
    var metaH = layout.isWide ? 42 : 56;
    ctx.strokeStyle = goldSoft;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(innerL, metaTop); ctx.lineTo(innerR, metaTop);
    ctx.moveTo(innerL, metaTop + metaH); ctx.lineTo(innerR, metaTop + metaH);
    ctx.stroke();

    ctx.textAlign = 'left';
    var col1 = innerL + 6;
    var col2 = innerL + innerW * 0.28;
    var col3 = innerL + innerW * 0.48;
    ctx.font = '700 12px ' + sansFont;
    ctx.fillStyle = gold;
    ctx.fillText('REPORT NO:', col1, metaTop + 15);
    ctx.fillText('DATE:', col2, metaTop + 15);
    ctx.fillText('CLASSIFICATION:', col3, metaTop + 15);

    ctx.font = '700 ' + (layout.isWide ? 16 : 18) + 'px ' + sansFont;
    ctx.fillStyle = ink;
    ctx.fillText(reportNo, col1, metaTop + metaH - 17);
    ctx.fillText(dateStr, col2, metaTop + metaH - 17);
    ctx.fillText('ZABUN (SETTING TEXT)', col3, metaTop + metaH - 17);

    // Crisp vector barcode on right
    var bcW = layout.isWide ? 120 : 150;
    var bcX = innerR - bcW - 4;
    var bcY = metaTop + 8;
    var bcH = metaH - 22;
    ctx.fillStyle = ink;
    var seedVal = (serialNum || 14) * 73 + d.getDate() * 19;
    var bx = bcX;
    for (var bi = 0; bx < bcX + bcW - 3; bi++) {
      var barW = ((seedVal + bi * 13) % 3) + 1.5;
      var gapW = ((seedVal + bi * 7) % 3) + 1.5;
      ctx.fillRect(bx, bcY, barW, bcH);
      bx += barW + gapW;
    }
    ctx.font = '600 11px ' + sansFont;
    ctx.textAlign = 'center';
    ctx.fillStyle = subInk;
    ctx.fillText(reportNo, bcX + bcW / 2, metaTop + metaH - 6);
    ctx.textAlign = 'left';

    // 5. SETTING ANALYSIS Frame + Hologram Security User ID Badge
    var boxTop = pad + layout.gemHeaderH;
    var boxBottom = h - pad - layout.gemFooterH;
    var boxH = Math.max(120, boxBottom - boxTop);

    ctx.font = '700 14px ' + sansFont;
    ctx.fillStyle = gold;
    ctx.fillText('SETTING ANALYSIS / 座文構成', innerL, boxTop - 15);

    var certUserId = formatUserId(userId);
    var holoW = layout.isWide ? 174 : 196;
    var holoH = layout.isWide ? 24 : 28;
    drawHologramUserId(ctx, innerR - holoW, boxTop - holoH - 5, holoW, holoH, certUserId, theme, layout.isWide);

    traceRoundedRect(ctx, innerL, boxTop, innerW, boxH, 10);
    ctx.fillStyle = cp.frameBg || '#FFFDF9';
    ctx.fill();
    ctx.strokeStyle = goldSoft;
    ctx.lineWidth = 2;
    ctx.stroke();

    traceRoundedRect(ctx, innerL + 6, boxTop + 6, innerW - 12, boxH - 12, 6);
    ctx.strokeStyle = goldPale;
    ctx.lineWidth = 1;
    ctx.stroke();

    // Anti-counterfeit central guilloche rosette watermark inside analysis frame
    drawCertificateWatermarkRosette(ctx, innerL, boxTop, innerW, boxH, theme);

    // 6. Bottom 2-Column Specification & Phenomenon Panel
    var footTop = boxBottom + (layout.isWide ? 14 : 22);
    var splitX = innerL + innerW * 0.48;
    var footBoxBottom = h - pad - 36;

    // Vertical divider
    ctx.strokeStyle = goldPale;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(splitX, footTop);
    ctx.lineTo(splitX, footBoxBottom);
    ctx.stroke();

    // Left: SETTING SPECIFICATION / 構成ジェム内訳
    ctx.font = '700 14px ' + sansFont;
    ctx.fillStyle = gold;
    ctx.fillText('SETTING SPECIFICATION / 構成ジェム内訳', innerL, footTop + 8);

    var specRowH = layout.isWide ? 20 : (layout.isSquare ? 24 : 28);
    var specY = footTop + (layout.isWide ? 30 : (layout.isSquare ? 34 : 38));
    for (var gi = 0; gi < GEM_ORDER.length; gi++) {
      var gk = GEM_ORDER[gi];
      var gs = GEM_SPECS[gk];
      var cnt = layout.gemCounts[gk] || 0;
      // Tiny diamond dot indicator
      ctx.fillStyle = gs.table;
      ctx.beginPath();
      ctx.moveTo(innerL + 6, specY - 5);
      ctx.lineTo(innerL + 11, specY);
      ctx.lineTo(innerL + 6, specY + 5);
      ctx.lineTo(innerL + 1, specY);
      ctx.closePath();
      ctx.fill();

      ctx.font = '600 ' + (layout.isWide ? 14 : 16) + 'px ' + sansFont;
      ctx.fillStyle = ink;
      ctx.textAlign = 'left';
      ctx.fillText(gs.roleLabel + '（' + gs.colorNote + '）', innerL + 18, specY);

      ctx.textAlign = 'right';
      ctx.fillStyle = cnt > 0 ? ink : zeroInk;
      ctx.fillText(cnt + (cnt === 1 ? ' item' : ' items'), splitX - 18, specY);
      specY += specRowH;
    }

    ctx.textAlign = 'left';
    ctx.font = '700 ' + (layout.isWide ? 13 : 15) + 'px ' + sansFont;
    ctx.fillStyle = gold;
    ctx.fillText('TOTAL: ' + layout.totalGems + ' GEMS SET / ' + layout.charCount + ' CHARACTERS', innerL, Math.min(footBoxBottom - 6, specY + 6));

    // Right: PHENOMENON & COMMENTS / 摘要・検査結果
    var rightL = splitX + 18;
    var rightW = innerR - rightL;
    ctx.font = '700 14px ' + sansFont;
    ctx.fillStyle = gold;
    ctx.fillText('PHENOMENON & COMMENTS / 摘要・検査結果', rightL, footTop + 8);

    var pBoxY = footTop + 22;
    var pBoxH = Math.max(66, footBoxBottom - pBoxY - 4);
    var phenList = Array.isArray(layout.phenomena) && layout.phenomena.length > 0
      ? layout.phenomena
      : (layout.phenomenon ? [layout.phenomenon] : []);
    var phen = phenList.length > 0 ? phenList[0] : null;
    traceRoundedRect(ctx, rightL, pBoxY, rightW, pBoxH, 8);
    ctx.fillStyle = phen ? (cp.phenBgHit || '#FFF8E1') : (cp.phenBg || '#FAF5E8');
    ctx.fill();
    ctx.strokeStyle = phen ? (cp.phenBorderHit || '#C9972E') : goldPale;
    ctx.lineWidth = phenList.length >= 2 ? 2.5 : (phen ? 2 : 1.4);
    ctx.stroke();

    ctx.textAlign = 'left';
    if (phenList.length >= 2) {
      ctx.font = '800 ' + (layout.isWide ? 13 : 15) + 'px ' + sansFont;
      ctx.fillStyle = cp.phenHeadHit || '#9A6700';
      ctx.fillText('★★ MULTI PHENOMENON (×' + phenList.length + ')', rightL + 12, pBoxY + 20);
      ctx.font = '700 ' + (layout.isWide ? 13 : 15) + 'px ' + sansFont;
      ctx.fillStyle = ink;
      ctx.fillText('複合光学特性：計 ' + phenList.length + ' 件のジェムに同時発現を認む', rightL + 12, pBoxY + (layout.isWide ? 38 : 44));
      var multiSummary = phenList.map(function (h) {
        var st = h.targetRaw.length > 14 ? h.targetRaw.slice(0, 13) + '…' : h.targetRaw;
        return '[' + st + '] ' + h.jaName;
      }).join(' ／ ') + ' — 複合光学特性を呈する座文と認む。';
      var mcLines = wrapTextLines(multiSummary, rightW - 24, function (s) {
        ctx.font = '500 ' + (layout.isWide ? 12 : 14) + 'px ' + sansFont;
        return ctx.measureText(s).width;
      }, 14);
      ctx.font = '500 ' + (layout.isWide ? 12 : 14) + 'px ' + sansFont;
      ctx.fillStyle = cp.phenBody || '#4A3F31';
      for (var mcl = 0; mcl < mcLines.length && mcl < (layout.isWide ? 2 : 3); mcl++) {
        ctx.fillText(mcLines[mcl], rightL + 12, pBoxY + (layout.isWide ? 56 : 70) + mcl * (layout.isWide ? 16 : 20));
      }
    } else if (phen) {
      ctx.font = '800 ' + (layout.isWide ? 13 : 15) + 'px ' + sansFont;
      ctx.fillStyle = cp.phenHeadHit || '#9A6700';
      ctx.fillText('★ PHENOMENON: ' + phen.code, rightL + 12, pBoxY + 20);
      ctx.font = '700 ' + (layout.isWide ? 13 : 15) + 'px ' + sansFont;
      ctx.fillStyle = ink;
      ctx.fillText('光学特性：' + phen.jaName + 'を認む', rightL + 12, pBoxY + (layout.isWide ? 38 : 44));
      var cLines = wrapTextLines('摘要：' + phen.comment, rightW - 24, function (s) {
        ctx.font = '500 ' + (layout.isWide ? 12 : 14) + 'px ' + sansFont;
        return ctx.measureText(s).width;
      }, 14);
      ctx.font = '500 ' + (layout.isWide ? 12 : 14) + 'px ' + sansFont;
      ctx.fillStyle = cp.phenBody || '#4A3F31';
      for (var cl = 0; cl < cLines.length && cl < (layout.isWide ? 2 : 3); cl++) {
        ctx.fillText(cLines[cl], rightL + 12, pBoxY + (layout.isWide ? 56 : 70) + cl * (layout.isWide ? 16 : 20));
      }
    } else {
      ctx.font = '700 ' + (layout.isWide ? 13 : 15) + 'px ' + sansFont;
      ctx.fillStyle = cp.subInk || '#6E5B3B';
      ctx.fillText('PHENOMENON: NONE DETECTED', rightL + 12, pBoxY + 22);
      ctx.font = '500 ' + (layout.isWide ? 12 : 14) + 'px ' + sansFont;
      ctx.fillStyle = cp.phenBody || '#5E5140';
      ctx.fillText('光学特性：特異的光学効果の兆候を認めず。', rightL + 12, pBoxY + (layout.isWide ? 42 : 48));
      if (!layout.isWide) {
        ctx.fillText('均質な透過構造を呈し、通常の座文組織と認む。', rightL + 12, pBoxY + 74);
      }
    }

    // 7. Bottom Footer & Embossed Gold Foil Stamp (bottom-right)
    ctx.textAlign = 'center';
    ctx.font = '700 13px ' + sansFont;
    ctx.fillStyle = gold;
    ctx.fillText(
      (layout.truncated ? '...（以下省略）  •  ' : '') + 'Sennindori Gem Laboratory(SGL) • #RE:WRITE',
      w / 2 - (layout.isWide ? 36 : 48),
      h - pad - 18
    );

    var isDarkCert = Boolean(theme && (theme.id === 'gem_midnight' || theme.id === 'gem_royal'));
    var sealR = layout.isWide ? 39 : 54;
    var sealCx = innerR - sealR + 4;
    var sealCy = h - pad - sealR - 4;
    drawGoldFoilStamp(ctx, sealCx, sealCy, sealR, isDarkCert);
    ctx.textAlign = 'left';

    return {
      textStartX: innerL + 26,
      textStartY: boxTop + layout.gemBoxPadY,
      userId: certUserId
    };
  }

  function renderToCanvas(canvas, text, options) {
    if (!canvas || typeof canvas.getContext !== 'function') {
      return { ok: false, error: 'Canvasが利用できません' };
    }
    var opts = options || {};
    var theme = getTheme(opts.themeId);
    var ctx = canvas.getContext('2d');
    if (!ctx) {
      return { ok: false, error: '2Dコンテキストを取得できません' };
    }

    var fontFamily = '-apple-system, BlinkMacSystemFont, "Hiragino Sans", "Hiragino Kaku Gothic ProN", "Yu Gothic", "Noto Sans JP", sans-serif';
    var preset = getSizePreset(opts.sizeId || 'sns_4_5');
    var isGem = Boolean(theme.isGemReport);
    var isWide = preset.id === 'wide_16_9';
    var fontSize = opts.fontSize || (isGem ? (isWide ? 24 : 27) : FONT_SIZE);
    var pillFontSize = opts.pillFontSize || (isGem ? (isWide ? 21 : 23) : PILL_FONT_SIZE);
    var isTerm = Boolean(theme.isTerminal);
    var monoFont = 'ui-monospace, "SFMono-Regular", Menlo, Consolas, "Hiragino Sans", monospace';
    var bodyFont = '500 ' + fontSize + 'px ' + (isTerm ? monoFont : fontFamily);
    var pillFont = '700 ' + pillFontSize + 'px ' + (isTerm ? monoFont : fontFamily);

    var layout = computeLayout(
      text,
      opts,
      function (s) {
        ctx.font = bodyFont;
        return ctx.measureText(s).width;
      },
      function (s) {
        ctx.font = pillFont;
        return ctx.measureText(s).width;
      }
    );

    canvas.width = layout.width;
    canvas.height = layout.height;

    var textStartX;
    var textStartY;
    var pillH = isGem ? (isWide ? 32 : 36) : PILL_HEIGHT;
    var pillTopOffset = Math.floor((layout.lineHeight - pillH) / 2);

    var resolvedUserId = '';
    if (isGem) {
      var serial = (opts.phenomenonRoll && opts.phenomenonRoll.serial) || 14;
      var origin = drawGemReportBackground(ctx, layout, opts.nowDate || new Date(), serial, theme, opts.userId);
      textStartX = origin.textStartX;
      textStartY = origin.textStartY;
      resolvedUserId = origin.userId || '';
    } else {
      if (theme.id === 'dark' || isTerm) {
        // Obsidian / Terminal Liquid Glass canvas with ambient refraction orbs
        ctx.fillStyle = isTerm ? '#020804' : '#050812';
        ctx.fillRect(0, 0, layout.width, layout.height);
        var orbs = isTerm
          ? [
              [layout.width * 0.18, layout.height * 0.14, layout.width * 0.44, 'rgba(34, 197, 94, 0.18)'],
              [layout.width * 0.84, layout.height * 0.78, layout.width * 0.46, 'rgba(16, 185, 129, 0.14)']
            ]
          : [
              [layout.width * 0.16, layout.height * 0.12, layout.width * 0.42, 'rgba(56, 189, 248, 0.24)'],
              [layout.width * 0.86, layout.height * 0.28, layout.width * 0.44, 'rgba(139, 92, 246, 0.22)'],
              [layout.width * 0.52, layout.height * 0.88, layout.width * 0.46, 'rgba(16, 185, 129, 0.16)']
            ];
        for (var oi = 0; oi < orbs.length; oi++) {
          var og = ctx.createRadialGradient(orbs[oi][0], orbs[oi][1], 10, orbs[oi][0], orbs[oi][1], orbs[oi][2]);
          og.addColorStop(0, orbs[oi][3]);
          og.addColorStop(1, isTerm ? 'rgba(2, 8, 4, 0)' : 'rgba(5, 8, 18, 0)');
          ctx.fillStyle = og;
          ctx.fillRect(0, 0, layout.width, layout.height);
        }
      } else if (theme.outerGradient && theme.outerGradient.length >= 2) {
        var grad = ctx.createLinearGradient(0, 0, layout.width, layout.height);
        for (var g = 0; g < theme.outerGradient.length; g++) {
          grad.addColorStop(g / (theme.outerGradient.length - 1), theme.outerGradient[g]);
        }
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, layout.width, layout.height);
      } else {
        ctx.fillStyle = theme.outerBg;
        ctx.fillRect(0, 0, layout.width, layout.height);
      }

      ctx.save();
      ctx.shadowColor = theme.shadowColor;
      ctx.shadowBlur = 32;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 12;
      traceRoundedRect(ctx, layout.cardX, layout.cardY, layout.cardWidth, layout.cardHeight, 28);
      if (isTerm) {
        var termCardGrad = ctx.createLinearGradient(layout.cardX, layout.cardY, layout.cardX, layout.cardY + layout.cardHeight);
        termCardGrad.addColorStop(0, 'rgba(7, 20, 12, 0.94)');
        termCardGrad.addColorStop(1, 'rgba(3, 9, 5, 0.96)');
        ctx.fillStyle = termCardGrad;
      } else if (theme.id === 'dark') {
        var darkCardGrad = ctx.createLinearGradient(layout.cardX, layout.cardY, layout.cardX, layout.cardY + layout.cardHeight);
        darkCardGrad.addColorStop(0, 'rgba(30, 41, 66, 0.72)');
        darkCardGrad.addColorStop(0.5, 'rgba(13, 20, 38, 0.82)');
        darkCardGrad.addColorStop(1, 'rgba(8, 13, 26, 0.88)');
        ctx.fillStyle = darkCardGrad;
      } else {
        ctx.fillStyle = theme.cardBg;
      }
      ctx.fill();
      ctx.restore();

      traceRoundedRect(ctx, layout.cardX, layout.cardY, layout.cardWidth, layout.cardHeight, 28);
      ctx.lineWidth = (theme.id === 'dark' || isTerm) ? 1.8 : 2;
      ctx.strokeStyle = theme.id === 'dark' ? 'rgba(255, 255, 255, 0.22)' : theme.cardBorder;
      ctx.stroke();

      ctx.save();
      traceRoundedRect(ctx, layout.cardX, layout.cardY, layout.cardWidth, layout.cardHeight, 28);
      ctx.clip();
      if (isTerm) {
        // Sleek terminal window header bar inside card top padding
        ctx.fillStyle = 'rgba(34, 197, 94, 0.08)';
        ctx.fillRect(layout.cardX, layout.cardY, layout.cardWidth, 42);
        ctx.strokeStyle = 'rgba(34, 197, 94, 0.24)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(layout.cardX, layout.cardY + 42);
        ctx.lineTo(layout.cardX + layout.cardWidth, layout.cardY + 42);
        ctx.stroke();
        var dotColors = ['rgba(239,68,68,0.82)', 'rgba(234,179,8,0.82)', 'rgba(34,197,94,0.88)'];
        for (var di = 0; di < 3; di++) {
          ctx.fillStyle = dotColors[di];
          ctx.beginPath();
          ctx.arc(layout.cardX + 34 + di * 22, layout.cardY + 21, 6, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.font = '600 15px ' + monoFont;
        ctx.fillStyle = 'rgba(74, 222, 128, 0.72)';
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'center';
        ctx.fillText('rewrite@terminal — zabun', layout.cardX + layout.cardWidth / 2, layout.cardY + 22);
      } else if (theme.id === 'dark') {
        var topGlare = ctx.createLinearGradient(layout.cardX, layout.cardY, layout.cardX, layout.cardY + 120);
        topGlare.addColorStop(0, 'rgba(255, 255, 255, 0.14)');
        topGlare.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = topGlare;
        ctx.fillRect(layout.cardX, layout.cardY, layout.cardWidth, 120);
      } else {
        ctx.fillStyle = theme.accentTop;
        ctx.fillRect(layout.cardX, layout.cardY, layout.cardWidth, 8);
      }
      ctx.restore();

      textStartX = layout.cardX + layout.cardPadX;
      textStartY = layout.cardY + layout.cardPadTop + (isTerm ? 10 : 0);
    }

    // Body text & unified Liquid Glass gem pills across all themes (with rare optical phenomena on certificate themes)
    var isDarkGemSurface = theme.id === 'dark' || theme.id === 'gem_midnight' || theme.id === 'gem_royal' || isTerm;
    var maxPhenOutY = Math.max(7, Math.min(12, Math.round((layout.lineHeight - pillH) * 0.68)));
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';

    // Pass 1: Draw phenomenon outer bloom auras behind all body text so adjacent lines remain 100% crisp
    if (isGem && layout.phenomenonByPillId) {
      for (var pi = 0; pi < layout.richLines.length; pi++) {
        var pLineRuns = layout.richLines[pi];
        var pCurX = textStartX;
        var pLineTopY = textStartY + pi * layout.lineHeight;
        for (var prIdx = 0; prIdx < pLineRuns.length; prIdx++) {
          var pRun = pLineRuns[prIdx];
          if (pRun.type === 'pill') {
            var pPhen = layout.phenomenonByPillId[pRun.pillId];
            if (pPhen) {
              drawPhenomenonOuterAura(
                ctx,
                pCurX + PILL_MARGIN_X,
                pLineTopY + pillTopOffset,
                pRun.width - PILL_MARGIN_X * 2,
                pillH,
                pRun.style,
                pPhen,
                isDarkGemSurface,
                maxPhenOutY
              );
            }
          }
          pCurX += pRun.width;
        }
      }
    }

    // Pass 2: Draw body text & luminous gem pills (with unclipped signature optical effects clamped to maxPhenOutY)
    for (var i = 0; i < layout.richLines.length; i++) {
      var lineRuns = layout.richLines[i];
      var curX = textStartX;
      var lineTopY = textStartY + i * layout.lineHeight;
      var midY = lineTopY + Math.floor(layout.lineHeight / 2);

      for (var rIdx = 0; rIdx < lineRuns.length; rIdx++) {
        var run = lineRuns[rIdx];
        if (run.type === 'pill') {
          var boxX = curX + PILL_MARGIN_X;
          var boxY = lineTopY + pillTopOffset;
          var boxW = run.width - PILL_MARGIN_X * 2;
          var activePhen =
            isGem && layout.phenomenonByPillId && layout.phenomenonByPillId[run.pillId]
              ? layout.phenomenonByPillId[run.pillId]
              : null;

          drawLiquidGlassGemPill(ctx, boxX, boxY, boxW, pillH, run.style, run.text, pillFont, activePhen, isDarkGemSurface, maxPhenOutY);
          curX += run.width;
        } else {
          ctx.save();
          ctx.font = bodyFont;
          ctx.fillStyle = theme.textColor;
          if (isTerm) {
            ctx.shadowColor = 'rgba(34, 197, 94, 0.36)';
            ctx.shadowBlur = 6;
          }
          ctx.fillText(run.text, curX, midY);
          ctx.restore();
          curX += run.width;
        }
      }
    }

    if (!isGem && layout.showWatermark) {
      var footerTopY = layout.cardY + layout.cardHeight - layout.cardPadBottom - 16;
      ctx.beginPath();
      ctx.moveTo(textStartX, footerTopY);
      ctx.lineTo(layout.cardX + layout.cardWidth - layout.cardPadX, footerTopY);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = theme.dividerColor;
      ctx.stroke();

      ctx.font = '600 21px ' + fontFamily;
      ctx.fillStyle = theme.mutedColor;
      ctx.textBaseline = 'middle';
      if (layout.truncated) {
        ctx.textAlign = 'left';
        ctx.fillText('...（続きあり）', textStartX, footerTopY + 32);
      }
      ctx.font = '700 22px ' + fontFamily;
      ctx.textAlign = 'right';
      ctx.fillText('#RE:WRITE', layout.cardX + layout.cardWidth - layout.cardPadX, footerTopY + 32);
      ctx.textAlign = 'left';
    }

    var dataUrl = '';
    try {
      dataUrl = canvas.toDataURL('image/png');
    } catch (_err) {
      return { ok: false, error: 'PNG画像の生成に失敗しました' };
    }

    return {
      ok: true,
      dataUrl: dataUrl,
      sizeId: layout.sizeId,
      sizeLabel: layout.sizeLabel,
      width: layout.width,
      height: layout.height,
      lineCount: layout.lineCount,
      totalLines: layout.totalLines,
      hiddenLines: layout.hiddenLines,
      truncated: layout.truncated,
      gemCounts: layout.gemCounts,
      totalGems: layout.totalGems,
      phenomenon: layout.phenomenon,
      phenomena: layout.phenomena,
      userId: resolvedUserId
    };
  }

  function renderQrToCanvas(canvas, qrResult, options) {
    if (!canvas || typeof canvas.getContext !== 'function') {
      return { ok: false, error: 'Canvasが利用できません' };
    }
    if (!qrResult || !qrResult.ok || !Array.isArray(qrResult.modules)) {
      return { ok: false, error: (qrResult && qrResult.error) || 'QRコードデータが無効です' };
    }
    var opts = options || {};
    var theme = getTheme(opts.themeId);
    var ctx = canvas.getContext('2d');
    if (!ctx) {
      return { ok: false, error: '2Dコンテキストを取得できません' };
    }

    var size = 1080;
    var outerPad = 48;
    var cardX = outerPad;
    var cardY = outerPad;
    var cardW = size - outerPad * 2;
    var cardH = size - outerPad * 2;
    var headerH = 88;
    var footerH = 74;
    var fontFamily = '-apple-system, BlinkMacSystemFont, "Hiragino Sans", "Hiragino Kaku Gothic ProN", "Yu Gothic", "Noto Sans JP", sans-serif';

    canvas.width = size;
    canvas.height = size;

    if (theme.outerGradient && theme.outerGradient.length >= 2) {
      var grad = ctx.createLinearGradient(0, 0, size, size);
      for (var g = 0; g < theme.outerGradient.length; g++) {
        grad.addColorStop(g / (theme.outerGradient.length - 1), theme.outerGradient[g]);
      }
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = theme.outerBg;
    }
    ctx.fillRect(0, 0, size, size);

    ctx.save();
    ctx.shadowColor = theme.shadowColor;
    ctx.shadowBlur = 32;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 12;
    traceRoundedRect(ctx, cardX, cardY, cardW, cardH, 28);
    ctx.fillStyle = theme.cardBg;
    ctx.fill();
    ctx.restore();

    traceRoundedRect(ctx, cardX, cardY, cardW, cardH, 28);
    ctx.lineWidth = 2;
    ctx.strokeStyle = theme.cardBorder;
    ctx.stroke();

    ctx.save();
    traceRoundedRect(ctx, cardX, cardY, cardW, cardH, 28);
    ctx.clip();
    ctx.fillStyle = theme.accentTop;
    ctx.fillRect(cardX, cardY, cardW, 8);
    ctx.restore();

    var titleText = String(opts.title || '共有用 #座文 QR').trim().slice(0, 24);
    var charCount = Number(opts.charCount) || 0;
    var issueDate = opts.now instanceof Date ? opts.now : new Date();
    var pad2 = function (n) { return n < 10 ? '0' + n : String(n); };
    var issueDateText = '発行日 ' + issueDate.getFullYear() + '/' + pad2(issueDate.getMonth() + 1) + '/' + pad2(issueDate.getDate());

    ctx.font = '700 28px ' + fontFamily;
    ctx.fillStyle = theme.textColor;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(titleText, cardX + 44, cardY + 54);

    ctx.font = '600 21px ' + fontFamily;
    ctx.fillStyle = theme.mutedColor;
    ctx.textAlign = 'right';
    ctx.fillText(issueDateText, cardX + cardW - 44, cardY + 54);
    ctx.textAlign = 'left';

    var qrAreaTop = cardY + headerH;
    var qrAreaH = cardH - headerH - footerH;
    var qrBoxSize = Math.min(cardW - 88, qrAreaH - 16);
    var qrBoxX = Math.floor((size - qrBoxSize) / 2);
    var qrBoxY = Math.floor(qrAreaTop + (qrAreaH - qrBoxSize) / 2);

    traceRoundedRect(ctx, qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 18);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#e2e8f0';
    ctx.stroke();

    var modCount = qrResult.size;
    var quietModules = 4;
    var totalMods = modCount + quietModules * 2;
    var cellPx = Math.floor((qrBoxSize - 24) / totalMods);
    if (cellPx < 2) cellPx = 2;
    var drawSize = cellPx * modCount;
    var startX = Math.floor(qrBoxX + (qrBoxSize - drawSize) / 2);
    var startY = Math.floor(qrBoxY + (qrBoxSize - drawSize) / 2);

    ctx.fillStyle = '#000000';
    var modules = qrResult.modules;
    for (var row = 0; row < modCount; row++) {
      for (var col = 0; col < modCount; col++) {
        if (modules[row][col]) {
          ctx.fillRect(startX + col * cellPx, startY + row * cellPx, cellPx, cellPx);
        }
      }
    }

    var footerTopY = cardY + cardH - footerH;
    ctx.beginPath();
    ctx.moveTo(cardX + 44, footerTopY);
    ctx.lineTo(cardX + cardW - 44, footerTopY);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = theme.dividerColor;
    ctx.stroke();

    ctx.font = '600 21px ' + fontFamily;
    ctx.fillStyle = theme.mutedColor;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    var footerLeftText = charCount > 0
      ? 'カメラで読み取って座文を取得（' + charCount + '文字）'
      : 'カメラで読み取って座文を取得';
    ctx.fillText(footerLeftText, cardX + 44, footerTopY + 38);

    ctx.font = '700 22px ' + fontFamily;
    ctx.textAlign = 'right';
    ctx.fillText('#RE:WRITE', cardX + cardW - 44, footerTopY + 38);
    ctx.textAlign = 'left';

    var dataUrl = '';
    try {
      dataUrl = canvas.toDataURL('image/png');
    } catch (_err) {
      return { ok: false, error: 'QR画像の生成に失敗しました' };
    }

    return {
      ok: true,
      dataUrl: dataUrl,
      width: size,
      height: size,
      cellPx: cellPx,
      version: qrResult.version,
      moduleSize: modCount,
      eccLevel: qrResult.eccLevel
    };
  }

  root.SnsImage = {
    CANVAS_WIDTH: CANVAS_WIDTH,
    MIN_HEIGHT: MIN_HEIGHT,
    MAX_HEIGHT: MAX_HEIGHT,
    PHENOMENON_PROBABILITY: PHENOMENON_PROBABILITY,
    USER_ID_STORAGE_KEY: USER_ID_STORAGE_KEY,
    GEM_SPECS: GEM_SPECS,
    PHENOMENA: PHENOMENA,
    SIZE_PRESETS: SIZE_PRESETS,
    SIZE_PRESET_LIST: SIZE_PRESET_LIST,
    THEMES: THEMES,
    THEME_LIST: THEME_LIST,
    getSizePreset: getSizePreset,
    getTheme: getTheme,
    calcPerGemProbability: calcPerGemProbability,
    createPhenomenonRoll: createPhenomenonRoll,
    generateUserId: generateUserId,
    formatUserId: formatUserId,
    getOrCreateUserId: getOrCreateUserId,
    wrapTextLines: wrapTextLines,
    computeLayout: computeLayout,
    buildFilename: buildFilename,
    buildQrFilename: buildQrFilename,
    renderToCanvas: renderToCanvas,
    renderQrToCanvas: renderQrToCanvas
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
