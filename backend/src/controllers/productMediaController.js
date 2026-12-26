const { createProductMediaService } = require('../services/productMediaService');
const MEDIA_CACHE = 'public, max-age=31536000, s-maxage=31536000, immutable';
const MEDIA_CDN_CACHE = 'public, max-age=31536000, immutable';
function createMediaHandler(service) { return async (req, res, next) => {
    try {
        const variant = req.params.variant?.replace(/\.webp$/, '');
        const asset = await service.get(req.params.id, req.params.version, variant, req.params.type);
        if (asset.redirect) return res.set('Cache-Control', 'no-store').redirect(302, asset.redirect);
        // URLs contain the image version, so browsers and the Vercel CDN may keep them for a year.
        // Without s-maxage / CDN-Cache-Control every first visitor re-ran the DB read and sharp encode.
        res.set({ 'Content-Type': asset.contentType, 'Cache-Control': MEDIA_CACHE, 'CDN-Cache-Control': MEDIA_CDN_CACHE, 'Vercel-CDN-Cache-Control': MEDIA_CDN_CACHE, ETag: asset.etag, 'X-Content-Type-Options': 'nosniff' });
        if (req.fresh) return res.status(304).end();
        return res.send(asset.body);
    } catch (error) {
        if (error.status) { res.set('Cache-Control', 'no-store'); if (error.status === 503) res.set('Retry-After', '2'); }
        next(error);
    }
}; }
let handler;
module.exports = (req, res, next) => {
    if (!handler) handler = createMediaHandler(createProductMediaService(require('../models')));
    return handler(req, res, next);
};
module.exports.createMediaHandler = createMediaHandler;
module.exports.MEDIA_CACHE = MEDIA_CACHE;
