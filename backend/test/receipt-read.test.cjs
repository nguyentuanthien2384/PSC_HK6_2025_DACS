const assert = require('node:assert/strict');
const test = require('node:test');
const { Op } = require('sequelize');
const db = require('../src/models');
const service = require('../src/services/receiptService');

test('large receipt detail batches sizes, variants, and products', async t => {
    const count = 468;
    t.mock.method(db.Receipt, 'findByPk', async () => ({ id: 1 }));
    t.mock.method(db.ReceiptDetail, 'findAll', async () => [
        ...Array.from({ length: count }, (_, i) => ({ id: i + 1, productDetailSizeId: 17, quantity: 8 })),
        { id: count + 1, productDetailSizeId: 99, quantity: 1 },
    ]);
    const sizes = t.mock.method(db.ProductDetailSize, 'findAll', async query => {
        assert.deepEqual(query.where.id[Op.in], [17, 99]);
        return [{ id: 17, productdetailId: 21, sizeData: { value: 'M' } }];
    });
    const details = t.mock.method(db.ProductDetail, 'findAll', async query => {
        assert.deepEqual(query.where.id[Op.in], [21]);
        assert.deepEqual(query.attributes.exclude, ['description']);
        return [{ id: 21, productId: 31, nameDetail: 'Xanh' }];
    });
    const products = t.mock.method(db.Product, 'findAll', async query => {
        assert.deepEqual(query.where.id[Op.in], [31]);
        assert.deepEqual(query.attributes.exclude, ['contentHTML', 'contentMarkdown']);
        return [{ id: 31, name: 'Áo' }];
    });
    const result = await service.getDetailReceiptById(1);
    assert.equal(result.errCode, 0);
    assert.equal(result.data.receiptDetail.length, count + 1);
    assert.equal(result.data.receiptDetail[0].productData.name, 'Áo');
    assert.equal(result.data.receiptDetail.at(-1).productData, null);
    for (const fn of [sizes, details, products]) assert.equal(fn.mock.callCount(), 1);
});

test('receipt list reads users and suppliers once and tolerates system-issued receipts', async t => {
    t.mock.method(db.Receipt, 'findAndCountAll', async () => ({ count: 3, rows: [
        { id: 3, userId: 7, supplierId: 10 }, { id: 2, userId: null, supplierId: 10 }, { id: 1, userId: 7, supplierId: null },
    ] }));
    const users = t.mock.method(db.User, 'findAll', async query => {
        assert.deepEqual(query.where.id[Op.in], [7]);
        assert.deepEqual(query.attributes.exclude, ['password', 'usertoken', 'image']);
        return [{ id: 7, firstName: 'Nhân viên' }];
    });
    const suppliers = t.mock.method(db.Supplier, 'findAll', async query => {
        assert.deepEqual(query.where.id[Op.in], [10]);
        return [{ id: 10, name: 'Tồn đầu kỳ' }];
    });
    const result = await service.getAllReceipt({ limit: 10 });
    assert.equal(result.errCode, 0);
    assert.equal(result.count, 3);
    assert.equal(result.data[0].supplierData.name, 'Tồn đầu kỳ');
    assert.equal(result.data[1].userData, null);
    assert.equal(result.data[2].supplierData, null);
    assert.equal(users.mock.callCount(), 1);
    assert.equal(suppliers.mock.callCount(), 1);
});
