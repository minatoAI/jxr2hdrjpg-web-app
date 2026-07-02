@echo off
setlocal

cd /d "%~dp0"

where emcmake >nul 2>&1
if errorlevel 1 (
    echo Error: emcmake not found. Please install and activate Emscripten SDK.
    echo   git clone https://github.com/emscripten-core/emsdk.git
    echo   cd emsdk ^&^& emsdk install latest ^&^& emsdk activate latest
    echo   emsdk_env.bat
    exit /b 1
)

echo === Building JXR2UltraHDR WASM module ===

rem Configure
call emcmake cmake -B build -DCMAKE_BUILD_TYPE=Release -DCMAKE_C_FLAGS="-O3 -flto" -DCMAKE_CXX_FLAGS="-O3 -flto"
if errorlevel 1 exit /b 1

rem Build
cmake --build build --target converter
if errorlevel 1 exit /b 1

rem Copy outputs
if not exist "..\public" mkdir "..\public"
copy /y build\converter.js ..\public\
copy /y build\converter.wasm ..\public\

echo === Build complete ===
echo Output: public\converter.js, public\converter.wasm
dir ..\public\converter.*
