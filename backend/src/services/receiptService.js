const db = require('../models');
const { Op } = require('sequelize');
const { createCommerceService } = require('./commerceService');
const { positiveInteger, money, fail, resultOf } = require('../utils/commerce');
const commerce = createCommerceService(db);
const safeUser = { exclude: ['password', 'usertoken', 'image'] };

async function relatedRows(model, values, options = {}) {
  const ids = [...new Set(values.map(Number).filter(positiveInteger))];
  if (!ids.length) return new Map();
  const rows = await model.findAll({ where: { id: { [Op.in]: ids } }, raw: true, ...options });
  return new Map(rows.map(row => [Number(row.id), row]));
}

const validateLine = data => {
  if (!positiveInteger(data.productDetailSizeId) || !positiveInteger(data.quantity) || Number(data.quantity) > 1000000) fail('Sản phẩm và số lượng nhập phải là số nguyên dương.');
  return { productDetailSizeId: Number(data.productDetailSizeId), quantity: Number(data.quantity), price: money(data.price) };
};
const supplierExists = async (id, tx) => {
  if (!positiveInteger(id) || !await db.Supplier.findByPk(id, { transaction: tx, raw: true })) fail('Nhà cung cấp không tồn tại.', 2);
};
const createNewReceipt = data => resultOf(async () => {
  const line = validateLine(data);
  if (!positiveInteger(data.userId)) fail('Tài khoản không hợp lệ.');
  return commerce.transaction(async tx => {
    await commerce.lockVariants([{ productId: line.productDetailSizeId }], tx);
    await supplierExists(data.supplierId, tx);
    const receipt = await db.Receipt.create({ userId: data.userId, supplierId: data.supplierId }, { transaction: tx });
    await db.ReceiptDetail.create({ ...line, receiptId: receipt.id }, { transaction: tx });
    return { errCode: 0, errMessage: 'Nhập hàng thành công.', data: receipt };
  });
});
const createNewReceiptDetail = data => resultOf(async () => {
  const line = validateLine(data);
  if (!positiveInteger(data.receiptId)) fail('Phiếu nhập không hợp lệ.');
  return commerce.transaction(async tx => {
    // Existing receipts are always locked before their variant rows, matching
    // deletion. A line cannot be appended after deletion took its snapshot.
    const receipt = await db.Receipt.findByPk(data.receiptId, { ...commerce.lockOptions(tx), raw: true });
    if (!receipt) fail('Không tìm thấy phiếu nhập.', 2);
    await commerce.lockVariants([{ productId: line.productDetailSizeId }], tx);
    await db.ReceiptDetail.create({ ...line, receiptId: receipt.id }, { transaction: tx });
    return { errCode: 0, errMessage: 'Nhập hàng thành công.' };
  });
});
const getDetailReceiptById = id => resultOf(async () => {
  if (!positiveInteger(id)) fail('Phiếu nhập không hợp lệ.');
  const receipt = await db.Receipt.findByPk(id, { raw: true });
  if (!receipt) fail('Không tìm thấy phiếu nhập.', 2);
  receipt.receiptDetail = await db.ReceiptDetail.findAll({ where: { receiptId: id }, order: [['id', 'ASC']], raw: true });
  const sizes = await relatedRows(db.ProductDetailSize, receipt.receiptDetail.map(line => line.productDetailSizeId), {
    include: [{ model: db.Allcode, as: 'sizeData', attributes: ['value', 'code'] }], nest: true,
  });
  const details = await relatedRows(db.ProductDetail, [...sizes.values()].map(size => size.productdetailId), { attributes: { exclude: ['description'] } });
  const products = await relatedRows(db.Product, [...details.values()].map(detail => detail.productId), {
    attributes: { exclude: ['contentHTML', 'contentMarkdown'] },
  });
  for (const line of receipt.receiptDetail) {
    line.productDetailSizeData = sizes.get(Number(line.productDetailSizeId)) || null;
    line.productDetailData = details.get(Number(line.productDetailSizeData?.productdetailId)) || null;
    line.productData = products.get(Number(line.productDetailData?.productId)) || null;
  }
  return { errCode: 0, data: receipt };
});
const getAllReceipt = (data = {}) => resultOf(async () => {
  const filter = { order: [['createdAt', 'DESC']], raw: true };
  if (data.limit !== undefined) { filter.limit = Math.min(100, Math.max(1, Number(data.limit) || 10)); filter.offset = Math.max(0, Number(data.offset) || 0); }
  const result = await db.Receipt.findAndCountAll(filter);
  const [users, suppliers] = await Promise.all([
    relatedRows(db.User, result.rows.map(receipt => receipt.userId), { attributes: safeUser }),
    relatedRows(db.Supplier, result.rows.map(receipt => receipt.supplierId)),
  ]);
  for (const receipt of result.rows) {
    receipt.userData = users.get(Number(receipt.userId)) || null;
    receipt.supplierData = suppliers.get(Number(receipt.supplierId)) || null;
  }
  return { errCode: 0, data: result.rows, count: result.count };
});
const updateReceipt = data => resultOf(async () => {
  if (!positiveInteger(data.id)) fail('Phiếu nhập không hợp lệ.');
  return commerce.transaction(async tx => {
    await supplierExists(data.supplierId, tx);
    const receipt = await db.Receipt.findByPk(data.id, { ...commerce.lockOptions(tx), raw: false });
    if (!receipt) fail('Không tìm thấy phiếu nhập.', 2);
    receipt.supplierId = data.supplierId;
    await receipt.save({ transaction: tx });
    return { errCode: 0, errMessage: 'Cập nhật phiếu nhập thành công.' };
  });
});
const deleteReceipt = data => resultOf(async () => {
  if (!positiveInteger(data.id)) fail('Phiếu nhập không hợp lệ.');
  return commerce.transaction(async tx => {
    const receipt = await db.Receipt.findByPk(data.id, { ...commerce.lockOptions(tx), raw: false });
    if (!receipt) fail('Không tìm thấy phiếu nhập.', 2);
    const lines = await db.ReceiptDetail.findAll({ where: { receiptId: data.id }, transaction: tx, raw: true });
    const amounts = new Map();
    lines.forEach(line => amounts.set(line.productDetailSizeId, (amounts.get(line.productDetailSizeId) || 0) + Number(line.quantity)));
    await commerce.lockVariants([...amounts.keys()].map(productId => ({ productId })), tx);
    for (const [id, amount] of amounts) {
      if (db.StockMovement && await db.StockMovement.count({ where: { productDetailSizeId: id }, transaction: tx })) {
        fail('Không thể xóa phiếu nhập của hàng đã kiểm kê; cần giữ nguồn gốc tồn kho.', 2);
      }
      const soldLines = await db.OrderDetail.findAll({ where: { productId: id }, attributes: ['orderId'], transaction: tx, raw: true });
      if (soldLines.length && await db.OrderProduct.count({ where: { id: { [Op.in]: soldLines.map(line => line.orderId) }, statusId: { [Op.ne]: 'S7' } }, transaction: tx })) {
        fail('Không thể xóa phiếu nhập đã liên quan tới hàng bán/hoàn trả; cần giữ nguồn gốc hàng và giá vốn.', 2);
      }
      if (await commerce.availableStock(id, tx) < amount) fail('Không thể xóa phiếu nhập: hàng đã bán hoặc đang được giữ cho thanh toán.', 2);
    }
    await db.ReceiptDetail.destroy({ where: { receiptId: receipt.id }, transaction: tx });
    await receipt.destroy({ transaction: tx });
    return { errCode: 0, errMessage: 'Xóa phiếu nhập thành công.' };
  });
});
module.exports = { createNewReceipt, createNewReceiptDetail, getDetailReceiptById, getAllReceipt, updateReceipt, deleteReceipt };
