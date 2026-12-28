load('src/lib/compose-drum.js');

test('ComposeDrum: buildDrumLines splits segments by newline and tracks fieldKeys per line', function () {
  var segments = [
    { type: 'missing', key: '担当者', text: '#担当者' },
    { type: 'text', key: '', text: ' さん\n' },
    { type: 'filled', key: '挨拶', text: 'お疲れ様です' },
    { type: 'text', key: '', text: '。\n\n件名: ' },
    { type: 'missing', key: '案件名', text: '#案件名' },
    { type: 'text', key: '', text: '\n' },
    { type: 'persona', key: '@署名', text: '株式会社テスト\n山田太郎' }
  ];
  var lines = ComposeDrum.buildDrumLines(segments);
  assert.equal(lines.length, 6);
  assert.deepEqual(lines[0].fieldKeys, ['担当者']);
  assert.deepEqual(lines[1].fieldKeys, ['挨拶']);
  assert.equal(lines[2].isBlank, true);
  assert.deepEqual(lines[3].fieldKeys, ['案件名']);
  assert.deepEqual(lines[4].fieldKeys, ['@署名']);
  assert.deepEqual(lines[5].fieldKeys, ['@署名']);
  assert.equal(lines[4].tokens[0].text, '株式会社テスト');
  assert.equal(lines[5].tokens[0].text, '山田太郎');
});

test('ComposeDrum: findFocusLineIndex locates the first line containing activeKey', function () {
  var lines = ComposeDrum.buildDrumLines([
    { type: 'missing', key: '相手名', text: '#相手名' },
    { type: 'text', key: '', text: '様\n案件「' },
    { type: 'missing', key: '案件名', text: '#案件名' },
    { type: 'text', key: '', text: '」について\n再掲: ' },
    { type: 'missing', key: '案件名', text: '#案件名' }
  ]);
  assert.equal(ComposeDrum.findFocusLineIndex(lines, '相手名'), 0);
  assert.equal(ComposeDrum.findFocusLineIndex(lines, '案件名'), 1);
  assert.equal(ComposeDrum.findFocusLineIndex(lines, '存在しない'), 0);
  assert.equal(ComposeDrum.findFocusLineIndex(lines, ''), 0);
});

test('ComposeDrum: computeLineVisualState gives symmetric cylindrical falloff around focus line', function () {
  var center = ComposeDrum.computeLineVisualState(2, 2);
  assert.equal(center.role, 'focus');
  assert.equal(center.opacity, 1);
  assert.equal(center.tiltDeg, 0);

  var above = ComposeDrum.computeLineVisualState(1, 2);
  var below = ComposeDrum.computeLineVisualState(3, 2);
  assert.equal(above.role, 'near');
  assert.equal(below.role, 'near');
  assert.equal(above.opacity, below.opacity);
  assert.equal(above.tiltDeg, -below.tiltDeg);

  var far = ComposeDrum.computeLineVisualState(6, 2);
  assert.equal(far.role, 'far');
  assert.ok(far.opacity < above.opacity);
});

test('ComposeDrum: clampFocusIndex, isFieldFilled, and shouldAutoAdvanceKind', function () {
  assert.equal(ComposeDrum.clampFocusIndex(0, 0), -1);
  assert.equal(ComposeDrum.clampFocusIndex(-2, 4), 0);
  assert.equal(ComposeDrum.clampFocusIndex(9, 4), 3);
  assert.equal(ComposeDrum.clampFocusIndex(2, 4), 2);

  assert.equal(ComposeDrum.isFieldFilled({ key: '担当者' }, { '担当者': '佐藤' }), true);
  assert.equal(ComposeDrum.isFieldFilled({ key: '担当者' }, { '担当者': '   ' }), false);
  assert.equal(ComposeDrum.isFieldFilled({ key: '持ち物' }, { '持ち物': ['ペン'] }), true);
  assert.equal(ComposeDrum.isFieldFilled({ key: '持ち物' }, { '持ち物': [] }), false);

  assert.equal(ComposeDrum.shouldAutoAdvanceKind('choice'), true);
  assert.equal(ComposeDrum.shouldAutoAdvanceKind('greeting'), true);
  assert.equal(ComposeDrum.shouldAutoAdvanceKind('date'), true);
  assert.equal(ComposeDrum.shouldAutoAdvanceKind('text'), false);
  assert.equal(ComposeDrum.shouldAutoAdvanceKind('multi'), false);
  assert.equal(ComposeDrum.shouldAutoAdvanceKind('corp'), false);
});

