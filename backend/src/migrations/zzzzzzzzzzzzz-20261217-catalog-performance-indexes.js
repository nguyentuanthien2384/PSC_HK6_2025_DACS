'use strict';

// The original tables were created without foreign-key indexes, so catalog, stock and review
// queries scanned whole tables (including large BLOB rows) for every product card.
const INDEXES = [
    ['Products', ['statusId', 'createdAt'], 'products_status_created'],
    ['Products', ['statusId', 'view'], 'products_status_view'],
    ['Products', ['categoryId'], 'products_category'],
    ['Products', ['brandId'], 'products_brand'],
    ['Productdetails', ['productId', 'id'], 'productdetails_product'],
    ['Productimages', ['productdetailId', 'id'], 'productimages_detail'],
    ['ProductDetailSizes', ['productdetailId', 'id'], 'productdetailsizes_detail'],
    ['ProductDetailSizes', ['sizeId'], 'productdetailsizes_size'],
    ['ReceiptDetails', ['productDetailSizeId'], 'receiptdetails_variant'],
    ['ReceiptDetails', ['receiptId'], 'receiptdetails_receipt'],
    ['Orderdetails', ['productId'], 'orderdetails_variant'],
    ['Orderdetails', ['orderId'], 'orderdetails_order'],
    ['Comments', ['productId', 'parentId', 'createdAt'], 'comments_product_thread'],
    ['Comments', ['blogId', 'parentId', 'createdAt'], 'comments_blog_thread'],
    ['Comments', ['parentId'], 'comments_parent'],
    ['Shopcarts', ['userId'], 'shopcarts_user'],
    ['Shopcarts', ['productdetailsizeId'], 'shopcarts_variant'],
    ['Banners', ['statusId', 'id'], 'banners_status'],
    ['Blogs', ['statusId', 'createdAt'], 'blogs_status_created'],
    ['Blogs', ['subjectId'], 'blogs_subject'],
];

module.exports = {
    async up(queryInterface) {
        for (const [table, fields, name] of INDEXES) {
            const existing = await queryInterface.showIndex(table);
            if (existing.some(index => index.name === name)) continue;
            await queryInterface.addIndex(table, fields, { name });
        }
    },
    async down(queryInterface) {
        for (const [table, , name] of [...INDEXES].reverse()) {
            const existing = await queryInterface.showIndex(table);
            if (existing.some(index => index.name === name)) await queryInterface.removeIndex(table, name);
        }
    },
};
