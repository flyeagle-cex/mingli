/**
 * verify-stage8c.mjs(Stage 8-C.17)—— 商业化/使用经济验收(真实 PostgreSQL + 真实 HTTP 运行时)。
 * 分类:PASS / FAIL / BLOCKED_BY_ENVIRONMENT(§20 分类)。
 * 需要:main PG(5432)+ smoke 服务器(NODE_ENV=test,3199)+ 失败注入服务器(3200,无 DEEPSEEK key)。
 * 用法:node scripts/verify-stage8c.mjs [--base http://127.0.0.1:3199] [--fail-base http://127.0.0.1:3200]
 */
import { resolvePg, TEST_DB_URL, say } from './stage8b/lib.mjs';

const pg = resolvePg();
const BASE = process.argv.includes('--base') ? process.argv[process.argv.indexOf('--base') + 1] : 'http://127.0.0.1:3199';
const FAIL_BASE = process.argv.includes('--fail-base') ? process.argv[process.argv.indexOf('--fail-base') + 1] : 'http://127.0.0.1:3200';
const results = { PASS: 0, FAIL: 0, BLOCKED_BY_ENVIRONMENT: 0, SKIP_NOT_APPLICABLE: 0 };

function record(kind, name) { results[kind]++; say(kind, name); }

async function withClient(fn) {
  const c = new pg.Client({ connectionString: TEST_DB_URL, connectionTimeoutMillis: 5000 });
  await c.connect();
  try { return await fn(c); } finally { await c.end().catch(function () {}); }
}

async function sql1(c, sql, params) { const r = await c.query(sql, params); return r.rows[0]; }

