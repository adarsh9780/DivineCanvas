// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { createFeatureScope, shallowEqual } from '../src/featureScope';
import { chapterPassageSource } from '../src/passageSource';
import { createReadingSession } from '../src/readingSession';
import { useReaderPositionNavigation } from '../src/useReaderPositionNavigation';
import { useStoreSelector } from '../src/useStoreSelector';
import type { Book } from '../src/book';

it('keeps a chapter preview temporary, saves the jump, and leaves Profile settings isolated', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const container = document.createElement('div');
  const root = createRoot(container);
  const sources = chapterPassageSource([{number:1,title:'Chapter',start:0,count:3,idPrefix:'chapter'}]);
  const book:Book = {id:'test',title:'Book',shortTitle:'Book',cover:undefined,languages:['hi'],
    progressUnit:'passage',passages:sources,chapters:[{number:1,title:'Chapter'}]};
  const session = createReadingSession(book.id);
  session.openBook(book,'chapter:1');
  const scroll = vi.fn();
  const invalidate = vi.fn();
  const back = vi.fn();
  const returnToReader = vi.fn();
  const saved = vi.fn((position:number) => session.jumpToPassage(book,sources.at(position)!.id));
  const {Provider,useStateSlice} = createFeatureScope<{fontSize:number}>('Appearance');
  const profileRender = vi.fn();

  function Profile() {
    useStateSlice(({fontSize}) => ({fontSize}), shallowEqual);
    profileRender();
    return null;
  }
  let navigation!:ReturnType<typeof useReaderPositionNavigation>;
  function Reader() {
    const position = useStoreSelector(session, state => state.previewPosition ?? state.position);
    navigation = useReaderPositionNavigation({
      position, active:true, session, scroll:{current:scroll}, rememberPosition:saved,
      invalidateNarration:invalidate, back, returnToReader,
    });
    return <output>{position}</output>;
  }

  try {
    await act(async () => root.render(<Provider value={{fontSize:26}}><Reader/><Profile/></Provider>));
    const renders = profileRender.mock.calls.length;
    await act(async () => navigation.previewChapterPosition(1));
    expect(container.textContent).toBe('1');
    expect(scroll).toHaveBeenCalledWith(1,false);
    expect(invalidate).toHaveBeenCalledOnce();
    expect(saved).not.toHaveBeenCalled();
    expect(session.getPosition()).toBe(0);
    await act(async () => navigation.jump(2));
    expect(session.getSnapshot().passageId).toBe('chapter:3');
    expect(session.getSnapshot().previewPosition).toBeNull();
    expect(returnToReader).toHaveBeenCalledOnce();
    expect(back).toHaveBeenCalledOnce();
    expect(profileRender).toHaveBeenCalledTimes(renders);
  } finally {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  }
});
