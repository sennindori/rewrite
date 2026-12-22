(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  root.ComposeDrum = api;
})(typeof globalThis !== 'undefined' ? globalThis : window, function () {
  'use strict';

  function buildDrumLines(segments) {
    var segs = Array.isArray(segments) ? segments : [];
    var lines = [{ lineIndex: 0, tokens: [], fieldKeys: [], isBlank: true }];

    function pushLine() {
      var next = { lineIndex: lines.length, tokens: [], fieldKeys: [], isBlank: true };
      lines.push(next);
      return next;
    }

    function addKey(line, key) {
      if (!key) return;
      if (line.fieldKeys.indexOf(key) === -1) {
        line.fieldKeys.push(key);
      }
    }

    for (var i = 0; i < segs.length; i++) {
      var seg = segs[i];
      if (!seg) continue;
      var text = String(seg.text == null ? '' : seg.text);
      var type = seg.type || 'text';
      var key = seg.key || '';
      var parts = text.split('\n');

      for (var p = 0; p < parts.length; p++) {
        if (p > 0) {
          pushLine();
        }
        var curLine = lines[lines.length - 1];
        var chunk = parts[p];
        if (chunk.length > 0) {
          curLine.tokens.push({
            type: type,
            key: key,
            text: chunk
          });
          curLine.isBlank = false;
          if (type !== 'text' && key) {
            addKey(curLine, key);
          }
        } else if (type !== 'text' && key && parts.length === 1) {
          addKey(curLine, key);
        }
      }
    }

    return lines;
  }

  function findFocusLineIndexOrNull(lines, activeKey) {
    if (!Array.isArray(lines) || lines.length === 0 || !activeKey) return -1;
    for (var i = 0; i < lines.length; i++) {
      var keys = lines[i] && lines[i].fieldKeys;
      if (Array.isArray(keys) && keys.indexOf(activeKey) !== -1) {
        return i;
      }
    }
    return -1;
  }

  function findFocusLineIndex(lines, activeKey) {
    var idx = findFocusLineIndexOrNull(lines, activeKey);
    return idx >= 0 ? idx : 0;
  }

  var DRUM_ARC_STEP_RAD = Math.PI / 12; // 15 deg per line -> gentle 45 deg large-radius arc at +/-3 lines
  var DRUM_ARC_NORM = 1 - Math.cos(3 * DRUM_ARC_STEP_RAD);

  function computeContinuousLineVisual(lineIndex, focusLineFloat) {
    var d = (Number(lineIndex) || 0) - (Number(focusLineFloat) || 0);
    var abs = Math.abs(d);
    var sign = d === 0 ? 0 : (d > 0 ? -1 : 1);

    // Gentle large-radius circular arc curvature: subtle vertical tangent near center, calm sweep at +/-2..3
    var clampedArcDist = Math.min(abs, 3.6);
    var theta = clampedArcDist * DRUM_ARC_STEP_RAD;
    var arcRatio = (1 - Math.cos(theta)) / DRUM_ARC_NORM;
    var scale = Math.max(0.92, 1 - 0.042 * arcRatio);
    var arcX = Math.min(5, 3.5 * arcRatio);
    var foreshorten = Math.max(0, clampedArcDist - Math.sin(theta) / DRUM_ARC_STEP_RAD);
    var arcY = sign * Math.min(5, foreshorten * 8);
    var tiltMag = abs <= 3.5 ? Math.min(16, 13 * Math.pow(abs / 3, 1.3)) : 16;

    var opacity;
    if (abs <= 1) {
      opacity = lerp(1, 0.68, abs);
    } else if (abs <= 2) {
      opacity = lerp(0.68, 0.48, abs - 1);
    } else if (abs <= 3) {
      opacity = lerp(0.48, 0.28, abs - 2);
    } else if (abs <= 4) {
      opacity = lerp(0.28, 0, abs - 3);
    } else {
      opacity = 0;
    }

    var role = abs < 0.45 ? 'focus' : (abs < 1.45 ? 'near' : (abs < 2.45 ? 'mid' : 'far'));
    return {
      role: role,
      distance: d,
      opacity: Math.round(opacity * 1000) / 1000,
      scale: Math.round(scale * 1000) / 1000,
      tiltDeg: Math.round(sign * tiltMag * 100) / 100,
      arcX: Math.round(arcX * 100) / 100,
      arcY: Math.round(arcY * 100) / 100
    };
  }

  function computeLineVisualState(lineIndex, focusLineIndex) {
    return computeContinuousLineVisual(lineIndex, focusLineIndex);
  }

  function computeDrumCenterY(viewportHeight) {
    var h = Number(viewportHeight) || 0;
    if (!Number.isFinite(h) || h <= 0) return 0;
    return Math.round(h / 2);
  }

  function getLineStartCharOffset(text, lineIndex) {
    var str = String(text == null ? '' : text);
    var target = Math.floor(Number(lineIndex) || 0);
    if (target <= 0 || str.length === 0) return 0;
    var curLine = 0;
    var offset = 0;
    while (curLine < target) {
      var nl = str.indexOf('\n', offset);
      if (nl === -1) break;
      offset = nl + 1;
      curLine += 1;
    }
    return offset;
  }

  function clampFocusIndex(index, fieldCount) {
    var count = Number(fieldCount) || 0;
    if (count <= 0) return -1;
    var n = Number(index);
    if (!Number.isFinite(n) || n < 0) return 0;
    if (n >= count) return count - 1;
    return Math.floor(n);
  }

  function isFieldFilled(field, values) {
    if (!field || !values) return false;
    var val = values[field.key];
    if (Array.isArray(val)) {
      return val.length > 0;
    }
    return String(val == null ? '' : val).trim().length > 0;
  }

  function shouldAutoAdvanceKind(kind) {
    return (
      kind === 'choice' ||
      kind === 'greeting' ||
      kind === 'date' ||
      kind === 'time' ||
      kind === 'hour'
    );
  }

  var DRUM_WHEEL_THRESHOLD = 95;
  var DRUM_DRAG_THRESHOLD = 52;
  var DRUM_DRAG_RESISTANCE = 0.42;
  var DRUM_BOUNDARY_RESISTANCE = 0.16;

  function applyWeightedDragOffset(rawDeltaY, atStart, atEnd) {
    var dy = Number(rawDeltaY) || 0;
    if (dy === 0) return 0;
    var pushingStart = atStart && dy > 0;
    var pushingEnd = atEnd && dy < 0;
    var factor = (pushingStart || pushingEnd) ? DRUM_BOUNDARY_RESISTANCE : DRUM_DRAG_RESISTANCE;
    var scaled = dy * factor;
    var maxShift = (pushingStart || pushingEnd) ? 20 : 54;
    if (scaled > maxShift) return maxShift;
    if (scaled < -maxShift) return -maxShift;
    return Math.round(scaled * 10) / 10;
  }

  function accumulateWheelDetent(accumulated, deltaY, threshold) {
    var th = (Number(threshold) || DRUM_WHEEL_THRESHOLD);
    var cur = Number(accumulated) || 0;
    var dy = Number(deltaY) || 0;
    if (dy === 0) {
      return { step: 0, remaining: cur, progress: Math.max(-1, Math.min(1, cur / th)) };
    }
    // Reset accumulator immediately when user reverses scroll direction
    if ((cur > 0 && dy < 0) || (cur < 0 && dy > 0)) {
      cur = 0;
    }
    var next = cur + dy;
    if (next >= th) {
      return { step: 1, remaining: 0, progress: 0 };
    }
    if (next <= -th) {
      return { step: -1, remaining: 0, progress: 0 };
    }
    return {
      step: 0,
      remaining: next,
      progress: Math.max(-1, Math.min(1, next / th))
    };
  }

  function getSteppedFocusIndex(currentIndex, stepDelta, fieldCount) {
    var count = Number(fieldCount) || 0;
    if (count <= 0) {
      return { nextIndex: -1, changed: false, hitBoundary: true };
    }
    var cur = clampFocusIndex(currentIndex, count);
    var delta = Number(stepDelta) || 0;
    if (delta === 0) {
      return { nextIndex: cur, changed: false, hitBoundary: false };
    }
    var target = cur + (delta > 0 ? 1 : -1);
    if (target < 0) {
      return { nextIndex: 0, changed: false, hitBoundary: true };
    }
    if (target >= count) {
      return { nextIndex: count - 1, changed: false, hitBoundary: true };
    }
    return { nextIndex: target, changed: target !== cur, hitBoundary: false };
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function smoothstep(t) {
    var x = Math.max(0, Math.min(1, t));
    return x * x * (3 - 2 * x);
  }

  function clampProgressWithRubber(rawProgress, maxIndex) {
    var max = Math.max(0, Number(maxIndex) || 0);
    var p = Number(rawProgress) || 0;
    if (p < 0) {
      var under = -p;
      return -Math.min(0.28, (under * 0.24) / (1 + under * 0.6));
    }
    if (p > max) {
      var over = p - max;
      return max + Math.min(0.28, (over * 0.24) / (1 + over * 0.6));
    }
    return p;
  }

  function interpolateStepMetrics(progress, metrics) {
    if (!Array.isArray(metrics) || metrics.length === 0) {
      return { offsetY: 0, focusLineFloat: 0, bandHeight: 48, nearestIndex: -1 };
    }
    var maxIdx = metrics.length - 1;
    var p = Number(progress) || 0;
    var nearest = Math.max(0, Math.min(maxIdx, Math.round(p)));

    if (p <= 0) {
      var first = metrics[0];
      return {
        offsetY: first.offsetY - p * 44,
        focusLineFloat: first.lineIndex + p,
        bandHeight: first.bandHeight,
        nearestIndex: 0
      };
    }
    if (p >= maxIdx) {
      var last = metrics[maxIdx];
      var extra = p - maxIdx;
      return {
        offsetY: last.offsetY - extra * 44,
        focusLineFloat: last.lineIndex + extra,
        bandHeight: last.bandHeight,
        nearestIndex: maxIdx
      };
    }

    var lo = Math.floor(p);
    var hi = Math.min(maxIdx, lo + 1);
    var frac = p - lo;
    var eased = smoothstep(frac);
    var mLo = metrics[lo];
    var mHi = metrics[hi];

    return {
      offsetY: lerp(mLo.offsetY, mHi.offsetY, eased),
      focusLineFloat: lerp(mLo.lineIndex, mHi.lineIndex, frac),
      bandHeight: lerp(mLo.bandHeight, mHi.bandHeight, eased),
      nearestIndex: nearest
    };
  }

  function stepSpringProgress(current, target, velocity, dtSec, customOmega) {
    var dt = Math.max(0.004, Math.min(0.05, Number(dtSec) || 0.016));
    var x = Number(current) || 0;
    var tgt = Number(target) || 0;
    var v = Number(velocity) || 0;
    // Critically damped spring (lower omega = softer, gentler weak-snap settle)
    var omega = (typeof customOmega === 'number' && customOmega > 0) ? customOmega : 11.0;
    var disp = x - tgt;
    var exp = Math.exp(-omega * dt);
    var nextDisp = (disp + (v + omega * disp) * dt) * exp;
    var nextV = (v - (v + omega * disp) * omega * dt) * exp;
    var nextX = tgt + nextDisp;

    if (Math.abs(nextDisp) < 0.0008 && Math.abs(nextV) < 0.004) {
      return { value: tgt, velocity: 0, settled: true };
    }
    return { value: nextX, velocity: nextV, settled: false };
  }

  function interpolateLineMetrics(lineProgress, lineMetrics) {
    if (!Array.isArray(lineMetrics) || lineMetrics.length === 0) {
      return { offsetY: 0, focusLineFloat: 0, bandHeight: 48, nearestLineIndex: 0 };
    }
    var maxLine = lineMetrics.length - 1;
    var p = Number(lineProgress) || 0;
    var nearest = Math.max(0, Math.min(maxLine, Math.round(p)));

    if (p <= 0) {
      var first = lineMetrics[0];
      return {
        offsetY: first.offsetY - p * 40,
        focusLineFloat: p,
        bandHeight: first.bandHeight,
        nearestLineIndex: 0
      };
    }
    if (p >= maxLine) {
      var last = lineMetrics[maxLine];
      var extra = p - maxLine;
      return {
        offsetY: last.offsetY - extra * 40,
        focusLineFloat: p,
        bandHeight: last.bandHeight,
        nearestLineIndex: maxLine
      };
    }

    var lo = Math.floor(p);
    var hi = Math.min(maxLine, lo + 1);
    var frac = p - lo;
    var mLo = lineMetrics[lo];
    var mHi = lineMetrics[hi];

    return {
      offsetY: lerp(mLo.offsetY, mHi.offsetY, frac),
      focusLineFloat: p,
      bandHeight: lerp(mLo.bandHeight, mHi.bandHeight, smoothstep(frac)),
      nearestLineIndex: nearest
    };
  }

  function resolveFocusIndexForLine(lineMetric, currentFocusIdx) {
    var cur = Number(currentFocusIdx);
    if (!Number.isFinite(cur)) cur = -1;
    var indices = (lineMetric && Array.isArray(lineMetric.fieldIndices)) ? lineMetric.fieldIndices : [];
    if (indices.length === 0) {
      return { focusIndex: cur, changed: false, lineHasFocus: false };
    }
    if (indices.indexOf(cur) !== -1) {
      return { focusIndex: cur, changed: false, lineHasFocus: true };
    }
    return { focusIndex: indices[0], changed: indices[0] !== cur, lineHasFocus: true };
  }

  function shouldEnterReviewAfterStep(currentIndex, fieldCount) {
    var count = Number(fieldCount) || 0;
    if (count <= 0) return true;
    var cur = Number(currentIndex);
    if (!Number.isFinite(cur)) return false;
    return cur >= count - 1;
  }

  function findNextUnfilledIndex(currentIndex, unfilledIndices, direction) {
    if (!Array.isArray(unfilledIndices) || unfilledIndices.length === 0) return -1;
    var valid = [];
    for (var i = 0; i < unfilledIndices.length; i++) {
      var idx = Number(unfilledIndices[i]);
      if (Number.isFinite(idx) && idx >= 0 && valid.indexOf(idx) === -1) {
        valid.push(idx);
      }
    }
    if (valid.length === 0) return -1;
    valid.sort(function (a, b) { return a - b; });
    var cur = Number(currentIndex);
    if (!Number.isFinite(cur)) cur = -1;
    var dir = direction === undefined ? 1 : Number(direction);
    if (dir < 0) {
      for (var j = valid.length - 1; j >= 0; j--) {
        if (valid[j] < cur) return valid[j];
      }
      return valid[valid.length - 1];
    }
    for (var k = 0; k < valid.length; k++) {
      if (valid[k] > cur) return valid[k];
    }
    return valid[0];
  }

  var COMPOSE_VIEW_MODES = ['live', 'full', 'direct'];

  function getComposeViewMode(state) {
    if (state && state.directEdit) return 'direct';
    if (state && state.fullView) return 'full';
    return 'live';
  }

  function getNextComposeViewMode(mode) {
    var idx = COMPOSE_VIEW_MODES.indexOf(mode);
    if (idx === -1) return 'full';
    return COMPOSE_VIEW_MODES[(idx + 1) % COMPOSE_VIEW_MODES.length];
  }

  function getComposeViewModeMeta(mode) {
    if (mode === 'full') {
      return {
        mode: 'full',
        nextMode: 'direct',
        buttonLabel: '微調整',
        icon: 'sliders',
        ariaLabel: '微調整に切替（現在：全文表示）',
        title: '現在：全文表示 ／ タップで微調整へ切替',
        toast: '全文表示に切り替えました'
      };
    }
    if (mode === 'direct') {
      return {
        mode: 'direct',
        nextMode: 'live',
        buttonLabel: 'プレビュー',
        icon: 'rotateCcw',
        ariaLabel: 'ライブプレビューに戻す（現在：微調整中）',
        title: '現在：微調整中 ／ タップでライブプレビューへ戻す',
        toast: '微調整モードに切り替えました'
      };
    }
    return {
      mode: 'live',
      nextMode: 'full',
      buttonLabel: '全文表示',
      icon: 'list',
      ariaLabel: '全文表示に切替（現在：ライブプレビュー）',
      title: 'タップで切替：ライブプレビュー → 全文表示 → 微調整',
      toast: 'ライブプレビューに戻しました'
    };
  }

  return {
    DRUM_WHEEL_THRESHOLD: DRUM_WHEEL_THRESHOLD,
    DRUM_DRAG_THRESHOLD: DRUM_DRAG_THRESHOLD,
    COMPOSE_VIEW_MODES: COMPOSE_VIEW_MODES,
    getComposeViewMode: getComposeViewMode,
    getNextComposeViewMode: getNextComposeViewMode,
    getComposeViewModeMeta: getComposeViewModeMeta,
    buildDrumLines: buildDrumLines,
    findFocusLineIndex: findFocusLineIndex,
    findFocusLineIndexOrNull: findFocusLineIndexOrNull,
    computeLineVisualState: computeLineVisualState,
    computeContinuousLineVisual: computeContinuousLineVisual,
    computeDrumCenterY: computeDrumCenterY,
    getLineStartCharOffset: getLineStartCharOffset,
    clampFocusIndex: clampFocusIndex,
    clampProgressWithRubber: clampProgressWithRubber,
    interpolateStepMetrics: interpolateStepMetrics,
    interpolateLineMetrics: interpolateLineMetrics,
    resolveFocusIndexForLine: resolveFocusIndexForLine,
    shouldEnterReviewAfterStep: shouldEnterReviewAfterStep,
    findNextUnfilledIndex: findNextUnfilledIndex,
    stepSpringProgress: stepSpringProgress,
    isFieldFilled: isFieldFilled,
    shouldAutoAdvanceKind: shouldAutoAdvanceKind,
    applyWeightedDragOffset: applyWeightedDragOffset,
    accumulateWheelDetent: accumulateWheelDetent,
    getSteppedFocusIndex: getSteppedFocusIndex
  };
});
