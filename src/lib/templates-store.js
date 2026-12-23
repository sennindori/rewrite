(function (root) {
  'use strict';

  var STORAGE_KEYS = {
    tabs: 'ht_tabs_data_v1',
    activeTab: 'ht_active_tab_v1',
    activeScope: 'ht_active_scope_v1',
    varHistory: 'ht_var_history_v1',
    extModules: 'ht_ext_modules_v1',
    favorites: 'ht_favorites_v1'
  };

  var MAX_TABS = 10;
  var SLOTS_PER_TAB = 20;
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
            label: '日程調整（3候補）',
            text: '#相手名 様\n\nいつもお世話になっております。#自分の名前 です。\n#件名 につきまして、お打ち合わせの日程を調整させていただけますでしょうか。\n\n【候補日時（所要時間：#所要時間(30分|60分|90分) 程度）】\n・第1候補：#候補日1 #時間1\n・第2候補：#候補日2 #時間2\n・第3候補：#候補日3 #時間3\n\n【実施形式】#形式(オンライン|貴社訪問|弊社来社|電話)\n\n上記でご都合のよろしい日時をお知らせください。\n難しい場合は、ご都合の良い候補日をいくつかいただけますと幸いです。\nよろしくお願いいたします。'
          },
          {
            label: '会議アジェンダ・招集',
            text: '関係各位\n\nお疲れ様です。#自分の名前 です。\n次回「#会議名」の詳細をご案内いたします。\n\n■ 日時：#今日[M/D(W)] #開始時刻 〜 #終了時刻\n■ 場所：#場所またはURL\n■ アジェンダ：\n1. #議題1\n2. #議題2\n3. #議題3\n\n■ 事前確認：#事前準備(特になし|資料に目を通してください|進捗を共有ください)\n\nお忙しいところ恐縮ですが、よろしくお願いいたします。'
          },
          {
            label: '議事録・ネクストアクション',
            text: '関係各位\n\nお疲れ様です。#自分の名前 です。\n本日（#今日[M/D(W)]）実施した「#会議名」の要点を共有いたします。\n\n【決定事項】\n・#決定事項1\n・#決定事項2\n\n【ネクストアクション】\n・#タスク1（担当：#担当1 ／ 期限：#期限1）\n・#タスク2（担当：#担当2 ／ 期限：#期限2）\n\n【次回予定】#次回日時(別途調整|来週同曜日同時刻)\n\n認識に相違や漏れがありましたらお知らせください。'
          },
          {
            label: 'リマインド・進捗確認',
            text: '#相手名 様\n\nいつもお世話になっております。#自分の名前 です。\n先日お願いいたしました「#依頼内容」について、その後の進捗はいかがでしょうか。\n\n#期限(本日中|明日中|今週中) までに #対応内容(ご返信|ご提出|ご確認) いただけますと大変助かります。\nもし不明点や進めづらい点があれば、いつでもご相談ください。\n\nなお、本連絡と行き違いですでにご対応済みでしたらご容赦ください。\nよろしくお願いいたします。'
          },
          {
            label: '見積・請求書送付',
            text: '#相手名 様\n\nいつもお世話になっております。#自分の名前 です。\n「#案件名」の #書類種別(お見積書|ご請求書) をお送りいたします。\n\n■ 税抜金額：#税抜金額[数:10000] 円（消費税10%：#税抜金額=#消費税[桁] 円）\n■ 税込合計：#税抜金額+#消費税[桁] 円\n■ #期日種別(有効期限|お振込期日)：#期日\n\nご確認のうえ、ご不明な点がございましたらお知らせください。\n引き続きよろしくお願いいたします。'
          },
          {
            label: '書類・データ送付',
            text: '#相手名 様\n\nいつもお世話になっております。#自分の名前 です。\n「#ファイル名」をお送りいたします。\n\n【ご確認いただきたい点】\n・#確認ポイント\n\n恐れ入りますが、#返信期限 までにご確認・ご返信いただけますと幸いです。\nよろしくお願いいたします。'
          },
          {
            label: 'お礼・フォローアップ',
            text: '#相手名 様\n\n本日はお忙しい中、#機会(お打ち合わせ|ご面談|ご相談) のお時間をいただき誠にありがとうございました。\n#自分の名前 です。\n\nお話いただいた「#話題ポイント」について、さっそく #次の対応(社内で検討し改めてご連絡いたします|資料をまとめてお送りいたします|準備を進めてまいります) 。\n\n引き続きどうぞよろしくお願いいたします。'
          },
          {
            label: '欠勤・遅刻・早退連絡',
            text: '#宛先(お疲れ様です|おはようございます) 。#自分の名前 です。\n\n申し訳ありませんが、#理由(体調不良|電車遅延|家庭の急用|通院) のため、本日（#今日[M/D(W)]）は #区分(お休みをいただきます|遅刻いたします|早退させていただきます) 。\n\n■ 予定：#予定詳細(終日休養|午前休・午後出社|1時間ほど遅刻|早退予定)\n■ 引き継ぎ・急ぎの件：#引き継ぎ(特になし|チャット対応可|チームへ引き継ぎ済み)\n\nご迷惑をおかけして申し訳ございません。よろしくお願いいたします。'
          },
          {
            label: '有給・休暇と引き継ぎ',
            text: '関係各位\n\nお疲れ様です。#自分の名前 です。\n誠に勝手ながら、下記日程にて休暇をいただきます。\n\n■ 期間：#開始日 〜 #終了日\n■ 緊急連絡：#緊急対応(急ぎの件は代理担当へ|緊急時のみチャット可)\n■ 代理担当：#代理担当者\n\nご不便をおかけいたしますが、よろしくお願いいたします。'
          },
          {
            label: '不在・折り返し対応メモ',
            text: '#宛先 さん\n\nお疲れ様です。#自分の名前 です。\n#時刻 頃に #相手会社名 の #相手名 様よりお電話がありました。\n\n■ ご用件：#用件\n■ ご対応：#対応希望(折り返し希望|再度お電話あり|伝言のみ)\n■ 連絡先：#電話番号\n■ 緊急度：#緊急度(至急|本日中|通常)\n\nよろしくお願いいたします。'
          },
          {
            label: '担当者変更・引き継ぎ挨拶',
            text: '#相手名 様\n\nいつも大変お世話になっております。#自分の名前 です。\nこのたび #切替日 をもちまして、#案件名 の担当を #後任者名 へ引き継ぐこととなりました。\n\nこれまでのご厚情に心より御礼申し上げます。\n引き継ぎ事項は漏れなく共有しておりますので、今後は #後任者名 までご連絡いただけますと幸いです。\n引き続き変わらぬご愛顧を賜りますようお願い申し上げます。'
          },
          {
            label: '',
            text: ''
          },
          {
            label: '',
            text: ''
          },
          {
            label: '',
            text: ''
          },
          {
            label: '',
            text: ''
          },
          {
            label: '',
            text: ''
          },
          {
            label: '',
            text: ''
          },
          {
            label: '',
            text: ''
          },
          {
            label: '',
            text: ''
          },
          {
            label: '',
            text: ''
          }
        ]
      },
      {
        id: 'tab-default-2',
        name: 'バイト・現場',
        slots: [
          {
            label: 'シフト希望提出',
            text: '#宛先(店長|シフト担当の方)\n\nお疲れ様です。#自分の名前 です。\n#対象期間 のシフト希望を提出いたします。\n\n【出勤できる日・時間】\n・#希望1\n・#希望2\n・#希望3\n\n■ 備考：#備考(週3〜4日希望|土日どちらでも可|早番希望|遅番希望|特になし)\n\nよろしくお願いいたします。'
          },
          {
            label: 'シフト交代・代打お願い',
            text: '#宛先(みなさん|相手名さん)\n\nお疲れ様です！#自分の名前 です。\n急なお願いで本当に申し訳ないのですが、以下のシフトを代わっていただける方を探しています。\n\n■ 日時：#今日[M/D(W)] #開始時刻 〜 #終了時刻\n■ ポジション：#持ち場(ホール|キッチン|レジ|品出し|全体)\n■ 理由：#理由(急用|体調不良|学校行事|家庭の事情)\n\nもし都合がつく方がいれば、ぜひご連絡いただけると助かります！\nお礼に別の日の代打もいつでも引き受けます。よろしくお願いいたします。'
          },
          {
            label: '遅刻・電車遅延連絡',
            text: '#宛先(お疲れ様です|おはようございます) 。#自分の名前 です。\n\n申し訳ありません、#原因(電車遅延|交通渋滞|寝坊・急用) のため本日の出勤に遅れてしまいます。\n現在のところ #遅延時間(10分|15分|20分|30分) ほど遅れ、#到着時刻 頃に到着予定です。\n\n急いで向かいますので、ご迷惑をおかけして申し訳ございません！'
          },
          {
            label: '当日欠勤（体調不良）',
            text: '#宛先(お疲れ様です|おはようございます) 。#自分の名前 です。\n\n本日のシフト（#開始時刻 〜 #終了時刻）について、#症状(発熱|腹痛|めまい|強い倦怠感) があり出勤が難しい状況です。\n当日のご連絡となり大変申し訳ございませんが、本日お休みをいただけますでしょうか。\n\n■ 通院予定：#通院(本日受診予定|自宅で様子見)\n■ 次回出勤：#次回見込み(回復次第ご連絡します|次回シフトは予定通り)\n\nご迷惑をおかけして本当に申し訳ありません。よろしくお願いいたします。'
          },
          {
            label: '出勤・現場到着報告',
            text: 'お疲れ様です。#自分の名前 です。\n#現場名 に到着しました（#時刻）。\n\n■ 体調：#体調(良好|問題なし)\n■ 装備・持ち物：#装備(確認済み|問題なし)\n\n本日もよろしくお願いいたします！'
          },
          {
            label: '業務終了・日報報告',
            text: 'お疲れ様です。#自分の名前 です。\n本日の業務を終了いたしました（#開始時刻 〜 #時刻）。\n\n■ 完了業務：#完了内容\n■ 申し送り・気づき：#申し送り(特になし|在庫少なめ|要確認あり)\n■ 次回予定：#次回予定\n\n本日もありがとうございました！'
          },
          {
            label: '備品・在庫不足の報告',
            text: 'お疲れ様です。#自分の名前 です。\n以下の #種別(在庫|備品|消耗品) が少なくなっていますのでご報告します。\n\n■ 品目：#品目名\n■ 残数：残り #残数 程度\n■ 緊急度：#緊急度(本日中に必要|数日以内|次回発注でOK)\n\nご確認よろしくお願いいたします。'
          },
          {
            label: 'クレーム・トラブル一次報告',
            text: 'お疲れ様です。#自分の名前 です。\n#時刻 頃に #場所 でトラブルがありましたので取り急ぎご報告します。\n\n■ 状況：#発生状況\n■ 一次対応：#対応内容(お詫びして交換対応|上長へ引き継ぎ|連絡先をお預かり)\n■ 今後の相談：#相談事項(確認お願いします|対応完了済み)\n\nよろしくお願いいたします。'
          },
          {
            label: '休憩・外出・戻り連絡',
            text: 'お疲れ様です。#自分の名前 です。\nただいま #時刻 より #区分(休憩に入ります|外出します|業務に戻りました) 。\n\n■ 戻り予定：#戻り時刻(30分後|45分後|60分後|復帰済み)\n■ 引き継ぎ：#引き継ぎ(特になし|対応中案件あり)\n\nよろしくお願いいたします。'
          },
          {
            label: '面接・体験入店の日程連絡',
            text: '#宛先(採用ご担当者様|店長様)\n\nお世話になっております。#応募者名 です。\n#要件(面接|体験入店|初出勤) の日程につきまして、以下の日時で伺えますでしょうか。\n\n■ 希望日時：#今日[M/D(W)] #時刻\n■ 持ち物確認：#持ち物(履歴書・筆記用具|制服サイズ連絡済み|案内通り持参)\n\n当日はよろしくお願いいたします。'
          },
          {
            label: '退職・シフト削減の相談',
            text: '#宛先(店長|マネージャー)\n\nお疲れ様です。#自分の名前 です。\nお忙しいところ恐縮ですが、#相談内容(退職|シフト日数の変更) についてご相談させていただきたいです。\n\n■ 希望時期：#時期 頃から\n■ 理由：#理由(学業・就活に専念|家庭の事情|引っ越し|別業務との両立)\n\n直接お話しできるお時間をいただけますでしょうか。よろしくお願いいたします。'
          },
          {
            label: '',
            text: ''
          },
          {
            label: '',
            text: ''
          },
          {
            label: '',
            text: ''
          },
          {
            label: '',
            text: ''
          },
          {
            label: '',
            text: ''
          },
          {
            label: '',
            text: ''
          },
          {
            label: '',
            text: ''
          },
          {
            label: '',
            text: ''
          },
          {
            label: '',
            text: ''
          }
        ]
      },
      {
        id: 'tab-default-3',
        name: '幹事・割り勘',
        slots: [
          {
            label: '飲み会・食事会のお誘い',
            text: 'みなさんお疲れ様です！\nそろそろ #企画名(飲み会|ランチ会|お疲れ様会|ご飯) を開催しませんか？\n\n■ 候補日：#候補日1 ／ #候補日2\n■ エリア：#エリア\n■ 予算目安：#予算(3000円|4000円|5000円) 前後\n\n参加できそうな日を #回答締切 までに返信いただけると嬉しいです！'
          },
          {
            label: '出欠確認リマインド',
            text: 'みなさんお疲れ様です！\n#今日[M/D(W)] の「#企画名」について、お店予約のため最終人数を確認させてください。\n\nまだ回答がお済みでない方は、#回答締切 までに\n・参加／不参加\n・アレルギーや苦手な食材\n・遅刻・途中退席の有無\nを教えてください！よろしくお願いいたします。'
          },
          {
            label: 'お店決定・集合案内',
            text: 'みなさん、#今日[M/D(W)] の「#企画名」のお店が決まりました！\n\n■ お店：#店名\n■ 集合：#集合時刻（#集合場所）\n■ コース・予算：#予算 円（#飲み放題(飲み放題付|席のみ)）\n■ アクセス・URL：#URLまたは場所\n\n遅れそうな場合はいつでも連絡ください！当日楽しみにしています！'
          },
          {
            label: '割り勘精算（均等割）',
            text: '本日はお疲れ様でした！めちゃくちゃ楽しかったですね！\nお会計の精算連絡です。\n\n■ お会計総額：#総額[数:20000] 円\n■ 人数：#人数[数:4] 人\n■ 1人あたり：#総額/#人数[0,桁] 円\n\n【お支払い方法】#支払方法(PayPay|現金|銀行振込|どちらでもOK)\nお手数ですが、ご都合の良いタイミングでお願いいたします！'
          },
          {
            label: '傾斜割り勘（多め・少なめ）',
            text: '本日はありがとうございました！傾斜ありの精算連絡です。\n\n■ お会計総額：#総額[数:30000] 円\n■ 少なめ枠（#少なめ人数[数:2] 人）：1人 #少なめ額[数:3000] 円\n■ 多め枠（#多め人数[数:4] 人）：1人 (#総額-#少なめ額*#少なめ人数)/#多め人数[0,桁] 円\n\n【お支払い方法】#支払方法(PayPay|現金|銀行振込)\n端数は幹事で調整します！ご確認よろしくお願いいたします。'
          },
          {
            label: '一次会→二次会移動案内',
            text: 'お疲れ様です！二次会の案内です！\n\n■ 二次会会場：#店名または場所\n■ 移動・開始：#開始時刻 頃から\n■ 予算目安：#予算(1500円|2000円|3000円) くらい\n\n参加できそうな方はスタンプか返信ください！途中合流も大歓迎です！'
          },
          {
            label: '遅刻・途中参加の連絡',
            text: 'ごめん、#理由(仕事が長引いて|電車遅延で|道に迷って) 少し遅れます！\n#到着時刻 頃に着きそうなので、気にせず先に始めててください！\n着いたらすぐ合流します！'
          },
          {
            label: '開催後のお礼・写真共有',
            text: '昨日はありがとうございました！最高に楽しかったです！\n\n撮った写真を共有しますね。\n■ アルバムURL：#写真URL\n\n忘れ物などなかったでしょうか？またぜひ集まりましょう！'
          },
          {
            label: '送別会・誕生日サプライズ相談',
            text: 'みなさんお疲れ様です！（※本人には内緒でお願いします！）\n#主役名 さんの #イベント(送別プレゼント|誕生日サプライズ) を企画したいです。\n\n■ プレゼント案：#プレゼント案\n■ 予算総額：#総額[数:10000] 円（参加予定 #人数[数:5] 人 → 1人あたり #総額/#人数[0,桁] 円）\n\n賛成・別案などあれば #締切 までに返信ください！'
          },
          {
            label: '旅行・BBQ持ち物＆分担',
            text: '#今日[M/D(W)] の #イベント名 の最終案内です！\n\n■ 集合：#集合時刻（#集合場所）\n■ 持ち物・担当：\n・#担当1\n・#担当2\n■ 予算目安：1人 #予算 円前後\n\n天気や服装に気をつけて楽しみましょう！'
          },
          {
            label: '予約キャンセル・人数変更（お店宛）',
            text: 'お世話になっております。#今日[M/D(W)] #時刻 から予約しております #予約名 です。\n\n大変恐れ入りますが、急な都合により #変更内容(人数を変更|時間を変更|予約をキャンセル) させていただきたくご連絡いたしました。\n■ 変更後の内容：#変更詳細(1名減|2名減|キャンセル)\n\nご迷惑をおかけして申し訳ございません。ご確認のほどよろしくお願いいたします。'
          },
          {
            label: '',
            text: ''
          },
          {
            label: '',
            text: ''
          },
          {
            label: '',
            text: ''
          },
          {
            label: '',
            text: ''
          },
          {
            label: '',
            text: ''
          },
          {
            label: '',
            text: ''
          },
          {
            label: '',
            text: ''
          },
          {
            label: '',
            text: ''
          },
          {
            label: '',
            text: ''
          }
        ]
      },
      {
        id: 'tab-default-4',
        name: '売買・交換',
        slots: [
          {
            label: 'フリマ購入挨拶・発送確認',
            text: 'はじめまして！この度はお取引いただきありがとうございます。\n#支払状況(先ほどお支払いを完了いたしました|本日中にお支払い予定です) 。\n\n#急ぎ希望(発送はお急ぎではありません|可能であれば早めだと助かります) ので、ご都合のよいタイミングでよろしくお願いいたします。\n短い間ですが、最後まで気持ちの良いお取引ができれば嬉しいです。'
          },
          {
            label: 'フリマ発送完了通知',
            text: 'ご購入ありがとうございます！\n先ほど商品を #発送方法(らくらくメルカリ便|ゆうゆうメルカリ便|普通郵便|レターパック) にて発送いたしました。\n\n■ 梱包：#梱包(水濡れ防止＋プチプチ|厚紙補強＋水濡れ防止|ダンボール梱包)\n■ 到着目安：#到着目安(1〜2日|2〜4日|数日) ほど\n\nお手元に届きましたらご確認をお願いいたします。到着まで今しばらくお待ちください！'
          },
          {
            label: 'フリマ値下げ交渉（丁寧版）',
            text: 'コメント失礼いたします。購入を検討しております。\n大変恐縮ですが、こちらの商品を #希望価格 円にお値下げしていただくことは可能でしょうか？\n\nもし可能でしたら即購入・即決済させていただきます。\n難しい場合はお断りいただいて全く構いませんので、ご検討のほどよろしくお願いいたします。'
          },
          {
            label: 'フリマ値下げお断り・折衷案',
            text: 'コメントありがとうございます！\n大変申し訳ございませんが、#回答(出品したばかりのためお値下げは難しいです|送料・手数料の関係で大幅なお値下げは厳しいです) 。\n■ 可能な価格：#提示価格 円まで\n\nご希望に添えず恐縮ですが、こちらの条件でご検討いただけますと幸いです。'
          },
          {
            label: 'フリマ受取評価・お礼',
            text: '本日無事に商品を受け取りました！\n#感想(とても綺麗な状態|丁寧な梱包|迅速な発送) で大満足です！\nまたご縁がありましたらぜひよろしくお願いいたします。ありがとうございました！'
          },
          {
            label: 'フリマ発送遅延のお詫び',
            text: 'ご購入いただきありがとうございます。\n大変申し訳ございませんが、#理由(急な仕事|体調不良|悪天候) のため発送が少し遅れてしまいそうです。\n\n#発送予定日 までには必ず発送いたします。\nお急ぎでしたらキャンセルも承りますので、遠慮なくお知らせください。ご迷惑をおかけして申し訳ございません。'
          },
          {
            label: '推し活グッズ交換募集（SNS用）',
            text: '【交換】#作品名 #グッズ名\n\n譲）#譲るキャラ\n求）#求めるキャラ\n\n■ 取引方法：#取引方法(郵送|現地手渡し|郵送・手渡しどちらも可)\n■ 状態：#状態(新品未開封|中身確認のみ美品)\n\n検索からでもお気軽にお声がけください！\nリプライまたはDMお待ちしております。'
          },
          {
            label: '交換リプライ・DM初回挨拶',
            text: 'はじめまして、検索より失礼いたします。\n当方 #自分の所持 を所持しておりますが、#相手の所持 との交換は可能でしょうか？\n\n■ 希望方法：#方法(郵送|現地手渡し)\n■ 梱包：#梱包(OPP＋プチプチ二重|硬質ケース＋水濡れ防止)\n\nご検討いただけますと幸いです。よろしくお願いいたします！'
          },
          {
            label: '梱包・発送方法の確認DM',
            text: 'この度は交換のお約束ありがとうございます！\n発送詳細の確認をさせてください。\n\n■ 発送方法：#発送方法(普通郵便・窓口|クリックポスト|メルカリ便)\n■ 発送予定日：#発送日（#同日希望(同日発送希望|前後1〜2日OK)）\n■ 梱包：#梱包(OPP＋プチプチ2重＋水濡れ防止|スリーブ＋硬質ケース＋水濡れ防止)\n■ 領収書写真：#領収書(発送後に写真提示します|不要)\n\n問題なければ、ご住所・お名前をお送りいたします！'
          },
          {
            label: 'チケット譲渡・同行募集',
            text: '【#募集種別(譲渡|同行者募集)】#公演名\n\n■ 日時：#今日[M/D(W)] #開演時刻\n■ 会場：#会場名\n■ 枚数：#枚数[数:1] 枚\n■ 金額：定価 #定価[数:8800] 円＋手数料 #手数料[数:550] 円 ＝ 計 #定価+#手数料[0,桁] 円\n■ 受渡：#受渡方法(当日手渡し|電子チケット分配|郵送)\n\nドタキャン・転売厳禁でお願いいたします。ご希望の方はリプまたはDMまで！'
          },
          {
            label: '現地手渡し・待ち合わせ連絡',
            text: 'お疲れ様です！ただいま #現在地 に到着しました（#時刻）。\n\n■ 待ち合わせ場所：#目印の場所\n■ 目印の服装・持ち物：#服装や持ち物\n\nご都合よろしいタイミングでお越しください！よろしくお願いいたします。'
          },
          {
            label: '',
            text: ''
          },
          {
            label: '',
            text: ''
          },
          {
            label: '',
            text: ''
          },
          {
            label: '',
            text: ''
          },
          {
            label: '',
            text: ''
          },
          {
            label: '',
            text: ''
          },
          {
            label: '',
            text: ''
          },
          {
            label: '',
            text: ''
          },
          {
            label: '',
            text: ''
          }
        ]
      },
      {
        id: 'tab-default-5',
        name: '教育・家庭',
        slots: [
          {
            label: '学校・園への欠席・遅刻連絡',
            text: '#宛先(担任の先生|事務局御中)\n\nいつもお世話になっております。#クラス の #子どもの名前 の保護者です。\n本日（#今日[M/D(W)]）は #理由(発熱|風邪症状|通院|家庭の事情) のため、#区分(欠席|遅刻|早退) させていただきます。\n\n■ 症状・詳細：#詳細(熱は37.5度ほど|元気はありますが念のため休養|特記事項なし)\n■ 連絡事項：#連絡事項(特になし|宿題・配布物は後日受け取ります)\n\nよろしくお願いいたします。'
          },
          {
            label: '習い事の欠席・振替依頼',
            text: '#教室名 ご担当者様\n\nいつもお世話になっております。#生徒名 の保護者です。\n#欠席日 のレッスンにつきまして、#理由(体調不良|学校行事|家庭の都合) のためお休みさせていただきます。\n\nもし可能でしたら、以下の日程で振替をお願いできますでしょうか。\n・第1希望：#振替候補1\n・第2希望：#振替候補2\n\nよろしくお願いいたします。'
          },
          {
            label: '先生への相談・面談依頼',
            text: '#先生名 先生\n\nいつもお世話になっております。#子どもの名前 の保護者です。\n#相談テーマ につきまして、少しご相談させていただきたいことがございます。\n\nお手数ですが、以下のいずれかで #形式(お電話|対面面談|オンライン) のお時間をいただけないでしょうか。\n・候補1：#候補1\n・候補2：#候補2\n\nお忙しいところ恐縮ですが、よろしくお願いいたします。'
          },
          {
            label: 'PTA・保護者会のお知らせ',
            text: '保護者の皆様\n\nいつもご協力ありがとうございます。#係名 です。\n次回の #行事名 についてご案内いたします。\n\n■ 日時：#今日[M/D(W)] #開始時刻 〜 #終了時刻\n■ 場所：#場所\n■ 内容：#内容\n■ 持ち物：#持ち物(筆記用具・上履き|特になし)\n\n出欠を #締切 までにご返信ください。よろしくお願いいたします。'
          },
          {
            label: '保護者グループへのお礼・共有',
            text: '皆様お疲れ様です！\n本日の #行事名 、お疲れ様でした＆ありがとうございました！\n\n【共有事項】\n・#共有内容\n\n次回は #次回予定 です。引き続きよろしくお願いいたします！'
          },
          {
            label: '帰宅・お迎え時間連絡（家族）',
            text: 'お疲れさま！いま #現在状況(仕事終わった|駅に着いた|これから出るよ) ！\n#到着時刻 頃に着きそう。\n\n帰りに #買い物(買って帰るものある？|牛乳・パン買っていくよ|そのまま帰るね) ！'
          },
          {
            label: '買い物リスト共有（家族）',
            text: '買い物お願いメモです！\n\n■ お店：#店名(スーパー|ドラッグストア|コンビニ)\n■ 買うもの：\n・#品目1\n・#品目2\n・#品目3\n\n■ メモ：#メモ(特売なら多めに|いつものメーカーで|おまかせ)\nありがとう！'
          },
          {
            label: '病院・薬局の予約＆症状メモ',
            text: '【受診メモ】\n■ 氏名：#受診者名\n■ いつから：#発症時期 から\n■ 主な症状：#症状\n■ 体温：#体温 度\n■ 服用中の薬・アレルギー：#薬とアレルギー(なし|お薬手帳あり)'
          },
          {
            label: '町内会・管理会社への問い合わせ',
            text: '#管理会社名 ご担当者様\n\nお世話になっております。#物件名 #部屋番号 の #自分の名前 です。\n#設備や場所 にて「#不具合内容」が発生しております。\n\n■ 発生時期：#いつから\n■ 訪問希望日時：#希望日時\n\nご確認・ご対応のほどよろしくお願いいたします。'
          },
          {
            label: '宅配便・業者への置き配/再配達依頼',
            text: 'お世話になっております。#自分の名前 です。\n#今日[M/D(W)] 配達予定のお荷物（#品目または伝票番号）について、#依頼内容(玄関前へ置き配|宅配ボックスへ投函|時間帯の変更) をお願いいたします。\n■ 希望時間帯・補足：#補足(午前中|14〜16時|19〜21時|置き配OK)\n\nお手数をおかけしますが、よろしくお願いいたします。'
          },
          {
            label: '親族・実家への帰省・お祝い連絡',
            text: '#呼びかけ(お母さん|お父さん|みんな) 、元気にしてる？\n今度 #帰省日 に #人数(家族みんなで|私ひとりで) 遊びに行けそうなんだけど、都合はどうかな？\n\n■ 到着予定：#到着時刻 頃\n■ 滞在予定：#滞在(日帰り|1泊2日|2泊3日)\n\n何か買ってきてほしいものがあれば遠慮なく言ってね！'
          },
          {
            label: '',
            text: ''
          },
          {
            label: '',
            text: ''
          },
          {
            label: '',
            text: ''
          },
          {
            label: '',
            text: ''
          },
          {
            label: '',
            text: ''
          },
          {
            label: '',
            text: ''
          },
          {
            label: '',
            text: ''
          },
          {
            label: '',
            text: ''
          },
          {
            label: '',
            text: ''
          }
        ]
      },
      {
        id: 'tab-default-6',
        name: '断り・謝罪・催促',
        slots: [
          {
            label: '誘い・飲み会の角が立たない断り',
            text: '#相手名 さん、お誘いありがとうございます！すごく嬉しいです！\nただ、あいにくその日は #理由(先約があり|仕事の都合で|家族の予定があり|少し体調を整えたく) 参加が難しそうです…本当にすみません！\n\nぜひまた次回、#代替案(来月あたり|落ち着いたらこちらから) お声がけさせてください！楽しい時間になりますように！'
          },
          {
            label: '仕事・依頼の丁重な辞退',
            text: '#相手名 様\n\nいつもお世話になっております。#自分の名前 です。\nこのたび「#依頼内容」のお声がけをいただき、誠にありがとうございます。\n\n大変光栄なお話なのですが、#理由(現在のスケジュール調整が難しく|社内体制の都合により|対応範囲と合致せず) 、今回はお引き受けを見送らせていただきたく存じます。\n\nせっかくのご提案にお応えできず申し訳ございません。\nまた別の機会がございましたら、ぜひよろしくお願いいたします。'
          },
          {
            label: '値上げ・条件変更のお願い',
            text: '#相手名 様\n\nいつも大変お世話になっております。#自分の名前 です。\n誠に心苦しいお知らせなのですが、#背景(原材料費・諸経費の高騰|サービス品質維持) に伴い、#適用日 より料金・条件を以下の通り改定させていただくこととなりました。\n\n■ 改定後：#新条件\n\n日頃よりご愛顧いただいている中、ご負担をおかけし大変恐縮ですが、これまで以上に価値をお届けできるよう努めてまいります。何卒ご理解のほどよろしくお願いいたします。'
          },
          {
            label: '返信遅延のお詫び＋本題',
            text: '#相手名 様\n\nご連絡が遅くなり大変申し訳ございません！#自分の名前 です。\nいただいた「#件名」について回答いたします。\n\n■ 回答：#回答内容\n\nお待たせしてしまい重ねてお詫び申し上げます。よろしくお願いいたします。'
          },
          {
            label: 'ミス・誤送信・手違いのお詫び',
            text: '#相手名 様\n\n先ほどの #対象(メール|メッセージ|ご案内|送付物) につきまして、#ミス内容(誤った内容を送付|添付漏れ|日時記載ミス) がございました。大変申し訳ございません。\n\n正しくは以下の通りです。\n■ 修正後：#正しい内容\n\n今後は確認を徹底いたします。ご迷惑をおかけして誠に申し訳ございませんでした。'
          },
          {
            label: '納期・提出遅延の事前相談',
            text: '#相手名 様\n\nお世話になっております。#自分の名前 です。\n#元の期限 までにお約束していた「#提出物」につきまして、#理由(想定以上の確認作業|急な別件対応) により少し遅れが生じております。\n\n大変申し訳ございませんが、提出を #新期限 までお待ちいただくことは可能でしょうか。\n現在は #進捗状況 まで完了しております。ご迷惑をおかけし誠に申し訳ございません。'
          },
          {
            label: '支払い・入金のお願い（ソフト催促）',
            text: '#相手名 様\n\nいつもお世話になっております。#自分の名前 です。\n#請求日 にご案内いたしました「#件名」（#金額 円）のご入金について確認のご連絡です。\n\nお支払期日の #期日 を過ぎておりましたが、現在まだ着金が確認できておりません。\nお手数ですが、#確認依頼(お振込予定日をお知らせいただけますでしょうか|ご確認のほどよろしくお願いいたします) 。\n\n※本メールと行き違いですでにお振込済みでしたら、何卒ご容赦ください。'
          },
          {
            label: '貸したお金・物の返却リマインド',
            text: '#相手名 さん、お疲れ様！\nこの前の #品目または立替内容（#金額または詳細）なんだけど、また都合のいいタイミングで返してもらえると助かるよ〜！\n\n#方法(次会うとき|PayPay|急ぎじゃないからいつでもOK) で大丈夫だよ！よろしくね！'
          },
          {
            label: '既読スルー後のやさしい追い連絡',
            text: '#相手名 さん、お疲れ様です！お忙しいところすみません！\n先日お送りした「#件名」ですが、もし埋もれてしまっていたらと思い再送しました。\n\n#簡単回答(「OK」か「難しい」の一言だけ|ご都合の良い日を1つだけ) 教えていただけると助かります！お手数ですがよろしくお願いいたします。'
          },
          {
            label: '営業・勧誘のきっぱり丁寧な断り',
            text: '#相手名 様\n\nご連絡ありがとうございます。#自分の名前 です。\nご提案いただいた「#サービス名」について検討いたしましたが、現在の状況では導入・利用の予定がございません。\n\nせっかくご案内いただいたところ恐縮ですが、今後のご連絡も差し控えていただけますと幸いです。よろしくお願いいたします。'
          },
          {
            label: '約束・予約のリスケ（日程変更）',
            text: '#相手名 様\n\n申し訳ございません！#今日[M/D(W)] に予定していた「#予定名」について、#理由(急な仕事|体調不良|家庭の急用) が入ってしまい日程の変更をお願いできますでしょうか。\n\n勝手を申して大変恐縮ですが、以下の日程でご都合のよろしい日はございますか？\n・第1候補：#候補1\n・第2候補：#候補2\n\nご迷惑をおかけして本当に申し訳ございません。よろしくお願いいたします。'
          },
          {
            label: '',
            text: ''
          },
          {
            label: '',
            text: ''
          },
          {
            label: '',
            text: ''
          },
          {
            label: '',
            text: ''
          },
          {
            label: '',
            text: ''
          },
          {
            label: '',
            text: ''
          },
          {
            label: '',
            text: ''
          },
          {
            label: '',
            text: ''
          },
          {
            label: '',
            text: ''
          }
        ]
      },
      {
        id: 'tab-default-7',
        name: 'ゲーム',
        slots: [
          {
            label: 'マルチ・パーティ募集',
            text: '【#ゲーム名 募集】\n■ 目的：#目的(ランクマッチ|周回・素材集め|エンジョイ・カジュアル|高難度攻略)\n■ 募集：あと #募集人数(1|2|3) 名\n■ 時間：#開始時刻 〜 #終了目安\n■ VC：#VC(Discordあり|ゲーム内VC|聞き専OK|なし)\n■ 条件：#条件(雰囲気重視|エンジョイ勢|暴言NG|初心者歓迎)\n\n参加希望の方はリプかDMください！楽しく遊びましょう！'
          },
          {
            label: '固定メンバー・レイド日程調整',
            text: 'お疲れ様です！「#コンテンツ名」の次回日程調整です。\n\n■ 候補日：\n・#候補1\n・#候補2\n・#候補3\n■ 時間帯：#時間帯(21:00〜23:00|22:00〜24:00|23:00〜)\n\n〇△×で返信お願いします！'
          },
          {
            label: 'フレンド申請・フォロー挨拶',
            text: 'はじめまして！#自分の名前 です。\n#ゲーム名 の #きっかけ(募集ツイート|マッチ|ギルド紹介) を見てお声がけしました！\n\n■ 活動時間：#時間帯(平日夜|土日中心|不定期)\n■ スタイル：#スタイル(エンジョイ勢|マイペース|ランク頑張りたい)\n\nよかったら仲良くしてください！よろしくお願いいたします！'
          },
          {
            label: 'ギルド・クラン勧誘テンプレ',
            text: '【#ゲーム名 #組織種別(ギルド|クラン|チーム) メンバー募集！】\n■ チーム名：#チーム名\n■ 方針：#方針(まったりエンジョイ|ノルマなし|イベント頑張る|ガチ攻略)\n■ 活動時間：#活動時間\n■ 募集条件：#条件(初心者OK|Discord参加可|挨拶できる方)\n\n体験入隊も大歓迎です！気になった方はお気軽にリプ・DMください！'
          },
          {
            label: '参加・合流・ちょっと離席連絡',
            text: 'お疲れ様です！#状況(部屋立てました|あと5分で合流します|あと15分で合流します|5分ほど離席します|戻りました) ！\n\n■ 部屋番号・パス：#部屋情報(なし|招待送ります)\n■ VC：#VC(すぐ入ります|聞き専で入ります|チャットのみ)\n\nよろしくです！'
          },
          {
            label: 'ゲーム内アイテム・キャラ交換募集',
            text: '【#ゲーム名 交換募集】\n出）#出すもの\n求）#求めるもの\n\n■ 交換条件：#条件(1:1|複数出し可|相談OK)\n■ フレンドID：#ID\n\n条件の合う方がいましたら、お気軽にリプまたはDMお願いいたします！'
          },
          {
            label: '配信・コラボお誘いDM',
            text: '#相手名 さん、はじめまして（お疲れ様です）！#自分の名前 です。\nぜひ一度「#ゲーム名」で #企画(コラボ配信|マルチ企画|カスタム参加) をご一緒できたらと思いご連絡しました！\n\n■ 希望時期：#時期・候補日\n■ 配信形式：#配信(お互い配信あり|アーカイブOK|裏マルチ)\n\nもしご興味ありましたら、お気軽にご返信いただけると嬉しいです！'
          },
          {
            label: '大会・カスタムマッチ案内',
            text: '【#大会名 開催のお知らせ】\n■ タイトル：#ゲーム名\n■ 日時：#今日[M/D(W)] #開始時刻 スタート\n■ ルール：#ルール概要\n■ 参加締切：#締切\n■ 参加方法：#参加方法(リプで参加表明|専用フォーム|Discord)\n\n初心者から上級者まで大歓迎です！たくさんのご参加お待ちしています！'
          },
          {
            label: 'マルチ終了後のお礼・また遊ぼう',
            text: '今日はありがとうございました！めちゃくちゃ楽しかったです！\n特に #印象シーン(あの逆転劇|連携プレイ|わちゃわちゃ感) が最高でした！\n\nまた時間が合うときにぜひ一緒に遊びましょう！お疲れ様でした！'
          },
          {
            label: '固定欠席・遅刻連絡',
            text: '固定メンバーのみなさん、すみません！\n本日（#今日[M/D(W)]）の活動について、#理由(残業|体調不良|家の用事) のため #区分(15分ほど遅れます|30分ほど遅れます|お休みさせてください) 。\n\n■ 希望：#希望(先に進めててください|野良補充お願いします|別日にリスケ相談)\n\n直前の連絡になり申し訳ありません！よろしくお願いいたします。'
          },
          {
            label: '初心者質問・攻略相談テンプレ',
            text: '質問失礼します！#ゲーム名 を始めて #プレイ歴 の初心者です。\n\n■ 困っていること：#質問内容\n■ 現在の状況・手持ち：#現在の状況\n\nアドバイスいただけるととても助かります！よろしくお願いいたします！'
          },
          {
            label: '',
            text: ''
          },
          {
            label: '',
            text: ''
          },
          {
            label: '',
            text: ''
          },
          {
            label: '',
            text: ''
          },
          {
            label: '',
            text: ''
          },
          {
            label: '',
            text: ''
          },
          {
            label: '',
            text: ''
          },
          {
            label: '',
            text: ''
          },
          {
            label: '',
            text: ''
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

  function makeFavoriteKey(tabId, slotIdx) {
    return String(tabId || '') + ':' + String(slotIdx);
  }

  function sanitizeFavorites(raw) {
    var out = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return out;
    }
    var keys = Object.keys(raw);
    for (var i = 0; i < keys.length; i++) {
      var k = String(keys[i] || '').trim();
      if (!k || !raw[k]) continue;
      var sep = k.lastIndexOf(':');
      if (sep <= 0) continue;
      var tabId = k.slice(0, sep);
      var idx = Number(k.slice(sep + 1));
      if (tabId && Number.isInteger(idx) && idx >= 0 && idx < SLOTS_PER_TAB) {
        out[tabId + ':' + idx] = true;
      }
    }
    return out;
  }

  function isSlotFavorite(favorites, tabId, slotIdx) {
    if (!favorites || typeof favorites !== 'object') return false;
    return Boolean(favorites[makeFavoriteKey(tabId, slotIdx)]);
  }

  function toggleFavorite(favorites, tabId, slotIdx) {
    var next = sanitizeFavorites(favorites);
    if (!tabId || !Number.isInteger(slotIdx) || slotIdx < 0 || slotIdx >= SLOTS_PER_TAB) {
      return { favorites: next, isFavorite: false };
    }
    var key = makeFavoriteKey(tabId, slotIdx);
    if (next[key]) {
      delete next[key];
      return { favorites: next, isFavorite: false };
    }
    next[key] = true;
    return { favorites: next, isFavorite: true };
  }

  function swapFavoritesForTab(favorites, tabId, fromIdx, toIdx) {
    var next = sanitizeFavorites(favorites);
    if (!tabId || fromIdx === toIdx || fromIdx < 0 || toIdx < 0 || fromIdx >= SLOTS_PER_TAB || toIdx >= SLOTS_PER_TAB) {
      return next;
    }
    var fromKey = makeFavoriteKey(tabId, fromIdx);
    var toKey = makeFavoriteKey(tabId, toIdx);
    var fromFav = Boolean(next[fromKey]);
    var toFav = Boolean(next[toKey]);
    if (fromFav) next[toKey] = true;
    else delete next[toKey];
    if (toFav) next[fromKey] = true;
    else delete next[fromKey];
    return next;
  }

  function clearFavoriteForSlot(favorites, tabId, slotIdx) {
    var next = sanitizeFavorites(favorites);
    delete next[makeFavoriteKey(tabId, slotIdx)];
    return next;
  }

  function clearFavoritesForTab(favorites, tabId) {
    var next = sanitizeFavorites(favorites);
    var prefix = String(tabId || '') + ':';
    var keys = Object.keys(next);
    for (var i = 0; i < keys.length; i++) {
      if (keys[i].indexOf(prefix) === 0) {
        delete next[keys[i]];
      }
    }
    return next;
  }

  function getOrderedSlotIndices(tab, favorites, opts) {
    var options = opts || {};
    var slots = tab && Array.isArray(tab.slots) ? tab.slots : [];
    var tabId = tab && tab.id ? tab.id : '';
    var hideEmpty = Boolean(options.hideEmpty);
    var disableFavSort = Boolean(options.disableFavoriteSort);

    var favIndices = [];
    var restIndices = [];
    for (var i = 0; i < slots.length; i++) {
      var slot = slots[i] || { label: '', text: '' };
      var isEmpty = !slot.label && !slot.text;
      if (hideEmpty && isEmpty) continue;
      if (!disableFavSort && !isEmpty && isSlotFavorite(favorites, tabId, i)) {
        favIndices.push(i);
      } else {
        restIndices.push(i);
      }
    }
    return favIndices.concat(restIndices);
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
    var favorites = sanitizeFavorites(storage.get(STORAGE_KEYS.favorites, {}));

    return {
      presetTabs: presetTabs,
      myTabs: myTabs,
      tabs: myTabs,
      activeScope: activeScope,
      activePresetTabId: activePresetTabId,
      activeMyTabId: activeMyTabId,
      activeTabId: activeScope === 'my' ? activeMyTabId : activePresetTabId,
      varHistory: varHistory,
      extModules: extModules,
      favorites: favorites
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
    storage.set(STORAGE_KEYS.favorites, sanitizeFavorites(state.favorites));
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
    var prevFavs = sanitizeFavorites(currentState && currentState.favorites);
    var keptFavs = {};
    var favKeys = Object.keys(prevFavs);
    for (var fi = 0; fi < favKeys.length; fi++) {
      if (favKeys[fi].indexOf('preset-') === 0) {
        keptFavs[favKeys[fi]] = true;
      }
    }
    var nextState = {
      presetTabs: presetTabs,
      myTabs: freshMyTabs,
      tabs: freshMyTabs,
      activeScope: 'preset',
      activePresetTabId: presetTabs[0].id,
      activeMyTabId: freshMyTabs[0].id,
      activeTabId: presetTabs[0].id,
      varHistory: currentState && currentState.varHistory ? sanitizeVarHistory(currentState.varHistory) : {},
      extModules: currentState && currentState.extModules ? sanitizeExtModules(currentState.extModules) : createDefaultExtModules(),
      favorites: keptFavs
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
      extModules: currentState && currentState.extModules ? sanitizeExtModules(currentState.extModules) : createDefaultExtModules(),
      favorites: sanitizeFavorites(currentState && currentState.favorites)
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
    makeFavoriteKey: makeFavoriteKey,
    sanitizeFavorites: sanitizeFavorites,
    isSlotFavorite: isSlotFavorite,
    toggleFavorite: toggleFavorite,
    swapFavoritesForTab: swapFavoritesForTab,
    clearFavoriteForSlot: clearFavoriteForSlot,
    clearFavoritesForTab: clearFavoritesForTab,
    getOrderedSlotIndices: getOrderedSlotIndices,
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
