# 中国大陆访问提速执行计划

> 最终状态（2026-08-07）：缓存配置、WASM 懒加载、Vercel 部署、Cloudflare Pages Direct/Git 双入口、部署脚本和在线验收均已完成。用户决定以个人开发者免费在线部署验证为范围，放弃额外运营商/时段测试、自定义域名和大陆 CDN；后文仅作为历史调研参考。

## 0.1 完成状态与关闭范围

已完成：

- [x] `vercel.json` 与 `public/_headers` 分层缓存策略。
- [x] Worker/WASM 首次添加文件后懒加载，并修复初始化竞态与错误重试。
- [x] Vercel Git 自动部署和 Cloudflare Pages Direct/Git 两种部署模式。
- [x] Direct Upload 一键脚本、HTTP/WASM 完整性检查与真实 JXR 转换验收。
- [x] 四川电信网络下的 Vercel/Pages 对照测量与结论边界记录。
- [x] Git-integrated 入口经 VPN/安全 DNS 路径完成 HTTP、缓存头、WASM 完整性和真实转换验收。

按用户决定关闭，不执行：

- [x] 联通或移动网络以及晚高峰补测：超出免费部署验证目标。
- [x] 自定义域名：避免域名购买等额外成本。
- [x] 正式国内 CDN/对象存储与 ICP 备案：现有 Cloudflare Pages 大陆实测已满足目标。

`converter.js`/`converter.wasm` 内容哈希版本化仍可作为未来工程优化，但不是部署阻塞项；完成前继续使用一天 `must-revalidate`。Cloudflare Pages 没有大陆 PoP 或 SLA，本文不会将其称为“大陆 CDN”。

## 0. 原始执行指令（历史参考，不再执行）

你正在维护一个 Vite + React + TypeScript 的纯前端应用。请在以下目录工作：

```text
E:\vscodehome\web-app-deploy-test\jxr2hdrjpg-web-app
```

目标是降低中国大陆用户访问该应用时的首屏和静态资源加载耗时，同时保留 Vercel 部署供海外用户使用。应用没有后端上传服务，JXR 文件完全在浏览器的 Web Worker + WebAssembly 中处理。

执行要求：

1. 先读取本计划和现有 `docs/deployment-plan.md`，再查看 `git status --short`。
2. 保留用户已有修改，不使用 `git reset --hard` 或 `git checkout --`。
3. 先做基线测量，再根据结果修改。不要把 DNS、CDN、WASM 懒加载等不同问题混为一个未经验证的改动。
4. 代码修改必须保持现有 TypeScript/Vite 结构，完成后至少运行 `npm run build` 和一个浏览器端转换验收。
5. 没有云厂商账号、域名或 ICP 备案信息时，不要假设可以完成生产 DNS 切换；先完成本地和构建侧工作，并明确需要用户提供的前置条件。
6. 不要提交 Git commit，除非用户另行要求。

最终目标不是把 Vercel 配置成中国大陆节点，而是让中国大陆用户通过一个国内可达的静态 CDN/对象存储入口访问同一份 `dist` 构建产物。Vercel 继续作为海外入口和预览环境。

## 1. 当前项目事实

| 项目 | 当前状态 |
| --- | --- |
| 前端 | Vite 6 + React 18 + TypeScript + Zustand |
| 构建命令 | `npm run build`，实际执行 `tsc && vite build` |
| 本地开发/预览 | `npm run dev` / `npm run preview` |
| WASM 文件 | `public/converter.js`、`public/converter.wasm` |
| 运行时加载 | `src/worker/wasm-bridge.ts` 使用 `fetch('/converter.js')`，Emscripten 再通过根路径定位 `converter.wasm` |
| Worker 初始化 | `src/hooks/useConversion.ts` 在首次加入文件后创建 Worker 并发送 `{ type: 'init' }`；空页面不下载 WASM |
| 产物路径 | `dist/index.html`、`dist/assets/`、`dist/converter.js`、`dist/converter.wasm` |
| 后端/API | 没有。用户文件不应离开浏览器 |
| Vercel | 已有 READY 的预构建发布流程；此前当前机器访问 Vercel 域名出现 IPv4/IPv6 超时，不能据此判断生产构建失败 |
| 当前部署配置 | Vercel Git 自动部署；Cloudflare Pages Git 自动部署；Direct Upload 使用 `scripts/deploy-pages.ps1`；正式国内 CDN 尚未接入 |

