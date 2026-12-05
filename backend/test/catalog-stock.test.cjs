const test = require('node:test');
const assert = require('node:assert/strict');
const { catalogStocks } = require('../src/services/catalogStockService');

test('empty variant sets need no stock queries', async () => {
    assert.deepEqual([...await catalogStocks({}, [null, 'bad', -1])], []);
});

test('batched stock reads physical inventory and active reservations together for any variant count', async () => {
    for (const count of [2, 100]) {
        const ids = Array.from({ length: count }, (_, index) => index + 1);
        const started = [];
        let resolveOnHand;
        const db = {
            sequelize: { query(_sql, options) {
                started.push('on hand');
                assert.deepEqual(options.replacements.ids, ids);
                return new Promise(resolve => { resolveOnHand = resolve; });
            } },
            PaymentSession: { async findAll(options) {
                started.push('reservations');
                assert.equal(options.where.status, 'PENDING');
                return [{ checkoutData: JSON.stringify({ lines: [{ productId: 1, quantity: 3 }, { productId: 999, quantity: 10 }] }) }];
            } },
        };
        const result = catalogStocks(db, [...ids, '1']);
        assert.deepEqual(started, ['on hand', 'reservations']);
        resolveOnHand([{ variantId: 1, quantity: '8' }, { variantId: 2, quantity: '-1' }]);
        const stock = await result;
        assert.equal(stock.size, count);
        assert.equal(stock.get(1), 5);
        assert.equal(stock.get(2), 0);
    }
});
