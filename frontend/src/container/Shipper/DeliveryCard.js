import React, { useEffect, useState } from 'react';
import OrderDetails from '../../component/Order/OrderDetails';
import { getDetailOrder } from '../../services/userService';
import { formatOrderDate, formatOrderMoney, ORDER_STATUSES, paymentLabel } from '../../utils/orders';
import { amountToCollect, isAssigned } from './delivery';

function DeliveryDetails({ orderId }) {
    const [details, setDetails] = useState(null);
    const [error, setError] = useState('');
    const [attempt, setAttempt] = useState(0);
    useEffect(() => {
        const controller = new AbortController();
        const load = async () => {
            setError('');
            try {
                const result = await getDetailOrder(orderId, { signal: controller.signal, fresh: attempt > 0 });
                if (result?.errCode !== 0 || String(result.data?.id) !== String(orderId)) {
                    throw new Error(result?.errMessage || 'Không thể tải chi tiết đơn.');
                }
                if (!controller.signal.aborted) setDetails(result.data);
            } catch (failure) {
                if (!controller.signal.aborted) setError(failure.message);
            }
        };
        load();
        return () => controller.abort();
    }, [orderId, attempt]);

    if (error) return <div role="alert">{error} <button type="button" className="btn btn-outline-secondary" onClick={() => setAttempt(value => value + 1)}>Thử lại</button></div>;
    return details ? <OrderDetails order={details} compact /> : <p role="status">Đang tải chi tiết đơn…</p>;
}

export default function DeliveryCard({ order, userId, expanded, onExpand, children }) {
    const { shipName, shipAdress, shipPhonenumber } = order.addressUser || {};
    const phone = String(shipPhonenumber || '').replace(/[^+0-9]/g, '');
    const waiting = order.statusId === 'S4';
    const history = ['S6', 'S10'].includes(order.statusId);
    const contact = isAssigned(order, userId) && ['S5', 'S8'].includes(order.statusId);
    const amount = amountToCollect(order);
    const time = order.warehouseReceivedAt || order.deliveredAt || order.assignedAt || order.createdAt;
    const timeLabel = history ? (order.statusId === 'S10' ? 'Kho nhận' : 'Giao xong') : order.assignedAt ? 'Nhận đơn' : 'Đặt hàng';
    const status = waiting ? 'Chờ nhận' : ORDER_STATUSES[order.statusId];
    return <article className="order-card" aria-label={`Đơn giao hàng ${order.id}`}>
        <div className="order-heading">
            <h2>Đơn hàng #{order.id}</h2>
            <span className={`delivery-badge delivery-badge--${order.statusId}`}>{status}</span>
        </div>
        <div className="delivery-route">
            <div>
                {!waiting && shipName && <strong>{shipName}</strong>}
                <p className="delivery-address"><i className="ti-location-pin" aria-hidden="true" />{shipAdress || 'Chưa có địa chỉ'}</p>
                {contact && <div className="delivery-contact">
                    {phone && <a href={`tel:${phone}`}><i className="ti-mobile" aria-hidden="true" />{shipPhonenumber}</a>}
                    {shipAdress?.trim() && <a href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(shipAdress.trim())}`} target="_blank" rel="noopener noreferrer">
                        <i className="ti-location-arrow" aria-hidden="true" />Chỉ đường
                    </a>}
                </div>}
            </div>
            <div className="delivery-payment">
                {(waiting || (contact && order.statusId === 'S5')) && <>
                    {amount > 0
                        ? <><small>{waiting ? 'COD dự kiến' : 'Cần thu khi giao'}</small><strong>{formatOrderMoney(amount)}</strong></>
                        : <><strong>Không thu tiền</strong><small>{paymentLabel(order)}</small></>}
                </>}
                {time && <small>{timeLabel} · {formatOrderDate(time)}</small>}
            </div>
        </div>
        {contact && order.note && <p className="delivery-note">Lời nhắn của khách · {order.note}</p>}
        {order.lastDeliveryFailureReason && !history && !expanded && <p className="delivery-note">
            {order.statusId === 'S9' ? 'Lý do hoàn kho' : `Giao thất bại (${order.deliveryAttempts} lần)`} · {order.lastDeliveryFailureReason}
        </p>}
        <button type="button" className="delivery-expand" aria-expanded={expanded} onClick={onExpand}>
            {expanded ? 'Thu gọn' : 'Xem chi tiết'}<i className={expanded ? 'ti-angle-up' : 'ti-angle-down'} aria-hidden="true" />
        </button>
        {expanded && (!order.orderDetail
            ? <DeliveryDetails orderId={order.id} />
            : <OrderDetails order={order} compact />)}
        {children}
    </article>;
}
