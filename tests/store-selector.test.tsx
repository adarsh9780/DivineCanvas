// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFeatureStore } from '../src/featureStore';
import { createReadingSession } from '../src/readingSession';
import { chapterPassageSource } from '../src/passageSource';
import type { Book } from '../src/book';
import { useStoreSelector } from '../src/useStoreSelector';
import { createTabStore, TabStateContext, useTabState } from '../src/TabState';

describe('feature subscriptions in React', () => {
  let container: HTMLDivElement;
  let root: ReturnType<typeof createRoot>;
  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    container = document.createElement('div');
    root = createRoot(container);
  });
  afterEach(async () => {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  });

  it('caches a freshly allocated selection and compares equal slices across updates', async () => {
    const store = createFeatureStore({name:'Reader', count:0});
    const render = vi.fn();
    function Label({prefix}: {prefix:string}) {
      const selection = useStoreSelector(store, state => ({label:prefix + state.name}), (a,b) => a.label === b.label);
      render();
      return <span>{selection.label}</span>;
    }
    await act(async () => root.render(<Label prefix="Hi "/>));
    const initialRenders = render.mock.calls.length;
    await act(async () => store.update({name:'Reader',count:1}));
    expect(render).toHaveBeenCalledTimes(initialRenders);
    await act(async () => root.render(<Label prefix="Hello "/>));
    expect(container.textContent).toBe('Hello Reader');
    await act(async () => store.update({name:'Profile',count:1}));
    expect(container.textContent).toBe('Hello Profile');
  });

  it('renders a fresh object selector without an equality comparator in Strict Mode', async () => {
    const store = createFeatureStore({name:'Reader'});
    const render = vi.fn();
    function Label() {
      const {name} = useStoreSelector(store, state => ({name:state.name}));
      render();
      return <span>{name}</span>;
    }
    await act(async () => root.render(<React.StrictMode><Label/></React.StrictMode>));
    expect(container.textContent).toBe('Reader');
    await act(async () => store.update({name:'Profile'}));
    expect(container.textContent).toBe('Profile');
    expect(render.mock.calls.length).toBeLessThan(10);
  });

  it('updates committed reading position without updating an appearance subscriber', async () => {
    const tabStore = createTabStore();
    const session = createReadingSession('test');
    const book: Book = {
      id:'test', title:'Test book', shortTitle:'Test', cover:undefined, languages:['hi'], progressUnit:'passage',
      chapters:[{number:1,title:'Chapter'}],
      passages:chapterPassageSource([{number:1,title:'Chapter',start:0,count:2,idPrefix:'chapter'}]),
    };
    const appearanceRendered = vi.fn();
    function Appearance() {
      const theme = useTabState(state => state.colorTheme);
      appearanceRendered();
      return <span data-theme={theme}/>;
    }
    function Position() {
      return <span>{useStoreSelector(session, state => state.passageId)}</span>;
    }
    session.openBook(book, 'chapter:2');
    await act(async () => root.render(<TabStateContext.Provider value={tabStore}><Appearance/><Position/></TabStateContext.Provider>));
    expect(container.textContent).toBe('chapter:2');
    const initialRenders = appearanceRendered.mock.calls.length;
    await act(async () => session.previewPosition(0));
    expect(container.textContent).toBe('chapter:2');
    await act(async () => session.jumpToPassage(book, 'chapter:1'));
    await act(async () => tabStore.update({colorTheme:'paper',hideTabs:true}));
    expect(container.textContent).toBe('chapter:1');
    expect(appearanceRendered).toHaveBeenCalledTimes(initialRenders);
  });
});
