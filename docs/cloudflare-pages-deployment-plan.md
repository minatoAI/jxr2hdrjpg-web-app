# Cloudflare Pages 部署执行计划

> 状态：首次 Direct Upload 部署和验收已于 2026-08-06 完成，Git-integrated 项目及其完整验收已于 2026-08-07 完成。本文 Phase 0-9 是历史执行方案，当前维护请先看 §15-17 执行记录和 `docs/cloudflare-pages-followup-plan.md` 的完成记录。
>
> 编写日期：2026-08-06。Cloudflare 控制台和免费额度可能变化，执行时以控制台与官方文档为准。

## 当前结果摘要（2026-08-07）

| 项目 | 状态 |
| --- | --- |
| Direct Upload | `jxr2hdrjpg-web-app-direct.pages.dev`，部署脚本、HTTP/WASM 完整性和真实转换验收已通过 |
| Git integration | `jxr2hdrjpg-web-app.autoai233.workers.dev`，push 自动构建已启用；大陆 DNS 污染，不作为大陆分享入口 |
| 配置入库 | `public/_headers`、部署脚本、README 和执行记录均已推送到 `main` |
| 自动探测 | GitHub Actions 每 6 小时从海外出口检查入口；不能代替大陆网络测量 |
| 范围关闭项 | 不做联通/移动与晚高峰补测；不购买/绑定自定义域名；不推进大陆 CDN/ICP |

## 0. 原始执行指令（历史）

工作目录：

```text
E:\vscodehome\web-app-deploy-test\jxr2hdrjpg-web-app
```

目标：把现有 Vite + React + TypeScript 纯前端 JXR 转 Ultra HDR JPEG 应用部署到 Cloudflare Pages 免费计划，保留 Vercel 生产部署不动，并比较两个全球入口在中国大陆网络下的可达性和性能。

执行要求：

1. 先阅读本文、`docs/mainland-access-research.md` 和 `docs/deployment-plan.md`，然后在应用目录运行 `git status --short`。
2. 当前已知工作树含用户/上一会话的未提交文档改动：`README.md` 和 `docs/mainland-access-research.md`。不得撤销、覆盖或顺手重写这些改动。
3. Cloudflare Pages 作为第三个对照入口，不替代或删除现有 Vercel 入口 `https://jxr2hdrjpg-web-app.vercel.app`。
4. 优先使用 **Cloudflare Pages Git integration** 连接现有 GitHub 仓库 `minatoAI/jxr2hdrjpg-web-app`，生产分支为 `main`。如果 GitHub 授权确实无法完成，再创建一个独立的 Direct Upload 项目；不要把两种模式混在同一个首次部署流程里。
5. Cloudflare 登录、GitHub App 授权、验证码、账号选择等必须由用户在浏览器中完成；不要请求或读取用户密码、令牌、支付信息。
6. 任何提交和推送都需要遵守当前会话的 Git 指令。若没有明确授权，不要擅自提交；应完成本地配置和验证后，明确指出 Git 集成要看到新文件必须由用户授权提交并推送。
7. 不要添加 Pages Functions、Workers、R2、服务端上传 API 或数据库。用户 JXR 文件必须继续只在浏览器内处理。
8. 不要添加通配 SPA 重写。当前应用没有客户端多级路由；错误地把缺失的 `converter.wasm` 重写为 `index.html` 会制造 HTTP 200 的 WASM 解析错误。
9. 修改后至少执行 `npm run build`、检查 `dist` 完整性、完成在线真实 JXR 转换，并检查浏览器 Console 和 Network。
10. Cloudflare Pages Free 不是中国大陆 CDN。最终结果必须表述为大陆网络实测，不得根据一次成功访问宣称已经实现稳定大陆加速。

## 1. 当前项目事实

| 项目 | 当前状态 |
| --- | --- |
| 前端 | React 18 + TypeScript + Vite 6 + Zustand |
| 构建命令 | `npm run build`，实际执行 `tsc && vite build` |
| 构建输出 | `dist/` |
| 依赖安装 | 仓库有 `package-lock.json`，CI 使用 `npm ci` |
| WASM 运行时 | `public/converter.js`、`public/converter.wasm` |
| 已验证大小 | `converter.js` 约 19 KB；`converter.wasm` 约 1.1 MB，低于 Pages 25 MiB 单文件限制 |
| Worker | Vite 输出带 hash 的 ES module worker |
| 文件处理 | 浏览器 File API + Web Worker + WASM，本地完成，不上传 |
| 路由 | 只有根页面，不依赖 React Router |
| Vite base | 未设置，默认 `/` |
| 运行时路径 | `fetch('/converter.js')`；Emscripten `locateFile` 返回 `'/' + path` |
| WASM 加载时机 | 首次添加文件后懒加载，不在空页面首屏下载 |
| Vercel | 现有生产入口可保留；`vercel.json` 只对 Vercel 生效 |

### 1.1 为什么当前路径可以直接部署到 Pages

Cloudflare Pages 的项目域名形如：

```text
https://<project-name>.pages.dev/
```

它从域名根路径提供 `dist/`，因此当前绝对路径 `/converter.js` 和 `/converter.wasm` 与 Pages 兼容，不需要像 GitHub Project Pages 那样设置 `/repository-name/` base path。

