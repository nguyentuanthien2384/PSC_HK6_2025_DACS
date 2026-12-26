import React, { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import { assignShippingOrder, completeShippingOrder, getAvailableShippingOrders, getShipperOrders } from '../../services/shippingService';
import DeliveryCard from './DeliveryCard';
import { amountToCollect, isAssigned, isInternal, matchesOrder, normalizeSearch } from './delivery';
import { ShipperRating } from '../../component/Order/OrderForms';
import DeliveryExceptions from '../../component/Order/DeliveryExceptions';
import { formatOrderMoney, mergeOrderUpdate } from '../../utils/orders';
import { getUser } from '../../utils/token';
import useRefreshOnReturn from '../../hooks/useRefreshOnReturn';
import '../../component/Order/OrderWorkflow.scss';
import './ShipperPage.scss';

const tabs = { available: 'Đơn chờ nhận', working: 'Đơn của tôi', history: 'Lịch sử giao hàng' };
const activeLists = ['working', 'available'];
const allLists = Object.keys(tabs);
const workFilters = { S5: 'Đang giao', S8: 'Giao thất bại', S9: 'Đang hoàn kho' };
const historyFilters = { S6: 'Đã giao', S10: 'Đã hoàn kho' };
const pageSize = 12;

// Leave space for base64 encoding and the rest of the JSON request.
async function fitDeliveryPhoto(source) {
    if (source.length < 4 * 1024 * 1024) return source;
    const photo = new Image();
    photo.src = source;
    await photo.decode();
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 1600 / Math.max(photo.naturalWidth, photo.naturalHeight));
    canvas.width = Math.max(1, Math.round(photo.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(photo.naturalHeight * scale));
    const context = canvas.getContext('2d');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(photo, 0, 0, canvas.width, canvas.height);
    const result = canvas.toDataURL('image/jpeg', 0.85);
    if (!result.startsWith('data:image/jpeg') || result.length >= 4 * 1024 * 1024) throw new Error();
    return result;
}

export function DeliveryForm({ order, busy, onSubmit, onClose }) {
    const [image, setImage] = useState('');
    const [error, setError] = useState('');
    const [reading, setReading] = useState(false);
    const fileInput = useRef(null);
    const amount = amountToCollect(order);
    const selection = useRef(0);
    const selectImage = (event) => {
        const current = ++selection.current;
        const file = event.target.files?.[0];
        setImage(''); setError('');
        if (!file) { setReading(false); return; }
        if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type) || file.size > 5 * 1024 * 1024) {
            setError('Chọn ảnh PNG, JPEG, WebP hoặc GIF tối đa 5 MB.'); setReading(false); event.target.value = ''; return;
        }
        setReading(true);
        const reader = new FileReader();
        reader.onload = async () => {
            try {
                const photo = await fitDeliveryPhoto(reader.result);
                if (current === selection.current) setImage(photo);
            } catch {
                if (current === selection.current) setError('Không thể xử lý ảnh này. Hãy chọn ảnh khác hoặc ảnh nhỏ hơn.');
            } finally {
                if (current === selection.current) setReading(false);
            }
        };
        reader.onerror = () => { if (current === selection.current) { setError('Không thể đọc ảnh. Vui lòng chọn lại.'); setReading(false); } };
        reader.readAsDataURL(file);
    };
    const clearImage = () => {
        selection.current += 1;
        fileInput.current.value = '';
        setImage(''); setError(''); setReading(false);
    };
    useEffect(() => { const selections = selection; return () => { selections.current += 1; }; }, []);
    return <form className="order-action-form delivery-form" onSubmit={event => { event.preventDefault(); if (!busy && !reading && !error) onSubmit(image); }}>
        <h3 className="h5">Xác nhận giao đơn #{order.id}</h3>
        <p>{amount > 0
            ? <>Chỉ xác nhận khi khách đã nhận đủ hàng và bạn đã thu <strong>{formatOrderMoney(amount)}</strong>.</>
            : 'Chỉ xác nhận khi khách đã nhận đủ hàng. Không thu thêm tiền.'}</p>
        <label>Ảnh giao hàng (không bắt buộc)<input ref={fileInput} type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={selectImage} disabled={busy} /></label>
        <small>Ảnh PNG, JPEG, WebP hoặc GIF, tối đa 5 MB.</small>
        {reading && <p role="status">Đang đọc ảnh…</p>}
        {image && <img className="delivery-proof" src={image} alt="Ảnh giao hàng đã chọn" />}
        {error && <p role="alert" className="text-danger">{error}</p>}
        {(image || error || reading) && <button type="button" className="delivery-expand" disabled={busy} onClick={clearImage}>Bỏ ảnh</button>}
        <div className="order-actions mt-3"><button type="submit" className="btn btn-success" disabled={busy || reading || Boolean(error)}>{busy ? 'Đang cập nhật…' : 'Đã giao thành công'}</button><button type="button" className="btn btn-outline-secondary" onClick={onClose} disabled={busy}>Quay lại</button></div>
    </form>;
}

