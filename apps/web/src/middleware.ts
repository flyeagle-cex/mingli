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
  const res = NextResponse.next();
  res.headers.set('x-request-id', requestId);
  return res;
}

export const config = {
  matcher: ['/api/:path*'],
};
