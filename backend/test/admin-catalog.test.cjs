const test = require('node:test');
const assert = require('node:assert/strict');
const { Op } = require('sequelize');
const { createAdminCatalogService } = require('../src/services/adminCatalogService');
const actor = { id: 9, roleId: 'R1', firstName: 'Admin' };

function fixture() {
    const products = new Map([[1, { id: 1, statusId: 'S1' }], [2, { id: 2, statusId: 'S2' }]]), queries = [], audits = [];
    const tx = { LOCK: { UPDATE: 'UPDATE' } };
    const db = {
        Product: {
            findAndCountAll: async query => { queries.push(query); return { count: 21, rows: [{ id: 1, name: 'Product', statusId: 'S1', priceMin: '100', priceMax: '200', variantCount: '3' }] }; },
            findOne: async query => { assert.equal(query.raw, false); queries.push(query); const found = products.get(query.where.id); return found ? { ...found, save: async function (options) { assert.equal(options.transaction, tx); products.set(this.id, { id: this.id, statusId: this.statusId }); } } : null; },
        },
        ProductImage: { findAll: async query => { queries.push(query); return [{ id: 8, productId: 1, imageVersion: 'a'.repeat(64) }]; } },
        Allcode: { findAll: async query => { queries.push(query); return [{ type: 'CATEGORY', code: 'C1', value: 'Category' }, { type: 'BRAND', code: 'B1', value: 'Brand' }]; } },
        sequelize: { transaction: async (_, work) => { const before = [...products].map(([id, row]) => [id, { ...row }]); try { return await work(tx); } catch (error) { products.clear(); before.forEach(([id, row]) => products.set(id, row)); throw error; } } },
    };
    return { db, products, queries, audits, tx, service: createAdminCatalogService(db, { recordAdminAudit: async (database, event, transaction) => { assert.equal(database, db); assert.equal(transaction, tx); audits.push(event); } }) };
}

test('catalog permits R1 only and rejects unsafe IDs, status, dates and unbounded pagination before queries', async () => {
    const f = fixture();
    for (const roleId of ['R2', 'R3', 'R4', undefined]) {
        assert.equal((await f.service.list({}, { id: 9, roleId })).errCode, 403);
        assert.equal((await f.service.updateStatus({ ids: [1], statusId: 'S2', reason: 'Hide product' }, { id: 9, roleId })).errCode, 403);
    }
    for (const query of [{ page: true }, { pageSize: 51 }, { fromDate: '2026-02-31' }, { fromDate: '2026-10-13', toDate: '2026-10-12' }, { sort: 'name; DROP' }, { statusId: 'S6' }]) assert.equal((await f.service.list(query, actor)).errCode, 1);
    for (const body of [{ ids: [true], statusId: 'S2', reason: 'Hide' }, { ids: [1], statusId: 'S7', reason: 'Hide' }, { ids: [1], statusId: 'S2', reason: ' ' }, { ids: Array(51).fill(1), statusId: 'S2', reason: 'Hide' }]) assert.equal((await f.service.updateStatus(body, actor)).errCode, 1);
    assert.equal(f.queries.length, 0);
});

test('catalog query bounds payload and applies literal keyword, inclusive Bangkok dates and global sort before pagination', async () => {
    const f = fixture();
    const result = await f.service.list({ page: 2, pageSize: 10, keyword: '  50%_discount  ', statusId: 'S2', categoryId: 'C1', brandId: 'B1', fromDate: '2026-10-12', toDate: '2026-10-13', sort: 'priceDesc' }, actor);
    assert.equal(result.errCode, 0); assert.equal(result.count, 21); assert.equal(result.pages, 3);
    const query = f.queries[0]; assert.equal(query.limit, 10); assert.equal(query.offset, 10);
    assert.equal(query.where.name[Op.like], '%50\\%\\_discount%'); assert.equal(query.where.statusId, 'S2');
    assert.equal(query.where.createdAt[Op.gte].toISOString(), '2026-10-11T17:00:00.000Z');
    assert.equal(query.where.createdAt[Op.lt].toISOString(), '2026-10-13T17:00:00.000Z');
    assert.match(query.order[0][0].val, /MAX/); assert.equal(query.order[0][1], 'DESC');
    assert.ok(!query.attributes.includes('contentHTML')); assert.ok(!f.queries[1].attributes.includes('image'));
    assert.equal(result.data[0].variantCount, 3); assert.equal(result.data[0].priceMin, 100);
    assert.match(result.data[0].image, /^\/api\/media\/product-images\/8\/a+\/card$/);
    assert.deepEqual(result.filters.categories, [{ type: 'CATEGORY', code: 'C1', value: 'Category' }]);
});

