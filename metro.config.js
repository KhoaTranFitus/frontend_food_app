const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
// Resolve the demo entry at bundle time. Keep the live navigator and real data out of it.
if (process.env.FOODAPP_DEMO === '1') {
  const entry = path.resolve(__dirname, 'index.js');
  config.resolver.resolveRequest = (context, name, platform) => {
    const demo = path.resolve(context.originModulePath) === entry && name === './App';
    return context.resolveRequest(context, demo ? './DemoApp' : name, platform);
  };
}

if (process.env.EXPO_PUBLIC_FOODAPP_MODE === 'demo' && process.env.FOODAPP_DEMO !== '1') {
  const images = path.join(__dirname, 'services', 'demoImages.js');
  config.resolver.resolveRequest = (context, name, platform) =>
    context.resolveRequest(context, name === '../data/restaurants.json' ? images : name, platform);
}
if (process.env.EXPO_PUBLIC_FOODAPP_MODE === 'local') {
  // Local mode gets image URLs from the server by ID. Never package the source catalog.
  const empty = path.join(__dirname, 'services', 'emptyImages.js');
  config.resolver.resolveRequest = (context, name, platform) =>
    context.resolveRequest(context, name === '../data/restaurants.json' ? empty : name, platform);
}
module.exports = config;