export default function ShipperPage() {
    const userId = getUser()?.id;
    const [tab, setTab] = useState('working');
    const [data, setData] = useState({ available: [], working: [], history: [] });
    const [summary, setSummary] = useState(null);
    const [loading, setLoading] = useState({ available: true, working: true, history: false });
    const [loaded, setLoaded] = useState({ available: false, working: false, history: false });
    const [errors, setErrors] = useState({ available: '', working: '', history: '' });
    const [actionError, setActionError] = useState('');
    const [busyId, setBusyId] = useState(null);
    const [action, setAction] = useState(null);
    const [filter, setFilter] = useState('');
    const [maxDeliveryAttempts, setMaxDeliveryAttempts] = useState(null);
    const [expanded, setExpanded] = useState(null);
    const [keyword, setKeyword] = useState('');
    const [visibleCount, setVisibleCount] = useState(pageSize);
    useEffect(() => { setVisibleCount(pageSize); }, [keyword, filter, tab]);
    const request = useRef({ available: 0, working: 0, history: 0 });
    const controllers = useRef({});
    const mounted = useRef(true);
    const actionPending = useRef(false);

    const loadOrders = useCallback(async ({ fresh = false, keys = activeLists } = {}) => {
        await Promise.all(keys.map(async key => {
            const current = ++request.current[key];
            controllers.current[key]?.abort();
            const controller = new AbortController();
            controllers.current[key] = controller;
            setLoading(previous => ({ ...previous, [key]: true }));
            setErrors(previous => ({ ...previous, [key]: '' }));
            try {
                const options = { signal: controller.signal, fresh };
                const response = await (key === 'available' ? getAvailableShippingOrders(options) : getShipperOrders(key, options));
                if (response?.errCode !== 0) throw new Error(response?.errMessage || 'Không thể tải đơn giao hàng.');
                if (!mounted.current || current !== request.current[key]) return;
                setData(previous => ({ ...previous, [key]: response.data || [] }));
                setLoaded(previous => ({ ...previous, [key]: true }));
                if (key === 'working') {
                    setSummary(response.summary);
                    setMaxDeliveryAttempts(response.maxDeliveryAttempts);
                }
            } catch (failure) {
                if (mounted.current && current === request.current[key] && failure.code !== 'ERR_CANCELED') {
                    setErrors(previous => ({ ...previous, [key]: failure.message }));
                }
            } finally {
                if (mounted.current && current === request.current[key]) {
                    controllers.current[key] = null;
                    setLoading(previous => ({ ...previous, [key]: false }));
                }
            }
        }));
    }, []);
    useEffect(() => {
        mounted.current = true;
        const requests = request.current;
        const activeControllers = controllers.current;
        loadOrders();
        return () => {
            mounted.current = false;
            allLists.forEach(key => { requests[key] += 1; activeControllers[key]?.abort(); });
        };
    }, [loadOrders, userId]);
    const refresh = () => loadOrders({ fresh: true, keys: tab === 'history' ? allLists : activeLists });
    useRefreshOnReturn(refresh, !loading[tab] && !busyId);

    const cancelReads = () => {
        allLists.forEach(key => { request.current[key] += 1; controllers.current[key]?.abort(); });
        setLoading({ available: false, working: false, history: false });
    };
    const applyUpdate = (updated, original) => {
        if (!updated || !updated.statusId || String(updated.id) !== String(original?.id || updated.id)) return;
        const previousOrder = original || Object.values(data).flat().find(order => String(order.id) === String(updated.id));
        if (!previousOrder) return;
        // Keep the already loaded products/address; the mutation returns order columns only.
        const nextOrder = mergeOrderUpdate(previousOrder, updated);
        let destination;
        if (nextOrder.statusId === 'S4' && !nextOrder.shipperId) destination = 'available';
        if (String(nextOrder.shipperId) === String(userId)) {
            if (['S5', 'S8', 'S9'].includes(nextOrder.statusId)) destination = 'working';
            if (['S6', 'S10'].includes(nextOrder.statusId)) destination = 'history';
        }
        setData(previous => Object.fromEntries(Object.entries(previous).map(([key, orders]) => {
            const existing = orders.findIndex(order => String(order.id) === String(nextOrder.id));
            const remaining = orders.filter(order => String(order.id) !== String(nextOrder.id));
            if (key === destination) remaining.splice(existing < 0 ? 0 : existing, 0, nextOrder);
            return [key, remaining];
        })));
        if (destination) setLoaded(previous => ({ ...previous, [destination]: true }));
        setSummary(previous => previous && ({ ...previous,
            working: Math.max(0, Number(previous.working) + Number(nextOrder.statusId === 'S5') - Number(previousOrder.statusId === 'S5')),
            done: Math.max(0, Number(previous.done) + Number(nextOrder.statusId === 'S6') - Number(previousOrder.statusId === 'S6')),
        }));
    };
    const exceptionUpdated = updated => {
        cancelReads();
        applyUpdate(updated);
        setFilter('');
        setAction(null);
        loadOrders({ fresh: true });
    };
    const startException = id => {
        if (actionPending.current) return false;
        actionPending.current = true;
        cancelReads();
        setBusyId(id); setActionError('');
        return true;
    };
    const finishException = () => {
        actionPending.current = false;
        if (mounted.current) setBusyId(null);
    };

    const perform = async (order, operation, message, nextTab) => {
        if (actionPending.current) return;
        actionPending.current = true;
        cancelReads();
        setBusyId(order.id); setActionError('');
        try {
            const response = await operation();
            if (response?.errCode !== 0) throw new Error(response?.errMessage || 'Không thể cập nhật giao hàng.');
            if (!mounted.current) return;
            applyUpdate(response.data, order);
            toast.success(message);
            setAction(null); setFilter('');
            setTab(nextTab); setKeyword(''); setExpanded(null);
            loadOrders({ fresh: true, keys: nextTab === 'history' ? allLists : activeLists });
        } catch (failure) {
            if (mounted.current) { setActionError(failure.message); loadOrders({ fresh: true }); }
        } finally { actionPending.current = false; if (mounted.current) setBusyId(null); }
    };
    const changeTab = value => {
        if (value === tab || busyId) return;
        setTab(value); setExpanded(null); setAction(null);
        setKeyword(''); setFilter(''); setActionError('');
        if (value === 'history' || (!loaded[value] && !loading[value] && !errors[value])) {
            loadOrders({ keys: [value], fresh: true });
        }
    };
    const navigateTabs = event => {
        const index = allLists.indexOf(tab);
        const target = { ArrowLeft: (index + allLists.length - 1) % allLists.length,
            ArrowRight: (index + 1) % allLists.length, Home: 0, End: allLists.length - 1 }[event.key];
        if (target === undefined) return;
        event.preventDefault();
        changeTab(allLists[target]);
        event.currentTarget.children[target].focus();
    };
    const search = normalizeSearch(keyword);
    const orders = data[tab].filter(order => (!filter || order.statusId === filter) && matchesOrder(order, search));
    const filters = tab === 'working' ? workFilters : tab === 'history' ? historyFilters : null;
    const error = errors[tab];
    const busy = Boolean(busyId);
    const cod = data.working.reduce((sum, order) => sum + (isAssigned(order, userId) ? amountToCollect(order) : 0), 0);
    const failed = data.working.filter(order => order.statusId === 'S8').length;
    const pending = errors.working ? '—' : '…';
    const resetFilter = () => { setFilter(''); setKeyword(''); };
    return <main className="container order-workflow shipper-page">
        <div className="order-heading">
            <h1>Công việc giao hàng</h1>
            <button type="button" className="btn btn-outline-success" onClick={refresh} disabled={loading[tab] || busy}>
                <i className="ti-reload" aria-hidden="true" /> Làm mới
            </button>
        </div>
        <div className="delivery-summary" aria-label="Tổng quan giao hàng">
            <div><i className="ti-truck" aria-hidden="true" />Đang giao<strong>{summary?.working ?? pending}</strong></div>
            <div><i className="ti-wallet" aria-hidden="true" />COD cần thu<strong>{loaded.working ? formatOrderMoney(cod) : pending}</strong></div>
            <div><i className="ti-check-box" aria-hidden="true" />Đã giao<strong>{summary?.done ?? pending}</strong></div>
            <div><i className="ti-star" aria-hidden="true" />Đánh giá{summary?.ratingCount > 0 && ` (${summary.ratingCount})`}
                <strong>{summary ? Number(summary.ratingCount) ? `${Number(summary.ratingAverage).toFixed(1)}/5` : 'Chưa có' : pending}</strong>
            </div>
        </div>
        <div role="tablist" className="delivery-tabs" aria-label="Danh sách giao hàng" onKeyDown={navigateTabs}>
            {Object.entries(tabs).map(([value, label]) => <button type="button" role="tab" id={`shipping-tab-${value}`}
                aria-controls="shipping-orders" aria-selected={tab === value} tabIndex={tab === value ? 0 : -1}
                key={value} aria-label={value === 'history' ? label : undefined} disabled={busy} onClick={() => changeTab(value)}>
                {value === 'history' ? <>Lịch sử<span className="delivery-tab-suffix"> giao hàng</span></>
                    : <>{label}{loaded[value] && <span className="delivery-count">{data[value].length}</span>}</>}
            </button>)}
        </div>
        <div className="delivery-filters">
            <label><i className="ti-search" aria-hidden="true" />
                <input type="search" aria-label="Tìm đơn giao hàng" value={keyword} disabled={busy}
                    onChange={event => setKeyword(event.target.value)}
                    placeholder={tab === 'available' ? 'Mã đơn hoặc địa chỉ' : 'Mã đơn, tên, điện thoại, địa chỉ'} />
            </label>
            {filters && <select aria-label="Lọc theo trạng thái" disabled={busy} value={filter} onChange={event => setFilter(event.target.value)}>
                <option value="">Tất cả trạng thái</option>
                {Object.entries(filters).map(([value, label]) => <option key={value} value={value}>
                    {label} ({data[tab].filter(order => order.statusId === value).length})
                </option>)}
            </select>}
        </div>
        {tab === 'working' && failed > 0 && !filter && !search && <button type="button" className="delivery-alert" disabled={busy} onClick={() => setFilter('S8')}>
            <i className="ti-alert" aria-hidden="true" /> {failed} đơn giao thất bại cần xử lý <i className="ti-angle-right" aria-hidden="true" />
        </button>}
        <p className="delivery-progress" role="status">{loading[tab] ? loaded[tab] ? 'Đang cập nhật đơn giao hàng…' : 'Đang tải đơn giao hàng…' : ''}</p>
        {error && <div role="alert" className="order-status-message">
            <p>{error}</p>{loaded[tab] && <p>Đang hiển thị dữ liệu lần tải gần nhất.</p>}
            <button type="button" className="btn btn-outline-success" disabled={busy} onClick={refresh}>Thử lại</button>
        </div>}
        {actionError && <p role="alert" className="text-danger">{actionError}</p>}
        <div role="tabpanel" id="shipping-orders" aria-labelledby={`shipping-tab-${tab}`} aria-busy={loading[tab]}>
            {loaded[tab] && !loading[tab] && !error && !orders.length && <div className="order-status-message">
                {search || filter ? <><p>Không có đơn giao hàng phù hợp.</p><button type="button" className="btn btn-outline-success" onClick={resetFilter}>Xóa bộ lọc</button></>
                    : tab === 'available' ? 'Chưa có đơn hàng chờ nhận. Đơn sẽ xuất hiện sau khi cửa hàng xác nhận.'
                    : tab === 'working' ? <><p>Bạn chưa có đơn đang giao.</p><button type="button" className="btn btn-outline-success" onClick={() => changeTab('available')}>Xem đơn chờ nhận</button></>
                    : 'Bạn chưa có đơn đã giao hoặc đã hoàn kho.'}
            </div>}
            {orders.slice(0, visibleCount).map(order => {
                const assigned = tab === 'working' && isAssigned(order, userId);
                const claimable = tab === 'available' && order.statusId === 'S4' && !Number(order.shipperId) && isInternal(order);
                const deliverable = assigned && order.statusId === 'S5';
                const currentAction = action?.id === order.id && action.status === order.statusId ? action.type : '';
                const openAction = type => {
                    setAction(type ? { id: order.id, status: order.statusId, type } : null);
                    setActionError('');
                };
                return <DeliveryCard key={order.id} order={order} userId={userId} expanded={expanded === order.id}
                    onExpand={() => setExpanded(expanded === order.id ? null : order.id)}>
                    {claimable && <button type="button" className="btn btn-success" disabled={busy} onClick={() => openAction('claim')}>Nhận giao đơn</button>}
                    {claimable && currentAction === 'claim' && <div className="order-action-form">
                        <p>Nhận giao đơn #{order.id} đến {order.addressUser?.shipAdress}?</p>
                        <div className="order-actions">
                            <button type="button" className="btn btn-success" disabled={busy}
                                onClick={() => perform(order, () => assignShippingOrder(order.id), 'Đã nhận giao đơn hàng.', 'working')}>
                                {busyId === order.id ? 'Đang nhận…' : 'Xác nhận nhận đơn'}
                            </button>
                            <button type="button" className="btn btn-outline-secondary" disabled={busy} onClick={() => openAction('')}>Quay lại</button>
                        </div>
                    </div>}
                    {deliverable && <button type="button" className="btn btn-success" disabled={busy} onClick={() => openAction('complete')}>Xác nhận giao hàng</button>}
                    {deliverable && currentAction === 'complete' && <DeliveryForm order={order} busy={busy} onClose={() => openAction('')}
                        onSubmit={image => perform(order, () => completeShippingOrder(order.id, image), 'Đã giao hàng thành công.', 'history')} />}
                    {assigned && <DeliveryExceptions order={order} onUpdated={exceptionUpdated} disabled={busy}
                        maxDeliveryAttempts={maxDeliveryAttempts} activeAction={currentAction} onActionChange={openAction}
                        onActionStart={() => startException(order.id)} onActionEnd={finishException} />}
                    {tab === 'history' && order.statusId === 'S6' && <ShipperRating order={order} />}
                </DeliveryCard>;
            })}
            {orders.length > visibleCount && <button className="btn btn-outline-success" type="button"
                onClick={() => setVisibleCount(count => count + pageSize)}>Xem thêm đơn ({orders.length - visibleCount} còn lại)</button>}
        </div>
    </main>;
}