test('ComposeDrum: applyWeightedDragOffset applies heavy drag resistance and boundary damping', function () {
  var normal = ComposeDrum.applyWeightedDragOffset(-50, false, false);
  assert.equal(normal, -21);
  var boundary = ComposeDrum.applyWeightedDragOffset(-50, false, true);
  assert.equal(boundary, -8);
  var startBoundary = ComposeDrum.applyWeightedDragOffset(200, true, false);
  assert.equal(startBoundary, 20);
  var capped = ComposeDrum.applyWeightedDragOffset(-400, false, false);
  assert.equal(capped, -54);
});

test('ComposeDrum: accumulateWheelDetent requires heavy threshold and resets on direction reversal', function () {
  var r1 = ComposeDrum.accumulateWheelDetent(0, 40, 95);
  assert.equal(r1.step, 0);
  assert.equal(r1.remaining, 40);
  assert.ok(r1.progress > 0.4 && r1.progress < 0.5);

  var r2 = ComposeDrum.accumulateWheelDetent(r1.remaining, 60, 95);
  assert.equal(r2.step, 1);
  assert.equal(r2.remaining, 0);

  // Direction reversal clears accumulated resistance cleanly
  var rev = ComposeDrum.accumulateWheelDetent(60, -30, 95);
  assert.equal(rev.step, 0);
  assert.equal(rev.remaining, -30);

  var revStep = ComposeDrum.accumulateWheelDetent(rev.remaining, -70, 95);
  assert.equal(revStep.step, -1);
  assert.equal(revStep.remaining, 0);
});

test('ComposeDrum: getSteppedFocusIndex advances sequentially by 1 and detects boundaries', function () {
  assert.deepEqual(ComposeDrum.getSteppedFocusIndex(0, 1, 5), { nextIndex: 1, changed: true, hitBoundary: false });
  assert.deepEqual(ComposeDrum.getSteppedFocusIndex(0, -1, 5), { nextIndex: 0, changed: false, hitBoundary: true });
  assert.deepEqual(ComposeDrum.getSteppedFocusIndex(4, 1, 5), { nextIndex: 4, changed: false, hitBoundary: true });
  assert.deepEqual(ComposeDrum.getSteppedFocusIndex(3, -1, 5), { nextIndex: 2, changed: true, hitBoundary: false });
  assert.deepEqual(ComposeDrum.getSteppedFocusIndex(0, 1, 0), { nextIndex: -1, changed: false, hitBoundary: true });
});

test('ComposeDrum: continuous line visuals, rubber clamping, step interpolation, and critically damped spring', function () {
  var mid = ComposeDrum.computeContinuousLineVisual(1, 1.5);
  assert.equal(mid.role, 'near');
  assert.ok(mid.opacity > 0.7 && mid.opacity < 0.85);
  assert.ok(mid.tiltDeg > 0 && mid.tiltDeg < 6);

  var exact = ComposeDrum.computeContinuousLineVisual(2, 2.0);
  assert.equal(exact.role, 'focus');
  assert.equal(exact.opacity, 1);
  assert.equal(exact.tiltDeg, 0);

  assert.equal(ComposeDrum.clampProgressWithRubber(1.5, 4), 1.5);
  var overTop = ComposeDrum.clampProgressWithRubber(-1.0, 4);
  assert.ok(overTop < 0 && overTop > -0.28);
  var overBot = ComposeDrum.clampProgressWithRubber(5.0, 4);
  assert.ok(overBot > 4 && overBot < 4.28);

  var metrics = [
    { offsetY: 120, lineIndex: 0, bandHeight: 48 },
    { offsetY: 70, lineIndex: 1, bandHeight: 48 },
    { offsetY: 10, lineIndex: 2, bandHeight: 72 }
  ];
  var interp = ComposeDrum.interpolateStepMetrics(1.5, metrics);
  assert.equal(interp.offsetY, 40);
  assert.equal(interp.bandHeight, 60);
  assert.equal(interp.focusLineFloat, 1.5);
  assert.equal(interp.nearestIndex, 2);

  // Critically damped spring converges monotonically toward target without overshoot
  var x = 0;
  var v = 0;
  for (var f = 0; f < 60; f++) {
    var st = ComposeDrum.stepSpringProgress(x, 1, v, 0.016);
    assert.ok(st.value <= 1.0001);
    x = st.value;
    v = st.velocity;
  }
  assert.ok(Math.abs(x - 1) < 0.01);
});

