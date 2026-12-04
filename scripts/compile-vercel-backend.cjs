const fs = require('node:fs');
const path = require('node:path');
const { transformFileSync } = require('@babel/core');

const source = path.join(__dirname, '../backend/src');
const output = path.join(__dirname, '../backend/dist');
const babelOptions = {
    babelrc: false,
    configFile: false,
    presets: [[require.resolve('@babel/preset-env'), { targets: { node: '22' }, modules: 'commonjs' }]],
};

function compileDirectory(sourceDir, outputDir) {
    fs.mkdirSync(outputDir, { recursive: true });
    for (const entry of fs.readdirSync(sourceDir, { withFileTypes: true })) {
        const from = path.join(sourceDir, entry.name);
        const to = path.join(outputDir, entry.name);
        if (entry.isDirectory()) {
            compileDirectory(from, to);
        } else if (entry.isFile() && entry.name.endsWith('.js')) {
            const { code } = transformFileSync(from, babelOptions);
            fs.writeFileSync(to, code + '\n');
        }
    }
}

// Preserve the source directory depth so relative media and dotenv paths still resolve.
compileDirectory(source, output);
console.log('Prepared Vercel backend runtime.');
