load('src/lib/tag-engine.js');

test('TagEngine: fixes [桁] comma formatting on tax assignment and tax-included sum', function () {
  var tpl =
    '小計：#単価*#数量=#消費税[桁] 円\n' +
    '消費税：#消費税[桁] 円\n' +
    '税込合計：#単価*#数量+#消費税[桁] 円';

  var res = TagEngine.renderTemplate(tpl, { 単価: '1200', 数量: '5' });
  assert.equal(res.text, '小計：6,000円\n消費税：600円\n税込合計：6,600円');
  assert.equal(res.computedTax['消費税'].value, 600);
});

test('TagEngine: supports reduced tax rate, rounding modes, and variable assignment reuse', function () {
  var tpl =
    '小計：#単価*#数量=#小計[桁]\n' +
    '軽減税：#小計=#消費税[軽減,切り上げ,桁] / 税額 #消費税[桁]\n' +
    '総額：#小計+#消費税+#送料[桁]';

  // 333 * 3 = 999; 8% = 79.92 -> ceil = 80; total = 999 + 80 + 500 = 1579
  var res = TagEngine.renderTemplate(tpl, { 単価: '333', 数量: '3', 送料: '500' });
  assert.equal(res.text, '小計：999\n軽減税：999/ 税額 80\n総額：1,579');
});

test('TagEngine: swapCalcOperands preserves assignments and format brackets', function () {
  var original = '小計：#単価*#数量=#消費税[桁] 円';
  var swapped = TagEngine.swapCalcOperands(original);
  assert.equal(swapped, '小計：#数量*#単価=#消費税[桁] 円');

  var swappedAgain = TagEngine.swapCalcOperands(swapped);
  assert.equal(swappedAgain, original);

  var timeTpl = '時間：#〇〇時1-#〇〇時2[H.d]';
  assert.equal(TagEngine.swapCalcOperands(timeTpl), '時間：#〇〇時2-#〇〇時1[H.d]');
});

test('TagEngine: formats dates including Japanese eras and weekdays', function () {
  var fixedNow = new Date(2026, 11, 11, 9, 5); // 2026-12-11 (Fri), Reiwa 8
  var tpl = '#今日 / #昨日[M/D] / #明日[GGEE年M月D日(dddd)]';
  var res = TagEngine.renderTemplate(tpl, {}, { now: fixedNow });
  assert.equal(res.text, '2026年12月11日(金)/ 12/10/ 令和08年12月12日(土曜日)');
});

test('TagEngine: handles time diff and time shift including midnight wrap', function () {
  var tpl = '作業：#〇〇時1-#〇〇時2 / 小数：#〇〇時1-#〇〇時2[H.d] / 予定：#時刻+30 / 2時間後：#〇〇時1+2';
  var res = TagEngine.renderTemplate(tpl, {
    '〇〇時1': '10',
    '〇〇時2': '13',
    時刻: '23:45'
  });
  assert.equal(res.text, '作業：3時間/ 小数：3/ 予定：00:15/ 2時間後：12時');

  var minDiff = TagEngine.renderTemplate('#時刻1-#時刻2[m]分', { 時刻1: '09:15', 時刻2: '10:45' });
  assert.equal(minDiff.text, '90分');
});

test('TagEngine: handles #法人格 before and after adjacent company variable', function () {
  var tpl = '#法人格 #会社名\n#担当者 様';
  var beforeRes = TagEngine.renderTemplate(tpl, {
    法人格: '株式会社',
    __corpPos: 'before',
    会社名: 'サンプル商事',
    担当者: '田中'
  });
  assert.equal(beforeRes.text, '株式会社サンプル商事\n田中様');

  var afterRes = TagEngine.renderTemplate(tpl, {
    法人格: '合同会社',
    __corpPos: 'after',
    会社名: 'サンプル商事',
    担当者: '田中'
  });
  assert.equal(afterRes.text, 'サンプル商事合同会社\n田中様');
});

