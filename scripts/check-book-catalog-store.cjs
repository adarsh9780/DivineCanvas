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
  const gita = {id:'gita',version:1};
  const mahabharata = {id:'mahabharata',version:1};
  const hindiMahabharata = {...mahabharata, version:2, notes:'Adds Hindi translations.'};
  const ramayana = {id:'ramayana',version:2,chapters:[1]};
  const {createBookCatalogStore} = load('bookCatalogStore', {
    './book':{books:[gita, mahabharata], catalogBook:edition => edition},
    './featureStore':load('featureStore'),
  });
  let installed = [gita];
  let completeCheck;
  let failCheck;
  let requestCount = 0;
  const store = createBookCatalogStore({
    installedEditions:() => installed,
    defaultEdition:id => [gita, mahabharata].find(edition => edition.id === id),
    isBundledEdition:() => false,
    checkForEditions:() => {
      requestCount++;
      return new Promise((resolve,reject) => {completeCheck=resolve; failCheck=reject;});
    },
  }, true, () => 0);
  const notifications = [];
  const unsubscribe = store.subscribe(() => notifications.push(store.getSnapshot()));
  const originalLibrary = store.getSnapshot().library;
  const first = store.checkBookCatalog(true);
  assert.equal(store.getSnapshot().checkingBooks, true);
  assert.equal(store.getSnapshot().library, originalLibrary);
  await store.checkBookCatalog(true);
  assert.equal(requestCount, 1);
  completeCheck([ramayana, hindiMahabharata]);
  const updates = await first;
  assert.equal(updates, store.getSnapshot().library.updates);
  assert.deepEqual(updates.map(({edition}) => edition), [hindiMahabharata, ramayana]);
  assert.equal(updates.find(({book}) => book.id === 'mahabharata').edition.notes, 'Adds Hindi translations.');
  assert.deepEqual(store.getSnapshot().library.books.map(book => book.id), ['gita','mahabharata','ramayana']);
  assert.equal(store.availableEdition('ramayana'), ramayana);
  await store.checkBookCatalog();
  assert.equal(requestCount, 1);

  const second = store.checkBookCatalog(true);
  installed = [gita, ramayana, hindiMahabharata];
  store.refreshInstalled();
  const refreshedLibrary = store.getSnapshot().library;
  failCheck(new Error('offline'));
  assert.equal(await second,'failed');
  assert.equal(store.getSnapshot().library, refreshedLibrary);
  assert.equal(store.getSnapshot().library.installedBooks.ramayana, ramayana);
  assert.deepEqual(refreshedLibrary.updates, []);
  assert.equal(notifications.length, 5);
  unsubscribe();
  console.log('PASS: book updates are subscribable, deduplicated, and failed checks preserve concurrent installs.');
}

check().catch(error => {console.error(error); process.exitCode = 1;});
