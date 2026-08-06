# Cloudflare Pages 部署完善执行计划（后续交接）

> 用途：将本文完整交给新会话执行。本文是 `docs/cloudflare-pages-deployment-plan.md`（首次部署，已完成）的后续计划，目标是修复首次部署遗留的架构性问题和测量缺口。
>
> 编写日期：2026-08-07。执行时以控制台与官方文档为准。

## 0.1 执行状态更新（2026-08-07 晚，用户已创建 Git 项目后）

- ✅ Phase 1（提交推送）：完成。commit `d9878e5` + `f88bfc6` + `b03c770` 已推送到 `main`。
- ✅ Phase 2（Git 集成项目）：**用户已在浏览器完成 Cloudflare↔GitHub 授权并创建**。项目 `jxr2hdrjpg-web-app`，生产 URL `https://jxr2hdrjpg-web-app.autoai233.workers.dev/`。
  - ⚠️ **重要变更**：Git 集成项目**只有 `*.workers.dev` 域名，没有 `*.pages.dev` 域名**（`jxr2hdrjpg-web-app.pages.dev` 实测 NXDOMAIN）。
  - ⚠️ **workers.dev 域名在大陆 DNS 被污染**（本机路由器 + 阿里 DoH 解析到 Facebook/AWS IP，腾讯 DoH 才是真实 Cloudflare IP；本机 curl 5 路径全超时，开 DoH 的浏览器可访问且应用正常）。详见 `docs/cloudflare-pages-deployment-plan.md` §16.8 与 `docs/cloudflare-pages-experience.md` §2。
  - 大陆分享请使用 Direct 项目 `jxr2hdrjpg-web-app-direct.pages.dev`（pages.dev 实测不受污染）。
- 🔄 Phase 3（Git 项目验收）：部分完成——MCP 浏览器（开 DoH）确认页面可访问、资源加载正常、页面内 fetch 200；WASM 哈希/魔数/`_headers` 完整验收需在可达网络执行（§5.1 的 curl 命令在本机对 workers.dev 不可用，需用 DoH 浏览器或海外网络）。
- 🔄 Phase 4（多运营商补测）：未完成，仍缺联通/移动 + 晚高峰（需用户设备）。
- 🔄 Phase 5：GHA 监控已启用（`f88bfc6`）；README 已更新三入口与污染警告；本文已追加本状态段。
- 📄 新文档 `docs/cloudflare-pages-experience.md`：部署全过程重要经验总结，维护时优先阅读。

## 0. 给新会话的执行指令

工作目录：

```text
E:\vscodehome\web-app-deploy-test\jxr2hdrjpg-web-app
```

背景：首次部署（2026-08-06）已完成并通过全部验收：

```text
Pages 项目:      jxr2hdrjpg-web-app-direct（Direct Upload 模式）
生产 URL:        https://jxr2hdrjpg-web-app-direct.pages.dev
部署:            51664f1b（7 files + _headers）
WASM SHA-256:    6DD22379F4330EB295367A11A1D246B588506091A7D99D47448714A91343455B
大陆实测:        Vercel 9/9 TCP 超时不可达；Pages 9/9 成功，PoP 全为 LAX（洛杉矶）
```

遗留问题（本次计划要解决的）：

1. **Direct Upload 模式无法升级为 Git integration**（Cloudflare 官方限制，项目显示 `Git Provider: No`）。每次更新需手动 `wrangler pages deploy`，没有 push → 自动构建。
2. **关键配置未入库**：`public/_headers`、`README.md` 改动、两个 docs 文档、`scripts/deploy-pages.ps1` 均未提交。仓库与线上部署内容不一致，换机 clone 构建会缺 `_headers`。
3. **首次部署后 522 传播期**：部署后 1-2 分钟边缘可能短暂 522，验收前必须等待。
4. **测量只覆盖单一网络（四川电信）、单一时段**：缺联通、移动、晚高峰数据。
5. **Vercel 可达性结论矛盾**：curl 9/9 TCP 21s 超时，但集成浏览器同环境 TTFB 249ms 可访问。说明大陆到 Vercel 可达性随时间/路径剧烈波动，任何单次测量不能作为"永远不可达"或"稳定可达"的证据。
6. **转换耗时对比无统计意义**：3552ms vs 3567ms 为单次样本，15ms 差异在噪声内。只能结论"转换以本地 CPU 为主，与网络无关"，不能说哪个入口转换更快。
7. **无自动化部署/监控**：已创建 `scripts/deploy-pages.ps1`（未验证），无持续监控。

执行要求：

