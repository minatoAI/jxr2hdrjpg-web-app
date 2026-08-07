# Cloudflare Pages 部署经验总结（2026-08-06 → 08-07）

> 本文是 Cloudflare Pages 部署全过程（含大陆网络实测）的重要经验总结，供后续会话/维护直接取用。
> 详细执行记录见 `docs/cloudflare-pages-deployment-plan.md`（§15 首次部署、§16 后续执行）与 `docs/cloudflare-pages-followup-plan.md`（交接计划）。
> 本文只写"踩坑与结论"，不重复完整操作步骤。

## 1. 当前部署格局（2026-08-07 状态）

| 入口 | 项目模式 | URL | 大陆可达性（四川电信实测） |
| --- | --- | --- | --- |
| Vercel | Git 集成（原生产） | `https://jxr2hdrjpg-web-app.vercel.app` | 波动极大：curl 9/9 TCP 21s 超时，但浏览器同环境 249-501ms 可访问；以分钟级波动 |
| Cloudflare Pages（Direct） | Direct Upload（wrangler CLI） | `https://jxr2hdrjpg-web-app-direct.pages.dev` | 实测可达（9/9 成功，PoP LAX/HKG），TTFB ~0.85s，WASM 1.1MB 跨境 5-17s |
| Cloudflare Pages（Git） | Git 集成（用户新建） | `https://jxr2hdrjpg-web-app.autoai233.workers.dev` | **DNS 污染不可达**（见 §2） |

## 2. workers.dev 域名在大陆被 DNS 污染（最重要教训）

Git 集成 Pages 项目**只有 `*.workers.dev` 域名，没有 `*.pages.dev` 域名**（`jxr2hdrjpg-web-app.pages.dev` 实测 NXDOMAIN）。

而 `workers.dev`（含账号子域）在大陆 DNS 被污染：

| 验证来源 | 解析结果 | 判定 |
| --- | --- | --- |
| 本机路由器 DNS | `54.89.135.129`（AWS）+ IPv6 `2a03:2880:…:face:b00c`（Facebook） | ❌ 污染 |
| 阿里 DoH `dns.alidns.com` | `157.240.10.41`（Facebook） | ❌ 污染 |
| 腾讯 DoH `doh.pub` | `104.21.92.80` / `172.67.190.69`（真实 Cloudflare anycast） | ✅ 真实 |
| 本机 curl（5 路径） | 全部 `status=000`，TCP 21.2s 超时 | ❌ 不可达 |
| 开 DoH 的浏览器（Edge） | 页面 200，资源/转换正常 | ✅ 应用无故障 |

**结论与行动**：

- **是"域名被墙"不是"服务被墙"**：应用本身正常，普通用户（未开 DoH）访问不了。
- **大陆分享不能用 workers.dev**：分享链接用 Direct 项目的 `jxr2hdrjpg-web-app-direct.pages.dev`（pages.dev 实测不受污染），或绑定自定义域名。
- **自定义域名是免费解法**：Pages 项目 → Custom domains 绑定自有域名（Cloudflare 功能免费；域名注册 ¥10-80/年；境外服务器无需 ICP 备案）。效果如 `https://jxr.example.com`，比 workers.dev 短且大陆可解析。
- 诊断技巧：多级 DNS 对比（本机 + 阿里 DoH + 腾讯 DoH），DoH 结果分歧即可确认污染；再配合开 DoH 的浏览器访问验证"服务本身正常"。

## 3. Direct Upload 操作要点

```powershell
npm run build                                    # tsc && vite build → dist/
wrangler pages deploy dist --branch main         # 一条命令上传
```

