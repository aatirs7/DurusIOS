const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

/**
 * drizzle/migrations.js imports the generated .sql files directly. Metro treats
 * an unknown extension as an asset and would resolve the import to a URI
 * string, so .sql has to be a source extension. Paired with
 * babel-plugin-inline-import in babel.config.js, which is what inlines the text.
 */
config.resolver.sourceExts.push('sql');

/**
 * Force zustand to its CommonJS build on web.
 *
 * Package exports are on by default in SDK 55, so on web Metro resolves
 * zustand's "import" condition to esm/middleware.mjs, which references
 * import.meta. Metro's web output is not an ES module, so the browser throws
 * "Cannot use 'import.meta' outside a module" and the whole bundle dies before
 * anything renders.
 *
 * Native is unaffected, since it already resolves the "require" condition.
 * This only exists so the web target stays usable for laying out screens
 * without a TestFlight round trip.
 */
/**
 * expo-sqlite's web WorkerChannel stores a synchronous result's length in one
 * byte, so any result over 255 bytes comes back cut short and fails to parse.
 * The web build uses a fixed copy (metro/expo-sqlite-WorkerChannel.js, which
 * explains the bug); its own relative imports still resolve inside
 * expo-sqlite/web. Web only, and node_modules is left untouched.
 */
const SQLITE_WEB = path.join(path.dirname(require.resolve('expo-sqlite/package.json', { paths: [__dirname] })), 'web');
const CHANNEL_FIX = path.join(__dirname, 'metro', 'expo-sqlite-WorkerChannel.js');
/* By suffix, so a symlinked or junctioned node_modules matches too. */
const isSqliteWeb = (file) => path.dirname(path.normalize(file)).endsWith(path.join('expo-sqlite', 'web'));

config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (platform === 'web' && /^zustand(\/|$)/.test(moduleName)) {
    /* Node's resolver takes the "require" condition: the CommonJS build. */
    return { type: 'sourceFile', filePath: require.resolve(moduleName, { paths: [__dirname] }) };
  }
  if (platform === 'web' && moduleName === './WorkerChannel' && isSqliteWeb(context.originModulePath)) {
    return { type: 'sourceFile', filePath: CHANNEL_FIX };
  }
  if (platform === 'web' && context.originModulePath === CHANNEL_FIX && moduleName.startsWith('./')) {
    return context.resolveRequest({ ...context, originModulePath: path.join(SQLITE_WEB, 'WorkerChannel.ts') }, moduleName, platform);
  }
  return context.resolveRequest(context, moduleName, platform);
};

/**
 * expo-sqlite on web loads a .wasm file and needs a cross-origin isolated
 * page (SharedArrayBuffer). Web only, for laying out screens; native ignores
 * both.
 */
config.resolver.assetExts.push('wasm');
config.server.enhanceMiddleware = (middleware) => (req, res, next) => {
  res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  middleware(req, res, next);
};

module.exports = config;
