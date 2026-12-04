const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Op } = require('sequelize');
const { createPaymentGatewayService, signVnpayApi, verifyVnpayApi, VNP_RESPONSE, VNP_QUERY_REQUEST, VNP_REFUND_REQUEST, sameAmount } = require('../src/services/paymentGatewayService');
const { signVnpay, CommerceError } = require('../src/utils/commerce');

const clock = new Date('2026-10-12T09:00:00Z');
const ID = 'b4736252-181b-446a-a739-792a46fcaf55';
const env = { VNP_TMNCODE: 'TESTCODE', VNP_HASHSECRET: 'test-only-never-merchant-secret' };
const zalopayEnv = { ZALOPAY_APP_ID: '12345', ZALOPAY_KEY1: 'fixture-key1', ZALOPAY_KEY2: 'fixture-key2' };
const staff = { id: 1, roleId: 'R1' };
function matches(row, where = {}) {
    return Reflect.ownKeys(where).every(key => {
        const expected = where[key];
        if (key === Op.or) return expected.some(branch => matches(row, branch));
        if (expected && typeof expected === 'object') {
            if (expected[Op.in]) return expected[Op.in].includes(row[key]);
            if (expected[Op.ne] !== undefined) return row[key] !== expected[Op.ne];
            if (expected[Op.lt]) return new Date(row[key]) < expected[Op.lt];
            if (expected[Op.gt]) return new Date(row[key]) > expected[Op.gt];
        }
        if (expected === null) return row[key] == null;
        return String(row[key]) === String(expected);
    });
}
function fixture(overrides = {}, options = {}) {
    const sessions = [{ id: ID, provider: 'vnpay', userId: 2, currency: 'VND', providerAmount: '22000000', totalPrice: 220000,
        status: 'PENDING', providerPaymentId: null, orderId: null, expiresAt: new Date(clock.getTime() + 30 * 60000), createdAt: clock,
        checkoutData: JSON.stringify({ userId: 2, addressUserId: 3, totalPrice: 220000, subtotal: 200000, lines: [{ productId: 4, quantity: 2 }] }), ...overrides }];
    const refunds = [], orders = [], calls = [], returns = [], events = [];
    let tail = Promise.resolve();
    const model = rows => ({
        async findOne({ where, raw }) { const row = rows.find(row => matches(row, where)); return row ? (raw ? { ...row } : row) : null; },
        async findAll({ where }) { return rows.filter(row => matches(row, where)).map(row => ({ ...row })); },
        async findAndCountAll({ where }) { const found = rows.filter(row => matches(row, where)); return { rows: found.map(row => ({ ...row })), count: found.length }; },
        async create(data) { const row = { fulfillmentSyncedAt: null, ...data, id: data.id || rows.length + 1, createdAt: clock, save: async () => {} }; rows.push(row); return row; },
        async update(data, { where }) { rows.filter(row => matches(row, where)).forEach(row => Object.assign(row, data)); }
    });
    sessions.forEach(row => row.save = async () => {});
    const db = { PaymentSession: model(sessions), PaymentRefund: model(refunds), OrderProduct: model(orders),
        AddressUser: { findOne: async () => options.noAddress ? null : { id: 3, userId: 2 } } };
    if (options.afterSales) { db.ReturnRequest = model(returns); db.OrderEvent = model(events); }
    const commerce = {
        transaction: async work => { let release; const previous = tail; tail = new Promise(resolve => release = resolve); await previous; try { return await work({ LOCK: { UPDATE: 'UPDATE' } }); } finally { release(); } },
        lockOptions: tx => ({ transaction: tx, lock: tx.LOCK.UPDATE }),
        checkStock: async () => { if (options.noStock) throw new CommerceError('Hết tồn kho.', 2); },
        checkVoucher: async () => { if (options.noVoucher) throw new CommerceError('Voucher hết hiệu lực.', 2); },
        persistOrder: async checkout => { if (options.orderError) throw new Error('Order write temporarily unavailable'); const order = { id: orders.length + 1, isPaymentOnlien: 1, totalPrice: checkout.totalPrice }; orders.push(order); return { errCode: 0, orderId: order.id, data: order }; }
    };
    const queue = [];
    const fetch = async (url, request) => {
        calls.push({ url, request });
        const next = queue.shift();
        if (next instanceof Error) throw next;
        const body = typeof next === 'function' ? next(url, request) : next;
        if (body === undefined) throw new Error('Unexpected network call');
        return { ok: true, status: 200, json: async () => body, text: async () => typeof body === 'string' ? body : JSON.stringify(body) };
    };
    const service = createPaymentGatewayService(db, { commerce, env: { ...env, ...(options.env || {}) }, now: () => clock, fetch });
    return { service, sessions, refunds, orders, queue, calls, db, returns, events };
}
function notice(data = {}) {
    const params = { vnp_TmnCode: env.VNP_TMNCODE, vnp_TxnRef: ID, vnp_Amount: '22000000', vnp_ResponseCode: '00', vnp_TransactionStatus: '00', vnp_TransactionNo: '123456789', ...data };
    return { ...params, vnp_SecureHash: signVnpay(params, env.VNP_HASHSECRET) };
}
function apiResponse(command, overrides = {}) {
    const data = { vnp_ResponseId: 'test-response', vnp_Command: command, vnp_TmnCode: env.VNP_TMNCODE, vnp_TxnRef: ID, vnp_Amount: '22000000', vnp_ResponseCode: '00', vnp_Message: 'Success', vnp_BankCode: 'NCB', vnp_PayDate: '20261012160000', vnp_TransactionNo: '987654321', vnp_TransactionType: command === 'refund' ? '02' : '01', vnp_TransactionStatus: '00', vnp_OrderInfo: 'test refund', ...overrides };
    return { ...data, vnp_SecureHash: signVnpayApi(data, command === 'querydr' ? [...VNP_RESPONSE, 'vnp_PromotionCode', 'vnp_PromotionAmount'] : VNP_RESPONSE, env.VNP_HASHSECRET) };
}

