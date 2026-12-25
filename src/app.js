(function () {
  'use strict';

  var storage = SafeStorage.createRaw();
  var storeState = TemplatesStore.loadAll(storage);
  var planState = PlanEntitlements.loadPlanState(storage);
  var personaState = PersonaStore.loadState(storage);
  var gemState = GemLedger.load(storage);
  var drumSound = DrumSound.createController({ enabled: DrumSound.loadEnabled(storage) });
  var durableStore = typeof DurableStore !== 'undefined'
    ? DurableStore.createManager({
        storage: storage,
        nativeBridge: typeof NativeBridge !== 'undefined' ? NativeBridge : null,
        onStatusChange: function () {
          if ($('settings-meta-info')) updateSettingsPlanSummary();
        },
        onRestored: function () {
          storeState = TemplatesStore.loadAll(storage);
          planState = PlanEntitlements.loadPlanState(storage);
          personaState = PersonaStore.loadState(storage);
          gemState = GemLedger.load(storage);
          drumSound.setEnabled(DrumSound.loadEnabled(storage));
          renderNavGemChip(0);
          renderDrumSoundButton();
          if (ui.page === 'select') renderSelect();
          else if (ui.page === 'compose') renderCompose();
          else renderTop();
          updateSettingsPlanSummary();
          showToast('端末の保護ストレージからデータを自動復元しました');
        }
      })
    : null;
  if (durableStore && typeof storage.setOnMutate === 'function') {
    storage.setOnMutate(function () {
      durableStore.scheduleSave();
    });
  }

  function persistGemLedger() {
    gemState = GemLedger.save(storage, gemState);
  }

  function renderNavGemChip(bumpDelta) {
    var btn = $('nav-gem-btn');
    var ico = $('nav-gem-icon');
    var cnt = $('nav-gem-count');
    if (!btn || !cnt) return;
    var total = GemLedger.getTotal(gemState);
    var rank = GemLedger.getRank(gemState);
    cnt.textContent = String(total);
    if (ico) ico.textContent = GemLedger.hasSecretPhenomenon(gemState) ? '👑' : '💎';
    btn.classList.toggle('is-crown', GemLedger.hasSecretPhenomenon(gemState));
    btn.title = '総ジェム数 ' + total + '（' + rank.title + '）— タップしてジェム帳を開く';
    if (bumpDelta && bumpDelta > 0) {
      btn.classList.remove('is-bump');
      void btn.offsetWidth;
      btn.classList.add('is-bump');
    }
  }

  function announceGemUnlocks(newlyUnlocked) {
    if (!newlyUnlocked || newlyUnlocked.length === 0) return;
    var names = newlyUnlocked.map(function (u) { return '「' + u.title + '」'; }).join('・');
    showToast('🎉 アンロック達成！ ' + names + ' が解放されました（💎ジェム帳で確認）');
  }

  function awardCraftGems(delta, opts) {
    if (!delta) return null;
    var res = GemLedger.recordCraft(gemState, delta, opts);
    gemState = res.state;
    persistGemLedger();
    renderNavGemChip(res.delta);
    if (typeof NativeBridge !== 'undefined' && res.delta > 0) {
      NativeBridge.hapticImpact(res.newlyUnlocked.length > 0 ? 'MEDIUM' : 'LIGHT');
    }
    if (res.newlyUnlocked.length > 0) {
      announceGemUnlocks(res.newlyUnlocked);
    }
    return res;
  }

  function awardConvertGems(count, opts) {
    if (!count || count <= 0) return null;
    var res = GemLedger.recordConvert(gemState, count, opts);
    gemState = res.state;
    persistGemLedger();
    renderNavGemChip(res.delta);
    if (typeof NativeBridge !== 'undefined' && res.delta > 0) {
      NativeBridge.hapticImpact(res.newlyUnlocked.length > 0 ? 'MEDIUM' : 'LIGHT');
    }
    if (res.newlyUnlocked.length > 0) {
      announceGemUnlocks(res.newlyUnlocked);
    }
    return res;
  }

  function awardAchievement(achievementId) {
    if (!achievementId || typeof GemLedger.recordAchievement !== 'function') return null;
    var res = GemLedger.recordAchievement(gemState, achievementId);
    if (!res.newlyAchieved && res.newlyUnlocked.length === 0) return res;
    gemState = res.state;
    persistGemLedger();
    renderNavGemChip(0);
    if (res.newlyUnlocked.length > 0) {
      if (typeof NativeBridge !== 'undefined') NativeBridge.hapticImpact('MEDIUM');
      announceGemUnlocks(res.newlyUnlocked);
    }
    return res;
  }

  function renderGemLedgerModal() {
    var total = GemLedger.getTotal(gemState);
    var rank = GemLedger.getRank(gemState);
    var unlocks = GemLedger.getUnlocks(gemState);
    var unlockedCount = 0;
    for (var i = 0; i < unlocks.length; i++) {
      if (unlocks[i].unlocked) unlockedCount++;
    }
    $('gem-rank-icon').textContent = rank.icon;
    $('gem-rank-title').textContent = rank.title;
    $('gem-total-num').textContent = total.toLocaleString();
    $('gem-rank-bar').style.width = rank.progressPct + '%';
    $('gem-rank-next').textContent = rank.nextMin !== null
      ? '次の称号「' + rank.nextTitle + '」まであと ' + rank.remainingToNext.toLocaleString() + ' ジェム'
      : '最高称号に到達しました！すべての特典が解放済みです';
    $('gem-stat-crafted').textContent = gemState.craftedTotal.toLocaleString();
    $('gem-stat-converted').textContent = gemState.convertedTotal.toLocaleString();
    $('gem-stat-chain').textContent = String(gemState.maxChain);
    var loupeSpec = GemLedger.getLoupeSpec(gemState);
    if ($('gem-stat-loupe')) {
      $('gem-stat-loupe').textContent = loupeSpec.level >= 4 ? 'Lv.4 (極)' : ('Lv.' + loupeSpec.level);
    }
    if ($('gem-stat-loupe-sub')) {
      $('gem-stat-loupe-sub').textContent = loupeSpec.tierName;
    }
    if ($('gem-stat-loupe-tile')) {
      $('gem-stat-loupe-tile').className = 'gem-stat-tile gem-stat-loupe is-lv' + loupeSpec.level;
    }
    $('gem-unlock-summary').textContent = unlockedCount + ' / ' + unlocks.length + ' 解放';

    var listEl = $('gem-unlock-list');
    clearEl(listEl);
    for (var j = 0; j < unlocks.length; j++) {
      var u = unlocks[j];
      var card = document.createElement('div');
      card.className = u.unlocked ? 'gem-unlock-item is-unlocked' : 'gem-unlock-item';

      var ico = document.createElement('span');
      ico.className = 'gem-unlock-ico';
      ico.textContent = u.unlocked ? u.icon : '🔒';

      var body = document.createElement('div');
      body.className = 'gem-unlock-body';

      var topRow = document.createElement('div');
      topRow.className = 'gem-unlock-top';
      var titleEl = document.createElement('strong');
      titleEl.className = 'gem-unlock-title';
      titleEl.textContent = u.title;
      var badge = document.createElement('span');
      badge.className = u.unlocked ? 'gem-unlock-badge is-unlocked' : 'gem-unlock-badge';
      badge.textContent = u.unlocked
        ? '✓ 解放済み'
        : (u.achievementLabel
          ? (u.achievementLabel + ' / あと ' + u.remaining.toLocaleString() + '💎')
          : ('あと ' + u.remaining.toLocaleString() + ' 💎（目標 ' + u.threshold.toLocaleString() + '）'));
      topRow.appendChild(titleEl);
      topRow.appendChild(badge);

      var descEl = document.createElement('p');
      descEl.className = 'gem-unlock-desc';
      descEl.textContent = u.desc;

      body.appendChild(topRow);
      body.appendChild(descEl);

      if (!u.unlocked) {
        var miniTrack = document.createElement('div');
        miniTrack.className = 'gem-mini-track';
        var miniFill = document.createElement('div');
        miniFill.className = 'gem-mini-fill';
        miniFill.style.width = u.progressPct + '%';
        miniTrack.appendChild(miniFill);
        body.appendChild(miniTrack);
      }

      card.appendChild(ico);
      card.appendChild(body);
      listEl.appendChild(card);
    }
  }

  function getMaxMyTabs() {
    return PlanEntitlements.getMaxMyTabs(planState);
  }

  function getMaxPersonas() {
    return PlanEntitlements.getMaxPersonas(planState);
  }

  function getActivePersonaMap() {
    return PersonaStore.getActivePersonaMap(personaState);
  }

  function persistPersona() {
    personaState = PersonaStore.saveState(storage, personaState);
  }

  var SVG_NS = 'http://www.w3.org/2000/svg';
  var ICON_PATHS = {
    grid: ['M3 3h7v7H3z', 'M14 3h7v7h-7z', 'M3 14h7v7H3z', 'M14 14h7v7h-7z'],
    zap: ['M13 2L3 14h7l-1 8 10-12h-7l1-8z'],
    sparkles: ['M12 3l1.8 4.6L18.5 9.5l-4.7 1.9L12 16l-1.8-4.6-4.7-1.9 4.7-1.9L12 3z', 'M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15z'],
    book: ['M4 19.5A2.5 2.5 0 0 1 6.5 17H20', 'M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z'],
    io: ['M16 3l4 4-4 4', 'M20 7H4', 'M8 21l-4-4 4-4', 'M4 17h16'],
    arrowRight: ['M5 12h14', 'M13 5l7 7-7 7'],
    chevronLeft: ['M15 18l-6-6 6-6'],
    chevronRight: ['M9 18l6-6-6-6'],
    shield: ['M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z', 'M9 12l2 2 4-4'],
    sort: ['M7 15l5 5 5-5', 'M7 9l5-5 5 5'],
    volumeOn: ['M11 5L6 9H2v6h4l5 4V5z', 'M15.54 8.46a5 5 0 0 1 0 7.07', 'M19.07 4.93a10 10 0 0 1 0 14.14'],
    volumeOff: ['M11 5L6 9H2v6h4l5 4V5z', 'M23 9l-6 6', 'M17 9l6 6'],
    sliders: ['M4 21v-7', 'M4 10V3', 'M12 21v-9', 'M12 8V3', 'M20 21v-5', 'M20 12V3', 'M1 14h6', 'M9 8h6', 'M17 16h6'],
    search: ['M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z', 'M21 21l-4.35-4.35'],
    x: ['M18 6L6 18', 'M6 6l12 12'],
    plus: ['M12 5v14', 'M5 12h14'],
    note: ['M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z', 'M14 2v6h6', 'M8 13h8', 'M8 17h6'],
    copy: ['M9 9h11v11H9z', 'M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1'],
    edit: ['M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7', 'M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z'],
    trash: ['M3 6h18', 'M8 6V4h8v2', 'M19 6l-1 14H6L5 6'],
    check: ['M20 6L9 17l-5-5'],
    send: ['M22 2L11 13', 'M22 2l-7 20-4-9-9-4 20-7z'],
    clock: ['M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z', 'M12 6v6l4 2'],
    mapPin: ['M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z', 'M12 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6z'],
    swap: ['M7 16V4', 'M3 8l4-4 4 4', 'M17 8v12', 'M13 16l4 4 4-4'],
    settings: [
      'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
      'M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.08a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z'
    ],
    rotateCcw: ['M3 12a9 9 0 1 0 3-6.7L3 8', 'M3 3v5h5'],
    lock: ['M7 11V7a5 5 0 0 1 10 0v4', 'M5 11h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2z'],
    user: ['M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2', 'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z'],
    camera: ['M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z', 'M12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z'],
    list: ['M8 6h13', 'M8 12h13', 'M8 18h13', 'M3 6h.01', 'M3 12h.01', 'M3 18h.01'],
    download: ['M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4', 'M7 10l5 5 5-5', 'M12 15V3'],
    alertTriangle: ['M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z', 'M12 9v4', 'M12 17h.01'],
    live: [
      'M12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
      'M8.46 15.54a5 5 0 0 1 0-7.08',
      'M15.54 8.46a5 5 0 0 1 0 7.08',
      'M5.64 18.36a9 9 0 0 1 0-12.72',
      'M18.36 5.64a9 9 0 0 1 0 12.72'
    ],
    zabunDoc: [
      'M6 2h9l5 5v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z',
      'M14 2v6h6',
      'M8 12h8',
      'M8 16h8',
      'M8 8h3'
    ],
    qrCode: [
      'M3 7V5a2 2 0 0 1 2-2h2',
      'M17 3h2a2 2 0 0 1 2 2v2',
      'M21 17v2a2 2 0 0 1-2 2h-2',
      'M7 21H5a2 2 0 0 1-2-2v-2',
      'M7.5 7.5h3.5v3.5H7.5z',
      'M13 7.5h3.5v3.5H13z',
      'M7.5 13h3.5v3.5H7.5z',
      'M13 13h1.5v1.5H13z',
      'M15.5 15.5h1.5v1.5h-1.5z'
    ]
  };

  // Hero Feature Slides (append new features or changelog highlights here)
  var HERO_FEATURE_SLIDES = [
    {
      kicker: 'FEATURES 01 — FREE INPUT & CORP',
      badge: '#変数名 ／ #法人格',
      title: '自由入力ジェム＆法人格の前後切替',
      desc: '毎回変わる宛名や件名を #担当者・#案件名 と書くだけで入力欄と履歴チップを自動生成。ジェム直後の半角スペース1個は出力時に自動で詰まり、#法人格 はボタン1つで前株・後株を切り替えられます。',
      example: '#法人格 #会社名 #担当者 様\n→ 株式会社サンプル商事 佐藤様'
    },
    {
      kicker: 'FEATURES 02 — CHOICE & MULTI',
      badge: '#A/B/C ／ #複数[A/B/C]',
      title: 'タップ選択肢＆チェック複数選択（自由入力付）',
      desc: '/ で区切ると1択ボタン、#複数[A/B/C] で複数チェック選択に。後ろに [、] や [改行] を付ければ区切り文字も自由に変えられ、どちらにも自由入力欄があるため候補外の表現もその場で入力できます。',
      example: '#確認/相談/承認  ／  #複数[発熱/咳/鼻水][、]\n→ 承認  ／  発熱、咳'
    },
    {
      kicker: 'FEATURES 03 — PERSONA',
      badge: '@氏名・@所属・@署名（固定7項目）',
      title: 'ペルソナ（@ジェム）自動反映＆誤送信ガード',
      desc: '設定に登録した7項目（@氏名・@所属・@住所・@メール・@電話番号・@活動名・@署名）を座文へ自動反映。各項目名は任意にリネームでき、コピー時に個人情報が含まれる場合は確認モーダルで誤送信を防ぎます。',
      example: '@所属 の @氏名 です。\n@署名'
    },
    {
      kicker: 'FEATURES 04 — DATE & BUSINESS DAY',
      badge: '#今日 ／ #今日+3営業日 ／ #今月末',
      title: '日付書式・営業日シフト・月末・日数差を自動化',
      desc: '#今日・#昨日・#明日 に [M/D(W)] や和暦 [GGEE年M月D日] を指定可能。土日を飛ばす #今日+3営業日、月末自動の #今月末、休暇日数を出す #今日2-#今日1[+1] までカレンダー連動で自動算出します。',
      example: '期限：#今日+3営業日[M/D(W)] ／ 支払：#今月末[YYYY/MM/DD]\n休暇期間：#今日2-#今日1[+1] → 計 4日間'
    },
    {
      kicker: 'FEATURES 05 — TIME & GPS LOCATION',
      badge: '#時刻+30 ／ #〇〇時1-#〇〇時2 ／ #挨拶 ／ #現在地',
      title: '時刻シフト・経過時間・自動挨拶＆GPS現在地',
      desc: '#時刻+30 で30分後の到着目安、#〇〇時1-#〇〇時2 で作業時間や経過時間を自動計算。#挨拶 は時間帯に合う挨拶を自動選択し、#現在地 はGPS連携で場所やGoogleマップURLを即挿入できます。',
      example: '#挨拶 ！ #時刻 出発 → #時刻+30 頃到着\n集合場所：#現在地（地図URL自動変換対応）'
    },
    {
      kicker: 'FEATURES 06 — OPTIONAL & CONDITION',
      badge: '#任意[...] ／ #条件[#ジェム=値:文]',
      title: '空欄なら行ごと消える #任意＆値連動の #条件',
      desc: '#任意[・備考：#備考] は中身が空欄なら見出しごと綺麗に省略され、不要な空行が残りません。#条件[#状態=破損あり:...] は特定の選択肢を選んだときだけ注意書きや案内文を自動出力します。',
      example: '#条件[#状態=破損あり:※至急、代替品を手配します。]\n#任意[・備考：#備考]'
    },
    {
      kicker: 'FEATURES 07 — CALC & TAX',
      badge: '#数量[数:5] ／ =#消費税[桁] ／ =#小計[桁]',
      title: 'ステッパー入力＆見積・消費税・割勘の自動計算',
      desc: '[数:初期値] でスマホテンキー＋「−/＋」ボタン付き入力欄を生成。四則演算や [桁] カンマ整形、10%／軽減8%の =#消費税[桁]、計算結果を別ジェムへ代入して再利用する =#小計[桁] まで安全に算出します。',
      example: '税抜 #単価*#数量=#消費税[桁] 円 → 税込 #単価*#数量+#消費税[桁] 円\n割勘：#合計/#人数[0,桁] 円'
    },
    {
      kicker: 'FEATURES 08 — SNS HASHTAG ESCAPE',
      badge: '## / @@ ／ ###変数名',
      title: 'SNSハッシュタグ・メンション用の ## / @@ エスケープ',
      desc: 'XやInstagramの #ハッシュタグ や @アカウントID をそのまま文字として残したい箇所は ## や @@ と書くだけでジェム展開せず出力。###推し名 や @@#相手ID のように動的な付与もできます。',
      example: '##推し活  @@rewrite_app  ###イベント名\n→ #推し活  @rewrite_app  #東京ドーム公演'
    },
    {
      kicker: 'FEATURES 09 — ZABUN CRAFT',
      badge: 'NEW クラフト編集UX',
      title: '語句選択で最大50箇所を連鎖ジェム化',
      desc: '元の文章を貼って「💎 ジェム選択」へ切り替えればスマホでもキーボードを出さずに語句をタップ／長押しルーペで範囲選択可能。ポップアップの # / @ から本文内の同一語句を最大50箇所まで一気に連鎖ジェム化できます。',
      example: '「💎 ジェム選択」→ 語句タップ → # ジェム化 → 本文内の全同一語句を連鎖変換'
    },
    {
      kicker: 'FEATURES 10 — SNS SHARE',
      badge: '座文鑑別書 ＋ 単体QR画像',
      title: '作った座文は、そのままSNSでシェア',
      desc: '穴埋め前の座文を「座文鑑別書」やダーク・ターミナルなどのテーマで画像化してSNSへシェアできます。色分けされたジェムで使い方がひと目で伝わり、2枚目に「単体QR画像」を添えれば受け取った人もそのまま利用OK。ジェムの中身は映らないので、宛名や @ペルソナ にデータを入れてあっても安心です。',
      example: '「座文スクショ」→ テーマ選択して保存（1枚目）＋ 単体QR画像（2枚目）をセットで投稿'
    },
    {
      kicker: 'FEATURES 11 — GEM LEDGER',
      badge: 'NEW ジェム帳＆アンロック',
      title: '総ジェム数で限定テーマ＆ルーペを強化',
      desc: 'ジェムの作成数や基本チュートリアル・QR活用の実績に応じて、限定鑑別書テーマ「慶兆紅白」「古墨歌人」「桜花絢爛」「黒王装美」「皇龍翠玉」やカーソル拡大「ジェムルーペ」の進化、プリズム連撃が解放されます。',
      example: '慶兆紅白(基本/50💎) → 古墨歌人(150💎) → 桜花絢爛(QR/400💎) → 黒王装美(1,000💎) → 皇龍翠玉(2,500💎)'
    },
    {
      kicker: 'FEATURES 12 — LIBRARY & AI',
      badge: '88座文・⭐タブ(最大99件)・AI支援',
      title: '定型8タブ88座文＋⭐タブ＆マイタブ',
      desc: 'ビジネス・バイト・幹事・売買交換・教育家庭・断り謝罪・ゲーム・告知の厳選88座文を標準搭載。よく使う座文を最大99件まで⭐タブへ集約でき、編集可能なマイタブ（9枠）やAI座文化も使えます。',
      example: '定型8タブ(88件) ＋ ⭐タブ(最大99件) ／ マイタブ(9枠) ／ AIサポート'
    }
  ];

  var OP_PALETTE = [
    '##', '@@', '+', '-', '×', '÷', '(', ')', '=', '[桁]', '[M/D(W)]',
    '#今日+3営業日[M/D]', '#今月末[M/D]', '#挨拶', '#複数[A/B/C]',
    '#任意[・備考：#備考]', '[数:1]', '#法人格', '#消費税[桁]'
  ];

  var GPS_HELPER_URL = 'https://sennindori.github.io/rewrite/gps-helper.html';

  var ui = {
    page: 'top',
    searchQuery: '',
    reorderMode: false,
    deleteMode: false,
    pendingDeleteSlotIdx: null,
    swapSourceIdx: null,
    dragSourceIdx: null,
    pendingGps: null,
    compose: {
      scope: storeState.activeScope || 'preset',
      tabId: storeState.activeScope === 'my' ? storeState.activeMyTabId : storeState.activePresetTabId,
      slotIdx: 0,
      editMode: false,
      directEdit: false,
      directText: '',
      overrideTemplate: null,
      values: {},
      phenomenonRoll: null,
      earnedFieldKeys: Object.create(null),
      sessionFillGems: 0
    },
    lastComposeSelection: {
      slotKey: '',
      phenomenonRoll: null,
      earnedFieldKeys: Object.create(null),
      sessionFillGems: 0
    },
    done: {
      text: '',
      copied: true,
      returnPage: 'compose'
    },
    snsImage: {
      mode: 'text',
      sizeId: 'sns_4_5',
      themeId: 'gem',
      title: '',
      text: '',
      dataUrl: '',
      objectUrl: '',
      blob: null,
      zoomed: false,
      phenomenonRoll: null,
      renderSeq: 0
    },
    pendingPersonaCopy: null,
    tutorial: {
      stepIdx: 0,
      editOpen: false,
      template: TemplatesStore.TUTORIAL_STEPS[0].template,
      values: {},
      completed: {}
    },
    reservedTargetId: 'edit-text-input',
    onetime: {
      locked: false,
      template: '',
      values: {},
      rolledTemplate: '',
      phenomenonRoll: null
    },
    timePicker: {
      mode: 'time',
      fieldKey: '',
      onApply: null
    }
  };

  var toastTimer = null;

  function $(id) {
    return document.getElementById(id);
  }

  function clearEl(el) {
    while (el.firstChild) {
      el.removeChild(el.firstChild);
    }
  }

  function createSvgIcon(name) {
    var svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.9');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('class', 'ui-icon');
    var paths = ICON_PATHS[name] || ICON_PATHS.sparkles;
    for (var i = 0; i < paths.length; i++) {
      var p = document.createElementNS(SVG_NS, 'path');
      p.setAttribute('d', paths[i]);
      svg.appendChild(p);
    }
    return svg;
  }

  function hydrateIcons() {
    var nodes = document.querySelectorAll('[data-icon]');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      clearEl(el);
      el.appendChild(createSvgIcon(el.getAttribute('data-icon')));
    }
  }

  function showToast(msg) {
    var toast = $('toast');
    toast.textContent = msg;
    toast.classList.add('show');
    if (toastTimer) {
      clearTimeout(toastTimer);
    }
    toastTimer = setTimeout(function () {
      toast.classList.remove('show');
    }, 2400);
  }

  function openGpsHelperPopup(onResult) {
    var helperUrl = GPS_HELPER_URL;
    try {
      if (window.location && /^https?:$/i.test(window.location.protocol) && !/googleusercontent\.com/i.test(window.location.hostname || '')) {
        var stripped = String(window.location.href || '').split('#')[0].split('?')[0];
        var slashIdx = stripped.lastIndexOf('/');
        if (slashIdx >= 8) helperUrl = stripped.slice(0, slashIdx + 1) + 'gps-helper.html';
      }
    } catch (_e) {}

    var checked = LocationHelper.validateHelperUrl(helperUrl);
    if (!checked.ok || !checked.url) {
      showToast('現在地GPSヘルパーを利用できません');
      return false;
    }
    var nonce = LocationHelper.createNonce();
    var openerOrigin = window.location && window.location.origin ? window.location.origin : '';
    var launchUrl = LocationHelper.buildHelperLaunchUrl(checked.url, nonce, openerOrigin);

    ui.pendingGps = {
      nonce: nonce,
      expectedOrigin: checked.origin,
      onResult: onResult
    };

    var popup = window.open(launchUrl, 'rewrite_gps_helper', 'width=460,height=580');
    if (!popup) {
      ui.pendingGps = null;
      showToast('ポップアップがブロックされました。ブラウザで許可してから再度お試しください');
      return false;
    }
    showToast('GPSヘルパーを開きました（位置情報を許可してください）');
    return true;
  }

  function launchGpsHelper(onResult) {
    if (typeof NativeBridge !== 'undefined' && NativeBridge.isNative()) {
      showToast('現在地を取得中...');
      NativeBridge.getCurrentPosition().then(function (res) {
        if (res && res.ok) {
          if (typeof onResult === 'function') onResult(res);
        } else {
          showToast((res && res.error) || '現在地を取得できませんでした');
        }
      });
      return true;
    }
    if (typeof navigator !== 'undefined' && navigator.geolocation && typeof navigator.geolocation.getCurrentPosition === 'function') {
      showToast('現在地を取得中...');
      try {
        navigator.geolocation.getCurrentPosition(
          function (pos) {
            var coords = pos && pos.coords ? pos.coords : {};
            var mapUrl = LocationHelper.buildCoordMapUrl(coords.latitude, coords.longitude);
            if (!mapUrl) {
              showToast('取得した位置情報が不正です');
              return;
            }
            if (typeof onResult === 'function') {
              onResult({
                ok: true,
                lat: coords.latitude,
                lng: coords.longitude,
                accuracy: Number.isFinite(coords.accuracy) ? Math.round(coords.accuracy) : null,
                url: mapUrl
              });
            }
          },
          function (err) {
            var msg = err && err.message ? String(err.message) : '';
            if (/permissions?\s*policy|disallowed|origin/i.test(msg)) {
              openGpsHelperPopup(onResult);
              return;
            }
            if (err && err.code === 1) {
              showToast('位置情報の利用が許可されていません。ブラウザの設定を確認してください');
            } else if (err && err.code === 3) {
              showToast('現在地の取得がタイムアウトしました。再度お試しください');
            } else {
              showToast('現在地を取得できませんでした');
            }
          },
          { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 }
        );
        return true;
      } catch (_geoErr) {
        return openGpsHelperPopup(onResult);
      }
    }
    return openGpsHelperPopup(onResult);
  }

  window.addEventListener('message', function (event) {
    if (!ui.pendingGps) return;
    var parsed = LocationHelper.parseGpsMessage(
      event.data,
      event.origin,
      ui.pendingGps.expectedOrigin,
      ui.pendingGps.nonce
    );
    if (parsed.ok) {
      var cb = ui.pendingGps.onResult;
      ui.pendingGps = null;
      if (typeof cb === 'function') {
        cb(parsed);
      }
    } else if (parsed.reason === 'gps_error' || parsed.reason === 'invalid_coords') {
      ui.pendingGps = null;
      showToast(parsed.error || '位置情報を取得できませんでした');
    }
  });

  function persistStore() {
    TemplatesStore.saveAll(storage, storeState);
  }

  function applyPersonaMapToValues(valuesObj, template, prevMap, nextMap, forceReplace) {
    if (!valuesObj || !template) return;
    var extracted = TagEngine.extractFields(template);
    for (var i = 0; i < extracted.fields.length; i++) {
      var f = extracted.fields[i];
      if (f.kind !== 'persona') continue;
      var cur = valuesObj[f.key] !== undefined ? String(valuesObj[f.key]) : '';
      var prevVal = prevMap && prevMap[f.key] !== undefined ? String(prevMap[f.key]) : '';
      var nextVal = nextMap && nextMap[f.key] !== undefined ? String(nextMap[f.key]) : '';
      if (forceReplace || cur === '' || cur === prevVal) {
        valuesObj[f.key] = nextVal;
      }
    }
  }

  function syncWorkspaceAfterPersonaChange(prevMap, forceReplace) {
    var nextMap = getActivePersonaMap();
    if (ui.page === 'compose') {
      if (ui.compose.editMode) {
        renderEditPalettes();
      } else {
        var info = getCurrentSlot();
        applyPersonaMapToValues(ui.compose.values, info.slot.text, prevMap, nextMap, forceReplace);
        renderCompose();
      }
    } else if (ui.page === 'onetime' && ui.onetime.locked) {
      applyPersonaMapToValues(ui.onetime.values, ui.onetime.template, prevMap, nextMap, forceReplace);
      renderOnetime();
    } else if (ui.page === 'tutorial') {
      applyPersonaMapToValues(ui.tutorial.values, ui.tutorial.template, prevMap, nextMap, forceReplace);
      renderTutorial();
    }
  }

  function renderPersonaActiveBar(barId, selectId, singleId, hasPersonaFields) {
    var bar = $(barId);
    if (!bar) return;
    bar.hidden = !hasPersonaFields;
    if (!hasPersonaFields) return;

    var active = PersonaStore.getActivePersona(personaState);
    var filledCount = PersonaStore.countFilledEntries(active);
    var sel = $(selectId);
    var single = $(singleId);

    if (personaState.personas.length > 1) {
      sel.hidden = false;
      single.hidden = true;
      clearEl(sel);
      for (var i = 0; i < personaState.personas.length; i++) {
        var p = personaState.personas[i];
        var opt = document.createElement('option');
        opt.value = p.id;
        opt.textContent = p.name;
        if (p.id === active.id) opt.selected = true;
        sel.appendChild(opt);
      }
    } else {
      sel.hidden = true;
      single.hidden = false;
      single.textContent = active.name + '（' + filledCount + '項目登録）';
    }
  }

  function getScopeTabs(scope) {
    return scope === 'my' ? storeState.myTabs : storeState.presetTabs;
  }

  function getActiveTab() {
    var scope = storeState.activeScope === 'my' ? 'my' : 'preset';
    var list = getScopeTabs(scope);
    var targetId = scope === 'my' ? storeState.activeMyTabId : storeState.activePresetTabId;
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === targetId) return list[i];
    }
    if (scope === 'my') storeState.activeMyTabId = list[0].id;
    else storeState.activePresetTabId = list[0].id;
    return list[0];
  }

  function getTabByScopeAndId(scope, tabId) {
    var list = getScopeTabs(scope);
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === tabId) return list[i];
    }
    return list[0];
  }

  function copyTextSafely(text) {
    var str = String(text || '');
    if (typeof NativeBridge !== 'undefined' && NativeBridge.isNative()) {
      return NativeBridge.copyText(str).then(function (nativeOk) {
        if (nativeOk) return true;
        return copyTextWebFallback(str);
      });
    }
    return copyTextWebFallback(str);
  }

  function copyTextViaExecCommand(str) {
    var execOk = false;
    try {
      var ta = document.createElement('textarea');
      ta.value = str;
      ta.setAttribute('readonly', 'readonly');
      ta.style.position = 'fixed';
      ta.style.top = '-9999px';
      ta.style.left = '-9999px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      ta.setSelectionRange(0, str.length);
      execOk = Boolean(document.execCommand && document.execCommand('copy'));
      document.body.removeChild(ta);
    } catch (_err) {
      execOk = false;
    }
    return execOk;
  }

  function copyTextWebFallback(str) {
    if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
      try {
        return navigator.clipboard.writeText(str).then(
          function () { return true; },
          function () { return copyTextViaExecCommand(str); }
        );
      } catch (_err2) {
        return Promise.resolve(copyTextViaExecCommand(str));
      }
    }

    return Promise.resolve(copyTextViaExecCommand(str));
  }

  function syncGlobalNav(pageName) {
    var navBtns = document.querySelectorAll('[data-nav]');
    var activeNav = pageName === 'compose' || pageName === 'done'
      ? (ui.compose && ui.compose.scope === 'onetime'
        ? 'onetime'
        : (ui.compose && ui.compose.scope === 'contact' ? (ui.compose.contactReturnPage || 'settings') : 'select'))
      : pageName;
    for (var i = 0; i < navBtns.length; i++) {
      navBtns[i].classList.toggle('active', navBtns[i].getAttribute('data-nav') === activeNav);
    }
  }

  var VIEWPORT_BASE_CONTENT = 'width=device-width, initial-scale=1.0, maximum-scale=1.0, viewport-fit=cover';
  var zoomResetTimer = null;

  function isFormControlEl(el) {
    if (!el || !el.tagName) return false;
    var tag = el.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
  }

  function blurActiveFormControl() {
    var ae = document.activeElement;
    if (isFormControlEl(ae) && typeof ae.blur === 'function') {
      ae.blur();
    }
  }

  function resetMobileViewportZoom(preserveScroll) {
    blurActiveFormControl();
    var vp = document.querySelector('meta[name="viewport"]');
    if (vp) {
      var isZoomed = Boolean(window.visualViewport && window.visualViewport.scale > 1.01);
      if (isZoomed) {
        // Brief content toggle forces iOS WebKit to recompute scale back to 1.0
        vp.setAttribute('content', 'width=device-width, initial-scale=1.0, minimum-scale=1.0, maximum-scale=1.0, viewport-fit=cover');
        setTimeout(function () {
          vp.setAttribute('content', VIEWPORT_BASE_CONTENT);
        }, 40);
      } else if (vp.getAttribute('content') !== VIEWPORT_BASE_CONTENT) {
        vp.setAttribute('content', VIEWPORT_BASE_CONTENT);
      }
    }
    if (!preserveScroll && typeof window.scrollTo === 'function' && window.visualViewport && window.visualViewport.scale > 1.01) {
      window.scrollTo(0, window.scrollY || 0);
    }
  }

  function navigate(pageName) {
    resetMobileViewportZoom(false);
    if (pageName !== 'onetime' && typeof stopQrCamera === 'function') {
      stopQrCamera();
    }
    ui.page = pageName;
    var pages = ['top', 'select', 'compose', 'done', 'tutorial', 'onetime', 'ai'];
    for (var i = 0; i < pages.length; i++) {
      var el = $('page-' + pages[i]);
      if (el) {
        el.classList.toggle('active', pages[i] === pageName);
      }
    }
    syncGlobalNav(pageName);
    var inComposeFocus = pageName === 'compose' && !ui.compose.editMode;
    document.body.classList.toggle('compose-focus-mode', inComposeFocus);
    document.body.classList.toggle('compose-review-mode', inComposeFocus && Boolean(ui.compose.reviewMode));
    document.body.classList.toggle('done-liquid-mode', pageName === 'done');
    $('mobile-sticky-bar').hidden = true;
    document.body.classList.toggle('has-mobile-sticky-bar', false);
    if (!inComposeFocus && ui.compose && ui.compose.autoAdvanceTimer) {
      clearTimeout(ui.compose.autoAdvanceTimer);
      ui.compose.autoAdvanceTimer = null;
    }

    if (typeof window.scrollTo === 'function') {
      window.scrollTo(0, 0);
    }

    if (pageName === 'top') renderTop();
    else if (pageName === 'select') renderSelect();
    else if (pageName === 'compose') renderCompose();
    else if (pageName === 'done') renderDone();
    else if (pageName === 'tutorial') renderTutorial();
    else if (pageName === 'onetime') renderOnetime();
    else if (pageName === 'ai') renderAi();
  }

  var modalStack = [];
  var savedBodyPaddingRight = '';

  function getFrontModalEl() {
    for (var i = modalStack.length - 1; i >= 0; i--) {
      var el = $(modalStack[i]);
      if (el && !el.hidden) return el;
    }
    return null;
  }

  function findScrollableAncestorInModal(node, modalEl) {
    var cur = node;
    while (cur && cur !== modalEl && cur !== document.body) {
      if (cur.nodeType === 1) {
        var style = window.getComputedStyle(cur);
        var ovY = style ? style.overflowY : '';
        var ovX = style ? style.overflowX : '';
        var canY = (ovY === 'auto' || ovY === 'scroll') && cur.scrollHeight > cur.clientHeight + 1;
        var canX = (ovX === 'auto' || ovX === 'scroll') && cur.scrollWidth > cur.clientWidth + 1;
        if (canY || canX) {
          return cur;
        }
      }
      cur = cur.parentNode;
    }
    return null;
  }

  function getPrimaryModalScroller(modalEl) {
    if (!modalEl) return null;
    var body = modalEl.querySelector('.modal-body');
    if (body && body.scrollHeight > body.clientHeight + 1) return body;
    var stage = modalEl.querySelector('.sns-preview-stage.is-tall-scroll');
    if (stage && stage.scrollHeight > stage.clientHeight + 1) return stage;
    return body || modalEl.querySelector('.modal-panel');
  }

  function hasModalScroll(modalEl) {
    if (!modalEl || modalEl.hidden) return false;
    var body = modalEl.querySelector('.modal-body');
    if (body && body.scrollHeight > body.clientHeight + 2) return true;
    var stage = modalEl.querySelector('.sns-preview-stage.is-tall-scroll');
    if (stage && stage.scrollHeight > stage.clientHeight + 2) return true;
    return false;
  }

  function syncModalScrollLock() {
    if (window.visualViewport && window.visualViewport.scale > 1.01) {
      return;
    }
    var front = getFrontModalEl();
    var shouldLock = Boolean(front && hasModalScroll(front));
    var isLocked = document.documentElement.classList.contains('modal-open');
    if (shouldLock && !isLocked) {
      var sbw = Math.max(0, window.innerWidth - document.documentElement.clientWidth);
      savedBodyPaddingRight = document.body.style.paddingRight || '';
      if (sbw > 0) {
        document.body.style.paddingRight = sbw + 'px';
      }
      document.documentElement.classList.add('modal-open');
      document.body.classList.add('modal-open');
    } else if (!shouldLock && isLocked) {
      document.documentElement.classList.remove('modal-open');
      document.body.classList.remove('modal-open');
      document.body.style.paddingRight = savedBodyPaddingRight;
    }
    for (var i = 0; i < modalStack.length; i++) {
      var m = $(modalStack[i]);
      if (m) m.style.zIndex = String(100 + i * 10);
    }
  }

  function focusModalFront(modalEl) {
    if (!modalEl) return;
    var scrollEl = modalEl.querySelector('.modal-body') || modalEl.querySelector('.modal-panel');
    if (scrollEl) {
      if (!scrollEl.hasAttribute('tabindex')) {
        scrollEl.setAttribute('tabindex', '-1');
      }
      try {
        scrollEl.focus({ preventScroll: true });
      } catch (_err) {
        scrollEl.focus();
      }
    }
  }

  function openModal(id) {
    blurActiveFormControl();
    var el = $(id);
    if (!el) return;
    var idx = modalStack.indexOf(id);
    if (idx !== -1) modalStack.splice(idx, 1);
    modalStack.push(id);
    el.hidden = false;
    var body = el.querySelector('.modal-body');
    if (body) body.scrollTop = 0;
    syncModalScrollLock();
    if (typeof window.requestAnimationFrame === 'function') {
      window.requestAnimationFrame(syncModalScrollLock);
    }
    focusModalFront(el);
  }

  function closeModal(id) {
    resetMobileViewportZoom(true);
    if (id === 'sns-image-modal') {
      cleanupSnsImageResources();
    }
    var el = $(id);
    if (el) {
      el.hidden = true;
      el.style.zIndex = '';
    }
    var idx = modalStack.indexOf(id);
    if (idx !== -1) modalStack.splice(idx, 1);
    syncModalScrollLock();
    var nextFront = getFrontModalEl();
    if (nextFront) focusModalFront(nextFront);
  }

  function closeAllModals() {
    resetMobileViewportZoom(true);
    cleanupSnsImageResources();
    var modals = document.querySelectorAll('.modal-backdrop');
    for (var i = 0; i < modals.length; i++) {
      modals[i].hidden = true;
      modals[i].style.zIndex = '';
    }
    modalStack = [];
    syncModalScrollLock();
  }

  var pendingConfirmCallback = null;

  function openConfirmModal(opts) {
    var cfg = opts || {};
    var modalEl = $('action-confirm-modal');
    if (!modalEl) {
      if (typeof cfg.onConfirm === 'function') cfg.onConfirm();
      return;
    }
    var iconEl = $('action-confirm-icon');
    var titleEl = $('action-confirm-title');
    var msgEl = $('action-confirm-msg');
    var cancelBtn = $('btn-action-confirm-cancel');
    var okBtn = $('btn-action-confirm-ok');

    if (iconEl) iconEl.textContent = cfg.icon || (cfg.danger === false ? '❓' : '⚠️');
    if (titleEl) titleEl.textContent = cfg.title || '操作の確認';
    if (msgEl) msgEl.textContent = cfg.message || 'この操作を実行しますか？';
    if (cancelBtn) cancelBtn.textContent = cfg.cancelLabel || 'キャンセル';
    if (okBtn) {
      okBtn.textContent = cfg.confirmLabel || '実行する';
      okBtn.className = cfg.danger === false ? 'btn btn-primary' : 'btn btn-danger-solid';
    }
    pendingConfirmCallback = typeof cfg.onConfirm === 'function' ? cfg.onConfirm : null;
    openModal('action-confirm-modal');
  }

  // ==================== RICH PREVIEW RENDERER ====================
  function renderRichPreview(container, rendered, fieldsContainer) {
    clearEl(container);
    var segs = rendered.segments || [];
    if (segs.length === 0) {
      container.textContent = rendered.text || '';
      return;
    }
    for (var i = 0; i < segs.length; i++) {
      (function (seg) {
        if (seg.type === 'text') {
          container.appendChild(document.createTextNode(seg.text));
        } else if (seg.type === 'missing') {
          var btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'seg-missing';
          btn.textContent = seg.text;
          btn.title = 'タップして入力欄へ移動';
          btn.addEventListener('click', function () {
            if (!fieldsContainer || !seg.key) return;
            var target = fieldsContainer.querySelector('[data-field-key="' + seg.key.replace(/"/g, '') + '"]');
            if (target) {
              target.scrollIntoView({ behavior: 'smooth', block: 'center' });
              var input = target.querySelector('input, textarea, button');
              if (input && typeof input.focus === 'function') {
                input.focus();
              }
            }
          });
          container.appendChild(btn);
        } else {
          var span = document.createElement('span');
          span.className = seg.type === 'calc' ? 'seg-calc' : (seg.type === 'persona' ? 'seg-persona' : 'seg-filled');
          span.textContent = seg.text;
          container.appendChild(span);
        }
      })(segs[i]);
    }
  }

  var heroSlideIdx = 0;
  var HERO_FEATURE_START_IDX = 3;
  var HERO_PRIVACY_SLIDE_IDX = HERO_FEATURE_START_IDX + HERO_FEATURE_SLIDES.length;
  var HERO_SLIDE_COUNT = HERO_PRIVACY_SLIDE_IDX + 1;
  var heroFeaturesMounted = false;

  function mountHeroFeatureSlides() {
    if (heroFeaturesMounted) return;
    var track = $('hero-slider-track');
    if (!track) return;
    heroFeaturesMounted = true;
    var privacySlide = $('hero-slide-privacy');
    if (privacySlide) {
      privacySlide.setAttribute('data-hero-slide', String(HERO_PRIVACY_SLIDE_IDX));
    }
    for (var i = 0; i < HERO_FEATURE_SLIDES.length; i++) {
      var fs = HERO_FEATURE_SLIDES[i];
      var slideEl = document.createElement('div');
      slideEl.className = 'hero-slide';
      slideEl.setAttribute('data-hero-slide', String(HERO_FEATURE_START_IDX + i));
      slideEl.setAttribute('aria-hidden', 'true');

      var headRow = document.createElement('div');
      headRow.className = 'hero-brand-row hero-slide2-head';
      var brandText = document.createElement('div');
      brandText.className = 'hero-brand-text';

      var eyebrow = document.createElement('div');
      eyebrow.className = 'hero-eyebrow';
      var dot = document.createElement('span');
      dot.className = 'eyebrow-dot';
      var kicker = document.createElement('span');
      kicker.textContent = fs.kicker;
      eyebrow.appendChild(dot);
      eyebrow.appendChild(kicker);

      var h2 = document.createElement('h2');
      h2.className = 'hero-title hero-title-sub';
      h2.textContent = fs.title;

      brandText.appendChild(eyebrow);
      brandText.appendChild(h2);
      headRow.appendChild(brandText);

      var card = document.createElement('div');
      card.className = 'hero-feature-card';
      var badge = document.createElement('span');
      badge.className = 'hero-feature-badge';
      badge.textContent = fs.badge;
      var desc = document.createElement('p');
      desc.className = 'hero-feature-desc';
      desc.textContent = fs.desc;
      var ex = document.createElement('div');
      ex.className = 'hero-feature-example';
      ex.textContent = fs.example;

      card.appendChild(badge);
      card.appendChild(desc);
      card.appendChild(ex);

      slideEl.appendChild(headRow);
      slideEl.appendChild(card);
      if (privacySlide) {
        track.insertBefore(slideEl, privacySlide);
      } else {
        track.appendChild(slideEl);
      }
    }
  }

  function renderHeroSlider() {
    mountHeroFeatureSlides();
    var track = $('hero-slider-track');
    if (track) {
      track.style.transform = 'translateX(-' + (heroSlideIdx * 100) + '%)';
    }
    var slides = document.querySelectorAll('[data-hero-slide]');
    for (var s = 0; s < slides.length; s++) {
      slides[s].setAttribute('aria-hidden', s === heroSlideIdx ? 'false' : 'true');
    }
    var tabs = document.querySelectorAll('[data-hero-section]');
    for (var t = 0; t < tabs.length; t++) {
      var sec = tabs[t].getAttribute('data-hero-section');
      var isAct = (sec === 'intro' && heroSlideIdx === 0) ||
                  (sec === 'zabun' && heroSlideIdx === 1) ||
                  (sec === 'gem' && heroSlideIdx === 2) ||
                  (sec === 'features' && heroSlideIdx >= HERO_FEATURE_START_IDX);
      tabs[t].classList.toggle('active', isAct);
      tabs[t].setAttribute('aria-selected', isAct ? 'true' : 'false');
    }
    var cnt = $('hero-slide-counter');
    if (cnt) cnt.textContent = (heroSlideIdx + 1) + ' / ' + HERO_SLIDE_COUNT;

    var dotsWrap = $('hero-slider-dots');
    if (dotsWrap) {
      clearEl(dotsWrap);
      for (var d = 0; d < HERO_SLIDE_COUNT; d++) {
        (function (idx) {
          var btn = document.createElement('button');
          btn.type = 'button';
          btn.className = idx === heroSlideIdx ? 'hero-dot-btn active' : 'hero-dot-btn';
          btn.setAttribute('role', 'tab');
          btn.setAttribute('aria-selected', idx === heroSlideIdx ? 'true' : 'false');
          btn.setAttribute('aria-label', 'HEROスライド ' + (idx + 1));
          btn.addEventListener('click', function () {
            heroSlideIdx = idx;
            renderHeroSlider();
          });
          dotsWrap.appendChild(btn);
        })(d);
      }
    }
  }

  // ==================== 1. TOP SCREEN ====================
  function renderTop() {
    renderHeroSlider();

    $('top-storage-status').textContent = storage.isPersistent()
      ? 'データは端末内保存（ログイン不要・ブラウザ内保存）'
      : '一時メモリ保存（ログイン不要・プライベート閲覧中）';
  }

  // ==================== 2. SELECT SCREEN ====================
  function createStarSvg(filled) {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', '15');
    svg.setAttribute('height', '15');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    var path = document.createElementNS(ns, 'path');
    path.setAttribute('d', 'M12 2.5l2.92 5.92 6.53.95-4.73 4.61 1.12 6.51L12 17.42l-5.84 3.07 1.12-6.51-4.73-4.61 6.53-.95L12 2.5z');
    path.setAttribute('fill', filled ? 'currentColor' : 'none');
    path.setAttribute('stroke', 'currentColor');
    path.setAttribute('stroke-width', '2');
    path.setAttribute('stroke-linejoin', 'round');
    svg.appendChild(path);
    return svg;
  }

  function buildSlotCard(opts) {
    var slot = opts.slot;
    var slotIdx = opts.slotIdx;
    var isEmpty = !slot.label && !slot.text;
    var isFavorite = !isEmpty && Boolean(opts.isFavorite);
    var extracted = isEmpty ? { tagCount: 0 } : TagEngine.extractFields(slot.text);
    var tier = TagEngine.getTagTier(extracted.tagCount);

    var card = document.createElement('div');
    card.setAttribute('role', 'button');
    card.setAttribute('tabindex', '0');
    card.className = 'slot-card ' + (isEmpty ? 'empty' : tier);
    if (isFavorite) {
      card.classList.add('is-favorite');
    }
    if (opts.selectedSwap) {
      card.classList.add('selected-swap');
    }
    if (opts.deleteMode && !isEmpty) {
      card.classList.add('delete-target');
    }
    if (opts.selectedDelete) {
      card.classList.add('selected-delete');
    }
    if (opts.draggable) {
      card.setAttribute('draggable', 'true');
    }
    card.addEventListener('keydown', function (ev) {
      if (ev.target !== card) return;
      if (ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        card.click();
      }
    });

    // Large background number watermark (1..20)
    var bgNum = document.createElement('span');
    bgNum.className = 'slot-bg-num' + (slotIdx + 1 >= 10 ? ' is-two-digit' : '');
    bgNum.setAttribute('aria-hidden', 'true');
    bgNum.textContent = String(slotIdx + 1);
    card.appendChild(bgNum);

    var head = document.createElement('div');
    head.className = 'slot-head';

    var headLeft = document.createElement('div');
    headLeft.className = 'slot-head-left';

    if (!isEmpty && typeof opts.onToggleFavorite === 'function') {
      var favBtn = document.createElement('button');
      favBtn.type = 'button';
      favBtn.className = 'slot-fav-btn' + (isFavorite ? ' active' : '');
      favBtn.setAttribute('aria-pressed', isFavorite ? 'true' : 'false');
      favBtn.setAttribute('aria-label', isFavorite ? 'お気に入りを解除' : 'お気に入りに登録（最上部に固定）');
      favBtn.title = isFavorite ? 'お気に入りを解除' : 'お気に入りに登録（最上部に固定）';
      favBtn.appendChild(createStarSvg(isFavorite));
      favBtn.addEventListener('click', function (ev) {
        ev.stopPropagation();
        opts.onToggleFavorite();
      });
      headLeft.appendChild(favBtn);
    }

    if (opts.tabBadge) {
      var tabBadge = document.createElement('span');
      tabBadge.className = 'slot-tab-badge';
      tabBadge.textContent = opts.tabBadge;
      headLeft.appendChild(tabBadge);
    }

    head.appendChild(headLeft);

    var tagPill = document.createElement('span');
    tagPill.className = 'slot-tag-pill ' + tier;
    tagPill.textContent = isEmpty ? '空き' : (opts.deleteMode ? '削除対象' : extracted.tagCount + ' ジェム');
    head.appendChild(tagPill);

    var labelDiv = document.createElement('div');
    labelDiv.className = 'slot-label';
    labelDiv.textContent = isEmpty ? '＋ 新規登録' : (slot.label || '無題の座文');

    var snipDiv = document.createElement('div');
    snipDiv.className = 'slot-snippet';
    snipDiv.textContent = isEmpty
      ? 'タップして座文を作成'
      : slot.text.replace(/\s+/g, ' ').slice(0, 32);

    card.appendChild(head);
    card.appendChild(labelDiv);
    card.appendChild(snipDiv);
    return card;
  }

  function handleToggleSlotFavorite(tabId, slotIdx) {
    var toggled = TemplatesStore.toggleFavorite(storeState.favorites, tabId, slotIdx, storeState.qrFavorites);
    if (toggled.limitReached) {
      showToast(toggled.error || '⭐タブは最大99件まで登録できます');
      return;
    }
    storeState.favorites = toggled.favorites;
    persistStore();
    showToast(toggled.isFavorite ? '⭐タブに登録しました' : '⭐タブから解除しました');
    renderSelect();
  }

  function confirmRemoveQrFavorite(qrId, label, onAfter) {
    var name = label || 'QR座文';
    openConfirmModal({
      title: 'QR座文を⭐タブから削除しますか？',
      message: '「' + name + '」はQRから取り込んだ座文のため、⭐を外すと完全に削除されます。\n（残しておきたい場合は、先に「編集（マイタブ保存）」でマイタブへ保存してください）',
      confirmLabel: '⭐を外して削除',
      danger: true,
      onConfirm: function () {
        var res = TemplatesStore.removeQrFavorite(storeState.qrFavorites, qrId);
        storeState.qrFavorites = res.qrFavorites;
        persistStore();
        showToast('QR座文を⭐タブから削除しました');
        if (typeof onAfter === 'function') onAfter();
      }
    });
  }

  function renderSelect() {
    var isMyScope = storeState.activeScope === 'my';
    var isFavScope = storeState.activeScope === 'fav';
    var isPresetScope = !isMyScope && !isFavScope;
    if (!isMyScope && ui.reorderMode) {
      ui.reorderMode = false;
      ui.swapSourceIdx = null;
    }
    if (!isMyScope && ui.deleteMode) {
      ui.deleteMode = false;
      ui.pendingDeleteSlotIdx = null;
    }

    var presetSlotTotal = 0;
    for (var pi = 0; pi < storeState.presetTabs.length; pi++) {
      for (var ps = 0; ps < storeState.presetTabs[pi].slots.length; ps++) {
        if (storeState.presetTabs[pi].slots[ps].label || storeState.presetTabs[pi].slots[ps].text) {
          presetSlotTotal += 1;
        }
      }
    }
    var mySlotTotal = 0;
    for (var mi = 0; mi < storeState.myTabs.length; mi++) {
      for (var ms = 0; ms < storeState.myTabs[mi].slots.length; ms++) {
        if (storeState.myTabs[mi].slots[ms].label || storeState.myTabs[mi].slots[ms].text) {
          mySlotTotal += 1;
        }
      }
    }
    var favItems = TemplatesStore.getFavoriteSlots(storeState.presetTabs, storeState.myTabs, storeState.favorites, storeState.qrFavorites);

    var maxMyTabs = getMaxMyTabs();
    var addCheck = PlanEntitlements.canAddMyTab(storeState.myTabs.length, planState);

    $('scope-preset-count').textContent = String(presetSlotTotal);
    $('scope-my-count').textContent = String(mySlotTotal);
    if ($('scope-fav-count')) $('scope-fav-count').textContent = String(favItems.length);
    $('btn-scope-preset').classList.toggle('active', isPresetScope);
    $('btn-scope-preset').setAttribute('aria-selected', isPresetScope ? 'true' : 'false');
    $('btn-scope-my').classList.toggle('active', isMyScope);
    $('btn-scope-my').setAttribute('aria-selected', isMyScope ? 'true' : 'false');
    if ($('btn-scope-fav')) {
      $('btn-scope-fav').classList.toggle('active', isFavScope);
      $('btn-scope-fav').setAttribute('aria-selected', isFavScope ? 'true' : 'false');
    }

    $('select-count-pill').textContent = isFavScope
      ? '⭐タブ（' + favItems.length + ' / ' + TemplatesStore.MAX_FAVORITES + '件）'
      : (isMyScope
        ? 'マイ ' + storeState.myTabs.length + '/' + maxMyTabs + 'タブ（' + mySlotTotal + '件）'
        : '定型 ' + storeState.presetTabs.length + 'タブ / ' + presetSlotTotal + '件');

    // Show My-Tab toolbar directly below scope switcher only when My Tabs is active
    $('my-tab-toolbar').hidden = !isMyScope;
    $('btn-select-reorder').hidden = !isMyScope;
    $('btn-select-delete').hidden = !isMyScope;
    $('btn-select-tabs').hidden = !isMyScope;
    $('btn-quick-add-tab').hidden = !isMyScope;
    $('btn-quick-add-tab').classList.toggle('locked-add', !addCheck.allowed);
    $('btn-quick-add-tab').title = addCheck.allowed
      ? 'マイタブを追加'
      : 'マイタブ枠を増やす（Proプラン準備中）';
    $('preset-readonly-bar').hidden = !isPresetScope;

    var query = ui.searchQuery.trim();
    $('btn-clear-search').hidden = !query;
    $('search-results-wrap').hidden = !query;
    $('select-normal-wrap').hidden = Boolean(query);

    if (query) {
      var hits = TemplatesStore.searchAllSlots(storeState.presetTabs, storeState.myTabs, query, storeState.qrFavorites);
      $('search-results-count').textContent = '「' + query + '」の検索結果：' + hits.length + '件（定型・マイ・QR横断）';
      var resGrid = $('search-results-grid');
      clearEl(resGrid);
      if (hits.length === 0) {
        var none = document.createElement('p');
        none.className = 'muted-text';
        none.textContent = '一致する座文が見つかりませんでした。別のキーワードでお試しください。';
        resGrid.appendChild(none);
      } else {
        for (var h = 0; h < hits.length; h++) {
          (function (hit) {
            var isQrHit = hit.scope === 'qr';
            var badgePrefix = isQrHit ? '[QR] ' : (hit.scope === 'my' ? '[マイ] ' : '[定型] ');
            var card = buildSlotCard({
              slot: hit.slot,
              slotIdx: hit.slotIdx,
              tabBadge: badgePrefix + hit.tabName,
              isFavorite: isQrHit ? true : TemplatesStore.isSlotFavorite(storeState.favorites, hit.tabId, hit.slotIdx),
              onToggleFavorite: function () {
                if (isQrHit) {
                  confirmRemoveQrFavorite(hit.qrId, hit.slot.label, renderSelect);
                } else {
                  handleToggleSlotFavorite(hit.tabId, hit.slotIdx);
                }
              },
              draggable: false
            });
            card.addEventListener('click', function () {
              if (isQrHit) {
                var qrItem = TemplatesStore.findQrFavoriteById(storeState.qrFavorites, hit.qrId);
                if (qrItem) openQrFavCompose(qrItem);
                return;
              }
              storeState.activeScope = hit.scope;
              if (hit.scope === 'my') storeState.activeMyTabId = hit.tabId;
              else storeState.activePresetTabId = hit.tabId;
              persistStore();
              openCompose(hit.scope, hit.tabId, hit.slotIdx, false);
            });
            resGrid.appendChild(card);
          })(hits[h]);
        }
      }
      return;
    }

    var tabbar = $('tabbar');
    if (tabbar && tabbar.parentElement) {
      tabbar.parentElement.hidden = isFavScope;
    }

    $('btn-select-reorder').setAttribute('aria-pressed', ui.reorderMode ? 'true' : 'false');
    $('reorder-banner').hidden = !(isMyScope && ui.reorderMode);
    $('btn-select-delete').setAttribute('aria-pressed', ui.deleteMode ? 'true' : 'false');
    $('delete-mode-banner').hidden = !(isMyScope && ui.deleteMode);

    var grid = $('slot-grid');
    clearEl(grid);

    if (isFavScope) {
      $('select-delete-confirm').hidden = true;
      if (favItems.length === 0) {
        var emptyBox = document.createElement('div');
        emptyBox.className = 'fav-empty-card';
        var emptyTitle = document.createElement('div');
        emptyTitle.className = 'fav-empty-title';
        emptyTitle.textContent = '⭐タブにはまだ座文がありません';
        var emptyDesc = document.createElement('p');
        emptyDesc.className = 'fav-empty-desc';
        emptyDesc.textContent = '定型タブ・マイタブの「☆」や、QR読み取りモードで読み込んだ座文を⭐登録すると、ここに最大99件までまとめてすぐ呼び出せます。';
        var goBtn = document.createElement('button');
        goBtn.type = 'button';
        goBtn.className = 'btn btn-soft btn-sm';
        goBtn.textContent = '定型タブから探す';
        goBtn.addEventListener('click', function () {
          storeState.activeScope = 'preset';
          persistStore();
          renderSelect();
        });
        emptyBox.appendChild(emptyTitle);
        emptyBox.appendChild(emptyDesc);
        emptyBox.appendChild(goBtn);
        grid.appendChild(emptyBox);
        return;
      }

      for (var fi = 0; fi < favItems.length; fi++) {
        (function (item) {
          var isQrItem = item.scope === 'qr';
          var badgePrefix = isQrItem ? '[QR] ' : (item.scope === 'my' ? '[マイ] ' : '[定型] ');
          var card = buildSlotCard({
            slot: item.slot,
            slotIdx: item.slotIdx,
            tabBadge: badgePrefix + item.tabName,
            isFavorite: true,
            onToggleFavorite: function () {
              if (isQrItem) {
                confirmRemoveQrFavorite(item.qrId, item.slot.label, renderSelect);
              } else {
                handleToggleSlotFavorite(item.tabId, item.slotIdx);
              }
            },
            draggable: false
          });
          card.addEventListener('click', function () {
            if (isQrItem) {
              var qrObj = TemplatesStore.findQrFavoriteById(storeState.qrFavorites, item.qrId);
              if (qrObj) openQrFavCompose(qrObj);
              return;
            }
            openCompose(item.scope, item.tabId, item.slotIdx, false);
          });
          grid.appendChild(card);
        })(favItems[fi]);
      }
      return;
    }

    var scopeList = getScopeTabs(storeState.activeScope);
    var activeTab = getActiveTab();
    clearEl(tabbar);

    for (var i = 0; i < scopeList.length; i++) {
      (function (tab) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = tab.id === activeTab.id ? 'tab-pill active' : 'tab-pill';
        btn.setAttribute('role', 'tab');
        btn.setAttribute('aria-selected', tab.id === activeTab.id ? 'true' : 'false');
        btn.textContent = tab.name;
        btn.addEventListener('click', function () {
          if (isMyScope) storeState.activeMyTabId = tab.id;
          else storeState.activePresetTabId = tab.id;
          ui.swapSourceIdx = null;
          ui.pendingDeleteSlotIdx = null;
          persistStore();
          renderSelect();
        });
        tabbar.appendChild(btn);
        if (tab.id === activeTab.id && typeof btn.scrollIntoView === 'function') {
          setTimeout(function () {
            btn.scrollIntoView({ behavior: 'auto', block: 'nearest', inline: 'center' });
          }, 0);
        }
      })(scopeList[i]);
    }

    var delConfirmEl = $('select-delete-confirm');
    if (isMyScope && ui.deleteMode && ui.pendingDeleteSlotIdx !== null) {
      var targetDelSlot = activeTab.slots[ui.pendingDeleteSlotIdx];
      if (targetDelSlot && (targetDelSlot.label || targetDelSlot.text)) {
        delConfirmEl.hidden = false;
        $('select-delete-confirm-text').textContent =
          '「[' + (ui.pendingDeleteSlotIdx + 1) + '] ' + (targetDelSlot.label || '無題の座文') + '」を削除しますか？';
      } else {
        ui.pendingDeleteSlotIdx = null;
        delConfirmEl.hidden = true;
      }
    } else {
      delConfirmEl.hidden = true;
    }

    // Normal Preset/My tabs keep fixed [1]..[20] slot order so spatial memory & My-Tab reorder stay intact
    var orderedIndices = TemplatesStore.getOrderedSlotIndices(activeTab, storeState.favorites, {
      hideEmpty: !isMyScope,
      disableFavoriteSort: true
    });

    for (var oi = 0; oi < orderedIndices.length; oi++) {
      (function (slotIdx, slot) {
        var isEmpty = !slot.label && !slot.text;
        var card = buildSlotCard({
          slot: slot,
          slotIdx: slotIdx,
          isFavorite: TemplatesStore.isSlotFavorite(storeState.favorites, activeTab.id, slotIdx),
          onToggleFavorite: (!isEmpty && !(isMyScope && (ui.deleteMode || ui.reorderMode)))
            ? function () { handleToggleSlotFavorite(activeTab.id, slotIdx); }
            : null,
          selectedSwap: isMyScope && ui.swapSourceIdx === slotIdx,
          deleteMode: isMyScope && ui.deleteMode,
          selectedDelete: isMyScope && ui.deleteMode && ui.pendingDeleteSlotIdx === slotIdx,
          draggable: isMyScope && !ui.deleteMode
        });

        card.addEventListener('click', function () {
          if (isMyScope && ui.deleteMode) {
            if (isEmpty) {
              showToast('削除したい座文をタップしてください');
              return;
            }
            ui.pendingDeleteSlotIdx = ui.pendingDeleteSlotIdx === slotIdx ? null : slotIdx;
            renderSelect();
            return;
          }
          if (isMyScope && ui.reorderMode) {
            if (ui.swapSourceIdx === null) {
              ui.swapSourceIdx = slotIdx;
              renderSelect();
            } else if (ui.swapSourceIdx === slotIdx) {
              ui.swapSourceIdx = null;
              renderSelect();
            } else {
              storeState.myTabs = TemplatesStore.swapSlots(storeState.myTabs, activeTab.id, ui.swapSourceIdx, slotIdx);
              storeState.favorites = TemplatesStore.swapFavoritesForTab(storeState.favorites, activeTab.id, ui.swapSourceIdx, slotIdx);
              storeState.tabs = storeState.myTabs;
              ui.swapSourceIdx = null;
              persistStore();
              showToast('カードの順番を入れ替えました');
              renderSelect();
            }
            return;
          }
          openCompose(storeState.activeScope, activeTab.id, slotIdx, isMyScope && isEmpty);
        });

        if (isMyScope) {
          card.addEventListener('dragstart', function () {
            ui.dragSourceIdx = slotIdx;
          });
          card.addEventListener('dragover', function (e) {
            e.preventDefault();
          });
          card.addEventListener('drop', function (e) {
            e.preventDefault();
            if (ui.dragSourceIdx !== null && ui.dragSourceIdx !== slotIdx) {
              storeState.myTabs = TemplatesStore.swapSlots(storeState.myTabs, activeTab.id, ui.dragSourceIdx, slotIdx);
              storeState.favorites = TemplatesStore.swapFavoritesForTab(storeState.favorites, activeTab.id, ui.dragSourceIdx, slotIdx);
              storeState.tabs = storeState.myTabs;
              ui.dragSourceIdx = null;
              persistStore();
              showToast('カードの順番を入れ替えました');
              renderSelect();
            }
          });
        }

        grid.appendChild(card);
      })(orderedIndices[oi], activeTab.slots[orderedIndices[oi]]);
    }
  }

  // ==================== SHARED DYNAMIC FORM RENDERER ====================
  function renderDynamicForm(opts) {
    var template = opts.template;
    var values = opts.values;
    var fieldsContainer = opts.fieldsContainer;
    var calcsContainer = opts.calcsContainer;
    var showHistory = opts.showHistory !== false;
    var rootOnChange = opts.onChange;
    var onFieldInteract = opts.onFieldInteract;
    var onSwapCalc = opts.onSwapCalc;
    var onAutoAdvance = opts.onAutoAdvance;
    var onEnterAdvance = opts.onEnterAdvance;

    function bindEnterAdvance(el, idx, field) {
      if (!el || typeof onEnterAdvance !== 'function') return;
      el.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter' && !ev.isComposing && !ev.metaKey && !ev.ctrlKey && !ev.shiftKey) {
          ev.preventDefault();
          onEnterAdvance(idx, field);
        }
      });
    }

    var extracted = TagEngine.extractFields(template);
    var rendered = TagEngine.renderTemplate(template, values, { personaValues: getActivePersonaMap() });

    clearEl(fieldsContainer);
    clearEl(calcsContainer);

    if (extracted.fields.length === 0) {
      var emptyMsg = document.createElement('p');
      emptyMsg.className = 'muted-text';
      emptyMsg.textContent = 'この座文には入力が必要なジェムがありません。このままコピーできます。';
      fieldsContainer.appendChild(emptyMsg);
    }

    for (var i = 0; i < extracted.fields.length; i++) {
      (function (field, idx) {
        function onChange(textInputOnly) {
          if (typeof onFieldInteract === 'function') {
            onFieldInteract(field.key, values[field.key], field.kind);
          }
          if (typeof rootOnChange === 'function') {
            rootOnChange(textInputOnly);
          }
        }
        var group = document.createElement('div');
        group.className = 'field-group';
        group.setAttribute('data-field-key', field.key);
        var inputId = 'dyn-field-' + opts.prefix + '-' + idx;

        var labelRow = document.createElement('div');
        labelRow.className = 'field-label-row';
        var label = document.createElement('label');
        label.className = 'field-label';
        label.setAttribute('for', inputId);
        label.textContent =
          field.kind === 'persona'
            ? field.key
            : field.kind === 'multi'
              ? '#複数[' + field.label + ']'
              : '#' + field.key;
        labelRow.appendChild(label);

        var badge = document.createElement('span');
        badge.className = field.kind === 'persona'
          ? (field.optional ? 'tag-badge badge-persona badge-optional' : 'tag-badge badge-persona')
          : (field.optional ? 'tag-badge badge-optional' : 'tag-badge');
        var kindLabel =
          field.kind === 'persona'
            ? 'ペルソナ'
            : field.kind === 'choice'
              ? '選択'
              : field.kind === 'multi'
                ? '複数選択'
                : field.kind === 'greeting'
                  ? '自動あいさつ'
                  : field.kind === 'number'
                    ? '数値'
                    : field.kind === 'date'
                      ? '日付'
                      : field.kind === 'time'
                        ? '時刻'
                        : field.kind === 'hour'
                          ? '時間'
                          : field.kind === 'corp'
                            ? '法人格'
                            : field.kind === 'location'
                              ? '現在地'
                              : field.numericHint
                                ? '数値入力'
                                : '入力';
        badge.textContent = field.optional ? kindLabel + '・任意' : kindLabel;
        labelRow.appendChild(badge);
        group.appendChild(labelRow);

        if (field.kind === 'corp') {
          var corpRow = document.createElement('div');
          corpRow.className = 'pill-group';
          var corpPillEls = [];
          for (var c = 0; c < TagEngine.CORP_TYPES.length; c++) {
            (function (corpName) {
              var pill = document.createElement('button');
              pill.type = 'button';
              pill.className = values[field.key] === corpName ? 'choice-pill active' : 'choice-pill';
              pill.textContent = corpName;
              pill.addEventListener('click', function () {
                values[field.key] = corpName;
                onChange();
              });
              corpPillEls.push({ val: corpName, el: pill });
              corpRow.appendChild(pill);
            })(TagEngine.CORP_TYPES[c]);
          }
          group.appendChild(corpRow);

          var isCorpPreset = TagEngine.CORP_TYPES.indexOf(values[field.key]) !== -1;
          var corpCustomInput = document.createElement('input');
          corpCustomInput.id = inputId;
          corpCustomInput.type = 'text';
          corpCustomInput.className =
            !isCorpPreset && values[field.key] ? 'custom-choice-input has-value' : 'custom-choice-input';
          corpCustomInput.value = !isCorpPreset && values[field.key] ? values[field.key] : '';
          corpCustomInput.placeholder = 'その他の法人格を自由入力（例: 医療法人、NPO法人）';
          corpCustomInput.addEventListener('input', function () {
            var typed = corpCustomInput.value;
            values[field.key] = typed.trim() ? typed : TagEngine.CORP_TYPES[0];
            var matchedPreset = TagEngine.CORP_TYPES.indexOf(values[field.key]) !== -1;
            corpCustomInput.classList.toggle('has-value', Boolean(typed.trim()) && !matchedPreset);
            for (var cp = 0; cp < corpPillEls.length; cp++) {
              corpPillEls[cp].el.classList.toggle('active', corpPillEls[cp].val === values[field.key]);
            }
            onChange(true);
          });
          group.appendChild(corpCustomInput);

          var posRow = document.createElement('div');
          posRow.className = 'pill-group';
          var posOpts = [
            { id: 'before', text: '前株（株式会社〇〇）' },
            { id: 'after', text: '後株（〇〇株式会社）' }
          ];
          for (var po = 0; po < posOpts.length; po++) {
            (function (pOpt) {
              var pBtn = document.createElement('button');
              pBtn.type = 'button';
              var isAct = (values.__corpPos || 'before') === pOpt.id;
              pBtn.className = isAct ? 'choice-pill active' : 'choice-pill';
              pBtn.textContent = pOpt.text;
              pBtn.addEventListener('click', function () {
                values.__corpPos = pOpt.id;
                onChange();
              });
              posRow.appendChild(pBtn);
            })(posOpts[po]);
          }
          group.appendChild(posRow);
        } else if (field.kind === 'choice') {
          var choiceRow = document.createElement('div');
          choiceRow.className = 'pill-group';
          var choicePillEls = [];
          for (var o = 0; o < field.options.length; o++) {
            (function (optVal) {
              var pill = document.createElement('button');
              pill.type = 'button';
              pill.className = values[field.key] === optVal ? 'choice-pill active' : 'choice-pill';
              pill.textContent = optVal;
              pill.addEventListener('click', function () {
                values[field.key] = optVal;
                onChange();
                if (typeof onAutoAdvance === 'function') onAutoAdvance(idx, field);
              });
              choicePillEls.push({ val: optVal, el: pill });
              choiceRow.appendChild(pill);
            })(field.options[o]);
          }
          group.appendChild(choiceRow);

          var isChoicePreset = field.options.indexOf(values[field.key]) !== -1;
          var choiceCustomInput = document.createElement('input');
          choiceCustomInput.id = inputId;
          choiceCustomInput.type = 'text';
          choiceCustomInput.className =
            !isChoicePreset && values[field.key] ? 'custom-choice-input has-value' : 'custom-choice-input';
          choiceCustomInput.value = !isChoicePreset && values[field.key] ? values[field.key] : '';
          choiceCustomInput.placeholder = '候補にない場合は自由入力...';
          choiceCustomInput.addEventListener('input', function () {
            var typed = choiceCustomInput.value;
            values[field.key] = typed.trim() ? typed : field.options[0];
            var matchedPreset = field.options.indexOf(values[field.key]) !== -1;
            choiceCustomInput.classList.toggle('has-value', Boolean(typed.trim()) && !matchedPreset);
            for (var chp = 0; chp < choicePillEls.length; chp++) {
              choicePillEls[chp].el.classList.toggle('active', choicePillEls[chp].val === values[field.key]);
            }
            onChange(true);
          });
          bindEnterAdvance(choiceCustomInput, idx, field);
          group.appendChild(choiceCustomInput);
        } else if (field.kind === 'multi') {
          var multiRow = document.createElement('div');
          multiRow.className = 'pill-group';
          var currentSel = Array.isArray(values[field.key]) ? values[field.key] : [];
          var presetSelected = currentSel.filter(function (v) {
            return field.options.indexOf(v) !== -1;
          });
          var customSelected = currentSel.filter(function (v) {
            return field.options.indexOf(v) === -1;
          });

          var multiCustomInput = document.createElement('input');
          multiCustomInput.id = inputId;
          multiCustomInput.type = 'text';
          multiCustomInput.className =
            customSelected.length > 0 ? 'custom-choice-input has-value-multi' : 'custom-choice-input';
          multiCustomInput.value = customSelected.join('、');
          multiCustomInput.placeholder = '自由に追加（「、」区切りで複数追加可）';

          for (var mo = 0; mo < field.options.length; mo++) {
            (function (optVal) {
              var isChecked = presetSelected.indexOf(optVal) !== -1;
              var pill = document.createElement('button');
              pill.type = 'button';
              pill.className = isChecked ? 'multi-pill active' : 'multi-pill';
              pill.setAttribute('aria-pressed', isChecked ? 'true' : 'false');

              var chk = document.createElement('span');
              chk.className = 'multi-check';
              chk.textContent = isChecked ? '✓' : '';
              var txt = document.createElement('span');
              txt.textContent = optVal;

              pill.appendChild(chk);
              pill.appendChild(txt);
              pill.addEventListener('click', function () {
                var nextPresets = presetSelected.slice();
                var pos = nextPresets.indexOf(optVal);
                if (pos === -1) nextPresets.push(optVal);
                else nextPresets.splice(pos, 1);
                values[field.key] = TagEngine.mergeMultiValues(nextPresets, multiCustomInput.value);
                onChange();
              });
              multiRow.appendChild(pill);
            })(field.options[mo]);
          }
          group.appendChild(multiRow);

          multiCustomInput.addEventListener('input', function () {
            values[field.key] = TagEngine.mergeMultiValues(presetSelected, multiCustomInput.value);
            multiCustomInput.classList.toggle('has-value-multi', Boolean(multiCustomInput.value.trim()));
            onChange(true);
          });
          group.appendChild(multiCustomInput);
        } else if (field.kind === 'greeting') {
          var greetInput = document.createElement('input');
          greetInput.id = inputId;
          greetInput.type = 'text';
          greetInput.className = 'text-input';
          greetInput.value = values[field.key] || TagEngine.getAutoGreeting(new Date(), field.style);
          greetInput.addEventListener('input', function () {
            values[field.key] = greetInput.value;
            onChange(true);
          });
          bindEnterAdvance(greetInput, idx, field);
          group.appendChild(greetInput);

          var presetRow = document.createElement('div');
          presetRow.className = 'pill-group';
          var presets = TagEngine.getGreetingPresetOptions(field.style);
          for (var gp = 0; gp < presets.length; gp++) {
            (function (gText) {
              var pBtn = document.createElement('button');
              pBtn.type = 'button';
              pBtn.className = values[field.key] === gText ? 'choice-pill active' : 'choice-pill';
              pBtn.textContent = gText;
              pBtn.addEventListener('click', function () {
                values[field.key] = gText;
                onChange();
                if (typeof onAutoAdvance === 'function') onAutoAdvance(idx, field);
              });
              presetRow.appendChild(pBtn);
            })(presets[gp]);
          }
          group.appendChild(presetRow);
        } else if (field.kind === 'number') {
          var stepRow = document.createElement('div');
          stepRow.className = 'stepper-control';

          var stepVal = field.step || 1;
          var decimals = String(stepVal).indexOf('.') !== -1 ? String(stepVal).split('.')[1].length : 0;
          var hasCustomStep = stepVal !== 1;
          var stepLabel = hasCustomStep ? String(stepVal) : '';

          var minusBtn = document.createElement('button');
          minusBtn.type = 'button';
          minusBtn.className = hasCustomStep ? 'stepper-btn has-step-label' : 'stepper-btn';
          minusBtn.setAttribute('aria-label', field.key + ' を ' + stepVal + ' 減らす');
          minusBtn.textContent = '−' + stepLabel;

          var numInput = document.createElement('input');
          numInput.id = inputId;
          numInput.type = 'text';
          numInput.setAttribute('inputmode', 'decimal');
          numInput.className = 'text-input';
          numInput.value = values[field.key] !== undefined ? values[field.key] : field.defaultValue;
          numInput.placeholder = field.key + '（数値）';

          var plusBtn = document.createElement('button');
          plusBtn.type = 'button';
          plusBtn.className = hasCustomStep ? 'stepper-btn has-step-label' : 'stepper-btn';
          plusBtn.setAttribute('aria-label', field.key + ' を ' + stepVal + ' 増やす');
          plusBtn.textContent = '＋' + stepLabel;

          function bumpNumber(delta) {
            var cur = parseFloat(String(values[field.key] || field.defaultValue || '0').replace(/,/g, ''));
            if (!Number.isFinite(cur)) cur = 0;
            var nextNum = Math.round((cur + delta) * 10000) / 10000;
            var formatted = decimals > 0 ? nextNum.toFixed(decimals) : String(nextNum);
            values[field.key] = formatted;
            numInput.value = formatted;
            onChange(true);
          }

          minusBtn.addEventListener('click', function () { bumpNumber(-stepVal); });
          plusBtn.addEventListener('click', function () { bumpNumber(stepVal); });
          numInput.addEventListener('input', function () {
            values[field.key] = numInput.value;
            onChange(true);
          });
          bindEnterAdvance(numInput, idx, field);

          stepRow.appendChild(minusBtn);
          stepRow.appendChild(numInput);
          stepRow.appendChild(plusBtn);
          group.appendChild(stepRow);
        } else if (field.kind === 'date') {
          var dateRow = document.createElement('div');
          dateRow.className = 'inline-input-row';
          var dateInput = document.createElement('input');
          dateInput.id = inputId;
          dateInput.type = 'date';
          dateInput.className = 'text-input';
          dateInput.value = values[field.key] || TagEngine.toIsoDateString(new Date());
          dateInput.addEventListener('input', function () {
            values[field.key] = dateInput.value;
            onChange();
            if (typeof onAutoAdvance === 'function') onAutoAdvance(idx, field);
          });
          var todayBtn = document.createElement('button');
          todayBtn.type = 'button';
          todayBtn.className = 'btn btn-ghost btn-sm';
          todayBtn.textContent = '基準日';
          todayBtn.addEventListener('click', function () {
            var base = new Date();
            base.setDate(base.getDate() + (field.dayOffset || 0));
            values[field.key] = TagEngine.toIsoDateString(base);
            onChange();
            if (typeof onAutoAdvance === 'function') onAutoAdvance(idx, field);
          });
          dateRow.appendChild(dateInput);
          dateRow.appendChild(todayBtn);
          group.appendChild(dateRow);
        } else if (field.kind === 'time' || field.kind === 'hour') {
          var timeRow = document.createElement('div');
          timeRow.className = 'inline-input-row';
          var timeInput = document.createElement('input');
          timeInput.id = inputId;
          timeInput.type = 'text';
          timeInput.className = 'text-input';
          timeInput.value = values[field.key] || '';
          timeInput.placeholder = field.kind === 'time' ? 'HH:mm（例: 09:30）' : '1〜24（例: 14）';
          timeInput.addEventListener('input', function () {
            values[field.key] = timeInput.value;
            onChange(true);
          });
          bindEnterAdvance(timeInput, idx, field);
          var pickBtn = document.createElement('button');
          pickBtn.type = 'button';
          pickBtn.className = 'btn btn-soft btn-sm';
          pickBtn.appendChild(createSvgIcon('clock'));
          var pickSpan = document.createElement('span');
          pickSpan.textContent = field.kind === 'time' ? '時刻選択' : '時間選択';
          pickBtn.appendChild(pickSpan);
          pickBtn.addEventListener('click', function () {
            openTimePicker(field.kind, field.key, values[field.key], function (picked) {
              values[field.key] = picked;
              onChange();
              if (typeof onAutoAdvance === 'function') onAutoAdvance(idx, field);
            });
          });
          timeRow.appendChild(timeInput);
          timeRow.appendChild(pickBtn);
          group.appendChild(timeRow);
        } else if (field.kind === 'location') {
          var locRow = document.createElement('div');
          locRow.className = 'inline-input-row';
          var locInput = document.createElement('input');
          locInput.id = inputId;
          locInput.type = 'text';
          locInput.className = 'text-input';
          locInput.value = values[field.key] || '';
          locInput.placeholder = '住所・集合場所、またはGPS取得';
          locInput.addEventListener('input', function () {
            values[field.key] = locInput.value;
            onChange(true);
          });
          bindEnterAdvance(locInput, idx, field);

          var gpsBtn = document.createElement('button');
          gpsBtn.type = 'button';
          gpsBtn.className = 'btn btn-soft btn-sm';
          gpsBtn.appendChild(createSvgIcon('mapPin'));
          var gpsSpan = document.createElement('span');
          gpsSpan.textContent = 'GPS取得';
          gpsBtn.appendChild(gpsSpan);
          gpsBtn.addEventListener('click', function () {
            launchGpsHelper(function (res) {
              values[field.key] = res.url;
              onChange();
              showToast('現在地を取得しました' + (res.accuracy ? '（±' + res.accuracy + 'm）' : ''));
              if (typeof onAutoAdvance === 'function') onAutoAdvance(idx, field);
            });
          });

          var mapUrlBtn = document.createElement('button');
          mapUrlBtn.type = 'button';
          mapUrlBtn.className = 'btn btn-ghost btn-sm';
          mapUrlBtn.textContent = '地図URL';
          mapUrlBtn.title = '入力した場所名・住所からGoogleマップ検索URLを作成';
          mapUrlBtn.addEventListener('click', function () {
            var place = String(values[field.key] || locInput.value || '').trim();
            if (!place) {
              showToast('先に駅名や会場名を入力してから「地図URL」を押してください');
              locInput.focus();
              return;
            }
            values[field.key] = LocationHelper.buildMapSearchUrl(place);
            onChange();
            showToast('場所名からGoogleマップURLを作成しました');
          });

          locRow.appendChild(locInput);
          locRow.appendChild(gpsBtn);
          locRow.appendChild(mapUrlBtn);
          group.appendChild(locRow);
        } else if (field.kind === 'persona') {
          var activeP = PersonaStore.getActivePersona(personaState);
          var matchedEntry = PersonaStore.findEntryByKey(activeP, field.key);
          var pSpec = matchedEntry ? PersonaStore.getSlotSpecById(matchedEntry.id) : PersonaStore.getFieldSpec(field.key);
          var pInput = document.createElement(pSpec && pSpec.multiline ? 'textarea' : 'input');
          pInput.id = inputId;
          if (pSpec && pSpec.multiline) {
            pInput.rows = 3;
            pInput.className = 'textarea-input persona-textarea';
          } else {
            pInput.type = 'text';
            pInput.className = 'text-input';
          }
          pInput.maxLength = pSpec && pSpec.maxLen ? pSpec.maxLen : PersonaStore.MAX_VALUE_LEN;
          pInput.value = values[field.key] || '';
          pInput.placeholder = field.key + '（設定のペルソナから自動反映・一時変更可）';
          pInput.addEventListener('input', function () {
            values[field.key] = pInput.value;
            onChange(true);
          });
          if (!(pSpec && pSpec.multiline)) {
            bindEnterAdvance(pInput, idx, field);
          }
          group.appendChild(pInput);

          var pActions = document.createElement('div');
          pActions.className = 'persona-field-actions';

          if (matchedEntry) {
            var saveToPersonaBtn = document.createElement('button');
            saveToPersonaBtn.type = 'button';
            saveToPersonaBtn.className = 'persona-mini-btn';
            saveToPersonaBtn.textContent = 'この値をペルソナに保存';
            saveToPersonaBtn.addEventListener('click', function () {
              var valToSave = pInput.value.trim();
              if (!valToSave) {
                showToast('先に値を入力してから保存してください');
                pInput.focus();
                return;
              }
              var active = PersonaStore.getActivePersona(personaState);
              var up = PersonaStore.updatePersonaFieldValue(personaState, active.id, matchedEntry.id, valToSave);
              if (!up.ok) {
                showToast(up.error || 'ペルソナに保存できませんでした');
                return;
              }
              personaState = up.state;
              persistPersona();
              values[field.key] = valToSave;
              showToast(field.key + ' を「' + active.name + '」に保存しました');
              onChange();
            });
            pActions.appendChild(saveToPersonaBtn);
          }

          var openPersonaBtn = document.createElement('button');
          openPersonaBtn.type = 'button';
          openPersonaBtn.className = 'link-btn-sm';
          openPersonaBtn.textContent = 'ペルソナ設定を開く';
          openPersonaBtn.addEventListener('click', function () {
            openSettingsModal(true);
          });

          pActions.appendChild(openPersonaBtn);
          group.appendChild(pActions);
        } else {
          var input = document.createElement('input');
          input.id = inputId;
          input.type = 'text';
          if (field.numericHint) {
            input.setAttribute('inputmode', 'decimal');
          }
          input.className = 'text-input';
          input.value = values[field.key] || '';
          input.placeholder = field.optional
            ? field.key + '（空欄なら行ごと省略）'
            : field.numericHint
              ? field.key + '（数値を入力）'
              : field.key + ' を入力';
          input.addEventListener('input', function () {
            values[field.key] = input.value;
            onChange(true);
          });
          bindEnterAdvance(input, idx, field);
          group.appendChild(input);

          if (showHistory && Array.isArray(storeState.varHistory[field.key]) && storeState.varHistory[field.key].length > 0) {
            var histRow = document.createElement('div');
            histRow.className = 'history-row';
            var histList = storeState.varHistory[field.key];
            for (var h = 0; h < histList.length; h++) {
              (function (hVal) {
                var chip = document.createElement('button');
                chip.type = 'button';
                chip.className = 'history-chip';
                chip.textContent = hVal;
                chip.addEventListener('click', function () {
                  values[field.key] = hVal;
                  onChange();
                  if (typeof onAutoAdvance === 'function') onAutoAdvance(idx, field);
                });
                histRow.appendChild(chip);
              })(histList[h]);
            }
            group.appendChild(histRow);
          }
        }

        fieldsContainer.appendChild(group);
      })(extracted.fields[i], i);
    }

    for (var r = 0; r < rendered.calcResults.length; r++) {
      (function (calc) {
        var card = document.createElement('div');
        card.className = 'calc-card';

        var infoDiv = document.createElement('div');
        var exprSpan = document.createElement('div');
        exprSpan.className = 'calc-expr';
        exprSpan.textContent = calc.raw;
        var resSpan = document.createElement('div');
        resSpan.className = 'calc-result';
        resSpan.textContent = calc.ok ? '= ' + calc.output : '数値を入力すると自動計算されます';
        infoDiv.appendChild(exprSpan);
        infoDiv.appendChild(resSpan);
        card.appendChild(infoDiv);

        if (calc.swappable && typeof onSwapCalc === 'function') {
          var swapBtn = document.createElement('button');
          swapBtn.type = 'button';
          swapBtn.className = 'btn btn-ghost btn-xs';
          swapBtn.appendChild(createSvgIcon('swap'));
          var swapLabel = document.createElement('span');
          swapLabel.textContent = '前後入替';
          swapBtn.appendChild(swapLabel);
          swapBtn.addEventListener('click', function () {
            onSwapCalc(calc.start);
          });
          card.appendChild(swapBtn);
        }

        calcsContainer.appendChild(card);
      })(rendered.calcResults[r]);
    }

    return rendered;
  }

  function updateCalcCardsOnly(template, values, calcsContainer) {
    var rendered = TagEngine.renderTemplate(template, values, { personaValues: getActivePersonaMap() });
    var resNodes = calcsContainer.querySelectorAll('.calc-result');
    for (var i = 0; i < rendered.calcResults.length && i < resNodes.length; i++) {
      resNodes[i].textContent = rendered.calcResults[i].ok
        ? '= ' + rendered.calcResults[i].output
        : '数値を入力すると自動計算されます';
    }
    return rendered;
  }

  // ==================== 3. COMPOSE & EDIT SCREEN ====================
  function openCompose(scope, tabId, slotIdx, startInEdit) {
    var actualScope = scope === 'my' ? 'my' : 'preset';
    var tab = getTabByScopeAndId(actualScope, tabId);
    var slot = tab.slots[slotIdx] || TemplatesStore.createEmptySlot();
    var slotKey = actualScope + ':' + tab.id + ':' + slotIdx;
    var roll;
    var earnedFieldKeys;
    var sessionFillGems;
    if (ui.lastComposeSelection.slotKey === slotKey && ui.lastComposeSelection.phenomenonRoll) {
      roll = ui.lastComposeSelection.phenomenonRoll;
      earnedFieldKeys = ui.lastComposeSelection.earnedFieldKeys || Object.create(null);
      sessionFillGems = ui.lastComposeSelection.sessionFillGems || 0;
    } else {
      roll = SnsImage.createPhenomenonRoll();
      earnedFieldKeys = Object.create(null);
      sessionFillGems = 0;
      ui.lastComposeSelection = {
        slotKey: slotKey,
        phenomenonRoll: roll,
        earnedFieldKeys: earnedFieldKeys,
        sessionFillGems: 0
      };
    }
    var initialExt = TagEngine.extractFields(slot.text);
    ui.compose = {
      scope: actualScope,
      tabId: tab.id,
      slotIdx: slotIdx,
      editMode: Boolean(startInEdit),
      reviewMode: !startInEdit && (!initialExt.fields || initialExt.fields.length === 0),
      directEdit: false,
      directText: '',
      overrideTemplate: null,
      values: TagEngine.getDefaultValues(slot.text, null, getActivePersonaMap()),
      phenomenonRoll: roll,
      earnedFieldKeys: earnedFieldKeys,
      sessionFillGems: sessionFillGems,
      focusIdx: 0,
      fullView: false,
      lastFocusLine: 0,
      autoAdvanceTimer: null,
      extractedFields: initialExt.fields || [],
      lastRendered: null
    };
    $('temp-memo-input').value = '';
    $('temp-memo-box').hidden = true;
    $('btn-toggle-memo').setAttribute('aria-pressed', 'false');
    navigate('compose');
  }

  function openOnetimeCompose(template, titleLabel, toastMsg) {
    var cleanTpl = String(template || '');
    if (cleanTpl.length > TemplatesStore.MAX_SLOT_TEXT) {
      cleanTpl = cleanTpl.slice(0, TemplatesStore.MAX_SLOT_TEXT);
    }
    var roll;
    if (cleanTpl === ui.onetime.rolledTemplate && ui.onetime.phenomenonRoll) {
      roll = ui.onetime.phenomenonRoll;
    } else {
      roll = SnsImage.createPhenomenonRoll();
      ui.onetime.rolledTemplate = cleanTpl;
      ui.onetime.phenomenonRoll = roll;
    }
    ui.onetime.template = cleanTpl;
    ui.onetime.locked = false;

    var initialExt = TagEngine.extractFields(cleanTpl);
    ui.compose = {
      scope: 'onetime',
      tabId: '__onetime__',
      slotIdx: 0,
      onetimeLabel: titleLabel || 'QR読込座文',
      onetimeTemplate: cleanTpl,
      editMode: false,
      reviewMode: !initialExt.fields || initialExt.fields.length === 0,
      directEdit: false,
      directText: '',
      overrideTemplate: null,
      values: TagEngine.getDefaultValues(cleanTpl, null, getActivePersonaMap()),
      phenomenonRoll: roll,
      earnedFieldKeys: Object.create(null),
      sessionFillGems: 0,
      focusIdx: 0,
      fullView: false,
      lastFocusLine: 0,
      autoAdvanceTimer: null,
      extractedFields: initialExt.fields || [],
      lastRendered: null
    };
    $('temp-memo-input').value = '';
    $('temp-memo-box').hidden = true;
    $('btn-toggle-memo').setAttribute('aria-pressed', 'false');
    navigate('compose');
    if (initialExt.overflowTagCount > 0) {
      showToast('ジェム上限（重複なし' + TagEngine.MAX_UNIQUE_TAGS + '個）を超えた ' + initialExt.overflowTagCount + ' 種は通常テキストとして扱われます');
    } else if (toastMsg) {
      showToast(toastMsg);
    }
  }

  function openQrFavCompose(qrItem) {
    if (!qrItem) return;
    var cleanTpl = String(qrItem.text || '').slice(0, TemplatesStore.MAX_SLOT_TEXT);
    var slotKey = 'qr:' + qrItem.id;
    var roll;
    var earnedFieldKeys;
    var sessionFillGems;
    if (ui.lastComposeSelection.slotKey === slotKey && ui.lastComposeSelection.phenomenonRoll) {
      roll = ui.lastComposeSelection.phenomenonRoll;
      earnedFieldKeys = ui.lastComposeSelection.earnedFieldKeys || Object.create(null);
      sessionFillGems = ui.lastComposeSelection.sessionFillGems || 0;
    } else {
      roll = SnsImage.createPhenomenonRoll();
      earnedFieldKeys = Object.create(null);
      sessionFillGems = 0;
      ui.lastComposeSelection = {
        slotKey: slotKey,
        phenomenonRoll: roll,
        earnedFieldKeys: earnedFieldKeys,
        sessionFillGems: 0
      };
    }
    var initialExt = TagEngine.extractFields(cleanTpl);
    ui.compose = {
      scope: 'qr',
      tabId: '__qr__',
      slotIdx: 0,
      qrId: qrItem.id,
      qrLabel: qrItem.label || 'QR座文',
      qrTemplate: cleanTpl,
      editMode: false,
      reviewMode: !initialExt.fields || initialExt.fields.length === 0,
      directEdit: false,
      directText: '',
      overrideTemplate: null,
      values: TagEngine.getDefaultValues(cleanTpl, null, getActivePersonaMap()),
      phenomenonRoll: roll,
      earnedFieldKeys: earnedFieldKeys,
      sessionFillGems: sessionFillGems,
      focusIdx: 0,
      fullView: false,
      lastFocusLine: 0,
      autoAdvanceTimer: null,
      extractedFields: initialExt.fields || [],
      lastRendered: null
    };
    $('temp-memo-input').value = '';
    $('temp-memo-box').hidden = true;
    $('btn-toggle-memo').setAttribute('aria-pressed', 'false');
    navigate('compose');
  }

  function collectContactDiagnostics() {
    var isStandalone = false;
    try {
      isStandalone = Boolean(
        (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
        window.navigator.standalone === true
      );
    } catch (_e) { /* ignore */ }
    var displayMode = (typeof NativeBridge !== 'undefined' && NativeBridge.isNative())
      ? ('アプリ版(' + NativeBridge.getPlatform().toUpperCase() + ')')
      : (isStandalone ? 'PWA' : 'ブラウザ');
    var vw = typeof window !== 'undefined' ? (window.innerWidth || 0) : 0;
    var vh = typeof window !== 'undefined' ? (window.innerHeight || 0) : 0;
    var userId = (typeof SnsImage !== 'undefined' && typeof SnsImage.getOrCreateUserId === 'function')
      ? SnsImage.getOrCreateUserId(storage)
      : '未発行';
    var verEl = document.querySelector('.brand-ver');
    var ver = verEl ? String(verEl.textContent || '').trim() : '0.4.15';
    return {
      version: ver,
      displayMode: displayMode,
      viewport: vw + 'x' + vh,
      userId: userId
    };
  }

  function openContactCompose(returnPage) {
    var diag = collectContactDiagnostics();
    var tpl = ContactZabun.buildInquiryTemplate(diag);
    var initialExt = TagEngine.extractFields(tpl);
    ui.compose = {
      scope: 'contact',
      tabId: '__contact__',
      slotIdx: 0,
      contactReturnPage: returnPage || 'settings',
      contactDiag: diag,
      contactTemplate: tpl,
      editMode: false,
      reviewMode: false,
      directEdit: false,
      directText: '',
      overrideTemplate: null,
      values: TagEngine.getDefaultValues(tpl, null, getActivePersonaMap()),
      phenomenonRoll: SnsImage.createPhenomenonRoll(),
      earnedFieldKeys: Object.create(null),
      sessionFillGems: 0,
      focusIdx: 0,
      fullView: false,
      lastFocusLine: 0,
      autoAdvanceTimer: null,
      extractedFields: initialExt.fields || [],
      lastRendered: null
    };
    $('temp-memo-input').value = '';
    $('temp-memo-box').hidden = true;
    $('btn-toggle-memo').setAttribute('aria-pressed', 'false');
    navigate('compose');
    showToast('座文式お問い合わせフォームを開きました（端末情報を自動添付）');
  }

  function getCurrentSlot() {
    if (ui.compose.scope === 'contact') {
      return {
        scope: 'contact',
        isPreset: false,
        isOnetime: false,
        isQrFav: false,
        isContact: true,
        tab: { id: '__contact__', name: 'お問い合わせ' },
        slot: {
          label: '座文式お問い合わせフォーム',
          text: ui.compose.contactTemplate || ''
        }
      };
    }
    if (ui.compose.scope === 'qr') {
      var liveQr = TemplatesStore.findQrFavoriteById(storeState.qrFavorites, ui.compose.qrId);
      return {
        scope: 'qr',
        isPreset: false,
        isOnetime: false,
        isQrFav: true,
        isContact: false,
        qrId: ui.compose.qrId || (liveQr && liveQr.id) || '',
        tab: { id: '__qr__', name: 'QR共有' },
        slot: {
          label: (liveQr && liveQr.label) || ui.compose.qrLabel || 'QR座文',
          text: ui.compose.overrideTemplate !== null
            ? ui.compose.overrideTemplate
            : ((liveQr && liveQr.text) || ui.compose.qrTemplate || '')
        }
      };
    }
    if (ui.compose.scope === 'onetime') {
      return {
        scope: 'onetime',
        isPreset: false,
        isOnetime: true,
        isQrFav: false,
        isContact: false,
        tab: { id: '__onetime__', name: 'QR読取' },
        slot: {
          label: ui.compose.onetimeLabel || 'QR読込座文',
          text: ui.compose.overrideTemplate !== null ? ui.compose.overrideTemplate : (ui.compose.onetimeTemplate || '')
        }
      };
    }
    var scope = ui.compose.scope === 'my' ? 'my' : 'preset';
    var tab = getTabByScopeAndId(scope, ui.compose.tabId);
    var baseSlot = tab.slots[ui.compose.slotIdx] || TemplatesStore.createEmptySlot();
    return {
      scope: scope,
      isPreset: scope === 'preset',
      isOnetime: false,
      isQrFav: false,
      isContact: false,
      tab: tab,
      slot: {
        label: baseSlot.label,
        text: ui.compose.overrideTemplate !== null ? ui.compose.overrideTemplate : baseSlot.text
      }
    };
  }

  function updateComposeMissingBadges(missingCount) {
    var badge = $('compose-missing-badge');
    var mobileText = $('mobile-missing-status');
    if (missingCount > 0) {
      badge.className = 'status-pill status-pending';
      badge.textContent = '残り ' + missingCount + ' 項目';
      mobileText.textContent = '未入力あと ' + missingCount + ' 項目';
    } else {
      badge.className = 'status-pill status-ready';
      badge.textContent = '入力完了 ✓';
      mobileText.textContent = '入力完了 ✓ すぐコピーできます';
    }
  }

  function cancelComposeAutoAdvance() {
    if (ui.compose && ui.compose.autoAdvanceTimer) {
      clearTimeout(ui.compose.autoAdvanceTimer);
      ui.compose.autoAdvanceTimer = null;
    }
  }

  function findComposeFieldIndexByKey(key) {
    var fields = (ui.compose && ui.compose.extractedFields) || [];
    for (var i = 0; i < fields.length; i++) {
      if (fields[i].key === key) return i;
    }
    return -1;
  }

  var drumPhysics = {
    current: 0,
    target: 0,
    velocity: 0,
    springOmega: 7.2,
    allowFocusSync: false,
    rafId: null,
    lastTs: 0,
    lineMetrics: [],
    centerY: 120,
    dragging: false,
    isMouse: false,
    startX: 0,
    startY: 0,
    lastY: 0,
    lastMoveTs: 0,
    dragVelPx: 0,
    startProgress: 0,
    moved: false,
    suppressClickUntil: 0,
    wheelSnapTimer: null,
    measuredViewportH: 0,
    lastAudibleLine: -1,
    soundArmed: false
  };

  function renderDrumSoundButton() {
    var btn = $('btn-toggle-drum-sound');
    if (!btn) return;
    var on = drumSound.isEnabled();
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    btn.classList.toggle('active', on);
    btn.classList.toggle('is-muted', !on);
    btn.title = on ? 'ダイヤル音: ON（タップで消音）' : 'ダイヤル音: OFF（タップでON）';
    var ico = $('drum-sound-icon');
    if (ico) {
      clearEl(ico);
      ico.appendChild(createSvgIcon(on ? 'volumeOn' : 'volumeOff'));
    }
  }

  function stopDrumAnimationLoop() {
    if (drumPhysics.rafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(drumPhysics.rafId);
    }
    drumPhysics.rafId = null;
    drumPhysics.lastTs = 0;
  }

  function isDrumInteractiveActive() {
    return (
      ui.page === 'compose' &&
      !ui.compose.editMode &&
      !ui.compose.fullView &&
      !ui.compose.directEdit &&
      modalStack.length === 0 &&
      Array.isArray(ui.compose.lastDrumLines) &&
      ui.compose.lastDrumLines.length > 1
    );
  }

  function applyDrumLineVisualsContinuous(container, focusLineFloat) {
    if (!container) return;
    var lines = container.querySelectorAll('.drum-line');
    for (var i = 0; i < lines.length; i++) {
      var li = parseInt(lines[i].getAttribute('data-line-index'), 10);
      var vs = ComposeDrum.computeContinuousLineVisual(li, focusLineFloat);
      lines[i].setAttribute('data-role', vs.role);
      lines[i].style.setProperty('--drum-opacity', String(vs.opacity));
      lines[i].style.setProperty('--drum-scale', String(vs.scale));
      lines[i].style.setProperty('--drum-tilt', vs.tiltDeg + 'deg');
      lines[i].style.setProperty('--drum-arc-x', vs.arcX + 'px');
      lines[i].style.setProperty('--drum-arc-y', vs.arcY + 'px');
    }
  }

  function measureDrumLineMetrics() {
    var viewport = $('compose-drum-viewport');
    var reel = $('compose-preview');
    if (!viewport || !reel) {
      drumPhysics.lineMetrics = [];
      drumPhysics.measuredViewportH = 0;
      return false;
    }

    var rawH = viewport.clientHeight || 0;
    if (viewport.hidden || rawH <= 0) {
      return false;
    }
    var centerY = ComposeDrum.computeDrumCenterY(rawH);
    if (centerY <= 0) return false;
    drumPhysics.centerY = centerY;
    drumPhysics.measuredViewportH = rawH;

    var fields = (ui.compose && ui.compose.extractedFields) || [];
    var lines = (ui.compose && ui.compose.lastDrumLines) || [];
    var fieldIndexByKey = Object.create(null);
    for (var f = 0; f < fields.length; f++) {
      if (fieldIndexByKey[fields[f].key] === undefined) {
        fieldIndexByKey[fields[f].key] = f;
      }
    }

    var metrics = [];
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      var lineEl = reel.querySelector('.drum-line[data-line-index="' + line.lineIndex + '"]');
      var lh = (lineEl && lineEl.offsetHeight > 0) ? lineEl.offsetHeight : (line.isBlank ? 16 : 34);
      var lt = lineEl ? lineEl.offsetTop : 0;
      var lineFieldIndices = [];
      var fKeys = line.fieldKeys || [];
      for (var k = 0; k < fKeys.length; k++) {
        var fIdx = fieldIndexByKey[fKeys[k]];
        if (fIdx !== undefined && lineFieldIndices.indexOf(fIdx) === -1) {
          lineFieldIndices.push(fIdx);
        }
      }
      metrics.push({
        offsetY: centerY - (lt + lh / 2),
        lineIndex: line.lineIndex,
        bandHeight: Math.max(40, Math.round(lh + 6)),
        fieldIndices: lineFieldIndices
      });
    }
    drumPhysics.lineMetrics = metrics;
    return true;
  }

  function scheduleDrumRelayout(preserveCurrentLine) {
    var run = function () {
      if (ui.page !== 'compose' || ui.compose.editMode || ui.compose.reviewMode || ui.compose.directEdit || ui.compose.fullView) {
        return;
      }
      positionComposeDrum(false, Boolean(preserveCurrentLine));
    };
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(run);
    } else {
      run();
    }
  }

  function flashDrumFocusDetent() {
    var viewport = $('compose-drum-viewport');
    var band = viewport && viewport.querySelector('.drum-focus-band');
    if (!band) return;
    band.classList.remove('is-detent');
    void band.offsetWidth;
    band.classList.add('is-detent');
    setTimeout(function () {
      if (band) band.classList.remove('is-detent');
    }, 300);
  }

  function renderDrumFrame(lineProgress, allowDockSwitch) {
    var viewport = $('compose-drum-viewport');
    var reel = $('compose-preview');
    if (!viewport || !reel || viewport.hidden || viewport.clientHeight <= 0 || (ui.compose && ui.compose.fullView)) return;
    if (!drumPhysics.lineMetrics || drumPhysics.lineMetrics.length === 0 || drumPhysics.measuredViewportH !== viewport.clientHeight) {
      if (!measureDrumLineMetrics()) return;
    }

    var state = ComposeDrum.interpolateLineMetrics(lineProgress, drumPhysics.lineMetrics);
    reel.style.transform = 'translate3d(0, ' + state.offsetY.toFixed(2) + 'px, 0)';
    applyDrumLineVisualsContinuous(reel, state.focusLineFloat);

    var centeredMetric = drumPhysics.lineMetrics[state.nearestLineIndex] || null;
    var focusRes = ComposeDrum.resolveFocusIndexForLine(centeredMetric, ui.compose.focusIdx);

    if (drumPhysics.soundArmed && drumPhysics.lastAudibleLine >= 0 && state.nearestLineIndex !== drumPhysics.lastAudibleLine) {
      drumSound.playTick(Boolean(focusRes.lineHasFocus));
    }
    drumPhysics.lastAudibleLine = state.nearestLineIndex;

    var band = viewport.querySelector('.drum-focus-band');
    if (band) {
      band.style.top = drumPhysics.centerY + 'px';
      band.style.height = state.bandHeight.toFixed(1) + 'px';
      band.classList.toggle('is-passive', !focusRes.lineHasFocus);
    }

    if (allowDockSwitch && focusRes.changed && focusRes.focusIndex >= 0) {
      ui.compose.focusIdx = focusRes.focusIndex;
      if (typeof NativeBridge !== 'undefined' && NativeBridge.isNative()) {
        NativeBridge.hapticImpact('LIGHT');
      }
      flashDrumFocusDetent();
      syncComposeDockUiOnly(false);
    }
  }

  function runDrumAnimationFrame(ts) {
    drumPhysics.rafId = null;
    if (ui.page !== 'compose' || ui.compose.editMode || ui.compose.fullView) {
      drumPhysics.lastTs = 0;
      return;
    }
    var dt = drumPhysics.lastTs ? (ts - drumPhysics.lastTs) / 1000 : 0.016;
    drumPhysics.lastTs = ts;

    var next = ComposeDrum.stepSpringProgress(
      drumPhysics.current,
      drumPhysics.target,
      drumPhysics.velocity,
      dt,
      drumPhysics.springOmega
    );
    drumPhysics.current = next.value;
    drumPhysics.velocity = next.velocity;
    renderDrumFrame(drumPhysics.current, Boolean(drumPhysics.allowFocusSync));

    if (!next.settled || drumPhysics.dragging) {
      drumPhysics.rafId = requestAnimationFrame(runDrumAnimationFrame);
    } else {
      drumPhysics.lastTs = 0;
    }
  }

  function ensureDrumAnimationLoop() {
    if (ui.compose && ui.compose.fullView) return;
    if (typeof requestAnimationFrame !== 'function') {
      drumPhysics.current = drumPhysics.target;
      drumPhysics.velocity = 0;
      renderDrumFrame(drumPhysics.current, true);
      return;
    }
    if (drumPhysics.rafId === null) {
      drumPhysics.lastTs = 0;
      drumPhysics.rafId = requestAnimationFrame(runDrumAnimationFrame);
    }
  }

  function syncComposeViewModeButton() {
    var btn = $('btn-compose-view-mode');
    if (!btn) return;
    var mode = ComposeDrum.getComposeViewMode(ui.compose);
    var meta = ComposeDrum.getComposeViewModeMeta(mode);
    btn.setAttribute('data-mode', mode);
    btn.setAttribute('aria-pressed', mode !== 'live' ? 'true' : 'false');
    btn.setAttribute('aria-label', meta.ariaLabel);
    btn.title = meta.title;
    btn.classList.toggle('active', mode !== 'live');
    var lbl = $('compose-view-mode-label');
    if (lbl) lbl.textContent = meta.buttonLabel;
    var ico = $('compose-view-mode-icon');
    if (ico) {
      clearEl(ico);
      ico.appendChild(createSvgIcon(meta.icon));
    }
  }

  function positionComposeDrum(animate, preserveCurrentLine) {
    var viewport = $('compose-drum-viewport');
    var reel = $('compose-preview');
    if (!viewport || !reel) return;

    var isFull = Boolean(ui.compose && ui.compose.fullView);
    viewport.classList.toggle('is-fullview', isFull);
    syncComposeViewModeButton();

    var fields = (ui.compose && ui.compose.extractedFields) || [];
    var activeIdx = ComposeDrum.clampFocusIndex(ui.compose.focusIdx, fields.length);
    var activeField = activeIdx >= 0 ? fields[activeIdx] : null;
    var activeKey = activeField ? activeField.key : '';

    var gemBtns = reel.querySelectorAll('.drum-gem[data-field-key]');
    for (var g = 0; g < gemBtns.length; g++) {
      gemBtns[g].classList.toggle('is-active', Boolean(activeKey) && gemBtns[g].getAttribute('data-field-key') === activeKey);
    }

    if (isFull) {
      stopDrumAnimationLoop();
      reel.style.transform = 'none';
      return;
    }

    if (!measureDrumLineMetrics()) return;
    var lines = (ui.compose && ui.compose.lastDrumLines) || [];
    var maxLine = Math.max(0, lines.length - 1);
    var targetLine;
    if (preserveCurrentLine) {
      targetLine = Math.max(0, Math.min(maxLine, drumPhysics.target));
      drumPhysics.current = Math.max(0, Math.min(maxLine, drumPhysics.current));
    } else {
      var foundLine = ComposeDrum.findFocusLineIndexOrNull(lines, activeKey);
      if (foundLine >= 0) {
        targetLine = foundLine;
      } else {
        // Active gem is an omitted optional line (empty) -> stay calmly at current line instead of jumping back to line 0
        targetLine = Math.max(0, Math.min(maxLine, Math.round(drumPhysics.current)));
      }
    }
    drumPhysics.allowFocusSync = false;
    drumPhysics.target = targetLine;

    var reducedMotion = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!animate || reducedMotion) {
      stopDrumAnimationLoop();
      drumPhysics.soundArmed = false;
      drumPhysics.current = targetLine;
      drumPhysics.velocity = 0;
      renderDrumFrame(targetLine, false);
    } else {
      drumSound.unlock();
      drumPhysics.soundArmed = true;
      drumPhysics.springOmega = 9.5;
      flashDrumFocusDetent();
      ensureDrumAnimationLoop();
    }
  }

  function renderComposeDrumPreview(rendered, animate, preserveCurrentLine) {
    var container = $('compose-preview');
    if (!container) return;
    var fields = (ui.compose && ui.compose.extractedFields) || [];
    var activeField = fields[ui.compose.focusIdx] || null;
    var activeKey = activeField ? activeField.key : '';
    var lines = ComposeDrum.buildDrumLines(rendered.segments || []);
    ui.compose.lastDrumLines = lines;

    clearEl(container);
    var frag = document.createDocumentFragment();
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      var row = document.createElement('div');
      row.className = line.isBlank ? 'drum-line is-blank' : 'drum-line';
      row.setAttribute('data-line-index', String(line.lineIndex));

      if (line.isBlank) {
        var sp = document.createElement('span');
        sp.className = 'drum-blank-spacer';
        sp.textContent = '\u00a0';
        row.appendChild(sp);
      } else {
        for (var t = 0; t < line.tokens.length; t++) {
          (function (tok) {
            if (tok.type === 'text') {
              var txt = document.createElement('span');
              txt.className = 'drum-text';
              txt.textContent = tok.text;
              row.appendChild(txt);
            } else if (tok.type === 'calc') {
              var calcEl = document.createElement('span');
              calcEl.className = 'drum-gem is-calc';
              calcEl.textContent = tok.text;
              row.appendChild(calcEl);
            } else {
              var btn = document.createElement('button');
              btn.type = 'button';
              var cls = 'drum-gem';
              if (tok.type === 'missing') cls += ' is-missing';
              else if (tok.type === 'persona') cls += ' is-persona';
              else cls += ' is-filled';
              if (activeKey && tok.key === activeKey) cls += ' is-active';
              btn.className = cls;
              btn.setAttribute('data-field-key', tok.key || '');
              btn.textContent = tok.text;
              btn.title = 'タップしてこのジェムへ移動';
              btn.addEventListener('click', function () {
                if (Date.now() < drumPhysics.suppressClickUntil) return;
                var targetIdx = findComposeFieldIndexByKey(tok.key);
                if (targetIdx !== -1) {
                  setComposeFocusStep(targetIdx, true, false);
                }
              });
              row.appendChild(btn);
            }
          })(line.tokens[t]);
        }
      }
      frag.appendChild(row);
    }
    container.appendChild(frag);
    positionComposeDrum(Boolean(animate), Boolean(preserveCurrentLine));
  }

  function syncComposeDockUiOnly(autoFocusDesktop) {
    var fields = (ui.compose && ui.compose.extractedFields) || [];
    var count = fields.length;
    var activeIdx = ComposeDrum.clampFocusIndex(ui.compose.focusIdx, count);
    ui.compose.focusIdx = activeIdx;

    var dockEl = $('compose-dock');
    if (dockEl) {
      dockEl.classList.toggle('is-empty-fields', count <= 0);
      var dockBody = dockEl.querySelector('.compose-dock-body');
      if (dockBody && ui.compose.lastDockStepIdx !== activeIdx) dockBody.scrollTop = 0;
    }
    ui.compose.lastDockStepIdx = activeIdx;

    var fieldsWrap = $('compose-fields');
    if (fieldsWrap) {
      var groups = fieldsWrap.querySelectorAll('.field-group');
      for (var i = 0; i < groups.length; i++) {
        var isCurrent = i === activeIdx;
        groups[i].hidden = !isCurrent;
        groups[i].classList.toggle('is-focus-active', isCurrent);
      }
    }

    var reel = $('compose-preview');
    var activeField = activeIdx >= 0 ? fields[activeIdx] : null;
    var activeKey = activeField ? activeField.key : '';
    if (reel) {
      var gemBtns = reel.querySelectorAll('.drum-gem[data-field-key]');
      for (var g = 0; g < gemBtns.length; g++) {
        gemBtns[g].classList.toggle('is-active', Boolean(activeKey) && gemBtns[g].getAttribute('data-field-key') === activeKey);
      }
    }

    var counterEl = $('compose-step-counter');
    var fillEl = $('compose-progress-fill');
    var dotsEl = $('compose-step-dots');
    var prevBtn = $('btn-compose-prev-step');
    var nextBtn = $('btn-compose-next-step');
    var advBtn = $('btn-compose-advance');
    var advLabel = $('compose-advance-label');
    var copyBtn = $('btn-execute-copy');
    var copyLabel = $('compose-copy-label');

    var curSlotInfo = getCurrentSlot();
    var isContactSlot = Boolean(curSlotInfo && curSlotInfo.isContact);

    if (count <= 0) {
      if (counterEl) counterEl.textContent = '0 / 0';
      if (fillEl) fillEl.style.width = '100%';
      if (dotsEl) clearEl(dotsEl);
      if (prevBtn) prevBtn.disabled = true;
      if (nextBtn) nextBtn.disabled = true;
      if (advBtn) advBtn.hidden = true;
      if (copyBtn) {
        copyBtn.hidden = false;
        copyBtn.classList.add('is-primary-ready');
      }
      if (copyLabel) copyLabel.textContent = isContactSlot ? 'お問い合わせを送信' : 'コピーして完了へ';
      return;
    }

    if (counterEl) counterEl.textContent = (activeIdx + 1) + ' / ' + count;
    if (fillEl) fillEl.style.width = Math.round(((activeIdx + 1) / count) * 100) + '%';
    if (prevBtn) prevBtn.disabled = activeIdx <= 0;
    if (nextBtn) nextBtn.disabled = activeIdx >= count - 1;

    if (dotsEl) {
      clearEl(dotsEl);
      for (var d = 0; d < count; d++) {
        (function (stepIdx, fld) {
          var dot = document.createElement('button');
          dot.type = 'button';
          var filled = ComposeDrum.isFieldFilled(fld, ui.compose.values);
          dot.className = 'compose-step-dot' +
            (stepIdx === activeIdx ? ' is-active' : '') +
            (filled ? ' is-filled' : (!fld.optional ? ' is-unfilled' : ''));
          dot.setAttribute('role', 'tab');
          dot.setAttribute('aria-selected', stepIdx === activeIdx ? 'true' : 'false');
          dot.setAttribute('aria-label', (stepIdx + 1) + '番目: ' + fld.key);
          dot.title = (stepIdx + 1) + '. ' + (fld.kind === 'persona' ? fld.key : '#' + fld.key);
          dot.addEventListener('click', function () {
            setComposeFocusStep(stepIdx, true, false);
          });
          dotsEl.appendChild(dot);
        })(d, fields[d]);
      }
    }

    var unfilledJumpBtn = $('btn-compose-next-unfilled');
    var unfilledJumpLabel = $('compose-unfilled-jump-label');
    if (unfilledJumpBtn) {
      var uItems = getComposeUnfilledItems();
      var jumpableCount = 0;
      for (var uiIdx = 0; uiIdx < uItems.length; uiIdx++) {
        if (uItems[uiIdx].fieldIdx >= 0) jumpableCount += 1;
      }
      if (jumpableCount > 0) {
        unfilledJumpBtn.hidden = false;
        if (unfilledJumpLabel) {
          unfilledJumpLabel.textContent = '未入力 ' + jumpableCount + ' ›';
        }
      } else {
        unfilledJumpBtn.hidden = true;
      }
    }

    var isLast = activeIdx >= count - 1;
    var missingCount = ui.compose.lastRendered ? ui.compose.lastRendered.missingCount : 0;
    var isFilledCur = ComposeDrum.isFieldFilled(activeField, ui.compose.values);

    if (advBtn) {
      advBtn.hidden = false;
      advBtn.classList.toggle('is-review-ready', isLast);
      if (advLabel) {
        if (isLast) {
          advLabel.textContent = '全文を確認へ';
        } else {
          advLabel.textContent = activeField && activeField.optional && !isFilledCur ? 'スキップ' : '次へ';
        }
      }
    }
    if (copyBtn) {
      copyBtn.hidden = isContactSlot;
      if (!isContactSlot) {
        copyBtn.classList.toggle('is-primary-ready', !isLast && missingCount === 0);
        if (copyLabel) {
          copyLabel.textContent = 'コピー';
        }
      }
    }

    if (autoFocusDesktop && fieldsWrap && typeof window !== 'undefined' && window.matchMedia && !window.matchMedia('(hover: none) and (pointer: coarse)').matches) {
      var activeGroup = fieldsWrap.querySelector('.field-group.is-focus-active');
      var focusable = activeGroup && activeGroup.querySelector('input[type="text"], textarea');
      if (focusable && typeof focusable.focus === 'function') {
        setTimeout(function () {
          try { focusable.focus({ preventScroll: true }); } catch (_e) { focusable.focus(); }
        }, 60);
      }
    }
  }

  function syncComposeDockScrollCue() {
    var body = $('compose-dock-body');
    var cue = $('compose-dock-scroll-cue');
    if (!body || !cue) return;
    var hasMore = body.scrollHeight - body.clientHeight > 6 && body.scrollTop < body.scrollHeight - body.clientHeight - 6;
    cue.hidden = !hasMore;
  }

  function scheduleComposeDockScrollCue() {
    syncComposeDockScrollCue();
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(syncComposeDockScrollCue);
    }
  }

  function syncComposeDockStep(animateDrum, autoFocusDesktop) {
    syncComposeDockUiOnly(autoFocusDesktop);
    positionComposeDrum(Boolean(animateDrum));
    scheduleComposeDockScrollCue();
  }

  function setComposeFocusStep(nextIdx, animateDrum, autoFocusDesktop) {
    cancelComposeAutoAdvance();
    var fields = (ui.compose && ui.compose.extractedFields) || [];
    if (fields.length === 0) return;
    ui.compose.focusIdx = ComposeDrum.clampFocusIndex(nextIdx, fields.length);
    if (ui.compose.fullView) {
      ui.compose.fullView = false;
    }
    if ($('compose-dock-body')) $('compose-dock-body').scrollTop = 0;
    syncComposeDockStep(animateDrum, autoFocusDesktop);
  }

  function enterComposeReviewMode() {
    cancelComposeAutoAdvance();
    stopDrumAnimationLoop();
    resetMobileViewportZoom(false);
    ui.compose.reviewMode = true;
    ui.compose.fullView = false;
    if (typeof NativeBridge !== 'undefined' && NativeBridge.isNative()) {
      NativeBridge.hapticImpact('LIGHT');
    }
    renderCompose();
    if (typeof window.scrollTo === 'function') {
      window.scrollTo(0, 0);
    }
  }

  function exitComposeReviewMode(jumpFieldIdx) {
    cancelComposeAutoAdvance();
    ui.compose.reviewMode = false;
    ui.compose.directEdit = false;
    if (typeof jumpFieldIdx === 'number' && jumpFieldIdx >= 0) {
      var fields = (ui.compose && ui.compose.extractedFields) || [];
      ui.compose.focusIdx = ComposeDrum.clampFocusIndex(jumpFieldIdx, fields.length);
    }
    renderCompose();
  }

  function getComposeUnfilledItems() {
    var rendered = ui.compose ? ui.compose.lastRendered : null;
    var fields = (ui.compose && ui.compose.extractedFields) || [];
    return TagEngine.getUnfilledItems(rendered, fields);
  }

  function jumpToComposeUnfilled(direction) {
    var items = getComposeUnfilledItems();
    var indices = [];
    for (var i = 0; i < items.length; i++) {
      if (items[i].fieldIdx >= 0) indices.push(items[i].fieldIdx);
    }
    if (indices.length === 0) return false;
    var nextIdx = ComposeDrum.findNextUnfilledIndex(ui.compose.focusIdx, indices, direction === undefined ? 1 : direction);
    if (nextIdx < 0) return false;
    if (ui.compose.reviewMode) {
      exitComposeReviewMode(nextIdx);
    } else {
      setComposeFocusStep(nextIdx, true, true);
    }
    return true;
  }

  function renderComposeReview(slot, rendered) {
    var reviewPreview = $('compose-review-preview');
    var reviewDirectWrap = $('compose-review-direct-wrap');
    var reviewDirectInput = $('compose-review-direct-input');
    var statusEl = $('compose-review-status');
    var charsEl = $('compose-review-chars');
    var directBtn = $('btn-review-direct-edit');
    var directLabel = $('compose-review-direct-label');
    var backFillBtn = $('btn-review-back-fill');
    var unfilledBar = $('compose-review-unfilled-bar');
    var unfilledChipsWrap = $('compose-review-unfilled-chips');

    var displayText = ui.compose.directEdit
      ? (ui.compose.directText || rendered.text)
      : rendered.text;

    var unfilledItems = TagEngine.getUnfilledItems(rendered, (ui.compose && ui.compose.extractedFields) || []);

    if (statusEl) {
      if (ui.compose.directEdit) {
        statusEl.className = 'status-pill status-ready';
        statusEl.textContent = '微調整中';
      } else if (unfilledItems.length > 0) {
        statusEl.className = 'status-pill status-pending is-clickable';
        statusEl.textContent = '未入力 ' + unfilledItems.length + ' 件 ›';
        statusEl.title = 'タップして最初の未入力ジェムへ移動';
      } else {
        statusEl.className = 'status-pill status-ready';
        statusEl.textContent = '入力完了 ✓';
        statusEl.title = '';
      }
    }

    if (unfilledBar && unfilledChipsWrap) {
      if (!ui.compose.directEdit && unfilledItems.length > 0) {
        unfilledBar.hidden = false;
        clearEl(unfilledChipsWrap);
        for (var uiK = 0; uiK < unfilledItems.length; uiK++) {
          (function (uItem) {
            var chip = document.createElement('button');
            chip.type = 'button';
            chip.className = 'review-unfilled-chip' + (uItem.kind === 'persona' ? ' is-persona' : '');
            chip.textContent = uItem.label + ' →';
            chip.disabled = uItem.fieldIdx < 0;
            chip.title = uItem.fieldIdx >= 0 ? 'タップしてこの未入力ジェムへ移動' : '関連する数値ジェムを入力してください';
            if (uItem.fieldIdx >= 0) {
              chip.addEventListener('click', function () {
                exitComposeReviewMode(uItem.fieldIdx);
              });
            }
            unfilledChipsWrap.appendChild(chip);
          })(unfilledItems[uiK]);
        }
      } else {
        unfilledBar.hidden = true;
      }
    }

    if (charsEl) {
      charsEl.textContent = String(displayText.length) + '文字';
    }

    if (backFillBtn) {
      backFillBtn.hidden = (ui.compose.extractedFields || []).length === 0;
    }

    if (directBtn) {
      directBtn.setAttribute('aria-pressed', ui.compose.directEdit ? 'true' : 'false');
      directBtn.classList.toggle('active', Boolean(ui.compose.directEdit));
    }
    if (directLabel) {
      directLabel.textContent = ui.compose.directEdit ? 'プレビューへ' : '微調整';
    }

    if (reviewPreview) {
      reviewPreview.hidden = Boolean(ui.compose.directEdit);
      if (!ui.compose.directEdit) {
        clearEl(reviewPreview);
        var segs = rendered.segments || [];
        var frag = document.createDocumentFragment();
        if (segs.length === 0) {
          frag.appendChild(document.createTextNode(rendered.text || ''));
        } else {
          for (var i = 0; i < segs.length; i++) {
            (function (seg) {
              if (seg.type === 'text') {
                frag.appendChild(document.createTextNode(seg.text));
              } else if (seg.type === 'calc') {
                var cSpan = document.createElement('span');
                cSpan.className = 'review-seg review-seg-calc';
                cSpan.textContent = seg.text;
                frag.appendChild(cSpan);
              } else {
                var btn = document.createElement('button');
                btn.type = 'button';
                btn.className = seg.type === 'missing'
                  ? 'review-seg review-seg-missing'
                  : (seg.type === 'persona' ? 'review-seg review-seg-persona' : 'review-seg review-seg-filled');
                btn.textContent = seg.text;
                btn.title = 'タップしてこのジェムの穴埋めを修正';
                btn.addEventListener('click', function () {
                  var fIdx = findComposeFieldIndexByKey(seg.key);
                  exitComposeReviewMode(fIdx >= 0 ? fIdx : ui.compose.focusIdx);
                });
                frag.appendChild(btn);
              }
            })(segs[i]);
          }
        }
        reviewPreview.appendChild(frag);
      }
    }

    if (reviewDirectWrap) {
      reviewDirectWrap.hidden = !ui.compose.directEdit;
    }
    if (reviewDirectInput && ui.compose.directEdit) {
      reviewDirectInput.value = displayText;
    }
    if ($('compose-direct-input') && ui.compose.directEdit) {
      $('compose-direct-input').value = displayText;
    }
  }

  function scheduleComposeAutoAdvance(fromIdx, field) {
    cancelComposeAutoAdvance();
    var fields = (ui.compose && ui.compose.extractedFields) || [];
    if (fromIdx < 0 || fromIdx >= fields.length) return;
    if (field && !ComposeDrum.shouldAutoAdvanceKind(field.kind) && field.kind !== 'text' && field.kind !== 'location') {
      return;
    }
    ui.compose.autoAdvanceTimer = setTimeout(function () {
      ui.compose.autoAdvanceTimer = null;
      if (ui.page !== 'compose' || ui.compose.editMode || ui.compose.reviewMode) return;
      if (ui.compose.focusIdx === fromIdx) {
        if (ComposeDrum.shouldEnterReviewAfterStep(fromIdx, fields.length)) {
          enterComposeReviewMode();
        } else {
          setComposeFocusStep(fromIdx + 1, true, true);
        }
      }
    }, 260);
  }

  function renderCompose() {
    var info = getCurrentSlot();
    var tab = info.tab;
    var slot = info.slot;
    var isPreset = info.isPreset;
    var isOnetime = Boolean(info.isOnetime);
    var isQrFav = Boolean(info.isQrFav);
    var isContact = Boolean(info.isContact);
    var isReadonlyOrig = isPreset || isOnetime || isQrFav;

    var inFocusMode = ui.page === 'compose' && !ui.compose.editMode;
    var inReviewMode = inFocusMode && Boolean(ui.compose.reviewMode);

    $('compose-tab-chip').textContent = isContact
      ? 'お問い合わせ'
      : (isQrFav ? 'QR共有' : (isOnetime ? 'QR読取' : ((isPreset ? '定型: ' : 'マイ: ') + tab.name)));
    $('compose-title').textContent = isContact
      ? '座文式お問い合わせフォーム'
      : ((isOnetime || isQrFav) ? (slot.label || 'QR読込座文') : ('[' + (ui.compose.slotIdx + 1) + '] ' + (slot.label || '新規座文')));
    var backBtnSpans = $('btn-compose-back') ? $('btn-compose-back').querySelectorAll('span') : [];
    if (backBtnSpans.length >= 2) {
      backBtnSpans[1].textContent = isContact ? '戻る' : (isOnetime ? 'QR読取' : '一覧');
    }
    $('compose-use-panel').hidden = ui.compose.editMode || inReviewMode;
    if ($('compose-review-panel')) {
      $('compose-review-panel').hidden = !inReviewMode;
    }
    $('compose-edit-panel').hidden = !ui.compose.editMode;
    $('compose-use-actions').hidden = ui.compose.editMode;
    document.body.classList.toggle('compose-focus-mode', inFocusMode);
    document.body.classList.toggle('compose-review-mode', inReviewMode);
    $('mobile-sticky-bar').hidden = true;
    document.body.classList.toggle('has-mobile-sticky-bar', false);
    $('compose-delete-confirm').hidden = true;
    $('edit-delete-confirm').hidden = true;
    var hasSlotContent = Boolean(slot.label || slot.text);
    $('btn-compose-delete').hidden = isReadonlyOrig || isContact || !hasSlotContent;
    if ($('btn-enter-edit')) $('btn-enter-edit').hidden = isContact;
    if ($('btn-copy-raw')) $('btn-copy-raw').hidden = isContact;
    var composeFavBtn = $('btn-compose-fav');
    if (composeFavBtn) {
      var showFavBtn = !isContact && hasSlotContent;
      composeFavBtn.hidden = !showFavBtn;
      if (showFavBtn) {
        var isCurFav = false;
        if (isQrFav) {
          isCurFav = Boolean(TemplatesStore.findQrFavoriteById(storeState.qrFavorites, info.qrId));
        } else if (isOnetime) {
          isCurFav = Boolean(TemplatesStore.findQrFavoriteByText(storeState.qrFavorites, slot.text));
        } else {
          isCurFav = TemplatesStore.isSlotFavorite(storeState.favorites, tab.id, ui.compose.slotIdx);
        }
        composeFavBtn.classList.toggle('is-favorited', isCurFav);
        composeFavBtn.setAttribute('aria-pressed', isCurFav ? 'true' : 'false');
        if ($('btn-compose-fav-ico')) $('btn-compose-fav-ico').textContent = isCurFav ? '⭐' : '☆';
        if ($('btn-compose-fav-label')) $('btn-compose-fav-label').textContent = isCurFav ? '登録済' : '⭐登録';
      }
    }
    if ($('compose-copy-label')) {
      $('compose-copy-label').textContent = isContact
        ? (ContactZabun.ENDPOINT_URL ? 'お問い合わせを送信' : '送信メニューへ')
        : 'コピーして完了へ';
    }
    var reviewCopyBtn = $('btn-review-copy');
    if (reviewCopyBtn) {
      var reviewCopySpans = reviewCopyBtn.querySelectorAll('span');
      if (reviewCopySpans.length >= 1) {
        var desiredIcon = isContact ? 'send' : 'copy';
        if (reviewCopySpans[0].getAttribute('data-icon') !== desiredIcon) {
          reviewCopySpans[0].setAttribute('data-icon', desiredIcon);
          clearEl(reviewCopySpans[0]);
          var icoSvg = createSvgIcon(desiredIcon);
          if (icoSvg) reviewCopySpans[0].appendChild(icoSvg);
        }
      }
      if (reviewCopySpans.length >= 2) {
        reviewCopySpans[1].textContent = isContact
          ? (ContactZabun.ENDPOINT_URL ? 'お問い合わせを送信' : '送信メニューを開く')
          : 'コピーする';
      }
    }

    var editBtnLabel = $('btn-enter-edit').querySelectorAll('span')[1];
    if (editBtnLabel) {
      editBtnLabel.textContent = isReadonlyOrig ? '編集（マイタブ保存）' : '編集';
    }

    if (ui.compose.editMode) {
      cancelComposeAutoAdvance();
      stopDrumAnimationLoop();
      $('edit-preset-notice').hidden = !isReadonlyOrig;
      $('btn-delete-slot').hidden = isReadonlyOrig || !hasSlotContent;
      $('btn-save-edit').textContent = (isOnetime || isQrFav) ? 'マイタブへ保存' : (isPreset ? 'マイタブへ複製して保存' : '保存して確認へ');
      $('edit-label-input').value = slot.label;
      $('edit-text-input').value = slot.text;
      cancelCraftUi(true);
      setCraftEditorMode('input');
      updateEditCounters();
      renderEditPalettes();
      syncEditPillBackdrop();
      return;
    }

    var composeExt = TagEngine.extractFields(slot.text);
    ui.compose.extractedFields = composeExt.fields || [];
    ui.compose.focusIdx = ComposeDrum.clampFocusIndex(ui.compose.focusIdx, ui.compose.extractedFields.length);

    if (inReviewMode) {
      var revRendered = TagEngine.renderTemplate(slot.text, ui.compose.values, { personaValues: getActivePersonaMap() });
      ui.compose.lastRendered = revRendered;
      if (!ui.compose.directEdit) {
        ui.compose.directText = revRendered.text;
      }
      renderComposeReview(slot, revRendered);
      return;
    }

    var hasComposePersona = composeExt.fields.some(function (f) { return f.kind === 'persona'; });
    renderPersonaActiveBar('compose-persona-bar', 'compose-persona-select', 'compose-persona-single', hasComposePersona);

    var rendered = renderDynamicForm({
      prefix: 'compose',
      template: slot.text,
      values: ui.compose.values,
      fieldsContainer: $('compose-fields'),
      calcsContainer: $('compose-calcs'),
      showHistory: true,
      onFieldInteract: function (fieldKey, fieldVal) {
        var hasContent = Array.isArray(fieldVal)
          ? fieldVal.length > 0
          : String(fieldVal == null ? '' : fieldVal).trim() !== '';
        if (!hasContent) return;
        if (!ui.compose.earnedFieldKeys) ui.compose.earnedFieldKeys = Object.create(null);
        if (ui.compose.earnedFieldKeys[fieldKey]) return;
        ui.compose.earnedFieldKeys[fieldKey] = true;
        ui.compose.sessionFillGems = (ui.compose.sessionFillGems || 0) + 1;
        ui.lastComposeSelection.earnedFieldKeys = ui.compose.earnedFieldKeys;
        ui.lastComposeSelection.sessionFillGems = ui.compose.sessionFillGems;
        awardConvertGems(1, { isFill: true });
      },
      onChange: function (textInputOnly) {
        if (textInputOnly) {
          var latest = updateCalcCardsOnly(slot.text, ui.compose.values, $('compose-calcs'));
          ui.compose.lastRendered = latest;
          renderComposeDrumPreview(latest, false, true);
          updateComposeMissingBadges(latest.missingCount);
          syncComposeDockUiOnly(false);
          if (!ui.compose.directEdit) ui.compose.directText = latest.text;
        } else {
          renderCompose();
        }
      },
      onAutoAdvance: function (idx, field) {
        scheduleComposeAutoAdvance(idx, field);
      },
      onEnterAdvance: function (idx) {
        var fields = ui.compose.extractedFields || [];
        if (ComposeDrum.shouldEnterReviewAfterStep(idx, fields.length)) {
          enterComposeReviewMode();
        } else {
          setComposeFocusStep(idx + 1, true, true);
        }
      },
      onSwapCalc: function (calcStart) {
        var swapped = TagEngine.swapCalcOperands(slot.text, calcStart);
        if (swapped !== slot.text) {
          if (isReadonlyOrig || isContact) {
            ui.compose.overrideTemplate = swapped;
            showToast(isPreset ? '表示上の前後を入れ替えました（定型タブ原本は保持）' : '計算式の前後を入れ替えました');
          } else {
            storeState.myTabs = TemplatesStore.updateSlot(storeState.myTabs, tab.id, ui.compose.slotIdx, slot.label, swapped);
            storeState.tabs = storeState.myTabs;
            persistStore();
            showToast('式の前後を入れ替えました（代入・書式は保持）');
          }
          renderCompose();
        }
      }
    });

    $('compose-drum-viewport').hidden = ui.compose.directEdit;
    $('compose-direct-wrap').hidden = !ui.compose.directEdit;
    syncComposeViewModeButton();

    ui.compose.lastRendered = rendered;
    renderComposeDrumPreview(rendered, false);
    updateComposeMissingBadges(rendered.missingCount);
    syncComposeDockStep(false, false);

    if (ui.compose.directEdit) {
      $('compose-direct-input').value = ui.compose.directText || rendered.text;
    } else {
      ui.compose.directText = rendered.text;
      scheduleDrumRelayout(false);
    }
  }

  function updateCharCounter(el, text, maxLen, warnAt) {
    if (!el) return;
    var len = String(text || '').length;
    var formattedMax = String(maxLen).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    var formattedLen = String(len).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    var over = len - maxLen;
    el.textContent = over > 0
      ? formattedLen + ' / ' + formattedMax + ' 文字（' + over + '文字超過）'
      : formattedLen + ' / ' + formattedMax + ' 文字';
    el.classList.toggle('limit', len >= maxLen);
    el.classList.toggle('warn', len >= warnAt && len < maxLen);
  }

  function updateEditCounters() {
    var bodyText = $('edit-text-input').value;
    var maxChars = TemplatesStore.MAX_SLOT_TEXT;
    updateCharCounter($('edit-label-counter'), $('edit-label-input').value, TemplatesStore.MAX_SLOT_LABEL, 16);
    updateCharCounter($('edit-text-counter'), bodyText, maxChars, 800);

    var overChars = bodyText.length - maxChars;
    var saveBtn = $('btn-save-edit');
    if (saveBtn) {
      saveBtn.disabled = overChars > 0;
    }
    var charOverNote = $('edit-char-overflow-note');
    if (charOverNote) {
      if (overChars > 0) {
        charOverNote.hidden = false;
        charOverNote.textContent = '※ 上限（' + maxChars + '文字）を ' + overChars + ' 文字超過しています。1,000文字以内に収めると保存できます。';
      } else {
        charOverNote.hidden = true;
        charOverNote.textContent = '';
      }
    }
    var tagCounterEl = $('edit-tag-counter');
    var overflowNoteEl = $('edit-tag-overflow-note');
    if (tagCounterEl) {
      var ext = TagEngine.extractFields(bodyText);
      var maxTags = TagEngine.MAX_UNIQUE_TAGS || 30;
      var warnTags = Math.floor(maxTags * 0.8);
      tagCounterEl.textContent = 'ジェム ' + ext.totalUniqueTagCount + ' / ' + maxTags + '（重複なし）';
      tagCounterEl.classList.toggle('limit', ext.totalUniqueTagCount >= maxTags);
      tagCounterEl.classList.toggle('warn', ext.totalUniqueTagCount >= warnTags && ext.totalUniqueTagCount < maxTags);
      if (overflowNoteEl) {
        if (ext.overflowTagCount > 0) {
          overflowNoteEl.hidden = false;
          overflowNoteEl.textContent =
            '※ 上限（重複なし' + maxTags + '個）を超えた ' + ext.overflowTagCount + ' 種のジェムは入力欄にならず通常テキストとして扱われます。';
        } else {
          overflowNoteEl.hidden = true;
          overflowNoteEl.textContent = '';
        }
      }
    }
  }

  function insertAtCursor(textarea, snippet) {
    var start = textarea.selectionStart || 0;
    var end = textarea.selectionEnd || 0;
    var val = textarea.value;
    var combined = val.slice(0, start) + snippet + val.slice(end);
    if (textarea.id !== 'edit-text-input') {
      var maxLen = textarea.maxLength > 0 ? textarea.maxLength : TemplatesStore.MAX_SLOT_TEXT;
      if (combined.length > maxLen) {
        combined = combined.slice(0, maxLen);
        showToast('本文は最大' + maxLen + '文字までです');
      }
    }
    textarea.value = combined;
    var nextPos = Math.min(start + snippet.length, combined.length);
    if (!(textarea.id === 'edit-text-input' && craftState.editorMode === 'gem')) {
      textarea.focus();
      textarea.setSelectionRange(nextPos, nextPos);
    }
    if (textarea.id === 'edit-text-input') {
      updateEditCounters();
      renderEditPalettes();
      syncEditPillBackdrop();
      if (craftState.editorMode === 'gem') {
        renderGemSelectLayer();
      }
    }
  }

  // ==================== ZABUN CRAFT EDITOR UX (LOUPE + SELECTION POPOVER + CHAIN PILL) ====================
  var craftState = {
    editorMode: 'input',
    loupeTimer: null,
    loupeActive: false,
    downX: 0,
    downY: 0,
    gemDragActive: false,
    gemDragAnchor: -1,
    gemDragCurrent: -1,
    gemLongPressTimer: null,
    gemLongPressMoved: false,
    animSeq: 0,
    animTimers: [],
    animRunning: false,
    undoSnapshot: null,
    activeSelection: null,
    editingField: null,
    mirrorEl: null
  };

  function isGemSelectMode() {
    return craftState.editorMode === 'gem';
  }

  function getCraftStageWidth(ta) {
    if (isGemSelectMode()) {
      var gl = $('edit-gem-select-layer');
      if (gl && gl.clientWidth > 0) return gl.clientWidth;
    }
    return (ta && ta.clientWidth) || 320;
  }

  function measureGemLayerPos(layer, charIdx) {
    if (!layer) return { x: 24, y: 24, rawTop: 24, height: 22 };
    var idx = Math.max(0, parseInt(charIdx, 10) || 0);
    var targetEl = layer.querySelector('[data-idx="' + idx + '"]');
    if (!targetEl) {
      var gems = layer.querySelectorAll('.craft-sel-gem');
      for (var g = 0; g < gems.length; g++) {
        var gs = parseInt(gems[g].getAttribute('data-start'), 10);
        var ge = parseInt(gems[g].getAttribute('data-end'), 10);
        if (idx >= gs && idx < ge) {
          targetEl = gems[g];
          break;
        }
      }
    }
    if (!targetEl && idx > 0) {
      targetEl = layer.querySelector('[data-idx="' + (idx - 1) + '"]');
    }
    if (!targetEl) {
      return { x: 24, y: 24, rawTop: 24, height: 22 };
    }
    var layerRect = layer.getBoundingClientRect();
    var elRect = targetEl.getBoundingClientRect();
    var x = elRect.left - layerRect.left + Math.min(elRect.width * 0.5, 24);
    var y = elRect.top - layerRect.top;
    return {
      x: x,
      y: y,
      rawTop: y + layer.scrollTop,
      height: elRect.height || 22
    };
  }

  function getCraftTargetPos(ta, charIdx) {
    if (isGemSelectMode()) {
      return measureGemLayerPos($('edit-gem-select-layer'), charIdx);
    }
    return measureTextareaPos(ta, charIdx);
  }

  function clearGemSelectHighlights() {
    var layer = $('edit-gem-select-layer');
    if (!layer) return;
    var selected = layer.querySelectorAll('.craft-ch.is-selected');
    for (var i = 0; i < selected.length; i++) {
      selected[i].classList.remove('is-selected');
    }
  }

  function highlightGemSelectRange(start, end) {
    var layer = $('edit-gem-select-layer');
    if (!layer) return;
    var chars = layer.querySelectorAll('.craft-ch');
    for (var i = 0; i < chars.length; i++) {
      var ci = parseInt(chars[i].getAttribute('data-idx'), 10);
      chars[i].classList.toggle('is-selected', ci >= start && ci < end);
    }
  }

  function renderGemSelectLayer(flashStart, flashEnd) {
    var ta = $('edit-text-input');
    var layer = $('edit-gem-select-layer');
    if (!ta || !layer) return;
    var text = ta.value || '';
    var savedScroll = layer.scrollTop;
    clearEl(layer);
    if (!text) {
      var emp = document.createElement('span');
      emp.className = 'craft-gem-empty';
      emp.textContent = 'まず「✏️ 文字入力」で文章を入力・貼り付けてから「💎 ジェム選択」へ切り替えてください。';
      layer.appendChild(emp);
      return;
    }
    var ext = TagEngine.extractFields(text);
    var allowed = ext.allowedKeys;
    var tokens = TagEngine.tokenizeTemplate(text);
    var hasFlash = typeof flashStart === 'number' && typeof flashEnd === 'number';
    var sel = craftState.activeSelection && craftState.activeSelection.text === text ? craftState.activeSelection : null;
    var frag = document.createDocumentFragment();
    var cursor = 0;

    function findFieldForToken(tok) {
      for (var f = 0; f < ext.fields.length; f++) {
        var fld = ext.fields[f];
        if (tok.kind === 'persona' && fld.kind === 'persona' && fld.key === tok.key) return fld;
        if (tok.kind !== 'persona' && fld.key === tok.key) return fld;
        if (tok.type === 'date_shift' && tok.baseInfo && fld.key === tok.baseInfo.key) return fld;
      }
      return null;
    }

    for (var i = 0; i < tokens.length; i++) {
      var tok = tokens[i];
      var rawStr = tok.sourceRaw !== undefined ? tok.sourceRaw : tok.raw;
      var tokStart = typeof tok.start === 'number' ? tok.start : cursor;
      var isOverflow =
        (tok.type === 'tag' && tok.kind !== 'tax' && allowed && !allowed[tok.key]) ||
        (tok.type === 'date_shift' && tok.baseInfo && allowed && !allowed[tok.baseInfo.key]);

      if (tok.type === 'text' || isOverflow) {
        for (var c = 0; c < rawStr.length; c++) {
          var ch = rawStr[c];
          var idx = tokStart + c;
          if (ch === '\n') {
            frag.appendChild(document.createTextNode('\n'));
          } else {
            var sp = document.createElement('span');
            sp.className = (sel && idx >= sel.start && idx < sel.end) ? 'craft-ch is-selected' : 'craft-ch';
            sp.setAttribute('data-idx', String(idx));
            sp.textContent = ch;
            frag.appendChild(sp);
          }
        }
      } else {
        var btn = document.createElement('button');
        btn.type = 'button';
        var isFresh = hasFlash && tokStart >= flashStart && tokStart < flashEnd;
        btn.className = 'craft-sel-gem ' + classifyCraftTokenClass(tok).replace(/^craft-hl\s*/, '') + (isFresh ? ' craft-hl-fresh' : '');
        btn.setAttribute('data-start', String(tokStart));
        btn.setAttribute('data-end', String(tokStart + rawStr.length));
        btn.textContent = tok.raw;
        (function (matchedField) {
          btn.addEventListener('click', function (ev) {
            ev.stopPropagation();
            hideCraftPopover();
            if (matchedField) {
              openTagRenameBar(matchedField);
            } else {
              showToast('既にジェム化されています');
            }
          });
        })(findFieldForToken(tok));
        frag.appendChild(btn);
      }
      cursor = tokStart + rawStr.length;
    }
    layer.appendChild(frag);
    layer.scrollTop = savedScroll;
  }

  function setCraftEditorMode(mode) {
    var nextMode = mode === 'gem' ? 'gem' : 'input';
    var ta = $('edit-text-input');
    var bd = $('edit-pill-backdrop');
    var layer = $('edit-gem-select-layer');
    var btnInput = $('btn-craft-mode-input');
    var btnGem = $('btn-craft-mode-gem');
    var note = $('edit-craft-mode-note');
    var hint = $('edit-craft-hint');

    var prevScroll = isGemSelectMode() ? (layer ? layer.scrollTop : 0) : (ta ? ta.scrollTop : 0);
    hideCraftLoupe();
    hideCraftPopover();
    if (craftState.gemLongPressTimer) {
      clearTimeout(craftState.gemLongPressTimer);
      craftState.gemLongPressTimer = null;
    }
    craftState.gemDragActive = false;
    if (layer) layer.classList.remove('is-selecting');

    craftState.editorMode = nextMode;
    var isGem = nextMode === 'gem';

    if (isGem && ta) {
      ta.blur();
      resetMobileViewportZoom(true);
    }
    if (ta) ta.hidden = isGem;
    if (bd) bd.hidden = isGem;
    if (layer) layer.hidden = !isGem;

    if (btnInput) {
      btnInput.classList.toggle('active', !isGem);
      btnInput.setAttribute('aria-selected', !isGem ? 'true' : 'false');
    }
    if (btnGem) {
      btnGem.classList.toggle('active', isGem);
      btnGem.classList.toggle('is-gem-active', isGem);
      btnGem.setAttribute('aria-selected', isGem ? 'true' : 'false');
    }
    if (note) {
      note.textContent = isGem ? 'キーボード非表示・タップで選択' : 'キーボードで入力・貼付';
    }
    if (hint) {
      hint.textContent = isGem
        ? '💎 キーボード非表示で安全選択中：語句を1タップで自動選択（始/終ボタンで微調整）、または長押し＋指スライドでルーペ拡大しながら範囲選択できます'
        : '💡 文章を入力・貼付したあと「💎 ジェム選択」へ切り替えると、キーボードを出さずに語句をタップ／長押しスライドで連鎖ジェム化できます';
    }

    if (isGem) {
      renderGemSelectLayer();
      if (layer) layer.scrollTop = prevScroll;
    } else {
      syncEditPillBackdrop();
      if (ta) {
        ta.scrollTop = prevScroll;
        if (bd) bd.scrollTop = prevScroll;
      }
    }
  }

  function getCaretMirror() {
    if (!craftState.mirrorEl) {
      var m = document.createElement('div');
      m.style.position = 'fixed';
      m.style.top = '-9999px';
      m.style.left = '-9999px';
      m.style.visibility = 'hidden';
      m.style.pointerEvents = 'none';
      m.style.whiteSpace = 'pre-wrap';
      m.style.wordWrap = 'break-word';
      m.style.overflowWrap = 'break-word';
      m.style.boxSizing = 'border-box';
      document.body.appendChild(m);
      craftState.mirrorEl = m;
    }
    return craftState.mirrorEl;
  }

  function measureTextareaPos(ta, charIdx) {
    var mirror = getCaretMirror();
    var cs = window.getComputedStyle(ta);
    mirror.style.width = ta.clientWidth + 'px';
    mirror.style.fontFamily = cs.fontFamily;
    mirror.style.fontSize = cs.fontSize;
    mirror.style.fontWeight = cs.fontWeight;
    mirror.style.lineHeight = cs.lineHeight;
    mirror.style.letterSpacing = cs.letterSpacing;
    mirror.style.paddingTop = cs.paddingTop;
    mirror.style.paddingRight = cs.paddingRight;
    mirror.style.paddingBottom = cs.paddingBottom;
    mirror.style.paddingLeft = cs.paddingLeft;
    mirror.style.borderWidth = '0px';

    var text = ta.value || '';
    var idx = Math.max(0, Math.min(text.length, charIdx));
    clearEl(mirror);
    mirror.appendChild(document.createTextNode(text.slice(0, idx)));
    var marker = document.createElement('span');
    marker.textContent = text[idx] && text[idx] !== '\n' ? text[idx] : '\u200b';
    mirror.appendChild(marker);
    var rawTop = marker.offsetTop;
    var rawLeft = marker.offsetLeft;
    var h = marker.offsetHeight || 22;
    return {
      x: rawLeft - ta.scrollLeft,
      y: rawTop - ta.scrollTop,
      rawTop: rawTop,
      height: h
    };
  }

  function classifyCraftTokenClass(tok) {
    if (tok.type === 'calc' || tok.kind === 'tax') return 'craft-hl craft-hl-calc';
    if (tok.kind === 'persona') return 'craft-hl craft-hl-persona';
    if (tok.kind === 'choice' || tok.kind === 'multi' || tok.kind === 'corp') return 'craft-hl craft-hl-choice';
    return 'craft-hl craft-hl-hash';
  }

  function syncEditPillBackdrop(flashStart, flashEnd) {
    var ta = $('edit-text-input');
    var bd = $('edit-pill-backdrop');
    if (!ta || !bd) return;
    var text = ta.value || '';
    clearEl(bd);
    if (!text) {
      bd.scrollTop = 0;
      return;
    }
    var ext = TagEngine.extractFields(text);
    var allowed = ext.allowedKeys;
    var tokens = TagEngine.tokenizeTemplate(text);
    var hasFlash = typeof flashStart === 'number' && typeof flashEnd === 'number';
    for (var i = 0; i < tokens.length; i++) {
      var tok = tokens[i];
      var isOverflow =
        (tok.type === 'tag' && tok.kind !== 'tax' && allowed && !allowed[tok.key]) ||
        (tok.type === 'date_shift' && tok.baseInfo && allowed && !allowed[tok.baseInfo.key]);
      if (tok.type === 'text' || isOverflow) {
        bd.appendChild(document.createTextNode(tok.sourceRaw !== undefined ? tok.sourceRaw : tok.raw));
      } else {
        var sp = document.createElement('span');
        var isFresh = hasFlash && tok.start >= flashStart && tok.start < flashEnd;
        sp.className = classifyCraftTokenClass(tok) + (isFresh ? ' craft-hl-fresh' : '');
        sp.textContent = tok.sourceRaw !== undefined ? tok.sourceRaw : tok.raw;
        bd.appendChild(sp);
      }
    }
    if (text[text.length - 1] === '\n') {
      bd.appendChild(document.createTextNode('\u200b'));
    }
    if (ta.clientWidth > 0) {
      bd.style.width = (ta.clientWidth + 2) + 'px';
    }
    bd.scrollTop = ta.scrollTop;
  }

  function hideCraftLoupe() {
    if (craftState.loupeTimer) {
      clearTimeout(craftState.loupeTimer);
      craftState.loupeTimer = null;
    }
    craftState.loupeActive = false;
    var loupe = $('edit-loupe');
    if (loupe) loupe.hidden = true;
  }

  function updateCraftLoupe(customStart, customEnd) {
    var ta = $('edit-text-input');
    var loupe = $('edit-loupe');
    var loupeText = $('edit-loupe-text');
    if (!ta || !loupe || !loupeText || !craftState.loupeActive) return;

    var text = ta.value || '';
    var s = typeof customStart === 'number' ? customStart : (ta.selectionStart || 0);
    var e = typeof customEnd === 'number' ? customEnd : (ta.selectionEnd || 0);
    var focusIdx = e > s ? Math.floor((s + e) / 2) : s;
    var pos = getCraftTargetPos(ta, focusIdx);
    var stageW = getCraftStageWidth(ta);

    var showBelow = pos.y < 58;
    var loupeSpec = GemLedger.getLoupeSpec(gemState);
    loupe.className = 'craft-loupe ' + loupeSpec.className + (showBelow ? ' is-below' : '');
    var loupeBadge = $('edit-loupe-badge');
    if (loupeBadge) loupeBadge.textContent = loupeSpec.badgeText;
    loupe.style.top = (showBelow ? pos.y + pos.height : pos.y) + 'px';

    clearEl(loupeText);
    var winStart = Math.max(0, s - 7);
    var winEnd = Math.min(text.length, e + 7);
    var before = text.slice(winStart, s).replace(/\n/g, '↵');
    var after = text.slice(e, winEnd).replace(/\n/g, '↵');
    if (before) loupeText.appendChild(document.createTextNode(before));
    if (e > s) {
      var selSpan = document.createElement('span');
      selSpan.className = 'craft-loupe-sel';
      selSpan.textContent = text.slice(s, e).replace(/\n/g, '↵').slice(0, 14);
      loupeText.appendChild(selSpan);
    } else {
      var caret = document.createElement('span');
      caret.className = 'craft-loupe-caret';
      loupeText.appendChild(caret);
    }
    if (after) loupeText.appendChild(document.createTextNode(after));
    if (!before && !after && e === s) {
      loupeText.appendChild(document.createTextNode('文字を入力'));
    }
    loupe.hidden = false;
    var halfW = Math.min(Math.floor(stageW / 2) - 4, Math.ceil((loupe.offsetWidth || 240) / 2) + 4);
    var left = Math.max(halfW, Math.min(stageW - halfW, pos.x));
    loupe.style.left = left + 'px';
  }

  function hideCraftPopover() {
    var pop = $('edit-tag-popover');
    if (pop) pop.hidden = true;
    craftState.activeSelection = null;
    clearGemSelectHighlights();
  }

  function updateCraftPopover(customStart, customEnd, keepPosition) {
    if (craftState.animRunning || !ui.compose.editMode || !isGemSelectMode()) {
      hideCraftPopover();
      return;
    }
    var ta = $('edit-text-input');
    var pop = $('edit-tag-popover');
    if (!ta || !pop || typeof ZabunCraft === 'undefined') return;
    var rawS = typeof customStart === 'number' ? customStart : ta.selectionStart;
    var rawE = typeof customEnd === 'number' ? customEnd : ta.selectionEnd;
    var prep = ZabunCraft.prepareSelectionTarget(ta.value, rawS, rawE);
    if (!prep.ok) {
      hideCraftPopover();
      return;
    }

    craftState.activeSelection = {
      text: ta.value,
      start: prep.start,
      end: prep.end,
      word: prep.word
    };
    highlightGemSelectRange(prep.start, prep.end);
    var others = ZabunCraft.findOtherOccurrences(ta.value, prep.start, prep.end, prep.word);
    $('edit-popover-word').textContent = '「' + prep.word + '」';
    var chainBadge = $('edit-popover-chain');
    if (others.length > 0) {
      chainBadge.hidden = false;
      var maxChain = ZabunCraft.MAX_CHAIN_MATCHES || 50;
      var maxOthers = Math.max(0, maxChain - 1);
      chainBadge.textContent = others.length > maxOthers
        ? '連鎖 +' + maxOthers + '（上限' + maxChain + '）'
        : '連鎖 +' + others.length;
    } else {
      chainBadge.hidden = true;
    }
    var nudgeRow = $('edit-popover-nudge');
    if (nudgeRow) {
      nudgeRow.hidden = false;
    }

    if (keepPosition && !pop.hidden) {
      return;
    }

    var startPos = getCraftTargetPos(ta, prep.start);
    var endPos = getCraftTargetPos(ta, Math.max(prep.start, prep.end - 1));
    var stageW = getCraftStageWidth(ta);
    var midX = (startPos.x + endPos.x) / 2 + 8;
    var showBelow = startPos.y < 104;
    pop.classList.toggle('is-below', showBelow);
    pop.style.top = (showBelow ? startPos.y + startPos.height : startPos.y) + 'px';
    pop.hidden = false;
    var popHalfW = Math.min(Math.floor(stageW / 2) - 4, Math.ceil((pop.offsetWidth || 260) / 2) + 4);
    var clampedX = Math.max(popHalfW, Math.min(stageW - popHalfW, midX));
    pop.style.left = clampedX + 'px';
  }

  function nudgeCraftSelection(deltaStart, deltaEnd) {
    if (!isGemSelectMode() || !craftState.activeSelection || typeof ZabunCraft === 'undefined') return;
    var ta = $('edit-text-input');
    if (!ta) return;
    var cur = craftState.activeSelection;
    var next = ZabunCraft.adjustSelectionRange(ta.value, cur.start, cur.end, deltaStart, deltaEnd);
    if (!next.ok) return;
    updateCraftPopover(next.start, next.end, true);
  }

  function cancelCraftUi(clearUndo) {
    craftState.animSeq += 1;
    for (var i = 0; i < craftState.animTimers.length; i++) {
      clearTimeout(craftState.animTimers[i]);
    }
    craftState.animTimers = [];
    craftState.animRunning = false;
    hideCraftLoupe();
    hideCraftPopover();
    var zt = $('edit-zoom-target');
    if (zt) zt.hidden = true;
    var rp = $('edit-zoom-ripple');
    if (rp) rp.hidden = true;
    var sp = $('edit-zoom-sparks');
    if (sp) clearEl(sp);
    if (clearUndo) {
      craftState.undoSnapshot = null;
      var ub = $('edit-craft-undo-bar');
      if (ub) ub.hidden = true;
      closeTagRenameBar();
    }
  }

  function closeTagRenameBar() {
    craftState.editingField = null;
    var bar = $('edit-tag-rename-bar');
    if (bar) bar.hidden = true;
  }

  function openTagRenameBar(field) {
    if (!field || typeof ZabunCraft === 'undefined') return;
    craftState.editingField = field;
    var token = ZabunCraft.getFieldDisplayToken(field);
    var bar = $('edit-tag-rename-bar');
    var targetEl = $('edit-tag-rename-target');
    var inputEl = $('edit-tag-rename-input');
    if (!bar || !targetEl || !inputEl) return;
    targetEl.textContent = '編集中: ' + token + (field.count > 1 ? '（本文内 ' + field.count + '箇所を一括置換）' : '（本文内を置換）');
    inputEl.value = token;
    bar.hidden = false;
    renderEditPalettes();
    inputEl.focus();
    if (token.length > 1 && (token[0] === '#' || token[0] === '@')) {
      inputEl.setSelectionRange(1, token.length);
    } else {
      inputEl.select();
    }
  }

  function applyTagRenameFromBar() {
    if (!craftState.editingField || typeof ZabunCraft === 'undefined') return;
    var ta = $('edit-text-input');
    var inputEl = $('edit-tag-rename-input');
    if (!ta || !inputEl) return;
    var beforeText = ta.value;
    var res = ZabunCraft.replaceDetectedTag(beforeText, craftState.editingField, inputEl.value, Infinity);
    if (!res.ok) {
      showToast(res.error || 'ジェムを置換できませんでした');
      return;
    }
    craftState.undoSnapshot = {
      beforeText: beforeText,
      tagToken: res.oldToken + ' → ' + res.newToken,
      count: res.replacedCount
    };
    ta.value = res.text;
    closeTagRenameBar();
    updateEditCounters();
    renderEditPalettes();
    syncEditPillBackdrop();
    if (isGemSelectMode()) renderGemSelectLayer();
    var undoBar = $('edit-craft-undo-bar');
    var undoText = $('edit-craft-undo-text');
    if (undoBar && undoText) {
      undoText.textContent = '「' + res.oldToken + '」→「' + res.newToken + '」へ ' + res.replacedCount + ' 箇所置換しました';
      undoBar.hidden = false;
    }
    showToast('「' + res.oldToken + '」を「' + res.newToken + '」へ ' + res.replacedCount + ' 箇所置換しました！');
  }

  function scheduleCraftStep(fn, delayMs) {
    var id = setTimeout(fn, delayMs);
    craftState.animTimers.push(id);
    return id;
  }

  function triggerCraftRipple(x, y, variant, visual) {
    var rp = $('edit-zoom-ripple');
    if (!rp) return;
    rp.style.left = x + 'px';
    rp.style.top = y + 'px';
    rp.style.borderColor = visual ? visual.borderColor : '';
    rp.style.setProperty('--craft-ripple-scale', visual ? String(visual.rippleScale) : '3.8');
    rp.className = 'craft-zoom-ripple' + (variant ? ' ' + variant : '');
    rp.hidden = false;
    void rp.offsetWidth;
    rp.classList.add('is-active');
  }

  function spawnCraftSparks(x, y, visual) {
    var wrap = $('edit-zoom-sparks');
    if (!wrap || !visual || !visual.sparkCount) return;
    clearEl(wrap);
    var glyphs = ['✦', '✧', '★', '✦'];
    var count = visual.sparkCount;
    var radius = 34 + visual.goldProgress * 22 + visual.tier * 5;
    var pal = (visual.sparkPalette && visual.sparkPalette.length)
      ? visual.sparkPalette
      : ['#FEF08A', visual.borderColor];
    for (var i = 0; i < count; i++) {
      var ang = (Math.PI * 2 * i) / count - Math.PI / 6;
      var dist = radius * (i % 2 === 0 ? 1.0 : 0.78);
      var sp = document.createElement('span');
      sp.className = 'craft-spark';
      sp.textContent = glyphs[i % glyphs.length];
      sp.style.left = x + 'px';
      sp.style.top = y + 'px';
      sp.style.setProperty('--dx', Math.round(Math.cos(ang) * dist) + 'px');
      sp.style.setProperty('--dy', Math.round(Math.sin(ang) * dist) + 'px');
      sp.style.setProperty('--sp-size', (12 + visual.tier * 2) + 'px');
      sp.style.setProperty('--sp-color', pal[i % pal.length]);
      sp.style.setProperty('--sp-glow', visual.auraColor);
      wrap.appendChild(sp);
    }
  }

  function applyZoomTargetVisual(zt, visual, stateClass) {
    var pillEl = $('edit-zoom-pill');
    var badgeEl = $('edit-zoom-badge');
    if (!visual) {
      zt.style.borderColor = '';
      zt.style.boxShadow = '';
      zt.style.removeProperty('--craft-pop-scale');
      if (pillEl) {
        pillEl.style.background = '';
        pillEl.style.color = '';
      }
      if (badgeEl) badgeEl.style.color = '';
      return;
    }
    zt.style.setProperty('--craft-pop-scale', String(visual.popScale));
    if (visual.climaxClass === 'is-max-lv4') {
      zt.style.borderColor = '';
      zt.style.boxShadow = '';
    } else {
      zt.style.borderColor = visual.borderColor;
      var blurPx = stateClass === 'is-popped' ? 28 + visual.tier * 6 : 20 + visual.tier * 3;
      var spreadPx = stateClass === 'is-popped' ? visual.haloSpread : Math.max(4, visual.haloSpread - 4);
      zt.style.boxShadow =
        '0 14px ' + blurPx + 'px ' + visual.auraColor + ', 0 0 0 ' + spreadPx + 'px ' + visual.glowColor;
    }
    if (pillEl) {
      pillEl.style.background = visual.pillBg;
      pillEl.style.color = visual.pillTextColor;
    }
    if (badgeEl) {
      badgeEl.style.color = visual.badgeColor;
    }
  }

  function glideTextareaScroll(ta, targetTop, durationMs) {
    var scrollEl = isGemSelectMode() ? $('edit-gem-select-layer') : ta;
    if (!scrollEl) return;
    var startTop = scrollEl.scrollTop;
    var diff = targetTop - startTop;
    if (Math.abs(diff) <= 8 || typeof window.requestAnimationFrame !== 'function') {
      scrollEl.scrollTop = targetTop;
      if (!isGemSelectMode()) {
        var bd0 = $('edit-pill-backdrop');
        if (bd0) bd0.scrollTop = ta.scrollTop;
      }
      return;
    }
    var t0 = Date.now();
    var dur = Math.max(80, durationMs || 180);
    function tick() {
      var p = Math.min(1, (Date.now() - t0) / dur);
      var eased = 1 - Math.pow(1 - p, 3);
      scrollEl.scrollTop = startTop + diff * eased;
      if (!isGemSelectMode()) {
        var bd = $('edit-pill-backdrop');
        if (bd) bd.scrollTop = ta.scrollTop;
      }
      if (p < 1) window.requestAnimationFrame(tick);
    }
    window.requestAnimationFrame(tick);
  }

  function placeZoomTargetAt(ta, charIdx, pillLabel, badgeText, prefix, stateClass, withRipple, visual) {
    var zt = $('edit-zoom-target');
    if (!zt) return;
    var scrollEl = isGemSelectMode() ? $('edit-gem-select-layer') : ta;
    var stageW = getCraftStageWidth(ta);
    var stageH = (scrollEl && scrollEl.clientHeight) || 220;
    var pos = getCraftTargetPos(ta, charIdx);
    var targetScroll = Math.max(0, pos.rawTop - stageH * 0.42);
    if (scrollEl && Math.abs(scrollEl.scrollTop - targetScroll) > 20) {
      glideTextareaScroll(ta, targetScroll, 180);
      pos = {
        x: pos.x,
        y: pos.rawTop - targetScroll,
        rawTop: pos.rawTop,
        height: pos.height
      };
    }
    var x = Math.max(88, Math.min(stageW - 88, pos.x + 22));
    var y = Math.max(26, Math.min(stageH - 24, pos.y + pos.height * 0.5));
    zt.style.left = x + 'px';
    zt.style.top = y + 'px';
    $('edit-zoom-pill').textContent = pillLabel;
    $('edit-zoom-badge').textContent = badgeText;
    zt.className =
      'craft-zoom-target' +
      (prefix === '@' ? ' is-at' : '') +
      (stateClass ? ' ' + stateClass : '') +
      (visual && visual.climaxClass ? ' ' + visual.climaxClass : '');
    applyZoomTargetVisual(zt, visual || null, stateClass);
    zt.hidden = false;
    if (withRipple) {
      triggerCraftRipple(x, y, stateClass === 'is-returned' ? 'is-gold' : (prefix === '@' ? 'is-at' : ''), visual || null);
      if (visual && visual.sparkCount > 0) {
        spawnCraftSparks(x, y, visual);
      }
    }
  }

  function runZabunCraftChain(prefix) {
    var ta = $('edit-text-input');
    if (!ta || typeof ZabunCraft === 'undefined' || craftState.animRunning) return;
    var selStart = ta.selectionStart;
    var selEnd = ta.selectionEnd;
    if ((isGemSelectMode() || selStart === selEnd) && craftState.activeSelection && craftState.activeSelection.text === ta.value) {
      selStart = craftState.activeSelection.start;
      selEnd = craftState.activeSelection.end;
    }
    var plan = ZabunCraft.planChainSequence(
      ta.value,
      selStart,
      selEnd,
      prefix,
      Infinity
    );
    if (!plan.ok) {
      if (plan.reason === 'max_length') {
        showToast('文字数上限（1,000文字）のためジェム化できませんでした');
      }
      hideCraftPopover();
      return;
    }

    cancelCraftUi(false);
    craftState.animRunning = true;
    var mySeq = craftState.animSeq;
    craftState.undoSnapshot = {
      beforeText: plan.originalText,
      tagToken: plan.tagToken,
      count: plan.totalMatches,
      awardedGems: plan.totalMatches
    };

    var total = plan.totalMatches;
    var curLoupeLevel = GemLedger.getLoupeLevel(gemState);
    var usePrismBoost = GemLedger.hasPrismChainBoost(gemState);
    var craftAwardRes = awardCraftGems(total, { chainCount: total });

    function finishChain() {
      if (mySeq !== craftState.animSeq) return;
      var returnDelay = total > 1 ? 220 : 0;
      scheduleCraftStep(function () {
        if (mySeq !== craftState.animSeq) return;
        var retVisual = total > 1
          ? ZabunCraft.computeChainVisual(total, total, plan.prefix, { prismBoost: usePrismBoost, loupeLevel: curLoupeLevel })
          : null;
        placeZoomTargetAt(
          ta,
          plan.returnOrigin.start,
          plan.tagToken,
          total > 1 ? '★ 元の位置へ帰還（×' + total + '）' : '★ ジェム化完了',
          plan.prefix,
          'is-returned',
          true,
          retVisual
        );
        if (isGemSelectMode()) {
          renderGemSelectLayer(plan.returnOrigin.start, plan.returnOrigin.end);
        } else {
          ta.focus();
          ta.setSelectionRange(plan.returnOrigin.start, plan.returnOrigin.end);
          syncEditPillBackdrop(plan.returnOrigin.start, plan.returnOrigin.end);
        }

        var undoBar = $('edit-craft-undo-bar');
        var undoText = $('edit-craft-undo-text');
        if (undoBar && undoText) {
          if (plan.cancelledByChainCap > 0) {
            undoText.textContent =
              '「' + plan.tagToken + '」を上限 ' + total + ' 箇所まで連鎖ジェム化しました（残り ' + plan.cancelledByChainCap + ' 箇所はキャンセル）';
          } else {
            undoText.textContent =
              total > 1
                ? '「' + plan.tagToken + '」を ' + total + ' 箇所へ連鎖ジェム化しました'
                : '「' + plan.tagToken + '」をジェム化しました';
          }
          undoBar.hidden = false;
        }

        if (!(craftAwardRes && craftAwardRes.newlyUnlocked && craftAwardRes.newlyUnlocked.length > 0)) {
          if (plan.cancelledByChainCap > 0) {
            showToast(plan.tagToken + ' を上限' + total + '箇所まで連鎖ジェム化（残り' + plan.cancelledByChainCap + '箇所はキャンセル）');
          } else {
            showToast(
              total > 1
                ? plan.tagToken + ' を ' + total + ' 箇所へ連鎖ジェム化しました！（💎 +' + total + '）'
                : plan.tagToken + ' をジェム化しました！（💎 +1）'
            );
          }
        }

        scheduleCraftStep(function () {
          if (mySeq !== craftState.animSeq) return;
          var zt = $('edit-zoom-target');
          if (zt) zt.classList.add('is-fading');
          scheduleCraftStep(function () {
            if (mySeq !== craftState.animSeq) return;
            if (zt) zt.hidden = true;
            var rp = $('edit-zoom-ripple');
            if (rp) rp.hidden = true;
            craftState.animRunning = false;
          }, 220);
        }, total > 1 ? 740 : 480);
      }, returnDelay);
    }

    function runStep(idx) {
      if (mySeq !== craftState.animSeq) return;
      if (idx >= plan.steps.length) {
        finishChain();
        return;
      }
      var step = plan.steps[idx];
      var timing = ZabunCraft.computeStepTiming(idx, total);
      var visual = ZabunCraft.computeChainVisual(idx + 1, total, plan.prefix, { prismBoost: usePrismBoost, loupeLevel: curLoupeLevel });

      function startLockAndPop() {
        if (mySeq !== craftState.animSeq) return;
        var lockBadge = step.isOrigin ? '選択箇所をジェム化' : '捕捉 ' + (idx + 1) + ' / ' + total;
        placeZoomTargetAt(ta, step.beforeStart, plan.word, lockBadge, plan.prefix, 'is-locking', false, visual);

        scheduleCraftStep(function () {
          if (mySeq !== craftState.animSeq) return;
          ta.value = step.afterText;
          updateEditCounters();
          renderEditPalettes();
          if (isGemSelectMode()) {
            renderGemSelectLayer(step.pillStart, step.pillEnd);
          } else {
            syncEditPillBackdrop(step.pillStart, step.pillEnd);
          }

          var popBadge;
          if (total <= 1) {
            popBadge = '✦ ジェム化！';
          } else if (idx === 0) {
            popBadge = '✦ 1 / ' + total + ' 連鎖スタート！';
          } else if (idx === total - 1) {
            popBadge = visual.completeBadge;
          } else if (idx + 1 >= 15) {
            popBadge = '👑 ' + (idx + 1) + ' / ' + total + ' GOLDEN FEVER!!!';
          } else if (idx + 1 >= 8) {
            popBadge = '★ ' + (idx + 1) + ' / ' + total + ' SUPER CHAIN!!';
          } else {
            popBadge = '✦ ' + (idx + 1) + ' / ' + total + ' 連鎖' + (idx >= 2 ? '!!' : '!');
          }
          placeZoomTargetAt(ta, step.pillStart, plan.tagToken, popBadge, plan.prefix, 'is-popped', true, visual);

          scheduleCraftStep(function () {
            runStep(idx + 1);
          }, timing.popHoldMs);
        }, timing.lockMs);
      }

      if (timing.travelMs > 0) {
        // Glide reticle smoothly to the next candidate first before locking on
        placeZoomTargetAt(ta, step.beforeStart, plan.word, '探索中 → ' + (idx + 1) + '/' + total, plan.prefix, '', false, visual);
        scheduleCraftStep(startLockAndPop, timing.travelMs);
      } else {
        startLockAndPop();
      }
    }

    runStep(0);
  }

  function renderEditPalettes() {
    var activePersona = PersonaStore.getActivePersona(personaState);
    var editPersonaName = $('edit-persona-name');
    if (editPersonaName) {
      editPersonaName.textContent = activePersona.name;
    }
    var personaWrap = $('edit-persona-palette');
    if (personaWrap) {
      clearEl(personaWrap);
      var validEntries = activePersona.entries.filter(function (e) { return Boolean(e.key); });
      if (validEntries.length === 0) {
        var emptyP = document.createElement('span');
        emptyP.className = 'muted-text';
        emptyP.textContent = '設定から @項目 を登録するとここから1タップで挿入できます';
        personaWrap.appendChild(emptyP);
      } else {
        for (var p = 0; p < validEntries.length; p++) {
          (function (entry) {
            var hasVal = String(entry.value || '').trim() !== '';
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.className = hasVal ? 'palette-chip palette-chip-persona is-filled' : 'palette-chip palette-chip-persona';
            btn.textContent = entry.key;
            btn.title = hasVal ? entry.key + ' → ' + entry.value : entry.key + '（値未設定）';
            btn.addEventListener('click', function () {
              insertAtCursor($('edit-text-input'), entry.key + ' ');
              awardCraftGems(1);
            });
            personaWrap.appendChild(btn);
          })(validEntries[p]);
        }
      }
    }

    var opWrap = $('edit-op-palette');
    clearEl(opWrap);
    for (var i = 0; i < OP_PALETTE.length; i++) {
      (function (op) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'palette-chip';
        btn.textContent = op;
        btn.addEventListener('click', function () {
          insertAtCursor($('edit-text-input'), op);
        });
        opWrap.appendChild(btn);
      })(OP_PALETTE[i]);
    }

    var detectedWrap = $('edit-detected-tags');
    clearEl(detectedWrap);
    var extracted = TagEngine.extractFields($('edit-text-input').value);
    if (extracted.fields.length === 0) {
      closeTagRenameBar();
      var none = document.createElement('span');
      none.className = 'muted-text';
      none.textContent = '本文に #ジェム や @ペルソナ を入力するとここに表示されます';
      detectedWrap.appendChild(none);
      return;
    }
    var editingId = craftState.editingField ? craftState.editingField.id : '';
    var editingStillExists = false;
    for (var j = 0; j < extracted.fields.length; j++) {
      (function (f) {
        var tokenStr = typeof ZabunCraft !== 'undefined'
          ? ZabunCraft.getFieldDisplayToken(f)
          : (f.kind === 'persona' ? f.key : '#' + f.key);
        var isEditing = editingId && f.id === editingId;
        if (isEditing) editingStillExists = true;
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = (f.kind === 'persona' ? 'palette-chip palette-chip-persona' : 'palette-chip') + (isEditing ? ' is-editing' : '');
        btn.textContent = tokenStr + (f.count > 1 ? ' ×' + f.count : '');
        btn.title = 'タップしてジェム名を編集・本文へ一括置換';
        btn.addEventListener('click', function () {
          if (craftState.editingField && craftState.editingField.id === f.id) {
            closeTagRenameBar();
            renderEditPalettes();
          } else {
            openTagRenameBar(f);
          }
        });
        detectedWrap.appendChild(btn);
      })(extracted.fields[j]);
    }
    if (editingId && !editingStillExists) {
      closeTagRenameBar();
    }
  }

  function guardCopyWithPersonaWarning(text, onProceed) {
    var matches = PersonaStore.detectPersonaMatches(text, personaState);
    if (matches.length === 0) {
      onProceed();
      return;
    }
    var wrap = $('persona-warn-items');
    clearEl(wrap);
    for (var i = 0; i < matches.length; i++) {
      var chip = document.createElement('span');
      chip.className = 'persona-warn-chip';
      chip.textContent = matches[i].key;
      wrap.appendChild(chip);
    }
    ui.pendingPersonaCopy = onProceed;
    openModal('persona-copy-warn-modal');
  }

  function openUnfilledCopyModal(config) {
    var items = (config && Array.isArray(config.items)) ? config.items : [];
    var titleEl = $('unfilled-copy-title');
    var chipsWrap = $('unfilled-copy-chips');
    var jumpFirstBtn = $('btn-unfilled-jump-first');
    var jumpFirstLabel = $('unfilled-jump-first-label');

    if (titleEl) {
      titleEl.textContent = '未入力のジェムが ' + items.length + ' 件あります';
    }

    var firstJumpable = null;
    if (chipsWrap) {
      clearEl(chipsWrap);
      for (var i = 0; i < items.length; i++) {
        (function (item) {
          var canJump = item.fieldIdx >= 0 || Boolean(item.key);
          if (canJump && !firstJumpable) firstJumpable = item;
          var btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'unfilled-jump-chip' + (item.kind === 'persona' ? ' is-persona' : '');
          btn.textContent = item.label + (canJump ? ' →' : '');
          btn.disabled = !canJump;
          if (canJump) {
            btn.addEventListener('click', function () {
              var pending = ui.pendingUnfilledCopy;
              ui.pendingUnfilledCopy = null;
              closeModal('unfilled-copy-modal');
              if (pending && typeof pending.onJump === 'function') {
                pending.onJump(item);
              }
            });
          }
          chipsWrap.appendChild(btn);
        })(items[i]);
      }
    }

    if (jumpFirstBtn) {
      jumpFirstBtn.hidden = !firstJumpable;
      if (firstJumpable && jumpFirstLabel) {
        jumpFirstLabel.textContent = '未入力へ戻る（' + firstJumpable.label + '）';
      }
    }

    ui.pendingUnfilledCopy = {
      firstJumpable: firstJumpable,
      rawText: config.rawText || '',
      strippedText: config.strippedText || '',
      unfilledCount: items.length,
      onJump: config.onJump,
      onCopy: config.onCopy
    };
    openModal('unfilled-copy-modal');
  }

  var lastContactDraft = { subject: '', body: '' };

  function openContactSendModal(subject, body, statusMsg) {
    lastContactDraft = { subject: subject, body: body };
    if ($('contact-send-preview')) $('contact-send-preview').value = body;
    if ($('contact-send-status') && statusMsg) $('contact-send-status').textContent = statusMsg;
    openModal('contact-send-modal');
  }

  function handleContactSubmit(text) {
    var vals = (ui.compose && ui.compose.values) || {};
    var diag = (ui.compose && ui.compose.contactDiag) || collectContactDiagnostics();
    var subject = ContactZabun.buildSubject(vals);
    if (ContactZabun.ENDPOINT_URL && typeof fetch === 'function') {
      var payload = ContactZabun.buildPayload(text, vals, diag);
      showToast('お問い合わせを送信中...');
      fetch(ContactZabun.ENDPOINT_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload)
      }).then(function (res) {
        if (res && res.ok) {
          showToast('お問い合わせを送信しました！ありがとうございます');
          navigate((ui.compose && ui.compose.contactReturnPage) || 'settings');
        } else {
          openContactSendModal(subject, text, '自動送信に失敗しました。下の方法から送信してください。');
        }
      }).catch(function () {
        openContactSendModal(subject, text, '通信エラーが発生しました。下の方法から送信してください。');
      });
      return;
    }
    openContactSendModal(
      subject,
      text,
      'お問い合わせ座文が完成しました。下のボタンから送信してください。'
    );
  }

  function proceedComposeCopy(info, text, strippedCount) {
    if (info && info.isContact) {
      handleContactSubmit(text);
      return;
    }
    var totalTplGems = GemLedger.countGemsInTemplate(info.slot.text, TagEngine);
    guardCopyWithPersonaWarning(text, function () {
      var fillEarned = ui.compose.sessionFillGems || 0;
      var remainingGems = Math.max(0, totalTplGems - fillEarned);
      ui.compose.earnedFieldKeys = Object.create(null);
      ui.compose.sessionFillGems = 0;
      ui.lastComposeSelection.earnedFieldKeys = Object.create(null);
      ui.lastComposeSelection.sessionFillGems = 0;
      storeState.varHistory = TemplatesStore.recordHistory(storeState.varHistory, ui.compose.values);
      persistStore();
      completeCopyFlow(text, 'compose', remainingGems, fillEarned, strippedCount || 0);
    });
  }

  function executeComposeCopy() {
    var info = getCurrentSlot();
    if (ui.compose.directEdit) {
      var directText = ui.compose.reviewMode && $('compose-review-direct-input')
        ? $('compose-review-direct-input').value
        : $('compose-direct-input').value;
      proceedComposeCopy(info, directText, 0);
      return;
    }
    var rendered = TagEngine.renderTemplate(info.slot.text, ui.compose.values, { personaValues: getActivePersonaMap() });
    var unfilledItems = TagEngine.getUnfilledItems(rendered, (ui.compose && ui.compose.extractedFields) || []);
    if (unfilledItems.length > 0) {
      openUnfilledCopyModal({
        items: unfilledItems,
        rawText: rendered.text,
        strippedText: TagEngine.buildTextWithoutUnfilled(rendered),
        onJump: function (item) {
          var targetIdx = item.fieldIdx >= 0 ? item.fieldIdx : findComposeFieldIndexByKey(item.key);
          if (targetIdx < 0) targetIdx = 0;
          if (ui.compose.reviewMode) {
            exitComposeReviewMode(targetIdx);
          } else {
            setComposeFocusStep(targetIdx, true, true);
          }
        },
        onCopy: function (finalText, wasStripped) {
          proceedComposeCopy(info, finalText, wasStripped ? unfilledItems.length : 0);
        }
      });
      return;
    }
    proceedComposeCopy(info, rendered.text, 0);
  }

  // ==================== 4. COPY DONE / GEM RESULT SCREEN ====================
  function completeCopyFlow(text, returnPage, convertedGems, fillGems, strippedCount) {
    var beforeTotal = GemLedger.getTotal(gemState);
    var fillEarned = Math.max(0, parseInt(fillGems, 10) || 0);
    var convRes = convertedGems > 0 ? awardConvertGems(convertedGems) : null;
    var extraConverted = convRes ? convRes.delta : 0;
    var afterTotal = GemLedger.getTotal(gemState);
    var sessionTotal = extraConverted + fillEarned;
    var prevSessionTotal = Math.max(0, afterTotal - sessionTotal);
    var newlyUnlocked = (convRes && Array.isArray(convRes.newlyUnlocked)) ? convRes.newlyUnlocked.slice() : [];
    // Also detect any unlock crossed during fill-in earning in this session
    if (newlyUnlocked.length === 0 && sessionTotal > 0) {
      var allUnlocks = GemLedger.getUnlocks(gemState);
      for (var u = 0; u < allUnlocks.length; u++) {
        if (allUnlocks[u].threshold > prevSessionTotal && allUnlocks[u].threshold <= afterTotal) {
          newlyUnlocked.push(allUnlocks[u]);
        }
      }
    }
    var removedUnfilled = Math.max(0, parseInt(strippedCount, 10) || 0);
    copyTextSafely(text).then(function (ok) {
      ui.done = {
        text: text,
        copied: ok,
        returnPage: returnPage,
        convertedGems: extraConverted,
        fillGems: fillEarned,
        totalSessionGems: sessionTotal,
        prevTotalGems: prevSessionTotal,
        totalGems: afterTotal,
        newlyUnlocked: newlyUnlocked,
        strippedCount: removedUnfilled
      };
      navigate('done');
    });
  }

  function renderDone() {
    var banner = $('done-banner');
    var manualBox = $('done-manual-box');
    var iconBox = $('done-icon');
    clearEl(iconBox);
    if (ui.done.copied) {
      banner.className = 'done-banner done-success';
      iconBox.appendChild(createSvgIcon('check'));
      $('done-heading').textContent = 'クリップボードにコピーしました';
      $('done-sub').textContent = ui.done.strippedCount > 0
        ? ('未入力ジェム ' + ui.done.strippedCount + ' 件を除外して出力しました')
        : 'LINE・Slack・メール等へそのまま貼り付けできます';
      manualBox.hidden = true;
    } else {
      banner.className = 'done-banner done-manual';
      iconBox.appendChild(createSvgIcon('copy'));
      $('done-heading').textContent = '文章が完成しました（手動コピーをお願いします）';
      $('done-sub').textContent = '下のテキスト枠をタップしてコピーしてください';
      manualBox.hidden = false;
      $('done-manual-textarea').value = ui.done.text;
    }

    // GEM Reward Result Card
    var sessionTotal = ui.done.totalSessionGems || ui.done.convertedGems || 0;
    var totalGems = typeof ui.done.totalGems === 'number' ? ui.done.totalGems : GemLedger.getTotal(gemState);
    var prevTotal = typeof ui.done.prevTotalGems === 'number' ? ui.done.prevTotalGems : Math.max(0, totalGems - sessionTotal);
    var rank = GemLedger.getRank(gemState);
    var nextUnlock = GemLedger.getNextUnlock(gemState);

    var deltaEl = $('done-gem-delta');
    if (deltaEl) {
      deltaEl.textContent = sessionTotal > 0 ? ('+' + Number(sessionTotal).toLocaleString() + ' GEMS') : 'COPY COMPLETE';
      deltaEl.classList.toggle('is-zero', sessionTotal <= 0);
    }

    var bdEl = $('done-gem-breakdown');
    if (bdEl) {
      clearEl(bdEl);
      var chips = [];
      if (ui.done.fillGems > 0) chips.push('穴埋め +' + Number(ui.done.fillGems).toLocaleString());
      if (ui.done.convertedGems > 0) chips.push('自動変換 +' + Number(ui.done.convertedGems).toLocaleString());
      if (chips.length > 0) {
        bdEl.hidden = false;
        for (var c = 0; c < chips.length; c++) {
          var chip = document.createElement('span');
          chip.className = 'done-gem-chip';
          chip.textContent = chips[c];
          bdEl.appendChild(chip);
        }
      } else {
        bdEl.hidden = true;
      }
    }

    var unlockBanner = $('done-unlock-banner');
    if (unlockBanner) {
      var newly = ui.done.newlyUnlocked || [];
      if (newly.length > 0) {
        unlockBanner.hidden = false;
        unlockBanner.textContent = '✨ 新規解放: ' + newly.map(function (u) { return u.icon + ' ' + u.title; }).join(' ／ ');
      } else {
        unlockBanner.hidden = true;
        unlockBanner.textContent = '';
      }
    }

    if ($('done-rank-icon')) $('done-rank-icon').textContent = rank.icon;
    if ($('done-gem-emblem-ico')) $('done-gem-emblem-ico').textContent = rank.level >= 6 ? '👑' : '💎';
    if ($('done-rank-title')) $('done-rank-title').textContent = rank.title;
    if ($('done-total-gems')) $('done-total-gems').textContent = Number(totalGems).toLocaleString();

    var rankNextEl = $('done-rank-next');
    if (rankNextEl) {
      if (nextUnlock) {
        rankNextEl.textContent = '次の解放「' + nextUnlock.shortLabel + '」まであと ' + Number(nextUnlock.remaining).toLocaleString() + ' ジェム';
      } else if (rank.nextTitle) {
        rankNextEl.textContent = '次の称号「' + rank.nextTitle + '」まであと ' + Number(rank.remainingToNext).toLocaleString() + ' ジェム';
      } else {
        rankNextEl.textContent = 'すべての称号・特典を解放済み 👑';
      }
    }

    var barEl = $('done-rank-bar');
    if (barEl) {
      var prevPct = rank.progressPct;
      if (rank.nextMin && rank.nextMin > rank.min) {
        var span = Math.max(1, rank.nextMin - rank.min);
        prevPct = Math.min(100, Math.max(0, Math.floor(((prevTotal - rank.min) / span) * 100)));
      }
      barEl.style.transition = 'none';
      barEl.style.width = prevPct + '%';
      void barEl.offsetWidth;
      barEl.style.transition = '';
      barEl.style.width = rank.progressPct + '%';
    }

    $('done-preview').textContent = ui.done.text;
    if ($('done-text-chars')) {
      $('done-text-chars').textContent = String((ui.done.text || '').length) + '文字';
    }

    var donePersonaMatches = PersonaStore.detectPersonaMatches(ui.done.text, personaState);
    var doneNotice = $('done-persona-notice');
    doneNotice.hidden = donePersonaMatches.length === 0;
    if (donePersonaMatches.length > 0) {
      var keysList = donePersonaMatches.map(function (m) { return m.key; }).join('・');
      $('done-persona-notice-text').textContent =
        'この文章にはペルソナ情報（' + keysList + '）が含まれています。送信先の確認やSNS公開範囲など、個人情報の取り扱いにご注意ください。';
    }
  }

  // ==================== 5. TUTORIAL SCREEN ====================
  function loadTutorialStep(stepIdx) {
    var step = TemplatesStore.TUTORIAL_STEPS[stepIdx] || TemplatesStore.TUTORIAL_STEPS[0];
    ui.tutorial.stepIdx = stepIdx;
    ui.tutorial.editOpen = Boolean(step.openEditByDefault);
    ui.tutorial.template = step.template;
    ui.tutorial.values = TagEngine.getDefaultValues(step.template, null, getActivePersonaMap());
    renderTutorial();
  }

  function markTutorialCompleted(stepIdx) {
    ui.tutorial.completed[stepIdx] = true;
    var doneCount = Object.keys(ui.tutorial.completed).length;
    $('tutorial-done-count').textContent = '体験済み ' + doneCount + ' / ' + TemplatesStore.TUTORIAL_STEPS.length;
    if (doneCount >= TemplatesStore.TUTORIAL_STEPS.length) {
      awardAchievement('tutorial_complete');
    }
  }

  function updateTutorialMissingBadge(missingCount) {
    var badge = $('tutorial-missing-badge');
    if (!badge) return;
    if (missingCount > 0) {
      badge.className = 'status-pill status-pending';
      badge.textContent = '残り ' + missingCount + ' 項目';
    } else {
      badge.className = 'status-pill status-ready';
      badge.textContent = '完成 ✓';
    }
  }

  function renderTutorial() {
    var steps = TemplatesStore.TUTORIAL_STEPS;
    var step = steps[ui.tutorial.stepIdx];
    var doneCount = Object.keys(ui.tutorial.completed).length;

    $('tutorial-progress-text').textContent = 'Step ' + (ui.tutorial.stepIdx + 1) + ' / ' + steps.length;
    $('tutorial-done-count').textContent = '体験済み ' + doneCount + ' / ' + steps.length;
    $('tutorial-progress-bar').style.width = (((ui.tutorial.stepIdx + 1) / steps.length) * 100) + '%';
    $('tutorial-category-chip').textContent = step.category || 'レッスン';
    $('tutorial-step-title').textContent = step.title;
    $('tutorial-step-sub').textContent = step.subtitle;
    $('tutorial-tips-text').textContent = step.tips || '';
    $('tutorial-mission-text').textContent = step.mission || '';

    var tagChips = $('tutorial-tag-chips');
    clearEl(tagChips);
    var tags = step.tags || [];
    for (var tg = 0; tg < tags.length; tg++) {
      var chip = document.createElement('span');
      chip.className = 'tutorial-tag-chip';
      chip.textContent = tags[tg];
      tagChips.appendChild(chip);
    }

    $('tutorial-source-view').textContent = ui.tutorial.template;
    $('tutorial-source-view').hidden = ui.tutorial.editOpen;
    $('tutorial-edit-wrap').hidden = !ui.tutorial.editOpen;
    $('btn-tutorial-toggle-edit').setAttribute('aria-pressed', ui.tutorial.editOpen ? 'true' : 'false');
    $('btn-tutorial-reset-tpl').hidden = ui.tutorial.template === step.template;
    $('tutorial-template-input').value = ui.tutorial.template;

    var tabWrap = $('tutorial-tabs');
    clearEl(tabWrap);
    for (var i = 0; i < steps.length; i++) {
      (function (idx, st) {
        var btn = document.createElement('button');
        btn.type = 'button';
        var cls = idx === ui.tutorial.stepIdx ? 'choice-pill active' : 'choice-pill';
        if (ui.tutorial.completed[idx]) cls += ' tutorial-tab-done';
        btn.className = cls;
        btn.textContent = st.title;
        btn.addEventListener('click', function () {
          loadTutorialStep(idx);
        });
        tabWrap.appendChild(btn);
      })(i, steps[i]);
    }

    var rendered = renderDynamicForm({
      prefix: 'tut',
      template: ui.tutorial.template,
      values: ui.tutorial.values,
      fieldsContainer: $('tutorial-fields'),
      calcsContainer: $('tutorial-calcs'),
      showHistory: false,
      onChange: function (textOnly) {
        markTutorialCompleted(ui.tutorial.stepIdx);
        if (textOnly) {
          var latest = updateCalcCardsOnly(ui.tutorial.template, ui.tutorial.values, $('tutorial-calcs'));
          renderRichPreview($('tutorial-preview'), latest, $('tutorial-fields'));
          updateTutorialMissingBadge(latest.missingCount);
        } else {
          renderTutorial();
        }
      },
      onSwapCalc: function (calcStart) {
        ui.tutorial.template = TagEngine.swapCalcOperands(ui.tutorial.template, calcStart);
        markTutorialCompleted(ui.tutorial.stepIdx);
        renderTutorial();
      }
    });

    renderRichPreview($('tutorial-preview'), rendered, $('tutorial-fields'));
    updateTutorialMissingBadge(rendered.missingCount);
    $('btn-tutorial-prev').disabled = ui.tutorial.stepIdx === 0;
    var nextLabel = $('btn-tutorial-next').querySelector('span');
    if (nextLabel) {
      nextLabel.textContent = ui.tutorial.stepIdx === steps.length - 1 ? '座文一覧へ' : '次のレッスン';
    }
  }

  // ==================== 6. ONE-TIME SCREEN ====================
  function renderOnetime() {
    if ($('onetime-input-card')) $('onetime-input-card').hidden = false;
    if ($('onetime-template-input')) $('onetime-template-input').value = ui.onetime.template || '';
  }

  // ==================== 7. AI SUPPORT SCREEN ====================
  function renderAi() {
    $('ai-prompt-preview').textContent = AiPrompt.buildAiConvertPrompt($('ai-source-input').value);
    var linksWrap = $('ai-service-links');
    if (linksWrap.childNodes.length === 0) {
      for (var i = 0; i < AiPrompt.AI_SERVICES.length; i++) {
        var svc = AiPrompt.AI_SERVICES[i];
        var a = document.createElement('a');
        a.className = 'ai-link-pill';
        a.href = svc.url;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.textContent = svc.name + ' を開く ↗';
        linksWrap.appendChild(a);
      }
    }
  }

  // ==================== MODALS ====================
  function updateSettingsPlanSummary() {
    var mySlotCount = 0;
    for (var i = 0; i < storeState.myTabs.length; i++) {
      for (var s = 0; s < storeState.myTabs[i].slots.length; s++) {
        if (storeState.myTabs[i].slots[s].label || storeState.myTabs[i].slots[s].text) {
          mySlotCount += 1;
        }
      }
    }
    var planCfg = PlanEntitlements.getPlanConfig(planState.planId);
    var maxMyTabs = getMaxMyTabs();
    var maxPersonas = getMaxPersonas();
    $('settings-plan-badge').textContent = planCfg.label;
    $('settings-plan-quota').textContent =
      'マイタブ ' + storeState.myTabs.length + '/' + maxMyTabs + ' ・ ペルソナ ' + personaState.personas.length + '/' + maxPersonas;
    $('settings-persona-quota').textContent =
      personaState.personas.length + ' / ' + maxPersonas + ' 件';
    var certUserId = (typeof SnsImage !== 'undefined' && typeof SnsImage.getOrCreateUserId === 'function')
      ? SnsImage.getOrCreateUserId(storage)
      : '未発行';
    if ($('settings-user-id')) {
      $('settings-user-id').textContent = certUserId;
    }
    var storageLabel = durableStore
      ? durableStore.getStatus().label
      : (typeof NativeBridge !== 'undefined' && NativeBridge.isNative() ? ('アプリ版(' + NativeBridge.getPlatform().toUpperCase() + ')') : (storage.isPersistent() ? 'ブラウザ保存有効' : '一時メモリ保存モード'));
    $('settings-meta-info').textContent =
      '#RE:WRITE Ver.0.5.10 (' + planCfg.label + ') ｜ ID: ' + certUserId + ' ｜ 定型 8タブ(厳選88件) / マイ ' + storeState.myTabs.length + '/' + maxMyTabs + 'タブ(' + mySlotCount + '件) ｜ ペルソナ ' + personaState.personas.length + '/' + maxPersonas + ' ｜ 💎総ジェム ' + GemLedger.getTotal(gemState) + ' ｜ ' +
      storageLabel;
  }

  function renderPersonaSettings() {
    var active = PersonaStore.getActivePersona(personaState);
    var addCheck = PlanEntitlements.canAddPersona(personaState.personas.length, planState);

    updateSettingsPlanSummary();

    var pillsWrap = $('persona-switcher-pills');
    clearEl(pillsWrap);
    for (var i = 0; i < personaState.personas.length; i++) {
      (function (persona) {
        var isAct = persona.id === active.id;
        var pill = document.createElement('button');
        pill.type = 'button';
        pill.className = isAct ? 'persona-pill active' : 'persona-pill';
        pill.setAttribute('role', 'tab');
        pill.setAttribute('aria-selected', isAct ? 'true' : 'false');
        pill.setAttribute('data-persona-id', persona.id);

        var nameSpan = document.createElement('span');
        nameSpan.className = 'persona-pill-name';
        nameSpan.textContent = persona.name;
        var cntSpan = document.createElement('span');
        cntSpan.className = 'persona-pill-count';
        cntSpan.textContent = '(' + PersonaStore.countFilledEntries(persona) + '/7)';

        pill.appendChild(nameSpan);
        pill.appendChild(cntSpan);
        pill.addEventListener('click', function () {
          if (persona.id === personaState.activePersonaId) return;
          var prevMap = getActivePersonaMap();
          personaState = PersonaStore.setActivePersona(personaState, persona.id);
          persistPersona();
          renderPersonaSettings();
          syncWorkspaceAfterPersonaChange(prevMap, true);
          showToast('ペルソナを「' + persona.name + '」に切り替えました');
        });
        pillsWrap.appendChild(pill);
      })(personaState.personas[i]);
    }

    var addBtn = $('btn-persona-add');
    addBtn.classList.toggle('locked-add', !addCheck.allowed);
    addBtn.title = addCheck.allowed
      ? '新しいペルソナを追加'
      : '複数ペルソナを追加（Proプラン準備中）';

    var nameInput = $('persona-active-name-input');
    nameInput.value = active.name;
    $('btn-persona-delete').hidden = personaState.personas.length <= 1;

    var listWrap = $('persona-entries-list');
    clearEl(listWrap);

    var entries = active.entries;
    for (var eIdx = 0; eIdx < entries.length; eIdx++) {
      (function (entry) {
        var spec = PersonaStore.getSlotSpecById(entry.id) || { label: '', multiline: false, maxLen: PersonaStore.MAX_VALUE_LEN, placeholder: '' };
        var row = document.createElement('div');
        row.className = spec.multiline ? 'persona-entry-row is-multiline' : 'persona-entry-row';

        var keyWrap = document.createElement('div');
        keyWrap.className = 'persona-key-wrap';
        var atPrefix = document.createElement('span');
        atPrefix.className = 'persona-at-prefix';
        atPrefix.textContent = '@';

        var keyInput = document.createElement('input');
        keyInput.type = 'text';
        keyInput.className = 'persona-key-input';
        keyInput.maxLength = PersonaStore.MAX_KEY_LEN;
        keyInput.value = entry.key.replace(/^@/, '');
        keyInput.placeholder = spec.label || '項目名';
        keyInput.title = '項目名を任意でリネームできます（空欄にすると初期: ' + (spec.key || entry.key) + ' に戻ります）';
        keyInput.setAttribute('aria-label', 'ペルソナ項目名（初期: ' + (spec.key || entry.key) + '）');
        keyWrap.appendChild(atPrefix);
        keyWrap.appendChild(keyInput);

        var inputId = 'persona-val-' + entry.id;
        var valInput = document.createElement(spec.multiline ? 'textarea' : 'input');
        valInput.id = inputId;
        if (spec.multiline) {
          valInput.rows = 3;
          valInput.className = 'textarea-input persona-textarea';
        } else {
          valInput.type = 'text';
          valInput.className = 'text-input persona-val-input';
        }
        valInput.maxLength = spec.maxLen || PersonaStore.MAX_VALUE_LEN;
        valInput.value = entry.value || '';
        valInput.placeholder = PersonaStore.getPlaceholderForKey(entry.key, entry.id);
        valInput.setAttribute('aria-label', entry.key + ' の値');

        keyInput.addEventListener('input', function () {
          var prevMap = getActivePersonaMap();
          var curActive = PersonaStore.getActivePersona(personaState);
          var res = PersonaStore.renamePersonaFieldKey(personaState, curActive.id, entry.id, keyInput.value);
          if (res.ok) {
            personaState = res.state;
            persistPersona();
            valInput.setAttribute('aria-label', res.key + ' の値');
            valInput.placeholder = PersonaStore.getPlaceholderForKey(res.key, entry.id);
            $('persona-save-status').textContent = res.restoredDefault
              ? '空欄のまま確定すると初期項目名（' + res.key + '）に戻ります'
              : '項目名を自動保存しました ✓';
            syncWorkspaceAfterPersonaChange(prevMap, false);
          }
        });

        keyInput.addEventListener('keydown', function (ev) {
          if (ev.key === 'Enter') {
            ev.preventDefault();
            keyInput.blur();
          }
        });

        keyInput.addEventListener('blur', function () {
          var prevMap = getActivePersonaMap();
          var curActive = PersonaStore.getActivePersona(personaState);
          var curEntry = curActive.entries.filter(function (item) { return item.id === entry.id; })[0];
          var res = PersonaStore.renamePersonaFieldKey(personaState, curActive.id, entry.id, keyInput.value);
          if (!res.ok) {
            showToast(res.error);
            keyInput.value = curEntry ? curEntry.key.replace(/^@/, '') : spec.label;
            return;
          }
          personaState = res.state;
          persistPersona();
          keyInput.value = res.key.replace(/^@/, '');
          valInput.setAttribute('aria-label', res.key + ' の値');
          valInput.placeholder = PersonaStore.getPlaceholderForKey(res.key, entry.id);
          if (res.restoredDefault) {
            $('persona-save-status').textContent = '初期項目名（' + res.key + '）に戻しました ✓';
            showToast('項目名を初期値（' + res.key + '）に戻しました');
          }
          syncWorkspaceAfterPersonaChange(prevMap, false);
        });

        valInput.addEventListener('input', function () {
          var prevMap = getActivePersonaMap();
          var curActive = PersonaStore.getActivePersona(personaState);
          var res = PersonaStore.updatePersonaFieldValue(personaState, curActive.id, entry.id, valInput.value);
          if (res.ok) {
            personaState = res.state;
            persistPersona();
            $('persona-save-status').textContent = '自動保存しました ✓';
            var pillNode = pillsWrap.querySelector('[data-persona-id="' + curActive.id + '"] .persona-pill-count');
            if (pillNode) {
              pillNode.textContent = '(' + PersonaStore.countFilledEntries(PersonaStore.getActivePersona(personaState)) + '/7)';
            }
            syncWorkspaceAfterPersonaChange(prevMap, false);
          }
        });

        row.appendChild(keyWrap);
        row.appendChild(valInput);
        listWrap.appendChild(row);
      })(entries[eIdx]);
    }

    $('persona-save-status').textContent = '入力内容は自動保存されます（固定7項目・項目名リネーム可）';
  }

  function openSettingsModal(scrollToPersona) {
    $('confirm-clear-history').hidden = true;
    $('confirm-reset-defaults').hidden = true;

    renderPersonaSettings();
    openModal('settings-modal');
    if (scrollToPersona === true) {
      var sec = $('settings-persona-section');
      if (sec && typeof sec.scrollIntoView === 'function') {
        setTimeout(function () {
          sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 40);
      }
    }
  }

  function renderTabModal() {
    var maxMyTabs = getMaxMyTabs();
    var addCheck = PlanEntitlements.canAddMyTab(storeState.myTabs.length, planState);
    var planCfg = PlanEntitlements.getPlanConfig(planState.planId);

    $('tab-modal-title').textContent =
      'マイタブ管理（' + storeState.myTabs.length + ' / ' + maxMyTabs + ' タブ・' + planCfg.label + '）';
    $('tab-add-form').hidden = !addCheck.allowed;
    $('tab-upgrade-callout').hidden = !addCheck.requiresUpgrade;

    var list = $('tab-manage-list');
    clearEl(list);

    for (var i = 0; i < storeState.myTabs.length; i++) {
      (function (idx, tab) {
        var li = document.createElement('li');
        li.className = 'manage-item';

        var input = document.createElement('input');
        input.type = 'text';
        input.maxLength = TemplatesStore.MAX_TAB_NAME;
        input.value = tab.name;
        input.setAttribute('aria-label', 'マイタブ名 ' + (idx + 1));

        var saveBtn = document.createElement('button');
        saveBtn.type = 'button';
        saveBtn.className = 'btn btn-soft btn-xs';
        saveBtn.textContent = '変更';
        saveBtn.addEventListener('click', function () {
          var res = TemplatesStore.renameTab(storeState.myTabs, tab.id, input.value);
          if (!res.ok) {
            showToast(res.error);
            return;
          }
          storeState.myTabs = res.tabs;
          storeState.tabs = storeState.myTabs;
          persistStore();
          showToast('マイタブ名を変更しました');
          renderTabModal();
          if (ui.page === 'select') renderSelect();
        });

        var upBtn = document.createElement('button');
        upBtn.type = 'button';
        upBtn.className = 'btn btn-ghost btn-xs';
        upBtn.textContent = '↑';
        upBtn.disabled = idx === 0;
        upBtn.addEventListener('click', function () {
          storeState.myTabs = TemplatesStore.moveTab(storeState.myTabs, tab.id, -1);
          storeState.tabs = storeState.myTabs;
          persistStore();
          renderTabModal();
          if (ui.page === 'select') renderSelect();
        });

        var downBtn = document.createElement('button');
        downBtn.type = 'button';
        downBtn.className = 'btn btn-ghost btn-xs';
        downBtn.textContent = '↓';
        downBtn.disabled = idx === storeState.myTabs.length - 1;
        downBtn.addEventListener('click', function () {
          storeState.myTabs = TemplatesStore.moveTab(storeState.myTabs, tab.id, 1);
          storeState.tabs = storeState.myTabs;
          persistStore();
          renderTabModal();
          if (ui.page === 'select') renderSelect();
        });

        var delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'btn btn-danger-ghost btn-xs';
        delBtn.textContent = '削除';
        delBtn.disabled = storeState.myTabs.length <= 1;
        delBtn.addEventListener('click', function () {
          var filledCnt = 0;
          for (var si = 0; si < tab.slots.length; si++) {
            if (tab.slots[si] && (tab.slots[si].label || tab.slots[si].text)) filledCnt += 1;
          }
          openConfirmModal({
            title: 'マイタブを削除しますか？',
            message: 'マイタブ「' + tab.name + '」' + (filledCnt > 0 ? '（登録済みの座文 ' + filledCnt + ' 件を含む）' : '') + 'を削除します。\nこの操作は元に戻せません。',
            confirmLabel: '削除する',
            danger: true,
            onConfirm: function () {
              var res = TemplatesStore.deleteTab(storeState.myTabs, tab.id);
              if (!res.ok) {
                showToast(res.error);
                return;
              }
              storeState.myTabs = res.tabs;
              storeState.tabs = storeState.myTabs;
              storeState.favorites = TemplatesStore.clearFavoritesForTab(storeState.favorites, tab.id);
              if (storeState.activeMyTabId === tab.id) {
                storeState.activeMyTabId = storeState.myTabs[0].id;
              }
              persistStore();
              showToast('マイタブを削除しました');
              renderTabModal();
              if (ui.page === 'select') renderSelect();
            }
          });
        });

        li.appendChild(input);
        li.appendChild(saveBtn);
        li.appendChild(upBtn);
        li.appendChild(downBtn);
        li.appendChild(delBtn);
        list.appendChild(li);
      })(i, storeState.myTabs[i]);
    }
  }

  function openIoModal(defaultTab) {
    var mode = defaultTab || 'export';
    $('io-tab-export').classList.toggle('active', mode === 'export');
    $('io-tab-import').classList.toggle('active', mode === 'import');
    $('io-export-pane').hidden = mode !== 'export';
    $('io-import-pane').hidden = mode !== 'import';
    $('io-export-text').value = TextIO.exportAllToText(storeState.myTabs, storeState.extModules);
    updateImportSummary();
    openModal('io-modal');
  }

  function updateImportSummary() {
    var raw = $('io-import-text').value.trim();
    if (!raw) {
      $('io-import-summary').textContent = 'テキストを貼り付けると検出件数をプレビューします。';
      return;
    }
    var parsed = TextIO.importFromText(raw);
    $('io-import-summary').textContent =
      '検出結果：タブ ' + parsed.summary.tabCount + '件 / 座文 ' + parsed.summary.slotCount + '件' +
      (parsed.summary.extCount > 0 ? ' / 拡張 ' + parsed.summary.extCount + '件' : '');
  }

  function openTimePicker(mode, fieldKey, currentVal, onApply) {
    ui.timePicker = { mode: mode, fieldKey: fieldKey, onApply: onApply };
    var body = $('time-modal-body');
    clearEl(body);

    if (mode === 'hour') {
      $('time-modal-title').textContent = '#' + fieldKey + '（1〜24時を選択）';
      var grid = document.createElement('div');
      grid.className = 'hour-grid';
      var curH = parseInt(String(currentVal || ''), 10);
      for (var h = 1; h <= 24; h++) {
        (function (hour) {
          var btn = document.createElement('button');
          btn.type = 'button';
          btn.className = hour === curH ? 'choice-pill active' : 'choice-pill';
          btn.textContent = hour + '時';
          btn.addEventListener('click', function () {
            onApply(String(hour));
            closeModal('time-modal');
          });
          grid.appendChild(btn);
        })(h);
      }
      body.appendChild(grid);
    } else {
      $('time-modal-title').textContent = '#' + fieldKey + '（時刻を選択）';
      var parts = /^(\d{1,2}):(\d{1,2})$/.exec(String(currentVal || ''));
      var now = new Date();
      var initH = parts ? Number(parts[1]) : now.getHours();
      var initM = parts ? Number(parts[2]) : now.getMinutes();

      var row = document.createElement('div');
      row.className = 'time-select-row';
      var hSel = document.createElement('select');
      hSel.className = 'time-select';
      hSel.setAttribute('aria-label', '時');
      for (var hh = 0; hh < 24; hh++) {
        var hOpt = document.createElement('option');
        hOpt.value = String(hh);
        hOpt.textContent = (hh < 10 ? '0' + hh : String(hh)) + '時';
        if (hh === initH) hOpt.selected = true;
        hSel.appendChild(hOpt);
      }

      var mSel = document.createElement('select');
      mSel.className = 'time-select';
      mSel.setAttribute('aria-label', '分');
      for (var mm = 0; mm < 60; mm++) {
        var mOpt = document.createElement('option');
        mOpt.value = String(mm);
        mOpt.textContent = (mm < 10 ? '0' + mm : String(mm)) + '分';
        if (mm === initM) mOpt.selected = true;
        mSel.appendChild(mOpt);
      }

      row.appendChild(hSel);
      row.appendChild(mSel);
      body.appendChild(row);

      var btnRow = document.createElement('div');
      btnRow.className = 'btn-group wrap';
      var nowBtn = document.createElement('button');
      nowBtn.type = 'button';
      nowBtn.className = 'btn btn-ghost btn-sm';
      nowBtn.textContent = '現在時刻にする';
      nowBtn.addEventListener('click', function () {
        var n = new Date();
        var hhStr = n.getHours() < 10 ? '0' + n.getHours() : String(n.getHours());
        var mmStr = n.getMinutes() < 10 ? '0' + n.getMinutes() : String(n.getMinutes());
        onApply(hhStr + ':' + mmStr);
        closeModal('time-modal');
      });

      var applyBtn = document.createElement('button');
      applyBtn.type = 'button';
      applyBtn.className = 'btn btn-primary btn-sm';
      applyBtn.textContent = 'この時刻を反映';
      applyBtn.addEventListener('click', function () {
        var hv = Number(hSel.value);
        var mv = Number(mSel.value);
        var val = (hv < 10 ? '0' + hv : String(hv)) + ':' + (mv < 10 ? '0' + mv : String(mv));
        onApply(val);
        closeModal('time-modal');
      });

      btnRow.appendChild(nowBtn);
      btnRow.appendChild(applyBtn);
      body.appendChild(btnRow);
    }

    openModal('time-modal');
  }

  function renderReservedCatalogModal(readOnly) {
    var isReadOnly = Boolean(readOnly);
    var list = $('reserved-catalog-list');
    clearEl(list);
    var items = TagEngine.RESERVED_TAG_CATALOG;
    var titleEl = $('reserved-modal-title');
    if (titleEl) {
      titleEl.textContent = isReadOnly
        ? '予約ジェム一覧（全' + items.length + '種・閲覧専用）'
        : '予約ジェム一覧（全' + items.length + '種・タップで本文へ挿入）';
    }
    var categories = TagEngine.RESERVED_TAG_CATEGORIES || ['自由入力', '挨拶＆選択', '日時', '計算', 'その他'];
    for (var c = 0; c < categories.length; c++) {
      var catName = categories[c];
      var groupItems = [];
      for (var k = 0; k < items.length; k++) {
        if ((items[k].category || 'その他') === catName) {
          groupItems.push(items[k]);
        }
      }
      if (groupItems.length === 0) continue;

      var head = document.createElement('div');
      head.className = 'catalog-group-head';
      var headTitle = document.createElement('span');
      headTitle.className = 'catalog-group-title';
      headTitle.textContent = catName;
      var headCount = document.createElement('span');
      headCount.className = 'catalog-group-count';
      headCount.textContent = groupItems.length + '種';
      head.appendChild(headTitle);
      head.appendChild(headCount);
      list.appendChild(head);

      for (var i = 0; i < groupItems.length; i++) {
        (function (item) {
          var card = document.createElement(isReadOnly ? 'div' : 'button');
          if (!isReadOnly) card.type = 'button';
          card.className = isReadOnly ? 'catalog-item is-readonly' : 'catalog-item';

          var tag = document.createElement('span');
          tag.className = 'catalog-tag';
          tag.textContent = item.example;
          var name = document.createElement('span');
          name.className = 'catalog-name';
          name.textContent = item.label;
          var desc = document.createElement('span');
          desc.className = 'catalog-desc';
          desc.textContent = item.desc;

          card.appendChild(tag);
          card.appendChild(name);
          card.appendChild(desc);

          if (!isReadOnly) {
            card.addEventListener('click', function () {
              var targetEl = $(ui.reservedTargetId || 'edit-text-input');
              if (targetEl) {
                insertAtCursor(targetEl, item.example + ' ');
                if (ui.reservedTargetId === 'tutorial-template-input') {
                  ui.tutorial.template = targetEl.value;
                  markTutorialCompleted(ui.tutorial.stepIdx);
                  renderTutorial();
                } else if (ui.reservedTargetId === 'edit-text-input') {
                  awardCraftGems(1);
                }
              }
              closeModal('reserved-modal');
              showToast(item.example + ' を挿入しました');
            });
          }
          list.appendChild(card);
        })(groupItems[i]);
      }
    }
  }

  function revokeSnsObjectUrl() {
    if (ui.snsImage.objectUrl && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
      try {
        URL.revokeObjectURL(ui.snsImage.objectUrl);
      } catch (_err) {}
    }
    ui.snsImage.objectUrl = '';
  }

  function setSnsZoomed(levelOrFlag) {
    var lvl = typeof levelOrFlag === 'number'
      ? Math.max(0, Math.min(2, Math.floor(levelOrFlag)))
      : (levelOrFlag ? 1 : 0);
    ui.snsImage.zoomLevel = lvl;
    ui.snsImage.zoomed = lvl > 0;
    var stageEl = $('sns-preview-stage');
    var fab = $('btn-sns-zoom-toggle');
    if (stageEl) {
      stageEl.classList.toggle('is-zoomed', lvl >= 1);
      stageEl.classList.toggle('is-zoomed-max', lvl >= 2);
      if (lvl === 0) {
        stageEl.scrollTop = 0;
        stageEl.scrollLeft = 0;
      }
    }
    if (fab) {
      fab.classList.toggle('active', lvl === 1);
      fab.classList.toggle('is-max', lvl === 2);
      fab.setAttribute('aria-pressed', lvl > 0 ? 'true' : 'false');
      fab.textContent = lvl === 0 ? '🔍 拡大表示' : (lvl === 1 ? '🔍 更に拡大' : '↩ 通常に戻す');
    }
  }

  function cycleSnsZoom() {
    var cur = typeof ui.snsImage.zoomLevel === 'number' ? ui.snsImage.zoomLevel : (ui.snsImage.zoomed ? 1 : 0);
    setSnsZoomed((cur + 1) % 3);
  }

  function cleanupSnsImageResources() {
    ui.snsImage.renderSeq += 1;
    revokeSnsObjectUrl();
    ui.snsImage.dataUrl = '';
    ui.snsImage.blob = null;
    setSnsZoomed(false);
    var img = $('sns-preview-img');
    if (img) {
      img.removeAttribute('src');
      img.hidden = true;
    }
    var dl = $('btn-sns-download');
    if (dl) dl.href = '#';
    var fab = $('btn-sns-zoom-toggle');
    if (fab) fab.hidden = true;
  }

  function applySnsPreviewImage(dataUrl, filename) {
    revokeSnsObjectUrl();
    var blob = dataUrlToPngBlob(dataUrl);
    ui.snsImage.blob = blob;
    var previewUrl = dataUrl;
    if (blob && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
      try {
        ui.snsImage.objectUrl = URL.createObjectURL(blob);
        previewUrl = ui.snsImage.objectUrl;
        ui.snsImage.dataUrl = '';
      } catch (_err) {
        ui.snsImage.dataUrl = dataUrl;
      }
    } else {
      ui.snsImage.dataUrl = dataUrl;
    }
    var img = $('sns-preview-img');
    img.hidden = false;
    img.src = previewUrl;
    var dlLink = $('btn-sns-download');
    dlLink.href = previewUrl;
    dlLink.setAttribute('download', filename);
    var fab = $('btn-sns-zoom-toggle');
    if (fab) fab.hidden = false;
  }

  function canShareImageFiles() {
    if (typeof NativeBridge !== 'undefined' && NativeBridge.isNative()) return true;
    if (typeof navigator === 'undefined' || typeof navigator.share !== 'function' || typeof navigator.canShare !== 'function' || typeof File === 'undefined') {
      return false;
    }
    try {
      var probe = new File([new Uint8Array([137, 80, 78, 71])], 'probe.png', { type: 'image/png' });
      return Boolean(navigator.canShare({ files: [probe] }));
    } catch (_e) {
      return false;
    }
  }

  function renderSnsImageModal() {
    setSnsZoomed(false);
    var isQrMode = ui.snsImage.mode === 'qr';
    $('sns-tab-text').classList.toggle('active', !isQrMode);
    $('sns-tab-text').setAttribute('aria-selected', !isQrMode ? 'true' : 'false');
    $('sns-tab-qr').classList.toggle('active', isQrMode);
    $('sns-tab-qr').setAttribute('aria-selected', isQrMode ? 'true' : 'false');

    $('sns-size-row').hidden = isQrMode;
    $('sns-qr-notice').hidden = !isQrMode;
    $('sns-qr-error').hidden = true;
    var shareMode = canShareImageFiles();
    $('btn-sns-download-label').textContent = shareMode
      ? (isQrMode ? '写真に保存 / 共有（QR）' : '写真に保存 / 共有')
      : (isQrMode ? '単体QR画像（PNG）を保存' : '座文スクショ（PNG）を保存');
    var saveHintEl = $('sns-save-hint');
    if (saveHintEl) {
      saveHintEl.textContent = shareMode
        ? '共有シートの「画像を保存」でフォトライブラリへ保存できます（長押し保存も可）'
        : 'スマホは共有シートまたは画像長押しで写真に保存できます';
    }

    var sizeWrap = $('sns-size-pills');
    clearEl(sizeWrap);
    var sizes = SnsImage.SIZE_PRESET_LIST;
    for (var s = 0; s < sizes.length; s++) {
      (function (sz) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = sz.id === ui.snsImage.sizeId ? 'choice-pill active' : 'choice-pill';
        btn.setAttribute('role', 'tab');
        btn.setAttribute('aria-selected', sz.id === ui.snsImage.sizeId ? 'true' : 'false');
        btn.textContent = sz.label;
        btn.title = sz.desc;
        btn.addEventListener('click', function () {
          ui.snsImage.sizeId = sz.id;
          renderSnsImageModal();
        });
        sizeWrap.appendChild(btn);
      })(sizes[s]);
    }

    if (!GemLedger.isThemeUnlocked(gemState, ui.snsImage.themeId)) {
      ui.snsImage.themeId = 'gem';
    }
    var pillsWrap = $('sns-theme-pills');
    clearEl(pillsWrap);
    var themes = SnsImage.THEME_LIST;
    for (var i = 0; i < themes.length; i++) {
      (function (th) {
        var unlocked = GemLedger.isThemeUnlocked(gemState, th.id);
        var req = GemLedger.getThemeRequirement(th.id);
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = (th.id === ui.snsImage.themeId ? 'choice-pill active' : 'choice-pill') + (unlocked ? '' : ' is-locked');
        btn.setAttribute('role', 'tab');
        btn.setAttribute('aria-selected', th.id === ui.snsImage.themeId ? 'true' : 'false');
        btn.textContent = unlocked ? th.label : ('🔒 ' + th.label);
        if (!unlocked && req) {
          var rem = Math.max(0, req.threshold - GemLedger.getTotal(gemState));
          btn.title = req.achievementLabel
            ? (req.achievementLabel + ' または 総ジェム ' + req.threshold.toLocaleString() + ' で解放（あと ' + rem.toLocaleString() + ' ジェム）')
            : ('総ジェム数 ' + req.threshold.toLocaleString() + ' で解放（あと ' + rem.toLocaleString() + ' ジェム）');
        }
        btn.addEventListener('click', function () {
          if (!unlocked && req) {
            var rem2 = Math.max(0, req.threshold - GemLedger.getTotal(gemState));
            var msg = req.achievementLabel
              ? ('🔒 「' + th.label + '」は「' + req.achievementLabel + '」または総ジェム ' + req.threshold.toLocaleString() + ' で解放（あと ' + rem2.toLocaleString() + ' ジェム）')
              : ('🔒 「' + th.label + '」は総ジェム数 ' + req.threshold.toLocaleString() + ' で解放されます（あと ' + rem2.toLocaleString() + ' ジェム）');
            showToast(msg);
            return;
          }
          ui.snsImage.themeId = th.id;
          renderSnsImageModal();
        });
        pillsWrap.appendChild(btn);
      })(themes[i]);
    }

    ui.snsImage.renderSeq += 1;
    var curSeq = ui.snsImage.renderSeq;

    if (!isQrMode) {
      if (!ui.snsImage.phenomenonRoll) {
        ui.snsImage.phenomenonRoll = SnsImage.createPhenomenonRoll();
      }
      var phenProb = GemLedger.getPhenomenonProbability(gemState);
      var incSecret = GemLedger.hasSecretPhenomenon(gemState);
      var certUserId = SnsImage.getOrCreateUserId(storage);
      var canvas = document.createElement('canvas');
      var res = SnsImage.renderToCanvas(canvas, ui.snsImage.text || '', {
        sizeId: ui.snsImage.sizeId,
        themeId: ui.snsImage.themeId,
        showWatermark: true,
        userId: certUserId,
        phenomenonRoll: ui.snsImage.phenomenonRoll,
        phenomenonProbability: phenProb,
        includeSecretPhenomenon: incSecret
      });
      // Release GPU backing texture immediately to prevent iOS Safari Jetsam crashes on zoom
      canvas.width = 0;
      canvas.height = 0;
      if (!res.ok) {
        showToast(res.error || 'スクリーンショットを作成できませんでした');
        return;
      }
      var stageEl = $('sns-preview-stage');
      if (stageEl) {
        stageEl.classList.toggle('is-tall-scroll', ui.snsImage.sizeId === 'auto' && res.height > 1500);
        stageEl.scrollTop = 0;
        stageEl.scrollLeft = 0;
      }
      applySnsPreviewImage(res.dataUrl, SnsImage.buildFilename(new Date()));
      $('sns-truncated-notice').hidden = !res.truncated;
      var activeThemeObj = SnsImage.getTheme(ui.snsImage.themeId);
      var isGemTheme = !!(activeThemeObj && activeThemeObj.isGemReport);
      var phenBanner = $('sns-phenomenon-banner');
      var hitList = Array.isArray(res.phenomena) ? res.phenomena : (res.phenomenon ? [res.phenomenon] : []);
      if (isGemTheme && hitList.length >= 2) {
        phenBanner.hidden = false;
        var multiText = hitList.map(function (h) {
          return h.jaName + '（' + h.targetRaw + '）';
        }).join(' ／ ');
        $('sns-phenomenon-text').textContent =
          '希少光学効果 複数同時検出（' + hitList.length + '件）！ ' + multiText;
      } else if (isGemTheme && hitList.length === 1) {
        phenBanner.hidden = false;
        $('sns-phenomenon-text').textContent =
          '希少光学効果検出！ ' + hitList[0].jaName + '（' + hitList[0].targetRaw + '）';
      } else {
        phenBanner.hidden = true;
      }
      $('sns-image-meta').textContent =
        res.width + ' × ' + res.height + ' px PNG（' + res.sizeLabel + '）' +
        (res.truncated ? ' ・ 後半 ' + res.hiddenLines + ' 行省略' : '');
      syncModalScrollLock();
      return;
    }

    // Standalone QR Image mode (async deflate-raw compression -> ISO QR V1..40 -> 1080x1080 PNG)
    $('sns-phenomenon-banner').hidden = true;
    var qrStageEl = $('sns-preview-stage');
    if (qrStageEl) {
      qrStageEl.classList.remove('is-tall-scroll');
      qrStageEl.scrollTop = 0;
    }
    $('sns-truncated-notice').hidden = true;
    $('sns-image-meta').textContent = '座文を圧縮してQR画像を生成中...';
    syncModalScrollLock();
    var rawText = ui.snsImage.text || '';

    QrShare.buildShareUrlAsync(rawText).then(function (shareRes) {
      if (curSeq !== ui.snsImage.renderSeq) return;
      if (!shareRes.ok) {
        ui.snsImage.dataUrl = '';
        $('sns-preview-img').hidden = true;
        $('sns-qr-error').hidden = false;
        $('sns-qr-error-text').textContent =
          '圧縮後のデータ量（' + shareRes.urlLength + 'バイト）がQR上限（' + shareRes.maxUrlBytes + 'バイト）を超えています。少し文字数を減らしてお試しください。';
        $('sns-image-meta').textContent = 'QR上限超過のため生成できません';
        return;
      }

      var eccLevel = shareRes.urlLength <= 700 ? 'M' : 'L';
      var qrMat = QrEncoder.encode(shareRes.url, { eccLevel: eccLevel });
      if (!qrMat.ok) {
        ui.snsImage.dataUrl = '';
        $('sns-preview-img').hidden = true;
        $('sns-qr-error').hidden = false;
        $('sns-qr-error-text').textContent = qrMat.error || 'QRコードの生成に失敗しました';
        $('sns-image-meta').textContent = 'QR生成エラー';
        return;
      }

      var qrCanvas = document.createElement('canvas');
      var qrPng = SnsImage.renderQrToCanvas(qrCanvas, qrMat, {
        themeId: ui.snsImage.themeId,
        title: ui.snsImage.title || '共有用 #座文 QR',
        charCount: rawText.length
      });
      qrCanvas.width = 0;
      qrCanvas.height = 0;
      if (!qrPng.ok) {
        showToast(qrPng.error || 'QR画像を作成できませんでした');
        return;
      }

      applySnsPreviewImage(qrPng.dataUrl, SnsImage.buildQrFilename(new Date()));
      awardAchievement('qr_used');

      var ratio = shareRes.rawBytes > 0 ? Math.round((shareRes.compressedBytes / shareRes.rawBytes) * 100) : 100;
      $('sns-image-meta').textContent =
        qrPng.width + ' × ' + qrPng.height + ' px PNG ・ QR Ver.' + qrPng.version + ' (' + qrPng.moduleSize + '×' + qrPng.moduleSize + ', 誤り訂正' + qrPng.eccLevel + ')' +
        (shareRes.mode === 'z' ? ' ・ 圧縮率 ' + ratio + '%' : '');
    });
  }

  function dataUrlToPngBlob(dataUrl) {
    var parts = String(dataUrl || '').split(',');
    if (parts.length < 2) return null;
    var binStr = atob(parts[1]);
    var len = binStr.length;
    var bytes = new Uint8Array(len);
    for (var i = 0; i < len; i++) {
      bytes[i] = binStr.charCodeAt(i);
    }
    return new Blob([bytes], { type: 'image/png' });
  }

  function openSnsImageModal(rawText, titleText, phenomenonRoll) {
    var source = String(rawText || '');
    if (!source.trim()) {
      showToast('画像化する座文がありません');
      return;
    }
    ui.snsImage.mode = 'text';
    ui.snsImage.title = String(titleText || '').trim();
    ui.snsImage.text = source;
    ui.snsImage.phenomenonRoll = phenomenonRoll || SnsImage.createPhenomenonRoll();
    renderSnsImageModal();
    openModal('sns-image-modal');
  }

  function saveTemplateToEmptySlot(title, text) {
    var res = TemplatesStore.saveCopyToMyTabs(
      storeState.myTabs,
      storeState.activeMyTabId,
      title,
      text,
      getMaxMyTabs()
    );
    if (!res.ok) {
      showToast(res.error);
      if (res.requiresUpgrade) {
        openModal('upgrade-modal');
      }
      return null;
    }
    storeState.myTabs = res.myTabs;
    storeState.tabs = storeState.myTabs;
    storeState.activeScope = 'my';
    storeState.activeMyTabId = res.tabId;
    persistStore();
    showToast('マイタブ「' + res.tabName + '」のスロット' + (res.slotIdx + 1) + 'に保存しました');
    return res;
  }

  // ==================== EVENT BINDINGS ====================
  $('nav-brand-btn').addEventListener('click', function () { navigate('top'); });
  $('nav-settings-btn').addEventListener('click', openSettingsModal);

  var navBtns = document.querySelectorAll('[data-nav]');
  for (var nb = 0; nb < navBtns.length; nb++) {
    (function (btn) {
      btn.addEventListener('click', function () {
        var target = btn.getAttribute('data-nav');
        if (target === 'tutorial') {
          loadTutorialStep(0);
        } else if (target === 'onetime') {
          ui.onetime.locked = false;
        }
        navigate(target);
      });
    })(navBtns[nb]);
  }

  // Hero 2-page slider bindings (tabs, arrows, touch swipe)
  var heroTabBtns = document.querySelectorAll('[data-hero-goto]');
  for (var ht = 0; ht < heroTabBtns.length; ht++) {
    (function (btn) {
      btn.addEventListener('click', function () {
        heroSlideIdx = parseInt(btn.getAttribute('data-hero-goto'), 10) || 0;
        renderHeroSlider();
      });
    })(heroTabBtns[ht]);
  }
  if ($('hero-slide-prev')) {
    $('hero-slide-prev').addEventListener('click', function () {
      heroSlideIdx = (heroSlideIdx - 1 + HERO_SLIDE_COUNT) % HERO_SLIDE_COUNT;
      renderHeroSlider();
    });
  }
  if ($('hero-slide-next')) {
    $('hero-slide-next').addEventListener('click', function () {
      heroSlideIdx = (heroSlideIdx + 1) % HERO_SLIDE_COUNT;
      renderHeroSlider();
    });
  }
  var heroViewport = $('hero-slider-viewport');
  if (heroViewport) {
    var heroTouchStartX = 0;
    var heroTouchStartY = 0;
    heroViewport.addEventListener('touchstart', function (e) {
      if (!e.touches || e.touches.length !== 1) return;
      heroTouchStartX = e.touches[0].clientX;
      heroTouchStartY = e.touches[0].clientY;
    }, { passive: true });
    heroViewport.addEventListener('touchend', function (e) {
      if (!e.changedTouches || e.changedTouches.length !== 1) return;
      var dx = e.changedTouches[0].clientX - heroTouchStartX;
      var dy = e.changedTouches[0].clientY - heroTouchStartY;
      if (Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy)) {
        heroSlideIdx = dx < 0
          ? (heroSlideIdx + 1) % HERO_SLIDE_COUNT
          : (heroSlideIdx - 1 + HERO_SLIDE_COUNT) % HERO_SLIDE_COUNT;
        renderHeroSlider();
      }
    }, { passive: true });
  }

  $('btn-go-select').addEventListener('click', function () { navigate('select'); });
  $('btn-go-tutorial').addEventListener('click', function () {
    loadTutorialStep(0);
    navigate('tutorial');
  });
  $('btn-go-onetime').addEventListener('click', function () {
    ui.onetime.locked = false;
    navigate('onetime');
  });
  $('btn-go-ai').addEventListener('click', function () { navigate('ai'); });
  $('btn-top-settings').addEventListener('click', openSettingsModal);

  // Settings modal bindings
  $('btn-settings-upgrade').addEventListener('click', function () {
    closeModal('settings-modal');
    openModal('upgrade-modal');
  });
  if ($('btn-copy-user-id')) {
    $('btn-copy-user-id').addEventListener('click', function () {
      var uid = (typeof SnsImage !== 'undefined' && typeof SnsImage.getOrCreateUserId === 'function')
        ? SnsImage.getOrCreateUserId(storage)
        : '';
      if (!uid) return;
      copyTextSafely(uid).then(function (ok) {
        showToast(ok ? ('ユーザーID（' + uid + '）をコピーしました') : 'IDを長押ししてコピーしてください');
      });
    });
  }
  $('btn-persona-add').addEventListener('click', function () {
    var check = PlanEntitlements.canAddPersona(personaState.personas.length, planState);
    if (!check.allowed && check.requiresUpgrade) {
      closeModal('settings-modal');
      openModal('upgrade-modal');
      return;
    }
    var prevMap = getActivePersonaMap();
    var res = PersonaStore.addPersona(personaState, '', getMaxPersonas());
    if (!res.ok) {
      showToast(res.error);
      return;
    }
    personaState = res.state;
    persistPersona();
    renderPersonaSettings();
    syncWorkspaceAfterPersonaChange(prevMap, true);
    showToast('ペルソナ「' + res.persona.name + '」を追加しました');
    $('persona-active-name-input').focus();
  });
  $('persona-active-name-input').addEventListener('input', function () {
    var active = PersonaStore.getActivePersona(personaState);
    var rawName = $('persona-active-name-input').value.trim();
    if (!rawName) return;
    var res = PersonaStore.renamePersona(personaState, active.id, rawName);
    if (res.ok) {
      personaState = res.state;
      persistPersona();
      var pillName = $('persona-switcher-pills').querySelector('[data-persona-id="' + active.id + '"] .persona-pill-name');
      if (pillName) pillName.textContent = rawName;
      $('persona-save-status').textContent = '自動保存しました ✓';
      if (ui.page === 'compose' && ui.compose.editMode) {
        renderEditPalettes();
      } else if (ui.page === 'compose') {
        renderPersonaActiveBar('compose-persona-bar', 'compose-persona-select', 'compose-persona-single', !$('compose-persona-bar').hidden);
      } else if (ui.page === 'onetime' && ui.onetime.locked) {
        renderPersonaActiveBar('onetime-persona-bar', 'onetime-persona-select', 'onetime-persona-single', !$('onetime-persona-bar').hidden);
      }
    }
  });
  $('btn-persona-delete').addEventListener('click', function () {
    var active = PersonaStore.getActivePersona(personaState);
    if (!active) return;
    openConfirmModal({
      title: 'ペルソナを削除しますか？',
      message: 'ペルソナ「' + (active.name || '名称未設定') + '」の登録情報をすべて削除します。\nこの操作は元に戻せません。',
      confirmLabel: '削除する',
      danger: true,
      onConfirm: function () {
        var prevMap = getActivePersonaMap();
        var res = PersonaStore.deletePersona(personaState, active.id);
        if (!res.ok) {
          showToast(res.error);
          return;
        }
        personaState = res.state;
        persistPersona();
        renderPersonaSettings();
        syncWorkspaceAfterPersonaChange(prevMap, true);
        showToast('ペルソナを削除しました');
      }
    });
  });
  $('btn-compose-open-persona').addEventListener('click', function () { openSettingsModal(true); });
  $('btn-edit-open-persona').addEventListener('click', function () { openSettingsModal(true); });
  $('compose-persona-select').addEventListener('change', function () {
    var prevMap = getActivePersonaMap();
    personaState = PersonaStore.setActivePersona(personaState, $('compose-persona-select').value);
    persistPersona();
    syncWorkspaceAfterPersonaChange(prevMap, true);
    showToast('ペルソナを「' + PersonaStore.getActivePersona(personaState).name + '」に切り替えました');
  });
  $('btn-tab-open-upgrade').addEventListener('click', function () {
    closeModal('tab-modal');
    openModal('upgrade-modal');
  });
  $('btn-settings-io').addEventListener('click', function () {
    closeModal('settings-modal');
    openIoModal('export');
  });
  $('btn-settings-tabs').addEventListener('click', function () {
    closeModal('settings-modal');
    renderTabModal();
    openModal('tab-modal');
  });
  if ($('btn-settings-reserved')) {
    $('btn-settings-reserved').addEventListener('click', function () {
      ui.reservedTargetId = '';
      renderReservedCatalogModal(true);
      openModal('reserved-modal');
    });
  }
  $('btn-settings-clear-history').addEventListener('click', function () {
    $('confirm-reset-defaults').hidden = true;
    $('confirm-clear-history').hidden = true;
    openConfirmModal({
      title: '入力履歴チップをクリアしますか？',
      message: '保存されているすべての入力履歴チップを消去します。\n（登録済みの座文やペルソナは保持されます）',
      confirmLabel: '履歴をクリア',
      danger: true,
      onConfirm: function () {
        storeState = TemplatesStore.clearVarHistory(storage, storeState);
        closeModal('settings-modal');
        showToast('入力履歴チップをすべてクリアしました');
        if (ui.page === 'compose') renderCompose();
      }
    });
  });
  $('btn-cancel-clear-history').addEventListener('click', function () {
    $('confirm-clear-history').hidden = true;
  });
  $('btn-exec-clear-history').addEventListener('click', function () {
    storeState = TemplatesStore.clearVarHistory(storage, storeState);
    $('confirm-clear-history').hidden = true;
    closeModal('settings-modal');
    showToast('入力履歴チップをすべてクリアしました');
    if (ui.page === 'compose') renderCompose();
  });
  if ($('btn-settings-clear-favorites')) {
    $('btn-settings-clear-favorites').addEventListener('click', function () {
      $('confirm-clear-history').hidden = true;
      $('confirm-reset-defaults').hidden = true;
      var totalFavs = TemplatesStore.countTotalFavorites(storeState.favorites, storeState.qrFavorites);
      if (totalFavs === 0) {
        showToast('⭐タブに登録されている座文はありません');
        return;
      }
      var qrCount = Array.isArray(storeState.qrFavorites) ? storeState.qrFavorites.length : 0;
      var detail = qrCount > 0
        ? '⭐タブに登録されている全 ' + totalFavs + ' 件を解除します。\n※QRから取り込んだ⭐座文（' + qrCount + '件）は完全に削除されます。\n（定型タブ・マイタブの元の座文はそのまま残ります）'
        : '⭐タブに登録されている全 ' + totalFavs + ' 件を解除します。\n（定型タブ・マイタブの元の座文はそのまま残ります）';
      openConfirmModal({
        title: 'お気に入りをすべて解除しますか？',
        message: detail,
        confirmLabel: 'すべて解除する',
        danger: true,
        onConfirm: function () {
          storeState = TemplatesStore.clearAllFavorites(storage, storeState);
          persistStore();
          closeModal('settings-modal');
          showToast('お気に入りをすべて解除しました');
          if (ui.page === 'compose' && ui.compose && ui.compose.scope === 'qr') {
            navigate('select');
          } else if (ui.page === 'compose') {
            renderCompose();
          } else if (ui.page === 'select') {
            renderSelect();
          }
        }
      });
    });
  }
  $('btn-settings-reset-defaults').addEventListener('click', function () {
    $('confirm-clear-history').hidden = true;
    $('confirm-reset-defaults').hidden = true;
    openConfirmModal({
      title: 'マイタブをすべて初期化しますか？',
      message: 'すべてのマイタブと登録済み座文を削除し、空の「マイタブ1」へ戻します（定型タブは保持されます）。\n必要であれば先に「入出力」でバックアップしてください。',
      confirmLabel: 'マイタブを初期化する',
      danger: true,
      onConfirm: function () {
        storeState = TemplatesStore.resetMyTabs(storage, storeState);
        ui.searchQuery = '';
        $('select-search-input').value = '';
        closeModal('settings-modal');
        showToast('マイタブを空の初期状態に戻しました（定型タブはそのまま保持）');
        navigate('select');
      }
    });
  });
  $('btn-cancel-reset-defaults').addEventListener('click', function () {
    $('confirm-reset-defaults').hidden = true;
  });
  $('btn-exec-reset-defaults').addEventListener('click', function () {
    storeState = TemplatesStore.resetMyTabs(storage, storeState);
    ui.searchQuery = '';
    $('select-search-input').value = '';
    $('confirm-reset-defaults').hidden = true;
    closeModal('settings-modal');
    showToast('マイタブを空の初期状態に戻しました（定型タブはそのまま保持）');
    navigate('select');
  });

  // Select screen scope switcher & search bindings
  $('btn-scope-preset').addEventListener('click', function () {
    storeState.activeScope = 'preset';
    ui.reorderMode = false;
    ui.swapSourceIdx = null;
    persistStore();
    renderSelect();
  });
  $('btn-scope-my').addEventListener('click', function () {
    storeState.activeScope = 'my';
    ui.swapSourceIdx = null;
    persistStore();
    renderSelect();
  });
  if ($('btn-scope-fav')) {
    $('btn-scope-fav').addEventListener('click', function () {
      storeState.activeScope = 'fav';
      ui.reorderMode = false;
      ui.deleteMode = false;
      ui.swapSourceIdx = null;
      ui.pendingDeleteSlotIdx = null;
      persistStore();
      renderSelect();
    });
  }
  if ($('btn-top-favorites')) {
    $('btn-top-favorites').addEventListener('click', function () {
      storeState.activeScope = 'fav';
      ui.searchQuery = '';
      if ($('select-search-input')) $('select-search-input').value = '';
      ui.reorderMode = false;
      ui.deleteMode = false;
      ui.swapSourceIdx = null;
      ui.pendingDeleteSlotIdx = null;
      persistStore();
      navigate('select');
    });
  }
  $('select-search-input').addEventListener('input', function () {
    ui.searchQuery = $('select-search-input').value;
    renderSelect();
  });
  $('btn-clear-search').addEventListener('click', function () {
    ui.searchQuery = '';
    $('select-search-input').value = '';
    renderSelect();
    $('select-search-input').focus();
  });
  $('btn-select-tabs').addEventListener('click', function () {
    renderTabModal();
    openModal('tab-modal');
  });
  $('btn-quick-add-tab').addEventListener('click', function () {
    var check = PlanEntitlements.canAddMyTab(storeState.myTabs.length, planState);
    if (!check.allowed && check.requiresUpgrade) {
      openModal('upgrade-modal');
      return;
    }
    renderTabModal();
    openModal('tab-modal');
    $('tab-new-name').focus();
  });
  function deleteMySlot(tabId, slotIdx) {
    storeState.myTabs = TemplatesStore.updateSlot(storeState.myTabs, tabId, slotIdx, '', '');
    storeState.tabs = storeState.myTabs;
    storeState.favorites = TemplatesStore.clearFavoriteForSlot(storeState.favorites, tabId, slotIdx);
    storeState.activeScope = 'my';
    storeState.activeMyTabId = tabId;
    var deletedKey = 'my:' + tabId + ':' + slotIdx;
    if (ui.lastComposeSelection.slotKey === deletedKey) {
      ui.lastComposeSelection = { slotKey: '', phenomenonRoll: null, earnedFieldKeys: Object.create(null), sessionFillGems: 0 };
    }
    persistStore();
    showToast('マイタブの座文を削除しました');
  }

  $('btn-select-reorder').addEventListener('click', function () {
    ui.reorderMode = !ui.reorderMode;
    if (ui.reorderMode) {
      ui.deleteMode = false;
      ui.pendingDeleteSlotIdx = null;
    }
    ui.swapSourceIdx = null;
    renderSelect();
  });
  $('btn-select-delete').addEventListener('click', function () {
    ui.deleteMode = !ui.deleteMode;
    if (ui.deleteMode) {
      ui.reorderMode = false;
      ui.swapSourceIdx = null;
    }
    ui.pendingDeleteSlotIdx = null;
    renderSelect();
  });
  $('btn-exit-delete-mode').addEventListener('click', function () {
    ui.deleteMode = false;
    ui.pendingDeleteSlotIdx = null;
    renderSelect();
  });
  $('btn-cancel-select-delete').addEventListener('click', function () {
    ui.pendingDeleteSlotIdx = null;
    renderSelect();
  });
  $('btn-exec-select-delete').addEventListener('click', function () {
    if (ui.pendingDeleteSlotIdx === null) return;
    var tab = getActiveTab();
    if (!tab || storeState.activeScope !== 'my') return;
    deleteMySlot(tab.id, ui.pendingDeleteSlotIdx);
    ui.pendingDeleteSlotIdx = null;
    var remainingFilled = getTabByScopeAndId('my', tab.id).slots.some(function (sl) { return Boolean(sl.label || sl.text); });
    if (!remainingFilled) ui.deleteMode = false;
    renderSelect();
  });
  $('tab-scroll-left').addEventListener('click', function () {
    $('tabbar').scrollBy({ left: -140, behavior: 'smooth' });
  });
  $('tab-scroll-right').addEventListener('click', function () {
    $('tabbar').scrollBy({ left: 140, behavior: 'smooth' });
  });

  // Compose screen bindings
  $('btn-compose-back').addEventListener('click', function () {
    if (ui.compose && ui.compose.scope === 'contact') {
      navigate(ui.compose.contactReturnPage || 'settings');
      return;
    }
    if (ui.compose && ui.compose.scope === 'onetime') {
      var info = getCurrentSlot();
      var vals = ui.compose.values || {};
      var defaults = TagEngine.getDefaultValues(info.slot.text, null, getActivePersonaMap());
      var hasInput = false;
      var keys = Object.keys(vals);
      for (var i = 0; i < keys.length; i++) {
        if (String(vals[keys[i]] || '') !== String(defaults[keys[i]] || '')) {
          hasInput = true;
          break;
        }
      }
      if (hasInput) {
        openConfirmModal({
          title: 'QR読み取り画面へ戻りますか？',
          message: '現在入力している穴埋め内容はクリアされます。QR読み取り画面へ戻りますか？',
          confirmLabel: '戻る',
          danger: true,
          onConfirm: function () {
            ui.onetime.locked = false;
            navigate('onetime');
          }
        });
        return;
      }
      ui.onetime.locked = false;
      navigate('onetime');
      return;
    }
    navigate('select');
  });
  if ($('btn-settings-contact')) {
    $('btn-settings-contact').addEventListener('click', function () {
      openContactCompose('settings');
    });
  }
  if ($('btn-top-contact')) {
    $('btn-top-contact').addEventListener('click', function () {
      openContactCompose('top');
    });
  }
  if ($('btn-contact-mailto')) {
    $('btn-contact-mailto').addEventListener('click', function () {
      var url = ContactZabun.buildMailtoUrl(lastContactDraft.subject, lastContactDraft.body);
      window.location.href = url;
    });
  }
  if ($('btn-contact-github')) {
    $('btn-contact-github').addEventListener('click', function () {
      var url = ContactZabun.buildGitHubIssueUrl(lastContactDraft.subject, lastContactDraft.body);
      window.open(url, '_blank', 'noopener,noreferrer');
    });
  }
  $('btn-toggle-memo').addEventListener('click', function () {
    var box = $('temp-memo-box');
    box.hidden = !box.hidden;
    $('btn-toggle-memo').setAttribute('aria-pressed', box.hidden ? 'false' : 'true');
    scheduleDrumRelayout(true);
  });
  $('btn-copy-raw').addEventListener('click', function () {
    var info = getCurrentSlot();
    copyTextSafely(info.slot.text).then(function (ok) {
      showToast(ok ? '座文をコピーしました' : 'コピーできませんでした（編集画面から選択できます）');
    });
  });
  $('btn-enter-edit').addEventListener('click', function () {
    ui.compose.reviewMode = false;
    ui.compose.editMode = true;
    renderCompose();
  });
  $('btn-reset-values').addEventListener('click', function () {
    openConfirmModal({
      title: '入力をリセットしますか？',
      message: '現在入力している穴埋め内容と微調整をすべて初期状態に戻します。',
      confirmLabel: 'リセットする',
      danger: true,
      onConfirm: function () {
        cancelComposeAutoAdvance();
        var info = getCurrentSlot();
        ui.compose.values = TagEngine.getDefaultValues(info.slot.text, null, getActivePersonaMap());
        ui.compose.directEdit = false;
        ui.compose.reviewMode = false;
        ui.compose.focusIdx = 0;
        ui.compose.fullView = false;
        renderCompose();
        showToast('入力をリセットしました');
      }
    });
  });
  if ($('btn-compose-prev-step')) {
    $('btn-compose-prev-step').addEventListener('click', function () {
      setComposeFocusStep((ui.compose.focusIdx || 0) - 1, true, false);
    });
  }
  if ($('btn-compose-next-step')) {
    $('btn-compose-next-step').addEventListener('click', function () {
      setComposeFocusStep((ui.compose.focusIdx || 0) + 1, true, false);
    });
  }
  if ($('btn-compose-next-unfilled')) {
    $('btn-compose-next-unfilled').addEventListener('click', function () {
      jumpToComposeUnfilled(1);
    });
  }
  if ($('compose-review-status')) {
    $('compose-review-status').addEventListener('click', function () {
      if (ui.compose.reviewMode && !ui.compose.directEdit) {
        jumpToComposeUnfilled(1);
      }
    });
  }
  if ($('btn-compose-advance')) {
    $('btn-compose-advance').addEventListener('click', function () {
      var fields = ui.compose.extractedFields || [];
      if (ComposeDrum.shouldEnterReviewAfterStep(ui.compose.focusIdx, fields.length)) {
        enterComposeReviewMode();
      } else {
        setComposeFocusStep((ui.compose.focusIdx || 0) + 1, true, true);
      }
    });
  }
  if ($('btn-review-copy')) {
    $('btn-review-copy').addEventListener('click', executeComposeCopy);
  }
  if ($('btn-review-direct-edit')) {
    $('btn-review-direct-edit').addEventListener('click', function () {
      ui.compose.directEdit = !ui.compose.directEdit;
      renderCompose();
      if (ui.compose.directEdit && $('compose-review-direct-input')) {
        $('compose-review-direct-input').focus();
      }
    });
  }
  if ($('compose-review-direct-input')) {
    $('compose-review-direct-input').addEventListener('input', function () {
      var val = $('compose-review-direct-input').value;
      ui.compose.directText = val;
      if ($('compose-direct-input')) $('compose-direct-input').value = val;
      if ($('compose-review-chars')) $('compose-review-chars').textContent = String(val.length) + '文字';
    });
  }
  if ($('btn-review-back-fill')) {
    $('btn-review-back-fill').addEventListener('click', function () {
      exitComposeReviewMode();
    });
  }
  if ($('btn-review-raw-screenshot')) {
    $('btn-review-raw-screenshot').addEventListener('click', function () {
      var info = getCurrentSlot();
      if (!ui.compose.phenomenonRoll) {
        ui.compose.phenomenonRoll = SnsImage.createPhenomenonRoll();
      }
      openSnsImageModal(info.slot.text, info.slot.label || '共有用 #座文 QR', ui.compose.phenomenonRoll);
    });
  }
  if ($('btn-toggle-drum-sound')) {
    $('btn-toggle-drum-sound').addEventListener('click', function () {
      var next = !drumSound.isEnabled();
      drumSound.setEnabled(next);
      DrumSound.saveEnabled(storage, next);
      renderDrumSoundButton();
      if (next) {
        drumSound.unlock();
        drumSound.playTick(true);
      }
      showToast(next ? 'ダイヤル音をONにしました' : 'ダイヤル音を消音にしました');
    });
  }
  if ($('btn-compose-view-mode')) {
    $('btn-compose-view-mode').addEventListener('click', function () {
      var curMode = ComposeDrum.getComposeViewMode(ui.compose);
      var nextMode = ComposeDrum.getNextComposeViewMode(curMode);
      var targetLineIdx = Math.max(0, Math.round(drumPhysics.current || 0));

      if (nextMode === 'full') {
        ui.compose.fullView = true;
        ui.compose.directEdit = false;
        renderCompose();
        showToast(ComposeDrum.getComposeViewModeMeta('full').toast);
        return;
      }

      if (nextMode === 'direct') {
        ui.compose.fullView = false;
        ui.compose.directEdit = true;
        renderCompose();
        var ta = $('compose-direct-input');
        if (ta) {
          var offset = ComposeDrum.getLineStartCharOffset(ta.value, targetLineIdx);
          try {
            ta.focus({ preventScroll: true });
          } catch (_) {
            ta.focus();
          }
          if (typeof ta.setSelectionRange === 'function') {
            ta.setSelectionRange(offset, offset);
          }
          var scrollCaretIntoView = function () {
            var lh = 24;
            if (typeof window.getComputedStyle === 'function') {
              var parsed = parseFloat(window.getComputedStyle(ta).lineHeight);
              if (Number.isFinite(parsed) && parsed > 0) lh = parsed;
            }
            ta.scrollTop = Math.max(0, Math.round((targetLineIdx - 1) * lh));
          };
          scrollCaretIntoView();
          if (typeof requestAnimationFrame === 'function') {
            requestAnimationFrame(scrollCaretIntoView);
          }
        }
        showToast(ComposeDrum.getComposeViewModeMeta('direct').toast);
        return;
      }

      ui.compose.fullView = false;
      ui.compose.directEdit = false;
      resetMobileViewportZoom(false);
      renderCompose();
      showToast(ComposeDrum.getComposeViewModeMeta('live').toast);
    });
  }

  // Continuous weak-snap line-based scroll / drag control on the drum-roll viewport (60fps spring-damper)
  var composeDrumVp = $('compose-drum-viewport');
  if (composeDrumVp) {
    function settleDrumToNearestLine(extraBoost) {
      var lines = (ui.compose && ui.compose.lastDrumLines) || [];
      if (lines.length === 0) return;
      var maxLine = lines.length - 1;
      var raw = drumPhysics.target + (Number(extraBoost) || 0);
      var clamped = Math.max(0, Math.min(maxLine, raw));
      // Gentle weak settle onto the nearest line (including calc-only & plain text lines)
      drumPhysics.springOmega = 6.2;
      drumPhysics.target = Math.round(clamped);
      ensureDrumAnimationLoop();
    }

    composeDrumVp.addEventListener('wheel', function (e) {
      if (!isDrumInteractiveActive()) return;
      if (e.ctrlKey) return;
      if (e.cancelable !== false) e.preventDefault();
      cancelComposeAutoAdvance();

      var lines = (ui.compose && ui.compose.lastDrumLines) || [];
      var maxLine = Math.max(0, lines.length - 1);
      var dy = e.deltaMode === 1 ? e.deltaY * 26 : e.deltaY;
      // Smooth weighty line scroll (~82px per visual line) with gentle weak settle after pause
      drumSound.unlock();
      drumPhysics.soundArmed = true;
      drumPhysics.allowFocusSync = true;
      drumPhysics.springOmega = 7.4;
      drumPhysics.target = ComposeDrum.clampProgressWithRubber(drumPhysics.target + (dy / 82), maxLine);
      ensureDrumAnimationLoop();

      if (drumPhysics.wheelSnapTimer) {
        clearTimeout(drumPhysics.wheelSnapTimer);
      }
      drumPhysics.wheelSnapTimer = setTimeout(function () {
        drumPhysics.wheelSnapTimer = null;
        if (isDrumInteractiveActive() && !drumPhysics.dragging) {
          settleDrumToNearestLine(0);
        }
      }, 220);
    }, { passive: false });

    function startDrumDrag(clientX, clientY, isMouse) {
      if (!isDrumInteractiveActive()) return;
      drumSound.unlock();
      drumPhysics.soundArmed = true;
      cancelComposeAutoAdvance();
      if (drumPhysics.wheelSnapTimer) {
        clearTimeout(drumPhysics.wheelSnapTimer);
        drumPhysics.wheelSnapTimer = null;
      }
      drumPhysics.dragging = true;
      drumPhysics.isMouse = Boolean(isMouse);
      drumPhysics.startX = clientX;
      drumPhysics.startY = clientY;
      drumPhysics.lastY = clientY;
      drumPhysics.lastMoveTs = Date.now();
      drumPhysics.dragVelPx = 0;
      drumPhysics.startProgress = drumPhysics.current;
      drumPhysics.moved = false;
      composeDrumVp.classList.add('is-dragging');
    }

    function moveDrumDrag(clientX, clientY, ev) {
      if (!drumPhysics.dragging || !isDrumInteractiveActive()) return;
      var dx = clientX - drumPhysics.startX;
      var dyFromStart = clientY - drumPhysics.startY;
      if (!drumPhysics.moved) {
        if (Math.abs(dyFromStart) < 5 && Math.abs(dx) < 5) return;
        if (Math.abs(dx) > Math.abs(dyFromStart) * 1.25) {
          drumPhysics.dragging = false;
          composeDrumVp.classList.remove('is-dragging');
          return;
        }
        drumPhysics.moved = true;
      }
      if (ev && ev.cancelable !== false) ev.preventDefault();

      var now = Date.now();
      var dtMs = Math.max(8, now - drumPhysics.lastMoveTs);
      drumPhysics.dragVelPx = ((clientY - drumPhysics.lastY) / dtMs) * 16;
      drumPhysics.lastY = clientY;
      drumPhysics.lastMoveTs = now;

      var lines = (ui.compose && ui.compose.lastDrumLines) || [];
      var maxLine = Math.max(0, lines.length - 1);
      // Heavy fluid line drag (~58px vertical travel per line)
      drumPhysics.allowFocusSync = true;
      drumPhysics.springOmega = 8.5;
      var rawLine = drumPhysics.startProgress - (dyFromStart / 58);
      drumPhysics.target = ComposeDrum.clampProgressWithRubber(rawLine, maxLine);
      ensureDrumAnimationLoop();
    }

    function endDrumDrag() {
      if (!drumPhysics.dragging) return;
      var wasMoved = drumPhysics.moved;
      var vel = drumPhysics.dragVelPx;
      drumPhysics.dragging = false;
      drumPhysics.isMouse = false;
      composeDrumVp.classList.remove('is-dragging');

      if (wasMoved) {
        drumPhysics.suppressClickUntil = Date.now() + 260;
        var flickBoost = Math.max(-1.0, Math.min(1.0, -vel / 28));
        settleDrumToNearestLine(flickBoost);
      }
    }

    composeDrumVp.addEventListener('touchstart', function (e) {
      if (!e.touches || e.touches.length !== 1) return;
      startDrumDrag(e.touches[0].clientX, e.touches[0].clientY, false);
    }, { passive: true });

    composeDrumVp.addEventListener('touchmove', function (e) {
      if (!drumPhysics.dragging || drumPhysics.isMouse) return;
      if (!e.touches || e.touches.length !== 1) {
        endDrumDrag();
        return;
      }
      moveDrumDrag(e.touches[0].clientX, e.touches[0].clientY, e);
    }, { passive: false });

    composeDrumVp.addEventListener('touchend', function () {
      if (!drumPhysics.dragging || drumPhysics.isMouse) return;
      endDrumDrag();
    }, { passive: true });

    composeDrumVp.addEventListener('touchcancel', function () {
      if (!drumPhysics.dragging || drumPhysics.isMouse) return;
      endDrumDrag();
    }, { passive: true });

    composeDrumVp.addEventListener('mousedown', function (e) {
      if (e.button !== 0) return;
      startDrumDrag(e.clientX, e.clientY, true);
    });

    window.addEventListener('mousemove', function (e) {
      if (!drumPhysics.dragging || !drumPhysics.isMouse) return;
      moveDrumDrag(e.clientX, e.clientY, e);
    });

    window.addEventListener('mouseup', function () {
      if (!drumPhysics.dragging || !drumPhysics.isMouse) return;
      endDrumDrag();
    });

    if (typeof ResizeObserver === 'function') {
      var drumRo = new ResizeObserver(function () {
        if (composeDrumVp.clientHeight > 0 && drumPhysics.measuredViewportH !== composeDrumVp.clientHeight) {
          scheduleDrumRelayout(true);
        }
      });
      drumRo.observe(composeDrumVp);
    }
  }

  $('btn-compose-raw-screenshot').addEventListener('click', function () {
    var info = getCurrentSlot();
    if (!ui.compose.phenomenonRoll) {
      ui.compose.phenomenonRoll = SnsImage.createPhenomenonRoll();
    }
    openSnsImageModal(info.slot.text, info.slot.label || '共有用 #座文 QR', ui.compose.phenomenonRoll);
  });
  $('compose-direct-input').addEventListener('input', function () {
    ui.compose.directText = $('compose-direct-input').value;
  });
  $('btn-execute-copy').addEventListener('click', executeComposeCopy);
  $('btn-mobile-execute-copy').addEventListener('click', executeComposeCopy);

  // Edit panel bindings (✏️ 文字入力 mode stays pure text editing; gem selection runs exclusively in 💎 ジェム選択 mode)
  $('edit-label-input').addEventListener('input', updateEditCounters);
  var editTextEl = $('edit-text-input');
  editTextEl.addEventListener('input', function () {
    updateEditCounters();
    renderEditPalettes();
    syncEditPillBackdrop();
  });
  editTextEl.addEventListener('scroll', function () {
    var bd = $('edit-pill-backdrop');
    if (bd) bd.scrollTop = editTextEl.scrollTop;
  });

  var craftPopEl = $('edit-tag-popover');
  if (craftPopEl) {
    craftPopEl.addEventListener('pointerdown', function (e) { e.preventDefault(); });
    craftPopEl.addEventListener('mousedown', function (e) { e.preventDefault(); });
  }
  function bindCraftPopBtn(btnId, prefix) {
    var btn = $(btnId);
    if (!btn) return;
    btn.addEventListener('pointerdown', function (e) { e.preventDefault(); });
    btn.addEventListener('mousedown', function (e) { e.preventDefault(); });
    btn.addEventListener('touchend', function (e) {
      e.preventDefault();
      runZabunCraftChain(prefix);
    }, { passive: false });
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      runZabunCraftChain(prefix);
    });
  }
  bindCraftPopBtn('btn-craft-hash', '#');
  bindCraftPopBtn('btn-craft-at', '@');

  function bindCraftNudgeBtn(btnId, ds, de) {
    var btn = $(btnId);
    if (!btn) return;
    btn.addEventListener('pointerdown', function (e) { e.preventDefault(); });
    btn.addEventListener('mousedown', function (e) { e.preventDefault(); });
    btn.addEventListener('touchend', function (e) {
      e.preventDefault();
      nudgeCraftSelection(ds, de);
    }, { passive: false });
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      nudgeCraftSelection(ds, de);
    });
  }
  bindCraftNudgeBtn('btn-craft-start-prev', -1, 0);
  bindCraftNudgeBtn('btn-craft-start-next', 1, 0);
  bindCraftNudgeBtn('btn-craft-end-prev', 0, -1);
  bindCraftNudgeBtn('btn-craft-end-next', 0, 1);

  if ($('btn-craft-mode-input')) {
    $('btn-craft-mode-input').addEventListener('click', function () {
      setCraftEditorMode('input');
    });
  }
  if ($('btn-craft-mode-gem')) {
    $('btn-craft-mode-gem').addEventListener('click', function () {
      setCraftEditorMode('gem');
    });
  }

  var gemLayerEl = $('edit-gem-select-layer');
  if (gemLayerEl) {
    function getGemCharIdxAtPoint(clientX, clientY) {
      var el = document.elementFromPoint(clientX, clientY);
      if (el && el.classList && el.classList.contains('craft-ch')) {
        var idx = parseInt(el.getAttribute('data-idx'), 10);
        return isNaN(idx) ? -1 : idx;
      }
      return -1;
    }

    gemLayerEl.addEventListener('scroll', function () {
      if (!craftState.gemDragActive) hideCraftPopover();
    });

    gemLayerEl.addEventListener('pointerdown', function (e) {
      if (!isGemSelectMode() || craftState.animRunning) return;
      var chEl = e.target && e.target.closest ? e.target.closest('.craft-ch') : null;
      if (!chEl) {
        if (!(e.target && e.target.closest && e.target.closest('.craft-sel-gem'))) {
          hideCraftPopover();
        }
        return;
      }
      var idx = parseInt(chEl.getAttribute('data-idx'), 10);
      if (isNaN(idx)) return;

      hideCraftPopover();
      craftState.downX = e.clientX;
      craftState.downY = e.clientY;
      craftState.gemDragAnchor = idx;
      craftState.gemDragCurrent = idx;
      craftState.gemLongPressMoved = false;

      if (e.pointerType === 'mouse') {
        e.preventDefault();
        craftState.gemDragActive = true;
        highlightGemSelectRange(idx, idx + 1);
        if (craftState.gemLongPressTimer) clearTimeout(craftState.gemLongPressTimer);
        craftState.gemLongPressTimer = setTimeout(function () {
          craftState.gemLongPressTimer = null;
          if (!craftState.gemDragActive) return;
          craftState.loupeActive = true;
          var s0 = Math.min(craftState.gemDragAnchor, craftState.gemDragCurrent);
          var e0 = Math.max(craftState.gemDragAnchor, craftState.gemDragCurrent) + 1;
          updateCraftLoupe(s0, e0);
        }, 280);
      } else {
        // Touch/Pen: short tap -> word auto-select; 240ms hold + slide -> Loupe precision drag; immediate swipe -> scroll
        craftState.gemDragActive = false;
        if (craftState.gemLongPressTimer) clearTimeout(craftState.gemLongPressTimer);
        craftState.gemLongPressTimer = setTimeout(function () {
          craftState.gemLongPressTimer = null;
          if (craftState.gemLongPressMoved || craftState.gemDragAnchor < 0) return;
          craftState.gemDragActive = true;
          craftState.loupeActive = true;
          gemLayerEl.classList.add('is-selecting');
          highlightGemSelectRange(craftState.gemDragAnchor, craftState.gemDragAnchor + 1);
          updateCraftLoupe(craftState.gemDragAnchor, craftState.gemDragAnchor + 1);
        }, 240);
      }
    });

    gemLayerEl.addEventListener('pointermove', function (e) {
      if (!isGemSelectMode() || craftState.gemDragAnchor < 0) return;
      if (craftState.gemDragActive) {
        var hitIdx = getGemCharIdxAtPoint(e.clientX, e.clientY);
        if (hitIdx >= 0 && hitIdx !== craftState.gemDragCurrent) {
          craftState.gemDragCurrent = hitIdx;
          var s = Math.min(craftState.gemDragAnchor, craftState.gemDragCurrent);
          var en = Math.max(craftState.gemDragAnchor, craftState.gemDragCurrent) + 1;
          highlightGemSelectRange(s, en);
          if (craftState.loupeActive) updateCraftLoupe(s, en);
        }
        return;
      }
      var dist = Math.hypot(e.clientX - craftState.downX, e.clientY - craftState.downY);
      if (dist > 12) {
        craftState.gemLongPressMoved = true;
        if (craftState.gemLongPressTimer) {
          clearTimeout(craftState.gemLongPressTimer);
          craftState.gemLongPressTimer = null;
        }
      }
    });

    gemLayerEl.addEventListener('touchmove', function (e) {
      if (isGemSelectMode() && craftState.gemDragActive) {
        e.preventDefault();
      }
    }, { passive: false });

    function finishGemLayerPointerUp() {
      if (!isGemSelectMode() || craftState.gemDragAnchor < 0) return;
      var anchor = craftState.gemDragAnchor;
      var current = craftState.gemDragCurrent;
      var wasDrag = craftState.gemDragActive;
      var movedScroll = craftState.gemLongPressMoved;

      if (craftState.gemLongPressTimer) {
        clearTimeout(craftState.gemLongPressTimer);
        craftState.gemLongPressTimer = null;
      }
      craftState.gemDragActive = false;
      craftState.gemDragAnchor = -1;
      craftState.gemDragCurrent = -1;
      gemLayerEl.classList.remove('is-selecting');
      hideCraftLoupe();

      if (wasDrag && current !== anchor) {
        var s = Math.min(anchor, current);
        var en = Math.max(anchor, current) + 1;
        updateCraftPopover(s, en);
      } else if (!movedScroll && typeof ZabunCraft !== 'undefined') {
        var wb = ZabunCraft.findWordBoundsAt(editTextEl.value, anchor);
        if (wb.ok) {
          updateCraftPopover(wb.start, wb.end);
        } else {
          hideCraftPopover();
        }
      }
    }
    window.addEventListener('pointerup', finishGemLayerPointerUp);
    gemLayerEl.addEventListener('pointercancel', function () {
      if (craftState.gemLongPressTimer) {
        clearTimeout(craftState.gemLongPressTimer);
        craftState.gemLongPressTimer = null;
      }
      craftState.gemDragActive = false;
      craftState.gemDragAnchor = -1;
      craftState.gemDragCurrent = -1;
      gemLayerEl.classList.remove('is-selecting');
      hideCraftLoupe();
    });
  }

  $('btn-craft-undo').addEventListener('click', function () {
    if (!craftState.undoSnapshot) return;
    var snap = craftState.undoSnapshot;
    cancelCraftUi(true);
    editTextEl.value = snap.beforeText;
    if (snap.awardedGems) {
      awardCraftGems(-snap.awardedGems);
    }
    updateEditCounters();
    renderEditPalettes();
    syncEditPillBackdrop();
    if (isGemSelectMode()) {
      renderGemSelectLayer();
    } else {
      editTextEl.focus();
    }
    showToast('「' + snap.tagToken + '」の変更を元に戻しました');
  });

  $('btn-tag-rename-apply').addEventListener('click', applyTagRenameFromBar);
  $('btn-tag-rename-insert').addEventListener('click', function () {
    if (!craftState.editingField || typeof ZabunCraft === 'undefined') return;
    var token = ZabunCraft.getFieldDisplayToken(craftState.editingField);
    insertAtCursor(editTextEl, token + ' ');
  });
  $('btn-tag-rename-cancel').addEventListener('click', function () {
    closeTagRenameBar();
    renderEditPalettes();
  });
  $('edit-tag-rename-input').addEventListener('keydown', function (ev) {
    if (ev.key === 'Enter') {
      ev.preventDefault();
      applyTagRenameFromBar();
    } else if (ev.key === 'Escape') {
      ev.preventDefault();
      closeTagRenameBar();
      renderEditPalettes();
    }
  });

  $('btn-open-reserved-modal').addEventListener('click', function () {
    cancelCraftUi(false);
    ui.reservedTargetId = 'edit-text-input';
    renderReservedCatalogModal();
    openModal('reserved-modal');
  });
  $('btn-cancel-edit').addEventListener('click', function () {
    var info = getCurrentSlot();
    var curLabel = $('edit-label-input') ? $('edit-label-input').value : '';
    var curText = $('edit-text-input') ? $('edit-text-input').value : '';
    var hasUnsaved = curLabel !== (info.slot.label || '') || curText !== (info.slot.text || '');
    var doCancelEdit = function () {
      cancelCraftUi(true);
      if (!info.slot.label && !info.slot.text) {
        navigate('select');
      } else {
        ui.compose.editMode = false;
        renderCompose();
      }
    };
    if (hasUnsaved) {
      openConfirmModal({
        title: '編集内容を破棄しますか？',
        message: '保存していない変更があります。このまま戻ると編集内容は失われます。',
        confirmLabel: '破棄して戻る',
        danger: true,
        onConfirm: doCancelEdit
      });
      return;
    }
    doCancelEdit();
  });
  $('btn-save-edit').addEventListener('click', function () {
    cancelCraftUi(true);
    var label = $('edit-label-input').value.trim();
    var text = $('edit-text-input').value;
    if (!label && !text.trim()) {
      showToast('タイトルまたは本文を入力してください');
      return;
    }
    if (text.length > TemplatesStore.MAX_SLOT_TEXT) {
      showToast('座文は' + TemplatesStore.MAX_SLOT_TEXT + '文字以内にしてから保存してください（現在 ' + text.length + ' 文字）');
      return;
    }
    var finalLabel = label || text.trim().split('\n')[0].slice(0, 14);
    var info = getCurrentSlot();

    if (info.isPreset || info.isOnetime || info.isQrFav) {
      // Preset tab, QR-imported & QR-favorite zabun: save into an empty slot in My Tabs
      var copied = saveTemplateToEmptySlot(finalLabel, text);
      if (!copied) return;
      ui.compose.scope = 'my';
      ui.compose.tabId = copied.tabId;
      ui.compose.slotIdx = copied.slotIdx;
      ui.compose.editMode = false;
      ui.compose.directEdit = false;
      ui.compose.overrideTemplate = null;
      ui.compose.values = TagEngine.getDefaultValues(text, null, getActivePersonaMap());
      ui.lastComposeSelection = {
        slotKey: 'my:' + copied.tabId + ':' + copied.slotIdx,
        phenomenonRoll: ui.compose.phenomenonRoll
      };
      showToast(
        (info.isOnetime || info.isQrFav)
          ? 'マイタブ「' + copied.tabName + '」[' + (copied.slotIdx + 1) + ']へ保存しました'
          : 'マイタブ「' + copied.tabName + '」[' + (copied.slotIdx + 1) + ']へ複製保存しました（定型タブは変更なし）'
      );
      renderCompose();
      return;
    }

    storeState.myTabs = TemplatesStore.updateSlot(storeState.myTabs, ui.compose.tabId, ui.compose.slotIdx, finalLabel, text);
    storeState.tabs = storeState.myTabs;
    persistStore();
    ui.compose.editMode = false;
    ui.compose.directEdit = false;
    ui.compose.overrideTemplate = null;
    ui.compose.values = TagEngine.getDefaultValues(text, null, getActivePersonaMap());
    showToast('マイタブの座文を保存しました');
    renderCompose();
  });
  if ($('btn-compose-fav')) {
    $('btn-compose-fav').addEventListener('click', function () {
      var info = getCurrentSlot();
      if (info.isContact) return;
      if (info.isQrFav) {
        confirmRemoveQrFavorite(info.qrId, info.slot.label, function () {
          storeState.activeScope = 'fav';
          persistStore();
          navigate('select');
        });
        return;
      }
      if (info.isOnetime) {
        var existingQr = TemplatesStore.findQrFavoriteByText(storeState.qrFavorites, info.slot.text);
        if (existingQr) {
          confirmRemoveQrFavorite(existingQr.id, existingQr.label, renderCompose);
          return;
        }
        var addedQr = TemplatesStore.addQrFavorite(storeState.qrFavorites, info.slot.label, info.slot.text, storeState.favorites);
        if (!addedQr.ok) {
          showToast(addedQr.error || '⭐タブに登録できませんでした');
          return;
        }
        storeState.qrFavorites = addedQr.qrFavorites;
        persistStore();
        showToast('⭐タブに登録しました（マイタブ枠は消費しません）');
        renderCompose();
        return;
      }
      var toggled = TemplatesStore.toggleFavorite(storeState.favorites, info.tab.id, ui.compose.slotIdx, storeState.qrFavorites);
      if (toggled.limitReached) {
        showToast(toggled.error || '⭐タブは最大99件まで登録できます');
        return;
      }
      storeState.favorites = toggled.favorites;
      persistStore();
      showToast(toggled.isFavorite ? '⭐タブに登録しました' : '⭐タブから解除しました');
      renderCompose();
    });
  }
  $('btn-compose-delete').addEventListener('click', function () {
    var info = getCurrentSlot();
    if (info.isPreset) {
      showToast('定型タブは削除できません');
      return;
    }
    $('compose-delete-confirm').hidden = true;
    openConfirmModal({
      title: 'この座文を削除しますか？',
      message: '座文「' + (info.slot.label || '無題の座文') + '」をマイタブから削除します。\nこの操作は元に戻せません。',
      confirmLabel: '削除する',
      danger: true,
      onConfirm: function () {
        deleteMySlot(ui.compose.tabId, ui.compose.slotIdx);
        navigate('select');
      }
    });
  });
  $('btn-cancel-compose-delete').addEventListener('click', function () {
    $('compose-delete-confirm').hidden = true;
    scheduleDrumRelayout(true);
  });
  $('btn-exec-compose-delete').addEventListener('click', function () {
    var info = getCurrentSlot();
    if (info.isPreset) return;
    $('compose-delete-confirm').hidden = true;
    deleteMySlot(ui.compose.tabId, ui.compose.slotIdx);
    navigate('select');
  });
  $('btn-delete-slot').addEventListener('click', function () {
    var info = getCurrentSlot();
    if (info.isPreset) {
      showToast('定型タブは削除できません');
      return;
    }
    $('edit-delete-confirm').hidden = true;
    openConfirmModal({
      title: 'この座文を削除しますか？',
      message: '座文「' + (info.slot.label || '無題の座文') + '」をマイタブから削除します。\nこの操作は元に戻せません。',
      confirmLabel: '削除する',
      danger: true,
      onConfirm: function () {
        deleteMySlot(ui.compose.tabId, ui.compose.slotIdx);
        navigate('select');
      }
    });
  });
  $('btn-cancel-edit-delete').addEventListener('click', function () {
    $('edit-delete-confirm').hidden = true;
  });
  $('btn-exec-edit-delete').addEventListener('click', function () {
    var info = getCurrentSlot();
    if (info.isPreset) return;
    $('edit-delete-confirm').hidden = true;
    deleteMySlot(ui.compose.tabId, ui.compose.slotIdx);
    navigate('select');
  });

  // Done & SNS Screenshot modal bindings
  $('sns-tab-text').addEventListener('click', function () {
    ui.snsImage.mode = 'text';
    renderSnsImageModal();
  });
  $('sns-tab-qr').addEventListener('click', function () {
    ui.snsImage.mode = 'qr';
    renderSnsImageModal();
  });
  function triggerFallbackPngDownload(filename) {
    var href = ui.snsImage.objectUrl || ui.snsImage.dataUrl;
    if (!href) return;
    var a = document.createElement('a');
    a.href = href;
    a.download = filename || 'rewrite-image.png';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    showToast(ui.snsImage.mode === 'qr' ? '単体QR画像（PNG）を保存しました' : '座文スクショ（PNG）を保存しました');
  }

  $('btn-sns-download').addEventListener('click', function (e) {
    if (!ui.snsImage.objectUrl && !ui.snsImage.dataUrl) {
      e.preventDefault();
      showToast('保存できる画像がありません');
      return;
    }
    var fn = $('btn-sns-download').getAttribute('download') || 'rewrite-image.png';
    var title = ui.snsImage.mode === 'qr' ? '共有用 #座文 QR' : '座文鑑別書 PNG';
    var blob = ui.snsImage.blob || dataUrlToPngBlob(ui.snsImage.dataUrl);

    if (typeof NativeBridge !== 'undefined' && NativeBridge.isNative() && blob) {
      e.preventDefault();
      NativeBridge.shareImageBlob(blob, fn, title).then(function (r) {
        if (r && r.ok) {
          showToast('共有メニューを開きました（「画像を保存」で写真に入ります）');
        } else {
          showToast('画像を長押しして保存してください');
        }
      });
      return;
    }

    if (blob && canShareImageFiles()) {
      try {
        var file = new File([blob], fn, { type: 'image/png' });
        if (navigator.canShare({ files: [file] })) {
          e.preventDefault();
          navigator.share({ files: [file], title: title }).then(
            function () {
              showToast('共有メニューを開きました（「画像を保存」で写真に入ります）');
            },
            function (err) {
              if (err && err.name === 'AbortError') return;
              triggerFallbackPngDownload(fn);
            }
          );
          return;
        }
      } catch (_shareErr) {
        // Fall through to standard PNG download
      }
    }

    showToast(ui.snsImage.mode === 'qr' ? '単体QR画像（PNG）を保存しました' : '座文スクショ（PNG）を保存しました');
  });
  if ($('btn-sns-zoom-toggle')) {
    $('btn-sns-zoom-toggle').addEventListener('click', function () {
      cycleSnsZoom();
    });
  }
  if ($('sns-preview-img')) {
    $('sns-preview-img').addEventListener('click', function () {
      if (!ui.snsImage.objectUrl && !ui.snsImage.dataUrl) return;
      cycleSnsZoom();
    });
  }
  $('btn-sns-copy-img').addEventListener('click', function () {
    if (!ui.snsImage.blob && !ui.snsImage.dataUrl) {
      showToast('画像がまだ生成されていません');
      return;
    }
    if (typeof navigator === 'undefined' || !navigator.clipboard || !navigator.clipboard.write || typeof ClipboardItem === 'undefined') {
      showToast('この環境では画像コピーに非対応です。「PNG画像を保存」または長押し保存をご利用ください');
      return;
    }
    try {
      var blob = ui.snsImage.blob || dataUrlToPngBlob(ui.snsImage.dataUrl);
      if (!blob) {
        showToast('画像データの変換に失敗しました');
        return;
      }
      var item = new ClipboardItem({ 'image/png': blob });
      navigator.clipboard.write([item]).then(
        function () {
          showToast('PNG画像をクリップボードにコピーしました！');
        },
        function () {
          showToast('iframe制限により画像コピーできませんでした。「PNG画像を保存」または長押し保存をご利用ください');
        }
      );
    } catch (_err) {
      showToast('「PNG画像を保存」または画像を長押しして保存してください');
    }
  });
  $('btn-persona-warn-cancel').addEventListener('click', function () {
    ui.pendingPersonaCopy = null;
    closeModal('persona-copy-warn-modal');
  });
  $('btn-persona-warn-proceed').addEventListener('click', function () {
    var fn = ui.pendingPersonaCopy;
    ui.pendingPersonaCopy = null;
    closeModal('persona-copy-warn-modal');
    if (typeof fn === 'function') {
      fn();
    }
  });
  if ($('btn-unfilled-jump-first')) {
    $('btn-unfilled-jump-first').addEventListener('click', function () {
      var pending = ui.pendingUnfilledCopy;
      ui.pendingUnfilledCopy = null;
      closeModal('unfilled-copy-modal');
      if (pending && pending.firstJumpable && typeof pending.onJump === 'function') {
        pending.onJump(pending.firstJumpable);
      }
    });
  }
  if ($('btn-unfilled-strip-copy')) {
    $('btn-unfilled-strip-copy').addEventListener('click', function () {
      var pending = ui.pendingUnfilledCopy;
      ui.pendingUnfilledCopy = null;
      closeModal('unfilled-copy-modal');
      if (pending && typeof pending.onCopy === 'function') {
        pending.onCopy(pending.strippedText, true);
      }
    });
  }
  if ($('btn-unfilled-raw-copy')) {
    $('btn-unfilled-raw-copy').addEventListener('click', function () {
      var pending = ui.pendingUnfilledCopy;
      ui.pendingUnfilledCopy = null;
      closeModal('unfilled-copy-modal');
      if (pending && typeof pending.onCopy === 'function') {
        pending.onCopy(pending.rawText, false);
      }
    });
  }
  $('btn-copy-again').addEventListener('click', function () {
    guardCopyWithPersonaWarning(ui.done.text, function () {
      copyTextSafely(ui.done.text).then(function (ok) {
        ui.done.copied = ok;
        renderDone();
        showToast(ok ? 'もう一度コピーしました！' : '下のテキスト枠から手動コピーしてください');
      });
    });
  });
  $('btn-select-all-manual').addEventListener('click', function () {
    var ta = $('done-manual-textarea');
    ta.focus();
    ta.select();
    ta.setSelectionRange(0, ta.value.length);
    showToast('テキストを全選択しました');
  });
  $('btn-done-back-compose').addEventListener('click', function () {
    if ((ui.done.returnPage || 'compose') === 'compose') {
      ui.compose.reviewMode = false;
      ui.compose.directEdit = false;
    }
    navigate(ui.done.returnPage || 'compose');
  });
  $('btn-done-back-select').addEventListener('click', function () {
    navigate('select');
  });
  if ($('btn-done-open-gems')) {
    $('btn-done-open-gems').addEventListener('click', function () {
      renderGemLedgerModal();
      openModal('gem-ledger-modal');
    });
  }

  // Tutorial bindings
  $('btn-tutorial-autofill').addEventListener('click', function () {
    var step = TemplatesStore.TUTORIAL_STEPS[ui.tutorial.stepIdx];
    var defaults = TagEngine.getDefaultValues(ui.tutorial.template, null, getActivePersonaMap());
    var keys = Object.keys(step.sampleValues || {});
    for (var i = 0; i < keys.length; i++) {
      defaults[keys[i]] = step.sampleValues[keys[i]];
    }
    ui.tutorial.values = defaults;
    markTutorialCompleted(ui.tutorial.stepIdx);
    renderTutorial();
    showToast('お手本データを入力しました');
  });
  $('btn-tutorial-clear-vals').addEventListener('click', function () {
    openConfirmModal({
      title: '入力をリセットしますか？',
      message: '現在の入力内容を初期状態に戻します。',
      confirmLabel: 'リセットする',
      danger: true,
      onConfirm: function () {
        ui.tutorial.values = TagEngine.getDefaultValues(ui.tutorial.template, null, getActivePersonaMap());
        renderTutorial();
        showToast('入力を初期状態に戻しました');
      }
    });
  });
  $('btn-tutorial-reset-tpl').addEventListener('click', function () {
    openConfirmModal({
      title: '座文を元に戻しますか？',
      message: '編集したチュートリアル座文を元のサンプルへ戻します。',
      confirmLabel: '元に戻す',
      danger: true,
      onConfirm: function () {
        var step = TemplatesStore.TUTORIAL_STEPS[ui.tutorial.stepIdx];
        ui.tutorial.template = step.template;
        ui.tutorial.values = TagEngine.getDefaultValues(step.template, null, getActivePersonaMap());
        renderTutorial();
        showToast('座文を元のサンプルに戻しました');
      }
    });
  });
  $('btn-tutorial-toggle-edit').addEventListener('click', function () {
    ui.tutorial.editOpen = !ui.tutorial.editOpen;
    renderTutorial();
  });
  $('btn-tutorial-open-reserved').addEventListener('click', function () {
    ui.reservedTargetId = 'tutorial-template-input';
    renderReservedCatalogModal();
    openModal('reserved-modal');
  });
  $('tutorial-template-input').addEventListener('input', function () {
    ui.tutorial.template = $('tutorial-template-input').value;
    markTutorialCompleted(ui.tutorial.stepIdx);
    renderTutorial();
  });
  $('btn-tutorial-copy-try').addEventListener('click', function () {
    var rendered = TagEngine.renderTemplate(ui.tutorial.template, ui.tutorial.values, { personaValues: getActivePersonaMap() }).text;
    markTutorialCompleted(ui.tutorial.stepIdx);
    renderTutorial();
    copyTextSafely(rendered).then(function (ok) {
      showToast(ok ? 'チュートリアルの完成文をコピーしました！' : 'プレビューから手動コピーできます');
    });
  });
  $('btn-tutorial-prev').addEventListener('click', function () {
    if (ui.tutorial.stepIdx > 0) loadTutorialStep(ui.tutorial.stepIdx - 1);
  });
  $('btn-tutorial-next').addEventListener('click', function () {
    if (ui.tutorial.stepIdx < TemplatesStore.TUTORIAL_STEPS.length - 1) {
      loadTutorialStep(ui.tutorial.stepIdx + 1);
    } else {
      navigate('select');
    }
  });
  $('btn-tutorial-save').addEventListener('click', function () {
    var step = TemplatesStore.TUTORIAL_STEPS[ui.tutorial.stepIdx];
    markTutorialCompleted(ui.tutorial.stepIdx);
    saveTemplateToEmptySlot('基本:' + step.title.replace(/^\d+\.\s*/, ''), ui.tutorial.template);
  });

  // One-time bindings
  $('btn-onetime-sample').addEventListener('click', function () {
    ui.onetime.template =
      '#法人格 #会社名\n#担当者 様\n\n小計：#単価*#数量=#消費税[桁] 円\n消費税：#消費税[桁] 円\n税込合計：#単価*#数量+#消費税[桁] 円';
    $('onetime-template-input').value = ui.onetime.template;
  });
  $('btn-onetime-start').addEventListener('click', function () {
    var raw = $('onetime-template-input').value.trim();
    if (!raw) {
      showToast('座文を貼り付けてください');
      return;
    }
    openOnetimeCompose($('onetime-template-input').value, 'QR読込座文');
  });

  // AI Support bindings
  $('ai-source-input').addEventListener('input', renderAi);
  $('btn-ai-toggle-prompt').addEventListener('click', function () {
    var pre = $('ai-prompt-preview');
    pre.hidden = !pre.hidden;
    $('btn-ai-toggle-prompt').setAttribute('aria-pressed', pre.hidden ? 'false' : 'true');
  });
  $('btn-ai-copy-prompt').addEventListener('click', function () {
    var prompt = AiPrompt.buildAiConvertPrompt($('ai-source-input').value);
    copyTextSafely(prompt).then(function (ok) {
      showToast(ok ? 'AI変換プロンプトをコピーしました！' : '下の「プロンプト全文を確認」から手動コピーしてください');
      if (!ok) $('ai-prompt-preview').hidden = false;
    });
  });
  $('btn-ai-use-onetime').addEventListener('click', function () {
    var resText = $('ai-result-input').value.trim();
    if (!resText) {
      showToast('AIが生成した #座文 を貼り付けてください');
      return;
    }
    var aiTitle = ($('ai-result-title') && $('ai-result-title').value.trim()) || 'AI作成座文';
    openOnetimeCompose($('ai-result-input').value, aiTitle);
  });
  $('btn-ai-save-slot').addEventListener('click', function () {
    var resText = $('ai-result-input').value.trim();
    if (!resText) {
      showToast('AIが生成した #座文 を貼り付けてください');
      return;
    }
    var title = $('ai-result-title').value.trim() || 'AI作成座文';
    if (saveTemplateToEmptySlot(title, $('ai-result-input').value)) {
      navigate('select');
    }
  });

  // Modal close bindings (button + backdrop click)
  var closeBtns = document.querySelectorAll('[data-close-modal]');
  for (var cb = 0; cb < closeBtns.length; cb++) {
    (function (btn) {
      btn.addEventListener('click', function () {
        closeModal(btn.getAttribute('data-close-modal'));
      });
    })(closeBtns[cb]);
  }

  var backdrops = document.querySelectorAll('.modal-backdrop');
  for (var bd = 0; bd < backdrops.length; bd++) {
    (function (el) {
      el.addEventListener('click', function (e) {
        if (e.target === el) closeModal(el.id);
      });
    })(backdrops[bd]);
  }

  // Keep wheel & touch scrolling targeted to the frontmost modal only when that modal is scrollable
  var lastSnsPinchToastAt = 0;

  function isSnsImageModalActive() {
    var front = getFrontModalEl();
    return Boolean(front && front.id === 'sns-image-modal' && !front.hidden);
  }

  function notifySnsPinchBlocked() {
    var now = Date.now();
    if (now - lastSnsPinchToastAt < 3500) return;
    lastSnsPinchToastAt = now;
    showToast('拡大は画像タップで切り替えられます');
  }

  function blockSnsGestureZoom(e) {
    if (!isSnsImageModalActive()) return;
    if (e.cancelable !== false) e.preventDefault();
    if (e.type === 'gesturestart') {
      notifySnsPinchBlocked();
    }
  }

  document.addEventListener('gesturestart', blockSnsGestureZoom, { passive: false });
  document.addEventListener('gesturechange', blockSnsGestureZoom, { passive: false });
  document.addEventListener('gestureend', blockSnsGestureZoom, { passive: false });

  document.addEventListener('touchstart', function (e) {
    if (!isSnsImageModalActive()) return;
    if (e.touches && e.touches.length > 1) {
      if (e.cancelable !== false) e.preventDefault();
      notifySnsPinchBlocked();
    }
  }, { passive: false });

  window.addEventListener('wheel', function (e) {
    if (modalStack.length === 0) return;
    if (isSnsImageModalActive() && e.ctrlKey) {
      if (e.cancelable !== false) e.preventDefault();
      notifySnsPinchBlocked();
      return;
    }
    var front = getFrontModalEl();
    if (!front || !hasModalScroll(front)) {
      syncModalScrollLock();
      return;
    }
    var insideFront = front.contains(e.target);
    var scrollable = insideFront ? findScrollableAncestorInModal(e.target, front) : null;
    if (scrollable) {
      var atTop = scrollable.scrollTop <= 0;
      var atBottom = scrollable.scrollTop + scrollable.clientHeight >= scrollable.scrollHeight - 1;
      if ((e.deltaY < 0 && atTop) || (e.deltaY > 0 && atBottom)) {
        e.preventDefault();
      }
      return;
    }
    e.preventDefault();
    var primary = getPrimaryModalScroller(front);
    if (primary && primary.scrollHeight > primary.clientHeight + 1) {
      primary.scrollTop += e.deltaY;
    }
  }, { passive: false });

  window.addEventListener('touchmove', function (e) {
    if (modalStack.length === 0) return;
    if (isSnsImageModalActive() && ((e.touches && e.touches.length > 1) || (typeof e.scale === 'number' && e.scale !== 1))) {
      if (e.cancelable !== false) e.preventDefault();
      notifySnsPinchBlocked();
      return;
    }
    // Never intercept multi-touch gestures on other modals
    if (e.touches && e.touches.length > 1) return;
    var front = getFrontModalEl();
    if (!front || !hasModalScroll(front)) {
      syncModalScrollLock();
      return;
    }
    var scrollable = front.contains(e.target) ? findScrollableAncestorInModal(e.target, front) : null;
    if (!scrollable) {
      e.preventDefault();
    }
  }, { passive: false });

  window.addEventListener('resize', function () {
    syncModalScrollLock();
    if (ui.page === 'compose' && !ui.compose.editMode) {
      positionComposeDrum(false);
    }
  });
  if ($('sns-preview-img')) {
    $('sns-preview-img').addEventListener('load', syncModalScrollLock);
  }

  $('tab-add-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var res = TemplatesStore.addTab(storeState.myTabs, $('tab-new-name').value, getMaxMyTabs());
    if (!res.ok) {
      showToast(res.error);
      if (res.requiresUpgrade) {
        closeModal('tab-modal');
        openModal('upgrade-modal');
      }
      return;
    }
    storeState.myTabs = res.tabs;
    storeState.tabs = storeState.myTabs;
    storeState.activeScope = 'my';
    storeState.activeMyTabId = res.tab.id;
    $('tab-new-name').value = '';
    persistStore();
    showToast('マイタブ「' + res.tab.name + '」を追加しました');
    renderTabModal();
    if (ui.page === 'select') renderSelect();
  });

  $('io-tab-export').addEventListener('click', function () { openIoModal('export'); });
  $('io-tab-import').addEventListener('click', function () { openIoModal('import'); });
  $('io-import-text').addEventListener('input', updateImportSummary);
  $('btn-io-copy-export').addEventListener('click', function () {
    copyTextSafely($('io-export-text').value).then(function (ok) {
      showToast(ok ? 'バックアップテキストをコピーしました！' : '「全選択」から手動コピーしてください');
    });
  });
  $('btn-io-select-export').addEventListener('click', function () {
    var ta = $('io-export-text');
    ta.focus();
    ta.select();
    ta.setSelectionRange(0, ta.value.length);
  });

  function runImport(mode) {
    var raw = $('io-import-text').value.trim();
    if (!raw) {
      showToast('取り込むテキストを貼り付けてください');
      return;
    }
    var parsed = TextIO.importFromText(raw);
    var maxMyTabs = getMaxMyTabs();
    var merged = TextIO.mergeImportedData(
      storeState.myTabs,
      storeState.extModules,
      parsed,
      mode,
      maxMyTabs
    );
    if (!merged.ok) {
      showToast(merged.error);
      if (maxMyTabs < TemplatesStore.MAX_TABS) {
        closeModal('io-modal');
        openModal('upgrade-modal');
      }
      return;
    }
    storeState.myTabs = merged.tabs;
    storeState.tabs = storeState.myTabs;
    storeState.extModules = merged.extModules;
    storeState.activeScope = 'my';
    if (merged.activeTabId) storeState.activeMyTabId = merged.activeTabId;
    persistStore();
    closeModal('io-modal');
    showToast(
      (mode === 'replace' ? 'マイタブを置換しました' : 'マイタブを ' + merged.addedTabs + '件 追加しました') +
        (merged.truncated ? '（上限10タブまで）' : '')
    );
    navigate('select');
  }

  $('btn-io-import-append').addEventListener('click', function () { runImport('append'); });
  $('btn-io-import-replace').addEventListener('click', function () {
    openConfirmModal({
      title: '現在のマイタブをすべて置換しますか？',
      message: '現在保存されているすべてのマイタブと座文が、インポート内容で上書きされます。\nこの操作は元に戻せません。',
      confirmLabel: 'すべて置換する',
      danger: true,
      onConfirm: function () {
        runImport('replace');
      }
    });
  });

  if ($('btn-action-confirm-cancel')) {
    $('btn-action-confirm-cancel').addEventListener('click', function () {
      pendingConfirmCallback = null;
      closeModal('action-confirm-modal');
    });
  }
  if ($('btn-action-confirm-ok')) {
    $('btn-action-confirm-ok').addEventListener('click', function () {
      var cb = pendingConfirmCallback;
      pendingConfirmCallback = null;
      closeModal('action-confirm-modal');
      if (typeof cb === 'function') cb();
    });
  }

  // Reset any residual mobile viewport zoom after leaving an input/textarea/select
  document.addEventListener('focusout', function (e) {
    if (!isFormControlEl(e.target)) return;
    if (zoomResetTimer) clearTimeout(zoomResetTimer);
    zoomResetTimer = setTimeout(function () {
      zoomResetTimer = null;
      if (!isFormControlEl(document.activeElement)) {
        resetMobileViewportZoom(true);
      }
    }, 80);
  });

  // Global keyboard shortcuts (Cmd/Ctrl+Enter to copy, Esc to close frontmost modal)
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      var front = getFrontModalEl();
      if (front) {
        closeModal(front.id);
      } else {
        closeAllModals();
      }
      return;
    }
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      if (ui.page === 'compose' && !ui.compose.editMode) {
        e.preventDefault();
        executeComposeCopy();
      } else if (ui.page === 'onetime' && ui.onetime.locked) {
        e.preventDefault();
        var rendered = TagEngine.renderTemplate(ui.onetime.template, ui.onetime.values, { personaValues: getActivePersonaMap() }).text;
        var otGems2 = GemLedger.countGemsInTemplate(ui.onetime.template, TagEngine);
        guardCopyWithPersonaWarning(rendered, function () {
          completeCopyFlow(rendered, 'onetime', otGems2);
        });
      }
    }
  });

  function openOnetimeWithImportedZabun(tpl, toastMsg) {
    awardAchievement('qr_used');
    openOnetimeCompose(tpl, 'QR読込座文', toastMsg || 'QRコードから座文を読み込みました');
  }

  function decodeQrFromImageElement(img) {
    var natW = img.naturalWidth || img.width || 0;
    var natH = img.naturalHeight || img.height || 0;
    if (!natW || !natH) {
      return Promise.resolve({ ok: false, error: '画像を読み込めませんでした' });
    }

    function runPureJsDecode(maxDim) {
      var scale = Math.min(1, maxDim / Math.max(natW, natH));
      var w = Math.max(1, Math.round(natW * scale));
      var h = Math.max(1, Math.round(natH * scale));
      var canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      var ctx = canvas.getContext('2d', { willReadFrequently: true }) || canvas.getContext('2d');
      if (!ctx) {
        canvas.width = 0;
        canvas.height = 0;
        return { ok: false, error: '画像解析用のCanvasを作成できませんでした' };
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      var imgData = ctx.getImageData(0, 0, w, h);
      canvas.width = 0;
      canvas.height = 0;
      if (typeof QrDecoder === 'undefined' || typeof QrDecoder.decodeImageData !== 'function') {
        return { ok: false, error: 'QR解析モジュールが利用できません' };
      }
      return QrDecoder.decodeImageData(imgData.data, w, h);
    }

    function fallbackChain() {
      var res1 = runPureJsDecode(1600);
      if (res1 && res1.ok) return Promise.resolve(res1);
      if (Math.max(natW, natH) > 960) {
        var res2 = runPureJsDecode(900);
        if (res2 && res2.ok) return Promise.resolve(res2);
      }
      return Promise.resolve(res1);
    }

    if (typeof BarcodeDetector !== 'undefined') {
      try {
        var detector = new BarcodeDetector({ formats: ['qr_code'] });
        return detector.detect(img).then(
          function (codes) {
            if (Array.isArray(codes) && codes.length > 0 && codes[0].rawValue) {
              return { ok: true, text: String(codes[0].rawValue) };
            }
            return fallbackChain();
          },
          function () {
            return fallbackChain();
          }
        );
      } catch (_bdErr) {
        return fallbackChain();
      }
    }
    return fallbackChain();
  }

  function importZabunFromQrImageFile(file) {
    if (!file) return;
    showToast('QR画像を読み取り中...');
    var objUrl = URL.createObjectURL(file);
    var img = new Image();
    img.onload = function () {
      decodeQrFromImageElement(img).then(function (dec) {
        try { URL.revokeObjectURL(objUrl); } catch (_e) {}
        if (!dec || !dec.ok || !dec.text) {
          showToast((dec && dec.error) || 'QRコードを読み取れませんでした');
          return;
        }
        if (typeof QrDecoder !== 'undefined' && typeof QrDecoder.extractZabunFromDecodedTextAsync === 'function') {
          QrDecoder.extractZabunFromDecodedTextAsync(dec.text).then(function (extracted) {
            if (!extracted || !extracted.ok || !extracted.text) {
              showToast((extracted && extracted.error) || '座文の復元に失敗しました');
              return;
            }
            openOnetimeWithImportedZabun(extracted.text, 'QR画像から座文を読み込みました！');
          });
        } else {
          openOnetimeWithImportedZabun(dec.text, 'QR画像から座文を読み込みました！');
        }
      });
    };
    img.onerror = function () {
      try { URL.revokeObjectURL(objUrl); } catch (_e) {}
      showToast('画像ファイルを開けませんでした');
    };
    img.src = objUrl;
  }

  var qrCameraState = {
    stream: null,
    timer: null,
    busy: false,
    detector: null,
    canvas: null
  };

  function setQrCameraUiActive(active, statusText) {
    var stage = $('qr-camera-stage');
    var labelEl = $('btn-qr-camera-toggle-label');
    var statusEl = $('qr-camera-status');
    if (stage) stage.hidden = !active;
    if (labelEl) labelEl.textContent = active ? 'カメラを閉じる' : 'カメラでQRをスキャン';
    if (statusEl && statusText) statusEl.textContent = statusText;
  }

  function stopQrCamera() {
    if (qrCameraState.timer) {
      clearInterval(qrCameraState.timer);
      qrCameraState.timer = null;
    }
    qrCameraState.busy = false;
    if (qrCameraState.stream) {
      try {
        var tracks = qrCameraState.stream.getTracks();
        for (var i = 0; i < tracks.length; i++) {
          tracks[i].stop();
        }
      } catch (_e) { /* ignore */ }
      qrCameraState.stream = null;
    }
    var video = $('qr-camera-video');
    if (video) {
      try { video.pause(); } catch (_e2) { /* ignore */ }
      video.srcObject = null;
    }
    setQrCameraUiActive(false, 'QRコードを枠内に映してください');
  }

  function handleCameraQrDecodedText(rawText) {
    stopQrCamera();
    if (typeof QrDecoder !== 'undefined' && typeof QrDecoder.extractZabunFromDecodedTextAsync === 'function') {
      QrDecoder.extractZabunFromDecodedTextAsync(rawText).then(function (extracted) {
        if (!extracted || !extracted.ok || !extracted.text) {
          showToast((extracted && extracted.error) || '座文の復元に失敗しました');
          return;
        }
        openOnetimeWithImportedZabun(extracted.text, 'カメラでQRコードを読み取りました！');
      });
    } else {
      openOnetimeWithImportedZabun(rawText, 'カメラでQRコードを読み取りました！');
    }
  }

  function decodeQrFromVideoFrame(video) {
    var vw = video.videoWidth || 0;
    var vh = video.videoHeight || 0;
    if (!vw || !vh) return Promise.resolve({ ok: false });

    function runPureJsFrameDecode() {
      var maxDim = 960;
      var scale = Math.min(1, maxDim / Math.max(vw, vh));
      var w = Math.max(1, Math.round(vw * scale));
      var h = Math.max(1, Math.round(vh * scale));
      if (!qrCameraState.canvas) {
        qrCameraState.canvas = document.createElement('canvas');
      }
      var canvas = qrCameraState.canvas;
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;
      var ctx = canvas.getContext('2d', { willReadFrequently: true }) || canvas.getContext('2d');
      if (!ctx || typeof QrDecoder === 'undefined' || typeof QrDecoder.decodeImageData !== 'function') {
        return { ok: false };
      }
      ctx.drawImage(video, 0, 0, w, h);
      var imgData = ctx.getImageData(0, 0, w, h);
      return QrDecoder.decodeImageData(imgData.data, w, h);
    }

    if (qrCameraState.detector) {
      return qrCameraState.detector.detect(video).then(
        function (codes) {
          if (Array.isArray(codes) && codes.length > 0 && codes[0].rawValue) {
            return { ok: true, text: String(codes[0].rawValue) };
          }
          return runPureJsFrameDecode();
        },
        function () {
          return runPureJsFrameDecode();
        }
      );
    }
    return Promise.resolve(runPureJsFrameDecode());
  }

  function scanQrCameraFrame() {
    if (!qrCameraState.stream || qrCameraState.busy) return;
    var video = $('qr-camera-video');
    if (!video || video.readyState < 2) return;
    qrCameraState.busy = true;
    decodeQrFromVideoFrame(video).then(
      function (res) {
        qrCameraState.busy = false;
        if (qrCameraState.stream && res && res.ok && res.text) {
          handleCameraQrDecodedText(res.text);
        }
      },
      function () {
        qrCameraState.busy = false;
      }
    );
  }

  function startQrCamera() {
    if (qrCameraState.stream) {
      stopQrCamera();
      return;
    }
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      showToast('この環境ではカメラが利用できません。「画像・写真から読込」をお使いください');
      return;
    }
    setQrCameraUiActive(true, 'カメラを起動しています...');
    if (!qrCameraState.detector && typeof BarcodeDetector !== 'undefined') {
      try {
        qrCameraState.detector = new BarcodeDetector({ formats: ['qr_code'] });
      } catch (_bdErr) {
        qrCameraState.detector = null;
      }
    }
    navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: false
    }).then(
      function (stream) {
        if (ui.page !== 'onetime') {
          try {
            var tracks = stream.getTracks();
            for (var i = 0; i < tracks.length; i++) tracks[i].stop();
          } catch (_e) { /* ignore */ }
          setQrCameraUiActive(false);
          return;
        }
        qrCameraState.stream = stream;
        var video = $('qr-camera-video');
        if (video) {
          video.srcObject = stream;
          var playPromise = video.play();
          if (playPromise && typeof playPromise.catch === 'function') {
            playPromise.catch(function () { /* ignore autoplay restriction */ });
          }
        }
        setQrCameraUiActive(true, 'QRコードを枠内に映してください');
        qrCameraState.timer = setInterval(scanQrCameraFrame, 260);
      },
      function () {
        stopQrCamera();
        showToast('カメラを起動できませんでした（権限を確認するか「画像・写真から読込」をお使いください）');
      }
    );
  }

  function triggerQrImagePicker() {
    stopQrCamera();
    var input = $('qr-image-file-input');
    if (!input) return;
    input.value = '';
    input.click();
  }

  if ($('btn-qr-camera-toggle')) {
    $('btn-qr-camera-toggle').addEventListener('click', startQrCamera);
  }
  if ($('btn-qr-camera-stop')) {
    $('btn-qr-camera-stop').addEventListener('click', stopQrCamera);
  }
  if ($('btn-select-qr-import')) {
    $('btn-select-qr-import').addEventListener('click', triggerQrImagePicker);
  }
  if ($('btn-onetime-qr-import')) {
    $('btn-onetime-qr-import').addEventListener('click', triggerQrImagePicker);
  }
  if ($('qr-drop-zone')) {
    var qrDropEl = $('qr-drop-zone');
    qrDropEl.addEventListener('click', triggerQrImagePicker);
    qrDropEl.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        triggerQrImagePicker();
      }
    });
    qrDropEl.addEventListener('dragover', function (e) {
      e.preventDefault();
      qrDropEl.classList.add('is-dragover');
    });
    qrDropEl.addEventListener('dragleave', function () {
      qrDropEl.classList.remove('is-dragover');
    });
    qrDropEl.addEventListener('drop', function (e) {
      e.preventDefault();
      qrDropEl.classList.remove('is-dragover');
      var files = e.dataTransfer && e.dataTransfer.files;
      if (files && files.length > 0) {
        importZabunFromQrImageFile(files[0]);
      }
    });
  }
  if ($('qr-image-file-input')) {
    $('qr-image-file-input').addEventListener('change', function (e) {
      var files = e.target && e.target.files;
      if (files && files.length > 0) {
        importZabunFromQrImageFile(files[0]);
      }
    });
  }
  document.addEventListener('visibilitychange', function () {
    if (document.hidden && qrCameraState.stream) {
      stopQrCamera();
    }
  });

  function handleShareHashImport(hashStr) {
    if (typeof QrShare === 'undefined' || !QrShare.extractSharePayloadFromHash) return false;
    var payload = QrShare.extractSharePayloadFromHash(hashStr);
    if (!payload) return false;

    QrShare.decodePayloadAsync(payload).then(function (decoded) {
      if (!decoded || !decoded.ok || !decoded.text) {
        showToast((decoded && decoded.error) || 'QR共有の座文を読み込めませんでした');
        return;
      }
      openOnetimeWithImportedZabun(decoded.text, 'QR共有の座文を読み込みました');
    });
    return true;
  }

  function hasComposeUserInput() {
    if (ui.page !== 'compose' || ui.compose.editMode) return false;
    var info = getCurrentSlot();
    var vals = ui.compose.values || {};
    var defaults = TagEngine.getDefaultValues(info.slot.text, null, getActivePersonaMap());
    var keys = Object.keys(vals);
    for (var i = 0; i < keys.length; i++) {
      if (String(vals[keys[i]] || '') !== String(defaults[keys[i]] || '')) return true;
    }
    return false;
  }

  function hasUnsavedComposeEdit() {
    if (ui.page !== 'compose' || !ui.compose.editMode) return false;
    var info = getCurrentSlot();
    var curLabel = $('edit-label-input') ? $('edit-label-input').value : '';
    var curText = $('edit-text-input') ? $('edit-text-input').value : '';
    return curLabel !== (info.slot.label || '') || curText !== (info.slot.text || '');
  }

  function handleAppBackNavigation() {
    var front = getFrontModalEl();
    if (front) {
      closeModal(front.id);
      return true;
    }
    if (ui.page === 'compose' && ui.compose.editMode) {
      if ($('btn-cancel-edit')) $('btn-cancel-edit').click();
      return true;
    }
    if (ui.page === 'compose' && ui.compose.reviewMode && (ui.compose.extractedFields || []).length > 0) {
      exitComposeReviewMode();
      return true;
    }
    if (ui.page === 'done') {
      navigate(ui.done.returnPage || 'compose');
      return true;
    }
    if (ui.page === 'compose') {
      if (ui.compose.scope === 'onetime') {
        if ($('btn-compose-back')) $('btn-compose-back').click();
        return true;
      }
      if (hasComposeUserInput()) {
        openConfirmModal({
          title: '座文一覧へ戻りますか？',
          message: '現在入力している穴埋め内容はクリアされます。座文一覧へ戻りますか？',
          confirmLabel: '一覧へ戻る',
          danger: true,
          onConfirm: function () { navigate('select'); }
        });
        return true;
      }
      navigate('select');
      return true;
    }
    if (ui.page !== 'top') {
      navigate('top');
      return true;
    }
    return false;
  }

  window.addEventListener('hashchange', function () {
    if (handleShareHashImport(window.location.hash)) {
      clearShareHashSilently();
    }
  });

  function canUseHistoryGuard() {
    /* google-sites-audit: allow-history */
    var hasHistoryApi = typeof window !== 'undefined' && window.history && typeof window.history.pushState === 'function';
    return hasHistoryApi &&
      window.location &&
      /^https?:$/i.test(window.location.protocol) &&
      !/googleusercontent\.com/i.test(window.location.hostname || '');
  }

  function clearShareHashSilently() {
    if (!canUseHistoryGuard() || !window.location.hash) return;
    try {
      var cleanUrl = window.location.pathname + window.location.search;
      /* google-sites-audit: allow-history */
      window.history.replaceState({ rewriteGuard: 1 }, '', cleanUrl);
    } catch (_e) {}
  }

  function installPwaNavigationGuards() {
    // 1. Popstate sentinel guard: keeps Back/Forward inside app without leaving or jumping to stale history
    if (canUseHistoryGuard()) {
      try {
        var curUrl = window.location.pathname + window.location.search + window.location.hash;
        /* google-sites-audit: allow-history */
        window.history.replaceState({ rewriteGuard: 0 }, '', curUrl);
        /* google-sites-audit: allow-history */
        window.history.pushState({ rewriteGuard: 1 }, '', curUrl);
      } catch (_hErr) {}

      window.addEventListener('popstate', function () {
        try {
          var stayUrl = window.location.pathname + window.location.search;
          /* google-sites-audit: allow-history */
          window.history.pushState({ rewriteGuard: 1 }, '', stayUrl);
        } catch (_pErr) {}
        handleAppBackNavigation();
      });
    }

    // 2. iOS Safari / PWA edge-swipe back/forward prevention (left/right 22px edge)
    document.addEventListener('touchstart', function (e) {
      if (!e.touches || e.touches.length !== 1) return;
      var x = e.touches[0].clientX;
      var vw = window.innerWidth || 0;
      if (vw <= 0 || (x > 22 && x < vw - 22)) return;
      var target = e.target;
      if (isFormControlEl(target)) return;
      if (target && target.closest && target.closest('.tabs-bar, .hero-slider-viewport, .pill-group')) return;
      e.preventDefault();
    }, { passive: false });

    // 3. Warn before accidental tab close or reload when unsaved edits or filled inputs exist
    window.addEventListener('beforeunload', function (e) {
      if (hasUnsavedComposeEdit() || hasComposeUserInput()) {
        e.preventDefault();
        e.returnValue = '';
      }
    });
  }

  if ($('nav-gem-btn')) {
    $('nav-gem-btn').addEventListener('click', function () {
      renderGemLedgerModal();
      openModal('gem-ledger-modal');
    });
  }

  if (typeof NativeBridge !== 'undefined' && NativeBridge.isNative()) {
    NativeBridge.setupAppLifecycle({
      onBackButton: handleAppBackNavigation
    });
  } else {
    installPwaNavigationGuards();
  }

  // Unlock Web Audio on first user interaction anywhere so wheel scrolling on the drum plays immediately
  var audioUnlockEvents = ['pointerdown', 'touchstart', 'mousedown', 'keydown', 'click'];
  function handleFirstAudioUnlock() {
    var ctx = drumSound.unlock();
    if (ctx && ctx.state === 'running') {
      for (var i = 0; i < audioUnlockEvents.length; i++) {
        document.removeEventListener(audioUnlockEvents[i], handleFirstAudioUnlock, true);
      }
    }
  }
  for (var auIdx = 0; auIdx < audioUnlockEvents.length; auIdx++) {
    document.addEventListener(audioUnlockEvents[auIdx], handleFirstAudioUnlock, { capture: true, passive: true });
  }

  if ($('compose-dock-body')) {
    $('compose-dock-body').addEventListener('scroll', syncComposeDockScrollCue, { passive: true });
    window.addEventListener('resize', syncComposeDockScrollCue, { passive: true });
  }
  if ($('compose-dock-scroll-cue')) {
    $('compose-dock-scroll-cue').addEventListener('click', function () {
      var body = $('compose-dock-body');
      if (!body) return;
      var delta = Math.max(84, Math.round(body.clientHeight * 0.7));
      if (typeof body.scrollBy === 'function') {
        body.scrollBy({ top: delta, behavior: 'smooth' });
      } else {
        body.scrollTop += delta;
      }
    });
  }

  hydrateIcons();
  renderDrumSoundButton();
  renderNavGemChip(0);
  renderTop();
  syncGlobalNav('top');
  if (handleShareHashImport(window.location && window.location.hash ? window.location.hash : '')) {
    clearShareHashSilently();
  }
  if (durableStore) {
    durableStore.hydrate();
    window.addEventListener('pagehide', function () { durableStore.flush(); });
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') durableStore.flush();
    });
  }
  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator &&
      window.location && (/^https:$/i.test(window.location.protocol) || /^(127\.0\.0\.1|localhost)$/i.test(window.location.hostname || '')) &&
      !/googleusercontent\.com/i.test(window.location.hostname || '') &&
      !(typeof NativeBridge !== 'undefined' && NativeBridge.isNative())) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(function () {});
    });
  }
})();
