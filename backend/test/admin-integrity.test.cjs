const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const Module = require('node:module');
const babel = require('@babel/core');
const { Op } = require('sequelize');

// Loads a service with the models module replaced by an in-memory database.
function load(file, db) {
    const filename = path.resolve(__dirname, '../src/services', file);
    const code = babel.transformFileSync(filename, { babelrc: false, configFile: false, presets: [[require.resolve('@babel/preset-env'), { targets: { node: 'current' } }]] }).code;
    const loaded = new Module(filename, module);
    loaded.filename = filename; loaded.paths = Module._nodeModulePaths(path.dirname(filename));
    const original = loaded.require.bind(loaded);
    loaded.require = name => ['../models', '../models/index'].includes(name) ? db : original(name);
    loaded._compile(code, filename);
    return loaded.exports;
}
const matches = (row, where = {}) => Object.entries(where).every(([key, condition]) => {
    if (condition && typeof condition === 'object' && !(condition instanceof Date)) {
        if (condition[Op.in]) return condition[Op.in].map(String).includes(String(row[key]));
        if (condition[Op.gt]) return new Date(row[key]) > condition[Op.gt];
    }
    return String(row[key]) === String(condition);
});
function database(seed) {
    const tables = Object.fromEntries(Object.entries(seed).map(([name, rows]) => [name, rows.map(row => ({ ...row }))]));
    const tx = { LOCK: { UPDATE: 'UPDATE' } };
    let nextId = 1000;
    const model = name => {
        const rows = () => tables[name];
        const instance = row => ({ ...row, save: async function () { Object.assign(row, Object.fromEntries(Object.entries(this).filter(([, value]) => typeof value !== 'function'))); }, destroy: async () => { tables[name] = rows().filter(item => item !== row); } });
        return {
            findOne: async ({ where, raw } = {}) => { const row = rows().find(item => matches(item, where)); return row ? (raw === false ? instance(row) : { ...row }) : null; },
            findByPk: async (id, { raw } = {}) => { const row = rows().find(item => Number(item.id) === Number(id)); return row ? (raw === false ? instance(row) : { ...row }) : null; },
            findAll: async ({ where } = {}) => rows().filter(item => matches(item, where)).map(item => ({ ...item })),
            count: async ({ where } = {}) => rows().filter(item => matches(item, where)).length,
            create: async (values) => { const row = { id: ++nextId, ...values }; rows().push(row); return { ...row }; },
            destroy: async ({ where }) => { const before = rows().length; tables[name] = rows().filter(item => !matches(item, where)); return before - tables[name].length; },
        };
    };
    const db = Object.fromEntries(Object.keys(tables).map(name => [name, model(name)]));
    db.sequelize = { transaction: async (options, work) => { const run = typeof options === 'function' ? options : work; const snapshot = JSON.stringify(tables); try { return await run(tx); } catch (error) { Object.assign(tables, JSON.parse(snapshot)); throw error; } } };
    return { db, tables };
}
const future = () => new Date(Date.now() + 3600000).toISOString();

test('category, brand, subject and size codes cannot be deleted or re-coded while products or posts use them', async () => {
    const { db, tables } = database({
        Allcode: [{ id: 1, type: 'CATEGORY', code: 'AO', value: 'Áo' }, { id: 2, type: 'CATEGORY', code: 'QUAN', value: 'Quần' }, { id: 3, type: 'ROLE', code: 'R1', value: 'Admin' }, { id: 4, type: 'SUBJECT', code: 'TIN', value: 'Tin tức' }, { id: 5, type: 'SIZE', code: 'SIZE_M', value: 'M' }],
        Product: [{ id: 9, categoryId: 'AO', brandId: 'X' }], Blog: [{ id: 3, subjectId: 'TIN' }], ProductDetailSize: [{ id: 7, sizeId: 'SIZE_M' }],
    });
    const s = load('allcodeService.js', db);
    const deleted = await s.handleDeleteAllCode(1);
    assert.equal(deleted.errCode, 2); assert.match(deleted.errMessage, /1 sản phẩm/);
    assert.match((await s.handleDeleteAllCode(4)).errMessage, /1 bài viết/);
    assert.match((await s.handleDeleteAllCode(5)).errMessage, /1 biến thể/);
    assert.match((await s.handleUpdateAllCode({ id: 1, code: 'AO_MOI', value: 'Áo' })).errMessage, /Không thể đổi mã/);
    assert.equal((await s.handleUpdateAllCode({ id: 1, code: 'AO', value: ' Áo thun ' })).errCode, 0);
    assert.equal(tables.Allcode.find(row => row.id === 1).value, 'Áo thun');
    assert.equal((await s.handleDeleteAllCode(2)).errCode, 0); assert.equal(tables.Allcode.length, 4);
    assert.match((await s.handleDeleteAllCode(3)).errMessage, /hệ thống/);
    assert.equal((await s.handleDeleteAllCode(99)).errCode, 2); assert.equal(tables.Allcode.length, 4);
});

