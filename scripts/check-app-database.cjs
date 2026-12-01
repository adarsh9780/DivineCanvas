const assert = require('node:assert/strict');
const fs = require('node:fs');
const { DatabaseSync } = require('node:sqlite');
const ts = require('typescript');

const database = new DatabaseSync(':memory:');
const modules = new Map();
let opens = 0;
const sql = {
  execAsync: async statement => database.exec(statement),
  getFirstAsync: async (statement, ...args) => database.prepare(statement).get(...args),
  getAllAsync: async (statement, ...args) => database.prepare(statement).all(...args),
  runAsync: async (statement, ...args) => database.prepare(statement).run(...args),
  withTransactionAsync: async run => {
    database.exec('BEGIN');
    try {
      await run();
      database.exec('COMMIT');
    } catch (error) {
      database.exec('ROLLBACK');
      throw error;
    }
  },
};

function load(name) {
  if (modules.has(name)) return modules.get(name);
  const source = fs.readFileSync(`src/${name}.ts`, 'utf8');
  const text = ts.transpileModule(source, {compilerOptions:{module:ts.ModuleKind.CommonJS,esModuleInterop:true}}).outputText;
  const exports = {};
  new Function('exports', 'require', text)(exports, id => {
    if (id === 'expo-sqlite') return {openDatabaseAsync:async () => { opens++; return sql; }};
    if (id === './accountSession') return {};
    if (id.endsWith('.json')) return require(`../src/${id}`);
    if (id.endsWith('.jpg') || id.endsWith('.png') || id.endsWith('.webp')) return 0;
    return id.startsWith('./') ? load(id.slice(2)) : require(id);
  });
  modules.set(name, exports);
  return exports;
}

async function main() {
  database.exec(`
    CREATE TABLE saves (id TEXT PRIMARY KEY, note TEXT NOT NULL DEFAULT '');
    CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE translation_report_queue (id TEXT PRIMARY KEY, payload TEXT NOT NULL, rejected INTEGER NOT NULL DEFAULT 0);
    INSERT INTO settings VALUES ('position', 'gita-1972:1:text-1'), ('language', 'hi'), ('app-language', 'hi');
    INSERT INTO translation_report_queue (id, payload) VALUES ('queued', '{}');
  `);
  try {
    const {openAppDatabase, saveAppSetting, writeAppDatabase} = load('appDatabase');
    await Promise.all([openAppDatabase(), openAppDatabase(), saveAppSetting('prashnavali-sound', 'false')]);
    assert.equal(opens, 1);
    const setting = database.prepare('SELECT value FROM settings WHERE key = ?');
    assert.equal(setting.get('app-language').value, 'hi');
    assert.equal(setting.get('language').value, 'sa');
    assert.equal(setting.get('prashnavali-sound').value, 'false');
    const migrated = database.prepare("SELECT value FROM settings WHERE key = 'book-position:gita-hansi'").get();
    assert.equal(migrated.value, 'gita-hansi:1:1');
    assert.equal(database.prepare("SELECT next_retry_at FROM translation_report_queue WHERE id = 'queued'").get().next_retry_at, 0);
    await assert.rejects(writeAppDatabase(async () => { throw new Error('write error'); }));
    await Promise.all([saveAppSetting('app-language', 'en'), saveAppSetting('app-language', 'hi')]);
    assert.equal(setting.get('app-language').value, 'hi');
  } finally {
    database.close();
  }
  console.log('PASS: callers share one database, legacy progress and reports survive migration, and preference writes retain their order.');
}
main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
