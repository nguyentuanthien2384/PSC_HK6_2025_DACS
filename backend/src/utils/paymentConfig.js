const { isIP } = require('node:net');
const moment = require('moment');
const { fail, signVnpay, encodeVnpay } = require('./commerce');

const value = input => typeof input === 'string' ? input.trim() : '';
const credential = input => {
    const text = value(input);
    return text && !/^(secretkey|changeme|your[_ -].*|<.*>)$/i.test(text) ? text : '';
};

// Keep PSC names, but also accept the names from Travel Platform.
function vnpayConfig(env = process.env) {
    const primary = { merchant: credential(env.VNP_TMNCODE), secret: credential(env.VNP_HASHSECRET) };
    const travel = { merchant: credential(env.VNPAY_TMN_CODE), secret: credential(env.VNPAY_SECRET_KEY) };
    // Never combine credentials from different merchant accounts.
    const selected = primary.merchant && primary.secret ? primary : travel;
    const paymentUrl = value(env.VNP_URL) || value(env.VNPAY_URL) || 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html';
    let apiUrl = value(env.VNP_API_URL) || value(env.VNPAY_QUERY_URL);
    let validUrl = false;
    try {
        const url = new URL(paymentUrl);
        validUrl = url.protocol === 'https:' && !url.username && !url.password && !url.port && !url.search && !url.hash &&
            ['sandbox.vnpayment.vn', 'pay.vnpay.vn'].includes(url.hostname);
        if (!apiUrl) apiUrl = new URL('/merchant_webapi/api/transaction', url).href;
    } catch { /* Configuration is reported unavailable below. */ }
    return { ...selected, paymentUrl, apiUrl, configured: !!(selected.merchant && selected.secret && validUrl) };
}

function allowedOrigins(env = process.env) {
    return (value(env.CORS_ORIGINS) || value(env.URL_REACT) || 'http://localhost:3000,http://127.0.0.1:3000')
        .split(',').map(origin => origin.trim().replace(/\/$/, '')).filter(Boolean);
}

function paymentReturnUrl(env, origin, path, override) {
    try {
        const allowed = allowedOrigins(env);
        const configured = value(env.URL_REACT).replace(/\/$/, '');
        const storefront = new URL(origin || (allowed.includes(configured) ? configured : allowed[0]));
        const loopback = url => ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
        const webUrl = url => ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password;
        if (!allowed.includes(storefront.origin) || !webUrl(storefront)) throw new Error();
        const target = new URL(value(override) || path, storefront);
        if (!webUrl(target) || target.pathname !== path || target.hash) throw new Error();
        if (target.origin !== storefront.origin) {
            // Repair older localhost URLs without switching the browser's login origin.
            if (!loopback(target) || !loopback(storefront)) throw new Error();
            target.protocol = storefront.protocol;
            target.host = storefront.host;
        }
        return target;
    } catch { fail('URL quay về thanh toán không hợp lệ. Kiểm tra URL_REACT, CORS_ORIGINS và đường dẫn trả về.', 3); }
}

const formatDate = date => moment(date).utcOffset(7).format('YYYYMMDDHHmmss');
// v2 here identifies compact merchant references, not the VNPay API version.
const vnpayReference = session => session.gatewayApiVersion === 'v2' ? session.id.replaceAll('-', '') : session.id;
const sessionIdFromVnpayReference = ref => typeof ref === 'string' && /^[a-f\d]{32}$/i.test(ref)
    ? ref.replace(/^(........)(....)(....)(....)(............)$/, '$1-$2-$3-$4-$5').toLowerCase() : ref;

function createVnpayLink(session, { config, returnUrl, ip, language, bankCode }) {
    const address = String(ip || '').replace(/^::ffff:/i, '');
    const params = {
        vnp_Version: '2.1.0', vnp_Command: 'pay', vnp_TmnCode: config.merchant,
        vnp_Locale: language === 'en' ? 'en' : 'vn', vnp_CurrCode: 'VND', vnp_TxnRef: vnpayReference(session),
        vnp_OrderInfo: `Thanh toan don hang ${vnpayReference(session)}`, vnp_OrderType: 'other', vnp_Amount: session.providerAmount,
        vnp_ReturnUrl: returnUrl.toString(), vnp_IpAddr: isIP(address) && address.length >= 7 ? address : '127.0.0.1',
        vnp_CreateDate: formatDate(session.createdAt), vnp_ExpireDate: formatDate(session.expiresAt)
    };
    if (typeof bankCode === 'string' && /^[a-z\d]{3,20}$/i.test(bankCode)) params.vnp_BankCode = bankCode.toUpperCase();
    params.vnp_SecureHash = signVnpay(params, config.secret);
    const gatewayUrl = new URL(config.paymentUrl);
    gatewayUrl.search = encodeVnpay(params);
    return gatewayUrl.toString();
}
module.exports = { vnpayConfig, allowedOrigins, paymentReturnUrl, formatDate, vnpayReference, sessionIdFromVnpayReference, createVnpayLink, credential };
