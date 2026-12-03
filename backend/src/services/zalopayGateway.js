const crypto = require('node:crypto');
const { CommerceError, fail } = require('../utils/commerce');
const { credential } = require('../utils/paymentConfig');

const BASE_URLS = {
    sandbox: 'https://sb-openapi.zalopay.vn',
    live: 'https://openapi.zalopay.vn',
};
const UUID = /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i;
const ORDER_REFERENCE = /^\d{6}_[a-f\d]{32}$/;
const REFUND_REFERENCE = /^\d{6}_[1-9]\d{0,9}_[a-f\d]{26}$/;
const MAX_INT64 = 9223372036854775807n;
const CREATE_REJECTION_CODES = new Set([-401, -402, -429]);
const FINAL_REFUND_ERRORS = new Set([-2, -13, -14, -32]);

function vietnamDate(date) {
    const local = new Date(new Date(date).getTime() + 7 * 3600000);
    if (!Number.isFinite(local.getTime())) fail('Ngày giao dịch ZaloPay không hợp lệ.', 3);
    return local.toISOString().slice(2, 10).replaceAll('-', '');
}

function orderReference(sessionId, date) {
    if (typeof sessionId !== 'string' || !UUID.test(sessionId)) fail('Phiên thanh toán ZaloPay không hợp lệ.', 3);
    return `${vietnamDate(date)}_${sessionId.replaceAll('-', '').toLowerCase()}`;
}

function refundReference(refundId, date, appId) {
    if (typeof refundId !== 'string' || !UUID.test(refundId) || !validAppId(appId)) fail('Mã hoàn tiền ZaloPay không hợp lệ.', 3);
    const suffix = crypto.createHash('sha256').update(refundId.toLowerCase()).digest('hex').slice(0, 26);
    return `${vietnamDate(date)}_${appId}_${suffix}`;
}

function validAppId(value) {
    return /^[1-9]\d{0,9}$/.test(String(value)) && Number(value) <= 2147483647;
}

function readInteger(value) {
    if (typeof value !== 'number' && typeof value !== 'string') return null;
    const number = Number(value);
    return /^-?\d+$/.test(String(value)) && Number.isSafeInteger(number) ? number : null;
}

function positiveInt64(value) {
    if (typeof value === 'number' && !Number.isSafeInteger(value)) return null;
    if (typeof value !== 'number' && typeof value !== 'string') return null;
    const digits = String(value);
    return /^[1-9]\d{0,18}$/.test(digits) && BigInt(digits) <= MAX_INT64 ? digits : null;
}

function requestAmount(value) {
    const amount = positiveInt64(value);
    if (!amount || !Number.isSafeInteger(Number(amount))) fail('Số tiền ZaloPay phải là số nguyên VND dương hợp lệ.', 3);
    return Number(amount);
}

// Keep large integer IDs exact even when the runtime predates JSON.parse's source context.
function parseProviderJson(text) {
    return JSON.parse(text.replace(/"(?:[^"\\]|\\[\s\S])*"|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/g, token =>
        /^-?[1-9]\d{15,}$/.test(token) && !Number.isSafeInteger(Number(token)) ? `"${token}"` : token));
}

function safeUrl(value, allowLoopback = false) {
    if (typeof value !== 'string' || !value) return null;
    try {
        const url = new URL(value);
        if (url.username || url.password) return null;
        if (url.protocol === 'https:' || (allowLoopback && url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))) return url;
    } catch { return null; }
    return null;
}

const mac = (key, values) => crypto.createHmac('sha256', key).update(values.join('|'), 'utf8').digest('hex');

