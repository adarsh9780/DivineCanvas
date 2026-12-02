const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
function load(name, dependencies = {}) {
  const code = ts.transpileModule(fs.readFileSync('src/'+name+'.ts','utf8'), {
    compilerOptions:{module:ts.ModuleKind.CommonJS},
  }).outputText;
  const api = {};
  new Function('exports','require',code)(api, key => dependencies[key]);
  return api;
}

async function main() {
  const {createBookTransfers} = load('bookTransfers', {'./featureStore':load('featureStore')});
  const events = [];
  let closePending;
  const transfers = createBookTransfers({
    async install(book, edition, progress) { events.push('install '+book.id); progress(1); },
    remove(id) { events.push('remove '+id); },
  }, {
    async duringChange(id,work) {
      events.push('close '+id);
      if (closePending) await closePending;
      return work();
    },
    changed(id) { events.push('refresh '+id); },
  });
  let completeClose;
  closePending = new Promise(resolve => { completeClose = resolve; });
  const book = {id:'gita'};
  const canceled = transfers.install(book,{});
  assert.deepEqual(transfers.getSnapshot(),{id:'gita',progress:0});
  assert.equal(await transfers.install(book,{}), false);
  transfers.cancel();
  completeClose();
  assert.equal(await canceled,false);
  assert.deepEqual(events,['close gita']);
  assert.equal(transfers.getSnapshot(),null);
  assert.equal(await transfers.install(book,{}),true);
  await transfers.remove('gita');
  assert.deepEqual(events,['close gita','close gita','install gita','refresh gita','close gita','remove gita','refresh gita']);
  console.log('PASS: canceled book transfers leave the edition alone and successful changes refresh it after closing text.');
}

main().catch(error => { console.error(error); process.exitCode = 1; });
