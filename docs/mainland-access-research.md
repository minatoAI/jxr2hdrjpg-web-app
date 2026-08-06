# 中国大陆访问与部署调研

> 调研日期：2026-08-06
>
> 本文针对 `jxr2hdrjpg-web-app` 当前实现整理。云厂商套餐、节点和合规流程会变化，正式上线前应以所选厂商控制台和工信部/公安机关的最新要求为准。本文不是法律意见。

## 结论先行

有类似 Vercel 的国内方案，但更适合本项目的通常不是单独寻找一个“国内版 Vercel”，而是使用国内云厂商的静态托管和 CDN：

1. **最接近 Vercel 的选择：腾讯云 EdgeOne Makers（文档中也称 EdgeOne Pages）**。它支持导入 GitHub 仓库、配置构建命令和输出目录，并区分生产/预览环境，适合希望保留 `git push -> 自动部署` 工作流的场景。
2. **更稳妥的生产选择：国内对象存储 + 国内 CDN**，例如腾讯云 COS + CDN/EdgeOne、阿里云 OSS + CDN、华为云 OBS + CDN。它们不一定像 Vercel 一样一键连接 GitHub，但静态文件分发边界清楚，便于缓存、刷新、回滚和控制成本。
3. **Vercel、GitHub Pages、Cloudflare Pages 继续保留作海外入口**。它们可以服务海外用户，但不能因为使用了全球 CDN 就推断中国大陆一定有稳定、低延迟的节点。

对本项目的默认架构建议如下：

```text
海外用户       -> Vercel
中国大陆用户   -> 国内 CDN -> 国内对象存储或 EdgeOne Pages
```

建议先使用两个独立域名进行验证，例如：

```text
www.example.com  -> Vercel
cn.example.com   -> 国内 CDN 或 EdgeOne
```

不要一开始用同一个主机名在 Vercel 和国内 CDN 之间做复杂的地域 DNS 分流。先让 `cn.` 入口独立验收，失败时删除或暂停这一条 DNS 记录即可回滚。

## 这个应用的部署边界

当前应用是纯前端静态应用：

```text
HTML/CSS/JavaScript
        |
        +-- Web Worker
              +-- converter.js
              +-- converter.wasm
```

- JXR 文件由浏览器的 File API 读取。
- JPEG XR 解码和 Ultra HDR JPEG 编码在浏览器 Worker/WASM 中完成。
- 没有上传 API、数据库、服务器端转换任务或用户文件存储。
- 发布时只需要托管 `dist/`，包括 `index.html`、`assets/`、`converter.js` 和 `converter.wasm`。
- 用户的 JXR 内容不应作为 CDN 源站内容，也不应上传到 COS/OSS/OBS。

这使得国内加速主要改善 HTML、JavaScript、CSS 和 WASM 的下载，不会改变本地 CPU 转换耗时。当前项目已经把 Worker 和约 1.1 MB 的 WASM 延迟到用户第一次添加文件时加载，因此打开页面但不转换时不会主动下载 WASM。

## 平台比较

| 方案 | 是否像 Vercel | 中国大陆访问 | 自定义域名和备案 | 对本项目的建议 |
| --- | --- | --- | --- | --- |
| 腾讯云 EdgeOne Makers/Pages | 是，支持 GitHub、构建、生产/预览 | 可选择包含中国大陆的加速区域 | 官方文档明确：包含中国大陆的加速区域要求域名先完成 ICP 备案 | 已有备案且希望 GitHub 自动部署时优先考虑 |
| 腾讯云 COS + CDN/EdgeOne | 需要自行上传 `dist` 或接 CI | 国内对象存储和 CDN 节点可用 | 账号实名认证；中国境内/全球加速域名需要 ICP 备案 | 生产稳定性、缓存和回滚控制较好，默认推荐 |
| 阿里云 OSS + CDN | 需要自行上传 `dist` 或接 CI | OSS/CDN 国内节点可用 | OSS 官方文档说明：中国内地 Bucket 绑定自定义域名需要 ICP 备案 | 腾讯云之外的成熟替代 |
| 华为云 OBS + CDN | 需要自行上传 `dist` 或接 CI | OBS/CDN 国内节点可用 | 以华为云控制台对加速区域和域名的最新提示为准 | 已有华为云账号或企业资源时考虑 |
| Vercel/GitHub Pages/Cloudflare Pages | 是，全球静态托管 | 不能保证大陆链路稳定 | 平台默认域名不等于大陆 CDN 入口 | 保留作海外入口、预览和回滚 |

