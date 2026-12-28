load('src/lib/tag-engine.js');
load('src/lib/sns-image.js');

test('SnsImage: defaults to SNS 4:5 (1080x1350) and fits normal announcements without truncation', function () {
  var text = '【大切なお知らせ】\n\nいつも応援ありがとうございます。本日の配信は機材トラブルのため明日に延期させていただきます。\nhttps://example.com/very-long-announcement-url-for-sns-image-wrapping-check';
  var layout = SnsImage.computeLayout(text, { themeId: 'light', showWatermark: true });

  assert.equal(layout.sizeId, 'sns_4_5');
  assert.equal(layout.width, 1080);
  assert.equal(layout.height, 1350);
  assert.equal(layout.lines[0], '【大切なお知らせ】');
  assert.equal(layout.lines[1], '');
  assert.ok(layout.lineCount >= 5, 'Long Japanese text and URL should wrap into multiple lines');
  assert.equal(layout.truncated, false);
});

test('SnsImage: truncates overflowing long text with "..." on fixed SNS presets (4:5, 1:1, 16:9)', function () {
  var longLines = [];
  for (var i = 0; i < 30; i++) {
    longLines.push('お知らせ行' + (i + 1) + '：いつも応援いただきありがとうございます。詳細をご確認ください。');
  }
  var longText = longLines.join('\n');

  var r45 = SnsImage.computeLayout(longText, { sizeId: 'sns_4_5', themeId: 'gem', showWatermark: true });
  assert.equal(r45.width, 1080);
  assert.equal(r45.height, 1350);
  assert.equal(r45.truncated, true);
  assert.ok(r45.hiddenLines > 0);
  assert.ok(/\.\.\.$/.test(r45.lines[r45.lines.length - 1]), '4:5 overflow should end with "..."');

  var r11 = SnsImage.computeLayout(longText, { sizeId: 'square_1_1', themeId: 'light', showWatermark: true });
  assert.equal(r11.width, 1080);
  assert.equal(r11.height, 1080);
  assert.equal(r11.truncated, true);
  assert.ok(/\.\.\.$/.test(r11.lines[r11.lines.length - 1]), '1:1 overflow should end with "..."');

  var r169 = SnsImage.computeLayout(longText, { sizeId: 'wide_16_9', themeId: 'light', showWatermark: true });
  assert.equal(r169.width, 1200);
  assert.equal(r169.height, 675);
  assert.equal(r169.truncated, true);
  assert.ok(/\.\.\.$/.test(r169.lines[r169.lines.length - 1]), '16:9 overflow should end with "..."');

  var rAuto = SnsImage.computeLayout(longText, { sizeId: 'auto', themeId: 'gem', showWatermark: true });
  assert.equal(rAuto.width, 1080);
  assert.ok(rAuto.height > 1350 && rAuto.height <= SnsImage.MAX_HEIGHT);
  assert.equal(rAuto.truncated, false);
});

