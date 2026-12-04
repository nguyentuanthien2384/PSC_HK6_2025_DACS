const { existsSync } = require('node:fs');
const path = require('node:path');

// The Vercel Node builder compiles the backend before tracing this entry point.
const entry = path.join(__dirname, '../backend/dist/vercelApp.js');
module.exports = process.env.VERCEL_ENV !== 'development' && existsSync(entry)
    ? require('../backend/dist/vercelApp')
    : require('../backend/index');
