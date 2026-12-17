import db from "../models/index";
const { Op } = require("sequelize");
const { fail, resultOf } = require('../utils/commerce');
// Codes managed from the admin screens. Roles, statuses, genders and discount types are system codes.
const MANAGED_TYPES = ['CATEGORY', 'BRAND', 'SUBJECT', 'SIZE'];
const LABELS = { CATEGORY: 'danh mục', BRAND: 'thương hiệu', SUBJECT: 'chủ đề', SIZE: 'kích thước' };
const text = (value, label, max) => {
  const result = typeof value === 'string' ? value.trim() : '';
  if (!result || result.length > max) fail(`${label} không được để trống và tối đa ${max} ký tự.`);
  return result;
};
// Every place that stores an Allcode.code string for a managed type.
async function codeUsage(type, code) {
  const count = async (model, where) => model ? model.count({ where }) : 0;
  const usage = {
    CATEGORY: [[await count(db.Product, { categoryId: code }), 'sản phẩm']],
    BRAND: [[await count(db.Product, { brandId: code }), 'sản phẩm']],
    SUBJECT: [[await count(db.Blog, { subjectId: code }), 'bài viết']],
    SIZE: [[await count(db.ProductDetailSize, { sizeId: code }), 'biến thể sản phẩm']],
  }[type] || [];
  return usage.filter(([total]) => total > 0).map(([total, label]) => `${total} ${label}`);
}
const handleCreateNewAllCode = (data = {}) => resultOf(async () => {
  if (!MANAGED_TYPES.includes(data.type)) fail('Loại mã không hợp lệ hoặc là mã hệ thống.');
  const value = text(data.value, 'Tên', 100), code = text(data.code, 'Mã', 50);
  if (await db.Allcode.findOne({ where: { code } })) fail('Mã code đã tồn tại !', 2);
  await db.Allcode.create({ type: data.type, value, code });
  return { errCode: 0, errMessage: `Đã thêm ${LABELS[data.type]}.` };
});
let getAllCodeService = (typeInput, { activeCatalog = false } = {}) => {
  return new Promise(async (resolve, reject) => {
    try {
      if (!typeInput) {
        resolve({
          errCode: 1,
          errMessage: "Missing required parameters !",
        });
      } else {
        const where = { type: typeInput };
        const catalogField = typeInput === 'CATEGORY' ? 'categoryId' : typeInput === 'BRAND' ? 'brandId' : null;
        if (catalogField && (activeCatalog === true || activeCatalog === 'true' || activeCatalog === '1')) {
          const products = await db.Product.findAll({
            attributes: [catalogField],
            where: { statusId: 'S1' },
            group: [catalogField],
            raw: true,
          });
          where.code = { [Op.in]: [...new Set(products.map((product) => product[catalogField]).filter(Boolean))] };
        }
        let allcode = await db.Allcode.findAll({ where });
        resolve({
          errCode: 0,
          data: allcode,
        });
      }
    } catch (error) {
      reject(error);
    }
  });
};
const handleUpdateAllCode = (data = {}) => resultOf(async () => {
  if (!data.id) fail('Thiếu mã cần cập nhật.');
  const value = text(data.value, 'Tên', 100), code = text(data.code, 'Mã', 50);
  const row = await db.Allcode.findOne({ where: { id: data.id }, raw: false });
  if (!row) fail('Mã không tồn tại.', 2);
  if (!MANAGED_TYPES.includes(row.type)) fail('Không thể sửa mã hệ thống.', 2);
  if (code !== row.code) {
    if (await db.Allcode.findOne({ where: { code } })) fail('Mã code đã tồn tại !', 2);
    const usage = await codeUsage(row.type, row.code);
    if (usage.length) fail(`Không thể đổi mã vì đang dùng cho ${usage.join(', ')}. Chỉ được sửa tên hiển thị.`, 2);
  }
  row.value = value; row.code = code;
  await row.save();
  return { errCode: 0, errMessage: `Đã cập nhật ${LABELS[row.type]}.` };
});
let getDetailAllCodeById = (id) => {
  return new Promise(async (resolve, reject) => {
    try {
      if (!id) {
        resolve({
          errCode: 1,
          errMessage: "Missing required parameters !",
        });
      } else {
        let data = await db.Allcode.findOne({
          where: { id: id },
        });
        resolve({
          errCode: 0,
          data: data,
        });
      }
    } catch (error) {
      reject(error);
    }
  });
};
const handleDeleteAllCode = allcodeId => resultOf(async () => {
  if (!allcodeId) fail('Thiếu mã cần xóa.');
  const row = await db.Allcode.findOne({ where: { id: allcodeId }, raw: true });
  if (!row) fail('Mã không tồn tại.', 2);
  if (!MANAGED_TYPES.includes(row.type)) fail('Không thể xóa mã hệ thống.', 2);
  const usage = await codeUsage(row.type, row.code);
  if (usage.length) fail(`Không thể xóa ${LABELS[row.type]} "${row.value}" vì đang dùng cho ${usage.join(', ')}.`, 2);
  await db.Allcode.destroy({ where: { id: allcodeId } });
  return { errCode: 0, errMessage: `Đã xóa ${LABELS[row.type]}.` };
});
let getListAllCodeService = (data) => {
  return new Promise(async (resolve, reject) => {
    try {
      let objectFilter = {
        where: { type: data.type },
      };
      if (Number(data.limit) > 0) {
        objectFilter.limit = Math.min(100, Math.max(1, Number(data.limit) || 20));
        objectFilter.offset = Math.max(0, Number(data.offset) || 0);
      }
      if (typeof data.keyword === 'string' && data.keyword.trim())
        objectFilter.where = {
          ...objectFilter.where,
          value: { [Op.substring]: data.keyword },
        };
      let allcode = await db.Allcode.findAndCountAll(objectFilter);
      resolve({
        errCode: 0,
        data: allcode.rows,
        count: allcode.count,
      });
    } catch (error) {
      reject(error);
    }
  });
};
let getAllCategoryBlog = (typeInput) => {
  return new Promise(async (resolve, reject) => {
    try {
      if (!typeInput) {
        resolve({
          errCode: 1,
          errMessage: "Missing required parameters !",
        });
      } else {
        let allcode = await db.Allcode.findAll({
          where: { type: typeInput },
        });
        for (let i = 0; i < allcode.length; i++) {
          let blog = await db.Blog.findAll({
            where: { subjectId: allcode[i].code },
          });
          if (blog) allcode[i].countPost = blog.length;
        }

        resolve({
          errCode: 0,
          data: allcode,
        });
      }
    } catch (error) {
      reject(error);
    }
  });
};
module.exports = {
  handleCreateNewAllCode: handleCreateNewAllCode,
  getAllCodeService: getAllCodeService,
  handleUpdateAllCode: handleUpdateAllCode,
  getDetailAllCodeById: getDetailAllCodeById,
  handleDeleteAllCode: handleDeleteAllCode,
  getListAllCodeService: getListAllCodeService,
  getAllCategoryBlog: getAllCategoryBlog,
};