不要为了 Pages 修改 `vite.config.ts` 的 `base`，除非在线请求明确证明站点被部署在子路径；标准 Pages 项目不会这样部署。

## 2. 完成标准

以下条件全部满足才算本任务完成：

- 本地 `npm ci` 和 `npm run build` 通过。
- `dist/` 包含 `index.html`、带 hash 的 `assets/`、`converter.js`、`converter.wasm` 和 `_headers`。
- Cloudflare Pages 生产部署状态为成功，记录正式 `*.pages.dev` URL 和对应 Git commit。
- 在线 `/`、`/converter.js`、`/converter.wasm` 均返回 HTTP 200。
- `converter.wasm` 返回 `Content-Type: application/wasm`，文件魔数为 `00 61 73 6D`。
- 空页面首屏不下载 `converter.js`/`converter.wasm`；添加真实 JXR 后才下载。
- 真实 JXR 元数据分析、转换和 JPEG 下载全部成功。
- 输出 JPEG 文件头为 `FF D8`，浏览器没有 Console/Page 错误。
- DevTools Network 没有把 JXR 内容上传到 Cloudflare、Vercel 或其他 API。
- 至少在当前大陆网络比较 Pages 与 Vercel；条件允许时覆盖电信、联通、移动。
- README 或部署记录写明 Cloudflare URL、验收结果、性能数据和“免费 Pages 不保证大陆节点”的边界。
- 回滚路径经过确认，Vercel 原入口未受影响。

## 3. Phase 0：本地基线和工作树保护

### 3.1 检查状态

```powershell
Set-Location 'E:\vscodehome\web-app-deploy-test\jxr2hdrjpg-web-app'
git status --short
git branch --show-current
git remote -v
```

确认远端仍是预期仓库、当前生产分支是 `main`。若发现本计划未记录的用户改动，保留它们；仅在与 Pages 配置直接冲突时询问用户。

### 3.2 安装和构建

```powershell
npm ci
npm run build
```

检查产物：

```powershell
$required = @(
  '.\dist\index.html',
  '.\dist\converter.js',
  '.\dist\converter.wasm'
)
$required | ForEach-Object {
  if (-not (Test-Path $_)) { throw "Missing build output: $_" }
}
Get-ChildItem .\dist -Recurse | Select-Object FullName, Length
```

检查 WASM 魔数和哈希：

```powershell
$wasm = [System.IO.File]::ReadAllBytes((Resolve-Path '.\dist\converter.wasm'))
($wasm[0..3] | ForEach-Object { $_.ToString('X2') }) -join ' '
Get-FileHash .\dist\converter.js -Algorithm SHA256
Get-FileHash .\dist\converter.wasm -Algorithm SHA256
```

预期魔数：

```text
00 61 73 6D
```

### 3.3 本地真实转换基线

启动预览：

```powershell
npm run preview -- --host 127.0.0.1
```

优先使用已忽略的测试文件：

```text
test-data/real-screenshot.jxr
```

已知基线：

```text
SHA-256:    E828E856C027924124930C4820337D7A97EA77F257BB2810D01454DE36E012A5
Resolution: 3840 x 2160
Format:     RGBA 16-bit Half Float
Color:      scRGB (HDR)
Output:     image/jpeg，约 2,532,392 bytes
Header:     FF D8 FF E0 ... JFIF
```

若测试文件不存在，从工作区已有原始 JXR 复制到被 `.gitignore` 排除的 `test-data/`，保持字节不变，不提交测试图片。

在浏览器验证：

1. 空页面首屏没有请求 `converter.js` 和 `converter.wasm`。
2. 添加 JXR 后请求 Worker、`converter.js`、`converter.wasm`。
3. 元数据正确。
4. 立即点击 Convert All 也不会触发 WASM 初始化竞态。
5. 下载 JPEG 有效，Console 无错误。

本地基线失败时停止，不创建云端部署。

## 4. Phase 1：添加 Cloudflare Pages 响应头

### 4.1 新增 `public/_headers`

`vercel.json` 不会被 Cloudflare Pages 读取。执行者应新增：

```text
public/_headers
```

建议内容：

```text
/
  Cache-Control: public, max-age=0, must-revalidate

/index.html
  Cache-Control: public, max-age=0, must-revalidate

/assets/*
  Cache-Control: public, max-age=31536000, immutable

/converter.js
  Cache-Control: public, max-age=86400, must-revalidate

/converter.wasm
  Cache-Control: public, max-age=86400, must-revalidate
```

说明：

- Pages 会解析构建输出根目录的 `_headers`，而 Vite 会把 `public/_headers` 原样复制到 `dist/_headers`。
- 这些规则主要控制浏览器缓存。Cloudflare Pages 自身还会按平台规则在边缘缓存静态资产，不要把响应中的 `Cache-Control` 单独解释成边缘 TTL。
- `assets/*` 文件名带内容 hash，可一年 immutable。
- `converter.js` 和 `converter.wasm` 当前文件名固定，不能设置一年 immutable。
- 不要复制 `vercel.json` 到 `dist`，也不要为 Pages 删除它。
- 第一轮不要添加严格 CSP。当前 Worker 会把 `converter.js` 转为 Blob URL 再动态 import，未经专项验证的 CSP 可能阻止 `blob:` 脚本或 Worker。
- 可以加入 `X-Content-Type-Options: nosniff`，但必须先确认 Pages 为 WASM 返回正确 MIME；不要用响应头掩盖错误 MIME。

