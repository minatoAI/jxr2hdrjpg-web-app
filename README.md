# JXR2UltraHDR Web Converter

Browser-based converter that transforms JPEG XR (.jxr/.wdp) HDR images into Ultra HDR JPEG format. Runs entirely client-side using WebAssembly — no server upload required.

## Features

- **Pure client-side**: All processing via WASM in a Web Worker — files never leave your browser
- **Drag & drop**: Drop files or folders, or use the file picker
- **Batch conversion**: Convert multiple files sequentially with progress tracking
- **Dual view modes**: List view (detailed metadata) or thumbnail grid
- **HDR metadata preservation**: Generates Ultra HDR JPEG with gainmap for HDR displays
- **Dark/Light theme**: Follows system preference automatically

## Prerequisites

### For Development (Frontend only)
- Node.js >= 18
- npm or pnpm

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

## License

See individual library licenses in ThirdParty/.
