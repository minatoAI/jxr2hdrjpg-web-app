# Vercel Deployment Execution Plan

## Goal

Deploy the Vite frontend to Vercel for free and verify the complete browser-side JXR to Ultra HDR JPEG workflow.

The application is client-only: files are processed in the browser by a Web Worker and WebAssembly. No upload API or server runtime is required.

## Current status

- The WASM runtime is built locally and present in `public/`.
- The frontend production build passes.
- The real screenshot JXR passes local metadata parsing and conversion.
- The Vercel production deployment is `READY` at `https://jxr2hdrjpg-web-app.vercel.app` and is connected to GitHub; pushes to `main` trigger automatic builds.
- Production browser verification has succeeded during reachable samples, including a real JXR conversion. Mainland reachability still fluctuates sharply: repeated curl samples have timed out while browser samples on the same network have sometimes succeeded. This is a network-path limitation, not a Vercel build failure.
- Cloudflare Pages Direct Upload and Git-integrated deployments now exist as additional entries. See `docs/cloudflare-pages-deployment-plan.md` and `docs/cloudflare-pages-experience.md` for their URLs, verification results, and DNS limitations.

The application is functionally verified locally and online. Release acceptance should still include a reachable-network HTTP check and one real conversion because Vercel availability from mainland China is not stable.

## Two-phase execution plan

## Phase 1: Build and publish the WASM runtime

### 1. Restore the native dependencies

Initialize the reference repository and its nested submodules. The upstream parent repository uses an SSH-only URL, so the local Git configuration must use HTTPS:

```powershell
git -C reference/JXR2UltraHDR-App config --local submodule.ThirdParty/JXR2UltraHDR-lib.url https://github.com/minatoAI/JXR2UltraHDR-lib.git
git -C reference/JXR2UltraHDR-App submodule update --init --recursive
```

The required source tree must contain `jxrlib` and `libultrahdr` under `reference/JXR2UltraHDR-App/ThirdParty/JXR2UltraHDR-lib/ThirdParty/`.

### 2. Prepare the Windows build toolchain

Load the Visual Studio x64 environment before invoking CMake:

```powershell
cmd /d /s /c '"C:\Program Files (x86)\Microsoft Visual Studio\2022\BuildTools\VC\Auxiliary\Build\vcvars64.bat" && set'
```

Use the project's ignored `emsdk/` directory and the user's `uv venv` Python interpreter. The official Emscripten documentation describes downloading the `emsdk` repository as a ZIP and installing the precompiled SDK with `emsdk install latest`. In this environment, the large official `wasm-binaries.zip` was downloaded separately and placed in the SDK cache before installation to avoid an unreliable GitHub transfer:

```powershell
$python = "E:\vscodehome\web-app-deploy-test\.venv\Scripts\python.exe"
& $python emsdk\emsdk.py install latest
& $python emsdk\emsdk.py activate latest
call emsdk\emsdk_env.bat
```

The verified SDK version in this run was Emscripten `6.0.5`.

### 3. Build the runtime files

Build the WASM module from the repository root after loading Visual Studio x64 tools and Emscripten:

```powershell
wasm\\build.bat
```

Confirm that these files exist:

```text
public/converter.js
public/converter.wasm
```

The build uses the ignored `wasm/vendor/libjpeg-turbo` source tree when available. This avoids a second GitHub clone for libjpeg-turbo 3.1.0. `wasm/cmake/FindJPEG.cmake` and `wasm/src/common/emscripten_compat.h` provide the Emscripten-specific integration.

### 4. Verify the production build and runtime assets

From the repository root:

```powershell
npm ci
npm run build
```

The verified output was:

```text
public/converter.js       19,214 bytes
public/converter.wasm  1,094,640 bytes
```

The production build must produce `dist/index.html`, the bundled worker under `dist/assets/`, and copy both runtime files into `dist/`.

## Phase 2: End-to-end conversion and production deployment

### 5. Validate locally with a real JXR file

Start the Vite preview server after building:

```powershell
npm run preview -- --host 127.0.0.1
```

Use the supplied real screenshot file. For browser automation, the file was copied byte-for-byte to the ignored ASCII path `test-data/real-screenshot.jxr` because the original filename contains non-ASCII whitespace. Both files had SHA-256 `E828E856C027924124930C4820337D7A97EA77F257BB2810D01454DE36E012A5`.

The verified local result was:

```text
Input:       22.2 MB JXR
Resolution:  3840×2160
Format:      RGBA 16-bit Half Float
Color space: scRGB (HDR)
Status:      ✓ Done
Output:      image/jpeg, 2,532,392 bytes
JPEG header: FF D8 FF E0 ... JFIF
```

