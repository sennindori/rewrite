load('src/lib/safe-storage.js');
load('src/lib/plan-entitlements.js');
load('src/lib/persona-store.js');
load('src/lib/tag-engine.js');

test('PlanEntitlements: enforces Free 1 persona limit and supports Pro 10 / extraPersonas', function () {
  var freeState = PlanEntitlements.createDefaultPlanState();
  assert.equal(PlanEntitlements.getMaxPersonas(freeState), 1);
  var freeCheck = PlanEntitlements.canAddPersona(1, freeState);
  assert.equal(freeCheck.allowed, false);
  assert.equal(freeCheck.requiresUpgrade, true);

  var proState = { planId: 'pro', extraTabs: 0, extraPersonas: 0 };
  assert.equal(PlanEntitlements.getMaxPersonas(proState), 10);
  assert.equal(PlanEntitlements.canAddPersona(1, proState).allowed, true);

  var packState = { planId: 'free', extraTabs: 0, extraPersonas: 2 };
  assert.equal(PlanEntitlements.getMaxPersonas(packState), 3);
  assert.equal(PlanEntitlements.canAddPersona(2, packState).allowed, true);
  assert.equal(PlanEntitlements.canAddPersona(3, packState).requiresUpgrade, true);
});

test('PersonaStore: enforces fixed 7 fields (@氏名〜@署名), persists multiline @署名, and migrates legacy @会社名', function () {
  var storage = SafeStorage.createRaw(null);
  var state = PersonaStore.loadState(storage);
  assert.equal(state.personas.length, 1);
  assert.equal(state.personas[0].name, 'マイペルソナ1');

  var keys = state.personas[0].entries.map(function (e) { return e.key; });
  assert.deepEqual(keys, ['@氏名', '@所属', '@住所', '@メール', '@電話番号', '@活動名', '@署名']);
  assert.equal(PersonaStore.getFieldSpec('@署名').multiline, true);

  var up1 = PersonaStore.updatePersonaFieldValue(state, state.activePersonaId, '@氏名', '山田 太郎');
  assert.equal(up1.ok, true);
  var up2 = PersonaStore.updatePersonaFieldValue(
    up1.state,
    up1.state.activePersonaId,
    '@署名',
    '株式会社サンプル 営業部\nTEL: 090-0000-0000\nhttps://example.com'
  );
  assert.equal(up2.ok, true);

  // Rejects non-fixed 8th key
  var rejected = PersonaStore.updatePersonaFieldValue(up2.state, up2.state.activePersonaId, '@任意項目', 'test');
  assert.equal(rejected.ok, false);

  PersonaStore.saveState(storage, up2.state);
  var reloaded = PersonaStore.loadState(storage);
  assert.equal(reloaded.personas[0].entries.length, 7);
  var map = PersonaStore.getActivePersonaMap(reloaded);
  assert.equal(map['@氏名'], '山田 太郎');
  assert.ok(map['@署名'].indexOf('https://example.com') !== -1);

  // Legacy migration: @会社名 -> @所属
  var migrated = PersonaStore.sanitizeState({
    activePersonaId: 'p1',
    personas: [
      {
        id: 'p1',
        name: '旧データ',
        entries: [
          { id: '1', key: '@氏名', value: '佐藤' },
          { id: '2', key: '@会社名', value: '旧株式会社' },
          { id: '3', key: '@部署・役職', value: '開発部' },
          { id: '4', key: '@余分項目', value: '無視される' }
        ]
      }
    ]
  });
  assert.equal(migrated.personas[0].entries.length, 7);
  var migMap = PersonaStore.getActivePersonaMap(migrated);
  assert.equal(migMap['@氏名'], '佐藤');
  assert.equal(migMap['@所属'], '旧株式会社 開発部');
  assert.equal(migMap['@余分項目'], undefined);

  // Free plan blocks 2nd persona
  var blocked = PersonaStore.addPersona(reloaded, '推し活用', 1);
  assert.equal(blocked.ok, false);
  assert.equal(blocked.requiresUpgrade, true);
});

