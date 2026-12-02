import type { SpeechEngine } from './engine';
import type { ModelSession } from './modelSession';
import type { VoiceModel } from './models';

/** Keeps engine swaps, synthesis, downloads, and removals in one serial queue. */
export function createVoiceWork(session: ModelSession) {
  let pending: Promise<unknown> = Promise.resolve();
  let maintenance: AbortController | null = null;
  const previews = new Map<symbol, VoiceModel>();

  function run<T>(model: VoiceModel, work: (engine: SpeechEngine) => Promise<T>, signal?: AbortSignal): Promise<T> {
    const next = pending.then(async () => {
      if (signal?.aborted) throw new Error('Speech cancelled.');
      const engine = await session.engine(model);
      if (signal?.aborted) throw new Error('Speech cancelled.');
      return work(engine);
    });
    pending = next.catch(() => {});
    return next;
  }

  return {
    run,
    isBusy: () => maintenance !== null,
    isPreviewing: (model: VoiceModel) => Array.from(previews.values()).includes(model),
    beginPreview(model: VoiceModel) {
      if (maintenance) return;
      const token = Symbol();
      previews.set(token, model);
      return () => { previews.delete(token); };
    },
    async maintain<T>(work: (signal: AbortSignal) => Promise<T>): Promise<T | undefined> {
      if (maintenance) return;
      const controller = new AbortController();
      maintenance = controller;
      try {
        return await work(controller.signal);
      } finally {
        maintenance = null;
      }
    },
    cancelMaintenance() { maintenance?.abort(); },
    dispose() {
      maintenance?.abort();
      const disposal = pending.then(() => session.dispose());
      pending = disposal.catch(() => {});
      return disposal;
    },
  };
}
