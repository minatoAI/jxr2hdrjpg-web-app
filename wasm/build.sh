#!/bin/bash
set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR"

# Check emcmake is available
if ! command -v emcmake &> /dev/null; then
    echo "Error: emcmake not found. Please install and activate Emscripten SDK."
    echo "  git clone https://github.com/emscripten-core/emsdk.git"
    echo "  cd emsdk && ./emsdk install latest && ./emsdk activate latest"
    echo "  source ./emsdk_env.sh"
    exit 1
fi

echo "=== Building JXR2UltraHDR WASM module ==="

# Configure
emcmake cmake -B build \
    -DCMAKE_BUILD_TYPE=Release \
    -DCMAKE_C_FLAGS="-O3 -flto" \
    -DCMAKE_CXX_FLAGS="-O3 -flto"

# Build
cmake --build build --target converter -j$(nproc 2>/dev/null || echo 4)

# Copy outputs to public/
mkdir -p ../public
cp build/converter.js ../public/
cp build/converter.wasm ../public/

echo "=== Build complete ==="
echo "Output: public/converter.js, public/converter.wasm"
ls -lh ../public/converter.*