### Cloudflare：免费可用，但不是免费的中国大陆 CDN

Cloudflare 有几种适合静态网站的免费能力：

- **Cloudflare Pages**：可连接 GitHub/GitLab，在推送后自动构建并发布，也可直接上传预构建产物。免费计划当前包含每月 500 次构建、每个项目最多 100 个自定义域名、20,000 个文件，单文件上限 25 MiB。本项目约 1.1 MB 的 `converter.wasm` 在限制内。
- **普通 Cloudflare CDN 代理**：把自定义域名的 DNS 托管到 Cloudflare 并开启代理后，可使用免费 SSL、CDN 缓存和基础 DDoS 防护。它适合保护和缓存一个现有源站。
- **Cloudflare R2**：标准存储每月有 10 GB-month、100 万次 Class A 和 1,000 万次 Class B 免费额度，互联网出口流量免费。但本项目文件很少，直接用 Pages 已足够，通常不需要再引入 R2。

这些免费能力运行在 Cloudflare 的**全球网络**，不等于 Cloudflare China Network。Cloudflare 官方明确说明：真正位于中国大陆、由京东云运营的 China Network 是 Enterprise 计划客户的单独订阅；接入的每个主域名必须有有效 ICP 备案或许可证。普通 Free/Pro/Business 套餐不能免费获得这些大陆节点。

因此，对中国大陆用户，免费 Cloudflare 的实际效果可能有三种：

1. 原站在美国或 GitHub Pages 等更差的跨境线路上时，Cloudflare 在香港、日本、新加坡或其他境外 PoP 缓存命中，可能比直连原站快。
2. 调度到较远的境外节点，或境内运营商到 Cloudflare Anycast 路由拥塞时，可能没有改善，甚至出现“反向加速”。
3. 同一域名在电信、联通、移动、教育网和不同时间段得到完全不同的结果，因此不能用一次 ping 或单一测速站代表生产体验。

本次调研在当前中国大陆网络直接打开 Cloudflare Speed：页面识别网络为四川电信 `AS4134`，但分配的测试服务器位置是 `Frankfurt-am-Main`。这只是一个线路样本，不能推导全国情况，却足以说明免费全球网络不会保证大陆用户被调度到大陆或邻近亚洲节点。

#### 社区案例应该怎样理解

公开分享主要分成两类，结论并不一致：

- 有博客把 GitHub Pages 接入免费 Cloudflare 后，报告延迟从约 800 ms 降到 200 ms 内、首屏下降 60% 以上。此类结果可能成立于作者当时的运营商、Cloudflare PoP、源站和缓存命中条件，但通常没有长期、多运营商原始数据，不能直接套用到本项目。
- 也有大量站长报告免费 Cloudflare 从大陆绕行美西、日本或更远节点，延迟和丢包增加，并使用“优选 IP”“Cloudflare for SaaS 套接字域名”或第三方反向代理改善线路。这些不是 Cloudflare 官方提供的免费 China Network，IP 和路由会变化，也可能违反第三方服务条款或引入证书、SNI、可用性和信任风险，不应作为本项目正式生产架构。

正式 Cloudflare China Network 的客户案例可以证明其大陆节点和合规接入能够改善大陆性能，但它们使用的是 Enterprise + China Network，而不是 Pages Free。引用这类案例时必须保留这个前提，不能用来宣传免费 Cloudflare 的大陆加速效果。

