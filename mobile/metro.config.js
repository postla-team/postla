const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// the special day list is shared with the web app, so the yearly date update
// lands in one file; only that folder is watched, not the whole monorepo
config.watchFolders = [
  ...(config.watchFolders || []),
  path.resolve(__dirname, '../libraries/nestjs-libraries/src/special-days'),
];

module.exports = config;
