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

async function check() {
  const {createDictionaryLookup} = load('dictionaryLookup', {'./featureStore':load('featureStore')});
  let installed = false;
  let installs = 0;
  let removals = 0;
  let finishLookup;
  let markLookupStarted;
  const lookupStarted = new Promise(resolve => {markLookupStarted=resolve;});
  const english = {
    available:() => installed,
    async install(progress) {installs++; progress(0.5); installed=true;},
    async remove() {removals++; installed=false;},
    async lookup(word) {
      if (word === 'late') return new Promise(resolve => {finishLookup=resolve; markLookupStarted();});
      return [{partOfSpeech:'noun', definitions:[word]}];
    },
  };
  const dictionary = createDictionaryLookup({forPair:language => language === 'en' ? english : undefined}, true);
  const progress = [];
  dictionary.subscribe(() => {progress.push(dictionary.getSnapshot().progress);});
  await dictionary.show('verse','sa');
  assert.equal(dictionary.getSnapshot().lookup.status, 'unsupported');
  await dictionary.show('verse','en');
  assert.equal(dictionary.getSnapshot().lookup.status, 'prompt');
  await Promise.all([dictionary.installEnglish(),dictionary.show('verse','en',true)]);
  assert.equal(installs, 1);
  assert.ok(progress.includes(0.5));
  assert.equal(dictionary.getSnapshot().installed, true);
  assert.equal(dictionary.getSnapshot().lookup.status, 'results');
  const pending = dictionary.show('late','en');
  await lookupStarted;
  dictionary.clear();
  finishLookup([{partOfSpeech:'noun', definitions:['stale']}]);
  await pending;
  assert.equal(dictionary.getSnapshot().lookup, null);
  await dictionary.removeEnglish();
  assert.equal(removals, 1);
  assert.equal(dictionary.getSnapshot().installed, false);
  console.log('PASS: dictionary routes share download progress and discard results after dismissal.');
}

check().catch(error => {console.error(error); process.exitCode = 1;});