test('SnsImage: classifies 4 gemstones (@=ruby, #var=topaz, calc=emerald, choice=amethyst) and rolls 5% optical phenomenon', function () {
  var rawTpl = '@所属 の @氏名 です。\n#相手名 様「#案件名」\n合計：#単価*#数量=#消費税[桁] 円\nお支払：#銀行振込/クレカ\n##推し活\n@署名';
  var normal = SnsImage.computeLayout(rawTpl, {
    sizeId: 'sns_4_5',
    themeId: 'gem',
    phenomenonRoll: { trigger: 0.05, pick: 0.2, effect: 0.1 }
  });

  assert.equal(normal.isGemReport, true);
  assert.equal(normal.gemCounts.ruby, 3);
  assert.equal(normal.gemCounts.topaz, 2);
  assert.equal(normal.gemCounts.emerald, 1);
  assert.equal(normal.gemCounts.amethyst, 1);
  assert.equal(normal.totalGems, 7);
  assert.equal(normal.phenomenon, null, 'trigger >= 0.05 should not produce optical phenomenon');

  // Verify ##推し活 stays plain text
  var allRuns = [];
  for (var i = 0; i < normal.richLines.length; i++) allRuns = allRuns.concat(normal.richLines[i]);
  assert.ok(allRuns.some(function (r) { return r.type === 'text' && r.text.indexOf('##推し活') !== -1; }));

  // Rare 5% roll (< 0.05) triggers optical phenomenon on a specific pill
  var rare = SnsImage.computeLayout(rawTpl, {
    sizeId: 'sns_4_5',
    themeId: 'gem',
    phenomenonRoll: { trigger: 0.049, pick: 0.15, effect: 0.0 }
  });
  assert.ok(rare.phenomenon !== null, 'trigger < 0.05 should produce an optical phenomenon');
  assert.equal(rare.phenomenon.effectId, 'asterism');
  assert.equal(rare.phenomenon.targetRaw, '@氏名');
  assert.ok(rare.phenomenon.comment.indexOf('[@氏名]') !== -1);
  assert.ok(rare.phenomenon.comment.indexOf('アステリズム') !== -1);

  // Verify newly added optical phenomena: aventurescence & color_change (total 6)
  assert.equal(SnsImage.PHENOMENA.length, 6);
  var ave = SnsImage.computeLayout(rawTpl, {
    sizeId: 'sns_4_5',
    themeId: 'gem',
    phenomenonRoll: { trigger: 0.01, pick: 0.3, effect: 4 / 6 + 0.01 }
  });
  assert.equal(ave.phenomenon.effectId, 'aventurescence');
  assert.ok(ave.phenomenon.jaName.indexOf('アベンチュレッセンス') !== -1);
  assert.ok(ave.phenomenon.comment.indexOf('アベンチュレッセンス') !== -1);

  var cc = SnsImage.computeLayout(rawTpl, {
    sizeId: 'sns_4_5',
    themeId: 'gem',
    phenomenonRoll: { trigger: 0.01, pick: 0.5, effect: 5 / 6 + 0.01 }
  });
  assert.equal(cc.phenomenon.effectId, 'color_change');
  assert.ok(cc.phenomenon.jaName.indexOf('カラーチェンジ') !== -1);
  assert.ok(cc.phenomenon.comment.indexOf('カラーチェンジ') !== -1);
  // Verify formal gemological literary style (no です/ます, uses 認む/呈す/観察す)
  for (var phIdx = 0; phIdx < SnsImage.PHENOMENA.length; phIdx++) {
    var suf = SnsImage.PHENOMENA[phIdx].commentSuffix;
    assert.ok(suf.indexOf('です') === -1 && suf.indexOf('ます') === -1, 'Certificate remark must avoid です/ます: ' + suf);
    assert.ok(suf.indexOf('認む') !== -1, 'Certificate remark should use formal 認む style: ' + suf);
  }

  // Verify no real gemstone names are exposed in GEM_SPECS printed labels
  var specDump = JSON.stringify(SnsImage.GEM_SPECS);
  assert.ok(specDump.indexOf('ルビー') === -1, 'GEM_SPECS should not contain ルビー');
  assert.ok(specDump.indexOf('ブルートパーズ') === -1, 'GEM_SPECS should not contain ブルートパーズ');
  assert.ok(specDump.indexOf('エメラルド') === -1, 'GEM_SPECS should not contain エメラルド');
  assert.ok(specDump.indexOf('アメジスト') === -1, 'GEM_SPECS should not contain アメジスト');

  // Verify standard themes share the unified 4-color pill mapping with 鑑別書
  var lightTheme = SnsImage.getTheme('light');
  assert.equal(lightTheme.pills.ruby.bg, SnsImage.GEM_SPECS.ruby.base);
  assert.equal(lightTheme.pills.topaz.bg, SnsImage.GEM_SPECS.topaz.base);
  assert.equal(lightTheme.pills.emerald.bg, SnsImage.GEM_SPECS.emerald.base);
  assert.equal(lightTheme.pills.amethyst.bg, SnsImage.GEM_SPECS.amethyst.base);
  var darkTheme = SnsImage.getTheme('dark');
  assert.equal(darkTheme.pills.ruby.border, SnsImage.GEM_SPECS.ruby.light);
  assert.equal(darkTheme.pills.topaz.border, SnsImage.GEM_SPECS.topaz.light);
  assert.equal(darkTheme.pills.emerald.border, SnsImage.GEM_SPECS.emerald.light);
  assert.equal(darkTheme.pills.amethyst.border, SnsImage.GEM_SPECS.amethyst.light);

  assert.equal(SnsImage.PHENOMENON_PROBABILITY, 0.05);
  assert.equal(SnsImage.getTheme('dark').id, 'dark');
  assert.equal(SnsImage.getTheme('terminal').id, 'terminal');
  assert.equal(SnsImage.getTheme('terminal').label, 'ターミナル');
  assert.equal(SnsImage.getTheme('gem_white_red').isGemReport, true);
  assert.equal(SnsImage.getTheme('gem_white_black').isGemReport, true);
  assert.equal(SnsImage.getTheme('gem_sakura').isGemReport, true);
  assert.equal(SnsImage.getTheme('gem_midnight').isGemReport, true);
  assert.equal(SnsImage.getTheme('gem_royal').isGemReport, true);
  assert.equal(SnsImage.getTheme('unknown').id, 'gem');
  assert.equal(SnsImage.THEME_LIST.length, 10);
  assert.deepEqual(
    SnsImage.THEME_LIST.slice(0, 6).map(function (t) { return t.id; }),
    ['gem', 'gem_white_red', 'gem_white_black', 'gem_sakura', 'gem_midnight', 'gem_royal']
  );
  assert.deepEqual(
    SnsImage.THEME_LIST.slice(0, 6).map(function (t) { return t.label; }),
    ['鑑別書', '慶兆紅白', '古墨歌人', '桜花絢爛', '黒王装美', '皇龍翠玉']
  );
  assert.equal(SnsImage.SIZE_PRESET_LIST.length, 4);

  // Boosted phenomenon probability & 7th secret phenomenon (prismatic_halo)
  var boosted = SnsImage.computeLayout(rawTpl, {
    sizeId: 'sns_4_5',
    themeId: 'gem_midnight',
    phenomenonProbability: 0.15,
    includeSecretPhenomenon: true,
    phenomenonRoll: { trigger: 0.12, pick: 0.1, effect: 6 / 7 + 0.01 }
  });
  assert.equal(boosted.isGemReport, true);
  assert.ok(boosted.phenomenon !== null, 'trigger 0.12 should hit when probability is 0.15');
  assert.equal(boosted.phenomenon.effectId, 'prismatic_halo');

  var fname = SnsImage.buildFilename(new Date(2026, 11, 13, 9, 5));
  assert.equal(fname, 'rewrite-sns-20261213-0905.png');
});

