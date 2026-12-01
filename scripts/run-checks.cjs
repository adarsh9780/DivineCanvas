const { spawnSync } = require('node:child_process');
const { readdirSync } = require('node:fs');
const path = require('node:path');

const checks = readdirSync(__dirname)
  .filter(name => /^check-.*\.cjs$/.test(name) && name !== 'check-itihasa.cjs')
  .sort();

for (const name of checks) {
  const result = spawnSync(process.execPath, [path.join(__dirname, name)], { stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exitCode = 1;
}
