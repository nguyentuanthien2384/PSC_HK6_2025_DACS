/* global BigInt */
export const paymentProviderLabels = { paypal: 'PayPal', vnpay: 'VNPay', zalopay: 'ZaloPay' };

const zaloPayCheckoutKey = (userId) => `zalopay-checkout:${userId}`;

export function getZaloPayCheckoutToken(userId, appTransId) {
    if (!userId || !appTransId) return undefined;
    try {
        const saved = JSON.parse(window.sessionStorage.getItem(zaloPayCheckoutKey(userId)));
        return saved?.appTransId === appTransId ? saved.checkoutToken : undefined;
    } catch {
        return undefined;
    }
}

export function clearZaloPayCheckoutToken(userId, appTransId, checkoutToken) {
    if (checkoutToken && getZaloPayCheckoutToken(userId, appTransId) === checkoutToken) {
        try { window.sessionStorage.removeItem(zaloPayCheckoutKey(userId)); } catch { /* The return URL still identifies the session. */ }
    }
}

export function redirectToPayment(provider, result, userId) {
    const label = paymentProviderLabels[provider];
    const successful = result?.errCode === 0 || (provider === 'vnpay' && result?.errCode === 200);
    if (!successful || !result.link || !result.checkoutToken) {
        throw new Error(result?.errMessage || `Không thể khởi tạo thanh toán ${label}.`);
    }
    let url;
    try { url = new URL(result.link); } catch { /* Handle malformed links below. */ }
    if (url?.protocol !== 'https:' || url.username || url.password) {
        throw new Error(`Địa chỉ thanh toán ${label} không hợp lệ.`);
    }
    if (provider === 'zalopay' && result.appTransId && userId) {
        try {
            window.sessionStorage.setItem(zaloPayCheckoutKey(userId), JSON.stringify({
                appTransId: result.appTransId, checkoutToken: result.checkoutToken,
            }));
        } catch { /* The return URL still identifies the session. */ }
    }
    window.location.assign(url.href);
}

export function isDemoPayment(record) {
    if (!record || typeof record !== 'object') return false;
    return record.isDemo === true || [record.providerPaymentId, record.providerRefundId]
        .some(value => typeof value === 'string' && /^DEMO-/i.test(value));
}

export function formatProviderAmount(record) {
    const value = record?.providerAmount;
    if (!['number', 'string'].includes(typeof value) || !/^\d+(?:\.\d{1,2})?$/.test(String(value)) || !/^[A-Z]{3}$/.test(record.currency || '')) return null;
    if (typeof value === 'number' && (!Number.isFinite(value) || value > Number.MAX_SAFE_INTEGER)) return null;
    if (record.provider === 'vnpay') {
        if (record.currency !== 'VND' || !/^\d+$/.test(String(value))) return null;
        const minorUnits = BigInt(String(value));
        if (minorUnits % 100n !== 0n) return null;
        return `${new Intl.NumberFormat('vi-VN').format(minorUnits / 100n)} VND`;
    }
    return `${value} ${record.currency}`;
}
