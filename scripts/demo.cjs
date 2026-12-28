const { spawnSync } = require('node:child_process');
const path = require('node:path');
const { isIPv4 } = require('node:net');

const host = process.argv[2] || '127.0.0.1';
const port = Number(process.argv[3] || 5000);
if (!isIPv4(host) || !/^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host)
    || !Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('Use npm run demo -- <private IPv4> [port]');
}
const env = { ...process.env };
for (const name of Object.keys(env)) {
  if (name.startsWith('EXPO_PUBLIC_')) delete env[name];
}
Object.assign(env, {
  FOODAPP_DEMO: '1',
  EXPO_NO_DOTENV: '1',
  EXPO_NO_TELEMETRY: '1',
  EXPO_PUBLIC_API_BASE_URL: 'http://' + host + ':' + port + '/api',
  REACT_NATIVE_PACKAGER_HOSTNAME: host,
});
const cli = path.join(path.dirname(require.resolve('expo/package.json')), 'bin', 'cli');
const result = spawnSync(process.execPath, [cli, 'start', '--clear', host.startsWith('127.') ? '--localhost' : '--lan'],
  { env, stdio: 'inherit' });
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
