/* A disposable, public-source-only demo. Never copy the working tree or .env. */
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const net = require('node:net');
const { spawnSync } = require('node:child_process');
const repo = path.resolve(__dirname, '..');
const root = process.env.FOODAPP_TMP || os.tmpdir();
fs.mkdirSync(root, { recursive: true });
const demo = fs.mkdtempSync(path.join(root, 'foodapp-ios-'));
const sdk58 = process.argv.includes('--sdk58');
const start = process.argv.includes('--start');
const host = process.env.FOODAPP_HOST || '127.0.0.1';
const port = Number(process.env.FOODAPP_PORT || 5000);
if (!net.isIPv4(host) || !/^(127\.0\.0\.1$|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host)
  || !Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Local IPv4 and valid port required');
const env = {...process.env};
for(const key of Object.keys(env)) if(key.startsWith('EXPO_PUBLIC_')) delete env[key];
Object.assign(env,{EXPO_NO_DOTENV:'1',EXPO_NO_TELEMETRY:'1',FOODAPP_DEMO:'1',
  EXPO_PUBLIC_API_BASE_URL:'http://'+host+':'+port+'/api', REACT_NATIVE_PACKAGER_HOSTNAME:host});
function run(exe, args) {
  const child = spawnSync(exe, args, {cwd:demo,env,stdio:'inherit'});
  if(child.error) throw child.error;
  if(child.status !== 0) process.exit(child.status || 1);
}
for(const file of ['app.json','babel.config.js','DemoApp.jsx','context/AuthContext.js',
  'components/RoutePlannerModal.jsx','services/flaskApi.jsx','services/apiConfig.js','services/demoClient.js',
  'services/location.js','services/street.js','services/mainDemo.js','services/sessionStorage.js',
  'utils/routePlan.js','services/reliability.js',
  'package.json','package-lock.json']){
  const from = file.startsWith('package') ? (sdk58 ? 'tools/ios58' : 'tools/ios54') : '.';
  const dest=path.join(demo,file);
  fs.mkdirSync(path.dirname(dest),{recursive:true});
  fs.copyFileSync(path.join(repo,from,file),dest);
}
// The isolated legacy demos never use local sessions or Expo SecureStore.
fs.writeFileSync(path.join(demo,'services/localTokens.js'),'export default {};');
fs.writeFileSync(path.join(demo,'index.js'),"import {registerRootComponent} from 'expo';\nimport App from './DemoApp';\nregisterRootComponent(App);\n");
console.log('Isolated demo',demo);
run(process.execPath,[process.env.npm_execpath,'ci','--ignore-scripts','--no-fund','--no-audit']);
const cli=path.join(demo,'node_modules','expo','bin','cli');
run(process.execPath,[cli,...(start?['start','--go',host==='127.0.0.1'?'--localhost':'--lan']:
  ['export','--platform','ios','--max-workers','1','--output-dir','dist'])]);