#### 对本项目的推荐

- 可以免费创建一个 Cloudflare Pages **对照部署**，设置构建命令 `npm run build`、输出目录 `dist`，与 Vercel 和国内入口做 A/B 测试。
- 不建议在没有数据时把现有 Vercel 域名简单套一层 Cloudflare，并把它当成大陆加速方案。Cloudflare 不能直接代理不属于自己的 `*.vercel.app` 主机名；需要自己的域名，而且 Vercel 自定义域名与 Cloudflare 代理的证书、DNS 和源站配置也要正确处理。
- 测试至少覆盖电信、联通、移动各一条线路，分别记录首页和 `converter.wasm` 的 DNS、TCP、TLS、TTFB、总下载时间、`CF-RAY`/PoP、缓存状态和失败率，连续观察不同时间段。
- 如果目标是低成本海外部署，Cloudflare Pages 很合适；如果目标是“保证中国大陆正常快速访问”，仍优先选择已备案域名 + 国内对象存储/CDN 或 EdgeOne 中国大陆区域。
- 若企业预算允许并希望全球和中国配置统一，再向 Cloudflare 询价 Enterprise China Network；对于当前个人/小型开源工具，其成本和接入复杂度通常不匹配。

### 首选一：EdgeOne Makers/Pages

这是目前最接近本项目所需的“国内 Vercel”体验的选项：

- 可导入 GitHub 仓库。
- 可设置根目录、安装命令、构建命令和输出目录。
- 支持生产和预览环境。
- 本项目可以使用 `npm run build`，输出目录为 `dist`。
- 不需要添加 Serverless Function；转换逻辑已经在浏览器中完成。

需要特别注意：EdgeOne 文档的备案条件按**加速区域**区分。中国大陆可用区或全球可用区（含中国大陆）需要已备案域名；没有备案时只能选择不含中国大陆的全球区域。平台的项目域名、海外区域和自定义域名的实际可用范围可能受当前套餐影响，应在控制台核对，不要把平台分配的域名当作已完成国内生产接入。

### 首选二：COS/OSS/OBS + CDN

这种方案把“构建”和“分发”拆开：

```text
npm run build
    |
    +-- dist/ -> 国内对象存储源站 -> 国内 CDN -> cn.example.com
```

优点是行为可预测：源站内容、CDN 缓存、缓存刷新、预热和上一版产物都可以分别管理。缺点是需要多一步上传，后续可以用 GitHub Actions 或厂商 CLI 自动化。

对于只有一个页面和两个 WASM 运行时文件的应用，这个方案不需要服务器、不需要上传接口，也不需要购买 CVM/ECS。对象存储作为源站即可。

## 实名、域名实名、ICP备案分别是什么

这三个概念经常被混为一谈，实际是不同环节：

| 项目 | 解决什么问题 | 本项目是否应准备 |
| --- | --- | --- |
| 云账号实名认证 | 证明云资源由个人或企业主体使用 | 使用国内云厂商 CDN、对象存储或 EdgeOne 时应准备；腾讯云 CDN 官方快速入门把实名认证列为前置条件 |
| 域名实名制 | 证明域名注册人身份，通常由域名注册商完成 | 新注册域名时需要；已有海外域名也要确保注册人、证件和域名控制权信息能通过服务商校验 |
| ICP 备案 | 向工信部登记在中国境内提供互联网信息服务的网站/域名 | 使用中国大陆节点或包含中国大陆的加速区域时按厂商要求办理 |
| 公安联网备案 | 与 ICP 备案不同的公安机关联网备案 | 正式开通大陆网站后通常还要按属地公安机关和云厂商指引办理 |
| ICP 许可证 | 经营性互联网信息服务许可，不等同于 ICP 备案 | 仅凭“静态网站”不能自动判断；本项目若保持免费、无交易、无广告和无经营性信息服务，通常先按非经营性备案路径评估，商业化前应重新核对 |

