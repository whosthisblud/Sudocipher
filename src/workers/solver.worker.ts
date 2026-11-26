/// <reference lib="webworker" />
import { handleRequest } from './handle';
import type { Envelope, WorkerReply, WorkerRequest } from './protocol';

const scope = self as unknown as DedicatedWorkerGlobalScope;

scope.onmessage = (event: MessageEvent<Envelope<WorkerRequest>>) => {
  const { id, ...req } = event.data;
  let reply: WorkerReply;
  try {
    reply = { id, ok: true, result: handleRequest(req as WorkerRequest) };
  } catch (err) {
    reply = { id, ok: false, error: err instanceof Error ? err.message : String(err) };
  }
  scope.postMessage(reply);
};
