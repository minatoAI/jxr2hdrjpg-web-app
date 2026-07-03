import type { ImageInfo } from '../types';

/**
 * Interface for the Emscripten-generated WASM module.
 * Built with: -sMODULARIZE=1 -sEXPORT_NAME=createConverter
 * and EXPORTED_RUNTIME_METHODS including ccall, cwrap, getValue,
 * setValue, UTF8ToString, stringToUTF8, lengthBytesUTF8, _malloc, _free.
 */
export interface ConverterModule {
  _malloc(size: number): number;
  _free(ptr: number): void;
  HEAPU8: Uint8Array;
  ccall(
    ident: string,
    returnType: string,
    argTypes: string[],
    args: unknown[],
  ): number;
  UTF8ToString(ptr: number): string;
  stringToUTF8(str: string, ptr: number, maxBytes: number): void;
  lengthBytesUTF8(str: string): number;
  getValue(ptr: number, type: string): number;
  setValue(ptr: number, value: number, type: string): void;
}

let modulePromise: Promise<ConverterModule> | null = null;
let moduleInstance: ConverterModule | null = null;

/**
 * Load the WASM module (idempotent). Returns the same module instance on
 * subsequent calls.
 */
export async function initConverter(): Promise<ConverterModule> {
  if (moduleInstance) return moduleInstance;

  if (!modulePromise) {
    modulePromise = (async () => {
      // Fetch the Emscripten glue code from public/ as text,
      // then import via blob URL to bypass Vite's public-file import restriction.
      const response = await fetch('/converter.js');
      if (!response.ok) {
        throw new Error(`Failed to load converter.js: ${response.status} ${response.statusText}`);
      }
      const jsText = await response.text();
      const blob = new Blob([jsText], { type: 'text/javascript' });
      const blobUrl = URL.createObjectURL(blob);
      try {
        const converterModule = await import(/* @vite-ignore */ blobUrl);
        const createConverter = converterModule.default as (
          options?: { locateFile?: (path: string) => string }
        ) => Promise<unknown>;

        const mod = (await createConverter({
          locateFile: (path: string) => '/' + path,
        })) as ConverterModule;

        moduleInstance = mod;
        return mod;
      } finally {
        URL.revokeObjectURL(blobUrl);
      }
    })();
  }

  return modulePromise;
}

// ── Heap helpers ──────────────────────────────────────────────

/**
 * Copy a Uint8Array onto the WASM heap and return the pointer.
 * The caller is responsible for calling _free().
 */
function copyToHeap(module: ConverterModule, data: Uint8Array): number {
  if (module.HEAPU8.length === 0) {
    throw new Error('WASM module not properly initialised. Please build the WASM module first.');
  }
  const ptr = module._malloc(data.length);
  if (ptr === 0) {
    throw new Error('WASM memory allocation failed (malloc returned null)');
  }
  module.HEAPU8.set(data, ptr);
  return ptr;
}

// ── Public API ────────────────────────────────────────────────

/**
 * Convert a JXR image buffer to an Ultra HDR JPEG.
 *
 * @param module     Initialized WASM module (from initConverter()).
 * @param inputBuffer Raw JXR/WDP file bytes.
 * @param ext        File extension with dot, e.g. ".jxr" or ".wdp".
 * @param sdrQ       JPEG SDR quality (1-100; 95 recommended).
 * @param gainMapQ   Gain-map quality (1-100; 90 recommended).
 * @returns          The output JPEG bytes.
 */
export function convertFile(
  module: ConverterModule,
  inputBuffer: Uint8Array,
  ext: string,
  sdrQ: number,
  gainMapQ: number,
): Uint8Array {
  const inputPtr = copyToHeap(module, inputBuffer);

  // Allocate storage for the output pointer and size (each 4 bytes on wasm32)
  const outPtr = module._malloc(4);
  const outSizePtr = module._malloc(4);
  module.setValue(outPtr, 0, 'i32');
  module.setValue(outSizePtr, 0, 'i32');

  const ret = module.ccall(
    'Converter_ConvertBuffer',
    'number', // return type
    ['number', 'number', 'string', 'number', 'number', 'number', 'number'],
    [inputPtr, inputBuffer.length, ext, sdrQ, gainMapQ, outPtr, outSizePtr],
  );

  // Clean up input and pointer storage on failure
  if (ret !== 0) {
    const errMsg = getLastError(module);
    module._free(inputPtr);
    module._free(outPtr);
    module._free(outSizePtr);
    throw new Error(errMsg || `Conversion failed with code ${ret}`);
  }

  const outputDataPtr = module.getValue(outPtr, 'i32');
  const outputSize = module.getValue(outSizePtr, 'i32');
  const outputBuffer = module.HEAPU8.slice(
    outputDataPtr,
    outputDataPtr + outputSize,
  );

  // Free WASM-allocated output buffer and temporary storage
  module.ccall('Converter_FreeBuffer', 'void', ['number'], [outputDataPtr]);
  module._free(inputPtr);
  module._free(outPtr);
  module._free(outSizePtr);

  return outputBuffer;
}

/**
 * Read image metadata from a buffer (header-only, no pixel decode).
 */
export function getImageInfo(
  module: ConverterModule,
  inputBuffer: Uint8Array,
  ext: string,
): ImageInfo {
  const inputPtr = copyToHeap(module, inputBuffer);

  // Struct ConverterImageInfoUTF8 layout (wasm32, 20 bytes):
  //   offset 0: int width            (4 bytes)
  //   offset 4: int height           (4 bytes)
  //   offset 8: int isHDR            (4 bytes)
  //   offset 12: const char* pixelFormat  (4 bytes, pointer)
  //   offset 16: const char* colorSpace   (4 bytes, pointer)
  const structPtr = module._malloc(20);

  const ret = module.ccall(
    'Converter_GetImageInfoFromBuffer',
    'number',
    ['number', 'number', 'string', 'number'],
    [inputPtr, inputBuffer.length, ext, structPtr],
  );

  module._free(inputPtr);

  if (ret !== 0) {
    const errMsg = getLastError(module);
    module._free(structPtr);
    throw new Error(errMsg || `Failed to get image info, code ${ret}`);
  }

  const width = module.getValue(structPtr, 'i32');
  const height = module.getValue(structPtr + 4, 'i32');
  const isHDR = module.getValue(structPtr + 8, 'i32');
  const pixelFormatPtr = module.getValue(structPtr + 12, 'i32');
  const colorSpacePtr = module.getValue(structPtr + 16, 'i32');

  const pixelFormat = module.UTF8ToString(pixelFormatPtr);
  const colorSpace = module.UTF8ToString(colorSpacePtr);

  module._free(structPtr);

  return { width, height, pixelFormat, colorSpace, isHDR: isHDR !== 0 };
}

/**
 * Request cancellation of an in-progress conversion (thread-safe).
 */
export function cancelConversion(module: ConverterModule): void {
  module.ccall('Converter_Cancel', 'void', [], []);
}

// ── Internal helpers ──────────────────────────────────────────

/**
 * Read the last error message from the WASM module.
 */
function getLastError(module: ConverterModule): string {
  const errPtr = module.ccall(
    'Converter_GetLastErrorUTF8',
    'number',
    [],
    [],
  );
  return errPtr ? module.UTF8ToString(errPtr) : '';
}