test('ComposeDrum: interpolateLineMetrics stops on any line and resolveFocusIndexForLine preserves prior focus on calc/plain lines', function () {
  var lineMetrics = [
    { offsetY: 140, lineIndex: 0, bandHeight: 46, fieldIndices: [0] },
    { offsetY: 96, lineIndex: 1, bandHeight: 46, fieldIndices: [] }, // calc-only or plain text line
    { offsetY: 52, lineIndex: 2, bandHeight: 68, fieldIndices: [1, 2] },
    { offsetY: 0, lineIndex: 3, bandHeight: 46, fieldIndices: [] } // closing plain line
  ];

  // Stopping directly on line 1 (calc-only / plain line)
  var atPlain = ComposeDrum.interpolateLineMetrics(1.0, lineMetrics);
  assert.equal(atPlain.nearestLineIndex, 1);
  assert.equal(atPlain.offsetY, 96);
  assert.equal(atPlain.focusLineFloat, 1.0);

  // Focus stays on prior gem (0) when centered on a non-focusable line
  assert.deepEqual(
    ComposeDrum.resolveFocusIndexForLine(lineMetrics[1], 0),
    { focusIndex: 0, changed: false, lineHasFocus: false }
  );

  // Scrolling onto line 2 (has gems [1, 2]) adopts gem 1
  assert.deepEqual(
    ComposeDrum.resolveFocusIndexForLine(lineMetrics[2], 0),
    { focusIndex: 1, changed: true, lineHasFocus: true }
  );

  // Already focused on gem 2 on line 2 -> keeps gem 2 without snapping back to gem 1
  assert.deepEqual(
    ComposeDrum.resolveFocusIndexForLine(lineMetrics[2], 2),
    { focusIndex: 2, changed: false, lineHasFocus: true }
  );

  // Scrolling onto closing plain line 3 preserves gem 2
  assert.deepEqual(
    ComposeDrum.resolveFocusIndexForLine(lineMetrics[3], 2),
    { focusIndex: 2, changed: false, lineHasFocus: false }
  );

  // Final-step completion transitions into full preview review mode
  assert.equal(ComposeDrum.shouldEnterReviewAfterStep(0, 0), true);
  assert.equal(ComposeDrum.shouldEnterReviewAfterStep(0, 3), false);
  assert.equal(ComposeDrum.shouldEnterReviewAfterStep(1, 3), false);
  assert.equal(ComposeDrum.shouldEnterReviewAfterStep(2, 3), true);

  // Omitted optional gem (not in rendered lines) returns -1 so drum does not jump back to line 0
  var renderedLines = ComposeDrum.buildDrumLines([
    { type: 'filled', key: '担当者', text: '佐藤' },
    { type: 'text', key: '', text: 'さん\nよろしくお願いいたします。' }
  ]);
  assert.equal(ComposeDrum.findFocusLineIndexOrNull(renderedLines, '補足'), -1);
  assert.equal(ComposeDrum.findFocusLineIndexOrNull(renderedLines, '担当者'), 0);

  // Cyclic 1-tap jump between unfilled gem indices (forward & backward)
  assert.equal(ComposeDrum.findNextUnfilledIndex(0, [1, 4, 6], 1), 1);
  assert.equal(ComposeDrum.findNextUnfilledIndex(1, [1, 4, 6], 1), 4);
  assert.equal(ComposeDrum.findNextUnfilledIndex(6, [1, 4, 6], 1), 1);
  assert.equal(ComposeDrum.findNextUnfilledIndex(4, [1, 4, 6], -1), 1);
  assert.equal(ComposeDrum.findNextUnfilledIndex(1, [1, 4, 6], -1), 6);
  assert.equal(ComposeDrum.findNextUnfilledIndex(2, [], 1), -1);

  // 7-line visibility window: center + 3 lines above/below remain legible, ±4 fades out
  assert.ok(ComposeDrum.computeContinuousLineVisual(0, 3).opacity >= 0.25);
  assert.ok(ComposeDrum.computeContinuousLineVisual(6, 3).opacity >= 0.25);
  assert.equal(ComposeDrum.computeContinuousLineVisual(7, 3).opacity, 0);
  assert.equal(ComposeDrum.computeDrumCenterY(0), 0);
  assert.equal(ComposeDrum.computeDrumCenterY(-20), 0);
  assert.equal(ComposeDrum.computeDrumCenterY(260), 130);

  // Smooth circular arc (strictly convex curvature, not a linear V-chevron) & symmetric above/below
  var a0 = ComposeDrum.computeContinuousLineVisual(3, 3);
  var a1 = ComposeDrum.computeContinuousLineVisual(4, 3);
  var a2 = ComposeDrum.computeContinuousLineVisual(5, 3);
  var a3 = ComposeDrum.computeContinuousLineVisual(6, 3);
  var u3 = ComposeDrum.computeContinuousLineVisual(0, 3);
  assert.equal(a0.arcX, 0);
  assert.equal(a0.arcY, 0);
  assert.ok((a0.scale - a1.scale) < (a1.scale - a2.scale) && (a1.scale - a2.scale) < (a2.scale - a3.scale));
  assert.ok((a1.arcX - a0.arcX) < (a2.arcX - a1.arcX) && (a2.arcX - a1.arcX) < (a3.arcX - a2.arcX));
  assert.equal(u3.arcX, a3.arcX);
  assert.equal(u3.arcY, -a3.arcY);

  // Line-start character offset mapping for Direct Edit cursor placement
  var sample = '佐藤さん\nお疲れ様です。\n\n件名: テスト';
  assert.equal(ComposeDrum.getLineStartCharOffset(sample, 0), 0);
  assert.equal(ComposeDrum.getLineStartCharOffset(sample, -2), 0);
  assert.equal(ComposeDrum.getLineStartCharOffset(sample, 1), 5);
  assert.equal(sample.charAt(ComposeDrum.getLineStartCharOffset(sample, 1)), 'お');
  assert.equal(ComposeDrum.getLineStartCharOffset(sample, 2), 13);
  assert.equal(ComposeDrum.getLineStartCharOffset(sample, 3), 14);
  assert.equal(sample.charAt(ComposeDrum.getLineStartCharOffset(sample, 3)), '件');
  assert.equal(ComposeDrum.getLineStartCharOffset(sample, 99), 14);
  assert.equal(ComposeDrum.getLineStartCharOffset('', 3), 0);
});

test('ComposeDrum: 3-state preview mode cycles live -> full -> direct -> live cleanly', function () {
  assert.equal(ComposeDrum.getComposeViewMode({ fullView: false, directEdit: false }), 'live');
  assert.equal(ComposeDrum.getComposeViewMode({ fullView: true, directEdit: false }), 'full');
  assert.equal(ComposeDrum.getComposeViewMode({ fullView: false, directEdit: true }), 'direct');
  assert.equal(ComposeDrum.getComposeViewMode({ fullView: true, directEdit: true }), 'direct');

  assert.equal(ComposeDrum.getNextComposeViewMode('live'), 'full');
  assert.equal(ComposeDrum.getNextComposeViewMode('full'), 'direct');
  assert.equal(ComposeDrum.getNextComposeViewMode('direct'), 'live');

  assert.equal(ComposeDrum.getComposeViewModeMeta('live').buttonLabel, '全文表示');
  assert.equal(ComposeDrum.getComposeViewModeMeta('full').buttonLabel, '微調整');
  assert.equal(ComposeDrum.getComposeViewModeMeta('direct').buttonLabel, 'ライブ');
  assert.equal(ComposeDrum.getComposeViewModeMeta('direct').icon, 'live');
});
