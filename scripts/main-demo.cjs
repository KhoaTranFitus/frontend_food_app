// The original App entry uses a local demo API. No developer dotenv files.
const {spawnSync} = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const root = path.resolve(__dirname, '..');
const local = process.argv.includes('--local');
const env = {...process.env};
for (const k of Object.keys(env)) if (k.startsWith('EXPO_PUBLIC_')) delete env[k];
delete env.FOODAPP_DEMO;
Object.assign(env, {
  EXPO_NO_DOTENV:'1', EXPO_NO_TELEMETRY:'1', EXPO_PUBLIC_FOODAPP_MODE:local?'local':'demo',
  EXPO_PUBLIC_API_BASE_URL:local?'http://127.0.0.1:15536/api':'http://127.0.0.1:15535/api',
});
let args = ['start','--go','--localhost','--port',local?'8087':'8086'];
if (process.argv.includes('--export')) {
  const base = env.FOODAPP_TMP || os.tmpdir();
  fs.mkdirSync(base,{recursive:true});
  const dest = fs.mkdtempSync(path.join(base,local?'foodapp-local-':'foodapp-main-'));
  args = ['export','--platform','ios','--max-workers','1','--output-dir',dest];
}
const child = spawnSync(process.execPath,[path.join(root,'node_modules/expo/bin/cli'),...args],
  {cwd:root,env,stdio:'inherit'});
if (child.error) throw child.error;
process.exitCode = child.status ?? 1;
