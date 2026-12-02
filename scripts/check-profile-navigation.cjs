const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const compiled = ts.transpileModule(fs.readFileSync('src/profileNavigation.ts','utf8'), {
  compilerOptions:{module:ts.ModuleKind.CommonJS},
}).outputText;
const api = {};
new Function('exports',compiled)(api);
for (const page of api.profilePages) assert.equal(api.getProfilePage(page),page);
assert.equal(api.getProfilePage(undefined),'language');
assert.equal(api.getProfilePage('unknown'),'language');
const images = api.profileStackAfterOpen(['language'],false,'chapter-images');
assert.deepEqual(images,['reading','chapter-images']);
const picker = api.profileStackAfterOpen(images,true,'chapter-select');
assert.deepEqual(api.profileStackAfterBack(picker),images);
assert.deepEqual(api.profileStackAfterBack(images),['reading']);
assert.deepEqual(api.profileStackAfterBack(['reading']),['reading']);
console.log('PASS: Profile detail routes resolve correctly and iPad chapter navigation returns to its parent.');
