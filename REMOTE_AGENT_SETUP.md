# `#RE:WRITE` リモートエージェント（クラウド）開発環境ガイド

PC が手元になくても **GitHub + Antigravity Remote Agents + GitHub Actions** で `#RE:WRITE` の開発・自動検証・ビルド・配布準備を継続するための構成と手順です。

---

## 1. 整備済みのクラウド対応構成

| コンポーネント | パス | 役割 |
| :--- | :--- | :--- |
| クロスプラットフォーム検証 | `scripts/verify.rb`, `scripts/sync-presets.rb`, `tests/runner.js` | Linux（Node.js）と macOS（Node.js / `jsc`）の両方で全 4 ゲート・78 ユニットテストを実行（`REWRITE_JS_RUNTIME=node\|jsc` 切替可） |
| クロスプラットフォームプレビュー | `scripts/preview.js`, `scripts/preview.sh` | Node.js 標準 `http` 製サーバー（Ruby 3+ で WEBrick が無い Linux 環境でも動作） |
| リモート環境自動セットアップ | `scripts/setup-remote-env.sh` | Node/Ruby 確認、`npm ci`、権限付与、検証実行（`--install-android-sdk` で Linux に Android SDK も導入可） |
| Dev Container 定義 | `.devcontainer/devcontainer.json` | Node 22 + Ruby 3.3 + JDK 21 + GitHub CLI 入りコンテナ定義 |
| Web CI & 成果物配布 | `.github/workflows/ci-web.yml` | Push / PR ごとに `./scripts/verify.sh` ＋ `npm run build:all` を実行し、`dist/google-sites-embed.html` を Artifact 出力 |
| GitHub Pages 自動デプロイ | `.github/workflows/deploy-gps-helper.yml` | `gps-helper/`（`gps-helper.html`, `share.html`）変更時に GitHub Pages へ自動公開 |
| Android クラウドビルド | `.github/workflows/build-android.yml` | `ubuntu-latest` で Debug APK 自動生成、タグ Push / 手動実行で署名済み Release AAB 生成 |
| iOS クラウドビルド | `.github/workflows/build-ios.yml` | `macos-latest` でシミュレータビルド検証（署名不要）、手動実行＋Secrets で署名済み IPA 生成 |
| 環境変数ベース Android 署名 | `android/app/build.gradle` | `REWRITE_KEYSTORE_*` 環境変数が揃っている時のみ `signingConfigs.release` を有効化（鍵の直書きゼロ） |

---

## 2. 初回のみ必要な GitHub 公開手順（手元 PC で 1 回だけ実施）

現在このディレクトリは未 Git 化のため、初回のみ GitHub へ Push してください（`apps/rewrite/` を独立リポジトリにする構成を前提としています）。

```bash
cd /Users/tamakihiroshi/Downloads/Antigravity作業フォルダ/apps/rewrite

# 1. Git 初期化（初回のみ）
git init -b main
git config user.name "<あなたの名前>"
git config user.email "<GitHub登録メール>"

# 2. 除外対象が機能していることを確認（node_modules, ios/build, local.properties 等が出ないこと）
git status

# 3. 初回コミット & GitHub リポジトリへ Push
git add .
git commit -m "chore: setup RE:WRITE remote-ready dev & CI environment"
git remote add origin https://github.com/<ユーザー名>/<リポジトリ名>.git
git push -u origin main
```

### GitHub Pages の有効化（任意・補助ページ自動公開を使う場合）
1. GitHub リポジトリの **Settings → Pages → Build and deployment → Source** を **GitHub Actions** に変更します。
2. 以降、`gps-helper/` を更新して `main` へマージするだけで自動公開されます。
   - ※既存公開先 `https://sennindori.github.io/rewrite/` に合わせる場合は、リポジトリ名を `rewrite`（ユーザー `sennindori`）にしてください。

---

## 3. GitHub Actions 用 Secrets（ストア向けリリースビルドを使う時のみ設定）

Debug ビルド・Web 検証・iOS シミュレータ検証は **Secrets 未設定のまま** すぐ動作します。
ストア提出用の署名ビルドをクラウドで行う場合にのみ、リポジトリの **Settings → Secrets and variables → Actions** へ登録してください。

### Android リリース署名（`.aab` 生成用）
| Secret 名 | 内容 |
| :--- | :--- |
| `ANDROID_KEYSTORE_BASE64` | リリース用 `.jks` ファイルを `base64` エンコードした文字列 |
| `ANDROID_KEYSTORE_PASSWORD` | キーストアのパスワード |
| `ANDROID_KEY_ALIAS` | 鍵のエイリアス名 |
| `ANDROID_KEY_PASSWORD` | 鍵のパスワード |

### iOS リリース署名（`.ipa` 生成用）
| Secret 名 | 内容 |
| :--- | :--- |
| `IOS_CERT_P12_BASE64` | Apple Distribution 証明書（`.p12`）を `base64` エンコードした文字列 |
| `IOS_CERT_PASSWORD` | `.p12` のエクスポートパスワード |
| `IOS_PROVISION_PROFILE_BASE64` | 対象 Bundle ID の `.mobileprovision` を `base64` エンコードした文字列 |
| `IOS_TEAM_ID` | Apple Developer Team ID（10文字） |
| `IOS_EXPORT_METHOD` | 任意（既定: `app-store-connect`） |

---

## 4. Antigravity Remote Agents での日常開発フロー

1. Remote Agent に GitHub リポジトリを接続してタスクを指示する。
2. 初回コンテナ起動時（または必要に応じて）`./scripts/setup-remote-env.sh` を実行する。
3. `src/`・`tests/`・`presets/` を編集する（プリセット変更時は `./scripts/update-presets.sh`）。
4. `./scripts/verify.sh` を実行し、全 4 ゲート（`build`, `js_syntax`, `unit_tests`, `google_sites_audit`）が **PASS** になることを確認する。
5. PR 作成・マージ後、GitHub Actions が自動で以下を生成して Artifact に保存する：
   - Google サイト貼り付け用 `dist/google-sites-embed.html`（`CI - Web Verify & Build`）
   - Android 検証用 `app-debug.apk`（`Build Android`）
   - iOS ビルド検証（`Build iOS`）

---

## 5. ローカル／手動でしかできない残り作業（クラウド代替不可）

以下はクラウド環境から直接は完結できないため、必要なタイミングのみ手元端末・ブラウザで実施してください。

- [ ] **Google サイト本番公開**: GitHub Actions の Artifact から `dist/google-sites-embed.html` を取得し、Google サイト編集画面へ貼り付けて「公開」を押す（公式デプロイ API がないため）。
- [ ] **実機最終確認**: iPhone / Android 実機での GPS 測位・Haptics・OS 共有シート・写真保存・端末再起動後の永続復元チェック。
- [ ] **アプリストア初回手続き**: App Store Connect / Google Play Console でのアプリ登録、本番 `appId` 確定、証明書・アップロード鍵の発行、審査対応。
