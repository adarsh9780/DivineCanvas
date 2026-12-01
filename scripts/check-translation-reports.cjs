const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { DatabaseSync } = require('node:sqlite');
const ts = require('typescript');

const source = fs.readFileSync('src/translationReports.ts', 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;

async function run() {
  const responses = [
    new Response('<html>bad request</html>', { status: 400 }),
    new Response('created', { status: 201 }),
    new Response('{"type":"row_already_exists"}', { status: 409 }),
    new Response('try later', { status: 429, headers: { 'Retry-After': '120' } }),
  ];
  let now = 10_000;
  function openClient() {
    const api = {};
    vm.runInNewContext(compiled, {
      exports: api, AbortController, setTimeout, clearTimeout, Date: { now: () => now, parse: Date.parse },
      process: { env: {
        EXPO_PUBLIC_APPWRITE_ENDPOINT: 'https://example.invalid/v1',
        EXPO_PUBLIC_APPWRITE_PROJECT_ID: 'project',
        EXPO_PUBLIC_APPWRITE_DATABASE_ID: 'database',
        EXPO_PUBLIC_APPWRITE_REPORTS_TABLE_ID: 'reports',
      } },
      fetch: async () => {
        assert.ok(responses.length, 'unexpected network retry');
        return responses.shift();
      },
    });
    return api;
  }
  const sqlite = new DatabaseSync(':memory:');
  try {
    sqlite.exec(`
      CREATE TABLE translation_report_queue (id TEXT PRIMARY KEY, payload TEXT NOT NULL, rejected INTEGER NOT NULL DEFAULT 0);
      INSERT INTO translation_report_queue (id, payload) VALUES ('invalid', '{}'), ('sent', '{}'), ('duplicate', '{}'), ('retry', '{}');
    `);
    const database = {
      execAsync: async sql => sqlite.exec(sql),
      getFirstAsync: async (sql, ...params) => sqlite.prepare(sql).get(...params),
      getAllAsync: async (sql, ...params) => sqlite.prepare(sql).all(...params),
      runAsync: async (sql, ...params) => sqlite.prepare(sql).run(...params),
    };
    const api = openClient();
    await api.migrateTranslationReportQueue(database);
    await api.migrateTranslationReportQueue(database);
    await api.flushTranslationReports(database);
    assert.equal(responses.length, 0);
    const pending = sqlite.prepare('SELECT * FROM translation_report_queue ORDER BY id').all();
    assert.deepEqual(pending.map(row => [row.id, row.rejected, row.attempts, row.next_retry_at]), [
      ['invalid', 1, 0, 0], ['retry', 0, 1, 130_000],
    ]);

    const restarted = openClient();
    responses.push(new Response('not yet authorized', { status: 403 }));
    now += 119_999;
    assert.equal(await restarted.flushTranslationReports(database, 'retry'), 'queued');
    assert.equal(responses.length, 1);
    now += 1;
    assert.equal(await restarted.flushTranslationReports(database, 'retry'), 'queued');
    assert.equal(responses.length, 0);
    assert.equal(sqlite.prepare("SELECT next_retry_at FROM translation_report_queue WHERE id = 'retry' AND rejected = 0").get().next_retry_at, 190_000);

    responses.push(new Response('created', { status: 201 }));
    now = 190_000;
    assert.equal(await openClient().flushTranslationReports(database, 'retry'), 'sent');
    assert.deepEqual(sqlite.prepare('SELECT id FROM translation_report_queue').all().map(row => row.id), ['invalid']);
  } finally {
    sqlite.close();
  }
  console.log('PASS: legacy reports survive migration, retry delays survive a restart, and temporary authorization failures can recover.');
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
