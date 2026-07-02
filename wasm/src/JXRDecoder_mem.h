#pragma once

#include "common/Error.h"
#include "common/ImageBuffer.h"
#include <string>
#include <memory>

// Wraps jxrlib decoding: in-memory buffer → RGBA F16 ImageBuffer (scRGB linear)
// Uses PKFormatConverter with target GUID_PKPixelFormat64bppRGBAHalf
// to handle all JXR pixel formats uniformly.
// Holds lightweight image metadata (no pixel data)
struct ImageInfoUTF8 {
    int width = 0;
    int height = 0;
    std::string pixelFormat;   // human-readable description (UTF-8)
    std::string colorSpace;    // human-readable description (UTF-8)
    bool isHDR = false;
};

class JXRDecoder_mem {
public:
    JXRDecoder_mem();
    ~JXRDecoder_mem();

    // Decode from memory buffer
    ConverterResult Decode(const uint8_t* data, size_t size, const std::string& ext, ImageBuffer& outBuffer);

    // Lightweight metadata — decodes only the file header, no pixel copy
    ConverterResult GetImageInfo(const uint8_t* data, size_t size, const std::string& ext, ImageInfoUTF8& outInfo);

private:
    struct Impl;
    std::unique_ptr<Impl> impl_;
};
