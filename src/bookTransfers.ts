import type { Book } from './book';
import type { BookEdition } from './bookCatalog';
import type { BookRepository } from './bookRepository';
import { createFeatureStore } from './featureStore';

export type BookTransfer = {id:string; progress:number};

export function createBookTransfers(
  repository: BookRepository,
  lifecycle: {duringChange<T>(id:string, work:()=>Promise<T>):Promise<T>; changed(id:string):void},
) {
  const status = createFeatureStore<BookTransfer | null>(null);
  let active: AbortController | null = null;
  let removing = false;

  return {
    getSnapshot:status.getSnapshot,
    subscribe:status.subscribe,
    cancel:() => active?.abort(),
    busy:() => active !== null || removing,
    async install(book:Book, edition:BookEdition):Promise<boolean> {
      if (active || removing) return false;
      const controller = new AbortController();
      active = controller;
      status.update({id:book.id, progress:0});
      try {
        return await lifecycle.duringChange(book.id, async () => {
          if (controller.signal.aborted) return false;
          await repository.install(book,edition,progress => status.update({id:book.id,progress}),controller.signal);
          lifecycle.changed(book.id);
          return !controller.signal.aborted;
        });
      } catch (error) {
        if (controller.signal.aborted) return false;
        throw error;
      } finally {
        active = null;
        status.update(null);
      }
    },
    async remove(id:string) {
      if (active || removing) return;
      removing = true;
      try {
        await lifecycle.duringChange(id, async () => {
          repository.remove(id);
          lifecycle.changed(id);
        });
      } finally {
        removing = false;
      }
    },
  };
}
