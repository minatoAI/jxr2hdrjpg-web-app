#pragma once

#include "common/Error.h"
#include "common/ImageBuffer.h"
#include "JXRDecoder_mem.h"
#include "pipeline/ColorTransform.h"
#include "UltraHDREncoder_mem.h"
#include <string>
#include <atomic>
#include <memory>

// High-level conversion pipeline orchestration (memory-buffer based)
class Converter {
public:
    Converter();
    ~Converter();

    // Convert a buffer to Ultra HDR JPEG
    ConverterResult ConvertBuffer(const uint8_t* inputData,
                                   size_t inputSize,
                                   const std::string& fileExtension,
                                   int sdrQuality,
                                   int gainMapQuality,
                                   std::vector<uint8_t>& outputJpeg);

    // Cancel a running conversion
    void Cancel();

    // Check if cancellation was requested
    bool IsCancelled() const { return cancelled_.load(); }

private:
    std::unique_ptr<JXRDecoder_mem> decoder_;
    std::unique_ptr<ColorTransform> colorTransform_;
    std::unique_ptr<UltraHDREncoder_mem> encoder_;
    std::atomic<bool> cancelled_{false};
};