1. 先阅读本文、`docs/cloudflare-pages-deployment-plan.md`（§15 执行记录）、`docs/mainland-access-research.md`，然后运行 `git status --short` 确认工作树。
2. 工作树含用户未提交改动，**不得撤销、覆盖或顺手重写**。提交动作必须经用户明确授权（见 Phase 1）。
3. 优先创建 **Git-integrated Pages 项目**（Phase 2）。若 GitHub 授权无法完成，保留 Direct Upload 项目并记录阻塞原因，不要混合模式。
4. Cloudflare/GitHub 登录、授权、账号选择必须由用户在浏览器完成；不要请求或读取用户密码、令牌。
5. 不要添加 Pages Functions、Workers、R2、上传 API、数据库。用户 JXR 必须继续只在浏览器内处理。
6. 不要添加通配 SPA 重写。
7. 修改后至少执行 `npm run build`、检查 `dist` 完整性、完成在线 HTTP 与真实转换验收。
8. 免费 Pages 不是大陆 CDN。最终表述必须基于实测数据，注明网络、时段和样本量。

## 1. 当前事实盘点（2026-08-07 确认）

| 项目 | 状态 |
| --- | --- |
| Git 分支/远端 | `main` / `minatoAI/jxr2hdrjpg-web-app`（HEAD 已推进：`b03c770`，含部署配置与执行记录） |
| 未提交改动 | 无（`public/_headers`、README、docs、脚本均已提交推送） |
| `public/_headers` | 存在且已入库，Vite 会复制到 `dist/_headers`，云端构建产物含它 |
| `scripts/deploy-pages.ps1` | 已运行验证通过（build + deploy + 60s 等待 + HTTP/哈希/魔数验收；部署 `8769c47e`） |
| Pages 项目 1 | `jxr2hdrjpg-web-app-direct`（Direct Upload，`Git Provider: No`，大陆可达对照入口） |
| Pages 项目 2 | `jxr2hdrjpg-web-app`（**Git 集成，用户 2026-08-07 创建**；URL `https://jxr2hdrjpg-web-app.autoai233.workers.dev/`；⚠️ workers.dev 大陆 DNS 污染） |
| wrangler 账号 | `autoai233@gmail.com`，Account ID `f72eb4995b4129225c4761434d61b733` |
| 本地 WASM | `dist/converter.wasm` 1,094,640 B，SHA-256 `6DD22379…`，魔数 `00 61 73 6D` |
| 构建命令 | `npm run build`（`tsc && vite build`），输出 `dist/` |
| 已知基线 | 真实转换：3840×2160 / RGBA 16-bit Half Float / scRGB (HDR)，JPEG 2,532,392 B，头 `FF D8 FF E0` |

## 2. 完成标准

以下条件全部满足才算本计划完成：

- 所有关键配置（`public/_headers`、部署脚本、docs 记录）已提交并推送到 `main`（需用户授权；若用户拒绝，记录原因并说明风险，不算完成）。
- Cloudflare Pages 项目为 **Git integration** 模式（生产分支 `main`，Build command `npm run build`，Output directory `dist`），push → 自动构建已实测一次。
- Git 集成项目部署成功后，在线 `/`、`/converter.js`、`/converter.wasm` 均 200；WASM `application/wasm`、魔数正确、哈希与本地一致；`_headers` 缓存规则生效（assets 1y immutable）。
- 在线真实 JXR 转换成功（元数据、Done、JPEG `FF D8`），Console 无错误，Network 无上传。
- 大陆网络补测覆盖至少 2 家运营商（电信 + 联通或移动）、至少 2 个时段（白天 + 晚高峰），每个入口每路径 ≥3 次，记录中位数、PoP、成功率。
- `scripts/deploy-pages.ps1` 在本机运行通过一次（针对 Direct Upload 项目；若已切换 Git integration 则标注"不再需要"，删除或归档前先确认）。
- 本文或 `docs/cloudflare-pages-deployment-plan.md` 追加本次执行记录（含测量数据、结论边界、回滚路径）。

## 3. Phase 1：提交并推送未提交改动（需用户授权）

### 3.1 先向用户确认授权

必须明确询问用户是否授权提交并推送。只提交以下 5 项，**不包含**任何其他文件：

```text
public/_headers
README.md
docs/cloudflare-pages-deployment-plan.md
docs/mainland-access-research.md
scripts/deploy-pages.ps1
```

若用户授权：

```powershell
Set-Location 'E:\vscodehome\web-app-deploy-test\jxr2hdrjpg-web-app'
git add public/_headers README.md docs/cloudflare-pages-deployment-plan.md docs/mainland-access-research.md scripts/deploy-pages.ps1
git status --short   # 确认暂存区只含这 5 项
git commit -m "feat(cf): Cloudflare Pages 部署配置、部署脚本与验收记录"
git push origin main
```

若用户不授权：记录原因，明确告知后果（Git integration 云端构建将缺 `_headers`、仓库与线上不一致），并继续 Phase 2 的调研/准备部分（不实际创建项目）。

### 3.2 提交前验证

推送前确保本地构建通过且 `dist/_headers` 存在：

