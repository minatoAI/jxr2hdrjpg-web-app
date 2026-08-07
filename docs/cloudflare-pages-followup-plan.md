# Cloudflare Pages 部署完善完成记录

> 本文是 `docs/cloudflare-pages-deployment-plan.md`（首次部署）的后续完成记录。部署、验收和文档收尾均已完成；后续只需进行正常发布维护，不要重新创建项目或重复执行历史 Phase。
>
> 编写日期：2026-08-07。执行时以控制台与官方文档为准。

## 0.1 当前状态（2026-08-07）

- ✅ Phase 1（提交推送）：完成。commit `d9878e5` + `f88bfc6` + `b03c770` 已推送到 `main`。
- ✅ Phase 2（Git 集成项目）：**用户已在浏览器完成 Cloudflare↔GitHub 授权并创建**。项目 `jxr2hdrjpg-web-app`，生产 URL `https://jxr2hdrjpg-web-app.autoai233.workers.dev/`。
  - ⚠️ **重要变更**：Git 集成项目**只有 `*.workers.dev` 域名，没有 `*.pages.dev` 域名**（`jxr2hdrjpg-web-app.pages.dev` 实测 NXDOMAIN）。
  - ⚠️ **workers.dev 域名在大陆 DNS 被污染**（本机路由器 + 阿里 DoH 解析到 Facebook/AWS IP，腾讯 DoH 才是真实 Cloudflare IP；本机 curl 5 路径全超时，开 DoH 的浏览器可访问且应用正常）。详见 `docs/cloudflare-pages-deployment-plan.md` §16.8 与 `docs/cloudflare-pages-experience.md` §2。
  - 大陆分享请使用 Direct 项目 `jxr2hdrjpg-web-app-direct.pages.dev`（pages.dev 实测不受污染）。
- ✅ Phase 3（Git 项目验收）：完成。2026-08-07 在用户开启 VPN 后通过浏览器可达路径验收：关键路径全部 200，缓存头正确，WASM 哈希/魔数与本地一致，真实 JXR 元数据分析及转换达到 `Done`。
- ⏭️ Phase 4（多运营商补测）：按用户决定关闭。项目目标是验证个人开发者可用的免费在线部署，不需要形成全国、多运营商或晚高峰 SLA 结论。
- ✅ Phase 5（监控与文档）：GHA 海外探测已启用（`f88bfc6`）；README 已补充 Vercel、Cloudflare Git 和 Direct Upload 的部署及验收步骤。
- 📄 新文档 `docs/cloudflare-pages-experience.md`：部署全过程重要经验总结，维护时优先阅读。

范围决策：不购买或绑定自定义域名；已有大陆网络实测已满足本项目的免费部署验证目标，因此不再推进大陆 CDN、对象存储、ICP 备案和额外运营商/时段测试。当前无部署待办。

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

首次部署遗留问题及当前处置：

1. ✅ **部署模式**：保留 Direct Upload 项目，并另建 Git-integrated 项目；两者按 Cloudflare 限制独立维护。
2. ✅ **配置入库**：`public/_headers`、README、部署文档和 `scripts/deploy-pages.ps1` 已提交并推送。
3. ✅ **传播期处理**：Direct Upload 脚本固定等待 60 秒后再验收；已实测可避开首次 522 传播窗口。
4. ⏭️ **测量覆盖**：四川电信和 VPN 浏览器可达路径已满足项目目标；联通/移动及晚高峰样本按范围决策不再采集。
5. ✅ **Vercel 结论边界**：已改为“按网络与时段波动”，不再使用永久可达或永久不可达的绝对表述。
6. ✅ **转换耗时结论**：仅表述转换以本地 CPU 为主，不比较 15ms 的单次样本差异。
7. ✅ **自动化**：Direct Upload 脚本已验证；Git 项目由 push 自动构建；GHA 每 6 小时进行海外视角故障探测。

执行要求：

