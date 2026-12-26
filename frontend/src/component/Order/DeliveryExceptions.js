import React, { useEffect, useRef, useState } from 'react';
import { reportDeliveryFailure, retryDelivery, startReturnToWarehouse, receiveUndeliveredReturn } from '../../services/orderOperationsService';
import { ReasonForm, WarehouseReceiptForm } from './WorkflowForms';

export default function DeliveryExceptions(props) {
    return <DeliveryExceptionsForOrder key={`${props.order.id}-${props.order.statusId}-${props.admin ? 'admin' : 'shipper'}`} {...props} />;
}

function DeliveryExceptionsForOrder({ order, admin = false, onUpdated, disabled = false, onActionStart, onActionEnd,
    maxDeliveryAttempts, activeAction, onActionChange }) {
    const [localAction, setLocalAction] = useState('');
    const action = activeAction ?? localAction;
    const setAction = onActionChange || setLocalAction;
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const mounted = useRef(true);
    const pending = useRef(false);
    useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
    const internal = !order.shipment && (!order.deliveryProvider || order.deliveryProvider === 'internal');
    if (!internal || !['S5', 'S8', 'S9'].includes(order.statusId) || !order.shipperId) return null;
    const perform = async operation => {
        if (pending.current || disabled || onActionStart?.() === false) return;
        pending.current = true;
        setBusy(true); setError('');
        try {
            const response = await operation();
            if (response?.errCode !== 0) throw new Error(response?.errMessage || 'Không thể cập nhật giao hàng.');
            if (!mounted.current) return;
            setAction(''); await onUpdated?.(response.data);
        } catch (failure) { if (mounted.current) setError(failure.message); }
        finally { pending.current = false; if (mounted.current) setBusy(false); onActionEnd?.(); }
    };
    const blocked = busy || disabled;
    const retryLimitReached = maxDeliveryAttempts > 0 && Number(order.deliveryAttempts) >= maxDeliveryAttempts;
    return <section className="order-section" aria-label="Xử lý giao hàng">
        {order.statusId === 'S8' && <p>{retryLimitReached
            ? `Đã giao thất bại ${order.deliveryAttempts} lần. Vui lòng đưa hàng về kho.`
            : 'Liên hệ khách để giao lại hoặc đưa hàng về kho.'}
            {Number(order.isPaymentOnlien) !== 1 && ' Với đơn này, tiền COD chưa được ghi nhận đã thu.'}</p>}
        {order.statusId === 'S9' && <p>Hàng đang được đưa về cửa hàng. Quản trị sẽ xác nhận khi kho nhận hàng thực tế.</p>}
        {error && <p role="alert" className="text-danger">{error}</p>}
        <div className="order-actions">
            {order.statusId === 'S5' && <button className="btn btn-outline-danger" type="button" disabled={blocked} onClick={() => setAction('fail')}>Báo giao không thành công</button>}
            {order.statusId === 'S8' && !retryLimitReached && <button className="btn btn-outline-success" type="button" disabled={blocked} onClick={() => setAction('retry')}>Giao lại đơn hàng</button>}
            {order.statusId === 'S8' && <button className="btn btn-outline-danger" type="button" disabled={blocked} onClick={() => setAction('return')}>Đưa hàng về kho</button>}
            {admin && order.statusId === 'S9' && <button className="btn btn-success" type="button" disabled={blocked} onClick={() => setAction('receive')}>Kiểm nhận đơn giao thất bại</button>}
        </div>
        {action === 'fail' && <ReasonForm title="Giao hàng không thành công" label="Lý do giao thất bại" submitLabel="Ghi nhận giao thất bại" busy={blocked} onClose={() => setAction('')} onSubmit={({ reason }) => perform(() => reportDeliveryFailure({ orderId: order.id, reason }))} />}
        {action === 'return' && <ReasonForm title="Đưa đơn hàng về kho" label="Lý do hoàn về kho" submitLabel="Xác nhận đưa về kho" busy={blocked} onClose={() => setAction('')} onSubmit={({ reason }) => perform(() => startReturnToWarehouse({ orderId: order.id, reason }))} />}
        {action === 'retry' && !retryLimitReached && <div className="order-action-form"><p>Xác nhận đã liên hệ khách và sẵn sàng giao lại đơn #{order.id}?</p><div className="order-actions"><button className="btn btn-success" type="button" disabled={blocked} onClick={() => perform(() => retryDelivery({ orderId: order.id }))}>{busy ? 'Đang cập nhật…' : 'Xác nhận bắt đầu giao lại'}</button><button className="btn btn-outline-secondary" type="button" disabled={blocked} onClick={() => setAction('')}>Quay lại</button></div></div>}
        {action === 'receive' && <WarehouseReceiptForm busy={blocked} onClose={() => setAction('')} onSubmit={data => perform(() => receiveUndeliveredReturn({ orderId: order.id, ...data }))} />}
    </section>;
}
