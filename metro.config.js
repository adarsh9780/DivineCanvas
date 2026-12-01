const { getDefaultConfig } = require('expo/metro-config');
const path = require('node:path');

const config = getDefaultConfig(__dirname);
if (!config.resolver.assetExts.includes('db')) config.resolver.assetExts.push('db');
if (!config.resolver.assetExts.includes('wasm')) config.resolver.assetExts.push('wasm');
const localPreviews = {};
if (process.env.DIVINECANVAS_HINDI_PREVIEW === '1') {
  localPreviews['./hindiBookPreview'] = path.join(__dirname, 'books/translation-batches/preview/index.ts');
}
if (process.env.DIVINECANVAS_DICTIONARY_PREVIEW === '1') {
  localPreviews['./dictionaryPreview'] = path.join(__dirname, 'resources/dictionary/local-preview/index.ts');
}
if (Object.keys(localPreviews).length > 0) {
  config.resolver.resolveRequest = (context, moduleName, platform) =>
    context.resolveRequest(context, platform === 'ios' ? localPreviews[moduleName] ?? moduleName : moduleName, platform);
}
const enhanceMiddleware = config.server.enhanceMiddleware;
config.server.enhanceMiddleware = (middleware, metroServer) => {
  const enhanced = enhanceMiddleware ? enhanceMiddleware(middleware, metroServer) : middleware;
  return (req, res, next) => {
    res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    return enhanced(req, res, next);
  };
};
module.exports = config;