async function registerWithRetry(email, password, jar) {
  // register 限流 5/5s 在 test 模式不缩放 → 重试直到成功(§8-B.8 限流本身被尊重)
  for (let attempt = 0; attempt < 6; attempt++) {
    const r = await http('/api/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) }, jar);
    if (r.status === 200) return r;
    await new Promise((res) => setTimeout(res, 1500));
  }
  return { status: 429, json: null };
}

async function http(path, opts, jar) {
  const headers = { ...(opts?.headers ?? {}) };
  if (jar?.cookie) headers.cookie = jar.cookie;
  const res = await fetch((opts?.failBase ? FAIL_BASE : BASE) + path, { method: opts?.method ?? 'GET', headers, body: opts?.body });
  const sc = res.headers.getSetCookie?.() ?? [];
  if (sc.length && jar) {
    // 合并而非替换:create/anon 响应会追加 fp_anon,不能丢掉 fp_session
    const cur = (jar.cookie ?? '').split('; ').filter(Boolean);
    for (const c of sc) {
      const pair = c.split(';')[0];
      const name = pair.split('=')[0];
      const rest = cur.filter((x) => !x.startsWith(name + '='));
      rest.push(pair);
      jar.cookie = rest.join('; ');
    }
  }
  let json = null; try { json = await res.json(); } catch { /* noop */ }
  return { status: res.status, json };
}

async function main() {
  say('INFO', '==== Stage 8-C 验收开始 ====');

  // ---- A. 真实 PG:8-C 表与约束 ----
  await withClient(async (c) => {
    const t = await c.query("SELECT count(*)::int n FROM information_schema.tables WHERE table_schema='public' AND table_name IN ('plans','user_plans','credit_accounts','credit_ledger','usage_records','pricing_versions','model_cost_versions')");
    if (t.rows[0].n === 7) record('PASS', '7 张 8-C 表存在于真实 PostgreSQL'); else record('FAIL', '8-C 表缺失');
    const plans = await c.query('SELECT id, reading_daily_quota, chat_daily_quota, allow_credit_usage FROM plans ORDER BY id');
    say('INFO', 'plans: ' + JSON.stringify(plans.rows));
    const pricing = await c.query('SELECT version, product, credits FROM pricing_versions ORDER BY product');
    if (pricing.rows.length >= 2) record('PASS', 'pricing_versions 种子存在(READING_STANDARD + CHAT_FOLLOWUP)'); else record('FAIL', 'pricing 种子缺失');
    const cost = await c.query('SELECT cost_source FROM model_cost_versions LIMIT 1');
    if (cost.rows[0] && cost.rows[0].cost_source === 'CONFIG_REQUIRED') record('PASS', '模型成本 CONFIG_REQUIRED(§31 不猜价格)'); else record('FAIL', '成本表状态不符');
    // ledger 不可变 trigger 已由 bootstrap 负向测试覆盖
  });

  // ---- B. 测试计划 TINY(只插测试环境计划;生产 seed 不含,§93) ----
  await withClient(async (c) => {
    await c.query("INSERT INTO plans (id, name, version, reading_daily_quota, chat_daily_quota, reading_price_credits, chat_price_credits, allow_credit_usage) VALUES ('TINY','测试计划',1,1,1,5,2,true) ON CONFLICT (id) DO UPDATE SET chat_daily_quota=1");
  });

  // ---- C. 测试用户准备 ----
  const ts = Date.now();
  const jarAdmin = {}, jarB = {}, jarA = {}, jarC = {}, jarD = {};
  const adminEmail = '8c-admin-' + ts + '@example.com';
  const regA = await registerWithRetry(adminEmail, 'admin-pass-123', jarAdmin);
  if (regA.status !== 200) { record('FAIL', '注册测试管理员失败:' + regA.status); } else {
    // test-only:SQL 提权(生产通过 ADMIN_EMAILS bootstrap)
    await withClient(async (c) => {
      const u = await c.query('SELECT id FROM users WHERE email=$1', [adminEmail]);
      await c.query("UPDATE users SET role='admin' WHERE id=$1", [u.rows[0].id]);
    });
  }
  const bEmail = '8c-b-' + ts + '@example.com';
  await registerWithRetry(bEmail, 'b-pass-1234', jarB);
  const dEmail = '8c-d-' + ts + '@example.com';
  await registerWithRetry(dEmail, 'd-pass-1234', jarD);
  const aEmail = '8c-a-' + ts + '@example.com';
  await registerWithRetry(aEmail, 'a-pass-1234', jarA);
  const cEmail = '8c-c-' + ts + '@example.com';
  await registerWithRetry(cEmail, 'c-pass-1234', jarC);
  let bId = '', dId = '', cId = '', aId = '';
  await withClient(async (c) => {
    const r = await c.query("SELECT id, email FROM users WHERE email IN ($1,$2,$3,$4)", [bEmail, dEmail, cEmail, aEmail]);
    for (const row of r.rows) {
      if (row.email === bEmail) bId = row.id;
      if (row.email === dEmail) dId = row.id;
      if (row.email === cEmail) cId = row.id;
      if (row.email === aEmail) aId = row.id;
    }
    await c.query("INSERT INTO user_plans (user_id, plan_id, granted_by, reason) VALUES ($1,'TINY','verify-stage8c','测试计划') ON CONFLICT (user_id) DO UPDATE SET plan_id='TINY'", [bId]);
    await c.query("INSERT INTO user_plans (user_id, plan_id, granted_by, reason) VALUES ($1,'TINY','verify-stage8c','测试计划') ON CONFLICT (user_id) DO UPDATE SET plan_id='TINY'", [dId]);
  });
  say('INFO', '测试用户:admin=' + adminEmail + ' B=' + bId + ' D=' + dId + ' A=' + aId + ' C=' + cId);

  // ---- D. Admin 授信(§50/§51) ----
  const grant = await http('/api/admin/commercial/grant', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId: bId, amount: 10, reason: 'verify-stage8c 测试授信' }) }, jarAdmin);
  if (grant.status === 200) record('PASS', 'Admin 授信 10 credits(200)'); else record('FAIL', 'Admin 授信失败:' + grant.status + ' ' + JSON.stringify(grant.json).slice(0, 120));
  const ledgerAfterGrant = await withClient(async (c) => {
    const r = await c.query("SELECT entry_type, amount, balance_after, actor_user_id, reason FROM credit_ledger WHERE user_id=$1 ORDER BY created_at DESC LIMIT 1", [bId]);
    return r.rows[0];
  });
  if (ledgerAfterGrant && ledgerAfterGrant.entry_type === 'GRANT' && Number(ledgerAfterGrant.amount) === 10 && ledgerAfterGrant.actor_user_id) record('PASS', 'GRANT ledger 条目存在(amount=10,actor 审计)'); else record('FAIL', 'GRANT ledger 缺失或未审计');

  // ---- E. 未授权拒绝 ----
  const badGrant = await http('/api/admin/commercial/grant', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId: bId, amount: 5, reason: 'x' }) }, jarA);
  if (badGrant.status === 403) record('PASS', '普通用户授信被拒(403)'); else record('FAIL', '普通用户授信未拒绝:' + badGrant.status);
  const anonGrant = await http('/api/admin/commercial/grant', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId: bId, amount: 5, reason: 'x' }) }, {});
  if (anonGrant.status === 403 || anonGrant.status === 401) record('PASS', '匿名授信被拒(4xx)'); else record('FAIL', '匿名授信未拒绝:' + anonGrant.status);

  // ---- F. Quota → Credits → 拒绝矩阵(真实 HTTP + 真实边界 chat,确定性) ----
  const chat1 = await http('/api/readings/bazi/chat-e2e/boundary', {}, {});
  void chat1;
  // 先给 B 创建一个 reading(供 chat 用)
  const bCreate = await http('/api/readings/bazi', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ birthDate: '2004-03-02', birthTime: '13:30', timezone: 'Asia/Shanghai' }) }, jarB);
  const bReadingId = String(bCreate.json?.readingId ?? '');
  if (!bReadingId) { record('FAIL', 'B 创建 reading 失败:' + bCreate.status); } else {
    const chatReq = (key) => http('/api/readings/bazi/' + bReadingId + '/chat', { method: 'POST', headers: { 'Content-Type': 'application/json', 'idempotency-key': key }, body: JSON.stringify({ message: '我该不该吃饭' }) }, jarB);
    say('INFO', 'FDBG jarB=' + (jarB.cookie ? 'YES:' + jarB.cookie.slice(0, 20) : 'EMPTY') + ' bId=' + bId);
    const c1 = await chatReq('q1');
    say('INFO', 'F-debug c1=' + c1.status + ' body=' + JSON.stringify(c1.json).slice(0, 160));
    const c2 = await chatReq('q2');
    const q1Usage = await withClient(async (c) => { const r = await c.query('SELECT quota_used, credits_reserved, status FROM usage_records WHERE idempotency_key=$1 AND user_id=$2', ['q1', bId]); return r.rows[0]; });
    const q1Any = await withClient(async (c) => { const r = await c.query("SELECT user_id, status FROM usage_records WHERE idempotency_key='q1' ORDER BY reserved_at DESC LIMIT 3"); return r.rows; });
    say('INFO', 'FDBG q1 rows(any user):' + JSON.stringify(q1Any));
    const q2Usage = await withClient(async (c) => { const r = await c.query('SELECT quota_used, credits_reserved, status FROM usage_records WHERE idempotency_key=$1 AND user_id=$2', ['q2', bId]); return r.rows[0]; });
    if (c1.status === 200 && q1Usage && Number(q1Usage.quota_used) === 1 && Number(q1Usage.credits_reserved) === 0) record('PASS', '第 1 次追问:免费额度承担(quota_used=1,零 credits)'); else record('FAIL', 'quota 承担失败 c1=' + c1.status + ' ' + JSON.stringify(q1Usage));
    if (c2.status === 200 && q2Usage && Number(q2Usage.quota_used) === 0 && Number(q2Usage.credits_reserved) === 2) record('PASS', '额度用尽 → 第 2 次追问扣 2 credits'); else record('FAIL', 'credits 承担失败 c2=' + c2.status + ' ' + JSON.stringify(q2Usage));
    // 余额 8 → 再 4 次 credits 追问 → 0 → 拒绝
    let okCount = 0, denyStatus = 0;
    for (let i = 3; i <= 8; i++) {
      const r = await chatReq('q' + i);
      if (r.status === 200) okCount++; else if (r.status === 402) { denyStatus = r.status; }
    }
    const bBal = await withClient(async (c) => { const r = await c.query('SELECT balance FROM credit_accounts WHERE user_id=$1', [bId]); return Number(r.rows[0].balance); });
    if (okCount === 4 && denyStatus === 402 && bBal === 0) record('PASS', 'credits 逐次扣至 0 → 402 INSUFFICIENT_CREDITS(余额=0,无负余额)'); else record('FAIL', 'credits 矩阵不符 ok=' + okCount + ' deny=' + denyStatus + ' balance=' + bBal);
  }

  // ---- G. 并发安全(§41/§42) ----
  await withClient(async (c) => {
    await c.query("INSERT INTO user_plans (user_id, plan_id, granted_by, reason) VALUES ($1,'TINY','verify-stage8c','测试计划') ON CONFLICT (user_id) DO UPDATE SET plan_id='TINY'", [dId]);
    await c.query("UPDATE plans SET chat_daily_quota=0 WHERE id='TINY'");
  });
  // D 通过 ADMIN 授信获得 10 credits(ledger 权威,不用 SQL 直改余额,§50)
  await http('/api/admin/commercial/grant', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId: dId, amount: 10, reason: 'verify-stage8c 并发测试授信' }) }, jarAdmin);
  const dCreate = await http('/api/readings/bazi', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ birthDate: '2004-03-02', birthTime: '13:30', timezone: 'Asia/Shanghai' }) }, jarD);
  const dReadingId = String(dCreate.json?.readingId ?? '');
  if (!dReadingId) { record('FAIL', 'D 创建 reading 失败'); } else {
    const results = await Promise.all(Array.from({ length: 20 }, (_, i) => http('/api/readings/bazi/' + dReadingId + '/chat', { method: 'POST', headers: { 'Content-Type': 'application/json', 'idempotency-key': 'conc-' + i }, body: JSON.stringify({ message: '我该不该吃饭' }) }, jarD)));
    const ok = results.filter((r) => r.status === 200).length;
    const denied = results.filter((r) => r.status === 402).length;
    const st = await withClient(async (c) => {
      const bal = await c.query('SELECT balance FROM credit_accounts WHERE user_id=$1', [dId]);
      const neg = await c.query('SELECT count(*)::int n FROM credit_accounts WHERE balance < 0');
      const usages = await c.query("SELECT count(*)::int n FROM usage_records WHERE user_id=$1 AND status='CONFIRMED' AND credits_reserved>0", [dId]);
      return { balance: Number(bal.rows[0].balance), neg: Number(neg.rows[0].n), confirmedCredits: Number(usages.rows[0].n) };
    });
    if (ok === 5 && denied === 15 && st.balance === 0 && st.neg === 0 && st.confirmedCredits === 5) record('PASS', '并发 20 请求:恰好 5 成功(10/2)/15 拒绝/余额 0/无负余额'); else record('FAIL', '并发矩阵不符 ok=' + ok + ' denied=' + denied + ' ' + JSON.stringify(st));
  }

  // ---- H. 幂等(§38-§40) ----
  const idemKey = 'idem-' + ts;
  // 再次通过 ADMIN 授信 10(保持 ledger 权威,§50)
  await http('/api/admin/commercial/grant', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId: dId, amount: 10, reason: 'verify-stage8c 幂等测试授信' }) }, jarAdmin);
  const i1 = await http('/api/readings/bazi/' + dReadingId + '/chat', { method: 'POST', headers: { 'Content-Type': 'application/json', 'idempotency-key': idemKey }, body: JSON.stringify({ message: '我该不该吃饭' }) }, jarD);
  const i2 = await http('/api/readings/bazi/' + dReadingId + '/chat', { method: 'POST', headers: { 'Content-Type': 'application/json', 'idempotency-key': idemKey }, body: JSON.stringify({ message: '我该不该吃饭' }) }, jarD);
  const idemUsage = await withClient(async (c) => { const r = await c.query('SELECT count(*)::int n FROM usage_records WHERE user_id=$1 AND idempotency_key=$2', [dId, idemKey]); return Number(r.rows[0].n); });
  const idemLedger = await withClient(async (c) => { const r = await c.query("SELECT count(*)::int n FROM credit_ledger WHERE user_id=$1 AND entry_type='USAGE' AND reference_id IN (SELECT id FROM usage_records WHERE user_id=$1 AND idempotency_key=$2)", [dId, idemKey]); return Number(r.rows[0].n); });
  if (i1.status === 200 && i2.status === 200 && i2.json?.usageReplay === true && idemUsage === 1 && idemLedger === 1) record('PASS', '幂等重放:同一 key 两次 → 1 条 usage + 1 笔扣费,第二次 replay'); else record('FAIL', '幂等失败 i1=' + i1.status + ' i2=' + i2.status + ' usage=' + idemUsage + ' ledger=' + idemLedger + ' ' + JSON.stringify(i2.json).slice(0, 120));

  // ---- I. 失败退款(§45):先成功消费额度,再在无-key 服务器触发 credits 路径失败 → 补偿退款 ----
  const cReg = await http('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: cEmail, password: 'c-pass-1234' }) }, jarC);
  if (cReg.status !== 200) await registerWithRetry(cEmail, 'c-pass-1234', jarC);
  await withClient(async (c) => {
    await c.query("INSERT INTO user_plans (user_id, plan_id, granted_by, reason) VALUES ($1,'TINY','verify-stage8c','测试计划') ON CONFLICT (user_id) DO UPDATE SET plan_id='TINY'", [cId]);
    // C 经 ADMIN 授信 10(ledger 权威,§50)
  });
  await http('/api/admin/commercial/grant', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId: cId, amount: 10, reason: 'verify-stage8c 失败退款测试授信' }) }, jarAdmin);
  const cCreate = await http('/api/readings/bazi', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ birthDate: '2004-03-02', birthTime: '13:30', timezone: 'Asia/Shanghai' }) }, jarC);
  const cReadingId = String(cCreate.json?.readingId ?? '');
  if (!cReadingId) { record('FAIL', 'C 创建 reading 失败'); } else {
    // 1) 成功解释(3199,真实模型):消耗 TINY 的 1 个免费解读额度
    const okInterp = await http('/api/readings/bazi/' + cReadingId + '/interpret', { method: 'POST', headers: { 'Content-Type': 'application/json', 'idempotency-key': 'c-ok-1' }, body: JSON.stringify({ mode: 'concise', question: '请简洁解读' }) }, jarC);
    let quotaConsumed = false;
    await withClient(async (c) => {
      const r = await c.query("SELECT status FROM usage_records WHERE user_id=$1 AND idempotency_key='c-ok-1'", [cId]);
      quotaConsumed = r.rows[0] && r.rows[0].status === 'CONFIRMED';
    });
    if (okInterp.status === 200 && quotaConsumed) record('PASS', 'C 成功解读确认(额度已消费)'); else record('FAIL', 'C 成功解读失败 status=' + okInterp.status);
    // 2) 无-key 服务器(3200)解释 → AI 失败 → credits 路径 → 补偿退款
    const balBefore = await withClient(async (c) => { const r = await c.query('SELECT balance FROM credit_accounts WHERE user_id=$1', [cId]); return Number(r.rows[0].balance); });
    const f2 = await http('/api/readings/bazi/' + cReadingId + '/interpret', { method: 'POST', headers: { 'Content-Type': 'application/json', 'idempotency-key': 'fail-q2' }, body: JSON.stringify({ mode: 'concise' }), failBase: true }, jarC);
    const st = await withClient(async (c) => {
      const u2 = await c.query("SELECT status, quota_used, credits_reserved FROM usage_records WHERE user_id=$1 AND idempotency_key='fail-q2'", [cId]);
      const bal = await c.query('SELECT balance FROM credit_accounts WHERE user_id=$1', [cId]);
      const refund = await c.query("SELECT count(*)::int n FROM credit_ledger WHERE user_id=$1 AND entry_type='REFUND'", [cId]);
      return { u2: u2.rows[0], balance: Number(bal.rows[0].balance), refunds: Number(refund.rows[0].n) };
    });
    if (f2.status === 500 && st.u2 && st.u2.status === 'RELEASED' && Number(st.u2.credits_reserved) === 5 && st.refunds >= 1 && st.balance === balBefore) record('PASS', 'AI 失败:usage RELEASED + REFUND 补偿条目 + 余额复原(' + st.balance + ')'); else record('FAIL', '失败退款不符 f2=' + f2.status + ' ' + JSON.stringify(st));
  }
  // ---- J. 零成本回归(§37/§84-§86) ----
  await withClient(async (c) => {
    const before = await c.query("SELECT count(*)::int n FROM usage_records WHERE user_id=$1", [bId]);
    // history 读取 ×20
    for (let i = 0; i < 20; i++) await http('/api/readings/bazi/' + bReadingId, {}, jarB);
    // favorite toggle
    await http('/api/readings/' + bReadingId + '/favorite', { method: 'POST' }, jarB);
    await http('/api/readings/' + bReadingId + '/favorite', { method: 'POST' }, jarB);
    // share + 公开页读取
    const sh = await http('/api/readings/' + bReadingId + '/share', { method: 'POST' }, jarB);
    if (sh.json?.token) await http('/share/' + sh.json.token, {}, {});
    const after = await c.query("SELECT count(*)::int n FROM usage_records WHERE user_id=$1", [bId]);
    if (Number(before.rows[0].n) === Number(after.rows[0].n)) record('PASS', '零成本:history ×20 + favorite ×2 + share 公开页 → 0 新 usage'); else record('FAIL', '零成本回归失败:' + before.rows[0].n + '→' + after.rows[0].n);
  });

  // ---- K. IDOR(§110) ----
  const aLedger = await http('/api/account/usage/ledger', {}, jarA);
  const aText = JSON.stringify(aLedger.json ?? {});
  if (aLedger.status === 200 && !aText.includes(bId)) record('PASS', '用户 A 账本不含 B 数据(IDOR 防护)'); else record('FAIL', 'IDOR 风险:' + aLedger.status);
  const aAdmin = await http('/api/admin/commercial/user?id=' + bId, {}, jarA);
  if (aAdmin.status === 403) record('PASS', '普通用户访问 admin 商业接口 → 403'); else record('FAIL', 'admin 接口未保护:' + aAdmin.status);
  const adminLookup = await http('/api/admin/commercial/user?id=' + bId, {}, jarAdmin);
  if (adminLookup.status === 200 && adminLookup.json?.planId === 'TINY') record('PASS', 'Admin 用户经济查询(plan/balance/ledger)'); else record('FAIL', 'admin 查询失败:' + adminLookup.status);
  const overview = await http('/api/admin/commercial/overview', {}, jarAdmin);
  if (overview.status === 200 && typeof overview.json?.today?.aiCalls === 'number') record('PASS', 'Admin 商业总览(today 指标)'); else record('FAIL', '总览失败:' + overview.status);

  // ---- L. 用户 usage API(§57) ----
  const usageA = await http('/api/account/usage', {}, jarB);
  if (usageA.status === 200 && usageA.json?.plan?.id === 'TINY' && typeof usageA.json?.creditBalance === 'number') record('PASS', '用户 usage API(plan/余额/quota 用量)'); else record('FAIL', 'usage API 失败:' + usageA.status + ' ' + JSON.stringify(usageA.json).slice(0, 120));

  // ---- M. 匿名限免(§54) ----
  const anonJar = {};
  const anonCreate = await http('/api/readings/meihua', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ modeId: 'number', numberA: 7, numberB: 9 }) }, anonJar);
  const anonReading = String(anonCreate.json?.readingId ?? '');
  const anonInterpret = anonReading ? await http('/api/readings/meihua/' + anonReading + '/interpret', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: 'concise' }) }, anonJar) : null;
  const anonUsage = await withClient(async (c) => {
    const r = await c.query("SELECT count(*)::int n FROM usage_records WHERE user_id LIKE 'anon:%' AND status='CONFIRMED'");
    return Number(r.rows[0].n);
  });
  if (anonInterpret && anonInterpret.status === 200 && anonUsage >= 1) record('PASS', '匿名用户:限免额度承担(usage 归属 anon:*;无钱包)'); else record('FAIL', '匿名计量失败:' + (anonInterpret?.status ?? 'n/a') + ' anonUsage=' + anonUsage);

  // ---- N. 对账(§49) ----
  const { spawnSync } = await import('node:child_process');
  const rec = spawnSync(process.execPath, ['scripts/reconcile-usage.mjs'], { stdio: 'inherit', cwd: process.cwd() });
  if (rec.status === 0) record('PASS', 'reconcile dry-run:余额=ledger、无负余额、无重复幂等、无孤儿'); else record('FAIL', 'reconcile 检出问题:' + rec.status);

  say('SUMMARY', JSON.stringify(results));
  if (results.FAIL > 0) { say('VERDICT', 'FAIL(' + results.FAIL + ' 项)'); process.exit(1); }
  say('VERDICT', 'PASS(' + results.PASS + ') / BLOCKED(' + results.BLOCKED_BY_ENVIRONMENT + ') / SKIP(' + results.SKIP_NOT_APPLICABLE + ')');
}

main().catch(function (e) { say('FAIL', e.message); process.exit(1); });
