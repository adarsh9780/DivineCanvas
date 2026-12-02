const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root=path.resolve(__dirname,'..');
const ts=require(root+'/node_modules/typescript');
const source=fs.readFileSync(root+'/src/uiTranslations.ts','utf8');
const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,esModuleInterop:true}}).outputText;
const api={}; new Function('exports','require',compiled)(api,p => p==='./data/ui-hi.json' ? require(root+'/src/data/ui-hi.json') : require(p));
for (const [en,hi] of [['Books','पुस्तकें'],['Settings','सेटिंग्स'],['Credits','आभार और स्रोत'],['Prashnavali','प्रश्नावली'],['Read aloud','सस्वर पठन']]) {assert.equal(api.translate('en',en),en);assert.equal(api.translate('hi',en),hi);}
assert.equal(api.translate('hi','Unlisted source title'),'Unlisted source title');
const provider=fs.readFileSync(root+'/src/AppLanguage.tsx','utf8');
assert.match(provider,/'app-language'/); assert.doesNotMatch(provider,/runAsync\([^\n]*['"]language['"]/);
console.log('PASS: English and Hindi interface translations, unknown-text fallback, and a separate persisted preference.');

const catalog=require(root+'/src/data/ui-hi.json');
for (const file of ['ReaderApp.tsx','ReaderPassagePage.tsx','ProfileScreen.tsx','BooksScreen.tsx','VoiceModels.tsx','AccountSettings.tsx','useBookEditionActions.ts']) {
  const source=ts.createSourceFile(file,fs.readFileSync(path.join(root,'src',file),'utf8'),ts.ScriptTarget.Latest,true);
  function check(node) {
    if (ts.isCallExpression(node)) {
      const name=node.expression.getText(source);
      const [,label,context]=node.arguments;
      const key=name==='t' && node.arguments[0] && ts.isStringLiteral(node.arguments[0]) ? node.arguments[0].text
        : name==='translateUiVariant' && label && context && ts.isStringLiteral(label) && ts.isStringLiteral(context)
          ? label.text+' ['+context.text+']' : null;
      if (key) assert.ok(Object.hasOwn(catalog,key),`${file}: missing translation for ${key}`);
    }
    ts.forEachChild(node,check);
  }
  check(source);
}
for(const [key,value] of Object.entries(catalog)) {
  const placeholders=text => [...text.matchAll(/\{\d+\}/g)].map(match=>match[0]).sort();
  assert.deepEqual(placeholders(value),placeholders(key),`Translation placeholders differ for ${key}`);
}
assert.equal(api.translateUiVariant(text=>api.translate('en',text),'Sign in','account action'),'Sign in');
assert.equal(api.translateUiVariant(text=>api.translate('hi',text),'Sign in','account action'),'साइन इन');
assert.equal(api.formatUiMessage('{1} · {0}',2,'Chapter'),'Chapter · 2');
