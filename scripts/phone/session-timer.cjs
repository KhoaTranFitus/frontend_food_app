const end=Number(process.env.FOODAPP_UNTIL);
if (!Number.isFinite(end) || end<=Date.now() || end>Date.now()+3600000) throw Error('Invalid duration');
setTimeout(()=>{
 console.log('FoodApp pairing window ended');
 setTimeout(()=>process.exit(0),3500).unref();
 process.emit('SIGINT');
},end-Date.now()).unref();
