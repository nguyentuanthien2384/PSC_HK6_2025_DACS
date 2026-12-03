const { test } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { createZalopayGateway, orderReference, refundReference } = require('../src/services/zalopayGateway');

const now = new Date('2026-11-27T17:00:00.500Z');
const sessionId = '01234567-89ab-4def-a123-9876543210ff';
const refundId = '76543210-bcde-4f12-aedc-1234567890aa';
const appTransId = '261128_0123456789ab4defa1239876543210ff';
const env = { ZALOPAY_APP_ID: '123456', ZALOPAY_KEY1: 'fixture-request-key', ZALOPAY_KEY2: 'fixture-callback-key' };
const session = { id: sessionId, userId: 19, currency: 'VND', providerPaymentId: appTransId, providerAmount: '138000', expiresAt: new Date(now.getTime() + 1800000) };
const returnUrl = 'http://localhost:3000/payment/zalopay_return?checkoutToken=fixture';
const sign = (value, key = env.ZALOPAY_KEY1) => crypto.createHmac('sha256', key).update(value).digest('hex');

function fixture(replies = [], settings = env) {
    const calls = [];
    const gateway = createZalopayGateway({ env: settings, now: () => now, fetch: async (url, options) => {
        const result = replies[calls.length];
        calls.push({ url, options, payload: options.headers['Content-Type'] === 'application/x-www-form-urlencoded' ? Object.fromEntries(new URLSearchParams(options.body)) : JSON.parse(options.body) });
        if (result instanceof Error) throw result;
        return new Response(typeof result === 'string' ? result : JSON.stringify(result));
    } });
    return { gateway, calls };
}

test('creates signed sandbox order with integer VND, Vietnam-date reference, and reserved expiry', async () => {
    assert.equal(orderReference(sessionId, new Date(now.getTime() - 1000)), '261127_0123456789ab4defa1239876543210ff');
    assert.equal(orderReference(sessionId, now), appTransId);
    const approval = 'https://qcgateway.zalopay.vn/openinapp?order=fixture';
    const callback = 'https://merchant.example/api/payments/zalopay/callback';
    const { gateway, calls } = fixture([{ return_code: 1, order_url: approval }], { ...env, ZALOPAY_CALLBACK_URL: callback });
    assert.deepEqual(await gateway.createOrder(session, { returnUrl }), { approvalUrl: approval });
    const [{ url, options, payload }] = calls;
    assert.equal(url, 'https://sb-openapi.zalopay.vn/v2/create');
    assert.equal(options.redirect, 'error');
    assert.equal(payload.amount, '138000');
    assert.equal(options.headers['Content-Type'], 'application/x-www-form-urlencoded');
    assert.equal(payload.expire_duration_seconds, '1800');
    assert.equal(payload.callback_url, callback);
    assert.deepEqual(JSON.parse(payload.embed_data), { redirecturl: returnUrl, preferred_payment_method: [] });
    assert.equal(payload.mac, sign(`123456|${appTransId}|dacs_19|138000|${now.getTime()}|${payload.embed_data}|[]`));
});

test('only local validation and definite creation rejects release the reservation', async () => {
    const { gateway, calls } = fixture([
        { return_code: 2, sub_return_code: -402 },
        { return_code: 2, sub_return_code: -68 },
        { return_code: 1, order_url: 'https://zalopay.vn.example.org/payment' },
        new Error('unobservable transport error'),
    ]);
    await assert.rejects(gateway.createOrder({ ...session, providerAmount: '999.99' }, { returnUrl }), error => error.createRejected === true);
    await assert.rejects(gateway.createOrder({ ...session, expiresAt: new Date(now.getTime() + 299999) }, { returnUrl }), error => error.createRejected === true);
    assert.equal(calls.length, 0);
    await assert.rejects(gateway.createOrder(session, { returnUrl }), error => error.createRejected === true);
    await assert.rejects(gateway.createOrder(session, { returnUrl }), error => !error.createRejected && error.extra.subResponseCode === -68);
    await assert.rejects(gateway.createOrder(session, { returnUrl }), error => !error.createRejected);
    await assert.rejects(gateway.createOrder(session, { returnUrl }), error => !error.createRejected && error.extra.gatewayError === 'ZALOPAY_UNCERTAIN');
});

test('requires both merchant keys and a supported environment before issuing provider requests', async () => {
    for (const settings of [{ ...env, ZALOPAY_KEY2: '' }, { ...env, ZALOPAY_MODE: '__proto__' }, { ...env, ZALOPAY_CALLBACK_URL: 'http://localhost/webhook' }]) {
        const { gateway, calls } = fixture([], settings);
        assert.equal(gateway.isConfigured(), false);
        await assert.rejects(gateway.queryOrder(session), /chưa được cấu hình/);
        assert.equal(calls.length, 0);
    }
});

