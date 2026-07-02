#include "JXRDecoder_mem.h"
#include "common/Error.h"
#include "common/ImageBuffer.h"

// jxrlib headers — JXRGlue.h includes <guiddef.h> which has its own GUID definition
#include <windowsmediaphoto.h>
#include <JXRGlue.h>

#include <string>
#include <vector>
#include <cctype>
#include <cstring>

// ════════════════════════════════════════════════════════════════
// Internal state
// ════════════════════════════════════════════════════════════════
struct JXRDecoder_mem::Impl {
    // Nothing to persist across calls — resources are created/destroyed per Decode()
};

// ════════════════════════════════════════════════════════════════
JXRDecoder_mem::JXRDecoder_mem() : impl_(std::make_unique<Impl>()) {}
JXRDecoder_mem::~JXRDecoder_mem() = default;

// ── Helper: map jxrlib pixel format GUID to human-readable description ──
static void DescribePixelFormat(const PKPixelFormatGUID& guid, std::string& outFormat, std::string& outColorSpace, bool& outHDR)
{
    outHDR = false;
    if (guid == GUID_PKPixelFormat64bppRGBAHalf) {
        outFormat = "RGBA 16-bit Half Float";
        outColorSpace = "scRGB (HDR)";
        outHDR = true;
    } else if (guid == GUID_PKPixelFormat64bppRGBHalf) {
        outFormat = "RGB 16-bit Half Float";
        outColorSpace = "scRGB (HDR)";
        outHDR = true;
    } else if (guid == GUID_PKPixelFormat48bppRGBHalf) {
        outFormat = "RGB 16-bit Half Float";
        outColorSpace = "scRGB (HDR)";
        outHDR = true;
    } else if (guid == GUID_PKPixelFormat128bppRGBAFloat) {
        outFormat = "RGBA 32-bit Float";
        outColorSpace = "scRGB (HDR)";
        outHDR = true;
    } else if (guid == GUID_PKPixelFormat32bppGrayFloat) {
        outFormat = "Gray 32-bit Float";
        outColorSpace = "scRGB (HDR)";
        outHDR = true;
    } else if (guid == GUID_PKPixelFormat16bppGrayHalf) {
        outFormat = "Gray 16-bit Half Float";
        outColorSpace = "scRGB (HDR)";
        outHDR = true;
    } else if (guid == GUID_PKPixelFormat32bppRGBE) {
        outFormat = "RGB 32-bit Shared Exponent";
        outColorSpace = "HDR";
        outHDR = true;
    } else if (guid == GUID_PKPixelFormat48bppRGBFixedPoint || guid == GUID_PKPixelFormat96bppRGBFixedPoint || guid == GUID_PKPixelFormat96bppRGBFloat) {
        outFormat = "RGB Fixed-Point";
        outColorSpace = "scRGB (HDR)";
        outHDR = true;
    } else if (guid == GUID_PKPixelFormat64bppRGBA || guid == GUID_PKPixelFormat64bppPRGBA || guid == GUID_PKPixelFormat64bppRGBAFixedPoint) {
        outFormat = "RGBA 16-bit";
        outColorSpace = "sRGB (SDR)";
    } else if (guid == GUID_PKPixelFormat32bppRGBA || guid == GUID_PKPixelFormat32bppBGRA || guid == GUID_PKPixelFormat32bppPBGRA || guid == GUID_PKPixelFormat32bppPRGBA || guid == GUID_PKPixelFormat32bppRGB) {
        outFormat = "RGBA 8-bit";
        outColorSpace = "sRGB (SDR)";
    } else if (guid == GUID_PKPixelFormat24bppRGB || guid == GUID_PKPixelFormat24bppBGR) {
        outFormat = "RGB 8-bit";
        outColorSpace = "sRGB (SDR)";
    } else if (guid == GUID_PKPixelFormat48bppRGB) {
        outFormat = "RGB 16-bit";
        outColorSpace = "sRGB (SDR)";
    } else if (guid == GUID_PKPixelFormat16bppGray || guid == GUID_PKPixelFormat8bppGray) {
        outFormat = "Gray 8/16-bit";
        outColorSpace = "sRGB (SDR)";
    } else if (guid == GUID_PKPixelFormatBlackWhite) {
        outFormat = "Black & White";
        outColorSpace = "Monochrome";
    } else if (guid == GUID_PKPixelFormat32bppCMYK) {
        outFormat = "CMYK 32-bit";
        outColorSpace = "CMYK";
    } else if (guid == GUID_PKPixelFormat16bppRGB555 || guid == GUID_PKPixelFormat16bppRGB565) {
        outFormat = "RGB 16-bit 555/565";
        outColorSpace = "sRGB (SDR)";
    } else {
        outFormat = "Unknown";
        outColorSpace = "Unknown";
    }
}

