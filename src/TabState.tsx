import { createContext, useCallback, useContext, useSyncExternalStore } from 'react';
import { createFeatureStore } from './featureStore';
import type { ColorTheme } from './readingAppearance';

type TabState = {colorTheme: ColorTheme; hideTabs: boolean};

export function createTabStore() {
  return createFeatureStore<TabState>({colorTheme:'paper',hideTabs:false});
}
export type TabStore = ReturnType<typeof createTabStore>;
export const TabStateContext = createContext<TabStore | null>(null);

export function useTabState<Value>(selector: (state: TabState) => Value) {
  const store = useContext(TabStateContext);
  if (!store) throw new Error('Missing tab state store');
  const snapshot = useCallback(() => selector(store.getSnapshot()), [selector,store]);
  return useSyncExternalStore(store.subscribe,snapshot,snapshot);
}
