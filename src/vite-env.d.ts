/// <reference types="vite/client" />

// WASM Emscripten glue module (built by wasm/build.sh, served from public/)
declare module '/converter.js' {
  interface ConverterEmscriptenModule {
    _malloc(size: number): number;
    _free(ptr: number): void;
    HEAPU8: Uint8Array;
    ccall(ident: string, returnType: string | null, argTypes: string[], args: unknown[]): unknown;
    cwrap(ident: string, returnType: string | null, argTypes: string[]): (...args: unknown[]) => unknown;
    getValue(ptr: number, type: string): number;
    setValue(ptr: number, value: number, type: string): void;
    UTF8ToString(ptr: number): string;
    stringToUTF8(str: string, outPtr: number, maxBytesToWrite: number): void;
    lengthBytesUTF8(str: string): number;
  }
  export default function createConverter(options?: Record<string, unknown>): Promise<ConverterEmscriptenModule>;
}