// ── Helper: bytes per pixel for common pixel format GUIDs ──
// Returns 8 (64bpp) for all formats ≤ 64bpp, exact value for wider formats.
static int GetPixelFormatBpp(const PKPixelFormatGUID& guid)
{
    // 4 channels × 32-bit (128bpp) = 16 B/px
    if (guid == GUID_PKPixelFormat128bppRGBAFloat ||
        guid == GUID_PKPixelFormat128bppPRGBAFloat ||
        guid == GUID_PKPixelFormat128bppRGBAFixedPoint)
        return 16;
    // 3 channels × 32-bit (96bpp) = 12 B/px
    if (guid == GUID_PKPixelFormat96bppRGBFloat ||
        guid == GUID_PKPixelFormat96bppRGBFixedPoint ||
        guid == GUID_PKPixelFormat128bppRGBFloat ||
        guid == GUID_PKPixelFormat128bppRGBFixedPoint)
        return 12;
    // Everything else (≤ 64bpp) fits within the 8 B/px target stride
    // Default to 16 (conservative) for any unknown format to ensure
    // the temp-buffer workaround kicks in for high-bpp pixel formats.
    return 16;  // conservative: assume ≥ 128bpp
}

// ════════════════════════════════════════════════════════════════
// Lightweight metadata — header decode only, no pixel copy
// ════════════════════════════════════════════════════════════════
ConverterResult JXRDecoder_mem::GetImageInfo(const uint8_t* data, size_t size, const std::string& ext, ImageInfoUTF8& outInfo) {
    PKFactory*      pkFactory    = nullptr;
    WMPStream*      pStream      = nullptr;
    PKCodecFactory* pCodecFactory = nullptr;
    PKImageDecode*  pDecoder     = nullptr;
    ERR err = WMP_errSuccess;

    // ── 1. PKFactory → memory stream ──
    err = PKCreateFactory(&pkFactory, WMP_SDK_VERSION);
    if (err != WMP_errSuccess)
        return ConverterResult::Fail(ConverterErrorCode::kJXRDecodeFailed, "Failed to create PKFactory");
    err = pkFactory->CreateStreamFromMemory(&pStream, const_cast<uint8_t*>(data), static_cast<U32>(size));
    pkFactory->Release(&pkFactory);
    pkFactory = nullptr;
    if (err != WMP_errSuccess)
        return ConverterResult::Fail(ConverterErrorCode::kJXRDecodeFailed, "Failed to create memory stream");

    // ── 2. Extension → decoder IID ──
    const PKIID* pIID = nullptr;
    err = GetImageDecodeIID(ext.c_str(), &pIID);
    if (err != WMP_errSuccess) {
        pStream->Close(&pStream);
        return ConverterResult::Fail(ConverterErrorCode::kJXRDecodeFailed, "Unsupported format");
    }

    // ── 3. Codec factory + decoder ──
    err = PKCreateCodecFactory(&pCodecFactory, WMP_SDK_VERSION);
    if (err != WMP_errSuccess) {
        pStream->Close(&pStream);
        return ConverterResult::Fail(ConverterErrorCode::kJXRDecodeFailed, "Failed to create codec factory");
    }
    err = PKCodecFactory_CreateCodec(pIID, reinterpret_cast<void**>(&pDecoder));
    if (err != WMP_errSuccess) {
        pStream->Close(&pStream);
        pCodecFactory->Release(&pCodecFactory);
        return ConverterResult::Fail(ConverterErrorCode::kJXRDecodeFailed, "Failed to create decoder");
    }

    // ── 4. Initialize decoder with memory stream ──
    err = pDecoder->Initialize(pDecoder, pStream);
    if (err != WMP_errSuccess) {
        pDecoder->Release(&pDecoder);
        pStream->Close(&pStream);
        pCodecFactory->Release(&pCodecFactory);
        return ConverterResult::Fail(ConverterErrorCode::kJXRDecodeFailed, "Failed to initialize decoder");
    }
    pDecoder->fStreamOwner = TRUE;
    pStream = nullptr;  // decoder handles Close on Release

    // ── 5. Read dimensions ──
    I32 width = 0, height = 0;
    err = pDecoder->GetSize(pDecoder, &width, &height);
    if (err != WMP_errSuccess) {
        pDecoder->Release(&pDecoder);
        pCodecFactory->Release(&pCodecFactory);
        return ConverterResult::Fail(ConverterErrorCode::kJXRDecodeFailed, "Failed to get image size");
    }

    // ── 6. Read pixel format ──
    PKPixelFormatGUID pfGuid;
    err = pDecoder->GetPixelFormat(pDecoder, &pfGuid);
    if (err != WMP_errSuccess) {
        pDecoder->Release(&pDecoder);
        pCodecFactory->Release(&pCodecFactory);
        return ConverterResult::Fail(ConverterErrorCode::kJXRDecodeFailed, "Failed to get pixel format");
    }

    outInfo.width = static_cast<int>(width);
    outInfo.height = static_cast<int>(height);
    DescribePixelFormat(pfGuid, outInfo.pixelFormat, outInfo.colorSpace, outInfo.isHDR);

    // ── 7. Release (no pixel decoding was done) ──
    pDecoder->Release(&pDecoder);   // also closes memory stream
    pCodecFactory->Release(&pCodecFactory);

    return ConverterResult::Success();
}

