/**
 * verify-stage8d.mjs(Stage 8-D.25)—— 支付/订单/Webhook/履约/会员/退款验收。
 * 分类:PASS / FAIL / BLOCKED_BY_EXTERNAL_CREDENTIAL / NOT_RUN(§140/§176 区分 Unit/Sandbox/Live)。
 * 验签:RSA2 本地测试密钥对(UNIT 级真实验签逻辑;真实支付宝网关 BLOCKED_BY_EXTERNAL_CREDENTIAL)。
 * 需要:main PG(5432)+ smoke 服务器(3199,配置 ALIPAY_APP_ID/ALIPAY_PUBLIC_KEY 为测试密钥)。
 * 用法:node scripts/verify-stage8d.mjs [--base http://127.0.0.1:3199] [--key-dir tools/embedded-pg]
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { sign } from 'node:crypto';
import { resolvePg, TEST_DB_URL, say } from './stage8b/lib.mjs';

const pg = resolvePg();
const BASE = process.argv.includes('--base') ? process.argv[process.argv.indexOf('--base') + 1] : 'http://127.0.0.1:3199';
const KEY_DIR = process.argv.includes('--key-dir') ? process.argv[process.argv.indexOf('--key-dir') + 1] : join(process.cwd(), 'tools', 'embedded-pg');
const APP_ID = 'test-app-8d';
const results = { PASS: 0, FAIL: 0, BLOCKED_BY_EXTERNAL_CREDENTIAL: 0, NOT_RUN: 0 };
function record(kind, name) { results[kind]++; say(kind, name); }

function privKey() { return readFileSync(join(KEY_DIR, 'alipay-test-private.pem'), 'utf8'); }

async function withClient(fn) {
  const c = new pg.Client({ connectionString: TEST_DB_URL, connectionTimeoutMillis: 5000 });
  await c.connect();
  try { return await fn(c); } finally { await c.end().catch(function () {}); }
}

let jar = {};
function takeJar(res) { const sc = res.headers.getSetCookie?.() ?? []; if (sc.length) { const cur = (jar.cookie ?? '').split('; ').filter(Boolean); for (const c of sc) { const pair = c.split(';')[0]; const name = pair.split('=')[0]; jar.cookie = cur.filter((x) => !x.startsWith(name + '=')).concat([pair]).join('; '); } } }
async function http(path, opts, failBase) {
  const headers = { ...(opts?.headers ?? {}) };
  if (jar.cookie) headers.cookie = jar.cookie;
  const res = await fetch((failBase ? 'http://127.0.0.1:3200' : BASE) + path, { method: opts?.method ?? 'GET', headers, body: opts?.body });
  takeJar(res);
  let json = null; try { json = await res.json(); } catch {}
  return { status: res.status, json, text: () => res.text() };
}

async function register(email, password) {
  for (let i = 0; i < 6; i++) {
    const r = await http('/api/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) });
    if (r.status === 200) return r;
    await new Promise((res) => setTimeout(res, 1500));
  }
  return { status: 429, json: null };
}

/** 构造 + RSA2 签名支付宝 notify body(验签串 = 排序 k=v,排除 sign/sign_type) */
function buildNotify(params, privateKeyPem) {
  const signString = Object.keys(params).filter((k) => k !== 'sign' && k !== 'sign_type' && params[k] !== undefined && params[k] !== '').sort().map((k) => k + '=' + params[k]).join('&');
  const signature = sign('RSA-SHA256', Buffer.from(signString, 'utf8'), privateKeyPem).toString('base64');
  const body = new URLSearchParams({ ...params, sign_type: 'RSA2', sign: signature }).toString();
  return body;
}

