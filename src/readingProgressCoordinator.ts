import { createFeatureStore } from './featureStore';
import type { ProgressSnapshot } from './readingProgressStore';

type Position = {bookId:string; chapter:number; passageId:string};

export function createReadingProgressCoordinator() {
  const state = createFeatureStore<ProgressSnapshot>({allPositions:{},allLast:{}});
  const revisions = new Map<string,number>();
  let writes: Promise<unknown> = Promise.resolve();

  function enqueue<T>(work: () => Promise<T>) {
    const result = writes.then(work);
    writes = result.catch(() => {});
    return result;
  }

  function publish({bookId, chapter, passageId}: Position) {
    const {allPositions,allLast} = state.getSnapshot();
    if (allLast[bookId] === passageId && allPositions[bookId]?.[chapter] === passageId) return;
    state.update({
      allLast:{...allLast,[bookId]:passageId},
      allPositions:{...allPositions,[bookId]:{...allPositions[bookId],[chapter]:passageId}},
    });
  }

  return {
    getSnapshot:state.getSnapshot,
    subscribe:state.subscribe,
    hydrate:state.update,
    settled:() => writes,
    saveLocal(position: Position, persist: () => Promise<void>) {
      const {bookId} = position;
      revisions.set(bookId,(revisions.get(bookId) ?? 0)+1);
      publish(position);
      return enqueue(persist);
    },
    mergeRemote(position: Position, signal: AbortSignal, isNewer: () => Promise<boolean>, persist: () => Promise<void>) {
      return enqueue(async () => {
        const {bookId} = position;
        const revision = revisions.get(bookId);
        if (signal.aborted || !await isNewer() || signal.aborted || revisions.get(bookId) !== revision) return;
        await persist();
        if (!signal.aborted && revisions.get(bookId) === revision) publish(position);
      });
    },
  };
}

export type ReadingProgressCoordinator = ReturnType<typeof createReadingProgressCoordinator>;
