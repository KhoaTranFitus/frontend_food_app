/* Assemble only the public FoodApp screens for an explicitly approved iPhone session. */
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'../..');
const target=process.argv[2] && path.resolve(process.argv[2]);
if(!target || !path.isAbsolute(process.argv[2]) || !fs.existsSync(target) ||
   path.basename(target)!=='phone' || fs.realpathSync(target).startsWith(root+path.sep) ||
   fs.readdirSync(target).some(name=>!['node_modules','package.json','package-lock.json'].includes(name)))
  throw Error('Use a fresh, separate phone directory. Only npm dependencies may exist.');
const copy=(src,rel)=>{
  if(!fs.lstatSync(src).isFile() || !fs.realpathSync(src).startsWith(root+path.sep))throw Error('Invalid source');
  const to=path.join(target,rel);
  fs.mkdirSync(path.dirname(to),{recursive:true});
  fs.copyFileSync(src,to,fs.constants.COPYFILE_EXCL);
};
for(const name of ['package.json','package-lock.json']){
  const src=path.join(root,name),dest=path.join(target,name);
  if(!fs.existsSync(dest))copy(src,name);
  else if(!fs.readFileSync(src).equals(fs.readFileSync(dest)))throw Error('Stale dependencies');
}
for(const name of ['app.json','index.js','App.jsx','babel.config.js','metro.config.js'])
  copy(path.join(root,name),name);
for(const folder of ['components','context','services','screens','navigators','utils','hooks','assets']){
  for(const name of fs.readdirSync(path.join(root,folder))){
    const allowed=folder==='assets'?/\.(jpg|png)$/:/\.jsx?$/;
    if(!name.startsWith('.') && allowed.test(name))copy(path.join(root,folder,name),path.join(folder,name));
  }
}
for(const name of ['main-relay.cjs','session-timer.cjs'])copy(path.join(__dirname,name),name);
copy(path.join(__dirname,'pair.js'),'services/pair.js');
function replace(file,before,after){
  const dest=path.join(target,file);
  const s=fs.readFileSync(dest,'utf8').replace(/\r\n/g,'\n');
  if(s.split(before).length!==2)throw Error('Review staging '+file);
  fs.writeFileSync(dest,s.replace(before,after));
}
replace('metro.config.js','module.exports = config;',[
 'config.server=config.server || {};',
 'const enhance=config.server.enhanceMiddleware;',
 "const relay=require('./main-relay.cjs');",
 'config.server.enhanceMiddleware=(middleware,server)=>relay(',
 ' enhance?enhance(middleware,server):middleware, process.env.FOODAPP_PAIR, Number(process.env.FOODAPP_UNTIL));',
 'module.exports = config;',
].join('\n'));
const cfg=path.join(target,'services/apiConfig.js');
const [normalize,body]=fs.readFileSync(cfg,'utf8').split('export const IS_MAIN_DEMO =');
if(!body)throw Error('Review API config');
fs.writeFileSync(cfg,normalize+"export const IS_MAIN_DEMO=false;\nexport const IS_LOCAL=true;\nexport const API_BASE_URL='https://pending.invalid/foodapp/api';\n");
const api='services/flaskApi.jsx';
replace(api,"import axios from 'axios';","import axios from 'axios';\nimport {pairHeaders,forgetPair} from './pair';");
replace(api,'  if (IS_MAIN_DEMO) demoRequest(config);','  if (IS_MAIN_DEMO) demoRequest(config);\n  Object.assign(config.headers,await pairHeaders());');
replace(api,'{timeout:5500}',"{timeout:5500,headers:await pairHeaders()}");
replace(api,'  error => {\n    if (!error.response', "  error => {\n    if (error.response?.status===403 && error.response.data?.error==='Mã ghép đôi không đúng.') forgetPair();\n    if (!error.response");
replace('services/localTokens.js',"'foodapp.local36.session'","'foodapp.phone36ef.session'");
console.log('Prepared isolated FoodApp E–F source. No external connection started.');
