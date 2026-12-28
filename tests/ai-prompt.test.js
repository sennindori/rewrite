load('src/lib/ai-prompt.js');

test('AiPrompt: builds conversion prompt aligned with latest Ver.0.4.21 TagEngine rules', function () {
  var withSource = AiPrompt.buildAiConvertPrompt('佐藤様、お世話になっております。明日の会議の件です。');
  assert.ok(withSource.indexOf('#RE:WRITE') !== -1);
  assert.ok(withSource.indexOf('※「ジェム」とは、座文の中に埋め込む') !== -1);
  assert.ok(withSource.indexOf('#形式[オンライン/対面/電話]') !== -1);
  assert.ok(withSource.indexOf('#募集条件[A/B]') !== -1);
  assert.ok(withSource.indexOf('#総額/#人数[0,桁]') !== -1);
  assert.ok(withSource.indexOf('#単価*#数量=#消費税[桁]') !== -1);
  assert.ok(withSource.indexOf('@@公式アカウント') !== -1);
  assert.ok(withSource.indexOf('ジェムの直前には半角スペースを入れない') !== -1);
  assert.ok(withSource.indexOf('#開催日[M/D(W)]') !== -1);
  assert.ok(withSource.indexOf('#時刻1') !== -1);
  assert.ok(withSource.indexOf('佐藤様、お世話になっております。') !== -1);

  var withoutSource = AiPrompt.buildAiConvertPrompt('');
  assert.ok(withoutSource.indexOf('ここに普段使っているメール') !== -1);
  assert.equal(AiPrompt.AI_SERVICES.length, 4);
});