WASM 懒加载已完成：页面挂载时不创建 Worker，首次加入文件后才请求 `converter.js` 和 `converter.wasm`。`isReady` 仍用于保护转换流程，卸载时仍终止 Worker。

## 2. 最终架构和默认决策

### 2.1 默认架构

```text
海外用户       -> Vercel
中国大陆用户   -> 国内 CDN -> 国内对象存储/静态站点源站
```

两边发布同一次 `npm run build` 生成的内容。初期使用两个入口域名，便于验证和回滚：

```text
app.example.com       -> Vercel
cn.example.com        -> 国内 CDN
```

这里的域名只是占位符，执行时替换成用户实际拥有的域名。不要把当前随机生成的 Vercel 预览域名当作长期生产域名。

### 2.2 推荐的国内部署方式

优先选择用户已有账号和备案条件对应的产品：

- 腾讯云 COS + CDN 或 EdgeOne 静态托管
- 阿里云 OSS + CDN 或对应静态站点产品
- 华为云 OBS + CDN

如果没有中国大陆 ICP 备案或云厂商无法接入大陆节点：

- 先使用香港、新加坡或东京的对象存储/CDN做验证；
- 不要把境外节点宣称为大陆 CDN；
- 生产阶段再根据域名备案和厂商要求决定是否迁移到大陆节点。

云厂商当前的备案、域名实名、源站和静态托管要求可能变化，执行时以所选厂商控制台的最新要求为准。

### 2.3 不采用的默认方案

- 仅修改 Vercel Region：不能保证中国大陆访问链路变快。
- 仅更换 Vercel 自定义域名：通常不能消除跨境链路。
- 直接把标准 Cloudflare CDN 当作大陆加速：大陆节点覆盖和稳定性不一定满足目标；Cloudflare China Network 另有企业级条件。
- 一开始把 `converter.js` 和 `converter.wasm` 放到独立跨域资源域名：会引入 CORS、路径和 Emscripten `locateFile` 变量，当前没有必要。

## 3. 执行顺序总览

按以下顺序推进，每一阶段都有停止条件：

1. 基线测量：确认慢的是 Vercel 入口、JS/WASM 下载，还是浏览器本地转换。
2. 构建和缓存边界：确认 `dist` 完整，并为 HTML、带 hash 资源和固定名称的 WASM 资源设置不同缓存策略。
3. 国内静态入口：选择厂商、创建源站/CDN、接入 `cn.` 子域名。
4. 双发布：同一份 `dist` 分别发布到 Vercel 和国内 CDN。
5. 网络与浏览器验收：检查响应头、缓存、WASM、Worker、真实 JXR 转换。
6. 根据基线决定可选优化：WASM 懒加载、运行时文件版本化、自动化部署脚本。
7. 更新 README 和部署记录，保留回滚路径。

## 4. Phase 0：基线测量

### 4.1 检查工作区和依赖

在仓库根目录执行：

```powershell
git status --short
npm ci
npm run build
```

确认构建结果至少包括：

```text
dist/index.html
dist/converter.js
dist/converter.wasm
dist/assets/...
```

当前已知的运行时文件大约是：

```text
converter.js   约 19 KB
converter.wasm 约 1.1 MB
```

实际大小以本次构建结果为准。不要因为 `.wasm` 文件体积不大就跳过网络测量，它仍然可能是首屏最大的单个请求。

### 4.2 本地功能基线

启动预览服务：

```powershell
npm run preview -- --host 127.0.0.1
```

使用项目已有的真实 JXR 测试文件。此前验证过的预期结果是：

```text
输入：约 22.2 MB JXR
分辨率：3840 x 2160
格式：RGBA 16-bit Half Float
色彩空间：scRGB (HDR)
输出：image/jpeg，可下载
```

如果原始测试文件名包含非 ASCII 字符，可以复制到被 `.gitignore` 忽略的 ASCII 路径，例如：

```text
test-data/real-screenshot.jxr
```

复制时必须保持文件字节不变。不要把测试图片加入提交。

### 4.3 Vercel 网络基线

在能代表中国大陆用户的网络上测试，至少记录以下 URL：

```text
https://<当前 Vercel 生产域名>/
https://<当前 Vercel 生产域名>/converter.js
https://<当前 Vercel 生产域名>/converter.wasm
```