test('TagEngine: parses choice tags accurately even when options start with numbers', function () {
  var tpl = '状態：#確認/承認/差戻し / 遅れ：#10分/30分';
  var extracted = TagEngine.extractFields(tpl);
  assert.equal(extracted.fields.length, 2);
  assert.equal(extracted.fields[0].kind, 'choice');
  assert.equal(extracted.fields[1].kind, 'choice');
  assert.deepEqual(extracted.fields[1].options, ['10分', '30分']);

  var res = TagEngine.renderTemplate(tpl, { '確認/承認/差戻し': '承認', '10分/30分': '30分' });
  assert.equal(res.text, '状態：承認/ 遅れ：30分');

  var divRes = TagEngine.renderTemplate('1人：#合計/#人数[0,桁]円 / 半額：#合計/2[桁]円', { 合計: '10000', 人数: '3' });
  assert.equal(divRes.text, '1人：3,333円 / 半額：5,000円');
});

test('TagEngine: stops tag names before full-width parentheses and punctuation', function () {
  var tpl =
    '・小計：#単価*#数量=#消費税[桁] 円（単価 #単価[桁] 円 × #数量）\n' +
    '・作業時間：#〇〇時1 〜 #〇〇時2（計 #〇〇時1-#〇〇時2）';

  var extracted = TagEngine.extractFields(tpl);
  var keys = extracted.fields.map(function (f) { return f.key; });
  assert.deepEqual(keys, ['単価', '数量', '〇〇時1', '〇〇時2']);

  var res = TagEngine.renderTemplate(tpl, { 単価: '1200', 数量: '5', '〇〇時1': '10', '〇〇時2': '13' });
  assert.equal(
    res.text,
    '・小計：6,000円（単価 1,200円 × 5）\n・作業時間：10時〜 13時（計 3時間）'
  );
  assert.equal(res.missingCount, 0);
  assert.ok(Array.isArray(res.segments) && res.segments.some(function (s) { return s.type === 'calc'; }));

  var partial = TagEngine.renderTemplate('#担当者 様\n#用件 の件です', { 担当者: '佐藤' });
  assert.equal(partial.missingCount, 1);
  assert.ok(partial.segments.some(function (s) { return s.type === 'missing' && s.key === '用件'; }));
  assert.ok(partial.segments.some(function (s) { return s.type === 'filled' && s.key === '担当者'; }));
});

test('TagEngine: safe math evaluator handles parentheses, precedence, and division by zero', function () {
  assert.equal(TagEngine.evaluateSafeMathExpression('(100 + 50) * 2 - 40 / 4'), 290);
  assert.equal(TagEngine.evaluateSafeMathExpression('１２００×５'), 6000);
  assert.ok(Number.isNaN(TagEngine.evaluateSafeMathExpression('10 / 0')));
  assert.ok(Number.isNaN(TagEngine.evaluateSafeMathExpression('alert(1)')));
});

test('TagEngine: supports date shift, business days, month-end, and date diff (#1 & #2)', function () {
  // 2026-12-11 is Friday
  var fri = new Date(2026, 11, 11, 9, 0);
  var tpl =
    '3日後：#今日+3[M/D(W)]\n' +
    '2営業日後：#今日+2営業日[M/D(W)]\n' +
    '今月末：#今月末[YYYY/MM/DD] / 来月末：#来月末[YYYY/MM/DD]\n' +
    '期間：#今日2-#今日1[+1]（差分のみ #今日2-#今日1[d]）';

  var res = TagEngine.renderTemplate(
    tpl,
    { 今日1: '2026-12-11', 今日2: '2026-12-14' },
    { now: fri }
  );
  assert.equal(
    res.text,
    '3日後：12/14(月)\n2営業日後：12/15(火)\n今月末：2026/12/31/ 来月末：2027/01/31\n期間：4日間（差分のみ 3）'
  );
});

