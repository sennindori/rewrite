# Lessons Learned（ナレッジ・再発防止メモ）

> ループの中で発見したハマりどころ・修正パターンを蓄積する長期メモリです。
> エージェントは新しいループを開始する前に必ずこのファイルを参照します。

## 環境・ツール
- ビルドと検証（`scripts/verify.rb`, `scripts/sync-presets.rb`, `tests/runner.js`）は Linux（Antigravity Remote Agents / GitHub Actions）と macOS の両方で動くよう **Node.js 優先・macOS `jsc` 自動フォールバック** 構成とする（`REWRITE_JS_RUNTIME=node|jsc` で明示切替可）。
- プレビューサーバー（`scripts/preview.sh`）は Ruby 3+ で `webrick` が非標準化された Linux 環境でも動作するよう、Node.js 標準 `http` 製の `scripts/preview.js` を優先使用する。
- JavaScriptコードは `src/lib/` にDOM非依存モジュールとして切り出し、UMD風パターン（ブラウザでは `window`、Node.js / `jsc` テスト環境では `globalThis` に公開）にすると、単一HTMLバンドルとクロスプラットフォーム単体テストを両立できる。
- macOS の `jsc` は引数に日本語（非ASCII）を含む絶対パスを渡すと `readFile()` で文字化けすることがある。必ずプロジェクトルートへ `chdir` したうえで相対パス（例: `src/app.js`）を渡すこと。
- `jsc` のコマンドライン引数 `arguments` はスクリプトのトップレベルでのみ参照できる。IIFE 内で参照すると関数自身の `arguments` でシャドーイングされるため、トップレベルで変数に退避してから渡すこと。
- macOS 標準 Ruby 2.6 の `WEBrick` で `DocumentRoot` 既定のファイル配信を使うと Chromium 系ブラウザで `ERR_CONTENT_LENGTH_MISMATCH` が発生することがある。`mount_proc` + `File.binread` + `body.bytesize` で明示的に配信することで解消できる。
- 編集フォーム内に「即時 `renderAll()` を呼ぶ操作（ドロップダウン変更・分岐追加・削除）」と「submit待ちのテキスト入力欄」を混在させると、テキスト入力が再描画で消失する。テキスト入力側も `input` で即時ステート同期しつつ、操作前に未確定入力をフラッシュする設計にすること。

## Googleサイト埋め込み
- Googleサイトのサンドボックス `iframe` では、ブラウザ設定により `localStorage` アクセス時に `SecurityError` が発生しうる。直接 `localStorage` を呼ばず、必ず `SafeStorage` を利用すること。
- `history.pushState` はiframe内で例外または意図しない遷移を起こすため、画面切替はアプリ内状態またはハッシュを使う。
- 日本語テンプレートの `#タグ` パーサーでは、半角括弧だけでなく全角括弧 `（）` や全角句読点 `：；，．` もタグ名境界として除外しないと、`#数量）` のように隣接記号がタグ名に取り込まれる。
- Googleサイトの埋め込み iframe は `allow="clipboard-write"` を持たないため、`navigator.clipboard.writeText()` を先に呼ぶと Permissions Policy コンソールエラーが出る。同期 `document.execCommand('copy')` を優先実行し、成否に応じて手動全選択コピー枠を出すとエラーゼロかつ確実になる。
- `display: flex` や `display: grid` を持つ要素に HTML の `hidden` 属性で開閉制御を行う場合、クラス指定の詳細度が既定の `[hidden] { display: none }` に勝ってしまうため、CSS ベース層に `[hidden] { display: none !important; }` を必ず定義する。

## プライバシー・プロダクト設計方針
- **定型タブ（プリセット）へのペルソナ（`@`タグ）掲載禁止**: 個人情報の誤送信を防ぐため、定型タブには今後も `@氏名`・`@住所`・`@電話番号` などのペルソナタグを含む定型文を掲載しない。ペルソナは固定7枠（初期：`@氏名`・`@所属`・`@住所`・`@メール`・`@電話番号`・`@活動名`・複数行 `@署名`、項目名は任意でリネーム可）とし、ユーザーがマイタブやワンタイム作成で明示的に使う運用に統一する。
- **バージョニング規則（厳守）**: ユーザーから明示的な指示がない限り、アプリバージョンは **末尾（パッチ番号）のみ** をインクリメントする（例: `0.1.9` → `0.1.10` → `0.1.11`）。メジャー・マイナー番号を勝手に繰り上げないこと。
- **定型座文マスタ（`presets/default-zabuns.txt`）常時同期ルール（厳守）**: 定型タブの座文を更新する際は必ず `presets/default-zabuns.txt` を最新化し、`./scripts/update-presets.sh`（またはコード側から変更した場合は `ruby scripts/sync-presets.rb --export`）で `src/lib/templates-store.js` と完全同期させること。`tests/templates-store.test.js` が毎回の `verify.sh` 実行時に両ファイルの完全一致を自動検査するため、ズレた状態ではビルド検証を通過できない。
- **GitHub Pages ＆ 独自ドメイン切替の相対パス原則（厳守）**: 開発期の GitHub Pages（`/rewrite/` サブパス）と本公開時の独自ドメイン（`/` ルート）を無改修で両立させるため、HTML/CSS/Manifest/SW ではルート絶対パス（`/assets/...` 等）を使わず `./` 相対パスを徹底し、QR共有URLは `QrShare.resolveShareBaseUrl()` で動的解決する（本公開時の独自ドメイン切替は `CNAME` 配置と `QrShare.PUBLIC_SITE_URL` 1行更新のみ）。