test('paymentMethods exposes only active gateways and legacy PayPal rows fail closed without calling VNPay or ZaloPay', async () => {
    const f = fixture({ provider: 'paypal', providerPaymentId: 'ORDER-LEGACY' }, { env: zalopayEnv });
    assert.deepEqual(f.service.paymentMethods(), { vnpay: true, zalopay: true });
    assert.equal((await f.service.reconcileSession(ID, staff)).errCode, 3);
    const legacyRefund = await f.db.PaymentRefund.create({ id: 'e3df9c80-a571-4ef0-b358-a3f012a55d09', sessionId: ID, orderId: 7,
        refundKey: 'legacy-paypal:1', provider: 'paypal', status: 'PENDING', attempts: 0, lastCheckedAt: null });
    assert.equal((await f.service.retryRefund(legacyRefund.id, staff)).status, 'REVIEW_REQUIRED');
    assert.equal(f.calls.length, 0);
});

test('VNPay IPN rejects tampered signatures, merchant mismatch and duplicated query fields before mutation', async () => {
    const f = fixture();
    assert.equal((await f.service.vnpayIpn({ ...notice(), vnp_Amount: '1' })).RspCode, '97');
    assert.equal((await f.service.vnpayIpn(notice({ vnp_TmnCode: 'OTHER' }))).RspCode, '97');
    assert.equal((await f.service.vnpayIpn({ ...notice(), vnp_Amount: ['22000000', '1'] })).RspCode, '97');
    assert.equal(f.orders.length, 0); assert.equal(f.sessions[0].status, 'PENDING');
});
test('VNPay IPN responds with documented unknown-session and amount error codes', async () => {
    const f = fixture();
    assert.equal((await f.service.vnpayIpn(notice({ vnp_TxnRef: 'unknown-id' }))).RspCode, '01');
    assert.equal((await f.service.vnpayIpn(notice({ vnp_Amount: '22000100' }))).RspCode, '04');
    assert.equal(f.orders.length, 0);
});
test('VNPay IPN needs no browser or customer token and replay creates exactly one order', async () => {
    const f = fixture();
    const result = await Promise.all(Array.from({ length: 8 }, () => f.service.vnpayIpn(notice())));
    assert.equal(result.filter(row => row.RspCode === '00').length, 1);
    assert.equal(result.filter(row => row.RspCode === '02').length, 7);
    assert.equal(f.orders.length, 1); assert.equal(f.sessions[0].status, 'COMPLETED');
    assert.equal(JSON.parse(f.sessions[0].gatewayOutcome).source, 'ipn');
});
test('browser return and IPN share one finalizer; customer ownership remains enforced', async () => {
    const f = fixture();
    const other = await f.service.completeVnpay({ ...notice(), checkoutToken: ID, userId: 999 });
    assert.equal(other.errCode, 403);
    await f.service.vnpayIpn(notice());
    const result = await f.service.completeVnpay({ ...notice(), checkoutToken: ID, userId: 2 });
    assert.equal(result.errCode, 0); assert.equal(result.orderId, 1); assert.equal(f.orders.length, 1);
});
test('a different transaction number cannot replay a previously paid session', async () => {
    const f = fixture(); await f.service.vnpayIpn(notice());
    assert.equal((await f.service.vnpayIpn(notice({ vnp_TransactionNo: '111111' }))).RspCode, '99');
    assert.equal(f.orders.length, 1);
});
test('expired captured money is retained for review instead of disappearing or creating a late order', async () => {
    const f = fixture({ expiresAt: new Date(clock.getTime() - 60000) });
    assert.equal((await f.service.vnpayIpn(notice())).RspCode, '00');
    assert.equal(f.sessions[0].status, 'REVIEW_REQUIRED'); assert.equal(f.orders.length, 0);
    assert.equal(JSON.parse(f.sessions[0].gatewayOutcome).paid, true); assert.ok(f.sessions[0].paidAt);
    const customer = await f.service.completeVnpay({ ...notice(), userId: 2, checkoutToken: ID });
    assert.equal(customer.status, 'REVIEW_REQUIRED'); assert.equal(customer.errCode, 2);
});
for (const option of ['noStock', 'noAddress', 'noVoucher']) test(`captured payment retains evidence when fulfillment fails (${option})`, async () => {
    const f = fixture({}, { [option]: true });
    assert.equal((await f.service.vnpayIpn(notice())).RspCode, '00');
    assert.equal(f.sessions[0].status, 'REVIEW_REQUIRED'); assert.ok(f.sessions[0].paidAt); assert.equal(f.orders.length, 0);
});
test('failed gateway result never becomes a paid order or overwrites existing paid evidence', async () => {
    const f = fixture();
    const failed = notice({ vnp_ResponseCode: '24', vnp_TransactionStatus: '02', vnp_TransactionNo: '0' });
    assert.equal((await f.service.vnpayIpn(failed)).RspCode, '00'); assert.equal(f.sessions[0].status, 'FAILED'); assert.equal(f.orders.length, 0);
    await f.service.vnpayIpn(notice());
    assert.equal(f.sessions[0].status, 'REVIEW_REQUIRED');
    await f.service.vnpayIpn(failed);
    assert.equal(JSON.parse(f.sessions[0].gatewayOutcome).paid, true);
});
test('VNPay querydr request and response use provider pipe-field signatures, never IPN encoding', async () => {
    const f = fixture(); f.queue.push(apiResponse('querydr'));
    const result = await f.service.reconcileSession(ID, staff);
    assert.equal(result.errCode, 0); assert.equal(f.orders.length, 1);
    const body = JSON.parse(f.calls[0].request.body);
    assert.equal(body.vnp_SecureHash, signVnpayApi(body, VNP_QUERY_REQUEST, env.VNP_HASHSECRET));
    assert.equal(body.vnp_TransactionDate, '20261012160000');
    assert.equal(verifyVnpayApi(apiResponse('querydr'), 'querydr', env.VNP_HASHSECRET), true);
});
test('a forged querydr success never creates an order', async () => {
    const f = fixture(); f.queue.push({ ...apiResponse('querydr'), vnp_Amount: '1' });
    assert.equal((await f.service.reconcileSession(ID, staff)).errCode, 3); assert.equal(f.orders.length, 0);
});
const paidVnpay = { status: 'COMPLETED', orderId: 7, paidAt: clock, providerPaymentId: 'vnpay:123456789' };
const paidZalopay = { provider: 'zalopay', gatewayApiVersion: 'v2', providerPaymentId: '261012_' + ID.replaceAll('-', ''), providerAmount: '220000', gatewaySaleId: '987654321', orderId: 7, status: 'COMPLETED', paidAt: clock };
const refundArgs = { orderId: 7, refundKey: 'return-request:9', actorId: 1, reason: 'Hang khong dung mo ta' };
test('different refund keys cannot exceed captured amount; customer cannot retry', async () => {
    const f = fixture(paidVnpay); f.queue.push(apiResponse('refund', { vnp_TransactionStatus: '05' }));
    const first = await f.service.requestRefund(refundArgs);
    assert.equal((await f.service.requestRefund({ ...refundArgs, refundKey: 'another-refund' })).errCode, 2);
    assert.equal((await f.service.retryRefund(first.refundId, { id: 2, roleId: 'R2' })).errCode, 403);
});
test('missing provider credentials never report a refund or issue network calls', async () => {
    const f = fixture(paidVnpay, { env: { VNP_HASHSECRET: '' } });
    assert.equal((await f.service.requestRefund(refundArgs)).status, 'NOT_CONFIGURED');
    assert.equal(f.calls.length, 0); assert.equal(f.refunds[0].completedAt, undefined);
});
test('VNPay refund requires signed exact refund result, not merely accepted request', async () => {
    const f = fixture({ status: 'COMPLETED', orderId: 7, paidAt: clock, providerPaymentId: 'vnpay:123456789' });
    f.queue.push(apiResponse('refund', { vnp_TransactionStatus: '05' }), apiResponse('querydr', { vnp_TransactionType: '02' }));
    const first = await f.service.requestRefund(refundArgs); assert.equal(first.status, 'PENDING'); assert.equal(f.refunds[0].completedAt, undefined);
    const body = JSON.parse(f.calls[0].request.body);
    assert.equal(body.vnp_SecureHash, signVnpayApi(body, VNP_REFUND_REQUEST, env.VNP_HASHSECRET));
    assert.equal((await f.service.retryRefund(first.refundId, staff)).status, 'COMPLETED');
    assert.equal(JSON.parse(f.calls[1].request.body).vnp_Command, 'querydr');
});
test('VNPay timeout queries on retry and never blindly sends a second refund', async () => {
    const f = fixture({ status: 'COMPLETED', orderId: 7, paidAt: clock, providerPaymentId: 'vnpay:123456789' });
    f.queue.push(new Error('network timeout'), apiResponse('querydr'));
    const first = await f.service.requestRefund(refundArgs); assert.equal(first.status, 'REVIEW_REQUIRED');
    assert.equal((await f.service.retryRefund(first.refundId, staff)).status, 'REVIEW_REQUIRED');
    assert.equal(f.calls.filter(call => JSON.parse(call.request.body).vnp_Command === 'refund').length, 1);
});
test('orphan paid session can be refunded after expiry without inventing an order', async () => {
    const f = fixture({ expiresAt: new Date(clock.getTime() - 60000) }); await f.service.vnpayIpn(notice());
    f.queue.push(apiResponse('refund'));
    assert.equal((await f.service.refundSession({ sessionId: ID, reason: 'Phien het han, khach yeu cau hoan' }, staff)).status, 'COMPLETED');
    assert.equal(f.sessions[0].status, 'REFUNDED'); assert.equal(f.orders.length, 0);
    assert.equal(f.refunds[0].orderId, null);
});
test('staff listings exclude checkout contents and enforce role', async () => {
    const f = fixture();
    assert.equal((await f.service.getReconciliation({}, { id: 2, roleId: 'R2' })).errCode, 403);
    assert.equal((await f.service.getRefunds({}, { id: 2, roleId: 'R2' })).errCode, 403);
    // Model query projection is intentionally covered through captured query contract.
    let args; f.service = createPaymentGatewayService({ PaymentSession: { findAndCountAll: async input => { args = input; return { rows: [], count: 0 }; } } }, { env });
    assert.equal((await f.service.getReconciliation({}, staff)).errCode, 0);
    assert.ok(args.attributes.exclude.includes('checkoutData'));
});
test('amount comparison cannot accept exponent notation, NaN or float rounding tampering', () => {
    assert.equal(sameAmount('8.80', '8.8', 'USD'), true);
    assert.equal(sameAmount('8.801', '8.80', 'USD'), false);
    assert.equal(sameAmount('22e6', '22000000', 'VND'), false);
    assert.equal(sameAmount('NaN', '8.80', 'USD'), false);
});