### 4.2 修改后的第一轮验证

编辑后立即执行：

```powershell
npm run build
Test-Path .\dist\_headers
Get-Content .\dist\_headers
```

还要重新检查 `dist/converter.js` 和 `dist/converter.wasm`，防止配置文件存在但运行时文件漏发。

## 5. Phase 2：创建 Cloudflare Pages Git 集成项目

### 5.1 前置条件

需要用户具备：

- 可登录的 Cloudflare 账号；免费计划即可。
- 对 GitHub 仓库 `minatoAI/jxr2hdrjpg-web-app` 的读取/授权权限。
- 如果要让 Cloudflare 构建包含 `public/_headers`，该文件必须存在于 Cloudflare 构建的 Git commit 中。

若当前改动尚未提交，先完成本地验证，然后根据用户授权处理提交和推送。不得为了部署而自动提交用户的其他未提交改动。

### 5.2 控制台创建项目

在 Cloudflare Dashboard：

```text
Workers & Pages
  -> Create application
  -> Pages
  -> Connect to Git
  -> GitHub
  -> minatoAI/jxr2hdrjpg-web-app
```

建议项目名：

```text
jxr2hdrjpg-web-app
```

如果名称已被占用，让 Cloudflare 生成或选择清晰的新名称，并记录最终 `*.pages.dev` 主机名。不要删除同名未知项目。

构建设置：

| 设置 | 值 |
| --- | --- |
| Production branch | `main` |
| Framework preset | React (Vite) 或 Vite |
| Root directory | 留空或 `/`（当前仓库根目录就是应用根目录） |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Deploy command | 不需要 |
| Functions | 不需要 |

环境变量：

- 应用本身不需要环境变量或密钥。
- 若构建环境 Node 版本不明确，可设置 `NODE_VERSION=22`，使用当前 Cloudflare 支持的 LTS 版本。
- 不要把 Vercel 项目 ID、Cloudflare API Token 或任何账号密钥写入仓库。

保存并部署。检查构建日志必须包含：

```text
npm install/npm ci 成功
tsc 成功
vite build 成功
dist 上传成功
```

记录：

```text
Pages project name:
Production URL:
Deployment ID/URL:
Git commit SHA:
Build duration:
Build status:
```

### 5.3 Git 集成的模式边界

Cloudflare 文档说明，Git-integrated project 不能直接转换成 Dashboard Drag and Drop 项目。虽然可以暂停自动构建并使用 CLI 工作流，但本任务不要在首次部署中混合模式。

如果 GitHub App 授权无法完成：

1. 不要破坏或删除已创建的 Git 集成项目。
2. 记录具体阻塞原因。
3. 经用户确认后创建**另一个名称**的 Direct Upload 项目，执行 Phase 9 的备用流程。

## 6. Phase 3：在线 HTTP 验收

把 `<pages-origin>` 替换为正式 Pages 域名：

```powershell
$origin = 'https://<project-name>.pages.dev'
$paths = @('/', '/index.html', '/converter.js', '/converter.wasm')

foreach ($path in $paths) {
  Write-Output "=== $origin$path ==="
  curl.exe -sS -L -D - -o NUL `
    -w "status=%{http_code} dns=%{time_namelookup}s connect=%{time_connect}s tls=%{time_appconnect}s ttfb=%{time_starttransfer}s total=%{time_total}s size=%{size_download}B`n" `
    "$origin$path"
}
```

要求：

| URL | 预期 |
| --- | --- |
| `/` | 200，HTML |
| `/index.html` | 200，HTML，`max-age=0, must-revalidate` |
| `/converter.js` | 200，JavaScript MIME，一天级缓存 |
| `/converter.wasm` | 200，`application/wasm`，一天级缓存 |
| `/assets/<实际 hash 文件>` | 200，一年 immutable |

从 `dist/index.html` 或浏览器 Network 找出实际 hash 资源 URL，再单独检查 `/assets/*` 响应头。

下载线上 WASM 到临时目录并比较：

```powershell
$tempWasm = Join-Path $env:TEMP 'cloudflare-converter.wasm'
curl.exe -sS -L "$origin/converter.wasm" -o $tempWasm
Get-FileHash .\dist\converter.wasm -Algorithm SHA256
Get-FileHash $tempWasm -Algorithm SHA256
$bytes = [System.IO.File]::ReadAllBytes($tempWasm)
($bytes[0..3] | ForEach-Object { $_.ToString('X2') }) -join ' '
```

哈希应一致，魔数应为 `00 61 73 6D`。若线上 WASM 是 HTML、404 或 MIME 错误，先修复 Pages 发布配置，不要修改 C++/WASM 转换代码绕过。

检查响应中的以下信息并记录：

- `CF-RAY` 末尾的 PoP 代码。
- `CF-Cache-Status`（如果响应包含）。
- `Cache-Control`、`Age`、`Content-Encoding`、`Content-Type`。
- 首次请求和第二次重复请求的 TTFB/总时间。

## 7. Phase 4：在线浏览器端真实转换验收

