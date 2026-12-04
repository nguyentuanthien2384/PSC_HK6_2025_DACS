// Use source files when running the HTTP handler without preparing a Vercel build.
const path = require('node:path');
const sourceDirectory = path.join(__dirname, 'src') + path.sep;
require('@babel/register')({
    cache: false,
    babelrc: false,
    configFile: false,
    only: [filename => filename.startsWith(sourceDirectory)],
    presets: [[require.resolve('@babel/preset-env'), { targets: { node: '22' } }]],
});

module.exports = require('./src/vercelApp');
