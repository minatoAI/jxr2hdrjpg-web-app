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
  const [initError, setInitError] = useState<string | null>(null);
  /** Synchronous mirror of `initError` for logic that cannot await state. */
  const initErrorRef = useRef<string | null>(null);

  /**
   * Resolver for callers waiting on WASM initialisation (e.g. the
   * conversion flow). Resolved by the worker's `ready` message.
   */
  const initWaitersRef = useRef<Array<{
    resolve: () => void;
    reject: (reason: unknown) => void;
  }>>([]);

  const entries = useFileStore((s) => s.entries);

  // ── 1. Worker lifecycle (lazy) ────────────────────────────

  /**
   * Lazily create the Worker and kick off WASM initialisation on the
   * first queued file. This defers the ~1.1 MB `converter.wasm` download
   * until the user actually adds a file, so opening the page without
   * selecting files no longer pays for the full WASM transfer.
   */
  const ensureWorker = useCallback(() => {
    if (workerRef.current) return;

    // A fresh worker is starting: clear any previous init failure so a
    // retry can succeed and `waitForInit` waits for this attempt.
    initErrorRef.current = null;
    setInitError(null);

    const worker = new Worker(
      new URL('../worker/converter.worker.ts', import.meta.url),
      { type: 'module' },
    );

    workerRef.current = worker;

    worker.onmessage = (e: MessageEvent<WorkerOutMessage>) => {
      const msg = e.data;

      switch (msg.type) {
        case 'ready': {
          if (msg.ok) {
            readyRef.current = true;
            initErrorRef.current = null;
            setIsReady(true);
            setInitError(null);
            const waiters = initWaitersRef.current;
            initWaitersRef.current = [];
            for (const w of waiters) w.resolve();
          } else {
            // WASM initialisation failed: surface the real cause and
            // tear the worker down so a later attempt can retry.
            const message =
              msg.error || 'WASM initialisation failed';
            readyRef.current = false;
            initErrorRef.current = message;
            setIsReady(false);
            setInitError(message);

            const waiters = initWaitersRef.current;
            initWaitersRef.current = [];
            for (const w of waiters) w.reject(new Error(message));

            workerRef.current?.terminate();
            workerRef.current = null;
          }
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
  }, []);

  // Terminate the Worker when the component unmounts to avoid leaked
  // workers and stale WASM state.
  useEffect(() => {
    return () => {
      workerRef.current?.terminate();
      workerRef.current = null;
      readyRef.current = false;
      setIsReady(false);
      const waiters = initWaitersRef.current;
      initWaitersRef.current = [];
      for (const w of waiters) {
        w.reject(new Error('Component unmounted'));
      }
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

  /**
   * Resolve once the Worker has finished WASM initialisation, or reject
   * with the real error if initialisation failed. Ensures the conversion
   * flow never sends `convert` jobs before `init` has completed — the
   * worker would otherwise reject them with "WASM module not initialised".
   */
  const waitForInit = useCallback(async () => {
    if (readyRef.current) return;
    if (initErrorRef.current) {
      throw new Error(initErrorRef.current);
    }

    await new Promise<void>((resolve, reject) => {
      initWaitersRef.current.push({ resolve, reject });
    });
  }, []);

  // ── 3. Metadata enrichment (auto on new queued entries) ───

  useEffect(() => {
    // Lazily spin up the Worker on the first queued file. When the
    // Worker reports `ready`, `isReady` flips and this effect re-runs
    // with `readyRef.current === true` to enrich the pending entries.
    const hasQueued = entries.some((e) => e.status === 'queued');
    if (hasQueued && !readyRef.current) {
      ensureWorker();
    }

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
        if (useFileStore.getState().isCancelled) {
          store.updateEntry(entry.id, { status: 'cancelled' });
        } else {
          store.updateEntry(entry.id, {
            status: 'error',
            errorMessage: String(err),
          });
        }
      }
    }
  }, [entries, isReady, sendAndWait, ensureWorker]);

  // ── 4. Conversion flow ────────────────────────────────────

  const startConversion = useCallback(async () => {
    const store = useFileStore.getState();
    store.setCancelled(false);
    store.setConverting(true);

    try {
      // Ensure the Worker exists and the WASM module is initialised
      // before sending any `convert` job. Without this wait, a fast
      // click on "Convert All" right after adding files could race the
      // ~1.1 MB WASM download and fail with "WASM module not initialised".
      if (!readyRef.current) {
        if (!workerRef.current) {
          ensureWorker();
        }
        await waitForInit();
      }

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
          if (useFileStore.getState().isCancelled) {
            store.updateEntry(entry.id, { status: 'cancelled' });
          } else {
            store.updateEntry(entry.id, {
              status: 'error',
              errorMessage: String(err),
            });
          }
        }
      }
    } catch (err) {
      // Initialisation failed: mark every pending file with the real
      // cause instead of leaving them stuck in `queued`.
      if (!useFileStore.getState().isCancelled) {
        const message = err instanceof Error ? err.message : String(err);
        for (const entry of useFileStore.getState().entries) {
          if (entry.status === 'queued' || entry.status === 'analyzing') {
            store.updateEntry(entry.id, {
              status: 'error',
              errorMessage: message,
            });
          }
        }
      }
    } finally {
      store.setConverting(false);
    }
  }, [ensureWorker, sendAndWait, waitForInit]);

  // ── 5. Cancel ─────────────────────────────────────────────

  const cancelConversion = useCallback(() => {
    const store = useFileStore.getState();
    store.setCancelled(true);

    // A synchronous WASM call blocks the worker's message loop, so a
    // cancel message cannot interrupt it reliably. Terminate the worker
    // instead; the browser can stop the in-flight conversion immediately.
    const worker = workerRef.current;
    if (worker) {
      worker.terminate();
      workerRef.current = null;
    }
    readyRef.current = false;
    setIsReady(false);

    const cancellationError = new Error('Conversion cancelled');
    for (const resolver of pendingResolversRef.current.values()) {
      resolver.reject(cancellationError);
    }
    pendingResolversRef.current.clear();

    const initWaiters = initWaitersRef.current;
    initWaitersRef.current = [];
    for (const waiter of initWaiters) {
      waiter.reject(cancellationError);
    }

    // Mark every file that did not finish before cancellation.
    for (const entry of useFileStore.getState().entries) {
      if (
        entry.status === 'queued' ||
        entry.status === 'analyzing' ||
        entry.status === 'converting'
      ) {
        store.updateEntry(entry.id, { status: 'cancelled' });
      }
    }

    // Do not make the user wait for a synchronous WASM call to unwind.
    store.setConverting(false);
  }, []);

  return { startConversion, cancelConversion, isReady, initError };
}
