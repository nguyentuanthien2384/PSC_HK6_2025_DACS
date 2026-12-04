const { spawnSync } = require('node:child_process');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const npm = process.env.npm_execpath;
if (!npm) throw new Error('Run npm run build:vercel');
// CRA treats existing lint warnings as build failures when Vercel sets CI=true.
const result = spawnSync(process.execPath, [npm, '--prefix', 'frontend', 'run', 'build'], {
    cwd: root, stdio: 'inherit', env: { ...process.env, CI: 'false', REACT_APP_SAME_ORIGIN: 'true' }
});
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
