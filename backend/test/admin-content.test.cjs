const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const Module = require('node:module');
const babel = require('@babel/core');
const { Op } = require('sequelize');
const { createAdminContentService } = require('../src/services/adminContentService');

function load(relative, replacements) {
    const filename = path.resolve(__dirname, '../src', relative);
    const code = babel.transformFileSync(filename, { babelrc: false, configFile: false, presets: [[require.resolve('@babel/preset-env'), { targets: { node: 'current' } }]] }).code;
    const loaded = new Module(filename, module);
    loaded.filename = filename; loaded.paths = Module._nodeModulePaths(path.dirname(filename));
    const original = loaded.require.bind(loaded);
    loaded.require = name => name in replacements ? replacements[name] : original(name);
    loaded._compile(code, filename);
    return loaded.exports;
}
const owner = { id: 1, roleId: 'R1', firstName: 'Chủ' };

function contentDb() {
    const rows = { Banner: [{ id: 1, name: 'Sale hè', statusId: 'S1' }, { id: 2, name: 'Tết', statusId: 'S2' }], Blog: [{ id: 5, title: 'Phối đồ', statusId: 'S1' }] };
    const tx = { LOCK: { UPDATE: 'UPDATE' } }, queries = [];
    const model = name => ({
        findAndCountAll: async query => { queries.push(query); const list = rows[name].filter(row => !query.where.statusId || row.statusId === query.where.statusId); return { count: list.length, rows: list }; },
        findOne: async query => { assert.equal(query.lock, 'UPDATE'); const row = rows[name].find(item => item.id === query.where.id); return row ? { ...row, save: async function () { row.statusId = this.statusId; } } : null; },
    });
    const db = { Banner: model('Banner'), Blog: model('Blog'), Allcode: {}, sequelize: { transaction: async (_, work) => work(tx) } };
    return { db, rows, queries };
}

test('content admin is owner only and validates type, id and status before reading', async () => {
    const { db, queries } = contentDb();
    const service = createAdminContentService(db, { recordAdminAudit: async () => {} });
    for (const roleId of ['R2', 'R3', 'R4']) {
        assert.equal((await service.list({ type: 'banner' }, { id: 2, roleId })).errCode, 403);
        assert.equal((await service.updateStatus({ type: 'banner', id: 1, statusId: 'S2' }, { id: 2, roleId })).errCode, 403);
    }
    assert.equal((await service.list({ type: 'user' }, owner)).errCode, 1);
    assert.equal((await service.updateStatus({ type: 'blog', id: 'x', statusId: 'S2' }, owner)).errCode, 1);
    assert.equal((await service.updateStatus({ type: 'blog', id: 5, statusId: 'S9' }, owner)).errCode, 1);
    assert.equal(queries.length, 0);
});