使用浏览器自动化或手动浏览器完成。浏览器工具可用时必须检查页面快照、Console 和 Network；不要只凭 Cloudflare 构建成功判断应用可用。

### 7.1 空页面

1. 打开 Pages 生产 URL。
2. 页面正常显示，无白屏、404 或资源错误。
3. Console 无错误或未处理 Promise rejection。
4. Network 中首屏只有 HTML、入口 JS/CSS 等资源，没有 `converter.js` 或 `converter.wasm`。

### 7.2 添加真实 JXR

上传：

```text
test-data/real-screenshot.jxr
```

要求：

- Worker 脚本加载成功。
- `/converter.js`、`/converter.wasm` 在首次添加文件后返回 200。
- 元数据为 `3840 x 2160 / RGBA 16-bit Half Float / scRGB (HDR)`。
- 快速点击 Convert All 不会出现 “WASM module not initialised”。
- 转换状态到达 Done。
- 下载结果为 JPEG，大小与本地基线合理接近或一致，文件头为 `FF D8`。
- 页面没有初始化失败 banner。

### 7.3 隐私边界

在 Network 中按 Fetch/XHR、All 分类检查：

- 不得出现 JXR 文件上传请求。
- 不得向 Cloudflare R2、Workers、Vercel Functions 或未知 API 发送输入文件。
- Pages 只分发静态应用资源；用户输入和输出停留在本地浏览器。

## 8. Phase 5：中国大陆网络性能对照

### 8.1 对照入口

```text
Vercel:    https://jxr2hdrjpg-web-app.vercel.app
Cloudflare: https://<project-name>.pages.dev
```

分别测试：

```text
/
/converter.js
/converter.wasm
```

每个 URL 至少连续测 3 次，区分第一次和重复请求。记录：

| 字段 | Vercel | Cloudflare Pages |
| --- | --- | --- |
| DNS 成功率 | | |
| HTTP 成功率 | | |
| TCP connect | | |
| TLS | | |
| TTFB | | |
| Total | | |
| 下载大小 | | |
| CDN/PoP 标识 | | |
| 冷/热缓存 | | |
| 浏览器首屏 | | |
| WASM 首次加载 | | |
| 转换耗时 | | |

### 8.2 网络覆盖

最低要求：当前中国大陆网络。条件允许时再覆盖：

- 中国电信
- 中国联通
- 中国移动
- 固定宽带和手机热点
- 白天和晚高峰各一次

当前历史样本：Cloudflare Speed 在四川电信 `AS4134` 上曾被调度到 `Frankfurt-am-Main`。部署实测应记录本项目请求的真实 `CF-RAY` PoP，不能直接沿用这个历史样本。

### 8.3 结论规则

- Pages 比 Vercel 快：只表述为“在已测网络和时段更快”。
- Pages 可访问而 Vercel 超时：可以保留 Pages 为免费大陆可达性备用入口，但仍不是有 SLA 的大陆 CDN。
- Pages 绕路、抖动或超时：保留作海外部署/预览，不把它推荐给大陆用户。
- 三家运营商差异大：不做单一默认大陆入口，继续推进备案域名 + 国内 CDN。
- CDN 不会减少浏览器本地转换 CPU 时间。转换耗时变化要和网络下载/WASM 初始化分开报告。

## 9. Phase 6：可选自定义域名

只有用户提供域名并明确要求时执行。Cloudflare 自定义域名不会让免费 Pages 获得大陆节点。

### 9.1 推荐子域名

初期建议：

```text
cf.example.com -> <project-name>.pages.dev
```

步骤：

1. Pages 项目 -> Custom domains -> Set up a domain.
2. 先在 Pages 控制台关联 `cf.example.com`.
3. 再按提示配置 CNAME。不能只手工添加 CNAME 而不先在 Pages 关联，否则官方文档提示可能得到 522。
4. 等待证书 Active.
5. 对自定义域名重复 Phase 6 和 Phase 7。

如果使用根域 `example.com`，该域必须作为 Cloudflare zone 并把权威 nameserver 指向 Cloudflare。不要为了本次对照测试贸然迁移现有生产域 DNS。

检查现有 CAA 记录是否允许 Cloudflare 使用的证书颁发机构。如果证书一直 Pending，先查 CAA、DNS 和 ACME 验证路径。

## 10. Phase 7：记录、README 和回滚

### 10.1 更新部署记录

成功后把以下内容追加到本文或 `docs/deployment-plan.md`：

```text
Cloudflare account/project:
Pages production URL:
Custom domain (if any):
Deployment/commit:
Build settings:
HTTP acceptance:
Browser conversion acceptance:
Mainland network measurements:
Known limitations:
Rollback target:
```

README 在线试用区域可增加 Cloudflare Pages 对照链接，但不要删除 Vercel 链接，也不要把 Pages 标注为“中国大陆 CDN”。建议文案区分：

```text
Vercel: primary global deployment
Cloudflare Pages: free global mirror / mainland reachability comparison
```

### 10.2 回滚

Cloudflare Pages 支持把成功的历史生产部署即时设为回滚目标：

```text
Pages project -> Deployments -> 目标生产部署 -> ... -> Rollback to this deployment
```

注意：preview deployment 不能作为 rollback target。

回滚顺序：