test('TagEngine: supports multi-select (#3) with custom separators', function () {
  var tpl = '症状：#複数[発熱/咳/鼻水] / 連絡：#複数[電話/メール/Slack][、]';
  var ext = TagEngine.extractFields(tpl);
  assert.equal(ext.fields.length, 2);
  assert.equal(ext.fields[0].kind, 'multi');

  var emptyRes = TagEngine.renderTemplate(tpl, {});
  assert.equal(emptyRes.missingCount, 2);

  var filledRes = TagEngine.renderTemplate(tpl, {
    '複数:発熱/咳/鼻水': TagEngine.mergeMultiValues(['発熱', '咳'], '湿疹、倦怠感'),
    '複数:電話/メール/Slack': TagEngine.mergeMultiValues(['メール'], 'Teams')
  });
  assert.equal(filledRes.missingCount, 0);
  assert.equal(filledRes.text, '症状：発熱・咳・湿疹・倦怠感/ 連絡：メール、Teams');

  // Single choice also accepts custom free-text values cleanly
  var customChoice = TagEngine.renderTemplate('形式：#オンライン/対面', { 'オンライン/対面': 'ハイブリッド開催' });
  assert.equal(customChoice.text, '形式：ハイブリッド開催');
});

test('TagEngine: supports optional and conditional blocks (#4) with clean line omission', function () {
  var tpl =
    '件名：#件名\n' +
    '#任意[・備考：#備考]\n' +
    '状態：#異常なし/破損あり\n' +
    '#条件[#異常なし/破損あり=破損あり:※至急、代替品を手配します。]\n' +
    '以上です。';

  var omitted = TagEngine.renderTemplate(tpl, {
    件名: '入荷報告',
    備考: '',
    '異常なし/破損あり': '異常なし'
  });
  assert.equal(omitted.text, '件名：入荷報告\n状態：異常なし\n以上です。');

  var included = TagEngine.renderTemplate(tpl, {
    件名: '入荷報告',
    備考: '外箱に凹みあり',
    '異常なし/破損あり': '破損あり'
  });
  assert.equal(
    included.text,
    '件名：入荷報告\n・備考：外箱に凹みあり\n状態：破損あり\n※至急、代替品を手配します。\n以上です。'
  );
});

test('TagEngine: supports time-aware greeting (#5) and numeric stepper tags (#10)', function () {
  var morning = new Date(2026, 11, 11, 8, 30);
  var afternoon = new Date(2026, 11, 11, 15, 0);
  var tpl = '#挨拶 / #挨拶[社外] / 体温：#体温[数:36.5]℃ / 数量：#数量[数:1]';

  var ext = TagEngine.extractFields(tpl);
  var tempField = ext.fields.filter(function (f) { return f.key === '体温'; })[0];
  var qtyField = ext.fields.filter(function (f) { return f.key === '数量'; })[0];
  assert.equal(tempField.kind, 'number');
  assert.equal(tempField.defaultValue, '36.5');
  assert.equal(tempField.step, 0.1);
  assert.equal(qtyField.step, 1);

  var mRes = TagEngine.renderTemplate(tpl, TagEngine.getDefaultValues(tpl, morning), { now: morning });
  assert.equal(mRes.text, 'おはようございます/ おはようございます。いつも大変お世話になっております。/ 体温：36.5℃ / 数量：1');

  var aRes = TagEngine.renderTemplate(tpl, TagEngine.getDefaultValues(tpl, afternoon), { now: afternoon });
  assert.equal(aRes.text, 'お疲れ様です/ いつも大変お世話になっております。/ 体温：36.5℃ / 数量：1');

  // Math refs automatically get numericHint
  var mathExt = TagEngine.extractFields('#単価*#数量[桁]');
  assert.equal(mathExt.fields[0].numericHint, true);
  assert.equal(mathExt.fields[1].numericHint, true);

  // Deduplicates #数量[数:5] and calc ref #数量 into a single number stepper field
  var dedupExt = TagEngine.extractFields('数量：#数量[数:5] / 小計：#単価*#数量[桁]');
  var qtyFields = dedupExt.fields.filter(function (f) { return f.key === '数量'; });
  assert.equal(qtyFields.length, 1);
  assert.equal(qtyFields[0].kind, 'number');
  assert.equal(qtyFields[0].defaultValue, '5');
});