```powershell
npm run build
Test-Path .\dist\_headers
```

## 4. Phase 2：创建 Git-integrated Pages 项目（需用户在浏览器操作）

### 4.1 前置条件

- Phase 1 提交推送完成（Git integration 云端构建需要 `public/_headers` 在 commit 中）。
- 用户可登录 Cloudflare（账号 `autoai233@gmail.com`）并对 `minatoAI/jxr2hdrjpg-web-app` 有授权权限。

### 4.2 用户浏览器操作（执行者引导）

```text
Cloudflare Dashboard
  -> Workers & Pages
  -> Create application
  -> Pages
  -> Connect to Git
  -> GitHub（安装/授权 Cloudflare GitHub App，允许 minatoAI/jxr2hdrjpg-web-app）
```

选择仓库 `minatoAI/jxr2hdrjpg-web-app`，项目名建议：

```text
jxr2hdrjpg-web-app
```

> 若被占用，让 Cloudflare 生成或选清晰新名并记录。**不要删除同名未知项目**，不要动 `jxr2hdrjpg-web-app-direct`。

构建设置：

| 设置 | 值 |
| --- | --- |
| Production branch | `main` |
| Framework preset | React (Vite) 或 Vite |
| Root directory | 留空或 `/` |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Deploy command | 不需要 |
| Functions | 不需要 |
| 环境变量 | 不需要；若 Node 版本不明确设 `NODE_VERSION=22` |

### 4.3 保存后验证

1. 检查构建日志：`npm install/npm ci` → `tsc` → `vite build` → 上传成功。
2. 记录：项目名、生产 URL、Deployment URL、Git commit SHA、构建耗时、状态。
3. 首次部署后**等待 60-120 秒**再验收（避开 522 传播期）。

### 4.4 模式边界

- Git-integrated 项目不能转成 Direct Upload，反之亦然；两者可并存（对照/迁移期）。
- 迁移完成后决定 `jxr2hdrjpg-web-app-direct` 的去留：保留作对照入口或停用；**不删除**直到新项目稳定运行一段时间（至少一次真实转换验收）。

## 5. Phase 3：Git 集成项目在线验收

### 5.1 HTTP 验收