1. Pages 新版本功能失败：回滚到上一份成功生产部署。
2. 仅自定义域名失败：移除 Pages 自定义域关联和对应 CNAME，`*.pages.dev` 仍保留。
3. Pages 整体线路不适合大陆：保留或停用 Pages 对照入口，Vercel 不动。
4. 不使用 `git reset --hard`、`git checkout --` 或删除用户改动来回滚云端部署。

## 11. 备用方案：独立 Direct Upload 项目

仅当 GitHub 集成因账号授权、组织策略或 Cloudflare Git App 阻塞，且用户同意使用备用项目时执行。

Cloudflare 文档说明 Direct Upload 项目以后不能切换成 Git integration，因此项目名应明确区分，例如：

```text
jxr2hdrjpg-web-app-direct
```

本地构建：

```powershell
npm ci
npm run build
```

交互登录：

```powershell
npx wrangler login
```

登录会打开浏览器，必须由用户完成授权。然后：

```powershell
npx wrangler pages project create
npx wrangler pages deploy dist
```

或直接在 Dashboard 创建 Direct Upload 项目并拖入 `dist` 文件夹。Wrangler 支持最多 20,000 文件；Dashboard 拖放限制为 1,000 文件。本项目两者都足够。

不要把 Cloudflare API Token 写到 `.env`、命令历史、README 或提交中。若 CI 后续需要令牌，应使用 GitHub Actions Secrets，并另行设计最小权限。

Direct Upload 成功后仍必须执行 Phase 6、7、8 的完整验收，不能因为本地 `dist` 已验证就跳过线上 MIME、缓存和真实转换。

## 12. 故障排查顺序

按以下顺序定位，不要一开始修改转换算法：

1. Cloudflare 构建日志：依赖安装、Node 版本、TypeScript、Vite 输出。
2. 构建输出：`dist/converter.js`、`dist/converter.wasm`、`dist/_headers`。
3. URL 和状态码：根路径是否正确，是否 404/522。
4. MIME：WASM 是否 `application/wasm`，JS 是否错误页 HTML。
5. Worker：带 hash 的 worker 是否加载，是否被 CSP/扩展拦截。
6. WASM 初始化：下载、编译、消息串行化和错误 banner。
7. 缓存：固定文件名 JS/WASM 是否出现旧版本配对。
8. 大陆网络：DNS、TCP、TLS、PoP 路由、丢包和运营商差异。

典型故障：

| 症状 | 优先检查 |
| --- | --- |
| 首页 200，转换时报 WASM 错误 | `/converter.js`、`/converter.wasm` 状态/MIME/内容 |
| WASM 返回 200 但编译失败 | 是否实际返回 `index.html`，检查魔数 |
| Pages 构建成功但 `_headers` 无效 | 是否存在 `public/_headers` 和 `dist/_headers` |
| 自定义域名 522 | 是否先在 Pages 控制台关联域名，再加 CNAME |
| 证书 Pending | DNS、CAA、ACME 验证路径、Cloudflare Access/Worker 冲突 |
| 大陆访问偶发慢 | `CF-RAY` PoP、运营商、时段；不要误判成代码问题 |
| 首屏下载 WASM | 检查懒加载逻辑是否回归 |
| JXR 被发送到网络 | 立即停止发布，检查是否误加上传/分析服务 |

## 13. 官方资料

