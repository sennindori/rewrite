(function (root) {
  'use strict';

  var STORAGE_KEY = 'ht_personas_v1';
  var HARD_MAX_PERSONAS = 10;
  var DEFAULT_MAX_PERSONAS = 1;
  var MAX_PERSONA_NAME = 20;
  var MAX_KEY_LEN = 24;
  var MAX_VALUE_LEN = 500;

  var FIXED_PERSONA_FIELDS = [
    { id: 'pf_name', key: '@氏名', label: '氏名', multiline: false, maxLen: 100, placeholder: '例: 山田 太郎' },
    { id: 'pf_org', key: '@所属', label: '所属', multiline: false, maxLen: 120, placeholder: '例: 株式会社〇〇 営業部 / 〇〇大学' },
    { id: 'pf_addr', key: '@住所', label: '住所', multiline: false, maxLen: 200, placeholder: '例: 〒150-0001 東京都渋谷区〇〇 1-2-3' },
    { id: 'pf_email', key: '@メール', label: 'メール', multiline: false, maxLen: 120, placeholder: '例: yamada@example.com' },
    { id: 'pf_tel', key: '@電話番号', label: '電話番号', multiline: false, maxLen: 40, placeholder: '例: 090-1234-5678' },
    { id: 'pf_handle', key: '@活動名', label: '活動名', multiline: false, maxLen: 80, placeholder: '例: ニックネーム・活動名・SNS名' },
    {
      id: 'pf_sig',
      key: '@署名',
      label: '署名',
      multiline: true,
      maxLen: 500,
      placeholder: '複数行OK（部署・SNSリンク・営業時間・振込先など色々まとめられます）'
    }
  ];

  var INVALID_KEY_CHARS = /[\s#@＠\[\]+\-*\/×÷()（）=、。！？「」『』【】<>：；，．]/g;

  function normalizePersonaKey(rawKey) {
    var str = String(rawKey || '').trim().replace(/^[@＠#]+/, '');
    var cleaned = str.replace(INVALID_KEY_CHARS, '').slice(0, MAX_KEY_LEN);
    return cleaned ? '@' + cleaned : '';
  }

  function getSlotSpecById(entryId) {
    for (var i = 0; i < FIXED_PERSONA_FIELDS.length; i++) {
      if (FIXED_PERSONA_FIELDS[i].id === entryId) {
        return FIXED_PERSONA_FIELDS[i];
      }
    }
    return null;
  }

  function getFieldSpec(rawKey) {
    var norm = normalizePersonaKey(rawKey);
    for (var i = 0; i < FIXED_PERSONA_FIELDS.length; i++) {
      if (FIXED_PERSONA_FIELDS[i].key === norm) {
        return FIXED_PERSONA_FIELDS[i];
      }
    }
    return null;
  }

  function isFixedPersonaKey(rawKey) {
    return Boolean(getFieldSpec(rawKey));
  }

  function findEntryByKey(persona, rawKey) {
    if (!persona || !Array.isArray(persona.entries)) return null;
    var norm = normalizePersonaKey(rawKey);
    if (!norm) return null;
    for (var i = 0; i < persona.entries.length; i++) {
      if (persona.entries[i].key === norm) {
        return persona.entries[i];
      }
    }
    return null;
  }

  function makeId(prefix) {
    return prefix + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  }

  function createDefaultEntries() {
    var out = [];
    for (var i = 0; i < FIXED_PERSONA_FIELDS.length; i++) {
      var spec = FIXED_PERSONA_FIELDS[i];
      out.push({
        id: spec.id,
        key: spec.key,
        value: ''
      });
    }
    return out;
  }

  function getPlaceholderForKey(key, entryId) {
    var specByKey = getFieldSpec(key);
    if (specByKey) return specByKey.placeholder;
    var specById = entryId ? getSlotSpecById(entryId) : null;
    if (specById && specById.multiline) return specById.placeholder;
    return '反映するテキストを入力';
  }

  function createDefaultPersona(id, name) {
    return {
      id: id || 'persona_default',
      name: String(name || 'マイペルソナ1').trim().slice(0, MAX_PERSONA_NAME) || 'マイペルソナ1',
      entries: createDefaultEntries()
    };
  }

  function createDefaultState() {
    var first = createDefaultPersona('persona_default', 'マイペルソナ1');
    return {
      activePersonaId: first.id,
      personas: [first]
    };
  }

  function sanitizeEntries(rawEntries) {
    var byId = Object.create(null);
    var byDefaultKey = Object.create(null);
    var legacyOrgParts = [];

    if (Array.isArray(rawEntries)) {
      for (var i = 0; i < rawEntries.length; i++) {
        var item = rawEntries[i];
        if (!item || typeof item !== 'object') continue;
        var normKey = normalizePersonaKey(item.key);
        var rawVal = item.value !== undefined && item.value !== null ? String(item.value) : '';
        var itemId = typeof item.id === 'string' ? item.id.trim() : '';

        if (itemId && getSlotSpecById(itemId) && !byId[itemId]) {
          byId[itemId] = { key: normKey, value: rawVal };
          continue;
        }
        if (!normKey) continue;
        if (normKey === '@会社名' || normKey === '@部署・役職') {
          if (rawVal.trim()) legacyOrgParts.push(rawVal.trim());
          continue;
        }
        if (getFieldSpec(normKey) && !byDefaultKey[normKey]) {
          byDefaultKey[normKey] = { key: normKey, value: rawVal };
        }
      }
    }

    var out = [];
    var usedKeys = Object.create(null);
    for (var f = 0; f < FIXED_PERSONA_FIELDS.length; f++) {
      var spec = FIXED_PERSONA_FIELDS[f];
      var matched = byId[spec.id] || byDefaultKey[spec.key] || null;
      var candidateKey = matched && matched.key ? matched.key : spec.key;
      if (!candidateKey || usedKeys[candidateKey]) {
        candidateKey = !usedKeys[spec.key] ? spec.key : '@' + spec.label + (f + 1);
      }
      usedKeys[candidateKey] = true;

      var val = matched ? matched.value : '';
      if (spec.id === 'pf_org' && !String(val || '').trim() && legacyOrgParts.length > 0) {
        val = legacyOrgParts.join(' ');
      }
      out.push({
        id: spec.id,
        key: candidateKey,
        value: String(val || '').slice(0, spec.maxLen || MAX_VALUE_LEN)
      });
    }
    return out;
  }

  function sanitizePersona(raw, idx) {
    if (!raw || typeof raw !== 'object') {
      return createDefaultPersona('persona_' + (idx + 1), 'マイペルソナ' + (idx + 1));
    }
    var id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : 'persona_' + (idx + 1);
    var name = String(raw.name || '').trim().slice(0, MAX_PERSONA_NAME) || 'マイペルソナ' + (idx + 1);
    var entries = sanitizeEntries(raw.entries);
    return {
      id: id,
      name: name,
      entries: entries
    };
  }

  function sanitizeState(raw) {
    if (!raw || typeof raw !== 'object' || !Array.isArray(raw.personas) || raw.personas.length === 0) {
      return createDefaultState();
    }
    var personas = [];
    var seenIds = Object.create(null);
    for (var i = 0; i < raw.personas.length && personas.length < HARD_MAX_PERSONAS; i++) {
      var p = sanitizePersona(raw.personas[i], i);
      if (seenIds[p.id]) {
        p.id = p.id + '_' + (i + 1);
      }
      seenIds[p.id] = true;
      personas.push(p);
    }
    if (personas.length === 0) {
      return createDefaultState();
    }
    var activeId = typeof raw.activePersonaId === 'string' && seenIds[raw.activePersonaId]
      ? raw.activePersonaId
      : personas[0].id;
    return {
      activePersonaId: activeId,
      personas: personas
    };
  }

  function loadState(storage) {
    if (!storage) return createDefaultState();
    return sanitizeState(storage.get(STORAGE_KEY, null));
  }

  function saveState(storage, state) {
    var safe = sanitizeState(state);
    if (storage) {
      storage.set(STORAGE_KEY, safe);
    }
    return safe;
  }

  function getActivePersona(state) {
    var safe = sanitizeState(state);
    for (var i = 0; i < safe.personas.length; i++) {
      if (safe.personas[i].id === safe.activePersonaId) {
        return safe.personas[i];
      }
    }
    return safe.personas[0];
  }

  function getActivePersonaMap(state) {
    var active = getActivePersona(state);
    var map = Object.create(null);
    for (var i = 0; i < active.entries.length; i++) {
      var e = active.entries[i];
      if (e.key && String(e.value || '').trim() !== '') {
        map[e.key] = String(e.value);
      }
    }
    return map;
  }

  function getActivePersonaEntries(state) {
    var active = getActivePersona(state);
    return active.entries.slice();
  }

  function countFilledEntries(persona) {
    if (!persona || !Array.isArray(persona.entries)) return 0;
    var count = 0;
    for (var i = 0; i < persona.entries.length; i++) {
      if (persona.entries[i].key && String(persona.entries[i].value || '').trim() !== '') {
        count += 1;
      }
    }
    return count;
  }

  function resolveMaxPersonas(maxPersonas) {
    var n = parseInt(maxPersonas, 10);
    if (!Number.isFinite(n) || n < 1) return DEFAULT_MAX_PERSONAS;
    return Math.min(HARD_MAX_PERSONAS, n);
  }

  function setActivePersona(state, personaId) {
    var safe = sanitizeState(state);
    for (var i = 0; i < safe.personas.length; i++) {
      if (safe.personas[i].id === personaId) {
        return {
          activePersonaId: personaId,
          personas: safe.personas
        };
      }
    }
    return safe;
  }

  function addPersona(state, name, maxPersonas) {
    var safe = sanitizeState(state);
    var limit = resolveMaxPersonas(maxPersonas);
    if (safe.personas.length >= limit) {
      var requiresUpgrade = limit < HARD_MAX_PERSONAS;
      return {
        ok: false,
        requiresUpgrade: requiresUpgrade,
        error: requiresUpgrade
          ? '無料プランではペルソナは' + limit + '件までです（Proプランで最大' + HARD_MAX_PERSONAS + '件まで拡張予定）'
          : 'ペルソナは最大' + HARD_MAX_PERSONAS + '件までです',
        state: safe
      };
    }
    var trimmed = String(name || '').trim().slice(0, MAX_PERSONA_NAME);
    var finalName = trimmed || 'マイペルソナ' + (safe.personas.length + 1);
    var created = createDefaultPersona(makeId('persona'), finalName);
    var nextPersonas = safe.personas.concat([created]);
    return {
      ok: true,
      persona: created,
      state: {
        activePersonaId: created.id,
        personas: nextPersonas
      }
    };
  }

  function renamePersona(state, personaId, newName) {
    var safe = sanitizeState(state);
    var trimmed = String(newName || '').trim().slice(0, MAX_PERSONA_NAME);
    if (!trimmed) {
      return { ok: false, error: 'ペルソナ名を入力してください', state: safe };
    }
    var next = safe.personas.map(function (p) {
      if (p.id !== personaId) return p;
      return { id: p.id, name: trimmed, entries: p.entries };
    });
    return {
      ok: true,
      state: {
        activePersonaId: safe.activePersonaId,
        personas: next
      }
    };
  }

  function deletePersona(state, personaId) {
    var safe = sanitizeState(state);
    if (safe.personas.length <= 1) {
      return { ok: false, error: '最後の1件のペルソナは削除できません', state: safe };
    }
    var next = safe.personas.filter(function (p) {
      return p.id !== personaId;
    });
    var nextActive = safe.activePersonaId === personaId ? next[0].id : safe.activePersonaId;
    return {
      ok: true,
      state: {
        activePersonaId: nextActive,
        personas: next
      }
    };
  }

  function updatePersonaEntries(state, personaId, entries) {
    var safe = sanitizeState(state);
    var cleaned = sanitizeEntries(entries);
    var next = safe.personas.map(function (p) {
      if (p.id !== personaId) return p;
      return { id: p.id, name: p.name, entries: cleaned };
    });
    return {
      activePersonaId: safe.activePersonaId,
      personas: next
    };
  }

  function renamePersonaFieldKey(state, personaId, entryId, newRawKey) {
    var safe = sanitizeState(state);
    var spec = getSlotSpecById(entryId);
    if (!spec) {
      return { ok: false, error: '対象のペルソナ枠が見つかりません', state: safe };
    }
    var normKey = normalizePersonaKey(newRawKey);
    var restoredDefault = false;
    if (!normKey) {
      normKey = spec.key;
      restoredDefault = true;
    }

    var targetPersona = null;
    for (var i = 0; i < safe.personas.length; i++) {
      if (safe.personas[i].id === personaId) {
        targetPersona = safe.personas[i];
        break;
      }
    }
    if (!targetPersona) {
      return { ok: false, error: 'ペルソナが見つかりません', state: safe };
    }

    for (var j = 0; j < targetPersona.entries.length; j++) {
      if (targetPersona.entries[j].id !== entryId && targetPersona.entries[j].key === normKey) {
        return { ok: false, error: normKey + ' は既に別の項目で使われています', state: safe };
      }
    }

    var nextPersonas = safe.personas.map(function (p) {
      if (p.id !== personaId) return p;
      var entries = p.entries.map(function (e) {
        if (e.id !== entryId) return e;
        return { id: e.id, key: normKey, value: e.value };
      });
      return { id: p.id, name: p.name, entries: entries };
    });

    return {
      ok: true,
      key: normKey,
      restoredDefault: restoredDefault,
      state: {
        activePersonaId: safe.activePersonaId,
        personas: nextPersonas
      }
    };
  }

  function updatePersonaFieldValue(state, personaId, keyOrId, value) {
    var safe = sanitizeState(state);
    var normKey = normalizePersonaKey(keyOrId);
    var updated = false;

    var nextPersonas = safe.personas.map(function (p) {
      if (p.id !== personaId) return p;
      var entries = p.entries.map(function (e) {
        if (e.id === keyOrId || (normKey && e.key === normKey)) {
          var spec = getSlotSpecById(e.id);
          var maxLen = spec && spec.maxLen ? spec.maxLen : MAX_VALUE_LEN;
          updated = true;
          return { id: e.id, key: e.key, value: String(value || '').slice(0, maxLen) };
        }
        return e;
      });
      return { id: p.id, name: p.name, entries: entries };
    });

    if (!updated) {
      return {
        ok: false,
        error: 'この @項目 は現在のペルソナ7枠に登録されていません',
        state: safe
      };
    }

    return {
      ok: true,
      state: {
        activePersonaId: safe.activePersonaId,
        personas: nextPersonas
      }
    };
  }

  function detectPersonaMatches(text, state) {
    var haystack = String(text || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    if (!haystack) return [];
    var safe = sanitizeState(state);
    var active = getActivePersona(safe);
    var ordered = [active];
    for (var i = 0; i < safe.personas.length; i++) {
      if (safe.personas[i].id !== active.id) {
        ordered.push(safe.personas[i]);
      }
    }

    var matches = [];
    var seenKeys = Object.create(null);
    for (var p = 0; p < ordered.length; p++) {
      var persona = ordered[p];
      for (var e = 0; e < persona.entries.length; e++) {
        var entry = persona.entries[e];
        var val = String(entry.value || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
        if (!val || !entry.key) continue;
        if (seenKeys[entry.key]) continue;
        if (haystack.indexOf(val) !== -1) {
          seenKeys[entry.key] = true;
          matches.push({
            key: entry.key,
            label: entry.key.replace(/^@/, ''),
            personaName: persona.name
          });
        }
      }
    }
    return matches;
  }

  root.PersonaStore = {
    STORAGE_KEY: STORAGE_KEY,
    HARD_MAX_PERSONAS: HARD_MAX_PERSONAS,
    DEFAULT_MAX_PERSONAS: DEFAULT_MAX_PERSONAS,
    MAX_PERSONA_NAME: MAX_PERSONA_NAME,
    MAX_KEY_LEN: MAX_KEY_LEN,
    MAX_VALUE_LEN: MAX_VALUE_LEN,
    FIXED_PERSONA_FIELDS: FIXED_PERSONA_FIELDS,
    normalizePersonaKey: normalizePersonaKey,
    getSlotSpecById: getSlotSpecById,
    getFieldSpec: getFieldSpec,
    isFixedPersonaKey: isFixedPersonaKey,
    findEntryByKey: findEntryByKey,
    getPlaceholderForKey: getPlaceholderForKey,
    createDefaultPersona: createDefaultPersona,
    createDefaultState: createDefaultState,
    sanitizeState: sanitizeState,
    loadState: loadState,
    saveState: saveState,
    getActivePersona: getActivePersona,
    getActivePersonaMap: getActivePersonaMap,
    getActivePersonaEntries: getActivePersonaEntries,
    countFilledEntries: countFilledEntries,
    setActivePersona: setActivePersona,
    addPersona: addPersona,
    renamePersona: renamePersona,
    deletePersona: deletePersona,
    updatePersonaEntries: updatePersonaEntries,
    renamePersonaFieldKey: renamePersonaFieldKey,
    updatePersonaFieldValue: updatePersonaFieldValue,
    detectPersonaMatches: detectPersonaMatches
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
