const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const code = ts.transpileModule(fs.readFileSync('src/bookReaders.ts','utf8'), {
  compilerOptions:{module:ts.ModuleKind.CommonJS},
}).outputText;
const api = {};
new Function('exports',code)(api);

async function main() {
  const events = [];
  let edition = 'old';
  const readers = api.createBookReaders({
    async open() {
      const opened = edition;
      events.push('open '+opened);
      return { edition:opened, async close() { events.push('close '+opened); } };
    },
  });
  let finish;
  const blockedRead = new Promise(resolve => { finish = resolve; });
  const old = readers.read('gita',async reader => {
    await blockedRead;
    events.push('read '+reader.edition);
  });
  const replace = readers.duringChange('gita',async () => {
    edition = 'new';
    events.push('replace');
  });
  const next = readers.read('gita',async reader => events.push('read '+reader.edition));
  finish();
  await Promise.all([old,replace,next]);
  assert.deepEqual(events,['open old','read old','close old','replace','open new','read new']);
  await assert.rejects(readers.duringChange('gita',async () => {throw Error('canceled');}));
  assert.equal(await readers.read('gita',async reader => reader.edition),'new');
  console.log('PASS: edition changes drain active reads and release the reader after cancellation.');
}
main().catch(error => { console.error(error); process.exitCode=1; });