test('provider-confirmed failed refund cannot be blindly revived after its budget is released', async () => {
    const f = fixture(paidZalopay, { env: zalopayEnv });
    f.queue.push({ return_code: 1, refund_id: '123456789' }, { return_code: 2, sub_return_code: -14 });
    const first = await f.service.requestRefund(refundArgs); assert.equal(first.status, 'PENDING');
    const failed = await f.service.retryRefund(first.refundId, staff); assert.equal(failed.status, 'FAILED');
    assert.equal((await f.service.retryRefund(first.refundId, staff)).status, 'FAILED'); assert.equal(f.calls.length, 2);
});
test('concurrent identical refund requests share one ledger entry and one provider POST', async () => {
    const f = fixture(paidVnpay); f.queue.push(apiResponse('refund'));
    const results = await Promise.all(Array.from({ length: 8 }, () => f.service.requestRefund(refundArgs)));
    assert.equal(new Set(results.map(row => row.refundId)).size, 1); assert.equal(f.refunds.length, 1);
    assert.equal(f.calls.length, 1); assert.equal(f.refunds[0].status, 'COMPLETED');
});
test('background settled refund synchronizes the exact received return and creates one order event', async () => {
    const f = fixture(paidVnpay, { afterSales: true }); f.orders.push({ id: 7 });
    const request = await f.db.ReturnRequest.create({ id: 9, orderId: 7, status: 'REFUND_PENDING', receivedAt: clock, amount: 220000 });
    f.queue.push(apiResponse('refund', { vnp_TransactionStatus: '05' }), apiResponse('querydr', { vnp_TransactionType: '02' }));
    const result = await f.service.requestRefund(refundArgs); assert.equal(request.status, 'REFUND_PENDING');
    assert.equal((await f.service.retryRefund(result.refundId, staff)).status, 'COMPLETED');
    assert.equal(request.status, 'REFUNDED'); assert.equal(request.refundMethod, 'vnpay'); assert.equal(request.refundReference, 'vnpay-refund:987654321');
    assert.equal(f.events.length, 1); assert.ok(f.refunds[0].fulfillmentSyncedAt);
    await f.service.retryRefund(result.refundId, staff); assert.equal(f.events.length, 1);
});
test('missing credentials leave after-sales funds unsettled and never mark the return refunded', async () => {
    const f = fixture(paidVnpay, { afterSales: true, env: { VNP_HASHSECRET: '' } }); f.orders.push({ id: 7 });
    const request = await f.db.ReturnRequest.create({ id: 9, orderId: 7, status: 'REFUND_PENDING', receivedAt: clock, amount: 220000 });
    assert.equal((await f.service.requestRefund(refundArgs)).status, 'NOT_CONFIGURED');
    assert.equal(request.status, 'REFUND_PENDING'); assert.equal(f.calls.length, 0); assert.equal(f.events.length, 0);
});
test('completed ledger recovers after-sales synchronization on replay without refunding again', async () => {
    const f = fixture(paidVnpay, { afterSales: true }); f.orders.push({ id: 7 });
    f.queue.push(apiResponse('refund')); const first = await f.service.requestRefund(refundArgs);
    const request = await f.db.ReturnRequest.create({ id: 9, orderId: 7, status: 'REFUND_PENDING', receivedAt: clock, amount: 220000 });
    await f.service.retryRefund(first.refundId, staff);
    assert.equal(request.status, 'REFUNDED'); assert.equal(f.calls.length, 1); assert.equal(f.events.length, 1);
});
test('refund sync requires exact request id, actual receipt and exact refund amount', async () => {
    for (const overrides of [{ id: 10 }, { receivedAt: null }, { amount: 110000 }]) {
        const f = fixture(paidVnpay, { afterSales: true }); f.orders.push({ id: 7 });
        const request = await f.db.ReturnRequest.create({ id: 9, orderId: 7, status: 'REFUND_PENDING', receivedAt: clock, amount: 220000, ...overrides });
        f.queue.push(apiResponse('refund')); assert.equal((await f.service.requestRefund(refundArgs)).status, 'COMPLETED');
        assert.equal(request.status, 'REFUND_PENDING'); assert.equal(f.events.length, 0);
    }
});
test('refunded orphan callback replay preserves terminal refund status and cannot create an order', async () => {
    const f = fixture({ expiresAt: new Date(clock.getTime() - 1) }); await f.service.vnpayIpn(notice());
    f.queue.push(apiResponse('refund')); await f.service.refundSession({ sessionId: ID, reason: 'Phien het han' }, staff);
    assert.equal((await f.service.vnpayIpn(notice())).RspCode, '02'); assert.equal(f.sessions[0].status, 'REFUNDED'); assert.equal(f.orders.length, 0);
});
test('successful gateway payment is retained if local order persistence has a transient error', async () => {
    const f = fixture({}, { orderError: true }); assert.equal((await f.service.vnpayIpn(notice())).RspCode, '00');
    assert.equal(f.sessions[0].status, 'REVIEW_REQUIRED'); assert.ok(f.sessions[0].paidAt); assert.equal(JSON.parse(f.sessions[0].gatewayOutcome).paid, true);
});
test('signed VNPay processing status keeps pending session for reconciliation; suspicious charge needs review', async () => {
    const f = fixture(); await f.service.vnpayIpn(notice({ vnp_ResponseCode: '99', vnp_TransactionStatus: '01', vnp_TransactionNo: '0' }));
    assert.equal(f.sessions[0].status, 'PENDING'); assert.equal(f.orders.length, 0);
    await f.service.vnpayIpn(notice({ vnp_ResponseCode: '07', vnp_TransactionStatus: '07' }));
    assert.equal(f.sessions[0].status, 'REVIEW_REQUIRED'); assert.equal(f.orders.length, 0);
});
test('VNPay refund transaction type must match the requested full or partial refund', async () => {
    const f = fixture({ status: 'COMPLETED', orderId: 7, paidAt: clock, providerPaymentId: 'vnpay:123456789' });
    f.queue.push(apiResponse('refund', { vnp_TransactionType: '03' }));
    assert.equal((await f.service.requestRefund(refundArgs)).status, 'REVIEW_REQUIRED'); assert.equal(f.refunds[0].completedAt, undefined);
});
test('batch reconciliation recovers a completed refund whose after-sales synchronization was interrupted', async () => {
    const f = fixture(paidVnpay, { afterSales: true }); f.orders.push({ id: 7 });
    f.queue.push(apiResponse('refund')); await f.service.requestRefund(refundArgs);
    const request = await f.db.ReturnRequest.create({ id: 9, orderId: 7, status: 'REFUND_PENDING', receivedAt: clock, amount: 220000 });
    assert.equal(f.refunds[0].fulfillmentSyncedAt, null);
    await f.service.runReconciliationBatch();
    assert.equal(request.status, 'REFUNDED'); assert.equal(f.events.length, 1); assert.ok(f.refunds[0].fulfillmentSyncedAt);
    await f.service.runReconciliationBatch(); assert.equal(f.calls.length, 1); assert.equal(f.events.length, 1);
});
test('seeded demo sessions are labelled by reads and reject staff reconcile/refund and customer confirmation before network or ledger writes', async () => {
    for (const provider of ['vnpay', 'zalopay']) {
        const f = fixture({ provider, providerPaymentId: `DEMO-${provider}-paid`,
            ...(provider === 'zalopay' ? { currency: 'VND', providerAmount: '220000' } : {}),
            status: 'COMPLETED', paidAt: clock, orderId: 7 });
        const before = { ...f.sessions[0] };
        const listing = await f.service.getReconciliation({}, staff); assert.equal(listing.data[0].isDemo, true);
        assert.equal((await f.service.reconcileSession(ID, staff)).errCode, 2);
        assert.equal((await f.service.requestRefund(refundArgs)).errCode, 2);
        if (provider === 'vnpay') assert.equal((await f.service.completeVnpay({ ...notice({ vnp_TxnRef: ID }), checkoutToken: ID, userId: 2 })).errCode, 2);
        if (provider === 'zalopay') assert.equal((await f.service.completeZalopay({ checkoutToken: ID, userId: 2 })).errCode, 2);
        assert.equal(f.calls.length, 0); assert.equal(f.refunds.length, 0); assert.deepEqual(f.sessions[0], before);
    }
});
test('refund read API derives isDemo from associated session using only id/providerPaymentId projection', async () => {
    const f = fixture({ ...paidVnpay, providerPaymentId: 'DEMO-vnpay-history' });
    const realId = '37267c3e-0a54-4d7f-9c17-8b9a52e07cd5'; f.sessions.push({ id: realId, providerPaymentId: 'vnpay:REAL' });
    await f.db.PaymentRefund.create({ id: 'e3df9c80-a571-4ef0-b358-a3f012a55d09', sessionId: ID, status: 'COMPLETED' });
    await f.db.PaymentRefund.create({ id: '2485f8f7-4f8a-4d49-ac9c-ff7f419cf16f', sessionId: realId, status: 'PENDING' });
    let lookup; const original = f.db.PaymentSession.findAll;
    f.db.PaymentSession.findAll = input => { lookup = input; return original(input); };
    const result = await f.service.getRefunds({}, staff);
    assert.deepEqual(result.data.map(row => row.isDemo), [true, false]); assert.deepEqual(lookup.attributes, ['id', 'providerPaymentId']);
    assert.equal(f.calls.length, 0);
});
test('cron and refund retries keep mutated demo sessions and historical demo ledgers completely inert', async () => {
    const f = fixture({ ...paidVnpay, providerPaymentId: 'DEMO-vnpay-history', status: 'PENDING', lastCheckedAt: null });
    const refund = await f.db.PaymentRefund.create({ id: 'e3df9c80-a571-4ef0-b358-a3f012a55d09', sessionId: ID, orderId: 7,
        refundKey: 'return-request:9', provider: 'vnpay', status: 'PENDING', attempts: 0, lastCheckedAt: null });
    const completed = await f.db.PaymentRefund.create({ id: '2485f8f7-4f8a-4d49-ac9c-ff7f419cf16f', sessionId: ID, orderId: 7,
        refundKey: 'return-request:10', provider: 'vnpay', status: 'COMPLETED', attempts: 0, lastCheckedAt: null });
    const beforeSession = { ...f.sessions[0] }, beforeRefunds = f.refunds.map(row => ({ ...row }));
    assert.equal((await f.service.retryRefund(refund.id, staff)).isDemo, true);
    assert.equal((await f.service.retryRefund(completed.id, staff)).isDemo, true);
    await f.service.runReconciliationBatch();
    assert.equal(f.calls.length, 0); assert.deepEqual(f.sessions[0], beforeSession); assert.deepEqual(f.refunds, beforeRefunds);
});

