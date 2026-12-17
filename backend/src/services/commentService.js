const db = require('../models');
const { Op } = require('sequelize');
const { positiveInteger, fail, resultOf } = require('../utils/commerce');
const contentOf = data => {
  const content = typeof data.content === 'string' ? data.content.trim() : '';
  if (!content || content.length > 10000 || !positiveInteger(data.userId)) fail('Nội dung hoặc tài khoản không hợp lệ.');
  return content;
};
const reviewEligibility = async (productId, userId, transaction) => {
  const blocked = (reason, message) => ({ canReview: false, reason, message });
  if (!positiveInteger(userId)) return blocked('LOGIN_REQUIRED', 'Vui lòng đăng nhập để đánh giá sản phẩm.');
  const options = { transaction, raw: true };
  const existing = await db.Comment.findOne({ where: { productId, userId, parentId: { [Op.is]: null } }, ...options });
  if (existing) return blocked('ALREADY_REVIEWED', 'Bạn đã đánh giá sản phẩm này. Mỗi sản phẩm chỉ được đánh giá một lần.');
  const addresses = await db.AddressUser.findAll({ where: { userId }, attributes: ['id'], ...options });
  const orders = addresses.length ? await db.OrderProduct.findAll({
    where: { addressUserId: { [Op.in]: addresses.map(row => row.id) }, statusId: 'S6' }, attributes: ['id'], ...options,
  }) : [];
  const details = orders.length ? await db.ProductDetail.findAll({ where: { productId }, attributes: ['id'], ...options }) : [];
  const variants = details.length ? await db.ProductDetailSize.findAll({
    where: { productdetailId: { [Op.in]: details.map(row => row.id) } }, attributes: ['id'], ...options,
  }) : [];
  // OrderDetail.productId stores a size/variant id, not a catalog product id.
  const purchased = variants.length && await db.OrderDetail.findOne({
    where: { orderId: { [Op.in]: orders.map(row => row.id) }, productId: { [Op.in]: variants.map(row => row.id) } },
    attributes: ['id'], ...options,
  });
  if (!purchased) return blocked('DELIVERED_PURCHASE_REQUIRED', 'Bạn chỉ có thể đánh giá sản phẩm đã mua sau khi đơn hàng được giao thành công.');
  return { canReview: true, reason: null, message: 'Bạn đã nhận sản phẩm và có thể viết đánh giá.' };
};
const createEntry = async (data, type, reply = false) => {
  const content = contentOf(data);
  const key = type === 'product' ? 'productId' : 'blogId';
  if (!positiveInteger(data[key])) fail('Nội dung được bình luận không hợp lệ.');
  const entity = await db[type === 'product' ? 'Product' : 'Blog'].findByPk(data[key], { attributes: ['id'], raw: true });
  if (!entity) fail('Nội dung đã bị xóa.', 2);
  const values = { [key]: data[key], content, userId: data.userId };
  if (reply) {
    if (!positiveInteger(data.parentId)) fail('Bình luận gốc không hợp lệ.');
    const parent = await db.Comment.findOne({ where: { id: data.parentId, [key]: data[key], parentId: { [Op.is]: null } }, raw: true });
    if (!parent) fail('Không tìm thấy bình luận gốc.', 2);
    values.parentId = data.parentId;
  } else {
    if (type === 'product' && (!['number', 'string'].includes(typeof data.star) || !positiveInteger(data.star) || Number(data.star) > 5)) fail('Đánh giá phải từ 1 đến 5 sao.');
    if (type === 'product') values.star = Number(data.star);
    if (data.image) values.image = data.image;
  }
  if (type === 'product' && !reply) {
    await db.sequelize.transaction(async transaction => {
      // Serialize submissions for this author even when no review row exists yet.
      const user = await db.User.findByPk(data.userId, { attributes: ['id'], transaction, lock: transaction.LOCK.UPDATE, raw: true });
      if (!user) fail('Tài khoản không hợp lệ.');
      const eligibility = await reviewEligibility(data.productId, data.userId, transaction);
      if (!eligibility.canReview) fail(eligibility.message, 2, { reviewEligibility: eligibility });
      await db.Comment.create(values, { transaction });
    });
  } else await db.Comment.create(values);
  return { errCode: 0, errMessage: 'ok' };
};
// Three queries regardless of thread size: root comments, all their replies, and their authors.
const text = value => value ? Buffer.from(value).toString('utf8') : '';
const loadEntries = async (id, key, userId) => {
  if (!positiveInteger(id)) fail('Mã nội dung không hợp lệ.');
  const rows = await db.Comment.findAll({ where: { [key]: id, parentId: { [Op.is]: null } }, order: [['createdAt', 'DESC']], raw: true });
  const replies = rows.length ? await db.Comment.findAll({ where: { parentId: { [Op.in]: rows.map(row => row.id) } }, order: [['createdAt', 'ASC']], raw: true }) : [];
  const userIds = [...new Set([...rows, ...replies].map(row => row.userId).filter(positiveInteger).map(Number))];
  const users = userIds.length ? await db.User.findAll({ where: { id: { [Op.in]: userIds } }, attributes: ['id', 'firstName', 'lastName', 'image'], raw: true }) : [];
  const byId = new Map(users.map(user => [Number(user.id), { id: user.id, firstName: user.firstName, lastName: user.lastName, image: text(user.image) }]));
  const author = comment => byId.get(Number(comment.userId)) || { firstName: 'Tài khoản', lastName: 'đã xóa', image: '' };
  const childrenOf = new Map();
  for (const reply of replies) {
    if (!childrenOf.has(Number(reply.parentId))) childrenOf.set(Number(reply.parentId), []);
    childrenOf.get(Number(reply.parentId)).push({ ...reply, image: text(reply.image), user: author(reply) });
  }
  const data = rows.map(row => ({ ...row, image: text(row.image), user: author(row), childComment: childrenOf.get(Number(row.id)) || [] }));
  return { errCode: 0, data, ...(key === 'productId' ? { reviewEligibility: await reviewEligibility(id, userId) } : {}) };
};
// Product reviews and blog comments share one table; each delete endpoint only touches its own kind.
const deleteEntry = async (data, key) => {
  if (!positiveInteger(data.id)) fail('Mã bình luận không hợp lệ.');
  const entry = await db.Comment.findOne({ where: { id: data.id, [key]: { [Op.ne]: null } }, attributes: ['id'], raw: true });
  if (!entry) fail(key === 'blogId' ? 'Không tìm thấy bình luận.' : 'Không tìm thấy đánh giá.', 2);
  await db.Comment.destroy({ where: { [Op.or]: [{ id: data.id }, { parentId: data.id }] } });
  return { errCode: 0, errMessage: key === 'blogId' ? 'Đã xóa bình luận.' : 'Đã xóa đánh giá.' };
};
module.exports = {
  createNewReview: data => resultOf(() => createEntry(data, 'product')),
  createNewComment: data => resultOf(() => createEntry(data, 'blog')),
  ReplyReview: data => resultOf(() => createEntry(data, 'product', true)),
  ReplyComment: data => resultOf(() => createEntry(data, 'blog', true)),
  getAllReviewByProductId: (id, userId) => resultOf(() => loadEntries(id, 'productId', userId)),
  getAllCommentByBlogId: id => resultOf(() => loadEntries(id, 'blogId')),
  deleteReview: data => resultOf(() => deleteEntry(data, 'productId')),
  deleteComment: data => resultOf(() => deleteEntry(data, 'blogId')),
};