Windows PowerShell 可以使用：

```powershell
$base = 'https://<当前 Vercel 生产域名>'
curl.exe -sS -L -D - -o NUL "$base/"
curl.exe -sS -L -D - -o NUL "$base/converter.js"
curl.exe -sS -L -D - -o NUL "$base/converter.wasm"
```

记录以下字段：

- DNS 是否能解析
- HTTP 状态码
- 首字节时间/TTFB
- 总下载时间
- `Content-Length`
- `Content-Type`
- `Content-Encoding`
- `Cache-Control`、`Age` 或 CDN 命中标识
- Chrome Network 面板中 `index.html`、入口 JS、`converter.js`、`converter.wasm` 的耗时

建议在至少两个中国大陆网络环境重复一次，例如固定宽带和手机热点。当前机器曾出现到 Vercel 的 IPv4/IPv6 超时，因此当前机器的失败只能作为网络限制记录，不能替代大陆用户基线。

### 4.4 基线判定

满足以下任一情况，就保留国内 CDN 双部署方案：

- Vercel 首页或 WASM 的 TTFB 明显高于国内入口预期；
- Vercel 在目标网络偶发超时、连接重试或 DNS 不稳定；
- 冷启动时 `converter.wasm` 是主要下载耗时；
- 热刷新已经命中缓存，但冷加载仍明显慢。

如果 Vercel 网络已经稳定且慢点主要来自浏览器本地转换，则 CDN 只能改善下载，不能改善 WASM 解码/编码耗时；这时仍可部署国内入口，但应把优化重点放到 WASM 和 Worker，而不是继续改 DNS。

## 5. Phase 1：缓存和构建产物

### 5.1 先保证同一份产物可被两个平台发布

每次发布只使用一次构建结果：

```powershell
npm run build
```

然后：

- Vercel 使用已有的 `vercel build --prod --yes` 和 `vercel deploy --prebuilt --prod --yes` 流程；
- 国内对象存储/CDN 上传 `dist/` 的内容；
- 不要让两个平台分别运行不同版本的构建或手工修改其中一份文件。

Vercel 预构建流程参考：

```powershell
npx vercel build --prod --yes
npx vercel deploy --prebuilt --prod --yes
```

首次执行前检查 Vercel CLI 登录状态和项目链接，不要在没有确认目标项目的情况下发布。

### 5.2 缓存策略

资源类型不同，缓存策略必须不同：

| 路径 | 初始策略 | 原因 |
| --- | --- | --- |
| `/`、`/index.html` | `public, max-age=0, must-revalidate` | HTML 需要尽快指向最新入口 |
| `/assets/*` | `public, max-age=31536000, immutable` | Vite 资源名带 hash，内容变化会生成新文件名 |
| `/converter.js` | `public, max-age=86400, must-revalidate` | 当前是固定文件名，不能直接标记为 immutable |
| `/converter.wasm` | `public, max-age=86400, must-revalidate` | 当前是固定文件名，发布后必须考虑旧缓存 |

国内 CDN 上线初期必须配置以下行为：

1. HTML 不做长时间强缓存。
2. `assets/` 下的 hash 文件做一年缓存。
3. `converter.js` 和 `converter.wasm` 发布后执行 CDN 刷新/预热，或保留一天级别缓存。
4. 不要给固定名称的 WASM 文件设置一年 `immutable`，否则更新版本后用户可能持续加载旧的 JS/WASM 组合。
5. 如果厂商对目录规则和文件规则有优先级，确保 `/converter.wasm` 的规则不会被泛匹配的 `/*` 覆盖。

如果需要给 Vercel 添加响应头，可以在仓库根目录增加 `vercel.json`。建议内容如下，执行者应先确认当前项目没有用户已有的同名配置：

```json
{
  "headers": [
    {
      "source": "/index.html",
      "headers": [
        {
          "key": "Cache-Control",
          "value": "public, max-age=0, must-revalidate"
        }
      ]
    },
    {
      "source": "/assets/(.*)",
      "headers": [
        {
          "key": "Cache-Control",
          "value": "public, max-age=31536000, immutable"
        }
      ]
    },
    {
      "source": "/converter.js",
      "headers": [
        {
          "key": "Cache-Control",
          "value": "public, max-age=86400, must-revalidate"
        }
      ]
    },
    {
      "source": "/converter.wasm",
      "headers": [
        {
          "key": "Cache-Control",
          "value": "public, max-age=86400, must-revalidate"
        }
      ]
    }
  ]
}
```