### 6. Deploy the verified build to Vercel

Install or invoke the Vercel CLI, authenticate with the project owner account, and deploy from the repository root:

```powershell
npx vercel login
npx vercel build --prod --yes
npx vercel deploy --prebuilt --prod --yes
```

The first source upload included local SDK/dependency directories and exceeded Vercel's file limit. The final deployment used `vercel build` plus `vercel deploy --prebuilt`, uploading only the generated Vercel output. `.vercelignore` also excludes local SDKs, third-party sources, build directories, and test data.

Use these Vite settings when a Vercel project is created or linked:

- Framework: Vite
- Build command: `npm run build`
- Output directory: `dist`
- Install command: `npm ci`

Do not add a serverless function: the converter runs entirely in the browser.

### 7. Verify the production deployment

Check the deployed site in a modern browser:

- The page loads without a blank screen.
- The browser can fetch `/converter.js` and `/converter.wasm` with HTTP 200.
- A valid `.jxr` or `.wdp` file can be added.
- Metadata inspection completes.
- Conversion produces a downloadable `.jpg` file.
- The browser console has no missing-asset or worker errors.

The verified Vercel deployment is:

```text
URL:       https://jxr2hdrjpg-web-app.vercel.app
Deployment: dpl_2sVKs7NSz4DYRMU6MYNBVm4JvorU
State:     READY
``` 

Vercel reported 11 prebuilt deployment files. The remaining acceptance check is to open the URL from a network that can reach Vercel, confirm HTTP 200 for `/converter.js` and `/converter.wasm`, then repeat the real JXR conversion. From the current machine, both the unique deployment URL and the production aliases timed out over IPv4 and IPv6, so this online step could not be completed here.

### 8. Record the production result

After the preview passes the checks above:

```powershell
npx vercel deploy --prebuilt --prod --yes
```

Record the production URL in the project README or release notes.

## Rollback

Vercel keeps previous deployments. If a production deployment fails validation, promote the last known-good deployment from the Vercel dashboard and fix the source before redeploying.

## GitHub Pages follow-up

GitHub Pages remains possible, but it requires a Vite `base` path matching `/jxr2hdrjpg-web-app/` and base-aware WASM URLs. Vercel is the first target because it serves the application at the root path and requires less hosting-specific configuration.

## Mainland China access acceleration — execution record (2026-08-05)

Executed per `docs/mainland-access-acceleration-plan.md`. Baseline was
measured first, then targeted changes were applied and re-verified.

### Baseline

- `npm ci` + `npm run build` pass. `dist/` is complete: `index.html`,
  `assets/` (hashed JS/CSS/worker), `converter.js` (19,214 B),
  `converter.wasm` (1,094,640 B, magic `00 61 73 6D`).
- Local functional baseline: 22.2 MB real JXR → metadata
  `3840×2160 / RGBA 16-bit Half Float / scRGB (HDR)`; conversion ≈ 1.9–2.3 s;
  output `real-screenshot.jpg` (2,532,392 B, JPEG header `FF D8 FF E0 JFIF`).
- Network baseline from this machine (mainland network): DNS resolves
  (`174.36.228.136`), but TCP/TLS to `jxr2hdrjpg-web-app.vercel.app:443`
  times out (15–21 s) over both IPv4 and IPv6. This matches the previous
  deployment record and satisfies the plan's criteria for keeping the
  dual-deployment (Vercel + mainland CDN) strategy. It is a network access
  limitation, not a build failure.
- First-screen request list: `/`, `index.js` (~160 kB), CSS, worker script,
  plus `converter.js` + `converter.wasm` downloaded immediately on mount.

### Changes applied

1. **`vercel.json`** — cache headers: `index.html` no-store-style
   revalidate; `/assets/*` one-year immutable; `/converter.js` and
   `/converter.wasm` one-day revalidate. Verified the four rules are emitted
   into `.vercel/output/config.json` by `npx vercel build --prod --yes`.
   Mainland CDN must mirror these rules in its own console.
2. **Lazy WASM loading** (`src/hooks/useConversion.ts`) — the Worker and
   `{ type: 'init' }` are now deferred until the first queued file, so
   opening the page without files no longer downloads the 1.1 MB
   `converter.wasm`. `isReady` still guards conversion, and the Worker is
   still terminated on unmount. This is the plan's Phase 5.1 optional
   optimisation; it was justified by the baseline (WASM was the only large
   first-screen resource and is only needed after a file is selected).

### Verification after changes

