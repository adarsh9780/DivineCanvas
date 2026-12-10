const assert = require('node:assert/strict');
const fs = require('node:fs');
const { DatabaseSync } = require('node:sqlite');
const ts = require('typescript');

const api = {};
new Function('exports', ts.transpileModule(fs.readFileSync('src/sqliteBookText.ts', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS },
}).outputText)(api);

async function run() {
  const db = new DatabaseSync(':memory:');
  db.exec(`CREATE TABLE passages(position INTEGER PRIMARY KEY, id TEXT, en TEXT, hi TEXT, sa TEXT);
    INSERT INTO passages VALUES (4, 'gita:1:5', 'Next', 'आगे', 'अग्रे'), (5, 'gita:1:6', 'Verse', 'श्लोक', 'श्लोकः')`);
  const params = args => Array.isArray(args[0]) ? args[0] : args;
  const reader = api.sqliteBookText({
    getFirstAsync: async (sql, ...args) => db.prepare(sql).get(...params(args)) ?? null,
    getAllAsync: async (sql, ...args) => db.prepare(sql).all(...params(args)),
    closeAsync: async () => db.close(),
  });
  const passage = await reader.readAt(5);
  assert.equal(passage.hi, 'श्लोक');
  assert.equal(await reader.readAt(9), null);
  assert.deepEqual(Object.keys(await reader.readWindow(3, 4)), ['4']);
  const saved = await reader.readSaved([...Array.from({length: 100}, (_, i) => `absent:${i}`), 'gita:1:6']);
  assert.deepEqual(Object.keys(saved), ['gita:1:6']);
  assert.equal(saved['gita:1:6'].sa, passage.sa);
  assert.deepEqual(await reader.readSaved([]), {});
  const search = async query => (await reader.search(query)).map(row => ({...row}));
  assert.deepEqual(await search('VERSE'), [{id:'gita:1:6', language:'en', excerpt:'Verse'}]);
  assert.deepEqual(await search('आगे'), [{id:'gita:1:5', language:'hi', excerpt:'आगे'}]);
  assert.deepEqual(await search('श्लोकः'), [{id:'gita:1:6', language:'sa', excerpt:'श्लोकः'}]);
  assert.deepEqual(await reader.search('%'), []);
  const insert = db.prepare('INSERT INTO passages VALUES (?, ?, ?, ?, ?)');
  for (let index = 10; index < 30; index++) insert.run(index, `test:${index}`, 'Repeated verse', '', '');
  assert.equal((await reader.search('verse')).length, 12);
  await reader.close();
  console.log('PASS: reading by position, language, and saved IDs works across the book interface.');
}
run().catch(error => { console.error(error); process.exitCode = 1; });