如果已有 `vercel.json`，合并 `headers`，不要覆盖其他配置。国内 CDN 的缓存规则不能依赖 `vercel.json`，必须在国内厂商控制台或对应配置文件中单独设置。

### 5.3 必须验证的 MIME 和压缩

两个发布入口都要检查：

```text
/converter.js    -> Content-Type: application/javascript 或 text/javascript
/converter.wasm  -> Content-Type: application/wasm
```

`converter.js` 和入口 JS 应尽量返回 Brotli 或 gzip 压缩。WASM 是否由厂商压缩、以何种方式传输，以实际响应为准；压缩不能破坏浏览器加载，且最终 `Content-Type` 仍必须正确。

如果国内 CDN 返回 `application/octet-stream`、403、HTML 错误页或错误的压缩响应，先修复 CDN MIME/回源配置，不要修改前端代码绕过它。

## 6. Phase 2：创建国内静态 CDN 入口

### 6.1 前置条件检查

开始配置前明确以下信息：

```text
国内云厂商：腾讯云 / 阿里云 / 华为云 / 其他
对象存储或静态站点：已创建 / 未创建
CDN：已开通 / 未开通
生产域名：<实际域名>
大陆 ICP 备案：有 / 无 / 不确定
HTTPS 证书：已有 / 由云厂商申请 / 未处理
```

如果缺少生产域名或备案条件，只做临时域名验证，不执行主域名切换。

### 6.2 创建源站

在选定的云厂商上：

1. 创建一个专用的静态站点对象存储桶或静态托管项目。
2. 将 `dist/` 的文件上传到源站根目录。
3. 配置默认首页为 `index.html`。
4. 确认 `converter.js` 和 `converter.wasm` 可以公开读取。
5. 不启用文件上传接口，不配置任何会接收用户 JXR 的后端功能。
6. 配置 CDN 源站指向该对象存储，不要默认回源到 Vercel。

使用 Vercel 作为 CDN 源站也可以作为临时缓存实验，但国内 CDN 首次回源仍会跨境，稳定性和冷缓存体验不如把相同 `dist` 放到国内对象存储。因此生产默认使用国内对象存储作为源站。

### 6.3 配置 CDN

配置以下规则：

```text
默认首页：index.html
HTTPS：开启
压缩：开启 Brotli，无法使用时开启 gzip
缓存：按照 Phase 1 的路径规则
回源协议：HTTPS（如果厂商要求）
错误响应：不要把 404 的 HTML 错误页伪装成 converter.js 或 converter.wasm
```

对于这个应用，不需要配置 SPA 的多级路由回退，因为当前应用只有根页面。如果厂商默认把所有 404 回退到 `index.html`，要确保静态资源不存在时不会返回 200 的 HTML，这会让 WASM 报难以诊断的解析错误。

### 6.4 接入 `cn.` 子域名

推荐先使用独立子域名：

```text
cn.<实际域名> -> 国内 CDN 提供的 CNAME
```

执行顺序：

1. 在 CDN 控制台添加 `cn.<实际域名>`。
2. 完成域名验证、证书申请和备案接入要求。
3. 添加 DNS CNAME 记录。
4. 等待证书和 DNS 生效。
5. 不要先修改海外用户正在使用的 Vercel 域名。

在大陆网络验收通过后，再考虑基于地域的 DNS 分流。初期不做自动地域解析，可以减少 DNS 判断错误和回滚复杂度。

## 7. Phase 3：双发布流程

每次发布按以下顺序执行：

### 7.1 构建和本地验收

```powershell
npm ci
npm run build
npm run preview -- --host 127.0.0.1
```

先用本地预览完成页面加载、WASM 初始化和真实 JXR 转换。失败时停止，不发布任何平台。

### 7.2 发布 Vercel

沿用现有已验证的预构建流程：

```powershell
npx vercel build --prod --yes
npx vercel deploy --prebuilt --prod --yes
```

确认 CLI 输出中的项目和生产别名正确。不要因为国内 CDN 发布失败而删除 Vercel 的上一份 READY 部署。

### 7.3 发布国内 CDN

将同一次构建生成的 `dist/` 内容上传到国内对象存储根目录，然后：

