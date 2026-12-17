const db = require('../models');
const service = require('../services/notificationService').createNotificationService(db);
const action = name => async (req, res, next) => {
    try {
        const result = await service[name](name === 'list' ? req.query : req.body, req.user);
        // Clients open a socket for instant updates only where the server runs Socket.IO (not on Vercel).
        const body = name === 'list' && result.errCode === 0 ? { ...result, socketAvailable: Boolean(req.app?.get?.('io')) } : result;
        res.status(result.errCode === 401 ? 401 : 200).json(body);
    }
    catch (error) { next(error); }
};
module.exports = { list: action('list'), read: action('read'), readAll: action('readAll') };