test('TagEngine: escapes literal # via ## for SNS hashtags, reserved tags, blocks, and ### dynamic hashtags', function () {
  var snsTpl = 'イベント最高でした！\n##推し活 ##ゲーム募集 ##今日 ##複数[A/B] ##任意[メモ]\n動的タグ：###推し名\n#任意[追記：##公式 #一言]\n記号：####';
  var ext = TagEngine.extractFields(snsTpl);
  var keys = ext.fields.map(function (f) { return f.key; });
  assert.deepEqual(keys, ['推し名', '一言']);

  var rendered = TagEngine.renderTemplate(snsTpl, { 推し名: 'ミク', 一言: 'また行く' });
  assert.equal(rendered.missingCount, 0);
  assert.equal(
    rendered.text,
    'イベント最高でした！\n#推し活 #ゲーム募集 #今日 #複数[A/B] #任意[メモ]\n動的タグ：#ミク\n追記：#公式 また行く\n記号：##'
  );

  // swapCalcOperands preserves exact offsets even when ## precedes the calculation
  var calcWithHash = '##見積 合計：#単価*#数量=#小計[桁]';
  var swapped = TagEngine.swapCalcOperands(calcWithHash);
  assert.equal(swapped, '##見積 合計：#数量*#単価=#小計[桁]');
  var calcRes = TagEngine.renderTemplate(swapped, { 単価: '500', 数量: '3' });
  assert.equal(calcRes.text, '#見積 合計：1,500');
});

test('TagEngine: caps unique tags at MAX_UNIQUE_TAGS (30, deduplicated) and choices at MAX_CHOICE_OPTIONS (20)', function () {
  assert.equal(TagEngine.MAX_UNIQUE_TAGS, 30);
  assert.equal(TagEngine.MAX_CHOICE_OPTIONS, 20);

  // Build 35 distinct tags + 2 repeated occurrences of #タグ1 (duplicates must NOT consume extra slots)
  var parts = ['#タグ1', '#タグ1'];
  for (var i = 1; i <= 35; i++) parts.push('#タグ' + i);
  var tpl = parts.join('、');

  var ext = TagEngine.extractFields(tpl);
  assert.equal(ext.fields.length, 30);
  assert.equal(ext.uniqueTagCount, 30);
  assert.equal(ext.totalUniqueTagCount, 35);
  assert.equal(ext.overflowTagCount, 5);
  assert.equal(ext.fields[0].key, 'タグ1');
  assert.equal(ext.fields[0].count, 3, 'Duplicate #タグ1 should be counted in count without consuming unique slots');

  // Render with #タグ1..#タグ30 filled: repeated #タグ1 is replaced, #タグ31..#タグ35 stay plain text with missingCount=0
  var vals = {};
  for (var v = 1; v <= 30; v++) vals['タグ' + v] = 'V' + v;
  var rendered = TagEngine.renderTemplate(tpl, vals);
  assert.equal(rendered.missingCount, 0, 'Overflow tags beyond 30 must not count as missing');
  assert.ok(rendered.text.indexOf('V1、V1、V1、V2') === 0, 'Repeated allowed tag must be replaced in all positions');
  assert.ok(rendered.text.indexOf('#タグ31') !== -1, '31st unique tag should remain plain text');
  assert.ok(rendered.text.indexOf('#タグ35') !== -1, '35th unique tag should remain plain text');

  // Choice tag with 30 options is capped at 20 options
  var optList = [];
  for (var c = 1; c <= 30; c++) optList.push('案' + c);
  var choiceExt = TagEngine.extractFields('#' + optList.join('/'));
  assert.equal(choiceExt.fields[0].options.length, 20);

  var multiExt = TagEngine.extractFields('#複数[' + optList.join('/') + ']');
  assert.equal(multiExt.fields[0].options.length, 20);
});

