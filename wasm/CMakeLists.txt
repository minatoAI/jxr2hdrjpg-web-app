cmake_minimum_required(VERSION 3.20)
project(JXR2UltraHDR_wasm VERSION 1.0.0 LANGUAGES C CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

# ════════════════════════════════════════════════════════════════
# Relative root paths (from wasm/ → reference/)
# ════════════════════════════════════════════════════════════════
set(JXR_ROOT "${CMAKE_CURRENT_SOURCE_DIR}/../reference/JXR2UltraHDR-App/ThirdParty/JXR2UltraHDR-lib/ThirdParty/jxrlib")
set(UHDR_ROOT "${CMAKE_CURRENT_SOURCE_DIR}/../reference/JXR2UltraHDR-App/ThirdParty/JXR2UltraHDR-lib/ThirdParty/libultrahdr")
set(PATCH_DIR "${CMAKE_CURRENT_SOURCE_DIR}/patches")
set(LOCAL_JPEG_ROOT "${CMAKE_CURRENT_SOURCE_DIR}/vendor/libjpeg-turbo")

# ════════════════════════════════════════════════════════════════
# jxrlib 静态库
# ════════════════════════════════════════════════════════════════
add_library(jxrlib STATIC
    # JXRGlueLib
    "${JXR_ROOT}/jxrgluelib/JXRGlue.c"
    "${JXR_ROOT}/jxrgluelib/JXRGluePFC.c"
    "${JXR_ROOT}/jxrgluelib/JXRGlueJxr.c"
    "${JXR_ROOT}/jxrgluelib/JXRMeta.c"
    # DecodeLib
    "${JXR_ROOT}/image/decode/decode.c"
    "${JXR_ROOT}/image/decode/postprocess.c"
    "${JXR_ROOT}/image/decode/segdec.c"
    "${JXR_ROOT}/image/decode/strdec.c"
    "${JXR_ROOT}/image/decode/strdec_x86.c"
    "${JXR_ROOT}/image/decode/strInvTransform.c"
    "${JXR_ROOT}/image/decode/strPredQuantDec.c"
    "${JXR_ROOT}/image/decode/JXRTranscode.c"
    # EncodeLib
    "${JXR_ROOT}/image/encode/encode.c"
    "${JXR_ROOT}/image/encode/segenc.c"
    "${JXR_ROOT}/image/encode/strFwdTransform.c"
    "${JXR_ROOT}/image/encode/strPredQuantEnc.c"
    "${JXR_ROOT}/image/encode/strenc.c"
    "${JXR_ROOT}/image/encode/strenc_x86.c"
    # CommonLib
    "${JXR_ROOT}/image/sys/adapthuff.c"
    "${JXR_ROOT}/image/sys/image.c"
    "${JXR_ROOT}/image/sys/perfTimerANSI.c"
    "${JXR_ROOT}/image/sys/strcodec.c"
    "${JXR_ROOT}/image/sys/strPredQuant.c"
    "${JXR_ROOT}/image/sys/strTransform.c"
)

target_compile_definitions(jxrlib PRIVATE INITGUID
    $<$<NOT:$<PLATFORM_ID:Windows>>:__ANSI__>
    $<$<PLATFORM_ID:Emscripten>:__ANSI__>)

target_include_directories(jxrlib PUBLIC
    "${JXR_ROOT}"
    "${JXR_ROOT}/jxrgluelib"
    "${JXR_ROOT}/common/include"
    "${JXR_ROOT}/image/sys"
)

if(EMSCRIPTEN)
    target_compile_options(jxrlib PRIVATE
        "-include${CMAKE_CURRENT_SOURCE_DIR}/src/common/emscripten_compat.h"
    )
endif()

# ════════════════════════════════════════════════════════════════
# libultrahdr 静态库
# ════════════════════════════════════════════════════════════════
set(BUILD_SHARED_LIBS OFF CACHE BOOL "" FORCE)
set(UHDR_BUILD_EXAMPLES OFF CACHE BOOL "" FORCE)
set(UHDR_BUILD_TESTS OFF CACHE BOOL "" FORCE)
set(UHDR_BUILD_DEPS ON CACHE BOOL "" FORCE)
set(UHDR_WRITE_XMP ON CACHE BOOL "" FORCE)

if(EXISTS "${LOCAL_JPEG_ROOT}/CMakeLists.txt")
    include(ExternalProject)
    list(PREPEND CMAKE_MODULE_PATH "${CMAKE_CURRENT_SOURCE_DIR}/cmake")
    set(JPEG_LOCAL_ROOT "${LOCAL_JPEG_ROOT}")
    set(JPEG_LOCAL_BINARY_DIR "${CMAKE_CURRENT_BINARY_DIR}/jpeg_turbo_build")
    set(UHDR_BUILD_DEPS OFF CACHE BOOL "" FORCE)
    ExternalProject_Add(jpeg_turbo
        SOURCE_DIR "${LOCAL_JPEG_ROOT}"
        BINARY_DIR "${JPEG_LOCAL_BINARY_DIR}"
        DOWNLOAD_COMMAND ""
        UPDATE_COMMAND ""
        PATCH_COMMAND ""
        CONFIGURE_COMMAND emcmake cmake "${LOCAL_JPEG_ROOT}"
                          -DCMAKE_BUILD_TYPE=${CMAKE_BUILD_TYPE}
                          -DENABLE_SHARED=0
                          -DWITH_SIMD=0
        BUILD_COMMAND ${CMAKE_COMMAND} --build <BINARY_DIR> --target jpeg-static
        BUILD_BYPRODUCTS "${JPEG_LOCAL_BINARY_DIR}/libjpeg.a"
        INSTALL_COMMAND ""
    )
endif()

# Apply patches before building libultrahdr
set(UHDR_PATCH_COLOR_FLAG "${UHDR_ROOT}/.patched_color_gamut")
if(NOT EXISTS "${UHDR_PATCH_COLOR_FLAG}")
    message(STATUS "Applying fix_color_gamut_srgb.patch to libultrahdr ...")
    execute_process(
        COMMAND git apply "${PATCH_DIR}/fix_color_gamut_srgb.patch"
        WORKING_DIRECTORY "${UHDR_ROOT}"
        RESULT_VARIABLE _patch_result
        ERROR_VARIABLE _patch_error
        OUTPUT_QUIET
    )
    if(_patch_result EQUAL 0)
        file(WRITE "${UHDR_PATCH_COLOR_FLAG}" "patched")
        message(STATUS "Patch applied successfully")
    else()
        message(WARNING "Patch failed to apply (may already be applied): ${_patch_error}")
    endif()
endif()

set(UHDR_PATCH_SEGORDER_FLAG "${UHDR_ROOT}/.patched_segorder")
if(NOT EXISTS "${UHDR_PATCH_SEGORDER_FLAG}")
    message(STATUS "Applying fix_jpeg_segment_order.patch to libultrahdr ...")
    execute_process(
        COMMAND git apply --ignore-whitespace "${PATCH_DIR}/fix_jpeg_segment_order.patch"
        WORKING_DIRECTORY "${UHDR_ROOT}"
        RESULT_VARIABLE _patch_result
        ERROR_VARIABLE _patch_error
        OUTPUT_QUIET
    )
    if(_patch_result EQUAL 0)
        file(WRITE "${UHDR_PATCH_SEGORDER_FLAG}" "patched")
        message(STATUS "Segment order patch applied successfully")
    else()
        message(WARNING "Segment order patch failed to apply (may already be applied): ${_patch_error}")
    endif()
endif()

add_subdirectory("${UHDR_ROOT}" uhdr_build)

if(TARGET jpeg_turbo AND TARGET core)
    add_dependencies(core jpeg_turbo)
endif()

# ════════════════════════════════════════════════════════════════
# converter — WASM 主目标
# ════════════════════════════════════════════════════════════════
set(WASM_SRC_DIR "${CMAKE_CURRENT_SOURCE_DIR}/src")

add_executable(converter
    "${WASM_SRC_DIR}/wasm_api.cpp"
    "${WASM_SRC_DIR}/JXRDecoder_mem.cpp"
    "${WASM_SRC_DIR}/UltraHDREncoder_mem.cpp"
    "${WASM_SRC_DIR}/pipeline/Converter.cpp"
    "${WASM_SRC_DIR}/pipeline/ColorTransform.cpp"
)

target_link_libraries(converter PRIVATE
    jxrlib
    uhdr
)

target_include_directories(converter PRIVATE
    "${WASM_SRC_DIR}"
    "${UHDR_ROOT}"
)

# converter also needs INITGUID for DEFINE_GUID in JXRGlue.h
# (FAR macro not available on Emscripten without INITGUID)
target_compile_definitions(converter PRIVATE INITGUID)

# ════════════════════════════════════════════════════════════════
# Emscripten 链接标志
# ════════════════════════════════════════════════════════════════
set(EM_LINK_FLAGS
    -sWASM=1
    -sMODULARIZE=1
    -sEXPORT_NAME=createConverter
    -sALLOW_MEMORY_GROWTH=1
    -sINITIAL_MEMORY=67108864
    -sSTACK_SIZE=1048576
    -sEXPORTED_FUNCTIONS=['_Converter_ConvertBuffer','_Converter_GetImageInfoFromBuffer','_Converter_FreeBuffer','_Converter_GetLastErrorUTF8','_Converter_Cancel','_malloc','_free']
    -sEXPORTED_RUNTIME_METHODS=['ccall','cwrap','getValue','setValue','UTF8ToString','HEAPU8']
    -sENVIRONMENT=worker
    -sEXPORT_ES6=1
    -sNO_EXIT_RUNTIME=1
    -sFILESYSTEM=0
    --no-entry
    -Wl,--allow-multiple-definition
)

if(CMAKE_BUILD_TYPE STREQUAL "Release")
    list(APPEND EM_LINK_FLAGS -O3 -flto)
endif()

string(REPLACE ";" " " EM_LINK_FLAGS_STR "${EM_LINK_FLAGS}")
set_target_properties(converter PROPERTIES
    LINK_FLAGS "${EM_LINK_FLAGS_STR}"
    SUFFIX ".js"
)
