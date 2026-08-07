# JXR2UltraHDR Web Converter

Browser-based converter that transforms JPEG XR (.jxr/.wdp) HDR images into Ultra HDR JPEG format. Runs entirely client-side using WebAssembly — no server upload required.

## 🚀 Try it online

**[https://jxr2hdrjpg-web-app.vercel.app](https://jxr2hdrjpg-web-app.vercel.app)** — primary global deployment (Vercel)

**[https://jxr2hdrjpg-web-app-direct.pages.dev](https://jxr2hdrjpg-web-app-direct.pages.dev)** — free Cloudflare Pages mirror / mainland reachability comparison (Direct Upload, recommended for sharing within mainland China)

**[https://jxr2hdrjpg-web-app.autoai233.workers.dev](https://jxr2hdrjpg-web-app.autoai233.workers.dev)** — Cloudflare Pages Git-integrated deployment (automatic builds on push). ⚠️ The `workers.dev` domain is **DNS-polluted within mainland China** (measured 2026-08-07), so it is only reachable from browsers with DoH enabled or outside mainland networks — prefer the `pages.dev` link above for mainland sharing.

No registration or upload needed on any entry — the conversion runs 100% in your browser, and your JXR files never leave your device.

> ⚠️ **Note for mainland China users**: the Vercel edge network may be slow or unreachable from some mainland networks (measured on 2026-08-06/07 from a mainland network: Vercel TCP connect timed out at ~21s in repeated curl tests, though a browser sometimes succeeded with 249-501ms TTFB — reachability fluctuates on a minute-by-minute basis). The free Cloudflare Pages entry was reachable via LAX/HKG PoPs with ~1s TTFB but with no SLA and no mainland PoPs. Free Cloudflare Pages is **not** a mainland CDN — it has no mainland nodes and routing varies by ISP and time of day. See [docs/cloudflare-pages-experience.md](docs/cloudflare-pages-experience.md) for the measured experience and lessons learned, and the measurement records in [docs/cloudflare-pages-deployment-plan.md](docs/cloudflare-pages-deployment-plan.md) for details.

> 国内平台、实名认证、域名实名、ICP备案和 CDN 配置的调研结论见 [docs/mainland-access-research.md](docs/mainland-access-research.md)。

## Features

- **Pure client-side**: All processing via WASM in a Web Worker — files never leave your browser
- **Drag & drop**: Drop files or folders, or use the file picker
- **Batch conversion**: Convert multiple files sequentially with progress tracking
- **Dual view modes**: List view (detailed metadata) or thumbnail grid
- **HDR metadata preservation**: Generates Ultra HDR JPEG with gainmap for HDR displays
- **Dark/Light theme**: Follows system preference automatically

## Screenshots

**List view** — detailed metadata with conversion status:

![List view – conversion complete](docs/screenshot-conversion-complete.png)

**Thumbnail view** — grid preview of converted files:

![Thumbnail view](docs/screenshot-thumbnail-view.png)

## Prerequisites

### For Development (Frontend only)
- Node.js >= 18
- npm

### For WASM Build
- [Emscripten SDK](https://emscripten.org/docs/getting_started/downloads.html) (emsdk)
- CMake >= 3.20
- Git (for patch application)

## Getting Started

### 1. Install dependencies

```bash
npm install
```

### 2. Build WASM module (required for full functionality)

> **Note:** The WASM build depends on third-party C/C++ libraries (jxrlib, libultrahdr, libjpeg-turbo) located under `reference/JXR2UltraHDR-App/ThirdParty/`. These are managed as Git submodules in the original development environment. Before building, ensure the `reference/` directory and its submodules are present in your local clone.

**Linux/macOS:**
```bash
cd wasm
chmod +x build.sh
./build.sh
```

**Windows:**
```batch
cd wasm
build.bat
```

This compiles the C/C++ conversion library to WebAssembly and copies the output to `public/`.

### 3. Start development server

```bash
npm run dev
```

### 4. Production build

```bash
npm run build
npm run preview
```

## Architecture

```
Browser
├── React App (UI Thread)
│   ├── File drag/drop & selection
│   ├── Zustand state management
│   └── List/Thumbnail view rendering
│
└── Web Worker
    └── WASM Module (~1MB gzipped)
        ├── jxrlib (JPEG XR decoder, pure C)
        └── libultrahdr + libjpeg-turbo (Ultra HDR encoder)
```

## Tech Stack

- **Frontend**: React 18, TypeScript, Vite, Zustand
- **WASM**: C/C++17, Emscripten, CMake
- **Libraries**: jxrlib, libultrahdr, libjpeg-turbo

## Conversion Parameters

- SDR Quality: 95 (JPEG base layer)
- Gain Map Quality: 90
- Target Display Peak Brightness: 1000 nits
- Color Gamut: BT.709 (scRGB)
- Content Boost: 1.0 – 25.0

## Browser Compatibility

Requires a modern browser with Web Worker and WebAssembly support:
- Chrome/Edge 80+
- Firefox 80+
- Safari 15+

## Deployment

All deployments are static and serve the same `dist/` output. No server-side
function, API, database, or upload service is required.

### Build and verify locally

```powershell
npm ci
npm run build
npm run preview
```

The build must contain `dist/index.html`, `dist/assets/`, `dist/converter.js`,
`dist/converter.wasm`, and `dist/_headers`. Before publishing, open the preview,
add a real `.jxr` file, complete one conversion, and confirm that the downloaded
file starts with the JPEG magic bytes `FF D8`.

If C/C++ or WASM sources changed, run `wasm/build.bat` on Windows or
`wasm/build.sh` on Linux/macOS before `npm run build`, then commit the regenerated
`public/converter.js` and `public/converter.wasm`.

### Deploy to Vercel

The current production project is connected to GitHub. A push to `main` builds
and deploys automatically using Vercel's project settings.

To connect a fork or a new project:

1. Import the repository in the Vercel dashboard or run `npx vercel link`.
2. Use the Vite framework preset, `npm run build` as the build command, and
  `dist` as the output directory.
3. Keep `vercel.json` in the repository so the runtime files receive the
  intended cache headers.
4. Connect the production branch to `main`, then deploy by pushing a commit.

For an authenticated manual production deployment from this checkout:

```powershell
npx vercel link
npx vercel build --prod --yes
npx vercel deploy --prebuilt --prod --yes
```

The manual prebuilt flow is useful for recovery or controlled releases; normal
releases should use one path only, preferably the existing Git integration.

### Deploy to Cloudflare Pages with Git

Git integration provides automatic builds after each push:

1. In Cloudflare Dashboard, open **Workers & Pages** and create a Pages project
  by connecting GitHub. GitHub App authorization must be completed in the
  browser.
2. Select this repository and configure the project as follows:

| Setting | Value |
| --- | --- |
| Production branch | `main` |
| Framework preset | Vite |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Root directory | repository root |
| Functions / environment variables | not required |

3. Deploy once and wait 60-120 seconds before verification. Subsequent pushes
  to `main` trigger production builds automatically.

`public/_headers` is copied to `dist/_headers` by Vite and applies the Pages
cache policy. The current Git-integrated project is
`jxr2hdrjpg-web-app.autoai233.workers.dev`; this `workers.dev` hostname is
DNS-polluted on tested mainland China networks, so it is not the mainland
sharing URL. Bind a custom domain if the Git-integrated deployment needs a
stable public hostname there.

Cloudflare does not allow an existing Direct Upload project to be converted to
Git integration. Create a separate project when changing deployment modes.

### Deploy to Cloudflare Pages with Direct Upload

Direct Upload publishes an already-built `dist/` directory and is used for the
`jxr2hdrjpg-web-app-direct.pages.dev` mirror.

First-time setup:

```powershell
npx wrangler login
npm ci
npm run build
npx wrangler pages project create jxr2hdrjpg-web-app-direct
npx wrangler pages deploy dist --project-name jxr2hdrjpg-web-app-direct --branch main
```

For later releases on Windows, use the verified deployment script:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/deploy-pages.ps1
```

The script builds, uploads, waits 60 seconds for edge propagation, checks the
main runtime URLs, and compares the local and remote WASM hash and magic bytes.
On Linux/macOS, run the equivalent commands directly:

```bash
npm ci
npm run build
npx wrangler pages deploy dist --project-name jxr2hdrjpg-web-app-direct --branch main
```

### Post-deployment verification

For every production release:

1. Confirm `/`, `/index.html`, `/converter.js`, and `/converter.wasm` return
  HTTP 200; the WASM response must use `Content-Type: application/wasm`.
2. Confirm the remote WASM SHA-256 matches `dist/converter.wasm` and begins with
  `00 61 73 6D`.
3. Open the deployed app with an empty queue and verify that `converter.js` and
  `converter.wasm` are not requested until the first file is added.
4. Convert a real JXR file, check the browser console, and verify there are no
  file-upload requests.

### Cache strategy

The policy is configured in `vercel.json` for Vercel and `public/_headers` for
Cloudflare Pages:

| Path | Cache-Control | Reason |
| --- | --- | --- |
| `/`, `/index.html` | `public, max-age=0, must-revalidate` | HTML must point to the latest entry quickly |
| `/assets/*` | `public, max-age=31536000, immutable` | Vite hashed filenames change on content change |
| `/converter.js` | `public, max-age=86400, must-revalidate` | Fixed filename; refresh on release |
| `/converter.wasm` | `public, max-age=86400, must-revalidate` | Fixed filename; refresh on release |

Do not set a one-year `immutable` cache on the fixed-name WASM files until
runtime asset versioning is implemented; otherwise stale JS/WASM pairs can
be served after updates.

### Runtime loading behaviour

The Web Worker and the ~1.1 MB `converter.wasm` are loaded **lazily**: they
are only created/downloaded when the first file is added to the queue, so
opening the page without selecting files only fetches the small JS/CSS
bundle. `isReady` in `useConversion` still guards conversion until WASM is
initialised.

### Entry points and mainland China access

| Entry | Release mode | Intended use |
| --- | --- | --- |
| `https://jxr2hdrjpg-web-app.vercel.app` | Vercel Git integration | Primary global production |
| `https://jxr2hdrjpg-web-app-direct.pages.dev` | Cloudflare Direct Upload | Free reachability mirror; measured accessible from mainland China |
| `https://jxr2hdrjpg-web-app.autoai233.workers.dev` | Cloudflare Git integration | Automatic-build deployment; tested through VPN/secure DNS because ordinary mainland DNS may be polluted |

The free Cloudflare deployment is not a mainland CDN: it has no mainland PoPs
or SLA, and routing varies by ISP and time. Tests on 2026-08-06/07 observed
Cloudflare Pages through LAX/HKG while Vercel availability fluctuated sharply.
These are point-in-time measurements, not a nationwide guarantee. This project
only aims to verify free online deployment for an individual developer; it does
not target a nationwide availability SLA. Based on successful mainland access,
the project will not add a paid custom domain or pursue a mainland CDN/ICP path.

See [Cloudflare deployment experience](docs/cloudflare-pages-experience.md),
[Cloudflare execution record](docs/cloudflare-pages-deployment-plan.md), and
[mainland access research](docs/mainland-access-research.md) for the evidence
and historical alternatives.

### Rollback

- Vercel: restore the previous READY production deployment in the dashboard.
- Cloudflare Git: roll back to the previous successful deployment in **Workers
  & Pages > Deployments**.
- Cloudflare Direct: redeploy the previously verified `dist/` output.
- After a JS/WASM rollback, purge `index.html`, `converter.js`, and
  `converter.wasm` so matching runtime files are served together.

## License

This project is licensed under the [MIT License](LICENSE).

This project uses the following third-party libraries, each with its own license:
- **jxrlib** — JPEG XR reference implementation (Microsoft Open Source License)
- **libultrahdr** — Ultra HDR JPEG encoding library (Apache License 2.0)
- **libjpeg-turbo** — JPEG codec (BSD-style license)
