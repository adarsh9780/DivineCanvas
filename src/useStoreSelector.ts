import { useSyncExternalStoreWithSelector } from 'use-sync-external-store/with-selector';
import type { FeatureStore } from './featureStore';

// React caches selections per source snapshot, including freshly allocated slices.
// Supply equality to also reuse an unchanged slice across different source snapshots.
export function useStoreSelector<State, Selection>(
  store: FeatureStore<State>,
  select: (state: State) => Selection,
  equal?: (previous: Selection, next: Selection) => boolean,
): Selection {
  return useSyncExternalStoreWithSelector(store.subscribe, store.getSnapshot, store.getSnapshot, select, equal);
}