test('PersonaStore: supports multiple personas add, rename, switch, and delete under Pro limit', function () {
  var state = PersonaStore.createDefaultState();
  var p1Id = state.activePersonaId;
  state = PersonaStore.updatePersonaFieldValue(state, p1Id, '@氏名', '山田 太郎').state;

  var added = PersonaStore.addPersona(state, '活動者用', 10);
  assert.equal(added.ok, true);
  state = added.state;
  assert.equal(state.personas.length, 2);
  assert.equal(state.activePersonaId, added.persona.id);

  state = PersonaStore.updatePersonaFieldValue(state, added.persona.id, '@活動名', 'せんにん').state;
  assert.equal(PersonaStore.getActivePersonaMap(state)['@活動名'], 'せんにん');

  // Switch back to first persona
  state = PersonaStore.setActivePersona(state, p1Id);
  assert.equal(PersonaStore.getActivePersonaMap(state)['@氏名'], '山田 太郎');

  // Rename and delete
  var renamed = PersonaStore.renamePersona(state, added.persona.id, 'SNS用');
  assert.equal(renamed.ok, true);
  assert.equal(renamed.state.personas[1].name, 'SNS用');

  var deleted = PersonaStore.deletePersona(renamed.state, added.persona.id);
  assert.equal(deleted.ok, true);
  assert.equal(deleted.state.personas.length, 1);

  // Cannot delete last remaining persona
  var lastDel = PersonaStore.deletePersona(deleted.state, p1Id);
  assert.equal(lastDel.ok, false);
});

test('TagEngine: parses and renders fixed @ persona tags safely without breaking email addresses or @# tags', function () {
  var tpl = [
    '#氏名 様',
    'お世話になっております。@所属 の @氏名 です。',
    '連絡先：info@example.com / foo.bar+1@sub.co.jp',
    '募集：@#募集人数[数:2]',
    '#任意[・TEL：@電話番号]',
    '#任意[・住所：@住所]',
    '#法人格 @所属',
    '@署名'
  ].join('\n');

  var personaMap = {
    '@氏名': '山田太郎',
    '@所属': 'サンプル',
    '@電話番号': '090-1234-5678',
    '@署名': '---\n山田太郎 / https://example.com'
  };

  var ext = TagEngine.extractFields(tpl);
  var keys = ext.fields.map(function (f) { return f.key; });
  assert.ok(keys.indexOf('氏名') !== -1, '#氏名 should be extracted');
  assert.ok(keys.indexOf('@氏名') !== -1, '@氏名 should be extracted separately');
  assert.ok(keys.indexOf('@所属') !== -1, '@所属 should be extracted');
  assert.ok(keys.indexOf('@署名') !== -1, '@署名 should be extracted');
  assert.ok(keys.indexOf('@example') === -1, 'email domain must not be parsed as persona tag');
  assert.ok(keys.indexOf('@sub') === -1, 'email domain with dot/plus must not be parsed as persona tag');
  assert.ok(keys.indexOf('募集人数') !== -1, '@#募集人数 should still parse #募集人数');

  var defaults = TagEngine.getDefaultValues(tpl, new Date(2026, 11, 13), personaMap);
  assert.equal(defaults['@氏名'], '山田太郎');
  assert.equal(defaults['@所属'], 'サンプル');
  assert.equal(defaults['@住所'], '');
  assert.equal(defaults['氏名'], '');

  defaults['氏名'] = '佐藤';
  defaults.__corpPos = 'after';
  var rendered = TagEngine.renderTemplate(tpl, defaults, { personaValues: personaMap });

  assert.ok(rendered.text.indexOf('佐藤様') !== -1);
  assert.ok(rendered.text.indexOf('サンプルの 山田太郎です。') !== -1);
  assert.ok(rendered.text.indexOf('info@example.com / foo.bar+1@sub.co.jp') !== -1);
  assert.ok(rendered.text.indexOf('募集：@2') !== -1);
  assert.ok(rendered.text.indexOf('・TEL：090-1234-5678') !== -1);
  assert.ok(rendered.text.indexOf('住所') === -1, 'unfilled optional persona line should be omitted');
  assert.ok(rendered.text.indexOf('サンプル株式会社') !== -1, '#法人格 after-position should work with @所属');
  assert.ok(rendered.text.indexOf('---\n山田太郎 / https://example.com') !== -1, 'multiline @署名 should render');
  assert.equal(rendered.missingCount, 0);

  var hasPersonaSeg = rendered.segments.some(function (s) { return s.type === 'persona' && s.text === '山田太郎'; });
  assert.ok(hasPersonaSeg, 'filled persona segment should have type=persona');
});

