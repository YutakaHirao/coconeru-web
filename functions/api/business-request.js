// Cloudflare Pages Function: POST /api/business-request
// 法人ページの資料請求フォームを受け取り、社内の担当者へメールで知らせる（Cloudflare Email Service の REST API を使用）。
//
// 公開前に Cloudflare 側で必要な準備:
//  1. Email Service > Email Sending で、送信用のサブドメイン form.coconeru.com を登録する（coconeru.com 本体のメール設定には触れない）
//  2. 届け先のメールアドレスをすべて Destination address に追加し、それぞれに届く確認メールのリンクを押す
//  3. Email Sending: Edit の権限だけを持つ API トークンを作る
//  4. Pages の設定 > 環境変数 に次を登録する
//     EMAIL_API_TOKEN（シークレット）/ CF_ACCOUNT_ID / BUSINESS_FORM_TO（届け先。複数はカンマ区切り）/ BUSINESS_FORM_FROM（例: request@form.coconeru.com）
// どれかが足りない間は送信せず、画面には「送信できませんでした」と電話・メールの案内を出す。

const PAGE = '/business/';
const SERVICES = ['出張リラクゼーション', 'オフィスコンディショニング'];

const oneLine = (value, max) => String(value || '').replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, max);
const multiLine = (value, max) => String(value || '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]+/g, ' ').trim().slice(0, max);

export async function onRequestPost({ request, env }) {
  const wantsJson = (request.headers.get('Accept') || '').includes('application/json');
  const reply = (ok, status) => wantsJson
    ? new Response(JSON.stringify({ ok }), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } })
    : new Response(null, { status: 303, headers: { Location: PAGE + (ok ? '#request-sent' : '#request-error'), 'Cache-Control': 'no-store' } });

  // ほかのサイトからの送信は受け付けない
  const origin = request.headers.get('Origin');
  if (origin && origin !== new URL(request.url).origin) return reply(false, 403);
  if (Number(request.headers.get('Content-Length') || 0) > 50000) return reply(false, 413);

  let form;
  try {
    form = await request.formData();
  } catch (e) {
    return reply(false, 400);
  }

  // 人には見えない欄に入力があれば自動送信とみなし、送らずに終える
  if (form.get('website')) return reply(true, 200);

  const company = oneLine(form.get('company'), 100);
  const name = oneLine(form.get('name'), 60);
  const email = oneLine(form.get('email'), 200);
  const tel = oneLine(form.get('tel'), 30);
  const services = form.getAll('service').filter((s) => SERVICES.includes(s));
  const message = multiLine(form.get('message'), 2000);
  const agreed = form.get('agree') === 'yes';
  if (!company || !name || !agreed || !/^[^\s@<>",;]+@[^\s@<>",;]+\.[^\s@<>",;]+$/.test(email)) return reply(false, 400);

  const { EMAIL_API_TOKEN, CF_ACCOUNT_ID, BUSINESS_FORM_TO, BUSINESS_FORM_FROM } = env;
  const to = String(BUSINESS_FORM_TO || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (!EMAIL_API_TOKEN || !CF_ACCOUNT_ID || !to.length || !BUSINESS_FORM_FROM) {
    console.error('business-request: 環境変数が足りません');
    return reply(false, 503);
  }

  const text = [
    '法人ページから資料請求がありました。',
    '',
    '会社名: ' + company,
    'お名前: ' + name,
    'メール: ' + email,
    '電話番号: ' + (tel || '（未入力）'),
    'ご希望の資料: ' + (services.join('、') || '（選択なし）'),
    '',
    'ご質問・ご要望:',
    message || '（未入力）',
    '',
    '※ このメールには返信せず、上のメールアドレスへ資料をお送りください。',
  ].join('\n');

  try {
    const res = await fetch('https://api.cloudflare.com/client/v4/accounts/' + encodeURIComponent(CF_ACCOUNT_ID) + '/email/sending/send', {
      method: 'POST',
      headers: { 'Authorization': 'Bearer ' + EMAIL_API_TOKEN, 'Content-Type': 'application/json' },
      body: JSON.stringify({ to, from: BUSINESS_FORM_FROM, subject: '【資料請求】' + company + ' 様', text }),
    });
    const data = await res.json().catch(() => null);
    const result = (data && data.result) || {};
    const accepted = (result.delivered || []).length + (result.queued || []).length > 0;
    if (!res.ok || !data || !data.success || !accepted) {
      console.error('business-request: 送信エラー', res.status, JSON.stringify((data && data.errors) || []));
      return reply(false, 502);
    }
    // 1名にでも届けば受付済みとし、届かなかった宛先は記録に残す
    const missed = (result.permanent_bounces || []).length + (result.suppressed_recipients || []).length;
    if (missed) console.error('business-request: 届かなかった宛先があります', missed);
    return reply(true, 200);
  } catch (e) {
    console.error('business-request: 通信エラー');
    return reply(false, 502);
  }
}
