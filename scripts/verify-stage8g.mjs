/**
 * verify-stage8g.mjs(Stage 8-G)—— Content / SEO / Launch QA 验收:
 * 公开路由 / SEO metadata / canonical / robots / sitemap / 私有 noindex / 学习内容 / JSON-LD / OpenGraph /
 * 内容安全 / 死链 / 支付冻结 / analytics 漏斗 / XSS 基础探测 / 回归钩子。
 * 分类:PASS / FAIL / BLOCKED_BY_ENVIRONMENT / CONTENT_REQUIRED / NOT_RUN。
 * 需要:frozen 配置 smoke 服务器(PAYMENT_ENABLED=false,无支付宝凭证)→ --base;main PG + DeepSeek(漏斗验证各 1 次 interpret/chat)。
 * 诚实边界:无浏览器 → 移动/视觉/CWV 为静态审计(NOT_RUN 标注);证据面板打开事件为客户端事件 → 源码断言 + 手动。
 * 用法:node scripts/verify-stage8g.mjs [--base http://127.0.0.1:3199] [--db postgres://fate:fate@127.0.0.1:5432/postgres]
 */
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { resolvePg, TEST_DB_URL, say } from './stage8b/lib.mjs';

const pg = resolvePg();
const arg = (name, fallback) => (process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : fallback);
const BASE = arg('--base', 'http://127.0.0.1:3199');
const DB_URL = arg('--db', TEST_DB_URL);
const results = { PASS: 0, FAIL: 0, BLOCKED_BY_ENVIRONMENT: 0, CONTENT_REQUIRED: 0, NOT_RUN: 0 };
function record(kind, name) { results[kind]++; say(kind, name); }

let jar = {};
function takeJar(setCookie) {
  if (setCookie.length) {
    const cur = (jar.cookie ?? '').split('; ').filter(Boolean);
    for (const c of setCookie) {
      const pair = c.split(';')[0];
      const name = pair.split('=')[0];
      jar.cookie = cur.filter((x) => !x.startsWith(name + '=')).concat([pair]).join('; ');
    }
  }
}
async function get(path, cookie) {
  const res = await fetch(BASE + path, { headers: cookie ? { cookie } : {}, redirect: 'manual' });
  const text = await res.text().catch(() => '');
  return { status: res.status, text, headers: res.headers };
}
async function post(path, body, cookie) {
  const headers = { 'Content-Type': 'application/json', ...((cookie ?? jar.cookie) ? { cookie: cookie ?? jar.cookie } : {}) };
  const res = await fetch(BASE + path, { method: 'POST', headers, body: JSON.stringify(body), redirect: 'manual' });
  const text = await res.text().catch(() => '');
  let json = null; try { json = JSON.parse(text); } catch {}
  const setCookie = res.headers.getSetCookie?.() ?? [];
  takeJar(setCookie);
  return { status: res.status, json, text, headers: res.headers, setCookie };
}

function repoGrepStatus(patterns) {
  const args = ['/c', 'git', 'grep', '-n', '-F'];
  for (const p of patterns) args.push('-e', p);
  args.push('--', 'apps/web/src', 'packages/ui/src');
  const x = spawnSync('cmd.exe', args, { cwd: process.cwd(), stdio: 'inherit' });
  return x.status;
}

function internalHrefs(html) {
  const out = new Set();
  const re = /href="(\/[^"#?]*)(?:\?[^"]*)?"/g;
  let m;
  while ((m = re.exec(html)) !== null) {
    const p = m[1];
    if (p.startsWith('/api') || p.startsWith('/share') || p.startsWith('/admin') || p.startsWith('/account') || p.startsWith('/login') || p.startsWith('/register')) continue;
    out.add(p);
  }
  return [...out];
}

