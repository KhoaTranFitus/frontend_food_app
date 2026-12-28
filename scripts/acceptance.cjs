const { runChecks } = require('./checks.cjs');
const port = Number(process.env.FOODAPP_PORT || 5000);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('Invalid demo port');
async function send(method, route, data, token){
  const headers={'Content-Type':'application/json','X-FoodApp-Contract':'2'};
  if(token) headers.Authorization='Bearer '+token;
  const result=await fetch('http://127.0.0.1:'+port+route,{
    method,headers,redirect:'error',signal:AbortSignal.timeout(6000),
    body:data ? JSON.stringify(data) : undefined
  });
  return {status:result.status,data:await result.json()};
}
runChecks(send, item=>console.log(item.ok?'PASS':'FAIL',item.title,item.status,item.elapsed+'ms'))
 .catch(error=>{console.error('Acceptance failed',error.status||error.name);process.exitCode=1});
