import type { Passage } from './book';

export type ChapterRange = { first: number; count: number };

export interface PassageSource {
  readonly length: number;
  at(position: number): Passage | undefined;
  indexOfId(id: string | undefined): number;
  chapterRange(chapter: number): ChapterRange | undefined;
}

type ChapterMetadata = {
  number: number;
  title: string;
  start: number;
  count: number;
  idPrefix: string;
};

export function chapterPassageSource(chapters: readonly ChapterMetadata[]): PassageSource {
  const length = chapters.length ? chapters[chapters.length - 1].start + chapters[chapters.length - 1].count : 0;
  const byNumber = new Map(chapters.map(chapter => [chapter.number, chapter]));
  const byPrefix = new Map(chapters.map(chapter => [chapter.idPrefix, chapter]));
  return {
    length,
    at(position) {
      if (!Number.isInteger(position) || position < 0 || position >= length) return;
      let left = 0, right = chapters.length - 1;
      while (left <= right) {
        const middle = Math.floor((left + right) / 2);
        const chapter = chapters[middle];
        if (position < chapter.start) right = middle - 1;
        else if (position >= chapter.start + chapter.count) left = middle + 1;
        else {
          const passage = position - chapter.start + 1;
          return {
            id:`${chapter.idPrefix}:${passage}`, chapter:chapter.number, chapterTitle:chapter.title,
            label:`PASSAGE ${passage}`, en:'', hi:'', sa:'',
          };
        }
      }
    },
    indexOfId(id) {
      if (!id) return -1;
      const separator = id.lastIndexOf(':');
      const chapter = byPrefix.get(id.slice(0, separator));
      const suffix = id.slice(separator + 1);
      if (!chapter || !/^[1-9][0-9]*$/.test(suffix)) return -1;
      const number = Number(suffix);
      return number <= chapter.count ? chapter.start + number - 1 : -1;
    },
    chapterRange(number) {
      const chapter = byNumber.get(number);
      return chapter && {first:chapter.start, count:chapter.count};
    },
  };
}

export function arrayPassageSource(entries: readonly Passage[]): PassageSource {
  const positions = new Map<string, number>();
  const chapters = new Map<number, ChapterRange>();
  entries.forEach((passage, index) => {
    positions.set(passage.id, index);
    const chapter = chapters.get(passage.chapter);
    if (chapter) chapter.count++;
    else chapters.set(passage.chapter, {first:index, count:1});
  });
  return {
    length: entries.length,
    at: position => entries[position],
    indexOfId: id => id === undefined ? -1 : positions.get(id) ?? -1,
    chapterRange: number => chapters.get(number),
  };
}
