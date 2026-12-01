const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const ts = require('typescript');

const api = {};
new Function('exports', ts.transpileModule(readFileSync('src/speech/modelSession.ts', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS },
}).outputText)(api);

async function run() {
  const events = [];
  const session = api.createModelSession(model => {
    events.push(`open:${model}`);
    return {dispose: async () => { events.push(`close:${model}`); }};
  });
  const first = await session.engine('paradee');
  assert.equal(await session.engine('paradee'), first);
  const [second, repeated] = await Promise.all([session.engine('kokoro'), session.engine('kokoro')]);
  assert.equal(second, repeated);
  assert.notEqual(first, second);
  await session.dispose();
  await session.dispose();
  assert.deepEqual(events, ['open:paradee', 'close:paradee', 'open:kokoro', 'close:kokoro']);
  console.log('PASS: changing a voice model releases the old engine and reuses the selected one.');
}

run().catch(error => { console.error(error); process.exitCode = 1; });
