#pragma once
#ifndef JXR2ULTRADHR_WASM_API_H
#define JXR2ULTRADHR_WASM_API_H

#include <stdint.h>
#include <stddef.h>

#ifdef __cplusplus
extern "C" {
#endif

// ── Error codes (same as original ConverterAPI.h) ──
#define CONVERTER_SUCCESS              0
#define CONVERTER_ERR_FILE_OPEN       -1
#define CONVERTER_ERR_JXR_DECODE      -2
#define CONVERTER_ERR_UNSUPPORTED_FMT -3
#define CONVERTER_ERR_COLOR_TRANSFORM -4
#define CONVERTER_ERR_UHDR_ENCODE     -5
#define CONVERTER_ERR_FILE_WRITE      -6
#define CONVERTER_ERR_OUT_OF_MEMORY   -7
#define CONVERTER_ERR_CANCELLED       -8
#define CONVERTER_ERR_UNKNOWN         -99

// ── Image metadata result (UTF-8 strings) ──
typedef struct ConverterImageInfoUTF8 {
    int            width;
    int            height;
    int            isHDR;           // 0 or 1
    const char*    pixelFormat;     // human-readable description (UTF-8)
    const char*    colorSpace;      // human-readable description (UTF-8)
} ConverterImageInfoUTF8;

// ── API functions ──

/// Convert a JXR image buffer to Ultra HDR JPEG.
///
/// @param inputData       Pointer to input JXR/WDP data buffer
/// @param inputSize       Size of input buffer in bytes
/// @param fileExtension   File extension with dot, e.g. ".jxr" or ".wdp"
/// @param sdrQuality      JPEG SDR quality (1-100; 95 recommended)
/// @param gainMapQuality  Gain-map quality (1-100; 90 recommended)
/// @param outputData      On success, receives pointer to malloc'd output buffer
/// @param outputSize      On success, receives size of output buffer in bytes
///
/// @return 0 on success, negative error code on failure.
///         Call Converter_GetLastErrorUTF8() for a descriptive message.
///         The caller must free outputData via Converter_FreeBuffer().
#ifdef __EMSCRIPTEN__
    __attribute__((used))
#else
    __declspec(dllexport)
#endif
int Converter_ConvertBuffer(
    const uint8_t* inputData,
    size_t         inputSize,
    const char*    fileExtension,
    int            sdrQuality,
    int            gainMapQuality,
    uint8_t**      outputData,
    size_t*        outputSize
);

/// Read image metadata from a buffer (header parse only, no pixel copy).
///
/// @return 0 on success, negative error code on failure.
#ifdef __EMSCRIPTEN__
    __attribute__((used))
#else
    __declspec(dllexport)
#endif
int Converter_GetImageInfoFromBuffer(
    const uint8_t*          inputData,
    size_t                  inputSize,
    const char*             fileExtension,
    ConverterImageInfoUTF8* info
);

/// Free a buffer previously returned by Converter_ConvertBuffer.
#ifdef __EMSCRIPTEN__
    __attribute__((used))
#else
    __declspec(dllexport)
#endif
void Converter_FreeBuffer(uint8_t* buffer);

/// Cancel a running conversion (thread-safe).
#ifdef __EMSCRIPTEN__
    __attribute__((used))
#else
    __declspec(dllexport)
#endif
void Converter_Cancel(void);

/// Check if cancellation was requested (thread-safe).
/// Returns non-zero if cancelled.
#ifdef __EMSCRIPTEN__
    __attribute__((used))
#else
    __declspec(dllexport)
#endif
int Converter_IsCancelled(void);

/// Return the last error message for the calling thread.
/// The returned string is thread-local; do not free it.
/// Returns an empty string ("") on success.
#ifdef __EMSCRIPTEN__
    __attribute__((used))
#else
    __declspec(dllexport)
#endif
const char* Converter_GetLastErrorUTF8(void);

#ifdef __cplusplus
} // extern "C"
#endif

#endif // JXR2ULTRADHR_WASM_API_H