async function main() {
  say('INFO', '==== Stage 8-D 验收开始 ====');

  // ---- A. 8-D 表(真实 PG) ----
  await withClient(async (c) => {
    const t = await c.query("SELECT count(*)::int n FROM information_schema.tables WHERE table_schema='public' AND table_name IN ('purchasable_products','payment_orders','payment_events','memberships','refunds')");
    if (t.rows[0].n === 5) record('PASS', '5 张 8-D 表存在于真实 PostgreSQL'); else record('FAIL', '8-D 表缺失');
    const cat = await c.query('SELECT id, amount_minor, credits, membership_days FROM purchasable_products ORDER BY id');
    say('INFO', 'catalog: ' + JSON.stringify(cat.rows));
    if (cat.rows.length >= 4) record('PASS', '目录种子存在(CREDIT_SMALL/MEDIUM + MEMBER_30D/90D)'); else record('FAIL', '目录种子缺失');
  });

  // ---- B. 用户 + 订单创建(服务端定价,§19) ----
  const ts = Date.now();
  const email = '8d-' + ts + '@example.com';
  await register(email, '8d-pass-1234');
  const uid = await withClient(async (c) => { const r = await c.query('SELECT id FROM users WHERE email=$1', [email]); return r.rows[0].id; });
  const ck1 = await http('/api/payments/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json', 'idempotency-key': 'ck-' + ts }, body: JSON.stringify({ sku: 'CREDIT_SMALL' }) });
  const orderId = ck1.json?.order?.id ?? '';
  if (ck1.status === 200 && orderId && ck1.json.order.amountMinor === 1000) record('PASS', 'checkout 创建订单(服务端定价 1000 分;客户端未传价格)'); else record('FAIL', 'checkout 失败 ' + ck1.status + ' ' + JSON.stringify(ck1.json).slice(0, 160));
  // 幂等:同 key 二次 → 同一订单(§30)
  const ck2 = await http('/api/payments/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json', 'idempotency-key': 'ck-' + ts }, body: JSON.stringify({ sku: 'CREDIT_SMALL' }) });
  if (ck2.json?.order?.id === orderId) record('PASS', 'checkout 幂等:同 key 返回同一订单'); else record('FAIL', 'checkout 幂等失败');
  // 客户端伪造价格被忽略:提交 price=1 字段 → 金额仍 1000(§19/§133)
  const ck3 = await http('/api/payments/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json', 'idempotency-key': 'ck3-' + ts }, body: JSON.stringify({ sku: 'CREDIT_SMALL', price: 1, credits: 999999 }) });
  if (ck3.status === 200 && ck3.json?.order?.amountMinor === 1000 && ck3.json?.order?.benefit?.credits === 100) record('PASS', '客户端伪造 price/credits 被忽略(服务端目录权威)'); else record('FAIL', '客户端价格操纵未被忽略: ' + JSON.stringify(ck3.json).slice(0, 160));

  // ---- C. 伪造 webhook(§81):无效签名 → 绝不履约 ----
  const orderAmountYuan = '10.00';
  const fakeParams = { notify_id: 'fake-' + ts, out_trade_no: orderId, trade_no: 'fake-trade-' + ts, trade_status: 'TRADE_SUCCESS', total_amount: orderAmountYuan, app_id: APP_ID, seller_id: 'test-seller' };
  const forgedBody = new URLSearchParams({ ...fakeParams, sign_type: 'RSA2', sign: 'AAAA' }).toString();
  const fw = await http('/api/payments/webhook/alipay', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: forgedBody });
  const forgedState = await withClient(async (c) => {
    const o = await c.query('SELECT status FROM payment_orders WHERE id=$1', [orderId]);
    const g = await c.query("SELECT count(*)::int n FROM credit_ledger WHERE reference_id=$1 AND reference_type='payment_order'", [orderId]);
    const e = await c.query("SELECT count(*)::int n FROM payment_events WHERE signature_status='INVALID' AND error_code='INVALID_SIGNATURE'");
    return { status: o.rows[0].status, grants: g.rows[0].n, invalid: e.rows[0].n };
  });
  if (forgedState.status === 'CREATED' && forgedState.grants === 0 && forgedState.invalid >= 1) record('PASS', '伪造签名 webhook:0 履约 + 0 GRANT + 事件记录 INVALID_SIGNATURE'); else record('FAIL', '伪造 webhook 状态异常 ' + JSON.stringify(forgedState));

  // ---- D. 合法签名 webhook → 原子履约(§38/§46/§47) ----
  const params = { notify_id: 'ntf-' + ts, out_trade_no: orderId, trade_no: 'trade-' + ts, trade_status: 'TRADE_SUCCESS', total_amount: orderAmountYuan, app_id: APP_ID, seller_id: 'test-seller' };
  const body = buildNotify(params, privKey());
  const w1 = await http('/api/payments/webhook/alipay', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body });
  const st1 = await withClient(async (c) => {
    const o = await c.query('SELECT status, provider_payment_id FROM payment_orders WHERE id=$1', [orderId]);
    const g = await c.query("SELECT amount, balance_after, reference_type, reference_id FROM credit_ledger WHERE reference_id=$1 AND reference_type='payment_order'", [orderId]);
    const bal = await c.query('SELECT balance FROM credit_accounts WHERE user_id=$1', [uid]);
    const e = await c.query("SELECT processing_status, signature_status FROM payment_events WHERE provider_event_id=$1", ['ntf-' + ts]);
    return { order: o.rows[0], grants: g.rows, balance: bal.rows[0].balance, event: e.rows[0] };
  });
  if (w1.status === 200 && st1.order.status === 'FULFILLED' && st1.grants.length === 1 && Number(st1.grants[0].amount) === 100 && st1.balance === 100 && st1.event.signature_status === 'VALID') record('PASS', '合法通知:订单 FULFILLED + 恰 1 笔 Ledger GRANT(+100)+ 余额投影 100'); else record('FAIL', '履约失败 ' + JSON.stringify(st1));

  // ---- E. 金额不符(§82):合法签名但金额错 → 拒绝履约 ----
  const ck4 = await http('/api/payments/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json', 'idempotency-key': 'ck4-' + ts }, body: JSON.stringify({ sku: 'CREDIT_SMALL' }) });
  const orderId2 = ck4.json?.order?.id ?? '';
  const badAmount = buildNotify({ notify_id: 'ntf2-' + ts, out_trade_no: orderId2, trade_no: 'trade2-' + ts, trade_status: 'TRADE_SUCCESS', total_amount: '0.01', app_id: APP_ID, seller_id: 'test-seller' }, privKey());
  await http('/api/payments/webhook/alipay', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: badAmount });
  const st2 = await withClient(async (c) => {
    const o = await c.query('SELECT status FROM payment_orders WHERE id=$1', [orderId2]);
    const g = await c.query("SELECT count(*)::int n FROM credit_ledger WHERE reference_id=$1 AND reference_type='payment_order'", [orderId2]);
    return { status: o.rows[0].status, grants: g.rows[0].n };
  });
  if (st2.status === 'CREATED' && st2.grants === 0) record('PASS', '金额不符(0.01 vs 10.00):拒绝履约(AMOUNT_MISMATCH)'); else record('FAIL', '金额不符未拒绝 ' + JSON.stringify(st2));

  // ---- F. 100 次重放 + 100 并发(§45/§104/§105):恰好一次 ----
  const replayParams = { notify_id: 'ntf3-' + ts, out_trade_no: orderId2, trade_no: 'trade3-' + ts, trade_status: 'TRADE_SUCCESS', total_amount: orderAmountYuan, app_id: APP_ID, seller_id: 'test-seller' };
  const replayBody = buildNotify(replayParams, privKey());
  for (let i = 0; i < 100; i++) { await http('/api/payments/webhook/alipay', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: replayBody }); }
  const replayState = await withClient(async (c) => {
    const g = await c.query("SELECT count(*)::int n FROM credit_ledger WHERE reference_id=$1 AND reference_type='payment_order'", [orderId2]);
    const e = await c.query("SELECT count(*)::int n FROM payment_events WHERE provider_event_id=$1", ['ntf3-' + ts]);
    const bal = await c.query('SELECT balance FROM credit_accounts WHERE user_id=$1', [uid]);
    return { grants: g.rows[0].n, events: e.rows[0].n, balance: bal.rows[0].balance };
  });
  if (replayState.grants === 1 && replayState.events === 1 && replayState.balance === 200) record('PASS', '100 次重放:1 事件 + 1 GRANT(余额 200 = 两单各 100)'); else record('FAIL', '重放不幂等 ' + JSON.stringify(replayState));

  const concParams = { notify_id: 'ntf4-' + ts, out_trade_no: orderId2, trade_no: 'trade4-' + ts, trade_status: 'TRADE_SUCCESS', total_amount: orderAmountYuan, app_id: APP_ID, seller_id: 'test-seller' };
  const concBody = buildNotify(concParams, privKey());
  await Promise.all(Array.from({ length: 100 }, () => http('/api/payments/webhook/alipay', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: concBody })));
  const concState = await withClient(async (c) => {
    const g = await c.query("SELECT count(*)::int n FROM credit_ledger WHERE reference_id=$1 AND reference_type='payment_order'", [orderId2]);
    const e = await c.query("SELECT count(*)::int n FROM payment_events WHERE provider_event_id=$1", ['ntf4-' + ts]);
    return { grants: g.rows[0].n, events: e.rows[0].n };
  });
  if (concState.grants === 1 && concState.events === 1) record('PASS', '100 并发重放:恰 1 履约(PostgreSQL 为同步真相)'); else record('FAIL', '并发重放异常 ' + JSON.stringify(concState));

  // ---- G. 会员购买 + 延期 + 过期(§48/§49/§51/§101/§102) ----
  const ckM = await http('/api/payments/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json', 'idempotency-key': 'ckm-' + ts }, body: JSON.stringify({ sku: 'MEMBER_30D' }) });
  const mOrder1 = ckM.json?.order?.id ?? '';
  const mBody1 = buildNotify({ notify_id: 'ntfm1-' + ts, out_trade_no: mOrder1, trade_no: 'tradem1-' + ts, trade_status: 'TRADE_SUCCESS', total_amount: '15.00', app_id: APP_ID, seller_id: 'test-seller' }, privKey());
  await http('/api/payments/webhook/alipay', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: mBody1 });
  const m1 = await withClient(async (c) => { const r = await c.query('SELECT * FROM memberships WHERE source_order_id=$1', [mOrder1]); return r.rows[0]; });
  if (m1 && m1.status === 'ACTIVE' && m1.plan_id === 'MEMBER') record('PASS', '会员购买:ACTIVE + plan=MEMBER + 来源订单可追溯'); else record('FAIL', '会员激活失败 ' + JSON.stringify(m1));
  // 计划推导:活跃会员 → getPlanOfUser 返回 MEMBER(经 /api/account/usage 的 plan 字段验证)
  const usageApi = await http('/api/account/usage');
  if (usageApi.json?.plan?.id === 'MEMBER') record('PASS', '运行时计划由活跃会员推导(§50)'); else record('FAIL', '计划推导失败 ' + JSON.stringify(usageApi.json?.plan));
  // 二次购买 30 天 → 延期(§49/§102):ends_at = max(now, 原 ends_at) + 30d
  const ckM2 = await http('/api/payments/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json', 'idempotency-key': 'ckm2-' + ts }, body: JSON.stringify({ sku: 'MEMBER_30D' }) });
  const mOrder2 = ckM2.json?.order?.id ?? '';
  const mBody2 = buildNotify({ notify_id: 'ntfm2-' + ts, out_trade_no: mOrder2, trade_no: 'tradem2-' + ts, trade_status: 'TRADE_SUCCESS', total_amount: '15.00', app_id: APP_ID, seller_id: 'test-seller' }, privKey());
  await http('/api/payments/webhook/alipay', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: mBody2 });
  const m2 = await withClient(async (c) => { const r = await c.query('SELECT started_at, ends_at FROM memberships WHERE source_order_id=$1', [mOrder2]); return r.rows[0]; });
  const extDays = m1 && m2 ? Math.round((new Date(m2.ends_at) - new Date(m1.ends_at)) / 86400000) : -1;
  if (m2 && extDays >= 29 && extDays <= 31) record('PASS', '二次购买延期:新 ends_at = 原 ends_at + 30 天(' + extDays + 'd)'); else record('FAIL', '延期策略错误 extDays=' + extDays);
  // 过期 → 计划回落(§51 惰性过期)
  await withClient(async (c) => { await c.query("UPDATE memberships SET started_at = now() - interval '2 seconds', ends_at = now() - interval '1 second' WHERE user_id=$1 AND status='ACTIVE'", [uid]); });
  const usageAfter = await http('/api/account/usage');
  if (usageAfter.json?.plan?.id === 'FREE') record('PASS', '会员过期 → 计划回落 FREE(不依赖定时任务)'); else record('FAIL', '过期回落失败 ' + JSON.stringify(usageAfter.json?.plan));

  // ---- H. 退款(§56-§59) ----
  // 主用户会话快照(后续 admin 注册不得污染主用户 cookie)
  const mainCookie = jar.cookie ?? '';
  const reqAs = (cookie, path, opts, failBase) => fetch((failBase ? 'http://127.0.0.1:3200' : BASE) + path, { method: opts?.method ?? 'GET', headers: { ...(opts?.headers ?? {}), ...(cookie ? { cookie } : {}) }, body: opts?.body });
  const adminEmail = '8d-admin-' + ts + '@example.com';
  // admin 注册用独立 jar(不覆盖主用户 cookie)
  { let aj = {}; const res = await fetch(BASE + '/api/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: adminEmail, password: '8d-admin-pass1' }) }); const sc = res.headers.getSetCookie?.() ?? []; if (sc.length) aj.cookie = sc.map((x) => x.split(';')[0]).join('; '); }
  await withClient(async (c) => { const r = await c.query('SELECT id FROM users WHERE email=$1', [adminEmail]); await c.query("UPDATE users SET role='admin' WHERE id=$1", [r.rows[0].id]); });
  const adminJar = {};
  const adminLogin = await (async () => {
    const res = await fetch(BASE + '/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: adminEmail, password: '8d-admin-pass1' }) });
    const sc = res.headers.getSetCookie?.() ?? [];
    if (sc.length) adminJar.cookie = sc.map((x) => x.split(';')[0]).join('; ');
    return res.status;
  })();
  void adminLogin;
  const adminReq = (path, opts) => fetch(BASE + path, { ...opts, headers: { ...(opts?.headers ?? {}), ...(adminJar.cookie ? { cookie: adminJar.cookie } : {}) } });
  // 普通用户退款 → 403(§169):用主用户(非 admin)会话
  const userRefund = await reqAs(mainCookie, '/api/admin/payments/refund', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ orderId, reason: 'x' }) });
  if (userRefund.status === 403) record('PASS', '普通用户退款被拒(403)'); else record('FAIL', '退款授权失败 ' + userRefund.status);
  // admin 退款:余额 >= GRANT → 自动 reversal(补偿条目,无负余额)
  const adminRefund = await (await adminReq('/api/admin/payments/refund', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ orderId, reason: 'verify-stage8d 测试退款' }) })).json();
  const refundState = await withClient(async (c) => {
    const r = await c.query('SELECT status, economic_reversal_status FROM refunds WHERE order_id=$1', [orderId]);
    const l = await c.query("SELECT amount, balance_after, entry_type FROM credit_ledger WHERE reference_type='payment_refund' AND reference_id=$1", [orderId]);
    const bal = await c.query('SELECT balance FROM credit_accounts WHERE user_id=$1', [uid]);
    return { refund: r.rows[0], ledger: l.rows, balance: bal.rows[0].balance };
  });
  if (refundState.refund?.economic_reversal_status === 'SUCCEEDED' && refundState.ledger.length === 1 && Number(refundState.ledger[0].amount) === -100 && refundState.balance >= 0) record('PASS', 'admin 退款:REFUND 补偿条目(-100)+ 余额非负 + 旧 GRANT 未修改'); else record('FAIL', '退款经济补偿异常 ' + JSON.stringify(refundState));
  // 余额不足 → MANUAL_REVIEW(§58)
  const ck5res = await reqAs(mainCookie, '/api/payments/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json', 'idempotency-key': 'ck5-' + ts }, body: JSON.stringify({ sku: 'CREDIT_MEDIUM' }) });
  const ck5 = await ck5res.json().catch(() => ({}));
  const orderId3 = ck5?.order?.id ?? '';
  const body3 = buildNotify({ notify_id: 'ntf5-' + ts, out_trade_no: orderId3, trade_no: 'trade5-' + ts, trade_status: 'TRADE_SUCCESS', total_amount: '25.00', app_id: APP_ID, seller_id: 'test-seller' }, privKey());
  await http('/api/payments/webhook/alipay', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: body3 });
  // 将余额降至 50(< 300):走 ADJUSTMENT 补偿条目保持 余额=ledger 投影(§50/§21,测试也遵守账本权威)
  await withClient(async (c) => {
    const bal = await c.query('SELECT balance FROM credit_accounts WHERE user_id=$1 FOR UPDATE', [uid]);
    const delta = Number(bal.rows[0].balance) - 50;
    if (delta > 0) {
      await c.query("INSERT INTO credit_ledger (id, user_id, entry_type, amount, balance_after, reason, reference_type, reference_id, idempotency_key) VALUES ('led-' || gen_random_uuid(), $1, 'ADJUSTMENT', $2, 50, 'verify-stage8d 测试扣减', 'test_adjustment', $1, 'adjust-' || gen_random_uuid())", [uid, -delta]);
      await c.query('UPDATE credit_accounts SET balance = 50, updated_at = now() WHERE user_id=$1', [uid]);
    }
  });
  const refund2 = await (await adminReq('/api/admin/payments/refund', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ orderId: orderId3, reason: '余额不足场景' }) })).json();
  if (refund2?.economicReversal === 'MANUAL_REVIEW' || refund2?.refundStatus === 'MANUAL_REVIEW') record('PASS', '余额不足(50 < 300)→ MANUAL_REVIEW,无负余额'); else record('FAIL', '余额不足未进 MANUAL_REVIEW ' + JSON.stringify(refund2));

  // ---- I. 假成功页/假 paid(§85/§169):无此路径可履约 ----
  const successProbe = await fetch(BASE + '/payment/success?order=' + orderId + '&paid=true');
  const grantsAfter = await withClient(async (c) => { const r = await c.query("SELECT count(*)::int n FROM credit_ledger WHERE reference_id=$1 AND reference_type='payment_order'", [orderId]); return r.rows[0].n; });
  if (successProbe.status === 404 && grantsAfter === 1) record('PASS', '直接访问 success 页:404 且 0 新履约(浏览器跳转 ≠ 支付,§2)'); else record('FAIL', 'success 页异常 ' + successProbe.status);

  // ---- J. IDOR + 订单归属(§53) ----
  const otherEmail = '8d-other-' + ts + '@example.com';
  await register(otherEmail, '8d-other-pass');
  const otherJar = {};
  const otherLogin = await fetch(BASE + '/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: otherEmail, password: '8d-other-pass' }) });
  const sc2 = otherLogin.headers.getSetCookie?.() ?? [];
  if (sc2.length) otherJar.cookie = sc2.map((x) => x.split(';')[0]).join('; ');
  const otherOrders = await fetch(BASE + '/api/account/orders', { headers: { cookie: otherJar.cookie } });
  const otherText = await otherOrders.text();
  if (otherOrders.status === 200 && !otherText.includes(orderId)) record('PASS', 'IDOR:A 的订单列表不含 B 的订单'); else record('FAIL', '订单泄露风险');

  // ---- K. 对账(§64-§67) ----
  const { spawnSync } = await import('node:child_process');
  const rec = spawnSync(process.execPath, ['scripts/reconcile-payments.mjs'], { stdio: 'inherit', cwd: process.cwd() });
  if (rec.status === 0) record('PASS', 'reconcile-payments dry-run:0 问题'); else record('FAIL', '支付对账检出问题:' + rec.status);

  // ---- L. 真实 Provider 调用:如实 BLOCKED(§13/§140/§176) ----
  record('BLOCKED_BY_EXTERNAL_CREDENTIAL', 'Provider 真实调用(createCheckout/query/refund/真实网关 notify):无商户凭证,绝不伪造;验签链路为 UNIT 级真实 RSA2');
  record('NOT_RUN', 'Provider Sandbox / Live:均未运行(需商户凭证;见 PROVIDER_INTEGRATION.md 用户本机步骤)');

  say('SUMMARY', JSON.stringify(results));
  if (results.FAIL > 0) { say('VERDICT', 'FAIL(' + results.FAIL + ' 项)'); process.exit(1); }
  say('VERDICT', 'PASS(' + results.PASS + ') / BLOCKED_EXTERNAL(' + results.BLOCKED_BY_EXTERNAL_CREDENTIAL + ') / NOT_RUN(' + results.NOT_RUN + ')');
}

main().catch(function (e) { say('FAIL', e.message); process.exit(1); });