test('authenticates raw callbacks and preserves the complete provider transaction ID', () => {
    const { gateway } = fixture();
    const data = `{ "app_id": 123456, "app_trans_id": "${appTransId}", "amount": 138000, "zp_trans_id": 9007199254740999 }`;
    const signed = value => ({ type: 1, data: value, mac: sign(value, env.ZALOPAY_KEY2) });
    const callback = signed(data);
    assert.deepEqual(gateway.verifyCallback(callback), { paid: true, pending: false, transactionId: appTransId, saleId: '9007199254740999',
        amount: '138000', currency: 'VND', responseCode: '1', source: 'zalopay-callback', verifiedAt: now.toISOString() });
    assert.equal(gateway.verifyCallback({ ...callback, type: 2 }), null);
    assert.equal(gateway.verifyCallback({ ...callback, data: data.trim().replace('138000', '200000') }), null);
    assert.equal(gateway.verifyCallback(signed(data.replace('123456', '654321'))), null);
    assert.equal(gateway.verifyCallback(signed(data.replace('138000', '0'))), null);
});

test('queries provider status with the signed persisted reference and requires settled amount evidence', async () => {
    const { gateway, calls } = fixture([
        { return_code: 2, sub_return_code: -101 },
        { return_code: 3, is_processing: true },
        { return_code: 2, sub_return_code: -54 },
        '{"return_code":1,"is_processing":false,"amount":138000,"zp_trans_id":9007199254740999}',
        { return_code: 1, is_processing: false, amount: null, zp_trans_id: 123 },
        { return_code: 1, amount: 138000, zp_trans_id: 123, app_trans_id: 'another-reference' },
    ]);
    assert.equal((await gateway.queryOrder(session)).pending, true);
    assert.equal((await gateway.queryOrder(session)).pending, true);
    assert.equal((await gateway.queryOrder(session)).pending, false);
    const result = await gateway.queryOrder(session);
    assert.equal(result.paid, true);
    assert.equal(result.amount, '138000');
    assert.equal(result.saleId, '9007199254740999');
    await assert.rejects(gateway.queryOrder(session), /số tiền hoặc mã giao dịch/);
    await assert.rejects(gateway.queryOrder(session), /không khớp phiên/);
    for (const { url, payload } of calls) {
        assert.equal(url, 'https://sb-openapi.zalopay.vn/v2/query');
        assert.equal(payload.mac, sign(`123456|${appTransId}|${env.ZALOPAY_KEY1}`));
    }
});

test('queries the stable merchant refund reference for final settlement after submission', async () => {
    const { gateway, calls } = fixture([
        '{"return_code":1,"refund_id":9007199254740999}',
        { return_code: 2, sub_return_code: -101 },
        { return_code: 3, sub_return_code: -1 },
        { return_code: 1, sub_return_code: 1 },
        { return_code: 2, sub_return_code: -14 },
    ]);
    const merchantRefundId = gateway.refundReference(refundId, now);
    assert.equal(merchantRefundId, refundReference(refundId, now, env.ZALOPAY_APP_ID));
    assert.match(merchantRefundId, /^261128_123456_[a-f\d]{26}$/);
    assert.ok(refundReference(refundId, now, 2147483647).length <= 45);
    const submitted = await gateway.submitRefund({ merchantRefundId, saleId: '9007199254740998', amount: 138000, description: 'Trả hàng' });
    assert.equal(submitted.status, 'PENDING');
    assert.equal(submitted.providerRefundId, '9007199254740999');
    const notFound = await gateway.queryRefund({ merchantRefundId });
    assert.equal(notFound.status, 'PENDING');
    assert.equal(notFound.notFound, true);
    assert.equal((await gateway.queryRefund({ merchantRefundId })).status, 'PENDING');
    assert.equal((await gateway.queryRefund({ merchantRefundId })).status, 'COMPLETED');
    assert.equal((await gateway.queryRefund({ merchantRefundId })).status, 'FAILED');
    assert.equal(calls[0].url, 'https://sb-openapi.zalopay.vn/v2/refund');
    assert.equal(calls[0].payload.mac, sign(`123456|9007199254740998|138000|Trả hàng|${now.getTime()}`));
    assert.equal(calls[1].url, 'https://sb-openapi.zalopay.vn/v2/query_refund');
    assert.equal(calls[1].payload.mac, sign(`123456|${merchantRefundId}|${now.getTime()}`));
});
