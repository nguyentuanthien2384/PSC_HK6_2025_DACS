const { Op, Transaction } = require('sequelize');
const { resultOf, fail } = require('../utils/commerce');
const { contentImageUrl } = require('../utils/productImage');

// Banner and blog visibility for the owner. Public reads already show only statusId S1.
const TYPES = {
    banner: { model: 'Banner', entity: 'BANNER', label: 'banner', search: 'name', attributes: ['id', 'name', 'description', 'statusId', 'imageVersion', 'createdAt', 'updatedAt'] },
    blog: { model: 'Blog', entity: 'BLOG', label: 'bài viết', search: 'title', attributes: ['id', 'title', 'shortdescription', 'subjectId', 'statusId', 'imageVersion', 'userId', 'view', 'createdAt', 'updatedAt'] },
};
const safeId = value => Number.isSafeInteger(Number(value)) && Number(value) > 0;
const owner = actor => { if (actor?.roleId !== 'R1') fail('Chỉ quản trị viên được quản lý nội dung.', 403); };
const typeOf = value => { const type = TYPES[value]; if (!type) fail('Loại nội dung không hợp lệ.'); return type; };

function createAdminContentService(db, options = {}) {
    const audit = options.recordAdminAudit || ((...args) => require('./adminAuditService').recordAdminAudit(...args));
    const list = (query = {}, actor) => resultOf(async () => {
        owner(actor);
        const type = typeOf(query.type);
        const limit = Math.min(100, Math.max(1, Math.floor(Number(query.limit) || 20)));
        const offset = Math.max(0, Math.floor(Number(query.offset) || 0));
        const where = {};
        if (query.statusId && query.statusId !== 'ALL') {
            if (!['S1', 'S2'].includes(query.statusId)) fail('Trạng thái không hợp lệ.');
            where.statusId = query.statusId;
        }
        if (typeof query.keyword === 'string' && query.keyword.trim()) {
            if (query.keyword.length > 200) fail('Từ khóa quá dài.');
            where[type.search] = { [Op.substring]: query.keyword.trim() };
        }
        const include = type.model === 'Blog' ? [{ model: db.Allcode, as: 'subjectData', attributes: ['value', 'code'] }] : [];
        const result = await db[type.model].findAndCountAll({ where, attributes: type.attributes, include, limit, offset, order: [['id', 'ASC']], raw: true, nest: true });
        return { errCode: 0, count: result.count, data: result.rows.map(row => ({ ...row, image: contentImageUrl(row, query.type, query.type === 'banner' ? 'banner' : 'card') })) };
    });
    const updateStatus = (data = {}, actor) => resultOf(async () => {
        owner(actor);
        const type = typeOf(data.type);
        if (!safeId(data.id)) fail(`Mã ${type.label} không hợp lệ.`);
        if (!['S1', 'S2'].includes(data.statusId)) fail('Chỉ có thể ẩn hoặc hiện nội dung.');
        return db.sequelize.transaction({ isolationLevel: Transaction.ISOLATION_LEVELS.READ_COMMITTED }, async tx => {
            const row = await db[type.model].findOne({ where: { id: Number(data.id) }, attributes: ['id', 'statusId', type.search], transaction: tx, lock: tx.LOCK.UPDATE, raw: false });
            if (!row) fail(`${type.label[0].toUpperCase()}${type.label.slice(1)} không tồn tại.`, 2);
            if (row.statusId === data.statusId) return { errCode: 0, errMessage: data.statusId === 'S1' ? 'Nội dung đang hiển thị.' : 'Nội dung đã được ẩn.', changed: false };
            const before = { statusId: row.statusId };
            row.statusId = data.statusId;
            await row.save({ transaction: tx, fields: ['statusId'] });
            const hide = data.statusId === 'S2';
            await audit(db, { actor, entityType: type.entity, entityId: row.id, action: `${type.entity}_${hide ? 'HIDE' : 'RESTORE'}`,
                summary: `${hide ? 'Ẩn' : 'Hiện'} ${type.label} "${String(row[type.search] || row.id).slice(0, 200)}"`, before, after: { statusId: data.statusId } }, tx);
            return { errCode: 0, errMessage: hide ? `Đã ẩn ${type.label}.` : `Đã hiển thị lại ${type.label}.`, changed: true };
        });
    });
    return { list, updateStatus };
}
module.exports = { createAdminContentService };
