const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { existsSync } = require('node:fs');
const path = require('node:path');

process.env.NODE_ENV = 'production';
process.env.VERCEL = '1';
process.env.VERCEL_ENV = 'production';
process.env.VERCEL_PROJECT_PRODUCTION_URL = 'psc-demo.example';
process.env.JWT_SECRET = 'local-vercel-smoke-test-secret-not-real';
process.env.CRON_SECRET = 'local-cron-smoke-test-secret-not-real';
process.env.DB_SSL = 'true';
process.env.DB_SSL_REJECT_UNAUTHORIZED = 'true';
process.env.DB_SSL_CA = 'certificate-line-one\\ncertificate-line-two';
process.env.ZALOPAY_MODE = 'sandbox';
process.env.ZALOPAY_DOMAIN = 'https://sb-openapi.zalopay.vn';
process.env.ZALOPAY_APPID = '12345';
process.env.ZALOPAY_KEY1 = 'vercel-smoke-fixture-key1';
process.env.ZALOPAY_KEY2 = 'vercel-smoke-fixture-key2';
process.env.ZALOPAY_CALLBACK_URL = 'https://psc-demo.example/api/payments/zalopay/callback';
delete process.env.ZALOPAY_APP_ID;
delete process.env.URL_REACT;
delete process.env.CORS_ORIGINS;
delete process.env.DB_POOL_MAX;

const app = require('../../api/index');
const compiled = existsSync(path.join(__dirname, '../dist/vercelApp.js'));
const runtime = compiled ? '../dist' : '../src';
const db = require(runtime + '/models');
const authenticate = db.sequelize.authenticate;
let server;
let base;

before(async () => {
    db.sequelize.authenticate = async () => {};
    server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
    base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
    db.sequelize.authenticate = authenticate;
    await new Promise(resolve => server.close(resolve));
    await db.sequelize.close();
});

test('Vercel entry serves API health and payment methods from the production origin', async () => {
    const health = await fetch(base + '/api/health', { headers: { Origin: 'https://psc-demo.example' } });
    assert.equal(health.status, 200);
    assert.equal(health.headers.get('access-control-allow-origin'), 'https://psc-demo.example');
    assert.equal((await health.json()).database, 'connected');
    const response = await fetch(base + '/api/payment-methods');
    assert.equal(response.status, 200);
    const { data } = await response.json();
    assert.equal(typeof data.vnpay, 'boolean');
    assert.equal(data.zalopay, true);
});

test('compiled entry starts without loading Babel', { skip: !compiled }, () => {
    assert.equal(require.cache[require.resolve('../../api/index')].exports, require('../dist/vercelApp'));
    assert.equal(require.cache[require.resolve('@babel/register')], undefined);
});

test('Vercel config preserves CA newlines and verifies the MySQL hostname', () => {
    const { production } = require(runtime + '/config/config');
    assert.equal(production.dialectOptions.ssl.ca, 'certificate-line-one\ncertificate-line-two');
    assert.equal(production.dialectOptions.ssl.rejectUnauthorized, true);
    assert.equal(production.dialectOptions.ssl.verifyIdentity, true);
    assert.equal(production.pool.max, 2);
});

test('Vercel entry denies scheduled reconciliation without the bearer secret', async () => {
    for (const authorization of ['', 'Bearer wrong']) {
        const response = await fetch(base + '/api/cron/reconcile', { headers: { Authorization: authorization } });
        assert.equal(response.status, 401);
    }
});

test('Vercel entry invokes both batches for a valid cron secret', async () => {
    const gateway = require(runtime + '/services/paymentGatewayService').gateway();
    const shipping = require(runtime + '/services/shippingProviderService');
    const originalPayment = gateway.runReconciliationBatch;
    const originalShipping = shipping.createShippingProviderService;
    let paymentCalls = 0;
    let shippingCalls = 0;
    try {
        gateway.runReconciliationBatch = async () => { paymentCalls++; return { sessions: 0, refunds: 0 }; };
        shipping.createShippingProviderService = () => ({ runSyncBatch: async () => { shippingCalls++; } });
        const response = await fetch(base + '/api/cron/reconcile', { headers: { Authorization: `Bearer ${process.env.CRON_SECRET}` } });
        assert.equal(response.status, 200);
        assert.equal(paymentCalls, 1);
        assert.equal(shippingCalls, 1);
    } finally {
        gateway.runReconciliationBatch = originalPayment;
        shipping.createShippingProviderService = originalShipping;
    }
});