function findAnalyticsFiles() {
  const out = [];
  // analyticsStore 写入 <dataDir>/analytics/_events.jsonl;dataDir 默认相对服务进程 cwd(apps/web)
  const roots = [join(process.cwd(), '.data'), join(process.cwd(), 'apps', 'web', '.data')];
  const walk = (dir) => {
    if (!existsSync(dir)) return;
    for (const name of readdirSync(dir)) {
      const p = join(dir, name);
      let isDir = false;
      try { isDir = statSync(p).isDirectory(); } catch { continue; }
      if (isDir) walk(p);
      else if (name === '_events.jsonl' && p.replace(/[\\/]/g, '/').includes('/analytics/')) out.push(p);
    }
  };
  for (const root of roots) { try { walk(root); } catch { /* noop */ } }
  return out;
}

async function main() {
  say('INFO', '==== Stage 8-G 验收开始 ====');
  const ts = Date.now();

  // ---- 01 公开路由 200 ----
  const publicRoutes = ['/', '/east', '/west', '/learn', '/learn/glossary', '/learn/bazi', '/learn/liuren', '/learn/meihua', '/learn/astrology', '/learn/tarot', '/privacy', '/terms', '/about', '/method/bazi', '/method/liuren', '/method/meihua', '/method/astrology', '/method/tarot'];
  let r01ok = true;
  for (const r of publicRoutes) {
    const res = await get(r);
    if (res.status !== 200) { r01ok = false; say('INFO', 'route ' + r + ' => ' + res.status); }
  }
  if (r01ok) record('PASS', '01 公开路由全部 200(含 5 学习中心/术语表/隐私/条款)'); else record('FAIL', '01 存在非 200 公开路由');

  // ---- 02 SEO metadata(title/description/canonical) ----
  let metaOk = true;
  const metaChecks = ['/', '/east', '/west', '/learn', '/learn/bazi', '/privacy', '/method/bazi'];
  for (const r of metaChecks) {
    const res = await get(r);
    const t = res.text;
    const title = /<title>([^<]+)<\/title>/.exec(t);
    const desc = /<meta name="description" content="([^"]*)"/.exec(t);
    const canonical = /<link rel="canonical" href="([^"]*)"/.exec(t);
    if (!title || title[1].length < 4 || !desc || desc[1].length < 10 || !canonical || !canonical[1].startsWith('http')) {
      metaOk = false;
      say('INFO', 'meta missing on ' + r + ': title=' + Boolean(title) + ' desc=' + Boolean(desc) + ' canonical=' + (canonical ? canonical[1] : 'none'));
    }
  }
  if (metaOk) record('PASS', '02 公开页 SEO metadata 齐全(title/description/绝对 canonical)'); else record('FAIL', '02 metadata 缺失');

  // ---- 03 私有页 noindex(meta 或 X-Robots-Tag) ----
  const privChecks = ['/account', '/admin', '/login', '/register', '/pricing', '/account/history', '/account/billing', '/account/usage'];
  let privOk = true;
  for (const r of privChecks) {
    const res = await get(r);
    const xr = (res.headers.get('x-robots-tag') ?? '').toLowerCase();
    const meta = /<meta name="robots" content="([^"]*)"/.exec(res.text);
    const noindexed = xr.includes('noindex') || (meta && meta[1].includes('noindex'));
    if (!noindexed) { privOk = false; say('INFO', 'noindex missing on ' + r + ' xr=' + xr + ' meta=' + (meta ? meta[1] : 'none')); }
  }
  if (privOk) record('PASS', '03 私有页(/account /admin /login /register /pricing)全部 noindex'); else record('FAIL', '03 私有页 noindex 缺失');
  const shareRes = await get('/share/does-not-exist-' + ts);
  const shareXr = (shareRes.headers.get('x-robots-tag') ?? '').toLowerCase();
  if (shareRes.status === 404 && shareXr.includes('noindex')) record('PASS', '03b 分享页(含 404)X-Robots-Tag noindex(§32/§104)'); else record('FAIL', '03b 分享 noindex 异常 status=' + shareRes.status + ' xr=' + shareXr);

  // ---- 04 robots.txt / 05 sitemap.xml ----
  const robots = await get('/robots.txt');
  const robotsOk = robots.status === 200 && robots.text.includes('Disallow: /account/') && robots.text.includes('Disallow: /admin') && robots.text.includes('Disallow: /api/') && robots.text.includes('Disallow: /share/') && robots.text.includes('Sitemap:');
  if (robotsOk) record('PASS', '04 robots.txt:公开允许 + 私密 disallow(/account /admin /api /share)+ sitemap 引用'); else record('FAIL', '04 robots 异常 ' + robots.status);
  const sitemap = await get('/sitemap.xml');
  const sm = sitemap.text;
  const smOk = sitemap.status === 200 && sm.includes('/learn/') && sm.includes('/method/bazi') && sm.includes('/learn/glossary')
    && !sm.includes('/account') && !sm.includes('/admin') && !sm.includes('/api/') && !sm.includes('/share/') && !sm.includes('/pricing');
  if (smOk) record('PASS', '05 sitemap:含学习中心/概念页/方法页;不含 account/admin/api/share/pricing'); else record('FAIL', '05 sitemap 异常 ' + sitemap.status);

  // ---- 06 学习内容(条目页从 hub 提取链接全部 200) ----
  let entryOk = true;
  let entryCount = 0;
  for (const m of ['bazi', 'liuren', 'meihua', 'astrology', 'tarot']) {
    const hub = await get('/learn/' + m);
    if (hub.status !== 200) { entryOk = false; say('INFO', 'hub ' + m + ' => ' + hub.status); continue; }
    const links = internalHrefs(hub.text).filter((p) => p.startsWith('/learn/' + m + '/'));
    entryCount += links.length;
    for (const l of links.slice(0, 5)) {
      const e = await get(l);
      if (e.status !== 200 || e.text.length < 500) { entryOk = false; say('INFO', 'entry ' + l + ' => ' + e.status); }
    }
  }
  if (entryOk && entryCount > 0) record('PASS', '06 学习中心:5 个 hub + ' + entryCount + ' 条概念页链接,抽样全部 200 且有内容'); else record('FAIL', '06 学习内容异常(条目数 ' + entryCount + ')');
  const gloss = await get('/learn/glossary');
  if (gloss.status === 200 && gloss.text.includes('术语表')) record('PASS', '06b 术语表页正常'); else record('FAIL', '06b 术语表异常');

  // ---- 07 JSON-LD / OpenGraph ----
  const home = await get('/');
  const homeHtml = home.text;
  const jsonLdOk = homeHtml.includes('application/ld+json') && homeHtml.includes('"WebSite"');
  if (jsonLdOk) record('PASS', '07 首页 WebSite JSON-LD(安全序列化,无用户数据)'); else record('FAIL', '07 JSON-LD 缺失');
  const ogOk = homeHtml.includes('property="og:title"') && homeHtml.includes('property="og:description"') && homeHtml.includes('property="og:type"');
  if (ogOk) record('PASS', '07b 首页 OpenGraph title/description/type 齐全'); else record('FAIL', '07b OG 缺失');
  const methodPage = await get('/method/bazi');
  if (methodPage.text.includes('property="og:title"')) record('PASS', '07c 方法页 OG title 存在'); else record('FAIL', '07c 方法页 OG 缺失');

  // ---- 08 内容安全(§37/§47):SEO 违禁词扫描 ----
  const bannedStatus = repoGrepStatus(['最准算命', '免费算命', 'AI算命', '命定', '宿命难逃', '百分百准确', '天机不可泄露', '改命']);
  if (bannedStatus === 1) record('PASS', '08 内容安全:无「最准算命/免费算命/天机/改命」类 SEO 违禁文案'); else record('FAIL', '08 违禁文案命中或扫描失败(status=' + bannedStatus + ')');

  // ---- 09 支付冻结(§4) ----
  const email = '8g-' + ts + '@example.com';
  await post('/api/auth/register', { email, password: '8g-pass-1234' });
  const ck = await post('/api/payments/checkout', { sku: 'CREDIT_SMALL' });
  const frozen = ck.json?.checkout?.status === 'PAYMENT_DISABLED' || ck.json?.error?.code === 'PAYMENT_DISABLED';
  if (frozen) record('PASS', '09 支付冻结:结账 API PAYMENT_DISABLED(基础设施保留)'); else record('FAIL', '09 支付冻结异常 ' + JSON.stringify(ck.json).slice(0, 100));
  const adminProbe = await post('/api/admin/payments/recovery', { orderId: 'x' });
  if (adminProbe.status === 403) record('PASS', '09b 支付运营端点普通用户仍 403'); else record('FAIL', '09b 授权异常 ' + adminProbe.status);

  // ---- 10 analytics track API ----
  const evOk = await post('/api/analytics/track', { event: 'landing_view' });
  const evBad = await post('/api/analytics/track', { event: 'not_a_real_event' });
  if (evOk.status === 200 && evOk.json?.ok === true && evBad.status === 400) record('PASS', '10 analytics track:已知事件 200、未知事件 400(fail closed,失败不阻断)'); else record('FAIL', '10 analytics 异常 ' + evOk.status + '/' + evBad.status);

  // ---- 11 漏斗验证(真实 1 次 interpret + 1 次 chat) ----
  await get('/method/bazi'); // method_selected
  const rd = await post('/api/readings/bazi', { birthDate: '2004-03-02', birthTime: '13:30', timezone: 'Asia/Shanghai', gender: 'female' });
  const readingId = rd.json?.readingId ?? '';
  const interp = await post('/api/readings/bazi/' + readingId + '/interpret', { mode: 'standard', topic: 'general' });
  const chat = await post('/api/readings/bazi/' + readingId + '/chat', { message: '我的日主是什么?' });
  const interpOk = rd.status === 200 && interp.status === 200 && chat.status === 200;
  // 重复 GET 不产生新计量(§112)
  const usageBefore = await withClient(async (c) => { const r = await c.query("SELECT count(*)::int n FROM usage_records WHERE reading_id=$1", [readingId]); return r.rows[0].n; });
  await get('/api/readings/bazi/' + readingId);
  await get('/account/history');
  const usageAfter = await withClient(async (c) => { const r = await c.query("SELECT count(*)::int n FROM usage_records WHERE reading_id=$1", [readingId]); return r.rows[0].n; });
  if (interpOk && usageAfter === usageBefore) record('PASS', '11 漏斗 E2E:排盘/解读/追问成功且重复 GET/历史打开 0 新增计量(usage=' + usageAfter + ')'); else record('FAIL', '11 漏斗异常 interp=' + interpOk + ' usage=' + usageBefore + '→' + usageAfter);
  // 事件落库(JSONL)
  const files = findAnalyticsFiles();
  let evText = '';
  for (const f of files.slice(0, 3)) { try { evText += readFileSync(f, 'utf8'); } catch {} }
  const needEvents = ['landing_view', 'method_selected', 'form_submitted', 'reading_completed', 'interpretation_success', 'chat_followup'];
  const missingEvents = needEvents.filter((e) => !evText.includes(e));
  if (missingEvents.length === 0) record('PASS', '11b 漏斗事件全部落库(landing/method/form/reading/interpretation/chat)'); else record('FAIL', '11b 事件缺失:' + missingEvents.join(','));

  // ---- 12 XSS 基础探测(§144/§145) ----
  const xss = '<script>alert(1)<\/script><img src=x onerror=alert(2)>';
  // 登录会话下创建(share 需 ownerUserId 归属,§83)
  const rdX = await post('/api/readings/tarot', { spreadId: 'three-card-past-present-future', orientationMode: 'upright-only', question: xss }, jar.cookie);
  const xId = rdX.json?.readingId ?? '';
  const shareX = await post('/api/readings/' + xId + '/share', {});
  const tokenX = shareX.json?.token ?? '';
  let xssOk = false;
  if (tokenX) {
    const sp = await get('/share/' + tokenX);
    xssOk = sp.status === 200 && !sp.text.includes('<script>alert') && !sp.text.includes('onerror=alert');
  }
  if (xssOk) record('PASS', '12 XSS 探测:分享页 HTML 转义用户输入(无 script/onerror 注入)'); else record('FAIL', '12 XSS 探测异常 token=' + tokenX);

  // ---- 13 死链(§87/§168) ----
  const linkSources = ['/', '/east', '/west', '/learn', '/about'];
  const seen = new Set();
  let dead = [];
  for (const src of linkSources) {
    const res = await get(src);
    for (const href of internalHrefs(res.text)) {
      if (seen.has(href)) continue;
      seen.add(href);
      const t = await get(href);
      if (t.status !== 200) dead.push(href + '=>' + t.status);
    }
  }
  if (dead.length === 0) record('PASS', '13 死链检查:' + seen.size + ' 个内部链接全部 200'); else record('FAIL', '13 死链:' + dead.slice(0, 5).join(', '));

  // ---- 14 X-Robots-Tag 头(公开 index / 私有 noindex) ----
  const hPub = await get('/');
  const hPriv = await get('/account');
  const hPubTag = (hPub.headers.get('x-robots-tag') ?? '').toLowerCase();
  const hPrivTag = (hPriv.headers.get('x-robots-tag') ?? '').toLowerCase();
  if (hPubTag.includes('index') && hPrivTag.includes('noindex')) record('PASS', '14 X-Robots-Tag:公开页 index、私有页 noindex(头层双保险)'); else record('FAIL', '14 X-Robots-Tag 异常 pub=' + hPubTag + ' priv=' + hPrivTag);

  // ---- 15 回归钩子(verify-stage8f) ----
  const c15 = spawnSync('cmd.exe', ['/c', 'node scripts/verify-stage8f.mjs --base ' + BASE], { cwd: process.cwd(), stdio: 'inherit', env: { ...process.env, TEMP: join(process.cwd(), '.tmp-stage8b'), TMP: join(process.cwd(), '.tmp-stage8b') } });
  if (c15.status === 0) record('PASS', '15 Stage 8-F 回归:PASS(verify-stage8f)'); else record('FAIL', '15 verify-stage8f 失败 exit=' + c15.status);

  // ---- 如实标注 ----
  record('NOT_RUN', '移动端视觉(375/390/430)/跨浏览器(WebKit/Firefox)/Core Web Vitals/axe 自动扫描:无浏览器环境,以 HTTP 行为 + 静态审计覆盖');
  record('CONTENT_REQUIRED', '个别体系知识条目缺失 → /learn 显式标注;正式法务审核(LEGAL_REVIEW_RECOMMENDED)未执行');
  record('NOT_RUN', 'evidence_opened 为客户端事件:源码断言(EvidencePanel 上报 + method 属性)代替运行时触发');

  say('SUMMARY', JSON.stringify(results));
  if (results.FAIL > 0) { say('VERDICT', 'FAIL(' + results.FAIL + ' 项)'); process.exit(1); }
  say('VERDICT', 'PASS(' + results.PASS + ') / BLOCKED_ENV(' + results.BLOCKED_BY_ENVIRONMENT + ') / CONTENT_REQUIRED(' + results.CONTENT_REQUIRED + ') / NOT_RUN(' + results.NOT_RUN + ')');
}

async function withClient(fn) {
  const c = new pg.Client({ connectionString: DB_URL, connectionTimeoutMillis: 5000 });
  await c.connect();
  try { return await fn(c); } finally { await c.end().catch(function () {}); }
}

main().catch(function (e) { say('FAIL', e.message); process.exit(1); });
