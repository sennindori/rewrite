(function (root) {
  'use strict';

  var TAB_HEADER_RE = /^===\s*タブ:\s*(.+?)\s*===$/;
  var EXT_HEADER_RE = /^===\s*拡張([1-3])\s*===$/;
  var SLOT_HEADER_RE = /^\[([1-9])\](?:\s+(.*))?$/;

  function getSlotsPerTab() {
    return root.TemplatesStore && root.TemplatesStore.MY_SLOTS_PER_TAB
      ? root.TemplatesStore.MY_SLOTS_PER_TAB
      : (root.TemplatesStore && root.TemplatesStore.SLOTS_PER_TAB ? root.TemplatesStore.SLOTS_PER_TAB : 9);
  }

  function exportAllToText(tabs, extModules) {
    var chunks = [];
    var list = Array.isArray(tabs) ? tabs : [];

    for (var i = 0; i < list.length; i++) {
      var tab = list[i];
      var lines = ['=== タブ: ' + String(tab.name || '').trim() + ' ==='];
      var hasAny = false;
      var slots = Array.isArray(tab.slots) ? tab.slots : [];
      for (var s = 0; s < slots.length; s++) {
        var slot = slots[s] || { label: '', text: '' };
        var label = String(slot.label || '').trim();
        var text = String(slot.text || '');
        if (!label && !text.trim()) continue;
        hasAny = true;
        lines.push(label ? '[' + (s + 1) + '] ' + label : '[' + (s + 1) + ']');
        if (text) {
          lines.push(text);
        }
        lines.push('');
      }
      if (!hasAny) {
        lines.push('（未登録）');
      } else {
        while (lines.length > 1 && lines[lines.length - 1] === '') {
          lines.pop();
        }
      }
      chunks.push(lines.join('\n'));
    }

    if (extModules && typeof extModules === 'object') {
      for (var m = 1; m <= 3; m++) {
        var mod = extModules['module' + m];
        if (mod && (mod.enabled || mod.type)) {
          chunks.push('=== 拡張' + m + ' ===\n' + JSON.stringify(mod));
        }
      }
    }

    return chunks.join('\n\n');
  }

  function makeBlankSlots() {
    var slots = [];
    var count = getSlotsPerTab();
    for (var i = 0; i < count; i++) {
      slots.push({ label: '', text: '' });
    }
    return slots;
  }

  function trimBlankLines(lines) {
    var start = 0;
    var end = lines.length;
    while (start < end && lines[start].trim() === '') start += 1;
    while (end > start && lines[end - 1].trim() === '') end -= 1;
    return lines.slice(start, end).join('\n');
  }

  function importFromText(rawText) {
    var normalized = String(rawText || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    var lines = normalized.split('\n');

    var tabs = [];
    var extRaw = {};
    var currentTab = null;
    var currentSlotIdx = -1;
    var currentSlotLines = [];
    var currentExtNum = null;
    var currentExtLines = [];

    function flushSlot() {
      if (currentTab && currentSlotIdx >= 0) {
        var maxText = root.TemplatesStore && root.TemplatesStore.MAX_SLOT_TEXT ? root.TemplatesStore.MAX_SLOT_TEXT : 1000;
        currentTab.slots[currentSlotIdx].text = trimBlankLines(currentSlotLines).slice(0, maxText);
      }
      currentSlotIdx = -1;
      currentSlotLines = [];
    }

    function flushExt() {
      if (currentExtNum !== null) {
        var jsonStr = trimBlankLines(currentExtLines);
        if (jsonStr) {
          try {
            extRaw['module' + currentExtNum] = JSON.parse(jsonStr);
          } catch (_err) {
            // Ignore malformed ext JSON safely
          }
        }
      }
      currentExtNum = null;
      currentExtLines = [];
    }

    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      var trimmed = line.trim();

      var tabMatch = TAB_HEADER_RE.exec(trimmed);
      if (tabMatch) {
        flushSlot();
        flushExt();
        currentTab = {
          id: 'tab-imp-' + (tabs.length + 1) + '-' + Date.now(),
          name: tabMatch[1].trim().slice(0, 14),
          slots: makeBlankSlots()
        };
        tabs.push(currentTab);
        continue;
      }

      var extMatch = EXT_HEADER_RE.exec(trimmed);
      if (extMatch) {
        flushSlot();
        flushExt();
        currentTab = null;
        currentExtNum = Number(extMatch[1]);
        continue;
      }

      if (currentExtNum !== null) {
        currentExtLines.push(line);
        continue;
      }

      var slotMatch = SLOT_HEADER_RE.exec(trimmed);
      if (slotMatch) {
        flushSlot();
        if (!currentTab) {
          currentTab = {
            id: 'tab-imp-' + (tabs.length + 1) + '-' + Date.now(),
            name: '取込タブ1',
            slots: makeBlankSlots()
          };
          tabs.push(currentTab);
        }
        currentSlotIdx = Number(slotMatch[1]) - 1;
        currentTab.slots[currentSlotIdx].label = String(slotMatch[2] || '').trim().slice(0, 20);
        currentSlotLines = [];
        continue;
      }

      if (currentSlotIdx >= 0) {
        currentSlotLines.push(line);
      } else if (trimmed === '（未登録）') {
        // Placeholder line for empty tab; safely ignored outside slot body
      }
    }

    flushSlot();
    flushExt();

    var slotCount = 0;
    for (var t = 0; t < tabs.length; t++) {
      for (var s = 0; s < tabs[t].slots.length; s++) {
        if (tabs[t].slots[s].label || tabs[t].slots[s].text) {
          slotCount += 1;
        }
      }
    }

    var extKeys = Object.keys(extRaw);
    return {
      tabs: tabs,
      extModules: extKeys.length > 0 ? extRaw : null,
      summary: {
        tabCount: tabs.length,
        slotCount: slotCount,
        extCount: extKeys.length
      }
    };
  }

  function mergeImportedData(currentTabs, currentExt, parsed, mode, maxTabs) {
    var limit = maxTabs || 10;
    var nextExt = currentExt;
    if (parsed.extModules) {
      var mergedExt = {
        module1: parsed.extModules.module1 || (currentExt && currentExt.module1) || { type: '', enabled: false, config: {}, items: [] },
        module2: parsed.extModules.module2 || (currentExt && currentExt.module2) || { type: '', enabled: false, config: {}, items: [] },
        module3: parsed.extModules.module3 || (currentExt && currentExt.module3) || { type: '', enabled: false, config: {}, items: [] }
      };
      nextExt = root.TemplatesStore ? root.TemplatesStore.sanitizeExtModules(mergedExt) : mergedExt;
    }

    if (!parsed.tabs || parsed.tabs.length === 0) {
      if (parsed.extModules) {
        return { ok: true, tabs: currentTabs, extModules: nextExt, addedTabs: 0 };
      }
      return { ok: false, error: '取り込めるタブや座文が見つかりませんでした。', tabs: currentTabs, extModules: currentExt };
    }

    if (mode === 'replace') {
      var replaced = parsed.tabs.slice(0, limit);
      return {
        ok: true,
        tabs: replaced,
        activeTabId: replaced[0].id,
        extModules: nextExt,
        addedTabs: replaced.length
      };
    }

    // Append mode
    var available = Math.max(0, limit - currentTabs.length);
    if (available === 0) {
      return {
        ok: false,
        error: 'タブ数が上限（' + limit + '個）に達しています。不要なタブを削除するか「置換」を選んでください。',
        tabs: currentTabs,
        extModules: currentExt
      };
    }
    var toAdd = parsed.tabs.slice(0, available);
    return {
      ok: true,
      tabs: currentTabs.concat(toAdd),
      activeTabId: toAdd[0].id,
      extModules: nextExt,
      addedTabs: toAdd.length,
      truncated: parsed.tabs.length > available
    };
  }

  root.TextIO = {
    exportAllToText: exportAllToText,
    importFromText: importFromText,
    mergeImportedData: mergeImportedData
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
