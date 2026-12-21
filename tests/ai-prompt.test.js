load('src/lib/ai-prompt.js');

test('AiPrompt: builds conversion prompt with and without source text', function () {
  var withSource = AiPrompt.buildAiConvertPrompt('佐藤様、お世話になっております。明日の会議の件です。');
  assert.ok(withSource.indexOf('#RE:WRITE') !== -1);
  assert.ok(withSource.indexOf('#単価*#数量=#消費税[桁]') !== -1);
  assert.ok(withSource.indexOf('佐藤様、お世話になっております。') !== -1);

  var withoutSource = AiPrompt.buildAiConvertPrompt('');
  assert.ok(withoutSource.indexOf('ここに普段使っているメール') !== -1);
  assert.equal(AiPrompt.AI_SERVICES.length, 4);
});
