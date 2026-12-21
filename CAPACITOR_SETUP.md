# #RE:WRITE Capacitor（iOS / Android ストアアプリ）運用ガイド

Googleサイト埋め込み版（`dist/google-sites-embed.html`）と **完全同一のソースコード（`src/`）** から、iOS（App Store）および Android（Google Play）向けネイティブアプリをビルドできるデュアル構成です。

## 1. 現在の設定概要
- **フレームワーク**: Capacitor 9.2（iOS は Swift Package Manager 構成のため CocoaPods 不要）
- **アプリ名**: `#RE:WRITE`
- **仮アプリID（Bundle ID / Application ID）**: `io.github.sennindori.rewrite`
  - ※ ストア公開前に独自ドメインをお持ちの場合は `capacitor.config.json`・`ios/`・`android/` の ID を差し替えてください。
- **Web ビルド出力先（`webDir`）**: `dist/web/`（`ruby scripts/build-web.rb` で `src/` から同期）
- **導入済み公式プラグイン（7種）**:
  - `@capacitor/app`（Android 戻るボタン制御）
  - `@capacitor/clipboard`（OS ネイティブクリップボード）
  - `@capacitor/filesystem` ＋ `@capacitor/share`（座文鑑別書 PNG / QR PNG のネイティブ共有・保存）
  - `@capacitor/geolocation`（`#現在地` のアプリ内直接GPS取得 — 外部ポップアップ不要）
  - `@capacitor/haptics`（ジェム作成・獲得・アンロック時の軽い触覚フィードバック）
  - `@capacitor/status-bar`（ノッチ・ステータスバー配色最適化）

## 2. 日常の開発・同期コマンド（`apps/rewrite/` で実行）

```bash
# Googleサイト版（単一HTML）の検証＆ビルド（従来通り・ゼロ依存）
./scripts/verify.sh

# Googleサイト版 ＋ Capacitor用 dist/web/ を両方ビルド
npm run build:all

# 最新ソースを dist/web/ へ反映し、ios/ と android/ へ同期
npm run cap:sync

# iOSプロジェクトを Xcode で開く（要 Xcode）
npm run cap:ios

# Androidプロジェクトを Android Studio で開く（要 Android Studio）
npm run cap:android
```

## 3. 実機ビルド・ストア申請前の準備ステップ

### iOS（App Store）
1. Mac App Store から **Xcode** をインストールし、初回起動後に `sudo xcode-select -s /Applications/Xcode.app/Contents/Developer` を実行。
2. `npm run cap:ios` で Xcode を開き、`Signing & Capabilities` で Apple Developer アカウント（Team）と本番 Bundle Identifier を設定。
3. アプリアイコン（`src/assets/app-icon.jpg` を 1024×1024 PNG 化）を `Assets.xcassets/AppIcon` へ配置。
4. 実機テスト → `Product > Archive` → App Store Connect へアップロード。

### Android（Google Play）
1. **Android Studio**（同梱 JDK 含む）をインストール。
2. `npm run cap:android` で Android Studio を開き、Gradle 同期完了後にエミュレータ／実機で動作確認。
3. `Build > Generate Signed App Bundle / APK` で署名鍵（`.jks`）を作成し、リリース用 `.aab`（Android App Bundle）を出力して Google Play Console へアップロード。

### ストア審査チェックリスト
- [ ] 本番用アプリID（`appId`）確定
- [ ] アプリアイコン・スプラッシュ画面設定（`npx @capacitor/assets generate` 利用可）
- [ ] プライバシーポリシーURLの準備（位置情報は `#現在地` 生成時のみ端末内処理・サーバー送信なし）
- [ ] 将来の Pro プラン課金時は Apple IAP / Google Play Billing（例: RevenueCat / `cordova-plugin-purchase`）を `PlanEntitlements` へ接続
