// Cloudflare Pages Function: /go/<plan>
// Squareのサブスク用決済リンクは1回の購入で使い切りになるため、
// アクセスのたびに新しい決済リンクを作って転送する。
// 必要な環境変数: SQUARE_ACCESS_TOKEN（Cloudflare Pages の設定 > 環境変数 に登録）

const PLANS = {
  // CoconeRu. Rest 会員（2026-12〜の新規受付プラン）。旧 CoconeRu. Pass（Start Pass / Pass 2〜4）は加入中の方のみで、新規受付はしない。
  rest3: { id: 'COQ4S7AT6JSYZ75JBACR4IV4', name: 'CoconeRu. Rest 会員｜Rest 3（2か月で3回 ¥18,000）', amount: 18000,
    desc: '2か月ごとに¥18,000。施術60分＋休息20分を3回（1回はMoveのパーソナルピラティス60分・姿勢分析付に置換可、最初の2期まで）。' },
  rest2: { id: 'VATO5QTCJ6KSSVZNXLRAOQNU', name: 'CoconeRu. Rest 会員｜Rest 2（毎月2回 ¥11,000）', amount: 11000,
    desc: '毎月¥11,000。施術60分＋休息20分を月2回。' },
  // 旧 CoconeRu. Pass（2026年の先着キャンペーン価格）。個別にご案内した方専用ページ /pass/c26-entry/ からのみリンクする。
  'c26-start': { id: 'HPI77KFNPOIUWUVCEEXDC55W', name: 'CoconeRu. Pass｜Start Pass（2か月で3回 ¥14,800）', amount: 14800,
    desc: '2か月ごとに¥14,800。施術60分＋休息20分を3回（1回はMoveのパーソナルピラティス60分・姿勢分析付に置換可、最初の2期まで）。2026年キャンペーン価格・登録後は据え置き。' },
  'c26-pass2': { id: 'AHZSN5DJK6DTEQ456GHM6CC6', name: 'CoconeRu. Pass｜Pass 2（毎月2回 ¥9,800）', amount: 9800,
    desc: '毎月¥9,800。施術60分＋休息20分を月2回。2026年キャンペーン価格・登録後は据え置き。' },
  'c26-pass3': { id: '5SC7NCN2JNPYNAETEPCSWTG6', name: 'CoconeRu. Pass｜Pass 3（毎月3回 ¥14,400）', amount: 14400,
    desc: '毎月¥14,400。施術60分＋休息20分を月3回。2026年キャンペーン価格・登録後は据え置き。' },
  'c26-pass4': { id: 'RXLLFPJANP7XVQ3TTYUX3RC7', name: 'CoconeRu. Pass｜Pass 4（毎月4回 ¥18,800）', amount: 18800,
    desc: '毎月¥18,800。施術60分＋休息20分を月4回。2026年キャンペーン価格・登録後は据え置き。' },
};
// 旧プランの入口（チラシ・Instagram等に印刷済み）。決済画面ではなく新プランのページへ案内する。
const RETIRED = ['start', 'pass2', 'pass3', 'pass4'];
const TERMS = '更新の停止は次回更新日の前日まで（次の期から停止）。ご登録後の当期分のキャンセル・返金はできません。未消化分は次の期に1回まで繰越。プラン変更は次の更新から。会員制（都度利用可）。運営：株式会社キャリエ・レゾ／CoconeRu. 横須賀中央本店。';
const LOCATION_ID = 'LAXRQHJ5W5YFX';
const PLANS_PAGE = 'https://coconeru.com/pass/';
const FALLBACK = PLANS_PAGE + '#join';
const fail = (code) => Response.redirect(PLANS_PAGE + '?err=' + code + '#join', 302);

export async function onRequestGet({ params, env, request }) {
  const key = String(params.plan || '').toLowerCase();
  if (RETIRED.includes(key)) return Response.redirect(PLANS_PAGE, 302);
  const plan = PLANS[key];
  if (!plan) return Response.redirect(FALLBACK, 302);
  if (!env.SQUARE_ACCESS_TOKEN) return fail('config');

  const body = {
    idempotency_key: crypto.randomUUID(),
    description: plan.desc + ' ' + TERMS,
    quick_pay: { name: plan.name, price_money: { amount: plan.amount, currency: 'JPY' }, location_id: LOCATION_ID },
    checkout_options: {
      subscription_plan_id: plan.id,
      redirect_url: 'https://coconeru.com/pass/thanks/',
      ask_for_shipping_address: false,
    },
  };
  try {
    const res = await fetch('https://connect.squareup.com/v2/online-checkout/payment-links', {
      method: 'POST',
      headers: {
        'Square-Version': '2025-06-18',
        'Authorization': 'Bearer ' + env.SQUARE_ACCESS_TOKEN,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });
    if (!res.ok) return fail('square');
    const data = await res.json();
    const url = data && data.payment_link && (data.payment_link.long_url || data.payment_link.url);
    if (!url) return fail('nolink');
    return new Response(null, { status: 302, headers: { Location: url, 'Cache-Control': 'no-store' } });
  } catch (e) {
    return fail('exception');
  }
}