test('PersonaStore: detectPersonaMatches finds persona values in copied text and stays empty when absent', function () {
  var state = PersonaStore.createDefaultState();
  var pid = state.activePersonaId;
  state = PersonaStore.updatePersonaFieldValue(state, pid, '@氏名', '山田 太郎').state;
  state = PersonaStore.updatePersonaFieldValue(state, pid, '@電話番号', '090-1234-5678').state;
  state = PersonaStore.updatePersonaFieldValue(state, pid, '@署名', '株式会社サンプル\nTEL: 090-1234-5678').state;

  var safeText = '本日はありがとうございました。引き続きよろしくお願いいたします。';
  assert.equal(PersonaStore.detectPersonaMatches(safeText, state).length, 0);

  var withPersona = 'お世話になっております。山田 太郎です。\r\n株式会社サンプル\r\nTEL: 090-1234-5678';
  var found = PersonaStore.detectPersonaMatches(withPersona, state);
  var foundKeys = found.map(function (m) { return m.key; });
  assert.deepEqual(foundKeys, ['@氏名', '@電話番号', '@署名']);
});

test('PersonaStore: supports optional renaming of the 7 fixed slots while keeping count=7 and uniqueness', function () {
  var storage = SafeStorage.createRaw(null);
  var state = PersonaStore.loadState(storage);
  var pid = state.activePersonaId;

  // Rename @活動名 (pf_handle) -> @推し名 and @署名 (pf_sig) -> @フッター
  var ren1 = PersonaStore.renamePersonaFieldKey(state, pid, 'pf_handle', '推し名');
  assert.equal(ren1.ok, true);
  assert.equal(ren1.key, '@推し名');

  var ren2 = PersonaStore.renamePersonaFieldKey(ren1.state, pid, 'pf_sig', '@フッター');
  assert.equal(ren2.ok, true);
  assert.equal(ren2.key, '@フッター');

  // Rejects duplicate key
  var dup = PersonaStore.renamePersonaFieldKey(ren2.state, pid, 'pf_addr', '@氏名');
  assert.equal(dup.ok, false);

  // Clearing a renamed field name restores its default slot key (e.g. pf_handle -> @活動名)
  var restored = PersonaStore.renamePersonaFieldKey(ren2.state, pid, 'pf_handle', '   ');
  assert.equal(restored.ok, true);
  assert.equal(restored.key, '@活動名');
  assert.equal(restored.restoredDefault, true);

  // Re-rename pf_handle -> @推し名 for persistence & privacy check below
  var reRenamed = PersonaStore.renamePersonaFieldKey(restored.state, pid, 'pf_handle', '推し名');
  assert.equal(reRenamed.ok, true);
  assert.equal(reRenamed.restoredDefault, false);

  // Update value via renamed key & persist
  var up = PersonaStore.updatePersonaFieldValue(reRenamed.state, pid, '@推し名', '星街すいせい');
  assert.equal(up.ok, true);
  PersonaStore.saveState(storage, up.state);

  var reloaded = PersonaStore.loadState(storage);
  assert.equal(reloaded.personas[0].entries.length, 7);
  var map = PersonaStore.getActivePersonaMap(reloaded);
  assert.equal(map['@推し名'], '星街すいせい');
  assert.equal(PersonaStore.getSlotSpecById('pf_sig').multiline, true);

  // detectPersonaMatches reports renamed key
  var matches = PersonaStore.detectPersonaMatches('今日の推しは星街すいせいです！', reloaded);
  assert.equal(matches.length, 1);
  assert.equal(matches[0].key, '@推し名');
});
