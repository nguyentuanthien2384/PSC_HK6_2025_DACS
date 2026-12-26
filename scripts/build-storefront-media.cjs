const fs = require('node:fs/promises');
const path = require('node:path');
const { createImageRenderer } = require('../backend/src/services/productMediaService');
const { productImageUrl, contentImageUrl, imageDigest } = require('../backend/src/utils/productImage');

// Limit both the work per deployment and the number of image blobs held in memory.
// Only active, public media belongs in the static output. Other versions use Express.
const sources = [
    {
        variants: ['banner'], limit: 6,
        url: row => contentImageUrl(row, 'banner'),
        sql: `SELECT id, imageVersion, image FROM Banners
              WHERE statusId = 'S1' AND id > ? ORDER BY id LIMIT ?`,
    },
    {
        variants: ['card', 'detail'], limit: 128,
        url: productImageUrl,
        sql: `SELECT i.id, i.imageVersion, i.image FROM Productimages i
              JOIN Productdetails d ON d.id = i.productdetailId
              JOIN Products p ON p.id = d.productId
              WHERE p.statusId = 'S1' AND i.id > ? ORDER BY i.id LIMIT ?`,
    },
];

async function writeStorefrontMedia(db, buildDir) {
    const render = createImageRenderer();
    let written = 0;
    for (const source of sources) {
        let lastId = 0;
        for (let remaining = source.limit; remaining > 0;) {
            const size = Math.min(8, remaining);
            const [rows] = await db.query({ sql: source.sql, timeout: 10000 }, [lastId, size]);
            if (!rows.length) break;
            for (const row of rows) {
                if (!row.image || imageDigest(row.image) !== row.imageVersion) continue;
                for (const variant of source.variants) {
                    const url = source.url(row, variant);
                    if (!url.endsWith('.webp')) continue;
                    const file = path.join(buildDir, url);
                    const body = await render(row.image, variant).catch(() => null);
                    if (!body) continue;
                    await fs.mkdir(path.dirname(file), { recursive: true });
                    await fs.writeFile(file, body);
                    written++;
                }
            }
            if (rows.length < size) break;
            lastId = rows.at(-1).id;
            remaining -= rows.length;
        }
    }
    return written;
}

async function buildStorefrontMedia(buildDir) {
    const mysql = require('mysql2/promise');
    const { host, port, username, password, database, dialectOptions } = require('../backend/src/config/config').production;
    const db = await mysql.createConnection({ host, port, user: username, password, database, ...dialectOptions, connectTimeout: 8000 });
    try {
        const written = await writeStorefrontMedia(db, buildDir);
        console.log(`Prepared ${written} static storefront images.`);
    } finally {
        await db.end();
    }
}

module.exports = { buildStorefrontMedia, writeStorefrontMedia };
