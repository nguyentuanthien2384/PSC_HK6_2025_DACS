require('./env');
const mysql = require('mysql2');

function databaseConfig(prefix = '') {
  const value = (name, fallback) => process.env[`${prefix}${name}`] ?? process.env[name] ?? fallback;
  const ca = value('DB_SSL_CA', '').replace(/\\r\\n|\\n/g, '\n');
  const rejectUnauthorized = value('DB_SSL_REJECT_UNAUTHORIZED', 'true') !== 'false';
  const vercel = process.env.VERCEL === '1';
  const defaultPoolMax = vercel ? 2 : 10;
  const poolMax = Number(value('DB_POOL_MAX', defaultPoolMax));
  return {
    username: value('DB_USERNAME', 'root'),
    password: value('DB_PASSWORD', ''),
    database: value('DB_DATABASE_NAME', 'dacs_ecommerce'),
    host: value('DB_HOST', '127.0.0.1'),
    port: Number(value('DB_PORT', 3306)) || 3306,
    dialect: 'mysql',
    dialectModule: mysql,
    dialectOptions: value('DB_SSL', 'false') === 'true' ? {
      ssl: {
        require: true,
        rejectUnauthorized,
        ...(vercel || ca ? { verifyIdentity: rejectUnauthorized } : {}),
        ...(ca ? { ca } : {}),
      },
    } : {},
    logging: false,
    query: { raw: true },
    timezone: '+07:00',
    // On Vercel a warm instance reuses its TLS connection to MySQL for a minute instead of
    // reconnecting after 10 s of inactivity; every reconnect costs several cross-region round trips.
    pool: { max: Number.isInteger(poolMax) && poolMax > 0 ? poolMax : defaultPoolMax, min: 0, acquire: 10000, idle: vercel ? 60000 : 10000 },
    retry: { max: 0 },
  };
}
module.exports = { development: databaseConfig(), test: databaseConfig('TEST_'), production: databaseConfig() };