1. 刷新 `index.html`。
2. 刷新 `/converter.js`。
3. 刷新 `/converter.wasm`。
4. 对新的 `/assets/*` 文件执行预热或等待自然回源。
5. 检查 CDN 控制台的回源状态和命中率。

具体上传命令依云厂商而定，不能在未选择厂商前硬编码为某一个 CLI。上传时必须保持以下路径不变：

```text
index.html
converter.js
converter.wasm
assets/...
```

## 8. Phase 4：验收清单

### 8.1 HTTP 验收

对 Vercel 和国内 CDN 两个入口分别执行：

```powershell
$origins = @(
  'https://<Vercel 生产域名>',
  'https://cn.<实际域名>'
)

foreach ($origin in $origins) {
  Write-Output "=== $origin ==="
  curl.exe -sS -L -D - -o NUL "$origin/"
  curl.exe -sS -L -D - -o NUL "$origin/converter.js"
  curl.exe -sS -L -D - -o NUL "$origin/converter.wasm"
}
```

每个入口必须满足：

- `/` 或 `/index.html` 返回 HTTP 200；
- `/converter.js` 返回 HTTP 200；
- `/converter.wasm` 返回 HTTP 200；
- WASM 的 `Content-Type` 是 `application/wasm`；
- JS 不是错误页 HTML；
- `Cache-Control` 与配置一致；
- 压缩响应可以由浏览器正常解压；
- 不出现跨域、证书或混合内容错误。

### 8.2 产物完整性验收

确认线上运行时文件不是错误页或空文件。必要时分别下载并比较本地构建产物的 SHA-256：

```powershell
Get-FileHash .\dist\converter.js -Algorithm SHA256
Get-FileHash .\dist\converter.wasm -Algorithm SHA256
```

将线上文件下载到临时目录后再次执行 `Get-FileHash`。如果 CDN 返回了未压缩原文件，哈希应一致；如果工具下载的是解压后的响应，也要至少比较文件大小、WASM 魔数和浏览器加载结果。

WASM 文件开头应为 WebAssembly 魔数：

```text
00 61 73 6D
```

### 8.3 浏览器验收

在中国大陆网络打开 `https://cn.<实际域名>`，并在 Chrome/Edge DevTools 中检查：

1. 页面不是白屏。
2. Console 没有 `Failed to load converter.js`、WASM 编译失败、Worker 加载失败或 MIME 错误。
3. Network 中 `converter.js` 和 `converter.wasm` 都是 200。
4. 添加 `.jxr` 或 `.wdp` 后，元数据分析完成。
5. 使用真实 JXR 文件完成转换。
6. 下载文件类型为 JPEG，文件头为 `FF D8`。
7. 再次刷新页面时，静态资源能命中浏览器或 CDN 缓存。
8. Network 中没有向未知 API 或文件上传服务发送 JXR 内容。

对 Vercel 入口重复同一套浏览器验收，确认双部署没有因构建或缓存规则分叉而出现功能差异。

### 8.4 性能验收目标

网络数据受运营商和时间影响，因此同时记录“相对提升”和“绝对数据”：

- 国内 CDN 的首页和 WASM TTFB 相比 Vercel 基线至少降低 30%，或明显消除超时/重试；
- 冷加载和热刷新分开记录；
- 热刷新时 `converter.js`、`converter.wasm` 不应每次都完整重新下载；
- 首次打开页面到可操作的时间单独记录；
- 选择文件后的首次 WASM 初始化时间单独记录；
- 本地转换耗时单独记录，不把 CPU 编码时间误算为网络耗时。

如果没有达到目标，按以下顺序排查：DNS -> TLS 握手 -> CDN 命中/回源 -> MIME/压缩 -> 浏览器缓存 -> WASM 本地初始化。不要先修改 C++ 转换逻辑。

## 9. Phase 5：有数据再做的前端优化

### 9.1 WASM 懒加载（已完成）

`src/hooks/useConversion.ts` 已改为首次需要处理文件时创建 Worker 并发送初始化消息，空页面不再承担约 1.1 MB WASM 下载。以下实施要求均已落实，并通过真实 JXR 转换验收：

实施要求：

1. Worker 创建和 `{ type: 'init' }` 发送延迟到第一次有待分析文件时。
2. 保证文件加入后仍会完成 `getInfo` 元数据分析。
3. 保留 `isReady` 状态，避免用户在 WASM 未初始化时点击转换导致无响应。
4. 组件卸载时仍然终止 Worker，避免重复 Worker 和内存泄漏。
5. 对“打开页面但不选择文件”和“选择文件后第一次分析”分别测量。

