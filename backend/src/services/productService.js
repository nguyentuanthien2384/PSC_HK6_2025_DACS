import db from "../models/index";

require('../config/env');
const { Op, literal } = require("sequelize");
const { createCommerceService } = require('./commerceService');
const { resultOf, fail, positiveInteger, money } = require('../utils/commerce');
const commerce = createCommerceService(db);
const { createCatalogService } = require('./catalogService');
const catalog = createCatalogService(db);
const { productImageUrl } = require('../utils/productImage');
const { catalogStocks } = require('./catalogStockService');
const decodeImage = image => image == null ? '' : Buffer.from(image).toString('utf8');
const required = (value, message) => { if (typeof value !== 'string' ? value == null || value === '' : !value.trim()) fail(message); return typeof value === 'string' ? value.trim() : value; };
// Same price rule as createNewProduct for every variant write.
function prices(data) {
    const originalPrice = money(data.originalPrice), discountPrice = money(data.discountPrice);
    if (discountPrice > originalPrice) fail('Giá bán không được vượt quá giá gốc.');
    return { originalPrice, discountPrice };
}
async function assertCode(type, code, label, tx) {
    if (!await db.Allcode.findOne({ where: { type, code }, transaction: tx, raw: true })) fail(`${label} không hợp lệ.`);
}
const createNewProduct = data => resultOf(async () => {
    if (!data.name || !data.categoryId || !data.brandId || !data.image || !data.nameDetail || !data.sizeId) fail('Vui lòng nhập đầy đủ thông tin sản phẩm.');
    const originalPrice = money(data.originalPrice), discountPrice = money(data.discountPrice);
    if (discountPrice > originalPrice) fail('Giá bán không được vượt quá giá gốc.');
    return commerce.transaction(async tx => {
        const product = await db.Product.create({ name: data.name, contentHTML: data.contentHTML, contentMarkdown: data.contentMarkdown, statusId: 'S1', categoryId: data.categoryId, madeby: data.madeby, material: data.material, brandId: data.brandId, view: 0 }, { transaction: tx });
        const detail = await db.ProductDetail.create({ productId: product.id, description: data.description, originalPrice, discountPrice, nameDetail: data.nameDetail }, { transaction: tx });
        await db.ProductImage.create({ productdetailId: detail.id, image: data.image }, { transaction: tx });
        await db.ProductDetailSize.create({ productdetailId: detail.id, width: data.width, height: data.height, sizeId: data.sizeId, weight: data.weight }, { transaction: tx });
        return { errCode: 0, errMessage: 'ok', data: product };
    });
});
const getAllProductAdmin = data => catalog.list(data, { admin: true });
const getAllProductUser = data => catalog.list(data);
const getDetailProductById = async (id, actor) => {
    if (!positiveInteger(id)) return { errCode: 1, errMessage: 'Missing required parameter!' };
    const product = await db.Product.findOne({
        where: { id },
        include: [
            { model: db.Allcode, as: 'brandData', attributes: ['value', 'code'] },
            { model: db.Allcode, as: 'categoryData', attributes: ['value', 'code'] },
            { model: db.Allcode, as: 'statusData', attributes: ['value', 'code'] },
        ], raw: true, nest: true,
    });
    if (!product || (product.statusId !== 'S1' && !['R1', 'R4'].includes(actor?.roleId))) return { errCode: 2, errMessage: 'Sản phẩm không tồn tại' };
    const [, productDetail] = await Promise.all([
        db.Product.update({ view: literal('COALESCE(`view`, 0) + 1') }, { where: { id } }),
        loadProductDetails(product.id),
    ]);
    return { errCode: 0, data: { ...product, productDetail } };
};