test('admin list includes hidden banners while hide and restore change status and write one audit each', async () => {
    const { db, rows, queries } = contentDb(), audits = [];
    const service = createAdminContentService(db, { recordAdminAudit: async (_, event) => audits.push(event) });
    const listed = await service.list({ type: 'banner', keyword: ' Sale ' }, owner);
    assert.equal(listed.count, 2); assert.equal(queries[0].where.statusId, undefined); assert.equal(queries[0].where.name[Op.substring], 'Sale');
    assert.match(listed.data[0].image, /^\/api\/media\/banner-images\/1\//);
    assert.equal((await service.updateStatus({ type: 'banner', id: 1, statusId: 'S2' }, owner)).errMessage, 'Đã ẩn banner.');
    assert.equal(rows.Banner[0].statusId, 'S2');
    assert.equal((await service.updateStatus({ type: 'banner', id: 1, statusId: 'S2' }, owner)).changed, false);
    assert.equal((await service.updateStatus({ type: 'blog', id: 5, statusId: 'S2' }, owner)).errCode, 0);
    assert.equal((await service.updateStatus({ type: 'blog', id: 5, statusId: 'S1' }, owner)).errMessage, 'Đã hiển thị lại bài viết.');
    assert.deepEqual(audits.map(event => event.action), ['BANNER_HIDE', 'BLOG_HIDE', 'BLOG_RESTORE']);
    assert.equal(audits[0].summary, 'Ẩn banner "Sale hè"'); assert.deepEqual(audits[0].before, { statusId: 'S1' });
    assert.equal((await service.updateStatus({ type: 'blog', id: 99, statusId: 'S2' }, owner)).errCode, 2);
});

function auditHarness() {
    const recorded = [];
    const db = { AdminAudit: {}, sequelize: { transaction: async work => work('tx') } };
    const { auditMutation } = load('middlewares/auditMutation.js', {
        '../models': db, '../services/adminAuditService': { recordAdminAudit: async (_, entry, tx) => { assert.equal(tx, 'tx'); recorded.push(entry); } },
    });
    const run = async (middleware, req, status, body) => {
        const res = { statusCode: status, json(value) { this.sent = value; return this; } };
        await new Promise(resolve => middleware(req, res, resolve));
        res.json(body);
        await new Promise(resolve => setImmediate(resolve));
        return res;
    };
    return { auditMutation, recorded, run };
}

test('legacy admin mutations are audited only after a successful change by an owner or staff account', async () => {
    const { auditMutation, recorded, run } = auditHarness();
    const create = auditMutation('BANNER', 'CREATE', 'banner');
    const res = await run(create, { user: owner, body: { name: 'Sale hè', image: 'data:image/png;base64,AAAA' } }, 200, { errCode: 0 });
    assert.deepEqual(res.sent, { errCode: 0 });
    assert.equal(recorded.length, 1); assert.equal(recorded[0].action, 'BANNER_CREATE'); assert.equal(recorded[0].summary, 'Thêm banner "Sale hè"');
    await run(auditMutation('VOUCHER', 'DELETE', 'voucher'), { user: { id: 3, roleId: 'R4' }, body: { id: 9 } }, 200, { errCode: 0 });
    assert.equal(recorded[1].summary, 'Xóa voucher #9'); assert.equal(recorded[1].entityId, 9); assert.equal(recorded[1].after, undefined);
    await run(create, { user: owner, body: { name: 'Lỗi' } }, 200, { errCode: 2, errMessage: 'Trùng' });
    await run(create, { user: owner, body: { name: 'Lỗi' } }, 500, { errCode: 0 });
    await run(create, { user: { id: 5, roleId: 'R2' }, body: { name: 'Khách' } }, 200, { errCode: 0 });
    assert.equal(recorded.length, 2);
});

test('an audit failure is logged and never changes the response of a completed change', async () => {
    const db = { AdminAudit: {}, sequelize: { transaction: async () => { throw new Error('db down'); } } };
    const { auditMutation } = load('middlewares/auditMutation.js', { '../models': db, '../services/adminAuditService': { recordAdminAudit: async () => {} } });
    const logged = [], original = console.error; console.error = (...args) => logged.push(args.join(' '));
    try {
        const res = { statusCode: 200, json(value) { this.sent = value; return this; } };
        await new Promise(resolve => auditMutation('BLOG', 'UPDATE', 'bài viết')({ user: owner, body: { id: 2 } }, res, resolve));
        res.json({ errCode: 0, errMessage: 'ok' });
        await new Promise(resolve => setImmediate(resolve));
        assert.deepEqual(res.sent, { errCode: 0, errMessage: 'ok' }); assert.match(logged.join(), /BLOG_UPDATE/);
    } finally { console.error = original; }
});

test('the blog comment endpoint cannot delete product reviews and vice versa', async () => {
    const comments = [{ id: 1, blogId: 7, productId: null }, { id: 2, blogId: null, productId: 4 }, { id: 3, blogId: 7, parentId: 1 }];
    const matches = (row, where) => Object.entries(where).every(([key, value]) => value && typeof value === 'object' ? (Op.ne in value ? row[key] != null : true) : Number(row[key]) === Number(value));
    const db = { Comment: {
        findOne: async ({ where }) => comments.find(row => matches(row, where)) || null,
        destroy: async ({ where }) => { const ids = where[Op.or].map(item => item.id ?? item.parentId); for (let i = comments.length - 1; i >= 0; i--) if (ids.includes(comments[i].id) || ids.includes(comments[i].parentId)) comments.splice(i, 1); return 1; },
    } };
    const service = load('services/commentService.js', { '../models': db });
    assert.equal((await service.deleteComment({ id: 2 })).errCode, 2);
    assert.equal((await service.deleteReview({ id: 1 })).errCode, 2);
    assert.equal(comments.length, 3);
    assert.equal((await service.deleteComment({ id: 1 })).errMessage, 'Đã xóa bình luận.');
    assert.deepEqual(comments.map(row => row.id), [2]);
});
