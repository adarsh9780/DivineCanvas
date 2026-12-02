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
  const {createReadingProgressCoordinator} = load('readingProgressCoordinator', {'./featureStore':load('featureStore')});
  const coordinator = createReadingProgressCoordinator();
  const at = passageId => ({bookId:'gita',chapter:1,passageId});
  const events = [];
  const signal = new AbortController();
  let checking;
  let finishCheck;
  const started = new Promise(resolve => { checking = resolve; });
  const lookup = new Promise(resolve => { finishCheck = resolve; });
  const remote = coordinator.mergeRemote(at('remote'),signal.signal,async () => {
    checking();
    return lookup;
  },async () => events.push('remote'));
  await started;
  const first = coordinator.saveLocal(at('first'),async () => events.push('first'));
  const second = coordinator.saveLocal(at('second'),async () => events.push('second'));
  assert.equal(coordinator.getSnapshot().allLast.gita,'second');
  finishCheck(true);
  await Promise.all([remote,first,second]);
  assert.deepEqual(events,['first','second']);
  signal.abort();
  await coordinator.mergeRemote(at('canceled'),signal.signal,async () => true,async () => events.push('canceled'));
  assert.equal(coordinator.getSnapshot().allLast.gita,'second');
  assert.deepEqual(events,['first','second']);
  console.log('PASS: reading progress avoids stale remote writes.');
}
main().catch(error => { console.error(error); process.exitCode=1; });