async function loadProductDetails(productId) {
    const rows = await db.ProductDetail.findAll({
        where: { productId },
        include: [{
            association: 'productDetailSize', required: false,
            include: [{ model: db.Allcode, as: 'sizeData', attributes: ['value', 'code'] }],
        }],
        order: [['id', 'ASC'], ['productDetailSize', 'id', 'ASC']],
        raw: false,
    });
    const details = rows.map(row => row.get({ plain: true }));
    if (!details.length) return [];
    const detailIds = details.map(detail => detail.id);
    const sizeIds = details.flatMap(detail => detail.productDetailSize.map(size => size.id));
    const [images, stocks] = await Promise.all([
        db.ProductImage.findAll({
            where: { productdetailId: { [Op.in]: detailIds } },
            attributes: ['id', 'productdetailId', 'caption', 'imageVersion', 'updatedAt'], order: [['id', 'ASC']], raw: true,
        }),
        catalogStocks(db, sizeIds),
    ]);
    const byDetail = new Map(details.map(detail => [Number(detail.id), {
        ...detail, productImage: [],
        productDetailSize: detail.productDetailSize.map(size => ({ ...size, stock: stocks.get(Number(size.id)) || 0 })),
    }]));
    for (const image of images) byDetail.get(Number(image.productdetailId))?.productImage.push({ ...image, image: productImageUrl(image, 'detail') });
    return [...byDetail.values()];
}
const updateProduct = (data = {}) => resultOf(async () => {
    if (!positiveInteger(data.id)) fail('Mã sản phẩm không hợp lệ.');
    const name = required(data.name, 'Vui lòng nhập tên sản phẩm.');
    required(data.categoryId, 'Vui lòng chọn danh mục.'); required(data.brandId, 'Vui lòng chọn thương hiệu.');
    await assertCode('CATEGORY', data.categoryId, 'Danh mục'); await assertCode('BRAND', data.brandId, 'Thương hiệu');
    const product = await db.Product.findOne({ where: { id: data.id }, raw: false });
    if (!product) fail('Sản phẩm không tồn tại.', 2);
    Object.assign(product, { name, material: data.material, madeby: data.madeby, brandId: data.brandId, categoryId: data.categoryId, contentMarkdown: data.contentMarkdown, contentHTML: data.contentHTML });
    await product.save();
    return { errCode: 0, errMessage: 'Đã cập nhật sản phẩm.' };
});
const getAllProductDetailById = async (data = {}) => {
    if (!['number', 'string'].includes(typeof data.id) || !positiveInteger(data.id)) {
        return { errCode: 1, errMessage: 'Missing required parameter!' };
    }
    const requestedLimit = Number(data.limit), requestedOffset = Number(data.offset);
    const productdetail = await db.ProductDetail.findAndCountAll({
        where: { productId: data.id },
        limit: Number.isFinite(requestedLimit) ? Math.min(100, Math.max(1, Math.trunc(requestedLimit || 20))) : 20,
        offset: Number.isFinite(requestedOffset) ? Math.min(Number.MAX_SAFE_INTEGER, Math.max(0, Math.trunc(requestedOffset))) : 0,
        order: [['id', 'ASC']], raw: true
    });
    if (!productdetail.rows.length) return { errCode: 0, data: [], count: productdetail.count };
    const detailIds = productdetail.rows.map(detail => detail.id);
    const [images, sizes] = await Promise.all([
        db.ProductImage.findAll({ where: { productdetailId: { [Op.in]: detailIds } },
            attributes: ['id', 'productdetailId', 'caption', 'imageVersion', 'updatedAt'], order: [['id', 'ASC']], raw: true }),
        db.ProductDetailSize.findAll({ where: { productdetailId: { [Op.in]: detailIds } }, order: [['id', 'ASC']], raw: true })
    ]);
    const byDetail = new Map(productdetail.rows.map(detail => [Number(detail.id), { ...detail, productImageData: [], productsize: [] }]));
    // This list is used for prices and variant names. Image editors fetch the
    // original upload through their separate detail/image endpoints.
    for (const image of images) byDetail.get(Number(image.productdetailId))?.productImageData.push({ ...image, image: productImageUrl(image, 'card') });
    for (const size of sizes) byDetail.get(Number(size.productdetailId))?.productsize.push(size);
    return { errCode: 0, data: productdetail.rows.map(detail => byDetail.get(Number(detail.id))), count: productdetail.count };
};
const getAllProductDetailImageById = async (data = {}) => {
    if (!['number', 'string'].includes(typeof data.id) || !positiveInteger(data.id)) {
        return { errCode: 1, errMessage: 'Missing required parameter!' };
    }
    const requestedLimit = Number(data.limit), requestedOffset = Number(data.offset);
    const productImage = await db.ProductImage.findAndCountAll({
        where: { productdetailId: data.id },
        attributes: ['id', 'productdetailId', 'caption', 'imageVersion', 'createdAt', 'updatedAt'],
        limit: Number.isFinite(requestedLimit) ? Math.min(100, Math.max(1, Math.trunc(requestedLimit || 20))) : 20,
        offset: Number.isFinite(requestedOffset) ? Math.min(Number.MAX_SAFE_INTEGER, Math.max(0, Math.trunc(requestedOffset))) : 0,
        order: [['id', 'ASC']], raw: true,
    });
    return { errCode: 0, count: productImage.count, data: productImage.rows.map(image => ({
        ...image, image: productImageUrl(image, 'card'), previewImage: productImageUrl(image, 'detail'),
    })) };
};
const createNewProductDetail = (data = {}) => resultOf(async () => {
    if (!positiveInteger(data.id)) fail('Mã sản phẩm không hợp lệ.');
    const nameDetail = required(data.nameDetail, 'Vui lòng nhập tên loại sản phẩm.');
    required(data.image, 'Vui lòng chọn ảnh cho loại sản phẩm.'); required(data.sizeId, 'Vui lòng chọn kích thước.');
    const { originalPrice, discountPrice } = prices(data);
    return commerce.transaction(async tx => {
        if (!await db.Product.findOne({ where: { id: data.id }, transaction: tx, raw: true })) fail('Sản phẩm không tồn tại.', 2);
        await assertCode('SIZE', data.sizeId, 'Kích thước', tx);
        const detail = await db.ProductDetail.create({ productId: data.id, description: data.description, originalPrice, discountPrice, nameDetail }, { transaction: tx });
        await db.ProductImage.create({ productdetailId: detail.id, image: data.image }, { transaction: tx });
        await db.ProductDetailSize.create({ productdetailId: detail.id, width: data.width, height: data.height, sizeId: data.sizeId, weight: data.weight }, { transaction: tx });
        return { errCode: 0, errMessage: 'Đã thêm loại sản phẩm.' };
    });
});
const updateProductDetail = (data = {}) => resultOf(async () => {
    if (!positiveInteger(data.id)) fail('Mã loại sản phẩm không hợp lệ.');
    const nameDetail = required(data.nameDetail, 'Vui lòng nhập tên loại sản phẩm.');
    const { originalPrice, discountPrice } = prices(data);
    const detail = await db.ProductDetail.findOne({ where: { id: data.id }, raw: false });
    if (!detail) fail('Loại sản phẩm không tồn tại.', 2);
    Object.assign(detail, { nameDetail, originalPrice, discountPrice, description: data.description });
    await detail.save();
    return { errCode: 0, errMessage: 'Đã cập nhật loại sản phẩm.' };
});
let getDetailProductDetailById = (id) => {
    return new Promise(async (resolve, reject) => {
        try {
            if (!id) {
                resolve({
                    errCode: 1,
                    errMessage: 'Missing required parameter!'
                })
            } else {
                let productdetail = await db.ProductDetail.findOne({
                    where: { id: id },
                })

                resolve({
                    errCode: 0,
                    data: productdetail
                })
            }

        } catch (error) {
            reject(error)
        }
    })
}
const createNewProductDetailImage = (data = {}) => resultOf(async () => {
    if (!positiveInteger(data.id)) fail('Mã loại sản phẩm không hợp lệ.');
    const caption = required(data.caption, 'Vui lòng nhập mô tả ảnh.'); required(data.image, 'Vui lòng chọn ảnh.');
    if (!await db.ProductDetail.findOne({ where: { id: data.id }, raw: true })) fail('Loại sản phẩm không tồn tại.', 2);
    await db.ProductImage.create({ productdetailId: data.id, caption, image: data.image });
    return { errCode: 0, errMessage: 'Đã thêm hình ảnh.' };
});
let getDetailProductImageById = (id) => {
    return new Promise(async (resolve, reject) => {
        try {
            if (!id) {
                resolve({
                    errCode: 1,
                    errMessage: 'Missing required parameter!'
                })
            } else {
                let productdetailImage = await db.ProductImage.findOne({
                    where: { id: id },
                })
                if (productdetailImage) {
                    productdetailImage.image = decodeImage(productdetailImage.image);
                }
                resolve({
                    errCode: 0,
                    data: productdetailImage
                })
            }

        } catch (error) {
            reject(error)
        }
    })
}
const updateProductDetailImage = (data = {}) => resultOf(async () => {
    if (!positiveInteger(data.id)) fail('Mã hình ảnh không hợp lệ.');
    const caption = required(data.caption, 'Vui lòng nhập mô tả ảnh.'); required(data.image, 'Vui lòng chọn ảnh.');
    const image = await db.ProductImage.findOne({ where: { id: data.id }, raw: false });
    if (!image) fail('Hình ảnh không tồn tại.', 2);
    image.caption = caption; image.image = data.image;
    await image.save();
    return { errCode: 0, errMessage: 'Đã cập nhật hình ảnh.' };
});
// A variant must keep at least one photo, otherwise storefront cards have no image.
const deleteProductDetailImage = (data = {}) => resultOf(async () => {
    if (!positiveInteger(data.id)) fail('Mã hình ảnh không hợp lệ.');
    return commerce.transaction(async tx => {
        const image = await db.ProductImage.findOne({ where: { id: data.id }, attributes: ['id', 'productdetailId'], transaction: tx, lock: tx.LOCK.UPDATE, raw: true });
        if (!image) fail('Hình ảnh không tồn tại.', 2);
        if (await db.ProductImage.count({ where: { productdetailId: image.productdetailId }, transaction: tx }) <= 1) fail('Không thể xóa ảnh cuối cùng của loại sản phẩm. Hãy thêm ảnh khác trước.', 2);
        await db.ProductImage.destroy({ where: { id: data.id }, transaction: tx });
        return { errCode: 0, errMessage: 'Đã xóa hình ảnh.' };
    });
});
const deleteProductDetail = data => resultOf(async () => {
    if (!positiveInteger(data.id)) fail('Mã chi tiết sản phẩm không hợp lệ.');
    return commerce.transaction(async tx => {
        const detail = await db.ProductDetail.findByPk(data.id, { transaction: tx, raw: false });
        if (!detail) fail('Chi tiết sản phẩm không tồn tại.', 2);
        const variants = await db.ProductDetailSize.findAll({ where: { productdetailId: data.id }, transaction: tx, raw: true });
        await commerce.lockVariants(variants.map(variant => ({ productId: variant.id })), tx);
        for (const variant of variants) await assertUnusedVariant(variant.id, tx);
        await db.ProductImage.destroy({ where: { productdetailId: data.id }, transaction: tx });
        await db.ProductDetailSize.destroy({ where: { productdetailId: data.id }, transaction: tx });
        await detail.destroy({ transaction: tx });
        return { errCode: 0, errMessage: 'Đã xóa loại sản phẩm.' };
    });
});
async function variantHasHistory(id, tx) {
    return Boolean(await db.ReceiptDetail.count({ where: { productDetailSizeId: id }, transaction: tx }) ||
        await db.OrderDetail.count({ where: { productId: id }, transaction: tx }) ||
        await db.ShopCart.count({ where: { productdetailsizeId: id }, transaction: tx }) ||
        (db.StockMovement && await db.StockMovement.count({ where: { productDetailSizeId: id }, transaction: tx })) ||
        (db.InventoryAdjustment && await db.InventoryAdjustment.count({ where: { productDetailSizeId: id }, transaction: tx })) ||
        (await commerce.activeSessions(tx)).some(session => session.checkout.lines.some(line => Number(line.productId) === Number(id))));
}
async function assertUnusedVariant(id, tx) {
    if (await variantHasHistory(id, tx)) {
        fail('Không thể xóa biến thể đã có giỏ hàng, phiếu nhập, đơn hàng hoặc lịch sử kiểm kê. Hãy ngừng kinh doanh sản phẩm thay vì xóa.', 2);
    }
}
const getAllProductDetailSizeById = async (data) => {
    if (!positiveInteger(data.id)) return { errCode: 1, errMessage: 'Missing required parameter!' };
    const result = await db.ProductDetailSize.findAndCountAll({
        where: { productdetailId: data.id },
        limit: Math.min(100, Math.max(1, Number(data.limit) || 20)),
        offset: Math.max(0, Number(data.offset) || 0),
        include: [{ model: db.Allcode, as: 'sizeData', attributes: ['value', 'code'] }],
        order: [['id', 'ASC']], raw: true, nest: true,
    });
    const stocks = await catalogStocks(db, result.rows.map(size => size.id));
    return { errCode: 0, count: result.count, data: result.rows.map(size => ({ ...size, stock: stocks.get(Number(size.id)) || 0 })) };
};
const createNewProductDetailSize = (data = {}) => resultOf(async () => {
    if (!positiveInteger(data.productdetailId)) fail('Mã loại sản phẩm không hợp lệ.');
    required(data.sizeId, 'Vui lòng chọn kích thước.');
    await assertCode('SIZE', data.sizeId, 'Kích thước');
    if (!await db.ProductDetail.findOne({ where: { id: data.productdetailId }, raw: true })) fail('Loại sản phẩm không tồn tại.', 2);
    if (await db.ProductDetailSize.count({ where: { productdetailId: data.productdetailId, sizeId: data.sizeId } })) fail('Loại sản phẩm đã có kích thước này.', 2);
    await db.ProductDetailSize.create({ productdetailId: data.productdetailId, sizeId: data.sizeId, width: data.width, height: data.height, weight: data.weight });
    return { errCode: 0, errMessage: 'Đã thêm kích thước.' };
});
let getDetailProductDetailSizeById = (id) => {
    return new Promise(async (resolve, reject) => {
        try {
            if (!id) {
                resolve({
                    errCode: 1,
                    errMessage: 'Missing required parameter!'
                })
            } else {
                let res = await db.ProductDetailSize.findOne({
                    where: { id: id },
                })

                resolve({
                    errCode: 0,
                    data: res
                })
            }

        } catch (error) {
            reject(error)
        }
    })
}
// Orders, receipts and stock counts refer to this row, so its size label is frozen once used.
const updateProductDetailSize = (data = {}) => resultOf(async () => {
    if (!positiveInteger(data.id)) fail('Mã kích thước không hợp lệ.');
    required(data.sizeId, 'Vui lòng chọn kích thước.');
    await assertCode('SIZE', data.sizeId, 'Kích thước');
    return commerce.transaction(async tx => {
        await commerce.lockVariants([{ productId: Number(data.id) }], tx);
        const row = await db.ProductDetailSize.findOne({ where: { id: data.id }, transaction: tx, raw: false });
        if (!row) fail('Kích thước không tồn tại.', 2);
        if (row.sizeId !== data.sizeId) {
            if (await variantHasHistory(row.id, tx)) fail('Không thể đổi kích thước đã có giỏ hàng, phiếu nhập, đơn hàng hoặc lịch sử kiểm kê. Hãy thêm kích thước mới.', 2);
            if (await db.ProductDetailSize.count({ where: { productdetailId: row.productdetailId, sizeId: data.sizeId }, transaction: tx })) fail('Loại sản phẩm đã có kích thước này.', 2);
        }
        Object.assign(row, { sizeId: data.sizeId, width: data.width, height: data.height, weight: data.weight });
        await row.save({ transaction: tx });
        return { errCode: 0, errMessage: 'Đã cập nhật kích thước.' };
    });
});
const deleteProductDetailSize = data => resultOf(async () => {
    if (!positiveInteger(data.id)) fail('Mã kích thước không hợp lệ.');
    return commerce.transaction(async tx => {
        await commerce.lockVariants([{ productId: Number(data.id) }], tx);
        await assertUnusedVariant(data.id, tx);
        await db.ProductDetailSize.destroy({ where: { id: data.id }, transaction: tx });
        return { errCode: 0, errMessage: 'ok' };
    });
});
const getProductFeature = limit => catalog.featured(limit);
const getProductNew = limit => catalog.newest(limit);
const getProductShopCart = data => catalog.cart(data);
const getProductRecommend = data => catalog.recommend(data);
module.exports = {
    createNewProduct: createNewProduct,
    getAllProductAdmin: getAllProductAdmin,
    getAllProductUser: getAllProductUser,
    getDetailProductById: getDetailProductById,
    updateProduct: updateProduct,
    getAllProductDetailById: getAllProductDetailById,
    getAllProductDetailImageById: getAllProductDetailImageById,
    createNewProductDetail: createNewProductDetail,
    updateProductDetail: updateProductDetail,
    getDetailProductDetailById: getDetailProductDetailById,
    createNewProductDetailImage: createNewProductDetailImage,
    getDetailProductImageById: getDetailProductImageById,
    updateProductDetailImage: updateProductDetailImage,
    deleteProductDetailImage: deleteProductDetailImage,
    deleteProductDetail: deleteProductDetail,
    getAllProductDetailSizeById: getAllProductDetailSizeById,
    createNewProductDetailSize: createNewProductDetailSize,
    getDetailProductDetailSizeById: getDetailProductDetailSizeById,
    updateProductDetailSize: updateProductDetailSize,
    deleteProductDetailSize: deleteProductDetailSize,
    getProductFeature: getProductFeature,
    getProductNew: getProductNew,
    getProductShopCart: getProductShopCart,
    getProductRecommend: getProductRecommend
}
