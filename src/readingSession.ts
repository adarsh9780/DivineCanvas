import type { Book, ReadingLanguage } from './book';
import { createFeatureStore } from './featureStore';

export type ReadingSessionState = {
  bookId:string;
  passageId:string | undefined;
  position:number;
  previewPosition:number | null;
  language:ReadingLanguage;
};

export function createReadingSession(bookId: string) {
  const state = createFeatureStore<ReadingSessionState>({
    bookId, passageId:undefined, position:0, previewPosition:null, language:'hi',
  });
  return {
    getSnapshot:state.getSnapshot,
    subscribe:state.subscribe,
    getPosition:() => state.getSnapshot().position,
    openBook(book: Book, passageId?:string, language = state.getSnapshot().language) {
      const position = Math.max(0,book.passages.indexOfId(passageId));
      const next = {
        bookId:book.id, position, passageId:book.passages.at(position)?.id, previewPosition:null,
        language:book.languages.includes(language) ? language : book.languages[0],
      };
      state.update(next);
      return next;
    },
    jumpToPassage(book: Book, passageId: string) {
      const current = state.getSnapshot();
      if (current.bookId !== book.id) return;
      const position = book.passages.indexOfId(passageId);
      if (position < 0) return;
      if (current.passageId !== passageId || current.position !== position || current.previewPosition !== null)
        state.update({...current,position,passageId,previewPosition:null});
    },
    previewPosition(position:number) {
      const current = state.getSnapshot();
      if (current.previewPosition !== position) state.update({...current,previewPosition:position});
    },
    setLanguage(language:ReadingLanguage) {
      const current = state.getSnapshot();
      if (current.language !== language) state.update({...current,language});
    },
  };
}

export type ReadingSession = ReturnType<typeof createReadingSession>;
