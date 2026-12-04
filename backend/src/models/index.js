"use strict";
require("../config/env");
const Sequelize = require("sequelize");
const process = require("process");
const env = process.env.NODE_ENV || "development";
const db = {};

const customizeConfig = require('../config/config')[env];
if (!customizeConfig) throw new Error(`Unsupported NODE_ENV: ${env}`);
const sequelize = new Sequelize(customizeConfig.database, customizeConfig.username, customizeConfig.password, customizeConfig);

// Explicit imports let Vercel trace the models into the function bundle.
const modelFactories = [
    require("./AddressUser"),
    require("./AdminAudit"),
    require("./allcode"),
    require("./banner"),
    require("./blog"),
    require("./comment"),
    require("./inventoryAdjustment"),
    require("./Message"),
    require("./notification"),
    require("./orderdetail"),
    require("./orderEvent"),
    require("./orderproduct"),
    require("./PaymentRefund"),
    require("./paymentSession"),
    require("./product"),
    require("./ProductDetail"),
    require("./productDetailSize"),
    require("./ProductImage"),
    require("./Receipt"),
    require("./ReceiptDetail"),
    require("./returnRequest"),
    require("./RoomMessage"),
    require("./shipment"),
    require("./shipperRating"),
    require("./shopcart"),
    require("./StockMovement"),
    require("./Supplier"),
    require("./typeship"),
    require("./typevoucher"),
    require("./user"),
    require("./voucher"),
    require("./voucherused"),
];
for (const factory of modelFactories) {
    const model = factory(sequelize, Sequelize.DataTypes);
    db[model.name] = model;
}

Object.keys(db).forEach((modelName) => {
    if (db[modelName].associate) {
        db[modelName].associate(db);
    }
});

db.sequelize = sequelize;
db.Sequelize = Sequelize;

module.exports = db;
