const { getDefaultConfig } = require('expo/metro-config');
const path = require('node:path');

const config = getDefaultConfig(__dirname);
if (!config.resolver.assetExts.includes('db')) config.resolver.assetExts.push('db');
if (!config.resolver.assetExts.includes('wasm')) config.resolver.assetExts.push('wasm');
if (process.env.DIVINECANVAS_HINDI_PREVIEW === '1') {
  const preview = path.join(__dirname, 'books/translation-batches/preview/index.ts');
  config.resolver.resolveRequest = (context, moduleName, platform) =>
    context.resolveRequest(context, moduleName === './hindiBookPreview' && platform === 'ios' ? preview : moduleName, platform);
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
