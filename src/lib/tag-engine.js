(function (root) {
  'use strict';

  var WEEKDAYS_JA = ['日', '月', '火', '水', '木', '金', '土'];
  var MAX_UNIQUE_TAGS = 30;
  var MAX_CHOICE_OPTIONS = 20;

  var CORP_TYPES = ['株式会社', '有限会社', '合同会社', '一般社団法人'];
  var GREETING_CHOICES = {
    default: ['おはようございます', 'お疲れ様です', 'こんにちは', 'こんばんは'],
    external: ['おはようございます。いつも大変お世話になっております。', 'いつも大変お世話になっております。', '平素より大変お世話になっております。'],
    casual: ['おはよう！', 'こんにちは！', 'こんばんは！', 'お疲れさま！']
  };

  var RESERVED_TAG_CATEGORIES = ['自由入力', '挨拶＆選択', '日時', '計算', 'その他'];

  var RESERVED_TAG_CATALOG = [
    // 自由入力
    { id: 'var', category: '自由入力', label: '自由入力ジェム', example: '#担当者', desc: '任意の #ジェム名 で入力欄と履歴チップを生成' },
    { id: 'number', category: '自由入力', label: '数値テンキー＆ステッパー', example: '#金額[数:1000,100]', desc: '数値テンキー＋−/＋ボタン（第2引数で増減幅を指定可：例 [数:1000,100]・[数:+10]）' },
    { id: 'num_comma', category: '自由入力', label: '3桁カンマ整形の数値入力', example: '#金額[桁]', desc: '入力した数値を自動で3桁カンマ区切りに整形' },
    // 挨拶＆選択
    { id: 'greeting', category: '挨拶＆選択', label: '自動あいさつ（標準・社内）', example: '#挨拶', desc: '時間帯で「おはようございます／お疲れ様です」を切替' },
    { id: 'greeting_ext', category: '挨拶＆選択', label: '自動あいさつ（社外・敬語）', example: '#挨拶[社外]', desc: '社外向けの丁寧な書き出しを時間帯で自動切替' },
    { id: 'greeting_casual', category: '挨拶＆選択', label: '自動あいさつ（カジュアル）', example: '#挨拶[カジュアル]', desc: '朝昼夜で「おはよう！／こんにちは！／こんばんは！」を切替' },
    { id: 'choice', category: '挨拶＆選択', label: '単一タップ選択肢（1択）', example: '#確認/承認/差戻し', desc: '/ で区切ると1つ選ぶタップボタンを自動生成' },
    { id: 'choice_named', category: '挨拶＆選択', label: '名前付き選択（1択・#条件連携）', example: '#状態[破損あり/破損なし]', desc: '見出しを #状態 にして1択化。#条件[#状態=破損あり:...] や #状態 の再利用に対応' },
    { id: 'multi', category: '挨拶＆選択', label: '複数選択（・区切り）', example: '#複数[発熱/咳/鼻水/のど痛]', desc: '複数タップした項目を「・」で自動結合' },
    { id: 'multi_sep', category: '挨拶＆選択', label: '複数選択（区切り文字指定）', example: '#複数[電話/メール/連絡帳][、]', desc: '[、] や [改行] でつなぎ文字を自由に指定' },
    { id: 'optional', category: '挨拶＆選択', label: '任意ブロック（空欄時消去）', example: '#任意[・備考：#備考]', desc: '中のジェムが未入力なら行ごと綺麗に省略' },
    { id: 'cond', category: '挨拶＆選択', label: '条件分岐（一致 =）', example: '#条件[#状態=破損あり:至急、代替品を手配します。]', desc: 'ジェムの値が一致したときだけ文章を出力' },
    { id: 'cond_ne', category: '挨拶＆選択', label: '条件分岐（不一致 !=）', example: '#条件[#状態!=完了:引き続き対応いたします。]', desc: '指定した値以外のときに文章を出力' },
    // 日時
    { id: 'today', category: '日時', label: '今日の日付', example: '#今日', desc: '今日の日付を自動挿入（カレンダー変更可）' },
    { id: 'today_fmt', category: '日時', label: '日付書式指定（西暦・曜日）', example: '#今日[M/D(W)]', desc: 'YYYY/YY/MM/M/DD/D/dddd/W で書式指定' },
    { id: 'today_wareki', category: '日時', label: '和暦・曜日フォーマット', example: '#今日[GGEE年M月D日(dddd)]', desc: '令和・平成・昭和の和暦と曜日を自動出力' },
    { id: 'yesterday', category: '日時', label: '昨日の日付', example: '#昨日', desc: '昨日の日付を自動挿入' },
    { id: 'tomorrow', category: '日時', label: '明日の日付', example: '#明日', desc: '明日の日付を自動挿入' },
    { id: 'date_day_shift', category: '日時', label: '日付シフト（±日数）', example: '#今日+7[M/D(W)]', desc: '#今日+7 や #今日-3 など前後日数を自動計算' },
    { id: 'date_biz_shift', category: '日時', label: '営業日シフト（土日除外）', example: '#今日+3営業日[M/D(W)]', desc: '土日を自動で飛ばして営業日後を算出' },
    { id: 'month_end', category: '日時', label: '今月末の日付', example: '#今月末[YYYY/MM/DD(W)]', desc: '今月の最終日を自動で算出（うるう年対応）' },
    { id: 'next_month_end', category: '日時', label: '来月末の日付', example: '#来月末[YYYY/MM/DD(W)]', desc: '翌月の最終日を自動で算出' },
    { id: 'date_diff', category: '日時', label: '日付の差分（日数計算）', example: '#今日2-#今日1[+1]', desc: '2つの日付の日数差を算出（[+1]で両端含む）' },
    { id: 'time', category: '日時', label: '現在時刻（HH:mm）', example: '#時刻', desc: 'HH:mm 形式で現在時刻を挿入（ピッカー調整可）' },
    { id: 'time_fmt', category: '日時', label: '時刻フォーマット指定', example: '#時刻[H時m分]', desc: 'HH/H/mm/m で日本語時刻などへ書式指定' },
    { id: 'time_shift', category: '日時', label: '時刻シフト（±分）', example: '#時刻+30', desc: '指定時刻から±分シフトした時刻を自動算出' },
    { id: 'hour', category: '日時', label: '時間（1〜24時）', example: '#〇〇時', desc: '1〜24時から選択（#〇〇時1, #〇〇時2 で複数可）' },
    { id: 'hour_shift', category: '日時', label: '時間シフト（±時間）', example: '#〇〇時+2', desc: '選んだ時間から±時間シフトした時間を算出' },
    { id: 'time_diff', category: '日時', label: '経過時間の自動計算', example: '#〇〇時1-#〇〇時2', desc: '2つの時刻・時間の差を「3時間」等で出力' },
    // 計算
    { id: 'assign', category: '計算', label: '四則演算＆結果の代入・再利用', example: '#単価*#数量=#小計[桁]', desc: '+ - * / × ÷ () の計算と #小計 への保存・再利用' },
    { id: 'tax', category: '計算', label: '消費税の自動計算（10%）', example: '#単価*#数量=#消費税[桁]', desc: '既定10%切捨で税額を計算し #消費税 に記憶' },
    { id: 'tax_reduced', category: '計算', label: '軽減税率8%・端数指定', example: '#小計=#消費税[軽減,桁]', desc: '食品等の8%や [切り上げ] [四捨五入] に対応' },
    { id: 'tax_total', category: '計算', label: '税込合計の自動計算', example: '#単価*#数量+#消費税[桁]', desc: '記憶した #消費税 を加算して税込合計を算出' },
    { id: 'split_round', category: '計算', label: '割勘・小数桁丸め', example: '#合計/#人数[0,桁]', desc: '[0,桁] で整数丸め、[0.00] で小数2桁まで整形' },
    // その他
    { id: 'corp', category: 'その他', label: '法人格（前株・後株切替）', example: '#法人格 #会社名', desc: '株式会社等を選び、会社名の前・後を1タップ切替' },
    { id: 'location', category: 'その他', label: '現在地（GPS／地図URL）', example: '#現在地', desc: 'GPS取得または場所名からGoogleマップURLを生成' },
    { id: 'persona', category: 'その他', label: 'ペルソナ自動反映（7項目）', example: '@氏名', desc: '@氏名/@所属/@住所/@メール/@電話番号/@活動名/@署名 を自動反映' },
    { id: 'escape_hash', category: 'その他', label: 'SNSハッシュタグ保護（##）', example: '##推し活', desc: '## でジェム展開せず文字の「#」をそのまま出力' },
    { id: 'escape_at', category: 'その他', label: 'メンション・ID保護（@@）', example: '@@rewrite_app', desc: '@@ でペルソナ展開せず文字の「@」をそのまま出力' },
    { id: 'dynamic_hash', category: 'その他', label: '動的SNSハッシュタグ（###）', example: '###推し名', desc: '入力した語句の先頭に自動で「#」を付けて出力' }
  ];

  function pad2(num) {
    var n = Math.floor(Math.abs(num));
    return n < 10 ? '0' + n : String(n);
  }

  function toHalfWidthNumeric(str) {
    return String(str || '')
      .replace(/[０-９]/g, function (c) {
        return String.fromCharCode(c.charCodeAt(0) - 0xfee0);
      })
      .replace(/，/g, ',')
      .replace(/．/g, '.')
      .replace(/＋/g, '+')
      .replace(/－/g, '-')
      .replace(/ー/g, '-')
      .replace(/×/g, '*')
      .replace(/÷/g, '/')
      .replace(/（/g, '(')
      .replace(/）/g, ')')
      .replace(/％/g, '%');
  }

  function parseNumericInput(val) {
    if (typeof val === 'number') {
      return Number.isFinite(val) ? val : NaN;
    }
    var cleaned = toHalfWidthNumeric(val).replace(/,/g, '').replace(/\s+/g, '');
    if (!cleaned) {
      return NaN;
    }
    var n = Number(cleaned);
    return Number.isFinite(n) ? n : NaN;
  }

  function getJapaneseEra(date) {
    var y = date.getFullYear();
    var m = date.getMonth() + 1;
    var d = date.getDate();
    var ymd = y * 10000 + m * 100 + d;
    if (ymd >= 20190501) return { name: '令和', initial: 'R', year: y - 2018 };
    if (ymd >= 19890108) return { name: '平成', initial: 'H', year: y - 1988 };
    if (ymd >= 19261225) return { name: '昭和', initial: 'S', year: y - 1925 };
    return { name: '西暦', initial: 'AD', year: y };
  }

  function toIsoDateString(date) {
    return date.getFullYear() + '-' + pad2(date.getMonth() + 1) + '-' + pad2(date.getDate());
  }

  function parseIsoDateString(str, fallbackDate) {
    var m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(str || '').trim());
    if (!m) {
      return fallbackDate ? new Date(fallbackDate.getTime()) : new Date();
    }
    return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  }

  function addDays(baseDate, offsetDays) {
    var d = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate());
    d.setDate(d.getDate() + offsetDays);
    return d;
  }

  function addBusinessDays(baseDate, offsetDays) {
    var d = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate());
    var remaining = Math.abs(offsetDays);
    var dir = offsetDays >= 0 ? 1 : -1;
    while (remaining > 0) {
      d.setDate(d.getDate() + dir);
      var dow = d.getDay();
      if (dow !== 0 && dow !== 6) {
        remaining -= 1;
      }
    }
    return d;
  }

  function getMonthEndDate(baseDate, monthOffset) {
    return new Date(baseDate.getFullYear(), baseDate.getMonth() + 1 + (monthOffset || 0), 0);
  }

  function diffCalendarDays(dateA, dateB) {
    var utcA = Date.UTC(dateA.getFullYear(), dateA.getMonth(), dateA.getDate());
    var utcB = Date.UTC(dateB.getFullYear(), dateB.getMonth(), dateB.getDate());
    return Math.round((utcA - utcB) / 86400000);
  }

  function formatDate(date, pattern) {
    var fmt = pattern && String(pattern).trim() ? String(pattern) : 'YYYY年M月D日(W)';
    var y = date.getFullYear();
    var m = date.getMonth() + 1;
    var d = date.getDate();
    var w = WEEKDAYS_JA[date.getDay()];
    var era = getJapaneseEra(date);

    return fmt.replace(/YYYY|YY|GG|G|EE|E|MM|M|DD|D|dddd|ddd|W/g, function (tok) {
      switch (tok) {
        case 'YYYY': return String(y);
        case 'YY': return String(y).slice(-2);
        case 'GG': return era.name;
        case 'G': return era.initial;
        case 'EE': return pad2(era.year);
        case 'E': return String(era.year);
        case 'MM': return pad2(m);
        case 'M': return String(m);
        case 'DD': return pad2(d);
        case 'D': return String(d);
        case 'dddd': return w + '曜日';
        case 'ddd':
        case 'W': return w;
        default: return tok;
      }
    });
  }

  function formatDaysDiff(days, bracket) {
    var raw = String(bracket || '').trim();
    var inclusive = false;
    var numOnly = false;
    if (raw) {
      var parts = raw.split(/[,、\s]+/).filter(Boolean);
      for (var i = 0; i < parts.length; i++) {
        if (parts[i] === '+1' || parts[i] === '含む' || parts[i] === '両端') inclusive = true;
        if (parts[i] === 'd' || parts[i] === '数値' || parts[i] === '0') numOnly = true;
      }
    }
    var val = Math.abs(days) + (inclusive ? 1 : 0);
    return numOnly ? String(val) : val + '日間';
  }

  function getAutoGreeting(nowDate, styleBracket) {
    var now = nowDate || new Date();
    var h = now.getHours();
    var style = String(styleBracket || '').trim();
    if (style.indexOf('社外') !== -1 || style === 'external') {
      return h >= 5 && h < 11
        ? 'おはようございます。いつも大変お世話になっております。'
        : 'いつも大変お世話になっております。';
    }
    if (style.indexOf('カジュアル') !== -1 || style === 'casual') {
      if (h >= 5 && h < 11) return 'おはよう！';
      if (h >= 11 && h < 18) return 'こんにちは！';
      return 'こんばんは！';
    }
    if (h >= 5 && h < 11) return 'おはようございます';
    return 'お疲れ様です';
  }

  function getGreetingPresetOptions(styleBracket) {
    var style = String(styleBracket || '').trim();
    if (style.indexOf('社外') !== -1 || style === 'external') return GREETING_CHOICES.external;
    if (style.indexOf('カジュアル') !== -1 || style === 'casual') return GREETING_CHOICES.casual;
    return GREETING_CHOICES.default;
  }

  function parseNumberTagBracket(bracket) {
    if (!bracket) return null;
    var normalized = toHalfWidthNumeric(bracket).replace(/，/g, ',').replace(/＋/g, '+').trim();
    // Pattern A: [数:+100] or [数:,100] or [数::100] (step only, no default value)
    var stepOnly = /^数[:：](?:\+|[:：,]\s*\+?)(\d+(?:\.\d+)?)$/.exec(normalized);
    if (stepOnly) {
      var onlyStep = Number(stepOnly[1]);
      return {
        defaultValue: '',
        step: Number.isFinite(onlyStep) && onlyStep > 0 ? onlyStep : 1
      };
    }
    // Pattern B: [数] / [数:1000] / [数:1000:100] / [数:1000,100] / [数:1000,+100]
    var m = /^数(?:[:：](-?\d+(?:\.\d+)?)(?:\s*[:：,]\s*\+?(\d+(?:\.\d+)?))?)?$/.exec(normalized);
    if (!m) return null;
    var defVal = m[1] !== undefined ? m[1] : '';
    var step = 1;
    if (m[2] !== undefined) {
      var parsedStep = Number(m[2]);
      step = Number.isFinite(parsedStep) && parsedStep > 0 ? parsedStep : 1;
    } else if (defVal.indexOf('.') !== -1) {
      var decLen = defVal.split('.')[1].length;
      step = Math.pow(10, -decLen);
    }
    return {
      defaultValue: defVal,
      step: step
    };
  }

  function parseTimeString(str, fallbackDate) {
    var m = /^(\d{1,2}):(\d{1,2})$/.exec(String(str || '').trim());
    if (m) {
      var h = Math.max(0, Math.min(23, Number(m[1])));
      var min = Math.max(0, Math.min(59, Number(m[2])));
      return { hour: h, minute: min };
    }
    var ref = fallbackDate || new Date();
    return { hour: ref.getHours(), minute: ref.getMinutes() };
  }

  function formatTime(hour, minute, pattern) {
    var fmt = pattern && String(pattern).trim() ? String(pattern) : 'HH:mm';
    return fmt.replace(/HH|H|mm|m/g, function (tok) {
      switch (tok) {
        case 'HH': return pad2(hour);
        case 'H': return String(hour);
        case 'mm': return pad2(minute);
        case 'm': return String(minute);
        default: return tok;
      }
    });
  }

  function normalizeHour1To24(val, fallbackDate) {
    var n = parseInt(String(val || '').replace(/[^\d]/g, ''), 10);
    if (!Number.isFinite(n) || n < 1 || n > 24) {
      var ref = fallbackDate || new Date();
      var h = ref.getHours();
      return h === 0 ? 24 : h;
    }
    return n;
  }

  function formatHour(hour, pattern) {
    var fmt = pattern && String(pattern).trim() ? String(pattern) : 'H時';
    return fmt.replace(/HH|H/g, function (tok) {
      return tok === 'HH' ? pad2(hour) : String(hour);
    });
  }

  function formatDurationMinutes(diffMinutes, pattern) {
    var absMin = Math.abs(Math.round(diffMinutes));
    var sign = diffMinutes < 0 ? '-' : '';
    var hours = Math.floor(absMin / 60);
    var mins = absMin % 60;
    var fmt = pattern && String(pattern).trim() ? String(pattern).trim() : '';

    if (!fmt) {
      if (hours > 0 && mins > 0) return sign + hours + '時間' + mins + '分';
      if (hours > 0) return sign + hours + '時間';
      return sign + mins + '分';
    }

    if (fmt === 'H.d' || fmt === 'h') {
      var dec = Math.round((absMin / 60) * 100) / 100;
      return sign + String(dec);
    }

    var hasH = /H/.test(fmt);
    return sign + fmt.replace(/HH|H|mm|m/g, function (tok) {
      if (tok === 'HH') return pad2(hours);
      if (tok === 'H') return String(hours);
      if (tok === 'mm') return hasH ? pad2(mins) : pad2(absMin);
      if (tok === 'm') return hasH ? String(mins) : String(absMin);
      return tok;
    });
  }

  function extractNumericFormatFromBracket(bracket) {
    if (!bracket) return null;
    var parts = String(bracket).split(/[,、\s]+/).map(function (s) {
      return s.trim();
    }).filter(Boolean);
    var comma = false;
    var decimals = null;
    var hasFormat = false;

    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      if (p === '桁' || p === ',' || p === 'カンマ') {
        comma = true;
        hasFormat = true;
      } else if (/^0(?:\.(0+))?$/.test(p)) {
        var m = /^0(?:\.(0+))?$/.exec(p);
        decimals = m[1] ? m[1].length : 0;
        hasFormat = true;
      } else if (/^[,#]*0(?:\.(0+))?$/.test(p)) {
        if (p.indexOf(',') !== -1) comma = true;
        var m2 = /\.(0+)$/.exec(p);
        decimals = m2 ? m2[1].length : 0;
        hasFormat = true;
      }
    }

    if (!hasFormat) {
      if (String(bracket).indexOf('桁') !== -1 || String(bracket).indexOf(',') !== -1) {
        comma = true;
        hasFormat = true;
      }
    }

    return hasFormat ? { comma: comma, decimals: decimals } : null;
  }

  function parseTaxOptions(bracket) {
    var rate = 0.1;
    var rounding = 'floor';
    var numFormat = extractNumericFormatFromBracket(bracket);
    if (bracket) {
      var raw = toHalfWidthNumeric(bracket);
      var parts = raw.split(/[,、\s]+/).map(function (s) {
        return s.trim();
      }).filter(Boolean);
      for (var i = 0; i < parts.length; i++) {
        var p = parts[i];
        var lower = p.toLowerCase();
        if (p.indexOf('軽減') !== -1) {
          rate = 0.08;
        } else {
          var pm = /^(\d+(?:\.\d+)?)%$/.exec(p);
          if (pm) rate = Number(pm[1]) / 100;
        }
        if (p.indexOf('切り上げ') !== -1 || p.indexOf('切上') !== -1 || lower === 'ceil' || lower === 'up') {
          rounding = 'ceil';
        } else if (p.indexOf('四捨五入') !== -1 || lower === 'round') {
          rounding = 'round';
        } else if (p.indexOf('切り捨て') !== -1 || p.indexOf('切捨') !== -1 || lower === 'floor' || lower === 'down') {
          rounding = 'floor';
        }
      }
    }
    return { rate: rate, rounding: rounding, numFormat: numFormat };
  }

  function computeTax(baseAmount, bracket) {
    if (!Number.isFinite(baseAmount)) return NaN;
    var opts = parseTaxOptions(bracket);
    var raw = Math.round(baseAmount * opts.rate * 1e9) / 1e9;
    if (opts.rounding === 'ceil') return Math.ceil(raw);
    if (opts.rounding === 'round') return Math.round(raw);
    return Math.floor(raw);
  }

  function formatNumber(value, bracketOrFmt) {
    if (!Number.isFinite(value)) return '';
    var fmt =
      bracketOrFmt && typeof bracketOrFmt === 'object'
        ? bracketOrFmt
        : extractNumericFormatFromBracket(bracketOrFmt);

    var fixedStr;
    if (fmt && fmt.decimals !== null && fmt.decimals !== undefined) {
      fixedStr = value.toFixed(fmt.decimals);
    } else {
      var rounded = Math.round(value * 100) / 100;
      fixedStr = String(rounded);
    }

    if (fmt && fmt.comma) {
      var parts = fixedStr.split('.');
      parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
      return parts.join('.');
    }
    return fixedStr;
  }

  // Safe recursive-descent math parser (no eval / no Function)
  function evaluateSafeMathExpression(expr) {
    var src = toHalfWidthNumeric(expr).replace(/\s+/g, '');
    if (!src) return NaN;

    var tokens = [];
    var idx = 0;
    while (idx < src.length) {
      var ch = src[idx];
      if ((ch >= '0' && ch <= '9') || ch === '.') {
        var start = idx;
        var dotCount = 0;
        while (idx < src.length && ((src[idx] >= '0' && src[idx] <= '9') || src[idx] === '.')) {
          if (src[idx] === '.') dotCount += 1;
          idx += 1;
        }
        if (dotCount > 1) return NaN;
        var num = Number(src.slice(start, idx));
        if (!Number.isFinite(num)) return NaN;
        tokens.push({ type: 'num', value: num });
      } else if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '(' || ch === ')') {
        tokens.push({ type: 'op', value: ch });
        idx += 1;
      } else {
        return NaN;
      }
    }

    var pos = 0;
    function peek() { return pos < tokens.length ? tokens[pos] : null; }
    function consume() { return tokens[pos++]; }

    function parseExpr() {
      var left = parseTerm();
      while (peek() && peek().type === 'op' && (peek().value === '+' || peek().value === '-')) {
        var op = consume().value;
        var right = parseTerm();
        left = op === '+' ? left + right : left - right;
      }
      return left;
    }

    function parseTerm() {
      var left = parseUnary();
      while (peek() && peek().type === 'op' && (peek().value === '*' || peek().value === '/')) {
        var op = consume().value;
        var right = parseUnary();
        if (op === '/') {
          if (right === 0) return NaN;
          left = left / right;
        } else {
          left = left * right;
        }
      }
      return left;
    }

    function parseUnary() {
      if (peek() && peek().type === 'op' && (peek().value === '+' || peek().value === '-')) {
        var op = consume().value;
        var val = parseUnary();
        return op === '-' ? -val : val;
      }
      return parsePrimary();
    }

    function parsePrimary() {
      var tok = peek();
      if (!tok) return NaN;
      if (tok.type === 'num') {
        consume();
        return tok.value;
      }
      if (tok.type === 'op' && tok.value === '(') {
        consume();
        var inner = parseExpr();
        if (!peek() || peek().type !== 'op' || peek().value !== ')') return NaN;
        consume();
        return inner;
      }
      return NaN;
    }

    var result = parseExpr();
    if (pos !== tokens.length || !Number.isFinite(result)) return NaN;
    return result;
  }

  function classifyBaseTag(tagName, bracket) {
    if (/^(今日|昨日|明日)(\d*)$/.test(tagName)) {
      var dm = /^(今日|昨日|明日)(\d*)$/.exec(tagName);
      var offset = dm[1] === '昨日' ? -1 : dm[1] === '明日' ? 1 : 0;
      return { kind: 'date', key: tagName, base: dm[1], index: dm[2] || '', dayOffset: offset, monthEndOffset: null };
    }
    if (/^(今月末|来月末)(\d*)$/.test(tagName)) {
      var mm = /^(今月末|来月末)(\d*)$/.exec(tagName);
      return { kind: 'date', key: tagName, base: mm[1], index: mm[2] || '', dayOffset: 0, monthEndOffset: mm[1] === '来月末' ? 1 : 0 };
    }
    if (/^時刻(\d*)$/.test(tagName)) {
      return { kind: 'time', key: tagName, base: '時刻' };
    }
    if (/^(?:〇〇|○○)時(\d*)$/.test(tagName)) {
      return { kind: 'hour', key: tagName, base: '〇〇時' };
    }
    if (/^現在地(\d*)$/.test(tagName)) {
      return { kind: 'location', key: tagName, base: '現在地' };
    }
    if (tagName === '法人格') {
      return { kind: 'corp', key: '法人格', base: '法人格' };
    }
    if (/^挨拶(\d*)$/.test(tagName)) {
      var greetKey = bracket ? tagName + '[' + bracket + ']' : tagName;
      return { kind: 'greeting', key: greetKey, base: '挨拶', style: bracket || '' };
    }
    if (/^消費税(\d*)$/.test(tagName)) {
      return { kind: 'tax', key: tagName, base: '消費税' };
    }
    if (tagName.indexOf('/') !== -1) {
      var opts = tagName.split('/').map(function (s) { return s.trim(); }).filter(Boolean);
      if (opts.length >= 2) {
        return { kind: 'choice', key: tagName, options: opts.slice(0, MAX_CHOICE_OPTIONS) };
      }
    }
    var numSpec = parseNumberTagBracket(bracket);
    if (numSpec) {
      return { kind: 'number', key: tagName, defaultValue: numSpec.defaultValue, step: numSpec.step };
    }
    if (bracket && bracket.indexOf('/') !== -1 && !extractNumericFormatFromBracket(bracket)) {
      var namedOpts = bracket.split('/').map(function (s) { return s.trim(); }).filter(Boolean);
      if (namedOpts.length >= 2) {
        return { kind: 'choice', key: tagName, label: tagName, options: namedOpts.slice(0, MAX_CHOICE_OPTIONS), namedChoice: true };
      }
    }
    return { kind: 'var', key: tagName };
  }

  // Characters allowed in a single tag name (excluding whitespace, brackets, full-width parens, operators)
  var SINGLE_TAG_CORE = '[^\\s#\\[\\]\\+\\-\\*\\/×÷\\(\\)（）=、。！？「」『』【】<>：；，．]+';
  var PERSONA_TAG_CORE = '[^\\s#@＠\\[\\]\\+\\-\\*\\/×÷\\(\\)（）=、。！？「」『』【】<>：；，．]+';
  var CHOICE_TAG_CORE = '[^\\s#\\[\\]\\+\\-\\*×÷\\(\\)（）=、。！？「」『』【】<>：；，．]+(?:\\/[^\\s#\\[\\]\\+\\-\\*×÷\\(\\)（）=、。！？「」『』【】<>：；，．]+)+';
  var OPERAND_PATTERN = '(?:#' + SINGLE_TAG_CORE + '(?:\\[[^\\]]+\\])?|\\d+(?:\\.\\d+)?(?![^\\s#\\[\\]\\+\\-\\*\\/×÷\\(\\)（）=、。！？「」『』【】<>：；，．]))';
  var DATE_SHIFT_RE = '#(?:今日|昨日|明日)\\d*[+＋\\-－ー]\\d+(?:営業日)?(?:\\[[^\\]]+\\])?';
  var CALC_ATOM = '(?:\\(' + OPERAND_PATTERN + '(?:[+\\-*\\/×÷]' + OPERAND_PATTERN + ')*\\)|' + OPERAND_PATTERN + ')';
  var CALC_EXPR_RE =
    '(?:' +
      '\\(' + CALC_ATOM + '(?:[+\\-*\\/×÷]' + CALC_ATOM + ')+\\)(?:[+\\-*\\/×÷]' + CALC_ATOM + ')*(?:\\[[^\\]]+\\])?' +
      '|' +
      '#' + SINGLE_TAG_CORE + '(?:\\[[^\\]]+\\])?(?:[+\\-*\\/×÷]' + CALC_ATOM + ')+(?:\\[[^\\]]+\\])?' +
      '|' +
      '#' + SINGLE_TAG_CORE + '(?:\\[[^\\]]+\\])?(?:=#' + SINGLE_TAG_CORE + '(?:\\[[^\\]]+\\])?)+' +
    ')' +
    '(?:=#' + SINGLE_TAG_CORE + '(?:\\[[^\\]]+\\])?)*';

  var INLINE_TOKEN_REGEX = new RegExp(
    '(' +
      '##|@@' +
      '|' + DATE_SHIFT_RE +
      '|' + CALC_EXPR_RE +
      '|#' + CHOICE_TAG_CORE +
      '|#' + SINGLE_TAG_CORE + '(?:\\[[^\\]]+\\])?' +
      '|@' + PERSONA_TAG_CORE +
    ')',
    'g'
  );

  // Find matching closing bracket supporting nested [...]
  function findBalancedBracketEnd(str, openIdx) {
    var depth = 0;
    for (var i = openIdx; i < str.length; i++) {
      if (str[i] === '[') depth += 1;
      else if (str[i] === ']') {
        depth -= 1;
        if (depth === 0) return i;
      }
    }
    return -1;
  }

  function parseDateShiftToken(raw) {
    var m = /^#((?:今日|昨日|明日)\d*)([+＋\-－ー])(\d+)(営業日)?(?:\[([^\]]+)\])?$/.exec(raw);
    if (!m) return null;
    var baseInfo = classifyBaseTag(m[1], '');
    var delta = Number(m[3]) * (/[+＋]/.test(m[2]) ? 1 : -1);
    return {
      type: 'date_shift',
      raw: raw,
      baseInfo: baseInfo,
      delta: delta,
      business: Boolean(m[4]),
      bracket: m[5] || ''
    };
  }

  function parseCalcToken(raw) {
    var assignParts = raw.split(/=(?=#)/);
    var lhsWithBracket = assignParts[0];
    var assignments = [];

    for (var i = 1; i < assignParts.length; i++) {
      var am = /^#([^\s#\[\]+\-*\/×÷()（）=：；，．]+)(?:\[([^\]]+)\])?$/.exec(assignParts[i]);
      if (am) {
        var classified = classifyBaseTag(am[1], am[2] || '');
        assignments.push({
          raw: '=' + assignParts[i],
          key: am[1],
          kind: classified.kind,
          bracket: am[2] || ''
        });
      }
    }

    var lhsExpr = lhsWithBracket;
    var lhsBracket = '';

    var parenBracket = /^(.*\))\[([^\]]+)\]$/.exec(lhsExpr);
    if (parenBracket) {
      lhsExpr = parenBracket[1];
      lhsBracket = parenBracket[2];
    } else {
      var endBracket = /^(.*)\[([^\]]+)\]$/.exec(lhsExpr);
      if (endBracket) {
        lhsBracket = endBracket[2];
        lhsExpr = endBracket[1];
      }
    }

    var refs = [];
    var refRe = new RegExp('#(' + SINGLE_TAG_CORE + ')(?:\\[([^\\]]+)\\])?', 'g');
    var rm;
    while ((rm = refRe.exec(lhsExpr)) !== null) {
      var info = classifyBaseTag(rm[1], rm[2] || '');
      refs.push({
        raw: rm[0],
        key: rm[1],
        kind: info.kind,
        bracket: rm[2] || ''
      });
    }

    var effectiveBracket = lhsBracket;
    if (!effectiveBracket && assignments.length > 0) {
      for (var j = assignments.length - 1; j >= 0; j--) {
        if (assignments[j].bracket && extractNumericFormatFromBracket(assignments[j].bracket)) {
          effectiveBracket = assignments[j].bracket;
          break;
        }
      }
    }

    // 1. Date diff: #今日2-#今日1[+1]
    var dateDiffMatch = new RegExp('^#(' + SINGLE_TAG_CORE + ')\\s*[-－ー]\\s*#(' + SINGLE_TAG_CORE + ')$').exec(lhsExpr);
    if (dateDiffMatch) {
      var dLeft = classifyBaseTag(dateDiffMatch[1], '');
      var dRight = classifyBaseTag(dateDiffMatch[2], '');
      if (dLeft.kind === 'date' && dRight.kind === 'date') {
        return {
          type: 'calc',
          subtype: 'date_diff',
          raw: raw,
          lhsExpr: lhsExpr,
          lhsBracket: lhsBracket,
          effectiveBracket: effectiveBracket,
          leftTag: dLeft,
          rightTag: dRight,
          refs: refs,
          assignments: assignments,
          swappable: true
        };
      }
      if ((dLeft.kind === 'time' || dLeft.kind === 'hour') && (dRight.kind === 'time' || dRight.kind === 'hour')) {
        return {
          type: 'calc',
          subtype: 'time_diff',
          raw: raw,
          lhsExpr: lhsExpr,
          lhsBracket: lhsBracket,
          effectiveBracket: effectiveBracket,
          leftTag: dLeft,
          rightTag: dRight,
          refs: refs,
          assignments: assignments,
          swappable: true
        };
      }
    }

    // 2. Time shift: #時刻+30 / #〇〇時+2
    var timeShiftMatch = new RegExp('^#(' + SINGLE_TAG_CORE + ')\\s*([+＋\\-－ー])\\s*(\\d+)$').exec(lhsExpr);
    if (timeShiftMatch) {
      var baseInfo = classifyBaseTag(timeShiftMatch[1], '');
      if (baseInfo.kind === 'time' || baseInfo.kind === 'hour') {
        var delta = Number(timeShiftMatch[3]) * (/[+＋]/.test(timeShiftMatch[2]) ? 1 : -1);
        return {
          type: 'calc',
          subtype: 'time_shift',
          raw: raw,
          lhsExpr: lhsExpr,
          lhsBracket: lhsBracket,
          effectiveBracket: effectiveBracket,
          baseTag: baseInfo,
          delta: delta,
          refs: refs,
          assignments: assignments,
          swappable: false
        };
      }
    }

    var binaryMatch = new RegExp('^(' + OPERAND_PATTERN + ')([+\\-*\\/×÷])(' + OPERAND_PATTERN + ')$').exec(lhsExpr);
    return {
      type: 'calc',
      subtype: 'math',
      raw: raw,
      lhsExpr: lhsExpr,
      lhsBracket: lhsBracket,
      effectiveBracket: effectiveBracket,
      refs: refs,
      assignments: assignments,
      swappable: Boolean(binaryMatch)
    };
  }

  function isCalcCandidate(raw) {
    var outsideBrackets = String(raw || '').replace(/\[[^\]]*\]/g, '');
    if (/=#/.test(outsideBrackets)) return true;
    if (/[+\-*×÷]/.test(outsideBrackets)) return true;
    if (/\/#/.test(outsideBrackets)) return true;
    if (/\/\d+(?:\.\d+)?(?=$|[\s\[\]+\-*\/×÷()（）=、。！？「」『』【】<>：；，．])/.test(outsideBrackets)) return true;
    return false;
  }

  function tokenizeInlineChunk(chunk, baseOffset) {
    var tokens = [];
    var lastIndex = 0;
    var match;
    INLINE_TOKEN_REGEX.lastIndex = 0;

    while ((match = INLINE_TOKEN_REGEX.exec(chunk)) !== null) {
      if (match.index > lastIndex) {
        tokens.push({
          type: 'text',
          raw: chunk.slice(lastIndex, match.index),
          start: baseOffset + lastIndex,
          end: baseOffset + match.index
        });
      }
      var raw = match[0];
      var start = baseOffset + match.index;
      var end = start + raw.length;

      if (raw === '##' || raw === '@@') {
        tokens.push({ type: 'text', raw: raw[0], sourceRaw: raw, start: start, end: end });
        lastIndex = match.index + raw.length;
        continue;
      }

      if (raw[0] === '@') {
        var prevCh = match.index > 0 ? chunk[match.index - 1] : '';
        if (/[A-Za-z0-9._+-]/.test(prevCh)) {
          tokens.push({ type: 'text', raw: raw, start: start, end: end });
        } else {
          tokens.push({
            type: 'tag',
            kind: 'persona',
            key: raw,
            base: raw.slice(1),
            bracket: '',
            raw: raw,
            start: start,
            end: end
          });
        }
        lastIndex = match.index + raw.length;
        continue;
      }

      var ds = parseDateShiftToken(raw);
      if (ds) {
        ds.start = start;
        ds.end = end;
        tokens.push(ds);
      } else if (isCalcCandidate(raw)) {
        var calcTok = parseCalcToken(raw);
        calcTok.start = start;
        calcTok.end = end;
        tokens.push(calcTok);
      } else {
        var single = /^#([^\[\]]+?)(?:\[([^\]]+)\])?$/.exec(raw);
        if (single) {
          var bracket = single[2] || '';
          var info = classifyBaseTag(single[1], bracket);
          tokens.push({
            type: 'tag',
            kind: info.kind,
            key: info.key,
            label: info.label || '',
            namedChoice: Boolean(info.namedChoice),
            base: info.base || info.key,
            dayOffset: info.dayOffset || 0,
            monthEndOffset: info.monthEndOffset !== undefined ? info.monthEndOffset : null,
            options: info.options || null,
            style: info.style || '',
            defaultValue: info.defaultValue !== undefined ? info.defaultValue : '',
            step: info.step || 1,
            bracket: bracket,
            raw: raw,
            start: start,
            end: end
          });
        } else {
          tokens.push({ type: 'text', raw: raw, start: start, end: end });
        }
      }
      lastIndex = match.index + raw.length;
    }

    if (lastIndex < chunk.length) {
      tokens.push({
        type: 'text',
        raw: chunk.slice(lastIndex),
        start: baseOffset + lastIndex,
        end: baseOffset + chunk.length
      });
    }
    return tokens;
  }

  // Top-level tokenizer handling balanced bracket blocks (#複数[...], #任意[...], #条件[...]) first
  function tokenizeTemplate(template) {
    var text = String(template || '');
    var tokens = [];
    var cursor = 0;
    var blockRe = /#(複数|任意|条件)\[/g;
    var m;

    while ((m = blockRe.exec(text)) !== null) {
      var idx = m.index;
      var prevHashes = 0;
      var pIdx = idx - 1;
      while (pIdx >= 0 && text[pIdx] === '#') {
        prevHashes += 1;
        pIdx -= 1;
      }
      if (prevHashes % 2 === 1) {
        continue;
      }
      var openIdx = idx + m[0].length - 1;
      var closeIdx = findBalancedBracketEnd(text, openIdx);
      if (closeIdx === -1) {
        continue;
      }

      if (idx > cursor) {
        tokens = tokens.concat(tokenizeInlineChunk(text.slice(cursor, idx), cursor));
      }

      var blockKind = m[1];
      var inner = text.slice(openIdx + 1, closeIdx);
      var endIdx = closeIdx + 1;

      if (blockKind === '複数') {
        var sep = '・';
        if (text[endIdx] === '[') {
          var sepEnd = findBalancedBracketEnd(text, endIdx);
          if (sepEnd !== -1) {
            var rawSep = text.slice(endIdx + 1, sepEnd);
            sep = rawSep === '改行' || rawSep === '\\n' ? '\n' : rawSep;
            endIdx = sepEnd + 1;
          }
        }
        var opts = inner.split('/').map(function (s) { return s.trim(); }).filter(Boolean).slice(0, MAX_CHOICE_OPTIONS);
        var rawMulti = text.slice(idx, endIdx);
        tokens.push({
          type: 'tag',
          kind: 'multi',
          key: '複数:' + inner,
          label: inner,
          options: opts,
          separator: sep,
          raw: rawMulti,
          start: idx,
          end: endIdx
        });
      } else if (blockKind === '任意') {
        tokens.push({
          type: 'optional_block',
          inner: inner,
          raw: text.slice(idx, endIdx),
          start: idx,
          end: endIdx
        });
      } else if (blockKind === '条件') {
        // Format: #タグ=値:出力文 or @項目=値:出力文 (also != and full-width ：)
        var cm = /^([#@][^\s#=!：:]+)\s*(!?=)\s*([^:：]+)[:：]([\s\S]*)$/.exec(inner);
        if (cm) {
          var rawTarget = cm[1].trim();
          tokens.push({
            type: 'cond_block',
            targetKey: rawTarget[0] === '#' ? rawTarget.slice(1) : rawTarget,
            operator: cm[2],
            expected: cm[3].trim(),
            body: cm[4],
            raw: text.slice(idx, endIdx),
            start: idx,
            end: endIdx
          });
        } else {
          tokens.push({ type: 'text', raw: text.slice(idx, endIdx), start: idx, end: endIdx });
        }
      }

      cursor = endIdx;
      blockRe.lastIndex = cursor;
    }

    if (cursor < text.length) {
      tokens = tokens.concat(tokenizeInlineChunk(text.slice(cursor), cursor));
    }

    // Absorb a single ASCII half-width delimiter space right after a gem token
    // so the delimiter space is treated as part of the gem itself across
    // rendering, Craft backdrop highlights, Gem-Select pills, and SNS images.
    var merged = [];
    for (var ti = 0; ti < tokens.length; ti++) {
      var curTok = tokens[ti];
      merged.push(curTok);
      if (
        (curTok.type === 'tag' || curTok.type === 'calc' || curTok.type === 'date_shift') &&
        ti + 1 < tokens.length &&
        tokens[ti + 1].type === 'text' &&
        tokens[ti + 1].sourceRaw === undefined &&
        tokens[ti + 1].raw.length > 0 &&
        tokens[ti + 1].raw[0] === ' ' &&
        (tokens[ti + 1].raw.length === 1 || tokens[ti + 1].raw[1] !== ' ')
      ) {
        curTok.delimiterSpace = ' ';
        curTok.sourceRaw = curTok.raw + ' ';
        if (typeof curTok.end === 'number') curTok.end += 1;
        var nextTok = tokens[ti + 1];
        nextTok.raw = nextTok.raw.slice(1);
        if (typeof nextTok.start === 'number') nextTok.start += 1;
        if (nextTok.raw.length === 0) {
          ti += 1;
        }
      }
    }
    return merged;
  }

  function extractFields(template) {
    var tokens = tokenizeTemplate(template);
    var fieldMap = Object.create(null);
    var overflowMap = Object.create(null);
    var overflowCount = 0;
    var allowedKeys = Object.create(null);
    var fields = [];
    var assignedVars = Object.create(null);
    var calcTokens = [];

    function collectAssigned(tokList) {
      for (var i = 0; i < tokList.length; i++) {
        var t = tokList[i];
        if (t.type === 'calc') {
          calcTokens.push(t);
          for (var a = 0; a < t.assignments.length; a++) {
            assignedVars[t.assignments[a].key] = true;
          }
        } else if (t.type === 'optional_block') {
          collectAssigned(tokenizeTemplate(t.inner));
        } else if (t.type === 'cond_block') {
          collectAssigned(tokenizeTemplate(t.body));
        }
      }
    }
    collectAssigned(tokens);

    function registerField(kind, key, extra) {
      if (kind === 'tax') return;
      if ((kind === 'var' || kind === 'number') && assignedVars[key]) return;
      var isVarBucket = kind === 'number' || kind === 'var' || (kind === 'choice' && extra && extra.namedChoice);
      var id = (isVarBucket ? 'var' : kind) + ':' + key;
      if (fieldMap[id]) {
        fieldMap[id].count += 1;
        if (kind === 'choice' && extra && Array.isArray(extra.options) && extra.options.length >= 2) {
          fieldMap[id].kind = 'choice';
          fieldMap[id].options = extra.options;
          if (extra.label) fieldMap[id].label = extra.label;
        }
        if (kind === 'number') {
          fieldMap[id].kind = 'number';
          fieldMap[id].numericHint = true;
          if (extra && extra.defaultValue !== undefined && extra.defaultValue !== '') {
            fieldMap[id].defaultValue = extra.defaultValue;
          }
          if (extra && extra.step) {
            fieldMap[id].step = extra.step;
          }
        }
        if (extra && extra.numericHint) fieldMap[id].numericHint = true;
        if (extra && extra.optional) fieldMap[id].optional = fieldMap[id].optional && true;
        return;
      }
      if (fields.length >= MAX_UNIQUE_TAGS) {
        if (!overflowMap[id]) {
          overflowMap[id] = true;
          overflowCount += 1;
        }
        return;
      }
      var field = {
        id: id,
        kind: kind,
        key: key,
        label: extra && extra.label ? extra.label : key,
        count: 1,
        dayOffset: extra && extra.dayOffset ? extra.dayOffset : 0,
        monthEndOffset: extra && extra.monthEndOffset !== undefined ? extra.monthEndOffset : null,
        options: extra && extra.options ? extra.options : null,
        style: extra && extra.style ? extra.style : '',
        defaultValue: extra && extra.defaultValue !== undefined ? extra.defaultValue : '',
        step: extra && extra.step ? extra.step : 1,
        numericHint: Boolean(extra && (extra.numericHint || kind === 'number')),
        optional: Boolean(extra && extra.optional)
      };
      fieldMap[id] = field;
      allowedKeys[key] = true;
      fields.push(field);
    }

    function walkTokens(tokList, isOptional) {
      for (var j = 0; j < tokList.length; j++) {
        var tok = tokList[j];
        if (tok.type === 'tag') {
          registerField(tok.kind, tok.key, {
            label: tok.label,
            namedChoice: Boolean(tok.namedChoice),
            dayOffset: tok.dayOffset,
            monthEndOffset: tok.monthEndOffset,
            options: tok.options,
            style: tok.style,
            defaultValue: tok.defaultValue,
            step: tok.step,
            optional: isOptional
          });
        } else if (tok.type === 'date_shift') {
          registerField('date', tok.baseInfo.key, {
            dayOffset: tok.baseInfo.dayOffset,
            monthEndOffset: tok.baseInfo.monthEndOffset,
            optional: isOptional
          });
        } else if (tok.type === 'calc') {
          var isMath = tok.subtype === 'math';
          for (var r = 0; r < tok.refs.length; r++) {
            var ref = tok.refs[r];
            var refInfo = classifyBaseTag(ref.key, ref.bracket);
            registerField(refInfo.kind, refInfo.key, {
              dayOffset: refInfo.dayOffset,
              monthEndOffset: refInfo.monthEndOffset,
              options: refInfo.options,
              defaultValue: refInfo.defaultValue,
              step: refInfo.step,
              numericHint: isMath && refInfo.kind === 'var',
              optional: isOptional
            });
          }
        } else if (tok.type === 'optional_block') {
          walkTokens(tokenizeTemplate(tok.inner), true);
        } else if (tok.type === 'cond_block') {
          walkTokens(tokenizeTemplate(tok.body), true);
        }
      }
    }

    walkTokens(tokens, false);

    return {
      tokens: tokens,
      fields: fields,
      calcTokens: calcTokens,
      tagCount: fields.length + calcTokens.length,
      uniqueTagCount: fields.length,
      totalUniqueTagCount: fields.length + overflowCount,
      overflowTagCount: overflowCount,
      allowedKeys: allowedKeys,
      maxUniqueTags: MAX_UNIQUE_TAGS
    };
  }

  function getDefaultValues(template, nowDate, personaValues) {
    var now = nowDate || new Date();
    var extracted = extractFields(template);
    var values = Object.create(null);

    for (var i = 0; i < extracted.fields.length; i++) {
      var f = extracted.fields[i];
      if (f.kind === 'date') {
        var d =
          f.monthEndOffset !== null && f.monthEndOffset !== undefined
            ? getMonthEndDate(now, f.monthEndOffset)
            : addDays(now, f.dayOffset || 0);
        values[f.key] = toIsoDateString(d);
      } else if (f.kind === 'time') {
        values[f.key] = pad2(now.getHours()) + ':' + pad2(now.getMinutes());
      } else if (f.kind === 'hour') {
        var h = now.getHours();
        values[f.key] = String(h === 0 ? 24 : h);
      } else if (f.kind === 'corp') {
        values[f.key] = CORP_TYPES[0];
        values.__corpPos = 'before';
      } else if (f.kind === 'choice') {
        values[f.key] = f.options[0];
      } else if (f.kind === 'multi') {
        values[f.key] = [];
      } else if (f.kind === 'greeting') {
        values[f.key] = getAutoGreeting(now, f.style);
      } else if (f.kind === 'number') {
        values[f.key] = f.defaultValue || '';
      } else if (f.kind === 'persona') {
        values[f.key] =
          personaValues && personaValues[f.key] !== undefined
            ? String(personaValues[f.key])
            : '';
      } else {
        values[f.key] = '';
      }
    }
    return values;
  }

  function toTotalMinutes(info, values, now) {
    if (info.kind === 'time') {
      var t = parseTimeString(values[info.key], now);
      return t.hour * 60 + t.minute;
    }
    if (info.kind === 'hour') {
      return normalizeHour1To24(values[info.key], now) * 60;
    }
    return NaN;
  }

  function resolveDateForInfo(info, values, now) {
    if (values[info.key]) {
      return parseIsoDateString(values[info.key], now);
    }
    if (info.monthEndOffset !== null && info.monthEndOffset !== undefined) {
      return getMonthEndDate(now, info.monthEndOffset);
    }
    return addDays(now, info.dayOffset || 0);
  }

  function normalizeMultiSelection(val) {
    if (Array.isArray(val)) return val.filter(Boolean);
    if (typeof val === 'string' && val.trim()) {
      return val.split(/[・,、\n]+/).map(function (s) { return s.trim(); }).filter(Boolean);
    }
    return [];
  }

  function mergeMultiValues(selectedOptions, customText) {
    var base = Array.isArray(selectedOptions) ? selectedOptions.slice() : [];
    var customItems = String(customText || '')
      .split(/[,、，\n]+/)
      .map(function (s) { return s.trim(); })
      .filter(Boolean);
    var out = [];
    var combined = base.concat(customItems);
    for (var i = 0; i < combined.length; i++) {
      if (out.indexOf(combined[i]) === -1) {
        out.push(combined[i]);
      }
    }
    return out;
  }

  function renderTemplate(template, inputValues, options) {
    var opts = options || {};
    var now = opts.now || new Date();
    var values = inputValues || {};
    var personaValues = opts.personaValues || null;
    var tokens = tokenizeTemplate(template);
    var computedVars = opts._computedVars || Object.create(null);
    var computedTax = opts._computedTax || Object.create(null);
    var extracted = opts._allowedKeys ? null : extractFields(template);
    var allowedKeys = opts._allowedKeys || extracted.allowedKeys;
    var choiceDefaults = opts._choiceDefaults || Object.create(null);
    if (extracted) {
      for (var cf = 0; cf < extracted.fields.length; cf++) {
        var fld = extracted.fields[cf];
        if (fld.kind === 'choice' && Array.isArray(fld.options) && fld.options.length > 0) {
          choiceDefaults[fld.key] = fld.options[0];
        }
      }
    }
    var calcResults = [];
    var corpPos = values.__corpPos === 'after' ? 'after' : 'before';
    var pieces = [];

    for (var i = 0; i < tokens.length; i++) {
      var tok = tokens[i];
      if (tok.type === 'text') {
        pieces.push({ type: 'text', text: tok.raw });
        continue;
      }

      if (tok.type === 'optional_block') {
        var subExt = extractFields(tok.inner);
        var hasFilled = false;
        if (subExt.fields.length === 0) {
          hasFilled = true;
        } else {
          for (var sf = 0; sf < subExt.fields.length; sf++) {
            var fKey = subExt.fields[sf].key;
            var fKind = subExt.fields[sf].kind;
            var v = values[fKey];
            if (fKind === 'multi') {
              if (normalizeMultiSelection(v).length > 0) hasFilled = true;
            } else if (fKind === 'persona') {
              var pv = v !== undefined && v !== null && String(v).trim() !== ''
                ? String(v)
                : (personaValues && personaValues[fKey] !== undefined ? String(personaValues[fKey]) : '');
              if (pv.trim() !== '') hasFilled = true;
            } else if (v !== undefined && v !== null && String(v).trim() !== '') {
              hasFilled = true;
            }
          }
        }
        if (hasFilled) {
          var subRes = renderTemplate(tok.inner, values, {
            now: now,
            personaValues: personaValues,
            _computedVars: computedVars,
            _computedTax: computedTax,
            _allowedKeys: allowedKeys,
            _choiceDefaults: choiceDefaults
          });
          pieces.push({ type: 'block', text: subRes.text, subSegments: subRes.segments, subMissing: subRes.missingCount });
        } else {
          pieces.push({ type: 'omitted_block', text: '' });
        }
        continue;
      }

      if (tok.type === 'cond_block') {
        var actualVal = values[tok.targetKey];
        if ((actualVal === undefined || actualVal === '') && personaValues && personaValues[tok.targetKey] !== undefined) {
          actualVal = personaValues[tok.targetKey];
        }
        if ((actualVal === undefined || actualVal === '') && choiceDefaults[tok.targetKey] !== undefined) {
          actualVal = choiceDefaults[tok.targetKey];
        }
        var matched = false;
        if (Array.isArray(actualVal)) {
          matched = actualVal.indexOf(tok.expected) !== -1;
        } else {
          matched = String(actualVal || '').trim() === tok.expected;
        }
        if (tok.operator === '!=') matched = !matched;

        if (matched) {
          var condRes = renderTemplate(tok.body, values, {
            now: now,
            personaValues: personaValues,
            _computedVars: computedVars,
            _computedTax: computedTax,
            _allowedKeys: allowedKeys,
            _choiceDefaults: choiceDefaults
          });
          pieces.push({ type: 'block', text: condRes.text, subSegments: condRes.segments, subMissing: condRes.missingCount });
        } else {
          pieces.push({ type: 'omitted_block', text: '' });
        }
        continue;
      }

      if (tok.type === 'date_shift') {
        if (allowedKeys && !allowedKeys[tok.baseInfo.key]) {
          pieces.push({ type: 'text', text: tok.raw });
          continue;
        }
        var baseD = resolveDateForInfo(tok.baseInfo, values, now);
        var shiftedD = tok.business
          ? addBusinessDays(baseD, tok.delta)
          : addDays(baseD, tok.delta);
        pieces.push({
          type: 'tag',
          kind: 'date',
          key: tok.baseInfo.key,
          text: formatDate(shiftedD, tok.bracket),
          raw: tok.raw
        });
        continue;
      }

      if (tok.type === 'tag') {
        var isComputedRef =
          tok.kind === 'tax' ||
          Object.prototype.hasOwnProperty.call(computedVars, tok.key);
        if (allowedKeys && !isComputedRef && !allowedKeys[tok.key]) {
          pieces.push({ type: 'text', text: tok.raw });
          continue;
        }
        var out = '';
        if (tok.kind === 'date') {
          out = formatDate(resolveDateForInfo(tok, values, now), tok.bracket);
        } else if (tok.kind === 'time') {
          var tm = parseTimeString(values[tok.key], now);
          out = formatTime(tm.hour, tm.minute, tok.bracket);
        } else if (tok.kind === 'hour') {
          var hr = normalizeHour1To24(values[tok.key], now);
          out = formatHour(hr, tok.bracket);
        } else if (tok.kind === 'corp') {
          out = values[tok.key] !== undefined ? String(values[tok.key]) : CORP_TYPES[0];
        } else if (tok.kind === 'choice') {
          out = values[tok.key] !== undefined && values[tok.key] !== '' ? String(values[tok.key]) : tok.options[0];
        } else if (tok.kind === 'multi') {
          var selected = normalizeMultiSelection(values[tok.key]);
          out = selected.length > 0 ? selected.join(tok.separator) : tok.raw;
        } else if (tok.kind === 'greeting') {
          out = values[tok.key] !== undefined && String(values[tok.key]).trim() !== ''
            ? String(values[tok.key])
            : getAutoGreeting(now, tok.style);
        } else if (tok.kind === 'location') {
          out = values[tok.key] ? String(values[tok.key]) : tok.raw;
        } else if (tok.kind === 'tax') {
          if (Object.prototype.hasOwnProperty.call(computedTax, tok.key)) {
            var taxVal = computedTax[tok.key].value;
            var taxFmt = tok.bracket || computedTax[tok.key].bracket;
            out = Number.isFinite(taxVal) ? formatNumber(taxVal, taxFmt) : tok.raw;
          } else if (choiceDefaults[tok.key] !== undefined) {
            out = choiceDefaults[tok.key];
          } else {
            out = tok.raw;
          }
        } else if (tok.kind === 'number') {
          var numInput = values[tok.key] !== undefined && String(values[tok.key]) !== ''
            ? String(values[tok.key])
            : tok.defaultValue;
          out = numInput !== '' ? numInput : tok.raw;
        } else if (tok.kind === 'persona') {
          var pVal = values[tok.key] !== undefined && String(values[tok.key]) !== ''
            ? String(values[tok.key])
            : (personaValues && personaValues[tok.key] !== undefined && String(personaValues[tok.key]) !== ''
              ? String(personaValues[tok.key])
              : '');
          out = pVal !== '' ? pVal : tok.raw;
        } else {
          if (Object.prototype.hasOwnProperty.call(computedVars, tok.key) && Number.isFinite(computedVars[tok.key].value)) {
            var cv = computedVars[tok.key];
            out = formatNumber(cv.value, tok.bracket || cv.bracket);
          } else if (values[tok.key] !== undefined && String(values[tok.key]) !== '') {
            var rawVal = String(values[tok.key]);
            if (tok.bracket && extractNumericFormatFromBracket(tok.bracket)) {
              var maybeNum = parseNumericInput(rawVal);
              out = Number.isFinite(maybeNum) ? formatNumber(maybeNum, tok.bracket) : rawVal;
            } else {
              out = rawVal;
            }
          } else if (choiceDefaults[tok.key] !== undefined) {
            out = choiceDefaults[tok.key];
          } else {
            out = tok.raw;
          }
        }
        pieces.push({ type: 'tag', kind: tok.kind, key: tok.key, text: out, raw: tok.raw });
        continue;
      }

      if (tok.type === 'calc') {
        var calcOut = tok.raw;
        var calcOk = false;

        if (tok.subtype === 'date_diff') {
          var da = resolveDateForInfo(tok.leftTag, values, now);
          var db = resolveDateForInfo(tok.rightTag, values, now);
          var dayDiff = diffCalendarDays(da, db);
          calcOut = formatDaysDiff(dayDiff, tok.effectiveBracket);
          calcOk = true;
        } else if (tok.subtype === 'time_diff') {
          var m1 = toTotalMinutes(tok.leftTag, values, now);
          var m2 = toTotalMinutes(tok.rightTag, values, now);
          if (Number.isFinite(m1) && Number.isFinite(m2)) {
            var diff = m2 - m1;
            if (diff < 0) diff = m1 - m2;
            calcOut = formatDurationMinutes(diff, tok.effectiveBracket);
            calcOk = true;
          }
        } else if (tok.subtype === 'time_shift') {
          if (tok.baseTag.kind === 'time') {
            var baseTm = parseTimeString(values[tok.baseTag.key], now);
            var shifted = (baseTm.hour * 60 + baseTm.minute + tok.delta) % 1440;
            if (shifted < 0) shifted += 1440;
            calcOut = formatTime(Math.floor(shifted / 60), shifted % 60, tok.effectiveBracket);
            calcOk = true;
          } else if (tok.baseTag.kind === 'hour') {
            var baseHr = normalizeHour1To24(values[tok.baseTag.key], now);
            var shiftedHr = ((baseHr - 1 + tok.delta) % 24 + 24) % 24 + 1;
            calcOut = formatHour(shiftedHr, tok.effectiveBracket);
            calcOk = true;
          }
        } else {
          var allResolved = true;
          var replacedExpr = tok.lhsExpr.replace(
            new RegExp('#(' + SINGLE_TAG_CORE + ')(?:\\[([^\\]]+)\\])?', 'g'),
            function (_m, key) {
              var numVal = NaN;
              if (Object.prototype.hasOwnProperty.call(computedTax, key)) {
                numVal = computedTax[key].value;
              } else if (Object.prototype.hasOwnProperty.call(computedVars, key)) {
                numVal = computedVars[key].value;
              } else {
                numVal = parseNumericInput(values[key]);
              }
              if (!Number.isFinite(numVal)) {
                allResolved = false;
                return 'NaN';
              }
              return '(' + String(numVal) + ')';
            }
          );

          if (allResolved) {
            var evaluated = evaluateSafeMathExpression(replacedExpr);
            if (Number.isFinite(evaluated)) {
              calcOk = true;
              calcOut = formatNumber(evaluated, tok.effectiveBracket);
              for (var k = 0; k < tok.assignments.length; k++) {
                var assign = tok.assignments[k];
                if (assign.kind === 'tax') {
                  var taxValue = computeTax(evaluated, assign.bracket);
                  computedTax[assign.key] = {
                    value: taxValue,
                    bracket: assign.bracket || tok.effectiveBracket
                  };
                } else {
                  computedVars[assign.key] = {
                    value: evaluated,
                    bracket: assign.bracket || tok.effectiveBracket
                  };
                }
              }
            }
          }
        }

        calcResults.push({
          raw: tok.raw,
          subtype: tok.subtype,
          output: calcOut,
          ok: calcOk,
          swappable: tok.swappable,
          start: tok.start,
          end: tok.end
        });
        pieces.push({ type: 'calc', text: calcOut, raw: tok.raw, ok: calcOk });
      }
    }

    // Apply #法人格 before/after reordering when adjacent to a company tag (var / persona / choice)
    // Supports single space, multiple spaces, full-width space, no space, and both "#法人格 #会社名" & "#会社名 #法人格"
    function isCorpTargetPiece(piece) {
      return Boolean(
        piece &&
        piece.type === 'tag' &&
        (piece.kind === 'var' || piece.kind === 'persona' || piece.kind === 'choice')
      );
    }
    function isHorizontalSpacePiece(piece) {
      return Boolean(piece && piece.type === 'text' && /^[ \u3000]+$/.test(piece.text));
    }
    for (var p = 0; p < pieces.length; p++) {
      if (pieces[p].type === 'tag' && pieces[p].kind === 'corp') {
        var corpPiece = pieces[p];
        // Case A: #法人格 followed by (optional spaces) + target tag
        var nextIdx = p + 1;
        var hasSpaceAfter = nextIdx < pieces.length && isHorizontalSpacePiece(pieces[nextIdx]);
        var targetAfterIdx = hasSpaceAfter ? p + 2 : p + 1;
        if (targetAfterIdx < pieces.length && isCorpTargetPiece(pieces[targetAfterIdx])) {
          var targetPiece = pieces[targetAfterIdx];
          if (hasSpaceAfter) pieces[nextIdx].text = '';
          if (corpPos === 'after') {
            pieces[p] = targetPiece;
            pieces[targetAfterIdx] = corpPiece;
            p = targetAfterIdx;
          }
          continue;
        }
        // Case B: target tag followed by (optional spaces) + #法人格
        var prevIdx = p - 1;
        var hasSpaceBefore = prevIdx >= 0 && isHorizontalSpacePiece(pieces[prevIdx]);
        var targetBeforeIdx = hasSpaceBefore ? p - 2 : p - 1;
        if (targetBeforeIdx >= 0 && isCorpTargetPiece(pieces[targetBeforeIdx])) {
          var prevTarget = pieces[targetBeforeIdx];
          if (hasSpaceBefore) pieces[prevIdx].text = '';
          if (corpPos === 'before') {
            pieces[targetBeforeIdx] = corpPiece;
            pieces[p] = prevTarget;
          }
        }
      }
    }

    // Cleanly remove standalone newline left behind by omitted optional/cond blocks
    for (var ob = 0; ob < pieces.length; ob++) {
      if (pieces[ob].type !== 'omitted_block') continue;
      var prev = ob > 0 ? pieces[ob - 1] : null;
      var next = ob + 1 < pieces.length ? pieces[ob + 1] : null;
      var atLineStart = !prev || (prev.type === 'text' && (prev.text === '' || /\n$/.test(prev.text)));
      if (atLineStart && next && next.type === 'text' && /^\n/.test(next.text)) {
        next.text = next.text.slice(1);
      } else if (!next && prev && prev.type === 'text' && /\n$/.test(prev.text)) {
        prev.text = prev.text.slice(0, -1);
      }
    }

    var outputParts = [];
    var segments = [];
    var missingCount = 0;

    for (var q = 0; q < pieces.length; q++) {
      var cur = pieces[q];
      if (cur.type === 'omitted_block') continue;

      if (cur.type === 'block') {
        outputParts.push(cur.text);
        missingCount += cur.subMissing || 0;
        if (Array.isArray(cur.subSegments)) {
          for (var bs = 0; bs < cur.subSegments.length; bs++) {
            segments.push(cur.subSegments[bs]);
          }
        }
        continue;
      }

      var segText = cur.text;
      if (
        cur.type === 'text' &&
        q > 0 &&
        (pieces[q - 1].type === 'tag' || pieces[q - 1].type === 'calc') &&
        segText.length > 0 &&
        segText[0] === ' ' &&
        (segText.length === 1 || segText[1] !== ' ')
      ) {
        segText = segText.slice(1);
      }
      outputParts.push(segText);
      if (segText.length > 0) {
        var segState = 'text';
        if (cur.type === 'calc') {
          segState = cur.ok ? 'calc' : 'missing';
        } else if (cur.type === 'tag') {
          var isMissing =
            (cur.kind === 'var' || cur.kind === 'location' || cur.kind === 'tax' || cur.kind === 'multi' || cur.kind === 'number' || cur.kind === 'persona') &&
            cur.text === cur.raw;
          if (isMissing) {
            missingCount += 1;
            segState = 'missing';
          } else if (cur.kind === 'persona') {
            segState = 'persona';
          } else {
            segState = 'filled';
          }
        }
        segments.push({
          type: segState,
          key: cur.key || '',
          text: segText
        });
      }
    }

    return {
      text: outputParts.join(''),
      segments: segments,
      missingCount: missingCount,
      calcResults: calcResults,
      computedVars: computedVars,
      computedTax: computedTax
    };
  }

  function swapCalcOperands(template, calcStart) {
    var tokens = tokenizeTemplate(template);
    var target = null;
    for (var i = 0; i < tokens.length; i++) {
      if (tokens[i].type === 'calc' && (calcStart === undefined || tokens[i].start === calcStart)) {
        if (tokens[i].swappable) {
          target = tokens[i];
          break;
        }
      }
    }
    if (!target) return template;

    var binRe = new RegExp('^(' + OPERAND_PATTERN + ')([+\\-*\\/×÷])(' + OPERAND_PATTERN + ')$');
    var m = binRe.exec(target.lhsExpr);
    if (!m) return template;

    var swappedLhs = m[3] + m[2] + m[1];
    var suffix = (target.lhsBracket ? '[' + target.lhsBracket + ']' : '') +
      target.assignments.map(function (a) { return a.raw; }).join('');
    var rebuilt = swappedLhs + suffix;

    return template.slice(0, target.start) + rebuilt + (target.delimiterSpace || '') + template.slice(target.end);
  }

  function getTagTier(tagCount) {
    if (tagCount <= 0) return 'tier-0';
    if (tagCount <= 3) return 'tier-low';
    if (tagCount <= 7) return 'tier-mid';
    if (tagCount <= 14) return 'tier-high';
    return 'tier-max';
  }

  function getUnfilledItems(rendered, fields) {
    var segs = rendered && Array.isArray(rendered.segments) ? rendered.segments : [];
    var fieldList = Array.isArray(fields) ? fields : [];
    var fieldIdxByKey = Object.create(null);
    var fieldByKey = Object.create(null);
    for (var i = 0; i < fieldList.length; i++) {
      if (fieldList[i] && fieldList[i].key && fieldIdxByKey[fieldList[i].key] === undefined) {
        fieldIdxByKey[fieldList[i].key] = i;
        fieldByKey[fieldList[i].key] = fieldList[i];
      }
    }

    var seen = Object.create(null);
    var items = [];
    for (var s = 0; s < segs.length; s++) {
      var seg = segs[s];
      if (!seg || seg.type !== 'missing') continue;
      var k = seg.key || '';
      var dedupeId = k ? 'key:' + k : 'raw:' + (seg.text || '');
      if (seen[dedupeId]) continue;
      seen[dedupeId] = true;
      var fIdx = k && fieldIdxByKey[k] !== undefined ? fieldIdxByKey[k] : -1;
      var fld = k && fieldByKey[k] ? fieldByKey[k] : null;
      var displayLabel = seg.text || (fld ? (fld.kind === 'persona' ? fld.key : '#' + fld.key) : k);
      items.push({
        key: k,
        label: displayLabel,
        fieldIdx: fIdx,
        kind: fld ? fld.kind : 'calc'
      });
    }
    return items;
  }

  function buildTextWithoutUnfilled(rendered) {
    if (!rendered) return '';
    if (!rendered.missingCount) return rendered.text || '';
    var segs = Array.isArray(rendered.segments) ? rendered.segments : [];
    if (segs.length === 0) return rendered.text || '';

    // Rebuild line-by-line so lines without unfilled gems stay 100% untouched
    var lines = [{ text: '', hadMissing: false, startedWithMissing: false }];
    for (var i = 0; i < segs.length; i++) {
      var seg = segs[i];
      if (!seg) continue;
      var curLine = lines[lines.length - 1];
      if (seg.type === 'missing') {
        if (curLine.text === '') {
          curLine.startedWithMissing = true;
        }
        curLine.hadMissing = true;
        continue;
      }
      var raw = String(seg.text || '');
      if (raw.indexOf('\n') === -1) {
        curLine.text += raw;
      } else {
        var parts = raw.split('\n');
        curLine.text += parts[0];
        for (var p = 1; p < parts.length; p++) {
          lines.push({ text: parts[p], hadMissing: false, startedWithMissing: false });
        }
      }
    }

    var outLines = [];
    for (var l = 0; l < lines.length; l++) {
      var line = lines[l];
      if (!line.hadMissing) {
        outLines.push(line.text);
        continue;
      }
      var cleaned = line.text.replace(/ {2,}/g, ' ').replace(/[ \t]+$/g, '');
      if (line.startedWithMissing) {
        cleaned = cleaned.replace(/^ +/, '');
      }
      if (cleaned.trim() === '') {
        // Line contained only unfilled gem(s) -> omit orphan blank line
        continue;
      }
      outLines.push(cleaned);
    }

    return outLines.join('\n').replace(/\n{3,}/g, '\n\n');
  }

  root.TagEngine = {
    MAX_UNIQUE_TAGS: MAX_UNIQUE_TAGS,
    MAX_CHOICE_OPTIONS: MAX_CHOICE_OPTIONS,
    CORP_TYPES: CORP_TYPES,
    RESERVED_TAG_CATEGORIES: RESERVED_TAG_CATEGORIES,
    RESERVED_TAG_CATALOG: RESERVED_TAG_CATALOG,
    evaluateSafeMathExpression: evaluateSafeMathExpression,
    addBusinessDays: addBusinessDays,
    getMonthEndDate: getMonthEndDate,
    getAutoGreeting: getAutoGreeting,
    getGreetingPresetOptions: getGreetingPresetOptions,
    formatDate: formatDate,
    formatTime: formatTime,
    formatHour: formatHour,
    formatDurationMinutes: formatDurationMinutes,
    formatNumber: formatNumber,
    computeTax: computeTax,
    tokenizeTemplate: tokenizeTemplate,
    extractFields: extractFields,
    getDefaultValues: getDefaultValues,
    renderTemplate: renderTemplate,
    swapCalcOperands: swapCalcOperands,
    getTagTier: getTagTier,
    getUnfilledItems: getUnfilledItems,
    buildTextWithoutUnfilled: buildTextWithoutUnfilled,
    toIsoDateString: toIsoDateString,
    mergeMultiValues: mergeMultiValues
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
