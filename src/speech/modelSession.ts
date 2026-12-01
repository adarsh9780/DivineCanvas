import type { SpeechEngine } from './engine';
import type { VoiceModel } from './models';

export interface ModelSession {
  engine(model: VoiceModel): Promise<SpeechEngine>;
  dispose(): Promise<void>;
}

export function createModelSession(createEngine: (model: VoiceModel) => SpeechEngine): ModelSession {
  let active: { model: VoiceModel; engine: SpeechEngine } | undefined;
  let pending: Promise<unknown> = Promise.resolve();

  function serialize<T>(work: () => Promise<T>) {
    const next = pending.then(work);
    pending = next.catch(() => {});
    return next;
  }

  async function release() {
    const previous = active;
    active = undefined;
    await previous?.engine.dispose();
  }

  return {
    engine: model => serialize(async () => {
      if (active?.model === model) return active.engine;
      await release();
      const engine = createEngine(model);
      active = {model, engine};
      return engine;
    }),
    dispose: () => serialize(release),
  };
}