test('bulk status is deterministic, deduplicated, partial and audits only committed changes', async () => {
    const f = fixture(), response = await f.service.updateStatus({ ids: [99, 2, 1, 1], statusId: 'S2', reason: '  Product paused  ' }, actor);
    assert.deepEqual(response.data.map(row => [row.id, row.outcome]), [[1, 'changed'], [2, 'skipped'], [99, 'failed']]);
    assert.deepEqual([response.changed, response.skipped, response.failed], [1, 1, 1]); assert.equal(f.products.get(1).statusId, 'S2');
    assert.equal(f.audits.length, 1); assert.equal(f.audits[0].summary, 'Product paused');
    assert.deepEqual(f.audits[0].before, { statusId: 'S1' }); assert.deepEqual(f.audits[0].after, { statusId: 'S2' });
    assert.ok(f.queries.every(query => query.transaction === f.tx && query.lock === 'UPDATE'));
    assert.equal((await f.service.updateStatus({ ids: [1], statusId: 'S2', reason: 'Repeat request' }, actor)).skipped, 1); assert.equal(f.audits.length, 1);
});

test('a failed audit rolls back status while other valid rows may still complete', async () => {
    const f = fixture();
    const service = createAdminCatalogService(f.db, { recordAdminAudit: async (_, event) => { if (event.entityId === 1) throw new Error('Secret database details'); f.audits.push(event); } });
    const response = await service.updateStatus({ ids: [1, 2], statusId: 'S2', reason: 'Hide products' }, actor);
    assert.equal(response.failed, 1); assert.equal(response.skipped, 1); assert.equal(f.products.get(1).statusId, 'S1');
    assert.ok(!JSON.stringify(response).includes('Secret database'));
});

function deleteFixture({ usage = {}, sessions = [], auditFails = false } = {}) {
    const state = { products: new Map([[1, { id: 1, name: 'Áo thun', statusId: 'S1' }]]), details: [{ id: 10, productId: 1 }, { id: 11, productId: 1 }], sizes: [{ id: 100, productdetailId: 10 }, { id: 101, productdetailId: 11 }], images: [{ id: 5, productdetailId: 10 }], comments: [{ id: 7, productId: 1 }] };
    const tx = { LOCK: { UPDATE: 'UPDATE' } }, audits = [], counts = [];
    const counter = name => ({ count: async query => { assert.equal(query.transaction, tx); counts.push([name, query.where]); return usage[name] || 0; } });
    const remover = (key, field) => async query => { assert.equal(query.transaction, tx); const values = query.where[field][Op.in] || [query.where[field]]; state[key] = state[key].filter(row => !values.map(Number).includes(Number(row[field]))); };
    const db = {
        Product: { findOne: async query => { assert.equal(query.lock, 'UPDATE'); const found = state.products.get(query.where.id); return found ? { ...found, destroy: async options => { assert.equal(options.transaction, tx); state.products.delete(found.id); } } : null; } },
        ProductDetail: { findAll: async query => { assert.equal(query.lock, 'UPDATE'); return state.details.filter(row => row.productId === query.where.productId); }, destroy: remover('details', 'productId') },
        ProductDetailSize: { findAll: async query => { assert.equal(query.lock, 'UPDATE'); return state.sizes.filter(row => query.where.productdetailId[Op.in].includes(row.productdetailId)); }, destroy: remover('sizes', 'productdetailId') },
        ProductImage: { destroy: remover('images', 'productdetailId') }, Comment: { destroy: remover('comments', 'productId') },
        ReceiptDetail: counter('receipts'), OrderDetail: counter('orders'), ShopCart: counter('carts'), StockMovement: counter('movements'), InventoryAdjustment: counter('adjustments'),
        PaymentSession: { findAll: async query => { assert.equal(query.where.status, 'PENDING'); return sessions; } },
        sequelize: { transaction: async (_, work) => { const snapshot = JSON.stringify({ ...state, products: [...state.products] }); try { return await work(tx); } catch (error) { const restored = JSON.parse(snapshot); Object.assign(state, restored, { products: new Map(restored.products) }); throw error; } } },
    };
    const service = createAdminCatalogService(db, { recordAdminAudit: async (_, event, transaction) => { assert.equal(transaction, tx); if (auditFails) throw new Error('audit down'); audits.push(event); } });
    return { state, audits, counts, service };
}