test('TagEngine: RESERVED_TAG_CATALOG covers every active gem syntax and parses cleanly', function () {
  var catalog = TagEngine.RESERVED_TAG_CATALOG;
  var categories = TagEngine.RESERVED_TAG_CATEGORIES;
  assert.deepEqual(categories, ['自由入力', '挨拶＆選択', '日時', '計算', 'その他']);
  assert.ok(catalog.length >= 38, 'Catalog should list all active gem syntaxes');
  var examples = catalog.map(function (c) { return c.example; });
  var joined = examples.join('\n');

  var requiredSyntaxes = [
    '#今日', '#今日[M/D(W)]', '#今日[GGEE年M月D日(dddd)]', '#昨日', '#明日',
    '#今日+7[M/D(W)]', '#今日+3営業日[M/D(W)]', '#今月末', '#来月末', '#今日2-#今日1[+1]',
    '#時刻', '#時刻[H時m分]', '#時刻+30', '#〇〇時', '#〇〇時+2', '#〇〇時1-#〇〇時2',
    '#挨拶', '#挨拶[社外]', '#挨拶[カジュアル]', '#法人格', '#複数[', '][、]',
    '#任意[', '#条件[#状態=', '#条件[#状態!=', '[数:', '[桁]', '=#小計[桁]',
    '=#消費税[桁]', '[軽減,桁]', '+#消費税[桁]', '[0,桁]', '#現在地', '@氏名', '##推し活', '###推し名'
  ];
  for (var r = 0; r < requiredSyntaxes.length; r++) {
    assert.ok(
      joined.indexOf(requiredSyntaxes[r]) !== -1,
      'Missing active syntax in RESERVED_TAG_CATALOG: ' + requiredSyntaxes[r]
    );
  }

  for (var i = 0; i < catalog.length; i++) {
    var item = catalog[i];
    assert.ok(item.id && item.label && item.example && item.desc, 'Catalog item must have all metadata');
    assert.ok(categories.indexOf(item.category) !== -1, 'Invalid category on ' + item.id + ': ' + item.category);
    var toks = TagEngine.tokenizeTemplate(item.example);
    assert.ok(toks.length >= 1, 'Catalog example must tokenize cleanly: ' + item.example);
  }
});

test('TagEngine: getUnfilledItems and buildTextWithoutUnfilled cleanly list & strip unfilled #/@ gems', function () {
  var tpl = '#担当者 様\n#案件名 についてご確認です。\n#任意[・補足：#補足 ]\n@氏名 ';
  var extracted = TagEngine.extractFields(tpl);
  var rendered = TagEngine.renderTemplate(tpl, { '案件名': '新サイト公開' }, { personaValues: {} });

  // #補足 is inside #任意[...] and already omitted, so only #担当者 and @氏名 are unfilled
  var items = TagEngine.getUnfilledItems(rendered, extracted.fields);
  assert.equal(items.length, 2);
  assert.equal(items[0].key, '担当者');
  assert.equal(items[0].label, '#担当者');
  assert.equal(items[0].fieldIdx, 0);
  assert.equal(items[1].key, '@氏名');
  assert.equal(items[1].label, '@氏名');
  assert.equal(items[1].kind, 'persona');

  // Stripping unfilled gems removes #担当者 and @氏名 (including orphan @氏名 line) without leaving raw # or @
  var stripped = TagEngine.buildTextWithoutUnfilled(rendered);
  assert.equal(stripped.indexOf('#'), -1);
  assert.equal(stripped.indexOf('@'), -1);
  assert.equal(stripped, '様\n新サイト公開についてご確認です。');

  // When all non-optional gems are filled, buildTextWithoutUnfilled returns exact rendered.text
  var complete = TagEngine.renderTemplate(
    tpl,
    { '担当者': '佐藤', '案件名': '新サイト公開' },
    { personaValues: { '@氏名': '鈴木' } }
  );
  assert.equal(TagEngine.getUnfilledItems(complete, extracted.fields).length, 0);
  assert.equal(TagEngine.buildTextWithoutUnfilled(complete), complete.text);
});

