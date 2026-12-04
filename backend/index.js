// Vercel exports the HTTP app. The local server also runs Socket.IO and timers.
require('./src/config/env');
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    throw new Error('JWT_SECRET must have at least 32 characters.');
}
require('@babel/register')({
    cache: false,
    babelrc: false,
    configFile: false,
    presets: [[require.resolve('@babel/preset-env'), { targets: { node: '22' } }]],
});

const { timingSafeEqual } = require('node:crypto');
const express = require('express');
const { createApp } = require('./src/app');
const db = require('./src/models');

const app = express();
app.disable('x-powered-by');
app.get('/api/cron/reconcile', async (req, res) => {
    res.set('Cache-Control', 'no-store');
    const secret = process.env.CRON_SECRET || '';
    const received = Buffer.from(req.get('Authorization') || '');
    const expected = Buffer.from(`Bearer ${secret}`);
    if (secret.length < 32 || received.length !== expected.length || !timingSafeEqual(received, expected)) {
        return res.status(401).json({ errCode: 401 });
    }

    try {
        const payment = await require('./src/services/paymentGatewayService').gateway().runReconciliationBatch();
        await require('./src/services/shippingProviderService').createShippingProviderService(db).runSyncBatch();
        return res.json({ errCode: 0, payment });
    } catch (error) {
        console.error('Scheduled reconciliation failed:', error.name);
        return res.status(500).json({ errCode: 500, errMessage: 'Scheduled reconciliation failed.' });
    }
});
app.use(createApp());

module.exports = app;
