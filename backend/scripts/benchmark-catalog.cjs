// Read-only listing requests. Image bytes are measured separately from lightweight JSON.
// On Vercel, cdn shows x-vercel-cache (MISS on the first call, HIT/STALE once the CDN keeps the response).
// Example: BENCHMARK_API_URL=https://nopiko.vercel.app npm --prefix backend run benchmark:catalog
const { performance } = require('node:perf_hooks');
const zlib = require('node:zlib');
const base = (process.env.BENCHMARK_API_URL || 'http://127.0.0.1:6969').replace(/\/$/, '');
const endpoints = [
    ['shop6', '/api/get-all-product-user?limit=6&offset=0'],
    ['shop12', '/api/get-all-product-user?limit=12&offset=0'],
    ['featured6', '/api/get-product-feature?limit=6'],
    ['new8', '/api/get-product-new?limit=8'],
    ['banner6', '/api/get-all-banner?limit=6&offset=0'],
    ['blog3', '/api/get-new-blog?limit=3'],
    // The detail id is taken from the first product of the shop listing.
    ['detail', state => state.productId && `/api/get-detail-product-by-id?id=${state.productId}`],
];
function images(value, found = new Set()) {
    if (!value || typeof value !== 'object') return found;
    for (const [key, item] of Object.entries(value)) {
        if (key === 'image' && typeof item === 'string' && item.startsWith('/api/media/')) found.add(item);
        else if (item && typeof item === 'object') images(item, found);
    }
    return found;
}
(async () => {
    const state = {};
    for (const [name, target] of endpoints) {
        const endpoint = typeof target === 'function' ? target(state) : target;
        if (!endpoint) continue;
        const start = performance.now();
        const response = await fetch(base + endpoint);
        const buffer = Buffer.from(await response.arrayBuffer());
        const elapsed = performance.now() - start;
        const body = JSON.parse(buffer);
        if (!response.ok || body.errCode !== 0) throw new Error(`${name} failed: HTTP ${response.status}`);
        if (name === 'shop12') state.productId = body.data?.[0]?.id;
        let imageBytes = 0, imageCount = 0, notModified = 0, imageMs = 0;
        const imageCache = new Set();
        for (const image of images(body)) {
            const imageStart = performance.now();
            const imageResponse = await fetch(new URL(image, base));
            imageMs = Math.max(imageMs, performance.now() - imageStart);
            imageCache.add(imageResponse.headers.get('x-vercel-cache') || 'local');
            if (!imageResponse.ok) throw new Error(`${name} image failed: HTTP ${imageResponse.status}`);
            imageBytes += (await imageResponse.arrayBuffer()).byteLength; imageCount++;
            const cached = await fetch(new URL(image, base), { headers: { 'If-None-Match': imageResponse.headers.get('etag'), 'Cache-Control': 'max-age=0' } });
            if (cached.status === 304) notModified++;
        }
        console.log(JSON.stringify({ name, jsonBytes: buffer.length, jsonGzipBytes: zlib.gzipSync(buffer).length,
            apiMs: Number(elapsed.toFixed(1)), cdn: response.headers.get('x-vercel-cache') || 'local', cacheControl: response.headers.get('cache-control'),
            uniqueImages: imageCount, coldImageBytes: imageBytes, slowestImageMs: Number(imageMs.toFixed(1)), imageCdn: [...imageCache].join(','), cached304: notModified }));
    }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
