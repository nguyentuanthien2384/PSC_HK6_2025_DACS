const { test } = require('node:test');
const assert = require('node:assert/strict');
const { vnpayConfig, paymentReturnUrl, formatDate, vnpayReference, sessionIdFromVnpayReference, createVnpayLink } = require('../src/utils/paymentConfig');
const { verifyVnpay } = require('../src/utils/commerce');
const { createZalopayGateway } = require('../src/services/zalopayGateway');
const id = 'b4736252-181b-446a-a739-792a46fcaf55';
const travel = { VNPAY_TMN_CODE: 'FIXTURE1', VNPAY_SECRET_KEY: 'fixture-secret', VNPAY_URL: 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html' };

test('VNPay rejects placeholder, accepts Travel merchant pair, and never mixes accounts', () => {
    assert.equal(vnpayConfig({ VNP_TMNCODE: 'FIXTURE1', VNP_HASHSECRET: 'SECRETKEY' }).configured, false);
    assert.equal(vnpayConfig({ VNP_TMNCODE: 'OTHER', VNP_HASHSECRET: 'SECRETKEY', VNPAY_SECRET_KEY: 'fixture-secret' }).configured, false);
    const config = vnpayConfig({ VNP_TMNCODE: 'OLD', VNP_HASHSECRET: 'SECRETKEY', ...travel });
    assert.equal(config.configured, true);
    assert.equal(config.merchant, 'FIXTURE1');
    assert.equal(config.apiUrl, 'https://sandbox.vnpayment.vn/merchant_webapi/api/transaction');
    assert.equal(vnpayConfig({ ...travel, VNPAY_URL: 'https://malicious.example/pay' }).configured, false);
});

test('return URL uses the permitted actual browser origin, repairing old loopback ports', () => {
    const env = { URL_REACT: 'http://127.0.0.1:3001', CORS_ORIGINS: 'http://localhost:3001,http://127.0.0.1:3001' };
    assert.equal(paymentReturnUrl(env, 'http://localhost:3001', '/payment/vnpay_return', 'http://localhost:3000/payment/vnpay_return').href, 'http://localhost:3001/payment/vnpay_return');
    assert.equal(paymentReturnUrl(env, 'http://localhost:3001', '/payment/zalopay_return').href, 'http://localhost:3001/payment/zalopay_return');
    assert.throws(() => paymentReturnUrl(env, 'https://evil.example', '/payment/vnpay_return'));
    assert.throws(() => paymentReturnUrl(env, 'http://localhost:3001', '/payment/vnpay_return', 'https://evil.example/payment/vnpay_return'));
    assert.throws(() => paymentReturnUrl(env, 'http://localhost:3001', '/payment/vnpay_return', 'custom://localhost/payment/vnpay_return'));
    const customCors = { ...env, CORS_ORIGINS: 'http://localhost:3001' };
    assert.throws(() => paymentReturnUrl(customCors, env.URL_REACT, '/payment/vnpay_return'));
    assert.equal(paymentReturnUrl(customCors, undefined, '/payment/vnpay_return').origin, 'http://localhost:3001');
});

test('new VNPay link signs the server amount, compact reference, Vietnam dates and correct return URL', () => {
    const config = vnpayConfig(travel);
    const createdAt = new Date('2026-12-03T17:00:00Z');
    const expiresAt = new Date(createdAt.getTime() + 1800000);
    const session = { id, gatewayApiVersion: 'v2', providerAmount: '22000000', createdAt, expiresAt };
    const url = new URL(createVnpayLink(session, { config, returnUrl: new URL('http://localhost:3001/payment/vnpay_return'), ip: '::ffff:127.0.0.1', bankCode: 'ncb' }));
    const params = Object.fromEntries(url.searchParams);
    assert.equal(params.vnp_TxnRef, id.replaceAll('-', ''));
    assert.equal(params.vnp_Amount, '22000000');
    assert.equal(params.vnp_CreateDate, '20261204000000');
    assert.equal(params.vnp_ExpireDate, formatDate(expiresAt));
    assert.equal(params.vnp_ReturnUrl, 'http://localhost:3001/payment/vnpay_return');
    assert.equal(params.vnp_BankCode, 'NCB');
    assert.equal(params.vnp_IpAddr, '127.0.0.1');
    assert.ok(verifyVnpay(params, config.secret));
    assert.equal(verifyVnpay({ ...params, vnp_Amount: '100' }, config.secret), false);
    assert.equal(sessionIdFromVnpayReference(params.vnp_TxnRef), id);
    assert.equal(vnpayReference({ id, gatewayApiVersion: 'v1' }), id);
});

test('ZaloPay accepts Travel variable names but rejects inconsistent domains and sample secrets', () => {
    const env = { ZALOPAY_APPID: '12345', ZALOPAY_KEY1: 'fixture-key1', ZALOPAY_KEY2: 'fixture-key2', ZALOPAY_DOMAIN: 'https://sb-openapi.zalopay.vn/' };
    assert.equal(createZalopayGateway({ env }).isConfigured(), true);
    assert.equal(createZalopayGateway({ env: { ...env, ZALOPAY_MODE: 'live' } }).isConfigured(), false);
    assert.equal(createZalopayGateway({ env: { ...env, ZALOPAY_KEY2: 'SECRETKEY' } }).isConfigured(), false);
});
