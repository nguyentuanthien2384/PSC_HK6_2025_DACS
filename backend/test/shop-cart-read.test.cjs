const assert = require('node:assert/strict');
const test = require('node:test');
const Module = require('node:module');
const path = require('node:path');
const babel = require('@babel/core');
const { Op } = require('sequelize');

const filename = path.resolve(__dirname, '../src/services/shopCartService.js');
const { code } = babel.transformFileSync(filename, {
    babelrc: false, configFile: false,
    presets: [[require.resolve('@babel/preset-env'), { targets: { node: 'current' } }]],
});
function loadService(db) {
    const loaded = new Module(filename, module);
    loaded.filename = filename;
    loaded.paths = Module._nodeModulePaths(path.dirname(filename));
    const load = loaded.require.bind(loaded);
    loaded.require = name => name === '../models/index' ? db : load(name);
    loaded._compile(code, filename);
    return loaded.exports;
}

function fixture(sizeCount) {
    const sizes = Array.from({ length: sizeCount }, (_, i) => ({ id: i + 11, productdetailId: 21, sizeData: { value: 'M' } }));
    const reads = [];
    const model = (name, rows) => ({
        async findAll(query) {
            reads.push({ name, query });
            const attributes = Array.isArray(query.attributes) ? query.attributes.map(field => Array.isArray(field) ? field[1] : field) : null;
            return rows.map(row => Object.fromEntries(Object.entries(row).filter(([key]) =>
                attributes ? attributes.includes(key) : !query.attributes?.exclude?.includes(key))));
        },
    });
    const db = {
        Allcode: {},
        ShopCart: model('cart', sizes.map(size => ({ id: size.id + 40, userId: 7, productdetailsizeId: size.id, quantity: 1, statusId: 0 }))),
        ProductDetailSize: model('size', sizes),
        ProductDetail: model('detail', [{ id: 21, productId: 41, description: 'long text', nameDetail: 'Blue', discountPrice: '24000' }]),
        Product: model('product', [{ id: 41, name: 'Shirt', statusId: 'S1', contentHTML: 'long HTML', contentMarkdown: 'long Markdown' }]),
        ProductImage: model('image', [{ id: 31, productdetailId: 21, imageVersion: 'a'.repeat(64), image: Buffer.alloc(16_384) }]),
        ReceiptDetail: model('receipt', sizes.map(size => ({ productDetailSizeId: size.id, quantity: '7' }))),
        OrderDetail: model('sale', [{ productId: 11, orderId: 1, quantity: '2' }, { productId: 11, orderId: 2, quantity: '10' }]),
        OrderProduct: model('active order', [{ id: 1 }]),
        PaymentSession: model('reservation', [{ checkoutData: '{"lines":[{"productId":11,"quantity":1}]}' }]),
        InventoryAdjustment: model('return', [{ productDetailSizeId: 11, quantity: '1' }]),
        StockMovement: model('adjustment', [{ productDetailSizeId: 11, quantity: '-1' }]),
    };
    return { db, reads };
}

test('cart uses the same number of reads for one or thirty lines and sends cacheable image URLs', async () => {
    for (const sizeCount of [1, 30]) {
        const { db, reads } = fixture(sizeCount);
        const response = await loadService(db).getAllShopCartByUserId(7);
        assert.equal(response.errCode, 0);
        assert.equal(response.data.length, sizeCount);
        assert.equal(reads.length, 11);
        assert.deepEqual(reads[0].query.where, { userId: 7, statusId: 0 });
        assert.equal(reads.find(({ name }) => name === 'size').query.where.id[Op.in].length, sizeCount);
        assert.deepEqual(reads.find(({ name }) => name === 'detail').query.where.id[Op.in], [21]);
        assert.equal(reads.find(({ name }) => name === 'image').query.attributes.includes('image'), false);
        const [line] = response.data;
        assert.equal(line.productdetailsizeData.stock, 4);
        assert.equal(line.available, true);
        assert.equal(line.productDetail.discountPrice, '24000');
        assert.equal(line.productDetail.description, undefined);
        assert.equal(line.productData.contentHTML, undefined);
        assert.equal(line.productDetailImage[0].image, '/api/media/product-images/31/' + 'a'.repeat(64) + '/card');
    }
});

test('empty carts avoid relation reads and archived products stay removable', async () => {
    const empty = fixture(0);
    assert.deepEqual(await loadService(empty.db).getAllShopCartByUserId(7), { errCode: 0, data: [] });
    assert.equal(empty.reads.length, 1);

    const archived = fixture(1);
    archived.db.Product.findAll = async () => [{ id: 41, statusId: 'S2' }];
    archived.db.ProductImage.findAll = async () => [];
    const { data } = await loadService(archived.db).getAllShopCartByUserId(7);
    assert.equal(data.length, 1);
    assert.equal(data[0].available, false);
    assert.deepEqual(data[0].productDetailImage, []);
});