test('allcode creation validates type, text and duplicates and returns one result', async () => {
    const { db, tables } = database({ Allcode: [{ id: 1, type: 'BRAND', code: 'NIKE', value: 'Nike' }] });
    const s = load('allcodeService.js', db);
    assert.equal((await s.handleCreateNewAllCode({ type: 'ROLE', code: 'R9', value: 'Hacker' })).errCode, 1);
    assert.equal((await s.handleCreateNewAllCode({ type: 'BRAND', code: '  ', value: 'Trống' })).errCode, 1);
    assert.equal((await s.handleCreateNewAllCode({ type: 'BRAND', code: 'NIKE', value: 'Nike 2' })).errCode, 2);
    assert.equal((await s.handleCreateNewAllCode({ type: 'BRAND', code: 'ADIDAS', value: 'Adidas' })).errCode, 0);
    assert.equal(tables.Allcode.length, 2);
});

test('shipping methods used by orders or pending payments are kept; unused ones are deleted', async () => {
    const { db, tables } = database({
        TypeShip: [{ id: 1, type: 'Nhanh' }, { id: 2, type: 'Tiết kiệm' }, { id: 3, type: 'Hỏa tốc' }],
        OrderProduct: [{ id: 5, typeShipId: 1 }],
        PaymentSession: [{ id: 'p', status: 'PENDING', expiresAt: future(), checkoutData: JSON.stringify({ typeShipId: 2, lines: [] }) }],
    });
    const s = load('typeshipService.js', db);
    assert.match((await s.deleteTypeship({ id: 1 })).errMessage, /1 đơn hàng/);
    assert.match((await s.deleteTypeship({ id: 2 })).errMessage, /phiên thanh toán/);
    assert.equal((await s.deleteTypeship({ id: 3 })).errCode, 0);
    assert.deepEqual(tables.TypeShip.map(row => row.id), [1, 2]);
    assert.equal((await s.deleteTypeship({ id: 3 })).errCode, 2);
});

test('suppliers with receipts cannot be deleted and blog deletion removes its comments', async () => {
    const supplierDb = database({ Supplier: [{ id: 1 }, { id: 2 }], Receipt: [{ id: 8, supplierId: 1 }] });
    const suppliers = load('supplierService.js', supplierDb.db);
    assert.match((await suppliers.deleteSupplier({ id: 1 })).errMessage, /1 phiếu nhập/);
    assert.equal((await suppliers.deleteSupplier({ id: 2 })).errCode, 0);
    assert.deepEqual(supplierDb.tables.Supplier.map(row => row.id), [1]);

    const blogDb = database({ Blog: [{ id: 1 }, { id: 2 }], Comment: [{ id: 1, blogId: 1 }, { id: 2, blogId: 1 }, { id: 3, blogId: 2 }] });
    const blogs = load('blogService.js', blogDb.db);
    assert.equal((await blogs.deleteBlog({ id: 1 })).errCode, 0);
    assert.deepEqual(blogDb.tables.Blog.map(row => row.id), [2]); assert.deepEqual(blogDb.tables.Comment.map(row => row.id), [3]);
    assert.equal((await blogs.deleteBlog({ id: 1 })).errCode, 2);
});

function productDb() {
    return database({
        Allcode: [{ id: 1, type: 'CATEGORY', code: 'AO' }, { id: 2, type: 'BRAND', code: 'NIKE' }, { id: 3, type: 'SIZE', code: 'SIZE_M' }, { id: 4, type: 'SIZE', code: 'SIZE_L' }],
        Product: [{ id: 1, name: 'Áo', categoryId: 'AO', brandId: 'NIKE' }],
        ProductDetail: [{ id: 10, productId: 1, originalPrice: 200, discountPrice: 150 }],
        ProductDetailSize: [{ id: 100, productdetailId: 10, sizeId: 'SIZE_M' }, { id: 101, productdetailId: 10, sizeId: 'SIZE_L' }],
        ProductImage: [{ id: 50, productdetailId: 10 }],
        ReceiptDetail: [{ id: 1, productDetailSizeId: 100, quantity: 5 }], OrderDetail: [], ShopCart: [], StockMovement: [], InventoryAdjustment: [], PaymentSession: [],
    });
}

