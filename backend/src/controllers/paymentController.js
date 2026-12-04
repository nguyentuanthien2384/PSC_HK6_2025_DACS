const { gateway } = require('../services/paymentGatewayService');
const authenticated = work => async (req, res, next) => {
    try {
        if (!req.user) return res.status(401).json({ errCode: 401, errMessage: 'Vui lòng đăng nhập.' });
        const result = await work(req);
        return res.status(result.errCode === 403 ? 403 : 200).json(result);
    } catch (error) { next(error); }
};
module.exports = {
    vnpayIpn: async (req, res) => res.status(200).json(await gateway().vnpayIpn(req.query)),
    getPaymentMethods: (_req, res) => res.set('Cache-Control', 'no-store').json({ errCode: 0, data: gateway().paymentMethods() }),
    zalopayCallback: async (req, res) => res.status(200).json(await gateway().zalopayCallback(req.body)),
    getReconciliation: authenticated(req => gateway().getReconciliation(req.query, req.user)),
    reconcileSession: authenticated(req => gateway().reconcileSession(req.body.sessionId, req.user)),
    getRefunds: authenticated(req => gateway().getRefunds(req.query, req.user)),
    refundSession: authenticated(req => gateway().refundSession(req.body, req.user)),
    retryRefund: authenticated(req => gateway().retryRefund(req.params.id, req.user))
};
