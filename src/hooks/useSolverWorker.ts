import { useCallback, useEffect, useRef } from 'react';
import type { Envelope, WorkerReply, WorkerRequest, WorkerResponseMap } from '../workers/protocol';
import { handleRequest } from '../workers/handle';

type Pending = { resolve: (v: unknown) => void; reject: (e: Error) => void };

/**
 * Runs engine calls in a Web Worker so long searches never block the UI.
 * Falls back to the main thread when workers are unavailable. `cancel` kills
 * the worker (aborting any running search) and starts a fresh one.
 */
export function useSolverWorker() {
  const workerRef = useRef<Worker | null>(null);
  const pending = useRef(new Map<number, Pending>());
  const nextId = useRef(1);

  const spawn = useCallback(() => {
    if (typeof Worker === 'undefined') return null;
    try {
      const worker = new Worker(new URL('../workers/solver.worker.ts', import.meta.url), {
        type: 'module',
      });
      worker.onmessage = (event: MessageEvent<WorkerReply>) => {
        const reply = event.data;
        const entry = pending.current.get(reply.id);
        if (!entry) return;
        pending.current.delete(reply.id);
        if (reply.ok) entry.resolve(reply.result);
        else entry.reject(new Error(reply.error));
      };
      worker.onerror = (event) => {
        for (const entry of pending.current.values()) entry.reject(new Error(event.message || 'Worker error'));
        pending.current.clear();
      };
      return worker;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    workerRef.current = spawn();
    return () => {
      workerRef.current?.terminate();
      workerRef.current = null;
    };
  }, [spawn]);

  const run = useCallback(
    <K extends WorkerRequest['type']>(
      req: Extract<WorkerRequest, { type: K }>,
    ): Promise<WorkerResponseMap[K]> => {
      const worker = workerRef.current;
      if (!worker) {
        return new Promise((resolve, reject) => {
          setTimeout(() => {
            try {
              resolve(handleRequest(req) as WorkerResponseMap[K]);
            } catch (err) {
              reject(err instanceof Error ? err : new Error(String(err)));
            }
          }, 0);
        });
      }
      const id = nextId.current++;
      return new Promise((resolve, reject) => {
        pending.current.set(id, { resolve: resolve as (v: unknown) => void, reject });
        const message: Envelope<WorkerRequest> = { id, ...req };
        worker.postMessage(message);
      });
    },
    [],
  );

  const cancel = useCallback(() => {
    workerRef.current?.terminate();
    for (const entry of pending.current.values()) entry.reject(new Error('cancelled'));
    pending.current.clear();
    workerRef.current = spawn();
  }, [spawn]);

  return { run, cancel };
}
