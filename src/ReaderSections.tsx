import React, { createContext, useContext } from 'react';
import type { BookInformationState } from './BookInformation';
import type { DictionaryResultState } from './DictionaryResult';
import type { ColorTheme } from './readingAppearance';

import type { PassageNavigationItem } from './PassageNavigationList';
import type { BooksScreenProps } from './BooksScreen';

export type SettingsPage = 'menu' | 'account' | 'reading' | 'appearance' | 'playback' | 'music' | 'downloads' | 'walkthroughs' | 'dictionary' | 'language' | 'credits' | 'privacy' | 'chapter-images' | 'chapter-select';
type ReaderSections = {booksScreen:BooksScreenProps; renderBookScreen:(view:'books'|'read'|'saved'|'chapters', content?:React.ReactNode)=>React.ReactNode; activateBookScreen:(view:'books'|'read'|'saved'|'chapters')=>void; immersive:boolean; chapterScrubbing:boolean; chapters:{items:PassageNavigationItem[]; onSelect(position:number):void}; saved:{items():PassageNavigationItem[]; onSelect(position:number):void}; renderSettings:(page:SettingsPage)=>React.ReactNode; colorTheme:ColorTheme; hideTabs:boolean; bookInformation:BookInformationState; dictionaryResult:DictionaryResultState; clearBookInfo:()=>void; clearDictionary:()=>void; noteEditor:{id:string; initial:string; save:(note:string)=>Promise<boolean>; close:()=>void}|null};
export const ReaderSectionsContext = createContext<ReaderSections | null>(null);
export function useReaderSections():ReaderSections {
  const value=useContext(ReaderSectionsContext);
  if (!value) throw new Error('Missing reader sections provider');
  return value;
}
