import hi from './data/ui-hi.json';
export type AppLanguage = 'en' | 'hi';
export const translate = (language:AppLanguage, english:string):string => language === 'hi' ? (hi as Record<string,string>)[english] ?? english : english;

// Context distinguishes identical English copy that needs different translations.
export function translateUiVariant(t:(key:string)=>string, english:string, context:string):string {
  const key = `${english} [${context}]`;
  const result = t(key);
  return result === key ? english : result;
}

export function formatUiMessage(template:string, ...values:(string|number)[]):string {
  return template.replace(/\{(\d+)\}/g, (placeholder, index) => String(values[Number(index)] ?? placeholder));
}

export function localizeChapterTitle(title:string, language:AppLanguage, t:(key:string)=>string):string {
  if (language === 'en') return title;
  return t(title).replace(/Vol\. ([IVX]+) · Chapter (.+)/, (_match, volume, chapter) =>
    formatUiMessage(t('Vol. {0} · Chapter {1}'), volume, chapter),
  );
}

export function localizeChapterDetail(detail:string, language:AppLanguage, t:(key:string)=>string):string {
  if (language === 'en') return detail;
  return detail.replace(/VOLUME ([IVX]+) · ENTRY (\d+)/, (_match, volume, entry) =>
    formatUiMessage(t('VOLUME {0} · ENTRY {1}'), volume, entry),
  );
}

export function localizeChapterProgress(label:string, language:AppLanguage, unit:'verse'|'passage', t:(key:string)=>string):string {
  if (language === 'en') return label;
  return label.replace(/^Not started · (\d+) (?:verses|passages)$/, (_match,count) =>
    formatUiMessage(t(unit === 'verse' ? 'Not started · {0} verses' : 'Not started · {0} passages'),count),
  ).replace(/^(?:Verses?|Passages?) ([\d–]+) of (\d+)$/, (_match,position,total) =>
    formatUiMessage(t(unit === 'verse' ? 'Verse {0} of {1}' : 'Passage {0} of {1}'),position,total),
  );
}
