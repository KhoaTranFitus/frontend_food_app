'use strict';
const {randomUUID} = require('node:crypto');
const target='http://127.0.0.1:15536';
const publicPaths=new Set(['POST /api/login','POST /api/register','POST /api/forgot-password',
  'POST /api/verify','POST /api/change-password','GET /health/ready']);
const privatePaths=new Set(['GET /api/features','GET /api/profile','POST /api/logout','POST /api/user/update-profile',
  'POST /api/user/update-email','POST /api/user/update-password','POST /api/favorite/toggle-restaurant',
  'POST /api/restaurants/details-by-ids','POST /api/search','POST /api/map/filter','POST /api/reviews',
  'GET /api/chatbot/favorites-for-route','POST /api/chat','POST /api/chatbot/create-route',
  'POST /api/map/address','POST /api/get-route']);
const restricted=key=>privatePaths.has(key)||/^GET \/api\/(foods|reviews)\/restaurant\/[a-zA-Z0-9_-]{1,128}$/.test(key)||
  /^DELETE \/api\/reviews\/[0-9a-f]{32}$/.test(key);
function handler(next,code,end){
  if(!/^\d{8}$/.test(code) || !Number.isFinite(end)||end>Date.now()+3600000||end<=Date.now())throw Error('Session settings');
  let count=0,bad=0,start=Date.now();
  const sessions=new Map();
  return async(req,res,pass)=>{
    if(!req.url?.startsWith('/foodapp/'))return next(req,res,pass);
    res.setHeader('Cache-Control','no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.removeHeader('Access-Control-Allow-Origin');
    const reply=(status,data)=>{
      res.statusCode=status;
      res.setHeader('Content-Type','application/json; charset=utf-8');
      res.end(JSON.stringify(data));
    };
    const fail=(status,error)=>reply(status,{error});
    const local=['::1','127.0.0.1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress)&&
      /^127\.0\.0\.1:\d+$/.test(req.headers.host||'')&&!req.headers['x-forwarded-for'];
    if(!local && req.headers['x-forwarded-proto']!=='https')return fail(403,'HTTPS only');
    const uri=req.url.slice('/foodapp'.length),key=req.method+' '+uri;
    if(Date.now()>=end){sessions.clear();return fail(410,'Phiên đã kết thúc.');}
    if(!publicPaths.has(key)&&!restricted(key))return fail(404,'Không có chức năng này.');
    if(Date.now()-start>60000){count=0;bad=0;start=Date.now();}
    if(++count>180||bad>=8)return fail(429,'Thử lại sau 1 phút.');
    if(req.headers['x-foodapp-code']!==code){bad++;return fail(403,'Mã ghép đôi không đúng.');}
    const session=sessions.get(req.headers.authorization);
    if(restricted(key)&&!session)return fail(401,'Vui lòng đăng nhập lại.');
    try{
      let body;
      if(req.method==='POST'){
        if(!/^application\/json\b/i.test(req.headers['content-type']||'')) return fail(415,'JSON required');
        const cap=uri==='/api/user/update-profile'?1550000:8192;
        if(Number(req.headers['content-length'])>cap)return fail(413,'Dữ liệu quá lớn.');
        let raw='';req.setEncoding('utf8');
        for await(const part of req){raw+=part;if(raw.length>cap)return fail(413,'Dữ liệu quá lớn.');}
        let parsed;
        try{parsed=JSON.parse(raw);}catch{return fail(400,'Invalid JSON');}
        if(!parsed||typeof parsed!=='object'||Array.isArray(parsed))return fail(400,'Invalid data');
        for(const prop of ['email','new_email'])if(prop in parsed &&
          (typeof parsed[prop]!=='string'||!/@[a-z0-9.-]+\.test$/i.test(parsed[prop].trim())))
          return fail(400,'Chỉ dùng email thử đuôi .test, ví dụ minh@demo.test.');
        if(uri==='/api/chat'){
          const {message,conversation_id=null,context=null,external=false}=parsed;
          if(typeof message!=='string'||!message.trim()||message.length>500||
            (conversation_id!==null&&!/^[a-f0-9]{32}$/.test(conversation_id))||
            (context!==null&&(!context||typeof context!=='object'||Array.isArray(context))))
            return fail(400,'Câu hỏi không hợp lệ.');
          const safe=context && {topic:context.topic,area:context.area,budget:context.budget,
            saved:context.saved,lowest:context.lowest};
          parsed={message,conversation_id,context:safe,external:external===true};
        }
        body=JSON.stringify(parsed);
      }
      const options={redirect:'error',signal:AbortSignal.timeout(7200)};
      const probe=await fetch(target+'/health/ready',options);
      const health=await probe.json();
      if(!probe.ok||health.mode!=='local'||health.status!=='ready')return fail(503,'Máy chủ thử chưa sẵn sàng.');
      if(uri==='/health/ready')return reply(200,{mode:'local',status:'ready'});
      const headers={'Content-Type':'application/json'};
      if(uri==='/api/chatbot/create-route' && req.headers['x-foodapp-contract']==='2')
        headers['X-FoodApp-Contract']='2';
      if(session)headers.Authorization='Bearer '+session;
      const result=await fetch(target+uri,{...options,headers,method:req.method,body});
      const payload=await result.json();
      if(uri==='/api/login'&&result.ok){
        if(!/^local-[\w-]{43}$/.test(payload.token))throw Error();
        const alias='local-'+randomUUID();
        if(sessions.size>=60)sessions.delete(sessions.keys().next().value);
        sessions.set('Bearer '+alias,payload.token);
        payload.token=alias;
      }
      if(uri==='/api/logout')sessions.delete(req.headers.authorization);
      const rid=result.headers.get('x-request-id');
      if(/^[a-f0-9]{32}$/.test(rid||''))res.setHeader('X-Request-ID',rid);
      if(Date.now()>=end)return fail(410,'Phiên đã kết thúc.');
      return reply(result.status,payload);
    }catch{if(!res.headersSent)return fail(503,'Chưa kết nối được FoodApp.');res.end();}
  };
}
module.exports=handler;
