(function (root) {
  'use strict';

  // Optional 1-line integrations:
  // - ENDPOINT_URL: GAS Web App / Formspree / custom POST endpoint for silent in-app submission
  // - SUPPORT_EMAIL: destination email address for mailto: launch
  var ENDPOINT_URL = 'https://script.google.com/macros/s/AKfycbzAUjW788eBVkPnWR3vyWkR4wTRirrz121JyaGXFm3s1ECSQyfB94cgfb_AtGtQlo-Q/exec';
  var SUPPORT_EMAIL = 'hirothesungazer@gmail.com';
  var GITHUB_ISSUES_URL = 'https://github.com/sennindori/rewrite/issues/new';

  function sanitizeInline(str, maxLen) {
    var clean = String(str || '').replace(/[\r\n]+/g, ' ').trim();
    if (typeof maxLen === 'number' && maxLen > 0 && clean.length > maxLen) {
      clean = clean.slice(0, maxLen);
    }
    return clean;
  }

  function buildInquiryTemplate(diag) {
    var d = diag && typeof diag === 'object' ? diag : {};
    var ver = sanitizeInline(d.version || '0.4.15', 24);
    var mode = sanitizeInline(d.displayMode || 'ブラウザ', 32);
    var viewport = sanitizeInline(d.viewport || '不明', 32);
    var userId = sanitizeInline(d.userId || '未発行', 32);

    return [
      '【##RE:WRITE お問い合わせ】',
      '■ 種別：#種別[不具合報告/機能のご要望/定型文のリクエスト/使い方の質問/その他]',
      '■ 該当画面：#画面[座文選択/穴埋め・ライブプレビュー/座文クラフト編集/ワンタイム・QR/鑑別書・SNS共有/設定・その他]',
      '■ ご連絡内容：',
      '#お問い合わせ内容',
      '#任意[■ 再現手順・補足：#補足・再現手順]',
      '#任意[■ 返信先（任意）：#返信先メールまたはSNS]',
      '',
      '--- 端末・アプリ情報（自動添付） ---',
      '・バージョン：##RE:WRITE Ver.' + ver,
      '・表示環境：' + mode + '（' + viewport + '）',
      '・ユーザーID：' + userId
    ].join('\n');
  }

  function buildSubject(values) {
    var vals = values && typeof values === 'object' ? values : {};
    var kind = sanitizeInline(vals['種別'] || 'お問い合わせ', 24);
    var screen = sanitizeInline(vals['画面'] || '', 24);
    return '[#RE:WRITE ' + kind + ']' + (screen ? ' ' + screen : '');
  }

  function buildMailtoUrl(subject, body, email) {
    var to = sanitizeInline(email !== undefined ? email : SUPPORT_EMAIL, 120);
    var sub = encodeURIComponent(String(subject || '[#RE:WRITE お問い合わせ]'));
    var txt = encodeURIComponent(String(body || '').slice(0, 1800));
    return 'mailto:' + to + '?subject=' + sub + '&body=' + txt;
  }

  function buildGitHubIssueUrl(subject, body) {
    var title = encodeURIComponent(String(subject || '[#RE:WRITE お問い合わせ]'));
    var txt = encodeURIComponent(String(body || '').slice(0, 3500));
    return GITHUB_ISSUES_URL + '?title=' + title + '&body=' + txt;
  }

  function buildPayload(renderedText, values, diag) {
    var vals = values && typeof values === 'object' ? values : {};
    var d = diag && typeof diag === 'object' ? diag : {};
    return {
      app: '#RE:WRITE',
      version: sanitizeInline(d.version || '0.4.15', 24),
      kind: sanitizeInline(vals['種別'] || '不具合報告', 40),
      screen: sanitizeInline(vals['画面'] || '座文選択', 40),
      message: String(vals['お問い合わせ内容'] || '').trim(),
      extra: String(vals['補足・再現手順'] || '').trim(),
      replyTo: String(vals['返信先メールまたはSNS'] || '').trim(),
      body: String(renderedText || ''),
      displayMode: sanitizeInline(d.displayMode || 'ブラウザ', 32),
      viewport: sanitizeInline(d.viewport || '', 32),
      userId: sanitizeInline(d.userId || '', 32),
      sentAt: new Date().toISOString()
    };
  }

  root.ContactZabun = {
    ENDPOINT_URL: ENDPOINT_URL,
    SUPPORT_EMAIL: SUPPORT_EMAIL,
    GITHUB_ISSUES_URL: GITHUB_ISSUES_URL,
    buildInquiryTemplate: buildInquiryTemplate,
    buildSubject: buildSubject,
    buildMailtoUrl: buildMailtoUrl,
    buildGitHubIssueUrl: buildGitHubIssueUrl,
    buildPayload: buildPayload
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