```powershell
$origin = 'https://<new-project>.pages.dev'   # 替换为实际域名
foreach ($path in @('/', '/index.html', '/converter.js', '/converter.wasm')) {
  curl.exe -sS -L -D - -o NUL -w "status=%{http_code} ttfb=%{time_starttransfer}s`n" --max-time 40 "$origin$path"
}
```

要求：

| URL | 预期 |
| --- | --- |
| `/`、`/index.html` | 200，HTML，`Cache-Control: public, max-age=0, must-revalidate` |
| `/converter.js` | 200，`application/javascript`，`max-age=86400, must-revalidate` |
| `/converter.wasm` | 200，**`application/wasm`**，`max-age=86400, must-revalidate` |
| `/assets/<hash>` | 200，**`max-age=31536000, immutable`** |

WASM 完整性：

```powershell
$tempWasm = Join-Path $env:TEMP 'cf-git-converter.wasm'
curl.exe -sS -L "$origin/converter.wasm" -o $tempWasm
Get-FileHash .\dist\converter.wasm -Algorithm SHA256
Get-FileHash $tempWasm -Algorithm SHA256   # 必须与本地一致（6DD22379…）
$bytes = [System.IO.File]::ReadAllBytes($tempWasm)
($bytes[0..3] | ForEach-Object { $_.ToString('X2') }) -join ' '   # 00 61 73 6D
```

记录每个响应的 `CF-RAY`（PoP）、`CF-Cache-Status`（如有）、`Cache-Control`、`Content-Encoding`。

### 5.2 浏览器真实转换验收

用浏览器自动化（或引导用户手动）：

1. 空页面：仅 HTML + `assets/*`，**不下载** `converter.js/wasm`；Console 无错误。
2. 添加 `test-data/real-screenshot.jxr`（若不存在，从工作区原始 JXR 复制到 `.gitignore` 排除的 `test-data/`，不提交）。
3. 元数据正确（3840×2160 / RGBA 16-bit Half Float / scRGB (HDR)）；Convert All → ✓ Done；无 "WASM module not initialised"；无初始化失败 banner。
4. 下载 JPEG：文件头 `FF D8`，大小接近 2,532,392 B。
5. Network 检查：无上传请求（Fetch/XHR 无 JXR 内容），隐私边界保持。

### 5.3 验证 push → 自动构建

- 若 Phase 1 已推送，确认该次推送触发了自动构建（构建日志有对应 commit）。
- 可选：让用户再做一次空提交或小改动推送，实测自动构建链路（需用户授权）。

### 5.4 部署脚本处置

- `scripts/deploy-pages.ps1` 针对 Direct Upload 项目。若 Git integration 已稳定，在 README/文档中标注"Direct Upload 项目已归档，脚本保留供直接上传场景使用，Git 集成项目无需运行"。
- 若用户选择保留 Direct Upload 作为唯一模式（拒绝 Git integration），则在本机运行一次脚本验证其可用性：

```powershell
powershell -ExecutionPolicy Bypass -File scripts/deploy-pages.ps1
```

## 6. Phase 4：大陆网络多运营商/多时段补测

### 6.1 入口

```text
Vercel:      https://jxr2hdrjpg-web-app.vercel.app
Pages(Git):  https://jxr2hdrjpg-web-app.autoai233.workers.dev   ⚠️ workers.dev 大陆 DNS 污染，本机 curl 不可达；测大陆可达性请用 DoH 浏览器或海外网络
Pages(Direct 对照, 如保留): https://jxr2hdrjpg-web-app-direct.pages.dev
```

### 6.2 测量矩阵

每个入口 × 每个路径（`/`、`/converter.js`、`/converter.wasm`）≥3 次，记录：

| 字段 | 说明 |
| --- | --- |
| DNS / TCP / TLS | curl 计时段 |
| TTFB | `time_starttransfer` |
| Total | `time_total`，区分冷/热缓存 |
| HTTP 成功率 | n/m |
| PoP | `CF-RAY` 尾部；Vercel 记录响应头（如 `x-vercel-id`） |
| 下载大小 | 确认内容完整 |

覆盖要求（尽力而为，记录实际覆盖）：

- 运营商：电信（当前基线）+ 至少联通或移动（手机热点即可）
- 时段：白天 + 晚高峰（19:00-23:00）各一次
- 固定宽带 + 手机热点各一次（如条件允许）

### 6.3 结论规则（沿用首版计划）

- 只表述"在已测网络和时段"，不推广为全国结论。
- 若 Pages 与 Vercel 结果差异大（如 Vercel 超时、Pages 可达），保留 Pages 为免费备用入口，但明确不是有 SLA 的大陆 CDN。
- 若三家运营商差异大：不做单一默认大陆入口，继续推进备案域名 + 国内 CDN（见 `docs/mainland-access-research.md`）。
- 转换耗时与网络下载分开报告；CDN 不改变本地 CPU 转换时间。

## 7. Phase 5：监控与文档收尾（可选，需用户确认）

### 7.1 可选：GitHub Actions 定时监控

在仓库添加 `.github/workflows/check-deploy.yml`（需用户同意新增 CI 文件）：

- cron 每 4-6 小时 curl 两个入口的 `/` 与 `/converter.wasm`，记录状态码与 TTFB。
- 失败时 Issue 或 workflow 失败通知。
- 注意：GHA 出口在美国，测的是"海外视角"可达性，不能代替大陆实测；标注用途为故障预警而非大陆监控。

### 7.2 文档收尾

- 在 `docs/cloudflare-pages-deployment-plan.md` 追加 §16 执行记录：Git 项目名/URL/commit、验收结果、补测数据、结论边界。
- README 在线试用区更新：Git 集成 URL 替代或并列 Direct URL；保留 Vercel 链接；不把 Pages 标注为"中国大陆 CDN"。
- 更新 `/memories/repo/mainland-access.md`（若在可写环境）记录最终状态。

## 8. 回滚与风险

- 新 Git 项目出问题：Dashboard → 项目 → Deployments → Rollback to 上一成功生产部署；`jxr2hdrjpg-web-app-direct` 仍是可用对照。
- 仅自定义域名失败：移除 Pages 自定义域关联与 CNAME（本计划未涉及自定义域名）。
- Vercel 原入口全程不动。
- 不使用 `git reset --hard` / `git checkout --` 回滚云端部署。
- 已知风险：`converter.js/wasm` 固定文件名 + 1 天缓存，更新 WASM 后旧版最多残留 1 天；`assets/*` 一年 immutable 依赖内容 hash，正常。

## 9. 交接清单（哪些必须用户在场）

| 事项 | 谁操作 | 预计耗时 |
| --- | --- | --- |
| 授权 git 提交推送（Phase 1） | 用户授权，执行者可代做 | 5 分钟 |
| Cloudflare Dashboard 连接 GitHub、创建 Git 项目（Phase 2） | 用户在浏览器完成，执行者引导 | 10 分钟 |
| GitHub App 授权 / 仓库选择 | 用户 | 含在上项 |
| 联通/移动网络补测（Phase 4） | 用户提供设备，执行者提供脚本/指引 | 10-20 分钟 |
| 是否新增 GHA 监控（Phase 5.1） | 用户决策 | — |

执行者可独立完成：Phase 3（验收）、Phase 4 中当前网络部分的测量与分析、Phase 5.2 文档收尾、脚本验证（若保留 Direct Upload）。