test('TagEngine: named choice gem #状態[A/B] coexists with simple #A/B, links to #条件, and reuses #状態', function () {
  var tpl =
    '件名：#確認/相談/承認 のご案内\n' +
    '日付：#今日[M/D]\n' +
    '状態：#状態[破損あり/破損なし]\n' +
    '#条件[#状態=破損あり:至急、代替品を手配します。]\n' +
    '#条件[#状態!=破損あり:問題なく受領いたしました。]\n' +
    '再確認：#状態';
  var ext = TagEngine.extractFields(tpl);
  var keys = ext.fields.map(function (f) { return f.key; });
  assert.deepEqual(keys, ['確認/相談/承認', '今日', '状態']);
  assert.equal(ext.fields[0].kind, 'choice');
  assert.equal(ext.fields[1].kind, 'date');
  assert.equal(ext.fields[2].kind, 'choice');
  assert.equal(ext.fields[2].label, '状態');
  assert.deepEqual(ext.fields[2].options, ['破損あり', '破損なし']);
  assert.equal(ext.fields[2].count, 2);

  // Default 1st option ('破損あり') activates matching #条件 and populates reused #状態
  var r1 = TagEngine.renderTemplate(tpl, {}, { now: new Date(2026, 11, 19) });
  assert.ok(r1.text.indexOf('状態：破損あり') !== -1);
  assert.ok(r1.text.indexOf('至急、代替品を手配します。') !== -1);
  assert.ok(r1.text.indexOf('問題なく受領いたしました。') === -1);
  assert.ok(r1.text.indexOf('再確認：破損あり') !== -1);
  assert.equal(r1.missingCount, 0);

  // Switching to '破損なし' flips #条件 and updates reused #状態
  var r2 = TagEngine.renderTemplate(tpl, { '状態': '破損なし' }, { now: new Date(2026, 11, 19) });
  assert.ok(r2.text.indexOf('状態：破損なし') !== -1);
  assert.ok(r2.text.indexOf('至急、代替品を手配します。') === -1);
  assert.ok(r2.text.indexOf('問題なく受領いたしました。') !== -1);
  assert.ok(r2.text.indexOf('再確認：破損なし') !== -1);

  // Also works when bare #状態 appears before #状態[A/B] and with parentheses inside options
  var revTpl = '先頭：#対応\n詳細：#対応[至急（本日中）/通常（3営業日以内）]';
  var revExt = TagEngine.extractFields(revTpl);
  assert.equal(revExt.fields.length, 1);
  assert.equal(revExt.fields[0].kind, 'choice');
  assert.deepEqual(revExt.fields[0].options, ['至急（本日中）', '通常（3営業日以内）']);
  var revRes = TagEngine.renderTemplate(revTpl, { '対応': '通常（3営業日以内）' });
  assert.equal(revRes.text, '先頭：通常（3営業日以内）\n詳細：通常（3営業日以内）');
});

test('TagEngine: escapes @@ as literal @ without triggering persona tags', function () {
  var tpl = '公式: @@rewrite_app ｜ 全員: @@all ｜ 連絡: info@example.com ｜ 担当: @氏名 ｜ 動的: @@#相手ID ｜ 記号: @@@@';
  var ext = TagEngine.extractFields(tpl);
  var keys = ext.fields.map(function (f) { return f.key; });
  assert.deepEqual(keys, ['@氏名', '相手ID']);

  var res = TagEngine.renderTemplate(tpl, { '相手ID': 'taro_dev' }, { personaValues: { '@氏名': '佐藤' } });
  assert.equal(res.text, '公式: @rewrite_app ｜ 全員: @all ｜ 連絡: info@example.com ｜ 担当: 佐藤｜ 動的: @taro_dev｜ 記号: @@');
  assert.equal(res.missingCount, 0);

  // Verify sourceRaw preserves '@@' for 1:1 edit backdrop alignment
  var tokens = TagEngine.tokenizeTemplate('@@rewrite_app');
  assert.equal(tokens[0].type, 'text');
  assert.equal(tokens[0].raw, '@');
  assert.equal(tokens[0].sourceRaw, '@@');
});

