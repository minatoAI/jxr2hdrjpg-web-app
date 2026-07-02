/**
 * Web Worker entry point for JXR→UltraHDR conversion.
 *
 * Message protocol (matching types defined in src/types/index.ts):
 *
 *   Main → Worker:
 *     { type: 'init' }
 *     { type: 'getInfo',  id: string, buffer: ArrayBuffer, ext: string }
 *     { type: 'convert',  id: string, buffer: ArrayBuffer, ext: string,
 *       sdrQuality: number, gainMapQuality: number }
 *     { type: 'cancel' }
 *
 *   Worker → Main:
 *     { type: 'ready' }
 *     { type: 'info',         id: string, result: ImageInfo | { error: string } }
 *     { type: 'convertResult',id: string, result: ArrayBuffer | { error: string } }
 *     { type: 'progress',     id: string, percent: number }
 */

import {
  initConverter,
  convertFile,
  getImageInfo,
  cancelConversion,
} from './wasm-bridge';

import type { ConverterModule } from './wasm-bridge';
import type {
  WorkerInMessage,
  WorkerMessageGetInfo,
  WorkerMessageConvert,
} from '../types';

// ── Module state ─────────────────────────────────────────────

let module: ConverterModule | null = null;

// ── Message handler ──────────────────────────────────────────

self.onmessage = async (e: MessageEvent<WorkerInMessage>) => {
  const msg = e.data;

  try {
    switch (msg.type) {
      // ── Init ────────────────────────────────────────────────
      case 'init': {
        module = await initConverter();
        self.postMessage({ type: 'ready' });
        break;
      }

      // ── Get image info ──────────────────────────────────────
      case 'getInfo': {
        if (!module) {
          throw new Error('WASM module not initialised. Send { type: "init" } first.');
        }
        const m = msg as WorkerMessageGetInfo;
        const input = new Uint8Array(m.buffer);
        const info = getImageInfo(module, input, m.ext);
        self.postMessage({ type: 'info', id: m.id, result: info });
        break;
      }

      // ── Convert file ────────────────────────────────────────
      case 'convert': {
        if (!module) {
          throw new Error('WASM module not initialised. Send { type: "init" } first.');
        }
        const m = msg as WorkerMessageConvert;
        const input = new Uint8Array(m.buffer);

        // Signal progress start
        self.postMessage({ type: 'progress', id: m.id, percent: 5 });

        const output = convertFile(
          module,
          input,
          m.ext,
          m.sdrQuality,
          m.gainMapQuality,
        );

        self.postMessage({ type: 'progress', id: m.id, percent: 100 });

        // Transfer the underlying ArrayBuffer for zero-copy delivery
        self.postMessage(
          { type: 'convertResult', id: m.id, result: output.buffer },
          { transfer: [output.buffer] },
        );
        break;
      }

      // ── Cancel ──────────────────────────────────────────────
      case 'cancel': {
        if (module) {
          cancelConversion(module);
        }
        break;
      }

      default: {
        // Exhaustiveness check for compile-time safety
        const _exhaustive: never = msg;
        console.warn('Unknown worker message type:', _exhaustive);
      }
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const id = 'id' in msg && typeof (msg as unknown as Record<string, unknown>).id === 'string'
      ? (msg as unknown as Record<string, string>).id
      : '';

    // Route the error response based on original message type
    switch (msg.type) {
      case 'getInfo':
        self.postMessage({ type: 'info', id, result: { error: message } });
        break;
      case 'convert':
        self.postMessage({ type: 'convertResult', id, result: { error: message } });
        break;
      default:
        // For init / unknown types, post a generic info error
        self.postMessage({ type: 'info', id, result: { error: message } });
    }
  }
};
