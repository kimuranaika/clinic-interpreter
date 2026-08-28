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
4. 「🗑 全部消す」で会話履歴を消す(診察が終わるごとに推奨)

## 聞き間違いを直す
音声認識は同音異義語をよく間違える(例:「お支払いは」→「石原は」)。
**自分が話した吹き出しの下にだけ**、3つのボタンが出る。相手側には出ないので、
患者さんの画面に操作ボタンが見えて混乱することはない。

| ボタン | 動作 |
|---|---|
| ✏️ 修正 | 文字を直接書き直せる。「訳す」を押すと訳し直して、相手側の表示も差し替わる |
| 🔄 言い直す | その発言を消して、すぐにマイクが開く。もう一度話すだけでよい |
| 🗑 削除 | その発言だけを両側から消す |

さらに、**録音中に「✕ 取り消す」**を押すと、聞き取った内容を捨てて何も残さずに終われる
(マイクボタンをもう一度押すと「確定」になるので、捨てたいときはこちらを押す)。

### 確認してから訳すモード
中央バーの「✓ 確認してから訳す」をオンにすると、**話した内容を確認して
「訳して送る」を押すまで翻訳しない**。相手側には「確認中」とだけ表示され、
誤訳が読み上げられることもない。

- **ふだんはオフ**のまま使う(会話のテンポが速い)
- **診断結果・薬の説明・同意の確認**など、間違えたら困る場面だけオンにする

## 表示の意味
- 自分の吹き出しが**オレンジ色の枠**= 確認待ち(「訳して送る」を押すと訳される)
- 相手側に**薄い文字**が出ている = まだ訳している途中
- 吹き出しが**赤**= 翻訳に失敗(通信エラー)。ボタンを押すと再試行できる

## 仕組み
- 音声認識: ブラウザ内蔵の Web Speech API(Safari / Chrome / Edge 対応)
- 翻訳: **Claude(Anthropic API)**。Cloudflare Workers 上の中継サーバー経由
- 読み上げ: ブラウザ内蔵の speechSynthesis

### 翻訳エンジンについて
中央バー右端に、いまどちらで訳しているかが出る。

| 表示 | 意味 |
|---|---|
| `AI通訳` | 正常。Claude が「診察の会話」という文脈込みで訳している |
| `⚠ 簡易翻訳` | 中継サーバーに繋がらず Google 翻訳に退避中。訳の質が落ちるので注意 |

Claude を使う理由は、Google/DeepL では以下が落ちるため(2026-08-26 に実測):

- 慣用句: "under the weather" → 「天気が悪い」(正: 体調がすぐれない)
- 日本語の含み: 「様子を見ましょう」 → "Let's take a look"(意味が逆)
- 服用方法の欠落: 「痛み止めを頓服で出します」 → "I'll give you some painkillers"(頓服が消える)

中継サーバーに「これは診察の会話です・服用方法は省略しないこと」と指示することで、
この3つをまとめて防いでいる。

### 中継サーバー(worker/)
`worker/src/index.js` が Cloudflare Workers 上で動く。APIキーをブラウザに晒さないための中継役。

- URL: https://clinic-interpreter-api.kimura-clinic.workers.dev
- Cloudflare アカウント: kimuranaikashounika@gmail.com
- **APIキーはコードにもGitにも入っていない**。Cloudflare の secret に登録してある

更新するとき:

```bash
cd "/Users/kimurahitoshi/Claude test/診察通訳/worker" && npx wrangler deploy
```

### モデルの選定(2026-08-26 実測)
診察文12件で比較した結果、**claude-haiku-4-5 を採用**。

| モデル | 正答 | 応答速度(中央値) |
|---|---|---|
| claude-opus-5 | 12/12 | 約2,700ms |
| **claude-haiku-4-5** | **12/12** | **約850ms** |
| (参考)Google翻訳 | 9/12 | 約300ms |

訳文の質は両モデルとも差がなく、Haiku が3倍速いため速度を優先した。
より丁寧な訳が欲しくなったら `worker/wrangler.jsonc` の `MODEL` を
`claude-opus-5` や `claude-sonnet-5` に書き換えて再デプロイする。

注意: Haiku 4.5 は `effort` パラメータ非対応。`src/index.js` の `NO_EFFORT` で送り分けている。

APIキーを入れ替えるとき:

```bash
cd "/Users/kimurahitoshi/Claude test/診察通訳/worker" && npx wrangler secret put ANTHROPIC_API_KEY
```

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

### 「ホーム画面に追加」は使わないこと(重要)
iOS では、ホーム画面のアイコンから「独立アプリ」として起動すると
**音声認識(webkitSpeechRecognition)が動かない**。Safari で開けば動く。
アプリ側で独立起動を検出して案内を出すようにしてあるが、そもそも追加しないのが安全。

よく使うなら Safari の**「お気に入りに追加」**にしておく。
(`apple-mobile-web-app-capable` メタタグは 2026-08-26 に削除済み。再追加しないこと)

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
