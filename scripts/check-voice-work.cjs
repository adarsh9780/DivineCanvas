const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const ts = require('typescript');

const api = {};
new Function('exports', ts.transpileModule(readFileSync('src/speech/voiceWork.ts', 'utf8'), {
  compilerOptions: {module:ts.ModuleKind.CommonJS},
}).outputText)(api);

async function check() {
  const events = [];
  const work = api.createVoiceWork({
    async engine(model) {events.push('open:' + model); return {model};},
    async dispose() {events.push('dispose');},
  });
  const preview = work.beginPreview('paradee');
  assert.equal(work.isPreviewing('paradee'), true);
  assert.equal(work.isPreviewing('kokoro'), false);
  preview();
  assert.equal(work.isPreviewing('paradee'), false);

  let finish;
  let markStarted;
  const started = new Promise(resolve => {markStarted = resolve;});
  const synthesis = work.run('paradee', engine => new Promise(resolve => {
    events.push('synthesize:' + engine.model);
    finish = resolve;
    markStarted();
  }));
  await started;
  const install = work.maintain(signal => work.run('kokoro', async () => {
    events.push('install');
  }, signal));
  assert.equal(work.isBusy(), true);
  assert.equal(work.beginPreview('kokoro'), undefined);
  assert.equal(await work.maintain(async () => assert.fail('concurrent maintenance')), undefined);
  work.cancelMaintenance();
  finish();
  await synthesis;
  await assert.rejects(install, /cancelled/);
  assert.equal(work.isBusy(), false);
  await work.maintain(signal => work.run('kokoro', async () => {
    events.push('retry');
  }, signal));
  await work.dispose();
  assert.deepEqual(events, ['open:paradee', 'synthesize:paradee', 'open:kokoro', 'retry', 'dispose']);
  console.log('PASS: voice work protects active previews, serializes maintenance, and allows retry after cancellation.');
}

check().catch(error => {console.error(error); process.exitCode = 1;});