### ICP 备案对本项目的实际含义

- **要用国内 CDN 节点或 EdgeOne 的大陆/全球含大陆区域**：通常需要一个已在工信部备案的自定义域名。
- **只用 Vercel 的 `*.vercel.app` 域名**：这不是自己注册的域名，也不是国内 CDN 入口；不能通过 DNS 设置把它变成大陆节点。大陆访问速度和可用性仍需实测。
- **只用香港、新加坡、东京等境外节点**：一般可以避开大陆节点的 ICP 接入要求，但它仍是跨境访问，不应宣传为“大陆 CDN”，也不能保证每个运营商稳定快速。
- **备案不是 CDN 加速本身**：备案完成后仍要在 CDN 控制台添加加速域名、配置 CNAME、证书、源站和缓存规则。
- **换服务商可能还需要接入备案**：域名已经备案不代表所有云厂商都自动完成接入，尤其是源站使用某个厂商的服务器时，要按该厂商要求办理接入备案。

备案主体可以是个人或企业，但材料、域名注册信息、网站名称和主体信息需要一致或符合服务商校验规则。若网站将来加入付费转换、广告、账号、内容发布或其他经营功能，不应继续把“纯工具页面”的备案判断直接沿用下去。

## 推荐落地路径

### 路径 A：没有 ICP 备案，先做可达性验证

目标是先回答“国内用户能否稳定打开、WASM 能否加载、真实 JXR 能否转换”，不立即切换正式域名：

1. 保留现有 Vercel 部署。
2. 在 EdgeOne Makers 使用不含中国大陆的区域，或在香港/新加坡等境外区域创建静态入口。
3. 使用平台分配的测试域名，或使用自己的域名做境外加速；腾讯 CDN 官方说明境外加速区域不要求域名备案，但仍需要账号和域名接入条件。
4. 在至少一个中国大陆宽带和一个手机热点上测试首屏、`converter.wasm`、真实转换和热缓存。
5. 如果实测仍不稳定，不要把结果解释成“已经完成大陆加速”；继续办理 ICP 或改用国内节点。

这条路径适合开发演示和备案等待期。它的性能上限受跨境链路影响，不能替代国内源站。

### 路径 B：需要正式大陆入口，推荐 COS + CDN

以下以腾讯云为例，阿里云和华为云的产品名称不同，但步骤相同：

1. 注册或使用腾讯云账号，完成个人或企业实名认证。
2. 准备生产域名，例如 `example.com`，完成域名实名和 ICP 备案。若已有备案，确认域名已在当前接入服务商完成必要的接入备案。
3. 在中国内地地域创建专用 COS Bucket。只放公开的 HTML、CSS、JavaScript、WASM 和图片等发布资源，不放用户 JXR。
4. 在本地构建一次：

   ```powershell
   npm ci
   npm run build
   ```

5. 将 `dist/` 的内容上传到 Bucket 根目录，保持以下路径不变：

   ```text
   index.html
   assets/...
   converter.js
   converter.wasm
   ```

6. 在 CDN 或 EdgeOne 中添加 `cn.example.com`，源站选择 COS Bucket，回源协议使用 HTTPS，开启 HTTPS 证书。
7. 按控制台提供的 CNAME 值添加 DNS 记录：

   ```text
   cn.example.com CNAME <厂商提供的 CDN CNAME>
   ```

8. 配置缓存、压缩、访问日志和用量封顶；完成首次缓存刷新/预热。
9. 使用大陆网络检查首页、JS、WASM 的状态码、MIME、缓存头和浏览器端真实转换。
10. 通过 GitHub Actions 或厂商 CLI 自动化第 4、5、8 步之前，先保持手动发布和回滚可用。

### 路径 C：希望保留 GitHub 自动部署，使用 EdgeOne Makers

在 EdgeOne Makers 的构建设置中使用：