验收确认 `entries` 状态变化不会重复创建 Worker，组件卸载仍正常终止 Worker；初始化失败会显示错误并允许后续重试。

### 9.2 运行时文件版本化

如果希望把 `converter.js` 和 `converter.wasm` 也设置为一年 `immutable`，必须先解决当前固定文件名问题。可选方向：

- 构建时生成带内容 hash 的文件名，并让 `wasm-bridge.ts` 使用同一版本的 JS 和 WASM 路径；
- 或使用构建版本查询参数，并让 `fetch('/converter.js?...')` 和 Emscripten `locateFile` 的 WASM URL 使用同一个版本参数。

版本化完成后，更新缓存规则为一年 `immutable`，并验证 JS/WASM 版本始终配对。没有完成版本化前，维持一天缓存加发布刷新，不要只改响应头。

### 9.3 自动化发布脚本（Cloudflare Direct 已完成，国内 CDN 待选型）

Cloudflare Direct Upload 已由 `scripts/deploy-pages.ps1` 自动执行构建、上传、传播等待和 HTTP/WASM 验收。Git-integrated Cloudflare 与 Vercel 均由 push 自动构建。正式国内 CDN 选型后，仍可按以下目标扩展统一发布脚本：

```text
npm run build
npm run deploy:vercel
npm run deploy:cn
```

脚本必须：

- 只构建一次；
- 在上传前验证 `dist/converter.js` 和 `dist/converter.wasm` 存在；
- Vercel 与国内 CDN 使用同一份 `dist`；
- 发布失败时不自动删除上一份可用版本；
- 对固定名称的运行时文件执行刷新/失效通知。

不在未确认云厂商 CLI、凭据和项目 ID 前把真实凭据写入仓库。

## 10. 回滚方案

### 国内 CDN 有问题

1. 保留 Vercel 生产部署不动。
2. 暂停或删除 `cn.` 子域名的 DNS CNAME，恢复到可用的临时入口。
3. 在 CDN 控制台回滚到上一份 `dist` 或清空错误缓存。
4. 用 Vercel 入口继续验证代码本身是否正常。

### 新代码或 WASM 有问题

1. 在 Vercel 控制台恢复上一份 READY 部署。
2. 国内 CDN 回滚到与该 Vercel 部署对应的同一份 `dist`。
3. 清除 `index.html`、`converter.js`、`converter.wasm` 的 CDN 缓存。
4. 查明问题后重新执行 Phase 0 到 Phase 4，不直接在 CDN 上手工改 JS/WASM。

### 只想暂时停用大陆入口

保留 Vercel 作为唯一正式入口，删除或暂停 `cn.` DNS 记录即可。不要删除对象存储中的最后一份已验证产物，便于恢复。

## 11. 需要向用户确认的阻塞信息

只有在进入云端配置时才询问以下信息：

1. 目标云厂商是腾讯云、阿里云、华为云还是其他？
2. 是否拥有可用于生产的自定义域名？
3. 域名是否完成 ICP 备案，或是否接受先使用香港/新加坡节点？
4. 期望使用独立 `cn.` 子域名，还是最终做地域 DNS 分流？
5. 是否允许在仓库中增加 `vercel.json`、发布脚本和部署文档？

在这些信息缺失时，仍可完成基线、`dist` 检查、Vercel 响应头配置和本地浏览器验收；不要把缺少云账号解释成代码问题。

## 12. 最终完成标准

本任务只有在以下条件都满足时才算完成：

- `npm run build` 通过；
- 本地真实 JXR 转换通过；
- Vercel 入口的 `index.html`、`converter.js`、`converter.wasm` 可正常访问；
- 国内 CDN 入口的三类资源均返回正确状态码、MIME 和缓存头；
- 中国大陆网络可以打开 `cn.` 入口并完成真实 JXR 转换；
- Vercel 和国内 CDN 使用同一份构建产物；
- 已记录冷加载、热刷新、WASM 初始化和本地转换耗时；
- 已记录国内入口的域名、云厂商、缓存规则和回滚方式；
- README 或部署文档已写明正式入口和双部署流程；
- 没有把用户 JXR 文件上传到任何服务器；
- 没有引入与本任务无关的重构或依赖。
