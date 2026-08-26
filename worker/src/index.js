// 診察通訳アプリ用 翻訳中継サーバー (Cloudflare Workers)
//
// ブラウザから Anthropic の API キーを隠すための中継役。
// アプリ(index.html)から POST を受け、Claude に訳させて訳文だけを返す。
// キーは wrangler secret put ANTHROPIC_API_KEY で登録し、コードには一切書かない。

const ALLOWED_ORIGINS = [
  'https://kimuranaika.github.io',   // 本番
  'http://localhost:8735',           // 手元での確認用
];

const LANG_NAMES = {
  'ja': '日本語',
  'en': '英語',
  'es': 'スペイン語',
  'zh-CN': '中国語(簡体字)',
  'ko': '韓国語',
  'vi': 'ベトナム語',
  'pt': 'ポルトガル語',
  'ne': 'ネパール語',
};

const MAX_CHARS = 1000;

function corsHeaders(origin) {
  return {
    'Access-Control-Allow-Origin': ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin',
  };
}

function json(body, status, cors) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...cors },
  });
}

// 診察という文脈を Claude に伝えるための指示。
// ここが Google 翻訳や DeepL にはできない部分。
function buildSystemPrompt(fromName, toName) {
  return [
    'あなたは診察室に置かれた通訳機です。医師と外国人患者の会話を、その場で一文ずつ訳します。',
    `入力は${fromName}の発話です。これを${toName}に訳してください。`,
    '',
    '守ること:',
    '- 訳文だけを出力する。前置き・説明・注釈・引用符・原文の再掲は一切付けない。',
    '- 意味を足さない。書かれていないことを推測して補わない。',
    '- 意味を省かない。とくに薬の飲み方(頓服・食後・1日◯回など)、回数、期間、体の部位、日時、数値は必ず訳文に残す。',
    '- 話し言葉として自然な言い回しにする。直訳調にしない。',
    '- 慣用表現は字面ではなく意味で訳す(例: "under the weather" は天気ではなく体調が悪いこと)。',
    '- 患者に向けた発話は、専門用語を避けた平易な言い方にする。',
    '- 入力は音声認識の結果なので、句読点がなかったり文が途中で切れていることがある。その場合も分かる範囲で自然に訳す。',
    '- 人名・薬品名などの固有名詞は無理に訳さずそのまま残す。',
  ].join('\n');
}

// effort を受け付けないモデル(Haiku 4.5 など)には送らない。送ると 400 になる。
const NO_EFFORT = /haiku|sonnet-4-5|claude-3/;

function buildPayload(env, from, to, text) {
  const model = env.MODEL || 'claude-opus-5';
  const payload = {
    model,
    max_tokens: 2000,
    system: buildSystemPrompt(LANG_NAMES[from], LANG_NAMES[to]),
    messages: [{ role: 'user', content: text }],
  };
  // 翻訳は考え込む必要がないので、待ち時間を短くするため effort は low
  if (!NO_EFFORT.test(model)) payload.output_config = { effort: 'low' };
  return payload;
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const cors = corsHeaders(origin);

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (request.method !== 'POST') return json({ error: 'method_not_allowed' }, 405, cors);
    if (!ALLOWED_ORIGINS.includes(origin)) return json({ error: 'forbidden_origin' }, 403, cors);

    let body;
    try {
      body = await request.json();
    } catch {
      return json({ error: 'bad_json' }, 400, cors);
    }

    const text = String(body.text || '').trim();
    const from = body.from;
    const to = body.to;

    if (!text) return json({ error: 'empty_text' }, 400, cors);
    if (text.length > MAX_CHARS) return json({ error: 'too_long' }, 413, cors);
    if (!LANG_NAMES[from] || !LANG_NAMES[to]) return json({ error: 'bad_lang' }, 400, cors);
    if (from === to) return json({ translation: text }, 200, cors);
    if (!env.ANTHROPIC_API_KEY) return json({ error: 'no_api_key' }, 503, cors);

    let res;
    try {
      res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-api-key': env.ANTHROPIC_API_KEY,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify(buildPayload(env, from, to, text)),
      });
    } catch (e) {
      return json({ error: 'network', detail: String(e).slice(0, 200) }, 502, cors);
    }

    if (!res.ok) {
      const detail = await res.text();
      return json({ error: 'upstream', status: res.status, detail: detail.slice(0, 300) }, 502, cors);
    }

    const data = await res.json();
    if (data.stop_reason === 'refusal') return json({ error: 'refusal' }, 502, cors);

    const out = (data.content || [])
      .filter(b => b.type === 'text')
      .map(b => b.text)
      .join('')
      .trim();

    if (!out) return json({ error: 'empty_result' }, 502, cors);
    return json({ translation: out, model: data.model }, 200, cors);
  },
};