| 设置项 | 本项目值 |
| --- | --- |
| 根目录 | 仓库根目录；若把应用放进 monorepo，则填应用目录 |
| 安装命令 | `npm ci`；如果仓库没有 lock 文件，按平台提示使用 `npm install` |
| 构建命令 | `npm run build` |
| 输出目录 | `dist` |
| Node.js | 选择平台当前支持的 LTS 版本，建议 20 或 22 |
| Serverless/Functions | 不需要 |

部署后必须检查 `dist/converter.wasm` 是否被发布。不要只看首页能否打开，因为首页在 WASM 缺失时也可能正常显示，直到用户真正添加 JXR 文件才暴露问题。

## CDN 和缓存应该怎样配置

本项目当前的 `vercel.json` 已经按以下边界设置了 Vercel 响应头；国内 CDN 需要在自己的控制台重复配置，不能依赖 `vercel.json`：

| 路径 | 建议浏览器/CDN缓存 | 说明 |
| --- | --- | --- |
| `/`、`/index.html` | `public, max-age=0, must-revalidate` | HTML 要尽快指向新的 hash 入口 |
| `/assets/*` | `public, max-age=31536000, immutable` | Vite 文件名带内容 hash |
| `/converter.js` | `public, max-age=86400, must-revalidate` | 当前文件名固定，发布后可能变化 |
| `/converter.wasm` | `public, max-age=86400, must-revalidate` | 当前文件名固定，必须避免旧 JS/WASM 配对 |

发布新版本时至少刷新：

```text
/index.html
/converter.js
/converter.wasm
```

不要在没有运行时文件版本化的情况下给固定名称的 `converter.js` 和 `converter.wasm` 设置一年 `immutable`。如果将来把它们改成带 hash 的文件名并同步修改 Worker 的加载路径，再考虑一年缓存。

同时确认：

- `converter.wasm` 返回 `Content-Type: application/wasm`。
- `converter.js` 返回 JavaScript MIME 类型，而不是错误页 HTML。
- 开启 Brotli；不支持时至少开启 gzip。WASM 是否压缩以厂商和浏览器实际响应为准。
- 不要把所有未知路径都回退成 `index.html`，否则缺失的 WASM 可能收到 200 的 HTML，错误会变成难以诊断的 WASM 解析失败。
- 目前所有运行时资源与页面同源，不需要为 WASM 单独引入跨域资源域名；这样可以避免 CORS 和 Emscripten `locateFile` 配置问题。
- 为 CDN 设置流量告警或用量封顶，避免公开静态资源被盗刷产生费用。

## 验收清单

把 `<origin>` 替换为 Vercel 或大陆入口域名，在两个入口分别执行：

```powershell
$origin = 'https://<origin>'
curl.exe -sS -L -D - -o NUL "$origin/"
curl.exe -sS -L -D - -o NUL "$origin/converter.js"
curl.exe -sS -L -D - -o NUL "$origin/converter.wasm"
```

HTTP 验收：

- `/`、`/converter.js`、`/converter.wasm` 都返回 `200`。
- WASM 魔数是 `00 61 73 6D`，不是 HTML 错误页。
- `Content-Type`、`Cache-Control` 和压缩响应正确。
- HTTPS 证书覆盖实际访问的 `cn.` 主机名。
- DNS 的 CNAME 指向 CDN，未误指向 Vercel 或源站 Bucket。

浏览器验收：

1. 打开页面时没有白屏和 Console 错误。
2. 添加真实 JXR 后，Worker、`converter.js` 和 `converter.wasm` 能加载。
3. 元数据仍显示 HDR/scRGB 信息，转换产生可下载的 Ultra HDR JPEG。
4. 下载结果文件头为 JPEG 的 `FF D8`，而不是错误页。
5. DevTools Network 中没有把 JXR 内容发送到上传 API、对象存储或未知第三方域名。
6. 冷加载、热刷新、WASM 首次初始化和本地转换耗时分开记录。

