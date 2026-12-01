const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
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
  const api = {};
  vm.runInNewContext(compiled, {
    exports: api, AbortController, setTimeout, clearTimeout, Date: { now: () => now },
    process: { env: {
      EXPO_PUBLIC_APPWRITE_ENDPOINT: 'https://example.invalid/v1',
      EXPO_PUBLIC_APPWRITE_PROJECT_ID: 'project',
      EXPO_PUBLIC_APPWRITE_DATABASE_ID: 'database',
      EXPO_PUBLIC_APPWRITE_REPORTS_TABLE_ID: 'reports',
    } },
    fetch: async () => responses.shift(),
  });
  const changes = [];
  const database = {
    getAllAsync: async (_sql, reportId) => (reportId ? [reportId] : ['invalid', 'sent', 'duplicate', 'retry']).map(id => ({ id, payload: '{}' })),
    runAsync: async (sql, id) => changes.push([sql.split(' ')[0], id]),
  };
  await api.flushTranslationReports(database);
  assert.deepEqual(changes, [['UPDATE', 'invalid'], ['DELETE', 'sent'], ['DELETE', 'duplicate']]);
  assert.equal(responses.length, 0);
  responses.push(new Response('created', { status: 201 }));
  now += 119_999;
  assert.equal(await api.flushTranslationReports(database, 'retry'), 'queued');
  assert.equal(responses.length, 1);
  now += 1;
  assert.equal(await api.flushTranslationReports(database, 'retry'), 'sent');
  assert.deepEqual(changes.at(-1), ['DELETE', 'retry']);
  console.log('PASS: malformed report errors do not block later reports, and transient failures remain queued.');
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