// ════════════════════════════════════════════════════════════════
// Full decode: memory buffer → ImageBuffer (RGBA F16)
// ════════════════════════════════════════════════════════════════
ConverterResult JXRDecoder_mem::Decode(const uint8_t* data, size_t size, const std::string& ext, ImageBuffer& outBuffer) {
    PKFactory*      pkFactory    = nullptr;
    WMPStream*      pStream      = nullptr;
    PKCodecFactory* pCodecFactory = nullptr;
    PKImageDecode*  pDecoder     = nullptr;
    PKFormatConverter* pConverter = nullptr;
    ERR err = WMP_errSuccess;

    // ── 1. Create PKFactory → memory stream ──
    err = PKCreateFactory(&pkFactory, WMP_SDK_VERSION);
    if (err != WMP_errSuccess)
        return ConverterResult::Fail(ConverterErrorCode::kJXRDecodeFailed,
                                     "Failed to create jxrlib PKFactory");

    err = pkFactory->CreateStreamFromMemory(&pStream, const_cast<uint8_t*>(data), static_cast<U32>(size));
    pkFactory->Release(&pkFactory);
    pkFactory = nullptr;
    if (err != WMP_errSuccess)
        return ConverterResult::Fail(ConverterErrorCode::kJXRDecodeFailed,
                                     "Failed to create memory stream from buffer");

    // ── 2. Determine image type from file extension ──
    const PKIID* pIID = nullptr;
    err = GetImageDecodeIID(ext.c_str(), &pIID);
    if (err != WMP_errSuccess) {
        pStream->Close(&pStream);
        return ConverterResult::Fail(ConverterErrorCode::kJXRDecodeFailed,
                                     "Unsupported image format (extension not recognized)");
    }

    // ── 3. Create codec factory + decoder instance ──
    err = PKCreateCodecFactory(&pCodecFactory, WMP_SDK_VERSION);
    if (err != WMP_errSuccess) {
        pStream->Close(&pStream);
        return ConverterResult::Fail(ConverterErrorCode::kJXRDecodeFailed,
                                     "Failed to create jxrlib codec factory");
    }

    err = PKCodecFactory_CreateCodec(pIID, reinterpret_cast<void**>(&pDecoder));
    if (err != WMP_errSuccess) {
        pStream->Close(&pStream);
        pCodecFactory->Release(&pCodecFactory);
        return ConverterResult::Fail(ConverterErrorCode::kJXRDecodeFailed,
                                     "Failed to create decoder instance");
    }

    // ── 4. Initialize decoder with memory stream ──
    err = pDecoder->Initialize(pDecoder, pStream);
    if (err != WMP_errSuccess) {
        pDecoder->Release(&pDecoder);
        pStream->Close(&pStream);
        pCodecFactory->Release(&pCodecFactory);
        return ConverterResult::Fail(ConverterErrorCode::kJXRDecodeFailed,
                                     "Failed to initialize decoder with memory stream");
    }

    // Transfer stream ownership to decoder (same as CreateDecoderFromFile does)
    pDecoder->fStreamOwner = TRUE;
    pStream = nullptr;  // decoder handles Close on Release

    // ── 5. Get image dimensions ──
    I32 width = 0, height = 0;
    err = pDecoder->GetSize(pDecoder, &width, &height);
    if (err != WMP_errSuccess) {
        pDecoder->Release(&pDecoder);
        pCodecFactory->Release(&pCodecFactory);
        return ConverterResult::Fail(ConverterErrorCode::kJXRDecodeFailed,
                                     "Failed to get image dimensions");
    }

    // ── 6. Query source pixel format (for stride calculation) ──
    PKPixelFormatGUID srcPf;
    err = pDecoder->GetPixelFormat(pDecoder, &srcPf);
    if (err != WMP_errSuccess) {
        pDecoder->Release(&pDecoder);
        pCodecFactory->Release(&pCodecFactory);
        return ConverterResult::Fail(ConverterErrorCode::kJXRDecodeFailed,
                                     "Failed to get pixel format");
    }
    int srcBpp = GetPixelFormatBpp(srcPf);

    // ── 7. Allocate output buffer BEFORE Copy ──
    outBuffer = ImageBuffer(static_cast<int>(width), static_cast<int>(height));

    // ── 8. Create format converter → target RGBA F16 ──
    err = pCodecFactory->CreateFormatConverter(&pConverter);
    if (err != WMP_errSuccess) {
        pDecoder->Release(&pDecoder);
        pCodecFactory->Release(&pCodecFactory);
        return ConverterResult::Fail(ConverterErrorCode::kJXRDecodeFailed,
                                     "Failed to create format converter");
    }

    err = pConverter->Initialize(pConverter, pDecoder, nullptr,
                                 GUID_PKPixelFormat64bppRGBAHalf);
    if (err == WMP_errUnsupportedFormat) {
        pConverter->Release(&pConverter);
        pDecoder->Release(&pDecoder);
        pCodecFactory->Release(&pCodecFactory);
        return ConverterResult::Fail(ConverterErrorCode::kUnsupportedPixelFormat,
                                     "JXR pixel format not supported by converter");
    }
    if (err != WMP_errSuccess) {
        pConverter->Release(&pConverter);
        pDecoder->Release(&pDecoder);
        pCodecFactory->Release(&pCodecFactory);
        return ConverterResult::Fail(ConverterErrorCode::kJXRDecodeFailed,
                                     "Failed to initialize format converter");
    }

    // ── 9. Copy (decode + convert).  If source > 64bpp, use a temp buffer ──
    //        because PKFormatConverter_Copy writes source-format data into the
    //        user buffer (at the given stride) before converting in-place.
    //        When source bpp > target bpp (64bpp = 8B/px), the user buffer
    //        stride is too narrow and rows would overlap, causing data corruption.
    PKRect rect = {0, 0, static_cast<I32>(width), static_cast<I32>(height)};
    U8* dstBuf = reinterpret_cast<U8*>(outBuffer.data.data());
    U32 copyStride = static_cast<U32>(outBuffer.stride());
    std::vector<uint8_t> tempBuf;
    if (srcBpp > 8) {
        copyStride = static_cast<U32>(static_cast<size_t>(width) * srcBpp);
        tempBuf.resize(static_cast<size_t>(height) * copyStride);
        dstBuf = tempBuf.data();
    }

    err = pConverter->Copy(pConverter, &rect, dstBuf, copyStride);
    if (err != WMP_errSuccess) {
        pConverter->Release(&pConverter);
        pDecoder->Release(&pDecoder);
        pCodecFactory->Release(&pCodecFactory);
        return ConverterResult::Fail(ConverterErrorCode::kJXRDecodeFailed,
                                     "Failed to decode/copy pixels");
    }

    // Compact temp buffer to output (only when workaround was used)
    if (!tempBuf.empty()) {
        size_t dstStride = outBuffer.stride();
        for (int y = 0; y < height; y++) {
            memcpy(reinterpret_cast<uint8_t*>(outBuffer.data.data()) + y * dstStride,
                   tempBuf.data() + static_cast<size_t>(y) * copyStride,
                   dstStride);
        }
    }

    // ── 10. Release (reverse order): converter → decoder (closes stream) → codec factory ──
    pConverter->Release(&pConverter);
    pDecoder->Release(&pDecoder);   // also closes the memory stream (fStreamOwner)
    pCodecFactory->Release(&pCodecFactory);

    return ConverterResult::Success();
}
