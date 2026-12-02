const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');

function load(name, dependencies = {}) {
  const text = ts.transpileModule(fs.readFileSync('src/'+name+'.ts','utf8'), {
    compilerOptions:{module:ts.ModuleKind.CommonJS},
  }).outputText;
  const api = {};
  new Function('exports','require',text)(api, id => dependencies[id]);
  return api;
}

function book(id, languages) {
  const items = [1,2,3].map(verse => ({id:id+':'+verse}));
  return {id,languages,passages:{at:index => items[index],indexOfId:passageId => items.findIndex(item => item.id===passageId)}};
}

const {createReadingSession} = load('readingSession', {'./featureStore':load('featureStore')});
const gita = book('gita',['hi','en','sa']);
const epic = book('epic',['en','sa']);
const session = createReadingSession('gita');
assert.equal(session.openBook(gita,'gita:2').passageId,'gita:2');
session.previewPosition(2);
assert.equal(session.getSnapshot().previewPosition,2);
assert.equal(session.getPosition(),1);
session.jumpToPassage(gita,'gita:3');
assert.equal(session.getSnapshot().previewPosition,null);
assert.equal(session.getSnapshot().passageId,'gita:3');
assert.equal(session.openBook(epic,'unknown').language,'en');
assert.equal(session.getSnapshot().passageId,'epic:1');
session.jumpToPassage(gita,'gita:1');
assert.equal(session.getSnapshot().passageId,'epic:1');
session.setLanguage('sa');
assert.equal(session.openBook(gita,'gita:3').language,'sa');
assert.equal(session.getPosition(),2);
console.log('PASS: reading sessions resume stable passage IDs, separate scrub previews, and reject jumps from another book.');
