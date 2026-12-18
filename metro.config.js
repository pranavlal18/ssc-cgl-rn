const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

if (!config.resolver.assetExts.includes('db')) {
  config.resolver.assetExts.push('db');
}

config.resolver.alias = {
  '@': __dirname,
  '@/lib': `${__dirname}/lib`,
  '@/store': `${__dirname}/store`,
  '@/assets': `${__dirname}/assets`,
  '@/components': `${__dirname}/components`,
};

module.exports = config;