function createZalopayGateway({ env = process.env, fetch: fetcher = global.fetch, now = () => new Date() } = {}) {
    const appId = String(env.ZALOPAY_APP_ID || env.ZALOPAY_APPID || '').trim();
    const key1 = credential(env.ZALOPAY_KEY1);
    const key2 = credential(env.ZALOPAY_KEY2);
    const domain = String(env.ZALOPAY_DOMAIN || '').trim().replace(/\/+$/, '');
    const mode = String(env.ZALOPAY_MODE || (domain === BASE_URLS.live ? 'live' : 'sandbox')).trim();
    const baseUrl = Object.hasOwn(BASE_URLS, mode) && (!domain || domain === BASE_URLS[mode]) ? BASE_URLS[mode] : null;
    const callbackUrl = safeUrl(env.ZALOPAY_CALLBACK_URL);
    const isConfigured = () => Boolean(baseUrl && validAppId(appId) && key1 && key2 && (!env.ZALOPAY_CALLBACK_URL || callbackUrl));

    function requireConfig() {
        if (!isConfigured()) fail('Cổng ZaloPay chưa được cấu hình hợp lệ. Vui lòng chọn phương thức thanh toán khác.', 3);
    }

    function requireSession(session) {
        if (session?.currency !== 'VND' || typeof session.providerPaymentId !== 'string' || !ORDER_REFERENCE.test(session.providerPaymentId)) {
            fail('Phiên thanh toán ZaloPay hoặc loại tiền không hợp lệ.', 3);
        }
    }

    async function request(path, body) {
        try {
            // Use form-encoded create/query as in Travel; preserve existing refund API format.
            const form = ['/v2/create', '/v2/query'].includes(path);
            const response = await fetcher(`${baseUrl}${path}`, {
                method: 'POST', headers: { 'Content-Type': form ? 'application/x-www-form-urlencoded' : 'application/json', Accept: 'application/json' },
                body: form ? new URLSearchParams(body).toString() : JSON.stringify(body), redirect: 'error', signal: AbortSignal.timeout(20000),
            });
            if (response.ok) {
                const payload = parseProviderJson(await response.text());
                if (payload && typeof payload === 'object' && !Array.isArray(payload) && readInteger(payload.return_code) !== null) return payload;
            }
        } catch { /* Provider failures may leave a payment or refund in flight. */ }
        fail('ZaloPay chưa trả kết quả hợp lệ. Vui lòng đối soát lại.', 3, { gatewayError: 'ZALOPAY_UNCERTAIN' });
    }

    function paidEvidence(data, reference, source) {
        const amount = positiveInt64(data.amount);
        const saleId = positiveInt64(data.zp_trans_id);
        if (!amount || !saleId) return null;
        return { paid: true, pending: false, transactionId: reference, saleId, amount, currency: 'VND', responseCode: '1', source, verifiedAt: now().toISOString() };
    }

    async function createOrder(session, { returnUrl } = {}) {
        let payload;
        try {
            requireConfig();
            requireSession(session);
            const redirectUrl = safeUrl(returnUrl, mode === 'sandbox');
            const currentTime = now();
            const appTime = new Date(session.createdAt || currentTime);
            const remainingSeconds = Math.floor((new Date(session.expiresAt).getTime() - currentTime.getTime()) / 1000);
            const appUser = `dacs_${session.userId}`;
            if (!redirectUrl || !Number.isSafeInteger(remainingSeconds) || remainingSeconds < 300 || !/^dacs_[1-9]\d{0,44}$/.test(appUser) ||
                session.providerPaymentId !== orderReference(session.id, appTime)) {
                fail('Địa chỉ chuyển hướng hoặc phiên tạo đơn ZaloPay không hợp lệ.', 3);
            }
            payload = {
                app_id: Number(appId), app_trans_id: session.providerPaymentId, app_user: appUser,
                app_time: appTime.getTime(), expire_duration_seconds: Math.min(remainingSeconds, 2592000),
                amount: requestAmount(session.providerAmount), description: `Thanh toán đơn hàng ${session.providerPaymentId}`,
                embed_data: JSON.stringify({ redirecturl: redirectUrl.toString(), preferred_payment_method: [] }), item: '[]', bank_code: '',
            };
            if (callbackUrl) payload.callback_url = callbackUrl.toString();
            payload.mac = mac(key1, [payload.app_id, payload.app_trans_id, payload.app_user, payload.amount, payload.app_time, payload.embed_data, payload.item]);
        } catch (error) {
            error.createRejected = true;
            throw error;
        }
        const response = await request('/v2/create', payload);
        const responseCode = readInteger(response.return_code);
        const subResponseCode = readInteger(response.sub_return_code);
        const approvalUrl = safeUrl(response.order_url);
        if (responseCode !== 1 || !approvalUrl || approvalUrl.port || !approvalUrl.hostname.endsWith('.zalopay.vn')) {
            const error = new CommerceError(`ZaloPay chưa tạo được liên kết thanh toán (mã ${responseCode ?? 'không rõ'}${subResponseCode !== null ? `/${subResponseCode}` : ''}). Kiểm tra App ID, Key1 và cấu hình sandbox hoặc liên hệ cửa hàng.`, 3,
                { gatewayError: 'ZALOPAY_CREATE', responseCode: String(responseCode), subResponseCode });
            error.createRejected = responseCode === 2 && CREATE_REJECTION_CODES.has(subResponseCode);
            throw error;
        }
        return { approvalUrl: approvalUrl.toString() };
    }

    async function queryOrder(session) {
        requireConfig();
        requireSession(session);
        const reference = session.providerPaymentId;
        const result = await request('/v2/query', {
            app_id: Number(appId), app_trans_id: reference, mac: mac(key1, [appId, reference, key1]),
        });
        if ((result.app_id !== undefined && String(result.app_id) !== appId) || (result.app_trans_id !== undefined && result.app_trans_id !== reference)) {
            fail('Phản hồi ZaloPay không khớp phiên thanh toán.', 3);
        }
        const responseCode = readInteger(result.return_code);
        const subResponseCode = readInteger(result.sub_return_code);
        if (responseCode === 1 && result.is_processing !== true) {
            const evidence = paidEvidence(result, reference, 'zalopay-query');
            if (!evidence) fail('ZaloPay chưa xác nhận số tiền hoặc mã giao dịch hợp lệ.', 3);
            return evidence;
        }
        return { paid: false, pending: !(responseCode === 2 && subResponseCode === -54 && result.is_processing !== true),
            transactionId: reference, responseCode: String(responseCode), subResponseCode, currency: 'VND', source: 'zalopay-query', verifiedAt: now().toISOString() };
    }

    function verifyCallback(body) {
        if (!isConfigured() || ![1, '1'].includes(body?.type) || typeof body.data !== 'string' ||
            typeof body.mac !== 'string' || !/^[a-f\d]{64}$/i.test(body.mac)) return null;
        const expected = mac(key2, [body.data]);
        if (!crypto.timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(body.mac, 'hex'))) return null;
        try {
            const data = parseProviderJson(body.data);
            if (String(data?.app_id) !== appId || typeof data.app_trans_id !== 'string' || !ORDER_REFERENCE.test(data.app_trans_id)) return null;
            return paidEvidence(data, data.app_trans_id, 'zalopay-callback');
        } catch { return null; }
    }

    function requireRefundReference(reference) {
        if (typeof reference !== 'string' || !REFUND_REFERENCE.test(reference) || reference.split('_')[1] !== appId) {
            fail('Mã hoàn tiền ZaloPay không hợp lệ.', 3);
        }
    }

    async function submitRefund({ merchantRefundId, saleId, amount, description }) {
        requireConfig();
        requireRefundReference(merchantRefundId);
        if (!positiveInt64(saleId)) fail('Mã giao dịch ZaloPay cần hoàn tiền không hợp lệ.', 3);
        const reason = typeof description === 'string' && description.trim() || 'Hoàn tiền đơn hàng';
        const payload = { app_id: Number(appId), m_refund_id: merchantRefundId, zp_trans_id: String(saleId),
            amount: requestAmount(amount), timestamp: now().getTime(), description: Array.from(reason).slice(0, 100).join('') };
        payload.mac = mac(key1, [payload.app_id, payload.zp_trans_id, payload.amount, payload.description, payload.timestamp]);
        const response = await request('/v2/refund', payload);
        return { status: 'PENDING', providerRefundId: positiveInt64(response.refund_id), responseCode: String(response.return_code), subResponseCode: readInteger(response.sub_return_code) };
    }

    async function queryRefund({ merchantRefundId }) {
        requireConfig();
        requireRefundReference(merchantRefundId);
        const timestamp = now().getTime();
        const response = await request('/v2/query_refund', {
            app_id: Number(appId), m_refund_id: merchantRefundId, timestamp, mac: mac(key1, [appId, merchantRefundId, timestamp]),
        });
        if ((response.app_id !== undefined && String(response.app_id) !== appId) || (response.m_refund_id !== undefined && response.m_refund_id !== merchantRefundId)) {
            fail('Phản hồi hoàn tiền ZaloPay không khớp mã yêu cầu.', 3);
        }
        const responseCode = readInteger(response.return_code);
        const subResponseCode = readInteger(response.sub_return_code);
        let status = 'PENDING';
        if (responseCode === 1) status = 'COMPLETED';
        if (responseCode === 2 && FINAL_REFUND_ERRORS.has(subResponseCode)) status = 'FAILED';
        return { status, providerRefundId: positiveInt64(response.refund_id), responseCode: String(responseCode), subResponseCode, notFound: responseCode === 2 && subResponseCode === -101 };
    }

    return { isConfigured, orderReference, refundReference: (refundId, date) => refundReference(refundId, date, appId),
        createOrder, queryOrder, verifyCallback, submitRefund, queryRefund };
}

module.exports = { createZalopayGateway, orderReference, refundReference };
