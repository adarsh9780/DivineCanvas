const assert = require('node:assert/strict');
const fs = require('node:fs');
const { DatabaseSync } = require('node:sqlite');
const ts = require('typescript');

function load(name, imports = {}) {
  const code = ts.transpileModule(fs.readFileSync(`src/${name}.ts`, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText;
  const exports = {};
  new Function('exports', 'require', code)(exports, key => imports[key] ?? require(key));
  return exports;
}

async function main() {
  const terms = load('dictionaryTerms');
  const index = load('dictionaryIndex', { './dictionaryTerms': terms });
  const file = process.argv[2];
  const db = new DatabaseSync(file ?? ':memory:', { readOnly: Boolean(file) });
  try {
    const adapter = {
      getFirstAsync: async (sql, ...values) => db.prepare(sql).get(...values),
      getAllAsync: async (sql, ...values) => db.prepare(sql).all(...values),
    };
    if (file) {
      await index.verifyDictionaryIndex(adapter, { id: 'wordnet-2025', sourceLanguage: 'en', targetLanguage: 'en' });
      const legacy = load('dictionaryEngine', { './dictionaryTerms': terms });
      const archive = fs.readFileSync('resources/dictionary/english-wordnet-2025-json.zip');
      for (const word of ['Dharma', 'running', 'tries', 'better', 'unmatchedwordxyz']) {
        assert.deepEqual(await index.lookupDictionaryIndex(adapter, word, terms.englishLookupTerms), legacy.findMeanings(archive, word), word);
      }
    } else {
      db.exec(`
        PRAGMA user_version = 1;
        CREATE TABLE dictionary_metadata (id TEXT, source_language TEXT, target_language TEXT);
        INSERT INTO dictionary_metadata VALUES ('sample', 'sa', 'hi');
        CREATE TABLE definitions (term TEXT, part TEXT, definition TEXT, ordinal INTEGER PRIMARY KEY);
        CREATE INDEX definitions_term_ordinal ON definitions (term, ordinal);
        INSERT INTO definitions VALUES ('धर्म', 'n', 'कर्तव्य', 1), ('धर्म', 'n', 'कर्तव्य', 2),
          ('धर्म', 'n', 'नैतिक आचरण', 3);
      `);
      const identity = { id: 'sample', sourceLanguage: 'sa', targetLanguage: 'hi' };
      await index.verifyDictionaryIndex(adapter, identity);
      await assert.rejects(index.verifyDictionaryIndex(adapter, { ...identity, sourceLanguage: 'en' }));
      const exact = input => [input.normalize('NFC')];
      assert.deepEqual(await index.lookupDictionaryIndex(adapter, 'धर्म', exact), [{
        partOfSpeech: 'Noun', definitions: ['कर्तव्य', 'नैतिक आचरण'],
      }]);
      assert.deepEqual(await index.lookupDictionaryIndex(adapter, "' OR 1=1", exact), []);
    }
  } finally {
    db.close();
  }
  console.log('PASS: SQLite dictionary lookup preserves ordering and accepts language-specific term rules.');
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
