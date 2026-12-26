import { orderTotals } from '../../utils/orders';

export const isInternal = order => !order.shipment && (!order.deliveryProvider || order.deliveryProvider === 'internal');
export const isAssigned = (order, userId) => Boolean(userId) && String(order.shipperId) === String(userId) && isInternal(order);

export function amountToCollect(order) {
    if (!['S4', 'S5'].includes(order.statusId) || !isInternal(order) || Number(order.isPaymentOnlien) !== 0
        || ['PAID', 'REFUNDED', 'REFUND_PENDING'].includes(order.paymentStatus)) return 0;
    return Math.max(0, orderTotals(order).totalPrice);
}

export const normalizeSearch = text => String(text ?? '').toLowerCase().normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/\s+/g, ' ').trim();

export function matchesOrder(order, query) {
    if (!query) return true;
    if (query.startsWith('#')) return String(order.id) === query.slice(1).trim();
    const { shipName, shipPhonenumber, shipAdress } = order.addressUser || {};
    const digits = query.replace(/[\s+.()-]/g, '');
    return String(order.id).includes(query)
        || [shipName, shipAdress].some(value => normalizeSearch(value).includes(query))
        || (Boolean(digits) && String(shipPhonenumber || '').replace(/\D/g, '').includes(digits));
}
