const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const config = require('../vercel.json');
const manifest = require('../package.json');
const lock = require('../package-lock.json');
const backend = require('../backend/package.json');

test('one Vercel project routes APIs ahead of the React SPA', () => {
    assert.equal(config.framework, null);
    assert.equal(config.outputDirectory, 'frontend/build');
    assert.equal(config.buildCommand, 'npm run build:vercel');
    assert.deepEqual(config.regions, ['fra1']);
    assert.equal(manifest.scripts['vercel-build'], 'node scripts/compile-vercel-backend.cjs');
    assert.ok(fs.existsSync(path.join(root, 'api/index.js')));
    const resolve = pathname => config.rewrites.find(rule => new RegExp(`^${rule.source}$`).test(pathname))?.destination;
    for (const pathname of ['/api', '/api/health', '/api/payment-methods', '/api/payments/vnpay/ipn', '/api/payments/zalopay/callback', '/api/cron/reconcile', '/api/media/product-images/1/version/card']) {
        assert.equal(resolve(pathname), '/api/index');
    }
    for (const pathname of ['/', '/payment/vnpay_return', '/payment/zalopay_return', '/login']) {
        assert.equal(resolve(pathname), '/index.html');
    }
    assert.equal(config.crons[0].path, '/api/cron/reconcile');
    assert.equal(config.functions['api/index.js'].includeFiles, '{backend/dist,frontend/public/catalog,frontend/public/resources}/**/*');
});

test('root dependency manifest and lock match backend runtime dependencies', () => {
    assert.deepEqual(manifest.dependencies, backend.dependencies);
    assert.deepEqual(manifest.devDependencies, backend.devDependencies);
    assert.deepEqual(lock.packages[''].dependencies, manifest.dependencies);
    assert.deepEqual(lock.packages[''].devDependencies, manifest.devDependencies);
    assert.equal(lock.packages[''].name, manifest.name);
});

test('combined build enables same-origin API without changing the local development script', () => {
    assert.equal(manifest.scripts.start, 'node scripts/dev.cjs');
    const script = fs.readFileSync(path.join(root, 'scripts/build-vercel.cjs'), 'utf8');
    assert.match(script, /REACT_APP_SAME_ORIGIN: 'true'/);
    assert.match(script, /CI: 'false'/);
});