test('compact VNPay reference works in authenticated return and IPN, with no duplicate order', async () => {
    const f = fixture({ gatewayApiVersion: 'v2' });
    const reference = ID.replaceAll('-', '');
    const signed = notice({ vnp_TxnRef: reference });
    assert.equal((await f.service.completeVnpay({ ...signed, checkoutToken: reference, userId: 99 })).errCode, 403);
    assert.equal(f.calls.length, 0);
    f.queue.push(apiResponse('querydr', { vnp_TxnRef: reference, vnp_TransactionNo: signed.vnp_TransactionNo }));
    const paid = await f.service.completeVnpay({ ...signed, userId: 2 });
    assert.equal(paid.status, 'COMPLETED');
    assert.equal(JSON.parse(f.sessions[0].gatewayOutcome).source, 'querydr');
    assert.equal((await f.service.vnpayIpn(signed)).RspCode, '02');
    assert.equal(f.orders.length, 1);
});

test('VNPay browser return stays pending when querydr is unavailable or cannot be verified', async () => {
    const f = fixture();
    f.queue.push(new Error('network timeout'), { ...apiResponse('querydr'), vnp_Amount: '1' }, apiResponse('querydr', { vnp_ResponseCode: '91' }));
    for (const _ of f.queue.slice()) {
        const result = await f.service.completeVnpay({ ...notice(), userId: 2 });
        assert.equal(result.status, 'PENDING');
        assert.equal(f.sessions[0].status, 'PENDING');
        assert.equal(f.orders.length, 0);
    }
    const cancelled = await f.service.completeVnpay({ ...notice({ vnp_ResponseCode: '24', vnp_TransactionStatus: '02', vnp_TransactionNo: '0' }), userId: 2 });
    assert.equal(cancelled.status, 'FAILED');
    assert.equal(f.sessions[0].status, 'PENDING');
    assert.equal(f.calls.length, 3);
});

