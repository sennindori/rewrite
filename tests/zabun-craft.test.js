load('src/lib/zabun-craft.js');

test('ZabunCraft: prepares valid selections, trims spaces, and rejects already-tagged or multi-line ranges', function () {
  var src = '佐藤様\nお世話になっております。佐藤です。\n#佐藤 さんは既タグ。';

  var ok1 = ZabunCraft.prepareSelectionTarget(src, 0, 2);
  assert.equal(ok1.ok, true);
  assert.equal(ok1.word, '佐藤');
  assert.equal(ok1.start, 0);
  assert.equal(ok1.end, 2);

  // Rejects already-tagged word (#佐藤)
  var taggedIdx = src.indexOf('#佐藤') + 1;
  var ngTagged = ZabunCraft.prepareSelectionTarget(src, taggedIdx, taggedIdx + 2);
  assert.equal(ngTagged.ok, false);
  assert.equal(ngTagged.reason, 'already_tagged');

  // Rejects multi-line or punctuation selections
  var ngLine = ZabunCraft.prepareSelectionTarget(src, 0, 8);
  assert.equal(ngLine.ok, false);
  assert.equal(ngLine.reason, 'invalid_chars');

  // Trims accidental surrounding spaces
  var spaced = '担当は 佐藤 です';
  var trimmed = ZabunCraft.prepareSelectionTarget(spaced, 3, 7);
  assert.equal(trimmed.ok, true);
  assert.equal(trimmed.word, '佐藤');
  assert.equal(trimmed.start, 4);
  assert.equal(trimmed.end, 6);
});

test('ZabunCraft: plans forward-then-wrap chain pill sequence and tracks exact returnOrigin offset', function () {
  var src = [
    '佐藤様',
    'いつもお世話になっております。',
    '先日の佐藤さんの件で連絡しました。',
    '追伸：佐藤 へ資料を送付済みです。',
    '（既タグ：#佐藤 は対象外）'
  ].join('\n');

  // Select the 2nd occurrence of 佐藤 (middle of text)
  var occ2 = src.indexOf('佐藤', 5);
  var plan = ZabunCraft.planChainSequence(src, occ2, occ2 + 2, '#', 1000);

  assert.equal(plan.ok, true);
  assert.equal(plan.word, '佐藤');
  assert.equal(plan.tagToken, '#佐藤');
  assert.equal(plan.totalMatches, 3, 'Should pill 3 untagged occurrences and skip #佐藤');
  assert.equal(plan.steps[0].isOrigin, true);
  assert.equal(plan.steps[1].isOrigin, false);
  assert.equal(plan.steps[2].isOrigin, false);

  // Verify final text has "#佐藤 様", "#佐藤 さんの件", "#佐藤 へ" (no double space!) and untouched "#佐藤 は対象外"
  assert.ok(plan.finalText.indexOf('#佐藤 様') !== -1, 'Origin/1st should add trailing space');
  assert.ok(plan.finalText.indexOf('#佐藤 さんの件') !== -1, '2nd should add trailing space');
  assert.ok(plan.finalText.indexOf('#佐藤 へ資料') !== -1, '3rd already had space, must not double-space');
  assert.ok(plan.finalText.indexOf('##佐藤') === -1, 'Already tagged #佐藤 must never become ##佐藤');

  // Verify returnOrigin points EXACTLY to the 2nd occurrence (#佐藤) even after 1st occurrence shifted offsets!
  var returnedSlice = plan.finalText.slice(plan.returnOrigin.start, plan.returnOrigin.end);
  assert.equal(returnedSlice, '#佐藤');
  var contextAfter = plan.finalText.slice(plan.returnOrigin.end, plan.returnOrigin.end + 5);
  assert.equal(contextAfter, ' さんの件');
});

test('ZabunCraft: supports @ persona prefix and enforces maxLen (1000 chars)', function () {
  var src = '山田太郎です。連絡先は山田太郎まで。';
  var plan = ZabunCraft.planChainSequence(src, 0, 4, '@', 1000);
  assert.equal(plan.ok, true);
  assert.equal(plan.finalText, '@山田太郎 です。連絡先は@山田太郎 まで。');
  assert.equal(plan.finalText.slice(plan.returnOrigin.start, plan.returnOrigin.end), '@山田太郎');

  // Supports spaced names / formatted numbers by sanitizing tag name while matching exact phrase
  var spacedName = '山田 太郎です。担当は山田 太郎まで。';
  var spacedPlan = ZabunCraft.planChainSequence(spacedName, 0, 5, '@', 1000);
  assert.equal(spacedPlan.ok, true);
  assert.equal(spacedPlan.tagToken, '@山田太郎');
  assert.equal(spacedPlan.totalMatches, 2);
  assert.equal(spacedPlan.finalText, '@山田太郎 です。担当は@山田太郎 まで。');

  // Respects maxLen limit cleanly
  var nearLimit = '山田' + new Array(995).join('あ') + '山田';
  var capped = ZabunCraft.planChainSequence(nearLimit, 0, 2, '#', 1000);
  assert.equal(capped.ok, true);
  assert.ok(capped.finalText.length <= 1000);
  assert.equal(capped.skippedByLimit, 1);
});

