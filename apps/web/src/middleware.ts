/**
 * Stage 7-I,§23:Request Correlation + 匿名 cookie 保障
 * - 每请求注入 x-request-id(响应头 + request header 透传);
 * - 不在此做 Authorization(各 route 服务端校验,§25)。
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function middleware(req: NextRequest) {
  const incoming = req.headers.get('x-request-id');
  const requestId = incoming && incoming.length <= 64 ? incoming : 'req-' + crypto.randomUUID();
  // Stage 8-A.8,§34:nonce CSP(script-src nonce;style 保留 unsafe-inline —— UI 组件内联样式限制,文档化)
  const nonce = crypto.randomUUID().replace(/-/g, '');
  const csp = [
    "default-src 'self'",
    "img-src 'self' data:",
    "style-src 'self' 'unsafe-inline'",
    "script-src 'self' 'nonce-" + nonce + "'",
    "connect-src 'self'",
    "font-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "frame-ancestors 'none'",
  ].join('; ');
  const res = NextResponse.next();
  res.headers.set('x-request-id', requestId);
  res.headers.set('Content-Security-Policy', csp);
  // Next 15:通过 x-nonce 请求头让 RSC 脚本注入 nonce
  const requestHeaders = new Headers(req.headers);
  requestHeaders.set('x-nonce', nonce);
  const res2 = NextResponse.next({ request: { headers: requestHeaders } });
  res2.headers.set('x-request-id', requestId);
  res2.headers.set('Content-Security-Policy', csp);
  return res2;
}

export const config = {
  // Stage 8-A.8:所有页面 + API 都注入 nonce CSP 与 x-request-id;
  // 排除静态资源(_next/ 与图片/字体/清单等,避免无谓开销)
  matcher: ['/((?!_next/static|_next/image|favicon\.ico|.*\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2?|txt|xml|webmanifest)$).*)'],
};
