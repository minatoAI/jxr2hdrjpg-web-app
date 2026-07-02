import { useEffect, useRef, useState, useCallback } from 'react';
import { useFileStore } from '@/stores/useFileStore';
import type {
  FileEntry,
  ImageInfo,
  WorkerInMessage,
  WorkerOutMessage,
} from '@/types';

// ── Internal types ───────────────────────────────────────────

interface PendingResolver {
  resolve: (value: unknown) => void;
  reject: (reason: unknown) => void;
}

// ── Module-level helpers ─────────────────────────────────────

function isErrorResult(
  result: unknown,
): result is { error: string } {
  return (
    result !== null &&
    typeof result === 'object' &&
    'error' in result
  );
}

function getExtension(fileName: string): string {
  const dot = fileName.lastIndexOf('.');
  if (dot < 0) return '';
  return fileName.substring(dot).toLowerCase();
}

// ── Hook ─────────────────────────────────────────────────────

export function useConversion() {
  const workerRef = useRef<Worker | null>(null);
  const readyRef = useRef(false);
  const pendingResolversRef = useRef<Map<string, PendingResolver>>(
    new Map(),
  );
  const enrichedRef = useRef<Set<string>>(new Set());
  const [isReady, setIsReady] = useState(false);

  const entries = useFileStore((s) => s.entries);

  // ── 1. Worker lifecycle ───────────────────────────────────

  useEffect(() => {
    const worker = new Worker(
      new URL('../worker/converter.worker.ts', import.meta.url),
      { type: 'module' },
    );

    workerRef.current = worker;

    worker.onmessage = (e: MessageEvent<WorkerOutMessage>) => {
      const msg = e.data;

      switch (msg.type) {
        case 'ready': {
          readyRef.current = true;
          setIsReady(true);
          break;
        }

        case 'info':
        case 'convertResult': {
          const resolver = pendingResolversRef.current.get(msg.id);
          if (resolver) {
            pendingResolversRef.current.delete(msg.id);
            resolver.resolve(msg.result);
          }
          break;
        }

        case 'progress': {
          // Per-file progress is broadcast; no field in FileEntry yet
          break;
        }
      }
    };

    // Kick off WASM initialisation
    worker.postMessage({ type: 'init' });

    return () => {
      worker.terminate();
      workerRef.current = null;
      readyRef.current = false;
      setIsReady(false);
    };
  }, []);

  // ── 2. Helper: send message and wait for reply ────────────

  const sendAndWait = useCallback(
    (msg: WorkerInMessage, transfer?: ArrayBuffer): Promise<unknown> => {
      return new Promise((resolve, reject) => {
        const id = (msg as { id?: string }).id;

        if (id) {
          pendingResolversRef.current.set(id, { resolve, reject });
        }

        const worker = workerRef.current;
        if (!worker) {
          if (id) pendingResolversRef.current.delete(id);
          reject(new Error('Worker not initialised'));
          return;
        }

        if (transfer) {
          worker.postMessage(msg, [transfer]);
        } else {
          worker.postMessage(msg);
        }
      });
    },
    [],
  );

  // ── 3. Metadata enrichment (auto on new queued entries) ───

  useEffect(() => {
    if (!readyRef.current) return;

    const store = useFileStore.getState();

    for (const entry of entries) {
      if (entry.status !== 'queued') continue;
      if (enrichedRef.current.has(entry.id)) continue;

      enrichedRef.current.add(entry.id);
      // eslint-disable-next-line @typescript-eslint/no-loop-func
      enrichEntry(entry);
    }

    async function enrichEntry(entry: FileEntry) {
      try {
        store.updateEntry(entry.id, { status: 'analyzing' });

        const buffer = await entry.file.arrayBuffer();
        const ext = getExtension(entry.fileName);

        const result = await sendAndWait(
          { type: 'getInfo', id: entry.id, buffer, ext },
          buffer,
        );

        if (isErrorResult(result)) {
          store.updateEntry(entry.id, {
            status: 'error',
            errorMessage: result.error,
          });
        } else {
          const info = result as ImageInfo;
          store.updateEntry(entry.id, {
            status: 'queued',
            imageWidth: info.width,
            imageHeight: info.height,
            pixelFormat: info.pixelFormat,
            colorSpace: info.colorSpace,
            isHDR: info.isHDR,
          });
        }
      } catch (err) {
        store.updateEntry(entry.id, {
          status: 'error',
          errorMessage: String(err),
        });
      }
    }
  }, [entries, isReady, sendAndWait]);

  // ── 4. Conversion flow ────────────────────────────────────

  const startConversion = useCallback(async () => {
    const store = useFileStore.getState();
    store.setCancelled(false);
    store.setConverting(true);

    const queued = store.entries.filter((e) => e.status === 'queued');

    for (const entry of queued) {
      // Check cancellation before processing each file
      if (useFileStore.getState().isCancelled) {
        break;
      }

      try {
        store.updateEntry(entry.id, { status: 'converting' });

        const buffer = await entry.file.arrayBuffer();
        const ext = getExtension(entry.fileName);

        const result = await sendAndWait(
          {
            type: 'convert',
            id: entry.id,
            buffer,
            ext,
            sdrQuality: 95,
            gainMapQuality: 90,
          },
          buffer,
        );

        if (isErrorResult(result)) {
          store.updateEntry(entry.id, {
            status: 'error',
            errorMessage: result.error,
          });
        } else {
          const blob = new Blob([result as ArrayBuffer], {
            type: 'image/jpeg',
          });
          const downloadUrl = URL.createObjectURL(blob);
          store.updateEntry(entry.id, {
            status: 'done',
            downloadUrl,
          });
        }
      } catch (err) {
        store.updateEntry(entry.id, {
          status: 'error',
          errorMessage: String(err),
        });
      }
    }

    store.setConverting(false);
  }, [sendAndWait]);

  // ── 5. Cancel ─────────────────────────────────────────────

  const cancelConversion = useCallback(() => {
    const store = useFileStore.getState();
    store.setCancelled(true);

    // Tell the WASM module to cancel any in-flight work
    if (workerRef.current) {
      workerRef.current.postMessage({ type: 'cancel' });
    }

    // Mark all files that haven't started converting yet
    for (const entry of store.entries) {
      if (
        entry.status === 'queued' ||
        entry.status === 'analyzing'
      ) {
        store.updateEntry(entry.id, { status: 'cancelled' });
      }
    }
  }, []);

  return { startConversion, cancelConversion, isReady };
}
