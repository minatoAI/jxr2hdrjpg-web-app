# JXR2UltraHDR Web Converter

Browser-based converter that transforms JPEG XR (.jxr/.wdp) HDR images into Ultra HDR JPEG format. Runs entirely client-side using WebAssembly — no server upload required.

## 🚀 Try it online

**[https://jxr2hdrjpg-web-app.vercel.app](https://jxr2hdrjpg-web-app.vercel.app)** — primary global deployment (Vercel)

**[https://jxr2hdrjpg-web-app-direct.pages.dev](https://jxr2hdrjpg-web-app-direct.pages.dev)** — free Cloudflare Pages mirror / mainland reachability comparison

No registration or upload needed on either entry — the conversion runs 100% in your browser, and your JXR files never leave your device.

> ⚠️ **Note for mainland China users**: the Vercel edge network may be slow or unreachable from some mainland networks (measured on 2026-08-06 from a mainland network: Vercel TCP connect timed out at ~21s, while the free Cloudflare Pages entry was reachable via its LAX PoP with ~1s TTFB but no SLA and no mainland PoPs). Free Cloudflare Pages is **not** a mainland CDN — it has no mainland nodes and routing varies by ISP and time of day. See [docs/mainland-access-acceleration-plan.md](docs/mainland-access-acceleration-plan.md) and the measurement records in [docs/cloudflare-pages-deployment-plan.md](docs/cloudflare-pages-deployment-plan.md) for details.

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

## Deployment & Mainland China Access

### Architecture

Two entry points serve the same `dist/` build output:

```text
海外用户       -> Vercel (https://jxr2hdrjpg-web-app.vercel.app)
中国大陆用户   -> 国内 CDN -> 国内对象存储/静态站点源站
```

The Vercel entry is the primary production URL and preview environment. The
mainland China entry requires a China-reachable static CDN/origin (Tencent
Cloud COS+CDN, Aliyun OSS+CDN, Huawei OBS+CDN, or EdgeOne) behind a custom
domain with ICP filing. See `docs/mainland-access-acceleration-plan.md` for
the full execution plan and `docs/deployment-plan.md` for the Vercel
deployment record.

### Deployment flow

Build once, publish the same output to both platforms:

```powershell
npm ci
npm run build          # produces dist/ (index.html, assets/, converter.js, converter.wasm)
npx vercel build --prod --yes
npx vercel deploy --prebuilt --prod --yes     # Vercel
# upload dist/ to the mainland origin bucket, then refresh index.html,
# converter.js and converter.wasm in the CDN console
```

### Cache strategy

Configured in `vercel.json` (Vercel) and must be mirrored in the mainland CDN
console (cannot be set via `vercel.json`):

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

### Rollback

- Mainland CDN issues: keep the Vercel deployment untouched, pause or remove
  the `cn.` DNS record, roll the CDN back to the previous `dist` or purge
  stale cache.
- Bad code/WASM release: restore the previous READY deployment in the Vercel
  console and upload the matching `dist` to the mainland origin, then purge
  `index.html`, `converter.js`, `converter.wasm` from the CDN cache.

## License

This project is licensed under the [MIT License](LICENSE).

This project uses the following third-party libraries, each with its own license:
- **jxrlib** — JPEG XR reference implementation (Microsoft Open Source License)
- **libultrahdr** — Ultra HDR JPEG encoding library (Apache License 2.0)
- **libjpeg-turbo** — JPEG codec (BSD-style license)
