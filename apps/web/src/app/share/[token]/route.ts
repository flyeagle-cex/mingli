/**
 * GET /share/[token](Stage 8-A.9,§38)—— 公开分享页(route handler:真实 HTTP 状态)
 * - 无效/已撤销 → 404(§73.13);
 * - 有效 → 200 + 服务端渲染分享视图(不暴露 userId/email/prompt/出生隐私,§16)。
 * 注:route.ts 不能含 JSX;HTML 用模板字符串生成(内容全部 esc 转义)。
 */
import { shareStore, readingMetaStore } from '@/server/stores';
import { allMethodRepos } from '@/server/reading-repos';
import { getReading } from '@fate-platform/interpretation-core';

export const runtime = 'nodejs';

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

const BASE_STYLE = 'max-width:720px;margin:0 auto;padding:40px 24px;font-family:ui-serif,Georgia,serif;color:#1f2937;line-height:1.7';
const PANEL = 'margin-top:20px;border:1px solid #e5e7eb;border-radius:12px;padding:20px;background:#faf7f2';
const MUTED = 'color:#6b7280;font-size:14px';

function notFoundHtml(): Response {
  const html = '<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"/><title>页面不存在</title><meta name="robots" content="noindex"/></head>' +
    '<body style="' + BASE_STYLE + '"><h1 style="font-size:28px">你寻找的页面不存在,或已被移走。</h1>' +
    '<p>分享链接可能已撤销或失效。</p><p><a href="/" style="color:#9a3412">返回首页继续探索</a></p></body></html>';
  return new Response(html, { status: 404, headers: { 'Content-Type': 'text/html; charset=utf-8', 'X-Robots-Tag': 'noindex' } });
}

export async function GET(_req: Request, ctx: { params: Promise<{ token: string }> }): Promise<Response> {
  const { token } = await ctx.params;
  const share = await shareStore.get(token);
  if (!share || share.revokedAt) return notFoundHtml();
  const meta = await readingMetaStore.get(share.readingId);
  if (!meta) return notFoundHtml();
  let reading = null;
  for (const repo of allMethodRepos()) {
    reading = await getReading(repo, share.readingId);
    if (reading) break;
  }
  if (!reading) return notFoundHtml();

  const interpretation = reading.interpretation as { summary?: { content?: string }; topicSections?: Array<{ title?: string; content?: string }> } | undefined;
  const topicSections = interpretation?.topicSections ?? [];
  const warnings = reading.warnings ?? [];

  let body = '';
  body += '<p style="font-size:12px;letter-spacing:0.1em;text-transform:uppercase;color:#6b7280">分享的解读 · ' + esc(meta.method) + '</p>';
  body += '<h1 style="font-size:30px;margin-top:12px">' + esc(meta.summary) + '</h1>';
  body += '<p style="' + MUTED + '">生成于 ' + new Date(meta.createdAt).toLocaleString('zh-CN') + ' · 历史快照(不会重新计算)</p>';
  if (warnings.length > 0) {
    body += '<div style="' + PANEL + '">' + warnings.map((w) => '<p style="' + MUTED + '">⚠ ' + esc(w) + '</p>').join('') + '</div>';
  }
  if (interpretation?.summary?.content) {
    body += '<section style="' + PANEL + '"><h3 style="font-size:18px;margin:0 0 12px">核心解读</h3><p style="margin:0">' + esc(interpretation.summary.content) + '</p></section>';
  }
  if (topicSections.length > 0) {
    body += '<section style="' + PANEL + '"><h3 style="font-size:18px;margin:0 0 12px">专题解读</h3>';
    for (const s of topicSections) {
      if (!s.content) continue;
      body += '<div style="border:1px solid #e5e7eb;border-radius:8px;padding:10px 12px;margin-top:10px;font-size:14px;color:#4b5563"><strong style="color:#1f2937">' + esc(s.title ?? '') + '</strong> ' + esc(s.content) + '</div>';
    }
    body += '</section>';
  }
  body += '<section style="' + PANEL + '"><h3 style="font-size:18px;margin:0 0 12px">使用声明</h3><p style="' + MUTED + ';margin:0">本站内容仅用于文化探索与娱乐参考,不代替医学、法律、财务等专业意见。解读由确定性引擎生成盘面、AI 仅作文化解释。</p></section>';

  const html = '<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/>' +
    '<title>分享的解读 · ' + esc(meta.method) + '</title><meta name="robots" content="index"/></head>' +
    '<body style="' + BASE_STYLE + ';background:#fffdf9">' + body + '</body></html>';
  return new Response(html, { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}
