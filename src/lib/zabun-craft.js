(function (root) {
  'use strict';

  var MAX_WORD_LEN = 32;
  var MAX_CHAIN_MATCHES = 50;
  var INVALID_TAG_CHAR_RE = /[\s#@＠\[\]+\-*\/×÷()（）=、。！？「」『』【】<>：；，．]/;
  var INVALID_TAG_CHAR_GLOBAL = /[\s#@＠\[\]+\-*\/×÷()（）=、。！？「」『』【】<>：；，．,.:]/g;

  function isTagCoreChar(ch) {
    return Boolean(ch) && !INVALID_TAG_CHAR_RE.test(ch);
  }

  function sanitizeTagName(rawWord) {
    return String(rawWord || '').replace(INVALID_TAG_CHAR_GLOBAL, '').slice(0, MAX_WORD_LEN);
  }

  function isPositionAlreadyTagged(text, pos) {
    if (pos <= 0) return false;
    var i = pos - 1;
    while (i >= 0 && isTagCoreChar(text[i])) {
      i -= 1;
    }
    if (i < 0) return false;
    var lead = text[i];
    if (lead !== '#' && lead !== '@' && lead !== '＠') return false;
    // If preceded by an even number of '#' (e.g. ##word), it is an escaped literal, not an active tag,
    // still avoid tagging inside an escaped ##word so we don't break SNS hashtags.
    return true;
  }

  function prepareSelectionTarget(text, rawStart, rawEnd) {
    var src = String(text || '');
    var a = Math.max(0, Math.min(src.length, Number(rawStart) || 0));
    var b = Math.max(0, Math.min(src.length, Number(rawEnd) || 0));
    var start = Math.min(a, b);
    var end = Math.max(a, b);
    if (start >= end) {
      return { ok: false, reason: 'empty' };
    }

    // Trim accidental leading/trailing horizontal spaces
    while (start < end && (src[start] === ' ' || src[start] === '\u3000')) start += 1;
    while (end > start && (src[end - 1] === ' ' || src[end - 1] === '\u3000')) end -= 1;
    if (start >= end) {
      return { ok: false, reason: 'empty' };
    }

    var word = src.slice(start, end);
    if (word.length > MAX_WORD_LEN) {
      return { ok: false, reason: 'too_long' };
    }
    if (/[\r\n]/.test(word) || /^[#@＠]/.test(word) || /[#@＠]/.test(word)) {
      return { ok: false, reason: 'invalid_chars' };
    }
    if (isPositionAlreadyTagged(src, start)) {
      return { ok: false, reason: 'already_tagged' };
    }
    var tagName = sanitizeTagName(word);
    if (!tagName) {
      return { ok: false, reason: 'invalid_chars' };
    }

    return {
      ok: true,
      word: word,
      tagName: tagName,
      start: start,
      end: end
    };
  }

  function classifyWordChar(ch) {
    if (!ch || !isTagCoreChar(ch)) return '';
    if (/[\u4E00-\u9FFF\u3400-\u4DBF々ヶ]/.test(ch)) return 'kanji';
    if (/[\u30A0-\u30FFー]/.test(ch)) return 'katakana';
    if (/[A-Za-z0-9０-９Ａ-Ｚａ-ｚ_-]/.test(ch)) return 'alnum';
    if (/[\u3040-\u309F]/.test(ch)) return 'hiragana';
    return 'other';
  }

  function findWordBoundsAt(text, rawIdx) {
    var src = String(text || '');
    var idx = parseInt(rawIdx, 10);
    if (isNaN(idx) || idx < 0 || idx >= src.length) {
      return { ok: false, reason: 'out_of_range' };
    }
    if (isPositionAlreadyTagged(src, idx) || src[idx] === '#' || src[idx] === '@' || src[idx] === '＠') {
      return { ok: false, reason: 'already_tagged' };
    }
    var cls = classifyWordChar(src[idx]);
    if (!cls) {
      return { ok: false, reason: 'invalid_chars' };
    }
    var start = idx;
    var end = idx + 1;
    while (start > 0 && classifyWordChar(src[start - 1]) === cls && !isPositionAlreadyTagged(src, start - 1) && (end - start) < MAX_WORD_LEN) {
      start -= 1;
    }
    while (end < src.length && classifyWordChar(src[end]) === cls && !isPositionAlreadyTagged(src, end) && (end - start) < MAX_WORD_LEN) {
      end += 1;
    }
    return prepareSelectionTarget(src, start, end);
  }

  function adjustSelectionRange(text, rawStart, rawEnd, deltaStart, deltaEnd) {
    var src = String(text || '');
    var s = Math.max(0, Math.min(src.length, (Number(rawStart) || 0) + (Number(deltaStart) || 0)));
    var e = Math.max(0, Math.min(src.length, (Number(rawEnd) || 0) + (Number(deltaEnd) || 0)));
    if (s >= e) {
      return { ok: false, reason: 'empty' };
    }
    return prepareSelectionTarget(src, s, e);
  }

  function findOtherOccurrences(text, originStart, originEnd, word) {
    var src = String(text || '');
    if (!word) return [];
    var after = [];
    var before = [];
    var pos = 0;
    while (pos <= src.length - word.length) {
      var found = src.indexOf(word, pos);
      if (found === -1) break;
      var foundEnd = found + word.length;
      var overlapsOrigin = found < originEnd && foundEnd > originStart;
      if (!overlapsOrigin && !isPositionAlreadyTagged(src, found)) {
        if (found >= originEnd) {
          after.push({ start: found, end: foundEnd });
        } else {
          before.push({ start: found, end: foundEnd });
        }
      }
      pos = foundEnd;
    }
    return after.concat(before);
  }

  function applySinglePill(text, start, end, prefix, maxLen, customTagName) {
    var src = String(text || '');
    var limit = typeof maxLen === 'number' && maxLen > 0 ? maxLen : 1000;
    var pfx = prefix === '@' ? '@' : '#';
    var word = src.slice(start, end);
    var tagName = customTagName || sanitizeTagName(word) || word;
    var hasTrailingSpace = src[end] === ' ';
    var replacement = pfx + tagName + (hasTrailingSpace ? '' : ' ');
    var delta = replacement.length - (end - start);
    if (src.length + delta > limit) {
      return { ok: false, reason: 'max_length', text: src };
    }
    var nextText = src.slice(0, start) + replacement + src.slice(end);
    var endWithDelimiter = start + pfx.length + tagName.length + (nextText[start + pfx.length + tagName.length] === ' ' ? 1 : 0);
    return {
      ok: true,
      text: nextText,
      pillStart: start,
      pillEnd: endWithDelimiter,
      rangeEnd: start + replacement.length,
      delta: delta
    };
  }

  function planChainSequence(text, rawStart, rawEnd, prefix, maxLen, maxMatches) {
    var src = String(text || '');
    var limit = typeof maxLen === 'number' && maxLen > 0 ? maxLen : 1000;
    var chainCap = typeof maxMatches === 'number' && maxMatches > 0 ? maxMatches : MAX_CHAIN_MATCHES;
    var pfx = prefix === '@' ? '@' : '#';
    var prep = prepareSelectionTarget(src, rawStart, rawEnd);
    if (!prep.ok) {
      return { ok: false, reason: prep.reason };
    }

    var others = findOtherOccurrences(src, prep.start, prep.end, prep.word);
    var queue = [{ start: prep.start, end: prep.end, isOrigin: true }];
    for (var i = 0; i < others.length; i++) {
      queue.push({ start: others[i].start, end: others[i].end, isOrigin: false });
    }
    var cancelledByChainCap = 0;
    if (queue.length > chainCap) {
      cancelledByChainCap = queue.length - chainCap;
      queue = queue.slice(0, chainCap);
    }

    var curText = src;
    var steps = [];
    var skippedByLimit = 0;
    var originPillStart = prep.start;
    var originPillEnd = prep.end;

    for (var q = 0; q < queue.length; q++) {
      var item = queue[q];
      var res = applySinglePill(curText, item.start, item.end, pfx, limit, prep.tagName);
      if (!res.ok) {
        skippedByLimit += 1;
        continue;
      }
      curText = res.text;
      if (item.isOrigin) {
        originPillStart = res.pillStart;
        originPillEnd = res.pillEnd;
      } else if (item.start < originPillStart) {
        originPillStart += res.delta;
        originPillEnd += res.delta;
      }
      // Shift all remaining queued targets that appear after this replacement
      for (var r = q + 1; r < queue.length; r++) {
        if (queue[r].start >= item.end) {
          queue[r].start += res.delta;
          queue[r].end += res.delta;
        }
      }
      steps.push({
        stepIndex: steps.length,
        isOrigin: item.isOrigin,
        beforeStart: item.start,
        beforeEnd: item.end,
        afterText: curText,
        pillStart: res.pillStart,
        pillEnd: res.pillEnd,
        rangeEnd: res.rangeEnd
      });
    }

    if (steps.length === 0) {
      return { ok: false, reason: 'max_length' };
    }

    return {
      ok: true,
      prefix: pfx,
      word: prep.word,
      tagName: prep.tagName,
      tagToken: pfx + prep.tagName,
      originalText: src,
      finalText: curText,
      totalMatches: steps.length,
      skippedByLimit: skippedByLimit,
      cancelledByChainCap: cancelledByChainCap,
      maxChainMatches: chainCap,
      steps: steps,
      returnOrigin: {
        start: originPillStart,
        end: originPillEnd
      }
    };
  }

  function getFieldDisplayToken(field) {
    if (!field) return '';
    if (field.kind === 'persona') return field.key;
    if (field.kind === 'multi') return '#複数[' + (field.label || String(field.key || '').replace(/^複数:/, '')) + ']';
    return '#' + field.key;
  }

  function escapeRegExp(str) {
    return String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function countPrecedingHashes(text, idx) {
    var n = 0;
    var p = idx - 1;
    while (p >= 0 && text[p] === '#') {
      n += 1;
      p -= 1;
    }
    return n;
  }

  function normalizeReplacementToken(field, newRawInput) {
    var trimmed = String(newRawInput || '').trim();
    if (!trimmed) return { ok: false, error: '変更後のジェムを入力してください' };
    if (/[\r\n]/.test(trimmed)) return { ok: false, error: 'ジェム名に改行は使えません' };

    var defaultPfx = field && field.kind === 'persona' ? '@' : '#';
    var hasPfx = trimmed[0] === '#' || trimmed[0] === '@' || trimmed[0] === '＠';
    var pfx = hasPfx ? (trimmed[0] === '#' ? '#' : '@') : defaultPfx;
    var body = hasPfx ? trimmed.slice(1).trim() : trimmed;
    if (!body) return { ok: false, error: '変更後のジェム名を入力してください' };
    if (/\s/.test(body)) return { ok: false, error: 'ジェム名にスペースは使えません' };

    // Allow bracketed syntax like #複数[A/B/C] or #数量[数:1], or slash choices #A/B/C, or simple tag name
    if (pfx === '@' && INVALID_TAG_CHAR_RE.test(body)) {
      return { ok: false, error: '@ペルソナ項目名に使えない記号が含まれています' };
    }
    return { ok: true, token: pfx + body };
  }

  function replaceDetectedTag(text, field, newRawInput, maxLen) {
    var src = String(text || '');
    var limit = typeof maxLen === 'number' && maxLen > 0 ? maxLen : 1000;
    if (!field) return { ok: false, error: '対象のジェムが見つかりません' };

    var oldToken = getFieldDisplayToken(field);
    var norm = normalizeReplacementToken(field, newRawInput);
    if (!norm.ok) return norm;
    var newToken = norm.token;
    if (newToken === oldToken) {
      return { ok: false, error: '同じジェム名のため変更はありません' };
    }

    var matches = [];
    var re = new RegExp(escapeRegExp(oldToken), 'g');
    var m;
    while ((m = re.exec(src)) !== null) {
      var start = m.index;
      var end = start + oldToken.length;
      if (oldToken[0] === '#' && countPrecedingHashes(src, start) % 2 === 1) {
        continue;
      }
      if (oldToken[0] === '@' && start > 0 && /[A-Za-z0-9._+-]/.test(src[start - 1])) {
        continue;
      }
      // For non-bracketed tags, ensure boundary so #佐藤 never partially replaces #佐藤さん
      if (field.kind !== 'multi' && end < src.length && isTagCoreChar(src[end])) {
        continue;
      }
      matches.push({ start: start, end: end });
    }

    if (matches.length === 0) {
      return { ok: false, error: '本文中に該当するジェムが見つかりませんでした' };
    }

    var deltaTotal = matches.length * (newToken.length - oldToken.length);
    if (src.length + deltaTotal > limit) {
      return { ok: false, error: '置換すると' + limit + '文字上限を超えるため変更できません' };
    }

    var out = '';
    var cursor = 0;
    for (var i = 0; i < matches.length; i++) {
      out += src.slice(cursor, matches[i].start) + newToken;
      cursor = matches[i].end;
    }
    out += src.slice(cursor);

    return {
      ok: true,
      oldToken: oldToken,
      newToken: newToken,
      text: out,
      replacedCount: matches.length
    };
  }

  function computeStepTiming(stepIndex, totalSteps) {
    var total = Math.max(1, Number(totalSteps) || 1);
    var idx = Math.max(0, Number(stepIndex) || 0);
    if (total <= 1) {
      return { travelMs: 0, lockMs: 55, popHoldMs: 240 };
    }
    if (idx === 0) {
      return { travelMs: 0, lockMs: 95, popHoldMs: 320 };
    }
    if (idx === 1) {
      return { travelMs: 260, lockMs: 170, popHoldMs: 250 };
    }
    if (idx === 2) {
      return { travelMs: 210, lockMs: 140, popHoldMs: 205 };
    }
    var extra = idx - 3;
    return {
      travelMs: Math.max(115, 170 - extra * 14),
      lockMs: Math.max(85, 115 - extra * 8),
      popHoldMs: Math.max(125, 170 - extra * 12)
    };
  }

  function lerpNum(a, b, t) {
    return a + (b - a) * t;
  }

  function lerpRgbHex(c1, c2, t) {
    var k = Math.max(0, Math.min(1, t));
    var r = Math.round(lerpNum(c1[0], c2[0], k));
    var g = Math.round(lerpNum(c1[1], c2[1], k));
    var b = Math.round(lerpNum(c1[2], c2[2], k));
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }

  function lerpRgba(c1, c2, t, alpha) {
    var k = Math.max(0, Math.min(1, t));
    var r = Math.round(lerpNum(c1[0], c2[0], k));
    var g = Math.round(lerpNum(c1[1], c2[1], k));
    var b = Math.round(lerpNum(c1[2], c2[2], k));
    return 'rgba(' + r + ',' + g + ',' + b + ',' + alpha.toFixed(2) + ')';
  }

  function computeChainVisual(comboNum, totalMatches, prefix, opts) {
    var c = Math.max(1, Number(comboNum) || 1);
    var total = Math.max(1, Number(totalMatches) || 1);
    var isAt = prefix === '@';
    var loupeLevel = Math.max(1, Math.min(4, (opts && Number(opts.loupeLevel)) || 1));
    var prismBoost = !!(opts && opts.prismBoost) || loupeLevel >= 3;
    var span = Math.max(1, Math.min(10, total - 1));
    var goldProgress = total <= 1 ? 0 : Math.min(1, (c - 1) / span);
    if (prismBoost) goldProgress = Math.min(1, goldProgress * 0.72 + 0.35);
    var heat = Math.min(1, (c - 1) / 14);
    var isClimax = total > 1 && (c >= total || c >= 15);

    // Base colors: # Azure vs @ Crimson -> Radiant Gold
    var topStart = isAt ? [217, 43, 84] : [36, 152, 217];
    var botStart = isAt ? [184, 24, 61] : [21, 118, 179];
    var borderStart = isAt ? [251, 113, 133] : [56, 189, 248];
    var goldTop = [254, 240, 138];
    var goldBot = [217, 119, 6];
    var goldBorder = [250, 204, 21];

    var tier = c >= 15 ? 4 : (c >= 8 ? 3 : (c >= 4 ? 2 : (c >= 2 ? 1 : (prismBoost ? 1 : 0))));
    var popScale = Number((1.16 + goldProgress * 0.14 + heat * 0.12 + (prismBoost ? 0.05 : 0) + (loupeLevel === 4 && isClimax ? 0.04 : 0)).toFixed(2));
    var haloSpread = Math.round(7 + goldProgress * 6 + heat * 6 + (prismBoost ? 3 : 0));
    var rippleScale = Number((3.4 + goldProgress * 1.1 + heat * 0.9 + (prismBoost ? 0.3 : 0)).toFixed(2));
    var sparkCount = c <= 1 ? 0 : (c >= 12 ? 8 : (c >= 6 ? 6 : (c >= 3 ? 5 : 4)));
    if (loupeLevel === 2 && isClimax) sparkCount = Math.max(sparkCount, 9);
    if (prismBoost) sparkCount = Math.min(10, Math.max(4, sparkCount + 2));
    if (loupeLevel === 4 && isClimax) sparkCount = 12;

    var borderColor = lerpRgbHex(borderStart, goldBorder, goldProgress);
    var glowColor = lerpRgba(borderStart, goldBorder, goldProgress, 0.28 + goldProgress * 0.26 + heat * 0.14);
    var auraColor = lerpRgba(topStart, goldBorder, goldProgress, 0.36 + goldProgress * 0.34);
    var pillBg = 'linear-gradient(135deg,' + lerpRgbHex(topStart, goldTop, goldProgress) + ' 0%,' + lerpRgbHex(botStart, goldBot, goldProgress) + ' 100%)';
    var pillTextColor = goldProgress >= 0.72 ? '#2B1803' : '#FFFFFF';
    var badgeColor = goldProgress >= 0.5 ? '#FEF08A' : '#E0F2FE';
    var sparkPalette = ['#FEF08A', borderColor];
    var climaxClass = isClimax ? ('is-max-lv' + loupeLevel) : '';
    var completeBadge = '★ ' + total + ' / ' + total + ' GOLDEN COMPLETE!';

    if (loupeLevel === 2 && isClimax) {
      borderColor = '#7DD3FC';
      glowColor = 'rgba(125,211,252,0.34)';
      auraColor = 'rgba(14,165,233,0.48)';
      pillBg = 'linear-gradient(135deg,#E0F2FE 0%,#7DD3FC 45%,#FDE047 100%)';
      pillTextColor = '#082F49';
      badgeColor = '#E0F2FE';
      sparkPalette = ['#BAE6FD', '#FDE047', '#FFFFFF'];
      completeBadge = '✦ ' + total + ' / ' + total + ' TOPAZ MAX!';
    } else if (loupeLevel === 3 && isClimax) {
      borderColor = '#FDE047';
      glowColor = 'rgba(250,204,21,0.40)';
      auraColor = 'rgba(217,119,6,0.56)';
      pillBg = 'linear-gradient(135deg,#FFFBEB 0%,#FDE047 45%,#D97706 100%)';
      pillTextColor = '#2B1803';
      badgeColor = '#FEF08A';
      sparkPalette = ['#FEF08A', '#F59E0B', '#FFFFFF'];
      completeBadge = '★ ' + total + ' / ' + total + ' ROYAL GOLD!!';
    } else if (loupeLevel === 4 && isClimax) {
      borderColor = '#FDE047';
      glowColor = 'rgba(244,114,182,0.40)';
      auraColor = 'rgba(56,189,248,0.56)';
      pillBg = 'linear-gradient(135deg,#FEF08A 0%,#F9A8D4 42%,#7DD3FC 76%,#6EE7B7 100%)';
      pillTextColor = '#1E1033';
      badgeColor = '#FEF08A';
      sparkPalette = ['#FEF08A', '#F472B6', '#7DD3FC', '#6EE7B7'];
      completeBadge = '👑 ' + total + ' / ' + total + ' PRISM MAX!!!';
    }

    return {
      combo: c,
      loupeLevel: loupeLevel,
      isClimax: isClimax,
      climaxClass: climaxClass,
      completeBadge: completeBadge,
      goldProgress: Number(goldProgress.toFixed(3)),
      tier: tier,
      popScale: popScale,
      haloSpread: haloSpread,
      rippleScale: rippleScale,
      sparkCount: sparkCount,
      sparkPalette: sparkPalette,
      borderColor: borderColor,
      glowColor: glowColor,
      auraColor: auraColor,
      pillBg: pillBg,
      pillTextColor: pillTextColor,
      badgeColor: badgeColor
    };
  }

  root.ZabunCraft = {
    MAX_WORD_LEN: MAX_WORD_LEN,
    MAX_CHAIN_MATCHES: MAX_CHAIN_MATCHES,
    isPositionAlreadyTagged: isPositionAlreadyTagged,
    prepareSelectionTarget: prepareSelectionTarget,
    findWordBoundsAt: findWordBoundsAt,
    adjustSelectionRange: adjustSelectionRange,
    findOtherOccurrences: findOtherOccurrences,
    applySinglePill: applySinglePill,
    planChainSequence: planChainSequence,
    getFieldDisplayToken: getFieldDisplayToken,
    replaceDetectedTag: replaceDetectedTag,
    computeStepTiming: computeStepTiming,
    computeChainVisual: computeChainVisual
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
