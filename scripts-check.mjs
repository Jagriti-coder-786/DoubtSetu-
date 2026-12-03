import { readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

for (const file of [
  ...readdirSync('server')
    .filter((s) => s.endsWith('.js'))
    .map((s) => 'server/' + s),
  'src/api.js',
  'vite.config.js',
  ...readdirSync('tests')
    .filter((s) => s.endsWith('.js'))
    .map((s) => 'tests/' + s),
]) {
  const r = spawnSync(process.execPath, ['--check', file], { stdio: 'inherit' });
  if (r.status) process.exit(r.status);
}

console.log('JavaScript syntax checks passed. Run npm run build to validate JSX and dependencies.');