- **`public/_headers` 自动随 `dist/` 上传**，无需额外配置。缓存规则：`/` 和 `/index.html` max-age=0、`/assets/*` 1y immutable、`converter.js`/`converter.wasm` 1d must-revalidate。
- 项目名独立（`jxr2hdrjpg-web-app-direct`），可与 Git 集成项目并存作对照。
- **Direct Upload 不能升级为 Git integration**（官方限制）→ 要 push 自动构建必须另建 Git 集成项目。
- 维护脚本 `scripts/deploy-pages.ps1`（已实测通过）：build + deploy + 60s 等待 + HTTP/哈希/魔数验收一条命令。Git 集成项目稳定后该脚本仅用于 Direct 对照项目。
- **首次部署传播期**：部署后 1-2 分钟边缘可能 522（本次为香港边缘回源超时），约 1 分钟自愈。验收前必须等待，不要误判为故障。

## 4. Git 集成项目操作要点

- 创建必须用户在浏览器完成 Cloudflare↔GitHub App 授权（CLI 无法替代；自动化浏览器会被 Turnstile 真人验证拦截，见 §7）。
- 设置：项目名 `jxr2hdrjpg-web-app`、Production branch `main`、Build command `npm run build`、Output directory `dist`、无需 Functions/环境变量。
- 建好后 push → 自动构建；首次构建含 `_headers`（前提是 `public/_headers` 已入库，即 Phase 1 提交推送）。
- **产物域名是 `*.workers.dev` 而非 `*.pages.dev`**（见 §2），大陆不可达。
- 模式边界：Direct 与 Git 集成可并存；不要删除 Direct 项目直到新项目稳定（至少一次真实转换验收）。

## 5. 与 Vercel 对比（改进与差距，电信网络实测）

**Pages 的改进**：

| 维度 | Vercel | Cloudflare Pages |
| --- | --- | --- |
| 大陆可达性（电信实测） | 0/9 TCP 21.2s 超时（但波动，浏览器有时可访问） | 9/9 成功，TTFB ~0.85s |
| WASM Content-Type | 需 vercel.json 配置 | `application/wasm` 原生正确 |
| 缓存头配置 | vercel.json | `public/_headers` 文件，更直观 |
| 免费额度 | 100GB 带宽/月限额 | 无限带宽/请求（免费计划） |
| 边缘网络规模 | 较小 | 全球最大（PoP 覆盖广，实测出现过 HKG 边缘） |

**Pages 的差距**：

- 无大陆节点、无 SLA，PoP 会变（LAX→HKG），WASM 1.1MB 跨境下载 5-17s——**不是大陆 CDN**。
- Vercel Git 集成早已配好（push → ~34s 自动部署）；Pages Git 集成需用户浏览器授权。
- Vercel 监控/日志/分析更成熟；Vercel 并非永远不可达（存在 249ms/501ms 访问记录）——两个平台都是"波动"，只是 Pages 实测成功率高得多。

**结论**：免费 Pages 只能当"大陆可达性备用入口"，不能宣称"大陆加速"。

## 6. 测量方法论（避免重复踩坑）

1. **单点测量不可信，波动以分钟计**：curl 9/9 超时 vs 同环境浏览器 249ms 可访问；01:07 超时 vs 01:40 可访问。任何"可达/不可达"结论必须标注网络、运营商、时段、样本量（≥3 次，报中位数）。
2. **PoP 会漂移**：CF-RAY 从全 LAX 变成 HKG；路由随运营商/时段变化，单次 CF-RAY 不代表长期路径。
3. **结论边界规则**：只表述"在已测网络和时段"；若三家运营商差异大 → 不做单一默认大陆入口，推进备案域名 + 国内 CDN。
4. **转换耗时与网络下载分开报告**：转换以本地 CPU 为主（3552 vs 3567ms 单次样本差异 15ms 在噪声内），CDN 不改变转换时间，只影响 WASM/JS 下载。

## 7. 大陆网络工程技巧