1. 先阅读本文、`docs/cloudflare-pages-deployment-plan.md`（§15-16 执行记录）和 `docs/cloudflare-pages-experience.md`，然后运行 `git status --short` 确认工作树。
2. 保留用户未提交改动，不得撤销、覆盖或顺手重写。
3. 两个 Cloudflare 项目均已存在；不要重复创建，也不要尝试转换项目模式。
4. Cloudflare/GitHub 登录、授权、账号选择必须由用户在浏览器完成；不要请求或读取用户密码、令牌。
5. 不要添加 Pages Functions、Workers、R2、上传 API、数据库。用户 JXR 必须继续只在浏览器内处理。
6. 不要添加通配 SPA 重写。
7. 代码或部署配置修改后至少执行 `npm run build`、检查 `dist` 完整性，并完成受影响入口的 HTTP 与真实转换验收；纯文档状态更新只需文档检查和本地构建。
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

## 2. 最终完成度

已完成：

- [x] 关键配置、部署脚本和执行记录已提交并推送到 `main`。
- [x] Git-integrated 项目使用 `main`、`npm run build` 和 `dist`，push 自动构建已生效。
- [x] Direct Upload 项目的 HTTP、MIME、WASM 哈希/魔数、缓存头和真实 JXR 转换验收通过。
- [x] Git-integrated 项目的 HTTP、MIME、缓存头、WASM 哈希/魔数和真实 JXR 转换验收通过。
- [x] `scripts/deploy-pages.ps1` 已在本机完整运行通过。
- [x] 执行记录、结论边界与回滚路径已写入 §15-16 和经验总结。
- [x] 联通/移动、晚高峰、自定义域名和大陆 CDN 项目已完成范围决策并关闭，不作为本项目完成条件。

**结论：本计划已完成，无剩余部署待办。**

## 3. Phase 1：提交并推送配置（已完成，保留记录）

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

## 4. Phase 2：创建 Git-integrated Pages 项目（已完成，保留记录）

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

## 5. Phase 3：Git 集成项目在线验收（已完成）

2026-08-07 最终验收记录：

| 路径 | 状态 | Content-Type | Cache-Control |
| --- | --- | --- | --- |
| `/`、`/index.html` | 200 | `text/html` | `public, max-age=0, must-revalidate` |
| `/converter.js` | 200 | `text/javascript` | `public, max-age=86400, must-revalidate` |
| `/converter.wasm` | 200 | `application/wasm` | `public, max-age=86400, must-revalidate` |
| `/assets/index-BVwcRJ0a.js` | 200 | `text/javascript` | `public, max-age=31536000, immutable` |

- 浏览器可达路径经 HKG PoP；WASM 为 1,094,640 B。
- 线上与本地 SHA-256 均为 `6DD22379F4330EB295367A11A1D246B588506091A7D99D47448714A91343455B`，魔数为 `00 61 73 6D`。
- `real-screenshot.jxr` 元数据为 `3840×2160 / RGBA 16-bit Half Float / scRGB (HDR)`，转换状态达到 `✓ Done`。
- 系统 PowerShell DNS 仍可能返回污染地址并超时；浏览器 VPN/安全 DNS 路径可正常访问。这是本机分流差异，不是部署故障。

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

## 6. Phase 4：大陆网络多运营商/多时段补测（不执行）

2026-08-07 用户决定不执行本 Phase。原因是项目目标仅为验证个人开发者可使用免费平台完成在线部署和实际访问，不承诺全国网络质量或商业 SLA。以下矩阵保留为未来若目标变化时的参考，不属于当前待办。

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

## 7. Phase 5：监控与文档收尾（已完成）

### 7.1 GitHub Actions 定时监控（已启用）

仓库已添加 `.github/workflows/check-deploy.yml`（commit `f88bfc6`）：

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

## 9. 最终范围决策

| 事项 | 决策 |
| --- | --- |
| 联通/移动网络补测 | 不执行；超出免费部署验证目标 |
| 晚高峰补测 | 不执行；不以商业 SLA 为目标 |
| Git 项目自定义域名 | 不执行；避免域名购买等额外成本 |
| 大陆 CDN / 对象存储 / ICP | 不执行；Cloudflare Pages 已在大陆网络实际可访问 |

Direct Upload 项目和脚本继续保留，作为 `pages.dev` 可达入口与手动发布通道。Git-integrated 项目继续承担 push 自动构建验证；Vercel 保持主生产入口。