test('compact VNPay references are reused when querying an existing session', async () => {
    const f = fixture({ gatewayApiVersion: 'v2' });
    f.queue.push(apiResponse('querydr', { vnp_TxnRef: ID.replaceAll('-', '') }));
    const result = await f.service.reconcileSession(ID, staff);
    assert.equal(result.status, 'COMPLETED');
    assert.equal(JSON.parse(f.calls[0].request.body).vnp_TxnRef, ID.replaceAll('-', ''));
});

test('ZaloPay can recover a session by returned reference without browser storage and checks owner', async () => {
    const appTransId = '261012_' + ID.replaceAll('-', '');
    const f = fixture({ provider: 'zalopay', gatewayApiVersion: 'v2', providerPaymentId: appTransId, providerAmount: '220000' });
    const gateway = createPaymentGatewayService(f.db, {
        env: { ZALOPAY_APPID: '12345', ZALOPAY_KEY1: 'fixture-key1', ZALOPAY_KEY2: 'fixture-key2' },
        now: () => clock,
        fetch: async () => { throw new Error('must not contact provider for unrelated users'); }
    });
    assert.equal((await gateway.completeZalopay({ apptransid: appTransId, userId: 99 })).errCode, 403);
    // The fixture is already confirmed by callback: recovery does not query or recreate it.
    Object.assign(f.sessions[0], { status: 'COMPLETED', orderId: 123 });
    const result = await gateway.completeZalopay({ apptransid: appTransId, userId: 2 });
    assert.equal(result.orderId, 123);
    assert.equal(result.status, 'COMPLETED');
});