test('SnsImage: rolls each gem independently so total >=1-hit rate equals P_total (5%) and multiple gems can glow simultaneously', function () {
  var rawTpl = '@所属 の @氏名 です。\n#相手名 様「#案件名」\n合計：#単価*#数量=#消費税[桁] 円\nお支払：#銀行振込/クレカ\n@署名';

  // Exact binomial calibration: 1 - (1 - p)^N === P_total for N=1, 7, 20
  var p1 = SnsImage.calcPerGemProbability(0.05, 1);
  var p7 = SnsImage.calcPerGemProbability(0.05, 7);
  var p20 = SnsImage.calcPerGemProbability(0.05, 20);
  assert.ok(Math.abs(p1 - 0.05) < 1e-12);
  assert.ok(Math.abs((1 - Math.pow(1 - p7, 7)) - 0.05) < 1e-12, '7-gem total hit probability must equal 5%');
  assert.ok(Math.abs((1 - Math.pow(1 - p20, 20)) - 0.05) < 1e-12, '20-gem total hit probability must equal 5%');

  // Explicit multi-gem hit: 2 gems glowing simultaneously on the same certificate
  var multi = SnsImage.computeLayout(rawTpl, {
    sizeId: 'sns_4_5',
    themeId: 'gem',
    phenomenonRoll: {
      gemRolls: [
        { trigger: 0.5, effect: 0.0 },
        { trigger: p7 - 0.0001, effect: 0.0 },       // @氏名 -> asterism
        { trigger: 0.5, effect: 0.0 },
        { trigger: p7 - 0.0001, effect: 5 / 6 + 0.01 }, // #案件名 -> color_change
        { trigger: 0.5, effect: 0.0 },
        { trigger: p7 + 0.0001, effect: 0.0 },       // boundary miss
        { trigger: 0.5, effect: 0.0 }
      ]
    }
  });
  assert.equal(multi.phenomena.length, 2, 'Two gems should glow simultaneously');
  assert.equal(multi.phenomena[0].targetRaw, '@氏名');
  assert.equal(multi.phenomena[0].effectId, 'asterism');
  assert.equal(multi.phenomena[1].targetRaw, '#案件名');
  assert.equal(multi.phenomena[1].effectId, 'color_change');
  assert.equal(multi.phenomenon.targetRaw, '@氏名', 'Backwards-compatible primary phenomenon should match first hit');
  assert.ok(multi.phenomenonByPillId[multi.phenomena[0].targetPillId]);
  assert.ok(multi.phenomenonByPillId[multi.phenomena[1].targetPillId]);

  // Seeded roll determinism across aspect ratios (4:5 vs 16:9) & empirical ~5% total hit rate
  var fixedRoll = { seed: 424242, serial: 55 };
  var rA = SnsImage.computeLayout(rawTpl, { sizeId: 'sns_4_5', themeId: 'gem', phenomenonRoll: fixedRoll });
  var rB = SnsImage.computeLayout(rawTpl, { sizeId: 'wide_16_9', themeId: 'gem', phenomenonRoll: fixedRoll });
  assert.equal(rA.phenomena.length, rB.phenomena.length, 'Same seed must give identical phenomenon hits across aspect ratios');

  var certHits = 0;
  var multiHits = 0;
  var trials = 4000;
  for (var t = 1; t <= trials; t++) {
    var out = SnsImage.computeLayout(rawTpl, {
      sizeId: 'sns_4_5',
      themeId: 'gem',
      phenomenonRoll: { seed: t * 9973, serial: 10 }
    });
    if (out.phenomena.length >= 1) certHits += 1;
    if (out.phenomena.length >= 2) multiHits += 1;
  }
  var observedRate = certHits / trials;
  assert.ok(observedRate > 0.038 && observedRate < 0.062, 'Observed certificate hit rate should be ~5%, got ' + observedRate);
  assert.ok(multiHits >= 1, 'Multi-gem hits should occur naturally across trials');
});

test('SnsImage: certificate hologram User ID generates valid format and persists via SafeStorage', function () {
  var id1 = SnsImage.generateUserId();
  assert.ok(/^RWID-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(id1), 'Generated User ID must match RWID-XXXX-XXXX: ' + id1);
  assert.equal(SnsImage.formatUserId('rwid-ab12-cd34'), 'RWID-AB12-CD34');
  assert.ok(/^RWID-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(SnsImage.formatUserId('invalid')));

  var mem = SafeStorage.create({ namespace: 'test_cert_uid_' });
  var persisted1 = SnsImage.getOrCreateUserId(mem);
  var persisted2 = SnsImage.getOrCreateUserId(mem);
  assert.equal(persisted1, persisted2, 'User ID must remain stable across repeated calls on same storage');
  assert.ok(/^RWID-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(persisted1));
});
