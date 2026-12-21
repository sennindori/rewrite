---
description: ループエンジニアリングを用いてGoogleサイト公開用Webアプリを自律的に設計・実装・検証するためのプロジェクトルール
---

# Loop Engineering Rules (Google Sites Web App)

このワークスペースは、**ループエンジニアリング（Loop Engineering）** の手法で **Googleサイト公開用Webアプリ** を開発するための基盤です。
単発のプロンプトで場当たり的にコードを書くのではなく、必ず以下のフィードバックループに従って開発してください。

## 1. 基本サイクル（The Loop）

```text
[Spec / Backlog] -> [Implement (src/ + tests/)] -> [Build (dist/)] -> [Verify (Automated Gates)] -> [Record State] -> (All Pass? -> Exit / Else -> Fix & Iterate)
```

1. **仕様と状態を確認する**: 作業開始前に `specs/app-spec.md`、`loop/backlog.md`、`loop/state.json`、`loop/lessons.md` を読む。
2. **小さく実装する**: 1回のループで扱うタスクは1〜2項目に絞り、ビジネスロジックはDOM非依存モジュール（`src/lib/`）に分離し、対応するユニットテストを `tests/` に追加する。
3. **ビルドする**: `./scripts/build.sh` を実行し、Googleサイト貼り付け用の単一HTMLファイル `dist/google-sites-embed.html` を生成する。
4. **客観的に検証する（Maker-Checker原則）**: コードを書いた自分の感覚だけで完了判定せず、必ず `./scripts/verify.sh` を実行して全必須ゲートを通過させる。UI変更がある場合は `./scripts/preview.sh` とブラウザ検証（`preview/google-sites-simulator.html`）も実施する。
5. **状態を記録する**: 検証結果・学んだ教訓・タスク進捗を `loop/state.json`、`loop/history.md`、`loop/lessons.md`、`loop/backlog.md` に反映する。

## 2. Googleサイト公開のための必須制約（Google Sites Guardrails）

Googleサイト（埋め込みコード / ページ全体への埋め込み）で確実に動作させるため、以下を厳守すること。

- **単一HTML完結（Self-Contained Bundle）**: 本番成果物 `dist/google-sites-embed.html` には相対パスの外部JS/CSS（`<script src="./...">`、`<link href="./...">`）を残さない。必ず `./scripts/build.sh` でインライン化する。
- **iframeサンドボックス耐性**:
  - `window.top` や `parent.document` に直接アクセスしない（クロスオリジン `SecurityError` の原因）。
  - `history.pushState` / `history.replaceState` でURLパスを書き換えない（状態管理またはハッシュ `#` を使用）。
  - `localStorage` / `sessionStorage` を直接呼ばず、必ず `src/lib/safe-storage.js`（`SafeStorage`）を経由する（サードパーティCookie制限下でもメモリフォールバックでクラッシュしないようにする）。
- **レスポンシブ＆iframe最適化**:
  - `meta name="viewport"` と `box-sizing: border-box` を必須とする。
  - 固定の画面幅（例: `width: 1200px`）を強制せず、Googleサイトの埋め込み枠幅（モバイル〜デスクトップ）に追従させる。
- **安全性と軽量性**:
  - `eval()` や `document.write()` を使わない。
  - ユーザー入力を `innerHTML` に直接展開せず、`textContent` またはエスケープ処理を使う。
  - 成果物サイズは `loop/config.json` の `bundle_size_limit_kb` 以内に保つ。

## 3. 停止条件とガードレール（Stop Conditions）

`loop/config.json` に定義された以下のルールを厳守する。

- **完了条件（Exit Condition）**: 対象タスクの受け入れ条件を満たし、かつ `./scripts/verify.sh` の全必須ゲートが `PASS`（終了コード `0`）になった場合のみ完了とする。
- **反復上限（Max Iterations）**: 1タスクあたりの自動修正ループは `max_iterations`（デフォルト5回）を上限とする。
- **同一エラー連続停止（Stuck Detection）**: 同じゲート・同じ原因のエラーが `max_consecutive_same_errors`（デフォルト2回）連続で解消できない場合は、無理にループを続けず `loop/state.json` のステータスを `blocked_needs_human` とし、原因と選択肢をユーザーに報告して判断を仰ぐ（Human-in-the-Loop）。
- **テスト改ざん禁止**: 検証を通すためだけにテストを削除・無効化したり、`scripts/verify.rb` のチェックを緩めてはならない。

## 4. 開発環境・リモートエージェント対応に関する注意

- ビルド・検証・プレビューは **Linux（Antigravity Remote Agents / GitHub Actions）および macOS の両方で動作するクロスプラットフォーム構成** になっている。
- JS構文チェック・ユニットテスト（`scripts/verify.rb`, `tests/runner.js`, `scripts/sync-presets.rb`）は **Node.js を自動優先** し、Node.js 未導入の macOS 環境でも `jsc`（JavaScriptCore）へ自動フォールバックする（環境変数 `REWRITE_JS_RUNTIME=node|jsc` で明示指定も可能）。
- プレビューサーバー（`scripts/preview.sh`）は `node` があればゼロ依存の `scripts/preview.js` を起動し、なければ `scripts/preview.rb`（WEBrick）へフォールバックする。
- 新規コンテナ／リモート環境での初回セットアップは `./scripts/setup-remote-env.sh` を実行すること（Android CLI ビルドも行う場合は `--install-android-sdk` を付与）。
- 外部フロントエンドフレームワークや不要なバンドラは増やさず、素の HTML / CSS / モダン Vanilla JS ＋ Capacitor 構成を維持すること。
