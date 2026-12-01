export type DictionaryMeaning = {partOfSpeech: string; definitions: string[]};

const labels: Record<string, string> = {n: 'Noun', v: 'Verb', a: 'Adjective', s: 'Adjective', r: 'Adverb'};

export function englishLookupTerms(input: string): Set<string> {
  const word = input.toLowerCase().replace(/^[^a-z]+|[^a-z]+$/g, '');
  if (!word) return new Set<string>();
  const candidates = new Set([word]);
  if (word.endsWith('ies')) candidates.add(`${word.slice(0, -3)}y`);
  if (word.endsWith('es')) candidates.add(word.slice(0, -2));
  if (word.endsWith('s')) candidates.add(word.slice(0, -1));
  if (word.endsWith('ed')) { candidates.add(word.slice(0, -2)); candidates.add(word.slice(0, -1)); }
  if (word.endsWith('ing')) { candidates.add(word.slice(0, -3)); candidates.add(`${word.slice(0, -3)}e`); }
  return candidates;
}

export function groupDefinitions(rows: Iterable<{part: string; definition: string}>): DictionaryMeaning[] {
  const groups = new Map<string, Set<string>>();
  for (const {part, definition} of rows) {
    const values = groups.get(part) ?? new Set<string>();
    values.add(definition);
    groups.set(part, values);
  }
  return Array.from(groups, ([part, values]) => ({partOfSpeech: labels[part] ?? part, definitions: [...values]}));
}