test('TagEngine: absorbs single trailing half-width delimiter space into gem tokens', function () {
  var tpl = '#相手名 様\n#日付 #時刻 です。\n#単価*#数量[桁] 円\n二重スペース：#単語  残り';
  var tokens = TagEngine.tokenizeTemplate(tpl);

  assert.equal(tokens[0].type, 'tag');
  assert.equal(tokens[0].raw, '#相手名');
  assert.equal(tokens[0].delimiterSpace, ' ');
  assert.equal(tokens[0].sourceRaw, '#相手名 ');
  assert.equal(tokens[0].start, 0);
  assert.equal(tokens[0].end, 5);
  assert.equal(tokens[1].type, 'text');
  assert.equal(tokens[1].raw, '様\n');

  // Adjacent gems: #日付 absorbs its delimiter space, #時刻 absorbs its delimiter space
  assert.equal(tokens[2].raw, '#日付');
  assert.equal(tokens[2].delimiterSpace, ' ');
  assert.equal(tokens[3].raw, '#時刻');
  assert.equal(tokens[3].delimiterSpace, ' ');
  assert.equal(tokens[4].raw, 'です。\n');

  // Calc token absorbs single trailing half-width space
  assert.equal(tokens[5].type, 'calc');
  assert.equal(tokens[5].delimiterSpace, ' ');
  assert.equal(tokens[6].raw, '円\n二重スペース：');

  // Double half-width space is NOT absorbed so intentional spacing is preserved
  assert.equal(tokens[7].raw, '#単語');
  assert.equal(tokens[7].delimiterSpace, undefined);
  assert.equal(tokens[8].raw, '  残り');
});

test('TagEngine: #法人格 before/after swap works with double/full-width spaces, reverse order, and choice tags', function () {
  var cases = [
    '#法人格 #会社名',
    '#法人格  #会社名',
    '#法人格\u3000#会社名',
    '#会社名 #法人格',
    '#会社名  #法人格',
    '#法人格#会社名'
  ];
  for (var i = 0; i < cases.length; i++) {
    var beforeRes = TagEngine.renderTemplate(cases[i], { 法人格: '株式会社', __corpPos: 'before', 会社名: 'テスト' });
    var afterRes = TagEngine.renderTemplate(cases[i], { 法人格: '株式会社', __corpPos: 'after', 会社名: 'テスト' });
    assert.equal(beforeRes.text, '株式会社テスト', 'before failed for: ' + cases[i]);
    assert.equal(afterRes.text, 'テスト株式会社', 'after failed for: ' + cases[i]);
  }
  var choiceAfter = TagEngine.renderTemplate('#法人格 #取引先[A社/B社]', { 法人格: '合同会社', __corpPos: 'after', 取引先: 'B社' });
  assert.equal(choiceAfter.text, 'B社合同会社');
});

test('TagEngine: numeric stepper supports custom step arguments ([数:1000,100], [数:1000:100], [数:+10], [数:,50])', function () {
  var tpl = [
    '参加費: #参加費[数:1000,100]',
    '単価: #単価[数:500:50]',
    '個数: #個数[数:20,+10]',
    '割引: #割引[数:+100]',
    '歩幅: #歩幅[数:,25]',
    '全角: #全角額[数：２０００，１００]',
    '体温: #体温[数:36.5]'
  ].join('\n');

  var ext = TagEngine.extractFields(tpl);
  var byKey = {};
  for (var i = 0; i < ext.fields.length; i++) {
    byKey[ext.fields[i].key] = ext.fields[i];
  }

  assert.equal(byKey['参加費'].kind, 'number');
  assert.equal(byKey['参加費'].defaultValue, '1000');
  assert.equal(byKey['参加費'].step, 100);

  assert.equal(byKey['単価'].defaultValue, '500');
  assert.equal(byKey['単価'].step, 50);

  assert.equal(byKey['個数'].defaultValue, '20');
  assert.equal(byKey['個数'].step, 10);

  assert.equal(byKey['割引'].kind, 'number');
  assert.equal(byKey['割引'].defaultValue, '');
  assert.equal(byKey['割引'].step, 100);

  assert.equal(byKey['歩幅'].kind, 'number');
  assert.equal(byKey['歩幅'].defaultValue, '');
  assert.equal(byKey['歩幅'].step, 25);

  assert.equal(byKey['全角額'].defaultValue, '2000');
  assert.equal(byKey['全角額'].step, 100);

  assert.equal(byKey['体温'].defaultValue, '36.5');
  assert.equal(byKey['体温'].step, 0.1);
});