- [Cloudflare Pages](https://developers.cloudflare.com/pages/)
- [Git integration](https://developers.cloudflare.com/pages/get-started/git-integration/)
- [Build configuration](https://developers.cloudflare.com/pages/configuration/build-configuration/)
- [Pages limits](https://developers.cloudflare.com/pages/platform/limits/)
- [Custom headers](https://developers.cloudflare.com/pages/configuration/headers/)
- [Custom domains](https://developers.cloudflare.com/pages/configuration/custom-domains/)
- [Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/)
- [Rollbacks](https://developers.cloudflare.com/pages/configuration/rollbacks/)
- [Known issues](https://developers.cloudflare.com/pages/platform/known-issues/)
- [Cloudflare China Network](https://developers.cloudflare.com/china-network/)

## 15. 执行记录（2026-08-06 首次部署完成）

### 15.1 部署方式说明

本次采用 **Direct Upload（wrangler CLI）** 完成首次部署：

- 计划要求优先 Git integration，但 Git integration 需要提交 `public/_headers` 并推送到 GitHub、以及用户在场完成 Cloudflare GitHub App 授权；用户当前不在场且未授权 git 提交（只授权了 Cloudflare 登录）。
- 按计划第 5.3/11 节，记录阻塞原因后改用独立名称的 Direct Upload 项目，不破坏后续 Git integration 的可能性。`public/_headers` 已随 `dist/` 上传（`wrangler pages deploy` 自动上传 `_headers`）。
- 若后续希望切换 Git integration：需用户授权提交 `public/_headers`（以及本次 README 改动）推送 main 分支，然后在 Cloudflare Dashboard 创建 Git-integrated 新项目（项目名如 `jxr2hdrjpg-web-app`），构建设置：Build command `npm run build`，Output directory `dist`，Production branch `main`。Direct Upload 项目不能转成 Git 项目，只能保留为对照入口或删除。

### 15.2 部署事实

```text
Cloudflare account:   autoai233@gmail.com (Account ID f72eb4995b4129225c4761434d61b733)
Pages project name:   jxr2hdrjpg-web-app-direct
Pages production URL: https://jxr2hdrjpg-web-app-direct.pages.dev
Deployment URL:       https://51664f1b.jxr2hdrjpg-web-app-direct.pages.dev
Deployment method:    Direct Upload (wrangler pages deploy dist --branch main)
Uploaded files:       7 files (index.html, assets/*, converter.js, converter.wasm, favicon.svg, _headers)
Build settings:       N/A（本地构建后上传；Build command npm run build 输出 dist/）
Git commit:           N/A（Direct Upload 无 commit 关联；本地 main 为 211d6d3）
```

### 15.3 HTTP 验收（2026-08-06，大陆网络实测）

| URL | 状态 | Content-Type | Cache-Control | CF-RAY |
| --- | --- | --- | --- | --- |
| `/` | 200 | text/html; charset=utf-8 | max-age=0, must-revalidate | a26e8dcd38860d12-**LAX** |
| `/index.html` | 308 → 200 | text/html | max-age=0, must-revalidate | LAX |
| `/converter.js` | 200 | application/javascript | max-age=86400, must-revalidate | LAX |
| `/converter.wasm` | 200 | **application/wasm** | max-age=86400, must-revalidate | LAX |
| `/assets/index-BVwcRJ0a.js` | 200 | application/javascript | **max-age=31536000, immutable** | LAX |

- 线上 `converter.wasm` 与本地 `dist/converter.wasm` **SHA-256 完全一致**（`6DD22379F4330EB295367A11A1D246B588506091A7D99D47448714A91343455B`），魔数 `00 61 73 6D`。
- 部署初期出现一次 522（香港边缘回源超时），约 1 分钟后自动恢复；此后 9/9 请求 200。符合 Pages 首次部署传播特性，不构成持续故障。

### 15.4 浏览器端真实转换验收（Pages 生产 URL）

- 空页面首屏仅加载 `index.html` + `assets/*`，**不下载** `converter.js`/`converter.wasm`（懒加载正常）。
- 添加 `test-data/real-screenshot.jxr` 后 Worker 加载；元数据正确：`3840 x 2160 / RGBA 16-bit Half Float / scRGB (HDR)`。
- Convert All → ✓ Done，无 "WASM module not initialised"、无初始化失败 banner、Console 无错误。
- 下载 JPEG：`real-screenshot.jpg`，2,532,392 bytes，文件头 `FF D8 FF E0`，与本地基线完全一致。
- 隐私边界：Network 无任何上传请求（fetch 拦截记录为空），JXR 内容未离开浏览器。

### 15.5 大陆网络性能对照（2026-08-06，当前大陆网络，四川电信环境）

**Vercel `https://jxr2hdrjpg-web-app.vercel.app`**：DNS 正常（3-110ms），但 TCP connect **21.2s 超时**，9/9 请求全部失败（status=000）。与 2026-08-05 记录一致（Vercel 边缘域名在本大陆网络不可达）。

**Cloudflare Pages `https://jxr2hdrjpg-web-app-direct.pages.dev`**：9/9 成功，全部经 **LAX（洛杉矶）PoP**。

| 指标 | Vercel | Cloudflare Pages |
| --- | --- | --- |
| DNS | 正常 3-110ms | 正常 4-213ms |
| HTTP 成功率 | **0/9（21s TCP 超时）** | 9/9 |
| TCP/TLS | 无法建立 | connect 0.39-0.87s，TLS 0.59-2.45s |
| TTFB `/` | — | 0.87-2.69s（热缓存 ~0.87s） |
| TTFB `/converter.js` | — | 1.11-1.43s |
| TTFB `/converter.wasm` | — | 0.91-1.90s |
| Total `/converter.wasm`（1,094,640 B） | — | 4.70-8.32s（跨境带宽约 150-230 KB/s） |
| PoP | — | LAX（洛杉矶） |
| 浏览器首屏 TTFB（同环境） | 249ms | 430ms（热缓存） |
| 浏览器端转换总耗时（含 WASM 下载+初始化+CPU） | 3552ms | 3567ms（差异 ~15ms，CPU 为主） |

### 15.6 结论与边界

- 在本次已测大陆网络（四川电信）下：**Vercel 不可达，免费 Cloudflare Pages 可达**（TTFB ~0.85s），可作为免费的大陆可达性备用入口；但 Pages 被调度到 **LAX（洛杉矶）**，1.1 MB WASM 跨境下载需 5-8s，且无 SLA、无大陆节点、路由随运营商/时段变化，**不能视为稳定大陆加速**。
- 转换耗时主要来自浏览器本地 CPU（分析 ~0.3s + 转换 ~2s），网络差异只影响 WASM/JS 下载，两个入口浏览器端总耗时几乎相同。
- 未覆盖联通/移动/晚高峰；如需更完整结论需补充测试。
- 未接入自定义域名（用户未提供域名，且免费 Pages 自定义域名同样无大陆节点）。

### 15.7 回滚

- Pages：Dashboard → Workers & Pages → `jxr2hdrjpg-web-app-direct` → Deployments → 选择成功生产部署 → Rollback。
- Vercel 原入口未做任何改动，不受影响。
- 不使用 `git reset --hard`/`git checkout --` 回滚云端部署。

### 15.8 首次执行结束时的未提交改动（历史，现已入库）

- 新增：`public/_headers`（Pages 缓存头）、README 的 Cloudflare 对照入口段落、本文执行记录。
- 用户原有未提交改动（README 大陆调研链接、docs/mainland-access-research.md）未被触碰。

## 14. 最终交付格式

执行完成后向用户报告：

1. 修改了哪些本地文件，为什么。
2. Cloudflare Pages 项目名、生产 URL、部署 commit 和状态。
3. 本地构建与在线 HTTP 验收结果。
4. 真实 JXR 在线转换结果和隐私检查。
5. Pages 与 Vercel 在已测大陆网络下的原始性能数据和结论边界。
6. 是否接入自定义域名；若没有，缺少什么前置条件。
7. 回滚方式和剩余风险。

不要只说“部署成功”。必须说明 `converter.wasm`、真实转换、大陆网络和用户文件不上传四项是否分别通过。

## 16. 执行记录（2026-08-07 后续计划执行，来自 docs/cloudflare-pages-followup-plan.md）

### 16.1 执行模式说明

- 用户不在场，按授权指示自主执行；所有改动可回退（见 §16.7）。
- 本次执行时点是凌晨（01:00-02:00），网络为四川电信，属"白天+凌晨"样本，**未覆盖**联通/移动与晚高峰。

### 16.2 已提交并推送（Phase 1 完成）

- commit `d9878e5` `feat(cf): Cloudflare Pages 部署配置、部署脚本与交接/验收记录`：`public/_headers`、`README.md`、`docs/cloudflare-pages-deployment-plan.md`、`docs/cloudflare-pages-followup-plan.md`、`docs/mainland-access-research.md`、`scripts/deploy-pages.ps1`（计划列 5 项 + 交接计划本身，保证换机 clone 文档完整）。
- commit `f88bfc6` `ci: 添加在线入口定时探测 workflow（每 6 小时，海外视角故障预警）`：`.github/workflows/check-deploy.yml`。
- 大陆网络推送技巧：github.com DNS 被解析到被干扰 IP（20.205.243.166）时直连超时，用 `git -c http.curloptResolve="github.com:443:<可达IP>" push` 绕过（本次用 20.27.177.113，实测可达；140.82.116.3 亦可）。

### 16.3 Git-integrated Pages 项目（Phase 2）——初始阻塞，后由用户完成

- 创建 Git 集成项目必须由用户在浏览器完成 Cloudflare↔GitHub App 授权，本次用户不在场，**首次会话未创建**；按计划 §5.4 处置：保留 Direct Upload 为唯一模式。
- **2026-08-07 用户在 Cloudflare Dashboard 手动完成授权并创建**：项目 `jxr2hdrjpg-web-app`（Git 集成，main 分支），生产 URL `https://jxr2hdrjpg-web-app.autoai233.workers.dev/`。
- ⚠️ **重要：Git 集成项目只有 `*.workers.dev` 域名，没有 `*.pages.dev` 域名**（`jxr2hdrjpg-web-app.pages.dev` 实测 NXDOMAIN）。而 **workers.dev 域名在大陆 DNS 被污染**（见 §16.8），大陆普通用户不可达。

### 16.8 补充：workers.dev 域名大陆 DNS 污染发现（2026-08-07，后续会话）

背景：用户创建 Git 集成项目后，生产 URL 变为 `https://jxr2hdrjpg-web-app.autoai233.workers.dev/`，比 Direct 项目的 `jxr2hdrjpg-web-app-direct.pages.dev` 更难记，且实测大陆不可达。诊断结论：

| 验证项 | 结果 |
| --- | --- |
| 本机 nslookup（路由器 DNS） | `54.89.135.129`（AWS，非 CF）+ IPv6 `2a03:2880:…:face:b00c`（Facebook）——**污染** |
| 阿里 DoH `dns.alidns.com` | `157.240.10.41`（Facebook）——**污染** |
| 腾讯 DoH `doh.pub` | `104.21.92.80` / `172.67.190.69`（真实 Cloudflare anycast）——**未被污染** |
| 本机 curl（5 路径：`/`、`/index.html`、`/converter.js`、`/converter.wasm`、`/assets/*`） | 全部 `status=000`，TCP 21.2s 超时 |
| DevTools MCP 浏览器（Edge 开启 DoH） | 可访问：标题 JXR2UltraHDR Converter，资源 index-BVwcRJ0a.js / index-CIWmmkYH.css / favicon.svg 加载正常；页面内 fetch 返回 `{status:200, contentType:text/html}` |

**结论**：

- `workers.dev` 域名（含账号子域）在大陆 DNS 被污染（多级 DNS 返回 Facebook/AWS IP），普通用户（未开 DoH）**无法访问** Git 集成项目；已开启 DoH 的浏览器可正常访问，应用本身无故障。
- 对比 Direct 项目的 `pages.dev` 域名实测大陆可达（LAX/HKG PoP），**不受污染影响**。
- 若要在大陆分享，应使用 Direct 项目的 `jxr2hdrjpg-web-app-direct.pages.dev`，或为项目绑定自定义域名（Cloudflare 解析可控，免费功能；域名注册 ¥10-80/年，境外服务器无需 ICP 备案）。
- Git 集成项目的完整 HTTP/哈希/魔数验收需在可达网络（DoH 浏览器）执行；本机 curl 结果不代表线上故障。

### 16.4 部署脚本验证 + 在线验收（Phase 3 完成，针对 Direct Upload 项目）

- `scripts/deploy-pages.ps1` 首次运行**通过**：build → `wrangler pages deploy`（新部署 `8769c47e`，7 files 无变化仅重新上传 `_headers`）→ 60s 传播等待 → HTTP 验收 3/3 200 → WASM 哈希/魔数一致。
- 线上 `/`、`/converter.js`、`/converter.wasm` 均 200；`application/wasm`；SHA-256 `6DD22379…` 与本地一致；魔数 `00 61 73 6D`。
- 浏览器真实转换（Pages Direct URL）复验通过：
  - 空页面首屏仅 `index.html` + `assets/*`（懒加载正常，无 converter.js/wasm 请求）。
  - 添加 `test-data/real-screenshot.jxr` → 元数据 `3840×2160 / RGBA 16-bit Half Float / scRGB (HDR)` → Convert All → ✓ Done，无 WASM 初始化错误，Console 零错误。
  - 下载 JPEG：`FF D8 FF E0`，2,532,392 B，与本地基线一致。
  - 隐私边界：无任何外部域请求，JXR 未离开浏览器。
- 浏览器自动化备注：集成浏览器点击按钮不稳定，`setInputFiles` 直写隐藏 input + DOM click 派发可绕过；下载事件不触发时用 blob URL fetch 验证内容。

### 16.5 大陆网络测量（Phase 4 部分完成，电信 + 凌晨 01:00-02:00）

**Cloudflare Pages `https://jxr2hdrjpg-web-app-direct.pages.dev`**：9/9 成功，全 LAX（洛杉矶）PoP。

| 路径 | TTFB | Total | Cache-Control |
| --- | --- | --- | --- |
| `/` | 0.84-1.32s（热缓存 ~0.84-0.87s） | 同 TTFB | max-age=0, must-revalidate |
| `/converter.js` | 0.85-1.10s | 1.06-1.35s | max-age=86400, must-revalidate |
| `/converter.wasm` | 0.85-0.88s | **5.98-16.76s**（1.09 MB 跨境） | max-age=86400, must-revalidate |

**Vercel `https://jxr2hdrjpg-web-app.vercel.app`**：**0/9 成功**，全部 DNS 正常但 TCP connect 21.2s 超时（status=000）。集成浏览器同步验证 `ERR_CONNECTION_TIMED_OUT`。与 2026-08-06 记录一致（curl 超时）；但与 08-06 浏览器 249ms 可访问的记录对比，进一步证实"大陆到 Vercel 可达性随时间/路径剧烈波动"。

### 16.6 结论与边界（更新）

- 与首版记录一致：免费 Pages 在本已测网络（四川电信、凌晨）可达（TTFB ~0.85s），但全 LAX PoP、无大陆节点、1.1 MB WASM 跨境下载 6-17s，**不是大陆 CDN，无 SLA**。
- 本次未覆盖联通/移动与晚高峰；该限制保留在历史结论边界中。2026-08-07 用户已决定不做全国网络质量或商业 SLA 验证，因此不再补测，见 §17。
- Vercel 不可达仅代表已测时段与路径；GHA 监控（海外视角）与后续大陆补测负责持续观察。

### 16.7 回滚与后续（2026-08-07 最终更新）

- 回滚 commit：`git revert d9878e5`（部署文档/脚本）、`git revert f88bfc6`（GHA 监控）。
- Git-integrated Pages 项目已创建并启用自动构建；GHA 海外探测已保留并运行。
- Git 入口完整验收已完成；联通/移动、晚高峰、自定义域名和大陆 CDN 任务均按用户决定关闭，不属于项目目标。
- Direct Upload 项目 `jxr2hdrjpg-web-app-direct` 保留作对照入口；Git 项目稳定后再决定去留。

## 17. Git 集成入口最终验收与范围收口（2026-08-07）

用户开启 VPN 后，集成浏览器可正常访问 `https://jxr2hdrjpg-web-app.autoai233.workers.dev/`。PowerShell 系统 DNS 仍解析到污染地址并超时，说明 VPN/安全 DNS 仅接管浏览器路径；这不影响线上部署有效性。

验收结果：

- `/`、`/index.html`、`/converter.js`、`/converter.wasm` 全部 HTTP 200，`CF-RAY` 为 HKG。
- HTML 使用 `max-age=0, must-revalidate`；固定名 JS/WASM 使用一天 `must-revalidate`；hash JS 使用一年 `immutable`。
- `converter.wasm` 为 `application/wasm`、1,094,640 B，SHA-256 与本地同为 `6DD22379F4330EB295367A11A1D246B588506091A7D99D47448714A91343455B`，魔数 `00 61 73 6D`。
- `real-screenshot.jxr` 元数据正确，转换达到 `✓ Done`；应用运行路径验证通过。

最终范围：本项目验证个人开发者免费在线部署，不承诺全国、多运营商或晚高峰 SLA。因此不再执行联通/移动补测，不购买/绑定自定义域名，并因 Cloudflare Pages 已在大陆网络实际可访问而放弃大陆 CDN、对象存储和 ICP 相关任务。部署待办全部关闭。