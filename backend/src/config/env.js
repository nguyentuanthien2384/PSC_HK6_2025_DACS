const path = require('path');
const deployedOnVercel = process.env.VERCEL === '1' && process.env.VERCEL_ENV !== 'development';
if (deployedOnVercel) {
    const deploymentDomain = process.env.VERCEL_ENV === 'preview'
        ? process.env.VERCEL_URL
        : process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
    if (!process.env.URL_REACT && deploymentDomain) process.env.URL_REACT = `https://${deploymentDomain}`;
} else {
    require('dotenv').config({
        path: [path.resolve(__dirname, '../../.env.local'), path.resolve(__dirname, '../../.env')],
        quiet: true
    });
}
module.exports = process.env;
