#pragma once

#include "common/Error.h"
#include "common/ImageBuffer.h"
#include <memory>
#include <vector>

// Wraps libultrahdr API-0 encoding: RGBA F16 (BT.2100 PQ) → .jpg with gain map
// Output is returned in a std::vector<uint8_t> instead of written to a file.
class UltraHDREncoder_mem {
public:
    UltraHDREncoder_mem();
    ~UltraHDREncoder_mem();

    ConverterResult Encode(const ImageBuffer& hdrBuffer,
                           std::vector<uint8_t>& outputJpeg,
                           int sdrQuality = 95,
                           int gainMapQuality = 90,
                           int gainMapScaleFactor = 4);

private:
    class Impl;
    std::unique_ptr<Impl> impl_;
};
