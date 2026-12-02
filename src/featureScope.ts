import { createContext, createElement, useContext, useLayoutEffect, useState, type PropsWithChildren } from 'react';
import { createFeatureStore, type FeatureStore } from './featureStore';
import { useStoreSelector } from './useStoreSelector';

export function shallowEqual<T>(previous:T, next:T): boolean {
  if (Object.is(previous, next)) return true;
  if (!previous || !next || typeof previous !== 'object' || typeof next !== 'object') return false;
  const entries = Object.entries(previous);
  return entries.length === Object.keys(next).length && entries.every(([key, value]) =>
    Object.hasOwn(next, key) && Object.is(value, Reflect.get(next, key)),
  );
}

export function createFeatureScope<State>(name:string) {
  const Context = createContext<FeatureStore<State> | null>(null);

  function Provider({value, children}: PropsWithChildren<{value:State}>) {
    const [store] = useState(() => createFeatureStore(value));
    useLayoutEffect(() => store.update(value), [store, value]);
    return createElement(Context.Provider, {value:store}, children);
  }

  function useStateSlice<Selection>(select:(state:State)=>Selection, equal?:(a:Selection,b:Selection)=>boolean) {
    const store = useContext(Context);
    if (!store) throw new Error(`Missing ${name} provider`);
    return useStoreSelector(store, select, equal);
  }

  return {Provider, useStateSlice};
}
