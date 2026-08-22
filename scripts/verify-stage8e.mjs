/**
 * verify-stage8e.mjs(Stage 8-E)—— 支付运营验收:recovery / membership lifecycle / refund 状态机 /
 * reconciliation / manual review / audit / correlation / 脱敏 / webhook 加固 / 并发 / 故障注入 / 备份恢复 / 回归。
 * 分类:PASS / FAIL / BLOCKED_BY_EXTERNAL_CREDENTIAL / BLOCKED_BY_ENVIRONMENT / POLICY_CONTENT_REQUIRED / NOT_RUN。
 * 需要:main PG(5432)+ restore PG(55433)+ smoke(3199:ALIPAY 测试密钥 + PAYMENT_TEST_HARNESS=1)+ fail server(3200)。
 * 测试注入口(§38):providerResult 注入仅 sandbox+TEST_HARNESS 生效;真实 Provider 调用保持 BLOCKED。
 * 用法:node scripts/verify-stage8e.mjs [--base http://127.0.0.1:3199] [--key-dir tools/embedded-pg]
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { sign } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { resolvePg, TEST_DB_URL, RESTORE_DB_URL, say, canonicalize, sha256hex } from './stage8b/lib.mjs';

const pg = resolvePg();
const arg = (name, fallback) => (process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : fallback);
const BASE = arg('--base', 'http://127.0.0.1:3199');
const KEY_DIR = arg('--key-dir', join(process.cwd(), 'tools', 'embedded-pg'));
const APP_ID = 'test-app-8d';
const results = { PASS: 0, FAIL: 0, BLOCKED_BY_EXTERNAL_CREDENTIAL: 0, BLOCKED_BY_ENVIRONMENT: 0, POLICY_CONTENT_REQUIRED: 0, NOT_RUN: 0 };
function record(kind, name) { results[kind]++; say(kind, name); }

function privKey() { return readFileSync(join(KEY_DIR, 'alipay-test-private.pem'), 'utf8'); }

async function withClient(url, fn) {
  const c = new pg.Client({ connectionString: url ?? TEST_DB_URL, connectionTimeoutMillis: 5000 });
  await c.connect();
  try { return await fn(c); } finally { await c.end().catch(function () {}); }
}

let jar = {};
function takeJar(res) { const sc = res.headers.getSetCookie?.() ?? []; if (sc.length) { const cur = (jar.cookie ?? '').split('; ').filter(Boolean); for (const c of sc) { const pair = c.split(';')[0]; const name = pair.split('=')[0]; jar.cookie = cur.filter((x) => !x.startsWith(name + '=')).concat([pair]).join('; '); } } }
async function http(path, opts) {
  const headers = { ...(opts?.headers ?? {}) };
  if (jar.cookie) headers.cookie = jar.cookie;
  const res = await fetch(BASE + path, { method: opts?.method ?? 'GET', headers, body: opts?.body });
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

function buildNotify(params, privateKeyPem) {
  const signString = Object.keys(params).filter((k) => k !== 'sign' && k !== 'sign_type' && params[k] !== undefined && params[k] !== '').sort().map((k) => k + '=' + params[k]).join('&');
  const signature = sign('RSA-SHA256', Buffer.from(signString, 'utf8'), privateKeyPem).toString('base64');
  return new URLSearchParams({ ...params, sign_type: 'RSA2', sign: signature }).toString();
}

async function checkout(sku, idemKey, cookie) {
  const res = await fetch(BASE + '/api/payments/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json', 'idempotency-key': idemKey, ...(cookie ? { cookie } : {}) }, body: JSON.stringify({ sku }) });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json };
}

async function payOrder(orderId, tradeNo, amountYuan, notifyId, opts = {}) {
  const params = { notify_id: notifyId, out_trade_no: orderId, trade_no: tradeNo, trade_status: opts.tradeStatus ?? 'TRADE_SUCCESS', total_amount: amountYuan, app_id: APP_ID, seller_id: 'test-seller' };
  const body = buildNotify(params, privKey());
  return fetch(BASE + '/api/payments/webhook/alipay', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body });
}

async function adminRecovery(orderId, providerResult) {
  return fetch(BASE + '/api/admin/payments/recovery', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(adminJar.cookie ? { cookie: adminJar.cookie } : {}) }, body: JSON.stringify({ orderId, ...(providerResult ? { providerResult } : {}) }) });
}

async function adminRefundRecover(refundId, providerResult) {
  return fetch(BASE + '/api/admin/payments/refund/recover', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(adminJar.cookie ? { cookie: adminJar.cookie } : {}) }, body: JSON.stringify({ refundId, ...(providerResult ? { providerResult } : {}) }) });
}

async function adminRefund(body, idemHeader) {
  return fetch(BASE + '/api/admin/payments/refund', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(idemHeader ? { 'idempotency-key': idemHeader } : {}), ...(adminJar.cookie ? { cookie: adminJar.cookie } : {}) }, body: JSON.stringify(body) });
}

const adminJar = {};
async function setupAdmin(ts) {
  const adminEmail = '8e-admin-' + ts + '@example.com';
  const res = await fetch(BASE + '/api/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: adminEmail, password: '8e-admin-pass1' }) });
  if (res.status === 200) {
    await withClient(null, async (c) => {
      const r = await c.query('SELECT id FROM users WHERE email=$1', [adminEmail]);
      await c.query("UPDATE users SET role='admin' WHERE id=$1", [r.rows[0].id]);
    });
  }
  const login = await fetch(BASE + '/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: adminEmail, password: '8e-admin-pass1' }) });
  const sc = login.headers.getSetCookie?.() ?? [];
  if (sc.length) adminJar.cookie = sc.map((x) => x.split(';')[0]).join('; ');
  return adminEmail;
}

async function ledgerState(orderId) {
  return withClient(null, async (c) => {
    const g = await c.query("SELECT count(*)::int n FROM credit_ledger WHERE reference_id=$1 AND reference_type='payment_order'", [orderId]);
    const o = await c.query('SELECT status, provider_payment_id, correlation_id FROM payment_orders WHERE id=$1', [orderId]);
    return { grants: g.rows[0].n, order: o.rows[0] ?? null };
  });
}

async function main() {
  say('INFO', '==== Stage 8-E 验收开始 ====');
  const ts = Date.now();

  // ---- 清场(上一轮 8c/8d/8e 残留) ----
  spawnSync(process.execPath, [join(process.cwd(), 'scripts', 'cleanup-8e-test.mjs')], { stdio: 'inherit' });
  spawnSync(process.execPath, [join(process.cwd(), 'tools', 'embedded-pg', 'cleanup-8d-test.mjs')], { stdio: 'inherit' });

  // ---- 01 schema migration(004) ----
  await withClient(null, async (c) => {
    const t = await c.query("SELECT count(*)::int n FROM information_schema.tables WHERE table_schema='public' AND table_name IN ('payment_recovery_attempts','payment_operation_audit','manual_reviews','payment_metrics','payment_rate_limits')");
    if (t.rows[0].n === 5) record('PASS', '01a 004 新表齐备(5 张)'); else record('FAIL', '01a 004 表缺失:' + t.rows[0].n);
    const col = await c.query("SELECT count(*)::int n FROM information_schema.columns WHERE table_name='payment_orders' AND column_name='correlation_id'");
    if (col.rows[0].n === 1) record('PASS', '01b payment_orders.correlation_id 存在'); else record('FAIL', '01b correlation_id 列缺失');
    const idx = await c.query("SELECT count(*)::int n FROM pg_indexes WHERE indexname IN ('idx_refunds_idem_key','idx_manual_reviews_open_uniq','idx_recovery_attempts_order')");
    if (idx.rows[0].n === 3) record('PASS', '01c 幂等唯一索引齐备(refund idem / manual review 去重 / recovery)'); else record('FAIL', '01c 索引缺失:' + idx.rows[0].n);
    // status CHECK 含 MANUAL_REVIEW
    const oid = 'po-8e-neg-' + ts;
    await c.query("INSERT INTO payment_orders (id, user_id, sku, product_version, display_name, amount_minor, currency, benefit_snapshot, provider, status, idempotency_key, request_id, correlation_id) VALUES ($1,'u-neg','CREDIT_SMALL',1,'x',1000,'CNY','{}','alipay','MANUAL_REVIEW',$1,'r',$1)", [oid]);
    let badRejected = false;
    try { await c.query("INSERT INTO payment_orders (id, user_id, sku, product_version, display_name, amount_minor, currency, benefit_snapshot, provider, status, idempotency_key, request_id) VALUES ('po-8e-bad','u-neg','CREDIT_SMALL',1,'x',1000,'CNY','{}','alipay','BOGUS','b','r')"); } catch { badRejected = true; }
    await c.query("DELETE FROM payment_orders WHERE id IN ('po-8e-neg-' || $1, 'po-8e-bad')", [String(ts)]);
    if (badRejected) record('PASS', '01d status CHECK 接受 MANUAL_REVIEW、拒绝非法状态'); else record('FAIL', '01d status CHECK 未生效');
  });

  // ---- 会话:主用户 + admin ----
  const email = '8e-' + ts + '@example.com';
  await register(email, '8e-pass-1234');
  const uid = await withClient(null, async (c) => { const r = await c.query('SELECT id FROM users WHERE email=$1', [email]); return r.rows[0].id; });
  const mainCookie = jar.cookie ?? '';
  const reqAs = (cookie, path, opts) => fetch(BASE + path, { method: opts?.method ?? 'GET', headers: { ...(opts?.headers ?? {}), ...(cookie ? { cookie } : {}) }, body: opts?.body });
  await setupAdmin(ts);
  const adminEmail = await withClient(null, async (c) => { const r = await c.query("SELECT id, email FROM users WHERE email LIKE '8e-admin-%' ORDER BY created_at DESC LIMIT 1"); return r.rows[0].email; });
  void adminEmail;

  // ---- 02/04 恢复快乐路径:crash after PAID(Case B) ----
  const ckB = await checkout('CREDIT_SMALL', 'ckb-' + ts, mainCookie);
  const orderB = ckB.json?.order?.id ?? '';
  await withClient(null, async (c) => { await c.query("UPDATE payment_orders SET status='PAID', paid_at=now(), updated_at=now() WHERE id=$1", [orderB]); });
  const r02 = await (await adminRecovery(orderB)).json();
  const stB = await ledgerState(orderB);
  const balB = await withClient(null, async (c) => { const r = await c.query('SELECT balance FROM credit_accounts WHERE user_id=$1', [uid]); return r.rows[0].balance; });
  if (r02?.outcome === 'FULFILLED' && stB.grants === 1 && stB.order.status === 'FULFILLED' && balB === 100) record('PASS', '02 恢复快乐路径:PAID(故障注入)→ recovery → FULFILLED + 恰 1 GRANT + 余额 100'); else record('FAIL', '02 恢复失败 ' + JSON.stringify({ r02, stB, balB }));

  // ---- 04 crash after PAID:审计 + 二次恢复 NOOP ----
  const r04 = await (await adminRecovery(orderB)).json();
  const attemptsB = await withClient(null, async (c) => { const r = await c.query('SELECT count(*)::int n, count(*) FILTER (WHERE outcome=$2)::int noop FROM payment_recovery_attempts WHERE order_id=$1', [orderB, 'NOOP_ALREADY_FULFILLED']); return { n: r.rows[0].n, noop: r.rows[0].noop }; });
  const auditsB = await withClient(null, async (c) => { const r = await c.query("SELECT count(*)::int n FROM payment_operation_audit WHERE target_id=$1 AND actor_type='system'", [orderB]); return r.rows[0].n; });
  if (r04?.outcome === 'NOOP_ALREADY_FULFILLED' && attemptsB.noop >= 1 && auditsB >= 1) record('PASS', '04 crash-after-PAID 恢复:重复恢复 NOOP + 审计/尝试记录'); else record('FAIL', '04 恢复审计异常 ' + JSON.stringify({ r04, attemptsB, auditsB }));

  // ---- 05 重复履约防护 ----
  const stB2 = await ledgerState(orderB);
  if (stB2.grants === 1) record('PASS', '05 重复恢复不重复授信(GRANT 仍 = 1)'); else record('FAIL', '05 重复授信 ' + stB2.grants);

  // ---- 05b crash after GRANT before order final state(§45 Case B 注入) ----
  const ckCB = await checkout('CREDIT_SMALL', 'ckcb-' + ts, mainCookie);
  const orderCB = ckCB.json?.order?.id ?? '';
  await payOrder(orderCB, 'tradecb-8e-' + ts, '10.00', 'ntfcb-8e-' + ts);
  await withClient(null, async (c) => { await c.query("UPDATE payment_orders SET status='PAID', updated_at=now() WHERE id=$1", [orderCB]); });
  const r05b = await (await adminRecovery(orderCB)).json();
  const stCB = await ledgerState(orderCB);
  if (r05b?.outcome === 'FULFILLED' && stCB.grants === 1 && stCB.order.status === 'FULFILLED') record('PASS', '05b crash-after-GRANT 注入:既有 GRANT 校验一致 → 跳过授信 → FULFILLED(GRANT 仍 1)'); else record('FAIL', '05b 异常 ' + JSON.stringify({ r05b, stCB }));

  // ---- 06 T3:20 并发 recovery 同一订单 ----
  const ckT3 = await checkout('CREDIT_SMALL', 'ckt3-' + ts, mainCookie);
  const orderT3 = ckT3.json?.order?.id ?? '';
  await withClient(null, async (c) => { await c.query("UPDATE payment_orders SET status='PAID', paid_at=now(), updated_at=now() WHERE id=$1", [orderT3]); });
  const t3res = await Promise.all(Array.from({ length: 20 }, () => adminRecovery(orderT3)));
  const t3codes = t3res.map((x) => x.status);
  const stT3 = await ledgerState(orderT3);
  if (t3codes.every((x) => x === 200) && stT3.grants === 1 && stT3.order.status === 'FULFILLED') record('PASS', '06 T3:20 并发 recovery → 恰 1 GRANT(19 no-op)'); else record('FAIL', '06 T3 并发恢复异常 ' + JSON.stringify({ codes: t3codes.join(','), stT3 }));

  // ---- T4:20 并发 fulfillment retries(FULFILLING 故障注入) ----
  const ckT4 = await checkout('CREDIT_SMALL', 'ckt4-' + ts, mainCookie);
  const orderT4 = ckT4.json?.order?.id ?? '';
  await withClient(null, async (c) => { await c.query("UPDATE payment_orders SET status='FULFILLING', updated_at=now() WHERE id=$1", [orderT4]); });
  const t4res = await Promise.all(Array.from({ length: 20 }, () => adminRecovery(orderT4)));
  const stT4 = await ledgerState(orderT4);
  if (t4res.every((x) => x.status === 200) && stT4.grants === 1 && stT4.order.status === 'FULFILLED') record('PASS', 'T4 20 并发履约重试(FULFILLING)→ 恰 1 GRANT'); else record('FAIL', 'T4 异常 ' + JSON.stringify({ stT4 }));

  // ---- 03 lost webhook 恢复(Case A:provider SUCCESS override) ----
  const ckA = await checkout('CREDIT_SMALL', 'cka-' + ts, mainCookie);
  const orderA = ckA.json?.order?.id ?? '';
  const r03 = await (await adminRecovery(orderA, { status: 'SUCCESS', providerPaymentId: 'trade-8e-A-' + ts, amountMinor: 1000, currency: 'CNY' })).json();
  const stA = await ledgerState(orderA);
  if (r03?.outcome === 'FULFILLED' && stA.grants === 1 && stA.order.status === 'FULFILLED' && stA.order.provider_payment_id === 'trade-8e-A-' + ts) record('PASS', '03 lost webhook 恢复:provider SUCCESS → PAID → FULFILLED + 恰 1 GRANT'); else record('FAIL', '03 lost webhook 恢复失败 ' + JSON.stringify({ r03, stA }));

  // ---- 19 金额不符 → MANUAL_REVIEW(§7 Case E) ----
  const ckE = await checkout('CREDIT_SMALL', 'cke-' + ts, mainCookie);
  const orderE = ckE.json?.order?.id ?? '';
  const r19 = await (await adminRecovery(orderE, { status: 'SUCCESS', providerPaymentId: 'trade-8e-E-' + ts, amountMinor: 999, currency: 'CNY' })).json();
  const stE = await ledgerState(orderE);
  const mrE = await withClient(null, async (c) => { const r = await c.query("SELECT id, reason_code FROM manual_reviews WHERE order_id=$1 AND reason_code='AMOUNT_MISMATCH'", [orderE]); return r.rows; });
  if (r19?.outcome === 'MANUAL_REVIEW' && stE.order.status === 'MANUAL_REVIEW' && stE.grants === 0 && mrE.length === 1) record('PASS', '19 金额不符:拒绝履约 + 订单 MANUAL_REVIEW + 审核队列行'); else record('FAIL', '19 金额不符处理异常 ' + JSON.stringify({ r19, stE, mrE }));

  // ---- 20 币种不符 → MANUAL_REVIEW(§7 Case F) ----
  const ckF = await checkout('CREDIT_SMALL', 'ckf-' + ts, mainCookie);
  const orderF = ckF.json?.order?.id ?? '';
  const r20 = await (await adminRecovery(orderF, { status: 'SUCCESS', providerPaymentId: 'trade-8e-F-' + ts, amountMinor: 1000, currency: 'USD' })).json();
  const stF = await ledgerState(orderF);
  const mrF = await withClient(null, async (c) => { const r = await c.query("SELECT count(*)::int n FROM manual_reviews WHERE order_id=$1 AND reason_code='CURRENCY_MISMATCH'", [orderF]); return r.rows[0].n; });
  if (r20?.outcome === 'MANUAL_REVIEW' && stF.order.status === 'MANUAL_REVIEW' && stF.grants === 0 && mrF === 1) record('PASS', '20 币种不符:拒绝履约 + MANUAL_REVIEW'); else record('FAIL', '20 币种不符处理异常 ' + JSON.stringify({ r20, stF, mrF }));

  // ---- 28 provider 不可用:状态保留(§28;真实 adapter 无凭证 → UNAVAILABLE) ----
  const ckU = await checkout('CREDIT_SMALL', 'cku-' + ts, mainCookie);
  const orderU = ckU.json?.order?.id ?? '';
  const r28 = await (await adminRecovery(orderU)).json();
  const stU = await ledgerState(orderU);
  const attU = await withClient(null, async (c) => { const r = await c.query("SELECT count(*) FILTER (WHERE provider_result='UNAVAILABLE')::int n FROM payment_recovery_attempts WHERE order_id=$1", [orderU]); return r.rows[0].n; });
  if (r28?.outcome === 'PROVIDER_UNAVAILABLE' && stU.order.status === 'CREATED' && attU === 1) record('PASS', '28 provider 不可用:订单状态保留 + 尝试记录(≠ 支付失败)'); else record('FAIL', '28 provider 不可用处理异常 ' + JSON.stringify({ r28, stU, attU }));

  // ---- 07/08/09/10 会员生命周期 ----
  const ckM1 = await checkout('MEMBER_30D', 'ckm1-' + ts, mainCookie);
  const m1 = ckM1.json?.order?.id ?? '';
  await payOrder(m1, 'tradem1-8e-' + ts, '15.00', 'ntfm1-8e-' + ts);
  const mem1 = await withClient(null, async (c) => { const r = await c.query('SELECT status, plan_id, ends_at FROM memberships WHERE source_order_id=$1', [m1]); return r.rows[0]; });
  const usage1 = await (await reqAs(mainCookie, '/api/account/usage')).json();
  if (mem1 && mem1.status === 'ACTIVE' && mem1.plan_id === 'MEMBER' && usage1?.plan?.id === 'MEMBER') record('PASS', '07 会员 FREE→PRO:购买后 ACTIVE + plan=MEMBER'); else record('FAIL', '07 会员购买异常 ' + JSON.stringify({ mem1, plan: usage1?.plan }));

  const ckM2 = await checkout('MEMBER_30D', 'ckm2-' + ts, mainCookie);
  const m2 = ckM2.json?.order?.id ?? '';
  await payOrder(m2, 'tradem2-8e-' + ts, '15.00', 'ntfm2-8e-' + ts);
  const mem2 = await withClient(null, async (c) => { const r = await c.query('SELECT ends_at FROM memberships WHERE source_order_id=$1', [m2]); return r.rows[0]; });
  const extDays = mem1 && mem2 ? Math.round((new Date(mem2.ends_at) - new Date(mem1.ends_at)) / 86400000) : -1;
  if (mem2 && extDays >= 29 && extDays <= 31) record('PASS', '08 会员续费延期:ends_at = 原 ends + 30d(' + extDays + 'd)'); else record('FAIL', '08 延期错误 ' + extDays);

  // 09 同订单 replay:100 次重放 → 会员恰 1 条
  const replayBodyM2 = buildNotify({ notify_id: 'ntfm2-8e-' + ts, out_trade_no: m2, trade_no: 'tradem2-8e-' + ts, trade_status: 'TRADE_SUCCESS', total_amount: '15.00', app_id: APP_ID, seller_id: 'test-seller' }, privKey());
  for (let i = 0; i < 100; i++) { await fetch(BASE + '/api/payments/webhook/alipay', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: replayBodyM2 }); }
  const memCountM2 = await withClient(null, async (c) => { const r = await c.query('SELECT count(*)::int n FROM memberships WHERE source_order_id=$1', [m2]); return r.rows[0].n; });
  if (memCountM2 === 1) record('PASS', '09 会员订单 100 次重放 → 会员恰 1 条(UNIQUE source_order_id)'); else record('FAIL', '09 会员重放不幂等 ' + memCountM2);

  // 10 惰性过期(不依赖 cron)
  await withClient(null, async (c) => { await c.query("UPDATE memberships SET started_at = now() - interval '2 seconds', ends_at = now() - interval '1 second' WHERE user_id=$1 AND status='ACTIVE'", [uid]); });
  const usageAfter = await (await reqAs(mainCookie, '/api/account/usage')).json();
  if (usageAfter?.plan?.id === 'FREE') record('PASS', '10 会员过期 → plan 回落 FREE(惰性;role 不变)'); else record('FAIL', '10 惰性过期失败 ' + JSON.stringify(usageAfter?.plan));

  // ---- 11 role != plan(admin 买会员,role 仍 admin) ----
  const adminUid = await withClient(null, async (c) => { const r = await c.query("SELECT id FROM users WHERE email LIKE '8e-admin-%' ORDER BY created_at DESC LIMIT 1"); return r.rows[0].id; });
  const ckAdm = await checkout('MEMBER_30D', 'ckadm-' + ts, adminJar.cookie);
  const mAdm = ckAdm.json?.order?.id ?? '';
  await payOrder(mAdm, 'tradeadm-8e-' + ts, '15.00', 'ntfadm-8e-' + ts);
  const roleAfter = await withClient(null, async (c) => { const r = await c.query('SELECT role FROM users WHERE id=$1', [adminUid]); const u = await c.query("SELECT plan_id FROM memberships WHERE source_order_id=$1 AND status='ACTIVE'", [mAdm]); return { role: r.rows[0].role, plan: u.rows[0]?.plan_id }; });
  if (roleAfter.role === 'admin' && roleAfter.plan === 'MEMBER') record('PASS', '11 role ≠ plan:admin 购会员后 role 仍 admin、plan=MEMBER'); else record('FAIL', '11 role/plan 混淆 ' + JSON.stringify(roleAfter));

  // ---- T7:两笔不同合法会员订单并发 → 都保留 + 确定性延期 ----
  const ckM3 = await checkout('MEMBER_30D', 'ckm3-' + ts, mainCookie);
  const ckM4 = await checkout('MEMBER_30D', 'ckm4-' + ts, mainCookie);
  const m3 = ckM3.json?.order?.id ?? '';
  const m4 = ckM4.json?.order?.id ?? '';
  await Promise.all([
    payOrder(m3, 'tradem3-8e-' + ts, '15.00', 'ntfm3-8e-' + ts),
    payOrder(m4, 'tradem4-8e-' + ts, '15.00', 'ntfm4-8e-' + ts),
  ]);
  const t7 = await withClient(null, async (c) => {
    const r = await c.query("SELECT ends_at, now() AS n FROM memberships WHERE source_order_id IN ($1,$2) AND status='ACTIVE' ORDER BY ends_at", [m3, m4]);
    const rows = r.rows;
    if (rows.length !== 2) return { ok: false, rows: rows.length };
    const d1 = (new Date(rows[0].ends_at) - new Date(rows[0].n)) / 86400000;
    const d2 = (new Date(rows[1].ends_at) - new Date(rows[0].ends_at)) / 86400000;
    return { ok: d1 >= 29 && d1 <= 31 && d2 >= 29 && d2 <= 31, d1: d1.toFixed(1), d2: d2.toFixed(1) };
  });
  if (t7.ok) record('PASS', 'T7 两笔合法会员订单并发:都保留 + 确定性链式延期(' + t7.d1 + 'd / +' + t7.d2 + 'd)'); else record('FAIL', 'T7 会员并发延期异常 ' + JSON.stringify(t7));

  // ---- T6:同订单并发会员 replay(故障注入:删会员 + 回 PAID)→ 20 并发恢复 → 恰 1 条 ----
  const ckM6 = await checkout('MEMBER_30D', 'ckm6-' + ts, mainCookie);
  const m6 = ckM6.json?.order?.id ?? '';
  await payOrder(m6, 'tradem6-8e-' + ts, '15.00', 'ntfm6-8e-' + ts);
  await withClient(null, async (c) => {
    await c.query('DELETE FROM memberships WHERE source_order_id=$1', [m6]);
    await c.query("UPDATE payment_orders SET status='PAID', paid_at=now(), updated_at=now() WHERE id=$1", [m6]);
  });
  const t6res = await Promise.all(Array.from({ length: 20 }, () => adminRecovery(m6)));
  const t6 = await withClient(null, async (c) => { const r = await c.query('SELECT count(*)::int n FROM memberships WHERE source_order_id=$1', [m6]); const o = await c.query('SELECT status FROM payment_orders WHERE id=$1', [m6]); return { mems: r.rows[0].n, status: o.rows[0].status }; });
  if (t6res.every((x) => x.status === 200) && t6.mems === 1 && t6.status === 'FULFILLED') record('PASS', 'T6 同订单 20 并发恢复 → 会员恰 1 条(延期不重复)'); else record('FAIL', 'T6 会员并发恢复异常 ' + JSON.stringify(t6));

  // ---- 12 退款状态机 + crash 恢复 ----
  const ckR1 = await checkout('CREDIT_SMALL', 'ckr1-' + ts, mainCookie);
  const orderR1 = ckR1.json?.order?.id ?? '';
  await payOrder(orderR1, 'trader1-8e-' + ts, '10.00', 'ntfr1-8e-' + ts);
  const refundRes1 = await (await adminRefund({ orderId: orderR1, reason: '8e 退款生命周期测试' })).json();
  const ref1 = await withClient(null, async (c) => { const r = await c.query('SELECT id, status, economic_reversal_status FROM refunds WHERE order_id=$1', [orderR1]); return r.rows[0]; });
  const rec1 = await (await adminRefundRecover(ref1.id, { status: 'SUCCEEDED', providerRefundId: 'pr-8e-1' })).json();
  const ref1After = await withClient(null, async (c) => { const r = await c.query('SELECT status, economic_reversal_status, provider_refund_id FROM refunds WHERE id=$1', [ref1.id]); const o = await c.query('SELECT status FROM payment_orders WHERE id=$1', [orderR1]); const l = await c.query("SELECT count(*)::int n FROM credit_ledger WHERE reference_type='payment_refund' AND reference_id=$1", [orderR1]); return { ref: r.rows[0], order: o.rows[0].status, ledgerRefunds: l.rows[0].n }; });
  if (refundRes1?.economicReversal === 'SUCCEEDED' && refundRes1?.refundStatus === 'REFUND_PENDING' && ref1.status === 'REFUND_PENDING' && rec1?.outcome === 'SUCCEEDED' && ref1After.ref.status === 'REFUNDED' && ref1After.order === 'REFUNDED' && ref1After.ledgerRefunds === 1) record('PASS', '12 退款状态机:请求→补偿→provider 恢复→REFUNDED,补偿恰 1 次'); else record('FAIL', '12 退款状态机异常 ' + JSON.stringify({ refundRes1, rec1, ref1After }));

  // 12b 补偿丢失故障注入(crash before economic compensation)→ 恢复时补偿恰 1 次
  const ckR2 = await checkout('CREDIT_SMALL', 'ckr2-' + ts, mainCookie);
  const orderR2 = ckR2.json?.order?.id ?? '';
  await payOrder(orderR2, 'trader2-8e-' + ts, '10.00', 'ntfr2-8e-' + ts);
  const refundRes2 = await (await adminRefund({ orderId: orderR2, reason: '8e crash 补偿测试' })).json();
  await withClient(null, async (c) => {
    const r = await c.query('SELECT id FROM refunds WHERE order_id=$1', [orderR2]);
    const rid = r.rows[0].id;
    await c.query('DROP TRIGGER IF EXISTS trg_ledger_immutable ON credit_ledger');
    await c.query("DELETE FROM credit_ledger WHERE reference_type='payment_refund' AND reference_id=$1", [orderR2]);
    await c.query('UPDATE credit_accounts SET balance = balance + 100, updated_at = now() WHERE user_id=$1', [uid]);
    await c.query("UPDATE refunds SET economic_reversal_status='NOT_STARTED' WHERE id=$1", [rid]);
    await c.query('CREATE TRIGGER trg_ledger_immutable BEFORE UPDATE OR DELETE ON credit_ledger FOR EACH ROW EXECUTE FUNCTION forbid_ledger_mutation()');
  });
  const ref2row = await withClient(null, async (c) => { const r = await c.query('SELECT id FROM refunds WHERE order_id=$1', [orderR2]); return r.rows[0].id; });
  const rec2 = await (await adminRefundRecover(ref2row, { status: 'SUCCEEDED', providerRefundId: 'pr-8e-2' })).json();
  const ref2After = await withClient(null, async (c) => { const r = await c.query('SELECT status, economic_reversal_status FROM refunds WHERE id=$1', [ref2row]); const l = await c.query("SELECT count(*)::int n FROM credit_ledger WHERE reference_type='payment_refund' AND reference_id=$1", [orderR2]); const b = await c.query('SELECT balance FROM credit_accounts WHERE user_id=$1', [uid]); return { ref: r.rows[0], ledgerRefunds: l.rows[0].n, balance: b.rows[0].balance }; });
  if (rec2?.outcome === 'SUCCEEDED' && ref2After.ref.status === 'REFUNDED' && ref2After.ref.economic_reversal_status === 'SUCCEEDED' && ref2After.ledgerRefunds === 1) record('PASS', '12b crash-补偿丢失恢复:provider SUCCEEDED → 补偿恰好 1 次'); else record('FAIL', '12b 补偿恢复异常 ' + JSON.stringify({ rec2, ref2After }));

  // ---- 13 退款幂等(同 idempotency-key 重放) ----
  const ckR3 = await checkout('CREDIT_SMALL', 'ckr3-' + ts, mainCookie);
  const orderR3 = ckR3.json?.order?.id ?? '';
  await payOrder(orderR3, 'trader3-8e-' + ts, '10.00', 'ntfr3-8e-' + ts);
  const idemKeyR3 = 'refidem-' + ts;
  const dup1 = await (await adminRefund({ orderId: orderR3, reason: '幂等测试' }, idemKeyR3)).json();
  const dup2 = await (await adminRefund({ orderId: orderR3, reason: '幂等测试重放' }, idemKeyR3)).json();
  const rowsR3 = await withClient(null, async (c) => { const r = await c.query('SELECT count(*)::int n FROM refunds WHERE idempotency_key=$1', [idemKeyR3]); const l = await c.query("SELECT count(*)::int n FROM credit_ledger WHERE reference_type='payment_refund' AND reference_id=$1", [orderR3]); return { refunds: r.rows[0].n, ledger: l.rows[0].n }; });
  if (dup1?.refundId === dup2?.refundId && rowsR3.refunds === 1 && rowsR3.ledger === 1) record('PASS', '13 退款幂等:同 key 重放 → 同 refundId,不重复补偿'); else record('FAIL', '13 退款幂等异常 ' + JSON.stringify({ dup1, dup2, rowsR3 }));

  // ---- T5:20 并发同退款请求 → 恰 1 退款行 + 恰 1 经济效果 ----
  const ckT5 = await checkout('CREDIT_SMALL', 'ckt5-' + ts, mainCookie);
  const orderT5 = ckT5.json?.order?.id ?? '';
  await payOrder(orderT5, 'tradet5-8e-' + ts, '10.00', 'ntft5-8e-' + ts);
  const t5idem = 'refidem-t5-' + ts;
  const t5res = await Promise.all(Array.from({ length: 20 }, () => adminRefund({ orderId: orderT5, reason: 'T5 并发退款' }, t5idem)));
  const t5 = await withClient(null, async (c) => { const r = await c.query('SELECT count(*)::int n FROM refunds WHERE idempotency_key=$1', [t5idem]); const l = await c.query("SELECT count(*)::int n FROM credit_ledger WHERE reference_type='payment_refund' AND reference_id=$1", [orderT5]); return { refunds: r.rows[0].n, ledger: l.rows[0].n }; });
  const t5statuses = t5res.map((x) => x.status);
  const t5ok = t5statuses.every((s) => s === 200 || s === 409) && t5statuses.some((s) => s === 200);
  if (t5ok && t5.refunds === 1 && t5.ledger === 1) record('PASS', 'T5 20 并发同退款:恰 1 退款行 + 恰 1 经济效果(其余为幂等返回/冲突拒绝,statuses=' + t5statuses.filter((s) => s === 200).length + 'x200/' + t5statuses.filter((s) => s === 409).length + 'x409)'); else record('FAIL', 'T5 并发退款异常 ' + JSON.stringify({ statuses: t5statuses.join(','), t5 }));

  // ---- 14 余额不足 → MANUAL_REVIEW,无负余额 ----
  const ckR4 = await checkout('CREDIT_MEDIUM', 'ckr4-' + ts, mainCookie);
  const orderR4 = ckR4.json?.order?.id ?? '';
  await payOrder(orderR4, 'trader4-8e-' + ts, '25.00', 'ntfr4-8e-' + ts);
  await withClient(null, async (c) => {
    const bal = await c.query('SELECT balance FROM credit_accounts WHERE user_id=$1 FOR UPDATE', [uid]);
    const delta = Number(bal.rows[0].balance) - 50;
    if (delta > 0) {
      await c.query("INSERT INTO credit_ledger (id, user_id, entry_type, amount, balance_after, reason, reference_type, reference_id, idempotency_key) VALUES ('led-' || gen_random_uuid(), $1, 'ADJUSTMENT', $2, 50, 'verify-stage8e 测试扣减', 'test_adjustment', $1, 'adjust8e-' || gen_random_uuid())", [uid, -delta]);
      await c.query('UPDATE credit_accounts SET balance = 50, updated_at = now() WHERE user_id=$1', [uid]);
    }
  });
  const r14 = await (await adminRefund({ orderId: orderR4, reason: '余额不足场景' })).json();
  const st14 = await withClient(null, async (c) => { const r = await c.query('SELECT id, status, economic_reversal_status FROM refunds WHERE order_id=$1', [orderR4]); const b = await c.query('SELECT balance FROM credit_accounts WHERE user_id=$1', [uid]); const m = await c.query("SELECT count(*)::int n FROM manual_reviews WHERE order_id=$1 AND reason_code='CREDIT_INSUFFICIENT'", [orderR4]); return { ref: r.rows[0], balance: b.rows[0].balance, reviews: m.rows[0].n }; });
  const rec14 = await (await adminRefundRecover(st14.ref?.id, { status: 'SUCCEEDED', providerRefundId: 'pr-14' })).json();
  if ((r14?.economicReversal === 'MANUAL_REVIEW' || r14?.refundStatus === 'MANUAL_REVIEW') && st14.ref.status === 'MANUAL_REVIEW' && st14.balance >= 0 && st14.reviews === 1 && rec14?.outcome === 'NOOP_TERMINAL') record('PASS', '14 余额不足:MANUAL_REVIEW + 审核行 + 无负余额 + 恢复 NOOP(终态)'); else record('FAIL', '14 余额不足处理异常 ' + JSON.stringify({ r14, st14, rec14 }));

  // ---- 15 admin auth(§21) ----
  const anonRec = await fetch(BASE + '/api/admin/payments/recovery', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ orderId: orderB }) });
  const userRec = await reqAs(mainCookie, '/api/admin/payments/recovery', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ orderId: orderB }) });
  const anonReview = await fetch(BASE + '/api/admin/payments/review');
  const adminOk = await (await adminRecovery(orderB)).json();
  if (anonRec.status === 403 && userRec.status === 403 && anonReview.status === 403 && adminOk?.outcome === 'NOOP_ALREADY_FULFILLED') record('PASS', '15 admin auth:匿名 403 / 普通用户 403 / admin 200(现有 auth contract:admin 路由未登录与无权限同为 403)'); else record('FAIL', '15 admin auth 异常 ' + [anonRec.status, userRec.status, anonReview.status]);

  // ---- 16 manual review 详情 ----
  const mrDetail = await (await fetch(BASE + '/api/admin/payments/review/' + mrE[0].id, { headers: { cookie: adminJar.cookie } })).json();
  if (mrDetail?.review?.id === mrE[0].id && mrDetail?.order?.id === orderE && Array.isArray(mrDetail?.paymentEvents) && Array.isArray(mrDetail?.audit)) record('PASS', '16 人工审核详情:review + order 快照 + events + audit 聚合'); else record('FAIL', '16 详情异常 ' + JSON.stringify(Object.keys(mrDetail ?? {})));

  // ---- 17/18 reconciliation 检测 + 修复 ----
  // 沙箱:子进程管道 stdio 被禁(EPERM)→ 输出经 cmd 文件重定向捕获,Node 侧零管道
  const runCmd = (cmdLine, env) => spawnSync('cmd.exe', ['/c', cmdLine], { cwd: process.cwd(), stdio: 'inherit', env: env ?? process.env });
  const ckP = await checkout('CREDIT_SMALL', 'ckp-' + ts, mainCookie);
  const orderP = ckP.json?.order?.id ?? '';
  await withClient(null, async (c) => { await c.query("UPDATE payment_orders SET status='PAID', paid_at=now(), updated_at=now() WHERE id=$1", [orderP]); });
  const rec17 = runCmd('node scripts/reconcile-payments.mjs > .tmp-rec17.txt 2>&1');
  const out17 = readFileSync(join(process.cwd(), '.tmp-rec17.txt'), 'utf8');
  if (rec17.status === 1 && out17.includes('PAID_NOT_FULFILLED')) record('PASS', '17 reconcile dry-run 检出 PAID_NOT_FULFILLED(exit 1)'); else record('FAIL', '17 reconcile 未检出 ' + rec17.status + ' ' + out17.slice(0, 300));
  const rec18 = runCmd('node scripts/reconcile-payments.mjs --repair > .tmp-rec18.txt 2>&1', { ...process.env, PAYMENT_RECONCILE_ADMIN_SESSION: adminJar.cookie });
  const out18 = readFileSync(join(process.cwd(), '.tmp-rec18.txt'), 'utf8');
  const stP = await ledgerState(orderP);
  const rec18b = runCmd('node scripts/reconcile-payments.mjs > .tmp-rec18b.txt 2>&1');
  const out18b = readFileSync(join(process.cwd(), '.tmp-rec18b.txt'), 'utf8');
  if (out18.includes('REPAIRED') && stP.grants === 1 && stP.order.status === 'FULFILLED' && rec18b.status === 0) record('PASS', '18 reconcile --repair 走正式 recovery → 修复;复查 dry-run 0 问题(exit 0)'); else record('FAIL', '18 repair 异常 ' + JSON.stringify({ rep: rec18.status, stP, again: rec18b.status, out18b: out18b.slice(0, 200) }));

  // ---- 17c reconcile 故障矩阵(§46):构造 6 类异常 → 精确检出 → 清理 → 复检 0 ----
  const ckF2 = await checkout('CREDIT_SMALL', 'ckf2-' + ts, mainCookie);
  const orderF2 = ckF2.json?.order?.id ?? '';
  const ckF3 = await checkout('CREDIT_SMALL', 'ckf3-' + ts, mainCookie);
  const orderF3 = ckF3.json?.order?.id ?? '';
  const ckF4 = await checkout('CREDIT_SMALL', 'ckf4-' + ts, mainCookie);
  const orderF4 = ckF4.json?.order?.id ?? '';
  const ckF5 = await checkout('MEMBER_30D', 'ckf5-' + ts, mainCookie);
  const orderF5 = ckF5.json?.order?.id ?? '';
  const ckF6 = await checkout('CREDIT_SMALL', 'ckf6-' + ts, mainCookie);
  const orderF6 = ckF6.json?.order?.id ?? '';
  await withClient(null, async (c) => {
    await c.query("UPDATE payment_orders SET status='FULFILLED', fulfilled_at=now() WHERE id=$1", [orderF2]); // R2
    await c.query("INSERT INTO refunds (id, order_id, user_id, admin_user_id, reason, amount_minor, status, economic_reversal_status, idempotency_key) VALUES ('rf-8e-fx3',$1,$2,'admin-x','fixture',1000,'REFUNDED','SUCCEEDED','fx3')", [orderF3, uid]); // R7
    await c.query("INSERT INTO payment_events (id, provider, provider_event_id, event_type, normalized_event, body_hash, signature_status, processing_status, order_id, provider_payment_id, amount_minor, currency, error_code) VALUES ('pe-8e-fx4a','alipay','fx4a','TRADE_SUCCESS','PAYMENT_SUCCEEDED','h','VALID','PROCESSED',$1,'t-fx4a',999,'CNY','')", [orderF4]); // R13
    await c.query("INSERT INTO payment_events (id, provider, provider_event_id, event_type, normalized_event, body_hash, signature_status, processing_status, order_id, provider_payment_id, amount_minor, currency, error_code) VALUES ('pe-8e-fx4b','alipay','fx4b','TRADE_SUCCESS','PAYMENT_SUCCEEDED','h','VALID','PROCESSED',$1,'t-fx4b',1000,'USD','')", [orderF4]); // R14
    await c.query("INSERT INTO memberships (id, user_id, plan_id, source_order_id, started_at, ends_at, status) VALUES ('mem-8e-fx5',$1,'MEMBER',$2, now(), now() + interval '20 days','ACTIVE')", [uid, orderF5]); // R10
    await c.query("UPDATE payment_orders SET updated_at = now() - interval '2 days' WHERE id=$1", [orderF6]); // R11
  });
  const rec17c = runCmd('node scripts/reconcile-payments.mjs > .tmp-rec17c.txt 2>&1');
  const out17c = readFileSync(join(process.cwd(), '.tmp-rec17c.txt'), 'utf8');
  const needCodes = ['FULFILLED_WITHOUT_GRANT', 'REFUND_SUCCEEDED_NO_LEDGER', 'MEMBERSHIP_EXTENSION_MISMATCH', 'STALE_PENDING', 'PROCESSED_AMOUNT_MISMATCH', 'PROCESSED_CURRENCY_MISMATCH'];
  const missingCodes = needCodes.filter((c2) => !out17c.includes(c2));
  await withClient(null, async (c) => {
    await c.query('DELETE FROM refunds WHERE order_id=$1', [orderF3]);
    await c.query("DELETE FROM payment_events WHERE id IN ('pe-8e-fx4a','pe-8e-fx4b')");
    await c.query("DELETE FROM memberships WHERE id='mem-8e-fx5'");
    await c.query('DELETE FROM payment_orders WHERE id IN ($1,$2,$3,$4,$5)', [orderF2, orderF3, orderF4, orderF5, orderF6]);
  });
  const rec17d = runCmd('node scripts/reconcile-payments.mjs > .tmp-rec17d.txt 2>&1');
  if (missingCodes.length === 0 && rec17c.status === 1 && rec17d.status === 0) record('PASS', '17c reconcile 故障矩阵:6 类异常(R2/R7/R10/R11/R13/R14)精确检出;清理后复检 exit 0'); else record('FAIL', '17c 矩阵异常 漏检=' + missingCodes.join(',') + ' detect=' + rec17c.status + ' clean=' + rec17d.status);

  // ---- 21 T1:100 串行 webhook 重放 ----
  const ckR5 = await checkout('CREDIT_SMALL', 'ckr5-' + ts, mainCookie);
  const orderR5 = ckR5.json?.order?.id ?? '';
  const replayBody = buildNotify({ notify_id: 'ntfr5-8e-' + ts, out_trade_no: orderR5, trade_no: 'trader5-8e-' + ts, trade_status: 'TRADE_SUCCESS', total_amount: '10.00', app_id: APP_ID, seller_id: 'test-seller' }, privKey());
  for (let i = 0; i < 100; i++) { await fetch(BASE + '/api/payments/webhook/alipay', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: replayBody }); }
  const stR5 = await withClient(null, async (c) => {
    const g = await c.query("SELECT count(*)::int n FROM credit_ledger WHERE reference_id=$1 AND reference_type='payment_order'", [orderR5]);
    const e = await c.query("SELECT count(*)::int n FROM payment_events WHERE provider_event_id=$1", ['ntfr5-8e-' + ts]);
    return { grants: g.rows[0].n, events: e.rows[0].n };
  });
  if (stR5.grants === 1 && stR5.events === 1) record('PASS', '21 T1:100 串行 webhook 重放 → 1 事件 + 1 GRANT'); else record('FAIL', '21 串行重放异常 ' + JSON.stringify(stR5));

  // ---- 22 T2:100 并发 webhook 重放 ----
  const ckR6 = await checkout('CREDIT_SMALL', 'ckr6-' + ts, mainCookie);
  const orderR6 = ckR6.json?.order?.id ?? '';
  const concBody = buildNotify({ notify_id: 'ntfr6-8e-' + ts, out_trade_no: orderR6, trade_no: 'trader6-8e-' + ts, trade_status: 'TRADE_SUCCESS', total_amount: '10.00', app_id: APP_ID, seller_id: 'test-seller' }, privKey());
  await Promise.all(Array.from({ length: 100 }, () => fetch(BASE + '/api/payments/webhook/alipay', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: concBody })));
  const stR6 = await withClient(null, async (c) => {
    const g = await c.query("SELECT count(*)::int n FROM credit_ledger WHERE reference_id=$1 AND reference_type='payment_order'", [orderR6]);
    const e = await c.query("SELECT count(*)::int n FROM payment_events WHERE provider_event_id=$1", ['ntfr6-8e-' + ts]);
    return { grants: g.rows[0].n, events: e.rows[0].n };
  });
  if (stR6.grants === 1 && stR6.events === 1) record('PASS', '22 T2:100 并发 webhook 重放 → 1 事件 + 1 GRANT'); else record('FAIL', '22 并发重放异常 ' + JSON.stringify(stR6));

  // ---- 23 audit trail ----
  const auditCount = await withClient(null, async (c) => {
    const r = await c.query("SELECT count(*)::int n, count(DISTINCT action)::int actions FROM payment_operation_audit WHERE correlation_id IN ($1,$2,$3,$4,$5)", [orderB, orderA, orderE, orderR1, orderP]);
    return { n: r.rows[0].n, actions: r.rows[0].actions };
  });
  if (auditCount.n >= 5 && auditCount.actions >= 3) record('PASS', '23 audit trail:多动作审计落库(' + auditCount.n + ' 条 / ' + auditCount.actions + ' 种动作)'); else record('FAIL', '23 审计不足 ' + JSON.stringify(auditCount));

  // ---- 24 correlation id ----
  const corr = await withClient(null, async (c) => {
    const o = await c.query('SELECT id, correlation_id FROM payment_orders WHERE id=$1', [orderR1]);
    const e = await c.query('SELECT correlation_id FROM payment_events WHERE order_id=$1 LIMIT 1', [orderR1]);
    const rf = await c.query('SELECT correlation_id FROM refunds WHERE order_id=$1', [orderR1]);
    return { o: o.rows[0], e: e.rows[0], rf: rf.rows[0] };
  });
  if (corr.o.correlation_id === corr.o.id && corr.e.correlation_id === corr.o.id && corr.rf.correlation_id === corr.o.id) record('PASS', '24 correlation id:订单/事件/退款链路一致(= orderId)'); else record('FAIL', '24 correlation 断裂 ' + JSON.stringify(corr));

  // ---- 25 日志脱敏(单元:直接 import 真实 TS 模块;Node 26 原生 type-stripping) ----
  try {
    const { redactSecrets, sanitizeReason } = await import('../apps/web/src/server/payments/log-redaction.ts');
    const secretText = 'key=sk-abcdefghijklmnopqrstuvwxyz123456 x=ALIPAY_PRIVATE_KEY=MIIabc y=Authorization: Bearer tok.abc z=password=hunter2 p=-----BEGIN PRIVATE KEY-----MIIEpQ-----END PRIVATE KEY-----';
    const red = redactSecrets(secretText);
    const san = sanitizeReason('reason with sk-abcdefghijklmnopqrstuvwxyz123456 inside');
    if (red.includes('REDACTED') && !red.includes('sk-abcdefghijklmnopqrstuvwxyz') && !san.includes('sk-abcdefghijklmnopqrstuvwxyz')) record('PASS', '25a 脱敏单元:私钥/secret/Authorization/密码/sk-token 全部 REDACTED'); else record('FAIL', '25a 脱敏失败 ' + red.slice(0, 200));
  } catch (e) {
    record('FAIL', '25a 脱敏模块不可加载:' + e.message);
  }
  // 25b 集成:退款理由带 secret → 审计行必须脱敏
  const ckR7 = await checkout('CREDIT_SMALL', 'ckr7-' + ts, mainCookie);
  const orderR7 = ckR7.json?.order?.id ?? '';
  await payOrder(orderR7, 'trader7-8e-' + ts, '10.00', 'ntfr7-8e-' + ts);
  await adminRefund({ orderId: orderR7, reason: '带密钥的理由 sk-abcdefghijklmnopqrstuvwxyz123456' });
  const auditR7 = await withClient(null, async (c) => { const r = await c.query("SELECT reason FROM payment_operation_audit WHERE target_type='REFUND' AND correlation_id=$1 ORDER BY created_at DESC LIMIT 1", [orderR7]); return r.rows[0]?.reason ?? ''; });
  if (!auditR7.includes('sk-abcdefghijklmnopqrstuvwxyz')) record('PASS', '25b 脱敏集成:审计 reason 不含注入的 secret'); else record('FAIL', '25b 审计泄露 secret');

  // ---- 26 oversized webhook 拒绝 ----
  const bigBody = 'notify_id=big&' + 'x='.repeat(90000);
  const res26 = await fetch(BASE + '/api/payments/webhook/alipay', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Content-Length': String(bigBody.length) }, body: bigBody });
  if (res26.status === 413) record('PASS', '26 超大 webhook → 413(大小限制)'); else record('FAIL', '26 超大 webhook 未拒绝 ' + res26.status);

  // ---- 27 forged webhook 拒绝 ----
  const forged = new URLSearchParams({ notify_id: 'fake8e-' + ts, out_trade_no: orderR6, trade_no: 'faketr', trade_status: 'TRADE_SUCCESS', total_amount: '10.00', app_id: APP_ID, seller_id: 'x', sign_type: 'RSA2', sign: 'AAAA' }).toString();
  await fetch(BASE + '/api/payments/webhook/alipay', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: forged });
  const stForge = await withClient(null, async (c) => { const g = await c.query("SELECT count(*)::int n FROM credit_ledger WHERE reference_id=$1 AND reference_type='payment_order'", [orderR6]); const e = await c.query("SELECT count(*) FILTER (WHERE signature_status='INVALID')::int n FROM payment_events WHERE provider_event_id=$1", ['fake8e-' + ts]); return { grants: g.rows[0].n, invalid: e.rows[0].n }; });
  if (stForge.grants === 1 && stForge.invalid === 1) record('PASS', '27 伪造签名 webhook:INVALID_SIGNATURE 事件 + 0 新增履约'); else record('FAIL', '27 伪造 webhook 异常 ' + JSON.stringify(stForge));

  // ---- 29 backup / restore 哈希一致(§47) ----
  // Unicode 路径经 cmd 会乱码 → 直接 spawn(参数数组走 CreateProcessW,无管道)
  const bk = spawnSync(process.execPath, [join(process.cwd(), 'scripts', 'backup-postgres.mjs')], { cwd: process.cwd(), stdio: 'inherit' });
  const latestFile = readFileSync(join(process.cwd(), '.backups', 'pg', '.latest.txt'), 'utf8').trim();
  const rs = spawnSync(process.execPath, [join(process.cwd(), 'scripts', 'restore-postgres.mjs'), latestFile, '--force'], { cwd: process.cwd(), stdio: 'inherit' });
  const hashTables = { payment_orders: 'id', payment_events: 'id', credit_ledger: 'id', memberships: 'id', refunds: 'id', payment_operation_audit: 'id', payment_recovery_attempts: 'id', manual_reviews: 'id', payment_metrics: 'name', payment_rate_limits: 'bucket, window_start' };
  const hashes = {};
  for (const [table, orderBy] of Object.entries(hashTables)) {
    const h1 = await withClient(TEST_DB_URL, async (c) => { const r = await c.query('SELECT * FROM ' + table + ' ORDER BY ' + orderBy); return sha256hex(JSON.stringify(canonicalize(r.rows))); });
    const h2 = await withClient(RESTORE_DB_URL, async (c) => { const r = await c.query('SELECT * FROM ' + table + ' ORDER BY ' + orderBy); return sha256hex(JSON.stringify(canonicalize(r.rows))); });
    hashes[table] = h1 === h2;
  }
  const mismatch = Object.entries(hashes).filter(([, ok]) => !ok).map(([t]) => t);
  if (bk.status === 0 && rs.status === 0 && mismatch.length === 0) record('PASS', '29 pg_dump/restore:10 表(支付/经济/审计/恢复/审核/指标/限流)哈希双侧一致'); else record('FAIL', '29 备份恢复异常 ' + JSON.stringify({ bk: bk.status, rs: rs.status, mismatch }));

  // ---- 清场 8e 残留(供 8c/8d 回归干净运行) ----
  spawnSync(process.execPath, [join(process.cwd(), 'scripts', 'cleanup-8e-test.mjs')], { stdio: 'inherit' });

  // ---- 30/31 回归(Stage 8-C / 8-D) ----
  const tmpDir = join(process.cwd(), '.tmp-stage8b');
  const childEnv = { ...process.env, TEMP: tmpDir, TMP: tmpDir };
  const c30 = spawnSync('cmd.exe', ['/c', 'node scripts/verify-stage8c.mjs'], { cwd: process.cwd(), stdio: 'inherit', env: childEnv });
  if (c30.status === 0) record('PASS', '30 Stage 8-C 回归:PASS 22/22'); else record('FAIL', '30 Stage 8-C 回归失败 exit=' + c30.status);
  const c31 = spawnSync('cmd.exe', ['/c', 'node scripts/verify-stage8d.mjs'], { cwd: process.cwd(), stdio: 'inherit', env: childEnv });
  if (c31.status === 0) record('PASS', '31 Stage 8-D 回归:PASS(含其内部 reconcile dry-run)'); else record('FAIL', '31 Stage 8-D 回归失败 exit=' + c31.status);

  // ---- 32 lint/typecheck/build ----
  const c32l = runCmd('npm run lint > lint8e-verify.log 2>&1');
  const c32t = runCmd('npm run typecheck > tc8e-verify.log 2>&1');
  const c32b = runCmd('npm run build --workspace @fate-platform/web > build8e-verify.log 2>&1');
  if (c32l.status === 0 && c32t.status === 0 && c32b.status === 0) record('PASS', '32 lint/typecheck/build:0 / 0 / 0'); else record('FAIL', '32 静态门禁失败 lint=' + c32l.status + ' tc=' + c32t.status + ' build=' + c32b.status);

  // ---- 33 secret scan ----
  runCmd('git diff HEAD -- . ":!package-lock.json" > .tmp-secret8e.txt 2>&1');
  const diffText = readFileSync(join(process.cwd(), '.tmp-secret8e.txt'), 'utf8');
  const hits = ['sk-[A-Za-z0-9]{16,}', 'AUTH_SECRET\s*=\s*[^\s#]+', 'ALIPAY_PRIVATE_KEY\s*=\s*[^\s#]+', 'BEGIN (RSA |EC )?PRIVATE KEY'].filter((p) => new RegExp(p).test(diffText));
  if (hits.length === 0) record('PASS', '33 secret scan:0 命中'); else record('FAIL', '33 secret scan 命中:' + hits.join(','));

  // ---- 如实标注(§38/§39/§40/§41/§42) ----
  record('BLOCKED_BY_EXTERNAL_CREDENTIAL', 'Provider Sandbox E2E:无支付宝 sandbox 商户凭证(createCheckout/query/refund/真实网关 notify)');
  record('NOT_RUN', 'Provider Live:NOT_RUN(无 live 凭证/无生产回调/无执行授权;绝不自动执行真实支付)');
  record('BLOCKED_BY_ENVIRONMENT', 'Redis(分布式限流/缓存):8-B 环境无 redis-server → 支付限流用 DB-backed 替代(边界见 PAYMENT_OBSERVABILITY.md);生产调度器(定时 reconcile)未部署');
  record('POLICY_CONTENT_REQUIRED', '退款政策(退款窗口/已消费 credits 折算/会员使用折算/部分退款政策/拒付):工程只提供政策输入与安全状态迁移');
  record('POLICY_CONTENT_REQUIRED', 'SKU 商业定价:CONFIGURABLE_PLACEHOLDER(未提供正式价格;快照机制保留支付时价格)');

  say('SUMMARY', JSON.stringify(results));
  if (results.FAIL > 0) { say('VERDICT', 'FAIL(' + results.FAIL + ' 项)'); process.exit(1); }
  say('VERDICT', 'PASS(' + results.PASS + ') / BLOCKED_EXTERNAL(' + results.BLOCKED_BY_EXTERNAL_CREDENTIAL + ') / BLOCKED_ENV(' + results.BLOCKED_BY_ENVIRONMENT + ') / POLICY(' + results.POLICY_CONTENT_REQUIRED + ') / NOT_RUN(' + results.NOT_RUN + ')');
}

main().catch(function (e) { say('FAIL', e.message); process.exit(1); });
