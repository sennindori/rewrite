# `#RE:WRITE` 外部 GPS ヘルパー公開ガイド

Googleサイトの「埋め込みコード」は親 `iframe` に `allow="geolocation"` 権限がないため、iframe 内部から直接 `navigator.geolocation` を呼ぶことができません。
この **`gps-helper.html`（単一ファイル・約 6 KB・サーバー処理なし）** を無料の HTTPS 静的ホスティングに 1 枚配置し、`#RE:WRITE` の「設定」画面に URL を登録すると、**Googleサイト埋め込みのまま 1 タップで本物の GPS 座標を取得して自動反映**できます。

---

## 仕組みと安全性
1. `#RE:WRITE` の `#現在地` にある **「GPS」** ボタンを押すと、1回限りのランダムトークン（`nonce`）付きで `gps-helper.html` を新しいウィンドウ／タブで開きます。
2. `gps-helper.html` はトップレベル画面として開くため、ブラウザの位置情報許可ダイアログが正常に動作します。
3. 取得した座標（GoogleマップURL）を `window.opener.postMessage()` で `#RE:WRITE` へ直接返送し、自動で閉じます（サーバーへは一切送信・保存しません）。
4. `#RE:WRITE` 側は **①登録済みヘルパーURLのオリジン一致 ②1回限り `nonce` 一致 ③座標範囲の妥当性** を厳格検証してから `#現在地` 欄へ自動入力します。

---

## 無料公開の手順（いずれか1つ・約1〜2分）

### 方法A：GitHub Pages（おすすめ・完全無料）
1. GitHub で公開リポジトリ（例：`rewrite-gps-helper`）を作成します。
2. `gps-helper.html` をリポジトリ直下へアップロード（または `index.html` にリネームして配置）します。
3. リポジトリの **Settings → Pages → Branch: `main` / `/ (root)`** を選んで **Save** を押します。
4. 発行された HTTPS URL（例：`https://<ユーザー名>.github.io/rewrite-gps-helper/gps-helper.html`）を控えます。

### 方法B：Cloudflare Pages / Netlify Drop（ドラッグ＆ドロップで30秒）
1. `gps-helper/` フォルダごと Netlify Drop または Cloudflare Pages へドラッグ＆ドロップで公開します。
2. 発行された `https://...` の URL に `/gps-helper.html` を付けたアドレスを控えます。

### 方法C：Firebase Hosting
1. Firebase プロジェクトの公開ディレクトリ（`public/`）に `gps-helper.html` を配置して `firebase deploy --only hosting` を実行します。
2. `https://<project-id>.web.app/gps-helper.html` を控えます。

---

## `#RE:WRITE` 側への設定手順
1. Googleサイト上の `#RE:WRITE` を開き、右上の **「設定」** ボタンを押します。
2. **「現在地 GPS ヘルパー連携」** 欄に、公開した `https://.../gps-helper.html` の URL を貼り付けて **「保存」** を押します。
3. 必要なら **「テスト起動」** を押して現在地が返ってくることを確認します。
4. 以降、`#現在地` を含む定型文（例：`推し活` → `現場待ち合わせ`、`教育` → `部活・クラブ連絡`）で **「GPS」** ボタンを押すだけで、1タップで現在地の Google マップ URL が自動入力されます。

> **ローカル動作確認用 URL（開発プレビュー起動時）**
> `http://127.0.0.1:4174/gps-helper/gps-helper.html`
