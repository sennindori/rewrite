# #RE:WRITE（Loop Engineering — Google Sites Edition）

PathClarity の汎用ループエンジニアリング基盤を再利用して作成した、**Googleサイト公開用Webアプリ**の独立開発ディレクトリです。

## 構成要素

| 構成要素 | パス | 役割 |
| :--- | :--- | :--- |
| ルール & スキル | `GEMINI.md`, `.agents/skills/loop-engineering/SKILL.md` | ループ開発手順と Google サイト制約・リモートエージェント対応 |
| リモート開発 & CI/CD | `REMOTE_AGENT_SETUP.md`, `.devcontainer/`, `.github/workflows/` | GitHub + Antigravity Remote Agents / GitHub Actions 向け環境 |
| 仕様 & 技術制約 | `specs/app-spec.md`, `specs/google-sites-constraints.md` | アプリ要件・受け入れ条件・Google サイト制約 |
| ガードレール設定 | `loop/config.json` | 反復上限・同一エラー連続停止・バンドル上限（512 KB） |
| 状態 & メモリ | `loop/state.json`, `loop/backlog.md`, `loop/history.md`, `loop/lessons.md` | イテレーション状態・タスクキュー・履歴・再発防止知見 |
| アプリ & テスト | `src/` (`index.html`, `styles.css`, `app.js`, `lib/`), `tests/` | DOM非依存ロジック + UI + ユニットテスト |
| ビルド・検証・プレビュー | `scripts/build.sh`, `scripts/verify.sh`, `scripts/preview.sh`, `scripts/loop-status.sh`, `scripts/reset-task.sh` | 単一HTML生成・自動検証・ローカルシミュレーター・タスク切替 |

## 使い方

```bash
cd apps/rewrite

# 0. リモート / 初回環境セットアップ（Linux / macOS 両対応）
./scripts/setup-remote-env.sh

# 1. ビルド＆全4自動ゲート検証（Node.js 優先 / macOS jsc 自動フォールバック）
./scripts/verify.sh

# 2. Googleサイト埋め込みシミュレーター起動
./scripts/preview.sh

# 3. 現在のループ状態確認
./scripts/loop-status.sh

# 4. 新しいタスクを開始（iteration とエラーカウンタをリセット）
./scripts/reset-task.sh "次のタスク名"
```

## Googleサイトへの公開手順

1. `./scripts/verify.sh` が全ゲート **PASS** であることを確認します。
2. 生成された `dist/google-sites-embed.html` の内容をコピーします（プレビュー画面の「埋め込みHTMLをコピー」でも可）。
3. Googleサイト編集画面の「挿入」→「埋め込む」→「埋め込みコード」（または「ページ」→「＋」→「ページ全体への埋め込み」）へ貼り付けて公開します。
