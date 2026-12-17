#!/usr/bin/env node
// Counts automated test cases (test()/it() calls) per module so docs/KIEM_THU.md can be kept up to date.
// Usage: node scripts/count-tests.cjs [--json]
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const modules = [
    ['Thống kê & báo cáo', /statistic|SalesReport|StockProduct|System[\\/]Home\.test|OperationsDashboard|demo-activity/i],
    ['Sản phẩm & danh mục', /product|catalog|MainShop|FormSearch|HomeBanner|HomePage|home-catalog|media|content-performance|Blog/i],
    ['Thanh toán & voucher', /payment|zalopay|checkout|voucher/i],
    ['Đơn hàng, giao hàng & trả hàng', /order|delivery|shipping|Shipper|Carrier|Return/i],
    ['Giỏ hàng', /shop-?cart/i],
    ['Kho, nhập hàng & nhà cung cấp', /inventory|receipt|supplier/i],
    ['Tài khoản, phân quyền & địa chỉ', /auth|account|User|Login|token|address|Adress|admin-workspace|AdminWorkspace|Audit/i],
    ['Thông báo & chat', /notification|Chat|Message/i],
    ['Hạ tầng & tiện ích', /./],
];
const walk = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === 'node_modules' ? [] : walk(full);
    return [full];
});
const files = [
    ...walk(path.join(root, 'backend/test')).filter(file => /\.test\.cjs$/.test(file)).map(file => ({ file, layer: 'Backend' })),
    ...walk(path.join(root, 'frontend/src')).filter(file => /\.test\.js$/.test(file)).map(file => ({ file, layer: 'Frontend' })),
    ...walk(path.join(root, 'scripts')).filter(file => /\.test\.cjs$/.test(file)).map(file => ({ file, layer: 'Backend' })),
];
const casePattern = /^\s*(?:test|it)(?:\.(?:skip|only|todo))?\s*\(/gm;
const rows = files.map(({ file, layer }) => {
    const relative = path.relative(root, file).split(path.sep).join('/');
    const source = fs.readFileSync(file, 'utf8');
    // MySQL suites register one empty skipped placeholder when RUN_DB_TESTS is off; it is not a real case.
    const placeholders = (source.match(/^\s*test\([^\n]*\{\s*skip:\s*true\s*\},\s*\(\)\s*=>\s*\{\}\);/gm) || []).length;
    const count = (source.match(casePattern) || []).length - placeholders;
    const kind = /integration/.test(relative) ? 'Tích hợp (MySQL)' : layer === 'Frontend' ? 'Giao diện (Jest)' : 'Đơn vị/HTTP (node:test)';
    return { file: relative, layer, kind, module: modules.find(([, pattern]) => pattern.test(relative))[0], count };
});

if (process.argv.includes('--json')) { console.log(JSON.stringify(rows, null, 2)); process.exit(0); }
const sum = list => list.reduce((total, row) => total + row.count, 0);
console.log('| Module | Backend | Frontend | Tổng TC | Số file |\n|---|---:|---:|---:|---:|');
for (const [name] of modules) {
    const list = rows.filter(row => row.module === name);
    if (list.length) console.log(`| ${name} | ${sum(list.filter(row => row.layer === 'Backend'))} | ${sum(list.filter(row => row.layer === 'Frontend'))} | ${sum(list)} | ${list.length} |`);
}
console.log(`| **Tổng** | **${sum(rows.filter(row => row.layer === 'Backend'))}** | **${sum(rows.filter(row => row.layer === 'Frontend'))}** | **${sum(rows)}** | **${rows.length}** |`);
console.log('\n| Loại kiểm thử | Số TC |\n|---|---:|');
for (const kind of ['Đơn vị/HTTP (node:test)', 'Tích hợp (MySQL)', 'Giao diện (Jest)']) console.log(`| ${kind} | ${sum(rows.filter(row => row.kind === kind))} |`);
console.log('\n<details><summary>Chi tiết theo file</summary>\n\n| File | Module | Loại | Số TC |\n|---|---|---|---:|');
for (const row of [...rows].sort((a, b) => a.module.localeCompare(b.module) || a.file.localeCompare(b.file))) console.log(`| \`${row.file}\` | ${row.module} | ${row.kind} | ${row.count} |`);
console.log('\n</details>');
