import axios from '../axios';

export const getPaymentReconciliation = ({ limit = 50, offset = 0, provider } = {}) => axios.get('/api/payments/reconciliation', { params: { limit, offset, provider } });
export const reconcilePayment = sessionId => axios.post('/api/payments/reconcile', { sessionId });
export const getPaymentRefunds = ({ limit = 50, offset = 0, provider } = {}) => axios.get('/api/payments/refunds', { params: { limit, offset, provider } });
export const retryPaymentRefund = id => axios.post(`/api/payments/refunds/${id}/retry`, {});
export const refundPaymentSession = data => axios.post('/api/payments/refund-session', data);
