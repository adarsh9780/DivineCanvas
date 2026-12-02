const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');

const code = ts.transpileModule(fs.readFileSync('src/narrationCallbacks.ts','utf8'), {
  compilerOptions:{module:ts.ModuleKind.CommonJS},
}).outputText;
const api = {};
new Function('exports',code)(api);
const changes = [];
let current = 'first';
const callbacks = {
  progress: position => changes.push(position),
  finish: () => changes.push('finish'),
  failed: error => changes.push(error),
};
const queue = id => api.guardNarrationCallbacks(() => current === id,callbacks);
const first = queue('first');
first.onPosition(1);
current = 'second';
const second = queue('second');
first.onPosition(2);
first.onFinish();
first.onError('obsolete');
second.onPosition(3);
second.onFinish();
assert.deepEqual(changes,[1,3,'finish']);
console.log('PASS: only the active narration queue can advance, finish, or report errors.');
