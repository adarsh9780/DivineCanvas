const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');

const compiled = ts.transpileModule(fs.readFileSync('src/featureStore.ts','utf8'), {
  compilerOptions:{module:ts.ModuleKind.CommonJS},
}).outputText;
const api = {};
new Function('exports', compiled)(api);
const store = api.createFeatureStore({theme:'paper', hideTabs:false});
const selectTheme = () => store.getSnapshot().theme;
const initial = store.getSnapshot();
let notifications = 0;
const unsubscribe = store.subscribe(() => notifications++);
store.update(initial);
assert.equal(notifications,0);
store.update({...initial,hideTabs:true});
assert.equal(selectTheme(),initial.theme);
assert.equal(notifications,1);
unsubscribe();
store.update({...initial,theme:'night'});
assert.equal(selectTheme(),'night');
assert.equal(notifications,1);
console.log('PASS: store snapshots stay stable between updates and unrelated fields preserve selected values.');
