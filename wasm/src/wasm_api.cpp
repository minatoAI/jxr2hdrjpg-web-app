#include "wasm_api.h"
#include "pipeline/Converter.h"
#include "JXRDecoder_mem.h"

#include <string>
#include <mutex>
#include <atomic>
#include <vector>
#include <cstdlib>
#include <cstring>

// ── Thread-local last error ──
static thread_local std::string tls_lastError;

// ── Global cancellation flag ──
static std::atomic<bool> g_cancelled{false};

// ═══════════════════════════════════════════════════════════════
int Converter_ConvertBuffer(
    const uint8_t* inputData,
    size_t         inputSize,
    const char*    fileExtension,
    int            sdrQuality,
    int            gainMapQuality,
    uint8_t**      outputData,
    size_t*        outputSize)
{
    tls_lastError.clear();
    g_cancelled.store(false);

    // Validate input
    if (!inputData || inputSize == 0 || !fileExtension || !outputData || !outputSize) {
        tls_lastError = "Null or empty argument";
        return CONVERTER_ERR_FILE_OPEN;
    }

    *outputData = nullptr;
    *outputSize = 0;

    // Build converter pipeline
    Converter converter;

    // Run conversion
    std::vector<uint8_t> outputJpeg;
    ConverterResult result = converter.ConvertBuffer(
        inputData, inputSize, fileExtension, sdrQuality, gainMapQuality, outputJpeg);

    if (!result.ok()) {
        tls_lastError = result.message;
        // Map error
        switch (result.errorCode) {
            case ConverterErrorCode::kFileOpenFailed:        return CONVERTER_ERR_FILE_OPEN;
            case ConverterErrorCode::kJXRDecodeFailed:       return CONVERTER_ERR_JXR_DECODE;
            case ConverterErrorCode::kUnsupportedPixelFormat: return CONVERTER_ERR_UNSUPPORTED_FMT;
            case ConverterErrorCode::kColorTransformFailed:   return CONVERTER_ERR_COLOR_TRANSFORM;
            case ConverterErrorCode::kUltraHDREncodingFailed: return CONVERTER_ERR_UHDR_ENCODE;
            case ConverterErrorCode::kFileWriteFailed:        return CONVERTER_ERR_FILE_WRITE;
            case ConverterErrorCode::kOutOfMemory:            return CONVERTER_ERR_OUT_OF_MEMORY;
            case ConverterErrorCode::kCancelled:              return CONVERTER_ERR_CANCELLED;
            default:                                          return CONVERTER_ERR_UNKNOWN;
        }
    }

    // Allocate output buffer (caller frees via Converter_FreeBuffer)
    *outputSize = outputJpeg.size();
    *outputData = static_cast<uint8_t*>(malloc(*outputSize));
    if (!*outputData) {
        tls_lastError = "Out of memory allocating output buffer";
        *outputSize = 0;
        return CONVERTER_ERR_OUT_OF_MEMORY;
    }
    memcpy(*outputData, outputJpeg.data(), *outputSize);

    return CONVERTER_SUCCESS;
}

// ═══════════════════════════════════════════════════════════════
int Converter_GetImageInfoFromBuffer(
    const uint8_t*          inputData,
    size_t                  inputSize,
    const char*             fileExtension,
    ConverterImageInfoUTF8* info)
{
    tls_lastError.clear();
    if (!inputData || inputSize == 0 || !fileExtension || !info) {
        tls_lastError = "Null argument";
        return CONVERTER_ERR_FILE_OPEN;
    }

    JXRDecoder_mem decoder;
    ImageInfoUTF8 imgInfo;
    auto result = decoder.GetImageInfo(inputData, inputSize, fileExtension, imgInfo);

    if (!result.ok()) {
        tls_lastError = result.message;
        return CONVERTER_ERR_JXR_DECODE;
    }

    info->width = imgInfo.width;
    info->height = imgInfo.height;
    info->isHDR = imgInfo.isHDR ? 1 : 0;

    // Store pixelFormat and colorSpace in thread-local strings
    static thread_local std::string tls_pixelFormat;
    static thread_local std::string tls_colorSpace;
    tls_pixelFormat = std::move(imgInfo.pixelFormat);
    tls_colorSpace = std::move(imgInfo.colorSpace);
    info->pixelFormat = tls_pixelFormat.c_str();
    info->colorSpace = tls_colorSpace.c_str();

    return CONVERTER_SUCCESS;
}

// ═══════════════════════════════════════════════════════════════
void Converter_FreeBuffer(uint8_t* buffer) {
    if (buffer) {
        free(buffer);
    }
}

// ═══════════════════════════════════════════════════════════════
void Converter_Cancel(void) {
    g_cancelled.store(true);
}

// ═══════════════════════════════════════════════════════════════
int Converter_IsCancelled(void) {
    return g_cancelled.load() ? 1 : 0;
}

// ═══════════════════════════════════════════════════════════════
const char* Converter_GetLastErrorUTF8(void) {
    return tls_lastError.c_str();
}