test('ZabunCraft: replaceDetectedTag renames tags safely across body without corrupting substrings or ## escapes', function () {
  var src = [
    '#佐藤 様',
    '担当：#佐藤 / 別タグ：#佐藤さん / 既SNS：##佐藤',
    '条件：#条件[#佐藤=確定:手配済] 任意：#任意[備考:#佐藤]',
    '単価：#単価*#数量[桁] / 複数：#複数[A/B][、]',
    '送信者：@山田太郎'
  ].join('\n');

  // Rename #佐藤 -> #担当者 (auto-adds # when omitted)
  var r1 = ZabunCraft.replaceDetectedTag(src, { kind: 'var', key: '佐藤' }, '担当者', 1000);
  assert.equal(r1.ok, true);
  assert.equal(r1.oldToken, '#佐藤');
  assert.equal(r1.newToken, '#担当者');
  assert.equal(r1.replacedCount, 4);
  assert.ok(r1.text.indexOf('#担当者 様') !== -1);
  assert.ok(r1.text.indexOf('#佐藤さん') !== -1, 'Longer tag #佐藤さん must not be corrupted');
  assert.ok(r1.text.indexOf('##佐藤') !== -1, 'Escaped ##佐藤 must not be touched');
  assert.ok(r1.text.indexOf('#条件[#担当者=確定:手配済]') !== -1);
  assert.ok(r1.text.indexOf('#任意[備考:#担当者]') !== -1);

  // Convert @山田太郎 -> @氏名 and #単価 -> #金額 (inside calc expression)
  var r2 = ZabunCraft.replaceDetectedTag(r1.text, { kind: 'persona', key: '@山田太郎' }, '@氏名', 1000);
  assert.equal(r2.ok, true);
  assert.ok(r2.text.indexOf('送信者：@氏名') !== -1);

  var r3 = ZabunCraft.replaceDetectedTag(r2.text, { kind: 'var', key: '単価' }, '#金額', 1000);
  assert.equal(r3.ok, true);
  assert.ok(r3.text.indexOf('#金額*#数量[桁]') !== -1);

  // Multi-choice tag rename (#複数[A/B] -> #複数[A/B/C])
  var r4 = ZabunCraft.replaceDetectedTag(r3.text, { kind: 'multi', key: '複数:A/B', label: 'A/B' }, '#複数[A/B/C]', 1000);
  assert.equal(r4.ok, true);
  assert.ok(r4.text.indexOf('#複数[A/B/C][、]') !== -1);

  // Rejects replacement exceeding explicit maxLen, while Infinity allows editing overrun before save
  var near = '#あ ' + new Array(995).join('x');
  var rOver = ZabunCraft.replaceDetectedTag(near, { kind: 'var', key: 'あ' }, '#とても長い新しいタグ名', 1000);
  assert.equal(rOver.ok, false);
  var rAllow = ZabunCraft.replaceDetectedTag(near, { kind: 'var', key: 'あ' }, '#とても長い新しいタグ名', Infinity);
  assert.equal(rAllow.ok, true);
  assert.ok(rAllow.text.length > 1000);

  // Verify domino acceleration timing curve (deliberate first hop -> faster subsequent hops -> readable floor)
  var t0 = ZabunCraft.computeStepTiming(0, 6);
  var t1 = ZabunCraft.computeStepTiming(1, 6);
  var t2 = ZabunCraft.computeStepTiming(2, 6);
  var t5 = ZabunCraft.computeStepTiming(5, 6);
  assert.equal(t0.travelMs, 0);
  assert.ok(t1.travelMs > t2.travelMs && t2.travelMs > t5.travelMs, 'Travel delay should smoothly accelerate like dominoes');
  assert.ok(t5.travelMs >= 115 && t5.popHoldMs >= 125, 'Minimum floor should keep each chained pop visually legible');

  // Verify MAX_CHAIN_MATCHES (50) caps chain conversions and cancels the rest
  assert.equal(ZabunCraft.MAX_CHAIN_MATCHES, 50);
  var manyItems = [];
  for (var mi = 0; mi < 65; mi++) manyItems.push('佐藤');
  var manyText = manyItems.join('、');
  var capPlan = ZabunCraft.planChainSequence(manyText, 0, 2, '#', Infinity);
  assert.equal(capPlan.ok, true);
  assert.equal(capPlan.totalMatches, 50);
  assert.equal(capPlan.steps.length, 50);
  assert.equal(capPlan.cancelledByChainCap, 15);
  var convertedCount = (capPlan.finalText.match(/#佐藤 /g) || []).length;
  assert.equal(convertedCount, 50, 'Exactly 50 occurrences should be converted');

  // Verify chain visual escalates smoothly toward gold with increasing flashiness
  var v1 = ZabunCraft.computeChainVisual(1, 5, '#');
  var v3 = ZabunCraft.computeChainVisual(3, 5, '#');
  var v5 = ZabunCraft.computeChainVisual(5, 5, '#');
  var v15 = ZabunCraft.computeChainVisual(15, 20, '@');
  assert.equal(v1.goldProgress, 0);
  assert.equal(v1.sparkCount, 0);
  assert.ok(v3.goldProgress > 0.4 && v3.goldProgress < 0.6);
  assert.equal(v5.goldProgress, 1);
  assert.equal(v5.borderColor, 'rgb(250,204,21)');
  assert.ok(v5.popScale > v3.popScale && v3.popScale > v1.popScale, 'Pop scale should grow with combo');
  assert.ok(v15.sparkCount >= 8 && v15.tier === 4, 'High combo should reach max fever tier & spark burst');

  // Verify 4-tier loupe-linked max-chain climax visuals (Lv.1..Lv.4)
  var cLv1 = ZabunCraft.computeChainVisual(15, 15, '#', { loupeLevel: 1 });
  var cLv2 = ZabunCraft.computeChainVisual(15, 15, '#', { loupeLevel: 2 });
  var cLv3 = ZabunCraft.computeChainVisual(15, 15, '#', { loupeLevel: 3 });
  var cLv4 = ZabunCraft.computeChainVisual(15, 15, '#', { loupeLevel: 4 });
  assert.equal(cLv1.climaxClass, 'is-max-lv1');
  assert.equal(cLv1.completeBadge, '★ 15 / 15 GOLDEN COMPLETE!');
  assert.equal(cLv1.sparkCount, 8);
  assert.equal(cLv2.climaxClass, 'is-max-lv2');
  assert.equal(cLv2.completeBadge, '✦ 15 / 15 TOPAZ MAX!');
  assert.equal(cLv2.sparkCount, 9);
  assert.equal(cLv2.sparkPalette.length, 3);
  assert.equal(cLv3.climaxClass, 'is-max-lv3');
  assert.equal(cLv3.completeBadge, '★ 15 / 15 ROYAL GOLD!!');
  assert.equal(cLv3.sparkCount, 10);
  assert.equal(cLv4.climaxClass, 'is-max-lv4');
  assert.equal(cLv4.completeBadge, '👑 15 / 15 PRISM MAX!!!');
  assert.equal(cLv4.sparkCount, 12);
  assert.equal(cLv4.sparkPalette.length, 4);

  // Verify findWordBoundsAt & adjustSelectionRange for touch gem-select mode
  var touchSrc = '佐藤様へ\nメールで2026年見積書を送付します。#既存 あり';
  var wKanji = ZabunCraft.findWordBoundsAt(touchSrc, 0); // 佐 -> 佐藤様
  assert.equal(wKanji.ok, true);
  assert.equal(wKanji.word, '佐藤様');
  var trimmedSama = ZabunCraft.adjustSelectionRange(touchSrc, wKanji.start, wKanji.end, 0, -1); // trim 様 -> 佐藤
  assert.equal(trimmedSama.ok, true);
  assert.equal(trimmedSama.word, '佐藤');
  var wKata = ZabunCraft.findWordBoundsAt(touchSrc, touchSrc.indexOf('ー')); // メール
  assert.equal(wKata.ok, true);
  assert.equal(wKata.word, 'メール');
  var wNum = ZabunCraft.findWordBoundsAt(touchSrc, touchSrc.indexOf('2')); // 2026
  assert.equal(wNum.ok, true);
  assert.equal(wNum.word, '2026');
  var wTagged = ZabunCraft.findWordBoundsAt(touchSrc, touchSrc.indexOf('既'));
  assert.equal(wTagged.ok, false);
  assert.equal(wTagged.reason, 'already_tagged');
});
