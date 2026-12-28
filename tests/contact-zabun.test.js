load('src/lib/tag-engine.js');
load('src/lib/contact-zabun.js');

test('ContactZabun: builds valid #RE:WRITE zabun template with choices, optional blocks, and auto diagnostics', function () {
  var diag = {
    version: '0.4.15',
    displayMode: 'PWA',
    viewport: '390x844',
    userId: 'RWID-ABCD-1234'
  };
  var tpl = ContactZabun.buildInquiryTemplate(diag);
  var ext = TagEngine.extractFields(tpl);
  var keys = ext.fields.map(function (f) { return f.key; });

  assert.deepEqual(keys, ['種別', '画面', 'お問い合わせ内容', '補足・再現手順', '返信先メールまたはSNS']);
  assert.equal(ext.fields[0].kind, 'choice');
  assert.equal(ext.fields[1].kind, 'choice');

  // Rendering with only required content omits optional blocks cleanly and unescapes ##RE:WRITE -> #RE:WRITE
  var vals = TagEngine.getDefaultValues(tpl);
  vals['種別'] = '機能のご要望';
  vals['画面'] = '座文選択';
  vals['お問い合わせ内容'] = 'お気に入りタブも欲しいです';
  var rendered = TagEngine.renderTemplate(tpl, vals);

  assert.equal(rendered.missingCount, 0);
  assert.ok(rendered.text.indexOf('【#RE:WRITE お問い合わせ】') !== -1);
  assert.ok(rendered.text.indexOf('■ 種別：機能のご要望') !== -1);
  assert.ok(rendered.text.indexOf('■ 該当画面：座文選択') !== -1);
  assert.ok(rendered.text.indexOf('お気に入りタブも欲しいです') !== -1);
  assert.ok(rendered.text.indexOf('再現手順・補足') === -1, 'empty optional block should be omitted');
  assert.ok(rendered.text.indexOf('RWID-ABCD-1234') !== -1);
  assert.ok(rendered.text.indexOf('Ver.0.4.15') !== -1);

  // Subject, mailto, GitHub Issue URL, and JSON payload
  var subject = ContactZabun.buildSubject(vals);
  assert.equal(subject, '[#RE:WRITE 機能のご要望] 座文選択');

  var mailto = ContactZabun.buildMailtoUrl(subject, rendered.text, 'support@example.com');
  assert.ok(mailto.indexOf('mailto:support@example.com?subject=') === 0);
  assert.ok(mailto.indexOf('&body=') !== -1);

  var ghUrl = ContactZabun.buildGitHubIssueUrl(subject, rendered.text);
  assert.ok(ghUrl.indexOf('https://github.com/sennindori/rewrite/issues/new?title=') === 0);

  var payload = ContactZabun.buildPayload(rendered.text, vals, diag);
  assert.equal(payload.kind, '機能のご要望');
  assert.equal(payload.userId, 'RWID-ABCD-1234');
  assert.equal(payload.message, 'お気に入りタブも欲しいです');
});