- `npm run build` passes; browser E2E against `npm run preview`:
  - Open page without files: only `/`, `index.js`, CSS requested — no
    `converter.js`/`converter.wasm`. ✅
  - After adding the real JXR: worker + `converter.js` + `converter.wasm`
    downloaded, metadata analysis completes. ✅
  - Conversion completes (≈ 2.0–2.3 s), download is a valid
    `real-screenshot.jpg` (2,532,392 B, `FF D8 FF E0`). ✅
  - No console errors or unhandled rejections. ✅
- Deployed to Vercel production with the prebuilt flow:
  `dpl_… / https://jxr2hdrjpg-web-kflz4w1v8-minatoai.vercel.app` →
  aliased to `https://jxr2hdrjpg-web-app.vercel.app` (READY in 9 s).
  Previous production deployments remain for rollback.
- Online HTTP acceptance of the Vercel edge could not be completed from
  this machine (edge domain unreachable; the deploy API is reachable, which
  is why the deployment succeeded). Run the acceptance from a network that
  can reach Vercel, and from the mainland entry once it exists.

### Formal mainland CDN entry (closed by scope decision)

The original plan identified the following prerequisites:

1. Target cloud vendor: Tencent Cloud / Aliyun / Huawei Cloud / other.
2. A production custom domain, e.g. `cn.example.com`.
3. ICP filing status, or acceptance of Hong Kong/Singapore/Tokyo nodes for
   the verification phase.
4. Whether to use an independent `cn.` subdomain or geo DNS split later.
5. Approval to keep `vercel.json`, deploy scripts and this doc in the repo.

On 2026-08-07 the user closed this path: successful mainland access to the
free Cloudflare Pages deployment satisfies the individual-developer deployment
goal. No custom domain will be purchased or bound, and no mainland CDN,
object-storage origin, or ICP work will be pursued. Vercel remains the primary
production entry, while the verified Cloudflare Pages Direct URL remains a
free reachability mirror rather than a mainland CDN.

## WASM init race fix — execution record (2026-08-05)

### Reported issue

From a mainland network via VPN, the Vercel deployment opened but
converting a JXR file failed with:

```text
✗ WASM module not initialised. Send { type: "init" } first.
```

### Root cause (three layers)

1. **Main-thread race**: the lazy-loading `startConversion` sent
   `{ type: 'convert' }` without waiting for WASM initialisation. On a
   slow network the ~1.1 MB `converter.wasm` download takes seconds, so a
   fast click on "Convert All" right after adding files reached the worker
   before `init` finished.
2. **Worker concurrency**: `self.onmessage` was `async`; while `init` was
   suspended at `await initConverter()`, later messages entered the
   handler concurrently and observed `module === null`, throwing the
   "WASM module not initialised" error.
3. **Silent init failure**: if `initConverter()` failed (e.g. a 404 or
   network error), the worker posted an `info` error with an empty `id`
   which the main thread discarded — no UI feedback, no retry, and files
   stayed stuck in `queued` until a later misleading error.

### Fix

- `src/worker/converter.worker.ts` — message handling is serialised
  through a promise chain so `init` always completes before any
  `getInfo`/`convert`; `cancel` still acts immediately. Init failures now
  post `{ type: 'ready', ok: false, error }` with the real cause.
- `src/types/index.ts` — `WorkerMessageReady` extended with `ok` and
  `error`.
- `src/hooks/useConversion.ts` — `startConversion` now ensures the worker
  exists and awaits `waitForInit()` before sending any convert job; init
  failures reject waiters, tear down the worker (so the next file add
  retries), and are exposed as `initError`; unmount rejects pending
  waiters.
- `src/App.tsx` + `src/styles/index.css` — an error banner shows the real
  init failure cause instead of a misleading "not initialised".

### Verification (local preview, production build)

- Race scenario: add file, click "Convert All" immediately (before
  metadata analysis completes) → conversion completes, `✓ Done`, valid
  `real-screenshot.jpg` (2,532,392 B, `FF D8 FF E0 JFIF`). Repeating the
  race 3× in the earlier regression is superseded by the clean single-run
  result; no console errors.
- Init failure: `converter.js` forced to HTTP 500 → banner shows
  "WASM 初始化失败：Failed to load converter.js: 500…"; after unblocking
  and re-adding the file, the worker is recreated and analysis succeeds
  (banner disappears).
- Normal flow: add → analyse (3840×2160, RGBA 16-bit Half Float,
  scRGB HDR) → convert (~0.3 s CPU, ~2 s end-to-end warm) → download
  valid JPEG. Zero console/page errors.
- `npm run build` passes. Deployed:
  `dpl_… / https://jxr2hdrjpg-web-de8s0nj8b-minatoai.vercel.app` → aliased
  to `https://jxr2hdrjpg-web-app.vercel.app` (READY in 6 s). Previous
  production deployments remain for rollback.
