# Stage 8-G 移动端 QA(STAGE8G_MOBILE_QA)

> 诚实边界:无浏览器 → 视觉/像素级 NOT_RUN;以 HTTP 行为 + 静态审计覆盖。

## 1. 路由 × 移动 UA HTTP 200

- verify-stage8g 01:18 个公开路由 HTTP 200(首页/东/西/学习 hub/术语表/5 方法学习中心/隐私/条款/关于/5 方法页)。
- verify-stage8f 回归(移动 UA)覆盖 Home/East/West/5 方法页/Result/Chat/Account/Share/Errors 全 200。

## 2. 静态无固定宽度扫描

- 全站无固定宽度类(fixed width)命中(8-F 静态审计);布局用 Container(max-w)/grid 响应式断点(sm/md/lg)。
- share 页 route.ts 无 JSX,内联 style 用 max-width:720px + 24px padding(移动安全)。

## 3. 已知移动风险

- liuren:天地盘/三传表格密度高,小屏(375)可读性风险(未做像素级验证)。
- astrology:星盘轮图 SVG 依赖 max-w-md 约束,小屏缩放风险(未做视觉验证)。

## 4. 视觉 viewport QA

- 375/390/430 像素级视觉:NOT_RUN(无浏览器,如实标注)。
- 跨浏览器(WebKit/Firefox):NOT_RUN(环境无浏览器)。
