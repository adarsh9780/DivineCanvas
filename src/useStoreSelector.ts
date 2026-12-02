import { useSyncExternalStoreWithSelector } from 'use-sync-external-store/with-selector';
import type { FeatureStore } from './featureStore';

export function useStoreSelector<State, Selection>(
  store: FeatureStore<State>,
  select: (state: State) => Selection,
  equal?: (previous: Selection, next: Selection) => boolean,
): Selection {
  return useSyncExternalStoreWithSelector(store.subscribe, store.getSnapshot, store.getSnapshot, select, equal);
}
