const db = require('../models');
const { recordAdminAudit } = require('../services/adminAuditService');

const nameOf = input => {
    const value = input.name || input.title || input.codeVoucher || input.value || input.nameDetail || input.caption || input.type || input.typeVoucher;
    return value === undefined || value === null || value === '' ? '' : ` "${String(value).slice(0, 150)}"`;
};
const VERBS = { CREATE: 'Thêm', UPDATE: 'Cập nhật', DELETE: 'Xóa', REPLY: 'Trả lời' };

// Records an admin audit entry after a legacy CRUD endpoint succeeds. These older services
// commit their own writes, so the entry is written right after the change (best effort) and a
// failure is logged instead of turning a completed change into an error for the user.
function auditMutation(entityType, verb, label) {
    return (req, res, next) => {
        const send = res.json.bind(res);
        res.json = body => {
            if (res.statusCode < 400 && body && body.errCode === 0 && ['R1', 'R4'].includes(req.user?.roleId) && db.AdminAudit) {
                const input = req.body && typeof req.body === 'object' ? req.body : {};
                const entityId = input.id || input.receiptId || body.data?.id || 'mới';
                const entry = {
                    actor: req.user, entityType, entityId, action: `${entityType}_${verb}`,
                    summary: `${VERBS[verb]} ${label}${nameOf(input)}${entityId === 'mới' ? '' : ` #${entityId}`}`,
                    after: verb === 'DELETE' ? undefined : input,
                };
                Promise.resolve()
                    .then(() => db.sequelize.transaction(tx => recordAdminAudit(db, entry, tx)))
                    .catch(error => console.error('Admin audit failed:', entry.action, error.message));
            }
            return send(body);
        };
        next();
    };
}
module.exports = { auditMutation };