test('product delete permits R1 only and validates id and reason before any query', async () => {
    const f = deleteFixture();
    for (const roleId of ['R2', 'R3', 'R4', undefined]) assert.equal((await f.service.remove({ id: 1, reason: 'Nhập nhầm' }, { id: 9, roleId })).errCode, 403);
    for (const body of [{}, { id: 'abc', reason: 'Nhập nhầm' }, { id: -1, reason: 'Nhập nhầm' }, { id: 1 }, { id: 1, reason: '  ' }, { id: 1, reason: 'x'.repeat(501) }]) assert.equal((await f.service.remove(body, actor)).errCode, 1);
    assert.equal(f.counts.length, 0); assert.equal(f.state.products.size, 1);
});

test('product without history is deleted with its variants, sizes, images and comments and the deletion is audited', async () => {
    const f = deleteFixture(), result = await f.service.remove({ id: '1', reason: '  Tạo nhầm sản phẩm  ' }, actor);
    assert.equal(result.errCode, 0); assert.deepEqual(result.data, { id: 1, variants: 2, sizes: 2 });
    assert.equal(f.state.products.size, 0); assert.deepEqual([f.state.details, f.state.sizes, f.state.images, f.state.comments], [[], [], [], []]);
    assert.equal(f.audits.length, 1); assert.equal(f.audits[0].action, 'PRODUCT_DELETE'); assert.equal(f.audits[0].summary, 'Tạo nhầm sản phẩm');
    assert.deepEqual(f.audits[0].before, { name: 'Áo thun', statusId: 'S1', variants: 2, sizes: 2 });
    assert.equal(f.counts.length, 5); assert.ok(f.counts.every(([, where]) => Object.values(where)[0][Op.in].join() === '100,101'));
});

test('product with receipts, orders, carts, stock history or pending payment is kept and the reason is listed', async () => {
    for (const [usage, sessions, text] of [
        [{ receipts: 3 }, [], '3 phiếu nhập'], [{ orders: 2 }, [], '2 dòng đơn hàng'], [{ carts: 1 }, [], '1 giỏ hàng'],
        [{ movements: 1, adjustments: 1 }, [], '2 lịch sử kiểm kê/hoàn kho'], [{}, [{ checkoutData: JSON.stringify({ lines: [{ productId: 101, quantity: 1 }] }) }], '1 phiên thanh toán đang chờ'],
    ]) {
        const f = deleteFixture({ usage, sessions }), result = await f.service.remove({ id: 1, reason: 'Ngừng bán' }, actor);
        assert.equal(result.errCode, 2); assert.match(result.errMessage, new RegExp(text)); assert.match(result.errMessage, /Ẩn sản phẩm/);
        assert.equal(f.state.products.size, 1); assert.equal(f.state.sizes.length, 2); assert.equal(f.audits.length, 0);
    }
    const unrelated = deleteFixture({ sessions: [{ checkoutData: JSON.stringify({ lines: [{ productId: 999, quantity: 1 }] }) }] });
    assert.equal((await unrelated.service.remove({ id: 1, reason: 'Ngừng bán' }, actor)).errCode, 0);
});

test('product delete reports missing products and rolls back everything when the audit cannot be written', async () => {
    const missing = deleteFixture();
    assert.equal((await missing.service.remove({ id: 99, reason: 'Xóa thử' }, actor)).errCode, 2);
    const f = deleteFixture({ auditFails: true });
    await assert.rejects(() => f.service.remove({ id: 1, reason: 'Xóa thử' }, actor));
    assert.equal(f.state.products.size, 1); assert.equal(f.state.details.length, 2); assert.equal(f.state.images.length, 1);
});
