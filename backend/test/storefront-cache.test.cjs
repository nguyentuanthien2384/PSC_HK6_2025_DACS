const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const { sendPublicCollection } = require('../src/utils/publicCollection');

function load(relative, replacements) {
    const filename = path.resolve(__dirname, '../src', relative);
    const loaded = new Module(filename, module);
    loaded.filename = filename; loaded.paths = Module._nodeModulePaths(path.dirname(filename));
    const original = loaded.require.bind(loaded);
    loaded.require = name => name in replacements ? replacements[name] : original(name);
    loaded._compile(fs.readFileSync(filename, 'utf8'), filename);
    return loaded.exports;
}
function response() {
    return { headers: {}, statusCode: 200, vary(value) { this.headers.vary = value; }, set(key, value) { if (typeof key === 'object') Object.assign(this.headers, key); else this.headers[key] = value; return this; },
        status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; }, send(body) { this.body = body; return this; }, end() { return this; } };
}

test('anonymous storefront reads may be kept by the CDN and refreshed in the background', () => {
    const res = response();
    sendPublicCollection({ get: () => undefined }, res, { errCode: 0, data: [] });
    assert.match(res.headers['Cache-Control'], /public/);
    assert.match(res.headers['Cache-Control'], /s-maxage=60/);
    assert.match(res.headers['Cache-Control'], /stale-while-revalidate=300/);
    assert.equal(res.headers.vary, 'Authorization');
});

test('token-carrying reads and application errors are never shared', () => {
    const staff = response();
    sendPublicCollection({ get: name => name === 'Authorization' ? 'Bearer x' : undefined }, staff, { errCode: 0 });
    assert.equal(staff.headers['Cache-Control'], 'private, no-store');
    const failed = response();
    sendPublicCollection({ get: () => undefined }, failed, { errCode: 2, errMessage: 'Sản phẩm không tồn tại' });
    assert.equal(failed.headers['Cache-Control'], 'private, no-store');
});

test('versioned product images are cacheable by the Vercel CDN for a year, errors are not', async () => {
    const { createMediaHandler } = load('controllers/productMediaController.js', { '../services/productMediaService': { createProductMediaService: () => ({}) } });
    const ok = createMediaHandler({ get: async () => ({ contentType: 'image/webp', etag: '"v1"', body: Buffer.from('x') }) });
    const res = response();
    await ok({ params: { id: '1', version: 'v', variant: 'card', type: 'product-images' }, fresh: false }, res, assert.fail);
    assert.match(res.headers['Cache-Control'], /s-maxage=31536000/);
    assert.match(res.headers['Cache-Control'], /immutable/);
    assert.match(res.headers['CDN-Cache-Control'], /max-age=31536000/);
    assert.match(res.headers['Vercel-CDN-Cache-Control'], /max-age=31536000/);
    const failing = createMediaHandler({ get: async () => { throw Object.assign(new Error('busy'), { status: 503 }); } });
    const busy = response(); let forwarded;
    await failing({ params: {} }, busy, error => { forwarded = error; });
    assert.equal(busy.headers['Cache-Control'], 'no-store'); assert.equal(forwarded.status, 503);
});

test('media is served before gzip so already-compressed images skip the compression middleware', () => {
    const source = fs.readFileSync(path.resolve(__dirname, '../src/app.js'), 'utf8');
    assert.ok(source.indexOf("app.get('/api/media/") < source.indexOf('app.use(compression())'));
});

test('catalog index migration targets existing tables and columns and is safe to run twice', async () => {
    const migrations = path.resolve(__dirname, '../src/migrations');
    const created = new Map();
    for (const file of fs.readdirSync(migrations)) {
        const source = fs.readFileSync(path.join(migrations, file), 'utf8');
        for (const match of source.matchAll(/createTable\('([A-Za-z]+)',\s*\{([\s\S]*?)\n\s{4}\}\s*(?:,|\))/g)) {
            created.set(match[1], new Set([...match[2].matchAll(/^\s+([a-zA-Z]+): \{/gm)].map(item => item[1])));
        }
    }
    const migration = require('../src/migrations/zzzzzzzzzzzzz-20261217-catalog-performance-indexes.js');
    const indexes = new Map(), added = [];
    const queryInterface = {
        showIndex: async table => indexes.get(table) || [],
        addIndex: async (table, fields, { name }) => {
            assert.ok(created.has(table), `missing table ${table}`);
            for (const field of fields) assert.ok(created.get(table).has(field), `missing column ${table}.${field}`);
            indexes.set(table, [...(indexes.get(table) || []), { name }]); added.push(name);
        },
        removeIndex: async (table, name) => indexes.set(table, indexes.get(table).filter(index => index.name !== name)),
    };
    await migration.up(queryInterface);
    const count = added.length;
    assert.ok(count >= 15);
    await migration.up(queryInterface);
    assert.equal(added.length, count);
    await migration.down(queryInterface);
    assert.ok([...indexes.values()].every(list => list.length === 0));
});
