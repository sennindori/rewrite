(function (root) {
  'use strict';

  var STORAGE_KEYS = {
    tabs: 'ht_tabs_data_v1',
    activeTab: 'ht_active_tab_v1',
    activeScope: 'ht_active_scope_v1',
    varHistory: 'ht_var_history_v1',
    extModules: 'ht_ext_modules_v1'
  };

  var MAX_TABS = 10;
  var SLOTS_PER_TAB = 9;
  var MAX_TAB_NAME = 14;
  var MAX_SLOT_LABEL = 20;
  var MAX_SLOT_TEXT = 1000;
  var MAX_HISTORY = 6;
  var MAX_HISTORY_KEYS = 150;

  function createEmptySlot() {
    return { label: '', text: '' };
  }

  function createBlankSlots() {
    var slots = [];
    for (var i = 0; i < SLOTS_PER_TAB; i++) {
      slots.push(createEmptySlot());
    }
    return slots;
  }

  function createDefaultMyTabs() {
    return [
      {
        id: 'mytab-1',
        name: 'マイタブ1',
        isPreset: false,
        slots: createBlankSlots()
      }
    ];
  }

  function createDefaultExtModules() {
    return {
      module1: { type: '', enabled: false, config: {}, items: [] },
      module2: { type: '', enabled: false, config: {}, items: [] },
      module3: { type: '', enabled: false, config: {}, items: [] }
    };
  }

  function getPresetTabs() {
    var raw = createDefaultTabs();
    return raw.map(function (t, idx) {
      return {
        id: 'preset-' + (idx + 1),
        name: t.name,
        isPreset: true,
        slots: t.slots.map(function (s) {
          return { label: s.label, text: s.text };
        })
      };
    });
  }

  function createDefaultTabs() {
    // === PRESET_TABS_START ===
    return [
      {
        id: 'tab-default-1',
        name: 'ビジネス',
        slots: [
          {
            label: '確認・相談',
            text: '#担当者 さん\n#挨拶 。\n#案件名 について、#今日+2営業日[M/D(W)] までに#確認/相談/承認 をお願いできますでしょうか。\n【内容】\n#内容\n#任意[・補足：#補足]\nよろしくお願いいたします。'
          },
          {
            label: '御見積・税込',
            text: '#法人格 #会社名\n#担当者 様\n\n#挨拶[社外]\nご依頼いただきました御見積金額をご案内いたします。\n\n・品目：#品目名\n・数量：#数量[数:5] 個（単価 #単価[桁] 円）\n・小計（税抜）：#単価*#数量=#消費税[桁] 円\n・消費税（10%）：#消費税[桁] 円\n・税込合計：#単価*#数量+#消費税[桁] 円\n・有効期限：#今日+14[M/D(W)] まで\n\nご検討のほどよろしくお願い申し上げます。'
          },
          {
            label: '日程調整',
            text: '#法人格 #会社名\n#担当者 様\n\n#挨拶[社外]\n#議題 のお打ち合わせ日程について、以下の候補はいかがでしょうか。\n\n・第1希望：#明日[M/D(W)] #〇〇時1 〜 #〇〇時2\n・第2希望：#今日+2営業日[M/D(W)] #〇〇時3 〜 #〇〇時4\n・形式：#オンライン/ご訪問/お電話\n\nご都合のよい日時をご教示いただけますと幸いです。'
          },
          {
            label: '請求書送付',
            text: '#法人格 #会社名\n#担当者 様\n\n#挨拶[社外]\n#対象年月 分のご請求書をお送りいたします。\n・ご請求金額（税込）：#請求金額[桁] 円\n・お支払期日：#今月末[YYYY/MM/DD(W)]\n#任意[・備考：#備考]\nご確認のほどよろしくお願い申し上げます。'
          },
          {
            label: '進捗・完了報告',
            text: '#担当者 さん\n#案件名 の進捗報告です（#今日[M/D]・#時刻 現在）。\n・状況：#順調/完了/確認待ち/遅延あり\n#条件[#順調/完了/確認待ち/遅延あり=遅延あり:※リカバリ案：#リカバリ案]\n#任意[・次のアクション：#次のアクション]\n引き続きよろしくお願いいたします。'
          },
          {
            label: 'お礼メール',
            text: '#法人格 #会社名\n#担当者 様\n\n本日は#お打ち合わせ/ご来社/お電話/ご紹介 のお時間をいただき、誠にありがとうございました。\n#任意[いただいた内容をもとに、#今日+2営業日[M/D(W)] までに#次回アクション いたします。]\n引き続きよろしくお願い申し上げます。'
          },
          {
            label: '勤怠・遅刻連絡',
            text: '#上長 さん\n#挨拶 。大変申し訳ございません。\n#電車遅延/交通渋滞/体調不良/家庭の事情 のため、出社・始業が #時刻+30 頃になる見込みです。\n#任意[・引継ぎ事項：#引継ぎ]\n到着次第すぐ業務に入ります。よろしくお願いいたします。'
          },
          {
            label: '休暇申請',
            text: '#上長 さん\n以下の日程で#有給休暇/特別休暇/慶弔休暇/振替休日 を申請いたします。\n・期間：#今日1[M/D(W)] 〜 #今日2[M/D(W)]（計 #今日2-#今日1[+1]）\n・引継ぎ：#引継ぎ内容\n#任意[・緊急連絡先：#連絡先]\nご確認のほどよろしくお願いいたします。'
          },
          {
            label: '日報・作業実績',
            text: '【日報】#今日[YYYY/MM/DD(W)]\n■ 稼働時間：#〇〇時1 〜 #〇〇時2（計 #〇〇時1-#〇〇時2）\n■ 本日の実績\n・#本日の実績\n■ 明日の予定\n・#明日の予定\n#任意[■ 相談・共有\n・#共有事項]'
          }
        ]
      },
      {
        id: 'tab-default-2',
        name: '教育',
        slots: [
          {
            label: '欠席連絡',
            text: '#クラス名 #児童名 の保護者です。\n本日（#今日[M/D(W)]）、#発熱/風邪症状/体調不良/家庭の事情 のためお休みいたします。\n#任意[・体温：#体温[数:36.5] ℃]\n#任意[・症状：#複数[発熱/咳/鼻水/のど痛/腹痛/体調異常なし]]\n#任意[・受診予定・メモ：#メモ]\nよろしくお願いいたします。'
          },
          {
            label: '遅刻・早退',
            text: '#クラス名 #児童名 の保護者です。\n本日（#今日[M/D(W)]）、#通院/体調不良/家庭の事情 のため #〇〇時 頃に#遅刻/早退 いたします。\n・送迎：#保護者送迎/本人のみ\nお手数をおかけしますがよろしくお願いいたします。'
          },
          {
            label: 'お迎え・帰宅変更',
            text: '#クラス名 #児童名 の保護者です。\n本日（#今日[M/D(W)]）のお迎え・帰宅予定についてご連絡です。\n・時間：#〇〇時 頃\n・お迎え・帰宅方法：#母/父/祖母/祖父/学童/集団下校\n#任意[・備考：#備考]\nよろしくお願いいたします。'
          },
          {
            label: '体調・投薬依頼',
            text: '#クラス名 #児童名 の保護者です。\n本日の体調共有です（#今日[M/D]）。\n・朝の体温：#体温[数:36.5] ℃\n・様子：#複数[元気/食欲あり/少し鼻水/咳あり/眠気あり]\n・投薬依頼：#投薬なし/投薬あり\n#条件[#投薬なし/投薬あり=投薬あり:※#昼食後/食前/おやつ後 に1回分の服用をお願いいたします。]\n#任意[・特記事項：#メモ]'
          },
          {
            label: '塾・習い事振替',
            text: '#講師名 先生\nいつもお世話になっております。#生徒名 の保護者です。\n#今日[M/D(W)] #〇〇時1 のレッスンですが、#体調不良/学校行事/家庭の事情 のためお休みさせていただきたくご連絡いたしました。\n・振替希望：#明日[M/D(W)] #〇〇時2 頃\n#任意[・宿題について：#メモ]\nよろしくお願いいたします。'
          },
          {
            label: '面談・相談日程',
            text: '#担任名 先生\n#クラス名 #児童名 の保護者です。\n#個人面談/三者面談/進路相談 の希望日時をお送りいたします。\n・第1希望：#明日[M/D(W)] #〇〇時1 〜 #〇〇時2\n・形式：#対面/オンライン\n#任意[・相談したいこと：#相談内容]\nよろしくお願いいたします。'
          },
          {
            label: '部活・クラブ案内',
            text: '【#部活名 活動案内】#明日[M/D(W)]\n・時間：#〇〇時1 〜 #〇〇時2（計 #〇〇時1-#〇〇時2）\n・場所：#場所名\n・持ち物：#複数[ユニフォーム/飲み物/タオル/昼食/参加費]\n#任意[・集合マップ：#現在地]\n#任意[・連絡事項：#連絡事項]'
          },
          {
            label: 'PTA・連絡網返信',
            text: '【#PTA/学年/クラス 連絡への返信】\n・件名：#件名\n・日時：#明日[M/D(W)] #〇〇時\n・回答：#出席/欠席/確認しました\n#任意[・コメント：#コメント]\nよろしくお願いいたします。'
          },
          {
            label: '先生へのお礼・相談',
            text: '#担任名 先生\nいつも温かいご指導をありがとうございます。#クラス名 #児童名 の保護者です。\n#お礼/ご相談/ご連絡 を申し上げたく、ご連絡いたしました。\n【内容】\n#内容\n#返信不要です/お手すきの際にご返信いただけますと幸いです。'
          }
        ]
      },
      {
        id: 'tab-default-3',
        name: 'ゲーム',
        slots: [
          {
            label: 'マルチ・PT募集',
            text: '【#ゲーム名 募集】@#募集人数[数:2]\n・時間：#〇〇時1 〜 #〇〇時2\n・内容：#エンジョイ/ランク上げ/周回/初心者歓迎\n・通話：#VCあり/VCなし/聞き専OK\n・機種：#複数[PC/PS5/Switch/スマホ]\n#任意[・部屋ID：#部屋ID]\nお気軽にリプ・参加ください！'
          },
          {
            label: 'フレンド募集',
            text: '【#ゲーム名 フレンド募集】\n・名前：#プレイヤー名\n#任意[・ランク/帯：#ランク]\n・活動時間：#平日夜/休日/不定期（#〇〇時1 〜 #〇〇時2）\n・プレイスタイル：#複数[エンジョイ/ガチ勢/雑談好き/無言OK/初心者歓迎]\n#任意[・一言：#一言]\nいいね・リプでお迎え行きます！'
          },
          {
            label: 'レイド・固定調整',
            text: '【#コンテンツ名 固定連絡】\n・日時：#明日[M/D(W)] #〇〇時1 〜 #〇〇時2（計 #〇〇時1-#〇〇時2）\n・ロール：#タンク/ヒーラー/DPS/自由\n・出欠：#参加OK/遅刻あり/欠席\n#条件[#参加OK/遅刻あり/欠席=遅刻あり:※到着目安：#到着予定時刻 頃に合流します！]\n#任意[・メモ：#メモ]'
          },
          {
            label: 'アイテム交換募集',
            text: '【#ゲーム名 交換募集】\n・譲：#譲るアイテム（#個数[数:1]）\n・求：#求めるアイテム\n・交換可能時間：#今日[M/D] #〇〇時 頃〜\n#任意[・条件/メモ：#メモ]\n検索からでもお気軽にリプ・DMください！'
          },
          {
            label: 'ギルド・クラン勧誘',
            text: '【#ギルド名 メンバー募集】残り #募集枠[数:2] 名\n・方針：#まったり/ノルマあり/上位狙い/初心者歓迎\n・条件：#複数[Discord参加/毎日ログイン/イベント協力/挨拶自由]\n#任意[・応募方法：#応募先]\n興味ある方はお気軽にご連絡ください！'
          },
          {
            label: '配信・参加型告知',
            text: '【#配信開始/配信予定】#今日[M/D(W)] #〇〇時 〜\n・ゲーム：#ゲーム名\n・内容：#参加型/ソロ攻略/初見プレイ/雑談\n・URL：#配信URL\n#任意[・参加ルール：#ルール]\nぜひ遊びに来てください！'
          },
          {
            label: '対戦・戦績報告',
            text: '【#大会・対戦名 結果報告】#今日[M/D]\n・相手：#相手チーム\n・結果：#勝ち/負け/引き分け（#自スコア - #相手スコア）\n・使用キャラ/編成：#編成\n#任意[・振り返り：#メモ]'
          },
          {
            label: '課金・ガチャ集計',
            text: '【#ゲーム名 ガチャ記録】#今日[M/D]\n・対象：#ピックアップ名\n・回数：#連数[数:10] 連\n・課金：#パック単価[桁] 円 × #購入数[数:1] = #パック単価*#購入数[桁] 円\n・結果：#神引き/勝利/すり抜け/天井\n#任意[・感想：#感想]'
          },
          {
            label: '離席・落ち挨拶',
            text: '【#離席/戻り/落ちます】#時刻\n#条件[#離席/戻り/落ちます=離席:少し離席します（#時刻+15 頃戻り予定）]\n#条件[#離席/戻り/落ちます=戻り:戻りました！よろしくお願いします！]\n#条件[#離席/戻り/落ちます=落ちます:本日はこれで落ちます！おつかれさまでした〜！]\n#任意[・一言：#一言]'
          }
        ]
      },
      {
        id: 'tab-default-4',
        name: '推し活',
        slots: [
          {
            label: 'グッズ交換募集',
            text: '【交換】#作品・グループ名 #グッズ名\n・譲：#譲るキャラ（#個数[数:1]）\n・求：#求めるキャラ\n・方法：#郵送/会場手渡し/郵送・手渡しどちらも可\n・梱包：#複数[OPP袋/プチプチ二重/厚紙補強/水濡れ防止]\n#任意[・条件：#条件]\n検索からでもお気軽にお声掛けください！'
          },
          {
            label: 'グッズ譲渡・買取',
            text: '【#譲渡/買取】#作品・グループ名 #グッズ名\n・対象：#キャラ・種類\n・金額：#単価[桁] 円 × #個数[数:1] 個 + 送料 #送料[桁] 円 = 合計 #単価*#個数+#送料[桁] 円\n・お支払：#複数[PayPay/銀行振込/メルペイ/現金手渡し]\n#任意[・備考：#備考]\nお気軽にお声掛けください！'
          },
          {
            label: '取引DM初回挨拶',
            text: '初めまして、#相手名 様。\nこの度は「#グッズ名」の#交換/譲渡 をお引き受けいただきありがとうございます。\n・当方提供：#譲るもの\n#任意[・お譲りいただくもの：#求めるもの]\n・発送予定：#今日+3営業日[M/D(W)] 頃\n#任意[・確認事項：#確認事項]\n短い間ですが最後までよろしくお願いいたします。'
          },
          {
            label: '発送・到着連絡',
            text: '#相手名 様\nいつもお世話になっております。#発送完了/到着完了 のご連絡です。\n#条件[#発送完了/到着完了=発送完了:先ほど「#グッズ名」を#郵便局窓口/ポスト投函/コンビニ より発送いたしました（#今日[M/D]・#時刻）。]\n#条件[#発送完了/到着完了=発送完了:#任意[・追跡番号：#追跡番号]]\n#条件[#発送完了/到着完了=発送完了:無事にお手元に届きますように。到着まで今しばらくお待ちください。]\n#条件[#発送完了/到着完了=到着完了:本日「#グッズ名」が無事に手元に届きました（#今日[M/D]）。丁寧な梱包と迅速なご対応、誠にありがとうございました！]\n#任意[・一言：#一言]'
          },
          {
            label: 'チケ同行・交換',
            text: '【#同行者募集/チケット交換/お譲り】\n・公演：#公演名\n・日時：#今日[M/D(W)] #〇〇時 開演\n・枚数：#枚数[数:1] 枚\n・金額：#定価/定価＋手数料/交換のためなし#任意[（#金額[桁] 円）]\n#任意[・条件（年齢・推し等）：#条件]\nリプまたはDMよりご連絡ください！'
          },
          {
            label: '現場待ち合わせ',
            text: '【現場着いたよ！】#時刻\n・会場：#会場名（#ゲート・目印）\n・服装/目印：#服装や持ち物\n・場所：#現在地\n#時刻+15 頃までここにいるよ〜！着いたら教えてね！'
          },
          {
            label: '物販・遠征費計算',
            text: '【#イベント名 予算メモ】#今日[M/D]\n・グッズ代：#グッズ単価[桁] 円 × #個数[数:3] = #グッズ単価*#個数[桁] 円\n・交通/宿泊費：#交通宿泊費[桁] 円\n・合計予算：#グッズ単価*#個数+#交通宿泊費[桁] 円\n#任意[・買うものメモ：#メモ]'
          },
          {
            label: '参戦レポ投稿',
            text: '#イベント名（#今日[M/D(W)] #昼公演/夜公演）参戦してきました！\n・推し：#推し名\n・最高だったポイント：#感想\n・ハイライト：#ハイライト\n#任意[###公式ハッシュタグ]'
          },
          {
            label: '記念日・誕生日祝い',
            text: '#推し名 #お誕生日/デビュー記念日/周年 おめでとうございます！\n（#今日[YYYY年M月D日]）\n#お祝いメッセージ\nこれからもずっと応援しています！\n#任意[###公式ハッシュタグ]'
          }
        ]
      },
      {
        id: 'tab-default-5',
        name: '言い出しにくいこと①',
        slots: [
          {
            label: '重大ミス・緊急お詫び',
            text: '【緊急・お詫び】#件名 についての報告とご相談\n\n#上司の氏名 #さん/部長/課長/マネージャー\nお疲れ様です。#自分の氏名 です。\n\n私の不手際により、#案件名・業務名 においてトラブルを発生させてしまいました。\n取り急ぎ状況のご報告とお詫び、および今後の対応についてご相談させてください。\n\n■ 発生した事象\n#クライアントへの誤送信/見積もりの金額記載ミス/納期の遅延/クレームの発生\n\n■ 現在の状況・影響範囲\n#先方担当者様へ一次お詫び連絡済み/現在原因を調査中/他案件への影響はなし\n\n■ リカバリー案（対応方針）\n#本日中に修正版を提出/関係部署と連携し復旧対応中/先方へ再提出日程を調整中\n\n私の #確認不足/スケジュール管理の甘さ/認識の齟齬 が原因であり、深く反省しております。\nまずは事態の収拾に全力を尽くしますが、今後の対応について #先方への同行/上長承認の要否/対応方針の可否 をご指示いただけますと幸いです。\n\n多大なるご迷惑をおかけし、誠に申し訳ございません。'
          },
          {
            label: '退職・休職の面談申出',
            text: '件名：【ご相談】面談のお時間についてのお願い\n\n#上司の氏名 #さん/部長/課長/マネージャー\nお疲れ様です。#自分の氏名 です。\n\nお忙しいところ恐れ入りますが、今後の #キャリア・働き方/体調と今後の進退 について、少し落ち着いてご相談させていただきたく、1対1でお話しするお時間をいただけないでしょうか。\n\n急ぎの内容ではございませんので、#上司の氏名 さんのご都合の良いタイミング（30分〜1時間程度）で調整いただけますと幸いです。\n\n私の候補日時としては、下記を希望しております。\n\n・候補1：#候補日時1\n・候補2：#候補日時2\n・候補3：#候補日時3\n\n上記以外でも、ご都合の良い日時がございましたら合わせますので、ご指示いただけますと幸いです。\n何卒よろしくお願い申し上げます。'
          },
          {
            label: '遅延・ミス謝罪と訂正',
            text: '件名：【お詫びとご報告】#件名 について\n\n#取引先会社名\n#任意[#取引先部署名]\n#任意[#取引先役職 ]#取引先担当者 様\n\nいつも大変お世話になっております。\n#自社名 の #自分の氏名 でございます。\n\nこの度は、#発生日時 に発生いたしました「#納品遅延/仕様の誤り/金額の記載ミス/システム不具合」につきまして、貴社に多大なるご迷惑とご負担をおかけしましたことを、深くお詫び申し上げます。\n\n本件の経緯および現状の対応状況について、下記の通りご報告いたします。\n\n1. 発生の経緯と原因\n#確認工程の漏れ/計算・転記ミス/製造・手配の遅延/社内連携ミス\n\n2. 現在の対応状況（訂正内容）\n#修正版・正しい書類を再送済み/代替品の緊急手配中/復旧作業の完了\n\n3. 今後の再発防止策\n#チェック体制の二重化/スケジュール管理の見直し/確認フローの徹底\n\n本来であれば直接参上してお詫び申し上げるべきところ、まずは書面にて取り急ぎお詫びとご報告を申し上げます。\n重ねてではございますが、この度の不始末につきまして、深くお詫び申し上げます。\n\n--------------------------------------------------\n#自社名\n#部署名 #自分の氏名\n#連絡先\n--------------------------------------------------'
          },
          {
            label: '値上げ・条件変更打診',
            text: '件名：【ご相談】#案件名 のお見積り（条件改定）について\n\n#取引先会社名\n#任意[#取引先部署名 ]#取引先担当者 様\n\nいつも大変お世話になっております。\n#自社名 の #自分の氏名 です。\n\n現在進行中の「#案件名」につきまして、今後の安定的な品質維持および業務範囲の見直しに伴い、#適用時期 からの #料金改定/追加費用/対応条件 についてご相談させていただきたくご連絡いたしました。\n\n■ ご相談内容\n・対象業務：#対象業務名\n・現行条件：#現在の金額・条件\n・改定案：#希望金額・条件\n\n■ 背景・理由\n#当初の想定より作業工数が大幅に増加しているため/諸経費の高騰に伴い現行価格での品質維持が困難となったため/ご依頼範囲が当初の要件を超過しているため\n\n日頃より大変お世話になっております貴社に対して心苦しいお願いではございますが、今後もより高いクオリティでお役に立てるよう尽力してまいります。\n\n一度お打ち合わせ（またはお電話）にてご相談の機会をいただけますと幸いです。\n何卒ご検討のほど、よろしくお願い申し上げます。'
          },
          {
            label: '配信・イベント中止詫',
            text: '【大切なお知らせとお詫び】\n\nいつも応援してくださっている皆様へ\n\n本日 #予定日時 に予定しておりました「#イベント・配信名」につきまして、#急な体調不良/機材・配信環境のトラブル/諸般の事情 により、急遽 #中止/延期 とさせていただくことになりました。\n\n楽しみに待っていてくださった皆様、直前のお知らせとなってしまい、多大なるご迷惑とご心配をおかけしますことを心よりお詫び申し上げます。\n\n■ 今後の対応について\n#振替日時は決まり次第改めてご案内いたします/後日アーカイブまたは振替企画をお届けします/チケット払い戻しについては別途ご案内いたします\n#任意[・振替予定：#振替日時]\n\n皆様のご期待を裏切る形となってしまい、本当に申し訳ありません。\n万全な状態で改めてお届けできるよう整えますので、温かく見守っていただけますと幸いです。\n\n#活動名'
          },
          {
            label: 'DM線引きルール案内',
            text: '#相手の名前 さん、いつも応援してくださりありがとうございます！\n\nせっかくメッセージをいただいたところ恐縮なのですが、現在 #作業や私生活の都合により/皆様と公平に接するため、個別のDMへの返信や #個別の相談・リクエスト対応/長時間のやり取り は一律で控えさせていただいております。\n\nお気持ちはとても嬉しいのですが、今後も無理なく活動を続けていくためのルールとして決めておりますので、何卒ご理解いただけますと幸いです。\n\nこれからもマイペースに発信していきますので、温かく見守っていただけたら嬉しいです！'
          },
          {
            label: 'PR遅延・ミスお詫び',
            text: '件名：【お詫びとご報告】#PR案件名 の投稿について\n\n#企業名\n#任意[#部署名 ]#担当者 様\n\nいつも大変お世話になっております。\n#活動名（本名：#氏名）です。\n\nこの度、ご依頼いただいておりました「#PR案件名」の #投稿スケジュールの遅延/誤ったハッシュタグ・リンクの掲載/契約内容の確認漏れ につきまして、貴社に多大なるご迷惑をおかけしましたことを、深くお詫び申し上げます。\n\n私の #スケジュール管理の不備/最終確認の怠り により、貴社のプロモーション計画に影響を及ぼしてしまいましたこと、猛省しております。\n\n1. 現在の対応\n#速やかに修正・再公開を完了いたしました/現在確認のうえ待機しております\n\n2. 今後の補填・対応案\n#投稿期間の延長/ストーリーズ・別投稿での追加告知/契約に準じた対応\n\n3. 再発防止策\n#確認チェックリストの導入/投稿前の事前共有徹底\n\n貴社からいただいた信頼を損ねる事態を招き、重ねて深くお詫び申し上げます。\n今後の対応につきまして、貴社のご指示を仰ぎたく存じます。何卒よろしくお願い申し上げます。\n\n--------------------------------------------------\n活動名：#活動名\n氏名：#氏名\n連絡先：#連絡先メールアドレス\n--------------------------------------------------'
          },
          {
            label: '企業案件の丁重な辞退',
            text: '件名：【ご返信】#案件名・商品名 のご提案について\n\n#企業名\n#任意[#部署名 ]#担当者 様\n\nいつも大変お世話になっております。\n#活動名（#氏名）です。\n\nこの度は、「#案件名・商品名」のPR（コラボレーション）について、大変魅力的なご提案をいただき誠にありがとうございます。\n\nご提示いただいた企画内容について慎重に検討させていただきましたが、大変心苦しいことに、今回は #現在の活動スケジュール・リソースの都合/自身のチャンネルの方向性・視聴者層との兼ね合い/諸般の事情 により、ご期待に沿うことが難しい状況となりました。\n\nせっかく私にお声がけいただいたにもかかわらず、このようなお返事となり大変恐縮でございます。\n\nまた別の企画やタイミングでご一緒できる機会がございましたら、その折にはぜひ前向きに検討させていただきたく存じます。\n貴社の今後のますますのご発展を心よりお祈り申し上げます。'
          },
          {
            label: 'ドタキャン・遅刻謝罪',
            text: '#友人の名前 へ\n\n本当にごめん！\n#発生日時 の「#今日の約束/連絡の返信/借りていたもの」のことなんだけど、\n私の #寝坊による遅刻/急な体調不良・トラブル/バタバタして返信を放置してしまったこと のせいで、本当に迷惑かけちゃって申し訳ない……。\n\n#せっかく予定空けて待っててくれたのに/ずっと待たせちゃって 本当にごめんね。\n\n#次は絶対遅れないし今度お詫びに美味しいご飯おごらせて/都合のいい日に改めてリスケさせてほしい！\n\nまずはすぐちゃんと謝りたくて連絡しました。本当にごめんなさい！\n\n#自分の名前 より'
          }
        ]
      },
      {
        id: 'tab-default-6',
        name: '言い出しにくいこと②',
        slots: [
          {
            label: 'お誘い・飲み会の辞退',
            text: '#相手の名前 誘ってくれてありがとう！\n\n#飲み会/ご飯/お出かけ のお誘いすごく嬉しかったよ！\nせっかく声をかけてくれたのに申し訳ないんだけど、今ちょっと #仕事やプライベートの予定が立て込んでいて/体力的に余裕がなくて/自分の時間を優先したくて、今回は参加を見送らせてほしいんだ。\n\nせっかく誘ってくれたのにごめんね！\nまたタイミングが合う時にでもよろしくね〜！楽しんで来てね！'
          },
          {
            label: '頼まれ忘れ・ケンカ詫',
            text: '#家族の呼び名 へ\n\n#発生日時 の「#頼まれてた買い物/家事の件/さっきのケンカ」の件、本当にごめん。\n\n#すっかり忘れて放置しちゃった/自分の都合ばっかり言って言い過ぎちゃった/後回しにした のは完全に私が悪かったです。\n\n埋め合わせに #今からすぐ買いに行ってくるね/今日・明日の家事は全部私がやるね。\n今後は #すぐメモして忘れないようにする/もっと落ち着いて話すようにする ので、許してもらえると助かります。\n\n反省してます。本当にごめんね。\n\n#自分の名前 より'
          },
          {
            label: '帰省・干渉のお断り',
            text: '#家族の呼び名 へ\n\n連絡ありがとう！いつも気にかけてくれて感謝してます。\n\n#今度の帰省・集まり/先日のお話 なんだけど、せっかく #声をかけて/考えて くれてありがたい一方で、#今は仕事と生活のリズムを優先したくて/自分たちのペースで決めて進めていきたくて、今回は #参加を見送ることにしたよ/こちらのやり方に任せてもらえると助かるんだ。\n\n心配してくれているのは分かっているし、落ち着いたらまた普通に #顔を出す/連絡する から、今回はそっと見守ってもらえると嬉しいです！\n\nいつもありがとうね。'
          },
          {
            label: 'PT・サークル脱退連絡',
            text: 'お疲れ様です、#自分の名前 です。\n\n突然のご連絡で恐縮ですが、今後の「#コミュニティ・固定PT名」での活動についてお知らせがあります。\n\n大変心苦しいのですが、#仕事や生活リズムの変化で時間が取れなくなった/他活動との両立が難しくなった/モチベーションの維持が難しくなった ため、#今週の活動終了後/今月末 をもちまして脱退（活動辞退）させていただきたく存じます。\n\nこれまで一緒に #活動内容 を楽しめて本当に充実していましたし、たくさんサポートしていただき感謝しかありません。\n急な申し出となりメンバーの皆様にはご迷惑をおかけして申し訳ありませんが、#後任が決まるまでは参加可能です/最後まで責任を持って対応します。\n\n今まで本当にありがとうございました！皆様の今後の活動を応援しております。'
          },
          {
            label: '幹事・役員の辞退',
            text: '#相手の名前 #さん/皆様、お疲れ様です！#自分の名前 です。\n\n#幹事/役員/イベント運営担当 の件でご相談いただきありがとうございます。\n\nお声がけいただいたのは大変ありがたいのですが、現在 #仕事や家庭の事情で平日の時間がほとんど取れず/他に抱えている予定が立て込んでおり、責任を持ってお引き受けすることが難しい状況です。\n\n中途半端な形でお引き受けするとかえって皆様にご迷惑をおかけしてしまうため、大変心苦しいのですが、今回は辞退させていただけますでしょうか。\n\n#当日のちょっとしたお手伝い程度であれば協力できますので/通常参加として盛り上げられればと思いますので、何卒ご理解いただけますと幸いです。'
          },
          {
            label: '支払超過の行き違い確認',
            text: '件名：【ご確認】#請求件名 のご入金状況について\n\n#取引先会社名・相手の名前 #様/さん\n\nいつも大変お世話になっております。\n#任意[#自社名 の ]#自分の氏名 でございます。\n\n#請求日 にお送りいたしました「#請求件名（#請求金額[桁] 円）」につきまして、お支払い期日である #支払期日 を経過しておりますが、本日時点で当方にてご入金の確認が取れておりません。\n\n行き違いで既にお手続きを完了されておりましたら、誠に申し訳ございません。\n今一度、お振込み状況をご確認いただけますでしょうか。\n\nなお、万が一お支払いに遅れが生じる場合やご不明点がございます場合は、#回答期限 までにご連絡いただけますと幸いです。\nお忙しいところ恐縮ではございますが、ご確認のほどよろしくお願い申し上げます。'
          },
          {
            label: 'マルチ勧誘の完結断り',
            text: '#相手の名前 誘ってくれてありがとう！\n\nせっかく声をかけてくれたのに申し訳ないんだけど、#投資やビジネスの話/セミナーへの参加/商品の購入や紹介 については、自分の中で「一切やらない・参加しない」って決めているんだ。\n\n#相手の名前 のことは大事に思ってるし、普通に #ご飯に行ったり/趣味の話をしたり するのはこれからも大歓迎なんだけど、この件に関しては本当に気持ちが変わらないから、今後は誘わなくて大丈夫だよ！\n\nはっきり断る形になってごめんね。また落ち着いたら普通に遊ぼう！'
          },
          {
            label: 'やめてほしいこと伝達',
            text: '#恋人の名前 へ\n\nちょっとだけ、これからの私たちのために落ち着いて聞いてほしいことがあります。\n\n#恋人の名前 のことは大事に思っているし、これからも仲良くいたいからこそ、我慢して溜め込む前に正直に伝えるね。\n\n最近、#連絡が丸一日途絶えること/きつい言い方をされること があると、正直すごく #寂しい気持ちになる/しんどくて余裕がなくなってしまう んだ。\n\n責めたいわけじゃなくて、お互い気持ちよく一緒にいるために、#忙しい時は一言だけ連絡する/言葉遣いを少し気をつける ようにしてもらえるとすごく助かります。\n\n#恋人の名前 の意見も聞きたいから、時間がある時に落ち着いて話そうね。'
          },
          {
            label: '別れ・距離を置く連絡',
            text: '#恋人の名前 へ\n\n急な連絡になってごめんね。\nずっと自分なりに考えていたことなんだけど、今後の私たちの関係について正直に伝えさせてください。\n\nこれまで一緒に過ごした時間や、#恋人の名前 がしてくれたことには本当に感謝しています。\nただ、最近 #価値観や将来の方向性の違いを感じるようになり/自分の気持ちや生活のバランスを保つのが難しくなってしまい、これ以上恋人として関係を続けていくことが難しいと感じています。\n\n曖昧なままにしておくのは #恋人の名前 に対して不誠実だと思うので、#お別れしたいと思っています/一度しっかり距離を置きたいと思っています。\n\n急な話で驚かせてごめんね。もし#直接/電話で/直接または電話で 話す時間が必要なら、#希望日時 に時間を作るので教えてください。\n\n今まで本当にありがとう。'
          }
        ]
      }
    ];
    // === PRESET_TABS_END ===
  }

  var TUTORIAL_STEPS = [
    {
      step: 1,
      category: 'はじめの一歩',
      title: '1. 名前を入れてあいさつ',
      subtitle: '#のうしろに言葉を書くだけで入力欄が完成！時間に合わせてあいさつも変わるよ',
      tags: ['#相手の名前', '#用件', '#挨拶[カジュアル]'],
      tips: '文章の中に「#相手の名前 」のように # をつけると、そこが入力欄（ジェム）になります。#挨拶[カジュアル] は朝・昼・夜に合わせて「おはよう！」「こんにちは！」「こんばんは！」へ自動で変わります。',
      mission: '「お手本を自動入力」を押すか、#相手の名前 に友達の名前を入れて、下の完成文がすぐ変わるのを見てみよう！',
      template: '#相手の名前 へ\n#挨拶[カジュアル]\n今日の#用件 だけど、楽しみにしてるよ！\nまたあとで連絡するね！',
      sampleValues: {
        相手の名前: 'れん',
        用件: '放課後のゲーム'
      }
    },
    {
      step: 2,
      category: 'えらぶ',
      title: '2. ボタンで1つ＆複数えらぶ',
      subtitle: '毎回打たなくても、ボタンをポンポン押すだけで文章が組み立てられるよ',
      tags: ['#A/B/C', '#複数[A/B/C]', '#複数[...][、]'],
      tips: '「/」でつなぐと1つ選ぶボタンに、#複数[...] で囲むといくつでも選べるチェックボタンになります。うしろに [、] を付けるとつなぎ文字も変えられます。',
      mission: '「やりたいこと」を2〜3個タップして、完成文に「・」で自動的につながるのを見てみよう！',
      template: '【休日の予定メモ】\n#相手の名前 へ！今週の予定を決めよう〜\n・やりたいこと：#複数[ゲーム/カラオケ/カフェ/買い物/映画]\n・持ち物：#複数[スマホ/充電器/イヤホン/飲み物][、]\n・集まる時間：#お昼ごろ/放課後すぐ/夕方から',
      sampleValues: {
        相手の名前: 'ゆい',
        '複数:ゲーム/カラオケ/カフェ/買い物/映画': ['ゲーム', 'カラオケ'],
        '複数:スマホ/充電器/イヤホン/飲み物': ['スマホ', '充電器'],
        'お昼ごろ/放課後すぐ/夕方から': 'お昼ごろ'
      }
    },
    {
      step: 3,
      category: '出し分け',
      title: '3. 空欄なら消える＆条件で変化',
      subtitle: '書かなかった行を自動で消したり、選んだ答えに合わせて文章を出せるよ',
      tags: ['#任意[...]', '#条件[#ジェム=値:文章]'],
      tips: '#任意[・ひとこと：#メモ] は中身が空っぽなら行ごとスッキリ消えます。#条件[...] は特定のボタンを選んだときだけ特別なメッセージを出せます。',
      mission: '天気を「晴れ」↔「雨」に切り替えて傘メッセージが出入りする動きと、「メモ」を消したときの動きを試してみよう！',
      template: '【今日のおでかけ連絡】\n・行く場所：#場所\n・天気：#晴れ/くもり/雨\n#条件[#晴れ/くもり/雨=雨:※雨が降りそうだから、折りたたみ傘を持ってきてね！]\n#任意[・ひとこと：#メモ]\n気をつけて来てね！',
      sampleValues: {
        場所: '駅前ショッピングモール',
        '晴れ/くもり/雨': '雨',
        メモ: '10分くらい早めに着く予定だよ'
      }
    },
    {
      step: 4,
      category: '日づけ・時間',
      title: '4. 〇分後や何日間かを自動計算',
      subtitle: '待ち合わせの30分後や、旅行・合宿の日数、遊ぶ時間をぜんぶ自動で計算！',
      tags: ['#今日1[M/D(W)]', '#今日2-#今日1[+1]', '#時刻+30', '#〇〇時1-#〇〇時2'],
      tips: '#時刻+30 は出発時刻から30分後を自動で出します。#今日2-#今日1[+1] は最初と最後の日をふくめた日数、#〇〇時1-#〇〇時2 は時間の長さを計算します。',
      mission: '「出発時刻」や「時間選択」を変えて、到着よそう時刻や遊ぶ時間がパッと変わるのを試してみよう！',
      template: '【イベント・合宿スケジュール】\n・期間：#今日1[M/D(W)] 〜 #今日2[M/D(W)]（計 #今日2-#今日1[+1]）\n・出発：#時刻 → 到着よそう（30分後）：#時刻+30\n・遊ぶ時間：#〇〇時1 〜 #〇〇時2（計 #〇〇時1-#〇〇時2）',
      sampleValues: {
        今日1: '2026-12-11',
        今日2: '2026-12-13',
        時刻: '14:45',
        '〇〇時1': '10',
        '〇〇時2': '13'
      }
    },
    {
      step: 5,
      category: 'けいさん',
      title: '5. 買い出し＆みんなでワリカン',
      subtitle: '−/＋ボタンで個数や人数を変えるだけ！消費税も1人あたりの金額も自動計算',
      tags: ['#個数[数:4]', '#単価*#個数=#小計[桁]', '#小計=#消費税[軽減,桁]', '#合計/#人数[0,桁]'],
      tips: '[数:4] を付けると「−/＋」ボタン付きの数字欄になります。=#小計[桁] のように計算結果を記憶させて、次の消費税（食品は軽減8%）やワリカンへつなげられます。',
      mission: '「#個数」や「#人数」の「＋」「−」ボタンを押して、小計・消費税・1人あたりの金額が一気に変わるのを体感しよう！',
      template: '【打ち上げ・お菓子買い出しメモ】\n・買うもの：#商品名（1個 #単価[桁] 円 × #個数[数:4] 個）\n・小計：#単価*#個数=#小計[桁] 円\n・消費税（食品8%）：#小計=#消費税[軽減,桁] 円 → 税額 #消費税[桁] 円\n・合計（袋代 #袋代[数:100] 円こみ）：#小計+#消費税+#袋代=#合計[桁] 円\n・1人あたり（#人数[数:3] 人でワリカン）：#合計/#人数[0,桁] 円',
      sampleValues: {
        商品名: 'パーティーお菓子セット',
        単価: '800',
        個数: '4',
        袋代: '100',
        人数: '3'
      }
    },
    {
      step: 6,
      category: 'SNS・場所',
      title: '6. SNSハッシュタグ＆現在地',
      subtitle: 'SNSの「#タグ」をそのまま残すワザと、集合場所の地図URLづくりを体験！',
      tags: ['##ハッシュタグ', '###推し名', '#現在地'],
      tips: 'SNS用のハッシュタグをそのまま文字として残したいときは「##」と2つ重ねます。「###推し名」と書くと、入力した名前の前に自動で「#」が付きます。',
      mission: '「#推し名」に好きなキャラやアーティスト名を入れたり、「地図URL」ボタンを押してリンクが作られるのを試してみよう！',
      template: '今日は#場所 で#イベント名 に参加してきた！\n集合・目印：#現在地\n感想：#最高だった/また行きたい/神回すぎた ！\n\n##推し活レポ ###推し名',
      sampleValues: {
        場所: 'さいたまスーパーアリーナ',
        イベント名: '冬ライブ2026',
        現在地: 'さいたま新都心駅 改札前',
        '最高だった/また行きたい/神回すぎた': '最高だった',
        推し名: 'スターライト'
      }
    },
    {
      step: 7,
      category: '大人ワザ',
      title: '7. 会社名・営業日（ステップアップ）',
      subtitle: 'バイト先や職場体験、将来のメールで使える「ちょっと大人な便利ワザ」',
      tags: ['#法人格', '#挨拶[社外]', '#今日+3営業日', '#今月末'],
      tips: '#法人格 は「株式会社」などを会社名の前（前株）にするか後ろ（後株）にするかボタン1つで切り替えられます。#今日+3営業日 は土日を自動で飛ばして日付を計算します。',
      mission: '「お手本を自動入力」を押したあと、「後株（〇〇株式会社）」を押して会社名の並びが変わるのを試してみよう！',
      template: '#法人格 #会社名\n#相手の名前 様\n\n#挨拶[社外]\n#用件 についてご連絡いたします。\n・お返事の目安（土日をのぞく3日後）：#今日+3営業日[M/D(W)]\n・今月のしめきり（今月末）：#今月末[YYYY/MM/DD(W)]\nよろしくお願いいたします。',
      sampleValues: {
        法人格: '株式会社',
        __corpPos: 'before',
        会社名: 'みらい工房',
        相手の名前: '佐藤',
        用件: '職場体験のお礼と日程確認'
      }
    },
    {
      step: 8,
      category: 'じゆうに作る',
      title: '8. 自分の座文を作って保存！',
      subtitle: '予約ジェム全38種を組み合わせて、自分だけのオリジナル座文を作ってみよう',
      tags: ['#挨拶[カジュアル]', '#現在地', '予約ジェム一覧'],
      tips: '下の編集枠を自由に書き換えてOK！「予約ジェム一覧（全38種）」から気になるジェムをタップで追加できます。できたら「マイ座文に追加」で保存していつでも使えるよ！',
      mission: '好きな文章にアレンジして、「できあがった文章をコピーしてみる」や「マイ座文に追加」を試してみよう！',
      openEditByDefault: true,
      template: '#相手の名前 へ\n#挨拶[カジュアル] 今日（#今日[M/D(W)]）の連絡だよ。\n・今の気分：#元気/ねむい/ワクワク\n・集合場所：#現在地\n#任意[・ひとこと：#メモ]\nまたあとでね！',
      sampleValues: {
        相手の名前: 'はるき',
        '元気/ねむい/ワクワク': 'ワクワク',
        現在地: '駅前の本屋さん前',
        メモ: '着いたら連絡するね！'
      }
    }
  ];

  function sanitizeSlot(raw) {
    if (!raw || typeof raw !== 'object') {
      return createEmptySlot();
    }
    return {
      label: String(raw.label || '').slice(0, MAX_SLOT_LABEL),
      text: String(raw.text || '').slice(0, MAX_SLOT_TEXT)
    };
  }

  function sanitizeTab(raw, idx) {
    var fallbackId = 'mytab-' + (idx + 1) + '-' + Date.now();
    var id = raw && typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : fallbackId;
    var name = raw && typeof raw.name === 'string' && raw.name.trim()
      ? raw.name.trim().slice(0, MAX_TAB_NAME)
      : 'マイタブ' + (idx + 1);
    var rawSlots = raw && Array.isArray(raw.slots) ? raw.slots : [];
    var slots = [];
    for (var i = 0; i < SLOTS_PER_TAB; i++) {
      slots.push(sanitizeSlot(rawSlots[i]));
    }
    return { id: id, name: name, isPreset: false, slots: slots };
  }

  function sanitizeTabs(rawTabs) {
    if (!Array.isArray(rawTabs) || rawTabs.length === 0) {
      return createDefaultMyTabs();
    }
    // If legacy storage contains ONLY untouched default tabs (id starts with tab-default-),
    // start My Tabs cleanly so they don't duplicate the immutable Preset Tabs.
    var allLegacyDefaults = rawTabs.every(function (t) {
      return t && typeof t.id === 'string' && t.id.indexOf('tab-default-') === 0;
    });
    if (allLegacyDefaults) {
      return createDefaultMyTabs();
    }
    var list = [];
    var seenIds = Object.create(null);
    var limit = Math.min(rawTabs.length, MAX_TABS);
    for (var i = 0; i < limit; i++) {
      var tab = sanitizeTab(rawTabs[i], i);
      if (seenIds[tab.id]) {
        tab.id = tab.id + '-' + i;
      }
      seenIds[tab.id] = true;
      list.push(tab);
    }
    return list;
  }

  function sanitizeVarHistory(raw) {
    var out = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return out;
    }
    var keys = Object.keys(raw);
    var startIdx = keys.length > MAX_HISTORY_KEYS ? keys.length - MAX_HISTORY_KEYS : 0;
    for (var i = startIdx; i < keys.length; i++) {
      var k = keys[i];
      var arr = raw[k];
      if (!Array.isArray(arr)) continue;
      var dedup = [];
      for (var j = 0; j < arr.length; j++) {
        var val = String(arr[j] || '').trim();
        if (val && dedup.indexOf(val) === -1) {
          dedup.push(val);
        }
        if (dedup.length >= MAX_HISTORY) break;
      }
      if (dedup.length > 0) {
        out[k] = dedup;
      }
    }
    return out;
  }

  function sanitizeExtModules(raw) {
    var base = createDefaultExtModules();
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return base;
    }
    var names = ['module1', 'module2', 'module3'];
    for (var i = 0; i < names.length; i++) {
      var key = names[i];
      var mod = raw[key];
      if (mod && typeof mod === 'object' && !Array.isArray(mod)) {
        base[key] = {
          type: typeof mod.type === 'string' ? mod.type : '',
          enabled: Boolean(mod.enabled),
          config: mod.config && typeof mod.config === 'object' && !Array.isArray(mod.config) ? mod.config : {},
          items: Array.isArray(mod.items) ? mod.items : []
        };
      }
    }
    return base;
  }

  function loadAll(storage) {
    var presetTabs = getPresetTabs();
    var myTabs = sanitizeTabs(storage.get(STORAGE_KEYS.tabs, null));
    var rawActive = storage.getRaw ? storage.getRaw(STORAGE_KEYS.activeTab, '') : storage.get(STORAGE_KEYS.activeTab, '');
    var cleanedActive = String(rawActive || '').replace(/^"|"$/g, '');
    var rawScope = storage.getRaw ? storage.getRaw(STORAGE_KEYS.activeScope, '') : storage.get(STORAGE_KEYS.activeScope, '');
    var activeScope = String(rawScope || '').replace(/^"|"$/g, '') === 'my' ? 'my' : 'preset';

    var activePresetTabId = presetTabs[0].id;
    var activeMyTabId = myTabs[0].id;
    if (presetTabs.some(function (t) { return t.id === cleanedActive; })) {
      activePresetTabId = cleanedActive;
    } else if (myTabs.some(function (t) { return t.id === cleanedActive; })) {
      activeMyTabId = cleanedActive;
    }

    var varHistory = sanitizeVarHistory(storage.get(STORAGE_KEYS.varHistory, {}));
    var extModules = sanitizeExtModules(storage.get(STORAGE_KEYS.extModules, null));

    return {
      presetTabs: presetTabs,
      myTabs: myTabs,
      tabs: myTabs,
      activeScope: activeScope,
      activePresetTabId: activePresetTabId,
      activeMyTabId: activeMyTabId,
      activeTabId: activeScope === 'my' ? activeMyTabId : activePresetTabId,
      varHistory: varHistory,
      extModules: extModules
    };
  }

  function saveAll(storage, state) {
    var myTabs = Array.isArray(state.myTabs) ? state.myTabs : (Array.isArray(state.tabs) ? state.tabs : createDefaultMyTabs());
    storage.set(STORAGE_KEYS.tabs, myTabs);
    var activeId = state.activeScope === 'my' ? (state.activeMyTabId || myTabs[0].id) : (state.activePresetTabId || 'preset-1');
    if (storage.setRaw) {
      storage.setRaw(STORAGE_KEYS.activeTab, activeId);
      storage.setRaw(STORAGE_KEYS.activeScope, state.activeScope === 'my' ? 'my' : 'preset');
    } else {
      storage.set(STORAGE_KEYS.activeTab, activeId);
      storage.set(STORAGE_KEYS.activeScope, state.activeScope === 'my' ? 'my' : 'preset');
    }
    storage.set(STORAGE_KEYS.varHistory, state.varHistory);
    storage.set(STORAGE_KEYS.extModules, state.extModules);
  }

  function addTab(tabs, name, maxTabs) {
    var limit = typeof maxTabs === 'number' && maxTabs > 0 ? Math.min(maxTabs, MAX_TABS) : MAX_TABS;
    if (tabs.length >= limit) {
      var needsUpgrade = limit < MAX_TABS;
      return {
        ok: false,
        requiresUpgrade: needsUpgrade,
        error: needsUpgrade
          ? '現在のプランではマイタブは' + limit + 'タブまでです。Proプラン（準備中）で最大' + MAX_TABS + 'タブまで拡張できます。'
          : 'タブは最大' + MAX_TABS + '個までです。',
        tabs: tabs
      };
    }
    var trimmed = String(name || '').trim().slice(0, MAX_TAB_NAME);
    if (!trimmed) {
      return { ok: false, error: 'タブ名を入力してください。', tabs: tabs };
    }
    var slots = [];
    for (var i = 0; i < SLOTS_PER_TAB; i++) {
      slots.push(createEmptySlot());
    }
    var newTab = {
      id: 'tab-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
      name: trimmed,
      isPreset: false,
      slots: slots
    };
    return { ok: true, tab: newTab, tabs: tabs.concat([newTab]) };
  }

  function renameTab(tabs, tabId, newName) {
    var trimmed = String(newName || '').trim().slice(0, MAX_TAB_NAME);
    if (!trimmed) {
      return { ok: false, error: 'タブ名を入力してください。', tabs: tabs };
    }
    var updated = tabs.map(function (t) {
      return t.id === tabId ? { id: t.id, name: trimmed, slots: t.slots } : t;
    });
    return { ok: true, tabs: updated };
  }

  function moveTab(tabs, tabId, direction) {
    var idx = -1;
    for (var i = 0; i < tabs.length; i++) {
      if (tabs[i].id === tabId) {
        idx = i;
        break;
      }
    }
    if (idx === -1) return tabs;
    var targetIdx = direction < 0 ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= tabs.length) return tabs;
    var copy = tabs.slice();
    var tmp = copy[idx];
    copy[idx] = copy[targetIdx];
    copy[targetIdx] = tmp;
    return copy;
  }

  function deleteTab(tabs, tabId) {
    if (tabs.length <= 1) {
      return { ok: false, error: '最低1つのタブが必要です。', tabs: tabs };
    }
    var remaining = tabs.filter(function (t) {
      return t.id !== tabId;
    });
    return { ok: true, tabs: remaining };
  }

  function updateSlot(tabs, tabId, slotIdx, label, text) {
    if (slotIdx < 0 || slotIdx >= SLOTS_PER_TAB) return tabs;
    return tabs.map(function (t) {
      if (t.id !== tabId) return t;
      var nextSlots = t.slots.slice();
      nextSlots[slotIdx] = {
        label: String(label || '').trim().slice(0, MAX_SLOT_LABEL),
        text: String(text || '').slice(0, MAX_SLOT_TEXT)
      };
      return { id: t.id, name: t.name, slots: nextSlots };
    });
  }

  function swapSlots(tabs, tabId, fromIdx, toIdx) {
    if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0 || fromIdx >= SLOTS_PER_TAB || toIdx >= SLOTS_PER_TAB) {
      return tabs;
    }
    return tabs.map(function (t) {
      if (t.id !== tabId) return t;
      var nextSlots = t.slots.slice();
      var tmp = nextSlots[fromIdx];
      nextSlots[fromIdx] = nextSlots[toIdx];
      nextSlots[toIdx] = tmp;
      return { id: t.id, name: t.name, slots: nextSlots };
    });
  }

  function recordHistory(varHistory, fieldValues) {
    var next = sanitizeVarHistory(varHistory);
    var keys = Object.keys(fieldValues || {});
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      if (k.indexOf('__') === 0) continue;
      var val = String(fieldValues[k] || '').trim();
      if (!val || val.length > 80) continue;
      var list = Array.isArray(next[k]) ? next[k].slice() : [];
      var existing = list.indexOf(val);
      if (existing !== -1) {
        list.splice(existing, 1);
      }
      list.unshift(val);
      if (Object.prototype.hasOwnProperty.call(next, k)) {
        delete next[k];
      }
      next[k] = list.slice(0, MAX_HISTORY);
    }
    var allKeys = Object.keys(next);
    if (allKeys.length > MAX_HISTORY_KEYS) {
      var dropCount = allKeys.length - MAX_HISTORY_KEYS;
      for (var d = 0; d < dropCount; d++) {
        delete next[allKeys[d]];
      }
    }
    return next;
  }

  function findFirstEmptySlot(tabs, preferredTabId) {
    var ordered = [];
    for (var i = 0; i < tabs.length; i++) {
      if (tabs[i].id === preferredTabId) ordered.unshift(tabs[i]);
      else ordered.push(tabs[i]);
    }
    for (var t = 0; t < ordered.length; t++) {
      for (var s = 0; s < ordered[t].slots.length; s++) {
        var slot = ordered[t].slots[s];
        if (!slot.label && !slot.text) {
          return { tabId: ordered[t].id, tabName: ordered[t].name, slotIdx: s };
        }
      }
    }
    return null;
  }

  function searchSlots(tabs, query) {
    var q = String(query || '').trim().toLowerCase();
    if (!q) return [];
    var hits = [];
    var list = Array.isArray(tabs) ? tabs : [];
    for (var t = 0; t < list.length; t++) {
      var tab = list[t];
      var tabMatch = String(tab.name || '').toLowerCase().indexOf(q) !== -1;
      var slots = Array.isArray(tab.slots) ? tab.slots : [];
      for (var s = 0; s < slots.length; s++) {
        var slot = slots[s];
        if (!slot || (!slot.label && !slot.text)) continue;
        var labelMatch = String(slot.label || '').toLowerCase().indexOf(q) !== -1;
        var textMatch = String(slot.text || '').toLowerCase().indexOf(q) !== -1;
        if (tabMatch || labelMatch || textMatch) {
          hits.push({
            tabId: tab.id,
            tabName: tab.name,
            slotIdx: s,
            slot: slot
          });
        }
      }
    }
    return hits;
  }

  function saveCopyToMyTabs(myTabs, preferredTabId, label, text, maxTabs) {
    var limit = typeof maxTabs === 'number' && maxTabs > 0 ? Math.min(maxTabs, MAX_TABS) : MAX_TABS;
    var list = Array.isArray(myTabs) && myTabs.length > 0 ? myTabs : createDefaultMyTabs();
    var target = findFirstEmptySlot(list, preferredTabId);
    var nextTabs = list;
    if (!target) {
      if (nextTabs.length >= limit) {
        var needsUpgrade = limit < MAX_TABS;
        return {
          ok: false,
          requiresUpgrade: needsUpgrade,
          error: needsUpgrade
            ? '無料プランのマイタブは' + limit + 'タブ（' + (limit * SLOTS_PER_TAB) + '枠）までです。不要なスロットを整理するか、Proプラン（準備中）でタブ枠を増やせます。'
            : 'マイタブの空きスロットがありません（最大' + MAX_TABS + 'タブ）。不要なスロットやマイタブを整理してください。',
          myTabs: list
        };
      }
      var added = addTab(nextTabs, 'マイタブ' + (nextTabs.length + 1), limit);
      if (!added.ok) {
        return { ok: false, requiresUpgrade: Boolean(added.requiresUpgrade), error: added.error, myTabs: list };
      }
      nextTabs = added.tabs;
      target = { tabId: added.tab.id, tabName: added.tab.name, slotIdx: 0 };
    }

    var updated = updateSlot(nextTabs, target.tabId, target.slotIdx, label, text);
    return {
      ok: true,
      myTabs: updated,
      tabId: target.tabId,
      tabName: target.tabName,
      slotIdx: target.slotIdx
    };
  }

  function searchAllSlots(presetTabs, myTabs, query) {
    var q = String(query || '').trim().toLowerCase();
    if (!q) return [];
    var presetHits = searchSlots(presetTabs, q).map(function (h) {
      h.scope = 'preset';
      return h;
    });
    var myHits = searchSlots(myTabs, q).map(function (h) {
      h.scope = 'my';
      return h;
    });
    return myHits.concat(presetHits);
  }

  function resetMyTabs(storage, currentState) {
    var freshMyTabs = createDefaultMyTabs();
    var presetTabs = getPresetTabs();
    var nextState = {
      presetTabs: presetTabs,
      myTabs: freshMyTabs,
      tabs: freshMyTabs,
      activeScope: 'preset',
      activePresetTabId: presetTabs[0].id,
      activeMyTabId: freshMyTabs[0].id,
      activeTabId: presetTabs[0].id,
      varHistory: currentState && currentState.varHistory ? sanitizeVarHistory(currentState.varHistory) : {},
      extModules: currentState && currentState.extModules ? sanitizeExtModules(currentState.extModules) : createDefaultExtModules()
    };
    if (storage) {
      saveAll(storage, nextState);
    }
    return nextState;
  }

  function clearVarHistory(storage, currentState) {
    var presetTabs = currentState && Array.isArray(currentState.presetTabs) ? currentState.presetTabs : getPresetTabs();
    var myTabs = currentState && Array.isArray(currentState.myTabs) ? currentState.myTabs : createDefaultMyTabs();
    var nextState = {
      presetTabs: presetTabs,
      myTabs: myTabs,
      tabs: myTabs,
      activeScope: currentState && currentState.activeScope === 'my' ? 'my' : 'preset',
      activePresetTabId: currentState && currentState.activePresetTabId ? currentState.activePresetTabId : presetTabs[0].id,
      activeMyTabId: currentState && currentState.activeMyTabId ? currentState.activeMyTabId : myTabs[0].id,
      activeTabId: currentState && currentState.activeTabId ? currentState.activeTabId : presetTabs[0].id,
      varHistory: {},
      extModules: currentState && currentState.extModules ? sanitizeExtModules(currentState.extModules) : createDefaultExtModules()
    };
    if (storage) {
      saveAll(storage, nextState);
    }
    return nextState;
  }

  root.TemplatesStore = {
    STORAGE_KEYS: STORAGE_KEYS,
    MAX_TABS: MAX_TABS,
    SLOTS_PER_TAB: SLOTS_PER_TAB,
    MAX_TAB_NAME: MAX_TAB_NAME,
    MAX_SLOT_LABEL: MAX_SLOT_LABEL,
    MAX_SLOT_TEXT: MAX_SLOT_TEXT,
    MAX_HISTORY: MAX_HISTORY,
    MAX_HISTORY_KEYS: MAX_HISTORY_KEYS,
    TUTORIAL_STEPS: TUTORIAL_STEPS,
    createEmptySlot: createEmptySlot,
    createDefaultTabs: createDefaultTabs,
    getPresetTabs: getPresetTabs,
    createDefaultMyTabs: createDefaultMyTabs,
    createDefaultExtModules: createDefaultExtModules,
    sanitizeTabs: sanitizeTabs,
    sanitizeVarHistory: sanitizeVarHistory,
    sanitizeExtModules: sanitizeExtModules,
    loadAll: loadAll,
    saveAll: saveAll,
    addTab: addTab,
    renameTab: renameTab,
    moveTab: moveTab,
    deleteTab: deleteTab,
    updateSlot: updateSlot,
    swapSlots: swapSlots,
    recordHistory: recordHistory,
    findFirstEmptySlot: findFirstEmptySlot,
    saveCopyToMyTabs: saveCopyToMyTabs,
    searchSlots: searchSlots,
    searchAllSlots: searchAllSlots,
    resetToDefaults: resetMyTabs,
    resetMyTabs: resetMyTabs,
    clearVarHistory: clearVarHistory
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
