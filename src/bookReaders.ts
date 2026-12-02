import type { BookRepository, BookTextReader } from './bookRepository';

export function createBookReaders(repository: Pick<BookRepository,'open'>) {
  const readers = new Map<string,Promise<BookTextReader>>();
  const reads = new Map<string,Set<Promise<unknown>>>();
  const changes = new Map<string,Promise<unknown>>();

  function open(id:string) {
    const existing = readers.get(id);
    if (existing) return existing;
    const pending = repository.open(id).catch(error => {
      readers.delete(id);
      throw error;
    });
    readers.set(id,pending);
    return pending;
  }

  async function read<T>(id:string, work:(reader:BookTextReader)=>Promise<T>):Promise<T> {
    const change = changes.get(id);
    if (change) {
      await change.catch(() => {});
      return read(id,work);
    }
    const outstanding = reads.get(id) ?? new Set();
    reads.set(id,outstanding);
    const result = open(id).then(work);
    outstanding.add(result);
    try {
      return await result;
    } finally {
      outstanding.delete(result);
      if (!outstanding.size) reads.delete(id);
    }
  }

  async function duringChange<T>(id:string, work:()=>Promise<T>):Promise<T> {
    if (changes.has(id)) throw new Error('Book edition change already in progress');
    const change = Promise.resolve().then(async () => {
      await Promise.allSettled(reads.get(id) ?? []);
      const pending = readers.get(id);
      readers.delete(id);
      if (pending) await (await pending).close();
      return work();
    });
    changes.set(id,change);
    try {
      return await change;
    } finally {
      changes.delete(id);
    }
  }

  return {read,duringChange};
}
