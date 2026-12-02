import type { ReadingLanguage } from './book';
import type { DictionaryMeaning } from './dictionaryTerms';
import type { DictionaryRepository, OfflineDictionary } from './dictionaryRepository';
import { createFeatureStore } from './featureStore';

type Lookup = {
  word: string;
  language: ReadingLanguage;
  status: 'prompt' | 'loading' | 'results' | 'error' | 'unsupported';
  error?: 'download' | 'lookup';
  meanings: DictionaryMeaning[];
};

export function createDictionaryLookup(repository: DictionaryRepository, supported: boolean) {
  const english = repository.forPair('en', 'en');
  const state = createFeatureStore({
    lookup: null as Lookup | null,
    installed: !!english?.available(),
    progress: null as number | null,
  });
  let request = 0;
  let installing: {dictionary: OfflineDictionary; task: Promise<void>} | undefined;
  let removing = false;
  function install(dictionary: OfflineDictionary) {
    if (installing?.dictionary === dictionary) return installing.task;
    if (installing || removing) return Promise.reject(new Error('A dictionary change is already in progress.'));
    const task = Promise.resolve().then(() => dictionary.install(progress => {
      state.update({...state.getSnapshot(), progress});
    })).finally(() => {
      installing = undefined;
      state.update({...state.getSnapshot(), progress:null, installed:!!english?.available()});
    });
    installing = {dictionary, task};
    state.update({...state.getSnapshot(), progress:0});
    return task;
  }
  return {
    getSnapshot: state.getSnapshot,
    subscribe: state.subscribe,
    english,
    clear() {
      request++;
      state.update({...state.getSnapshot(), lookup:null});
    },
    async show(word: string, language: ReadingLanguage, download = false) {
      const id = ++request;
      const publish = (status: Lookup['status'], meanings: DictionaryMeaning[] = [], error?: Lookup['error']) => {
        if (id === request) state.update({...state.getSnapshot(), lookup:{word, language, status, meanings, error}});
      };
      const dictionary = supported ? repository.forPair(language, 'en') : undefined;
      if (!dictionary) { publish('unsupported'); return; }
      if (!download && !dictionary.available()) { publish('prompt'); return; }
      publish('loading');
      try {
        if (download && !dictionary.available()) await install(dictionary);
        await new Promise<void>(resolve => setTimeout(resolve, 50));
        if (id !== request) return;
        publish('results', await dictionary.lookup(word));
      } catch {
        publish('error', [], download ? 'download' : 'lookup');
      }
    },
    installEnglish: () => english ? install(english) : Promise.resolve(),
    async removeEnglish() {
      if (!english || installing || removing) return;
      removing = true;
      try { await english.remove(); }
      finally {
        removing = false;
        state.update({...state.getSnapshot(), installed:english.available()});
      }
    },
  };
}

export type DictionaryLookup = ReturnType<typeof createDictionaryLookup>;
