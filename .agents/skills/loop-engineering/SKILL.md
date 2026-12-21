---
name: loop-engineering
description: >-
  Run a structured Loop Engineering iteration (Spec -> Implement -> Build -> Verify -> Record)
  to develop and validate a Google Sites web application in this workspace.
  Use when implementing features, fixing bugs, or running autonomous improvement loops
  defined in specs/app-spec.md and loop/backlog.md.
---

# Loop Engineering Runbook

このスキルは、仕様駆動かつ自動検証ベースの「ループエンジニアリング」を確実に回すための標準手順です。

## 事前確認（Phase 0: Context Load）

ループを始める前に、必ず以下を読み込む。
1. [specs/app-spec.md](../../../specs/app-spec.md) — アプリのゴール・機能要件・受け入れ条件
2. [loop/config.json](../../../loop/config.json) — 反復上限・必須ゲート・サイズ上限
3. [loop/state.json](../../../loop/state.json) — 現在のイテレーション状態とエラー履歴
4. [loop/backlog.md](../../../loop/backlog.md) — 未完了タスク一覧
5. [loop/lessons.md](../../../loop/lessons.md) — 過去の失敗から得たルール

## 反復手順（Phase 1〜5）

### Step 1: タスク選定（Plan）
- `loop/backlog.md` から最優先の未完了タスク（`- [ ]`）を1つ選ぶ。
- 仕様に曖昧さがあり、UIや業務要件の判断が必要な場合は、推測で暴走せずユーザーに確認する。

### Step 2: 実装とテスト作成（Act）
- 純粋なロジックは `src/lib/` に配置し、`src/app.js` から利用する。
- 永続化が必要な場合は必ず `SafeStorage`（`src/lib/safe-storage.js`）を使う。
- 新規ロジックやバグ修正に対応するテストを `tests/` に追加する。

### Step 3: 単一HTMLビルド（Build）
- 以下のコマンドで Googleサイト埋め込み用単一HTMLファイルを生成する。
  ```bash
  ./scripts/build.sh
  ```
- 出力先: `dist/google-sites-embed.html`

### Step 4: 自動検証ゲート実行（Verify / Proof）
- 以下のコマンドで全自動ゲートを実行する。
  ```bash
  ./scripts/verify.sh
  ```
- チェック内容:
  1. `build`: ビルド成功・成果物の存在確認
  2. `js_syntax`: `src/**/*.js` および `dist/google-sites-embed.html` 内のインラインJS構文チェック（Node.js 優先 / macOS `jsc` フォールバック）
  3. `unit_tests`: `tests/*.test.js` 全件実行（Node.js 優先 / macOS `jsc` フォールバック）
  4. `google_sites_audit`: 単一HTML完結性、iframe安全性、`SafeStorage` 利用、レスポンシブ設定、XSS/危険APIチェック、バンドルサイズ上限チェック
- 実行結果の詳細は `loop/last-verify.json` に保存される。

### Step 5: 視覚検証（UI変更時・任意または最終確認）
- 大きなUI変更やリリース前確認の際はローカルサーバーを起動し、`preview/google-sites-simulator.html` でデスクトップ/モバイル表示・iframe内動作を確認する。
  ```bash
  ./scripts/preview.sh
  ```
- 確認URL: `http://127.0.0.1:4174/preview/google-sites-simulator.html`（ポートは `loop/config.json` に従う）

### Step 6: 判定・記録・分岐（Evaluate & Record）
- **全ゲート PASS の場合**:
  - `loop/backlog.md` の該当タスクを `- [x]` に更新する。
  - 再利用可能な知見があれば `loop/lessons.md` に1〜3行で追記する。
  - 次のタスクへ進むか、全タスク完了なら終了してユーザーへ成果物（`dist/google-sites-embed.html`）と Googleサイトへの公開手順を案内する。
- **いずれかのゲート FAIL の場合**:
  - `loop/last-verify.json` のエラー原因を読み取り、修正方針を立てて Step 2 に戻る。
  - `loop/state.json` の `iteration` が `loop/config.json` の `max_iterations` に達したか、`consecutive_same_error` が `max_consecutive_same_errors` に達した場合はループを停止し、ユーザーへエスカレーションする。