- **GitHub push 绕 DNS**：github.com DNS 常被解析到被干扰 IP（20.205.243.166 超时），api.github.com/codeload 可达。用 `curl --resolve github.com:443:<候选IP>` 逐个测试，再 `git -c http.curloptResolve="github.com:443:<可达IP>" push origin main`。实测可用 IP：20.27.177.113、140.82.116.3、140.82.112.3。
- **DevTools MCP 用 Edge**：本机无 Chrome 只有 Edge → `%APPDATA%\Code - Insiders\User\mcp.json` 的 chrome-devtools-mcp args 加 `--executablePath "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"`（JSON 缩进是 tab，用 python venv 改），VS Code 自动重启 server 后全部工具可用；先备份。
- **Cloudflare 登录被 Turnstile 拦截**：自动化浏览器 `navigator.webdriver=true` 被风控识别，无法过真人验证——不是配置问题，必须用户在自己浏览器操作。
- **GHA 定时探测**（`.github/workflows/check-deploy.yml`，每 6h curl Pages/Vercel）：GHA 出口在美国，是"海外视角"故障预警，不能代替大陆实测；不需要可 `git revert f88bfc6`。

## 8. 验收标准（分层，缺一不可）

1. HTTP 状态：`/`、`/index.html`、`/converter.js`、`/converter.wasm`、`/assets/<hash>` 均 200。
2. Content-Type：wasm 必须 `application/wasm`；assets 必须 `max-age=31536000, immutable`。
3. 完整性：线上 WASM SHA-256 与本地一致（`6DD22379F4330EB295367A11A1D246B588506091A7D99D47448714A91343455B`）、魔数 `00 61 73 6D`。
4. 懒加载：空页面首屏仅 HTML + `assets/*`，不下载 converter.js/wasm；添加 JXR 后才下载。
5. 真实转换：`test-data/real-screenshot.jxr`（3840×2160 / RGBA 16-bit Half Float / scRGB (HDR)）→ 元数据正确 → Convert All → ✓ Done → 下载 JPEG 头 `FF D8`，2,532,392 B 与本地基线一致；Console 零错误。
6. 隐私边界：Network 无任何上传请求，JXR 内容不出浏览器。

## 9. 浏览器自动化技巧（有坑）

- 集成浏览器点击按钮不稳定 → `setInputFiles` 直写隐藏 input + DOM click 派发可绕过。
- 下载事件不触发 → 用 blob URL fetch 验证内容（`URL.createObjectURL` 后 fetch）。
- page.evaluate 内嵌长轮询与 Playwright evaluate 队列冲突会卡死 → 用单轮短轮询或 waitForFunction。
- page.route 能拦截 worker 的 fetch（可模拟 init 失败/慢网络）。

## 10. 最终状态与范围决策

- Git 集成项目已在 VPN/安全 DNS 浏览器路径完成完整验收：关键路径 200、缓存头正确、WASM 哈希和魔数一致、真实 JXR 转换达到 `Done`。
- 不执行联通/移动及晚高峰补测：项目目标是个人开发者免费在线部署验证，不是全国网络质量或商业 SLA 测试。
- 不购买或绑定自定义域名，避免额外成本；普通大陆 DNS 下继续优先分享 Direct 项目的 `pages.dev` 链接。
- 不推进大陆 CDN、对象存储和 ICP：已有大陆网络实际访问结果已满足本项目目标。

GHA 海外视角探测继续启用；Direct Upload 脚本、缓存头、懒加载以及 Direct/Git 两个入口的真实转换验收均已通过。当前无部署待办。

## 11. 回滚与安全底线

- 回滚 commit：`git revert d9878e5`（部署文档/脚本）、`git revert f88bfc6`（GHA 监控）。
- Pages 部署回滚：Dashboard → Workers & Pages → 项目 → Deployments → Rollback。
- 不使用 `git reset --hard` / `git checkout --` 回滚云端部署。
- Vercel 原入口全程未动。
- 已知风险：`converter.js/wasm` 固定文件名 + 1 天缓存，更新 WASM 后旧版最多残留 1 天；`assets/*` 一年 immutable 依赖内容 hash，正常。
