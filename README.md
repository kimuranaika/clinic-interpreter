# 診察通訳 (Clinic Interpreter)

診察室で iPad を医師と患者の間に平置きして使う、対面翻訳アプリ。
`index.html` 一枚で完結(ビルド不要)。

## 画面の向き
- **上半分 = 患者側**(180度回転して表示。患者から見ると正立)
- **下半分 = 医師側**(日本語)
- 中央の黒いバーで患者の言語を切り替える(英語・スペイン語・中国語・韓国語・ベトナム語・ポルトガル語・ネパール語)

## 使い方
1. 話す人が自分側の丸いボタンをタップ → 話す → もう一度タップで終了
2. 話した内容が文字になり、相手側には翻訳が表示される
3. 「🔊 読み上げ」がオンだと、翻訳を音声でも読み上げる
4. 「🗑 クリア」で会話履歴を消す(診察が終わるごとに推奨)

## 仕組み
- 音声認識: ブラウザ内蔵の Web Speech API(Safari / Chrome / Edge 対応)
- 翻訳: Google 翻訳の非公式エンドポイント(APIキー不要。ただし無保証なので、本格運用時は正式な翻訳APIへの置き換えを検討)
- 読み上げ: ブラウザ内蔵の speechSynthesis

## 動作確認(Mac)
Claude Code の Browser プレビュー(`shinsatsu-tsuyaku`)、または:

```bash
python3 -m http.server 8735 --directory "/Users/kimurahitoshi/Claude test/診察通訳"
```

を実行して http://localhost:8735 を開く。初回はマイク許可が必要。

## 公開URL(iPad はこちらを開く)
**https://kimuranaika.github.io/clinic-interpreter/**

GitHub Pages(リポジトリ: kimuranaika/clinic-interpreter、公開リポジトリ)で配信。
ブラウザのマイクは https のサイトでしか動かないため(localhost だけ例外)、
iPad の Safari では必ずこの URL を開くこと。初回にマイク許可のダイアログが出るので「許可」する。
ホーム画面に追加しておくとアプリのように起動できる。

### 必ず Safari で開くこと(重要)
iOS では **Safari 以外のブラウザではマイクが使えない**。これは Apple の仕様で、
Chrome / Edge / Firefox はもちろん、LINE や Google アプリの中で開いた
「アプリ内ブラウザ」もすべて対象。

対策として、Safari 以外で開くと**自動で「Safari で開いてください」の案内画面が出る**ようにしてある。
その場合は画面の指示どおり、⋮ や共有ボタンから「Safariで開く」を選ぶか、
URL をコピーして Safari のアドレス欄に貼り付ける。

Safari で開いてもマイクが拒否される場合:
1. 設定 → Safari → マイク → **「確認」**
2. 設定 → プライバシーとセキュリティ → マイク → **Safari をオン**
3. ページを再読み込みして、もう一度マイクボタンを押す → **「許可」**

### 更新のしかた
このフォルダの `index.html` を編集した後、リポジトリに push すると1〜2分で公開に反映される:

```bash
cd /path/to/clinic-interpreter-clone && cp "/Users/kimurahitoshi/Claude test/診察通訳/index.html" . && git commit -am "update" && git push
```

(Claude Code に「診察通訳を更新して公開に反映して」と頼めばよい)

## 注意
- 機械翻訳なので、診断・同意取得などの重要な説明は必ず内容を確認すること
- 音声認識・翻訳ともにインターネット接続が必要
- 認識が途中で止まったら、もう一度ボタンを押せば続きから話せる
