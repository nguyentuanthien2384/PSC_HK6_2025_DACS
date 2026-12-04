import db from '../models/index';
const { Op } = require('sequelize');
const { createCommerceService } = require('./commerceService');
const { catalogStocks } = require('./catalogStockService');
const { positiveInteger, fail, resultOf } = require('../utils/commerce');
const { productImageUrl } = require('../utils/productImage');
const commerce = createCommerceService(db);
const ids = values => [...new Set(values.map(Number).filter(id => Number.isSafeInteger(id) && id > 0))];
const indexById = rows => new Map(rows.map(row => [Number(row.id), row]));

const addShopCart = data => resultOf(async () => {
    if (!positiveInteger(data.userId) || !positiveInteger(data.productdetailsizeId) || !positiveInteger(data.quantity)) fail('Sản phẩm và số lượng phải là số nguyên dương.');
    return commerce.transaction(async tx => {
        const productId = Number(data.productdetailsizeId);
        await commerce.lockVariants([{ productId }], tx);
        const variant = await db.ProductDetailSize.findOne({ where: { id: productId }, transaction: tx, raw: true });
        const detail = await db.ProductDetail.findOne({ where: { id: variant.productdetailId }, transaction: tx, raw: true });
        const product = detail && await db.Product.findOne({ where: { id: detail.productId, statusId: 'S1' }, transaction: tx, raw: true });
        if (!product) fail('Sản phẩm đã ngừng kinh doanh.', 2);
        const rows = await db.ShopCart.findAll({ where: { userId: data.userId, productdetailsizeId: productId, statusId: 0 }, ...commerce.lockOptions(tx), raw: false, order: [['id', 'ASC']] });
        const currentQuantity = rows.reduce((sum, row) => sum + Number(row.quantity), 0);
        const quantity = data.type === 'UPDATE_QUANTITY' ? Number(data.quantity) : currentQuantity + Number(data.quantity);
        if (!positiveInteger(quantity) || quantity > 10000) fail('Số lượng không hợp lệ.');
        const stock = await commerce.availableStock(productId, tx);
        if (quantity > stock) fail(`Chỉ còn ${stock} sản phẩm`, 2, { quantity: stock });
        if (rows.length) {
            rows[0].quantity = quantity;
            await rows[0].save({ transaction: tx });
            for (const duplicate of rows.slice(1)) await duplicate.destroy({ transaction: tx });
        } else await db.ShopCart.create({ userId: data.userId, productdetailsizeId: productId, quantity, statusId: 0 }, { transaction: tx });
        return { errCode: 0, errMessage: 'ok', quantity };
    });
});

const getAllShopCartByUserId = userId => resultOf(async () => {
    if (!positiveInteger(userId)) fail('Tài khoản không hợp lệ.');
    const rows = await db.ShopCart.findAll({ where: { userId, statusId: 0 }, raw: true, order: [['id', 'ASC']] });
    const sizeIds = ids(rows.map(row => row.productdetailsizeId));
    if (!sizeIds.length) return { errCode: 0, data: [] };

    const sizes = await db.ProductDetailSize.findAll({
        where: { id: { [Op.in]: sizeIds } },
        include: [{ model: db.Allcode, as: 'sizeData', attributes: ['value', 'code'] }],
        raw: true, nest: true,
    });
    const detailIds = ids(sizes.map(size => size.productdetailId));
    if (!detailIds.length) return { errCode: 0, data: [] };

    const [details, images, stock] = await Promise.all([
        db.ProductDetail.findAll({ where: { id: { [Op.in]: detailIds } }, attributes: { exclude: ['description'] }, raw: true }),
        db.ProductImage.findAll({
            where: { productdetailId: { [Op.in]: detailIds } },
            attributes: ['id', 'productdetailId', 'caption', 'imageVersion', 'createdAt', 'updatedAt'],
            order: [['id', 'ASC']], raw: true,
        }),
        catalogStocks(db, sizes.map(size => size.id)),
    ]);
    const productIds = ids(details.map(detail => detail.productId));
    const products = productIds.length ? await db.Product.findAll({
        where: { id: { [Op.in]: productIds } }, attributes: { exclude: ['contentHTML', 'contentMarkdown'] }, raw: true,
    }) : [];
    const sizeById = indexById(sizes), detailById = indexById(details), productById = indexById(products);
    const imagesByDetail = new Map();
    for (const image of images) {
        const id = Number(image.productdetailId);
        if (!imagesByDetail.has(id)) imagesByDetail.set(id, []);
        imagesByDetail.get(id).push({ ...image, image: productImageUrl(image) });
    }
    const data = [];
    for (const cart of rows) {
        const variant = sizeById.get(Number(cart.productdetailsizeId));
        const detail = variant && detailById.get(Number(variant.productdetailId));
        const product = detail && productById.get(Number(detail.productId));
        if (!product) continue;
        const available = stock.get(Number(variant.id)) ?? 0;
        data.push({
            ...cart, productdetailsizeData: { ...variant, stock: available }, productDetail: detail, productData: product,
            productDetailImage: imagesByDetail.get(Number(detail.id)) || [], available: product.statusId === 'S1' && available > 0,
        });
    }
    return { errCode: 0, data };
});

const deleteItemShopCart = data => resultOf(async () => {
    if (!positiveInteger(data.id) || !positiveInteger(data.userId)) fail('Giỏ hàng không hợp lệ.');
    const deleted = await db.ShopCart.destroy({ where: { id: data.id, userId: data.userId, statusId: 0 } });
    if (!deleted) fail('Không tìm thấy sản phẩm trong giỏ hàng.', 2);
    return { errCode: 0, errMessage: 'ok' };
});

module.exports = { addShopCart, getAllShopCartByUserId, deleteItemShopCart };
