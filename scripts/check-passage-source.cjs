const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const manifests = require('../src/data/itihasa-manifest.json');
const api = {};
new Function('exports', ts.transpileModule(fs.readFileSync('src/passageSource.ts', 'utf8'), {
  compilerOptions: {module:ts.ModuleKind.CommonJS},
}).outputText)(api);

for (const key of ['ramayana', 'mahabharata']) {
  const chapters = manifests[key].chapters;
  const source = api.chapterPassageSource(chapters);
  assert.equal(source.length, chapters.reduce((sum, chapter) => sum + chapter.count, 0));
  for (const chapter of chapters) {
    assert.deepEqual(source.chapterRange(chapter.number), {first:chapter.start, count:chapter.count});
    for (const offset of new Set([0, Math.floor(chapter.count / 2), chapter.count - 1])) {
      const id = `${chapter.idPrefix}:${offset + 1}`;
      const position = chapter.start + offset;
      assert.equal(source.at(position).id, id);
      assert.equal(source.indexOfId(id), position);
      assert.equal(source.at(position).chapter, chapter.number);
    }
    assert.equal(source.indexOfId(`${chapter.idPrefix}:${chapter.count + 1}`), -1);
  }
  assert.equal(source.at(-1), undefined);
  assert.equal(source.at(source.length), undefined);
  assert.equal(source.indexOfId(undefined), -1);
  assert.equal(source.indexOfId(`${chapters[0].idPrefix}:01`), -1);
}
console.log('PASS: both epics locate stable passage IDs and chapter boundaries without passage arrays.');
