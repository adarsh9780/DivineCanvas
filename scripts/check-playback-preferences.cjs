const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const ts = require('typescript');

const api = {};
new Function('exports', ts.transpileModule(readFileSync('src/playbackPreferences.ts', 'utf8'), {
  compilerOptions: {module:ts.ModuleKind.CommonJS},
}).outputText)(api);

assert.deepEqual(api.readPlaybackPreferences({}), {
  autoScrollEnabled:false, autoScrollSeconds:15, backgroundReadingAudio:false,
  musicDefaultEnabled:true, musicEverywhere:false, musicVolume:0.2,
});
assert.deepEqual(api.readPlaybackPreferences({
  'auto-scroll-enabled':'true', 'auto-scroll-seconds':'45', 'background-reading-audio':'true',
  'music-enabled':'false', 'music-everywhere':'true', 'music-volume':'0',
}), {
  autoScrollEnabled:true, autoScrollSeconds:30, backgroundReadingAudio:true,
  musicDefaultEnabled:false, musicEverywhere:true, musicVolume:0,
});
assert.equal(api.readPlaybackPreferences({'music-volume':'5'}).musicVolume, 0.2);
assert.equal(api.readPlaybackPreferences({'auto-scroll-seconds':'2'}).autoScrollSeconds, 15);
console.log('PASS: saved playback settings retain defaults, legacy timer limits, and muted volume.');
