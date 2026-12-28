/**
 * #RE:WRITE 座文式お問い合わせフォーム受信スクリプト（Google Apps Script）
 *
 * 【セットアップ手順（約2分）】
 * 1. Googleスプレッドシートを新規作成（例: 「RE:WRITE お問い合わせ一覧」）
 * 2. メニュー「拡張機能」→「Apps Script」を開く
 * 3. このファイルの中身をそのまま貼り付けて保存（Ctrl+S / Cmd+S）
 * 4. 右上「デプロイ」→「新しいデプロイ」→ 種類「ウェブアプリ」を選択
 *    - 次のユーザーとして実行: 「自分」
 *    - アクセスできるユーザー: 「全員」
 * 5. 「デプロイ」を押して承認し、表示された「ウェブアプリ URL（https://script.google.com/macros/s/.../exec）」をコピー
 * 6. そのURLを src/lib/contact-zabun.js の ENDPOINT_URL に貼ればアプリ内から直接送信できます！
 */

var NOTIFY_EMAIL = 'hirothesungazer@gmail.com';
var SHEET_NAME = 'お問い合わせ一覧';

var HEADERS = [
  '受信日時',
  '種別',
  '該当画面',
  'ご連絡内容',
  '再現手順・補足',
  '返信先',
  'バージョン',
  '表示環境',
  '画面サイズ',
  'ユーザーID',
  '完成座文全文'
];

function getOrCreateSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.getSheets()[0];
    if (sheet.getLastRow() === 0) {
      sheet.setName(SHEET_NAME);
    } else {
      sheet = ss.insertSheet(SHEET_NAME);
    }
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
  }
  return sheet;
}

function doPost(e) {
  try {
    var raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    var data = JSON.parse(raw);

    var receivedAt = Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy/MM/dd HH:mm:ss');
    var kind = String(data.kind || 'お問い合わせ').slice(0, 60);
    var screen = String(data.screen || '').slice(0, 60);
    var message = String(data.message || '').slice(0, 2000);
    var extra = String(data.extra || '').slice(0, 2000);
    var replyTo = String(data.replyTo || '').slice(0, 200);
    var version = String(data.version || '').slice(0, 40);
    var displayMode = String(data.displayMode || '').slice(0, 40);
    var viewport = String(data.viewport || '').slice(0, 40);
    var userId = String(data.userId || '').slice(0, 60);
    var body = String(data.body || '').slice(0, 4000);

    var sheet = getOrCreateSheet_();
    sheet.appendRow([
      receivedAt,
      kind,
      screen,
      message,
      extra,
      replyTo,
      version,
      displayMode,
      viewport,
      userId,
      body
    ]);

    var subject = '[#RE:WRITE ' + kind + '] ' + (screen ? screen + ' / ' : '') + receivedAt;
    var mailBody = [
      '#RE:WRITE から新しいお問い合わせが届きました（スプレッドシートへ自動記録済み）。',
      '',
      '----------------------------------------',
      body || message,
      '----------------------------------------',
      '',
      '■ スプレッドシート: ' + SpreadsheetApp.getActiveSpreadsheet().getUrl()
    ].join('\n');

    var mailOpts = {
      name: '#RE:WRITE お問い合わせ通知'
    };
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(replyTo)) {
      mailOpts.replyTo = replyTo;
    }
    MailApp.sendEmail(NOTIFY_EMAIL, subject, mailBody, mailOpts);

    return ContentService
      .createTextOutput(JSON.stringify({ ok: true }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ ok: false, error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function doGet() {
  return ContentService
    .createTextOutput(JSON.stringify({ ok: true, service: '#RE:WRITE Contact Webhook' }))
    .setMimeType(ContentService.MimeType.JSON);
}
