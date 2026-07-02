#include "Converter.h"

Converter::Converter()
    : decoder_(std::make_unique<JXRDecoder_mem>())
    , colorTransform_(std::make_unique<ColorTransform>())
    , encoder_(std::make_unique<UltraHDREncoder_mem>())
{}

Converter::~Converter() = default;

void Converter::Cancel() {
    cancelled_.store(true);
}

ConverterResult Converter::ConvertBuffer(const uint8_t* inputData,
                                          size_t inputSize,
                                          const std::string& fileExtension,
                                          int sdrQuality,
                                          int gainMapQuality,
                                          std::vector<uint8_t>& outputJpeg) {
    if (cancelled_.load()) {
        return ConverterResult::Fail(ConverterErrorCode::kCancelled, "Conversion cancelled");
    }

    // Step 1: Decode JXR buffer → scRGB RGBA F16
    ImageBuffer decoded;
    auto result = decoder_->Decode(inputData, inputSize, fileExtension, decoded);
    if (!result.ok()) return result;

    if (cancelled_.load()) {
        return ConverterResult::Fail(ConverterErrorCode::kCancelled, "Conversion cancelled");
    }

    // Step 2: Encode to Ultra HDR .jpg in memory
    result = encoder_->Encode(decoded, outputJpeg, sdrQuality, gainMapQuality);
    if (!result.ok()) return result;

    return ConverterResult::Success();
}