test('product update reports a missing product instead of hanging and validates name, category and brand', async () => {
    const { db, tables } = productDb();
    const s = load('productService.js', db);
    const missing = await Promise.race([s.updateProduct({ id: 99, name: 'X', categoryId: 'AO', brandId: 'NIKE' }), new Promise(resolve => setTimeout(() => resolve('timeout'), 500))]);
    assert.notEqual(missing, 'timeout'); assert.equal(missing.errCode, 2);
    assert.equal((await s.updateProduct({ id: 1, name: '  ', categoryId: 'AO', brandId: 'NIKE' })).errCode, 1);
    assert.equal((await s.updateProduct({ id: 1, name: 'Áo mới', categoryId: 'KHONG_CO', brandId: 'NIKE' })).errCode, 1);
    assert.equal((await s.updateProduct({ id: 1, name: ' Áo mới ', categoryId: 'AO', brandId: 'NIKE' })).errCode, 0);
    assert.equal(tables.Product[0].name, 'Áo mới');
});

test('variant prices follow the product rule on create and update', async () => {
    const { db, tables } = productDb();
    const s = load('productService.js', db);
    const base = { id: 1, nameDetail: 'Đỏ', image: 'data', sizeId: 'SIZE_M' };
    assert.match((await s.createNewProductDetail({ ...base, originalPrice: 100, discountPrice: 150 })).errMessage, /vượt quá giá gốc/);
    assert.equal((await s.createNewProductDetail({ ...base, originalPrice: -1, discountPrice: 0 })).errCode, 1);
    assert.equal((await s.createNewProductDetail({ ...base, id: 99, originalPrice: 100, discountPrice: 90 })).errCode, 2);
    assert.equal(tables.ProductDetail.length, 1);
    assert.equal((await s.createNewProductDetail({ ...base, originalPrice: 100, discountPrice: 0 })).errCode, 0);
    assert.equal(tables.ProductDetail.length, 2); assert.equal(tables.ProductImage.length, 2);
    assert.match((await s.updateProductDetail({ id: 10, nameDetail: 'Xanh', originalPrice: 100, discountPrice: 120 })).errMessage, /vượt quá giá gốc/);
    assert.equal((await s.updateProductDetail({ id: 10, nameDetail: 'Xanh', originalPrice: '300', discountPrice: '250' })).errCode, 0);
    assert.equal(tables.ProductDetail[0].originalPrice, 300);
});

test('sizes cannot be duplicated and a size with history keeps its label while measurements can change', async () => {
    const { db, tables } = productDb();
    const s = load('productService.js', db);
    assert.match((await s.createNewProductDetailSize({ productdetailId: 10, sizeId: 'SIZE_M' })).errMessage, /đã có kích thước/);
    assert.equal((await s.createNewProductDetailSize({ productdetailId: 10, sizeId: 'SIZE_XXX' })).errCode, 1);
    assert.match((await s.updateProductDetailSize({ id: 100, sizeId: 'SIZE_L' })).errMessage, /Không thể đổi kích thước/);
    assert.equal((await s.updateProductDetailSize({ id: 100, sizeId: 'SIZE_M', weight: '300' })).errCode, 0);
    assert.equal(tables.ProductDetailSize[0].weight, '300'); assert.equal(tables.ProductDetailSize[0].sizeId, 'SIZE_M');
    assert.match((await s.updateProductDetailSize({ id: 101, sizeId: 'SIZE_M' })).errMessage, /đã có kích thước/);
    tables.InventoryAdjustment.push({ id: 1, productDetailSizeId: 101, quantity: 1 });
    assert.match((await s.deleteProductDetailSize({ id: 101 })).errMessage, /Không thể xóa biến thể/);
});

test('the last image of a variant cannot be deleted', async () => {
    const { db, tables } = productDb();
    const s = load('productService.js', db);
    assert.match((await s.deleteProductDetailImage({ id: 50 })).errMessage, /ảnh cuối cùng/);
    assert.equal((await s.createNewProductDetailImage({ id: 10, caption: 'Mặt sau', image: 'data' })).errCode, 0);
    assert.equal((await s.createNewProductDetailImage({ id: 99, caption: 'Mặt sau', image: 'data' })).errCode, 2);
    assert.equal((await s.deleteProductDetailImage({ id: 50 })).errCode, 0);
    assert.equal(tables.ProductImage.length, 1);
});
