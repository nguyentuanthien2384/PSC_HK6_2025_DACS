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

if (result.status === 0 && process.env.VERCEL === '1' && process.env.DB_HOST) {
    const buildDir = path.resolve(root, 'frontend', process.env.BUILD_PATH || 'build');
    require('./build-storefront-media.cjs').buildStorefrontMedia(buildDir).catch(error => {
        // The same URLs are served dynamically when the DB is unavailable at build time.
        console.warn('Skipping remaining static storefront images:', error.code || error.name);
    });
}
