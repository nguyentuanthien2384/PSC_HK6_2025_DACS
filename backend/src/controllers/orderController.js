import orderService from '../services/orderService';

const handle = work => async (req, res, next) => {
    try {
        if (!req.user) return res.status(401).json({ errCode: 401, errMessage: 'Vui lòng đăng nhập.' });
        const data = await work(req);
        return res.status(data.errCode === 403 ? 403 : 200).json(data);
    } catch (error) { return next(error); }
};
const checkout = req => ({ ...req.body, userId: req.user.id });

module.exports = {
    createNewOrder: handle(req => orderService.createNewOrder(checkout(req))),
    getAllOrders: handle(req => orderService.getAllOrders(req.query, req.user)),
    getDetailOrderById: handle(req => orderService.getDetailOrderById(req.query.id, req.user)),
    updateStatusOrder: handle(req => orderService.updateStatusOrder(req.body, req.user)),
    getAllOrdersByUser: handle(req => orderService.getAllOrdersByUser(req.user.id)),
    getAllOrdersByShipper: handle(req => orderService.getAllOrdersByShipper(req.query, req.user)),
    getAvailableOrdersForShipper: handle(req => orderService.getAvailableOrdersForShipper(req.query, req.user)),
    getActiveShippers: handle(req => orderService.getActiveShippers(req.query, req.user)),
    rateShipper: handle(req => orderService.rateShipper(req.body, req.user)),
    confirmOrder: handle(req => orderService.confirmOrder(req.body, req.user)),
    updateImageOrder: handle(req => orderService.updateImageOrder(req.body, req.user)),
    reportDeliveryFailure: handle(req => orderService.reportDeliveryFailure(req.body, req.user)),
    retryDelivery: handle(req => orderService.retryDelivery(req.body, req.user)),
    startReturnToWarehouse: handle(req => orderService.startReturnToWarehouse(req.body, req.user)),
    receiveUndeliveredReturn: handle(req => orderService.receiveUndeliveredReturn(req.body, req.user)),
    paymentOrder: handle(req => orderService.paymentOrder(checkout(req))),
    paymentOrderSuccess: handle(req => orderService.paymentOrderSuccess(checkout(req))),
    paymentOrderVnpay: handle(req => orderService.paymentOrderVnpay({ body: checkout(req), ip: req.ip, socket: req.socket, origin: req.get('Origin') })),
    paymentOrderVnpaySuccess: handle(req => orderService.paymentOrderVnpaySuccess(checkout(req))),
    paymentOrderZalopay: handle(req => orderService.paymentOrderZalopay(checkout(req), req.get('Origin'))),
    paymentOrderZalopaySuccess: handle(req => orderService.paymentOrderZalopaySuccess(checkout(req))),
    confirmOrderVnpay: handle(req => orderService.confirmOrderVnpay(req.body))
};
