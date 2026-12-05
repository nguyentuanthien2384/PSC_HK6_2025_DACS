const { Op, QueryTypes } = require('sequelize');

// Read-only storefront snapshot. Checkout still locks variants and rechecks stock transactionally.
async function catalogStocks(db, variantIds) {
    const ids = [...new Set(variantIds.map(Number).filter(id => Number.isSafeInteger(id) && id > 0))];
    if (!ids.length) return new Map();
    // Aggregate on-hand inventory in MySQL so the storefront does not need to
    // fetch individual orders or wait for one connection per inventory source.
    const [onHand, sessions] = await Promise.all([
        db.sequelize.query(`SELECT changes.variantId, SUM(changes.quantity) AS quantity
            FROM (
                SELECT productDetailSizeId AS variantId, SUM(quantity) AS quantity FROM ReceiptDetails
                WHERE productDetailSizeId IN (:ids) GROUP BY productDetailSizeId
                UNION ALL
                SELECT productDetailSizeId, SUM(quantity) FROM InventoryAdjustments
                WHERE productDetailSizeId IN (:ids) GROUP BY productDetailSizeId
                UNION ALL
                SELECT productDetailSizeId, SUM(quantity) FROM StockMovements
                WHERE productDetailSizeId IN (:ids) GROUP BY productDetailSizeId
                UNION ALL
                SELECT line.productId, -SUM(line.quantity) FROM Orderdetails AS line
                INNER JOIN Orderproducts AS placedOrder ON placedOrder.id = line.orderId AND placedOrder.statusId <> 'S7'
                WHERE line.productId IN (:ids) GROUP BY line.productId
            ) AS changes GROUP BY changes.variantId`, { replacements: { ids }, type: QueryTypes.SELECT }),
        db.PaymentSession.findAll({
            where: { status: 'PENDING', expiresAt: { [Op.gt]: new Date() } }, attributes: ['checkoutData'], raw: true,
        }),
    ]);
    const stock = new Map(ids.map(id => [id, 0]));
    const add = (id, quantity) => { if (stock.has(Number(id))) stock.set(Number(id), stock.get(Number(id)) + Number(quantity)); };
    for (const row of onHand) add(row.variantId, row.quantity);
    for (const session of sessions) {
        const checkout = JSON.parse(session.checkoutData);
        for (const line of checkout.lines || []) add(line.productId, -Number(line.quantity));
    }
    return new Map([...stock].map(([id, quantity]) => [id, Math.max(0, quantity)]));
}

module.exports = { catalogStocks };