CDN 只能减少网络和下载耗时；如果主要瓶颈是浏览器本地 WASM 初始化或编码，继续换 CDN 不会降低那段 CPU 时间。

## 回滚方案

- 国内入口异常：删除或暂停 `cn.example.com` 的 CNAME，Vercel 入口不动。
- 新版本异常：国内源站回滚到上一份 `dist`，刷新 `index.html`、`converter.js` 和 `converter.wasm`。
- Vercel 和国内入口必须来自同一次 `npm run build`，不要在 CDN 控制台手工修改 JS/WASM。
- CDN 命中异常时先查 DNS、TLS、缓存命中、回源和 MIME，不要先修改转换算法。

## 官方资料

以下链接是本次调研使用的主要资料，访问日期为 2026-08-06：

- [腾讯云 EdgeOne Makers](https://cloud.tencent.com/document/product/1552/127365)：产品能力、GitHub 导入和项目入口。
- [EdgeOne Makers 构建指南](https://cloud.tencent.com/document/product/1552/127392)：根目录、安装命令、构建命令、输出目录和 Node.js 版本。
- [EdgeOne 自定义域名](https://cloud.tencent.com/document/product/1552/127404)：自定义域名、HTTPS 和加速区域相关设置。
- [EdgeOne 域名 ICP 备案相关问题](https://cloud.tencent.com/document/product/1552/110835)：中国大陆/全球含大陆区域的备案要求，以及备案失效后的处理。
- [腾讯云 CDN 从零开始配置](https://cloud.tencent.com/document/product/228/3149)：实名认证、加速区域、源站、缓存和 CNAME 步骤。
- [腾讯云 CDN 使用限制](https://cloud.tencent.com/document/product/228/37848)：中国境内或全球加速域名的 ICP 备案要求。
- [腾讯云 CDN 产品概述](https://cloud.tencent.com/document/product/228/2939)：CDN 节点、就近访问和缓存原理。
- [腾讯云实名认证概述](https://cloud.tencent.com/document/product/378/3629)：个人/企业账号实名认证及云产品使用要求。
- [阿里云 OSS 静态网站托管](https://help.aliyun.com/zh/oss/user-guide/static-website-hosting)：默认首页、公共读、SPA 静态托管及中国内地 Bucket 自定义域名备案提示。
- [华为云 OBS](https://support.huaweicloud.com/obs/index.html) 与 [华为云 CDN](https://support.huaweicloud.com/cdn/index.html)：对象存储和 CDN 产品文档入口。
- [工信部 ICP/IP 地址/域名信息备案管理系统](https://beian.miit.gov.cn/)：备案查询和办理入口。
- [GitHub Pages 官方说明](https://docs.github.com/en/pages/getting-started-with-github-pages/about-github-pages)：GitHub Pages 的静态托管边界。
- [Cloudflare Free 计划](https://www.cloudflare.com/plans/free/)：免费 SSL、CDN 和基础安全能力。
- [Cloudflare Pages 限制](https://developers.cloudflare.com/pages/platform/limits/)：免费构建次数、自定义域名、文件数和单文件大小限制。
- [Cloudflare Pages Git 集成](https://developers.cloudflare.com/pages/get-started/git-integration/)：GitHub/GitLab 自动构建和预览部署。
- [Cloudflare R2 价格](https://developers.cloudflare.com/r2/pricing/)：免费存储、操作次数和出口流量边界。
- [Cloudflare China Network](https://developers.cloudflare.com/china-network/)：京东云运营的大陆节点、Enterprise 单独订阅和 ICP 要求。
- [China Network 可用产品](https://developers.cloudflare.com/china-network/reference/available-products/)：大陆网络支持的缓存、Workers、R2 等能力及限制。
- [Cloudflare ICP 说明](https://developers.cloudflare.com/china-network/concepts/icp/)：大陆 CDN/托管的备案或许可要求。